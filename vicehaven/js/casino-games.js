/*
 * casino-games.js — the Gilded Gull's games (WILD, 3.3): three slot
 * machines, blackjack and roulette, played on the table-side screen
 * (casino.js's Overlay) with the camera on the table.
 *
 *   VH.CasinoGames.slot / .bj / .rl   the game classes (casino.sit makes one)
 *   VH.CasinoGames.themeName(theme)   "Gull Rush" ...
 *   VH.CasinoGames.rtp(theme)         the slot's exact return to player
 *                                     (every stop of every reel counted)
 *   VH.CasinoGames.bjValue(cards)     { total, soft } of a blackjack hand
 *
 * Honest games, honest edges:
 *   Slots     three reels of 32 stops, one pay line; the same weights and
 *             pays on all three machines (their art and sounds differ):
 *             about 95% back (shown on the pay table, worked out here)
 *   Blackjack six decks, reshuffled at the cut card; dealer peeks with an
 *             ace or a ten up and stands on all 17s; blackjack pays 3:2;
 *             double on any two cards (after a split too); split pairs up
 *             to three hands, aces get one card each; no surrender
 *   Roulette  single zero; straight 35:1, split 17:1, street 11:1, corner
 *             8:1, six line 5:1, dozens and columns 2:1, red/black,
 *             odd/even, 1-18/19-36 1:1 (a 2.7% edge on every bet)
 *
 * Controls (shown on the buttons): mouse; keyboard (keys on the buttons,
 * arrows, Space, Enter, Esc); controller (A, B, X, Y, the bumpers, the
 * d-pad or stick).
 */
