/*
 * vehicles.js — every car in the city, and Jay's relationship with them.
 *
 *   spawning      traffic, police and mission cars are spawned by their
 *                 systems through spawn(); parked cars are streamed in
 *                 from kerbside parking spots around Jay
 *   collisions    car vs city (in vehicle.js via collideStatic), car vs
 *                 car (oriented boxes, impulses with spin), car vs Jay
 *   street props  benches, bins, bollards, hydrants, barriers and lamp
 *                 posts get knocked flying instead of stopping the car
 *   Jay           entering (F) empty cars, pulling drivers out of occupied
 *                 ones, driving (W/S/A/D, Space handbrake, Shift nitro),
 *                 bailing out, standing on roofs
 *   nitro         a meter that fills from drifting, near misses and
 *                 airtime, and empties while boosting
 *
 * It emits events other systems react to (police, pedestrians, audio, HUD):
 *   vehicle:enter { v, jacked }   vehicle:exit { v }
 *   vehicle:impact { v, other, speed, x, y, z }   vehicle:smash { v, type }
 *   vehicle:land { v, impact, airTime }   vehicle:explode { v }
 *   vehicle:nearMiss { v, other }   player:hitByCar { v, speed, damage } (damage may be changed: player.js)
 *   vehicle:hitStatic { v, col, nx, nz, x, z }   (a collider with col.brk: the
 *   listener may disable it, and then the car goes on through)
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp, lerp, smoothstep } = VH.math;
  // Past this (m, at the High preset's pixels) a car is drawn from its low-detail build (CarModel.setFar level 2):
  // a 4.5 m car is then about 17 pixels long at 720p (26 at 1080p), its bevels and curve steps (0.6 m) two pixels or less.
  const CAR_LOD = 150;

  /** Street furniture a car ploughs through: minimum speed, speed kept, car damage. */
  const SMASH = {
    bench: { speed: 3, keep: 0.9, dmg: 8 },
    bin: { speed: 2, keep: 0.95, dmg: 3 },
    hydrant: { speed: 4, keep: 0.82, dmg: 25, water: true },
    bollard: { speed: 5, keep: 0.8, dmg: 20 },
    planter: { speed: 6, keep: 0.72, dmg: 35 },
    barrier: { speed: 4, keep: 0.85, dmg: 12 },
    streetlight: { speed: 8, keep: 0.72, dmg: 45, pole: true },
  };

  const TANK_SMASH = { speed: 0, keep: 0.97, dmg: 0 };
  const PARKED_TYPES = [
    ['halcyon', 38], ['pipit', 20], ['mesa', 12], ['porter', 9], ['ironclad', 8], ['vireo', 5], ['cab', 5],
  ];

  function weightedPick(list, r) {
    let total = 0;
    for (const [, w] of list) total += w;
    let x = r * total;
    for (const [id, w] of list) {
      x -= w;
      if (x <= 0) return id;
    }
    return list[0][0];
  }

  class VehicleSystem {
    constructor(game) {
      this.game = game;
      this.scene = game.scene;
      this.physics = game.physics;
      this.world = game.world;
      this.net = game.roadnet;
      this.settings = game.settings;
      this.list = [];
      this.time = 0;
      this.nitro = 0.6;
      this.player = game.player;
      this.entering = null;
      this.entry = VH.VehicleEntry ? new VH.VehicleEntry(game, this) : null; // doors, climbing in, carjacks
      this.eject = VH.Eject ? new VH.Eject(game, this) : null; // a jet's ejection seat and canopy, flying off
      this._hits = [];
      this._nearMiss = new Map();
      this._streamTimer = 0;
      this._tmp = { x: 0, z: 0 };
      this._tmp2 = { x: 0, z: 0 };
      this.voices = new Map(); // vehicle id → { engine, skid, siren, horn, fire }
      this.fixedSpots = []; // vehicles that always wait at a spot (see addFixedSpot)
      // Solid things that move, as colliders like the city's (the airliners and the ground
      // vehicles airside: havoc-air.js): [{ x, z, r, cols }], each col within r of (x, z), with
      // an optional col.onHit(v, contact).
      this.movers = [];
      this._buildParkingSpots();
      this._specialSpots();
    }

    // ---------------------------------------------------------- lifecycle
    spawn(type, x, z, heading, opts) {
      // Planes, helicopters and tanks register their own class by kind.
      const spec = VH.Vehicle.typeSpec(type);
      const Cls = (spec && spec.kind && VH.VehicleKinds && VH.VehicleKinds[spec.kind]) || VH.Vehicle;
      const v = new Cls(this, type, opts);
      v.place(x, z, heading, opts && opts.y);
      this.list.push(v);
      if (this.onSpawn) this.onSpawn(v, opts); // (Multiplayer: mp-world.js registers what our game made; null in single player)
      return v;
    }

    remove(v) {
      const i = this.list.indexOf(v);
      if (i < 0) return;
      this.list.splice(i, 1);
      this._releaseVoices(v);
      if (v.spot) {
        v.spot.vehicle = null;
      }
      v.removed = true;
      v.dispose();
      if (this.onRemove) this.onRemove(v); // (Multiplayer: mp-session.js; null in single player)
      if (v.jays) VH.events.emit('vehicle:removed', { v, clearing: !!this._clearing }); // (a car of Jay's own: garage.js tows it home)
    }

    /** Is the player driving? */
    get playerVehicle() {
      return this.player.vehicle || null;
    }

    onGearShift(v) {
      if (v.driver === 'player' && this.game.audio.gearShift) this.game.audio.gearShift(0);
    }

    onLand(v, impact, airTime) {
      VH.events.emit('vehicle:land', { v, impact, airTime });
    }

    onExplode(v) {
      if (v.driver === 'player') {
        // Jay was inside: that's it.
        const p = this.player;
        this.exitVehicle();
        p.knock(1000, 'explosion');
      }
      VH.events.emit('vehicle:explode', { v });
    }

    boostAvailable(v) {
      return v.driver === 'player' && this.nitro > 0.02;
    }

    // --------------------------------------------------------- simulation
    fixedUpdate(dt) {
      this.time += dt;
      const pv = this.playerVehicle;
      if (pv && !pv.puppet) this._playerControls(pv, dt); // (a passenger in another player's car doesn't drive it)
      if (this.entering) this._enterStep(dt);
      for (const v of this.list) {
        if (v.controller && v.driver === 'ai' && !v.wrecked) v.controller.update(v, dt);
      }
      for (const v of this.list) {
        if (v.puppet) v.puppet.fixed(v, dt); // another player's vehicle: posed from the stream (mp-puppets.js)
        else v.fixedUpdate(dt);
      }
      this._collidePairs();
      if (pv && !pv.puppet) this._playerExtras(pv, dt);
      else this._nitroRegen(dt, 0.06); // tops up on foot too
    }

    _playerControls(v, dt) {
      const inp = this.game.input;
      const pad = inp.pad;
      // Jay is up at the door to jump (player.js's door beat): the aircraft flies on steadily.
      const beat = this.player.doorBeat;
      if (beat && beat.v === v && v.holdSteady) {
        v.holdSteady(beat.heading, beat.fwd);
        inp.discard('jump');
        inp.discard('crouch');
        return;
      }
      // Aircraft and tanks read the controls their own way.
      if (v.playerControls) {
        v.playerControls(inp, dt, this.game);
        inp.discard('jump');
        inp.discard('crouch');
        return;
      }
      let accel = 0;
      if (inp.down('moveForward')) accel += 1;
      if (inp.down('moveBack')) accel -= 1;
      if (pad && pad.connected && (pad.rt > 0.05 || pad.lt > 0.05)) accel = (pad.rt || 0) - (pad.lt || 0);
      let steer = 0;
      if (inp.down('moveLeft')) steer += 1;
      if (inp.down('moveRight')) steer -= 1;
      if (pad && pad.connected && Math.abs(pad.move.x) > 0.02) steer = -pad.move.x;
      if (this.game.frozenControls) {
        accel = 0;
        steer = 0;
      } else if (this.game.mpHold) {
        // Online, behind a menu, the map or the chat: our car brakes to a stop instead of coasting on.
        const fwd = v.vel.x * Math.sin(v.yaw) + v.vel.z * Math.cos(v.yaw);
        accel = fwd > 0.5 ? -1 : 0;
        steer = 0;
        if (v.speed < 2) {
          v.input.accel = 0;
          v.input.steer = 0;
          v.input.handbrake = 1;
          v.input.boost = 0;
          v.horn = false;
          return;
        }
      }
      v.input.accel = accel;
      v.input.steer = steer;
      v.input.handbrake = inp.down('jump') ? 1 : 0;
      v.input.boost = (inp.down('sprint') || inp.down('crouch')) && this.nitro > 0.02 ? 1 : 0;
      v.horn = inp.down('horn') || v.honkT > 0; // (honkT: a horn tried on at Torque Monkeys, tuneshops.js)
      if (v.honkT > 0) v.honkT -= dt;
      if (inp.consume('lights')) {
        v.lightsOn = !v.lightsOn;
        if (v.isPolice) v.siren = !v.siren;
        this.game.hud.showToast(v.isPolice ? (v.siren ? 'Siren on' : 'Siren off') : (v.lightsOn ? 'Headlights on' : 'Headlights auto'));
      }
      inp.discard('jump');
      inp.discard('crouch');
    }

    _playerExtras(v, dt) {
      // Nitro, drifts and near misses are for cars.
      if (v.kind !== 'car') {
        this._nitroRegen(dt, 0.06);
        return;
      }
      // Nitro drains while boosting and fills from style.
      const boosting = v.boostFx > 0.9 && v.input.boost;
      // (A tuned tank lasts longer and fills faster: v.nitroDrain, v.nitroFill from tuning.js.)
      if (boosting) this.nitro = Math.max(0, this.nitro - dt * 0.3 * (v.nitroDrain || 1));
      // Refills from empty in about 11 s of ordinary driving; drifts and jumps fill it faster.
      let gain = boosting ? 0 : 0.09;
      if (v.drifting > 0.5 && v.speed > 12) gain += 0.13 * v.drifting;
      if (!v.grounded) gain += 0.12;
      this._nitroRegen(dt, gain * (v.nitroFill || 1));
      // Near misses: pass close to another car at speed.
      if (v.speed > 14) {
        for (const o of this.list) {
          if (o === v || o.wrecked) continue;
          const dx = o.pos.x - v.pos.x;
          const dz = o.pos.z - v.pos.z;
          if (Math.abs(dx) > 8 || Math.abs(dz) > 8) continue;
          const rel = Math.hypot(v.vel.x - o.vel.x, v.vel.z - o.vel.z);
          if (rel < 12) continue;
          const l = v.worldToLocal(o.pos.x, o.pos.z, this._tmp);
          const gap = Math.abs(l.x) - v.hx - o.hx;
          if (Math.abs(l.z) < v.hz + o.hz && gap > 0.05 && gap < 1.25) {
            const last = this._nearMiss.get(o.id) || -99;
            if (this.time - last > 3 && this.time - (o.lastContact || -99) > 2) {
              this._nearMiss.set(o.id, this.time);
              this.nitro = Math.min(1, this.nitro + 0.12);
              VH.events.emit('vehicle:nearMiss', { v, other: o });
            }
          }
        }
      }
    }

    _nitroRegen(dt, gain) {
      this.nitro = Math.min(1, this.nitro + dt * gain);
    }

    // ------------------------------------------------ car vs static city
    /** Separating-axis collision of a car against the colliders around it. */
    collideStatic(v) {
      const ph = this.physics;
      const c = Math.cos(v.yaw);
      const s = Math.sin(v.yaw);
      const ex = Math.abs(v.hx * c) + Math.abs(v.hz * s);
      const ez = Math.abs(v.hx * s) + Math.abs(v.hz * c);
      const y0 = v.pos.y + VH.Vehicle.STEP;
      const y1 = v.pos.y + v.height;
      const hits = this._hits;
      hits.length = 0;
      ph.query(v.pos.x - ex - 0.5, v.pos.z - ez - 0.5, v.pos.x + ex + 0.5, v.pos.z + ez + 0.5, (col) => {
        if (!(col.flags & VH.COLLIDE.SOLID) || col.disabled) return;
        if (col.type === VH.CollisionWorld.RAMP) return;
        if (col.maxY <= y0 || col.minY >= y1) return;
        hits.push(col);
      });
      // (Cars and the tank only: an aircraft parked or taxiing among them is left to itself.)
      if (v.kind === 'car' || v.kind === 'tank' || v.kind === 'boat') for (const m of this.movers) {
        if (Math.abs(m.x - v.pos.x) > m.r + ex || Math.abs(m.z - v.pos.z) > m.r + ez) continue;
        for (const col of m.cols) if (col.maxY > y0 && col.minY < y1) hits.push(col);
      }
      for (const col of hits) {
        const r = this._satBox(v.pos.x, v.pos.z, c, s, v.hx, v.hz, col.cx, col.cz, col.cos, col.sin, col.hx, col.hz);
        if (!r) continue;
        // Something that can break (the terminal's glass, bollards, bins: havoc.js) may give way.
        if (col.brk) {
          VH.events.emit('vehicle:hitStatic', { v, col, nx: r.nx, nz: r.nz, x: r.px, z: r.pz });
          if (col.disabled) continue;
        }
        // Street furniture gets knocked over instead (a tank flattens trees too).
        const smash = col.propType && !col.disabled ? SMASH[col.propType] || (v.kind === 'tank' ? TANK_SMASH : null) : null;
        if (smash && (v.speed > smash.speed || v.kind === 'tank')) {
          this._smash(v, col, smash);
          continue;
        }
        if (col.onHit) col.onHit(v, r);
        this._resolveStatic(v, r, col);
      }
    }

    /**
     * SAT between box A (centre, cos/sin of yaw, half extents) and box B.
     * Returns { nx, nz, depth, px, pz } with the normal pointing from B to A, or null.
     */
    _satBox(ax, az, ac, as, ahx, ahz, bx, bz, bc, bs, bhx, bhz) {
      // Axes: A left (c, -s), A forward (s, c), same for B.
      const axes = [ac, -as, as, ac, bc, -bs, bs, bc];
      const dx = ax - bx;
      const dz = az - bz;
      let best = Infinity;
      let bnx = 0;
      let bnz = 0;
      let bi = 0;
      for (let i = 0; i < 4; i++) {
        const nx = axes[i * 2];
        const nz = axes[i * 2 + 1];
        const rA = ahx * Math.abs(ac * nx - as * nz) + ahz * Math.abs(as * nx + ac * nz);
        const rB = bhx * Math.abs(bc * nx - bs * nz) + bhz * Math.abs(bs * nx + bc * nz);
        const dist = dx * nx + dz * nz;
        const o = rA + rB - Math.abs(dist);
        if (o <= 0) return null;
        if (o < best) {
          best = o;
          const sg = dist >= 0 ? 1 : -1;
          bnx = nx * sg;
          bnz = nz * sg;
          bi = i;
        }
      }
      // Contact point: the deepest corner of whichever box didn't provide the face.
      let px;
      let pz;
      if (bi >= 2) {
        const sx = -(bnx * ac - bnz * as) >= 0 ? 1 : -1; // along A left
        const sz = -(bnx * as + bnz * ac) >= 0 ? 1 : -1; // along A forward
        px = ax + ac * ahx * sx + as * ahz * sz;
        pz = az - as * ahx * sx + ac * ahz * sz;
      } else {
        const sx = bnx * bc - bnz * bs >= 0 ? 1 : -1;
        const sz = bnx * bs + bnz * bc >= 0 ? 1 : -1;
        px = bx + bc * bhx * sx + bs * bhz * sz;
        pz = bz - bs * bhx * sx + bc * bhz * sz;
      }
      // Face to face (square on into a long wall, or a hull's flank flat against a post): that corner lies
      // off the other box, so the contact is the middle of where the two overlap along the face. (A corner
      // 16 m along a causeway turned a head-on hit into a spin, and the boat hit again a step later.)
      const tx = -bnz;
      const tz = bnx;
      const oc = bi >= 2 ? bx * tx + bz * tz : ax * tx + az * tz; // (the box whose face it is)
      const oh = bi >= 2 ? bhx * Math.abs(bc * tx - bs * tz) + bhz * Math.abs(bs * tx + bc * tz) : ahx * Math.abs(ac * tx - as * tz) + ahz * Math.abs(as * tx + ac * tz);
      const t = px * tx + pz * tz;
      if (t < oc - oh - 1e-3 || t > oc + oh + 1e-3) {
        const pc = bi >= 2 ? ax * tx + az * tz : bx * tx + bz * tz; // (the box whose corner it was)
        const ph = bi >= 2 ? ahx * Math.abs(ac * tx - as * tz) + ahz * Math.abs(as * tx + ac * tz) : bhx * Math.abs(bc * tx - bs * tz) + bhz * Math.abs(bs * tx + bc * tz);
        const m = (Math.max(oc - oh, pc - ph) + Math.min(oc + oh, pc + ph)) * 0.5;
        px += (m - t) * tx;
        pz += (m - t) * tz;
      }
      return { nx: bnx, nz: bnz, depth: best, px, pz };
    }

    _resolveStatic(v, r, col) {
      v.pos.x += r.nx * (r.depth + 0.002);
      v.pos.z += r.nz * (r.depth + 0.002);
      const rx = r.px - v.pos.x;
      const rz = r.pz - v.pos.z;
      // Velocity of the contact point: v + omega × r.
      const vpx = v.vel.x + v.omega * rz;
      const vpz = v.vel.z - v.omega * rx;
      const vn = vpx * r.nx + vpz * r.nz;
      if (vn >= 0) return;
      const rn = rz * r.nx - rx * r.nz;
      const invM = 1 / v.mass;
      const invI = 1 / v.inertia;
      const e = 0.18;
      const j = (-(1 + e) * vn) / (invM + rn * rn * invI);
      v.vel.x += r.nx * j * invM;
      v.vel.z += r.nz * j * invM;
      v.omega += rn * j * invI * 0.85;
      // Friction along the wall (scraping).
      const tx = -r.nz;
      const tz = r.nx;
      const vt = vpx * tx + vpz * tz;
      const rt = rz * tx - rx * tz;
      let jt = -vt / (invM + rt * rt * invI);
      // (A hull on the water slides along a quay or a pontoon on its fenders: little grip, so with the throttle
      // pressing it on, it can still pivot away instead of sticking where it touched. Grinding along a wall at speed
      // scrubs more off.)
      const maxT = (v.kind === 'boat' ? 0.06 + 0.24 * clamp((Math.abs(vt) - 10) / 8, 0, 1) : 0.35) * j;
      jt = clamp(jt, -maxT, maxT);
      v.vel.x += tx * jt * invM;
      v.vel.z += tz * jt * invM;
      v.omega += rt * jt * invI * 0.6;
      this._impact(v, null, -vn, r.px, v.pos.y + 0.6, r.pz, r.nx, r.nz, Math.abs(vt));
    }

    _impact(v, other, speed, x, y, z, nx, nz, slide) {
      v.lastContact = this.time;
      if (speed < 1.2 && (slide || 0) < 3) return;
      if (speed > 5.5) {
        // A plough shrugs off traffic, but Jay ramming it (or it into a wall) still counts.
        // A car a plough shoves aside is pushed, not wrecked (it went up 7 s later beside whoever was near).
        const shoved = other && this._ploughs(other) && v.driver !== 'player' && !this._ploughs(v) ? 0.3 : 1;
        const mul = (v.driver === 'player' ? 0.6 : v.isPolice ? 0.75 : 1) * (this._ploughs(v) && other && other.driver !== 'player' ? 0.15 : 1) * shoved;
        v.damage(Math.min(650, Math.pow(speed - 5.5, 1.6) * 14 * mul), other && other.driver === 'player' ? 'player' : other ? other : null, 'crash');
        v.wake();
      }
      if (this.time - (v._lastImpactEvt || -9) < 0.12 && speed < 8) return;
      v._lastImpactEvt = this.time;
      VH.events.emit('vehicle:impact', { v, other, speed, slide: slide || 0, x, y, z, nx, nz });
    }

    _smash(v, col, def) {
      col.disabled = true;
      col.flags = 0;
      const keep = def.keep + (1 - def.keep) * smoothstep(20, 40, v.speed) * 0.5;
      v.vel.x *= keep;
      v.vel.z *= keep;
      v.damage(def.dmg, null, 'smash');
      this.world.props.smash(col, v);
      VH.events.emit('vehicle:smash', { v, type: col.propType, x: col.cx, z: col.cz, water: !!def.water, pole: !!def.pole });
    }

    // --------------------------------------------------------- car vs car
    _collidePairs() {
      const L = this.list;
      for (let i = 0; i < L.length; i++) {
        const a = L[i];
        for (let k = i + 1; k < L.length; k++) {
          const b = L[k];
          if (a.sleeping && b.sleeping) continue; // (first: most pairs are two parked cars)
          if ((a.puppet || a.netStatic) && (b.puppet || b.netStatic)) continue; // two other games' cars: their own games settle that
          const reach = a.hz + b.hz + 0.3;
          const dx = a.pos.x - b.pos.x;
          const dz = a.pos.z - b.pos.z;
          if (dx * dx + dz * dz > reach * reach) continue;
          if (Math.abs(a.pos.y - b.pos.y) > Math.min(a.height, b.height) * 0.85) continue;
          const r = this._satBox(a.pos.x, a.pos.z, Math.cos(a.yaw), Math.sin(a.yaw), a.hx, a.hz,
            b.pos.x, b.pos.z, Math.cos(b.yaw), Math.sin(b.yaw), b.hx, b.hz);
          if (!r) continue;
          this._resolvePair(a, b, r);
        }
      }
    }

    /** Is this car ploughing right now (flagged, AI-driven, in one piece)? */
    _ploughs(v) {
      return !!v.plow && v.driver === 'ai' && !v.wrecked;
    }

    _resolvePair(a, b, r) {
      // Parked cars are heavy until hit (so they don't drift), then fully dynamic.
      // A plough (a mission car that must get through) counts as six times as
      // heavy as whatever it meets, so it shoves cars aside and keeps going.
      const fa = this._ploughs(a) && !this._ploughs(b) && b.driver !== 'player' ? 6 : 1;
      const fb = this._ploughs(b) && !this._ploughs(a) && a.driver !== 'player' ? 6 : 1;
      const ma = a.mass * fa;
      const mb = b.mass * fb;
      const ia = a.inertia * fa;
      const ib = b.inertia * fb;
      const total = ma + mb;
      // Another player's car (a puppet) is kinematic here: it can't be moved, only shoved against.
      // The impulse still uses both real masses, so a bus puppet shoves a scooter and not the other way round.
      // (So is a parked car here that another game looks after: netStatic, until someone claims it, mp-world.js;
      // the car we drive moves it all the same, and our game then claims it.)
      const sa = a.puppet || (a.netStatic && (b.driver !== 'player' || b.puppet));
      const sb = b.puppet || (b.netStatic && (a.driver !== 'player' || a.puppet));
      const ka = sb ? 1 : sa ? 0 : mb / total;
      const kb = sa ? 1 : sb ? 0 : ma / total;
      a.pos.x += r.nx * r.depth * ka;
      a.pos.z += r.nz * r.depth * ka;
      b.pos.x -= r.nx * r.depth * kb;
      b.pos.z -= r.nz * r.depth * kb;
      const rax = r.px - a.pos.x;
      const raz = r.pz - a.pos.z;
      const rbx = r.px - b.pos.x;
      const rbz = r.pz - b.pos.z;
      const vax = a.vel.x + a.omega * raz;
      const vaz = a.vel.z - a.omega * rax;
      const vbx = b.vel.x + b.omega * rbz;
      const vbz = b.vel.z - b.omega * rbx;
      const rvx = vax - vbx;
      const rvz = vaz - vbz;
      const vn = rvx * r.nx + rvz * r.nz;
      if (vn >= 0) return;
      const pa = sa ? 0 : 1;
      const pb = sb ? 0 : 1;
      if (pa) a.wake();
      if (pb) b.wake();
      const rna = raz * r.nx - rax * r.nz;
      const rnb = rbz * r.nx - rbx * r.nz;
      const k = 1 / ma + 1 / mb + (rna * rna) / ia + (rnb * rnb) / ib;
      const e = 0.22;
      const j = (-(1 + e) * vn) / k;
      a.vel.x += ((r.nx * j) / ma) * pa;
      a.vel.z += ((r.nz * j) / ma) * pa;
      b.vel.x -= ((r.nx * j) / mb) * pb;
      b.vel.z -= ((r.nz * j) / mb) * pb;
      a.omega += ((rna * j) / ia) * pa;
      b.omega -= ((rnb * j) / ib) * pb;
      // Friction.
      const tx = -r.nz;
      const tz = r.nx;
      const vt = rvx * tx + rvz * tz;
      const rta = raz * tx - rax * tz;
      const rtb = rbz * tx - rbx * tz;
      const kt = 1 / ma + 1 / mb + (rta * rta) / ia + (rtb * rtb) / ib;
      let jt = -vt / kt;
      jt = clamp(jt, -0.4 * j, 0.4 * j);
      a.vel.x += ((tx * jt) / ma) * pa;
      a.vel.z += ((tz * jt) / ma) * pa;
      b.vel.x -= ((tx * jt) / mb) * pb;
      b.vel.z -= ((tz * jt) / mb) * pb;
      a.omega += ((rta * jt) / ia) * pa;
      b.omega -= ((rtb * jt) / ib) * pb;
      // The plough also pushes the other car out of its line (to whichever side it's already on).
      // Once per contact (not every step), and only up to a set sideways speed.
      const pl = fa > 1 ? a : fb > 1 ? b : null;
      const pushed = pl && (pl === a ? b : a);
      if (pl && !pushed.puppet && this.time - (pushed._shoveT || -9) > 0.4) {
        pushed._shoveT = this.time;
        const rx = Math.cos(pl.yaw);
        const rz = -Math.sin(pl.yaw);
        const fx = Math.sin(pl.yaw);
        const fz = Math.cos(pl.yaw);
        const ox = pushed.pos.x - pl.pos.x;
        const oz = pushed.pos.z - pl.pos.z;
        const side = ox * rx + oz * rz >= 0 ? 1 : -1;
        const lateral = (pushed.vel.x * rx + pushed.vel.z * rz) * side;
        const add = Math.max(0, 2.4 - lateral);
        const fwd = ox * fx + oz * fz > 0 ? 1.2 : 0; // only push forward what's in front
        pushed.vel.x += rx * side * add + fx * fwd;
        pushed.vel.z += rz * side * add + fz * fwd;
        pushed.wake();
      }
      const speed = -vn;
      if (a.controller && a.controller.onBump) a.controller.onBump(a, b, speed);
      if (b.controller && b.controller.onBump) b.controller.onBump(b, a, speed);
      this._impact(a, b, speed, r.px, a.pos.y + 0.6, r.pz, r.nx, r.nz, Math.abs(vt));
      if (speed > 5.5 && !sb) {
        const shoved = this._ploughs(a) && b.driver !== 'player' && !this._ploughs(b) ? 0.3 : 1;
        const mul = (b.driver === 'player' ? 0.6 : b.isPolice ? 0.75 : 1) * (this._ploughs(b) && a.driver !== 'player' ? 0.15 : 1) * shoved;
        b.damage(Math.min(650, Math.pow(speed - 5.5, 1.6) * 14 * mul), a.driver === 'player' ? 'player' : a, 'crash');
      }
      b.lastContact = this.time;
    }

    // ------------------------------------------------------ car vs Jay
    /**
     * Push Jay's capsule out of cars (called by the player controller after
     * the static world). Returns the car that ran him over, if any.
     */
    resolvePlayer(pos, r, y0, y1, out) {
      let hitBy = null;
      const own = this._ejecting();
      for (const v of this.list) {
        if (v.driver === 'player' || v === own) continue;
        const dx = pos.x - v.pos.x;
        const dz = pos.z - v.pos.z;
        const reach = v.hz + r + 0.5;
        if (dx * dx + dz * dz > reach * reach) continue;
        if (y1 < v.pos.y + 0.1 || y0 > v.pos.y + v.height - 0.12) continue;
        const l = v.worldToLocal(pos.x, pos.z, this._tmp);
        const px = v.hx + r - Math.abs(l.x);
        const pz = v.hz + r - Math.abs(l.z);
        if (px <= 0 || pz <= 0) continue;
        // Standing on the roof or bonnet is handled by roofHeight().
        if (y0 > v.pos.y + v.height * 0.55) continue;
        const c = Math.cos(v.yaw);
        const s = Math.sin(v.yaw);
        let nx;
        let nz;
        let depth;
        if (px < pz) {
          const sg = l.x >= 0 ? 1 : -1;
          nx = c * sg;
          nz = -s * sg;
          depth = px;
        } else {
          const sg = l.z >= 0 ? 1 : -1;
          nx = s * sg;
          nz = c * sg;
          depth = pz;
        }
        pos.x += nx * depth;
        pos.z += nz * depth;
        if (out) {
          out.x += nx;
          out.z += nz;
          out.hit = true;
        }
        // Speed of the car towards Jay: along n (which points from the car to him), or along the line
        // from its centre to him (a car that sank deep into him in one step pushes him out sideways).
        const dl = Math.hypot(dx, dz) || 1;
        const toward = Math.max(v.vel.x * nx + v.vel.z * nz, (v.vel.x * dx + v.vel.z * dz) / dl);
        if (toward > 3.5 && !hitBy) hitBy = { v, speed: toward, nx, nz };
      }
      return hitBy;
    }

    /**
     * The jet Jay is ejecting from (player.js eject): he rises out of its cockpit on the seat, so it neither knocks
     * him (a climbing jet would hit him as it rose) nor holds him up, until a moment after he has kicked free of it.
     */
    _ejecting() {
      const c = this.player && this.player.parachute;
      const ej = c && c.eject;
      return ej && (!ej.done || c.t < 2) ? ej.v : null;
    }

    /** Top of any car under (x, z), for standing on roofs and bonnets. */
    roofHeight(x, z, maxY) {
      let best = -Infinity;
      const own = this._ejecting();
      for (const v of this.list) {
        if (v === own) continue;
        const dx = x - v.pos.x;
        const dz = z - v.pos.z;
        if (dx * dx + dz * dz > (v.hz + 0.2) * (v.hz + 0.2)) continue;
        const l = v.worldToLocal(x, z, this._tmp2);
        if (Math.abs(l.x) > v.hx - 0.05 || Math.abs(l.z) > v.hz - 0.05) continue;
        const cabin = Math.abs(l.z + v.hz * 0.05) < v.hz * 0.4;
        const top = v.pos.y + (cabin ? v.height : v.height * 0.62);
        if (top <= maxY && top > best) best = top;
      }
      return best;
    }

    /** Cars overlapping a circle (pedestrians use this). */
    forEachNear(x, z, radius, fn) {
      for (const v of this.list) {
        const dx = v.pos.x - x;
        const dz = v.pos.z - z;
        const r = radius + v.hz;
        if (dx * dx + dz * dz < r * r) fn(v);
      }
    }

    // ------------------------------------------------------------ Jay
    /** The car Jay would get into from where he stands, with the door side. */
    findEnterable(px, pz, maxDist) {
      let best = null;
      let bestD = maxDist || 3.2;
      const reach = maxDist || 3.2;
      for (const v of this.list) {
        if (v.wrecked || v.driver === 'player' || v.noEnter || v.puppet) continue; // (another player's car: stage 2/3)
        // (Too far for its doors or its flank to be in reach: no need to look closer.)
        const R = reach + v.hx + v.hz + Math.abs(v.doorX || 0) + Math.abs(v.doorZ || 0) + 2;
        if (Math.abs(v.pos.x - px) > R || Math.abs(v.pos.z - pz) > R) continue;
        if (v.speed > 5) continue;
        for (const side of v.doorSide ? [v.doorSide] : [1, -1]) {
          const d0 = this._doorPoint(v, side, 0.5, this._tmp);
          const d = Math.hypot(d0.x - px, d0.z - pz);
          if (d < bestD) {
            bestD = d;
            best = { v, side, x: d0.x, z: d0.z };
          }
        }
        // Anywhere along the car's flank is close enough too.
        const l = v.worldToLocal(px, pz, this._tmp2);
        if (Math.abs(l.z) < v.hz && Math.abs(l.x) < v.hx + 1.4) {
          const d = Math.abs(l.x) - v.hx;
          if (d < bestD) {
            bestD = d;
            const side = v.doorSide || (l.x >= 0 ? 1 : -1); // (an airliner: round to its one door)
            const d0 = this._doorPoint(v, side, 0.5, this._tmp);
            best = { v, side, x: d0.x, z: d0.z };
          }
        }
      }
      return best;
    }

    /** Where Jay stands to get in: beside the driver's door (a plane's cabin door can be elsewhere). */
    _doorPoint(v, side, out, into) {
      const lx = v.doorX !== undefined ? v.doorX + out - 0.5 : v.hx + out;
      return v.localToWorld(side * lx, v.doorZ !== undefined ? v.doorZ : v.hz * 0.1, into);
    }

    /** Start getting into a car (F). */
    beginEnter(target) {
      const p = this.player;
      const v = target.v;
      const occupied = v.driver === 'ai';
      this.entering = {
        v, side: target.side, t: 0, phase: 'walk', jacked: occupied,
        fromX: p.pos.x, fromZ: p.pos.z, toX: target.x, toZ: target.z,
      };
      p.frozen = true;
      p.enteringVehicle = true;
      if (p.parachute) p._endSky(); // (nothing of a skydive left on him aboard)
      if (occupied) {
        v.controller = v.controller && v.controller.onJacked ? v.controller.onJacked(v) || null : null;
        v.input.accel = 0;
        v.input.handbrake = 1;
      }
      v.wake();
      if (this.entry) this.entry.begin(this.entering);
      VH.events.emit('vehicle:enterStart', { v, jacked: occupied });
    }

    _enterStep(dt) {
      const e = this.entering;
      const p = this.player;
      const v = e.v;
      // Cut short: the car is gone, or Jay is down or being arrested.
      if (v.removed || v.wrecked || p.state === 'dead' || p.state === 'knocked' || this.game._arresting) {
        this.entering = null;
        p.frozen = false;
        p.enteringVehicle = false;
        if (this.entry) this.entry.abort(e);
        return;
      }
      if (this.entry) {
        const done = this.entry.step(e, dt);
        this.entry.apply(e);
        if (done) this._finishEnter();
        return;
      }
      e.t += dt;
      // Keep the target door where the car is now.
      const door = this._doorPoint(v, e.side, 0.45, this._tmp);
      if (e.phase === 'walk') {
        const k = smoothstep(0, 0.32, e.t);
        p.pos.x = lerp(e.fromX, door.x, k);
        p.pos.z = lerp(e.fromZ, door.z, k);
        p.heading = Math.atan2(v.pos.x - p.pos.x, v.pos.z - p.pos.z);
        if (e.t >= 0.32) {
          e.phase = e.jacked ? 'jack' : 'in';
          e.t = 0;
          VH.events.emit('vehicle:door', { v, open: true });
          if (e.jacked) VH.events.emit('vehicle:jack', { v, side: e.side, x: door.x, z: door.z });
        }
      } else if (e.phase === 'jack') {
        if (e.t >= 0.75) {
          e.phase = 'in';
          e.t = 0;
        }
      } else if (e.phase === 'in') {
        if (e.t >= 0.22) this._finishEnter();
      }
    }

    _finishEnter() {
      const e = this.entering;
      const p = this.player;
      const v = e.v;
      this.entering = null;
      if (this.entry) this.entry.end(e);
      p.frozen = false;
      p.enteringVehicle = false;
      p.vehicle = v;
      p.state = 'vehicle';
      p.model.setVisible(false);
      v.driver = 'player';
      v.controller = null;
      v.plow = false; // whatever it was running from, it's Jay's car now
      v.role = 'player';
      v.persistent = true;
      v.sleeping = false;
      v.input.handbrake = 0;
      if (v.spot) {
        v.spot.vehicle = null;
        v.spot.used = true;
        v.spot = null;
      }
      if (!this.entry) VH.events.emit('vehicle:door', { v, open: false }); // else the door thunks shut as it closes
      VH.events.emit('vehicle:enter', { v, jacked: e.jacked });
    }

    /** Get out (F: byKey). Bails out when moving fast. */
    exitVehicle(byKey) {
      const p = this.player;
      if (p.passengerOf) return this.game.mp.world.exitPassenger(); // (Multiplayer: out of someone else's car, without touching it)
      const v = p.vehicle;
      if (!v) return false;
      const ph = this.physics;
      // Out of an aircraft in the air: jump, and the parachute opens. With F high up, first he gets up, opens the
      // door and leaps (player.js's door beat, filmed by skycine.js); F again, or any other way out, is at once.
      if (v.flying && v.pos.y - ph.groundHeight(v.pos.x, v.pos.z, v.pos.y + 0.5) > 4) {
        if (p.doorBeat) {
          if (this.game.skyCine) this.game.skyCine.skip(); // (as any key: out at once, the camera gliding back)
          return p.doorBeat ? p.leapNow() : true;
        }
        if (byKey && this.game.skyCine && this.game.skyCine.doorBeat(v)) return true;
        return this._jumpOut(v);
      }
      if (p.doorBeat) p.endDoorBeat(false); // (landed meanwhile: an ordinary getting out)
      const fast = v.speed > 9;
      // Find a free spot: driver door, passenger door, behind, on the roof.
      // (A boat brings its own: up onto a jetty or a quay beside it, a step higher than its deck: vehicles/boats.js.)
      const tries = v.exitTries || [[v.hx + 0.75, 0.2], [-(v.hx + 0.75), 0.2], [v.hx + 0.75, -v.hz * 0.6], [0, -(v.hz + 0.9)], [0, v.hz + 0.9]];
      const rise = v.exitRise || 1.2;
      let spot = null;
      for (const [lx, lz] of tries) {
        const w = v.localToWorld(lx, lz, {});
        const g = ph.groundHeight(w.x, w.z, v.pos.y + rise);
        if (Math.abs(g - v.pos.y) > rise) continue;
        if (ph.overlaps(w.x, w.z, 0.3, g + 0.3, g + 1.7)) continue;
        spot = { x: w.x, z: w.z, y: g, side: lz > 0.1 ? Math.sign(lx) : 0 };
        break;
      }
      // Out on deep water (a boat on the bay, a car going under): over the side into the water, swimming (swim.js).
      let swim = null;
      if (!spot && p.swim && VH.Water) {
        const wy = VH.Water.surface(v.pos.x, v.pos.z);
        if (wy !== null && VH.Water.depth(v.pos.x, v.pos.z) > 1.3) {
          for (const sd of [1, -1]) {
            const w = v.localToWorld(sd * (v.hx + 0.65), 0, {});
            if (VH.Water.surface(w.x, w.z) === null || ph.overlaps(w.x, w.z, 0.3, wy - 1, wy + 0.6)) continue;
            swim = { x: w.x, z: w.z, y: wy - 1.3 };
            break;
          }
          if (!swim) swim = { x: v.pos.x, z: v.pos.z, y: wy - 1.3 };
        }
      }
      if (!spot) spot = swim || { x: v.pos.x, z: v.pos.z, y: v.pos.y + v.height + 0.05 };
      p.vehicle = null;
      v.driver = null;
      v.input.accel = 0;
      v.input.steer = 0;
      v.input.boost = 0;
      v.input.handbrake = fast ? 0 : 1;
      v.horn = false;
      v.role = 'abandoned';
      // Kept only while a job needs it (or it's a reward); otherwise it streams
      // out like any other abandoned car once Jay is far away (the last one he
      // drove is still kept by the traffic system).
      v.persistent = !!(v.missionOwned || v.keep);
      p.state = 'ground';
      p.model.setVisible(true);
      p.teleport(spot.x, spot.z, v.yaw + (fast ? 0 : Math.PI / 2), spot.y);
      if (swim) {
        p.pos.y = spot.y;
        p.prevPos.copy(p.pos);
        p.swim.enter(v.kind === 'boat' ? 'boat' : 'sink');
        p.vel.x = v.vel.x * 0.35;
        p.vel.z = v.vel.z * 0.35;
        VH.events.emit('vehicle:door', { v, open: true });
        VH.events.emit('vehicle:exit', { v, bail: false, water: true });
        return true;
      }
      if (fast) {
        // Bail out: tumble clear of the car, carrying some of its speed.
        p.vel.x = v.vel.x * 0.45 + Math.cos(v.yaw) * 3;
        p.vel.z = v.vel.z * 0.45 - Math.sin(v.yaw) * 3;
        p.vel.y = 3;
        p.grounded = false;
        p.state = 'air';
        p.knock(Math.min(35, v.speed * 1.2), 'bail');
      }
      VH.events.emit('vehicle:door', { v, open: true });
      if (this.entry && !fast) this.entry.exitDoor(v, spot.side || 1);
      VH.events.emit('vehicle:exit', { v, bail: fast });
      return true;
    }

    /** Jay leaves a flying aircraft mid-air: it flies on without him. */
    _jumpOut(v) {
      const p = this.player;
      p.vehicle = null;
      v.driver = null;
      v.input.accel = 0;
      v.input.steer = 0;
      v.input.boost = 0;
      v.horn = false;
      v.role = 'abandoned';
      v.persistent = !!(v.missionOwned || v.keep);
      // (Out of the door he went through in the door beat, or the left one; beside it along the aircraft, as he is drawn
      // diving out of it after the beat, and out of an airliner always: its front door is well ahead of its low wing, not
      // by the middle of it. Its wing, engines and gear pass over him only once he has dropped clear under them, as the
      // air takes less of its speed off him at once: models/albatross.js wing.)
      const db = p.doorBeat && p.doorBeat.v === v ? p.doorBeat : null;
      const ds = db ? db.side : 1;
      const lowWing = !!(VH.AircraftDefs && VH.AircraftDefs[v.type] && VH.AircraftDefs[v.type].wing);
      const dz = db ? db.sill.z : lowWing && v.air && v.air.doorZ !== undefined ? v.air.doorZ : 0;
      const side = v.localToWorld(ds * (v.hx + 1.6 + (db ? db.reach : 0)), dz, {}); // (reach: past stub wings)
      p.state = 'air';
      p.grounded = false;
      p.model.setVisible(true);
      p.pos.set(side.x, v.pos.y - 1, side.z);
      p.prevPos.copy(p.pos);
      const keep = lowWing ? 0.8 : 0.35;
      p.vel.set(v.vel.x * keep, Math.min(2, v.vel.y * 0.35), v.vel.z * keep);
      p.heading = p.prevHeading = v.yaw;
      p._fallStartY = p.pos.y;
      if (p.openParachute) p.openParachute();
      if (!(p.doorBeat && p.doorBeat.clunk)) VH.events.emit('vehicle:door', { v, open: true }); // (the beat opened it)
      VH.events.emit('vehicle:exit', { v, bail: true, air: true, side: ds });
      return true;
    }

    // ------------------------------------------------------ parked cars
    _buildParkingSpots() {
      const spots = (this.spots = []);
      const net = this.net;
      for (const r of net.roads) {
        if (!r.parking) continue;
        const cuts = [r.from];
        for (const j of r.junctions) {
          const c = VH.RoadNet.junctionAlong(r, j);
          const h = VH.RoadNet.junctionHalf(r, j);
          cuts.push(c - h, c + h);
        }
        cuts.push(r.to);
        for (let i = 0; i + 1 < cuts.length; i += 2) {
          const a0 = cuts[i];
          const a1 = cuts[i + 1];
          for (const dir of [1, -1]) {
            for (let a = a0 + 15; a < a1 - 15; a += 6.6) {
              const h = VH.math.hash2(Math.round(a * 10) + dir * 7, Math.round(r.coord) * 13 + (r.axis === 'z' ? 1 : 2));
              if (h > 0.34) continue;
              const p = net.parkingPoint(r, dir, a);
              // Keep clear of hydrants' kerbs and driveways: a second hash thins clumps.
              spots.push({
                x: p.x, z: p.z, heading: p.heading, road: r,
                type: weightedPick(PARKED_TYPES, VH.math.hash2(Math.round(a * 3), Math.round(r.coord) + 99)),
                seed: Math.floor(h * 1e6), vehicle: null, used: false,
              });
            }
          }
        }
      }
    }

    /** Kerbside spots that always hold the same car (after fleet.js and bikes.js have picked theirs). */
    _specialSpots() {
      // By Mercy General on Cypress Parkway: always a white Peregrine, the fastest road car in the bay.
      let best = null;
      let bd = 12;
      for (const s of this.spots) {
        if (!s.road) continue;
        const d = Math.hypot(s.x + 378.6, s.z - 118);
        if (d < bd) {
          bd = d;
          best = s;
        }
      }
      if (best) {
        best.type = 'peregrine';
        best.color = 0xf2f2ee;
      }
    }

    _streamParked(focusX, focusZ) {
      let active = 0;
      for (const v of this.list) if (v.role === 'parked' && !v.persistent) active++;
      // Despawn untouched parked cars far away.
      for (let i = this.list.length - 1; i >= 0; i--) {
        const v = this.list[i];
        if (v.role !== 'parked' || v.persistent) continue;
        const d = Math.hypot(v.pos.x - focusX, v.pos.z - focusZ);
        if (d > 150) {
          this.remove(v);
          active--;
        }
      }
      if (active >= 18) return;
      const cand = [];
      for (const s of this.spots) {
        if (s.vehicle || s.used) continue;
        const d = Math.hypot(s.x - focusX, s.z - focusZ);
        if (d < 105) cand.push([d, s]);
      }
      cand.sort((a, b) => a[0] - b[0]);
      for (const [d, s] of cand) {
        if (active >= 18) break;
        if (d < 30 && this.game.isVisible && this.game.isVisible(s.x, 1, s.z, 3)) continue; // don't pop in under Jay's nose
        if (this.list.some((o) => Math.hypot(o.pos.x - s.x, o.pos.z - s.z) < 4)) continue; // a car left on the spot: not another inside it
        const v = this.spawn(s.type, s.x, s.z, s.heading, { seed: s.seed, color: s.color, sleeping: true, role: 'parked' });
        v.role = 'parked';
        v.spot = s;
        s.vehicle = v;
        active++;
      }
    }

    /**
     * A vehicle that always waits at a spot: the planes at the airport, the
     * tanks and jets at the fort. spot = { type, x, z, yaw, y?, color?, r?,
     * onSpawn?(v) }. Taken, wrecked or cleared away (a respawn, a new game),
     * a fresh one appears there as soon as nobody is looking.
     */
    addFixedSpot(spot) {
      spot.v = null;
      this.fixedSpots.push(spot);
      return spot;
    }

    _streamFixed(fx, fz) {
      const mp = this.game.mp && this.game.mp.active ? this.game.mp : null;
      for (const s of this.fixedSpots) {
        const v = s.v;
        const r = s.r || 8;
        // (Online it may be another player's, left by the spot: it stays theirs, and F asks them for it: mp-world.js.)
        if (v && !v.removed && !v.wrecked && Math.hypot(v.pos.x - s.x, v.pos.z - s.z) < r * 3) {
          s._owed = false;
          continue;
        }
        const d = Math.hypot(s.x - fx, s.z - fz);
        // Fresh (the world was just reset: a new game, Continue, online or Outbreak, under the fade): straight back,
        // unless Jay stands on the spot itself; then it is owed, and comes as soon as he steps off it, even in view
        // (else it would wait until he wandered off, and the boat he saved beside would be missing). Otherwise only
        // where nobody near is looking.
        if (this._fresh > 0 || s._owed) {
          if (this._onFootprint(s, fx, fz)) {
            if (this._fresh > 0) s._owed = true;
            continue;
          }
        } else {
          if (d < 25 || (d < 160 && this.game.isVisible(s.x, (s.y || 0) + 2, s.z, r))) continue;
          if (mp && mp.spotWatched(s)) continue; // nor any other player
        }
        if (v && !v.removed) {
          // A wreck on the spot is cleared away; one driven off is left where it is,
          // and from now on comes and goes like any other abandoned vehicle.
          if (v.wrecked && v !== this.player.vehicle && !v.puppet) this.remove(v);
          else if (v !== this.player.vehicle && v !== this.lastPlayerCar && !v.puppet) {
            v.keep = false;
            v.persistent = !!v.missionOwned;
          }
        }
        if (this.list.some((o) => !o.removed && (o !== v || o.puppet) && Math.hypot(o.pos.x - s.x, o.pos.z - s.z) < r)) continue;
        const nv = this.spawn(s.type, s.x, s.z, s.yaw || 0, { color: s.color, persistent: true, sleeping: true, role: 'parked', y: s.y });
        nv.keep = true;
        nv.fixedSpot = s;
        if (s.onSpawn) s.onSpawn(nv);
        s.v = nv;
        s._owed = false;
      }
    }

    /**
     * Is (x, z) inside where a fixed spot's vehicle would stand (its length and width, a little more)? A moored boat's
     * only counts in the water: Jay on the pontoon or quay beside it (the edge he stands on to board) is not on it.
     */
    _onFootprint(s, x, z) {
      const T = VH.CarModels && VH.CarModels.TYPES[s.type];
      if (T && T.kind === 'boat' && VH.Water) {
        const p = this.player;
        const wy = VH.Water.surface(x, z);
        if (p && p.state !== 'swim' && wy !== null && p.pos.y > wy + 0.25) return false;
      }
      const hz = (T && T.length ? T.length / 2 : 3) + 0.6;
      const hx = (T && T.width ? T.width / 2 : 1.5) + 0.6;
      const dx = x - s.x;
      const dz = z - s.z;
      const c = Math.cos(s.yaw || 0);
      const n = Math.sin(s.yaw || 0);
      return Math.abs(dx * n + dz * c) < hz && Math.abs(dx * c - dz * n) < hx;
    }

    // ------------------------------------------------------------- frame
    update(dt, alpha, focus) {
      if (this.entry) this.entry.update(dt);
      if (this.eject) this.eject.update(dt);
      this._streamTimer -= dt;
      if (this._fresh > 0) this._fresh -= dt;
      if (this._streamTimer <= 0) {
        this._streamTimer = 0.5;
        this._streamParked(focus.x, focus.z);
        this._streamFixed(focus.x, focus.z);
      }
      const night = this.game.environment.shared.uWindowGlow.value;
      const cam = this.game.renderer.camera.position;
      const fog = this.game.scene.fog;
      const fogFar = fog && fog.density ? 2.0 / fog.density : Infinity;
      const lodScale = this.game.renderer.detailScale ? this.game.renderer.detailScale() : 1;
      for (const v of this.list) {
        v.updateVisual(dt, alpha, night);
        const d = Math.hypot(v.renderPos.x - cam.x, v.renderPos.z - cam.z);
        // Shadows: every part close by, the body alone further out (2 / 1: a car model; others cast whole), none past 70 m.
        const cast = d < 25 ? 2 : d < 70 ? 1 : 0;
        if (cast !== v._castShadow) {
          v._castShadow = cast;
          v.model.setShadows(cast);
        }
        // Past 70 m a car's trim and wheels are one mesh (CarModel.setFar): 3 draw calls, not 7. Past CAR_LOD
        // (fewer pixels: nearer, at the same size on screen) the low-detail build of the car, a quarter of the triangles.
        const far = d >= CAR_LOD * lodScale ? 2 : d >= 70 ? 1 : 0;
        if (far !== v._far && v.model.setFar) {
          v.model.setFar(far);
          v._far = v.model._isFar || 0; // (the level it took: 1 until the low-detail build is ready)
        }
        // Out of sight in the haze: past 200 times its length (four pixels long) or where the world's chunks
        // stop (98% fog), a vehicle is not drawn. Only undone here if hidden here (other code hides models too).
        const gone = d > Math.min(fogFar, 400 * (v.hz || 2.5)) && v !== this.player.vehicle;
        const root = v.model.root;
        if (gone !== !!v._hazeHidden && root) {
          if (gone && root.visible) {
            root.visible = false;
            v._hazeHidden = true;
          } else if (!gone) {
            if (!root.visible) root.visible = true;
            v._hazeHidden = false;
          }
        }
      }
    }

    _releaseVoices(v) {
      const vo = this.voices.get(v.id);
      if (!vo) return;
      for (const k of Object.keys(vo)) if (vo[k] && vo[k].stop) vo[k].stop();
      this.voices.delete(v.id);
    }

    /** Remove every non-persistent car (new game, quit to title). */
    clear(all) {
      if (this.entering && this.entry) this.entry.abort(this.entering);
      if (this.eject) this.eject.stop();
      this._clearing = true;
      for (let i = this.list.length - 1; i >= 0; i--) {
        const v = this.list[i];
        if (all || !v.persistent) this.remove(v);
      }
      this._clearing = false;
      for (const s of this.spots) {
        s.used = !!s.blocked; // (a driveway, a gate, a fixed spot's kerb: never parked in)
        s.vehicle = null;
      }
      // The planes, tanks and moored boats were cleared too: each spot fills again on the next stream, whoever
      // is looking (the world is reset under a fade), not only once Jay has wandered off and looked away.
      if (all) {
        for (const s of this.fixedSpots) s.v = null;
        this._fresh = 2; // (seconds: the fade and the title card)
        this._streamTimer = 0;
      }
      this.nitro = 0.6;
    }
  }

  VehicleSystem.SMASH = SMASH;
  VH.VehicleSystem = VehicleSystem;
})();
