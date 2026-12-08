/*
 * districts/lantern.js — Lantern Heights' landmarks (VICEHAVEN 4.0, FILL-TOWN):
 * the suburb of corner shops, conkers and a lake with ducks.
 *
 *   lantern_school        Lantern Heights Primary School on Cinder Road: the
 *                         classrooms with the entrance hall you walk into (the
 *                         school office, the trophy cabinet, lost property),
 *                         the sports hall, the playground with its painted
 *                         games (hopscotch you can play), the play area (a
 *                         climbing frame with a slide down its mound, swings,
 *                         monkey bars), the field with goals and a running
 *                         track, the bike shed, the school garden, the staff
 *                         car park, green railings with gates
 *   kingfisher_park       Kingfisher Park off Westgate Parkway: the pond with
 *                         the kingfisher statue, paths, the bandstand (climb
 *                         its steps), the Kingfisher Kiosk (an ice cream), the
 *                         playground, the games cage, the orchard and the
 *                         outdoor gym, benches and trees; the 'Outskirts
 *                         rodeo' stunt ramp keeps its run-up and landing lawn
 *   lantern_fire_station  Lantern Heights Fire Station on Lamplighter Street:
 *                         the engine house with its red doors open (a crash
 *                         tender to drive away, a second engine, lockers,
 *                         hose reels, the pole), the station block, the drill
 *                         tower (stairs to the balcony on its roof), the drill
 *                         yard, the old engine on show, the station bell
 *
 * Static parts are merged into the chunk builders (VH.WNKit, VH.CountryKit,
 * VH.SouthKit, VH.TownKit) like gateway.js.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const KERB = 0.15;
  const PI = Math.PI;
  const F = () => VH.COLLIDE;
  const W = () => VH.WNKit;
  const S = () => VH.SouthKit;
  const C = () => VH.CountryKit;
  const T = () => VH.TownKit;
  const D = 'lantern';

  /** Green school railings along an axis-aligned line with gaps: posts, bars, a top rail; solid to 1.8 m. */
  function railings(world, x0, z0, x1, z1, gaps, hex) {
    const K = C();
    const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
    const c = alongX ? z0 : x0;
    const a0 = alongX ? Math.min(x0, x1) : Math.min(z0, z1), a1 = alongX ? Math.max(x0, x1) : Math.max(z0, z1);
    const col = VH.col(hex || 0x2f6b3a);
    const H = 1.8;
    for (const [p0, p1] of K.cut(a0, a1, gaps)) {
      K.pieces(p0, p1, 40, (a, b) => {
        const ctx = world.ctxAt(alongX ? (a + b) / 2 : c, alongX ? c : (a + b) / 2);
        const R = (q0, q1, cc0, cc1, ya, yb) => (alongX ? [q0, ya, cc0, q1, yb, cc1] : [cc0, ya, q0, cc1, yb, q1]);
        for (const ry of [0.15, H - 0.12]) ctx.detail.box(...R(a, b, c - 0.03, c + 0.03, KERB + ry, KERB + ry + 0.06), col);
        for (let p = a + 0.06; p < b; p += 0.14) ctx.detail.box(...R(p - 0.012, p + 0.012, c - 0.012, c + 0.012, KERB, KERB + H), col);
        for (let p = a; p <= b + 0.01; p += 2.4) ctx.detail.box(...R(Math.min(p, b) - 0.05, Math.min(p, b) + 0.05, c - 0.05, c + 0.05, KERB, KERB + H + 0.1), col);
      });
      const bx = alongX ? [p0, 0, c - 0.06, p1, KERB + H, c + 0.06] : [c - 0.06, 0, p0, c + 0.06, KERB + H, p1];
      world.physics.addBox(bx[0], bx[1], bx[2], bx[3], bx[4], bx[5], 'fence', F().SOLID | F().CAMERA);
    }
  }

  /** A painted circle on the ground (a playground game's spot). */
  function spot(world, x, z, r, hex, y) {
    const pts = [];
    for (let i = 0; i < 12; i++) pts.push([x + Math.cos((i / 12) * PI * 2) * r, z + Math.sin((i / 12) * PI * 2) * r]);
    T().flat(world.ctxAt(x, z).marks, pts, y === undefined ? KERB + 0.024 : y, hex);
  }

  /** A playground swing frame along x (an A-frame each end, a top bar, seats on chains), the legs solid. */
  function swings(world, x, z, seats, hex) {
    const ctx = world.ctxAt(x, z);
    const len = seats * 1.4 + 0.6, col = VH.col(hex || 0xc8202a);
    const x0 = x - len / 2, x1 = x + len / 2;
    for (const ex of [x0, x1]) for (const s of [-1, 1]) {
      W().beam(ctx.prop, ex, KERB, z + s * 1.1, ex, KERB + 2.4, z, 0.1, col);
      // The slanted leg's collider in steps that follow it.
      for (let k = 0; k < 4; k++) {
        const za = z + s * 1.1 * (1 - k / 4), zb = z + s * 1.1 * (1 - (k + 1) / 4);
        world.physics.addBox(ex - 0.08, k ? KERB + (2.4 * k) / 4 : 0, Math.min(za, zb) - 0.06, ex + 0.08, KERB + (2.4 * (k + 1)) / 4, Math.max(za, zb) + 0.06, 'pole', F().SOLID | F().SHOTS);
      }
    }
    ctx.prop.box(x0, KERB + 2.36, z - 0.05, x1, KERB + 2.46, z + 0.05, col);
    for (let k = 0; k < seats; k++) {
      const sx = x0 + 1.0 + k * 1.4;
      for (const dx of [-0.22, 0.22]) {
        ctx.detail.box(sx + dx - 0.01, KERB + 0.5, z - 0.01, sx + dx + 0.01, KERB + 2.36, z + 0.01, VH.col(0x8e959c));
        world.physics.addBox(sx + dx - 0.03, KERB + 0.46, z - 0.03, sx + dx + 0.03, KERB + 2.36, z + 0.03, 'pole', F().SOLID); // the chain
      }
      ctx.detail.box(sx - 0.25, KERB + 0.46, z - 0.12, sx + 0.25, KERB + 0.52, z + 0.12, VH.col(0x1b1d22));
    }
  }

  /** A climbing frame on a grass mound: a deck on posts reached by a ladder, a slide down the mound. Returns the deck. */
  function climbFrame(world, x, z, hex) {
    const WN = W(), ctx = world.ctxAt(x, z);
    const col = VH.col(hex || 0x2a55a8), wood = 0x9a7448;
    const dy = KERB + 1.6;
    // The deck (2.4 m square) on four posts, a pyramid roof, rails round three sides.
    WN.deck(world, ctx.wood, x - 1.2, z - 1.2, x + 1.2, z + 1.2, dy, wood, 'plank', 0.12);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) S().obox(world, ctx.wood, x + sx * 1.12, z + sz * 1.12, 0.08, 0.08, 0, KERB, dy + 1.5, wood, 'pole', F().SOLID | F().SHOTS);
    W().tiltBox(ctx.prop, x, dy + 1.75, z - 0.75, 2.8, 0.06, 1.7, 0, -0.55, hex || 0x2a55a8);
    W().tiltBox(ctx.prop, x, dy + 1.75, z + 0.75, 2.8, 0.06, 1.7, 0, 0.55, hex || 0x2a55a8);
    // Rails along the north and south edges and the east edge either side of the steps; the slide leaves from the west edge.
    const rc = { color: hex || 0x2a55a8, height: 0.9 };
    VH.Landmarks.railing(world, ctx, x - 1.2, z - 1.2, x + 1.2, z - 1.2, dy, rc);
    VH.Landmarks.railing(world, ctx, x - 1.2, z + 1.2, x + 1.2, z + 1.2, dy, rc);
    VH.Landmarks.railing(world, ctx, x + 1.2, z - 1.2, x + 1.2, z - 0.55, dy, rc);
    VH.Landmarks.railing(world, ctx, x + 1.2, z + 0.55, x + 1.2, z + 1.2, dy, rc);
    // The steps up the east side, the slide down the grass mound to the west.
    WN.stairs(world, ctx.wood, x + 1.2 + 2.6, z, 'w', 2.6, 0.9, KERB, dy, wood, { railHex: hex || 0x2a55a8 });
    S().profileRamp(world, ctx.grassTop, x - 1.2, z, -PI / 2, 2.6, [[0, dy - 0.05], [4.5, KERB + 0.5], [6.0, KERB + 0.02]], 0x6a9a48, { side: 0x5a8a3a, tag: 'grass' });
    // The slide's chute on the mound: a steel bed with sides.
    const fr = C().frame(x - 1.2, z, -PI / 2);
    for (const r of [-0.42, 0.42]) {
      const [ax, az] = fr(0, r), [bx, bz] = fr(4.5, r);
      W().beam(ctx.prop, ax, dy + 0.18, az, bx, KERB + 0.68, bz, 0.08, col);
      // The side's collider in steps along the slope (on the mound's surface, up to the rail).
      for (let k = 0; k < 4; k++) {
        const u0 = (4.5 * k) / 4, u1 = (4.5 * (k + 1)) / 4;
        const top = dy + 0.18 + ((KERB + 0.68 - dy - 0.18) * u0) / 4.5 + 0.05;
        const low = dy - 0.05 + ((KERB + 0.5 - dy + 0.05) * u1) / 4.5 - 0.05;
        const [cx, cz] = fr((u0 + u1) / 2, r);
        world.physics.addOrientedBox(cx, cz, 0.06, (u1 - u0) / 2, -PI / 2, low, top, 'railing', F().SOLID | F().SHOTS);
      }
    }
    const [ax, az] = fr(0, 0), [bx, bz] = fr(4.5, 0);
    W().beam(ctx.prop, ax, dy - 0.01, az, bx, KERB + 0.51, bz, 0.04, VH.col(0xd8dcdf));
    return { x, z, y: dy };
  }

  /** A park bench along yaw, and its bin now and then. */
  function benchAt(world, x, z, yaw, bin) {
    world.addProp('bench', x, KERB, z, yaw, 1);
    if (bin) world.addProp('bin', x + Math.cos(yaw) * 1.6, KERB, z - Math.sin(yaw) * 1.6, 0, 1);
  }

  // ---------------------------------------------------- Lantern Heights Primary
  // The plot (-503..-391, -653..-537): Cinder Road north (the gates, the
  // entrance), Lamplighter Street south, School Lane west, Cypress Parkway east.
  const SC = {
    x0: -503, x1: -391, z0: -653, z1: -537, edge: 1.6,
    rail: { x0: -500.6, x1: -393.4, z0: -650.6, z1: -539.4 },
    mainGate: [-459, -451], carGate: [-409, -400], fieldGate: [-472, -468],
    main: { x0: -490, x1: -417, z0: -641, z1: -623, h: 4.2 },
    hallIn: { x0: -462, x1: -448, z0: -641, z1: -631 }, // the entrance hall (walk in from the north door)
    wing: { x0: -432, x1: -417, z0: -623, z1: -584, h: 4.2 },
    gym: { x0: -497, x1: -470, z0: -620, z1: -598 },
    yard: { x0: -466, x1: -436, z0: -619, z1: -584 }, // the playground, painted games
    play: { x0: -499, x1: -470, z0: -594, z1: -567 }, // the play area (a soft surface)
    field: { x0: -499, x1: -418, z0: -563, z1: -542 },
    bikes: { x0: -432, x1: -418, z0: -580, z1: -572 },
    staff: { x0: -413, x1: -396, z0: -647, z1: -600 },
    garden: { x0: -413, x1: -396, z0: -596, z1: -566 },
  };

  function buildSchool(world) {
    const WN = W(), TK = T(), K = C();
    const P = SC, e = P.edge;
    // The ground: lawn over the plot, tarmac for the playground and the car park, a paved forecourt.
    WN.pave(world, P.x0 + e, P.z0 + e, P.x1 - e, P.z1 - e, 0xe4ecc8, 'grassTop', KERB + 0.004);
    world.addLawn(P.x0 + e, P.z0 + e, P.x1 - e, P.z1 - e);
    WN.pave(world, P.x0 + e, P.z0 + e, P.x1 - e, P.main.z0 - 0.5, 0xd8d4cc, 'plazaTop', KERB + 0.012);
    WN.pave(world, P.yard.x0, P.yard.z0, P.yard.x1, P.yard.z1, 0x9a9a9a, 'asphaltTop', KERB + 0.012);
    WN.pave(world, P.main.x0, P.main.z1, P.main.x1, P.main.z1 + 4, 0xd8d4cc, 'plazaTop', KERB + 0.012); // the path behind the classrooms
    WN.pave(world, P.staff.x0 - 1, P.z0 + e, P.staff.x1 + 1, P.staff.z1, 0xa8a8a8, 'asphaltTop', KERB + 0.012);
    // Railings round the plot with the gates (open, swung back).
    const R = P.rail;
    railings(world, R.x0, R.z0, R.x1, R.z0, [P.mainGate, P.carGate]);
    railings(world, R.x0, R.z1, R.x1, R.z1, [P.fieldGate]);
    railings(world, R.x0, R.z0, R.x0, R.z1, []);
    railings(world, R.x1, R.z0, R.x1, R.z1, []);
    for (const [g0, g1, z] of [[P.mainGate[0], P.mainGate[1], R.z0], [P.carGate[0], P.carGate[1], R.z0], [P.fieldGate[0], P.fieldGate[1], R.z1]]) {
      for (const gx of [g0, g1]) S().obox(world, world.ctxAt(gx, z).prop, gx, z, 0.12, 0.12, 0, KERB, KERB + 2.1, 0x2f6b3a, 'pole', F().SOLID | F().SHOTS);
      // The gate leaves swung back against the railings, inside.
      const half = (g1 - g0) / 2;
      for (const [hx0, hx1] of [[g0 - half, g0 - 0.15], [g1 + 0.15, g1 + half]]) {
        const zz = z + (z === R.z0 ? 0.25 : -0.25);
        WN.solid(world, world.ctxAt(hx0, zz).detail, hx0, KERB + 0.1, zz - 0.03, hx1, KERB + 1.6, zz + 0.03, 0x2f6b3a, null, 'fence', F().SOLID | F().CAMERA);
      }
    }
    buildSchoolBuildings(world);
    buildSchoolYard(world);
    buildSchoolPlay(world);
    buildSchoolField(world);
    buildSchoolEast(world);
    // The school sign by the main gate.
    WN.sign(world, { x: P.mainGate[0] - 6, y: KERB + 1.9, z: R.z0 - 0.6, yaw: PI, w: 5.6, h: 1.6, lines: ['LANTERN HEIGHTS PRIMARY SCHOOL', 'Headteacher: Mrs P. Okafor · Learn, play, grow'], style: 'brand', colors: { bg: ['#2f6b3a', '#245530'], fg: '#ffffff' }, posts: true, oneSided: true });
    WN.sign(world, { x: P.carGate[1] + 2.2, y: KERB + 1.6, z: R.z0 - 0.6, yaw: PI, w: 2.2, h: 0.8, lines: ['STAFF CAR PARK', 'No parents\' cars please'], style: 'info', posts: true, oneSided: true });
  }

  function buildSchoolBuildings(world) {
    const WN = W(), TK = T(), K = C();
    const M = SC.main, Hi = SC.hallIn, Wg = SC.wing;
    const brick = 0xb86a48, roof = 0x5a5e64;
    // The classrooms along Cinder Road: two blocks either side of the entrance hall and one behind it.
    WN.building(world, M.x0, M.z0, Hi.x0, M.z1, M.h, { wall: brick, roof, style: 1, ww: 0.62, wh: 0.5, bay: 3.2, floorH: 4.2, sides: { e: 'blank' } });
    WN.building(world, Hi.x1, M.z0, M.x1, M.z1, M.h, { wall: brick, roof, style: 1, ww: 0.62, wh: 0.5, bay: 3.2, floorH: 4.2, sides: { w: 'blank' } });
    WN.building(world, Hi.x0, Hi.z1, Hi.x1, M.z1, M.h, { wall: brick, roof, style: 1, ww: 0.62, wh: 0.5, bay: 3.2, floorH: 4.2, sides: { n: 'blank', e: 'skip', w: 'skip' } });
    // The entrance hall: a room with its door on the north, glazed, under the main roof line.
    const doorX = (Hi.x0 + Hi.x1) / 2;
    const c = TK.cabin(world, Hi, 'n', { h: M.h - 0.18, wall: 0xf2ede2, roof, door: 1.6, at: doorX });
    // The canopy over the door on two posts.
    c.prop.box(doorX - 4, KERB + 3.0, Hi.z0 - 3.5, doorX + 4, KERB + 3.2, Hi.z0, VH.col(0x2f6b3a), { bottom: true });
    for (const sx of [-1, 1]) S().obox(world, c.prop, doorX + sx * 3.8, Hi.z0 - 3.3, 0.09, 0.09, 0, KERB, KERB + 3.0, 0xe8e8e4, 'pole', F().SOLID | F().SHOTS);
    world.physics.addBox(doorX - 4, KERB + 3.0, Hi.z0 - 3.5, doorX + 4, KERB + 3.2, Hi.z0, 'building', F().ALL);
    VH.Landmarks.sign(world, { x: doorX, y: KERB + 3.55, z: Hi.z0 - 3.52, yaw: PI, w: 6.5, h: 0.55, lines: ['WELCOME · RECEPTION'], style: 'brand', colors: { bg: ['#2f6b3a', '#245530'], fg: '#ffffff' } });
    // Inside: the office counter at the back, the trophy cabinet, benches, the children's paintings, the inner doors.
    const cz = Hi.z1 - 2.2;
    WN.solid(world, c.interior, Hi.x0 + 3, KERB, cz - 0.3, Hi.x1 - 3, KERB + 1.05, cz + 0.3, 0x8a6a48, null, 'furniture', F().SOLID | F().SHOTS);
    c.interior.box(Hi.x0 + 2.9, KERB + 1.05, cz - 0.4, Hi.x1 - 2.9, KERB + 1.1, cz + 0.4, VH.col(0xe8e4da));
    c.screen.box(Hi.x0 + 3, KERB + 1.1, cz + 0.28, Hi.x1 - 3, KERB + 2.2, cz + 0.32, VH.col(0xcfe6f0, 0.3));
    world.physics.addBox(Hi.x0 + 3, KERB + 1.1, cz + 0.25, Hi.x1 - 3, KERB + 2.2, cz + 0.35, 'glass', F().ALL);
    TK.desk(world, doorX - 2, cz + 1.2, PI, 0xc8c4bc);
    VH.Landmarks.sign(world, { x: doorX, y: KERB + 2.6, z: cz - 0.42, yaw: PI, w: 2.4, h: 0.4, lines: ['SCHOOL OFFICE'], style: 'info' });
    world.interactables.push({ id: 'school_office', kind: 'schoolInfo', x: doorX, y: KERB + 1, z: cz - 1.1, radius: 1.6, label: 'Talk to the school office', what: 'office' });
    // The trophy cabinet (glass front, cups inside) on the west wall, the lost property box by it.
    WN.solid(world, c.interior, Hi.x0 + 0.15, KERB, Hi.z0 + 2, Hi.x0 + 0.75, KERB + 1.9, Hi.z0 + 4.4, 0x6b4e33, null, 'furniture', F().SOLID | F().SHOTS);
    for (let k = 0; k < 4; k++) c.screen.box(Hi.x0 + 0.4, KERB + 1.0 + (k % 2) * 0.45, Hi.z0 + 2.4 + k * 0.5, Hi.x0 + 0.6, KERB + 1.25 + (k % 2) * 0.45, Hi.z0 + 2.6 + k * 0.5, VH.col(0xf2c61f, 0.9));
    c.screen.box(Hi.x0 + 0.76, KERB + 0.2, Hi.z0 + 2, Hi.x0 + 0.77, KERB + 1.8, Hi.z0 + 4.4, VH.col(0xcfe6f0, 0.25));
    WN.solid(world, c.interior, Hi.x0 + 0.15, KERB, Hi.z0 + 5.2, Hi.x0 + 1.0, KERB + 0.8, Hi.z0 + 6.4, 0x2a55a8, null, 'furniture', F().SOLID | F().SHOTS);
    world.interactables.push({ id: 'school_lost', kind: 'schoolInfo', x: Hi.x0 + 1.8, y: KERB + 1, z: Hi.z0 + 5.8, radius: 1.4, label: 'Look in the lost property box', what: 'lost' });
    world.addProp('bench', Hi.x1 - 1.0, KERB, Hi.z0 + 3.5, -PI / 2, 1);
    for (let k = 0; k < 6; k++) c.screen.box(Hi.x1 - 0.17, KERB + 1.3 + (k % 2) * 0.7, Hi.z0 + 1.2 + k * 0.9, Hi.x1 - 0.16, KERB + 1.85 + (k % 2) * 0.7, Hi.z0 + 1.9 + k * 0.9, VH.col([0xf2c61f, 0xc8202a, 0x2a55a8, 0x2f8a3a, 0xe06a1c, 0x8a3ab8][k], 0.7));
    for (const dx of [-5, 5]) c.prop.box(doorX + dx - 0.7, KERB, Hi.z1 - 0.17, doorX + dx + 0.7, KERB + 2.1, Hi.z1 - 0.15, VH.col(0x2f6b3a)); // solidity: passable (the inner doors, drawn on the back wall)
    // The east wing (classrooms) and the sports hall.
    WN.building(world, Wg.x0, Wg.z0, Wg.x1, Wg.z1, Wg.h, { wall: brick, roof, style: 1, ww: 0.62, wh: 0.5, bay: 3.2, floorH: 4.2, sides: { n: 'skip' } });
    K.shed(world, SC.gym, { h: 6, rise: 1.6, wall: 0xa8603e, roof: 0x3f6a4a, axis: 'x', style: 3, ww: 0.8, wh: 0.25, floorH: 6 });
    VH.Landmarks.sign(world, { x: (SC.gym.x0 + SC.gym.x1) / 2, y: KERB + 4.6, z: SC.gym.z1 + 0.06, yaw: 0, w: 6, h: 0.7, lines: ['SPORTS HALL'], style: 'brand', colors: { bg: ['#2f6b3a', '#245530'], fg: '#ffffff' } });
    VH.Landmarks.sign(world, { x: M.x0 + 14, y: KERB + 3.5, z: M.z0 - 0.06, yaw: PI, w: 12, h: 0.8, lines: ['LANTERN HEIGHTS PRIMARY'], style: 'brand', colors: { bg: ['#2f6b3a', '#245530'], fg: '#ffffff' } });
    // Planters and benches on the forecourt, bike hoops by the gate.
    for (const x of [M.x0 + 4, M.x0 + 12, M.x1 - 18, M.x1 - 6]) {
      WN.solid(world, world.ctxAt(x, M.z0 - 3).concrete, x - 1.2, KERB, M.z0 - 3.6, x + 1.2, KERB + 0.55, M.z0 - 2.4, 0xc8c4bc, null, 'kerb', F().SOLID | F().SHOTS);
      world.ctxAt(x, M.z0 - 3).hedge.box(x - 1.05, KERB + 0.55, M.z0 - 3.45, x + 1.05, KERB + 1.0, M.z0 - 2.55, VH.col(0x4a7a38));
      world.physics.addBox(x - 1.05, KERB + 0.55, M.z0 - 3.45, x + 1.05, KERB + 1.0, M.z0 - 2.55, 'hedge', F().SOLID | F().SHOTS);
    }
    benchAt(world, doorX - 7, M.z0 - 6, 0, true);
    benchAt(world, doorX + 7, M.z0 - 6, 0, false);
  }

  function buildSchoolYard(world) {
    const TK = T();
    const Y = SC.yard;
    // Painted games: hopscotch, a snakes-and-ladders grid, four square, a number snake, a compass.
    const hx = Y.x0 + 4, hz = Y.z0 + 4;
    const HOP = [[0, 0], [0, 1], [-0.5, 2], [0.5, 2], [0, 3], [-0.5, 4], [0.5, 4], [0, 5], [0, 6], [0, 7]];
    for (const [dx, dz] of HOP) {
      TK.paint(world, hx + dx, hz + dz * 0.9, 0.42, 0.42, 0, 0xf2f2ee, KERB + 0.02);
      TK.paint(world, hx + dx, hz + dz * 0.9, 0.36, 0.36, 0, [0xf2c61f, 0xc8202a, 0x2a55a8][Math.round(dz) % 3], KERB + 0.022);
    }
    world.interactables.push({ id: 'school_hop', kind: 'schoolInfo', x: hx, y: KERB + 1, z: hz - 1.2, radius: 1.5, label: 'Play hopscotch', what: 'hop' });
    const gx = Y.x0 + 10, gz = Y.z0 + 3;
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) TK.paint(world, gx + i * 0.9 + 0.45, gz + j * 0.9 + 0.45, 0.43, 0.43, 0, (i + j) % 2 ? 0xf2f2ee : 0x2f8a3a, KERB + 0.02);
    for (const [ax, az, bx, bz, hex] of [[1, 1, 3, 5, 0xc8202a], [5, 2, 6, 6, 0xf2c61f], [2, 6, 4, 7, 0x2a55a8]]) {
      const x0 = gx + ax * 0.9, z0 = gz + az * 0.9, x1 = gx + bx * 0.9, z1 = gz + bz * 0.9;
      TK.paint(world, (x0 + x1) / 2, (z0 + z1) / 2, 0.08, Math.hypot(x1 - x0, z1 - z0) / 2, Math.atan2(x1 - x0, z1 - z0), hex, KERB + 0.026);
    }
    const fx = Y.x1 - 6, fz = Y.z0 + 6;
    TK.paint(world, fx, fz, 4, 4, 0, 0xf2f2ee, KERB + 0.02);
    TK.paint(world, fx, fz, 3.9, 3.9, 0, 0x9a9a9a, KERB + 0.022);
    TK.paint(world, fx, fz, 0.05, 4, 0, 0xf2f2ee, KERB + 0.024);
    TK.paint(world, fx, fz, 4, 0.05, 0, 0xf2f2ee, KERB + 0.024);
    for (let k = 0; k < 14; k++) spot(world, Y.x0 + 5 + Math.sin(k * 0.6) * 3.5 + k * 1.4, Y.z1 - 8 + Math.cos(k * 0.6) * 3, 0.45, [0xf2c61f, 0xc8202a, 0x2a55a8, 0x2f8a3a, 0xe06a1c][k % 5]);
    spot(world, Y.x1 - 7, Y.z1 - 10, 2.6, 0xf2f2ee);
    spot(world, Y.x1 - 7, Y.z1 - 10, 2.45, 0x9a9a9a, KERB + 0.026);
    for (const [dx, dz] of [[0, -2], [0, 2], [-2, 0], [2, 0]]) TK.paint(world, Y.x1 - 7 + dx * 0.55, Y.z1 - 10 + dz * 0.55, dx ? 0.5 : 0.1, dz ? 0.5 : 0.1, 0, 0xc8202a, KERB + 0.028);
    // Benches round the edge, a buddy bench, bins, a drinking fountain.
    for (const z of [Y.z0 + 14, Y.z0 + 22]) benchAt(world, Y.x0 + 0.8, z, PI / 2, z === Y.z0 + 14);
    for (const x of [Y.x0 + 12, Y.x0 + 20]) benchAt(world, x, Y.z1 - 0.8, PI, false);
    S().drum(world, world.ctxAt(Y.x1 - 1, Y.z0 + 16).prop, Y.x1 - 1, KERB, Y.z0 + 16, 0.25, 0.95, 10, 0x8e959c, 'metal', F().SOLID | F().SHOTS);
  }

  function buildSchoolPlay(world) {
    const WN = W(), K = C();
    const Pl = SC.play;
    // The soft surface (green), a border of timber.
    WN.pave(world, Pl.x0, Pl.z0, Pl.x1, Pl.z1, 0x4a8a4a, 'marks', KERB + 0.02);
    const fr = climbFrame(world, Pl.x0 + 15, Pl.z0 + 8, 0x2a55a8);
    SC.frame = fr;
    swings(world, Pl.x0 + 7, Pl.z1 - 5, 3, 0xc8202a);
    // The monkey bars: two ladders on posts, rungs overhead; the ladders' posts solid.
    const mx = Pl.x1 - 6, mz = Pl.z1 - 5;
    const ctx = world.ctxAt(mx, mz);
    for (const s of [-0.6, 0.6]) {
      ctx.prop.box(mx - 3, KERB + 2.0, mz + s - 0.04, mx + 3, KERB + 2.08, mz + s + 0.04, VH.col(0xf2c61f));
      for (const ex of [-3, 3]) S().obox(world, ctx.prop, mx + ex, mz + s, 0.06, 0.06, 0, KERB, KERB + 2.08, 0xf2c61f, 'pole', F().SOLID | F().SHOTS);
    }
    for (let x = mx - 2.7; x < mx + 2.8; x += 0.4) ctx.prop.box(x - 0.02, KERB + 2.0, mz - 0.6, x + 0.02, KERB + 2.06, mz + 0.6, VH.col(0x8e959c));
    // A spinning dish and a balance beam.
    S().drum(world, ctx.prop, Pl.x1 - 6, KERB, Pl.z0 + 6, 1.2, 0.35, 16, 0xe06a1c, 'metal', F().SOLID | F().SHOTS);
    WN.solid(world, ctx.wood, Pl.x0 + 3, KERB, Pl.z0 + 3, Pl.x0 + 9, KERB + 0.4, Pl.z0 + 3.25, 0x9a7448, null, 'plank', F().SOLID);
    benchAt(world, Pl.x1 - 1, Pl.z0 + 14, -PI / 2, true);
  }

  function buildSchoolField(world) {
    const WN = W(), TK = T();
    const Fd = SC.field;
    // Running lanes along the field, the pitch lines, two small goals.
    for (let k = 0; k <= 4; k++) TK.paint(world, (Fd.x0 + Fd.x1) / 2, Fd.z0 + 1.2 + k * 1.2, (Fd.x1 - Fd.x0) / 2 - 2, 0.04, 0, 0xf2f2ee, KERB + 0.02);
    TK.paint(world, Fd.x0 + 3, Fd.z0 + 3.6, 0.04, 2.4, 0, 0xf2f2ee, KERB + 0.022);
    const px0 = Fd.x0 + 14, px1 = Fd.x1 - 14, pz0 = Fd.z0 + 7.5, pz1 = Fd.z1 - 1.5;
    for (const [x0, z0, x1, z1] of [[px0, pz0, px1, pz0], [px0, pz1, px1, pz1], [px0, pz0, px0, pz1], [px1, pz0, px1, pz1], [(px0 + px1) / 2, pz0, (px0 + px1) / 2, pz1]]) {
      TK.paint(world, (x0 + x1) / 2, (z0 + z1) / 2, Math.max(0.04, (x1 - x0) / 2), Math.max(0.04, (z1 - z0) / 2), 0, 0xf2f2ee, KERB + 0.02);
    }
    for (const [gx, dir] of [[px0, -1], [px1, 1]]) {
      const ctx = world.ctxAt(gx, (pz0 + pz1) / 2);
      const zc = (pz0 + pz1) / 2;
      for (const s of [-1.8, 1.8]) S().obox(world, ctx.prop, gx, zc + s, 0.05, 0.05, 0, KERB, KERB + 1.5, 0xf2f2ee, 'pole', F().SOLID | F().SHOTS);
      ctx.prop.box(gx - 0.05, KERB + 1.45, zc - 1.8, gx + 0.05, KERB + 1.55, zc + 1.8, VH.col(0xf2f2ee));
      WN.solid(world, ctx.detail, gx + dir * 1.0 - 0.02, KERB, zc - 1.8, gx + dir * 1.0 + 0.02, KERB + 1.5, zc + 1.8, 0xd8dcdf, null, 'fence', F().SOLID); // the net
    }
    // A row of trees along the south railings, the field's benches.
    for (let x = Fd.x0 + 3; x < Fd.x1; x += 9) world.addProp('treeB', x, KERB, SC.rail.z1 - 2.2, x * 0.37, 0.9);
    benchAt(world, Fd.x1 - 3, Fd.z0 + 1, PI, false);
  }

  /** The bike shed, the school garden (raised beds, a polytunnel, the shed, the bug hotel), the staff car park. */
  function buildSchoolEast(world) {
    const WN = W(), TK = T(), K = C();
    const B = SC.bikes;
    const ctx = world.ctxAt((B.x0 + B.x1) / 2, (B.z0 + B.z1) / 2);
    WN.pave(world, B.x0, B.z0, B.x1, B.z1, 0xd8d4cc, 'plazaTop', KERB + 0.014);
    for (const x of [B.x0 + 0.2, B.x1 - 0.4]) for (const z of [B.z0 + 0.2, B.z1 - 0.4]) WN.solid(world, ctx.prop, x, KERB, z, x + 0.2, KERB + 2.5, z + 0.2, 0x2f6b3a, null, 'pole', F().SOLID | F().SHOTS);
    ctx.prop.box(B.x0 - 0.2, KERB + 2.5, B.z0 - 0.3, B.x1 + 0.2, KERB + 2.62, B.z1 + 0.3, VH.col(0x9ec8d8), { bottom: true });
    for (let x = B.x0 + 1.5; x < B.x1 - 1; x += 1.0) WN.solid(world, ctx.detail, x - 0.03, KERB, B.z0 + 3.2, x + 0.03, KERB + 0.8, B.z0 + 4.0, 0x8e959c, null, 'pole', F().SOLID | F().SHOTS);
    VH.Landmarks.sign(world, { x: (B.x0 + B.x1) / 2, y: KERB + 2.9, z: B.z1 + 0.32, yaw: 0, w: 3.2, h: 0.45, lines: ['BIKES AND SCOOTERS'], style: 'info' });
    // The school garden.
    const G = SC.garden;
    WN.pave(world, G.x0, G.z0, G.x1, G.z1, 0xc8b89a, 'plazaTop', KERB + 0.012);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const x = G.x0 + 2 + j * 7.5, z = G.z0 + 2 + i * 4.5;
      const c = world.ctxAt(x, z);
      WN.solid(world, c.wood, x, KERB, z, x + 6, KERB + 0.55, z + 2.6, 0x8a6a48, null, 'plank', F().SOLID | F().SHOTS);
      c.grassTop.topRect(x + 0.1, z + 0.1, x + 5.9, z + 2.5, KERB + 0.56, VH.col(0x6b4f35), 2);
      for (let k = 0; k < 8; k++) C().blob(c.detail, x + 0.5 + k * 0.7, KERB + 0.7, z + 0.7 + (k % 2) * 1.2, 0.3, 0.22, 0.3, [0x4a8a3a, 0x6aa848, 0xc8302a, 0xe8b21c][(k + i + j) % 4]);
    }
    K.polytunnel(world, G.x0 + 1, G.x1 - 1, G.z1 - 4.5, 5, 0xeef0e6);
    // The bug hotel: a stack of pallets and logs.
    WN.solid(world, world.ctxAt(G.x1 - 1.5, G.z0 + 16).wood, G.x1 - 2.5, KERB, G.z0 + 15.2, G.x1 - 0.5, KERB + 1.3, G.z0 + 16.4, 0x8a6a48, null, 'plank', F().SOLID | F().SHOTS);
    VH.Landmarks.sign(world, { x: G.x0 + 8.5, y: KERB + 1.5, z: G.z0 - 0.3, yaw: PI, w: 3, h: 0.6, lines: ['OUR SCHOOL GARDEN'], style: 'park', posts: true, oneSided: true });
    // The staff car park: two rows facing across an aisle running north to the car gate.
    const Sf = SC.staff;
    SC.bays = [];
    for (const [xr, yaw] of [[Sf.x0, -PI / 2], [Sf.x1 - 5, PI / 2]]) {
      for (let z = Sf.z0 + 1.3; z < Sf.z1 - 1.2; z += 2.6) {
        TK.paint(world, xr + 2.5, z - 1.3, 2.5, 0.06, 0, 0xf2f2ee, KERB + 0.02);
        SC.bays.push({ x: xr + 2.5, z, yaw });
      }
    }
  }

  // --------------------------------------------------------- Kingfisher Park
  // The plot (-625..-391, -523..-395): Westgate Parkway west (the main gate),
  // Lamplighter Street north, Cypress Parkway east, open to the south. The
  // 'Outskirts rodeo' stunt ramp stands at (-560, -470) heading east: its
  // run-up (x -625..-565) and landing (to x -505), z -479..-461, stay lawn.
  const KP = {
    x0: -625, x1: -391, z0: -523, z1: -395, edge: 1.6,
    run: { x0: -623.4, x1: -503, z0: -480, z1: -460 }, // the rodeo's lawn: nothing on it
    pond: { cx: -462, cz: -430, rx: 42, rz: 21 },
    band: { x: -588, z: -500, r: 5.5 },
    kiosk: { x0: -446, x1: -438, z0: -470, z1: -462 },
    play: { x0: -458, x1: -398, z0: -518, z1: -493 },
    cage: { x0: -411, x1: -394, z0: -470, z1: -402 },
    orchard: { x0: -585, x1: -522, z0: -452, z1: -404 },
    gym: { x0: -618, x1: -592, z0: -452, z1: -404 },
  };

  function buildPark(world) {
    const WN = W(), TK = T(), K = C();
    const P = KP, e = P.edge;
    WN.pave(world, P.x0 + e, P.z0 + e, P.x1 - e, P.z1 - e, 0xe4ecc8, 'grassTop', KERB + 0.004);
    world.addLawn(P.x0 + e, P.z0 + e, P.x1 - e, P.z1 - e);
    // The rodeo lawn: mown stripes, low white marker posts along its edges (under the knee).
    for (let x = P.run.x0; x < P.run.x1; x += 8) WN.pave(world, x, P.run.z0, Math.min(P.run.x1, x + 4), P.run.z1, 0xf0f6dc, 'grassTop', KERB + 0.006);
    for (let x = P.run.x0 + 2; x < P.run.x1; x += 6) for (const z of [P.run.z0 - 0.4, P.run.z1 + 0.4]) world.ctxAt(x, z).detail.box(x - 0.06, KERB, z - 0.06, x + 0.06, KERB + 0.3, z + 0.06, VH.col(0xf2f2ee)); // solidity: passable (a marker under the knee)
    WN.sign(world, { x: P.run.x0 + 6, y: KERB + 2.0, z: P.run.z0 - 2.2, yaw: PI / 2, w: 3, h: 1.0, lines: ['RODEO LAWN', 'Stunt ramp: keep the run clear'], style: 'park', posts: true, oneSided: true });
    // Paths: a loop round the pond, the ways in from each side, a straight walk north of the rodeo lawn.
    const path = (x0, z0, x1, z1) => WN.pave(world, Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), 0xd8ccb0, 'plazaTop', KERB + 0.012);
    const Pd = P.pond;
    path(Pd.cx - Pd.rx - 6, Pd.cz - Pd.rz - 6, Pd.cx + Pd.rx + 6, Pd.cz - Pd.rz - 3.6); // north of the pond
    path(Pd.cx - Pd.rx - 6, Pd.cz + Pd.rz + 3.6, Pd.cx + Pd.rx + 6, Pd.cz + Pd.rz + 6); // south
    path(Pd.cx - Pd.rx - 6, Pd.cz - Pd.rz - 6, Pd.cx - Pd.rx - 3.6, Pd.cz + Pd.rz + 6); // west
    path(Pd.cx + Pd.rx + 3.6, Pd.cz - Pd.rz - 6, Pd.cx + Pd.rx + 6, Pd.cz + Pd.rz + 6); // east
    path(P.x0 + e, -457, Pd.cx - Pd.rx - 6, -454.6); // from Westgate Parkway
    path(KP.kiosk.x0 - 8, -478, P.x1 - e, -475.6); // past the kiosk to Cypress Parkway
    path(Pd.cx + Pd.rx + 3.6, -478, Pd.cx + Pd.rx + 6, Pd.cz - Pd.rz - 6);
    path(P.x0 + e, -490, P.x1 - e, -487.6); // the north walk
    path(-522, P.z0 + e, -519.6, -487.6); // from Lamplighter Street
    path(-470, -487.6, -467.6, Pd.cz - Pd.rz - 6); // down to the pond (east of the rodeo's landing)
    // The pond, its statue, the bandstand, the kiosk, the playground, the cage, the orchard, the gym.
    K.pond(world, Pd.cx, Pd.cz, Pd.rx, Pd.rz, { gaps: [[1.2, 1.9], [4.4, 5.0]] });
    buildStatue(world);
    buildBandstand(world);
    buildKiosk(world);
    buildParkPlay(world);
    buildCage(world);
    buildOrchard(world);
    // Trees round the edges (never on the rodeo lawn), benches along the paths, lamps.
    for (let x = P.x0 + 6; x < P.x1 - 4; x += 11) {
      if (x > P.play.x0 - 2 || Math.abs(x + 521) < 3) continue;
      world.addProp(x % 2 ? 'tree' : 'treeB', x, KERB, P.z0 + e + 3, x * 0.21, 1.0);
    }
    for (let x = P.x0 + 8; x < P.x1 - 20; x += 13) if (x < KP.orchard.x0 - 3 || x > KP.orchard.x1 + 3) world.addProp('treeB', x, KERB, P.z1 - e - 3, x * 0.13, 1.1);
    for (const z of [-510, -445, -420]) world.addProp('tree', P.x0 + e + 3, KERB, z, z, 1.0);
    for (let x = P.x0 + 20; x < P.x1 - 60; x += 24) benchAt(world, x, -491, 0, x % 48 < 24);
    for (const x of [-500, -480, -425]) benchAt(world, x, -458.4, 0, x === -480); // facing the pond from the north path
    for (const x of [-510, -480, -450, -420]) benchAt(world, x, Pd.cz + Pd.rz + 7.2, PI, x === -450); // and from the south
    for (const [x, z] of [[-600, -491], [-540, -491], [-480, -491], [-520, -459], [-418, -444], [-560, -401], [-470, -401.5]]) world.addProp('streetlight', x, KERB, z, 0, 0.8);
    // A hedge along the open south side; the gate signs.
    K.hedge(world, P.x0 + e + 0.6, P.z1 - e - 0.6, P.x1 - e - 0.6, P.z1 - e - 0.6, [], 1.2, 0.9);
    WN.sign(world, { x: P.x0 + e + 1.2, y: KERB + 2.2, z: -451, yaw: -PI / 2, w: 4.2, h: 1.4, lines: ['KINGFISHER PARK', 'Pond · Bandstand · Kiosk · Playground'], style: 'park', posts: true, oneSided: true });
    WN.sign(world, { x: -515, y: KERB + 1.8, z: P.z0 + e + 1.2, yaw: PI, w: 3, h: 1.0, lines: ['KINGFISHER PARK', 'Open dawn to dusk'], style: 'park', posts: true, oneSided: true });
  }

  /** The kingfisher on a rock in the pond (a column of stone, the bird in blue and orange), the plaque on the bank. */
  function buildStatue(world) {
    const Pd = KP.pond;
    const x = Pd.cx + 6, z = Pd.cz - 4;
    const ctx = world.ctxAt(x, z);
    S().drum(world, ctx.concrete, x, KERB, z, 1.4, 0.8, 10, 0x8a857a, 'stone', F().ALL);
    S().drum(world, ctx.concrete, x, KERB + 0.8, z, 0.5, 2.2, 8, 0xa8a49a, 'stone', F().ALL);
    const y = KERB + 3.0;
    // The bird, perched, looking down at the water: body, head, the long beak, the orange breast, the tail.
    W().tiltBox(ctx.prop, x, y + 0.45, z, 0.5, 0.55, 0.9, 0.4, -0.5, 0x1f8ab8);
    W().tiltBox(ctx.prop, x + 0.05, y + 0.3, z + 0.1, 0.46, 0.4, 0.6, 0.4, -0.5, 0xe8762a);
    C().blob(ctx.prop, x + Math.sin(0.4) * 0.45, y + 0.95, z + Math.cos(0.4) * 0.45, 0.28, 0.26, 0.3, 0x1f8ab8);
    W().beam(ctx.prop, x + Math.sin(0.4) * 0.6, y + 0.95, z + Math.cos(0.4) * 0.6, x + Math.sin(0.4) * 1.25, y + 0.8, z + Math.cos(0.4) * 1.25, 0.09, VH.col(0x1b1d22));
    W().tiltBox(ctx.prop, x - Math.sin(0.4) * 0.55, y + 0.15, z - Math.cos(0.4) * 0.55, 0.25, 0.06, 0.6, 0.4, 0.6, 0x16658a);
    world.physics.addBox(x - 0.6, y, z - 0.6, x + 0.6, y + 1.3, z + 0.6, 'stone', F().ALL);
    W().sign(world, { x: Pd.cx + 6, y: KERB + 1.1, z: Pd.cz - Pd.rz - 3.2, yaw: PI, w: 1.6, h: 0.7, lines: ['THE KINGFISHER', 'Look for the real ones in May'], style: 'plaque', posts: true, oneSided: true });
  }

  /** The bandstand: an octagonal deck on a plinth with steps, eight columns, a roof; railings between the columns. */
  function buildBandstand(world) {
    const WN = W();
    const B = KP.band, x = B.x, z = B.z, r = B.r, dy = KERB + 0.9;
    const ctx = world.ctxAt(x, z);
    WN.pave(world, x - r - 4, z - r - 4, x + r + 4, z + r + 4, 0xd8ccb0, 'plazaTop', KERB + 0.012);
    // The plinth and deck (an octagon of boxes turned round), solid.
    for (let k = 0; k < 4; k++) S().obox(world, ctx.concrete, x, z, r * 0.924, r * 0.383, (k * PI) / 4, KERB, dy, 0xe8e2d0, 'stone', F().ALL);
    for (let k = 0; k < 4; k++) ctx.wood.orientedBox(x, z, r * 0.9, r * 0.37, (k * PI) / 4, dy - 0.02, dy + 0.02, VH.col(0x9a7448));
    // Steps up the south side.
    WN.stairs(world, ctx.concrete, x, z + r * 0.924 + 1.7, 'n', 1.7, 2.4, KERB, dy, 0xe8e2d0, { rails: false });
    // Columns, the rails between them (open over the steps), the roof.
    const cols = [];
    for (let k = 0; k < 8; k++) {
      const a = (k + 0.5) * (PI / 4);
      const cx = x + Math.cos(a) * (r - 0.35), cz = z + Math.sin(a) * (r - 0.35);
      cols.push([cx, cz]);
      S().drum(world, ctx.prop, cx, dy, cz, 0.12, 3.0, 8, 0xf2f2ee, 'pole', F().SOLID | F().SHOTS);
    }
    for (let k = 0; k < 8; k++) {
      const [ax, az] = cols[k], [bx, bz] = cols[(k + 1) % 8];
      if (Math.abs((ax + bx) / 2 - x) < 1 && (az + bz) / 2 > z) continue; // the side with the steps (south)
      const n = 6;
      for (let i = 0; i < n; i++) {
        const t0 = i / n, t1 = (i + 1) / n;
        W().beam(ctx.prop, ax + (bx - ax) * t0, dy + 0.95, az + (bz - az) * t0, ax + (bx - ax) * t1, dy + 0.95, az + (bz - az) * t1, 0.06, VH.col(0x2f6b3a));
      }
      for (let i = 1; i < 8; i++) {
        const px = ax + ((bx - ax) * i) / 8, pz = az + ((bz - az) * i) / 8;
        ctx.detail.box(px - 0.02, dy, pz - 0.02, px + 0.02, dy + 0.95, pz + 0.02, VH.col(0x2f6b3a));
      }
      const len = Math.hypot(bx - ax, bz - az);
      world.physics.addOrientedBox((ax + bx) / 2, (az + bz) / 2, 0.06, len / 2, Math.atan2(bx - ax, bz - az), dy, dy + 1.0, 'railing', F().SOLID | F().SHOTS);
    }
    const ry = dy + 3.0;
    for (let k = 0; k < 8; k++) {
      const a = k * (PI / 4) + PI / 8;
      W().tiltBox(ctx.prop, x + Math.cos(a) * (r * 0.5), ry + 0.7, z + Math.sin(a) * (r * 0.5), r * 0.82, 0.1, r * 1.12, -a + PI / 2, 0.45, k % 2 ? 0x2f6b3a : 0xf2f2ee);
    }
    S().drum(world, ctx.prop, x, ry + 1.3, z, 0.15, 0.8, 8, 0xd8a028, 'pole', 0);
    for (const [cx, cz] of cols) ctx.screen.box(cx - 0.12, ry - 0.3, cz - 0.12, cx + 0.12, ry - 0.06, cz + 0.12, VH.col(0xfff0c8, 1.6)); // lamps under the eaves
    world.physics.addBox(x - r, ry, z - r, x + r, ry + 0.3, z + r, 'building', F().ALL);
    // Benches round it, facing the band.
    for (const a of [0.9, 2.25, 3.9, 5.5]) {
      const cx = x + Math.cos(a) * (r + 3), cz = z + Math.sin(a) * (r + 3);
      world.addProp('bench', cx, KERB, cz, Math.atan2(x - cx, z - cz), 1);
    }
    world.interactables.push({ id: 'park_band', kind: 'parkInfo', x, y: dy + 1, z, radius: 2.5, label: 'Read the bandstand programme', what: 'band' });
  }

  /** The Kingfisher Kiosk: a little hut with a serving hatch and an awning, tables with parasols. */
  function buildKiosk(world) {
    const WN = W(), K = C();
    const Kq = KP.kiosk;
    const ctx = world.ctxAt((Kq.x0 + Kq.x1) / 2, (Kq.z0 + Kq.z1) / 2);
    WN.pave(world, Kq.x0 - 8, Kq.z0 - 2, Kq.x1 + 4, Kq.z1 + 6, 0xd8ccb0, 'plazaTop', KERB + 0.013);
    WN.building(world, Kq.x0, Kq.z0, Kq.x1, Kq.z1, 3.0, { wall: 0x2a7a9a, roof: 0xf2f2ee, style: 0, parapet: 0.3 });
    // The hatch on the west side (lit), its counter and the striped awning.
    ctx.screen.box(Kq.x0 - 0.02, KERB + 1.1, Kq.z0 + 2, Kq.x0 - 0.01, KERB + 2.2, Kq.z1 - 2, VH.col(0xfff2c8, 0.9));
    WN.solid(world, ctx.prop, Kq.x0 - 0.5, KERB + 1.0, Kq.z0 + 1.8, Kq.x0, KERB + 1.08, Kq.z1 - 1.8, 0xf2f2ee, null, 'furniture', F().SOLID | F().SHOTS);
    for (let k = 0; k < 6; k++) W().tiltBox(ctx.prop, Kq.x0 - 0.7, KERB + 2.6, Kq.z0 + 0.65 + k * 1.34, 1.5, 0.06, 1.34, 0, 0, k % 2 ? 0xf2f2ee : 0xe8762a);
    for (const z of [Kq.z0 + 0.3, Kq.z1 - 0.3]) W().beam(ctx.prop, Kq.x0 - 1.4, KERB + 2.55, z, Kq.x0, KERB + 2.8, z, 0.05, VH.col(0x8e959c));
    VH.Landmarks.sign(world, { x: Kq.x0 - 0.04, y: KERB + 3.3, z: (Kq.z0 + Kq.z1) / 2, yaw: -PI / 2, w: 5.5, h: 0.6, lines: ['THE KINGFISHER KIOSK'], style: 'brand', colors: { bg: ['#2a7a9a', '#1f5f78'], fg: '#ffffff' } });
    world.interactables.push({ id: 'park_kiosk', kind: 'parkBuy', x: Kq.x0 - 1.2, y: KERB + 1.2, z: (Kq.z0 + Kq.z1) / 2, radius: 1.8, label: 'Buy an ice cream', price: 3, heal: 15, what: 'icecream' });
    for (const [x, z] of [[Kq.x0 - 5, Kq.z0 + 1], [Kq.x0 - 5, Kq.z1 + 2.5], [Kq.x1 + 1, Kq.z1 + 3.5]]) {
      K.picnicTable(world, x, z, 0, 0x9a7448);
      K.parasol(world, x, z, 0xe8762a, 2.5);
      S().disc(world, x, z, 1.5, KERB + 1.95, KERB + 2.5, 'canvas', F().SOLID | F().SHOTS); // the canopy (people stand on the tables)
    }
  }

  /** The playground: a low fence with gates, swings, a climbing frame with its mound slide, a roundabout, springers, a seesaw, a sandpit. */
  function buildParkPlay(world) {
    const WN = W(), K = C();
    const Pl = KP.play;
    WN.pave(world, Pl.x0, Pl.z0, Pl.x1, Pl.z1, 0x3f7a8a, 'marks', KERB + 0.02);
    WN.fence(world, Pl.x0, Pl.z0, Pl.x1, Pl.z0, [], 'picket', 1.1);
    WN.fence(world, Pl.x0, Pl.z1, Pl.x1, Pl.z1, [[Pl.x0 + 10, Pl.x0 + 12]], 'picket', 1.1);
    WN.fence(world, Pl.x0, Pl.z0, Pl.x0, Pl.z1, [[-503, -501]], 'picket', 1.1);
    WN.fence(world, Pl.x1, Pl.z0, Pl.x1, Pl.z1, [], 'picket', 1.1);
    swings(world, Pl.x0 + 8, Pl.z0 + 6, 4, 0x2a55a8);
    swings(world, Pl.x0 + 8, Pl.z0 + 14, 2, 0xe8b21c);
    KP.frame = climbFrame(world, Pl.x0 + 30, Pl.z0 + 12, 0xc8202a);
    const ctx = world.ctxAt(Pl.x1 - 10, Pl.z0 + 8);
    S().drum(world, ctx.prop, Pl.x1 - 10, KERB, Pl.z0 + 8, 1.6, 0.4, 16, 0xe8b21c, 'metal', F().SOLID | F().SHOTS);
    for (let k = 0; k < 4; k++) {
      const a = k * PI / 2;
      W().beam(ctx.prop, Pl.x1 - 10 + Math.cos(a) * 1.5, KERB + 0.4, Pl.z0 + 8 + Math.sin(a) * 1.5, Pl.x1 - 10, KERB + 1.0, Pl.z0 + 8, 0.05, VH.col(0xc8202a));
    }
    world.physics.addBox(Pl.x1 - 10.1, 0, Pl.z0 + 7.9, Pl.x1 - 9.9, KERB + 1.0, Pl.z0 + 8.1, 'pole', F().SOLID | F().SHOTS);
    // Springers (a duck and a horse), a seesaw, a sandpit.
    for (const [x, z, hex] of [[Pl.x1 - 18, Pl.z1 - 6, 0xe8b21c], [Pl.x1 - 14, Pl.z1 - 6, 0xc8202a], [Pl.x1 - 10, Pl.z1 - 6, 0x2f8a3a]]) {
      const c = world.ctxAt(x, z);
      C().blob(c.prop, x, KERB + 0.65, z, 0.3, 0.25, 0.45, hex);
      c.prop.cylinder(x, KERB, z, 0.12, 0.12, 0.45, 8, VH.col(0x8e959c), true);
      world.physics.addBox(x - 0.3, 0, z - 0.45, x + 0.3, KERB + 0.9, z + 0.45, 'metal', F().SOLID | F().SHOTS);
    }
    const sx = Pl.x1 - 22, sz = Pl.z0 + 6;
    const sc = world.ctxAt(sx, sz);
    W().tiltBox(sc.prop, sx, KERB + 0.5, sz, 0.3, 0.08, 4.0, PI / 2, 0.12, 0x2a55a8);
    S().obox(world, sc.prop, sx, sz, 0.25, 0.25, 0, KERB, KERB + 0.55, 0xe8b21c, 'metal', F().SOLID | F().SHOTS);
    world.physics.addOrientedBox(sx, sz, 2.0, 0.15, 0, 0, KERB + 0.75, 'metal', F().SOLID | F().SHOTS);
    const sp = { x0: Pl.x1 - 8, x1: Pl.x1 - 2, z0: Pl.z1 - 14, z1: Pl.z1 - 9 };
    WN.solid(world, sc.wood, sp.x0, KERB, sp.z0, sp.x1, KERB + 0.35, sp.z0 + 0.2, 0x9a7448, null, 'plank', F().SOLID);
    WN.solid(world, sc.wood, sp.x0, KERB, sp.z1 - 0.2, sp.x1, KERB + 0.35, sp.z1, 0x9a7448, null, 'plank', F().SOLID);
    WN.solid(world, sc.wood, sp.x0, KERB, sp.z0, sp.x0 + 0.2, KERB + 0.35, sp.z1, 0x9a7448, null, 'plank', F().SOLID);
    WN.solid(world, sc.wood, sp.x1 - 0.2, KERB, sp.z0, sp.x1, KERB + 0.35, sp.z1, 0x9a7448, null, 'plank', F().SOLID);
    sc.marks.topRect(sp.x0 + 0.2, sp.z0 + 0.2, sp.x1 - 0.2, sp.z1 - 0.2, KERB + 0.2, VH.col(0xe2c890));
    for (const x of [Pl.x0 + 2, Pl.x1 - 2]) benchAt(world, x, Pl.z1 - 2, PI, x === Pl.x0 + 2);
    VH.Landmarks.sign(world, { x: Pl.x0 + 11, y: KERB + 1.6, z: Pl.z1 + 0.15, yaw: 0, w: 2.6, h: 0.6, lines: ['PLAYGROUND · Under 12s'], style: 'park' });
  }

  /** The games cage (a fenced court with basketball hoops and goals), the outdoor gym, the orchard with picnic tables. */
  function buildCage(world) {
    const WN = W(), TK = T();
    const G = KP.cage;
    WN.pave(world, G.x0, G.z0, G.x1, G.z1, 0x3a6a5a, 'asphaltTop', KERB + 0.012);
    TK.paint(world, (G.x0 + G.x1) / 2, (G.z0 + G.z1) / 2, (G.x1 - G.x0) / 2 - 1, 0.05, 0, 0xf2f2ee, KERB + 0.02);
    spot(world, (G.x0 + G.x1) / 2, (G.z0 + G.z1) / 2, 2.2, 0xf2f2ee);
    spot(world, (G.x0 + G.x1) / 2, (G.z0 + G.z1) / 2, 2.1, 0x3a6a5a, KERB + 0.026);
    WN.fence(world, G.x0, G.z0, G.x1, G.z0, [], 'chain', 3.0);
    WN.fence(world, G.x0, G.z1, G.x1, G.z1, [], 'chain', 3.0);
    WN.fence(world, G.x0, G.z0, G.x0, G.z1, [[-452, -449], [-424, -421]], 'chain', 3.0);
    WN.fence(world, G.x1, G.z0, G.x1, G.z1, [], 'chain', 3.0);
    for (const [z, dir] of [[G.z0 + 1.2, 1], [G.z1 - 1.2, -1]]) {
      const x = (G.x0 + G.x1) / 2;
      const c = world.ctxAt(x, z);
      S().obox(world, c.prop, x, z, 0.1, 0.1, 0, KERB, KERB + 3.6, 0x3a3f45, 'pole', F().SOLID | F().SHOTS);
      c.prop.box(x - 0.9, KERB + 2.9, z + dir * 0.1, x + 0.9, KERB + 3.9, z + dir * 0.16, VH.col(0xf2f2ee));
      c.prop.box(x - 0.23, KERB + 3.0, z + dir * 0.16, x + 0.23, KERB + 3.04, z + dir * 0.62, VH.col(0xe06a1c));
    }
    VH.Landmarks.sign(world, { x: G.x0 - 0.12, y: KERB + 2.6, z: (G.z0 + G.z1) / 2, yaw: -PI / 2, w: 3.2, h: 0.6, lines: ['GAMES CAGE · Ball games here'], style: 'park' });
    // The outdoor gym: a few frames on a soft square.
    const Gy = KP.gym;
    WN.pave(world, Gy.x0, Gy.z0, Gy.x1, Gy.z1, 0x4a6a7a, 'marks', KERB + 0.02);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const x = Gy.x0 + 5 + i * 8, z = Gy.z0 + 10 + j * 22;
      const c = world.ctxAt(x, z);
      for (const s of [-0.9, 0.9]) S().obox(world, c.prop, x + s, z, 0.08, 0.08, 0, KERB, KERB + 2.2, 0x2a7a3a, 'pole', F().SOLID | F().SHOTS);
      c.prop.box(x - 0.95, KERB + 2.1, z - 0.06, x + 0.95, KERB + 2.2, z + 0.06, VH.col(0x2a7a3a));
      if ((i + j) % 2) {
        W().tiltBox(c.prop, x, KERB + 0.55, z + 0.9, 0.5, 0.08, 1.4, 0, 0.3, 0x8e959c);
        world.physics.addOrientedBox(x, z + 0.9, 0.26, 0.7, 0, 0, KERB + 0.75, 'metal', F().SOLID | F().SHOTS);
      } else {
        S().obox(world, c.prop, x, z + 1.0, 0.25, 0.4, 0, KERB, KERB + 0.6, 0xf2c61f, 'metal', F().SOLID | F().SHOTS);
      }
    }
    VH.Landmarks.sign(world, { x: Gy.x1 + 0.1, y: KERB + 1.6, z: Gy.z0 + 21, yaw: PI / 2, w: 2.4, h: 0.6, lines: ['OUTDOOR GYM'], style: 'park' });
  }

  function buildOrchard(world) {
    const K = C();
    const O = KP.orchard;
    for (let x = O.x0 + 3; x < O.x1 - 2; x += 7) for (let z = O.z0 + 4; z < O.z1 - 2; z += 7) {
      const c = world.ctxAt(x, z);
      c.wood.cylinder(x, KERB, z, 0.14, 0.12, 1.6, 6, VH.col(0x6b4e33), true);
      C().blob(c.hedge, x, KERB + 2.6, z, 1.6, 1.1, 1.6, 0x4a8a3a); // the leaves (walk-through, like any tree's)
      for (let k = 0; k < 5; k++) C().blob(c.hedge, x + Math.cos(k * 1.3) * 1.25, KERB + 2.3 + (k % 2) * 0.5, z + Math.sin(k * 1.3) * 1.25, 0.1, 0.1, 0.1, k % 2 ? 0xc8302a : 0xe8b21c);
      world.physics.addBox(x - 0.16, 0, z - 0.16, x + 0.16, KERB + 1.6, z + 0.16, 'tree', F().SOLID | F().SHOTS);
    }
    for (const [x, z] of [[O.x0 + 6.5, O.z1 - 7.5], [O.x1 - 8, O.z0 + 7.5], [O.x1 - 8, O.z1 - 7.5]]) K.picnicTable(world, x, z, 0, 0x9a7448);
    W().sign(world, { x: O.x0 + 1, y: KERB + 1.4, z: O.z0 - 0.6, yaw: PI, w: 2.8, h: 0.7, lines: ['COMMUNITY ORCHARD', 'Apples and pears, help yourself in autumn'], style: 'park', posts: true, oneSided: true });
  }

  // ------------------------------------------------ Lantern Heights Fire Station
  // The plot (-185..-103, -523..-391): Lamplighter Street north (the engines'
  // apron), Northgate Street south, Market Avenue west, Coral Avenue east.
  const FS = {
    x0: -185, x1: -103, z0: -523, z1: -391, edge: 1.6,
    house: { x0: -179, x1: -150, z0: -514, z1: -496, h: 7 }, // the engine house
    bays: [-173, -164.5, -156], // the doors' middles (4.8 m wide)
    block: { x0: -150, x1: -128, z0: -514, z1: -490, h: 7.4 },
    tower: { x0: -178, x1: -172, sz0: -472 }, // the drill tower beside its stair frame
    yard: { x0: -181, x1: -128, z0: -490, z1: -440 },
    staff: { x0: -125, x1: -107, z0: -512, z1: -446 },
    garden: { x0: -181, x1: -107, z0: -436, z1: -395 },
  };
  const FRED = 0xc8202a;

  function buildFire(world) {
    const WN = W(), TK = T(), K = C();
    const P = FS, e = P.edge;
    WN.pave(world, P.x0 + e, P.z0 + e, P.x1 - e, P.z1 - e, 0xbab6ae, 'asphaltTop', KERB + 0.012);
    WN.pave(world, P.garden.x0, P.garden.z0, P.garden.x1, P.garden.z1, 0xe4ecc8, 'grassTop', KERB + 0.016);
    // The apron: concrete before the doors, yellow keep-clear hatching.
    WN.pave(world, P.house.x0, P.z0 + e, P.house.x1, P.house.z0, 0xd0ccc4, 'plazaTop', KERB + 0.016);
    for (const x of P.bays) {
      TK.paint(world, x, P.house.z0 - 3.6, 2.4, 3.4, 0, 0xf2c61f, KERB + 0.02);
      TK.paint(world, x, P.house.z0 - 3.6, 2.2, 3.2, 0, 0xd0ccc4, KERB + 0.022);
      for (let k = -2; k <= 2; k++) TK.paint(world, x + k * 0.85, P.house.z0 - 3.6, 0.1, 3.0, 0.5, 0xf2c61f, KERB + 0.024);
    }
    buildEngineHouse(world);
    buildStationBlock(world);
    buildDrillTower(world);
    buildFireYard(world);
    buildFireGarden(world);
    // A low wall along the street with the station's name, a hedge round the garden.
    K.hedge(world, P.x0 + e + 0.6, P.z1 - e - 0.6, P.x1 - e - 0.6, P.z1 - e - 0.6, [[-148, -144]], 1.1, 0.8);
    K.hedge(world, P.x0 + e + 0.6, P.garden.z0 + 0.5, P.x0 + e + 0.6, P.z1 - e - 0.6, [], 1.1, 0.8);
    WN.sign(world, { x: P.block.x1 + 4, y: KERB + 2.2, z: P.z0 + e + 1.2, yaw: PI, w: 4.4, h: 1.4, lines: ['LANTERN HEIGHTS FIRE STATION', 'Station 7 · In an emergency dial 999'], style: 'brand', colors: { bg: ['#c8202a', '#8a1418'], fg: '#ffffff' }, posts: true, oneSided: true });
  }

  /** The engine house: three bays, red roller doors rolled up, walk in; the crash tender, a pump, lockers, reels, the pole. */
  function buildEngineHouse(world) {
    const WN = W(), TK = T();
    const H = FS.house, y0 = KERB, top = y0 + H.h, dw = 4.8, dh = 4.8;
    const c = world.ctxAt((H.x0 + H.x1) / 2, (H.z0 + H.z1) / 2);
    const wallC = VH.col(0xd8d0c0), lin = VH.col(0xe8e4dc);
    const wall = (x0, z0, x1, z1, ya, L) => {
      c.b.box(x0, ya, z0, x1, top, z1, wallC);
      if (L) c.interior.box(L[0], ya, L[1], L[2], top - 0.3, L[3], lin);
      const lx0 = L ? Math.min(x0, L[0]) : x0, lz0 = L ? Math.min(z0, L[1]) : z0, lx1 = L ? Math.max(x1, L[2]) : x1, lz1 = L ? Math.max(z1, L[3]) : z1;
      world.physics.addBox(lx0, ya <= y0 + 0.01 ? 0 : ya, lz0, lx1, top, lz1, 'building', F().ALL);
    };
    // The back and side walls (lined), the front between and over the doors.
    wall(H.x0, H.z1 - 0.3, H.x1, H.z1, y0, [H.x0 + 0.3, H.z1 - 0.34, H.x1 - 0.3, H.z1 - 0.3]);
    wall(H.x0, H.z0, H.x0 + 0.3, H.z1 - 0.3, y0, [H.x0 + 0.3, H.z0 + 0.3, H.x0 + 0.34, H.z1 - 0.34]);
    wall(H.x1 - 0.3, H.z0, H.x1, H.z1 - 0.3, y0, [H.x1 - 0.34, H.z0 + 0.3, H.x1 - 0.3, H.z1 - 0.34]);
    let xa = H.x0 + 0.3;
    for (const bx of FS.bays) {
      wall(xa, H.z0, bx - dw / 2, H.z0 + 0.3, y0, [xa, H.z0 + 0.3, bx - dw / 2, H.z0 + 0.34]);
      xa = bx + dw / 2;
    }
    wall(xa, H.z0, H.x1 - 0.3, H.z0 + 0.3, y0, [xa, H.z0 + 0.3, H.x1 - 0.3, H.z0 + 0.34]);
    for (const bx of FS.bays) wall(bx - dw / 2, H.z0, bx + dw / 2, H.z0 + 0.3, y0 + dh, [bx - dw / 2, H.z0 + 0.3, bx + dw / 2, H.z0 + 0.34]);
    // The roof, its lit underside, the parapet; inside the floor.
    c.b.box(H.x0 - 0.2, top, H.z0 - 0.2, H.x1 + 0.2, top + 0.35, H.z1 + 0.2, VH.col(0x5a5e64), { bottom: true });
    world.physics.addBox(H.x0 - 0.2, top, H.z0 - 0.2, H.x1 + 0.2, top + 0.35, H.z1 + 0.2, 'building', F().ALL);
    c.interior.box(H.x0 + 0.3, top - 0.32, H.z0 + 0.3, H.x1 - 0.3, top - 0.3, H.z1 - 0.3, VH.col(0xeeeeea), { bottom: true });
    c.interior.topRect(H.x0 + 0.34, H.z0 + 0.34, H.x1 - 0.34, H.z1 - 0.34, y0 + 0.05, VH.col(0x8a8a86));
    // The red doors: rolled up in their boxes over each opening, red frames down the sides.
    for (const bx of FS.bays) {
      c.prop.box(bx - dw / 2 - 0.15, y0 + dh, H.z0 - 0.5, bx + dw / 2 + 0.15, y0 + dh + 0.75, H.z0, VH.col(FRED));
      c.prop.box(bx - dw / 2, y0 + dh - 0.3, H.z0 - 0.08, bx + dw / 2, y0 + dh, H.z0 + 0.3, VH.col(0xa8181f)); // solidity: passable (the door's bottom rail, rolled up over the opening)
      for (const s of [-1, 1]) c.prop.box(bx + s * dw / 2 - 0.08, y0, H.z0 - 0.1, bx + s * dw / 2 + 0.08, y0 + dh, H.z0 + 0.32, VH.col(FRED)); // solidity: passable (the door frame against the wall's end)
      for (let y = y0 + dh + 0.08; y < y0 + dh + 0.7; y += 0.16) c.detail.box(bx - dw / 2 - 0.1, y, H.z0 - 0.52, bx + dw / 2 + 0.1, y + 0.03, H.z0 - 0.5, VH.col(0xa8181f));
    }
    VH.Landmarks.sign(world, { x: (H.x0 + H.x1) / 2, y: top - 0.9, z: H.z0 - 0.06, yaw: PI, w: 20, h: 1.1, lines: ['LANTERN HEIGHTS FIRE STATION'], style: 'brand', colors: { bg: ['#c8202a', '#8a1418'], fg: '#ffffff' } });
    for (const [i, bx] of FS.bays.entries()) VH.Landmarks.sign(world, { x: bx, y: y0 + dh + 1.05, z: H.z0 - 0.52, yaw: PI, w: 1.0, h: 0.5, lines: [String(i + 1)], style: 'info' });
    // Lights inside.
    for (const bx of FS.bays) for (const z of [H.z0 + 4, H.z0 + 10, H.z1 - 3]) c.screen.box(bx - 1.2, top - 0.6, z - 0.12, bx + 1.2, top - 0.55, z + 0.12, VH.col(0xfff6e0, 1.4));
    // Bay 1: the crash tender (a real one: GatewayLife-style fixed spot, see FireLife). Bay 2: the pump.
    FS.tender = { x: FS.bays[0], z: (H.z0 + H.z1) / 2 + 0.6, yaw: PI };
    fireEngine(world, FS.bays[1], (H.z0 + H.z1) / 2 + 0.6, PI);
    // Bay 3: out on a call, a hose laid along the floor, cones.
    const bx3 = FS.bays[2];
    for (let k = 0; k < 6; k++) c.interior.box(bx3 - 0.08 + Math.sin(k) * 0.6, y0 + 0.06, H.z0 + 2 + k * 2, bx3 + 0.08 + Math.sin(k) * 0.6, y0 + 0.12, H.z0 + 4 + k * 2, VH.col(0xd8dcdf)); // solidity: passable (a hose on the floor)
    // Along the back wall: lockers with jackets and helmets, hose reels, the kit bench, the pole.
    for (let k = 0; k < 10; k++) {
      const x = H.x0 + 1.0 + k * 0.85;
      WN.solid(world, c.interior, x, y0, H.z1 - 0.95, x + 0.8, y0 + 2.0, H.z1 - 0.34, 0x5b6168, null, 'furniture', F().SOLID | F().SHOTS);
      c.interior.box(x + 0.15, y0 + 1.0, H.z1 - 0.97, x + 0.65, y0 + 1.7, H.z1 - 0.95, VH.col(0x2a2d31));
      C().blob(c.interior, x + 0.4, y0 + 2.15, H.z1 - 0.65, 0.18, 0.13, 0.2, k % 3 ? 0xf2c61f : 0xf2f2ee);
    }
    for (const x of [H.x1 - 4, H.x1 - 7]) {
      C().wheel(c.interior, x, y0 + 1.6, H.z1 - 1.0, 0.55, 0.3, 0, FRED);
      c.interior.box(x - 0.08, y0, H.z1 - 1.1, x + 0.08, y0 + 1.6, H.z1 - 0.9, VH.col(0x8e959c));
      world.physics.addBox(x - 0.17, y0 + 1.0, H.z1 - 1.56, x + 0.17, y0 + 2.16, H.z1 - 0.44, 'furniture', F().SOLID | F().SHOTS); // the reel
      world.physics.addBox(x - 0.09, 0, H.z1 - 1.11, x + 0.09, y0 + 1.6, H.z1 - 0.89, 'pole', F().SOLID | F().SHOTS); // its stand
    }
    const px = H.x1 - 1.4, pz = H.z0 + 3;
    S().drum(world, c.interior, px, y0, pz, 0.05, H.h - 0.3, 8, 0xd8a028, 'pole', F().SOLID | F().SHOTS);
    S().drum(world, c.interior, px, y0, pz, 0.6, 0.08, 12, 0x2a2d31, 'rubber', 0);
    c.interior.box(px - 0.7, top - 0.34, pz - 0.7, px + 0.7, top - 0.32, pz + 0.7, VH.col(0x1b1d22), { bottom: true }); // the hole the pole comes down through
    world.interactables.push({ id: 'fire_board', kind: 'fireInfo', x: (H.x0 + H.x1) / 2, y: y0 + 1, z: H.z1 - 1.8, radius: 1.8, label: 'Read the fire safety board', what: 'board' });
    c.screen.box((H.x0 + H.x1) / 2 - 1.4, y0 + 1.2, H.z1 - 0.36, (H.x0 + H.x1) / 2 + 1.4, y0 + 2.4, H.z1 - 0.35, VH.col(0xf2f2ee, 0.6));
  }

  /** A fire engine (static, solid): a red body with lockers, a cab, a ladder on the roof, a light bar. */
  function fireEngine(world, x, z, yaw) {
    const ctx = world.ctxAt(x, z);
    const fr = C().frame(x, z, yaw);
    const red = VH.col(FRED), dark = VH.col(0x2a2d31);
    const ob = (f, r, hf, hr, y0, y1, c) => {
      const [px, pz] = fr(f, r);
      ctx.prop.orientedBox(px, pz, hr, hf, yaw, KERB + y0, KERB + y1, c);
    };
    ob(-0.8, 0, 3.0, 1.22, 0.5, 2.9, red); // the body
    ob(3.0, 0, 1.0, 1.22, 0.5, 2.7, red); // the cab
    ob(4.02, 0, 0.03, 1.08, 1.5, 2.5, VH.col(0x1d2832)); // the windscreen
    for (const s of [-1, 1]) {
      ob(3.1, s * 1.225, 0.7, 0.01, 1.5, 2.4, VH.col(0x1d2832));
      for (let k = 0; k < 4; k++) ob(-3.2 + k * 1.5, s * 1.225, 0.62, 0.01, 0.9, 2.6, VH.col(0xd8dcdf)); // the locker shutters
      ob(-0.8, s * 1.226, 3.0, 0.01, 0.62, 0.78, VH.col(0xf2c61f)); // the stripe
    }
    ob(4.05, 0, 0.05, 1.2, 0.4, 0.8, dark); // the bumper
    ob(3.0, 0, 0.5, 0.9, 2.7, 2.85, VH.col(0x1f6ab8)); // the light bar
    ctx.screen.orientedBox(fr(3.0, 0)[0], fr(3.0, 0)[1], 0.88, 0.48, yaw, KERB + 2.72, KERB + 2.84, VH.col(0x4a8aff, 1.2));
    for (const s of [-0.55, 0.55]) ob(-0.8, s, 3.3, 0.06, 3.0, 3.1, VH.col(0xc8ccd0)); // the ladder's rails
    for (let k = 0; k < 12; k++) ob(-3.9 + k * 0.55, 0, 0.03, 0.55, 3.0, 3.08, VH.col(0xc8ccd0));
    for (const f of [2.8, -1.4, -2.7]) for (const s of [-1, 1]) {
      const [px, pz] = fr(f, s * 1.05);
      C().wheel(ctx.prop, px, KERB + 0.5, pz, 0.5, 0.36, yaw, 0x17181a);
    }
    world.physics.addOrientedBox(fr(0.2, 0)[0], fr(0.2, 0)[1], 1.25, 3.95, yaw, 0, KERB + 2.9, 'metal', F().ALL);
  }

  /** The station block: offices, the mess and the watch room upstairs; windows that light up, the front door. */
  function buildStationBlock(world) {
    const WN = W();
    const B = FS.block;
    const ctx = WN.building(world, B.x0, B.z0, B.x1, B.z1, B.h, { wall: 0xd8d0c0, roof: 0x5a5e64, style: 1, ww: 0.6, wh: 0.52, bay: 3.0, floorH: 3.7, sides: { w: 'blank' } });
    ctx.prop.box(B.x0 + 8, KERB, B.z0 - 0.06, B.x0 + 10, KERB + 2.3, B.z0, VH.col(FRED)); // solidity: passable (the front door, on the wall)
    ctx.prop.box(B.x0 + 7, KERB + 2.6, B.z0 - 1.4, B.x0 + 11, KERB + 2.75, B.z0, VH.col(FRED), { bottom: true });
    VH.Landmarks.sign(world, { x: B.x0 + 9, y: KERB + 3.1, z: B.z0 - 0.08, yaw: PI, w: 3.4, h: 0.45, lines: ['STATION OFFICE'], style: 'info' });
    world.physics.addBox(B.x0 + 7, KERB + 2.6, B.z0 - 1.4, B.x0 + 11, KERB + 2.75, B.z0, 'building', F().ALL);
    // The hose-drying tower on the block's roof corner and the siren.
    ctx.prop.box(B.x1 - 4, KERB + B.h, B.z1 - 4, B.x1 - 1, KERB + B.h + 4, B.z1 - 1, VH.col(0xd8d0c0));
    ctx.prop.box(B.x1 - 2.8, KERB + B.h + 4, B.z1 - 2.8, B.x1 - 2.2, KERB + B.h + 4.6, B.z1 - 2.2, VH.col(0x8e959c));
  }

  /** The drill tower: a concrete tower five storeys high with window openings, a zig-zag stair beside it, a balcony on its roof. */
  function buildDrillTower(world) {
    const WN = W();
    const Tw = FS.tower;
    const ctx = world.ctxAt(Tw.x0, Tw.sz0);
    const yTop = KERB + 13.2;
    const sf = WN.stairFrame(world, ctx, Tw.x0 + 7.2, Tw.sz0, yTop, 0x8f969c);
    // The tower stands along the stair frame's open (north) side; its roof is the balcony, the top landing joins it.
    const tx0 = sf.fx0, tx1 = sf.fx1, tz0 = sf.fz0 - 6, tz1 = sf.fz0;
    WN.building(world, tx0, tz0, tx1, tz1, yTop - KERB, { wall: 0xc8c0b0, roof: 0x8a8680, style: 1, ww: 0.55, wh: 0.55, bay: 2.0, floorH: 2.64, parapet: false, gravel: false });
    ctx.prop.box(tx0 - 0.02, yTop - 1.0, tz0 - 0.02, tx1 + 0.02, yTop - 0.5, tz1 + 0.02, VH.col(FRED));
    // The balcony: railings round the roof, open where the top landing joins it.
    VH.Landmarks.railing(world, ctx, tx0, tz0, tx1, tz0, yTop, { color: FRED });
    VH.Landmarks.railing(world, ctx, tx0, tz0, tx0, tz1, yTop, { color: FRED });
    VH.Landmarks.railing(world, ctx, tx1, tz0, tx1, tz1, yTop, { color: FRED });
    if (sf.top.x0 - tx0 > 0.4) VH.Landmarks.railing(world, ctx, tx0, tz1, sf.top.x0 - 0.1, tz1, yTop, { color: FRED });
    if (tx1 - sf.top.x1 > 0.4) VH.Landmarks.railing(world, ctx, sf.top.x1 + 0.1, tz1, tx1, tz1, yTop, { color: FRED });
    VH.Landmarks.sign(world, { x: (tx0 + tx1) / 2, y: yTop - 2.2, z: tz0 - 0.06, yaw: PI, w: 4.4, h: 0.8, lines: ['DRILL TOWER'], style: 'brand', colors: { bg: ['#c8202a', '#8a1418'], fg: '#ffffff' } });
    FS.towerTop = { x: (tx0 + tx1) / 2, z: (tz0 + tz1) / 2, y: yTop };
    FS.stairFoot = sf.foot;
    FS.towerRect = { x0: tx0, x1: Math.max(tx1, sf.fx1), z0: tz0, z1: sf.fz1 };
  }

  /** The drill yard: a wrecked car for cutting practice, ladders on a rack, a hose rack, a hydrant, pallets; the staff car park. */
  function buildFireYard(world) {
    const WN = W(), TK = T(), K = C();
    const Y = FS.yard;
    // The wrecked car on blocks.
    const set = TK.shells('lantern_fire_station');
    FS.shellSet = set;
    set.add(-152, -465, 0.3, { seed: 7, shape: 'saloon', hex: 0x6a6e64, tilt: 0.04 });
    TK.damage(world, -152, -465, 0.3, KERB, 'saloon', 1, 0.04);
    TK.damage(world, -152, -465, 0.3, KERB, 'saloon', -1, 0.04);
    // Ladders on their rack (a frame along the block's back wall).
    const lc = world.ctxAt(-140, Y.z0 + 1);
    for (const x of [-148, -132]) WN.solid(world, lc.prop, x - 0.08, KERB, Y.z0 + 0.6, x + 0.08, KERB + 2.6, Y.z0 + 1.4, 0x5b6168, null, 'pole', F().SOLID | F().SHOTS);
    for (const y of [KERB + 0.9, KERB + 1.6, KERB + 2.3]) {
      lc.prop.box(-148, y, Y.z0 + 0.7, -132, y + 0.08, Y.z0 + 1.3, VH.col(0xd8a028));
      for (let x = -147.5; x < -132.4; x += 0.4) lc.detail.box(x - 0.02, y + 0.08, Y.z0 + 0.75, x + 0.02, y + 0.12, Y.z0 + 1.25, VH.col(0xc89018));
    }
    world.physics.addBox(-148, KERB + 0.9, Y.z0 + 0.6, -132, KERB + 2.4, Y.z0 + 1.4, 'metal', F().SOLID | F().SHOTS);
    // The hose drying rack: a gantry with hoses hanging.
    const hx = -160, hz = -446;
    const hc = world.ctxAt(hx, hz);
    for (const s of [-3, 3]) S().obox(world, hc.prop, hx + s, hz, 0.1, 0.1, 0, KERB, KERB + 4.2, 0x8e959c, 'pole', F().SOLID | F().SHOTS);
    hc.prop.box(hx - 3.1, KERB + 4.1, hz - 0.08, hx + 3.1, KERB + 4.25, hz + 0.08, VH.col(0x8e959c));
    for (let k = 0; k < 8; k++) hc.detail.box(hx - 2.6 + k * 0.7 - 0.05, KERB + 1.4, hz - 0.03, hx - 2.6 + k * 0.7 + 0.05, KERB + 4.1, hz + 0.03, VH.col(k % 2 ? 0xd8dcdf : 0xf2c61f));
    world.physics.addBox(hx - 2.7, KERB + 1.4, hz - 0.08, hx + 2.7, KERB + 4.1, hz + 0.08, 'fence', F().SOLID);
    // A hydrant, a pallet stack, a water tank.
    world.addProp('hydrant', -168, KERB, -456, 0, 1);
    S().drum(world, world.ctxAt(-136, -452).prop, -136, KERB, -452, 1.6, 3.2, 14, 0x3a6ea8, 'metal', F().ALL);
    WN.solid(world, world.ctxAt(-140, -470).wood, -142, KERB, -472, -138, KERB + 1.2, -469.6, 0x9a7a50, null, 'crate', F().ALL);
    VH.Landmarks.sign(world, { x: -158, y: KERB + 1.8, z: Y.z0 + 0.3, yaw: 0, w: 3.2, h: 0.6, lines: ['DRILL YARD · Training in progress'], style: 'info' });
    // The staff car park on the east side, off Lamplighter Street.
    const Sf = FS.staff;
    WN.pave(world, Sf.x0, FS.z0 + FS.edge, Sf.x1, Sf.z1, 0xa8a8a8, 'asphaltTop', KERB + 0.016);
    FS.staffBays = []; // (FS.bays stays the engine doors' x list: the places use it)
    for (const [xr, yaw] of [[Sf.x0, -PI / 2], [Sf.x1 - 5, PI / 2]]) {
      for (let z = Sf.z0 + 1.3; z < Sf.z1 - 1.2; z += 2.6) {
        TK.paint(world, xr + 2.5, z - 1.3, 2.5, 0.06, 0, 0xf2f2ee, KERB + 0.02);
        FS.staffBays.push({ x: xr + 2.5, z, yaw });
      }
    }
  }

  /** The garden by Northgate Street: the old engine on show under a glass roof, the station bell, a flagpole, benches. */
  function buildFireGarden(world) {
    const WN = W(), K = C();
    const G = FS.garden;
    // The old engine (1950s, open cab) under a glass canopy on four posts.
    const ox = -160, oz = -416;
    const c = world.ctxAt(ox, oz);
    WN.pave(world, ox - 6, oz - 4, ox + 6, oz + 4, 0xd8ccb0, 'plazaTop', KERB + 0.02);
    for (const sx of [-5.5, 5.5]) for (const sz of [-3.5, 3.5]) S().obox(world, c.prop, ox + sx, oz + sz, 0.1, 0.1, 0, KERB, KERB + 3.6, 0xd8dcdf, 'pole', F().SOLID | F().SHOTS);
    c.screen.box(ox - 5.8, KERB + 3.6, oz - 3.8, ox + 5.8, KERB + 3.7, oz + 3.8, VH.col(0xcfe6f0, 0.3));
    const fr = C().frame(ox, oz, PI / 2);
    const ob = (f, r, hf, hr, y0, y1, hex) => {
      const [px, pz] = fr(f, r);
      c.prop.orientedBox(px, pz, hr, hf, PI / 2, KERB + y0, KERB + y1, VH.col(hex));
    };
    ob(-0.6, 0, 2.0, 1.0, 0.6, 1.7, FRED);
    ob(1.9, 0, 0.7, 0.9, 0.6, 1.5, FRED);
    ob(2.7, 0, 0.1, 0.8, 0.6, 1.4, 0xd8a028); // the brass radiator
    ob(1.1, 0, 0.08, 0.95, 1.5, 2.2, 0xd8dcdf); // the screen
    ob(-0.6, 0, 2.2, 0.35, 1.9, 2.0, 0xa8784a); // the wooden ladder
    C().wheel(c.prop, fr(-1.3, 0)[0], KERB + 0.55, fr(-1.3, 0)[1], 0.55, 0.12, PI / 2, 0x17181a);
    for (const f of [1.8, -1.6]) for (const s of [-1, 1]) C().wheel(c.prop, fr(f, s * 0.95)[0], KERB + 0.5, fr(f, s * 0.95)[1], 0.5, 0.18, PI / 2, 0x17181a);
    world.physics.addOrientedBox(ox + 0.2, oz, 1.05, 3.0, PI / 2, 0, KERB + 2.2, 'metal', F().ALL);
    W().sign(world, { x: ox, y: KERB + 1.0, z: oz + 4.5, yaw: 0, w: 2.4, h: 0.6, lines: ['ENGINE No. 1 · 1952', 'Served Lantern Heights 31 years'], style: 'plaque', posts: true, oneSided: true });
    // The station bell on its frame (ring it).
    const bx = -135, bz = -416;
    const bc = world.ctxAt(bx, bz);
    for (const s of [-0.8, 0.8]) S().obox(world, bc.wood, bx + s, bz, 0.1, 0.1, 0, KERB, KERB + 2.4, 0x6b4e33, 'pole', F().SOLID | F().SHOTS);
    bc.wood.box(bx - 0.9, KERB + 2.3, bz - 0.1, bx + 0.9, KERB + 2.45, bz + 0.1, VH.col(0x6b4e33));
    bc.prop.cylinder(bx, KERB + 1.5, bz, 0.42, 0.22, 0.8, 12, VH.col(0xd8a028), true);
    world.physics.addBox(bx - 0.45, KERB + 1.5, bz - 0.45, bx + 0.45, KERB + 2.3, bz + 0.45, 'metal', F().SOLID | F().SHOTS);
    world.interactables.push({ id: 'fire_bell', kind: 'fireInfo', x: bx, y: KERB + 1, z: bz + 1.4, radius: 1.6, label: 'Ring the station bell', what: 'bell' });
    // The flagpole, benches, flower beds.
    S().drum(world, bc.prop, -147, KERB, -404, 0.08, 9, 8, 0xe8e8e4, 'pole', F().SOLID | F().SHOTS);
    bc.prop.box(-147, KERB + 7.6, -404.02, -145.2, KERB + 8.8, -403.98, VH.col(FRED));
    for (const x of [-170, -150, -125]) benchAt(world, x, G.z1 - 4, PI, x === -150);
    for (const [x0, x1] of [[-180, -168], [-128, -112]]) {
      const fc = world.ctxAt((x0 + x1) / 2, G.z0 + 3);
      WN.solid(world, fc.wood, x0, KERB, G.z0 + 2, x1, KERB + 0.45, G.z0 + 4, 0x8a6a48, null, 'plank', F().SOLID | F().SHOTS);
      for (let x = x0 + 0.6; x < x1 - 0.3; x += 0.8) C().blob(fc.detail, x, KERB + 0.6, G.z0 + 3, 0.28, 0.22, 0.4, [0xc8302a, 0xe8b21c, 0xd85a9a, 0xf2f2ee][Math.round(x) & 3]);
    }
    for (const x of [-178, -108]) world.addProp('treeB', x, KERB, G.z0 + 14, x, 1.0);
  }

  // ------------------------------------------------------------- moving parts
  /** Lantern Heights' counters, the fire station's tender, the parked cars. */
  class LanternLife {
    constructor(game) {
      this.game = game;
      this.t = 0;
      const world = game.world;
      if (!world || !world.lanternBuilt) return;
      const WN = W();
      // The crash tender waits in bay 1 (taken, a fresh one rolls in when nobody is looking).
      if (game.vehicles && game.vehicles.addFixedSpot && FS.tender && VH.Vehicle.typeSpec('firetruck')) {
        game.vehicles.addFixedSpot({ type: 'firetruck', x: FS.tender.x, z: FS.tender.z, yaw: FS.tender.yaw, y: KERB, r: 4 });
      }
      const list = [];
      for (const sh of world.townShells || []) if (/^lantern|kingfisher/.test(sh.name)) for (const it of sh.list) if (it.spot) list.push(it.spot);
      WN.addParkedSpots(game, list);
      this._clearGates();
      if (game.interaction && game.interaction.on) {
        game.interaction.on('schoolInfo', (item) => this._school(item));
        game.interaction.on('parkInfo', () => {
          VH.events.emit('notify', { title: 'Bandstand programme', text: 'Sundays at three: the Lantern Heights Silver Band. Saturdays: the school choir, weather permitting. Deck chairs are free.', icon: '🎺' });
          return 2;
        });
        game.interaction.on('parkBuy', (item, player) => this._buy(item, player));
        game.interaction.on('fireInfo', (item) => this._fire(item));
      }
    }

    _clearGates() {
      W().clearSpots(this.game, [
        [SC.carGate[0] - 4, SC.z0 - 12, SC.carGate[1] + 4, SC.z0 + 2],
        [FS.house.x0 - 2, FS.z0 - 14, FS.house.x1 + 2, FS.z0 + 2],
        [FS.staff.x0 - 2, FS.z0 - 12, FS.staff.x1 + 2, FS.z0 + 2],
      ]);
    }

    _school(item) {
      const L = {
        office: ['The school office', ['"Signing in? Lanyard on, please. Assembly is in the hall at nine."', '"If you are here for Year 6 sports day, the field is round the back."', '"The headteacher is teaching Year 3 recorder. Brave woman."']],
        lost: ['Lost property', ['A single wellie, three water bottles and a jumper with no name in it. As usual.', 'A lunchbox that should probably not be opened. You close it again quickly.', 'Seven PE bags and a recorder. Somebody will be pleased.']],
        hop: ['Hopscotch', ['You hop all the way to ten and back without wobbling. Nobody saw. Probably.', 'You land on a line on square four. That would not count at break time.', 'Ten and back, twice. A dinner lady gives you a thumbs up.']],
      }[item.what];
      if (!L) return 1;
      this._k = (this._k || 0) + 1;
      VH.events.emit('notify', { title: L[0], text: L[1][this._k % L[1].length], icon: item.what === 'hop' ? '🦶' : '🏫' });
      if (item.what === 'hop' && this.game.hud && this.game.hud.popText) this.game.hud.popText('Hopscotch!', 'good');
      return 2;
    }

    _fire(item) {
      if (item.what === 'bell') {
        if (this.game.audio && this.game.audio.checkpoint) this.game.audio.checkpoint();
        VH.events.emit('notify', { title: 'Ding ding!', text: 'The old station bell rings out across Lamplighter Street. A firefighter at the window gives you a wave.', icon: '🔔' });
        return 3;
      }
      const TIPS = ['Test your smoke alarm every week: press the button until it beeps.', 'Make a plan: know two ways out of every room at home.', 'Never hide in a fire: get out, stay out, and call 999.', 'Keep matches and lighters out of reach of little ones.'];
      this._tip = ((this._tip || 0) + 1) % TIPS.length;
      VH.events.emit('notify', { title: 'Fire safety board', text: TIPS[this._tip], icon: '🚒' });
      return 2;
    }

    _buy(item, player) {
      if (player.money < item.price) {
        VH.events.emit('notify', { title: 'Not enough cash', text: VH.util.formatMoney(item.price) + ' at the Kingfisher Kiosk.', icon: '✕', tone: 'bad' });
        return 1;
      }
      player.money -= item.price;
      const before = player.health;
      if (item.heal) player.heal(item.heal);
      VH.events.emit('money:changed', { delta: -item.price, reason: 'the Kingfisher Kiosk' });
      const gained = Math.round(player.health - before);
      VH.events.emit('notify', { title: 'A 99 with a flake', text: 'Strawberry sauce, obviously. ' + (gained > 0 ? '+' + gained + ' health' : 'You were already feeling fine.'), icon: '🍦' });
      return 1.5;
    }

    update(dt) {
      this.t += dt;
      const g = this.game;
      if (!g.world || !g.world.lanternBuilt) return;
      // Gateway's System updates every set of shells (TownKit); without it, do it here.
      if (!g.world.gatewayBuilt) {
        this._shellT = (this._shellT || 0) - dt;
        if (this._shellT <= 0) {
          this._shellT = 0.5;
          T().updateShells(g.world, g.renderer.camera.position);
        }
      }
    }

    reset() {
      if (this.game.world && this.game.world.lanternBuilt) this._clearGates();
    }
    stop() {}
  }

  /** The parked cars of the school's and the station's car parks. */
  function buildShells(world) {
    const WN = W(), TK = T();
    const set = TK.shells('lantern_school');
    let seed = 300;
    for (const b of SC.bays) {
      seed++;
      if ((seed * 11) % 10 < 3) continue;
      set.add(b.x, b.z, b.yaw, { seed, spot: (seed * 7) % 4 === 0 ? WN.parkedSpot(b.x, b.z, b.yaw, seed) : null });
    }
    set.build(world);
    const fs = FS.shellSet;
    for (const b of FS.staffBays) {
      seed++;
      if ((seed * 13) % 10 < 4) continue;
      fs.add(b.x, b.z, b.yaw, { seed, spot: (seed * 7) % 4 === 0 ? WN.parkedSpot(b.x, b.z, b.yaw, seed) : null });
    }
    fs.build(world);
  }

  // For play-tests: the plan.
  VH.LanternPlan = { SC, KP, FS };

  // -------------------------------------------------------------- register
  VH.Districts.register({
    id: D,
    name: 'Lantern Heights',
    plots: ['lantern_school', 'kingfisher_park', 'lantern_fire_station'],
    build(world, layout) {
      const t0 = performance.now();
      if (!layout.plots || !layout.plots.lantern_school || !VH.WNKit || !VH.CountryKit || !VH.SouthKit || !VH.TownKit) return;
      world.interactables = world.interactables || [];
      buildSchool(world);
      buildPark(world);
      buildFire(world);
      buildShells(world);
      world.lanternBuilt = true;
      this.buildMs = Math.round(performance.now() - t0);
    },
    registerPlaces(world, places) {
      if (!world.lanternBuilt) return;
      const add = (id, p) => {
        const def = places.defs && places.defs[id];
        places.add(id, Object.assign({ district: D, desc: def && def.desc }, p));
      };
      const doorX = (SC.hallIn.x0 + SC.hallIn.x1) / 2;
      add('lantern_school', { name: 'Lantern Heights Primary School', x: (SC.mainGate[0] + SC.mainGate[1]) / 2, z: SC.z0 - 0.8, yaw: 0, kind: 'school', landmark: true });
      add('kingfisher_park', { name: 'Kingfisher Park', x: KP.x0 - 0.8, z: -455.8, yaw: PI / 2, kind: 'park', landmark: true });
      add('lantern_fire_station', { name: 'Lantern Heights Fire Station', x: FS.bays[1], z: FS.z0 - 0.8, yaw: 0, kind: 'firestation', landmark: true });
      const extra = places.extra[D];
      if (extra) {
        extra.push(
          { x: doorX, z: SC.hallIn.z0 + 3, yaw: 0, kinds: ['school', 'interior', 'office'], name: 'The entrance hall, Lantern Heights Primary' },
          { x: SC.yard.x0 + 15, z: SC.yard.z0 + 18, yaw: 0, kinds: ['school', 'yard', 'park'], name: 'The playground, Lantern Heights Primary' },
          { x: SC.frame.x, z: SC.frame.z, y: SC.frame.y, yaw: PI / 2, kinds: ['playground', 'park', 'overlook'], name: 'On the climbing frame, Lantern Heights Primary' },
          { x: (SC.field.x0 + SC.field.x1) / 2, z: (SC.field.z0 + SC.field.z1) / 2, yaw: PI / 2, kinds: ['field', 'park', 'school'], name: 'The school field, Lantern Heights Primary' },
          { x: KP.band.x, z: KP.band.z, y: KERB + 0.9, yaw: 0, kinds: ['park', 'stage', 'overlook'], name: 'The bandstand, Kingfisher Park' },
          { x: KP.pond.cx + 6, z: KP.pond.cz - KP.pond.rz - 4.8, yaw: 0, kinds: ['park', 'lake', 'bench'], name: 'The kingfisher statue, Kingfisher Park' },
          { x: KP.kiosk.x0 - 3, z: (KP.kiosk.z0 + KP.kiosk.z1) / 2, yaw: PI / 2, kinds: ['cafe', 'park', 'storefront'], name: 'The Kingfisher Kiosk' },
          { x: KP.play.x0 + 20, z: KP.play.z0 + 20, yaw: 0, kinds: ['playground', 'park'], name: 'The playground, Kingfisher Park' },
          { x: -600, z: -470, yaw: PI / 2, kinds: ['park', 'field', 'stunt'], name: 'The rodeo lawn, Kingfisher Park' },
          { x: FS.bays[2], z: (FS.house.z0 + FS.house.z1) / 2, yaw: PI, kinds: ['garage', 'interior', 'firestation'], name: 'The engine house, Lantern Heights Fire Station' },
          { x: FS.towerTop.x, z: FS.towerTop.z, y: FS.towerTop.y, yaw: PI, kinds: ['rooftop', 'overlook'], name: 'The top of the drill tower, Lantern Heights Fire Station' },
          { x: -150, z: -462, yaw: 0, kinds: ['yard', 'firestation'], name: 'The drill yard, Lantern Heights Fire Station' },
          { x: -150, z: -410, yaw: 0, kinds: ['park', 'garden'], name: 'The station garden, Lantern Heights Fire Station' },
        );
      }
    },
    System: LanternLife,
  });

  // -------------------------------------------------------------- the map
  VH.MapPainters = VH.MapPainters || [];
  VH.MapPainters.push((g, layout, o) => {
    if (!layout.plots || !layout.plots.lantern_school || !VH.Districts.owner('lantern_school')) return;
    const R = o.R, WN = W();
    // The school: lawn, the playground, the field, the buildings.
    g.fillStyle = '#9cbc78';
    R(SC.x0 + 1.6, SC.z0 + 1.6, SC.x1 - 1.6, SC.z1 - 1.6);
    g.fillStyle = '#a8a8a8';
    R(SC.yard.x0, SC.yard.z0, SC.yard.x1, SC.yard.z1);
    R(SC.staff.x0, SC.staff.z0, SC.staff.x1, SC.staff.z1);
    g.fillStyle = '#4a8a4a';
    R(SC.play.x0, SC.play.z0, SC.play.x1, SC.play.z1);
    WN.mapBox(g, R, SC.main.x0, SC.main.z0, SC.main.x1, SC.main.z1, '#b86a48');
    WN.mapBox(g, R, SC.wing.x0, SC.wing.z0, SC.wing.x1, SC.wing.z1, '#b86a48');
    WN.mapBox(g, R, SC.gym.x0, SC.gym.z0, SC.gym.x1, SC.gym.z1, '#3f6a4a');
    // The park: grass, the paths, the pond, the playground, the bandstand.
    g.fillStyle = '#8fb86a';
    R(KP.x0 + 1.6, KP.z0 + 1.6, KP.x1 - 1.6, KP.z1 - 1.6);
    g.fillStyle = '#d8ccb0';
    R(KP.x0 + 1.6, -490, KP.x1 - 1.6, -487.6);
    R(KP.x0 + 1.6, -457, KP.pond.cx - KP.pond.rx - 6, -454.6);
    R(KP.kiosk.x0 - 8, -478, KP.x1 - 1.6, -475.6);
    C().mapEllipse(g, KP.pond.cx, KP.pond.cz, KP.pond.rx + 5, KP.pond.rz + 5, '#d8ccb0');
    C().mapEllipse(g, KP.pond.cx, KP.pond.cz, KP.pond.rx, KP.pond.rz, '#5a9ac8');
    g.fillStyle = '#3f7a8a';
    R(KP.play.x0, KP.play.z0, KP.play.x1, KP.play.z1);
    g.fillStyle = '#3a6a5a';
    R(KP.cage.x0, KP.cage.z0, KP.cage.x1, KP.cage.z1);
    C().mapEllipse(g, KP.band.x, KP.band.z, KP.band.r, KP.band.r, '#f2f2ee');
    WN.mapBox(g, R, KP.kiosk.x0, KP.kiosk.z0, KP.kiosk.x1, KP.kiosk.z1, '#2a7a9a');
    // The fire station.
    g.fillStyle = '#b4b0a8';
    R(FS.x0 + 1.6, FS.z0 + 1.6, FS.x1 - 1.6, FS.z1 - 1.6);
    g.fillStyle = '#9cbc78';
    R(FS.garden.x0, FS.garden.z0, FS.garden.x1, FS.garden.z1);
    WN.mapBox(g, R, FS.house.x0, FS.house.z0, FS.house.x1, FS.house.z1, '#c8202a');
    WN.mapBox(g, R, FS.block.x0, FS.block.z0, FS.block.x1, FS.block.z1, '#d8d0c0');
    if (FS.towerRect) WN.mapBox(g, R, FS.towerRect.x0, FS.towerRect.z0, FS.towerRect.x1, FS.towerRect.z1, '#c8c0b0');
  });
})();
