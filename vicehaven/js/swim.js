/*
 * swim.js — Jay in the water (VICEHAVEN 3.3, the Wild Side update).
 *
 * The player's 'swim' state. player.js hands each fixed step to step() while
 * he is in it, asks checkAir() / checkGround() whether a fall or a walk has
 * just put him in deep water, and tryDive() before a jump. The water itself
 * (where, how deep, the swell) is water.js.
 *
 *   swimming     W/A/S/D swims where the camera looks (a front crawl once he
 *                is moving, treading water when he stops), Shift a faster
 *                stroke on stamina (the bar at the bottom right); his head and
 *                shoulders ride the swell. Weapons stay holstered (combat.js)
 *   getting in   falling in from anywhere (a splash, a hard one hurts as
 *                before), walking down a beach or a slipway until he floats,
 *                or Space at the edge of a quay, a jetty or the seawall:
 *                a running dive over the railing, if the water is deep enough
 *   getting out  walking up a beach or a slipway; Space at an edge up to
 *                1.55 m above the water (a jetty, the seawall, a pontoon, over
 *                a railing if there is one); a ladder (water.js) wherever it
 *                is higher; F at a boat's side or stern climbs aboard
 *   stuck        the old "swims back to shore by himself" (main.js) is only
 *                for being stuck: nowhere to get out within reach for a long
 *                while, or wedged under something
 *
 * The pose (humanoid.js _swimPose) and the body's tilt (belly-down in the
 * crawl, upright treading, head-first in a dive) are set in visual(); the
 * splashes are the shared soft particles (fx.js), a handful a second.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp, damp, dampAngle, lerp, smoothstep } = VH.math;

  const S = {
    radius: 0.32,
    float: 1.34, //    feet this far under the surface (head and shoulders out)
    stand: 1.25, //    water shallower than this: he finds his feet
    swim: 1.95, //     m/s, the crawl
    fast: 3.35, //     m/s, the sprint stroke (on stamina)
    accel: 2.4, //     m/s² towards the stroke's speed
    decel: 1.7, //     m/s² gliding to a stop
    drain: 0.105, //   stamina a second sprinting (about 9.5 s from full)
    regen: 0.17, //    stamina a second back (half that while still swimming)
    climbMax: 1.55, // highest edge above the water he pulls himself out onto
    diveDeep: 1.8, //  water at least this deep to dive into
  };
  const UP = new THREE.Vector3(0, 1, 0);
  const AX = new THREE.Vector3(1, 0, 0);
  const _qa = new THREE.Quaternion();
  const _qb = new THREE.Quaternion();
  const _v = new THREE.Vector3();
  const NO_MOVE = { x: 0, y: 0 };

  class Swim {
    constructor(player) {
      this.p = player;
      this.phase = null; //   null | 'swim' | 'dive' | 'board'
      this.wy = -1.1; //      the surface where he is
      this.lake = null;
      this.stamina = 1;
      this.tired = false;
      this.sprint = false;
      this.stroke = 0; //     the arms' phase (rad)
      this.crawl = 0; //      0 treading .. 1 crawling (eased, for the pose)
      this.fastK = 0;
      this.exit = null; //    the way out he faces, if any (_findExit)
      this.boat = null; //    a boat he could climb aboard
      this.stuckT = 0; //     seconds with no way out anywhere near (main.js)
      this.wedgedT = 0;
      this.diveSpot = null;
      this.dv = null;
      this.bd = null;
      this._probeT = 0;
      this._splashT = 0;
      this._bobY = 0;
      this._hitT = 0; //      after a knock: nothing hurts him again for a moment (_struck)
      this._hitBy = null;
      this.pose = { w: 0, crawl: 0, stroke: 0, fast: 0, dive: 0, t: 0, kick: 0, board: 0 };
      this._anim = { speed: 0, grounded: true, vy: 0, crouch: 0, aim: 0, reload: 0, climb: -1, pose: null, sprint: false, backwards: false, land: 0, lookPitch: 0, weaponPose: null, swim: this.pose };
      this._next = { x: 0, z: 0 };
      this._out = { x: 0, z: 0, hit: false };
      this.hud = null;
      // Wading: the odd splash round his feet (player.js keeps _wade, 0..1, while he stands in water).
      VH.events.on('player:step', () => {
        const p = this.p;
        if (p._wade > 0.05 && p.state === 'ground') this._splash(p.pos.x, this.wy, p.pos.z, 0.5 + p._wade, 2);
      });
    }

    get active() {
      return this.p.state === 'swim';
    }

    // ---------------------------------------------------------- in and out
    /** Into the water where he is ('fall', 'wade', 'dive', 'boat', 'sink'). */
    enter(how) {
      const p = this.p;
      const W = VH.Water;
      const wy = W.surface(p.pos.x, p.pos.z);
      if (wy === null) return false;
      if (p.parachute && p._endSky) p._endSky();
      p.state = 'swim';
      p.grounded = false;
      p.climb = null;
      p.crouched = p.wantCrouch = false;
      p.sprinting = p.aiming = false;
      p._wade = 0;
      p._runOut = 0;
      this.phase = 'swim';
      this.wy = wy;
      this.lake = W.lakeAt(p.pos.x, p.pos.z);
      this.exit = this.boat = null;
      this.stuckT = this.wedgedT = 0;
      this._probeT = 0;
      if (how === 'fall' || how === 'dive') {
        p.vel.x *= 0.35;
        p.vel.z *= 0.35;
        p.vel.y = Math.max(-5.5, Math.min(0, p.vel.y * 0.3));
      } else if (how === 'sink' || how === 'boat') {
        p.vel.set(0, 0, 0);
        if (how === 'sink') p.pos.y = Math.min(p.pos.y, wy - 2.2);
        else p.pos.y = wy - S.float;
      } else p.vel.y = 0;
      this.crawl = how === 'dive' ? 1 : 0;
      VH.events.emit('player:swim', { on: true, how });
      return true;
    }

    /** Out of the swim state (on his feet, climbing, aboard): the bookkeeping. */
    _leave() {
      this.phase = null;
      this.exit = this.boat = null;
      this.dv = this.bd = null;
      this.pose.w = 0;
      this.stuckT = this.wedgedT = 0;
      this._hud(false);
      VH.events.emit('player:swim', { on: false });
    }

    /** Called when anything else takes him out of the water (a teleport, a respawn, a vehicle): forget the swim. */
    reset() {
      if (this.phase) this._leave();
      this.stamina = 1;
      this.tired = false;
      this.p._wade = 0;
      this._hud(false);
    }

    /** player.js, in the air after the vertical move: has he just gone into deep water? */
    checkAir(prevY) {
      const p = this.p;
      const W = VH.Water;
      const wy = W.surface(p.pos.x, p.pos.z);
      if (wy === null || p.pos.y > wy - 0.3) return false;
      const fl = W.floor(p.pos.x, p.pos.z, wy);
      if (wy - fl < S.stand + 0.1 || p.pos.y < fl - 0.05) return false; // shallow: he lands on the bottom
      if (prevY >= wy - 0.3 || p.vel.y < -1) p._splash(wy);
      return this.enter('fall');
    }

    /** player.js, on the ground after the snap: wading (slower), or deep enough to swim. */
    checkGround() {
      const p = this.p;
      const W = VH.Water;
      const wy = W.surface(p.pos.x, p.pos.z);
      if (wy === null) {
        p._wade = 0;
        return false;
      }
      this.wy = wy;
      let d = wy - p.pos.y;
      // Under a lake's surface he is standing on the meadow its bed is painted on (out of a rowing boat mid-lake,
      // off the island's hump, over a jetty's rail): the water there is its real depth (water.js floor).
      if (d > 0.05 && W.lakes.length && W.lakeAt(p.pos.x, p.pos.z)) d = Math.max(d, wy - W.floor(p.pos.x, p.pos.z, wy));
      p._wade = clamp((d - 0.2) / 0.85, 0, 1);
      if (d > S.stand + 0.1) return this.enter('wade');
      return false;
    }

    // --------------------------------------------------------------- the step
    step(dt, camYaw) {
      const p = this.p;
      const inp = p.input;
      const g = VH.game;
      this._hitT -= dt;
      if (this.phase === 'dive') return this._diveStep(dt);
      if (this.phase === 'board') return this._boardStep(dt);
      if (!this.phase) this.phase = 'swim';
      const W = VH.Water;
      const wy = W.surface(p.pos.x, p.pos.z);
      if (wy === null) {
        // Out over dry land (pushed by a boat onto a beach, or a lake's edge): on his feet, or falling.
        this._toLand();
        return;
      }
      this.wy = wy;
      this.lake = W.lakes.length ? W.lakeAt(p.pos.x, p.pos.z) : null;

      const move = p.frozen ? NO_MOVE : inp.moveVector();
      const mag = Math.min(1, Math.hypot(move.x, move.y));
      const fx = Math.sin(camYaw);
      const fz = Math.cos(camYaw);
      let wx = fx * move.y - fz * move.x;
      let wz = fz * move.y + fx * move.x;
      const wl = Math.hypot(wx, wz);
      if (wl > 1e-4) {
        wx /= wl;
        wz /= wl;
      }
      inp.discard('crouch');
      inp.discard('parachute');
      p.aiming = false;
      p.sprinting = false;
      p.crouched = p.wantCrouch = false;
      const want = mag > 0.05;
      const pad = inp.lastDevice === 'gamepad';

      // Stamina: the sprint stroke runs it down; spent, he has to get his breath back before sprinting again.
      const fast = want && inp.down('sprint') && !this.tired && this.stamina > 0.01;
      if (fast) {
        this.stamina -= S.drain * dt;
        if (this.stamina <= 0.01) { // (the same floor the stroke needs: spent is spent)
          this.stamina = 0;
          this.tired = true;
          VH.events.emit('player:swimTired', {});
        }
      } else {
        this.stamina = Math.min(1, this.stamina + S.regen * dt * (want ? 0.55 : 1));
        if (this.tired && this.stamina > 0.35) this.tired = false;
      }
      this.sprint = fast;
      const speed = (fast ? S.fast : S.swim) * (want ? (pad ? mag : 1) : 0) * (this.tired ? 0.8 : 1);
      const dX = wx * speed;
      const dZ = wz * speed;
      const vx = p.vel.x;
      const vz = p.vel.z;
      const rate = dX * dX + dZ * dZ > vx * vx + vz * vz ? S.accel * (fast ? 1.3 : 1) : S.decel;
      const ex = dX - vx;
      const ez = dZ - vz;
      const el = Math.hypot(ex, ez);
      if (el <= rate * dt || el < 1e-6) {
        p.vel.x = dX;
        p.vel.z = dZ;
      } else {
        p.vel.x += (ex / el) * rate * dt;
        p.vel.z += (ez / el) * rate * dt;
      }

      // Up and down: a spring to the float line on the swell (a dive or a sinking car comes up from below).
      const sw = W.swell(p.pos.x, p.pos.z, g ? g.time : 0, this.lake) * 0.85;
      const target = wy + sw - S.float;
      p.vel.y += ((target - p.pos.y) * 17 - p.vel.y * 6.8) * dt;
      if (p.vel.y > 4) p.vel.y = 4;
      p.pos.y += p.vel.y * dt;
      this._bobY = sw;

      // Across: the city's colliders, then cars and boats (a moving one knocks him about), then the bay's boats.
      const next = this._next;
      next.x = p.pos.x + p.vel.x * dt;
      next.z = p.pos.z + p.vel.z * dt;
      // (From just under the surface: not the meadow under Willow Lake, nor anything on the bottom.)
      const y0 = Math.max(p.pos.y + 0.35, wy - 0.15);
      const y1 = p.pos.y + 1.75;
      // (Out past the edge of the map, the sea carries him back: water.js.)
      const cur = VH.Water.current(p.pos.x, p.pos.z, this._cur || (this._cur = { x: 0, z: 0 }));
      if (cur.x || cur.z) {
        p.vel.x += cur.x * dt;
        p.vel.z += cur.z * dt;
        next.x = p.pos.x + p.vel.x * dt;
        next.z = p.pos.z + p.vel.z * dt;
      }
      const res = p.physics.resolveCircle(next, S.radius, y0, y1, 0, this._out);
      if (p.dynamicResolver) {
        const hit = p.dynamicResolver(next, S.radius, y0, y1, res);
        if (hit) this._struck(hit);
      }
      if (g && g.vehicles && g.vehicles.movers.length) this._movers(next, y0, y1, res);
      if (res.hit) {
        const vn = p.vel.x * res.x + p.vel.z * res.z;
        if (vn < 0) {
          p.vel.x -= vn * res.x;
          p.vel.z -= vn * res.z;
        }
      }
      const moved = Math.hypot(next.x - p.pos.x, next.z - p.pos.z);
      p.pos.x = next.x;
      p.pos.z = next.z;
      // Wedged inside something (under a deck, between hulls): counted for main.js's rescue.
      this.wedgedT = p.physics.overlaps(p.pos.x, p.pos.z, 0.12, wy + 0.05, wy + 0.5) ? this.wedgedT + dt : 0; // (his head, over the water)

      // The bottom: shallow enough and he stands up (a beach, a slipway); never through it.
      const fl = W.floor(p.pos.x, p.pos.z, wy);
      if (fl > wy - S.stand) {
        this._standUp(fl);
        return;
      }
      if (p.pos.y < fl) {
        p.pos.y = fl;
        if (p.vel.y < 0) p.vel.y = 0;
      }

      // He faces the way he swims; treading water, he turns slowly to where the camera looks.
      const hs = Math.hypot(p.vel.x, p.vel.z);
      if (hs > 0.25 && want) p.heading = dampAngle(p.heading, Math.atan2(p.vel.x, p.vel.z), 4.2, dt);
      else if (!want) p.heading = dampAngle(p.heading, camYaw, 1.2, dt);
      p.grounded = false;

      // The stroke: a crawl once moving, faster arms on the sprint stroke; splashes as the hands go in.
      this.crawl = damp(this.crawl, smoothstep(0.3, 1.1, hs), 3.2, dt);
      this.fastK = damp(this.fastK, fast ? 1 : 0, 4, dt);
      const prevStroke = this.stroke;
      this.stroke += dt * Math.PI * 2 * lerp(0.62, 0.55 + 0.21 * hs, this.crawl);
      if (this.crawl > 0.5 && Math.floor(prevStroke / Math.PI) !== Math.floor(this.stroke / Math.PI)) {
        const side = Math.floor(this.stroke / Math.PI) % 2 ? 1 : -1;
        const hx = p.pos.x + Math.sin(p.heading) * 0.9 + Math.cos(p.heading) * 0.25 * side;
        const hz = p.pos.z + Math.cos(p.heading) * 0.9 - Math.sin(p.heading) * 0.25 * side;
        this._splash(hx, wy + sw, hz, 0.6 + this.fastK * 0.6, 3);
        VH.events.emit('player:stroke', { fast: this.fastK > 0.5 });
      }
      this._splashT -= dt;
      if (this._splashT <= 0 && hs > 0.6) {
        // The kick behind him.
        this._splashT = 0.22 - this.fastK * 0.08;
        this._splash(p.pos.x - Math.sin(p.heading) * 0.9, wy + sw, p.pos.z - Math.cos(p.heading) * 0.9, 0.35 + this.fastK * 0.4, 2);
      }

      // Ways out (looked for ten times a second): an edge or a ladder ahead, a boat alongside.
      this._probeT -= dt;
      if (this._probeT <= 0) {
        this._probeT = 0.1;
        const dirX = want ? wx : Math.sin(p.heading);
        const dirZ = want ? wz : Math.cos(p.heading);
        this.exit = this._findExit(dirX, dirZ);
        this.boat = this._findBoat();
        // Nothing to climb out onto within reach: counted for main.js (the long way round counts too: he is swimming).
        this.stuckT = this.exit || this.boat || moved > 0.004 ? 0 : this.stuckT + 0.1;
      }
      const out = this.exit;
      if (out && !p.frozen && (inp.consume('jump') || (out.walk && want && wx * out.dx + wz * out.dz > 0.6))) {
        this._climbOut(out);
        return;
      }
      inp.discard('jump');
      p.stats.distanceSwum = (p.stats.distanceSwum || 0) + moved;
    }

    /** Hit by a car or a boat in the water: hurt and shoved, no knock-down (he is already floating). */
    _struck(hit) {
      const p = this.p;
      // Once per knock: a hull still over him on the next steps shoves him clear but does not hit him again (four hits
      // in 0.05 s killed him), and the same boat not for a good while (a driverless one sliding on over him).
      if (this._hitT > (hit.v === this._hitBy ? -1.7 : 0)) return;
      this._hitT = 0.8;
      this._hitBy = hit.v;
      p.vel.x = hit.v.vel.x * 0.6 + hit.nx * 2.5;
      p.vel.z = hit.v.vel.z * 0.6 + hit.nz * 2.5;
      p.vel.y = -2;
      const e = { v: hit.v, speed: hit.speed, damage: 6 + hit.speed * 2.6 };
      VH.events.emit('player:hitByCar', e);
      p.damage(e.damage, 'car');
      this._splash(p.pos.x, this.wy, p.pos.z, 1.4, 6);
    }

    /** The bay's moving boats (vehicles.movers) push him out of their hulls. */
    _movers(pos, y0, y1, res) {
      const r = S.radius;
      for (const m of VH.game.vehicles.movers) {
        if (Math.abs(m.x - pos.x) > m.r + 1 || Math.abs(m.z - pos.z) > m.r + 1) continue;
        for (const col of m.cols) {
          if (col.minY >= y1 || col.maxY <= y0) continue;
          const dx = pos.x - col.cx;
          const dz = pos.z - col.cz;
          const lx = dx * col.cos - dz * col.sin;
          const lz = dx * col.sin + dz * col.cos;
          const qx = clamp(lx, -col.hx, col.hx);
          const qz = clamp(lz, -col.hz, col.hz);
          let nx = lx - qx;
          let nz = lz - qz;
          let d = Math.hypot(nx, nz);
          if (d >= r) continue;
          let pen;
          if (d > 1e-6) {
            nx /= d;
            nz /= d;
            pen = r - d;
          } else {
            // Inside it: out the nearest side.
            const px = col.hx - Math.abs(lx);
            const pz = col.hz - Math.abs(lz);
            if (px < pz) {
              nx = lx >= 0 ? 1 : -1;
              nz = 0;
              pen = px + r;
            } else {
              nx = 0;
              nz = lz >= 0 ? 1 : -1;
              pen = pz + r;
            }
          }
          // Back to the world's axes (the inverse of the turn above).
          const wx = nx * col.cos + nz * col.sin;
          const wz = -nx * col.sin + nz * col.cos;
          pos.x += wx * pen;
          pos.z += wz * pen;
          res.x += wx;
          res.z += wz;
          res.hit = true;
          if (col.onSwimmer) col.onSwimmer(this.p, wx, wz);
        }
      }
    }

    /** The bottom came up under him: on his feet in the shallows. */
    _standUp(fl) {
      const p = this.p;
      this._leave();
      p.state = 'ground';
      p.grounded = true;
      p.pos.y = fl;
      p.vel.y = 0;
      p._wade = 1;
      p._fallStartY = fl;
    }

    /** No water under him any more: on his feet if the ground is close, else falling. */
    _toLand() {
      const p = this.p;
      this._leave();
      const g = p.physics.groundHeight(p.pos.x, p.pos.z, p.pos.y + 1.8);
      if (g > p.pos.y - 0.6) {
        p.pos.y = g;
        p.state = 'ground';
        p.grounded = true;
      } else {
        p.state = 'air';
        p.grounded = false;
        p._fallStartY = p.pos.y;
      }
      p.vel.y = 0;
    }

    // ------------------------------------------------------------ climbing out
    /**
     * Something to get out onto, ahead in (dx, dz): a ladder close by, or an edge 0..1.55 m above
     * the water with room to stand beyond it (over a railing: a vault). Not through walls (the
     * invisible ones along the shore are only there to keep people out of the bay, and are ignored).
     */
    _findExit(dx, dz) {
      const p = this.p;
      const ph = p.physics;
      const wy = this.wy;
      const L = VH.Water.ladderNear(p.pos.x, p.pos.z, 1.9);
      if (L) {
        const ox = Math.sin(L.yaw);
        const oz = Math.cos(L.yaw);
        // (Facing it, or near enough: a ladder is easy to find.)
        if (dx * -ox + dz * -oz > -0.2) return { ladder: L, dx: -ox, dz: -oz, top: L.top, rise: L.top - wy };
      }
      for (let d = 0.45; d <= 1.95; d += 0.2) {
        const px = p.pos.x + dx * d;
        const pz = p.pos.z + dz * d;
        const top = this._ground(px, pz, wy + S.climbMax + 0.05);
        const rise = top - wy;
        if (rise < -0.7) continue; // still water (the bottom is far below)
        if (rise > S.climbMax) return null; // a wall too high to climb (and no ladder)
        // Room to stand on it, a little further on (over a railing, beyond it).
        for (let more = 0.35; more <= 1.85; more += 0.25) {
          const lx = px + dx * more;
          const lz = pz + dz * more;
          const gl = ph.groundHeight(lx, lz, top + 0.3);
          if (Math.abs(gl - top) > 0.35) continue;
          if (!this._clear(lx, lz, 0.28, gl + 0.08, gl + 1.75)) continue;
          // What is in the way between him and there (a railing: up and over it; a wall: no).
          let obs = top;
          for (let t = 0.2; t <= d + more; t += 0.15) obs = Math.max(obs, this._ground(p.pos.x + dx * t, p.pos.z + dz * t, gl + 1.6));
          if (obs > gl + 1.3) break;
          const vault = obs > top + 0.35 ? obs : 0;
          return { dx, dz, top, rise, to: { x: lx, y: gl, z: lz }, vault, walk: rise < 0.1 && !vault };
        }
        return null;
      }
      return null;
    }

    /** The highest surface at (x, z) up to maxY; in a lake, its bed (the meadow under it is not ground). */
    _ground(x, z, maxY) {
      const g = this.p.physics.groundHeight(x, z, maxY);
      const W = VH.Water;
      if (!W.lakes.length) return g;
      const l = W.lakeAt(x, z);
      return l && g <= l.wy + 0.01 ? l.wy - l.depth : g;
    }

    /** Room for a body at (x, z) between y0 and y1, the shore's invisible walls not counting. */
    _clear(x, z, r, y0, y1) {
      let ok = true;
      const F = VH.COLLIDE;
      this.p.physics.query(x - r, z - r, x + r, z + r, (col) => {
        if (!ok || !(col.flags & F.SOLID) || col.tag === 'boundary') return;
        if (col.minY >= y1 || col.maxY <= y0) return;
        const dx = x - col.cx;
        const dz = z - col.cz;
        const lx = dx * col.cos - dz * col.sin;
        const lz = dx * col.sin + dz * col.cos;
        const qx = clamp(lx, -col.hx, col.hx);
        const qz = clamp(lz, -col.hz, col.hz);
        if ((lx - qx) * (lx - qx) + (lz - qz) * (lz - qz) < r * r) ok = false;
      });
      return ok;
    }

    _climbOut(ex) {
      const p = this.p;
      this._leave();
      p.vel.set(0, 0, 0);
      if (ex.ladder) {
        const L = ex.ladder;
        const ox = Math.sin(L.yaw);
        const oz = Math.cos(L.yaw);
        const c = {
          type: 'ladder', L, secs: 0, t: 0.2,
          from: p.pos.clone(), lx: L.x + ox * 0.42, lz: L.z + oz * 0.42,
          top: L.top, dir: { x: -ox, z: -oz },
          to: new THREE.Vector3(L.x - ox * 0.75, L.top, L.z - oz * 0.75),
          crouch: false, duration: 0.5, speedAfter: 0,
        };
        p._startClimb(c);
        this._splash(p.pos.x, this.wy, p.pos.z, 0.6, 3);
        return;
      }
      const rise = ex.top - p.pos.y;
      const c = {
        type: ex.vault ? 'vault' : 'climb',
        from: p.pos.clone(),
        top: ex.vault || ex.top,
        to: new THREE.Vector3(ex.to.x, ex.to.y, ex.to.z),
        dir: { x: ex.dx, z: ex.dz },
        crouch: false,
        duration: ex.walk ? 0.45 : ex.vault ? 0.8 + rise * 0.12 : 0.55 + rise * 0.17,
        speedAfter: ex.vault ? 1.2 : 0,
        t: 0,
      };
      p._startClimb(c);
      this._splash(p.pos.x, this.wy, p.pos.z, 0.8, 4);
      VH.events.emit('player:swimOut', { how: c.type });
    }

    /**
     * player.js's climb step for a ladder: hand over hand up its rungs (the climb pose cycling), then
     * the last pull over the top onto the deck, as an ordinary climb.
     */
    ladderStep(c, dt) {
      const p = this.p;
      c.secs += dt;
      const rate = 1.35;
      const upTo = c.top - 1.15;
      const y = c.from.y + c.secs * rate;
      p.heading = Math.atan2(c.dir.x, c.dir.z);
      if (y < upTo) {
        const k = smoothstep(0, 0.4, c.secs);
        p.pos.x = lerp(c.from.x, c.lx, k);
        p.pos.z = lerp(c.from.z, c.lz, k);
        p.pos.y = y;
        c.t = 0.18 + 0.2 * (0.5 + 0.5 * Math.sin(c.secs * 7.5)); // (reaching rung to rung)
        return;
      }
      // At the top: an ordinary climb onto the deck from here.
      c.type = 'climb';
      c.from = p.pos.clone();
      c.t = 0;
      c.duration = 0.5;
    }

    // ------------------------------------------------------------- diving in
    /**
     * Standing at the water's edge (a quay, a jetty, the seawall, a lake's rail) facing the water:
     * where a dive would go, or null. The water must be at least 0.25 m below his feet and deep
     * where he would go in; a railing in the way is cleared, a wall is not.
     */
    findDive(dx, dz) {
      const p = this.p;
      const ph = p.physics;
      const W = VH.Water;
      const feet = p.pos.y;
      for (let d = 0.45; d <= 1.85; d += 0.2) {
        const px = p.pos.x + dx * d;
        const pz = p.pos.z + dz * d;
        const wy = W.surface(px, pz);
        if (wy === null) continue;
        const g = this._ground(px, pz, feet + 0.3);
        if (g > wy - 0.6) continue; // still the quay (or a beach)
        // (The water is at his feet: walk in. Willow Lake stands a hand's breadth over the meadow: over its rail.)
        if (feet - wy < (W.lakeAt(px, pz) ? -0.45 : 0.25)) return null;
        const ex = px + dx * 1.6;
        const ez = pz + dz * 1.6;
        const wy2 = W.surface(ex, ez);
        if (wy2 === null || wy2 - W.floor(ex, ez, wy2) < S.diveDeep) return null;
        if (!this._clear(ex, ez, 0.3, wy2 - 1.6, wy2 + 2)) return null;
        // Over whatever is between him and the water (a railing, a kerb), not through a wall.
        let obs = feet;
        for (let t = 0.2; t <= d + 1.6; t += 0.2) obs = Math.max(obs, ph.groundHeight(p.pos.x + dx * t, p.pos.z + dz * t, feet + 1.8));
        if (obs > feet + 1.45) return null;
        return { x: ex, z: ez, wy: wy2, apex: Math.max(feet + 0.55, obs + 0.5), dx, dz };
      }
      return null;
    }

    /** player.js, Space on the ground: a dive if he is at the edge facing the water. */
    tryDive(dx, dz) {
      const p = this.p;
      const d = this.findDive(dx, dz);
      if (!d) return false;
      p.state = 'swim';
      p.grounded = false;
      p.climb = null;
      p.crouched = p.wantCrouch = false;
      p.vel.set(0, 0, 0);
      p.heading = Math.atan2(dx, dz);
      this.phase = 'dive';
      const drop = Math.max(0, p.pos.y - (d.wy - 0.9));
      this.dv = { from: p.pos.clone(), to: d, t: 0, dur: 0.62 + drop * 0.07, endY: d.wy - 0.9 };
      p.stats.jumps++;
      VH.events.emit('player:jump', {});
      VH.events.emit('player:dive', {});
      return true;
    }

    _diveStep(dt) {
      const p = this.p;
      const d = this.dv;
      d.t += dt;
      const k = clamp(d.t / d.dur, 0, 1);
      const a = d.from;
      const b = d.to;
      p.pos.x = lerp(a.x, b.x, k);
      p.pos.z = lerp(a.z, b.z, k);
      // A parabola through the apex (over the railing), into the water head first.
      const mid = (a.y + d.endY) / 2;
      const h = Math.max(0, d.to.apex - mid) * 1.15;
      p.pos.y = lerp(a.y, d.endY, k) + 4 * h * k * (1 - k);
      if (k >= 1) {
        const wy = d.to.wy;
        this.phase = 'swim';
        this.dv = null;
        this.wy = wy;
        p.vel.set(d.to.dx * 2.4, -3.2, d.to.dz * 2.4);
        this.crawl = 1;
        this._splash(p.pos.x, wy, p.pos.z, 1.6, 10);
        VH.events.emit('player:splash', { impact: 9 });
        VH.events.emit('player:swim', { on: true, how: 'dive' });
      }
    }

    // ------------------------------------------------------------- boats
    /** A boat alongside he could climb aboard (empty, or a police boat lying to: he throws the crew over the side), nearly still. */
    _findBoat() {
      const g = VH.game;
      const p = this.p;
      if (!g || !g.vehicles) return null;
      let best = null;
      let bd = 2.1;
      const W = g.mp && g.mp.active ? g.mp.world : null;
      for (const v of g.vehicles.list) {
        if (v.kind !== 'boat' || v.wrecked || v.noEnter || v.speed > 3.5) continue;
        // (Online, another player's boat too: with nobody at the helm F asks its owner for it, with them at the helm
        // for a lift; tryBoard.)
        if (v.puppet && !(W && W.online && W.puppetDriver)) continue;
        if (v.driver && !(v.driver === 'ai' && v.isPolice)) continue;
        if (Math.abs(v.pos.x - p.pos.x) > v.hz + 3 || Math.abs(v.pos.z - p.pos.z) > v.hz + 3) continue;
        const l = v.worldToLocal(p.pos.x, p.pos.z, this._l || (this._l = {}));
        const ox = Math.max(0, Math.abs(l.x) - v.hx);
        const oz = Math.max(0, Math.abs(l.z) - v.hz);
        const d = Math.hypot(ox, oz);
        if (d < bd) {
          bd = d;
          best = v;
        }
      }
      return best;
    }

    /** F in the water: up onto the boat alongside. True if he started to. */
    tryBoard(boat) {
      const p = this.p;
      const v = boat || this.boat || this._findBoat();
      const gm = g();
      if (!v || this.phase !== 'swim' || p.frozen) {
        if (!v && this.phase === 'swim' && gm && gm.marinas) gm.marinas.lookalike(p.pos.x, p.pos.z); // (scenery only: "not that one")
        return false;
      }
      if (v.puppet) {
        // Another player's (online): its owner hands it over, then up he goes (mp-combat.js onHandOver calls back here);
        // or, with them at the helm, they let him ride along (mp-world.js _lift).
        const W = gm.mp && gm.mp.active ? gm.mp.world : null;
        const l = v.worldToLocal(p.pos.x, p.pos.z, {});
        if (W && W._askToEnter) W._askToEnter({ v, side: l.x >= 0 ? 1 : -1 });
        return false;
      }
      const l = v.worldToLocal(p.pos.x, p.pos.z, {});
      // Over the stern (a swim platform, a jet ski's tail) if he is behind it, else over the side.
      const stern = l.z < -v.hz * 0.6;
      const side = stern ? 0 : l.x >= 0 ? 1 : -1;
      this.phase = 'board';
      this.bd = { v, t: 0, dur: 0.95, side, stern, from: p.pos.clone(), lx: stern ? 0 : side * (v.hx + 0.3), lz: stern ? -v.hz - 0.3 : clamp(l.z, -v.hz * 0.6, v.hz * 0.4) };
      p.vel.set(0, 0, 0);
      v.wake();
      VH.events.emit('player:board', { v });
      return true;
    }

    _boardStep(dt) {
      const p = this.p;
      const b = this.bd;
      const v = b.v;
      const gm = g();
      if (v.removed || v.wrecked || (v.driver && v.driver !== 'ai')) {
        this.phase = 'swim';
        this.bd = null;
        return;
      }
      if (v.driver === 'ai') {
        // (The crew hold her where she lies while he hauls himself up.)
        v.input.accel = 0;
        v.input.steer = 0;
      }
      b.t += dt;
      const k = clamp(b.t / b.dur, 0, 1);
      // Hands on the gunwale, then up and over: drawn with the climb pose (visual()).
      const w = v.localToWorld(b.lx, b.lz, this._w || (this._w = {}));
      const near = smoothstep(0, 0.3, k);
      p.pos.x = lerp(b.from.x, w.x, near);
      p.pos.z = lerp(b.from.z, w.z, near);
      const deck = v.pos.y + (v.deckY || 0.5);
      p.pos.y = lerp(b.from.y, deck, smoothstep(0.25, 0.85, k));
      p.heading = b.stern ? v.yaw : Math.atan2(-b.side * Math.cos(v.yaw), b.side * Math.sin(v.yaw));
      if (k >= 1) {
        const V = gm.vehicles;
        this._leave();
        p.state = 'ground';
        if (V.entering) return;
        // A police boat: the crew go over the side (a splash off the far rail; they swim for the shore unseen).
        const jacked = v.driver === 'ai';
        if (jacked) {
          const o = v.localToWorld(-(b.side || 1) * (v.hx + 0.8), 0, this._w2 || (this._w2 = {}));
          this._splash(o.x, v.wy, o.z, 1.6, 10);
          v.driver = null;
          v.siren = false;
          gm.hud.popText('The crew went over the side', 'good');
        }
        V.entering = { v, side: b.side || 1, t: 0, phase: 'in', jacked, fromX: p.pos.x, fromZ: p.pos.z, toX: p.pos.x, toZ: p.pos.z };
        V._finishEnter();
      }
    }

    // --------------------------------------------------------------- prompts
    /** The key hint while swimming: { text, key } or null (main.js shows it where the car prompt goes). */
    prompt() {
      if (this.phase !== 'swim') return null;
      const inp = this.p.input;
      if (this.boat) {
        const b = this.boat;
        const gm = g();
        const W = b.puppet && gm && gm.mp && gm.mp.active ? gm.mp.world : null;
        const verb = b.driver === 'ai' ? 'Take the ' : W && W.puppetDriver && W.puppetDriver(b) ? 'Ask for a lift on the ' : 'Climb aboard the ';
        return { text: verb + (b.storyName || b.name), key: inp.labelFor('vehicle') };
      }
      const e = this.exit;
      if (e && !e.walk) return { text: e.ladder ? 'Climb the ladder' : 'Climb out', key: inp.labelFor('jump') };
      return null;
    }

    /** On foot at an edge facing the water: the dive hint (main.js, a few times a second). */
    divePrompt() {
      const p = this.p;
      if (p.state !== 'ground' || p.frozen || p.inVehicle) return null;
      const W = VH.Water;
      // (Cheap test first: any water within 2.5 m ahead?)
      const fx = Math.sin(p.heading);
      const fz = Math.cos(p.heading);
      if (W.surface(p.pos.x + fx * 1.4, p.pos.z + fz * 1.4) === null && W.surface(p.pos.x + fx * 2.4, p.pos.z + fz * 2.4) === null) return null;
      return this.findDive(fx, fz) ? { text: 'Dive in', key: p.input.labelFor('jump') } : null;
    }

    // ---------------------------------------------------------------- visuals
    /** Every frame while he is in the water: the pose, the body's tilt and roll, the HUD. */
    visual(dt, rp, heading) {
      const p = this.p;
      const root = p.model.root;
      const k = this.pose;
      const time = (k.t += dt);
      k.w = 1;
      k.crawl = this.crawl;
      k.stroke = this.stroke;
      k.fast = this.fastK;
      k.board = 0;
      let pitch = lerp(0.12, 1.56, this.crawl);
      let rollZ = this.crawl * Math.sin(this.stroke) * 0.32;
      let pivot = 1.2;
      let lift = 0;
      if (this.phase === 'dive' && this.dv) {
        const t = clamp(this.dv.t / this.dv.dur, 0, 1);
        k.dive = smoothstep(0, 0.25, t);
        pitch = lerp(0.2, 2.35, smoothstep(0.1, 1, t));
        rollZ = 0;
        pivot = 1.0;
      } else k.dive = damp(k.dive, 0, 6, dt);
      if (this.phase === 'board' && this.bd) {
        // Up the side: the climb pose (reaching, then the push), upright.
        const t = clamp(this.bd.t / this.bd.dur, 0, 1);
        k.w = 1 - smoothstep(0.0, 0.25, t);
        pitch = lerp(pitch, 0, smoothstep(0, 0.3, t));
        rollZ = 0;
        this._anim.climb = t;
      } else this._anim.climb = -1;
      // A breath of bob in the tread, between the strokes.
      if (this.phase === 'swim') lift = Math.sin(time * 2.4) * 0.03 * (1 - this.crawl);
      this._anim.swim = k;
      p.model.animate(dt, this._anim);
      _qa.setFromAxisAngle(UP, heading);
      _qb.setFromAxisAngle(AX, pitch);
      _qa.multiply(_qb);
      _qb.setFromAxisAngle(_v.set(0, 0, 1), rollZ);
      _qa.multiply(_qb);
      root.quaternion.copy(_qa);
      _v.set(0, pivot, 0).applyQuaternion(_qa);
      root.position.set(rp.x - _v.x, rp.y + pivot - _v.y + lift, rp.z - _v.z);
      // In the crawl the body lies along the surface ahead of the feet: shift it back so he is centred where he is.
      if (this.phase === 'swim') {
        const back = this.crawl * 0.45;
        root.position.x -= Math.sin(heading) * back;
        root.position.z -= Math.cos(heading) * back;
        root.position.y -= this.crawl * 0.02;
      }
      this._hud(this.phase === 'swim');
    }

    /** The stamina bar: shown while it is being used or getting back to full. */
    _hud(on) {
      const g = VH.game;
      if (!g || !g.hud || !g.hud.root) return;
      // While he swims the district banner moves up off the stamina bar (water.css).
      if (this._rootSwim !== on) {
        this._rootSwim = on;
        g.hud.root.classList.toggle('swimming', on);
      }
      const show = on && (this.stamina < 0.995 || this.sprint);
      if (!this.hud) {
        if (!show) return;
        const el = document.createElement('div');
        el.className = 'hud-swim';
        el.innerHTML = '<div class="sw-label">Stamina</div><div class="sw-bar"><i></i></div>';
        g.hud.root.appendChild(el);
        this.hud = { el, fill: el.querySelector('i'), on: false, w: -1, tired: null };
      }
      const h = this.hud;
      if (h.on !== show) {
        h.on = show;
        h.el.classList.toggle('visible', show);
      }
      if (!show) return;
      const w = Math.round(this.stamina * 100);
      if (w !== h.w) {
        h.w = w;
        h.fill.style.width = w + '%';
      }
      if (h.tired !== this.tired) {
        h.tired = this.tired;
        h.el.classList.toggle('tired', this.tired);
      }
    }

    /** A few drops and a little spray on the water (the shared soft particles). */
    _splash(x, y, z, k, n) {
      const fx = VH.game && VH.game.fx;
      if (!fx || !fx.soft) return;
      for (let i = 0; i < n; i++) {
        fx.soft.emit({
          x: x + (Math.random() - 0.5) * 0.4, y: y + 0.05, z: z + (Math.random() - 0.5) * 0.4,
          vx: (Math.random() - 0.5) * 1.4 * k, vy: (1.6 + Math.random() * 1.8) * k, vz: (Math.random() - 0.5) * 1.4 * k,
          life: 0.45 + Math.random() * 0.3, size: 0.1 * k, size1: 0.32 * k, r: 0.88, g: 0.94, b: 1.0, a: 0.32, drag: 0.6, grav: 9.8,
        });
      }
    }
  }

  function g() {
    return VH.game;
  }

  // Another player swimming (Multiplayer: mp-puppets.js, P[8] flag 32768): the same stroke and tilt from their speed.
  Swim.remoteState = () => ({ w: 1, crawl: 0, stroke: 0, fast: 0, dive: 0, t: 0, kick: 0, board: 0 });
  Swim.remotePose = (k, anim, hs, dt) => {
    k.t += dt;
    k.crawl = damp(k.crawl, smoothstep(0.3, 1.1, hs), 3.2, dt);
    k.fast = damp(k.fast, hs > 2.6 ? 1 : 0, 4, dt);
    k.stroke += dt * Math.PI * 2 * lerp(0.62, 0.55 + 0.21 * hs, k.crawl);
    anim.swim = k;
  };
  Swim.remoteRoot = (k, root, pos, heading) => {
    _qa.setFromAxisAngle(UP, heading);
    _qb.setFromAxisAngle(AX, lerp(0.12, 1.56, k.crawl));
    _qa.multiply(_qb);
    _qb.setFromAxisAngle(_v.set(0, 0, 1), k.crawl * Math.sin(k.stroke) * 0.32);
    _qa.multiply(_qb);
    root.quaternion.copy(_qa);
    _v.set(0, 1.2, 0).applyQuaternion(_qa);
    root.position.set(pos.x - _v.x - Math.sin(heading) * k.crawl * 0.45, pos.y + 1.2 - _v.y - k.crawl * 0.02, pos.z - _v.z - Math.cos(heading) * k.crawl * 0.45);
  };

  Swim.S = S;
  VH.Swim = Swim;
})();
