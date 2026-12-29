/*
 * outbreak-ui.js — everything Outbreak puts on the screen (VH.OutbreakUI, made by game.outbreak the first
 * time Title → Arcade is pressed; nothing here exists before that).
 *
 *   the Arcade screen      Outbreak's card: what it is, the keys, the best score and wave, the high-score
 *                          table (this browser's, never the story save), Play and Back
 *   in play                the wave and how many are left, the score, the points to spend, the combo
 *                          multiplier with its fuse, the break's countdown, the big wave banners and the
 *                          points popping up for each kill
 *   game over              OVERRUN, then the stats, the table with the new row lit, initials for it,
 *                          Play again and Quit to the title
 *
 * Styles: css/outbreak.css.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const el = (tag, cls, text) => VH.util.el(tag, cls, text);
  const num = (n) => Math.round(n).toLocaleString('en-US');
  const POPS = 6;

  class OutbreakUI {
    constructor(mode) {
      this.mode = mode;
      this.game = mode.game;
      this._buildArcade();
      this._buildHud();
      this._buildOver();
      this._v = {};
      this._popI = 0;
      if (this.game.ui.saveBtn) this.game.ui.saveBtn.classList.add('ob-hide'); // (nothing to save in Outbreak: css/outbreak.css)
      if (this.game.ui.statsBtn) this.game.ui.statsBtn.classList.add('ob-hide'); // (the story's numbers, emptied while it runs: its own are on the game-over screen)
      VH.events.on('input:key', (e) => {
        // Esc on the Arcade screen: back to the title (the game-over screen needs a choice).
        if (e.down && e.code === 'Escape' && this.game.ui.current === 'arcade') this.game.ui.back();
      });
    }

    // ===================================================== the Arcade screen
    _btn(label, fn, primary) {
      return this.game.ui._button(label, fn, { primary: !!primary });
    }

    _buildArcade() {
      const ui = this.game.ui;
      const scr = ui._screen('arcade', 'screen-arcade');
      const panel = el('div', 'panel ob-panel');
      const head = el('div', 'panel-head');
      head.append(el('h2', '', 'Arcade'), el('span', 'ob-sub', 'Never touches your story save'));
      panel.append(head);
      const card = el('div', 'ob-card');
      const logo = el('div', 'ob-logo');
      logo.append(el('span', 'ob-logo-word', 'OUTBREAK'), el('span', 'ob-logo-sub', 'Old Market · after dark'));
      card.append(logo);
      card.append(el('p', 'ob-blurb', 'The VHPD have fenced off four streets of Old Market and left you inside with a pistol and a knife. The Hungry come in waves, through the barricades and over the fences: shamblers, then runners, bloaters that burst and take their friends with them, and the brutes. Kill fast for a bigger multiplier, spend your points between waves, nail the planks back, open the gates for more room and grab what the dead drop. Nobody holds out until dawn.'));
      this.keysEl = el('ul', 'ob-keys');
      card.append(this.keysEl);
      panel.append(card);
      this.bestEl = el('div', 'ob-best');
      panel.append(this.bestEl);
      this.tableEl = el('div', 'ob-table');
      panel.append(this.tableEl);
      const foot = el('div', 'panel-foot');
      this.playBtn = this._btn('Play Outbreak', () => this.mode.start(), true);
      foot.append(this._btn('Back', () => ui.back()), this.playBtn);
      panel.append(foot);
      scr.append(panel);
    }

    openArcade() {
      const inp = this.game.input;
      this.keysEl.textContent = '';
      for (const [k, t] of [
        [inp.labelFor('interact'), 'buy from a wall, open a gate, the airdrop crate (hold it at a barricade to nail planks back)'],
        [this.mode.callKey(), 'between waves: bring the next one on now'],
        ['Knife, bat', 'kills up close are worth more points'],
        ['Headshots', 'drop them faster and score more'],
      ]) {
        const li = el('li');
        li.append(el('b', '', k), el('span', '', t));
        this.keysEl.append(li);
      }
      this._fillTable(this.tableEl, this.mode.store, null);
      const t = this.mode.store.totals;
      const best = this.mode.store.scores[0];
      this.bestEl.textContent = '';
      for (const [label, v] of [['Best score', best ? num(best.score) : '—'], ['Best wave', t.bestWave ? String(t.bestWave) : '—'], ['Games', String(t.games || 0)], ['Hungry put down', num(t.kills || 0)]]) {
        const c = el('div', 'ob-stat');
        c.append(el('span', 'ob-stat-v', v), el('span', 'ob-stat-l', label));
        this.bestEl.append(c);
      }
      this.game.ui.show('arcade', true);
      this.playBtn.focus({ preventScroll: true }); // (Enter, or A on a pad, plays)
      this._padStart();
    }

    /**
     * The Arcade screen and the game-over screen on a controller (the game's own presses are off there): the
     * D-pad or the left stick moves between the buttons, A presses one, B goes back from the Arcade screen.
     */
    _padStart() {
      const pad = this.game.input.pad;
      this._padPrev = new Set(pad && pad.down ? pad.down : []);
      this._padDir = null;
      if (this._padRaf) return;
      const tick = () => {
        this._padRaf = 0;
        const cur = this.game.ui.current;
        if (cur !== 'arcade' && cur !== 'obover') return;
        try {
          this._padStep(cur);
        } catch (err) {
          console.warn('[outbreak] pad', err);
        }
        this._padRaf = requestAnimationFrame(tick);
      };
      this._padRaf = requestAnimationFrame(tick);
    }

    _padStep(cur) {
      const pad = this.game.input.pad;
      if (!pad || !pad.connected) {
        this._padPrev.clear();
        return;
      }
      const now = pad.down;
      const prev = this._padPrev;
      const hit = (a) => now.has(a) && !prev.has(a);
      const S = 0.55;
      const dir = now.has('phone') || now.has('lights') || pad.move.y > S || pad.move.x < -S ? -1 : now.has('horn') || now.has('daytime') || pad.move.y < -S || pad.move.x > S ? 1 : 0;
      const step = dir && dir !== this._padDir ? dir : 0;
      this._padDir = dir;
      const back = hit('crouch');
      const press = hit('jump');
      prev.clear();
      for (const a of now) prev.add(a);
      if (!press && !back && !step) return;
      const scr = this.game.ui.screens[cur];
      const btns = Array.from(scr.querySelectorAll('.panel-foot button')).filter((b) => !b.disabled);
      if (!btns.length) return;
      const i = btns.indexOf(document.activeElement);
      if (press) (i >= 0 ? btns[i] : btns[btns.length - 1]).click();
      else if (back && cur === 'arcade') this.game.ui.back();
      else if (step) {
        btns[((i < 0 ? btns.length - 1 : i + step) + btns.length) % btns.length].focus();
        VH.events.emit('ui:click', {});
      }
    }

    /** The high-score table into `box`; `row` (the one just made) lit. */
    _fillTable(box, store, row) {
      box.textContent = '';
      const rows = store.scores;
      if (!rows.length) {
        box.append(el('p', 'pane-note', 'No scores yet. Be the first name on the board.'));
        return;
      }
      const t = el('table', 'ob-scores');
      const h = el('tr');
      for (const c of ['#', 'Name', 'Score', 'Wave', 'Kills', 'Date']) h.append(el('th', '', c));
      t.append(h);
      rows.forEach((s, i) => {
        const tr = el('tr', s === row ? 'ob-new' : '');
        for (const c of [String(i + 1), s.ini || 'JAY', num(s.score), String(s.wave), String(s.kills), s.date || '']) tr.append(el('td', '', c));
        t.append(tr);
      });
      box.append(t);
    }

    // =========================================================== in play
    _buildHud() {
      const root = el('div', 'ob-hud');
      const box = el('div', 'ob-box');
      this.waveEl = el('div', 'ob-wave', 'WAVE 1');
      this.leftEl = el('div', 'ob-left', '');
      this.scoreEl = el('div', 'ob-score', '0');
      this.pointsEl = el('div', 'ob-points', '');
      const mult = el('div', 'ob-mult');
      this.multEl = el('span', 'ob-mult-x', 'x1');
      this.fuse = el('i', 'ob-fuse');
      const fuseBox = el('span', 'ob-fuse-box');
      fuseBox.append(this.fuse);
      mult.append(this.multEl, fuseBox);
      this.multBox = mult;
      box.append(this.waveEl, this.leftEl, this.scoreEl, this.pointsEl, mult);
      this.breakEl = el('div', 'ob-break', '');
      this.bannerEl = el('div', 'ob-banner');
      this.bannerTitle = el('div', 'ob-banner-title', '');
      this.bannerText = el('div', 'ob-banner-text', '');
      this.bannerEl.append(this.bannerTitle, this.bannerText);
      this.popsEl = el('div', 'ob-pops');
      this.pops = [];
      for (let i = 0; i < POPS; i++) {
        const p = el('div', 'ob-pop');
        this.popsEl.append(p);
        this.pops.push(p);
      }
      this.dyingEl = el('div', 'ob-dying');
      this.dyingEl.append(el('div', 'ob-dying-title', 'OVERRUN'), (this.dyingSub = el('div', 'ob-dying-sub', '')));
      root.append(box, this.breakEl, this.bannerEl, this.popsEl, this.dyingEl);
      this.game.hud.root.append(root);
      this.hud = root;
    }

    started() {
      this.hud.classList.add('visible');
    }

    stopped() {
      this.hud.classList.remove('visible');
      this.hideOver();
      this.dyingEl.classList.remove('show');
      this.bannerEl.classList.remove('show');
      clearTimeout(this._bannerT);
      for (const p of this.pops) p.classList.remove('show');
    }

    reset() {
      this._v = {};
      this.dyingEl.classList.remove('show');
      this.bannerEl.classList.remove('show');
      for (const p of this.pops) p.classList.remove('show');
    }

    update(dt, r) {
      // (Each line is only rebuilt when its numbers change: no strings or DOM work in a quiet frame.)
      const v = this._v;
      const phase = r.phase === 'wave' ? 1 : r.wave ? 2 : 0;
      const left = phase === 1 ? r.queue.length + (r.alive || 0) : 0;
      if (v.wave !== r.wave) {
        v.wave = r.wave;
        this.waveEl.textContent = r.wave ? 'WAVE ' + r.wave : 'GET READY';
      }
      if (v.phase !== phase || v.left !== left) {
        v.phase = phase;
        v.left = left;
        this.leftEl.textContent = phase === 1 ? left + ' left' : phase === 2 ? 'Wave cleared' : 'They\'re coming';
      }
      if (v.score !== r.score) {
        v.score = r.score;
        this.scoreEl.textContent = num(r.score);
      }
      const dbl = r.doubleT > 0;
      if (v.points !== r.points || v.dbl !== dbl) {
        v.points = r.points;
        v.dbl = dbl;
        this.pointsEl.textContent = num(r.points) + ' points' + (dbl ? ' · DOUBLE' : '');
      }
      if (v.mult !== r.mult) {
        v.mult = r.mult;
        this.multEl.textContent = 'x' + r.mult;
      }
      const fk = r.chain > 0 ? Math.round(Math.max(0, r.chainT / 4) * 50) : 0;
      if (v.fuse !== fk) {
        v.fuse = fk;
        this.fuse.style.transform = 'scaleX(' + fk / 50 + ')';
        this.multBox.classList.toggle('hot', r.mult > 1);
      }
      const s = r.phase === 'break' && !r.dead ? Math.ceil(Math.max(0, r.breakT)) : -1;
      const key = s >= 0 ? this.mode.callKey() : '';
      if (v.breakS !== s || v.key !== key) {
        v.breakS = s;
        v.key = key;
        if (s >= 0) this.breakEl.textContent = (r.wave ? 'Wave ' + (r.wave + 1) : 'The first wave') + ' in ' + s + ' · ' + key + ' to bring it on';
        this.breakEl.classList.toggle('show', s >= 0);
      }
    }

    banner(title, text, tone) {
      this.bannerTitle.textContent = title;
      this.bannerText.textContent = text || '';
      this.bannerEl.className = 'ob-banner' + (tone ? ' ' + tone : '');
      void this.bannerEl.offsetWidth;
      this.bannerEl.classList.add('show');
      clearTimeout(this._bannerT);
      this._bannerT = setTimeout(() => this.bannerEl.classList.remove('show'), 3200);
    }

    waveStart(n, brute) {
      const lines = ['Hold the line.', 'More of them this time.', 'Watch the fences.', 'Mind your ammo.', 'They can smell you.'];
      const extra = n === 1 ? 'Here they come. Aim for the head.' : n === 3 ? 'Runners. Don\'t let them catch you in the open.' : n === 4 ? 'Bloaters: shoot them from a distance.' : brute ? 'A brute is coming. Keep moving.' : lines[n % lines.length];
      this.banner('WAVE ' + n, extra, brute ? 'brute' : '');
    }

    waveClear(n, bonus, key) {
      this.banner('WAVE ' + n + ' CLEARED', '+' + num(bonus) + ' points · spend them, fix the barricades (' + this.game.input.labelFor('interact') + '), or ' + key + ' to bring on the next', 'clear');
    }

    combo(m, dropped) {
      this.multBox.classList.remove('bump', 'drop');
      void this.multBox.offsetWidth;
      this.multBox.classList.add(dropped ? 'drop' : 'bump');
    }

    /** "+90 Headshot" floating up (score points, why, and whether the multiplier counted). */
    pop(s, why, mult) {
      const k = this._popI++;
      const p = this.pops[k % POPS];
      p.style.top = (k % 3) * 1.7 + 'rem'; // (two at once don't sit on top of each other)
      p.textContent = '+' + num(s) + (why ? ' ' + why : '') + (mult ? ' ×' + this.mode.run.mult : '');
      p.classList.remove('show');
      void p.offsetWidth;
      p.classList.add('show');
    }

    dying(r) {
      this.dyingSub.textContent = 'Wave ' + r.wave + ' · ' + num(r.score);
      this.dyingEl.classList.add('show');
      this.breakEl.classList.remove('show');
      this._v.breakS = -1;
    }

    // ========================================================== game over
    _buildOver() {
      const ui = this.game.ui;
      const scr = ui._screen('obover', 'screen-obover');
      const panel = el('div', 'panel ob-panel ob-over');
      const head = el('div', 'panel-head');
      this.overTitle = el('h2', '', 'Overrun');
      this.overSub = el('span', 'ob-sub', '');
      head.append(this.overTitle, this.overSub);
      panel.append(head);
      this.rankEl = el('div', 'ob-rank');
      const iniRow = el('label', 'ob-ini');
      iniRow.append(el('span', '', 'Your initials'));
      this.iniInput = el('input', 'ob-ini-input');
      this.iniInput.type = 'text';
      this.iniInput.maxLength = 3;
      this.iniInput.autocomplete = 'off';
      this.iniInput.spellcheck = false;
      this.iniInput.addEventListener('input', () => {
        const v = this.iniInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
        if (v !== this.iniInput.value) this.iniInput.value = v;
        if (v) {
          this.mode.setInitials(v);
          this._fillTable(this.overTable, this.mode.store, this._row);
        }
      });
      this.iniInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') this.againBtn.focus();
      });
      iniRow.append(this.iniInput);
      this.iniRow = iniRow;
      this.statsEl = el('div', 'ob-stats');
      this.overTable = el('div', 'ob-table');
      const foot = el('div', 'panel-foot');
      this.againBtn = this._btn('Play again', () => this.mode.restart(), true);
      foot.append(this._btn('Quit to the title', () => this.mode.quit()), this.againBtn);
      panel.append(this.rankEl, iniRow, this.statsEl, this.overTable, foot);
      scr.append(panel);
    }

    showOver(r, store) {
      this.dyingEl.classList.remove('show');
      this.overSub.textContent = 'Wave ' + r.wave + ' · ' + num(r.score);
      this._row = r.row || null;
      const ranked = r.rank >= 0;
      this.rankEl.textContent = !r.score ? 'No score this time.' : r.rank === 0 ? 'A new high score!' : ranked ? 'Number ' + (r.rank + 1) + ' on the board.' : 'Not quite enough for the board this time.';
      this.rankEl.classList.toggle('best', r.rank === 0);
      this.iniRow.style.display = ranked ? '' : 'none';
      this.iniInput.value = store.ini || '';
      this.statsEl.textContent = '';
      for (const [k, v] of this.mode.stats(r)) {
        const c = el('div', 'ob-stat-row');
        c.append(el('span', '', k), el('b', '', v));
        this.statsEl.append(c);
      }
      this._fillTable(this.overTable, store, this._row);
      this.game.ui.show('obover');
      // (On a controller there is no typing: the initials stay as they were, or ---, and Play again is lit.)
      if (ranked && !store.ini && this.game.input.lastDevice !== 'gamepad') this.iniInput.focus();
      else this.againBtn.focus();
      this._padStart();
    }

    hideOver() {
      if (this.game.ui.current === 'obover') this.game.ui.show(null);
    }
  }

  VH.OutbreakUI = OutbreakUI;
})();
