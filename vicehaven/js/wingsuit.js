/*
 * wingsuit.js — the wingsuit (VH.Wingsuit): its flight, its look and its place on the wire.
 *
 * A wingsuit flight is a skydive (player.parachute) with the wings spread (c.wing). The
 * parachute key still opens the canopy from it (the wings fold as it comes out), and the
 * wingsuit key folds them back into an ordinary freefall.
 *
 *   WS           the numbers: a hands-off glide of about 3.2:1 at 180 km/h (held slow with S,
 *                nearer 4.4:1 at 155 km/h), 150 km/h slow, 220 km/h in a dive, a flare that
 *                trades the speed back for height
 *   step()       one step of the flight (player.js _skyStep hands it over): W dives, S
 *                flares, A/D roll and the roll turns him. The flight path can only be held
 *                as flat as the speed allows (slow down and it sinks; fast, it can climb
 *                for a moment), and every turn bleeds a little speed.
 *   probe()      how close he is to the ground, a wall or a roof (a ray a step, round
 *                forward, left and right): the whoosh, the camera, the proximity bonus
 *   Membrane     the wings themselves: the arm wings from wrist to hip and the tail wing
 *                between the legs, drawn from the joints every frame (one mesh, one draw
 *                call, about a dozen triangles; made once and reused)
 *   packWire     the flight on the wire (P[16] in mode 1, above the skydive's own range so an
 *                older game shows a plain freefall)
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp, damp, smoothstep, lerp } = VH.math;

  const G = 9.81;
  const WS = {
    ratio: 3.2, //       best glide hands off (forward : down; a sink of 15 m/s; held slow with S it stretches flatter still)
    vCruise: 50, //      m/s at that glide (180 km/h)
    gDive: -0.62, //     the flight path held in a full dive (about -35 degrees)...
    vDive: 62, //        ... and how fast it tops out there (220 km/h: steeper than its best glide the suit flies less cleanly)
    gFlare: 0.32, //     ... and pulled up in a full flare (climbing, while the speed lasts)
    vSlow: 25, //        below this he is barely flying: the path drops away
    vStall: 40, //       the flattest he can hold is the best glide from here up...
    vFlare: 55, //       ... and a climb from here (200 km/h)
    rollMax: 0.95, //    rad of bank at full A/D
    turnK: 3.0, //       how hard a bank turns him (x the real coordinated-turn rate: a game's quickness)
    spread: 0.5, //      s to spread the wings (or fold them)
    pitchRate: 1.25, //  rad/s the flight path can change at speed
    lowFold: 4, //       m above the ground: too low to spread them
    crash: 11, //        m/s into a wall (square on) that knocks him out of the sky: player.js _wingCrash
  };
  WS.gNeutral = -Math.atan(1 / WS.ratio);
  WS.kDrag = (G * Math.sin(-WS.gNeutral)) / (WS.vCruise * WS.vCruise);
  WS.kDive = (G * Math.sin(-WS.gDive)) / (WS.vDive * WS.vDive); // (the drag in a full dive: kDrag there would run on to 250 km/h)
  WS.kFree = G / (53 * 53); // (a belly-down freefall's drag: skydive.js vtBelly)

  /** The flattest path he can hold at speed V (rad; negative is down). */
  function maxPath(V) {
    if (V < WS.vStall) return lerp(-1.1, WS.gNeutral, smoothstep(WS.vSlow, WS.vStall, V));
    return lerp(WS.gNeutral, WS.gFlare, smoothstep(WS.vStall, WS.vFlare, V));
  }

  /** A fresh wing state on a skydive (c.wing): spread from whatever he is doing now. */
  function create(p) {
    const hs = Math.hypot(p.vel.x, p.vel.z);
    return {
      on: true, k: 0, pitch: 0, roll: 0, rollV: 0,
      psi: hs > 4 ? Math.atan2(p.vel.x, p.vel.z) : p.heading,
      gam: Math.atan2(p.vel.y, Math.max(0.1, hs)),
      V: Math.hypot(hs, p.vel.y),
      prox: 0, near: 99, probeN: 0, t: 0, top: 0,
    };
  }

  /**
   * One step of wingsuit flight. move/mag: the keys (x roll, y pitch: forward dives), ctl 0..1 how
   * much he has the keys (out of a door, knocked about). Sets p.vel and p.heading.
   */
  function step(p, c, dt, move, mag, ctl) {
    const w = c.wing;
    w.t += dt;
    w.k = Math.min(1, w.k + dt / WS.spread);
    const ix = mag > 0.05 ? move.x * ctl : 0;
    const iy = mag > 0.05 ? move.y * ctl : 0;
    w.pitch = damp(w.pitch, iy, 4.5, dt);
    // The roll: a quick, slightly springy bank (it settles a touch past where it is held, then back).
    const rollT = ix * WS.rollMax;
    w.rollV += ((rollT - w.roll) * 34 - w.rollV * 9.5) * dt;
    w.roll += w.rollV * dt;
    // Where he is going now (a wall, a knock or the ground may have changed it since the last step).
    const vx = p.vel.x;
    const vy = p.vel.y;
    const vz = p.vel.z;
    const hs = Math.hypot(vx, vz);
    let V = Math.hypot(hs, vy);
    let gam = Math.atan2(vy, Math.max(0.1, hs));
    let psi = hs > 3 ? Math.atan2(vx, vz) : w.psi;
    // The path he is asking for, no flatter than the speed allows; half spread, the wings only half fly.
    const want = w.pitch >= 0 ? lerp(WS.gNeutral, WS.gDive, w.pitch) : lerp(WS.gNeutral, WS.gFlare, -w.pitch);
    const k = w.k;
    const target = lerp(-1.35, Math.min(want, maxPath(V)), k);
    const rate = WS.pitchRate * lerp(0.45, 1, smoothstep(12, 42, V)) * (target < gam ? 1.15 : 1);
    gam += clamp(target - gam, -rate * dt, rate * dt);
    // Speed: gravity along the path, against the air (more of it in a bank and the steeper he dives, the freefall's while spreading).
    const kWing = lerp(WS.kDrag, WS.kDive, clamp((WS.gNeutral - gam) / (WS.gNeutral - WS.gDive), 0, 1));
    const drag = lerp(WS.kFree, kWing, k) * (1 + 0.25 * w.roll * w.roll);
    V = Math.max(4, V + (-G * Math.sin(gam) - drag * V * V) * dt);
    // Turning: the bank turns him, more slowly the faster he goes (a coordinated turn, quickened).
    psi -= (WS.turnK * G * Math.tan(clamp(w.roll, -1.2, 1.2)) / Math.max(18, V)) * k * dt; // (right is a falling heading)
    w.psi = psi;
    w.gam = gam;
    w.V = V;
    w.top = Math.max(w.top, V);
    const ch = Math.cos(gam);
    p.vel.set(Math.sin(psi) * ch * V, Math.sin(gam) * V, Math.cos(psi) * ch * V);
    p.heading = psi;
  }

  /** The nearest thing round him (one ray a step, in turn ahead, left and right) and the ground below: w.prox 0..1, w.near m. */
  function probe(p, w) {
    const ph = p.physics;
    const V = Math.max(1, Math.hypot(p.vel.x, p.vel.y, p.vel.z));
    const fx = p.vel.x / V;
    const fy = p.vel.y / V;
    const fz = p.vel.z / V;
    const n = w.probeN++ % 3;
    const y = p.pos.y + 0.6;
    let d = 99;
    if (n === 0) {
      const hit = ph.raycast(p.pos.x, y, p.pos.z, fx, fy, fz, 36, { flags: VH.COLLIDE.SOLID, ground: true });
      if (hit) d = hit.t * 0.55; // (straight ahead counts double: it is coming)
      w.dAhead = d;
    } else {
      // Square to the flight, level: left, then right.
      const hl = Math.hypot(fx, fz) || 1;
      const s = n === 1 ? 1 : -1;
      const hit = ph.raycast(p.pos.x, y, p.pos.z, (fz / hl) * s, 0, (-fx / hl) * s, 14, { flags: VH.COLLIDE.SOLID, ground: false });
      if (hit) d = hit.t;
      if (n === 1) w.dLeft = d;
      else w.dRight = d;
    }
    const near = Math.min(w.dAhead === undefined ? 99 : w.dAhead, w.dLeft === undefined ? 99 : w.dLeft, w.dRight === undefined ? 99 : w.dRight, Math.max(0, p.skyAgl - 0.8));
    w.near = near;
    w.prox = 1 - smoothstep(2.5, 22, near);
    return near;
  }

  // ------------------------------------------------------------ the wings
  // Vertex layout (positions written every frame): arm wing L [S E W T H], arm wing R [S E W T H],
  // tail [C KL AL M AR KR]: 16 points.
  const NV = 16;
  const TRIS = [
    // arm wings: shoulder-elbow-trailing, elbow-wrist-trailing, shoulder-trailing-hip
    0, 1, 3, 1, 2, 3, 0, 3, 4,
    5, 6, 8, 6, 7, 8, 5, 8, 9,
    // tail: crotch fanned to the knees, the ankles and the billow between them
    10, 11, 12, 10, 12, 13, 10, 13, 14, 10, 14, 15,
  ];
  // Colours (sRGB): the leading edge in the sunset orange, a cream stripe, the trailing panel teal; the tail charcoal with an orange edge.
  const ORANGE = 0xff7a1f;
  const TEAL = 0x0f7480;
  const CREAM = 0xf2ece0;
  const CHAR = 0x2b2f36;
  const COLOURS = [ORANGE, ORANGE, CREAM, TEAL, TEAL, ORANGE, ORANGE, CREAM, TEAL, TEAL, CHAR, CHAR, ORANGE, CREAM, ORANGE, CHAR];

  const _v = new THREE.Vector3();
  const _a = new THREE.Vector3();
  const _b = new THREE.Vector3();
  const _n = new THREE.Vector3();

  /** Write a point into a position array at o; returns the next index. */
  function put(a, o, v) {
    a[o] = v.x;
    a[o + 1] = v.y;
    a[o + 2] = v.z;
    return o + 3;
  }

  class Membrane {
    /** look: { ghost } a see-through one for a ghost; palette: other colours (another player's). */
    constructor(scene, opts) {
      opts = opts || {};
      const g = new THREE.BufferGeometry();
      this.pos = new THREE.BufferAttribute(new Float32Array(NV * 3), 3);
      this.pos.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('position', this.pos);
      const col = new Float32Array(NV * 3);
      const c = new THREE.Color();
      const pal = opts.colours || COLOURS;
      for (let i = 0; i < NV; i++) {
        c.setHex(pal[i % pal.length]);
        col[i * 3] = c.r;
        col[i * 3 + 1] = c.g;
        col[i * 3 + 2] = c.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setIndex(TRIS);
      const mat = opts.ghost
        ? new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide })
        : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0, side: THREE.DoubleSide, flatShading: true });
      this.mesh = new THREE.Mesh(g, mat);
      this.mesh.name = 'wingsuit';
      this.mesh.frustumCulled = false;
      this.mesh.matrixAutoUpdate = false;
      this.mesh.castShadow = !opts.ghost;
      this.mesh.visible = false;
      this.scene = scene;
      scene.add(this.mesh);
      this._warm = 0;
    }

    /** Drawn once out of sight while loading, so its shader is built before the first flight (as Canopy.warm). */
    warm() {
      this._warm = 2;
      const a = this.pos.array;
      for (let i = 0; i < a.length; i++) a[i] = 0;
      this.pos.needsUpdate = true;
      this.mesh.visible = true;
    }

    setVisible(v) {
      if (!v && this._warm > 0) {
        this._warm--;
        return;
      }
      this.mesh.visible = !!v;
    }

    /**
     * Stretch the wings over a posed rig (its world matrices up to date). k 0..1 how far they are spread
     * (folded, the cloth hangs close along the arms and legs); flutter: how hard the air is shaking them.
     */
    update(rig, k, flutter, t) {
      if (k < 0.02) {
        this.setVisible(false);
        return;
      }
      this._warm = 0;
      const J = rig.joints;
      const a = this.pos.array;
      // The body's "up" (out of the back, away from the belly): the billow is pushed that way by the air.
      J.spine.updateMatrixWorld();
      _n.set(0, 0, -1).transformDirection(J.spine.matrixWorld);
      const fl = flutter * 0.05;
      let o = 0;
      for (let s = 0; s < 2; s++) {
        const sh = s ? J.shoulderR : J.shoulderL;
        const el = s ? J.elbowR : J.elbowL;
        const hip = s ? J.hipR : J.hipL;
        const S = _a.setFromMatrixPosition(sh.matrixWorld);
        o = put(a, o, S);
        o = put(a, o, _v.setFromMatrixPosition(el.matrixWorld));
        el.localToWorld(_v.set(0, -0.27, 0));
        o = put(a, o, _v);
        const W = _b.copy(_v);
        // The trailing edge: from the wrist back to the hip, bellied out between them; folded, tight along the side.
        hip.localToWorld(_v.set(0, -0.12 * k, 0));
        const Hx = _v.x;
        const Hy = _v.y;
        const Hz = _v.z;
        const bil = (0.16 + Math.sin(t * 23 + s * 2) * fl) * k;
        a[o++] = (W.x + Hx) * 0.5 * k + S.x * (1 - k) + _n.x * bil;
        a[o++] = (W.y + Hy) * 0.5 * k + S.y * (1 - k) + _n.y * bil;
        a[o++] = (W.z + Hz) * 0.5 * k + S.z * (1 - k) + _n.z * bil;
        a[o++] = Hx;
        a[o++] = Hy;
        a[o++] = Hz;
      }
      // The tail wing.
      J.pelvis.localToWorld(_v.set(0, -0.08, 0));
      o = put(a, o, _v);
      J.kneeL.localToWorld(_v.set(0, 0, 0));
      o = put(a, o, _v);
      J.ankleL.localToWorld(_a.set(0, -0.02, 0));
      o = put(a, o, _a);
      J.ankleR.localToWorld(_b.set(0, -0.02, 0));
      const bt = (0.12 + Math.sin(t * 19) * fl) * k;
      a[o++] = (_a.x + _b.x) * 0.5 + _n.x * bt;
      a[o++] = (_a.y + _b.y) * 0.5 + _n.y * bt;
      a[o++] = (_a.z + _b.z) * 0.5 + _n.z * bt;
      o = put(a, o, _b);
      J.kneeR.localToWorld(_v.set(0, 0, 0));
      put(a, o, _v);
      this.pos.needsUpdate = true;
      this.mesh.visible = true;
    }

    dispose() {
      this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
    }
  }

  // ------------------------------------------------------------ the wire
  // P[16] in mode 1: 400 + skydive.js packWire(path, roll) for a wingsuit, the flight path angle in
  // eighths of GAM (an older game, finding it over 289, shows a plain freefall).
  const WIRE = 400;
  const GAM = 1.35;
  function packWire(gam, roll) {
    return WIRE + VH.Skydive.packWire(gam / GAM, roll / WS.rollMax);
  }
  /** out.a: the flight path angle (rad), out.b: the bank (rad). False if x is not a wingsuit. */
  function unpackWire(x, out) {
    if (!(x > WIRE) || x > WIRE + 289) return false;
    VH.Skydive.unpackWire(x - WIRE, out);
    out.a *= GAM;
    out.b *= WS.rollMax;
    return true;
  }

  VH.Wingsuit = { WS, create, step, probe, maxPath, Membrane, packWire, unpackWire, COLOURS };
})();
