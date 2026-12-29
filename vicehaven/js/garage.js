/*
 * garage.js — Jay's lock-up: the garage next to Torque Monkeys Ironside
 * (tuneshops.js builds it). Buy it at the For Sale board by its door; then
 * any car or bike left inside is kept, with its tuning, colour and damage,
 * in one of four bays, saved with the game. The roller door opens as Jay
 * comes up to it. Drive one out and it's out.
 *
 *   The cars are real cars, parked in their bays, whenever Jay is nearby
 *   (and nothing at all when he isn't: the list is all that's kept).
 *   Torque Monkeys tow a tuned car of Jay's home when it's left behind
 *   somewhere (if there's a free bay), so the work is never lost.
 *   The phone's Garage app lists them; Dee, the shop's runner, brings one
 *   to the kerb near Jay for a fee (game.garage.deliver(i)).
 *
 *   game.garage.owned          bought?
 *   game.garage.cars           [{ type, color, mods, health, neonOn }] (up to SLOTS)
 *   game.garage.deliver(i)     → true, or a word on why not
 *   garage:bought  garage:stored { v }  garage:delivered { v }   (achievements.js, rep.js)
 *
 * Not online: Multiplayer saves to the online profile, so the lock-up stays shut there.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const PRICE = 40000;
  const SLOTS = 4;
  const FEE = 500; //        a delivery
  // (Only once the door could be opening: beyond it the shut door hides them, so they'd only cost frame time.)
  const NEAR = 50; //        metres: the stored cars are in their bays within this
  const FAR = 70; //         and taken away past this
  const DOOR_OPEN = 22; //   the door opens when Jay is this close
  const FROM = 'Dee · Torque Monkeys';

  let K = null;
  function kit() {
    if (!K) K = VH.Stores && VH.Stores.kit;
    return K;
  }

  class Garage {
    constructor(game) {
      this.game = game;
      this.s = (game.layout.tuneshops || []).find((s) => s.lock) || null;
      this.ok = !!this.s && !!kit() && !!VH.TuneShops && !!VH.Tuning;
      this.saveKey = 'garage';
      this.owned = false;
      this.cars = [];
      this.slots = []; //   the bays: { car (an entry of this.cars) | null, v: the parked vehicle | null }
      this.delivery = null; // { car, t, v }
      this.towed = 0;
      this.delivered = 0;
      this._door = 0; //    0 up .. 1 down
      this._doorMesh = null;
      this._col = null;
      this._t = 0;
      this._fullTold = false;
      if (!this.ok) return;
      for (let i = 0; i < SLOTS; i++) this.slots.push({ car: null, v: null });
      const s = this.s;
      const y = game.physics.groundHeight(s.forSale.x, s.forSale.z, 2) + 1;
      game.interaction.register({ id: 'tune_lockup', kind: 'tuneLockup', x: s.forSale.x, y, z: s.forSale.z, radius: 2.4, label: 'Buy the lock-up', price: PRICE });
      game.interaction.on('tuneLockup', () => this._buy());
      this._makeDoor(); // (shut from the start: from down the road it's a closed garage)
      VH.events.on('vehicle:removed', (e) => this._towHome(e));
      VH.events.on('tune:bought', (e) => {
        if (e && e.v) e.v.jays = true; // (his car now: towed home if he leaves it)
      });
      VH.events.on('vehicle:enter', (e) => {
        const d = this.delivery;
        if (d && d.v && e && e.v === d.v) {
          this.delivery = null;
          d.v.persistent = false; // (an ordinary car of his from here: towed home if it's left)
        }
      });
    }

    get mpOff() {
      return !!(this._mpOff || (this.game.mp && this.game.mp.active));
    }

    /** Switched off like any world system (Outbreak, outbreak.js, turns every system off and back on). */
    set mpOff(on) {
      this._mpOff = !!on;
    }

    // ------------------------------------------------------------- buying
    _buy() {
      const g = this.game;
      if (this.mpOff) {
        g.hud.showToast('The lock-up is for the story game.');
        return 1;
      }
      if (this.owned) return 1;
      if (g.player.money < PRICE) {
        g.hud.showToast('You need ' + VH.util.formatMoney(PRICE) + '.');
        if (g.audio.fail) g.audio.fail();
        return 1;
      }
      g.player.money -= PRICE;
      VH.events.emit('money:changed', { delta: -PRICE, reason: 'lock-up' });
      this.owned = true;
      this._syncSign();
      g.hud.notify({ title: 'Lock-up bought', text: 'Four bays next to Torque Monkeys Ironside. Leave a car inside and it stays there, mods and all. The phone\'s Garage app has Dee bring one to you.', icon: '🔑', duration: 8000 });
      VH.events.emit('garage:bought', {});
      if (g.missions && !(g.mp && g.mp.active)) g.missions.autoSave();
      return 2;
    }

    _syncSign() {
      const g = this.game;
      const it = g.interaction.items.find((i) => i.id === 'tune_lockup');
      if (it) it.enabled = !this.owned && !this.mpOff;
      if (this._board) this._board.visible = !this.owned && !this.mpOff;
    }

    /** The For Sale board by the door (built when Jay first comes near). */
    _makeBoard() {
      if (this._board) return;
      const s = this.s;
      const g = this.game;
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 160;
      const x = c.getContext('2d');
      x.fillStyle = '#ff8a1f';
      x.fillRect(0, 0, 256, 160);
      x.fillStyle = '#1b1b1f';
      x.fillRect(8, 8, 240, 144);
      x.fillStyle = '#ffb21f';
      x.font = 'bold 34px Arial, sans-serif';
      x.textAlign = 'center';
      x.fillText('FOR SALE', 128, 50);
      x.fillStyle = '#ffffff';
      x.font = 'bold 22px Arial, sans-serif';
      x.fillText('LOCK-UP · 4 BAYS', 128, 86);
      x.font = 'bold 30px Arial, sans-serif';
      x.fillText(VH.util.formatMoney(PRICE), 128, 126);
      x.font = '13px Arial, sans-serif';
      x.fillStyle = '#c9c9c9';
      x.fillText('ask at Torque Monkeys', 128, 146);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const grp = new THREE.Group();
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.9, 0.08), new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.6 }));
      post.position.y = 0.95;
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.75, 0.04), [null, null, null, null, null, null].map((_, i) => (i === 4 || i === 5 ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }) : new THREE.MeshStandardMaterial({ color: 0x1b1b1f }))));
      board.position.set(0, 1.55, 0.07); // (in front of its post)
      grp.add(post, board);
      grp.position.set(s.forSale.x, g.physics.groundHeight(s.forSale.x, s.forSale.z, 2), s.forSale.z);
      grp.rotation.y = Math.atan2(-s.f.vx, -s.f.vz);
      grp.name = 'lockup-for-sale';
      for (const m of [post, board]) m.castShadow = true;
      g.scene.add(grp);
      this._board = grp;
      const ph = g.physics;
      ph.addBox(s.forSale.x - 0.12, 0, s.forSale.z - 0.12, s.forSale.x + 0.12, 2.0, s.forSale.z + 0.12, 'sign', VH.COLLIDE.ALL);
      this._syncSign();
    }

    // ----------------------------------------------------------- the door
    _makeDoor() {
      if (this._doorMesh) return;
      const s = this.s;
      const { KERB, rect, T } = kit();
      this._doorMesh = VH.TuneShops.makeDoor(this.game, s, s.lock.d0, s.lock.d1, 'lockup-door');
      const r = rect(s.f, s.lock.d0, s.vb0, s.lock.d1, s.vb0 + T);
      this._col = this.game.physics.addBox(r[0], 0, r[1], r[2], KERB + VH.TuneShops.DOOR_H, r[3], 'door', VH.COLLIDE.ALL);
      this._colFlags = this._col.flags;
      this._door = 1;
      VH.TuneShops.setDoor(this._doorMesh, 1);
    }

    _setDoor(k) {
      this._door = k;
      VH.TuneShops.setDoor(this._doorMesh, k);
      if (this._col) {
        // Solid while it's more than half down.
        const solid = k > 0.5;
        this._col.flags = solid ? this._colFlags : 0;
        this._col.disabled = !solid;
      }
    }

    // ------------------------------------------------------------- frame
    update(dt) {
      if (!this.ok) return;
      const g = this.game;
      const p = g.player;
      const s = this.s;
      const d = Math.hypot(p.pos.x - s.lockCentre.x, p.pos.z - s.lockCentre.z);
      if (d < 260) {
        this._makeBoard();
        this._makeDoor();
      }
      if (this._doorMesh) {
        const open = this.owned && !this.mpOff && d < DOOR_OPEN + (p.inVehicle ? 10 : 0);
        const want = open ? 0 : 1;
        if (this._door !== want) this._setDoor(Math.max(0, Math.min(1, this._door + Math.sign(want - this._door) * dt / 1.3)));
      }
      if (this.delivery) this._deliveryStep(dt);
      if (!this.owned || this.mpOff) return;
      this._t -= dt;
      if (this._t > 0) return;
      this._t = 0.4;
      if (d < NEAR) this._spawnAll();
      else if (d > FAR) this._despawnAll();
      this._watchInside();
    }

    /** Is (x, z) inside the lock-up? */
    _inside(x, z, pad) {
      const { T, local } = kit();
      const s = this.s;
      const [u, q] = local(s.f, x, z);
      pad = pad || 0;
      return u > s.lock.u0 - pad && u < s.lock.u1 + pad && q > s.vb0 + T - pad && q < s.vb1 - T + pad;
    }

    /** Cars left inside are taken in; cars driven out are out. */
    _watchInside() {
      const g = this.game;
      const pv = g.player.vehicle;
      for (const sl of this.slots) {
        const v = sl.v;
        if (!v) continue;
        if (v.wrecked) {
          if (sl.car) this.cars.splice(this.cars.indexOf(sl.car), 1);
          sl.car = null;
          sl.v = null;
          continue;
        }
        if (v.removed) {
          // Cleared away in its bay (the cars reset for a retry): still kept, parked again next time round.
          this._record(sl);
          sl.v = null;
          continue;
        }
        if (!this._inside(v.pos.x, v.pos.z, 0.5)) {
          // Driven (or pushed) out: no longer kept.
          this._record(sl);
          this.cars.splice(this.cars.indexOf(sl.car), 1);
          sl.car = null;
          sl.v = null;
          v.persistent = false;
          v.jays = true;
          v.keep = false;
          g.hud.showToast('Out of the lock-up.');
        } else if (v !== pv) {
          // Still in its bay (Jay sat in it and got out again): parked, not an abandoned car the streets clear away.
          v.persistent = true;
          v.role = 'parked';
        }
      }
      for (const v of g.vehicles.list) {
        if (v.removed || v.wrecked || v.puppet || v.driver === 'player' || v.driver === 'ai' || v.speed > 0.6) continue;
        if (this.slots.some((sl) => sl.v === v) || !VH.Tuning.kind(v)) continue;
        // A job's car, a duty vehicle, the King of the Road prize or a story car: not the lock-up's to keep.
        if (v.missionOwned || v.role === 'mission' || v.keep || v.storyName || v.encounter) continue;
        if (!this._inside(v.pos.x, v.pos.z, -0.2)) continue;
        if (g.player.inVehicle && g.player.vehicle === v) continue;
        const sl = this._freeBay(v);
        if (!sl) {
          if (!this._fullTold) {
            this._fullTold = true;
            g.hud.showToast('The lock-up holds four. Take one out first.');
          }
          continue;
        }
        this._fullTold = false;
        sl.car = this._entry(v);
        sl.v = v;
        this.cars.push(sl.car);
        v.persistent = true;
        v.jays = true;
        v.role = 'parked';
        if (v.spot) {
          v.spot.vehicle = null;
          v.spot = null;
        }
        g.hud.showToast('Kept in the lock-up (' + this.cars.length + ' of ' + SLOTS + ').');
        VH.events.emit('garage:stored', { v });
      }
    }

    /** The free bay nearest v (it's parked there when it comes back), or null. */
    _freeBay(v) {
      let best = null;
      let bd = Infinity;
      for (let i = 0; i < this.slots.length; i++) {
        if (this.slots[i].car) continue;
        const at = this.s.lockSpots[i];
        const d = at ? Math.hypot(at.x - v.pos.x, at.z - v.pos.z) : i;
        if (d < bd) {
          bd = d;
          best = this.slots[i];
        }
      }
      return best;
    }

    _entry(v) {
      const p = VH.Tuning.paid(v); // (the work paid for, and the colour under the paint)
      return { type: v.type, color: typeof p.color === 'number' ? p.color : null, mods: p.mods, health: Math.round(v.health), neonOn: v.neonOn !== false };
    }

    /** Bring a bay's entry up to date from its car. */
    _record(sl) {
      if (!sl.v || !sl.car) return;
      const e = this._entry(sl.v);
      Object.assign(sl.car, e);
    }

    /** Park every kept car in its bay (Jay is coming). */
    _spawnAll() {
      for (let i = 0; i < this.slots.length; i++) {
        const sl = this.slots[i];
        if (!sl.car || sl.v) continue;
        sl.v = this._spawn(sl.car, this.s.lockSpots[i], true);
      }
    }

    _spawn(car, at, inside) {
      const g = this.game;
      if (!VH.Vehicle.typeSpec(car.type)) return null;
      // (In a bay, on the floor: the ground from high up there is the lock-up's roof.)
      const y = inside ? g.physics.groundHeight(at.x, at.z, 1.5) : undefined;
      const v = g.vehicles.spawn(car.type, at.x, at.z, at.yaw, { color: car.color === null ? undefined : car.color, persistent: true, sleeping: true, role: 'parked', y });
      v.role = 'parked';
      v.jays = true;
      if (car.mods) VH.Tuning.apply(v, car.mods);
      if (car.neonOn === false) v.neonOn = false;
      const h = Math.max(150, Math.min(1000, car.health || 1000));
      if (h < 1000) {
        v.health = h;
        v.model.setDamage(Math.max(0, Math.min(1, 1 - h / 1000)) * 0.9);
      }
      return v;
    }

    /** Jay's gone: the cars go back to being a list. */
    _despawnAll() {
      const g = this.game;
      for (const sl of this.slots) {
        const v = sl.v;
        if (!v) continue;
        if (g.player.vehicle === v) continue;
        this._record(sl);
        sl.v = null;
        v.jays = false; // (not a tow: it's in the list already)
        if (!v.removed) g.vehicles.remove(v);
      }
    }

    // ---------------------------------------------------------------- tows
    /** A tuned car of Jay's cleared away somewhere: Torque Monkeys bring it home, if a bay is free. */
    _towHome(e) {
      const v = e && e.v;
      const g = this.game;
      if (!v || e.clearing || !this.ok || !this.owned || this.mpOff || g.state === 'title') return;
      if (v.wrecked || !v.mods || this.slots.some((sl) => sl.v === v)) return;
      // Nothing left to tow: baled in the Ironside crusher, or at the bottom of the bay (sunk with Jay in it, or
      // rolled in empty). And a job's car or a story car goes with its job, not to the lock-up.
      if (v.baled || v.sunk || this._underwater(v)) return;
      if (v.missionOwned || v.role === 'mission' || v.keep || v.storyName || v.encounter || this._jobCar(v)) return;
      if (this.delivery && this.delivery.v === v) this.delivery = null;
      const sl = this.slots.find((q) => !q.car);
      if (!sl) return;
      sl.car = this._entry(v);
      this.cars.push(sl.car);
      this.towed++;
      const spec = VH.Vehicle.typeSpec(v.type) || {};
      g.dialogue.text(FROM, 'Found your ' + (spec.name || 'car') + ' dumped on the street. Towed it back to the lock-up, no charge. Look after it, yeah?');
    }

    /** Below the water's surface where it was cleared away. */
    _underwater(v) {
      if (!VH.Water || !VH.Water.surface) return false;
      const wy = VH.Water.surface(v.pos.x, v.pos.z);
      return wy !== null && wy !== undefined && v.pos.y < wy - 0.3;
    }

    /** One of a running story job's or heist job's cars (they clear their own cars away when the job ends). */
    _jobCar(v) {
      const g = this.game;
      const run = g.missions && g.missions.run;
      if (run && run.cars) for (const c of run.cars.values()) if (c === v) return true;
      const j = g.casinoHeist && g.casinoHeist.job;
      return !!(j && j.cars && j.cars.indexOf(v) >= 0);
    }

    // ------------------------------------------------------------ delivery
    /** Dee brings car i to the kerb near Jay. true, or why not. */
    deliver(i) {
      const g = this.game;
      if (!this.ok) return 'No lock-up here.';
      if (this.mpOff) return 'Not online.';
      if (!this.owned) return 'Buy the lock-up first (Torque Monkeys Ironside).';
      if (this.delivery) return 'Dee is already on the way with one.';
      const car = this.cars[i];
      if (!car) return 'No car there.';
      if (VH.util.jayBusy(g)) return 'Not in the middle of a job.'; // (any job: core.js)
      if (g.player.money < FEE) return 'You need ' + VH.util.formatMoney(FEE) + '.';
      const sl = this.slots.find((q) => q.car === car);
      if (sl && sl.v) {
        if (g.player.vehicle === sl.v) return "You're sitting in it.";
        sl.v.jays = false;
        g.vehicles.remove(sl.v);
      }
      if (sl) {
        sl.car = null;
        sl.v = null;
      }
      this.cars.splice(i, 1);
      g.player.money -= FEE;
      VH.events.emit('money:changed', { delta: -FEE, reason: 'delivery' });
      this.delivery = { car, t: 14, v: null };
      const spec = VH.Vehicle.typeSpec(car.type) || {};
      g.dialogue.text(FROM, 'On it. Your ' + (spec.name || 'car') + "'ll be at the kerb near you in a minute. It's on your map when it's there.");
      return true;
    }

    _deliveryStep(dt) {
      const d = this.delivery;
      const g = this.game;
      if (d.v) {
        if (d.v.removed || d.v.wrecked) this.delivery = null;
        return;
      }
      d.t -= dt;
      if (d.t > 0 || g.state !== 'playing') return;
      const p = g.player.pos;
      let best = null;
      let bd = Infinity;
      for (const s of g.vehicles.spots || []) {
        if (s.vehicle || s.used) continue;
        const dist = Math.hypot(s.x - p.x, s.z - p.z);
        if (dist < 22 || dist > 110) continue;
        if (g.vehicles.list.some((o) => Math.hypot(o.pos.x - s.x, o.pos.z - s.z) < 5)) continue;
        const score = Math.abs(dist - 40);
        if (score < bd) {
          bd = score;
          best = s;
        }
      }
      if (!best) {
        // Nowhere at a kerb near him (the airfield, the countryside): try again in a little while.
        d.t = 5;
        return;
      }
      best.used = true;
      const v = this._spawn(d.car, { x: best.x, z: best.z, yaw: best.heading });
      if (!v) {
        this.delivery = null;
        return;
      }
      d.v = v;
      g.hud.notify({ title: '✉ ' + FROM, text: "It's here. Keys are in it.", icon: '🔧', duration: 5000 });
      if (d.again) return; // (brought again after a load: counted the first time)
      this.delivered++;
      VH.events.emit('garage:delivered', { v });
    }

    // ------------------------------------------------------------ the phone
    /** The phone's Garage app (phone.js calls it). */
    static phonePage(phone, box) {
      const g = phone.game;
      const G = g.garage;
      const el = (t, c, x) => VH.util.el(t, c, x);
      box.textContent = '';
      box.append(phone._head('Lock-up'));
      const s = el('div', 'ph-scroll ph-garage');
      if (!G || !G.ok) {
        s.append(phone._soon('Lock-up', "Torque Monkeys aren't answering."));
        box.append(s);
        return;
      }
      const money = VH.util.formatMoney;
      if (G.mpOff) {
        s.append(el('div', 'ph-garage-note', 'The lock-up is for the story game: online, your cars stay put.'));
      } else if (!G.owned) {
        s.append(el('div', 'ph-garage-note', 'A lock-up with four bays next to Torque Monkeys Ironside, for ' + money(PRICE) + '. Leave a car inside and it stays, mods and all; Dee brings one to you for ' + money(FEE) + '. Buy it at the board by its door.'));
        const go = el('div', 'ph-garage-car');
        go.append(el('b', '', 'Set GPS to the lock-up'), el('span', '', 'Torque Monkeys Ironside' + (G.s.road ? ', ' + G.s.road : '')));
        phone._nav(go, 'garage:gps', () => {
          if (g.setWaypoint) g.setWaypoint({ x: G.s.lockDoor.x, z: G.s.lockDoor.z, name: 'The lock-up' });
          g.hud.showToast('GPS set to the lock-up.');
        });
        s.append(go);
      } else {
        s.append(el('div', 'ph-garage-note', G.cars.length + ' of ' + SLOTS + ' bays full. Choose one and Dee brings it to the kerb near you (' + money(FEE) + ').'));
        G.cars.forEach((car, i) => {
          const spec = VH.Vehicle.typeSpec(car.type) || {};
          const row = el('div', 'ph-garage-car');
          const t = el('b', '');
          const sw = el('i', '');
          sw.style.background = '#' + ((car.mods && typeof car.mods.c1 === 'number' ? car.mods.c1 : car.color) || 0).toString(16).padStart(6, '0');
          t.append(sw, [spec.make, spec.name].filter(Boolean).join(' '));
          row.append(t, el('span', '', VH.Tuning.describe(car.mods) + (car.health < 600 ? ' · needs work' : '')), el('em', '', 'Deliver · ' + money(FEE)));
          phone._nav(row, 'garage:' + i, () => {
            const r = G.deliver(i);
            if (r === true) phone.close();
            else g.hud.showToast(r);
          });
          s.append(row);
        });
        if (!G.cars.length) s.append(el('div', 'ph-garage-note', 'Nothing in it yet: drive a car in and get out.'));
        if (G.delivery) s.append(el('div', 'ph-garage-note', 'Dee is on the way with one.'));
        const go = el('div', 'ph-garage-car');
        go.append(el('b', '', 'Set GPS to the lock-up'), el('span', '', 'Torque Monkeys Ironside'));
        phone._nav(go, 'garage:gps', () => {
          if (g.setWaypoint) g.setWaypoint({ x: G.s.lockDoor.x, z: G.s.lockDoor.z, name: 'The lock-up' });
          g.hud.showToast('GPS set to the lock-up.');
        });
        s.append(go);
      }
      box.append(s);
    }

    // ---------------------------------------------------------- contract
    blips(out) {
      if (!this.ok || this.mpOff) return;
      out.push({ x: this.s.lockDoor.x, z: this.s.lockDoor.z, type: 'garage', label: this.owned ? 'Your lock-up' : 'Lock-up for sale', noRim: true });
      const d = this.delivery;
      if (d && d.v && !d.v.removed) {
        const spec = VH.Vehicle.typeSpec(d.v.type) || {};
        out.push({ x: d.v.pos.x, z: d.v.pos.z, type: 'garage', label: 'Your ' + (spec.name || 'car'), flash: true });
      }
    }

    stats() {
      if (!this.ok || !this.owned) return [];
      return [['Cars in the lock-up', this.cars.length + ' of ' + SLOTS], ['Cars Dee brought you', String(this.delivered)]];
    }

    serialize() {
      const pv = this.game.player.vehicle;
      const cars = [];
      for (let i = 0; i < this.slots.length; i++) {
        const sl = this.slots[i];
        if (!sl.car) continue;
        this._record(sl);
        // Jay's sitting in it: the save keeps it as his car (missions.js), not twice. Out again in its bay, it's kept again.
        if (sl.v && sl.v === pv && !sl.v.wrecked && !sl.v.burning) continue;
        cars.push(Object.assign({}, sl.car, { bay: i }));
      }
      // A car Dee is bringing, or that's waiting at the kerb, is still his (and paid for): she brings it again after a load.
      const d = this.delivery;
      const delivery = d && !(d.v && (d.v.removed || d.v.wrecked)) ? Object.assign({}, d.car) : null;
      return { owned: this.owned, cars, delivery, towed: this.towed, delivered: this.delivered };
    }

    load(d) {
      if (!this.ok) return;
      d = d || {};
      this._clearCars();
      this.owned = !!d.owned;
      this.cars = [];
      const later = [];
      for (const c of Array.isArray(d.cars) ? d.cars : []) {
        const e = checked(c);
        if (!e || this.cars.length >= SLOTS) continue;
        this.cars.push(e);
        // Back in its own bay (older saves: in order).
        const b = c.bay;
        if (Number.isInteger(b) && b >= 0 && b < SLOTS && !this.slots[b].car) this.slots[b].car = e;
        else later.push(e);
      }
      for (const e of later) this.slots.find((q) => !q.car).car = e;
      const dc = this.owned ? checked(d.delivery) : null;
      if (dc) this.delivery = { car: dc, t: 6, v: null, again: true };
      this.towed = d.towed || 0;
      this.delivered = d.delivered || 0;
      this._syncSign();
    }

    _clearCars() {
      for (const sl of this.slots) {
        if (sl.v && !sl.v.removed) {
          sl.v.jays = false;
          if (this.game.player.vehicle !== sl.v) this.game.vehicles.remove(sl.v);
        }
        sl.v = null;
        sl.car = null;
      }
      if (this.delivery && this.delivery.v && !this.delivery.v.removed && this.game.player.vehicle !== this.delivery.v) {
        this.delivery.v.jays = false;
        this.game.vehicles.remove(this.delivery.v);
      }
      this.delivery = null;
    }

    stop() {}

    reset() {
      if (!this.ok) return;
      this._clearCars();
      this.owned = false;
      this.cars = [];
      this.towed = 0;
      this.delivered = 0;
      this._syncSign();
    }
  }

  /** A saved car entry, checked (or null). */
  function checked(c) {
    if (!c || typeof c.type !== 'string' || !VH.Vehicle.typeSpec(c.type)) return null;
    return { type: c.type, color: typeof c.color === 'number' ? c.color : null, mods: VH.Tuning.clean(c.mods), health: Math.max(150, Math.min(1000, +c.health || 1000)), neonOn: c.neonOn !== false };
  }

  Garage.PRICE = PRICE;
  Garage.SLOTS = SLOTS;
  Garage.FEE = FEE;
  VH.Garage = Garage;
})();
