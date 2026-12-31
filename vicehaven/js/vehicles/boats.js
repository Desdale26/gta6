/*
 * vehicles/boats.js — boats you drive (VICEHAVEN 3.3, the Wild Side update).
 *
 * A Vehicle subclass picked by the type's kind 'boat' (vehicles.spawn), like
 * the tank and the aircraft. Eight of them, in the game's own makes:
 *
 *   riptide    Kobo Riptide          a jet ski: quick, twitchy, astride it
 *   launch     Hask Harbour Launch   a small open launch with an outboard
 *   swift      Ardea Swift 22        a bowrider speedboat
 *   thunder    Dunmore Thunderchild  a big offshore powerboat, 130 km/h
 *   patrol     Hask Harbour Patrol   the police boat (siren on G, VPD livery)
 *   marshhog   Thornbury Marsh Hog   an airboat (Willow Lake): it slides
 *   rowboat    a rowing boat         Willow Lake's hire boats, rowed
 *   kayak      a kayak               Paloma Cove's hire kayaks, paddled
 *
 * The water (water.js) gives the surface and the swell under four points of
 * the hull: the boat floats on them (a spring with gravity, so it leaves the
 * water off a wake or a ramp and lands with a slap), pitches and rolls with
 * them, the bow lifts as it climbs onto the plane and settles once it is
 * there, it banks into turns and slides a little in them (Space: a power
 * slide), and it runs aground where the bottom comes up (a beach, a
 * slipway: it grinds to a stop, reverse gets it off). Jetties, hulls, the
 * seawall, piers and the bay's moving boats are solid (vehicles.collideStatic
 * and its movers). Wrecked, it burns and goes down.
 *
 * The wakes are one shared ribbon mesh (BoatFX: a ring of 640 quads, one draw
 * call for every boat on the bay, aged in the vertex shader); the spray is the
 * shared soft particles (fx.js). A boat is one merged body mesh plus a small
 * unlit mesh for its lights (two draw calls; the airboat's propeller, the oars
 * and the paddle are one more). Jay is seen at the helm (poseRider): astride,
 * seated, standing at the console, rowing or paddling; aboard the police boat
 * he is in its wheelhouse.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp, lerp, damp, smoothstep, wrapAngle, lerpAngle } = VH.math;
  const G = 9.81;
  const PI = Math.PI;
  const HALF = PI / 2;

  // ---------------------------------------------------------------- types
  // spec: the vehicle type (CarModels.TYPES). phys: top (m/s), thrust (m/s² from rest), turn (rad/s at
  // speed), plane (m/s it gets onto the plane; 0: a displacement hull), rise (rad the bow lifts doing it),
  // bank (rad into a full turn), grip (1/s the sideways slide dies away), draft (m under the waterline),
  // lift (m it rises on the plane), jet (steers with the throttle at low speed), human (rowed or paddled).
  const TYPES = {
    riptide: {
      spec: { name: 'Riptide', make: 'Kobo', cls: 'boat', length: 3.2, width: 1.2, height: 1.15, mass: 380, seats: 2, palette: [0xf2c500, 0xd8202a, 0x1d6fd8, 0xf2f2ee, 0x22a35a, 0x16171a] },
      phys: { top: 21, thrust: 8.5, turn: 2.0, plane: 5.5, rise: 0.1, bank: 0.42, grip: 2.4, draft: 0.22, lift: 0.1, jet: true },
      deck: 0.5, pose: 'astride', seat: { y: 0.72, z: -0.3 }, cam: 0.78, voice: 'jet', foam: 0.5,
    },
    launch: {
      spec: { name: 'Harbour Launch', make: 'Hask', cls: 'boat', length: 5.6, width: 2.1, height: 1.3, mass: 900, seats: 4, palette: [0xf2f2ee, 0x2a6ab8, 0xc8302c, 0x2f6f4f] },
      phys: { top: 12.5, thrust: 3.0, turn: 0.95, plane: 0, rise: 0.05, bank: 0.1, grip: 3.4, draft: 0.3, lift: 0.0 },
      deck: 0.32, pose: 'stand', seat: { x: 0, y: 0.32, z: -1.4 }, cam: 0.92, voice: 'outboard', foam: 0.9,
    },
    swift: {
      spec: { name: 'Swift 22', make: 'Ardea', cls: 'boat', length: 6.8, width: 2.4, height: 1.55, mass: 1600, seats: 5, palette: [0xf4f2ec, 0x1f3a5a, 0xd8262e, 0x2a8a8a, 0x16171a] },
      phys: { top: 26, thrust: 4.6, turn: 1.15, plane: 8.5, rise: 0.12, bank: 0.24, grip: 2.9, draft: 0.35, lift: 0.14 },
      deck: 0.45, pose: 'seat', seat: { x: -0.45, y: 0.82, z: -0.72 }, cam: 1, voice: 'v8', foam: 1.1,
    },
    thunder: {
      spec: { name: 'Thunderchild', make: 'Dunmore', cls: 'boat', length: 11.5, width: 2.8, height: 1.7, mass: 4200, seats: 4, palette: [0xd8202a, 0x16171a, 0xf2f2ee, 0xf2c500, 0x1d4fb8] },
      phys: { top: 36, thrust: 4.4, turn: 0.82, plane: 12, rise: 0.14, bank: 0.3, grip: 2.7, draft: 0.45, lift: 0.2 },
      deck: 0.62, pose: 'seat', seat: { x: -0.6, y: 1.0, z: -2.45 }, cam: 1, voice: 'twin', foam: 1.5,
    },
    patrol: {
      spec: { name: 'Harbour Patrol', make: 'Hask', cls: 'police', length: 9.6, width: 3.0, height: 2.9, mass: 5200, seats: 4, palette: [0xf2f2ee] },
      phys: { top: 24, thrust: 3.6, turn: 0.9, plane: 10, rise: 0.09, bank: 0.16, grip: 3.1, draft: 0.55, lift: 0.12 },
      deck: 0.7, pose: 'cabin', seat: { y: 0.7, z: 0 }, cam: 1, voice: 'diesel', foam: 1.4,
    },
    marshhog: {
      spec: { name: 'Marsh Hog', make: 'Thornbury', cls: 'boat', length: 4.6, width: 2.2, height: 3.0, mass: 600, seats: 2, palette: [0x4b5320, 0xc8762a, 0x2a5a8a, 0x8a2a2a] },
      phys: { top: 19, thrust: 5.2, turn: 1.55, plane: 3.5, rise: 0.03, bank: -0.06, grip: 0.85, draft: 0.1, lift: 0.04, jet: true },
      deck: 0.35, pose: 'seat', seat: { y: 1.55, z: -0.4 }, cam: 0.95, voice: 'prop', foam: 0.8,
    },
    rowboat: {
      spec: { name: 'Rowing Boat', make: 'Willow Lake', cls: 'boat', length: 3.6, width: 1.45, height: 0.85, mass: 200, seats: 2, palette: [0xf2efe6, 0x2f6f9a, 0xc8302c, 0xf2c318, 0x2f6f4f] },
      phys: { top: 3.0, thrust: 1.15, turn: 0.75, plane: 0, rise: 0, bank: 0.03, grip: 4, draft: 0.18, lift: 0, human: true },
      deck: 0.22, pose: 'row', seat: { y: 0.36, z: -0.05 }, cam: 0.85, voice: null, foam: 0.35,
    },
    kayak: {
      spec: { name: 'Kayak', make: 'Paloma Cove', cls: 'boat', length: 3.4, width: 0.72, height: 0.6, mass: 120, seats: 1, palette: [0xe8862a, 0xe8b21c, 0x2a8a3a, 0xc8202a, 0x2a6ab8, 0xd85a9a] },
      phys: { top: 3.4, thrust: 1.3, turn: 1.15, plane: 0, rise: 0, bank: 0.05, grip: 5, draft: 0.12, lift: 0, human: true },
      deck: 0.18, pose: 'paddle', seat: { y: 0.12, z: 0 }, cam: 0.8, voice: null, foam: 0.3,
    },
  };
  const IDS = Object.keys(TYPES);

  // Engine voices (audio-drive.js EngineVoice takes a cfg): a jet ski's two-stroke wail, an outboard's buzz,
  // a sterndrive V8's burble, twin big blocks, twin diesels, the airboat's aero engine.
  const VOICES = {
    jet: { idle: 44, red: 300, osc: [[1, 'square', 0.42], [2, 'sawtooth', 0.3], [3, 'square', 0.12]], drive: 2.8, lp: 1.3, q: 1.6, flutter: 0.5, fdepth: 0.12, noise: 1.25, nf: 4.2, gain: 0.82 },
    outboard: { idle: 34, red: 165, osc: [[1, 'square', 0.4], [2, 'sawtooth', 0.26], [0.5, 'sine', 0.25]], drive: 2.0, lp: 0.95, q: 1.3, flutter: 0.5, fdepth: 0.18, noise: 1.0, nf: 3.2, gain: 0.8 },
    v8: { idle: 27, red: 175, osc: [[1, 'sawtooth', 0.5], [0.5, 'sawtooth', 0.45], [2, 'square', 0.18]], drive: 3.0, lp: 0.78, q: 2.4, flutter: 0.25, fdepth: 0.32, noise: 1.25, nf: 1.9, gain: 1.0 },
    twin: { idle: 23, red: 160, osc: [[1, 'sawtooth', 0.5], [0.5, 'square', 0.46], [1.01, 'sawtooth', 0.3]], drive: 3.6, lp: 0.7, q: 2.6, flutter: 0.25, fdepth: 0.36, noise: 1.45, nf: 1.7, gain: 1.08 },
    diesel: { idle: 21, red: 120, osc: [[1, 'sawtooth', 0.5], [0.5, 'square', 0.4], [2, 'sawtooth', 0.16]], drive: 2.6, lp: 0.62, q: 1.4, flutter: 0.45, fdepth: 0.22, noise: 1.3, nf: 3.8, gain: 0.95 },
    prop: { idle: 26, red: 135, osc: [[1, 'sawtooth', 0.5], [2, 'square', 0.25], [0.5, 'sawtooth', 0.3]], drive: 2.4, lp: 0.8, q: 1.4, flutter: 0.6, fdepth: 0.2, noise: 1.6, nf: 3.4, gain: 1.0 },
  };

  // Jay at the helm (poseRider): joint targets per riding position (humanoid.js scripted pose, w = 1).
  const POSES = {
    astride: { hipL: 1.35, hipR: 1.35, kneeL: 1.75, kneeR: 1.75, ankleL: -0.3, ankleR: -0.3, shoulderL: 1.05, shoulderR: 1.05, elbowL: 0.55, elbowR: 0.55, splayL: 0.28, splayR: 0.28, lean: 0.38, twist: 0, pelvisY: 0.97, headPitch: -0.3, crouch: 0, speed: 0 },
    seat: { hipL: 1.5, hipR: 1.5, kneeL: 1.45, kneeR: 1.45, ankleL: -0.1, ankleR: -0.1, shoulderL: 0.95, shoulderR: 0.95, elbowL: 0.95, elbowR: 0.95, splayL: 0.22, splayR: 0.22, lean: 0.08, twist: 0, pelvisY: 0.97, headPitch: -0.05, crouch: 0, speed: 0 },
    stand: { hipL: 0.14, hipR: 0.14, kneeL: 0.25, kneeR: 0.25, ankleL: -0.1, ankleR: -0.1, shoulderL: 0.75, shoulderR: 0.75, elbowL: 1.1, elbowR: 1.1, splayL: 0.2, splayR: 0.2, lean: 0.1, twist: 0, pelvisY: 0.97, headPitch: 0, crouch: 0, speed: 0 },
    row: { hipL: 1.4, hipR: 1.4, kneeL: 1.2, kneeR: 1.2, ankleL: 0, ankleR: 0, shoulderL: 1.2, shoulderR: 1.2, elbowL: 0.6, elbowR: 0.6, splayL: 0.45, splayR: 0.45, lean: 0.1, twist: 0, pelvisY: 0.97, headPitch: 0, crouch: 0, speed: 0 },
    paddle: { hipL: 1.5, hipR: 1.5, kneeL: 0.25, kneeR: 0.25, ankleL: -0.3, ankleR: -0.3, shoulderL: 1.0, shoulderR: 1.0, elbowL: 0.65, elbowR: 0.65, splayL: 0.35, splayR: 0.35, lean: 0.05, twist: 0, pelvisY: 0.97, headPitch: 0, crouch: 0, speed: 0 },
  };

  // ------------------------------------------------------------- materials
  let MATS = null;
  function mats() {
    if (MATS) return MATS;
    MATS = {
      lamp: new THREE.MeshBasicMaterial({ vertexColors: true }),
      lampOff: new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(0.22, 0.22, 0.22) }),
      sirenA: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 0.5, 4.5) }),
      sirenB: new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 0.4, 0.3) }),
      sirenOff: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.18, 0.2, 0.28) }),
      part: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 }),
    };
    return MATS;
  }
  const GEO = new Map(); // type|colour → { body, lights, siren?, part? }

  function shade(hex, k) {
    return ((Math.round(((hex >> 16) & 255) * k) & 255) << 16) | ((Math.round(((hex >> 8) & 255) * k) & 255) << 8) | (Math.round((hex & 255) * k) & 255);
  }

  /** A flat face (a convex polygon of [x, y, z]) with a normal turned towards `out`. */
  function face(K, pts, hex, out) {
    const c = VH.col(hex);
    const a = pts[0];
    let n = null;
    for (let i = 1; i + 1 < pts.length && !n; i++) {
      const b = pts[i];
      const d = pts[i + 1];
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz);
      if (l > 1e-7) n = [nx / l, ny / l, nz / l];
    }
    if (!n) return;
    if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = [-n[0], -n[1], -n[2]];
    for (let i = 1; i + 1 < pts.length; i++) K.tri(a, pts[i], pts[i + 1], n, n, n, c, c, c);
  }

  /**
   * A hull through stations from the stern to the bow: { z, b (half beam at the deck), d (deck height), c (half
   * width at the chine), cy (chine height), k (keel) }; +X is left, y 0 the waterline. Topsides (a boot stripe
   * below o.stripeY), a V bottom, the deck, the transom; o.rail: a bulwark this high round the deck edge.
   */
  function hull(K, S, o) {
    const lerp3 = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
    for (let i = 0; i + 1 < S.length; i++) {
      const a = S[i];
      const b = S[i + 1];
      for (const s of [1, -1]) {
        const Da = [s * a.b, a.d, a.z], Db = [s * b.b, b.d, b.z];
        const Ca = [s * a.c, a.cy, a.z], Cb = [s * b.c, b.cy, b.z];
        const Ka = [0, a.k, a.z], Kb = [0, b.k, b.z];
        if (o.stripe !== undefined) {
          const ta = clamp((o.stripeY - a.cy) / Math.max(0.01, a.d - a.cy), 0, 1);
          const tb = clamp((o.stripeY - b.cy) / Math.max(0.01, b.d - b.cy), 0, 1);
          const Ma = lerp3(Ca, Da, ta), Mb = lerp3(Cb, Db, tb);
          face(K, [Ca, Cb, Mb, Ma], o.stripe, [s, -0.1, 0]);
          face(K, [Ma, Mb, Db, Da], o.hull, [s, 0.1, 0]);
        } else face(K, [Ca, Cb, Db, Da], o.hull, [s, 0.1, 0]);
        face(K, [Ka, Kb, Cb, Ca], o.bottom, [s, -1, 0]);
        if (o.rail) {
          const Ra = [s * a.b, a.d + o.rail, a.z], Rb = [s * b.b, b.d + o.rail, b.z];
          const ia = [s * (a.b - 0.06), a.d, a.z], ib = [s * (b.b - 0.06), b.d, b.z];
          const Ia = [s * (a.b - 0.06), a.d + o.rail, a.z], Ib = [s * (b.b - 0.06), b.d + o.rail, b.z];
          face(K, [Da, Db, Rb, Ra], o.hull, [s, 0, 0]);
          face(K, [ia, ib, Ib, Ia], o.inside || o.deck, [-s, 0, 0]);
          face(K, [Ra, Rb, Ib, Ia], o.cap || o.deck, [0, 1, 0]);
        }
      }
      face(K, [[a.b, a.d, a.z], [b.b, b.d, b.z], [-b.b, b.d, b.z], [-a.b, a.d, a.z]], o.deck, [0, 1, 0]);
    }
    const t = S[0];
    face(K, [[t.b, t.d, t.z], [t.c, t.cy, t.z], [0, t.k, t.z], [-t.c, t.cy, t.z], [-t.b, t.d, t.z]], o.transom || o.hull, [0, 0, -1]);
    if (o.rail) face(K, [[t.b, t.d, t.z], [t.b, t.d + o.rail, t.z], [-t.b, t.d + o.rail, t.z], [-t.b, t.d, t.z]], o.transom || o.hull, [0, 0, -1]);
    const e = S[S.length - 1];
    if (e.b > 0.02) face(K, [[e.b, e.d, e.z], [-e.b, e.d, e.z], [-e.c, e.cy, e.z], [0, e.k, e.z], [e.c, e.cy, e.z]], o.hull, [0, 0, 1]);
  }

  /** A box by its corners (the kit's box is by size and centre). */
  function bx(K, x0, y0, z0, x1, y1, z1, hex, rx) {
    K.box(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, hex, rx || 0, 0, 0);
  }

  // ---------------------------------------------------------------- models
  const BUILD = {
    riptide(K, L, c) {
      const dark = 0x1b1d21;
      hull(K, [
        { z: -1.55, b: 0.5, d: 0.4, c: 0.44, cy: 0.04, k: -0.16 },
        { z: -0.7, b: 0.58, d: 0.44, c: 0.5, cy: 0.0, k: -0.24 },
        { z: 0.5, b: 0.56, d: 0.5, c: 0.45, cy: 0.02, k: -0.24 },
        { z: 1.2, b: 0.36, d: 0.56, c: 0.24, cy: 0.12, k: -0.1 },
        { z: 1.62, b: 0.03, d: 0.6, c: 0.02, cy: 0.36, k: 0.22 },
      ], { hull: c, stripe: shade(c, 0.6), stripeY: 0.16, bottom: dark, deck: shade(c, 0.85) });
      bx(K, -0.24, 0.48, -1.2, 0.24, 0.76, 0.35, dark); // the seat
      bx(K, -0.25, 0.74, -1.15, 0.25, 0.8, 0.3, 0x2a2d33);
      bx(K, -0.3, 0.5, 0.35, 0.3, 0.86, 0.95, c); // the hood over the engine
      bx(K, -0.06, 0.82, 0.48, 0.06, 1.02, 0.6, 0x5a5f66, -0.4); // the steering column
      bx(K, -0.36, 0.98, 0.52, 0.36, 1.03, 0.58, 0x2a2d33); // the bars
      for (const s of [-1, 1]) bx(K, s * 0.3, 0.97, 0.5, s * 0.4, 1.04, 0.6, dark); // grips
      bx(K, -0.48, 0.42, -1.0, -0.3, 0.46, 0.2, 0x2a2d33); // footwells
      bx(K, 0.3, 0.42, -1.0, 0.48, 0.46, 0.2, 0x2a2d33);
      bx(K, -0.12, -0.1, -1.6, 0.12, 0.1, -1.5, 0x3a3d42); // the jet nozzle
      L.box(0.1, 0.06, 0.04, 0, 0.84, 0.96, 0xffffff);
    },
    launch(K, L, c) {
      const wood = 0xb8946a;
      hull(K, [
        { z: -2.8, b: 0.98, d: 0.32, c: 0.82, cy: 0.0, k: -0.24 },
        { z: -1.0, b: 1.05, d: 0.32, c: 0.9, cy: -0.02, k: -0.32 },
        { z: 1.0, b: 1.0, d: 0.36, c: 0.78, cy: 0.0, k: -0.34 },
        { z: 2.2, b: 0.62, d: 0.44, c: 0.4, cy: 0.12, k: -0.2 },
        { z: 2.85, b: 0.04, d: 0.52, c: 0.02, cy: 0.42, k: 0.18 },
      ], { hull: c, stripe: 0xf2f2ee, stripeY: 0.12, bottom: 0x8a2a2a, deck: wood, rail: 0.42, inside: 0xe8e2d4, cap: 0x8a6a48 });
      bx(K, -0.32, 0.32, -0.95, 0.32, 1.0, -0.35, 0xf2f2ee); // the console
      bx(K, -0.33, 0.85, -0.55, 0.33, 1.22, -0.5, 0x2a3440, 0.35); // its little screen
      K.cyl(0.17, 0.17, 0.03, 14, 0, 1.08, -0.62, 0x1b1d21, -0.6, 0, 0); // the wheel
      bx(K, -0.85, 0.32, -2.35, 0.85, 0.7, -1.95, wood); // the stern seat
      bx(K, -0.85, 0.32, 0.6, 0.85, 0.62, 0.9, wood); // a thwart
      bx(K, -0.22, 0.2, -3.25, 0.22, 1.05, -2.8, 0x2a2d33); // the outboard
      bx(K, -0.26, 0.8, -3.3, 0.26, 1.15, -2.75, 0x16171a);
      bx(K, -0.06, -0.55, -3.15, 0.06, 0.25, -3.0, 0x2a2d33); // its leg
      L.box(0.08, 0.08, 0.08, 0, 1.5, -2.2, 0xffffff); // the stern light on its pole
      bx(K, -0.02, 0.7, -2.22, 0.02, 1.46, -2.18, 0xd8d8d8);
      L.box(0.05, 0.05, 0.12, 1.0, 0.82, 2.0, 0x2aff5a);
      L.box(0.05, 0.05, 0.12, -1.0, 0.82, 2.0, 0xff2a2a);
    },
    swift(K, L, c) {
      const white = 0xf4f2ec;
      hull(K, [
        { z: -3.4, b: 1.15, d: 0.52, c: 1.0, cy: 0.02, k: -0.3 },
        { z: -1.4, b: 1.2, d: 0.52, c: 1.05, cy: 0.0, k: -0.4 },
        { z: 1.2, b: 1.12, d: 0.6, c: 0.85, cy: 0.04, k: -0.42 },
        { z: 2.7, b: 0.62, d: 0.72, c: 0.4, cy: 0.18, k: -0.22 },
        { z: 3.45, b: 0.04, d: 0.82, c: 0.02, cy: 0.5, k: 0.2 },
      ], { hull: white, stripe: c, stripeY: 0.3, bottom: 0x2a3440, deck: 0xe8e2d4, rail: 0.28, inside: 0xd8d2c4, cap: white });
      // The cockpit: seats, the helm, the windscreen across it.
      bx(K, -0.95, 0.5, -3.1, 0.95, 0.88, -2.45, 0xe8e2d4); // the rear bench
      bx(K, -0.95, 0.86, -3.1, 0.95, 1.2, -2.95, 0xe8e2d4);
      bx(K, 0.15, 0.5, -1.05, 0.75, 0.82, -0.4, 0xe8e2d4); // the helm seat (left is +X: the helm is on the right)
      bx(K, -0.75, 0.5, -1.05, -0.15, 0.82, -0.4, 0xe8e2d4);
      bx(K, -0.95, 0.5, 0.2, 0.95, 1.0, 0.55, white); // the dash
      K.cyl(0.19, 0.19, 0.03, 14, -0.45, 1.05, 0.12, 0x1b1d21, -0.7, 0, 0); // the wheel
      bx(K, -1.05, 1.0, 0.45, 1.05, 1.42, 0.52, 0x2a3440, -0.45); // the windscreen
      bx(K, -0.95, 0.6, 1.1, 0.95, 0.75, 2.4, 0xe8e2d4); // the bow seats
      bx(K, -1.16, 0.62, -3.42, 1.16, 0.7, -3.38, c); // a swim platform rail
      bx(K, -1.0, 0.1, -3.85, 1.0, 0.2, -3.4, 0xc8b8a0); // the swim platform
      L.box(0.05, 0.05, 0.14, 1.12, 0.95, 2.5, 0x2aff5a);
      L.box(0.05, 0.05, 0.14, -1.12, 0.95, 2.5, 0xff2a2a);
      L.box(0.08, 0.08, 0.08, 0, 1.6, -2.9, 0xffffff);
      bx(K, -0.02, 1.2, -2.92, 0.02, 1.58, -2.88, 0xd8d8d8);
    },
    thunder(K, L, c) {
      const dark = 0x16171a;
      hull(K, [
        { z: -5.75, b: 1.32, d: 0.62, c: 1.2, cy: 0.06, k: -0.34 },
        { z: -3.0, b: 1.4, d: 0.62, c: 1.28, cy: 0.02, k: -0.46 },
        { z: 1.0, b: 1.32, d: 0.68, c: 1.05, cy: 0.06, k: -0.5 },
        { z: 4.0, b: 0.8, d: 0.8, c: 0.5, cy: 0.2, k: -0.3 },
        { z: 5.78, b: 0.04, d: 0.92, c: 0.02, cy: 0.56, k: 0.24 },
      ], { hull: c, stripe: dark, stripeY: 0.34, bottom: dark, deck: c, transom: dark });
      // Racing stripes down the deck, the engine hatch with its vents, the cockpit and its bolsters.
      bx(K, -0.25, 0.7, -5.2, 0.25, 0.72, 5.0, 0xf2f2ee);
      bx(K, -1.1, 0.62, -5.5, 1.1, 1.05, -3.3, shade(c, 0.8)); // the engine hatch
      for (let i = 0; i < 4; i++) bx(K, -0.9, 1.04, -5.2 + i * 0.5, 0.9, 1.08, -5.0 + i * 0.5, dark);
      bx(K, -1.15, 0.38, -3.2, 1.15, 0.64, -0.9, dark); // the cockpit well
      for (const s of [-1, 1]) {
        bx(K, s * 0.25, 0.62, -2.9, s * 0.95, 1.0, -2.0, 0x2a2d33); // the bolsters
        bx(K, s * 0.25, 1.0, -2.9, s * 0.95, 1.4, -2.75, 0x2a2d33);
      }
      bx(K, -1.0, 0.62, -1.4, 1.0, 1.05, -0.9, dark); // the dash
      K.cyl(0.2, 0.2, 0.03, 14, -0.55, 1.1, -1.5, 0x1b1d21, -0.7, 0, 0);
      bx(K, -1.15, 1.05, -1.0, 1.15, 1.35, -0.6, 0x2a3440, -0.6); // a low screen
      for (const s of [-1, 1]) bx(K, s * 1.0, -0.15, -6.05, s * 0.6, 0.15, -5.75, 0x3a3d42); // the drives
      L.box(0.05, 0.05, 0.16, 1.3, 0.9, 3.8, 0x2aff5a);
      L.box(0.05, 0.05, 0.16, -1.3, 0.9, 3.8, 0xff2a2a);
      L.box(0.08, 0.08, 0.08, 0, 1.2, -5.6, 0xffffff);
    },
    patrol(K, L, c, S) {
      const navy = 0x1c2a4a;
      hull(K, [
        { z: -4.8, b: 1.42, d: 0.7, c: 1.3, cy: 0.06, k: -0.4 },
        { z: -2.0, b: 1.5, d: 0.7, c: 1.38, cy: 0.02, k: -0.56 },
        { z: 1.8, b: 1.42, d: 0.78, c: 1.12, cy: 0.06, k: -0.6 },
        { z: 3.8, b: 0.8, d: 0.92, c: 0.52, cy: 0.22, k: -0.34 },
        { z: 4.85, b: 0.04, d: 1.04, c: 0.02, cy: 0.6, k: 0.24 },
      ], { hull: 0xf2f2ee, stripe: navy, stripeY: 0.42, bottom: 0x2a2d33, deck: 0x8a9098, rail: 0.5, inside: 0xd8d8d8, cap: 0x5a5f66 });
      // The VPD band (a yellow chevron on the navy), the wheelhouse, its windows, a fender rail.
      for (const s of [-1, 1]) {
        bx(K, s * 1.51, 0.5, -1.6, s * 1.53, 0.64, 2.2, 0xf2c500);
        bx(K, s * 1.52, 0.1, -4.6, s * 1.6, 0.26, 3.6, 0x16171a); // the fender rail
      }
      bx(K, -1.15, 0.7, -1.8, 1.15, 2.5, 1.3, 0xf2f2ee); // the wheelhouse
      bx(K, -1.17, 1.55, -1.5, 1.17, 2.2, 1.0, 0x1d2832); // its windows
      bx(K, -1.1, 1.5, 1.25, 1.1, 2.3, 1.35, 0x1d2832, -0.3); // the windscreen
      bx(K, -1.25, 2.5, -2.0, 1.25, 2.6, 1.5, navy); // the roof
      bx(K, -0.05, 2.6, -1.4, 0.05, 3.4, -1.3, 0xd8d8d8); // the mast
      bx(K, -0.5, 3.2, -1.4, 0.5, 3.25, -1.3, 0x2a2d33);
      bx(K, -0.85, 0.7, -4.3, 0.85, 1.1, -3.2, 0x8a9098); // the engine box
      bx(K, -0.25, 1.1, 2.4, 0.25, 1.5, 3.0, 0x2a2d33); // a searchlight on the foredeck
      L.box(0.05, 0.05, 0.16, 1.42, 1.0, 3.6, 0x2aff5a);
      L.box(0.05, 0.05, 0.16, -1.42, 1.0, 3.6, 0xff2a2a);
      L.box(0.12, 0.1, 0.12, 0, 3.45, -1.35, 0xffffff);
      L.box(0.2, 0.15, 0.08, 0, 1.3, 3.02, 0xfff4d8);
      // The light bar on the roof (its own mesh, flashing: setSiren).
      S.box(0.62, 0.14, 0.3, 0.42, 2.7, 0.6, 0xffffff);
      S.box(0.62, 0.14, 0.3, -0.42, 2.7, 0.6, 0xffffff);
    },
    marshhog(K, L, c, S, P) {
      const alu = 0xb8bec6;
      hull(K, [
        { z: -2.3, b: 1.08, d: 0.35, c: 1.02, cy: 0.0, k: -0.1 },
        { z: 1.4, b: 1.1, d: 0.35, c: 1.04, cy: 0.0, k: -0.1 },
        { z: 2.1, b: 1.0, d: 0.5, c: 0.95, cy: 0.18, k: 0.12 },
        { z: 2.32, b: 0.9, d: 0.58, c: 0.88, cy: 0.38, k: 0.34 },
      ], { hull: c, bottom: alu, deck: 0x6a6f76, rail: 0.18, inside: alu, cap: alu });
      // The driver's seat high up on its frame, a passenger bench, the engine, the cage and the rudders.
      for (const x of [-0.45, 0.45]) for (const z of [-0.75, -0.05]) K.strut([x, 0.35, z], [x * 0.8, 1.45, z * 0.9], 0.04, alu);
      bx(K, -0.5, 1.42, -0.8, 0.5, 1.58, -0.05, 0x2a2d33); // the seat
      bx(K, -0.5, 1.55, -0.85, 0.5, 2.05, -0.72, 0x2a2d33); // its back
      bx(K, -0.75, 0.35, 0.6, 0.75, 0.75, 1.15, 0x2a2d33); // the bench
      bx(K, -0.35, 0.35, -1.65, 0.35, 1.45, -1.05, 0x3a3d42); // the engine
      bx(K, -0.28, 1.45, -1.55, 0.28, 1.75, -1.15, 0x5a5f66);
      K.cyl(0.12, 0.12, 0.35, 12, 0, 1.5, -1.8, 0x2a2d33, 0, 0, 0); // the hub
      // The cage: a ring of struts behind the prop.
      const R = 1.28, cz = -2.05, cy = 1.55;
      let prev = null;
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * PI * 2;
        const p = [Math.cos(a) * R, cy + Math.sin(a) * R, cz];
        if (prev) K.strut(prev, p, 0.025, alu);
        prev = p;
        if (i % 4 === 0) K.strut(p, [0, cy, cz + 0.05], 0.018, alu);
      }
      for (const x of [-0.9, 0.9]) K.strut([x, 0.35, -1.6], [x * 1.0, cy - 0.9, cz], 0.035, alu);
      for (const x of [-0.45, 0.45]) bx(K, x - 0.02, 0.7, -2.55, x + 0.02, 2.4, -2.25, c); // the rudders
      // The propeller (its own mesh, spinning).
      for (const s of [0, 1]) P.box(0.16, 2.3, 0.05, 0, 0, 0, 0x2a2017, 0, 0, s * HALF);
      L.box(0.1, 0.1, 0.1, 0, 2.9, -2.05, 0xffffff);
      K.strut([0, 1.55, -2.05], [0, 2.85, -2.05], 0.02, alu);
    },
    rowboat(K, L, c, S, P) {
      const wood = 0xb8946a;
      hull(K, [
        { z: -1.75, b: 0.6, d: 0.3, c: 0.5, cy: 0.0, k: -0.18 },
        { z: -0.6, b: 0.72, d: 0.26, c: 0.58, cy: -0.04, k: -0.24 },
        { z: 0.7, b: 0.66, d: 0.3, c: 0.48, cy: -0.02, k: -0.24 },
        { z: 1.5, b: 0.3, d: 0.4, c: 0.18, cy: 0.1, k: -0.12 },
        { z: 1.82, b: 0.03, d: 0.48, c: 0.02, cy: 0.3, k: 0.12 },
      ], { hull: c, bottom: shade(c, 0.7), deck: wood, rail: 0.12, inside: wood, cap: 0x8a6a48 });
      bx(K, -0.62, 0.3, -0.2, 0.62, 0.38, 0.12, 0x8a6a48); // the thwart he sits on
      bx(K, -0.55, 0.3, -1.5, 0.55, 0.36, -1.2, 0x8a6a48); // the stern seat
      for (const s of [-1, 1]) bx(K, s * 0.68, 0.36, 0.25, s * 0.74, 0.46, 0.33, 0x5a5f66); // the rowlocks
      // The oars (their own mesh: each from the rowlock out over the water, swinging with the stroke).
      P.box(0.05, 0.05, 2.3, 0, 0, 0, 0xc8a878, 0, 0, 0);
      P.box(0.16, 0.025, 0.55, 0, 0, 0.9, 0xc8a878, 0, 0, 0); // the blade
    },
    kayak(K, L, c, S, P) {
      hull(K, [
        { z: -1.7, b: 0.03, d: 0.22, c: 0.02, cy: 0.04, k: 0.02 },
        { z: -1.1, b: 0.3, d: 0.22, c: 0.26, cy: -0.02, k: -0.1 },
        { z: 0.0, b: 0.36, d: 0.24, c: 0.3, cy: -0.04, k: -0.14 },
        { z: 1.1, b: 0.28, d: 0.24, c: 0.22, cy: -0.02, k: -0.1 },
        { z: 1.72, b: 0.03, d: 0.26, c: 0.02, cy: 0.06, k: 0.04 },
      ], { hull: c, bottom: shade(c, 0.75), deck: c });
      bx(K, -0.25, 0.22, -0.45, 0.25, 0.27, 0.45, 0x1b1d22); // the cockpit rim
      bx(K, -0.2, 0.2, -0.4, 0.2, 0.25, 0.4, 0x0e0f12);
      // The paddle (its own mesh, side to side).
      P.box(0.04, 0.04, 2.2, 0, 0, 0, 0x2a2d33, 0, 0, 0);
      P.box(0.18, 0.02, 0.4, 0, 0, 1.0, 0xf2c500, 0, 0, 0);
      P.box(0.18, 0.02, 0.4, 0, 0, -1.0, 0xf2c500, 0, 0, 0);
    },
  };

  function geometryFor(type, color) {
    const key = type + '|' + color;
    let g = GEO.get(key);
    if (g) return g;
    const Kit = VH.AircraftKit;
    const K = new Kit(), L = new Kit(), S = new Kit(), P = new Kit();
    BUILD[type](K, L, color, S, P);
    g = { body: K.geometry(), lights: L.pos.length ? L.geometry() : null, siren: S.pos.length ? S.geometry() : null, part: P.pos.length ? P.geometry() : null };
    GEO.set(key, g);
    return g;
  }

  // ----------------------------------------------------------------- model
  class BoatModel {
    constructor(type, opts, seed) {
      const T = TYPES[type];
      const pal = T.spec.palette;
      this.type = type;
      this.color = opts.color !== undefined && opts.color !== null ? opts.color : pal[Math.floor(VH.math.hash2(seed || 1, 47) * pal.length) % pal.length];
      const g = geometryFor(type, this.color);
      const M = mats();
      this.root = new THREE.Group();
      this.root.name = 'boat-' + type;
      this.body = new THREE.Group();
      this.root.add(this.body);
      this.paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.08 });
      this.meshes = [];
      const hullMesh = new THREE.Mesh(g.body, this.paint);
      hullMesh.castShadow = true;
      hullMesh.receiveShadow = true;
      this.body.add(hullMesh);
      this.meshes.push(hullMesh);
      this.lights = null;
      if (g.lights) {
        this.lights = new THREE.Mesh(g.lights, M.lampOff);
        this.body.add(this.lights);
      }
      this.siren = null;
      if (g.siren) {
        this.siren = new THREE.Mesh(g.siren, M.sirenOff);
        this.body.add(this.siren);
      }
      // The moving part: the airboat's propeller, the oars, the paddle.
      this.part = null;
      this.part2 = null;
      if (g.part) {
        if (type === 'marshhog') {
          this.part = new THREE.Mesh(g.part, M.part);
          this.part.position.set(0, 1.55, -1.95);
          this.body.add(this.part);
        } else if (type === 'rowboat') {
          for (const s of [1, -1]) {
            const pivot = new THREE.Group();
            pivot.position.set(s * 0.71, 0.48, 0.29);
            const oar = new THREE.Mesh(g.part, M.part);
            oar.position.set(s * 0.95, 0, 0); // (the loom inboard, the blade out over the water)
            oar.rotation.y = s * HALF;
            pivot.add(oar);
            this.body.add(pivot);
            if (s > 0) this.part = pivot;
            else this.part2 = pivot;
          }
        } else if (type === 'kayak') {
          this.part = new THREE.Group();
          const paddle = new THREE.Mesh(g.part, M.part);
          paddle.rotation.y = HALF;
          this.part.add(paddle);
          this.part.position.set(0, 0.72, 0.32);
          this.part.visible = false; // (only in his hands)
          this.body.add(this.part);
        }
      }
      // Where Jay sits (poseRider): his feet's origin, so his hips land on the seat.
      this.seatAnchor = new THREE.Object3D();
      this.seatAnchor.position.set(T.seat.x || 0, T.pose === 'stand' ? T.seat.y : T.seat.y - 0.95, T.seat.z);
      if (T.pose === 'row') this.seatAnchor.rotation.y = PI; // (a rower faces the stern)
      this.body.add(this.seatAnchor);
      this.wheels = [];
      this.anchors = { driverSeat: { x: this.seatAnchor.position.x || 0.35, y: T.seat.y, z: T.seat.z } };
      // Where someone riding along sits (online: Boat.posePassenger): across from an off-centre helm, else behind it.
      if (T.spec.seats > 1 && T.pose !== 'cabin') {
        this.passAnchor = new THREE.Object3D();
        const sa = this.seatAnchor.position;
        if (T.seat.x) this.passAnchor.position.set(-sa.x, sa.y, sa.z);
        else this.passAnchor.position.set(0, sa.y, sa.z - (T.pose === 'row' ? 1.05 : 0.8));
        this.body.add(this.passAnchor);
      }
      this._lit = null;
      this._siren = null;
      this.setHeadlights(false);
    }

    setHeadlights(on) {
      if (on === this._lit || !this.lights) return;
      this._lit = on;
      const M = mats();
      this.lights.material = on ? M.lamp : M.lampOff;
    }

    setBrake() {}
    setReverse() {}

    setSiren(t) {
      if (!this.siren) return null;
      const M = mats();
      const k = t === null || t === undefined ? -1 : Math.floor(t * 6) % 2;
      if (k === this._siren) return null;
      this._siren = k;
      this.siren.material = k < 0 ? M.sirenOff : k ? M.sirenA : M.sirenB;
      return null;
    }

    setDamage(k) {
      this.paint.color.setScalar(1 - clamp(k, 0, 1) * 0.6);
    }

    setVisible(v) {
      this.root.visible = v;
    }

    setShadows(cast) {
      for (const m of this.meshes) m.castShadow = !!cast;
    }

    dispose() {
      if (this.root.parent) this.root.parent.remove(this.root);
      this.paint.dispose();
    }
  }

  // ------------------------------------------------------------ wakes and spray
  /**
   * Every boat's wake: one ribbon mesh of SEG quads in a ring. A quad joins a boat's last two wake points;
   * the vertex shader widens it with age (the V spreading out behind) and fades it, and folds a dead one to
   * nothing (no fill). The CPU keeps the points for the wave hop (crossing a wake throws a fast boat up).
   */
  const SEG = 640;
  const LIFE = 7;
  const WAKE_VERT = /* glsl */ `
    attribute float aSide;
    attribute vec2 aDir;
    attribute vec4 aW; // birth time, half width at birth, spread (m/s), strength
    uniform float uTime;
    varying float vAlpha;
    varying float vU;
    varying vec2 vXZ;
    void main() {
      float age = uTime - aW.x;
      float w = aW.y + aW.z * age;
      vec3 p = position + vec3(aDir.x, 0.0, aDir.y) * aSide * w;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vAlpha = age > ${LIFE.toFixed(1)} || age < 0.0 ? 0.0 : aW.w * (1.0 - age / ${LIFE.toFixed(1)}) * min(1.0, age * 6.0 + 0.25);
      vAlpha *= 1.0 - smoothstep(260.0, 480.0, length(mv.xyz));
      vU = aSide;
      vXZ = p.xz;
      gl_Position = vAlpha > 0.001 ? projectionMatrix * mv : vec4(0.0, 0.0, -2.0, 1.0);
    }
  `;
  const WAKE_FRAG = /* glsl */ `
    uniform float uTime;
    varying float vAlpha;
    varying float vU;
    varying vec2 vXZ;
    void main() {
      float u = abs(vU);
      float edge = smoothstep(0.55, 0.92, u) * (1.0 - smoothstep(0.92, 1.0, u));
      float core = 1.0 - smoothstep(0.0, 0.7, u);
      float n = 0.65 + 0.35 * sin(vXZ.x * 3.1 + sin(vXZ.y * 2.3) * 2.0) * sin(vXZ.y * 2.7 - uTime * 0.7);
      float a = vAlpha * (0.55 * edge + 0.35 * core * n);
      gl_FragColor = vec4(vec3(0.9, 0.95, 1.0), a);
    }
  `;

  class BoatFX {
    constructor(game) {
      this.game = game;
      this.t = 0;
      const n = SEG * 4;
      const geo = new THREE.BufferGeometry();
      this.pos = new Float32Array(n * 3);
      this.side = new Float32Array(n);
      this.dir = new Float32Array(n * 2);
      this.w = new Float32Array(n * 4);
      for (let i = 0; i < SEG; i++) {
        this.side[i * 4] = this.side[i * 4 + 2] = -1;
        this.side[i * 4 + 1] = this.side[i * 4 + 3] = 1;
        for (let k = 0; k < 4; k++) this.w[(i * 4 + k) * 4] = -1e6;
      }
      const idx = new Uint16Array(SEG * 6);
      for (let i = 0; i < SEG; i++) {
        const v = i * 4;
        idx.set([v, v + 2, v + 1, v + 1, v + 2, v + 3], i * 6);
      }
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
      this.aSide = new THREE.BufferAttribute(this.side, 1);
      this.aDir = new THREE.BufferAttribute(this.dir, 2).setUsage(THREE.DynamicDrawUsage);
      this.aW = new THREE.BufferAttribute(this.w, 4).setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('position', this.aPos);
      geo.setAttribute('aSide', this.aSide);
      geo.setAttribute('aDir', this.aDir);
      geo.setAttribute('aW', this.aW);
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
      this.mat = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: WAKE_VERT,
        fragmentShader: WAKE_FRAG,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      });
      this.mesh = new THREE.Mesh(geo, this.mat);
      this.mesh.name = 'boat wakes';
      this.mesh.frustumCulled = false;
      this.mesh.renderOrder = 2;
      game.scene.add(this.mesh); // (in the scene from the start: its shader compiles with the rest while loading)
      this.head = 0;
      this.live = 0; // segments written in the last LIFE seconds (none: nothing to draw)
      this.lastT = -99;
      this.trail = new Map(); // boat id → its last point { x, y, z, px, pz, t, w }
      // The points, for the wave hop: [x, z, t, w0, spread, strength, owner] per segment.
      this.pts = new Float32Array(SEG * 7);
      this._dirty0 = -1;
      this._dirty1 = -1;
    }

    /** A wake point behind a boat: (x, z) at the stern, its heading's direction, the width, how fast it spreads, how white. */
    add(id, x, y, z, fx, fz, w0, spread, strength) {
      const t = this.t;
      let last = this.trail.get(id);
      if (!last) {
        last = { x, z, px: fz, pz: -fx, t: -99, w: w0 };
        this.trail.set(id, last);
      }
      const join = t - last.t <= 0.6 && Math.hypot(x - last.x, z - last.z) <= 12;
      const i = this.head;
      if (join) {
        this.head = (this.head + 1) % SEG;
        this._set(i * 4, last.x, y, last.z, last.px, last.pz, last.t, last.w, spread, strength);
        this._set(i * 4 + 1, last.x, y, last.z, last.px, last.pz, last.t, last.w, spread, strength);
        this._set(i * 4 + 2, x, y, z, fz, -fx, t, w0, spread, strength); // (square to the heading)
        this._set(i * 4 + 3, x, y, z, fz, -fx, t, w0, spread, strength);
      }
      last.x = x;
      last.z = z;
      last.px = fz;
      last.pz = -fx;
      last.t = t;
      last.w = w0;
      if (!join) return;
      const P = this.pts;
      P[i * 7] = x;
      P[i * 7 + 1] = z;
      P[i * 7 + 2] = t;
      P[i * 7 + 3] = w0;
      P[i * 7 + 4] = spread;
      P[i * 7 + 5] = strength;
      P[i * 7 + 6] = id;
      if (this._dirty0 < 0) this._dirty0 = this._dirty1 = i;
      else this._dirty1 = i;
      this.lastT = t;
    }

    /** One vertex of a quad (buffers only: nothing allocated). */
    _set(v, x, y, z, px, pz, t, w0, spread, strength) {
      this.pos[v * 3] = x;
      this.pos[v * 3 + 1] = y + 0.04;
      this.pos[v * 3 + 2] = z;
      this.dir[v * 2] = px;
      this.dir[v * 2 + 1] = pz;
      this.w[v * 4] = t;
      this.w[v * 4 + 1] = w0;
      this.w[v * 4 + 2] = spread;
      this.w[v * 4 + 3] = strength;
    }

    update(dt) {
      this.t += dt;
      this.mat.uniforms.uTime.value = this.t;
      // Nothing written for LIFE seconds: every quad is dead, nothing to draw.
      this.mesh.visible = this.t - this.lastT < LIFE + 0.5;
      if (this._dirty0 < 0) return;
      // Upload only what changed (two ranges when the ring wrapped round).
      const a = this._dirty0;
      const b = this._dirty1;
      this._range(this.aPos, 3, a, b);
      this._range(this.aDir, 2, a, b);
      this._range(this.aW, 4, a, b);
      this._dirty0 = this._dirty1 = -1;
    }

    _range(attr, size, a, b) {
      attr.clearUpdateRanges();
      if (b >= a) attr.addUpdateRange(a * 4 * size, (b - a + 1) * 4 * size);
      else {
        attr.addUpdateRange(a * 4 * size, (SEG - a) * 4 * size);
        attr.addUpdateRange(0, (b + 1) * 4 * size);
      }
      attr.needsUpdate = true;
    }

    /** The strongest wake ridge under (x, z) now (0 if none): the wave hop. Not the boat's own fresh wake. */
    ridgeAt(x, z, id) {
      const P = this.pts;
      const t = this.t;
      let best = 0;
      for (let i = 0; i < SEG; i++) {
        const o = i * 7;
        const age = t - P[o + 2];
        if (age < 0.5 || age > LIFE * 0.7) continue;
        if (P[o + 6] === id && age < 2.5) continue;
        const dx = x - P[o];
        const dz = z - P[o + 1];
        const r = P[o + 3] + P[o + 4] * age;
        if (Math.abs(dx) > r + 1 || Math.abs(dz) > r + 1) continue;
        const d = Math.hypot(dx, dz);
        if (Math.abs(d - r) < 0.7) best = Math.max(best, P[o + 5] * (1 - age / LIFE));
      }
      return best;
    }

    /** Spray (the shared soft particles). */
    spray(x, y, z, vx, vy, vz, size, n, a) {
      const fx = this.game.fx;
      if (!fx || !fx.soft) return;
      for (let i = 0; i < n; i++) {
        fx.soft.emit({
          x: x + (Math.random() - 0.5) * 0.3, y, z: z + (Math.random() - 0.5) * 0.3,
          vx: vx + (Math.random() - 0.5) * 1.6, vy: vy * (0.7 + Math.random() * 0.6), vz: vz + (Math.random() - 0.5) * 1.6,
          life: 0.5 + Math.random() * 0.45, size: size * 0.4, size1: size, r: 0.9, g: 0.95, b: 1.0, a: a || 0.4, drag: 0.8, grav: 9.8,
        });
      }
    }

    clear() {
      for (let i = 0; i < SEG * 4; i++) this.w[i * 4] = -1e6;
      this.aW.clearUpdateRanges();
      this.aW.needsUpdate = true;
      this.trail.clear();
      this.pts.fill(0);
      for (let i = 0; i < SEG; i++) this.pts[i * 7 + 2] = -1e6;
      this.lastT = -99;
    }
  }
  let FX = null;
  function fx(game) {
    if (!FX && game && game.scene) FX = new BoatFX(game);
    return FX;
  }

  // ------------------------------------------------------------ the water's sound
  /** The hull through the water: a hiss that rises with speed, a slap off each wave (a Voice: audio-drive.js). */
  const kit = () => VH.AudioEngine && VH.AudioEngine.voiceKit;
  let WashVoice = null;
  function washClass() {
    if (WashVoice || !kit()) return WashVoice;
    const { Voice, num } = kit();
    WashVoice = class extends Voice {
      _build(ctx, n, e) {
        const s = this._loop(ctx, e.white);
        n.bp = this._filter(ctx, 'bandpass', 500, 0.6);
        n.lp = this._filter(ctx, 'lowpass', 2400, 0.5);
        const b = this._loop(ctx, e.brown);
        n.low = this._gain(ctx, 0.5);
        s.connect(n.bp);
        n.bp.connect(n.lp);
        n.lp.connect(n.out);
        b.connect(n.low);
        n.low.connect(n.out);
      }
      _apply(p, t, gain) {
        const sp = clamp(num(p.speed, 0), 0, 40);
        this._to(this.n.bp.frequency, 'f', 380 + sp * 38, t, 0.1, true);
        this._to(this.n.low.gain, 'l', 0.35 + clamp(num(p.slap, 0), 0, 1) * 1.2, t, 0.04);
        this._mix(p, t, gain * (0.05 + smoothstep(0, 22, sp) * 0.3));
      }
    };
    return WashVoice;
  }

  // ------------------------------------------------------------------ the boat
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler(0, 0, 0, 'YXZ');
  const _s = new THREE.Vector3();
  const _w = { x: 0, z: 0 };

  class Boat extends VH.Vehicle {
    constructor(system, typeId, opts) {
      super(system, typeId, opts);
      const T = TYPES[typeId];
      this.def = T;
      this.P = T.phys;
      this.topSpeed = T.phys.top;
      this.isPolice = typeId === 'patrol';
      this.deckY = T.deck;
      this.camNear = T.cam;
      this.voiceRange = typeId === 'thunder' || typeId === 'marshhog' ? 140 : 90;
      this.voiceRef = typeId === 'thunder' ? 14 : 10;
      // Getting off: up onto a jetty or a quay alongside (a step up from the deck: vehicles.exitVehicle), else into the water.
      this.exitRise = 2.3;
      // (Alongside a jetty: off the side; moored stern-to: off the stern; then a little further, past a kerb or a rail.)
      const ex = this.hx + 0.95;
      const ez = this.hz + 1.35;
      this.exitTries = [[ex, 0.1], [-ex, 0.1], [0, -ez], [0, ez], [ex, this.hz * 0.45], [-ex, this.hz * 0.45], [ex, -this.hz * 0.45], [-ex, -this.hz * 0.45], [ex + 0.8, 0.1], [-ex - 0.8, 0.1], [0, -ez - 0.8]];
      this.wy = VH.Water ? VH.Water.BAY_Y : -1.1;
      this.waterY = this.wy; // (camera.js keeps the view over it)
      this.onWater = true;
      this.aground = 0;
      this.planeK = 0;
      this.throttle = 0;
      this.slap = 0;
      this.stroke = 0; //     the oars' / paddle's phase
      this.trim = 0;
      this._pv = 0; //        pitch and roll springs (visual)
      this._rv = 0;
      this._wakeT = 0;
      this._sprayT = 0;
      this._hopT = 0;
      this._bobT = Math.random() * 10;
      this._scrapeT = 0;
      this.sinkT = 0;
      this.renderQ = new THREE.Quaternion(); // (skydive.js and friends read this for a door; harmless here)
    }

    _buildModel(typeId, opts) {
      return new BoatModel(typeId, opts, opts.seed || this.id * 7919);
    }

    /** On the water at (x, z): its surface (the swell's average there), else the ground. */
    place(x, z, heading, y) {
      const W = VH.Water;
      const wy = W ? W.surface(x, z) : null;
      const g = y !== undefined ? y : wy !== null ? wy : this.sys.physics.groundHeight(x, z, 50);
      super.place(x, z, heading, g);
      this.wy = this.waterY = wy !== null ? wy : g;
    }

    get speed() {
      return Math.hypot(this.vel.x, this.vel.z);
    }

    // -------------------------------------------------------------- controls
    playerControls(inp, dt, game) {
      const pad = inp.pad && inp.pad.connected ? inp.pad : null;
      let accel = (inp.down('moveForward') ? 1 : 0) - (inp.down('moveBack') ? 1 : 0);
      let steer = (inp.down('moveLeft') ? 1 : 0) - (inp.down('moveRight') ? 1 : 0);
      if (pad && (pad.rt > 0.05 || pad.lt > 0.05)) accel = pad.rt - pad.lt;
      if (pad && Math.abs(pad.move.x) > 0.02) steer = -pad.move.x;
      if (game.frozenControls) accel = steer = 0;
      else if (game.mpHold) {
        accel = this.vF > 0.5 ? -1 : 0;
        steer = 0;
      }
      this.input.accel = accel;
      this.input.steer = steer;
      this.input.handbrake = inp.down('jump') ? 1 : 0;
      this.input.boost = 0;
      this.horn = inp.down('horn') && !this.P.human;
      if (inp.consume('lights')) {
        this.lightsOn = !this.lightsOn;
        if (this.isPolice) this.siren = !this.siren;
        game.hud.showToast(this.isPolice ? (this.siren ? 'Siren on' : 'Siren off') : this.lightsOn ? 'Navigation lights on' : 'Navigation lights auto');
      }
    }

    // ------------------------------------------------------------------ physics
    fixedUpdate(dt) {
      this.prevPos.copy(this.pos);
      this.prevYaw = this.yaw;
      const W = VH.Water;
      const t = this.sys.game ? this.sys.game.time : this.sys.time;
      if (this.sleeping) {
        // Moored: it rides the swell where it is (only near the camera; far off it simply waits).
        this._bob(t);
        return;
      }
      const P = this.P;
      const inp = this.input;
      if (this.wrecked || !this.driver) {
        inp.accel = 0;
        inp.steer = 0;
        inp.handbrake = 0;
      }
      const s = Math.sin(this.yaw);
      const c = Math.cos(this.yaw);
      // The water (or none: up a beach, on a slipway) and the hull's four points on it.
      const wy = W ? W.surface(this.pos.x, this.pos.z) : null;
      const lake = wy !== null && W.lakes.length ? W.lakeAt(this.pos.x, this.pos.z) : null;
      this.onWater = wy !== null;
      if (wy !== null) this.wy = this.waterY = wy;
      const hz = this.hz * 0.78;
      const hx = this.hx * 0.85;
      const bowX = this.pos.x + s * hz, bowZ = this.pos.z + c * hz;
      const sternX = this.pos.x - s * hz, sternZ = this.pos.z - c * hz;
      const lx = this.pos.x + c * hx, lz = this.pos.z - s * hx;
      const rx = this.pos.x - c * hx, rz = this.pos.z + s * hx;
      const base = this.wy;
      const hBow = base + W.swell(bowX, bowZ, t, lake);
      const hStern = base + W.swell(sternX, sternZ, t, lake);
      const hL = base + W.swell(lx, lz, t, lake);
      const hR = base + W.swell(rx, rz, t, lake);
      const hMid = (hBow + hStern + hL + hR) * 0.25;

      // Along and across: thrust, drag, the hull's grip on the water.
      this.vF = this.vel.x * s + this.vel.z * c;
      this.vL = this.vel.x * c - this.vel.z * s;
      const top = P.top;
      const k1 = (P.thrust * 0.25) / top;
      const k2 = (P.thrust * 0.75) / (top * top);
      const airborne = this.airTime > 0.05;
      const wet = this.onWater && !airborne ? 1 : 0;
      // The drive is at the stern: with that in the water it still pushes (run up a beach or a slipway bow first,
      // astern backs it off even with the middle of the hull on the sand).
      const propWet = !airborne && (wet || (W && W.surface(sternX, sternZ) !== null)) ? 1 : 0;
      let thrust = 0;
      const acc = inp.accel;
      // Rowed or paddled: the boat surges with each stroke.
      if (P.human) {
        const rate = Math.abs(acc) > 0.05 || Math.abs(inp.steer) > 0.05 ? 1.15 : 0;
        this.stroke += dt * rate * PI * 2 * 0.55;
        const pulse = 0.55 + 0.9 * Math.max(0, Math.sin(this.stroke));
        thrust = acc * P.thrust * pulse;
      } else if (acc > 0) thrust = acc * P.thrust;
      else if (acc < 0) thrust = this.vF > 0.6 ? acc * P.thrust * 0.9 : acc * P.thrust * 0.45 * (1 - smoothstep(top * 0.18, top * 0.28, -this.vF));
      thrust *= propWet * (1 - this.aground * (acc < 0 ? 0.1 : 0.75)); // (aground, astern still shoves it off)
      const drag = k1 * this.vF + k2 * this.vF * Math.abs(this.vF) * (acc < 0 && this.vF > 0 ? 1.6 : 1);
      this.vF += (thrust - drag * (wet ? 1 : 0.05)) * dt;
      // Nobody at the helm (he went over the side): with no power it drops off the plane and settles, stopping within
      // a few lengths instead of coasting off across the bay, near enough to swim back to.
      if (!this.driver && wet) this.vF *= Math.exp(-1.2 * dt);
      // Sideways: the hull bites (less in a power slide, less still on an airboat), and some of the slide carries on forward.
      const grip = P.grip * (inp.handbrake ? 0.32 : 1) * (wet ? 1 : 0.05);
      const keep = Math.exp(-grip * dt);
      const lost = this.vL * (1 - keep);
      this.vL *= keep;
      this.vF += Math.sign(this.vF) * Math.abs(lost) * 0.15;
      this.drifting = clamp(Math.abs(this.vL) / 6, 0, 1);

      // Turning: rudder (or jet) authority grows with speed; a jet steers with the throttle at a crawl; a paddler turns on the spot.
      const sp = Math.abs(this.vF);
      let auth = Math.pow(clamp(sp / 3.5, 0, 1), 0.7) * (1 - 0.3 * smoothstep(top * 0.6, top, sp));
      let dirSign = this.vF < -0.3 && !P.human ? -1 : 1;
      if (P.jet) auth = Math.max(auth, 0.45 * Math.abs(acc));
      else if (P.human) auth = Math.max(auth, 0.75);
      else if (0.4 * Math.abs(acc) > auth) {
        // An outboard or a sterndrive turns its whole drive: with the throttle open it swings the stern round from
        // rest (out of a berth, off a pontoon it was pushed against), ahead or astern.
        auth = 0.4 * Math.abs(acc);
        dirSign = acc < 0 ? -1 : 1;
      }
      const want = inp.steer * P.turn * auth * dirSign * (inp.handbrake ? 1.35 : 1) * (wet ? 1 : 0.15);
      const turnRate = 3.2 * Math.pow(1500 / this.mass, 0.2);
      this.omega += clamp(want - this.omega, -turnRate * dt, turnRate * dt);
      if (!wet) this.omega *= Math.exp(-1.5 * dt);
      this.yaw = wrapAngle(this.yaw + this.omega * dt);
      this.steer = damp(this.steer, inp.steer * 0.5, 8, dt);
      const s2 = Math.sin(this.yaw);
      const c2 = Math.cos(this.yaw);
      this.vel.x = s2 * this.vF + c2 * this.vL;
      this.vel.z = c2 * this.vF - s2 * this.vL;
      // Out past the edge of the map, the sea pushes it back (water.js).
      const cur = W.current(this.pos.x, this.pos.z, this._cur || (this._cur = { x: 0, z: 0 }));
      if (cur.x || cur.z) {
        this.vel.x += cur.x * dt * 2;
        this.vel.z += cur.z * dt * 2;
      }
      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.z * dt;

      // On the plane: the bow climbs, then settles once it is up and running; it rides higher.
      this.planeK = P.plane > 0 ? smoothstep(P.plane * 0.55, P.plane * 1.25, sp) : 0;
      const hump = P.plane > 0 ? smoothstep(P.plane * 0.35, P.plane, sp) * (1 - 0.55 * smoothstep(P.plane, P.plane * 1.9, sp)) : 0;
      const liftY = P.lift * this.planeK;

      // Floating: a spring up to the water line (with gravity), so it can leave the water and land again. A wreck,
      // once it has burnt a while, loses its buoyancy and goes down to the bottom (the spring's line sinks with it).
      const sunk = this.wrecked ? Math.max(0, this.sinkT - 6) * 0.35 : 0;
      const target = (wy !== null ? hMid - sunk : this.pos.y) + liftY;
      const kb = 34;
      const e = target - this.pos.y;
      const inWater = wy !== null && e > -G / kb;
      if (inWater) {
        const wasAir = this.airTime > 0.25;
        const impact = -this.vel.y;
        this.vel.y += (kb * e - (this.vel.y * 7.5)) * dt;
        if (wasAir) this._land(impact);
        this.airTime = 0;
        this.grounded = true;
      } else {
        this.vel.y -= G * dt;
        this.vel.y *= Math.exp(-0.05 * dt);
        this.grounded = false;
      }
      // Crossing a wake at speed throws it up (the wave hop).
      this._hopT -= dt;
      if (this.driver === 'player' && inWater && sp > 9 && this._hopT <= 0 && FX) {
        const r = FX.ridgeAt(bowX, bowZ, this.id);
        if (r > 0.15) {
          this._hopT = 0.45;
          this.vel.y += Math.min(5.5, 1.2 + r * sp * 0.25); // (the faster and the bigger the wake, the higher)
          this.slap = 1;
        }
      }
      this.pos.y += this.vel.y * dt;

      // The bottom: aground where it comes up under the hull (a beach, a slipway, the island's hump).
      this._groundCheck(wy, dt);

      // Attitude: the swell under the hull, the bow lifting onto the plane, banking into the turn.
      const L2 = hz * 2;
      let pitchT = Math.atan2(hStern - hBow, L2) - P.rise * hump - 0.025 * Math.max(0, acc) * (1 - this.planeK);
      let rollT = Math.atan2(hR - hL, hx * 2) * -1 - P.bank * clamp(this.omega / Math.max(0.4, P.turn), -1, 1) * smoothstep(1, 6, sp);
      if (!this.grounded) {
        pitchT = this.pitch + 0.25 * dt; // (the nose drops in the air)
        rollT = this.roll * 0.98;
      }
      if (this.aground > 0.5 && this._groundPitch !== undefined) {
        pitchT = this._groundPitch;
        rollT = this._groundRoll;
      }
      const kp = 60;
      const cp = 11;
      this._pv += (kp * (pitchT - this.pitch) - cp * this._pv) * dt;
      this.pitch += this._pv * dt;
      this._rv += (kp * (rollT - this.roll) - cp * this._rv) * dt;
      this.roll += this._rv * dt;
      this.pitch = clamp(this.pitch, -0.6, 0.6);
      this.roll = clamp(this.roll, -0.6, 0.6);

      // Solid things: the city (jetties, the seawall, hulls, piers) and the bay's moving boats.
      this.sys.collideStatic(this);

      // Wrecked: it burns, then goes down (the float line above sinks; the bottom stops it: _groundCheck).
      if (this.wrecked) this.sinkT = Math.min(this.sinkT + dt, 60);

      // Sound and the HUD.
      this.throttle = damp(this.throttle, Math.abs(acc), 4, dt);
      this.rpm = clamp(0.12 + 0.55 * (sp / top) + 0.38 * this.throttle * (airborne ? 1.3 : 1), 0.1, 1.1);
      this.reversing = this.vF < -0.3;
      this.braking = acc < 0 && this.vF > 0.5;
      this.gear = 1;
      this.ax = 0;
      this.aL = 0;
      this.slap = Math.max(0, this.slap - dt * 3);
      this._afterStep(dt);
    }

    /** At its mooring: up and down with the swell, a little pitch and roll. */
    _bob(t) {
      const W = VH.Water;
      if (!W) return;
      const cam = this.sys.game && this.sys.game.renderer ? this.sys.game.renderer.camera.position : null;
      if (cam && Math.abs(cam.x - this.pos.x) + Math.abs(cam.z - this.pos.z) > 220) return;
      const lake = W.lakes.length ? W.lakeAt(this.pos.x, this.pos.z) : null;
      const s = Math.sin(this.yaw);
      const c = Math.cos(this.yaw);
      const hz = this.hz * 0.78;
      const hx = this.hx * 0.85;
      const hBow = W.swell(this.pos.x + s * hz, this.pos.z + c * hz, t, lake);
      const hStern = W.swell(this.pos.x - s * hz, this.pos.z - c * hz, t, lake);
      const hL = W.swell(this.pos.x + c * hx, this.pos.z - s * hx, t, lake);
      const hR = W.swell(this.pos.x - c * hx, this.pos.z + s * hx, t, lake);
      this.pos.y = this.wy + (hBow + hStern + hL + hR) * 0.25;
      this.pitch = Math.atan2(hStern - hBow, hz * 2) * 0.8;
      this.roll = -Math.atan2(hR - hL, hx * 2) * 0.8;
      this.prevPos.y = this.pos.y;
    }

    /** Aground: the bottom (or dry land) under the hull lifts it, and it grinds to a stop. */
    _groundCheck(wy, dt) {
      const W = VH.Water;
      const ph = this.sys.physics;
      const P = this.P;
      const keel = this.pos.y - P.draft;
      let fBow = this._floorAt(this.hz * 0.8, W, ph);
      let fMid = this._floorAt(0, W, ph);
      let fStern = this._floorAt(-this.hz * 0.8, W, ph);
      // A step up out of the water (a quay's face, a dock) is a wall, not a ramp: back to where it was, the speed
      // into it gone, never lifted up onto it. (A beach or a slipway rises gently: that still runs it aground.)
      const STEP = 0.6;
      if (Math.max(fBow, fMid, fStern) > keel + STEP && fMid <= keel + STEP && this.aground < 0.5) {
        const sn = Math.sin(this.yaw);
        const cs = Math.cos(this.yaw);
        const end = fBow > keel + STEP ? 1 : fStern > keel + STEP ? -1 : 0;
        const vF = this.vel.x * sn + this.vel.z * cs;
        this.pos.x = this.prevPos.x;
        this.pos.z = this.prevPos.z;
        if (end && vF * end > 0) {
          // Head (or stern) on: what was going that way stops, with a little bounce.
          this.vel.x -= sn * vF * 1.2;
          this.vel.z -= cs * vF * 1.2;
          this.omega *= 0.5;
        } else {
          this.vel.x *= 0.3;
          this.vel.z *= 0.3;
        }
        if (Math.abs(vF) > 2 && this._scrapeT <= 0) {
          this._scrapeT = 0.3;
          const g = this.sys.game;
          if (g && g.audio && g.audio.scrape && this.driver === 'player') g.audio.scrape(clamp(Math.abs(vF) / 12, 0.2, 0.8), 0);
          if (Math.abs(vF) > 7) this.damage((Math.abs(vF) - 7) * 8, null, 'crash');
        }
        if (Math.max(this._floorAt(this.hz * 0.8, W, ph), this._floorAt(-this.hz * 0.8, W, ph)) > keel + STEP) {
          // (Swung into it, not driven: the turn goes back too.)
          this.yaw = this.prevYaw;
          this.omega = 0;
        }
        fBow = this._floorAt(this.hz * 0.8, W, ph);
        fMid = this._floorAt(0, W, ph);
        fStern = this._floorAt(-this.hz * 0.8, W, ph);
      }
      const fl = Math.max(fBow, fMid, fStern);
      if (fl > keel - 0.02) {
        // Up on the bottom: the hull rests on it, tilted along it, and the water (or the sand) stops it.
        const up = fl - keel;
        this.pos.y += up;
        if (this.vel.y < 0) this.vel.y = 0;
        this.grounded = true;
        this.airTime = 0;
        this.aground = Math.min(1, this.aground + dt * 4);
        this._groundPitch = clamp(Math.atan2(fStern - fBow, this.hz * 1.6), -0.35, 0.35);
        this._groundRoll = 0;
        const f = Math.exp(-(wy === null ? 5 : 2.6) * dt);
        this.vel.x *= f;
        this.vel.z *= f;
        this.omega *= f;
        const v = this.speed;
        if (v > 2 && this._scrapeT <= 0) {
          this._scrapeT = 0.25;
          const g = this.sys.game;
          if (g && g.audio && g.audio.scrape && this.driver === 'player') g.audio.scrape(clamp(v / 12, 0.2, 0.8), 0);
          if (v > 6) this.damage((v - 6) * 6, null, 'crash');
        }
      } else this.aground = Math.max(0, this.aground - dt * 2);
      this._scrapeT -= dt;
    }

    /** The bottom (or the ground, out of the water) under a point on the keel lz along it. */
    _floorAt(lz, W, ph) {
      const x = this.pos.x + lz * Math.sin(this.yaw);
      const z = this.pos.z + lz * Math.cos(this.yaw);
      const wy = W.surface(x, z);
      return wy !== null ? W.floor(x, z, wy) : ph.groundHeight(x, z, this.pos.y + 0.6);
    }

    _land(impact) {
      const g = this.sys.game;
      if (impact < 2.5) return;
      this.slap = 1;
      this._pv += 0.06 * impact;
      if (impact > 13) this.damage((impact - 13) * 22, null, 'landing');
      if (FX) {
        const n = Math.min(14, 4 + Math.round(impact));
        FX.spray(this.pos.x, this.wy + 0.1, this.pos.z, this.vel.x * 0.3, 3 + impact * 0.35, this.vel.z * 0.3, 0.9 + impact * 0.06, n, 0.45);
      }
      if (g && this.driver === 'player') {
        if (g.cameraRig && g.cameraRig.addShake) g.cameraRig.addShake(clamp(impact / 20, 0.1, 0.6));
        VH.events.emit('player:splash', { impact: impact * 1.4 });
      }
      this.sys.onLand(this, impact, this.airTime);
    }

    damage(amount, source, kind) {
      // Bullets go through fibreglass without much harm; a hard hit is what counts.
      const k = kind === 'bullet' ? 0.7 : kind === 'crash' ? 0.8 : 1;
      super.damage(amount * k, source, kind);
    }

    explode() {
      super.explode();
      this.vel.y = 2.5;
      this.noEnter = true;
    }

    // ------------------------------------------------------------------ visuals
    updateVisual(dt, alpha, night) {
      super.updateVisual(dt, alpha, night);
      const m = this.model;
      const T = this.def;
      // Another player's boat (online, a puppet: mp-puppets.js moves it, no physics here): its engine note, propeller
      // and oars go by the throttle and the speed its owner sends.
      const pp = this.puppet;
      if (pp) {
        const on = pp.driven && !this.wrecked;
        const sp = Math.abs(this.vF || 0);
        this.throttle = damp(this.throttle, on ? Math.abs(this.input.accel || 0) : 0, 4, dt);
        this.rpm = on ? clamp(0.12 + 0.55 * (sp / this.P.top) + 0.38 * this.throttle, 0.1, 1.1) : Math.max(0.1, (this.rpm || 0) - dt);
        if (this.P.human && on && (this.throttle > 0.05 || sp > 0.3)) this.stroke += dt * 1.15 * PI * 2 * 0.55;
      }
      const driven = !!this.driver || !!(pp && pp.driven);
      // The airboat's propeller, the oars, the paddle.
      if (m.part) {
        if (this.type === 'marshhog') m.part.rotation.z += dt * (6 + this.rpm * 70) * (driven ? 1 : 0.2);
        else if (this.type === 'rowboat') {
          const ph = this.stroke;
          const k = driven ? 1 : 0;
          const swing = Math.sin(ph) * 0.65 * k;
          const dip = (Math.cos(ph) > 0 ? -0.18 : 0.12) * k - (1 - k) * 0.05;
          m.part.rotation.set(0, swing, dip, 'YXZ');
          if (m.part2) m.part2.rotation.set(0, -swing, -dip, 'YXZ');
        } else if (this.type === 'kayak') {
          m.part.visible = driven;
          if (driven) m.part.rotation.set(0, Math.sin(this.stroke * 0.5) * 0.35, Math.sin(this.stroke * 0.5) * 0.55, 'YXZ');
        }
      }
      if (this.isPolice) m.setSiren(this.siren && !this.wrecked ? this.sirenTime : null);
      void T;
      this._fx(dt);
    }

    /** The wake behind it and the spray off it (only near the camera). */
    _fx(dt) {
      const g = this.sys.game;
      const F = fx(g);
      if (!F || !this.onWater || this.sleeping) return;
      const cam = g.renderer.camera.position;
      if (Math.abs(cam.x - this.renderPos.x) + Math.abs(cam.z - this.renderPos.z) > 420) return;
      const sp = this.speed;
      const T = this.def;
      const s = Math.sin(this.renderYaw);
      const c = Math.cos(this.renderYaw);
      this._wakeT -= dt;
      if (sp > 1.2 && this._wakeT <= 0 && this.grounded) {
        this._wakeT = sp > 10 ? 0.09 : 0.16;
        const k = smoothstep(1, 14, sp);
        F.add(this.id, this.renderPos.x - s * this.hz * 0.95, this.wy, this.renderPos.z - c * this.hz * 0.95, s, c,
          this.hx * (0.75 + 0.2 * k), (0.5 + 0.9 * k) * T.foam, (0.35 + 0.55 * k) * Math.min(1, 0.6 + T.foam * 0.4));
      }
      this._sprayT -= dt;
      if (this._sprayT > 0 || !this.grounded) return;
      this._sprayT = 0.05;
      // Off the bow when pushing water (off the plane), off the chines in a turn, a rooster tail behind a jet.
      const push = smoothstep(2.5, 8, sp) * (1 - this.planeK * 0.7);
      const turn = clamp(Math.abs(this.omega) * sp / 12, 0, 1);
      if (push + turn > 0.15 && Math.random() < (push + turn) * 0.9) {
        const side = this.omega > 0 ? -1 : 1;
        const bx = this.renderPos.x + s * this.hz * 0.55 + c * this.hx * side;
        const bz = this.renderPos.z + c * this.hz * 0.55 - s * this.hx * side;
        F.spray(bx, this.wy + 0.15, bz, c * side * 2.5 + this.vel.x * 0.4, 1.8 + sp * 0.1, -s * side * 2.5 + this.vel.z * 0.4, 0.45 + 0.6 * T.foam * 0.5, 1 + Math.round(turn * 2), 0.35);
      }
      if ((T.phys.jet || this.type === 'thunder') && sp > 6) {
        const bx = this.renderPos.x - s * (this.hz + 0.3);
        const bz = this.renderPos.z - c * (this.hz + 0.3);
        F.spray(bx, this.wy + 0.2, bz, -s * sp * 0.25, 2.5 + sp * 0.12, -c * sp * 0.25, 0.7 * T.foam + 0.3, 1, 0.3);
      }
    }

    _syncModel() {
      const m = this.model;
      const root = m.root;
      root.position.copy(this.renderPos);
      root.rotation.y = this.renderYaw;
      m.body.rotation.x = this.pitch;
      m.body.rotation.z = this.roll;
      m.body.position.y = 0;
    }

    /** Jay at the helm: astride, seated, standing, rowing, paddling; in the police boat's wheelhouse, out of sight. */
    poseRider(p, dt, lookPitch) {
      const T = this.def;
      const root = p.model.root;
      if (T.pose === 'cabin') {
        root.visible = false;
        return;
      }
      const m = this.model;
      m.root.updateMatrixWorld(true);
      m.seatAnchor.matrixWorld.decompose(root.position, root.quaternion, _s);
      root.visible = true;
      const base = POSES[T.pose];
      const P = this._riderPose || (this._riderPose = Object.assign({ w: 1 }, base));
      for (const k in base) P[k] = base[k];
      P.w = 1;
      const st = clamp(this.steer * 1.6, -0.6, 0.6);
      if (T.pose === 'row') {
        // The stroke: reach forward (towards the stern he faces), pull back leaning away, the oars out of the water.
        const ph = this.stroke;
        const r = Math.sin(ph);
        P.lean = 0.25 + 0.35 * r;
        P.shoulderL = P.shoulderR = 1.15 + 0.45 * r;
        P.elbowL = P.elbowR = 0.25 + 0.95 * (1 - (r + 1) / 2);
      } else if (T.pose === 'paddle') {
        const ph = this.stroke * 0.5;
        P.twist = Math.sin(ph) * 0.45;
        P.shoulderL = 1.0 + Math.sin(ph) * 0.35;
        P.shoulderR = 1.0 - Math.sin(ph) * 0.35;
      } else {
        P.twist = -st * 0.35;
        P.headYaw = st * 0.4;
        if (T.pose === 'astride') P.lean = base.lean + (this.grounded ? 0 : 0.15) + this.throttle * 0.08;
        if (T.pose === 'stand') {
          // Knees soaking up the chop.
          P.kneeL = P.kneeR = base.kneeL + Math.abs(this._pv) * 0.4;
        }
        // A drive-by: the gun arm off the wheel, pointing where the camera looks.
        const aim = p.aiming ? 1 : 0;
        const rig = VH.game && VH.game.cameraRig;
        const camYaw = p.aimYaw !== undefined ? p.aimYaw : rig && rig.yaw;
        const rel = aim && camYaw !== undefined ? Math.atan2(Math.sin(camYaw - this.yaw), Math.cos(camYaw - this.yaw)) : 0;
        P.shoulderR = lerp(base.shoulderR, HALF + (P.lean || 0) + (lookPitch || 0) * 0.8, aim);
        P.elbowR = lerp(base.elbowR, 0.05, aim);
        P.splayR = lerp(base.splayR, clamp(-rel, -0.5, 1.5), aim);
        if (aim) P.headYaw = clamp(rel, -1.2, 1.2);
      }
      const anim = this._anim || (this._anim = { speed: 0, grounded: true, vy: 0, crouch: 0, aim: 0, reload: 0, climb: -1, pose: null, sprint: false, backwards: false, land: 0, lookPitch: 0, weaponPose: null });
      anim.pose = P;
      anim.aim = p.aiming ? 1 : 0;
      anim.lookPitch = lookPitch || 0;
      anim.weaponPose = p.weaponPose;
      anim.recoil = p._recoil || 0;
      p.model.animate(dt, anim);
      if (p._recoil > 0) p._recoil = Math.max(0, p._recoil - dt * 9);
    }

    /** Someone riding along (online: another player in the passenger seat, mp-puppets.js): sat there, holding on. */
    posePassenger(p, dt) {
      const T = this.def;
      const root = p.model.root;
      const a = this.model.passAnchor;
      if (!a) {
        root.visible = false;
        return;
      }
      this.model.root.updateMatrixWorld(true);
      a.matrixWorld.decompose(root.position, root.quaternion, _s);
      root.visible = true;
      const P = this._passPose || (this._passPose = Object.assign({ w: 1 }, POSES[T.pose === 'astride' || T.pose === 'stand' ? T.pose : 'seat']));
      const anim = this._passAnim || (this._passAnim = { speed: 0, grounded: true, vy: 0, crouch: 0, aim: 0, reload: 0, climb: -1, pose: P, sprint: false, backwards: false, land: 0, lookPitch: 0, weaponPose: null, recoil: 0 });
      p.model.animate(dt, anim);
    }

    // ------------------------------------------------------------------ the HUD and sound
    hudInfo() {
      const kmh = Math.abs(this.vF) * 3.6;
      return {
        kmh,
        max: this.P.top * 3.6 * 1.15,
        gear: this.vF < -0.3 ? 'R' : this.throttle > 0.05 || kmh > 2 ? 'F' : 'N',
        bar: this.P.human ? 0.5 + 0.5 * Math.sin(this.stroke) : this.throttle,
        barLabel: this.P.human ? (this.type === 'kayak' ? 'PADDLE' : 'ROW') : this.aground > 0.5 ? 'AGROUND' : 'THROTTLE',
      };
    }

    createEngineVoice(audio) {
      const cfg = VOICES[this.def.voice];
      const W = washClass();
      const engine = cfg ? audio.createEngine({ kind: 'sedan', cfg, player: this.driver === 'player' }) : null;
      const wash = W ? new W(audio) : null;
      return {
        engine,
        wash,
        update(p) {
          if (engine) engine.update(p);
          if (wash) wash.update(p);
        },
        stop() {
          if (engine) engine.stop();
          if (wash) wash.stop();
        },
      };
    }

    updateEngineVoice(vo, gain, pan) {
      const on = (!!this.driver || !!(this.puppet && this.puppet.driven)) && !this.wrecked;
      if (vo.engine) vo.engine.update({ rpm: on ? this.rpm : 0.1, throttle: on ? this.throttle : 0, load: on ? this.throttle * 0.8 : 0, gain: on ? gain : gain * 0.25, pan });
      if (vo.wash) vo.wash.update({ speed: this.onWater ? this.speed : 0, slap: this.slap, gain, pan });
    }
  }

  // --------------------------------------------------------------- a helmsman
  /**
   * An AI at the helm (the police boats, marinas.js): steers for a target, slows to come alongside,
   * looks ahead for jetties and hulls (a ray 5 times a second) and turns away from them, and backs
   * off if it gets stuck. target(v) → { x, z } or null (then it idles).
   */
  class Helmsman {
    constructor(game, target) {
      this.game = game;
      this.target = target;
      this._lookT = 0;
      this._avoid = 0;
      this._stuckT = 0;
      this._backT = 0;
    }

    update(v, dt) {
      const inp = v.input;
      const t = this.target(v);
      if (!t) {
        inp.accel = 0;
        inp.steer = 0;
        return;
      }
      const dx = t.x - v.pos.x;
      const dz = t.z - v.pos.z;
      const d = Math.hypot(dx, dz);
      const want = Math.atan2(dx, dz);
      let err = Math.atan2(Math.sin(want - v.yaw), Math.cos(want - v.yaw));
      // Something ahead: the side that is clear.
      this._lookT -= dt;
      if (this._lookT <= 0) {
        this._lookT = 0.2;
        const ph = this.game.physics;
        const reach = 8 + v.speed * 1.3;
        const y = v.pos.y + 0.6;
        const ray = (a) => {
          const h = ph.raycast(v.pos.x, y, v.pos.z, Math.sin(a), 0, Math.cos(a), reach, { flags: VH.COLLIDE.SOLID, ground: false });
          return h ? h.t : reach;
        };
        const ahead = ray(v.yaw);
        if (ahead < reach * 0.9) {
          const l = ray(v.yaw + 0.6);
          const r = ray(v.yaw - 0.6);
          this._avoid = l > r ? 1 : -1;
        } else this._avoid = 0;
      }
      if (this._avoid) err = this._avoid * 1.2;
      // Stuck (nosed into something): back off and turn.
      this._stuckT = v.speed < 1.2 && Math.abs(inp.accel) > 0.5 && this._backT <= 0 ? this._stuckT + dt : 0;
      if (this._stuckT > 2) {
        this._stuckT = 0;
        this._backT = 1.6;
      }
      if (this._backT > 0) {
        this._backT -= dt;
        inp.accel = -1;
        inp.steer = err > 0 ? -1 : 1;
        return;
      }
      inp.steer = clamp(err * 1.8, -1, 1);
      const close = t.close || 14;
      // The speed it can still stop from before `close` (about 2.5 m/s² hard astern, a heavy hull carries its way):
      // it eases off in time instead of running down whoever it is after.
      const vMax = Math.sqrt(5 * Math.max(0, d - close));
      if (d < close) inp.accel = v.vF > 0.4 ? -1 : 0;
      else if (v.vF > vMax + 1) inp.accel = -1;
      else inp.accel = clamp((vMax - v.vF) / 4, 0.35, 1) * (Math.abs(err) > 1.4 ? 0.45 : 1);
      inp.handbrake = Math.abs(err) > 1.1 && v.speed > 8 ? 1 : 0;
    }

    onJacked() {
      return null;
    }
  }

  // ---------------------------------------------------------------- register
  for (const id of IDS) {
    const T = TYPES[id];
    VH.CarModels.TYPES[id] = Object.assign({ id, kind: 'boat', topSpeed: T.phys.top, accel: 0.5, grip: 0.5, wheelbase: T.spec.length * 0.6, trackWidth: T.spec.width * 0.8, wheelRadius: 0.3, siren: id === 'patrol' ? 'wail' : null }, T.spec);
  }
  VH.VehicleKinds = Object.assign(VH.VehicleKinds || {}, { boat: Boat });
  // How Jay gets aboard from a jetty or the shallows (vehicles/entry.js): a step down onto the deck, no door.
  const PR = VH.VehicleEntry && VH.VehicleEntry.PROFILES;
  if (PR) {
    for (const id of IDS) PR[id] = { door: 'none', climb: id === 'riptide' || id === 'kayak' ? 0.1 : -0.35, low: 0, jack: 'shove', openT: 0.1, inT: id === 'thunder' || id === 'patrol' ? 0.7 : 0.55 };
  }
  VH.Boat = Boat;
  VH.Boats = {
    TYPES, IDS, Helmsman, fx,
    /**
     * Every boat's geometry in every colour, built while the game loads (marinas.js), not when one first streams in
     * or the police boat first comes out; and, into `group`, a model of each kind of material a boat uses, drawn
     * once at load so their shaders are built then too (marinas.js hides and drops them on its first update).
     */
    prebuild(group) {
      for (const id of IDS) for (const c of TYPES[id].spec.palette) geometryFor(id, c);
      if (group) {
        for (const id of ['patrol', 'marshhog']) {
          const m = new BoatModel(id, {}, 1);
          m.setHeadlights(true);
          group.add(m.root);
        }
      }
    },
  };
})();
