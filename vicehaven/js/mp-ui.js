/*
 * mp-ui.js — everything Multiplayer puts on the screen (VH.MPUI, made by game.mp
 * on the first Multiplayer click; docs/dev/MP_DESIGN.md §5.2, §5.10, §5.13).
 *
 *   the Multiplayer screen    name and outfit (first time; remembered), Chat on/off,
 *                             Advanced → Server, Play, and why a connection failed
 *   in play                   the chat box (T or Enter) and its feed, the player list
 *                             (hold L, or D-pad right), connection banners, the
 *                             pause menu's Players pane (Mute, Chat on/off) and the
 *                             Leave Multiplayer label
 *
 * Styles: css/mp.css. Nothing here exists until the first click.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const el = (tag, cls, text) => VH.util.el(tag, cls, text);
  const hex = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0');

  const FEED_MAX = 8;
  const FEED_FADE = 12; // s a line stays before it fades
  const CHAT_MAX = 120;
  const CODES = { 4000: 'timeout', 4001: 'flood', 4002: 'version', 4003: 'full', 4004: 'hello', 4005: 'going' };

  class MPUI {
    constructor(session) {
      this.s = session;
      this.game = session.game;
      this.prof = VH.MPProfile;
      this._buildScreen();
      this._phase = 'screen';
    }

    // ===================================================== the screen
    _buildScreen() {
      const ui = this.game.ui;
      const scr = ui._screen('mp', 'screen-mp');
      const panel = el('div', 'panel mp-panel');
      const head = el('div', 'panel-head');
      head.append(el('h2', '', 'Multiplayer'));
      head.append(el('span', 'mp-sub', 'Up to 8 in one world'));
      panel.append(head);
      panel.append(el('p', 'pane-note', 'One Vicehaven for everyone online: drive, ride, fly, explore and cause trouble together. No story jobs here, and your story save is never touched: Multiplayer has its own cash, guns and progress.'));
      this.noServer = el('p', 'mp-warn', 'No server is set up yet. Whoever runs your server can put its address under Advanced (see server/README.md).');
      panel.append(this.noServer);

      // You: the remembered name and outfit, or the editor on a first visit.
      this.card = el('div', 'mp-card');
      this.cardChip = el('span', 'mp-chip');
      this.cardName = el('b', 'mp-card-name', '');
      const change = this._btn('Change', () => this._edit(true));
      change.classList.add('mp-small');
      this.card.append(this.cardChip, el('span', 'mp-card-label', 'Playing as'), this.cardName, change);
      panel.append(this.card);

      this.editor = el('div', 'mp-editor');
      const nameRow = el('label', 'mp-field');
      nameRow.append(el('span', 'mp-field-label', 'Your name'));
      this.nameInput = el('input', 'mp-input');
      this.nameInput.type = 'text';
      this.nameInput.maxLength = 16;
      this.nameInput.placeholder = '3 to 16 letters or numbers';
      this.nameInput.autocomplete = 'off';
      this.nameInput.spellcheck = false;
      this.nameInput.addEventListener('input', () => this._checkName());
      this.nameNote = el('span', 'mp-field-note', '');
      nameRow.append(this.nameInput, this.nameNote);
      this.editor.append(nameRow);

      this.editor.append(el('div', 'mp-field-label', 'Outfit'));
      const presets = el('div', 'mp-presets');
      this.presetBtns = [];
      this.prof.PRESETS.forEach((p) => {
        const b = el('button', 'mp-preset');
        b.type = 'button';
        const sw = el('span', 'mp-preset-sw');
        for (let i = 0; i < 6; i++) {
          const c = el('i');
          c.style.background = hex(p.look[i]);
          sw.append(c);
        }
        b.append(sw, el('span', 'mp-preset-name', p.name));
        b.addEventListener('click', () => {
          VH.events.emit('ui:click', {});
          this.look = p.look.slice();
          this._refreshLook();
        });
        presets.append(b);
        this.presetBtns.push(b);
      });
      this.editor.append(presets);

      const labels = { skin: 'Skin', hair: 'Hair', top: 'Top', shirt: 'Shirt', bottom: 'Bottoms', shoes: 'Shoes' };
      this.swRows = [];
      const sws = el('div', 'mp-swatches');
      this.prof.SLOT_NAMES.forEach((slot, i) => {
        const row = el('div', 'mp-sw-row');
        row.append(el('span', 'mp-sw-label', labels[slot]));
        const box = el('span', 'mp-sw-list');
        for (const c of this.prof.SWATCHES[slot]) {
          const b = el('button', 'mp-sw');
          b.type = 'button';
          b.style.background = hex(c);
          b.title = labels[slot];
          b.addEventListener('click', () => {
            this.look[i] = c;
            this._refreshLook();
          });
          b._c = c;
          box.append(b);
        }
        row.append(box);
        sws.append(row);
        this.swRows.push(box);
      });
      this.editor.append(sws);
      const toggles = el('div', 'mp-toggles');
      this.styleBtns = [];
      [['Cap', 1], ['Long hair', 2], ['Bag', 4]].forEach(([label, bit]) => {
        const b = this._btn(label, () => {
          this.look[6] ^= bit;
          this._refreshLook();
        });
        b.classList.add('mp-small', 'mp-toggle');
        b._bit = bit;
        toggles.append(b);
        this.styleBtns.push(b);
      });
      this.editor.append(toggles);
      panel.append(this.editor);

      // Chat on/off, and the server under Advanced.
      const opts = el('div', 'mp-opts');
      this.chatBtn = this._btn('Chat: On', () => this._toggleChat());
      this.chatBtn.classList.add('mp-small');
      opts.append(this.chatBtn);
      panel.append(opts);
      const adv = el('details', 'mp-advanced');
      adv.append(el('summary', '', 'Advanced'));
      const srow = el('label', 'mp-field');
      srow.append(el('span', 'mp-field-label', 'Server'));
      this.serverInput = el('input', 'mp-input');
      this.serverInput.type = 'text';
      this.serverInput.placeholder = 'wss://… or ws://…';
      this.serverInput.spellcheck = false;
      this.serverInput.autocomplete = 'off';
      this.serverNote = el('span', 'mp-field-note', '');
      srow.append(this.serverInput, this.serverNote);
      const srv = el('div', 'mp-opts');
      const save = this._btn('Use this server', () => this._saveServer());
      const reset = this._btn('Reset', () => {
        this.prof.setServer(null);
        this._refresh();
        this.serverNote.textContent = VH.MP_SERVER_URL ? 'Back to the built-in server.' : 'No built-in server in this copy.';
      });
      save.classList.add('mp-small');
      reset.classList.add('mp-small');
      srv.append(save, reset);
      adv.append(srow, srv);
      panel.append(adv);

      this.status = el('p', 'mp-status', '');
      panel.append(this.status);
      const foot = el('div', 'panel-foot');
      this.backBtn = this._btn('Back', () => this._back());
      this.playBtn = this._btn('Play', () => this._play(), true);
      foot.append(this.backBtn, this.playBtn);
      panel.append(foot);
      scr.append(panel);
      this.screen = scr;
      this._onScreenKey = (e) => {
        if (this.game.ui.current !== 'mp' || e.code !== 'Escape') return;
        const t = e.target;
        if (t && t.tagName === 'INPUT') {
          t.blur();
          return;
        }
        this._back();
      };
      window.addEventListener('keydown', this._onScreenKey);
    }

    _btn(label, fn, primary) {
      return this.game.ui._button(label, fn, { primary: !!primary });
    }

    openScreen() {
      const pr = this.prof.load();
      this.profile = pr;
      this.look = pr ? pr.look.slice() : this.prof.PRESETS[Math.floor(Math.random() * this.prof.PRESETS.length)].look.slice();
      this.nameInput.value = pr ? pr.name : '';
      this._edit(!pr);
      this._phase = 'screen';
      this.status.textContent = '';
      this.status.className = 'mp-status';
      this.game.ui.show('mp', true);
      this._refresh();
      if (!pr) setTimeout(() => this.nameInput.focus({ preventScroll: true }), 50);
    }

    _edit(on) {
      this.editing = on;
      this.editor.style.display = on ? '' : 'none';
      this.card.style.display = on ? 'none' : '';
    }

    _refresh() {
      const url = this.prof.serverUrl();
      this.noServer.style.display = url ? 'none' : '';
      this.serverInput.value = this.prof.savedServer() || VH.MP_SERVER_URL || '';
      const prefs = this.prof.prefs();
      this.chatBtn.querySelector('.btn-label').textContent = prefs.chat ? 'Chat: On' : 'Chat: Off';
      if (this.profile) {
        this.cardName.textContent = this.profile.name;
        this.cardChip.style.background = hex(this.profile.look[2]);
      }
      this._refreshLook();
      this._checkName();
    }

    _refreshLook() {
      const L = this.look;
      this.swRows.forEach((box, i) => {
        for (const b of box.children) b.classList.toggle('on', b._c === L[i]);
      });
      for (const b of this.styleBtns) b.classList.toggle('on', !!(L[6] & b._bit));
      this.presetBtns.forEach((b, i) => {
        const p = this.prof.PRESETS[i].look;
        b.classList.toggle('on', p.every((v, k) => v === L[k]));
      });
    }

    _checkName() {
      const c = this.prof.checkName(this.editing ? this.nameInput.value : this.profile ? this.profile.name : '');
      this.nameNote.textContent = this.editing ? (c.ok ? 'Others will see “' + c.name + '”.' : c.why) : '';
      this.nameNote.classList.toggle('bad', !c.ok && this.nameInput.value.length > 0);
      const url = this.prof.serverUrl();
      this.playBtn.disabled = !c.ok || !url || this._phase === 'connecting';
      return c;
    }

    _toggleChat() {
      const p = this.prof.prefs();
      p.chat = !p.chat;
      this.prof.setPrefs(p);
      if (this.s.prefs) this.s.prefs.chat = p.chat;
      this._refresh();
      this._refreshPane();
      this._renderFeed();
    }

    _saveServer() {
      const url = this.prof.checkServer(this.serverInput.value);
      if (!url) {
        this.serverNote.textContent = 'That doesn’t look like a server address (it starts with wss:// or ws://).';
        this.serverNote.classList.add('bad');
        return;
      }
      this.serverNote.classList.remove('bad');
      this.prof.setServer(url === VH.MP_SERVER_URL ? null : url);
      this.serverNote.textContent = 'Saved.';
      this._refresh();
    }

    _back() {
      if (this._phase === 'connecting') {
        this._phase = 'screen';
        this.s._closeNet(1000);
        this.status.textContent = '';
        this._checkName();
        return;
      }
      this.game.ui.back();
      if (!this.game.ui.current) this.game.ui.show('title');
    }

    _play() {
      const c = this._checkName();
      const url = this.prof.serverUrl();
      if (!c.ok || !url) return;
      // The profile: made on a first visit, otherwise its name and look updated.
      let pr = this.prof.load();
      if (!pr) pr = this.prof.create(c.name, this.look);
      else {
        pr.name = c.name;
        pr.look = this.look.slice();
      }
      this.prof.save(pr);
      this.profile = pr;
      this._edit(false);
      this._refresh();
      this._phase = 'connecting';
      this.playBtn.disabled = true;
      this.status.className = 'mp-status';
      this.status.textContent = 'Finding a world…';
      this.s.connect(pr, url);
    }

    /** Is the screen still waiting for this welcome (not backed out of)? */
    waitingForWelcome() {
      return this._phase === 'connecting';
    }

    /** A connection that never got as far as the world. */
    connectFailed(code, why) {
      this._phase = 'screen';
      this.status.className = 'mp-status bad';
      this.status.textContent = this.closeReason(code, why, true);
      this._checkName();
      this.playBtn.querySelector('.btn-label').textContent = 'Try again';
    }

    /** Plain words for a close code (docs/dev/MP_DESIGN.md §5.13). */
    closeReason(code, why, before) {
      const c = CODES[code];
      if (c === 'version') return 'Your game is older (or newer) than the server. Get the latest copy.';
      if (c === 'full') return 'Every world is busy right now. Try again in a minute.';
      if (c === 'hello') return 'The server didn’t accept your name or outfit.';
      if (c === 'flood') return 'Disconnected: too many messages.';
      if (c === 'going') return 'The server is restarting. Try again in a moment.';
      let host = '';
      try {
        host = new URL(this.prof.serverUrl().replace(/^ws/i, 'http')).host;
      } catch (e) {
        host = this.prof.serverUrl();
      }
      return before ? 'Can’t reach the server at ' + host + '.' : why || 'Lost the server.';
    }

    /** Back on the title after being thrown out: say why on the Multiplayer screen. */
    titleNote(why) {
      this.openScreen();
      this.status.className = 'mp-status bad';
      this.status.textContent = why;
    }

    // ======================================================= in play
    started() {
      const g = this.game;
      this._phase = 'playing';
      this.playBtn.querySelector('.btn-label').textContent = 'Play';
      // The chat: the feed above the radar and the box under it.
      const root = (this.root = el('div', 'mp-hud'));
      this.feed = el('div', 'mp-feed');
      this.box = el('div', 'mp-chatbox');
      this.input = el('input', 'mp-chat-input');
      this.input.type = 'text';
      this.input.maxLength = CHAT_MAX;
      this.input.placeholder = 'Say something (Enter sends, Esc closes)';
      this.input.autocomplete = 'off';
      this.input.spellcheck = false;
      this.box.append(this.input);
      this.list = el('div', 'mp-list');
      this.banner = el('div', 'mp-banner');
      this.kills = el('div', 'mp-kills'); // stage 3: the kill feed, top right
      root.append(this.feed, this.box, this.list, this.banner, this.kills);
      (g.hud.root || document.body).append(root);
      this.lines = [];
      this._lastSent = { text: '', t: 0 };
      this.input.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.code === 'Enter' || e.code === 'NumpadEnter') {
          e.preventDefault();
          this._send();
        } else if (e.code === 'Escape') {
          e.preventDefault();
          this.closeChat();
        }
      });
      this.input.addEventListener('blur', () => {
        if (this.s.chatOpen) setTimeout(() => this.s.chatOpen && this.closeChat(), 0);
      });
      // L (hold) for the list; Enter for the chat.
      this._keyL = false;
      this._offKey = VH.events.on('input:key', (e) => this._onKey(e));
      // The pause menu: a Players button, Quit relabelled.
      const pause = g.ui.screens.pause;
      const menu = pause && pause.querySelector('.pause-menu');
      if (menu) {
        this.playersBtn = this._btn('Players', () => this._openPane());
        this.playersBtn.classList.add('mp-only');
        menu.insertBefore(this.playersBtn, menu.children[2] || null);
      }
      if (g.ui.quitBtn) g.ui.quitBtn.querySelector('.btn-label').textContent = 'Leave Multiplayer';
      this._buildPane();
      this._wasPlaying = false;
      this._listT = 0;
      this._renderFeed();
    }

    stopped() {
      const g = this.game;
      this._phase = 'screen';
      if (this._offKey) this._offKey();
      this._offKey = null;
      if (this.root) this.root.remove();
      this.root = null;
      if (this.playersBtn) this.playersBtn.remove();
      this.playersBtn = null;
      if (g.ui.quitBtn) g.ui.quitBtn.querySelector('.btn-label').textContent = 'Quit to Menu';
      if (this.pane) {
        this.pane.remove();
        delete g.ui.screens.mpplayers;
        this.pane = null;
      }
      this._closeLostDialog();
    }

    _onKey(e) {
      const g = this.game;
      if (e.code === 'KeyL') this._keyL = e.down;
      if (e.down && (e.code === 'Enter' || e.code === 'NumpadEnter') && g.state === 'playing' && this._wasPlaying && !this.s.chatOpen && !(g.minimap && g.minimap.isFullOpen) && !(g.phone && g.phone.isOpen)) this.openChat();
      if (e.down && e.code === 'Escape' && g.ui.current === 'mpplayers') g.ui.back();
    }

    /** Every frame online. */
    frame(dt) {
      const g = this.game;
      this._wasPlaying = g.state === 'playing';
      // Feed lines fade 12 s after they came (all show while the box is open).
      const now = performance.now() / 1000;
      if (this.feed) {
        for (const l of this.lines) {
          const age = now - l.t;
          const o = this.s.chatOpen ? 1 : age < FEED_FADE ? 1 : Math.max(0, 1 - (age - FEED_FADE) / 1.5);
          const q = Math.round(o * 10) / 10;
          if (q !== l.o) {
            l.o = q;
            l.el.style.opacity = String(q);
          }
        }
      }
      // The list: while L (or D-pad right) is held.
      const pad = g.input.pad;
      const held = (this._keyL || (pad && pad.connected && pad.down.has('daytime'))) && (g.state === 'playing' || g.state === 'dialog') && !this.s.chatOpen;
      if (this.list) {
        if (held !== this._listOn) {
          this._listOn = held;
          this.list.classList.toggle('show', held);
          this._listT = 0;
        }
        if (held) {
          this._listT -= dt;
          if (this._listT <= 0) {
            this._listT = 0.25;
            this._renderList();
          }
        }
      }
    }

    // ---------------------------------------------------------- chat
    openChat() {
      const g = this.game;
      if (!this.input || this.s.chatOpen) return;
      if (g.input.lastDevice === 'gamepad') return; // (D-pad right holds the list instead)
      if (!this.s.prefs.chat) {
        g.hud.showToast('Chat is off (pause menu → Players)');
        return;
      }
      if (g.state !== 'playing') return;
      this.s.chatOpen = true;
      g.input.enabled = false;
      g.input.releaseAll();
      this.box.classList.add('open');
      this.input.value = '';
      this.input.focus({ preventScroll: true });
      this._renderFeed();
    }

    closeChat() {
      const g = this.game;
      if (!this.s.chatOpen) return;
      this.s.chatOpen = false;
      this.s._chatClosedAt = performance.now();
      this.box.classList.remove('open');
      if (document.activeElement === this.input) this.input.blur();
      g.input.enabled = g.state === 'playing' || g.state === 'dialog';
      g.input.clearPresses();
      g.input.releaseAll();
      if (g.state === 'playing' && !g.input.locked) g.input.requestLock();
    }

    _send() {
      const text = this.input.value.replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX);
      this.input.value = '';
      this.closeChat();
      if (!text) return;
      const now = performance.now();
      if (text === this._lastSent.text && now - this._lastSent.t < 10000) {
        this.system('You just said that.');
        return;
      }
      this._lastSent.text = text;
      this._lastSent.t = now;
      this.s.sendChat(text);
    }

    chatLine(name, text, color) {
      this._line({ who: name, text, color, sys: false });
    }

    system(text) {
      if (!text) return;
      this._line({ who: '', text, color: '', sys: true });
    }

    _line(l) {
      if (!this.feed) return;
      l.t = performance.now() / 1000;
      l.o = -1;
      const row = el('div', 'mp-line' + (l.sys ? ' sys' : ''));
      if (!l.sys) {
        const n = el('b', 'mp-who', l.who + ':');
        n.style.color = l.color;
        row.append(n, document.createTextNode(' ' + l.text));
      } else row.textContent = l.text;
      l.el = row;
      this.lines.push(l);
      while (this.lines.length > FEED_MAX) this.lines.shift().el.remove();
      this.feed.append(row);
      this._renderFeed();
    }

    /** A kill-feed line ("Sam took out Alex"), for a few seconds; `mine`: we are in it. */
    kill(text, mine) {
      if (!this.kills) return;
      const row = el('div', 'mp-kill' + (mine ? ' mine' : ''), text);
      this.kills.append(row);
      while (this.kills.children.length > 5) this.kills.firstChild.remove();
      setTimeout(() => row.classList.add('out'), 7000);
      setTimeout(() => row.remove(), 7600);
    }

    _renderFeed() {
      if (!this.feed) return;
      const on = this.s.prefs ? this.s.prefs.chat : true;
      for (const l of this.lines) l.el.style.display = l.sys || on ? '' : 'none';
    }

    // ---------------------------------------------------------- list
    _renderList() {
      const rows = this.s.roster();
      const box = this.list;
      box.textContent = '';
      const head = el('div', 'mp-list-head');
      head.append(el('b', '', this.s.label), el('span', '', rows.length + ' / 8 · ping ' + Math.round(this.s.net ? this.s.net.rtt : 0) + ' ms'));
      box.append(head);
      for (const r of rows) {
        const row = el('div', 'mp-list-row' + (r.me ? ' me' : ''));
        const chip = el('span', 'mp-chip');
        chip.style.background = r.color;
        row.append(chip, el('span', 'mp-list-name', r.name + (r.me ? ' (you)' : '')));
        const note = r.typing ? 'typing' : r.away ? 'away' : '';
        row.append(el('span', 'mp-list-note', (r.muted ? 'muted · ' : '') + note + (r.heat ? ' ' + '★'.repeat(r.heat) : '')));
        box.append(row);
      }
    }

    // --------------------------------------------- the Players pane
    _buildPane() {
      const g = this.game;
      const scr = g.ui._screen('mpplayers', 'screen-mpplayers');
      const panel = el('div', 'panel mp-pane');
      const head = el('div', 'panel-head');
      head.append(el('h2', '', 'Players'));
      this.paneSub = el('span', 'mp-sub', '');
      head.append(this.paneSub);
      panel.append(head);
      panel.append(el('p', 'pane-note', 'The world doesn’t stop while this menu is open. Mute hides a player’s chat for this session.'));
      this.paneList = el('div', 'mp-pane-list');
      panel.append(this.paneList);
      const foot = el('div', 'panel-foot');
      this.paneChat = this._btn('Chat: On', () => this._toggleChat());
      foot.append(this.paneChat, this._btn('Back', () => g.ui.back(), true));
      panel.append(foot);
      scr.append(panel);
      this.pane = scr;
    }

    _openPane() {
      this.game.ui.show('mpplayers', true);
      this._refreshPane();
    }

    _refreshPane() {
      if (!this.pane || !this.s.active) return;
      const rows = this.s.roster();
      this.paneSub.textContent = this.s.label + ' · ' + rows.length + ' / 8';
      this.paneChat.querySelector('.btn-label').textContent = this.s.prefs.chat ? 'Chat: On' : 'Chat: Off';
      const box = this.paneList;
      box.textContent = '';
      for (const r of rows) {
        const row = el('div', 'mp-list-row' + (r.me ? ' me' : ''));
        const chip = el('span', 'mp-chip');
        chip.style.background = r.color;
        row.append(chip, el('span', 'mp-list-name', r.name + (r.me ? ' (you)' : '')));
        if (!r.me) {
          const b = this._btn(r.muted ? 'Unmute' : 'Mute', () => {
            this.s.toggleMute(r.id);
            this._refreshPane();
          });
          b.classList.add('mp-small');
          row.append(b);
        }
        box.append(row);
      }
    }

    onPause() {
      const g = this.game;
      const n = this.s.roster().length;
      g.ui.setPauseMeta(g.ui.pauseMeta.textContent + ' · ' + this.s.label + ' · ' + n + (n === 1 ? ' player' : ' players'));
      this._refreshPane();
    }

    onResume() {
      if (this.game.ui.current === 'mpplayers') this.game.ui.hideAll();
    }

    // ------------------------------------------------ connection trouble
    connection(what, tries) {
      const g = this.game;
      if (!this.banner) return;
      if (what === 'lost') {
        this.banner.textContent = 'Connection lost: reconnecting (' + tries + ')…';
        this.banner.classList.add('show');
      } else if (what === 'back') {
        this.banner.classList.remove('show');
        this._closeLostDialog();
        this.system('Back online');
      } else if (what === 'gaveup') {
        this.banner.textContent = 'Lost the server.';
        this.banner.classList.add('show');
        this._lostDialog();
      }
      if (g.hud && what === 'lost' && tries === 1) g.hud.showToast('Connection lost: reconnecting…');
    }

    _lostDialog() {
      if (this.lostBox) return;
      const box = (this.lostBox = el('div', 'mp-modal'));
      const p = el('div', 'panel mp-modal-panel');
      p.append(el('h2', '', 'Lost the server'), el('p', 'pane-note', 'The game can’t reach the server any more. You can keep trying, or leave Multiplayer (your cash and guns are saved).'));
      const foot = el('div', 'panel-foot');
      foot.append(
        this._btn('Leave Multiplayer', () => {
          this._closeLostDialog();
          this.s.quit();
        }),
        this._btn('Keep trying', () => {
          this._closeLostDialog();
          if (this.s.net) this.s.net.retry();
        }, true)
      );
      p.append(foot);
      box.append(p);
      document.body.append(box);
      this.game.input.exitLock();
    }

    _closeLostDialog() {
      if (!this.lostBox) return;
      this.lostBox.remove();
      this.lostBox = null;
    }
  }

  VH.MPUI = MPUI;
})();
