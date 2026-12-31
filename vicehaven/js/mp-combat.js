/*
 * mp-combat.js — Multiplayer, stage 3: trouble together (VH.MPCombat = game.mp.combat).
 * docs/dev/MP_DESIGN.md §8; docs/MULTIPLAYER.md "Trouble together" explains it for the next builder.
 *
 * Made by MPSession.start() and dropped by quit(); nothing here exists in single player.
 *
 * What it owns online:
 *   - the attacker's side of PvP: other players in combat.trace() (a capsule each), bullets, stun
 *     darts, punches and the vehicle guns sent as `pv` to the player hit (never an amount: the victim
 *     works out the damage), and the hit marker
 *   - the victim's side: the checks (protected, held, range, a lenient line of sight, rate), the damage
 *     (PVP_SCALE), blasts and run-overs credited to the player who caused them
 *   - knocked out: `ko` to the server, the kill feed (`K`), spawn protection (5 s; 20 s after being
 *     farmed), the hospital away from the one who knocked you out
 *   - NPCs and other players: our NPCs' stray rounds hit other players (`pv` 'n'), and an NPC that
 *     another player provoked fights that player (npcTarget); our police keep to us
 *   - car-jacking another player and being car-jacked (§8.5)
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp } = VH.math;

  // How much of a weapon's single-player damage a hit on another player does (§8.2, §8.8): from full
  // health and no armour, body shots take about pistol 2 s, SMG 1.5 s, rifle 1.2 s, shotgun 2 close
  // blasts, sniper 2 shots (1 to the head), a rocket at the feet 1.
  const PVP_SCALE = { unarmed: 0.8, melee: 0.7, pistol: 0.5, smg: 0.3, shotgun: 0.35, rifle: 0.27, sniper: 0.45, heavy: 0.25, vehicle: 0.5 };
  const HEAD_CAP = 2; //       the headshot multiplier, at most, between players
  const VEHICLE_GUNS = { tankmg: 18, airgun: 27 }; // their own damage (tank.js, aircraft.js gunDamage)
  const RADIUS = 0.32; //      a player's capsule (the crowd's, crowd.raycast)
  const TALL = 1.75;
  const CROUCH = 0.62;
  const HEAD = 0.28;
  const PROTECT = 5; //        seconds of spawn protection …
  const FARM_PROTECT = 20; //  … and after the third knock-out by the same player in 3 minutes
  const CREDIT = 10; //        a knock-out within this long of a hit is that player's doing
  const PROVOKED = 40; //      an NPC that another player hurt fights them this long
  const JACK_SPEED = 5; //     a player's car can be taken from them below this speed (m/s)

  const cm = (m) => Math.round(m * 100);

  class MPCombat {
    constructor(session) {
      this.s = session;
      this.game = session.game;
      this.protectUntil = 0; // game.time
      this.lastAttacker = null; // { id, weapon, t }
      this.rates = new Map(); // attacker id → [times] (pv in the last second)
      this._crimeT = -99;
      this._v = null; //   the car we drove last frame, and its health then (a ram by another player: frame)
      this._vhp = 0;
      this._proxies = new Map(); // remote id → a stand-in an NPC brain can aim at
      this._jacked = null; //    { nid, from, t }: our car is being taken
      this._out = { t: 0, type: 'remote', pl: null, head: false };
      this._offs = [
        VH.events.on('combat:ray', () => this.endProtection()),
        VH.events.on('combat:melee', () => this.endProtection()),
        VH.events.on('vehicle:enter', () => this.endProtection()),
        VH.events.on('player:hitByCar', (e) => this._hitByCar(e)),
      ];
    }

    dispose() {
      for (const off of this._offs) if (typeof off === 'function') off();
      this._offs = [];
      this._proxies.clear();
    }

    // ------------------------------------------------------- protection
    protect(seconds) {
      this.protectUntil = Math.max(this.protectUntil, this.game.time + seconds);
    }

    get protectedNow() {
      return this.game.time < this.protectUntil;
    }

    /**
     * Firing, swinging, aiming, throwing or launching (MPSession._watchThrown), a blast of ours
     * (_onExplosion) or getting into a vehicle ends spawn protection early.
     */
    endProtection() {
      if (this.protectUntil > this.game.time) this.protectUntil = 0;
    }

    /** Held by a script (a stall game, the shuttle, a fair ride, the gun-shop card …): P modes 8 and 9. */
    held() {
      const g = this.game;
      const p = g.player;
      if (p.inVehicle) return false;
      const car = g.carnival && g.carnival.session;
      return !!(p.frozen || g.frozenControls || (car && car.def));
    }

    /** Every frame online (MPSession.frame). */
    frame() {
      const g = this.game;
      const p = g.player;
      if (this.protectUntil > g.time && p.aiming && !this.held()) this.endProtection();
      // (A protected player is pushed by a car like anyone, but it costs no health: _hitByCar.)
      if (this._jacked && g.time - this._jacked.t > 3) this._jacked = null;
      // Rammed: our car's dents are its own physics (vehicles.js _collidePairs), the ram is their doing.
      const v = p.inVehicle && !p.passengerOf ? p.vehicle : null;
      if (v && v === this._v && v.health < this._vhp - 1) this._rammed(v);
      this._v = v;
      this._vhp = v ? v.health : 0;
    }

    /** Our car's last dent was a crash into another player's car they were driving: theirs, then. */
    _rammed(v) {
      const by = v.lastHitBy;
      const pp = by && by.puppet;
      if (!pp || !pp.owner || !pp.driven || v.lastHitKind !== 'crash' || Math.hypot(by.pos.x - v.pos.x, by.pos.z - v.pos.z) > 12) return false;
      this.lastAttacker = { id: pp.owner, weapon: 'car', t: this.game.time };
      return true;
    }

    // ------------------------------------------------ the attacker's side
    /** Can our shots hit this remote player at all? (Held ones are let through: §8.2.) */
    _target(r) {
      if (!r.ring.n || r.fade < 0.5 || r.far) return false;
      const m = r.mode;
      if (m === 4 || m === 5 || m === 6 || m === 8 || m === 9) return false; // (in a vehicle: the car takes it)
      return !(r.flags & 4096);
    }

    /** combat.trace(): the nearest remote player along the ray, if nearer than `best` (combat.js). */
    traceRemote(ox, oy, oz, dx, dy, dz, best) {
      const P = this.s.puppets;
      if (!P) return best;
      let out = best;
      for (const r of P.players.values()) {
        if (r.mode === 5 || r.mode === 6) {
          out = this._traceRider(r, ox, oy, oz, dx, dy, dz, out);
          continue;
        }
        if (!this._target(r)) continue;
        const knocked = r.mode === 3;
        const h = knocked ? 0.5 : r.flags & 1 ? TALL * CROUCH : TALL;
        const t = rayCapsule(ox, oy, oz, dx, dy, dz, r.pos.x, r.pos.y, r.pos.z, RADIUS + (knocked ? 0.25 : 0), h, out.t);
        if (t < 0 || t >= out.t) continue;
        const y = oy + dy * t;
        const o = { t, type: 'remote', pl: r, head: !knocked && y > r.pos.y + h - HEAD };
        out = o;
      }
      return out;
    }

    /**
     * A player on a bike, riding it or on the back, has no car round them (bikes.js): the ray meets
     * them in the saddle (the bike's own rayRiders), ahead of the bike unless it's well in front.
     * Not on the bike we're on ourselves.
     */
    _traceRider(r, ox, oy, oz, dx, dy, dz, best) {
      if (!r.ring.n || r.fade < 0.5 || r.far || (r.flags & 4096) || !r.vnid) return best;
      const g = this.game;
      const v = this.s.puppets.vehicles.get(r.vnid) || (g.player.vehicle && g.player.vehicle.netId === r.vnid ? g.player.vehicle : null);
      if (!v || !v.isBike || !v.rayRiders || v === g.player.vehicle || v.wrecked || v.fallen > 0.5) return best;
      const rr = this._rr || (this._rr = { seat: '', head: false });
      const max = best.type === 'car' && best.v === v ? (oy + dy * best.t > v.pos.y + v.spec.seat.y * 0.9 ? 1e9 : best.t + 0.75) : best.t; // (as combat.js trace)
      const t = v.rayRiders(ox, oy, oz, dx, dy, dz, max, r.mode === 5 ? 1 : 2, rr);
      if (t < 0 || t >= max) return best;
      return { t, type: 'remote', pl: r, head: rr.head };
    }

    /** Is a remote player hurt by our hits right now (as far as we can see)? */
    _hurtable(r) {
      return !(r.flags & 256) && r.mode !== 8 && r.mode !== 9;
    }

    /**
     * Our bullets (or a stun dart) struck a remote player: s = { head, n (pellets), t (distance), x, y,
     * z, d (direction) } from combat._fireHitscan. Shows the impact and the hit marker now; the victim
     * decides the damage.
     */
    shoot(r, s, w) {
      const g = this.game;
      const kind = w.stun ? 's' : 'b';
      const hurt = this._hurtable(r);
      g.fx.impact(s.x, s.y, s.z, -s.d.x, -s.d.y, -s.d.z, w.stun || !hurt ? 'metal' : 'flesh'); // (a protected player: it glances off)
      if (!hurt) return;
      this.s._ev(['pv', r.id, kind, w.id, s.head ? 1 : 0, Math.min(s.n, 64), Math.round(s.t)]);
      if (w.stun) {
        if (g.audio.stunCrackle) g.audio.stunCrackle(g.combat.pan(r.pos.x, r.pos.z), g.combat.gain(r.pos.x, r.pos.z, 8));
      } else if (g.audio.bulletImpact) g.audio.bulletImpact('flesh', g.combat.pan(s.x, s.z), g.combat.gain(s.x, s.z, 8));
      g.combat._hit(s.head ? 'head' : 'hit', s.head);
      this._crime('hitPed', r);
    }

    /** The tank's machine gun and the aircraft guns (MPSession.vehicleShot): a hit on a remote player. */
    vehicleHit(weapon, hit, x, y, z, ox, oz) {
      const r = hit.pl;
      const g = this.game;
      g.fx.impact(x, y, z, 0, 1, 0, 'flesh');
      if (!this._hurtable(r)) return;
      this.s._ev(['pv', r.id, 'b', weapon, hit.head ? 1 : 0, 1, Math.round(Math.hypot(x - ox, z - oz))]);
      g.combat._hit(hit.head ? 'head' : 'hit', hit.head);
      this._crime('hitPed', r);
    }

    /**
     * combat._melee: a remote player in reach who scores better than `best` (the same score as the
     * crowd's: nearest to straight ahead). Returns a stand-in target, or null.
     */
    meleeTarget(range, fx, fz, best) {
      const P = this.s.puppets;
      const p = this.game.player;
      if (!P) return null;
      let out = null;
      for (const r of P.players.values()) {
        if (!this._target(r) || r.mode === 3) continue;
        const dx = r.pos.x - p.pos.x;
        const dz = r.pos.z - p.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > range || Math.abs(r.pos.y - p.pos.y) > 1.6) continue;
        const facing = (dx * fx + dz * fz) / (d || 1);
        if (facing < (d < 1.2 ? -0.2 : 0.15)) continue;
        const score = d * (1.6 - facing) * 0.6; // (another player is a fighter)
        if (score < best) {
          best = score;
          out = this._proxy(r);
        }
      }
      return out;
    }

    /** combat._meleeLand on a remote player's stand-in. */
    meleeLand(target, w, kind) {
      const g = this.game;
      const r = target.remote;
      if (!r || !this._target(r)) return;
      const p = g.player;
      if (Math.hypot(r.pos.x - p.pos.x, r.pos.z - p.pos.z) > (w.range || 1.5) + 2) return; // (they moved away meanwhile)
      if (g.audio.meleeHit) g.audio.meleeHit(kind);
      g.cameraRig.addShake(0.15);
      if (!this._hurtable(r)) return;
      this.s._ev(['pv', r.id, 'm', w.id, w.slot === 'melee' ? 1 : 0, 1, Math.round(Math.hypot(r.pos.x - p.pos.x, r.pos.z - p.pos.z))]);
      g.combat._hit('hit');
      this._crime('hitPed', r);
    }

    _crime(kind, r) {
      const g = this.game;
      if (!g.police || g.time - this._crimeT < 2) return;
      this._crimeT = g.time;
      g.police.crime(kind, r.pos.x, r.pos.z);
    }

    // --------------------------------------------- our NPCs and other players
    /** A stand-in for a remote player that NPC code can read like game.player (pos, vel, inVehicle). */
    _proxy(r) {
      let o = this._proxies.get(r.id);
      if (!o) this._proxies.set(r.id, (o = { remote: r, remoteId: r.id, pos: r.pos, vel: r.vel, inVehicle: false, vehicle: null, dead: false, removed: false, isDead: false }));
      o.pos = r.pos;
      o.vel = r.vel;
      return o;
    }

    /**
     * CombatBrain._target (combat.js): who an armed NPC of ours fights. Our police keep to us; any other
     * fighter that another player hurt last (and lately) goes after that player, or their car.
     */
    npcTarget(brain, a) {
      if (!a || !a._mpBy || a.faction === 'police' || a.faction === 'vpd') return null;
      const g = this.game;
      if (!(g.time - (a._mpByT || -99) < PROVOKED) || (a.hitTime || 0) > (a._mpByT || 0) + 0.05) return null;
      const r = this.s.puppets && this.s.puppets.players.get(a._mpBy);
      if (!r || !r.ring.n || r.mode === 4 || r.mode === 8 || r.mode === 9 || Math.hypot(r.pos.x - a.pos.x, r.pos.z - a.pos.z) > 90) return null;
      if (r.mode === 5 || r.mode === 6) {
        const v = r.vnid ? this.s.puppets.vehicles.get(r.vnid) : null;
        return v || null;
      }
      return this._proxy(r);
    }

    /** CombatBrain: can this NPC see a remote target? (police.canSee is about our own player.) */
    los(a, t) {
      const g = this.game;
      const ox = a.pos.x;
      const oy = a.pos.y + 1.5;
      const oz = a.pos.z;
      const dx = t.pos.x - ox;
      const dy = t.pos.y + 1.2 - oy;
      const dz = t.pos.z - oz;
      const l = Math.hypot(dx, dy, dz) || 1;
      const hit = g.physics.raycast(ox, oy, oz, dx / l, dy / l, dz / l, Math.max(0, l - 0.5), { flags: VH.COLLIDE.SHOTS });
      return !hit;
    }

    /** combat.npcFire / npcMelee: one of our NPCs' rounds (or blows) reached a remote player. */
    npcHit(a, r, w, dist, head) {
      if (!r || !this._target(r) || !this._hurtable(r) || !a || !a.netId) return;
      this.s._ev(['pv', r.id, 'n', w.id, head ? 1 : 0, 1, Math.round(dist), a.netId]);
    }

    // ------------------------------------------------- the victim's side
    /** pv [from, kind, weapon, head, n, dist, npcNid?] for us (MPSession._event). */
    onPv(e) {
      const g = this.game;
      const p = g.player;
      const from = e[1];
      const kind = e[2];
      const weapon = String(e[3]);
      const head = !!e[4];
      const n = Math.max(1, e[5] | 0);
      if (this.protectedNow || p.isDead || p.state === 'dead' || this.held()) return;
      const r = this.s.puppets && this.s.puppets.players.get(from);
      if (!r || !r.ring.n) return;
      // Not in the same vehicle as them (the passenger and the driver).
      const my = p.inVehicle ? p.vehicle : null;
      if (my && (p.passengerOf === from || (r.mode === 6 && r.vnid && my.netId === r.vnid))) return;
      // Where it came from: them, or the NPC of theirs that fired.
      let src = r.pos;
      let srcY = r.pos.y + 1.5;
      if (kind === 'n') {
        const ent = this.s.world && this.s.world.ents.get(e[7]);
        if (!ent || !ent.obj || ent.mine) return;
        src = ent.obj.pos;
        srcY = src.y + 1.4;
      }
      const isVeh = !!VEHICLE_GUNS[weapon];
      const w = isVeh ? null : VH.Combat && VH.Combat.def(weapon);
      if (!isVeh && !w) return;
      const range = isVeh ? (weapon === 'tankmg' ? 220 : 320) : w.range || 40;
      const me = p.inVehicle ? p.vehicle.pos : p.pos;
      const dist = Math.hypot(me.x - src.x, me.z - src.z);
      const sp = kind === 'n' ? 0 : Math.hypot(r.vel.x, r.vel.z);
      if (dist > range * 1.25 + 4 + sp * 0.3) return;
      // A lenient line of sight (lag: the shooter saw an older picture): dropped only when both rays
      // are blocked by more than a metre of solid.
      if (kind !== 'm' && dist > 3 && this._blocked(src.x, srcY, src.z, me.x, me.y + 1.1, me.z) && this._blocked(src.x, srcY, src.z, me.x, me.y + 1.6, me.z)) return;
      // The rate again, per attacker (pellets come as one event per shot).
      const rate = isVeh ? (weapon === 'tankmg' ? 11 : 18) : w.fireRate || 3;
      const key = kind === 'n' ? -e[7] : from;
      let list = this.rates.get(key);
      if (!list) this.rates.set(key, (list = []));
      const now = performance.now();
      while (list.length && now - list[0] >= 1000) list.shift();
      if (list.length >= rate * 1.25 + 1) return;
      list.push(now);
      if (this.rates.size > 24) this.rates.clear();
      // The damage (the attacker never says how much).
      let dmg;
      if (isVeh) dmg = VEHICLE_GUNS[weapon] * PVP_SCALE.vehicle;
      else if (kind === 'n') {
        const base = VH.Data.weaponDamage ? VH.Data.weaponDamage(w, dist, false) : w.damage || 20;
        dmg = w.kind === 'melee' ? (w.damage || 10) * 0.6 : base * 0.55 * (w.pellets > 1 ? Math.min(w.pellets, 4) * 0.55 : 0.55);
      } else if (kind === 'm') dmg = (w.damage || 12) * (PVP_SCALE[w.slot] || 0.7);
      else if (kind === 's') dmg = 0;
      else {
        const one = VH.Data.weaponDamage ? VH.Data.weaponDamage(w, dist, false) : w.damage || 20;
        const mult = head ? Math.min(w.headshotMult || 2, HEAD_CAP) : 1;
        dmg = one * mult * (w.pellets > 1 ? Math.min(n, w.pellets) : 1) * (PVP_SCALE[w.slot] || 0.4);
      }
      this.lastAttacker = { id: kind === 'n' ? 0 : from, weapon, t: g.time, npc: kind === 'n' };
      if (kind === 'n') this.lastAttacker.by = from; // (their NPC: no credit, but who sent it)
      const dx = me.x - src.x;
      const dz = me.z - src.z;
      const l = Math.hypot(dx, dz) || 1;
      if (kind === 's') {
        if (!p.inVehicle && p.state !== 'knocked') {
          p.vel.x += (dx / l) * 1.2;
          p.vel.z += (dz / l) * 1.2;
          p.knock(1, 'pvp');
        }
        if (g.audio.stunCrackle) g.audio.stunCrackle(0, 0.8);
      } else if (kind === 'm' && w.slot === 'melee' && !p.inVehicle) {
        // A heavy blow knocks you down.
        p.vel.x += (dx / l) * (w.knockback || 4);
        p.vel.z += (dz / l) * (w.knockback || 4);
        p.vel.y = 2;
        p.knock(dmg, kind === 'n' ? 'bullet' : 'pvp');
      } else p.damage(dmg, kind === 'n' ? 'bullet' : kind === 'm' ? 'melee' : 'pvp');
      if (kind === 'm' && g.audio.meleeHit) g.audio.meleeHit(w.slot === 'melee' ? 'blunt' : 'fist');
      if (g.audio.playerHit && kind !== 's') g.audio.playerHit(g.combat.pan(src.x, src.z), p.armor > 0);
      VH.events.emit('player:shot', { from: null, x: src.x, z: src.z, damage: dmg });
    }

    /** More than a metre of solid between two points (both ways along the ray). */
    _blocked(ax, ay, az, bx, by, bz) {
      const ph = this.game.physics;
      const dx = bx - ax;
      const dy = by - ay;
      const dz = bz - az;
      const l = Math.hypot(dx, dy, dz) || 1;
      const o = { flags: VH.COLLIDE.SHOTS };
      const f = ph.raycast(ax, ay, az, dx / l, dy / l, dz / l, l, o);
      if (!f) return false;
      const b = ph.raycast(bx, by, bz, -dx / l, -dy / l, -dz / l, l, o);
      if (!b) return false;
      return l - f.t - b.t > 1;
    }

    /**
     * A blast from another player's game (the `fx` x event, `by` its sender): our own body takes it. In a
     * car the car takes it, as in single player (mp-world.js remoteBlast); if that wrecks it with us
     * inside, the knock-out is the sender's doing.
     */
    remoteBlast(x, y, z, scale, by) {
      const g = this.game;
      const p = g.player;
      if (p.isDead) return;
      const radius = 6 * clamp(scale, 0.3, 2) + 1.5;
      // (On his own bike he's in the open: the on-foot rules below, and blastDamage throws him off. bikes.js leaves him to us.)
      const v0 = p.vehicle;
      const bike = p.inVehicle && v0.isBike && v0.driver === 'player' && !v0.puppet && !p.passengerOf;
      if (p.inVehicle && !bike) {
        const v = p.vehicle;
        if (by && by !== this.s.id && !p.passengerOf && v && Math.hypot(v.pos.x - x, v.pos.y + 0.8 - y, v.pos.z - z) < radius + (v.hz || 2)) this.lastAttacker = { id: by, weapon: 'blast', t: g.time };
        return;
      }
      const d = Math.hypot(p.pos.x - x, p.pos.y + 0.9 - y, p.pos.z - z);
      if (d >= radius) return;
      if (this.protectedNow || this.held()) return;
      if (by && by !== this.s.id) this.lastAttacker = { id: by, weapon: 'blast', t: g.time };
      g.combat.blastDamage(x, y, z, radius, 200 * clamp(scale, 0.3, 2), 'remote');
    }

    /** A player's hit on the car we are driving (mp-world.js `hi`): if it wrecks with us in it, that's their doing. */
    carHit(from, weapon) {
      const p = this.game.player;
      if (!from || from === this.s.id || !p.inVehicle || p.passengerOf) return;
      this.lastAttacker = { id: from, weapon: /^[\w-]{1,24}$/.test(weapon) ? weapon : 'blast', t: this.game.time };
    }

    /**
     * Run over (player.js tells us just before the knock): another player's car moving fast is their
     * doing (§8.3). Protected (or held), we're knocked down all the same, but it costs no health.
     */
    _hitByCar(e) {
      const g = this.game;
      const v = e && e.v;
      if (!v || !v.puppet) return;
      if (this.protectedNow || this.held()) {
        e.damage = 0;
        return;
      }
      if ((e.speed || 0) > 6 && v.puppet.owner && v.puppet.driven) this.lastAttacker = { id: v.puppet.owner, weapon: 'car', t: g.time };
    }

    // ------------------------------------------------ knocked out, the feed
    /** main.js player:died online. Returns true when another player did it (our own words for it). */
    onDied(e) {
      const g = this.game;
      // Rammed until our car went up with us in it, all inside one physics step (frame() hadn't seen it).
      if (!(this.lastAttacker && this.lastAttacker.id && g.time - this.lastAttacker.t < CREDIT) && this._v && this._v.wrecked) this._rammed(this._v);
      const L = this.lastAttacker;
      const by = L && L.id && g.time - L.t < CREDIT ? L.id : 0;
      const how = typeof (e && e.source) === 'string' ? e.source : 'crash';
      const weapon = by ? L.weapon : how;
      this.s._ev(['ko', by, String(weapon).replace(/[^\w-]/g, '').slice(0, 24) || 'x', how.replace(/[^\w-]/g, '').slice(0, 24) || 'x']);
      this.lastAttacker = null;
      if (!by) return false;
      const r = this.s.puppets && this.s.puppets.players.get(by);
      g.hud.notify({ title: 'Knocked out', text: (r ? r.name : 'Another player') + ' took you out. Back on your feet at the hospital in a moment.', icon: '✕', tone: 'bad' });
      return true;
    }

    /** K [killerId, victimId, weapon, how, farm]: the kill feed, for everyone. */
    onK(e) {
      const g = this.game;
      const S = this.s;
      const killer = e[1] | 0;
      const victim = e[2] | 0;
      const name = (id) => (id === S.id ? S.name : (S.puppets && S.puppets.players.get(id) || {}).name || 'Someone');
      const w = VH.Combat && VH.Combat.def(String(e[3]));
      const what = killer ? (w ? w.name : e[3] === 'car' ? 'a car' : e[3] === 'blast' ? 'a blast' : e[3] === 'tankmg' ? 'the tank' : e[3] === 'airgun' ? 'a jet' : '') : '';
      const line = killer ? name(killer) + ' took out ' + name(victim) + (what ? ' (' + what + ')' : '') : name(victim) + ' was knocked out';
      if (S.ui) S.ui.kill(line, killer === S.id || victim === S.id);
      if (killer === S.id && victim !== S.id) {
        g.combat._hit('kill');
        // Our own police: knocking out a player is like knocking out anyone (§8.4).
        const r = S.puppets && S.puppets.players.get(victim);
        if (g.police && r) g.police.crime('killPed', r.pos.x, r.pos.z);
        if (e[5] && S.ui) S.ui.system('Give ' + name(victim) + ' a break: they\'re protected for ' + FARM_PROTECT + ' s.');
      }
      if (victim === S.id) {
        this._farmedBy = e[5] ? killer : 0;
        this._downBy = killer;
        if (e[5] && S.ui) S.ui.system(name(killer) + ' keeps knocking you out: you\'re protected for ' + FARM_PROTECT + ' s when you\'re back up.');
      }
    }

    /** The hospital to wake up at (§8.4): the nearest, but not one by whoever knocked us out. */
    hospital(x, z, list) {
      const by = this._downBy && this.s.puppets ? this.s.puppets.players.get(this._downBy) : null;
      let best = null;
      let bd = Infinity;
      for (const h of list) {
        let d = Math.hypot(h.x - x, h.z - z);
        if (by && by.ring.n) {
          const dk = Math.hypot(h.x - by.pos.x, h.z - by.pos.z);
          if (this._farmedBy) d = -dk; // farmed: the hospital furthest from them
          else if (dk < 120 && Math.hypot(by.pos.x - x, by.pos.z - z) > 120) d += 100000;
        }
        if (d < bd) {
          bd = d;
          best = h;
        }
      }
      return best;
    }

    /** Back on our feet at the hospital (MPSession.respawnTick). */
    respawned() {
      const t = this._farmedBy ? FARM_PROTECT : PROTECT;
      this.protect(t);
      this.game.hud.showToast('Protected for ' + t + ' s: other players can\'t hurt you (firing or getting in a car ends it).');
      this._farmedBy = 0;
      this._downBy = 0;
      this.lastAttacker = null;
    }

    // ---------------------------------------------------- car-jacking (§8.5)
    /** jk for the car we are driving: a player wants it. Give it up if it's slow and on the ground. */
    onJack(from, v) {
      const g = this.game;
      const p = g.player;
      const r = this.s.puppets && this.s.puppets.players.get(from);
      if (!r || p.vehicle !== v || p.passengerOf || this._jacked) return false;
      const air = (v.kind === 'plane' || v.kind === 'heli') && !v.grounded;
      if (v.speed > JACK_SPEED || air || v.kind === 'tank' || v.kind === 'boat' || this.protectedNow || v.wrecked) return false;
      if (Math.hypot(r.pos.x - v.pos.x, r.pos.z - v.pos.z) > 8) return false;
      this._jacked = { nid: v.netId, from, t: g.time };
      // Passengers (§7.9) are put out too: the car is someone else's now.
      const world = this.s.world;
      if (world && world.passengers) for (const [id, q] of world.passengers) if (q.nid === v.netId) world.passengers.delete(id);
      g.vehicles.exitVehicle();
      const side = Math.sign((r.pos.x - v.pos.x) * Math.cos(v.yaw) - (r.pos.z - v.pos.z) * Math.sin(v.yaw)) || 1;
      p.vel.x -= Math.cos(v.yaw) * side * 3;
      p.vel.z += Math.sin(v.yaw) * side * 3;
      p.knock(5, 'jacked');
      this.lastAttacker = { id: from, weapon: 'fists', t: g.time };
      g.hud.showToast(r.name + ' took your ' + ((VH.Vehicle && VH.Vehicle.typeSpec && (VH.Vehicle.typeSpec(v.type) || {}).name) || 'car') + '!');
      this.s._ev(['tk', 0, 0, v.netId, from]);
      return true;
    }

    /**
     * C [0, 0, toId, nid] for a player's own vehicle (not street life): it changed hands. Ours given
     * away becomes the new owner's puppet; one given to us becomes ours (and in we get); anyone else's
     * puppet just has a new owner.
     */
    onHandOver(owner, nid) {
      const S = this.s;
      const g = this.game;
      const P = S.puppets;
      if (!P) return false;
      const mine = S.owned.get(nid);
      if (mine && owner !== S.id) {
        S.owned.delete(nid);
        S.pendingD.delete(nid);
        if (g.player.vehicle === mine && !g.player.passengerOf) g.vehicles.exitVehicle();
        P.adopt(mine, nid, owner, S.descriptors.get(nid) || null);
        return true;
      }
      const v = P.vehicles.get(nid);
      if (!v) return false;
      if (owner !== S.id) {
        v.puppet.owner = owner;
        v.puppet.orphanAt = 0;
        return true;
      }
      // Ours now (we jacked it): the physics take over from where the puppet stands.
      // (Its descriptor as we last heard it, sent again under our name: a boat its owner had already let go,
      // mp-world.js _askToEnter, is one the server has forgotten, and without it nobody else could draw it. The same
      // descriptor the server still has changes nothing there.)
      // (A spot's boat we only ever saw moored is our own spot boat, adopted as theirs with no descriptor: one made here.)
      const pd = S.descriptors.get(nid) || v.puppet.d || S._descriptor(v, nid);
      if (pd && pd[0] === nid) {
        S.descriptors.set(nid, pd);
        S.pendingD.set(nid, pd.slice());
      }
      P.vehicles.delete(nid);
      v.puppet = null;
      v.netStatic = false;
      v.persistent = true;
      v.keep = false;
      v.sleeping = false;
      v.prevPos.copy(v.pos);
      v.prevYaw = v.yaw;
      v.controller = null;
      v.driver = null;
      v.role = 'abandoned';
      v.input.accel = 0;
      v.netId = nid;
      S.owned.set(nid, v);
      const J = S.world && S.world._jack;
      if (J && J.nid === nid && !J.lift) {
        S.world._jack = null;
        const V = g.vehicles;
        const p = g.player;
        if (!V.entering && !p.inVehicle && (p.state === 'ground' || p.state === 'air') && Math.hypot(v.pos.x - p.pos.x, v.pos.z - p.pos.z) < 9) {
          const d0 = V._doorPoint(v, J.side || 1, 0.5, {});
          V.beginEnter({ v, side: J.side || 1, x: d0.x, z: d0.z });
        } else if (p.state === 'swim' && p.swim && v.kind === 'boat' && Math.hypot(v.pos.x - p.pos.x, v.pos.z - p.pos.z) < 9) {
          p.swim.tryBoard(v); // (asked for from the water: up over its side, swim.js)
        }
      }
      return true;
    }
  }

  /**
   * A ray (o + t d, d of unit length) against an upright capsule standing at (cx, cy, cz), radius r,
   * height h (a cylinder with round ends is near enough: the ends are where the head and feet are).
   * Returns t in [0, maxT), or -1.
   */
  function rayCapsule(ox, oy, oz, dx, dy, dz, cx, cy, cz, r, h, maxT) {
    const px = ox - cx;
    const pz = oz - cz;
    const a = dx * dx + dz * dz;
    const b = px * dx + pz * dz;
    const c = px * px + pz * pz - r * r;
    let t0;
    let t1;
    if (a < 1e-9) {
      if (c > 0) return -1;
      t0 = -Infinity;
      t1 = Infinity;
    } else {
      const disc = b * b - a * c;
      if (disc < 0) return -1;
      const sq = Math.sqrt(disc);
      t0 = (-b - sq) / a;
      t1 = (-b + sq) / a;
    }
    // Clip to the slab cy .. cy + h.
    const y0 = cy;
    const y1 = cy + h;
    if (Math.abs(dy) < 1e-9) {
      if (oy < y0 || oy > y1) return -1;
    } else {
      let s0 = (y0 - oy) / dy;
      let s1 = (y1 - oy) / dy;
      if (s0 > s1) {
        const k = s0;
        s0 = s1;
        s1 = k;
      }
      t0 = Math.max(t0, s0);
      t1 = Math.min(t1, s1);
    }
    if (t0 > t1 || t1 < 0) return -1;
    const t = Math.max(0, t0);
    return t < maxT ? t : -1;
  }

  MPCombat.PVP_SCALE = PVP_SCALE;
  MPCombat.rayCapsule = rayCapsule;
  VH.MPCombat = MPCombat;
})();
