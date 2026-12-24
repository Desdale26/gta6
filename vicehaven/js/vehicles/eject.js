/*
 * eject.js — the Talon's ejection seat (VH.Eject, game.vehicles.eject).
 *
 * F high up in a jet that has one (SPECS air.eject; skycine.js doorBeat decides, player.js eject flies him): the
 * canopy blows off and tumbles away behind, the seat fires up out of the cockpit on a rocket flare and a smoke
 * trail with Jay strapped in while the jet flies on beneath, and at the top he kicks free of the seat, which
 * tumbles away. This file is the two props and their smoke and fire:
 *
 *   the canopy   the jet's own (entry.js canopyOf: the half of its glass that lifts), in its glass, thrown up and
 *                back on the charge and tumbling away; the jet's glass is left without it for good
 *   the seat     a small merged model in the jet's own paint material (no new shader), drawn under Jay while he
 *                rides it (player.js _ejectVisual: seatTo), then let go at the top (kick) to tumble away
 *
 * Both are built, and drawn once into the picture's own target, when he gets into the jet, never on the frame
 * it fires; they are taken out of the scene a few seconds after. One jet's worth at a time (a second ejection
 * takes them over). Times are game seconds (vehicles.update: slow motion slows them too).
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp } = VH.math;

  const FIRE = 0.12; //       the canopy charge to the seat's motor (game s: player.js EJECT.fire)
  const BURN = 0.32; //       the motor burning
  const CANOPY_LIFE = 5; //   and how long each prop stays about after it is thrown or let go
  const SEAT_LIFE = 4.5;
  const UP = new THREE.Vector3(0, 1, 0);

  // Scratch (no allocation per frame).
  const _v = new THREE.Vector3();
  const _w = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _m = new THREE.Matrix4();
  const _s = new THREE.Vector3();
  const _eu = new THREE.Euler();

  /** The seat (its frame: the cushion's top middle at the origin, x left, y up, z ahead), one merged geometry. */
  function seatGeometry() {
    const Kit = VH.AircraftKit;
    const k = new Kit();
    const FRAME = 0x34383c;
    const PAD = 0x5b6148;
    const RAIL = 0x7d8287;
    const MOTOR = 0x26282a;
    const YELLOW = 0xd8b02a;
    const BLACK = 0x161718;
    const tilt = -0.16; // (the back leaning back)
    k.box(0.48, 0.08, 0.48, 0, -0.07, 0.02, FRAME); //        pan
    k.box(0.42, 0.06, 0.42, 0, -0.01, 0.03, PAD); //          cushion
    for (const s of [1, -1]) k.box(0.04, 0.24, 0.46, s * 0.26, 0.02, 0.02, FRAME); // side guards
    k.box(0.48, 0.84, 0.1, 0, 0.38, -0.27, FRAME, tilt); //  back
    k.box(0.4, 0.64, 0.06, 0, 0.37, -0.2, PAD, tilt); //     back cushion
    k.box(0.38, 0.3, 0.18, 0, 0.9, -0.36, FRAME, tilt); //   headrest box (the canopy breaker, the chute packed in it)
    k.box(0.3, 0.2, 0.05, 0, 0.88, -0.26, PAD, tilt); //     headrest pad
    k.box(0.39, 0.045, 0.19, 0, 0.98, -0.37, YELLOW, tilt); // warning band
    for (const s of [1, -1]) k.box(0.05, 1.16, 0.06, s * 0.21, 0.36, -0.38, RAIL, tilt); // guide rails
    // The pull handle between his knees: a yellow and black loop.
    k.box(0.16, 0.035, 0.035, 0, 0.05, 0.27, YELLOW);
    for (const s of [1, -1]) k.box(0.03, 0.08, 0.03, s * 0.07, 0.02, 0.26, BLACK);
    // The rocket motor under the pan and its nozzle (the flare comes out of it: _burn).
    k.cyl(0.1, 0.1, 0.36, 10, 0, -0.27, -0.06, MOTOR, Math.PI / 2);
    k.cyl(0.07, 0.11, 0.12, 10, 0, -0.5, -0.06, BLACK, Math.PI / 2);
    return k.geometry();
  }

  class Eject {
    constructor(game, vehicles) {
      this.game = game;
      this.vehicles = vehicles;
      this.seatGeo = null;
      this.seat = null; //    { group, mesh, vel, spin, t, held, live }
      this.canopy = null; //  { group, mesh, vel, spin, t, live }
      this.t = -1; //         since the charge fired (-1: none)
      this._dt = 0; //        this frame's (game) step
      this._last = new THREE.Vector3(); // the nozzle last frame (the smoke trail laid along its way)
      this._lastOk = false;
      // Into a jet with a seat: its props ready (and drawn once) before he could need them.
      VH.events.on('vehicle:enter', (e) => {
        const v = e && e.v;
        if (v && v.air && v.air.eject && !v.puppet) this._prepare(v);
      });
      VH.events.on('player:eject', (e) => {
        if (e.phase === 'fire') this.fire(e.v);
        else if (e.phase === 'kick') this.kick();
      });
    }

    /** How many props are in the scene (tools/para-test.mjs). */
    live() {
      return (this.seat && this.seat.live ? 1 : 0) + (this.canopy && this.canopy.live ? 1 : 0);
    }

    /** The props for jet v: built once, in its own materials, and drawn once into the picture's target. */
    _prepare(v) {
      const m = v.model;
      if (!m || !m.paint || !VH.AircraftKit) return;
      if (!this.seatGeo) this.seatGeo = seatGeometry();
      if (!this.seat) {
        const g = new THREE.Group();
        const mesh = new THREE.Mesh(this.seatGeo, m.paint); // (no shadow: high in the sky it has nothing to fall on, and no depth shader to build)
        g.add(mesh);
        g.name = 'eject-seat';
        this.seat = { group: g, mesh, vel: new THREE.Vector3(), spin: new THREE.Vector3(), t: 0, held: false, live: false };
      }
      if (!this.canopy) {
        const g = new THREE.Group();
        const mesh = new THREE.Mesh(undefined, undefined);
        g.add(mesh);
        g.name = 'eject-canopy';
        this.canopy = { group: g, mesh, vel: new THREE.Vector3(), spin: new THREE.Vector3(), t: 0, live: false, center: new THREE.Vector3() };
      }
      if (this.seat.live || this.canopy.live) return; // (in use: taken over when it fires)
      this.seat.mesh.material = m.paint;
      const E = this.vehicles.entry;
      const cut = E && E.canopyOf ? E.canopyOf(v) : null;
      const cm = this.canopy.mesh;
      if (cut && m.glassMesh) {
        if (!cut.lift.boundingBox) cut.lift.computeBoundingBox();
        cut.lift.boundingBox.getCenter(this.canopy.center);
        cm.geometry = cut.lift;
        cm.material = m.glassMesh.material;
        cm.position.copy(this.canopy.center).negate(); // (turned about its own middle)
        cm.visible = true;
      } else cm.visible = false;
      this._compile();
    }

    /** Both props' shaders built now, into the picture's own target (postfx.js), as entry.js does for doors. */
    _compile() {
      const G = this.game;
      const R = G.renderer && G.renderer.renderer;
      if (!R || !R.compile || !G.scene) return;
      const post = G.renderer.post;
      const prev = R.getRenderTarget();
      R.setRenderTarget(post && post.enabled && post.sceneRT ? post.sceneRT : null);
      for (const p of [this.seat, this.canopy]) {
        if (!p || !p.mesh.visible || !p.mesh.geometry) continue;
        const parent = p.group.parent;
        if (!parent) G.scene.add(p.group);
        try {
          R.compile(p.group, G.renderer.camera, G.scene);
        } catch (err) {
          // (Built on first use then.)
        }
        if (!parent) G.scene.remove(p.group);
      }
      // (And the flare's and the smoke's, in case nothing has burnt or smoked yet this session.)
      const fx = G.fx;
      for (const pool of fx ? [fx.soft, fx.glow] : []) {
        if (!pool || !pool.points) continue;
        try {
          R.compile(pool.points, G.renderer.camera, G.scene);
        } catch (err) {
          // (as above)
        }
      }
      R.setRenderTarget(prev);
    }

    /** The charge: the canopy off jet v and tumbling away, the seat in the cockpit (riding with Jay from now). */
    fire(v) {
      const G = this.game;
      if (!this.seat || !this.canopy) this._prepare(v);
      if (!this.seat) return;
      const was = this.seat.live || this.canopy.live;
      this.stop();
      // (Still out from an ejection a moment before, they were never made ready for this jet (_prepare leaves props in
      // use alone): its canopy now, or it would stay on the jet and he would go up through it.)
      if (was) this._prepare(v);
      this.t = 0;
      this._lastOk = false;
      const m = v.model;
      const c = this.canopy;
      if (c && c.mesh.visible && m && m.glassMesh) {
        // From where it sits on the jet (the jet's glass is left without it from now on, whatever its door does: entry.js
        // counts canopyUp, so this one never comes back down).
        const gm = m.glassMesh;
        const cut = this.vehicles.entry.canopyOf(v);
        if (cut && c.mesh.geometry === cut.lift) {
          gm.userData.canopyUp = (gm.userData.canopyUp || 0) + 1;
          gm.geometry = cut.stay;
          gm.updateWorldMatrix(true, false); // (the jet's own, as it is now)
          c.group.position.copy(c.center).applyMatrix4(gm.matrixWorld);
          gm.matrixWorld.decompose(_v, c.group.quaternion, c.group.scale);
          G.scene.add(c.group);
          c.live = true;
          c.t = 0;
          // Up off its rails on the charge, nose up and over backwards, a little roll; the jet's speed, which the air
          // takes off it quickly (update).
          _v.copy(UP).applyQuaternion(c.group.quaternion);
          c.vel.copy(v.vel).addScaledVector(_v, 11);
          c.spin.set(-4.2, 0.6, 1.1);
          const fx = G.fx;
          if (fx) {
            for (let i = 0; i < 10; i++) {
              const a = (i / 10) * Math.PI * 2;
              fx.soft.emit({
                x: c.group.position.x + Math.cos(a) * 0.6, y: c.group.position.y - 0.2, z: c.group.position.z + Math.sin(a) * 1.1,
                vx: v.vel.x * 0.92 + Math.cos(a) * 2, vy: 1.5, vz: v.vel.z * 0.92 + Math.sin(a) * 2,
                life: 0.9 + Math.random() * 0.5, size: 0.5, size1: 2.2, r: 0.72, g: 0.71, b: 0.7, a: 0.45, drag: 2.6, grav: 0,
              });
            }
            fx.sparks(c.group.position.x, c.group.position.y, c.group.position.z, 0, 0, 10, 6);
          }
        }
      }
      const s = this.seat;
      s.held = true;
      s.live = true;
      s.t = 0;
      s.group.visible = false; // (until Jay places it under himself: seatTo)
      G.scene.add(s.group);
      const a = G.audio;
      if (a && a.explosion) a.explosion(0.12, 0, 0.45);
    }

    /** Under Jay as he rides it (player.js _ejectVisual): where its cushion is and which way it faces. */
    seatTo(pos, quat) {
      const s = this.seat;
      if (!s || !s.held) return;
      s.group.position.copy(pos);
      s.group.quaternion.copy(quat);
      s.group.visible = true;
      // The motor: a white-hot flare out of the nozzle and a smoke trail, from the charge's FIRE for BURN (here, where
      // the seat is this frame, so the flare stays on the nozzle however fast it goes).
      const b = this.t - FIRE;
      if (b >= 0 && b < BURN) this._burn(s, b, this._dt);
    }

    /** At the top: he kicks free, the seat falls away behind him, turning over. */
    kick() {
      const s = this.seat;
      if (!s || !s.held) return;
      s.held = false;
      s.t = 0;
      const p = this.game.player;
      _v.set(0, 0, -1).applyQuaternion(s.group.quaternion);
      _v.y = 0;
      _v.normalize();
      s.vel.copy(p.vel).addScaledVector(_v, 6.5);
      s.vel.y -= 7;
      s.spin.set(-3.6, 0.5, -0.9);
    }

    /** Everything gone (a new game, quitting to the title, a second ejection). */
    stop() {
      for (const p of [this.seat, this.canopy]) {
        if (!p) continue;
        if (p.group.parent) p.group.parent.remove(p.group);
        p.live = false;
        if (p.held !== undefined) p.held = false;
      }
      this.t = -1;
    }

    /** Every frame (vehicles.update, game seconds): the motor, and the props flying. */
    update(dt) {
      if (this.t < 0 || !(dt > 0)) return;
      this.t += dt;
      this._dt = dt;
      const g = 9.8;
      const c = this.canopy;
      if (c && c.live) {
        c.t += dt;
        // Light and broad: the air takes the jet's speed off it fast, and it tumbles.
        c.vel.y -= g * dt;
        c.vel.multiplyScalar(Math.exp(-2.4 * dt));
        c.group.position.addScaledVector(c.vel, dt);
        this._turn(c.group, c.spin, dt);
        if (c.t > CANOPY_LIFE) this._drop(c);
      }
      const s = this.seat;
      if (s && s.live) {
        s.t += dt;
        const p = this.game.player;
        const ej = p.parachute && p.parachute.eject;
        // (His launch over some other way, the seat with him (knocked out of the sky, a cutscene): let go.)
        if (s.held && !(ej && !ej.done && p.state === 'air')) this.kick();
        if (!s.held) {
          // (Tumbling, it is all drag going along, and heavy falling: it drops behind and below him, never back past him.)
          s.vel.y = (s.vel.y - g * dt) * Math.exp(-0.12 * dt);
          const kh = Math.exp(-1.6 * dt);
          s.vel.x *= kh;
          s.vel.z *= kh;
          s.group.position.addScaledVector(s.vel, dt);
          this._turn(s.group, s.spin, dt);
          if (s.t > SEAT_LIFE) this._drop(s);
        }
      }
      if (!(c && c.live) && !(s && s.live)) this.t = -1;
    }

    _turn(o, w, dt) {
      _q.setFromEuler(_eu.set(w.x * dt, w.y * dt, w.z * dt));
      o.quaternion.multiply(_q);
    }

    _drop(p) {
      if (p.group.parent) p.group.parent.remove(p.group);
      p.live = false;
    }

    /** The rocket under the seat burning (b: seconds into the burn). */
    _burn(s, b, dt) {
      const fx = this.game.fx;
      if (!fx) return;
      if (b < dt * 1.01) {
        const a = this.game.audio;
        if (a && a.rocketLaunch) a.rocketLaunch(0, 0.85);
      }
      _m.compose(s.group.position, s.group.quaternion, _s.set(1, 1, 1));
      _v.set(0, -0.58, -0.06).applyMatrix4(_m); // (the nozzle)
      _w.set(0, -1, 0).applyQuaternion(s.group.quaternion);
      const p = this.game.player;
      const k = 1 - clamp(b / BURN, 0, 1) * 0.5;
      for (let i = 0; i < 3; i++) {
        fx.glow.emit({
          x: _v.x + _w.x * 0.22 * i, y: _v.y + _w.y * 0.22 * i, z: _v.z + _w.z * 0.22 * i,
          vx: p.vel.x + _w.x * 5, vy: p.vel.y + _w.y * 5, vz: p.vel.z + _w.z * 5,
          life: 0.045, size: (0.85 - 0.2 * i) * k, size1: 0.25, r: 9, g: 5 - i, b: 1.6 - 0.4 * i, r1: 6, g1: 1.6, b1: 0.3, a: 1,
        });
      }
      // (The smoke laid along the nozzle's way since last frame, a puff every 40 cm: a trail, not a string of beads,
      // however fast the seat goes and however the frames fall.)
      const L = this._last;
      if (!this._lastOk) L.copy(_v);
      this._lastOk = true;
      const len = L.distanceTo(_v);
      const n = Math.min(10, Math.max(1, Math.round(len / 0.4)));
      for (let i = 1; i <= n; i++) {
        const f = i / n;
        fx.soft.emit({
          x: L.x + (_v.x - L.x) * f + (Math.random() - 0.5) * 0.15, y: L.y + (_v.y - L.y) * f, z: L.z + (_v.z - L.z) * f + (Math.random() - 0.5) * 0.15,
          vx: (Math.random() - 0.5) * 0.8, vy: (Math.random() - 0.5) * 0.6, vz: (Math.random() - 0.5) * 0.8,
          life: 2.6 + Math.random() * 1.2, size: 0.8, size1: 3.6, r: 0.5, g: 0.49, b: 0.48, a: 0.8, drag: 1.2, grav: -0.1,
        });
      }
      L.copy(_v);
      fx._pulse(_v.x, _v.y, _v.z, 5 * k, 0xffa040, 0.06, 18);
    }
  }

  Eject.FIRE = FIRE;
  VH.Eject = Eject;
})();
