/*
 * vehicles/bikes.js — motorbikes, a scooter and a quad bike:
 *
 *   kestrel    Kobo Kestrel RR: a sports bike, fast and twitchy
 *   roadhog    Dunmore Roadhog: a cruiser, long and low, slow to turn, loud
 *   gravelrat  Kobo Gravel Rat: a dirt bike, light, happy off-road and off ramps
 *   nippy      Bellamy Nippy 50: a scooter, slow and silly
 *   mudpup     Hask Mud Pup: a quad bike, four fat tyres and an open seat
 *
 * Each is a Vehicle (vehicle.js does the physics: a narrow body, its own
 * handling) with a model built here from kit shapes, and these on top:
 *
 *   lean       a two-wheeler leans into corners with speed and steering,
 *              and onto its stand when it's parked (it never falls over
 *              standing still)
 *   wheelie    handbrake (Space / A) with the throttle on lifts the front;
 *              stand hard on the brakes at speed for a stoppie
 *   rider      Jay sits astride, hands on the bars, and leans with the bike
 *              (player.js asks poseRider); an AI rider (helmet on) and a
 *              pillion passenger are one kit figure each, part of the model
 *   mounting   entry.js's 'astride' style: a leg swung over (mount() here)
 *   coming off a hard knock (a wall, a car at speed) throws the rider: Jay
 *              tumbles as a ragdoll (player.js), takes damage in proportion
 *              and gets up; the bike goes down on its side and slides to a
 *              stop. Gentle bumps don't.
 *   the world  AI riders in traffic, bikes parked at the kerb (both mixed in
 *              here, by district), engine voices (audio-drive.js takes a cfg)
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp, lerp, smoothstep } = VH.math;
  const HALF = Math.PI / 2;

  // Riding positions in the bike's frame (+Z forward, +Y up, ground at 0):
  // where the rider sits, the grips (bars), the footpegs and how far forward he leans.
  // pil: the pillion seat. Jay's joint angles and the kit riders both come from these.
  // turnG: the hardest it corners (in g) on tarmac; carve: how quickly it turns in (1/s).
  const SPECS = {
    kestrel: {
      name: 'Kestrel RR', make: 'Kobo', cls: 'sports', length: 2.05, width: 0.72, height: 1.15, mass: 290, topSpeed: 64,
      accel: 1.0, grip: 0.85, seats: 2, wheelbase: 1.4, trackWidth: 0.24, wheelRadius: 0.31,
      palette: [0xd8202a, 0x1d4fb8, 0xf2f2ee, 0x16171a, 0xf2c500, 0x22a35a],
      tune: { rear: 0.95, steer: 1.18, assist: 0.5, down: 0.4, h: 0.62, brake: 1.3 },
      maxLean: 0.8, turnG: 1.25, carve: 11, wheelie: 0.5, voice: 'sport', throwAt: 9.5, float: 0.3,
      seat: { y: 0.86, z: -0.2 }, bars: { x: 0.3, y: 0.9, z: 0.4 }, peg: { x: 0.17, y: 0.38, z: -0.24 }, lean: 0.62, pil: { y: 0.94, z: -0.52 },
    },
    roadhog: {
      name: 'Roadhog', make: 'Dunmore', cls: 'muscle', length: 2.4, width: 0.9, height: 1.2, mass: 360, topSpeed: 50,
      accel: 0.72, grip: 0.62, seats: 2, wheelbase: 1.66, trackWidth: 0.26, wheelRadius: 0.33,
      palette: [0x111214, 0x6e1018, 0x1f3a26, 0xb8862a, 0xe8e6e0],
      tune: { rear: 1.0, steer: 0.72, assist: 0.75, down: 0.2, h: 0.55, brake: 1.0 },
      maxLean: 0.55, turnG: 0.72, carve: 4.5, wheelie: 0.3, voice: 'vtwin', throwAt: 10, float: 0.15,
      seat: { y: 0.68, z: -0.28 }, bars: { x: 0.4, y: 1.1, z: 0.36 }, peg: { x: 0.24, y: 0.36, z: 0.42 }, lean: -0.06, pil: { y: 0.8, z: -0.62 },
    },
    gravelrat: {
      name: 'Gravel Rat', make: 'Kobo', cls: 'compact', length: 2.12, width: 0.82, height: 1.25, mass: 230, topSpeed: 48,
      accel: 0.85, grip: 0.72, seats: 2, wheelbase: 1.45, trackWidth: 0.22, wheelRadius: 0.36,
      palette: [0xf26a1a, 0x2a55d8, 0xd4ff1e, 0xf2f2ee, 0x22a35a],
      tune: { rear: 1.0, steer: 1.08, assist: 0.6, down: 0.15, h: 0.7, brake: 1.1 },
      maxLean: 0.72, turnG: 1.05, carve: 9, wheelie: 0.72, voice: 'twostroke', throwAt: 11, offroad: true, pop: 1.22, float: 0.42, hardLand: 24,
      seat: { y: 0.95, z: -0.12 }, bars: { x: 0.4, y: 1.08, z: 0.4 }, peg: { x: 0.18, y: 0.42, z: -0.1 }, lean: 0.3, pil: { y: 0.99, z: -0.5 },
    },
    nippy: {
      name: 'Nippy 50', make: 'Bellamy', cls: 'compact', length: 1.8, width: 0.7, height: 1.15, mass: 190, topSpeed: 28, top: 17,
      accel: 0.45, grip: 0.55, seats: 2, wheelbase: 1.22, trackWidth: 0.2, wheelRadius: 0.22,
      palette: [0x9fe0c4, 0xf2c61f, 0xff9cc0, 0xf2f2ee, 0x78b8e8, 0xc8202a],
      tune: { rear: 1.0, steer: 1.05, assist: 0.75, down: 0.05, h: 0.6, brake: 0.9 },
      maxLean: 0.6, turnG: 0.9, carve: 7, wheelie: 0.35, voice: 'scooter', throwAt: 8, float: 0.3,
      seat: { y: 0.8, z: -0.28 }, bars: { x: 0.33, y: 1.02, z: 0.32 }, peg: { x: 0.12, y: 0.3, z: 0.12 }, lean: 0.05, pil: { y: 0.84, z: -0.56 },
    },
    mudpup: {
      name: 'Mud Pup', make: 'Hask', cls: 'compact', length: 1.95, width: 1.18, height: 1.15, mass: 330, topSpeed: 36,
      accel: 0.62, grip: 0.7, seats: 2, wheelbase: 1.24, trackWidth: 0.92, wheelRadius: 0.3,
      palette: [0x4b5320, 0xc8202a, 0xf2c61f, 0x1d4fb8, 0x16171a],
      tune: { rear: 0.85, steer: 0.95, assist: 0.8, down: 0.1, h: 0.62, brake: 1.0 },
      maxLean: 0, turnG: 0.9, carve: 6, wheelie: 0.32, voice: 'quad', throwAt: 13, offroad: true, quad: true, float: 0.25, hardLand: 22,
      seat: { y: 0.86, z: -0.12 }, bars: { x: 0.38, y: 1.0, z: 0.36 }, peg: { x: 0.25, y: 0.36, z: 0.0 }, lean: 0.22, pil: { y: 0.9, z: -0.48 },
    },
  };
  const TYPES = Object.keys(SPECS);

  // Engine voices for audio-drive.js (its KINDS table's fields): higher-pitched than
  // the cars; a two-stroke buzz for the dirt bike and the scooter.
  const VOICES = {
    sport: { idle: 52, red: 430, osc: [[1, 'sawtooth', 0.5], [2, 'square', 0.28], [4, 'sawtooth', 0.12]], drive: 3.6, lp: 1.6, q: 2.0, flutter: 0.5, fdepth: 0.12, noise: 0.9, nf: 3.8, gain: 0.9 },
    vtwin: { idle: 21, red: 125, osc: [[1, 'sawtooth', 0.5], [0.5, 'square', 0.45], [2, 'sawtooth', 0.22]], drive: 4.0, lp: 0.75, q: 2.8, flutter: 0.5, fdepth: 0.5, noise: 1.5, nf: 1.6, gain: 1.1 },
    twostroke: { idle: 62, red: 390, osc: [[1, 'square', 0.5], [2, 'sawtooth', 0.3], [3, 'square', 0.15]], drive: 4.6, lp: 1.8, q: 3.2, flutter: 1, fdepth: 0.2, noise: 0.9, nf: 5, gain: 0.82 },
    scooter: { idle: 72, red: 290, osc: [[1, 'square', 0.5], [2, 'sawtooth', 0.3], [3, 'square', 0.12]], drive: 3.0, lp: 1.4, q: 3.6, flutter: 1, fdepth: 0.22, noise: 0.7, nf: 5.5, gain: 0.62 },
    quad: { idle: 40, red: 260, osc: [[1, 'square', 0.45], [2, 'sawtooth', 0.3], [0.5, 'sine', 0.3]], drive: 3.4, lp: 1.2, q: 2.4, flutter: 0.5, fdepth: 0.2, noise: 1.0, nf: 3.2, gain: 0.85 },
  };

  // How many of a district's traffic and kerbside spots are bikes (a few everywhere,
  // more at the beach, the university and in the old city centre), and which.
  const TRAFFIC_SHARE = {
    sandpiper: 0.2, halcyon: 0.22, downtown: 0.16, oldmarket: 0.16, palmcrescent: 0.12, oldpaloma: 0.15, palomacove: 0.14, neonstrand: 0.12,
    lantern: 0.1, southgate: 0.1, ironside: 0.07, haverly: 0.07, redwater: 0.07, gateway: 0.04, airport: 0.03, fort: 0, bay: 0,
  };
  const TRAFFIC_BIKES = [['kestrel', 30], ['roadhog', 22], ['nippy', 34], ['gravelrat', 9], ['mudpup', 5]];
  const PARKED_BIKES = [['nippy', 34], ['kestrel', 26], ['roadhog', 22], ['gravelrat', 11], ['mudpup', 7]];
  // Some districts ride their own: scooters round the university, quads and dirt bikes on the farms.
  const BIKES_BY_DISTRICT = {
    halcyon: [['nippy', 50], ['kestrel', 18], ['gravelrat', 14], ['roadhog', 12], ['mudpup', 6]],
    sandpiper: [['nippy', 40], ['kestrel', 24], ['roadhog', 20], ['gravelrat', 10], ['mudpup', 6]],
    palomacove: [['nippy', 46], ['kestrel', 20], ['roadhog', 18], ['mudpup', 16]],
    ironside: [['roadhog', 44], ['kestrel', 24], ['gravelrat', 20], ['nippy', 12]],
    haverly: [['mudpup', 42], ['gravelrat', 32], ['roadhog', 16], ['nippy', 10]],
    redwater: [['mudpup', 36], ['gravelrat', 30], ['roadhog', 22], ['nippy', 12]],
  };
  const PARKED_SHARE = 0.1;
  // A share of the two-up traffic: someone on the back (a helmet and a jacket of their own).
  const PILLION_SHARE = 0.2;

  // What a bike takes, against a car's (vehicle.js damage: 1000 health either way). There's no
  // shell round it: Jay's bullets reach a vehicle at 0.45 of the weapon's damage (combat.js), so
  // x5.8 is 2.6 times the weapon's own. A pistol has it on fire in 10 body shots and wrecked in 12,
  // a Wasp or a Mantis burst in about a second and a half, the Gator in three blasts up close.
  // Gunfire from the street on Jay's own bike counts for less (most of it is aimed at him, and he
  // can be hit now: combat.js npcFire). Blasts and fire finish one off sooner; knocks less (it
  // glances off what it hits).
  const HURT = { bullet: 5.8, npcOnJay: 3.5, blast: 2.5, fire: 2, crash: 0.45 };
  const BLOW_JAY = 55; // Jay's knock when the bike goes up under him (its own blast is smaller: feedback.js)
  const HELMETS = [0x16171a, 0xf2f2ee, 0xc8202a, 0x1d4fb8, 0xf2c500];
  const JACKETS = [0x2b2f35, 0x5c3a24, 0x1d2e52, 0x6e1a1a, 0x3a3d42];

  // ------------------------------------------------------------ materials
  let M = null;
  function mats() {
    if (M) return M;
    const hdr = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
    M = {
      headOn: hdr(5, 4.8, 4.2),
      headOff: new THREE.MeshStandardMaterial({ color: 0xc4ccd4, roughness: 0.06, metalness: 0.8 }), // (a glassy lens over a reflector)
      // Tail reds that stay red through the tone curve at night (as the cars' lamps, carmodels.js E).
      tailOn: hdr(0.9, -0.03, 0.02), // (a touch less than no green, as the cars' brake: at 1.1 it read orange)
      tailRun: hdr(0.45, 0, 0.012),
      tailOff: new THREE.MeshStandardMaterial({ color: 0x5a0d0b, roughness: 0.3 }),
      frame: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.45 }),
      tyre: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05 }),
      rider: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05 }),
      // A burnt-out wreck's frame and forks (the frame's own colours, charred): one for every wreck.
      burnt: new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x2e2a27, roughness: 0.95, metalness: 0.15 }),
    };
    return M;
  }

  const BLACK = 0x18191b;
  const DARK = 0x2a2c30;
  const ALLOY = 0x9aa0a6;
  const CHROME = 0xd6dade;
  const SEAT = 0x141416;

  // ------------------------------------------------------------- geometry
  const WHEELS = new Map();
  /** A wheel on its axle along X: tyre, rim and five spokes (so it reads as turning), cached per size. */
  function wheelGeo(r, w, rim, knobbly) {
    const key = r + '|' + w + '|' + rim + '|' + (knobbly ? 1 : 0);
    if (WHEELS.has(key)) return WHEELS.get(key);
    const k = new VH.AircraftKit();
    k.tyre(r, w, 0, 0, 0, 0x161616, 18);
    if (knobbly) for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      k.box(w * 0.86, 0.035, 0.05, 0, Math.cos(a) * (r - 0.01), Math.sin(a) * (r - 0.01), 0x1c1c1c, a); // (within the tread: wider, their ends stood off the shoulders)
    }
    k.cyl(r * 0.6, r * 0.6, w * 0.5, 14, 0, 0, 0, rim, 0, HALF);
    k.cyl(r * 0.16, r * 0.16, w * 0.9, 10, 0, 0, 0, 0x6c7178, 0, HALF);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      k.box(0.03, r * 0.5, 0.035, 0, Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32, rim, a);
    }
    const g = k.geometry();
    WHEELS.set(key, g);
    return g;
  }

  const GEO = {};
  /**
   * Each type's shapes, built once: frame (dark metal, chrome, the seat), paint
   * (white here: the material carries the colour), front (forks and bars: they
   * steer), stand, and where the lamps and wheels go.
   */
  function bikeGeo(type) {
    if (GEO[type]) return GEO[type];
    const s = SPECS[type];
    const f = new VH.AircraftKit();
    const p = new VH.AircraftKit();
    const fr = new VH.AircraftKit();
    const R = s.wheelRadius;
    const zF = s.wheelbase / 2;
    const zR = -zF;
    const W = 0xffffff;
    const out = { head: null, tail: null, wheels: null, stand: null };
    if (type === 'kestrel') {
      // A sports bike: a full fairing, a tall tank, a high tail, clip-on bars.
      f.box(0.28, 0.3, 0.42, 0, 0.45, 0.08, DARK); //                       engine
      f.box(0.24, 0.15, 0.22, 0, 0.64, 0.2, 0x3a3d42, -0.4); //             cylinder head
      for (const x of [0.1, -0.1]) {
        f.strut([x, R, zR], [x, 0.44, -0.12], 0.03, DARK); //               swingarm
        f.strut([x * 1.25, 0.8, 0.5], [x * 1.25, 0.52, -0.14], 0.035, ALLOY); // beam frame
      }
      f.strut([0, 0.43, -0.26], [0, 0.8, -0.2], 0.03, 0xd8a01c); //         shock, from a brace across the swingarm up under the tail
      f.box(0.23, 0.035, 0.05, 0, 0.43, -0.26, ALLOY);
      f.strut([-0.08, 0.3, 0.28], [-0.12, 0.3, -0.28], 0.04, ALLOY); //      header
      f.cyl(0.06, 0.075, 0.48, 10, -0.15, 0.48, -0.5, ALLOY, -0.38); //     silencer
      f.box(0.5, 0.03, 0.04, 0, 0.4, -0.24, ALLOY); //                      footpegs, on the swingarm pivots
      f.box(0.24, 0.07, 0.4, 0, 0.87, -0.2, SEAT); //                       seat
      f.box(0.2, 0.05, 0.22, 0, 0.94, -0.52, SEAT); //                      pillion pad
      f.box(0.2, 0.16, 0.02, 0, 0.95, 0.7, 0x2a3a48, -0.95); //             screen (its foot 1.4 cm into the fairing's top: higher, it stood off it)
      f.box(0.16, 0.12, 0.02, 0, 0.62, -0.84, BLACK, 0.4); //               number plate
      f.strut([0, 0.85, -0.56], [0, 0.67, -0.815], 0.015, BLACK); //          its hanger, from under the tail
      p.loft([{ z: 0.46, w: 0.1, h: 0.07, y: 0.86 }, { z: 0.32, w: 0.17, h: 0.11, y: 0.88 }, { z: 0.08, w: 0.16, h: 0.09, y: 0.88 }, { z: -0.04, w: 0.1, h: 0.05, y: 0.86 }], W); // tank
      p.loft([{ z: -0.1, w: 0.12, h: 0.05, y: 0.82 }, { z: -0.42, w: 0.11, h: 0.08, y: 0.88 }, { z: -0.78, w: 0.04, h: 0.04, y: 0.95 }], W); // tail
      // (A sharp nose and flatter flanks: rounder, it read as a white blob.)
      p.loft([{ z: 0.98, w: 0.04, h: 0.035, y: 0.84 }, { z: 0.88, w: 0.1, h: 0.075, y: 0.83, n: 2.2 }, { z: 0.66, w: 0.15, h: 0.13, y: 0.8, n: 3 }, { z: 0.4, w: 0.16, h: 0.2, y: 0.66, n: 3.4 }, { z: 0.18, w: 0.14, h: 0.17, y: 0.57, n: 3.4 }], W); // fairing
      p.loft([{ z: 0.32, w: 0.15, h: 0.08, y: 0.3 }, { z: -0.08, w: 0.11, h: 0.05, y: 0.3 }], W); // belly pan
      // Forks (gold), the yoke and clip-on bars, the front mudguard.
      for (const x of [0.085, -0.085]) fr.strut([x, R, 0], [x, 0.9, -0.27], 0.028, 0xc89a2a);
      fr.box(0.22, 0.04, 0.08, 0, 0.9, -0.27, ALLOY);
      fr.box(0.62, 0.03, 0.03, 0, 0.9, -0.3, BLACK);
      fr.box(0.12, 0.03, 0.4, 0, R + 0.08, 0.02, BLACK, 0.1);
      f.box(0.09, 0.06, 0.04, 0, 0.842, 0.965, BLACK); //                   the headlamp's bezel, its lens 1.5 cm proud of it
      out.head = [[0, 0.842, 0.975]]; // (the lamp is the nose's tip, 2 cm proud of it: further back it was buried in the fairing)
      out.headSize = [0.075, 0.045];
      out.tail = [[0, 0.93, -0.79]];
      out.wheels = [[R, 0.13, zF, true, 0x2a2c30], [R, 0.18, zR, false, 0x2a2c30]];
    } else if (type === 'roadhog') {
      // A cruiser: long and low, raked forks, a teardrop tank, chrome pipes, high bars.
      f.box(0.26, 0.22, 0.4, 0, 0.36, 0.05, 0x3a3d42); //                   crankcase
      for (const [z, a] of [[0.2, -0.55], [-0.1, 0.55]]) {
        f.cyl(0.085, 0.1, 0.34, 12, 0, 0.58, z, 0x5a5e64, a); //            the V-twin's cylinders
        for (let i = 0; i < 4; i++) f.cyl(0.125, 0.125, 0.025, 12, 0, 0.5 + i * 0.06, z - Math.sin(a) * i * 0.06, 0x9aa0a6, a); // fins
      }
      for (const x of [0.1, -0.1]) {
        f.strut([x, R, zR], [x, 0.36, -0.2], 0.035, BLACK);
        f.strut([x, 0.28, 0.42], [x, 0.28, -0.3], 0.03, BLACK); //         lower frame
      }
      f.strut([0, 0.82, 0.42], [0, 0.66, -0.4], 0.04, BLACK); //            backbone
      f.strut([0, 0.82, 0.42], [0, 0.3, 0.42], 0.035, BLACK); //            down tube
      for (const [y, z] of [[0.3, 0.0], [0.42, -0.04]]) f.strut([-0.15, y, 0.3 + z], [-0.18, y + 0.02, -1.0 + z], 0.04, CHROME); // twin pipes
      f.box(0.3, 0.09, 0.42, 0, 0.67, -0.28, SEAT); //                      saddle
      f.box(0.22, 0.07, 0.24, 0, 0.8, -0.62, SEAT); //                      pillion seat
      f.strut([0.1, 0.8, -0.72], [0.1, 1.15, -0.8], 0.018, CHROME); //      sissy bar
      f.strut([-0.1, 0.8, -0.72], [-0.1, 1.15, -0.8], 0.018, CHROME);
      f.box(0.24, 0.12, 0.05, 0, 1.12, -0.81, SEAT);
      f.box(0.6, 0.03, 0.05, 0, 0.3, 0.42, CHROME); //                      forward pegs
      p.loft([{ z: 0.44, w: 0.08, h: 0.06, y: 0.86 }, { z: 0.3, w: 0.15, h: 0.11, y: 0.86 }, { z: 0.0, w: 0.13, h: 0.08, y: 0.8 }, { z: -0.12, w: 0.06, h: 0.04, y: 0.74 }], W); // tank
      p.loft([{ z: -0.4, w: 0.15, h: 0.06, y: 0.62 }, { z: -0.7, w: 0.16, h: 0.08, y: 0.66 }, { z: -1.05, w: 0.15, h: 0.06, y: 0.5 }, { z: -1.18, w: 0.1, h: 0.04, y: 0.36 }], W); // rear mudguard
      for (const x of [0.07, -0.07]) fr.strut([x, R, 0], [x, 1.0, -0.42], 0.03, CHROME);
      fr.box(0.2, 0.05, 0.1, 0, 1.0, -0.42, CHROME);
      fr.strut([0.4, 1.12, -0.48], [0, 1.0, -0.42], 0.018, CHROME); //      apehanger bars
      fr.strut([-0.4, 1.12, -0.48], [0, 1.0, -0.42], 0.018, CHROME);
      fr.box(0.1, 0.05, 0.05, 0.4, 1.12, -0.48, BLACK);
      fr.box(0.1, 0.05, 0.05, -0.4, 1.12, -0.48, BLACK);
      fr.sphere(0.095, 1, 1, 0.8, 0, 0.88, -0.3, CHROME); //                headlamp shell
      fr.box(0.12, 0.03, 0.36, 0, R + 0.09, 0.0, CHROME, 0.1);
      out.headFront = true; // the lamp's on the forks: it steers
      out.head = [[0, 0.88, -0.21]];
      out.headSize = [0.16, 0.16];
      out.tail = [[0, 0.56, -1.12]];
      out.wheels = [[R, 0.12, zF, true, CHROME], [R, 0.2, zR, false, CHROME]];
    } else if (type === 'gravelrat') {
      // A dirt bike: tall, thin, long flat seat, a high front mudguard, a number board.
      f.box(0.2, 0.26, 0.3, 0, 0.5, 0.05, 0x3a3d42);
      for (const x of [0.08, -0.08]) {
        f.strut([x, R, zR], [x, 0.5, -0.1], 0.025, ALLOY);
        f.strut([x, 0.92, 0.45], [x, 0.42, 0.1], 0.025, BLACK);
      }
      f.strut([0, 0.48, -0.2], [0, 0.93, -0.25], 0.03, 0xd8a01c); //       shock, from a brace across the swingarm up under the seat
      f.box(0.19, 0.035, 0.05, 0, 0.48, -0.2, ALLOY);
      f.strut([-0.12, 0.62, 0.0], [-0.14, 0.86, -0.6], 0.045, DARK); //     high pipe
      f.box(0.44, 0.03, 0.05, 0, 0.42, -0.1, ALLOY);
      f.box(0.2, 0.07, 0.72, 0, 0.95, -0.2, SEAT); //                       long seat
      p.loft([{ z: 0.4, w: 0.1, h: 0.08, y: 0.9 }, { z: 0.2, w: 0.15, h: 0.1, y: 0.92 }, { z: 0.06, w: 0.13, h: 0.06, y: 0.93 }], W); // tank
      for (const sx of [1, -1]) p.box(0.02, 0.22, 0.36, sx * 0.12, 0.84, -0.4, W, 0.25); // side plates
      p.loft([{ z: -0.5, w: 0.09, h: 0.03, y: 0.93 }, { z: -0.95, w: 0.07, h: 0.03, y: 1.02 }], W); // rear mudguard
      for (const x of [0.07, -0.07]) fr.strut([x, R, 0], [x, 1.02, -0.32], 0.03, 0xc89a2a);
      fr.box(0.2, 0.05, 0.08, 0, 1.0, -0.32, ALLOY);
      fr.box(0.82, 0.03, 0.03, 0, 1.08, -0.36, ALLOY); //                   wide bars, on two risers
      for (const x of [0.06, -0.06]) fr.box(0.03, 0.07, 0.03, x, 1.045, -0.35, ALLOY);
      fr.box(0.22, 0.2, 0.03, 0, 0.98, -0.255, 0xf2f2ee, -0.3); //           number board, against the fork legs
      fr.box(0.12, 0.025, 0.56, 0, 0.8, 0.03, 0xf2f2ee, 0.12); //           high mudguard, off the lower crown
      out.headFront = true;
      out.head = [[0, 0.96, -0.225]];
      out.headSize = [0.1, 0.07];
      out.tail = [[0, 1.02, -0.96]];
      out.wheels = [[R, 0.1, zF, true, ALLOY, true], [R, 0.13, zR, false, ALLOY, true]];
    } else if (type === 'nippy') {
      // A scooter: small wheels, a step-through floor, a shield up front, a round rump.
      f.box(0.3, 0.05, 0.5, 0, 0.3, 0.12, 0x3a3d42); //                     floorboard
      f.box(0.24, 0.08, 0.5, 0, 0.82, -0.32, SEAT); //                      seat
      f.strut([0.04, 0.26, -0.58], [-0.12, 0.27, -0.84], 0.04, ALLOY); //   little exhaust, out of the engine
      f.box(0.1, 0.18, 0.18, 0.08, 0.3, zR, 0x3a3d42); //                   engine and swingarm
      p.loft([{ z: -0.02, w: 0.12, h: 0.12, y: 0.48 }, { z: -0.25, w: 0.2, h: 0.24, y: 0.55, n: 2.2 }, { z: -0.6, w: 0.19, h: 0.22, y: 0.56, n: 2.2 }, { z: -0.82, w: 0.08, h: 0.1, y: 0.62 }], W); // rump
      p.loft([{ z: 0.36, w: 0.04, h: 0.36, y: 0.62, n: 3 }, { z: 0.44, w: 0.2, h: 0.36, y: 0.64, n: 3 }, { z: 0.52, w: 0.22, h: 0.32, y: 0.66, n: 3 }, { z: 0.56, w: 0.12, h: 0.25, y: 0.68, n: 3 }], W); // leg shield
      fr.strut([0, R + 0.05, -0.04], [0, 1.02, -0.2], 0.04, ALLOY); //      steering column
      fr.box(0.62, 0.03, 0.03, 0, 1.02, -0.22, BLACK);
      fr.box(0.26, 0.12, 0.14, 0, 1.03, -0.18, W === 0 ? 0 : 0xf2f2ee); //   headset
      fr.box(0.12, 0.03, 0.3, 0, R + 0.06, 0.0, 0xf2f2ee, 0.1);
      out.headFront = true;
      out.head = [[0, 1.04, -0.11]];
      out.headSize = [0.12, 0.08];
      out.tail = [[0, 0.62, -0.85]];
      out.wheels = [[R, 0.11, zF, true, ALLOY], [R, 0.12, zR, false, ALLOY]];
    } else {
      // The quad: four fat tyres, mudguards over each pair, racks fore and aft, a bar to hold.
      f.box(0.36, 0.28, 0.6, 0, 0.5, 0.0, DARK); //                         engine, chassis
      f.box(0.28, 0.1, 0.62, 0, 0.86, -0.15, SEAT); //                      seat
      for (const x of [0.3, -0.3]) f.box(0.24, 0.03, 0.46, x, 0.375, -0.02, ALLOY); // footboards, off the chassis
      for (const z of [0.68, -0.72]) {
        const y = z > 0 ? 0.935 : 0.955; //                                   racks, down on the mudguards
        f.box(0.75, 0.03, 0.03, 0, y, z, BLACK);
        for (const x of [0.36, -0.36]) f.box(0.03, 0.03, 0.34, x, y, z, BLACK);
        f.box(0.03, 0.03, 0.34, 0, y, z, BLACK);
      }
      f.box(0.74, 0.08, 0.06, 0, 0.42, 0.94, BLACK); //                     front bumper
      for (const z of [0.62, -0.62]) f.box(0.85, 0.05, 0.05, 0, 0.34, z, BLACK); // axles
      p.loft([{ z: 1.0, w: 0.3, h: 0.08, y: 0.68, n: 3 }, { z: 0.75, w: 0.58, h: 0.12, y: 0.8, n: 3.5 }, { z: 0.4, w: 0.6, h: 0.12, y: 0.8, n: 3.5 }, { z: 0.18, w: 0.24, h: 0.15, y: 0.78, n: 3 }], W); // front
      p.loft([{ z: -0.2, w: 0.2, h: 0.12, y: 0.8, n: 3 }, { z: -0.45, w: 0.6, h: 0.12, y: 0.82, n: 3.5 }, { z: -0.88, w: 0.6, h: 0.12, y: 0.82, n: 3.5 }, { z: -1.0, w: 0.4, h: 0.08, y: 0.72, n: 3 }], W); // rear
      fr.strut([0, 0.7, 0.05], [0, 1.0, -0.02], 0.035, ALLOY);
      fr.box(0.82, 0.035, 0.035, 0, 1.0, 0.0, BLACK);
      out.head = [[0.2, 0.8, 0.98], [-0.2, 0.8, 0.98]];
      out.headSize = [0.14, 0.08];
      out.tail = [[0.2, 0.78, -1.0], [-0.2, 0.78, -1.0]];
      const tx = s.trackWidth / 2;
      out.wheels = [[R, 0.25, zF, true, 0xd8d8d0, true, tx], [R, 0.25, zF, true, 0xd8d8d0, true, -tx], [R, 0.27, zR, false, 0xd8d8d0, true, tx], [R, 0.27, zR, false, 0xd8d8d0, true, -tx]];
      out.barsZ = 0.36; // the bars turn about a column of their own
    }
    // The side stand (left: the bike leans that way when parked).
    if (!s.quad) {
      const st = new VH.AircraftKit();
      st.strut([0.12, 0.4, -0.05], [0.3, 0.02, -0.14], 0.018, BLACK);
      st.box(0.06, 0.02, 0.06, 0.3, 0.01, -0.14, BLACK);
      out.stand = st.geometry();
    }
    out.frame = f.geometry();
    out.paint = p.geometry();
    out.front = fr.geometry();
    GEO[type] = out;
    return out;
  }

  // ------------------------------------------------------- riding position
  /** Two bones from a to b (in z, y), knee/elbow bent toward `bend` (+1 forward, -1 back). */
  function ik2(az, ay, bz, by, l1, l2, bend) {
    let dz = bz - az;
    let dy = by - ay;
    let d = Math.hypot(dz, dy) || 1e-3;
    const max = (l1 + l2) * 0.999;
    if (d > max) {
      dz *= max / d;
      dy *= max / d;
      d = max;
    }
    const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    const base = Math.atan2(dz, -dy); // angle forward from straight down
    const t1 = base + bend * a;
    const mz = az + Math.sin(t1) * l1;
    const my = ay - Math.cos(t1) * l1;
    const t2 = Math.atan2(bz - mz, -(by - my));
    return { mz, my, t1, t2 };
  }

  const POSE = {};
  /**
   * The riding position for a type: Jay's joint angles (humanoid.js pose
   * fields) and the points the kit rider is built from. Jay's hip joint is
   * 0.94 above his feet, the spine pivots 0.11 above that, the shoulders 0.45
   * further up it; thigh 0.45, shin 0.44, upper arm 0.29, forearm 0.3.
   */
  function ridePose(type, pillion) {
    const key = type + (pillion ? ':p' : '');
    if (POSE[key]) return POSE[key];
    const s = SPECS[type];
    const seat = pillion ? s.pil : s.seat;
    const lean = pillion ? Math.max(0.1, s.lean * 0.6) : s.lean;
    const hipY = seat.y + 0.07;
    const hipZ = seat.z;
    const peg = pillion ? { x: s.peg.x, y: s.peg.y + 0.06, z: Math.min(s.peg.z, seat.z + 0.05) - 0.12 } : s.peg;
    const leg = ik2(hipZ, hipY, peg.z, peg.y, 0.45, 0.44, 1);
    const spY = hipY + 0.11;
    const shY = spY + Math.cos(lean) * 0.45;
    const shZ = hipZ + Math.sin(lean) * 0.45;
    // A pillion holds the rider's waist; the rider the grips.
    const g = pillion ? { x: 0.17, y: s.seat.y + 0.3, z: s.seat.z - 0.05 } : s.bars;
    const arm = ik2(shZ, shY, g.z, g.y, 0.29, 0.3, -1);
    const o = {
      root: { y: hipY - 0.94, z: hipZ },
      pts: { hipY, hipZ, kneeY: leg.my, kneeZ: leg.mz, peg, shY, shZ, elY: arm.my, elZ: arm.mz, grip: g, lean, hdY: shY + Math.cos(lean) * 0.22, hdZ: shZ + Math.sin(lean) * 0.22 + 0.02 },
      jay: {
        w: 1,
        hipL: leg.t1, hipR: leg.t1, kneeL: leg.t1 - leg.t2, kneeR: leg.t1 - leg.t2,
        ankleL: -0.25, ankleR: -0.25,
        shoulderL: arm.t1 + lean, shoulderR: arm.t1 + lean, elbowL: arm.t2 - arm.t1, elbowR: arm.t2 - arm.t1,
        splayL: clamp((g.x - 0.2) * 0.9, 0, 0.5), splayR: clamp((g.x - 0.2) * 0.9, 0, 0.5),
        lean, twist: 0, pelvisY: 0.97, headPitch: -lean * 0.6, crouch: 0, speed: 0,
      },
    };
    POSE[key] = o;
    return o;
  }

  const RIDERS = new Map();
  /**
   * A seated figure as one kit mesh, cached per type, seat and look: an AI rider in a
   * helmet, or a pillion in the colours of whoever's riding along ({ top, bottom, skin,
   * hair, helmet }: crowd.js's look, with a helmet for a rider).
   */
  function riderGeo(type, pillion, look) {
    const helmet = look.helmet;
    const jacket = look.top;
    const key = type + '|' + (pillion ? 1 : 0) + '|' + helmet + '|' + jacket + '|' + look.bottom + '|' + look.skin + '|' + look.hair;
    if (RIDERS.has(key)) return RIDERS.get(key);
    const P = ridePose(type, pillion).pts;
    const k = new VH.AircraftKit();
    const JEANS = look.bottom;
    const SKIN = look.skin;
    for (const sx of [1, -1]) {
      const hx = sx * 0.1;
      const kx = sx * Math.max(0.12, P.peg.x * 0.9);
      const fx = sx * P.peg.x;
      k.strut([hx, P.hipY, P.hipZ], [kx, P.kneeY, P.kneeZ], 0.075, JEANS);
      k.strut([kx, P.kneeY, P.kneeZ], [fx, P.peg.y + 0.05, P.peg.z], 0.06, JEANS);
      k.box(0.1, 0.08, 0.24, fx, P.peg.y + 0.03, P.peg.z + 0.06, 0x1a1a1a); // boot
      const shx = sx * 0.2;
      const gx = sx * P.grip.x;
      const ex = (shx + gx) / 2 + sx * 0.06;
      k.strut([shx, P.shY, P.shZ], [ex, P.elY, P.elZ], 0.055, jacket);
      k.strut([ex, P.elY, P.elZ], [gx, P.grip.y, P.grip.z], 0.045, jacket);
      k.sphere(0.045, 1, 1, 1, gx, P.grip.y, P.grip.z, pillion ? SKIN : 0x1a1a1a, 8, 6); // hand / glove
    }
    k.sphere(0.15, 1.15, 0.8, 0.9, 0, P.hipY, P.hipZ - 0.03, JEANS, 10, 8); // hips
    const ty = (P.hipY + P.shY) / 2 + 0.02;
    const tz = (P.hipZ + P.shZ) / 2;
    k.cyl(0.19, 0.16, 0.56, 10, 0, ty, tz, jacket, -HALF + P.lean); //       torso
    const hy = P.shY + Math.cos(P.lean) * 0.22;
    const hz = P.shZ + Math.sin(P.lean) * 0.22 + 0.02;
    k.cyl(0.05, 0.05, 0.1, 8, 0, P.shY + 0.06, P.shZ + 0.02, SKIN, -HALF);
    if (helmet !== null && helmet !== undefined) {
      k.sphere(0.145, 1, 1.02, 1.08, 0, hy, hz, helmet, 14, 10);
      k.box(0.2, 0.07, 0.05, 0, hy - 0.005, hz + 0.135, 0x15191e, -0.15); //   visor
    } else {
      k.sphere(0.115, 0.9, 1.08, 1, 0, hy, hz, SKIN, 12, 9);
      k.sphere(0.12, 0.95, 0.75, 1.05, 0, hy + 0.04, hz - 0.01, look.hair, 12, 8); // hair
    }
    const g = k.geometry();
    RIDERS.set(key, g);
    return g;
  }

  // --------------------------------------------------------------- model
  class BikeModel {
    constructor(type, spec, opts) {
      const G = bikeGeo(type);
      this.id = type;
      this.spec = spec;
      this.color = opts && opts.color !== undefined && opts.color !== null ? opts.color : spec.palette[((opts && opts.seed) || 0) % spec.palette.length];
      this.livery = false; // the spray shops can paint it
      this.root = new THREE.Group();
      this.root.name = 'bike-' + type;
      this.body = new THREE.Group();
      this.root.add(this.body);
      this.meshes = [];
      this.wheels = [];
      this.paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.25, color: this.color });
      this.anchors = { driverSeat: new THREE.Vector3(0, spec.seat.y, spec.seat.z), headlights: [], taillights: [], exhaust: [], siren: null };
      this.state = { head: false, brake: false, damage: 0 };
      const mm = mats();
      this.mesh(G.frame, mm.frame);
      this.paintMesh = this.mesh(G.paint, this.paint);
      // The front end: forks and bars (and on some the lamp) turn with the front wheel.
      const zF = spec.wheelbase / 2;
      this.steerPivot = new THREE.Group();
      this.steerPivot.position.set(0, 0, spec.quad ? G.barsZ : zF);
      this.body.add(this.steerPivot);
      const fm = this.mesh(G.front, mm.frame, this.steerPivot);
      if (spec.quad) fm.position.z = -G.barsZ;
      for (const [r, w, z, front, rim, knob, x] of G.wheels) this.wheel(r, w, x || 0, z, front, rim, knob);
      const lamp = (list, size, mat, parent, dz) => {
        const k = new VH.AircraftKit();
        for (const [x, y, z] of list) k.box(size[0], size[1], 0.05, x, y, z - (dz || 0), 0xffffff);
        const m = this.mesh(k.geometry(), mat, parent);
        m.castShadow = false;
        return m;
      };
      // (A lamp on the forks is given in the forks' own frame, as they are: it was moved back by the wheelbase too.)
      this.head = G.headFront ? lamp(G.head, G.headSize, mm.headOff, this.steerPivot) : lamp(G.head, G.headSize, mm.headOff);
      this.tail = lamp(G.tail, [0.12, 0.06], mm.tailOff);
      this.stand = G.stand ? this.mesh(G.stand, mm.frame) : null;
      // Where Jay's feet go when he sits astride (player.js puts his root here).
      this.seatAnchor = new THREE.Object3D();
      const rp = ridePose(type, false).root;
      this.seatAnchor.position.set(0, rp.y, rp.z);
      this.body.add(this.seatAnchor);
      this.rider = null; //   the AI's rider (kit figure)
      this.pillion = null; // a passenger on the back
      this._riderOn = false;
      this._pillionOn = null;
      this._look = ((opts && opts.seed) || 0) >>> 0;
    }

    mesh(geo, mat, parent) {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      (parent || this.body).add(m);
      this.meshes.push(m);
      return m;
    }

    wheel(r, w, x, z, front, rim, knob) {
      const pivot = new THREE.Group();
      // A bike's front wheel hangs off the steering pivot; a quad's turn on their own.
      const onFork = front && !this.spec.quad;
      pivot.position.set(onFork ? 0 : x, r, onFork ? 0 : z);
      const spin = new THREE.Object3D();
      pivot.add(spin);
      const m = new THREE.Mesh(wheelGeo(r, w, rim, knob), mats().tyre);
      m.castShadow = true;
      spin.add(m);
      this.meshes.push(m);
      (onFork ? this.steerPivot : this.body).add(pivot);
      // (front: false on the fork, so vehicle.js doesn't turn it twice.)
      this.wheels.push({ pivot, spin, mesh: m, x, z, radius: r, width: w, front: front && !onFork });
    }

    /** Show the AI's rider (in a helmet) or not. */
    setRider(on) {
      if (on === this._riderOn) return;
      this._riderOn = on;
      if (on && !this.rider) {
        const n = this._look;
        this.rider = this.mesh(riderGeo(this.id, false, { helmet: HELMETS[n % HELMETS.length], top: JACKETS[(n >> 3) % JACKETS.length], bottom: 0x2b3a55, skin: 0xc68a62, hair: 0 }), mats().rider);
      }
      if (this.rider) this.rider.visible = on;
    }

    /** A passenger on the back (crew riding along with Jay, or traffic's), in their own colours (crowd.js's look; traffic's wear a helmet). */
    setPillion(look) {
      if (look === this._pillionOn || !this.spec.pil) return;
      this._pillionOn = look;
      if (look) {
        const L = look === true ? {} : look;
        const geo = riderGeo(this.id, true, { helmet: L.helmet === undefined ? null : L.helmet, top: L.top || JACKETS[(this._look >> 5) % JACKETS.length], bottom: L.bottom || 0x2b3a55, skin: L.skin || 0xc68a62, hair: L.hair === undefined ? 0x2a1a12 : L.hair });
        if (!this.pillion) this.pillion = this.mesh(geo, mats().rider);
        else this.pillion.geometry = geo;
      }
      if (this.pillion) this.pillion.visible = !!look;
    }

    setHeadlights(on) {
      on = !!on;
      if (on === this.state.head) return;
      this.state.head = on;
      this.head.material = on ? mats().headOn : mats().headOff;
      this._tail();
    }

    setBrake(on) {
      on = !!on;
      if (on === this.state.brake) return;
      this.state.brake = on;
      this._tail();
    }

    _tail() {
      this.tail.material = this.state.brake ? mats().tailOn : this.state.head ? mats().tailRun : mats().tailOff;
    }

    setReverse() {}

    setSiren() {
      return null;
    }

    setDamage(k) {
      k = clamp(+k || 0, 0, 1);
      this.state.damage = k;
      // Blown up (vehicle.js explode: 1; a beating stops at 0.9): burnt out, paint and metal alike.
      const burnt = k >= 0.99;
      this.paint.color.setHex(this.color).multiplyScalar(burnt ? 0.16 : 1 - k * 0.55);
      this.paint.roughness = burnt ? 0.95 : 0.35 + k * 0.5;
      if (burnt && !this._burnt) {
        this._burnt = true;
        const mm = mats();
        for (const m of this.meshes) if (m.material === mm.frame) m.material = mm.burnt;
      }
    }

    /** A respray (sprayshops.js). */
    setColor(hex) {
      this.color = hex;
      this.setDamage(this.state.damage);
      return true;
    }

    setVisible(v) {
      this.root.visible = !!v;
    }

    setShadows(cast) {
      for (const m of this.meshes) if (m !== this.head && m !== this.tail) m.castShadow = !!cast;
    }

    dispose() {
      if (this.root.parent) this.root.parent.remove(this.root);
      this.paint.dispose();
      for (const m of [this.head, this.tail]) if (m) m.geometry.dispose();
    }
  }

  // ----------------------------------------------------------- the vehicle
  const _s = new THREE.Vector3();
  const _w = { x: 0, z: 0 };
  let game = null;

  /**
   * Where a ray (o + d·t, d a unit vector) first meets a capsule round the segment (0, ay, az)–(0, by, bz)
   * (the people on a bike all sit in its middle plane), r across front to back and r / sx from side to
   * side (a torso is broader than it is deep: x is scaled by sx first), or -1. The entry is taken where
   * the ray comes within r of the segment's nearest point: near enough for a bullet.
   */
  function rayCapsule(ox, oy, oz, dx, dy, dz, ay, az, by, bz, r, sx, maxT) {
    const vy = by - ay;
    const vz = bz - az;
    const wx = ox * sx;
    const wy = oy - ay;
    const wz = oz - az;
    const ux = dx * sx;
    const a = ux * ux + dy * dy + dz * dz;
    const b = dy * vy + dz * vz;
    const cc = vy * vy + vz * vz;
    const dd = ux * wx + dy * wy + dz * wz;
    const e = vy * wy + vz * wz;
    const den = a * cc - b * b;
    let s = den > 1e-6 ? clamp((a * e - b * dd) / den, 0, 1) : 0;
    const t = clamp((b * s - dd) / a, 0, maxT);
    s = clamp(((wy + dy * t) * vy + (wz + dz * t) * vz) / cc, 0, 1);
    const px = wx + ux * t;
    const py = wy + dy * t - vy * s;
    const pz = wz + dz * t - vz * s;
    const q = px * px + py * py + pz * pz;
    if (q > r * r) return -1;
    const t0 = t - Math.sqrt((r * r - q) / a);
    return t0 < maxT ? Math.max(0, t0) : -1;
  }

  /** A ray against a sphere at (0, cy, cz) of radius r: the distance in, or -1. */
  function raySphere(ox, oy, oz, dx, dy, dz, cy, cz, r, maxT) {
    const wy = oy - cy;
    const wz = oz - cz;
    const t = -(ox * dx + wy * dy + wz * dz);
    if (t < -r) return -1;
    const px = ox + dx * t;
    const py = wy + dy * t;
    const pz = wz + dz * t;
    const q = px * px + py * py + pz * pz;
    if (q > r * r) return -1;
    const t0 = t - Math.sqrt(r * r - q);
    return t0 < maxT ? Math.max(0, t0) : -1;
  }

  function register() {
    if (!VH.Vehicle || !VH.CarModels) return;
    const T = VH.CarModels.TYPES;
    for (const id of TYPES) T[id] = Object.assign({ id, kind: 'bike', siren: null }, SPECS[id]);

    class Bike extends VH.Vehicle {
      constructor(system, typeId, opts) {
        super(system, typeId, opts);
        game = system.game;
        this.kind = 'car'; // (it drives, and counts, like any car: chop shops, police, the radar)
        this.isBike = true;
        const s = this.spec;
        this.twoWheeler = !s.quad;
        if (s.top) this.topSpeed = s.top;
        this.tune = s.tune;
        this.lean = 0; //      rad, + = leaning left
        this.wheelie = 0; //   rad, front up
        this.stoppie = 0; //   rad, rear up
        this.fallen = 0; //    0 upright .. 1 on its side (after a crash)
        this._fallSide = 1;
        this._stand = this.twoWheeler ? 1 : 0; // 1 = parked on the side stand
        this._wasGrounded = true;
        this._v0x = 0;
        this._v0z = 0;
        this._riderGone = false; // the AI's rider was pulled or thrown off
        this.aiPillion = null; //   traffic's passenger on the back (a look for setPillion), or null
        this._wobble = 0; //        s: its rider shot off at speed, it weaves on before it goes over
        this._crewT = 0;
        this.voiceRange = 60;
        this.camNear = 0.8; // camera.js: in closer and lower than for a car
        this._mu0 = this.mu;
      }

      _buildModel(typeId, opts) {
        return new BikeModel(typeId, this.spec, opts || {});
      }

      createEngineVoice(audio) {
        // (The kind only decides the pops and crackles off the throttle: the sports bike and the cruiser have them.)
        const v = this.spec.voice;
        return audio.createEngine({ kind: v === 'sport' ? 'sports' : v === 'vtwin' ? 'muscle' : 'compact', cfg: VOICES[v], player: this.driver === 'player' });
      }

      fixedUpdate(dt) {
        const inp = this.input;
        const s = this.spec;
        const player = this.driver === 'player';
        this._v0x = this.vel.x;
        this._v0z = this.vel.z;
        // Its rider shot off (or blown off) at speed: it rolls on, weaving, and goes over.
        if (this._wobble > 0) {
          this._wobble -= dt;
          if (this.driver || this._wobble <= 0 || Math.abs(this.vF) < 2) {
            this._wobble = 0;
            inp.steer = 0;
            if (!this.driver) {
              this._topple = true;
              this._fallSide = this.lean >= 0 ? 1 : -1;
            }
          } else inp.steer = Math.sin(this._wobble * 13) * 0.45;
        }
        // Jay bailed out at speed: with nobody on it, it goes over.
        if (this._topple) {
          if (this.driver) this._topple = false;
          else if ((this.fallen = Math.min(1, this.fallen + dt * 2.2)) >= 1) this._topple = false;
        }
        // Lying on its side: nothing drives it, it scrapes to a stop.
        if (this.fallen > 0.5 && !this.driver) {
          inp.accel = 0;
          inp.steer = 0;
          inp.handbrake = 1;
          const f = Math.exp(-2.2 * dt);
          this.vel.x *= f;
          this.vel.z *= f;
          this.omega *= f;
          if (this.speed > 2) this.skid[2] = this.skid[3] = 1;
        }
        // Wheelie: handbrake with the throttle on (or the stick pulled back on a pad).
        const hb = inp.handbrake;
        const steer = inp.steer;
        let wantW = false;
        if (player && this.grounded && this.vF > 1.5 && inp.accel > 0.3) {
          const pad = game && game.input && game.input.pad;
          wantW = hb > 0 || !!(pad && pad.connected && pad.move && pad.move.y < -0.6);
        }
        if (wantW) inp.handbrake = 0; // (not the rear brake, then)
        // Front up: past 60% of this bike's own wheelie (0.18 rad of a Roadhog's 0.3, 0.43 of a Gravel Rat's 0.72), so every bike's counts.
        const upAt = 0.6 * s.wheelie;
        if (this.wheelie > upAt) inp.steer *= 0.4; //  front light: little bite
        // A bike carves: at speed the bars hardly turn (the lean does the work), so the
        // front wheel turns no further than the hardest corner this bike can hold needs.
        // (An AI rider takes the bends the way traffic.js plans them for a car.)
        const turnG = player ? s.turnG : Math.max(s.turnG, 1.3);
        const sp0 = Math.abs(this.vF);
        const lock = lerp(0.62, 0.15, smoothstep(4, 46, sp0)) * this.tune.steer; // vehicle.js's own
        const need = Math.atan((turnG * 9.81 * this.wheelbase) / Math.max(1, sp0 * sp0)) * 1.15;
        // (Jay's full stick is that much; an AI rider's steer is the exact angle traffic.js wants,
        // so it's only capped there: scaled down, the rider ran wide and wandered out of the lane.)
        if (need < lock) inp.steer = player ? inp.steer * (need / lock) : clamp(inp.steer, -need / lock, need / lock);
        // Picked up: as Jay gets on (or once someone's on it).
        const e = this.sys.entering;
        if (this.fallen > 0 && (this.driver || (e && e.v === this && e.phase !== 'walk'))) this.fallen = Math.max(0, this.fallen - dt * 3);
        // What's under the wheels (Jay's bike only: traffic keeps to the roads), and knobbly
        // tyres: the dirt bike and the quad lose little grip on grass and dirt.
        if (player) this._surfaceStep(dt);
        else this.surface = 'asphalt';
        // (Road tyres on grass are worse still than a car's: vehicle.js takes 0.68 of the grip.)
        const sf = this.surface;
        this.mu = this._mu0 * (s.offroad ? (sf === 'grass' ? 1.45 : sf === 'gravel' ? 1.3 : 1) : sf === 'grass' ? 0.85 : sf === 'gravel' ? 0.9 : 1);
        super.fixedUpdate(dt);
        inp.handbrake = hb;
        inp.steer = steer;
        // The dirt bike springs off ramp lips, and a bike hangs in the air longer than a car.
        if (this._wasGrounded && !this.grounded && this.vel.y > 1 && s.pop) this.vel.y *= s.pop;
        if (!this.grounded && s.float) this.vel.y += 9.81 * 1.45 * s.float * dt;
        this._wasGrounded = this.grounded;
        // Carving: it follows its front wheel (a yaw rate of v·tan(steer)/L), no harder than
        // its grip allows, and doesn't slide sideways unless the back wheel's locked (the
        // handbrake, not a wheelie). Without this a light, short bike spins like a top.
        const cy = Math.cos(this.yaw);
        const sy = Math.sin(this.yaw);
        const vF = this.vel.x * sy + this.vel.z * cy;
        if (this.grounded && !this.wrecked && this.fallen < 0.5 && Math.abs(vF) > 0.5) {
          const skid = inp.handbrake > 0 && !wantW;
          const rough = this.surface === 'grass' ? (s.offroad ? 1 : 0.6) : this.surface === 'gravel' ? (s.offroad ? 1.05 : 0.7) : 1;
          const cap = (turnG * 9.81 * rough * (VH.weatherGrip || 1)) / Math.max(2, Math.abs(vF));
          const wT = clamp((vF * Math.tan(this.steer)) / this.wheelbase, -cap, cap);
          this.omega += (wT - this.omega) * (1 - Math.exp(-(skid ? 1.2 : s.carve) * dt));
          if (!skid) this.omega = clamp(this.omega, -cap * 1.15, cap * 1.15);
          const vL = (this.vel.x * cy - this.vel.z * sy) * Math.exp(-(skid ? 0.7 : 6) * dt);
          this.vel.x = sy * vF + cy * vL;
          this.vel.z = cy * vF - sy * vL;
          this.vL = vL;
        }

        // Lean into the turn (the lean a real bike needs: tan = v·ω / g).
        const sp = this.vF;
        let target = 0;
        if (this.twoWheeler) {
          if (!this.driver && Math.abs(sp) < 0.4 && this.fallen < 0.5) target = 0.14 * this._stand; // on its stand
          else if (this.grounded) target = clamp(Math.atan((sp * this.omega) / 9.81), -s.maxLean, s.maxLean) * smoothstep(0.5, 4, Math.abs(sp));
          if (this.driver && Math.abs(sp) < 1.2) target = 0.06; // a foot down
        }
        const rate = this.grounded ? 4.5 : 1.5;
        this.lean += clamp(target - this.lean, -rate * dt, rate * dt);
        // The stand: down when parked, up as soon as someone's on.
        this._stand = clamp(this._stand + (this.driver ? -4 : Math.abs(sp) < 0.5 ? 2.5 : -4) * dt, 0, 1);
        // Wheelie and stoppie angles.
        let wt = 0;
        if (wantW) wt = s.wheelie * (0.88 + 0.12 * Math.sin(this.sys.time * 2.3)) * smoothstep(1.5, 5, sp);
        else if (!this.grounded) wt = this.wheelie * 0.97;
        this.wheelie += clamp(wt - this.wheelie, -2.6 * dt, 1.5 * dt);
        let st = 0;
        if (player && this.twoWheeler && this.grounded && inp.accel < -0.7 && sp > 8 && !hb) st = 0.2 * smoothstep(8, 20, sp);
        this.stoppie += clamp(st - this.stoppie, -1.8 * dt, 1.2 * dt);
        if (this.wheelie > upAt && player) this._wheelieT = (this._wheelieT || 0) + dt;
        else if (this._wheelieT) {
          if (this._wheelieT > 2) VH.events.emit('bike:wheelie', { v: this, time: this._wheelieT });
          this._wheelieT = 0;
        }
      }

      /**
       * A bike glances off what it hits (and its rider takes the knock): crashes dent it less than a
       * car. Nothing shields it from bullets, blasts or fire, though (HURT). Another player's is
       * theirs to scale (mp-puppets.js passes the hit on as it came).
       */
      damage(amount, source, kind) {
        if (!this.puppet) {
          if (kind === 'crash') amount *= HURT.crash;
          else if (kind === 'bullet') amount *= this.driver === 'player' && source && typeof source === 'object' ? HURT.npcOnJay : HURT.bullet;
          else if (kind === 'blast') amount *= HURT.blast;
          else if (kind === 'fire') amount *= HURT.fire;
        }
        super.damage(amount, source, kind);
      }

      /** It goes up with someone still on: they're thrown off by it (the blast itself, feedback.js, hurts a person; Jay takes BLOW_JAY). */
      explode() {
        if (this.wrecked) return;
        if (!this.puppet) {
          if (this.driver === 'player') throwJay(this, 12, null, BLOW_JAY, 'blast');
          else {
            this.unseat('pillion', 'blast');
            this.unseat('rider', 'blast');
          }
        }
        super.explode();
      }

      /**
       * Who's sitting on it that a bullet can hit (rayRiders; combat.js trace): 1 the rider (the AI's
       * kit figure, or Jay), 2 someone on the back (traffic's, or a crew member riding with Jay).
       * Another player on it is theirs to be hit: mp-combat.js traceRemote.
       */
      riderMask() {
        if (this.wrecked || this.fallen > 0.5) return 0;
        let m = 0;
        if ((this.driver === 'ai' && !this._riderGone) || (this.driver === 'player' && !this.puppet)) m |= 1;
        const pil = this.model._pillionOn;
        if (pil && pil !== this.mpPillion) m |= 2;
        return m;
      }

      /**
       * A ray (unit direction) against the people on it: each a torso (a capsule from the hips to the
       * shoulders, 0.52 m across and 0.32 deep) and a head, where ridePose sits them, in the bike's frame and leaned with it. mask:
       * which seats (riderMask). Returns the distance along the ray (or -1) and fills out.seat
       * ('rider' | 'pillion') and out.head. No allocation: it runs for each bike near each bullet.
       */
      rayRiders(ox, oy, oz, dx, dy, dz, maxT, mask, out) {
        if (!mask) return -1;
        // Nowhere near (the ray passes more than 2.2 m from a point a metre above it, or from the bike
        // itself while it's turned over in a flip or round the loop): the usual case.
        const att = this._attRoot;
        const up = att ? 0 : 1;
        const rx = ox - this.pos.x;
        const ry = oy - this.pos.y;
        const rz = oz - this.pos.z;
        const tc = clamp(-(rx * dx + (ry - up) * dy + rz * dz), 0, maxT);
        const qx = rx + dx * tc;
        const qy = ry - up + dy * tc;
        const qz = rz + dz * tc;
        if (qx * qx + qy * qy + qz * qz > 4.84) return -1;
        // Into the bike's frame (+Z forward), then into its lean (the body rolls about its base).
        const c = Math.cos(this.yaw);
        const s = Math.sin(this.yaw);
        let lx = rx * c - rz * s;
        let lz = rx * s + rz * c;
        let ldx = dx * c - dz * s;
        let ldz = dx * s + dz * c;
        let ly = ry;
        let ldy = dy;
        // Turned as a whole (stuntphys.js pose: a flip's pitch; round the loop or up the wall its roll too).
        if (att) {
          const cp = Math.cos(this.pitch);
          const sp = Math.sin(this.pitch);
          const y0 = ly;
          ly = y0 * cp + lz * sp;
          lz = -y0 * sp + lz * cp;
          const d0 = ldy;
          ldy = d0 * cp + ldz * sp;
          ldz = -d0 * sp + ldz * cp;
          if (this.ride && this.roll) {
            const cr = Math.cos(this.roll);
            const sr = Math.sin(this.roll);
            const x0 = lx;
            lx = x0 * cr + ly * sr;
            ly = -x0 * sr + ly * cr;
            const e0 = ldx;
            ldx = e0 * cr + ldy * sr;
            ldy = -e0 * sr + ldy * cr;
          }
        }
        if (this.twoWheeler && this.lean) {
          const r = -this.lean;
          const cr = Math.cos(r);
          const sr = Math.sin(r);
          const x0 = lx;
          lx = x0 * cr + ly * sr;
          ly = -x0 * sr + ly * cr;
          const d0 = ldx;
          ldx = d0 * cr + ldy * sr;
          ldy = -d0 * sr + ldy * cr;
        }
        let best = -1;
        for (let seat = 1; seat <= 2; seat++) {
          if (!(mask & seat)) continue;
          const P = ridePose(this.type, seat === 2).pts;
          const tb = rayCapsule(lx, ly, lz, ldx, ldy, ldz, P.hipY, P.hipZ, P.shY, P.shZ, 0.16, 0.62, maxT);
          const th = raySphere(lx, ly, lz, ldx, ldy, ldz, P.hdY, P.hdZ, 0.16, maxT);
          const t = th >= 0 && (tb < 0 || th <= tb + 0.05) ? th : tb;
          if (t < 0 || (best >= 0 && t >= best)) continue;
          best = t;
          out.seat = seat === 2 ? 'pillion' : 'rider';
          out.head = t === th;
        }
        return best;
      }

      /**
       * Where a shooter aims at whoever's in the saddle: up above the seat (in metres), in the bike's frame and
       * turned with it as rayRiders turns it (a flip, the loop). Fills out { x, y, z } (world).
       */
      saddlePoint(up, out) {
        let x = 0;
        let y = this.spec.seat.y + up;
        let z = this.spec.seat.z;
        if (this._attRoot) {
          // (The inverse of rayRiders' turn: roll about Z, then pitch about X.)
          if (this.ride && this.roll) {
            const cr = Math.cos(this.roll);
            const sr = Math.sin(this.roll);
            const x0 = x;
            x = x0 * cr - y * sr;
            y = x0 * sr + y * cr;
          }
          const cp = Math.cos(this.pitch);
          const sp = Math.sin(this.pitch);
          const y0 = y;
          y = y0 * cp - z * sp;
          z = y0 * sp + z * cp;
        }
        const c = Math.cos(this.yaw);
        const s = Math.sin(this.yaw);
        out.x = this.pos.x + x * c + z * s;
        out.y = this.pos.y + y;
        out.z = this.pos.z - x * s + z * c;
        return out;
      }

      /**
       * Someone comes off it: the AI's rider or the one on the back becomes a person (crowd.js) at
       * their seat, in clothes like the kit figure's. why: 'shot' (knocked off with the bike's speed and
       * the bullet's push, dir; the caller deals the bullet through agent.damage, so they bleed, fall
       * or die as anyone shot does), 'blast' (left for the explosion event to throw: crowd.js), 'crash'
       * (thrown with the bike's speed), 'jack' (Jay took the bike: they step off and run). Shot, blown or
       * thrown off, nobody climbs back on. Without its rider the bike rolls on, weaves and goes down;
       * without its passenger the rider panics and rides off hard. Returns the person, or null.
       */
      unseat(seat, why, dir, source, speed) {
        const crowd = game && game.crowd;
        const pil = seat === 'pillion';
        if (pil ? !this.aiPillion : !(this.driver === 'ai' && !this._riderGone)) return null;
        const look = this._personLook(pil);
        if (pil) {
          this.aiPillion = null;
          this.model.setPillion(null);
        } else {
          if (this.aiPillion) this.unseat('pillion', why === 'shot' ? 'crash' : why, dir, source, speed);
          this._riderGone = true;
          this.driver = null;
          this.controller = null;
          this.role = 'abandoned';
          this.input.accel = 0;
          this.input.boost = 0;
          this.input.handbrake = why === 'crash' || why === 'jack' ? 1 : 0;
          this.model.setRider(false);
          if (this.twoWheeler && why !== 'crash' && why !== 'jack') this._wobble = Math.abs(this.vF) > 3 ? 0.35 + Math.random() * 0.4 : 0.01;
        }
        if (pil && this.driver === 'ai' && this.controller && why !== 'jack') {
          this.controller.aggressive = true;
          this.controller.speedMul = Math.max(this.controller.speedMul || 1, 1.3);
        }
        if (this.wake) this.wake();
        if (!crowd) return null;
        const S = this.spec;
        const at = why === 'jack' ? this.localToWorld((Math.random() < 0.5 ? -1 : 1) * (this.hx + 0.9), pil ? S.pil.z : S.seat.z, {}) : this.localToWorld(0, pil ? S.pil.z : S.seat.z, {});
        const a = crowd.spawn(at.x, at.z, { y: this.pos.y, heading: this.yaw, look });
        if (why === 'jack') {
          if (crowd._flee) crowd._flee(a, this.pos.x, this.pos.z, 6 + Math.random() * 3);
          return a;
        }
        a.pos.y = this.pos.y + 0.5;
        if (why === 'blast') return a;
        const vx = this._v0x || this.vel.x;
        const vz = this._v0z || this.vel.z;
        const sp = speed !== undefined ? speed : Math.hypot(vx, vz);
        // (One shot off the back of a bike that rides on goes over the side, out of its way.)
        const side = pil && this.driver ? (dir && dir.x * Math.cos(this.yaw) - dir.z * Math.sin(this.yaw) < 0 ? -2.5 : 2.5) : 0;
        const fx = side * Math.cos(this.yaw);
        const fz = -side * Math.sin(this.yaw);
        const keep = side ? 0.6 : 0.8;
        if (why === 'crash') a.knock(vx * 0.7, 3 + sp * 0.12, vz * 0.7, clamp((sp - 6) * 3, 5, 60), 'crash', 2);
        else a.knock(vx * keep + fx + (dir ? dir.x * 1.5 : 0), 2.2 + sp * 0.06, vz * keep + fz + (dir ? dir.z * 1.5 : 0), 0, source || 'player', 1.4);
        VH.events.emit('bike:thrown', { v: this, speed: sp, player: false, agent: a, why, seat });
        return a;
      }

      /** Clothes for a person coming off it, like the kit figure's: its jacket and jeans, a cap for the helmet. */
      _personLook(pil) {
        const L = VH.Crowd ? VH.Crowd.randomLook() : {};
        const n = this.model._look;
        const P = pil ? this.aiPillion || {} : null;
        L.top = L.trim = L.shirt = pil ? P.top || L.top : JACKETS[(n >> 3) % JACKETS.length];
        L.bottom = pil ? P.bottom || L.bottom : 0x2b3a55;
        L.skin = pil ? P.skin || L.skin : 0xc68a62;
        L.cap = true;
        return L;
      }

      /**
       * Grass or dirt under the front wheel, four times a second: a collider tagged 'dirt'
       * (a motocross track), or a lawn (world.js: parks, fields, verges). Anything else,
       * the bare ground included (the roads out of town have no collider of their own),
       * counts as tarmac.
       */
      _surfaceStep(dt) {
        this._surfT = (this._surfT || 0) - dt;
        if (this._surfT > 0) return;
        this._surfT = 0.25;
        const col = this._surfaceCol;
        const tag = col ? col.tag : 'ground';
        let surf = 'asphalt';
        if (tag === 'dirt') surf = 'gravel';
        else if (tag === 'ground' || tag === 'kerb') {
          const lawns = game && game.world && game.world.lawns;
          const x = this.pos.x;
          const z = this.pos.z;
          if (lawns) for (const r of lawns) if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) { surf = 'grass'; break; }
        }
        this.surface = surf;
      }

      _land(g) {
        const impact = -this.vel.y;
        super._land(g);
        // A landing hard enough throws the rider; the dirt bike and the quad take more.
        if (impact > (this.spec.hardLand || 17)) this.crash(impact * 0.8, null);
      }

      /** A knock at `speed` (m/s into whatever it hit): hard enough, the rider comes off. */
      crash(speed, other) {
        if (this.wrecked || this.removed) return;
        if (speed < this.spec.throwAt) return;
        // Traffic nudging traffic (a shunt in a queue, two scraping past in a junction): an AI
        // rider rides it out (traffic.js has it shaken); a real smash still throws them.
        if (this.driver === 'ai' && other && other.driver === 'ai' && speed < this.spec.throwAt * 1.5) return;
        if (this.driver === 'player') throwJay(this, speed, other);
        else if (this.driver === 'ai' && !this._riderGone) throwRider(this, speed);
        else if (this.driver) return;
        // (One standing on its stand, or rolling on without a rider, is simply knocked over.)
        if (this.twoWheeler) {
          this.fallen = 1;
          this._fallSide = this.lean >= 0 ? 1 : -1;
        }
      }

      updateVisual(dt, alpha, night) {
        super.updateVisual(dt, alpha, night);
        if (this._dis) this._dismountStep(dt);
        const m = this.model;
        // Being pulled off: the real person takes the kit rider's place.
        const e = this.sys.entering;
        if (e && e.v === this && e.jacked && e.phase !== 'walk') {
          this._riderGone = true;
          if (this.aiPillion) this.unseat('pillion', 'jack'); // (whoever was on the back gets off and runs)
        }
        m.setRider(this.driver === 'ai' && !this._riderGone);
        if (m.stand) m.stand.visible = this._stand > 0.5 && this.fallen < 0.5;
        // A crew member riding with Jay sits on the back (missions.js: crew inCar).
        this._crewT -= dt;
        if (this._crewT <= 0) {
          this._crewT = 0.5;
          let on = null;
          const crowd = this.driver === 'player' && game && game.crowd;
          if (crowd) for (const a of crowd.agents) if (a.inCar === this && !a.dead) { on = a.look || true; break; }
          m.setPillion(on || this.mpPillion || (this.driver === 'ai' && !this._riderGone && this.aiPillion) || null); // (Multiplayer: another player riding along, mp-world.js)
        }
      }

      _atRest() {
        return !this._topple && super._atRest(); // (a riderless bike can still be going over)
      }

      _syncModel(alpha) {
        super._syncModel(alpha);
        const m = this.model;
        const b = m.body;
        const bounce = b.position.y;
        // Pitch: the ground, a little of the suspension, and a wheelie (about the
        // back wheel) or a stoppie (about the front).
        const base = (this._attRoot ? 0 : this.pitch) + this._visPitch * 0.5; // (a flip turns the whole bike: stuntphys.js)
        let th = base;
        let py = bounce;
        let pz = 0;
        if (this.wheelie > 0.005 || this.stoppie > 0.005) {
          const up = this.wheelie >= this.stoppie;
          const a = up ? -this.wheelie : this.stoppie;
          const piv = up ? -this.b : this.a;
          th = base + a;
          // Rotate about (0, 0, piv): the body's origin moves to piv - R·piv.
          py += piv * Math.sin(a);
          pz += piv - piv * Math.cos(a);
        }
        b.rotation.x = th;
        b.position.z = pz;
        if (this.twoWheeler) {
          // Lean (left down for a left turn: a negative turn about +Z), or lying on its side.
          let r = -this.lean;
          if (this.fallen > 0) r = lerp(r, -this._fallSide * 1.32, smoothstep(0, 1, this.fallen));
          b.rotation.z = r;
          py += 0.16 * this.fallen;
        }
        b.position.y = py;
        m.steerPivot.rotation.y = this.steer;
      }

      /** Getting off (vehicles.js has put him beside it): a leg back over, then he's on his feet. */
      startDismount() {
        const p = game.player;
        const l = this.worldToLocal(p.pos.x, p.pos.z, {});
        this._dis = { t: 0, side: l.x >= 0 ? 1 : -1, x: p.pos.x, z: p.pos.z, h: p.heading, pose: {} };
        p.frozen = true;
      }

      _dismountStep(dt) {
        const d = this._dis;
        const p = game.player;
        d.t += dt;
        const k = clamp(d.t / 0.55, 0, 1);
        if (k >= 1 || p.state !== 'ground' || p.vehicle) {
          this._dis = null;
          p.enterPose = null;
          p.enterLift = 0;
          p.frozen = false;
          return;
        }
        const R = ridePose(this.type, false);
        const on = 1 - smoothstep(0.15, 0.8, k);
        const swing = Math.sin(Math.PI * smoothstep(0.15, 0.7, k));
        const seat = this.localToWorld(0, R.root.z, _w);
        p.pos.x = lerp(d.x, seat.x, on);
        p.pos.z = lerp(d.z, seat.z, on);
        p.prevPos.x = p.pos.x;
        p.prevPos.z = p.pos.z;
        const dh = Math.atan2(Math.sin(d.h - this.yaw), Math.cos(d.h - this.yaw));
        p.heading = p.prevHeading = this.yaw + dh * smoothstep(0.2, 0.9, k);
        p.enterLift = Math.max(0.001, R.root.y * on + 0.1 * swing);
        const J = R.jay;
        const pose = d.pose;
        for (const key in J) pose[key] = lerp(key === 'pelvisY' ? 0.97 : 0, J[key], on);
        const back = d.side > 0 ? 'R' : 'L';
        pose['hip' + back] = lerp(pose['hip' + back], 1.8, swing);
        pose['knee' + back] = lerp(pose['knee' + back], 1.0, swing);
        pose.w = 1;
        p.enterPose = pose;
      }

      dispose() {
        if (this._dis && game) {
          const p = game.player;
          p.enterPose = null;
          p.enterLift = 0;
          p.frozen = false;
        }
        super.dispose();
      }

      /** Jay astride (player.js, every frame while he's riding): his feet on the pegs, hands on the bars. */
      poseRider(p, dt, lookPitch) {
        const m = this.model;
        const root = p.model.root;
        m.root.updateMatrixWorld(true);
        m.seatAnchor.matrixWorld.decompose(root.position, root.quaternion, _s);
        root.visible = true;
        const P = this._pose || (this._pose = Object.assign({}, ridePose(this.type, false).jay));
        const R = ridePose(this.type, false).jay;
        // Steering: a lean of the shoulders and head into the turn; a foot down when stopped.
        const st = clamp(this.steer * 1.6, -0.6, 0.6);
        P.twist = -st * 0.35;
        P.headYaw = st * 0.4;
        const stop = this.twoWheeler && this.speed < 1.2 && this.grounded ? 1 : 0;
        this._foot = (this._foot || 0) + (stop - (this._foot || 0)) * Math.min(1, dt * 8);
        P.hipL = lerp(R.hipL, 0.32, this._foot);
        P.kneeL = lerp(R.kneeL, 0.12, this._foot);
        // Hunched over the tank in a wheelie, up on the pegs in the air.
        P.lean = R.lean + (this.grounded ? 0 : 0.12) - this.wheelie * 0.3;
        // A drive-by: the gun arm comes off the bars and points where the camera looks
        // (level from the leaning spine, swung out to the side), and so does his head.
        const aim = p.aiming ? 1 : 0;
        const rig = game && game.cameraRig;
        const camYaw = p.aimYaw !== undefined ? p.aimYaw : rig && rig.yaw; // (another player's rider aims where their camera looks: mp-puppets.js)
        const rel = aim && camYaw !== undefined ? Math.atan2(Math.sin(camYaw - this.yaw), Math.cos(camYaw - this.yaw)) : 0;
        P.shoulderR = lerp(R.shoulderR, HALF + P.lean + (lookPitch || 0) * 0.8, aim);
        P.elbowR = lerp(R.elbowR, 0.05, aim);
        P.splayR = lerp(R.splayR, clamp(-rel, -0.5, 1.5), aim);
        if (aim) P.headYaw = clamp(rel, -1.2, 1.2);
        P.w = 1;
        const anim = this._anim || (this._anim = { speed: 0, grounded: true, vy: 0, crouch: 0, aim: 0, reload: 0, climb: -1, pose: null, sprint: false, backwards: false, land: 0, lookPitch: 0, weaponPose: null });
        anim.pose = P;
        anim.aim = aim;
        anim.lookPitch = lookPitch || 0;
        anim.weaponPose = p.weaponPose;
        anim.recoil = p._recoil || 0;
        p.model.animate(dt, anim);
        if (p._recoil > 0) p._recoil = Math.max(0, p._recoil - dt * 9);
      }
    }

    VH.VehicleKinds = Object.assign(VH.VehicleKinds || {}, { bike: Bike });
    VH.Bike = Bike;

    // How Jay gets on (vehicles/entry.js): a leg over, the way he takes a rider off is a shove.
    const PR = VH.VehicleEntry && VH.VehicleEntry.PROFILES;
    if (PR) for (const id of TYPES) PR[id] = { door: 'astride', climb: 0, low: 0, jack: 'shove', openT: 0.12, inT: id === 'nippy' ? 0.55 : 0.75 };
  }

  // ----------------------------------------------------------- getting on
  /**
   * entry.js's 'in' phase for a bike: from beside it, a hand to the bars, the
   * leg nearest the back swung up and over the seat, down astride, facing
   * forward. Returns true once he's on.
   */
  function mount(entry, e, face) {
    const p = entry.game.player;
    const v = e.v;
    const T = e.pr.inT;
    const k = clamp(e.t / T, 0, 1);
    const s = e.side;
    const R = ridePose(v.type, false);
    const over = smoothstep(0.15, 0.75, k);
    const swing = Math.sin(Math.PI * smoothstep(0.1, 0.7, k));
    const sit = smoothstep(0.55, 1, k);
    const lx = lerp(s * (v.hx + 0.42), 0, over);
    const lz = lerp(e.L.midZ, R.root.z, smoothstep(0, 0.8, k));
    e.lift = lerp(0, R.root.y, over) + 0.12 * swing;
    const w = v.localToWorld(lx, lz, _w);
    p.pos.x = w.x;
    p.pos.z = w.z;
    const turn = smoothstep(0.1, 0.65, k);
    const dh = Math.atan2(Math.sin(v.yaw - face), Math.cos(v.yaw - face));
    p.heading = face + dh * turn;
    // The leg toward the back of the bike is the one that goes over.
    const back = s > 0 ? 'R' : 'L';
    const J = R.jay;
    const pose = e._mountPose || (e._mountPose = {});
    for (const key in J) pose[key] = J[key];
    for (const side of ['L', 'R']) {
      const lift = side === back ? swing : 0;
      pose['hip' + side] = lerp(lerp(0, J['hip' + side], sit), 1.9, lift);
      pose['knee' + side] = lerp(lerp(0.1, J['knee' + side], sit), 1.1, lift);
    }
    pose.lean = lerp(0.15, J.lean, sit);
    pose.w = 1;
    entry._pose(pose);
    return k >= 1;
  }

  // --------------------------------------------------------- coming off
  /** Jay comes off: out of the saddle with the bike's speed, a tumble (a ragdoll), damage, back up. */
  function throwJay(v, speed, other, damage, source) {
    const g = game;
    const p = g.player;
    if (p.vehicle !== v || p.state !== 'vehicle') return;
    const sys = g.vehicles;
    const vx = v._v0x;
    const vz = v._v0z;
    const at = v.localToWorld(0, v.spec.seat.z + 0.3, {});
    p.vehicle = null;
    v.driver = null;
    v.input.accel = 0;
    v.input.steer = 0;
    v.input.boost = 0;
    v.input.handbrake = 0;
    v.horn = false;
    v.role = 'abandoned';
    v.persistent = !!(v.missionOwned || v.keep);
    p.state = 'ground';
    p.model.setVisible(true);
    p.teleport(at.x, at.z, v.yaw, v.pos.y + v.spec.seat.y);
    const k = 0.75;
    p.vel.x = vx * k;
    p.vel.z = vz * k;
    p.vel.y = 3 + Math.min(4, speed * 0.15);
    p.grounded = false;
    p.throwNext = true; // player.js: a ragdoll tumble rather than the usual knock-down
    // Over the bars: the upper body is flung on ahead of the legs.
    const l = Math.hypot(vx, vz) || 1;
    p.throwHit = { x: vx / l, y: 0.25, z: vz / l, power: clamp(speed * 0.12, 1.5, 4.5) };
    // (Thrown by a blast: what it took counts towards that blast's own hurt this frame, combat.js blastDamage.)
    if (source === 'blast') {
      p._blastT = g.time;
      p._blastDmg = damage || 0;
    }
    p.knock(damage !== undefined ? damage : clamp((speed - 7) * 2.3, 6, 65), source || (other && other.driver === 'ai' ? other : 'crash'));
    VH.events.emit('vehicle:exit', { v, bail: true, thrown: true });
    VH.events.emit('bike:thrown', { v, speed, player: true });
    void sys;
  }

  /**
   * A blast at (x, y, z) with reach r for a person on foot: Jay comes off his bike if he'd be in it where he
   * sits (his chest, as combat.js blastDamage measures it), unhurt by the throw itself. True if he did.
   */
  function blastThrow(v, x, y, z, r) {
    const p = game.player;
    if (p.vehicle !== v || p.state !== 'vehicle' || p.isDead) return false;
    const at = v.localToWorld(0, v.spec.seat.z + 0.3, _blastAt);
    const d = Math.hypot(at.x - x, v.pos.y + v.spec.seat.y + 0.9 - (y === undefined ? v.pos.y : y), at.z - z);
    if (d >= r) return false;
    throwJay(v, 8 + 10 * (1 - d / r), null, 0, 'blast');
    return true;
  }
  const _blastAt = { x: 0, z: 0 };

  /** Jay died on it (player.js _die has let go of it): his body leaves the saddle with its speed, and it goes over. */
  function fallOff(v) {
    const p = game.player;
    const at = v.localToWorld(0, v.spec.seat.z, {});
    v.driver = null;
    v.input.accel = 0;
    v.input.steer = 0;
    v.input.boost = 0;
    v.input.handbrake = 0;
    v.horn = false;
    v.role = 'abandoned';
    v.persistent = !!(v.missionOwned || v.keep);
    if (v.twoWheeler && !v.wrecked) {
      v._topple = true;
      v._fallSide = v.lean >= 0 ? 1 : -1;
    }
    p.pos.set(at.x, v.pos.y + 0.3, at.z);
    p.prevPos.copy(p.pos);
    p.vel.set(v.vel.x * 0.75, 2, v.vel.z * 0.75);
    p.model.setVisible(true);
    VH.events.emit('vehicle:exit', { v, bail: true, thrown: true });
  }

  /** An AI rider comes off in a smash: a person on the road (crowd.js), knocked flying (Bike.unseat; anyone on the back too). */
  function throwRider(v, speed) {
    const traffic = v.role === 'traffic';
    const a = v.unseat('rider', 'crash', null, 'crash', speed);
    // Once up again, a rider from the traffic picks the bike up and rides on (so it doesn't
    // lie in the road for good, with the traffic queued behind it). Not one who was shot off.
    if (a && traffic) a.brain = remount(v);
  }

  /** The thrown rider's brain once back on their feet: walk back to the bike and ride off on it, unless it's gone, taken, or Jay is standing over it. */
  function remount(v) {
    return {
      update(a) {
        const crowd = game.crowd;
        const P = game.player;
        const e = game.vehicles.entering;
        const jay = !P.inVehicle && Math.hypot(P.pos.x - v.pos.x, P.pos.z - v.pos.z) < 5;
        if (a.dead || v.removed || v.wrecked || v.driver || (e && e.v === v) || jay) {
          a.brain = null;
          if (jay && crowd._flee) crowd._flee(a, P.pos.x, P.pos.z, 5);
          return;
        }
        a.state = 'walk';
        a.anim.sprint = false;
        const dx = v.pos.x - a.pos.x;
        const dz = v.pos.z - a.pos.z;
        if (dx * dx + dz * dz > 1.2) {
          a.heading = Math.atan2(dx, dz);
          a.moveSpeed = 1.8;
          return;
        }
        // Back on: the kit rider takes over from the person, and a fresh lane driver.
        crowd.remove(a);
        v._riderGone = false;
        v.driver = 'ai';
        v.role = 'traffic';
        v.input.handbrake = 0;
        const ctl = new VH.LaneDriver(game.traffic);
        const lp = game.roadnet && game.roadnet.nearestLane(v.pos.x, v.pos.z, v.yaw, 10);
        if (lp) ctl.initAt(lp);
        ctl.state = 'shaken'; // (a moment to gather themselves)
        ctl._stateT = 1;
        v.controller = ctl;
      },
      expired(a, d) {
        return d > 150;
      },
    };
  }

  // ------------------------------------------------------------- hooks
  function install() {
    if (!VH.events) return;
    // Hard knocks (vehicles.js: walls, cars) throw riders off.
    VH.events.on('vehicle:exit', (e) => {
      const v = e.v;
      if (!v || !v.isBike || e.thrown) return;
      if (!e.bail) v.startDismount();
      else if (v.twoWheeler) {
        v._topple = true;
        v._fallSide = v.lean >= 0 ? 1 : -1;
      }
    });
    VH.events.on('vehicle:impact', (e) => {
      if (e.v && e.v.isBike) e.v.crash(e.speed, e.other);
      if (e.other && e.other.isBike) e.other.crash(e.speed, e.v);
    });
    // A blast near a bike throws whoever's on it (vehicles/feedback.js has already dented the bike;
    // a wreck has thrown them itself: Bike.explode). An AI's rider and passenger become people where
    // they sat, for crowd.js's own handler of this event (it runs after this one: this is bound as
    // the scripts load, the crowd's when the game is made) to throw and hurt like anyone in it.
    VH.events.on('explosion', (e) => {
      const list = game && game.vehicles && game.vehicles.list;
      if (!list) return;
      for (const v of list) {
        if (!v.isBike || v.puppet || v.wrecked) continue;
        const d = Math.hypot(v.pos.x - e.x, v.pos.z - e.z);
        if (d > e.radius * 0.85 || !v.riderMask()) continue;
        if (v.driver === 'player') {
          // Jay only comes off here, within the reach the blast has for him on foot (radius / 1.2,
          // feedback.js): whoever set it off hurts him through combat.js blastDamage, once, as on foot.
          // Another player's blast goes by the on-foot rules first (mp-combat.js remoteBlast).
          if (e.source !== 'remote') blastThrow(v, e.x, e.y, e.z, e.radius / 1.2);
        } else {
          v.unseat('pillion', 'blast');
          v.unseat('rider', 'blast');
        }
      }
    });
    // Jay killed in the saddle (shot, burned): his body comes off and the bike goes on without him.
    VH.events.on('player:died', () => {
      const list = game && game.vehicles && game.vehicles.list;
      if (!list) return;
      for (const v of list) if (v.isBike && v.driver === 'player' && !v.puppet) fallOff(v);
    });
    // A good long wheelie gets a word on screen (and five seconds a trophy: achievements.js).
    VH.events.on('bike:wheelie', (e) => {
      if (game && game.hud && e.v === game.player.vehicle) game.hud.showToast('Wheelie! ' + e.time.toFixed(1) + ' s');
    });
    // AI riders in traffic: a share of each district's traffic is bikes.
    const TS = VH.TrafficSystem;
    if (TS && !TS.prototype._bikeWrap) {
      const spawnAt = TS.prototype.spawnAt;
      // (Only traffic.js spawns this way, with or without a district's own mix.)
      TS.prototype.spawnAt = function (lp, type) {
        const d = this.world && this.world.districtAt && this.world.districtAt(lp.x, lp.z);
        const share = d && TRAFFIC_SHARE[d.id] !== undefined ? TRAFFIC_SHARE[d.id] : 0.08;
        if (Math.random() < share) type = pick((d && BIKES_BY_DISTRICT[d.id]) || TRAFFIC_BIKES, Math.random());
        const v = spawnAt.call(this, lp, type);
        // Some ride two up (single player: a passenger isn't part of what Multiplayer shares of a bike).
        const mp = this.game && this.game.mp && this.game.mp.active;
        if (v && v.isBike && v.spec.pil && !mp && Math.random() < PILLION_SHARE) {
          const n = Math.floor(Math.random() * 25);
          v.aiPillion = { helmet: HELMETS[(n + 2) % HELMETS.length], top: JACKETS[Math.floor(n / 5)], bottom: 0x2e3f5c, skin: 0xc68a62 };
        }
        return v;
      };
      TS.prototype._bikeWrap = true;
    }
    // Parked bikes at the kerb: some of the parking spots hold a bike instead of a car.
    const VS = VH.VehicleSystem;
    if (VS && !VS.prototype._bikeWrap) {
      const build = VS.prototype._buildParkingSpots;
      VS.prototype._buildParkingSpots = function () {
        build.call(this);
        const world = this.game && this.game.world;
        for (const s of this.spots) {
          const h = VH.math.hash2(Math.round(s.x * 7), Math.round(s.z * 7) + 4111);
          if (h >= PARKED_SHARE) continue;
          const d = world && world.districtAt ? world.districtAt(s.x, s.z) : null;
          s.type = pick((d && BIKES_BY_DISTRICT[d.id]) || PARKED_BIKES, h / PARKED_SHARE);
        }
      };
      VS.prototype._bikeWrap = true;
    }
  }

  function pick(list, r) {
    let total = 0;
    for (const [, w] of list) total += w;
    let x = r * total;
    for (const [id, w] of list) {
      x -= w;
      if (x <= 0) return id;
    }
    return list[0][0];
  }

  register();
  install();
  VH.Bikes = { SPECS, TYPES, VOICES, mount, ridePose, blastThrow };
})();
