/*
 * casino-heist.js — "The Gilded Cage": robbing the Gilded Gull (WILD, 3.3).
 *
 * Dolores Finch, the casino's old pit boss, texts Jay once he has been on
 * the floor and reached Street Rep 12 (UNLOCK_REP). Her planning board in
 * the lock-up on Lantana Avenue (casino-build.js LOCKUP) has:
 *
 *   three prep jobs   Inside Man (Brent's keycard and uniform: tail him from
 *                     the Moonwave and knock him out unseen), Wheels (the
 *                     getaway: a Peregrine from Villa Castellane's forecourt,
 *                     or the flying club's Sparrow put on the casino's roof),
 *                     Eyes on the Prize (photograph the floor's cameras and
 *                     the staff keypad without security catching you)
 *   the crew          a driver, a hacker and a gunman: three of each, cheap
 *                     and rough to dear and good (data/casino-lines.js CREW),
 *                     each taking a cut
 *   the approach      quiet (the uniform, the keycard, guards to slip past or
 *                     knock out, cameras, the hack in the security office, a
 *                     camera loop against the clock) or loud (a charge on the
 *                     dock door, waves of security, the drill on the vault
 *                     door, then the police at four stars)
 *
 * Then the finale, the escape (lose the police, bring the bags to the
 * lock-up) and the split. The take: what Jay carried out of the vault (each
 * grab a trolley of cash, a gold cart or a wall of deposit boxes), times the
 * approach (loud: dye packs cost a fifth), less Dolores's 10% and the crew's
 * cuts: $400,000 to $2,000,000. Replayable after a cooldown (COOLDOWN seconds
 * of play); the preps are done again for each go, the crew is remembered.
 *
 *   game.casinoHeist              this (made by casino.js's system)
 *     .busy()                     a job (prep or finale) is running
 *     .state                      the saved progress (see fresh())
 *     .board()                    open the planning board (E at the board)
 *   events: heist:prep { id }, heist:start { approach }, heist:alarm {},
 *           heist:done { take, approach, quiet }, heist:fail { why }
 *
 * A job is a little state machine (this.job: { id, stage, t, ... }) stepped
 * from casino.js's update. Dying, being arrested, a load, a new game or the
 * title screen ends it and puts everything back; a save made during a job
 * keeps the board as it was before the job started.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const PI = Math.PI;
  const KERB = 0.15;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const el = (tag, cls, text) => VH.util.el(tag, cls, text);
  const money = (n) => VH.util.formatMoney(n);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const D = () => VH.Data && VH.Data.casino;

  const UNLOCK_REP = 12;
  const COOLDOWN = 2400; //       seconds of play after a finished heist
  const DOLORES_CUT = 0.1;
  const BAG = 5; //               grabs Jay carries; the gunman adds 0 / 1 / 2
  const LOOP = [0, 120, 170, 230]; // the camera loop, by hacker skill (seconds)
  const HACK_WINDOW = [0, 0.1, 0.14, 0.19]; // the hack's target, a share of the bar
  const LOOT = [
    // In the vault (x 1072..1091, z -24..-6) and the counting room.
    { id: 'gold1', kind: 'gold', x: 1087, z: -12.6, value: 520000, label: 'the gold cart' },
    { id: 'gold2', kind: 'gold', x: 1087, z: -17.4, value: 520000, label: 'the gold cart' },
    { id: 'cash1', kind: 'cash', x: 1076.5, z: -12, value: 360000, label: 'a cash trolley' },
    { id: 'cash2', kind: 'cash', x: 1076.5, z: -18, value: 360000, label: 'a cash trolley' },
    { id: 'cash3', kind: 'cash', x: 1081, z: -12, value: 360000, label: 'a cash trolley' },
    { id: 'cash4', kind: 'cash', x: 1081, z: -18, value: 360000, label: 'a cash trolley' },
    { id: 'box1', kind: 'boxes', x: 1083, z: -22.5, value: 260000, label: 'the deposit boxes' },
    { id: 'box2', kind: 'boxes', x: 1083, z: -7.5, value: 260000, label: 'the deposit boxes' },
    { id: 'count1', kind: 'count', x: 1038, z: -17.5, value: 180000, label: 'the counting-room cart' },
    { id: 'count2', kind: 'count', x: 1058, z: -17.5, value: 180000, label: 'the counting-room cart' },
  ];
  // Vault-level guards on the quiet night: their walks (the casino's vault level, y KERB).
  const PATROLS = [
    [{ x: 1004, z: -26 }, { x: 1016, z: -26 }, { x: 1016, z: 4 }, { x: 1004, z: 4 }],
    [{ x: 1023, z: -0.4 }, { x: 1055, z: -0.4 }],
    [{ x: 1062.5, z: -24 }, { x: 1069.5, z: -24 }, { x: 1069.5, z: -4 }, { x: 1062.5, z: -4 }],
  ];
  const BRENT_ROUTE = [
    { x: 1214, z: -71 }, { x: 1236, z: -71 }, { x: 1236, z: -49.5 }, { x: 1248, z: -44 }, { x: 1262, z: -32 },
  ];
  const BRENT_CAR = { x: 1266, z: -29, yaw: PI / 2 };

  function fresh() {
    return {
      v: 1, unlocked: false, met: false,
      preps: { inside: false, wheels: false, eyes: false },
      getaway: null, crew: { driver: null, hacker: null, gunman: null }, approach: null,
      runs: 0, best: 0, total: 0, cooldown: 0, last: null,
    };
  }

  // ------------------------------------------------------------- the guards' brains
  /** Walks a beat and looks about; the heist reads where they look (vision cones). */
  class PatrolBrain {
    constructor(points, y, speed) {
      this.pts = points;
      this.y = y;
      this.i = 0;
      this.speed = speed || 1.05;
      this.wait = Math.random() * 2;
      this.look = 0;
      this.witness = true;
    }
    update(a, dt) {
      a.anim.pose = null;
      a.anim.aim = 0;
      if (this.pts.length === 1 || this.wait > 0) {
        this.wait -= dt;
        a.moveSpeed = 0;
        this.look += dt;
        if (this.face !== undefined) a.heading = VH.math.dampAngle(a.heading, this.face + Math.sin(this.look * 0.6) * 0.9, 2, dt);
        if (this.pts.length === 1) {
          a.pos.x = this.pts[0].x;
          a.pos.z = this.pts[0].z;
        }
        return;
      }
      const p = this.pts[this.i];
      const dx = p.x - a.pos.x, dz = p.z - a.pos.z;
      if (Math.hypot(dx, dz) < 0.5 || a.blocked > 2) {
        this.i = (this.i + 1) % this.pts.length;
        this.wait = 1.5 + Math.random() * 2.5;
        this.face = a.heading;
        a.blocked = 0;
        return;
      }
      a.heading = VH.math.dampAngle(a.heading, Math.atan2(dx, dz), 5, dt);
      a.moveSpeed = this.speed;
      if (Math.abs(a.pos.y - this.y) > 0.6) a.pos.y = this.y;
    }
  }

  /** Brent walking to his car, glancing back now and then, then fumbling for his keys. */
  class BrentBrain {
    constructor(route) {
      this.route = route;
      this.i = 0;
      this.glance = 0;
      this.next = 4 + Math.random() * 3;
      this.atCar = 0;
      this.witness = true;
      this.wait = true; // outside the Moonwave on his phone until Jay turns up
    }
    update(a, dt) {
      a.anim.pose = null;
      if (this.fled) {
        a.moveSpeed = 5.5;
        a.anim.sprint = true;
        return;
      }
      if (this.wait) {
        a.moveSpeed = 0;
        a.anim.phone = 1;
        return;
      }
      a.anim.phone = 0;
      if (this.i >= this.route.length) {
        // At the car: patting his pockets.
        a.moveSpeed = 0;
        this.atCar += dt;
        a.heading = VH.math.dampAngle(a.heading, PI / 2 + Math.sin(this.atCar * 0.8) * 0.6, 2, dt);
        a.anim.phone = Math.sin(this.atCar * 0.5) > 0.3 ? 1 : 0;
        return;
      }
      this.next -= dt;
      if (this.glance > 0) {
        this.glance -= dt;
        a.moveSpeed = 0;
        a.heading = VH.math.dampAngle(a.heading, this.backYaw, 6, dt);
        return;
      }
      if (this.next <= 0) {
        this.next = 5 + Math.random() * 4;
        this.glance = 1.8;
        this.backYaw = a.heading + PI + (Math.random() - 0.5) * 0.6;
        return;
      }
      const p = this.route[this.i];
      const dx = p.x - a.pos.x, dz = p.z - a.pos.z;
      if (Math.hypot(dx, dz) < 0.6) {
        this.i++;
        return;
      }
      a.heading = VH.math.dampAngle(a.heading, Math.atan2(dx, dz), 5, dt);
      a.moveSpeed = 1.25; // a slightly unsteady stroll
    }
    get looking() {
      return this.glance > 0 || this.i >= this.route.length;
    }
  }

  // ------------------------------------------------------------- the heist
  class Heist {
    constructor(casino) {
      this.casino = casino;
      this.game = casino.game;
      this.game.casinoHeist = this;
      this.saveKey = 'casinoHeist';
      this.state = fresh();
      this.job = null;
      this._t = 0;
      const it = this.game.interaction;
      const L = casino.P.LOCKUP;
      it.register({ id: 'heist_board', kind: 'heistBoard', x: L.x1 - 0.8, y: KERB + 1.2, z: (L.z0 + L.z1) / 2, radius: 2.6, label: 'The planning board', enabled: false });
      this.boardItem = it.items[it.items.length - 1];
      it.register({ id: 'heist_act', kind: 'heistAct', x: 0, y: 1, z: 0, radius: 1.8, label: '', enabled: false });
      this.actItem = it.items[it.items.length - 1];
      it.on('heistBoard', () => {
        this.board();
        return 0.8;
      });
      it.on('heistAct', (item) => {
        if (item.act) item.act();
        return 0; // (one prompt object for every act: a cooldown would eat the next one; a press fires once)
      });
      VH.events.on('player:died', () => this.fail('You were killed.', 'died'));
      VH.events.on('player:arrested', () => this.fail('You were arrested.', 'arrest'));
      this._mark = { x: 0, y: 0, z: 0 };
      this._flash = el('div', 'heist-flash');
      document.body.appendChild(this._flash);
    }

    busy() {
      return !!this.job;
    }

    /** The casino's own alarm doesn't call the police while the heist runs its own heat. */
    ownsAlarm() {
      return !!(this.job && this.job.id === 'finale');
    }

    crewOf(role) {
      const id = this.state.crew[role];
      return (D().CREW[role] || []).find((c) => c.id === id) || null;
    }

    // ------------------------------------------------------------- per frame (from casino.update)
    update(dt) {
      const g = this.game;
      const st = this.state;
      if (st.cooldown > 0) st.cooldown = Math.max(0, st.cooldown - dt);
      // Dolores gets in touch.
      if (!st.unlocked && this.casino.visited && g.rep && g.rep.level >= UNLOCK_REP && !(g.missions && g.missions.run) && g.state === 'playing') {
        st.unlocked = true;
        if (g.dialogue) g.dialogue.text('gg_dolores', D().L.invite);
        VH.events.emit('heist:unlocked', {});
      }
      // The board's prompt: in the lock-up, unlocked, no job running.
      const L = this.casino.P.LOCKUP;
      const p = g.player.pos;
      const inLock = p.x > L.x0 && p.x < L.x1 && p.z > L.z0 && p.z < L.z1;
      this.boardItem.enabled = st.unlocked && !this.job && inLock && !this.casino.mpInert;
      if (this.job) this._step(dt);
      else if (this.actItem.enabled) this.actItem.enabled = false;
    }

    // ------------------------------------------------------------- the board
    board() {
      const g = this.game;
      const st = this.state;
      const C = this.casino;
      if (this.job || C.session) return;
      if (!st.met) {
        st.met = true;
        if (g.dialogue) g.dialogue.play(D().L.intro, { mode: 'ambient' });
      }
      C._menu('The Gilded Cage', st.cooldown > 0 ? 'Cooling off: ' + Math.ceil(st.cooldown / 60) + ' min' : 'Dolores Finch\'s planning board', []);
      this._renderBoard();
    }

    _renderBoard() {
      const C = this.casino;
      const st = this.state;
      const ui = C.ui;
      ui.body.innerHTML = '';
      ui.body.className = 'cas-body cas-board';
      const items = []; // [row][col] = { el, act }
      const row = (title) => {
        const r = el('div', 'hb-row');
        r.appendChild(el('div', 'hb-h', title));
        const cards = el('div', 'hb-cards');
        r.appendChild(cards);
        ui.body.appendChild(r);
        const list = [];
        items.push(list);
        return (label, sub, cls, act, extra) => {
          const c = el('button', 'hb-card ' + (cls || ''));
          c.type = 'button';
          c.append(el('b', '', label));
          if (sub) c.append(el('span', '', sub));
          if (extra) c.append(el('em', '', extra));
          c.addEventListener('click', (e) => {
            e.preventDefault();
            if (act) act();
          });
          cards.appendChild(c);
          list.push({ el: c, act });
        };
      };
      const cool = st.cooldown > 0;
      // Preps.
      const pr = row('Prep jobs');
      const prep = (id, label, sub) => pr(label, st.preps[id] ? 'Done' : sub, st.preps[id] ? 'done' : cool ? 'off' : '', st.preps[id] || cool ? null : () => this._startPrep(id));
      prep('inside', 'Inside Man', 'Brent\'s keycard and uniform');
      if (st.preps.wheels) pr('Wheels', 'Done: ' + (st.getaway === 'heli' ? 'the Sparrow on the roof' : 'the Peregrine'), 'done', null);
      else {
        pr('Wheels: a car', 'The Peregrine, Villa Castellane', cool ? 'off' : '', cool ? null : () => this._startPrep('wheels', 'car'));
        pr('Wheels: a helicopter', 'The Sparrow, onto the roof', cool ? 'off' : '', cool ? null : () => this._startPrep('wheels', 'heli'));
      }
      prep('eyes', 'Eyes on the Prize', 'Photograph the floor\'s security');
      // Crew.
      for (const role of ['driver', 'hacker', 'gunman']) {
        const r = row(role === 'driver' ? 'Driver' : role === 'hacker' ? 'Hacker' : 'Gunman');
        for (const c of D().CREW[role]) {
          const on = st.crew[role] === c.id;
          r(c.name, '★'.repeat(c.skill) + '☆'.repeat(3 - c.skill) + '  ·  ' + Math.round(c.cut * 100) + '% cut', on ? 'sel' : '', () => {
            st.crew[role] = c.id;
            const g = this.game;
            if (g.audio && g.audio.click) g.audio.click();
            this._renderBoard();
          }, c.blurb);
        }
      }
      // The approach.
      const ap = row('The way in');
      ap('Quiet', 'Uniform, keycard, the camera loop. Clean money.', st.approach === 'quiet' ? 'sel' : '', () => { st.approach = 'quiet'; this._renderBoard(); });
      ap('Loud', 'A charge, the drill, the police. Dye packs cost a fifth.', st.approach === 'loud' ? 'sel' : '', () => { st.approach = 'loud'; this._renderBoard(); });
      // Go.
      const ready = this._ready();
      const go = row('');
      const cuts = this._cuts();
      go(ready ? 'Start the heist' : 'Not ready yet', ready ? 'Crew ' + Math.round(cuts.crew * 100) + '% + Dolores 10%. Best night so far: ' + (st.best ? money(st.best) : '—') : this._missing(), ready ? 'go' : 'off', ready ? () => this._startFinale() : null);
      this._items = items;
      if (!this._focus || this._focus.r >= items.length) this._focus = { r: 0, c: 0 };
      this._focus.c = Math.min(this._focus.c, items[this._focus.r].length - 1);
      this._hilite();
      // The board reads arrows and Enter itself; Esc / B closes (casino.js's menu).
      const s = C.session;
      if (s && s.menu) {
        s.game = {
          stop: () => {},
          key: (code) => this._boardKey(code),
          pad: (i) => this._boardPad(i),
        };
      }
      C.ui.message(cool ? D().L.boardCooldown : ready ? '' : '');
    }

    _hilite() {
      const f = this._focus;
      this._items.forEach((r, ri) => r.forEach((it, ci) => it.el.classList.toggle('focus', ri === f.r && ci === f.c)));
      // The board scrolls on a short screen (960x540, casino.css max-height): keep the focused card in sight.
      const box = this.casino.ui && this.casino.ui.body;
      const it = this._items[f.r] && this._items[f.r][f.c];
      if (box && it && box.scrollHeight > box.clientHeight) {
        const b = box.getBoundingClientRect();
        const r = it.el.getBoundingClientRect();
        if (r.bottom > b.bottom) box.scrollTop += r.bottom - b.bottom + 6;
        else if (r.top < b.top) box.scrollTop -= b.top - r.top + 6;
      }
    }

    _boardKey(code) {
      const f = this._focus;
      const I = this._items;
      if (code === 'ArrowDown' || code === 'ArrowUp') {
        f.r = clamp(f.r + (code === 'ArrowDown' ? 1 : -1), 0, I.length - 1);
        f.c = Math.min(f.c, I[f.r].length - 1);
        this._hilite();
        return true;
      }
      if (code === 'ArrowLeft' || code === 'ArrowRight') {
        f.c = clamp(f.c + (code === 'ArrowRight' ? 1 : -1), 0, I[f.r].length - 1);
        this._hilite();
        return true;
      }
      if (code === 'Enter' || code === 'Space' || code === 'KeyE') {
        const it = I[f.r][f.c];
        if (it && it.act) it.act();
        return true;
      }
      return false;
    }

    _boardPad(i) {
      const map = { 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight', 0: 'Enter' };
      return map[i] ? this._boardKey(map[i]) : false;
    }

    _ready() {
      const st = this.state;
      return st.cooldown <= 0 && st.preps.inside && st.preps.wheels && st.preps.eyes && st.crew.driver && st.crew.hacker && st.crew.gunman && st.approach;
    }

    _missing() {
      const st = this.state;
      const out = [];
      if (st.cooldown > 0) return 'Lie low for ' + Math.ceil(st.cooldown / 60) + ' more minutes.';
      const n = ['inside', 'wheels', 'eyes'].filter((k) => !st.preps[k]).length;
      if (n) out.push(n + ' prep job' + (n > 1 ? 's' : '') + ' to do');
      for (const r of ['driver', 'hacker', 'gunman']) if (!st.crew[r]) out.push('a ' + r);
      if (!st.approach) out.push('the way in');
      return 'Still needed: ' + out.join(', ') + '.';
    }

    _cuts() {
      let crew = 0;
      for (const r of ['driver', 'hacker', 'gunman']) {
        const c = this.crewOf(r);
        if (c) crew += c.cut;
      }
      return { crew, dolores: DOLORES_CUT };
    }

    // ------------------------------------------------------------- jobs: shared
    _canStart() {
      const g = this.game;
      if (this.job) return false;
      if (g.police && g.police.level > 0) {
        g.hud.showToast('Lose the police first.');
        return false;
      }
      if (g.missions && g.missions.run) return false;
      if (this.casino.mpInert) return false;
      if (VH.util.jayBusy(g, 'heist')) {
        g.hud.showToast('Not now: finish what you are doing first.'); // (a rampage, a course, a race, a shift...)
        return false;
      }
      return true;
    }

    _begin(id, title, sub) {
      const g = this.game;
      this.casino._closeMenu();
      this._pre = JSON.parse(JSON.stringify(this.state)); // what a save during the job keeps
      // ...and where Jay was, the hour, his guns and health (casino.fixSave writes these during the job, like a mission's rewind).
      const p = g.player, v = p.vehicle;
      this._preSave = {
        pos: { x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.heading },
        hours: g.environment.hours,
        heat: 0, // (no job starts with the police after him)
        weapons: g.combat.serialize(),
        health: p.health,
        armor: p.armor,
        vehicle: v && !v.wrecked && !v.removed && !v.burning && !v.flying ? { type: v.type, color: v.model.color, x: v.pos.x, y: v.pos.y, z: v.pos.z, yaw: v.yaw } : null,
      };
      this.job = { id, title, stage: '', t: 0, st: 0, spawned: [], cars: [], data: {} };
      this._prevFilter = g.interaction.filter;
      const prev = this._prevFilter;
      g.interaction.filter = (it) => it.kind !== 'mission' && it.kind !== 'casinoSeat' && it.kind !== 'challenge' && (!prev || prev(it));
      document.body.classList.add('on-mission');
      g.hud.missionTitle(title, sub || 'The Gilded Cage');
      if (g.audio && g.audio.missionStart) g.audio.missionStart();
      if (g.missions && g.missions.refreshMarkers) g.missions.refreshMarkers();
      return this.job;
    }

    _stage(name) {
      const j = this.job;
      j.stage = name;
      j.st = 0;
    }

    /** The objective line and its target: (text, x, z, y), or (text, null) for none, or (text, mark) as set. */
    _objective(text, x, z, y) {
      const g = this.game;
      g.hud.setObjectiveText(text);
      if (x === null || x === undefined || typeof x === 'object') this.job.mark = x || null;
      else this._target(x, z, y);
    }

    /** The job's target point, in one reused object (the stages set it every frame). */
    _target(x, z, y, moving) {
      const m = this._tgt || (this._tgt = { x: 0, z: 0, y: 0, moving: false });
      m.x = x; m.z = z; m.y = y; m.moving = !!moving;
      this.job.mark = m;
    }

    _say(lines) {
      const g = this.game;
      if (g.dialogue && lines && lines.length) g.dialogue.play(lines, { mode: 'ambient' });
    }

    _crewSay(role, moment) {
      const c = this.crewOf(role);
      const L = D().L.crew[c && c.id];
      if (c && L && L[moment]) this._say([[c.speaker, pick(L[moment])]]);
    }

    /** The marker and GPS line for the job's current target (like the odd jobs). */
    _guide(dt) {
      const g = this.game;
      const m = this.job.mark;
      if (!m) {
        g.hud.trackObjective(null);
        if (this._routed) {
          g.route = null;
          this._routed = false;
        }
        return;
      }
      this._mark.x = m.x;
      this._mark.y = m.y || 0.2;
      this._mark.z = m.z;
      g.hud.trackObjective(this._mark, g.renderer.camera);
      this._routeT = (this._routeT || 0) - dt;
      if (this._routeT <= 0 && VH.Minimap && VH.Minimap.route) {
        this._routeT = 1;
        const p = g.player.pos;
        g.route = Math.hypot(m.x - p.x, m.z - p.z) > 30 ? VH.Minimap.route(g.layout, p.x, p.z, m.x, m.z) : [];
        this._routed = true;
      }
    }

    /**
     * The finale's prompts' actions, made once (a stage sets its prompt every frame): each reads the job as it
     * stands when E is pressed.
     */
    _fn(name) {
      const k = '_act' + name;
      const fns = this._fns || (this._fns = {});
      return fns[k] || (fns[k] = () => {
        const j = this.job;
        if (j && j.id === 'finale') this[k](j, j.data);
      });
    }

    _actDock(j) {
      if (j.stage !== 'q_dock') return;
      const g = this.game;
      this._noAct();
      this.casino.dockTarget = 1;
      if (g.audio && g.audio.click) g.audio.click();
      this._stage('q_office');
    }

    _actHack(j) {
      if (j.stage === 'q_office' && !this._game) this._openHack(j);
    }

    _actGate(j) {
      if (j.stage !== 'q_vault') return;
      const C = this.casino;
      this._noAct();
      C.gateTarget = 1;
      C.vaultTarget = 1;
      this._say(D().L.vaultOpen);
      this._stage('loot');
    }

    _actCharge(j, d) {
      if (j.stage !== 'l_charge') return;
      const g = this.game;
      this._noAct();
      d.fuse = 4;
      this._stage('l_fuse');
      if (g.audio && g.audio.click) g.audio.click();
    }

    _actDrill(j) {
      if (j.stage === 'l_drill' && !this._game) this._openDrill(j);
    }

    _actKO(j, d) {
      const a = d.koTarget;
      if (!a || a.dead || a.removed || a.state === 'down' || d.ko.includes(a)) return;
      const g = this.game;
      const p = g.player;
      a.knock(Math.sin(p.heading) * 1.4, 1, Math.cos(p.heading) * 1.4, 0, 'player', 0);
      d.ko.push(a);
      if (g.audio && g.audio.meleeHit) g.audio.meleeHit('blunt');
    }

    /** Is any of these guards in a fight (a plain loop: called every frame)? */
    _anyFighting(list) {
      for (let i = 0; i < list.length; i++) if (list[i].brain && list[i].brain.state === 'fight') return true;
      return false;
    }

    /** E at the loot nearest Jay (the loot stage's prompt): a grab of a second or two, standing still. */
    _grab() {
      const j = this.job;
      const d = j && j.data;
      if (!d || !d.best || d.best.taken || d.grab) return;
      const p = this.game.player;
      d.grab = { l: d.best, t: 0, T: d.quiet ? 2.6 : 1.8 };
      p.frozen = true;
      p.vel.set(0, 0, 0);
    }

    /** A context prompt for the job ("Knock Brent out", "Grab the cash"): one at a time. */
    _act(x, y, z, r, label, fn) {
      const it = this.actItem;
      it.x = x; it.y = y + 1; it.z = z; it.radius = r;
      if (it.label !== label) {
        it.label = label;
        if (this.game.interaction.current === it) VH.events.emit('interaction:focus', { item: it });
      }
      it.act = fn;
      it.enabled = true;
    }

    _noAct() {
      this.actItem.enabled = false;
      this.actItem.act = null;
    }

    _spawn(x, z, y, opts, brain) {
      const g = this.game;
      const a = g.crowd.spawn(x, z, Object.assign({ persistent: true, y }, opts || {}));
      if (!a) return null;
      a.pos.y = y;
      if (brain) a.brain = brain;
      a.heist = true;
      this.job.spawned.push(a);
      return a;
    }

    _car(type, x, z, yaw, opts) {
      const v = this.game.vehicles.spawn(type, x, z, yaw, Object.assign({ role: 'mission', persistent: true }, opts || {}));
      v.missionOwned = true;
      this.job.cars.push(v);
      return v;
    }

    _atLockup(radius) {
      const L = this.casino.P.LOCKUP;
      const p = this.game.player;
      const pos = p.inVehicle ? p.vehicle.pos : p.pos;
      return Math.hypot(pos.x - (L.x0 - 4), pos.z - (L.door0 + L.door1) / 2) < (radius || 10);
    }

    /** Tidy up after any job: people, cars (unless kept), prompts, HUD, the uniform, the casino's state. */
    _cleanup(keepCars) {
      const g = this.game;
      const j = this.job;
      if (!j) return;
      for (const a of j.spawned) if (!a.removed) g.crowd.remove(a);
      if (!keepCars) for (const v of j.cars) if (!v.removed && v !== g.player.vehicle) g.vehicles.remove(v);
      for (const v of j.cars) v.missionOwned = false;
      this._noAct();
      this._uniform(false);
      this._lootMeshes(false);
      this._closeGame();
      // A grab (or the finale's opening fade) freezes Jay: a job that ends mid-grab (killed, arrested, reset)
      // must not leave him frozen at the hospital or the station. A casino menu he's in keeps its own freeze.
      if (j.data && j.data.grab) j.data.grab = null;
      if (!this.casino.session) g.player.frozen = false;
      g.hud.setObjectiveText('');
      g.hud.trackObjective(null);
      g.hud.setSuspicion(null);
      g.hud.setMissionTimer(null);
      if (this._routed) g.route = null;
      this._routed = false;
      g.interaction.filter = this._prevFilter || null;
      this._prevFilter = null;
      document.body.classList.remove('on-mission');
      const C = this.casino;
      C.staffAccess = false;
      C.liftPass = false;
      if (j.id === 'finale') {
        const member = C.hlAccess; // (the Gilded Room's membership isn't the night's to take: he might be standing in it)
        C._resetParts();
        C.hlAccess = member;
        C.alarm = 0;
        C._clearPeople();
        C.awake = false;
      }
      this.job = null;
      this._pre = null;
      this._preSave = null;
      if (g.missions && g.missions.refreshMarkers) g.missions.refreshMarkers();
    }

    fail(reason, why) {
      const j = this.job;
      if (!j) return;
      const g = this.game;
      const title = j.title;
      // A finale that fails leaves the preps and the crew as they were.
      this._cleanup(false);
      if (why !== 'reset' && why !== 'load') {
        g.hud.missionResult(false, title, reason || '');
        if (j.id === 'finale') this._say(D().L.failed);
      }
      VH.events.emit('heist:fail', { why: why || reason });
    }

    /** The pause menu's "Abandon job" (main.js): the board stays as it was before the job. */
    abandon() {
      if (this.job) this.fail('You dropped the job.', 'abandon');
    }

    /**
     * Has Jay walked (or driven) away from the job for good? Further from (x, z) than he was when this stage
     * began (at least 250 m) by another `slack` metres (default 300).
     */
    _walkedAway(j, x, z, slack) {
      const p = this.game.player;
      const q = p.inVehicle && p.vehicle ? p.vehicle.pos : p.pos;
      const d = Math.hypot(q.x - x, q.z - z);
      if (j.data.awayStage !== j.stage) {
        j.data.awayStage = j.stage;
        j.data.away0 = d;
      }
      return d > Math.max(j.data.away0, 250) + (slack || 300);
    }

    _passPrep(id, lines) {
      const g = this.game;
      const j = this.job;
      this.state.preps[id] = true;
      const title = j.title;
      this._cleanup(id === 'wheels' && this.state.getaway === 'car' ? false : false);
      g.hud.missionResult(true, title, 'Prep job done', this._ready() ? 'Everything\'s ready: back to the board.' : this._missing());
      if (lines) this._say(lines);
      if (g.rep && g.rep.add) g.rep.add(150, 'heist');
      VH.events.emit('heist:prep', { id });
      if (this.state.preps.inside && this.state.preps.wheels && this.state.preps.eyes && g.achievements) g.achievements.unlock('heist_preps');
    }

    _step(dt) {
      const j = this.job;
      const g = this.game;
      if (g.state !== 'playing' && g.state !== 'dialog') return;
      j.t += dt;
      j.st += dt;
      try {
        if (j.id === 'inside') this._stepInside(dt, j);
        else if (j.id === 'wheels') this._stepWheels(dt, j);
        else if (j.id === 'eyes') this._stepEyes(dt, j);
        else if (j.id === 'finale') this._stepFinale(dt, j);
      } catch (e) {
        console.error('[heist] step failed', e);
        this.fail('Something went wrong.', 'error');
        return;
      }
      if (this.job) this._guide(dt);
    }

    _startPrep(id, variant) {
      if (!this._canStart()) return;
      if (id === 'inside') {
        const j = this._begin('inside', 'Inside Man', 'The Gilded Cage · prep');
        this._say(D().L.insideStart);
        const r = BRENT_ROUTE[0];
        const a = this._spawn(r.x, r.z, KERB, { name: 'Brent', look: { skin: 0xf1c8a8, hair: 0x6e4a2c, top: 0x23262e, trim: 0x23262e, shirt: 0xe9e6de, bottom: 0x23262e, shoes: 0x101010, cap: false, longHair: false, height: 1.0, build: 1.1 }, faction: 'civilian', role: 'brent', health: 100 }, new BrentBrain(BRENT_ROUTE));
        a.heading = PI / 2;
        j.data.brent = a;
        j.data.susp = 0;
        j.data.car = this._car('halcyon', BRENT_CAR.x, BRENT_CAR.z, BRENT_CAR.yaw, { color: 0x1d2e52 });
        this._stage('go');
        this._objective('Go to the Moonwave on the Strand. Brent\'s outside, finishing a call.', r.x, r.z, KERB);
      } else if (id === 'wheels') {
        this.state.getaway = variant;
        const j = this._begin('wheels', variant === 'heli' ? 'Wheels: the Sparrow' : 'Wheels: the Peregrine', 'The Gilded Cage · prep');
        if (variant === 'heli') {
          this._say(D().L.wheelsHeli);
          // The flying club's Sparrow on its pad at Paloma Field (one of the club's own, or ours if it's gone).
          const pad = { x: 1394, z: 104 };
          let v = this.game.vehicles.list.find((q) => q.type === 'sparrow' && !q.wrecked && Math.hypot(q.pos.x - pad.x, q.pos.z - pad.z) < 20);
          if (!v) v = this._car('sparrow', pad.x, pad.z, PI / 2, { color: 0xf2f2ee });
          j.data.heli = v;
          this._stage('steal');
          this._objective('Steal the Sparrow from the helipad at Paloma Field.', pad.x, pad.z, KERB);
        } else {
          this._say(D().L.wheelsCar);
          const pl = this.game.places && this.game.places.get('paloma_estate');
          const fx = pl ? pl.x - 8 : 890, fz = pl ? pl.z : -446;
          const v = this._car('peregrine', fx - 10, fz + 9, PI / 2, { color: 0xd4a52a });
          j.data.car = v;
          j.data.guards = [];
          for (const [ox, oz, yaw] of [[-4, 6, 0], [6, 10, -PI / 2], [-14, 13, PI]]) {
            const gx = fx + ox, gz = fz + oz;
            const a = this.game.combat.spawnEnemy(gx, gz, { faction: 'gang', weapon: 'pistol', accuracy: 0.24, aggression: 0.35, health: 90, look: Object.assign({ skin: 0xc68c64, hair: 0x101010, cap: false, longHair: false, height: 1.0, build: 1.1 }, { top: 0x15161a, trim: 0x15161a, shirt: 0x15161a, bottom: 0x15161a, shoes: 0x101010 }), heading: yaw, name: 'Estate guard' });
            if (a) {
              a.brain.guard = { x: gx, z: gz, r: 6 };
              a.heist = true;
              j.spawned.push(a);
              j.data.guards.push(a);
            }
          }
          this._stage('steal');
          this._objective('Steal the Peregrine from the forecourt of Villa Castellane.', v.pos.x, v.pos.z, KERB);
        }
      } else if (id === 'eyes') {
        const j = this._begin('eyes', 'Eyes on the Prize', 'The Gilded Cage · prep');
        this._say(D().L.eyesStart);
        const P = this.casino.P;
        const cam = (cid) => P.cams.find((c) => c.id === cid);
        j.data.targets = [
          { id: 'cam_door', label: 'the camera over the doors', at: cam('cam_door') },
          { id: 'cam_slots', label: 'the camera over the slots', at: cam('cam_slots') },
          { id: 'cam_pit', label: 'the camera over the tables', at: cam('cam_pit') },
          { id: 'cam_bar', label: 'the camera over the bar', at: cam('cam_bar') },
          { id: 'keypad', label: 'the staff door\'s keypad', at: { x: P.staffDoor.x1 + 0.35, y: P.FY + 1.35, z: P.staffDoor.z - 0.2 } },
        ].map((t) => Object.assign(t, { done: false }));
        j.data.susp = 0;
        this._stage('go');
        this._objective('Go into the Gilded Gull.', P.street.x, P.street.z + 6, KERB);
      }
    }

    // ------------------------------------------------------------- prep 1: Inside Man
    _stepInside(dt, j) {
      const g = this.game;
      const p = g.player;
      const a = j.data.brent;
      const B = a && a.brain;
      if (!a || a.removed) return this.fail('Brent got away.', 'lost');
      const down = a.dead || a.state === 'down';
      if ((j.stage === 'go' || j.stage === 'take') && this._walkedAway(j, a.pos.x, a.pos.z)) return this.fail('You walked away from the job.', 'lost');
      if (j.stage === 'go') {
        // He sets off for his car once Jay's on the street (on foot or driving by).
        const d = Math.hypot(p.pos.x - a.pos.x, p.pos.z - a.pos.z);
        this._objective('Go to the Moonwave on the Strand. Brent\'s outside, finishing a call.', a.pos.x, a.pos.z, a.pos.y);
        if (down) {
          this._say(D().L.insideKO);
          this._stage('take');
        } else if (d < 40) {
          B.wait = false;
          B.next = 6 + Math.random() * 3;
          this._stage('tail');
        }
        return;
      }
      if (j.stage === 'tail') {
        this._target(a.pos.x, a.pos.z, a.pos.y, true);
        const dx = p.pos.x - a.pos.x, dz = p.pos.z - a.pos.z;
        const d = Math.hypot(dx, dz);
        if (down) {
          this._say(D().L.insideKO);
          this._stage('take');
          return;
        }
        if (d > 90) return this.fail('You lost Brent.', 'lost');
        // Seen? While he looks round (or at the car), within 16 m and in his eyes.
        const fx = Math.sin(a.heading), fz = Math.cos(a.heading);
        const toward = d > 0.01 ? (-dx * -fx + -dz * -fz) / d : 1; // (Jay relative to his facing)
        const inView = (dx * fx + dz * fz) / Math.max(0.01, d) > 0.35;
        let gain = 0;
        if (B.looking && inView && d < 16 && g.police.canSee(a.pos.x, a.pos.y + 1.6, a.pos.z)) gain = (d < 6 ? 0.9 : 0.45) * (p.sprinting ? 1.6 : 1) * (p.crouching ? 0.5 : 1);
        if (d < 2.6 && inView) gain = Math.max(gain, 0.6);
        void toward;
        j.data.susp = clamp(j.data.susp + (gain - (gain ? 0 : 0.08)) * dt, 0, 1);
        g.hud.setSuspicion(j.data.susp > 0.01 ? j.data.susp : null);
        if (gain && j.data.susp > 0.25 && !j.data.glanced) {
          j.data.glanced = true;
          this._say([['gg_brent', pick(D().L.insideGlance)]]);
        }
        if (j.data.susp >= 1) {
          B.fled = true;
          this._say(D().L.insideSpotted);
          if (g.crowd._flee) g.crowd._flee(a, p.pos.x, p.pos.z, 10);
          return this.fail('Brent saw you and ran.', 'spotted');
        }
        // Behind him and close: the takedown.
        const behind = d < 1.9 && !inView;
        if (behind && !B.looking) this._act(a.pos.x, a.pos.y, a.pos.z, 2.0, 'Knock Brent out', this._koFn || (this._koFn = () => {
          const jj = this.job, b = jj && jj.data.brent;
          if (!b || b.removed || b.dead || b.state === 'down') return;
          const pp = this.game.player;
          b.knock(Math.sin(pp.heading) * 1.5, 1, Math.cos(pp.heading) * 1.5, 0, 'player', 0);
          if (this.game.audio && this.game.audio.meleeHit) this.game.audio.meleeHit('blunt');
        }));
        else this._noAct();
        if (B.i >= BRENT_ROUTE.length && B.atCar > 22) return this.fail('Brent found his keys and drove home.', 'lost');
        if (j.st < 1) this._objective('Tail Brent. When he\'s alone and not looking, knock him out from behind.', j.mark);
      } else if (j.stage === 'take') {
        g.hud.setSuspicion(null);
        // Keep him down while Jay goes through his pockets.
        if (a.down && !a.dead && a.down.rest) a.down.t = Math.min(a.down.t, 1);
        this._objective('Take Brent\'s keycard and uniform.', a.pos.x, a.pos.z, a.pos.y);
        this._act(a.pos.x, a.pos.y, a.pos.z, 2.2, 'Take the keycard and uniform', this._takeFn || (this._takeFn = () => {
          if (!this.job || this.job.id !== 'inside' || this.job.stage !== 'take') return;
          this._noAct();
          this._say(D().L.insideGot);
          this._stage('home');
        }));
      } else if (j.stage === 'home') {
        if (a.down && !a.dead && a.down.rest) a.down.t = Math.min(a.down.t, 1);
        const L = this.casino.P.LOCKUP;
        this._objective(g.police.level > 0 ? 'Lose the police, then take them to the lock-up.' : 'Take the keycard and uniform to the lock-up.', L.x0 - 4, (L.door0 + L.door1) / 2, KERB);
        if (g.police.level === 0 && this._atLockup(9)) this._passPrep('inside', D().L.insideDone);
      }
    }

    // ------------------------------------------------------------- prep 2: Wheels
    _stepWheels(dt, j) {
      const g = this.game;
      const p = g.player;
      const L = this.casino.P.LOCKUP;
      if (this.state.getaway === 'heli') {
        const v = j.data.heli;
        if (!v || v.removed || v.wrecked) return this.fail('The Sparrow was wrecked.', 'wrecked');
        const P = this.casino.P;
        if (p.vehicle !== v && (j.stage === 'steal' || j.stage === 'fly') && this._walkedAway(j, v.pos.x, v.pos.z)) return this.fail('You left the Sparrow behind.', 'lost');
        if (j.stage === 'steal') {
          if (p.vehicle === v) {
            if (g.police.level < 1) {
              g.police.setLevel(1, 'heist');
              g.police._sawPlayer();
            }
            this._stage('fly');
          }
        } else if (j.stage === 'fly') {
          this._objective('Land the Sparrow on the Gilded Gull\'s roof helipad.', P.PAD.x, P.PAD.z, P.ROOF);
          if (p.vehicle !== v && !v.flying && Math.hypot(v.pos.x - P.PAD.x, v.pos.z - P.PAD.z) > 12) {
            this._target(v.pos.x, v.pos.z, v.pos.y);
            g.hud.setObjectiveText('Get back in the Sparrow.');
          }
          const onPad = Math.hypot(v.pos.x - P.PAD.x, v.pos.z - P.PAD.z) < 9 && Math.abs(v.pos.y - P.ROOF) < 2.5 && !v.flying && Math.abs(v.speed || 0) < 1.5;
          if (onPad) {
            this._stage('out');
            this.casino.liftPass = true;
          }
        } else if (j.stage === 'out') {
          this._objective('Get out. Leave it on the pad.', null);
          if (p.vehicle !== v) {
            const keep = j.cars.indexOf(v);
            if (keep >= 0) j.cars.splice(keep, 1); // ours or the club's: it stays on the roof
            this.state.heliOnRoof = true;
            this.casino.liftPass = true;
            this._passPrep('wheels', D().L.wheelsHeliDone);
            this.casino.liftPass = true; // (kept after the job: the lift takes him down once)
          }
        }
        return;
      }
      const v = j.data.car;
      if (!v || v.removed || v.wrecked) return this.fail('The Peregrine was wrecked.', 'wrecked');
      if (p.vehicle !== v && this._walkedAway(j, v.pos.x, v.pos.z)) return this.fail('You left the Peregrine behind.', 'lost');
      if (j.stage === 'steal') {
        if (!j.data.loud && this._anyFighting(j.data.guards)) {
          j.data.loud = true;
          if (g.police.level < 2) {
            g.police.setLevel(2, 'heist');
            g.police._sawPlayer();
          }
        }
        if (p.vehicle === v) this._stage('drive');
        else this._objective('Steal the Peregrine from the forecourt of Villa Castellane.', v.pos.x, v.pos.z, v.pos.y);
      } else if (j.stage === 'drive') {
        if (p.vehicle !== v) {
          this._objective('Get back in the Peregrine.', v.pos.x, v.pos.z, v.pos.y);
          return;
        }
        if (v.health < 350) g.hud.showToast && j.data.warned !== true && (j.data.warned = true, g.hud.showToast('Careful: Dolores wants it in one piece.'));
        if (g.police.level > 0) this._objective('Lose the police.', null);
        else this._objective('Bring the Peregrine to the lock-up on Lantana Avenue.', L.x0 - 6, (L.door0 + L.door1) / 2, KERB);
        if (g.police.level === 0 && this._atLockup(9) && Math.abs(v.speed || 0) < 2) {
          if (v.health < 250) return this.fail('The Peregrine is a wreck. Dolores won\'t touch it.', 'damaged');
          this._passPrep('wheels', D().L.wheelsCarDone);
        }
      }
    }

    // ------------------------------------------------------------- prep 3: Eyes on the Prize
    _stepEyes(dt, j) {
      const g = this.game;
      const C = this.casino;
      const P = C.P;
      const p = g.player;
      const T = j.data.targets;
      if ((j.stage === 'go' || j.stage === 'snap') && this._walkedAway(j, C.cx, C.cz)) return this.fail('You walked away from the job.', 'lost');
      if (j.stage === 'go') {
        if (C.where === 'floor') this._stage('snap');
        else this._objective('Go into the Gilded Gull.', P.street.x, P.street.z + 6, KERB);
        return;
      }
      if (j.stage === 'snap') {
        if (C.alarm > 0) return this.fail('Security is on to you.', 'alarm');
        // (Plain loops and strings made once: this runs every frame on the floor.)
        let nLeft = 0, best = null, bd = 7.5, near = null;
        for (let i = 0; i < T.length; i++) {
          const t = T[i];
          if (t.done) continue;
          nLeft++;
          if (!near) near = t;
          // The nearest target not yet taken: its prompt within 7 m of the spot under it.
          const d = Math.hypot(t.at.x - p.pos.x, t.at.z - p.pos.z);
          if (d < bd) { bd = d; best = t; }
        }
        if (!nLeft) {
          this._say(D().L.eyesDone);
          this._stage('home');
          g.hud.setSuspicion(null);
          return;
        }
        if (C.where !== 'floor' && j.st > 3) {
          g.hud.setObjectiveText('Back onto the floor: ' + nLeft + ' to go.');
          this._target(P.street.x, P.street.z + 6, KERB);
          this._noAct();
          return;
        }
        const aim = best || near;
        if (j.data.aim !== aim || j.data.aimN !== nLeft) {
          j.data.aim = aim;
          j.data.aimN = nLeft;
          j.data.aimText = 'Photograph ' + aim.label + ' (' + (T.length - nLeft) + '/' + T.length + '). Not while a guard\'s watching.';
        }
        this._objective(j.data.aimText, aim.at.x, aim.at.z, P.FY);
        if (best) {
          if (!best.prompt) best.prompt = 'Take a photo of ' + best.label;
          j.data.snapAt = best;
          this._act(best.at.x, P.FY, best.at.z, 7.5, best.prompt, this._snapFn || (this._snapFn = () => {
            const jj = this.job;
            if (jj && jj.id === 'eyes' && jj.data.snapAt && !jj.data.snapAt.done) this._snap(jj.data.snapAt, jj);
          }));
        } else this._noAct();
        j.data.susp = Math.max(0, j.data.susp - dt * 0.035);
        g.hud.setSuspicion(j.data.susp > 0.01 ? j.data.susp : null);
        return;
      }
      if (j.stage === 'home') {
        const L = P.LOCKUP;
        this._objective('Take the photos to Dolores at the lock-up.', L.x0 - 4, (L.door0 + L.door1) / 2, KERB);
        if (this._atLockup(9)) this._passPrep('eyes', D().L.eyesHome);
      }
    }

    /** A photo: the flash, the shutter, and whether a guard saw it. */
    _snap(t, j) {
      const g = this.game;
      const p = g.player;
      this._flash.classList.remove('on');
      void this._flash.offsetWidth;
      this._flash.classList.add('on');
      const A = g.audio;
      if (A && A.ready && A._hit) {
        A._hit({ freq: 2600, type: 'bandpass', q: 3, peak: 0.12, decay: 0.03 });
        A._hit({ t: A.ctx.currentTime + 0.06, freq: 1800, type: 'bandpass', q: 3, peak: 0.1, decay: 0.04 });
      }
      let seen = 0;
      for (const a of this.casino.guards || []) {
        if (a.dead || a.removed) continue;
        const dx = p.pos.x - a.pos.x, dz = p.pos.z - a.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > 9) continue;
        const dot = (dx * Math.sin(a.heading) + dz * Math.cos(a.heading)) / Math.max(0.01, d);
        if (dot > 0.25) seen = Math.max(seen, d < 5 ? 0.6 : 0.4);
      }
      j.data.susp = clamp(j.data.susp + (seen || 0.06), 0, 1);
      // A photo a guard saw doesn't count ("not while a guard's watching"): he's on to Jay, and it's another go unseen.
      if (seen) {
        this._say(D().L.eyesWarn);
        g.hud.showToast('A guard saw that: the shot\'s no good. Try again when nobody\'s looking.');
      } else {
        t.done = true;
        this._say([['jay', pick(D().L.eyesSnap)]]);
      }
      if (j.data.susp >= 1) {
        this._say(D().L.eyesOut);
        const P = this.casino.P;
        g.hud.setFade(1, 300);
        const ep = this._epoch;
        setTimeout(() => {
          if (ep !== this._epoch || g.player.isDead || g._arresting) return; // (a load, a new game, a death came first)
          g.player.teleport(P.street.x, P.street.z - 1, PI, KERB);
          g.cameraRig.snapBehind(g.player);
          g.hud.setFade(0, 600);
        }, 600);
        this.fail('Security threw you out.', 'spotted');
      }
    }

    // ------------------------------------------------------------- the finale
    _startFinale() {
      if (!this._ready() || !this._canStart()) return;
      const g = this.game;
      const st = this.state;
      const C = this.casino;
      const P = C.P;
      const quiet = st.approach === 'quiet';
      const j = this._begin('finale', 'The Gilded Cage', quiet ? 'The quiet way' : 'The loud way');
      const drv = this.crewOf('driver'), hck = this.crewOf('hacker'), gun = this.crewOf('gunman');
      j.data = {
        quiet, alarm: false, susp: 0, loop: 0, hacked: false, carried: [], bag: BAG + (gun.skill - 1), drill: 0,
        drv, hck, gun, ko: [], heatAt: 0, waves: 0, out: false,
      };
      VH.events.emit('heist:start', { approach: st.approach });
      // Half past two in the morning, at the dock on Paloma Way.
      g.hud.setFade(1, 300);
      g.player.frozen = true;
      setTimeout(() => {
        if (this.job !== j) return;
        const env = g.environment;
        env.setTime(2.5);
        g.world.setNightFactor(env.shared.uWindowGlow.value);
        const A = P.dockApron;
        g.player.teleport(A.x - 3, A.z + 6, PI / 2, KERB);
        g.cameraRig.snapBehind(g.player);
        g.player.frozen = false;
        g.hud.setFade(0, 800);
        // The getaway: the car on Paloma Way with the driver, or the Sparrow on the roof.
        if (st.getaway === 'heli') {
          const v = g.vehicles.list.find((q) => q.type === 'sparrow' && Math.hypot(q.pos.x - P.PAD.x, q.pos.z - P.PAD.z) < 12);
          j.data.getaway = v || this._car('sparrow', P.PAD.x, P.PAD.z, PI / 2, { color: 0xf2f2ee, y: P.ROOF + 0.2 });
        } else {
          j.data.getaway = this._car('peregrine', 984.5, -6, PI, { color: 0xd4a52a });
          if (drv.skill > 1) j.data.getaway.health = 1000;
          j.data.getaway.armour = drv.skill; // (read below: the getaway shrugs off a little per star)
        }
        C.staffAccess = quiet; // the keycard
        C._clearPeople();
        C.awake = false; // (the floor fills again on the next frame: the night crowd)
        this._spawnGuards(j);
        this._lootMeshes(true);
        if (quiet) {
          this._uniform(true);
          this._say(D().L.goQuiet);
          this._stage('q_dock');
        } else {
          // The gunman, a vest, and a rifle with a full belt.
          const a = this._spawn(A.x - 4.5, A.z + 7.5, KERB, { name: gun.short, look: { skin: 0x8a5638, hair: 0x101010, top: 0x2b2f35, trim: 0x2b2f35, shirt: 0x2b2f35, bottom: 0x1c1c1f, shoes: 0x101010, cap: gun.skill === 3, longHair: gun.id === 'carmen', height: 1.02, build: 1.12 }, faction: 'crew', role: 'crew', health: [0, 120, 180, 260][gun.skill], armor: 50 * gun.skill });
          if (a && VH.MissionBrains && VH.MissionBrains.CrewBrain) {
            const eng = { game: g, crewIndex: () => 0, isHostile: (b) => !!b.heistHostile || b.faction === 'police' };
            const br = new VH.MissionBrains.CrewBrain(eng, gun.skill === 1 ? 'pistol' : 'rifle');
            const fire = g.combat.npcFire.bind(g.combat);
            br._acc = [0, 0.3, 0.55, 0.75][gun.skill];
            a.brain = br;
            a.weapon = gun.skill === 1 ? 'pistol' : 'rifle';
            a.crewFire = fire;
            j.data.gunman = a;
          }
          g.player.armor = Math.max(g.player.armor, Math.min(g.player.maxArmor || 100, 100));
          if (g.combat && g.combat.giveWeapon) g.combat.giveWeapon('rifle', undefined, true);
          this._say(D().L.goLoud);
          this._crewSay('gunman', 'start');
          this._stage('l_charge');
        }
        this._crewSay('driver', 'start');
      }, 340);
      this._stage('fade');
    }

    /** The vault level's guards (and, quiet, the office guard upstairs). */
    _spawnGuards(j) {
      const g = this.game;
      const C = this.casino;
      const P = C.P;
      const look = (i) => ({ skin: [0xe0b08a, 0x8a5638, 0xc68c64, 0x6b3f28][i % 4], hair: [0x16110d, 0x4a3222, 0x8a8a8a][i % 3], top: 0x23262e, trim: 0x23262e, shirt: 0xe9e6de, bottom: 0x23262e, shoes: 0x101010, cap: false, longHair: false, height: 1.0, build: 1.05 + (i % 3) * 0.05 });
      j.data.guards = [];
      if (j.data.quiet) {
        PATROLS.forEach((pts, i) => {
          const a = this._spawn(pts[0].x, pts[0].z, KERB, { name: 'Security', look: look(i), faction: 'security', role: 'guard', health: 110 }, new PatrolBrain(pts, KERB));
          if (a) { a.weapon = 'pistol'; j.data.guards.push(a); }
        });
        // The checkpoint desk, and the office upstairs (sat at the monitors, his back to the door).
        const c = P.V.check;
        const a1 = this._spawn(c.x + 1.6, c.z - 1.0, KERB, { name: 'Security', look: look(5), faction: 'security', role: 'guard', health: 110 }, new PatrolBrain([{ x: c.x + 1.6, z: c.z - 1.0 }], KERB));
        if (a1) { a1.brain.face = -PI / 2; a1.weapon = 'pistol'; j.data.guards.push(a1); }
        const sd = P.secDesk;
        const a2 = this._spawn(sd.x, sd.z - 1.3, P.FY, { name: 'Security', look: look(6), faction: 'security', role: 'guard', health: 110 }, new PatrolBrain([{ x: sd.x, z: sd.z - 1.3 }], P.FY));
        if (a2) { a2.brain.face = 0; a2.weapon = 'pistol'; a2.office = true; j.data.guards.push(a2); j.data.office = a2; }
      } else {
        // Loud: they come at him. Four in the vault level to start with.
        for (const [x, z] of [[1012, -10], [1040, -0.2], [1066, -14], [1070, -0.2]]) this._enemy(x, z, KERB, j);
      }
    }

    _enemy(x, z, y, j, armor) {
      const g = this.game;
      const a = g.combat.spawnEnemy(x, z, { faction: 'security', weapon: Math.random() < 0.3 ? 'smg' : 'pistol', alert: true, accuracy: 0.26, aggression: 0.5, health: 100, armor: armor || 0, look: { skin: 0xc68c64, hair: 0x2a1d14, top: 0x23262e, trim: 0x23262e, shirt: 0xe9e6de, bottom: 0x23262e, shoes: 0x101010, cap: false, longHair: false, height: 1.0, build: 1.1 }, name: 'Security' });
      if (!a) return null;
      a.pos.y = y;
      a.heist = true;
      a.heistHostile = true;
      j.spawned.push(a);
      return a;
    }

    /** Quiet gone wrong (seen, the loop ran out, a fight): the guards draw and the floor is in uproar. */
    _alarm(why) {
      const j = this.job;
      if (!j || j.data.alarm) return;
      const g = this.game;
      j.data.alarm = true;
      if (!j.data.out) j.data.alarmInside = true;
      g.hud.setSuspicion(null);
      this._say(why === 'loop' ? D().L.loopGone : D().L.alarmQuiet);
      for (const a of j.data.guards || []) {
        if (a.dead || a.removed || a.state === 'down') continue;
        a.brain = new VH.CombatBrain(g.combat, { weapon: 'pistol', alert: true, hostile: true, accuracy: 0.28, aggression: 0.45 });
        a.heistHostile = true;
      }
      this.casino.raiseAlarm('heist');
      j.data.heatAt = j.t + 20 + (j.data.drv.skill - 1) * 10;
      VH.events.emit('heist:alarm', {});
    }

    _uniform(on) {
      const g = this.game;
      const m = g.player.model;
      if (on) {
        if (this._uni) return;
        const L = VH.Humanoid.JAY_LOOK;
        const swap = { [L.jacket]: 0x23262e, [L.jacketTrim]: 0x15161a, [L.shirt]: 0xe9e6de, [L.pants]: 0x23262e };
        this._uni = [];
        for (const mesh of m.meshes || []) {
          const mat = mesh.material;
          if (!mat || !mat.color) continue;
          for (const k of Object.keys(swap)) {
            const c = new THREE.Color(+k);
            if (Math.abs(c.r - mat.color.r) + Math.abs(c.g - mat.color.g) + Math.abs(c.b - mat.color.b) < 0.004) {
              const n = mat.clone();
              n.color.setHex(swap[k]);
              this._uni.push([mesh, mat]);
              mesh.material = n;
              break;
            }
          }
        }
      } else if (this._uni) {
        for (const [mesh, mat] of this._uni) {
          if (mesh.material !== mat && mesh.material.dispose) mesh.material.dispose();
          mesh.material = mat;
        }
        this._uni = null;
      }
    }

    /** The loot in the vault and the counting room: trolleys, gold carts, the box walls' open doors. */
    _lootMeshes(on) {
      const g = this.game;
      if (!on) {
        if (this._loot) {
          for (const l of this._loot) {
            g.scene.remove(l.mesh);
            for (const m of l.mesh.children) m.geometry.dispose();
          }
          this._loot = null;
        }
        if (this._lootCols) for (const c of this._lootCols) c.flags = 0;
        return;
      }
      if (this._loot) this._lootMeshes(false);
      const mat = this.casino.gg.hallMat;
      this._loot = LOOT.map((L) => {
        const fb = new VH.GeometryBuilder({}), gb = new VH.GeometryBuilder({});
        const y = KERB;
        const box = (b, x0, y0, z0, x1, y1, z1, hex) => b.box(L.x + x0, y + y0, L.z + z0, L.x + x1, y + y1, L.z + z1, VH.col(hex));
        if (L.kind === 'boxes') {
          box(fb, -1.0, 0, -0.25, 1.0, 0.85, 0.25, 0x6a6e72);
          for (let k = 0; k < 6; k++) box(gb, -0.9 + k * 0.32, 0.9, -0.2, -0.65 + k * 0.32, 1.2, 0.2, 0xd4a52a);
        } else {
          // A steel trolley (stays), its load (goes).
          box(fb, -0.55, 0.0, -0.35, 0.55, 0.08, 0.35, 0x8f969c);
          for (const [sx, sz] of [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]]) box(fb, sx - 0.03, 0.08, sz - 0.03, sx + 0.03, 0.9, sz + 0.03, 0x8f969c);
          box(fb, -0.55, 0.45, -0.35, 0.55, 0.5, 0.35, 0x8f969c);
          box(fb, -0.55, 0.88, -0.35, 0.55, 0.92, 0.35, 0x8f969c);
          const col = L.kind === 'gold' ? 0xffcc33 : 0x6abf6a;
          for (const ly of [0.5, 0.92]) for (let ix = 0; ix < 4; ix++) for (let iz = 0; iz < 3; iz++) box(gb, -0.5 + ix * 0.25, ly, -0.3 + iz * 0.2, -0.28 + ix * 0.25, ly + (L.kind === 'gold' ? 0.09 : 0.14), -0.12 + iz * 0.2, col);
        }
        const mesh = new THREE.Group();
        mesh.name = 'heist loot ' + L.id;
        const frame = new THREE.Mesh(fb.build(), mat);
        const goods = new THREE.Mesh(gb.build(), mat);
        mesh.add(frame, goods);
        g.scene.add(mesh);
        return { def: L, mesh, goods, taken: false };
      });
      // Solid while they stand there (made once, switched on for each night).
      const F = VH.COLLIDE;
      if (!this._lootCols) this._lootCols = LOOT.map((L) => (L.kind === 'boxes' ? g.physics.addBox(L.x - 1.0, 0, L.z - 0.25, L.x + 1.0, KERB + 1.2, L.z + 0.25, 'metal', 0) : g.physics.addBox(L.x - 0.55, 0, L.z - 0.35, L.x + 0.55, KERB + 1.0, L.z + 0.35, 'metal', 0)));
      for (const c of this._lootCols) c.flags = F.SOLID | F.SHOTS;
    }

    _stepFinale(dt, j) {
      const g = this.game;
      const C = this.casino;
      const P = C.P;
      const p = g.player;
      const d = j.data;
      if (j.stage === 'fade') return;
      // The loot shows with the vault level.
      if (this._loot) for (const l of this._loot) {
        l.mesh.visible = !!C._vaultOn;
        l.goods.visible = !l.taken;
      }
      // KO'd guards stay down.
      for (const a of d.ko) if (a.down && !a.dead && a.down.rest) a.down.t = Math.min(a.down.t, 1);
      // Police heat on its schedule once the alarm's up (the driver's skill buys time).
      // (Not once he's in the getaway: the exit set the chase going, and it has to be possible to lose it.)
      if ((d.alarm || !d.quiet) && d.heatAt && j.t > d.heatAt && !d.out) {
        const lvl = d.quiet ? 3 : j.t > d.heatAt + 90 ? 4 : 3;
        if (g.police.level < lvl) {
          g.police.setLevel(lvl, 'heist');
          g.police._sawPlayer();
        }
      }
      if (d.quiet && !d.alarm) this._watch(dt, j);
      // The camera loop.
      if (d.loop > 0) {
        d.loop -= dt;
        g.hud.setMissionTimer(d.loop);
        if (d.loop < 20 && !d.loopWarned) {
          d.loopWarned = true;
          this._say(D().L.loopLow);
        }
        if (d.loop <= 0) {
          g.hud.setMissionTimer(null);
          if (!d.out && C.where !== 'out' && C.where !== 'roof') this._alarm('loop');
        }
      }
      // Loud waves while the drill turns.
      if (!d.quiet && j.stage === 'l_drill' && d.waves < 2 && d.drill > (d.waves + 1) * 0.33) {
        d.waves++;
        for (let k = 0; k < 3; k++) this._enemy(1087 + k * 0.8, -0.5 + k * 0.9, KERB, j, 25 * d.waves);
      }
      switch (j.stage) {
        // --- quiet
        case 'q_dock': {
          const ax = P.DOCK.x - 1.2, az = (P.DOCK.z0 + P.DOCK.z1) / 2;
          this._objective('Badge in at the loading dock (the keycard opens it).', ax, az, KERB);
          this._act(ax, KERB, az, 2.4, 'Use Brent\'s keycard', this._fn('Dock'));
          break;
        }
        case 'q_office': {
          if (C.where === 'floor' || (p.pos.y > P.FY - 1 && C.where !== 'out')) {
            const o = d.office;
            const desk = P.secDesk;
            this._objective(o && !o.dead && o.state !== 'down' && !d.ko.includes(o) ? 'The security office: knock out the guard at the monitors, then hack the console.' : 'Hack the console in the security office.', desk.x, desk.z, P.FY);
            if (Math.hypot(p.pos.x - desk.x, p.pos.z - desk.z) < 2.2) {
              if (o && !o.dead && o.state !== 'down' && !d.ko.includes(o)) this._noAct();
              else this._act(desk.x, P.FY, desk.z, 2.2, 'Hack the cameras and the time lock', this._fn('Hack'));
            }
          } else {
            const s = P.liftStops[0];
            this._objective('Find the staff lift and go up to the security office.', s.callX, s.callZ, KERB);
          }
          break;
        }
        case 'q_vault': {
          if (C.where !== 'vault') {
            const s = P.liftStops[1];
            if (C.where === 'floor') this._objective('Back down to the vault level (the staff lift).', s.callX, s.callZ, P.FY);
            else this._objective('Back down to the vault level (the staff lift).', null);
            break;
          }
          const G = P.anteGate;
          if (C.gateTarget !== 1) {
            this._objective('Badge through the gate to the vault.', (G.x0 + G.x1) / 2, G.z + 1, KERB);
            this._act((G.x0 + G.x1) / 2, KERB, G.z + 0.9, 2.4, 'Use Brent\'s keycard', this._fn('Gate'));
          }
          break;
        }
        // --- loud
        case 'l_charge': {
          const ax = P.DOCK.x - 1.2, az = (P.DOCK.z0 + P.DOCK.z1) / 2;
          this._objective('Put a charge on the dock\'s roller door.', ax, az, KERB);
          this._act(ax, KERB, az, 2.4, 'Plant the charge', this._fn('Charge'));
          break;
        }
        case 'l_fuse': {
          d.fuse -= dt;
          this._objective('Stand back!', null);
          if (Math.floor(d.fuse * 2) !== Math.floor((d.fuse + dt) * 2) && g.audio && g.audio.ready && g.audio._tone) g.audio._tone({ freq: 1600, wave: 'square', peak: 0.06, decay: 0.06, lowpass: 3000 });
          if (d.fuse <= 0) {
            const x = P.DOCK.x - 0.2, z = (P.DOCK.z0 + P.DOCK.z1) / 2;
            g.vehicleFeedback.explosion(x, KERB + 1.8, z, 0.55, null, 0);
            g.combat.blastDamage(x, KERB + 1.5, z, 4.5, 120, 'player');
            C.dockTarget = 1;
            C.dockOpen = 1;
            this._say(D().L.breach);
            this.casino.raiseAlarm('heist');
            d.heatAt = j.t + 25 + (d.drv.skill - 1) * 12;
            this._stage('l_gate');
          }
          break;
        }
        case 'l_gate': {
          const G = P.anteGate;
          this._objective('Fight your way to the vault gate.', (G.x0 + G.x1) / 2, G.z + 1, KERB);
          if (Math.hypot(p.pos.x - (G.x0 + G.x1) / 2, p.pos.z - G.z) < 14) {
            d.gateT = (d.gateT || 0) + dt;
            if (!d.gateSaid) {
              d.gateSaid = true;
              this._say([[d.hck.speaker, 'Give me ' + [0, 12, 8, 5][d.hck.skill] + ' seconds on that gate...']]);
            }
            if (d.gateT > [0, 12, 8, 5][d.hck.skill]) {
              C.gateTarget = 1;
              this._crewSay('hacker', 'gate');
              this._stage('l_drill');
            }
          }
          break;
        }
        case 'l_drill': {
          const V = P.vaultDoor;
          if (d.drill >= 1) {
            C.vaultTarget = 1;
            this._say(D().L.drillDone);
            this._stage('loot');
            break;
          }
          this._objective('Drill the vault door (' + Math.round(d.drill * 100) + '%).', V.x - 1.4, V.z, KERB);
          if (!this._game) this._act(V.x - 1.3, KERB, V.z, 2.2, d.drill > 0 ? 'Back on the drill' : 'Set up the drill', this._fn('Drill'));
          else this._noAct();
          break;
        }
        // --- both
        case 'loot': {
          // (Plain loops: this runs every frame under fire.)
          const loot = this._loot;
          let nLeft = 0, countLeft = false, best = null, bd = 2.2, firstLeft = null, firstVault = null;
          for (let i = 0; i < loot.length; i++) {
            const l = loot[i];
            if (l.taken) continue;
            nLeft++;
            if (!firstLeft) firstLeft = l;
            if (l.def.kind === 'count') countLeft = true;
            else if (!firstVault) firstVault = l;
            if (l.def.kind !== 'count' && C.vaultOpen < 0.5) continue;
            const dd = Math.hypot(l.def.x - p.pos.x, l.def.z - p.pos.z);
            if (dd < bd) { bd = dd; best = l; }
          }
          const full = d.carried.length >= d.bag;
          if (full || !nLeft) {
            this._noAct();
            if (full) this._say(D().L.bagsFull);
            this._stage('exit');
            break;
          }
          if (C.vaultOpen < 0.5 && !countLeft) {
            this._objective('Wait for the vault door...', null);
            break;
          }
          const target = best || firstVault || firstLeft;
          if (d.bagText === undefined || d.bagN !== d.carried.length) {
            d.bagN = d.carried.length;
            d.bagText = 'Fill the bags: ' + d.carried.length + ' / ' + d.bag + ' (' + money(this._gross()) + ').';
          }
          this._objective(d.bagText, target.def.x, target.def.z, KERB);
          if (d.grab) {
            d.grab.t += dt;
            g.hud.popText && d.grab.t < dt * 1.5 && g.hud.popText('Grabbing...', 'good');
            if (d.grab.t >= d.grab.T) {
              const l = d.grab.l;
              l.taken = true;
              d.carried.push(l.def);
              d.grab = null;
              p.frozen = false;
              if (g.audio && g.audio.purchase) g.audio.purchase();
              g.hud.showToast('+' + money(Math.round(l.def.value * this._mult())) + '  ·  ' + l.def.label);
            }
            this._noAct();
          } else if (best) {
            d.best = best;
            if (best !== d.bestShown) {
              d.bestShown = best;
              d.bestLabel = 'Grab ' + best.def.label + '  (' + money(best.def.value) + ')';
            }
            this._act(best.def.x, KERB, best.def.z, 2.2, d.bestLabel, this._grabFn || (this._grabFn = () => this._grab()));
          } else this._noAct();
          break;
        }
        case 'exit': {
          const heli = this.state.getaway === 'heli';
          const v = d.getaway;
          if (!v || v.removed || v.wrecked) return this.fail('The getaway was wrecked.', 'wrecked');
          if (!d.exitSaid) {
            d.exitSaid = true;
            this._crewSay('driver', 'out');
          }
          if (p.vehicle === v) {
            d.out = true;
            if (d.quiet && !d.alarm) {
              // The theft's found as they pull away: a lighter chase.
              d.alarm = true;
              C.alarm = 30;
              g.police.setLevel(Math.max(g.police.level, 2), 'heist');
              g.police._sawPlayer();
              d.heatAt = 0;
            } else if (!d.quiet || d.alarm) {
              g.police.setLevel(Math.max(g.police.level, d.quiet ? 3 : 4), 'heist');
              g.police._sawPlayer();
            }
            this._say(D().L.escape);
            this._stage('escape');
            break;
          }
          if (heli) {
            const s = P.liftStops[2];
            if (C.where === 'roof' || C.where === 'out') this._objective(C.where === 'roof' ? 'Get in the Sparrow.' : 'Up to the roof: the staff lift, then the Sparrow.', v.pos.x, v.pos.z, v.pos.y);
            else this._objective('Up to the roof: the staff lift, then the Sparrow.', s.callX, s.callZ, C.where === 'floor' ? P.FY : KERB);
            C.staffAccess = true;
          } else this._objective('Out through the dock to the car.', v.pos.x, v.pos.z, v.pos.y);
          if (d.quiet && !d.alarm && C.where === 'out' && !d.toldOut) d.toldOut = true;
          break;
        }
        case 'escape': {
          g.hud.setMissionTimer(null);
          const L = P.LOCKUP;
          if (g.police.level > 0) this._objective('Lose the police.', null);
          else {
            this._objective('Take the bags to the lock-up on Lantana Avenue.', L.x0 - 6, (L.door0 + L.door1) / 2, KERB);
            const pos = p.inVehicle ? p.vehicle.pos : p.pos;
            const fast = p.inVehicle && Math.abs(p.vehicle.speed || 0) > 3;
            if (this._atLockup(p.inVehicle && p.vehicle.kind === 'heli' ? 30 : 10) && !fast && !(p.vehicle && p.vehicle.flying)) this._finish(j);
            void pos;
          }
          break;
        }
        default:
          break;
      }
      // The gunman says something now and then in a fight.
      if (!d.quiet && d.gunman && !d.gunman.dead && Math.random() < dt * 0.05 && j.stage !== 'escape') this._crewSay('gunman', 'fight');
      // Quiet: a guard down by Jay's hand counts as a knock-out (and a fight starts the alarm).
      if (d.quiet && !d.alarm) {
        for (const a of d.guards) {
          if (a.removed || d.ko.includes(a)) continue;
          if (a.state === 'down' || a.dead) {
            d.ko.push(a);
            if (a.dead) this._alarm('fight');
          } else if (g.time - a.hitTime < 0.3) this._alarm('fight');
        }
      }
    }

    /** Quiet: what the guards and the cameras see of Jay (the suspicion meter), and the knock-outs. */
    _watch(dt, j) {
      const g = this.game;
      const C = this.casino;
      const p = g.player;
      const d = j.data;
      let gain = 0;
      let koTarget = null;
      const armed = p.aiming && g.combat && g.combat.weapon && g.combat.weapon.slot !== 'unarmed' && g.combat.weapon.slot !== 'melee';
      for (const a of d.guards) {
        if (a.dead || a.removed || a.state === 'down') continue;
        const dx = p.pos.x - a.pos.x, dz = p.pos.z - a.pos.z, dy = p.pos.y - a.pos.y;
        const dist = Math.hypot(dx, dz);
        if (Math.abs(dy) > 2.5) continue;
        const dot = (dx * Math.sin(a.heading) + dz * Math.cos(a.heading)) / Math.max(0.01, dist);
        const inCone = dot > 0.5;
        // Behind him and close: a knock-out.
        if (dist < 1.8 && dot < -0.2 && !koTarget) koTarget = a;
        if (!inCone) continue;
        const range = armed ? 20 : p.sprinting || p.crouching ? 11 : 6;
        if (dist > range) continue;
        if (!g.police.canSee(a.pos.x, a.pos.y + 1.6, a.pos.z)) continue;
        // The uniform buys a lot: a walk past at a few metres just earns a look.
        gain = Math.max(gain, armed ? 1.4 : (dist < 3 ? 0.55 : 0.3) * (p.sprinting ? 1.6 : 1) * (p.crouching ? 1.4 : 1));
        if (gain > 0.3 && !a._quipped) {
          a._quipped = true;
          this._say([['gg_guard', pick(D().L.suspicious)]]);
        }
        // A colleague out cold in view: that's that.
        for (const k of d.ko) if (!k.removed && Math.hypot(k.pos.x - a.pos.x, k.pos.z - a.pos.z) < 8) gain = Math.max(gain, 0.9);
      }
      // The vault level's cameras, until the loop.
      if (d.loop <= 0 && !d.hacked && C.where === 'vault') {
        for (const cam of C.P.vaultCams) {
          const dist = Math.hypot(p.pos.x - cam.x, p.pos.z - cam.z);
          if (dist < 11) gain = Math.max(gain, 0.12);
        }
      }
      d.susp = clamp(d.susp + (gain ? gain * dt : -0.05 * dt), 0, 1);
      g.hud.setSuspicion(d.susp > 0.01 ? d.susp : null);
      if (d.susp >= 1) {
        this._alarm('seen');
        return;
      }
      if (koTarget && !d.grab && !this._game) {
        d.koTarget = koTarget;
        this._act(koTarget.pos.x, koTarget.pos.y, koTarget.pos.z, 2.0, 'Knock the guard out', this._fn('KO'));
      } else if (this.actItem.enabled && this.actItem.label === 'Knock the guard out') this._noAct();
    }

    /** What the loot's worth on this night: quiet and clean in full, quiet gone noisy 90%, loud 80% (dye packs). */
    _mult() {
      const d = this.job && this.job.data;
      return !d ? 1 : d.quiet && !d.alarmInside ? 1 : d.quiet ? 0.9 : 0.8;
    }

    _gross() {
      const d = this.job && this.job.data;
      if (!d) return 0;
      return Math.round(d.carried.reduce((s, l) => s + l.value, 0) * this._mult());
    }

    _finish(j) {
      const g = this.game;
      const st = this.state;
      const d = j.data;
      const gross = this._gross();
      const cuts = this._cuts();
      let take = Math.round(gross * (1 - cuts.crew - cuts.dolores));
      if (d.carried.length) take = clamp(take, 400000, 2000000);
      const crewPay = Math.round(gross * cuts.crew), dolores = Math.round(gross * cuts.dolores);
      st.runs++;
      st.total += take;
      st.best = Math.max(st.best, take);
      st.cooldown = COOLDOWN;
      st.preps = { inside: false, wheels: false, eyes: false };
      st.heliOnRoof = false;
      st.last = { take, gross, approach: d.quiet ? 'quiet' : 'loud', grabs: d.carried.length };
      const title = j.title;
      const quietWin = d.quiet && !d.alarmInside;
      this._cleanup(false);
      if (take > 0) g.giveMoney(take, 'heist');
      g.hud.missionResult(true, title, 'Your take: ' + money(take), 'From ' + money(gross) + ': the crew ' + money(crewPay) + ', Dolores ' + money(dolores));
      this._say(D().L.home);
      for (const r of ['driver', 'gunman']) this._crewSay(r, 'done');
      if (g.rep && g.rep.add) g.rep.add(d.quiet ? 600 : 500, 'heist');
      const A = g.achievements;
      if (A) {
        if (quietWin) A.unlock('heist_quiet');
        if (!d.quiet) A.unlock('heist_loud');
        if (take >= 1500000) A.unlock('heist_max');
      }
      if (g.rep && g.rep.banner) g.rep.banner({ kicker: 'The Gilded Cage', title: d.quiet ? 'The quiet way' : 'The loud way', big: money(take), sub: d.carried.length + ' grab' + (d.carried.length === 1 ? '' : 's') + ' · ' + money(gross) + ' before the cuts', tone: 'daily', sound: 'daily' });
      VH.events.emit('heist:done', { take, approach: d.quiet ? 'quiet' : 'loud', quiet: quietWin });
    }

    // ------------------------------------------------------------- the minigames (on the casino's table-side screen)
    _openGame(title, sub) {
      const C = this.casino;
      const g = this.game;
      C.ui.open(title, sub, 'cas-mini');
      const inp = g.input;
      inp.releaseAll();
      inp.clearPresses();
      inp.exitLock();
      inp.enabled = false;
      g.player.frozen = true;
      g.player.vel.set(0, 0, 0);
      this._game = { t: 0 };
      // A pseudo-session so the screen's keys reach us and main.js keeps the mouse free.
      C.session = { kind: 'heist', spot: null, menu: false, heist: true, t: 0, game: { stop: () => this._closeGame(), canLeave: () => true, key: (c) => this._gameKey(c), pad: (i) => this._gamePad(i), update: (dt) => this._gameStep(dt) } };
      return this._game;
    }

    _closeGame() {
      if (!this._game) return;
      const C = this.casino;
      const g = this.game;
      const G = this._game;
      this._game = null;
      // The drill's window listeners go with it (it reopens each time Jay steps back to it).
      if (G.up) window.removeEventListener('mouseup', G.up);
      if (this._keyUp) window.removeEventListener('keyup', this._keyUp, true);
      this._keyUp = null;
      if (C.session && C.session.heist) C.session = null;
      C.ui.close();
      g.player.frozen = false;
      const inp = g.input;
      inp.clearPresses();
      inp.releaseAll();
      inp.enabled = g.state === 'playing' || g.state === 'dialog';
      if (g.state === 'playing' && !inp.locked) inp.requestLock();
    }

    /** The security office hack: stop the sweep inside the window, four times (three misses and it locks you out). */
    _openHack(j) {
      const d = j.data;
      const G = this._openGame('Security console', d.hck.short + ' on the line · stop the sweep in the window · four locks');
      G.kind = 'hack';
      G.node = 0;
      G.miss = 0;
      G.x = 0;
      G.dir = 1;
      G.speed = 0.55;
      G.lock = 0;
      G.win = HACK_WINDOW[d.hck.skill];
      G.at = 0.2 + Math.random() * 0.6;
      const c = document.createElement('canvas');
      c.width = 640;
      c.height = 150;
      c.className = 'hack-canvas';
      this.casino.ui.body.appendChild(c);
      G.c = c.getContext('2d');
      c.addEventListener('mousedown', (e) => { e.preventDefault(); this._hackHit(); });
      this.casino.ui.buttons([
        { label: 'Lock it', keyLabel: 'Space', key: ['Space', 'Enter', 'KeyE'], padLabel: 'A', pad: [0, 7], on: () => this._hackHit(), hot: true },
        { label: 'Step away', keyLabel: 'Esc', key: [], padLabel: 'B', on: () => this.casino.escape() },
      ]);
      this.casino.ui.message('Press when the sweep is inside the bright window.');
      this._crewSay('hacker', 'hack');
    }

    _hackHit() {
      const G = this._game;
      if (!G || G.kind !== 'hack' || G.lock > 0) return;
      const j = this.job;
      const ok = Math.abs(G.x - G.at) < G.win / 2;
      const A = this.game.audio;
      if (ok) {
        G.node++;
        if (A && A.ready && A._tone) A._tone({ freq: 660 + G.node * 110, wave: 'square', peak: 0.06, decay: 0.12, lowpass: 3000 });
        if (G.node >= 4) {
          // Cameras looping and the time lock off.
          const d = j.data;
          d.hacked = true;
          d.loop = LOOP[d.hck.skill];
          this._closeGame();
          this._say(D().L.hackWin);
          this._stage('q_vault');
          return;
        }
        G.speed += 0.18;
        G.at = 0.12 + Math.random() * 0.76;
        this.casino.ui.message('Lock ' + G.node + ' of 4.', 'win');
      } else {
        G.miss++;
        if (A && A.ready && A._tone) A._tone({ freq: 180, wave: 'sawtooth', peak: 0.06, decay: 0.2, lowpass: 1200 });
        j.data.susp = clamp(j.data.susp + 0.12, 0, 0.95);
        if (G.miss >= 3) {
          G.lock = 8;
          G.miss = 0;
          G.node = 0;
          this._say(D().L.hackFail);
          this.casino.ui.message('Locked out. Resetting...', 'lose');
        } else this.casino.ui.message('Missed (' + G.miss + ' of 3).', 'lose');
      }
    }

    /** The drill: hold to push (Space, A, the mouse); keep the pressure in the green; too hot and it jams. */
    _openDrill(j) {
      const G = this._openGame('The vault drill', 'Hold to push · keep the needle in the green · too much and it jams');
      G.kind = 'drill';
      G.press = 0;
      G.jam = 0;
      G.hold = false;
      const c = document.createElement('canvas');
      c.width = 640;
      c.height = 150;
      c.className = 'hack-canvas';
      this.casino.ui.body.appendChild(c);
      G.c = c.getContext('2d');
      c.addEventListener('mousedown', (e) => { e.preventDefault(); G.mouse = true; });
      window.addEventListener('mouseup', (G.up = () => { G.mouse = false; }));
      G.keyHold = false;
      this._keyUp = (e) => { if (e.code === 'Space' || e.code === 'Enter') G.keyHold = false; };
      window.addEventListener('keyup', this._keyUp, true);
      this.casino.ui.buttons([
        { label: 'Hold to drill', keyLabel: 'Space', key: [], padLabel: 'A / RT', on: () => {}, hot: true },
        { label: 'Step away', keyLabel: 'Esc', key: [], padLabel: 'B', on: () => this.casino.escape() },
      ]);
      this.casino.ui.message('Steady...');
      this._say(D().L.drill);
      // Jay stands at the door with the drill; the gunman holds the corridor.
      const V = this.casino.P.vaultDoor;
      this.game.player.teleport(V.x - 1.25, V.z, PI / 2, KERB);
      this.game.player.frozen = true;
    }

    _gameKey(code) {
      const G = this._game;
      if (!G) return false;
      if (G.kind === 'drill' && (code === 'Space' || code === 'Enter')) {
        G.keyHold = true;
        return true;
      }
      return false;
    }

    _gamePad() {
      return false;
    }

    _gameStep(dt) {
      const G = this._game;
      if (!G) return;
      const j = this.job;
      if (!j) return this._closeGame();
      G.t += dt;
      const c = G.c;
      const W = 640, H = 150;
      c.fillStyle = '#04100f';
      c.fillRect(0, 0, W, H);
      if (G.kind === 'hack') {
        if (G.lock > 0) G.lock -= dt;
        else {
          G.x += G.dir * G.speed * dt;
          if (G.x > 1) { G.x = 1; G.dir = -1; }
          if (G.x < 0) { G.x = 0; G.dir = 1; }
        }
        // The bar, the window, the sweep, the locks.
        const bx = 40, bw = W - 80, by = 60, bh = 34;
        c.fillStyle = '#0b2a28';
        c.fillRect(bx, by, bw, bh);
        c.fillStyle = G.lock > 0 ? '#5a1a1a' : '#1fd8c0';
        c.globalAlpha = 0.85;
        c.fillRect(bx + (G.at - G.win / 2) * bw, by, G.win * bw, bh);
        c.globalAlpha = 1;
        c.fillStyle = '#ffffff';
        c.fillRect(bx + G.x * bw - 2, by - 8, 4, bh + 16);
        for (let k = 0; k < 4; k++) {
          c.fillStyle = k < G.node ? '#1fd8c0' : '#1a3836';
          c.beginPath();
          c.arc(W / 2 - 60 + k * 40, 28, 11, 0, PI * 2);
          c.fill();
        }
        c.fillStyle = '#9fe8de';
        c.font = '600 14px monospace';
        c.textAlign = 'left';
        c.fillText(G.lock > 0 ? 'LOCKED OUT ' + G.lock.toFixed(1) + 's' : 'NODE ' + (G.node + 1) + ' / 4', bx, H - 18);
        return;
      }
      if (G.kind === 'drill') {
        const pad = this.casino.ui._readPad();
        const hold = G.keyHold || G.mouse || !!pad[0] || !!pad[7];
        const d = j.data;
        if (G.jam > 0) {
          G.jam -= dt;
          G.press = Math.max(0, G.press - dt * 0.6);
        } else {
          G.press = clamp(G.press + (hold ? 0.5 : -0.65) * dt, 0, 1);
          const rate = G.press >= 0.55 && G.press <= 0.82 ? 1 : G.press >= 0.3 && G.press < 0.55 ? 0.45 : G.press > 0.82 ? 0.7 : 0;
          d.drill = Math.min(1, d.drill + (rate / 40) * dt);
          if (G.press > 0.94) {
            G.jam = 2.6;
            d.drill = Math.max(0, d.drill - 0.03);
            this.casino.ui.message(pick(D().L.drillJam), 'lose');
            const A = this.game.audio;
            if (A && A.ready && A._hit) A._hit({ freq: 600, freqEnd: 200, type: 'bandpass', q: 2, peak: 0.15, decay: 0.4 });
          }
          // The drill's whine.
          const A = this.game.audio;
          if (hold && A && A.ready && A._tone && Math.random() < dt * 12) A._tone({ freq: 220 + G.press * 420, wave: 'sawtooth', peak: 0.025, decay: 0.08, lowpass: 1800 });
        }
        // The gauge.
        const gx = 40, gw = W - 80, gy = 30, gh = 26;
        c.fillStyle = '#1a2a1a';
        c.fillRect(gx, gy, gw, gh);
        c.fillStyle = '#2a6a3a';
        c.fillRect(gx + 0.3 * gw, gy, 0.25 * gw, gh);
        c.fillStyle = '#3ad06a';
        c.fillRect(gx + 0.55 * gw, gy, 0.27 * gw, gh);
        c.fillStyle = '#b02a1a';
        c.fillRect(gx + 0.82 * gw, gy, 0.18 * gw, gh);
        c.fillStyle = G.jam > 0 ? '#ff5a3a' : '#ffffff';
        c.fillRect(gx + G.press * gw - 3, gy - 6, 6, gh + 12);
        // Progress.
        c.fillStyle = '#0b1e1c';
        c.fillRect(gx, 92, gw, 18);
        c.fillStyle = '#ffd66a';
        c.fillRect(gx, 92, gw * d.drill, 18);
        c.fillStyle = '#e8e0c8';
        c.font = '600 14px monospace';
        c.textAlign = 'left';
        c.fillText(G.jam > 0 ? 'JAMMED ' + G.jam.toFixed(1) + 's' : 'THROUGH THE DOOR: ' + Math.round(d.drill * 100) + '%', gx, 134);
        if (d.drill >= 1) {
          this._closeGame();
          return;
        }
        // Hurt badly while drilling: he steps away to fight.
        if (this.game.player.health < (this.game.player.maxHealth || 100) * 0.3) {
          this.casino.ui.message('You\'re hurt: deal with them first!', 'lose');
          this._closeGame();
        }
      }
    }

    // ------------------------------------------------------------- save / reset
    serialize() {
      // During a job, the board as it was when the job started.
      return JSON.parse(JSON.stringify(this._pre || this.state));
    }

    load(d) {
      this._epoch = (this._epoch || 0) + 1;
      if (this.job) this.fail('', 'load');
      this.state = fresh();
      if (d && typeof d === 'object') {
        const s = this.state;
        s.unlocked = !!d.unlocked;
        s.met = !!d.met;
        if (d.preps) for (const k of ['inside', 'wheels', 'eyes']) s.preps[k] = !!d.preps[k];
        s.getaway = d.getaway === 'heli' || d.getaway === 'car' ? d.getaway : null;
        const C = D() && D().CREW;
        if (d.crew && C) for (const r of ['driver', 'hacker', 'gunman']) if (C[r].some((c) => c.id === d.crew[r])) s.crew[r] = d.crew[r];
        s.approach = d.approach === 'quiet' || d.approach === 'loud' ? d.approach : null;
        for (const k of ['runs', 'best', 'total', 'cooldown']) if (typeof d[k] === 'number' && isFinite(d[k])) s[k] = Math.max(0, d[k]);
        s.heliOnRoof = false; // (a fresh world: the Sparrow is back at the field; the prep counts all the same)
        if (d.last && typeof d.last === 'object') s.last = { take: +d.last.take || 0, gross: +d.last.gross || 0, approach: d.last.approach === 'loud' ? 'loud' : 'quiet', grabs: +d.last.grabs || 0 };
      }
    }

    reset() {
      this._epoch = (this._epoch || 0) + 1;
      if (this.job) this.fail('', 'reset');
      this._closeGame();
      this.state = fresh(); // (a continued game loads its own after this)
      this._pre = null;
      this._preSave = null;
    }
  }

  VH.CasinoHeist = Heist;
  VH.CasinoHeist.LOOT = LOOT;
  VH.CasinoHeist.UNLOCK_REP = UNLOCK_REP;
})();
