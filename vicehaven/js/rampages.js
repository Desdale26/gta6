/*
 * rampages.js — rampages (WILD: STUNTS): twelve red skulls hidden round the
 * city. Walk (or drive) into one and a timed challenge starts on the spot,
 * against the city's muscle (Halberd Security's private army, the Saltmarsh
 * Salts) on their own turf, never against passers-by, and never against the
 * Lantern Kings (Teo's crew are Jay's friends all through the story):
 *
 *   kill    take out N gang members with the weapon handed over (it is a
 *           loan: endless ammo for the run, and afterwards Jay's own guns
 *           come back exactly as they were)
 *   splat   run N of them over (a car waits by the skull if Jay is on foot)
 *   cars    wreck N gang cars (they come looking for him)
 *
 * The gang arrives in waves on the roads round him; a card counts down
 * (music builds as the count goes). Finished: cash, Street Rep, the skull
 * gone for good; all twelve: a bonus and an achievement. Failed (time, death,
 * arrest, wandering off, a job starting): the skull comes back a minute later.
 * Offline only (online the skulls are not there).
 *
 * A world system (main.js WORLD_SYSTEMS), saveKey 'rampages': the skulls done
 * (old saves: none). Emits rampage:start { def }, rampage:done { def, time },
 * rampage:fail { def, why }. game.combat.loan holds Jay's guns as they were
 * while a run lends him one (combat.js saves that instead).
 *
 * Also here: the map icons for the stunt park and a skull (minimap.js and
 * mapview.js tables, before either draws).
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp } = VH.math;

  const GANGS = {
    halberd: { name: 'Halberd Security', short: 'Halberd', cars: ['ironclad', 'ironclad', 'sovereign'], paint: [0x3a3f45, 0x2a2e33, 0x3a3f45], weapons: ['pistol', 'smg', 'pistol', 'shotgun'] },
    salts: { name: 'Saltmarsh Salts', short: 'Salts', cars: ['beater', 'ironclad', 'tern'], paint: [0x1d2b4a, 0xc4561d, 0x2a2e33], weapons: ['pistol', 'shotgun', 'knife', 'pistol'] },
  };

  // [id, name, where (a place id or [x, z]), gang, kind, n, weapon, seconds, cash]
  const DEFS = [
    // (Ids kept from v1 so saved skulls stay found; the first six were Lantern Kings fights, now Halberd's.)
    ['lights_out', 'Lights Out', 'halberd_depot', 'halberd', 'kill', 15, 'smg', 120, 2500],
    ['fish_supper', 'Fish Supper', 'tannery_fish_alley', 'halberd', 'kill', 10, 'bat', 100, 2000],
    ['crown_jewels', 'Signal Failure', 'signal_alley', 'halberd', 'kill', 12, 'shotgun', 105, 2500],
    ['repo_men', 'Repo Men', 'pelican_repo_yard', 'halberd', 'cars', 6, 'rpg', 120, 3000],
    ['trailer_trash', 'Trailer Trash Talk', [-880, -262], 'halberd', 'kill', 20, 'minigun', 90, 3000],
    ['convention', 'Convention Crashers', [1128, -256], 'halberd', 'splat', 12, null, 120, 2500],
    ['salt_wound', 'Salt in the Wound', [-540, 1430], 'salts', 'kill', 15, 'rifle', 120, 2500],
    ['scrap_value', 'Scrap Value', [-553, 1700], 'salts', 'cars', 5, 'grenade', 120, 3000],
    ['recycling_day', 'Recycling Day', [-838, 1614], 'salts', 'kill', 12, 'molotov', 105, 2500],
    ['impounded', 'Impounded', [-1505, -480], 'salts', 'splat', 10, null, 90, 2000],
    ['cut_print', 'Cut! Print!', [-808, 330], 'salts', 'kill', 15, 'pistol', 120, 2000],
    ['away_fans', 'Away Fans', [100, 1380], 'salts', 'cars', 8, 'minigun', 120, 3500],
  ].map(([id, name, where, gang, kind, n, weapon, time, cash]) => ({ id, name, where, gang, kind, n, weapon, time, cash }));
  const ALL_BONUS = 25000;
  const RETRY = 60; //      seconds before a failed skull comes back
  const SHOW = 130; //      the skull is drawn within this many metres
  const LEAVE = [170, 260]; // warned, then failed, this far from the skull

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function weaponName(id) {
    const w = VH.Data && VH.Data.weapon ? VH.Data.weapon(id) : null;
    return (w && w.name) || id;
  }

  // ------------------------------------------------------------ the skull
  let LOOK = null;
  function look() {
    if (LOOK) return LOOK;
    // One merged skull (cranium, cheeks, jaw, dark eyes and nose) in vertex colours, and a glow ring under it.
    const B = new VH.GeometryBuilder({});
    const m = new THREE.Matrix4();
    const bone = VH.col(0xff3b30), dark = VH.col(0x1a0204);
    B.merge(new THREE.SphereGeometry(0.34, 14, 10), m.makeScale(1, 0.95, 1.05).setPosition(0, 0.12, 0), bone);
    B.merge(new THREE.BoxGeometry(0.44, 0.2, 0.42), m.identity().setPosition(0, -0.12, 0.02), bone);
    B.merge(new THREE.BoxGeometry(0.3, 0.1, 0.3), m.identity().setPosition(0, -0.26, 0.05), bone);
    for (const s of [-1, 1]) B.merge(new THREE.SphereGeometry(0.085, 8, 6), m.identity().setPosition(s * 0.12, 0.02, 0.29), dark);
    B.merge(new THREE.BoxGeometry(0.06, 0.08, 0.06), m.identity().setPosition(0, -0.09, 0.33), dark);
    for (let i = -2; i <= 2; i++) B.merge(new THREE.BoxGeometry(0.035, 0.07, 0.02), m.identity().setPosition(i * 0.05, -0.2, 0.32), dark);
    LOOK = {
      geo: B.build(),
      mat: new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.6, 1.6, 1.6) }),
      ringGeo: new THREE.RingGeometry(0.55, 0.85, 36).rotateX(-Math.PI / 2),
      ringMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.3, 0.25), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    };
    return LOOK;
  }

  // ------------------------------------------------------------ the loaned kit
  /** What Jay holds right now (inventory and ammo pools), copied. */
  function kitOf(C) {
    return { inventory: JSON.parse(JSON.stringify(C.inventory)), ammo: Object.assign({}, C.ammo) };
  }

  /** After his own kit is back: add what he gained during the run (from `before` to `after`), bar the loaned weapon. */
  function addGains(C, before, after, loanId) {
    const lw = loanId && VH.Data.weapon ? VH.Data.weapon(loanId) : null;
    const loanPool = lw && lw.ammoType;
    for (const id of Object.keys(after.inventory)) {
      if (id === loanId || before.inventory[id]) continue;
      const mag = (after.inventory[id] && after.inventory[id].mag) || 0;
      if (!C.inventory[id]) C.inventory[id] = { mag };
      else {
        const w = VH.Data.weapon ? VH.Data.weapon(id) : null;
        if (w && w.ammoType && w.ammoType !== loanPool) C.addAmmo(w.ammoType, mag);
      }
    }
    for (const k of Object.keys(after.ammo)) {
      if (k === loanPool) continue;
      const gain = (after.ammo[k] || 0) - (before.ammo[k] || 0);
      if (gain > 0) C.addAmmo(k, gain);
    }
  }

  // ------------------------------------------------------------ the system
  class Rampages {
    constructor(game) {
      this.game = game;
      this.saveKey = 'rampages';
      this.done = {}; //      id → true
      this.cool = {}; //      id → game time it may come back (after a failure)
      this.run = null;
      this.skulls = DEFS.map((d) => ({ d, x: 0, z: 0, y: 0, ok: false, mesh: null }));
      this._t = 0;
      this._spawnT = 0;
      this._buildDom();
      this._bind();
      this._compiled = false;
    }

    get active() {
      return !!this.run;
    }

    left() {
      return DEFS.filter((d) => !this.done[d.id]).length;
    }

    count() {
      return DEFS.length - this.left();
    }

    _buildDom() {
      const r = (this.card = el('div', 'vh-rampage'));
      this.kicker = el('div', 'rp-kicker', 'RAMPAGE');
      this.name = el('div', 'rp-name', '');
      this.goal = el('div', 'rp-goal', '');
      const row = el('div', 'rp-row');
      this.countEl = el('div', 'rp-count', '0');
      this.timeEl = el('div', 'rp-time', '0:00');
      row.append(this.countEl, this.timeEl);
      r.append(this.kicker, this.name, this.goal, row);
      const hud = this.game.hud && this.game.hud.root;
      if (hud) hud.append(r);
    }

    _bind() {
      VH.events.on('agent:died', (e) => this._died(e));
      VH.events.on('player:died', () => this.fail('Wasted.'));
      VH.events.on('player:arrested', () => this.fail('Busted.'));
    }

    /** Where each skull is (story places resolve once the world is up). */
    _place() {
      const g = this.game;
      for (const s of this.skulls) {
        if (s.ok) continue;
        let x, z;
        if (Array.isArray(s.d.where)) [x, z] = s.d.where;
        else {
          const p = g.places && g.places.get(s.d.where);
          if (!p) continue;
          x = p.x;
          z = p.z;
        }
        s.x = x;
        s.z = z;
        s.y = g.world.physics.groundHeight(x, z, 3);
        s.ok = true;
      }
    }

    /** Something else has Jay (a job, a challenge, an odd-job shift, a Gravity Yard run, online). */
    _busy() {
      const g = this.game;
      return !!((g.missions && g.missions.run) || (g.challenges && g.challenges.active) || (g.oddJobs && g.oddJobs.shift) || (g.gravityYard && g.gravityYard.run) || (g.mp && g.mp.active));
    }

    // ------------------------------------------------------------ the step
    update(dt) {
      const g = this.game;
      if (g.mp && g.mp.active) {
        if (this.run) this.fail(null);
        this._hideAll();
        return;
      }
      if (g.state !== 'playing') return;
      this._t += dt;
      const p = g.player;
      const pos = p.inVehicle && p.vehicle ? p.vehicle.pos : p.pos;
      if (this.run) {
        this._step(dt, pos);
        return;
      }
      // The skulls near Jay: drawn, spinning, picked up.
      this._place();
      const busy = this._busy();
      for (const s of this.skulls) {
        const live = s.ok && !this.done[s.d.id] && !(this.cool[s.d.id] > g.time);
        const d = live ? Math.hypot(s.x - pos.x, s.z - pos.z) : Infinity;
        if (d < SHOW) this._show(s);
        else if (s.mesh) this._hide(s);
        if (!s.mesh) continue;
        const sp = g.time;
        s.mesh.rotation.y = sp * 1.6;
        s.mesh.position.y = s.y + 1.0 + Math.sin(sp * 2.2) * 0.12;
        if (d < (p.inVehicle ? 2.6 : 1.4) && Math.abs(pos.y - s.y) < 2.5 && !busy) {
          this.start(s);
          return;
        }
      }
    }

    _show(s) {
      if (s.mesh) return;
      const L = look();
      const g = this.game;
      s.mesh = new THREE.Mesh(L.geo, L.mat);
      s.mesh.name = 'rampage';
      s.ring = new THREE.Mesh(L.ringGeo, L.ringMat);
      s.ring.name = 'rampage';
      s.ring.position.set(s.x, s.y + 0.04, s.z);
      s.mesh.position.set(s.x, s.y + 1, s.z);
      g.scene.add(s.mesh, s.ring);
      if (!this._compiled) {
        // Its shaders built now, beside the city's, not as it first comes into view.
        this._compiled = true;
        const R = g.renderer && g.renderer.renderer;
        try {
          if (R && R.compile) {
            const post = g.renderer.post;
            const prev = R.getRenderTarget();
            R.setRenderTarget(post && post.enabled && post.sceneRT ? post.sceneRT : null);
            R.compile(s.mesh, g.renderer.camera, g.scene);
            R.compile(s.ring, g.renderer.camera, g.scene);
            R.setRenderTarget(prev);
          }
        } catch (err) {
          // (Built on first sight then.)
        }
      }
    }

    _hide(s) {
      if (!s.mesh) return;
      this.game.scene.remove(s.mesh, s.ring);
      s.mesh = s.ring = null;
    }

    _hideAll() {
      for (const s of this.skulls) this._hide(s);
    }

    // ------------------------------------------------------------ a run
    start(s) {
      const g = this.game, d = s.d, G = GANGS[d.gang];
      this._hide(s);
      const C = g.combat;
      const R = (this.run = { s, d, t: d.time, got: 0, spawned: 0, wasted: 0, agents: [], cars: [], car: null, warnT: 0, token: {}, prev: null, wrongT: 0, kit: null });
      // The weapon: Jay's own kit kept aside, this one handed over with all the ammo he can use.
      if (d.weapon && C) {
        C.loan = C.serialize();
        R.prev = C.current;
        C.giveWeapon(d.weapon, 9999, true);
        C.select(d.weapon);
        this._topUp();
        R.kit = kitOf(C); // (what he holds once it's handed over: anything he gains on top is his to keep)
      }
      // A car to run them over with, if he's on foot.
      if (d.kind === 'splat' && !g.player.inVehicle) {
        const at = g.roadnet.nearestLane(s.x, s.z, undefined, 60);
        const x = at ? at.x : s.x + 4, z = at ? at.z : s.z;
        const type = VH.Vehicle.typeSpec('ironclad') ? 'ironclad' : 'halcyon';
        R.car = g.vehicles.spawn(type, x, z, at ? at.heading : 0, { persistent: true, role: 'rampage' });
        R.car.role = 'rampage';
      }
      this.name.textContent = d.name.toUpperCase();
      this.goal.textContent = this._goalText(d, G);
      this.card.classList.add('visible');
      this._render();
      g.hud.notify({ title: 'Rampage: ' + d.name, text: this._goalText(d, G) + ' ' + Math.floor(d.time / 60) + ':' + String(d.time % 60).padStart(2, '0') + ' on the clock.' + (R.car ? ' A car is waiting on the road.' : ''), icon: '💀', tone: 'bad', duration: 6000 });
      if (g.audio && g.audio.ready) {
        if (g.audio.startMusic) g.audio.startMusic();
        if (g.audio.setIntensity) g.audio.setIntensity(0.35);
      }
      g.cameraRig.addShake(0.3);
      this._spawnT = 0;
      VH.events.emit('rampage:start', { def: d });
    }

    _goalText(d, G) {
      if (d.kind === 'cars') return 'Wreck ' + d.n + ' ' + G.short + ' cars' + (d.weapon ? ' (' + weaponName(d.weapon) + ' on loan).' : '.');
      if (d.kind === 'splat') return 'Run over ' + d.n + ' ' + G.name + '.';
      return 'Take out ' + d.n + ' ' + G.name + ' with the ' + weaponName(d.weapon) + '.';
    }

    _topUp() {
      const C = this.game.combat, d = this.run && this.run.d;
      if (!C || !d || !d.weapon) return;
      const w = VH.Data.weapon ? VH.Data.weapon(d.weapon) : null;
      if (w && w.ammoType) C.addAmmo(w.ammoType, 9999);
    }

    _step(dt, pos) {
      const g = this.game, R = this.run, d = R.d, s = R.s;
      if (this._busy()) {
        this.fail(null);
        return;
      }
      R.t -= dt;
      // Out of their turf.
      const far = Math.hypot(pos.x - s.x, pos.z - s.z);
      if (far > LEAVE[1]) {
        this.fail('You left their turf.');
        return;
      }
      if (far > LEAVE[0] && R.warnT <= 0) {
        R.warnT = 6;
        g.hud.popText('Get back to the turf', 'bad');
      }
      R.warnT -= dt;
      if (R.t <= 0) {
        this.fail('Out of time.');
        return;
      }
      // Endless ammo for the loaned gun; the wrong gun doesn't count (said once in a while).
      this._topUpT = (this._topUpT || 0) - dt;
      if (this._topUpT <= 0) {
        this._topUpT = 1;
        this._topUp();
      }
      // Waves: a few on the go at once, more as he gets through them.
      this._spawnT -= dt;
      if (this._spawnT <= 0) {
        this._spawnT = 0.6;
        this._spawn(pos);
      }
      // Gang cars wrecked; the cars head for Jay.
      for (const c of R.cars) {
        const v = c.v;
        if (c.counted) continue;
        if (v.wrecked || v.removed) {
          c.counted = true;
          if (!v.removed || v.wrecked) this._got(1, 'Car wrecked');
          else R.wasted++;
          continue;
        }
        c.t -= dt;
        if (c.t <= 0 && v.controller && v.controller.lane) {
          c.t = 1;
          v.controller.lane.destination = { x: pos.x, z: pos.z };
        }
      }
      // Blips and the card.
      if (g.audio && g.audio.setIntensity) g.audio.setIntensity(0.35 + 0.65 * clamp(R.got / d.n, 0, 1));
      this._hudT = (this._hudT || 0) - dt;
      if (this._hudT <= 0) {
        this._hudT = 0.1;
        this._render();
      }
    }

    _render() {
      const R = this.run;
      if (!R) return;
      this.countEl.textContent = R.got + ' / ' + R.d.n;
      const t = Math.max(0, Math.ceil(R.t));
      this.timeEl.textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
      this.timeEl.classList.toggle('urgent', R.t < 15);
    }

    /** More of the gang on the roads round Jay (people for kill and splat runs, cars for car runs). */
    _spawn(pos) {
      const g = this.game, R = this.run, d = R.d, G = GANGS[d.gang];
      const net = g.roadnet;
      if (!net) return;
      if (d.kind === 'cars') {
        const alive = R.cars.filter((c) => !c.counted).length;
        if (alive >= (d.n >= 8 ? 4 : 3) || R.spawned - R.wasted >= d.n + 6) return;
        let lp = null;
        for (let k = 0; k < 10 && !lp; k++) {
          const q = net.randomLanePoint(Math.random, pos.x, pos.z, 55, 130);
          if (!q) continue;
          if (g.vehicles.list.some((o) => !o.removed && Math.hypot(o.pos.x - q.x, o.pos.z - q.z) < 8)) continue;
          lp = q;
        }
        if (!lp) return;
        const ok = G.cars.filter((t) => VH.Vehicle.typeSpec(t));
        const v = g.vehicles.spawn(ok.length ? ok[R.spawned % ok.length] : 'halcyon', lp.x, lp.z, lp.heading, { persistent: true, role: 'rampage' });
        v.role = 'rampage';
        v.driver = 'ai';
        v.plow = true;
        v.noEnter = true;
        v.rampage = R.token;
        if (v.model && v.model.setColor) v.model.setColor(G.paint[R.spawned % G.paint.length]);
        if (VH.LaneDriver && g.traffic) {
          const ctl = { lane: new VH.LaneDriver(g.traffic, { speedMul: 1.25, plow: true, aggressive: true, ignoreRed: true }), update(vv, dt) { this.lane.update(vv, dt); } };
          const at = net.nearestLane(v.pos.x, v.pos.z, v.yaw);
          if (at) ctl.lane.initAt(at);
          ctl.lane.destination = { x: pos.x, z: pos.z };
          v.controller = ctl;
        }
        R.cars.push({ v, t: 0, counted: false });
        R.spawned++;
        return;
      }
      const alive = R.agents.filter((a) => !a.dead && !a.removed).length;
      const cap = d.weapon === 'minigun' ? 9 : 6;
      if (alive >= cap || R.spawned - R.wasted >= d.n + 10) return; // (ones that didn't count don't use the cap up)
      // A group of two or three at a time, on a road out of sight if there is one.
      let lp = null;
      for (let k = 0; k < 10 && !lp; k++) {
        const q = net.randomLanePoint(Math.random, pos.x, pos.z, 22, 48);
        if (!q) continue;
        if (k < 7 && g.isVisible(q.x, 1, q.z, 3)) continue;
        lp = q;
      }
      if (!lp) return;
      const n = Math.min(cap - alive, 2 + (Math.random() < 0.4 ? 1 : 0));
      for (let i = 0; i < n; i++) {
        const x = lp.x + (Math.random() - 0.5) * 3, z = lp.z + (Math.random() - 0.5) * 3;
        const weapon = G.weapons[(R.spawned + i) % G.weapons.length];
        const lookFn = g.missions && g.missions.factionLook ? g.missions.factionLook.bind(g.missions) : null;
        const a = g.combat.spawnEnemy(x, z, { faction: d.gang, look: lookFn ? lookFn(d.gang, R.spawned + i) : undefined, weapon, health: 70, accuracy: d.kind === 'splat' ? 0.12 : 0.22, aggression: 0.7, alert: true, heading: Math.atan2(pos.x - x, pos.z - z) });
        a.rampage = R.token;
        a.pos.y = g.world.physics.groundHeight(x, z, a.pos.y + 2);
        R.agents.push(a);
      }
      R.spawned += n;
    }

    _died(e) {
      const R = this.run;
      const a = e && e.agent;
      if (!R || !a || a.rampage !== R.token || a._rpCounted) return;
      a._rpCounted = true;
      const d = R.d, C = this.game.combat;
      if (e.source !== 'player') {
        R.wasted++;
        return;
      }
      if (d.kind === 'splat') {
        if (e.kind !== 'impact') return this._wrong('Run them over!');
      } else if (d.kind === 'kill' && d.weapon && (e.kind === 'impact' || (C && C.current !== d.weapon && e.kind !== 'fire' && e.kind !== 'blast'))) {
        // (Run over doesn't count either: the loaned gun stays in his hands in a car.)
        return this._wrong('The ' + weaponName(d.weapon) + ' only!');
      }
      this._got(1, null);
    }

    _wrong(text) {
      const g = this.game;
      if (this.run) this.run.wasted++;
      if (g.time - (this._wrongAt || -99) > 4) {
        this._wrongAt = g.time;
        g.hud.popText(text, 'bad');
      }
    }

    _got(n, word) {
      const R = this.run;
      if (!R) return;
      R.got += n;
      const g = this.game;
      if (word) g.hud.popText(word, 'good');
      if (g.audio && g.audio.ready && g.audio._tone) g.audio._tone({ freq: 520 + R.got * 18, wave: 'square', peak: 0.05, decay: 0.12, lowpass: 2400, bus: g.audio.ui });
      this._render();
      if (R.got >= R.d.n) this._win();
    }

    _win() {
      const g = this.game, R = this.run, d = R.d;
      const took = d.time - R.t;
      this._end();
      this.done[d.id] = true;
      let cash = d.cash;
      const all = this.left() === 0;
      if (all) cash += ALL_BONUS;
      g.giveMoney(cash, 'rampage');
      if (g.rep) g.rep.add(150 + (all ? 500 : 0), 'rampage');
      g.hud.notify({ title: 'Rampage complete!', text: d.name + ' in ' + Math.floor(took / 60) + ':' + String(Math.floor(took % 60)).padStart(2, '0') + '. ' + this.count() + ' of ' + DEFS.length + ' skulls. +' + VH.util.formatMoney(cash) + (all ? ' Every skull in the city: that is the lot.' : ''), icon: '💀', tone: 'good', duration: 7000 });
      g.hud.popText('RAMPAGE COMPLETE', 'good');
      if (g.achievements) {
        g.achievements.unlock('rampage_one');
        if (all) g.achievements.unlock('rampage_all');
      }
      VH.events.emit('rampage:done', { def: d, time: took, all });
      if (g.missions && g.missions.save) g.missions.save({ silent: true });
    }

    /** The run's over without a win (why: shown; null: quietly, as for a job starting or the title). */
    fail(why) {
      const R = this.run;
      if (!R) return;
      const g = this.game;
      this._end();
      this.cool[R.d.id] = g.time + RETRY;
      if (why) {
        g.hud.notify({ title: 'Rampage failed', text: why + ' ' + R.got + ' of ' + R.d.n + '. The skull will be back in a minute.', icon: '💀', tone: 'bad' });
        g.hud.popText('RAMPAGE FAILED', 'bad');
      }
      VH.events.emit('rampage:fail', { def: R.d, why: why || '' });
    }

    /** Clear the run away: the gang, their cars, the loaned gun, the card, the music. */
    _end() {
      const g = this.game, R = this.run;
      if (!R) return;
      this.run = null;
      this.card.classList.remove('visible');
      if (g.audio && g.audio.stopMusic) g.audio.stopMusic(1.0);
      const C = g.combat;
      if (C && C.loan) {
        // His own kit back exactly, plus anything he picked up or bought on the way (not the loaned gun or its
        // ammo); what's lying on the street (the last kills' drops), fires and anything thrown stay where they are.
        const was = C.loan;
        const now = kitOf(C);
        C.loan = null;
        C.load(was, true);
        if (R.kit) addGains(C, R.kit, now, R.d.weapon);
      }
      for (const a of R.agents) {
        if (a.removed || a.dead) continue; // (the bodies lie where they fell; the crowd clears them later)
        // The living melt away: gone at once out of sight, otherwise plain people again, unarmed, with nowhere to be.
        if (!g.isVisible(a.pos.x, 1, a.pos.z, 1.5)) {
          g.crowd.remove(a);
          continue;
        }
        a.brain = null;
        a.weapon = null;
        a.faction = 'civilian';
        a.role = 'ambient';
        a.persistent = false;
        a.rampage = null;
      }
      for (const c of R.cars) {
        const v = c.v;
        if (v.removed) continue;
        v.persistent = false;
        v.rampage = null;
        v.plow = false; //   (plain traffic again: no shoving, and Jay can take it)
        v.noEnter = false;
        if (!v.wrecked && g.traffic && VH.LaneDriver) {
          const ctl = new VH.LaneDriver(g.traffic);
          if (ctl.reacquire(v, 30)) {
            v.controller = ctl;
            v.role = 'traffic';
            continue;
          }
        }
        v.controller = null;
        v.role = 'abandoned';
      }
      if (R.car && !R.car.removed) {
        R.car.persistent = false;
        R.car.role = 'abandoned';
      }
    }

    blips(out) {
      const R = this.run;
      if (!R) return;
      for (const a of R.agents) if (!a.dead && !a.removed) out.push({ x: a.pos.x, z: a.pos.z, type: 'enemy' });
      for (const c of R.cars) if (!c.counted && !c.v.removed) out.push({ x: c.v.pos.x, z: c.v.pos.z, type: 'enemy', heading: c.v.yaw });
      if (R.car && !R.car.removed && this.game.player.vehicle !== R.car) out.push({ x: R.car.pos.x, z: R.car.pos.z, type: 'objective', label: 'Your car' });
    }

    /** The phone's hint: where the nearest skull still out there is said to be. */
    hint() {
      const g = this.game;
      this._place();
      const p = g.player.pos;
      let best = null, bd = Infinity;
      for (const s of this.skulls) {
        if (!s.ok || this.done[s.d.id]) continue;
        const d = Math.hypot(s.x - p.x, s.z - p.z);
        if (d < bd) {
          bd = d;
          best = s;
        }
      }
      if (!best) return null;
      const dist = VH.CityGen && VH.CityGen.districtAt ? VH.CityGen.districtAt(best.x, best.z) : null;
      return { name: best.d.name, district: dist ? dist.name : 'the city', gang: GANGS[best.d.gang].name, x: best.x, z: best.z };
    }

    stats() {
      return [['Rampages', this.count() + ' / ' + DEFS.length]];
    }

    serialize() {
      return { done: Object.keys(this.done).filter((k) => this.done[k]) };
    }

    load(d) {
      if (this.run) this.fail(null);
      this.done = {};
      this.cool = {};
      for (const id of (d && Array.isArray(d.done) ? d.done : [])) if (DEFS.some((q) => q.id === id)) this.done[id] = true;
      this._hideAll();
    }

    reset() {
      // A new game (or before a save loads): every skull is out there again.
      if (this.run) this.fail(null);
      this.done = {};
      this.cool = {};
      this._hideAll();
    }

    stop() {
      if (this.run) this.fail(null);
      this._hideAll();
    }
  }

  Rampages.DEFS = DEFS;
  Rampages.GANGS = GANGS;
  VH.Rampages = Rampages;

  // ------------------------------------------------------------ map icons
  // The Gravity Yard: a black tile with an acid-yellow ramp and a loop. (Rampage skulls stay off the map.)
  const MK = VH.MapKit;
  if (MK && MK.GLYPHS) {
    MK.GLYPHS.stuntpark = (g) => {
      MK.roundRectPath(g, -7.2, -7.2, 14.4, 14.4, 3.4);
      g.lineJoin = 'round';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(6, 9, 20, 0.92)';
      g.stroke();
      g.fillStyle = '#16181d';
      g.fill();
      g.beginPath();
      g.moveTo(-5, 4.6);
      g.lineTo(1.4, 4.6);
      g.lineTo(-5, -0.6);
      g.closePath();
      g.fillStyle = '#d4ff1e';
      g.fill();
      g.beginPath();
      g.arc(2.6, -0.4, 2.9, 0, Math.PI * 2);
      g.lineWidth = 1.6;
      g.strokeStyle = '#ff6a1a';
      g.stroke();
    };
    MK.PRIORITY.stuntpark = 1;
    MK.LEGEND.push(['stuntpark', 'Gravity Yard stunt park']);
  }
  const MV = VH.MapView;
  if (MV && MV.TYPES) {
    MV.TYPES.stuntpark = { name: 'Stunt park', cat: 'jobs', labelAt: 0.5, tip: 'The Gravity Yard: a loop, a half-pipe, the Wall of Death and the Colossus. Drive through the start arch for a two-minute run: bronze, silver and gold.' };
  }
})();
