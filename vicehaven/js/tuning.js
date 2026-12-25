/*
 * tuning.js — Torque Monkeys' work on a car: what can be fitted, what it costs,
 * and putting it on (the physics and the looks). The shops (tuneshops.js) sell
 * it, the lock-up (garage.js) keeps tuned cars, saves carry it.
 *
 *   VH.Tuning.CATS              the menu's rows: { id, name, group, cam, opts: [{ name, price, ... }] }
 *   VH.Tuning.kind(v)           'car' | 'bike' | null: what the shop can work on
 *   VH.Tuning.allowed(v, cat)   true, or why that row is shut for this car (a string)
 *   VH.Tuning.apply(v, mods)    fit everything in mods (physics and looks); v.mods = a clean copy
 *   VH.Tuning.clean(mods)       a checked copy (saves, the garage, the network), or null for a stock car
 *   VH.Tuning.value(mods)       what the work is worth (list prices)
 *   VH.Tuning.describe(mods)    'Race tune · Turbo · GT wing' (the garage's list)
 *   VH.Tuning.pack(mods) / unpack(bits)   the look in 15 bits (Multiplayer: the vehicle's kind bits)
 *
 *   new VH.Tuning(game)  a world system (game.tuning): the turbo's spool and its sounds, the neon
 *                        switch (the 'neon' key), shaders compiled before a tuned car is first seen.
 *
 * mods (every field optional, missing = as the car came):
 *   engine 0..4  turbo 0/1  brakes 0..3  susp 0..4  nitro 0..3  tyres 0..3  smoke 0..8
 *   wheels 0..12  spoiler 0..4  bonnet 0..3  bumper 0..3  c1 hex|null  c2 hex  finish 0..5
 *   livery 0..5  neon 0..7  tint 0..3  horn 0..6  plate '' (up to 8 letters and digits)
 *
 * Draw calls: the body kit is two small meshes (the painted parts share the car's paint material,
 * liveries and dents included; the rest share the trim material), a custom plate one more. Rims,
 * paint, liveries and tint only swap geometry or materials: none. The neon is a pooled light (fx.js).
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp, smoothstep } = VH.math;

  // ------------------------------------------------------------ catalogue
  const ENGINE = [
    { name: 'Stock', price: 0, acc: 1, top: 1 },
    { name: 'Street tune', price: 3000, acc: 1.1, top: 1.03 },
    { name: 'Sport tune', price: 7500, acc: 1.21, top: 1.06 },
    { name: 'Race tune', price: 15000, acc: 1.33, top: 1.1 },
    { name: 'Monkey Mk IV', price: 26000, acc: 1.46, top: 1.14 },
  ];
  const TURBO = [
    { name: 'None', price: 0 },
    { name: 'Twin-scroll turbo', price: 12000, boost: 0.24 },
  ];
  const BRAKES = [
    { name: 'Stock', price: 0, k: 1 },
    { name: 'Street pads', price: 1500, k: 1.15 },
    { name: 'Sport calipers', price: 4000, k: 1.3 },
    { name: 'Race carbon', price: 8500, k: 1.5 },
  ];
  // y: ride height (m); h: centre of gravity (weight transfer); mu: grip; steer: turn-in.
  const SUSP = [
    { name: 'Stock', price: 0, y: 0, h: 1, mu: 1, steer: 1 },
    { name: 'Lowered', price: 1800, y: -0.04, h: 0.88, mu: 1.03, steer: 1.03 },
    { name: 'Slammed', price: 4200, y: -0.075, h: 0.78, mu: 1.04, steer: 1.05 },
    { name: 'Sport coilovers', price: 3200, y: -0.02, h: 0.84, mu: 1.05, steer: 1.07 },
    { name: 'Raised', price: 1400, y: 0.07, h: 1.15, mu: 0.98, steer: 0.95, rough: true },
  ];
  // drain / fill: how quickly the meter empties while boosting and fills from style; kick: the shove.
  const NITRO = [
    { name: 'Standard tank', price: 0, drain: 1, fill: 1, kick: 1 },
    { name: 'Bigger tank', price: 3500, drain: 0.75, fill: 1.25, kick: 1.06 },
    { name: 'Twin tanks', price: 8000, drain: 0.58, fill: 1.5, kick: 1.12 },
    { name: 'Race system', price: 16000, drain: 0.45, fill: 1.8, kick: 1.2 },
  ];
  const TYRES = [
    { name: 'Stock', price: 0, mu: 1, drift: 1 },
    { name: 'Sport', price: 1200, mu: 1.06, drift: 1 },
    { name: 'Race slicks', price: 5000, mu: 1.13, drift: 1 },
    { name: 'Drift', price: 3000, mu: 0.97, drift: 0.7 },
  ];
  const SMOKE = [
    { name: 'White', price: 0, rgb: null },
    { name: 'Red', price: 600, rgb: [0.95, 0.12, 0.1] },
    { name: 'Orange', price: 600, rgb: [1, 0.45, 0.08] },
    { name: 'Yellow', price: 600, rgb: [1, 0.85, 0.1] },
    { name: 'Green', price: 600, rgb: [0.2, 0.9, 0.25] },
    { name: 'Blue', price: 600, rgb: [0.15, 0.4, 1] },
    { name: 'Purple', price: 600, rgb: [0.6, 0.2, 0.95] },
    { name: 'Pink', price: 600, rgb: [1, 0.3, 0.7] },
    { name: 'Black', price: 900, rgb: [0.08, 0.08, 0.09] },
  ];
  // style: carmodels.js WHEEL_STYLES (null = the car's own).
  const WHEELS = [
    { name: 'Stock', price: 0, style: null },
    { name: 'Fiveway alloy', price: 900, style: 'alloy' },
    { name: 'Twin split', price: 1600, style: 'split' },
    { name: 'Chrome mag', price: 2200, style: 'mag' },
    { name: 'Steelie', price: 500, style: 'steel' },
    { name: 'Offroad six', price: 1400, style: 'truck' },
    { name: 'Wire spoke', price: 2600, style: 'wire' },
    { name: 'Bronze mesh', price: 1900, style: 'mesh' },
    { name: 'Lux ten', price: 2800, style: 'lux' },
    { name: 'Slotted', price: 1700, style: 'slot' },
    { name: 'Turbine', price: 3200, style: 'turbine' },
    { name: 'Blackout', price: 1500, style: 'blackout' },
    { name: 'Gold mesh', price: 3500, style: 'goldmesh' },
  ];
  const SPOILER = [
    { name: 'None', price: 0 },
    { name: 'Ducktail lip', price: 900 },
    { name: 'Street wing', price: 1800 },
    { name: 'Twin-deck wing', price: 3200 },
    { name: 'GT wing', price: 4800 },
  ];
  const BONNET = [
    { name: 'Stock', price: 0 },
    { name: 'Power bulge', price: 1200 },
    { name: 'Twin vents', price: 1500 },
    { name: 'Ram-air scoop', price: 2400 },
  ];
  const BUMPER = [
    { name: 'Stock', price: 0 },
    { name: 'Front splitter', price: 1100 },
    { name: 'Street kit', price: 2600 },
    { name: 'Full race kit', price: 4800 },
  ];
  // Colours (sRGB hex). The first row is "the car's own colour" (c1 null).
  const COLOURS = [
    ['Candy Red', 0xc8102e], ['Blood Orange', 0xe2481c], ['Sunburst', 0xffa31a], ['Lemon', 0xf2d000],
    ['Toxic Lime', 0x8fdc1e], ['Racing Green', 0x10512e], ['Lagoon', 0x12a7a3], ['Electric Blue', 0x1a62ff],
    ['Midnight', 0x121a3d], ['Grape', 0x5b2394], ['Hot Pink', 0xff3d9a], ['Copper', 0xa8562c],
    ['Pearl White', 0xf2f1ec], ['Liquid Silver', 0xb9bec5], ['Gunmetal', 0x454a52], ['Jet Black', 0x0c0c0e],
  ];
  const PRIMARY = [{ name: "Car's own", price: 0, hex: null }].concat(COLOURS.map(([name, hex]) => ({ name, price: 400, hex })));
  const SECONDARY = COLOURS.map(([name, hex]) => ({ name, price: 300, hex }));
  const C2_DEFAULT = 12; // Pearl White
  const FINISH = [
    { name: "Car's own", price: 0, id: '' },
    { name: 'Gloss', price: 300, id: 'gloss' },
    { name: 'Metallic', price: 900, id: 'metallic' },
    { name: 'Matte', price: 1500, id: 'matte' },
    { name: 'Pearl', price: 2500, id: 'pearl' },
    { name: 'Chrome', price: 12000, id: 'chrome' },
  ];
  const LIVERY = [
    { name: 'None', price: 0 },
    { name: 'Twin stripes', price: 1200 },
    { name: 'Two-tone', price: 1500 },
    { name: 'Side bolt', price: 1800 },
    { name: 'Flames', price: 3000 },
    { name: 'Chequered bonnet', price: 2000 },
  ];
  // rgb: linear, bright (it is light).
  const NEON = [
    { name: 'None', price: 0, rgb: null },
    { name: 'Ice blue', price: 2000, rgb: [0.25, 0.75, 2.2] },
    { name: 'Lime', price: 2000, rgb: [0.6, 2.2, 0.2] },
    { name: 'Hot pink', price: 2000, rgb: [2.2, 0.25, 1.2] },
    { name: 'Ultraviolet', price: 2000, rgb: [1.0, 0.2, 2.4] },
    { name: 'Red', price: 2000, rgb: [2.4, 0.15, 0.1] },
    { name: 'Amber', price: 2000, rgb: [2.4, 0.9, 0.1] },
    { name: 'White', price: 2000, rgb: [1.8, 1.8, 1.9] },
  ];
  const TINT = [
    { name: 'None', price: 0 },
    { name: 'Light smoke', price: 300 },
    { name: 'Dark smoke', price: 600 },
    { name: 'Limo black', price: 1000 },
  ];
  // style: tuning-audio.js horn styles (null = the car's own).
  const HORN = [
    { name: 'Stock', price: 0, style: null },
    { name: 'Truck', price: 400, style: 'truck' },
    { name: 'Air horns', price: 800, style: 'air' },
    { name: 'Two-tone', price: 600, style: 'twotone' },
    { name: 'Clown', price: 300, style: 'clown' },
    { name: 'Rubber duck', price: 350, style: 'duck' },
    { name: 'Musical: Monkey Business', price: 2500, style: 'tune' },
  ];
  const PLATE_PRICE = 350;

  // The orbiting camera's view of each row: yaw round the car (0 = in front), height, distance.
  const CAM = {
    front: { yaw: 0.55, y: 1.5, d: 6.2 },
    bonnet: { yaw: 0.35, y: 2.6, d: 5.4 },
    wheel: { yaw: 1.3, y: 0.75, d: 3.9 },
    side: { yaw: 1.57, y: 1.3, d: 6.6 },
    low: { yaw: 1.2, y: 0.45, d: 6.4 },
    rear: { yaw: 2.6, y: 1.6, d: 6.2 },
    plate: { yaw: 2.95, y: 1.0, d: 4.4 },
    orbit: { yaw: 0.8, y: 1.7, d: 6.8, spin: true },
  };

  // The rows of the menu. bike: true where a motorbike can have it.
  const CATS = [
    { id: 'engine', name: 'Engine', group: 'Performance', cam: 'bonnet', opts: ENGINE, bike: true },
    { id: 'turbo', name: 'Turbo', group: 'Performance', cam: 'bonnet', opts: TURBO },
    { id: 'brakes', name: 'Brakes', group: 'Performance', cam: 'wheel', opts: BRAKES, bike: true },
    { id: 'susp', name: 'Suspension', group: 'Performance', cam: 'low', opts: SUSP },
    { id: 'nitro', name: 'Nitro', group: 'Performance', cam: 'rear', opts: NITRO },
    { id: 'tyres', name: 'Tyres', group: 'Performance', cam: 'wheel', opts: TYRES, bike: true },
    { id: 'smoke', name: 'Tyre smoke', group: 'Performance', cam: 'rear', opts: SMOKE, bike: true },
    { id: 'wheels', name: 'Wheels', group: 'Looks', cam: 'wheel', opts: WHEELS },
    { id: 'spoiler', name: 'Spoiler', group: 'Looks', cam: 'rear', opts: SPOILER },
    { id: 'bonnet', name: 'Bonnet', group: 'Looks', cam: 'bonnet', opts: BONNET },
    { id: 'bumper', name: 'Body kit', group: 'Looks', cam: 'front', opts: BUMPER },
    { id: 'c1', name: 'Paint', group: 'Looks', cam: 'orbit', opts: PRIMARY, bike: true, paint: true },
    { id: 'finish', name: 'Finish', group: 'Looks', cam: 'orbit', opts: FINISH, paint: true },
    { id: 'livery', name: 'Livery', group: 'Looks', cam: 'side', opts: LIVERY, paint: true },
    { id: 'c2', name: 'Livery colour', group: 'Looks', cam: 'side', opts: SECONDARY, paint: true },
    { id: 'neon', name: 'Neon underglow', group: 'Looks', cam: 'low', opts: NEON },
    { id: 'tint', name: 'Window tint', group: 'Looks', cam: 'side', opts: TINT },
    { id: 'horn', name: 'Horn', group: 'Looks', cam: 'front', opts: HORN, bike: true },
    { id: 'plate', name: 'Number plate', group: 'Looks', cam: 'plate', opts: null },
  ];
  const BY_ID = {};
  for (const c of CATS) BY_ID[c.id] = c;
  const INTS = ['engine', 'turbo', 'brakes', 'susp', 'nitro', 'tyres', 'smoke', 'wheels', 'spoiler', 'bonnet', 'bumper', 'finish', 'livery', 'neon', 'tint', 'horn'];

  /** Upper-case letters, digits and single spaces, 8 at most. */
  function plateText(t) {
    return String(t || '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8);
  }

  /** Would the chat filter star any of it? (VH.TextFilter: the server's own filter, lib/textfilter.js.) */
  function plateRude(t) {
    const F = VH.TextFilter;
    if (!F || !t) return false;
    return /\*/.test(F.starWords(t, { names: true })) || /\*/.test(F.starWords(t.replace(/\s/g, ''), { names: true }));
  }

  // ---------------------------------------------------------------- the API
  const Tuning = {
    CATS, BY_ID, CAM, COLOURS, C2_DEFAULT, PLATE_PRICE, plateText, plateRude,

    /** 'car' (a road car: every row), 'bike' (the rows that suit one), or null. */
    kind(v) {
      if (!v || v.wrecked || v.isPolice) return null;
      if (v.isBike) return 'bike'; // (bikes.js: a bike drives as kind 'car')
      if (v.kind !== 'car' || !v.model || !(v.model instanceof VH.CarModels.CarModel)) return null; // (the bus, the kart, the monster truck: work vehicles of their own)
      return 'car';
    },

    /** Can this car have that row? true, or a word on why not. */
    allowed(v, cat) {
      const c = typeof cat === 'string' ? BY_ID[cat] : cat;
      const k = this.kind(v);
      if (!c || !k) return 'Not on this.';
      if (k === 'bike' && !c.bike) return 'Not on a bike.';
      if (k === 'car' && c.paint) {
        const d = VH.CarModels.DEFS[v.type];
        if (d && d.livery && !(d.respray && c.id === 'c1')) return "Its paintwork is part of the car.";
      }
      if (c.id === 'plate' && !(v.model && v.model._B && v.model._B.anchors && v.model._B.anchors.plates)) return 'No plate to put it on.';
      if (c.id === 'tint' && !(v.model && v.model.glassMesh)) return 'No glass to tint.';
      return true;
    },

    /** A checked copy of mods, or null when there's nothing in it. */
    clean(mods) {
      if (!mods || typeof mods !== 'object') return null;
      const out = {};
      let any = false;
      for (const id of INTS) {
        const n = BY_ID[id].opts.length;
        const x = Math.round(+mods[id] || 0);
        if (x > 0 && x < n) {
          out[id] = x;
          any = true;
        }
      }
      if (typeof mods.c1 === 'number' && isFinite(mods.c1)) {
        out.c1 = clamp(Math.round(mods.c1), 0, 0xffffff);
        any = true;
      }
      if (typeof mods.c2 === 'number' && isFinite(mods.c2)) out.c2 = clamp(Math.round(mods.c2), 0, 0xffffff);
      const pl = plateText(mods.plate);
      if (pl && !plateRude(pl)) {
        out.plate = pl;
        any = true;
      }
      return any ? out : null;
    },

    /** What the work is worth at list price. */
    value(mods) {
      const m = mods || {};
      let sum = 0;
      for (const id of INTS) if (m[id]) sum += BY_ID[id].opts[m[id]].price;
      if (typeof m.c1 === 'number') sum += PRIMARY[1].price;
      if (typeof m.c2 === 'number' && m.livery) sum += SECONDARY[0].price;
      if (m.plate) sum += PLATE_PRICE;
      return sum;
    },

    /** The headline parts, for a list. */
    describe(mods) {
      const m = mods || {};
      const bits = [];
      if (m.engine) bits.push(ENGINE[m.engine].name);
      if (m.turbo) bits.push('Turbo');
      if (m.nitro) bits.push(NITRO[m.nitro].name);
      if (m.tyres) bits.push(TYRES[m.tyres].name + ' tyres');
      if (m.spoiler) bits.push(SPOILER[m.spoiler].name);
      if (m.wheels) bits.push(WHEELS[m.wheels].name);
      if (m.livery) bits.push(LIVERY[m.livery].name);
      if (m.neon) bits.push(NEON[m.neon].name + ' neon');
      if (m.plate) bits.push('"' + m.plate + '"');
      return bits.length ? bits.join(' · ') : 'Stock';
    },

    /** The option row's number for a colour (c1: 0 = the car's own). */
    colourIndex(cat, hex) {
      const list = cat === 'c1' ? PRIMARY : SECONDARY;
      const i = list.findIndex((o) => o.hex === hex);
      return i < 0 ? (cat === 'c1' ? 0 : C2_DEFAULT) : i;
    },

    /**
     * What a save keeps of v: the work paid for (not a part being tried on in a Torque Monkeys menu, which
     * puts what's paid for on v._paid while it's up: tuneshops.js) and the colour under any paint.
     */
    paid(v) {
      const mods = v._paid ? this.clean(v._paid) : this.clean(v.mods);
      const b = v._tuneBase;
      return { mods, color: b && typeof b.color === 'number' ? b.color : v.model ? v.model.color : undefined };
    },

    /** Fit mods to v: the physics, the looks, the sounds. Returns v.mods. */
    apply(v, mods) {
      const k = this.kind(v);
      if (!k) return null;
      const m = this.clean(mods) || {};
      const b = baseOf(v);
      // --- performance
      const E = ENGINE[m.engine || 0];
      const S = k === 'car' ? SUSP[m.susp || 0] : SUSP[0];
      const Ty = TYRES[m.tyres || 0];
      v.topSpeed = b.topSpeed * E.top * (m.turbo && k === 'car' ? 1.04 : 1);
      v.accelG = b.accelG * E.acc;
      v.mu = b.mu * Ty.mu * S.mu;
      if (v._mu0 !== undefined) v._mu0 = v.mu; // (a bike works its grip out from this every step: bikes.js)
      v.tune = Object.assign({}, b.tune, {
        brake: b.tune.brake * BRAKES[m.brakes || 0].k,
        h: b.tune.h * S.h,
        steer: b.tune.steer * S.steer,
        assist: b.tune.assist * (Ty.drift < 1 ? 0.75 : 1),
      });
      v.driftGrip = Ty.drift;
      const N = NITRO[k === 'car' ? m.nitro || 0 : 0];
      v.nitroDrain = N.drain;
      v.nitroFill = N.fill;
      v.nitroMul = N.kick;
      v.turbo = k === 'car' && m.turbo ? TURBO[1].boost : 0;
      if (!v.turbo) v.powerMul = 1;
      v.smokeTint = SMOKE[m.smoke || 0].rgb;
      v.hornStyle = HORN[m.horn || 0].style;
      const neon = k === 'car' ? NEON[m.neon || 0].rgb : null;
      if (neon && !v.neon) v.neonOn = true; // (newly fitted: on)
      v.neon = neon;
      // --- looks
      const model = v.model;
      if (k === 'car') {
        model.rideY = S.y;
        model.setWheels(WHEELS[m.wheels || 0].style);
        if (this.allowed(v, 'c1') === true) {
          const d = VH.CarModels.DEFS[v.type];
          const hex = typeof m.c1 === 'number' ? m.c1 : b.color;
          if (d.livery) {
            if (model.color !== hex) model.setColor(hex); // (the Torrent: a colour, painted round its stripes)
          } else {
            const fin = FINISH[m.finish || 0].id;
            const liv = m.livery ? { id: m.livery, c2: typeof m.c2 === 'number' ? m.c2 : SECONDARY[C2_DEFAULT].hex } : null;
            if (model.color !== hex || (model._finishSet || '') !== fin || liveryKey(model._liv) !== liveryKey(liv && { id: liv.id, c2: liv.c2 })) model.setPaint(hex, fin, liv);
          }
        }
        model.setTint(m.tint || 0);
        fitKit(model, m);
        fitPlate(model, m.plate || '');
      } else if (model.setColor) {
        const hex = typeof m.c1 === 'number' ? m.c1 : b.color;
        if (typeof hex === 'number' && model.color !== hex) model.setColor(hex);
      }
      v.mods = Object.keys(m).length ? m : null;
      if (v._rest) v._rest = null; // (a parked car redraws once)
      return v.mods;
    },

    /** The look in 15 bits: wheels 4, spoiler 3, neon 3, ride 2 (stock, lowered, slammed, raised), livery 3. */
    pack(mods) {
      const m = mods || {};
      const ride = m.susp === 1 || m.susp === 3 ? 1 : m.susp === 2 ? 2 : m.susp === 4 ? 3 : 0;
      return ((m.wheels || 0) & 15) | (((m.spoiler || 0) & 7) << 4) | (((m.neon || 0) & 7) << 7) | ((ride & 3) << 10) | (((m.livery || 0) & 7) << 12);
    },
    /** Another player's car (Multiplayer): its look from the 15 bits that travel (the rest stays stock). */
    lookOnline(v, bits, c1) {
      v._mpLook = bits;
      if (!this.kind(v)) return;
      // (Looks only: the physics of a car someone else drives are theirs.)
      const keep = { topSpeed: v.topSpeed, accelG: v.accelG, mu: v.mu, tune: v.tune, _mu0: v._mu0 };
      this.apply(v, this.unpack(bits, c1) || {});
      Object.assign(v, keep);
    },
    unpack(bits, c1) {
      const ride = (bits >> 10) & 3;
      const m = { wheels: bits & 15, spoiler: (bits >> 4) & 7, neon: (bits >> 7) & 7, susp: [0, 1, 2, 4][ride], livery: (bits >> 12) & 7 };
      if (typeof c1 === 'number') m.c1 = c1;
      if (m.livery) {
        const c = new THREE.Color(c1 || 0);
        m.c2 = c.r + c.g + c.b > 1.2 ? 0x0c0c0e : 0xf2f1ec; // (the second colour doesn't travel: one that stands out)
      }
      return this.clean(m);
    },
  };

  function liveryKey(l) {
    return l ? l.id + ':' + (l.c2 >>> 0) : '';
  }

  /** What the car was before any work: its own numbers and colour (kept on it). */
  function baseOf(v) {
    // (A bike's own grip is _mu0: its mu is that times what's under the wheels right now.)
    if (!v._tuneBase) v._tuneBase = { topSpeed: v.topSpeed, accelG: v.accelG, mu: v._mu0 !== undefined ? v._mu0 : v.mu, tune: v.tune, color: v.model ? v.model.color : undefined };
    return v._tuneBase;
  }

  // ------------------------------------------------------------- body kits
  // Boxes (optionally pitched about x and rolled about z), with flat normals, into one geometry. Painted parts
  // go in `paint` (white vertices: the car's paint material colours them), the rest in `trim` (colour and
  // roughness / metalness per vertex, like the car's trim).
  const CARBON = { col: 0x1a1b1e, rm: [0.32, 0.45] };
  const BLACK = { col: 0x0e0f10, rm: [0.6, 0.1] };
  const MESH = { col: 0x070707, rm: [0.8, 0.2] };

  class KitGeo {
    constructor(trim, tint) {
      this.trim = trim;
      this.tint = tint || null; // (painted parts on a livery body: its paint is white, the colour is per vertex)
      this.p = [];
      this.n = [];
      this.c = [];
      this.rm = trim ? [] : null;
      this.i = [];
    }
    /** A box centred at (x, y, z), size (sx, sy, sz), pitched by `pitch` (nose up +) and rolled by `roll`. */
    box(x, y, z, sx, sy, sz, pitch, look, roll) {
      const cp = Math.cos(pitch || 0), sp = Math.sin(pitch || 0), cr = Math.cos(roll || 0), sr = Math.sin(roll || 0);
      const rot = (a, b, c) => {
        // roll about z, then pitch about x (nose up = +y at +z)
        const x1 = a * cr - b * sr, y1 = a * sr + b * cr;
        return [x1, y1 * cp + c * sp, -y1 * sp + c * cp];
      };
      const hx = sx / 2, hy = sy / 2, hz = sz / 2;
      const faces = [
        [[1, 0, 0], [[hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz], [hx, -hy, hz]]],
        [[-1, 0, 0], [[-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz], [-hx, -hy, -hz]]],
        [[0, 1, 0], [[-hx, hy, -hz], [-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz]]],
        [[0, -1, 0], [[-hx, -hy, hz], [-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz]]],
        [[0, 0, 1], [[hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz], [-hx, -hy, hz]]],
        [[0, 0, -1], [[-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz], [hx, -hy, -hz]]],
      ];
      const col = this.trim ? VH.col(look.col) : this.tint || [1, 1, 1];
      for (const [nn, quad] of faces) {
        const base = this.p.length / 3;
        const n = rot(nn[0], nn[1], nn[2]);
        for (const q of quad) {
          const r = rot(q[0], q[1], q[2]);
          this.p.push(x + r[0], y + r[1], z + r[2]);
          this.n.push(n[0], n[1], n[2]);
          this.c.push(col[0], col[1], col[2]);
          if (this.rm) this.rm.push(look.rm[0], look.rm[1]);
        }
        this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    /** The same box on both sides of the car (x and -x). */
    pair(x, y, z, sx, sy, sz, pitch, look, roll) {
      this.box(x, y, z, sx, sy, sz, pitch, look, roll || 0);
      this.box(-x, y, z, sx, sy, sz, pitch, look, -(roll || 0));
    }
    get empty() {
      return !this.i.length;
    }
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
      if (this.rm) g.setAttribute('aRM', new THREE.Float32BufferAttribute(this.rm, 2));
      g.setIndex(this.i);
      g.computeBoundingSphere();
      return g;
    }
  }

  /** The body's top line at z (the fit scan's profile, carmodels.js), or -1 off the body. */
  function topAt(fit, z) {
    const N = fit.top.length - 1;
    const f = ((z + fit.L / 2) / fit.L) * N;
    const i = clamp(Math.floor(f), 0, N - 1);
    const a = fit.top[i], b = fit.top[i + 1];
    if (a < 0 || b < 0) return Math.max(a, b);
    return a + (b - a) * (f - i);
  }

  /** The rear deck: where the body's top line ends at the tail (z, y), a little in from the edge. */
  function deckOf(fit) {
    const N = fit.top.length - 1;
    let i = 0;
    while (i < N && fit.top[i] < 0) i++;
    const z = -fit.L / 2 + (fit.L * (i + 1.2)) / N;
    // (The highest point of the last half metre or so: a pickup's tailgate, not the bed floor behind it.)
    let y = topAt(fit, z);
    for (let k = i; k <= Math.min(N, i + 4); k++) y = Math.max(y, fit.top[k]);
    return { z, y };
  }

  const kitCache = new Map();

  /** The kit's two geometries for a body and its parts (cached: they don't depend on the colour). */
  function kitGeometry(model, m) {
    const B = model._B, fit = B.fit;
    if (!fit) return null;
    const d = VH.CarModels.DEFS[model.id];
    const key = model.id + '|' + (m.spoiler || 0) + (m.bonnet || 0) + (m.bumper || 0) + (d.livery ? '|' + model.color : '');
    let g = kitCache.get(key);
    if (g) return g;
    const P = new KitGeo(false, d.livery ? VH.col(model.color) : null), T = new KitGeo(true);
    const W = d.W, hw = W / 2;
    // --- spoiler
    const sp = m.spoiler || 0;
    if (sp) {
      const deck = deckOf(fit);
      const span = Math.min(W * 0.86, 1.8);
      if (sp === 1) {
        // A ducktail: a lip along the deck's back edge, kicked up.
        P.box(0, deck.y + 0.035, deck.z - 0.06, span * 1.02, 0.045, 0.24, 0.32);
      } else {
        const lift = sp === 2 ? 0.17 : sp === 3 ? 0.24 : 0.36;
        const chord = sp === 4 ? 0.34 : 0.26;
        const z = deck.z + 0.12;
        const wy = deck.y + lift;
        const look = sp === 4 ? CARBON : null;
        const add = look ? (...a) => T.box(...a, look) : (...a) => P.box(...a);
        add(0, wy, z, span, 0.035, chord, -0.1);
        if (sp === 3) add(0, wy + 0.1, z - 0.05, span * 0.94, 0.03, chord * 0.7, -0.22); // the second element
        // Uprights, and endplates on the big ones.
        const ux = span * 0.32;
        T.pair(ux, deck.y + lift / 2, z, 0.04, lift + 0.02, 0.16, 0, BLACK);
        if (sp >= 3) T.pair(span / 2 + 0.012, wy + (sp === 3 ? 0.05 : 0.02), z - 0.02, 0.018, sp === 3 ? 0.2 : 0.16, chord + 0.08, 0, sp === 4 ? CARBON : BLACK);
      }
    }
    // --- bonnet
    const bo = m.bonnet || 0;
    if (bo) {
      const z0 = fit.noseZ - 0.55, z1 = z0 - (bo === 3 ? 0.55 : 0.8);
      const y0 = topAt(fit, z0), y1 = topAt(fit, z1);
      if (y0 > 0 && y1 > 0) {
        const zc = (z0 + z1) / 2, yc = (y0 + y1) / 2, len = Math.abs(z0 - z1);
        const pitch = Math.atan2(y0 - y1, z0 - z1);
        if (bo === 1) {
          P.box(0, yc + 0.012, zc, Math.min(0.62, W * 0.34), 0.05, len, pitch);
          P.box(0, yc + 0.035, zc - 0.05, Math.min(0.5, W * 0.28), 0.03, len * 0.8, pitch);
        } else if (bo === 2) {
          for (const sx of [-1, 1]) {
            T.box(sx * W * 0.2, yc + 0.006, zc, 0.3, 0.018, len * 0.65, pitch, MESH);
            for (let k = 0; k < 5; k++) T.box(sx * W * 0.2, yc + 0.016, zc - len * 0.26 + (k * len * 0.52) / 4, 0.32, 0.012, 0.025, pitch, CARBON);
          }
        } else {
          P.box(0, yc + 0.05, zc, 0.5, 0.1, len, pitch);
          T.box(0, yc + 0.06, zc + len / 2 + 0.003, 0.42, 0.06, 0.01, pitch, MESH); // the intake's mouth
        }
      }
    }
    // --- body kit
    const bu = m.bumper || 0;
    if (bu) {
      const look = bu === 3 ? CARBON : BLACK;
      const ny = Math.max(0.1, fit.noseUnder);
      T.box(0, ny - 0.012, fit.noseZ - 0.2, W * 0.84, 0.025, 0.3, 0, look); // the splitter
      if (bu >= 2) {
        const wz = B.wheels.map((w) => w.z), R = B.wheels[0].radius;
        const zF = Math.max(...wz) - R - 0.12, zR = Math.min(...wz) + R + 0.12;
        if (zF > zR + 0.4) {
          const sy = Math.max(0.1, fit.sillUnder);
          T.pair(fit.sideX + 0.005, sy + 0.03, (zF + zR) / 2, 0.06, 0.1, zF - zR, 0, look);
        }
        const ty = Math.max(0.1, fit.tailUnder);
        T.box(0, ty - 0.01, fit.tailZ + 0.16, W * 0.78, 0.025, 0.36, 0.12, look); // the diffuser
        for (let k = -2; k <= 2; k++) T.box(k * W * 0.13, ty - 0.05, fit.tailZ + 0.12, 0.014, 0.07, 0.3, 0.12, look);
      }
      if (bu === 3) {
        // Canards on the front corners.
        const cz = fit.noseZ - 0.18, cy = fit.yb * 0.95;
        for (const k of [0, 1]) T.pair(hw * 0.86, cy + k * 0.09, cz - k * 0.04, 0.2, 0.014, 0.12, 0.05, CARBON, -0.25);
      }
    }
    g = { paint: P.empty ? null : P.build(), trim: T.empty ? null : T.build() };
    kitCache.set(key, g);
    return g;
  }

  /** Put the kit's meshes on the model (or take them off). */
  function fitKit(model, m) {
    const g = model._B.fit ? kitGeometry(model, m) : null;
    const set = (name, geo, mat) => {
      let mesh = model[name];
      if (!geo) {
        if (mesh) mesh.visible = false;
        return;
      }
      if (!mesh) {
        mesh = model[name] = new THREE.Mesh(geo, mat);
        mesh.name = name;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        model.body.add(mesh);
      }
      mesh.geometry = geo;
      mesh.material = mat;
      mesh.visible = true;
    };
    set('kitPaint', g && g.paint, model.paintMesh.material);
    set('kitTrim', g && g.trim, VH.CarModels.trimMaterial());
  }

  // ---------------------------------------------------------- number plates
  const plateMats = new Map();

  function plateMaterial(text) {
    let m = plateMats.get(text);
    if (m) return m;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#f4f1e6';
    g.fillRect(0, 0, 256, 64);
    g.strokeStyle = '#1b2a55';
    g.lineWidth = 4;
    g.strokeRect(3, 3, 250, 58);
    g.fillStyle = '#c8102e';
    g.font = 'bold 11px Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('VICEHAVEN', 128, 15);
    g.fillStyle = '#1b2a55';
    g.font = 'bold 40px "Arial Narrow", Arial, sans-serif';
    g.textBaseline = 'middle';
    g.fillText(text, 128, 40, 236);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    m.name = 'plate-' + text;
    if (plateMats.size > 24) {
      const [k, old] = plateMats.entries().next().value;
      plateMats.delete(k);
      old.map.dispose();
      old.dispose();
    }
    plateMats.set(text, m);
    return m;
  }

  const plateGeos = new Map();

  /** Both plates of a body as one geometry (a quad over each), with uvs. */
  function plateGeometry(model) {
    const B = model._B;
    let g = plateGeos.get(B);
    if (g) return g;
    const p = [], n = [], uv = [], idx = [];
    for (const a of B.anchors.plates || []) {
      const N = new THREE.Vector3(a.n[0], a.n[1], a.n[2]).normalize();
      const up = new THREE.Vector3(0, 1, 0);
      const right = new THREE.Vector3().crossVectors(up, N).normalize();
      const top = new THREE.Vector3().crossVectors(N, right).normalize();
      const c = new THREE.Vector3(a.p[0], a.p[1], a.p[2]).addScaledVector(N, 0.009);
      const w = a.w * 0.96, h = a.h * 0.9;
      const base = p.length / 3;
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const q = c.clone().addScaledVector(right, (u - 0.5) * w).addScaledVector(top, (v - 0.5) * h);
        p.push(q.x, q.y, q.z);
        n.push(N.x, N.y, N.z);
        uv.push(1 - u, v);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeBoundingSphere();
    plateGeos.set(B, g);
    return g;
  }

  function fitPlate(model, text) {
    if (!text || !(model._B.anchors.plates && model._B.anchors.plates.length)) {
      if (model.plateMesh) model.plateMesh.visible = false;
      return;
    }
    const geo = plateGeometry(model);
    const mat = plateMaterial(text);
    if (!model.plateMesh) {
      model.plateMesh = new THREE.Mesh(geo, mat);
      model.plateMesh.name = 'plate';
      model.plateMesh.receiveShadow = true;
      model.body.add(model.plateMesh);
    }
    model.plateMesh.geometry = geo;
    model.plateMesh.material = mat;
    model.plateMesh.visible = true;
  }

  // ============================================================ the system
  /**
   * game.tuning: the per-frame side of it, for the car Jay drives (the turbo's spool and its sounds,
   * the neon switch), the shaders compiled ahead, and the car's paint kept in step after a respray.
   */
  class TuningSystem {
    constructor(game) {
      this.game = game;
      this.spool = 0;
      this._voice = null;
      this._thr = 0;
      this._compiled = false;
      this._lastV = null;
      VH.events.on('respray:done', (e) => {
        // Fresh Coat painted a tuned car: the new colour is its colour now (finish and livery stay),
        // and the car's own colour too (the paint row's first option, and a car with nothing fitted).
        if (e && e.v && e.v._tuneBase && typeof e.color === 'number') e.v._tuneBase.color = e.color;
        if (e && e.v && e.v.mods) {
          e.v.mods.c1 = e.color;
          if (e.v.mods.livery && e.v.model._liv) e.v.model.setPaint(e.color, e.v.model._finishSet, { id: e.v.model._liv.id, c2: e.v.model._liv.c2 });
        }
      });
      VH.events.on('vehicle:exit', () => this._quiet());
    }

    update(dt) {
      const g = this.game;
      const p = g.player;
      const v = p && p.inVehicle && !p.vehicle.puppet ? p.vehicle : null;
      if (v !== this._lastV) {
        this._lastV = v;
        this.spool = 0;
        this._quiet();
      }
      // The neon switch (a press on foot is dropped, not kept for the next car he gets into).
      const inp = g.input;
      if (!v) {
        inp.discard('neon');
        return;
      }
      if (inp.consume('neon') && g.state === 'playing') {
        if (v.neon) {
          v.neonOn = !v.neonOn;
          g.hud.showToast(v.neonOn ? 'Neon on' : 'Neon off');
          if (g.audio.click) g.audio.click();
        } else g.hud.showToast('No neon on this. Torque Monkeys can fit some.');
      }
      if (v.turbo) this._turbo(v, dt);
    }

    /** Boost builds with revs and throttle (a moment's lag), and blows off when the throttle lifts. */
    _turbo(v, dt) {
      const thr = Math.max(0, v.input.accel) * (v.grounded ? 1 : 0.4);
      const want = thr > 0.4 && !v.reversing ? smoothstep(0.32, 0.85, v.rpm) * thr : 0;
      this.spool += (want - this.spool) * (1 - Math.exp(-(want > this.spool ? 1.7 : 5.5) * dt));
      v.powerMul = 1 + v.turbo * this.spool;
      const a = this.game.audio;
      if (!a || !a.ready) return;
      // The blow-off: the throttle shut with boost up.
      if (this._thr > 0.5 && thr < 0.15 && this.spool > 0.45 && a.blowOff) a.blowOff(this.spool);
      this._thr = thr;
      if (!this._voice && a.createTurbo) this._voice = a.createTurbo();
      if (this._voice) this._voice.update({ gain: this.game.state === 'playing' ? 0.9 : 0, spool: this.spool, rpm: v.rpm });
    }

    _quiet() {
      if (this._voice) this._voice.stop();
      this._voice = null;
      this._thr = 0;
    }

    /**
     * Compile what a tuned car draws with (a livery's paint, its dented twin, the tints, a plate) before it is
     * first on screen: near a Torque Monkeys shop or the lock-up, and after a load (tuneshops.js, garage.js).
     */
    warm() {
      if (this._compiled) return;
      const G = this.game;
      const R = G.renderer && G.renderer.renderer;
      if (!R || !R.compile || !G.scene) return;
      this._compiled = true;
      const C = VH.CarModels;
      const box = new THREE.BoxGeometry(0.1, 0.1, 0.1);
      const group = new THREE.Group();
      group.position.copy(G.renderer.camera.position);
      const mats = [];
      try {
        const m = C.build('halcyon', { color: 0xc8102e, seed: 1 });
        m.setPaint(0xc8102e, 'pearl', { id: 1, c2: 0xffffff });
        mats.push(m.paintMesh.material);
        m.setDamage(0.5);
        mats.push(m.paintMesh.material);
        m.setPaint(0xc8102e, 'gloss', { id: 2, c2: 0xffffff });
        mats.push(m.paintMesh.material);
        m.setDamage(0);
        mats.push(m.paintMesh.material);
        m.setTint(2);
        mats.push(m.glassMesh.material);
        mats.push(plateMaterial('TORQUE'));
        m.dispose();
      } catch (err) {
        // (Built on first use then.)
      }
      for (const mat of mats) group.add(new THREE.Mesh(box, mat));
      // (Into the picture's own target, as the scene is drawn with the effects on: postfx.js.)
      const post = G.renderer.post;
      const prev = R.getRenderTarget();
      R.setRenderTarget(post && post.enabled && post.sceneRT ? post.sceneRT : null);
      G.scene.add(group);
      try {
        R.compile(group, G.renderer.camera, G.scene);
      } catch (err) {
        // (Built on first use then.)
      }
      G.scene.remove(group);
      R.setRenderTarget(prev);
      box.dispose();
    }

    stop() {
      this._quiet();
      this.spool = 0;
    }

    reset() {
      this.stop();
      this._lastV = null;
    }
  }

  Object.assign(TuningSystem, Tuning);
  VH.Tuning = TuningSystem;
})();
