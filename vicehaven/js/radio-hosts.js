/*
 * radio-hosts.js — the people who talk on the car radio (VH.RadioHosts, a
 * world system: game.radioHosts).
 *
 *   Sunset Drive   Rex Valentine by day (06–20), Del Starr by night
 *   Pulse 96.4     Benji Blue, and Shaz, his producer, who can't stand him
 *   Harbor Heat    Vern Dredger's late show "The Dredge", and Sable
 *
 * The lines are data (js/data/radio-*.js; radio-core.js explains the format).
 * When a song ends on the station you are tuned to, VH.Radio asks songEnd():
 * most songs get a link (5–25 s, talked over the next song's intro with the
 * music ducked), and every few songs an ad break or a call-in, a news
 * bulletin, horoscopes... between the songs (the next song waits). A big
 * moment (the police arrive, a huge crash, a rampage) can make a host cut in
 * mid-song, at most every two and a half minutes.
 *
 * Hosts never talk over dialogue: anything dialogue.js says (a phone call, a
 * cutscene, mission chatter, police dispatch) stops them, and they don't start
 * while it is on, nor through a silent cutscene (a mission's establishing
 * shot). Nothing plays with the radio off or out of a vehicle.
 * Settings → Audio: Radio hosts On / Less / Off; Radio language Uncut / Clean
 * (Clean, or Accessibility → Strong language off: swear words are bleeped and
 * masked in the caption, and the bits tagged adult are left out). N (Settings
 * → Controls: radioSkip) skips. Story news (bits for a story job) is on air
 * for a while after the job, then it's old news: when each job was done is
 * kept in the save (saveKey 'radio').
 *
 * Speech is the browser's (dialogue.js's voices and prosody); captions use the
 * HUD's radio card (hud.radioTalk). What has been heard is remembered for the
 * session and, the last 300, in localStorage, so the next drive starts fresh.
 * Nothing here runs per frame except a few comparisons in update().
 */
