/*
 * mp-world.js — Multiplayer stage 2: shared streets (docs/dev/MP_DESIGN.md §7, docs/MULTIPLAYER.md).
 *
 * The traffic, the parked cars someone has touched, the walkers and the people at bus stops near the
 * players are the same ones on every screen. The map is cut into 128 m cells; the server gives every
 * cell a player covers (the 5 × 5 round each player) one owner. The owner's game simulates the street
 * life in its cells and streams it; every other game draws it as puppets: cars are ordinary Vehicles
 * with `v.puppet` (mp-puppets.js's VehPuppet: a car's record E is laid out as V), people ordinary
 * crowd agents with `a.puppet` (AgentPuppet, below). What a player does to someone else's thing is sent
 * to its owner (hi, kn, jk, rd); physics (being run over, blasts) is applied by the owner. Hand-overs
 * turn the same object from real to puppet and back in place, so nothing pops.
 *
 * VH.MPWorld = game.mp.world, built by MPSession.start and taken down by quit. Inert in single player:
 * the hooks it fills (crowd/vehicles onSpawn, traffic and crowd distFn/seenFn/focusFn, the wrapped
 * instance methods) are absent until it starts and removed when it stops.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp } = VH.math;

  // Cells: the same as server/protocol.mjs CELL (§7.1).
  const CELL = { size: 128, x0: -1600, z0: -1800, nx: 25, nz: 29, cover: 2 };
  function cellOf(x, z) {
    let cx = Math.floor((x - CELL.x0) / CELL.size);
    let cz = Math.floor((z - CELL.z0) / CELL.size);
    cx = cx < 0 ? 0 : cx >= CELL.nx ? CELL.nx - 1 : cx;
    cz = cz < 0 ? 0 : cz >= CELL.nz ? CELL.nz - 1 : cz;
    return cx * 32 + cz;
  }
  function cellDist(a, b) {
    return Math.max(Math.abs(Math.floor(a / 32) - Math.floor(b / 32)), Math.abs((a % 32) - (b % 32)));
  }

  const cm = (m) => Math.round(m * 100);
  const dm = (v) => Math.round(v * 10);
  const mrad = (a) => VH.MPNet.mrad(a);

  // Agent states on the wire (server/protocol.mjs ENTITY_STATES).
  const ST_WALK = 0;
  const ST_FLEE = 1;
  const ST_DOWN = 2;
  const ST_DEAD = 3;
  const ST_HELD = 4;
  const ST_BRAIN = 5;
  // Car roles in D: traffic, parked (a touched spot car), abandoned, police (a player's), wreck.
  const ROLE_CODE = { traffic: 't', parked: 'p', abandoned: 'a', wreck: 'w' };
  const SILENT_MS = 5000; // a puppet this quiet in our range is an orphan (§7.7)
  const JACK_MS = 2500; //   how long a car-jack or a lift may take to be answered
  const NEAR_ME = 60; //     a removal this close to us is a deliberate one (boarding a bus, a door), not "far away"
  const HIT_WAIT_MS = 1500; // a person we ran over stays down here this long waiting for their owner's records
  const HIT_RANGE = 25; //    … and the owner believes it only if our player is this near them

  function lookArray(L) {
    const bits = (L.cap ? 1 : 0) | (L.longHair ? 2 : 0) | (L.bag ? 4 : 0);
    return [L.skin | 0, L.hair | 0, L.top | 0, (L.trim === undefined ? L.top : L.trim) | 0, (L.shirt === undefined ? L.top : L.shirt) | 0,
      L.bottom | 0, L.shoes | 0, bits, Math.round((L.height || 1) * 100), Math.round((L.build || 1) * 100)];
  }
  function lookObject(A) {
    if (!Array.isArray(A) || A.length < 7) return null;
    const bits = A[7] | 0;
    return {
      skin: A[0], hair: A[1], top: A[2], trim: A[3], shirt: A[4], bottom: A[5], shoes: A[6],
      cap: !!(bits & 1), longHair: !!(bits & 2), bag: !!(bits & 4), height: (A[8] || 100) / 100, build: (A[9] || 100) / 100,
    };
  }

  // ------------------------------------------------------- puppet people
  /** Another game's person: posed from its owner's records (crowd.update calls step instead of its brain). */
  class AgentPuppet {
    constructor(world, nid) {
      this.world = world;
      this.nid = nid;
      this.n = 0;
      this.i = 0;
      this.ring = [];
      for (let k = 0; k < 8; k++) this.ring.push(new Float64Array(12));
      this.lastAt = 0;
      this.heard = Date.now();
      this._s = new Float64Array(12);
      this.hitAt = 0; // when the car we drive knocked them down here (until the owner's records agree)
    }

    push(at, E) {
      if (at < this.lastAt - 1) return;
      const s = this.ring[this.i];
      this.i = (this.i + 1) % 8;
      if (this.n < 8) this.n++;
      s[0] = at;
      s[1] = E[1] / 100;
      s[2] = E[2] / 100;
      s[3] = E[3] / 100;
      s[4] = (E[4] || 0) / 1000;
      s[5] = (E[5] || 0) / 10;
      s[6] = E[6] | 0;
      s[7] = E[7] | 0;
      s[8] = E[8] === undefined ? 100 : E[8];
      s[9] = (E[9] || 0) / 10;
      s[10] = (E[10] || 0) / 10;
      s[11] = (E[11] || 0) / 10;
      this.lastAt = at;
      this.heard = Date.now();
    }

    /** Seed with where the person is now (a hand-over: ours until a moment ago). */
    hold(a, at) {
      this.n = 0;
      this.i = 0;
      const s = this.ring[0];
      s[0] = at;
      s[1] = a.pos.x;
      s[2] = a.pos.y;
      s[3] = a.pos.z;
      s[4] = a.heading;
      s[5] = a.speed || 0;
      s[6] = this.world.stateOf(a);
      s[7] = 0;
      s[8] = a.health;
      s[9] = a.down ? a.down.vx : 0;
      s[10] = a.down ? a.down.vy : 0;
      s[11] = a.down ? a.down.vz : 0;
      this.n = 1;
      this.i = 1;
      this.lastAt = at;
      this.heard = Date.now();
    }

    /** The sample at render time: between two records, or a little past the newest. */
    _sample(rt) {
      const out = this._s;
      if (!this.n) return null;
      const newest = this.ring[(this.i + 7) % 8];
      if (newest[0] <= rt || this.n === 1) {
        out.set(newest);
        const ex = clamp((rt - newest[0]) / 1000, 0, 0.25);
        if (newest[6] < ST_DOWN) {
          out[1] += Math.sin(newest[4]) * newest[5] * ex;
          out[3] += Math.cos(newest[4]) * newest[5] * ex;
        }
        return out;
      }
      for (let k = 1; k < this.n; k++) {
        const a = this.ring[(this.i + 7 - k) % 8];
        const b = this.ring[(this.i + 8 - k) % 8];
        if (a[0] <= rt) {
          const u = b[0] > a[0] ? clamp((rt - a[0]) / (b[0] - a[0]), 0, 1) : 1;
          out.set(b);
          if (Math.hypot(b[1] - a[1], b[3] - a[3]) < 6) {
            out[1] = a[1] + (b[1] - a[1]) * u;
            out[2] = a[2] + (b[2] - a[2]) * u;
            out[3] = a[3] + (b[3] - a[3]) * u;
            let dh = b[4] - a[4];
            dh -= Math.round(dh / (Math.PI * 2)) * Math.PI * 2;
            out[4] = a[4] + dh * u;
            out[5] = a[5] + (b[5] - a[5]) * u;
          }
          return out;
        }
      }
      out.set(this.ring[(this.i + 8 - this.n) % 8]);
      return out;
    }

    /** Every frame, instead of the person's own brain and movement (crowd.js update). */
    step(a, dt) {
      const W = this.world;
      const s = this._sample(W.session.renderTime());
      if (!s) return;
      const st = s[6];
      if (this.hitAt) {
        // Run over by us a moment ago: down here at once, while the owner's word is on its way.
        if (st >= ST_DOWN && st <= ST_DEAD) this.hitAt = 0;
        else if (Date.now() - this.hitAt < HIT_WAIT_MS && a.down) {
          a.down.t = Math.min(a.down.t, 2);
          W.crowd._downStep(a, dt);
          return;
        } else this.hitAt = 0; // the owner didn't agree (it had them elsewhere): back as they are there
      }
      a.health = s[8];
      if (st === ST_DOWN || st === ST_DEAD) {
        if (a.state !== 'down' || !a.down) {
          a.down = { t: 0, vx: s[9], vy: s[10], vz: s[11], spin: (Math.random() - 0.5) * 6, rest: false, flip: 0, stun: 0 };
          a.state = 'down';
          a.grounded = false;
          a.anim.sprint = false;
          a.lastHit = null;
        }
        if (st === ST_DEAD && !a.dead) {
          a.dead = true;
          a.deadTime = 0;
          a.health = 0;
        }
        if (!a.dead) a.down.t = Math.min(a.down.t, 2); // it gets up when its owner says so
        W.crowd._downStep(a, dt);
        // Settled: drift to where the owner's body lies, so it ends where theirs does.
        if (a.down && a.down.rest && !a.ragdoll) {
          const k = Math.min(1, dt * 2);
          a.pos.x += (s[1] - a.pos.x) * k;
          a.pos.z += (s[3] - a.pos.z) * k;
        }
        return;
      }
      if (a.dead) return; // the dead don't get up
      if (a.state === 'down') {
        a.down = null;
        a.ragdoll = null;
      }
      a.pos.set(s[1], s[2], s[3]);
      a.heading = s[4];
      a.speed = s[5];
      a.moveSpeed = s[5];
      a.vel.x = Math.sin(s[4]) * s[5];
      a.vel.z = Math.cos(s[4]) * s[5];
      a.state = st === ST_FLEE ? 'flee' : 'walk';
      const an = a.anim;
      const bits = s[7];
      an.sprint = st === ST_FLEE || s[5] > 3.2;
      an.crouch = bits & 2 ? 1 : 0;
      an.aim = bits & 4 ? 1 : 0;
      an.handsUp = bits & 8 ? 1 : 0;
      an.cower = bits & 16 ? 1 : 0;
      an.phone = bits & 32 ? 1 : 0;
      a.onRoad = false;
    }

    /** A shove or a stun from us: its owner applies it (§7.6). Blasts and cars are the owner's own physics. */
    onKnock(a, vx, vy, vz, damage, source, stun) {
      if (source === 'player' && !(damage > 0)) this.world.sendKnock(this.nid, vx, vy, vz, stun);
    }

    /**
     * The car we drive hit them (crowd.js _carCheck): they go down here at once, thrown the way the car
     * threw them, and the owner applies the same knock and harm (`kn`) and reports a death as our crime.
     */
    onCarHit(a, vx, vy, vz, damage) {
      if (a.dead || this.hitAt) return;
      this.hitAt = Date.now();
      a.down = { t: 0, vx, vy, vz, spin: (Math.random() - 0.5) * 6, rest: false, flip: 0, stun: 0 };
      a.state = 'down';
      a.grounded = false;
      a.anim.sprint = false;
      a.lastHit = null;
      a.hitTime = this.world.game.time;
      this.world.sendKnock(this.nid, vx, vy, vz, 0, damage);
    }

    /** A bullet, a punch: its owner applies it; the flinch shows at once here. */
    onDamage(a, amount, source, kind, hit) {
      if (source !== 'player' || kind === 'blast' || kind === 'fire' || kind === 'impact' || kind === 'crash' || a.dead) return;
      a.flinchT = 0.28;
      a.hitTime = this.world.game.time;
      this.world.sendHit(this.nid, kind, amount, hit, a.pos);
    }
  }

  // -------------------------------------------------------- the world
  class MPWorld {
    constructor(session) {
      this.session = session;
      this.game = session.game;
      this.crowd = session.game.crowd;
      this.active = false;
    }

    // ---------------------------------------------------- start/stop
    start() {
      const g = this.game;
      const S = this.session;
      const V = g.vehicles;
      const C = g.crowd;
      const T = g.traffic;
      this.active = true;
      this.cells = new Set(); //     cells we own (spawn rights)
      this.ents = new Map(); //      nid → { nid, kind 'c'|'a', obj, mine, po, D, acked, owner, heard, sentAt, sentState, cell, wait }
      this.descs = new Map(); //     nid → D heard from the server
      this.pendingED = new Map(); // nid → D not yet acknowledged
      this.gx = []; //               nids we removed, for the next tick
      this.ctx = null; //            'ambient' | 'player' while a spawning system runs
      this._allow = false; //        our own removal of a puppet
      this._others = [];
      this._eMap = {};
      this._cellLists = new Map();
      this._edOut = {};
      this._nextDue = 0;
      this._scanT = 0;
      this._watchT = 0;
      this._jack = null; //          a car-jack or lift we asked for: { nid, side, at, lift }
      this.passengers = new Map(); // (driving) player id → { nid, at }: who rides along with us
      this._focus = { traffic: { x: 0, z: 0, count: 0 }, crowd: { x: 0, z: 0, count: 0 } };
      this._claims = new Map(); //   spotId → { gen, nid, v }: spot cars we claimed as street life
      this.orphanLog = []; //        [nid, kind, owner, role, ms silent] of the orphans removed (tests)
      this._stale = []; //           { obj, kind, D, at }: puppets of an old world kept in place after a server restart
      this._freshAt = 0; //          when the last fresh welcome (a server restart) came
      const stats = S.net && S.net.stats;
      if (stats) stats.orphans = stats.orphans || 0;

      // Hooks the game's own code calls (null in single player).
      V.onSpawn = (v, opts) => this._onVehicleSpawn(v, opts);
      C.onSpawn = (a, opts) => this._onAgentSpawn(a, opts);
      const dist = (x, z) => this.nearestPlayer(x, z);
      const seen = (x, y, z, r) => S.seenByAnyone(x, y, z, r);
      T.distFn = dist;
      T.seenFn = seen;
      T.focusFn = (kind, count) => this._focusFor('traffic', count);
      C.distFn = dist;
      C.seenFn = seen;
      C.focusFn = (kind, count) => this._focusFor('crowd', count);
      // Online the street density is the Medium preset's on every machine (§7.4).
      Object.defineProperty(T, 'targetCount', { configurable: true, get: () => Math.round(15 * T.densityScale * (T._areaK || 1) * (1 - (g.environment.nightFactor || 0) * 0.3)) });
      Object.defineProperty(C, 'targetCount', { configurable: true, get: () => Math.round(28 * (C._areaK || 1) * (1 - (g.environment.nightFactor || 0) * 0.4)) });

      // Wrappers on the instances (no file change); each restored by stop().
      this._wrapped = [];
      const wrap = (obj, name, make) => {
        if (!obj || typeof obj[name] !== 'function') return;
        const orig = obj[name];
        const own = Object.prototype.hasOwnProperty.call(obj, name);
        obj[name] = make(orig);
        this._wrapped.push([obj, name, orig, own]);
      };
      const inCtx = (ctx) => (orig) => function (...args) {
        const W = g.mp && g.mp.world;
        if (!W || !W.active) return orig.apply(this, args);
        const prev = W.ctx;
        W.ctx = ctx;
        try {
          return orig.apply(this, args);
        } finally {
          W.ctx = prev;
        }
      };
      // Street life is spawned only in cells we own, and registered as theirs (cell-owned).
      wrap(T, 'spawnAt', (orig) => (lp, type) => {
        if (!this.canSpawn(lp.x, lp.z)) return null;
        const prev = this.ctx;
        this.ctx = 'ambient';
        try {
          return orig.call(T, lp, type);
        } finally {
          this.ctx = prev;
        }
      });
      wrap(C, '_spawnWalker', (orig) => (focus) => {
        if (!this.online) return null;
        const prev = this.ctx;
        this.ctx = 'ambient';
        let a;
        try {
          a = orig.call(C, focus);
        } finally {
          this.ctx = prev;
        }
        if (a && !this.owns(a.pos.x, a.pos.z)) {
          // The ring crossed into a cell that isn't ours: take it back at once (nobody saw it).
          this._forget(this.ents.get(a.netId));
          this._removeNow(a);
          return null;
        }
        return a;
      });
      if (g.fleet) wrap(g.fleet, '_waiting', inCtx('ambient'));
      // What a player's own systems spawn for them is theirs (player-owned): their police, a chase …
      for (const k of ['police', 'ambient', 'encounters', 'oddJobs', 'activities']) if (g[k]) wrap(g[k], 'update', inCtx('player'));
      wrap(V, 'update', inCtx('player')); // (the driver Jay pulls out of a car)
      // Officers stepping out of our police car: the chase car's driver sends them from inside the
      // vehicles' fixed step (police.js PursuitDriver), a jacked police car from crowd.js: ours either way.
      if (g.police) wrap(g.police, 'deployOfficers', inCtx('player'));
      // Our own people's shots (police, a street encounter) are drawn on every screen too (sh).
      if (g.combat) {
        wrap(g.combat, 'npcFire', (orig) => (a, target, weaponId, accuracy) => {
          const r = orig.call(g.combat, a, target, weaponId, accuracy);
          const ent = a && a.netId ? this.ents.get(a.netId) : null;
          if (ent && ent.mine && target && target.pos && this.online && this._others.length) {
            const m = C.muzzleOf ? C.muzzleOf(a, this._muzzle || (this._muzzle = new THREE.Vector3())) : null;
            const mx = m ? m.x : a.pos.x;
            const my = m ? m.y : a.pos.y + 1.35;
            const mz = m ? m.z : a.pos.z;
            const w = typeof weaponId === 'string' && /^[\w-]{1,24}$/.test(weaponId) ? weaponId : 'pistol';
            this.session._ev(['sh', w, cm(mx), cm(my), cm(mz), cm(target.pos.x), cm(target.pos.y + 1), cm(target.pos.z), 0]);
          }
          return r;
        });
      }
      // Removal is a request (§7.4): puppets go only by their owner's word; ours that others can see go to the street.
      wrap(V, 'remove', (orig) => (v) => {
        const ent = v && v.netId ? this.ents.get(v.netId) : null;
        if (!ent || ent.obj !== v) return orig.call(V, v);
        return this._removeRequest(ent, () => orig.call(V, v));
      });
      wrap(C, 'remove', (orig) => (a) => {
        const ent = a && a.netId ? this.ents.get(a.netId) : null;
        if (!ent || ent.obj !== a) return orig.call(C, a);
        return this._removeRequest(ent, () => orig.call(C, a));
      });
      this._removeVehicle = (v) => Object.getPrototypeOf(V).remove.call(V, v);
      this._removeAgent = (a) => Object.getPrototypeOf(C).remove.call(C, a);
      // Someone else's car: ask its owner (a car-jack, §7.8) or its driver (a lift, §7.9).
      wrap(V, 'findEnterable', (orig) => (px, pz, maxDist) => this._findEnterable(orig.call(V, px, pz, maxDist), px, pz, maxDist));
      wrap(V, 'beginEnter', (orig) => {
        this._beginEnter = (t) => orig.call(V, t); // (MPSession's own wrapper: the door opens on every screen)
        return (target) => {
          if (target && target.v && target.v.puppet) return this._askToEnter(target);
          return orig.call(V, target);
        };
      });
    }

    stop() {
      if (!this.active) return;
      const g = this.game;
      const V = g.vehicles;
      const C = g.crowd;
      const T = g.traffic;
      if (g.player.passengerOf) this.exitPassenger(true);
      for (let i = this._wrapped.length - 1; i >= 0; i--) {
        const [obj, name, orig, own] = this._wrapped[i];
        if (own) obj[name] = orig;
        else delete obj[name];
      }
      this._wrapped = [];
      V.onSpawn = null;
      C.onSpawn = null;
      for (const o of [T, C]) {
        o.distFn = null;
        o.seenFn = null;
        o.focusFn = null;
        delete o.targetCount;
      }
      // Puppets go; our street life becomes ordinary local street life again (the title clears it anyway).
      for (const ent of Array.from(this.ents.values())) {
        if (ent.mine) {
          ent.obj.netId = undefined;
          continue;
        }
        if (ent.kind === 'c') {
          if (this.session.puppets) this.session.puppets.vehicles.delete(ent.nid);
          if (!ent.obj.removed) this._removeVehicle(ent.obj);
        } else if (!ent.obj.removed) this._removeAgent(ent.obj);
      }
      for (const st of this._stale) {
        if (st.obj.removed) continue;
        if (st.kind === 'c') this._removeVehicle(st.obj);
        else this._removeAgent(st.obj);
      }
      this._stale.length = 0;
      for (const v of V.list) v.netStatic = false;
      this.ents.clear();
      this.cells.clear();
      this.active = false;
    }

    get online() {
      const n = this.session.net;
      return this.active && !!n && n.phase === 'online';
    }

    owns(x, z) {
      return this.cells.has(cellOf(x, z));
    }

    canSpawn(x, z) {
      return this.online && this.cells.has(cellOf(x, z));
    }

    // ------------------------------------------------- players' places
    /** The other players' last known places (from their records, or the map blips when far). */
    _refreshOthers() {
      const out = this._others;
      out.length = 0;
      const P = this.session.puppets;
      if (!P) return out;
      for (const r of P.players.values()) {
        let x;
        let z;
        let yaw = 0;
        if (r.ring.n) {
          const s = r.ring.last;
          x = s[1];
          z = s[3];
          yaw = s[11];
        } else if (r.far) {
          x = r.far[0];
          z = r.far[1];
        } else continue;
        const o = r._mpAt || (r._mpAt = { id: 0, x: 0, z: 0, yaw: 0, cell: 0 });
        o.id = r.id;
        o.x = x;
        o.z = z;
        o.yaw = yaw;
        o.cell = cellOf(x, z);
        out.push(o);
      }
      return out;
    }

    /** Distance to the nearest player, us included (traffic.js and crowd.js stream out by it). */
    nearestPlayer(x, z) {
      const p = this.game.player.pos;
      let best = Math.hypot(x - p.x, z - p.z);
      for (const o of this._others) best = Math.min(best, Math.hypot(x - o.x, z - o.z));
      return best;
    }

    _nearestOther(x, z) {
      let best = Infinity;
      for (const o of this._others) best = Math.min(best, Math.hypot(x - o.x, z - o.z));
      return best;
    }

    _coveredByOther(cell) {
      for (const o of this._others) if (cellDist(o.cell, cell) <= CELL.cover) return true;
      return false;
    }

    /**
     * Where traffic.js or crowd.js should spawn next: of the players standing in cells we own, the one
     * most short of street life round them (§7.4), with how many it has; null if none.
     */
    _focusFor(kind, count) {
      const g = this.game;
      if (!this.online) return null;
      const out = this._focus[kind];
      const R = kind === 'traffic' ? 200 : 140;
      const want = kind === 'traffic' ? g.traffic.targetCount : g.crowd.targetCount;
      let best = -Infinity;
      let found = false;
      const p = g.player.pos;
      const consider = (x, z) => {
        if (!this.owns(x, z)) return;
        const n = this._countNear(kind, x, z, R);
        if (want - n > best) {
          best = want - n;
          out.x = x;
          out.z = z;
          out.count = n;
          found = true;
        }
      };
      consider(p.x, p.z);
      for (const o of this._others) consider(o.x, o.z);
      return found ? out : null;
    }

    _countNear(kind, x, z, R) {
      const g = this.game;
      let n = 0;
      if (kind === 'traffic') {
        for (const v of g.vehicles.list) {
          if (Math.abs(v.pos.x - x) > R || Math.abs(v.pos.z - z) > R) continue;
          let t = v.role === 'traffic';
          if (v.puppet) {
            const ent = this.ents.get(v.puppet.nid);
            t = !!(ent && ent.D && ent.D[6] === 't');
          }
          if (t && Math.hypot(v.pos.x - x, v.pos.z - z) < R) n++;
        }
      } else {
        for (const a of g.crowd.agents) {
          if (Math.abs(a.pos.x - x) > R || Math.abs(a.pos.z - z) > R) continue;
          const walker = a.puppet ? !!(this.ents.get(a.puppet.nid) && !this.ents.get(a.puppet.nid).po) : !a.persistent && !a.brain;
          if (walker && Math.hypot(a.pos.x - x, a.pos.z - z) < R) n++;
        }
      }
      return n;
    }

    // ------------------------------------------------------ spawning
    _onVehicleSpawn(v, opts) {
      if (!this.active || (opts && opts.net) || !this.ctx) return;
      if (opts && opts.role === 'parked') return; // spot copies: every game has its own until one is touched (§7.5)
      this._register(v, 'c', this.ctx === 'ambient' ? 0 : 1);
    }

    _onAgentSpawn(a, opts) {
      if (!this.active || (opts && opts.net) || !this.ctx) return;
      // ambient.js's strollers on their fixed loops are scenery each game keeps (like the place casts, §1).
      if (opts && opts.role === 'ambient' && this.ctx === 'player') return;
      this._register(a, 'a', this.ctx === 'ambient' ? 0 : 1);
    }

    _register(obj, kind, po, nid) {
      if (!this.online) return null; // while the link is down, what we make stays our own scenery
      nid = nid || this.session._newNid();
      obj.netId = nid;
      const ent = { nid, kind, obj, mine: true, po, D: null, acked: false, owner: this.session.id, heard: Date.now(), sentAt: 0, sentState: -1, cell: cellOf(obj.pos.x, obj.pos.z), wait: false, rec: [] };
      this.ents.set(nid, ent);
      return ent;
    }

    /** Take an entity out of our tables (it is being removed, refused, or turned into our vehicle). */
    _forget(ent) {
      if (!ent) return;
      if (this.ents.get(ent.nid) === ent) this.ents.delete(ent.nid);
      this.pendingED.delete(ent.nid);
      if (ent.kind === 'c' && this.session.puppets && this.session.puppets.vehicles.get(ent.nid) === ent.obj) this.session.puppets.vehicles.delete(ent.nid);
    }

    _removeNow(obj) {
      this._allow = true;
      try {
        if (obj.rig) this._removeAgent(obj);
        else this._removeVehicle(obj);
      } finally {
        this._allow = false;
      }
    }

    /** Someone (traffic.js, the police, the shuttle …) wants a networked thing gone (§7.4). */
    _removeRequest(ent, doIt) {
      if (this._allow) {
        this._forget(ent);
        return doIt();
      }
      if (!ent.mine) return undefined; // a puppet goes only by its owner's word
      const o = ent.obj;
      const p = this.game.player.pos;
      const sent = ent.acked || ent.sentAt > 0;
      const deliberate = Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < NEAR_ME;
      if (sent && this.online && !deliberate && this._seenByOthers(o.pos.x, o.pos.y + 1, o.pos.z)) {
        this._toStreet(ent);
        return undefined;
      }
      this._forget(ent);
      this.descs.delete(ent.nid); // (a record still in flight can't bring it back as a puppet)
      if (sent) this.gx.push(ent.nid);
      return doIt();
    }

    _seenByOthers(x, y, z) {
      if (this._nearestOther(x, z) < 150) return true;
      return this.session.seenByAnyone(x, y, z, 3, true);
    }

    /** Let go of something a system of ours no longer wants, in place: ordinary street life now. */
    _toStreet(ent) {
      const g = this.game;
      const o = ent.obj;
      if (ent.kind === 'c') {
        o.missionOwned = false;
        o.keep = false;
        o.persistent = false;
        o.plow = false;
        if (!o.wrecked && o.driver !== 'player') {
          const ctl = new VH.LaneDriver(g.traffic);
          if (ctl.reacquire(o, 30)) {
            o.controller = ctl;
            o.driver = 'ai';
            o.role = 'traffic';
            o.siren = false;
          } else {
            o.controller = null;
            o.driver = null;
            o.role = 'abandoned';
          }
        } else o.role = o.wrecked ? 'wreck' : 'abandoned';
      } else {
        o.brain = null;
        o.persistent = false;
        if (o.gun) this.crowd._dropGun(o);
        o.weapon = null;
        if (o.state !== 'down') {
          o.state = 'walk';
          o.flee = null;
          this.crowd._rejoinWalk(o);
        }
      }
      if (ent.po) {
        ent.po = 0;
        ent.D = null; // described again (po 0, its new role): the server hands it to its cell's owner
      }
    }

    // --------------------------------------------------- descriptors
    stateOf(a) {
      if (a.dead) return ST_DEAD;
      if (a.state === 'down') return ST_DOWN;
      if (a.held) return ST_HELD;
      if (a.state === 'flee') return ST_FLEE;
      if (a.brain) return ST_BRAIN;
      return ST_WALK;
    }

    _describe(ent) {
      const o = ent.obj;
      if (ent.kind === 'c') {
        const color = o.model && typeof o.model.color === 'number' ? o.model.color : 0;
        const role = ent.po && o.isPolice ? 'o' : ROLE_CODE[o.role] || (o.wrecked ? 'w' : 'a');
        const spot = ent.spotId || 0;
        return ['c', ent.po ? 1 : 0, o.type, color, o.seed || 0, o.isPolice ? 1 : 0, role, spot];
      }
      const role = typeof o.role === 'string' && /^[\w-]{1,24}$/.test(o.role) ? o.role : 'ped';
      const faction = typeof o.faction === 'string' && /^[\w-]{1,24}$/.test(o.faction) ? o.faction : 'civilian';
      const weapon = typeof o.weapon === 'string' && /^[\w-]{1,24}$/.test(o.weapon) ? o.weapon : o.weapon && o.weapon.id ? o.weapon.id : '';
      return ['a', ent.po ? 1 : 0, lookArray(o.look || {}), role, faction, weapon];
    }

    _agentE(a, out) {
      out.length = 0;
      const st = this.stateOf(a);
      const an = a.anim;
      const bits = (an.sprint ? 1 : 0) | (an.crouch > 0.5 ? 2 : 0) | (an.aim > 0.5 ? 4 : 0) | (an.handsUp > 0.5 ? 8 : 0) | (an.cower > 0.5 ? 16 : 0) | (an.phone > 0.5 ? 32 : 0);
      out.push(a.netId, cm(a.pos.x), cm(a.pos.y), cm(a.pos.z), mrad(a.heading), dm(a.speed || 0), st, bits, Math.round(clamp(a.health, 0, 1000)));
      if (a.down && (st === ST_DOWN || st === ST_DEAD)) out.push(dm(a.down.vx || 0), dm(a.down.vy || 0), dm(a.down.vz || 0));
      else if (out[8] === 100) {
        out.length = 8;
        if (!bits) out.length = 7;
      }
      return out;
    }

    // ------------------------------------------------------- sending
    /** Into the outgoing tick (MPSession._fill): our entities' D, E and removals (§3.8, §3.10). */
    fill(o) {
      const now = Date.now();
      this._refreshOthers();
      const others = this._others;
      const e = this._eMap;
      for (const k in e) delete e[k];
      for (const l of this._cellLists.values()) l.length = 0;
      let any = false;
      let nextDue = now + 2000;
      if (others.length && this.online) {
        for (const ent of this.ents.values()) {
          if (!ent.mine || ent.wait) continue;
          const obj = ent.obj;
          if (obj.removed) {
            // Removed by a path that doesn't ask (a clear-out): the server hears it's gone.
            this._forget(ent);
            if (ent.acked || ent.sentAt) this.gx.push(ent.nid);
            continue;
          }
          const cell = cellOf(obj.pos.x, obj.pos.z);
          ent.cell = cell;
          if (!this._coveredByOther(cell)) continue;
          if (!ent.D) {
            ent.D = this._describe(ent);
            ent.acked = false;
            this.pendingED.set(ent.nid, ent.D);
          }
          const d = this._nearestOther(obj.pos.x, obj.pos.z);
          let gap;
          const moving = ent.kind === 'c' ? obj.vel.x * obj.vel.x + obj.vel.z * obj.vel.z > 0.04 || !obj.sleeping && obj.speed > 0.2 : (obj.speed || 0) > 0.1 || obj.state === 'down';
          const state = ent.kind === 'c' ? (obj.wrecked ? 2 : 0) + (obj.burning > 0 ? 1 : 0) : this.stateOf(obj);
          if (!moving) gap = 2000;
          else if (ent.kind === 'c') gap = d < 60 ? 100 : d < 150 ? 200 : 500;
          else gap = d < 60 ? 200 : 500;
          const due = ent.sentAt + gap;
          if (now >= due - 5 || state !== ent.sentState || !ent.sentAt) {
            const rec = ent.kind === 'c' ? this.session._fillV(obj, ent.rec) : this._agentE(obj, ent.rec);
            let l = this._cellLists.get(cell);
            if (!l) this._cellLists.set(cell, (l = []));
            l.push(rec);
            e[cell] = l;
            ent.sentAt = now;
            ent.sentState = state;
            any = true;
            nextDue = Math.min(nextDue, now + gap);
          } else nextDue = Math.min(nextDue, due);
        }
      }
      this._nextDue = nextDue;
      o.e = any ? e : null;
      if (this.pendingED.size) {
        const ed = this._edOut;
        for (const k in ed) if (!this.pendingED.has(+k)) delete ed[k];
        for (const [nid, D] of this.pendingED) ed[nid] = D;
        o.ed = ed;
      } else o.ed = null;
      if (this.gx.length) {
        o.gx = this.gx.slice(0, 256);
        this.gx.length = 0;
      } else o.gx = null;
    }

    /** Is something of ours due to go out (MPSession._capture)? */
    wantsSend(now) {
      return this.gx.length > 0 || this.pendingED.size > 0 || (this._others.length > 0 && now >= this._nextDue);
    }

    onAck(nid) {
      const ent = this.ents.get(nid);
      if (!ent || !this.pendingED.has(nid)) return;
      this.pendingED.delete(nid);
      ent.acked = true;
    }

    sendHit(nid, kind, amount, hit, at) {
      const g = this.game;
      const h = hit || {};
      const x = h.x !== undefined ? h.x : at.x;
      const y = h.y !== undefined ? h.y : at.y + 1;
      const z = h.z !== undefined ? h.z : at.z;
      const k = typeof kind === 'string' && /^[\w-]{1,24}$/.test(kind) ? kind : 'hit';
      const weapon = g.combat && g.combat.weapon ? g.combat.weapon.id : 'fists';
      this.session._ev(['hi', nid, k, Math.round(clamp(amount, 0, 5000)), cm(x), cm(y), cm(z),
        Math.round((h.dx || 0) * 100), Math.round((h.dy || 0) * 100), Math.round((h.dz || 0) * 100), h.head ? 1 : 0, weapon]);
    }

    sendKnock(nid, vx, vy, vz, stun, damage) {
      const e = ['kn', nid, dm(vx), dm(vy), dm(vz), Math.round((stun || 0) * 1000)];
      if (damage > 0) e.push(Math.round(clamp(damage, 0, 2000))); // (a run-over by the car we drive)
      this.session._ev(e);
    }

    // ----------------------------------------------------- receiving
    /** What a server `s` says about street life (MPSession._applyOne). */
    apply(m, env) {
      if (m.ed && typeof m.ed === 'object') {
        for (const k of Object.keys(m.ed)) if (Array.isArray(m.ed[k])) this.descs.set(+k, m.ed[k]);
      }
      if (Array.isArray(m.o)) for (const o of m.o) if (Array.isArray(o)) this._own(o);
      if (Array.isArray(m.e)) {
        for (const row of m.e) {
          if (!Array.isArray(row) || row.length < 8) continue;
          const at = row[1] > 1e11 ? row[1] : env + (+row[1] || 0); // (the server sends it as an offset from the message's time)
          this._record(row[0], at, row.slice(2));
        }
      }
    }

    _own(o) {
      switch (o[0]) {
        case '+':
          this.cells.add(o[1]);
          if (Array.isArray(o[2])) {
            for (const x of o[2]) {
              if (!Array.isArray(x) || !Array.isArray(x[1])) continue;
              this.descs.set(x[0], x[1]);
              this._take(x[0], x[1], x[2]);
            }
          }
          return;
        case '-':
          this.cells.delete(o[1]);
          return;
        case 'e+':
          if (Array.isArray(o[2])) this.descs.set(o[1], o[2]);
          this._take(o[1], o[2] || this.descs.get(o[1]), o[3]);
          return;
        case 'e-':
          this._release(o[1]);
          return;
        case 'x': {
          const ent = this.ents.get(o[1]);
          if (ent && !ent.mine) {
            this._forget(ent); // (or a record before the next watch would be drawn on the removed one)
            this._removeNow(ent.obj);
          }
          this.descs.delete(o[1]);
          return;
        }
        case 'r': {
          const ent = this.ents.get(o[1]);
          if (ent && ent.mine) {
            this._forget(ent);
            // Just after a server restart the player who got back first owns the cells, and their game
            // carries on with its copies of our things: ours are held where they stand to become those.
            if (!ent.obj.removed && Date.now() - this._freshAt < 20000 && ent.obj !== this.game.player.vehicle) this._holdRefused(ent);
            else this._removeNow(ent.obj);
          }
          return;
        }
        default:
      }
    }

    /** A record from another owner: draw it (building its puppet the first time). */
    _record(owner, at, E) {
      const nid = E[0];
      if (owner === this.session.id) return; // (never ours: the server doesn't send us our own)
      let ent = this.ents.get(nid);
      if (ent && ent.mine) return; // ours now (a record from its old owner, in flight)
      if (ent && ent.obj.removed) {
        this._forget(ent); // removed here (an orphan, a clear-out) but streamed again: a new puppet
        ent = null;
      }
      if (!ent) {
        const D = this.descs.get(nid);
        if (!D) return;
        ent = this._build(nid, D, E, owner);
        if (!ent) return;
      }
      ent.owner = owner;
      ent.heard = Date.now();
      const pp = ent.obj.puppet;
      if (!pp) return;
      if (ent.kind === 'c') pp.orphanAt = 0;
      pp.push(at, E);
    }

    /** A puppet for someone else's entity, from its D and first E. */
    _build(nid, D, E, owner) {
      const g = this.game;
      const S = this.session;
      const P = S.puppets;
      if (!P || !Array.isArray(D)) return null;
      let obj;
      if (D[0] === 'c') {
        const Dv = [nid, D[2], D[3], D[4], D[5], D[7] || 0, 0];
        let v = P.vehicles.get(nid) || null; // already a puppet (a player's car they left behind)
        if (!v && S.owned.has(nid) && S.owned.get(nid) !== g.player.vehicle) {
          // Our own parked car, handed to the street while we were away (a drop): theirs now, in place.
          const mine = S.owned.get(nid);
          S.owned.delete(nid);
          S.pendingD.delete(nid);
          if (!mine.removed) v = P.adopt(mine, nid, owner, Dv);
        }
        if (!v && this._stale.length) {
          // The same car, held in place since the server restarted: it carries on as this one.
          const c = this._fromStale(D, E, 60);
          if (c) v = P.adopt(c, nid, owner, Dv);
        }
        if (!v && D[7]) {
          // A touched spot car: our own copy at that spot becomes it (§7.5).
          const s = S.spotById(D[7]);
          let c = null;
          if (s && s.road) c = s.vehicle;
          else if (s && s.v && Math.hypot(s.v.pos.x - s.x, s.v.pos.z - s.z) < (s.r || 8)) c = s.v;
          if (c && !c.removed && !c.puppet && !c.netId && c !== g.player.vehicle && !c.wrecked) v = P.adopt(c, nid, owner, Dv);
        }
        if (!v) {
          if (!Array.isArray(E) || E.length < 5) return null;
          v = P.spawnFromD(Dv, owner, E);
        }
        if (!v) return null;
        v.netStatic = false;
        v.driver = D[6] === 't' || D[6] === 'o' ? 'ai' : null;
        obj = v;
      } else if (D[0] === 'a') {
        if (!Array.isArray(E) || E.length < 4) return null;
        const old = this._stale.length ? this._fromStale(D, E, 15) : null;
        if (old) {
          // The same person, held in place since the server restarted: they carry on as this one.
          old.netId = nid;
          old.puppet = new AgentPuppet(this, nid);
          old.puppet.hold(old, this.session.renderTime());
          const ent = { nid, kind: 'a', obj: old, mine: false, po: D[1], D, acked: true, owner, heard: Date.now(), sentAt: 0, sentState: -1, cell: -1, wait: false, rec: [] };
          this.ents.set(nid, ent);
          return ent;
        }
        const a = this.crowd.spawn(E[1] / 100, E[3] / 100, { look: lookObject(D[2]) || undefined, persistent: true, net: true, faction: D[4] || 'civilian', role: D[3] || 'ped', y: E[2] / 100 - 1, heading: (E[4] || 0) / 1000 });
        a.pos.y = E[2] / 100;
        a.netId = nid;
        a.puppet = new AgentPuppet(this, nid);
        if (D[5] && VH.Combat && VH.Combat.def && VH.Combat.def(D[5])) a.weapon = D[5];
        obj = a;
      } else return null;
      obj.netId = nid;
      const ent = { nid, kind: D[0], obj, mine: false, po: D[1], D, acked: true, owner, heard: Date.now(), sentAt: 0, sentState: -1, cell: -1, wait: false, rec: [] };
      this.ents.set(nid, ent);
      return ent;
    }

    /**
     * A server restart (a fresh welcome): another game's thing is kept where it stands, held still. Street
     * life in a cell the new world gives us is ours at once (_staleWatch); anything else waits for its
     * owner to describe it again under a new nid, and _build carries on with this object (no pop). One
     * nobody describes within a few seconds goes out of view.
     */
    _keepStale(ent) {
      const o = ent.obj;
      if (ent.kind === 'c') {
        o.puppet.ring.clear();
        o.puppet.hold(o);
        o.puppet.orphanAt = 0;
      } else o.puppet.hold(o, this.session.renderTime());
      o.netId = undefined;
      o.puppet.nid = 0; // (a hit on it meanwhile goes nowhere: its old nid may name something else now)
      this._stale.push({ obj: o, kind: ent.kind, D: ent.D, at: Date.now() });
    }

    /** One of ours the server refused after a restart: a puppet now, held in place like the others (_keepStale). */
    _holdRefused(ent) {
      const o = ent.obj;
      const D = ent.D || this._describe(ent);
      ent.D = D;
      this._systemsLetGo(o);
      if (ent.kind === 'c') {
        const P = this.session.puppets;
        P.adopt(o, 0, 0, [0, D[2], D[3], D[4], D[5], D[7] || 0, 0]);
        P.vehicles.delete(0);
      } else {
        if (o.gun) this.crowd._dropGun(o);
        o.brain = null;
        o.walk = null;
        o.flee = null;
        o.held = null;
        o.persistent = true;
        o.puppet = new AgentPuppet(this, 0);
      }
      this._keepStale(ent);
    }

    /** A held thing of the old world that matches a new D (the same model, colour, seed or look) near E. */
    _fromStale(D, E, R) {
      if (!Array.isArray(E) || E.length < 4) return null;
      const x = E[1] / 100;
      const z = E[3] / 100;
      const key = JSON.stringify(D[0] === 'c' ? D.slice(2, 6) : D[2]);
      let best = -1;
      let bd = R;
      for (let i = 0; i < this._stale.length; i++) {
        const st = this._stale[i];
        if (st.kind !== D[0] || st.obj.removed || !st.D) continue;
        if (JSON.stringify(st.kind === 'c' ? st.D.slice(2, 6) : st.D[2]) !== key) continue;
        const d = Math.hypot(st.obj.pos.x - x, st.obj.pos.z - z);
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      if (best < 0) return null;
      const o = this._stale[best].obj;
      this._stale.splice(best, 1);
      return o;
    }

    /** Held things: street life in our cells is ours again (new nids); the rest, if nobody describes it again, goes out of view. */
    _staleWatch(now) {
      const g = this.game;
      for (let i = this._stale.length - 1; i >= 0; i--) {
        const st = this._stale[i];
        const o = st.obj;
        if (o.removed) {
          this._stale.splice(i, 1);
          continue;
        }
        if (!this.online) continue;
        // Street life in a cell of ours: its old owner's copy would be refused here, so it's ours at once.
        // Anything else waits for its owner to describe it again (they may reconnect a few seconds after us).
        if (this.owns(o.pos.x, o.pos.z) && st.D && !st.D[1]) {
          this._stale.splice(i, 1);
          const nid = this.session._newNid();
          o.netId = nid;
          const D = st.D.slice();
          D[1] = 0;
          const ent = { nid, kind: st.kind, obj: o, mine: false, po: 0, D, acked: true, owner: 0, heard: Date.now(), sentAt: 0, sentState: -1, cell: -1, wait: false, rec: [] };
          this.ents.set(nid, ent);
          if (st.kind === 'c') this.session.puppets.vehicles.set(nid, o);
          this._take(nid, D, null);
          ent.D = null; // described to the server as new street life of ours
          ent.acked = false;
          continue;
        }
        if (now - st.at < 8000) continue;
        const seen = g.isVisible(o.pos.x, o.pos.y + 1, o.pos.z, 3) && Math.hypot(o.pos.x - g.player.pos.x, o.pos.z - g.player.pos.z) < 160;
        if (seen && now - st.at < 30000) continue;
        this._stale.splice(i, 1);
        this._removeNow(o);
      }
    }

    /** It's ours now (a cell or the entity was handed to us): the same object, simulated here from now on. */
    _take(nid, D, E) {
      const g = this.game;
      if (!Array.isArray(D)) return;
      let ent = this.ents.get(nid);
      if (ent && ent.mine) return;
      if (ent && ent.obj.removed) {
        // Its puppet went here a moment ago (the orphan watch): taking the removed object would stream
        // it as gone and lose it for everyone, so it is built afresh from its latest state.
        this._forget(ent);
        ent = null;
      }
      if (!ent) {
        ent = this._build(nid, D, E, this.session.id);
        if (!ent) return;
        if (Array.isArray(E)) ent.obj.puppet.push(this.session.renderTime(), E);
        if (ent.kind === 'c') ent.obj.puppet.fixed(ent.obj, 0);
        else ent.obj.puppet.step(ent.obj, 0);
      }
      const o = ent.obj;
      if (ent.kind === 'c') {
        const P = this.session.puppets;
        if (P && P.vehicles.get(nid) === o) P.vehicles.delete(nid);
        o.puppet = null;
        o.netStatic = false;
        o.persistent = false;
        o.keep = false;
        o.sleeping = false;
        o.prevPos.copy(o.pos);
        o.prevYaw = o.yaw;
        const role = D[6];
        if ((role === 't' || role === 'o') && !o.wrecked) {
          const ctl = new VH.LaneDriver(g.traffic);
          if (ctl.reacquire(o, 30)) {
            o.controller = ctl;
            o.driver = 'ai';
            o.role = 'traffic';
          } else {
            o.controller = null;
            o.driver = null;
            o.role = 'abandoned';
          }
        } else {
          o.controller = null;
          o.driver = null;
          o.role = o.wrecked ? 'wreck' : 'abandoned';
          o.input.accel = 0;
          o.input.handbrake = 1;
        }
      } else {
        o.puppet = null;
        o.persistent = !!D[1];
        if (o.state === 'flee') o.flee = { x: o.pos.x - Math.sin(o.heading), z: o.pos.z - Math.cos(o.heading), t: 4 };
        else if (o.state !== 'down') {
          o.state = 'walk';
          this.crowd._rejoinWalk(o);
        }
      }
      ent.mine = true;
      ent.po = D[1] ? 1 : 0;
      ent.D = D;
      ent.acked = true;
      ent.sentAt = 0;
      ent.owner = this.session.id;
      // A car-jack we asked for: the car is ours, in we go.
      const J = this._jack;
      if (J && J.nid === nid && !J.lift) {
        this._jack = null;
        const V = g.vehicles;
        const p = g.player;
        if (!V.entering && !p.inVehicle && (p.state === 'ground' || p.state === 'air') && Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z) < 8) {
          const d0 = V._doorPoint(o, J.side || 1, 0.5, {});
          const prev = this.ctx;
          this.ctx = 'player';
          try {
            this._beginEnter({ v: o, side: J.side || 1, x: d0.x, z: d0.z });
          } finally {
            this.ctx = prev;
          }
        }
      }
    }

    /**
     * Something of ours becomes someone else's puppet (after a drop the server may have given our
     * systems' people and cars to the street): a street encounter using it stops here first, as if it
     * had gone, rather than drive a puppet (its brain goes).
     */
    _systemsLetGo(o) {
      const N = this.game.encounters;
      const e = N && N.cur;
      if (e && ((e.agents && e.agents.includes(o)) || (e.cars && e.cars.includes(o)))) N._finish(e, 'expired', {});
    }

    /** It's no longer ours: the same object becomes its new owner's puppet. */
    _release(nid) {
      const ent = this.ents.get(nid);
      if (!ent || !ent.mine) return;
      const o = ent.obj;
      if (!ent.acked) {
        // The server never took it: it was made in the hand-over window. Out of everyone's view; gone.
        this._forget(ent);
        this._removeNow(o);
        return;
      }
      const at = this.session.net ? this.session.net.serverNow : Date.now();
      if (ent.kind === 'c' && o === this.game.player.vehicle) return; // (never the car we are in: the server knows it as our vehicle)
      // Its D as the server has it: the server counts it as sent us (it was ours), so if the puppet goes
      // here meanwhile (the orphan watch, while its new owner is slow), its next record can build it again.
      const D = ent.D || this._describe(ent);
      this.descs.set(nid, D);
      this._systemsLetGo(o);
      if (ent.kind === 'c') {
        const Dv = [nid, D[2], D[3], D[4], D[5], D[7] || 0, 0];
        const P = this.session.puppets;
        P.adopt(o, nid, 0, Dv);
        const pp = o.puppet;
        pp.ring.clear();
        const s = pp.ring.push();
        s.fill(0);
        s[0] = at;
        s[1] = o.pos.x;
        s[2] = o.pos.y;
        s[3] = o.pos.z;
        s[4] = o.yaw;
        s[5] = o.pitch || 0;
        s[6] = o.roll || 0;
        s[7] = o.vel.x;
        s[8] = o.vel.z;
        s[9] = o.vel.y;
        s[13] = Math.round((o.health || 1000) / 10);
        pp.lastAt = at;
        o.driver = D[6] === 't' || D[6] === 'o' ? 'ai' : null;
      } else {
        if (o.gun) this.crowd._dropGun(o);
        o.brain = null;
        o.walk = null;
        o.flee = null;
        o.held = null;
        o.persistent = true;
        o.puppet = new AgentPuppet(this, nid);
        o.puppet.hold(o, at);
      }
      ent.mine = false;
      ent.heard = Date.now();
      this.pendingED.delete(nid);
    }

    /** A V record for nid (MPSession._applyOne): a player drives it now, so it is their vehicle, not street life. */
    onVehicleRecord(nid) {
      const ent = this.ents.get(nid);
      if (ent && !ent.mine && ent.kind === 'c') this.ents.delete(nid);
    }

    /** We get into a street car we own (MPSession._network): our vehicle from now on, the same nid. */
    takeAsVehicle(v) {
      const ent = this.ents.get(v.netId);
      if (!ent || !ent.mine || ent.kind !== 'c') return false;
      this.ents.delete(v.netId);
      this.pendingED.delete(v.netId);
      return true;
    }

    /** A C event (a spot claimed): ours as street life, or lost to someone quicker. True when handled. */
    onClaim(spotId, gen, owner, nid) {
      const c = this._claims.get(spotId);
      if (!c || c.gen !== gen) return false;
      this._claims.delete(spotId);
      const ent = this.ents.get(c.nid);
      if (owner === this.session.id && nid === c.nid) {
        if (ent) ent.wait = false;
        return true;
      }
      // Someone else got there first: our copy becomes theirs (MPSession._onClaim converts it). If we have got into it
      // meanwhile (MPSession._network took it from street life), that entry lost the race like any other.
      const S = this.session;
      if (S.owned.get(c.nid) === c.v) S.claim = { spotId, gen, nid: c.nid, v: c.v };
      if (ent) this._forget(ent);
      c.v.netId = undefined;
      c.v.role = 'parked';
      return false;
    }

    // ------------------------------------------------ events to owners
    /** hi, kn, jk, rd, cr, ry addressed to us (MPSession._event). */
    event(e) {
      const g = this.game;
      const code = e[0];
      const from = e[1];
      if (code === 'cr') {
        const kind = e[2];
        // (The server passes on only a crime we really did to the sender's things; and it must be near us.)
        const x = e[3] / 100;
        const z = e[4] / 100;
        if (!(Math.hypot(x - g.player.pos.x, z - g.player.pos.z) < 150)) return;
        if (g.police && (kind === 'killPed' || kind === 'killCop' || kind === 'hitPed')) g.police.crime(kind, x, z);
        return;
      }
      if (code === 'ry') return this._lift(from, e[2], !!e[3]);
      if (code === 'rd') return this._rideRequest(from, e[2], e[3]);
      const nid = e[2];
      const ent = this.ents.get(nid);
      const obj = ent && ent.mine ? ent.obj : this.session.owned.get(nid);
      if (!obj || obj.removed) return;
      // Stage 3: a player wants the car we are driving (§8.5).
      if (code === 'jk' && !ent && obj === g.player.vehicle && this.session.combat) {
        this.session.combat.onJack(from, obj);
        return;
      }
      if (code === 'hi') {
        const amount = clamp(+e[4] || 0, 0, 5000);
        if (obj.rig) {
          const hit = { x: e[5] / 100, y: e[6] / 100, z: e[7] / 100, dx: (e[8] || 0) / 100, dy: (e[9] || 0) / 100, dz: (e[10] || 0) / 100, head: !!e[11] };
          const was = obj.dead;
          obj._mpBy = from;
          obj._mpByT = g.time; // (stage 3: a fighter goes after whoever hurt them last: MPCombat.npcTarget)
          obj.damage(amount, 'remote', e[3] === 'melee' ? 'melee' : 'bullet', hit);
          if (!was && obj.dead) this._crimeBy(from, obj);
        } else {
          // Someone they shot off a bike of ours (bikes.js; an older game's shot only dents the bike).
          let dent = amount;
          if ((e[3] === 'rider' || e[3] === 'pillion') && obj.isBike && obj.unseat) {
            const a = obj.unseat(e[3], 'shot', null, 'remote');
            if (a) {
              a._mpBy = from;
              a._mpByT = g.time;
              a.damage(amount, 'remote', 'bullet', { x: e[5] / 100, y: e[6] / 100, z: e[7] / 100, dx: (e[8] || 0) / 100, dy: (e[9] || 0) / 100, dz: (e[10] || 0) / 100, head: !!e[11] });
              if (a.dead) this._crimeBy(from, a);
              return;
            }
            // (Already off here: the round reached the bike, as a bullet on a vehicle does, combat.js, with no headshot in it.)
            const wd = VH.Data.weapon ? VH.Data.weapon(String(e[12] || '')) : null;
            dent = (amount * 0.45) / (e[11] && wd && wd.headshotMult > 1 ? wd.headshotMult : 1);
          }
          // Our car, with us at the wheel: if it goes up, whoever shot it gets the credit (stage 3).
          if (obj === g.player.vehicle && this.session.combat) this.session.combat.carHit(from, String(e[12] || ''));
          obj.damage(dent, 'remote', e[3] === 'melee' ? 'melee' : 'bullet');
        }
        return;
      }
      if (code === 'kn') {
        if (!obj.rig) return;
        const damage = clamp(+e[7] || 0, 0, 2000);
        if (damage > 0) {
          // Their car ran this one over on their screen: believed only if they are really that near.
          const r = this.session.puppets && this.session.puppets.players.get(from);
          if (!r || Math.hypot(r.pos.x - obj.pos.x, r.pos.z - obj.pos.z) > HIT_RANGE || (obj.dead && obj.down)) return;
        }
        const was = obj.dead;
        obj._mpBy = from;
        obj.knock((e[3] || 0) / 10, (e[4] || 0) / 10, (e[5] || 0) / 10, damage, 'remote', (e[6] || 0) / 1000);
        if (damage > 0 && !was && obj.dead) this._crimeBy(from, obj);
        return;
      }
      if (code === 'jk') {
        // A car-jack (§7.8): hand the car over unless it's wrecked, fast, or in the middle of something. A boat of
        // ours that we left (nobody aboard): theirs if they are really beside it and it is near enough still.
        if (obj.rig || obj.wrecked || obj === g.player.vehicle || (g.vehicles.entering && g.vehicles.entering.v === obj)) return;
        if (ent ? !ent.mine || obj.speed > 8 : obj.kind !== 'boat' || obj.speed > 5) return;
        if (!ent) {
          // (Where they are now: their latest record, or the server's map blip once they are out of our range; the
          // drawn position stops where we last saw them.)
          const r = this.session.puppets && this.session.puppets.players.get(from);
          const s = r && r.ring.n ? r.ring.last : null;
          const at = s ? [s[1], s[3]] : r && r.far;
          if (!at || Math.hypot(at[0] - obj.pos.x, at[1] - obj.pos.z) > 20) return;
        }
        this.session._ev(['tk', 0, 0, nid, from]);
      }
    }

    /** One of ours killed by another player: their police decide (§7.6). */
    _crimeBy(from, a) {
      const kind = a.faction === 'police' ? 'killCop' : a.faction === 'civilian' ? 'killPed' : null;
      if (kind) this.session._ev(['cr', from, kind, cm(a.pos.x), cm(a.pos.z)]);
    }

    /** Applied to what we own: a blast from another player's game (§7.6). */
    remoteBlast(x, y, z, scale) {
      const g = this.game;
      if (g.vehicleFeedback) g.vehicleFeedback.explosion(x, y, z, scale, 'remote', 160);
    }

    // ------------------------------------------- car-jacks and lifts
    /** The usual nearest car, or someone else's (a puppet) if that's nearer: for F. */
    _findEnterable(best, px, pz, maxDist) {
      if (!this.online) return best;
      const g = this.game;
      const V = g.vehicles;
      let bestD = best ? Math.hypot(best.x - px, best.z - pz) : maxDist || 3.2;
      const tmp = this._tmpDoor || (this._tmpDoor = {});
      let out = best;
      for (const v of V.list) {
        if (!v.puppet || v.wrecked || v.removed || v.speed > 5 || v.type === 'albatross') continue;
        if (Math.abs(v.pos.x - px) > 12 || Math.abs(v.pos.z - pz) > 12) continue;
        for (const side of v.doorSide ? [v.doorSide] : [1, -1]) {
          const d0 = V._doorPoint(v, side, 0.5, tmp);
          const d = Math.hypot(d0.x - px, d0.z - pz);
          if (d < bestD) {
            bestD = d;
            out = { v, side, x: d0.x, z: d0.z };
          }
        }
      }
      return out;
    }

    _askToEnter(t) {
      const g = this.game;
      const v = t.v;
      const nid = v.puppet.nid;
      const now = Date.now();
      if (this._jack && now - this._jack.at < JACK_MS) return;
      // Another player is driving it: ask for a lift (§7.9).
      const P = this.session.puppets;
      let driver = 0;
      for (const r of P.players.values()) if (r.vnid === nid && r.mode === 5) driver = r.id;
      if (driver) {
        // A gun in hand takes the car (§8.5); otherwise ask for a lift. (A boat can't be taken from its driver,
        // mp-combat.js onJack: always a lift, gun or no gun.)
        const w = g.combat && g.combat.weapon;
        const noJack = v.kind === 'boat';
        if (!noJack && w && w.slot !== 'unarmed' && w.slot !== 'melee' && !w.stun && w.kind !== 'thrown') {
          this._jack = { nid, side: t.side, at: now, lift: false, driver };
          this.session._ev(['jk', nid, t.side || 1]);
          return;
        }
        this._jack = { nid, side: t.side, at: now, lift: true, driver };
        this.session._ev(['rd', nid]);
        g.hud.showToast(noJack ? 'Asking for a lift…' : 'Asking for a lift… (a gun in your hand takes the car instead)');
        return;
      }
      const ent = this.ents.get(nid);
      if ((ent && ent.mine) || (!ent && v.kind !== 'boat')) {
        g.hud.showToast("Can't get in");
        return;
      }
      // Street life someone else's game runs, or a boat another player left (nobody at the helm: at a berth, out on
      // the water): its owner hands it over (event 'jk', below) unless it is wrecked or moving; no answer in time:
      // "Can't get in" (frame). One whose owner has left the world is simply ours to take (the server's tk for an
      // orphan). (A player's own car stays theirs.)
      // A boat's owner may also have let it go already (far away from it and from everyone: mp-session.js
      // _ownedTick); its 'vg' only reached players near the owner, so here it still sits where we last saw it. The
      // server's tk gives us one nobody owns any more and refuses one its owner still has (it answers who), so it is
      // asked first, then the owner (whose own jk to us, after a tk we won, the server drops).
      this._jack = { nid, side: t.side, at: now, lift: false };
      const owner = v.puppet.owner;
      if (!ent) this.session._ev(['tk', 0, 0, nid]);
      if (ent || (owner && P && P.players.has(owner))) this.session._ev(['jk', nid, t.side || 1]);
    }

    /** The id of the player driving this puppet vehicle, or 0. */
    puppetDriver(v) {
      const P = this.session.puppets;
      const nid = v && v.puppet && v.puppet.nid;
      if (!P || !nid) return 0;
      for (const r of P.players.values()) if (r.vnid === nid && r.mode === 5) return r.id;
      return 0;
    }

    /** The driver of the car `vnid` asked for a lift: room in it? (We are its driver.) */
    _rideRequest(from, vnid, flag) {
      const g = this.game;
      const v = this.session.owned.get(vnid);
      if (flag === 0) {
        // They got out.
        const q = this.passengers.get(from);
        if (q && q.nid === vnid) this.passengers.delete(from);
        this._pillions();
        return;
      }
      const spec = v && VH.Vehicle.typeSpec(v.type);
      const seats = spec && spec.seats ? spec.seats : v && v.isBike ? 2 : 4;
      let taken = 1;
      for (const q of this.passengers.values()) if (q.nid === vnid) taken++;
      const ok = !!v && v === g.player.vehicle && !v.wrecked && v.speed < 6 && taken < seats && v.type !== 'tank' && !(v.isBike && !(v.spec && v.spec.pil));
      if (ok) this.passengers.set(from, { nid: vnid, at: Date.now() });
      this.session._ev(['ry', from, vnid, ok ? 1 : 0]);
      this._pillions();
    }

    /** Pillion riders shown on our bike (bikes.js reads mpPillion). */
    _pillions() {
      const g = this.game;
      const P = this.session.puppets;
      for (const v of this.session.owned.values()) {
        let look = null;
        for (const [id, q] of this.passengers) {
          if (q.nid !== v.netId) continue;
          const r = P && P.players.get(id);
          look = r && r.lookObj ? r.lookObj : true;
        }
        if (v.isBike) v.mpPillion = look;
      }
      if (g.player.vehicle && g.player.vehicle.isBike && g.player.passengerOf) g.player.vehicle.mpPillion = true;
    }

    /** The driver answered our request for a lift. */
    _lift(from, vnid, ok) {
      const g = this.game;
      const J = this._jack;
      if (!J || !J.lift || J.nid !== vnid) return;
      this._jack = null;
      const v = this.session.puppets && this.session.puppets.vehicles.get(vnid);
      const p = g.player;
      if (!ok || !v || v.removed) {
        g.hud.showToast(ok ? "Can't get in" : "It's full");
        return;
      }
      // (Asked from the water beside their boat, swim.js: up over its side into the passenger's seat.)
      const swim = p.state === 'swim' && v.kind === 'boat' && p.swim && p.swim.phase === 'swim';
      if (g.vehicles.entering || p.inVehicle || (p.state !== 'ground' && p.state !== 'air' && !swim) || Math.hypot(v.pos.x - p.pos.x, v.pos.z - p.pos.z) > 10) {
        this.session._ev(['rd', vnid, 0]);
        return;
      }
      if (swim) p.swim._leave();
      p.vehicle = v;
      p.state = 'vehicle';
      p.passengerOf = from;
      p.frozen = false;
      p.vel.set(0, 0, 0);
      p.model.setVisible(false);
      if (v.isBike) v.mpPillion = true;
      if (g.vehicles.entry) {
        const d = g.vehicles.entry.door(v, J.side || -1);
        if (d) {
          d.target = 1;
          d.closeIn = 0.6;
        }
      }
      VH.events.emit('vehicle:door', { v, open: false });
      g.hud.showToast('Riding with ' + ((this.session.puppets.players.get(from) || {}).name || 'them') + ' · F to get out');
    }

    /** F as a passenger (vehicles.exitVehicle): out by a free door, never touching their car. */
    exitPassenger(quiet) {
      const g = this.game;
      const p = g.player;
      const v = p.vehicle;
      const nid = v && v.netId;
      p.passengerOf = 0;
      p.vehicle = null;
      if (!v) {
        p.state = 'ground';
        return true;
      }
      if (v.isBike) v.mpPillion = null;
      const ph = g.physics;
      if (v.flying && v.pos.y - ph.groundHeight(v.pos.x, v.pos.z, v.pos.y + 0.5) > 4) {
        // Out of an aircraft in the air: the parachute. (Out of an airliner beside its front door, as he is drawn diving
        // out of it, and with most of its speed, so its low wing passes over him: vehicles.js _jumpOut.)
        const lowWing = !!(VH.AircraftDefs && VH.AircraftDefs[v.type] && VH.AircraftDefs[v.type].wing);
        const side = v.localToWorld(-(v.hx + 1.6), lowWing && v.air && v.air.doorZ !== undefined ? v.air.doorZ : 0, {});
        const keep = lowWing ? 0.8 : 0.35;
        p.state = 'air';
        p.grounded = false;
        p.model.setVisible(true);
        p.pos.set(side.x, v.pos.y - 1, side.z);
        p.prevPos.copy(p.pos);
        p.vel.set(v.vel.x * keep, 0, v.vel.z * keep);
        p._fallStartY = p.pos.y;
        if (p.openParachute) p.openParachute();
      } else {
        const tries = [[-(v.hx + 0.75), 0.2], [v.hx + 0.75, 0.2], [-(v.hx + 0.75), -v.hz * 0.6], [0, -(v.hz + 0.9)], [0, v.hz + 0.9]];
        let spot = null;
        for (const [lx, lz] of tries) {
          const w = v.localToWorld(lx, lz, {});
          const gy = ph.groundHeight(w.x, w.z, v.pos.y + 1.2);
          if (Math.abs(gy - v.pos.y) > 1.2) continue;
          if (ph.overlaps(w.x, w.z, 0.3, gy + 0.3, gy + 1.7)) continue;
          spot = { x: w.x, z: w.z, y: gy, side: Math.sign(lx) || -1 };
          break;
        }
        if (!spot) spot = { x: v.pos.x, z: v.pos.z, y: v.pos.y + v.height + 0.05, side: -1 };
        p.state = 'ground';
        p.model.setVisible(true);
        p.teleport(spot.x, spot.z, v.yaw - Math.PI / 2, spot.y);
        if (v.speed > 9) p.knock(Math.min(35, v.speed * 1.2), 'bail');
        else if (g.vehicles.entry) g.vehicles.entry.exitDoor(v, spot.side);
      }
      if (nid && !quiet) this.session._ev(['rd', nid, 0]);
      return true;
    }

    // --------------------------------------------------------- frame
    frame(dt) {
      if (!this.active) return;
      const g = this.game;
      const now = Date.now();
      // A passenger whose car or driver has gone is put out.
      const p = g.player;
      if (p.passengerOf) {
        const v = p.vehicle;
        const r = this.session.puppets && this.session.puppets.players.get(p.passengerOf);
        if (!v || v.removed || v.wrecked || !v.puppet || !r || (r.ring.n && r.vnid !== v.netId)) this.exitPassenger();
      }
      if (this._jack && now - this._jack.at > JACK_MS) {
        if (!this._jack.lift) g.hud.showToast("Can't get in");
        else g.hud.showToast('No answer');
        this._jack = null;
      }
      this._scanT -= dt;
      if (this._scanT <= 0) {
        this._scanT = 0.5;
        this._refreshOthers();
        this._spotScan();
      }
      this._watchT -= dt;
      if (this._watchT <= 0) {
        this._watchT = 1;
        this._watch(now);
      }
    }

    /**
     * Twice a second: parked spot cars in cells we don't own are netStatic (kinematic to everything but
     * the car we drive: their owner's game moves them); one that something has moved is claimed and
     * streamed as street life (§7.5). In a cell we don't own only the car we drive can have moved it:
     * the owner's game may have no copy of it at all (each keeps its nearest 18), so we claim it
     * ourselves (the server's spot generations settle a race with an owner that does).
     */
    _spotScan() {
      const g = this.game;
      const S = this.session;
      const others = this._others.length > 0;
      for (const v of g.vehicles.list) {
        if (v.role !== 'parked' || v.puppet || v.removed) continue;
        if (v.netId) {
          v.netStatic = false;
          continue;
        }
        const mine = this.owns(v.pos.x, v.pos.z);
        v.netStatic = !mine && others;
        if (!others || !this.online || v === g.player.vehicle) continue;
        const s = S._spotOf(v);
        if (!s || !s._mpId || this._claims.has(s._mpId)) continue;
        const sx = s.x;
        const sz = s.z;
        // Touched: woken by a contact (vehicles.js wakes what it shoves, a puppet included), moved or hit.
        const moved = Math.hypot(v.pos.x - sx, v.pos.z - sz) > 0.4 || !v.sleeping || v.health < 990;
        if (!moved) continue;
        const gen = S.spotGen.get(s._mpId) || 0;
        const ent = this._register(v, 'c', 0);
        if (!ent) continue;
        ent.wait = true; // until the server says the claim is ours
        ent.spotId = s._mpId;
        v.role = 'abandoned';
        v.netStatic = false;
        if (v.fixedSpot) {
          if (v.fixedSpot.v === v) v.fixedSpot.v = null;
          v.fixedSpot = null;
        }
        this._claims.set(s._mpId, { gen, nid: ent.nid, v });
        S._ev(['tk', s._mpId, gen, ent.nid]);
      }
    }

    /** Once a second: puppets nobody streams any more (orphans) go, out of our view (§7.7); stale claims. */
    _watch(now) {
      const g = this.game;
      const me = cellOf(g.player.pos.x, g.player.pos.z);
      const stats = this.session.net && this.session.net.stats;
      for (const ent of Array.from(this.ents.values())) {
        if (ent.mine) continue;
        const o = ent.obj;
        if (o.removed) {
          this._forget(ent);
          continue;
        }
        if (now - ent.heard < SILENT_MS || !this.online) continue;
        if (cellDist(cellOf(o.pos.x, o.pos.z), me) > CELL.cover) continue;
        if (g.isVisible(o.pos.x, o.pos.y + 1, o.pos.z, 3) && Math.hypot(o.pos.x - g.player.pos.x, o.pos.z - g.player.pos.z) < 160) continue;
        if (stats) stats.orphans = (stats.orphans || 0) + 1;
        if (this.orphanLog.length < 20) this.orphanLog.push([ent.nid, ent.kind, ent.owner, ent.D ? ent.D[ent.kind === 'c' ? 6 : 3] : '?', now - ent.heard]);
        this._forget(ent);
        this._removeNow(o);
      }
      for (const [id, c] of this._claims) if (c.v.removed) this._claims.delete(id);
      if (this._stale.length) this._staleWatch(now);
      // Other players' bikes: a pillion only while someone rides along (mp-puppets.js sets it).
      const P = this.session.puppets;
      if (P) {
        for (const v of P.vehicles.values()) {
          if (!v.isBike || !v.mpPillion || v === g.player.vehicle) continue;
          let on = false;
          for (const r of P.players.values()) if (r.mode === 6 && r.vnid === v.netId) on = true;
          if (!on) v.mpPillion = null;
        }
      }
      for (const [id, q] of this.passengers) {
        const r = this.session.puppets && this.session.puppets.players.get(id);
        if (!r || (now - q.at > 3000 && r.ring.n && (r.mode !== 6 || r.vnid !== q.nid))) {
          this.passengers.delete(id);
          this._pillions();
        }
      }
    }

    // ------------------------------------------------------ reconnect
    /**
     * A welcome after a drop (§7.7 Reconnecting): reconcile by nid before anything is sent. `fresh`: a
     * new world or a new id (nothing carries over but our own things, under new nids).
     */
    rewelcome(w, fresh) {
      if (fresh) this._freshAt = Date.now();
      this.cells.clear();
      this._claims.clear();
      this._jack = null;
      this.passengers.clear();
      if (this.game.player.passengerOf) this.exitPassenger(true);
      const listed = new Map();
      const snap = w && w.snap && Array.isArray(w.snap.ents) ? w.snap.ents : [];
      if (!fresh) for (const x of snap) if (Array.isArray(x)) listed.set(x[0], x);
      for (const ent of Array.from(this.ents.values())) {
        const x = listed.get(ent.nid);
        if (ent.mine) {
          if (fresh) {
            // Our own things get nids under our new id; the server hears of them anew.
            this.ents.delete(ent.nid);
            ent.nid = this.session._newNid();
            ent.obj.netId = ent.nid;
            this.ents.set(ent.nid, ent);
            ent.D = null;
            ent.acked = false;
            ent.sentAt = 0;
          } else if (x && x[1] !== this.session.id) {
            this._release(ent.nid); // someone else's now
          } else if (!x) {
            ent.D = null; // the server forgot it: described again (refused with 'r' if its cell isn't ours)
            ent.acked = false;
            ent.sentAt = 0;
          }
          continue;
        }
        if (fresh || !x) {
          this._forget(ent);
          if (fresh && !ent.obj.removed) this._keepStale(ent); // (a server restart: the same things come back under new nids)
          else this._removeNow(ent.obj); // gone meanwhile (or another world's)
          continue;
        }
        ent.owner = x[1];
        ent.heard = Date.now();
      }
      // Listed ones we don't have: their puppets (or ours, if the server still says so).
      for (const [nid, x] of listed) {
        if (this.ents.has(nid)) continue;
        this.descs.set(nid, x[3]);
        if (x[1] === this.session.id) this._take(nid, x[3], x[4]);
        else {
          const ent = this._build(nid, x[3], x[4], x[1]);
          if (ent && ent.obj.puppet) ent.obj.puppet.push(this.session.renderTime(), x[4]);
        }
      }
      this.pendingED.clear();
      this.gx.length = 0;
    }

    /** For tests and the debug overlay. */
    snapshot() {
      let mine = 0;
      let puppets = 0;
      for (const e of this.ents.values()) {
        if (e.mine) mine++;
        else puppets++;
      }
      return { cells: this.cells.size, mine, puppets, orphans: (this.session.net && this.session.net.stats.orphans) || 0 };
    }
  }

  MPWorld.cellOf = cellOf;
  MPWorld.AgentPuppet = AgentPuppet;
  VH.MPWorld = MPWorld;
})();
