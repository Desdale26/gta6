/*
 * police.js — the Vicehaven Police Department and the heat you draw.
 *
 * Heat 0–5. Crimes seen by an officer raise it at once; crimes seen only by
 * bystanders get phoned in a few seconds later (sometimes). While you're
 * hot, patrol units hunt you on the road network and switch to direct
 * pursuit (with ramming and PIT attempts) when they have you in sight.
 * From 3 there are roadblocks and armed officers; from 4 the helicopter.
 *
 * When a crime is phoned in, the police know where you are for a while
 * (the callers keep watching), so units come straight for you.
 * Losing them: break line of sight. A search zone appears around where
 * you were last seen; get out of it and stay unseen until the pips stop
 * flashing. Stopping near a unit gets you arrested.
 *
 * Dispatch talks over the radio (subtitles, and the browser's own voice
 * if the player allows it), using real street names.
 *
 * Up a tower in a roof lift (skysports.js) with them after him: dispatch
 * says which tower, officers climb out of the roof's stair hatch a few
 * seconds later and the helicopter comes up over it (RoofChase, below).
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp, lerp, smoothstep } = VH.math;

  const UNITS = [0, 2, 3, 4, 5, 6];
  const SIGHT = [0, 62, 70, 78, 86, 95];
  const EVADE_TIME = [0, 7, 10, 12, 14, 16];
  const SEARCH_R = [0, 85, 110, 135, 150, 165];
  // After a call comes in, how long the police know where Jay is (callers keep
  // reporting where the car went) before they have to find him themselves.
  const FIX_TIME = [0, 12, 14, 16, 18, 20];
  // The helicopter: how far out it can pick Jay up, how far it keeps him
  // once it has him, and how fast it flies (a fast car can outrun it).
  const HELI_ACQUIRE = 70;
  const HELI_KEEP = 115;
  const HELI_SPEED = 25; // 90 km/h: at 100 km/h+ a car slowly pulls away from it
  const HELI_FUEL = 75; // seconds over the city before it goes back to refuel...
  const HELI_REFUEL = 40; // ...and how long until the next one is up

  // Up a roof lift wanted (RoofChase): the officers come up the stairs ROOF.delay s after him (by heat), one every ROOF.gap s
  // up to ROOF.cops, each ROOF.climb s up the hatch ladder; while he is within ROOF.area m of where the lift let him out and no
  // more than ROOF.drop m below it, they know where he is. Off the edge, the people below watch the jumper for ROOF.spotted s;
  // once he has been gone ROOF.back s the officers still up there go back down the hatch.
  const ROOF = { delay: [0, 9, 8, 7, 6.5, 6], gap: 0.9, cops: [0, 2, 2, 3, 4, 5], climb: 0.9, area: 45, drop: 40, spotted: 6, back: 8 };

  const COP_LOOK = { skin: 0xc68c64, hair: 0x16110d, top: 0x1c2a4a, trim: 0x1c2a4a, shirt: 0x2a3b61, bottom: 0x141c30, shoes: 0x0e0e0e, cap: true, longHair: false, height: 1.02, build: 1.05 };

  // ------------------------------------------------------ pursuit driver
  class PursuitDriver {
    constructor(police, v) {
      this.police = police;
      this.game = police.game;
      this.lane = new VH.LaneDriver(this.game.traffic, { aggressive: true, speedMul: 1.35, ignoreRed: true, gap: 0.8, uturns: true });
      this.lane.maxSpeed = 32;
      this.mode = 'road';
      this._routeT = 0;
      this._stuckT = 0;
      this._reverseT = 0;
      this._feel = 0;
      this._avoid = 0;
      this.deployed = false;
      this.v = v;
      this._planned = null;
      // Head for Jay from the first junction on (the turns queued at the start count too).
      const t = this.game.player.inVehicle ? this.game.player.vehicle.pos : this.game.player.pos;
      this.lane.destination = { x: t.x, z: t.z };
      const lp = this.game.roadnet.nearestLane(v.pos.x, v.pos.z, v.yaw);
      if (lp) this.lane.initAt(lp);
      this._planned = { x: t.x, z: t.z };
    }

    onBump(v, other, speed) {
      if (!other || other.driver !== 'player') return;
      // One collision is one crime: contact lasts several steps, and each step
      // rolled the 25% extra star (heat 2 to 5 in half a second, d01).
      // And only his doing counts: a patrol car ramming, boxing in or PITting
      // him isn't him hitting a cop (each of their shoves was a 25% extra
      // star, so a two-star chase climbed to four on its own, d01).
      if (other.pos && other.vel) {
        const dx = other.pos.x - v.pos.x;
        const dz = other.pos.z - v.pos.z;
        const d = Math.hypot(dx, dz) || 1;
        if ((v.vel.x * dx + v.vel.z * dz) / d >= -(other.vel.x * dx + other.vel.z * dz) / d) return;
      }
      const t = this.game.time;
      if (t - (this._hitT ?? -9) < 1.5) return;
      this._hitT = t;
      this.police.crime('hitCop', v.pos.x, v.pos.z, speed);
    }

    onJacked() {
      return null;
    }

    update(v, dt) {
      const pol = this.police;
      const game = this.game;
      const p = game.player;
      const tgt = p.inVehicle ? p.vehicle : p;
      const tx = tgt.pos.x;
      const tz = tgt.pos.z;
      const dist = Math.hypot(tx - v.pos.x, tz - v.pos.z);
      v.siren = pol.level > 0;
      v.lightsOn = true;
      if (pol.level === 0) {
        // Called off: cruise normally and fade away.
        this.lane.maxSpeed = 14;
        this.lane.aggressive = false;
        this.lane.ignoreRed = false;
        this.lane.destination = null;
        this.lane.update(v, dt);
        return;
      }
      const seen = pol.seen && dist < SIGHT[pol.level] + 40;
      // Up on a roof or high in the air on foot (a roof lift, a BASE jump): nothing to drive at; the roads to under him, and wait there.
      // (Not under a lit jetpack: hovering over them he is in pistol range, so officers still get out and shoot, as on the street.)
      const above = !p.inVehicle && !(p.jet && p.jet.lit) && tgt.pos.y - v.pos.y > 8;
      const direct = seen && dist < 55 && !above;
      if (above && seen && dist < 30) {
        v.input.accel = v.vF > 0.5 ? -1 : 0;
        v.input.steer = 0;
        v.input.handbrake = v.speed < 1 ? 1 : 0;
        return;
      }
      // On foot and close: stop and send officers out.
      if (!p.inVehicle && dist < 22 && seen) {
        v.input.accel = v.vF > 0.5 ? -1 : 0;
        v.input.steer = 0;
        v.input.handbrake = v.speed < 1 ? 1 : 0;
        if (!this.deployed && v.speed < 2) {
          this.deployed = true;
          pol.deployOfficers(v, pol.level >= 3 ? 2 : 1);
        }
        return;
      }
      if (this._reverseT > 0) {
        this._reverseT -= dt;
        v.input.accel = -0.8;
        v.input.steer = this._revSteer;
        v.input.handbrake = 0;
        return;
      }
      if (!direct) {
        // Navigate the roads toward the player (or the search zone).
        this._routeT -= dt;
        if (this._routeT <= 0) {
          this._routeT = 1;
          const goal = pol.seen ? { x: tx + tgt.vel.x * 2, z: tz + tgt.vel.z * 2 } : pol.searchArea ? { x: pol.searchArea.x + (Math.random() - 0.5) * pol.searchArea.r, z: pol.searchArea.z + (Math.random() - 0.5) * pol.searchArea.r } : { x: tx, z: tz };
          this.lane.destination = goal;
          this.lane.maxSpeed = pol.seen ? 36 : 22;
          // On his tail they drive well over the limit; searching, a little over.
          this.lane.speedMul = pol.seen ? 2.0 : 1.35;
          // Off the road after a direct chase: get back on it.
          const lp = game.roadnet.nearestLane(v.pos.x, v.pos.z, v.yaw);
          if (lp && lp.dist > 6) this.lane.initAt(lp);
          // The target has moved: choose the turns ahead again (a U-turn at the next junction if he's behind).
          if (!this._planned || Math.hypot(goal.x - this._planned.x, goal.z - this._planned.z) > 20) {
            this.lane.replan();
            this._planned = { x: goal.x, z: goal.z };
          }
        }
        this.lane.update(v, dt);
        this.mode = 'road';
        this._checkStuck(v, dt);
        return;
      }
      // Direct pursuit: aim at where the target will be.
      this.mode = 'direct';
      const closing = Math.max(8, v.speed - (tgt.vel.x * v.forwardX + tgt.vel.z * v.forwardZ) + 6);
      const lead = clamp(dist / closing, 0, 1.3);
      let ax = tx + tgt.vel.x * lead;
      let az = tz + tgt.vel.z * lead;
      // PIT: at high heat, aim at the rear quarter of the car.
      if (p.inVehicle && pol.level >= 3 && dist < 14 && tgt.speed > 8) {
        const side = (v.id % 2 ? 1 : -1) * tgt.hx;
        const back = -tgt.hz * 0.7;
        ax = tgt.pos.x + Math.cos(tgt.yaw) * side + Math.sin(tgt.yaw) * back;
        az = tgt.pos.z - Math.sin(tgt.yaw) * side + Math.cos(tgt.yaw) * back;
      }
      const l = v.worldToLocal(ax, az, this._l || (this._l = {}));
      let angle = Math.atan2(l.x, Math.max(0.1, l.z));
      if (l.z < 0) angle = l.x >= 0 ? 1.2 : -1.2;
      // Feelers against walls.
      this._feel -= dt;
      if (this._feel <= 0) {
        this._feel = 0.1;
        this._avoid = this._feelers(v);
      }
      angle += this._avoid;
      let steer = clamp(angle / 0.5, -1, 1);
      let accel = 1;
      if (Math.abs(angle) > 1.1 && v.speed > 12) accel = -0.4;
      // Box in a stopped car instead of bouncing off it: braking in time to
      // pull up beside it (from 9 m out the unit hit it at full speed: 260
      // off a story car, and the cruiser itself went up).
      if (tgt.speed < 2 && v.vF > Math.sqrt(2 * 7 * Math.max(0, dist - 8)) + 1) accel = -1;
      else if (tgt.speed < 2 && dist < 9) accel = v.vF > 1 ? -1 : 0;
      // One and two stars: they chase and lean on him, they don't torpedo him.
      // Closing at full pursuit speed was the 650 cap (260 off a story car, two
      // rams and d01's Drifter was gone); the hard stuff (PIT above) is for three up.
      if (p.inVehicle && pol.level <= 2) {
        const closingNow = ((v.vel.x - tgt.vel.x) * (tx - v.pos.x) + (v.vel.z - tgt.vel.z) * (tz - v.pos.z)) / Math.max(dist, 0.1);
        const allowed = Math.sqrt(100 + 12 * Math.max(0, dist - v.hz - tgt.hz - 0.5));
        if (closingNow > allowed + 2) accel = -1;
        else if (closingNow > allowed) accel = Math.min(accel, 0);
      }
      v.input.steer = steer;
      v.input.accel = accel;
      v.input.handbrake = Math.abs(angle) > 1.3 && v.speed > 8 ? 1 : 0;
      v.input.boost = 0;
      // Rubber band a little so units don't fall hopelessly behind.
      v.topSpeedBoost = dist > 40 ? 1.12 : 1;
      this._checkStuck(v, dt);
    }

    _feelers(v) {
      const ph = this.game.physics;
      const y = v.pos.y + 0.7;
      const len = 7 + v.speed * 0.7;
      let push = 0;
      for (const [a, w] of [[-0.45, 1], [0.45, -1], [0, 0]]) {
        const yaw = v.yaw + a;
        const dx = Math.sin(yaw);
        const dz = Math.cos(yaw);
        const hit = ph.raycast(v.pos.x + dx * v.hz, y, v.pos.z + dz * v.hz, dx, 0, dz, len, { flags: VH.COLLIDE.SOLID, ground: false });
        if (!hit) continue;
        const k = 1 - hit.t / len;
        if (w === 0) push += (this._lastPush >= 0 ? 0.6 : -0.6) * k;
        else push += w * 0.7 * k; // a wall on the left pushes right, and the other way round
      }
      this._lastPush = push;
      return clamp(push, -0.9, 0.9);
    }

    _checkStuck(v, dt) {
      if (v.speed < 1 && v.input.accel > 0.3) this._stuckT += dt;
      else this._stuckT = Math.max(0, this._stuckT - dt);
      if (this._stuckT > 1.6) {
        this._stuckT = 0;
        this._reverseT = 1.1;
        this._revSteer = -Math.sign(v.input.steer || 1);
      }
    }
  }

  // ---------------------------------------------------- officers on foot
  class OfficerBrain {
    constructor(police, car) {
      this.police = police;
      this.car = car;
      this._fireT = 1 + Math.random();
      this._strafe = Math.random() < 0.5 ? 1 : -1;
      this._strafeT = 0;
    }

    expired(a, d) {
      return (this.police.level === 0 && d > 60) || d > 200 || (a.dead && a.deadTime > 30);
    }

    update(a, dt) {
      const pol = this.police;
      const game = pol.game;
      const p = game.player;
      if (a.dead) return;
      const tgt = p.inVehicle ? p.vehicle : p;
      const dx = tgt.pos.x - a.pos.x;
      const dz = tgt.pos.z - a.pos.z;
      const d = Math.hypot(dx, dz);
      const face = Math.atan2(dx, dz);
      if (pol.level === 0) {
        // Stand down: walk back to the car and vanish.
        a.anim.aim = 0;
        a.moveSpeed = 1.3;
        if (this.car && !this.car.removed) a.heading = VH.math.dampAngle(a.heading, Math.atan2(this.car.pos.x - a.pos.x, this.car.pos.z - a.pos.z), 5, dt);
        return;
      }
      const armed = pol.level >= 3 || pol.playerArmed;
      // (In range counting the height too: not at a man on a roof from the street, nor from a roof at one far below. A lit jetpack
      // over their heads is fair game at the street's range.)
      const rise = p.jet && p.jet.lit ? 0 : tgt.pos.y - a.pos.y;
      if (armed && Math.hypot(d, rise) < 32 && pol.canSee(a.pos.x, a.pos.y + 1.5, a.pos.z)) {
        // Shoot from where they stand, sidestepping now and then.
        a.heading = VH.math.dampAngle(a.heading, face, 8, dt);
        a.anim.aim = 1;
        a.anim.weaponPose = 'pistol';
        this._strafeT -= dt;
        if (this._strafeT <= 0) {
          this._strafeT = 1.5 + Math.random() * 2;
          this._strafe = -this._strafe;
        }
        a.moveSpeed = d > 14 ? 2.2 : 0;
        if (d < 14) {
          a.pos.x += Math.cos(face) * this._strafe * 1.4 * dt;
          a.pos.z -= Math.sin(face) * this._strafe * 1.4 * dt;
        }
        this._fireT -= dt;
        if (this._fireT <= 0) {
          this._fireT = 0.55 + Math.random() * 0.7;
          if (game.combat) game.combat.npcFire(a, tgt, 'pistol');
        }
        return;
      }
      // Chase to arrest. (He is in the water: they wait at its edge, crowd.js keeps them out of their depth.)
      a.anim.aim = 0;
      a.heading = VH.math.dampAngle(a.heading, face, 7, dt);
      a.moveSpeed = d > 2 ? 5.4 : 0;
      if (p.state === 'swim' && a.blocked > 0.2) a.moveSpeed = 0;
      a.anim.sprint = d > 4;
      a.anim.handsUp = 0;
    }
  }

  // ------------------------------------------------- officers on a roof
  /** One who came up a tower's stair hatch after Jay (RoofChase): chases, cuffs and shoots as on the street, never off the edge. */
  class RoofOfficerBrain extends OfficerBrain {
    constructor(police, run) {
      super(police, null);
      this.run = run;
      this.safe = null;
      this.leaving = 0;
    }

    expired(a, d) {
      if (a.dead) return a.deadTime > 30;
      // (Sent back down and stuck short of the hatch: gone once nobody is looking.)
      return d > 200 || (this.leaving > 20 && !this.police.game.isVisible(a.pos.x, a.pos.y + 1, a.pos.z, 1.2));
    }

    update(a, dt) {
      if (a.dead) return;
      const run = this.run;
      if (run.leave || this.police.level === 0) {
        // He has gone (or they have stood down): back to the hatch and down it.
        this.leaving += dt;
        const H = run.H;
        const dx = H.x - a.pos.x;
        const dz = H.z - a.pos.z;
        const d = Math.hypot(dx, dz);
        a.anim.aim = 0;
        a.anim.sprint = false;
        a.heading = VH.math.dampAngle(a.heading, Math.atan2(dx, dz), 6, dt);
        a.moveSpeed = d > 0.45 ? 2.2 : 0;
        if (d < 0.6) this.police.roof.down(a, H);
      } else super.update(a, dt);
      this._edge(a);
    }

    /** Never off the edge: no step towards a drop, and back to the last bit of roof if a sidestep or a shove put him over it. */
    _edge(a) {
      const ph = this.police.game.physics;
      const under = ph.groundHeight(a.pos.x, a.pos.z, a.pos.y + 0.5);
      if (under < a.pos.y - 1 && this.safe) {
        a.pos.set(this.safe.x, this.safe.y, this.safe.z);
        a.vel.x = a.vel.z = 0;
        a.moveSpeed = 0;
        return;
      }
      // (On his feet on a sloping roof as he sidesteps: the crowd only follows the ground under someone walking.)
      if (under > a.pos.y - 1) a.pos.y = under;
      if (!this.safe) this.safe = { x: 0, y: 0, z: 0 };
      this.safe.x = a.pos.x;
      this.safe.y = a.pos.y;
      this.safe.z = a.pos.z;
      if (!(a.moveSpeed > 0)) return;
      // (Probed from over head height ahead: up a sloping roof the ground in front is higher than his feet.)
      const look = 1.2 + a.moveSpeed * 0.25;
      const ax = a.pos.x + Math.sin(a.heading) * look;
      const az = a.pos.z + Math.cos(a.heading) * look;
      if (ph.groundHeight(ax, az, a.pos.y + look + 0.5) < a.pos.y - 2.5) {
        a.moveSpeed = 0;
        a.vel.x = a.vel.z = 0;
        a.anim.sprint = false;
      }
    }
  }

  /**
   * The roof lifts with the police after him (skysports.js _ride → liftUp): dispatch says which tower he went up; ROOF.delay
   * seconds after him officers climb out of the stair hatch behind where the lift lets him out (more at higher heat), and the
   * helicopter, if his heat has one up, comes up over the roof. Up there they know where he is: no losing them on a roof. Off
   * the edge it is the ordinary chase (the people below watch the jumper for a few seconds, then only the units and the
   * helicopter that can see him), so a long glide out of sight shakes them. The officers left up there go back down the hatch.
   * The hatches are on the roofs for good (a curb you can step onto, a lid that swings up as they climb out): three small meshes
   * for the frames and three for the lids, built once.
   */
  class RoofChase {
    constructor(police) {
      this.police = police;
      this.game = police.game;
      this.run = null;
      this.climbers = [];
      this.hatches = {};
      if (VH.SkySports && VH.SkySports.LIFTS && VH.GeometryBuilder) this._build(VH.SkySports.LIFTS);
    }

    /** A stair hatch on each lift's roof, a few metres behind where the lift lets him out (on its slope, on Ardent Tower). */
    _build(lifts) {
      const g = this.game;
      const ph = g.physics;
      const gb = new VH.GeometryBuilder();
      const steel = VH.col(0x6d747b);
      const dark = VH.col(0x07080a);
      const W = 0.75; // half its width, m
      const C = 0.35; // the curb's height
      gb.box(-W, -0.6, -W, W, C, -W + 0.12, steel);
      gb.box(-W, -0.6, W - 0.12, W, C, W, steel);
      gb.box(-W, -0.6, -W + 0.12, -W + 0.12, C, W - 0.12, steel);
      gb.box(W - 0.12, -0.6, -W + 0.12, W, C, W - 0.12, steel);
      gb.box(-W + 0.12, -0.6, -W + 0.12, W - 0.12, C - 0.04, W - 0.12, dark); // (the shaft, seen with the lid up)
      const frameGeo = gb.build();
      const lb = new VH.GeometryBuilder();
      lb.box(-W, 0, 0, W, 0.06, 2 * W, VH.col(0x8a9096), { bottom: true }); // (its underside is what you see with it up)
      lb.box(-W, 0.06, 2 * W - 0.18, W, 0.07, 2 * W - 0.06, VH.col(0xf2b705)); // (a yellow band along its front edge)
      lb.box(-0.25, 0.06, 2 * W - 0.42, 0.25, 0.12, 2 * W - 0.34, VH.col(0x2b2f36)); // (its handle)
      const lidGeo = lb.build();
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 });
      const up = new THREE.Vector3(0, 1, 0);
      const n = new THREE.Vector3();
      const q = new THREE.Quaternion();
      for (const L of lifts) {
        const R = L.roof;
        const y0 = ph.groundHeight(R.x, R.z, 400);
        const bx = -Math.sin(R.yaw);
        const bz = -Math.cos(R.yaw);
        let H = null;
        for (const back of [5, 6, 4, 7, 3.5]) {
          const x = R.x + bx * back;
          const z = R.z + bz * back;
          const y = ph.groundHeight(x, z, 400);
          if (Math.abs(y - y0) > 6 || ph.overlaps(x, z, 1.3, y + 0.1, y + 2)) continue;
          H = { x, y, z, id: L.id, open: 0, busy: 0 };
          break;
        }
        if (!H) continue;
        // On the roof's slope (the lid's hinge at the back, its front towards where he comes out of the lift).
        const s = 1;
        const gx = (ph.groundHeight(H.x + s, H.z, H.y + 3) - ph.groundHeight(H.x - s, H.z, H.y + 3)) / (2 * s);
        const gz = (ph.groundHeight(H.x, H.z + s, H.y + 3) - ph.groundHeight(H.x, H.z - s, H.y + 3)) / (2 * s);
        n.set(-gx, 1, -gz).normalize();
        q.setFromUnitVectors(up, n);
        const m = new THREE.Mesh(frameGeo, mat);
        m.name = 'roof hatch ' + L.id;
        m.position.set(H.x, H.y, H.z);
        // (Square to the axes, as its collider is: the nearest quarter turn to facing him.)
        const yaw = Math.round(Math.atan2(R.x - H.x, R.z - H.z) / (Math.PI / 2)) * (Math.PI / 2);
        m.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(up, yaw));
        m.castShadow = m.receiveShadow = true;
        const lid = new THREE.Mesh(lidGeo, mat);
        lid.position.set(0, C, -W);
        lid.castShadow = true;
        m.add(lid);
        m.updateMatrixWorld(true);
        g.scene.add(m);
        H.mesh = m;
        H.lid = lid;
        // A curb to step up onto, and the top they climb out onto (level with its middle). On a slope, in steps each no higher
        // than the curb drawn over it (never a ledge you can't see on the low side; the high side's rim is under knee height).
        H.top = H.y + C;
        const ni = Math.min(5, Math.ceil((Math.abs(gx) * 2 * W) / 0.3)) || 1;
        const nj = Math.min(5, Math.ceil((Math.abs(gz) * 2 * W) / 0.3)) || 1;
        for (let i = 0; i < ni; i++) {
          for (let j = 0; j < nj; j++) {
            const x0 = -W + (2 * W * i) / ni;
            const x1 = -W + (2 * W * (i + 1)) / ni;
            const z0 = -W + (2 * W * j) / nj;
            const z1 = -W + (2 * W * (j + 1)) / nj;
            const top = H.top + Math.min(gx * x0, gx * x1) + Math.min(gz * z0, gz * z1);
            ph.addBox(H.x + x0, top - 1.6, H.z + z0, H.x + x1, top, H.z + z1, 'prop', VH.COLLIDE.ALL);
          }
        }
        H.L = L;
        g.interaction.register({ id: 'roof_hatch_' + L.id, kind: 'roofHatch', x: H.x, y: H.top + 1, z: H.z, radius: 1.6, omni: true, label: 'Roof hatch' });
        this.hatches[L.id] = H;
      }
      g.interaction.on('roofHatch', () => {
        const coming = this.run && !this.run.leave && this.police.level > 0;
        g.hud.showToast(coming ? 'Bolted from the inside, and there are boots coming up the stairs.' : 'Bolted from the inside. The way down from up here is the quick one.');
        return 1;
      });
    }

    /** Jay has just come out of the lift on L's roof, wanted. (quiet: picked up from a save, no lobby-camera call.) */
    start(L, quiet) {
      const pol = this.police;
      const H = this.hatches[L.id];
      if (this.run) this.run.leave = true; // (any still up another tower go down)
      if (!H) return;
      const p = this.game.player;
      this.run = { L, H, y: p.pos.y, t: 0, spawned: 0, offT: 0, leave: false, jumpT: 0, said: false };
      // The lobby camera saw which lift: they know where he is.
      pol._sawPlayer();
      pol.fixT = Math.max(pol.fixT, 2);
      if (!quiet) pol._dispatch('lift', { name: L.say || L.name, heli: !!pol.heli || pol.level >= 4 });
    }

    /** The heat back from a save (Continue) with him up on a lift's roof: they come up the stairs again, as after the ride. */
    resume() {
      const p = this.game.player;
      if (p.inVehicle || p.parachute) return;
      for (const id in this.hatches) {
        const H = this.hatches[id];
        const R = H.L.roof;
        if (Math.hypot(p.pos.x - R.x, p.pos.z - R.z) < ROOF.area && p.pos.y > H.y - ROOF.drop) return this.start(H.L, true);
      }
    }

    /** Up there, wanted: they know where he is (Police.update's line of sight). */
    watching() {
      const r = this.run;
      return !!(r && !r.leave && this.police.level > 0 && this._on(r));
    }

    _on(r) {
      const p = this.game.player;
      const R = r.L.roof;
      return !p.parachute && !p.inVehicle && !p.isDead && Math.hypot(p.pos.x - R.x, p.pos.z - R.z) < ROOF.area && p.pos.y > r.y - ROOF.drop;
    }

    /** Off the edge (player:skydive): the people below watch the jumper come down for a few seconds. */
    jumped(e) {
      const r = this.run;
      const pol = this.police;
      if (!r || r.leave || r.jumpT || e.bail || pol.level === 0) return;
      const p = this.game.player;
      if (Math.hypot(p.pos.x - r.L.roof.x, p.pos.z - r.L.roof.z) > ROOF.area + 40) return;
      r.jumpT = this.game.time;
      pol.fixT = Math.max(pol.fixT, ROOF.spotted);
      pol._sawPlayer();
    }

    /** Down the hatch ladder, and gone. */
    down(a, H) {
      if (a.held) return;
      a.held = { x: H.x, y: a.pos.y, z: H.z, heading: a.heading };
      this.climbers.push({ a, H, t: 0, up: false });
    }

    _spawn(r) {
      const g = this.game;
      const H = r.H;
      const p = g.player;
      const heading = Math.atan2(p.pos.x - H.x, p.pos.z - H.z);
      const look = Object.assign({}, COP_LOOK, { skin: VH.Crowd.randomLook().skin });
      const a = g.crowd.spawn(H.x, H.z, { y: H.top, look, faction: 'police', role: 'cop', health: 100, armor: 50, heading });
      a.brain = new RoofOfficerBrain(this.police, r);
      a.weapon = 'pistol';
      a.held = { x: H.x, y: H.top - 1.8, z: H.z, heading };
      this.police.officers.push(a);
      this.climbers.push({ a, H, t: 0, up: true });
      r.spawned++;
    }

    update(dt) {
      const pol = this.police;
      const g = this.game;
      // Up or down the hatch ladders.
      for (let i = this.climbers.length - 1; i >= 0; i--) {
        const c = this.climbers[i];
        const a = c.a;
        c.t += dt;
        c.H.busy = 1.2;
        const k = Math.min(1, c.t / ROOF.climb);
        if (a.removed || a.dead) {
          a.held = null;
          this.climbers.splice(i, 1);
          continue;
        }
        a.anim.climb = c.up ? k : 1 - k;
        a.held.y = c.H.top - 1.8 * (c.up ? 1 - smoothstep(0, 1, k) : smoothstep(0, 1, k));
        if (k < 1) continue;
        this.climbers.splice(i, 1);
        a.anim.climb = -1;
        if (!c.up) {
          g.crowd.remove(a);
          continue;
        }
        // Out: a step off the curb towards him.
        a.held = null;
        a.pos.x += Math.sin(a.heading) * 0.5;
        a.pos.z += Math.cos(a.heading) * 0.5;
        a.pos.y = Math.max(a.pos.y, g.physics.groundHeight(a.pos.x, a.pos.z, a.pos.y + 1)); // (up the slope: onto its curb's step)
      }
      // The lids: up while someone is on the ladder, and down again a moment after. (Not drawn from far off: a speck up there.)
      const cam = g.renderer.camera.position;
      for (const id in this.hatches) {
        const H = this.hatches[id];
        H.mesh.visible = Math.abs(cam.x - H.x) + Math.abs(cam.z - H.z) < 500;
        H.busy = Math.max(0, H.busy - dt);
        const want = H.busy > 0 ? 1 : 0;
        if (H.open === want) continue;
        H.open = want > H.open ? Math.min(1, H.open + dt * 3) : Math.max(0, H.open - dt * 1.5);
        H.lid.rotation.x = -1.9 * smoothstep(0, 1, H.open);
        H.mesh.updateMatrixWorld(true);
      }
      const r = this.run;
      if (!r) return;
      r.t += dt;
      const on = this._on(r);
      r.offT = on ? 0 : r.offT + dt;
      if (pol.level === 0 || r.offT > ROOF.back) r.leave = true;
      if (!r.leave) {
        // The officers come up (only while he is still up there to meet).
        const lvl = pol.level;
        if (on && r.spawned < ROOF.cops[lvl] && r.t >= ROOF.delay[lvl] + r.spawned * ROOF.gap) this._spawn(r);
        // Off the edge: dispatch says what he went off it with, once the wings spread or the canopy opens (a second at the soonest),
        // or after a few seconds of neither (straight off the edge).
        if (r.jumpT && !r.said && g.time - r.jumpT > 1) {
          const c = g.player.parachute;
          const wings = !!(c && c.wing && c.wing.on);
          const canopy = !!(c && c.open);
          if (wings || canopy || !c || g.time - r.jumpT > 3.5) {
            r.said = true;
            pol._dispatch('jumped', { name: r.L.say || r.L.name, wings, canopy });
          }
        }
      } else if (!pol.officers.some((a) => a.brain && a.brain.run === r)) this.run = null;
    }

    /** Everything back (new game, an arrest, a respawn): the officers are gone with Police's, the lids shut. */
    reset() {
      this.run = null;
      for (const c of this.climbers) c.a.held = null;
      this.climbers.length = 0;
      for (const id in this.hatches) {
        const H = this.hatches[id];
        H.busy = 0;
        H.open = 0;
        H.lid.rotation.x = 0;
        H.mesh.updateMatrixWorld(true);
      }
    }
  }

  // ------------------------------------------------------------- police
  class Police {
    constructor(game) {
      this.game = game;
      this.level = 0;
      this.seen = false;
      this.lastSeen = null;
      this.searchArea = null;
      this.evade = 0;
      this.unseenT = 0;
      this.units = [];
      this.officers = [];
      this.bust = 0;
      this.pursuitT = 0;
      this.kills = 0;
      this.playerArmed = false;
      this.heli = null;
      this._losT = 0;
      this.fixT = 0;
      this._spawnT = 0;
      this._blockT = 20;
      this._reports = [];
      this._sayT = 0;
      this._lastLine = '';
      this.enabled = true;
      // The helicopter's searchlight lives in the scene from the start: adding a
      // light later would make every material recompile mid-chase.
      this.heliSpot = new THREE.SpotLight(0xfff4e0, 0, 140, 0.13, 0.5, 1.2);
      this.heliSpot.position.set(0, -200, 0);
      VH.LightPool.add(game.scene, this.heliSpot, 2); // (one of the scene's two shared spot lights: renderer.js LightPool)
      this.roof = new RoofChase(this);
      this._bindEvents();
    }

    _bindEvents() {
      VH.events.on('vehicle:jack', (e) => this.crime('jack', e.x, e.z));
      VH.events.on('vehicle:enter', (e) => {
        if (e.v.isPolice && !e.v.missionOwned) this.crime('stealCop', e.v.pos.x, e.v.pos.z);
      });
      VH.events.on('ped:hitByCar', (e) => {
        if (e.v.driver === 'player' && e.speed > 5) this.crime(e.agent.dead ? 'killPed' : 'hitPed', e.agent.pos.x, e.agent.pos.z);
      });
      VH.events.on('agent:died', (e) => {
        if (e.source !== 'player') return;
        if (e.agent.faction === 'police') this.crime('killCop', e.agent.pos.x, e.agent.pos.z);
        else if (e.agent.faction === 'civilian') this.crime('killPed', e.agent.pos.x, e.agent.pos.z);
      });
      VH.events.on('gunshot', (e) => {
        if (e.byPlayer) this.crime('shots', e.x, e.z);
      });
      VH.events.on('player:skydive', (e) => this.roof.jumped(e));
      VH.events.on('explosion', (e) => {
        if (e.source === 'player' || (e.source && e.source.driver === 'player') || (e.source && e.source.lastHitBy === 'player')) this.crime('explosion', e.x, e.z);
      });
    }

    /** Minimum heat each crime brings, and whether bystanders call it in. */
    static crimeInfo(kind) {
      return {
        jack: { heat: 1, report: 0.45 },
        stealCop: { heat: 2, report: 1 },
        hitPed: { heat: 1, report: 0.7 },
        killPed: { heat: 2, report: 1, add: 1 },
        hitCop: { heat: 1, report: 0 },
        killCop: { heat: 3, report: 1, add: 1 },
        shots: { heat: 1, report: 0.8 },
        explosion: { heat: 2, report: 1 },
        robbery: { heat: 2, report: 1 }, // a corner shop held up (stores.js)
        killSoldier: { heat: 4, report: 1, add: 1 }, // Fort Breakwater (fort.js)
        stealMilitary: { heat: 5, report: 1 },
        hijack: { heat: 3, report: 1 }, // an airliner taken from the gate (cabin.js)
        airport: { heat: 2, report: 1 }, // a security alert Jay set off at the terminal (havoc.js)
        shootPlane: { heat: 2, report: 1 }, // shooting at an airliner (havoc-air.js)
        planeFire: { heat: 3, report: 1 }, // ... and setting one on fire
        jetpack: { heat: 1, report: 0.35 }, // flying the rocket pack over the city (skysports.js)
      }[kind] || { heat: 1, report: 0.5 };
    }

    crime(kind, x, z) {
      const online = this.game.mp && this.game.mp.active; // (online the world goes on behind a menu: so do crimes)
      if (!this.enabled || this.game.state !== 'playing' && this.game.state !== 'dialog' && !online) return;
      if (this.game.missions && this.game.missions.suppressHeat) return;
      const info = Police.crimeInfo(kind);
      const witnessed = this._copWitness(x, z);
      if (witnessed) {
        let lvl = Math.max(this.level, info.heat);
        if (info.add && this.level > 0) lvl = Math.min(5, lvl + (kind === 'killCop' || ++this.kills % 2 === 0 ? info.add : 0));
        if (kind === 'hitCop' && this.level > 0 && Math.random() < 0.25) lvl = Math.min(5, lvl + 1);
        this.setLevel(lvl, kind);
        this._sawPlayer();
        return;
      }
      if (this.level > 0 && info.add) {
        if (++this.kills % 3 === 0) this.setLevel(Math.min(5, this.level + 1), kind);
      }
      // Bystanders phone it in.
      if (Math.random() < info.report && this._civilianWitness(x, z)) {
        this._reports.push({ t: 2 + Math.random() * 3, heat: info.heat, x, z, kind });
      }
    }

    _copWitness(x, z) {
      for (const v of this.units) {
        if (v.removed || v.wrecked) continue;
        if (Math.hypot(v.pos.x - x, v.pos.z - z) < 60 && this.canSee(v.pos.x, v.pos.y + 1.4, v.pos.z)) return true;
      }
      for (const a of this.officers) {
        if (a.dead || a.removed) continue;
        if (Math.hypot(a.pos.x - x, a.pos.z - z) < 45 && this.canSee(a.pos.x, a.pos.y + 1.6, a.pos.z)) return true;
      }
      // Parked or passing patrol cars count too.
      for (const v of this.game.vehicles.list) {
        if (!v.isPolice || v.wrecked || v.driver === 'player' || (v.puppet && v.driver !== 'ai')) continue; // (another player in a patrol car is no witness; a patrol in traffic is, mp-world.js)
        if (Math.hypot(v.pos.x - x, v.pos.z - z) < 45 && this.canSee(v.pos.x, v.pos.y + 1.4, v.pos.z)) return true;
      }
      if (this.heli && Math.hypot(this.heli.pos.x - x, this.heli.pos.z - z) < 150) return true;
      return false;
    }

    _civilianWitness(x, z) {
      let n = 0;
      this.game.crowd.near(x, z, 32, (a) => {
        if (!a.dead && a.faction === 'civilian' && (!a.brain || a.brain.witness)) n++; // airportlife.js's travellers phone it in too
      });
      return n > 0;
    }

    /** Is the player visible from a point? (buildings block the view) */
    canSee(ox, oy, oz) {
      const p = this.game.player;
      const t = p.inVehicle ? p.vehicle.pos : p.pos;
      const tx = t.x;
      const ty = t.y + 1.1;
      const tz = t.z;
      const dx = tx - ox;
      const dy = ty - oy;
      const dz = tz - oz;
      const d = Math.hypot(dx, dy, dz);
      if (d < 1) return true;
      // Right next to them (and not up on a roof): they see him, whatever the ray says about car bodies.
      if (Math.hypot(dx, dz) < 14 && Math.abs(dy) < 4) return true;
      // Stop short of his own car's bodywork, which would otherwise hide him from himself.
      const reach = d - (p.inVehicle ? 3.2 : 1.2);
      if (reach <= 0) return true;
      const hit = this.game.physics.raycast(ox, oy, oz, dx / d, dy / d, dz / d, reach, { flags: VH.COLLIDE.CAMERA, ground: false });
      return !hit;
    }

    setLevel(lvl, reason) {
      lvl = clamp(Math.round(lvl), 0, 5);
      if (lvl === this.level) return;
      const up = lvl > this.level;
      const was = this.level;
      this.level = lvl;
      VH.events.emit('police:level', { level: lvl, was, reason });
      if (lvl === 0) {
        this._clear(false);
        return;
      }
      if (up) {
        if (this.game.audio.heatUp) this.game.audio.heatUp(lvl);
        if (was === 0) {
          this.pursuitT = 0;
          this.fixT = Math.max(this.fixT, FIX_TIME[lvl]); // they've been told where he is
          this._dispatch('start');
          if (reason === 'save') this.roof.resume(); // (Continued up on a roof: main.js puts the heat back)
        } else if (lvl === 4) this._dispatch('air');
        else this._dispatch('escalate');
      }
    }

    _sawPlayer() {
      const p = this.game.player;
      const t = p.inVehicle ? p.vehicle.pos : p.pos;
      this.seen = true;
      this.unseenT = 0;
      this.evade = 0;
      this.lastSeen = { x: t.x, z: t.z };
      this.searchArea = null;
    }

    /** Officers step out of a stopped unit. */
    deployOfficers(car, n) {
      const crowd = this.game.crowd;
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? -1 : 1;
        const w = car.localToWorld(side * (car.hx + 0.8), 0.3, {});
        const look = Object.assign({}, COP_LOOK, { skin: VH.Crowd.randomLook().skin });
        const a = crowd.spawn(w.x, w.z, { look, faction: 'police', role: 'cop', health: 100, armor: 50, heading: car.yaw });
        a.brain = new OfficerBrain(this, car);
        a.weapon = 'pistol';
        this.officers.push(a);
      }
    }

    /** Jay has taken a roof lift wanted (skysports.js _ride): they know which tower, and they are coming up. */
    liftUp(L) {
      if (this.level > 0) this.roof.start(L);
    }

    // ------------------------------------------------------------ frame
    update(dt) {
      const game = this.game;
      const p = game.player;
      // Delayed reports from bystanders. The callers say where Jay went, not just
      // where it happened: for a while the police know where he is and come for him.
      for (const r of this._reports) r.t -= dt;
      for (const r of this._reports.filter((q) => q.t <= 0)) {
        if (this.level < r.heat) {
          this.setLevel(r.heat, r.kind);
          this.fixT = FIX_TIME[this.level];
          this._sawPlayer();
          this._dispatch('report', r);
        } else if (this.level > 0) {
          // Another crime while wanted: they're back on him for a bit.
          this.fixT = Math.max(this.fixT, FIX_TIME[this.level] * 0.5);
          this._sawPlayer();
        }
      }
      this._reports = this._reports.filter((q) => q.t > 0);
      this.playerArmed = game.combat ? game.combat.playerArmed : false;

      this.roof.update(dt);
      this._cleanup();
      if (this.level === 0) {
        this.bust = 0;
        this._updateHeli(dt, false);
        return;
      }
      this.pursuitT += dt;
      this.fixT = Math.max(0, this.fixT - dt);
      // A long chase keeps getting hotter (up to 3 on its own).
      if (this.pursuitT > 75 && this.level < 3 && this.seen) {
        this.pursuitT = 0;
        this.setLevel(this.level + 1, 'pursuit');
      }

      // Line of sight, 5 times a second.
      this._losT -= dt;
      if (this._losT <= 0) {
        this._losT = 0.2;
        let seen = false;
        const t = p.inVehicle ? p.vehicle.pos : p.pos;
        for (const v of this.units) {
          if (v.removed || v.wrecked) continue;
          const d = Math.hypot(v.pos.x - t.x, v.pos.z - t.z);
          if (d < SIGHT[this.level] && this.canSee(v.pos.x, v.pos.y + 1.4, v.pos.z)) {
            seen = true;
            break;
          }
        }
        if (!seen) {
          for (const a of this.officers) {
            if (a.dead || a.removed) continue;
            if (Math.hypot(a.pos.x - t.x, a.pos.z - t.z) < 45 && this.canSee(a.pos.x, a.pos.y + 1.6, a.pos.z)) {
              seen = true;
              break;
            }
          }
        }
        if (!seen && this.heli && this.heli.tracking) seen = true;
        if (!seen && this.roof.watching()) seen = true; // up on the roof the lift took him to: they know where he is
        if (!seen && this.fixT > 0) seen = true; // the callers still have him
        if (seen) this._sawPlayer();
        else this.seen = false;
      }
      const t = p.inVehicle ? p.vehicle.pos : p.pos;
      if (!this.seen) {
        this.unseenT += dt;
        if (this.unseenT > 1.5 && !this.searchArea && this.lastSeen) {
          this.searchArea = { x: this.lastSeen.x, z: this.lastSeen.z, r: SEARCH_R[this.level] };
          this._dispatch('lost');
        }
        if (this.searchArea) {
          const outside = Math.hypot(t.x - this.searchArea.x, t.z - this.searchArea.z) > this.searchArea.r;
          if (outside) this.evade += dt;
          else this.evade = Math.max(0, this.evade - dt * 0.5);
          if (this.evade > EVADE_TIME[this.level]) {
            this._dispatch('escaped');
            this.setLevel(0, 'evaded');
            VH.events.emit('police:evaded', {});
            return;
          }
        }
      }

      // Keep the right number of units on the job. A unit left far behind, out
      // of view, is stood down so a fresh one can come in ahead of him.
      this._spawnT -= dt;
      if (this._spawnT <= 0) {
        this._spawnT = 1.2;
        for (const v of this.units) {
          if (v.removed || v.wrecked || v.driver === 'player') continue;
          // Stuck somewhere (jammed in traffic, nosed into a wall) for a while counts as left behind too.
          v._polStill = v.speed < 1 ? (v._polStill || 0) + 1.2 : 0;
          const d = Math.hypot(v.pos.x - t.x, v.pos.z - t.z);
          const far = this.seen && d > 170;
          const jammed = v._polStill > 8 && d > 40;
          if ((far || jammed) && !game.isVisible(v.pos.x, v.pos.y + 1, v.pos.z, 4)) game.vehicles.remove(v);
        }
        this.units = this.units.filter((v) => !v.removed);
        const alive = this.units.filter((v) => !v.removed && !v.wrecked).length;
        if (alive < UNITS[this.level]) this._spawnUnit(t);
      }
      // Roadblocks ahead of a fleeing car.
      if (this.level >= 3 && p.inVehicle && !p.vehicle.flying) {
        this._blockT -= dt;
        if (this._blockT <= 0) {
          this._blockT = 28 + Math.random() * 12;
          this._roadblock(p.vehicle);
        }
      }
      this._updateHeli(dt, this.level >= 4);
      this._updateBust(dt);
    }

    _spawnUnit(t) {
      const game = this.game;
      const p = game.player;
      const vel = p.inVehicle ? p.vehicle.vel : p.vel;
      // Prefer ahead of the player's travel, out of sight. Once they've lost
      // him, new units come to the search area: they don't know where he is.
      const lost = !this.seen && this.searchArea;
      const cx = lost ? this.searchArea.x : t.x + vel.x * 5;
      const cz = lost ? this.searchArea.z : t.z + vel.z * 5;
      let best = null;
      for (let i = 0; i < 12; i++) {
        const lp = game.roadnet.randomLanePoint(Math.random, cx, cz, lost ? 30 : 60, lost ? 140 : 140);
        if (!lp) continue;
        if (game.isVisible(lp.x, 1, lp.z, 4) && lp.dist < 120) continue;
        best = lp;
        break;
      }
      if (!best) return;
      const type = this.level >= 5 && Math.random() < 0.35 && VH.Vehicle.typeSpec('bulwark') ? 'bulwark' : Math.random() < 0.2 && VH.Vehicle.typeSpec('unmarked') ? 'unmarked' : 'interceptor';
      const v = game.vehicles.spawn(type, best.x, best.z, best.heading, { role: 'police' });
      v.role = 'police';
      v.driver = 'ai';
      v.isPolice = true;
      v.siren = true;
      v.controller = new PursuitDriver(this, v);
      v.setSpeed(12);
      this.units.push(v);
    }

    _roadblock(pv) {
      const game = this.game;
      const lp = game.roadnet.nearestLane(pv.pos.x, pv.pos.z, pv.yaw);
      if (!lp) return;
      // Somewhere ahead that Jay can't see yet (over a rise, past a bend, or
      // just far enough): never popping into view on a straight road.
      let center = null;
      let farEnough = null; // the roads are straight and flat: a spot 200 m+ out is a dot on the horizon
      const fogged = 0.75 * (game.settings.get('graphics.drawDistance') || 600); // mostly lost in the haze by here
      for (const extra of [0, 40, 80, 120, 180]) {
        const along = lp.along + lp.dir * (120 + pv.speed * 2 + extra);
        if (along < lp.road.from + 20 || along > lp.road.to - 20) break;
        const c = lp.road.axis === 'z' ? { x: lp.road.coord, z: along } : { x: along, z: lp.road.coord };
        if (game.roadnet.junctionAt(c.x, c.z, 8)) continue;
        if (!farEnough && Math.hypot(c.x - pv.pos.x, c.z - pv.pos.z) >= 200) farEnough = c;
        if (game.isVisible(c.x, 1, c.z, 6) && this.canSee(c.x, 1.5, c.z) && Math.hypot(c.x - pv.pos.x, c.z - pv.pos.z) < fogged) continue;
        center = c;
        break;
      }
      if (!center) center = farEnough;
      if (!center) {
        this._blockT = 4; // try again soon, a little further on
        return;
      }
      const across = lp.road.axis === 'z' ? Math.PI / 2 : 0;
      const half = lp.road.width / 2;
      for (const off of [-half * 0.45, half * 0.45]) {
        const x = lp.road.axis === 'z' ? center.x + off : center.x;
        const z = lp.road.axis === 'z' ? center.z : center.z + off;
        const v = game.vehicles.spawn('interceptor', x, z, across + (off > 0 ? 0.25 : -0.25), { role: 'police', sleeping: true });
        v.role = 'roadblock';
        v.isPolice = true;
        v.siren = true;
        v.lightsOn = true;
        v.sirenTime = Math.random();
        this.units.push(v);
        this.deployOfficers(v, 1);
      }
      this._dispatch('roadblock', { street: lp.road.name });
    }

    _updateBust(dt) {
      const p = this.game.player;
      let close = false;
      if (p.inVehicle) {
        const v = p.vehicle;
        // Hovering over a patrol car isn't being pulled over.
        if (v.speed < 1.8 && !v.flying) {
          for (const u of this.units) {
            if (u.removed || u.wrecked || Math.abs(u.pos.y - v.pos.y) > 3) continue;
            if (Math.hypot(u.pos.x - v.pos.x, u.pos.z - v.pos.z) < v.hz + u.hz + 2.5) close = true;
          }
          for (const a of this.officers) if (!a.dead && !a.held && a.state !== 'down' && Math.abs(a.pos.y - v.pos.y) < 3 && Math.hypot(a.pos.x - v.pos.x, a.pos.z - v.pos.z) < v.hx + 1.6) close = true;
        }
      } else if (p.state !== 'dead' && p.state !== 'swim') {
        for (const a of this.officers) {
          // On the ground (or being hauled out of their car) they can't cuff anyone; nor from a deck or a quay
          // above him, or below, nor while he hovers on a rocket pack over their heads. (In the water he is out
          // of reach: they don't swim.)
          if (a.dead || a.removed || a.held || a.state === 'down') continue;
          if (Math.abs(a.pos.y - p.pos.y) > 1.2) continue;
          if (Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) < 1.7) close = true;
        }
      }
      if (close) this.bust += dt / (p.inVehicle ? 2.6 : 1.4);
      else this.bust = Math.max(0, this.bust - dt * 0.8);
      if (this.bust >= 1) {
        this.bust = 0;
        this.game.arrested();
      }
    }

    _cleanup() {
      const game = this.game;
      const focus = game.player.pos;
      this.units = this.units.filter((v) => {
        if (v.removed) return false;
        const d = Math.hypot(v.pos.x - focus.x, v.pos.z - focus.z);
        const seen = game.isVisible(v.pos.x, v.pos.y + 1, v.pos.z, 3);
        if ((this.level === 0 && d > 90 && !seen) || d > 420 || (v.wrecked && d > 80 && !seen)) {
          if (v.driver !== 'player') game.vehicles.remove(v);
          return false;
        }
        if (v.driver === 'player') return false;
        return true;
      });
      this.officers = this.officers.filter((a) => !a.removed);
    }

    _clear(hard) {
      this.seen = false;
      this.fixT = 0;
      this.searchArea = null;
      this.lastSeen = null;
      this.evade = 0;
      this.bust = 0;
      this.kills = 0;
      this._reports.length = 0;
      for (const v of this.units) {
        v.siren = false;
        if (hard && v.driver !== 'player') this.game.vehicles.remove(v);
      }
      if (hard) {
        for (const a of this.officers) this.game.crowd.remove(a);
        this.officers.length = 0;
        this.units.length = 0;
      }
      if (this.heli) this.heli.leaving = true;
    }

    /** Wipe everything (new game, arrest, mission restart). */
    reset() {
      this.level = 0;
      this._clear(true);
      this.roof.reset();
      this._heliWait = 0;
      if (this.heli) {
        this.heli.dispose();
        this.heli = null;
      }
    }

    // ------------------------------------------------------ helicopter
    _updateHeli(dt, wanted) {
      this._heliWait = Math.max(0, (this._heliWait || 0) - dt);
      if (wanted && !this.heli && this._heliWait <= 0) {
        this.heli = new PoliceHeli(this.game, this.heliSpot);
        this._heliFuel = HELI_FUEL;
      }
      if (!this.heli) return;
      // Low on fuel: it heads home, and there's a gap before the next one.
      if (!this.heli.leaving) {
        this._heliFuel -= dt;
        if (this._heliFuel <= 0) {
          this.heli.leaving = true;
          this._heliWait = HELI_REFUEL;
          this._dispatch('refuel');
        }
      }
      this.heli.update(dt, wanted && !this.heli.leaving);
      if (this.heli.gone) {
        this.heli.dispose();
        this.heli = null;
      }
    }

    // --------------------------------------------------------- dispatch
    _dispatch(kind, info) {
      const game = this.game;
      if (!game.settings.get('gameplay.policeVoice') && kind !== 'start') {
        // Captions still show; the voice is optional.
      }
      const p = game.player;
      const t = p.inVehicle ? p.vehicle.pos : p.pos;
      const street = game.world.roadNameAt(t.x, t.z) || (game.world.districtAt(t.x, t.z) || {}).name || 'the city';
      const car = p.inVehicle ? Police.describeCar(p.vehicle) : null;
      const dir = Police.heading(p.inVehicle ? p.vehicle.vel : p.vel);
      const pick = (a) => a[Math.floor(Math.random() * a.length)];
      let line = '';
      switch (kind) {
        case 'start':
          line = car ? pick([
            `All units, be advised: suspect in a ${car}, ${dir ? 'heading ' + dir + ' on ' : 'on '}${street}.`,
            `Dispatch to all units, we have a ${car} fleeing on ${street}. Proceed with caution.`,
            `Units in the area, respond. ${car[0].toUpperCase() + car.slice(1)}, last seen on ${street}.`,
          ]) : pick([
            `All units, suspect on foot near ${street}. Male, late twenties, dark jacket.`,
            `Dispatch, we have a suspect on foot on ${street}. Units respond.`,
          ]);
          break;
        case 'report':
          line = pick([`Dispatch, we have a report of ${Police.crimeText(info.kind)} on ${street}. Units respond.`, `Caller reports ${Police.crimeText(info.kind)} near ${street}.`]);
          break;
        case 'escalate':
          line = pick([`Suspect is armed and dangerous. All units, use caution.`, `Units, suspect is not stopping. Request backup on ${street}.`, `Shots fired, shots fired! Units converging on ${street}.`]);
          break;
        case 'air':
          line = pick([`Air unit is up. Eyes in the sky over ${street}.`, `Air One en route. We'll light him up.`]);
          break;
        case 'refuel':
          line = pick([`Air One is bingo fuel, returning to base. Ground units, keep on him.`, `Air unit breaking off to refuel. Next bird is forty out.`]);
          break;
        case 'lost':
          line = pick([`We've lost visual. All units, search the area around ${street}.`, `Suspect out of sight. Setting up a perimeter near ${street}.`, `Lost him! Last seen on ${street}.`]);
          break;
        case 'escaped':
          line = pick([`Suspect has evaded pursuit. All units, return to patrol.`, `No sign of him. Dispatch, we're calling it off.`, `Damn it, he's gone. Units resume patrol.`]);
          break;
        case 'roadblock':
          line = `Roadblock set on ${info.street}. Nobody gets through.`;
          break;
        case 'arrest':
          line = `Suspect in custody. Good work, everyone.`;
          break;
        case 'lift':
          line = info.heli && Math.random() < 0.5 ? `Air One, suspect is on the roof of ${info.name}. Get over it and light him up.` : pick([
            `Suspect just took the lift up ${info.name}. He's on the roof. All units, and somebody find out who let him in.`,
            `Lobby camera at ${info.name} has him getting in the lift. Concierge says he saw nothing. Units to the roof.`,
            `He's gone up ${info.name}! There's nothing up there but sky, people. Take the stairs.`,
          ]);
          break;
        case 'jumped':
          line = info.wings ? pick([
            `He's... flying? Suspect is off ${info.name} in a bloody wingsuit. Somebody follow that idiot!`,
            `Off the roof of ${info.name} in a wingsuit! All units, watch the sky and do not lose him.`,
          ]) : info.canopy ? `Jumper off ${info.name}, and he's got a chute. Watch where he lands!` : pick([
            `Jesus, he jumped! Suspect is off the roof of ${info.name}. Ground units, follow him down!`,
            `Jumper off ${info.name}! He went straight off the edge. Get under him!`,
          ]);
          break;
        default:
          return;
      }
      if (game.time - this._sayT < 5 && kind !== 'start' && kind !== 'escaped' && kind !== 'lift' && kind !== 'jumped') return;
      this._sayT = game.time;
      if (game.audio.radioSquelch) game.audio.radioSquelch();
      if (game.dialogue) game.dialogue.radio('DISPATCH', line, game.settings.get('gameplay.policeVoice'));
    }

    static crimeText(kind) {
      return { jack: 'a carjacking', stealCop: 'a stolen patrol car', hitPed: 'a hit-and-run', killPed: 'a pedestrian down', shots: 'shots fired', explosion: 'an explosion', killCop: 'an officer down', robbery: 'an armed robbery', killSoldier: 'a soldier down at Fort Breakwater', stealMilitary: 'a stolen military vehicle', hijack: 'a hijacked airliner at Vicehaven International', airport: 'a security alert at Vicehaven International', shootPlane: 'shots fired at an airliner', planeFire: 'an airliner on fire at Vicehaven International' }[kind] || 'a disturbance';
    }

    static heading(vel) {
      if (!vel || Math.hypot(vel.x, vel.z) < 2) return '';
      const a = Math.atan2(vel.x, -vel.z); // 0 = north
      const dirs = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
      return dirs[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
    }

    static describeCar(v) {
      const c = new THREE.Color(v.model.color || 0x888888);
      const hsl = {};
      c.getHSL(hsl);
      let name;
      if (hsl.l < 0.14) name = 'black';
      else if (hsl.s < 0.12) name = hsl.l > 0.7 ? 'white' : hsl.l > 0.42 ? 'silver' : 'grey';
      else {
        const h = hsl.h * 360;
        name = h < 15 || h >= 340 ? 'red' : h < 40 ? 'orange' : h < 65 ? 'yellow' : h < 160 ? 'green' : h < 200 ? 'teal' : h < 255 ? 'blue' : h < 290 ? 'purple' : 'pink';
        if (hsl.l < 0.3 && name !== 'yellow') name = 'dark ' + name;
      }
      return name + ' ' + v.name;
    }
  }

  // -------------------------------------------------------- helicopter
  class PoliceHeli {
    constructor(game, spot) {
      this.game = game;
      this.root = PoliceHeli.buildModel();
      game.scene.add(this.root);
      const p = game.player.pos;
      this.pos = new THREE.Vector3(p.x + 85, Math.max(60, p.y + 40), p.z - 85); // arrives within a few seconds (above him on a roof)
      this.vel = new THREE.Vector3();
      this.yaw = 0;
      this.tracking = false;
      this.leaving = false;
      this.gone = false;
      this.t = 0;
      this._voice = null;
      // Searchlight: a cone and a pool on the ground.
      const coneGeo = new THREE.ConeGeometry(4.5, 1, 24, 1, true).translate(0, -0.5, 0);
      this.cone = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.36, 0.32), transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      this.cone.frustumCulled = false;
      game.scene.add(this.cone);
      this.spot = spot;
    }

    static buildModel() {
      const g = new THREE.Group();
      const dark = new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.45, metalness: 0.4 });
      const white = new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.4, metalness: 0.2 });
      const glass = new THREE.MeshStandardMaterial({ color: 0x0b1420, roughness: 0.05, metalness: 0.6 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(1.3, 16, 12).scale(1, 0.85, 1.9), dark);
      g.add(body);
      const stripe = new THREE.Mesh(new THREE.SphereGeometry(1.31, 16, 6, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.12).scale(1, 0.85, 1.9), white);
      g.add(stripe);
      const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.0, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 0.8, 1.2), glass);
      canopy.position.set(0, 0.2, 1.1);
      g.add(canopy);
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.35, 5, 8).rotateX(Math.PI / 2), dark);
      tail.position.set(0, 0.3, -4.2);
      g.add(tail);
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.3, 0.8), dark);
      fin.position.set(0, 0.8, -6.5);
      g.add(fin);
      for (const s of [-1, 1]) {
        const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 6).rotateX(Math.PI / 2), dark);
        skid.position.set(s * 0.9, -1.3, 0);
        g.add(skid);
      }
      const rotor = new THREE.Group();
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 5.2).translate(0, 0, 2.6), dark);
        blade.rotation.y = (i * Math.PI) / 2;
        rotor.add(blade);
      }
      rotor.position.set(0, 1.25, 0);
      g.add(rotor);
      g.userData.rotor = rotor;
      const tailRotor = new THREE.Group();
      for (let i = 0; i < 2; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.4, 0.12), dark);
        blade.rotation.x = (i * Math.PI) / 2;
        tailRotor.add(blade);
      }
      tailRotor.position.set(0.2, 0.9, -6.6);
      g.add(tailRotor);
      g.userData.tailRotor = tailRotor;
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.2, 0.2) }));
      beacon.position.set(0, -0.9, -1);
      g.add(beacon);
      g.userData.beacon = beacon;
      g.traverse((o) => {
        if (o.isMesh) o.castShadow = true;
      });
      return g;
    }

    update(dt, wanted) {
      this.t += dt;
      const game = this.game;
      const p = game.player;
      const t = p.inVehicle ? p.vehicle : p;
      if (!wanted) this.leaving = true;
      const pol = game.police;
      // Does it have Jay? Close enough, and nothing over his head: under a
      // roof, a bridge or in a parkade it can't see him. Once lost, it doesn't
      // know where he is: it circles where the search is until he shows up
      // near it again.
      const horiz0 = Math.hypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
      const covered = game.physics.groundHeight(t.pos.x, t.pos.z, 400) > t.pos.y + 3;
      this.tracking = !this.leaving && !covered && horiz0 < (this.tracking ? HELI_KEEP : HELI_ACQUIRE);
      // While the units on the ground can see him they radio his position in;
      // once nobody can, it only has the search area to go on.
      if (this.tracking || pol.seen) this._last = { x: t.pos.x + t.vel.x * 1.5, z: t.pos.z + t.vel.z * 1.5, y: t.pos.y };
      // (Over his head: up a tower or in the air too, not 50 m up beside a roof he is standing on.)
      const over = Math.max(0, this._last ? this._last.y : t.pos.y) + 30;
      const search = (!this.tracking && !pol.seen && pol.searchArea) || this._last || { x: t.pos.x, z: t.pos.z };
      this._aim = this.tracking ? null : search;
      let goal;
      if (this.leaving) goal = new THREE.Vector3(this.pos.x + 400, 90, this.pos.z - 400);
      else if (this.tracking) {
        // Orbit slowly around a point just ahead of the target.
        const a = this.t * 0.22;
        goal = new THREE.Vector3(t.pos.x + t.vel.x * 1.5 + Math.cos(a) * 30, Math.max(48, t.pos.y + 30), t.pos.z + t.vel.z * 1.5 + Math.sin(a) * 30);
      } else if (pol.seen) {
        // Heading for where the units say he is.
        goal = new THREE.Vector3(search.x, Math.max(50, over), search.z);
      } else {
        // Sweep wide circles over the search area.
        const a = this.t * 0.16;
        const r = Math.min(80, (search.r || 60) * 0.6);
        goal = new THREE.Vector3(search.x + Math.cos(a) * r, 52, search.z + Math.sin(a) * r);
      }
      const maxSpeed = HELI_SPEED;
      const to = goal.clone().sub(this.pos);
      const desired = to.clampLength(0, maxSpeed);
      this.vel.lerp(desired, 1 - Math.exp(-0.8 * dt));
      this.pos.addScaledVector(this.vel, dt);
      this.yaw = VH.math.dampAngle(this.yaw, Math.atan2(this.vel.x, this.vel.z), 1.2, dt);
      this.root.position.copy(this.pos);
      this.root.rotation.set(clamp(this.vel.length() / maxSpeed, 0, 1) * 0.18, this.yaw, 0, 'YXZ');
      this.root.userData.rotor.rotation.y += dt * 38;
      this.root.userData.tailRotor.rotation.x += dt * 60;
      this.root.userData.beacon.visible = Math.floor(this.t * 1.4) % 2 === 0;
      const horiz = Math.hypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
      // Searchlight on Jay while it has him; otherwise sweeping the ground below it.
      const night = game.fx.night || 0;
      const aimX = this.tracking ? t.pos.x : this.pos.x + Math.sin(this.t * 0.9) * 14;
      const aimZ = this.tracking ? t.pos.z : this.pos.z + Math.cos(this.t * 0.7) * 14;
      const aimY = this.tracking ? t.pos.y : 0;
      const from = new THREE.Vector3(this.pos.x, this.pos.y - 1, this.pos.z);
      const dir = new THREE.Vector3(aimX - from.x, aimY - from.y, aimZ - from.z);
      const len = dir.length();
      this.cone.position.copy(from);
      this.cone.scale.set(1, len, 1);
      this.cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize());
      this.cone.visible = night > 0.2 && !this.leaving;
      this.cone.material.opacity = 0.12 * night;
      this.spot.position.copy(from);
      this.spot.target.position.set(aimX, aimY, aimZ);
      this.spot.target.updateMatrixWorld();
      this.spot.intensity = this.leaving ? 0 : 400 + night * 2600;
      if (this.leaving && horiz > 500) this.gone = true;
      // Sound.
      const audio = game.audio;
      if (audio.ready && audio.createHelicopter) {
        if (!this._voice) this._voice = audio.createHelicopter();
        const cam = game.renderer.camera.position;
        const d = Math.hypot(this.pos.x - cam.x, this.pos.y - cam.y, this.pos.z - cam.z);
        this._voice.update({ gain: 1 / (1 + Math.pow(d / 40, 1.4)), pan: game.vehicleFeedback._pan(this.pos.x, this.pos.z), rate: 1 });
      }
    }

    dispose() {
      this.game.scene.remove(this.root, this.cone);
      this.spot.intensity = 0;
      this.spot.position.set(0, -200, 0);
      if (this._voice) this._voice.stop();
    }
  }

  Police.COP_LOOK = COP_LOOK;
  Police.PursuitDriver = PursuitDriver;
  Police.OfficerBrain = OfficerBrain;
  Police.RoofOfficerBrain = RoofOfficerBrain;
  Police.ROOF = ROOF;
  VH.Police = Police;
})();
