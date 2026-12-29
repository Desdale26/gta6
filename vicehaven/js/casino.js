/*
 * casino.js — the Gilded Gull at work (WILD, 3.3): the floor's people and
 * moving parts, the games' seats, the bar, the cashier, the high-limit room,
 * the staff lift, the guards, and the table-side screen the games draw on.
 * The building is casino-build.js; the games are casino-games.js; the heist
 * is casino-heist.js.
 *
 *   game.casino                     this system (a district System of
 *                                   casino-build.js's 'gildedgull' builder)
 *     .sit(spot)                    take a seat at a slot or table (E does it)
 *     .leave(why)                   get up again (Esc, B, the Leave button)
 *     .session                      { kind, spot, game } while Jay plays
 *     .stats                        lifetime figures (saved): wagered, paid,
 *                                   per game, biggest win, blackjacks, ...
 *     .settle(kind, stake, paid, o) a round is over: the money, the figures,
 *                                   the achievements, the event
 *     .where                        'out' | 'floor' | 'vault' | 'roof' (Jay)
 *     .staffAccess                  true: the staff door, the lift and the
 *                                   vault level open for Jay (the heist)
 *     .alarm                        seconds left of a security alert (guards
 *                                   hostile, tables shut)
 *     .ui                           the table-side screen (Overlay below)
 *   events: casino:enter {}, casino:round { kind, stake, paid, net, big },
 *           casino:jackpot { theme, paid }, casino:alarm {}
 *
 * Chips are cash: every bet comes out of Jay's pocket and every win goes
 * back in it (one 'money:changed' per round, the net). Gambling never
 * touches anything else. Wanted, on a job, in Multiplayer or in a car: no
 * seat. Drawing a gun on the floor gets one warning; firing one, or keeping
 * it out, sets the alarm off (heat 2, the guards draw).
 *
 * Nothing here runs or draws when Jay is more than about 160 m away; the
 * inside is drawn only when he (or the camera) is in it or by the doors.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const PI = Math.PI;
  const KERB = 0.15;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const el = (tag, cls, text) => VH.util.el(tag, cls, text);
  const money = (n) => VH.util.formatMoney(n);
  const signed = (n) => (n >= 0 ? '+' : '−') + VH.util.formatMoney(Math.abs(n));
  const WAKE = 160; //   metres from the building's middle: the people, the doors, the wheels
  const SLEEP = 190;
  const DOOR_NEAR = 3.6;
  const SEAT_R = 1.7; // how close to a stool the prompt shows
  const SAVE_V = 1;

  // Looks (sRGB hex), uniforms of the house.
  const LOOKS = {
    dealer: { top: 0x15161a, trim: 0x15161a, shirt: 0xf4f1ea, bottom: 0x111216, shoes: 0x101010 },
    guard: { top: 0x23262e, trim: 0x23262e, shirt: 0xe9e6de, bottom: 0x23262e, shoes: 0x101010 },
    cashier: { top: 0x0f6f73, trim: 0x0f6f73, shirt: 0xf4f1ea, bottom: 0x1c1c1f, shoes: 0x202020 },
    bar: { top: 0x6a1420, trim: 0x6a1420, shirt: 0xf4f1ea, bottom: 0x15161a, shoes: 0x101010 },
    host: { top: 0xb8902e, trim: 0xb8902e, shirt: 0x15161a, bottom: 0x15161a, shoes: 0x101010 },
  };
  const SKINS = [0xf1c8a8, 0xe0b08a, 0xc68c64, 0xa86e4c, 0x8a5638, 0x6b3f28, 0x4e2c1c, 0xd8a47e, 0xb77b52];
  const HAIRS = [0x16110d, 0x2a1d14, 0x4a3222, 0x6e4a2c, 0xa77b48, 0xd8b878, 0x8a8a8a, 0x101010];

  function staffLook(kind, i) {
    const L = LOOKS[kind];
    return Object.assign({ skin: SKINS[(i * 5 + 3) % SKINS.length], hair: HAIRS[(i * 3 + 1) % HAIRS.length], cap: false, longHair: i % 3 === 1, height: 0.95 + ((i * 37) % 10) / 100, build: 0.95 + ((i * 53) % 12) / 100 }, L);
  }

  // Bar drinks: [id, name, price, health, line].
  const DRINKS = [
    ['martini', 'a Gilded Martini', 18, 20, 'Shaken, stirred, and charged like jewellery.'],
    ['sunset', 'a Strand Sunset', 12, 15, 'Rum, passion fruit and a little paper gull on a stick.'],
    ['soda', 'a lime soda', 4, 10, 'On the house would have been nice.'],
  ];

  // ------------------------------------------------------------- people
  const POSE_SIT = { w: 1, hipL: 1.5, hipR: 1.45, kneeL: 1.5, kneeR: 1.42, ankleL: 0, ankleR: 0, pelvisY: 0.55, lean: 0.08, shoulderL: 0.55, shoulderR: 0.6, elbowL: 1.2, elbowR: 1.3, splay: 0.1 };
  const POSE_DEAL = { w: 1, shoulderL: 0.6, shoulderR: 0.75, elbowL: 0.9, elbowR: 0.7, lean: 0.12 };

  /** Stands at a spot facing one way (dealers, cashiers, the bartender, the host, guards on post). */
  class StandBrain {
    constructor(x, z, y, yaw, o) {
      this.x = x; this.z = z; this.y = y; this.yaw = yaw;
      this.o = o || {};
      this.t = Math.random() * 10;
      this.witness = true;
    }
    update(a, dt) {
      this.t += dt;
      a.moveSpeed = 0;
      a.pos.x = this.x; a.pos.z = this.z; a.pos.y = this.y;
      a.vel.x = a.vel.z = 0;
      a.heading = VH.math.dampAngle(a.heading, this.yaw + Math.sin(this.t * 0.4 + a.id) * 0.25, 3, dt);
      a.anim.pose = this.o.deal ? POSE_DEAL : null;
      a.anim.talk = this.o.chat && Math.sin(this.t * 0.5 + a.id * 1.7) > 0.6 ? 0.6 : 0;
    }
  }

  /** Sits at a stool, a sofa or a slot (the gamblers): faces the game, talks now and then. */
  class SitBrain {
    constructor(x, z, y, yaw) {
      this.x = x; this.z = z; this.y = y; this.yaw = yaw;
      this.t = Math.random() * 10;
      this.witness = true;
    }
    update(a, dt) {
      this.t += dt;
      a.moveSpeed = 0;
      a.pos.set(this.x, this.y, this.z);
      a.vel.x = a.vel.z = 0;
      a.heading = this.yaw;
      a.anim.pose = POSE_SIT;
      a.anim.talk = Math.sin(this.t * 0.37 + a.id) > 0.9 ? 0.4 : 0;
    }
  }

  /** Walks a loop of points (the roving guard, a few patrons). */
  class LoopBrain {
    constructor(points, y, speed) {
      this.pts = points;
      this.y = y;
      this.i = 0;
      this.speed = speed || 1.2;
      this.wait = 0;
      this.witness = true;
    }
    update(a, dt) {
      a.anim.pose = null;
      if (this.wait > 0) {
        this.wait -= dt;
        a.moveSpeed = 0;
        return;
      }
      const p = this.pts[this.i];
      const dx = p.x - a.pos.x, dz = p.z - a.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.6 || a.blocked > 2.5) {
        this.i = (this.i + 1) % this.pts.length;
        this.wait = 1 + Math.random() * 4;
        a.blocked = 0;
        return;
      }
      a.heading = VH.math.dampAngle(a.heading, Math.atan2(dx, dz), 5, dt);
      a.moveSpeed = this.speed;
      if (Math.abs(a.pos.y - this.y) > 0.5) a.pos.y = this.y;
    }
  }

  // ------------------------------------------------------------- the table-side screen
  /**
   * The screen a game draws on while Jay sits: a panel along the bottom
   * (title, limits, cash, the game's own body, a message line, buttons with
   * their keys). It reads its own keys (Jay's controls are off while he
   * plays, like the phone) and the controller directly.
   *   ui.open(title, sub) / ui.close()
   *   ui.body                     the game's own element
   *   ui.buttons([{ id, label, key: 'KeyH', keyLabel: 'H', pad: 0, on, off: bool, hot: bool }])
   *   ui.message(text, tone)      tone: 'win' | 'lose' | ''
   *   ui.cash()                   refresh the cash figure
   *   ui.toast(big, ms)           a big word over the table ("BLACKJACK!")
   * Pad buttons: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 12 up, 13 down, 14 left, 15 right.
   */
  class Overlay {
    constructor(casino) {
      this.casino = casino;
      this.isOpen = false;
      this.root = el('div', 'cas-layer');
      this.root.setAttribute('aria-hidden', 'true');
      this.panel = el('div', 'cas-panel');
      const head = el('div', 'cas-head');
      this.titleEl = el('div', 'cas-title');
      this.subEl = el('div', 'cas-sub');
      this.cashEl = el('div', 'cas-cash');
      const tl = el('div', 'cas-titles');
      tl.append(this.titleEl, this.subEl);
      head.append(tl, this.cashEl);
      this.body = el('div', 'cas-body');
      this.msgEl = el('div', 'cas-msg');
      this.btnRow = el('div', 'cas-btns');
      this.panel.append(head, this.body, this.msgEl, this.btnRow);
      this.toastEl = el('div', 'cas-toast');
      this.root.append(this.panel, this.toastEl);
      document.body.appendChild(this.root);
      this._btns = [];
      this._padPrev = [];
      this._repeat = { b: -1, t: 0 };
      this._onKey = (e) => this._key(e);
      // Clicks on the panel's empty parts do nothing (never through to the game's canvas, which would take the mouse).
      this.root.addEventListener('mousedown', (e) => e.stopPropagation());
      this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    open(title, sub, cls) {
      this.titleEl.textContent = title;
      this.subEl.textContent = sub || '';
      this.body.innerHTML = '';
      this.body.className = 'cas-body' + (cls ? ' ' + cls : '');
      this.message('');
      this.buttons([]);
      this.cash();
      this.root.classList.add('is-open');
      this.root.setAttribute('aria-hidden', 'false');
      document.body.classList.add('casino-open');
      if (!this.isOpen) window.addEventListener('keydown', this._onKey, true);
      this.isOpen = true;
      this._padPrev = this._readPad().slice();
    }

    close() {
      if (!this.isOpen) return;
      this.isOpen = false;
      window.removeEventListener('keydown', this._onKey, true);
      this.root.classList.remove('is-open', 'hidden-pause', 'compact');
      document.body.classList.remove('casino-compact');
      this.root.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('casino-open');
      this.body.innerHTML = '';
      this.toastEl.classList.remove('show');
    }

    /** Just the title strip and the message (the roulette wheel turning: the table's in view). */
    compact(on) {
      this.root.classList.toggle('compact', !!on);
      document.body.classList.toggle('casino-compact', !!on);
    }

    /** Hide while the game is paused (and back after). */
    hold(on) {
      this.root.classList.toggle('hidden-pause', !!on);
    }

    cash() {
      const p = this.casino.game.player;
      this.cashEl.textContent = money(Math.floor(p.money));
    }

    message(text, tone) {
      this.msgEl.textContent = text || '';
      this.msgEl.className = 'cas-msg' + (tone ? ' ' + tone : '');
    }

    toast(big, ms, tone) {
      this.toastEl.textContent = big;
      this.toastEl.className = 'cas-toast ' + (tone || '');
      void this.toastEl.offsetWidth;
      this.toastEl.classList.add('show');
      clearTimeout(this._toastT);
      this._toastT = setTimeout(() => this.toastEl.classList.remove('show'), ms || 1600);
    }

    /** The button row. Each: { id, label, keyLabel, key (a code or a list), pad (a button index or list), on() , off, hot }. */
    buttons(list) {
      this.btnRow.innerHTML = '';
      this._btns = list;
      const pad = this.casino.game.input.lastDevice === 'gamepad';
      for (const b of list) {
        const e = el('button', 'cas-btn' + (b.off ? ' off' : '') + (b.hot ? ' hot' : '') + (b.cls ? ' ' + b.cls : ''));
        e.type = 'button';
        const k = el('kbd', '', pad && b.padLabel ? b.padLabel : b.keyLabel || '');
        if (k.textContent) e.append(k);
        e.append(document.createTextNode(b.label));
        e.addEventListener('click', (ev) => {
          ev.preventDefault();
          if (!b.off) this._press(b);
        });
        b.el = e;
        this.btnRow.appendChild(e);
      }
    }

    _press(b) {
      const A = this.casino.game.audio;
      if (A && A.click) A.click();
      try {
        b.on();
      } catch (err) {
        console.error('[casino] button failed', err);
      }
    }

    _key(e) {
      if (!this.isOpen || this.root.classList.contains('hidden-pause')) return;
      // Paused (a tab switch, the pause menu): the keys are the menu's.
      const gs = this.casino.game.state;
      if (gs !== 'playing' && gs !== 'dialog') return;
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      const code = e.code;
      // Esc leaves the game (the casino's, not the pause menu's); F8, F11 and F12 stay the browser's/debug's.
      if (code === 'F8' || code === 'F11' || code === 'F12' || code === 'F5') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat && code !== 'ArrowLeft' && code !== 'ArrowRight' && code !== 'ArrowUp' && code !== 'ArrowDown') return;
      this.casino.game.input.lastDevice = 'keyboard';
      if (code === 'Escape') {
        this.casino.escape();
        return;
      }
      const s = this.casino.session;
      if (s && s.game && s.game.key && s.game.key(code)) return;
      for (const b of this._btns) {
        if (b.off) continue;
        const keys = [].concat(b.key || []);
        if (keys.includes(code)) {
          this._press(b);
          return;
        }
      }
    }

    _readPad() {
      const out = this._padNow || (this._padNow = []);
      out.length = 0;
      let pads = null;
      try {
        pads = navigator.getGamepads ? navigator.getGamepads() : null;
      } catch (err) {
        pads = null;
      }
      let gp = null;
      if (pads) for (const p of pads) if (p && p.connected) { gp = p; break; }
      if (!gp) return out;
      for (let i = 0; i < 16; i++) {
        const b = gp.buttons[i];
        out[i] = !!b && (typeof b === 'object' ? b.pressed || b.value > 0.5 : b > 0.5);
      }
      // The left stick as the d-pad.
      const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
      if (ay < -0.6) out[12] = true;
      if (ay > 0.6) out[13] = true;
      if (ax < -0.6) out[14] = true;
      if (ax > 0.6) out[15] = true;
      return out;
    }

    /** Every frame while open: the controller (with key repeat on the d-pad). */
    frame(dt) {
      if (!this.isOpen || this.root.classList.contains('hidden-pause')) return;
      const now = this._readPad();
      const prev = this._padPrev;
      const s = this.casino.session;
      for (let i = 0; i < 16; i++) {
        const down = !!now[i];
        let fire = down && !prev[i];
        if (down && i >= 12 && i <= 15) {
          if (fire) this._repeat = { b: i, t: 0.38 };
          else if (this._repeat.b === i && (this._repeat.t -= dt) <= 0) {
            this._repeat.t = 0.11;
            fire = true;
          }
        }
        if (!fire) continue;
        this.casino.game.input.lastDevice = 'gamepad';
        if (i === 1) {
          // B leaves (or backs out of a menu: the game decides first). (Menu is main.js's: it asks casino.escape.)
          if (s && s.game && s.game.pad && s.game.pad(i)) continue;
          this.casino.escape();
          continue;
        }
        if (s && s.game && s.game.pad && s.game.pad(i)) continue;
        for (const b of this._btns) {
          if (b.off) continue;
          if ([].concat(b.pad === undefined ? [] : b.pad).includes(i)) {
            this._press(b);
            break;
          }
        }
      }
      for (let i = 0; i < 16; i++) prev[i] = !!now[i];
    }
  }

  // ------------------------------------------------------------- the roulette wheels (3D)
  const WHEEL_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
  const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

  function wheelGeometry() {
    const b = new VH.GeometryBuilder({});
    const n = WHEEL_ORDER.length;
    const r0 = 0.25, r1 = 0.36, r2 = 0.42;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * PI * 2, a1 = ((i + 1) / n) * PI * 2;
      const num = WHEEL_ORDER[i];
      const col = VH.col(num === 0 ? 0x13a04a : RED.has(num) ? 0xb3121e : 0x121212);
      const P = (r, a, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
      // The pocket floor (sloped a little), and the fret between pockets.
      b.quad(P(r0, a1, 0.05), P(r0, a0, 0.05), P(r1, a0, 0.03), P(r1, a1, 0.03), [0, 1, 0], col);
      b.quad(P(r1, a1, 0.035), P(r1, a0, 0.035), P(r2, a0, 0.06), P(r2, a1, 0.06), [0, 1, 0], VH.col(0x6b3a1c));
      const fa = a0;
      const f0 = P(r0, fa, 0.05), f1 = P(r1, fa, 0.03);
      b.quad([f0[0], 0.05, f0[2]], [f1[0], 0.03, f1[2]], [f1[0], 0.075, f1[2]], [f0[0], 0.085, f0[2]], [Math.cos(fa), 0, -Math.sin(fa)], VH.col(0xd4a52a));
    }
    // The cone and turret in the middle.
    b.cylinder(0, 0.05, 0, r0, 0.08, 0.07, 18, VH.col(0x8a5a2a), true);
    b.cylinder(0, 0.12, 0, 0.04, 0.03, 0.12, 8, VH.col(0xd4a52a), true);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * PI * 2;
      const m = new THREE.Matrix4().compose(new THREE.Vector3(Math.sin(a) * 0.07, 0.2, Math.cos(a) * 0.07), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), new THREE.Vector3(0.02, 0.02, 0.14));
      b.merge(new THREE.BoxGeometry(1, 1, 1), m, VH.col(0xd4a52a));
    }
    return b.build();
  }

  function ballGeometry() {
    const b = new VH.GeometryBuilder({});
    b.merge(new THREE.SphereGeometry(0.016, 8, 6), new THREE.Matrix4(), VH.col(0xffffff, 1.6));
    return b.build();
  }

  // ------------------------------------------------------------- the system
  class Casino {
    constructor(game) {
      this.game = game;
      this.saveKey = 'casino';
      game.casino = this;
      const gg = game.world && game.world.gildedGull;
      this.ok = !!gg;
      this.stats = Casino.freshStats();
      this.visited = false;
      this.session = null;
      this.people = [];
      this.awake = false;
      this.where = 'out';
      this.alarm = 0;
      this.staffAccess = false;
      this.hlAccess = false;
      this.mpInert = false;
      this.wheels = [];
      if (!this.ok) return;
      this.gg = gg;
      this.P = gg.plan;
      const P = this.P;
      this.cx = (P.B.x0 + P.B.x1) / 2;
      this.cz = (P.B.z0 + P.B.z1) / 2;
      this.ui = new Overlay(this);
      this._buildMoving();
      this._registerItems();
      this._bind();
      this.heist = VH.CasinoHeist ? new VH.CasinoHeist(this) : null;
      // Built shaders before the first frame: the inside is shown for the load's precompile, hidden at the first update.
      gg.hall.visible = gg.vault.visible = true;
      this._shown = null;
      this._hallOn = this._vaultOn = undefined; // (so the first update hides them)
      this._shotFn = (dt, cam) => this._shot(dt, cam);
      this._warned = 0;
      this._gunT = 0;
      this._enterT = 0;
    }

    static freshStats() {
      return {
        v: SAVE_V, visits: 0, wagered: 0, paid: 0, biggest: 0, biggestWhat: '',
        games: { slot: { n: 0, wagered: 0, paid: 0 }, bj: { n: 0, wagered: 0, paid: 0 }, rl: { n: 0, wagered: 0, paid: 0 } },
        blackjacks: 0, jackpots: 0, straights: 0, drinks: 0,
      };
    }

    // ------------------------------------------------------------- moving parts
    _buildMoving() {
      const P = this.P;
      const mat = this.gg.hallMat;
      const scene = this.game.scene;
      const ph = this.game.physics;
      const F = VH.COLLIDE;
      const mesh = (b, name) => {
        const m = new THREE.Mesh(b.build(), mat);
        m.name = 'gilded gull ' + name;
        m.castShadow = false;
        m.receiveShadow = false;
        m.matrixAutoUpdate = false;
        m.updateMatrix();
        m.visible = false;
        scene.add(m);
        return m;
      };
      // The front doors: three pairs of gold-framed smoked-glass leaves, sliding apart.
      const D = P.DOOR;
      const y = P.FY;
      const w = (D.x1 - D.x0) / 6;
      const left = new VH.GeometryBuilder({}), right = new VH.GeometryBuilder({});
      for (let k = 0; k < 3; k++) {
        const x0 = D.x0 + k * 2 * w;
        for (const [b, a0] of [[left, x0], [right, x0 + w]]) {
          b.box(a0, y, D.z + 0.1, a0 + w, y + D.h - 0.25, D.z + 0.22, VH.col(0x16323a));
          b.box(a0, y, D.z + 0.08, a0 + 0.08, y + D.h - 0.25, D.z + 0.24, VH.col(0xd4a52a));
          b.box(a0 + w - 0.08, y, D.z + 0.08, a0 + w, y + D.h - 0.25, D.z + 0.24, VH.col(0xd4a52a));
          b.box(a0, y + 1.0, D.z + 0.07, a0 + w, y + 1.06, D.z + 0.25, VH.col(0xd4a52a));
        }
      }
      this.doorL = mesh(left, 'doors L');
      this.doorR = mesh(right, 'doors R');
      this.doorCol = ph.addBox(D.x0, y, D.z, D.x1, y + D.h, D.z + 0.4, 'door', F.ALL);
      this.doorOpen = 0;
      // The staff door (keycard): a leaf that slides into the wall.
      const S = P.staffDoor;
      const sb = new VH.GeometryBuilder({});
      sb.box(S.x0, y, S.z - 0.08, S.x1, y + 2.4, S.z + 0.08, VH.col(0x3d2316));
      sb.box(S.x0 + 0.1, y + 1.0, S.z - 0.1, S.x0 + 0.3, y + 1.3, S.z - 0.08, VH.col(0xb8902e));
      this.staffLeaf = mesh(sb, 'staff door');
      this.staffCol = ph.addBox(S.x0, y, S.z - 0.15, S.x1, y + 2.4, S.z + 0.15, 'door', F.ALL);
      this.staffOpen = 0;
      // The security office's door (shut; open with the staff door's access).
      const SD = P.secDoor;
      const sd = new VH.GeometryBuilder({});
      sd.box(SD.x0, y, SD.z - 0.06, SD.x1, y + 2.4, SD.z + 0.06, VH.col(0xd8d0c0));
      this.secLeaf = mesh(sd, 'office door');
      this.secCol = ph.addBox(SD.x0, y, SD.z - 0.12, SD.x1, y + 2.4, SD.z + 0.12, 'door', F.ALL);
      this.secOpen = 0;
      // The high-limit room's rope: red velvet between the brass stanchions.
      const H = P.hlDoor;
      const rb = new VH.GeometryBuilder({});
      for (let i = 0; i < 12; i++) {
        const t0 = i / 12, t1 = (i + 1) / 12;
        const z0 = H.z0 - 0.9 + (H.z1 - H.z0 + 1.8) * t0, z1 = H.z0 - 0.9 + (H.z1 - H.z0 + 1.8) * t1;
        const sag = (t) => 0.18 * Math.sin(t * PI);
        rb.box(H.x + 0.86, y + 0.88 - sag((t0 + t1) / 2), Math.min(z0, z1), H.x + 0.94, y + 0.94 - sag((t0 + t1) / 2), Math.max(z0, z1), VH.col(0x8a1020));
      }
      this.rope = mesh(rb, 'rope');
      this.ropeCol = ph.addBox(H.x + 0.8, y, H.z0 - 0.9, H.x + 1.0, y + 1.0, H.z1 + 0.9, 'railing', F.SOLID | F.SHOTS);
      // Above it, for walking only (not for bullets or the camera; no floor to land on): no jumping the rope.
      this.ropeTop = ph.addBox(H.x + 0.8, y + 1.0, H.z0 - 0.9, H.x + 1.0, y + 2.6, H.z1 + 0.9, 'railing', F.SOLID | F.NOFLOOR);
      // The loading dock's roller door.
      const K = P.DOCK;
      const kb = new VH.GeometryBuilder({});
      for (let yy = KERB; yy < KERB + K.h; yy += 0.3) kb.box(K.x - 0.1, yy, K.z0, K.x + 0.05, yy + 0.27, K.z1, VH.col(0x8f969c));
      this.dockDoor = mesh(kb, 'dock door');
      this.dockCol = ph.addBox(K.x - 0.1, 0, K.z0, K.x + 0.4, KERB + K.h, K.z1, 'door', F.ALL);
      this.dockOpen = 0;
      // The antechamber's barred gate on the vault level's corridor.
      const G = P.anteGate;
      const gb = new VH.GeometryBuilder({});
      for (let x = G.x0 + 0.1; x < G.x1; x += 0.16) gb.box(x, KERB, G.z - 0.03, x + 0.04, KERB + 2.55, G.z + 0.03, VH.col(0x4a5056));
      for (const yy of [KERB + 0.1, KERB + 1.3, KERB + 2.45]) gb.box(G.x0, yy, G.z - 0.04, G.x1, yy + 0.08, G.z + 0.04, VH.col(0x4a5056));
      this.gate = mesh(gb, 'gate');
      this.gateCol = ph.addBox(G.x0, 0, G.z - 0.15, G.x1, KERB + 2.6, G.z + 0.15, 'metal', F.SOLID | F.CAMERA);
      this.gateOpen = 0;
      // The vault door: a round steel slab, hinged on its north side.
      const V = P.vaultDoor;
      const vb = new VH.GeometryBuilder({});
      const vgeo = new THREE.CylinderGeometry(V.r, V.r, 0.55, 28);
      const vm = new THREE.Matrix4().makeRotationZ(PI / 2);
      vb.merge(vgeo, vm, VH.col(0x9aa2a8));
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * PI * 2;
        const m = new THREE.Matrix4().compose(new THREE.Vector3(-0.35, Math.sin(a) * 0.45, Math.cos(a) * 0.45), new THREE.Quaternion(), new THREE.Vector3(0.12, 0.1, 0.9));
        vb.merge(new THREE.BoxGeometry(1, 1, 1), m, VH.col(0xd4a52a));
      }
      this.vaultDoor = new THREE.Mesh(vb.build(), mat);
      this.vaultDoor.name = 'gilded gull vault door';
      this.vaultPivot = new THREE.Group();
      this.vaultPivot.position.set(V.x - 0.45 - 0.3, KERB + V.r + 0.05, V.z - V.r);
      this.vaultDoor.position.set(0.3, 0, V.r);
      this.vaultPivot.add(this.vaultDoor);
      this.vaultPivot.visible = false;
      scene.add(this.vaultPivot);
      this.vaultCol = ph.addBox(V.x - 0.6, 0, V.z - V.r, V.x + 0.1, KERB + 2 * V.r + 0.1, V.z + V.r, 'metal', F.ALL);
      this.vaultOpen = 0;
      this.vaultTarget = 0;
      // Roulette wheels: a head each (turning), and a ball each.
      const wg = wheelGeometry(), bg = ballGeometry();
      for (const t of P.tables) {
        if (t.kind !== 'rl') continue;
        const head = new THREE.Mesh(wg, mat);
        head.name = 'gilded gull wheel ' + t.id;
        head.position.set(t.wheel.x, P.FY + 0.91, t.wheel.z);
        head.visible = false;
        scene.add(head);
        const ball = new THREE.Mesh(bg, this.game.world.materials.emissiveScreen);
        ball.name = 'gilded gull ball ' + t.id;
        ball.visible = false;
        scene.add(ball);
        this.wheels.push({ id: t.id, table: t, head, ball, angle: Math.random() * PI * 2, speed: 0.6, spin: null });
      }
      this._dynamic = [this.doorL, this.doorR, this.staffLeaf, this.secLeaf, this.rope, this.dockDoor, this.gate, this.vaultPivot];
    }

    /** The front doors, the staff doors, the rope, the dock and the vault, each frame while awake. */
    /** Someone on their way out is at the front doors (a plain loop: this runs every frame). */
    _leaverAtDoor(dz) {
      const list = this.people;
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (!a.dead && a.brain && a.brain.exiting && Math.abs(a.pos.z - dz) < 3) return true;
      }
      return false;
    }

    _moveParts(dt) {
      const g = this.game;
      const P = this.P;
      const p = g.player.pos;
      const F = VH.COLLIDE;
      // Front doors: open for Jay within a few metres (either side), shut in Multiplayer.
      const D = P.DOOR;
      const near = !this.mpInert && p.x > D.x0 - 2 && p.x < D.x1 + 2 && Math.abs(p.z - D.z) < DOOR_NEAR && Math.abs(p.y - P.FY) < 2.5;
      const want = near || (this.session === null && this._leaverAtDoor(D.z)) ? 1 : 0;
      const was = this.doorOpen;
      this.doorOpen = clamp(this.doorOpen + (want ? dt * 2.4 : -dt * 1.6), 0, 1);
      if (this.doorOpen !== was) {
        const s = this.doorOpen * ((D.x1 - D.x0) / 6 - 0.12);
        this.doorL.position.x = -s;
        this.doorR.position.x = s;
        this.doorL.updateMatrix();
        this.doorR.updateMatrix();
        if (was === 0 && g.audio && g.audio.doorSlide) g.audio.doorSlide();
      }
      this.doorCol.flags = this.doorOpen > 0.6 ? 0 : F.ALL;
      // Staff door and office door: with staff access (the heist), they open as Jay comes up to them.
      const S = P.staffDoor;
      const nearS = this.staffAccess && Math.abs(p.x - (S.x0 + S.x1) / 2) < 2.2 && Math.abs(p.z - S.z) < 2.2 && Math.abs(p.y - P.FY) < 2;
      this.staffOpen = clamp(this.staffOpen + (nearS ? dt * 2 : -dt * 1.5), 0, 1);
      this.staffLeaf.position.x = this.staffOpen * 1.7;
      this.staffLeaf.updateMatrix();
      this.staffCol.flags = this.staffOpen > 0.6 ? 0 : F.ALL;
      const SD = P.secDoor;
      const nearO = this.staffAccess && Math.abs(p.x - (SD.x0 + SD.x1) / 2) < 2 && Math.abs(p.z - SD.z) < 2 && Math.abs(p.y - P.FY) < 2;
      this.secOpen = clamp(this.secOpen + (nearO ? dt * 2 : -dt * 1.5), 0, 1);
      this.secLeaf.position.x = this.secOpen * -1.3;
      this.secLeaf.updateMatrix();
      this.secCol.flags = this.secOpen > 0.6 ? 0 : F.ALL;
      // The rope: down for Jay when the host lets him in (hlAccess), up otherwise.
      const ropeDown = this.hlAccess && !this.mpInert;
      this.rope.visible = !ropeDown && !!this._hallOn;
      this.ropeCol.flags = ropeDown ? 0 : F.SOLID | F.SHOTS;
      this.ropeTop.flags = ropeDown ? 0 : F.SOLID | F.NOFLOOR;
      // The dock door and the gate: the heist opens them (dockTarget / gateTarget).
      this.dockOpen = clamp(this.dockOpen + ((this.dockTarget || 0) > this.dockOpen ? dt * 0.6 : -dt * 0.6), 0, 1);
      if (Math.abs(this.dockOpen - (this.dockTarget || 0)) < 0.02) this.dockOpen = this.dockTarget || 0;
      this.dockDoor.position.y = this.dockOpen * (P.DOCK.h - 0.3);
      this.dockDoor.updateMatrix();
      this.dockCol.flags = this.dockOpen > 0.75 ? 0 : F.ALL;
      this.gateOpen = clamp(this.gateOpen + ((this.gateTarget || 0) > this.gateOpen ? dt * 0.8 : -dt * 0.8), 0, 1);
      if (Math.abs(this.gateOpen - (this.gateTarget || 0)) < 0.02) this.gateOpen = this.gateTarget || 0;
      this.gate.position.x = this.gateOpen * -(P.anteGate.x1 - P.anteGate.x0 - 0.2);
      this.gate.updateMatrix();
      this.gateCol.flags = this.gateOpen > 0.7 ? 0 : F.SOLID | F.CAMERA;
      // The vault door swings on its hinge (heavy: slowly).
      const vt = this.vaultTarget || 0;
      if (this.vaultOpen !== vt) {
        this.vaultOpen = clamp(this.vaultOpen + Math.sign(vt - this.vaultOpen) * dt * 0.22, 0, 1);
        if (Math.abs(this.vaultOpen - vt) < 0.01) this.vaultOpen = vt;
      }
      this.vaultPivot.rotation.y = this.vaultOpen * 1.75;
      this.vaultCol.flags = this.vaultOpen > 0.55 ? 0 : F.ALL;
    }

    /** Close everything and put it back (a new game, a load, Multiplayer). */
    _resetParts() {
      this.dockTarget = 0;
      this.gateTarget = 0;
      this.vaultTarget = 0;
      this.dockOpen = this.gateOpen = this.vaultOpen = 0;
      this.staffAccess = false;
      this.hlAccess = false;
      const F = VH.COLLIDE;
      if (this.dockCol) this.dockCol.flags = F.ALL;
      if (this.gateCol) this.gateCol.flags = F.SOLID | F.CAMERA;
      if (this.vaultCol) this.vaultCol.flags = F.ALL;
      if (this.vaultPivot) this.vaultPivot.rotation.y = 0;
      if (this.dockDoor) {
        this.dockDoor.position.y = 0;
        this.dockDoor.updateMatrix();
        this.gate.position.x = 0;
        this.gate.updateMatrix();
      }
    }

    // ------------------------------------------------------------- prompts
    _registerItems() {
      const it = this.game.interaction;
      const y = this.P.FY + 1;
      const mk = (id, kind, label, extra) => {
        const item = Object.assign({ id, kind, x: 0, y, z: 0, radius: 1.6, label, enabled: false }, extra || {});
        it.register(item);
        return it.items[it.items.length - 1];
      };
      this.seatItem = mk('casino_seat', 'casinoSeat', 'Play', { radius: SEAT_R });
      this.barItem = mk('casino_bar', 'casinoBar', 'Buy a drink at the bar', { radius: 2.2, x: this.P.bar.x, z: this.P.bar.z });
      this.cageItem = mk('casino_cage', 'casinoCage', 'The cashier: your figures', { radius: 1.9 });
      this.hlItem = mk('casino_hl', 'casinoHL', 'The Gilded Room (high limits)', { radius: 2.4, x: this.P.hlDoor.x + 1.7, z: (this.P.hlDoor.z0 + this.P.hlDoor.z1) / 2 });
      this.liftItem = mk('casino_lift', 'casinoLift', 'Staff lift', { radius: 1.8 });
      it.on('casinoSeat', (item) => {
        if (item.spot) this.sit(item.spot);
        return 0.6;
      });
      it.on('casinoBar', () => this._bar());
      it.on('casinoCage', () => this._cage());
      it.on('casinoHL', () => this._host());
      it.on('casinoLift', () => this._liftMenu());
    }

    /** Point the moving prompts at what's nearest Jay (4 times a second). */
    _prompts() {
      const g = this.game;
      const p = g.player;
      const P = this.P;
      const on = this.where === 'floor' && !this.session && !this.mpInert && this.alarm <= 0;
      // The nearest free seat.
      let best = null, bd = SEAT_R + 0.4;
      if (on) {
        for (const s of P.slots) {
          if (s.taken) continue;
          const d = Math.hypot(s.seat.x - p.pos.x, s.seat.z - p.pos.z);
          if (d < bd) { bd = d; best = s; }
        }
        for (const t of P.tables) {
          const d = Math.hypot(t.seat.x - p.pos.x, t.seat.z - p.pos.z);
          if (d < bd) { bd = d; best = t; }
        }
      }
      const si = this.seatItem;
      si.enabled = !!best;
      if (best) {
        const G = VH.CasinoGames;
        const kind = best.kind || 'slot';
        si.spot = best;
        si.x = best.seat.x; // (the stool: Jay stands at it or just behind it)
        si.z = best.seat.z;
        const lim = this.limits(best);
        const name = kind === 'slot' ? (G ? G.themeName(best.theme) : 'the slot') : kind === 'bj' ? 'blackjack' : 'roulette';
        const label = (kind === 'slot' ? 'Play ' + name : kind === 'bj' ? 'Sit down at blackjack' : 'Play roulette') + '  (' + money(lim.min) + ' – ' + money(lim.max) + ')' + (best.hl ? '  ★' : '');
        if (si.label !== label) {
          si.label = label;
          if (g.interaction.current === si) VH.events.emit('interaction:focus', { item: si });
        }
      }
      this.barItem.enabled = on;
      // The cage: the nearest window.
      let cw = null, cd = 3;
      for (const w of P.cage.windows) {
        const d = Math.hypot(w.x - p.pos.x, w.z - p.pos.z);
        if (d < cd) { cd = d; cw = w; }
      }
      this.cageItem.enabled = on && !!cw;
      if (cw) { this.cageItem.x = cw.x; this.cageItem.z = cw.z; }
      this.hlItem.enabled = on && !this.hlAccess;
      // The lift: its call point on the level Jay is on (staff only).
      let stop = null;
      for (const s of P.liftStops) if (Math.abs(p.pos.y - s.y) < 1.5 && Math.hypot(s.callX - p.pos.x, s.callZ - p.pos.z) < 3) stop = s;
      const li = this.liftItem;
      li.enabled = !!stop && !this.mpInert && !this.session;
      if (stop) {
        li.x = stop.callX; li.z = stop.callZ; li.y = stop.y + 1;
        li.stop = stop;
        li.label = this.staffAccess || this.liftPass ? 'Staff lift' : stop.id === 'roof' ? 'Fire stairs down to the street' : 'Staff lift (keycard only)';
      }
    }

    /** The table limits for a seat: slots by the coin, tables by their sign. */
    limits(spot) {
      if (!spot.kind) return spot.hl ? { min: 50, max: 500 } : { min: 1, max: 25 };
      return { min: spot.min, max: spot.max };
    }

    // ------------------------------------------------------------- sitting down
    _refuse(text) {
      this.game.hud.showToast(text);
      return false;
    }

    /** Take a seat. spot: a slot (PLAN.slots) or a table (PLAN.tables). */
    sit(spot) {
      const g = this.game;
      const p = g.player;
      if (this.session || !this.ok) return false;
      if (this.mpInert) return this._refuse('The Gilded Gull is closed for a private event.');
      if (g.police && g.police.level > 0) return this._refuse('Security: "Not with the police on your tail, sir."');
      if (g.missions && g.missions.run) return this._refuse('Not now: you\'re on a job.');
      if (g.casinoHeist && g.casinoHeist.busy && g.casinoHeist.busy()) return this._refuse('Not now: you\'re on a job.');
      if (this.alarm > 0) return this._refuse('The tables are closed.');
      if (p.inVehicle || p.state !== 'ground') return false;
      if (spot.hl && !this.hlAccess) return this._refuse('The Gilded Room is for members. Ask the host by the rope.');
      const lim = this.limits(spot);
      if (p.money < lim.min) return this._refuse('This one starts at ' + money(lim.min) + '. Come back with some cash.');
      const G = VH.CasinoGames;
      const kind = spot.kind || 'slot';
      if (!G || !G[kind]) return false;
      // Jay sits: no gun, no prompts, no car keys; his own controls off while the table's screen reads them.
      if (g.combat && g.combat.weapon && g.combat.weapon.slot !== 'unarmed') {
        this._prevWeapon = g.combat.current;
        if (g.combat.inventory.fists) g.combat.select('fists');
      }
      p.frozen = true;
      p.keepPresses = true;
      p.sprinting = false;
      p.aiming = false;
      g.interaction.enabled = false;
      const seat = spot.seat;
      const HIP = (VH.Carnival && VH.Carnival.HIP) || 0.97;
      const POSE = VH.Carnival && VH.Carnival.POSES ? VH.Carnival.POSES.sit : null;
      p.enterPose = POSE;
      p.enterLift = 0;
      const sy = this.P.FY + 0.82 - HIP;
      p.pos.set(seat.x, sy, seat.z);
      p.prevPos.copy(p.pos);
      p.renderPos.copy(p.pos);
      p.heading = p.prevHeading = seat.yaw;
      p.vel.set(0, 0, 0);
      p.model.root.position.set(seat.x, sy, seat.z);
      p.model.root.rotation.set(0, seat.yaw, 0);
      const inp = g.input;
      inp.releaseAll();
      inp.clearPresses();
      inp.exitLock();
      inp.enabled = false;
      const s = (this.session = { kind, spot, game: null, t: 0, cam: null });
      if (kind === 'slot') spot.taken = 'jay';
      g.cameraShot = this._shotFn;
      try {
        s.game = new G[kind](this, spot, this.ui);
        s.game.start();
      } catch (e) {
        console.error('[casino] could not start ' + kind, e);
        this.leave('error');
        return false;
      }
      this._firstBet();
      return true;
    }

    _firstBet() {
      if (!this.visited) {
        this.visited = true;
        VH.events.emit('casino:enter', {});
      }
    }

    /** Esc, B, Menu or the Leave button: the game says whether now is a good moment (a hand half played isn't). */
    escape() {
      const s = this.session;
      if (!s) return false;
      if (s.menu) {
        this._closeMenu();
        return true;
      }
      if (s.game && s.game.canLeave && !s.game.canLeave()) {
        this.ui.message(s.game.leaveHint ? s.game.leaveHint() : 'Finish this round first.', 'lose');
        return true;
      }
      this.leave('player');
      return true;
    }

    /** Stand up and give Jay back (why: 'player' | 'died' | 'arrest' | 'alarm' | 'reset' | 'error' ...). */
    leave(why) {
      const s = this.session;
      if (!s) return;
      if (s.menu) {
        this._closeMenu();
        return;
      }
      if (s.heist) {
        // The heist's own screen (the hack, the drill): it tidies up after itself.
        if (s.game && s.game.stop) s.game.stop(why);
        if (this.session === s) this.session = null;
        return;
      }
      const g = this.game;
      const p = g.player;
      try {
        if (s.game && s.game.stop) s.game.stop(why || 'player');
      } catch (e) {
        console.error('[casino] stop failed', e);
      }
      this.session = null;
      if (s.spot && s.spot.taken === 'jay') s.spot.taken = null;
      this.ui.close();
      if (g.cameraShot === this._shotFn) g.cameraShot = null;
      p.enterPose = null;
      p.enterLift = 0;
      p.model.root.quaternion.identity();
      // On his feet beside the stool (it is solid), facing away from the game.
      if (why !== 'died' && why !== 'load' && why !== 'unstuck' && why !== 'moved' && p.state !== 'dead') {
        const st = this._standSpot(s.spot);
        p.pos.set(st.x, this.P.FY, st.z);
        p.prevPos.copy(p.pos);
        p.renderPos.copy(p.pos);
        p.heading = p.prevHeading = st.yaw;
        p.model.root.position.copy(p.pos);
        p.model.root.rotation.set(0, st.yaw, 0);
        p.state = 'ground';
        p.grounded = true;
      }
      p.vel.set(0, 0, 0);
      p.frozen = false;
      p.keepPresses = false;
      g.interaction.enabled = true;
      const inp = g.input;
      inp.clearPresses();
      inp.releaseAll();
      inp.takeMouseDelta();
      inp.enabled = g.state === 'playing' || g.state === 'dialog';
      const cam = g.renderer.camera;
      if (cam.fov !== g.cameraRig.fov) {
        cam.fov = g.cameraRig.fov;
        cam.updateProjectionMatrix();
      }
      g.cameraRig.snapBehind(p);
      if (this._prevWeapon && g.combat) g.combat.select(this._prevWeapon);
      this._prevWeapon = null;
      if (why === 'player' && g.state === 'playing' && !inp.locked) inp.requestLock();
      g._acc = 0;
    }

    _standSpot(spot) {
      const seat = spot.seat;
      let dx = seat.x - spot.x, dz = seat.z - spot.z;
      const d = Math.hypot(dx, dz) || 1;
      dx /= d; dz /= d;
      return { x: seat.x + dx * 0.62, z: seat.z + dz * 0.62, yaw: Math.atan2(dx, dz) };
    }

    /** main.js keeps the mouse free (no pause) while Jay is at a table. */
    keepFree() {
      return !!this.session;
    }

    /**
     * missions._saveData: a save never puts Jay where the next load locks him in. During a heist job it keeps
     * where he was when the job began (with that hour, those guns, no heat: the job starts over from the board,
     * like a mission's rewind); otherwise, in the vault level, the staff side or on foot on the roof (doors only
     * the heist or a keycard opens), he comes back outside the dock, inside the front doors or on the Strand.
     */
    fixSave(data) {
      if (!this.ok || !data || !data.pos) return;
      const h = this.heist;
      if (h && h.job && h._preSave) {
        const S = JSON.parse(JSON.stringify(h._preSave));
        for (const k in S) data[k] = S[k];
        return;
      }
      const P = this.P, IN = P.IN, q = data.pos;
      const inRect = q.x > IN.x0 - 0.2 && q.x < IN.x1 + 0.2 && q.z > IN.z0 - 0.2 && q.z < IN.z1 + 0.2;
      let to = null;
      if (inRect && q.y < P.SLAB) to = { x: P.dockApron.x - 3, y: KERB, z: P.dockApron.z + 6, yaw: PI / 2 };
      else if (inRect && q.y < P.CEIL && q.x > P.CAGE.x1 && q.z > P.staffDoor.z) to = { x: P.entrance.inside.x, y: P.FY, z: P.entrance.inside.z, yaw: 0 };
      else if (!data.vehicle && q.y > P.ROOF - 1 && q.x > P.B.x0 && q.x < P.B.x1 && q.z > P.B.z0 && q.z < P.B.z1) to = { x: P.street.x, y: KERB, z: P.street.z, yaw: PI };
      if (to) data.pos = to;
    }

    /** main.js pause(): the table's screen steps aside for the pause menu (its keys and buttons are the menu's). */
    onPause() {
      if (this.ui && this.ui.isOpen) this.ui.hold(true);
    }

    /** main.js resume(): back to the table, its screen reading the keys again and Jay's own controls still off. */
    onResume() {
      if (!this.session) return;
      this.ui.hold(false);
      this.ui._padPrev = this.ui._readPad().slice(); // (the button that resumed doesn't also bet)
      const inp = this.game.input;
      inp.enabled = false;
      inp.releaseAll();
      inp.clearPresses();
      if (inp.locked) inp.exitLock();
    }

    // ------------------------------------------------------------- the camera at a game
    /** A game asks for a shot: from (x, y, z) looking at (tx, ty, tz), fov; it eases there. */
    shot(x, y, z, tx, ty, tz, fov, snap) {
      const s = this.session;
      if (!s) return;
      const c = s.cam || (s.cam = { x, y, z, tx, ty, tz, fov: fov || 55, gx: x, gy: y, gz: z, gtx: tx, gty: ty, gtz: tz, gfov: fov || 55 });
      c.gx = x; c.gy = y; c.gz = z; c.gtx = tx; c.gty = ty; c.gtz = tz; c.gfov = fov || 55;
      if (snap) Object.assign(c, { x, y, z, tx, ty, tz, fov: c.gfov });
    }

    _shot(dt, cam) {
      const s = this.session;
      if (!s || !s.cam) return false;
      const c = s.cam;
      const k = 1 - Math.exp(-dt * 4);
      c.x += (c.gx - c.x) * k; c.y += (c.gy - c.y) * k; c.z += (c.gz - c.z) * k;
      c.tx += (c.gtx - c.tx) * k; c.ty += (c.gty - c.ty) * k; c.tz += (c.gtz - c.tz) * k;
      c.fov += (c.gfov - c.fov) * k;
      cam.position.set(c.x, c.y, c.z);
      cam.lookAt(c.tx, c.ty, c.tz);
      if (Math.abs(cam.fov - c.fov) > 0.05) {
        cam.fov = c.fov;
        cam.updateProjectionMatrix();
      }
      cam.updateMatrixWorld();
      return true;
    }

    // ------------------------------------------------------------- money and figures
    /** Take a stake off Jay (shown at once; the round's net goes in the money event when it settles). False: not enough. */
    stake(n) {
      const p = this.game.player;
      if (n <= 0 || p.money < n) return false;
      p.money -= n;
      this.ui.cash();
      return true;
    }

    /** Give a stake back untouched (a round that never happened: forced out, a push). */
    refund(n) {
      if (n <= 0) return;
      this.game.player.money += n;
      this.ui.cash();
    }

    /**
     * A round is over. kind 'slot' | 'bj' | 'rl'; stake: what went on; paid: what comes back (stake
     * included). o: { what (for "biggest win"), blackjack, jackpot, straight, theme }.
     */
    settle(kind, stake, paid, o) {
      o = o || {};
      const g = this.game;
      const st = this.stats;
      const gs = st.games[kind];
      gs.n++;
      gs.wagered += stake;
      gs.paid += paid;
      st.wagered += stake;
      st.paid += paid;
      const net = paid - stake;
      if (paid > 0) g.player.money += paid;
      this.ui.cash();
      if (net !== 0) VH.events.emit('money:changed', { delta: net, reason: 'casino' });
      if (net > st.biggest) {
        st.biggest = net;
        st.biggestWhat = o.what || kind;
      }
      if (o.blackjack) st.blackjacks++;
      if (o.jackpot) st.jackpots++;
      if (o.straight) st.straights++;
      const A = g.achievements;
      if (A) {
        A.unlock('casino_first');
        if (o.blackjack) A.unlock('casino_blackjack');
        if (o.straight) A.unlock('casino_straight');
        if (o.jackpot) A.unlock('casino_jackpot');
        if (net >= 50000) A.unlock('casino_highroller');
        if (st.paid - st.wagered >= 100000) A.unlock('casino_ahead');
      }
      // A little Rep for a big night (rate-limited by rep.js's own 'casino' limit if it has one; capped here).
      if (net >= 5000 && g.rep && g.rep.add) {
        const now = g.time || 0;
        if (!this._repAt || now - this._repAt > 240) {
          this._repAt = now;
          g.rep.add(net >= 50000 ? 60 : 20, 'casino');
        }
      }
      VH.events.emit('casino:round', { kind, stake, paid, net, big: net >= 10000 });
      if (o.jackpot) VH.events.emit('casino:jackpot', { theme: o.theme, paid });
      return net;
    }

    // ------------------------------------------------------------- bar, cage, host, lift
    _bar() {
      const g = this.game;
      if (this.session) return 0.5;
      this._menu('The Crow\'s Nest bar', 'What\'ll it be?', DRINKS.map(([id, name, price, hp, line]) => ({
        label: name.charAt(0).toUpperCase() + name.slice(1) + '  ' + money(price),
        on: () => {
          const p = g.player;
          if (p.money < price) {
            this.ui.message('Not enough cash for that.', 'lose');
            return;
          }
          p.money -= price;
          const before = p.health;
          p.heal(hp);
          this.stats.drinks++;
          VH.events.emit('money:changed', { delta: -price, reason: 'bar' });
          if (g.audio && g.audio.purchase) g.audio.purchase();
          this._closeMenu();
          g.hud.notify({ title: 'The Crow\'s Nest', text: line + (p.health > before ? '  +' + Math.round(p.health - before) + ' health' : ''), icon: '🍸' });
        },
      })));
      return 0.8;
    }

    _cage() {
      if (this.session) return 0.5;
      const st = this.stats;
      const net = st.paid - st.wagered;
      const rows = [
        ['Chips are cash', 'Bet with what\'s in your pocket; winnings go straight back in it.'],
        ['Wagered', money(st.wagered)],
        ['Paid out', money(st.paid)],
        ['Net', signed(net)],
        ['Biggest win', st.biggest > 0 ? money(st.biggest) + (st.biggestWhat ? ' (' + st.biggestWhat + ')' : '') : '—'],
        ['Slots', st.games.slot.n + ' spins · ' + signed(st.games.slot.paid - st.games.slot.wagered)],
        ['Blackjack', st.games.bj.n + ' hands · ' + st.blackjacks + ' blackjacks'],
        ['Roulette', st.games.rl.n + ' spins · ' + st.straights + ' straight-up wins'],
        ['House edge', 'Slots about 5% · blackjack about 0.5% played well · roulette 2.7%'],
      ];
      this._menu('The Cashier', 'Your figures at the Gilded Gull', [], rows);
      return 0.8;
    }

    _host() {
      const g = this.game;
      if (this.session) return 0.5;
      const rep = g.rep ? g.rep.level : 1;
      const cash = g.player.money;
      const say = (t) => g.dialogue && g.dialogue.play([['gg_host', t]], { mode: 'ambient' });
      if (rep >= 8 || cash >= 25000) {
        this.hlAccess = true;
        say(rep >= 8 ? 'Mr Mercer. Your reputation precedes you. The Gilded Room is yours.' : 'A man of means. Step right through, sir.');
      } else {
        say('Members only, I\'m afraid. Come back with twenty-five thousand, or a name people know.');
        g.hud.showToast('The Gilded Room: Street Rep 8, or $25,000 in your pocket');
      }
      return 2;
    }

    _liftMenu() {
      const g = this.game;
      const it = this.liftItem;
      if (!it.stop) return 0.5;
      if (!this.staffAccess && !this.liftPass) {
        // On the roof (jetpacked or glided in) the lift is still staff only, but the fire stairs by it go down.
        if (it.stop.id === 'roof') {
          this.ride('street');
          return 1.5;
        }
        g.hud.showToast('The staff lift wants a keycard.');
        return 1.5;
      }
      const here = it.stop;
      this._menu('Staff lift', 'Where to?', this.P.liftStops.filter((s) => s !== here).map((s) => ({ label: s.name, on: () => { this._closeMenu(); this.ride(s.id); } })));
      return 0.8;
    }

    /** Take the staff lift to a stop: a short fade, the doors, and Jay out on that level. */
    ride(id) {
      const g = this.game;
      // 'street': the roof's fire stairs, out at the foot of the front steps (where a save on the roof puts him).
      const s = id === 'street' ? { id, callX: this.P.street.x, callZ: this.P.street.z, y: KERB } : this.P.liftStops.find((q) => q.id === id);
      if (!s) return;
      if (g.audio && g.audio.click) g.audio.click();
      g.hud.setFade(1, 280);
      g.player.frozen = true;
      const tok = this._rideTok = (this._rideTok || 0) + 1;
      this._riding = true;
      setTimeout(() => {
        if (tok !== this._rideTok) return; // (a new game, a load, a death or an arrest came first)
        this._riding = false;
        const p = g.player;
        if (p.isDead || p.state === 'dead' || g._arresting) return;
        const yaw = s.id === 'roof' ? -PI / 2 : PI;
        p.teleport(s.callX, s.callZ, yaw, s.y);
        g.cameraRig.snapBehind(p);
        p.frozen = false;
        g.hud.setFade(0, 420);
        VH.events.emit('casino:lift', { to: id });
      }, 650);
    }

    /** A small list on the table-side screen (the bar, the cage, the lift): no seat, Jay stays on his feet. */
    _menu(title, sub, items, rows) {
      const g = this.game;
      if (this._menuOpen) this._closeMenu();
      this._menuOpen = true;
      this.ui.open(title, sub, 'cas-menu');
      if (rows) {
        const tb = el('div', 'cas-rows');
        for (const [k, v] of rows) {
          const r = el('div', 'cas-row');
          r.append(el('span', 'k', k), el('span', 'v', v));
          tb.appendChild(r);
        }
        this.ui.body.appendChild(tb);
      }
      const keys = ['Digit1', 'Digit2', 'Digit3', 'Digit4'];
      const btns = items.map((b, i) => ({ label: b.label, keyLabel: String(i + 1), key: keys[i], pad: [0, 2, 3][i], padLabel: ['A', 'X', 'Y'][i], on: b.on }));
      btns.push({ label: 'Done', keyLabel: 'Esc', key: 'Escape', padLabel: 'B', pad: 1, on: () => this._closeMenu() });
      this.ui.buttons(btns);
      const inp = g.input;
      inp.releaseAll();
      inp.clearPresses();
      inp.exitLock();
      inp.enabled = false;
      g.player.frozen = true;
      this.session = { kind: 'menu', spot: null, game: { stop: () => {} }, menu: true, t: 0 };
    }

    _closeMenu() {
      if (!this._menuOpen) return;
      this._menuOpen = false;
      const g = this.game;
      const s = this.session;
      if (s && s.menu) this.session = null;
      this.ui.close();
      g.player.frozen = false;
      const inp = g.input;
      inp.clearPresses();
      inp.releaseAll();
      inp.enabled = g.state === 'playing' || g.state === 'dialog';
      if (g.state === 'playing' && !inp.locked) inp.requestLock();
    }

    // ------------------------------------------------------------- people
    _spawnPeople() {
      const g = this.game;
      const P = this.P;
      if (this.people.length || !g.crowd) return;
      const FY = P.FY;
      let n = 0;
      const add = (x, z, y, brain, look, name, role) => {
        const a = g.crowd.spawn(x, z, { look: look || VH.Crowd.randomLook(), faction: 'civilian', role: role || 'casino', persistent: true, name, y });
        if (!a) return null;
        a.pos.y = y;
        a.brain = brain;
        a.casino = true;
        a.occluded = true; // (until the next update looks: _hidePeople)
        this.people.push(a);
        n++;
        return a;
      };
      // Dealers at every table.
      P.tables.forEach((t, i) => add(t.dealer.x, t.dealer.z, FY, new StandBrain(t.dealer.x, t.dealer.z, FY, t.dealer.yaw, { deal: true }), staffLook('dealer', i), 'Dealer', 'dealer'));
      // Two cashiers, the bartender, the host.
      for (const k of [1, 2]) {
        const w = P.cage.windows[k];
        add(w.clerk.x, w.clerk.z, FY, new StandBrain(w.clerk.x, w.clerk.z, FY, PI), staffLook('cashier', k), 'Cashier', 'cashier');
      }
      const bt = P.bar.tender;
      add(bt.x, bt.z, FY, new LoopBrain([{ x: bt.x, z: bt.z - 5 }, { x: bt.x, z: bt.z + 5 }], FY, 0.8), staffLook('bar', 0), 'Bartender', 'bartender');
      const H = P.hlDoor;
      this.host = add(H.x + 1.7, H.z1 + 1.4, FY, new StandBrain(H.x + 1.7, H.z1 + 1.4, FY, -PI / 2, { chat: true }), staffLook('host', 0), 'Host', 'host');
      // Guards: either side of the doors, by the cage, in the Gilded Room, and one walking the floor.
      const D = P.DOOR;
      this.guards = [];
      const guard = (x, z, yaw, brain) => {
        const a = add(x, z, FY, brain || new StandBrain(x, z, FY, yaw), staffLook('guard', this.guards.length), 'Security', 'guard');
        if (a) {
          a.weapon = 'pistol';
          a.faction = 'security';
          a.maxHealth = a.health = 120;
          this.guards.push(a);
        }
      };
      guard(D.x0 - 1.4, D.z + 1.6, 0);
      guard(D.x1 + 1.4, D.z + 1.6, 0);
      guard(P.staffDoor.x1 + 1.2, P.staffDoor.z - 1.0, PI);
      guard(P.HL.x0 + 3, P.HL.z0 + 1.2, PI / 2);
      guard(1046, -6, 0, new LoopBrain([{ x: 1027, z: -29 }, { x: 1027, z: -14 }, { x: 1046, z: -7 }, { x: 1064, z: -7 }, { x: 1064, z: -29 }, { x: 1046, z: -29.5 }], FY, 1.1));
      // Gamblers: a few at the slots, some at the tables, at the bar and on the sofas.
      const free = P.slots.filter((s) => !s.hl);
      const r = (i) => Math.abs(Math.sin(i * 12.9898 + (this._seed || 0)) * 43758.5453) % 1;
      this._seed = (this._seed || 0) + 1;
      const picks = new Set();
      for (let i = 0; picks.size < 11 && i < 60; i++) picks.add(Math.floor(r(i) * free.length));
      for (const k of picks) {
        const s = free[k];
        if (s.taken === 'jay') continue;
        s.taken = 'npc';
        const a = add(s.seat.x, s.seat.z, FY - 0.15, new SitBrain(s.seat.x, s.seat.z, FY - 0.15, s.seat.yaw));
        if (a) a.seatOf = s;
      }
      P.tables.forEach((t, ti) => {
        const others = t.others || [];
        const many = t.hl ? 1 : t.kind === 'bj' ? 2 : 1;
        for (let k = 0; k < many && k < others.length; k++) {
          const o = others[(ti + k * 2) % others.length];
          add(o.x, o.z, FY - 0.15, new SitBrain(o.x, o.z, FY - 0.15, o.yaw));
        }
      });
      for (const z of [-24.75, -19.75, -14.75]) add(P.bar.x + 0.15, z, FY - 0.15, new SitBrain(P.bar.x + 0.15, z, FY - 0.15, PI / 2));
      add(1066, -29.5 + 0.2, FY - 0.2, new SitBrain(1066, -29.3, FY - 0.2, 0));
      add(1066.6, -18.3, FY - 0.2, new SitBrain(1066.6, -18.3, FY - 0.2, PI));
      add(1072.6, -26.5 - 1.45, FY - 0.2, new SitBrain(1072.6, -27.95, FY - 0.2, PI)); // at the piano
      // A couple strolling the floor, and someone watching the roulette.
      add(1040, -28, FY, new LoopBrain([{ x: 1040, z: -28 }, { x: 1028, z: -18 }, { x: 1040, z: -6.5 }, { x: 1050, z: -18 }], FY, 1.0));
      add(1058, -6.5, FY, new LoopBrain([{ x: 1058, z: -6.5 }, { x: 1072, z: -6.5 }, { x: 1074, z: -22 }, { x: 1052, z: -29.5 }], FY, 0.9));
      const rl = P.tables.find((t) => t.id === 'rl1');
      if (rl) add(rl.x + 0.4, rl.z + 2.1, FY, new StandBrain(rl.x + 0.4, rl.z + 2.1, FY, PI, { chat: true }));
      return n;
    }

    /**
     * The floor's people behind solid walls and doors aren't drawn (nor their shadows): all of them with the
     * camera in the hall, from outside only those seen through the open front doors (a.occluded, crowd.js).
     * They still stand, walk, block and take bullets as usual.
     */
    _hidePeople(camInHall, cam) {
      const list = this.people;
      if (!list.length) return;
      const P = this.P, D = P.DOOR, IN = P.IN;
      const through = !camInHall && this.doorOpen > 0.02 && cam.z < D.z;
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        // (Anyone who has run out onto the terrace or the street is drawn as usual.)
        let occ = !camInHall && a.pos.x > IN.x0 && a.pos.x < IN.x1 && a.pos.z > IN.z0 && a.pos.z < IN.z1;
        if (occ && through) {
          // Where the line from the camera to their middle crosses the doorway's plane.
          const t = (D.z - cam.z) / (a.pos.z - cam.z);
          const x = cam.x + (a.pos.x - cam.x) * t;
          const y = cam.y + (a.pos.y + 0.9 - cam.y) * t;
          occ = !(x > D.x0 - 0.8 && x < D.x1 + 0.8 && y > P.FY - 1 && y < P.FY + D.h + 1);
        }
        a.occluded = occ;
      }
    }

    _clearPeople() {
      const c = this.game.crowd;
      for (const a of this.people) if (!a.removed && c) c.remove(a);
      this.people.length = 0;
      this.guards = [];
      this.host = null;
      for (const s of this.P.slots) if (s.taken === 'npc') s.taken = null;
    }

    // ------------------------------------------------------------- the alarm
    _bind() {
      VH.events.on('gunshot', (e) => {
        if (!e.byPlayer || !this.ok || this.mpInert) return;
        if (this._inBuilding(e.x, e.z) && this.where !== 'out') this.raiseAlarm('shots');
      });
      VH.events.on('player:died', () => { this._cancelRide(); this.leave('died'); });
      // Pause → "Stuck? Back to the street" while seated: up from the table where he now is (not back to the stool).
      VH.events.on('player:unstuck', () => { this._cancelRide(); this.leave('unstuck'); });
      VH.events.on('player:arrested', () => { this._cancelRide(); this.leave('arrest'); });
    }

    /** A lift ride under way (its fade) is called off: the hospital, the station or the street takes Jay instead. */
    _cancelRide() {
      if (!this._riding) return;
      this._riding = false;
      this._rideTok++;
      if (!this.session) this.game.player.frozen = false;
    }

    _inBuilding(x, z) {
      const B = this.P.B;
      return x > B.x0 && x < B.x1 && z > B.z0 && z < B.z1;
    }

    /** Guards draw, patrons run, the tables shut, the police are called. */
    raiseAlarm(why) {
      const g = this.game;
      if (this.mpInert) return;
      const first = this.alarm <= 0;
      this.alarm = 90;
      if (this.session && !this.session.menu) this.leave('alarm');
      else if (this._menuOpen) this._closeMenu();
      if (!first) return;
      for (const a of this.guards || []) {
        if (a.dead || a.removed) continue;
        a.brain = new VH.CombatBrain(g.combat, { weapon: 'pistol', alert: true, hostile: true, accuracy: 0.32, aggression: 0.45 });
      }
      for (const a of this.people) {
        if (a.dead || a.removed || (this.guards || []).includes(a)) continue;
        a.brain = null;
        a.anim.pose = null;
        if (g.crowd._flee) g.crowd._flee(a, g.player.pos.x, g.player.pos.z, 8 + Math.random() * 6);
      }
      for (const s of this.P.slots) if (s.taken === 'npc') s.taken = null;
      if (g.police && !(g.casinoHeist && g.casinoHeist.ownsAlarm && g.casinoHeist.ownsAlarm())) {
        g.police.setLevel(Math.max(g.police.level, why === 'shots' ? 3 : 2), 'casino');
        g.police._sawPlayer();
      }
      if (g.dialogue) g.dialogue.play([['gg_guard', why === 'shots' ? 'Shots fired! Everybody down! Lock the cage!' : 'Drop it! Security, code red on the floor!']], { mode: 'ambient' });
      VH.events.emit('casino:alarm', { why });
    }

    /** A gun drawn on the floor: one warning, then the alarm. */
    _watchGuns(dt) {
      const g = this.game;
      const p = g.player;
      if (this.alarm > 0 || this.where !== 'floor' || this.session) {
        this._gunT = 0;
        return;
      }
      if (g.casinoHeist && g.casinoHeist.ownsAlarm && g.casinoHeist.ownsAlarm()) return; // the finale runs its own guards (a prep doesn't: a gun out while casing the place still gets the warning)
      const w = g.combat && g.combat.weapon;
      const armed = p.aiming && w && w.slot !== 'unarmed' && w.slot !== 'melee';
      if (!armed) {
        this._gunT = Math.max(0, this._gunT - dt);
        return;
      }
      this._gunT += dt;
      const now = g.time || 0;
      if (this._gunT > 0.3 && now - this._warned > 20) {
        this._warned = now;
        if (g.dialogue) g.dialogue.play([['gg_guard', 'Sir! Put that away. Now. Last warning.']], { mode: 'ambient' });
        g.hud.showToast('Put the gun away or security will draw');
      }
      if (this._gunT > 3.5) this.raiseAlarm('gun');
    }

    // ------------------------------------------------------------- the wheels
    /** Start a spin on a table's wheel that lands on `num` in about `secs` seconds. Returns the spin. */
    spinWheel(tableId, num, secs) {
      const w = this.wheels.find((q) => q.id === tableId);
      if (!w) return null;
      const T = secs || 7.5;
      const land = T - 1.6;
      const idx = WHEEL_ORDER.indexOf(num);
      const pocket = ((idx + 0.5) / WHEEL_ORDER.length) * PI * 2;
      const w0 = w.angle;
      const ww = 1.6; // the wheel's own turn rate (rad/s), easing off
      const wheelAt = (t) => w0 + ww * (t - (t * t) / (2 * T * 1.6));
      // The ball runs the other way round the rim, slowing; at `land` it must sit over the pocket.
      const b0 = Math.random() * PI * 2;
      const want = wheelAt(land) + pocket;
      const base = 16 * PI; // about eight laps
      let travel = b0 - want + base; // b(land) = b0 - travel
      travel += ((((b0 - travel - want) % (PI * 2)) + PI * 2) % (PI * 2));
      w.spin = { t: 0, T, land, wheelAt, b0, travel, pocket, num, done: false };
      w.ball.visible = true;
      return w.spin;
    }

    _stepWheels(dt) {
      for (const w of this.wheels) {
        const s = w.spin;
        let bx = 0, by = 0, bz = 0, show = false;
        if (s) {
          s.t += dt;
          const t = Math.min(s.t, s.T);
          w.angle = s.wheelAt(t);
          let ba, br, bh = 0.12;
          if (t < s.land) {
            const k = t / s.land;
            const ease = 1 - (1 - k) * (1 - k); // fast, then slowing
            ba = s.b0 - s.travel * ease;
            br = 0.4 - 0.05 * Math.max(0, (k - 0.75) / 0.25);
            bh = 0.095 + 0.02 * Math.max(0, 1 - k * 1.2);
            if (k > 0.8) bh += Math.abs(Math.sin(k * 60)) * 0.02 * (1 - k) * 5; // a rattle over the frets
          } else {
            ba = w.angle + s.pocket;
            br = 0.31;
            const since = t - s.land;
            bh = 0.075 + Math.abs(Math.sin(since * 14)) * 0.025 * Math.max(0, 1 - since * 1.5);
          }
          bx = Math.sin(ba) * br; bz = Math.cos(ba) * br; by = bh;
          show = true;
          if (s.t >= s.T && !s.done) s.done = true;
        } else {
          w.angle += dt * w.speed;
        }
        w.head.rotation.y = w.angle;
        w.head.updateMatrix();
        if (show) {
          w.ball.position.set(w.table.wheel.x + bx, this.P.FY + 0.91 + by, w.table.wheel.z + bz);
          w.ball.updateMatrix();
        }
        w.ball.visible = show && !!this._hallOn;
      }
    }

    /** After a spin has been read: the ball stays in its pocket until the next one; the wheel slows to idle. */
    endSpin(tableId) {
      const w = this.wheels.find((q) => q.id === tableId);
      if (!w || !w.spin) return;
      w.spin = null;
      w.speed = 0.5;
    }

    // ------------------------------------------------------------- per frame
    update(dt) {
      if (!this.ok) return;
      const g = this.game;
      const p = g.player;
      const P = this.P;
      const mp = this._mpActive();
      if (mp !== this.mpInert) {
        this.mpInert = mp;
        if (mp) {
          this.leave('mp');
          if (this._menuOpen) this._closeMenu();
          this._clearPeople();
          this._resetParts();
        }
      }
      // Where Jay is.
      const px = p.pos.x, pz = p.pos.z, py = p.pos.y;
      const IN = P.IN;
      const inRect = px > IN.x0 - 0.2 && px < IN.x1 + 0.2 && pz > IN.z0 - 0.2 && pz < IN.z1 + 0.2;
      const where = inRect && py > P.FY - 0.6 && py < P.CEIL ? 'floor' : inRect && py < P.SLAB ? 'vault' : py > P.ROOF - 0.5 && px > P.B.x0 && px < P.B.x1 && pz > P.B.z0 && pz < P.B.z1 ? 'roof' : 'out';
      if (where !== this.where) {
        if (where === 'floor' && this.where === 'out') {
          this.stats.visits++;
          this._firstBet();
          if (g.achievements) g.achievements.unlock('casino_visit');
        }
        this.where = where;
      }
      const d = Math.hypot(px - this.cx, pz - this.cz);
      // Awake by distance, or while Jay sits at a game or plays a heist screen in here (not for a menu: the
      // planning board in the lock-up is 220 m away and needs none of the floor).
      const s0 = this.session;
      const awake = d < (this.awake ? SLEEP : WAKE) || !!(s0 && !s0.menu);
      if (awake !== this.awake) {
        this.awake = awake;
        if (awake && !this.mpInert) this._spawnPeople();
        if (!awake) this._clearPeople();
      }
      // What to draw. The doors are solid: the floor from inside it, or from outside only through the front
      // doors once they open; the vault level from inside it, or through the dock's roller door once it's up.
      const cam = g.renderer.camera.position;
      const camIn = cam.x > IN.x0 - 0.5 && cam.x < IN.x1 + 0.5 && cam.z > IN.z0 - 0.5 && cam.z < IN.z1 + 0.5;
      const D = P.DOOR;
      const byDoor = this.doorOpen > 0 && cam.z < D.z + 0.5 && Math.hypot(cam.x - (D.x0 + D.x1) / 2, cam.z - D.z) < 45 && cam.y > P.FY - 6 && cam.y < P.CEIL + 4;
      const K = P.DOCK;
      const byDock = this.dockOpen > 0 && cam.x < K.x + 0.5 && Math.hypot(cam.x - K.x, cam.z - (K.z0 + K.z1) / 2) < 45 && cam.y < P.SLAB + 6;
      const hallOn = awake && ((camIn && cam.y >= P.SLAB && cam.y < P.CEIL) || where === 'floor' || byDoor);
      const vaultOn = awake && ((camIn && cam.y < P.SLAB) || where === 'vault' || byDock);
      if (hallOn !== this._hallOn || vaultOn !== this._vaultOn) {
        this._hallOn = hallOn;
        this._vaultOn = vaultOn;
        this._shown = hallOn && !(camIn && cam.y < P.SLAB) && where !== 'vault' ? 'floor' : vaultOn ? 'vault' : hallOn ? 'floor' : null;
        this.gg.hall.visible = hallOn;
        this.gg.vault.visible = vaultOn;
        for (const w of this.wheels) w.head.visible = hallOn;
        this.staffLeaf.visible = this.secLeaf.visible = hallOn;
        this.gate.visible = this.vaultPivot.visible = vaultOn;
      }
      this._hidePeople(camIn && cam.y >= P.SLAB - 0.5 && cam.y < P.CEIL + 0.5, cam);
      // The front doors and the dock door are outside too: drawn whenever the building is.
      const outsideNear = d < 320;
      this.doorL.visible = this.doorR.visible = outsideNear;
      this.dockDoor.visible = outsideNear;
      // Light inside: the same day and night (a touch brighter after dark for the colours outside the doors).
      const night = g.environment && g.environment.shared ? g.environment.shared.uWindowGlow.value : 0;
      this.gg.lift.value = 0.3 + 0.18 * night;
      if (this.liftPass && where === 'out' && !(this.heist && this.heist.busy())) this.liftPass = false; // (one ride down after the Sparrow went on the roof)
      if (this.heist && !this.mpInert) this.heist.update(dt);
      this._stepSession(dt); // (a menu far from here too: the planning board)
      if (!awake) return;
      if (this.alarm > 0) {
        this.alarm -= dt;
        if (this.alarm <= 0 && where === 'out') {
          // The floor calms down once Jay is gone: fresh people next time.
          this._clearPeople();
          if (d < WAKE) this._spawnPeople();
        } else if (this.alarm <= 0) this.alarm = 0.5; // (not while he's still inside)
      }
      this._moveParts(dt);
      this._stepWheels(dt);
      if ((this._promptT = (this._promptT || 0) - dt) <= 0) {
        this._promptT = 0.25;
        this._prompts();
      }
      this._watchGuns(dt);
    }

    /** The game (or menu) Jay is at: its screen's controller, its update, and him kept on the stool. */
    _stepSession(dt) {
      const g = this.game;
      const p = g.player;
      const s = this.session;
      if (s) {
        const paused = g.state !== 'playing' && g.state !== 'dialog';
        this.ui.hold(paused);
        if (!paused) {
          s.t += dt;
          this.ui.frame(dt);
          if (s.game && s.game.update) {
            try {
              s.game.update(dt);
            } catch (e) {
              console.error('[casino] game update failed', e);
              this.leave('error');
            }
          }
          // Keep Jay on the stool (nothing else moves him while frozen, but a load or a scene might).
          if (!s.menu && s.spot) {
            const seat = s.spot.seat;
            if (Math.hypot(p.pos.x - seat.x, p.pos.z - seat.z) > 0.5) this.leave('moved');
          }
        }
      }
    }

    /** Online: the casino is shut (no new server messages for any of it; the heist is story-only). */
    _mpActive() {
      const g = this.game;
      return !!(g.mp && g.mp.active);
    }

    // ------------------------------------------------------------- the rest of the system
    blips(out, onJob) {
      if (!this.ok || this.mpInert) return;
      out.push({ x: this.P.street.x, z: this.P.street.z + 8, type: 'casino', label: 'The Gilded Gull casino' });
      const h = this.heist;
      if (h && h.job) {
        // The job's target and the people after Jay.
        const m = h.job.mark;
        if (m) out.push({ x: m.x, z: m.z, type: 'objective', label: '' });
        for (const a of h.job.spawned) if (!a.dead && !a.removed && a.heistHostile && a.state !== 'down') out.push({ x: a.pos.x, z: a.pos.z, type: 'enemy' });
      }
      if (h && h.state.unlocked && !h.busy() && !onJob) {
        const L = this.P.LOCKUP;
        out.push({ x: L.x0 - 3, z: (L.door0 + L.door1) / 2, type: 'heist', label: h.state.cooldown > 0 ? 'The Gilded Cage (lying low)' : 'The Gilded Cage: Dolores\'s lock-up' });
      }
    }

    /** The phone's Jobs app: the casino, and the heist once unlocked. */
    phoneItems() {
      if (!this.ok || this.mpInert) return null;
      const P = this.P;
      const st = this.stats;
      const out = [{
        id: 'casino', kind: 'casino', cat: 'cash', icon: 'casino', title: 'The Gilded Gull', tag: 'OPEN ALL NIGHT',
        how: 'Slots, blackjack and roulette on the first floor of the casino on the Neon Strand, the bar, and the Gilded Room for high rollers (Street Rep 8 or $25,000 in your pocket). Chips are cash.' + (st.wagered ? ' Your night so far: ' + signed(st.paid - st.wagered) + '.' : ''),
        pay: '$1 – $10,000 a bet', x: P.street.x, z: P.street.z, gps: 'The Gilded Gull',
      }];
      const h = this.heist;
      if (h && h.state.unlocked) {
        const s = h.state;
        const n = ['inside', 'wheels', 'eyes'].filter((k) => s.preps[k]).length;
        const L = P.LOCKUP;
        out.push({
          id: 'heist', kind: 'heist', cat: 'jobs', icon: 'heist', title: 'The Gilded Cage', pin: h.busy() ? 1 : 0,
          tag: h.busy() ? 'ON THE JOB' : s.cooldown > 0 ? 'LYING LOW ' + Math.ceil(s.cooldown / 60) + ' MIN' : n < 3 ? 'PREPS ' + n + '/3' : 'READY', tone: h.busy() ? 'live' : s.cooldown > 0 ? 'off' : 'hot',
          how: 'Dolores Finch\'s planning board in the lock-up on Lantana Avenue: three prep jobs, a crew to hire, the quiet way or the loud way into the Gilded Gull\'s vault.' + (s.best ? ' Best take so far: ' + money(s.best) + '.' : ''),
          pay: '$400K – $2M', x: L.x0 - 3, z: (L.door0 + L.door1) / 2, gps: 'Lantana Lock-Ups',
        });
      }
      return out;
    }

    stats() {
      if (!this.ok) return [];
      const st = this.stats;
      const net = st.paid - st.wagered;
      return [['Gilded Gull: net', signed(net)], ['Gilded Gull: biggest win', st.biggest > 0 ? money(st.biggest) : '—']];
    }

    serialize() {
      if (!this.ok) return undefined;
      return { v: SAVE_V, stats: JSON.parse(JSON.stringify(this.stats)), visited: this.visited, hl: this.hlAccess, heist: this.heist ? this.heist.serialize() : undefined };
    }

    load(d) {
      if (!this.ok) return;
      if (this.mpInert) return; // (Multiplayer: the profile's own; the casino is shut there)
      this.leave('load');
      if (this._menuOpen) this._closeMenu();
      this.stats = Casino.freshStats();
      this.visited = false;
      this.hlAccess = false;
      if (d && typeof d === 'object') {
        const s = d.stats;
        if (s && typeof s === 'object') {
          for (const k of ['visits', 'wagered', 'paid', 'biggest', 'blackjacks', 'jackpots', 'straights', 'drinks']) if (typeof s[k] === 'number' && isFinite(s[k])) this.stats[k] = s[k];
          if (typeof s.biggestWhat === 'string') this.stats.biggestWhat = s.biggestWhat.slice(0, 40);
          if (s.games) for (const k of ['slot', 'bj', 'rl']) if (s.games[k]) for (const f of ['n', 'wagered', 'paid']) if (typeof s.games[k][f] === 'number' && isFinite(s.games[k][f])) this.stats.games[k][f] = s.games[k][f];
        }
        this.visited = !!d.visited;
        this.hlAccess = !!d.hl;
      }
      if (this.heist) this.heist.load(d && typeof d === 'object' ? d.heist : undefined);
      // (A job ended by the load shuts the doors and drops every pass: the Gilded Room's membership is the save's.)
      this.hlAccess = !!(d && typeof d === 'object' && d.hl);
    }

    reset() {
      if (!this.ok) return;
      if (this.heist) this.heist.reset();
      this.leave('reset');
      if (this._menuOpen) this._closeMenu();
      this._clearPeople();
      this._resetParts();
      this.alarm = 0;
      this.awake = false;
      this._shown = undefined;
      this._hallOn = this._vaultOn = undefined;
      for (const w of this.wheels) w.spin = null;
      // A new game starts with fresh figures (a continued one loads its own after this).
      this.stats = Casino.freshStats();
      this.visited = false;
      this.hlAccess = false;
      if (this._riding) {
        this._riding = false;
        this._rideTok++;
        this.game.player.frozen = false;
      }
    }

    stop() {
      this.reset();
    }
  }

  Casino.WHEEL_ORDER = WHEEL_ORDER;
  Casino.RED = RED;
  Casino.Overlay = Overlay;
  VH.Casino = Casino;

  // Run as the 'gildedgull' district's System (casino-build.js registered the builder).
  const B = VH.Districts && VH.Districts.builders.find((b) => b.id === 'gildedgull');
  if (B) B.System = Casino;
})();
