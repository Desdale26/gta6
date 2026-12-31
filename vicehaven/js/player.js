/*
 * player.js — Jay Mercer: the on-foot character controller.
 *
 * Runs on the fixed 60 Hz simulation step (main.js) and is drawn
 * interpolated between steps, so movement is identical at any frame rate
 * and smooth on high-refresh displays.
 *
 * Movement model:
 *   - velocity accelerates toward a target (never snaps), with separate
 *     rates for speeding up, slowing down and air control
 *   - walk / run / sprint / crouch speeds, aim-walk while aiming
 *   - buffered jumps and coyote time, so jumps feel reliable
 *   - step-up over kerbs and stairs, snap-down when walking down them
 *   - climb onto ledges up to 1.7 m, vault low walls when running, and
 *     grab a ledge in mid-air after a jump
 *   - fall damage, a knockout and respawn
 *   - skydiving: freefall with real control (dive, flatten, bank and
 *     turn), a canopy opened and shut on a key as often as he likes, its
 *     glide, turns, brakes and flare (skydive.js draws the canopy)
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp, damp, dampAngle, lerp, lerpAngle, smoothstep } = VH.math;

  // How hard the city hits Jay and how quickly he gets his breath back
  // (Settings → Gameplay → Difficulty). Health refills all the way.
  const TOUGHNESS = {
    easy: { taken: 0.4, delay: 2.5, regen: 12 },
    normal: { taken: 0.6, delay: 3.5, regen: 8 },
    hard: { taken: 0.9, delay: 5, regen: 4 },
  };
  // (Multiplayer: Normal for everyone, so every player's body takes hits the same way.)
  const toughness = () => (VH.game && VH.game.mp && VH.game.mp.active ? TOUGHNESS.normal : TOUGHNESS[VH.settings && VH.settings.get('gameplay.difficulty')] || TOUGHNESS.normal);

  const P = {
    radius: 0.3,
    height: 1.8,
    crouchHeight: 1.2,
    eyeHeight: 1.62,
    crouchEye: 1.08,
    stepHeight: 0.45,
    snapDown: 0.4,
    walkSpeed: 1.75,
    runSpeed: 4.6,
    sprintSpeed: 7.4,
    crouchSpeed: 1.9,
    aimSpeed: 2.8,
    accel: 30,
    sprintAccel: 13,
    decel: 24,
    airAccel: 5,
    gravity: 20,
    jumpVelocity: 6.4,
    coyoteTime: 0.12,
    jumpBuffer: 0.15,
    climbMax: 1.7,
    vaultMax: 1.15,
    airGrabReach: 1.3,
    safeFallSpeed: 12,
    fallDamagePerMs: 8,
  };

  class Player {
    constructor(scene, physics, input, settings) {
      this.physics = physics;
      this.input = input;
      this.settings = settings;
      this.name = 'Jay Mercer';

      this.pos = new THREE.Vector3();
      this.prevPos = new THREE.Vector3();
      this.vel = new THREE.Vector3();
      this.heading = Math.PI;
      this.prevHeading = Math.PI;
      this.renderPos = new THREE.Vector3();

      this.grounded = true;
      this.state = 'ground'; // ground | air | climb | dead
      this.crouched = false;
      this.wantCrouch = false;
      this.crouchAmount = 0;
      this.walkToggle = false;
      this.sprinting = false;
      this.aiming = false;
      this.aimAmount = 0;
      this.noclip = false;
      this.godMode = false;

      this.health = 100;
      this.maxHealth = 100;
      this.armor = 0;
      this.maxArmor = 100;
      this.money = 2500;

      this._coyote = 0;
      this._jumpBuffer = 0;
      this._land = 0;
      this._stagger = 0;
      this._stepOffset = 0;
      this._sinceDamage = 99;
      this._deadTimer = 0;
      this._fallStartY = 0;
      this.climb = null;
      this.spawnPoint = { x: 0, y: 0.2, z: 0, yaw: Math.PI };
      this.vehicle = null; // the car Jay is driving (vehicles.js), or null
      this.enteringVehicle = false;
      this.parachute = null; // a skydive (see _skyStep); .open while the canopy is out
      this.chutePack = false; // a parachute on his back (any aircraft has one): a long fall becomes a skydive
      this.skyAgl = 0; // metres above the ground (or the sea) under him while skydiving
      this.skyTurn = 0; // rad/s the view (and with it Jay) turns in a skydive (camera.js)
      this.skyView = { on: false, free: 0, canopy: 0, speed: 0, speedK: 0, turn: 0, wing: 0, chaseYaw: 0, chasePitch: 0, prox: 0 }; // for camera.js
      this.skyAudio = { wind: 0, canopy: 0, flap: 0, warn: 0, prox: 0, wing: 0 }; // for audio.js (prox, wing: skysports.js's whoosh)
      this.hasWingsuit = false; // bought at Cloudbreak, Paloma Field (skysports.js): the wingsuit key spreads it in a freefall
      this.skyPin = false; // held still in the air (a wingsuit course's countdown, challenges.js): not the hands-off canopy of a scene
      this.hasJetpack = false; // found in the Paloma Observatory (skysports.js)
      this.jet = null; // the jetpack, worn (jetpack.js; the jetpack key): { lit, thrust, boost, air }
      this.skyDoor = null; // the aircraft door he dived out of (skycine.js): { v, side, lx, ly, lz }
      this.doorBeat = null; // up out of his seat and out of the door before that dive (startDoorBeat; skycine.js films it)
      this.skyOffset = new THREE.Vector3(); // where he is drawn, from where he is (out of the door)
      this.skyHold = false; // a cinematic is playing (skycine.js): the skydive's keys wait
      this.skyKnocked = 0; // knocked about in a skydive (±1, the side): for the wire, mp-session.js clears it
      this._knockT = 0;
      this.dynamicResolver = null; // set by main.js: pushes Jay out of cars, reports being run over
      this.extraGround = null; // set by main.js: car roofs to stand on

      this.stats = {
        distanceOnFoot: 0, sprintDistance: 0, jumps: 0, climbs: 0, vaults: 0, deaths: 0, longestFall: 0,
        distanceDriven: 0, carsStolen: 0, topSpeed: 0, longestJump: 0, nearMisses: 0, timesArrested: 0,
      };

      this.model = new VH.Humanoid(VH.Humanoid.JAY_LOOK);
      scene.add(this.model.root);
      // The parachute: the pack on his back, the canopy (drawn once while loading so its shader is
      // ready), the pose weights and the wind streaks (skydive.js).
      this._sky = new VH.Skydive.SkyVisual();
      this._skyT = { sky: false, open: false, dive: 0, bank: 0, steer: 0, brake: 0, hSpeed: 0, vy: 0, deployT: -1, bail: false, door: 0, wing: 0, gam: 0, roll: 0 };
      this._chute = new VH.Skydive.Canopy(scene, VH.Skydive.SUNSET);
      this._chute.warm();
      this._streaks = new VH.Skydive.Streaks(scene);
      // The wingsuit's wings (wingsuit.js), drawn once while loading too.
      this._wings = VH.Wingsuit ? new VH.Wingsuit.Membrane(scene) : null;
      if (this._wings) this._wings.warm();
      this._packMesh = this._buildPack();
      this._jetRig = VH.Jetpack ? new VH.Jetpack.Rig(this.model) : null; // (jetpack.js: the pack and its flames)
      if (this._jetRig) this._jetRig.warm();
      VH.events.on('vehicle:enter', (e) => {
        if (!(e && e.v && (e.v.kind === 'plane' || e.v.kind === 'heli'))) return;
        this.chutePack = true;
        // Their shaders built now, in the game's picture, not on the frame the canopy opens (skydive.js).
        this._chute.warm();
        this._streaks.warm();
      });
      this.model.onStep = (speed) => VH.events.emit('player:step', { speed, surface: this.surface() });
      this.surfaceResolver = null; // set by main.js: (x, z, collider) → surface name

      this._resolveOut = { x: 0, z: 0, hit: false };
      this._next = { x: 0, z: 0 };
      this._wade = 0; // 0..1: how deep he stands in the water (swim.js), slowing him down
      this.swim = VH.Swim ? new VH.Swim(this) : null; // in the water: the 'swim' state (swim.js)
    }

    get params() {
      return P;
    }

    // ------------------------------------------------------------- setup
    spawn(sp) {
      this.spawnPoint = Object.assign({}, sp);
      this.teleport(sp.x, sp.z, sp.yaw, sp.y);
      this.health = this.maxHealth;
      this.state = 'ground';
      this.model.root.rotation.set(0, this.heading, 0);
    }

    teleport(x, z, yaw, y) {
      const g = this.physics.groundHeight(x, z, y !== undefined ? y + 2 : 1000);
      this.pos.set(x, g, z);
      this.prevPos.copy(this.pos);
      this.vel.set(0, 0, 0);
      if (yaw !== undefined) this.heading = this.prevHeading = yaw;
      this.grounded = true;
      this.state = 'ground';
      this.climb = null;
      this._stepOffset = 0;
      this._runOut = 0;
      this._sky.reset();
      if (this.swim) this.swim.reset();
    }

    currentHeight() {
      return lerp(P.height, P.crouchHeight, this.crouchAmount);
    }

    eyeHeight() {
      if (this.state === 'swim') return 1.9; // (the camera rides over the water, not in it)
      return lerp(P.eyeHeight, P.crouchEye, this.crouchAmount);
    }

    /** Highest ground under the character's footprint (centre plus four points). */
    _groundFootprint(x, z, maxY) {
      const ph = this.physics;
      const o = P.radius * 0.6;
      let g = ph.groundHeight(x, z, maxY);
      if (this.extraGround) g = Math.max(g, this.extraGround(x, z, maxY));
      g = Math.max(g, ph.groundHeight(x + o, z, maxY));
      g = Math.max(g, ph.groundHeight(x - o, z, maxY));
      g = Math.max(g, ph.groundHeight(x, z + o, maxY));
      g = Math.max(g, ph.groundHeight(x, z - o, maxY));
      return g;
    }

    /** What Jay is standing on: concrete, asphalt, wood, metal, grass or gravel. */
    surface() {
      const ph = this.physics;
      ph.groundHeight(this.pos.x, this.pos.z, this.pos.y + 0.05);
      const col = ph.lastGround;
      if (this.surfaceResolver) return this.surfaceResolver(this.pos.x, this.pos.z, col);
      return 'concrete';
    }

    canStand() {
      return !this.physics.overlaps(this.pos.x, this.pos.z, P.radius * 0.95, this.pos.y + P.crouchHeight - 0.05, this.pos.y + P.height);
    }

    // --------------------------------------------------------- fixed step
    fixedUpdate(dt, camYaw) {
      this.prevPos.copy(this.pos);
      this.prevHeading = this.heading;
      this._sinceDamage += dt;
      // The parachute key only counts in a skydive (Space in a helicopter climbs: not a queued opening).
      if (!this.parachute) this.input.discard('parachute');
      if (!this.parachute) this.input.discard('wingsuit'); // (and the wingsuit key only in one: wingsuit.js)
      this.skyTurn = 0;
      // (A flared landing's run-out is for the moment he touches down: off his feet, in a car or held, it is over.)
      if (this._runOut > 0 && (this.state !== 'ground' || this.frozen)) this._runOut = 0;
      // (The door beat is over the moment he is not aboard that aircraft any more: killed, thrown out, teleported.)
      if (this.doorBeat && !(this.state === 'vehicle' && this.vehicle === this.doorBeat.v)) this.endDoorBeat(false);

      if (this.state === 'dead') {
        this._deadTimer += dt;
        return;
      }
      const T = toughness();
      if (this._sinceDamage > T.delay && this.health < this.maxHealth) this.health = Math.min(this.maxHealth, this.health + dt * T.regen);
      if (this.state === 'vehicle' && this.vehicle) {
        // Riding along: the car carries Jay.
        const v = this.vehicle;
        this.pos.copy(v.pos);
        this.prevPos.copy(v.prevPos);
        this.vel.copy(v.vel);
        this.heading = v.yaw;
        this.prevHeading = v.prevYaw;
        this.grounded = true;
        this.sprinting = false;
        if (this.doorBeat) this._doorBeatStep(dt);
        return;
      }
      if (this.state === 'knocked') {
        this._knockStep(dt);
        return;
      }
      if (this.noclip) {
        this._noclipStep(dt, camYaw);
        return;
      }
      // A wingsuit course's countdown (challenges.js): held where he is in the air, the wings out, the keys waiting.
      if (this.skyPin) {
        this.vel.set(0, 0, 0);
        for (const k of PIN_DROP) this.input.discard(k);
        return;
      }
      // A scene that starts in a skydive doesn't hang him in the air: hands off the keys, the canopy
      // opens by itself and he drifts down under it (_skyStep).
      const handsOff = this.frozen && !!this.parachute && this.state === 'air' && !this.grounded;
      this._handsOff = handsOff;
      if (handsOff) {
        this.input.discard('jump');
        this.input.discard('crouch');
        this.input.discard('parachute');
      }
      if (this.frozen && !handsOff) {
        // Held in place (a challenge countdown): no movement, presses are dropped
        // (unless a menu in the world wants them: the gun shop's card).
        this.vel.set(0, 0, 0);
        if (!this.keepPresses) {
          this.input.discard('jump');
          this.input.discard('crouch');
          this.input.discard('parachute');
        }
        return;
      }
      if (this.state === 'climb') {
        this._climbStep(dt);
        return;
      }
      if (this.state === 'swim' && this.swim) {
        this.swim.step(dt, camYaw);
        return;
      }

      const inp = this.input;
      const move = handsOff ? NO_MOVE : inp.moveVector();
      const mag = Math.min(1, Math.hypot(move.x, move.y));
      const fx = Math.sin(camYaw);
      const fz = Math.cos(camYaw);
      // Right of a direction (sin a, cos a) is (-cos a, sin a).
      let wx = fx * move.y - fz * move.x;
      let wz = fz * move.y + fx * move.x;
      const wl = Math.hypot(wx, wz);
      if (wl > 1e-4) {
        wx /= wl;
        wz /= wl;
      }

      // Toggles.
      if (inp.consume('crouch')) this.wantCrouch = !this.wantCrouch;
      if (inp.consume('walk')) this.walkToggle = !this.walkToggle;
      // (No aiming in freefall: both arms are flying him. Under the canopy he can, one hand off a toggle.)
      this.aiming = inp.down('aim') && !handsOff && !this.skyFree;
      // Firing from the hip turns Jay to face where the shots go (combat.js).
      if (this._fireFaceT > 0) this._fireFaceT -= dt;
      if (this.wantCrouch) this.crouched = true;
      else if (this.crouched && this.canStand()) this.crouched = false;
      this.sprinting = inp.down('sprint') && !this.crouched && !this.aiming && !(this.carrySlow > 0) && mag > 0.3 && this.grounded;
      if (this.sprinting && this.wantCrouch) this.wantCrouch = false;

      let target = P.runSpeed;
      if (this.crouched) target = P.crouchSpeed;
      else if (this.aiming) target = P.aimSpeed;
      else if (this.sprinting) target = P.sprintSpeed;
      else if (this.walkToggle) target = P.walkSpeed;
      // A gently pushed analogue stick walks.
      if (inp.lastDevice === 'gamepad' && mag < 0.55 && !this.sprinting) target = Math.min(target, P.walkSpeed);
      if (this._stagger > 0) target *= 0.35;
      if (this._wade > 0) target *= 1 - 0.45 * this._wade; // wading in the shallows (swim.js)
      if (this.carrySlow > 0) target *= 1 - this.carrySlow; // a minigun or a launcher weighs Jay down
      // Keys are all-or-nothing; a stick scales speed with how far it is pushed.
      const scale = mag < 0.05 ? 0 : inp.lastDevice === 'gamepad' ? mag : 1;
      let desiredX = wx * target * scale;
      let desiredZ = wz * target * scale;
      // Touched down under a flared canopy: he runs it out (still holding the flare key back, too).
      if (this._runOut > 0) {
        this._runOut -= dt;
        const ahead = wl > 0.2 ? (wx * Math.sin(this.heading) + wz * Math.cos(this.heading)) / wl : 0;
        if ((scale === 0 || ahead < 0.3) && this.grounded) {
          const k = P.runSpeed * 1.15 * smoothstep(0, 0.9, this._runOut);
          desiredX = Math.sin(this.heading) * k;
          desiredZ = Math.cos(this.heading) * k;
        }
      }
      // A skydive steers itself (_skyStep), not with the on-foot air control; so does the jetpack (jetpack.js).
      const skyNow = !!this.parachute && !this.grounded;
      const jetLit = !!(this.jet && this.jet.lit);
      const jetNow = jetLit && !this.grounded && !skyNow;

      // Accelerate the horizontal velocity toward the target.
      const vx = this.vel.x;
      const vz = this.vel.z;
      let rate;
      if (this.grounded) {
        const speeding = desiredX * desiredX + desiredZ * desiredZ > vx * vx + vz * vz;
        rate = speeding ? (this.sprinting ? P.sprintAccel : P.accel) : P.decel;
        // Sharp reversals get the stronger rate so turning feels responsive.
        if (desiredX * vx + desiredZ * vz < 0) rate = P.accel;
      } else {
        rate = P.airAccel;
      }
      const dx = desiredX - vx;
      const dz = desiredZ - vz;
      const dl = Math.hypot(dx, dz);
      const maxStep = rate * dt;
      if (skyNow || jetNow) {
        // (_skyStep, or the jetpack, sets the horizontal speed.)
      } else if (dl <= maxStep || dl < 1e-6) {
        this.vel.x = desiredX;
        this.vel.z = desiredZ;
      } else if ((this.grounded || mag > 0.05) && !skyNow) {
        this.vel.x += (dx / dl) * maxStep;
        this.vel.z += (dz / dl) * maxStep;
      }

      // Jump, climb or vault.
      this._jumpBuffer -= dt;
      if (jetLit && this.grounded && !skyNow) VH.Jetpack.liftoff(this); // (lit, the jump key lifts him off instead)
      if (!skyNow && !jetLit && inp.consume('jump')) this._jumpBuffer = P.jumpBuffer; // (in a skydive Space works the canopy: _skyStep)
      this._coyote = this.grounded ? P.coyoteTime : this._coyote - dt;
      if (this._jumpBuffer > 0 && this._coyote > 0) {
        this._jumpBuffer = 0;
        if (this.crouched && this.canStand()) {
          this.wantCrouch = false;
          this.crouched = false;
        }
        const dir = wl > 0.2 ? { x: wx, z: wz } : { x: Math.sin(this.heading), z: Math.cos(this.heading) };
        const hSpeed = Math.hypot(this.vel.x, this.vel.z);
        // At the water's edge facing the water: a dive in (swim.js).
        if (this.grounded && this.swim && this.swim.tryDive(dir.x, dir.z)) return;
        const climb = this._detectClimb(dir, hSpeed, P.climbMax);
        if (climb) {
          this._startClimb(climb);
          return;
        }
        this.vel.y = P.jumpVelocity;
        this.grounded = false;
        this.state = 'air';
        this._coyote = 0;
        this._fallStartY = this.pos.y;
        this.stats.jumps++;
        VH.events.emit('player:jump', {});
      }

      // In the air, grab a ledge that's within reach of the hands.
      if (!this.grounded && !jetNow && this.vel.y < 2.5 && wl > 0.2 && !(skyNow && (this.vel.y < -10 || this.parachute.open || (this.parachute.eject && !this.parachute.eject.done)))) {
        const grab = this._detectClimb({ x: wx, z: wz }, 0, P.airGrabReach, true);
        if (grab) {
          this._startClimb(grab);
          return;
        }
      }

      // Gravity, or a skydive: freefall and the canopy (_skyStep).
      const chute = this.parachute;
      if (chute && (this.grounded || this.state !== 'air')) this._endSky();
      else if (chute) this._skyStep(dt, camYaw, move, mag);
      else if (jetNow) VH.Jetpack.step(this, dt, camYaw, move, mag);
      else if (!this.grounded) {
        this.vel.y = Math.max(-55, this.vel.y - P.gravity * dt);
        // A long way down with a parachute on: a skydive.
        if (this.chutePack && this.vel.y < -6 && this.state === 'air') this._maybeSky(dt);
      }

      // Horizontal move and collision.
      const next = this._next;
      next.x = this.pos.x + this.vel.x * dt;
      next.z = this.pos.z + this.vel.z * dt;
      const h = this.currentHeight();
      const step = this.grounded ? P.stepHeight : 0.12;
      const res = this.physics.resolveCircle(next, P.radius, this.pos.y, this.pos.y + h, step, this._resolveOut);
      if (this.dynamicResolver) {
        const hit = this.dynamicResolver(next, P.radius, this.pos.y, this.pos.y + h, res);
        if (hit) {
          this.vel.x = hit.v.vel.x * 0.75 + hit.nx * 3;
          this.vel.z = hit.v.vel.z * 0.75 + hit.nz * 3;
          this.vel.y = 2 + hit.speed * 0.25;
          this.pos.x = next.x;
          this.pos.z = next.z;
          // (Told first: online, whose car it was and spawn protection decide the knock-out, mp-combat.js.)
          const hitE = { v: hit.v, speed: hit.speed, damage: 8 + hit.speed * 3.2 };
          VH.events.emit('player:hitByCar', hitE);
          this.knock(hitE.damage, 'car');
          return;
        }
      }
      if (res.hit) {
        const vn = this.vel.x * res.x + this.vel.z * res.z;
        // Into a wall at wingsuit speed (a glancing blow slides along it): _wingCrash.
        const wg = skyNow && this.parachute.wing;
        if (wg && wg.on && wg.k > 0.5 && vn < -VH.Wingsuit.WS.crash) {
          this._wingCrash(-vn, res.x, res.z, false);
          return;
        }
        // ... or on the jetpack's boost: knocked out of the air, the pack cut out.
        if (jetNow && vn < -VH.Jetpack.JP.crash) {
          this.jet.lit = false;
          VH.events.emit('jetpack:crash', { speed: -vn });
          this.vel.multiplyScalar(0.3);
          this.throwNext = true;
          this.throwHit = null;
          this.knock(clamp(6 + (-vn - 15) * 2, 8, 60), 'fall');
          return;
        }
        if (vn < 0) {
          this.vel.x -= vn * res.x;
          this.vel.z -= vn * res.z;
        }
      }
      // A canopy is solid too: it keeps him off walls it would run into (_canopyClear).
      const cc = this.parachute;
      if (skyNow && cc && cc.open && (cc.inflate > 0.3 || this._sky.chute.stream > 0.4)) this._canopyClear(next, dt);
      const movedX = next.x - this.pos.x;
      const movedZ = next.z - this.pos.z;
      this.pos.x = next.x;
      this.pos.z = next.z;

      // Vertical: stick to the ground, or fly and land.
      if (this.grounded) {
        const g = this._groundFootprint(this.pos.x, this.pos.z, this.pos.y + P.stepHeight);
        if (g >= this.pos.y - P.snapDown) {
          this._stepOffset += this.pos.y - g;
          this.pos.y = g;
          this.vel.y = 0;
          // Walked down a beach or a slipway into deep water: swimming (swim.js; it also keeps _wade).
          if (this.swim && this.swim.checkGround()) return;
        } else {
          this.grounded = false;
          this.state = 'air';
          this.vel.y = 0;
          this._coyote = P.coyoteTime;
          this._fallStartY = this.pos.y;
        }
      } else {
        const prevY = this.pos.y;
        this.pos.y += this.vel.y * dt;
        if (this.vel.y > 0) {
          const ceil = this.physics.ceilingHeight(this.pos.x, this.pos.z, prevY + 0.3);
          if (ceil < this.pos.y + h) {
            this.pos.y = Math.max(prevY, ceil - h);
            this.vel.y = 0;
          }
        }
        const g = this._groundFootprint(this.pos.x, this.pos.z, Math.max(prevY, this.pos.y) + 0.02);
        // Into deep water (the bay, Willow Lake): a splash and he swims (swim.js).
        if (this.swim) {
          if (this.swim.checkAir(prevY)) return;
        } else {
          const wf = this._waterfront();
          if (wf && this.pos.x > wf.seawallX && g < wf.waterLevel - 0.3) {
            if (prevY >= wf.waterLevel && this.pos.y < wf.waterLevel) this._splash(wf.waterLevel);
            if (this.pos.y < wf.waterLevel && this.vel.y < -2.5) this.vel.y = -2.5;
          }
        }
        if (this.pos.y <= g) {
          this._landOn(g);
        }
      }

      // Facing (a skydive turns him itself).
      const hSpeed = Math.hypot(this.vel.x, this.vel.z);
      let targetHeading = this.heading;
      const facing = this.aiming || this._fireFaceT > 0;
      if (facing) targetHeading = camYaw;
      else if (hSpeed > 0.4 && mag > 0.05) targetHeading = Math.atan2(this.vel.x, this.vel.z);
      if (!(this.parachute && !this.grounded) && !jetNow) this.heading = dampAngle(this.heading, targetHeading, this.grounded ? (facing ? 18 : 11) : 4, dt);

      // Bookkeeping.
      const moved = Math.hypot(movedX, movedZ);
      if (this.grounded) {
        this.stats.distanceOnFoot += moved;
        if (this.sprinting) this.stats.sprintDistance += moved;
      }
      if (this._land > 0) this._land = Math.max(0, this._land - dt * 3.2);
      if (this._stagger > 0) this._stagger -= dt;
      if (this.pos.y < -25) this._fellOutOfWorld();
    }

    // ------------------------------------------------------------ the door beat
    /**
     * F high up in a plane or helicopter (skycine.js doorBeat decides): before the dive he gets up, opens the
     * aircraft's own door (entry.js), steps out onto the sill with a hand on the frame, looks down, crouches and
     * leaps, and the dive out of the door (skydive.js) carries on from that crouch. He is aboard until the leap
     * (state 'vehicle'), so if it is called off he is still in his seat; meanwhile the aircraft flies on steadily
     * (vehicles._playerControls). kind: 'full', 'short' or 'quick' (DOOR_BEAT).
     */
    startDoorBeat(v, kind) {
      const E = VH.game && VH.game.vehicles && VH.game.vehicles.entry;
      if (!E || this.doorBeat || this.vehicle !== v) return false;
      // (Its one door, or the one he got in by: built then, so nothing is built now.)
      const side = v.doorSide || (E.doors.has(v.id + ':-1') && !E.doors.has(v.id + ':1') ? -1 : 1);
      const D = E.doorway(v, side, {});
      const A = v.air || {};
      // Head room out on the sill: a high wing over it (the Skylark's) keeps him stooped.
      let room = 9;
      if (v.kind === 'plane' && A.probes) for (const p of A.probes) if (Math.abs(p[0]) > 3 && p[1] > D.y0) room = Math.min(room, p[1] - D.y0);
      const canopy = D.kind === 'canopy';
      // (A door swung up level over the doorway, the Skylark's under its wing, not right up out of the way: he goes
      // out under it, ducked forward into the dive, head first: tip.)
      const dd = E.door(v, side);
      const over = !!(dd && dd.pr && dd.pr.door === 'gull' && (dd.pr.bail || dd.pr.open) < 2);
      const zm = (D.z0 + D.z1) / 2;
      const fwd = v.vel.x * Math.sin(v.yaw) + v.vel.z * Math.cos(v.yaw);
      const db = (this.doorBeat = {
        v, side, D, kind, canopy,
        tip: over ? DOOR_TIP : 0,
        plan: DOOR_BEAT[kind] || DOOR_BEAT.full,
        t: 0, //  game seconds since F (fixed steps)
        heading: v.yaw, // (what the aircraft holds meanwhile)
        fwd: v.kind === 'heli' && A.vmax ? clamp(fwd / A.vmax, -1, 1) : 0,
        hand: side > 0 ? 'R' : 'L', // facing out of the left door, the front of the doorway is on his right
        stoop: clamp((1.95 - room) / 0.6, 0, 1),
        // (A helicopter wider than its doorway has stub wings under it, the Warden's: he leaps out past their tips.)
        reach: v.kind === 'heli' && v.hx - Math.abs(D.x) > 0.25 ? 1 : 0,
        // (Stooped under a low door frame, his head under its top until it is out past the door: Humanoid
        // _doorPose's stoop k takes 0.105k + 0.115k² m off his 1.82 m.)
        low: canopy ? 0 : clamp((Math.sqrt(0.011 + 0.46 * Math.max(0, 1.88 - (D.y1 - D.y0))) - 0.105) / 0.23, 0, 2.1),
        sill: new THREE.Vector3(canopy ? side * (Math.abs(D.x) + 0.06) : D.x + side * 0.06, D.y0, canopy ? zm + 0.1 : zm),
        feet: new THREE.Vector3(), // where his feet were drawn (the aircraft's frame): the leap starts from there
        out: 0, //    how far out onto the sill he was drawn, and how far open the door
        door: 0,
        skip: false,
        n: 0, //      fixed steps (every third: the way ahead clear still?)
        shown: true, // drawn at all (not through a door still shut)
        pose: { w: 1, hand: 'R', seat: 0, duck: 0, push: 0, step: -1, brace: 0, look: 0, crouch: 0, wind: 0, t: 0 },
      });
      db.feet.copy(db.sill);
      db.pose.hand = db.hand;
      VH.events.emit('player:doorBeat', { v, side, phase: 'start' });
      return true;
    }

    _doorBeatStep(dt) {
      const db = this.doorBeat;
      const v = db.v;
      // Wrecked, gone, or down meanwhile: off (he is still in his seat).
      if (v.removed || v.wrecked || !v.flying) {
        this.endDoorBeat(false);
        return;
      }
      db.t += dt;
      // Something in its way before he would be out and clear after all (it moved, a helicopter drifting, a turn): out
      // now, as a skip is.
      const sc = VH.game.skyCine;
      if (sc && ++db.n % 3 === 0 && sc.courseBlocked(v, Math.max(0, db.plan.leap - db.t) + 0.8)) {
        sc.skip();
        if (this.doorBeat) this.leapNow();
        return;
      }
      if (!db.clunk && db.t >= db.plan.open[0]) {
        db.clunk = true;
        VH.events.emit('vehicle:door', { v, open: true });
      }
      if (db.t >= db.plan.leap) this._leap();
    }

    /** Out at once (F again, a skip, any other way out while it plays): the leap from where he has got to. */
    leapNow() {
      const db = this.doorBeat;
      if (!db) return false;
      db.skip = true;
      return this._leap();
    }

    _leap() {
      const db = this.doorBeat;
      const v = db.v;
      const g = VH.game;
      // From where he was drawn crouched on the sill (not out there yet: a skip, from the sill), so the dive
      // carries on from that very pose (player.js _updateSky; skycine.js keeps it).
      const f = db.out > 0.5 ? db.feet : db.sill;
      this.skyDoor = { v, side: db.side, lx: f.x, ly: f.y, lz: f.z, beat: true, reach: db.reach, tip: db.tip };
      if (db.skip) g.vehicles.entry.holdDoor(v, db.side, Math.max(db.door, 0.75)); // (out of his way)
      this.model.showOnly(null);
      this.model.joints.hipL.visible = this.model.joints.hipR.visible = true;
      g.vehicles._jumpOut(v); // (out of db.side's door)
      this.doorBeat = null;
      g.vehicles.entry.letGo(v, db.side, true);
      VH.events.emit('player:doorBeat', { v, side: db.side, phase: 'leap', skip: db.skip });
      return true;
    }

    /** Called off (a cutscene, the aircraft wrecked or landed): he is in his seat, the door shuts (open: left open). */
    endDoorBeat(open) {
      const db = this.doorBeat;
      if (!db) return;
      this.doorBeat = null;
      this.skyOffset.set(0, 0, 0);
      this.model.showOnly(null);
      this.model.joints.hipL.visible = this.model.joints.hipR.visible = true;
      const E = VH.game && VH.game.vehicles && VH.game.vehicles.entry;
      if (E && !db.v.removed) E.letGo(db.v, db.side, !!open);
      VH.events.emit('player:doorBeat', { v: db.v, side: db.side, phase: 'end' });
    }

    /**
     * F high up in a jet with an ejection seat (SPECS air.eject: the Talon; skycine.js doorBeat decides): the canopy
     * blows off and the seat fires him up out of the cockpit (vehicles/eject.js's props) while the jet flies on beneath,
     * and at the top he kicks free of it into the dive out (_skyStep's launch, _ejectVisual, _ejectKick). He is out of
     * the jet at once, as in any bail-out: it flies on pilotless.
     */
    eject(v) {
      const g = VH.game;
      const seat = (v.air && v.air.eject) || { z: 0, y: v.height * 0.45 };
      this._ejectNext = {
        v, t: 0, fire: EJECT.fire, T: EJECT.fire + EJECT.rise, vy0: (2 * EJECT.height) / EJECT.rise, vx: v.vel.x, vy: v.vel.y, vz: v.vel.z,
        A: new THREE.Vector3(0, 1, 0), q0: new THREE.Quaternion(), done: false, skip: false, chute: false,
        pose: { w: 1, hand: 'R', seat: 1, duck: 0, push: 0, step: -1, brace: 0, look: 0, crouch: 0, wind: 0, t: 0 },
      };
      g.vehicles._jumpOut(v);
      const c = this.parachute;
      const ej = c && c.eject;
      this._ejectNext = null;
      if (!ej) return false;
      // In the seat in the cockpit, sitting as the jet holds him. The seat fires out the way the cockpit faces (A: the
      // jet's up, banked, climbing or upside down as it may be: never back through the jet), and the jet is no car
      // to him while he rises out of it (vehicles.js _ejecting).
      const q = v.q || ej.q0.setFromAxisAngle(SKYV.up, v.yaw);
      ej.q0.copy(q);
      ej.A.set(0, 1, 0).applyQuaternion(q);
      const W = DBV;
      W.pos.set(0, seat.y, seat.z).applyQuaternion(q).add(v.pos);
      // (His middle, which he turns about, just over his hips on the cushion; his feet as he would stand.)
      W.pos.addScaledVector(ej.A, 1 - EJECT.pelvis);
      this.pos.set(W.pos.x, W.pos.y - 1, W.pos.z);
      // (Drawn as the jet is, a step behind and closing: alongside it from the first frame.)
      this.prevPos.copy(this.pos).sub(v.pos).add(v.prevPos || v.pos);
      this.renderPos.copy(this.prevPos);
      this.skyOffset.set(0, 0, 0);
      this.vel.copy(v.vel);
      this.heading = this.prevHeading = v.yaw;
      this._fallStartY = this.pos.y;
      this.skyDoor = null;
      this.skyAgl = this.pos.y - this._surfaceBelow(this.pos.x, this.pos.z, this.pos.y);
      VH.events.emit('player:eject', { v, phase: 'fire' });
      return true;
    }

    /** Out of the seat now (a skip, a knock): as soon as the motor has him clear of the cockpit (_skyStep). */
    ejectNow() {
      const ej = this.parachute && this.parachute.eject;
      if (ej && !ej.done) ej.skip = true;
    }

    /** At the top of the launch: he kicks free of the seat (eject.js lets it fall away) into the dive, as out of a door. */
    _ejectKick() {
      const c = this.parachute;
      const ej = c && c.eject;
      if (!ej || ej.done) return;
      ej.done = true;
      ej.tk = ej.t; // (when: skycine.js's launch shot stays where it got to)
      c.t = 0; // (the keys come in over the dive, as after any bail-out: _skyStep)
      if (ej.t < ej.T) {
        // (Kicked free early, a skip or a knock: out of the seat, so not carried on up by its motor, nor by a
        // climbing jet's climb: a little of it, and the kick.)
        const k = clamp((ej.t - ej.fire) / (ej.T - ej.fire), 0, 1);
        this.vel.addScaledVector(ej.A, -Math.max(0, ej.vy0 * (1 - k) - 2));
        if (this.vel.y > 2) this.vel.y = 2;
      }
      // (A kick off the seat: on ahead of it and a little up, as it falls away behind and below: eject.js kick.)
      this.vel.x += Math.sin(this.heading) * 2.5;
      this.vel.z += Math.cos(this.heading) * 2.5;
      this.vel.y += 1.5;
      this._skyBail = true;
      this.skyOffset.set(0, 0, 0);
      this.skyAgl = this.pos.y - this._surfaceBelow(this.pos.x, this.pos.z, this.pos.y);
      VH.events.emit('player:eject', { v: ej.v, phase: 'kick' });
      if (ej.chute) this._openChute(false); // (the key pressed while he rode the seat: eject's ride, _skyStep)
    }

    /**
     * Riding the ejection seat up (eject): sitting in it as the jet held him, levelled as he rises, and over the last
     * moments tucked into the crouch the dive out of a door starts from (humanoid.js LEAP_CROUCH, skydive.js's move at
     * 0), turned as that dive turns him (about his middle, tipped forward 0.25), so the kick carries straight on into
     * it. The seat (eject.js) is drawn under his hips.
     */
    _ejectVisual(dt, alpha, rp, ej) {
      const W = DBV;
      const t = Math.max(0, ej.t - (1 - alpha) / 60); // (the fixed steps' time, as drawn)
      const k = smoothstep(ej.T - 0.26, ej.T, t);
      const pz = ej.pose;
      pz.t += dt;
      pz.seat = 1 - k;
      pz.crouch = k;
      pz.wind = smoothstep(ej.fire, ej.fire + 0.25, t);
      DOOR_ANIM.door = pz;
      const root = this.model.root;
      root.visible = true;
      this.model.showOnly(null);
      this.model.animate(dt, DOOR_ANIM);
      W.qy.setFromAxisAngle(SKYV.up, this.heading);
      W.qa.copy(ej.q0).slerp(W.qy, smoothstep(ej.fire + 0.1, ej.T - 0.06, t)); // (as the jet held him while the motor drives him out of it, then upright)
      W.q.copy(W.qa).multiply(W.q2.setFromAxisAngle(DBV.ax, 0.25 * k));
      root.quaternion.copy(W.q);
      W.pos.copy(rp);
      W.a.set(0, 1, 0).applyQuaternion(W.q);
      root.position.set(W.pos.x - W.a.x, W.pos.y + 1 - W.a.y, W.pos.z - W.a.z);
      this._packMesh.visible = this.chutePack;
      root.updateMatrixWorld(true);
      const E = VH.game.vehicles && VH.game.vehicles.eject;
      if (E) {
        // (Under his hips, the way the jet faced: he tips forward out of it into the crouch.)
        W.h.setFromMatrixPosition(this.model.joints.pelvis.matrixWorld);
        W.b.set(0, -0.1, 0.02).applyQuaternion(W.qa);
        E.seatTo(W.h.add(W.b), W.qa);
      }
    }

    /**
     * Drawn at the door, in the aircraft's frame: inside by it (out of sight in the cabin, or seated under the
     * Talon's canopy), the door pushed open, out onto the sill and the frame, then into the leap's crouch, turned
     * and placed as the dive out of the door will be (skydive.js applyRoot), feet on the sill, hands on the door.
     */
    _doorBeatVisual(dt, alpha) {
      const db = this.doorBeat;
      const v = db.v;
      const P = db.plan;
      const D = db.D;
      const s = db.side;
      const W = DBV;
      const E = VH.game.vehicles.entry;
      const t = Math.max(0, db.t - (1 - alpha) / 60); // (the fixed steps' time, as drawn)
      // The door: yanked open (moving from the first frame, easing to its stop), swinging on by itself once he lets go.
      const ku = clamp((t - P.open[0]) / (P.open[1] - P.open[0]), 0, 1);
      const k = ku * (2 - ku);
      db.door = k;
      E.holdDoor(v, s, k);
      // Inside by the door, turned toward its handle (or in the Talon's seat), then out onto the sill.
      const out = smoothstep(P.step[0], P.step[1], t);
      db.out = out;
      const zm = (D.z0 + D.z1) / 2;
      let ix, iy, iz, yawIn;
      if (db.canopy) {
        ix = 0;
        iy = D.y0 - 1.8; // (sitting: the seat a little under the rim, legs out ahead)
        iz = zm - 0.2;
        yawIn = 0;
      } else {
        ix = D.x - s * 0.34;
        iy = D.y0;
        iz = Math.min(zm + 0.12, D.z1 - 0.4);
        yawIn = s * (Math.PI / 2 - 0.4);
      }
      const S = db.sill;
      const up = db.canopy ? smoothstep(0, 0.75, out) : out;
      W.feet.set(lerp(ix, S.x, out), lerp(iy, S.y, up) + Math.sin(Math.PI * out) * (db.canopy ? 0.3 : 0.05), lerp(iz, S.z, out));
      const yaw = lerpAngle(yawIn, s * Math.PI / 2, smoothstep(P.step[0] - 0.12, P.step[0] + 0.3, t));
      // The pose (humanoid.js _doorPose).
      const pz = db.pose;
      pz.t += dt;
      pz.seat = db.canopy ? 1 - smoothstep(P.step[0] - 0.08, P.step[0] + 0.3, t) : 0;
      pz.duck = lerp(db.low, Math.max(db.low, db.stoop), out) * (1 - pz.seat);
      pz.push = smoothstep(P.grip - 0.24, P.grip, t) * (1 - smoothstep(P.let, P.let + 0.2, t));
      pz.step = t > P.step[0] && t < P.step[1] ? (t - P.step[0]) / (P.step[1] - P.step[0]) : -1;
      pz.brace = smoothstep(P.step[0] + 0.05, P.step[1] - 0.05, t) * (1 - smoothstep(P.crouch[0], P.crouch[1] - 0.05, t));
      pz.look = smoothstep(P.look - 0.08, P.look + 0.22, t) * (1 - smoothstep(P.crouch[0], P.crouch[1], t));
      pz.crouch = smoothstep(P.crouch[0], P.crouch[1], t);
      pz.wind = smoothstep(0.05, 0.5, k) * (0.4 + 0.6 * smoothstep(4, 40, Math.hypot(v.vel.x, v.vel.z)));
      const root = this.model.root;
      root.visible = true;
      // (Still in the cabin, which has no inside: only his arm, out of the dark doorway to the door.)
      const armOnly = !db.canopy && out < 0.04;
      // (Not even that through a door still shut, but round a sliding door's front edge, where his fingers show.)
      if (armOnly && k < 0.06 && D.kind !== 'slide') root.visible = false;
      db.shown = root.visible; // (skycine.js apply keeps it so)
      this._packMesh.visible = this.chutePack && !armOnly;
      this.model.showOnly(armOnly ? 'shoulder' + db.hand : null);
      DOOR_ANIM.door = pz;
      this.model.animate(dt, DOOR_ANIM);
      // Turned with the aircraft (which pitches and rolls a little) and, into the crouch, by its heading alone,
      // as the dive will turn him; about his middle, as it does.
      const qa = W.qa;
      if (v.renderQ) qa.copy(v.renderQ);
      else qa.setFromAxisAngle(SKYV.up, v.renderYaw);
      W.qy.setFromAxisAngle(SKYV.up, v.renderYaw !== undefined ? v.renderYaw : v.yaw);
      qa.slerp(W.qy, pz.crouch);
      W.q.setFromAxisAngle(SKYV.up, yaw).multiply(W.q2.setFromAxisAngle(DBV.ax, (0.25 + db.tip) * pz.crouch));
      root.quaternion.multiplyQuaternions(qa, W.q);
      W.pos.copy(W.feet);
      if (v.renderQ) W.pos.applyQuaternion(v.renderQ);
      else W.pos.applyAxisAngle(SKYV.up, v.renderYaw);
      W.pos.add(v.renderPos);
      W.a.set(0, 1, 0).applyQuaternion(root.quaternion);
      root.position.set(W.pos.x - W.a.x, W.pos.y + 1 - W.a.y, W.pos.z - W.a.z);
      // Feet down on the sill (or the cabin floor): the body raised or lowered to meet it.
      root.updateMatrixWorld(true);
      const J = this.model.joints;
      const fy = Math.min(W.a.setFromMatrixPosition(J.ankleL.matrixWorld).y, W.b.setFromMatrixPosition(J.ankleR.matrixWorld).y) - 0.05;
      const dy = (W.pos.y - fy) * (db.canopy ? smoothstep(0.3, 0.9, out) : 1);
      root.position.y += dy;
      W.pos.y += dy;
      root.updateMatrixWorld(true);
      // Where that leaves his feet in the aircraft's frame (the leap starts there), and for the camera (skycine.js).
      W.a.subVectors(W.pos, v.renderPos);
      if (v.renderQ) W.a.applyQuaternion(W.q2.copy(v.renderQ).invert());
      else W.a.applyAxisAngle(SKYV.up, -v.renderYaw);
      db.feet.copy(W.a);
      this.skyOffset.subVectors(W.pos, this.renderPos);
      // (His legs while his hips are still in the doorway: the cabins have no insides, so the doorway is a picture
      // on the hull and his knees would poke through it. They come out with him.)
      if (!db.canopy) {
        W.b.setFromMatrixPosition(J.pelvis.matrixWorld).sub(v.renderPos);
        if (v.renderQ) W.b.applyQuaternion(W.q2.copy(v.renderQ).invert());
        else W.b.applyAxisAngle(SKYV.up, -v.renderYaw);
        J.hipL.visible = J.hipR.visible = s * (W.b.x - D.x) > -0.1;
      }
      // His front hand on the door's handle as he pushes it, then on the frame's front edge.
      if (pz.push > 0.01 && E.grip(v, s, W.h)) this.model.reach(db.hand, W.h, pz.push);
      if (pz.brace > 0.01) {
        if (db.canopy) W.h.set(s * 0.3, D.y0 + 0.28, D.z1 - 0.1);
        else W.h.set(D.x + s * 0.03, Math.min(D.y1 - 0.12, D.y0 + 1.2), D.z1 - 0.05);
        if (v.renderQ) W.h.applyQuaternion(v.renderQ);
        else W.h.applyAxisAngle(SKYV.up, v.renderYaw);
        this.model.reach(db.hand, W.h.add(v.renderPos), pz.brace);
      }
    }

    // ------------------------------------------------------------ skydiving
    /**
     * Out of an aircraft in the air (vehicles.js, mp-world.js): a skydive. High up he falls free
     * until the parachute key opens the canopy; bailing out low (under 40 m) opens it straight away.
     */
    openParachute() {
      this._startSky(true);
      if (this.skyAgl < VH.Skydive.SKY.lowBail) {
        this.parachute.quick = true;
        this._openChute(true);
      }
    }

    _startSky(bail) {
      this.chutePack = true;
      // (eject: the ejection seat's launch first, eject; the dive out starts at its top, _ejectKick.)
      const eject = (bail && this._ejectNext) || null;
      this._ejectNext = null;
      this.parachute = {
        t: 0, open: false, deployT: -1, inflate: 0, cool: bail ? 0.3 : 0.15, quick: false, snatched: false, opens: 0, n: 0, bail: !!bail,
        dive: 0, bank: 0, steer: 0, brake: 0, cdive: 0, flare: 1, hold: 0, shutAt: -9, knockT: 0, eject,
      };
      this._skyBail = !!bail && !eject;
      this.skyKnocked = 0;
      this.skyAgl = this.pos.y - this._surfaceBelow(this.pos.x, this.pos.z, this.pos.y);
      this.input.discard('parachute');
      VH.events.emit('player:skydive', { bail: !!bail, height: this.skyAgl });
    }

    /** Open the canopy (the key, a low bail-out, or a story job's automatic opener). */
    _openChute(auto) {
      const c = this.parachute;
      if (!c || c.open) return;
      c.open = true;
      c.deployT = 0;
      if (c.wing) c.wing.on = false; // (the wings fold as the canopy comes out: wingsuit.js)
      // Opened again while it is still spilling air, it fills from there (skydive.js SkyVisual does the same).
      c.hold = c.inflate;
      c.snatched = c.inflate > 0.55;
      c.cool = 0.4;
      c.flare = 1;
      c.opens++;
      // (stowed: false when it had not gone back into the pack since it was shut: no fresh opening.)
      VH.events.emit('player:chute', { phase: 'open', auto: !!auto, again: c.opens > 1, stowed: c.t - c.shutAt >= VH.Skydive.SKY.stowTime });
    }

    /** Shut it: the canopy is released and stows away, and he is back in freefall. */
    _closeChute() {
      const c = this.parachute;
      if (!c || !c.open) return;
      c.open = false;
      c.deployT = -1;
      c.cool = 0.35;
      c.shutAt = c.t;
      VH.events.emit('player:chute', { phase: 'close' });
    }

    /** The skydive is over without a landing (a teleport, a ledge, knocked down, killed). */
    _endSky() {
      const c = this.parachute;
      if (!c) return;
      this.parachute = null;
      this.skyTurn = 0;
      if (c.open) VH.events.emit('player:chute', { phase: 'close' });
    }

    /** True when the parachute action has a key (if not, the jump key does its job in the air). */
    _chuteKey() {
      const b = this.input.bindings && this.input.bindings.parachute;
      return !!(b && (b[0] || b[1]));
    }

    /** Falling with a parachute on: a skydive once there is a long way to go (checked ten times a second). */
    _maybeSky(dt) {
      this._skyCheck = (this._skyCheck || 0) - dt;
      if (this._skyCheck > 0) return;
      this._skyCheck = 0.1;
      if (this.pos.y - this._surfaceBelow(this.pos.x, this.pos.z, this.pos.y) > VH.Skydive.SKY.autoHeight) this._startSky(false);
    }

    /** The bay's edge and water level (citygen.js), once the city is built. */
    _waterfront() {
      if (!this._wf) this._wf = VH.game && VH.game.layout ? VH.game.layout.waterfront || null : null;
      return this._wf;
    }

    /** The ground (or the sea, out over the bay) under a point. */
    _surfaceBelow(x, z, y) {
      let g = this.physics.groundHeight(x, z, y);
      const wf = this._waterfront();
      if (wf && x > wf.seawallX && g < wf.waterLevel) g = wf.waterLevel;
      return g;
    }

    /** True in freefall (a skydive, the canopy shut or not yet biting): no aiming, both arms are flying him. */
    get skyFree() {
      const c = this.parachute;
      return !!c && this.state === 'air' && !(c.open && c.inflate > 0.5);
    }

    /**
     * The canopy is solid: three circles along its span where it was drawn last frame (its lag behind a
     * turn, its tilt as he swings under it, a bundle while it streams out), from the top of its lines to
     * its top, pushed out of walls, and him with them, so it never runs into a building. Its width
     * follows the cells filling from the middle out (skydive.js's shader). Eased (14 m/s at most), so one
     * that comes down beside a roof slides him off it rather than jumps.
     */
    _canopyClear(next, dt) {
      const ch = this._sky.chute;
      const m = this._chute.mesh.matrix;
      const rp = this.renderPos;
      const w = smoothstep(0.28, 0.62, ch.inflate); // (a little ahead of the cells, so it is clear as they fill)
      const q = this._canQ || (this._canQ = new THREE.Vector3());
      const r = this._canR || (this._canR = { x: 0, z: 0 });
      const sx = next.x;
      const sz = next.z;
      for (let i = -1; i <= 1; i++) {
        q.set(i * 2.3 * w, lerp(2.6, 5.0, ch.stream) - Math.abs(i) * 0.5 * w, 0).applyMatrix4(m);
        const y = this.pos.y + q.y - rp.y;
        r.x = next.x + q.x - rp.x;
        r.z = next.z + q.z - rp.z;
        const ox = r.x;
        const oz = r.z;
        this.physics.resolveCircle(r, 0.5 + w, y - 1.5, y + 1.0, 0, this._resolveOut);
        next.x += r.x - ox;
        next.z += r.z - oz;
        if (w < 0.05) break; // (a bundle: one will do)
      }
      const px = next.x - sx;
      const pz = next.z - sz;
      const len = Math.hypot(px, pz);
      if (len < 1e-5) return;
      const nx = px / len;
      const nz = pz / len;
      const vn = this.vel.x * nx + this.vel.z * nz;
      if (vn < 0) {
        this.vel.x -= vn * nx;
        this.vel.z -= vn * nz;
      }
      const e = Math.min(len, 14 * dt) / len;
      next.x = sx + px * e;
      next.z = sz + pz * e;
      // (Not back into a wall the body is against.)
      this.physics.resolveCircle(next, P.radius, this.pos.y, this.pos.y + this.currentHeight(), 0.12, this._resolveOut);
    }

    /**
     * One step of a skydive. Freefall: forward tips him into a head-down dive (faster, and he tracks
     * forward), back flattens out (slower), left and right bank and turn. The parachute key opens the
     * canopy (pilot chute, the bag, the cells filling, then a hard jolt) and shuts it again. Under the
     * canopy: a glide, left and right pull a toggle, back brakes (a flare for a moment), forward dives.
     * He faces where the view looks; A/D turn the view (skyTurn, camera.js) and him with it.
     */
    _skyStep(dt, camYaw, move, mag) {
      const c = this.parachute;
      const S = VH.Skydive.SKY;
      const inp = this.input;
      c.t += dt;
      c.cool -= dt;
      // Riding the ejection seat up out of the jet (eject): strapped in, no keys, the canopy shut. In the cockpit with
      // the jet until the motor fires, then up: fast at first, slowing to a stop at the top, the air taking two thirds
      // of the jet's speed off him meanwhile, so it flies on beneath and away. At the top (or sooner: a skip, a knock)
      // he kicks free of the seat into the dive out (_ejectKick).
      const ej = c.eject;
      if (ej && !ej.done) {
        // (The parachute key pressed on the way up, with no film holding the keys (Off, too low for it, online): kept,
        // and the canopy opens as he kicks free, as it would have the moment he was out of a door. A film's own
        // presses only skip it: skycine.js has dropped them.)
        if (inp.consume('parachute') || (!this._chuteKey() && inp.consume('jump'))) ej.chute = true;
        inp.discard('parachute');
        inp.discard('jump');
        ej.t += dt;
        if (ej.t >= ej.T || ((ej.skip || c.knockT > 0) && ej.t >= ej.fire + 0.2)) this._ejectKick();
        else {
          if (ej.t <= ej.fire) {
            const jv = ej.v.removed ? this.vel : ej.v.vel;
            ej.vx = jv.x;
            ej.vy = jv.y;
            ej.vz = jv.z;
            this.vel.set(ej.vx, ej.vy, ej.vz);
          } else {
            // (The motor's push along A, the way the cockpit faced; skycine.js _launchPos films the same curve.)
            const k = (ej.t - ej.fire) / (ej.T - ej.fire);
            const f = 1 - 0.65 * k * (2 - k);
            this.vel.set(ej.vx * f, ej.vy * (1 - k), ej.vz * f).addScaledVector(ej.A, ej.vy0 * (1 - k));
          }
          if (++c.n % 3 === 0) this.skyAgl = this.pos.y - this._surfaceBelow(this.pos.x, this.pos.z, this.pos.y);
          return;
        }
      }
      // The key (the jump key does it if the parachute key has been unbound).
      let toggle = inp.consume('parachute');
      if (!this._chuteKey()) toggle = inp.consume('jump') || toggle;
      inp.discard('jump');
      if (toggle && c.cool <= 0) {
        if (c.open) this._closeChute();
        else this._openChute(false);
      }
      // The wingsuit key spreads the wings in a freefall and folds them again (wingsuit.js).
      if (inp.consume('wingsuit') && !this.skyHold && !c.open) this._toggleWings();
      if (++c.n % 3 === 0) this.skyAgl = this.pos.y - this._surfaceBelow(this.pos.x, this.pos.z, this.pos.y);
      // A story job can pack an automatic opener (`chuteOpener` on the job: d20, Hob: "Door, out, count
      // three, the chute does the rest"): three seconds out of the door, or still falling free with 120 m
      // to go (time to steer it in), it opens by itself, once: if he has opened it himself it is his.
      const g = VH.game;
      const run = g && g.missions && g.missions.run;
      if (!c.open && c.opens === 0 && run && run.m && run.m.chuteOpener && !(g.mp && g.mp.active)) {
        if ((c.bail && c.t > 3) || (this.vel.y < -18 && this.skyAgl < 120)) this._openChute(true);
      }
      // In a scene (fixedUpdate: hands off) it opens itself, so he comes down gently.
      if (this._handsOff && !c.open && c.cool <= 0) this._openChute(true);
      // Nobody at the keys (online the game runs on behind the pause menu, the map, the phone, photo mode
      // and the chat; a card in the world): like a real skydiver's automatic opener, it fires low down
      // (higher the faster he falls), so he is never left to hit the ground.
      if ((!inp.enabled || inp.held) && !c.open && c.cool <= 0 && this.vel.y < -18 && this.skyAgl < 40 - this.vel.y * 2.4) this._openChute(true);

      // Tumbling out of the door, the controls come in over half a second (not while a cinematic plays);
      // knocked about in the air (knock), they come back as he rights himself.
      if (c.knockT > 0) c.knockT -= dt;
      const ctl = (this.skyHold ? 0 : c.bail ? smoothstep(0.2, 0.75, c.t) : 1) * (c.knockT > 0 ? 1 - smoothstep(0.1, 0.8, c.knockT) : 1);
      // Wings spread: the wingsuit flies him (wingsuit.js); folding, they come in over half a second.
      const wing = c.wing;
      if (wing && wing.on && !c.open) {
        VH.Wingsuit.step(this, c, dt, move, mag, ctl);
        VH.Wingsuit.probe(this, wing);
        c.inflate = Math.max(0, c.inflate - dt * 4);
        c.dive = damp(c.dive, 0, 3, dt);
        c.bank = damp(c.bank, 0, 3, dt);
        this.skyTurn = 0;
        this._skyVy = this.vel.y;
        return;
      }
      if (wing && !wing.on) {
        wing.k -= dt / VH.Wingsuit.WS.spread;
        if (wing.k <= 0) c.wing = null;
      }
      const ix = mag > 0.05 ? move.x * ctl : 0;
      const iy = mag > 0.05 ? move.y * ctl : 0;
      // How much canopy is flying: its timeline after the press, or spilling air once released.
      if (c.open) {
        c.deployT += dt * (c.quick ? 2 : 1);
        c.inflate = Math.max(smoothstep(S.inflate[0], S.inflate[1], c.deployT), c.hold);
        if (!c.snatched && c.inflate > 0.55) {
          c.snatched = true;
          VH.events.emit('player:chute', { phase: 'snatch' });
        }
      } else c.inflate = Math.max(0, c.inflate - dt * 4);
      const infl = c.inflate;
      const flying = c.open && infl > 0.5; // the keys work the canopy now
      c.dive = damp(c.dive, flying ? 0 : iy, 2.6, dt);
      c.bank = damp(c.bank, flying ? 0 : ix, 3.2, dt);
      c.steer = damp(c.steer, flying ? ix : 0, 3, dt);
      c.brake = damp(c.brake, flying ? Math.max(0, -iy) : 0, 4.5, dt);
      c.cdive = damp(c.cdive, flying ? Math.max(0, iy) : 0, 2.5, dt);
      // The flare: braking hard floats the canopy for a moment, then it is just slow.
      if (c.brake > 0.35) c.flare = Math.max(0, c.flare - dt * 0.6);
      else c.flare = Math.min(1, c.flare + dt * 0.3);
      const flare = c.brake * c.flare;

      // Vertical: drag against the body (belly, flat, head-down), and the canopy as it fills.
      const G = P.gravity;
      const vy = this.vel.y;
      const d = c.dive;
      const vt = d >= 0 ? lerp(S.vtBelly, S.vtDive, d) : lerp(S.vtBelly, S.vtFlat, -d);
      const drag = (G * vy * vy) / (vt * vt);
      const vyFree = vy + (-G + (vy < 0 ? drag : -drag)) * dt;
      const sink = S.canopySink + c.cdive * 3.6 - c.brake * 1.6 - flare * 4.4 + Math.abs(c.steer) * 1.6;
      const vyCanopy = damp(vy, -sink, c.deployT < 2 ? 5.5 : 3.2, dt);
      this.vel.y = lerp(vyFree, vyCanopy, infl);
      this._skyVy = this.vel.y; // (what a knock up here starts from: knock)

      // Horizontal: tracking forward in a dive, drifting back when flat, the canopy's glide.
      const fwdFree = d > 0 ? d * S.track : d * S.backslide;
      const glide = S.canopyGlide + c.cdive * 3 - c.brake * 4.4 - flare * 0.8;
      const fwd = lerp(fwdFree, glide, infl);
      const kh = 1 - Math.exp(-lerp(0.85, 1.6, infl) * dt);
      this.vel.x += (Math.sin(this.heading) * fwd - this.vel.x) * kh;
      this.vel.z += (Math.cos(this.heading) * fwd - this.vel.z) * kh;

      // Turning: A/D swing the view round (camera.js) and he turns to face where it looks.
      this.skyTurn = -lerp(c.bank * S.turnFree, c.steer * S.turnCanopy * (1 + c.cdive * 0.5), infl);
      this.heading = dampAngle(this.heading, camYaw, lerp(2.4, 1.4, infl), dt);
    }

    /** The wingsuit key in a freefall: spread the wings (if he has a wingsuit and room below), or fold them. */
    _toggleWings() {
      const c = this.parachute;
      if (!c || (c.eject && !c.eject.done)) return;
      if (c.wing && c.wing.on) {
        c.wing.on = false;
        VH.events.emit('wingsuit:fold', {});
        return;
      }
      if (!this.hasWingsuit) {
        VH.events.emit('wingsuit:none', {});
        return;
      }
      if (this.skyAgl < VH.Wingsuit.WS.lowFold) return;
      const k = c.wing ? c.wing.k : 0;
      c.wing = VH.Wingsuit.create(this);
      c.wing.k = Math.max(0, k);
      VH.events.emit('wingsuit:spread', { height: this.skyAgl, speed: c.wing.V });
    }

    /**
     * Into something at wingsuit speed (a wall, a roof, the ground): knocked out of the sky and thrown as a
     * ragdoll, hurt by how hard he hit (head on at 60 m/s it kills). (nx, nz): the wall's normal.
     */
    _wingCrash(speed, nx, nz, ground) {
      const c = this.parachute;
      this.parachute = null;
      this.skyTurn = 0;
      if (c && c.open) VH.events.emit('player:chute', { phase: 'close' });
      VH.events.emit('wingsuit:crash', { speed, ground: !!ground });
      const vn = this.vel.x * nx + this.vel.z * nz;
      if (vn < 0) {
        this.vel.x -= 1.5 * vn * nx;
        this.vel.z -= 1.5 * vn * nz;
      }
      this.vel.multiplyScalar(0.3);
      if (ground) this.vel.y = 2.5;
      this.throwNext = true; // (a tumble as a ragdoll, as off a bike: _knockStep)
      this.throwHit = null;
      this.knock(clamp(8 + (speed - 10) * 1.9, 10, 100), 'fall');
    }

    /** Into the bay: a splash (a belly-flop from high up stings), and the skydive is over. */
    _splash(waterY) {
      const c = this.parachute;
      const v = -this.vel.y;
      const soft = c && c.open && c.inflate > 0.8;
      if (!soft && v > 30) this.damage(Math.min(30, 10 + (v - 30) * 0.8), 'fall');
      const fx = VH.game && VH.game.fx;
      if (fx && fx.water) {
        const k = clamp(v / 18, 0.6, 2.2);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          fx.water(this.pos.x + Math.cos(a) * 0.5, waterY, this.pos.z + Math.sin(a) * 0.5, k);
        }
      }
      this.vel.x *= 0.3;
      this.vel.z *= 0.3;
      if (c) {
        this.parachute = null;
        VH.events.emit('player:chute', { phase: 'land', canopy: !!soft, water: true });
      }
      VH.events.emit('player:splash', { impact: v });
    }

    _landOn(g) {
      // A parachute landing is a gentle one: its sink rate is 2-11 m/s, and a flare just before
      // touching down floats him in to run it out. Falling free into the ground is not.
      const c = this.parachute;
      // A wingsuit into the ground: brought in slow and flat he skids it in, faster he crashes (_wingCrash).
      if (c && c.wing && c.wing.on && c.wing.k > 0.5 && !c.open) {
        const hs = Math.hypot(this.vel.x, this.vel.z);
        if (hs > 15 || this.vel.y < -9) {
          this.pos.y = g;
          this._wingCrash(Math.hypot(hs * 0.6, this.vel.y), 0, 0, true);
          return;
        }
      }
      const canopy = !!(c && c.open && c.inflate > 0.8);
      const impact = -this.vel.y;
      if (canopy && c.brake > 0.3 && c.flare > 0.05) this._runOut = 0.9;
      this.parachute = null;
      this.pos.y = g;
      this.vel.y = 0;
      this.grounded = true;
      this.state = 'ground';
      const fall = this._fallStartY - g;
      this.stats.longestFall = Math.max(this.stats.longestFall, fall);
      this._land = clamp((impact - 4) / 10, 0, 1);
      if (impact > 13) this._stagger = 0.35;
      if (c) {
        // Flat out into the ground: the ragdoll keeps the pose he hit it in.
        if (!canopy && impact > 25) this._skySlam = true;
        VH.events.emit('player:chute', { phase: 'land', canopy });
      }
      if (impact > P.safeFallSpeed) {
        const dmg = (impact - P.safeFallSpeed) * P.fallDamagePerMs;
        this.damage(dmg, 'fall');
      }
      VH.events.emit('player:land', { impact, fall, surface: this.surface(), chute: c ? (canopy ? 'canopy' : 'free') : null });
    }

    /**
     * Look for a ledge in `dir`. Returns a climb plan, or null.
     * `reach` is how far above the feet a ledge may be.
     */
    _detectClimb(dir, hSpeed, reach, airborne) {
      const ph = this.physics;
      const feet = this.pos.y;
      const r = P.radius;
      // Look a little further ahead when running, so a slightly early press still vaults.
      // Probes every 20 cm so thin walls can't slip between them.
      const maxProbe = airborne || hSpeed < 2.5 ? r + 0.5 : r + 0.5 + hSpeed * 0.15;
      const probes = [];
      for (let d = r + 0.22; d < maxProbe + 0.001; d += 0.2) probes.push(d);
      for (const dist of probes) {
        const px = this.pos.x + dir.x * dist;
        const pz = this.pos.z + dir.z * dist;
        const top = ph.groundHeight(px, pz, feet + reach + 0.01);
        const rise = top - feet;
        const minRise = airborne ? 0.25 : P.stepHeight;
        if (rise <= minRise || rise > reach) continue;
        // A ledge, not a ramp: somewhere between Jay and the probe the ground must step up sharply.
        if (!this._stepBetween(dir, dist, feet + reach + 0.01)) continue;
        // Room to stand (or crouch) on top?
        const lx = this.pos.x + dir.x * (dist + r * 0.8);
        const lz = this.pos.z + dir.z * (dist + r * 0.8);
        const landTop = ph.groundHeight(lx, lz, top + 0.1);
        if (Math.abs(landTop - top) > 0.25) {
          // Too narrow to stand on — maybe it's a wall to vault over.
          if (!airborne && rise <= P.vaultMax && hSpeed > 2.5) {
            const vault = this._planVault(dir, top, dist);
            if (vault) return vault;
          }
          continue;
        }
        const fitsStanding = !ph.overlaps(lx, lz, r * 0.9, top + 0.05, top + P.height);
        const fitsCrouched = !ph.overlaps(lx, lz, r * 0.9, top + 0.05, top + P.crouchHeight);
        if (!fitsStanding && !fitsCrouched) continue;
        // Nothing blocking the body on the way up.
        if (ph.overlaps(this.pos.x, this.pos.z, r * 0.8, feet + 0.6, top + (fitsStanding ? P.height : P.crouchHeight))) continue;
        // Running at a low wall vaults it instead of stopping on top.
        if (!airborne && rise <= P.vaultMax && hSpeed > 3.2) {
          const vault = this._planVault(dir, top, dist);
          if (vault) return vault;
        }
        return {
          type: 'climb',
          from: this.pos.clone(),
          top,
          to: new THREE.Vector3(lx, top, lz),
          dir: { x: dir.x, z: dir.z },
          crouch: !fitsStanding,
          duration: 0.42 + 0.33 * (rise / P.climbMax),
          speedAfter: 0,
          t: 0,
        };
      }
      return null;
    }

    /** True if the ground along `dir` jumps up by 0.25 m or more within 12 cm, up to `dist` ahead. */
    _stepBetween(dir, dist, maxY) {
      const ph = this.physics;
      let prev = ph.groundHeight(this.pos.x, this.pos.z, maxY);
      for (let d = 0.12; d <= dist + 0.001; d += 0.12) {
        const h = ph.groundHeight(this.pos.x + dir.x * d, this.pos.z + dir.z * d, maxY);
        if (h - prev >= 0.25) return true;
        prev = h;
      }
      return false;
    }

    _planVault(dir, top, dist) {
      const ph = this.physics;
      for (const beyond of [1.0, 1.35]) {
        const bx = this.pos.x + dir.x * (dist + beyond);
        const bz = this.pos.z + dir.z * (dist + beyond);
        const g = ph.groundHeight(bx, bz, top + 0.05);
        if (g > top - 0.35) continue;
        if (ph.overlaps(bx, bz, P.radius * 0.9, g + 0.1, g + P.height)) continue;
        // Nothing over the top on the way there (a counter against a wall: not through the wall).
        let through = false;
        for (let t = 0.1; t < beyond && !through; t += 0.15) {
          through = ph.overlaps(this.pos.x + dir.x * (dist + t), this.pos.z + dir.z * (dist + t), 0.12, top + 0.2, top + 1.2);
        }
        if (through) continue;
        return {
          type: 'vault',
          from: this.pos.clone(),
          top,
          to: new THREE.Vector3(bx, Math.max(g, top - 0.2), bz),
          dir: { x: dir.x, z: dir.z },
          crouch: false,
          duration: 0.5,
          speedAfter: Math.min(5, Math.hypot(this.vel.x, this.vel.z)),
          t: 0,
        };
      }
      return null;
    }

    _startClimb(c) {
      this.climb = c;
      this.state = 'climb';
      this.grounded = false;
      this.vel.set(0, 0, 0);
      this.heading = Math.atan2(c.dir.x, c.dir.z);
      if (c.crouch) {
        this.wantCrouch = true;
        this.crouched = true;
      }
      if (c.type === 'vault') this.stats.vaults++;
      else this.stats.climbs++;
      VH.events.emit('player:climb', { type: c.type, height: c.top - c.from.y });
    }

    _climbStep(dt) {
      const c = this.climb;
      if (c.type === 'ladder') {
        // Up a ladder out of the water (swim.js), then over the top as an ordinary climb.
        this.swim.ladderStep(c, dt);
        return;
      }
      c.t = Math.min(1, c.t + dt / c.duration);
      const t = c.t;
      if (c.type === 'climb') {
        // Rise at the wall, then pull forward onto the top.
        const up = smoothstep(0, 0.62, t);
        const fwd = smoothstep(0.45, 1, t);
        this.pos.x = lerp(c.from.x, c.to.x, fwd);
        this.pos.z = lerp(c.from.z, c.to.z, fwd);
        this.pos.y = lerp(c.from.y, c.top + 0.02, up);
      } else {
        // Vault: up and over in one arc.
        const fwd = smoothstep(0, 1, t);
        const arc = Math.sin(Math.min(1, t * 1.25) * Math.PI);
        this.pos.x = lerp(c.from.x, c.to.x, fwd);
        this.pos.z = lerp(c.from.z, c.to.z, fwd);
        const base = lerp(c.from.y, c.to.y, fwd);
        this.pos.y = Math.max(base, lerp(c.from.y, c.top + 0.15, Math.min(1, t * 2.2))) + arc * 0.08;
      }
      if (t >= 1) {
        this.climb = null;
        if (c.type === 'vault') {
          this.state = 'air';
          this.grounded = false;
          this.vel.x = c.dir.x * c.speedAfter;
          this.vel.z = c.dir.z * c.speedAfter;
          this.vel.y = 0;
          this._fallStartY = this.pos.y;
        } else {
          this.state = 'ground';
          this.grounded = true;
          this.pos.y = this.physics.groundHeight(this.pos.x, this.pos.z, this.pos.y + 0.1);
          this.vel.set(0, 0, 0);
        }
      }
    }

    _noclipStep(dt, camYaw) {
      const inp = this.input;
      const move = inp.moveVector();
      const pitch = this._camPitch || 0;
      const speed = inp.down('sprint') ? 60 : 18;
      const fx = Math.sin(camYaw) * Math.cos(pitch);
      const fz = Math.cos(camYaw) * Math.cos(pitch);
      const fy = Math.sin(pitch);
      this.pos.x += (fx * move.y - Math.cos(camYaw) * move.x) * speed * dt;
      this.pos.z += (fz * move.y + Math.sin(camYaw) * move.x) * speed * dt;
      this.pos.y += fy * move.y * speed * dt;
      if (inp.down('jump')) this.pos.y += speed * dt;
      if (inp.down('crouch')) this.pos.y -= speed * dt;
      inp.discard('jump');
      inp.discard('crouch');
      this.vel.set(0, 0, 0);
      this.heading = camYaw;
      this.grounded = false;
    }

    // ------------------------------------------------------------ health
    damage(amount, source) {
      if (this.godMode || this.state === 'dead' || amount <= 0) return;
      if (source !== 'fall') amount *= toughness().taken;
      this._sinceDamage = 0;
      let rest = amount;
      if (this.armor > 0 && source !== 'fall') {
        const absorbed = Math.min(this.armor, rest * 0.7);
        this.armor -= absorbed;
        rest -= absorbed;
      }
      this.health = Math.max(0, this.health - rest);
      VH.events.emit('player:damaged', { amount, source, health: this.health });
      if (this.health <= 0) this._die(source);
    }

    /** Knocked off his feet (hit by a car, an explosion, bailing out): falls, then gets up. */
    knock(damage, source) {
      if (this.state === 'dead' || this.noclip) return;
      if (this.state === 'swim') {
        // Knocked about in the water: hurt, still afloat.
        this.damage(damage, source);
        return;
      }
      if (this.parachute && this.state === 'air' && !this.grounded) {
        this._skyKnock(damage, source);
        return;
      }
      if (this.parachute) this._endSky();
      if (this.jet) this.jet.lit = false; // (knocked down, the jetpack cuts out)
      this._sky.reset();
      this._chute.setVisible(false);
      this._streaks.update(0);
      this.state = 'knocked';
      this._knockT = 0;
      this._knockY = this.pos.y; // (knocked off a height, the fall hurts: _knockStep)
      this._thrown = !!this.throwNext; // off a bike (bikes.js): a ragdoll tumble
      this.throwNext = false;
      this.grounded = false;
      this.climb = null;
      this.damage(damage, source);
    }

    /**
     * Knocked about in a skydive (a blast, a heavy blow, a stun): he tumbles and rights himself, or
     * swings hard under the canopy, and the skydive goes on (he can still open it, and land it).
     * The caller has thrown him upward as if off the ground: up here that is only a jolt to the fall.
     */
    _skyKnock(damage, source) {
      const c = this.parachute;
      const vy0 = this._skyVy !== undefined ? this._skyVy : this.vel.y;
      this.vel.y = Math.min(vy0, 0) + Math.min(4, Math.max(0, this.vel.y));
      c.knockT = 1;
      const side = Math.random() < 0.5 ? -1 : 1;
      this._sky.knock(side);
      this.skyKnocked = side; // (online: the other players see it too, mp-session.js)
      this.damage(damage, source);
    }

    _knockStep(dt) {
      this._knockT += dt;
      const r = this._thrown && this._ragdoll;
      if (r) {
        // Tumbling off a bike: he is where the ragdoll is; once it lies still, up he gets
        // (the last half second of an ordinary knock-down: from lying on his back).
        this.pos.x = r.pelvis.x;
        this.pos.z = r.pelvis.z;
        this.vel.x = this.vel.z = 0;
        if (r.settled || r.t > 3) {
          this._clearRagdoll();
          this._thrown = false;
          this._knockT = Math.max(this._knockT, 1.6);
        } else this._knockT = Math.min(this._knockT, 1.2);
      }
      if (!this.grounded) this.vel.y = Math.max(-55, this.vel.y - P.gravity * dt);
      const next = this._next;
      next.x = this.pos.x + this.vel.x * dt;
      next.z = this.pos.z + this.vel.z * dt;
      const res = this.physics.resolveCircle(next, P.radius, this.pos.y + 0.2, this.pos.y + 1.0, 0.3, this._resolveOut);
      if (res.hit) {
        const vn = this.vel.x * res.x + this.vel.z * res.z;
        if (vn < 0) {
          this.vel.x -= 1.4 * vn * res.x;
          this.vel.z -= 1.4 * vn * res.z;
        }
      }
      this.pos.x = next.x;
      this.pos.z = next.z;
      const prevY = this.pos.y;
      this.pos.y += this.vel.y * dt;
      // Knocked into deep water (thrown off a bike at the quay, blown off a jetty): a splash and he swims
      // (swim.js), rather than tumbling down to lie on the bottom.
      if (this.swim && this.state !== 'dead' && this.swim.checkAir(prevY)) {
        this._clearRagdoll();
        this._thrown = false;
        return;
      }
      const g = this._groundFootprint(this.pos.x, this.pos.z, Math.max(prevY, this.pos.y) + 0.3);
      if (this.pos.y <= g) {
        this.pos.y = g;
        // Knocked off a height (a ledge, a roof): the landing hurts as any fall does (once, not the bounce).
        const impact = -this.vel.y;
        if (this._knockY - g > 3 && impact > P.safeFallSpeed) this.damage((impact - P.safeFallSpeed) * P.fallDamagePerMs, 'fall');
        this._knockY = g;
        if (this.state === 'dead') return;
        if (this.vel.y < -4) this.vel.y *= -0.25;
        else {
          this.vel.y = 0;
          this.grounded = true;
        }
        const f = Math.exp(-5.5 * dt);
        this.vel.x *= f;
        this.vel.z *= f;
      } else this.grounded = false;
      if (this.state === 'dead') return;
      if (this._knockT > 1.9 && this.grounded && Math.hypot(this.vel.x, this.vel.z) < 0.6) {
        this.state = 'ground';
        this.vel.set(0, 0, 0);
        this._land = 0.6;
      }
    }

    heal(amount) {
      this.health = Math.min(this.maxHealth, this.health + amount);
    }

    _die(source) {
      if (this.vehicle) this.vehicle = null;
      // Killed in mid-air: the camera follows the body down (updateVisual).
      this._deadAir = this.state === 'air' && !this.grounded;
      this._endSky();
      if (this.jet) this.jet.lit = false;
      this.state = 'dead';
      this._deadTimer = 0;
      this.vel.set(0, 0, 0);
      this.stats.deaths++;
      VH.events.emit('player:died', { source });
    }

    _fellOutOfWorld() {
      VH.events.emit('notify', { title: 'Back on solid ground', text: 'You fell out of the world, so you were put back.', icon: '↩' });
      this.teleport(this.spawnPoint.x, this.spawnPoint.z, this.spawnPoint.yaw);
    }

    /** Back from a ragdoll: the animation only writes some axes of each joint, so clear what the ragdoll twisted. */
    _clearRagdoll() {
      if (this._ragdoll) {
        for (const k of Object.keys(this.model.joints)) this.model.joints[k].rotation.set(0, 0, 0);
        this.model.root.rotation.set(0, this.heading, 0);
      }
      this._ragdoll = null;
      this._ragdollFinal = false;
      this._skySlam = false;
      this._deadAir = false;
      this._sky.reset();
    }

    /** Back on his feet where he is, at full health (retrying a job after being knocked out). */
    revive() {
      this._clearRagdoll();
      this.state = 'ground';
      this._deadTimer = 0;
      this.health = this.maxHealth;
      this.vel.set(0, 0, 0);
      this.model.root.rotation.set(0, this.heading, 0);
    }

    respawn() {
      this._clearRagdoll();
      this.chutePack = this.hasWingsuit; // (back from hospital without the parachute, unless Cloudbreak keeps him rigged: skysports.js)
      this.jet = null; // (and the jetpack stowed)
      this.spawn(this.spawnPoint);
      this.wantCrouch = false;
      this.crouched = false;
      this.model.root.rotation.set(0, this.heading, 0);
    }

    // ---------------------------------------------------------- rendering
    /** Called every frame with the fixed-step interpolation factor. */
    updateVisual(dt, alpha, lookPitch) {
      const rp = this.renderPos.lerpVectors(this.prevPos, this.pos, alpha);
      // Out of the water by some other way (killed, knocked, put in a car): nothing of the swim left (swim.js).
      if (this.swim && this.swim.phase && this.state !== 'swim') this.swim.reset();
      this._stepOffset = damp(this._stepOffset, 0, 16, dt);
      if (Math.abs(this._stepOffset) > 0.5) this._stepOffset = 0;
      this.crouchAmount = damp(this.crouchAmount, this.crouched ? 1 : 0, 10, dt);
      this.aimAmount = damp(this.aimAmount, this.aiming ? 1 : 0, 14, dt);

      const root = this.model.root;
      // Alive again by any route (a job retry, a checkpoint, bail, a teleport),
      // not only the hospital: stand up straight, don't keep the ragdoll's pose.
      if (this._ragdoll && this.state !== 'dead' && !(this.state === 'knocked' && this._thrown)) this._clearRagdoll();
      root.position.set(rp.x, rp.y + this._stepOffset, rp.z);
      // Out of a skydive some other way (knocked down, killed): nothing left to see or hear of it.
      if (this.skyView.on && (this.state === 'vehicle' || this.state === 'knocked' || this.state === 'dead')) this._skyQuiet();
      // Down into the water under the canopy (or in freefall): the canopy, the skydive camera and its wind go with it.
      if (this.state === 'swim' && (this.skyView.on || this._sky.active)) {
        this._sky.reset();
        this.skyDoor = null;
        this._skyQuiet();
      }
      if (this.state === 'vehicle') {
        // Astride a bike (vehicles/bikes.js) he's on show; in a car, he's out of sight; up at an aircraft's
        // door to jump, there.
        if (this.doorBeat && this.vehicle === this.doorBeat.v) this._doorBeatVisual(dt, alpha);
        else if (this.passengerOf && this.vehicle && this.vehicle.posePassenger) this.vehicle.posePassenger(this, dt); // (riding along in their open boat, online)
        else if (this.vehicle && this.vehicle.poseRider) this.vehicle.poseRider(this, dt, lookPitch);
        else root.visible = false;
        return rp;
      }
      if (this.state === 'knocked' && this._thrown && VH.Ragdoll) {
        // Thrown off a bike: a tumble as a ragdoll (_knockStep follows it), then he gets up.
        if (!this._ragdoll) {
          root.rotation.set(0, this.heading, 0);
          this._ragdoll = new VH.Ragdoll(this.model, this.physics, { vx: this.vel.x, vy: this.vel.y, vz: this.vel.z, hit: this.throwHit || null });
        }
        this._ragdoll.step(dt);
        this._ragdoll.apply(this.model);
        return rp;
      }
      if (this.state === 'knocked') {
        // Thrown down, then back up.
        const t = this._knockT;
        const down = smoothstep(0, 0.35, t) * (1 - smoothstep(1.6, 2.1, t));
        root.rotation.set(-1.45 * down, this.heading, 0);
        root.position.y += 0.15 * down;
        this.model.animate(dt, { speed: 0, grounded: false, vy: -4, crouch: 0, aim: 0, climb: -1, sprint: false, backwards: false, land: 0, lookPitch: 0 });
        return rp;
      }
      if (this.state === 'dead' && VH.Ragdoll) {
        // Down as a ragdoll, thrown away from whatever hit him last (a skydiver keeps the pose he was in).
        if (!this._ragdoll) {
          if (!this._sky.active) root.rotation.set(0, this.heading, 0);
          const h = this.lastHitFrom;
          let ix = 0, iz = 0;
          if (h && VH.game && VH.game.time - h.t < 1.5) {
            const l = Math.hypot(this.pos.x - h.x, this.pos.z - h.z) || 1;
            ix = ((this.pos.x - h.x) / l) * 3.5;
            iz = ((this.pos.z - h.z) / l) * 3.5;
          }
          const vy = this._skySlam ? -12 : Math.min(this.vel.y, 4);
          this._ragdoll = new VH.Ragdoll(this.model, this.physics, { vx: this.vel.x, vy, vz: this.vel.z, hit: ix || iz ? { x: ix / 3.5, y: 0.15, z: iz / 3.5, power: 3.5 } : null });
          this._pooled = false;
          this._chute.setVisible(false);
          this._streaks.update(0);
        }
        const r = this._ragdoll;
        if (!r.settled || !this._ragdollFinal) {
          r.step(dt);
          r.apply(this.model);
          this._ragdollFinal = r.settled;
          // Killed in mid-air: he is where the body falls (so the view goes down with him).
          if (this._deadAir && dt > 0) {
            this.pos.set(r.pelvis.x, r.pelvis.y - 0.95, r.pelvis.z);
            this.prevPos.copy(this.pos);
            rp.copy(this.pos);
          }
        }
        if (!this._pooled && (r.settled || (r.t > 1.2 && !this._deadAir))) {
          this._pooled = true;
          if (VH.game && VH.game.fx && VH.game.fx.bloodPool) VH.game.fx.bloodPool(r.pelvis.x, r.pelvis.y, r.pelvis.z, 1.6);
        }
        return rp;
      }
      if (this.state === 'swim' && this.swim) {
        // In the water: the stroke, the body along the surface (swim.js).
        this.swim.visual(dt, rp, lerpAngle(this.prevHeading, this.heading, alpha));
        return rp;
      }
      if (this.state === 'dead') {
        // Collapse backwards.
        const t = smoothstep(0, 0.8, this._deadTimer);
        root.rotation.set(-1.45 * t, this.heading, 0);
        root.position.y += 0.15 * t;
      } else {
        root.rotation.set(0, lerpAngle(this.prevHeading, this.heading, alpha), 0);
      }
      // Strapped into an ejection seat on its way up (eject): sitting in it, then tucked into the dive's crouch at the top.
      const ejv = this.parachute && this.parachute.eject;
      if (ejv && !ejv.done && this.state === 'air') {
        this._ejectVisual(dt, alpha, rp, ejv);
        return rp;
      }
      // Skydiving: blend the pose weights and the canopy's stages toward this step's state.
      const sky = this._skyVisual(dt);

      const hSpeed = Math.hypot(this.vel.x, this.vel.z);
      const facingX = Math.sin(this.heading);
      const facingZ = Math.cos(this.heading);
      const backwards = this.aiming && (this.vel.x * facingX + this.vel.z * facingZ) < -0.3;
      // Getting into a vehicle (vehicles/entry.js): a scripted pose, lifted onto the step or the hull.
      const ep = this.enterPose;
      if (ep && this.enterLift) root.position.y += this.enterLift;
      // On the jetpack: the legs dangle, the hands on the grips unless he is aiming (jetpack.js).
      const jetPose = this.jet && this.jet.lit && this.state === 'air' && !sky ? (this.aiming || this._fireFaceT > 0 ? VH.Jetpack.POSE_LEGS : VH.Jetpack.POSE_ALL) : null;
      this.model.animate(dt, {
        speed: ep && ep.speed !== undefined ? ep.speed : this.state === 'climb' ? 0 : hSpeed,
        grounded: ep ? true : this.grounded || this.state === 'climb',
        vy: this.vel.y,
        crouch: ep && ep.crouch !== undefined ? ep.crouch : this.crouchAmount,
        // Hip fire raises the gun for a moment without the aiming camera.
        aim: Math.max(this.aimAmount, this._fireFaceT > 0 && this.weaponPose ? 0.9 : 0, ep && ep.aim ? ep.aim : 0),
        reload: this.reloadPhase || 0,
        climb: ep && ep.climb !== undefined ? ep.climb : this.climb ? this.climb.t : -1,
        pose: ep && ep.w > 0 ? ep : jetPose,
        sprint: this.sprinting,
        backwards,
        land: this._land,
        lookPitch,
        weaponPose: this.weaponPose,
        // Jay talks with his hands in scenes too.
        talk: this._talk = (this._talk || 0) + ((VH.game && VH.game.dialogue ? VH.game.dialogue.talkLevel('jay') : 0) - (this._talk || 0)) * Math.min(1, dt * 9),
        talkEnergy: VH.game && VH.game.dialogue ? VH.game.dialogue.talkEnergy('jay') : 0,
        // On the dance floor (club.js sets this.dancing to { style, beat, beatN }).
        dance: this.dancing ? 1 : 0,
        danceStyle: this.dancing ? this.dancing.style : 0,
        beat: this.dancing ? this.dancing.beat : undefined,
        beatN: this.dancing ? this.dancing.beatN : undefined,
        recoil: this._recoil || 0,
        swing: this._meleeSwing || 0,
        sky,
      });
      this._updateSky(dt, rp, lerpAngle(this.prevHeading, this.heading, alpha));
      if (this._jetRig) this._jetRig.update(this, dt, rp, root);
      if (this._recoil > 0) this._recoil = Math.max(0, this._recoil - dt * 9);
      if (this._meleeSwing > 0) this._meleeSwing = Math.max(0, this._meleeSwing - dt * 3.2);
      return rp;
    }

    /** The skydive's pose weights for this frame (skydive.js SkyVisual), or null when he isn't in one. */
    _skyVisual(dt) {
      const c = this.parachute;
      const t = this._skyT;
      const on = !!c && this.state === 'air';
      t.sky = on;
      t.open = on && c.open;
      t.dive = on ? c.dive : 0;
      t.bank = on ? c.bank : 0;
      t.steer = on ? c.steer : 0;
      t.brake = on ? c.brake : 0;
      t.hSpeed = Math.hypot(this.vel.x, this.vel.z);
      t.vy = this.vel.y;
      t.deployT = on && c.open ? c.deployT : -1;
      const wg = on ? c.wing : null;
      t.wing = wg ? Math.max(0, wg.k) : 0;
      t.gam = wg ? wg.gam : 0;
      t.roll = wg ? wg.roll : 0;
      t.bail = this._skyBail;
      t.door = this.skyDoor ? this.skyDoor.side : 0;
      t.tip = this.skyDoor && this.skyDoor.tip ? this.skyDoor.tip : 0;
      this._skyBail = false;
      const sv = this._sky;
      sv.update(dt, t);
      return sv.active ? sv.pose : null;
    }

    /** The body turned belly-down (or swinging under the canopy), the canopy and its lines, the wind streaks, the pack. */
    _updateSky(dt, rp, heading) {
      const sv = this._sky;
      const root = this.model.root;
      // Out of an aircraft's door: drawn from the sill (riding along with it), pushing off and out to
      // where he really is over the first 0.4 s (skycine.js sets skyDoor as he bails out).
      const off = this.skyOffset.set(0, 0, 0);
      const door = this.skyDoor;
      if (door) {
        const k = smoothstep(0.1, 0.42, sv.tumbleT);
        const v = door.v;
        if (!sv.active || !this.parachute || k >= 1 || v.removed) this.skyDoor = null;
        else {
          off.set(door.lx, door.ly, door.lz);
          if (v.renderQ) off.applyQuaternion(v.renderQ);
          else off.applyAxisAngle(SKYV.up, v.renderYaw);
          off.add(v.renderPos).sub(rp);
          if (door.reach) {
            // (Out over stub wings: out past their tips before he drops.)
            const kh = smoothstep(0.1, 0.3, sv.tumbleT);
            off.x *= 1 - kh;
            off.z *= 1 - kh;
            off.y = off.y * (1 - smoothstep(0.26, 0.42, sv.tumbleT)) + Math.sin(Math.PI * kh) * 0.5;
          } else {
            off.multiplyScalar(1 - k);
            off.y += Math.sin(Math.PI * k) * (door.tip ? 0 : 0.35); // (up off the sill; not under a door over him)
          }
        }
      }
      if (sv.active) sv.applyRoot(root, door ? SKYV.rp.addVectors(rp, off) : rp, heading);
      this._packMesh.visible = this.chutePack && !this.jet;
      const ch = sv.chute;
      const cv = SKYV;
      if (ch.pilot > 0.01 || ch.stream > 0.01) {
        // The lines run to his shoulders and hands, so the body is placed first.
        root.updateMatrixWorld(true);
        const J = this.model.joints;
        cv.shL.setFromMatrixPosition(J.shoulderL.matrixWorld);
        cv.shR.setFromMatrixPosition(J.shoulderR.matrixWorld);
        J.elbowL.localToWorld(cv.haL.set(0, -0.3, 0));
        J.elbowR.localToWorld(cv.haR.set(0, -0.3, 0));
        J.spine.localToWorld(cv.pack.set(0, 0.28, -0.22));
        cv.org.addVectors(cv.shL, cv.shR).multiplyScalar(0.5);
        cv.org.y += 0.3;
        sv.canopyQuat(heading, cv.q, dt);
      }
      this._chute.update(dt, ch, cv.org, cv.q, cv.pack, cv.shL, cv.shR, cv.haL, cv.haR);
      // The wingsuit's wings, stretched over the posed body (wingsuit.js).
      const wk = sv.active ? sv.wing : 0;
      if (this._wings) {
        if (wk > 0.02) {
          if (!(ch.pilot > 0.01 || ch.stream > 0.01)) root.updateMatrixWorld(true);
          this._wings.update(this.model, wk, sv.wind, sv.time);
        } else this._wings.setVisible(false);
      }
      // Wind streaks round him when he is falling fast.
      const speed = Math.hypot(this.vel.x, this.vel.y, this.vel.z);
      const fast = sv.free * smoothstep(22, 62, speed);
      this._streaks.update(fast, rp.x, rp.y + 1, rp.z, this.vel.x, this.vel.y, this.vel.z);
      // What the camera and the wind sound go by.
      const v = this.skyView;
      v.on = sv.active;
      v.free = sv.free;
      v.canopy = sv.canopyW;
      v.speed = speed;
      v.speedK = smoothstep(20, 75, speed);
      v.turn = this.parachute ? this.skyTurn : 0;
      const cw = this.parachute && this.parachute.wing;
      v.wing = wk;
      v.chaseYaw = heading;
      v.chasePitch = cw ? cw.gam : 0;
      v.prox = cw ? cw.prox : 0;
      const a = this.skyAudio;
      a.wing = wk;
      a.prox = v.prox * wk;
      a.wind = sv.free * smoothstep(6, 75, speed);
      a.canopy = sv.canopyW;
      a.flap = ch.stream * (1 - ch.inflate * 0.75);
      // The altimeter beeps low and fast with the canopy shut (as the HUD warns: hud.js).
      const c = this.parachute;
      const vs = -this.vel.y;
      a.warn = c && !c.open && !(c.wing && c.wing.on) && this.state === 'air' && vs > 22 ? (this.skyAgl < 110 ? 2 : this.skyAgl < 260 ? 1 : 0) : 0;
    }

    /** The canopy, the streaks, the camera's and the wind's skydive off (the pose stays for a ragdoll to start from). */
    _skyQuiet() {
      this._chute.setVisible(false);
      this._streaks.update(0);
      if (this._wings) this._wings.setVisible(false);
      const v = this.skyView;
      v.on = false;
      v.free = v.canopy = v.speedK = v.turn = v.wing = v.prox = 0;
      const a = this.skyAudio;
      a.wind = a.canopy = a.flap = a.warn = a.prox = a.wing = 0;
    }

    /** The parachute container on his back with its harness (one mesh, on the spine). */
    _buildPack() {
      const gb = new VH.GeometryBuilder();
      const body = VH.col(0x2b2f36);
      const trim = VH.col(0xff8a1f);
      const strap = VH.col(0x17191d);
      gb.box(-0.16, 0.1, -0.29, 0.16, 0.5, -0.12, body, { bottom: true });
      gb.box(-0.162, 0.39, -0.292, 0.162, 0.43, -0.118, trim);
      for (const x of [-0.105, 0.105]) {
        gb.box(x - 0.024, 0.47, -0.14, x + 0.024, 0.52, 0.12, strap); // over the shoulder
        gb.box(x - 0.024, 0.06, 0.112, x + 0.024, 0.5, 0.132, strap); // down the chest
      }
      gb.box(-0.12, 0.27, 0.118, 0.12, 0.31, 0.136, strap); // chest strap
      const mesh = new THREE.Mesh(gb.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
      mesh.castShadow = true;
      mesh.visible = false;
      this.model.joints.spine.add(mesh);
      return mesh;
    }

    /** Where the camera should orbit around (interpolated feet + eye height). */
    focusPoint(out) {
      return out.set(this.renderPos.x, this.renderPos.y + this._stepOffset * 0.5, this.renderPos.z);
    }

    get inVehicle() {
      return this.state === 'vehicle' && !!this.vehicle;
    }

    get isDead() {
      return this.state === 'dead';
    }

    get deadTime() {
      return this._deadTimer;
    }

    get speed() {
      return Math.hypot(this.vel.x, this.vel.z);
    }
  }

  // No keys (a scene that starts in a skydive: fixedUpdate).
  const NO_MOVE = { x: 0, y: 0 };
  // Presses dropped while he is held in the air for a wingsuit course's countdown (skyPin).
  const PIN_DROP = ['jump', 'crouch', 'parachute', 'wingsuit', 'jetpack'];

  // The door beat (startDoorBeat), in game seconds from F, at normal speed (PARA.md point 13: quick, then the slow
  // motion as he falls): his hand to the handle (grip), the door yanked open over `open` (swinging on by itself once
  // he lets go at `let`), into the doorway over `step`, into the leap's crouch over `crouch`, and the leap; `look`
  // (looking down first) is past the leap, so never. Short: the setting; quick: online, or wanted or hurt.
  const DOOR_BEAT = {
    full: { grip: 0.02, let: 0.32, open: [0, 0.34], step: [0.28, 0.58], look: 9, crouch: [0.54, 0.78], leap: 0.8 },
    short: { grip: 0.01, let: 0.16, open: [0.01, 0.2], step: [0.14, 0.32], look: 9, crouch: [0.26, 0.4], leap: 0.42 },
    quick: { grip: 0.02, let: 0.2, open: [0.02, 0.24], step: [0.18, 0.38], look: 9, crouch: [0.32, 0.48], leap: 0.5 },
  };
  Player.DOOR_BEAT = DOOR_BEAT;
  // How much further forward he is ducked into the leap's crouch under a door swung up over the doorway (radians;
  // skydive.js's dive out of the door starts from it and takes it out as he goes head first).
  const DOOR_TIP = 0.4;
  // The ejection seat (eject), in game seconds from F: the canopy blows (eject.js), the motor fires `fire` later and
  // rises him `height` metres in `rise`, slowing as it goes; at the top he kicks free. pelvis: his hips above his feet
  // as the rig stands, so they sit on the seat's cushion (SPECS air.eject).
  const EJECT = { fire: VH.Eject ? VH.Eject.FIRE : 0.12, rise: 0.6, height: 14, pelvis: 0.93 };
  Player.EJECT = EJECT;
  // What the body is told while he is at the door (Humanoid.animate; .door is the beat's pose), and scratch.
  const DOOR_ANIM = { speed: 0, grounded: true, vy: 0, crouch: 0, aim: 0, reload: 0, climb: -1, pose: null, sprint: false, backwards: false, land: 0, lookPitch: 0, door: null };
  const DBV = {
    feet: new THREE.Vector3(), pos: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), h: new THREE.Vector3(),
    q: new THREE.Quaternion(), q2: new THREE.Quaternion(), qa: new THREE.Quaternion(), qy: new THREE.Quaternion(), ax: new THREE.Vector3(1, 0, 0),
  };

  // Scratch vectors for placing the canopy (no allocation per frame).
  const SKYV = {
    shL: new THREE.Vector3(), shR: new THREE.Vector3(), haL: new THREE.Vector3(), haR: new THREE.Vector3(),
    pack: new THREE.Vector3(), org: new THREE.Vector3(), q: new THREE.Quaternion(),
    rp: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0),
  };

  Player.PARAMS = P;
  VH.Player = Player;
})();
