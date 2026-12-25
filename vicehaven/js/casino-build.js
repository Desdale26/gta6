/*
 * casino-build.js — the Gilded Gull, the casino on the Neon Strand (WILD,
 * 3.3), and Dolores Finch's lock-up on Lantana Avenue where the heist is
 * planned. This file only builds: the runtime is casino.js (the floor, the
 * games, the people), casino-games.js and casino-heist.js.
 *
 *   VH.CasinoBuild.plan(layout)   claims the site before the city is built
 *                                 (main.js, after the shops): the three low
 *                                 shophouses on the Strand opposite the
 *                                 Convention Centre (block n_neonstrand_66's
 *                                 north strip, x 991..1101, z -47..12)
 *   VH.CasinoBuild.PLAN           every coordinate the runtime needs (seats,
 *                                 tables, doors, the lift, the vault, guard
 *                                 posts, cameras, the lock-up)
 *   world.gildedGull              { hall, vault, hallMat, lift } once built:
 *                                 the interior groups (hidden until Jay is
 *                                 near; casino.js shows them)
 *
 * The plan (x east, z south; the Strand is to the north at z -60):
 *
 *   z -47  pavement ── grand steps (KERB → FY) ── fountains either side
 *   z -37  terrace at FY ─────────── gold doors (x 1041..1051) ─────────
 *   z -32  +-----------------------------------------------------------+
 *          | slots: three banks |  BJ1   statue   BJ2  | lounge   | bar |
 *          | (x 1007/1015/1023) |                       |          |     |
 *   z -10  +--HIGH-LIMIT ROOM---+  R1   (aisle)    R2   |          |     |
 *          | HL blackjack, HL   |                       |          |     |
 *   z  1.5 | roulette, HL slots +-------CASHIER'S CAGE--+staff corridor--+
 *          |                    |  four windows         | security | lift|
 *   z   8  +--------------------+-----------------------+----------+-----+
 *        x 1000                1028   1034          1058 1062    1080  1092
 *
 * The gaming floor is the first floor (FY = KERB + 5): Isla Paloma is out
 * past the seawall, where ground under -1.4 m reads as the sea, so the vault
 * level is the podium under the floor at street level, not a basement. It
 * is staff only: the loading dock on Paloma Way (west), the locker room,
 * the counting room, a checkpoint, the antechamber and the vault, joined to
 * the floor above and the roof (helipad) by the staff lift.
 *
 * Static outside: chunk surfaces (merged). Inside: two groups of merged
 * meshes (the floor, the vault level), each a vertex-coloured hall mesh and
 * an emissive one, drawn only while Jay is near (casino.js): nothing of the
 * inside costs a frame from the street.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const PI = Math.PI;
  const KERB = 0.15;
  const F = () => VH.COLLIDE;

  // ---------------------------------------------------------------- plan
  const SITE = { x0: 991, x1: 1101, z0: -47, z1: 12 };
  const B = { x0: 1000, x1: 1092, z0: -32, z1: 8 }; // the outer walls
  const T = 0.4; //                 wall thickness
  const FY = KERB + 5.0; //         the gaming floor
  const SLAB = FY - 0.4; //         the vault level's ceiling (the floor slab's underside)
  const CEIL = FY + 6.5; //         the hall's ceiling
  const ROOF = CEIL + 1.0; //       the roof deck
  const IN = { x0: B.x0 + T, x1: B.x1 - T, z0: B.z0 + T, z1: B.z1 - T };
  const DOOR = { x0: 1041, x1: 1051, z: B.z0, h: 4.2 }; // the front doors (the terrace side)
  const TERRACE = { x0: 1024, x1: 1068, z0: -37, z1: B.z0 };
  const STAIRS = { x: 1046, z0: -47, z1: -37, w: 20 };
  const HL = { x0: IN.x0, x1: 1028, z0: -10, z1: IN.z1, door0: -4.2, door1: -1.2 }; // the high-limit room (door on its east wall)
  const CAGE = { x0: 1034, x1: 1058, z: 1.5, windows: [1038, 1043, 1049, 1054] };
  const STAFF = { door0: 1059.4, door1: 1061.2, z: 1.5, corridor: 3.6 }; // the staff door, then the corridor behind the cage
  const SEC = { x0: 1062, x1: 1080, z0: 3.6, z1: IN.z1, door0: 1064, door1: 1065.4 }; // the security office
  const LIFT = { x0: 1086.6, x1: 1090.8, z0: 3.6, z1: IN.z1, door0: 1087.8, door1: 1089.6 }; // the staff lift (car)
  const LIFTHOUSE = { x0: 1084.6, x1: B.x1, z0: 1.4, z1: B.z1, h: 3.4, door0: 3.8, door1: 5.4 }; // its house on the roof (door west)
  const TOWER = { x0: 1066, x1: B.x1, z0: -10.5, z1: 0.6, top: ROOF + 56 };
  const BAR = { x: 1079.2, z0: -27, z1: -9, back: IN.x1 }; // the counter's front face at x, the bartender behind
  const PAD = { x: 1020, z: -14, r: 7.5 }; // the helipad on the roof
  // Slot banks: double rows north-south, cabinets back to back.
  const BANKS = [
    { theme: 'gull', x: 1007.5 },
    { theme: 'tiki', x: 1015.5 },
    { theme: 'sevens', x: 1023.5 },
  ];
  const BANK_Z0 = -27.4; //         the first cabinet's centre
  const PITCH = 1.05; //            cabinet to cabinet
  const PER_SIDE = 11;
  // Tables: blackjack (bj) and roulette (rl). yaw: the players' side is local +Z.
  const TABLES = [
    { id: 'bj1', kind: 'bj', x: 1036.5, z: -24.5, yaw: 0, min: 10, max: 1000 },
    { id: 'bj2', kind: 'bj', x: 1055.5, z: -24.5, yaw: 0, min: 25, max: 2500 },
    { id: 'rl1', kind: 'rl', x: 1036.5, z: -12.5, yaw: 0, min: 5, max: 500 },
    { id: 'rl2', kind: 'rl', x: 1055.5, z: -12.5, yaw: 0, min: 10, max: 1000 },
    { id: 'hlbj', kind: 'bj', x: 1011, z: -6.6, yaw: 0, min: 500, max: 10000, hl: true },
    { id: 'hlrl', kind: 'rl', x: 1018, z: 3.6, yaw: PI, min: 100, max: 5000, hl: true },
  ];
  const HL_SLOTS = { x: HL.x0, z0: -0.8, n: 4, theme: 'gull' }; // along the room's west wall, facing east
  const STATUE = { x: 1046, z: -25.2, r: 1.7 };
  const COLUMNS = [[1030.5, -20], [1030.5, -6], [1061.5, -20], [1061.5, -6]];
  // Podium (the vault level, y KERB..SLAB).
  const DOCK = { x: B.x0, z0: -20, z1: -14, h: 4.2 }; // the roller door on Paloma Way
  const V = {
    dock: { x0: IN.x0, x1: 1020, z0: IN.z0, z1: IN.z1 },
    corridor: { x0: 1020, x1: 1084, z0: -2, z1: 1.6 },
    lockers: { x0: 1020, x1: 1036, z0: -26, z1: -2, door0: 1026, door1: 1028.2 },
    count: { x0: 1036, x1: 1060, z0: -26, z1: -2, door0: 1046, door1: 1048.2 },
    ante: { x0: 1060, x1: 1072, z0: -26, z1: -2, door0: 1064.2, door1: 1067.4 },
    vault: { x0: 1072, x1: IN.x1, z0: -24, z1: -6, door: { x: 1072, z: -15, r: 1.6 } },
    lobby: { x0: 1084, x1: IN.x1, z0: -2, z1: IN.z1 },
    check: { x: 1058, z: -0.2 },
  };
  // The lock-up: a lowrise garage at the back of the car park on Lantana Avenue (n_neonstrand_67_l4).
  const LOCKUP = { lot: { x0: 1171, x1: 1224, z0: 109, z1: 139 }, x0: 1203, x1: 1221, z0: 113, z1: 135, h: 4.6, door0: 117.5, door1: 130.5 };

  /** Local (lx, lz) about (cx, cz) turned by yaw → world [x, z] (the GeometryBuilder.orientedBox convention). */
  function P(cx, cz, yaw, lx, lz) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    return [cx + lx * c + lz * s, cz - lx * s + lz * c];
  }

  // Seats and prompts, worked out once (casino.js reads them).
  function slotList() {
    const out = [];
    BANKS.forEach((bk, bi) => {
      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i < PER_SIDE; i++) {
          const z = BANK_Z0 + i * PITCH;
          const x = bk.x + side * 0.37;
          const yaw = side < 0 ? -PI / 2 : PI / 2; // the screen faces the aisle
          out.push({ id: 's' + bi + (side < 0 ? 'w' : 'e') + i, theme: bk.theme, bank: bi, x, z, yaw, y: FY, seat: { x: bk.x + side * 1.32, z, yaw: yaw + PI } });
        }
      }
    });
    for (let i = 0; i < HL_SLOTS.n; i++) {
      const z = HL_SLOTS.z0 + i * 1.3;
      const x = HL_SLOTS.x + 0.37;
      out.push({ id: 'hl' + i, theme: 'gull', hl: true, x, z, yaw: PI / 2, y: FY, seat: { x: HL_SLOTS.x + 1.32, z, yaw: -PI / 2 } });
    }
    return out;
  }
  function tableList() {
    return TABLES.map((t) => {
      const o = Object.assign({}, t);
      if (t.kind === 'bj') {
        const [sx, sz] = P(t.x, t.z, t.yaw, 0, 1.62);
        const [dx, dz] = P(t.x, t.z, t.yaw, 0, -0.62);
        o.seat = { x: sx, z: sz, yaw: t.yaw + PI };
        o.dealer = { x: dx, z: dz, yaw: t.yaw };
        o.others = [-56, -28, 28, 56].map((a) => {
          const r = (a * PI) / 180;
          const [x, z] = P(t.x, t.z, t.yaw, Math.sin(r) * 1.62, Math.cos(r) * 1.62);
          return { x, z, yaw: Math.atan2(t.x - x, t.z - z) };
        });
      } else {
        const [sx, sz] = P(t.x, t.z, t.yaw, 0.35, 1.2);
        const [dx, dz] = P(t.x, t.z, t.yaw, -1.0, -1.05);
        const [wx, wz] = P(t.x, t.z, t.yaw, -1.0, 0);
        o.seat = { x: sx, z: sz, yaw: t.yaw + PI };
        o.dealer = { x: dx, z: dz, yaw: t.yaw };
        o.wheel = { x: wx, z: wz, y: FY + 1.0, r: 0.44 };
        o.others = [-0.55, 1.15].map((lx) => {
          const [x, z] = P(t.x, t.z, t.yaw, lx, 1.2);
          return { x, z, yaw: t.yaw + PI };
        });
      }
      return o;
    });
  }

  const PLAN = {
    SITE, B, T, FY, SLAB, CEIL, ROOF, IN, DOOR, TERRACE, STAIRS, HL, CAGE, STAFF, SEC, LIFT, LIFTHOUSE, TOWER, BAR, PAD,
    BANKS, STATUE, DOCK, V, LOCKUP,
    slots: slotList(),
    tables: tableList(),
    // Lift stops: where Jay stands in the car on each level, and the call point outside its doors.
    liftStops: [
      { id: 'vault', name: 'Vault level', y: KERB, x: (LIFT.x0 + LIFT.x1) / 2, z: 5.6, callX: (LIFT.door0 + LIFT.door1) / 2, callZ: 2.4 },
      { id: 'floor', name: 'Gaming floor (staff)', y: FY, x: (LIFT.x0 + LIFT.x1) / 2, z: 5.6, callX: (LIFT.door0 + LIFT.door1) / 2, callZ: 2.6 },
      { id: 'roof', name: 'Roof (helipad)', y: ROOF, x: 1088.4, z: 4.6, callX: 1083.4, callZ: 4.6 },
    ],
    // The cameras on the hall's ceiling and in the vault level (the heist cases and loops them).
    cams: [
      { id: 'cam_door', x: 1046, y: CEIL - 0.3, z: -30.6, where: 'over the front doors' },
      { id: 'cam_slots', x: 1019.5, y: CEIL - 0.3, z: -21, where: 'over the slots' },
      { id: 'cam_pit', x: 1046, y: CEIL - 0.3, z: -16, where: 'over the tables' },
      { id: 'cam_cage', x: 1046, y: CEIL - 0.3, z: -1.5, where: 'facing the cage' },
      { id: 'cam_hl', x: 1014, y: CEIL - 0.3, z: -2, where: 'in the high-limit room' },
      { id: 'cam_bar', x: 1072, y: CEIL - 0.3, z: -20, where: 'over the bar' },
    ],
    vaultCams: [
      { id: 'vcam_dock', x: 1010, y: SLAB - 0.25, z: -12 },
      { id: 'vcam_corr', x: 1052, y: SLAB - 0.25, z: -0.2 },
      { id: 'vcam_ante', x: 1066, y: SLAB - 0.25, z: -24 },
    ],
    statueAt: { x: STATUE.x, z: STATUE.z },
    bar: { x: BAR.x - 0.9, z: (BAR.z0 + BAR.z1) / 2, tender: { x: BAR.x + 1.2, z: (BAR.z0 + BAR.z1) / 2 } },
    cage: { windows: CAGE.windows.map((x) => ({ x, z: CAGE.z - 0.9, clerk: { x, z: CAGE.z + 1.1 } })) },
    hlDoor: { x: HL.x1, z0: HL.door0, z1: HL.door1 },
    staffDoor: { x0: STAFF.door0, x1: STAFF.door1, z: STAFF.z },
    secDoor: { x0: SEC.door0, x1: SEC.door1, z: SEC.z0 },
    secDesk: { x: (SEC.x0 + SEC.x1) / 2, z: SEC.z1 - 1.6 },
    vaultDoor: V.vault.door,
    anteGate: { x0: V.ante.door0, x1: V.ante.door1, z: V.ante.z1 },
    entrance: { x: (DOOR.x0 + DOOR.x1) / 2, z: DOOR.z - 4.5, inside: { x: (DOOR.x0 + DOOR.x1) / 2, z: DOOR.z + 2.4 } },
    street: { x: STAIRS.x, z: STAIRS.z0 - 1.5 },
    dockApron: { x: 995, z: -17, yaw: 0 },
  };

  // ------------------------------------------------------------- helpers
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _v = new THREE.Vector3();
  const _s = new THREE.Vector3();
  const _d = new THREE.Vector3();
  const X1 = new THREE.Vector3(1, 0, 0);
  const Y1 = new THREE.Vector3(0, 1, 0);
  let UNIT = null;
  const unit = () => UNIT || (UNIT = new THREE.BoxGeometry(1, 1, 1));
  const geoCache = {};
  const C = (hex, mul) => (Array.isArray(hex) ? hex : VH.col(hex, mul));

  function beam(surf, ax, ay, az, bx, by, bz, t, color) {
    _d.set(bx - ax, by - ay, bz - az);
    const len = _d.length();
    if (len < 1e-3) return;
    _q.setFromUnitVectors(X1, _d.multiplyScalar(1 / len));
    _v.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    _s.set(len, t, t);
    _m.compose(_v, _q, _s);
    surf.merge(unit(), _m, C(color));
  }

  /** A three.js shape merged in at (x, y, z), turned by yaw about +Y. */
  function shape(surf, key, make, x, y, z, yaw, color, sx, sy, sz) {
    const g = geoCache[key] || (geoCache[key] = make());
    _q.setFromAxisAngle(Y1, yaw || 0);
    _v.set(x, y, z);
    _s.set(sx || 1, sy || 1, sz || 1);
    _m.compose(_v, _q, _s);
    surf.merge(g, _m, C(color));
  }

  function box(surf, x0, y0, z0, x1, y1, z1, hex, opts) {
    surf.box(Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), C(hex), opts);
  }

  function solid(world, surf, x0, y0, z0, x1, y1, z1, hex, opts, tag, flags) {
    box(surf, x0, y0, z0, x1, y1, z1, hex, opts);
    world.physics.addBox(Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), tag || 'wall', flags === undefined ? F().ALL : flags);
  }

  /** Just the collider. */
  function block(world, x0, y0, z0, x1, y1, z1, tag, flags) {
    return world.physics.addBox(Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), tag || 'wall', flags === undefined ? F().ALL : flags);
  }

  /** An oriented box in a local frame (cx, cz, yaw): local centre (lx, lz), half sizes. */
  function obox(surf, cx, cz, yaw, lx, lz, hx, hz, y0, y1, hex, top) {
    const [x, z] = P(cx, cz, yaw, lx, lz);
    surf.orientedBox(x, z, hx, hz, yaw, y0, y1, C(hex), top ? C(top) : undefined);
  }
  function osolid(world, surf, cx, cz, yaw, lx, lz, hx, hz, y0, y1, hex, tag, flags) {
    obox(surf, cx, cz, yaw, lx, lz, hx, hz, y0, y1, hex);
    const [x, z] = P(cx, cz, yaw, lx, lz);
    world.physics.addOrientedBox(x, z, hx, hz, yaw, y0, y1, tag || 'furniture', flags === undefined ? F().SOLID | F().SHOTS : flags);
  }

  /** A wall along x (z fixed) or z (x fixed) from a0 to a1, thickness t, with openings [[o0, o1, top], ...]. */
  function wallRun(world, surf, axis, c, a0, a1, y0, y1, t, hex, openings, tag) {
    const cuts = (openings || []).slice().sort((p, q) => p[0] - q[0]);
    let a = a0;
    const seg = (s0, s1, sy0, sy1) => {
      if (s1 - s0 < 0.01 || sy1 - sy0 < 0.01) return;
      if (axis === 'x') solid(world, surf, s0, sy0, c - t / 2, s1, sy1, c + t / 2, hex, null, tag || 'wall');
      else solid(world, surf, c - t / 2, sy0, s0, c + t / 2, sy1, s1, hex, null, tag || 'wall');
    };
    for (const [o0, o1, top] of cuts) {
      seg(a, o0, y0, y1);
      if (top !== undefined && top < y1) seg(o0, o1, top, y1); // a lintel over the opening
      a = o1;
    }
    seg(a, a1, y0, y1);
  }

  /** Make a vertex-coloured interior material: lit a little by itself (its own lights), never by the sun's shadows. */
  function hallMaterial(lift, sun) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.08 });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uGullLift = lift;
      shader.uniforms.uGullSun = sun;
      // Indoors: the sun barely reaches (uGullSun scales its light), the room's own lights do (uGullLift).
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uGullLift;\nuniform float uGullSun;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uGullLift;')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= uGullSun;\nreflectedLight.directSpecular *= uGullSun;');
    };
    mat.customProgramCacheKey = () => 'vh-gilded-gull-hall-v1';
    return mat;
  }

  // ------------------------------------------------------------- colours
  const COL = {
    stone: 0xf0e6d2, stoneDark: 0xd9cbb0, band: 0xc9b48a, gold: 0xd4a52a, goldBright: 0xffd66a, teal: 0x0f6f73, tealDark: 0x0a4547,
    glassTeal: 0x3a8f97, carpet: 0x5a0f1c, carpetB: 0x7a1626, motif: 0xc9962e, motifB: 0x177a78, wall: 0x2a1418, wainscot: 0x3d2316,
    ceiling: 0x1a1013, coffer: 0x2e1d18, felt: 0x0e6b3a, feltHL: 0x18346b, leather: 0x2b1408, wood: 0x6b3a1c, woodDark: 0x3a1f10,
    brass: 0xb8902e, steel: 0x8f969c, steelDark: 0x4a5056, concrete: 0xb8b4ac, epoxy: 0x6f7378, yellow: 0xf2c500, black: 0x15161a,
    marble: 0xece4d6, velvet: 0x8a1020, cream: 0xf4ecda,
  };
  const THEME = {
    gull: { body: 0x10494c, trim: 0xd4a52a, glow: 0x3ff0e0, glow2: 0xffd66a, name: 'GULL RUSH' },
    tiki: { body: 0x4a2a12, trim: 0x37c45a, glow: 0xff8a2a, glow2: 0x7dff6a, name: 'TIKI FORTUNE' },
    sevens: { body: 0x2a0d3a, trim: 0xff3d8b, glow: 0xff3d8b, glow2: 0x37e8ff, name: 'NEON SEVENS' },
  };

  // ------------------------------------------------------------- the plan step
  function inSite(l) {
    return l.minX >= SITE.x0 - 0.5 && l.maxX <= SITE.x1 + 0.5 && l.minZ >= SITE.z0 - 0.5 && l.maxZ <= SITE.z1 + 0.5;
  }

  function plan(layout) {
    if (VH.Buildings && VH.Buildings.archetypes && !VH.Buildings.archetypes.casinoSite) VH.Buildings.archetypes.casinoSite = () => 0;
    const claimed = [];
    for (const bl of layout.blocks3 || []) {
      if (!bl.district || bl.district.id !== 'neonstrand' || bl.kind !== 'buildings') continue;
      for (const lot of bl.lots) {
        if (!inSite(lot)) continue;
        lot.casino = true;
        lot.kind = 'building';
        lot.archetype = 'casinoSite'; // builds nothing: this file builds the site
        claimed.push(lot.id);
      }
    }
    layout.gildedGull = { lots: claimed };
    return claimed;
  }

  // ------------------------------------------------------------- the outside
  function buildOutside(world) {
    const ph = world.physics;
    const ctx = world.ctxAt((B.x0 + B.x1) / 2, -20);
    const ctxS = world.ctxAt((B.x0 + B.x1) / 2, 6); // (the site crosses the chunk line at z 0)
    // Paving: marble-like forecourt on the Strand side, the dock apron on Paloma Way, a garden strip east.
    ctx.plazaTop.topRect(SITE.x0, SITE.z0, SITE.x1, B.z0, KERB + 0.008, C(0xfaf1e2), 3);
    ctx.asphaltTop.topRect(SITE.x0, B.z0, B.x0, SITE.z1, KERB + 0.008, C(0xcfcfcf), 6);
    ctxS.sidewalk.topRect(B.x0, B.z1, SITE.x1, SITE.z1, KERB + 0.008, C(0xffffff), 3);
    ctx.grassTop.topRect(B.x1, B.z0, SITE.x1, B.z1, KERB + 0.008, C(0xffffff), 6);
    world.addLawn(B.x1, B.z0, SITE.x1, B.z1);
    // Gold inlay lines across the forecourt towards the steps.
    for (const x of [STAIRS.x - STAIRS.w / 2 - 1.2, STAIRS.x + STAIRS.w / 2 + 1.2]) ctx.screen.box(x - 0.06, KERB + 0.01, SITE.z0 + 0.4, x + 0.06, KERB + 0.025, TERRACE.z0, C(COL.goldBright, 1.3));

    // --- the podium (KERB..FY): rusticated cream stone, the dock door on the west face.
    const podium = (x0, z0, x1, z1) => box(ctx.prop, x0, 0, z0, x1, FY, z1, COL.stone);
    podium(B.x0, B.z0, B.x1, B.z0 + T); // north
    podium(B.x0, B.z1 - T, B.x1, B.z1); // south
    podium(B.x1 - T, B.z0, B.x1, B.z1); // east
    podium(B.x0, B.z0, B.x0 + T, DOCK.z0); // west, round the dock door
    podium(B.x0, DOCK.z1, B.x0 + T, B.z1);
    box(ctx.prop, B.x0, DOCK.h + KERB, DOCK.z0, B.x0 + T, FY, DOCK.z1, COL.stone);
    block(world, B.x0, 0, B.z0, B.x1, FY, B.z0 + T, 'building');
    block(world, B.x0, 0, B.z1 - T, B.x1, FY, B.z1, 'building');
    block(world, B.x1 - T, 0, B.z0, B.x1, FY, B.z1, 'building');
    block(world, B.x0, 0, B.z0, B.x0 + T, FY, DOCK.z0, 'building');
    block(world, B.x0, 0, DOCK.z1, B.x0 + T, FY, B.z1, 'building');
    block(world, B.x0, DOCK.h + KERB, DOCK.z0, B.x0 + T, FY, DOCK.z1, 'building');
    // Rustication: grooves round the podium every 0.9 m, a gold band at the top.
    for (let y = KERB + 0.9; y < FY - 0.4; y += 0.9) {
      box(ctx.prop, B.x0 - 0.03, y, B.z0 - 0.03, B.x1 + 0.03, y + 0.06, B.z0, COL.stoneDark);
      box(ctx.prop, B.x0 - 0.03, y, B.z1, B.x1 + 0.03, y + 0.06, B.z1 + 0.03, COL.stoneDark);
      box(ctx.prop, B.x1, y, B.z0, B.x1 + 0.03, y + 0.06, B.z1, COL.stoneDark);
      if (y > DOCK.h + KERB || true) {
        box(ctx.prop, B.x0 - 0.03, y, B.z0, B.x0, y + 0.06, DOCK.z0 - 0.4, COL.stoneDark);
        box(ctx.prop, B.x0 - 0.03, y, DOCK.z1 + 0.4, B.x0, y + 0.06, B.z1, COL.stoneDark);
      }
    }
    for (const [x0, z0, x1, z1] of [[B.x0 - 0.08, B.z0 - 0.08, B.x1 + 0.08, B.z0], [B.x0 - 0.08, B.z1, B.x1 + 0.08, B.z1 + 0.08], [B.x1, B.z0, B.x1 + 0.08, B.z1], [B.x0 - 0.08, B.z0, B.x0, B.z1]]) {
      ctx.screen.box(x0, FY - 0.32, z0, x1, FY - 0.12, z1, C(COL.goldBright, 1.4));
    }
    // The dock: a steel frame round the roller door, yellow-and-black bumpers, a sign.
    box(ctx.prop, B.x0 - 0.15, KERB, DOCK.z0 - 0.35, B.x0, DOCK.h + KERB + 0.3, DOCK.z0, COL.steelDark);
    box(ctx.prop, B.x0 - 0.15, KERB, DOCK.z1, B.x0, DOCK.h + KERB + 0.3, DOCK.z1 + 0.35, COL.steelDark);
    box(ctx.prop, B.x0 - 0.15, DOCK.h + KERB, DOCK.z0 - 0.35, B.x0, DOCK.h + KERB + 0.3, DOCK.z1 + 0.35, COL.steelDark);
    for (const z of [DOCK.z0 + 0.6, DOCK.z1 - 0.6]) solid(world, ctx.prop, B.x0 - 0.35, KERB, z - 0.3, B.x0, KERB + 1.1, z + 0.3, COL.black, null, 'metal', F().SOLID | F().SHOTS);
    ctx.marks.box(SITE.x0 + 0.5, KERB + 0.012, DOCK.z0 - 0.1, B.x0 - 0.2, KERB + 0.013, DOCK.z0 + 0.1, C(COL.yellow), { skip: { n: true, s: true, e: true, w: true } });
    ctx.marks.box(SITE.x0 + 0.5, KERB + 0.012, DOCK.z1 - 0.1, B.x0 - 0.2, KERB + 0.013, DOCK.z1 + 0.1, C(COL.yellow), { skip: { n: true, s: true, e: true, w: true } });
    // A guard hut by the dock with a lit window, and a barrier post.
    solid(world, ctx.prop, 992.4, KERB, -4.2, 995.2, KERB + 2.7, -1.4, COL.cream, null, 'building');
    box(ctx.prop, 992.2, KERB + 2.7, -4.4, 995.4, KERB + 2.95, -1.2, COL.teal);
    ctx.screen.box(995.21, KERB + 1.1, -3.8, 995.25, KERB + 2.1, -1.8, C(0xfff0c0, 1.2));

    // --- the terrace and the grand steps.
    solid(world, ctx.prop, TERRACE.x0, 0, TERRACE.z0, TERRACE.x1, FY, TERRACE.z1, COL.stone, null, 'building');
    ctx.plazaTop.topRect(TERRACE.x0, TERRACE.z0, TERRACE.x1, TERRACE.z1, FY + 0.005, C(0xf6ecdc), 2);
    const WN = VH.WNKit;
    if (WN && WN.stairs) WN.stairs(world, ctx.prop, STAIRS.x, STAIRS.z0, 's', STAIRS.z1 - STAIRS.z0, STAIRS.w, KERB, FY, COL.marble, { railHex: COL.gold, tag: 'stone' });
    // A red runner up the middle of the steps.
    for (let i = 0; i < 23; i++) {
      const z0 = STAIRS.z0 + (i * (STAIRS.z1 - STAIRS.z0)) / 23, z1 = STAIRS.z0 + ((i + 1) * (STAIRS.z1 - STAIRS.z0)) / 23;
      const y = KERB + ((i + 1) * (FY - KERB)) / 23;
      box(ctx.prop, STAIRS.x - 1.6, y, z0, STAIRS.x + 1.6, y + 0.012, z1 - 0.02, COL.velvet);
    }
    box(ctx.prop, STAIRS.x - 1.6, FY, TERRACE.z0, STAIRS.x + 1.6, FY + 0.012, B.z0, COL.velvet);
    // Balustrade along the terrace's front, either side of the steps, and down its ends.
    const bal = (x0, z0, x1, z1) => {
      const along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
      const len = along ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
      const n = Math.max(1, Math.round(len / 0.45));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
        ctx.prop.cylinder(x, FY, z, 0.09, 0.07, 0.85, 6, C(COL.stone), false);
      }
      box(ctx.prop, Math.min(x0, x1) - 0.12, FY + 0.85, Math.min(z0, z1) - 0.12, Math.max(x0, x1) + 0.12, FY + 1.0, Math.max(z0, z1) + 0.12, COL.stone);
      block(world, Math.min(x0, x1) - 0.12, FY - 0.2, Math.min(z0, z1) - 0.12, Math.max(x0, x1) + 0.12, FY + 1.0, Math.max(z0, z1) + 0.12, 'railing', F().SOLID | F().SHOTS);
    };
    bal(TERRACE.x0 + 0.2, TERRACE.z0 + 0.2, STAIRS.x - STAIRS.w / 2 - 0.2, TERRACE.z0 + 0.2);
    bal(STAIRS.x + STAIRS.w / 2 + 0.2, TERRACE.z0 + 0.2, TERRACE.x1 - 0.2, TERRACE.z0 + 0.2);
    bal(TERRACE.x0 + 0.2, TERRACE.z0 + 0.2, TERRACE.x0 + 0.2, TERRACE.z1 - 0.1);
    bal(TERRACE.x1 - 0.2, TERRACE.z0 + 0.2, TERRACE.x1 - 0.2, TERRACE.z1 - 0.1);
    // Gilded gulls on plinths at the foot of the steps.
    for (const sx of [-1, 1]) {
      const x = STAIRS.x + sx * (STAIRS.w / 2 + 2.4), z = STAIRS.z0 + 1.6;
      solid(world, ctx.concrete, x - 1.1, KERB, z - 1.1, x + 1.1, KERB + 2.2, z + 1.1, COL.marble, null, 'monument');
      ctx.screen.box(x - 1.12, KERB + 2.0, z - 1.12, x + 1.12, KERB + 2.12, z + 1.12, C(COL.goldBright, 1.4));
      gull(ctx.prop, x, KERB + 2.2, z, sx < 0 ? -PI / 4 : PI / 4, 1.0, C(COL.gold));
      block(world, x - 0.8, KERB + 2.2, z - 0.8, x + 0.8, KERB + 4.0, z + 0.8, 'monument', F().SOLID | F().SHOTS);
    }
    // Fountains in the forecourt, either side.
    for (const qx of [1008, 1084]) fountain(world, qx, -40.5);
    // Planters with palms along the forecourt's street edge (the steps and fountains between).
    for (const x of [995, 1022, 1070, 1097]) world.addProp('planter', x, KERB, SITE.z0 + 1.4, 0, 1);
    for (const x of [1000, 1016, 1076, 1092]) world.addProp('palmTall', x, KERB, -34.5, x, 1);
    for (let z = B.z0 + 4; z < B.z1 - 2; z += 9) world.addProp('palm', 1096.5, KERB, z, z, 1);

    // --- the hall (FY..ROOF): white with gold fins, the door portal, the parapet.
    const wallC = C(0xf7f2e8);
    const hall = (x0, z0, x1, z1) => box(ctx.b, x0, FY, z0, x1, ROOF + 1.3, z1, wallC);
    hall(B.x0, B.z0, DOOR.x0, B.z0 + T);
    hall(DOOR.x1, B.z0, B.x1, B.z0 + T);
    box(ctx.b, DOOR.x0, FY + DOOR.h, B.z0, DOOR.x1, ROOF + 1.3, B.z0 + T, wallC);
    hall(B.x0, B.z1 - T, B.x1, B.z1);
    hall(B.x0, B.z0, B.x0 + T, B.z1);
    hall(B.x1 - T, B.z0, B.x1, B.z1);
    block(world, B.x0, FY, B.z0, DOOR.x0, ROOF + 1.3, B.z0 + T, 'building');
    block(world, DOOR.x1, FY, B.z0, B.x1, ROOF + 1.3, B.z0 + T, 'building');
    block(world, DOOR.x0, FY + DOOR.h, B.z0, DOOR.x1, ROOF + 1.3, B.z0 + T, 'building');
    block(world, B.x0, FY, B.z1 - T, B.x1, ROOF + 1.3, B.z1, 'building');
    block(world, B.x0, FY, B.z0, B.x0 + T, ROOF + 1.3, B.z1, 'building');
    block(world, B.x1 - T, FY, B.z0, B.x1, ROOF + 1.3, B.z1, 'building');
    // Gold fins up the front and the west face, teal glass between them (no windows into a casino).
    for (let x = B.x0 + 2; x <= B.x1 - 1.5; x += 4) {
      if (x > DOOR.x0 - 1 && x < DOOR.x1 + 1) continue;
      box(ctx.prop, x - 0.18, FY + 0.2, B.z0 - 0.5, x + 0.18, ROOF + 1.6, B.z0, COL.gold);
      if (x + 2 < B.x1 - 1 && !(x + 2 > DOOR.x0 - 1 && x + 2 < DOOR.x1 + 1)) box(ctx.prop, x + 0.3, FY + 1.2, B.z0 - 0.06, x + 3.7, ROOF - 0.4, B.z0, COL.glassTeal);
    }
    for (let z = B.z0 + 2; z <= B.z1 - 1.5; z += 4) {
      box(ctx.prop, B.x0 - 0.5, FY + 0.2, z - 0.18, B.x0, ROOF + 1.6, z + 0.18, COL.gold);
      box(ctx.prop, B.x0 - 0.06, FY + 1.2, z + 0.3, B.x0, ROOF - 0.4, z + 3.7, COL.glassTeal);
    }
    // The door portal: a gold frame, a marquee of bulbs over it.
    box(ctx.prop, DOOR.x0 - 1.2, FY, B.z0 - 0.7, DOOR.x0, FY + DOOR.h + 1.2, B.z0, COL.gold);
    box(ctx.prop, DOOR.x1, FY, B.z0 - 0.7, DOOR.x1 + 1.2, FY + DOOR.h + 1.2, B.z0, COL.gold);
    box(ctx.prop, DOOR.x0 - 1.2, FY + DOOR.h, B.z0 - 0.7, DOOR.x1 + 1.2, FY + DOOR.h + 1.2, B.z0, COL.gold);
    for (const x of [DOOR.x0 - 1.2, DOOR.x1]) block(world, x, FY, B.z0 - 0.7, x + 1.2, FY + DOOR.h + 1.2, B.z0, 'building');
    for (let x = DOOR.x0 - 0.9; x <= DOOR.x1 + 0.9; x += 0.6) ctx.screen.box(x - 0.1, FY + DOOR.h + 0.5, B.z0 - 0.76, x + 0.1, FY + DOOR.h + 0.7, B.z0 - 0.7, C(0xfff0b0, 2.2));
    // A canopy over the terrace, gold edged, lit underneath.
    box(ctx.prop, STAIRS.x - 11.8, FY + 4.6, TERRACE.z0 + 0.4, STAIRS.x + 11.8, FY + 5.0, B.z0, COL.tealDark, { bottom: true });
    ctx.screen.box(STAIRS.x - 11.85, FY + 4.9, TERRACE.z0 + 0.35, STAIRS.x + 11.85, FY + 5.15, TERRACE.z0 + 0.4, C(COL.goldBright, 1.6));
    ctx.screen.box(STAIRS.x - 10.5, FY + 4.58, TERRACE.z0 + 1, STAIRS.x + 10.5, FY + 4.6, B.z0 - 0.5, C(0xfff1c8, 1.3));
    for (const x of [STAIRS.x - 11.2, STAIRS.x + 11.2]) {
      ctx.prop.cylinder(x, FY, TERRACE.z0 + 0.8, 0.22, 0.22, 4.6, 10, C(COL.gold), false);
      block(world, x - 0.22, FY, TERRACE.z0 + 0.58, x + 0.22, FY + 4.6, TERRACE.z0 + 1.02, 'pole', F().SOLID | F().SHOTS);
    }
    block(world, STAIRS.x - 11.8, FY + 4.6, TERRACE.z0 + 0.4, STAIRS.x + 11.8, FY + 5.0, B.z0, 'building', F().SOLID | F().SHOTS | F().CAMERA);
    // Gold bands round the hall's top and a lit cornice.
    for (const [x0, z0, x1, z1] of [[B.x0 - 0.1, B.z0 - 0.55, B.x1 + 0.1, B.z0 - 0.4], [B.x0 - 0.55, B.z0, B.x0 - 0.4, B.z1 + 0.1]]) {
      ctx.screen.box(x0, ROOF + 0.9, z0, x1, ROOF + 1.15, z1, C(COL.goldBright, 2));
      ctx.screen.box(x0, FY + 0.6, z0, x1, FY + 0.75, z1, C(COL.goldBright, 1.6));
    }
    // The roof: deck, parapet (the walls go up to ROOF + 1.3), the helipad, the lift house.
    ctx.concrete.box(B.x0 + T, CEIL, B.z0 + T, B.x1 - T, ROOF, B.z1 - T, C(0x9a958c), { skip: { n: true, s: true, e: true, w: true } });
    block(world, B.x0 + T, CEIL, B.z0 + T, B.x1 - T, ROOF, B.z1 - T, 'roof');
    ctx.decal.cylinder(PAD.x, ROOF + 0.005, PAD.z, PAD.r, PAD.r, 0.006, 28, C(0x2d3138), true);
    ctx.screen.cylinder(PAD.x, ROOF + 0.012, PAD.z, PAD.r - 0.25, PAD.r - 0.25, 0.012, 28, C(0xf2c500, 1.2), false);
    for (const [x0, z0, x1, z1] of [[-1.6, -2.4, -1.0, 2.4], [1.0, -2.4, 1.6, 2.4], [-1.0, -0.3, 1.0, 0.3]]) ctx.marks.box(PAD.x + x0, ROOF + 0.02, PAD.z + z0, PAD.x + x1, ROOF + 0.025, PAD.z + z1, C(0xffffff), { skip: { n: true, s: true, e: true, w: true } });
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * PI * 2;
      ctx.screen.box(PAD.x + Math.cos(a) * PAD.r - 0.1, ROOF, PAD.z + Math.sin(a) * PAD.r - 0.1, PAD.x + Math.cos(a) * PAD.r + 0.1, ROOF + 0.15, PAD.z + Math.sin(a) * PAD.r + 0.1, C(0x7dff6a, 2));
    }
    const L = LIFTHOUSE;
    wallRun(world, ctx.concrete, 'z', L.x0 + 0.15, L.z0, L.z1 - T, ROOF, ROOF + L.h, 0.3, COL.stone, [[L.door0, L.door1, ROOF + 2.4]], 'building');
    solid(world, ctx.concrete, L.x0, ROOF, L.z0, L.x1 - T, ROOF + L.h, L.z0 + 0.3, COL.stone, null, 'building');
    solid(world, ctx.concrete, L.x0, ROOF, L.z1 - T, L.x1, ROOF + L.h, L.z1, COL.stone, null, 'building');
    solid(world, ctx.concrete, L.x1 - T, ROOF, L.z0, L.x1, ROOF + L.h, L.z1, COL.stone, null, 'building');
    solid(world, ctx.concrete, L.x0, ROOF + L.h, L.z0, L.x1, ROOF + L.h + 0.3, L.z1, COL.stone, { bottom: true }, 'roof');
    box(ctx.prop, L.x1 - T - 0.04, ROOF, L.door0 - 0.2, L.x1 - T - 0.02, ROOF + 2.5, L.door1 + 0.2, COL.brass); // the lift's doors inside
    ctx.screen.box(L.x1 - T - 0.05, ROOF + 1.1, L.door1 + 0.35, L.x1 - T - 0.04, ROOF + 1.4, L.door1 + 0.5, C(0xffb000, 1.8));
    box(ctx.prop, L.x0 - 0.05, ROOF + 2.4, L.door0 - 0.15, L.x0 + 0.05, ROOF + 2.6, L.door1 + 0.15, COL.gold);
    // Rooftop plant: two units by the lift house (solid).
    solid(world, ctx.prop, 1074, ROOF, 3, 1080, ROOF + 1.9, 6.5, COL.steel, null, 'metal');
    solid(world, ctx.prop, 1048, ROOF, 2, 1053, ROOF + 1.6, 6, COL.steel, null, 'metal');

    // --- the tower: the hotel's teal glass slab with gold bands, a crown and the gull.
    buildTower(world);
    // --- the big name over the doors, the pylon on the corner, the tower's names.
    const sign = (spec) => VH.Landmarks.sign(world, spec);
    const GOLD = { fg: '#ffe08a', glow: '#ffb000', outline: '#37e8ff', bg: ['#08262a', '#0c3438'] };
    sign({ x: STAIRS.x, y: FY + 7.4, z: B.z0 - 0.75, yaw: PI, w: 24, h: 3.6, lines: ['THE GILDED GULL', 'CASINO · HOTEL'], style: 'neon', colors: GOLD, posts: false, oneSided: true });
    sign({ x: (TOWER.x0 + TOWER.x1) / 2, y: TOWER.top - 4, z: TOWER.z0 - 0.3, yaw: PI, w: 22, h: 4.6, lines: ['GILDED GULL'], style: 'neon', colors: GOLD, posts: false, oneSided: true });
    sign({ x: TOWER.x0 - 0.3, y: TOWER.top - 4, z: (TOWER.z0 + TOWER.z1) / 2, yaw: -PI / 2, w: 10, h: 4.0, lines: ['GILDED', 'GULL'], style: 'neon', colors: GOLD, posts: false, oneSided: true });
    // The pylon on the corner of the Strand and Paloma Way: gold, a marquee both ways.
    const px = 995.5, pz = -42.5;
    solid(world, ctx.prop, px - 0.6, KERB, pz - 0.6, px + 0.6, KERB + 9, pz + 0.6, COL.gold, null, 'pole');
    box(ctx.prop, px - 0.45, KERB + 9, pz - 3.4, px + 0.45, KERB + 14.6, pz + 3.4, COL.tealDark);
    sign({ x: px, y: KERB + 11.8, z: pz, yaw: PI / 2, w: 6.6, h: 5.2, lines: ['THE GILDED', 'GULL', 'SLOTS · 21 · ROULETTE'], style: 'neon', colors: GOLD, posts: false, twoSided: true });
    gull(ctx.screen, px, KERB + 14.6, pz, PI / 2, 1.4, C(COL.goldBright, 2.2));
  }

  /** A stylised gull, wings up in a shallow M: beams merged into a surface. */
  function gull(surf, x, y, z, yaw, k, color) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const Q = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
    const pts = [[-1.6, 1.1, 0], [-0.7, 0.75, 0.15], [0, 0.45, 0.25], [0.7, 0.75, 0.15], [1.6, 1.1, 0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = Q(pts[i][0] * k, pts[i][1] * k, pts[i][2] * k), b = Q(pts[i + 1][0] * k, pts[i + 1][1] * k, pts[i + 1][2] * k);
      beam(surf, a[0], a[1], a[2], b[0], b[1], b[2], 0.16 * k, color);
    }
    // The body and head.
    const h0 = Q(0, 0.42 * k, -0.25 * k), h1 = Q(0, 0.5 * k, 0.7 * k);
    beam(surf, h0[0], h0[1], h0[2], h1[0], h1[1], h1[2], 0.24 * k, color);
    const st = Q(0, 0, 0), sb = Q(0, 0.42 * k, 0);
    beam(surf, st[0], st[1], st[2], sb[0], sb[1], sb[2], 0.12 * k, color);
  }

  function fountain(world, qx, qz) {
    const fctx = world.ctxAt(qx, qz);
    fctx.concrete.cylinder(qx, KERB, qz, 3.6, 3.6, 0.6, 18, C(COL.marble), true, C(COL.marble));
    fctx.screen.cylinder(qx, KERB + 0.45, qz, 3.25, 3.25, 0.2, 18, C(0x3fb8c8, 0.85), true);
    fctx.prop.cylinder(qx, KERB + 0.6, qz, 0.45, 0.3, 1.4, 8, C(COL.gold), false);
    fctx.prop.cylinder(qx, KERB + 2.0, qz, 1.5, 1.2, 0.22, 14, C(COL.gold), true);
    fctx.screen.cylinder(qx, KERB + 2.22, qz, 0.14, 0.03, 1.5, 6, C(0xcff4ff, 1.3), true);
    gull(fctx.prop, qx, KERB + 2.22, qz, PI, 0.45, C(COL.gold));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * PI * 2;
      fctx.screen.cylinder(qx + Math.cos(a) * 2.5, KERB + 0.6, qz + Math.sin(a) * 2.5, 0.08, 0.03, 1.1, 5, C(0xcff4ff, 1.2), true); // solidity: passable (water jets)
    }
    for (let k = 0; k < 8; k++) world.physics.addOrientedBox(qx, qz, 3.6 * 0.981, 3.6 * 0.195, (k * PI) / 8, 0, KERB + 0.6, 'wall', F().SOLID | F().SHOTS);
    world.physics.addBox(qx - 0.5, 0, qz - 0.5, qx + 0.5, KERB + 2.6, qz + 0.5, 'wall');
    for (let k = 0; k < 8; k++) world.physics.addOrientedBox(qx, qz, 1.5 * 0.981, 1.5 * 0.195, (k * PI) / 8, KERB + 2.0, KERB + 2.22, 'metal', F().SOLID | F().SHOTS);
  }

  function buildTower(world) {
    const ctx = world.ctxAt((TOWER.x0 + TOWER.x1) / 2, (TOWER.z0 + TOWER.z1) / 2);
    const t = TOWER;
    const y0 = ROOF, h = t.top - ROOF;
    const glass = C(0x2a7d84);
    const floors = Math.round(h / 3.4);
    const fac = [0.9, 0.72, 1, 31];
    const bays = (len) => Math.max(1, Math.round(len / 2.6));
    ctx.b.wall([t.x1, y0, t.z0], -1, 0, t.x1 - t.x0, h, glass, null, [0, bays(t.x1 - t.x0), 0, floors], fac);
    ctx.b.wall([t.x0, y0, t.z1], 1, 0, t.x1 - t.x0, h, glass, null, [0, bays(t.x1 - t.x0), 0, floors], fac);
    ctx.b.wall([t.x1, y0, t.z1], 0, -1, t.z1 - t.z0, h, glass, null, [0, bays(t.z1 - t.z0), 0, floors], fac);
    ctx.b.wall([t.x0, y0, t.z0], 0, 1, t.z1 - t.z0, h, glass, null, [0, bays(t.z1 - t.z0), 0, floors], fac);
    ctx.prop.topRect(t.x0, t.z0, t.x1, t.z1, t.top, C(0x7a756c));
    world.physics.addBox(t.x0, ROOF - 0.5, t.z0, t.x1, t.top, t.z1, 'building');
    // Gold bands every eight floors, gold corners, a lit crown.
    const gold = C(COL.goldBright, 1.8);
    for (let y = y0 + 3.4 * 8; y < t.top - 6; y += 3.4 * 8) {
      ctx.screen.box(t.x0 - 0.12, y, t.z0 - 0.12, t.x1 + 0.12, y + 0.35, t.z0, gold);
      ctx.screen.box(t.x0 - 0.12, y, t.z0, t.x0, y + 0.35, t.z1 + 0.12, gold);
      ctx.screen.box(t.x0 - 0.12, y, t.z1, t.x1 + 0.12, y + 0.35, t.z1 + 0.12, gold);
    }
    for (const [x, z] of [[t.x0, t.z0], [t.x1, t.z0], [t.x0, t.z1], [t.x1, t.z1]]) box(ctx.prop, x - 0.35, y0, z - 0.35, x + 0.35, t.top + 1.2, z + 0.35, COL.gold);
    box(ctx.prop, t.x0 - 0.4, t.top, t.z0 - 0.4, t.x1 + 0.4, t.top + 1.2, t.z0 + 0.4, COL.gold);
    box(ctx.prop, t.x0 - 0.4, t.top, t.z1 - 0.4, t.x1 + 0.4, t.top + 1.2, t.z1 + 0.4, COL.gold);
    box(ctx.prop, t.x0 - 0.4, t.top, t.z0, t.x0 + 0.4, t.top + 1.2, t.z1, COL.gold);
    box(ctx.prop, t.x1 - 0.4, t.top, t.z0, t.x1 + 0.4, t.top + 1.2, t.z1, COL.gold);
    world.physics.addBox(t.x0 - 0.4, t.top, t.z0 - 0.4, t.x1 + 0.4, t.top + 1.2, t.z1 + 0.4, 'roof', F().SOLID | F().SHOTS | F().CAMERA | F().NOFLOOR);
    // The gull on the crown: big, gold neon, facing the Strand.
    gull(ctx.screen, (t.x0 + t.x1) / 2, t.top + 1.2, (t.z0 + t.z1) / 2, PI, 4.2, C(COL.goldBright, 2.4));
    world.physics.addBox((t.x0 + t.x1) / 2 - 0.5, t.top, (t.z0 + t.z1) / 2 - 0.5, (t.x0 + t.x1) / 2 + 0.5, t.top + 2.2, (t.z0 + t.z1) / 2 + 0.5, 'pole', F().SOLID | F().SHOTS);
    // A red beacon on top.
    ctx.screen.box((t.x0 + t.x1) / 2 - 0.2, t.top + 6.6, (t.z0 + t.z1) / 2 - 0.2, (t.x0 + t.x1) / 2 + 0.2, t.top + 7.0, (t.z0 + t.z1) / 2 + 0.2, C(0xff2a2a, 2.4));
  }

  // ------------------------------------------------------------- the floor (inside)
  function buildFloor(world, hb, hg) {
    const ph = world.physics;
    const y = FY;
    // The floor slab (its underside is the vault level's ceiling) and the carpet.
    block(world, B.x0, SLAB, B.z0, B.x1, FY, B.z1, 'floor');
    box(hb, IN.x0, FY - 0.02, IN.z0, IN.x1, FY + 0.005, IN.z1, COL.carpet, { skip: { n: true, s: true, e: true, w: true } });
    // The carpet's pattern: gold diamonds and teal dots on a 1.8 m grid (not under the cage, the offices or the bar).
    const gold = C(COL.motif), teal = C(COL.motifB), red = C(COL.carpetB);
    for (let gx = IN.x0 + 0.9; gx < IN.x1; gx += 1.8) {
      for (let gz = IN.z0 + 0.9; gz < IN.z1; gz += 1.8) {
        if (gz > CAGE.z && gx > CAGE.x0 - 0.5) continue;
        if (gx > BAR.x && gz < BAR.z1 + 1) continue;
        const d = 0.32;
        hb.quad([gx, y + 0.012, gz - d], [gx - d, y + 0.012, gz], [gx, y + 0.012, gz + d], [gx + d, y + 0.012, gz], [0, 1, 0], ((Math.round(gx) + Math.round(gz)) & 1) ? gold : red);
        hb.topRect(gx + 0.85, gz + 0.85, gx + 0.95, gz + 0.95, y + 0.012, teal);
      }
    }
    // A marble aisle from the doors to the cage, with gold edges.
    hb.topRect(1042.4, IN.z0, 1049.6, CAGE.z, y + 0.016, C(COL.marble));
    hg.box(1042.3, y + 0.016, IN.z0, 1042.45, y + 0.03, CAGE.z, C(COL.goldBright, 1.2));
    hg.box(1049.55, y + 0.016, IN.z0, 1049.7, y + 0.03, CAGE.z, C(COL.goldBright, 1.2));
    // Inside faces of the outer walls: dark damask above a wood wainscot, gold rail between.
    const wallIn = (x0, z0, x1, z1) => {
      box(hb, x0, y, z0, x1, CEIL, z1, COL.wall);
    };
    wallIn(IN.x0, IN.z0, DOOR.x0, IN.z0 + 0.02);
    wallIn(DOOR.x1, IN.z0, IN.x1, IN.z0 + 0.02);
    box(hb, DOOR.x0, y + DOOR.h, IN.z0, DOOR.x1, CEIL, IN.z0 + 0.02, COL.wall);
    wallIn(IN.x0, IN.z1 - 0.02, IN.x1, IN.z1);
    wallIn(IN.x0, IN.z0, IN.x0 + 0.02, IN.z1);
    wallIn(IN.x1 - 0.02, IN.z0, IN.x1, IN.z1);
    for (const [x0, z0, x1, z1] of [[IN.x0, IN.z0, DOOR.x0, IN.z0 + 0.06], [DOOR.x1, IN.z0, IN.x1, IN.z0 + 0.06], [IN.x0, IN.z1 - 0.06, IN.x1, IN.z1], [IN.x0, IN.z0, IN.x0 + 0.06, IN.z1], [IN.x1 - 0.06, IN.z0, IN.x1, IN.z1]]) {
      box(hb, x0, y, z0, x1, y + 1.1, z1, COL.wainscot);
      hg.box(x0, y + 1.1, z0, x1, y + 1.16, z1, C(COL.goldBright, 1.1));
      hg.box(x0, CEIL - 0.6, z0, x1, CEIL - 0.52, z1, C(COL.goldBright, 1.0));
    }
    // The door frame inside, and a gold reveal.
    box(hb, DOOR.x0 - 0.25, y, IN.z0, DOOR.x0, y + DOOR.h, IN.z0 + 0.4, COL.gold);
    box(hb, DOOR.x1, y, IN.z0, DOOR.x1 + 0.25, y + DOOR.h, IN.z0 + 0.4, COL.gold);
    box(hb, DOOR.x0 - 0.25, y + DOOR.h - 0.25, IN.z0, DOOR.x1 + 0.25, y + DOOR.h, IN.z0 + 0.4, COL.gold);
    // The ceiling: dark, coffered with gold rims, warm coves.
    hb.quad([IN.x0, CEIL, IN.z0], [IN.x1, CEIL, IN.z0], [IN.x1, CEIL, IN.z1], [IN.x0, CEIL, IN.z1], [0, -1, 0], C(COL.ceiling));
    for (let gx = IN.x0 + 6; gx < IN.x1 - 1; gx += 6) box(hb, gx - 0.25, CEIL - 0.45, IN.z0, gx + 0.25, CEIL, IN.z1, COL.coffer, { bottom: true });
    for (let gz = IN.z0 + 6; gz < IN.z1 - 1; gz += 6) box(hb, IN.x0, CEIL - 0.45, gz - 0.25, IN.x1, CEIL, gz + 0.25, COL.coffer, { bottom: true });
    // A warm lit panel in the middle of each coffer, a gold frame round it.
    for (let gx = IN.x0 + 3; gx < IN.x1 - 1; gx += 6) {
      for (let gz = IN.z0 + 3; gz < IN.z1 - 1; gz += 6) {
        hg.quad([gx - 1.3, CEIL - 0.03, gz - 1.3], [gx + 1.3, CEIL - 0.03, gz - 1.3], [gx + 1.3, CEIL - 0.03, gz + 1.3], [gx - 1.3, CEIL - 0.03, gz + 1.3], [0, -1, 0], C(0xffe2b0, 0.75));
        hb.quad([gx - 1.5, CEIL - 0.02, gz - 1.5], [gx + 1.5, CEIL - 0.02, gz - 1.5], [gx + 1.5, CEIL - 0.02, gz + 1.5], [gx - 1.5, CEIL - 0.02, gz + 1.5], [0, -1, 0], C(COL.gold));
      }
    }
    // Columns between the zones: gold-wrapped, a lit band at head height.
    for (const [cx, cz] of COLUMNS) {
      solid(world, hb, cx - 0.55, y, cz - 0.55, cx + 0.55, CEIL, cz + 0.55, COL.gold, null, 'wall');
      hg.box(cx - 0.57, y + 2.4, cz - 0.57, cx + 0.57, y + 2.55, cz + 0.57, C(0xfff0c0, 1.6));
      box(hb, cx - 0.7, y, cz - 0.7, cx + 0.7, y + 0.4, cz + 0.7, COL.woodDark);
    }
    // Chandeliers: a big ring over the statue and the pit, smaller ones over the floor.
    chandelier(hb, hg, STATUE.x, STATUE.z + 7, 3.4, 1.8);
    for (const [cx, cz] of [[1019.5, -21], [1019.5, -31 + 8], [1072, -22], [1072, -10], [1046, -6], [1036.5, -18.5], [1055.5, -18.5]]) chandelier(hb, hg, cx, cz, 1.3, 1.0);
    // Ceiling cameras: dark domes on a stem (the heist's targets).
    for (const c of PLAN.cams) {
      box(hb, c.x - 0.05, c.y + 0.05, c.z - 0.05, c.x + 0.05, CEIL, c.z + 0.05, COL.black);
      shape(hb, 'dome', () => new THREE.SphereGeometry(0.22, 10, 6, 0, PI * 2, PI / 2, PI / 2), c.x, c.y + 0.1, c.z, 0, C(0x1a1c20));
      hg.box(c.x - 0.03, c.y - 0.02, c.z - 0.03, c.x + 0.03, c.y + 0.02, c.z + 0.03, C(0xff2020, 2.5));
    }

    // --- slot banks
    for (const s of PLAN.slots) slotCabinet(world, hb, hg, s);
    for (const bk of BANKS) {
      const z0 = BANK_Z0 - PITCH / 2, z1 = BANK_Z0 + (PER_SIDE - 0.5) * PITCH;
      block(world, bk.x - 0.75, y - 0.1, z0, bk.x + 0.75, y + 2.3, z1, 'furniture', F().ALL);
      // End caps with the game's name lit up, both ends.
      const th = THEME[bk.theme];
      for (const [za, zb] of [[z0 - 0.25, z0], [z1, z1 + 0.25]]) {
        solid(world, hb, bk.x - 0.8, y, za, bk.x + 0.8, y + 2.6, zb, th.body, null, 'furniture', F().SOLID | F().SHOTS);
        const zf = za < z0 ? za - 0.01 : zb + 0.01;
        hg.box(bk.x - 0.7, y + 2.0, Math.min(zf, zf + (za < z0 ? -0.02 : 0.02)), bk.x + 0.7, y + 2.5, Math.max(zf, zf + (za < z0 ? -0.02 : 0.02)), C(th.glow, 1.8));
        hg.box(bk.x - 0.75, y + 0.15, Math.min(zf, zf + (za < z0 ? -0.02 : 0.02)), bk.x + 0.75, y + 0.25, Math.max(zf, zf + (za < z0 ? -0.02 : 0.02)), C(th.glow2, 1.6));
      }
      // A lit sign hung over the bank.
      hg.box(bk.x - 0.08, CEIL - 2.4, z0 + 2, bk.x + 0.08, CEIL - 1.6, z1 - 2, C(th.glow, 1.7));
      box(hb, bk.x - 0.02, CEIL - 1.6, (z0 + z1) / 2 - 0.02, bk.x + 0.02, CEIL - 0.45, (z0 + z1) / 2 + 0.02, COL.black);
    }

    // --- tables
    for (const t of PLAN.tables) {
      if (t.kind === 'bj') blackjackTable(world, hb, hg, t);
      else rouletteTable(world, hb, hg, t);
    }
    // --- the statue: a gilded gull with its wings up on a round marble plinth, a lit ring.
    hb.cylinder(STATUE.x, y, STATUE.z, STATUE.r, STATUE.r, 0.5, 20, C(COL.marble), true);
    hb.cylinder(STATUE.x, y + 0.5, STATUE.z, 0.9, 0.7, 1.6, 12, C(COL.marble), true);
    hg.cylinder(STATUE.x, y + 0.5, STATUE.z, STATUE.r + 0.02, STATUE.r + 0.02, 0.06, 20, C(COL.goldBright, 1.4), false);
    gull(hb, STATUE.x, y + 2.1, STATUE.z, PI, 1.2, C(COL.gold));
    for (let k = 0; k < 8; k++) ph.addOrientedBox(STATUE.x, STATUE.z, STATUE.r * 0.981, STATUE.r * 0.195, (k * PI) / 8, y - 0.1, y + 0.5, 'monument', F().SOLID | F().SHOTS);
    block(world, STATUE.x - 0.8, y, STATUE.z - 0.8, STATUE.x + 0.8, y + 3.6, STATUE.z + 0.8, 'monument', F().SOLID | F().SHOTS);

    // --- the high-limit room: velvet walls, a gold door frame, its own little chandelier.
    const hw = 0.25;
    wallRun(world, hb, 'z', HL.x1, HL.z0, HL.z1, y, CEIL, hw, COL.velvet, [[HL.door0, HL.door1, y + 3.0]]);
    wallRun(world, hb, 'x', HL.z0, HL.x0, HL.x1 + hw / 2, y, CEIL, hw, COL.velvet, []);
    for (const z of [HL.door0, HL.door1]) box(hb, HL.x1 - 0.2, y, z - 0.12, HL.x1 + 0.2, y + 3.1, z + 0.12, COL.gold);
    box(hb, HL.x1 - 0.2, y + 3.0, HL.door0 - 0.12, HL.x1 + 0.2, y + 3.2, HL.door1 + 0.12, COL.gold);
    hg.box(HL.x1 + 0.13, y + 3.3, HL.door0 - 0.4, HL.x1 + 0.16, y + 3.9, HL.door1 + 0.4, C(COL.goldBright, 1.5)); // (the "GILDED ROOM" plaque: a lit panel)
    hb.topRect(HL.x0, HL.z0 + hw / 2, HL.x1 - hw / 2, HL.z1, y + 0.02, C(0x14244a)); // its own blue carpet
    for (let gx = HL.x0 + 1; gx < HL.x1 - 1; gx += 2) for (let gz = HL.z0 + 1; gz < HL.z1 - 0.5; gz += 2) hb.topRect(gx - 0.12, gz - 0.12, gx + 0.12, gz + 0.12, y + 0.026, C(COL.motif));
    chandelier(hb, hg, (HL.x0 + HL.x1) / 2, (HL.z0 + HL.z1) / 2, 1.6, 1.2);
    // Brass stanchions and a rope either side of the door (the host stands by them).
    for (const z of [HL.door0 - 0.9, HL.door1 + 0.9]) {
      hb.cylinder(HL.x1 + 0.9, y, z, 0.05, 0.05, 1.0, 6, C(COL.brass), false);
      hb.cylinder(HL.x1 + 0.9, y, z, 0.18, 0.18, 0.05, 10, C(COL.brass), true);
      block(world, HL.x1 + 0.75, y, z - 0.15, HL.x1 + 1.05, y + 1.0, z + 0.15, 'pole', F().SOLID | F().SHOTS);
    }
    // High-limit slots along the west wall.
    // (slotList put them in PLAN.slots; their bank collider:)
    block(world, HL_SLOTS.x, y - 0.1, HL_SLOTS.z0 - 0.6, HL_SLOTS.x + 0.75, y + 2.3, HL_SLOTS.z0 + (HL_SLOTS.n - 1) * 1.3 + 0.6, 'furniture', F().SOLID | F().SHOTS);
    // A sofa and a side table in the room.
    sofa(world, hb, 1022, -8.4, 0);
    sofa(world, hb, 1003.2, 5.6, PI / 2);

    // --- the cashier's cage: a stone front with four brass-barred windows.
    const cy0 = y, cy1 = CEIL;
    const cw = CAGE.windows;
    const openings = cw.map((x) => [x - 1.2, x + 1.2, y + 2.7]);
    // Below the counters: solid; the window openings themselves get a counter and bars.
    wallRun(world, hb, 'x', CAGE.z, CAGE.x0, CAGE.x1, cy0, cy1, 0.3, COL.woodDark, openings);
    for (const x of cw) {
      solid(world, hb, x - 1.2, y, CAGE.z - 0.45, x + 1.2, y + 1.1, CAGE.z + 0.15, COL.woodDark, null, 'furniture');
      box(hb, x - 1.25, y + 1.1, CAGE.z - 0.5, x + 1.25, y + 1.16, CAGE.z + 0.2, COL.marble);
      for (let bx = x - 1.1; bx <= x + 1.11; bx += 0.18) hb.cylinder(bx, y + 1.16, CAGE.z - 0.05, 0.015, 0.015, 1.54, 4, C(COL.brass), false);
      box(hb, x - 1.2, y + 2.6, CAGE.z - 0.1, x + 1.2, y + 2.7, CAGE.z + 0.05, COL.brass);
      block(world, x - 1.2, y + 1.1, CAGE.z - 0.1, x + 1.2, y + 2.7, CAGE.z + 0.05, 'railing', F().SOLID | F().CAMERA); // the bars stop people, not shots
      hg.box(x - 0.5, y + 2.95, CAGE.z - 0.17, x + 0.5, y + 3.25, CAGE.z - 0.15, C(COL.goldBright, 1.5)); // a lit number over each
    }
    hg.box(CAGE.x0 + 2, y + 4.2, CAGE.z - 0.17, CAGE.x1 - 2, y + 5.0, CAGE.z - 0.15, C(0xffe08a, 1.8)); // "CASHIER"
    // Inside the cage: a back counter, safes and a desk.
    solid(world, hb, CAGE.x0 + 0.2, y, IN.z1 - 0.8, CAGE.x1 - 0.2, y + 1.0, IN.z1, COL.woodDark, null, 'furniture');
    for (let x = CAGE.x0 + 1; x < CAGE.x1 - 1; x += 3.2) solid(world, hb, x, y + 1.0, IN.z1 - 0.7, x + 1.2, y + 2.3, IN.z1, COL.steelDark, null, 'metal');
    box(hb, CAGE.x0 + 0.02, y, CAGE.z, CAGE.x0 + 0.05, CEIL, IN.z1, COL.wall);
    // The cage's side walls (west; the staff corridor wall is the east).
    wallRun(world, hb, 'z', CAGE.x0, CAGE.z, IN.z1, y, CEIL, 0.3, COL.woodDark, []);
    // --- the staff side: the staff door (keycard), the corridor, the security office, the lift.
    wallRun(world, hb, 'x', STAFF.z, CAGE.x1, IN.x1, y, CEIL, 0.3, COL.wall, [[STAFF.door0, STAFF.door1, y + 2.4]]);
    wallRun(world, hb, 'z', CAGE.x1, STAFF.z, IN.z1, y, CEIL, 0.3, COL.woodDark, []);
    box(hb, STAFF.door0 - 0.1, y, STAFF.z - 0.2, STAFF.door1 + 0.1, y + 2.5, STAFF.z - 0.16, COL.wainscot);
    hg.box(STAFF.door1 + 0.25, y + 1.2, STAFF.z - 0.2, STAFF.door1 + 0.45, y + 1.5, STAFF.z - 0.17, C(0xff3030, 2)); // the keypad's light
    hb.topRect(CAGE.x1, STAFF.z, IN.x1, IN.z1, y + 0.03, C(0x55504a)); // plain lino back there
    // The security office: a wall of monitors, two desks, a door from the corridor.
    wallRun(world, hb, 'x', SEC.z0, SEC.x0, SEC.x1, y, CEIL, 0.25, COL.cream, [[SEC.door0, SEC.door1, y + 2.4]]);
    wallRun(world, hb, 'z', SEC.x0, SEC.z0, SEC.z1, y, CEIL, 0.25, COL.cream, []);
    wallRun(world, hb, 'z', SEC.x1, SEC.z0, SEC.z1, y, CEIL, 0.25, COL.cream, []);
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 2; j++) {
        const x0 = SEC.x0 + 1.4 + i * 2.4, yy = y + 1.4 + j * 1.0;
        box(hb, x0 - 0.05, yy - 0.05, IN.z1 - 0.14, x0 + 2.15, yy + 0.85, IN.z1 - 0.02, COL.black);
        hg.box(x0, yy, IN.z1 - 0.16, x0 + 2.1, yy + 0.8, IN.z1 - 0.14, C([0x4a8a6a, 0x5a7a9a, 0x6a6a7a][(i + j) % 3], 0.9));
      }
    }
    solid(world, hb, SEC.x0 + 1.2, y, IN.z1 - 1.6, SEC.x1 - 1.2, y + 0.85, IN.z1 - 0.9, COL.steelDark, null, 'furniture');
    box(hb, SEC.x0 + 1.2, y + 0.85, IN.z1 - 1.65, SEC.x1 - 1.2, y + 0.9, IN.z1 - 0.85, COL.black);
    hg.box(PLAN.secDesk.x - 0.4, y + 0.9, PLAN.secDesk.z + 0.4, PLAN.secDesk.x + 0.4, y + 0.92, PLAN.secDesk.z + 0.7, C(0x37e8ff, 1.6)); // the console the hack runs on
    // The lift: a brass door pair in the corridor's south wall.
    wallRun(world, hb, 'x', LIFT.z0, SEC.x1, IN.x1, y, CEIL, 0.25, COL.cream, [[LIFT.door0, LIFT.door1, y + 2.5]]);
    wallRun(world, hb, 'z', LIFT.x0, LIFT.z0, IN.z1, y, CEIL, 0.25, COL.cream, []);
    liftCar(world, hb, hg, y);

    // --- the bar: a long lit counter, the back bar of bottles, stools; the lounge.
    const bx = BAR.x;
    solid(world, hb, bx, y, BAR.z0, bx + 1.1, y + 1.1, BAR.z1, COL.wood, null, 'furniture');
    box(hb, bx - 0.15, y + 1.1, BAR.z0 - 0.15, bx + 1.15, y + 1.18, BAR.z1 + 0.15, COL.marble);
    hg.box(bx - 0.02, y + 0.15, BAR.z0, bx - 0.005, y + 0.25, BAR.z1, C(COL.goldBright, 1.6));
    for (const z of [BAR.z0, BAR.z1 - 1.1]) solid(world, hb, bx, y, z, BAR.back, y + 1.1, z + 1.1, COL.wood, null, 'furniture'); // the returns to the wall
    // The back bar: shelves of bottles (lit), a mirror, the till.
    box(hb, BAR.back - 0.5, y, BAR.z0 + 1.2, BAR.back, y + 1.0, BAR.z1 - 1.2, COL.woodDark);
    block(world, BAR.back - 0.5, y, BAR.z0 + 1.2, BAR.back, y + 1.0, BAR.z1 - 1.2, 'furniture', F().SOLID | F().SHOTS);
    box(hb, BAR.back - 0.05, y + 1.0, BAR.z0 + 1.2, BAR.back, y + 3.6, BAR.z1 - 1.2, 0x8fa3a8);
    const bottleCols = [0x3ad06a, 0xffb02a, 0xff4a6a, 0x7ad7ff, 0xf4f0e0, 0xb46aff];
    for (const sy of [1.35, 2.0, 2.65]) {
      box(hb, BAR.back - 0.4, y + sy - 0.05, BAR.z0 + 1.2, BAR.back - 0.05, y + sy, BAR.z1 - 1.2, COL.brass);
      for (let z = BAR.z0 + 1.4; z < BAR.z1 - 1.3; z += 0.16) {
        const k = Math.floor(z * 7.31) % bottleCols.length;
        hg.box(BAR.back - 0.3, y + sy, z - 0.04, BAR.back - 0.22, y + sy + 0.28 + (k % 3) * 0.04, z + 0.04, C(bottleCols[(k + 6) % 6], 1.1));
      }
    }
    hg.box(BAR.back - 0.02, y + 3.8, BAR.z0 + 3, BAR.back - 0.01, y + 4.5, BAR.z1 - 3, C(0x37e8ff, 1.8)); // "THE CROW'S NEST" bar sign
    for (let z = BAR.z0 + 1.0; z < BAR.z1 - 0.5; z += 1.25) stool(world, hb, bx - 0.75, z, 0.78);
    // The lounge: sofas round low tables, and a white baby grand.
    for (const [lx, lz] of [[1066, -28], [1066, -20], [1072, -14.5]]) {
      sofa(world, hb, lx, lz - 1.5, 0);
      sofa(world, hb, lx, lz + 1.5, PI);
      solid(world, hb, lx - 0.6, y, lz - 0.4, lx + 0.6, y + 0.45, lz + 0.4, COL.woodDark, null, 'furniture', F().SOLID | F().SHOTS);
      hg.box(lx - 0.08, y + 0.45, lz - 0.08, lx + 0.08, y + 0.6, lz + 0.08, C(0xfff0c0, 1.4)); // a candle
    }
    piano(world, hb, hg, 1072.5, -26.5);
    // Plants in gold pots round the edges.
    for (const [px, pz] of [[1001.6, -30.6], [1032, -30.6], [1060, -30.6], [1090.4, -30.6], [1032, -2.2], [1060, -2.2]]) plant(world, hb, px, pz);
  }

  function chandelier(hb, hg, cx, cz, r, k) {
    const y = CEIL - 0.45;
    box(hb, cx - 0.03, y - 1.0 * k, cz - 0.03, cx + 0.03, y, cz + 0.03, COL.brass);
    hb.cylinder(cx, y - 1.2 * k, cz, r, r * 0.92, 0.12, 18, C(COL.brass), true);
    hg.cylinder(cx, y - 1.9 * k, cz, r * 0.2, r * 0.55, 0.6 * k, 10, C(0xfff4d8, 1.6), true);
    const n = Math.max(10, Math.round(r * 9));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2;
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      hg.box(x - 0.05, y - 1.2 * k - 0.55 * k, z - 0.05, x + 0.05, y - 1.2 * k, z + 0.05, C(0xfff6e0, 1.9));
      const x2 = cx + Math.cos(a) * r * 0.6, z2 = cz + Math.sin(a) * r * 0.6;
      if (i % 2 === 0) hg.box(x2 - 0.04, y - 1.2 * k - 0.85 * k, z2 - 0.04, x2 + 0.04, y - 1.2 * k - 0.2, z2 + 0.04, C(0xfff0c8, 1.6));
    }
  }

  function slotCabinet(world, hb, hg, s) {
    const th = THEME[s.theme];
    const y = s.y;
    const cx = s.x, cz = s.z, yaw = s.yaw;
    obox(hb, cx, cz, yaw, 0, 0, 0.3, 0.35, y, y + 0.78, th.body); //              base
    obox(hb, cx, cz, yaw, 0, 0.32, 0.3, 0.06, y + 0.78, y + 0.86, th.trim); //    the button deck's lip
    obox(hb, cx, cz, yaw, 0, -0.06, 0.3, 0.29, y + 0.78, y + 1.98, th.body); //    the head
    obox(hb, cx, cz, yaw, -0.29, 0.0, 0.015, 0.32, y + 0.78, y + 2.0, th.trim); // trim strips
    obox(hb, cx, cz, yaw, 0.29, 0.0, 0.015, 0.32, y + 0.78, y + 2.0, th.trim);
    const [fx, fz] = P(cx, cz, yaw, 0, 0.235);
    // The screen: three reels (the middle row lit), the button deck, the topper.
    const reel = [th.glow2, th.glow, th.glow2];
    for (let i = 0; i < 3; i++) {
      const [rx, rz] = P(cx, cz, yaw, (i - 1) * 0.16, 0.236);
      hg.orientedBox(rx, rz, 0.065, 0.004, yaw, y + 1.18, y + 1.56, C(0xf8f4e8, 1.1));
      hg.orientedBox(P(cx, cz, yaw, (i - 1) * 0.16, 0.241)[0], P(cx, cz, yaw, (i - 1) * 0.16, 0.241)[1], 0.045, 0.002, yaw, y + 1.32, y + 1.42, C(reel[i], 1.5));
    }
    hg.orientedBox(fx, fz, 0.26, 0.004, yaw, y + 1.62, y + 1.82, C(th.glow, 1.3)); // the pay line / credits strip
    const [bx, bz] = P(cx, cz, yaw, 0, 0.36);
    hg.orientedBox(bx, bz, 0.22, 0.02, yaw, y + 0.86, y + 0.9, C(th.glow2, 1.4)); // buttons
    const [tx, tz] = P(cx, cz, yaw, 0, 0.0);
    hg.orientedBox(tx, tz, 0.28, 0.24, yaw, y + 1.98, y + 2.24, C(th.glow, 1.5)); //  topper
    // The stool.
    stool(world, hb, s.seat.x, s.seat.z, 0.72);
  }

  function stool(world, hb, x, z, h) {
    const y = FY;
    hb.cylinder(x, y, z, 0.22, 0.22, 0.04, 10, C(COL.brass), true);
    hb.cylinder(x, y + 0.04, z, 0.04, 0.04, h - 0.1, 6, C(COL.brass), false);
    hb.cylinder(x, y + h - 0.08, z, 0.2, 0.21, 0.1, 10, C(COL.velvet), true);
    world.physics.addBox(x - 0.18, y, z - 0.18, x + 0.18, y + h, z + 0.18, 'furniture', F().SOLID | F().SHOTS);
  }

  function sofa(world, hb, x, z, yaw) {
    const y = FY;
    osolid(world, hb, x, z, yaw, 0, 0, 1.2, 0.45, y, y + 0.45, COL.velvet);
    obox(hb, x, z, yaw, 0, -0.38, 1.2, 0.12, y + 0.45, y + 0.95, COL.velvet);
    obox(hb, x, z, yaw, -1.12, 0, 0.1, 0.45, y + 0.45, y + 0.7, COL.velvet);
    obox(hb, x, z, yaw, 1.12, 0, 0.1, 0.45, y + 0.45, y + 0.7, COL.velvet);
    const [bx, bz] = P(x, z, yaw, 0, -0.38);
    world.physics.addOrientedBox(bx, bz, 1.2, 0.12, yaw, y, y + 0.95, 'furniture', F().SOLID | F().SHOTS);
  }

  function plant(world, hb, x, z) {
    const y = FY;
    hb.cylinder(x, y, z, 0.38, 0.3, 0.7, 10, C(COL.gold), true, C(0x3a2a1a));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2;
      beam(hb, x, y + 0.6, z, x + Math.cos(a) * 0.6, y + 1.7, z + Math.sin(a) * 0.6, 0.12, 0x2f7a3a);
    }
    world.physics.addBox(x - 0.36, y, z - 0.36, x + 0.36, y + 1.6, z + 0.36, 'furniture', F().SOLID | F().SHOTS);
  }

  function piano(world, hb, hg, x, z) {
    const y = FY;
    osolid(world, hb, x, z, 0, 0, 0, 0.75, 0.9, y + 0.62, y + 0.98, 0xf4f2ee);
    obox(hb, x, z, 0, 0, -0.95, 0.75, 0.12, y + 0.72, y + 0.86, COL.black);
    hg.orientedBox(x, z - 0.92, 0.7, 0.08, 0, y + 0.86, y + 0.88, C(0xffffff, 0.9)); // the keys
    for (const [lx, lz] of [[-0.6, -0.7], [0.6, -0.7], [0, 0.75]]) hb.cylinder(x + lx, y, z + lz, 0.05, 0.05, 0.62, 6, C(0xf4f2ee), false);
    obox(hb, x, z, 0, 0, -1.45, 0.45, 0.18, y, y + 0.5, COL.black); // the bench
    world.physics.addBox(x - 0.75, y, z - 0.9, x + 0.75, y + 0.98, z + 0.9, 'furniture', F().SOLID | F().SHOTS);
  }

  function blackjackTable(world, hb, hg, t) {
    const y = FY;
    const cx = t.x, cz = t.z, yaw = t.yaw;
    const felt = t.hl ? COL.feltHL : COL.felt;
    // A half-round table: the players round the curve (local +Z), the dealer at the straight edge.
    shape(hb, 'bjbase', () => new THREE.CylinderGeometry(0.85, 0.85, 0.72, 16, 1, false, -PI / 2, PI), cx, y + 0.36, cz, yaw, C(COL.woodDark));
    shape(hb, 'bjrim', () => new THREE.CylinderGeometry(1.32, 1.32, 0.1, 22, 1, false, -PI / 2, PI), cx, y + 0.83, cz, yaw, C(COL.leather));
    shape(hb, 'bjfelt', () => new THREE.CylinderGeometry(1.18, 1.18, 0.02, 22, 1, false, -PI / 2, PI), cx, y + 0.885, cz, yaw, C(felt));
    obox(hb, cx, cz, yaw, 0, -0.08, 1.32, 0.08, y + 0.78, y + 0.9, COL.leather); // the straight edge
    obox(hb, cx, cz, yaw, 0, 0.08, 0.36, 0.08, y + 0.895, y + 0.93, COL.black); //  the dealer's chip rack
    for (let i = -3; i <= 3; i++) obox(hb, cx, cz, yaw, i * 0.1, 0.08, 0.035, 0.06, y + 0.93, y + 0.955, [0xd8d0c0, 0xc82020, 0x2050c0, 0x20a040, 0x101010, 0x8a2be2, 0xffb000][i + 3]);
    obox(hb, cx, cz, yaw, 0.6, 0.12, 0.12, 0.08, y + 0.895, y + 1.0, 0x8a1a1a); //  the shoe
    // Betting circles (gold) on the felt, and the lettering arc (a gold band).
    for (const a of [-56, -28, 0, 28, 56]) {
      const r = (a * PI) / 180;
      const [bx, bz] = P(cx, cz, yaw, Math.sin(r) * 0.92, Math.cos(r) * 0.92);
      hg.cylinder(bx, y + 0.896, bz, 0.11, 0.11, 0.004, 12, C(COL.goldBright, 0.9), true);
      hb.cylinder(bx, y + 0.897, bz, 0.09, 0.09, 0.004, 12, C(felt), true);
    }
    shape(hg, 'bjarc', () => new THREE.CylinderGeometry(0.62, 0.62, 0.004, 22, 1, true, -PI / 2.6, PI / 1.3), cx, y + 0.9, cz, yaw, C(COL.goldBright, 0.8));
    // A lit sign on a post behind the dealer with the limits (a lit panel).
    const [sx, sz] = P(cx, cz, yaw, -1.0, -0.35);
    hb.cylinder(sx, y, sz, 0.03, 0.03, 1.35, 6, C(COL.brass), false);
    hg.orientedBox(sx, sz, 0.14, 0.01, yaw, y + 1.25, y + 1.45, C(t.hl ? 0xffd66a : 0x37e8ff, 1.6));
    // Colliders: the round part as eight boxes, the straight edge one more (the dealer stands behind it).
    for (let k = 0; k < 5; k++) {
      const a = -PI / 2 + (k * PI) / 4;
      const [ox, oz] = P(cx, cz, yaw, Math.sin(a) * 0.62, Math.cos(a) * 0.62);
      world.physics.addOrientedBox(ox, oz, 0.62, 0.36, yaw + a, y - 0.1, y + 0.92, 'furniture', F().SOLID | F().SHOTS);
    }
    // Five stools round the curve (Jay takes the middle one).
    for (const a of [-56, -28, 0, 28, 56]) {
      const r = (a * PI) / 180;
      const [x, z] = P(cx, cz, yaw, Math.sin(r) * 1.62, Math.cos(r) * 1.62);
      stool(world, hb, x, z, 0.78);
    }
  }

  function rouletteTable(world, hb, hg, t) {
    const y = FY;
    const cx = t.x, cz = t.z, yaw = t.yaw;
    const felt = t.hl ? COL.feltHL : COL.felt;
    osolid(world, hb, cx, cz, yaw, 0, 0, 1.45, 0.66, y, y + 0.8, COL.woodDark);
    obox(hb, cx, cz, yaw, 0, 0, 1.5, 0.71, y + 0.8, y + 0.9, COL.leather);
    obox(hb, cx, cz, yaw, 0.3, 0, 1.08, 0.58, y + 0.9, y + 0.905, felt);
    // The layout: zero, a 3 x 12 grid of numbers (red and black), the outside bets along the near edge.
    const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
    const gx0 = -0.42, cw = 0.105, rz0 = -0.42, rh = 0.18;
    obox(hg, cx, cz, yaw, gx0 - 0.07, rz0 + rh * 1.5, 0.06, rh * 1.5 - 0.01, y + 0.906, y + 0.91, C(0x1aa04a, 1.0));
    for (let n = 1; n <= 36; n++) {
      const col = Math.floor((n - 1) / 3), row = 2 - ((n - 1) % 3);
      const lx = gx0 + cw * (col + 0.5), lz = rz0 + rh * (row + 0.5);
      obox(hb, cx, cz, yaw, lx, lz, cw / 2 - 0.006, rh / 2 - 0.008, y + 0.906, y + 0.909, RED.has(n) ? 0xb3121e : 0x161616);
    }
    for (let k = 0; k < 3; k++) obox(hb, cx, cz, yaw, gx0 + cw * (2 + 4 * k), rz0 + rh * 3 + 0.07, cw * 2 - 0.006, 0.06, y + 0.906, y + 0.909, 0x1b6b3a); // dozens
    for (let k = 0; k < 6; k++) obox(hb, cx, cz, yaw, gx0 + cw * (1 + 2 * k), rz0 + rh * 3 + 0.2, cw - 0.006, 0.055, y + 0.906, y + 0.909, k === 2 ? 0xb3121e : k === 3 ? 0x161616 : 0x1b6b3a); // even-money
    // The wheel's bowl (the head and ball turn in casino.js), at the far end.
    const [wx, wz] = P(cx, cz, yaw, -1.0, 0);
    // (An open bowl on the rail: its floor sits under the head's pockets, its rim stands round them.)
    hb.cylinder(wx, y + 0.9, wz, 0.52, 0.52, 0.03, 22, C(COL.wood), true, C(0x3a2010));
    hb.cylinder(wx, y + 0.93, wz, 0.52, 0.52, 0.07, 22, C(COL.wood), false);
    for (let i = 0; i < 22; i++) {
      const a0 = (i / 22) * PI * 2, a1 = ((i + 1) / 22) * PI * 2;
      const R = (r, a, yy) => [wx + Math.sin(a) * r, yy, wz + Math.cos(a) * r];
      hb.quad(R(0.43, a1, y + 1.0), R(0.43, a0, y + 1.0), R(0.52, a0, y + 1.0), R(0.52, a1, y + 1.0), [0, 1, 0], C(COL.wood));
      const am = (a0 + a1) / 2;
      hb.quad(R(0.43, a0, y + 1.0), R(0.43, a1, y + 1.0), R(0.43, a1, y + 0.955), R(0.43, a0, y + 0.955), [-Math.sin(am), 0, -Math.cos(am)], C(0x5a3418));
    }
    // The croupier's rake rest and a marker dolly.
    obox(hb, cx, cz, yaw, -0.3, -0.62, 0.3, 0.03, y + 0.9, y + 0.93, COL.brass);
    // A lit limits sign on its post.
    const [sx, sz] = P(cx, cz, yaw, -1.6, -0.55);
    hb.cylinder(sx, y, sz, 0.03, 0.03, 1.4, 6, C(COL.brass), false);
    hg.orientedBox(sx, sz, 0.18, 0.01, yaw, y + 1.3, y + 1.5, C(t.hl ? 0xffd66a : 0xff3d8b, 1.6));
    // Stools along the near side.
    for (const lx of [-0.55, 0.35, 1.15]) {
      const [x, z] = P(cx, cz, yaw, lx, 1.2);
      stool(world, hb, x, z, 0.78);
    }
  }

  function liftCar(world, hb, hg, y) {
    // (The lift is a ride, casino.js: its doors stay shut and Jay is taken to the other level.)
    hg.box(LIFT.door1 + 0.2, y + 1.1, LIFT.z0 - 0.15, LIFT.door1 + 0.38, y + 1.5, LIFT.z0 - 0.13, C(0xffb000, 1.8)); // the call button
    box(hb, LIFT.door0, y, LIFT.z0 - 0.14, LIFT.door1, y + 2.5, LIFT.z0 - 0.12, COL.brass); // the doors (shut: the lift is a ride, casino.js)
    block(world, LIFT.door0, y, LIFT.z0 - 0.14, LIFT.door1, y + 2.5, LIFT.z0 + 0.12, 'metal');
  }

  // ------------------------------------------------------------- the vault level (inside the podium)
  function buildVaultLevel(world, vb, vg) {
    const y = KERB;
    const H = SLAB;
    // Epoxy floor, a plain ceiling with strip lights.
    vb.topRect(IN.x0, IN.z0, IN.x1, IN.z1, y + 0.01, C(COL.epoxy));
    vb.quad([IN.x0, H, IN.z0], [IN.x1, H, IN.z0], [IN.x1, H, IN.z1], [IN.x0, H, IN.z1], [0, -1, 0], C(0x8a8e92));
    for (let x = IN.x0 + 4; x < IN.x1 - 2; x += 8) for (let z = IN.z0 + 3; z < IN.z1 - 1; z += 6) vg.box(x - 1.2, H - 0.06, z - 0.1, x + 1.2, H - 0.02, z + 0.1, C(0xf0f4ff, 1.5));
    // The outer walls' inside faces.
    const wallC = COL.concrete;
    box(vb, IN.x0, y, IN.z0, IN.x1, H, IN.z0 + 0.02, wallC);
    box(vb, IN.x0, y, IN.z1 - 0.02, IN.x1, H, IN.z1, wallC);
    box(vb, IN.x1 - 0.02, y, IN.z0, IN.x1, H, IN.z1, wallC);
    box(vb, IN.x0, y, IN.z0, IN.x0 + 0.02, H, DOCK.z0, wallC);
    box(vb, IN.x0, y, DOCK.z1, IN.x0 + 0.02, H, IN.z1, wallC);
    box(vb, IN.x0, y + DOCK.h, DOCK.z0, IN.x0 + 0.02, H, DOCK.z1, wallC);
    // Yellow safety stripes at the walls' feet.
    for (const [x0, z0, x1, z1] of [[IN.x0, IN.z0, IN.x1, IN.z0 + 0.05], [IN.x0, IN.z1 - 0.05, IN.x1, IN.z1], [IN.x1 - 0.05, IN.z0, IN.x1, IN.z1]]) box(vb, x0, y, z0, x1, y + 0.25, z1, COL.yellow);
    // The rooms off the corridor: north wall z -2 with doors, the rooms' north walls at z -26.
    const c = V.corridor;
    wallRun(world, vb, 'x', c.z0, c.x0, IN.x1, y, H, 0.3, wallC, [[V.lockers.door0, V.lockers.door1, y + 2.4], [V.count.door0, V.count.door1, y + 2.4], [V.ante.door0, V.ante.door1, y + 2.6]]);
    wallRun(world, vb, 'x', c.z1, c.x0, V.lobby.x0, y, H, 0.3, wallC, []);
    wallRun(world, vb, 'x', V.lockers.z0, c.x0, IN.x1, y, H, 0.3, wallC, []);
    wallRun(world, vb, 'z', c.x0, V.lockers.z0, c.z0, y, H, 0.3, wallC, []);
    wallRun(world, vb, 'z', c.x0, c.z1, IN.z1, y, H, 0.3, wallC, []);
    wallRun(world, vb, 'z', V.count.x0, V.lockers.z0, c.z0, y, H, 0.3, wallC, []);
    wallRun(world, vb, 'z', V.ante.x0, V.lockers.z0, c.z0, y, H, 0.3, wallC, []);
    wallRun(world, vb, 'z', V.lobby.x0, c.z1, IN.z1, y, H, 0.3, wallC, []);
    // The counting room's window on the corridor: a glass strip (solid).
    vg.box(V.count.x0 + 1, y + 1.2, c.z0 + 0.15, V.count.door0 - 0.5, y + 2.2, c.z0 + 0.17, C(0xa8d8e8, 0.45));
    // --- the dock: bay lines, pallets of crates, a forklift, a cage of kegs (all solid).
    vb.topRect(IN.x0 + 0.5, DOCK.z0 - 0.08, V.dock.x1 - 2, DOCK.z0 + 0.08, y + 0.015, C(COL.yellow));
    vb.topRect(IN.x0 + 0.5, DOCK.z1 - 0.08, V.dock.x1 - 2, DOCK.z1 + 0.08, y + 0.015, C(COL.yellow));
    for (const [px, pz] of [[1004, -29], [1007, -29], [1004, -26], [1013, 5], [1016, 5], [1016, 2]]) crate(world, vb, px, pz, 1.2, 1.4);
    forklift(world, vb, 1012, -24);
    solid(world, vb, 1002, y, 2, 1006, y + 2.2, 6.8, COL.steelDark, null, 'metal');
    box(vb, 1001.9, y + 2.2, 1.9, 1006.1, y + 2.25, 6.9, COL.steel);
    // A notice board and a clock by the corridor (lit).
    vg.box(1019.83, y + 1.4, -1.6, 1019.85, y + 2.4, 0.9, C(0xe8e0c8, 0.9));
    // --- the locker room: two rows of lockers (the uniforms), benches.
    for (const z of [V.lockers.z0 + 0.35, V.lockers.z0 + 6]) {
      solid(world, vb, V.lockers.x0 + 1, y, z - 0.3, V.lockers.x1 - 1, y + 2.1, z + 0.3, 0x3a6a8a, null, 'metal');
      for (let x = V.lockers.x0 + 1.25; x < V.lockers.x1 - 1; x += 0.5) vb.box(x, y + 0.1, z + 0.3, x + 0.42, y + 2.0, z + 0.31, C(0x4a7a9a));
    }
    for (const z of [V.lockers.z0 + 3.2, V.lockers.z0 + 10]) solid(world, vb, V.lockers.x0 + 2, y, z - 0.2, V.lockers.x1 - 2, y + 0.45, z + 0.2, COL.wood, null, 'furniture', F().SOLID | F().SHOTS);
    // --- the counting room: tables with counting machines, cash on them (lit green), carts.
    for (const z of [-21, -14, -8]) {
      solid(world, vb, V.count.x0 + 3, y, z - 0.6, V.count.x1 - 3, y + 0.9, z + 0.6, COL.steel, null, 'furniture', F().SOLID | F().SHOTS);
      for (let x = V.count.x0 + 4; x < V.count.x1 - 4; x += 3) {
        box(vb, x - 0.25, y + 0.9, z - 0.2, x + 0.25, y + 1.25, z + 0.2, COL.steelDark);
        vg.box(x + 0.5, y + 0.9, z - 0.15, x + 1.1, y + 0.98, z + 0.15, C(0x6abf6a, 0.8));
      }
    }
    // --- the checkpoint: a desk and a turnstile gate across the corridor.
    solid(world, vb, V.check.x - 1, y, c.z1 - 0.8, V.check.x + 1, y + 1.05, c.z1 - 0.1, COL.steelDark, null, 'furniture');
    vg.box(V.check.x - 0.5, y + 1.05, c.z1 - 0.7, V.check.x + 0.5, y + 1.07, c.z1 - 0.3, C(0x37e8ff, 1.3));
    // --- the antechamber: a barred gate on the corridor (casino.js), hazard lines, the vault door's frame.
    const vd = V.vault.door;
    // The vault itself: thick walls, the round door in the west wall.
    const vw = 0.9;
    wallRun(world, vb, 'z', V.vault.x0, V.vault.z0, V.vault.z1, y, H, vw, COL.steelDark, [[vd.z - vd.r, vd.z + vd.r, y + 2 * vd.r + 0.1]]);
    wallRun(world, vb, 'x', V.vault.z0, V.vault.x0 - vw / 2, IN.x1, y, H, vw, COL.steelDark, []);
    wallRun(world, vb, 'x', V.vault.z1, V.vault.x0 - vw / 2, IN.x1, y, H, vw, COL.steelDark, []);
    // The ring round the door.
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * PI * 2;
      const zz = vd.z + Math.cos(a) * (vd.r + 0.18), yy = y + vd.r + 0.05 + Math.sin(a) * (vd.r + 0.18);
      vb.box(V.vault.x0 - vw / 2 - 0.08, yy - 0.18, zz - 0.18, V.vault.x0 - vw / 2, yy + 0.18, zz + 0.18, C(COL.steel));
    }
    vb.topRect(V.ante.x0 + 0.5, vd.z - 2.2, V.vault.x0 - 0.6, vd.z - 2.05, y + 0.015, C(COL.yellow));
    vb.topRect(V.ante.x0 + 0.5, vd.z + 2.05, V.vault.x0 - 0.6, vd.z + 2.2, y + 0.015, C(COL.yellow));
    // Inside: deposit boxes floor to ceiling on three walls, the gold cage, shelving.
    const vx0 = V.vault.x0 + vw / 2, vz0 = V.vault.z0 + vw / 2, vz1 = V.vault.z1 - vw / 2;
    vb.topRect(vx0, vz0, IN.x1, vz1, y + 0.02, C(0x5a5e64));
    for (const side of [0, 1]) {
      const z = side ? vz1 - 0.35 : vz0;
      solid(world, vb, vx0 + 0.5, y, z, IN.x1 - 0.2, y + 3.6, z + 0.35, COL.steel, null, 'metal');
      for (let x = vx0 + 0.6; x < IN.x1 - 0.3; x += 0.42) for (let yy = y + 0.2; yy < y + 3.5; yy += 0.36) vb.box(x, yy, side ? z - 0.01 : z + 0.35, x + 0.38, yy + 0.32, side ? z : z + 0.36, C(0xb8bec4));
    }
    solid(world, vb, IN.x1 - 0.4, y, vz0 + 0.5, IN.x1, y + 3.6, vz1 - 0.5, COL.steel, null, 'metal');
    vg.box(vx0 + 0.3, H - 0.08, vz0 + 2, IN.x1 - 0.6, H - 0.04, vz0 + 2.15, C(0xf0f4ff, 1.4));
    vg.box(vx0 + 0.3, H - 0.08, vz1 - 2.15, IN.x1 - 0.6, H - 0.04, vz1 - 2, C(0xf0f4ff, 1.4));
    // The lift on this level: the same car, brushed steel.
    liftCarLow(world, vb, vg, y);
    // Cameras.
    for (const cm of PLAN.vaultCams) {
      box(vb, cm.x - 0.04, cm.y, cm.z - 0.04, cm.x + 0.04, H, cm.z + 0.04, COL.black);
      shape(vb, 'vdome', () => new THREE.SphereGeometry(0.18, 8, 5, 0, PI * 2, PI / 2, PI / 2), cm.x, cm.y + 0.05, cm.z, 0, C(0x1a1c20));
      vg.box(cm.x - 0.03, cm.y - 0.02, cm.z - 0.03, cm.x + 0.03, cm.y + 0.01, cm.z + 0.03, C(0xff2020, 2.5));
    }
  }

  function liftCarLow(world, vb, vg, y) {
    wallRun(world, vb, 'x', LIFT.z0, V.lobby.x0, IN.x1, y, SLAB, 0.25, COL.concrete, [[LIFT.door0, LIFT.door1, y + 2.5]]);
    wallRun(world, vb, 'z', LIFT.x0, LIFT.z0, IN.z1, y, SLAB, 0.25, COL.concrete, []);
    box(vb, LIFT.door0, y, LIFT.z0 - 0.14, LIFT.door1, y + 2.5, LIFT.z0 - 0.12, COL.steel);
    block(world, LIFT.door0, y, LIFT.z0 - 0.14, LIFT.door1, y + 2.5, LIFT.z0 + 0.12, 'metal');
    vg.box(LIFT.door1 + 0.2, y + 1.1, LIFT.z0 - 0.15, LIFT.door1 + 0.38, y + 1.5, LIFT.z0 - 0.13, C(0xffb000, 1.8));
  }

  function crate(world, vb, x, z, w, h) {
    const y = KERB;
    box(vb, x - w / 2, y, z - w / 2, x + w / 2, y + 0.14, z + w / 2, 0x8a6a3a);
    solid(world, vb, x - w / 2 + 0.05, y + 0.14, z - w / 2 + 0.05, x + w / 2 - 0.05, y + h, z + w / 2 - 0.05, 0xa88a5a, null, 'wood');
  }

  function forklift(world, vb, x, z) {
    const y = KERB;
    solid(world, vb, x - 0.6, y + 0.2, z - 1.1, x + 0.6, y + 1.3, z + 0.6, COL.yellow, null, 'metal');
    box(vb, x - 0.55, y + 1.3, z - 0.5, x + 0.55, y + 2.2, z + 0.55, COL.black);
    for (const s of [-1, 1]) box(vb, x + s * 0.5 - 0.06, y, z - 2.2, x + s * 0.5 + 0.06, y + 2.4, z - 1.1, COL.steelDark);
    block(world, x - 0.6, y, z - 2.2, x + 0.6, y + 2.4, z - 1.1, 'metal');
    for (const [wx, wz] of [[-0.62, -0.8], [0.62, -0.8], [-0.62, 0.4], [0.62, 0.4]]) vb.cylinder(x + wx, y, z + wz, 0.25, 0.25, 0.3, 10, C(COL.black), true);
  }

  // ------------------------------------------------------------- the lock-up
  function buildLockup(world) {
    const L = LOCKUP;
    const ctx = world.ctxAt((L.x0 + L.x1) / 2, (L.z0 + L.z1) / 2);
    const y = KERB, H = KERB + L.h;
    const wallC = 0xb9a58a;
    // Corrugated walls (bands), the roller door open on the west, a flat roof.
    wallRun(world, ctx.concrete, 'z', L.x0, L.z0, L.z1, 0, H, 0.3, wallC, [[L.door0, L.door1, KERB + 3.6]], 'building');
    wallRun(world, ctx.concrete, 'z', L.x1, L.z0, L.z1, 0, H, 0.3, wallC, [], 'building');
    wallRun(world, ctx.concrete, 'x', L.z0, L.x0, L.x1, 0, H, 0.3, wallC, [], 'building');
    wallRun(world, ctx.concrete, 'x', L.z1, L.x0, L.x1, 0, H, 0.3, wallC, [], 'building');
    solid(world, ctx.prop, L.x0 - 0.2, H, L.z0 - 0.2, L.x1 + 0.2, H + 0.3, L.z1 + 0.2, 0x6a6a64, null, 'roof');
    for (let yy = KERB + 0.6; yy < H; yy += 0.6) {
      box(ctx.prop, L.x1 + 0.15, yy, L.z0 - 0.15, L.x1 + 0.18, yy + 0.05, L.z1 + 0.15, 0x9a8a72);
      box(ctx.prop, L.x0 - 0.15, yy, L.z1 + 0.15, L.x1 + 0.15, yy + 0.05, L.z1 + 0.18, 0x9a8a72);
      box(ctx.prop, L.x0 - 0.15, yy, L.z0 - 0.18, L.x1 + 0.15, yy + 0.05, L.z0 - 0.15, 0x9a8a72);
    }
    // The rolled-up door's drum, a unit number, a lamp over the door.
    box(ctx.prop, L.x0 - 0.5, KERB + 3.6, L.door0, L.x0 - 0.15, KERB + 4.2, L.door1, 0x4a4e52);
    ctx.screen.box(L.x0 - 0.2, KERB + 4.3, (L.door0 + L.door1) / 2 - 0.5, L.x0 - 0.16, KERB + 4.5, (L.door0 + L.door1) / 2 + 0.5, C(0xffd58a, 1.8));
    // Inside (the interior surface: lit like the street, never in the roof's shadow).
    ctx.interior.topRect(L.x0 + 0.15, L.z0 + 0.15, L.x1 - 0.15, L.z1 - 0.15, y + 0.01, C(0x6a6660));
    ctx.interior.quad([L.x0, H - 0.05, L.z0], [L.x1, H - 0.05, L.z0], [L.x1, H - 0.05, L.z1], [L.x0, H - 0.05, L.z1], [0, -1, 0], C(0x5a5650));
    ctx.screen.box((L.x0 + L.x1) / 2 - 2, H - 0.12, (L.z0 + L.z1) / 2 - 0.08, (L.x0 + L.x1) / 2 + 2, H - 0.06, (L.z0 + L.z1) / 2 + 0.08, C(0xfff0d0, 1.4));
    // The planning board on the back wall: cork, photos, string (lit by a strip over it).
    const bz = (L.z0 + L.z1) / 2;
    box(ctx.interior, L.x1 - 0.25, y + 0.9, bz - 2.6, L.x1 - 0.15, y + 2.9, bz + 2.6, 0x9a6a3a);
    const pics = [[-2.0, 2.3], [-0.9, 2.4], [0.4, 2.2], [1.7, 2.4], [-1.6, 1.4], [-0.2, 1.5], [1.2, 1.3], [2.1, 1.6]];
    pics.forEach(([dz, dy], i) => box(ctx.interior, L.x1 - 0.27, y + dy, bz + dz - 0.3, L.x1 - 0.25, y + dy + 0.45, bz + dz + 0.3, i % 3 ? 0xf2efe6 : 0xe8d8a8));
    for (let i = 0; i < pics.length - 1; i++) beam(ctx.interior, L.x1 - 0.28, y + pics[i][1] + 0.22, bz + pics[i][0], L.x1 - 0.28, y + pics[i + 1][1] + 0.22, bz + pics[i + 1][0], 0.012, 0xd01818);
    ctx.screen.box(L.x1 - 0.6, y + 3.05, bz - 2.4, L.x1 - 0.5, y + 3.12, bz + 2.4, C(0xfff0d0, 1.6));
    block(world, L.x1 - 0.3, y, bz - 2.6, L.x1, y + 2.9, bz + 2.6, 'wall', F().SOLID | F().SHOTS);
    // A table with a blueprint, chairs, a sofa, a fridge, a workbench, boxes.
    solid(world, ctx.interior, L.x1 - 5.2, y, bz - 1.4, L.x1 - 3.2, y + 0.8, bz + 1.4, COL.wood, null, 'furniture', F().SOLID | F().SHOTS);
    box(ctx.interior, L.x1 - 5.0, y + 0.8, bz - 1.1, L.x1 - 3.4, y + 0.81, bz + 1.1, 0x2a5ab0);
    ctx.screen.box(L.x1 - 4.6, y + 0.812, bz - 0.8, L.x1 - 3.8, y + 0.814, bz + 0.8, C(0xd8e8ff, 0.7));
    for (const dz of [-1.9, 1.9]) solid(world, ctx.interior, L.x1 - 4.5, y, bz + dz - 0.25, L.x1 - 4.0, y + 0.9, bz + dz + 0.25, 0x3a3a3a, null, 'furniture', F().SOLID | F().SHOTS);
    solid(world, ctx.interior, L.x0 + 3, y, L.z1 - 1.2, L.x0 + 6, y + 0.45, L.z1 - 0.3, 0x5a2a2a, null, 'furniture', F().SOLID | F().SHOTS);
    box(ctx.interior, L.x0 + 3, y + 0.45, L.z1 - 0.5, L.x0 + 6, y + 0.95, L.z1 - 0.3, 0x5a2a2a);
    block(world, L.x0 + 3, y, L.z1 - 0.5, L.x0 + 6, y + 0.95, L.z1 - 0.3, 'furniture', F().SOLID | F().SHOTS);
    solid(world, ctx.interior, L.x1 - 1.2, y, L.z1 - 1.0, L.x1 - 0.3, y + 1.9, L.z1 - 0.3, 0xe8e8e8, null, 'metal');
    solid(world, ctx.interior, L.x0 + 4, y, L.z0 + 0.3, L.x1 - 3, y + 0.95, L.z0 + 1.1, 0x5a4a3a, null, 'furniture');
    for (let x = L.x0 + 4.5; x < L.x1 - 3.5; x += 1.3) box(ctx.interior, x, y + 0.95, L.z0 + 0.5, x + 0.5, y + 1.25, L.z0 + 0.9, [0xc0392b, 0x2f6fc2, 0x8a8a8a][Math.floor(x) % 3]);
    for (const [cx, cz] of [[L.x1 - 1.2, L.z0 + 1.2], [L.x1 - 1.2, L.z0 + 2.6]]) solid(world, ctx.interior, cx - 0.6, y, cz - 0.6, cx + 0.6, y + 1.0, cz + 0.6, 0xa88a5a, null, 'wood');
    // An old sign on the front.
    VH.Landmarks.sign(world, { x: L.x0 - 0.2, y: KERB + 5.4, z: (L.door0 + L.door1) / 2, yaw: -PI / 2, w: 7, h: 1.1, lines: ['LANTANA LOCK-UPS · UNIT 9'], style: 'brand', colors: { bg: ['#2a2d33', '#2a2d33'], fg: '#f2c500' }, posts: false, oneSided: true });
  }

  // ------------------------------------------------------------- build it all
  function build(world, layout) {
    const t0 = performance.now();
    if (!layout.gildedGull || !layout.gildedGull.lots.length) return; // (the plan didn't run: nothing claimed, nothing built)
    buildOutside(world);
    buildLockup(world);
    // The inside: own builders, own meshes, hidden until Jay is near.
    const lift = { value: 0.32 };
    const sun = { value: 0.12 };
    const hallMat = hallMaterial(lift, sun);
    const glow = world.materials.emissiveScreen;
    const mk = () => new VH.GeometryBuilder({});
    const hb = mk(), hg = mk(), vb = mk(), vg = mk();
    buildFloor(world, hb, hg);
    buildVaultLevel(world, vb, vg);
    const group = (name, solidB, glowB) => {
      const g = new THREE.Group();
      g.name = name;
      for (const [b, mat] of [[solidB, hallMat], [glowB, glow]]) {
        if (b.isEmpty || !b.count) continue;
        const m = new THREE.Mesh(b.build(), mat);
        m.name = name + (mat === glow ? ' glow' : '');
        m.castShadow = false;
        m.receiveShadow = false;
        m.matrixAutoUpdate = false;
        m.updateMatrix();
        g.add(m);
      }
      g.matrixAutoUpdate = false;
      g.updateMatrix();
      world.root.add(g);
      return g;
    };
    const hall = group('gilded gull floor', hb, hg);
    const vault = group('gilded gull vault level', vb, vg);
    world.gildedGull = { hall, vault, hallMat, lift, sun, plan: PLAN };
    this.buildMs = Math.round(performance.now() - t0);
  }

  function registerPlaces(world, places) {
    if (!world.gildedGull) return;
    const add = (id, p) => places.add(id, Object.assign({ district: 'neonstrand' }, p));
    add('gilded_gull', { name: 'The Gilded Gull', x: STAIRS.x, z: STAIRS.z0 - 1.2, yaw: PI, kind: 'storefront', landmark: true });
    add('lantana_lockup', { name: 'Lantana Lock-Ups, unit 9', x: LOCKUP.x0 - 3, z: (LOCKUP.door0 + LOCKUP.door1) / 2, yaw: -PI / 2, kind: 'warehouse' });
    if (places.usedLots) for (const bl of world.layout.blocks3 || []) for (const lot of bl.lots || []) {
      if (lot.casino) places.usedLots.add(lot.id);
      if (lot.kind === 'parking' && lot.minX <= LOCKUP.x0 && lot.maxX >= LOCKUP.x1 && lot.minZ <= LOCKUP.z0 && lot.maxZ >= LOCKUP.z1) places.usedLots.add(lot.id);
    }
  }

  VH.CasinoBuild = { plan, PLAN, THEME, COL, P };
  VH.Districts.register({ id: 'gildedgull', name: 'the Gilded Gull', plots: [], build, registerPlaces });
})();
