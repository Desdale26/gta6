/*
 * vehicles/fleet.js — eight more vehicles for the garage, and a tractor:
 *
 *   monster    Dunmore Ground Shaker: a monster truck on huge tyres. It climbs
 *              over cars and crushes them flat (rare: parked at the Speedway
 *              and outside Mariner Stadium)
 *   bus        Hask Citybus: long, slow, heavy, lots of seats. Runs on the main
 *              avenues (and out of the Southgate depot); at a stop it pulls up,
 *              opens its doors and the people waiting there get on
 *   icecream   Hask Sundae Van: pastel, a cone on the roof, a jingle on the horn
 *              (Sandpiper Beach, the parks, Wonder Wharf)
 *   limo       Merrow Sovereign Stretch: long and wallowy (hotels on the Neon
 *              Strand and downtown)
 *   torrent    Dunmore Torrent SS: a muscle car, a loud V8, tail-happy
 *   peregrine  Aurel Peregrine: the fastest road car in the game (rare: Paloma
 *              Heights and Crestline)
 *   kart       Bellamy Zipkart: tiny, low, very quick steering; a few wait in
 *              the Southbay Speedway pits (an open seat: Jay is on show)
 *   bintruck   Hask Refuser: a rubbish lorry, big, heavy and slow, on its rounds
 *              in the suburbs in the morning (it stops and tips bins)
 *   tractor    Thornbury 90: slow, big back wheels, an open seat (Haverly Farms
 *              and Redwater: traffic.js's 'tractor' mix entries)
 *
 * The limo, the Torrent and the Peregrine are carmodels.js bodies (DEFS); the
 * rest are built here from kit shapes (VH.AircraftKit), with what a Vehicle asks
 * of a model (root, body, wheels that steer and spin, lamps, damage, a respray).
 * All of them are one Vehicle subclass (kind 'fleet' in the spec, 'car' once
 * built: chop shops, police, the radar and the spray shops treat them as cars)
 * with an engine voice each and the jobs above. Traffic and kerbside parking
 * take them in by district (wrappers below, as vehicles/bikes.js does); the
 * fixed spots and the map icons are VH.Fleet, a world system (main.js).
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp, lerp, smoothstep } = VH.math;
  const HALF = Math.PI / 2;
  let game = null;

  // The kit-built specs (as carmodels.js's TYPES). top: the real top speed where it's under
  // Vehicle's floor of 28 m/s; tune: the handling (vehicle.js CLASS fields); open: an open seat
  // (Jay sits on show: seat = hips, feet, hands in the vehicle's frame).
  const SPECS = {
    monster: {
      name: 'Ground Shaker', make: 'Dunmore', cls: 'pickup', length: 5.0, width: 3.05, height: 3.45, mass: 4200, topSpeed: 36,
      accel: 0.5, grip: 0.62, seats: 2, wheelbase: 3.3, trackWidth: 2.56, wheelRadius: 0.85,
      palette: [0x1d4fb8, 0xc8202a, 0x22a35a, 0x16171a, 0x6a2a9a],
      tune: { rear: 0.5, steer: 0.88, assist: 0.85, down: 0.1, h: 0.7, brake: 0.9 }, voice: 'monster', step: 0.85, crush: true,
    },
    bus: {
      name: 'Citybus', make: 'Hask', cls: 'van', length: 12.0, width: 2.55, height: 3.2, mass: 11500, topSpeed: 28, top: 22, accelG: 0.24,
      accel: 0.14, grip: 0.4, seats: 8, wheelbase: 6.2, trackWidth: 2.1, wheelRadius: 0.5,
      palette: [0xf1f1ee, 0xf2c500, 0xe8e4d8],
      tune: { rear: 0.6, steer: 0.8, assist: 0.85, down: 0.05, h: 0.9, brake: 0.8 }, voice: 'diesel',
    },
    icecream: {
      name: 'Sundae Van', make: 'Hask', cls: 'van', length: 5.6, width: 2.12, height: 2.95, mass: 3200, topSpeed: 28, top: 27, accelG: 0.3,
      accel: 0.2, grip: 0.42, seats: 2, wheelbase: 3.5, trackWidth: 1.78, wheelRadius: 0.4,
      palette: [0xf6b8cf, 0xbfe8d6, 0xfff1b8, 0xc9d8ff], voice: 'van',
    },
    kart: {
      name: 'Zipkart', make: 'Bellamy', cls: 'sports', length: 1.9, width: 1.3, height: 0.75, mass: 190, topSpeed: 30,
      accel: 0.8, grip: 0.95, seats: 1, wheelbase: 1.2, trackWidth: 1.08, wheelRadius: 0.14,
      palette: [0xd8202a, 0x1d4fb8, 0x22a35a, 0xf2c500, 0xff6a1a, 0x16171a],
      tune: { rear: 0.8, steer: 0.85, assist: 1.2, down: 0.6, h: 0.16, brake: 1.25 }, voice: 'kart', camNear: 0.7,
      open: { hip: [0.3, -0.25], foot: [0.14, 0.62], hand: [0.13, 0.47, 0.24] },
    },
    bintruck: {
      name: 'Refuser', make: 'Hask', cls: 'van', length: 8.7, width: 2.5, height: 3.45, mass: 13000, topSpeed: 28, top: 21, accelG: 0.24,
      accel: 0.13, grip: 0.4, seats: 2, wheelbase: 4.5, trackWidth: 2.0, wheelRadius: 0.52,
      palette: [0xf1f1ee, 0x2a6a3a, 0xe0a81a],
      tune: { rear: 0.6, steer: 0.8, assist: 0.85, down: 0.05, h: 0.95, brake: 0.8 }, voice: 'diesel',
    },
    tractor: {
      name: 'Thornbury 90', make: 'Thornbury', cls: 'pickup', length: 4.2, width: 2.2, height: 2.9, mass: 4500, topSpeed: 28, top: 12,
      accel: 0.3, grip: 0.62, seats: 1, wheelbase: 2.4, trackWidth: 1.62, wheelRadius: 0.8,
      palette: [0x3f7a3a, 0xb8261c, 0x1f4f9a, 0xe0a81a],
      tune: { rear: 0.85, steer: 0.95, assist: 0.85, down: 0, h: 0.75, brake: 0.9 }, voice: 'tractor',
      open: { hip: [1.55, -0.85], foot: [1.36, -0.22], hand: [0.17, 1.8, -0.42] },
    },
  };
  // The carmodels.js three: what they get on top of their INFO row.
  const OWN = {
    limo: { tune: { rear: 0.6, steer: 0.78, assist: 0.5, down: 0.15, h: 0.6, brake: 0.9 }, voice: 'limo', roll: 2.4, top: 46, accelG: 0.42 },
    torrent: { tune: { rear: 1.1, steer: 0.92, assist: 0.42, down: 0.3, h: 0.52, brake: 0.95 }, voice: 'v8', accelG: 1.02 },
    peregrine: { top: 84, accelG: 1.16, voice: 'hyper' },
  };
  const KIT_TYPES = Object.keys(SPECS);
  const TYPES = KIT_TYPES.concat(Object.keys(OWN));

  // Engine voices (audio-drive.js KINDS fields); kind decides the pops off the throttle.
  const VOICES = {
    monster: { kind: 'muscle', cfg: { idle: 23, red: 150, osc: [[1, 'sawtooth', 0.5], [0.5, 'sawtooth', 0.5], [2, 'square', 0.22]], drive: 4.0, lp: 0.7, q: 2.8, flutter: 0.25, fdepth: 0.45, noise: 1.5, nf: 1.6, gain: 1.15 } },
    diesel: { kind: 'van', cfg: { idle: 19, red: 105, osc: [[1, 'sawtooth', 0.5], [0.5, 'square', 0.42], [3, 'sawtooth', 0.12]], drive: 2.4, lp: 0.6, q: 1.4, flutter: 0.6, fdepth: 0.22, noise: 1.6, nf: 3.8, gain: 0.95 } },
    van: { kind: 'van', cfg: { idle: 30, red: 170, osc: [[1, 'sawtooth', 0.5], [2, 'triangle', 0.3], [0.5, 'sine', 0.3]], drive: 1.8, lp: 0.85, q: 1.0, flutter: 0.5, fdepth: 0.14, noise: 0.9, nf: 3.0, gain: 0.8 } },
    kart: { kind: 'compact', cfg: { idle: 70, red: 340, osc: [[1, 'square', 0.5], [2, 'sawtooth', 0.3], [3, 'square', 0.14]], drive: 4.2, lp: 1.7, q: 3.4, flutter: 1, fdepth: 0.22, noise: 0.8, nf: 5.2, gain: 0.7 } },
    tractor: { kind: 'van', cfg: { idle: 14, red: 68, osc: [[1, 'square', 0.5], [0.5, 'sawtooth', 0.45], [2, 'sawtooth', 0.15]], drive: 3.0, lp: 0.5, q: 2.0, flutter: 0.8, fdepth: 0.4, noise: 1.4, nf: 2.4, gain: 0.95 } },
    limo: { kind: 'sedan', cfg: { idle: 26, red: 170, osc: [[1, 'sawtooth', 0.45], [0.5, 'sine', 0.45], [2, 'triangle', 0.2]], drive: 1.6, lp: 0.7, q: 0.8, flutter: 0.25, fdepth: 0.12, noise: 0.6, nf: 1.8, gain: 0.8 } },
    v8: { kind: 'muscle', cfg: { idle: 25, red: 175, osc: [[1, 'sawtooth', 0.5], [0.5, 'sawtooth', 0.55], [2, 'square', 0.24]], drive: 4.6, lp: 0.85, q: 3.0, flutter: 0.25, fdepth: 0.55, noise: 1.5, nf: 1.7, gain: 1.3 } },
    hyper: { kind: 'sports', cfg: { idle: 46, red: 330, osc: [[1, 'sawtooth', 0.5], [2, 'sawtooth', 0.32], [3, 'square', 0.16]], drive: 4.6, lp: 1.8, q: 2.4, flutter: 0.5, fdepth: 0.1, noise: 1.2, nf: 3.8, gain: 1.05 } },
  };

  // ------------------------------------------------------------ materials
  /** Tinted glass you see into (over a hollow body with seats in it), turning to a mirror at grazing angles. */
  function seeGlass() {
    const m = new THREE.MeshStandardMaterial({ color: 0x0f161c, roughness: 0.03, metalness: 0.25, transparent: true, opacity: 0.62, depthWrite: false }); // (tinted, a little darker than the cars' glass: a bus's big panes over its bright cabin read as no glass)
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'diffuseColor.a = mix(diffuseColor.a, 1.0, 0.8 * pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0));\n#include <opaque_fragment>'
      );
    };
    m.customProgramCacheKey = () => 'vh-fleet-glass-v1';
    return m;
  }

  let M = null;
  function mats() {
    if (M) return M;
    const hdr = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
    M = {
      trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.3 }),
      glass: new THREE.MeshStandardMaterial({ color: 0x1c2833, roughness: 0.08, metalness: 0.6 }),
      glassSee: seeGlass(),
      tyre: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05 }),
      headOn: hdr(5, 4.8, 4.2),
      headOff: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.7 }), // (a glassy lens; lamps() paints its reflector in)
      // Tail reds that stay red through the tone curve at night (as the cars' lamps, carmodels.js E): hotter, the
      // running lights read orange and the brake lights near white.
      tailOn: hdr(0.9, -0.03, 0.02), // (a touch less than no green, as the cars' brake: at 1.1 it read orange)
      tailRun: hdr(0.45, 0, 0.012),
      tailOff: new THREE.MeshStandardMaterial({ color: 0x5a0d0b, roughness: 0.3 }),
      amberOn: hdr(6, 2.7, 0.35),
      lampOff: new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.3, metalness: 0.3 }),
    };
    return M;
  }

  const DARK = 0x2a2c30;
  const BLACK = 0x111214;
  const CHROME = 0xc9ccd0;
  const WHITE = 0xf2f2ee;

  /** A merged kit for a part: kit(), then .geometry(). */
  const kit = () => new VH.AircraftKit();

  const WHEELS = new Map();
  /** A wheel on its axle along X, cached per size and style: tyre, hub, and lugs for the big ones. */
  function wheelGeo(r, w, style) {
    const key = r + '|' + w + '|' + style;
    if (WHEELS.has(key)) return WHEELS.get(key);
    const k = kit();
    k.tyre(r, w, 0, 0, 0, 0x161616, style === 'kart' ? 14 : 20);
    if (style === 'monster') {
      // Chunky tread blocks, staggered across the face; a chrome eight-hole wheel.
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        for (const side of [-1, 1]) {
          const aa = a + side * 0.09;
          k.box(w * 0.42, 0.07, 0.17, side * w * 0.22, Math.cos(aa) * (r - 0.01), Math.sin(aa) * (r - 0.01), 0x1a1a1a, aa);
        }
      }
      k.cyl(r * 0.5, r * 0.5, w + 0.03, 16, 0, 0, 0, CHROME, 0, HALF);
      k.cyl(r * 0.16, r * 0.16, w + 0.09, 10, 0, 0, 0, DARK, 0, HALF);
    } else if (style === 'tractor') {
      // Chevron lugs, and a yellow rim.
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        for (const side of [-1, 1]) {
          const aa = a + side * 0.07;
          k.box(w * 0.46, 0.06, 0.12, side * w * 0.24, Math.cos(aa) * r, Math.sin(aa) * r, 0x1a1a1a, aa);
        }
      }
      k.cyl(r * 0.56, r * 0.56, w + 0.02, 16, 0, 0, 0, 0xe0b12e, 0, HALF);
      k.cyl(r * 0.18, r * 0.18, w + 0.08, 10, 0, 0, 0, 0xc9a226, 0, HALF);
    } else if (style === 'kart') {
      k.cyl(r * 0.62, r * 0.62, w + 0.01, 12, 0, 0, 0, 0xd0d3d6, 0, HALF);
    } else {
      // A truck or van wheel: a steel rim and a hub.
      k.cyl(r * 0.55, r * 0.55, w + 0.02, 14, 0, 0, 0, style === 'white' ? 0xe8e8e4 : 0x9a9da1, 0, HALF);
      k.cyl(r * 0.2, r * 0.2, w + 0.06, 10, 0, 0, 0, DARK, 0, HALF);
    }
    const g = k.geometry();
    WHEELS.set(key, g);
    return g;
  }

  // ------------------------------------------------------- the seated pose
  /** Two-bone IK in the (z, y) plane, from a to b: the middle joint and the two angles (as bikes.js). */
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
    const base = Math.atan2(dz, -dy);
    const t1 = base + bend * a;
    const mz = az + Math.sin(t1) * l1;
    const my = ay - Math.cos(t1) * l1;
    const t2 = Math.atan2(bz - mz, -(by - my));
    return { mz, my, t1, t2 };
  }

  const POSE = {};
  /** Sitting at the wheel of an open seat: the joint angles for Jay (humanoid.js) and the points for a kit driver. */
  function seatPose(type) {
    if (POSE[type]) return POSE[type];
    const s = SPECS[type].open;
    const hipY = s.hip[0];
    const hipZ = s.hip[1];
    const lean = 0.08;
    const leg = ik2(hipZ, hipY, s.foot[1], s.foot[0], 0.45, 0.44, 1);
    const shY = hipY + 0.11 + Math.cos(lean) * 0.45;
    const shZ = hipZ + Math.sin(lean) * 0.45;
    const g = { x: s.hand[0], y: s.hand[1], z: s.hand[2] };
    const arm = ik2(shZ, shY, g.z, g.y, 0.29, 0.3, -1);
    POSE[type] = {
      root: { y: hipY - 0.94, z: hipZ },
      pts: { hipY, hipZ, kneeY: leg.my, kneeZ: leg.mz, foot: { y: s.foot[0], z: s.foot[1] }, shY, shZ, elY: arm.my, elZ: arm.mz, grip: g, lean },
      jay: {
        w: 1,
        hipL: leg.t1, hipR: leg.t1, kneeL: leg.t1 - leg.t2, kneeR: leg.t1 - leg.t2,
        ankleL: -0.3, ankleR: -0.3,
        shoulderL: arm.t1 + lean, shoulderR: arm.t1 + lean, elbowL: arm.t2 - arm.t1, elbowR: arm.t2 - arm.t1,
        splayL: 0.05, splayR: 0.05,
        lean, twist: 0, pelvisY: 0.97, headPitch: -0.05, crouch: 0, speed: 0,
      },
    };
    return POSE[type];
  }

  const FIGS = new Map();
  /** An AI driver for an open seat (a farmer in a flat cap at the tractor's wheel): one kit mesh. */
  function driverGeo(type) {
    if (FIGS.has(type)) return FIGS.get(type);
    const P = seatPose(type).pts;
    const k = kit();
    const JEANS = 0x3a4a63;
    const TOP = 0x6b4a32;
    const SKIN = 0xd9a882;
    for (const sx of [1, -1]) {
      k.strut([sx * 0.1, P.hipY, P.hipZ], [sx * 0.12, P.kneeY, P.kneeZ], 0.075, JEANS);
      k.strut([sx * 0.12, P.kneeY, P.kneeZ], [sx * 0.13, P.foot.y + 0.05, P.foot.z], 0.06, JEANS);
      k.box(0.1, 0.08, 0.24, sx * 0.13, P.foot.y + 0.03, P.foot.z + 0.06, 0x2a1d14);
      const ex = sx * (0.2 + P.grip.x) / 2 + sx * 0.06;
      k.strut([sx * 0.2, P.shY, P.shZ], [ex, P.elY, P.elZ], 0.055, TOP);
      k.strut([ex, P.elY, P.elZ], [sx * P.grip.x, P.grip.y, P.grip.z], 0.045, TOP);
      k.sphere(0.045, 1, 1, 1, sx * P.grip.x, P.grip.y, P.grip.z, SKIN, 8, 6);
    }
    k.sphere(0.15, 1.15, 0.8, 0.9, 0, P.hipY, P.hipZ - 0.03, JEANS, 10, 8);
    k.cyl(0.19, 0.16, 0.56, 10, 0, (P.hipY + P.shY) / 2 + 0.02, (P.hipZ + P.shZ) / 2, TOP, -HALF + P.lean);
    const hy = P.shY + 0.22;
    const hz = P.shZ + 0.04;
    k.cyl(0.05, 0.05, 0.1, 8, 0, P.shY + 0.06, P.shZ + 0.02, SKIN, -HALF);
    k.sphere(0.115, 0.9, 1.08, 1, 0, hy, hz, SKIN, 12, 9);
    k.cyl(0.13, 0.13, 0.06, 12, 0, hy + 0.08, hz - 0.01, 0x5a5048, -HALF); // the cap
    k.box(0.2, 0.025, 0.12, 0, hy + 0.06, hz + 0.12, 0x5a5048); //            its peak
    const g = k.geometry();
    FIGS.set(type, g);
    return g;
  }

  // ---------------------------------------------------------------- models
  /**
   * A model built from kit shapes: paint (respray-able: white parts take the colour),
   * trim, glass, lamps and wheels, plus whatever a type adds (doors, a lifter, a sign).
   */
  class FleetModel {
    constructor(type, spec, opts) {
      this.id = type;
      this.spec = spec;
      const pal = spec.palette;
      const seed = opts.seed || 1;
      this.color = opts.color !== undefined && opts.color !== null ? opts.color : pal[Math.abs(Math.floor(seed)) % pal.length];
      this.livery = false; // the spray shops can paint it
      this.root = new THREE.Group();
      this.root.name = 'car-' + type;
      this.body = new THREE.Group();
      this.root.add(this.body);
      this.meshes = [];
      this.wheels = [];
      this.paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.2, color: this.color });
      this.anchors = { driverSeat: new THREE.Vector3(0.45, 1.3, 0), headlights: [], taillights: [], exhaust: [], siren: null };
      this.state = { head: false, brake: false, damage: 0 };
      this.paintMesh = null;
      this.head = null;
      this.tail = null;
      this.beacon = null;
      this.seatAnchor = null;
      this.driverFig = null;
    }

    mesh(geo, mat, parent) {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      (parent || this.body).add(m);
      this.meshes.push(m);
      return m;
    }

    /** Lamps as one mesh: boxes (w, h) at [x, y, z], facing along Z. A headlamp's lens shows a dark reflector in it by day. */
    lamps(list, w, h, mat, anchors) {
      const k = kit();
      const head = mat === mats().headOff;
      for (const [x, y, z, ww, hh] of list) {
        k.box(ww || w, hh || h, 0.06, x, y, z, head ? 0xc4ccd4 : 0xffffff);
        if (head) k.box((ww || w) * 0.5, (hh || h) * 0.55, 0.008, x, y, z + 0.033, 0x4a5058);
        if (anchors) anchors.push(new THREE.Vector3(x, y, z));
      }
      const m = this.mesh(k.geometry(), mat);
      m.castShadow = false;
      return m;
    }

    wheel(r, w, x, z, front, style) {
      const pivot = new THREE.Group();
      pivot.position.set(x, r, z);
      const spin = new THREE.Object3D();
      pivot.add(spin);
      const m = new THREE.Mesh(wheelGeo(r, w, style), mats().tyre);
      m.castShadow = true;
      if (x < 0) m.rotation.y = Math.PI; // (the hub faces out on both sides)
      spin.add(m);
      this.meshes.push(m);
      this.root.add(pivot);
      this.wheels.push({ pivot, spin, mesh: m, x, z, radius: r, width: w, front });
    }

    /** An open seat: where Jay's hips go (player.js poses him there), and a kit driver for the AI. */
    seat(type) {
      const rp = seatPose(type).root;
      this.seatAnchor = new THREE.Object3D();
      this.seatAnchor.position.set(0, rp.y, rp.z);
      this.body.add(this.seatAnchor);
      this.driverFig = this.mesh(driverGeo(type), mats().trim);
      this.driverFig.visible = false;
    }

    setHeadlights(on) {
      on = !!on;
      if (on === this.state.head) return;
      this.state.head = on;
      if (this.head) this.head.material = on ? mats().headOn : mats().headOff;
      this._tail();
    }

    setBrake(on) {
      on = !!on;
      if (on === this.state.brake) return;
      this.state.brake = on;
      this._tail();
    }

    _tail() {
      if (this.tail) this.tail.material = this.state.brake ? mats().tailOn : this.state.head ? mats().tailRun : mats().tailOff;
    }

    setReverse() {}

    setSiren() {
      return null;
    }

    /** Amber beacons (the rubbish lorry): flashing on a clock t, or off (null). */
    setBeacon(t) {
      if (!this.beacon) return;
      const on = t !== null && t !== undefined && (t * 1.7) % 1 < 0.4;
      this.beacon.material = on ? mats().amberOn : mats().lampOff;
    }

    setDamage(k) {
      k = clamp(+k || 0, 0, 1);
      this.state.damage = k;
      this.paint.color.setHex(this.color).multiplyScalar(1 - k * 0.55);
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
      for (const m of this.meshes) if (m.material !== mats().headOn) m.castShadow = !!cast;
    }

    dispose() {
      if (this.root.parent) this.root.parent.remove(this.root);
      this.paint.dispose();
    }
  }

  // Geometry per type, built once: { paint, trim, glass } kits plus the type's own extras.
  const GEO = {};
  function geoFor(type) {
    if (GEO[type]) return GEO[type];
    const P = kit();
    const T = kit();
    const Gl = kit();
    const extra = SHAPES[type](P, T, Gl);
    // Each headlamp sits in a dark bezel, its lens 1.5 cm proud of it (a bare box read as a flat pale block).
    if (extra && extra.head) for (const [x, y, z, w, h] of extra.head) T.box((w || 0.2) + 0.05, (h || 0.12) + 0.05, 0.05, x, y, z - 0.01, 0x1c1d20);
    GEO[type] = Object.assign({ paint: P.geometry(), trim: T.geometry(), glass: Gl.geometry() }, extra || {});
    return GEO[type];
  }

  /** Wheel wells: a black liner box each side and a roof over the wheel (for a body with a gap cut for it). */
  function wells(T, list, y0, y1, xIn, w) {
    for (const [z, len] of list) {
      for (const s of [1, -1]) T.box(0.05, y1 - y0, len, s * xIn, (y0 + y1) / 2, z, BLACK);
      T.box(xIn * 2, 0.05, len, 0, y1 - 0.03, z, BLACK);
    }
  }

  /** A semicircle (z, y) as a convex outline, for arch trims. */
  function arc(zc, yc, r, n) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI;
      pts.push([zc + Math.cos(a) * r, yc + Math.sin(a) * r]);
    }
    return pts;
  }

  const SHAPES = {
    // The monster truck: a pickup body high on a tube chassis, shocks, axles, flames down the flanks.
    monster(P, T, Gl) {
      for (const s of [1, -1]) T.box(0.14, 0.22, 4.4, s * 0.52, 1.08, 0, DARK); //              frame rails
      for (const z of [1.65, -1.65]) {
        T.cyl(0.11, 0.11, 2.3, 10, 0, 0.85, z, DARK, 0, HALF); //                               axles
        T.sphere(0.24, 1, 1, 1, 0, 0.85, z, DARK, 12, 8); //                                     diffs
        for (const s of [1, -1]) {
          for (const dz of [0.24, -0.24]) {
            T.strut([s * 0.82, 0.92, z + dz], [s * 0.66, 1.86, z + dz * 0.5], 0.075, 0xf2c500); // coilovers
            T.strut([s * 0.8, 0.95, z + dz], [s * 0.72, 1.4, z + dz * 0.75], 0.045, CHROME);
          }
          T.strut([s * 0.5, 1.0, z - Math.sign(z) * 0.1], [s * 1.1, 0.85, z], 0.05, DARK); //     radius arms
        }
      }
      T.strut([0, 0.92, -1.45], [0, 1.0, 1.45], 0.06, DARK); //                                   driveshaft
      // The body: tub, cab, bed walls (paint).
      P.box(2.2, 0.62, 4.9, 0, 2.08, 0, WHITE);
      // The cab, hollow behind its glass: a band under the windows, the roof, side walls round the side
      // windows, the windscreen pillars, the back wall round the back window; inside, a dark floor, the
      // dash, the wheel on its column and a bench seat.
      P.slab([[-0.9, 2.38], [0.95, 2.38], [0.9, 2.49], [-0.888, 2.49]], -1.0, 1.0, WHITE, 'zy');
      P.slab([[-0.814, 3.16], [0.595, 3.16], [0.55, 3.26], [-0.8, 3.29]], -1.0, 1.0, WHITE, 'zy');
      for (const s of [1, -1]) {
        const xa = s > 0 ? 0.95 : -1.0, xb = s > 0 ? 1.0 : -0.95;
        P.slab([[0.37, 2.49], [0.9, 2.49], [0.595, 3.16], [0.37, 3.16]], xa, xb, WHITE, 'zy');
        P.slab([[-0.888, 2.49], [-0.73, 2.49], [-0.73, 3.16], [-0.814, 3.16]], xa, xb, WHITE, 'zy');
        P.box(0.05, 0.07, 1.1, s * 0.975, 2.525, -0.18, WHITE);
        P.slab([[0.83, 2.49], [0.9, 2.49], [0.595, 3.16], [0.525, 3.16]], s > 0 ? 0.9 : -1.0, s > 0 ? 1.0 : -0.9, WHITE, 'zy');
        P.slab([[-0.865, 2.7], [-0.8, 2.7], [-0.8, 3.16], [-0.814, 3.16]], s > 0 ? 0.8 : -1.0, s > 0 ? 1.0 : -0.8, WHITE, 'zy');
      }
      P.slab([[-0.888, 2.49], [-0.8, 2.49], [-0.8, 2.7], [-0.865, 2.7]], -1.0, 1.0, WHITE, 'zy');
      T.box(1.9, 0.02, 1.62, 0, 2.5, 0.0, 0x2a2c30);
      T.box(1.8, 0.22, 0.26, 0, 2.6, 0.72, 0x1c1d20);
      T.cyl(0.17, 0.17, 0.03, 14, 0.45, 2.84, 0.5, BLACK, -0.9);
      T.strut([0.45, 2.66, 0.66], [0.45, 2.83, 0.51], 0.03, BLACK);
      T.box(1.7, 0.14, 0.45, 0, 2.6, -0.32, 0x2a2c30);
      T.box(1.7, 0.5, 0.1, 0, 2.88, -0.6, 0x2a2c30, 0.12);
      for (const s of [1, -1]) P.box(0.08, 0.38, 1.52, s * 1.06, 2.58, -1.66, WHITE);
      P.box(2.2, 0.38, 0.08, 0, 2.58, -2.41, WHITE);
      T.box(2.04, 0.04, 1.5, 0, 2.4, -1.66, BLACK); //                                             bed liner
      T.box(2.21, 0.06, 4.91, 0, 1.81, 0, BLACK); //                                               rocker line (its foot clear of the tub's)
      // Glass.
      Gl.box(1.84, 0.88, 0.04, 0, 2.82, 0.77, 0xffffff, -0.43);
      for (const s of [1, -1]) Gl.box(0.03, 0.6, 1.1, s * 1.005, 2.86, -0.18, 0xffffff);
      Gl.box(1.6, 0.5, 0.03, 0, 2.95, -0.85, 0xffffff, 0.11); // (on the cab's sloping back)
      // Face: grille, a chrome tube bumper front and back, a roof light bar, a roll bar, stacks.
      T.box(1.4, 0.38, 0.04, 0, 2.08, 2.465, 0x1c1d20);
      for (let i = 0; i < 4; i++) T.box(1.36, 0.03, 0.05, 0, 1.96 + i * 0.08, 2.47, CHROME);
      for (const z of [2.52, -2.52]) {
        T.cyl(0.09, 0.09, 2.3, 10, 0, 1.72, z, CHROME, 0, HALF);
        for (const s of [1, -1]) T.strut([s * 0.6, 1.72, z], [s * 0.55, 1.8, z * 0.95], 0.05, CHROME);
      }
      T.box(1.72, 0.1, 0.2, 0, 3.34, 0.36, BLACK);
      T.strut([0.9, 2.4, -1.05], [0.9, 3.16, -1.15], 0.05, CHROME);
      T.strut([-0.9, 2.4, -1.05], [-0.9, 3.16, -1.15], 0.05, CHROME);
      T.strut([0.9, 3.16, -1.15], [-0.9, 3.16, -1.15], 0.05, CHROME);
      T.strut([0.9, 3.16, -1.15], [0.9, 2.4, -2.2], 0.045, CHROME);
      T.strut([-0.9, 3.16, -1.15], [-0.9, 2.4, -2.2], 0.045, CHROME);
      for (const s of [1, -1]) T.cyl(0.07, 0.08, 1.3, 10, s * 0.92, 2.98, -0.97, CHROME, -HALF); // stacks, up from the tub against the cab
      // Flames: orange tongues with yellow cores licking back from the nose, both sides.
      // (Each colour stands 6 mm proud of the one under it: overlapping tongues on one plane flickered.)
      for (const s of [1, -1]) {
        const flame = (pts, c, d) => T.slab(pts, s > 0 ? 1.1 : -1.12 - d, s > 0 ? 1.12 + d : -1.1, c, 'zy');
        flame([[2.42, 1.86], [2.42, 2.32], [0.35, 2.18]], 0xff6a10, 0);
        flame([[2.42, 1.8], [1.6, 1.92], [-0.35, 1.9]], 0xff6a10, 0);
        flame([[2.42, 2.05], [2.42, 2.36], [-0.95, 2.3]], 0xffa020, 0.006);
        flame([[2.42, 1.95], [2.42, 2.12], [0.9, 2.06]], 0xffe04a, 0.012);
        flame([[2.42, 2.22], [2.42, 2.33], [0.2, 2.3]], 0xffe04a, 0.012);
      }
      return {
        wheels: [[0.85, 0.74, 1.28, 1.65, true, 'monster'], [0.85, 0.74, -1.28, 1.65, true, 'monster'], [0.85, 0.74, 1.28, -1.65, false, 'monster'], [0.85, 0.74, -1.28, -1.65, false, 'monster']],
        head: [[0.75, 2.2, 2.48, 0.3, 0.18], [-0.75, 2.2, 2.48, 0.3, 0.18], [0.62, 3.43, 0.42, 0.2, 0.15], [0.22, 3.43, 0.42, 0.2, 0.15], [-0.22, 3.43, 0.42, 0.2, 0.15], [-0.62, 3.43, 0.42, 0.2, 0.15]],
        tail: [[0.85, 2.58, -2.46, 0.22, 0.2], [-0.85, 2.58, -2.46, 0.22, 0.2]],
        seat: [0.45, 2.7, -0.1],
        seeThrough: true,
      };
    },

    // The city bus: a long box with a window band and pillars, wheel gaps, two sets of doors, an
    // amber destination board, a blue livery band.
    bus(P, T, Gl) {
      // A hollow saloon behind the glass: the panel under the windows, the roof (chamfered over the
      // windscreen), short walls at the ends of the window band, the windscreen's pillars, the back wall
      // round the rear window, and a well for the dash behind the windscreen's foot.
      P.box(2.55, 0.45, 11.6, 0, 1.305, -0.2, WHITE);
      P.box(2.55, 0.09, 0.4, 0, 1.125, 5.8, WHITE);
      for (const s of [1, -1]) {
        P.box(0.1, 0.36, 0.4, s * 1.225, 1.35, 5.8, WHITE);
        P.box(0.1, 1.62, 0.1, s * 1.225, 1.98, 5.95, WHITE);
        P.box(0.1, 1.1, 0.2, s * 1.225, 2.08, 5.8, WHITE);
        P.box(0.1, 1.1, 0.5, s * 1.225, 2.08, -5.75, WHITE);
        P.box(0.225, 0.66, 0.1, s * 1.1625, 2.3, -5.95, WHITE);
      }
      P.box(2.55, 0.45, 0.1, 0, 1.75, -5.95, WHITE);
      P.slab([[-6.0, 2.63], [5.75, 2.63], [6.0, 2.79], [6.0, 2.92], [5.86, 3.12], [-5.88, 3.12], [-6.0, 2.97]], -1.275, 1.275, WHITE, 'zy');
      for (const [z, len] of [[4.875, 2.25], [0, 4.9], [-4.875, 2.25]]) P.box(2.55, 0.78, len, 0, 0.69, z, WHITE);
      // Inside: a dark floor, a pale ceiling, the dash and the wheel, the driver's seat, rows of double seats
      // (none where the doors open), seen through the glass.
      T.box(2.43, 0.012, 11.5, 0, 1.536, -0.15, 0x2a2c30);
      T.box(2.43, 0.012, 11.8, 0, 2.62, 0, 0xc9cbc6);
      T.box(2.3, 0.43, 0.36, 0, 1.385, 5.78, 0x1c1d20);
      T.cyl(0.22, 0.22, 0.035, 16, 0.75, 1.78, 5.42, BLACK, -0.95);
      T.strut([0.75, 1.5, 5.7], [0.75, 1.77, 5.44], 0.035, BLACK); //       its column, out of the dash
      T.box(0.5, 0.12, 0.5, 0.75, 1.66, 4.95, 0x2a2c30);
      T.box(0.5, 0.62, 0.1, 0.75, 2.0, 4.68, 0x2a2c30, 0.12);
      for (let z = 3.9; z > -5.6; z -= 0.8) {
        for (const x of [0.68, -0.68]) {
          if (x < 0 && z < 1.55 && z > 0.0) continue;
          T.box(0.9, 0.1, 0.42, x, 1.93, z, 0x2a4a7a);
          T.box(0.9, 0.52, 0.08, x, 2.2, z - 0.24, 0x2a4a7a, 0.1);
          T.box(0.05, 0.4, 0.05, x * 1.6 - Math.sign(x) * 0.7, 1.74, z, 0x8a9097);
        }
      }
      // Round the wheel openings: the panel down to a semicircle over each wheel (they were square holes).
      for (const zc of [3.1, -3.1]) {
        const r = 0.6, n = 8;
        for (let i = 0; i < n; i++) {
          const a0 = (i / n) * Math.PI, a1 = ((i + 1) / n) * Math.PI;
          const z0 = zc + Math.cos(a0) * r, z1 = zc + Math.cos(a1) * r;
          P.slab([[z0, 0.5 + Math.sin(a0) * r], [z1, 0.5 + Math.sin(a1) * r], [z1, 1.12], [z0, 1.12]], -1.275, 1.275, WHITE, 'zy');
        }
        for (const s of [1, -1]) P.slab([[zc + s * 0.6, 0.3], [zc + s * 0.66, 0.3], [zc + s * 0.66, 1.12], [zc + s * 0.6, 1.12]], -1.275, 1.275, WHITE, 'zy');
      }
      wells(T, [[3.1, 1.3], [-3.1, 1.3]], 0.3, 1.08, 0.62, 1.3);
      T.box(2.565, 0.17, 11.7, 0, 0.375, 0, 0x34373b); //                   skirt (its foot clear of the body's)
      for (const z of [6.03, -6.03]) T.box(2.5, 0.3, 0.12, 0, 0.46, z, 0x2b2d30); // bumpers
      // The livery: a blue band under the windows, a yellow pinstripe.
      T.box(2.57, 0.26, 11.96, 0, 1.24, 0, 0x1e4f9a);
      T.box(2.572, 0.05, 11.96, 0, 1.42, 0, 0xffc83d);
      // Windows down both sides, black pillars over them, the windscreen and the back window.
      for (const s of [1, -1]) {
        Gl.box(0.02, 1.1, 11.2, s * 1.278, 2.08, 0.1, 0xffffff);
        for (let z = -5.15; z < 4.4; z += 1.32) T.box(0.06, 1.1, 0.1, s * 1.2625, 2.08, z, BLACK);
        T.box(0.06, 0.08, 11.2, s * 1.2625, 2.66, 0.1, BLACK);
      }
      Gl.box(2.36, 1.62, 0.05, 0, 1.98, 6.0, 0xffffff);
      T.box(2.3, 0.3, 0.06, 0, 2.95, 6.0, BLACK);
      T.box(1.7, 0.13, 0.07, 0, 2.95, 6.0, 0xffa020); //                    destination board
      Gl.box(2.1, 0.75, 0.05, 0, 2.35, -6.0, 0xffffff);
      T.box(1.9, 0.45, 0.05, 0, 0.82, -6.01, 0x2b2d30); //                 engine grille
      for (let i = 0; i < 5; i++) T.box(1.8, 0.025, 0.06, 0, 0.66 + i * 0.08, -6.02, 0x55585c);
      T.box(1.5, 0.26, 3.2, 0, 3.24, -1.8, 0xd6d8d6); //                   air-con pod
      // Mirrors on stalks.
      for (const s of [1, -1]) {
        T.strut([s * 1.1, 2.7, 5.95], [s * 1.42, 2.55, 6.15], 0.03, BLACK);
        T.box(0.08, 0.36, 0.18, s * 1.44, 2.4, 6.15, BLACK); // (the stalk ends inside it)
      }
      // Doorways on the kerb side (the car's right, -X): dark openings the doors close over.
      for (const [z, len] of [[5.22, 1.0], [0.8, 1.2]]) {
        T.box(0.03, 2.25, len, -1.282, 1.45, z, 0x15171a);
        T.box(0.04, 0.08, len, -1.29, 0.36, z, 0x8a9097); //              step edge
      }
      // The doors: two meshes (the leading and the trailing leaves) that slide apart.
      const lead = kit();
      const trail = kit();
      for (const [z, len] of [[5.22, 1.0], [0.8, 1.2]]) {
        const lw = len / 2 - 0.02;
        for (const [k, dz] of [[lead, len / 4], [trail, -len / 4]]) {
          k.box(0.04, 2.2, lw, -1.3, 1.45, z + dz, 0x2b2d30);
          k.box(0.045, 1.6, lw - 0.1, -1.302, 1.62, z + dz, 0x22303c);
        }
      }
      return {
        doors: [lead.geometry(), trail.geometry()],
        seeThrough: true,
        wheels: [[0.5, 0.34, 1.07, 3.1, true, 'white'], [0.5, 0.34, -1.07, 3.1, true, 'white'], [0.5, 0.56, 0.96, -3.1, false, 'white'], [0.5, 0.56, -0.96, -3.1, false, 'white']],
        head: [[0.92, 0.72, 6.04, 0.36, 0.18], [-0.92, 0.72, 6.04, 0.36, 0.18]],
        tail: [[1.05, 1.0, -6.04, 0.22, 0.36], [-1.05, 1.0, -6.04, 0.22, 0.36]],
        seat: [0.75, 1.6, 5.1],
      };
    },

    // The ice-cream van: a short bonnet, a tall box, a serving hatch with a striped awning on the
    // kerb side, icing drips and sprinkles, a giant cone on the roof.
    icecream(P, T, Gl) {
      P.slab([[1.55, 0.85], [2.75, 0.85], [2.82, 1.0], [2.72, 1.22], [1.55, 1.3]], -1.0, 1.0, WHITE, 'zy'); // bonnet
      // The cab, hollow behind its glass: a band under the windows, the roof, the windscreen pillars down
      // the slope and a strip over the side windows; inside, the dash, the wheel, two seats.
      P.slab([[0.9, 1.25], [1.62, 1.25], [1.546, 1.41], [0.9, 1.41]], -1.0, 1.0, WHITE, 'zy');
      P.slab([[0.9, 1.98], [1.284, 1.98], [1.22, 2.12], [0.9, 2.16]], -1.0, 1.0, WHITE, 'zy');
      for (const s of [1, -1]) P.slab([[1.5, 1.41], [1.546, 1.41], [1.284, 1.98], [1.24, 1.98]], s > 0 ? 0.95 : -1.0, s > 0 ? 1.0 : -0.95, WHITE, 'zy');
      T.box(1.8, 0.16, 0.14, 0, 1.5, 1.37, 0x1c1d20);
      T.cyl(0.15, 0.15, 0.03, 14, 0.5, 1.74, 1.28, BLACK, -0.9);
      T.strut([0.5, 1.55, 1.38], [0.5, 1.73, 1.29], 0.025, BLACK);
      for (const x of [0.5, -0.5]) T.box(0.5, 0.1, 0.34, x, 1.48, 1.18, 0x2a2c30);
      P.slab([[-2.8, 0.85], [1.0, 0.85], [1.0, 2.78], [0.88, 2.88], [-2.68, 2.88], [-2.8, 2.78]], -1.06, 1.06, WHITE, 'zy');
      for (const [z, len] of [[2.55, 0.5], [0, 2.3], [-2.55, 0.5]]) P.box(z > 2 ? 2.0 : 2.12, 0.45, len, 0, 0.62, z, WHITE);
      wells(T, [[1.75, 1.1], [-1.75, 1.1]], 0.4, 0.86, 0.7, 1.1);
      T.box(2.0, 0.12, 5.3, 0, 0.36, 0, DARK);
      for (const z of [2.86, -2.84]) T.box(2.0, 0.18, 0.1, 0, 0.5, z, 0xe8e8e4); // bumpers
      // Livery: a mint band low down with sprinkles, white icing along the top with drips.
      T.box(2.13, 0.24, 3.75, 0, 1.0, -0.92, 0xbfe8d6);
      T.box(2.13, 0.26, 3.75, 0, 2.64, -0.92, 0xfdfbf6);
      const SPR = [0xff4f7a, 0x5ab8ff, 0xffd23a, 0x7ad65a, 0xb07aff];
      let n = 0;
      for (const s of [1, -1]) {
        for (let z = -2.6; z < 0.8; z += 0.31) {
          T.sphere(0.07, 1, 1.6, 1, s * 1.065, 2.45, z + 0.05, 0xfdfbf6, 8, 6); // drips
          for (let j = 0; j < 2; j++) {
            n++;
            T.box(0.02, 0.025, 0.08, s * 1.068, 0.93 + ((n * 37) % 13) / 100, z + j * 0.15, SPR[n % SPR.length], ((n * 53) % 7) * 0.4);
          }
        }
      }
      // The hatch on the kerb side: glass, a counter, the striped awning; menu boards either side.
      T.box(0.03, 0.8, 1.7, -1.072, 1.8, -0.75, 0x22303c); //                (dark: the box is solid behind it)
      T.box(0.03, 0.9, 1.84, -1.068, 1.8, -0.75, 0xfdfbf6);
      T.box(0.3, 0.06, 1.9, -1.2, 1.36, -0.75, 0xfdfbf6);
      for (let i = 0; i < 6; i++) T.box(0.55, 0.035, 0.32, -1.3, 2.34, -1.55 + i * 0.32, i % 2 ? 0xfdfbf6 : 0xff7aa8, 0, 0, 0.32);
      for (const z of [-2.2, 0.55]) {
        T.box(0.03, 0.7, 0.55, -1.07, 1.75, z, 0xfff1b8);
        for (let i = 0; i < 4; i++) T.box(0.035, 0.12, 0.16, -1.072, 1.95 - Math.floor(i / 2) * 0.32, z - 0.12 + (i % 2) * 0.24, SPR[i]);
      }
      T.box(0.03, 0.9, 1.6, 1.07, 1.8, -0.9, 0xfff1b8); //                 the far side's picture board
      for (let i = 0; i < 6; i++) T.sphere(0.12, 0.3, 1, 1, 1.08, 1.95 - Math.floor(i / 3) * 0.35, -1.45 + (i % 3) * 0.5, SPR[i % SPR.length], 8, 6);
      // Glass: windscreen, cab sides, the back windows.
      Gl.box(1.9, 0.66, 0.04, 0, 1.69, 1.43, 0xffffff, -0.43); // (between the band and the roof)
      for (const s of [1, -1]) Gl.slab([[1.0, 1.41], [1.5, 1.41], [1.24, 1.98], [1.0, 1.98]], s > 0 ? 0.985 : -1.015, s > 0 ? 1.015 : -0.985, 0xffffff, 'zy');
      for (const s of [1, -1]) T.box(0.7, 0.55, 0.03, s * 0.5, 2.0, -2.81, 0x22303c); // (dark: the box is solid behind them)
      T.box(1.9, 0.1, 0.04, 0, 0.95, 2.8, 0x2b2d30); //                    grille
      // The cone on the roof: wafer, two scoops, a cherry, a chocolate stick; loudspeakers.
      T.cyl(0.32, 0.04, 0.8, 14, 0, 3.3, 0.0, 0xd9a35c, -HALF);
      for (let i = 0; i < 5; i++) T.cyl(0.045 + i * 0.06, 0.045 + i * 0.06, 0.015, 14, 0, 2.98 + i * 0.13, 0.0, 0xb8833f, -HALF);
      T.sphere(0.34, 1, 0.88, 1, 0, 3.78, 0.0, 0xff9ec0, 14, 10);
      T.sphere(0.27, 1, 0.9, 1, 0, 4.07, 0.0, 0xc8f0dc, 14, 10);
      T.sphere(0.075, 1, 1, 1, 0, 4.36, 0.0, 0xd8202a, 10, 8);
      T.box(0.06, 0.42, 0.06, 0.13, 4.02, 0.05, 0x5a3418, 0, 0, -0.45);
      T.cyl(0.05, 0.05, 0.12, 8, 0, 2.92, 0.0, DARK, -HALF);
      for (const s of [1, -1]) T.cyl(0.09, 0.05, 0.22, 10, s * 0.45, 2.98, 0.75, 0xe8e8e4, 0, s * 0.3);
      return {
        sign: 'ices',
        seeThrough: true,
        wheels: [[0.4, 0.25, 0.88, 1.75, true, 'white'], [0.4, 0.25, -0.88, 1.75, true, 'white'], [0.4, 0.27, 0.88, -1.75, false, 'white'], [0.4, 0.27, -0.88, -1.75, false, 'white']],
        head: [[0.72, 1.06, 2.79, 0.3, 0.15], [-0.72, 1.06, 2.79, 0.3, 0.15]],
        tail: [[0.88, 1.15, -2.83, 0.18, 0.3], [-0.88, 1.15, -2.83, 0.18, 0.3]],
        seat: [0.5, 1.45, 1.2],
      };
    },

    // The go-kart: a floor tray, a nose cone, side pods, a tube frame, a bucket seat, the engine
    // on the left, a little steering wheel.
    kart(P, T) {
      P.box(0.78, 0.04, 1.5, 0, 0.1, 0, WHITE);
      P.slab([[0.6, 0.08], [0.96, 0.1], [0.93, 0.28], [0.56, 0.34]], -0.4, 0.4, WHITE, 'zy');
      for (const s of [1, -1]) P.box(0.24, 0.16, 0.66, s * 0.53, 0.17, 0.0, WHITE);
      T.cyl(0.11, 0.11, 0.012, 14, 0, 0.27, 0.86, 0xfdfbf6, -0.55);
      T.box(1.02, 0.05, 0.05, 0, 0.12, 0.98, BLACK);
      T.box(1.28, 0.07, 0.07, 0, 0.17, -0.93, BLACK);
      for (const s of [1, -1]) {
        T.strut([s * 0.3, 0.1, 0.6], [s * 0.3, 0.1, -0.7], 0.022, 0xb8bcc0);
        T.strut([s * 0.3, 0.1, -0.7], [s * 0.62, 0.17, -0.93], 0.02, 0xb8bcc0);
        T.strut([s * 0.3, 0.1, 0.55], [s * 0.52, 0.12, 0.6], 0.02, 0xb8bcc0);
      }
      T.box(0.42, 0.06, 0.38, 0, 0.17, -0.25, BLACK); //                  the seat
      T.box(0.44, 0.42, 0.06, 0, 0.38, -0.47, BLACK, 0.32);
      for (const s of [1, -1]) T.box(0.06, 0.2, 0.36, s * 0.22, 0.26, -0.3, BLACK);
      T.box(0.24, 0.24, 0.3, -0.42, 0.28, -0.58, 0x8a9097); //            engine
      T.cyl(0.04, 0.04, 0.4, 8, -0.42, 0.33, -0.86, 0x55585c, 0, 0);
      T.strut([0, 0.14, 0.62], [0, 0.44, 0.27], 0.018, 0x55585c); //       column
      T.cyl(0.13, 0.13, 0.03, 14, 0, 0.47, 0.24, BLACK, -0.85);
      return {
        wheels: [[0.13, 0.13, 0.52, 0.6, true, 'kart'], [0.13, 0.13, -0.52, 0.6, true, 'kart'], [0.15, 0.2, 0.56, -0.6, false, 'kart'], [0.15, 0.2, -0.56, -0.6, false, 'kart']],
        head: [[0.2, 0.2, 0.95, 0.08, 0.05], [-0.2, 0.2, 0.95, 0.08, 0.05]],
        tail: [[0, 0.3, -0.98, 0.12, 0.06]],
        seat: [0, 0.3, -0.25],
        open: true,
      };
    },

    // The rubbish lorry: a flat-fronted cab, the compactor body, side lockers, the sloped tailgate
    // with hazard chevrons, a bin lifter at the back (its own mesh), two amber beacons.
    bintruck(P, T, Gl) {
      // The cab, hollow behind its glass: the band under the windows, the roof, walls round the side
      // windows, the windscreen pillars, the back wall; inside, the dash, the wheel, the driver's seat and
      // the crew bench.
      P.slab([[2.0, 1.15], [4.3, 1.15], [4.308, 1.62], [2.0, 1.62]], -1.24, 1.24, WHITE, 'zy');
      P.slab([[2.0, 2.78], [4.329, 2.78], [4.33, 2.85], [4.15, 2.97], [2.0, 2.97]], -1.24, 1.24, WHITE, 'zy');
      for (const s of [1, -1]) {
        P.box(0.05, 1.16, 0.16, s * 1.215, 2.2, 4.23, WHITE);
        P.box(0.05, 1.16, 0.85, s * 1.215, 2.2, 2.425, WHITE);
        P.box(0.05, 0.235, 1.3, s * 1.215, 1.7375, 3.5, WHITE);
        P.box(0.05, 0.075, 1.3, s * 1.215, 2.7425, 3.5, WHITE);
        P.box(0.09, 1.16, 0.08, s * 1.195, 2.2, 4.29, WHITE);
      }
      P.box(2.48, 1.16, 0.06, 0, 2.2, 2.03, WHITE);
      T.box(2.3, 0.02, 2.2, 0, 1.63, 3.15, 0x2a2c30);
      T.box(2.3, 0.3, 0.32, 0, 1.78, 4.12, 0x1c1d20);
      T.cyl(0.2, 0.2, 0.03, 14, 0.6, 2.08, 3.86, BLACK, -0.95);
      T.strut([0.6, 1.85, 4.05], [0.6, 2.07, 3.87], 0.03, BLACK);
      for (const [x, w] of [[0.6, 0.55], [-0.45, 1.05]]) {
        T.box(w, 0.12, 0.5, x, 1.8, 3.35, 0x2a2c30);
        T.box(w, 0.6, 0.1, x, 2.12, 3.07, 0x2a2c30, 0.12);
      }
      P.box(2.48, 0.8, 1.5, 0, 0.75, 3.55, WHITE); //                      the cab's front, below the windscreen
      P.slab([[-4.0, 1.18], [1.95, 1.18], [1.95, 2.75], [-4.0, 2.75]], -1.22, 1.22, WHITE, 'zy');
      // The compactor body's rounded top, and the ribs down its sides.
      P.lathe([[0, -3.98], [1, -3.98], [1, 1.93], [0, 1.93]], 20, 0, 2.75, 0, WHITE, 1.22, 0.62);
      for (let z = -3.6; z < 1.8; z += 0.6) for (const s of [1, -1]) P.box(0.06, 1.5, 0.1, s * 1.235, 2.05, z, WHITE);
      P.slab([[-4.38, 0.55], [-3.96, 0.55], [-3.96, 3.25], [-4.16, 3.12], [-4.42, 1.5]], -1.2, 1.2, WHITE, 'zy');
      wells(T, [[2.25, 1.2], [-2.25, 1.2]], 0.35, 1.17, 0.6, 1.2);
      T.box(2.52, 0.62, 2.9, 0, 0.86, 0.0, 0x8a9097); //                  side lockers
      for (let i = 0; i < 4; i++) T.box(2.53, 0.02, 2.8, 0, 0.66 + i * 0.13, 0.0, 0x6a7077);
      T.box(2.45, 0.3, 0.12, 0, 0.5, 4.36, 0x2b2d30); //                   bumper
      T.box(2.0, 0.5, 0.04, 0, 1.05, 4.32, 0x1c1d20); //                   grille
      // Livery: a green band along the body, a white pinstripe.
      T.box(2.45, 0.42, 5.95, 0, 1.6, -1.03, 0x2a6a3a);
      T.box(2.452, 0.05, 5.95, 0, 1.86, -1.03, WHITE);
      T.box(2.5, 0.2, 2.35, 0, 1.25, 3.16, 0x2a6a3a);
      // Chevrons across the tailgate's foot, steps and grab rails for the crew.
      T.box(2.1, 0.5, 0.12, 0, 1.28, -4.38, 0x0d0e10); //                  the loading mouth
      for (let i = 0; i < 8; i++) T.box(0.26, 0.2, 0.04, -0.91 + i * 0.26, 0.66, -4.42, i % 2 ? 0xf2c500 : BLACK);
      for (const s of [1, -1]) {
        T.box(0.5, 0.05, 0.3, s * 0.85, 0.53, -4.5, 0x8a9097); //             crew steps, hung off the tailgate's foot
        T.strut([s * 1.12, 1.0, -4.2], [s * 1.12, 2.3, -4.05], 0.025, CHROME);
      }
      // Glass: the windscreen, the cab's side windows (both sides, one box).
      Gl.box(2.3, 1.15, 0.04, 0, 2.2, 4.32, 0xffffff);
      for (const s of [1, -1]) Gl.box(0.03, 0.85, 1.3, s * 1.235, 2.28, 3.5, 0xffffff);
      for (const s of [1, -1]) {
        T.strut([s * 1.12, 2.7, 4.2], [s * 1.42, 2.55, 4.4], 0.03, BLACK);
        T.box(0.08, 0.38, 0.18, s * 1.44, 2.4, 4.4, BLACK); // (the stalk ends inside it)
      }
      // The bin lifter: a frame with two combs, pivoting at the back of the hopper.
      const lift = kit();
      lift.box(1.7, 0.1, 0.12, 0, 0, 0, 0x55585c);
      for (const s of [1, -1]) {
        lift.box(0.08, 0.5, 0.08, s * 0.8, 0.22, 0, 0x55585c);
        lift.box(0.5, 0.12, 0.08, s * 0.45, -0.18, -0.06, 0x8a9097);
      }
      // A wheelie bin it tips (shown while it works).
      const bin = kit();
      bin.box(0.58, 0.95, 0.68, 0, 0.0, 0, 0x2a6a3a);
      bin.box(0.62, 0.05, 0.72, 0, 0.5, 0, 0x1f4f2a);
      return {
        sign: 'bins',
        lifter: lift.geometry(),
        bin: bin.geometry(),
        beacons: [[0.7, 3.04, 3.9], [-0.7, 3.04, 3.9]],
        seeThrough: true,
        wheels: [[0.52, 0.32, 1.0, 2.25, true, 'truck'], [0.52, 0.32, -1.0, 2.25, true, 'truck'], [0.52, 0.56, 0.92, -2.25, false, 'truck'], [0.52, 0.56, -0.92, -2.25, false, 'truck']],
        head: [[0.95, 0.85, 4.37, 0.3, 0.18], [-0.95, 0.85, 4.37, 0.3, 0.18]],
        tail: [[1.05, 0.95, -4.44, 0.2, 0.32], [-1.05, 0.95, -4.44, 0.2, 0.32]],
        seat: [0.6, 1.75, 3.5],
      };
    },

    // The tractor: a long bonnet, the exhaust stack, big rear wheels under round mudguards, an
    // open cab (a frame and a roof), a seat and a big steering wheel.
    tractor(P, T) {
      T.box(0.7, 0.45, 3.5, 0, 0.78, 0.15, DARK); //                       chassis and engine block
      P.slab([[0.0, 0.98], [1.98, 0.98], [2.04, 1.18], [1.98, 1.56], [0.0, 1.64]], -0.43, 0.43, WHITE, 'zy');
      T.box(0.8, 0.5, 0.04, 0, 1.26, 2.03, 0x9aa0a6); //                  grille
      for (let i = 0; i < 5; i++) T.box(0.74, 0.03, 0.05, 0, 1.08 + i * 0.09, 2.04, 0x3a3d42);
      T.box(0.95, 0.3, 0.28, 0, 0.74, 2.12, DARK); //                      front weights
      T.cyl(0.08, 0.08, 1.4, 8, 0, 0.46, 1.2, DARK, 0, HALF); //            front axle
      T.cyl(0.06, 0.06, 1.25, 8, 0.3, 2.15, 1.3, DARK, -HALF); //           exhaust stack
      T.cyl(0.08, 0.06, 0.08, 8, 0.3, 2.8, 1.3, 0x55585c, -HALF);
      // Mudguards over the rear wheels: an arc of panels, and the platform between.
      for (const s of [1, -1]) {
        for (let i = 0; i < 7; i++) {
          const a = 0.2 + (i / 6) * (Math.PI - 0.4);
          P.box(0.56, 0.04, 0.42, s * 0.84, 0.8 + 0.95 * Math.sin(a), -1.2 + 0.95 * Math.cos(a), WHITE, HALF - a);
        }
      }
      T.box(1.2, 0.06, 1.3, 0, 1.3, -0.8, DARK);
      // The open cab: four posts and a white roof, with work lamps.
      for (const [x, z0, z1] of [[0.66, -0.15, -0.22], [-0.66, -0.15, -0.22], [0.66, -1.62, -1.56], [-0.66, -1.62, -1.56]]) T.strut([x, 1.3, z0], [x, 2.76, z1], 0.035, BLACK);
      T.box(1.55, 0.08, 1.65, 0, 2.8, -0.9, 0xeceae4);
      T.box(0.5, 0.1, 0.45, 0, 1.45, -0.85, BLACK); //                     seat
      T.box(0.5, 0.5, 0.08, 0, 1.75, -1.1, BLACK, 0.15);
      T.strut([0, 1.32, -0.08], [0, 1.76, -0.38], 0.03, BLACK); //          column
      T.cyl(0.2, 0.2, 0.03, 16, 0, 1.8, -0.42, BLACK, -0.75);
      // The three-point linkage at the back.
      for (const s of [1, -1]) T.strut([s * 0.3, 0.75, -1.7], [s * 0.38, 0.55, -2.1], 0.04, DARK);
      T.strut([0, 1.05, -1.75], [0, 0.95, -2.1], 0.04, DARK);
      T.box(0.9, 0.08, 0.08, 0, 0.55, -2.1, DARK);
      return {
        wheels: [[0.46, 0.28, 0.72, 1.2, true, 'tractor'], [0.46, 0.28, -0.72, 1.2, true, 'tractor'], [0.8, 0.46, 0.84, -1.2, false, 'tractor'], [0.8, 0.46, -0.84, -1.2, false, 'tractor']],
        head: [[0.24, 1.36, 2.06, 0.14, 0.1], [-0.24, 1.36, 2.06, 0.14, 0.1], [0.55, 2.86, -0.1, 0.14, 0.1], [-0.55, 2.86, -0.1, 0.14, 0.1]],
        tail: [[0.66, 1.5, -1.66, 0.1, 0.12], [-0.66, 1.5, -1.66, 0.1, 0.12]],
        seat: [0, 1.5, -0.85],
        open: true,
      };
    },
  };

  // Lettering, one canvas per kind for every vehicle of it: the ice-cream van's name down both
  // sides and ICE CREAM over the cab; the rubbish lorry's CITY CLEANSING and its leaf.
  const SIGNS = {};
  function signMaterial(kind) {
    if (SIGNS[kind]) return SIGNS[kind];
    const c = document.createElement('canvas');
    c.width = kind === 'ices' ? 512 : 1024; // (the bin lorry's panel is 4:1 on the truck: drawn at that shape, the ring is round)
    c.height = 256;
    const g = c.getContext('2d');
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    if (kind === 'ices') {
      g.fillStyle = '#fdfbf6';
      g.fillRect(0, 0, 512, 256);
      const SPR = ['#ff4f7a', '#5ab8ff', '#ffd23a', '#7ad65a', '#b07aff'];
      for (let i = 0; i < 70; i++) {
        g.fillStyle = SPR[i % 5];
        g.save();
        g.translate((i * 97) % 512, ((i * 61) % 118) + 4);
        g.rotate(i);
        g.fillRect(-7, -2, 14, 4);
        g.restore();
      }
      g.font = 'italic bold 84px "Trebuchet MS", "Segoe UI", sans-serif';
      g.lineWidth = 14;
      g.strokeStyle = '#ffffff';
      g.strokeText('Sundae Van', 256, 64);
      g.fillStyle = '#e8487e';
      g.fillText('Sundae Van', 256, 64);
      g.fillStyle = '#3aa6a0';
      g.fillRect(0, 128, 512, 128);
      g.font = 'bold 86px "Trebuchet MS", "Segoe UI", sans-serif';
      g.fillStyle = '#fff6c8';
      g.fillText('ICE CREAM', 256, 194);
    } else {
      // A green panel: a white leaf in a ring, CITY CLEANSING, and the slogan underneath (each line
      // fitted to the space right of the ring, so the ring never runs into the C).
      g.fillStyle = '#2a6a3a';
      g.fillRect(0, 0, 1024, 256);
      g.strokeStyle = '#ffffff';
      g.lineWidth = 11;
      g.beginPath();
      g.arc(120, 128, 78, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.moveTo(90, 174);
      g.quadraticCurveTo(76, 76, 162, 70);
      g.quadraticCurveTo(168, 158, 90, 174);
      g.fill();
      g.fillStyle = '#2a6a3a';
      g.fillRect(94, 122, 54, 6);
      const fit = (text, px, style, maxW, x, y, col) => {
        let size = px;
        g.font = style + ' ' + size + 'px "Trebuchet MS", "Segoe UI", sans-serif';
        while (g.measureText(text).width > maxW && size > 20) {
          size -= 2;
          g.font = style + ' ' + size + 'px "Trebuchet MS", "Segoe UI", sans-serif';
        }
        g.fillStyle = col;
        g.fillText(text, x, y);
      };
      fit('CITY CLEANSING', 92, 'bold', 740, 610, 100, '#ffffff');
      fit('Keep Vicehaven tidy', 52, 'italic', 600, 610, 176, '#d8f0c8');
    }
    const tex = new THREE.CanvasTexture(c);
    if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = VH.Signs ? VH.Signs.aniso() : 4;
    SIGNS[kind] = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, metalness: 0.05 });
    return SIGNS[kind];
  }
  const SIGN_GEO = {};
  function signGeo(kind) {
    if (SIGN_GEO[kind]) return SIGN_GEO[kind];
    const pos = [];
    const nor = [];
    const uv = [];
    const quad = (p0, p1, p2, p3, n, v0, v1) => {
      for (const [p, u, v] of [[p0, 0, v0], [p1, 1, v0], [p2, 1, v1], [p0, 0, v0], [p2, 1, v1], [p3, 0, v1]]) {
        pos.push(p[0], p[1], p[2]);
        nor.push(n[0], n[1], n[2]);
        uv.push(u, v);
      }
    };
    // Down both sides: the left (+X) reads along -Z, the right (-X) along +Z.
    const sides = (x, y0, y1, zf, zr, v0, v1) => {
      quad([x, y0, zf], [x, y0, zr], [x, y1, zr], [x, y1, zf], [1, 0, 0], v0, v1);
      quad([-x, y0, zr], [-x, y0, zf], [-x, y1, zf], [-x, y1, zr], [-1, 0, 0], v0, v1);
    };
    if (kind === 'ices') {
      sides(1.071, 2.5, 2.84, -0.15, -2.65, 0.5, 1);
      quad([-0.8, 2.3, 1.012], [0.8, 2.3, 1.012], [0.8, 2.7, 1.012], [-0.8, 2.7, 1.012], [0, 0, 1], 0, 0.5); // ICE CREAM over the cab
    } else {
      sides(1.272, 1.94, 2.84, 0.9, -2.7, 0, 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    SIGN_GEO[kind] = g;
    return g;
  }

  /** Build a kit model of a type. */
  function buildModel(type, spec, opts) {
    const m = new FleetModel(type, spec, opts);
    const G = geoFor(type);
    m.paintMesh = m.mesh(G.paint, m.paint);
    m.mesh(G.trim, mats().trim);
    if (G.glass.attributes.position.count) m.mesh(G.glass, G.seeThrough ? mats().glassSee : mats().glass).castShadow = false;
    for (const w of G.wheels) m.wheel(w[0], w[1], w[2], w[3], w[4], w[5]);
    m.head = m.lamps(G.head, 0.2, 0.12, mats().headOff, m.anchors.headlights);
    m.tail = m.lamps(G.tail, 0.2, 0.12, mats().tailOff, m.anchors.taillights);
    m.anchors.driverSeat.set(G.seat[0], G.seat[1], G.seat[2]);
    if (G.open) m.seat(type);
    if (G.doors) {
      m.doors = G.doors.map((g) => m.mesh(g, mats().trim));
      m.doorOpen = 0;
    }
    if (G.sign) m.mesh(signGeo(G.sign), signMaterial(G.sign)).castShadow = false;
    if (G.lifter) {
      m.lifter = new THREE.Group();
      m.lifter.position.set(0, 1.0, -4.45);
      m.body.add(m.lifter);
      m.mesh(G.lifter, mats().trim, m.lifter);
      m.bin = m.mesh(G.bin, mats().trim, m.lifter);
      m.bin.position.set(0, 0.35, -0.42);
      m.bin.visible = false;
    }
    if (G.beacons) {
      const k = kit();
      for (const [x, y, z] of G.beacons) k.sphere(0.12, 1, 0.8, 1, x, y, z, 0xffffff, 10, 6);
      m.beacon = m.mesh(k.geometry(), mats().lampOff);
      m.beacon.castShadow = false;
    }
    m.setDamage(0);
    return m;
  }

  // --------------------------------------------------------------- traffic
  // A share of each district's traffic is one of these (on top of the 4.0 districts'
  // own mixes, which already hold buses and tractors): buses on the busy streets,
  // limos round the hotels, the Peregrine only where the money is, ice-cream vans
  // by the beach and the parks, rubbish lorries on the suburbs' morning rounds.
  const TRAFFIC = {
    downtown: [0.12, [['bus', 34], ['limo', 22], ['torrent', 22], ['bintruck', 10], ['peregrine', 2]]],
    oldmarket: [0.11, [['bus', 40], ['torrent', 22], ['bintruck', 14], ['icecream', 5]]],
    palmcrescent: [0.1, [['bus', 26], ['torrent', 26], ['bintruck', 24], ['icecream', 6]]],
    harborpoint: [0.08, [['torrent', 30], ['bintruck', 20], ['bus', 20]]],
    saltmarsh: [0.07, [['torrent', 30], ['bintruck', 24], ['bus', 10]]],
    crestline: [0.12, [['limo', 22], ['peregrine', 12], ['torrent', 18], ['bintruck', 22]]],
    northgate: [0.07, [['bus', 30], ['torrent', 30], ['bintruck', 16]]],
    airport: [0.08, [['bus', 40], ['limo', 26]]],
    sandpiper: [0.12, [['icecream', 26], ['bus', 26], ['torrent', 24]]],
    vistaverde: [0.12, [['bintruck', 34], ['bus', 22], ['icecream', 14], ['torrent', 14]]],
    ironside: [0.1, [['torrent', 40], ['bintruck', 18], ['bus', 12]]],
    thebowl: [0.1, [['bus', 30], ['torrent', 30], ['icecream', 10]]],
    halcyon: [0.1, [['bus', 40], ['torrent', 16], ['icecream', 8]]],
    coralmarina: [0.1, [['limo', 30], ['peregrine', 5], ['torrent', 16]]],
    neonstrand: [0.13, [['limo', 34], ['bus', 18], ['torrent', 16], ['peregrine', 3]]],
    oldpaloma: [0.1, [['bus', 24], ['icecream', 14], ['torrent', 14]]],
    palomaheights: [0.14, [['limo', 30], ['peregrine', 16], ['torrent', 12]]],
    palomacove: [0.08, [['icecream', 22], ['torrent', 20]]],
    lantern: [0.08, [['bintruck', 30], ['icecream', 14], ['torrent', 14]]],
    southgate: [0.06, [['torrent', 24], ['bintruck', 12]]],
    gateway: [0.05, [['torrent', 20], ['bus', 10]]],
    haverly: [0.03, [['torrent', 10]]],
    redwater: [0.05, [['torrent', 14], ['bintruck', 6]]],
    cindercreek: [0.07, [['torrent', 30], ['bintruck', 10]]],
    sunreel: [0.06, [['limo', 20], ['torrent', 20]]],
    fort: [0, []],
    bay: [0, []],
  };
  const TRAFFIC_ANY = [0.05, [['torrent', 40], ['bus', 30], ['bintruck', 8]]];
  // Kerbside: muscle cars anywhere, limos and the Peregrine where the hotels and the
  // big houses are, an ice-cream van by the beach. (Long ones keep the spots either side clear.)
  const PARKED = {
    neonstrand: [0.09, [['limo', 40], ['torrent', 40], ['peregrine', 5]]],
    downtown: [0.06, [['limo', 30], ['torrent', 50]]],
    coralmarina: [0.08, [['limo', 30], ['torrent', 30], ['peregrine', 8]]],
    palomaheights: [0.1, [['peregrine', 22], ['limo', 30], ['torrent', 20]]],
    crestline: [0.08, [['peregrine', 14], ['limo', 20], ['torrent', 30]]],
    sandpiper: [0.07, [['icecream', 30], ['torrent', 40]]],
    palomacove: [0.06, [['icecream', 30], ['torrent', 30]]],
    ironside: [0.06, [['torrent', 1]]],
  };
  const PARKED_ANY = [0.035, [['torrent', 1]]];
  const LONG = { limo: 8.2, icecream: 5.8 };

  /** Weighted pick from [[type, weight]], skipping what's out of hours (the bin round is a morning job, ices a daytime one). */
  function pickType(list, r) {
    const h = game && game.environment ? game.environment.hours : 12;
    let total = 0;
    for (const [id, w] of list) if (inHours(id, h)) total += w;
    if (total <= 0) return null;
    let x = r * total;
    for (const [id, w] of list) {
      if (!inHours(id, h)) continue;
      x -= w;
      if (x <= 0) return id;
    }
    return null;
  }
  function inHours(id, h) {
    if (id === 'bintruck') return h >= 5.5 && h < 12.5;
    if (id === 'icecream') return h >= 9 && h < 20.5;
    return true;
  }

  // --------------------------------------------------------------- the jingle
  // An original little tune for the ice-cream van (semitones above C5, beats): a music box
  // through a tinny speaker.
  const TUNE = [[7, 1], [12, 1], [11, 1], [12, 1], [9, 1], [7, 1], [4, 2], [5, 1], [9, 1], [7, 1], [5, 1], [4, 1], [2, 1], [0, 2]];
  function playJingle(v) {
    const a = game && game.audio;
    if (!a || !a.ready || !a.ctx || !a._tone) return 0;
    const cam = game.renderer.camera.position;
    const inside = game.player.vehicle === v;
    const dx = v.renderPos.x - cam.x;
    const dz = v.renderPos.z - cam.z;
    const d = Math.hypot(dx, dz);
    if (!inside && d > 90) return 0;
    const g = inside ? 0.16 : 0.2 * Math.pow(clamp(1 - d / 90, 0, 1), 2);
    // Pan: the camera's right is (cos yaw, -sin yaw) for a camera looking along (sin yaw, cos yaw) ... from its matrix.
    const e = game.renderer.camera.matrixWorld.elements;
    const pan = inside || d < 0.1 ? 0 : clamp((dx * e[0] + dz * e[2]) / d, -1, 1) * 0.8;
    const beat = 0.17;
    let t = a.ctx.currentTime + 0.03;
    try {
      for (const [n, b] of TUNE) {
        const f = 523.25 * Math.pow(2, n / 12);
        a._tone({ t, wave: 'triangle', freq: f, attack: 0.004, peak: g, decay: beat * b * 0.95, pan, lowpass: 3200 });
        a._tone({ t, wave: 'square', freq: f * 2, attack: 0.003, peak: g * 0.18, decay: beat * b * 0.5, pan, lowpass: 2600 });
        t += beat * b;
      }
    } catch (err) {
      return 0;
    }
    return TUNE.reduce((s, x) => s + x[1], 0) * beat;
  }

  // ----------------------------------------------------------------- crushing
  /** Can the monster truck drive over this one (a car, a bike: not a van, a bus, a lorry or another monster)? */
  const CLIMB = 2.1; // the tallest roof its tyres climb (m)
  function crushable(o) {
    return o.kind === 'car' && !o.removed && o.spec && !o.spec.crush && (o.spec.height || 2) < CLIMB && o.mass < 3500;
  }
  /** A car's roof line under (lx, lz) in its own frame: bonnet and boot low, the roof in the middle. */
  function roofAt(o, lz) {
    const t = clamp(lz / Math.max(0.5, o.hz), -1, 1);
    const lying = o.fallen ? 1 - 0.45 * o.fallen : 1; // (a bike on its side is lower)
    return o.pos.y + (o.spec.height || 1.4) * (o._flat || 1) * lying * (0.62 + 0.38 * (1 - t * t));
  }
  // What of the monster truck touches a car it drives over, in its own frame (shapes.monster):
  // the tyres (a point a little ahead of each hub, as wide as the tread), and between them the
  // axles and diffs (which lift their pair of wheels) and the frame rails (which lift the body).
  // [x, z, clearance above the ground, reach, first wheel of the axle (-1: the frame)]
  const TYRE_LEAD = 0.5; // (so a tyre reaches a car just before the bumper does)
  const CONTACTS = [];
  for (const [z, w] of [[1.65, 0], [-1.65, 2]]) for (const x of [-0.9, -0.45, 0, 0.45, 0.9]) CONTACTS.push([x, z, x ? 0.74 : 0.62, 0.14, w]);
  for (const z of [0.95, 0, -0.95]) for (const x of [0.52, -0.52]) CONTACTS.push([x, z, 0.97, 0.1, -1]);
  /** Squash a car under the wheels: flatter, and a dent's worth of damage the first time. */
  function squash(mon, o, dt) {
    if (o._sqN === mon._crushN) return; // (once a step, however many tyres and axles are on it)
    o._sqN = mon._crushN;
    const f0 = o._flat || 1;
    const f = Math.max(0.42, f0 - dt * 2.2);
    if (f === f0) return;
    o._flat = f;
    if (o.model && o.model.body) o.model.body.scale.y = f;
    o.height = (o.spec.height || 1.4) * f;
    o.wake();
    if (f0 > 0.85 && f <= 0.85) {
      const src = mon.driver === 'player' ? 'player' : mon;
      // A rider is thrown clear rather than flattened with the bike.
      if (o.isBike && o.crash) o.crash(Math.max(14, o.spec.throwAt || 0), mon);
      if (o.driver === 'ai') {
        // Whoever was driving it has had enough.
        o.controller = null;
        o.driver = null;
        o.role = o.role === 'traffic' ? 'abandoned' : o.role;
      }
      mon.sys._impact(mon, o, 7, o.pos.x, o.pos.y + 1, o.pos.z, 0, 0, 0);
      o.damage(o.wrecked ? 0 : 420, src, 'crash');
      VH.events.emit('vehicle:crushed', { v: mon, other: o });
    }
  }

  // ------------------------------------------------------- bus passengers
  /** Walk to a bus's front door and get on (gone), unless it leaves first. */
  function boarding(crowd, bus, door) {
    const t0 = game.time;
    return {
      update(ag) {
        const dx = door.x - ag.pos.x;
        const dz = door.z - ag.pos.z;
        const d = Math.hypot(dx, dz);
        ag.heading = Math.atan2(dx, dz);
        ag.moveSpeed = d > 3 ? 1.9 : 1.3;
        ag.anim.phone = 0;
        if (d < 0.7 || bus.removed || bus._dwell <= 0 || game.time - t0 > 9) {
          if (d < 2.5 && !bus.removed) crowd.remove(ag);
          else ag.brain = null;
        }
      },
    };
  }
  /** Wait at a stop for the next bus: stand facing the road (some on their phones). */
  function waiting(stop, spot) {
    return {
      stop,
      spot,
      update(ag, dt) {
        // Knocked down or frightened: off they go like anyone else.
        if (ag.state === 'flee' || ag.health < ag.maxHealth) {
          ag.brain = null;
          ag.anim.phone = 0;
          return;
        }
        const dx = spot.x - ag.pos.x;
        const dz = spot.z - ag.pos.z;
        if (dx * dx + dz * dz > 0.09) {
          ag.heading = Math.atan2(dx, dz);
          ag.moveSpeed = 1.1;
        } else {
          ag.moveSpeed = 0;
          ag.heading = VH.math.dampAngle(ag.heading, stop.yaw, 3, dt);
          ag.anim.phone = ag.id % 3 === 0 ? 1 : 0;
        }
      },
      expired(ag, d) {
        return d > 150;
      },
    };
  }

  // ------------------------------------------------------------- the class
  const _s = new THREE.Vector3();
  const _p = { x: 0, z: 0 };

  function register() {
    if (!VH.Vehicle || !VH.CarModels) return;
    const T = VH.CarModels.TYPES;
    for (const id of KIT_TYPES) T[id] = Object.assign({ id, kind: 'fleet', siren: null }, SPECS[id]);
    for (const id of Object.keys(OWN)) if (T[id]) Object.assign(T[id], { kind: 'fleet' }, OWN[id]);

    class FleetCar extends VH.Vehicle {
      constructor(system, typeId, opts) {
        super(system, typeId, opts);
        game = system.game;
        this.kind = 'car'; // (it drives, and counts, like any car)
        this.fleet = true;
        const s = this.spec;
        if (s.top) this.topSpeed = s.top;
        if (s.accelG) this.accelG = s.accelG;
        if (s.tune) this.tune = s.tune;
        if (s.camNear) this.camNear = s.camNear;
        this._flat = 1;
        this._t = Math.random() * 10;
        this._stopCD = 4 + Math.random() * 6; //  bus / bin lorry: seconds before the next stop can begin
        this._jayCD = 0; //    Jay's bus: seconds before he can pick up at a stop again
        this._dwell = 0; //    seconds left at a stop
        this._jingleT = 0; //  seconds of jingle still playing
        this._hornWas = false;
        this._lift = 0; //     the bin lifter, 0 down .. 1 tipped
        this._crushG = [0, 0, 0, 0];
        if (s.crush) this.voiceRange = 90;
      }

      _buildModel(typeId, opts) {
        if (SPECS[typeId]) return buildModel(typeId, this.spec, opts || {});
        return super._buildModel(typeId, opts);
      }

      createEngineVoice(audio) {
        const v = VOICES[this.spec.voice] || VOICES.van;
        return audio.createEngine({ kind: v.kind, cfg: v.cfg, player: this.driver === 'player' });
      }

      fixedUpdate(dt) {
        const s = this.spec;
        this._t += dt;
        if (this.driver === 'ai' && this.controller && !this.wrecked) {
          if (this.type === 'bus') this._busStop(dt);
          else if (this.type === 'bintruck') this._binRound(dt);
        } else if (this.driver === 'player' && this.type === 'bus') this._jayStop(dt);
        if (this.type === 'icecream') this._jingle(dt);
        // The monster truck steps up what would stop a car (kerbs, low walls, benches).
        const step0 = VH.Vehicle.STEP;
        if (s.step) VH.Vehicle.STEP = s.step;
        super.fixedUpdate(dt);
        VH.Vehicle.STEP = step0;
      }

      /** The ground under the wheels; the monster truck's include the roofs of the cars it's on (and squashes them). */
      _ground4() {
        super._ground4();
        if (!this.spec.crush || this.wrecked || (this.driver !== 'player' && this.speed < 0.5)) {
          if (this._crushG[0] || this._crushG[1] || this._crushG[2] || this._crushG[3]) this._crushG.fill(0);
          return;
        }
        const L = this.sys.list;
        const c = Math.cos(this.yaw);
        const sn = Math.sin(this.yaw);
        const reach = this.hz + 4;
        const rise = Math.max(0.02, Math.abs(this.vF) * (1 / 120) * 1.1);
        const lead = this.vF < -0.5 ? -TYRE_LEAD : TYRE_LEAD;
        const G = this._ground;
        const top = this._top || (this._top = [0, 0, 0, 0]);
        for (let i = 0; i < 4; i++) top[i] = G[i];
        let belly = 0;
        this._crushN = (this._crushN || 0) + 1;
        for (const o of L) {
          if (o === this || !crushable(o)) continue;
          const dx = o.pos.x - this.pos.x;
          const dz = o.pos.z - this.pos.z;
          if (dx * dx + dz * dz > reach * reach) continue;
          // The tyres climb onto it (a tread's width either side of the hub, the front of the tyre first).
          for (let i = 0; i < 4; i++) {
            const w = this._wheelPos[i];
            const wz = w.z + lead;
            const lo = o.worldToLocal(this.pos.x + w.x * c + wz * sn, this.pos.z - w.x * sn + wz * c, _p);
            if (Math.abs(lo.x) > o.hx + 0.42 || Math.abs(lo.z) > o.hz + 0.42) continue;
            const r = roofAt(o, lo.z);
            if (r > G[i] + 0.05 && r < this.pos.y + CLIMB) {
              o._crushT = this.sys.time;
              if (r > top[i]) top[i] = r;
              squash(this, o, 1 / 120);
            }
          }
          // One that fits between the tyres meets an axle or the frame: it rides up over it and
          // crushes it (rather than passing through it).
          for (const k of CONTACTS) {
            const lo = o.worldToLocal(this.pos.x + k[0] * c + k[1] * sn, this.pos.z - k[0] * sn + k[1] * c, _p);
            if (Math.abs(lo.x) > o.hx + k[3] || Math.abs(lo.z) > o.hz + k[3]) continue;
            const r = roofAt(o, lo.z);
            const j = k[4];
            const g = j < 0 ? (G[0] + G[1] + G[2] + G[3]) / 4 : (G[j] + G[j + 1]) / 2;
            const up = r - k[2] - g;
            if (up <= 0 || r - k[2] > this.pos.y + CLIMB) continue;
            o._crushT = this.sys.time;
            squash(this, o, 1 / 120);
            if (j < 0) belly = Math.max(belly, up);
            else for (let n = j; n < j + 2; n++) top[n] = Math.max(top[n], G[n] + up);
          }
        }
        let sum = 0;
        for (let i = 0; i < 4; i++) {
          // Climb onto a roof no steeper than a ramp; come off it at once (and drop).
          const want = Math.max(0, top[i] - G[i], belly);
          this._crushG[i] = want > this._crushG[i] ? Math.min(want, this._crushG[i] + rise) : want;
          G[i] += this._crushG[i];
          sum += G[i];
        }
        this._groundAvg = Math.max(this._groundAvg, sum / 4);
      }

      // ---- the bus: pull up at a stop, doors open, the people waiting get on
      _busStop(dt) {
        const ctl = this.controller;
        if (this._dwell > 0) {
          this._dwell -= dt;
          ctl.state = 'shaken';
          ctl._stateT = 0.3;
          if (this._dwell <= 0) {
            ctl.state = 'drive';
            ctl.maxSpeed = null;
            this._stopCD = 28;
            this._stop = null;
          }
          return;
        }
        this._stopCD -= dt;
        if (this._stopCD > 0) return;
        if (!this._stop) {
          // Look for a stop on the kerb side, up to 45 m ahead (four times a second).
          if ((this._seek = (this._seek || 0) - dt) > 0) return;
          this._seek = 0.25;
          const st = Fleet.inst && Fleet.inst.stopNear(this, 45);
          if (!st) return;
          this._stop = st;
        }
        const lo = this.worldToLocal(this._stop.x, this._stop.z, _p);
        const dist = lo.z - 4.6; // (the front door level with the stop)
        if (dist < -2.5 || Math.abs(lo.x) > 9) {
          // Missed it (a turn, a blocked lane): on to the next.
          this._stop = null;
          ctl.maxSpeed = null;
          this._stopCD = 6;
          return;
        }
        ctl.maxSpeed = clamp(dist * 0.6, 1.2, 14);
        if (dist < 1.2 || (dist < 4 && this.speed < 0.6)) {
          this._dwell = 7;
          if (Fleet.inst) Fleet.inst.board(this, this._stop);
        }
      }

      /** Jay at the wheel of a bus: stop by a stop and the doors open for whoever's waiting. */
      _jayStop(dt) {
        if (this._dwell > 0) this._dwell -= dt;
        if (this._dwell > 0 || (this._jayCD -= dt) > 0 || this.speed > 0.4) return;
        this._jayCD = 0.5;
        const fl = Fleet.inst;
        if (!fl) return;
        for (const st of fl.stops()) {
          if (Math.abs(st.x - this.pos.x) > 14 || Math.abs(st.z - this.pos.z) > 14) continue;
          const lo = this.worldToLocal(st.x, st.z, _p);
          if (lo.x < -7 || lo.x > -1 || Math.abs(lo.z - 4.6) > 5) continue;
          this._dwell = 6;
          this._jayCD = 14;
          const n = fl.board(this, st);
          // A fare each for whoever gets on.
          if (n > 0) {
            game.giveMoney(n * FARE, 'bus');
            if (game.hud) game.hud.showToast(n === 1 ? 'One passenger on: $' + FARE + ' fare.' : n + ' passengers on: $' + n * FARE + ' in fares.');
          } else if (game.hud) game.hud.showToast('Nobody waiting at this stop.');
          VH.events.emit('bus:stop', { v: this, stop: st, boarded: n });
          return;
        }
      }

      // ---- the rubbish lorry: every so often it stops and tips a bin
      _binRound(dt) {
        const ctl = this.controller;
        if (this._dwell > 0) {
          this._dwell -= dt;
          ctl.state = 'shaken';
          ctl._stateT = 0.3;
          if (this._dwell <= 0) {
            ctl.state = 'drive';
            this._stopCD = 9 + Math.random() * 8;
          }
          return;
        }
        this._stopCD -= dt;
        if (this._stopCD > 0 || this.speed > 9) return;
        const d = game.world && game.world.districtAt ? game.world.districtAt(this.pos.x, this.pos.z) : null;
        if (d && (d.id === 'downtown' || d.id === 'airport' || d.id === 'fort')) return;
        if (ctl._gapAhead < 12) return; // (not in a queue)
        this._dwell = 6.5;
      }

      // ---- the ice-cream van: the horn plays the jingle; a working van plays it now and then
      _jingle(dt) {
        if (this._jingleT > 0) this._jingleT -= dt;
        if (this.driver === 'player') {
          const press = !!this.horn;
          if (press && !this._hornWas && this._jingleT <= 0 && !this.wrecked) {
            this._jingleT = playJingle(this) || 0.5;
            VH.events.emit('vehicle:jingle', { v: this });
          }
          this._hornWas = press;
          this.horn = false; // (no honk: the jingle is the horn)
          return;
        }
        this._hornWas = false;
        if (this.wrecked || this._jingleT > 0 || !game.player) return;
        // On the move with a driver, or parked at its pitch, every 20-30 s when Jay's about.
        if (this.driver === 'ai' || this.fixedSpot) {
          if ((this._nextJ = (this._nextJ === undefined ? Math.random() * 8 : this._nextJ) - dt) > 0) return;
          this._nextJ = 20 + Math.random() * 10;
          const P = game.player.pos;
          if (Math.hypot(P.x - this.pos.x, P.z - this.pos.z) < 70) this._jingleT = playJingle(this);
        }
      }

      updateVisual(dt, alpha, night) {
        super.updateVisual(dt, alpha, night);
        const m = this.model;
        if (m.driverFig) m.driverFig.visible = this.driver === 'ai' && !this.wrecked;
        if (m.doors) {
          // The bus doors: open at a stop, and while Jay gets in or out.
          const e = this.sys.entering;
          if (this._wasJay && this.driver !== 'player') this._doorHold = 1.6;
          this._wasJay = this.driver === 'player';
          if (this._doorHold > 0) this._doorHold -= dt;
          const want = (this._dwell > 0.6 || (e && e.v === this) || this._doorHold > 0) && !this.wrecked ? 1 : 0;
          m.doorOpen += clamp(want - m.doorOpen, -dt * 2.2, dt * 2.2);
          const k = smoothstep(0, 1, m.doorOpen);
          m.doors[0].position.set(-0.1 * Math.min(1, k * 3), 0, 0.5 * k);
          m.doors[1].position.set(-0.1 * Math.min(1, k * 3), 0, -0.5 * k);
        }
        if (m.lifter) {
          // The bin lifter: up, tip, down, while the lorry's stopped on its round.
          const working = this._dwell > 0 && this._dwell < 5.6;
          const ph = working ? 1 - (this._dwell - 0.4) / 5.2 : 0;
          const want = working ? Math.sin(clamp(ph, 0, 1) * Math.PI) : 0;
          this._lift += clamp(want - this._lift, -dt * 1.5, dt * 1.5);
          m.lifter.rotation.x = -this._lift * 2.1;
          m.lifter.position.y = 1.0 + this._lift * 1.5;
          m.bin.visible = working || this._lift > 0.02;
          m.setBeacon(!this.wrecked && (this.driver === 'ai' || (this.driver === 'player' && this.lightsOn)) ? this._t : null);
        }
      }

      _syncModel(alpha) {
        super._syncModel(alpha);
        const m = this.model;
        const s = this.spec;
        // Wheels of different sizes turn at their own rates (the tractor's, the kart's).
        if (m instanceof FleetModel) for (const w of m.wheels) w.spin.rotation.x = (this.wheelSpin * this.wheelRadius) / w.radius;
        // The limo wallows: more body roll and pitch than its springs would give a saloon.
        if (s.roll) {
          m.body.rotation.z += this._visRoll * (s.roll - 1);
          m.body.rotation.x += this._visPitch * (s.roll - 1) * 0.5;
        }
      }

      /** Jay on an open seat (the kart, the tractor): on show, hands on the wheel. In a cab he's out of sight. */
      poseRider(p, dt, lookPitch) {
        const m = this.model;
        const root = p.model.root;
        if (!m.seatAnchor) {
          root.visible = false;
          return;
        }
        m.root.updateMatrixWorld(true);
        m.seatAnchor.matrixWorld.decompose(root.position, root.quaternion, _s);
        root.visible = true;
        const R = seatPose(this.type).jay;
        const P = this._pose || (this._pose = Object.assign({}, R));
        const st = clamp(this.steer * 1.4, -0.6, 0.6);
        P.twist = -st * 0.3;
        P.headYaw = st * 0.5;
        // A drive-by: the gun arm comes off the wheel and points where the camera looks (as on a bike).
        const aim = p.aiming ? 1 : 0;
        const rig = game && game.cameraRig;
        const camYaw = p.aimYaw !== undefined ? p.aimYaw : rig && rig.yaw; // (another player's rider aims where their camera looks: mp-puppets.js)
        const rel = aim && camYaw !== undefined ? Math.atan2(Math.sin(camYaw - this.yaw), Math.cos(camYaw - this.yaw)) : 0;
        P.shoulderR = lerp(R.shoulderR, HALF + R.lean + (lookPitch || 0) * 0.8, aim);
        P.elbowR = lerp(R.elbowR, 0.05, aim);
        P.splayR = lerp(R.splayR, clamp(-rel, -0.5, 1.5), aim);
        if (aim) P.headYaw = clamp(rel, -1.2, 1.2);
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

    VH.VehicleKinds = Object.assign(VH.VehicleKinds || {}, { fleet: FleetCar });
    VH.FleetCar = FleetCar;

    // How Jay gets in (vehicles/entry.js): the open seats have no door; the big ones a climb.
    const PR = VH.VehicleEntry && VH.VehicleEntry.PROFILES;
    if (PR) {
      Object.assign(PR, {
        monster: { door: 'none', climb: 1.5, low: 0, jack: 'drag', openT: 0.3, inT: 0.95 },
        bus: { door: 'none', climb: 0.4, low: 0, jack: 'drag', openT: 0.4, inT: 0.7 },
        icecream: { len: 0.9, climb: 0.45, low: 0, jack: 'drag', openT: 0.45, inT: 0.65, y0: 0.9, y1: 2.05 },
        kart: { door: 'none', climb: 0, low: 0.35, jack: 'shove', openT: 0.15, inT: 0.55 },
        bintruck: { len: 1.0, climb: 0.75, low: 0, jack: 'drag', openT: 0.5, inT: 0.75, y0: 1.15, y1: 2.75 },
        tractor: { door: 'none', climb: 0.9, low: 0, jack: 'shove', openT: 0.2, inT: 0.75 },
        limo: { len: 1.15, open: 1.05, openT: 0.5 },
        torrent: { len: 1.35, open: 1.1, low: 0.25 },
        peregrine: { door: 'gull', len: 1.25, open: 1.25, low: 0.5, jack: 'low', openT: 0.55 },
      });
    }

    // Monster truck vs a car: no bounce off it, the tyres go up and over (see _ground4).
    const VS = VH.VehicleSystem;
    if (VS && !VS.prototype._fleetWrap) {
      const resolve = VS.prototype._resolvePair;
      VS.prototype._resolvePair = function (a, b, r) {
        const ca = a.spec && a.spec.crush && !a.wrecked && (a.driver === 'player' || a.speed > 0.5) && crushable(b);
        const cb = b.spec && b.spec.crush && !b.wrecked && (b.driver === 'player' || b.speed > 0.5) && crushable(a);
        if (ca || cb) {
          const mon = ca ? a : b;
          const o = ca ? b : a;
          // Only its tyres, axles and frame meet a car (_ground4 rides them over it); the body
          // and bumpers clear any roof lower than they are. So no bounce while it's on the car,
          // or the car fits under it. Head on at walking pace it still shoves (so it can't sit
          // inside a car).
          const under = this.time - (o._crushT || -9) < 0.2 || o.pos.y + o.height < mon.pos.y + 1.6;
          if ((mon.speed > 1.2 && under) || o.pos.y + 0.3 < mon.pos.y) {
            o.lastContact = this.time;
            return;
          }
        }
        return resolve.call(this, a, b, r);
      };
      // Kerbside: some spots hold one of these.
      const build = VS.prototype._buildParkingSpots;
      VS.prototype._buildParkingSpots = function () {
        build.call(this);
        const world = this.game && this.game.world;
        const spots = this.spots;
        for (const s of spots) {
          if (s.used || (VH.Bikes && VH.Bikes.SPECS[s.type])) continue;
          const d = world && world.districtAt ? world.districtAt(s.x, s.z) : null;
          const [share, list] = (d && PARKED[d.id]) || PARKED_ANY;
          const h = VH.math.hash2(Math.round(s.x * 5) + 7, Math.round(s.z * 5) + 9311);
          if (h >= share) continue;
          const type = pick(list, h / share);
          const len = LONG[type];
          if (len) {
            // Room for it: the spots either side on this kerb are kept clear.
            const near = spots.filter((o) => o !== s && o.road === s.road && Math.abs(o.heading - s.heading) < 0.1 && Math.hypot(o.x - s.x, o.z - s.z) < len);
            if (near.some((o) => o.longType)) continue;
            for (const o of near) o.used = o.blocked = true;
            s.longType = true;
          }
          s.type = type;
        }
      };
      VS.prototype._fleetWrap = true;
    }
    // Traffic: a share of each district's spawns is one of these.
    const TS = VH.TrafficSystem;
    if (TS && !TS.prototype._fleetWrap) {
      const spawnAt = TS.prototype.spawnAt;
      TS.prototype.spawnAt = function (lp, type) {
        const d = this.world && this.world.districtAt && this.world.districtAt(lp.x, lp.z);
        const [share, list] = (d && TRAFFIC[d.id]) || TRAFFIC_ANY;
        if (list.length && Math.random() < share) {
          const t = pickType(list, Math.random());
          // (Buses keep to the main avenues.)
          if (t && (t !== 'bus' || lp.road.width >= 18)) type = t;
        }
        // (An out-of-hours pick from a district's own mix falls back to the usual traffic.)
        if (type && !inHours(type, game && game.environment ? game.environment.hours : 12)) type = undefined;
        const v = spawnAt.call(this, lp, type);
        // A bus or a lorry pulls away gently; a tractor at its own pace.
        if (v && v.fleet && v.topSpeed < lp.road.speedLimit * 0.75) v.setSpeed(v.topSpeed * 0.8);
        if (v && v.fleet && v.controller && (v.type === 'bus' || v.type === 'bintruck')) v.controller.gap = 2.4;
        return v;
      };
      TS.prototype._fleetWrap = true;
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

  // -------------------------------------------------------- the world system
  // Vehicles that always wait at their spot (vehicles.js addFixedSpot): the monster trucks,
  // karts in the pits, buses at the depot, ice-cream vans at their pitches, limos at hotel
  // doors, the Peregrine on a drive in Paloma Heights, tractors in the farmyards, a Refuser at
  // the recycling centre. { type, x, z, yaw, color?, icon? } (icon: shown on the map).
  const FIXED = [
    // The monster trucks: on the Speedway infield, and in the stadium car park.
    { type: 'monster', x: 200, z: 1600, yaw: HALF, color: 0xc8202a, icon: true },
    { type: 'monster', x: 72, z: 1312, yaw: HALF, color: 0x1d4fb8, icon: true },
    // Karts in the Speedway's pit garages, noses to the pit lane.
    { type: 'kart', x: 125, z: 1571, yaw: Math.PI, color: 0xd8202a, icon: true },
    { type: 'kart', x: 135, z: 1571, yaw: Math.PI, color: 0x1d4fb8 },
    { type: 'kart', x: 145, z: 1571, yaw: Math.PI, color: 0xf2c500 },
    // Ice-cream vans at their pitches: the Sandpiper promenade, Founders Park, Wonder Wharf, Kingfisher Park.
    { type: 'icecream', x: 345, z: 940, yaw: 0, icon: true },
    { type: 'icecream', x: -241, z: 155, yaw: HALF, icon: true },
    { type: 'icecream', x: 889, z: -30, yaw: HALF, icon: true },
    { type: 'icecream', x: -615, z: -458, yaw: 0, icon: true },
    // Limos at hotel doors, on the Neon Strand and downtown.
    { type: 'limo', x: 828.6, z: -282.6, yaw: HALF, color: 0x111214 },
    { type: 'limo', x: -101.3, z: -355.4, yaw: 0, color: 0xf2f2ee },
    // The Peregrine: outside a villa in Paloma Heights, and on a mansion drive in Crestline.
    { type: 'peregrine', x: 848.4, z: -475.4, yaw: -HALF, icon: true },
    { type: 'peregrine', x: -493, z: -337, yaw: -HALF, icon: true },
    // Tractors in the farmyards (Haverly, Redwater Ranch).
    { type: 'tractor', x: -1398, z: -1731, yaw: 0 },
    { type: 'tractor', x: -659, z: 783, yaw: 0 },
    // A Refuser at the end of the lorry row, Redwater Recycling Centre.
    { type: 'bintruck', x: -676, z: 1619.5, yaw: -HALF },
  ];
  // Two Citybuses on the Southgate depot's yard, ready to pull out onto Grand Avenue (unless the
  // depot's own builder parks buses there: then those are the depot's).
  const FAR = 320; // a parked one further off than this isn't drawn
  const DEPOT = { x0: -153, x1: -13, z0: 527, z1: 651, buses: [{ x: -40, z: 575, yaw: HALF, r: 4 }, { x: -40, z: 583, yaw: HALF, r: 4 }] };

  class Fleet {
    constructor(g) {
      this.game = g;
      game = g;
      Fleet.inst = this;
      g.fleet = this;
      this.ok = !!(g.vehicles && g.vehicles.addFixedSpot);
      this.spots = [];
      this._stops = null;
      this._depot = false;
      if (!this.ok) return;
      for (const f of FIXED) this._fixed(Object.assign({}, f));
      // Gunfire, a crash, a fight near a stop: the people waiting there run like anyone else.
      VH.events.on('crowd:threat', (e) => {
        const crowd = g.crowd;
        for (const st of this._stops || []) {
          if (!st.q || !st.q.length || Math.abs(st.x - e.x) > e.radius + 4 || Math.abs(st.z - e.z) > e.radius + 4) continue;
          for (const a of st.q) {
            if (a.removed || a.dead || !a.brain || a.brain.stop !== st || Math.hypot(a.pos.x - e.x, a.pos.z - e.z) > e.radius) continue;
            a.brain = null;
            a.anim.phone = 0;
            if (crowd && crowd._flee) crowd._flee(a, e.x, e.z, 5 + Math.random() * 4);
          }
        }
      });
    }

    /** A fixed spot on the ground there (not a roof over it), with the kerbside parking around it kept clear. */
    _fixed(f) {
      const V = this.game.vehicles;
      const len = SPECS[f.type] ? SPECS[f.type].length : LONG[f.type] || 5;
      f.r = f.r || Math.max(6, len * 0.8);
      if (f.y === undefined && this.game.world && this.game.world.physics) f.y = this.game.world.physics.groundHeight(f.x, f.z, 3);
      for (const s of V.spots || []) if (Math.hypot(s.x - f.x, s.z - f.z) < len / 2 + 4) s.used = s.blocked = true;
      const s = V.addFixedSpot(f);
      this.spots.push(s);
      return s;
    }

    /** Bus stops: the kerb by each Sunloop Shuttle shelter (fasttravel.js) and the flag stops (busstops below). */
    stops() {
      if (this._stops) return this._stops;
      const out = [];
      const FT = VH.FastTravel && VH.FastTravel.STOPS;
      if (FT) for (const s of FT) out.push({ x: s.x + Math.sin(s.yaw) * (s.kerb + 0.6), z: s.z + Math.cos(s.yaw) * (s.kerb + 0.6), yaw: s.yaw, id: s.id });
      const w = this.game.world;
      if (w && w.busStops) for (const s of w.busStops) out.push(s);
      this._stops = out;
      return out;
    }

    /** The next stop for a bus: ahead of it, on its kerb side (its right), facing the road it's on. */
    stopNear(v, ahead) {
      let best = null;
      let bd = Infinity;
      for (const s of this.stops()) {
        const dx = s.x - v.pos.x;
        const dz = s.z - v.pos.z;
        if (Math.abs(dx) > ahead + 6 || Math.abs(dz) > ahead + 6) continue;
        const lo = v.worldToLocal(s.x, s.z, _p);
        if (lo.z < 6 || lo.z > ahead || lo.x > -1.5 || lo.x < -8) continue;
        // The shelter faces the road: toward the bus's left as it pulls up on its right.
        const face = Math.cos(s.yaw - (v.yaw + HALF));
        if (face < 0.7) continue;
        if (lo.z < bd) {
          bd = lo.z;
          best = s;
        }
      }
      return best;
    }

    /** People at the stop get on (whoever's waiting there, and a walker passing by), and now and then someone gets off. */
    board(bus, stop) {
      const crowd = this.game.crowd;
      if (!crowd || !crowd.agents) return 0;
      const door = bus.localToWorld(-1.5, 5.2, {});
      let n = 0;
      if (stop.q) {
        for (const a of stop.q) {
          if (n >= 4) break;
          if (a.dead || a.removed || a.state === 'down' || !a.brain || a.brain.stop !== stop) continue;
          n++;
          a.brain = boarding(crowd, bus, door);
        }
        stop.q.length = 0;
        stop.next = this.game.time + 25 + Math.random() * 35; // (the next ones turn up a while later)
      }
      for (const a of crowd.agents) {
        if (n >= 4) break;
        if (a.dead || a.removed || a.persistent || a.brain || a.held || a.state !== 'walk' || a.faction !== 'civilian') continue;
        if (Math.hypot(a.pos.x - stop.x, a.pos.z - stop.z) > 16) continue;
        n++;
        a.brain = boarding(crowd, bus, door);
      }
      // Someone gets off.
      if (Math.random() < 0.6 && crowd.spawn) {
        const out = bus.localToWorld(-2.0, 5.0, {});
        const a = crowd.spawn(out.x, out.z, { heading: bus.yaw - HALF });
        if (a) a.moveSpeed = 1.3;
      }
      return n;
    }

    /**
     * People waiting at the stops round Jay for the next bus (one to three in the day, fewer
     * at night), standing on the pavement by the kerb. They turn up out of sight (as the
     * crowd's walkers do), and after a bus has taken them the next ones come along a while later.
     */
    _waiting(dt) {
      if ((this._waitT = (this._waitT || 0) - dt) > 0) return;
      this._waitT = 1;
      const g = this.game;
      const crowd = g.crowd;
      if (!crowd || !crowd.spawn || !crowd.enabled || g.state !== 'playing') return;
      const at = g.player.pos;
      const night = (g.environment && g.environment.nightFactor) || 0;
      for (const st of this.stops()) {
        const d = Math.hypot(st.x - at.x, st.z - at.z);
        if (d > 120) continue;
        if (g.mp && g.mp.active && !g.mp.world.owns(st.x, st.z)) continue; // (Multiplayer: the stop's cell owner fills its queue)
        const q = st.q || (st.q = []);
        for (let i = q.length - 1; i >= 0; i--) {
          const a = q[i];
          if (a.removed || a.dead || !a.brain || a.brain.stop !== st) q.splice(i, 1);
        }
        if (g.time < (st.next || 0)) continue;
        const h = VH.math.hash2(Math.round(st.x * 3) + 17, Math.round(st.z * 3) + 401);
        const want = night > 0.6 ? (h < 0.45 ? 1 : 0) : 1 + Math.floor(h * 3);
        while (q.length < want) {
          const spot = this._waitSpot(st, q);
          if (!spot || (d < 80 && g.isVisible(spot.x, spot.y + 1, spot.z, 1.2))) break;
          const a = crowd.spawn(spot.x, spot.z, { heading: st.yaw, y: spot.y });
          a.brain = waiting(st, spot);
          q.push(a);
        }
      }
    }

    /** A free place to stand at a stop: on the pavement a step back from the kerb, along it either side of the pole. */
    _waitSpot(st, q) {
      if (!st.spots) {
        st.spots = [];
        const ph = this.game.physics;
        const F = VH.COLLIDE;
        const fx = Math.sin(st.yaw);
        const fz = Math.cos(st.yaw);
        const kerb = ph.groundHeight(st.x - fx * 1.9, st.z - fz * 1.9, 3);
        for (const [along, back] of [[1.4, 1.9], [-1.5, 2.1], [2.6, 2.0], [-2.7, 1.8], [0.7, 2.6], [-0.6, 2.8]]) {
          const x = st.x - fx * back + fz * along;
          const z = st.z - fz * back - fx * along;
          const y = ph.groundHeight(x, z, kerb + 1);
          if (Math.abs(y - kerb) > 0.2 || (F && ph.overlaps(x, z, 0.35, y + 0.3, y + 1.7, F.SOLID))) continue;
          st.spots.push({ x, y, z });
        }
      }
      for (const sp of st.spots) if (!q.some((a) => a.brain.spot === sp)) return sp;
      return null;
    }

    update(dt) {
      if (!this.ok) return;
      this._waiting(dt || 0);
      if (!this._depot) {
        this._depot = true;
        const D = DEPOT;
        if (!this.game.vehicles.fixedSpots.some((s) => s.type === 'bus' && s.x > D.x0 && s.x < D.x1 && s.z > D.z0 && s.z < D.z1)) {
          for (const b of D.buses) this._fixed(Object.assign({ type: 'bus' }, b));
        }
      }
      // The ones still waiting at their spots aren't drawn from far off (a few pixels, ten draw calls each).
      if ((this._hideT = (this._hideT || 0) - (dt || 0)) > 0) return;
      this._hideT = 0.5;
      const cam = this.game.renderer.camera.position;
      for (const s of this.spots) {
        const v = s.v;
        if (!v || v.removed) continue;
        const parked = !v.driver && v.fixedSpot === s && Math.abs(v.pos.x - s.x) < 20 && Math.abs(v.pos.z - s.z) < 20;
        const show = !parked || Math.hypot(v.pos.x - cam.x, v.pos.z - cam.z) < FAR;
        if (v.model.root.visible !== show) v.model.root.visible = show;
      }
    }

    reset() {
      for (const st of this._stops || []) {
        if (st.q) st.q.length = 0;
        st.next = 0;
      }
    }

    blips(out) {
      if (!this.ok) return;
      for (const s of this.spots) {
        const v = s.v;
        if (!s.icon || !v || v.removed || v.wrecked || v.driver) continue;
        if (Math.hypot(v.pos.x - s.x, v.pos.z - s.z) > 30) continue;
        out.push({ x: v.pos.x, z: v.pos.z, type: 'car', heading: v.yaw, noRim: true, label: v.name });
      }
    }
  }

  // ------------------------------------------------------------ bus stops
  // A flag stop every few hundred metres along the avenues (a yellow plate on a pole at the
  // kerb, solid), where the buses pull in; world.busStops for the buses. The fixed spots and
  // the map icons come with it (the builder's System: main.js makes one).
  const STOP_GAP = 220;
  const FARE = 3; // what each passenger pays Jay's bus
  const NO_STOPS = new Set(['fort', 'bay', 'airport', 'haverly', 'redwater', 'palomafield']);
  function buildStops(world) {
    const L = world.layout;
    const F = VH.COLLIDE;
    const out = (world.busStops = []);
    if (!L || !L.roads || !F) return;
    const KERB = 0.15;
    const POLE = VH.col(0x5a5f66);
    const PLATE = VH.col(0xffc83d);
    const INK = VH.col(0x1a1c20);
    const WHITE3 = VH.col(0xf4f4f0);
    for (const r of L.roads) {
      if (r.width < 18 || !(r.to > r.from)) continue;
      const js = (L.intersections || []).filter((j) => (r.axis === 'z' ? j.avenue === r : j.street === r)).map((j) => (r.axis === 'z' ? j.z : j.x));
      let side = 0;
      for (let a = r.from + 90; a < r.to - 60; a += STOP_GAP) {
        if (js.some((c) => Math.abs(c - a) < 34)) continue;
        side++;
        const d = side % 2 ? 1 : -1;
        const off = r.width / 2 + 0.75;
        const x = r.axis === 'z' ? r.coord - d * off : a;
        const z = r.axis === 'z' ? a : r.coord + d * off;
        const dist = world.districtAt ? world.districtAt(x, z) : null;
        if (!dist || NO_STOPS.has(dist.id)) continue;
        // Somewhere to stand: a pavement, not a wall or a ditch.
        const ph = world.physics;
        const gh = ph.groundHeight(x, z, 3);
        if (Math.abs(gh - KERB) > 0.12 || ph.overlaps(x, z, 0.5, KERB + 0.3, KERB + 2.4, F.SOLID)) continue;
        const yaw = r.axis === 'z' ? (d > 0 ? HALF : -HALF) : d > 0 ? Math.PI : 0;
        const ctx = world.ctxAt(x, z);
        const s = ctx.detail;
        s.cylinder(x, KERB, z, 0.045, 0.045, 2.55, 8, POLE, true);
        // The plate faces along the road (both ways), a bus drawn on it.
        const along = r.axis === 'z' ? 0 : HALF;
        s.orientedBox(x, z, 0.28, 0.025, along, KERB + 2.0, KERB + 2.55, PLATE);
        s.orientedBox(x, z, 0.2, 0.03, along, KERB + 2.22, KERB + 2.38, INK);
        s.orientedBox(x, z, 0.16, 0.035, along, KERB + 2.27, KERB + 2.33, WHITE3);
        s.orientedBox(x, z, 0.24, 0.03, along, KERB + 2.08, KERB + 2.13, INK);
        s.orientedBox(x, z, 0.09, 0.05, along, KERB + 1.2, KERB + 1.55, WHITE3); // the timetable
        ph.addBox(x - 0.09, 0, z - 0.09, x + 0.09, KERB + 2.6, z + 0.09, 'pole', F.SOLID | F.SHOTS);
        // Where the bus stops: at the kerb by the pole.
        out.push({ x: r.axis === 'z' ? r.coord - d * (r.width / 2 - 0.6) : a, z: r.axis === 'z' ? a : r.coord + d * (r.width / 2 - 0.6), yaw, id: 'flag', road: r.name });
      }
    }
  }

  register();
  VH.Fleet = Fleet;
  Fleet.inst = null;
  Fleet.SPECS = SPECS;
  Fleet.TYPES = TYPES;
  Fleet.FIXED = FIXED;
  Fleet.VOICES = VOICES;
  Fleet.TRAFFIC = TRAFFIC;
  Fleet.crushable = crushable;
  if (VH.Districts && VH.Districts.register) {
    VH.Districts.register({ id: 'fleet', name: 'Bus stops, and the vehicles that wait at their spots', build: buildStops, System: Fleet });
  }
})();
