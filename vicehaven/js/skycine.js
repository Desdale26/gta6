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
  // Behind him in the frame (m past him, away from the camera): an aircraft there hides him in its shape.
  const BEHIND = [1.5, 3, 5, 8, 12];

  /**
   * Into out: k of the way from A to B round J (a glide between two shots, or back to the normal view):
   * the bearing, the height angle and the distance eased together, so a glide from one side of him to
   * the other swings round him instead of passing through him. The bearing turns the way it began
   * (sign, kept by the caller through the glide), so it never flips to the other way round mid-glide.
   * Returns the sign it turned.
   */
  function arc(J, A, B, k, sign, out) {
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
    if (sign && d * sign < 0 && Math.abs(d) > 1.2) d += sign * Math.PI * 2;
    const yaw = ya + d * k;
    const el = lerp(Math.atan2(ay, ha), Math.atan2(by, hb), k);
    const r = lerp(Math.hypot(ha, ay), Math.hypot(hb, by), k);
    out.set(J.x + Math.sin(yaw) * Math.cos(el) * r, J.y + Math.sin(el) * r, J.z + Math.cos(yaw) * Math.cos(el) * r);
    return sign || (d < 0 ? -1 : 1);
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
      this.shot = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 60, roll: 0 };
      this.shot2 = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 60, roll: 0 }; // (a glide's other end)
      this._pull = 1; //      the shot's arm, cut short of a wall (eases back out)
      this._airPull = 1; //   and kept out of aircraft (eased both ways): the last resort
      this._airSwing = 0; //  how far round him the shot must swing away from an aircraft
      this._away = new THREE.Vector3(0, 1, 0); // (from that aircraft to him)
      this._cut = false; //   a cut: the next apply takes those at once
      this._camJ = 0; //      the camera's distance from him last frame
      this._swingOff = new THREE.Vector3(); // (the camera's offset from the shot for that, eased)
      this._normPos = new THREE.Vector3(); // where the normal view is (apply)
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

    _onSkydive(e) {
      const p = this.game.player;
      // The aircraft he came out of: the one he was in, still close by.
      const v = this.lastAir;
      const air = e.bail && v && !v.removed && Math.hypot(v.pos.x - p.pos.x, v.pos.y - p.pos.y, v.pos.z - p.pos.z) < 30 ? v : null;
      if (air) this._door(air);
      if (!air) return;
      const mode = this._mode();
      if (mode === 'off' || this._blocked()) return;
      const agl = p.skyAgl;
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

    /** kind: 'jump' | 'jumpShort' | 'open' | 'openShort' | 'openAgain'. */
    _start(kind, o) {
      const slow = this._slowOk();
      let plan;
      if (kind === 'openAgain') {
        // (alternating the boots and the high shot)
        this._againN = (this._againN || 0) + 1;
        const id = this._againN % 2 ? 'high' : 'boots';
        plan = slow ? { lo: 0.55, shots: [[id, 1.35]] } : { lo: 1, shots: [[id, 1.0]] };
      } else plan = PLANS[kind][slow ? 'slow' : 'fast'];
      const g = this.game;
      const p = g.player;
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
        set: kind === 'jump' ? this.set++ % 3 : 0,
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
      };
      // A new cinematic over the end of the last: carry on from its time scale.
      c.scale0 = Math.min(1, g.timeScale || 1);
      this.c = c;
      this.w = 1; // a cut on the beat (the jump, the press)
      this._pull = 1;
      this._airPull = 1;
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
      // Over at once: a cutscene, a vehicle, a menu, the skydive gone. Near the ground or knocked: back now.
      if (document.body.classList.contains('cutscene') || p.inVehicle || !(g.state === 'playing' || g.state === 'dialog')) {
        this._stop();
        return 1;
      }
      if (c.out < 0 && (!p.parachute || p.state !== 'air' || p.skyAgl < 22)) this._end(0.25);
      if (c.out < 0 && c.kind.startsWith('open') && p.parachute && !p.parachute.open) this._end(SKIP_TIME);
      // The next shot: on time, or (the side shot of the opening) just after the canopy bites.
      if (c.out < 0) {
        const sh = c.cur;
        let due = c.rt >= sh.t0 + sh.dur;
        // (The door shot rides on the aircraft: once he has dropped well away from it, on to the next.)
        if (sh.id === 'door' && c.rt > sh.t0 + 0.35 && this._camJ > 9.5) due = true;
        if (sh.beat === 'snatch') due = c.snatchAt >= 0 ? c.rt >= c.snatchAt + 0.32 && c.rt >= sh.t0 + 0.35 : c.rt >= sh.t0 + sh.dur + 0.8;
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
      // Time: eased down at the start, eased back up near the end of the last shot (or at a skip).
      let s = 1;
      if (c.lo < 1 && !online) {
        const sh = c.cur;
        if (c.upAt < 0 && c.out < 0 && c.i === c.shots.length - 1 && !sh.beat && c.rt > sh.t0 + sh.dur - 0.45) this._speedUp();
        s = c.upAt >= 0 ? lerp(c.upFrom, 1, smoothstep(c.upAt, c.upAt + UP_TIME, c.rt)) : lerp(c.scale0, c.lo, smoothstep(0, 0.32, c.rt));
      }
      c.scale = s;
      // (Lighter for the opening, so its crack and thump still come through.)
      this._sound(this.w * (c.lo < 1 ? 1 : 0.6) * (c.kind.startsWith('open') ? 0.6 : 1));
      return s;
    }

    _speedUp() {
      const c = this.c;
      if (!c || c.upAt >= 0) return;
      c.upAt = c.rt;
      c.upFrom = c.scale !== undefined ? c.scale : c.scale0;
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
      c.gSign = 0;
      if (!c.glide) c.prev = null;
      sh.id = plan[0];
      sh.dur = plan[1];
      sh.beat = plan[2] || null;
      sh.t0 = c.rt;
      this._pull = 1;
      const p = this.game.player;
      // Anchors: where Jay (and the aircraft) were as the shot began; the side it is taken from.
      this._focus(sh.anchor, c.i === 0);
      if (c.air) this._airPoint(c.air, 0, c.air.height * 0.5, 0, c.anchorAir);
      if (c.i === 0 && c.air) {
        // Out of the door: from the aircraft's middle toward where he left it, level.
        const l = Math.hypot(sh.anchor.x - c.anchorAir.x, sh.anchor.z - c.anchorAir.z) || 1;
        c.Ox = (sh.anchor.x - c.anchorAir.x) / l;
        c.Oz = (sh.anchor.z - c.anchorAir.z) / l;
      }
      // (The wide shot is laid out along the aircraft's own line, whichever way he faces.)
      sh.heading = sh.id === 'wide' && c.air ? (c.air.renderYaw !== undefined ? c.air.renderYaw : c.air.yaw) : p.heading;
      sh.mirror = 1;
      // The side it is taken from: the one that keeps walls and aircraft out of the camera's way, and
      // aircraft from between it and him or right behind him, over the whole move (this side if both do).
      const s1 = this._shotScore(sh);
      if (s1 < 0.99) {
        sh.mirror = -1;
        if (this._shotScore(sh) <= s1) sh.mirror = 1;
      }
      if (!c.glide) this._cut = true;
    }

    /** The glide back to the normal camera (and normal speed) begins. */
    _end(time) {
      const c = this.c;
      if (!c || c.out >= 0) return;
      c.out = 0;
      c.outTime = time;
      c.oSign = 0;
      // (Off the door shot: the camera lets go of the aircraft, which flies on, and glides back from
      // where it is, relative to him.)
      const J = this._focus(_g);
      c.doorRel = c.applied && c.cur && c.cur.id === 'door' ? new THREE.Vector3().subVectors(this.shot.pos, J) : null;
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
      this._stop();
      this._jolt = 0;
      this._sound(0);
    }

    /** Any key, click or button: glide back to the normal camera. */
    skip() {
      if (this.c && this.c.out < 0) this._end(SKIP_TIME);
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
      if (acts) for (const a of acts) if (a !== 'pause') input.discard(a);
      this._skipped();
      this.skip();
    }

    /** A controller button newly down skips too (input.js has queued its actions: they are dropped). */
    _padCheck() {
      const pad = this.game.input.pad;
      const n = pad && pad.connected ? pad.down.size : 0;
      if (n > this._padPrev && this.c && this.c.out < 0 && this.c.rt >= 0.15) {
        for (const a of pad.down) if (a !== 'pause') this.game.input.discard(a);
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
      if (sh.id === 'door') return 1; // (on the aircraft, outside its side)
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
        // (Where it is, and where it will be a moment from now.)
        const lead = 0.4 * (this.game.timeScale || 1);
        for (let t = best; t > 0.2; t -= 0.15) {
          _d.lerpVectors(j, p, t);
          if (!this._inAircraft(_d, v, 0) && !this._inAircraft(_d, v, lead)) break;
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
      const step = dt || 1 / 60;
      const av = this._nearAir(J, onDoor ? c.air : null);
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
      const air = this._clearOfAircraft(J, s.pos, onDoor ? c.air : null);
      this._airPull = this._cut ? air : this._airPull + (air - this._airPull) * (1 - Math.exp(-(air < this._airPull ? 10 : 3) * step));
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
      // (The normal camera hides him when it is right up against him; the shot never is.)
      player.model.setVisible(true);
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
