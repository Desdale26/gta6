/*
 * traffic.js — AI drivers and the traffic that fills the streets.
 *
 * LaneDriver is the brain every AI car shares. It follows a queue of road
 * pieces (roadnet.js) by pure pursuit, picks a turn at each junction, keeps
 * its distance with the Intelligent Driver Model, stops at red lights, and
 * reacts when it gets hit. Police and racers use the same driver with a
 * destination, which makes it pick the turn that heads toward a target
 * instead of a random one.
 *
 * TrafficSystem keeps a density of cars around Jay: it spawns them on lanes
 * out of view, 70–200 m away, and removes them when they are far off and
 * unseen.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp, lerp, smoothstep } = VH.math;
  const RoadNet = () => VH.RoadNet;

  const TRAFFIC_TYPES = [
    ['halcyon', 28], ['pipit', 16], ['cab', 10], ['mesa', 9], ['porter', 8], ['tern', 9], ['ironclad', 5],
    ['vireo', 3], ['sovereign', 3], ['hauler', 5], ['beater', 4], ['drifter', 2], ['lowrider', 2], ['zephyr', 1],
  ];

  class LaneDriver {
    constructor(sys, opts) {
      opts = opts || {};
      this.sys = sys;
      this.net = sys.net;
      this.pieces = [];
      this.t = 0;
      this.speedMul = opts.speedMul || 0.82 + Math.random() * 0.26;
      this.gap = opts.gap || 1.6 + Math.random() * 0.8; // time headway (s)
      this.obeySignals = opts.obeySignals !== false;
      this.destination = null; // { x, z } → turns head toward it
      this.uturns = !!opts.uturns; // may turn round in a junction to reach it
      this.state = 'drive'; // drive | shaken | stuck
      this._stateT = 0;
      this._sense = 0;
      this._blockedBy = null;
      this._gapAhead = Infinity;
      this._speedAhead = 0;
      this._stuckT = 0;
      this._jamT = 0;
      this._jamLimit = 0;
      this._honkT = 0;
      this._reverseT = 0;
      this.maxSpeed = opts.maxSpeed || null;
      this.aggressive = !!opts.aggressive;
      this.ignoreRed = !!opts.ignoreRed;
      // A plough (the van Jay tails, a car fleeing him) never queues: it runs
      // the lights, swerves round anything stopped and shoves through the rest.
      this.plow = !!opts.plow;
      if (this.plow) this.ignoreRed = true;
      this._personGap = Infinity;
      this._bodyAhead = null; // someone lying in the lane ahead (knocked down, or worse)
      this._hardAhead = false;
    }

    /** Start on a lane position { road, dir, lane, along }. */
    initAt(lp) {
      this.pieces.length = 0;
      const j = this.net.nextJunction(lp.road, lp.dir, lp.along);
      const end = j ? RoadNet().edges(lp.road, lp.dir, j).enter : lp.dir > 0 ? lp.road.to : lp.road.from;
      const piece = this.net.linePiece(lp.road, lp.dir, lp.lane, lp.along, end);
      piece.endJunction = j;
      this.pieces.push(piece);
      this.t = 0;
      this._fill();
    }

    /** Throw away the turns queued ahead and choose them again (the destination moved). */
    replan() {
      // Keep everything up to the end of the next straight run (a turn or U-turn under way finishes first).
      const i = this.pieces.findIndex((q) => q.type === 'line');
      if (i < 0 || i + 1 >= this.pieces.length) return;
      this.pieces.length = i + 1;
      this._fill();
    }

    /** Re-acquire the nearest lane (after being knocked off the road); reach: how far to look. */
    reacquire(v, reach) {
      const lp = this.net.nearestLane(v.pos.x, v.pos.z, v.yaw, reach);
      if (!lp) return false;
      // Start a little ahead so the target isn't behind us.
      lp.along = clamp(lp.along + lp.dir * 4, lp.road.from, lp.road.to);
      this.initAt(lp);
      return true;
    }

    _chooseExit(road, dir, j) {
      const exits = this.net.exits(road, dir, j);
      if (!exits.length) return null;
      if (this.destination) {
        // Head for the target: the exit whose far side is closest to it.
        let best = exits[0];
        let bestD = Infinity;
        for (const e of exits) {
          const p = this.net.lanePoint(e.road, e.dir, 0, RoadNet().edges(e.road, e.dir, j).exit + e.dir * 60);
          const d = Math.hypot(p.x - this.destination.x, p.z - this.destination.z) + (e.turn === 'straight' ? 0 : 6);
          if (d < bestD) {
            bestD = d;
            best = e;
          }
        }
        // Drivers with somewhere to be (the police) turn round in the junction when that's much shorter.
        if (this.uturns) {
          const enter = RoadNet().edges(road, dir, j).enter;
          const back = this.net.lanePoint(road, -dir, 0, enter - dir * 60);
          if (Math.hypot(back.x - this.destination.x, back.z - this.destination.z) + 12 < bestD) return { uturn: true, at: enter };
        }
        return best;
      }
      const w = { straight: 0.58, right: 0.24, left: 0.18 };
      let total = 0;
      for (const e of exits) total += w[e.turn];
      let r = Math.random() * total;
      for (const e of exits) {
        r -= w[e.turn];
        if (r <= 0) return e;
      }
      return exits[0];
    }

    /** Keep a few pieces of road queued ahead. */
    _fill() {
      let guard = 0;
      while (this.pieces.length < 4 && guard++ < 8) {
        const last = this.pieces[this.pieces.length - 1];
        if (last.type === 'line' && !last.junction) {
          const j = last.endJunction;
          if (!j) {
            // The end of a road out of town: turn round, or wait to (see update).
            const end = last.dir > 0 ? last.road.endTo : last.road.endFrom;
            if (end === 'uturn') {
              this._uturn(last);
              continue;
            }
            if (end === 'flip') last.flipEnd = true;
            return;
          }
          const exit = this._chooseExit(last.road, last.dir, j);
          if (!exit) return;
          if (exit.uturn) {
            this._uturn(last, exit.at);
            continue;
          }
          const turn = this.net.turnPiece(last.road, last.dir, last.lane, j, exit);
          turn.signal = j.signal ? RoadNet().signalGroup(last.road) : null;
          this.pieces.push(turn);
        } else {
          // After a junction: the straight run to the next one.
          const road = last.road;
          const dir = last.dir;
          const lane = clamp(last.nextLane !== undefined ? last.nextLane : last.lane, 0, road.lanesPerDirection - 1);
          const start = RoadNet().edges(road, dir, last.junction).exit;
          const j = this.net.nextJunction(road, dir, start + dir * 0.5);
          const end = j ? RoadNet().edges(road, dir, j).enter : dir > 0 ? road.to : road.from;
          const piece = this.net.linePiece(road, dir, lane, start, end);
          piece.endJunction = j;
          this.pieces.push(piece);
        }
      }
    }

    /**
     * A U-turn at an open road end: two quarter curves out past the end and
     * back into the inner lane the other way, then the run back to the next
     * junction.
     */
    _uturn(last, at) {
      const road = last.road;
      const dir = last.dir;
      const back = -dir;
      const aE = at !== undefined ? at : dir > 0 ? road.to : road.from; // the road's end, or a junction's edge
      const T = this.net.lanePoint(road, back, 0, aE);
      const fx = road.axis === 'z' ? 0 : dir;
      const fz = road.axis === 'z' ? dir : 0;
      const r = Math.max(3.5, Math.hypot(T.x - last.x1, T.z - last.z1) / 2);
      const mx = (last.x1 + T.x) / 2 + fx * r;
      const mz = (last.z1 + T.z) / 2 + fz * r;
      const curve = (x0, z0, cx, cz, x1, z1) => {
        const c = { type: 'curve', road, dir: back, lane: 0, fromRoad: road, x0, z0, cx, cz, x1, z1, junction: null, turn: 'uturn', nextLane: 0, limit: 4.2, uturn: true };
        c.length = RoadNet().curveLength(c);
        return c;
      };
      this.pieces.push(curve(last.x1, last.z1, last.x1 + fx * r, last.z1 + fz * r, mx, mz));
      this.pieces.push(curve(mx, mz, T.x + fx * r, T.z + fz * r, T.x, T.z));
      const j = this.net.nextJunction(road, back, aE + back * 0.5);
      const end = j ? RoadNet().edges(road, back, j).enter : back > 0 ? road.to : road.from;
      const run = this.net.linePiece(road, back, 0, aE, end);
      run.endJunction = j;
      this.pieces.push(run);
    }

    /** Turn round at a closed road end, out of sight: back into the other carriageway. */
    _flip(v, p) {
      const road = p.road;
      const dir = -p.dir;
      const along = p.dir > 0 ? road.to - 8 : road.from + 8;
      const q = this.net.lanePoint(road, dir, 0, along);
      v.place(q.x, q.z, q.heading);
      v.setSpeed(2);
      this.atEnd = false;
      this.initAt({ road, dir, lane: 0, along });
    }

    /** Point `dist` metres ahead of the current progress along the queue. */
    _ahead(dist, out) {
      let i = 0;
      let t = this.t;
      let remaining = dist;
      while (i < this.pieces.length) {
        const p = this.pieces[i];
        const left = (1 - t) * p.length;
        if (remaining <= left || i === this.pieces.length - 1) {
          const tt = p.length > 0 ? Math.min(1, t + remaining / p.length) : 1;
          return RoadNet().pointOn(p, tt, out);
        }
        remaining -= left;
        i++;
        t = 0;
      }
      return RoadNet().pointOn(this.pieces[this.pieces.length - 1], 1, out);
    }

    onBump(v, other, speed) {
      if (speed < 2.5) return;
      this.state = 'shaken';
      this._stateT = 1.2 + Math.random() * 1.5;
      if (other && other.driver === 'player' && Math.random() < 0.7) this._honkT = 0.5 + Math.random() * 0.6;
    }

    onJacked() {
      return null;
    }

    update(v, dt) {
      if (!this.pieces.length) {
        if (!this.reacquire(v, 80)) {
          // Nowhere near a road at all: sit still rather than reverse forever.
          v.input.accel = 0;
          v.input.steer = 0;
          v.input.handbrake = 1;
          return;
        }
      }
      // Progress along the current piece.
      let p = this.pieces[0];
      this.t = RoadNet().project(p, v.pos.x, v.pos.z, this.t);
      while (this.t > 0.985 && this.pieces.length > 1) {
        this.pieces.shift();
        p = this.pieces[0];
        this.t = RoadNet().project(p, v.pos.x, v.pos.z, 0);
      }
      this._fill();
      if (this.t > 0.985 && this.pieces.length === 1) {
        // Barriers ahead: turn round once nobody's watching.
        if (this.pieces[0].flipEnd && this.sys.game && !this.sys.game.isVisible(v.pos.x, 1, v.pos.z, 5)) {
          this._flip(v, this.pieces[0]);
          return;
        }
        // The end of the line (a road out of town): stop.
        v.input.accel = v.speed > 0.5 ? -1 : 0;
        v.input.steer = 0;
        this.atEnd = true;
        return;
      }

      // Off the path (knocked sideways, or bumped onto the pavement)?
      const here = RoadNet().pointOn(p, this.t, this._tmp || (this._tmp = {}));
      const off = Math.hypot(here.x - v.pos.x, here.z - v.pos.z);
      if (off > 9) {
        this._rejoin(v, dt);
        return;
      }
      this._rejoinT = 0;

      // Steering: pure pursuit on a point ahead.
      const speed = Math.max(0, v.vF);
      const look = 3.2 + speed * 0.5;
      const target = this._ahead(look, this._tmp2 || (this._tmp2 = {}));
      const by = this._bypassStep(v, dt);
      this._byOff = by;
      if (by) {
        // Round a stopped car: aim a lane-width to the side of the path.
        target.x += Math.cos(target.heading) * by;
        target.z -= Math.sin(target.heading) * by;
      }
      const l = v.worldToLocal(target.x, target.z, this._tmp3 || (this._tmp3 = {}));
      const d2 = l.x * l.x + l.z * l.z;
      const curvature = d2 > 0.01 ? (2 * l.x) / d2 : 0;
      const angle = Math.atan(v.wheelbase * curvature);
      const lock = lerp(0.62, 0.15, smoothstep(4, 46, Math.abs(v.vF))) * v.tune.steer;
      let steer = clamp(angle / Math.max(0.05, lock), -1, 1);

      // Speed: the limit, slowing for bends and red lights, and IDM behind whatever is ahead.
      let desired = p.limit * this.speedMul;
      if (this.maxSpeed) desired = Math.min(desired, this.maxSpeed);
      if (this._bypass) desired = Math.min(desired, 7);
      const next = this.pieces[1];
      const distToEnd = (1 - this.t) * p.length;
      if (next && next.type === 'curve') {
        // Brake ahead of a turn.
        const vTurn = next.limit;
        const brakeDist = Math.max(0, (speed * speed - vTurn * vTurn) / (2 * 4.5));
        if (distToEnd < brakeDist + 6) desired = Math.min(desired, lerp(vTurn, desired, clamp((distToEnd - 6) / (brakeDist + 1), 0, 1)));
      }
      let stopDist = Infinity;
      if (this.obeySignals && !this.ignoreRed && next && next.signal && p.type === 'line') {
        const state = this.sys.world.signalState[next.signal];
        const toLine = distToEnd - RoadNet().STOP_BACK - v.hz;
        if (state !== 'green' && toLine > -0.5) {
          const canStop = toLine > (speed * speed) / (2 * 6.5);
          if (state === 'red' || canStop) stopDist = Math.max(0.01, toLine);
        }
      }

      // Sense what's ahead (4 times a second; staggered).
      this._sense -= dt;
      if (this._sense <= 0) {
        this._sense = 0.12 + Math.random() * 0.06;
        this._senseAhead(v, speed);
      }
      let gap = Math.min(this._gapAhead, stopDist);
      const vLead = this._gapAhead <= stopDist ? this._speedAhead : 0;
      if (this.plow && !this._hardAhead) {
        // Barge on at a shoving pace into the cars ahead instead of waiting
        // behind them. (Jay's car and people still stop it: _hardAhead.)
        if (this._gapAhead < 14) desired = Math.min(desired, 9);
        gap = Math.min(stopDist, this._personGap);
      }

      // Intelligent Driver Model.
      const a = 2.2 * (this.aggressive ? 1.6 : 1);
      const b = 3.2;
      const s0 = 2.2;
      const T = this.aggressive ? 0.9 : this.gap;
      const dv = speed - vLead;
      const sStar = s0 + Math.max(0, speed * T + (speed * dv) / (2 * Math.sqrt(a * b)));
      let acc = a * (1 - Math.pow(speed / Math.max(1, desired), 4));
      if (gap < 60) acc -= a * Math.pow(sStar / Math.max(0.3, gap), 2);
      if (this.state === 'shaken') {
        this._stateT -= dt;
        acc = Math.min(acc, -3);
        if (this._stateT <= 0) this.state = 'drive';
      }

      // Gridlock: stopped nose to nose with a car that is (perhaps round a ring of them) waiting
      // on us: two turning across each other in a junction. After a few seconds one of them
      // backs off (sooner the one with room behind it) and the other goes on past.
      if (speed < 0.6 && this._gapAhead < 4 && this._gapAhead <= stopDist && this._ringWith(v)) {
        if (!this._jamT) this._jamLimit = (this._roomBehind(v) ? 2.5 : 5) + Math.random() * 2.5;
        this._jamT += dt;
        if (this._jamT > this._jamLimit) {
          this._jamT = 0;
          this._reverseT = 1.6;
        }
      } else this._jamT = 0;

      // Stuck (blocked for ages, or wedged against a wall): back up and try again.
      if (speed < 0.6 && acc > 0.5) this._stuckT += dt;
      else this._stuckT = Math.max(0, this._stuckT - dt * 2);
      if (this._reverseT > 0) {
        this._reverseT -= dt;
        v.input.accel = -0.7;
        v.input.steer = -steer;
        v.input.handbrake = 0;
        return;
      }
      if (this._stuckT > (this.plow ? 1.6 : this._gapAhead < 8 ? 7 : 2.5)) {
        this._stuckT = 0;
        this._reverseT = 1.4;
      }

      // Honk at whoever blocks us for a while.
      if (this._blockedBy && this._blockedBy.driver === 'player' && speed < 1 && Math.random() < dt * 0.4) this._honkT = 0.35 + Math.random() * 0.4;
      if (this._honkT > 0) {
        this._honkT -= dt;
        v.horn = true;
      } else v.horn = false;

      v.input.steer = steer;
      v.input.handbrake = 0;
      if (acc >= 0) v.input.accel = clamp(acc / (v.accelG * 9.81 * 0.55), 0, 1);
      else v.input.accel = clamp(acc / 6.5, -1, 0);
      if (speed < 0.3 && acc < 0) v.input.accel = 0;
      if (speed < 0.3 && gap < 3) {
        v.input.accel = 0;
        v.input.handbrake = 1;
      }
    }

    /**
     * Knocked (or put down) well away from the lane: find the nearest lane
     * going our way and drive back to it, backing out if wedged. Always
     * writes the controls, so a car never coasts on stale pedals.
     */
    _rejoin(v, dt) {
      this._rejoinT = (this._rejoinT || 0) - dt;
      if (this._rejoinT <= 0) {
        this._rejoinT = 0.6;
        this.reacquire(v, 80);
      }
      const p = this.pieces[0];
      if (!p) {
        v.input.accel = 0;
        v.input.handbrake = 1;
        return;
      }
      const tgt = RoadNet().pointOn(p, Math.min(1, this.t + 0.05), this._tmp6 || (this._tmp6 = {}));
      const l = v.worldToLocal(tgt.x, tgt.z, this._tmp3 || (this._tmp3 = {}));
      const speed = Math.max(0, v.vF);
      if (speed < 0.5) this._stuckT += dt;
      else this._stuckT = 0;
      if (this._reverseT > 0 || this._stuckT > 2.5) {
        if (this._stuckT > 2.5) {
          this._stuckT = 0;
          this._reverseT = 1.3;
        }
        this._reverseT -= dt;
        v.input.accel = -0.6;
        v.input.steer = -clamp(Math.sign(l.x || 1), -1, 1);
        v.input.handbrake = 0;
        return;
      }
      const d2 = l.x * l.x + l.z * l.z;
      v.input.steer = l.z < 1 ? Math.sign(l.x || 1) : clamp((2 * l.x * v.wheelbase) / Math.max(1, d2) / 0.35, -1, 1);
      v.input.accel = speed > 8 ? 0 : 0.5;
      v.input.handbrake = 0;
      v.horn = false;
    }

    /**
     * A car stopped in our lane that isn't going anywhere (parked, wrecked,
     * abandoned, a finished racer, Jay's car left in the road): after a short
     * wait, pull round it on whichever side is clear. Returns the sideways
     * offset to steer by (0 when not bypassing).
     */
    _bypassStep(v, dt) {
      const b = this._bypass;
      if (b) {
        b.t += dt;
        const car = b.car;
        const l = car.removed ? { z: -99 } : v.worldToLocal(car.pos.x, car.pos.z, this._tmp7 || (this._tmp7 = {}));
        const past = l.z < -(car.hz + v.hz + 2);
        // Past it, with another standing just ahead in the lane (a row of them at the kerb, a
        // taxi rank): on round that one too, rather than back in between them.
        if (past && !b.leaving && !this.plow) {
          const next = this._parkedAhead(v, car);
          if (next) {
            b.car = next;
            b.t = 0.8;
            return b.side * 3.3;
          }
        }
        // Done once past it, once it drives off again (a queue moving at green), or after 9 s.
        if (past || car.speed > 3 || b.t > 9) b.leaving = (b.leaving || 0) + dt;
        if (b.leaving > 1.2) {
          this._bypass = null;
          return 0;
        }
        return b.side * 3.3 * (b.leaving ? 1 - b.leaving / 1.2 : Math.min(1, b.t / 0.8));
      }
      let o = this._blockedBy;
      const plow = this.plow;
      // A plough goes round anything slow (a queue at the lights too); others only round a parked or broken-down car.
      let parkedish = o && o.pos && !o.removed && (plow ? o.speed < 2 && o.driver !== 'player' : o.speed < 0.3 && (o.wrecked || !o.controller || o.driver !== 'ai' || o.controller.finished || o.controller.atEnd));
      // Or someone lying in the lane (a body would otherwise hold the traffic up until it's cleared away).
      const body = this._bodyAhead;
      if (!parkedish && body && this._personGap <= this._gapAhead + 0.01) {
        if (!this._bodyStub || this._bodyStub.agent !== body) this._bodyStub = { agent: body, pos: body.pos, hx: 0.5, hz: 1, speed: 0, removed: false };
        o = this._bodyStub;
        parkedish = true;
      }
      if (!parkedish || this._gapAhead > (plow ? 18 : 12) || v.speed > (plow ? 7 : 1.5)) {
        this._waitT = 0;
        return 0;
      }
      // Waiting at a red or amber light (behind Jay, say) is not being blocked.
      const p0 = this.pieces[0];
      const next = this.pieces[1];
      if (!this.ignoreRed && p0 && next && next.signal && this.sys.world.signalState[next.signal] !== 'green' && (1 - this.t) * p0.length < this._gapAhead + 30) {
        this._waitT = 0;
        return 0;
      }
      this._waitT = (this._waitT || 0) + dt;
      if (this._waitT < (plow ? 0.25 : o.driver === 'player' ? 4 : 1.5)) return 0;
      this._waitT = 0;
      // Which side has room: no car in the way, no wall and still the road (not the pavement:
      // a kerb is too low to count as a wall) for the next 20 m.
      const ph = this.sys.game.physics;
      const net = this.sys.net;
      const h = v.yaw;
      const fx = Math.sin(h), fz = Math.cos(h);
      const lx = Math.cos(h), lz = -Math.sin(h);
      for (const side of [1, -1]) {
        let clear = true;
        for (let s = 0; s <= 20 && clear; s += 4) {
          const x = v.pos.x + fx * s + lx * side * 3.3;
          const z = v.pos.z + fz * s + lz * side * 3.3;
          if (ph.overlaps(x, z, 1.0, v.pos.y + 0.35, v.pos.y + 1.4)) clear = false;
          if (!plow && net && net.onRoad && !net.onRoad(x, z)) clear = false;
          // (A plough only minds walls: cars on that side get shoved.)
          // (A car alongside, clear of the line we'd take, isn't in the way: one stopped at the
          // kerb beside the next lane, say.)
          if (!plow) {
            for (const c of this.sys.vehicles.list) {
              if (c === v || c === o) continue;
              const dx = c.pos.x - x;
              const dz = c.pos.z - z;
              const sa = Math.abs(Math.sin(c.yaw - h)); // (its width across our way, or its length if it's crosswise)
              const half = (c.hx || 1) * (1 - sa) + (c.hz || 2) * sa;
              if (Math.abs(dx * fx + dz * fz) < 4 + (c.hz || 2) * (1 - sa) && Math.abs(dx * lx + dz * lz) < half + (v.hx || 1) + 0.4) clear = false;
            }
          }
        }
        if (clear) {
          this._bypass = { car: o, side, t: 0 };
          return 0;
        }
      }
      // Walls both sides: a plough just goes straight through the car.
      return 0;
    }

    /** Is whatever stops us stopped by us in turn (directly, or round a ring of up to five cars)? */
    _ringWith(v) {
      let o = this._blockedBy;
      for (let k = 0; k < 5 && o; k++) {
        if (o === v) return true;
        const c = o.controller;
        if (!c || o.driver !== 'ai' || o.wrecked || o.speed > 0.6 || !c._blockedBy || !(c._gapAhead < 4)) return false;
        o = c._blockedBy;
      }
      return false;
    }

    /** Room to back up: nothing within 5 m behind us. */
    _roomBehind(v) {
      const lo = this._tmp10 || (this._tmp10 = {});
      for (const o of this.sys.vehicles.list) {
        if (o === v || o.removed || Math.abs(o.pos.x - v.pos.x) > 14 || Math.abs(o.pos.z - v.pos.z) > 14) continue;
        v.worldToLocal(o.pos.x, o.pos.z, lo);
        if (lo.z < 0 && lo.z > -(v.hz + o.hz + 5) && Math.abs(lo.x) < v.hx + o.hx + 0.3) return false;
      }
      return true;
    }

    /** Stopped and not about to go (parked, wrecked, abandoned, at the end of its run)? */
    _parked(o) {
      return o.speed < 0.3 && (o.wrecked || !o.controller || o.driver !== 'ai' || o.controller.finished || o.controller.atEnd);
    }

    /** A parked car standing in our lane within 16 m ahead (other than `except`), or null. */
    _parkedAhead(v, except) {
      const pt = this._tmp8 || (this._tmp8 = {});
      const lo = this._tmp9 || (this._tmp9 = {});
      for (let s = 2; s <= 16; s += 2.5) {
        this._ahead(s, pt);
        for (const o of this.sys.vehicles.list) {
          if (o === v || o === except || o.removed || Math.abs(o.pos.y - v.pos.y) > 4) continue;
          if (Math.abs(o.pos.x - pt.x) > 8 || Math.abs(o.pos.z - pt.z) > 8 || !this._parked(o)) continue;
          o.worldToLocal(pt.x, pt.z, lo);
          if (Math.abs(lo.x) <= o.hx + 1.0 && Math.abs(lo.z) <= o.hz + 0.6) return o;
        }
      }
      return null;
    }

    /** Nearest obstacle along the path ahead: cars, Jay on foot, pedestrians on the road. */
    _senseAhead(v, speed) {
      const reach = Math.min(48, 10 + speed * 2.4);
      let best = Infinity;
      let bestSpeed = 0;
      let blocker = null;
      let person = Infinity; // Jay on foot or a pedestrian: even a plough stops for them
      let body = null;
      const pt = this._tmp4 || (this._tmp4 = {});
      const list = this.sys.vehicles.list;
      const player = this.sys.game.player;
      const crowd = this.sys.game.crowd;
      // (Going round a parked car: any others parked in that lane are judged from the line we're
      // on now, to one side of it, not from the lane itself.)
      const off = this._bypass ? this._byOff || 0 : 0;
      // Only the vehicles that could be on the path at all (near the box round the points it
      // samples, plus the bypass offset): not the whole map's at every step.
      let x0 = Infinity;
      let z0 = Infinity;
      let x1 = -Infinity;
      let z1 = -Infinity;
      for (let s = 2; s <= reach; s += 2.6) {
        this._ahead(s, pt);
        if (pt.x < x0) x0 = pt.x;
        if (pt.x > x1) x1 = pt.x;
        if (pt.z < z0) z0 = pt.z;
        if (pt.z > z1) z1 = pt.z;
      }
      const near = _near;
      near.length = 0;
      for (const o of list) {
        const lim = Math.abs(off) + o.hz + o.hx + 1.2;
        if (o.pos.x >= x0 - lim && o.pos.x <= x1 + lim && o.pos.z >= z0 - lim && o.pos.z <= z1 + lim) near.push(o);
      }
      for (let s = 2; s <= reach; s += 2.6) {
        this._ahead(s, pt);
        const ox = off ? pt.x + Math.cos(pt.heading) * off : pt.x;
        const oz = off ? pt.z - Math.sin(pt.heading) * off : pt.z;
        for (const o of near) {
          if (o === v || (this._bypass && o === this._bypass.car)) continue;
          if (Math.abs(o.pos.y - v.pos.y) > 4) continue; // an aircraft overhead isn't in the lane
          let px = pt.x;
          let pz = pt.z;
          if (off && Math.abs(o.pos.x - pt.x) < 12 && Math.abs(o.pos.z - pt.z) < 12 && this._parked(o)) {
            px = ox;
            pz = oz;
          }
          const dx = o.pos.x - px;
          const dz = o.pos.z - pz;
          const r = o.hx + 1.1;
          if (dx * dx + dz * dz > (o.hz + r) * (o.hz + r)) continue;
          const lo = o.worldToLocal(px, pz, this._tmp5 || (this._tmp5 = {}));
          if (Math.abs(lo.x) > o.hx + 1.0 || Math.abs(lo.z) > o.hz + 0.6) continue;
          const gap = s - v.hz - Math.max(0, o.hz - Math.abs(lo.z)) - 0.3;
          if (gap < best) {
            best = gap;
            // Speed of the obstacle along our path.
            bestSpeed = Math.max(0, o.vel.x * Math.sin(pt.heading) + o.vel.z * Math.cos(pt.heading));
            blocker = o;
          }
        }
        if (player && !player.inVehicle && player.state !== 'dead') {
          const dx = player.pos.x - pt.x;
          const dz = player.pos.z - pt.z;
          if (dx * dx + dz * dz < 2.2 && Math.abs(player.pos.y - v.pos.y) < 1.5) {
            const gap = s - v.hz - 0.8;
            person = Math.min(person, gap);
            if (gap < best) {
              best = gap;
              bestSpeed = 0;
              blocker = { driver: 'player' };
            }
          }
        }
        const ped = crowd && crowd.blockingPoint ? crowd.blockingPoint(pt.x, pt.z, 1.3, this._bypass && this._bypass.car.agent) : null;
        if (ped) {
          const gap = s - v.hz - 0.8;
          person = Math.min(person, gap);
          if (gap < best) {
            best = gap;
            bestSpeed = 0;
          }
          if (!body && (ped.dead || ped.state === 'down')) body = ped;
        }
        if (best < s) break;
      }
      this._gapAhead = best;
      this._speedAhead = bestSpeed;
      this._blockedBy = blocker;
      this._personGap = person;
      this._bodyAhead = body;
      // Jay's own car isn't shoved aside (you can box a runaway in).
      this._hardAhead = !!(blocker && blocker.pos && blocker.driver === 'player');
    }
  }

  const _near = []; // (_senseAhead's)

  function weightedPick(list) {
    const ok = list.filter(([id]) => VH.Vehicle.typeSpec(id));
    let total = 0;
    for (const [, w] of ok) total += w;
    let r = Math.random() * total;
    for (const [id, w] of ok) {
      r -= w;
      if (r <= 0) return id;
    }
    return ok[0][0];
  }

  class TrafficSystem {
    constructor(game) {
      this.game = game;
      this.vehicles = game.vehicles;
      this.net = game.roadnet;
      this.world = game.world;
      this.settings = game.settings;
      this._timer = 0;
      this.enabled = true;
      this.densityScale = 1;
      this._rng = Math.random;
    }

    get targetCount() {
      const q = this.settings.get('graphics.quality');
      const base = q === 'low' ? 10 : q === 'medium' ? 15 : q === 'ultra' ? 26 : 20;
      const night = this.game.environment.nightFactor || 0;
      return Math.round(base * this.densityScale * (this._areaK || 1) * (1 - night * 0.3));
    }

    /** Make a car into AI traffic at a lane position. */
    spawnAt(lp, type) {
      const v = this.vehicles.spawn(type || weightedPick(TRAFFIC_TYPES), lp.x, lp.z, lp.heading, { role: 'traffic' });
      v.role = 'traffic';
      v.driver = 'ai';
      v.controller = new LaneDriver(this);
      v.controller.initAt(lp);
      v.setSpeed(lp.road.speedLimit * 0.75);
      return v;
    }

    update(dt, focus) {
      this._timer -= dt;
      if (this._timer > 0) return;
      this._timer = 0.4;
      // 3.0: the new districts set their own traffic (a quiet suburb, a busy strip).
      const dist = this.world && this.world.districtAt(focus.x, focus.z);
      this._areaK = dist && dist.v3 && dist.ambient && dist.ambient.cars ? dist.ambient.cars : 1;
      // 4.0: and their own mix of vehicles (vans by the airport, buses in town; types that don't exist are skipped).
      this._mix = (dist && dist.v4 && dist.ambient && dist.ambient.mix) || null;
      const list = this.vehicles.list;
      let count = 0;
      const last = this.vehicles.lastPlayerCar;
      // (Multiplayer sets distFn/seenFn/focusFn: the nearest player, anyone's view, the player most short of traffic.)
      const distFn = this.distFn;
      for (let i = list.length - 1; i >= 0; i--) {
        const v = list[i];
        if (v.persistent || v === last || v.driver === 'player') continue;
        const traffic = v.role === 'traffic' || v.role === 'abandoned' || v.role === 'wreck';
        if (!traffic) continue;
        const d = distFn ? distFn(v.pos.x, v.pos.z) : Math.hypot(v.pos.x - focus.x, v.pos.z - focus.z);
        const seen = this.seenFn ? this.seenFn(v.pos.x, v.pos.y + 1, v.pos.z, 3) : this.game.isVisible(v.pos.x, v.pos.y + 1, v.pos.z, 3);
        const tooFar = d > 270 || (d > 170 && !seen);
        const dead = (v.wrecked && d > 60 && !seen) || (v.controller && v.controller.atEnd && !seen && d > 40);
        if (tooFar || dead) {
          this.vehicles.remove(v);
          continue;
        }
        if (v.role === 'traffic') count++;
      }
      if (!this.enabled) return;
      const want = this.targetCount;
      let spawned = 0;
      const f = this.focusFn ? this.focusFn('traffic', count) : focus;
      if (!f) return;
      if (f !== focus) count = f.count;
      while (count < want && spawned < 3) {
        const lp = this.net.randomLanePoint(this._rng, f.x, f.z, 70, 200);
        spawned++;
        if (!lp) continue;
        if ((this.seenFn ? this.seenFn(lp.x, 1, lp.z, 4) : this.game.isVisible(lp.x, 1, lp.z, 4)) && Math.hypot(lp.x - f.x, lp.z - f.z) < 150) continue;
        let clear = true;
        for (const v of list) {
          if (Math.hypot(v.pos.x - lp.x, v.pos.z - lp.z) < 14) {
            clear = false;
            break;
          }
        }
        if (!clear) continue;
        this.spawnAt(lp, this._mix ? weightedPick(this._mix) : undefined);
        count++;
      }
    }
  }

  /**
   * After everything was cleared (a respawn): fill the streets around (x, z)
   * straight away. The screen is faded, so cars may appear in view.
   */
  TrafficSystem.prototype.repopulate = function (x, z) {
    const list = this.vehicles.list;
    const want = this.targetCount;
    let count = list.filter((v) => v.role === 'traffic').length;
    for (let tries = 0; tries < want * 4 && count < want; tries++) {
      const lp = this.net.randomLanePoint(this._rng, x, z, 30, 190);
      if (!lp) continue;
      if (list.some((v) => Math.hypot(v.pos.x - lp.x, v.pos.z - lp.z) < 14)) continue;
      this.spawnAt(lp);
      count++;
    }
    this._timer = 0;
  };

  TrafficSystem.TYPES = TRAFFIC_TYPES;
  VH.LaneDriver = LaneDriver;
  VH.TrafficSystem = TrafficSystem;
})();
