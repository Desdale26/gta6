/*
 * skycine.js — the skydive cinematics (VH.SkyCine, game.skyCine).
 *
 * Two film moments on top of the skydive (player.js, skydive.js):
 *
 *   the jump      out of a plane or helicopter high up: time slows, the sound
 *                 goes under and the wind swells, thin black bars and dark
 *                 edges come in, and three shots cut between each other (from
 *                 the door as he dives out, wide from the side with the
 *                 aircraft pulling away and the city below, then a close sweep
 *                 round him as he rolls into the arch) before the view glides
 *                 back to the normal freefall camera. Three sets of angles,
 *                 picked in turn and mirrored now and then.
 *   the door      before that jump, F high up (doorBeat; Full or Short, high enough):
 *                 quick and at normal speed (under a second): he yanks the
 *                 aircraft's own door open and pushes off from the doorway
 *                 (player.js's door beat), in two quick shots (his hand on the
 *                 handle as the door goes, then from out along the side as he
 *                 steps into the doorway and goes; Short: that one). Then, as
 *                 he falls away from it, time eases down into slow motion and
 *                 the camera circles him, one continuous eased orbit from
 *                 where it was round to where the normal camera waits behind
 *                 him, falling with him; time eases back up as it lands there.
 *                 Online, or wanted or hurt: a quick one at normal speed.
 *                 Skipped: he is out at once.
 *   the ejection  the Talon (a jet with an ejection seat): the canopy blows off and
 *                 the seat fires him up out of the cockpit (player.js eject,
 *                 vehicles/eject.js), filmed from beside the cockpit riding up
 *                 after him as the jet flies on beneath; at the top he kicks
 *                 free of the seat and that is the slow-motion orbit.
 *   the opening   the parachute key: slow motion again while the pilot chute
 *                 flies and the canopy streams out of the bag and fills (up
 *                 past his boots, from the side as the lines snap tight, from
 *                 high above the canopy as he swings under it), then back to
 *                 the canopy camera. Opened again in the same jump: one shot.
 *
 * The timeline runs in real seconds: tick() is called from main.js's
 * simulation step and hands back the time scale (eased in and out, never a
 * snap). camera.js calls apply() once it has placed its own view, and the
 * shot is blended over it. Every shot is a little vector maths round Jay (or
 * the aircraft), swept against the world, the aircraft and the ground before
 * it is used. Any key, click or button skips: a glide back, not a cut, and the
 * press does nothing else. Settings → Gameplay → Skydive cinematics: Full,
 * Short (one shot, half the slow motion) or Off. With Slow-motion moments off,
 * and always online (one world, one speed), the shots play at normal speed;
 * online they never hold the controls either.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp, lerp, smoothstep } = VH.math;

  const UP = new THREE.Vector3(0, 1, 0);
  // The lesser of a and b, rounded off over half a metre where they meet (a camera easing onto a limit, no kink).
  const softMin = (a, b) => {
    const h = Math.max(0, 0.5 - Math.abs(a - b)) / 0.5;
    return Math.min(a, b) - h * h * 0.125;
  };
  // The orbit's elevation at k (0..1): from where it starts (e0) to where it ends (e1), lifted (or dipped) through its
  // middle by emid, and kept short of straight over (or under) him: eased onto that limit only beyond where it starts
  // (and beyond 1.2), so it starts exactly where the shot before left the camera (a steep launch shot over a banked jet).
  const ORBIT_TOP = 1.48;
  const orbitEl = (e0, e1, emid, k) => {
    const el = lerp(e0, e1, k) + emid * Math.sin(Math.PI * k);
    const a = Math.max(e0, 1.2);
    if (el > a) return a + (ORBIT_TOP - a) * Math.tanh((el - a) / (ORBIT_TOP - a));
    const b = Math.min(e0, -1.2);
    return el < b ? b - (ORBIT_TOP + b) * Math.tanh((b - el) / (ORBIT_TOP + b)) : el;
  };
  const OUT_TIME = 0.55; //   the glide back to the normal camera (real s)
  const SKIP_TIME = 0.42; //  the same after a skip
  const UP_TIME = 0.6; //     time back up to full speed

  // Shot plans: [shot id, real seconds, the beat it waits for, seconds it glides in over (else a cut)].
  // "slow" with slow motion, "fast" at normal speed.
  const PLANS = {
    jump: {
      slow: { lo: 0.3, shots: [['door', 1.0], ['wide', 0.95], ['sweep', 0.9, null, 0.45]] },
      fast: { lo: 1, shots: [['door', 0.6], ['wide', 0.7], ['sweep', 0.7, null, 0.3]] },
    },
    jumpShort: {
      slow: { lo: 0.6, shots: [['wide', 1.35]] },
      fast: { lo: 1, shots: [['wide', 1.05]] },
    },
    // The side shot holds until just after the canopy bites (the "snatch", about 0.93 s of game time
    // after the press), then the high shot; its time here is when that should come.
    open: {
      slow: { lo: 0.5, shots: [['boots', 0.85], ['lines', 1.18, 'snatch'], ['high', 0.8]] },
      fast: { lo: 1, shots: [['boots', 0.45], ['lines', 0.8, 'snatch'], ['high', 0.7]] },
    },
    openShort: {
      slow: { lo: 0.65, shots: [['lines', 1.67, 'snatch']] },
      fast: { lo: 1, shots: [['lines', 1.25, 'snatch']] },
    },
  };

  // The door beat's close shots, each held until the beat (player.js DOOR_BEAT) passes a moment of its plan: 'mid'
  // the door half open, 'open1' all the way, 'let' his hand off it, 'step0'/'stepH'/'step1' out onto the sill (the
  // doorOut shot sees him come out of the dark cabin, which has no inside), 'look1' a moment into looking down,
  // 'crouch0' into the crouch, 'leap'. Two quick shots at most (point 13), mirrored now and then; the handle's is
  // left out where it would be inside (an airliner's plug door) and the next shot plays from the start.
  const DOOR_SETS = {
    full: [[['handle', 'let'], ['doorOut', 'leap']], [['handle', 'open1'], ['doorOut', 'leap']]],
    short: [[['doorOut', 'leap']]],
    quick: [[['doorOut', 'leap']]],
  };
  // From the leap: the orbit round him as he falls, straight on from the door's last shot, and nothing after it (the
  // glide back is the orbit landing on the normal camera). pre: the speed before the leap (normal), lo: from it.
  const LEAP_PLANS = {
    full: { slow: { pre: 1, lo: 0.3, shots: [['orbit', 2.15]] }, fast: { pre: 1, lo: 1, shots: [['orbit', 1.3]] } },
    short: { slow: { pre: 1, lo: 0.5, shots: [['orbit', 1.25]] }, fast: { pre: 1, lo: 1, shots: [['orbit', 0.95]] } },
    quick: { slow: { pre: 1, lo: 0.6, shots: [['orbit', 0.9]] }, fast: { pre: 1, lo: 1, shots: [['orbit', 0.8]] } },
  };
  // The ejection (doorBeat on a jet with a seat): the launch, riding up after him until he kicks free ('kick'), then
  // the orbit as for a door.
  const EJECT_PLANS = {
    eject: { slow: { pre: 1, lo: 0.3, shots: [['launch', 9, 'kick'], ['orbit', 2.15]] }, fast: { pre: 1, lo: 1, shots: [['launch', 9, 'kick'], ['orbit', 1.3]] } },
    ejectShort: { slow: { pre: 1, lo: 0.5, shots: [['launch', 9, 'kick'], ['orbit', 1.2]] }, fast: { pre: 1, lo: 1, shots: [['launch', 9, 'kick'], ['orbit', 0.95]] } },
    ejectQuick: { slow: { pre: 1, lo: 0.6, shots: [['launch', 9, 'kick'], ['orbit', 0.9]] }, fast: { pre: 1, lo: 1, shots: [['launch', 9, 'kick'], ['orbit', 0.8]] } },
  };
  // How long time takes to ease down into the slow motion as he leaves (real s: a curve, never a step).
  const DOWN_TIME = 0.45;
  // Shots placed on the aircraft by its door (it keeps them outside itself; nothing to steer round).
  const CLOSE = { door: 1, handle: 1, doorOut: 1, sill: 1, face: 1, over: 1, grip: 1 };

  // Scratch (no allocation per frame).
  const _a = new THREE.Vector3();
  const _b = new THREE.Vector3();
  const _d = new THREE.Vector3();
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _q2 = new THREE.Quaternion();
  const _z = new THREE.Vector3(0, 0, 1);
  const _e = new THREE.Vector3();
  const _e2 = new THREE.Vector3();
  const _f = new THREE.Vector3();
  const _g = new THREE.Vector3();
  const _h = new THREE.Vector3();
  const _h2 = new THREE.Vector3();
  const _o = new THREE.Vector3();
  const _o2 = new THREE.Vector3(); // (_clearOfAircraft)
  const _cp = new THREE.Vector3(); // (courseBlocked)
  const _cv = new THREE.Vector3();
  // Behind him in the frame (m past him, away from the camera): an aircraft there hides him in its shape.
  const BEHIND = [1.5, 3, 5, 8, 12];

  /**
   * Into out: k of the way from A to B round J (a glide between two shots, or back to the normal view):
   * the bearing, the height angle and the distance eased together, so a glide from one side of him to
   * the other swings round him instead of passing through him. The bearing turns the way it began
   * (last: the turn it took last frame, kept by the caller through the glide; none at its start): each frame
   * the turn nearest that one, so it never flips to the other way round mid-glide, nor jumps as the two
   * ends swing round him. Returns the turn it took.
   */
  function arc(J, A, B, k, last, out) {
    const ax = A.x - J.x;
    const ay = A.y - J.y;
    const az = A.z - J.z;
    const bx = B.x - J.x;
    const by = B.y - J.y;
    const bz = B.z - J.z;
    const ha = Math.hypot(ax, az);
    const hb = Math.hypot(bx, bz);
    const ya = Math.atan2(ax, az);
    let d = VH.math.angleDelta(ya, Math.atan2(bx, bz));
    if (Number.isFinite(last)) d += Math.round((last - d) / (Math.PI * 2)) * Math.PI * 2; // (DOOR-BUILD: was a sign, flipping past 1.2 rad)
    const yaw = ya + d * k;
    const el = lerp(Math.atan2(ay, ha), Math.atan2(by, hb), k);
    const r = lerp(Math.hypot(ha, ay), Math.hypot(hb, by), k);
    out.set(J.x + Math.sin(yaw) * Math.cos(el) * r, J.y + Math.sin(el) * r, J.z + Math.cos(yaw) * Math.cos(el) * r);
    return d;
  }

  /** 0..1 with zero speed at both ends and a gentle middle (a camera move's ease). */
  function ease(u) {
    const x = clamp(u, 0, 1);
    return x * x * x * (x * (x * 6 - 15) + 10);
  }

  class SkyCine {
    constructor(game) {
      this.game = game;
      this.c = null; //       the cinematic playing (see _start)
      this.w = 0; //          how much of the view is the shot, 0..1
      this.hold = false; //   the skydive's keys held still (player.js _skyStep)
      this.lastAir = null; // the last plane or helicopter Jay sat in
      this.set = 0; //        which set of jump angles comes next
      this.doorSet = 0; //    and of the door beat's close shots
      this.shot = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 60, roll: 0 };
      this.shot2 = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 60, roll: 0 }; // (a glide's other end)
      this._pull = 1; //      the shot's arm, cut short of a wall (eases back out)
      this._airPull = 1; //   and kept out of aircraft (eased both ways): the last resort
      this._airPullV = 0; //  (its speed)
      this._airSwing = 0; //  how far round him the shot must swing away from an aircraft
      this._away = new THREE.Vector3(0, 1, 0); // (from that aircraft to him)
      this._cut = false; //   a cut: the next apply takes those at once
      this._camJ = 0; //      the camera's distance from him last frame
      this._swingOff = new THREE.Vector3(); // (the camera's offset from the shot for that, eased)
      this._normPos = new THREE.Vector3(); // where the normal view is (apply)
      this._lastRel = new THREE.Vector3(0, 1, 4); // the shot last frame, from him: where it was, what it looked at, its lens
      this._lastLook = new THREE.Vector3();
      this._lastFov = 56;
      this._lastRoll = 0;
      this._clock = 0; //     real seconds, always running (tick)
      this._skipAt = -99; //  when the player last skipped one, and when the last one ended
      this._endAt = -99;
      this._jolt = 0;
      this._muffle = 0;
      this._padPrev = 0;
      this._overlay();
      VH.events.on('vehicle:enter', (e) => {
        if (e && e.v && (e.v.kind === 'plane' || e.v.kind === 'heli')) this.lastAir = e.v;
      });
      VH.events.on('player:skydive', (e) => this._onSkydive(e));
      VH.events.on('player:chute', (e) => this._onChute(e));
      VH.events.on('player:damaged', () => this.skip()); // under fire: control back at once
      VH.events.on('input:key', (e) => {
        if (e.down) this._press(e.code);
      });
      document.addEventListener('mousedown', (e) => {
        if (this.c && this.c.out < 0 && (this.game.input.locked || e.target === this.game.input.canvas)) this._press('Mouse' + e.button);
      });
    }

    get active() {
      return !!this.c;
    }

    // ------------------------------------------------------------ starting
    /** The setting: 'full', 'short' or 'off'. */
    _mode() {
      const m = this.game.settings.get('gameplay.skydiveCine');
      return m === 'short' || m === 'off' ? m : 'full';
    }

    /** True when time may slow (not online, and Slow-motion moments on). */
    _slowOk() {
      const g = this.game;
      return !(g.mp && g.mp.active) && !!g.settings.get('gameplay.slowMotion');
    }

    /** Wanted, or hit in the last few seconds: the short version, so control comes back quickly. */
    _hurried() {
      const g = this.game;
      const p = g.player;
      return (g.police && g.police.level > 0) || (p._sinceDamage !== undefined && p._sinceDamage < 4);
    }

    /**
     * F high up in a plane or helicopter (vehicles.exitVehicle): the door beat (player.js) and its film; false
     * when there is none (he jumps at once, as before): Off, too low, falling out of the sky, a scene, a menu.
     * Online, or wanted or hurt: the quick one, at normal speed. A jet with an ejection seat (the Talon): the
     * ejection (player.js eject) and its film; on Off the ejection without it.
     */
    doorBeat(v) {
      const g = this.game;
      const p = g.player;
      if (this.c || !(v.kind === 'plane' || v.kind === 'heli') || v.wrecked || v.puppet) return false;
      const mode = this._mode();
      const seat = !!(v.air && v.air.eject);
      if ((mode === 'off' && !seat) || g.state !== 'playing' || g.frozenControls || document.body.classList.contains('cutscene') || (g.missions && g.missions.cinematic)) return false;
      const agl = v.pos.y - p._surfaceBelow(v.pos.x, v.pos.z, v.pos.y);
      const kindAt = (h) => ((g.mp && g.mp.active) || this._hurried() ? 'quick' : mode === 'short' || h < 70 ? 'short' : 'full');
      if (seat) {
        // The seat: out on it at once, however the jet flies (climbing, diving, banked, upside down: player.js eject),
        // unless it is about to hit the ground anyway (out over the side then, as ever). Its film where there is room
        // for it below where the seat will have him (as for a door), and not while the jet flies on into something.
        const E = VH.Player.EJECT;
        _cv.set(0, 1, 0);
        if (v.q) _cv.applyQuaternion(v.q);
        const top = agl + v.vel.y * (E.fire + E.rise / 2) + _cv.y * E.height; // (over the ground at the top of the launch)
        if (top < 8 || !p.eject(v)) return false;
        this.lastAir = v;
        // (Judged by the highest roof or hill under where the seat carries him on to and he drifts after it, not only
        // what is straight below the jet: about 0.6 s of its speed, on top of where the launch leaves him.)
        const sp = Math.hypot(v.vel.x, v.vel.z);
        const way = this._clearAlong(v.pos.x, v.pos.y, v.pos.z, v.vel.x, v.vel.z, sp * 0.6 + 8, 3);
        const low = Math.min(agl, top, way, way + top - agl);
        const kind = kindAt(low);
        if (mode !== 'off' && low >= 45 && !this.courseBlocked(v, 0.8)) this._start(kind === 'full' ? 'eject' : kind === 'short' ? 'ejectShort' : 'ejectQuick', { air: v });
        return true;
      }
      // High enough for the jump's film, and flying, not dropping out of the sky. High enough over the highest roof or
      // hill under the way it flies on through the beat and he drifts on after it, too, not only straight below it: a
      // low jump beside a tall building is judged by where he would come down (out at once, as ever, if that is low).
      if (agl < 45 || v.vel.y < -12) return false;
      const sp = Math.hypot(v.vel.x, v.vel.z);
      let kind = kindAt(agl);
      let low = Math.min(agl, this._clearAlong(v.pos.x, v.pos.y, v.pos.z, v.vel.x, v.vel.z, sp * (VH.Player.DOOR_BEAT[kind].leap + 0.35) + 8, 3));
      if (low < 45) return false;
      if (kindAt(low) !== kind) {
        kind = kindAt(low);
        low = Math.min(low, this._clearAlong(v.pos.x, v.pos.y, v.pos.z, v.vel.x, v.vel.z, sp * (VH.Player.DOOR_BEAT[kind].leap + 0.35) + 8, 3));
        if (low < 45) return false;
      }
      // (Not while it flies on into a building or a hill: it holds its course while he is aboard. Out at once then,
      // as ever: the jump before the crash, as far from it as he can be.)
      if (this.courseBlocked(v, VH.Player.DOOR_BEAT[kind].leap + 0.8)) return false;
      if (!p.startDoorBeat(v, kind)) return false;
      this.lastAir = v;
      this._start(kind === 'full' ? 'door' : kind === 'short' ? 'doorShort' : 'doorQuick', { air: v });
      return true;
    }

    /**
     * How high y is over the highest ground (or sea) straight under (x, z) and along the way it is going (the level
     * speed vx, vz) for len metres, every 5 m or so, on lines `lanes` wide (1: that line alone; 3: and 3 m to each
     * side of it too: out of a door to one side and drifting).
     */
    _clearAlong(x, y, z, vx, vz, len, lanes) {
      const p = this.game.player;
      let top = p._surfaceBelow(x, z, y);
      const sp = Math.hypot(vx, vz);
      if (sp < 0.5 || len < 1) return y - top;
      const ux = vx / sp;
      const uz = vz / sp;
      const n = Math.min(24, Math.ceil(len / 5));
      for (let i = 1; i <= n; i++) {
        const f = (len * i) / n;
        const px = x + ux * f;
        const pz = z + uz * f;
        top = Math.max(top, p._surfaceBelow(px, pz, y));
        if (lanes > 1) top = Math.max(top, p._surfaceBelow(px + uz * 3, pz - ux * 3, y), p._surfaceBelow(px - uz * 3, pz + ux * 3, y));
      }
      return y - top;
    }

    /**
     * Would the aircraft, flying on as it is (and levelled out, as the door beat holds it), run into a wall, a
     * roof or the ground within secs game seconds? A ray from each of its collision probes (aircraft.js
     * _hitWorld) along its way, and the ground under that way (a hill rising ahead).
     */
    courseBlocked(v, secs) {
      const A = v.air;
      if (!A || !A.probes) return false;
      for (let pass = 0; pass < 2; pass++) {
        _cv.copy(v.vel);
        if (pass) {
          if (Math.abs(_cv.y) < 1) break;
          _cv.y = 0; // (and as it will be, levelled out)
        }
        const sp = _cv.length();
        if (sp < 0.5) continue;
        if (this._blockedAlong(v, A, sp, sp * secs)) return true;
      }
      return false;
    }

    _blockedAlong(v, A, sp, len) {
      const ph = this.game.physics;
      _cv.divideScalar(sp);
      for (const pr of A.probes) {
        _cp.set(pr[0], pr[1], pr[2]);
        if (v.q) _cp.applyQuaternion(v.q);
        else _cp.applyAxisAngle(UP, v.yaw);
        _cp.add(v.pos);
        const o = this._rayOpts || (this._rayOpts = { inflate: 0.6, flags: VH.COLLIDE.SOLID, ground: true, ignoreInside: true });
        if (ph.raycast(_cp.x, _cp.y, _cp.z, _cv.x, _cv.y, _cv.z, len, o)) return true;
      }
      for (let i = 1; i <= 4; i++) {
        const f = (len * i) / 4;
        if (ph.terrain(v.pos.x + _cv.x * f, v.pos.z + _cv.z * f) > v.pos.y + _cv.y * f - 1.5) return true;
      }
      return false;
    }

    _onSkydive(e) {
      const p = this.game.player;
      // The door beat's leap: its film carries on (the orbit round him), or is already gliding out (a skip). The
      // ejection: its own film (doorBeat), or none (Off).
      if (this.c && this.c.kind.startsWith('door')) return;
      if (p.parachute && p.parachute.eject) return;
      // The aircraft he came out of: the one he was in, still close by.
      const v = this.lastAir;
      const air = e.bail && v && !v.removed && Math.hypot(v.pos.x - p.pos.x, v.pos.y - p.pos.y, v.pos.z - p.pos.z) < 30 ? v : null;
      if (air) this._door(air);
      if (!air) return;
      const mode = this._mode();
      if (mode === 'off' || this._blocked()) return;
      // (Over the highest roof or hill under where he drifts on to while it plays as well as straight below him.)
      const agl = Math.min(p.skyAgl, this._clearAlong(p.pos.x, p.pos.y, p.pos.z, p.vel.x, p.vel.z, Math.hypot(p.vel.x, p.vel.z) * 0.6 + 6, 3));
      if (agl < 45) return;
      const short = mode === 'short' || agl < 70 || this._hurried();
      this._start(short ? 'jumpShort' : 'jump', { air });
    }

    _onChute(e) {
      if (e.phase === 'snatch') {
        const c = this.c;
        if (c && c.kind.startsWith('open')) {
          c.snatchAt = c.rt;
          if (this.game.settings.get('gameplay.cameraShake')) this._jolt = 1;
        }
        return;
      }
      if (e.phase === 'close' || e.phase === 'land') {
        if (this.c && this.c.kind.startsWith('open')) this._end(e.phase === 'land' ? 0.25 : SKIP_TIME);
        return;
      }
      if (e.phase !== 'open') return;
      const p = this.game.player;
      const c = p.parachute;
      if (!c || c.quick) return;
      // Not for a canopy opened again before it had gone back into the pack (a flick of the key), nor
      // just after an opening was skipped or ended (the key pressed again and again): no cut after cut.
      if (e.stowed === false || this._clock - this._skipAt < 5 || (e.again && this._clock - this._endAt < 1.5)) return;
      const mode = this._mode();
      if (mode === 'off' || this._blocked() || p.skyAgl < 50) return;
      const short = mode === 'short' || e.again || p.skyAgl < 80 || this._hurried();
      // Opened again in the same jump on Full: one shot, from above or up past the boots in turn.
      const again = mode === 'full' && e.again && p.skyAgl >= 80 && !this._hurried();
      this._start(short && !again ? 'openShort' : again ? 'openAgain' : 'open', {});
    }

    /** Not over a cutscene, a menu, or a vehicle. */
    _blocked() {
      const g = this.game;
      return document.body.classList.contains('cutscene') || !(g.state === 'playing' || g.state === 'dialog') || g.player.inVehicle;
    }

    /** Where the door is on this aircraft, for the dive out of it (player.js draws him from the sill). */
    _door(v) {
      const p = this.game.player;
      const loc = v.worldToLocal(p.pos.x, p.pos.z, {});
      const side = loc.x >= 0 ? 1 : -1; // (x is left in a vehicle's frame)
      const A = v.air || {};
      const cockY = A.cockpit ? A.cockpit.y : v.height * 0.55;
      // (An airliner's door is the front one, well ahead of the wing he would otherwise fall through.)
      const dz = A.doorZ !== undefined ? A.doorZ : 0;
      p.skyDoor = { v, side, lx: side * (v.hx + 0.3), ly: Math.max(0.3, cockY - 1.15), lz: dz };
    }

    /** kind: 'jump' | 'jumpShort' | 'open' | 'openShort' | 'openAgain' | 'door' | 'doorShort' | 'doorQuick'. */
    _start(kind, o) {
      const slow = this._slowOk();
      const g = this.game;
      const p = g.player;
      let plan;
      if (kind === 'openAgain') {
        // (alternating the boots and the high shot)
        this._againN = (this._againN || 0) + 1;
        const id = this._againN % 2 ? 'high' : 'boots';
        plan = slow ? { lo: 0.55, shots: [[id, 1.35]] } : { lo: 1, shots: [[id, 1.0]] };
      } else if (kind.startsWith('door')) {
        // The close shots of this set (each until its moment of the beat), then the leap's.
        const k = kind === 'door' ? 'full' : kind === 'doorShort' ? 'short' : 'quick';
        const L = LEAP_PLANS[k][slow ? 'slow' : 'fast'];
        const sets = DOOR_SETS[k];
        const db = p.doorBeat;
        const c0air = o.air;
        const shots = [];
        // (High over the sea, or very high anywhere, the look down past him is only haze: his hand on the frame, the
        // doorway and the hull instead, or his face.)
        const wf = g.layout && g.layout.waterfront;
        const agl = c0air ? c0air.pos.y - p._surfaceBelow(c0air.pos.x, c0air.pos.z, c0air.pos.y) : 0;
        const haze = !!c0air && (agl > 450 || (agl > 250 && !!wf && c0air.pos.x > wf.seawallX));
        for (const [id, cue] of sets[this.doorSet++ % sets.length]) {
          // (Not from over his shoulder under a high wing, out of a cockpit or down onto a stub wing under the door
          // (the Warden's: a helicopter wider than its doorway): his face, his hand on the frame. Not his hand on an
          // airliner's handle, inside it, or on the Talon's canopy, under the glass: the door from outside from the start.)
          const wing = db && c0air && c0air.kind === 'heli' && c0air.hx - Math.abs(db.D.x) > 0.25;
          let swap = id === 'over' && db && (db.canopy || db.stoop > 0.3 || wing) ? (db.canopy || wing ? 'face' : 'grip') : id;
          if (swap === 'over' && haze) swap = 'grip';
          if (swap !== id && shots.length && shots[shots.length - 1][0] === swap) swap = swap === 'face' ? 'grip' : 'face'; // (not the same shot twice)
          if (id === 'handle' && db && (db.D.kind === 'plug' || db.canopy)) continue;
          shots.push([swap, 9, cue]);
        }
        for (const sh of L.shots) shots.push(sh);
        plan = { lo: L.lo, pre: L.pre, shots };
      } else if (kind.startsWith('eject')) plan = EJECT_PLANS[kind][slow ? 'slow' : 'fast'];
      else plan = PLANS[kind][slow ? 'slow' : 'fast'];
      const c = {
        kind,
        air: o.air || null,
        shots: plan.shots,
        lo: plan.lo,
        i: -1, //       the shot playing (in shots), its record in cur
        rt: 0, //       real time since the start
        out: -1, //     real time since the glide back began
        outTime: OUT_TIME,
        upAt: -1, //    real time the speed began coming back up, and from what
        upFrom: 1,
        snatchAt: -1,
        set: kind === 'jump' || kind.startsWith('door') || kind.startsWith('eject') ? this.set++ % 3 : 0,
        flip: Math.random() < 0.5 ? 1 : -1,
        door: p.skyDoor ? Object.assign({}, p.skyDoor) : null,
        airSpeed: o.air ? Math.hypot(o.air.vel.x, o.air.vel.z) : 0,
        anchorAir: new THREE.Vector3(),
        Ox: 0,
        Oz: 0,
        // The shot playing and the one it glides in from: { id, dur, beat, t0, anchor, mirror, heading }.
        cur: null,
        prev: null,
        glide: 0,
        sA: { id: '', dur: 1, beat: null, t0: 0, anchor: new THREE.Vector3(), mirror: 1, heading: 0 },
        sB: { id: '', dur: 1, beat: null, t0: 0, anchor: new THREE.Vector3(), mirror: 1, heading: 0 },
        // The door beat: the speed before the leap; when he leapt (real seconds) and from what speed; its doorway
        // (entry.js doorway) and side, the aircraft's forward (level), how big it is, how high a shot by the door
        // may go (under the rotor, under a high wing) and the orbit (_planOrbit).
        pre: plan.pre || 1,
        leapAt: -1,
        leapFrom: 1,
        D: null,
        side: 0,
        Fx: 0,
        Fz: 1,
        big: 1,
        ceil: 99,
        rceil: 99,
        orbit: null,
        // The ejection's launch shot: where he started from (his middle), the way the seat fires (lA), the shot's side
        // and forward square to it (lS, lF), and its aim following his climb on a spring (lookY along lA).
        lp0: new THREE.Vector3(),
        lA: new THREE.Vector3(0, 1, 0),
        lS: new THREE.Vector3(1, 0, 0),
        lF: new THREE.Vector3(0, 0, 1),
        lookY: NaN,
        lookV: 0,
        // (How high he is over what lies under his way just ahead, and the frames since that was looked at: tick.)
        way: 99,
        wayN: 0,
      };
      if (kind.startsWith('door') && p.doorBeat && c.air) {
        const db = p.doorBeat;
        const v = c.air;
        const A = v.air || {};
        c.D = db.D;
        c.side = db.side;
        this._airPoint(v, 0, 0, 0, _a);
        this._airPoint(v, db.side, 0, 0, _b).sub(_a);
        let l = Math.hypot(_b.x, _b.z) || 1;
        c.Ox = _b.x / l;
        c.Oz = _b.z / l;
        this._airPoint(v, 0, 0, 1, _b).sub(_a);
        l = Math.hypot(_b.x, _b.z) || 1;
        c.Fx = _b.x / l;
        c.Fz = _b.z / l;
        c.big = v.type === 'albatross' ? 1.7 : 1;
        let ceil = A.rotorY !== undefined ? A.rotorY - 0.85 : 99; // (under the rotor's blades, clear of its disc: _inAircraftAt)
        c.rceil = ceil; // (the orbit's too)
        if (db.stoop > 0 && A.probes) for (const pr of A.probes) if (Math.abs(pr[0]) > 3 && pr[1] > db.D.y0) ceil = Math.min(ceil, pr[1] - 0.75);
        if (db.D.kind === 'gull') ceil = Math.min(ceil, db.D.y1 - 0.5); // (under a gull door swung up over him)
        c.ceil = ceil;
      }
      if (kind.startsWith('eject') && c.air) {
        // Out of the jet's side (the flip's: the side the launch is filmed from) and its forward, level, by its heading
        // (banked or upside down, its own side may point anywhere). The launch shot sits off to that side, square to the
        // way the seat fires (A), or above the jet when the seat fires out sideways (a steep bank).
        const v = c.air;
        const ej = p.parachute && p.parachute.eject;
        c.side = c.flip;
        c.Fx = Math.sin(v.yaw);
        c.Fz = Math.cos(v.yaw);
        c.Ox = c.flip * c.Fz;
        c.Oz = -c.flip * c.Fx;
        this._focus(c.lp0);
        if (ej) c.lA.copy(ej.A);
        const A = c.lA;
        const S = c.lS.set(c.Ox, 0, c.Oz);
        S.addScaledVector(A, -S.dot(A));
        if (S.lengthSq() < 0.36) S.add(UP).addScaledVector(A, -(S.dot(A)));
        S.normalize();
        c.lF.crossVectors(A, S);
        if (c.lF.x * c.Fx + c.lF.z * c.Fz < 0) c.lF.negate();
        c.lookY = NaN;
      }
      // A new cinematic over the end of the last: carry on from its time scale.
      c.scale0 = Math.min(1, g.timeScale || 1);
      this.c = c;
      this.w = 1; // a cut on the beat (the jump, the press)
      this._pull = 1;
      this._airPull = 1;
      this._airPullV = 0;
      this._airSwing = 0;
      this._jolt = 0;
      this._nextShot();
      this._showOverlay(true);
      return c;
    }

    // ------------------------------------------------------------ the timeline
    /** Real-time step (main.js _simulate): advance the cinematic, return the time scale it wants. */
    tick(dt) {
      const c = this.c;
      const g = this.game;
      const p = g.player;
      this._clock += dt;
      this._padCheck();
      if (this._jolt > 0) this._jolt = Math.max(0, this._jolt - dt * 2.2);
      const pv = p.vehicle;
      if (pv && (pv.kind === 'plane' || pv.kind === 'heli')) this.lastAir = pv; // (online seats too)
      if (!c) {
        this.hold = false;
        p.skyHold = false;
        this._sound(0);
        return 1;
      }
      c.rt += dt;
      // The door beat: aboard still (the film's close shots), or he has leapt (on to the orbit, slowing down). The
      // ejection: riding the seat up (the launch), or kicked free (the orbit), the slow motion coming in just before.
      const door = c.kind.startsWith('door');
      const ejk = c.kind.startsWith('eject');
      const ej = ejk && p.parachute ? p.parachute.eject : null;
      const aboard = door && !!p.doorBeat;
      const riding = !!(ej && !ej.done);
      if (c.leapAt < 0 && ((door && !aboard && p.parachute) || (ej && (ej.done || ej.t >= ej.T - 0.16)))) {
        c.leapAt = c.rt;
        c.leapFrom = c.scale !== undefined ? c.scale : c.scale0;
      }
      if (ejk && c.cur && c.cur.id === 'launch') this._launchSprings(dt);
      // Over at once: a cutscene, a vehicle (but the one he is getting out of), a menu, the skydive gone (and the
      // door beat with it, in his seat still: a mission's scene, fast travel). Near the ground or knocked: back now.
      if (document.body.classList.contains('cutscene') || (p.inVehicle && !aboard) || !(g.state === 'playing' || g.state === 'dialog') ||
        (aboard && (g.frozenControls || (g.missions && g.missions.cinematic)))) {
        if (aboard) p.endDoorBeat(false);
        this._stop();
        return 1;
      }
      // (Near the ground: under him, or under where he is drifting on to in the next moment, a roof's edge: looked
      // along every third frame.)
      if (c.out < 0 && !aboard && p.parachute && ++c.wayN % 3 === 1) c.way = this._clearAlong(p.pos.x, p.pos.y, p.pos.z, p.vel.x, p.vel.z, Math.hypot(p.vel.x, p.vel.z) * 0.8, 1);
      if (c.out < 0 && !aboard && (!p.parachute || p.state !== 'air' || p.skyAgl < 22 || c.way < 22)) this._end(0.25);
      if (c.out < 0 && c.kind.startsWith('open') && p.parachute && !p.parachute.open) this._end(SKIP_TIME);
      // The next shot: on time, or (the side shot of the opening) just after the canopy bites.
      if (c.out < 0) {
        const sh = c.cur;
        let due = c.rt >= sh.t0 + sh.dur;
        // (The door shot rides on the aircraft: once he has dropped well away from it, on to the next.)
        if (sh.id === 'door' && c.rt > sh.t0 + 0.35 && this._camJ > 9.5) due = true;
        if (sh.beat === 'snatch') due = c.snatchAt >= 0 ? c.rt >= c.snatchAt + 0.32 && c.rt >= sh.t0 + 0.35 : c.rt >= sh.t0 + sh.dur + 0.8;
        else if (sh.beat === 'kick') due = !riding; // (the launch: until he kicks free of the seat)
        // (A close shot of the door beat: until the beat passes its moment; the last one until the leap.)
        else if (sh.beat) due = !aboard || (p.doorBeat.t >= this._cue(p.doorBeat.plan, sh.beat) && c.rt >= sh.t0 + 0.2); // (out: on to the orbit now)
        if (due) {
          if (c.i < c.shots.length - 1) this._nextShot();
          else this._end(OUT_TIME);
        }
      }
      // The glide back to the normal camera.
      if (c.out >= 0) {
        c.out += dt;
        this.w = 1 - smoothstep(0, c.outTime, c.out);
        if (c.out >= Math.max(c.outTime, UP_TIME)) {
          this._stop();
          return 1;
        }
      }
      // The controls stay still while it plays (not online), and its presses are swallowed.
      const online = !!(g.mp && g.mp.active);
      this.hold = c.out < 0 && !online;
      p.skyHold = this.hold;
      if (this.hold) {
        g.input.discard('parachute');
        g.input.discard('jump');
      }
      // Time: eased down at the start, eased back up near the end of the last shot (or at a skip). The door beat:
      // a touch slow at the door, eased down into the slow motion as he leaps.
      let s = 1;
      const leaps = door || ejk;
      if (leaps && c.leapAt < 0 && c.upAt < 0) s = online ? 1 : lerp(c.scale0, c.pre, smoothstep(0, 0.32, c.rt));
      else if ((c.lo < 1 || (leaps && c.leapFrom < 1)) && !online) {
        const sh = c.cur;
        if (c.upAt < 0 && c.out < 0 && c.i === c.shots.length - 1 && !sh.beat && c.rt > sh.t0 + sh.dur - 0.45) this._speedUp();
        const down = leaps ? lerp(c.leapFrom, c.lo, smoothstep(c.leapAt, c.leapAt + DOWN_TIME, c.rt)) : lerp(c.scale0, c.lo, smoothstep(0, 0.32, c.rt));
        s = c.upAt >= 0 ? lerp(c.upFrom, 1, smoothstep(c.upAt, c.upAt + UP_TIME, c.rt)) : down;
      }
      c.scale = s;
      // (Lighter for the opening, so its crack and thump still come through; at the door, the wind as it opens.)
      const at = aboard ? 0.35 + 0.65 * p.doorBeat.door : 1;
      this._sound(this.w * (c.lo < 1 ? 1 : 0.6) * (c.kind.startsWith('open') ? 0.6 : 1) * at);
      return s;
    }

    _speedUp() {
      const c = this.c;
      if (!c || c.upAt >= 0) return;
      c.upAt = c.rt;
      c.upFrom = c.scale !== undefined ? c.scale : c.scale0;
    }

    /**
     * The launch shot's aim (real time): along the way the seat fires (lA), after his climb on a critically damped
     * spring, stepped exactly (steady at any frame rate) and led a little by his speed, so the rocket throws him up the
     * frame and the view tilts up after him, never a jerk. (The shot's own place: _launchPos.)
     */
    _launchSprings(dt) {
      const c = this.c;
      const p = this.game.player;
      const A = c.lA;
      const J = this._focus(_g);
      const tgt = J.x * A.x + (J.y + 0.4) * A.y + J.z * A.z + 0.03 * p.vel.dot(A); // (a little over his middle: his head stays in)
      if (!(c.lookY === c.lookY)) {
        c.lookY = tgt;
        c.lookV = 0;
      }
      const W = 45;
      const h = Math.min(dt, 0.1);
      const x = Math.exp(-W * h);
      const e = c.lookY - tgt;
      const m = (c.lookV + W * e) * h;
      c.lookY = tgt + (e + m) * x;
      c.lookV = (c.lookV - W * m) * x;
    }

    /**
     * The launch shot's place (out: where it sits, before its offset to the side): level with him across the way the
     * seat fires, and along it on a curve of its own: rising from rest beside the cockpit as the canopy blows, already
     * on its way as the motor fires, and after him on one smooth curve (a cubic) to rest 1.2 m over him as he stops
     * at the top, with the jet's own climb or sink in it as in his. Never a jerk: its speed is a smooth rise and fall,
     * and he shoots up past it.
     */
    _launchPos(J, out) {
      const c = this.c;
      const A = c.lA;
      const ej = this.game.player.parachute && this.game.player.parachute.eject;
      const ja = J.x * A.x + J.y * A.y + J.z * A.z;
      out.copy(J).addScaledVector(A, -ja);
      if (!ej) return out.addScaledVector(A, ja).addScaledVector(UP, 1.2);
      // (As drawn: the fixed steps' time less what this frame has yet to reach, as player.js _ejectVisual.)
      const t = ej.done ? ej.tk : ej.t - (1 - clamp((this.game._acc || 0) * 60, 0, 1)) / 60;
      const c0 = 0.8;
      const v0 = 12;
      const R = ej.T - ej.fire;
      const s = clamp((t - ej.fire) / R, 0, 1);
      // (The jet's way, as his: all of it until the motor fires, then the air taking it off him: player.js _skyStep.)
      const tf = Math.min(t, ej.fire);
      const Fh = R * (s - 0.65 * (s * s - (s * s * s) / 3));
      const Fv = R * (s - (s * s) / 2);
      const jet = (ej.vx * (tf + Fh)) * A.x + (ej.vy * (tf + Fv)) * A.y + (ej.vz * (tf + Fh)) * A.z;
      let h;
      let b = 0;
      if (t < ej.fire) h = c0 + 0.5 * (v0 / ej.fire) * t * t;
      else {
        const p0 = c0 + 0.5 * v0 * ej.fire;
        const p1 = (ej.vy0 * R) / 2;
        const s2 = s * s;
        const s3 = s2 * s;
        b = 3 * s2 - 2 * s3;
        h = (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * R * v0 + b * p1;
      }
      const a0 = c.lp0.x * A.x + c.lp0.y * A.y + c.lp0.z * A.z;
      return out.addScaledVector(A, a0 + jet + h).addScaledVector(UP, 1.2 * b);
    }

    /** When (game seconds into the door beat, player.js DOOR_BEAT plan P) a close shot's moment comes. */
    _cue(P, cue) {
      switch (cue) {
        case 'mid':
          return lerp(P.open[0], P.open[1], 0.45);
        case 'open1':
          return P.open[1];
        case 'let':
          return P.let;
        case 'step0':
          return P.step[0];
        case 'stepH':
          return lerp(P.step[0], P.step[1], 0.5);
        case 'step1':
          return P.step[1];
        case 'look1':
          return Math.min(P.look + 0.4, P.crouch[0]);
        case 'crouch0':
          return P.crouch[0];
        default:
          return P.leap + 1; // ('leap': until he has gone)
      }
    }

    _nextShot() {
      const c = this.c;
      c.i++;
      const plan = c.shots[c.i];
      // (Two shot records, swapped: the one before stays for a glide.)
      const sh = c.cur === c.sA ? c.sB : c.sA;
      c.prev = c.cur;
      c.cur = sh;
      c.glide = plan[3] || 0;
      c.gSign = NaN;
      if (!c.glide) c.prev = null;
      sh.id = plan[0];
      sh.dur = plan[1];
      sh.beat = plan[2] || null;
      sh.t0 = c.rt;
      // (A close shot of the door beat: as long as the beat takes to reach its moment, for its drift.)
      const db = this.game.player.doorBeat;
      const ej = this.game.player.parachute && this.game.player.parachute.eject;
      if (sh.beat === 'kick') sh.dur = ej ? Math.max(0.3, ej.T - ej.t) : 0.3;
      else if (sh.beat && sh.beat !== 'snatch' && db) sh.dur = Math.max(0.3, (Math.min(this._cue(db.plan, sh.beat), db.plan.leap) - db.t) / c.pre);
      this._pull = 1;
      const p = this.game.player;
      // Anchors: where Jay (and the aircraft) were as the shot began; the side it is taken from. (Bailing out, he is
      // not drawn there yet; in the ejection seat, he is.)
      this._focus(sh.anchor, c.i === 0 && !ej);
      if (c.air) this._airPoint(c.air, 0, c.air.height * 0.5, 0, c.anchorAir);
      if (c.i === 0 && c.air && !c.side) {
        // Out of the door: from the aircraft's middle toward where he left it, level.
        const l = Math.hypot(sh.anchor.x - c.anchorAir.x, sh.anchor.z - c.anchorAir.z) || 1;
        c.Ox = (sh.anchor.x - c.anchorAir.x) / l;
        c.Oz = (sh.anchor.z - c.anchorAir.z) / l;
      }
      // (The wide shot is laid out along the aircraft's own line, whichever way he faces.)
      sh.heading = sh.id === 'wide' && c.air ? (c.air.renderYaw !== undefined ? c.air.renderYaw : c.air.yaw) : p.heading;
      sh.mirror = 1;
      if (sh.id === 'orbit') this._planOrbit(sh);
      // (The wide shot after the leap's orbit, out of a hovering helicopter: at the end of it the orbit came round to, so the
      // glide there does not cross along under its hull.)
      if (sh.id === 'wide' && c.orbit && c.air && c.air.kind === 'heli' && c.air.speed < 5 && c.kind.startsWith('door')) sh.mirror = -c.orbit.dir * c.flip;
      const m0 = sh.mirror;
      // The side it is taken from: the one that keeps walls and aircraft out of the camera's way, and
      // aircraft from between it and him or right behind him, over the whole move (this side if both do).
      const s1 = this._shotScore(sh);
      if (s1 < 0.99) {
        sh.mirror = -m0;
        if (this._shotScore(sh) <= s1) sh.mirror = m0;
      }
      if (!c.glide && sh.id !== 'orbit') this._cut = true; // (the orbit carries straight on from where the camera is)
    }

    /** The glide back to the normal camera (and normal speed) begins. */
    _end(time) {
      const c = this.c;
      if (!c || c.out >= 0) return;
      c.out = 0;
      c.outTime = time;
      c.oSign = NaN;
      // (Off the door shot: the camera lets go of the aircraft, which flies on, and glides back from
      // where it is, relative to him.)
      const J = this._focus(_g);
      c.doorRel = c.applied && c.cur && CLOSE[c.cur.id] ? new THREE.Vector3().subVectors(this.shot.pos, J) : null;
      // A long way round him back to the normal view takes a little longer: a swing, not a whip.
      if (time >= 0.4 && c.applied) {
        const a = Math.abs(VH.math.angleDelta(Math.atan2(this.shot.pos.x - J.x, this.shot.pos.z - J.z), Math.atan2(this._normPos.x - J.x, this._normPos.z - J.z)));
        c.outTime = Math.max(time, Math.min(0.8, 0.2 + 0.18 * a));
      }
      this._speedUp();
      this._showOverlay(false);
      this.hold = false;
      this.game.player.skyHold = false;
    }

    /** Gone at once (a cutscene took the camera, he got into something, a menu). */
    _stop() {
      if (this.c) this._endAt = this._clock;
      this.c = null;
      this.w = 0;
      this.hold = false;
      this.game.player.skyHold = false;
      this._showOverlay(false);
    }

    /** Gone, sound and all (main.js: back to the title, or a new or loaded game): nothing carries over. */
    stop() {
      if (this.game.player.doorBeat) this.game.player.endDoorBeat(false); // (at the door: back in his seat)
      const E = this.game.vehicles && this.game.vehicles.eject;
      if (E) E.stop(); // (an ejection's canopy and seat, flying off)
      this._stop();
      this._jolt = 0;
      this._sound(0);
    }

    /** Any key, click or button: glide back to the normal camera (still at the door: he leaps at once). */
    skip() {
      const c = this.c;
      if (!c || c.out >= 0) return;
      this._end(SKIP_TIME);
      if (c.kind.startsWith('door') && this.game.player.doorBeat) this.game.player.leapNow();
      if (c.kind.startsWith('eject')) this.game.player.ejectNow(); // (free of the seat as soon as it is clear of the jet)
    }

    /** The player skipped an opening: the next few seconds' re-openings play none (the key again and again). */
    _skipped() {
      if (this.c && this.c.kind.startsWith('open')) this._skipAt = this._clock;
    }

    _press(code) {
      const c = this.c;
      if (!c || c.out >= 0 || c.rt < 0.15) return;
      // The press only skips: Space must not open (or shut) the parachute on the way.
      const input = this.game.input;
      const acts = input.codeToActions && input.codeToActions.get(code);
      // (Not the pause key: the menu stops the film, as losing the window does, and at the door he is back in his
      // seat, not thrown out under the menu.)
      if (acts && acts.indexOf('pause') >= 0) return;
      if (acts) for (const a of acts) input.discard(a);
      this._skipped();
      this.skip();
    }

    /** A controller button newly down skips too (input.js has queued its actions: they are dropped). */
    _padCheck() {
      const pad = this.game.input.pad;
      const n = pad && pad.connected ? pad.down.size : 0;
      if (n > this._padPrev && this.c && this.c.out < 0 && this.c.rt >= 0.15 && !pad.down.has('pause')) {
        for (const a of pad.down) this.game.input.discard(a);
        this._skipped();
        this.skip();
      }
      this._padPrev = n;
    }

    // ------------------------------------------------------------ the shots
    /**
     * Jay's middle as drawn (the rig turns about it), into out. phys: where he really is (at the
     * moment he bails out, before he is drawn there: he was in his seat a moment ago).
     */
    _focus(out, phys) {
      const p = this.game.player;
      const sv = p._sky;
      if (phys) out.copy(p.pos);
      else {
        out.copy(p.renderPos);
        if (p.skyOffset) out.add(p.skyOffset);
      }
      out.y += sv && sv.active ? sv.pivotY : 1;
      return out;
    }

    /** A point in the aircraft's frame (x left, y up, z ahead) into out. */
    _airPoint(v, lx, ly, lz, out) {
      out.set(lx, ly, lz);
      if (v.renderQ) out.applyQuaternion(v.renderQ);
      else out.applyAxisAngle(UP, v.renderYaw !== undefined ? v.renderYaw : v.yaw);
      return out.add(v.renderPos);
    }

    /** A point by the door beat's doorway (the aircraft's frame), never above c.ceil (the rotor, a high wing), into out. */
    _dp(lx, ly, lz, out) {
      return this._airPoint(this.c.air, lx, Math.min(ly, this.c.ceil), lz, out);
    }

    /**
     * The orbit as he falls (shot sh, as it starts): one continuous eased turn round him, from where the camera is now
     * (the shot before it: the door's last, the launch; so no cut) round to where the normal freefall camera waits
     * behind him (_eval follows it as it moves, so landing there is nothing), about half a turn or more, in close at
     * its middle (about 3.8 m), rising to the normal camera's height. It is laid out round him, so it falls with him.
     * Either way round is tried over the whole move, against where the aircraft will be by then and where he will be
     * drawn (riding the sill, then out to where he is, falling: player.js _updateSky), close and then wider and higher
     * in the middle; the clear one nearest 200 degrees is kept (else the one least in the aircraft).
     */
    _planOrbit(sh) {
      const c = this.c;
      const v = c.air;
      const p = this.game.player;
      const o = c.orbit || (c.orbit = { a0: 0, a1: 0, a1L: NaN, capD: 0, e0: 0, e1: 0.36, r0: 3.4, r1: 4.6, dir: 1, mid: 0, emid: 0, fov0: 56, roll0: 0, look0: new THREE.Vector3() });
      o.a1L = NaN;
      // Where it starts, in the frame out of the door (O), ahead (F) and up.
      const R = this._lastRel;
      const rl = R.length();
      if (c.applied && rl > 0.5) {
        o.a0 = Math.atan2(R.x * c.Fx + R.z * c.Fz, R.x * c.Ox + R.z * c.Oz);
        o.e0 = Math.asin(clamp(R.y / rl, -0.99, 0.99)); // (as it is: over a jet in a steep bank the launch shot is high, 0.97)
        o.r0 = clamp(rl, 2, 9);
        o.fov0 = this._lastFov;
        o.roll0 = this._lastRoll;
        o.look0.copy(this._lastLook);
      } else {
        o.a0 = c.flip * 1.3;
        o.e0 = v && v.kind === 'heli' ? 0.1 : -0.2;
        o.r0 = 3.4;
        o.fov0 = 56;
        o.roll0 = 0;
        o.look0.set(0, 0, 0);
      }
      // (Its start under a rotor's disc, as the door's shot held it to its limit: where the orbit's own, rounded
      // off, limit would differ from that, the difference, taken out over its first moments: _eval.)
      o.capD = 0;
      if (v && !v.removed && c.rceil < 90) {
        const y0 = this._focus(_h).y + (c.applied && rl > 0.5 ? R.y : 0);
        const cap = v.renderPos.y + c.rceil - 0.6;
        o.capD = Math.min(y0, cap) - softMin(y0, cap);
      }
      // Where it ends: the normal camera's place, behind the view's yaw and above him (camera.js; _eval takes it as it is).
      const yaw = this.game.cameraRig ? this.game.cameraRig.yaw : p.heading;
      const bx = -Math.sin(yaw);
      const bz = -Math.cos(yaw);
      const aN = Math.atan2(bx * c.Fx + bz * c.Fz, bx * c.Ox + bz * c.Oz);
      o.e1 = 0.36;
      o.r1 = 4.6;
      const d0 = VH.math.angleDelta(o.a0, aN);
      // The turn to the end each way round: about half a turn or more (once more round if it would be less); short:
      // the way round as it is, however little, for when the long way would pass through the aircraft.
      const spanOf = (dir, short) => {
        let span = dir * d0;
        if (span < 0) span += Math.PI * 2;
        if (span < 0.9 * Math.PI && !short) span += Math.PI * 2;
        return span;
      };
      // (Its middle in close; wider and higher if the close one meets the aircraft.)
      const pinch = -Math.max(0, (o.r0 + o.r1) / 2 - 3.8);
      const E0 = o.e0;
      const E1 = o.e1;
      o.short = false;
      o.dir = Math.abs(spanOf(c.flip) - 3.5) <= Math.abs(spanOf(-c.flip) - 3.5) ? c.flip : -c.flip;
      o.a1 = o.a0 + o.dir * spanOf(o.dir);
      // (Out of a jet's seat, high over it: up over him through the middle, looking down past him at the jet going
      // away beneath and the city.)
      const up0 = c.kind.startsWith('eject') ? 0.45 : 0.1;
      o.mid = pinch;
      o.emid = up0;
      if (!v || v.removed) return;
      // (From the sill as he leaps, where he is drawn from this frame on, not last frame's drawing; out of the seat,
      // where he is.)
      const sd = p.skyDoor;
      const ride = !!(sd && sd.v === v);
      const J0 = ride ? this._airPoint(v, sd.lx, sd.ly, sd.lz, _g) : this._focus(_g);
      if (ride && p._sky) J0.y += p._sky.pivotY;
      const slow = c.lo < 1 && this._slowOk() ? c.lo : 1;
      // (A helicopter left without him does not fly on as it was: it eases off to a slow drift away from where he jumped,
      // aircraft.js _abandoned. So where it will be is that, not its speed now carried on.)
      const adrift = v.kind === 'heli' && !v.driver && v.air && v.air.resp;
      let ddx = v.pos.x - p.pos.x;
      let ddz = v.pos.z - p.pos.z;
      const dl = Math.hypot(ddx, ddz) || 1;
      ddx = (ddx / dl) * 4.5;
      ddz = (ddz / dl) * 4.5;
      const rr = adrift ? v.air.resp * 0.9 : 0;
      let best = 1e9;
      // (Close; wider and higher; or swooping low under him, beneath a hovering helicopter he has only just dropped out of.)
      for (const wide of [0, 1, 2]) for (const dir of [c.flip, -c.flip]) for (const short of [false, true]) {
        const span = spanOf(dir, short);
        if (span > 2.1 * Math.PI || (short && (span >= 0.9 * Math.PI || span < 0.55 * Math.PI))) continue;
        const mid = wide === 1 ? pinch + 1.4 : wide === 2 ? pinch + 0.6 : pinch;
        const emid = wide === 2 ? -1.05 : (wide ? 0.35 : 0) + up0;
        let bad = 0;
        for (let i = 0; i <= 24; i++) {
          const u = i / 24; // (fine enough not to step over a wing's tip as he drops back past it)
          // (Game time by then: the time scale eases down from the leap's over DOWN_TIME, as tick has it.)
          const rt = u * sh.dur;
          const from = slow < 1 ? Math.min(1, c.leapFrom) : 1;
          const q = Math.min(rt, DOWN_TIME) / DOWN_TIME;
          const t = from * rt - (from - slow) * (DOWN_TIME * (q * q * q - q * q * q * q / 2) + Math.max(0, rt - DOWN_TIME));
          const kk = ease(u);
          // (Where the aircraft will have gone, and he will be drawn, t game seconds on.)
          const airAt = (tt, out) => {
            if (!adrift) return out.set(v.vel.x * tt, v.vel.y * tt, v.vel.z * tt);
            const ek = (1 - Math.exp(-rr * tt)) / rr;
            return out.set(ddx * tt + (v.vel.x - ddx) * ek, v.vel.y * tt, ddz * tt + (v.vel.z - ddz) * ek);
          };
          airAt(t, _o);
          _h2.set(p.pos.x + p.vel.x * t, p.pos.y + 1 + p.vel.y * t - 10 * t * t, p.pos.z + p.vel.z * t);
          if (ride) {
            _h.set(J0.x + _o.x, J0.y + _o.y, J0.z + _o.z);
            _h.lerp(_h2, smoothstep(0.1, 0.42, t));
          } else _h.copy(_h2);
          const az = o.a0 + dir * span * kk;
          const el = orbitEl(E0, E1, emid, kk);
          const r = lerp(o.r0, o.r1, kk) + mid * Math.sin(Math.PI * kk);
          const ch = Math.cos(el) * r;
          _e2.set(_h.x + (c.Ox * Math.cos(az) + c.Fx * Math.sin(az)) * ch, _h.y + Math.sin(el) * r, _h.z + (c.Oz * Math.cos(az) + c.Fz * Math.sin(az)) * ch);
          _e2.y = Math.min(_e2.y, v.renderPos.y + _o.y + c.rceil - 0.6);
          // (And a little sooner and later than that: neither its way nor his is known exactly.)
          // (Its very start is where the shot before left the camera, the same whichever way: not counted. Its first
          // moments are: a big plane's wing and gear can sweep past then, and one way round may meet them. A helicopter
          // left to itself sinks as its rotor runs down: lower too.)
          if (i < 1) continue;
          if (this._inAircraftAt(_e2, v, _o.x, _o.y, _o.z)) bad += 2;
          else if (this._inAircraftAt(_e2, v, airAt(t * 0.75, _b).x, _b.y, _b.z) || this._inAircraftAt(_e2, v, airAt(t * 1.3, _b).x, _b.y, _b.z) ||
            (adrift && this._inAircraftAt(_e2, v, _o.x, _o.y - 0.5 - 4 * t * t, _o.z))) bad += 1;
          else if (this._sightBlocked(_h, _e2, v, _o, false)) bad += 1;
        }
        // (Clear first; then near 200 degrees; a short way round only when every long one meets the aircraft: a long one
        // that only might, at one moment (the timing, or the aircraft between it and him), still beats it.)
        const score = bad * 10 + Math.abs(span - 3.5) + wide * 0.5 + (short ? 12 : 0);
        if (score < best) {
          best = score;
          o.dir = dir;
          o.a1 = o.a0 + dir * span;
          o.mid = mid;
          o.emid = emid;
          o.short = short;
        }
      }
    }

    /**
     * The shot `sh` (a shot record: its id, anchor, side) at progress u (0..1 through it) into out:
     * { pos, look, fov, roll }. Jay-relative shots follow him (he falls at up to 50 m/s); the door
     * shot rides on the aircraft.
     */
    _eval(sh, u, out, J) {
      const c = this.c;
      const p = this.game.player;
      const e = ease(u);
      const m = sh.mirror * c.flip;
      // Jay's frame: F ahead (his heading as the shot began), R to his right.
      const h = sh.heading;
      const Fx = Math.sin(h);
      const Fz = Math.cos(h);
      const Rx = -Fz;
      const Rz = Fx;
      const air = c.air;
      // Out of the door (level), as it was when he jumped.
      const Ox = air ? c.Ox : Rx;
      const Oz = air ? c.Oz : Rz;
      out.roll = 0;
      switch (sh.id) {
        case 'door': {
          // From the door: on the aircraft, outside its side and ahead of the door (behind it on a slow
          // helicopter in one set, low under the door looking up in another), on him as he dives out
          // with the city far below. Under a plane's high wing, under a helicopter's rotor.
          const d = c.door || { side: 1, lx: air.hx + 0.3, ly: 1, lz: 0 };
          const heli = air.kind === 'heli';
          const back = heli && c.airSpeed < 6 && c.set === 1;
          const low = c.set === 2;
          const lz = d.lz + (back ? -2.4 : low ? 2.2 : 2.6) + e * 0.4 * (back ? -1 : 1);
          let ly = d.ly + (low ? -1.2 : heli ? 1.9 : 1.1) + e * 0.3;
          if (heli) ly = Math.min(ly, (air.air && air.air.rotorY ? air.air.rotorY : air.height) - 0.75);
          const lx = d.side * (air.hx + (low ? 1.4 : 1.1) + e * 0.5);
          this._airPoint(air, lx, ly, lz, out.pos);
          // On him, led a little out the way he goes.
          out.look.set(J.x + Ox * 0.5, J.y - 0.3 * e, J.z + Oz * 0.5);
          out.fov = 64;
          out.roll = (air.roll || 0) * 0.4 + 0.05 * m;
          break;
        }
        case 'wide': {
          // Wide, carried down with his fall, with the city beyond. A plane (F is its heading here): from
          // out on his side and a little behind, so it flies on away across the frame, never behind him.
          // A helicopter: from ahead of it or behind it, level with his side of it and below, so it hangs
          // beside him, not behind him. Set 1 nearer the plane and further along the helicopter, set 2 low
          // down looking up.
          const A = sh.anchor;
          const s1 = c.set === 1;
          const s2 = c.set === 2;
          const plane = air && air.kind === 'plane';
          const fd = plane ? (s1 ? -2.6 : s2 ? -1.2 : -1.8) : (s1 ? 7.2 : s2 ? 5.2 : 6.4) * m;
          const od = plane ? (s1 ? 5.2 : s2 ? 4.4 : 6.0) : s1 ? 0.9 : s2 ? 0.5 : 0.7;
          let ox = Fx * fd + Ox * od;
          let oz = Fz * fd + Oz * od;
          let up = s2 ? (plane ? -3.4 : -3.6) : s1 ? (plane ? -1.6 : -2) : plane ? -1.2 : -1.4;
          if (!air) {
            ox = Rx * 8 * m - Fx * 3;
            oz = Rz * 8 * m - Fz * 3;
            up = -1.5;
          }
          // Mostly carried with him, a little left behind (parallax), and a slow push in.
          const k = 0.85;
          const push = 1 - e * 0.12;
          out.pos.set(A.x + (J.x - A.x) * k + ox * push, A.y + (J.y - A.y) * k + up * push - e * 0.6, A.z + (J.z - A.z) * k + oz * push);
          if (air) {
            this._airPoint(air, 0, air.height * 0.5, 0, _b);
            // Between him and the aircraft, nearer him, so both are in the frame while it is close (but
            // never so far off him that he drops out of the frame as he falls away from it).
            const far = smoothstep(14, 50, _b.distanceTo(J));
            _b.sub(J).multiplyScalar(0.22 * (1 - far));
            const lim = 0.2 * out.pos.distanceTo(J);
            const l = _b.length();
            if (l > lim) _b.multiplyScalar(lim / l);
            out.look.copy(J).add(_b);
          } else out.look.copy(J);
          out.fov = s2 ? 58 : 54;
          out.roll = -0.04 * m;
          break;
        }
        case 'sweep': {
          // Close, round him: from in front of his face (or below him) round and up to behind him,
          // where the freefall camera takes over, as he twists and spreads into the arch.
          const s = c.set;
          const a0 = s === 1 ? 0.35 : s === 2 ? 1.4 : 0.8;
          const a1 = Math.PI - 0.45;
          const az = (a0 + (a1 - a0) * e) * m;
          const el = lerp(s === 2 ? -0.55 : s === 1 ? -0.3 : -0.12, 0.5, e);
          const r = lerp(s === 1 ? 2.3 : 2.6, 3.8, e);
          const ch = Math.cos(el);
          // (az 0 is in front of him, + round to his right)
          const dx = (Fx * Math.cos(az) + Rx * Math.sin(az)) * ch;
          const dz = (Fz * Math.cos(az) + Rz * Math.sin(az)) * ch;
          out.pos.set(J.x + dx * r, J.y + Math.sin(el) * r, J.z + dz * r);
          // At his head first, then his middle.
          _b.set(0, 0.7, 0).applyQuaternion(p.model.root.quaternion).add(J);
          out.look.lerpVectors(_b, J, e);
          out.fov = lerp(56, 64, e);
          out.roll = 0.07 * m * (1 - e);
          break;
        }
        case 'boots': {
          // Low, behind his feet, looking up past his boots at the pilot chute and the canopy bursting out.
          const side = 0.8 * m;
          const back = 1.9 + e * 0.5;
          out.pos.set(J.x - Fx * back + Rx * side, J.y - 2.0 - e * 0.5, J.z - Fz * back + Rz * side);
          out.look.set(J.x - Fx * 0.3, J.y + 1.6 + e * 2.2, J.z - Fz * 0.3);
          out.fov = 72;
          out.roll = 0.08 * m;
          break;
        }
        case 'lines': {
          // From the side, level with the lines: Jay at the bottom of the frame, the canopy filling at the top.
          const d = 10 - e * 0.8;
          out.pos.set(J.x + Rx * d * m - Fx * 1.2, J.y + 2.4 + e * 0.6, J.z + Rz * d * m - Fz * 1.2);
          out.look.set(J.x, J.y + 3.4 + e * 0.4, J.z);
          out.fov = 60;
          out.roll = -0.03 * m;
          break;
        }
        case 'handle': {
          // Close on his hand closing on the door's handle as the door starts to move: from just outside the doorway,
          // ahead of it (now and then behind it, but never where a sliding door goes), pushing in.
          const D = c.D;
          const s = c.side;
          const k = c.big;
          if (D.kind === 'canopy') this._dp(s * (1.35 - 0.15 * e), D.y0 + 0.75, D.z1 + 0.9 - 0.2 * e, out.pos);
          else if (D.kind === 'gull') {
            // (Low by the sill, out of the way of the door swinging up and out, looking up at his hand on it.)
            this._dp(D.x + s * (1.5 - 0.12 * e), D.y0 - 0.1 + 0.08 * e, D.z1 + 1.7 - 0.2 * e, out.pos);
          } else {
            const back = m < 0 && D.kind !== 'slide';
            const dz = (0.95 - 0.15 * e) * k;
            this._dp(D.x + s * (0.85 - 0.1 * e) * k, lerp(D.y0, D.y1, 0.5) + 0.12 * k, back ? D.z0 - dz : D.z1 + dz, out.pos);
          }
          // On the handle and his hand closing on it, as the door moves (steadied by the doorway's middle: the door is
          // yanked open fast now, and the view should not whip after it).
          this._airPoint(air, D.x, lerp(D.y0, D.y1, 0.5), (D.z0 + D.z1) / 2, _h);
          if (this.game.vehicles.entry.grip(air, s, out.look)) out.look.lerp(_h, 0.4);
          else out.look.copy(_h);
          out.fov = 36;
          out.roll = 0.04 * m;
          break;
        }
        case 'doorOut': {
          // The door opening, from out along the side: the panel sliding or swinging away, his arm in the gap, the
          // slipstream shaking him; drifting in. (Ahead of the door, always: the orbit as he falls carries straight on
          // from here round to behind him, about two thirds of a turn; from behind the door it would be nearly a whole one.)
          const D = c.D;
          const s = c.side;
          const k = c.big;
          const zm = (D.z0 + D.z1) / 2;
          const mid = lerp(D.y0, D.y1, 0.5);
          const dir = 1;
          // (Under a rotor's disc as far as the orbit that carries on from here keeps: no drop as it begins.)
          // (3-5 m from him as he goes: out along the side and ahead, further round the airliner.)
          this._dp(D.x + s * ((2.2 - 0.35 * e) * k + 0.55), Math.min(mid + (0.3 + 0.12 * e) * k, c.rceil - 0.6), zm + dir * ((D.z1 - D.z0) / 2 + (1.5 - 0.2 * e) * k + 0.35), out.pos);
          this._airPoint(air, D.x + s * 0.1, mid - 0.05, zm, out.look);
          // (On the doorway as the door goes, then on him, his chest, as he steps into it: on a high doorway, the
          // Warden's up on its fuselage, the doorway's middle is his knees, and his head would be off the top.)
          const pl = this.game.player;
          const db = pl.doorBeat;
          const jn = pl.model && pl.model.joints;
          const wj = db ? (db.shown ? smoothstep(0, 1, db.out) : 0) : 1; // (out, the frame he leaps: on him)
          if (wj > 0 && jn && jn.head && jn.pelvis) {
            _h.setFromMatrixPosition(jn.pelvis.matrixWorld);
            _h2.setFromMatrixPosition(jn.head.matrixWorld);
            _h.lerp(_h2, 0.45);
            out.look.lerp(_h, wj);
          }
          out.fov = 50;
          out.roll = -0.03 * dir;
          break;
        }
        case 'sill': {
          // His boots on the sill: low beside it, out past the door's front edge (or back edge: never where a sliding
          // door has gone), back along the hull at them, the drop below; drifting in.
          const D = c.D;
          const s = c.side;
          const k = c.big * (D.kind === 'canopy' ? 1.9 : 1); // (out past the Talon's flank, not under his knees)
          const zm = (D.z0 + D.z1) / 2;
          const dir = D.kind === 'slide' ? 1 : m;
          const Jt = p.model.joints;
          _h.setFromMatrixPosition(Jt.ankleL.matrixWorld);
          _h.add(_h2.setFromMatrixPosition(Jt.ankleR.matrixWorld)).multiplyScalar(0.5);
          this._dp(D.x + s * (0.8 - 0.08 * e) * k, D.y0 + (0.34 + 0.06 * e) * k, zm + dir * ((D.z1 - D.z0) / 2 + (0.8 - 0.15 * e) * k), out.pos);
          // (On his feet, steadied by the sill's middle.)
          this._airPoint(air, D.x + s * 0.12, D.y0 + 0.08, zm, _b);
          out.look.lerpVectors(_b, _h, 0.65);
          if (D.kind === 'canopy') out.look.lerp(J, 0.5); // (standing up on its spine: his legs and middle)
          out.fov = D.kind === 'canopy' ? 50 : 44;
          out.roll = 0.05 * dir;
          break;
        }
        case 'face': {
          // His face, close, as he looks down past the sill: from out in front of him and a little below, pushing in.
          _h.setFromMatrixPosition(p.model.joints.head.matrixWorld);
          _h.y += 0.06;
          const d = (c.D.kind === 'gull' ? 1.35 : 0.95) - 0.16 * e; // (a gull door over him: from under its edge)
          out.pos.set(_h.x + c.Ox * d + c.Fx * 0.5 * m, _h.y - 0.2 - 0.05 * e, _h.z + c.Oz * d + c.Fz * 0.5 * m);
          out.pos.y = Math.min(out.pos.y, air.renderPos.y + c.ceil);
          out.look.copy(_h);
          out.fov = 38;
          out.roll = 0.03 * m;
          break;
        }
        case 'over': {
          // Over his shoulder and down past the sill at the city far below: from just outside the door, above him and
          // along the side (ahead of a sliding door, which has gone back), his head and shoulder low in the frame.
          _h.setFromMatrixPosition(p.model.joints.head.matrixWorld);
          const mo = c.D.kind === 'slide' ? -1 : m;
          const b = (1.02 - 0.14 * e) * mo;
          out.pos.set(_h.x - c.Ox * 0.1 - c.Fx * b, _h.y + 0.6 + 0.06 * e, _h.z - c.Oz * 0.1 - c.Fz * b);
          out.pos.y = Math.min(out.pos.y, air.renderPos.y + c.ceil);
          out.look.set(_h.x + c.Ox * 0.75 + c.Fx * 0.35 * mo, _h.y - 0.2 - 0.25 * e, _h.z + c.Oz * 0.75 + c.Fz * 0.35 * mo);
          out.fov = 60;
          out.roll = 0.05 * m;
          break;
        }
        case 'grip': {
          // His hand on the frame's front edge, close, from out ahead of it.
          const D = c.D;
          const s = c.side;
          if (D.kind === 'canopy') this._airPoint(air, s * 0.3, D.y0 + 0.28, D.z1 - 0.1, _h);
          else this._airPoint(air, D.x + s * 0.03, Math.min(D.y1 - 0.12, D.y0 + 1.2), D.z1 - 0.05, _h);
          // (The Talon's: his hand is down on the windscreen's arch, he stands tall on the spine: from higher and further
          // out, up to his middle, or it is only his legs.)
          const can = D.kind === 'canopy';
          const k = c.big * (can ? 1.45 : 1);
          const d = (1.3 - 0.18 * e) * k;
          out.pos.set(_h.x + c.Ox * d + c.Fx * 0.75 * k, _h.y + 0.18 + 0.25 * (k - 1) + (can ? 0.5 : 0), _h.z + c.Oz * d + c.Fz * 0.75 * k);
          out.pos.y = Math.min(out.pos.y, air.renderPos.y + c.ceil);
          out.look.lerpVectors(_h, J, can ? 0.75 : 0.4);
          out.fov = can ? 50 : 46;
          out.roll = -0.04;
          break;
        }
        case 'orbit': {
          // As he falls: one eased turn round him, falling with him, from where the camera was (no cut) round to the
          // normal camera's place behind him, taken as it is this frame so the orbit lands on it (planned as it began,
          // clear of the aircraft: _planOrbit). az 0 is straight out of the door (out of the jet's side), + to the nose.
          const o = c.orbit;
          const k = e;
          // (Its end carried on from last frame's, so a view turned round past half a turn meanwhile is followed
          // round, never jumped across: a1L.)
          let a1 = o.a1L === o.a1L ? o.a1L : o.a1;
          let e1 = o.e1;
          let r1 = o.r1;
          _b.subVectors(this._normPos, J);
          const nh = Math.hypot(_b.x, _b.z);
          if (nh > 0.5) {
            a1 += VH.math.angleDelta(a1, Math.atan2(_b.x * c.Fx + _b.z * c.Fz, _b.x * c.Ox + _b.z * c.Oz));
            o.a1L = a1;
            e1 = clamp(Math.atan2(_b.y, nh), -0.4, 1.2);
            r1 = clamp(_b.length(), 2.5, 9);
          }
          const az = lerp(o.a0, a1, k);
          const el = orbitEl(o.e0, e1, o.emid, k);
          const r = lerp(o.r0, r1, k) + o.mid * Math.sin(Math.PI * k);
          const ch = Math.cos(el) * r;
          out.pos.set(J.x + (c.Ox * Math.cos(az) + c.Fx * Math.sin(az)) * ch, J.y + Math.sin(el) * r, J.z + (c.Oz * Math.cos(az) + c.Fz * Math.sin(az)) * ch);
          if (air && !air.removed) {
            // (Well under a rotor's disc, where the door's shot was too; met softly, so the camera eases onto it, no kink.)
            out.pos.y = softMin(out.pos.y, air.renderPos.y + c.rceil - 0.6) + o.capD * (1 - smoothstep(0, 0.15, k)); // (from the door shot's own limit)
          }
          // (On him, from what the shot before looked at; the lens and the tilt likewise.)
          out.look.copy(J).addScaledVector(o.look0, 1 - k);
          out.look.y -= 0.15 * Math.sin(Math.PI * k);
          out.fov = lerp(o.fov0, 58, k);
          out.roll = o.roll0 * (1 - k) + 0.07 * Math.sin(Math.PI * k) * o.dir;
          break;
        }
        case 'launch': {
          // The ejection: beside the cockpit (out on the side the orbit starts from, a little ahead of him, clear of
          // the wing) as the canopy blows, then riding up after him on the seat's rocket, a moment behind his climb
          // (_launchPos) and its aim tilting up after him (tick: _launchSprings), so he shoots up through the frame
          // and the camera rises after him, the jet flying on beneath and away.
          const az = 0.42 - 0.12 * e;
          const r = 6.3 + 0.3 * e;
          this._launchPos(J, out.pos);
          out.pos.addScaledVector(c.lS, Math.cos(az) * r).addScaledVector(c.lF, Math.sin(az) * r);
          // (On him, along lA as the spring has it: _launchSprings.)
          const A = c.lA;
          out.look.set(J.x, J.y + 0.4, J.z);
          if (c.lookY === c.lookY) out.look.addScaledVector(A, c.lookY - out.look.dot(A));
          out.fov = 58;
          out.roll = 0.03 * c.flip;
          break;
        }
        case 'high': {
          // High above and behind the canopy, looking down past its tail at him swinging under it and the city.
          const back = 5.8 + e * 0.8;
          out.pos.set(J.x - Fx * back + Rx * 1.4 * m, J.y + 9.6 + e * 1.2, J.z - Fz * back + Rz * 1.4 * m);
          out.look.set(J.x + Fx * 0.6, J.y + 0.2, J.z + Fz * 0.6);
          out.fov = 56;
          out.roll = 0.04 * m;
          break;
        }
        default:
          return false;
      }
      return true;
    }

    /**
     * How well shot `sh` (from its side) keeps clear over its whole move: 1 clear, less with a wall in the
     * camera's way, an aircraft where the camera would be (0.2), or between it and him, or right behind
     * him in the frame (0.5). Aircraft are looked at where they will be by then, beside him as he falls.
     */
    _shotScore(sh) {
      const c = this.c;
      if (CLOSE[sh.id] || sh.id === 'orbit' || sh.id === 'launch') return 1; // (on the aircraft, outside its side; the orbit and the launch: planned)
      const s = this.shot;
      const J = this._focus(_g, c.i === 0);
      const v = this._nearAir(J, null);
      const slow = c.lo < 1 && this._slowOk() ? c.lo : 1;
      let score = 1;
      for (let k = 0; k < 4; k++) {
        const u = k / 3;
        if (!this._eval(sh, u, s, J)) return 0;
        score = Math.min(score, this._sweep(J, s.pos).frac);
        if (!v) continue;
        this._relOffset(v, u * sh.dur * slow, _o);
        if (this._inAircraftAt(s.pos, v, _o.x, _o.y, _o.z)) score = Math.min(score, 0.2);
        else if (this._sightBlocked(J, s.pos, v, _o, true)) score = Math.min(score, 0.5);
      }
      return score;
    }

    /** The plane or helicopter nearest him within reach of the shots (but `skip`), or null. */
    _nearAir(j, skip) {
      const list = this.game.vehicles && this.game.vehicles.list;
      if (!list) return null;
      let best = null;
      let bd = 1e9;
      for (const v of list) {
        if (v === skip || v.removed || !(v.kind === 'plane' || v.kind === 'heli')) continue;
        const reach = Math.max(v.hz, v.air && v.air.span ? v.air.span / 2 : 0) + 14;
        const dx = v.renderPos.x - j.x;
        const dy = v.renderPos.y - j.y;
        const dz = v.renderPos.z - j.z;
        if (Math.abs(dx) > reach || Math.abs(dz) > reach || Math.abs(dy) > reach) continue;
        const d = dx * dx + dy * dy + dz * dz;
        if (d < bd) {
          bd = d;
          best = v;
        }
      }
      return best;
    }

    /**
     * Where aircraft v will be relative to him `t` game seconds on, as an offset from where it is (into
     * out): the two velocities, and his fall speeding up while he falls free (gravity 20, terminal ~53).
     */
    _relOffset(v, t, out) {
      const p = this.game.player;
      const c = p.parachute;
      const vy = p.vel.y;
      const free = c && !(c.open && c.inflate > 0.5) ? Math.max(0, 1 - (vy * vy) / 2809) : 0;
      return out.set((v.vel.x - p.vel.x) * t, (v.vel.y - vy) * t + 10 * free * t * t, (v.vel.z - p.vel.z) * t);
    }

    /** True when aircraft v (moved by o) is between the camera and him, or (behind) right behind him in the frame. */
    _sightBlocked(J, cam, v, o, behind) {
      for (let t = 0.2; t < 0.9; t += 0.2) {
        _e.lerpVectors(cam, J, t);
        if (this._inAircraftAt(_e, v, o.x, o.y, o.z)) return true;
      }
      if (!behind) return false;
      _f.subVectors(J, cam).normalize();
      for (const d of BEHIND) {
        _e.copy(J).addScaledVector(_f, d);
        if (this._inAircraftAt(_e, v, o.x, o.y, o.z)) return true;
      }
      return false;
    }

    /**
     * How far (0..1) the shot at P must swing round him, away from aircraft v (moved by o, a moment ahead),
     * to be out of it and see him past it. Sets this._away (from the aircraft to him).
     */
    _swingNeed(J, P, v, o) {
      this._airPoint(v, 0, v.height * 0.5, 0, _h).add(o);
      this._away.subVectors(J, _h);
      if (this._away.lengthSq() < 1e-6) this._away.set(0, 1, 0);
      else this._away.normalize();
      for (let i = 0; i <= 4; i++) {
        this._swingTo(J, P, i / 4, _e2);
        if (!this._inAircraftAt(_e2, v, 0, 0, 0) && !this._inAircraftAt(_e2, v, o.x, o.y, o.z) && !this._sightBlocked(J, _e2, v, o, false)) return i / 4;
      }
      return 1;
    }

    /**
     * P swung round him (J), at the same distance, f of the way to the clear side: square to the line from
     * the aircraft, on the side the shot is already on, a little away from it (into out; P may be out).
     */
    _swingTo(J, P, f, out) {
      const a = this._away;
      _f.subVectors(P, J);
      const dist = _f.length() || 1e-3;
      _f.multiplyScalar(1 / dist);
      _h2.copy(_f).addScaledVector(a, -_f.dot(a));
      if (_h2.lengthSq() < 0.04) {
        _h2.crossVectors(a, UP);
        if (_h2.lengthSq() < 0.01) _h2.set(1, 0, 0);
      }
      _h2.normalize().addScaledVector(a, 0.6).normalize();
      _f.lerp(_h2, f).normalize();
      return out.copy(J).addScaledVector(_f, dist);
    }

    /**
     * Sweep from Jay's middle to the camera through the world (walls, roofs, the ground). Returns
     * { frac (0..1 of the way clear), t (metres) }. (Aircraft: _clearOfAircraft.)
     */
    _sweep(from, to) {
      const ph = this.game.physics;
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const dz = to.z - from.z;
      const len = Math.hypot(dx, dy, dz) || 1e-3;
      let t = len;
      const hit = ph.raycast(from.x, from.y, from.z, dx / len, dy / len, dz / len, len + 0.4,
        { inflate: 0.25, flags: VH.COLLIDE.CAMERA, ground: true, ignoreInside: true });
      if (hit) t = Math.min(t, Math.max(0.6, hit.t - 0.35));
      this._sweepOut.frac = t / len;
      this._sweepOut.t = t;
      return this._sweepOut;
    }

    /**
     * How far from Jay (j) toward the camera (p), as a share of the way, the camera can be without being
     * in a plane or helicopter near him (but `skip`): 1 when p is clear, less when it is not.
     */
    _clearOfAircraft(j, p, skip) {
      const list = this.game.vehicles && this.game.vehicles.list;
      if (!list) return 1;
      let best = 1;
      for (const v of list) {
        if (v === skip || v.removed || !(v.kind === 'plane' || v.kind === 'heli')) continue;
        const reach = Math.max(v.hz, v.air && v.air.span ? v.air.span / 2 : 0) + 12;
        if (Math.abs(v.renderPos.x - j.x) > reach || Math.abs(v.renderPos.z - j.z) > reach || Math.abs(v.renderPos.y - j.y) > reach) continue;
        // (Where it is, and where it will be a moment from now, from him: the shot moves with him, and he flies on
        // with some of its speed (an airliner's, most of it).)
        this._relOffset(v, 0.4 * (this.game.timeScale || 1), _o2);
        for (let t = best; t > 0.2; t -= 0.15) {
          _d.lerpVectors(j, p, t);
          if (!this._inAircraft(_d, v, 0) && !this._inAircraftAt(_d, v, _o2.x, _o2.y, _o2.z)) break;
          best = Math.max(0.2, t - 0.15);
        }
      }
      return best;
    }

    /**
     * True when q is in (or right up against) aircraft v, `lead` seconds on along its course: its hull,
     * its rotor disc, its wings, nose and tail.
     */
    _inAircraft(q, v, lead) {
      return this._inAircraftAt(q, v, v.vel.x * lead, v.vel.y * lead, v.vel.z * lead);
    }

    /** The same with the aircraft moved by (ox, oy, oz) from where it is drawn. */
    _inAircraftAt(q, v, ox, oy, oz) {
      const yaw = v.renderYaw !== undefined ? v.renderYaw : v.yaw;
      const cs = Math.cos(yaw);
      const sn = Math.sin(yaw);
      const dx = q.x - v.renderPos.x - ox;
      const dz = q.z - v.renderPos.z - oz;
      // (Its own frame, turned with its heading only: x left, z ahead; y up from its base.)
      const lx = dx * cs - dz * sn;
      const lz = dx * sn + dz * cs;
      const ly = q.y - v.renderPos.y - oy;
      if (Math.abs(lx) < v.hx + 0.6 && Math.abs(lz) < v.hz + 0.6 && ly > -0.8 && ly < v.height + 0.5) return true;
      const A = v.air;
      if (!A) return false;
      if (A.rotorY !== undefined) {
        const rz = lz - (A.rotorZ || 0);
        const r = A.span / 2 + 0.6;
        if (Math.abs(ly - A.rotorY) < 0.8 && lx * lx + rz * rz < r * r) return true;
      }
      if (A.probes) {
        let tip = null;
        for (const pr of A.probes) {
          const ex = lx - pr[0];
          const ey = ly - pr[1];
          const ez = lz - pr[2];
          if (ex * ex + ey * ey + ez * ez < 1.8) return true;
          if (!tip || Math.abs(pr[0]) > Math.abs(tip[0])) tip = pr;
        }
        // A plane's wings: a slab out to the tips at their height.
        if (v.kind === 'plane' && tip && Math.abs(lx) < Math.abs(tip[0]) + 0.5 && Math.abs(ly - tip[1]) < 0.7 && Math.abs(lz - tip[2]) < 2.2) return true;
      }
      // A swept wing as its model lofts it (the airliner's: VH.AircraftDefs[type].wing), root to tip, and the engines
      // and gear under it by the body.
      const D = VH.AircraftDefs && VH.AircraftDefs[v.type];
      const W = D && D.wing;
      if (W && v.kind === 'plane') {
        const S = W.sections;
        const ax = Math.abs(lx);
        if (ax < S[S.length - 1].x + 0.6) {
          let i = 0;
          while (i < S.length - 2 && ax > S[i + 1].x) i++;
          const f = clamp((ax - S[i].x) / (S[i + 1].x - S[i].x), 0, 1);
          const le = lerp(S[i].z, S[i + 1].z, f);
          const ch = lerp(S[i].c, S[i + 1].c, f);
          const wy = lerp(S[i].y, S[i + 1].y, f);
          const th = (ch * lerp(S[i].t, S[i + 1].t, f)) / 2 + 0.7;
          if (lz < le + 0.6 && lz > le - ch - 0.6 && Math.abs(ly - wy) < th) return true;
        }
        const U = W.under;
        if (U && ax < U.x + 0.6 && lz > U.z0 - 0.6 && lz < U.z1 + 0.6 && ly > U.y - 0.8 && ly < S[0].y + 0.7) return true;
      }
      return false;
    }

    /**
     * camera.js, after it has placed the normal view: put the shot over it (this.w of it). The normal
     * view keeps running underneath, so the glide back lands exactly on it.
     */
    apply(cam, player, dt) {
      const c = this.c;
      this._normPos.copy(cam.position); // (the normal view, this frame)
      if (!c || this.w <= 0.0005 || c.i < 0) return false;
      const sh = c.cur;
      const s = this.shot;
      const J = this._focus(_a);
      // (A close shot on him the frame he leaps, before the orbit's cut: his rig as placed this frame, not the last.)
      if (CLOSE[sh.id] && !player.doorBeat) player.model.root.updateMatrixWorld(true);
      if (!this._eval(sh, Math.min((c.rt - sh.t0) / sh.dur, 1.15), s, J)) return false;
      if (c.doorRel && c.out >= 0) s.pos.copy(J).add(c.doorRel);
      // Gliding in from the shot before: both played on, blended.
      const gk = c.prev && c.glide > 0 ? (c.rt - sh.t0) / c.glide : 1;
      if (gk < 1) {
        const s2 = this.shot2;
        if (this._eval(c.prev, Math.min((c.rt - c.prev.t0) / c.prev.dur, 1.15), s2, J)) {
          const k = ease(gk);
          // (Round him, not straight across: from one side of him to the other a straight line would
          // pass right through him.)
          c.gSign = arc(J, s2.pos, s.pos, k, c.gSign, _d);
          s.pos.copy(_d);
          s.look.lerpVectors(s2.look, s.look, k);
          s.fov = lerp(s2.fov, s.fov, k);
          s.roll = lerp(s2.roll, s.roll, k);
        }
      }
      // An aircraft in the way (hull, rotor, wings; an abandoned one can fall right past him): the shot
      // swings round him to the side away from it, at the same distance, so it is neither inside it nor
      // looking through it. Those move, so it eases round ahead of one (looking a moment ahead) and back,
      // never jumps (but on a cut). (The door shot sits on its own aircraft.)
      const onDoor = sh.id === 'door' && gk >= 1;
      const own = (CLOSE[sh.id] || sh.id === 'launch') && gk >= 1; // (the door beat's close shots too, but they keep out of walls; the launch, beside the jet's cockpit and rising off it)
      const step = dt || 1 / 60;
      const av = this._nearAir(J, own ? c.air : null);
      let need = 0;
      if (av) need = this._swingNeed(J, s.pos, av, this._relOffset(av, 0.4 * (this.game.timeScale || 1), _o));
      // (Where that puts the camera, as an offset from the shot, and the camera eased to it: in quickly, back
      // gently, never more than about half a metre a frame, as the aircraft and its way round change.)
      if (need > 0.001) this._swingTo(J, s.pos, need, _e2);
      else _e2.copy(s.pos);
      _e2.sub(s.pos);
      if (this._cut) this._swingOff.copy(_e2);
      else {
        _e2.sub(this._swingOff);
        const want = _e2.length();
        if (want > 1e-6) this._swingOff.addScaledVector(_e2, Math.min(want * (1 - Math.exp(-(need > this._airSwing ? 10 : 3) * step)), 36 * step) / want);
      }
      this._airSwing = need;
      s.pos.add(this._swingOff);
      // Never inside a wall or the ground: pulled in toward him at once, let out gently. (And, the last
      // resort, an aircraft still there: in toward him the same way, but never into him.)
      const wall = onDoor ? 1 : this._sweep(J, s.pos).frac;
      this._pull = wall < this._pull ? wall : this._pull + (wall - this._pull) * 0.08;
      const air = this._clearOfAircraft(J, s.pos, own ? c.air : null);
      if (this._cut) {
        this._airPull = air;
        this._airPullV = 0;
      } else {
        // (On a critically damped spring, stepped exactly, quick in and gentle out: its speed builds up and dies away,
        // so the camera is drawn in toward him without a jump in its speed.)
        const W = air < this._airPull ? 16 : 4;
        const h = Math.min(step, 0.1);
        const x = Math.exp(-W * h);
        const e = this._airPull - air;
        const m = (this._airPullV + W * e) * h;
        this._airPull = clamp(air + (e + m) * x, 0.2, 1);
        this._airPullV = (this._airPullV - W * m) * x;
      }
      this._cut = false;
      let k = this._pull;
      if (this._airPull < k) k = Math.max(this._airPull, Math.min(1, 1.6 / Math.max(1e-3, s.pos.distanceTo(J))));
      if (k < 0.999) s.pos.lerpVectors(J, s.pos, k);
      const ph = this.game.physics;
      let floor = ph.groundHeight(s.pos.x, s.pos.z, s.pos.y + 1);
      const wf = this.game.layout && this.game.layout.waterfront;
      if (wf && s.pos.x > wf.seawallX) floor = Math.max(floor, wf.waterLevel);
      if (s.pos.y < floor + 1.2) s.pos.y = floor + 1.2;
      // The canopy biting: a jolt through the camera too.
      if (this._jolt > 0) {
        const j = this._jolt * this._jolt * 0.12;
        const t = c.rt;
        s.pos.x += Math.sin(t * 41.3) * j;
        s.pos.y += Math.sin(t * 37.9 + 1.2) * j * 1.4;
        s.pos.z += Math.sin(t * 33.1 + 2.5) * j;
      }
      // (Where it is, round him, for an orbit that carries straight on from it: _planOrbit.)
      this._lastRel.subVectors(s.pos, J);
      this._lastLook.subVectors(s.look, J);
      this._lastFov = s.fov;
      this._lastRoll = s.roll;
      // Aim it, then blend with the normal view (position, aim and lens together).
      const w = this.w;
      const nf = cam.fov;
      if (w < 0.999) {
        // The normal view's aim point at the shot's distance, so the blend keeps him in frame.
        _d.set(0, 0, -1).applyQuaternion(cam.quaternion);
        const dist = cam.position.distanceTo(J);
        _b.copy(cam.position).addScaledVector(_d, dist);
        s.look.lerpVectors(_b, s.look, w);
        // (Round him, as a glide between shots: a shot on his far side never passes through him.)
        c.oSign = arc(J, cam.position, s.pos, w, c.oSign, _d);
        s.pos.copy(_d);
        const wf = this._sweep(J, s.pos).frac; // (and not round through a wall: all the way back, the normal view's own)
        if (wf < 0.999) s.pos.lerpVectors(J, s.pos, lerp(1, wf, w));
      }
      // (Aimed from where it is at the blended aim point, so he stays in frame all the way round; the normal
      // view's own turn and shake come in only at the very end.)
      _m.lookAt(s.pos, s.look, UP);
      _q.setFromRotationMatrix(_m);
      if (s.roll) _q.multiply(_q2.setFromAxisAngle(_z, s.roll * w));
      if (w < 0.999) {
        _q2.copy(cam.quaternion);
        _q.slerp(_q2, (1 - w) * (1 - w) * (1 - w));
      }
      cam.position.copy(s.pos);
      cam.quaternion.copy(_q);
      this._camJ = s.pos.distanceTo(J);
      c.applied = true; // (this.shot is this cinematic's own now)
      const fov = lerp(nf, s.fov, w);
      if (Math.abs(cam.fov - fov) > 0.01) {
        cam.fov = fov;
        cam.updateProjectionMatrix();
      }
      // (The normal camera hides him when it is right up against him; the shot never is. At the door, as the beat
      // drew him: nothing through a door still shut.)
      player.model.setVisible(player.doorBeat ? player.doorBeat.shown : true);
      player.model.setHeadVisible(true);
      return true;
    }

    // ------------------------------------------------------------ bars, edges, sound
    _overlay() {
      const el = document.createElement('div');
      el.className = 'vh-skycine';
      el.innerHTML = '<div class="bar top"></div><div class="bar bottom"></div><div class="edge"></div><div class="skip"></div>';
      document.body.appendChild(el);
      this.el = el;
      this.skipEl = el.querySelector('.skip');
      this._sweepOut = { frac: 1, t: 0 };
      this._shown = false;
    }

    _showOverlay(on) {
      if (on === this._shown) return;
      this._shown = on;
      if (on) this.skipEl.textContent = this.game.input.lastDevice === 'gamepad' ? 'Press any button to skip' : 'Press any key to skip';
      this.el.classList.toggle('on', on);
      document.body.classList.toggle('skycine', on);
    }

    /** k 0..1: the sound under (a low-pass on everything) and the wind swelling (audio.js). */
    _sound(k) {
      const a = this.game.audio;
      if (!a || !a.cine) return;
      if (k < 0.002 && this._muffle < 0.002) return;
      this._muffle = k;
      a.cine(k);
    }
  }

  VH.SkyCine = SkyCine;
})();
