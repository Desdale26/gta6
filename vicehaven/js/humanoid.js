/*
 * humanoid.js — a jointed, procedurally modelled and animated person.
 *
 * Used for Jay Mercer now and for every pedestrian, cop and shopkeeper in
 * later phases, so appearance is data (a "look": colours, hair, build) and
 * animation is driven by a small state object rather than by keyframes.
 *
 * Rig (character faces +Z, feet at the origin):
 *
 *   root ─ pelvis ─┬─ spine ─┬─ neck ─ head
 *                  │         ├─ shoulderL ─ elbowL ─ hand
 *                  │         └─ shoulderR ─ elbowR ─ hand
 *                  ├─ hipL ─ kneeL ─ ankleL
 *                  └─ hipR ─ kneeR ─ ankleR
 *
 * Joint angles: positive rotation.x swings a hanging limb backwards, so
 * the gait code works in "forward = positive" terms and negates.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { damp, smoothstep, clamp } = VH.math;

  const materialCache = new Map();
  // At night people glow very faintly in their own colours, so Jay and the
  // cast stay readable away from street lamps (a common game-lighting cheat).
  const NIGHT_FILL = { value: 0 };
  function material(hex, roughness) {
    const key = hex + ':' + roughness;
    let m = materialCache.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: hex, roughness, metalness: 0 });
      m.emissive.copy(m.color).multiplyScalar(NIGHT_FILL.value);
      materialCache.set(key, m);
    }
    return m;
  }
  /** 0 by day; the environment raises it after dark. */
  function setNightFill(k) {
    if (Math.abs(k - NIGHT_FILL.value) < 0.002) return;
    NIGHT_FILL.value = k;
    for (const m of materialCache.values()) m.emissive.copy(m.color).multiplyScalar(k);
  }

  /** Jay Mercer's default outfit. Colours are sRGB hex. */
  // Jay: a worn brown leather driving jacket over a grey tee, dark jeans,
  // off-white sneakers scuffed on the right toe from the pedal.
  const JAY_LOOK = {
    skin: 0xa86b4c,
    hair: 0x1b1512,
    jacket: 0x6b4a32,
    jacketTrim: 0x3a2718,
    shirt: 0x8d9094,
    pants: 0x2c3440,
    shoes: 0xe6e1d6,
    sole: 0xb08a5c,
    belt: 0x2a2320,
    watch: 0x9aa3ab,
  };

  class Humanoid {
    /**
     * opts.rigOnly: build the joints but no meshes. The crowd renderer draws
     * rig-only humanoids with instancing and reads their joint matrices; the
     * body parts are recorded in this.parts (joint name, geometry, colour slot).
     */
    constructor(look, opts) {
      this.rigOnly = !!(opts && opts.rigOnly);
      this.parts = this.rigOnly ? [] : null;
      this.look = Object.assign({}, JAY_LOOK, look || {});
      this.root = new THREE.Group();
      this.root.name = 'humanoid';
      this.joints = {};
      this.meshes = [];
      this.phase = 0;
      this.time = Math.random() * 10;
      this.pose = {};
      this._headLook = 0;
      this._headTarget = 0;
      this._headTimer = 2;
      if (opts && opts.rigFrom) this._cloneRig(opts.rigFrom);
      else this._build();
    }

    /**
     * opts.rigFrom: a rig-only humanoid to copy the joints of (the crowd: one
     * built once, the rest copied; building each one made ~40 geometries nobody draws).
     */
    _cloneRig(t) {
      this.root = t.root.clone(true);
      const map = new Map();
      const walk = (a, b) => {
        map.set(a, b);
        for (let i = 0; i < a.children.length; i++) walk(a.children[i], b.children[i]);
      };
      walk(t.root, this.root);
      for (const k of Object.keys(t.joints)) this.joints[k] = map.get(t.joints[k]);
      this.headGroup = map.get(t.headGroup);
      if (this.parts) for (const p of t.parts) this.parts.push({ geo: p.geo, slot: p.slot, stand: map.get(p.stand), parent: map.get(p.parent) });
    }

    _mesh(geo, mat, parent, x, y, z) {
      if (this.rigOnly) {
        // Record the part; the returned stand-in lets callers set a rotation as usual.
        const stand = new THREE.Object3D();
        stand.position.set(x || 0, y || 0, z || 0);
        parent.add(stand);
        this.parts.push({ geo, slot: mat, stand, parent });
        return stand;
      }
      const ghost = this.look.ghost;
      const m = new THREE.Mesh(geo, ghost ? Humanoid.ghostMaterial() : mat);
      m.position.set(x || 0, y || 0, z || 0);
      m.castShadow = !ghost;
      m.receiveShadow = !ghost;
      parent.add(m);
      this.meshes.push(m);
      return m;
    }

    _joint(name, parent, x, y, z) {
      const g = new THREE.Group();
      g.name = name;
      g.position.set(x, y, z);
      parent.add(g);
      this.joints[name] = g;
      return g;
    }

    _build() {
      const L = this.look;
      const R = this.rigOnly;
      // In rig-only mode "materials" are colour slots for the crowd shader.
      const skin = R ? 'skin' : material(L.skin, 0.62);
      const hair = R ? 'hair' : material(L.hair, 0.9);
      const jacket = R ? 'top' : material(L.jacket, 0.78);
      const trim = R ? 'trim' : material(L.jacketTrim, 0.85);
      const shirt = R ? 'shirt' : material(L.shirt, 0.85);
      const pants = R ? 'bottom' : material(L.pants, 0.88);
      const shoes = R ? 'shoes' : material(L.shoes, 0.6);
      const sole = R ? 'sole' : material(L.sole, 0.8);
      const belt = R ? 'belt' : material(L.belt, 0.6);
      const dark = R ? 'dark' : material(0x15110e, 0.5);
      const stubble = R ? 'stubble' : material(0x94704f, 0.85);
      const watch = R ? 'metal' : material(L.watch, 0.3);

      const pelvis = this._joint('pelvis', this.root, 0, 0.97, 0);
      // Hips and belt.
      const hipsGeo = new THREE.CylinderGeometry(0.16, 0.15, 0.2, 10);
      hipsGeo.scale(1, 1, 0.68);
      this._mesh(hipsGeo, pants, pelvis, 0, -0.02, 0);
      const beltGeo = new THREE.CylinderGeometry(0.165, 0.165, 0.04, 10);
      beltGeo.scale(1, 1, 0.7);
      this._mesh(beltGeo, belt, pelvis, 0, 0.08, 0);

      // Torso: an elliptical, tapering jacket over a white tee.
      const spine = this._joint('spine', pelvis, 0, 0.08, 0);
      const torsoGeo = new THREE.CylinderGeometry(0.205, 0.17, 0.5, 12);
      torsoGeo.scale(1, 1, 0.62);
      this._mesh(torsoGeo, jacket, spine, 0, 0.25, 0);
      const shirtGeo = new THREE.BoxGeometry(0.13, 0.4, 0.02);
      this._mesh(shirtGeo, shirt, spine, 0, 0.27, 0.112);
      // Jacket hem and collar.
      const hemGeo = new THREE.CylinderGeometry(0.175, 0.175, 0.05, 12);
      hemGeo.scale(1, 1, 0.66);
      this._mesh(hemGeo, trim, spine, 0, 0.02, 0);
      const collarGeo = new THREE.CylinderGeometry(0.085, 0.11, 0.06, 10);
      collarGeo.scale(1, 1, 0.85);
      this._mesh(collarGeo, trim, spine, 0, 0.51, -0.01);

      // Neck and head.
      const neck = this._joint('neck', spine, 0, 0.52, 0);
      this._mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.1, 8), skin, neck, 0, 0.04, 0);
      const head = this._joint('head', neck, 0, 0.1, 0);
      this.headGroup = head;
      const skull = new THREE.SphereGeometry(0.113, 18, 14);
      skull.scale(0.9, 1.08, 1.0);
      this._mesh(skull, skin, head, 0, 0.08, 0);
      // Jaw with a hint of stubble.
      const jaw = new THREE.SphereGeometry(0.104, 14, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
      jaw.scale(0.93, 0.85, 1.07);
      this._mesh(jaw, stubble, head, 0, 0.06, 0.012);
      // Short hair: a cap over the top and back of the head.
      const hairGeo = new THREE.SphereGeometry(0.12, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
      hairGeo.scale(0.93, 1.02, 1.04);
      const hairMesh = this._mesh(hairGeo, hair, head, 0, 0.095, -0.006);
      hairMesh.rotation.x = -0.18;
      // Face details: nose, brows, eyes, ears.
      this._mesh(new THREE.BoxGeometry(0.03, 0.05, 0.035), skin, head, 0, 0.065, 0.11);
      for (const s of [-1, 1]) {
        this._mesh(new THREE.BoxGeometry(0.035, 0.01, 0.01), hair, head, s * 0.038, 0.118, 0.103);
        this._mesh(new THREE.SphereGeometry(0.011, 6, 5), dark, head, s * 0.037, 0.097, 0.1);
        const ear = new THREE.SphereGeometry(0.024, 8, 6);
        ear.scale(0.5, 1, 0.8);
        this._mesh(ear, skin, head, s * 0.103, 0.08, -0.005);
      }

      // Arms. Left is +X (the character faces +Z).
      for (const side of ['L', 'R']) {
        const s = side === 'L' ? 1 : -1;
        const shoulder = this._joint('shoulder' + side, spine, s * 0.215, 0.45, -0.01);
        const upper = new THREE.CapsuleGeometry(0.056, 0.2, 4, 10);
        this._mesh(upper, jacket, shoulder, 0, -0.14, 0);
        const elbow = this._joint('elbow' + side, shoulder, 0, -0.29, 0);
        this._mesh(new THREE.CapsuleGeometry(0.048, 0.17, 4, 10), jacket, elbow, 0, -0.11, 0);
        this._mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.05, 10), trim, elbow, 0, -0.225, 0);
        const handGeo = new THREE.SphereGeometry(0.045, 10, 8);
        handGeo.scale(0.75, 1.3, 0.95);
        this._mesh(handGeo, skin, elbow, 0, -0.3, 0.005);
        if (side === 'L') this._mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.025, 10), watch, elbow, 0, -0.245, 0);
      }

      // Legs.
      for (const side of ['L', 'R']) {
        const s = side === 'L' ? 1 : -1;
        const hip = this._joint('hip' + side, pelvis, s * 0.092, -0.03, 0);
        this._mesh(new THREE.CapsuleGeometry(0.078, 0.3, 4, 10), pants, hip, 0, -0.22, 0);
        const knee = this._joint('knee' + side, hip, 0, -0.45, 0);
        this._mesh(new THREE.CapsuleGeometry(0.062, 0.31, 4, 10), pants, knee, 0, -0.21, 0);
        const ankle = this._joint('ankle' + side, knee, 0, -0.44, 0);
        const shoe = new THREE.BoxGeometry(0.105, 0.075, 0.27);
        this._mesh(shoe, shoes, ankle, 0, -0.03, 0.045);
        this._mesh(new THREE.BoxGeometry(0.11, 0.025, 0.28), sole, ankle, 0, -0.075, 0.045);
      }
    }

    setVisible(v) {
      this.root.visible = v;
    }

    /** Hide the head (first-person camera) without hiding the body. */
    setHeadVisible(v) {
      this.headGroup.visible = v;
    }

    /**
     * Advance the procedural animation.
     * s = { speed, grounded, vy, crouch (0..1), aim (0..1), climb (-1 or 0..1),
     *       sprint, backwards, land (0..1 impact), lookPitch }
     */
    animate(dt, s) {
      this.time += dt;
      const J = this.joints;
      const speed = s.speed;
      const w = smoothstep(0.05, 1.2, speed); // walking at all
      const r = smoothstep(2.4, 5.2, speed); // running
      const sp = s.sprint ? smoothstep(5.2, 7.2, speed) : 0;
      const crouch = s.crouch || 0;

      // Gait phase advances with distance covered, so feet roughly match the ground.
      const stride = clamp(1.0 + speed * 0.24, 1.05, 2.9) * (1 - crouch * 0.35);
      const dir = s.backwards ? -1 : 1;
      this.phase += dir * (speed / stride) * Math.PI * 2 * dt;
      const p = this.phase;
      // A footfall every half cycle (used for footstep sounds).
      const stepIndex = Math.floor(p / Math.PI);
      if (stepIndex !== this._lastStep) {
        this._lastStep = stepIndex;
        if (this.onStep && s.grounded && s.climb < 0 && speed > 0.6) this.onStep(speed);
      }
      const sinP = Math.sin(p);
      const cosP = Math.cos(p);

      const T = {}; // target angles
      const thighAmp = (0.32 + 0.34 * r + 0.14 * sp) * w * (1 - crouch * 0.4);
      const kneeAmp = (0.35 + 0.95 * r + 0.3 * sp) * w;
      T.hipL = sinP * thighAmp;
      T.hipR = -sinP * thighAmp;
      T.kneeL = 0.06 + kneeAmp * Math.max(0, cosP) + 0.18 * r * Math.max(0, -cosP) * 0.5;
      T.kneeR = 0.06 + kneeAmp * Math.max(0, -cosP) + 0.18 * r * Math.max(0, cosP) * 0.5;
      T.ankleL = -T.hipL * 0.35 + T.kneeL * 0.25;
      T.ankleR = -T.hipR * 0.35 + T.kneeR * 0.25;
      const armAmp = (0.22 + 0.55 * r + 0.25 * sp) * w;
      T.shoulderL = -sinP * armAmp;
      T.shoulderR = sinP * armAmp;
      T.elbowL = 0.2 + 0.25 * w + 0.85 * r;
      T.elbowR = 0.2 + 0.25 * w + 0.85 * r;
      T.splay = 0.07 + 0.04 * r;
      T.lean = 0.03 * w + 0.12 * r + 0.1 * sp;
      T.pelvisY = 0.97 + Math.cos(p * 2) * (0.012 + 0.028 * r) * w - 0.02 * r;
      T.twist = sinP * 0.07 * w;
      T.headYaw = 0;

      // Idle life: breathing, and the occasional glance around.
      const idle = 1 - w;
      T.lean += Math.sin(this.time * 1.7) * 0.015 * idle;
      T.shoulderL += Math.sin(this.time * 1.1) * 0.03 * idle;
      T.shoulderR -= Math.sin(this.time * 1.1 + 0.5) * 0.03 * idle;
      this._headTimer -= dt;
      if (this._headTimer <= 0) {
        this._headTimer = 2 + Math.random() * 4;
        this._headTarget = idle > 0.5 && Math.random() < 0.6 ? (Math.random() - 0.5) * 1.1 : 0;
      }
      T.headYaw = this._headTarget * idle;
      T.headPitch = 0;

      // Crouch: sink the hips with knees bent, torso forward.
      if (crouch > 0) {
        const a = 0.86 * crouch;
        T.hipL += a;
        T.hipR += a;
        T.kneeL += 2 * a * 0.95;
        T.kneeR += 2 * a * 0.95;
        T.ankleL -= a * 0.9;
        T.ankleR -= a * 0.9;
        T.pelvisY -= 0.33 * crouch;
        T.lean += 0.32 * crouch;
        T.elbowL += 0.5 * crouch;
        T.elbowR += 0.5 * crouch;
      }

      // Airborne.
      if (!s.grounded && s.climb < 0) {
        const rising = s.vy > 0.5 ? 1 : 0;
        const falling = smoothstep(-2, -9, s.vy);
        T.hipL = 0.55 * rising + 0.2 * falling + T.hipL * 0.2;
        T.kneeL = 0.95 * rising + 0.35 * falling;
        T.hipR = 0.05 * rising - 0.1 * falling + T.hipR * 0.2;
        T.kneeR = 0.35 * rising + 0.5 * falling;
        T.shoulderL = 0.35 * rising - 0.2 * falling;
        T.shoulderR = -0.15 * rising - 0.2 * falling;
        T.splay = 0.25 + 0.75 * falling;
        T.elbowL = 0.5;
        T.elbowR = 0.5;
        T.lean = 0.1 * rising - 0.05 * falling;
        T.pelvisY = 0.97;
      }

      // Skydiving (skydive.js SkyVisual.pose): the freefall body and the hang under a canopy.
      if (s.sky && (s.sky.free > 0.001 || s.sky.canopy > 0.001)) this._skyPose(T, s.sky);
      // Up out of his seat and out of an aircraft's door to jump (player.js's door beat).
      if (s.door && s.door.w > 0.001) this._doorPose(T, s.door);
      // In the water (swim.js): treading, the front crawl, a dive.
      if (s.swim && s.swim.w > 0.001) this._swimPose(T, s.swim);

      // Landing: a knee dip proportional to the impact.
      const land = s.land || 0;
      if (land > 0) {
        T.hipL += 0.5 * land;
        T.hipR += 0.5 * land;
        T.kneeL += 1.0 * land;
        T.kneeR += 1.0 * land;
        T.ankleL -= 0.5 * land;
        T.ankleR -= 0.5 * land;
        T.pelvisY -= 0.2 * land;
        T.lean += 0.25 * land;
      }

      // Climbing: reach up, then push down while a knee comes up.
      if (s.climb >= 0) {
        const t = s.climb;
        const reach = 1 - smoothstep(0.35, 0.8, t);
        const push = smoothstep(0.35, 0.75, t) * (1 - smoothstep(0.85, 1, t));
        T.shoulderL = 2.7 * reach + 0.5 * push;
        T.shoulderR = 2.7 * reach + 0.5 * push;
        T.elbowL = 0.3 * reach + 1.0 * push;
        T.elbowR = 0.3 * reach + 1.0 * push;
        T.splay = 0.15;
        T.hipL = 0.3 + 1.2 * push;
        T.kneeL = 0.6 + 1.6 * push;
        T.hipR = 0.1 + 0.4 * push;
        T.kneeR = 0.4 + 0.5 * push;
        T.lean = 0.25 + 0.35 * push;
        T.pelvisY = 0.97;
      }

      // Aiming (Phase 1: fists up in a guard; weapons arrive in Phase 7).
      const aim = s.aim || 0;
      if (aim > 0) {
        T.shoulderL = VH.math.lerp(T.shoulderL, 1.05, aim);
        T.shoulderR = VH.math.lerp(T.shoulderR, 1.2, aim);
        T.elbowL = VH.math.lerp(T.elbowL, 1.9, aim);
        T.elbowR = VH.math.lerp(T.elbowR, 1.7, aim);
        T.splay = VH.math.lerp(T.splay, 0.28, aim);
        T.headPitch = -(s.lookPitch || 0) * 0.5 * aim;
        T.lean += 0.08 * aim;
      }

      // Gestures while talking.
      const talk = s.talk || 0;
      if (talk > 0) {
        const t = this.time;
        // A shouted line throws both arms about, quicker; a whisper barely moves.
        const e = s.talkEnergy === undefined ? 0.5 : s.talkEnergy;
        const amp = 0.55 + 0.95 * e;
        const sp = 0.8 + 0.6 * e;
        T.shoulderR = VH.math.lerp(T.shoulderR, 0.45 + 0.3 * amp * Math.sin(t * 2.3 * sp), talk);
        T.elbowR = VH.math.lerp(T.elbowR, 1.05 + 0.35 * amp * Math.sin(t * 3.7 * sp + 1), talk);
        T.shoulderL = VH.math.lerp(T.shoulderL, 0.15 + 0.2 * amp * Math.sin(t * 1.9 * sp + 2), talk * (0.35 + 0.6 * e));
        T.elbowL = VH.math.lerp(T.elbowL, 0.5 + 0.3 * amp * Math.sin(t * 2.9 * sp), talk * (0.35 + 0.6 * e));
        T.headYaw += 0.12 * amp * Math.sin(t * 0.9) * talk;
        T.headPitch += (0.06 * amp * Math.sin(t * 2.2 * sp) - 0.04 * e) * talk;
        T.lean += 0.05 * e * talk;
      }
      // On the phone: right hand at the ear, head tilted.
      const phone = s.phone || 0;
      if (phone > 0) {
        T.shoulderR = VH.math.lerp(T.shoulderR, 0.35, phone);
        T.elbowR = VH.math.lerp(T.elbowR, 2.55, phone);
        T.headPitch += 0.15 * phone;
      }
      // Hands up (surrender, a hold-up).
      const hands = s.handsUp || 0;
      if (hands > 0) {
        T.shoulderL = VH.math.lerp(T.shoulderL, 2.85, hands);
        T.shoulderR = VH.math.lerp(T.shoulderR, 2.85, hands);
        T.elbowL = VH.math.lerp(T.elbowL, 0.55, hands);
        T.elbowR = VH.math.lerp(T.elbowR, 0.55, hands);
        T.splay = VH.math.lerp(T.splay, 0.4, hands);
      }
      // Cowering: arms over the head.
      const cower = s.cower || 0;
      if (cower > 0) {
        T.shoulderL = VH.math.lerp(T.shoulderL, 2.3, cower);
        T.shoulderR = VH.math.lerp(T.shoulderR, 2.3, cower);
        T.elbowL = VH.math.lerp(T.elbowL, 2.2, cower);
        T.elbowR = VH.math.lerp(T.elbowR, 2.2, cower);
        T.lean += 0.35 * cower;
        T.headPitch += 0.3 * cower;
      }
      // Dancing, on the beat. s.beat runs 0..1 through each beat, s.beatN counts
      // them, and s.danceStyle picks the moves (fist pump, hands up, a side
      // step with swinging arms, pointing at the DJ).
      const dance = s.dance || 0;
      if (dance > 0) {
        const L = VH.math.lerp;
        const b = s.beat !== undefined ? s.beat : (this.time * 2.07) % 1;
        const n = s.beatN !== undefined ? s.beatN : Math.floor(this.time * 2.07);
        const ph = b * Math.PI * 2;
        const bounce = 0.5 + 0.5 * Math.cos(ph); // 1 right on the beat
        const side = n % 2 ? -1 : 1;
        const swing = Math.sin((n % 2 + b) * Math.PI); // across two beats
        T.kneeL = L(T.kneeL, 0.12 + 0.38 * bounce, dance);
        T.kneeR = L(T.kneeR, 0.12 + 0.38 * bounce, dance);
        T.hipL = L(T.hipL, -0.14 * bounce, dance);
        T.hipR = L(T.hipR, -0.14 * bounce, dance);
        T.ankleL = L(T.ankleL, 0.1 * bounce, dance);
        T.ankleR = L(T.ankleR, 0.1 * bounce, dance);
        T.pelvisY = L(T.pelvisY, 0.955 - 0.06 * bounce, dance);
        T.headPitch += 0.12 * bounce * dance;
        switch ((s.danceStyle || 0) % 4) {
          case 0: // fist pump
            T.shoulderR = L(T.shoulderR, 2.45 + 0.4 * bounce, dance);
            T.elbowR = L(T.elbowR, 0.35 + 0.5 * (1 - bounce), dance);
            T.shoulderL = L(T.shoulderL, 0.45 + 0.2 * swing, dance);
            T.elbowL = L(T.elbowL, 1.5, dance);
            T.twist = L(T.twist, 0.12 * side, dance);
            break;
          case 1: // hands up, swaying
            T.shoulderL = L(T.shoulderL, 2.5 + 0.25 * swing, dance);
            T.shoulderR = L(T.shoulderR, 2.5 - 0.25 * swing, dance);
            T.elbowL = L(T.elbowL, 0.7, dance);
            T.elbowR = L(T.elbowR, 0.7, dance);
            T.splay = L(T.splay, 0.35, dance);
            T.lean = L(T.lean, 0.04, dance);
            T.twist = L(T.twist, 0.3 * swing, dance);
            break;
          case 2: // side step, arms swinging
            T.shoulderL = L(T.shoulderL, 0.55 + 0.6 * swing, dance);
            T.shoulderR = L(T.shoulderR, 0.55 - 0.6 * swing, dance);
            T.elbowL = L(T.elbowL, 1.6, dance);
            T.elbowR = L(T.elbowR, 1.6, dance);
            T.hipL = L(T.hipL, 0.25 * swing, dance);
            T.hipR = L(T.hipR, -0.25 * swing, dance);
            T.twist = L(T.twist, 0.35 * swing, dance);
            T.headYaw += 0.15 * swing * dance;
            break;
          default: // pointing at the DJ on the beat
            T.shoulderR = L(T.shoulderR, 1.6 + 0.7 * bounce, dance);
            T.elbowR = L(T.elbowR, 0.15, dance);
            T.shoulderL = L(T.shoulderL, 0.35 + 0.25 * swing, dance);
            T.elbowL = L(T.elbowL, 1.2, dance);
            T.headYaw += 0.2 * side * dance;
            break;
        }
      }
      // One of the Hungry (outbreak.js): the shamble, the runner's lunge, the brute, the bloater, and the swipe.
      if (s.infected) this._infectedPose(T, s.infected, p, w);
      // Limp.
      if (s.dead) {
        T.hipL = 0.1;
        T.hipR = -0.05;
        T.kneeL = 0.2;
        T.kneeR = 0.35;
        T.shoulderL = 0.35;
        T.shoulderR = -0.2;
        T.elbowL = 0.3;
        T.elbowR = 0.6;
        T.splay = 0.6;
        T.lean = 0;
        T.headYaw = 0.6;
      }
      // Weapon stances (combat): a pistol held out, a long gun level at the
      // shoulder (the barrel follows the look up and down), something heavy
      // at the hip, a melee weapon or a grenade drawn back ready.
      T.splayL = T.splay + (T.splayDL || 0); // (each side's own offset: a skydiver banking)
      T.splayR = T.splay + (T.splayDR || 0);
      const lp = s.lookPitch || 0;
      if (s.weaponPose && aim > 0) {
        if (s.weaponPose === 'rifle') {
          T.shoulderR = VH.math.lerp(T.shoulderR, 0.85 + lp * 0.8, aim);
          T.elbowR = VH.math.lerp(T.elbowR, 0.72, aim);
          T.shoulderL = VH.math.lerp(T.shoulderL, 1.3 + lp * 0.8, aim);
          T.elbowL = VH.math.lerp(T.elbowL, 0.3, aim);
          T.splayL = VH.math.lerp(T.splay, -0.35, aim);
          T.splayR = VH.math.lerp(T.splay, -0.12, aim);
          T.twist += 0.12 * aim;
        } else if (s.weaponPose === 'hip') {
          T.shoulderR = VH.math.lerp(T.shoulderR, 0.45 + lp * 0.6, aim);
          T.elbowR = VH.math.lerp(T.elbowR, 1.25, aim);
          T.shoulderL = VH.math.lerp(T.shoulderL, 0.95 + lp * 0.6, aim);
          T.elbowL = VH.math.lerp(T.elbowL, 1.0, aim);
          T.splayL = VH.math.lerp(T.splay, -0.2, aim);
          T.splayR = VH.math.lerp(T.splay, 0.05, aim);
          T.lean -= 0.06 * aim;
        } else if (s.weaponPose === 'melee') {
          T.shoulderR = VH.math.lerp(T.shoulderR, 1.9, aim);
          T.elbowR = VH.math.lerp(T.elbowR, 1.5, aim);
          T.shoulderL = VH.math.lerp(T.shoulderL, 0.9, aim);
          T.elbowL = VH.math.lerp(T.elbowL, 1.6, aim);
        } else if (s.weaponPose === 'thrown') {
          T.shoulderR = VH.math.lerp(T.shoulderR, 2.5 + lp * 0.4, aim);
          T.elbowR = VH.math.lerp(T.elbowR, 1.5, aim);
          T.shoulderL = VH.math.lerp(T.shoulderL, 1.2, aim);
          T.elbowL = VH.math.lerp(T.elbowL, 0.4, aim);
          T.twist -= 0.25 * aim;
        } else if (s.weaponPose === 'pistol') {
          T.shoulderR = VH.math.lerp(T.shoulderR, 1.55 + (s.lookPitch || 0) * 0.8, aim);
          T.elbowR = VH.math.lerp(T.elbowR, 0.08, aim);
          T.shoulderL = VH.math.lerp(T.shoulderL, 1.35 + (s.lookPitch || 0) * 0.8, aim);
          T.elbowL = VH.math.lerp(T.elbowL, 0.5, aim);
          T.splay = VH.math.lerp(T.splay, 0.05, aim);
        }
      }
      if (s.swing > 0) {
        // A swing: wind up, then strike across the body.
        const k = Math.sin((1 - s.swing) * Math.PI);
        T.shoulderR = VH.math.lerp(T.shoulderR, 2.1 - 1.6 * (1 - s.swing), k);
        T.elbowR = VH.math.lerp(T.elbowR, 0.35, k);
        T.twist += 0.5 * k * (s.swing > 0.5 ? -1 : 1);
        T.lean += 0.12 * k;
      }
      if (s.recoil) {
        T.shoulderR -= s.recoil * 0.45;
        T.elbowR += s.recoil * 0.25;
        if (s.weaponPose === 'rifle' || s.weaponPose === 'hip') {
          T.shoulderL -= s.recoil * 0.3;
          T.lean -= s.recoil * 0.05;
        }
      }
      // Reloading: the support hand goes to the gun, the gun dips.
      if (s.reload > 0) {
        const r = Math.sin(Math.min(1, s.reload) * Math.PI);
        T.shoulderR -= 0.3 * r;
        T.shoulderL = VH.math.lerp(T.shoulderL, 0.9, r);
        T.elbowL = VH.math.lerp(T.elbowL, 1.7, r);
        T.splayL = VH.math.lerp(T.splayL, -0.45, r);
        T.headPitch += 0.25 * r;
      }
      // Hit: a flinch away from the side the shot came from.
      if (s.flinch) {
        const f = s.flinch;
        T.twist += f * 0.5;
        T.lean -= Math.abs(f) * 0.25;
        T.headPitch -= Math.abs(f) * 0.3;
        T.shoulderL -= Math.abs(f) * 0.3;
        T.shoulderR -= Math.abs(f) * 0.3;
      }

      // A scripted pose (getting into a car, hauling a driver out): joint
      // targets blended in by s.pose.w.
      const scr = s.pose;
      if (scr && scr.w > 0) {
        for (const name in scr) {
          if (name === 'w' || T[name] === undefined) continue;
          T[name] = VH.math.lerp(T[name], scr[name], scr.w);
        }
      }

      // Smoothly move every joint toward its target.
      const P = this.pose;
      const k = 16;
      const ease = (name, target, rate) => {
        const cur = P[name] === undefined ? target : P[name];
        P[name] = damp(cur, target, rate || k, dt);
        return P[name];
      };
      J.hipL.rotation.x = -ease('hipL', T.hipL);
      J.hipR.rotation.x = -ease('hipR', T.hipR);
      J.kneeL.rotation.x = ease('kneeL', T.kneeL);
      J.kneeR.rotation.x = ease('kneeR', T.kneeR);
      J.ankleL.rotation.x = -ease('ankleL', T.ankleL);
      J.ankleR.rotation.x = -ease('ankleR', T.ankleR);
      J.shoulderL.rotation.x = -ease('shoulderL', T.shoulderL);
      J.shoulderR.rotation.x = -ease('shoulderR', T.shoulderR);
      ease('splay', T.splay);
      J.shoulderL.rotation.z = ease('splayL', T.splayL === undefined ? T.splay : T.splayL);
      J.shoulderR.rotation.z = -ease('splayR', T.splayR === undefined ? T.splay : T.splayR);
      J.elbowL.rotation.x = -ease('elbowL', T.elbowL);
      J.elbowR.rotation.x = -ease('elbowR', T.elbowR);
      // Legs apart and a roll through the body (skydiving only, so the crowd never pays for them).
      if (T.legSplay || P.legSplay) {
        const ls = ease('legSplay', T.legSplay || 0, 9);
        J.hipL.rotation.z = ls;
        J.hipR.rotation.z = -ls;
      }
      if (T.roll || P.roll) J.spine.rotation.z = ease('roll', T.roll || 0, 7);
      J.spine.rotation.x = ease('lean', T.lean, 8);
      J.spine.rotation.y = -ease('twist', T.twist) * 1.4;
      J.pelvis.rotation.y = P.twist;
      J.pelvis.position.y = ease('pelvisY', T.pelvisY, 14);
      J.neck.rotation.y = ease('headYaw', T.headYaw, 4);
      J.neck.rotation.x = ease('headPitch', T.headPitch, 10) - P.lean * 0.5;
    }
  }

  /**
   * The skydiving targets, blended over whatever the body was doing by the pose's weights
   * (s.sky from skydive.js): k.free the freefall body, k.canopy hanging under the canopy;
   * k.dive −1 flat .. 0 belly-down arch .. 1 head-down dive, k.bank −1..1, k.steer −1..1,
   * k.brake 0..1, k.tumble 1..0 out of the door, k.throwArm the pilot-chute throw, k.wind 0..1.
   * Angles are the standing body's (player.js turns the whole rig belly-down).
   */
  Humanoid.prototype._skyPose = function (T, k) {
    const L = VH.math.lerp;
    const t = k.t || 0;
    const f = k.free || 0;
    const c = k.canopy || 0;
    const wind = k.wind || 0;
    const dv = clamp(k.dive || 0, -1, 1);
    const dive = Math.max(0, dv);
    const flat = Math.max(0, -dv);
    const bank = k.bank || 0;
    // Freefall: the box position (arms out, forearms forward, knees bent), streamlined in a
    // dive (arms swept back, legs together and straight), spread wide and flat to slow down.
    if (f > 0) {
      const fl = 0.05 * (0.4 + wind); // the wind shaking every limb
      const sh = L(L(1.5, 1.35, flat), -0.35, dive);
      const spl = L(L(1.72, 1.95, flat), 0.32, dive);
      const elb = L(L(1.45, 0.75, flat), 0.12, dive);
      const hip = L(L(-0.32, -0.18, flat), 0.02, dive);
      const knee = L(L(1.25, 0.85, flat), 0.1, dive);
      const legs = L(L(0.42, 0.62, flat), 0.07, dive);
      const tum = k.tumble || 0;
      T.shoulderL = L(T.shoulderL, sh + Math.sin(t * 13.1) * fl + Math.sin(t * 8.7) * 1.4 * tum - bank * 0.25, f);
      T.shoulderR = L(T.shoulderR, sh + Math.sin(t * 12.3 + 1.3) * fl + Math.sin(t * 8.7 + 2.4) * 1.4 * tum + bank * 0.25, f);
      // Banking: the shoulder on the inside of the turn drops (its arm comes in), the other lifts.
      T.splay = L(T.splay, spl, f);
      T.splayDL = (bank * 0.35 + Math.sin(t * 11.2 + 0.4) * fl) * f;
      T.splayDR = (-bank * 0.35 + Math.sin(t * 10.4 + 2.2) * fl) * f;
      T.elbowL = L(T.elbowL, elb + Math.sin(t * 15.7) * fl * 0.8 + 0.5 * tum, f);
      T.elbowR = L(T.elbowR, elb + Math.sin(t * 14.9 + 2) * fl * 0.8 + 0.5 * tum, f);
      T.hipL = L(T.hipL, hip + Math.sin(t * 9.3 + 1) * fl * 0.6 + Math.sin(t * 7.1) * 0.7 * tum + bank * 0.12, f);
      T.hipR = L(T.hipR, hip + Math.sin(t * 9.9 + 3) * fl * 0.6 + Math.sin(t * 7.1 + 2.6) * 0.7 * tum - bank * 0.12, f);
      T.kneeL = L(T.kneeL, knee + Math.sin(t * 12.9 + 2) * fl + 0.4 * tum, f);
      T.kneeR = L(T.kneeR, knee + Math.sin(t * 13.6) * fl + 0.4 * tum, f);
      T.ankleL = L(T.ankleL, -0.55 + Math.sin(t * 17.3) * fl, f);
      T.ankleR = L(T.ankleR, -0.55 + Math.sin(t * 16.1 + 1) * fl, f);
      T.legSplay = L(T.legSplay || 0, legs + Math.sin(t * 6.3) * fl * 0.5, f);
      T.lean = L(T.lean, L(L(-0.34, -0.42, flat), -0.08, dive), f);
      T.twist = L(T.twist, -bank * 0.22, f);
      T.roll = L(T.roll || 0, 0, f);
      T.pelvisY = L(T.pelvisY, 0.97, f);
      // Head up to see where he is going (down the dive's line when head-down).
      T.headPitch = L(T.headPitch, L(-0.75, -0.25, dive) + Math.sin(t * 9.1) * fl * 0.4, f);
      T.headYaw = L(T.headYaw, -bank * 0.3, f);
      // Throwing the pilot chute: the right hand back to the pack, then out to the side.
      const th = k.throwArm || 0;
      if (th > 0) {
        T.shoulderR = L(T.shoulderR, -0.5, th * f);
        T.splayDR = L(T.splayDR, 1.15 - T.splay, th * f);
        T.elbowR = L(T.elbowR, 1.25, th * f);
      }
      // The wingsuit (k.wing, wingsuit.js): arms straight out to the sides and a little back (the arm wings run
      // from wrist to hip), legs spread and straight (the tail wing between them), head up to see ahead; a bank
      // (k.roll) drops one arm and lifts the other.
      const wg = (k.wing || 0) * f;
      if (wg > 0) {
        const roll = k.roll || 0;
        const fw = 0.025 * (0.3 + wind);
        T.shoulderL = L(T.shoulderL, -0.2 + Math.sin(t * 12.7) * fw, wg);
        T.shoulderR = L(T.shoulderR, -0.2 + Math.sin(t * 13.3 + 1) * fw, wg);
        T.splay = L(T.splay, 1.34, wg);
        T.splayDL = L(T.splayDL, -roll * 0.16 + Math.sin(t * 11.1) * fw, wg);
        T.splayDR = L(T.splayDR, roll * 0.16 + Math.sin(t * 10.3 + 2) * fw, wg);
        T.elbowL = L(T.elbowL, 0.08, wg);
        T.elbowR = L(T.elbowR, 0.08, wg);
        T.hipL = L(T.hipL, -0.05 + Math.sin(t * 9.1) * fw, wg);
        T.hipR = L(T.hipR, -0.05 + Math.sin(t * 9.7 + 2) * fw, wg);
        T.kneeL = L(T.kneeL, 0.06, wg);
        T.kneeR = L(T.kneeR, 0.06, wg);
        T.ankleL = L(T.ankleL, -0.7, wg);
        T.ankleR = L(T.ankleR, -0.7, wg);
        T.legSplay = L(T.legSplay || 0, 0.34, wg);
        T.lean = L(T.lean, -0.2, wg);
        T.twist = L(T.twist, 0, wg);
        T.headPitch = L(T.headPitch, -0.85, wg);
        T.headYaw = L(T.headYaw, roll * 0.25, wg);
      }
      // The dive out of a door (k.jump, seconds since the bail-out; skydive.js turns the body): crouched
      // on the sill, legs driving off with the arms thrown forward over the head, tucked through the
      // barrel roll, then opening out into the arch above.
      const jt = k.jump === undefined ? -1 : k.jump;
      if (jt >= 0) {
        const a = smoothstep(0.06, 0.17, jt);
        const b = smoothstep(0.3, 0.42, jt);
        const d = smoothstep(0.66, 0.95, jt);
        const wc = (1 - a) * f;
        const wp = a * (1 - b) * f;
        const wt = b * (1 - d) * f;
        const mix = (cur, crouch, push, tuck) => cur * (1 - wc - wp - wt) + crouch * wc + push * wp + tuck * wt;
        T.hipL = mix(T.hipL, 1.45, -0.15, 1.05);
        T.hipR = mix(T.hipR, 1.35, -0.1, 0.95);
        T.kneeL = mix(T.kneeL, 2.0, 0.05, 1.6);
        T.kneeR = mix(T.kneeR, 1.9, 0.1, 1.5);
        T.ankleL = mix(T.ankleL, -0.75, 0.6, 0.3);
        T.ankleR = mix(T.ankleR, -0.7, 0.6, 0.3);
        T.shoulderL = mix(T.shoulderL, -0.55, 2.95, 0.9);
        T.shoulderR = mix(T.shoulderR, -0.5, 2.9, 0.95);
        T.splay = mix(T.splay, 0.2, 0.25, 0.1);
        T.splayDL = mix(T.splayDL, 0, 0, 0);
        T.splayDR = mix(T.splayDR, 0, 0, 0);
        T.elbowL = mix(T.elbowL, 0.4, 0.1, 2.1);
        T.elbowR = mix(T.elbowR, 0.45, 0.12, 2.0);
        T.legSplay = mix(T.legSplay, 0.12, 0.03, 0.04);
        T.lean = mix(T.lean, 0.45, -0.15, 0.25);
        T.twist = mix(T.twist, 0, 0, 0);
        T.headPitch = mix(T.headPitch, -0.35, 0.35, 0.3);
        T.headYaw = mix(T.headYaw, 0, 0, 0);
      }
    }
    // Under the canopy: hands up on the toggles, legs hanging. Steering pulls one toggle down,
    // braking both (with the legs coming forward for the landing), and the body sways.
    if (c > 0) {
      const steer = k.steer || 0;
      const brake = k.brake || 0;
      const sway = Math.sin(t * 1.7) * 0.06 + Math.sin(t * 2.9 + 1) * 0.03;
      const pullL = clamp(Math.max(brake, -steer), 0, 1);
      const pullR = clamp(Math.max(brake, steer), 0, 1);
      // (A toggle pulled right down brings that hand from over the head to the hip.)
      T.shoulderL = L(T.shoulderL, L(2.55, 0.35, pullL), c);
      T.shoulderR = L(T.shoulderR, L(2.55, 0.35, pullR), c);
      T.splay = L(T.splay, 0.4, c);
      T.splayDL = L(T.splayDL || 0, 0.02 - pullL * 0.1, c);
      T.splayDR = L(T.splayDR || 0, 0.02 - pullR * 0.1, c);
      T.elbowL = L(T.elbowL, L(0.6, 0.75, pullL), c);
      T.elbowR = L(T.elbowR, L(0.6, 0.75, pullR), c);
      T.hipL = L(T.hipL, 0.18 + brake * 0.4 + sway + steer * 0.08, c);
      T.hipR = L(T.hipR, 0.14 + brake * 0.4 - sway - steer * 0.08, c);
      T.kneeL = L(T.kneeL, 0.28 + brake * 0.15 + Math.max(0, sway) * 0.8, c);
      T.kneeR = L(T.kneeR, 0.34 + brake * 0.15 + Math.max(0, -sway) * 0.8, c);
      T.ankleL = L(T.ankleL, 0.3, c);
      T.ankleR = L(T.ankleR, 0.3, c);
      T.legSplay = L(T.legSplay || 0, 0.06, c);
      T.lean = L(T.lean, 0.06 + brake * 0.05, c);
      T.twist = L(T.twist, steer * 0.12, c);
      T.roll = L(T.roll || 0, steer * 0.12, c);
      T.pelvisY = L(T.pelvisY, 0.97, c);
      // Looking down at where he will land, and into the turn.
      T.headPitch = L(T.headPitch, 0.28 + brake * 0.1, c);
      T.headYaw = L(T.headYaw, -steer * 0.35, c);
    }
  };

  // The leap's crouch on the sill: the first pose of the dive out of a door (_skyPose's k.jump at 0), so the
  // door beat hands over to it with nothing moving.
  const LEAP_CROUCH = {
    hipL: 1.45, hipR: 1.35, kneeL: 2.0, kneeR: 1.9, ankleL: -0.75, ankleR: -0.7, shoulderL: -0.55, shoulderR: -0.5, splay: 0.2,
    splayDL: 0, splayDR: 0, elbowL: 0.4, elbowR: 0.45, legSplay: 0.12, lean: 0.45, twist: 0, headPitch: -0.35, headYaw: 0, pelvisY: 0.97, roll: 0,
  };

  /**
   * The Hungry (outbreak.js, set on a crowd agent's anim.infected): z.kind 0 shambler, 1 runner, 2 brute,
   * 3 bloater; z.seed 0..1 gives each its own lean and its own bad leg; z.swipe 1..0 through an attack
   * (arms up, then clawing down); z.climb 0..1 hauling itself through a barricade or over a fence.
   * `p` is the gait phase, `w` how much it is walking.
   */
  Humanoid.prototype._infectedPose = function (T, z, p, w) {
    const L = VH.math.lerp;
    const t = this.time;
    const seed = z.seed || 0;
    const side = seed < 0.5 ? 1 : -1; // which leg drags
    const sinP = Math.sin(p);
    const kind = z.kind | 0;
    if (kind === 1) {
      // A runner: bent double, arms thrown back and flailing, head pushed forward.
      T.lean += 0.42;
      T.headPitch -= 0.55;
      T.shoulderL = -0.65 - sinP * 0.7 * w + Math.sin(t * 9 + seed * 7) * 0.15;
      T.shoulderR = -0.65 + sinP * 0.7 * w + Math.sin(t * 8 + seed * 5) * 0.15;
      T.elbowL = 0.5 + 0.35 * Math.max(0, sinP);
      T.elbowR = 0.5 + 0.35 * Math.max(0, -sinP);
      T.splay = 0.35;
      T.kneeL += 0.2;
      T.kneeR += 0.2;
    } else {
      // Shambler, brute, bloater: arms reaching out in front, one lower than the other, a dragged leg,
      // the body lurching onto the good one, the head lolling.
      const reach = kind === 2 ? 0.55 : kind === 3 ? 0.9 : 1.3;
      T.shoulderL = reach + side * 0.18 + Math.sin(t * 1.3 + seed * 9) * 0.12 + sinP * 0.12 * w;
      T.shoulderR = reach - side * 0.25 + Math.sin(t * 1.1 + seed * 4) * 0.12 - sinP * 0.12 * w;
      T.elbowL = 0.25 + Math.sin(t * 2.1 + seed * 3) * 0.1;
      T.elbowR = 0.3 + Math.sin(t * 1.7 + seed * 6) * 0.1;
      T.splay = kind === 2 ? 0.55 : kind === 3 ? 0.42 : 0.12;
      if (side > 0) {
        T.hipL *= 0.35;
        T.kneeL = 0.05 + T.kneeL * 0.2;
      } else {
        T.hipR *= 0.35;
        T.kneeR = 0.05 + T.kneeR * 0.2;
      }
      T.lean += kind === 3 ? -0.08 : kind === 2 ? 0.2 : 0.22 + seed * 0.12;
      T.roll = (T.roll || 0) + side * (0.08 + 0.1 * Math.max(0, sinP * side)) * (0.4 + w) + (kind === 3 ? sinP * 0.12 * w : 0);
      T.twist += sinP * 0.12 * w;
      T.headPitch += 0.22 + Math.sin(t * 0.9 + seed * 11) * 0.12;
      T.headYaw += Math.sin(t * 0.7 + seed * 13) * 0.35;
      T.pelvisY += Math.abs(sinP) * 0.025 * w - 0.02;
    }
    // The swipe: both arms up and back, then clawing down and across.
    const sw = z.swipe || 0;
    if (sw > 0) {
      const up = smoothstep(1, 0.55, sw);
      const down = smoothstep(0.55, 0.1, sw);
      const a = L(L(T.shoulderL, 2.5, up), 0.5, down);
      const b = L(L(T.shoulderR, 2.4, up), 0.6, down);
      T.shoulderL = a;
      T.shoulderR = b;
      T.elbowL = L(T.elbowL, 0.7, up * (1 - down));
      T.elbowR = L(T.elbowR, 0.7, up * (1 - down));
      T.lean += 0.25 * down - 0.1 * up * (1 - down);
      T.twist += 0.35 * down * (seed < 0.5 ? 1 : -1);
    }
    // Through a barricade or over a fence: the climbing reach and push.
    const c = z.climb || 0;
    if (c > 0) {
      const reachUp = 1 - smoothstep(0.35, 0.8, c);
      const push = smoothstep(0.35, 0.75, c) * (1 - smoothstep(0.85, 1, c));
      T.shoulderL = L(T.shoulderL, 2.6 * reachUp + 0.5 * push, 0.85);
      T.shoulderR = L(T.shoulderR, 2.5 * reachUp + 0.5 * push, 0.85);
      T.elbowL = L(T.elbowL, 0.4 * reachUp + push, 0.85);
      T.elbowR = L(T.elbowR, 0.4 * reachUp + push, 0.85);
      T.hipL = L(T.hipL, 0.3 + 1.1 * push, 0.85);
      T.kneeL = L(T.kneeL, 0.6 + 1.5 * push, 0.85);
      T.hipR = L(T.hipR, 0.1 + 0.4 * push, 0.85);
      T.kneeR = L(T.kneeR, 0.4 + 0.5 * push, 0.85);
      T.lean = L(T.lean, 0.3 + 0.35 * push, 0.85);
    }
  };

  /**
   * Getting up and out of an aircraft's door to jump (player.js's door beat), blended over the standing body by
   * k.w: k.seat sitting (the Talon's cockpit), k.duck bent under a low door frame, k.push the front arm (k.hand,
   * the one nearer the front of the doorway) out to the door, k.step 0..1 through two steps out onto the sill,
   * k.brace that arm out to the frame, k.look down past the sill, k.crouch the leap's crouch, k.wind the slipstream
   * shaking him, k.t time. The hands' last few centimetres are reach() (onto the handle, the frame).
   */
  Humanoid.prototype._doorPose = function (T, k) {
    const L = VH.math.lerp;
    const w = k.w;
    const f = k.hand === 'L' ? 'L' : 'R';
    const o = f === 'L' ? 'R' : 'L';
    const t = k.t || 0;
    // Standing ready, knees soft, the other hand by his chest strap.
    T.hipL = L(T.hipL, 0.14, w);
    T.hipR = L(T.hipR, 0.14, w);
    T.kneeL = L(T.kneeL, 0.28, w);
    T.kneeR = L(T.kneeR, 0.28, w);
    T.ankleL = L(T.ankleL, -0.12, w);
    T.ankleR = L(T.ankleR, -0.12, w);
    T.lean = L(T.lean, 0.1, w);
    T.pelvisY = L(T.pelvisY, 0.955, w);
    T.twist = L(T.twist, 0, w);
    T.headYaw = L(T.headYaw, 0, w);
    T.headPitch = L(T.headPitch, 0.05, w);
    T['shoulder' + o] = L(T['shoulder' + o], 0.55, w);
    T['elbow' + o] = L(T['elbow' + o], 1.5, w);
    T['shoulder' + f] = L(T['shoulder' + f], 0.3, w);
    T['elbow' + f] = L(T['elbow' + f], 0.6, w);
    T.splay = L(T.splay, 0.14, w);
    const seat = (k.seat || 0) * w;
    if (seat > 0) {
      T.hipL = L(T.hipL, 1.5, seat);
      T.hipR = L(T.hipR, 1.5, seat);
      T.kneeL = L(T.kneeL, 1.45, seat);
      T.kneeR = L(T.kneeR, 1.45, seat);
      T.ankleL = L(T.ankleL, 0.1, seat);
      T.ankleR = L(T.ankleR, 0.1, seat);
      T.lean = L(T.lean, 0.04, seat);
      T['shoulder' + o] = L(T['shoulder' + o], 0.7, seat);
      T['elbow' + o] = L(T['elbow' + o], 1.15, seat);
    }
    const duck = (k.duck || 0) * w;
    if (duck > 0) {
      T.hipL += 0.55 * duck;
      T.hipR += 0.5 * duck;
      T.kneeL += 1.0 * duck;
      T.kneeR += 0.95 * duck;
      T.ankleL -= 0.48 * duck;
      T.ankleR -= 0.46 * duck;
      T.pelvisY -= 0.17 * duck;
      T.lean += 0.4 * duck;
      T.headPitch -= 0.3 * duck; // (looking ahead out of the stoop)
    }
    // Two steps out over the sill, the front foot first.
    const st = k.step === undefined ? -1 : k.step;
    if (st > 0 && st < 1) {
      const a = Math.sin(Math.PI * clamp(st * 2, 0, 1)) * w;
      const b = Math.sin(Math.PI * clamp(st * 2 - 1, 0, 1)) * w;
      T['hip' + f] += 0.7 * a;
      T['knee' + f] += 1.1 * a;
      T['ankle' + f] += 0.25 * a;
      T['hip' + o] += 0.7 * b;
      T['knee' + o] += 1.1 * b;
      T['ankle' + o] += 0.25 * b;
    }
    const push = (k.push || 0) * w;
    if (push > 0) {
      T['shoulder' + f] = L(T['shoulder' + f], 1.2, push);
      T['elbow' + f] = L(T['elbow' + f], 0.55, push);
      T.twist += 0.18 * push * (f === 'L' ? 1 : -1);
    }
    const brace = (k.brace || 0) * w;
    if (brace > 0) {
      // (Out to the side to the frame's front edge; the splay of that side alone.)
      T['shoulder' + f] = L(T['shoulder' + f], 1.45, brace);
      T['elbow' + f] = L(T['elbow' + f], 0.35, brace);
      T['splayD' + f] = L(T['splayD' + f] || 0, 0.85, brace);
    }
    const look = (k.look || 0) * w;
    if (look > 0) {
      // Leaning out on that hand to look straight down past the sill, the other arm out for balance.
      T.headPitch = L(T.headPitch, 0.75, look);
      T.headYaw = L(T.headYaw, 0.15 * (f === 'L' ? -1 : 1), look);
      T.lean = Math.max(T.lean, L(T.lean, 0.32, look)) + 0.12 * look; // (out past the door frame, however low he is)
      T['shoulder' + o] = L(T['shoulder' + o], 0.75, look);
      T['elbow' + o] = L(T['elbow' + o], 0.45, look);
      T['splayD' + o] = L(T['splayD' + o] || 0, 0.55, look);
    }
    // The slipstream tugging at his arms, legs and head once the door is open.
    const fl = (k.wind || 0) * w * 0.05;
    if (fl > 0) {
      T.shoulderL += Math.sin(t * 13.1) * fl;
      T.shoulderR += Math.sin(t * 12.3 + 1.3) * fl;
      T.elbowL += Math.sin(t * 15.7) * fl;
      T.elbowR += Math.sin(t * 14.9 + 2) * fl;
      T.kneeL += Math.sin(t * 9.3 + 1) * fl * 0.5;
      T.kneeR += Math.sin(t * 9.9 + 3) * fl * 0.5;
      T.headYaw += Math.sin(t * 7.7) * fl * 0.8;
      T.headPitch += Math.sin(t * 9.1 + 0.4) * fl * 0.6;
    }
    // Into the leap's crouch: arms back, everything else as the dive out of the door starts.
    const cr = (k.crouch || 0) * w;
    if (cr > 0) for (const n in LEAP_CROUCH) T[n] = L(T[n] === undefined ? 0 : T[n], LEAP_CROUCH[n], cr);
  };

  /**
   * Only what hangs off that joint drawn (an arm reaching out of a dark doorway: player.js's door beat), or, with
   * null, everything it hid back on. Done on a change only, never per frame.
   */
  Humanoid.prototype.showOnly = function (joint) {
    if ((this._only || null) === (joint || null)) return;
    if (this._hid) for (const m of this._hid) m.visible = true;
    this._hid = null;
    this._only = joint || null;
    if (!joint) return;
    const keep = this.joints[joint];
    this._hid = [];
    this.root.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      for (let q = o.parent; q; q = q.parent) if (q === keep) return;
      o.visible = false;
      this._hid.push(o);
    });
  };

  const _ik = new THREE.Vector3();
  /**
   * The arm on that side ('L' or 'R') reaching for P (a world point: a door's handle, its frame) by w, over the
   * pose animate() has set: a two-bone solve, the shoulder swinging and splaying, the elbow bending. Call it
   * after the rig is placed (player.js's door beat); out of reach, the hand goes as far as it can that way.
   */
  Humanoid.prototype.reach = function (side, P, w) {
    if (!(w > 0.001)) return;
    const J = this.joints;
    const sh = J['shoulder' + side];
    const el = J['elbow' + side];
    sh.parent.updateWorldMatrix(true, false);
    const p = sh.parent.worldToLocal(_ik.copy(P)).sub(sh.position);
    const lu = Math.abs(el.position.y);
    const lf = 0.3; // (the hand's middle below the elbow)
    const d = clamp(p.length(), 0.1, lu + lf - 0.01);
    p.setLength(d);
    const th = -Math.acos(clamp((d * d - lu * lu - lf * lf) / (2 * lu * lf), -1, 1));
    const hy = -lu - lf * Math.cos(th);
    const hz = -lf * Math.sin(th);
    const b = Math.asin(clamp(-p.x / hy, -1, 1));
    const a = Math.atan2(p.z, p.y) - Math.atan2(hz, hy * Math.cos(b));
    const r = sh.rotation;
    r.x += VH.math.angleDelta(r.x, a) * w;
    r.z += VH.math.angleDelta(r.z, b) * w;
    el.rotation.x += (th - el.rotation.x) * w;
    sh.updateMatrixWorld(true);
  };

  // _swimPose's scratch (it runs every frame for every swimmer, online too: nothing allocated per call).
  const SWIM_KEYS = ['hipL', 'hipR', 'kneeL', 'kneeR', 'ankleL', 'ankleR', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'lean', 'twist', 'roll', 'headPitch', 'headYaw', 'legSplay'];
  const SWIM_DIVE = [['hipL', 0.05], ['hipR', 0.05], ['kneeL', 0.05], ['kneeR', 0.05], ['ankleL', -0.7], ['ankleR', -0.7], ['shoulderL', 3.05], ['shoulderR', 3.05], ['elbowL', 0.05], ['elbowR', 0.05], ['lean', 0], ['twist', 0], ['roll', 0], ['headPitch', 0.15], ['headYaw', 0], ['legSplay', 0]];
  const _swTr = {};
  const _swCr = {};
  const _swAl = [0, 0, 0];
  const _swAr = [0, 0, 0];
  /** The crawl: one arm round at phase ph, into out = [shoulder, splay, elbow]. */
  function swimArm(ph, out) {
    const a = ((ph % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    if (a < Math.PI) {
      // the pull: from out ahead to the hip, under him
      out[0] = 3.0 * (1 - a / Math.PI);
      out[1] = 0.12;
      out[2] = 0.3 + 0.35 * Math.sin(a);
      return out;
    }
    const r = (a - Math.PI) / Math.PI; // the recovery: up out of the water, elbow high, forward again
    out[0] = 3.0 * r;
    out[1] = 0.12 + 0.95 * Math.sin(r * Math.PI);
    out[2] = 0.25 + 1.5 * Math.sin(r * Math.PI);
    return out;
  }

  /** Shared see-through material for the challenge ghost. */
  /**
   * Swimming (swim.js), blended over the body by k.w: treading water upright (legs cycling, hands
   * sculling at the surface) or the front crawl by k.crawl (swim.js turns the whole rig belly-down):
   * the arms over in turn by k.stroke (rad: pull under the body, recover out of the water with the
   * elbow high), a flutter kick, the body rolling and the head turning to breathe; k.fast a harder
   * stroke; k.dive streamlined, arms over the head, for a dive in.
   */
  Humanoid.prototype._swimPose = function (T, k) {
    const L = VH.math.lerp;
    const w = k.w;
    const c = clamp(k.crawl || 0, 0, 1);
    const s = k.stroke || 0;
    const t = k.t || 0;
    const fast = k.fast || 0;
    // Treading: an eggbeater kick, hands sculling out at the sides, leaning a little forward.
    const tr = _swTr;
    tr.hipL = 0.75 + 0.3 * Math.sin(s * 1.6);
    tr.hipR = 0.75 + 0.3 * Math.sin(s * 1.6 + Math.PI);
    tr.kneeL = 1.25 + 0.45 * Math.sin(s * 1.6 + 1.2);
    tr.kneeR = 1.25 + 0.45 * Math.sin(s * 1.6 + 1.2 + Math.PI);
    tr.ankleL = tr.ankleR = -0.3;
    tr.shoulderL = 0.55 + 0.18 * Math.sin(s * 2);
    tr.shoulderR = 0.55 + 0.18 * Math.sin(s * 2 + 0.6);
    tr.splay = 1.0 + 0.22 * Math.sin(s * 2 + 1.1);
    tr.elbowL = tr.elbowR = 0.75;
    tr.lean = 0.18;
    tr.twist = 0;
    tr.roll = 0;
    tr.headPitch = -0.25;
    tr.headYaw = 0.25 * Math.sin(t * 0.35);
    tr.legSplay = 0.18;
    // The crawl: each arm round in turn (left on s, right half a turn behind).
    const al = swimArm(s, _swAl);
    const ar = swimArm(s + Math.PI, _swAr);
    const kick = (0.12 + 0.1 * fast) * Math.sin(s * 3);
    const cr = _swCr;
    cr.hipL = kick - 0.06;
    cr.hipR = -kick - 0.06;
    cr.kneeL = 0.08 + Math.max(0, kick) * 0.6;
    cr.kneeR = 0.08 + Math.max(0, -kick) * 0.6;
    cr.ankleL = cr.ankleR = -0.65;
    cr.shoulderL = al[0];
    cr.shoulderR = ar[0];
    cr.splayL = al[1];
    cr.splayR = ar[1];
    cr.elbowL = al[2];
    cr.elbowR = ar[2];
    cr.lean = 0;
    cr.twist = 0.12 * Math.sin(s);
    cr.roll = 0;
    cr.headPitch = -0.75;
    cr.headYaw = 0.55 * Math.max(0, Math.sin(s)) * (1 - fast * 0.5);
    cr.legSplay = 0.05;
    for (let i = 0; i < SWIM_KEYS.length; i++) {
      const key = SWIM_KEYS[i];
      T[key] = L(T[key] === undefined ? 0 : T[key], L(tr[key], cr[key], c), w);
    }
    const spl = L(tr.splay, (cr.splayL + cr.splayR) / 2, c);
    T.splay = L(T.splay === undefined ? 0 : T.splay, spl, w);
    // (Each arm's own swing out to the side, as offsets from the splay: the stance code adds them.)
    T.splayDL = L(T.splayDL || 0, L(tr.splay, cr.splayL, c) - T.splay, w);
    T.splayDR = L(T.splayDR || 0, L(tr.splay, cr.splayR, c) - T.splay, w);
    T.pelvisY = L(T.pelvisY, 0.97, w);
    // A dive: straight as an arrow, arms together over the head.
    const d = k.dive || 0;
    if (d > 0.001) {
      const dd = d * w;
      for (let i = 0; i < SWIM_DIVE.length; i++) T[SWIM_DIVE[i][0]] = L(T[SWIM_DIVE[i][0]], SWIM_DIVE[i][1], dd);
      T.splay = L(T.splay, 0.12, dd);
      T.splayDL = L(T.splayDL, 0, dd);
      T.splayDR = L(T.splayDR, 0, dd);
    }
  };

  Humanoid.ghostMaterial = function ghostMaterial() {
    if (!Humanoid._ghostMat) {
      Humanoid._ghostMat = new THREE.MeshStandardMaterial({
        color: 0x7fe8ff, emissive: new THREE.Color(0.15, 0.7, 0.9), roughness: 0.4, metalness: 0,
        transparent: true, opacity: 0.36, depthWrite: false,
      });
    }
    return Humanoid._ghostMat;
  };

  Humanoid.JAY_LOOK = JAY_LOOK;
  Humanoid.material = material;
  Humanoid.setNightFill = setNightFill;
  Humanoid.nightFill = NIGHT_FILL; // shared uniform for the instanced crowd
  VH.Humanoid = Humanoid;
})();
