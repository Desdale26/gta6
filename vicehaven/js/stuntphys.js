/*
 * stuntphys.js — the stunt side of Jay's driving (WILD: STUNTS). vehicle.js
 * calls in at five points (pre, air, ground, land, pose), only for the car
 * Jay is driving; every other car drives exactly as before.
 *
 *   air control   in the air for more than a moment, a car rolls (A / D) and
 *                 pitches (W / S): barrel rolls and flips (a key already held
 *                 at the lip, or from a ride, counts once it is let go and
 *                 pressed again, so a car driven flat out off a ramp flies
 *                 straight). A motorbike only pitches (flips). Let go mid-trick
 *                 and the car finishes it (on to the next upright past halfway,
 *                 back if not, or back if it would land before getting round);
 *                 held into the ground, or without the air to finish, it lands
 *                 more than about 70 degrees off upright: a crash landing,
 *                 a heavy knock, and the car tumbles back onto its wheels
 *                 (stunt:crash). Every landing reports what
 *                 happened up there (stunt:air { v, airTime, rolls, flips, dist,
 *                 crash }) for the street score (streetscore.js).
 *   two wheels    a car tipped past about 18 degrees as the ground falls away
 *                 under its high side (a side ramp, a lopsided landing) rides
 *                 on two wheels: a pivot on the low wheels, gravity pulling it
 *                 down, the turn holding it up (steer towards the raised side
 *                 to keep it there, away to drop it). Past its tipping point it
 *                 goes over (stunt:two { v, time, crash }).
 *   riding        a curved surface (the stunt park's loop, half-pipe and wall
 *                 ride: stuntpark.js builds them) takes the car over: it moves
 *                 on the surface's own coordinates (s along, a across) like a
 *                 point with a heading, under gravity, the engine and the grip
 *                 its tyres get from the speed it carries (the surface pressing
 *                 back: v * v * curvature + g). Too slow over the top of the
 *                 loop and it falls off; too slow on the wall and it slides
 *                 down. A half-pipe's lip has open air above it (its "virtual"
 *                 wall): the car flies straight up and drops back in.
 *   attitude      a car pitched or rolled a long way is drawn turned as a whole,
 *                 wheels and all (vehicle.js _syncModel): the loop, a barrel
 *                 roll, two wheels. (Online, another player's car comes in with
 *                 its pitch and roll and is drawn the same way.)
 *
 *   camera        round the loop the chase camera eases out to a side-on view
 *                 (camera.js calls in every frame Jay drives).
 *
 * State lives on the car as v.stunt (made the first time Jay drives it) and
 * v.ride (on a curved surface). Gameplay → Air control turns the rolls and
 * flips off (two wheels, the park and the crash landings stay).
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp, lerp, smoothstep, wrapAngle, lerpAngle } = VH.math;
  const G = 9.81;
  const AIR_G = G * 1.45; //   vehicle.js's own gravity in the air
  const RIDE_G = G * 1.05; //  on a curved surface (a touch more than real: the loop wants ~75 km/h)
  const TWO_PI = Math.PI * 2;

  // Scratch (no allocation in the step).
  const _P0 = { x: 0, y: 0, z: 0 };
  const _P1 = { x: 0, y: 0, z: 0 };
  const _P2 = { x: 0, y: 0, z: 0 };
  const _ts = new THREE.Vector3();
  const _ta = new THREE.Vector3();
  const _n = new THREE.Vector3();
  const _hd = new THREE.Vector3();
  const _q = new THREE.Vector3();
  const _m = new THREE.Matrix4();
  const _e = new THREE.Euler(0, 0, 0, 'YXZ');
  const _w = new THREE.Vector3();
  const _f = { n: null, hd: null, q: null, kappa: 0, lenS: 1, lenA: 1 };

  // Air control rates (rad/s): a car's barrel roll takes under a second and a flip a little more, which
  // the park's kickers give (the Twister about 0.9 s in the air, the Colossus 1.2-1.4 s).
  const ROLL_CAR = 7.6;
  const PITCH_CAR = 5.8;
  const PITCH_BIKE = 7.6; // (a motorbike's flip is quicker: it gets less air off the same kicker)

  let airOn = true;

  /**
   * The rate that takes an angle on to an upright (base + a whole number of turns): the nearest one, looking a
   * little ahead, unless there isn't the time left before it lands (tLeft) and the other way round is quicker.
   */
  function finish(ang, w, base, max, tLeft, slack) {
    const ahead = ang + w * 0.3 - base;
    let tgt = base + Math.round(ahead / TWO_PI) * TWO_PI;
    const lo = base + Math.floor((ang - base) / TWO_PI) * TWO_PI;
    const other = tgt > ang ? lo : lo + TWO_PI;
    // (Time to get within `slack` of each, near enough to land on, plus a turn-round if it's spinning the other way.)
    const need = (t) => Math.max(0, Math.abs(t - ang) - slack) / max + (Math.sign(t - ang) * w > 0.5 * max ? 0 : 0.2);
    const nt = need(tgt);
    if (nt > tLeft && need(other) < nt) tgt = other;
    return clamp((tgt - ang) * 5, -max, max);
  }

  /** Roughly how long till a car in the air lands: the ground under it, or a little way ahead if that's higher (a landing deck past a gap). */
  function timeLeft(v) {
    const ph = v.sys && v.sys.physics;
    let g = v._groundAvg !== undefined ? v._groundAvg : v.pos.y;
    if (ph) g = Math.max(g, ph.groundHeight(v.pos.x + v.vel.x * 0.35, v.pos.z + v.vel.z * 0.35, v.pos.y));
    const h = Math.max(0, v.pos.y - g);
    return (v.vel.y + Math.sqrt(v.vel.y * v.vel.y + 2 * AIR_G * h)) / AIR_G;
  }

  function st(v) {
    return v.stunt || (v.stunt = {
      wp: 0, wr: 0, //            angular rates in the air (pitch, roll)
      gwp: 0, gwr: 0, //          ...and on the ground (carried into a takeoff)
      lastP: 0, lastR: 0,
      wasAir: false,
      pitchAcc: 0, rollAcc: 0, // rotation since takeoff
      holdP: 0, holdR: 0, //      keys held through the takeoff (ignored till let go)
      usedP: false, usedR: false, // W/S, A/D pressed on this flight (let go, the car finishes the trick)
      heldP: 0, heldR: 0, //      how long the throttle and the steer have been held on the ground
      tx: 0, tz: 0, //            where it left the ground
      two: null, //               { t, w }: on two wheels
      tumble: 0, //               seconds left of a crash landing's tumble
    });
  }

  function mineDriving(v) {
    return v.driver === 'player' && !v.puppet && v.kind === 'car';
  }

  // ------------------------------------------------------------ pre (substep start)
  /** Before vehicle.js's substep: a car on a curved surface is moved here instead; a tumbling one has no say. */
  function pre(v, dt) {
    const S = v.stunt;
    if (v.ride) {
      if (v.driver !== 'player' || v.wrecked) {
        detach(v, 'air');
        return false;
      }
      ride(v, dt);
      return true;
    }
    if (S && v.driver !== 'player' && (Math.abs(v.pitch) > Math.PI || Math.abs(v.roll) > Math.PI)) {
      // Left mid-flip (bailed out in the air): the turns it made are dropped, so it doesn't spin back through them.
      v.pitch = wrapAngle(v.pitch);
      v.roll = wrapAngle(v.roll);
      if (v.prevPitch !== undefined) {
        v.prevPitch = v.pitch;
        v.prevRoll = v.roll;
      }
    }
    if (S && S.tumble > 0) {
      S.tumble -= dt;
      const inp = v.input;
      inp.accel = 0;
      inp.steer = 0;
      inp.boost = 0;
      inp.handbrake = 1;
    }
    return false;
  }

  // ------------------------------------------------------------ air control
  /** In vehicle.js's air branch: pitch and roll under Jay's control (true: done here). */
  function air(v, dt, speed) {
    if (!mineDriving(v)) return false;
    const S = st(v);
    if (!S.wasAir) {
      // Takeoff: carry the ground's pitch and roll rates up (a twisted ramp starts a roll). Only a nose-up
      // pitch rate: a nose-down one is the body settling over the lip (vehicle.js rests it on a crest),
      // which a car leaving at speed never has.
      S.wasAir = true;
      S.wp = clamp(S.gwp, -3, 0);
      S.wr = clamp(S.gwr, -4, 4);
      S.pitchAcc = 0;
      S.rollAcc = 0;
      S.usedP = S.usedR = false;
      S.tx = v.pos.x;
      S.tz = v.pos.z;
      // Keys already held at the lip (the throttle, a steer) don't count until they're let go: a car driven
      // flat out off a ramp flies straight; pressed again up there, they roll and flip it.
      S.holdP = S.heldP > 0.35 && Math.abs(v.input.accel) > 0.3 ? Math.sign(v.input.accel) : 0;
      S.holdR = S.heldR > 0.35 && Math.abs(v.input.steer) > 0.3 ? Math.sign(v.input.steer) : 0;
    }
    const inp = v.input;
    const k = airOn && S.tumble <= 0 ? smoothstep(0.05, 0.2, v.airTime) : 0;
    const bike = !!v.isBike;
    if (S.holdP && Math.sign(inp.accel) !== S.holdP) S.holdP = 0;
    if (S.holdR && Math.sign(inp.steer) !== S.holdR) S.holdR = 0;
    const pIn = S.holdP ? 0 : k * clamp(inp.accel, -1, 1); //            W: nose down, S: nose up
    const rIn = bike || S.holdR ? 0 : -k * clamp(inp.steer, -1, 1); // A: roll left (left side down)
    const ease = 1 - Math.exp(-10 * dt);
    const coast = Math.exp(-1.6 * dt);
    const PR = bike ? PITCH_BIKE : PITCH_CAR;
    // Let go mid-trick and the car finishes it by itself: on round to the next upright if it's past halfway
    // (or spinning hard that way), back if not. Held into the ground, it's a crash landing.
    const flight = clamp(-Math.atan2(v.vel.y, Math.max(4, speed)) * 0.8, -0.5, 0.6);
    if (Math.abs(pIn) > 0.05) {
      S.wp += (pIn * PR - S.wp) * ease;
      S.usedP = true;
    } else if (S.tumble <= 0 && (S.usedP || Math.abs(S.pitchAcc) > 1.6) && (Math.abs(wrapAngle(v.pitch - flight)) > 0.55 || Math.abs(S.wp) > 1.2)) {
      S.wp += (finish(v.pitch, S.wp, flight, PR, timeLeft(v), bike ? 0.6 : 0.8) - S.wp) * ease;
    } else S.wp *= coast;
    if (Math.abs(rIn) > 0.05) {
      S.wr += (rIn * ROLL_CAR - S.wr) * ease;
      S.usedR = true;
    } else if (S.tumble <= 0 && (S.usedR || Math.abs(S.rollAcc) > 1.6) && (Math.abs(wrapAngle(v.roll)) > 0.55 || Math.abs(S.wr) > 1.2)) {
      S.wr += (finish(v.roll, S.wr, 0, ROLL_CAR, timeLeft(v), 0.95) - S.wr) * ease;
    } else S.wr *= coast;
    const dp = S.wp * dt;
    const dr = S.wr * dt;
    v.pitch += dp;
    v.roll += dr;
    S.pitchAcc += dp;
    S.rollAcc += dr;
    // Left alone near level, it settles the way it always has: nose along the flight path, wings level.
    const pw = wrapAngle(v.pitch);
    if (Math.abs(pIn) < 0.05 && Math.abs(S.wp) < 1.2 && Math.abs(pw) < 1.1) {
      const np = lerp(pw, flight, 1 - Math.exp(-2.2 * dt));
      v.pitch += np - pw;
      S.pitchAcc += np - pw;
    }
    const rw = wrapAngle(v.roll);
    if (Math.abs(rIn) < 0.05 && Math.abs(S.wr) < 1.2 && Math.abs(rw) < 0.7) {
      const nr = rw * (1 - 1.5 * dt);
      v.roll += nr - rw;
      S.rollAcc += nr - rw;
    }
    return true;
  }

  // ------------------------------------------------------------ ground
  /** In vehicle.js's grounded branch, with the terrain's own roll: two wheels and the tumble (true: roll set here). */
  function ground(v, dt, tRoll) {
    if (!mineDriving(v)) return false;
    const S = st(v);
    S.wasAir = false;
    const inp = v.input;
    S.heldP = Math.abs(inp.accel) > 0.3 ? S.heldP + dt : 0;
    S.heldR = Math.abs(inp.steer) > 0.3 ? S.heldR + dt : 0;
    // At speed the nose doesn't drop over a crest (vehicle.js rests the body on it): a car carrying its
    // momentum leaves a ramp's lip level, not tipping forward.
    if (Math.abs(v.vF) > 12 && v.pitch - S.lastP > 1.5 * dt) v.pitch = S.lastP + 1.5 * dt;
    // Rates for a takeoff (smoothed: the wheels sample the ground in steps).
    const k = 1 - Math.exp(-12 * dt);
    S.gwp = lerp(S.gwp, (v.pitch - S.lastP) / dt, k);
    S.gwr = lerp(S.gwr, (v.roll - S.lastR) / dt, k);
    S.lastP = v.pitch;
    S.lastR = v.roll;
    if (S.tumble > 0) {
      // Flopping back onto its wheels after a crash landing.
      const e = 1 - Math.exp(-5 * dt);
      v.roll = lerp(wrapAngle(v.roll), tRoll, e);
      v.pitch = wrapAngle(v.pitch);
      const f = Math.exp(-1.6 * dt);
      v.vel.x *= f;
      v.vel.z *= f;
      return true;
    }
    if (v.isBike) return false;
    const speed = Math.abs(v.vF);
    if (!S.two) {
      // The ground falls away under the high side (the end of a side ramp): it keeps rolling.
      const r = v.roll;
      if (Math.abs(r) > 0.3 && Math.abs(tRoll) < Math.abs(r) - 0.15 && speed > 7 && Math.sign(tRoll) !== -Math.sign(r)) {
        S.two = { t: 0, w: clamp(S.gwr, -3, 3) * (Math.sign(S.gwr) === Math.sign(r) ? 1 : 0) };
      } else return false;
    }
    twoStep(v, S, dt, tRoll, speed);
    return true;
  }

  /** A car on two wheels: an inverted pendulum on its low wheels, the turn holding it up. */
  function twoStep(v, S, dt, tRoll, speed) {
    const T = S.two;
    const half = v.track / 2;
    const h = (v.tune && v.tune.h) || 0.55;
    const rc = Math.atan2(half, h); //             tipping point (a van's is low, a sports car's high)
    const R = Math.hypot(half, h);
    const r = v.roll - tRoll;
    const side = r >= 0 ? 1 : -1;
    const thc = rc - Math.abs(r);
    let acc = -side * (G / R) * Math.sin(thc) * 1.1; //   gravity: back down (or over, past the tipping point)
    acc += (clamp(v.aL, -12, 12) / R) * Math.cos(thc) * 0.95; // turning towards the raised side lifts it
    acc -= T.w * 1.1;
    if (speed < 4) acc -= side * 6; //                   no speed, no balance
    T.w += acc * dt;
    v.roll = tRoll + r + T.w * dt;
    T.t += dt;
    const nr = v.roll - tRoll;
    if (Math.abs(nr) < 0.08 && T.w * side <= 0) {
      // Back on four wheels.
      v.roll = tRoll;
      v._bounceV -= 1.6;
      S.two = null;
      VH.events.emit('stunt:two', { v, time: T.t, crash: false });
    } else if (Math.abs(nr) > rc + 0.35) {
      // Over it goes.
      S.two = null;
      crash(v, S, 70, 'two');
      VH.events.emit('stunt:two', { v, time: T.t, crash: true });
    }
  }

  function crash(v, S, dmg, why) {
    S.tumble = 1.15;
    S.two = null;
    v.damage(dmg, null, 'landing');
    v.vel.x *= 0.45;
    v.vel.z *= 0.45;
    v.omega += (Math.random() - 0.5) * 2.5;
    if (v.sys.game && v.sys.game.cameraRig) v.sys.game.cameraRig.addShake(0.6);
    VH.events.emit('stunt:crash', { v, why });
  }

  // ------------------------------------------------------------ landing
  /** vehicle.js _land, before it settles the car: what happened up there, and whether it came down right. */
  function land(v, impact) {
    const S = v.stunt;
    if (!S || !mineDriving(v)) return;
    S.wasAir = false;
    const p = wrapAngle(v.pitch);
    const r = wrapAngle(v.roll);
    v.pitch = p;
    v.roll = r;
    if (v.prevPitch !== undefined) {
      v.prevPitch = p;
      v.prevRoll = r;
    }
    const rolls = Math.floor((Math.abs(S.rollAcc) + 0.9) / TWO_PI);
    const flips = Math.floor((Math.abs(S.pitchAcc) + 0.9) / TWO_PI);
    const bad = v.isBike ? Math.abs(p) > 0.95 : Math.abs(r) > 1.25 || Math.abs(p) > 1.05;
    const dist = Math.hypot(v.pos.x - S.tx, v.pos.z - S.tz);
    VH.events.emit('stunt:air', { v, airTime: v.airTime, rolls, flips, dist, crash: bad, backflip: S.pitchAcc < 0 });
    S.rollAcc = 0;
    S.pitchAcc = 0;
    S.lastP = p;
    S.lastR = r;
    if (bad) {
      if (v.isBike) {
        v.pitch = 0;
        if (v.crash) v.crash(Math.max(impact, v.spec.throwAt || 10) + 6, null); // over the bars
        VH.events.emit('stunt:crash', { v, why: 'landing' });
      } else crash(v, S, 80 + Math.max(0, impact) * 11, 'landing'); // (about a fifth of a car off the Colossus)
    } else if (!v.isBike && Math.abs(r) > 0.32 && Math.abs(v.vF) > 7) {
      S.two = { t: 0, w: 0 }; // down on one side: two wheels, if it can be held
    }
  }

  // ------------------------------------------------------------ the curved surfaces
  /** Frame of a surface at (s, a): unit tangents, normal, heading and its left, curvature along the heading. */
  function frame(el, s, a, psi) {
    const h = 0.06;
    el.P(s + h, a, _P1);
    el.P(s - h, a, _P2);
    _ts.set(_P1.x - _P2.x, _P1.y - _P2.y, _P1.z - _P2.z);
    const lenS = _ts.length() / (2 * h) || 1;
    _ts.normalize();
    el.P(s, a + h, _P1);
    el.P(s, a - h, _P2);
    _ta.set(_P1.x - _P2.x, _P1.y - _P2.y, _P1.z - _P2.z);
    const lenA = _ta.length() / (2 * h) || 1;
    _ta.normalize();
    _n.crossVectors(_ts, _ta).normalize();
    const c = Math.cos(psi);
    const sn = Math.sin(psi);
    _hd.copy(_ts).multiplyScalar(c).addScaledVector(_ta, sn).normalize();
    _q.crossVectors(_n, _hd).normalize();
    // Curvature along the heading (about h metres either side).
    const H = 0.35;
    el.P(s, a, _P0);
    el.P(s + (c * H) / lenS, a + (sn * H) / lenA, _P1);
    el.P(s - (c * H) / lenS, a - (sn * H) / lenA, _P2);
    const kx = _P1.x - 2 * _P0.x + _P2.x;
    const ky = _P1.y - 2 * _P0.y + _P2.y;
    const kz = _P1.z - 2 * _P0.z + _P2.z;
    _f.kappa = (kx * _n.x + ky * _n.y + kz * _n.z) / (H * H);
    _f.lenS = lenS;
    _f.lenA = lenA;
    return _f;
  }

  /** Local direction → world (the element's yaw about +Y). */
  function toWorldDir(el, x, y, z, out) {
    const c = el.cos;
    const s = el.sin;
    return out.set(x * c + z * s, y, -x * s + z * c);
  }

  function place(v, el, R) {
    const F = frame(el, R.s, R.a, R.psi);
    // World pose: position on the surface, forward along the heading, up out of the surface.
    const c = el.cos;
    const s = el.sin;
    v.pos.set(el.ox + _P0.x * c + _P0.z * s, el.oy + _P0.y, el.oz - _P0.x * s + _P0.z * c);
    toWorldDir(el, _hd.x, _hd.y, _hd.z, _w);
    const fx = _w.x, fy = _w.y, fz = _w.z;
    const nx = _n.x * c + _n.z * s, ny = _n.y, nz = -_n.x * s + _n.z * c;
    const lx = _q.x * c + _q.z * s, ly = _q.y, lz = -_q.x * s + _q.z * c;
    _m.set(lx, nx, fx, 0, ly, ny, fy, 0, lz, nz, fz, 0, 0, 0, 0, 1);
    _e.setFromRotationMatrix(_m, 'YXZ');
    const flipYaw = R.flip ? Math.PI * smoothstep(0, 1, R.flip) : 0;
    v.yaw = wrapAngle(_e.y + flipYaw);
    v.pitch = _e.x;
    v.roll = _e.z;
    v.vel.set(fx * R.sp, fy * R.sp, fz * R.sp);
    return F;
  }

  /** Hand a car to a curved surface (stuntpark.js, when Jay's car drives onto one). */
  function capture(v, el, s, a, psi, sp) {
    const S = st(v);
    S.two = null;
    S.wasAir = false;
    v.ride = { el, s, a, psi, sp, t: 0, flip: 0, top: 0, air: false };
    if (v.prevPitch !== undefined) {
      // (No swing from the old attitude: the first frame starts where it is.)
      v.prevPitch = v.pitch;
      v.prevRoll = v.roll;
    }
    VH.events.emit('stunt:ride', { v, el, on: true });
  }

  /** Off the surface: 'ground' (rolled off its flat end, back to normal driving) or 'air' (free flight). */
  function detach(v, how) {
    const R = v.ride;
    if (!R) return;
    v.ride = null;
    const S = st(v);
    const sp = R.sp;
    if (how === 'ground') {
      const hx = v.vel.x, hz = v.vel.z;
      const hl = Math.hypot(hx, hz);
      if (hl > 0.5) v.yaw = Math.atan2(hx, hz) + (sp < 0 ? Math.PI : 0);
      v.yaw = wrapAngle(v.yaw);
      v.pitch = 0;
      v.roll = 0;
      v.vel.y = 0;
      v.grounded = true;
      v.omega = 0;
      v.airTime = 0;
      S.wasAir = false;
    } else {
      v.grounded = false;
      v.airTime = 0.6; // (air control straight away: it's already up there)
      S.wasAir = true;
      S.wp = clamp(R.wp || 0, -3, 3);
      S.wr = 0;
      S.pitchAcc = 0;
      S.rollAcc = 0;
      S.usedP = S.usedR = true; // (off a wall or the top of the loop it rights itself on the way down)
      S.tx = v.pos.x;
      S.tz = v.pos.z;
      // As at a ramp's lip: the throttle or a steer held from the ride (up the pipe, round the wall) counts
      // only once it's let go and pressed again, so leaving a ride flat out doesn't flip the car.
      const inp = v.input;
      S.holdP = inp && Math.abs(inp.accel) > 0.3 ? Math.sign(inp.accel) : 0;
      S.holdR = inp && Math.abs(inp.steer) > 0.3 ? Math.sign(inp.steer) : 0;
    }
    v.prevPitch = v.pitch;
    v.prevRoll = v.roll;
    VH.events.emit('stunt:ride', { v, el: R.el, on: false, how, top: R.top, t: R.t });
  }

  /** One substep on a curved surface. */
  function ride(v, dt) {
    const R = v.ride;
    const el = R.el;
    const inp = v.input;
    const T = v.tune;
    R.t += dt;
    let F = frame(el, R.s, R.a, R.psi);
    const inAir = el.aAir !== undefined && el.aAir !== null && Math.abs(R.a) > el.aAir;
    const gh = -RIDE_G * _hd.y;
    const gq = -RIDE_G * _q.y;
    const sp0 = R.sp;
    const N = inAir ? 0 : sp0 * sp0 * F.kappa + RIDE_G * _n.y;
    if (!inAir && N < -0.4) {
      // Not enough speed to stay on: it falls away.
      const pp = v.pitch;
      place(v, el, R);
      R.wp = wrapAngle(v.pitch - pp) / dt;
      detach(v, 'air');
      return;
    }
    // Steering (as vehicle.js eases it), throttle, brakes, nitro.
    const speed = Math.abs(sp0);
    const lock = lerp(0.62, 0.15, smoothstep(4, 46, speed)) * ((T && T.steer) || 1);
    const target = clamp(inp.steer, -1, 1) * lock;
    v.steer += clamp(target - v.steer, -4 * dt, 4 * dt);
    let acc = 0;
    if (!inAir) {
      const thr = clamp(inp.accel, -1, 1);
      const boosting = inp.boost > 0 && thr > 0 && v.sys.boostAvailable(v);
      v.boostFx = boosting ? 1 : Math.max(0, v.boostFx - dt * 3);
      const vt = v.topSpeed * (boosting ? 1.2 : 1) * (v.topSpeedBoost || 1);
      if (thr > 0) {
        if (sp0 < -1) acc = v.mu * G * 0.9 * thr;
        else acc = thr * G * v.accelG * Math.max(0, 1 - Math.pow(clamp(sp0 / vt, 0, 1.2), 2.6)) * (boosting ? 1.75 : 1);
      } else if (thr < 0) {
        if (sp0 > 1) acc = v.mu * G * 0.9 * thr;
        else acc = thr * G * 0.45 * Math.max(0, 1 - Math.pow(clamp(-sp0 / 9, 0, 1.2), 2));
      }
      if (inp.handbrake > 0) acc -= Math.sign(sp0) * Math.min(speed / dt, v.mu * G * 0.5);
      acc -= Math.sign(sp0) * (G * 0.012 + (0.42 * speed * speed) / v.mass);
      v.braking = thr < -0.1 && sp0 > 1;
      v.reversing = sp0 < -0.5;
    } else {
      v.boostFx = Math.max(0, v.boostFx - dt * 3);
    }
    R.sp = sp0 + (acc + gh) * dt;
    // Over the lip a car loses most of what it carries above about 30 km/h (suspension, scrub, the lip
    // itself): it pops three to six metres out of the top (11 m/s at 40 m/s in) instead of flying out of sight.
    if (inAir && !R.air && Math.abs(R.sp) > 8) R.sp = Math.sign(R.sp) * (8 + (Math.abs(R.sp) - 8) * 0.1);
    // Sideways: what the tyres can hold against gravity and the steering's demand.
    const wWant = (R.sp * Math.tan(v.steer)) / v.wheelbase;
    const grip = inAir ? 0 : Math.max(0, N) * v.mu * 1.25;
    const Fq = clamp(R.sp * wWant - gq, -grip, grip);
    const aq = Fq + gq;
    const spm = (R.sp >= 0 ? 1 : -1) * Math.max(Math.abs(R.sp), 2);
    R.psi = wrapAngle(R.psi + (aq / spm) * dt);
    // Above the lip the car turns to face straight up the (virtual) wall, so it drops back in where it left.
    if (inAir) {
      const up = Math.sin(R.psi) >= 0 ? Math.PI / 2 : -Math.PI / 2;
      R.psi = wrapAngle(R.psi + wrapAngle(up - R.psi) * (1 - Math.exp(-4.5 * dt)));
    }
    // Above the lip, going backwards (it stalled pointing up): the car spins round to come down nose first.
    if (inAir && R.sp < 0) {
      R.sp = -R.sp;
      R.psi = wrapAngle(R.psi + Math.PI);
      R.flip = 1;
    }
    if (R.flip > 0) R.flip = Math.max(0, R.flip - dt * 3.5);
    // Move.
    R.s += (R.sp * Math.cos(R.psi) * dt) / F.lenS;
    R.a += (R.sp * Math.sin(R.psi) * dt) / F.lenA;
    // A rim over the top (the Wall of Death's): it keeps the car under it, running along.
    if (el.capA !== undefined && R.a > el.capA) {
      R.a = el.capA;
      if (Math.sin(R.psi) > 0) {
        R.sp *= Math.abs(Math.cos(R.psi)) * 0.9 + 0.1;
        R.psi = Math.cos(R.psi) >= 0 ? 0 : Math.PI;
      }
    }
    // Edges.
    const edge = el.edge(R);
    if (edge === 'ground' || edge === 'air') {
      place(v, el, R);
      detach(v, edge);
      return;
    }
    const pp = v.pitch;
    F = place(v, el, R);
    R.wp = wrapAngle(v.pitch - pp) / dt;
    R.top = Math.max(R.top, _P0.y);
    v.vF = R.sp;
    v.vL = 0;
    v.omega = 0;
    v.grounded = !inAir;
    v.airTime = inAir ? v.airTime + dt : 0;
    v.drifting = 0;
    v.ax = lerp(v.ax, acc, 1 - Math.exp(-10 * dt));
    v.aL = aq;
    v.slipFront = v.slipRear = 0;
    v.skid[0] = v.skid[1] = v.skid[2] = v.skid[3] = 0;
    R.air = inAir;
    void F;
  }

  // ------------------------------------------------------------ drawing
  /**
   * vehicle.js _syncModel: a car turned far from level (a loop, a roll, two wheels, or another player's
   * car arriving that way) is drawn turned as a whole about its root, wheels and all. True if so.
   */
  function pose(v, root, alpha) {
    const S = v.stunt;
    const pitch = v.prevPitch !== undefined ? lerpAngle(v.prevPitch, v.pitch, alpha) : v.pitch;
    const roll = v.prevRoll !== undefined ? lerpAngle(v.prevRoll, v.roll, alpha) : v.roll;
    const big = Math.abs(wrapAngle(pitch)) > 0.75 || Math.abs(wrapAngle(roll)) > 0.75;
    const on = v.ride || big || (S && (S.two || S.tumble > 0 || (!v.grounded && (Math.abs(wrapAngle(pitch)) > 0.3 || Math.abs(wrapAngle(roll)) > 0.3))));
    if (!on) {
      if (v._attRoot) {
        root.rotation.set(0, v.renderYaw, 0, 'YXZ');
        v._attRoot = false;
      }
      return false;
    }
    v._attRoot = true;
    root.rotation.set(pitch, v.renderYaw, v.isBike && !v.ride ? 0 : roll, 'YXZ'); // (a bike leans by itself, except on a curved wall)
    if (S && S.two && !v.ride) root.position.y += (v.track / 2) * Math.sin(Math.abs(wrapAngle(roll))); // up on the low wheels
    return true;
  }

  // ------------------------------------------------------------ the camera round the loop
  // The chase camera would end up inside the loop's track; while Jay's car goes round it the view eases
  // out to the side (beside the way in, level with the loop's middle) and back behind as it comes out.
  let camW = 0;
  const _cp = new THREE.Vector3();
  const _cq = new THREE.Quaternion();
  const _cm = new THREE.Matrix4();
  const _up = new THREE.Vector3(0, 1, 0);
  const _ct = new THREE.Vector3();
  let camEl = null;
  let camV = null;
  let camT = -1;
  function camera(cam, v, dt) {
    const R = v.ride;
    const on = !!(R && R.el.kind === 'loop' && v.driver === 'player');
    // (Only called while Jay drives: another car, or a gap since the last call (he got out, died, went
    // back to the title), starts behind the car again, not easing back from the loop's side view.)
    const now = v.sys && v.sys.game ? v.sys.game.time : 0;
    if (v !== camV || now - camT > 0.25 || now < camT) camW = 0;
    camV = v;
    camT = now;
    if (on) camEl = R.el;
    camW = clamp(camW + (on ? dt / 0.35 : -dt / 0.5), 0, 1);
    if (camW <= 0 || !camEl) return;
    const el = camEl;
    const k = smoothstep(0, 1, camW);
    // Beside the way in and a little ahead (clear of the gantry's legs), level with the loop's middle.
    const lx = -16, ly = el.R + 0.8, lz = 9;
    _cp.set(el.ox + lx * el.cos + lz * el.sin, el.oy + ly, el.oz - lx * el.sin + lz * el.cos);
    _ct.set(v.renderPos.x, v.renderPos.y + 0.8, v.renderPos.z);
    _cm.lookAt(_cp, _ct, _up);
    _cq.setFromRotationMatrix(_cm);
    cam.position.lerp(_cp, k);
    cam.quaternion.slerp(_cq, k);
    cam.updateMatrixWorld();
  }

  VH.events.on('settings:changed', (e) => {
    if (e.path === 'gameplay.airControl' || e.path === '*') airOn = !VH.settings || VH.settings.get('gameplay.airControl') !== false;
  });
  if (VH.settings && VH.settings.get) airOn = VH.settings.get('gameplay.airControl') !== false;

  VH.StuntPhys = { pre, air, ground, land, pose, capture, detach, frame, st, camera, RIDE_G };
})();