(function () {
  'use strict';

  const VH = window.VH;
  const PI = Math.PI;
  const el = (tag, cls, text) => VH.util.el(tag, cls, text);
  const money = (n) => VH.util.formatMoney(n);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rnd = (n) => {
    // A fair pick in 0..n-1 (crypto where the browser has it).
    try {
      const a = new Uint32Array(1);
      crypto.getRandomValues(a);
      return a[0] % n;
    } catch (e) {
      return Math.floor(Math.random() * n);
    }
  };

  // ------------------------------------------------------------- sounds
  /** Little synthesised cues on the game's audio engine (no files). */
  const SFX = {
    _a() {
      const a = VH.game && VH.game.audio;
      return a && a.ready && a._tone ? a : null;
    },
    tick() { const a = this._a(); if (a) a._tone({ freq: 1800, wave: 'square', peak: 0.03, attack: 0.002, decay: 0.025, lowpass: 3000 }); },
    clunk() { const a = this._a(); if (a) { a._hit({ freq: 400, freqEnd: 120, type: 'lowpass', peak: 0.14, decay: 0.09 }); a._tone({ freq: 140, peak: 0.08, decay: 0.08 }); } },
    chip() { const a = this._a(); if (a) { a._hit({ freq: 3200, type: 'bandpass', q: 6, peak: 0.09, decay: 0.05 }); a._hit({ freq: 2400, type: 'bandpass', q: 5, peak: 0.06, decay: 0.04, t: a.ctx.currentTime + 0.04 }); } },
    card() { const a = this._a(); if (a) a._hit({ freq: 2600, freqEnd: 900, type: 'bandpass', q: 1.2, peak: 0.09, decay: 0.07 }); },
    win(k) {
      const a = this._a();
      if (!a) return;
      const t = a.ctx.currentTime;
      const notes = k > 1 ? [0, 4, 7, 12, 16, 19, 24] : [0, 4, 7, 12];
      notes.forEach((n, i) => a._tone({ t: t + i * 0.09, freq: 523.25 * Math.pow(2, n / 12), wave: 'triangle', peak: 0.08, attack: 0.005, decay: 0.22 }));
    },
    jackpot() {
      const a = this._a();
      if (!a) return;
      const t = a.ctx.currentTime;
      for (let r = 0; r < 4; r++) [0, 4, 7, 12].forEach((n, i) => a._tone({ t: t + r * 0.42 + i * 0.08, freq: 523.25 * Math.pow(2, (n + r * 2) / 12), wave: 'square', peak: 0.05, decay: 0.2, lowpass: 2600 }));
      for (let i = 0; i < 24; i++) a._hit({ t: t + 0.2 + i * 0.07, freq: 5000 + (i % 5) * 400, type: 'bandpass', q: 8, peak: 0.05, decay: 0.05 }); // coins
    },
    lose() { const a = this._a(); if (a) a._tone({ freq: 220, freqEnd: 150, wave: 'triangle', peak: 0.06, decay: 0.25 }); },
    ball() { const a = this._a(); if (a) a._hit({ freq: 3800, type: 'bandpass', q: 10, peak: 0.025, decay: 0.02 }); },
    ballDrop() { const a = this._a(); if (a) for (let i = 0; i < 4; i++) a._hit({ t: a.ctx.currentTime + i * 0.09 * (1 + i * 0.3), freq: 3000, type: 'bandpass', q: 7, peak: 0.07 / (i + 1), decay: 0.03 }); },
  };

  // ------------------------------------------------------------- slots: the maths
  // Six symbols a reel (0 commonest .. 5 the jackpot), 32 stops: the same on every machine.
  const WEIGHTS = [9, 8, 6, 4, 3, 2];
  const PAYS3 = [5, 10, 20, 50, 100, 500]; //  three of a kind on the line, times the bet
  const PAY_TWO0 = 3; //                       symbol 0 on reels one and two (not three)
  const PAY_MIX = 4; //                        any mix of symbols 3, 4, 5 on all three reels
  /** A reel's strip: the stops in an order that spreads the symbols out (seeded per reel). */
  function strip(seed) {
    const out = [];
    WEIGHTS.forEach((w, s) => { for (let i = 0; i < w; i++) out.push(s); });
    let h = seed * 2654435761 >>> 0;
    for (let i = out.length - 1; i > 0; i--) {
      h = (Math.imul(h ^ (h >>> 15), 2246822519) + 3266489917) >>> 0;
      const j = h % (i + 1);
      const t = out[i]; out[i] = out[j]; out[j] = t;
    }
    return out;
  }
  const STRIPS = [strip(11), strip(23), strip(37)];
  /** What a line pays (times the bet), and how. */
  function linePay(a, b, c) {
    if (a === b && b === c) return { k: PAYS3[a], what: 'three' };
    if (a === 0 && b === 0 && c !== 0) return { k: PAY_TWO0, what: 'two' };
    if (a >= 3 && b >= 3 && c >= 3) return { k: PAY_MIX, what: 'mix' };
    return { k: 0, what: '' };
  }
  let RTP = null;
  function rtp() {
    if (RTP !== null) return RTP;
    let sum = 0;
    const n = STRIPS[0].length * STRIPS[1].length * STRIPS[2].length;
    for (const a of STRIPS[0]) for (const b of STRIPS[1]) for (const c of STRIPS[2]) sum += linePay(a, b, c).k;
    RTP = sum / n;
    return RTP;
  }

  const THEMES = {
    gull: {
      name: 'Gull Rush', bg: ['#0d3b40', '#06191c'], frame: '#d4a52a', glow: '#3ff0e0',
      syms: ['Chips', 'Shell', 'Anchor', 'Lighthouse', 'Ice Cream', 'Gilded Gull'],
      blurb: 'The gulls are after your chips. Three Gilded Gulls pays 500 times the bet.',
    },
    tiki: {
      name: 'Tiki Fortune', bg: ['#3b2410', '#140b04'], frame: '#37c45a', glow: '#ff8a2a',
      syms: ['Coconut', 'Pineapple', 'Hibiscus', 'Torch', 'Volcano', 'Tiki'],
      blurb: 'Wake the old Tiki. Three of him pays 500 times the bet.',
    },
    sevens: {
      name: 'Neon Sevens', bg: ['#2a0d3a', '#0d0414'], frame: '#ff3d8b', glow: '#37e8ff',
      syms: ['Cherry', 'Lemon', 'Bell', 'Bar', 'Diamond', 'Seven'],
      blurb: 'Old-school fruit with the lights turned up. Triple sevens pays 500 times the bet.',
    },
  };

  // ------------------------------------------------------------- slots: the art (drawn, no images)
  function drawSym(c, theme, s, x, y, r) {
    c.save();
    c.translate(x, y);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    const T = theme;
    const fill = (col, path) => { c.fillStyle = col; c.beginPath(); path(); c.fill(); };
    const stroke = (col, w, path) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); path(); c.stroke(); };
    const txt = (t, size, col, oy) => {
      c.font = '900 ' + size + 'px ' + 'Bahnschrift, "Arial Black", Arial, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = Math.max(2, size / 8);
      c.strokeStyle = 'rgba(0,0,0,0.65)';
      c.strokeText(t, 0, oy || 0);
      c.fillStyle = col;
      c.fillText(t, 0, oy || 0);
    };
    const gull = (col, k) => {
      stroke(col, r * 0.16 * k, () => { c.moveTo(-r * 0.85 * k, -r * 0.25 * k); c.quadraticCurveTo(-r * 0.4 * k, -r * 0.62 * k, 0, -r * 0.05 * k); c.quadraticCurveTo(r * 0.4 * k, -r * 0.62 * k, r * 0.85 * k, -r * 0.25 * k); });
      fill(col, () => c.ellipse(0, r * 0.1 * k, r * 0.18 * k, r * 0.3 * k, 0, 0, PI * 2));
      fill('#ff9a1a', () => { c.moveTo(-r * 0.06 * k, r * 0.36 * k); c.lineTo(r * 0.06 * k, r * 0.36 * k); c.lineTo(0, r * 0.55 * k); });
    };
    if (T === 'gull') {
      if (s === 0) { // a cone of chips
        fill('#f2f2f2', () => { c.moveTo(-r * 0.45, -r * 0.1); c.lineTo(r * 0.45, -r * 0.1); c.lineTo(r * 0.12, r * 0.75); c.lineTo(-r * 0.12, r * 0.75); });
        stroke('#2a6ad0', r * 0.08, () => { c.moveTo(-r * 0.3, r * 0.2); c.lineTo(r * 0.3, r * 0.2); });
        for (let i = -3; i <= 3; i++) fill('#ffcc33', () => c.rect(i * r * 0.12 - r * 0.05, -r * 0.75 + Math.abs(i) * r * 0.08, r * 0.1, r * 0.7));
      } else if (s === 1) { // a scallop shell
        fill('#ff8fb0', () => { c.moveTo(0, r * 0.6); for (let i = 0; i <= 8; i++) { const a = PI + (i / 8) * PI; c.lineTo(Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.65); } c.closePath(); });
        for (let i = 1; i < 8; i++) { const a = PI + (i / 8) * PI; stroke('#c2557a', r * 0.06, () => { c.moveTo(0, r * 0.6); c.lineTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.6); }); }
      } else if (s === 2) { // an anchor
        stroke('#cfd8e0', r * 0.16, () => { c.moveTo(0, -r * 0.55); c.lineTo(0, r * 0.6); c.moveTo(-r * 0.35, -r * 0.3); c.lineTo(r * 0.35, -r * 0.3); c.moveTo(-r * 0.6, r * 0.2); c.quadraticCurveTo(0, r * 0.95, r * 0.6, r * 0.2); });
        stroke('#cfd8e0', r * 0.1, () => c.arc(0, -r * 0.7, r * 0.14, 0, PI * 2));
      } else if (s === 3) { // a lighthouse
        fill('#f4f1ea', () => { c.moveTo(-r * 0.32, r * 0.75); c.lineTo(r * 0.32, r * 0.75); c.lineTo(r * 0.18, -r * 0.4); c.lineTo(-r * 0.18, -r * 0.4); });
        for (const yy of [0.45, 0.05]) fill('#e02a2a', () => c.rect(-r * 0.3 + (0.75 - yy) * r * 0.12, yy * r - r * 0.12, (r * 0.6 - (0.75 - yy) * r * 0.24), r * 0.2));
        fill('#ffe066', () => c.rect(-r * 0.2, -r * 0.62, r * 0.4, r * 0.24));
        fill('#2a2d33', () => { c.moveTo(-r * 0.28, -r * 0.62); c.lineTo(r * 0.28, -r * 0.62); c.lineTo(0, -r * 0.85); });
      } else if (s === 4) { // a 99 ice cream
        fill('#e8b060', () => { c.moveTo(-r * 0.3, -r * 0.05); c.lineTo(r * 0.3, -r * 0.05); c.lineTo(0, r * 0.8); });
        fill('#fff6e6', () => c.arc(0, -r * 0.2, r * 0.38, PI, 0));
        fill('#fff6e6', () => c.arc(0, -r * 0.42, r * 0.28, 0, PI * 2));
        stroke('#5a3010', r * 0.1, () => { c.moveTo(r * 0.15, -r * 0.45); c.lineTo(r * 0.38, -r * 0.85); });
      } else { // the Gilded Gull
        fill('#7a5a10', () => c.arc(0, 0, r * 0.92, 0, PI * 2));
        fill('#ffd24a', () => c.arc(0, 0, r * 0.82, 0, PI * 2));
        gull('#fffbe8', 0.95);
      }
    } else if (T === 'tiki') {
      if (s === 0) { // a coconut
        fill('#6a3f1c', () => c.arc(0, 0, r * 0.62, 0, PI * 2));
        for (const [ex, ey] of [[-0.2, -0.15], [0.2, -0.15], [0, 0.15]]) fill('#2a1608', () => c.arc(ex * r, ey * r, r * 0.09, 0, PI * 2));
      } else if (s === 1) { // a pineapple
        fill('#ffb02a', () => c.ellipse(0, r * 0.2, r * 0.4, r * 0.55, 0, 0, PI * 2));
        for (let i = -1; i <= 1; i++) stroke('#b06a10', r * 0.05, () => { c.moveTo(-r * 0.35, r * (0.0 + i * 0.25)); c.lineTo(r * 0.35, r * (0.3 + i * 0.25)); });
        for (const a of [-0.5, 0, 0.5]) fill('#2fa84f', () => { c.moveTo(0, -r * 0.3); c.lineTo(a * r * 0.8 - r * 0.12, -r * 0.9); c.lineTo(a * r * 0.8 + r * 0.12, -r * 0.85); });
      } else if (s === 2) { // a hibiscus
        for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2 - PI / 2; fill('#ff3d6a', () => c.arc(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35, r * 0.34, 0, PI * 2)); }
        fill('#ffe066', () => c.arc(0, 0, r * 0.14, 0, PI * 2));
      } else if (s === 3) { // a tiki torch
        fill('#8a5a2a', () => c.rect(-r * 0.08, -r * 0.2, r * 0.16, r * 0.95));
        fill('#4a2a10', () => c.rect(-r * 0.18, -r * 0.35, r * 0.36, r * 0.22));
        fill('#ff6a1a', () => { c.moveTo(-r * 0.25, -r * 0.35); c.quadraticCurveTo(-r * 0.3, -r * 0.75, 0, -r * 0.95); c.quadraticCurveTo(r * 0.3, -r * 0.75, r * 0.25, -r * 0.35); });
        fill('#ffd24a', () => { c.moveTo(-r * 0.12, -r * 0.35); c.quadraticCurveTo(-r * 0.12, -r * 0.6, 0, -r * 0.72); c.quadraticCurveTo(r * 0.12, -r * 0.6, r * 0.12, -r * 0.35); });
      } else if (s === 4) { // a volcano
        fill('#5a4636', () => { c.moveTo(-r * 0.85, r * 0.7); c.lineTo(-r * 0.2, -r * 0.35); c.lineTo(r * 0.2, -r * 0.35); c.lineTo(r * 0.85, r * 0.7); });
        fill('#ff4a1a', () => { c.moveTo(-r * 0.2, -r * 0.35); c.lineTo(-r * 0.05, r * 0.2); c.lineTo(r * 0.08, -r * 0.1); c.lineTo(r * 0.2, -r * 0.35); });
        for (const [ox, oy, rr] of [[0, -0.6, 0.18], [-0.2, -0.75, 0.12], [0.22, -0.8, 0.1]]) fill('#ff8a2a', () => c.arc(ox * r, oy * r, rr * r, 0, PI * 2));
      } else { // the Tiki
        fill('#7a4a1c', () => c.rect(-r * 0.5, -r * 0.85, r, r * 1.7));
        fill('#ffd24a', () => c.rect(-r * 0.4, -r * 0.5, r * 0.3, r * 0.22));
        fill('#ffd24a', () => c.rect(r * 0.1, -r * 0.5, r * 0.3, r * 0.22));
        fill('#2a1608', () => c.rect(-r * 0.3, r * 0.15, r * 0.6, r * 0.4));
        fill('#f4f1ea', () => c.rect(-r * 0.25, r * 0.18, r * 0.5, r * 0.1));
        fill('#37c45a', () => { c.moveTo(-r * 0.6, -r * 0.85); c.lineTo(0, -r * 1.0); c.lineTo(r * 0.6, -r * 0.85); c.lineTo(0, -r * 0.7); });
      }
    } else {
      if (s === 0) { // cherries
        stroke('#2fa84f', r * 0.08, () => { c.moveTo(-r * 0.3, r * 0.2); c.quadraticCurveTo(-r * 0.1, -r * 0.5, r * 0.25, -r * 0.65); c.moveTo(r * 0.3, r * 0.3); c.quadraticCurveTo(r * 0.3, -r * 0.3, r * 0.25, -r * 0.65); });
        fill('#e01a3a', () => c.arc(-r * 0.32, r * 0.35, r * 0.3, 0, PI * 2));
        fill('#e01a3a', () => c.arc(r * 0.32, r * 0.42, r * 0.3, 0, PI * 2));
        fill('rgba(255,255,255,0.6)', () => c.arc(-r * 0.4, r * 0.25, r * 0.07, 0, PI * 2));
      } else if (s === 1) { // a lemon
        fill('#ffe02a', () => c.ellipse(0, 0, r * 0.7, r * 0.48, 0.2, 0, PI * 2));
        fill('#ffe02a', () => c.arc(r * 0.68, -r * 0.12, r * 0.12, 0, PI * 2));
      } else if (s === 2) { // a bell
        fill('#ffc22a', () => { c.moveTo(-r * 0.6, r * 0.45); c.quadraticCurveTo(-r * 0.5, -r * 0.7, 0, -r * 0.7); c.quadraticCurveTo(r * 0.5, -r * 0.7, r * 0.6, r * 0.45); c.closePath(); });
        fill('#b07a10', () => c.arc(0, r * 0.55, r * 0.14, 0, PI * 2));
      } else if (s === 3) { // BAR
        fill('#15161a', () => c.rect(-r * 0.85, -r * 0.32, r * 1.7, r * 0.64));
        stroke('#37e8ff', r * 0.06, () => c.rect(-r * 0.85, -r * 0.32, r * 1.7, r * 0.64));
        txt('BAR', r * 0.55, '#ffffff', r * 0.02);
      } else if (s === 4) { // a diamond
        fill('#7ad7ff', () => { c.moveTo(-r * 0.7, -r * 0.2); c.lineTo(-r * 0.35, -r * 0.6); c.lineTo(r * 0.35, -r * 0.6); c.lineTo(r * 0.7, -r * 0.2); c.lineTo(0, r * 0.75); c.closePath(); });
        stroke('#ffffff', r * 0.05, () => { c.moveTo(-r * 0.7, -r * 0.2); c.lineTo(r * 0.7, -r * 0.2); c.moveTo(-r * 0.2, -r * 0.6); c.lineTo(0, r * 0.75); c.lineTo(r * 0.2, -r * 0.6); });
      } else { // the Seven
        txt('7', r * 1.7, '#ff3d8b', r * 0.08);
        c.globalAlpha = 0.5;
        txt('7', r * 1.7, '#ffd0e4', r * 0.02);
        c.globalAlpha = 1;
      }
    }
    c.restore();
  }

  // ------------------------------------------------------------- base
  class Base {
    constructor(casino, spot, ui) {
      this.casino = casino;
      this.spot = spot;
      this.ui = ui;
      this.game = casino.game;
      this.lim = casino.limits(spot);
    }
    canLeave() { return true; }
    leaveHint() { return 'Finish this round first.'; }
    pad() { return false; }
    key() { return false; }
    stop() {}
    get padMode() { return this.game.input.lastDevice === 'gamepad'; }
    /** Chip values for the table: what fits under its maximum, at most six. */
    chips() {
      const all = [1, 5, 25, 100, 500, 1000, 5000, 10000];
      const out = all.filter((v) => v >= Math.max(1, this.lim.min / 5) && v <= this.lim.max);
      return out.slice(-6);
    }
  }

  // ================================================================ slots
  class Slot extends Base {
    start() {
      const th = (this.th = THEMES[this.spot.theme] || THEMES.gull);
      this.coins = this.spot.hl ? [50, 100, 250, 500] : [1, 2, 5, 10, 25];
      this.coinI = this.spot.hl ? 0 : 1;
      this.state = 'idle';
      this.stops = [rnd(32), rnd(32), rnd(32)];
      this.pos = this.stops.map((s) => s); // fractional strip position of each reel's middle row
      this.vel = [0, 0, 0];
      this.stopAt = [0, 0, 0];
      this.auto = 0;
      this.lastWin = 0;
      this.flash = 0;
      this.ui.open(th.name, (this.spot.hl ? 'Gilded Room · ' : '') + money(this.coins[0]) + ' – ' + money(this.coins[this.coins.length - 1]) + ' a spin · ' + (rtp() * 100).toFixed(1) + '% back', 'cas-slot');
      const wrap = el('div', 'slot-wrap');
      this.canvas = document.createElement('canvas');
      this.canvas.width = 480;
      this.canvas.height = 270;
      this.canvas.className = 'slot-reels';
      this.ctx = this.canvas.getContext('2d');
      const side = el('div', 'slot-side');
      this.betEl = el('div', 'slot-bet');
      this.winEl = el('div', 'slot-win');
      this.tableEl = el('div', 'slot-table');
      side.append(this.betEl, this.winEl, this.tableEl);
      wrap.append(this.canvas, side);
      this.ui.body.appendChild(wrap);
      this.canvas.addEventListener('click', () => this.spin());
      this._payTable();
      this._buttons();
      this._show();
      this.draw();
      const s = this.spot.seat;
      const fx = Math.sin(this.spot.yaw), fz = Math.cos(this.spot.yaw);
      // High over Jay's shoulder, looking down at the machine: its reels and topper sit above the screen's
      // panel (which covers the lower half) and his head below them, not in front.
      const FY = this.casino.P.FY;
      this.casino.shot(s.x + fz * 0.25 + fx * 0.8, FY + 2.7, s.z - fx * 0.25 + fz * 0.8, this.spot.x, FY + 0.3, this.spot.z, 50, true);
      this.ui.message(th.blurb);
    }

    get bet() { return this.coins[this.coinI]; }

    _buttons() {
      const spinning = this.state !== 'idle';
      this.ui.buttons([
        { label: 'Spin', keyLabel: 'Space', key: ['Space', 'Enter', 'KeyS'], padLabel: 'A', pad: [0, 7], on: () => this.spin(), off: spinning, hot: true },
        { label: 'Bet −', keyLabel: '←', key: ['ArrowLeft', 'Minus', 'NumpadSubtract'], padLabel: 'LB', pad: [4, 14], on: () => this.bump(-1), off: spinning || this.coinI === 0 },
        { label: 'Bet +', keyLabel: '→', key: ['ArrowRight', 'Equal', 'NumpadAdd'], padLabel: 'RB', pad: [5, 15], on: () => this.bump(1), off: spinning || this.coinI === this.coins.length - 1 },
        { label: this.auto ? 'Stop auto (' + this.auto + ')' : 'Auto ×10', keyLabel: 'A', key: 'KeyA', padLabel: 'Y', pad: 3, on: () => this.toggleAuto() },
        { label: 'Leave', keyLabel: 'Esc', key: [], padLabel: 'B', on: () => this.casino.escape() },
      ]);
    }

    _payTable() {
      const th = this.th;
      this.tableEl.innerHTML = '';
      const row = (syms, txt) => {
        const r = el('div', 'slot-pay');
        const c = document.createElement('canvas');
        c.width = 96; c.height = 30;
        const x = c.getContext('2d');
        syms.forEach((s, i) => { if (s !== null) drawSym(x, this.spot.theme, s, 16 + i * 32, 15, 12); else { x.fillStyle = '#ffffff55'; x.font = '700 14px sans-serif'; x.textAlign = 'center'; x.fillText('any', 16 + i * 32, 20); } });
        r.append(c, el('span', '', txt));
        this.tableEl.appendChild(r);
      };
      for (let s = 5; s >= 0; s--) row([s, s, s], '×' + PAYS3[s]);
      row([5, 4, 3], 'mixed: ×' + PAY_MIX);
      row([0, 0, null], '×' + PAY_TWO0);
    }

    _show() {
      this.betEl.innerHTML = '';
      this.betEl.append(el('span', 'k', 'Bet'), el('b', '', money(this.bet)));
      this.winEl.innerHTML = '';
      this.winEl.append(el('span', 'k', 'Last win'), el('b', this.lastWin > 0 ? 'won' : '', this.lastWin > 0 ? money(this.lastWin) : '—'));
    }

    bump(d) {
      if (this.state !== 'idle') return;
      this.coinI = clamp(this.coinI + d, 0, this.coins.length - 1);
      SFX.chip();
      this._show();
      this._buttons();
    }

    toggleAuto() {
      this.auto = this.auto ? 0 : 10;
      this._buttons();
      if (this.auto && this.state === 'idle') this.spin();
    }

    spin() {
      if (this.state !== 'idle') return;
      if (!this.casino.stake(this.bet)) {
        this.auto = 0;
        this._buttons();
        this.ui.message('Not enough cash for a ' + money(this.bet) + ' spin.', 'lose');
        return;
      }
      this.stake = this.bet;
      this.state = 'spin';
      this.t = 0;
      this.stops = [rnd(32), rnd(32), rnd(32)];
      for (let i = 0; i < 3; i++) {
        this.vel[i] = 22 + i * 2;
        this.stopAt[i] = 0.85 + i * 0.42;
        this.settled = [false, false, false];
      }
      this.lastWin = 0;
      this.flash = 0;
      this._show();
      this._buttons();
      this.ui.message('');
      SFX.clunk();
    }

    update(dt) {
      if (this.state === 'spin') {
        this.t += dt;
        let all = true;
        for (let i = 0; i < 3; i++) {
          if (this.settled[i]) continue;
          if (this.t < this.stopAt[i]) {
            this.pos[i] = (this.pos[i] + this.vel[i] * dt) % 32;
            if (Math.floor(this.pos[i] * 2) !== Math.floor((this.pos[i] - this.vel[i] * dt) * 2)) SFX.tick();
            all = false;
          } else {
            // Ease onto the stop with a little bounce.
            const target = this.stops[i];
            const k = Math.min(1, (this.t - this.stopAt[i]) / 0.22);
            if (!this._from) this._from = [];
            if (this._from[i] === undefined) {
              let f = this.pos[i];
              while (f > target) f -= 32;
              if (target - f < 2) f -= 32; // always at least a couple of stops' run-in
              this._from[i] = f;
            }
            const e = 1 - Math.pow(1 - k, 3);
            this.pos[i] = this._from[i] + (target - this._from[i]) * e + Math.sin(k * PI) * 0.12;
            if (k >= 1) {
              this.pos[i] = target;
              this.settled[i] = true;
              this._from[i] = undefined;
              SFX.clunk();
            } else all = false;
          }
        }
        if (all) this._result();
        this.draw();
      } else if (this.state === 'show') {
        this.t += dt;
        this.flash += dt;
        this.draw();
        if (this.t > (this.big ? 2.6 : 1.1)) {
          this.state = 'idle';
          this._buttons();
          if (this.auto > 0) {
            this.auto--;
            this._buttons();
            if (this.auto > 0) this.spin();
          }
        }
      }
    }

    _result() {
      const a = STRIPS[0][this.stops[0]], b = STRIPS[1][this.stops[1]], c = STRIPS[2][this.stops[2]];
      const lp = linePay(a, b, c);
      const paid = lp.k * this.stake;
      const jackpot = lp.what === 'three' && a === 5;
      this.casino.settle('slot', this.stake, paid, { what: this.th.name, jackpot, theme: this.spot.theme });
      this.lastWin = paid;
      this.state = 'show';
      this.t = 0;
      this.big = lp.k >= 20;
      this.winLine = paid > 0;
      if (jackpot) {
        SFX.jackpot();
        this.ui.toast('JACKPOT!', 3200, 'gold');
        this.ui.message('Three ' + this.th.syms[5] + 's! ' + money(paid) + '!', 'win');
        this.auto = 0;
      } else if (paid > 0) {
        SFX.win(lp.k >= 20 ? 2 : 1);
        if (lp.k >= 20) this.ui.toast('BIG WIN', 2000, 'gold');
        this.ui.message((lp.what === 'three' ? 'Three ' + this.th.syms[a] + (this.th.syms[a].endsWith('s') ? '' : 's') : lp.what === 'two' ? 'Two ' + this.th.syms[0] : 'A mixed line') + ': ' + money(paid), 'win');
      } else {
        this.ui.message('');
      }
      this._show();
    }

    draw() {
      const c = this.ctx;
      const W = this.canvas.width, H = this.canvas.height;
      const th = this.th;
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, th.bg[0]);
      g.addColorStop(1, th.bg[1]);
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      const rw = 140, rh = 80, x0 = (W - rw * 3 - 20) / 2, y0 = 15;
      for (let i = 0; i < 3; i++) {
        const rx = x0 + i * (rw + 10);
        c.save();
        c.beginPath();
        c.rect(rx, y0, rw, rh * 3);
        c.clip();
        const rg = c.createLinearGradient(0, y0, 0, y0 + rh * 3);
        rg.addColorStop(0, '#c9c4b8');
        rg.addColorStop(0.5, '#fffdf6');
        rg.addColorStop(1, '#c9c4b8');
        c.fillStyle = rg;
        c.fillRect(rx, y0, rw, rh * 3);
        const p = this.pos[i];
        const base = Math.floor(p);
        const frac = p - base;
        const blur = this.state === 'spin' && !this.settled[i] && this.t < this.stopAt[i];
        for (let k = -2; k <= 2; k++) {
          const idx = ((base + k) % 32 + 32) % 32;
          const sym = STRIPS[i][idx];
          // Strip position increases downwards: the middle row shows `p`.
          const cy = y0 + rh * 1.5 + (k - frac) * rh;
          if (blur) c.globalAlpha = 0.55;
          drawSym(c, this.spot.theme, sym, rx + rw / 2, cy, 30);
          c.globalAlpha = 1;
        }
        // Glass shading top and bottom.
        const sg = c.createLinearGradient(0, y0, 0, y0 + rh * 3);
        sg.addColorStop(0, 'rgba(0,0,0,0.55)');
        sg.addColorStop(0.25, 'rgba(0,0,0,0)');
        sg.addColorStop(0.75, 'rgba(0,0,0,0)');
        sg.addColorStop(1, 'rgba(0,0,0,0.55)');
        c.fillStyle = sg;
        c.fillRect(rx, y0, rw, rh * 3);
        c.restore();
        c.strokeStyle = th.frame;
        c.lineWidth = 4;
        c.strokeRect(rx, y0, rw, rh * 3);
      }
      // The pay line.
      const on = this.state === 'show' && this.winLine && Math.floor(this.flash * 6) % 2 === 0;
      c.strokeStyle = on ? '#ffffff' : th.glow;
      c.lineWidth = on ? 5 : 3;
      c.globalAlpha = on ? 1 : 0.8;
      c.beginPath();
      c.moveTo(x0 - 8, y0 + rh * 1.5);
      c.lineTo(x0 + rw * 3 + 28, y0 + rh * 1.5);
      c.stroke();
      c.globalAlpha = 1;
      for (const sx of [x0 - 8, x0 + rw * 3 + 28]) {
        c.fillStyle = th.glow;
        c.beginPath();
        c.arc(sx, y0 + rh * 1.5, 6, 0, PI * 2);
        c.fill();
      }
    }

    canLeave() { return this.state !== 'spin'; }
    leaveHint() { return 'Let the reels stop first.'; }
    stop(why) {
      // Forced up mid-spin (the alarm, a death): the reels stop where they were going and the spin counts.
      if (this.state === 'spin' && why !== 'player') this._result();
      this.auto = 0;
    }
  }

  // ================================================================ blackjack
  const SUITS = ['♠', '♥', '♦', '♣'];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  function cardValue(r) { return r === 0 ? 11 : r >= 9 ? 10 : r + 1; }
  function bjValue(cards) {
    let total = 0, aces = 0;
    for (const c of cards) {
      total += cardValue(c.r);
      if (c.r === 0) aces++;
    }
    while (total > 21 && aces > 0) { total -= 10; aces--; }
    return { total, soft: aces > 0 };
  }

  class Blackjack extends Base {
    start() {
      this.shoe = [];
      this._shuffle();
      this.chipVals = this.chips();
      this.chipI = Math.min(1, this.chipVals.length - 1);
      this.bet = 0;
      this.lastBet = 0;
      this.state = 'bet';
      this.dealer = [];
      this.hands = [];
      this.active = 0;
      this.queue = [];
      this.wait = 0;
      this.ui.open(this.spot.hl ? 'Blackjack · the Gilded Room' : 'Blackjack', money(this.lim.min) + ' – ' + money(this.lim.max) + ' · blackjack pays 3:2 · dealer stands on 17', 'cas-bj');
      const T = el('div', 'bj-table');
      this.dealerEl = el('div', 'bj-row dealer');
      this.handsEl = el('div', 'bj-hands');
      const bar = el('div', 'bj-bar');
      this.betEl = el('div', 'bj-bet');
      this.chipsEl = el('div', 'bj-chips');
      bar.append(this.betEl, this.chipsEl);
      T.append(this.dealerEl, this.handsEl, bar);
      this.ui.body.appendChild(T);
      this._chips();
      this._render();
      this._buttons();
      const t = this.spot, s = t.seat;
      const FY = this.casino.P.FY;
      const dx = t.x - s.x, dz = t.z - s.z, d = Math.hypot(dx, dz);
      this.casino.shot(s.x - (dx / d) * 0.7, FY + 1.95, s.z - (dz / d) * 0.7, t.x + (dx / d) * 0.3, FY + 0.95, t.z + (dz / d) * 0.3, 52, true);
      this.ui.message('Place your bet, then deal.');
    }

    _shuffle() {
      const s = [];
      for (let d = 0; d < 6; d++) for (let su = 0; su < 4; su++) for (let r = 0; r < 13; r++) s.push({ r, s: su });
      for (let i = s.length - 1; i > 0; i--) {
        const j = rnd(i + 1);
        const t = s[i]; s[i] = s[j]; s[j] = t;
      }
      this.shoe = s;
      this.cut = Math.floor(s.length * 0.25);
    }

    _draw() {
      if (!this.shoe.length) this._shuffle();
      return this.shoe.pop();
    }

    _chips() {
      this.chipsEl.innerHTML = '';
      this.chipVals.forEach((v, i) => {
        const b = el('button', 'bj-chip c' + v + (i === this.chipI ? ' sel' : ''), v >= 1000 ? (v / 1000) + 'K' : String(v));
        b.type = 'button';
        b.title = money(v);
        b.addEventListener('click', (e) => { e.preventDefault(); this.chipI = i; this.add(v); });
        this.chipsEl.appendChild(b);
      });
    }

    add(v) {
      if (this.state !== 'bet') return;
      const p = this.game.player;
      const next = Math.min(this.lim.max, this.bet + v);
      if (next > p.money) {
        this.ui.message('That\'s all the cash you have.', 'lose');
        return;
      }
      if (next === this.bet) {
        this.ui.message('The table maximum is ' + money(this.lim.max) + '.', 'lose');
        return;
      }
      this.bet = next;
      SFX.chip();
      this._chips();
      this._render();
      this._buttons();
      this.ui.message('');
    }

    clearBet() {
      if (this.state !== 'bet') return;
      this.bet = 0;
      this._render();
      this._buttons();
    }

    rebet() {
      if (this.state !== 'bet' || !this.lastBet) return;
      this.bet = Math.min(this.lastBet, this.game.player.money, this.lim.max);
      SFX.chip();
      this._render();
      this._buttons();
    }

    deal() {
      if (this.state !== 'bet') return;
      if (this.bet < this.lim.min) {
        this.ui.message('The minimum here is ' + money(this.lim.min) + '.', 'lose');
        return;
      }
      if (!this.casino.stake(this.bet)) {
        this.ui.message('Not enough cash.', 'lose');
        return;
      }
      if (this.shoe.length < this.cut) {
        this._shuffle();
        this.ui.message('New shoe: the dealer shuffles.');
      } else this.ui.message('');
      this.lastBet = this.bet;
      this.dealer = [];
      this.hands = [{ cards: [], bet: this.bet, done: false, doubled: false, split: false, result: '' }];
      this.active = 0;
      this.state = 'deal';
      this.staked = this.bet;
      // Card, card, card, hole card: a beat apart.
      this.queue = [() => this._give(this.hands[0]), () => this._give(this.dealer), () => this._give(this.hands[0]), () => this._give(this.dealer, true), () => this._afterDeal()];
      this.wait = 0.25;
      this._buttons();
    }

    _give(hand, hole) {
      const c = this._draw();
      if (hole) c.hole = true;
      (hand.cards || hand).push(c);
      SFX.card();
      this._render();
    }

    _afterDeal() {
      const up = this.dealer[0];
      const dealerBJ = bjValue(this.dealer).total === 21;
      const h = this.hands[0];
      const playerBJ = bjValue(h.cards).total === 21;
      // The dealer peeks under an ace or a ten.
      if ((up.r === 0 || cardValue(up.r) === 10) && dealerBJ) {
        this.dealer[1].hole = false;
        this.ui.message(playerBJ ? 'Both blackjack: a push.' : 'Dealer has blackjack.', playerBJ ? '' : 'lose');
        h.result = playerBJ ? 'push' : 'lose';
        this._settle();
        return;
      }
      if (playerBJ) {
        this.dealer[1].hole = false;
        h.result = 'bj';
        this.ui.toast('BLACKJACK!', 1800, 'gold');
        this._settle();
        return;
      }
      this.state = 'play';
      this._render();
      this._buttons();
    }

    get hand() { return this.hands[this.active]; }

    canDouble() {
      const h = this.hand;
      return this.state === 'play' && h && h.cards.length === 2 && !h.done && !(h.split && h.cards[0].r === 0) && this.game.player.money >= h.bet;
    }

    canSplit() {
      const h = this.hand;
      return this.state === 'play' && h && h.cards.length === 2 && this.hands.length < 3 && cardValue(h.cards[0].r) === cardValue(h.cards[1].r) && this.game.player.money >= h.bet && !(h.split && h.cards[0].r === 0);
    }

    hit() {
      if (this.state !== 'play') return;
      const h = this.hand;
      this._give(h);
      const v = bjValue(h.cards).total;
      if (v > 21) {
        h.done = true;
        h.result = 'bust';
        SFX.lose();
        this._next();
      } else if (v === 21) {
        h.done = true;
        this._next();
      }
      this._render();
      this._buttons();
    }

    stand() {
      if (this.state !== 'play') return;
      this.hand.done = true;
      this._next();
      this._render();
      this._buttons();
    }

    double() {
      if (!this.canDouble()) return;
      const h = this.hand;
      if (!this.casino.stake(h.bet)) return;
      this.staked += h.bet;
      h.bet *= 2;
      h.doubled = true;
      SFX.chip();
      this._give(h);
      h.done = true;
      if (bjValue(h.cards).total > 21) {
        h.result = 'bust';
        SFX.lose();
      }
      this._next();
      this._render();
      this._buttons();
    }

    split() {
      if (!this.canSplit()) return;
      const h = this.hand;
      if (!this.casino.stake(h.bet)) return;
      this.staked += h.bet;
      SFX.chip();
      const c2 = h.cards.pop();
      const n = { cards: [c2], bet: h.bet, done: false, doubled: false, split: true, result: '' };
      h.split = true;
      this.hands.splice(this.active + 1, 0, n);
      this._give(h);
      this._give(n);
      // Split aces: one card each, done.
      if (h.cards[0].r === 0) {
        h.done = true;
        n.done = true;
        this._next();
      } else if (bjValue(h.cards).total === 21) {
        h.done = true;
        this._next();
      }
      this._render();
      this._buttons();
    }

    _next() {
      while (this.active < this.hands.length && this.hands[this.active].done) this.active++;
      if (this.active < this.hands.length) {
        const h = this.hand;
        if (bjValue(h.cards).total === 21) {
          h.done = true;
          return this._next();
        }
        return;
      }
      // Every hand done: the dealer's turn (unless everything's bust).
      this.state = 'dealer';
      this.dealer[1].hole = false;
      SFX.card();
      const live = this.hands.some((q) => q.result !== 'bust');
      this.queue = [];
      if (live) this._dealerDraw();
      this.queue.push(() => this._finish());
      this.wait = 0.6;
    }

    _dealerDraw() {
      // Plan the draws now (stands on all 17s), dealt a beat apart.
      const sim = this.dealer.slice();
      while (bjValue(sim).total < 17) {
        const c = this._draw();
        sim.push(c);
        this.queue.push(() => { this.dealer.push(c); SFX.card(); this._render(); });
      }
    }

    _finish() {
      const dv = bjValue(this.dealer).total;
      for (const h of this.hands) {
        if (h.result) continue;
        const v = bjValue(h.cards).total;
        if (dv > 21 || v > dv) h.result = 'win';
        else if (v < dv) h.result = 'lose';
        else h.result = 'push';
      }
      this._settle();
    }

    _settle() {
      let paid = 0;
      let wins = 0, losses = 0;
      for (const h of this.hands) {
        if (h.result === 'bj') { paid += h.bet * 2.5; wins++; }
        else if (h.result === 'win') { paid += h.bet * 2; wins++; }
        else if (h.result === 'push') paid += h.bet;
        else losses++;
      }
      paid = Math.floor(paid);
      const bj = this.hands.some((h) => h.result === 'bj');
      const net = this.casino.settle('bj', this.staked, paid, { what: 'blackjack', blackjack: bj });
      this.state = 'result';
      this.wait = 0;
      this.resultT = 0;
      const dv = bjValue(this.dealer).total;
      if (net > 0) {
        SFX.win(net >= this.staked * 1.5 ? 2 : 1);
        this.ui.message((bj ? 'Blackjack pays 3:2: ' : dv > 21 ? 'Dealer busts! ' : 'You win: ') + '+' + money(net), 'win');
      } else if (net === 0) this.ui.message(this.hands.length > 1 && wins ? 'Even on the hand.' : 'Push: your bet back.');
      else {
        if (!this.hands.every((h) => h.result === 'bust')) SFX.lose();
        this.ui.message((this.hands.every((h) => h.result === 'bust') ? 'Bust. ' : dv === 21 && this.dealer.length === 2 ? '' : 'Dealer ' + dv + '. ') + '−' + money(-net), 'lose');
      }
      this._render();
      this._buttons();
    }

    update(dt) {
      if (this.queue.length) {
        this.wait -= dt;
        if (this.wait <= 0) {
          const f = this.queue.shift();
          f();
          this.wait = 0.42;
        }
      }
      if (this.state === 'result') {
        this.resultT += dt;
        if (this.resultT > 0.4 && this.state === 'result') {
          // Back to betting: the last bet stands ready (Rebet), the cards stay up until the next deal.
          this.state = 'bet';
          this.bet = Math.min(this.lastBet, this.game.player.money, this.lim.max);
          if (this.bet < this.lim.min) this.bet = 0;
          this._render();
          this._buttons();
        }
      }
    }

    _buttons() {
      const pad = this.padMode;
      if (this.state === 'bet') {
        const chipV = this.chipVals[this.chipI];
        this.ui.buttons([
          { label: 'Deal', keyLabel: 'Space', key: ['Space', 'Enter'], padLabel: 'Y', pad: 3, on: () => this.deal(), off: this.bet < this.lim.min, hot: true },
          { label: 'Add ' + money(chipV), keyLabel: '1–' + this.chipVals.length, key: [], padLabel: 'A', pad: 0, on: () => this.add(chipV) },
          { label: 'Rebet', keyLabel: 'R', key: 'KeyR', padLabel: 'RB', pad: 5, on: () => this.rebet(), off: !this.lastBet },
          { label: 'Clear', keyLabel: '⌫', key: ['Backspace', 'Delete', 'KeyC'], padLabel: 'X', pad: 2, on: () => this.clearBet(), off: !this.bet },
          { label: 'Leave', keyLabel: 'Esc', key: [], padLabel: 'B', on: () => this.casino.escape() },
        ]);
        if (pad) this.ui.message(this.ui.msgEl.textContent || '◀ ▶ choose a chip');
      } else if (this.state === 'play') {
        this.ui.buttons([
          { label: 'Hit', keyLabel: 'H', key: ['KeyH', 'Space'], padLabel: 'A', pad: 0, on: () => this.hit(), hot: true },
          { label: 'Stand', keyLabel: 'S', key: ['KeyS', 'Enter'], padLabel: 'X', pad: 2, on: () => this.stand() },
          { label: 'Double', keyLabel: 'D', key: 'KeyD', padLabel: 'Y', pad: 3, on: () => this.double(), off: !this.canDouble() },
          { label: 'Split', keyLabel: 'P', key: 'KeyP', padLabel: 'RB', pad: [5, 4], on: () => this.split(), off: !this.canSplit() },
        ]);
      } else this.ui.buttons([]);
    }

    key(code) {
      if (this.state === 'bet') {
        const m = /^Digit([1-9])$/.exec(code) || /^Numpad([1-9])$/.exec(code);
        if (m) {
          const i = +m[1] - 1;
          if (i < this.chipVals.length) {
            this.chipI = i;
            this.add(this.chipVals[i]);
          }
          return true;
        }
        if (code === 'ArrowLeft' || code === 'ArrowRight') {
          this.chipI = clamp(this.chipI + (code === 'ArrowLeft' ? -1 : 1), 0, this.chipVals.length - 1);
          this._chips();
          this._buttons();
          return true;
        }
        if (code === 'ArrowUp') { this.add(this.chipVals[this.chipI]); return true; }
      }
      return false;
    }

    pad(i) {
      if (this.state === 'bet' && (i === 14 || i === 15 || i === 4)) {
        this.chipI = clamp(this.chipI + (i === 15 ? 1 : -1), 0, this.chipVals.length - 1);
        this._chips();
        this._buttons();
        return true;
      }
      if (this.state === 'bet' && i === 12) { this.add(this.chipVals[this.chipI]); return true; }
      return false;
    }

    _card(c) {
      if (c.hole) return el('div', 'bj-card back');
      const red = c.s === 1 || c.s === 2;
      const e = el('div', 'bj-card' + (red ? ' red' : ''));
      e.append(el('span', 'r', RANKS[c.r]), el('span', 's', SUITS[c.s]), el('span', 'big', SUITS[c.s]));
      return e;
    }

    _render() {
      this.dealerEl.innerHTML = '';
      const dl = el('div', 'bj-label', 'Dealer');
      const dc = el('div', 'bj-cards');
      for (const c of this.dealer) dc.appendChild(this._card(c));
      const shown = this.dealer.filter((c) => !c.hole);
      if (shown.length) {
        const v = bjValue(shown);
        dl.append(el('b', '', String(v.total)));
      }
      this.dealerEl.append(dl, dc);
      this.handsEl.innerHTML = '';
      if (!this.hands.length) this.handsEl.appendChild(el('div', 'bj-empty', 'The dealer waits for your bet.'));
      this.hands.forEach((h, i) => {
        const v = bjValue(h.cards);
        const he = el('div', 'bj-hand' + (i === this.active && this.state === 'play' ? ' on' : '') + (h.result ? ' ' + h.result : ''));
        const cs = el('div', 'bj-cards');
        for (const c of h.cards) cs.appendChild(this._card(c));
        const lab = el('div', 'bj-label');
        lab.append(el('b', '', (v.soft && v.total < 21 ? 'soft ' : '') + v.total), el('span', 'stake', money(h.bet) + (h.doubled ? ' (doubled)' : '')));
        if (h.result) lab.append(el('span', 'res', { bj: 'BLACKJACK', win: 'WIN', lose: 'LOSE', push: 'PUSH', bust: 'BUST' }[h.result]));
        he.append(cs, lab);
        this.handsEl.appendChild(he);
      });
      this.betEl.innerHTML = '';
      this.betEl.append(el('span', 'k', 'Bet'), el('b', '', money(this.bet)));
    }

    canLeave() { return this.state === 'bet' || this.state === 'result'; }
    leaveHint() { return 'Play this hand out first.'; }
    stop(why) {
      // Forced up mid-hand (a death, the alarm, Get unstuck): the hand is played out as it stands, the
      // cards still to come dealt now and any live hand standing, so a losing hand can't be taken back.
      for (let guard = 64; guard > 0 && (this.state === 'deal' || this.state === 'play' || this.state === 'dealer'); guard--) {
        if (this.queue.length) this.queue.shift()();
        else if (this.state === 'play') {
          for (const h of this.hands) h.done = true;
          this._next();
        } else break;
      }
      this.queue.length = 0;
      // (Only if something went wrong on the way: the stakes come back.)
      if (this.state !== 'bet' && this.state !== 'result' && this.staked) {
        this.casino.refund(this.staked);
        this.staked = 0;
      }
    }
  }

  // ================================================================ roulette
  const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const numAt = (col, row) => col * 3 + (3 - row); // row 0 top (3, 6, ...), row 2 bottom (1, 4, ...)
  /** A bet spot: { id, label, nums, pays }. */
  function spotFor(id) {
    const [k, a] = id.split(':');
    const nums = (a || '').split('-').filter(Boolean).map(Number);
    const r = (lo, hi) => { const o = []; for (let n = lo; n <= hi; n++) o.push(n); return o; };
    switch (k) {
      case 'n': return { id, nums, pays: 35, label: String(nums[0]) };
      case 'sp': return { id, nums, pays: 17, label: 'Split ' + nums.join('/') };
      case 'st': return { id, nums, pays: 11, label: 'Street ' + nums[0] + '–' + nums[2] };
      case 'co': return { id, nums, pays: 8, label: 'Corner ' + nums.join('/') };
      case 'ln': return { id, nums, pays: 5, label: 'Six line ' + nums[0] + '–' + nums[5] };
      case 'doz': return { id, nums: r(nums[0] * 12 - 11, nums[0] * 12), pays: 2, label: ['1st', '2nd', '3rd'][nums[0] - 1] + ' 12' };
      case 'col': { const o = []; for (let n = nums[0]; n <= 36; n += 3) o.push(n); return { id, nums: o, pays: 2, label: 'Column ' + nums[0] }; }
      case 'low': return { id, nums: r(1, 18), pays: 1, label: '1–18' };
      case 'high': return { id, nums: r(19, 36), pays: 1, label: '19–36' };
      case 'red': return { id, nums: r(1, 36).filter((n) => RED.has(n)), pays: 1, label: 'Red' };
      case 'black': return { id, nums: r(1, 36).filter((n) => !RED.has(n)), pays: 1, label: 'Black' };
      case 'odd': return { id, nums: r(1, 36).filter((n) => n % 2), pays: 1, label: 'Odd' };
      case 'even': return { id, nums: r(1, 36).filter((n) => !(n % 2)), pays: 1, label: 'Even' };
      default: return null;
    }
  }

  // The board's layout in canvas pixels.
  const BW = 760, BH = 300;
  const GX = 60, GY = 12, CW = 52, RH = 58; // the number grid: 12 columns from GX, 3 rows from GY
  const ZX = 12; // the zero's cell: x 12..GX
  const COLX = GX + CW * 12; // the "2 to 1" cells
  const DY = GY + RH * 3 + 6, DH = 40; // dozens
  const OY = DY + DH + 6, OH = 40; // the even-money bets

  class Roulette extends Base {
    start() {
      this.chipVals = this.chips();
      this.chipI = Math.min(1, this.chipVals.length - 1);
      this.bets = new Map(); // spot id → amount
      this.last = null;
      this.state = 'bet';
      this.cursor = { cx: 10, cy: 2 }; // on the lattice: even cx/cy are numbers (cx 0..22, cy 0..4); cy 5 streets (odd cx: six lines), cy 6 dozens, cy 7 outside
      const C = this.casino;
      this.history = C._rlHistory || (C._rlHistory = {});
      this.hist = this.history[this.spot.id] || (this.history[this.spot.id] = []);
      this.ui.open(this.spot.hl ? 'Roulette · the Gilded Room' : 'Roulette', 'Single zero · ' + money(this.lim.min) + ' to start · up to ' + money(this.lim.max) + ' a spot', 'cas-rl');
      const wrap = el('div', 'rl-wrap');
      this.histEl = el('div', 'rl-hist');
      this.canvas = document.createElement('canvas');
      this.canvas.width = BW;
      this.canvas.height = BH;
      this.canvas.className = 'rl-board';
      this.ctx = this.canvas.getContext('2d');
      const side = el('div', 'rl-side');
      this.totalEl = el('div', 'rl-total');
      this.chipsEl = el('div', 'bj-chips');
      this.hoverEl = el('div', 'rl-hover');
      side.append(this.totalEl, this.chipsEl, this.hoverEl);
      wrap.append(this.histEl, this.canvas, side);
      this.ui.body.appendChild(wrap);
      this.canvas.addEventListener('mousedown', (e) => this._click(e));
      this.canvas.addEventListener('mousemove', (e) => this._move(e));
      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      this._chips();
      this._buttons();
      this._side();
      this._hist();
      this.draw();
      this._boardShot(true);
      this.ui.message('Place your chips, then spin. Right-click (X) takes a chip off.');
    }

    _boardShot(snap) {
      const t = this.spot, s = t.seat;
      const FY = this.casino.P.FY;
      const dx = t.x - s.x, dz = t.z - s.z, d = Math.hypot(dx, dz) || 1;
      this.casino.shot(s.x - (dx / d) * 0.5, FY + 2.0, s.z - (dz / d) * 0.5, t.x + (dx / d) * 0.1, FY + 0.9, t.z + (dz / d) * 0.1, 55, snap);
    }

    _wheelShot() {
      const t = this.spot, w = t.wheel;
      const FY = this.casino.P.FY;
      // Low over the wheel from the players' side (the screen shrinks to a strip meanwhile).
      const [px, pz] = VH.CasinoBuild.P(w.x, w.z, t.yaw, 0.3, 0.95);
      this.casino.shot(px, FY + 1.8, pz, w.x, FY + 0.82, w.z, 40, false);
      this.ui.compact(true);
    }

    _chips() {
      this.chipsEl.innerHTML = '';
      this.chipVals.forEach((v, i) => {
        const b = el('button', 'bj-chip c' + v + (i === this.chipI ? ' sel' : ''), v >= 1000 ? (v / 1000) + 'K' : String(v));
        b.type = 'button';
        b.addEventListener('click', (e) => { e.preventDefault(); this.chipI = i; this._chips(); this._buttons(); });
        this.chipsEl.appendChild(b);
      });
    }

    get total() {
      let t = 0;
      for (const v of this.bets.values()) t += v;
      return t;
    }

    _side() {
      this.totalEl.innerHTML = '';
      this.totalEl.append(el('span', 'k', 'On the table'), el('b', '', money(this.total)));
      const sp = this._cursorSpot();
      this.hoverEl.textContent = sp ? sp.label + ' · pays ' + sp.pays + ' to 1' + (this.bets.get(sp.id) ? ' · ' + money(this.bets.get(sp.id)) + ' on it' : '') : '';
    }

    _hist() {
      this.histEl.innerHTML = '';
      this.histEl.appendChild(el('div', 'k', 'Last'));
      for (const n of this.hist.slice(-12).reverse()) this.histEl.appendChild(el('div', 'rl-h ' + (n === 0 ? 'g' : RED.has(n) ? 'r' : 'b'), String(n)));
    }

    /** The bet spot under the cursor. */
    _cursorSpot() {
      const { cx, cy } = this.cursor;
      if (cy === 5) {
        // Under the bottom row: a street (three numbers) on a column, a six line on the line between two.
        const col = clamp(Math.floor(cx / 2), 0, 11);
        if (cx % 2 && col < 11) return spotFor('ln:' + [1, 2, 3, 4, 5, 6].map((k) => col * 3 + k).join('-'));
        return spotFor('st:' + [1, 2, 3].map((k) => col * 3 + k).join('-'));
      }
      if (cy === 6) return spotFor('doz:' + (clamp(Math.floor(cx / 8), 0, 2) + 1));
      if (cy === 7) return spotFor(['low', 'even', 'red', 'black', 'odd', 'high'][clamp(Math.floor(cx / 4), 0, 5)]);
      if (cx < 0) return spotFor('n:0');
      if (cx > 22) return spotFor('col:' + (3 - Math.floor(cy / 2)));
      const col = Math.floor(cx / 2), row = Math.floor(cy / 2);
      const ox = cx % 2, oy = cy % 2;
      if (!ox && !oy) return spotFor('n:' + numAt(col, row));
      if (ox && !oy) { const a = numAt(col, row), b = numAt(col + 1, row); return spotFor('sp:' + Math.min(a, b) + '-' + Math.max(a, b)); }
      if (!ox && oy) { const a = numAt(col, row), b = numAt(col, row + 1); return spotFor('sp:' + Math.min(a, b) + '-' + Math.max(a, b)); }
      const ns = [numAt(col, row), numAt(col + 1, row), numAt(col, row + 1), numAt(col + 1, row + 1)].sort((p, q) => p - q);
      return spotFor('co:' + ns.join('-'));
    }

    /** A canvas point → the lattice (and so the spot). Edges of a cell are splits, its corners corners; below the bottom row a street, at its corner a six line. */
    _hit(x, y) {
      if (y >= OY && y < OY + OH && x >= GX && x < COLX) return { cx: clamp(Math.floor((x - GX) / (CW * 2)), 0, 5) * 4, cy: 7 };
      if (y >= DY && y < DY + DH && x >= GX && x < COLX) return { cx: clamp(Math.floor((x - GX) / (CW * 4)), 0, 2) * 8, cy: 6 };
      if (y >= GY && y < GY + RH * 3) {
        if (x >= ZX && x < GX) return { cx: -1, cy: 2 };
        if (x >= COLX && x < COLX + CW) return { cx: 23, cy: Math.floor((y - GY) / RH) * 2 };
        if (x >= GX && x < COLX) {
          const fx = (x - GX) / CW, fy = (y - GY) / RH;
          const col = Math.floor(fx), row = Math.floor(fy);
          const ex = fx - col, ey = fy - row;
          let cx = col * 2, cy = row * 2;
          if (ex > 0.78 && col < 11) cx++;
          else if (ex < 0.22 && col > 0) cx--;
          if (ey > 0.78 && row < 2) cy++;
          else if (ey < 0.22 && row > 0) cy--;
          return { cx, cy };
        }
      }
      // Under the grid's bottom edge: a street (or a six line at a column line).
      if (y >= GY + RH * 3 - 8 && y < DY + 4 && x >= GX && x < COLX) {
        const fx = (x - GX) / CW;
        const col = clamp(Math.floor(fx), 0, 11);
        return { cx: col * 2 + (fx - col > 0.8 && col < 11 ? 1 : 0), cy: 5 };
      }
      return null;
    }

    _evtXY(e) {
      const r = this.canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * BW, y: ((e.clientY - r.top) / r.height) * BH };
    }

    _click(e) {
      e.preventDefault();
      if (this.state !== 'bet') return;
      const { x, y } = this._evtXY(e);
      const h = this._hit(x, y);
      if (!h) return;
      this.cursor = h;
      const sp = this._cursorSpot();
      if (!sp) return;
      if (e.button === 2) this.remove(sp.id);
      else this.place(sp.id);
    }

    _move(e) {
      if (this.state !== 'bet') return;
      const { x, y } = this._evtXY(e);
      const h = this._hit(x, y);
      if (h) {
        this.cursor = h;
        this._side();
        this.draw();
      }
    }

    place(id) {
      if (this.state !== 'bet') return;
      const v = this.chipVals[this.chipI];
      const cur = this.bets.get(id) || 0;
      if (cur + v > this.lim.max) {
        this.ui.message('Up to ' + money(this.lim.max) + ' on one spot here.', 'lose');
        return;
      }
      if (!this.casino.stake(v)) {
        this.ui.message('That\'s all the cash you have.', 'lose');
        return;
      }
      this.bets.set(id, cur + v);
      SFX.chip();
      this.ui.message('');
      this._side();
      this._buttons();
      this.draw();
    }

    remove(id) {
      if (this.state !== 'bet') return;
      const cur = this.bets.get(id) || 0;
      if (!cur) return;
      const v = Math.min(cur, this.chipVals[this.chipI]);
      const left = cur - v;
      if (left > 0) this.bets.set(id, left);
      else this.bets.delete(id);
      this.casino.refund(v);
      SFX.chip();
      this._side();
      this._buttons();
      this.draw();
    }

    clearAll() {
      if (this.state !== 'bet') return;
      const t = this.total;
      this.bets.clear();
      this.casino.refund(t);
      this._side();
      this._buttons();
      this.draw();
    }

    rebet() {
      if (this.state !== 'bet' || !this.last || this.bets.size) return;
      let need = 0;
      for (const v of this.last.values()) need += v;
      if (!this.casino.stake(need)) {
        this.ui.message('Not enough cash to repeat ' + money(need) + '.', 'lose');
        return;
      }
      for (const [k, v] of this.last) this.bets.set(k, v);
      SFX.chip();
      this._side();
      this._buttons();
      this.draw();
    }

    spin() {
      if (this.state !== 'bet') return;
      const t = this.total;
      if (t < this.lim.min) {
        this.ui.message('At least ' + money(this.lim.min) + ' on the table to spin.', 'lose');
        return;
      }
      this.last = new Map(this.bets);
      this.state = 'spin';
      this.result = rnd(37);
      this.spinRef = this.casino.spinWheel(this.spot.id, this.result, 7.2);
      this.t = 0;
      this._ticked = 0;
      this._dropped = false;
      this._wheelShot();
      this.ui.message('No more bets.');
      this._buttons();
      if (this.game.dialogue && Math.random() < 0.5) this.game.dialogue.play([['gg_croupier', ['No more bets, please.', 'Round she goes.', 'Bets are closed. Good luck.'][rnd(3)]]], { mode: 'ambient' });
    }

    update(dt) {
      if (this.state === 'spin') {
        this.t += dt;
        const s = this.spinRef;
        if (s) {
          if (s.t < s.land && Math.floor(s.t * (8 - s.t)) !== this._ticked) { this._ticked = Math.floor(s.t * (8 - s.t)); SFX.ball(); }
          if (!this._dropped && s.t >= s.land) { this._dropped = true; SFX.ballDrop(); }
        }
        if (!s || s.done || this.t > 9) this._result();
      } else if (this.state === 'show') {
        this.t += dt;
        if (this.t > 2.6) {
          this.state = 'bet';
          this.ui.compact(false);
          this.bets.clear();
          this.casino.endSpin(this.spot.id);
          this._boardShot(false);
          this._buttons();
          this._side();
          this.draw();
        }
      }
    }

    _result() {
      const n = this.result;
      let paid = 0;
      const wins = [];
      for (const [id, v] of this.bets) {
        const sp = spotFor(id);
        if (sp && sp.nums.includes(n)) {
          paid += v * (sp.pays + 1);
          wins.push(sp);
        }
      }
      const stake = this.total;
      const straight = wins.some((w) => w.id.startsWith('n:'));
      const net = this.casino.settle('rl', stake, paid, { what: 'roulette', straight });
      this.hist.push(n);
      if (this.hist.length > 40) this.hist.shift();
      this._hist();
      this.state = 'show';
      this.t = 0;
      this.winNum = n;
      const col = n === 0 ? 'green' : RED.has(n) ? 'red' : 'black';
      this.ui.toast(String(n) + ' ' + col.toUpperCase(), 2200, col);
      if (paid > 0) {
        SFX.win(net > stake * 5 ? 2 : 1);
        this.ui.message(n + ' ' + col + '. ' + (net >= 0 ? 'You win ' + money(net) : 'Back ' + money(paid) + ' of ' + money(stake)) + (straight ? ' (straight up!)' : '') + '.', net >= 0 ? 'win' : '');
      } else {
        SFX.lose();
        this.ui.message(n + ' ' + col + '. The house takes ' + money(stake) + '.', 'lose');
      }
      if (this.game.dialogue && Math.random() < 0.35) this.game.dialogue.play([['gg_croupier', n + ', ' + col + (n ? (n % 2 ? ', odd' : ', even') : '') + '.']], { mode: 'ambient' });
      this._buttons();
      this.draw();
    }

    _buttons() {
      if (this.state !== 'bet') {
        this.ui.buttons([]);
        return;
      }
      this.ui.buttons([
        { label: 'Spin', keyLabel: 'S', key: ['KeyS'], padLabel: 'Y', pad: [3, 7], on: () => this.spin(), off: this.total < this.lim.min, hot: true },
        { label: 'Place ' + money(this.chipVals[this.chipI]), keyLabel: 'Space', key: ['Space', 'Enter'], padLabel: 'A', pad: 0, on: () => { const sp = this._cursorSpot(); if (sp) this.place(sp.id); } },
        { label: 'Take off', keyLabel: 'X', key: ['KeyX', 'Delete'], padLabel: 'X', pad: 2, on: () => { const sp = this._cursorSpot(); if (sp) this.remove(sp.id); } },
        { label: 'Rebet', keyLabel: 'R', key: 'KeyR', padLabel: 'RB', pad: 5, on: () => this.rebet(), off: !this.last || this.bets.size > 0 },
        { label: 'Clear', keyLabel: 'C', key: ['KeyC', 'Backspace'], padLabel: 'LT', pad: 6, on: () => this.clearAll(), off: !this.bets.size },
        { label: 'Leave', keyLabel: 'Esc', key: [], padLabel: 'B', on: () => this.casino.escape() },
      ]);
    }

    _moveCursor(dx, dy) {
      const c = this.cursor;
      if (dy) {
        let cy = c.cy + dy;
        if (c.cx < 0 || c.cx > 22) cy = c.cy + dy * 2; // the zero and the column bets: whole rows
        cy = clamp(cy, 0, 7);
        let cx = c.cx;
        if (cy >= 5 && c.cy < 5) cx = clamp(c.cx, 0, 22);
        if (cy === 6) cx = clamp(Math.floor(cx / 8), 0, 2) * 8;
        if (cy === 7) cx = clamp(Math.floor(cx / 4), 0, 5) * 4;
        if (cy < 5 && c.cy >= 5) cx = clamp(c.cx, 0, 22);
        if ((cx < 0 || cx > 22) && cy % 2) cy = clamp(cy + dy, 0, 4);
        this.cursor = { cx, cy };
      } else {
        let cx = c.cx;
        if (c.cy === 5) cx = clamp(cx + dx, 0, 22); // streets and six lines
        else if (c.cy === 6) cx = clamp(cx + dx * 8, 0, 16);
        else if (c.cy === 7) cx = clamp(cx + dx * 4, 0, 20);
        else {
          cx = clamp(cx + dx, -1, 23);
          let cy = c.cy;
          if ((cx < 0 || cx > 22) && cy % 2) cy = Math.max(0, cy - 1);
          this.cursor = { cx, cy };
          this._side();
          this.draw();
          return;
        }
        this.cursor = { cx, cy: c.cy };
      }
      this._side();
      this.draw();
    }

    key(code) {
      if (this.state !== 'bet') return false;
      if (code === 'ArrowLeft') { this._moveCursor(-1, 0); return true; }
      if (code === 'ArrowRight') { this._moveCursor(1, 0); return true; }
      if (code === 'ArrowUp') { this._moveCursor(0, -1); return true; }
      if (code === 'ArrowDown') { this._moveCursor(0, 1); return true; }
      const m = /^Digit([1-9])$/.exec(code) || /^Numpad([1-9])$/.exec(code);
      if (m) {
        const i = +m[1] - 1;
        if (i < this.chipVals.length) {
          this.chipI = i;
          this._chips();
          this._buttons();
        }
        return true;
      }
      if (code === 'BracketLeft' || code === 'KeyQ' || code === 'BracketRight' || code === 'KeyE') {
        this.chipI = clamp(this.chipI + (code === 'BracketLeft' || code === 'KeyQ' ? -1 : 1), 0, this.chipVals.length - 1);
        this._chips();
        this._buttons();
        return true;
      }
      return false;
    }

    pad(i) {
      if (this.state !== 'bet') return false;
      if (i === 14) { this._moveCursor(-1, 0); return true; }
      if (i === 15) { this._moveCursor(1, 0); return true; }
      if (i === 12) { this._moveCursor(0, -1); return true; }
      if (i === 13) { this._moveCursor(0, 1); return true; }
      if (i === 4) {
        this.chipI = (this.chipI + this.chipVals.length - 1) % this.chipVals.length;
        this._chips();
        this._buttons();
        return true;
      }
      return false;
    }

    draw() {
      const c = this.ctx;
      const felt = this.spot.hl ? '#18346b' : '#0e6b3a';
      c.fillStyle = felt;
      c.fillRect(0, 0, BW, BH);
      c.lineWidth = 2;
      c.strokeStyle = '#f4f1ea';
      c.font = '700 22px Bahnschrift, "Arial Narrow", Arial, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const win = this.state === 'show' ? this.winNum : -1;
      const cell = (x, y, w, h, fillCol, label, lit, small) => {
        c.fillStyle = fillCol;
        c.fillRect(x + 2, y + 2, w - 4, h - 4);
        if (lit) {
          c.fillStyle = 'rgba(255, 230, 120, 0.55)';
          c.fillRect(x + 2, y + 2, w - 4, h - 4);
        }
        c.strokeStyle = '#f4f1ea';
        c.strokeRect(x + 1, y + 1, w - 2, h - 2);
        c.fillStyle = '#ffffff';
        c.font = (small ? '600 15px ' : '700 22px ') + 'Bahnschrift, "Arial Narrow", Arial, sans-serif';
        c.fillText(label, x + w / 2, y + h / 2 + 1);
      };
      // The zero, the numbers, the columns.
      c.beginPath();
      cell(ZX, GY, GX - ZX, RH * 3, '#13a04a', '0', win === 0);
      for (let col = 0; col < 12; col++) for (let row = 0; row < 3; row++) {
        const n = numAt(col, row);
        cell(GX + col * CW, GY + row * RH, CW, RH, RED.has(n) ? '#b3121e' : '#161616', String(n), win === n);
      }
      for (let row = 0; row < 3; row++) cell(COLX, GY + row * RH, CW + 20, RH, felt, '2 to 1', false, true);
      for (let k = 0; k < 3; k++) cell(GX + k * CW * 4, DY, CW * 4, DH, felt, ['1st 12', '2nd 12', '3rd 12'][k], false, true);
      const outs = ['1–18', 'EVEN', '', '', 'ODD', '19–36'];
      for (let k = 0; k < 6; k++) {
        cell(GX + k * CW * 2, OY, CW * 2, OH, felt, outs[k], false, true);
        if (k === 2 || k === 3) {
          c.fillStyle = k === 2 ? '#d11a2a' : '#111';
          const cx = GX + k * CW * 2 + CW, cy = OY + OH / 2;
          c.beginPath();
          c.moveTo(cx - 22, cy); c.lineTo(cx, cy - 13); c.lineTo(cx + 22, cy); c.lineTo(cx, cy + 13);
          c.closePath();
          c.fill();
        }
      }
      // Chips on their spots.
      for (const [id, v] of this.bets) this._chipAt(id, v);
      // The winning spots, lit.
      if (this.state === 'show' && this.last) {
        for (const id of this.last.keys()) {
          const sp = spotFor(id);
          if (sp && sp.nums.includes(win)) {
            const p = this._spotXY(id);
            c.strokeStyle = '#ffe680';
            c.lineWidth = 4;
            c.beginPath();
            c.arc(p.x, p.y, 20, 0, PI * 2);
            c.stroke();
          }
        }
        for (const [id, v] of this.last) if (!this.bets.has(id)) this._chipAt(id, v, true);
      }
      // The cursor.
      if (this.state === 'bet') {
        const sp = this._cursorSpot();
        if (sp) {
          const p = this._spotXY(sp.id);
          c.strokeStyle = '#ffd24a';
          c.lineWidth = 3;
          c.setLineDash([5, 4]);
          c.beginPath();
          c.arc(p.x, p.y, 17, 0, PI * 2);
          c.stroke();
          c.setLineDash([]);
        }
      }
    }

    /** Where a spot's chips sit on the canvas. */
    _spotXY(id) {
      const sp = spotFor(id);
      const k = id.split(':')[0];
      const cen = (n) => {
        if (n === 0) return { x: (ZX + GX) / 2, y: GY + RH * 1.5 };
        const col = Math.floor((n - 1) / 3), row = 2 - ((n - 1) % 3);
        return { x: GX + col * CW + CW / 2, y: GY + row * RH + RH / 2 };
      };
      if (k === 'n' || k === 'sp' || k === 'co') {
        let x = 0, y = 0;
        for (const n of sp.nums) { const p = cen(n); x += p.x; y += p.y; }
        return { x: x / sp.nums.length, y: y / sp.nums.length };
      }
      if (k === 'st' || k === 'ln') {
        let x = 0;
        for (const n of sp.nums) x += cen(n).x;
        return { x: x / sp.nums.length, y: GY + RH * 3 };
      }
      if (k === 'col') return { x: COLX + (CW + 20) / 2, y: GY + (3 - sp.nums[0]) * RH + RH / 2 };
      if (k === 'doz') return { x: GX + (+id.split(':')[1] - 1) * CW * 4 + CW * 2, y: DY + DH / 2 };
      const i = ['low', 'even', 'red', 'black', 'odd', 'high'].indexOf(k);
      return { x: GX + i * CW * 2 + CW, y: OY + OH / 2 };
    }

    _chipAt(id, v, ghost) {
      const c = this.ctx;
      const p = this._spotXY(id);
      const col = v >= 5000 ? '#7a2be2' : v >= 1000 ? '#d4a52a' : v >= 500 ? '#8a1a8a' : v >= 100 ? '#15161a' : v >= 25 ? '#20a040' : v >= 5 ? '#c82020' : '#e8e4da';
      c.globalAlpha = ghost ? 0.45 : 1;
      c.fillStyle = col;
      c.beginPath();
      c.arc(p.x, p.y, 14, 0, PI * 2);
      c.fill();
      c.strokeStyle = '#ffffff';
      c.lineWidth = 3;
      c.setLineDash([4, 4]);
      c.beginPath();
      c.arc(p.x, p.y, 11, 0, PI * 2);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = v >= 100 && v < 1000 ? '#ffffff' : v < 5 ? '#15161a' : '#ffffff';
      c.font = '800 11px Bahnschrift, Arial, sans-serif';
      c.fillText(v >= 1000 ? Math.round(v / 100) / 10 + 'K' : String(v), p.x, p.y + 1);
      c.globalAlpha = 1;
    }

    canLeave() { return this.state === 'bet'; }
    leaveHint() { return this.state === 'spin' ? 'Wait for the ball to land.' : 'One moment: the croupier is paying out.'; }
    stop(why) {
      // Bets still on the felt when Jay gets up come back; a spin under way is settled first.
      if (this.state === 'spin') this._result();
      this.ui.compact(false);
      if (this.state === 'bet' && this.bets.size) {
        this.casino.refund(this.total);
        this.bets.clear();
      }
      this.casino.endSpin(this.spot.id);
    }
  }

  VH.CasinoGames = {
    slot: Slot,
    bj: Blackjack,
    rl: Roulette,
    THEMES,
    themeName: (t) => (THEMES[t] || THEMES.gull).name,
    rtp,
    linePay,
    STRIPS,
    bjValue,
    spotFor,
    SFX,
  };
})();
