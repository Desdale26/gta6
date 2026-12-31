/*
 * mp-puppets.js — other players and their vehicles, as drawn on your screen
 * (VH.MPPuppets, owned by game.mp). docs/dev/MP_DESIGN.md §5.7.
 *
 * Remote players: one rig-only Humanoid each (joints, no meshes), animated
 * with the same state object Jay's updateVisual builds, from the streamed
 * player record. All of them are drawn by one more crowd renderer (max 8):
 * about 14 draw calls for every remote player together. A gun in the hand
 * and a parachute canopy are scene objects placed from the rig's joints.
 * Skydivers (mode 1 with a pose in extra, mode 10 under a canopy) take the
 * same freefall and canopy poses as Jay (skydive.js), blended locally.
 *
 * Remote vehicles: real vehicles of the right type (vehicles.spawn), so they
 * have their own model, lights, siren, horn, damage, doors, engine voice and
 * LOD, with v.puppet set: vehicles.fixedUpdate calls puppet.fixed(v, dt)
 * instead of the physics, which sets the pose from the stream. A puppet is
 * kinematic in car-to-car contacts and never takes damage (vehicles.js).
 *
 * Interpolation: an 8-sample ring per puppet, drawn at renderTime (the
 * server's clock minus ~120 ms): Hermite on position with the sampled
 * velocities, shortest-arc on angles, extrapolated up to 250 ms past the
 * newest sample, snapping on a teleport, a big jump or a gap over 1 s.
 *
 * Name tags are HTML (no draw calls): faded with distance, hidden behind
 * walls by a camera→head ray four times a second.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp, lerp, smoothstep } = VH.math;

  const RING = 8;
  const TAU = Math.PI * 2;
  const EXTRAP = 0.25; // s past the newest sample
  const GAP = 1.0; // s between samples: no smoothing across
  const SEE = 300; // remote bodies drawn to this distance
  const TAG_FULL = 60;
  const TAG_GONE = 150;
  // A gun in the right hand: the hand at the end of the forearm (crowd.js GRIP).
  let GRIP = null;
  const _v = { x: 0, y: 0, z: 0 };

  const angDelta = (a, b) => {
    let d = (b - a) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
  };
  const lerpAng = (a, b, t) => a + angDelta(a, b) * t;
  // Cubic Hermite with velocities (per second) over a span of h seconds.
  const herm = (p0, v0, p1, v1, h, u) => {
    const u2 = u * u;
    const u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * h * v0 + (-2 * u3 + 3 * u2) * p1 + (u3 - u2) * h * v1;
  };

  // ------------------------------------------------------------ samples
  // A player sample: [t, x, y, z, heading, vx, vz, vy, mode, flags, pitch, aimYaw, extra, tp, health, vnid]
  // A vehicle sample: [t, x, y, z, yaw, pitch, roll, vx, vz, vy, steer, throttle, flags, health, e0, e1, e2, e3]
  class Ring {
    constructor(width) {
      this.s = [];
      for (let i = 0; i < RING; i++) this.s.push(new Float64Array(width));
      this.n = 0; // samples held
      this.head = 0; // next write
      this.last = null;
    }

    push() {
      const s = this.s[this.head];
      this.head = (this.head + 1) % RING;
      if (this.n < RING) this.n++;
      this.last = s;
      return s;
    }

    /** The i-th newest (0 = newest). */
    back(i) {
      return this.s[(this.head - 1 - i + RING * 2) % RING];
    }

    clear() {
      this.n = 0;
      this.last = null;
    }

    /**
     * The samples either side of t: { a, b, u } (b null past the newest).
     * Samples arrive in order; an out-of-order one is dropped by the caller.
     */
    around(t, out) {
      if (!this.n) return null;
      let a = this.back(0);
      if (t >= a[0]) {
        out.a = a;
        out.b = null;
        out.u = 0;
        return out;
      }
      for (let i = 1; i < this.n; i++) {
        const prev = this.back(i);
        if (prev[0] <= t) {
          out.a = prev;
          out.b = a;
          out.u = a[0] > prev[0] ? (t - prev[0]) / (a[0] - prev[0]) : 1;
          return out;
        }
        a = prev;
      }
      out.a = a; // older than everything held
      out.b = null;
      out.u = 0;
      return out;
    }
  }

  // ------------------------------------------------------ remote players
  class RemotePlayer {
    constructor(puppets, id, name, look) {
      this.puppets = puppets;
      this.id = id;
      this.name = name;
      this.setLook(look);
      this.rig = new VH.Humanoid({}, { rigOnly: true });
      this.visible = false;
      this._slot = -1;
      this._paletteDirty = true;
      this.ring = new Ring(16);
      this.pos = new THREE.Vector3(0, -500, 0);
      this.heading = 0;
      this.vel = new THREE.Vector3();
      this.mode = 0;
      this.flags = 0;
      this.pitch = 0;
      this.aimYaw = 0;
      this.extra = 0;
      this.health = 100;
      this.vnid = 0;
      this.weapon = 'fists';
      this.heat = 0;
      this.build = '';
      this.lastAt = 0; // capture time of the newest sample
      this.heardAt = 0; // local ms of the newest sample
      this.far = null; // [x, z, heading, mode] beyond the interest range
      this.gun = null;
      this.ragdoll = null;
      this.sky = null; // skydive.js SkyVisual, made the first time they skydive
      this.canopy = null; // skydive.js Canopy
      this._lastMode = 0;
      this._knockT = 0;
      this._recoil = 0;
      this._swing = 0;
      this._tp = -1;
      this._occluded = false;
      this.fade = 1; // 0..1, out when the link is lost
      this.anim = { speed: 0, grounded: true, vy: 0, crouch: 0, aim: 0, reload: 0, climb: -1, pose: null, sprint: false, backwards: false, land: 0, lookPitch: 0, weaponPose: null, recoil: 0, swing: 0, dance: 0, danceStyle: 0, handsUp: 0 };
      // What a bike's or a kart's poseRider reads (vehicles/bikes.js, fleet.js).
      this.rider = { model: this.rig, aiming: false, weaponPose: null, _recoil: 0, aimYaw: 0 };
      this.tag = null;
    }

    setLook(look) {
      this.lookArr = VH.MPProfile.cleanLook(look);
      this.look = VH.MPProfile.crowdLook(this.lookArr);
      this.lookObj = this.look; // (a pillion rider's colours on a bike: mp-world.js)
      this.color = '#' + this.lookArr[2].toString(16).padStart(6, '0');
      this._paletteDirty = true;
    }

    /** A player record P (already unquantised into the ring's layout by push()). */
    push(at, P) {
      if (at < this.lastAt - 1) return; // out of order
      const s = this.ring.push();
      s[0] = at;
      s[1] = P[0] / 100;
      s[2] = P[1] / 100;
      s[3] = P[2] / 100;
      s[4] = P[3] / 1000;
      s[5] = P[4] / 10;
      s[6] = P[5] / 10;
      s[7] = P[6] / 10;
      s[8] = P[7] | 0;
      s[9] = P[8] | 0;
      s[10] = (P[9] || 0) / 1000;
      s[11] = (P[10] || 0) / 1000;
      s[12] = P[16] | 0;
      s[13] = P[15] | 0;
      s[14] = P[12] === undefined ? 100 : P[12];
      s[15] = P[14] | 0;
      if (typeof P[11] === 'string') this.weapon = P[11];
      this.heat = P[17] | 0;
      this.lastAt = at;
      this.heardAt = Date.now();
      this.far = null;
    }
  }

  // ---------------------------------------------------- remote vehicles
  class VehPuppet {
    constructor(puppets, nid, owner, d) {
      this.puppets = puppets;
      this.nid = nid;
      this.owner = owner; // player id
      this.d = d || null; // [nid, type, color, seed, kindBits, spot, gen]
      this.ring = new Ring(18);
      this.lastAt = 0;
      this.heardAt = Date.now();
      this.driven = false;
      this.orphanAt = 0;
      this._wreckShown = false;
      this._vF = 0;
      this._q = null;
    }

    push(at, V) {
      if (at < this.lastAt - 1) return;
      const s = this.ring.push();
      s[0] = at;
      s[1] = V[1] / 100;
      s[2] = V[2] / 100;
      s[3] = V[3] / 100;
      s[4] = V[4] / 1000;
      s[5] = (V[5] || 0) / 1000;
      s[6] = (V[6] || 0) / 1000;
      s[7] = (V[7] || 0) / 10;
      s[8] = (V[8] || 0) / 10;
      s[9] = (V[9] || 0) / 10;
      s[10] = (V[10] || 0) / 1000;
      s[11] = (V[11] || 0) / 100;
      s[12] = V[12] | 0;
      s[13] = V[13] === undefined ? 100 : V[13];
      s[14] = V[14] || 0;
      s[15] = V[15] || 0;
      s[16] = V[16] || 0;
      s[17] = V[17] || 0;
      this.lastAt = at;
      this.heardAt = Date.now();
    }

    /** Seed the ring with where the vehicle stands now (a spot copy turned puppet). */
    hold(v) {
      const s = this.ring.push();
      s.fill(0);
      s[0] = this.puppets.session.renderTime() - 1000;
      s[1] = v.pos.x;
      s[2] = v.pos.y;
      s[3] = v.pos.z;
      s[4] = v.yaw;
      s[5] = v.pitch || 0;
      s[6] = v.roll || 0;
      s[13] = Math.round((v.health || 1000) / 10);
      this.lastAt = s[0];
    }

    /** Instead of the physics, every fixed step (vehicles.js). */
    fixed(v, dt) {
      v.prevPos.copy(v.pos);
      v.prevYaw = v.yaw;
      if (v.prevPitch !== undefined) {
        // (stuntphys.js draws a car far off level from these, blended by the render alpha like the rest.)
        v.prevPitch = v.pitch;
        v.prevRoll = v.roll;
      }
      if (v.prevQ) v.prevQ.copy(v.q);
      const P = this.puppets;
      const r = this.ring.around(P.session.renderTime(), P._around);
      if (!r) return;
      const a = r.a;
      const b = r.b;
      const big = v.kind === 'car' || v.isBike ? 10 : 25;
      let x, y, z, yaw, pitch, roll;
      const n = b || a;
      let vx = n[7];
      let vy = n[9];
      let vz = n[8];
      if (b && b[0] - a[0] < GAP * 1000 && Math.hypot(b[1] - a[1], b[3] - a[3]) < big + Math.hypot(a[7], a[8]) * (b[0] - a[0]) / 1000) {
        const h = (b[0] - a[0]) / 1000;
        const u = r.u;
        x = herm(a[1], a[7], b[1], b[7], h, u);
        y = herm(a[2], a[9], b[2], b[9], h, u);
        z = herm(a[3], a[8], b[3], b[8], h, u);
        yaw = lerpAng(a[4], b[4], u);
        pitch = lerpAng(a[5], b[5], u);
        roll = lerpAng(a[6], b[6], u);
        // (the speed between the two records, too: a car that stopped dead against something was still
        // moving on its way there, and the people it reaches on the way are hit: stage 2, crowd._carCheck)
        vx = a[7] + (b[7] - a[7]) * u;
        vy = a[9] + (b[9] - a[9]) * u;
        vz = a[8] + (b[8] - a[8]) * u;
      } else if (b) {
        const s = r.u < 0.5 ? a : b;
        x = s[1];
        y = s[2];
        z = s[3];
        yaw = s[4];
        pitch = s[5];
        roll = s[6];
      } else {
        // Past the newest sample: carry on along its velocity for a moment, then hold.
        const late = (P.session.renderTime() - a[0]) / 1000;
        const ex = clamp(late, 0, EXTRAP);
        // (Held: not moving any more, whatever the last record said: a boat left drifting is not still doing 7 m/s.)
        if (late > EXTRAP) vx = vy = vz = 0;
        x = a[1] + a[7] * ex;
        y = a[2] + a[9] * ex;
        z = a[3] + a[8] * ex;
        yaw = a[4];
        pitch = a[5];
        roll = a[6];
      }
      v.pos.set(x, y, z);
      v.yaw = yaw;
      v.pitch = pitch;
      v.roll = roll;
      v.vel.set(vx, vy, vz);
      v.steer = n[10];
      v.sleeping = false;
      const fl = n[12];
      const sn = Math.sin(yaw);
      const cs = Math.cos(yaw);
      const vF = vx * sn + vz * cs;
      v.vL = vx * cs - vz * sn;
      v.ax = clamp((vF - this._vF) / Math.max(dt, 1e-3), -30, 30);
      this._vF = vF;
      v.vF = vF;
      v.aL = v.vL * 2;
      v.input.accel = n[11];
      v.input.handbrake = fl & 32 ? 1 : 0;
      v.input.boost = fl & 64 ? 1 : 0;
      v.boostFx = fl & 64 ? 1 : Math.max(0, (v.boostFx || 0) - dt * 3);
      v.braking = !!(fl & 8);
      v.reversing = !!(fl & 16);
      v.lightsOn = !!(fl & 1);
      if (v.isPolice) v.siren = !!(fl & 2);
      v.horn = !!(fl & 4);
      v.grounded = v.kind === 'plane' || v.kind === 'heli' ? !(fl & 1024) : fl & 512 ? true : !!(fl & 512) || v.grounded;
      if (v.siren) v.sirenTime = (v.sirenTime || 0) + dt;
      const hp = n[13] * 10;
      if (Math.abs(hp - v.health) > 5 && !v.wrecked) {
        v.health = hp;
        v.model.setDamage(clamp(1 - hp / 1000, 0, 1) * 0.9);
      }
      v.burning = fl & 128 && !v.wrecked ? Math.max(v.burning || 0, 0.001) : 0;
      if (fl & 256 && !v.wrecked) P._wreck(v);
      // Per kind.
      if (v.kind === 'plane' || v.kind === 'heli') {
        if (!this._q) this._q = new THREE.Euler();
        this._q.set(pitch, yaw, roll, 'YXZ');
        v.q.setFromEuler(this._q);
        v.flying = !!(fl & 1024);
        if (v.kind === 'plane') {
          v.throttle = n[14] / 100;
          v.flaps = n[15] / 100;
          v.gearDown = !!(fl & 2048);
        } else {
          v.rotorRpm = n[14] / 100;
          v.throttle = clamp(0.35 + v.rotorRpm * 0.4, 0, 1) * v.rotorRpm;
        }
        v.rpm = this.driven ? 0.25 + (v.throttle || 0) * 0.75 : Math.max(0, (v.rpm || 0) - 0.01);
        v.altitude = v.pos.y - P.game.physics.groundHeight(v.pos.x, v.pos.z, v.pos.y + 0.5);
        return;
      }
      if (v.kind === 'tank') {
        v.turretYaw = n[14] / 1000;
        v.gunPitch = n[15] / 1000;
      } else if (v.isBike) {
        v.lean = n[14] / 1000;
        v.wheelie = n[15] / 1000;
        v.stoppie = n[16] / 1000;
        v.fallen = n[17] / 100;
        if (v._fallSide === undefined) v._fallSide = 1;
      }
      v.wheelSpin = (v.wheelSpin || 0) + (vF / (v.wheelRadius || 0.33)) * dt;
      if (v._engine) v._engine(dt);
      // The visual suspension of vehicle.js _afterStep (not its fire, which belongs to the owner).
      const pitchT = clamp(-v.ax * 0.011, -0.07, 0.07);
      const rollT = clamp(v.aL * 0.013, -0.075, 0.075);
      v._visPitchV += (90 * (pitchT - v._visPitch) - 12 * v._visPitchV) * dt;
      v._visPitch += v._visPitchV * dt;
      v._visRollV += (90 * (rollT - v._visRoll) - 12 * v._visRollV) * dt;
      v._visRoll += v._visRollV * dt;
    }

    /** A direct hit from us (a bullet, a bat) goes to its owner (stage 2, mp-world.js); crashes and blasts are the owner's own physics. */
    onDamage(v, amount, source, kind, hit) {
      const W = this.puppets.session.world;
      if (!W || source !== 'player' || kind === 'blast' || kind === 'crash' || kind === 'fire' || v.wrecked) return;
      W.sendHit(this.nid, kind, amount, hit || null, v.pos); // (hit: where a rider was struck, and if in the head: combat.js)
    }
  }

  // ------------------------------------------------------------ the lot
  class MPPuppets {
    constructor(session) {
      this.session = session;
      this.game = session.game;
      this.players = new Map(); // id → RemotePlayer
      this.vehicles = new Map(); // nid → vehicle with .puppet
      this._list = []; // the players to draw this frame (reused)
      this._around = { a: null, b: null, u: 0 };
      this._s = new Float64Array(16);
      this._cam = new THREE.Vector3();
      this._head = new THREE.Vector3();
      this._tagT = 0;
      if (!GRIP) GRIP = new THREE.Matrix4().compose(new THREE.Vector3(0, -0.31, 0.03), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), new THREE.Vector3(1, 1, 1));
      this.renderer = new VH.Crowd.Renderer(this.game.scene, 8);
      for (const m of this.renderer.meshes) m.mesh.name = 'mp:' + m.name;
      this.tagBox = VH.util.el('div', 'mp-tags');
      document.body.append(this.tagBox);
    }

    // ------------------------------------------------------- players
    addPlayer(id, name, look, muteTag) {
      let r = this.players.get(id);
      if (r) {
        if (typeof muteTag === 'string' && muteTag) r.muteTag = muteTag;
        r.name = name;
        r.setLook(look);
        r.ring.clear();
        r.lastAt = 0;
        this._tagText(r, true);
        return r;
      }
      r = new RemotePlayer(this, id, name, look);
      if (typeof muteTag === 'string' && muteTag) r.muteTag = muteTag; // the server's mute tag (mp-session isMuted)
      r.tag = VH.util.el('div', 'mp-tag');
      r.tagName = VH.util.el('span', 'mp-tag-name', name);
      r.tagNote = VH.util.el('span', 'mp-tag-note', '');
      r.tag.append(r.tagName, r.tagNote);
      r.tag.style.setProperty('--mp-col', r.color);
      this.tagBox.append(r.tag);
      this.players.set(id, r);
      this._tagText(r, true);
      return r;
    }

    removePlayer(id) {
      const r = this.players.get(id);
      if (!r) return;
      this._dropGun(r);
      this._dropCanopy(r);
      if (r.tag) r.tag.remove();
      this.players.delete(id);
      // Their vehicles stay where they were left for a while (someone may be looking).
      const now = Date.now();
      for (const v of this.vehicles.values()) if (v.puppet.owner === id) v.puppet.orphanAt = now;
    }

    rename(id, name) {
      const r = this.players.get(id);
      if (!r) return;
      r.name = name;
      this._tagText(r, true);
    }

    // ------------------------------------------------------ vehicles
    /** A vehicle record from player `id`. Builds the puppet when its descriptor is known. */
    vehicleRecord(id, at, V, d) {
      const nid = V[0];
      let v = this.vehicles.get(nid);
      if (!v) {
        const D = d || this.session.descriptors.get(nid);
        if (!D) return null; // its descriptor comes with it (or soon after)
        v = this.spawnFromD(D, id, V);
        if (!v) return null;
      }
      v.puppet.owner = id;
      v.puppet.orphanAt = 0;
      v.puppet.push(at, V);
      return v;
    }

    /** A puppet built from a descriptor, at the first record's place (or the spot's). */
    spawnFromD(D, owner, V) {
      const nid = D[0];
      const type = D[1];
      if (!VH.Vehicle.typeSpec(type)) return null;
      const g = this.game;
      let x;
      let z;
      let yaw;
      let y;
      if (V) {
        x = V[1] / 100;
        y = V[2] / 100;
        z = V[3] / 100;
        yaw = V[4] / 1000;
      } else {
        const s = this.session.spotById(D[5]);
        if (!s) return null;
        x = s.x;
        z = s.z;
        yaw = s.yaw !== undefined ? s.yaw : s.heading || 0;
        y = s.y;
      }
      const v = g.vehicles.spawn(type, x, z, yaw, { color: D[2], seed: D[3] || undefined, persistent: true, role: 'remote', y });
      if (VH.Tuning && typeof D[4] === 'number' && D[4] >> 1) VH.Tuning.lookOnline(v, D[4] >> 1, D[2]); // (its tuned look: tuning.js)
      this.adopt(v, nid, owner, D);
      // A kerb spot's twin: the puppet stands in it (the spot stays filled while it exists).
      const s = D[5] ? this.session.spotById(D[5]) : null;
      if (s && s.road && !s.vehicle) {
        s.vehicle = v;
        v.spot = s;
      }
      return v;
    }

    /** Make a vehicle the puppet of nid: the same object, the same place (nothing pops). */
    adopt(v, nid, owner, D) {
      const pp = new VehPuppet(this, nid, owner, D);
      v.puppet = pp;
      v.driver = null;
      v.controller = null;
      v.role = 'remote';
      v.persistent = true;
      v.keep = false;
      v.sleeping = false;
      v.netId = nid;
      if (v.fixedSpot) {
        // Off its fixed spot: the spot refills by its own rule once nothing stands there.
        if (v.fixedSpot.v === v) v.fixedSpot.v = null;
        v.fixedSpot = null;
      }
      pp.hold(v);
      this.vehicles.set(nid, v);
      return v;
    }

    removeVehicle(nid) {
      const v = this.vehicles.get(nid);
      if (!v) return;
      this.vehicles.delete(nid);
      for (const r of this.players.values()) if (r.vnid === nid) r.vnid = 0;
      if (!v.removed) this.game.vehicles.remove(v);
    }

    _wreck(v) {
      v.wrecked = true;
      v.burning = 0;
      v.health = 0;
      v.siren = false;
      v.model.setDamage(1);
      v.model.setHeadlights(false);
      v.model.setBrake(false);
      if (v.isPolice) v.model.setSiren(null);
    }

    // ------------------------------------------------------- the frame
    /** Interpolate, pose and draw every remote player; place the tags. */
    update(dt, withTags) {
      const g = this.game;
      const S = this.session;
      const rt = S.renderTime();
      const cam = g.renderer.camera.position;
      const list = this._list;
      list.length = 0;
      const now = Date.now();
      for (const r of this.players.values()) {
        const lost = S.net && S.net.phase === 'lost';
        // The link is down: freeze after 1 s, fade out after 3 s.
        const silent = (now - r.heardAt) / 1000;
        r.fade = lost && silent > 3 ? Math.max(0, r.fade - dt * 2) : Math.min(1, r.fade + dt * 4);
        if (!r.ring.n) {
          r.visible = false;
          this._hideExtras(r);
          continue;
        }
        this._sample(r, rt, lost && silent > 1);
        const d = Math.hypot(r.pos.x - cam.x, r.pos.z - cam.z);
        const hidden = r.mode === 9 || r.fade < 0.05 || d > SEE;
        if (hidden) {
          r.visible = false;
          this._hideExtras(r);
          continue;
        }
        this._pose(r, dt, d);
        if (r.visible) list.push(r);
      }
      this.renderer.draw(list);
      if (withTags !== false) this._tags(dt);
      else this.tagBox.style.display = 'none';
      // Vehicles of players who left: gone after 30 s, once nobody near can see them.
      for (const [nid, v] of this.vehicles) {
        const pp = v.puppet;
        if (!pp.orphanAt || now - pp.orphanAt < 30000) continue;
        const d = Math.hypot(v.pos.x - g.player.pos.x, v.pos.z - g.player.pos.z);
        if (d > 150 || !g.isVisible(v.pos.x, v.pos.y + 1, v.pos.z, 4)) this.removeVehicle(nid);
      }
    }

    /** The interpolated state of a remote player at render time. */
    _sample(r, rt, freeze) {
      const ar = r.ring.around(freeze ? r.lastAt : rt, this._around);
      const a = ar.a;
      const b = ar.b;
      const n = b || a;
      let x, y, z, h;
      if (b && b[13] === a[13] && b[0] - a[0] < GAP * 1000 && Math.hypot(b[1] - a[1], b[3] - a[3]) < 5 + Math.hypot(a[5], a[6]) * (b[0] - a[0]) / 1000) {
        const span = (b[0] - a[0]) / 1000;
        x = herm(a[1], a[5], b[1], b[5], span, ar.u);
        y = herm(a[2], a[7], b[2], b[7], span, ar.u);
        z = herm(a[3], a[6], b[3], b[6], span, ar.u);
        h = lerpAng(a[4], b[4], ar.u);
      } else if (b) {
        const s = ar.u < 0.5 ? a : b;
        x = s[1];
        y = s[2];
        z = s[3];
        h = s[4];
      } else {
        const ex = freeze ? 0 : clamp((rt - a[0]) / 1000, 0, EXTRAP);
        const mv = a[8] === 0 || a[8] === 1 || a[8] === 10;
        x = a[1] + (mv ? a[5] * ex : 0);
        y = a[2] + (mv && a[8] !== 0 ? a[7] * ex : 0);
        z = a[3] + (mv ? a[6] * ex : 0);
        h = a[4];
      }
      // A teleport (the counter went up): a puff of dust where they went.
      if (r._tp !== n[13]) {
        if (r._tp >= 0 && this.game.fx && this.game.fx.dust) this.game.fx.dust(n[1], n[2] + 0.1, n[3], 8);
        r._tp = n[13];
        if (r.ragdoll) r.ragdoll = null;
        if (r.sky) r.sky.reset();
      }
      // Feet on the ground (no floating on stairs) when walking.
      if (n[8] === 0) {
        const gy = this.game.physics.groundHeight(x, z, y + 0.5);
        if (Math.abs(gy - y) < 0.3) y = gy;
      }
      r.pos.set(x, y, z);
      r.heading = h;
      r.vel.set(n[5], n[7], n[6]);
      r.mode = n[8];
      r.flags = n[9];
      r.pitch = n[10];
      r.aimYaw = n[11];
      r.extra = n[12];
      r.health = n[14];
      r.vnid = n[15];
      // Knocked about in a skydive (mp-session.js: the one record that carries it): the tumble or the swing.
      if (n[9] & 8192 && r._knockAt !== n[0]) {
        r._knockAt = n[0];
        if (r.sky && (r.mode === 1 || r.mode === 10)) r.sky.knock(n[9] & 16384 ? -1 : 1);
      }
    }

    _pose(r, dt, dist) {
      const g = this.game;
      const rig = r.rig;
      const root = rig.root;
      const fl = r.flags;
      const an = r.anim;
      const pose = r.weapon && r.weapon !== 'fists' && VH.Combat ? VH.Combat.poseFor(VH.Combat.def(r.weapon)) : null;
      // In (or on) a vehicle: hidden in a car, posed on a bike or an open seat.
      if (r.mode === 5 || r.mode === 6) {
        const v = r.vnid ? this.vehicles.get(r.vnid) : null;
        if (v && r.mode === 5) v.puppet.driven = true; // (a passenger's record leaves it as the driver's says)
        r._lastMode = r.mode; // (so a bail-out from here tumbles out of the door: _skyPose)
        this._dropCanopy(r);
        if (r.mode === 6) {
          // Riding along (stage 2): inside a car, on the back of a bike as its pillion, in an open boat's passenger
          // seat (on the driver's screen too, where the boat is not a puppet but ours).
          if (v && v.isBike) v.mpPillion = r.look || true;
          const ov = v || (r.vnid ? this.session.owned.get(r.vnid) : null);
          if (ov && ov.posePassenger && !ov.removed) {
            root.visible = true;
            ov.posePassenger(r.rider, dt);
            if (root.visible) {
              root.scale.set(1, 1, 1);
              root.updateMatrixWorld(true);
              r.visible = true;
              this._hideExtras(r);
              return;
            }
          }
          r.visible = false;
          this._hideExtras(r);
          return;
        }
        if (!v || !v.poseRider || v.removed) {
          r.visible = false;
          this._hideExtras(r);
          return;
        }
        const R = r.rider;
        R.aiming = !!(fl & 4);
        R.weaponPose = pose;
        R.aimYaw = r.aimYaw;
        if (fl & 8) R._recoil = 1;
        root.visible = true;
        v.poseRider(R, dt, r.pitch);
        if (!root.visible) {
          r.visible = false;
          this._hideExtras(r);
          return;
        }
        root.scale.set(1, 1, 1);
        root.updateMatrixWorld(true);
        r.visible = true;
        this._holdGun(r, dist, R.aiming);
        return;
      }
      for (const v of this.vehicles.values()) if (v.puppet.owner === r.id) v.puppet.driven = false;
      r.visible = true;
      root.position.copy(r.pos);
      // Knocked or out: thrown as a ragdoll (off a bike, or down for good), else a fall and back up.
      if (r.mode === 4 || (r.mode === 3 && fl & 512)) {
        if (!r.ragdoll && VH.Ragdoll) {
          root.rotation.set(0, r.heading, 0);
          root.updateMatrixWorld(true);
          r.ragdoll = new VH.Ragdoll(rig, g.physics, { vx: r.vel.x, vy: Math.min(r.vel.y, 4), vz: r.vel.z, hit: null });
        }
        if (r.ragdoll) {
          if (!r.ragdoll.settled) r.ragdoll.step(dt);
          r.ragdoll.apply(rig);
          root.updateMatrixWorld(true);
          this._hideExtras(r);
          return;
        }
      }
      if (r.ragdoll) r.ragdoll = null;
      if (r.mode === 3) {
        r._knockT += dt;
        const t = r._knockT;
        const down = smoothstep(0, 0.35, t) * (1 - smoothstep(1.6, 2.1, t));
        root.rotation.set(-1.45 * down, r.heading, 0);
        root.position.y += 0.15 * down;
      } else {
        r._knockT = 0;
        root.rotation.set(0, r.heading, 0);
      }
      const hs = Math.hypot(r.vel.x, r.vel.z);
      const aiming = !!(fl & 4);
      if (fl & 8) r._recoil = 1;
      if (fl & 16) r._swing = 1;
      an.speed = r.mode === 2 || r.mode === 3 || r.mode === 8 ? 0 : hs;
      an.grounded = r.mode === 0 || r.mode === 2 || r.mode === 8;
      an.vy = r.mode === 3 ? -4 : r.vel.y;
      an.crouch = fl & 1 ? 1 : 0;
      an.aim = aiming ? 1 : r._recoil > 0.3 && pose ? 0.9 : 0;
      an.reload = fl & 32 ? 0.5 : 0;
      an.climb = r.mode === 2 ? clamp(r.extra / 100, 0, 1) : -1;
      an.sprint = !!(fl & 2);
      an.backwards = aiming && r.vel.x * Math.sin(r.heading) + r.vel.z * Math.cos(r.heading) < -0.3;
      an.lookPitch = r.pitch;
      an.weaponPose = pose;
      an.recoil = r._recoil;
      an.swing = r._swing;
      an.dance = fl & 1024 ? 1 : 0;
      an.danceStyle = fl & 1024 ? r.extra : 0;
      an.beat = fl & 1024 ? (Date.now() / 1000) * (124 / 60) : undefined;
      an.handsUp = fl & 2048 ? 1 : 0;
      an.sky = this._skyPose(r, dt);
      // Swimming (swim.js, flag 32768): the crawl or treading water, the body tilted along the surface.
      const swim = fl & 32768 && VH.Swim ? r._swim || (r._swim = VH.Swim.remoteState()) : null;
      if (swim) VH.Swim.remotePose(swim, an, hs, dt);
      else an.swim = null;
      rig.animate(dt, an);
      if (swim) VH.Swim.remoteRoot(swim, root, r.pos, r.heading);
      if (r._recoil > 0) r._recoil = Math.max(0, r._recoil - dt * 9);
      if (r._swing > 0) r._swing = Math.max(0, r._swing - dt * 3.2);
      if (an.sky) r.sky.applyRoot(root, r.pos, r.heading);
      root.updateMatrixWorld(true);
      this._holdGun(r, dist, aiming);
      this._canopy(r, dt);
      this._wings(r);
    }

    /** The weapon in the right hand (built once per weapon change, shared geometry). */
    _holdGun(r, dist, aiming) {
      const w = r.weapon;
      const def = w && VH.Combat ? VH.Combat.def(w) : null;
      const show = def && def.slot !== 'unarmed' && dist < 70 && VH.WeaponModels && r.mode !== 3 && r.mode !== 4;
      if (!show) {
        if (r.gun) r.gun.visible = false;
        return;
      }
      if (!r.gun || r.gun.userData.mpId !== w) {
        this._dropGun(r);
        r.gun = VH.WeaponModels.build(w);
        if (!r.gun) return;
        r.gun.userData.mpId = w;
        r.gun.matrixAutoUpdate = false;
        r.gun.traverse((o) => {
          if (o.isMesh) o.castShadow = false;
        });
        this.game.scene.add(r.gun);
      }
      r.gun.visible = true;
      r.gun.matrix.multiplyMatrices(r.rig.joints.elbowR.matrixWorld, GRIP);
      r.gun.matrixWorldNeedsUpdate = true;
    }

    _dropGun(r) {
      if (!r.gun) return;
      this.game.scene.remove(r.gun);
      r.gun = null;
    }

    /**
     * A skydiver's pose weights (skydive.js): freefall is mode 1 with the dive and bank in extra,
     * the canopy mode 10 with its steering and brakes (an older game sends 0: held straight).
     * Returns the pose for Humanoid.animate, or null.
     */
    _skyPose(r, dt) {
      const free = r.mode === 1 && r.extra > 0;
      const open = r.mode === 10;
      const was = r._lastMode;
      r._lastMode = r.mode;
      if (r.mode === 3 || r.mode === 4) {
        if (r.sky) r.sky.reset(); // (knocked out of the sky: the knock-down pose has the body)
        return null;
      }
      if (!free && !open && !(r.sky && r.sky.active)) return null;
      if (!r.sky) {
        r.sky = new VH.Skydive.SkyVisual();
        r.skyT = { sky: false, open: false, dive: 0, bank: 0, steer: 0, brake: 0, hSpeed: 0, vy: 0, bail: false };
        r.skyW = { a: 0, b: 0 };
        r.wingW = { a: 0, b: 0 };
        r.wingK = 0;
      }
      const t = r.skyT;
      VH.Skydive.unpackWire(r.extra, r.skyW);
      // Wings spread (wingsuit.js: over the skydive's range): its flight path and bank, the wings opening out.
      const wing = free && VH.Wingsuit ? VH.Wingsuit.unpackWire(r.extra, r.wingW) : false;
      r.wingK = VH.math.damp(r.wingK, wing ? 1 : 0, 5, dt);
      t.wing = r.wingK > 0.02 ? r.wingK : 0;
      t.gam = wing ? r.wingW.a : -0.38;
      t.roll = wing ? r.wingW.b : 0;
      t.sky = free || open;
      t.open = open;
      t.dive = free ? r.skyW.a : 0;
      t.bank = free ? r.skyW.b : 0;
      t.steer = open ? r.skyW.a : 0;
      t.brake = open ? Math.max(0, r.skyW.b) : 0;
      t.hSpeed = Math.hypot(r.vel.x, r.vel.z);
      t.vy = r.vel.y;
      // Straight out of an aircraft: the tumble.
      t.bail = (free || open) && (was === 5 || was === 6);
      r.sky.update(dt, t);
      return r.sky.active ? r.sky.pose : null;
    }

    /** Their canopy (skydive.js, in their colour): opening, flying, steering and stowing as they do. */
    _canopy(r, dt) {
      const sv = r.sky;
      const ch = sv && sv.chute;
      const show = !!ch && (ch.pilot > 0.01 || ch.stream > 0.01);
      if (!show) {
        if (r.canopy) r.canopy.setVisible(false);
        return;
      }
      if (!r.canopy) r.canopy = new VH.Skydive.Canopy(this.game.scene, VH.Skydive.paletteFor(r.lookArr[2]));
      const J = r.rig.joints;
      const c = _cv;
      c.shL.setFromMatrixPosition(J.shoulderL.matrixWorld);
      c.shR.setFromMatrixPosition(J.shoulderR.matrixWorld);
      J.elbowL.localToWorld(c.haL.set(0, -0.3, 0));
      J.elbowR.localToWorld(c.haR.set(0, -0.3, 0));
      J.spine.localToWorld(c.pack.set(0, 0.28, -0.22));
      c.org.addVectors(c.shL, c.shR).multiplyScalar(0.5);
      c.org.y += 0.3;
      sv.canopyQuat(r.heading, c.q);
      r.canopy.update(dt, ch, c.org, c.q, c.pack, c.shL, c.shR, c.haL, c.haR);
    }

    /** Their wingsuit's wings (wingsuit.js), stretched over the posed body. */
    _wings(r) {
      const k = r.sky && r.sky.active ? r.sky.wing : 0;
      if (k < 0.02 || !VH.Wingsuit) {
        if (r.wings) r.wings.setVisible(false);
        return;
      }
      if (!r.wings) r.wings = new VH.Wingsuit.Membrane(this.game.scene);
      r.wings.update(r.rig, k, r.sky.wind, r.sky.time);
    }

    _dropCanopy(r) {
      if (r.sky) r.sky.reset();
      if (r.wings) {
        r.wings.dispose();
        r.wings = null;
      }
      if (!r.canopy) return;
      r.canopy.dispose();
      r.canopy = null;
    }

    _hideExtras(r) {
      if (r.gun) r.gun.visible = false;
      if (r.canopy) r.canopy.setVisible(false);
      if (r.wings) r.wings.setVisible(false);
    }

    // ------------------------------------------------------- name tags
    _tagText(r, force) {
      const S = this.session;
      const fl = r.flags;
      let note = '';
      if (fl & 128) note = '…';
      else if (fl & (64 | 4096)) note = '(away)';
      if (r.mode === 9) note = '· on a ride';
      else if (r.mode === 8 && !note) note = '· busy'; // (held by a stall, a shop card …: can't be hurt, §8.2)
      if (S.isMuted && S.isMuted(r.id)) note += ' 🔇';
      if (fl & 256) note = '🛡 ' + note;
      if (r.heat > 0) note += ' ' + '★'.repeat(Math.min(5, r.heat)); // wanted (stage 3)
      const key = r.name + '|' + note;
      if (!force && key === r._tagKey) return;
      r._tagKey = key;
      r.tagName.textContent = r.name;
      r.tagNote.textContent = note;
    }

    _tags(dt) {
      const g = this.game;
      const cam = g.renderer.camera;
      const camPos = cam.position;
      const box = this.tagBox;
      box.style.display = '';
      const W = g.renderer.width || window.innerWidth;
      const H = g.renderer.height || window.innerHeight;
      // Walls: a camera→head ray four times a second.
      this._tagT -= dt;
      const rays = this._tagT <= 0;
      if (rays) this._tagT = 0.25;
      for (const r of this.players.values()) {
        const el = r.tag;
        let op = 0;
        if (r.ring.n && r.fade > 0.05) {
          const v = r.mode === 5 || r.mode === 6 ? this.vehicles.get(r.vnid) : null;
          const head = this._head;
          if (v) head.set(v.renderPos.x, v.renderPos.y + (v.height || 1.5) + 0.6, v.renderPos.z);
          else if (r.visible) {
            const hj = r.rig.joints.head || r.rig.headGroup;
            head.setFromMatrixPosition(hj.matrixWorld);
            head.y += 0.42;
          } else head.set(r.pos.x, r.pos.y + 2.2, r.pos.z);
          const d = head.distanceTo(camPos);
          op = d < TAG_FULL ? 1 : 1 - smoothstep(TAG_FULL, TAG_GONE, d);
          if (op > 0 && rays) {
            const dx = head.x - camPos.x;
            const dy = head.y - camPos.y;
            const dz = head.z - camPos.z;
            const l = Math.hypot(dx, dy, dz) || 1;
            const hit = g.physics.raycast(camPos.x, camPos.y, camPos.z, dx / l, dy / l, dz / l, Math.max(0, l - 0.6), { flags: VH.COLLIDE.CAMERA });
            r._occluded = !!hit;
          }
          if (r._occluded) op = 0;
          if (op > 0) {
            const p = this._cam.copy(head).project(cam);
            if (p.z > 1 || p.x < -1.1 || p.x > 1.1 || p.y < -1.1 || p.y > 1.1) op = 0;
            else {
              const sx = Math.round((p.x * 0.5 + 0.5) * W);
              const sy = Math.round((-p.y * 0.5 + 0.5) * H);
              const tr = 'translate(' + sx + 'px,' + sy + 'px)';
              if (tr !== r._tagTr) {
                r._tagTr = tr;
                el.style.transform = tr;
              }
            }
          }
          op *= r.fade;
        }
        const o = Math.round(op * 20) / 20;
        if (o !== r._tagOp) {
          r._tagOp = o;
          el.style.opacity = String(o);
          el.style.visibility = o > 0 ? 'visible' : 'hidden';
        }
        this._tagText(r);
      }
    }

    // ------------------------------------------------------- clean up
    dispose() {
      for (const r of this.players.values()) {
        this._dropGun(r);
        this._dropCanopy(r);
      }
      this.players.clear();
      for (const nid of Array.from(this.vehicles.keys())) this.removeVehicle(nid);
      for (const m of this.renderer.meshes) {
        this.game.scene.remove(m.mesh);
        m.mesh.geometry.dispose();
        m.mesh.dispose && m.mesh.dispose();
      }
      this.renderer.material.dispose();
      this.renderer.meshes.length = 0;
      this.tagBox.remove();
    }
  }

  // Scratch vectors for placing a canopy (no allocation per frame).
  const _cv = {
    shL: new THREE.Vector3(), shR: new THREE.Vector3(), haL: new THREE.Vector3(), haR: new THREE.Vector3(),
    pack: new THREE.Vector3(), org: new THREE.Vector3(), q: new THREE.Quaternion(),
  };

  MPPuppets.RemotePlayer = RemotePlayer;
  MPPuppets.VehPuppet = VehPuppet;
  VH.MPPuppets = MPPuppets;
})();