(function () {
  'use strict';

  const VH = window.VH;
  const HEARD_KEY = 'vicehaven.radio.heard.v1';
  const HEARD_MAX = 300;
  const LINK_MAX = 25; // seconds, a link between songs
  const SEG_MAX = 55; // an ad break, a call-in
  const EVENT_LIFE = 150; // seconds of play a crash or a chase stays news
  const FLASH_EVERY = 150; // seconds between mid-song cut-ins
  const TALK_IN = 3.3; // seconds into the next song a link starts: after its title card (hud.css .hud-vehicle-name, 3.2 s)
  const NEWS_LIFE = 2400; // seconds of play a story job stays news (about two days on the game's clock)

  // Settings → Audio → Radio hosts: the chance of a link after a song, and songs between longer segments.
  const FREQ = { on: { link: 0.8, seg: [3, 5] }, less: { link: 0.35, seg: [6, 9] } };
  const LINK_KINDS = { outro: 18, intro: 16, ident: 9, link: 20, weather: 6, time: 4, vehicle: 9, district: 9, fair: 4, story: 14, mp: 14 };
  const SEG_KINDS = { ad: 40, callin: 13, news: 11, competition: 7, horoscope: 6, advice: 8, dedication: 6, argue: 9 };
  const PH = ['title', 'artist', 'next', 'nextArtist', 'time', 'daypart', 'district', 'road', 'car', 'a_car', 'make', 'model', 'speed', 'stars', 'player', 'me'];
  const EVENTS = ['crash', 'evaded', 'busted', 'wasted', 'rampage', 'hitped', 'stunt', 'holdup', 'fair', 'explode', 'respray', 'boatrace', 'boatwreck', 'tuned', 'jetpack', 'wingsuit'];

  const SMALL = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

  /** A number in British words: 140 → "a hundred and forty". */
  function words(n) {
    n = Math.max(0, Math.round(n));
    if (n < 20) return SMALL[n];
    if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + SMALL[n % 10] : '');
    if (n < 1000) {
      const h = Math.floor(n / 100);
      const r = n % 100;
      return (h === 1 ? 'a hundred' : SMALL[h] + ' hundred') + (r ? ' and ' + words(r) : '');
    }
    return String(n);
  }

  /** "twenty past nine", "quarter to four", "midnight", "twenty past twelve". */
  function spokenTime(hours) {
    let h = Math.floor(hours);
    let m = Math.round(((hours - h) * 60) / 5) * 5;
    if (m === 60) {
      m = 0;
      h++;
    }
    const name = (x) => {
      x = ((x % 24) + 24) % 24;
      return x === 0 || x === 12 ? 'twelve' : SMALL[x > 12 ? x - 12 : x];
    };
    if (m === 0) {
      const x = ((h % 24) + 24) % 24;
      return x === 0 ? 'midnight' : x === 12 ? 'midday' : name(h) + " o'clock";
    }
    if (m === 15) return 'quarter past ' + name(h);
    if (m === 30) return 'half past ' + name(h);
    if (m === 45) return 'quarter to ' + name(h + 1);
    if (m < 30) return words(m) + ' past ' + name(h);
    return words(60 - m) + ' to ' + name(h + 1);
  }

  function hash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return (h >>> 0).toString(36);
  }

  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  // A song title's own brackets, "(Night Drive)", are not stage directions: they travel as these two marks.
  const OPEN = '\ue000';
  const SHUT = '\ue001';

  const WORDY = { time: 1, speed: 1, stars: 1, daypart: 1 }; // filled with lower-case words (never a name: names keep their case)

  /** A line with its placeholders filled; a number or time that starts a sentence gets a capital ("Twenty past nine"). */
  function fillIn(text, f) {
    return text.replace(/\{(\w+)\}/g, (m, k, at) => {
      let v = f[k];
      if (v == null) return m;
      v = String(v).replace(/\(/g, OPEN).replace(/\)/g, SHUT);
      if (WORDY[k] && (at === 0 || /[.!?]\s+$/.test(text.slice(Math.max(0, at - 3), at)))) v = v.charAt(0).toUpperCase() + v.slice(1);
      return v;
    });
  }
  const inHours = (h, w) => (w[0] < w[1] ? h >= w[0] && h < w[1] : h >= w[0] || h < w[1]);

  /**
   * Every bit there is: the radio's own (data/radio-*.js) and the story's radio lines (story-extras.js
   * A.radio, `old`), with the conditions data/radio-core.js OLD gives them. A story bit of the radio's own
   * is news (it ages, see _fits); an old line only where OLD says so.
   */
  function allBits(D, old) {
    const out = [];
    for (const b of D.bits) out.push(Object.assign({}, b, { news: b.kind === 'story' && !!(b.when && b.when.after), file: 'radio' }));
    const keyOf = { dj_del: 'del', dj_benji: 'benji', dj_sable: 'sable' };
    (old || []).forEach((st) => {
      const host = keyOf[st.dj];
      if (!host) return;
      for (const l of st.lines) {
        const o = (D.OLD || []).find((x) => l.text.indexOf(x[0]) === 0);
        const story = !!(l.after || l.flag);
        let when = story ? { after: l.after, flag: l.flag } : null;
        if (o && o[1].when) when = Object.assign(when || {}, o[1].when);
        out.push({ host, kind: story ? 'story' : 'link', lines: [[host, l.text]], when, adult: false, news: !!(o && o[1].news), file: 'story' });
      }
    });
    return out;
  }

  class RadioHosts {
    constructor(game) {
      this.game = game;
      this.data = VH.Data && VH.Data.radio;
      this.cur = null; // the bit on air
      this.ev = {}; // event → { t, n, said }
      this._token = 0;
      this._songs = 0;
      this._segDue = 3;
      this._flashT = 1;
      this._lastFlash = -1e9;
      this._lastEnd = -1e9;
      this._heard = new Set(); // this session
      this._old = new Set(); // earlier sessions (localStorage)
      this._order = []; // heard ids, oldest first (what is saved)
      this._pools = null;
      this._kills = [];
      this.news = {}; // story job id → playTime it was done (what's news; saved)
      this.saveKey = 'radio';
      if (!this.data) return;
      this._loadHeard();
      this._cast();
      this._listen();
    }

    // ------------------------------------------------------------ setup
    _cast() {
      const d = this.game.dialogue;
      if (!d || !d.addCast) return;
      const extra = {};
      for (const k of Object.keys(this.data.voices)) {
        const v = this.data.voices[k];
        extra[v.id] = { name: v.name, short: v.name, color: v.color, voice: v.voice };
      }
      d.addCast(extra);
      // The hosts are story characters (story.js / story-extras.js): make sure the voices are there now.
      const chars = (VH.Data.story && VH.Data.story.characters) || {};
      const hosts = {};
      for (const k of Object.keys(this.data.hosts)) {
        const id = this.data.hosts[k].id;
        if (!d.cast[id] && chars[id]) hosts[id] = chars[id];
      }
      if (Object.keys(hosts).length) d.addCast(hosts);
    }

    _listen() {
      const on = (name, fn) => VH.events.on(name, (e) => {
        try {
          fn(e || {});
        } catch (err) {
          /* a radio host is never worth a crash */
        }
      });
      const mine = (v) => v && v === this.game.player.vehicle;
      on('police:level', (e) => {
        if (e.level > (e.was || 0)) this._event('wanted', e.level);
      });
      on('police:evaded', () => this._event('evaded'));
      on('player:arrested', () => this._event('busted'));
      on('player:died', () => this._event('wasted'));
      on('vehicle:impact', (e) => {
        if (mine(e.v) && e.speed > 13) this._event('crash', e.speed);
      });
      on('vehicle:explode', (e) => {
        if (e.v && (e.v === this.game.player.vehicle || e.v === this.game.vehicles.lastPlayerCar)) this._event('explode');
      });
      on('ped:hitByCar', (e) => {
        if (mine(e.v)) this._event('hitped');
      });
      on('agent:died', (e) => {
        if (e.source !== 'player') return;
        const t = this.game.time;
        const k = this._kills;
        k.push(t);
        while (k.length && t - k[0] > 60) k.shift();
        if (k.length >= 5) {
          this._event('rampage', k.length);
          k.length = 0;
        }
      });
      on('stunt:jump', () => this._event('stunt'));
      // Open water (marinas.js): a boat race won, a boat gone up.
      on('boat:race', (e) => {
        if (e.medal) this._event('boatrace');
      });
      on('boat:wreck', () => this._event('boatwreck'));
      // WILD: STUNTS: a big banked street score, a medal at the Gravity Yard, a rampage finished.
      on('streetscore:bank', (e) => {
        if (e.points >= 20000) this._event('stunt');
      });
      on('stuntpark:done', (e) => {
        if (e.medal) this._event('stunt');
      });
      on('rampage:done', () => this._event('rampage', 12));
      on('holdup:end', (e) => {
        if (e.robbed) this._event('holdup', e.amount);
      });
      on('carnival:end', () => this._event('fair'));
      on('casino:jackpot', () => this._event('jackpot'));
      on('heist:done', (e) => this._event('heist', e.take));
      on('respray:done', () => this._event('respray'));
      on('tune:bought', () => this._event('tuned')); // (Torque Monkeys: tuneshops.js)
      on('jetpack:liftoff', () => this._event('jetpack')); // (skysports.js, jetpack.js)
      on('wingsuit:spread', (e) => {
        if (!e.course) this._event('wingsuit');
      });
      on('mission:pass', (e) => {
        if (e.m && e.m.id) this.news[e.m.id] = this.game.playTime || 0;
      });
      on('settings:changed', (e) => {
        if ((e.path === 'audio.radioHosts' && e.value === 'off') || e.path === '*') this._end(true);
      });
    }

    _event(kind, n) {
      this.ev[kind] = { t: this.game.time, n: n || 0, said: false };
    }

    /** Did this just happen (within `secs`), and has nobody said so yet? */
    _new(kind, secs) {
      const e = this.ev[kind];
      return !!(e && !e.said && this.game.time - e.t < secs);
    }

    _recent(kind) {
      const e = this.ev[kind];
      return e && !e.said && this.game.time - e.t < EVENT_LIFE ? e : null;
    }

    _loadHeard() {
      try {
        const raw = localStorage.getItem(HEARD_KEY);
        const list = raw ? JSON.parse(raw) : [];
        if (Array.isArray(list)) for (const id of list) if (typeof id === 'string') this._old.add(id);
        this._order = Array.isArray(list) ? list.filter((x) => typeof x === 'string').slice(-HEARD_MAX) : [];
      } catch (err) {
        this._order = [];
      }
    }

    _markHeard(bit) {
      this._heard.add(bit.id);
      const i = this._order.indexOf(bit.id);
      if (i >= 0) this._order.splice(i, 1);
      this._order.push(bit.id);
      if (this._order.length > HEARD_MAX) this._order.splice(0, this._order.length - HEARD_MAX);
      try {
        localStorage.setItem(HEARD_KEY, JSON.stringify(this._order));
      } catch (err) {
        /* private window: the session still remembers */
      }
    }

    /** Every bit, by station, with its id, length and placeholders (built once). */
    _build() {
      if (this._pools) return this._pools;
      const D = this.data;
      const pools = [[], [], []];
      const add = (b) => {
        const text = b.lines.map((l) => l[1]).join(' ');
        const ph = [];
        text.replace(/\{(\w+)\}/g, (m, k) => {
          if (ph.indexOf(k) < 0) ph.push(k);
          return m;
        });
        const bit = Object.assign(b, { id: hash(b.lines.map((l) => l[0] + ':' + l[1]).join('|')), ph, est: this._estimate(text, b.lines.length) });
        const h = b.host && D.hosts[b.host];
        if (h) pools[h.station].push(bit);
        else for (const p of pools) p.push(bit); // adverts: every station
      };
      // (With the story's own radio lines, from before there was a host system.)
      const old = (VH.Data.story && VH.Data.story.activities && VH.Data.story.activities.radio) || [];
      for (const b of allBits(D, old)) add(b);
      this._pools = pools;
      return pools;
    }

    _estimate(text, n) {
      const chars = text.replace(/\([^)]*\)/g, '').length;
      return chars * 0.066 + n * 0.45 + 0.4;
    }

    // ---------------------------------------------------------- the rules
    _mode() {
      const m = this.game.settings.get('audio.radioHosts');
      return m === 'less' || m === 'off' ? m : 'on';
    }

    _clean() {
      const s = this.game.settings;
      return s.get('audio.radioLanguage') === 'clean' || !s.get('accessibility.strongLanguage');
    }

    /** Could a host start talking on this station right now? */
    _free(index) {
      const g = this.game;
      const r = g.radio;
      if (!this.data || this._mode() === 'off' || index > 2 || index < 0) return false;
      if (!r || !r.active || r.station.index !== index) return false;
      if (!g.player || !g.player.inVehicle || g.state !== 'playing') return false;
      if (g.dialogue && g.dialogue.active) return false;
      if (document.body.classList.contains('cutscene')) return false; // (the caption is hidden there)
      return !this.cur;
    }

    /** Is the bit on air still allowed? */
    _stillOk() {
      const c = this.cur;
      const g = this.game;
      const r = g.radio;
      if (!r || !r.active || r.station.index !== c.station) return false;
      if (!g.player.inVehicle || (g.state !== 'playing' && g.state !== 'dialog')) return false;
      if (g.dialogue && g.dialogue.active) return false;
      // A cutscene with nobody talking (a mission's establishing shot) hides the caption: stop, don't talk on unseen.
      if (document.body.classList.contains('cutscene')) return false;
      return this._mode() !== 'off';
    }

    // ------------------------------------------------------ VH.Radio hooks
    /** The song on air just ended. True: hold the next song (a segment between songs). */
    songEnd(index, info) {
      if (!this._free(index)) return false;
      const f = FREQ[this._mode()];
      this._songs++;
      if (this._songs >= this._segDue) {
        const seg = this._pickSegment(index, info);
        if (seg) {
          this._songs = 0;
          this._segDue = f.seg[0] + Math.floor(Math.random() * (f.seg[1] - f.seg[0] + 1));
          this._wait = setTimeout(() => {
            this._wait = null;
            if (this._free(index) && this.game.radio.holding) this._air(seg, 'hold', index);
            else if (this.game.radio) this.game.radio.release();
          }, (info.endIn + 0.5) * 1000);
          return true;
        }
      }
      if (Math.random() > f.link) return false;
      const link = this._pickLink(index, info, false);
      if (!link) return false;
      clearTimeout(this._wait);
      // Over the next song's intro, once its title card has gone (the caption would cover it).
      this._wait = setTimeout(() => {
        this._wait = null;
        if (this._free(index)) this._air([link], 'over', index);
      }, (info.startIn + TALK_IN) * 1000);
      return false;
    }

    /** The station or the power changed. */
    onTune(index, active) {
      clearTimeout(this._wait);
      this._wait = null;
      if (this.cur && (!active || index !== this.cur.station)) this._end(true);
    }

    // ------------------------------------------------------------ choosing
    _context(index, info) {
      const g = this.game;
      const v = g.player.vehicle;
      const env = g.environment;
      const hours = env ? env.hours : 12;
      const C = {
        index, hours, night: hours >= 20 || hours < 6,
        weather: (g.weather && g.weather.state) || 'clear',
        wanted: (g.police && g.police.level) || 0,
        districtId: g._district ? g._district.id : null,
        online: !!(g.mp && g.mp.active),
        // (A motorbike is a 'car' to the game but a 'bike' here, with no car class.)
        v, cls: v && !v.isBike ? v.cls : null, kind: v ? (v.isBike ? 'bike' : v.kind) : null, make: null, type: v ? v.type : null, police: !!(v && v.isPolice), kmh: 0,
        f: {},
      };
      const F = C.f;
      if (info) {
        F.title = info.title || null;
        F.artist = info.artist || null;
        F.next = info.next || null;
        F.nextArtist = info.nextArtist || null;
      }
      F.time = spokenTime(hours);
      F.daypart = hours < 5 ? 'night' : hours < 12 ? 'morning' : hours < 17 ? 'afternoon' : hours < 21 ? 'evening' : 'night';
      F.district = g._district && g._district.name ? this.data.SPOKEN[g._district.id] || g._district.name : null;
      F.road = typeof g._road === 'string' && g._road ? g._road : null;
      if (v && v.spec) {
        const make = v.spec.make || '';
        const model = v.name || v.spec.name || '';
        C.make = make;
        F.make = make || null;
        F.model = model || null;
        F.car = make && model.indexOf(make) !== 0 ? make + ' ' + model : model || null;
        if (F.car) F.a_car = (/^[aeiou]/i.test(F.car) ? 'an ' : 'a ') + F.car;
        let kmh = 0;
        try {
          kmh = v.hudInfo ? v.hudInfo().kmh : Math.abs(v.vF || 0) * 3.6;
        } catch (err) {
          kmh = 0;
        }
        C.kmh = kmh;
        F.speed = kmh > 15 ? words(Math.round(kmh / 5) * 5) : null;
      }
      F.stars = C.wanted > 0 ? words(C.wanted) : null;
      if (C.online) {
        const me = g.mp.name;
        F.me = me ? String(me) : null;
        const others = [];
        const P = g.mp.puppets && g.mp.puppets.players;
        if (P) for (const r of P.values()) if (r && r.name) others.push(String(r.name));
        F.player = others.length ? others[Math.floor(Math.random() * others.length)] : null;
        C.others = others.length;
      }
      return C;
    }

    _hostsOn(index, hours) {
      const H = this.data.hosts;
      const on = {};
      for (const k of Object.keys(H)) if (H[k].station === index && (!H[k].hours || inHours(hours, H[k].hours))) on[k] = true;
      return on;
    }

    /** Does the bit fit now (host on air, conditions, placeholders, language)? */
    _fits(b, C, on, clean) {
      if (b.host && !on[b.host]) return false;
      if (clean && b.adult) return false;
      for (const k of b.ph) if (!C.f[k]) return false;
      const w = b.when;
      if (!w) return true;
      const m = this.game.missions;
      if (w.after || w.flag) {
        if (C.online) return false; // online: no story beats (spoilers)
        if (w.after && !(m && m.completed[w.after])) return false;
        if (w.flag && !(m && m.flags[w.flag])) return false;
        // News gets old: on air for a while after the job, then never (a job done before this was kept: old news).
        if (b.news && w.after) {
          const done = this.news[w.after];
          if (typeof done !== 'number' || (this.game.playTime || 0) - done >= NEWS_LIFE) return false;
        }
      }
      if (w.night !== undefined && w.night !== C.night) return false;
      if (w.hours && !inHours(C.hours, w.hours)) return false;
      if (w.weather && w.weather.indexOf(C.weather) < 0) return false;
      if (w.wanted !== undefined && C.wanted < w.wanted) return false;
      if (w.wantedMax !== undefined && C.wanted > w.wantedMax) return false;
      if (w.event && !this._recent(w.event)) return false;
      if (w.cls && w.cls.indexOf(C.cls) < 0) return false;
      if (w.kind && w.kind.indexOf(C.kind) < 0) return false;
      if (w.make && w.make.indexOf(C.make) < 0) return false;
      if (w.type && w.type.indexOf(C.type) < 0) return false;
      if (w.police !== undefined && w.police !== C.police) return false;
      if (w.speed !== undefined && C.kmh < w.speed) return false;
      if (w.district && w.district.indexOf(C.districtId) < 0) return false;
      if (w.mp && !(C.online && C.others)) return false;
      if (w.offline && C.online) return false;
      return true;
    }

    /** Unheard bits of these kinds that fit, freshest first: never this session, then not last session either. */
    _candidates(pool, kinds, C, on, maxLen) {
      const clean = this._clean();
      const fit = [];
      for (const b of pool) if (kinds[b.kind] && b.est <= maxLen && this._fits(b, C, on, clean)) fit.push(b);
      const fresh = fit.filter((b) => !this._heard.has(b.id) && !this._old.has(b.id));
      if (fresh.length) return fresh;
      const notToday = fit.filter((b) => !this._heard.has(b.id));
      if (notToday.length) return notToday;
      // Everything has been heard this session: the longest-ago half.
      fit.sort((a, b) => this._order.indexOf(a.id) - this._order.indexOf(b.id));
      return fit.slice(0, Math.max(1, Math.ceil(fit.length / 2)));
    }

    _pickKind(weights, pool, C, on, maxLen) {
      let ok = [];
      for (const k of Object.keys(weights)) {
        if (!weights[k]) continue;
        const one = {};
        one[k] = 1;
        const list = this._candidates(pool, one, C, on, maxLen);
        if (list.length) ok.push([k, weights[k], list, list.some((b) => !this._heard.has(b.id))]);
      }
      // A kind with nothing new this session sits out until every kind has run dry (no repeats on a long drive).
      if (ok.some((x) => x[3])) ok = ok.filter((x) => x[3]);
      if (!ok.length) return null;
      let total = 0;
      for (const x of ok) total += x[1];
      let r = Math.random() * total;
      for (const [, w, list] of ok) {
        r -= w;
        if (r <= 0) return list[Math.floor(Math.random() * list.length)];
      }
      const last = ok[ok.length - 1][2];
      return last[Math.floor(Math.random() * last.length)];
    }

    /** The reactive line for a recent event or the wanted level, if any. */
    _pickTraffic(pool, C, on, maxLen) {
      // (Only lines not heard yet this session: a long chase runs out of news rather than repeating it.)
      const list = this._candidates(pool, { traffic: 1 }, C, on, maxLen).filter((b) => !this._heard.has(b.id) && b.when && (b.when.event || b.when.wanted));
      if (!list.length) return null;
      // An event beats the plain wanted level; the newest event first. Of the wanted-level lines, the one
      // written for the most stars that fits (three stars: the helicopters, not "the police are after someone").
      let best = null;
      let bestT = -1e9;
      for (const b of list) {
        const e = b.when.event ? this._recent(b.when.event) : null;
        const t = e ? e.t : (this.ev.wanted ? this.ev.wanted.t : -1e8) - 1000 + (b.when.wanted || 0);
        if (t > bestT || (t === bestT && Math.random() < 0.5)) {
          best = b;
          bestT = t;
        }
      }
      return best;
    }

    _pickLink(index, info, flash) {
      const pool = this._build()[index];
      const C = this._context(index, info);
      const on = this._hostsOn(index, C.hours);
      const hot = EVENTS.some((k) => this._recent(k)) || C.wanted > 0;
      if (hot && (flash || Math.random() < 0.75)) {
        const t = this._pickTraffic(pool, C, on, LINK_MAX);
        if (t || flash) return t ? this._fill(t, C) : null;
      }
      const kinds = Object.assign({}, LINK_KINDS);
      if (C.weather === 'rain' || C.weather === 'storm') kinds.weather *= 3;
      if (!info || !info.title) kinds.outro = 0;
      if (!info || !info.next) kinds.intro = 0;
      const b = this._pickKind(kinds, pool, C, on, LINK_MAX);
      return b ? this._fill(b, C) : null;
    }

    /** A segment between songs: an ad break (two adverts), or one longer bit. */
    _pickSegment(index, info) {
      const pool = this._build()[index];
      const C = this._context(index, info);
      const on = this._hostsOn(index, C.hours);
      const first = this._pickKind(SEG_KINDS, pool, C, on, SEG_MAX);
      if (!first) return null;
      const out = [this._fill(first, C)];
      let left = SEG_MAX - first.est;
      if (first.kind === 'ad') {
        const second = this._candidates(pool, { ad: 1 }, C, on, left).filter((b) => b.id !== first.id && !this._heard.has(b.id));
        if (second.length) {
          const b = second[Math.floor(Math.random() * second.length)];
          out.push(this._fill(b, C));
          left -= b.est;
        }
      }
      // Back from the break: the station's name, the next song.
      const back = this._candidates(pool, { ident: 1, intro: 1 }, C, on, Math.min(12, left)).filter((b) => !this._heard.has(b.id));
      if (back.length && Math.random() < 0.7) out.push(this._fill(back[Math.floor(Math.random() * back.length)], C));
      return out;
    }

    /** The lines of a bit with its placeholders filled, ready to say. */
    _fill(b, C) {
      const H = this.data.hosts;
      const V = this.data.voices;
      const lines = b.lines.map(([who, text]) => {
        const h = H[who];
        const v = V[who];
        const id = h ? h.id : v ? v.id : who;
        const color = h ? h.color : v ? v.color : '#ffffff';
        return [id, fillIn(text, C.f), color];
      });
      return { bit: b, lines };
    }

    // ------------------------------------------------------------- on air
    /** Put picked bits on air. mode 'hold': between songs (the radio waits); 'over': over the music, ducked. */
    _air(picked, mode, index) {
      const r = this.game.radio;
      const lines = [];
      picked.forEach((p, i) => {
        if (i) lines.push(null); // a breath between two bits
        this._markHeard(p.bit);
        if (p.bit.when && p.bit.when.event) {
          const e = this.ev[p.bit.when.event];
          if (e) e.said = true;
        }
        for (const l of p.lines) lines.push(l);
      });
      this.cur = { lines, i: 0, mode, station: index, token: ++this._token, timer: null, kinds: picked.map((p) => p.bit.kind) };
      if (mode !== 'hold') r.setTalkDuck(1);
      clearInterval(this._watch);
      this._watch = setInterval(() => {
        if (this.cur && !this._stillOk()) this._end(true);
      }, 250);
      this._line();
    }

    _line() {
      const c = this.cur;
      if (!c) return;
      if (c.i >= c.lines.length) {
        this._end(false);
        return;
      }
      const L = c.lines[c.i++];
      if (!L) {
        this._caption(null);
        c.timer = setTimeout(() => this._line(), 650);
        return;
      }
      this._caption(L);
      this._say(L, () => {
        if (this.cur === c) c.timer = setTimeout(() => this._line(), 260);
      });
    }

    /** The parts of a line to speak: words, and (Clean) a bleep where each swear word was. */
    _parts(text) {
      const re = this.data.SWEARS;
      if (!this._clean()) return [{ text }];
      const out = [];
      let last = 0;
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text))) {
        if (m.index > last) out.push({ text: text.slice(last, m.index) });
        out.push({ bleep: Math.min(0.6, 0.14 + 0.055 * m[0].length) });
        last = m.index + m[0].length;
        if (!m[0].length) re.lastIndex++;
      }
      if (last < text.length) out.push({ text: text.slice(last) });
      re.lastIndex = 0;
      return out;
    }

    _say(L, done) {
      const c = this.cur;
      const parts = this._parts(L[1]);
      let k = 0;
      const step = () => {
        if (this.cur !== c) return;
        if (k >= parts.length) {
          done();
          return;
        }
        const p = parts[k++];
        if (p.bleep) {
          if (this._voiced()) this.game.radio.bleep(p.bleep);
          c.timer = setTimeout(step, p.bleep * 1000 + 40);
          return;
        }
        this._utter(L[0], p.text, step);
      };
      step();
    }

    _voiced() {
      const d = this.game.dialogue;
      return !!(d && d._voices && d._voices.length && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined');
    }

    _volume() {
      const a = this.game.settings.data.audio;
      return Math.max(0, Math.min(1, a.master * Math.min(1, a.music * 1.4)));
    }

    /** Speak some words in a host's voice; next() when they are done. (again: once more after police dispatch cut in) */
    _utter(id, text, next, tries, again) {
      const c = this.cur;
      const d = this.game.dialogue;
      const cast = d && d.cast[id];
      const spoken = text.replace(/\([^)]*\)/g, ' ').replace(/\s*\ue000/g, ', ').replace(/\ue001/g, ',').replace(/,\s*([,.!?])/g, '$1').replace(/\s+/g, ' ').trim();
      const est = this._estimate(text, 0) / ((cast && cast.voice && cast.voice.rate) || 1);
      if (!spoken.replace(/[\s.…,!?;:'"’-]/g, '') || !this._voiced() || !cast || !cast.voice) {
        // Nothing to say out loud (or no voices): give the caption its reading time.
        c.timer = setTimeout(next, spoken ? Math.max(1200, est * 1000) : 120);
        return;
      }
      const synth = window.speechSynthesis;
      if ((synth.speaking || synth.pending) && !this._u) {
        // Somebody else is talking (police dispatch): wait for them, but not for long.
        if ((tries || 0) > 24) {
          this._end(true);
          return;
        }
        c.timer = setTimeout(() => this.cur === c && this._utter(id, text, next, (tries || 0) + 1, again), 250);
        return;
      }
      let u;
      let parts;
      let say;
      let k = 0;
      try {
        const voice = d._voiceFor(id);
        const pros = d._prosody(spoken, cast.voice, voice); // (on a natural voice: pitch 1, feeling from pace and volume)
        // A long line in pieces at sentence ends, as dialogue does: some voices stop after ~15 seconds.
        parts = d._chunks ? d._chunks(pros.words) : [pros.words];
        say = (text) => {
          const x = new SpeechSynthesisUtterance(text);
          if (voice) {
            x.voice = voice;
            if (voice.lang) x.lang = voice.lang;
          }
          x.pitch = pros.pitch;
          x.rate = pros.rate;
          x.volume = this._volume() * pros.volume;
          x.onend = (e) => {
            // The next piece straight away; the line is over after the last one.
            if (!fin && this.cur === c && ++k < parts.length) {
              say(parts[k]);
              return;
            }
            end(e);
          };
          x.onerror = end;
          u = x;
          this._u = x; // (a reference: Chromium drops onend for utterances it garbage-collects)
          synth.speak(x);
        };
      } catch (err) {
        c.timer = setTimeout(next, est * 1000);
        return;
      }
      let fin = false;
      const end = (e) => {
        if (fin) return;
        fin = true;
        clearTimeout(guard);
        if (this._u === u) this._u = null;
        if (this.cur !== c) return;
        // Somebody else took the voice. Dialogue: that's the end of this bit. Police dispatch: say it again
        // once they've finished (once), as a host does when the traffic desk cuts in.
        if (e && e.type === 'error' && (e.error === 'interrupted' || e.error === 'canceled')) {
          if (again || (this.game.dialogue && this.game.dialogue.active)) this._end(true);
          else c.timer = setTimeout(() => this.cur === c && this._utter(id, text, next, 0, true), 300);
          return;
        }
        next();
      };
      const guard = setTimeout(() => end(null), (est * 2.4 + 4) * 1000); // never wait for a voice forever
      try {
        say(parts[0]);
      } catch (err) {
        end(null);
      }
    }

    _caption(L) {
      const hud = this.game.hud;
      if (!hud || !hud.radioTalk) return;
      if (!L) {
        hud.radioTalk(null);
        return;
      }
      if (!this.game.settings.get('accessibility.subtitles') && this._voiced()) {
        hud.radioTalk(null);
        return;
      }
      const d = this.game.dialogue;
      const c = d && d.cast[L[0]];
      let html = esc(L[1]);
      if (this._clean()) {
        const re = this.data.SWEARS;
        re.lastIndex = 0;
        html = html.replace(re, (w) => w[0] + '*'.repeat(Math.max(2, w.length - 1)));
        re.lastIndex = 0;
      }
      html = html.replace(/\(([^)]*)\)/g, '<i>($1)</i>').replace(/\ue000/g, '(').replace(/\ue001/g, ')');
      const inp = this.game.input;
      const key = inp && inp.bindings && inp.bindings.radioSkip && inp.bindings.radioSkip[0];
      hud.radioTalk({ name: c ? c.fullName || c.name : '', html, color: L[2], skip: key ? VH.util.keyLabel(key) : null });
    }

    /** The bit on air is over (aborted: cut short). */
    _end(aborted) {
      const c = this.cur;
      if (!c) return;
      this.cur = null;
      clearTimeout(c.timer);
      clearInterval(this._watch);
      this._watch = null;
      const g = this.game;
      if (this._u) {
        const u = this._u;
        this._u = null;
        u.onend = u.onerror = null;
        // Our voice is still going: stop it, unless dialogue has already taken over (it cancelled us).
        if (!(g.dialogue && g.dialogue.active)) {
          try {
            window.speechSynthesis.cancel();
          } catch (err) {
            /* ignore */
          }
        }
      }
      if (g.hud && g.hud.radioTalk) g.hud.radioTalk(null);
      if (g.radio) {
        g.radio.setTalkDuck(0);
        if (c.mode === 'hold') g.radio.release();
      }
      this._lastEnd = g.time;
      this.last = { kinds: c.kinds, aborted: !!aborted, at: g.time };
    }

    /** N (Settings → Controls): skip what the host is saying. */
    skip() {
      if (this.cur) this._end(true);
    }

    // ------------------------------------------------------------ system
    update(dt) {
      const g = this.game;
      if (!this.data) return;
      if (g.radio && g.radio.host !== this) g.radio.host = this;
      if (g.input && g.input.consume('radioSkip') && this.cur) this.skip();
      if (this.cur && !this._stillOk()) this._end(true);
      // The radio stopped waiting for a segment (its 60 s safety limit) while the host was still talking:
      // the next song has started, so the host talks over it with the music down, as over a link.
      if (this.cur && this.cur.mode === 'hold' && g.radio && !g.radio.holding) {
        this.cur.mode = 'over';
        g.radio.setTalkDuck(1);
      }
      this._flashT -= dt;
      if (this._flashT > 0) return;
      this._flashT = 0.5;
      // A big moment mid-song: the host cuts in (Radio hosts: On only).
      const r = g.radio;
      if (!r || !r.active || r.holding || this.cur || this._wait || this._mode() !== 'on') return;
      if (g.time - this._lastFlash < FLASH_EVERY || g.time - this._lastEnd < 30) return;
      const big = (this._new('wanted', 8) && g.police && g.police.level >= 2) || this._new('evaded', 6) || this._new('rampage', 10) || this._new('explode', 8) || (this._new('crash', 4) && this.ev.crash.n > 24);
      if (!big || !this._free(r.station.index)) return;
      const np = r.nowPlaying;
      const link = this._pickLink(r.station.index, np ? { title: np.title, artist: np.artist } : null, true);
      if (!link) return;
      // Not if the song would end under it (the next song's title card would cover the caption): the next link will.
      if (r.timeLeft < link.bit.est * 1.25 + 2) return;
      this._lastFlash = g.time;
      if (this.ev.wanted) this.ev.wanted.said = true;
      this._air([link], 'over', r.station.index);
    }

    reset() {
      this.stop();
      this.ev = {};
      this.news = {};
      this._kills.length = 0;
      this._songs = 0;
    }

    /** Saved with the story: when each job was done (what's still news). Online there's no story: nothing. */
    serialize() {
      if (this.game.mp && this.game.mp.active) return undefined;
      return { news: Object.assign({}, this.news) };
    }

    load(d) {
      this.news = {};
      const n = d && d.news;
      if (n && typeof n === 'object') for (const k of Object.keys(n)) if (typeof n[k] === 'number') this.news[k] = n[k];
    }

    stop() {
      this._end(true);
      clearTimeout(this._wait);
      this._wait = null;
      if (this.game.radio) this.game.radio.release();
    }
  }

  RadioHosts.words = words; // exposed for tools/radio-test.mjs
  RadioHosts.fillIn = fillIn;
  RadioHosts.spokenTime = spokenTime;
  RadioHosts.PLACEHOLDERS = PH;
  RadioHosts.EVENTS = EVENTS;
  RadioHosts.allBits = allBits;
  RadioHosts.NEWS_LIFE = NEWS_LIFE;
  VH.RadioHosts = RadioHosts;
})();
