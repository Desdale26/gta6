/*
 * mp-net.js — the Multiplayer connection (VH.MPNet).
 *
 * One WebSocket, JSON text frames (docs/dev/MP_DESIGN.md §3). The game
 * (mp-session.js) fills one reused outgoing record and marks it ready; a
 * setInterval flushes it at most once per 100 ms of *real* time (so a test
 * that runs the game faster still sends 10 a second at most), and at least
 * once a second as the heartbeat, hidden tab or not (only the heartbeat while
 * the server is quiet, nothing while the socket still holds unsent data: a
 * Wi-Fi blip must not release a flood). Incoming messages are
 * queued and applied by the game once per frame (or by the heartbeat while
 * the tab is hidden and no frames run).
 *
 * Also here: the hello/welcome handshake, the clock offset (serverNow ≈
 * Date.now() + offset, from echoes every 2 s, the lowest round trip of the
 * last 10 wins), reconnecting with back-off (1, 2, 4, 8, 15 s), the world-full
 * retries, the quantise helpers and per-second message/byte counters.
 *
 * Nothing here runs until connect(): no socket, timer or listener before Play.
 */
(function () {
  'use strict';

  const VH = window.VH;

  const PROTOCOL = 1; // server/protocol.mjs declares the same; a test compares them
  const TICK_MS = 100; // at most 10 messages a second each way
  const HEARTBEAT_MS = 1000;
  const SILENT_MS = 5000; // no message from the server this long: treat the link as lost
  const QUIET_MS = 1600; // the server sends at least once a second: quieter than this, the link has stalled
  const BACKOFF = [1, 2, 4, 8, 15]; // seconds between reconnect tries
  const FULL_TRIES = 3; // a world filled up while we joined: ask again, 0.5 s apart
  const MAX_INBOX = 60;

  const CODES = { normal: 1000, timeout: 4000, flood: 4001, version: 4002, full: 4003, hello: 4004, going: 4005 };

  // Parts of `u` left out when empty: descriptors, the player record, stage-2 street life (e, ed, gx).
  const OPTIONAL = ['d', 'p', 'e', 'ed', 'gx'];

  class MPNet {
    /**
     * h = { onWelcome(w, again), onClose(code, why, phase), onLost(tries), onGiveUp(), drain(), beforeSend(out) }
     */
    constructor(h) {
      this.h = h;
      this.ws = null;
      this.url = '';
      this.helloMsg = null;
      this.phase = 'idle'; // idle | connecting | online | lost | closed
      this.id = 0;
      this.world = null;
      this.rejoin = null;
      this.offset = 0;
      this._samples = [];
      this.rtt = 0;
      this.inbox = [];
      this.out = { t: 'u', n: 0, at: 0, p: null, v: 0, d: null, ev: [] };
      this.ready = false; // the session has something new to send
      this.seq = 0;
      this._lastSend = 0;
      this._lastHeard = 0;
      this._lastK = 0;
      this._tries = 0;
      this._fullTries = 0;
      this._timer = null;
      this._retryT = null;
      this.stats = { upMsgs: 0, upBytes: 0, downMsgs: 0, downBytes: 0, orphans: 0 };
      this._acc = { upMsgs: 0, upBytes: 0, downMsgs: 0, downBytes: 0 };
      this._accT = 0;
      this.hidden = false;
      this._onVis = () => {
        this.hidden = !!document.hidden;
      };
    }

    /** ws(s)://host[:port][/path]: the play route is /play. */
    static playUrl(url) {
      const u = String(url || '').trim().replace(/\/+$/, '');
      return /\/play$/i.test(u) ? u : u + '/play';
    }

    // --------------------------------------------------------- lifecycle
    connect(url, hello) {
      this.url = MPNet.playUrl(url);
      this.helloMsg = Object.assign({ t: 'hello', v: PROTOCOL }, hello);
      this._fullTries = 0;
      this._tries = 0;
      if (!this._timer) {
        this._timer = setInterval(() => this._tick(), TICK_MS);
        document.addEventListener('visibilitychange', this._onVis);
        this._onVis();
      }
      this._open();
    }

    _open() {
      this._closeSocket();
      this.phase = this.phase === 'lost' ? 'lost' : 'connecting';
      let ws;
      // A reconnect asks for its old world (the matchmaker routes before the hello).
      const back = this.world && this._fullTries === 0 && (this.phase === 'lost' || this.id > 0);
      try {
        ws = new WebSocket(back ? this.url + '?world=' + encodeURIComponent(this.world) : this.url);
      } catch (e) {
        this._closed(0, 'bad address');
        return;
      }
      this.ws = ws;
      this._welcomed = false;
      this._kick = null;
      ws.onopen = () => {
        if (ws !== this.ws) return;
        const h = Object.assign({}, this.helloMsg);
        if (this.rejoin) h.rejoin = this.rejoin;
        if (this.world && this._fullTries === 0) h.world = this.world;
        this._send(h);
        this._lastHeard = Date.now();
      };
      ws.onmessage = (e) => {
        if (ws !== this.ws) return;
        this._onMessage(e.data);
      };
      ws.onclose = (e) => {
        if (ws !== this.ws) return;
        this.ws = null;
        this._closed(e.code, (this._kick && this._kick.why) || e.reason || '');
      };
      ws.onerror = () => {}; // onclose follows with the code
    }

    /** Leave for good (Leave Multiplayer). */
    close(code) {
      this.phase = 'closed';
      clearTimeout(this._retryT);
      this._retryT = null;
      if (this._timer) {
        clearInterval(this._timer);
        this._timer = null;
        document.removeEventListener('visibilitychange', this._onVis);
      }
      this._closeSocket(code || 1000);
      this.inbox.length = 0;
    }

    _closeSocket(code) {
      const ws = this.ws;
      if (!ws) return;
      this.ws = null;
      ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null;
      try {
        ws.close(code || 1000);
      } catch (e) {
        // already closing
      }
    }

    _closed(code, why) {
      if (this.phase === 'closed') return;
      const wasOnline = this._welcomed || this.phase === 'lost';
      // A world that filled up while we joined: ask the matchmaker again.
      if (code === CODES.full && !this._welcomed && this._fullTries < FULL_TRIES - 1) {
        this._fullTries++;
        clearTimeout(this._retryT);
        this._retryT = setTimeout(() => this._open(), 500);
        return;
      }
      // (A 4004 while reconnecting is our hello arriving late from a busy page: the same hello got us in before.)
      if (wasOnline && code !== CODES.flood && code !== CODES.version) {
        this._lose(code);
        return;
      }
      this.phase = 'idle';
      if (this._timer) {
        clearInterval(this._timer);
        this._timer = null;
        document.removeEventListener('visibilitychange', this._onVis);
      }
      this.h.onClose(code, why, wasOnline ? 'online' : 'connecting');
    }

    /** The link dropped in play: keep playing, try again after 1, 2, 4, 8, 15 s. */
    _lose(code) {
      this._closeSocket(4000);
      const first = this.phase !== 'lost';
      this.phase = 'lost';
      this._welcomed = false;
      if (first) this._tries = 0;
      if (this._tries >= BACKOFF.length) {
        this.h.onGiveUp();
        return;
      }
      const wait = BACKOFF[this._tries] * 1000 + Math.random() * 500;
      this._tries++;
      this.h.onLost(this._tries, code);
      clearTimeout(this._retryT);
      this._retryT = setTimeout(() => {
        if (this.phase === 'lost') this._open();
      }, wait);
    }

    /** After the "Lost the server" dialog's Keep trying. */
    retry() {
      if (this.phase !== 'lost') return;
      this._tries = 0;
      clearTimeout(this._retryT);
      this._open();
    }

    // ----------------------------------------------------------- traffic
    _send(obj) {
      const ws = this.ws;
      if (!ws || ws.readyState !== 1) return false;
      const text = JSON.stringify(obj);
      try {
        ws.send(text);
      } catch (e) {
        return false;
      }
      this._acc.upMsgs++;
      this._acc.upBytes += text.length;
      this._lastSend = Date.now();
      return true;
    }

    _onMessage(text) {
      this._lastHeard = Date.now();
      this._acc.downMsgs++;
      this._acc.downBytes += text.length;
      let m;
      try {
        m = JSON.parse(text);
      } catch (e) {
        return;
      }
      if (!m || typeof m !== 'object') return;
      if (m.t === 'welcome') {
        const again = this.phase === 'lost' || this.id > 0;
        this._welcomed = true;
        this.phase = 'online';
        this._tries = 0;
        this.id = m.id | 0;
        this.world = m.world || null;
        this.rejoin = m.rejoin || null;
        this._samples.length = 0;
        if (typeof m.now === 'number') this.offset = m.now - Date.now();
        this.inbox.length = 0;
        this.h.onWelcome(m, again);
        return;
      }
      if (m.t === 'kick') {
        this._kick = m;
        return;
      }
      if (m.t !== 's') return;
      if (Array.isArray(m.k) && m.k.length === 3) this._clockSample(m.k);
      // A backlog (a page busy for seconds): apply it now rather than drop any of it, because ownership
      // hand-overs and events must never be lost (stage 2: a lost 'e+' leaves a thing nobody streams).
      if (this.inbox.length >= MAX_INBOX) {
        if (this.h.drain) this.h.drain();
        else this.inbox.splice(0, this.inbox.length - MAX_INBOX + 1);
      }
      this.inbox.push(m);
    }

    _clockSample(k) {
      const now = Date.now();
      const rtt = now - k[0] - (k[2] - k[1]);
      if (!(rtt >= 0) || rtt > 10000) return;
      const off = k[1] + rtt / 2 - now;
      const S = this._samples;
      S.push([rtt, off]);
      if (S.length > 10) S.shift();
      let best = S[0];
      for (const s of S) if (s[0] < best[0]) best = s;
      this.offset = best[1];
      this.rtt = best[0];
    }

    /** The server's clock, in ms. */
    get serverNow() {
      return Date.now() + this.offset;
    }

    /** One chat line or rename: rides in the next tick like everything else. */
    event(e) {
      this.out.ev.push(e);
      this.ready = true;
    }

    rename(name) {
      return this._send({ t: 'nm', name });
    }

    /** Every 100 ms of real time. */
    _tick() {
      const now = Date.now();
      // Counters, per second.
      if (now - this._accT >= 1000) {
        const s = this.stats;
        const a = this._acc;
        const k = this._accT ? 1000 / (now - this._accT) : 1;
        s.upMsgs = a.upMsgs * k;
        s.upBytes = a.upBytes * k;
        s.downMsgs = a.downMsgs * k;
        s.downBytes = a.downBytes * k;
        a.upMsgs = a.upBytes = a.downMsgs = a.downBytes = 0;
        this._accT = now;
      }
      // A page that was busy (a long frame, a shader compile) runs its timers before the messages that came
      // in meanwhile: give those a moment before calling the link silent.
      const late = now - (this._tickAt || now) > 1000;
      this._tickAt = now;
      if (late) this._lastHeard = Math.max(this._lastHeard, now - SILENT_MS + 2000);
      if (this.phase !== 'online' || !this.ws) return;
      if (now - this._lastHeard > SILENT_MS) {
        this._lose(CODES.timeout);
        return;
      }
      // A hidden tab runs no frames: apply what came in here, so nothing piles up.
      if (this.hidden && this.h.drain) this.h.drain();
      // A stalled link (a Wi-Fi blip): the browser or the network holds what we send and delivers it all at
      // once when the link comes back. Send nothing while the last one hasn't gone, and only the heartbeat
      // while the server is quiet, so the backlog stays a handful of messages (MP-CHECK-1 #1).
      if (this.ws.bufferedAmount > 0) return;
      const beat = now - this._lastSend >= HEARTBEAT_MS - 5;
      if (!beat && (!this.ready || now - this._lastHeard > QUIET_MS)) return;
      const o = this.out;
      if (this.h.beforeSend) this.h.beforeSend(o);
      o.n = ++this.seq;
      o.at = Math.round(this.serverNow);
      if (o.p && this.hidden) o.p[8] |= 4096;
      else if (o.p) o.p[8] &= ~4096;
      if (now - this._lastK >= 2000) {
        o.k = now;
        this._lastK = now;
      } else delete o.k;
      const ev = o.ev;
      if (!ev.length) delete o.ev;
      for (const k of OPTIONAL) if (!o[k]) delete o[k];
      this._send(o);
      o.ev = ev;
      ev.length = 0;
      for (const k of OPTIONAL) if (o[k] === undefined) o[k] = null;
      o.gx = null; // (sent once)
      this.ready = false;
    }

    // --------------------------------------------------------- quantise
    static cm(m) {
      return Math.round(m * 100);
    }

    static mrad(a) {
      let x = a % (Math.PI * 2);
      if (x > Math.PI) x -= Math.PI * 2;
      if (x < -Math.PI) x += Math.PI * 2;
      return Math.round(x * 1000);
    }

    static dm(v) {
      return Math.round(v * 10);
    }
  }

  MPNet.PROTOCOL = PROTOCOL;
  MPNet.TICK_MS = TICK_MS;
  MPNet.CODES = CODES;
  VH.MPNet = MPNet;
})();
