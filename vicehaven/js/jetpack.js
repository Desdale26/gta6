/*
 * jetpack.js — Dr Ferrante's rocket pack (VH.Jetpack): its flight, its look and its fire.
 *
 * Found in the Paloma Observatory (skysports.js hides it there). The jetpack key lights it
 * and cuts it; lit, it is on his back in place of the parachute pack.
 *
 *   JP          the numbers: 18 m/s cruising, 34 m/s on the boost (Shift), 10 m/s up and
 *               down, a 400 m ceiling where the air gets too thin for it
 *   liftoff()   on the ground with it lit, the jump key lifts him off
 *   step()      one step of flight (player.js hands it over while it is lit and he is off
 *               the ground): hover by itself, the jump key climbs, crouch sinks, the move
 *               keys fly him where the view looks (he faces it too, so a one-handed gun
 *               points where he looks), the sprint key boosts. Into a wall at boost speed
 *               knocks him out of the air.
 *   Rig         the pack itself (twin tanks, a hood, two nozzles; one mesh on the spine),
 *               and its flames (one additive mesh, both nozzles, sized every frame by the
 *               thrust and flickering), and the body's tilt into the way he is flying
 *   POSE        the legs dangling, the hands on the grips (the arms drop out of it to aim)
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp, damp, dampAngle, smoothstep, lerp } = VH.math;

  const JP = {
    cruise: 18, //     m/s with the move keys
    boost: 34, //      ... and the sprint key held
    accel: 13, //      m/s² towards that
    boostAccel: 20,
    climb: 10, //      m/s up (jump) and down (crouch)
    hoverRate: 3.2, // how quickly the vertical speed follows the keys
    drag: 1.3, //      how quickly he coasts to a hover with no keys
    ceiling: 400, //   m: the thrust fades out above this
    crash: 20, //      m/s square into a wall that knocks him out of the air
    turn: 5, //        how quickly he turns to face the view
  };

  /** On the ground with it lit: the jump key lifts him off. Returns true if it did. */
  function liftoff(p) {
    if (!p.input.consume('jump')) return false;
    p.grounded = false;
    p.state = 'air';
    p.vel.y = 6;
    p._coyote = 0;
    p._fallStartY = p.pos.y;
    p.jet.air = 0;
    VH.events.emit('jetpack:liftoff', {});
    return true;
  }

  /** One step of flight. move/mag: the move keys (camera-relative), camYaw: where the view looks. */
  function step(p, dt, camYaw, move, mag) {
    const j = p.jet;
    const inp = p.input;
    j.air = (j.air || 0) + dt;
    p._fallStartY = p.pos.y; // (held up by the pack, he isn't falling: a fall counts from where it lets go)
    const up = inp.down('jump') ? 1 : 0;
    const down = inp.down('crouch') ? 1 : 0;
    inp.discard('jump');
    inp.discard('crouch'); // (crouch is held to sink, not a toggle up here)
    const boost = inp.down('sprint') && mag > 0.1;
    // Up and down: the keys, or a hover that holds the height; thinner air up high.
    const thin = 1 - smoothstep(JP.ceiling - 60, JP.ceiling, p.pos.y);
    const wantVy = (up * thin - down) * JP.climb;
    p.vel.y = damp(p.vel.y, wantVy, JP.hoverRate, dt) - (1 - thin) * 9.8 * dt;
    // Across: where the move keys point, relative to the view.
    const fx = Math.sin(camYaw);
    const fz = Math.cos(camYaw);
    let wx = fx * move.y - fz * move.x;
    let wz = fz * move.y + fx * move.x;
    const wl = Math.hypot(wx, wz);
    const top = boost ? JP.boost : JP.cruise;
    if (wl > 0.05) {
      wx /= wl;
      wz /= wl;
      const k = mag < 0.05 ? 0 : inp.lastDevice === 'gamepad' ? mag : 1;
      const tx = wx * top * k;
      const tz = wz * top * k;
      const dx = tx - p.vel.x;
      const dz = tz - p.vel.z;
      const dl = Math.hypot(dx, dz);
      const st = (boost ? JP.boostAccel : JP.accel) * dt;
      if (dl <= st) {
        p.vel.x = tx;
        p.vel.z = tz;
      } else {
        p.vel.x += (dx / dl) * st;
        p.vel.z += (dz / dl) * st;
      }
    } else {
      const k = Math.exp(-JP.drag * dt);
      p.vel.x *= k;
      p.vel.z *= k;
    }
    // Facing where the view looks (a one-handed gun points there); the thrust and the tilt for the look.
    p.heading = dampAngle(p.heading, camYaw, JP.turn, dt);
    j.boost = boost ? 1 : 0;
    j.thrust = clamp(0.55 + up * 0.45 - down * 0.35 + (boost ? 0.35 : 0) + Math.min(1, Math.hypot(p.vel.x, p.vel.z) / JP.boost) * 0.2, 0.2, 1.3) * (0.4 + 0.6 * thin);
  }

  // ------------------------------------------------------------ the look
  // The legs dangling (one a little ahead), the hands on the grips by the hips.
  const POSE_ALL = { w: 1, hipL: 0.32, hipR: 0.08, kneeL: 0.55, kneeR: 0.4, ankleL: 0.45, ankleR: 0.35, shoulderL: 0.35, shoulderR: 0.35, elbowL: 1.2, elbowR: 1.2, splay: 0.32 };
  // (Aiming: the legs only; the arms do what the gun wants.)
  const POSE_LEGS = { w: 1, hipL: 0.32, hipR: 0.08, kneeL: 0.55, kneeR: 0.4, ankleL: 0.45, ankleR: 0.35 };

  const FLAME_V = /* glsl */ `
    attribute float aCore;
    varying float vCore;
    varying float vY;
    void main() {
      vCore = aCore;
      vY = -position.y;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;
  const FLAME_F = /* glsl */ `
    uniform float uK;
    uniform float uT;
    varying float vCore;
    varying float vY;
    void main() {
      float f = 0.8 + 0.2 * sin(uT * 61.0 + vY * 9.0);
      vec3 hot = mix(vec3(1.0, 0.45, 0.12), vec3(0.55, 0.75, 1.0), vCore);
      float a = (1.0 - smoothstep(0.0, 1.0, vY / (0.15 + 0.85 * uK))) * uK * f;
      gl_FragColor = vec4(hot * (2.2 + vCore * 1.6) * a, 1.0);
    }
  `;

  const _q = new THREE.Quaternion();
  const _q2 = new THREE.Quaternion();
  const _e = new THREE.Euler(0, 0, 0, 'YXZ');
  const _v = new THREE.Vector3();
  const _w = new THREE.Vector3();

  class Rig {
    /** The pack on a rig's spine (hidden until worn), and its flames. */
    constructor(model) {
      const gb = new VH.GeometryBuilder();
      const tank = VH.col(0xc9ccd2);
      const dark = VH.col(0x2b2f36);
      const red = VH.col(0xd8262e);
      const brass = VH.col(0xc8a040);
      // Two tanks with domed caps (boxes stepped in), the hood between them, the nozzles under.
      for (const x of [-0.1, 0.1]) {
        gb.box(x - 0.075, 0.12, -0.33, x + 0.075, 0.52, -0.18, tank, { bottom: true });
        gb.box(x - 0.055, 0.52, -0.31, x + 0.055, 0.57, -0.2, tank);
        gb.box(x - 0.077, 0.38, -0.335, x + 0.077, 0.41, -0.175, red);
        gb.box(x - 0.05, 0.05, -0.3, x + 0.05, 0.12, -0.21, dark, { bottom: true }); // the nozzle
        gb.box(x - 0.056, 0.035, -0.306, x + 0.056, 0.05, -0.204, brass, { bottom: true });
      }
      gb.box(-0.03, 0.18, -0.3, 0.03, 0.5, -0.2, dark);
      gb.box(-0.16, 0.42, -0.2, 0.16, 0.48, -0.12, dark); // the frame across the shoulders
      for (const x of [-0.105, 0.105]) {
        gb.box(x - 0.024, 0.47, -0.14, x + 0.024, 0.52, 0.12, dark); // the straps
        gb.box(x - 0.024, 0.06, 0.112, x + 0.024, 0.5, 0.132, dark);
      }
      gb.box(-0.12, 0.27, 0.118, 0.12, 0.31, 0.136, dark);
      this.mesh = new THREE.Mesh(gb.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.55 }));
      this.mesh.castShadow = true;
      this.mesh.visible = false;
      this.mesh.name = 'jetpack';
      model.joints.spine.add(this.mesh);
      // The flames: a long outer cone and a short blue core under each nozzle, one geometry.
      const pos = [];
      const core = [];
      const idx = [];
      const cone = (x, len, r, c) => {
        const base = pos.length / 3;
        const N = 8;
        for (let i = 0; i < N; i++) {
          const a = (i / N) * Math.PI * 2;
          pos.push(x + Math.cos(a) * r, 0.04, -0.255 + Math.sin(a) * r);
          core.push(c);
        }
        pos.push(x, 0.04 - len, -0.255);
        core.push(c);
        for (let i = 0; i < N; i++) idx.push(base + i, base + ((i + 1) % N), base + N);
        // A cap over the top, so the cone reads from above.
        pos.push(x, 0.04, -0.255);
        core.push(c);
        for (let i = 0; i < N; i++) idx.push(base + ((i + 1) % N), base + i, base + N + 1);
      };
      for (const x of [-0.1, 0.1]) {
        cone(x, 1.0, 0.055, 0);
        cone(x, 0.45, 0.03, 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('aCore', new THREE.Float32BufferAttribute(core, 1));
      g.setIndex(idx);
      this.flameU = { uK: { value: 0 }, uT: { value: 0 } };
      this.flame = new THREE.Mesh(g, new THREE.ShaderMaterial({
        uniforms: this.flameU, vertexShader: FLAME_V, fragmentShader: FLAME_F,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
      }));
      this.flame.frustumCulled = false;
      this.flame.visible = false;
      this.flame.name = 'jetpack flame';
      model.joints.spine.add(this.flame);
      this.k = 0;
      this.tiltF = 0;
      this.tiltS = 0;
      this._puff = 0;
      this._warm = 0;
    }

    /** Drawn once out of sight (no first-use shader hitch). */
    warm() {
      this._warm = 2;
      this.flameU.uK.value = 0;
      this.flame.visible = true;
      this.mesh.visible = true;
      this.mesh.scale.setScalar(0.001);
    }

    /**
     * Every frame: worn or not, the flame's size (thrust, flickering), the body's tilt into the flight, a few
     * sparks and a smoke trail, and a dust ring on the ground under a low hover.
     */
    update(p, dt, rp, root) {
      const j = p.jet;
      const worn = !!j && p.state !== 'vehicle';
      if (this._warm > 0) {
        this._warm--;
        if (this._warm === 0) this.mesh.scale.setScalar(1);
        else return;
      }
      this.mesh.visible = worn;
      const flying = worn && j.lit && p.state === 'air';
      const target = !worn || !j.lit ? 0 : flying ? j.thrust || 0.6 : 0.18;
      this.k = damp(this.k, target, 14, dt);
      this.flameU.uK.value = this.k * (0.9 + Math.random() * 0.2);
      this.flameU.uT.value += dt;
      this.flame.visible = this.k > 0.02;
      // Leaning into the way he flies: forward speed tips him forward, sideways rolls him.
      const fx = Math.sin(p.heading);
      const fz = Math.cos(p.heading);
      const vf = flying ? p.vel.x * fx + p.vel.z * fz : 0;
      const vs = flying ? p.vel.x * fz - p.vel.z * fx : 0;
      this.tiltF = damp(this.tiltF, clamp(vf / JP.boost, -0.6, 1) * 0.55, 4, dt);
      this.tiltS = damp(this.tiltS, clamp(vs / JP.cruise, -1, 1) * 0.35, 4, dt);
      if (flying && root) {
        _e.set(this.tiltF, p.heading, -this.tiltS, 'YXZ');
        root.quaternion.setFromEuler(_e);
      }
      if (!flying || dt <= 0) return;
      // Exhaust: sparks out of the nozzles and a thin trail of smoke, a few a second.
      const fx2 = VH.game && VH.game.fx;
      if (!fx2) return;
      this._puff -= dt;
      if (this._puff <= 0) {
        this._puff = 0.05;
        this.flame.updateMatrixWorld();
        _v.set(0, -0.35 * this.k, -0.255).applyMatrix4(this.flame.matrixWorld);
        _w.set(0, -1, 0).transformDirection(this.flame.matrixWorld);
        const s = 4 + this.k * 6;
        fx2.glow.emit({ x: _v.x, y: _v.y, z: _v.z, vx: _w.x * s + p.vel.x * 0.6, vy: _w.y * s + p.vel.y * 0.6, vz: _w.z * s + p.vel.z * 0.6, life: 0.12, size: 0.22 * this.k, size1: 0.05, r: 7, g: 3.4, b: 1.0, a: 0.9, drag: 2 });
        if (Math.random() < 0.6) fx2.soft.emit({ x: _v.x, y: _v.y, z: _v.z, vx: _w.x * 2, vy: _w.y * 2, vz: _w.z * 2, life: 1.0 + Math.random() * 0.6, size: 0.18, size1: 1.1, r: 0.72, g: 0.72, b: 0.74, a: 0.16, drag: 1.4, grav: -0.3 });
        // Low over the ground: the blast kicks up dust.
        const agl = p.pos.y - p.physics.groundHeight(p.pos.x, p.pos.z, p.pos.y + 0.5);
        if (agl < 5 && Math.random() < 0.5) fx2.dust(p.pos.x, p.pos.y - agl, p.pos.z, 1);
      }
    }
  }

  VH.Jetpack = { JP, liftoff, step, Rig, POSE_ALL, POSE_LEGS };
})();
