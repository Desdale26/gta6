/*
 * districts/gateway.js — Gateway Park's landmarks (VICEHAVEN 4.0, FILL-TOWN):
 * the trade estate west of the airport.
 *
 *   redline_mx         Redline MX on Freight Road: a 1.1 km motocross track
 *                      in dirt (start gate, the Table, the Double, whoops, the
 *                      Step-up, rollers and the Sky Hook, bermed turns, marker
 *                      stakes), a timed lap from the start/finish line (best
 *                      lap saved, $300 for the first clean lap, $100 for a
 *                      new best), the timing tower (stairs to its roof), the
 *                      grandstand, the pits (team vans, awnings, Kobo Gravel
 *                      Rats to ride), the Redline Grill, the bike wash, the
 *                      clubhouse, floodlights and the car park
 *   longstay_parking   Gateway Long Stay on College Road: the airport's long
 *                      stay car park: barriers that lift for cars, the ticket
 *                      booth (walk in, talk to the attendant), pay machines,
 *                      thirteen rows of bays (parked cars; some you can take),
 *                      a three-level multi-storey with drivable ramps and
 *                      stairs to the roof, the terminal shuttle stop (a bus,
 *                      a shelter, a timetable that tells you the next one),
 *                      the EV row and the help point, lamps and road signs
 *   gateway_cargo      Gateway Cargo Terminal on College Road: the gatehouse
 *                      (talk to the guard) and barriers, the warehouse with
 *                      seven loading docks and lorries backed up to them, Bay
 *                      8 open to walk into (racking, pallets, a forklift,
 *                      goods-in), twelve blocks of shipping containers (the
 *                      low row climbable from pallets) and a reach stacker,
 *                      the office (the arrivals board), the lorry park, the
 *                      weighbridge, the Tailgate Café (a fry-up), the fuel
 *                      island, the trailer drop, floodlights and a fence
 *   gateway_pound      Gateway Vehicle Pound on Cinder Road: the release
 *                      office (walk in: bid for the auction car, which waits
 *                      in the release bay; talk to the pound officer), a
 *                      high fence and barrier gates, nine rows of impounded
 *                      cars (clamped, dented; a few you can take back), the
 *                      auction hall (cars on show, the rostrum, the lot
 *                      board), the recovery workshop and tow trucks, boats,
 *                      caravans and crushed cars in storage, floodlights
 *
 * Static parts are merged into the chunk builders (VH.WNKit, VH.CountryKit,
 * VH.TownKit); the parked cars are TownKit shells, the signs their own.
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
  const D = 'gateway';

  // ------------------------------------------------------------------ Redline MX
  // The plot (-1582..-1306, -863..-667): Freight Road north, Cinder Road
  // south, Westfield Road west, Mill Lane east. The track fills the west,
  // the paddock (grandstand, timing tower, pits, car park) the east.
  const MX = {
    x0: -1582, x1: -1306, z0: -863, z1: -667, edge: 1.6,
    tw: 9, // the track's width
    fenceX: -1390.5, // the spectators' fence between the track and the paddock
    pitGap: [-834, -827], // the pit lane's way through it onto the track
    gateZ: -826, // the start gate across the main straight
    lineZ: -814, // the start/finish line
    lineX: [-1402.9, -1393.9],
    stand: { x0: -1388.6, z0: -800, z1: -744, rows: 7 },
    tower: { x0: -1390, x1: -1385, z0: -822, z1: -816, h: 6.4 },
    pitLane: { x0: -1380, x1: -1373 },
    drive: { x0: -1347, x1: -1335 }, // in from Freight Road
    park: { x0: -1372, x1: -1312, z0: -858, z1: -838 },
    pits: { x0: -1370, x1: -1312, z0: -802, z1: -742 },
    south: { x0: -1374, x1: -1310, z0: -736, z1: -671 },
    southGate: [-1324, -1314], // the paddock's back gate onto Cinder Road
    peewee: { cx0: -1356, cx1: -1342, cz: -705, r: 12, w: 5 }, // the little ones' loop
  };
  // The track's centre line: straights and arcs (arc angle a: the point is (cx + r cos a, cz + r sin a)).
  const PIECES = [
    { id: 'S1', ax: -1558.4, az: -846, bx: -1410.4, bz: -846 },
    { id: 'T1', cx: -1410.4, cz: -834, r: 12, a0: -PI / 2, a1: 0 },
    { id: 'E', ax: -1398.4, az: -834, bx: -1398.4, bz: -696 },
    { id: 'T2', cx: -1410.4, cz: -696, r: 12, a0: 0, a1: PI / 2 },
    { id: 'Sx', ax: -1410.4, az: -684, bx: -1536.4, bz: -684 },
    { id: 'T3', cx: -1536.4, cz: -698, r: 14, a0: PI / 2, a1: 1.5 * PI },
    { id: 'A', ax: -1536.4, az: -712, bx: -1436.4, bz: -712 },
    { id: 'T4', cx: -1436.4, cz: -726, r: 14, a0: PI / 2, a1: -PI / 2 },
    { id: 'B', ax: -1436.4, az: -740, bx: -1536.4, bz: -740 },
    { id: 'T5', cx: -1536.4, cz: -754, r: 14, a0: PI / 2, a1: 1.5 * PI },
    { id: 'Cx', ax: -1536.4, az: -768, bx: -1436.4, bz: -768 },
    { id: 'T6', cx: -1436.4, cz: -782, r: 14, a0: PI / 2, a1: -PI / 2 },
    { id: 'Dx', ax: -1436.4, az: -796, bx: -1558.4, bz: -796 },
    { id: 'T7', cx: -1558.4, cz: -808, r: 12, a0: PI / 2, a1: PI },
    { id: 'Wx', ax: -1570.4, az: -808, bx: -1570.4, bz: -834 },
    { id: 'T8', cx: -1558.4, cz: -834, r: 12, a0: PI, a1: 1.5 * PI },
  ];
  // The jumps: on a straight, from (x, z) along heading, profile [[u, height above the slab], ...].
  const JUMPS = [
    // A table's top sits 0.6 m under the kicker's lip, so a bike leaves the lip flying (the physics follows any smooth surface).
    { name: 'The Table', x: -1398.4, z: -772, h: 0, pts: [[0, 0], [6.5, 2.4]], pts2: [[6.5, 1.5], [16.5, 1.5], [32, 0]] },
    { name: 'The Double', x: -1442, z: -684, h: -PI / 2, pts: [[0, 0], [5.2, 2.0]], pts2: [[13.5, 0], [16.5, 2.0], [30, 0]] },
    { name: 'The Whoops', x: -1522, z: -712, h: PI / 2, whoops: 9 },
    { name: 'The Step-up', x: -1468, z: -740, h: -PI / 2, pts: [[0, 0], [4.2, 1.6]], pts2: [[9.5, 0], [13.5, 2.6], [24.5, 2.6], [36.5, 0]] },
    { name: 'The Rollers', x: -1515, z: -768, h: PI / 2, rollers: 3 },
    { name: 'The Sky Hook', x: -1462, z: -796, h: -PI / 2, pts: [[0, 0], [7.5, 3.0]], pts2: [[7.5, 2.2], [19.5, 2.2], [38, 0]] },
  ];
  // Checkpoints a lap must pass in order (the middle of each section).
  const SECTORS = [[-1398.4, -760], [-1475, -684], [-1486, -712], [-1486, -740], [-1486, -768], [-1500, -796], [-1570.4, -821], [-1484, -846]];
  const DIRT = 0x9a7450, TRACK = 0x7a5636, BANK = 0xb08a5e;

  /** Points along the centre line every ~step metres: [{ x, z, h (heading), piece }]. */
  function centreLine(step) {
    const out = [];
    for (const P of PIECES) {
      if (P.r) {
        const sweep = P.a1 - P.a0;
        const n = Math.max(2, Math.ceil((Math.abs(sweep) * P.r) / step));
        for (let i = 0; i < n; i++) {
          const a = P.a0 + (sweep * i) / n;
          const x = P.cx + P.r * Math.cos(a), z = P.cz + P.r * Math.sin(a);
          // Travel direction: d/da of the point times the sweep's sign.
          const s = Math.sign(sweep);
          const dx = -Math.sin(a) * s, dz = Math.cos(a) * s;
          out.push({ x, z, h: Math.atan2(dx, dz), P });
        }
      } else {
        const len = Math.hypot(P.bx - P.ax, P.bz - P.az);
        const n = Math.max(1, Math.ceil(len / step));
        const h = Math.atan2(P.bx - P.ax, P.bz - P.az);
        for (let i = 0; i < n; i++) out.push({ x: P.ax + ((P.bx - P.ax) * i) / n, z: P.az + ((P.bz - P.az) * i) / n, h, P });
      }
    }
    return out;
  }

  function buildMX(world) {
    const WN = W(), K = C(), TK = T();
    const P = MX, e = P.edge;
    // The ground: grass over the plot, packed dirt over the track's ground, the paddock in gravel and dirt.
    WN.pave(world, P.x0 + e, P.z0 + e, P.x1 - e, P.z1 - e, 0xe4ecc8, 'grassTop', KERB + 0.004);
    world.addLawn(P.x0 + e, P.z0 + e, P.fenceX, P.z1 - e);
    buildTrack(world);
    buildJumps(world);
    buildPerimeter(world);
    buildStartLine(world);
    buildGrandstand(world);
    buildTimingTower(world);
    buildPaddock(world);
    buildMXLights(world);
    // The sign at the Freight Road gate.
    WN.sign(world, { x: (P.drive.x0 + P.drive.x1) / 2 - 12, y: KERB + 3.6, z: P.z0 + 3.2, yaw: PI, w: 9, h: 2.4, lines: ['REDLINE MX', 'Motocross · Practice daily · Lap times at the tower'], style: 'brand', colors: { bg: ['#c8202a', '#8a1418'], fg: '#ffffff' }, posts: true, frame: 0x1b1d22 });
    WN.sign(world, { x: P.x0 + 40, y: KERB + 2.6, z: P.z0 + 2.2, yaw: PI, w: 6, h: 1.4, lines: ['REDLINE MX', 'Riders: in at the paddock gate'], style: 'brand', colors: { bg: ['#1b1d22', '#2a2d33'], fg: '#ffd23a' }, posts: true });
  }

  // ---- the track surface, the berms and the stakes
  function buildTrack(world) {
    const TK = T();
    const P = MX, hw = P.tw / 2;
    const pts = centreLine(3);
    const n = pts.length;
    const col = VH.col(TRACK);
    // The track: a quad between each pair of centre-line samples (closing the loop).
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      const ra = [Math.cos(a.h), -Math.sin(a.h)], rb = [Math.cos(b.h), -Math.sin(b.h)];
      const ctx = world.ctxAt((a.x + b.x) / 2, (a.z + b.z) / 2);
      TK.flat(ctx.marks, [[a.x - ra[0] * hw, a.z - ra[1] * hw], [a.x + ra[0] * hw, a.z + ra[1] * hw], [b.x + rb[0] * hw, b.z + rb[1] * hw], [b.x - rb[0] * hw, b.z - rb[1] * hw]], KERB + 0.03, col);
    }
    // Packed dirt either side of the track (the run-off), a little lighter.
    const dcol = VH.col(DIRT, 4.2); // (the asphalt grain is dark: brightened like CountryKit's dirt)
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      const ra = [Math.cos(a.h), -Math.sin(a.h)], rb = [Math.cos(b.h), -Math.sin(b.h)];
      const ctx = world.ctxAt((a.x + b.x) / 2, (a.z + b.z) / 2);
      for (const s of [-1, 1]) {
        const i0 = hw * s, i1 = (hw + 2.2) * s;
        TK.flat(ctx.asphaltTop, [[a.x + ra[0] * i0, a.z + ra[1] * i0], [a.x + ra[0] * i1, a.z + ra[1] * i1], [b.x + rb[0] * i1, b.z + rb[1] * i1], [b.x + rb[0] * i0, b.z + rb[1] * i0]], KERB + 0.014, dcol);
      }
    }
    // Berms round the outside of every turn: the bank rises over the track's outer 4 m to 1.3 m, then falls away.
    for (const Pc of PIECES) if (Pc.r) berm(world, Pc);
    // Marker stakes along both edges (flexible plastic, ridden over without harm).
    const stakes = centreLine(7);
    stakes.forEach((p, i) => {
      if (p.P.r) return; // the berms are the edge in the turns
      const r = [Math.cos(p.h), -Math.sin(p.h)];
      const ctx = world.ctxAt(p.x, p.z);
      for (const s of [-1, 1]) {
        const x = p.x + r[0] * (hw + 0.9) * s, z = p.z + r[1] * (hw + 0.9) * s;
        ctx.detail.box(x - 0.04, KERB, z - 0.04, x + 0.04, KERB + 0.42, z + 0.04, VH.col(i % 2 ? 0xff7a1a : 0xf2f2ee)); // solidity: passable (a flexible marker stake)
      }
    });
  }

  /** A berm round the outside of an arc piece: sloped ramp segments facing the centre, and the bank's back. */
  function berm(world, Pc) {
    const R = Pc.r, hw = MX.tw / 2;
    const rIn = R + hw - 4.2, rTop = R + hw + 0.2, rOut = R + hw + 2.6, H = 1.3;
    const sweep = Pc.a1 - Pc.a0;
    const n = Math.max(4, Math.ceil(Math.abs(sweep) / (PI / 12)));
    const top = VH.col(BANK), back = VH.col(0x6a8a48);
    for (let i = 0; i < n; i++) {
      const a0 = Pc.a0 + (sweep * i) / n, a1 = Pc.a0 + (sweep * (i + 1)) / n;
      const am = (a0 + a1) / 2;
      const ctx = world.ctxAt(Pc.cx + R * Math.cos(am), Pc.cz + R * Math.sin(am));
      const p = (a, r, y) => [Pc.cx + r * Math.cos(a), KERB + y, Pc.cz + r * Math.sin(a)];
      const quad = (q, c, inside) => S().face(ctx.propMatte, q, c, inside);
      const mid = [Pc.cx + rTop * Math.cos(am), -50, Pc.cz + rTop * Math.sin(am)];
      quad([p(a0, rIn, 0), p(a1, rIn, 0), p(a1, rTop, H), p(a0, rTop, H)], top, mid);
      quad([p(a0, rTop, H), p(a1, rTop, H), p(a1, rOut, 0), p(a0, rOut, 0)], back, mid);
      // Ends of the bank (at the turn's first and last segment).
      const inner = [Pc.cx + rTop * Math.cos(am), KERB + 0.3, Pc.cz + rTop * Math.sin(am)];
      if (i === 0) quad([p(a0, rIn, 0), p(a0, rTop, H), p(a0, rOut, 0)], top, inner);
      if (i === n - 1) quad([p(a1, rIn, 0), p(a1, rTop, H), p(a1, rOut, 0)], top, inner);
      // Colliders: ramps up the face (local +Z pointing out from the centre) and down the back, in
      // radial bands; at the bank's two ends each band stops at the end face, so nothing solid pokes out.
      const half = Math.abs(a1 - a0) / 2;
      const yaw = Math.atan2(Math.cos(am), Math.sin(am)); // local +Z = (sin yaw, cos yaw) = outward
      const tx = -Math.sin(am) * Math.sign(sweep), tz = Math.cos(am) * Math.sign(sweep); // along the turn
      const yAt = (r) => (r <= rTop ? (H * (r - rIn)) / (rTop - rIn) : (H * (rOut - r)) / (rOut - rTop));
      const bands = [rIn, rIn + 1.4, rIn + 2.8, rTop, rTop + 1.2, rOut];
      for (let k = 0; k < bands.length - 1; k++) {
        const ra = bands[k], rb = bands[k + 1], rm = (ra + rb) / 2;
        const wide = Math.max(ra, rb) * Math.tan(half) + 0.12, tight = Math.min(ra, rb) * Math.sin(half);
        const e0 = i === 0 ? tight : wide, e1 = i === n - 1 ? tight : wide;
        const off = (e1 - e0) / 2;
        world.physics.addRamp(Pc.cx + rm * Math.cos(am) + tx * off, Pc.cz + rm * Math.sin(am) + tz * off, (e0 + e1) / 2, (rb - ra) / 2, yaw, 0, KERB + yAt(ra), KERB + yAt(rb), 'dirt', F().SOLID | F().SHOTS);
      }
    }
  }

  // ---- the jumps (solid earthworks you can ride, walk and climb)
  function buildJumps(world) {
    const hw = MX.tw / 2;
    const prof = (pts) => pts.map((q) => [q[0], KERB + q[1]]);
    for (const J of JUMPS) {
      const ctx = world.ctxAt(J.x + Math.sin(J.h) * 15, J.z + Math.cos(J.h) * 15);
      const o = { side: 0x96724c, tag: 'dirt', core: false };
      if (J.whoops || J.rollers) {
        const n = J.whoops || J.rollers;
        const len = J.whoops ? 3.6 : 9, hh = J.whoops ? 0.5 : 1.0;
        const pts = [[0, 0]];
        for (let i = 0; i < n; i++) pts.push([i * len + len / 2, hh], [(i + 1) * len, 0]);
        S().profileRamp(world, ctx.propMatte, J.x, J.z, J.h, MX.tw, prof(pts), BANK, o);
      } else {
        for (const pts of [J.pts, J.pts2]) {
          if (!pts) continue;
          S().profileRamp(world, ctx.propMatte, J.x, J.z, J.h, MX.tw, prof(pts), BANK, o);
          jumpCores(world, J, pts);
        }
      }
      // A name board beside the take-off.
      const rx = Math.cos(J.h), rz = -Math.sin(J.h);
      const bx = J.x + rx * (hw + 3.2) - Math.sin(J.h) * 4, bz = J.z + rz * (hw + 3.2) - Math.cos(J.h) * 4;
      W().sign(world, { x: bx, y: KERB + 1.6, z: bz, yaw: J.h + PI, w: 2.6, h: 0.7, lines: [J.name.toUpperCase()], style: 'brand', colors: { bg: ['#1b1d22', '#2a2d33'], fg: '#ffd23a' }, posts: true });
    }
  }

  /**
   * Solid cores under a jump's raised segments, so a car or a bike hitting
   * its side stops (vehicles ride ramp colliders but ignore their sides). A
   * core keeps 0.45 m under the riding surface and starts 1.5 m in from a
   * lower neighbour, so a bike coming up over the edge never meets it.
   */
  function jumpCores(world, J, pts) {
    const fx = Math.sin(J.h), fz = Math.cos(J.h);
    for (let i = 0; i < pts.length - 1; i++) {
      const [u0, y0] = pts[i], [u1, y1] = pts[i + 1];
      const lo = Math.min(y0, y1);
      if (lo < 0.6) continue;
      const a = u0 + (i === 0 || pts[i - 1][1] < y0 ? 1.5 : 0), b = u1 - 0.1;
      if (b - a < 0.5) continue;
      const um = (a + b) / 2;
      world.physics.addOrientedBox(J.x + fx * um, J.z + fz * um, MX.tw / 2, (b - a) / 2, J.h, 0, KERB + lo - 0.45, 'dirt', F().SOLID | F().SHOTS);
    }
  }

  // ---- the fences round the plot, the spectators' fence, the gates
  function buildPerimeter(world) {
    const WN = W();
    const P = MX, e = P.edge;
    const fx0 = P.x0 + e + 0.6, fx1 = P.x1 - e - 0.6, fz0 = P.z0 + e + 0.6, fz1 = P.z1 - e - 0.6;
    WN.fence(world, fx0, fz0, fx1, fz0, [[P.drive.x0, P.drive.x1]], 'chain', 2.0);
    WN.fence(world, fx0, fz1, fx1, fz1, [P.southGate], 'chain', 2.0);
    WN.fence(world, fx0, fz0, fx0, fz1, [], 'chain', 2.0);
    WN.fence(world, fx1, fz0, fx1, fz1, [[-822, -812]], 'chain', 2.0); // a walkers' gate onto Mill Lane
    // The spectators' fence along the main straight (a gap for the pit lane).
    WN.fence(world, P.fenceX, fz0, P.fenceX, fz1, [P.pitGap], 'chain', 1.6);
    // The gate posts and an open swing gate at the drive, the back gate and the walkers' gate.
    const ctx = world.ctxAt((P.drive.x0 + P.drive.x1) / 2, fz0);
    for (const x of [P.drive.x0, P.drive.x1, P.southGate[0], P.southGate[1]]) {
      const z = x === P.drive.x0 || x === P.drive.x1 ? fz0 : fz1;
      WN.solid(world, world.ctxAt(x, z).prop, x - 0.15, KERB, z - 0.15, x + 0.15, KERB + 2.4, z + 0.15, 0x3a3f45, null, 'pole', F().SOLID | F().SHOTS);
    }
    ctx.prop.box(P.drive.x0 - 0.1, KERB + 0.2, fz0 + 0.2, P.drive.x0 + 0.1, KERB + 2.0, fz0 + 5.8, VH.col(0x8e959c)); // the swung-back gate
    world.physics.addBox(P.drive.x0 - 0.12, 0, fz0 + 0.2, P.drive.x0 + 0.12, KERB + 2.0, fz0 + 5.8, 'fence', F().SOLID | F().CAMERA);
  }

  // ---- the start gate and the start/finish gantry
  function buildStartLine(world) {
    const WN = W(), TK = T();
    const P = MX;
    const [lx0, lx1] = P.lineX;
    const cx = (lx0 + lx1) / 2;
    const ctx = world.ctxAt(cx, P.gateZ);
    // The start gate: a low steel sill across the track with eight dropped gates lying flat in front of it.
    ctx.prop.box(lx0, KERB, P.gateZ - 0.15, lx1, KERB + 0.12, P.gateZ + 0.15, VH.col(0x8e959c)); // solidity: passable (the gate sill, ankle-high)
    for (let i = 0; i < 8; i++) {
      const x0 = lx0 + 0.3 + i * 1.05, x1 = x0 + 0.9;
      ctx.detail.box(x0, KERB + 0.02, P.gateZ + 0.15, x1, KERB + 0.07, P.gateZ + 0.75, VH.col(i % 2 ? 0xc8202a : 0xf2f2ee)); // solidity: passable (a dropped gate, flat)
    }
    // The start box behind the gate: concrete with numbered slots.
    WN.pave(world, lx0, P.gateZ - 6, lx1, P.gateZ - 0.15, 0x9a9890, 'plazaTop', KERB + 0.035);
    for (let i = 0; i <= 8; i++) TK.paint(world, lx0 + 0.3 + i * 1.05 - 0.075, P.gateZ - 3, 0.05, 2.8, 0, 0xf2f2ee, KERB + 0.04);
    // The start/finish line: a chequered strip and a gantry over it.
    for (let i = 0; i < 18; i++) for (let j = 0; j < 2; j++) {
      const x0 = lx0 + i * 0.5, z0 = P.lineZ - 0.5 + j * 0.5;
      ctx.marks.topRect(x0, z0, x0 + 0.5, z0 + 0.5, KERB + 0.05, VH.col((i + j) % 2 ? 0x1b1d22 : 0xf4f4ef));
    }
    for (const x of [lx0 - 1.0, lx1 + 1.0]) {
      WN.solid(world, ctx.prop, x - 0.2, KERB, P.lineZ - 0.2, x + 0.2, KERB + 6.0, P.lineZ + 0.2, 0x1b1d22, null, 'pole', F().SOLID | F().SHOTS);
    }
    ctx.prop.box(lx0 - 1.2, KERB + 5.0, P.lineZ - 0.3, lx1 + 1.2, KERB + 6.2, P.lineZ + 0.3, VH.col(0x1b1d22));
    VH.Landmarks.sign(world, { x: cx, y: KERB + 5.6, z: P.lineZ + 0.32, yaw: 0, w: 10.6, h: 1.0, lines: ['START · FINISH'], style: 'brand', colors: { bg: ['#c8202a', '#8a1418'], fg: '#ffffff' } });
    VH.Landmarks.sign(world, { x: cx, y: KERB + 5.6, z: P.lineZ - 0.32, yaw: PI, w: 10.6, h: 1.0, lines: ['REDLINE MX'], style: 'brand', colors: { bg: ['#1b1d22', '#2a2d33'], fg: '#ffd23a' } });
  }

  /** Bleachers along Z from z0 to z1, the front at x0, rising east (+x) in `rows` tiers. Returns the top and back. */
  function bleachersEast(world, x0, z0, z1, rows, gap) {
    const d = 0.85, rise = 0.42;
    for (let k = 0; k < rows; k++) {
      const xa = x0 + k * d, xb = xa + d, top = KERB + rise * (k + 1);
      C().pieces(z0, z1, 30, (a, b) => {
        const ctx = world.ctxAt(xa, (a + b) / 2);
        ctx.concrete.box(xa, 0, a, xb, top, b, VH.col(0xc8c4bc));
        ctx.prop.box(xb - 0.32, top, a + 0.1, xb - 0.02, top + 0.06, b - 0.1, VH.col(k % 2 ? 0xc8202a : 0xf2f2ee)); // solidity: passable (a seat plank on the tier)
      });
      world.physics.addBox(xa, 0, z0, xb, top, z1, 'building', F().ALL);
    }
    const back = x0 + rows * d, topY = KERB + rise * rows;
    // The back wall (open above the top tier where the back stairs come up).
    for (const [a0, a1] of C().cut(z0, z1, gap ? [gap] : [])) {
      C().pieces(a0, a1, 30, (a, b) => world.ctxAt(back, (a + b) / 2).concrete.box(back, 0, a, back + 0.3, topY + 1.1, b, VH.col(0xb8b4ac)));
      world.physics.addBox(back, 0, a0, back + 0.3, topY + 1.1, a1, 'building', F().ALL);
    }
    if (gap) {
      world.ctxAt(back, gap[0]).concrete.box(back, 0, gap[0], back + 0.3, topY, gap[1], VH.col(0xb8b4ac));
      world.physics.addBox(back, 0, gap[0], back + 0.3, topY, gap[1], 'building', F().ALL);
    }
    for (const z of [z0, z1]) W().solid(world, world.ctxAt(x0, z).concrete, x0, 0, z - (z === z0 ? 0.3 : 0), back + 0.3, topY + 1.1, z + (z === z1 ? 0.3 : 0), 0xb8b4ac, null, 'building');
    return { y: topY, back };
  }

  function buildGrandstand(world) {
    const P = MX, G = P.stand;
    const st = bleachersEast(world, G.x0, G.z0, G.z1, G.rows, [G.z1 - 4.8, G.z1 - 3.2]);
    G.top = st;
    // A roof over the top rows on steel columns, and the stand's name along it.
    const ctx = world.ctxAt(G.x0 + 3, (G.z0 + G.z1) / 2);
    const ry = st.y + 3.2;
    for (let z = G.z0 + 0.4; z <= G.z1 - 0.3; z += 9.2) {
      for (const x of [G.x0 + 2.3, st.back + 0.15]) {
        const yb = x > st.back ? KERB : KERB + 0.42 * 3;
        ctx.prop.box(x - 0.1, x > st.back ? KERB : yb, z - 0.1, x + 0.1, ry, z + 0.1, VH.col(0x3a3f45));
        world.physics.addBox(x - 0.12, 0, z - 0.12, x + 0.12, ry, z + 0.12, 'pole', F().SOLID | F().SHOTS);
      }
    }
    ctx.prop.box(G.x0 + 1.6, ry, G.z0 - 0.4, st.back + 0.6, ry + 0.25, G.z1 + 0.4, VH.col(0xc8202a), { bottom: true });
    world.physics.addBox(G.x0 + 1.6, ry, G.z0 - 0.4, st.back + 0.6, ry + 0.25, G.z1 + 0.4, 'building', F().ALL);
    VH.Landmarks.sign(world, { x: G.x0 + 1.55, y: ry - 0.45, z: (G.z0 + G.z1) / 2, yaw: -PI / 2, w: 16, h: 0.8, lines: ['THE REDLINE STAND'], style: 'brand', colors: { bg: ['#1b1d22', '#2a2d33'], fg: '#ffffff' } });
    // Steps up the back of the stand from the paddock (the tiers themselves are steps from the front).
    W().stairs(world, world.ctxAt(st.back + 2, G.z1 - 6).concrete, st.back + 0.3 + 2.0 + 3.9, G.z1 - 4, 'w', 3.9, 1.6, KERB, st.y, 0xb8b4ac, { railHex: 0x3a3f45 });
    world.physics.addBox(st.back + 0.3, 0, G.z1 - 4.8, st.back + 2.3, st.y, G.z1 - 3.2, 'building', F().ALL);
    world.ctxAt(st.back + 1, G.z1 - 4).concrete.box(st.back + 0.3, KERB, G.z1 - 4.8, st.back + 2.3, st.y, G.z1 - 3.2, VH.col(0xb8b4ac));
    for (const z of [G.z1 - 4.8, G.z1 - 3.2]) W().block(world, st.back + 0.3, st.y, z - 0.05, st.back + 2.3, st.y + 1.0, z + 0.05, 'railing');
    for (const z of [G.z1 - 4.8, G.z1 - 3.2]) world.ctxAt(st.back + 1, z).prop.box(st.back + 0.3, st.y + 0.95, z - 0.04, st.back + 2.3, st.y + 1.0, z + 0.04, VH.col(0x3a3f45));
  }

  function buildTimingTower(world) {
    const WN = W();
    const P = MX, Tw = P.tower;
    // A two-storey tower: race control below, the timing room's glass above, a roof deck with railings.
    WN.building(world, Tw.x0, Tw.z0, Tw.x1, Tw.z1, Tw.h, { wall: 0xf2f2ee, roof: 0x4a4e54, style: 4, bay: 1.7, floorH: 3.2, ww: 0.8, wh: 0.45, parapet: 0.1, sides: { e: 'blank' } });
    const ctx = world.ctxAt((Tw.x0 + Tw.x1) / 2, Tw.z0);
    ctx.prop.box(Tw.x0 - 0.05, KERB + 3.1, Tw.z0 - 0.05, Tw.x1 + 0.05, KERB + 3.3, Tw.z1 + 0.05, VH.col(0xc8202a)); // the red band between the storeys
    const roofY = KERB + Tw.h;
    // One straight flight up the east wall from the pit lane to a landing at roof height, then onto the roof.
    const sx = Tw.x1 + 0.75, run = 11, top = Tw.z0 + 3;
    WN.stairs(world, ctx.concrete, sx, top + run, 'n', run, 1.4, KERB, roofY, 0xb8b4ac, { railHex: 0x3a3f45 });
    WN.deck(world, ctx.prop, Tw.x1 - 0.05, Tw.z0, Tw.x1 + 1.45, top, roofY, 0x8e959c, 'metal', 0.2);
    WN.deckRails(world, Tw.x0, Tw.z0, Tw.x1, Tw.z1, roofY, [{ side: 'e', a0: Tw.z0, a1: top }]);
    VH.Landmarks.railing(world, ctx, Tw.x1 - 0.05, Tw.z0, Tw.x1 + 1.45, Tw.z0, roofY, { color: 0x3a3f45 });
    VH.Landmarks.railing(world, ctx, Tw.x1 + 1.45, Tw.z0, Tw.x1 + 1.45, top, roofY, { color: 0x3a3f45 });
    // The landing's two legs.
    for (const z of [Tw.z0 + 0.1, top - 0.1]) WN.solid(world, ctx.prop, Tw.x1 + 1.25, KERB, z - 0.1, Tw.x1 + 1.45, roofY - 0.2, z + 0.1, 0x8e959c, null, 'pole', F().SOLID | F().SHOTS);
    // The lap board facing the track, and the name.
    ctx.screen.box(Tw.x0 - 0.06, KERB + 3.6, Tw.z0 + 0.6, Tw.x0 - 0.02, KERB + 5.6, Tw.z1 - 0.6, VH.col(0x2a3a20, 1.0));
    VH.Landmarks.sign(world, { x: Tw.x0 - 0.08, y: KERB + 2.5, z: (Tw.z0 + Tw.z1) / 2, yaw: -PI / 2, w: 4.6, h: 0.8, lines: ['TIMING · RACE CONTROL'], style: 'brand', colors: { bg: ['#1b1d22', '#2a2d33'], fg: '#ffd23a' } });
    // Race control's window on the pit lane side: the lap board (the record and your best).
    world.interactables.push({ id: 'redline_board', kind: 'redlineBoard', x: Tw.x1 + 2.6, y: KERB + 1, z: Tw.z1 + 2.2, radius: 1.8, label: 'Read the lap board' });
  }

  // ---- the paddock: car park, pit lane, wash bay, clubhouse, team pits, the grill
  function buildPaddock(world) {
    const WN = W(), K = C(), TK = T();
    const P = MX, e = P.edge;
    const dv = P.drive, pk = P.park;
    // Ground: gravel car park and pits, a dirt drive and pit lane, grass elsewhere.
    K.ground(world, P.fenceX + 0.5, P.z0 + e, P.x1 - e, P.z1 - e, 'gravel', KERB + 0.008);
    K.ground(world, dv.x0, P.z0 + e, dv.x1, P.pits.z0, 'soil', KERB + 0.012);
    K.ground(world, P.pitLane.x0, P.pitGap[0], P.pitLane.x1, P.pits.z1, 'soil', KERB + 0.012);
    K.ground(world, P.fenceX, P.pitGap[0], P.pitLane.x1, P.pitGap[1], 'soil', KERB + 0.012);
    K.ground(world, P.southGate[0], P.south.z0, P.southGate[1], P.z1 - e, 'soil', KERB + 0.012);
    K.ground(world, P.pitLane.x1, P.pits.z0 - 2, P.x1 - e, P.pits.z0, 'soil', KERB + 0.012);
    // The car park's bays (shells everywhere, some on spots where a real car can be parked instead).
    P.bays = [];
    for (const [z0, nose] of [[pk.z0, PI], [pk.z1 - 5, 0]]) {
      for (let x = pk.x0 + 1.35; x < pk.x1 - 1.2; x += 2.7) {
        if (x > dv.x0 - 4.2 && x < dv.x1 + 1.4) continue;
        TK.paint(world, x - 1.35, z0 + 2.5, 0.06, 2.5, 0, 0xf2f2ee, KERB + 0.01);
        P.bays.push({ x, z: z0 + 2.5, yaw: nose });
      }
    }
    for (const r of [[pk.z0 + 5, pk.z0 + 5.15], [pk.z1 - 5.15, pk.z1 - 5]]) {
      WN.solid(world, world.ctxAt(pk.x0 + 10, r[0]).wood, pk.x0, KERB, r[0], dv.x0 - 4.2, KERB + 0.2, r[1], 0x6b4e33, null, 'plank', F().SOLID); // timber sleepers at the bay ends
      WN.solid(world, world.ctxAt(pk.x1 - 10, r[0]).wood, dv.x1 + 1.4, KERB, r[0], pk.x1, KERB + 0.2, r[1], 0x6b4e33, null, 'plank', F().SOLID);
    }
    // The ticket hut at the gate.
    const hut = { x0: dv.x0 - 3.9, x1: dv.x0 - 0.6, z0: pk.z0 + 0.4, z1: pk.z0 + 3.6 };
    TK.cabin(world, hut, 's', { h: 2.5, wall: 0xc8202a, roof: 0x1b1d22, door: 0.9 });
    world.interactables.push({ id: 'redline_tickets', kind: 'redlineBuy', x: dv.x0 - 0.1, y: KERB + 1, z: hut.z0 + 1.6, radius: 1.6, label: 'Buy a programme', price: 2, what: 'programme' });
    WN.sign(world, { x: (hut.x0 + hut.x1) / 2, y: KERB + 3.1, z: hut.z1 + 0.1, yaw: 0, w: 3.2, h: 0.5, lines: ['TICKETS · PROGRAMMES'], style: 'plaque' });
    // The pit lane's sign and the riders' board.
    WN.sign(world, { x: P.pitLane.x1 + 0.6, y: KERB + 2.2, z: P.pits.z0 - 3, yaw: -PI / 2, w: 2.4, h: 0.7, lines: ['PIT LANE', 'Riders only'], style: 'brand', colors: { bg: ['#ffd23a', '#e8b21c'], fg: '#1b1d22' }, posts: true });
    // The bike wash: a concrete pad with a drain, hose stands and a jet-wash hut.
    const wb = { x0: -1371, x1: -1356, z0: -834, z1: -824 };
    WN.pave(world, wb.x0, wb.z0, wb.x1, wb.z1, 0xb8b4ac, 'plazaTop', KERB + 0.03);
    TK.paint(world, (wb.x0 + wb.x1) / 2, (wb.z0 + wb.z1) / 2, 6.5, 0.15, 0, 0x2a2d31, KERB + 0.035);
    for (const x of [wb.x0 + 3, wb.x0 + 7.5, wb.x0 + 12]) {
      const c = world.ctxAt(x, wb.z0);
      WN.solid(world, c.prop, x - 0.12, KERB, wb.z0 + 0.3, x + 0.12, KERB + 1.5, wb.z0 + 0.55, 0x3a6ea8, null, 'pole', F().SOLID | F().SHOTS);
      K.wheel(c.prop, x, KERB + 1.1, wb.z0 + 0.7, 0.28, 0.12, 0, 0xffd23a); // the coiled hose
      world.physics.addBox(x - 0.12, KERB + 0.75, wb.z0 + 0.4, x + 0.12, KERB + 1.45, wb.z0 + 1.0, 'pole', F().SOLID | F().SHOTS);
    }
    WN.sign(world, { x: (wb.x0 + wb.x1) / 2, y: KERB + 2.1, z: wb.z0 + 0.2, yaw: 0, w: 3, h: 0.5, lines: ['BIKE WASH'], style: 'brand', colors: { bg: ['#3a6ea8', '#2a5488'], fg: '#ffffff' }, posts: true });
    // The toilet block.
    const wc = { x0: -1371, x1: -1361, z0: -819, z1: -811 };
    TK.cabin(world, wc, 'e', { h: 2.6, wall: 0x8ab0c8, roof: 0x3a3f45, door: 1.0 });
    WN.sign(world, { x: wc.x1 + 0.1, y: KERB + 2.35, z: (wc.z0 + wc.z1) / 2 - 2.2, yaw: PI / 2, w: 1.6, h: 0.4, lines: ['TOILETS'], style: 'info' });
    // The clubhouse: café and parts counter, a veranda facing the drive.
    const cb = { x0: -1331, x1: -1312, z0: -834, z1: -818 };
    K.shed(world, cb, { h: 3.4, rise: 1.6, wall: 0x2a2d31, roof: 0xc8202a, axis: 'x', style: 4, ww: 0.75, wh: 0.5, sides: { w: 'win', s: 'win' } });
    const cc = world.ctxAt(cb.x0, (cb.z0 + cb.z1) / 2);
    WN.deck(world, cc.wood, cb.x0 - 3, cb.z0, cb.x0, cb.z1, KERB + 0.3, 0x8a6a48, 'plank', 0.3);
    for (const z of [cb.z0 + 0.2, (cb.z0 + cb.z1) / 2, cb.z1 - 0.2]) WN.solid(world, cc.wood, cb.x0 - 2.9, KERB + 0.3, z - 0.1, cb.x0 - 2.7, KERB + 3.2, z + 0.1, 0x6b4e33, null, 'pole', F().SOLID | F().SHOTS);
    cc.wood.box(cb.x0 - 3.2, KERB + 3.2, cb.z0 - 0.2, cb.x0, KERB + 3.4, cb.z1 + 0.2, VH.col(0x6b4e33), { bottom: true });
    world.physics.addBox(cb.x0 - 3.2, KERB + 3.2, cb.z0 - 0.2, cb.x0, KERB + 3.4, cb.z1 + 0.2, 'building', F().ALL);
    for (const x of [cb.x0 + 4, cb.x0 + 12]) for (const z of [cb.z1 + 5, cb.z1 + 11]) C().picnicTable(world, x, z, 0, 0x8a6a48);
    world.interactables.push({ id: 'redline_cafe', kind: 'redlineBuy', x: cb.x0 - 1.2, y: KERB + 1.3, z: (cb.z0 + cb.z1) / 2, radius: 1.8, label: 'Buy a bacon roll and a tea', price: 6, heal: 35, what: 'roll' });
    VH.Landmarks.sign(world, { x: cb.x0 - 0.06, y: KERB + 4.2, z: (cb.z0 + cb.z1) / 2, yaw: -PI / 2, w: 9, h: 1.2, lines: ['REDLINE MX CLUBHOUSE', 'Café · Parts · Rider sign-on'], style: 'brand', colors: { bg: ['#c8202a', '#8a1418'], fg: '#ffffff' }, frame: 0x1b1d22 });
    buildPits(world);
    buildPrivateers(world);
    // The riders' camp between the pits and the peewee loop: motorhomes with awnings and chairs.
    const camp = [0xf2ecd8, 0xe8e4da, 0xd8d4cc, 0xf2f2ee];
    camp.forEach((hex, k) => {
      const x = -1366 + k * 11, z = -735;
      TK.van(world, x, z, PI / 2, { hex, stripe: [0x3a6ea8, 0x2a7a3a, 0xc8202a, 0xe8b21c][k] });
      TK.awning(world, x - 0.5, z + 3.4, 0, 4.2, 2.6, [0x3a6ea8, 0x2a7a3a, 0xc8202a, 0xe8b21c][k]);
      C().picnicTable(world, x - 0.5, z + 3.6, 0, 0x6b4e33);
    });
    buildGrill(world);
  }

  const TEAMS = [
    { name: 'KOBO FACTORY', van: 0xf2f2ee, stripe: 0x2a7a3a, awn: 0x2a7a3a },
    { name: 'MUDSKIPPER RACING', van: 0x1b1d22, stripe: 0xff7a1a, awn: 0xff7a1a },
    { name: 'TEAM GRITSTONE', van: 0x2a4a7a, stripe: 0xf2f2ee, awn: 0x2a4a7a },
    { name: 'HAVERLY HOGS', van: 0xd8d4cc, stripe: 0xc8202a, awn: 0xc8202a },
    { name: 'REDLINE ACADEMY', van: 0xc8202a, stripe: 0x1b1d22, awn: 0x1b1d22 },
    { name: 'DUSTDEVIL MX', van: 0xe8b21c, stripe: 0x1b1d22, awn: 0xe8b21c },
    { name: 'SKIDLID MOTO', van: 0x5b6168, stripe: 0x48c0e0, awn: 0x48c0e0 },
    { name: 'BRAKEFAST CLUB', van: 0xf2f2ee, stripe: 0x8a2a8a, awn: 0x8a2a8a },
  ];

  /** The pits: a team setup every 14 m in two rows (van, awning, work stand, tyres, tool chest); bikes to ride in some. */
  function buildPits(world) {
    const TK = T(), WN = W();
    const P = MX, Pt = P.pits;
    P.bikeSpots = [];
    let i = 0;
    for (const [zv, za, face] of [[Pt.z0 + 3, Pt.z0 + 9, 0], [Pt.z1 - 3, Pt.z1 - 9, PI]]) {
      for (let x = Pt.x0 + 7; x < Pt.x1 - 5; x += 14.5, i++) {
        const t = TEAMS[i % TEAMS.length];
        TK.van(world, x, zv, PI / 2, { hex: t.van, stripe: t.stripe });
        TK.awning(world, x, za, face, 5.2, 4.2, t.awn, t.name);
        const ctx = world.ctxAt(x, za);
        // A work stand with a bike's frame on it, a stack of tyres and a tool chest under the awning.
        const fz = za + (face ? -1 : 1) * 0.8;
        WN.solid(world, ctx.detail, x - 1.9, KERB, fz - 0.3, x - 1.3, KERB + 0.55, fz + 0.3, 0x3a3f45, null, 'metal', F().SOLID | F().SHOTS);
        ctx.detail.box(x - 2.2, KERB + 0.55, fz - 0.05, x - 1.0, KERB + 0.95, fz + 0.05, VH.col(t.stripe)); // the frame on the stand
        WN.solid(world, ctx.detail, x + 1.4, KERB, fz - 0.35, x + 2.1, KERB + 1.0, fz + 0.35, 0xc8202a, null, 'metal', F().SOLID | F().SHOTS); // the tool chest
        for (let k = 0; k < 3; k++) C().wheel(ctx.detail, x + 0.2, KERB + 0.12 + k * 0.24, fz, 0.36, 0.22, PI / 2, 0x17181a); // a tyre stack
        S().disc(world, x + 0.2, fz, 0.36, 0, KERB + 0.72, 'rubber', F().SOLID | F().SHOTS);
        // Every other pit has a bike to ride (they wait there like the planes at the airport).
        if (i % 2 === 0) P.bikeSpots.push({ type: i % 4 === 0 ? 'gravelrat' : 'mudpup', x: x - 0.4, z: za + (face ? -3.8 : 3.8), yaw: face, color: t.stripe });
      }
    }
  }

  /** The Redline Grill: a burger van with a hatch by the drive; the peewee loop, benches and portable toilets in the south paddock. */
  function buildGrill(world) {
    const WN = W(), TK = T(), K = C();
    const P = MX, Sx = P.south;
    const gx = -1352.5, gz = -810;
    TK.van(world, gx, gz, PI, { hex: 0xf2f2ee, stripe: 0xc8202a });
    const ctx = world.ctxAt(gx, gz);
    ctx.screen.box(gx + 1.01, KERB + 1.2, gz - 1.6, gx + 1.03, KERB + 2.0, gz + 0.8, VH.col(0xffe8b8, 0.9)); // the lit hatch
    ctx.prop.box(gx + 1.0, KERB + 1.05, gz - 1.7, gx + 1.45, KERB + 1.12, gz + 0.9, VH.col(0x8e959c));
    world.physics.addBox(gx + 1.0, 0, gz - 1.7, gx + 1.45, KERB + 1.12, gz + 0.9, 'metal', F().SOLID | F().SHOTS);
    VH.Landmarks.sign(world, { x: gx + 1.03, y: KERB + 2.65, z: gz - 0.4, yaw: PI / 2, w: 3.4, h: 0.6, lines: ['THE REDLINE GRILL'], style: 'brand', colors: { bg: ['#c8202a', '#8a1418'], fg: '#ffffff' } });
    world.interactables.push({ id: 'redline_grill', kind: 'redlineBuy', x: gx + 2.2, y: KERB + 1, z: gz - 0.4, radius: 1.8, label: 'Buy a burger', price: 5, heal: 40, what: 'burger' });
    world.addProp('bin', gx + 2.4, KERB, gz + 3.2, 0, 1);
    // Benches along the spectators' fence by the double and the last turn.
    for (let z = -730; z < -672; z += 7) world.addProp('bench', P.fenceX + 2.2, KERB, z, -PI / 2, 1);
    for (let z = -676; z > -732; z -= 14) world.addProp('streetlight', P.fenceX + 1.2, KERB, z - 3.5, 0, 0.7);
    // The peewee loop: a little oval for the small bikes, two rollers, a post-and-rail fence and a starter's shed.
    const Pw = P.peewee;
    const hw = Pw.w / 2;
    const fx0 = Pw.cx0 - Pw.r - hw - 2.5, fx1 = Pw.cx1 + Pw.r + hw + 2.5, fz0 = Pw.cz - Pw.r - hw - 2.5, fz1 = Pw.cz + Pw.r + hw + 2.5;
    WN.pave(world, fx0, fz0, fx1, fz1, 0xe4ecc8, 'grassTop', KERB + 0.02);
    const pts = [];
    for (let i = 0; i <= 12; i++) { const a = -PI / 2 + (i / 12) * PI; pts.push([Pw.cx1 + Pw.r * Math.cos(a), Pw.cz + Pw.r * Math.sin(a)]); }
    for (let i = 0; i <= 12; i++) { const a = PI / 2 + (i / 12) * PI; pts.push([Pw.cx0 + Pw.r * Math.cos(a), Pw.cz + Pw.r * Math.sin(a)]); }
    const tc = VH.col(TRACK);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const ra = [a[0] - (a[0] > (Pw.cx0 + Pw.cx1) / 2 ? Pw.cx1 : Pw.cx0), a[1] - Pw.cz], rb = [b[0] - (b[0] > (Pw.cx0 + Pw.cx1) / 2 ? Pw.cx1 : Pw.cx0), b[1] - Pw.cz];
      const la = Math.hypot(ra[0], ra[1]) || 1, lb = Math.hypot(rb[0], rb[1]) || 1;
      const ua = [ra[0] / la, ra[1] / la], ub = [rb[0] / lb, rb[1] / lb];
      TK.flat(world.ctxAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2).marks, [[a[0] - ua[0] * hw, a[1] - ua[1] * hw], [a[0] + ua[0] * hw, a[1] + ua[1] * hw], [b[0] + ub[0] * hw, b[1] + ub[1] * hw], [b[0] - ub[0] * hw, b[1] - ub[1] * hw]], KERB + 0.035, tc);
    }
    const prof = [[0, KERB], [3, KERB + 0.6], [6, KERB], [9, KERB + 0.6], [12, KERB]];
    S().profileRamp(world, world.ctxAt(Pw.cx0, Pw.cz).propMatte, Pw.cx0 + 1, Pw.cz + Pw.r, PI / 2, Pw.w, prof, BANK, { side: 0x96724c, tag: 'dirt' });
    S().profileRamp(world, world.ctxAt(Pw.cx1, Pw.cz).propMatte, Pw.cx1 - 1, Pw.cz - Pw.r, -PI / 2, Pw.w, prof, BANK, { side: 0x96724c, tag: 'dirt' });
    K.postRail(world, fx0, fz0, fx1, fz0, [], { h: 1.1, hex: 0xf2f2ee });
    K.postRail(world, fx0, fz1, fx1, fz1, [[Pw.cx0 - 2, Pw.cx0 + 2]], { h: 1.1, hex: 0xf2f2ee });
    K.postRail(world, fx0, fz0, fx0, fz1, [], { h: 1.1, hex: 0xf2f2ee });
    K.postRail(world, fx1, fz0, fx1, fz1, [[Pw.cz - 2, Pw.cz + 2]], { h: 1.1, hex: 0xf2f2ee });
    const shed = { x0: (Pw.cx0 + Pw.cx1) / 2 - 3, x1: (Pw.cx0 + Pw.cx1) / 2 + 3, z0: Pw.cz - 2.5, z1: Pw.cz + 2.5 };
    K.shed(world, shed, { h: 2.6, rise: 0.9, wall: 0xffd23a, roof: 0x1b1d22, axis: 'x', style: 1 });
    WN.sign(world, { x: (Pw.cx0 + Pw.cx1) / 2, y: KERB + 2.0, z: fz1 + 1.2, yaw: 0, w: 3.6, h: 0.9, lines: ['PEEWEE LOOP', 'Little riders · 50cc · Parents watch'], style: 'brand', colors: { bg: ['#ffd23a', '#e8b21c'], fg: '#1b1d22' }, posts: true });
    // The portable toilets and a skip by the back gate.
    for (let k = 0; k < 4; k++) {
      const z0 = Sx.z0 + 4 + k * 1.5;
      const x0 = P.southGate[0] - 4.6;
      const c = world.ctxAt(x0, z0);
      WN.solid(world, c.prop, x0, KERB, z0, x0 + 1.3, KERB + 2.3, z0 + 1.3, 0x3a8a4a, null, 'building');
      c.prop.box(x0 + 0.05, KERB + 2.3, z0 + 0.05, x0 + 1.25, KERB + 2.4, z0 + 1.25, VH.col(0xf2f2ee));
    }
    WN.solid(world, world.ctxAt(P.southGate[0] - 5, Sx.z1 - 8).prop, P.southGate[0] - 6.5, KERB, Sx.z1 - 12, P.southGate[0] - 3.5, KERB + 1.6, Sx.z1 - 7.5, 0xe8b21c, null, 'metal');
  }

  /** The privateers' row down the middle of the pits: a pickup or a van each and a gazebo, a camper or two. */
  function buildPrivateers(world) {
    const TK = T(), WN = W();
    const Pt = MX.pits;
    const z = (Pt.z0 + Pt.z1) / 2;
    const cols = [0x2a7a3a, 0x1b1d22, 0xc8202a, 0x2a4a7a, 0xe8b21c, 0x8a2a8a];
    let k = 0;
    for (let x = Pt.x0 + 9; x < Pt.x1 - 6; x += 12, k++) {
      if (k % 3 === 2) {
        // A camper van with its door open and two folding chairs.
        TK.van(world, x, z, PI / 2, { hex: 0xf2ecd8, stripe: 0x3a6ea8 });
        for (const dx of [-1.2, 0.8]) C().picnicTable(world, x + dx, z + 3.6, 0, 0x6b4e33);
        continue;
      }
      TK.van(world, x, z - 3, PI / 2, { hex: cols[k % cols.length], stripe: 0xf2f2ee });
      TK.awning(world, x, z + 1.8, 0, 3.6, 3.2, cols[(k + 2) % cols.length]);
      const c = world.ctxAt(x, z);
      WN.solid(world, c.detail, x - 1.5, KERB, z + 1.4, x - 0.9, KERB + 0.8, z + 1.9, 0x3a3f45, null, 'metal', F().SOLID | F().SHOTS);
      for (let j = 0; j < 2; j++) C().wheel(c.detail, x + 1.1, KERB + 0.12 + j * 0.24, z + 2.2, 0.36, 0.22, PI / 2, 0x17181a);
      S().disc(world, x + 1.1, z + 2.2, 0.36, 0, KERB + 0.48, 'rubber', F().SOLID | F().SHOTS);
    }
  }

  function buildMXLights(world) {
    const TK = T();
    const cx = -1484, cz = -765;
    for (const [x, z] of [[-1577, -857], [-1577, -673], [-1484, -857], [-1484, -673], [-1394, -857], [-1394, -673], [-1486, -726], [-1486, -782]]) {
      const face = Math.atan2(cx - x, cz - z);
      TK.floodMast(world, x, z, 15, Math.abs(z - cz) < 30 ? (x < cx ? PI / 2 : -PI / 2) : face, 22, 4);
    }
    // The paddock's lamps.
    for (const [x, z] of [[-1360, -837], [-1320, -837], [-1360, -803], [-1320, -803], [-1360, -738], [-1320, -738]]) world.addProp('streetlight', x, KERB, z, 0, 0.8);
  }

  // ------------------------------------------------------------ Gateway Long Stay
  // The plot (-1294..-1057, -1063..-877): College Road north (the way in, the
  // airport beyond it), Freight Road south, Mill Lane west, Dustbowl Lane east.
  const LS = {
    x0: -1294, x1: -1057, z0: -1063, z1: -877, edge: 1.6,
    inLane: [-1176, -1169], island: [-1169, -1163], outLane: [-1163, -1156], // the spine road's lanes
    gateZ: -1052, southGateZ: -888,
    west: { x0: -1286, x1: -1180, z0: -1046, mods: 5 }, // surface modules (17 m: bays, aisle, bays)
    east: { x0: -1140, x1: -1062, z0: -1046, mods: 8 },
    bay: { x0: -1156, x1: -1150, z0: -1036, z1: -1010 }, // the shuttle's lay-by
    shelter: { x0: -1149.4, x1: -1145.4, z0: -1032, z1: -1014 },
    ev: { x0: -1140, x1: -1062, z0: -908, z1: -880 },
  };
  // The multi-storey: three levels (the ground, level 1, the roof deck), a ramp up to each.
  const MS = { x0: -1286, x1: -1196, z0: -944, z1: -890, d1: KERB + 3.2, d2: KERB + 6.4, slab: 0.3,
    r1: { x0: -1234, x1: -1206, z0: -896, z1: -890 }, // ground -> level 1, rising west
    r2: { x0: -1276, x1: -1248, z0: -944, z1: -938 }, // level 1 -> the roof, rising east
    stair: { x: -1289.5, w: 1.4 },
  };

  function buildLongStay(world) {
    const WN = W(), TK = T(), K = C();
    const P = LS, e = P.edge;
    // The ground: tarmac over the plot, a darker spine road with its lines, kerbed planting at the edges.
    WN.pave(world, P.x0 + e, P.z0 + e, P.x1 - e, P.z1 - e, 0xbdbdbd, 'asphaltTop', KERB + 0.012);
    WN.pave(world, P.inLane[0], P.z0 + e, P.outLane[1], P.z1 - e, 0x9a9a9a, 'asphaltTop', KERB + 0.016);
    for (let z = P.z0 + 14; z < P.z1 - 10; z += 6) TK.paint(world, (P.inLane[0] + P.outLane[1]) / 2, z, 0.08, 1.6, 0, 0xf2f2ee, KERB + 0.02);
    // The island between the in and out lanes at each end (kerbed, the booth on the north one).
    for (const [z0, z1] of [[P.gateZ - 3, P.gateZ + 8], [P.southGateZ - 8, P.southGateZ + 3]]) {
      WN.solid(world, world.ctxAt(P.island[0], z0).concrete, P.island[0], KERB, z0, P.island[1], KERB + 0.15, z1, 0xc8c4bc, null, 'kerb', F().SOLID);
    }
    buildLSGates(world);
    buildLSRows(world);
    buildShuttle(world);
    buildMultiStorey(world);
    buildEV(world);
    // A low hedge round the edge, open at the gates and the walkers' gaps.
    const hx0 = P.x0 + e + 0.6, hx1 = P.x1 - e - 0.6, hz0 = P.z0 + e + 0.6, hz1 = P.z1 - e - 0.6;
    const gate = [P.inLane[0] - 1, P.outLane[1] + 1];
    K.hedge(world, hx0, hz0, hx1, hz0, [gate, [-1250, -1246], [-1110, -1106]], 1.2, 0.9);
    K.hedge(world, hx0, hz1, hx1, hz1, [gate, [-1250, -1246], [-1110, -1106]], 1.2, 0.9);
    K.hedge(world, hx0, hz0 + 0.5, hx0, MS.z0 - 1, [[-1000, -996]], 1.2, 0.9);
    K.hedge(world, hx1, hz0 + 0.5, hx1, hz1 - 0.5, [[-1000, -996]], 1.2, 0.9);
    // The sign at the way in.
    WN.sign(world, { x: P.inLane[0] - 6, y: KERB + 3.4, z: P.z0 + 3.4, yaw: PI, w: 7.5, h: 2.2, lines: ['GATEWAY LONG STAY', 'Airport parking · Free shuttle to the terminal'], style: 'brand', colors: { bg: ['#2a55a8', '#1d3f80'], fg: '#ffffff' }, posts: true });
    WN.sign(world, { x: P.outLane[1] + 4.5, y: KERB + 2.6, z: P.z0 + 3.4, yaw: 0, w: 4.4, h: 1.3, lines: ['TERMINAL  ↑', 'Airport Road · 1.2 km'], style: 'road', posts: true });
    WN.sign(world, { x: P.outLane[1] + 4.5, y: KERB + 2.6, z: P.z1 - 3.4, yaw: 0, w: 4.4, h: 1.3, lines: ['EXIT  ↓', 'Freight Road · the motorway'], style: 'road', posts: true });
  }

  function buildLSGates(world) {
    const WN = W(), TK = T();
    const P = LS;
    // Barriers that lift for cars: in from College Road, out at both ends.
    TK.liftBarrier(world, P.island[0] - 0.4, P.gateZ, PI, P.inLane[1] - P.inLane[0] - 0.4);
    TK.liftBarrier(world, P.island[1] + 0.4, P.gateZ + 4, 0, P.outLane[1] - P.outLane[0] - 0.4);
    TK.liftBarrier(world, P.island[0] - 0.4, P.southGateZ, PI, P.inLane[1] - P.inLane[0] - 0.4);
    TK.liftBarrier(world, P.island[1] + 0.4, P.southGateZ - 4, 0, P.outLane[1] - P.outLane[0] - 0.4);
    // The ticket booth on the north island (walk in at its south door), its canopy and a pay machine each side.
    const bx = (P.island[0] + P.island[1]) / 2;
    const booth = { x0: bx - 2.2, x1: bx + 2.2, z0: P.gateZ - 1.4, z1: P.gateZ + 3.2 };
    TK.cabin(world, booth, 's', { h: 2.6, wall: 0xe8e4da, roof: 0x2a55a8, door: 0.9, y0: KERB + 0.15 });
    TK.desk(world, bx, booth.z0 + 1.0, PI, 0xc8c4bc);
    const ctx = world.ctxAt(bx, P.gateZ);
    ctx.prop.box(P.inLane[0] - 0.3, KERB + 4.6, P.gateZ - 2, P.outLane[1] + 0.3, KERB + 4.9, P.gateZ + 6, VH.col(0x2a55a8), { bottom: true });
    for (const x of [P.inLane[0] - 0.4, P.outLane[1] + 0.2]) for (const z of [P.gateZ - 1.8, P.gateZ + 5.6]) WN.solid(world, ctx.prop, x, KERB, z, x + 0.2, KERB + 4.6, z + 0.2, 0x8e959c, null, 'pole', F().SOLID | F().SHOTS);
    ctx.screen.box(P.inLane[0], KERB + 4.58, P.gateZ - 1, P.outLane[1], KERB + 4.6, P.gateZ + 5, VH.col(0xfff6e0, 0.8));
    VH.Landmarks.sign(world, { x: bx, y: KERB + 5.3, z: P.gateZ - 2.05, yaw: PI, w: 8, h: 0.8, lines: ['GATEWAY LONG STAY · PAY ON EXIT'], style: 'brand', colors: { bg: ['#2a55a8', '#1d3f80'], fg: '#ffffff' } });
    world.interactables.push({ id: 'longstay_ticket', kind: 'longstayInfo', x: bx, y: KERB + 1, z: booth.z1 + 1.2, radius: 1.6, label: 'Talk to the attendant', what: 'attendant' });
    for (const [x, z] of [[P.island[0] + 0.6, P.gateZ + 6.5], [-1178, -963], [-1153.5, -963], [-1178, -1012]]) payMachine(world, x, z);
  }

  /** A pay-and-display machine: a grey cabinet with a lit screen, solid. */
  function payMachine(world, x, z) {
    const ctx = world.ctxAt(x, z);
    W().solid(world, ctx.prop, x - 0.35, KERB, z - 0.25, x + 0.35, KERB + 1.7, z + 0.25, 0x5b6168, null, 'metal', F().SOLID | F().SHOTS);
    ctx.screen.box(x - 0.2, KERB + 1.2, z + 0.25, x + 0.2, KERB + 1.45, z + 0.27, VH.col(0x8ad0ff, 1.0));
    ctx.prop.box(x - 0.4, KERB + 1.7, z - 0.3, x + 0.4, KERB + 1.82, z + 0.3, VH.col(0x2a55a8));
  }

  /**
   * The surface rows: modules of 17 m (a row of bays nosing north, a 7 m
   * aisle, a row nosing south) across each block, a tree in a planter every
   * ninth bay on the back-to-back lines, lamp columns along the aisles.
   */
  function buildLSRows(world) {
    const TK = T();
    const P = LS;
    P.bays = [];
    for (const B of [P.west, P.east]) {
      for (let m = 0; m < B.mods; m++) {
        const z0 = B.z0 + m * 17;
        for (const [zr, yaw] of [[z0, PI], [z0 + 12, 0]]) {
          let k = 0;
          for (let x = B.x0 + 1.3; x < B.x1 - 1.2; x += 2.6, k++) {
            TK.paint(world, x - 1.3, zr + 2.5, 0.06, 2.5, 0, 0xf2f2ee, KERB + 0.02);
            // A planter and a tree on the back-to-back line every ninth bay (not on the outer rows).
            const backLine = (yaw === 0 && m < B.mods - 1) || (yaw === PI && m > 0);
            if (backLine && k % 9 === 4) {
              const pz = yaw === 0 ? zr + 5 : zr;
              if (yaw === 0) {
                W().solid(world, world.ctxAt(x, pz).concrete, x - 1.1, KERB, pz - 1.6, x + 1.1, KERB + 0.45, pz + 1.6, 0xc8c4bc, null, 'kerb', F().SOLID | F().SHOTS);
                world.ctxAt(x, pz).grassTop.topRect(x - 0.95, pz - 1.45, x + 0.95, pz + 1.45, KERB + 0.46, VH.col(0x8a6a48), 2);
                // Trees and lamp columns take turns on the planters.
                if (k % 18 === 4) world.addProp('treeB', x, KERB + 0.45, pz, x * 0.1, 0.8);
                else world.addProp('streetlight', x, KERB + 0.45, pz, 0, 0.9);
              }
              continue;
            }
            P.bays.push({ x, z: zr + 2.5, yaw, y: KERB });
          }
          TK.paint(world, (B.x0 + B.x1) / 2, zr + (yaw === PI ? 0.05 : 4.95), (B.x1 - B.x0) / 2, 0.05, 0, 0xf2f2ee, KERB + 0.02);
        }
        // A row letter at the aisle's end.
        const letter = String.fromCharCode(65 + m + (B === P.east ? P.west.mods : 0));
        W().sign(world, { x: B.x0 + 0.8, y: KERB + 2.4, z: z0 + 8.5, yaw: B === P.east ? -PI / 2 : PI / 2, w: 0.9, h: 0.9, lines: [letter], style: 'info', posts: true, oneSided: true });
      }
    }
  }

  function buildShuttle(world) {
    const WN = W(), TK = T();
    const P = LS, B = P.bay, Sh = P.shelter;
    WN.pave(world, B.x0, B.z0, B.x1, B.z1, 0x9a9a9a, 'asphaltTop', KERB + 0.016);
    TK.paint(world, (B.x0 + B.x1) / 2, (B.z0 + B.z1) / 2, 2.2, 10, 0, 0xf2c61f, KERB + 0.022);
    TK.paint(world, (B.x0 + B.x1) / 2, (B.z0 + B.z1) / 2, 1.9, 9.7, 0, 0x9a9a9a, KERB + 0.024);
    WN.pave(world, Sh.x0 - 0.8, Sh.z0 - 2, Sh.x1 + 3, Sh.z1 + 2, 0xd8d4cc, 'plazaTop', KERB + 0.02);
    TK.bus(world, (B.x0 + B.x1) / 2, (B.z0 + B.z1) / 2, PI, { hex: 0xf2f2ee, stripe: 0x2a55a8, word: 'GATEWAY SHUTTLE' });
    // The shelter: a glass back, a roof, a bench, a timetable that glows.
    const ctx = world.ctxAt(Sh.x0, (Sh.z0 + Sh.z1) / 2);
    WN.solid(world, ctx.prop, Sh.x1 - 0.12, KERB, Sh.z0, Sh.x1, KERB + 2.5, Sh.z1, 0x9ec8d8, null, 'glass', F().ALL);
    for (const z of [Sh.z0, Sh.z1 - 0.12]) WN.solid(world, ctx.prop, Sh.x0 + 1.2, KERB, z, Sh.x1, KERB + 2.5, z + 0.12, 0x9ec8d8, null, 'glass', F().ALL);
    for (const z of [Sh.z0 + 0.1, (Sh.z0 + Sh.z1) / 2, Sh.z1 - 0.1]) WN.solid(world, ctx.prop, Sh.x0 + 0.2, KERB, z - 0.06, Sh.x0 + 0.32, KERB + 2.6, z + 0.06, 0x3a3f45, null, 'pole', F().SOLID | F().SHOTS);
    ctx.prop.box(Sh.x0 - 0.3, KERB + 2.6, Sh.z0 - 0.3, Sh.x1 + 0.2, KERB + 2.75, Sh.z1 + 0.3, VH.col(0x2a55a8), { bottom: true });
    world.physics.addBox(Sh.x0 - 0.3, KERB + 2.6, Sh.z0 - 0.3, Sh.x1 + 0.2, KERB + 2.75, Sh.z1 + 0.3, 'building', F().ALL);
    for (const z of [Sh.z0 + 3, Sh.z1 - 3]) world.addProp('bench', Sh.x1 - 0.7, KERB, z, -PI / 2, 1);
    ctx.screen.box(Sh.x1 - 0.14, KERB + 1.3, (Sh.z0 + Sh.z1) / 2 - 0.8, Sh.x1 - 0.13, KERB + 2.0, (Sh.z0 + Sh.z1) / 2 + 0.8, VH.col(0x8ad0ff, 1.0));
    VH.Landmarks.sign(world, { x: Sh.x0 - 0.32, y: KERB + 3.05, z: (Sh.z0 + Sh.z1) / 2, yaw: -PI / 2, w: 7, h: 0.6, lines: ['TERMINAL SHUTTLE · EVERY 10 MINUTES'], style: 'brand', colors: { bg: ['#2a55a8', '#1d3f80'], fg: '#ffffff' } });
    world.interactables.push({ id: 'longstay_shuttle', kind: 'longstayInfo', x: Sh.x0 + 1.2, y: KERB + 1, z: (Sh.z0 + Sh.z1) / 2, radius: 2, label: 'Read the shuttle timetable', what: 'timetable' });
    // Luggage trolleys in a bay by the shelter.
    for (let k = 0; k < 4; k++) {
      const z = Sh.z1 + 3 + k * 0.5;
      ctx.detail.box(Sh.x1 + 1.2, KERB + 0.15, z - 0.2, Sh.x1 + 2.2, KERB + 0.2, z + 0.2, VH.col(0x8e959c));
      ctx.detail.box(Sh.x1 + 2.1, KERB + 0.2, z - 0.25, Sh.x1 + 2.2, KERB + 1.0, z + 0.25, VH.col(0x8e959c));
      ctx.detail.box(Sh.x1 + 1.95, KERB + 1.0, z - 0.25, Sh.x1 + 2.2, KERB + 1.05, z + 0.25, VH.col(0x2a55a8)); // the handle
    }
    world.physics.addBox(Sh.x1 + 2.08, 0, Sh.z1 + 2.75, Sh.x1 + 2.22, KERB + 1.05, Sh.z1 + 4.75, 'metal', F().SOLID | F().SHOTS); // the frames (the bases are under the knee)
  }

  /** A sloped wall strip along a ramp side: from (ax, az) at base ya to (bx, bz) at base yb, h tall; stepped colliders. */
  function rampWall(world, ctx, ax, az, bx, bz, ya, yb, h, t, hex, floor) {
    const len = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az);
    const n = Math.max(2, Math.ceil(len / 3));
    for (let i = 0; i < n; i++) {
      const u0 = i / n, u1 = (i + 1) / n;
      const x = ax + (bx - ax) * (u0 + u1) / 2, z = az + (bz - az) * (u0 + u1) / 2;
      const y0 = ya + (yb - ya) * u0, y1 = ya + (yb - ya) * u1;
      const lo = floor === undefined ? 0 : floor;
      ctx.concrete.orientedBox(x, z, t / 2, len / n / 2 + 0.01, yaw, lo, Math.max(y0, y1) + h, VH.col(hex));
      world.physics.addOrientedBox(x, z, t / 2, len / n / 2 + 0.01, yaw, lo, Math.max(y0, y1) + h, 'wall', F().ALL);
    }
  }

  function buildMultiStorey(world) {
    const WN = W(), TK = T();
    const M = MS;
    const ctx = world.ctxAt((M.x0 + M.x1) / 2, (M.z0 + M.z1) / 2);
    const conc = 0xc8c4bc;
    const slab = (x0, z0, x1, z1, y) => {
      ctx.concrete.box(x0, y - M.slab, z0, x1, y, z1, VH.col(conc), { bottom: true });
      world.physics.addBox(x0, y - M.slab, z0, x1, y, z1, 'concrete', F().ALL);
      ctx.asphaltTop.topRect(x0, z0, x1, z1, y + 0.005, VH.col(0xb0b0b0), 6);
    };
    // Level 1 (a hole over ramp 1's lane) and the roof deck (a hole over ramp 2's lane).
    slab(M.x0, M.z0, M.x1, M.r1.z0, M.d1);
    slab(M.x0, M.r1.z0, M.r1.x0, M.z1, M.d1);
    slab(M.x0, M.z0, M.r2.x0, M.r2.z1, M.d2);
    slab(M.r2.x1, M.z0, M.x1, M.r2.z1, M.d2);
    slab(M.x0, M.r2.z1, M.x1, M.z1, M.d2);
    WN.pave(world, M.x0, M.z0, M.x1, M.z1, 0xa8a8a8, 'asphaltTop', KERB + 0.018);
    // Columns on a grid (between bays, clear of the lanes), up to the roof deck.
    for (let x = M.x0 + 10 + 7.8; x < M.x1 - 12; x += 7.8) {
      for (const z of [M.z0 + 6.2, -919, M.z1 - 6.2]) {
        ctx.concrete.box(x - 0.3, KERB, z - 0.3, x + 0.3, M.d2 - M.slab, z + 0.3, VH.col(0xb8b4ac));
        world.physics.addBox(x - 0.3, 0, z - 0.3, x + 0.3, M.d2, z + 0.3, 'concrete', F().ALL);
      }
    }
    for (const x of [M.x0 + 0.3, M.x1 - 0.3]) for (const z of [M.z0 + 0.3, -919, M.z1 - 0.3]) {
      ctx.concrete.box(x - 0.3, KERB, z - 0.3, x + 0.3, M.d2 - M.slab, z + 0.3, VH.col(0xb8b4ac));
      world.physics.addBox(x - 0.3, 0, z - 0.3, x + 0.3, M.d2, z + 0.3, 'concrete', F().ALL);
    }
    // Ramp 1: a solid wedge from the ground (east) up to level 1 (west), walls both sides.
    const R1 = M.r1, R2 = M.r2;
    S().profileRamp(world, ctx.concrete, R1.x1, (R1.z0 + R1.z1) / 2, -PI / 2, R1.z1 - R1.z0 - 0.3, [[0, KERB], [R1.x1 - R1.x0, M.d1]], 0xb0b0b0, { side: conc, tag: 'concrete' });
    rampWall(world, ctx, R1.x1, R1.z1 - 0.15, R1.x0, R1.z1 - 0.15, KERB, M.d1, 1.0, 0.3, conc);
    rampWall(world, ctx, R1.x1, R1.z0, R1.x0, R1.z0, KERB, M.d1, 1.0, 0.3, conc);
    // Ramp 2: a wedge from level 1 (west) up to the roof deck (east), standing on level 1.
    const hw2 = (R2.z1 - R2.z0) / 2 - 0.15, cz2 = (R2.z0 + R2.z1) / 2, len2 = R2.x1 - R2.x0;
    S().profileRamp(world, ctx.concrete, R2.x0, cz2, PI / 2, hw2 * 2, [[0, M.d1], [len2, M.d2]], 0xb0b0b0, { side: conc, tag: 'concrete', core: false });
    rampWall(world, ctx, R2.x0, R2.z0 + 0.15, R2.x1, R2.z0 + 0.15, M.d1, M.d2, 1.0, 0.3, conc, M.d1);
    rampWall(world, ctx, R2.x0, R2.z1, R2.x1, R2.z1, M.d1, M.d2, 1.0, 0.3, conc, M.d1);
    // Parapets: level 1's edges (not where ramp 2 starts or the stairs come in), the roof's edges, and the holes' edges.
    const wall = (x0, z0, x1, z1, y) => {
      ctx.concrete.box(x0, y, z0, x1, y + 1.05, z1, VH.col(conc));
      world.physics.addBox(x0, y, z0, x1, y + 1.05, z1, 'wall', F().ALL);
    };
    const t = 0.25, sw = M.stair;
    const L1 = { z0: -906, z1: -904 }, L2 = { z0: -919.4, z1: -917 }; // where the stair landings meet each level
    for (const [y, L] of [[M.d1, L1], [M.d2, L2]]) {
      wall(M.x0, M.z0, M.x1, M.z0 + t, y);
      wall(M.x1 - t, M.z0, M.x1, y === M.d1 ? R1.z0 : M.z1, y);
      wall(M.x0, M.z0, M.x0 + t, L.z0, y);
      wall(M.x0, L.z1, M.x0 + t, M.z1, y);
    }
    wall(M.x0, M.z1 - t, R1.x0, M.z1, M.d1);
    wall(R1.x0, R1.z0 - t, M.x1, R1.z0, M.d1); // the edge of level 1 over ramp 1
    wall(M.x0, M.z1 - t, M.x1, M.z1, M.d2);
    wall(R2.x0, R2.z1, R2.x1, R2.z1 + t, M.d2); // the roof's edge over ramp 2
    // The stairs at the west end: one flight up to level 1, a landing, a second flight to the roof.
    WN.stairs(world, ctx.concrete, sw.x, -893, 'n', 11, sw.w, KERB, M.d1, conc, { railHex: 0x3a3f45 });
    WN.deck(world, ctx.concrete, sw.x - 0.9, L1.z0, M.x0, L1.z1, M.d1, conc, 'concrete', 0.3);
    WN.stairs(world, ctx.concrete, sw.x, L1.z0, 'n', 11, sw.w, M.d1, M.d2, conc, { railHex: 0x3a3f45 });
    ctx.concrete.box(sw.x - sw.w / 2 - 0.08, 0, L1.z0 - 11, sw.x + sw.w / 2 + 0.08, M.d1, L1.z0, VH.col(0xb8b4ac)); // the wall under the upper flight (its collider is the flight's own)
    WN.deck(world, ctx.concrete, sw.x - 0.9, L2.z0, M.x0, L2.z1, M.d2, conc, 'concrete', 0.3);
    // Landing rails (open where a flight arrives or leaves: the west half of each landing's ends).
    const ex = sw.x + sw.w / 2;
    VH.Landmarks.railing(world, ctx, sw.x - 0.9, L1.z0, sw.x - 0.9, L1.z1, M.d1, { color: 0x3a3f45 });
    VH.Landmarks.railing(world, ctx, ex, L1.z0, M.x0, L1.z0, M.d1, { color: 0x3a3f45 });
    VH.Landmarks.railing(world, ctx, ex, L1.z1, M.x0, L1.z1, M.d1, { color: 0x3a3f45 });
    VH.Landmarks.railing(world, ctx, sw.x - 0.9, L2.z0, sw.x - 0.9, L2.z1, M.d2, { color: 0x3a3f45 });
    VH.Landmarks.railing(world, ctx, sw.x - 0.9, L2.z0, M.x0, L2.z0, M.d2, { color: 0x3a3f45 });
    VH.Landmarks.railing(world, ctx, ex, L2.z1, M.x0, L2.z1, M.d2, { color: 0x3a3f45 });
    // Under-deck strip lights (they glow at night), the level signs, lamps on the roof.
    for (let x = M.x0 + 8; x < M.x1 - 4; x += 12) for (const z of [-929, -909]) {
      for (const y of [M.d1 - M.slab - 0.02, M.d2 - M.slab - 0.02]) ctx.screen.box(x - 1.2, y - 0.04, z - 0.08, x + 1.2, y, z + 0.08, VH.col(0xfff6e0, 1.2));
    }
    for (let x = M.x0 + 14; x < M.x1 - 8; x += 26) for (const z of [-929, -909]) world.addProp('streetlight', x, M.d2, z, 0, 0.8);
    VH.Landmarks.sign(world, { x: R1.x1 + 0.2, y: KERB + 2.4, z: (R1.z0 + R1.z1) / 2, yaw: PI / 2, w: 3, h: 0.6, lines: ['UP ↑ LEVEL 1 · ROOF'], style: 'info' });
    VH.Landmarks.sign(world, { x: M.x1 + 0.05, y: M.d2 + 1.6, z: (M.z0 + M.z1) / 2, yaw: PI / 2, w: 10, h: 1.2, lines: ['LONG STAY MULTI-STOREY'], style: 'brand', colors: { bg: ['#2a55a8', '#1d3f80'], fg: '#ffffff' } });
    // The bays on each level: four rows across the middle, 26 bays long.
    M.bays = [];
    for (const [y, lvl] of [[KERB, 0], [M.d1, 1], [M.d2, 2]]) {
      for (const [z0, yaw] of [[-938, PI], [-925, 0], [-918, PI], [-905, 0]]) {
        for (let x = M.x0 + 10 + 1.3; x < M.x1 - 12; x += 2.6) {
          ctx.marks.box(x - 1.33, y + 0.006, z0, x - 1.27, y + 0.02, z0 + 5, VH.col(0xf2f2ee)); // solidity: passable (paint)
          M.bays.push({ x, z: z0 + 2.5, yaw, y: y, lvl });
        }
      }
    }
  }

  /** The EV row in the south-east: charging posts with lit screens along a row of bays, a help point. */
  function buildEV(world) {
    const WN = W(), TK = T();
    const E = LS.ev;
    const z = E.z0 + 5;
    LS.evBays = [];
    for (let x = E.x0 + 1.3; x < E.x1 - 1.2; x += 2.6) {
      TK.paint(world, x - 1.3, z - 2.5, 0.06, 2.5, 0, 0x2a7a3a, KERB + 0.02);
      TK.paint(world, x, z - 2.5, 0.9, 2.2, 0, 0x2a7a3a, KERB + 0.018);
      LS.evBays.push({ x, z: z - 2.5, yaw: PI, y: KERB });
      if (Math.round((x - E.x0) / 2.6) % 2) continue;
      const c = world.ctxAt(x + 1.3, z - 5.6);
      WN.solid(world, c.prop, x + 1.1, KERB, E.z0 - 0.5, x + 1.5, KERB + 1.6, E.z0 - 0.1, 0xf2f2ee, null, 'metal', F().SOLID | F().SHOTS);
      c.screen.box(x + 1.15, KERB + 1.1, E.z0 - 0.08, x + 1.45, KERB + 1.35, E.z0 - 0.06, VH.col(0x6ae88a, 1.2));
    }
    WN.sign(world, { x: E.x0 + 3, y: KERB + 2.6, z: E.z0 - 1.2, yaw: 0, w: 3.6, h: 0.8, lines: ['EV CHARGING', 'Plug in, then pay at the post'], style: 'brand', colors: { bg: ['#2a7a3a', '#1f5a2a'], fg: '#ffffff' }, posts: true });
    // The help point: a little office with a canopy and benches.
    const hp = { x0: E.x0 + 30, x1: E.x0 + 38, z0: E.z0 + 12, z1: E.z0 + 18 };
    WN.pave(world, hp.x0 - 6, E.z0 + 10, hp.x1 + 20, E.z1 - 0.6, 0xd8d4cc, 'plazaTop', KERB + 0.02);
    TK.cabin(world, hp, 'n', { h: 2.8, wall: 0xf2f2ee, roof: 0x2a55a8, door: 1.0 });
    TK.desk(world, (hp.x0 + hp.x1) / 2, hp.z1 - 1.2, 0, 0xc8c4bc);
    VH.Landmarks.sign(world, { x: (hp.x0 + hp.x1) / 2, y: KERB + 3.2, z: hp.z0 - 0.18, yaw: PI, w: 5, h: 0.6, lines: ['HELP POINT · LOST PROPERTY'], style: 'info' });
    for (const x of [hp.x1 + 5, hp.x1 + 11, hp.x1 + 17]) world.addProp('bench', x, KERB, hp.z1 - 2, PI, 1);
    world.addProp('bin', hp.x0 - 2.5, KERB, hp.z0 - 1, 0, 1);
    for (const x of [hp.x0 - 4, hp.x1 + 19]) world.addProp('streetlight', x, KERB, E.z0 + 13, 0, 0.8);
  }

  /** The long stay's shells: on the surface rows (some on spots), every level of the multi-storey, the EV row. */
  function buildLSShells(world) {
    const WN = W(), TK = T();
    const set = TK.shells('longstay_parking');
    let seed = 200;
    for (const b of LS.bays) {
      seed++;
      if ((seed * 11) % 10 < 3) continue; // about seven bays in ten are taken
      set.add(b.x, b.z, b.yaw, { seed, spot: (seed * 7) % 4 === 0 ? WN.parkedSpot(b.x, b.z, b.yaw, seed) : null });
    }
    for (const b of MS.bays) {
      seed++;
      if ((seed * 13) % 10 < (b.lvl === 2 ? 5 : 3)) continue;
      // Real cars only on the roof deck (a spawned car stands on the highest surface).
      set.add(b.x, b.z, b.yaw, { seed, y: b.y, spot: b.lvl === 2 && (seed * 7) % 4 === 0 ? WN.parkedSpot(b.x, b.z, b.yaw, seed) : null });
    }
    for (const b of LS.evBays) {
      seed++;
      if ((seed * 7) % 10 < 5) continue;
      set.add(b.x, b.z, b.yaw, { seed, shape: 'hatch' });
    }
    set.build(world);
  }

  // ------------------------------------------------------- Gateway Cargo Terminal
  // The plot (-1043..-857, -1063..-877): College Road north (the gate),
  // Freight Road south (the lorries' way out), Dustbowl Lane west, Juniper
  // Avenue east. The warehouse and its docks in the west, the container
  // stacks in the east, the spine road between them; the lorry park, the
  // weighbridge, the drivers' café and the fuel island in the south.
  const CG = {
    x0: -1043, x1: -857, z0: -1063, z1: -877, edge: 1.6,
    inLane: [-936, -929], island: [-929, -925], outLane: [-925, -918], // the spine road's lanes
    gateZ: -1053, southGateZ: -886,
    wh: { x0: -1032, x1: -946, z0: -1034, z1: -990, h: 11.5 },
    bayX: -962, // the walk-in bay at the warehouse's east end: x -962..-946
    door: { x: -954, w: 5.2, h: 5 }, // its open roller door (level access) in the south wall
    docks: [-1026, -1017, -1008, -999, -990, -981, -972],
    office: { x0: -1038, x1: -1014, z0: -1058.5, z1: -1048.5 },
    staff: { x0: -1009, x1: -942, z0: -1059.5 },
    stackX: [-913, -894, -875], stackZ: [-1057, -1012, -967, -922], // container blocks: 4 rows wide, 3 long
    lorries: { x0: -1036, n: 12 },
    weigh: { x0: -986, x1: -968, z0: -945, z1: -941.5 },
    cafe: { x0: -980, x1: -964, z0: -927, z1: -917 },
    fuel: { x0: -957, x1: -943, z0: -948, z1: -934 },
  };
  const CGREEN = 0x1f6e5a, CORANGE = 0xf28a1c;
  const CG_COLOURS = [0xb8442c, 0x2a5a8a, 0x1f6e5a, 0xd8a028, 0x8a8f95, 0x6a2a3a, 0xc8c2b0, 0x3c6e8a, 0xe06a1c, 0x30503a];

  function buildCargo(world) {
    const WN = W(), TK = T();
    const P = CG, e = P.edge;
    // The ground: a concrete yard over the plot, the spine road in tarmac with its centre line.
    WN.pave(world, P.x0 + e, P.z0 + e, P.x1 - e, P.z1 - e, 0xbab6ae, 'asphaltTop', KERB + 0.012);
    WN.pave(world, P.inLane[0], P.z0 + e, P.outLane[1], P.z1 - e, 0x8e8e8e, 'asphaltTop', KERB + 0.016);
    for (let z = P.z0 + 14; z < P.z1 - 10; z += 6) TK.paint(world, (P.island[0] + P.island[1]) / 2, z, 0.08, 1.6, 0, 0xf2f2ee, KERB + 0.02);
    for (const [z0, z1] of [[P.gateZ - 3, P.gateZ + 7], [P.southGateZ - 7, P.southGateZ + 3]]) {
      WN.solid(world, world.ctxAt(P.island[0], z0).concrete, P.island[0], KERB, z0, P.island[1], KERB + 0.15, z1, 0xc8c4bc, null, 'kerb', F().SOLID);
    }
    // The security fence round the plot, open at the two gates and the visitors' gate by the office.
    const fx0 = P.x0 + e + 0.4, fx1 = P.x1 - e - 0.4, fz0 = P.z0 + e + 0.4, fz1 = P.z1 - e - 0.4;
    const gate = [P.inLane[0] - 1, P.outLane[1] + 1];
    WN.fence(world, fx0, fz0, fx1, fz0, [gate, [-1012.5, -1010.5]], 'chain', 2.4);
    WN.fence(world, fx0, fz1, fx1, fz1, [gate], 'chain', 2.4);
    WN.fence(world, fx0, fz0, fx0, fz1, [], 'chain', 2.4);
    WN.fence(world, fx1, fz0, fx1, fz1, [], 'chain', 2.4);
    buildCGGates(world);
    buildWarehouse(world);
    buildCGBay(world);
    buildCGOffice(world);
    buildStacks(world);
    buildCGLorries(world);
    buildCGSouth(world);
    // Floodlights over the yard, the docks and the container lanes.
    for (const [x, z, face] of [[-1030, -957, PI], [-995, -957, PI], [-960, -957, PI], [-1039, -925, PI / 2], [-940, -905, -PI / 2], [-916, -1016, PI / 2], [-916, -971, PI / 2], [-916, -926, PI / 2], [-897.5, -1060, 0], [-878.5, -882, PI]]) TK.floodMast(world, x, z, 14, face, 18, 3);
    WN.sign(world, { x: P.inLane[0] - 7, y: KERB + 3.6, z: P.z0 + 3.0, yaw: PI, w: 8, h: 2.2, lines: ['GATEWAY CARGO TERMINAL', 'Airfreight · Containers · Bonded warehouse'], style: 'brand', colors: { bg: ['#1f6e5a', '#16503f'], fg: '#ffffff' }, posts: true });
    WN.sign(world, { x: P.outLane[1] + 4, y: KERB + 2.4, z: P.z1 - 3.0, yaw: 0, w: 4.4, h: 1.2, lines: ['GATEWAY CARGO', 'Lorries in and out · Report to the gatehouse'], style: 'road', posts: true });
  }

  function buildCGGates(world) {
    const WN = W(), TK = T();
    const P = CG;
    const inW = P.inLane[1] - P.inLane[0] - 0.4, outW = P.outLane[1] - P.outLane[0] - 0.4;
    TK.liftBarrier(world, P.island[0] - 0.4, P.gateZ - 2, PI, inW);
    TK.liftBarrier(world, P.island[1] + 0.4, P.gateZ + 5, 0, outW);
    TK.liftBarrier(world, P.island[0] - 0.4, P.southGateZ - 5, PI, inW);
    TK.liftBarrier(world, P.island[1] + 0.4, P.southGateZ + 2, 0, outW);
    // The gatehouse on the north island (walk in at its south door) under a canopy over both lanes.
    const bx = (P.island[0] + P.island[1]) / 2;
    const gh = { x0: bx - 1.7, x1: bx + 1.7, z0: P.gateZ - 0.5, z1: P.gateZ + 3.5 };
    TK.cabin(world, gh, 's', { h: 2.6, wall: 0xe8e4da, roof: CGREEN, door: 0.9, y0: KERB + 0.15 });
    TK.desk(world, bx, gh.z0 + 0.9, PI, 0xc8c4bc);
    const ctx = world.ctxAt(bx, P.gateZ);
    ctx.prop.box(P.inLane[0] - 0.3, KERB + 5.2, P.gateZ - 3, P.outLane[1] + 0.3, KERB + 5.5, P.gateZ + 7, VH.col(CGREEN), { bottom: true });
    for (const x of [P.inLane[0] - 0.4, P.outLane[1] + 0.2]) for (const z of [P.gateZ - 2.8, P.gateZ + 6.6]) WN.solid(world, ctx.prop, x, KERB, z, x + 0.2, KERB + 5.2, z + 0.2, 0x8e959c, null, 'pole', F().SOLID | F().SHOTS);
    ctx.screen.box(P.inLane[0], KERB + 5.18, P.gateZ - 2, P.outLane[1], KERB + 5.2, P.gateZ + 6, VH.col(0xfff6e0, 0.8));
    VH.Landmarks.sign(world, { x: bx, y: KERB + 5.9, z: P.gateZ - 3.05, yaw: PI, w: 9.5, h: 0.8, lines: ['GATEWAY CARGO · ALL VEHICLES STOP'], style: 'brand', colors: { bg: ['#1f6e5a', '#16503f'], fg: '#ffffff' } });
    WN.sign(world, { x: P.inLane[0] - 1.2, y: KERB + 1.9, z: P.gateZ - 4.5, yaw: PI, w: 1.6, h: 1.0, lines: ['STOP', 'Show your papers'], style: 'info', posts: true });
    world.interactables.push({ id: 'cargo_gate', kind: 'cargoInfo', x: bx, y: KERB + 1, z: gh.z1 + 1.2, radius: 1.6, label: 'Talk to the security guard', what: 'guard' });
    // The south gate: barriers and a sign.
    WN.sign(world, { x: P.outLane[1] + 1.4, y: KERB + 2.2, z: P.southGateZ + 4.5, yaw: 0, w: 2.6, h: 0.9, lines: ['WAY OUT', 'Freight Road'], style: 'info', posts: true });
  }

  /** The warehouse: a big closed block with seven loading docks on its south side; its east end is the walk-in bay. */
  function buildWarehouse(world) {
    const WN = W(), S0 = S();
    const H = CG.wh, y0 = KERB, top = y0 + H.h, bx = CG.bayX, D = CG.door;
    const wallHex = 0xc4c9ce;
    WN.building(world, H.x0, H.z0, bx, H.z1, H.h, { wall: wallHex, roof: 0x8d8a84, style: 0, parapet: false, gravel: false, sides: { e: 'blank' } });
    const c2 = world.ctxAt((bx + H.x1) / 2, (H.z0 + H.z1) / 2);
    const wcol = VH.col(wallHex), lcol = VH.col(0xe2e2dc);
    // The bay's walls: the outside drawn like the warehouse, a pale lining inside (lit, not in the roof's shadow), one collider each.
    const bayWall = (x0, z0, x1, z1, ya, yb, inner) => {
      c2.b.box(x0, ya, z0, x1, yb, z1, wcol);
      const L = { n: [x0, z0 - 0.04, x1, z0], s: [x0, z1, x1, z1 + 0.04], w: [x0 - 0.04, z0, x0, z1], e: [x1, z0, x1 + 0.04, z1] }[inner];
      c2.interior.box(L[0], ya, L[1], L[2], Math.min(yb, top - 0.35), L[3], lcol);
      world.physics.addBox(Math.min(x0, L[0]), ya <= y0 + 0.01 ? 0 : ya, Math.min(z0, L[1]), Math.max(x1, L[2]), yb, Math.max(z1, L[3]), 'building', F().ALL);
    };
    bayWall(bx, H.z0, H.x1, H.z0 + 0.3, y0, top, 's');
    bayWall(H.x1 - 0.3, H.z0 + 0.3, H.x1, H.z1, y0, top, 'w');
    bayWall(bx, H.z1 - 0.3, D.x - D.w / 2, H.z1, y0, top, 'n');
    bayWall(D.x + D.w / 2, H.z1 - 0.3, H.x1 - 0.3, H.z1, y0, top, 'n');
    bayWall(D.x - D.w / 2, H.z1 - 0.3, D.x + D.w / 2, H.z1, y0 + D.h, top, 'n');
    c2.interior.box(bx, y0, H.z0 + 0.3, bx + 0.04, top - 0.35, H.z1 - 0.3, lcol); // the lining on the closed part's end wall
    world.physics.addBox(bx, 0, H.z0 + 0.3, bx + 0.04, top - 0.35, H.z1 - 0.3, 'building', F().ALL);
    // The bay's roof (its underside lit), the parapet and a green band round the whole warehouse.
    c2.b.box(bx, top - 0.35, H.z0, H.x1, top, H.z1, VH.col(0x8d8a84), { bottom: true });
    c2.interior.box(bx + 0.04, top - 0.37, H.z0 + 0.3, H.x1 - 0.3, top - 0.35, H.z1 - 0.3, VH.col(0xeeeeea), { bottom: true });
    world.physics.addBox(bx, top - 0.35, H.z0, H.x1, top, H.z1, 'building', F().ALL);
    const ctx = world.ctxAt((H.x0 + H.x1) / 2, (H.z0 + H.z1) / 2);
    const pc = VH.colMul(wcol, 0.85);
    for (const [x0, z0, x1, z1] of [[H.x0, H.z0, H.x1, H.z0 + 0.3], [H.x0, H.z1 - 0.3, H.x1, H.z1], [H.x0, H.z0, H.x0 + 0.3, H.z1], [H.x1 - 0.3, H.z0, H.x1, H.z1]]) {
      ctx.b.box(x0, top, z0, x1, top + 0.8, z1, pc);
      world.physics.addBox(x0, top, z0, x1, top + 0.8, z1, 'building', F().ALL);
    }
    const band = VH.col(CGREEN);
    ctx.prop.box(H.x0, top - 1.6, H.z0 - 0.05, H.x1, top - 0.7, H.z0, band);
    ctx.prop.box(H.x0, top - 1.6, H.z1, H.x1, top - 0.7, H.z1 + 0.05, band);
    ctx.prop.box(H.x0 - 0.05, top - 1.6, H.z0, H.x0, top - 0.7, H.z1, band);
    ctx.prop.box(H.x1, top - 1.6, H.z0, H.x1 + 0.05, top - 0.7, H.z1, band);
    // Roof lights (they glow at night) and a few vents on the closed part's roof.
    for (let x = H.x0 + 6; x < bx - 4; x += 12) {
      ctx.screen.box(x - 1.5, top + 0.01, H.z0 + 10, x + 1.5, top + 0.12, H.z1 - 10, VH.col(0xcfe6f0, 0.35));
      ctx.prop.box(x + 3, top, (H.z0 + H.z1) / 2 - 0.6, x + 4.2, top + 1.0, (H.z0 + H.z1) / 2 + 0.6, VH.col(0x8e959c));
    }
    VH.Landmarks.sign(world, { x: H.x1 + 0.06, y: top - 3.4, z: (H.z0 + H.z1) / 2, yaw: PI / 2, w: 26, h: 2.8, lines: ['GATEWAY CARGO TERMINAL'], style: 'brand', colors: { bg: ['#1f6e5a', '#16503f'], fg: '#ffffff' } });
    VH.Landmarks.sign(world, { x: (H.x0 + H.x1) / 2 - 8, y: top - 3.4, z: H.z0 - 0.06, yaw: PI, w: 30, h: 2.8, lines: ['GATEWAY CARGO'], style: 'brand', colors: { bg: ['#1f6e5a', '#16503f'], fg: '#ffffff' } });
    // The docks: a closed roller door at dock height in a rubber shelter, bumpers, a dock light and its number; guide lines on the yard.
    for (let i = 0; i < CG.docks.length; i++) {
      const x = CG.docks[i], z = H.z1;
      const c = world.ctxAt(x, z);
      c.prop.box(x - 1.5, y0 + 1.2, z, x + 1.5, y0 + 4.4, z + 0.05, VH.col(0xb8bec4));
      for (let y = y0 + 1.5; y < y0 + 4.3; y += 0.32) c.detail.box(x - 1.5, y, z + 0.05, x + 1.5, y + 0.04, z + 0.07, VH.col(0x8e959c));
      S0.air(world, c.prop, x - 1.95, y0 + 1.0, z, x - 1.5, y0 + 4.85, z + 0.6, 0x1f1f22, 'rubber', F().ALL);
      S0.air(world, c.prop, x + 1.5, y0 + 1.0, z, x + 1.95, y0 + 4.85, z + 0.6, 0x1f1f22, 'rubber', F().ALL);
      S0.air(world, c.prop, x - 1.5, y0 + 4.4, z, x + 1.5, y0 + 4.85, z + 0.6, 0x1f1f22, 'rubber', F().ALL);
      for (const s of [-1, 1]) S0.air(world, c.prop, x + s * 1.3 - 0.15, y0 + 0.7, z, x + s * 1.3 + 0.15, y0 + 1.15, z + 0.25, 0x17181a, 'rubber', F().SOLID | F().SHOTS);
      c.detail.box(x + 2.2, y0 + 5.0, z, x + 2.3, y0 + 5.1, z + 0.8, VH.col(0x3a3f45));
      c.screen.box(x + 2.1, y0 + 4.8, z + 0.7, x + 2.4, y0 + 5.0, z + 0.9, VH.col(0xfff4d8, 1.6));
      VH.Landmarks.sign(world, { x, y: y0 + 5.35, z: z + 0.04, yaw: 0, w: 1.6, h: 0.5, lines: ['DOCK ' + (i + 1)], style: 'info' });
      for (const s of [-1, 1]) T().paint(world, x + s * 1.9, z + 9, 0.07, 8.5, 0, 0xf2c61f, KERB + 0.02);
    }
  }

  /**
   * A run of pallet racking along z (x0..x1 deep): blue uprights, orange
   * beams, a pallet of goods in every slot of three levels; one collider.
   */
  function rackZ(world, surf, x0, x1, z0, z1, seed) {
    const top = KERB + 6.2;
    const up = VH.col(0x2a55a8), beamC = VH.col(CORANGE), pal = VH.col(0x9a7a50);
    const GOODS = [0xc8a46a, 0xd8dce0, 0xb88a52, 0x6a8ab0, 0xe8e2d0, 0x8aa86a];
    const n = Math.max(1, Math.round((z1 - z0) / 2.7));
    const bay = (z1 - z0) / n;
    for (let i = 0; i <= n; i++) {
      const z = z0 + i * bay;
      for (const x of [x0, x1 - 0.08]) surf.box(x, KERB, Math.max(z0, z - 0.05), x + 0.08, top, Math.min(z1, z + 0.05), up);
    }
    for (const [ly, gh] of [[0.1, 1.62], [2.15, 1.5], [4.2, 1.2]]) {
      const y = KERB + ly;
      for (const x of [x0, x1 - 0.08]) surf.box(x, y, z0, x + 0.08, y + 0.12, z1, beamC);
      for (let i = 0; i < n; i++) {
        const za = z0 + i * bay + 0.05, zm = z0 + (i + 0.5) * bay, zb = z0 + (i + 1) * bay - 0.05;
        for (const [pa, pb, k] of [[za, zm, 0], [zm, zb, 1]]) {
          const g = GOODS[(seed + i * 3 + k * 5 + Math.round(ly * 7)) % GOODS.length];
          surf.box(x0 + 0.08, y + 0.12, pa, x1 - 0.08, y + 0.27, pb, pal);
          surf.box(x0 + 0.12, y + 0.27, pa + 0.03, x1 - 0.12, y + 0.27 + gh - ((i + k + seed) % 3) * (ly > 1 ? 0.25 : 0), pb - 0.03, VH.col(g));
        }
      }
    }
    world.physics.addBox(x0, 0, z0, x1, top, z1, 'shelf', F().ALL);
  }

  /** A pallet stack (goods on pallets, shrink-wrapped), solid: people climb onto it. */
  function palletStack(world, surf, x, z, yaw, layers, hex) {
    const pal = VH.col(0x9a7a50);
    let y = KERB;
    for (let k = 0; k < layers; k++) {
      surf.orientedBox(x, z, 0.6, 0.5, yaw, y, y + 0.15, pal);
      surf.orientedBox(x, z, 0.56, 0.46, yaw, y + 0.15, y + 0.95, VH.col(hex || 0xc8a46a));
      y += 0.95;
    }
    world.physics.addOrientedBox(x, z, 0.6, 0.5, yaw, 0, y, 'crate', F().ALL);
    return y;
  }

  /** The walk-in bay: the racking, pallets, a forklift, the goods-in desk, lights. */
  function buildCGBay(world) {
    const TK = T();
    const H = CG.wh, bx = CG.bayX, D = CG.door, y0 = KERB, top = y0 + H.h;
    const c = world.ctxAt((bx + H.x1) / 2, (H.z0 + H.z1) / 2);
    const li = c.interior;
    li.topRect(bx + 0.04, H.z0 + 0.34, H.x1 - 0.34, H.z1 - 0.34, y0 + 0.05, VH.col(0xa8a8a2)); // over the yard's tarmac
    // Walkway lines and the forklift aisle.
    for (const x of [bx + 2.6, H.x1 - 2.6]) li.box(x - 0.06, y0 + 0.055, H.z0 + 2.2, x + 0.06, y0 + 0.065, H.z1 - 1, VH.col(0xf2c61f)); // solidity: passable (paint)
    rackZ(world, li, bx + 0.1, bx + 1.4, H.z0 + 2.2, H.z1 - 5, 3);
    rackZ(world, li, H.x1 - 1.64, H.x1 - 0.34, H.z0 + 2.2, H.z1 - 7, 8);
    // The back rack across the north end (along x).
    {
      const z0 = H.z0 + 0.34, z1 = H.z0 + 1.6, xa = bx + 3, xb = H.x1 - 3;
      const tp = y0 + 6.2;
      for (let x = xa; x <= xb + 0.01; x += (xb - xa) / 4) for (const z of [z0, z1 - 0.08]) li.box(x - 0.05, y0, z, x + 0.05, tp, z + 0.08, VH.col(0x2a55a8));
      for (const ly of [0.1, 2.15, 4.2]) {
        for (const z of [z0, z1 - 0.08]) li.box(xa, y0 + ly, z, xb, y0 + ly + 0.12, z + 0.08, VH.col(CORANGE));
        let k = Math.round(ly);
        for (let x = xa + 0.05; x < xb - 0.5; x += 1.25, k++) {
          li.box(x, y0 + ly + 0.12, z0 + 0.08, x + 1.2, y0 + ly + 0.27, z1 - 0.08, VH.col(0x9a7a50));
          li.box(x + 0.03, y0 + ly + 0.27, z0 + 0.12, x + 1.17, y0 + ly + 1.75, z1 - 0.12, VH.col([0xc8a46a, 0xd8dce0, 0x6a8ab0][k % 3]));
        }
      }
      world.physics.addBox(xa - 0.05, 0, z0, xb + 0.05, tp, z1, 'shelf', F().ALL);
    }
    // Pallets waiting by the door, a forklift in the aisle, a pallet truck.
    palletStack(world, li, bx + 4.2, H.z1 - 3.2, 0, 2, 0xd8dce0);
    palletStack(world, li, bx + 5.6, H.z1 - 3.2, 0, 1, 0xc8a46a);
    palletStack(world, li, bx + 4.2, H.z1 - 4.4, 0, 1, 0x6a8ab0);
    TK.forklift(world, (bx + H.x1) / 2 - 1, H.z0 + 12, PI, 0xe8b21c, 1.2);
    palletStack(world, li, (bx + H.x1) / 2 - 1, H.z0 + 10.2, 0, 1, 0xc8a46a);
    // The goods-in desk by the door, and its sign.
    TK.desk(world, H.x1 - 3.4, H.z1 - 3.2, -PI / 2, 0xc8c4bc);
    VH.Landmarks.sign(world, { x: H.x1 - 0.36, y: y0 + 2.6, z: H.z1 - 3.2, yaw: -PI / 2, w: 2.4, h: 0.5, lines: ['GOODS IN'], style: 'info' });
    // Strip lights under the roof.
    for (let z = H.z0 + 4; z < H.z1 - 2; z += 6) for (const x of [bx + 4, H.x1 - 4]) c.screen.box(x - 0.12, top - 0.6, z - 1.2, x + 0.12, top - 0.55, z + 1.2, VH.col(0xfff6e0, 1.3));
    // Outside: the rolled-up door's drum over the opening, yellow bollards each side, the bay's sign.
    const o = world.ctxAt(D.x, H.z1);
    o.prop.box(D.x - D.w / 2 - 0.2, y0 + D.h, H.z1, D.x + D.w / 2 + 0.2, y0 + D.h + 0.7, H.z1 + 0.55, VH.col(0x8e959c));
    o.prop.box(D.x - D.w / 2 - 0.08, y0, H.z1, D.x - D.w / 2, y0 + D.h, H.z1 + 0.12, VH.col(0x3a3f45)); // solidity: passable (the door frame, against the wall's end)
    o.prop.box(D.x + D.w / 2, y0, H.z1, D.x + D.w / 2 + 0.08, y0 + D.h, H.z1 + 0.12, VH.col(0x3a3f45)); // solidity: passable (the door frame, against the wall's end)
    for (const s of [-1, 1]) {
      const px = D.x + s * (D.w / 2 + 0.6);
      S().drum(world, o.prop, px, KERB, H.z1 + 0.6, 0.12, 1.1, 8, 0xf2c61f, 'pole', F().SOLID | F().SHOTS);
    }
    VH.Landmarks.sign(world, { x: D.x, y: y0 + D.h + 1.1, z: H.z1 + 0.04, yaw: 0, w: 4.4, h: 0.6, lines: ['BAY 8 · LEVEL ACCESS'], style: 'info' });
    T().paint(world, D.x, H.z1 + 4, D.w / 2, 3.5, 0, 0xf2c61f, KERB + 0.018);
    T().paint(world, D.x, H.z1 + 4, D.w / 2 - 0.2, 3.3, 0, 0xbab6ae, KERB + 0.02);
  }

  /** The office (walk in from the car park: reception desk, desks, the arrivals board) and the staff car park. */
  function buildCGOffice(world) {
    const WN = W(), TK = T();
    const O = CG.office, Sf = CG.staff;
    TK.cabin(world, O, 's', { h: 3.2, wall: 0xf2f2ee, roof: CGREEN, door: 1.4, at: O.x1 - 5 });
    for (const [x, z, yaw] of [[O.x0 + 3, O.z0 + 2, 0], [O.x0 + 7, O.z0 + 2, 0], [O.x0 + 11, O.z0 + 2, 0], [O.x0 + 3, O.z0 + 6.5, PI], [O.x0 + 7, O.z0 + 6.5, PI]]) TK.desk(world, x, z, yaw, 0x8a6a48);
    // The reception counter just inside the door.
    const ctx = world.ctxAt(O.x1 - 5, O.z1 - 3);
    W().solid(world, ctx.interior, O.x1 - 7.5, KERB, O.z1 - 4.2, O.x1 - 2.5, KERB + 1.1, O.z1 - 3.6, 0x1f6e5a, null, 'furniture', F().SOLID | F().SHOTS);
    ctx.interior.box(O.x1 - 7.6, KERB + 1.1, O.z1 - 4.3, O.x1 - 2.4, KERB + 1.16, O.z1 - 3.5, VH.col(0xe8e4da));
    // The arrivals board on the east wall (it glows).
    ctx.screen.box(O.x1 - 0.2, KERB + 1.2, O.z0 + 2, O.x1 - 0.17, KERB + 2.4, O.z0 + 5, VH.col(0x2a3a4a, 1.0));
    world.interactables.push({ id: 'cargo_board', kind: 'cargoInfo', x: O.x1 - 1.2, y: KERB + 1, z: O.z0 + 3.5, radius: 1.6, label: 'Read the arrivals board', what: 'board' });
    VH.Landmarks.sign(world, { x: O.x1 - 5, y: KERB + 3.75, z: O.z1 + 0.2, yaw: 0, w: 7, h: 0.7, lines: ['GATEWAY CARGO · OFFICE · RECEPTION'], style: 'brand', colors: { bg: ['#1f6e5a', '#16503f'], fg: '#ffffff' } });
    WN.pave(world, O.x0, O.z1, O.x1 + 2, O.z1 + 2.5, 0xd8d4cc, 'plazaTop', KERB + 0.02);
    world.addProp('bench', O.x0 + 4, KERB, O.z1 + 1.6, PI, 1);
    world.addProp('bin', O.x0 + 8, KERB, O.z1 + 1.8, 0, 1);
    // The staff car park: two rows nosing north and south, an aisle off the spine road.
    CG.bays = [];
    for (const [zr, yaw] of [[Sf.z0, PI], [Sf.z0 + 12, 0]]) {
      for (let x = Sf.x0 + 1.3; x < Sf.x1 - 1.2; x += 2.6) {
        TK.paint(world, x - 1.3, zr + 2.5, 0.06, 2.5, 0, 0xf2f2ee, KERB + 0.02);
        CG.bays.push({ x, z: zr + 2.5, yaw });
      }
    }
    // The walk along the warehouse's north side: the staff door under a canopy, bollards, a bike rack.
    const H = CG.wh;
    WN.pave(world, -1012, H.z0 - 7, H.x1, H.z0, 0xd8d4cc, 'plazaTop', KERB + 0.02);
    for (let x = -1010; x < H.x1; x += 3) world.addProp('bollard', x, KERB, H.z0 - 7.2, 0, 1);
    const dc = world.ctxAt(-990, H.z0);
    dc.prop.box(-991.2, KERB, H.z0 - 0.06, -988.8, KERB + 2.3, H.z0, VH.col(0x3a3f45));
    dc.prop.box(-992, KERB + 2.6, H.z0 - 1.6, -988, KERB + 2.75, H.z0, VH.col(CGREEN), { bottom: true });
    VH.Landmarks.sign(world, { x: -990, y: KERB + 3.1, z: H.z0 - 0.08, yaw: PI, w: 2.6, h: 0.45, lines: ['STAFF ENTRANCE'], style: 'info' });
    for (let k = 0; k < 5; k++) {
      const x = -1004 + k * 0.9;
      WN.solid(world, dc.detail, x - 0.03, KERB, H.z0 - 2.4, x + 0.03, KERB + 0.8, H.z0 - 1.6, 0x8e959c, null, 'pole', F().SOLID | F().SHOTS); // a bike hoop
    }
  }

  /** The container stacks: twelve blocks of 4 rows by 3, one to three high, a reach stacker, low stacks you can climb from pallets. */
  function buildStacks(world) {
    const TK = T();
    let seed = 11;
    CG.lowTops = [];
    for (let bi = 0; bi < CG.stackX.length; bi++) for (let bj = 0; bj < CG.stackZ.length; bj++) {
      const X0 = CG.stackX[bi], Z0 = CG.stackZ[bj];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
        seed++;
        const x = X0 + 1.37 + r * 2.74, z = Z0 + 6.25 + c * 12.5;
        let n = 1 + ((seed * 7 + bi * 5 + bj * 3 + r) % 3);
        // The spine side of the first column is low (one high, two rows deep): steps of pallets lead up.
        if (bi === 0 && r < 2) n = 1;
        // The last block of the east column is being emptied: one low row left, the reach stacker at work.
        if (bi === 2 && bj === 3) n = r === 0 || (r === 3 && c === 0) ? 1 : 0;
        if (bi === 1 && bj === 2 && c === 1 && r === 1) n = 0;
        for (let k = 0; k < n; k++) TK.container(world, x, z, PI / 2, KERB + k * 2.59, CG_COLOURS[(seed * 5 + k * 3) % CG_COLOURS.length], 12.2, false, r === 0 ? -1 : r === 3 ? 1 : 0);
        if (bi === 0 && r === 0 && c === 1) CG.lowTops.push({ x, z, y: KERB + 2.59 });
      }
      // Pallet steps up to the low row on the spine side: six stacks of empty pallets against the first
      // row's west face, three more pallets each (a step of 0.43 m), up to the middle container's top.
      if (bi === 0) {
        const c = world.ctxAt(X0 - 0.8, Z0 + 15.75);
        const sx0 = X0 - 0.85, sx1 = X0 + 0.14, rise = 2.59 / 6, ph = rise / 3;
        for (let k = 1; k <= 6; k++) {
          const za = Z0 + 11.75 + k, zb = za + 1.0;
          for (let i = 0; i < 3 * k; i++) {
            const y = KERB + i * ph;
            c.detail.box(sx0 + 0.04, y, za + 0.06, sx1 - 0.04, y + ph - 0.035, zb - 0.06, VH.col(i % 4 === 3 ? 0x8a6a44 : 0x9a7a50)); // the blocks
            c.detail.box(sx0, y + ph - 0.035, za, sx1, y + ph, zb, VH.col(0xb08c5c)); // the top boards
          }
          world.physics.addBox(sx0, 0, za, sx1, KERB + rise * k, zb, 'crate', F().ALL);
        }
      }
    }
    // The reach stacker in the emptied block, a container held up across its nose.
    reachStacker(world, CG.stackX[2] + 6.5, CG.stackZ[3] + 26, PI);
    // Block names on the doors of each block's first container.
    for (let bi = 0; bi < CG.stackX.length; bi++) for (let bj = 0; bj < CG.stackZ.length; bj++) {
      VH.Landmarks.sign(world, { x: CG.stackX[bi] + 1.37, y: KERB + 1.9, z: CG.stackZ[bj] + 0.08, yaw: PI, w: 1.2, h: 0.8, lines: [String.fromCharCode(65 + bi) + (bj + 1)], style: 'info' });
    }
  }

  /** A reach stacker (the yard's container handler): body, cab, big wheels, a boom over the nose, a container on the spreader. Solid. */
  function reachStacker(world, x, z, yaw) {
    const ctx = world.ctxAt(x, z);
    const fr = C().frame(x, z, yaw);
    const body = VH.col(CORANGE), dark = VH.col(0x2a2d31);
    const ob = (f, r, hf, hr, y0, y1, c) => {
      const [px, pz] = fr(f, r);
      ctx.prop.orientedBox(px, pz, hr, hf, yaw, KERB + y0, KERB + y1, c);
    };
    ob(0, 0, 4.4, 1.5, 0.8, 2.1, body); // the chassis
    ob(-3.7, 0, 0.8, 1.55, 0.8, 2.7, VH.colMul(body, 0.82)); // the counterweight
    ob(-0.4, -0.75, 0.9, 0.75, 2.1, 4.2, VH.col(0x1d2832)); // the cab's glass
    ob(-0.4, -0.75, 0.95, 0.8, 4.2, 4.4, body); // its roof
    ob(1.0, 0, 3.0, 0.5, 2.1, 2.5, dark); // the boom's cradle
    for (const f of [2.9, -2.4]) for (const s of [-1, 1]) {
      const [px, pz] = fr(f, s * 1.5);
      C().wheel(ctx.prop, px, KERB + 0.85, pz, 0.85, 0.6, yaw, 0x17181a);
    }
    // The boom from the cradle at the back up over the nose.
    const [ax, az] = fr(-2.2, 0.3), [bx2, bz2] = fr(5.6, 0.3);
    W().beam(ctx.prop, ax, KERB + 2.6, az, bx2, KERB + 7.4, bz2, 0.7, VH.col(CORANGE));
    const [hx, hz] = fr(6.4, 0);
    ctx.prop.orientedBox(hx, hz, 1.4, 0.3, yaw, KERB + 6.6, KERB + 7.6, dark); // the spreader's head
    T().container(world, hx, hz, yaw, KERB + 3.4, 0x2a5a8a, 12.2, true);
    world.physics.addOrientedBox(hx, hz, 6.1, 1.25, yaw, KERB + 3.4, KERB + 6.0, 'container', F().ALL);
    world.physics.addOrientedBox(fr(-0.2, 0)[0], fr(-0.2, 0)[1], 1.75, 4.6, yaw, 0, KERB + 4.4, 'metal', F().ALL);
  }

  /** Lorries at the docks, forklifts and pallets on the apron, the lorry park's two rows. */
  function buildCGLorries(world) {
    const TK = T();
    const H = CG.wh;
    const FIRMS = [
      { cab: 0xd8dcdf, box: 0xf2f2ee, word: 'NORTHWIND FREIGHT', colors: { bg: ['#2a55a8', '#1d3f80'], fg: '#ffffff' } },
      { cab: 0x1f6e5a, box: 0x1f6e5a, word: 'GATEWAY CARGO', colors: { bg: ['#1f6e5a', '#16503f'], fg: '#ffffff' } },
      { cab: 0xc8202a, box: 0xf2f2ee, word: 'PARCELJET', colors: { bg: ['#c8202a', '#8a1418'], fg: '#ffffff' } },
      { cab: 0x2a2d31, box: 0xd8e4ec, word: 'KESTREL CHILLED', colors: { bg: ['#3c6e8a', '#2a5468'], fg: '#ffffff' } },
      { cab: 0xf2c61f, box: null, container: 0xb8442c },
      { cab: 0x5b6168, box: 0xe8b21c, word: 'BLUE HERON LOGISTICS', colors: { bg: ['#1d3f80', '#14305e'], fg: '#ffd23a' } },
    ];
    // At the docks: four lorries backed up to the doors.
    [0, 2, 4, 6].forEach((i, k) => TK.lorry(world, CG.docks[i], H.z1 + 0.6 + 6, 0, FIRMS[k % 4]));
    // Forklifts and pallets on the apron.
    TK.forklift(world, CG.docks[1], H.z1 + 4.5, PI, 0xe8b21c, 0.12);
    TK.forklift(world, CG.docks[5] + 1, H.z1 + 7, PI * 0.8, 0xe06a1c, 1.0);
    const ac = world.ctxAt(-1000, H.z1 + 3);
    palletStack(world, ac.detail, CG.docks[3] - 0.7, H.z1 + 3, 0, 2, 0xd8dce0);
    palletStack(world, ac.detail, CG.docks[3] + 0.7, H.z1 + 3, 0, 1, 0xc8a46a);
    palletStack(world, ac.detail, CG.docks[5] - 0.7, H.z1 + 3, 0, 1, 0x6a8ab0);
    // The lorry park: a row nosing south (rears on z -948) and a row nosing north (rears on z -900).
    const L = CG.lorries;
    for (let i = 0; i < L.n; i++) {
      const x = L.x0 + i * 4.2;
      if (i % 5 !== 3) TK.lorry(world, x, -948 + 6, 0, FIRMS[(i * 7 + 1) % FIRMS.length]);
      if (i % 4 !== 1) TK.lorry(world, x, -900 - 6, PI, FIRMS[(i * 5 + 2) % FIRMS.length]);
      TK.paint(world, x - 2.1, -948 + 8, 0.06, 8, 0, 0xf2f2ee, KERB + 0.02);
      TK.paint(world, x - 2.1, -900 - 8, 0.06, 8, 0, 0xf2f2ee, KERB + 0.02);
    }
    W().sign(world, { x: L.x0 - 3, y: KERB + 2.3, z: -924, yaw: PI / 2, w: 2.8, h: 0.9, lines: ['LORRY PARK', 'Drivers: café this way'], style: 'info', posts: true });
  }

  /** The weighbridge and its hut, the drivers' café, the fuel island, the trailer drop. */
  function buildCGSouth(world) {
    const WN = W(), TK = T(), K = C();
    // The weighbridge: a steel plate flush with the yard, kerbed ends, a hut with a window onto it.
    const Wb = CG.weigh;
    WN.pave(world, Wb.x0, Wb.z0, Wb.x1, Wb.z1, 0x7a7e84, 'asphaltTop', KERB + 0.024);
    for (let x = Wb.x0 + 1.5; x < Wb.x1; x += 1.5) TK.paint(world, x, (Wb.z0 + Wb.z1) / 2, 0.04, (Wb.z1 - Wb.z0) / 2, 0, 0x5b6168, KERB + 0.026);
    const hut = { x0: Wb.x1 + 2, x1: Wb.x1 + 6, z0: Wb.z0 - 1.5, z1: Wb.z1 + 1.5 };
    TK.cabin(world, hut, 'e', { h: 2.6, wall: 0xe8e4da, roof: CGREEN, door: 0.9 });
    TK.desk(world, hut.x0 + 1.0, (hut.z0 + hut.z1) / 2, -PI / 2, 0xc8c4bc);
    VH.Landmarks.sign(world, { x: (Wb.x0 + Wb.x1) / 2, y: KERB + 2.6, z: Wb.z0 - 1.2, yaw: PI, w: 4, h: 0.6, lines: ['WEIGHBRIDGE · 5 KM/H'], style: 'info' });
    WN.solid(world, world.ctxAt(Wb.x0 - 1, Wb.z0).prop, (Wb.x0 + Wb.x1) / 2 - 0.08, KERB, Wb.z0 - 1.3, (Wb.x0 + Wb.x1) / 2 + 0.08, KERB + 2.3, Wb.z0 - 1.1, 0x3a3f45, null, 'pole', F().SOLID | F().SHOTS);
    world.addProp('streetlight', hut.x1 + 1.2, KERB, hut.z0 - 1, 0, 0.8);
    // The drivers' café: a counter inside (buy a tea), tables outside.
    const Cf = CG.cafe;
    TK.cabin(world, Cf, 'w', { h: 3.0, wall: 0xf2e6c8, roof: 0xc8202a, door: 1.4 });
    const cc = world.ctxAt(Cf.x1 - 2, (Cf.z0 + Cf.z1) / 2);
    WN.solid(world, cc.interior, Cf.x1 - 3.2, KERB, Cf.z0 + 1.2, Cf.x1 - 2.6, KERB + 1.05, Cf.z1 - 1.2, 0xc8202a, null, 'furniture', F().SOLID | F().SHOTS);
    cc.interior.box(Cf.x1 - 3.3, KERB + 1.05, Cf.z0 + 1.1, Cf.x1 - 2.5, KERB + 1.1, Cf.z1 - 1.1, VH.col(0xe8e4da));
    for (const z of [Cf.z0 + 2.5, Cf.z1 - 2.5]) {
      W().solid(world, cc.interior, Cf.x0 + 2.4, KERB, z - 0.5, Cf.x0 + 3.4, KERB + 0.75, z + 0.5, 0x8a6a48, null, 'furniture', F().SOLID | F().SHOTS);
    }
    world.interactables.push({ id: 'cargo_cafe', kind: 'cargoBuy', x: Cf.x1 - 3.9, y: KERB + 1.2, z: (Cf.z0 + Cf.z1) / 2, radius: 1.8, label: 'Buy a fry-up and a tea', price: 7, heal: 45, what: 'fryup' });
    VH.Landmarks.sign(world, { x: Cf.x0 - 0.18, y: KERB + 3.5, z: (Cf.z0 + Cf.z1) / 2, yaw: -PI / 2, w: 7, h: 0.9, lines: ['THE TAILGATE CAFÉ', 'Breakfast all day · Drivers welcome'], style: 'brand', colors: { bg: ['#c8202a', '#8a1418'], fg: '#ffffff' } });
    WN.pave(world, Cf.x0 - 6, Cf.z0 - 3, Cf.x0, Cf.z1 + 3, 0xd8d4cc, 'plazaTop', KERB + 0.02);
    for (const z of [Cf.z0 - 0.5, Cf.z1 + 0.5]) K.picnicTable(world, Cf.x0 - 3.2, z, PI / 2, 0x8a6a48);
    world.addProp('bin', Cf.x0 - 5.2, KERB, (Cf.z0 + Cf.z1) / 2, 0, 1);
    // The fuel island: a canopy on four columns, two diesel pumps on a kerbed island.
    const Fu = CG.fuel;
    const fc = world.ctxAt((Fu.x0 + Fu.x1) / 2, (Fu.z0 + Fu.z1) / 2);
    const cx = (Fu.x0 + Fu.x1) / 2;
    WN.solid(world, fc.concrete, cx - 0.9, KERB, Fu.z0 + 2, cx + 0.9, KERB + 0.15, Fu.z1 - 2, 0xc8c4bc, null, 'kerb', F().SOLID);
    for (const z of [Fu.z0 + 4.5, Fu.z1 - 4.5]) {
      WN.solid(world, fc.prop, cx - 0.4, KERB + 0.15, z - 0.6, cx + 0.4, KERB + 1.9, z + 0.6, 0xf2f2ee, null, 'metal', F().SOLID | F().SHOTS);
      fc.prop.box(cx - 0.42, KERB + 1.5, z - 0.62, cx + 0.42, KERB + 1.9, z + 0.62, VH.col(CGREEN));
      fc.screen.box(cx - 0.42, KERB + 1.05, z - 0.25, cx + 0.42, KERB + 1.35, z + 0.25, VH.col(0x8ad0ff, 1.0)); // the screens, both sides
    }
    for (const x of [Fu.x0 + 0.5, Fu.x1 - 0.8]) for (const z of [Fu.z0 + 1.5, Fu.z1 - 1.8]) WN.solid(world, fc.prop, x, KERB, z, x + 0.3, KERB + 5.4, z + 0.3, 0xd8dcdf, null, 'pole', F().SOLID | F().SHOTS);
    fc.prop.box(Fu.x0, KERB + 5.4, Fu.z0, Fu.x1, KERB + 6.2, Fu.z1, VH.col(0xf2f2ee), { bottom: true });
    fc.prop.box(Fu.x0 - 0.02, KERB + 5.6, Fu.z0 - 0.02, Fu.x1 + 0.02, KERB + 6.0, Fu.z1 + 0.02, VH.col(CGREEN));
    fc.screen.box(Fu.x0 + 1, KERB + 5.38, Fu.z0 + 1, Fu.x1 - 1, KERB + 5.4, Fu.z1 - 1, VH.col(0xfff6e0, 0.9));
    VH.Landmarks.sign(world, { x: Fu.x0 - 0.03, y: KERB + 5.8, z: (Fu.z0 + Fu.z1) / 2, yaw: -PI / 2, w: 6, h: 0.4, lines: ['DIESEL · ACCOUNT CARDS ONLY'], style: 'info' });
    // The trailer drop along the south fence: box trailers standing on their legs.
    for (let i = 0; i < 4; i++) dropTrailer(world, -1031 + i * 14, -884.5, [0xf2f2ee, 0x1f6e5a, 0xd8e4ec, 0xe8b21c][i]);
    // The parts store and the skips by the south gate.
    const st = { x0: -960, x1: -946, z0: -912, z1: -902 };
    K.shed(world, st, { h: 4, rise: 1.2, wall: 0x5b6168, roof: 0x3a3f45, axis: 'x', style: 0 });
    VH.Landmarks.sign(world, { x: (st.x0 + st.x1) / 2, y: KERB + 3.2, z: st.z0 - 0.06, yaw: PI, w: 5, h: 0.6, lines: ['TYRES · PARTS · STORES'], style: 'info' });
    for (const [x, z] of [[-958, -896], [-953, -896]]) world.addProp('dumpster', x, KERB, z, 0, 1);
  }

  /** A box trailer standing on its landing legs (no cab), solid. */
  function dropTrailer(world, x, z, hex) {
    const ctx = world.ctxAt(x, z);
    const c = VH.col(hex);
    ctx.prop.box(x - 6, KERB + 1.25, z - 1.27, x + 6, KERB + 4.0, z + 1.27, c);
    ctx.prop.box(x + 6, KERB + 1.3, z - 1.2, x + 6.03, KERB + 3.95, z + 1.2, VH.colMul(c, 0.82)); // the rear doors
    ctx.prop.box(x - 5.7, KERB + 0.5, z - 0.9, x + 5.7, KERB + 1.25, z + 0.9, VH.col(0x2a2d31));
    for (const dx of [3.6, 5.0]) for (const s of [-1, 1]) C().wheel(ctx.prop, x + dx, KERB + 0.5, z + s * 1.05, 0.5, 0.4, PI / 2, 0x17181a);
    for (const s of [-1, 1]) ctx.prop.box(x - 4.2, KERB, z + s * 0.9 - 0.08, x - 4.0, KERB + 1.25, z + s * 0.9 + 0.08, VH.col(0x3a3f45)); // the landing legs
    world.physics.addBox(x - 6, 0, z - 1.3, x + 6.05, KERB + 4.0, z + 1.3, 'metal', F().ALL);
  }

  /** The cargo terminal's shells: the staff car park. */
  function buildCGShells(world) {
    const WN = W(), TK = T();
    const set = TK.shells('gateway_cargo');
    let seed = 500;
    for (const b of CG.bays) {
      seed++;
      if ((seed * 11) % 10 < 4) continue;
      set.add(b.x, b.z, b.yaw, { seed, spot: (seed * 7) % 5 === 0 ? WN.parkedSpot(b.x, b.z, b.yaw, seed) : null });
    }
    set.build(world);
  }

  // ------------------------------------------------------- Gateway Vehicle Pound
  // The plot (-1582..-1306, -653..-447): Cinder Road north (the office, the
  // visitors' car park, the release bay), Starview Road south, Westfield Road
  // west, Mill Lane east. The fenced compound behind: rows of impounded cars,
  // the auction hall, the recovery workshop, the long-term storage.
  const PD = {
    x0: -1582, x1: -1306, z0: -653, z1: -447, edge: 1.6,
    fence: { x0: -1576, x1: -1312, z0: -628, z1: -451 }, // the compound's high fence
    inLane: [-1453, -1446], island: [-1446, -1442], outLane: [-1442, -1435], // the drive through the compound
    gateZ: -631, southGateZ: -455,
    office: { x0: -1480, x1: -1458, z0: -648.5, z1: -636 },
    visitors: { x0: -1574, x1: -1486, z0: -648, gap: [-1541, -1533] },
    release: { x0: -1430, x1: -1418, z0: -648, z1: -633 },
    tows: [-1405, -1396.5, -1388],
    staff: { x0: -1381, x1: -1314, z0: -648 },
    west: { x0: -1574, x1: -1462, z0: -624, mods: 8 }, // impound rows (17 m modules)
    east: { x0: -1430, x1: -1314, z0: -624, mods: 3 },
    east2: { x0: -1392, x1: -1316, z0: -500, mods: 1 }, // one more row pair south of the crusher
    hall: { x0: -1428, x1: -1372, z0: -566, z1: -526, h: 7.5 },
    shop: { x0: -1360, x1: -1316, z0: -568, z1: -544 },
  };
  const PBLUE = 0x23407a, PYEL = 0xf2c61f;
  // The auction lots, one at a time (the next one comes in when you buy): [type, price].
  const POUND_LOTS = [['beater', 120], ['pipit', 220], ['halcyon', 300], ['tern', 340], ['mesa', 380], ['scout', 460], ['sovereign', 540], ['drifter', 680], ['zephyr', 950], ['porter', 260]];

  function buildPound(world) {
    const WN = W(), TK = T(), K = C();
    const P = PD, e = P.edge, Fz = P.fence;
    // The ground: tarmac over the plot (the compound a shade darker), the drive with its centre line.
    WN.pave(world, P.x0 + e, P.z0 + e, P.x1 - e, P.z1 - e, 0xb4b4b0, 'asphaltTop', KERB + 0.012);
    WN.pave(world, P.inLane[0], P.z0 + e, P.outLane[1], P.z1 - e, 0x8e8e8e, 'asphaltTop', KERB + 0.016);
    for (let z = P.z0 + 12; z < P.z1 - 8; z += 6) TK.paint(world, (P.island[0] + P.island[1]) / 2, z, 0.08, 1.6, 0, 0xf2f2ee, KERB + 0.02);
    for (const [z0, z1] of [[P.gateZ - 3, P.gateZ + 7], [P.southGateZ - 7, P.southGateZ + 3]]) {
      WN.solid(world, world.ctxAt(P.island[0], z0).concrete, P.island[0], KERB, z0, P.island[1], KERB + 0.15, z1, 0xc8c4bc, null, 'kerb', F().SOLID);
    }
    // The high fence round the compound (3.2 m mesh, a strand of wire on top), open at the two gates.
    const gate = [P.inLane[0] - 1.5, P.outLane[1] + 1.5];
    WN.fence(world, Fz.x0, Fz.z0, Fz.x1, Fz.z0, [gate], 'chain', 3.2);
    WN.fence(world, Fz.x0, Fz.z1, Fz.x1, Fz.z1, [gate], 'chain', 3.2);
    WN.fence(world, Fz.x0, Fz.z0, Fz.x0, Fz.z1, [], 'chain', 3.2);
    WN.fence(world, Fz.x1, Fz.z0, Fz.x1, Fz.z1, [], 'chain', 3.2);
    for (const [ax, az, bx, bz] of [[Fz.x0, Fz.z0, gate[0], Fz.z0], [gate[1], Fz.z0, Fz.x1, Fz.z0], [Fz.x0, Fz.z1, gate[0], Fz.z1], [gate[1], Fz.z1, Fz.x1, Fz.z1], [Fz.x0, Fz.z0, Fz.x0, Fz.z1], [Fz.x1, Fz.z0, Fz.x1, Fz.z1]]) {
      K.pieces(ax === bx ? az : ax, ax === bx ? bz : bx, 60, (a, b) => {
        const c = world.ctxAt(ax === bx ? ax : (a + b) / 2, ax === bx ? (a + b) / 2 : az);
        if (ax === bx) c.detail.box(ax - 0.015, KERB + 3.3, a, ax + 0.015, KERB + 3.33, b, VH.col(0x5b6168));
        else c.detail.box(a, KERB + 3.3, az - 0.015, b, KERB + 3.33, az + 0.015, VH.col(0x5b6168));
      });
    }
    // A low hedge along Cinder Road, open at the drive, the office path and the visitors' entrance.
    K.hedge(world, P.x0 + e + 0.6, P.z0 + e + 0.6, P.x1 - e - 0.6, P.z0 + e + 0.6, [[P.inLane[0] - 1, P.outLane[1] + 1], [P.office.x0 + 7, P.office.x0 + 11], P.visitors.gap, [P.release.x0 - 1, P.release.x1 + 1], [P.tows[0] - 4, P.tows[2] + 4], [P.staff.x0 + 30, P.staff.x0 + 37]], 1.0, 0.8);
    buildPDGates(world);
    buildPDOffice(world);
    buildPDFront(world);
    buildPDRows(world);
    buildPDHall(world);
    buildPDShop(world);
    buildPDStorage(world);
    // Floodlights over the rows, the drive and the storage.
    for (const [x, z, face] of [[-1575, -580, PI / 2], [-1518, -626, 0], [-1464, -580, -PI / 2], [-1575, -512, PI / 2], [-1464, -512, -PI / 2], [-1432, -600, PI / 2], [-1314, -600, -PI / 2], [-1432, -470, PI / 2], [-1314, -470, -PI / 2], [-1518, -453, PI]]) TK.floodMast(world, x, z, 15, face, 20, 3);
    WN.sign(world, { x: P.outLane[1] + 6, y: KERB + 3.4, z: P.z0 + 3.0, yaw: PI, w: 8, h: 2.2, lines: ['GATEWAY VEHICLE POUND', 'Collections · Release office · Auctions'], style: 'brand', colors: { bg: ['#23407a', '#1a305e'], fg: '#ffffff' }, posts: true });
  }

  function buildPDGates(world) {
    const WN = W(), TK = T();
    const P = PD;
    const inW = P.inLane[1] - P.inLane[0] - 0.4, outW = P.outLane[1] - P.outLane[0] - 0.4;
    TK.liftBarrier(world, P.island[0] - 0.4, P.gateZ, PI, inW);
    TK.liftBarrier(world, P.island[1] + 0.4, P.gateZ + 4, 0, outW);
    TK.liftBarrier(world, P.island[0] - 0.4, P.southGateZ - 4, PI, inW);
    TK.liftBarrier(world, P.island[1] + 0.4, P.southGateZ, 0, outW);
    // The gate posts at the fence (tall, with the warning signs) and the camera mast on the island.
    for (const x of [P.inLane[0] - 1.6, P.outLane[1] + 1.2]) for (const z of [P.fence.z0, P.fence.z1]) WN.solid(world, world.ctxAt(x, z).prop, x, KERB, z - 0.2, x + 0.4, KERB + 3.6, z + 0.2, PBLUE, null, 'pole', F().SOLID | F().SHOTS);
    const bx = (P.island[0] + P.island[1]) / 2;
    const ctx = world.ctxAt(bx, P.gateZ);
    S().drum(world, ctx.prop, bx, KERB + 0.15, P.gateZ + 2, 0.12, 4.6, 8, 0x8e959c, 'pole', F().SOLID | F().SHOTS);
    ctx.prop.box(bx - 0.18, KERB + 4.5, P.gateZ + 1.7, bx + 0.18, KERB + 4.75, P.gateZ + 2.3, VH.col(0x1b1d22));
    WN.sign(world, { x: P.inLane[0] - 2.6, y: KERB + 2.0, z: P.fence.z0 - 0.4, yaw: PI, w: 2.6, h: 1.2, lines: ['POLICE VEHICLE POUND', 'No entry without a release note'], style: 'info', posts: true });
    WN.sign(world, { x: P.outLane[1] + 2.4, y: KERB + 2.0, z: P.fence.z1 + 0.4, yaw: 0, w: 2.4, h: 0.9, lines: ['RECOVERY VEHICLES', 'Starview Road gate'], style: 'info', posts: true });
  }

  /** The release office on Cinder Road: walk in, the auction desk and the attendant's window at the counter. */
  function buildPDOffice(world) {
    const WN = W(), TK = T();
    const O = PD.office;
    const door = O.x0 + 9;
    TK.cabin(world, O, 'n', { h: 3.1, wall: 0xe8ecf2, roof: PBLUE, door: 1.4, at: door });
    // The counter across the room (staff behind it), its flap at the east end.
    const c = world.ctxAt((O.x0 + O.x1) / 2, (O.z0 + O.z1) / 2);
    const cz = O.z0 + 6.2;
    WN.solid(world, c.interior, O.x0 + 0.15, KERB, cz - 0.3, O.x1 - 3.2, KERB + 1.1, cz + 0.3, PBLUE, null, 'furniture', F().SOLID | F().SHOTS);
    c.interior.box(O.x0 + 0.1, KERB + 1.1, cz - 0.4, O.x1 - 3.1, KERB + 1.16, cz + 0.4, VH.col(0xe8e4da));
    // Glass screens on the counter with two windows.
    for (const [x0, x1] of [[O.x0 + 0.15, O.x0 + 4], [O.x0 + 6, O.x0 + 12.5], [O.x0 + 14.5, O.x1 - 3.2]]) {
      c.screen.box(x0, KERB + 1.16, cz - 0.02, x1, KERB + 2.3, cz + 0.02, VH.col(0xcfe6f0, 0.3));
      world.physics.addBox(x0, KERB + 1.16, cz - 0.05, x1, KERB + 2.3, cz + 0.05, 'glass', F().ALL);
    }
    VH.Landmarks.sign(world, { x: O.x0 + 5, y: KERB + 2.6, z: cz - 0.06, yaw: PI, w: 1.9, h: 0.4, lines: ['AUCTIONS'], style: 'info' });
    VH.Landmarks.sign(world, { x: O.x0 + 13.5, y: KERB + 2.6, z: cz - 0.06, yaw: PI, w: 1.9, h: 0.4, lines: ['RELEASES'], style: 'info' });
    world.interactables.push({ id: 'pound_auction', kind: 'poundBuy', x: O.x0 + 5, y: KERB + 1, z: cz - 1.1, radius: 1.6, label: 'Bid for the auction car', what: 'lot' });
    world.interactables.push({ id: 'pound_window', kind: 'poundInfo', x: O.x0 + 13.5, y: KERB + 1, z: cz - 1.1, radius: 1.6, label: 'Talk to the pound officer', what: 'officer' });
    // Behind the counter: desks, the key cabinet, filing cabinets.
    for (const x of [O.x0 + 3, O.x0 + 8, O.x0 + 13]) TK.desk(world, x, O.z1 - 2.6, PI, 0x8a6a48);
    WN.solid(world, c.interior, O.x1 - 0.65, KERB, O.z1 - 5.5, O.x1 - 0.15, KERB + 1.9, O.z1 - 2.5, 0x5b6168, null, 'furniture', F().SOLID | F().SHOTS);
    for (let y = KERB + 0.5; y < KERB + 1.8; y += 0.3) for (let z = O.z1 - 5.3; z < O.z1 - 2.6; z += 0.4) c.detail.box(O.x1 - 0.68, y, z, O.x1 - 0.65, y + 0.08, z + 0.05, VH.col(0xd8a028));
    WN.solid(world, c.interior, O.x0 + 0.15, KERB, O.z1 - 1.0, O.x0 + 2.2, KERB + 1.3, O.z1 - 0.15, 0x8e959c, null, 'furniture', F().SOLID | F().SHOTS);
    // The waiting side: benches by the windows, a lot board that glows.
    for (const x of [O.x0 + 3.5, O.x1 - 5]) world.addProp('bench', x, KERB, O.z0 + 1.0, 0, 1);
    c.screen.box(O.x0 + 0.17, KERB + 1.2, O.z0 + 1.5, O.x0 + 0.2, KERB + 2.3, O.z0 + 4.2, VH.col(0x2a3a4a, 1.0));
    // Outside: the sign, a path from the pavement.
    VH.Landmarks.sign(world, { x: door, y: KERB + 3.6, z: O.z0 - 0.2, yaw: PI, w: 9, h: 0.75, lines: ['GATEWAY VEHICLE POUND · RELEASE OFFICE'], style: 'brand', colors: { bg: ['#23407a', '#1a305e'], fg: '#ffffff' } });
    WN.pave(world, door - 2, PD.z0 + PD.edge, door + 2, O.z0, 0xd8d4cc, 'plazaTop', KERB + 0.02);
    world.addProp('bin', door + 3, KERB, O.z0 - 1.2, 0, 1);
  }

  /** In front of the fence: the visitors' car park, the release bay, the tow trucks, the staff bays. */
  function buildPDFront(world) {
    const WN = W(), TK = T();
    const P = PD;
    PD.frontBays = [];
    const rows = (x0, x1, z0, gap) => {
      for (const [zr, yaw, isN] of [[z0, PI, true], [z0 + 12, 0, false]]) {
        for (let x = x0 + 1.3; x < x1 - 1.2; x += 2.6) {
          if (isN && gap && x > gap[0] - 1.3 && x < gap[1] + 1.3) continue;
          TK.paint(world, x - 1.3, zr + 2.5, 0.06, 2.5, 0, 0xf2f2ee, KERB + 0.02);
          PD.frontBays.push({ x, z: zr + 2.5, yaw });
        }
      }
    };
    rows(P.visitors.x0, P.visitors.x1, P.visitors.z0, P.visitors.gap);
    rows(P.staff.x0, P.staff.x1, P.staff.z0, [P.staff.x0 + 30, P.staff.x0 + 37]);
    WN.sign(world, { x: P.visitors.gap[0] - 1, y: KERB + 2.2, z: P.z0 + 3.2, yaw: PI, w: 2.4, h: 0.8, lines: ['VISITORS', 'Parking 1 hour'], style: 'info', posts: true });
    // The release bay: a yellow box where a collected car waits, its sign.
    const R = P.release;
    TK.paint(world, (R.x0 + R.x1) / 2, (R.z0 + R.z1) / 2, (R.x1 - R.x0) / 2, (R.z1 - R.z0) / 2, 0, PYEL, KERB + 0.018);
    TK.paint(world, (R.x0 + R.x1) / 2, (R.z0 + R.z1) / 2, (R.x1 - R.x0) / 2 - 0.25, (R.z1 - R.z0) / 2 - 0.25, 0, 0xb4b4b0, KERB + 0.02);
    for (let k = -3; k <= 3; k++) TK.paint(world, (R.x0 + R.x1) / 2, (R.z0 + R.z1) / 2 + k * 2, (R.x1 - R.x0) / 2 - 0.4, 0.12, 0.6, PYEL, KERB + 0.022);
    WN.sign(world, { x: R.x1 + 1.2, y: KERB + 2.4, z: R.z1 - 1, yaw: 0, w: 2.6, h: 1.0, lines: ['RELEASE BAY', 'Collect your car here'], style: 'brand', colors: { bg: ['#f2c61f', '#d8a818'], fg: '#1b1d22' }, posts: true });
    // The recovery trucks waiting for a call.
    towTruck(world, P.tows[0], -642, PI, { kind: 'wrecker', hex: 0xe8b21c });
    towTruck(world, P.tows[1], -642, PI, { kind: 'flatbed', hex: 0xf2f2ee });
    towTruck(world, P.tows[2], -642, PI, { kind: 'wrecker', hex: 0xc8202a });
  }

  /**
   * A recovery truck (static, solid): a cab and either a wrecker's boom and
   * lifting frame or a flatbed (o.kind), striped in yellow and its colour.
   * Returns the flatbed's top (for a car on it), local frame from the nose.
   */
  function towTruck(world, x, z, yaw, o) {
    const ctx = world.ctxAt(x, z);
    const fr = C().frame(x, z, yaw);
    const body = VH.col(o.hex || 0xe8b21c), dark = VH.col(0x2a2d31);
    const ob = (f, r, hf, hr, y0, y1, c, surf) => {
      const [px, pz] = fr(f, r);
      (surf || ctx.prop).orientedBox(px, pz, hr, hf, yaw, KERB + y0, KERB + y1, c);
    };
    ob(2.4, 0, 1.1, 1.2, 0.55, 2.7, body); // the cab
    ob(3.45, 0, 0.06, 1.05, 1.5, 2.4, VH.col(0x1d2832)); // the windscreen
    for (const s of [-1, 1]) ob(2.6, s * 1.205, 0.6, 0.01, 1.5, 2.3, VH.col(0x1d2832));
    ob(3.5, 0, 0.05, 1.15, 0.45, 0.85, dark); // the bumper
    ob(2.4, 0, 0.9, 0.5, 2.7, 2.85, VH.col(0xf28a1c)); // the beacon bar
    ctx.screen.orientedBox(fr(2.4, 0)[0], fr(2.4, 0)[1], 0.48, 0.15, yaw, KERB + 2.72, KERB + 2.84, VH.col(0xffa020, 1.2));
    ob(-1.2, 0, 2.6, 1.0, 0.5, 1.0, dark); // the chassis
    if (o.kind === 'flatbed') {
      ob(-1.3, 0, 2.9, 1.25, 1.0, 1.2, VH.col(0x5b6168)); // the bed
      for (const s of [-1, 1]) ob(-1.3, s * 1.26, 2.9, 0.02, 0.85, 1.05, VH.col(PYEL));
    } else {
      ob(-0.6, 0, 1.4, 1.2, 1.0, 1.9, body); // the body with lockers
      for (const s of [-1, 1]) ob(-0.6, s * 1.21, 1.3, 0.01, 1.3, 1.6, VH.col(PYEL));
      W().beam(ctx.prop, fr(-0.4, 0)[0], KERB + 1.9, fr(-0.4, 0)[1], fr(-3.0, 0)[0], KERB + 3.2, fr(-3.0, 0)[1], 0.3, body); // the boom
      ob(-3.4, 0, 0.15, 0.9, 0.35, 0.75, dark); // the lifting frame
      W().beam(ctx.prop, fr(-3.0, 0)[0], KERB + 3.1, fr(-3.0, 0)[1], fr(-3.4, 0)[0], KERB + 0.75, fr(-3.4, 0)[1], 0.05, VH.col(0x8e959c)); // the cable
    }
    for (const f of [2.3, -1.4, -2.6]) for (const s of [-1, 1]) {
      const [px, pz] = fr(f, s * 1.0);
      C().wheel(ctx.prop, px, KERB + 0.48, pz, 0.48, 0.34, yaw, 0x17181a);
    }
    world.physics.addOrientedBox(fr(-1.2, 0)[0], fr(-1.2, 0)[1], 1.02, 2.6, yaw, 0, KERB + 1.0, 'metal', F().ALL); // the chassis (narrower than the body)
    const [ux, uz] = fr(o.kind === 'flatbed' ? -1.3 : -0.6, 0);
    world.physics.addOrientedBox(ux, uz, 1.27, o.kind === 'flatbed' ? 2.95 : 1.45, yaw, KERB + 1.0, KERB + (o.kind === 'flatbed' ? 1.25 : 1.95), 'metal', F().ALL); // the bed or the body
    world.physics.addOrientedBox(fr(2.4, 0)[0], fr(2.4, 0)[1], 1.25, 1.2, yaw, 0, KERB + 2.85, 'metal', F().ALL);
    if (o.kind !== 'flatbed') world.physics.addOrientedBox(fr(-3.4, 0)[0], fr(-3.4, 0)[1], 0.9, 0.2, yaw, 0, KERB + 0.8, 'metal', F().SOLID | F().SHOTS);
    VH.Landmarks.sign(world, { x: fr(2.4, 1.21)[0], y: KERB + 1.05, z: fr(2.4, 1.21)[1], yaw: yaw + PI / 2, w: 1.8, h: 0.36, lines: ['GATEWAY RECOVERY'], style: 'brand', colors: { bg: ['#1b1d22', '#2a2d33'], fg: '#ffd23a' } });
    return KERB + 1.2;
  }

  /** The impound rows: cars reversed in (noses to the aisle), clamped, dented, row letters, the parked-car spots. */
  function buildPDRows(world) {
    const TK = T();
    PD.rowBays = [];
    for (const B of [PD.west, PD.east, PD.east2]) {
      for (let m = 0; m < B.mods; m++) {
        const z0 = B.z0 + m * 17;
        for (const [zr, yaw] of [[z0, 0], [z0 + 12, PI]]) {
          for (let x = B.x0 + 1.3; x < B.x1 - 1.2; x += 2.6) {
            TK.paint(world, x - 1.3, zr + 2.5, 0.06, 2.5, 0, 0xf2f2ee, KERB + 0.02);
            PD.rowBays.push({ x, z: zr + 2.5, yaw });
          }
          TK.paint(world, (B.x0 + B.x1) / 2, zr + (yaw === 0 ? 0.05 : 4.95), (B.x1 - B.x0) / 2, 0.05, 0, 0xf2f2ee, KERB + 0.02);
        }
        const letter = String.fromCharCode(65 + m + (B === PD.east ? PD.west.mods : B === PD.east2 ? PD.west.mods + PD.east.mods : 0));
        W().sign(world, { x: B !== PD.west ? B.x0 + 0.8 : B.x1 - 0.8, y: KERB + 2.4, z: z0 + 8.5, yaw: B !== PD.west ? -PI / 2 : PI / 2, w: 0.9, h: 0.9, lines: [letter], style: 'info', posts: true, oneSided: true });
      }
    }
  }

  /** The auction hall: an open-fronted steel shed facing the drive, cars on show under lights, the rostrum, seats. */
  function buildPDHall(world) {
    const WN = W(), TK = T();
    const Hh = PD.hall, y0 = KERB, top = y0 + Hh.h;
    const c = world.ctxAt((Hh.x0 + Hh.x1) / 2, (Hh.z0 + Hh.z1) / 2);
    const wallC = VH.col(0xc8ccd2), lin = VH.col(0xc8ccd2);
    // Three walls (cladding outside, a pale lining inside), columns along the open west side, the roof.
    const wall = (x0, z0, x1, z1, L) => {
      c.b.box(x0, y0, z0, x1, top, z1, wallC);
      c.interior.box(L[0], y0, L[1], L[2], top - 0.3, L[3], lin);
      world.physics.addBox(Math.min(x0, L[0]), 0, Math.min(z0, L[1]), Math.max(x1, L[2]), top, Math.max(z1, L[3]), 'building', F().ALL);
    };
    wall(Hh.x0, Hh.z0, Hh.x1, Hh.z0 + 0.25, [Hh.x0, Hh.z0 + 0.25, Hh.x1 - 0.25, Hh.z0 + 0.29]);
    wall(Hh.x0, Hh.z1 - 0.25, Hh.x1, Hh.z1, [Hh.x0, Hh.z1 - 0.29, Hh.x1 - 0.25, Hh.z1 - 0.25]);
    wall(Hh.x1 - 0.25, Hh.z0 + 0.25, Hh.x1, Hh.z1 - 0.25, [Hh.x1 - 0.29, Hh.z0 + 0.29, Hh.x1 - 0.25, Hh.z1 - 0.29]);
    for (let z = Hh.z0 + 0.25 + 9.875; z < Hh.z1 - 1; z += 9.875) S().obox(world, c.prop, Hh.x0 + 0.2, z, 0.2, 0.2, 0, KERB, top, 0x5b6168, 'pole', F().SOLID | F().SHOTS);
    c.b.box(Hh.x0 - 0.6, top, Hh.z0 - 0.3, Hh.x1 + 0.3, top + 0.4, Hh.z1 + 0.3, VH.col(0x5b6168), { bottom: true });
    c.interior.box(Hh.x0 + 0.4, top - 0.32, Hh.z0 + 0.29, Hh.x1 - 0.29, top - 0.3, Hh.z1 - 0.29, VH.col(0xeeeeea), { bottom: true });
    world.physics.addBox(Hh.x0 - 0.6, top, Hh.z0 - 0.3, Hh.x1 + 0.3, top + 0.4, Hh.z1 + 0.3, 'building', F().ALL);
    c.interior.topRect(Hh.x0 + 0.1, Hh.z0 + 0.29, Hh.x1 - 0.29, Hh.z1 - 0.29, y0 + 0.05, VH.col(0x9a968e));
    // Lights in rows under the roof.
    for (let x = Hh.x0 + 5; x < Hh.x1 - 3; x += 8) for (const z of [Hh.z0 + 8, (Hh.z0 + Hh.z1) / 2, Hh.z1 - 8]) c.screen.box(x - 1.2, top - 0.6, z - 0.12, x + 1.2, top - 0.55, z + 0.12, VH.col(0xfff6e0, 1.4));
    // The rostrum at the back wall: a raised desk with the lot board, the auctioneer's lectern.
    const rx = Hh.x1 - 4;
    WN.solid(world, c.interior, rx - 2, KERB, (Hh.z0 + Hh.z1) / 2 - 3, rx + 1.5, KERB + 0.5, (Hh.z0 + Hh.z1) / 2 + 3, 0x6a2a3a, null, 'stage', F().ALL);
    WN.stairs(world, c.interior, rx - 2.9, (Hh.z0 + Hh.z1) / 2 + 2, 'e', 0.9, 1.2, KERB, KERB + 0.5, 0x6a2a3a, { rails: false });
    WN.solid(world, c.interior, rx - 0.4, KERB + 0.5, (Hh.z0 + Hh.z1) / 2 - 0.5, rx + 0.2, KERB + 1.6, (Hh.z0 + Hh.z1) / 2 + 0.5, 0x8a6a48, null, 'furniture', F().SOLID | F().SHOTS);
    c.screen.box(Hh.x1 - 0.3, KERB + 2.2, (Hh.z0 + Hh.z1) / 2 - 2.5, Hh.x1 - 0.29, KERB + 4.2, (Hh.z0 + Hh.z1) / 2 + 2.5, VH.col(0x1b2a3a, 1.0));
    VH.Landmarks.sign(world, { x: Hh.x1 - 0.31, y: KERB + 4.8, z: (Hh.z0 + Hh.z1) / 2, yaw: -PI / 2, w: 6, h: 0.7, lines: ['TODAY: LOTS 1 TO 48'], style: 'brand', colors: { bg: ['#23407a', '#1a305e'], fg: '#ffffff' } });
    world.interactables.push({ id: 'pound_lots', kind: 'poundInfo', x: rx - 3.6, y: KERB + 1, z: (Hh.z0 + Hh.z1) / 2 - 1, radius: 1.8, label: 'Read the lot board', what: 'lots' });
    // Rows of seats facing the rostrum.
    for (let k = 0; k < 4; k++) {
      const x = rx - 7 - k * 1.6;
      for (const [z0, z1] of [[(Hh.z0 + Hh.z1) / 2 - 7, (Hh.z0 + Hh.z1) / 2 - 1], [(Hh.z0 + Hh.z1) / 2 + 1, (Hh.z0 + Hh.z1) / 2 + 7]]) {
        WN.solid(world, c.interior, x - 0.25, KERB, z0, x + 0.25, KERB + 0.45, z1, 0x2a2d31, null, 'furniture', F().SOLID | F().SHOTS);
        WN.solid(world, c.interior, x + 0.2, KERB + 0.45, z0, x + 0.28, KERB + 0.95, z1, 0x2a2d31, null, 'furniture', F().SOLID | F().SHOTS);
      }
    }
    // The cars on show (lot numbers on their windscreens): two rows along the walls.
    PD.hallBays = [];
    for (let x = Hh.x0 + 4; x < rx - 14; x += 3.2) {
      PD.hallBays.push({ x, z: Hh.z0 + 3.4, yaw: 0 });
      PD.hallBays.push({ x, z: Hh.z1 - 3.4, yaw: PI });
    }
    VH.Landmarks.sign(world, { x: Hh.x0 - 0.62, y: top + 0.2, z: (Hh.z0 + Hh.z1) / 2, yaw: -PI / 2, w: 14, h: 1.2, lines: ['GATEWAY POUND AUCTIONS'], style: 'brand', colors: { bg: ['#23407a', '#1a305e'], fg: '#ffffff' } });
  }

  /** The recovery workshop: a shed with two roller doors, tyres and drums, a recovery truck with a car on its bed. */
  function buildPDShop(world) {
    const WN = W(), TK = T(), K = C();
    const Sp = PD.shop;
    K.shed(world, Sp, { h: 5.5, rise: 1.6, wall: 0x5b6168, roof: 0x3a3f45, axis: 'x', style: 0 });
    const c = world.ctxAt((Sp.x0 + Sp.x1) / 2, Sp.z0);
    for (const x of [Sp.x0 + 10, Sp.x0 + 24]) {
      c.prop.box(x - 2.5, KERB, Sp.z0 - 0.05, x + 2.5, KERB + 4.2, Sp.z0, VH.col(0xb8bec4));
      for (let y = KERB + 0.3; y < KERB + 4.1; y += 0.32) c.detail.box(x - 2.5, y, Sp.z0 - 0.07, x + 2.5, y + 0.04, Sp.z0 - 0.05, VH.col(0x8e959c));
    }
    VH.Landmarks.sign(world, { x: Sp.x0 + 17, y: KERB + 5.0, z: Sp.z0 - 0.08, yaw: PI, w: 12, h: 0.9, lines: ['GATEWAY RECOVERY · 24 HOUR BREAKDOWN'], style: 'brand', colors: { bg: ['#1b1d22', '#2a2d33'], fg: '#ffd23a' } });
    towTruck(world, Sp.x0 + 30, Sp.z0 - 2.4, PI / 2, { kind: 'flatbed', hex: 0xe8b21c });
    PD.flatbedCar = { x: Sp.x0 + 30 - 1.3, z: Sp.z0 - 2.4, yaw: PI / 2, y: KERB + 1.2 };
    // Tyres stacked by the wall, a compressor, oil drums.
    for (let k = 0; k < 4; k++) {
      const x = Sp.x0 + 2 + k * 1.0;
      for (let j = 0; j < 4; j++) K.wheel(c.detail, x, KERB + 0.12 + j * 0.24, Sp.z0 - 1.0, 0.36, 0.22, PI / 2, 0x17181a);
    }
    world.physics.addBox(Sp.x0 + 1.6, 0, Sp.z0 - 1.4, Sp.x0 + 5.4, KERB + 1.08, Sp.z0 - 0.6, 'rubber', F().SOLID | F().SHOTS);
    for (const x of [Sp.x0 + 6.2, Sp.x0 + 7.0]) S().drum(world, c.prop, x, KERB, Sp.z0 - 0.9, 0.3, 0.9, 10, 0x2a55a8, 'metal', F().SOLID | F().SHOTS);
  }

  /** The long-term storage: boats on trailers, caravans and seized vans; the crushed cars, the crusher, a car carrier, skips. */
  function buildPDStorage(world) {
    const TK = T();
    // West, along the south fence: boats on trailers, caravans, camper vans.
    const BOATS = [[0xf4f2ec, 0x1f4f7a], [0xe8e2d0, 0xc8202a], [0xf4f2ec, 0x1f6e5a], [0x2a4a7a, 0xf4f2ec], [0xf4f2ec, 0xd8a028]];
    for (let i = 0; i < 8; i++) boatTrailer(world, -1569 + i * 5.2, -470, 0, BOATS[i % 5][0], BOATS[i % 5][1]);
    for (let i = 0; i < 5; i++) caravan(world, -1522 + i * 8.4, -470, i % 2 ? PI / 2 : -PI / 2, [0xf2f2ee, 0xe8e2d0, 0xf2f2ee][i % 3], [0x2a55a8, 0x1f6e5a, 0xc8202a][i % 3]);
    for (let i = 0; i < 4; i++) TK.van(world, -1476 + i * 3.4, -470, PI, { hex: [0xf2f2ee, 0x8a1c1c, 0x3c6e8a, 0xd8d4cc][i] });
    // East of the drive: a line of seized vans facing the drive.
    for (let i = 0; i < 10; i++) TK.van(world, -1427 + i * 3.4, -492, PI, { hex: [0xf2f2ee, 0x2a4a7a, 0xd8d4cc, 0x30503a, 0xe8b21c][i % 5], stripe: i % 3 ? null : 0xc8202a });
    // The crushed cars: cubes in stacks one to three high.
    const CUBES = [0x8a1c1c, 0x2a4a7a, 0x9aa0a6, 0x30503a, 0xd8a028, 0x5b6168, 0x6a2a3a, 0xe8e8e4];
    let k = 0;
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) {
      const x = -1427 + i * 2.1, z = -519 + j * 1.7;
      const n = 1 + ((i * 3 + j * 5) % 3);
      const c = world.ctxAt(x, z);
      for (let h = 0; h < n; h++) {
        c.prop.box(x - 0.95, KERB + h * 1.0, z - 0.75, x + 0.95, KERB + h * 1.0 + 0.98, z + 0.75, VH.col(CUBES[k++ % CUBES.length]));
        c.detail.box(x - 0.96, KERB + h * 1.0 + 0.3, z - 0.76, x + 0.96, KERB + h * 1.0 + 0.36, z + 0.76, VH.col(0x2a2d31)); // a crease
      }
      world.physics.addBox(x - 0.95, 0, z - 0.75, x + 0.95, KERB + n * 1.0 - 0.02, z + 0.75, 'metal', F().ALL);
    }
    W().sign(world, { x: -1413, y: KERB + 2.2, z: -521.5, yaw: PI, w: 2.6, h: 0.8, lines: ['CRUSHED · FOR SCRAP', 'Keep clear'], style: 'info', posts: true });
    crusher(world, -1398, -514);
    PD.carrier = carCarrier(world, -1372, -514, -PI / 2);
    // Skips and more caravans along the south fence (east), boats by the workshop.
    for (let i = 0; i < 5; i++) {
      const x = -1340 + i * 5.5, z = -470;
      const c = world.ctxAt(x, z);
      S().obox(world, c.prop, x, z, 1.9, 1.0, 0, KERB, KERB + 1.6, [0xe8b21c, 0x2a55a8, 0xc8202a][i % 3], 'metal', F().ALL);
      c.detail.box(x - 1.7, KERB + 1.2, z - 1.02, x + 1.7, KERB + 1.5, z - 1.0, VH.col(0x8e959c));
    }
    for (let i = 0; i < 4; i++) caravan(world, -1424 + i * 7.6, -470, PI / 2, [0xf2f2ee, 0xe8e2d0][i % 2], [0x3c6e8a, 0x6a2a3a][i % 2]);
    for (let i = 0; i < 5; i++) boatTrailer(world, -1352 + i * 5.2, -506, PI, BOATS[(i + 2) % 5][0], BOATS[(i + 2) % 5][1]);
  }

  /** The car crusher: a yellow baler with its lid raised on rams, a control cab, solid. */
  function crusher(world, x, z) {
    const ctx = world.ctxAt(x, z);
    const yel = 0xe8b21c;
    S().obox(world, ctx.prop, x, z, 5.5, 1.9, 0, KERB, KERB + 2.4, yel, 'metal', F().ALL);
    ctx.prop.box(x - 4.8, KERB + 2.0, z - 1.5, x + 4.8, KERB + 2.41, z + 1.5, VH.col(0x3a3f45)); // the chamber
    W().tiltBox(ctx.prop, x, KERB + 3.6, z - 1.1, 9.8, 0.3, 3.0, 0, -0.9, yel); // the lid, raised
    for (const dx of [-4, 4]) W().beam(ctx.prop, x + dx, KERB + 2.4, z + 1.5, x + dx, KERB + 4.4, z - 1.6, 0.18, VH.col(0x8e959c)); // the rams
    S().obox(world, ctx.prop, x + 6.6, z + 1.0, 0.8, 0.8, 0, KERB, KERB + 2.6, 0xf2f2ee, 'metal', F().ALL); // the control cab
    ctx.prop.box(x + 6.2, KERB + 1.5, z + 0.18, x + 7.0, KERB + 2.3, z + 0.2, VH.col(0x26323e));
    world.physics.addBox(x - 5.5, KERB + 2.4, z - 2.8, x + 5.5, KERB + 5.2, z + 0.2, 'metal', F().ALL); // the lid and the rams
  }

  /** A car-transporter lorry (static, solid): a cab and a two-deck trailer. Returns the deck spots [{ x, z, y, yaw }]. */
  function carCarrier(world, x, z, yaw) {
    const ctx = world.ctxAt(x, z);
    const fr = C().frame(x, z, yaw);
    const ob = (f, r, hf, hr, y0, y1, c) => {
      const [px, pz] = fr(f, r);
      ctx.prop.orientedBox(px, pz, hr, hf, yaw, KERB + y0, KERB + y1, c);
    };
    const cab = VH.col(0x2a55a8), steel = VH.col(0x8e959c), dark = VH.col(0x2a2d31);
    ob(8.6, 0, 1.2, 1.25, 0.55, 2.9, cab); // the cab
    ob(9.82, 0, 0.03, 1.1, 1.5, 2.6, VH.col(0x1d2832));
    ob(0, 0, 7.4, 1.2, 0.5, 1.0, dark); // the chassis
    ob(-0.8, 0, 6.6, 1.25, 1.0, 1.15, steel); // the lower deck
    ob(-0.8, 0, 6.6, 1.25, 2.9, 3.05, steel); // the upper deck
    for (const s of [-1, 1]) for (const f of [-7, -3.5, 0, 3.5, 5.6]) ob(f, s * 1.2, 0.08, 0.05, 1.0, 3.05, steel); // the uprights
    for (const f of [8.2, 4.6, -4.4, -5.8, -7.0]) for (const s of [-1, 1]) {
      const [px, pz] = fr(f, s * 1.05);
      C().wheel(ctx.prop, px, KERB + 0.5, pz, 0.5, 0.4, yaw, 0x17181a);
    }
    world.physics.addOrientedBox(fr(8.6, 0)[0], fr(8.6, 0)[1], 1.3, 1.25, yaw, 0, KERB + 2.9, 'metal', F().ALL);
    world.physics.addOrientedBox(fr(-0.8, 0)[0], fr(-0.8, 0)[1], 1.3, 6.65, yaw, 0, KERB + 1.15, 'metal', F().ALL);
    world.physics.addOrientedBox(fr(-0.8, 0)[0], fr(-0.8, 0)[1], 1.3, 6.65, yaw, KERB + 2.9, KERB + 3.05, 'metal', F().ALL);
    for (const s of [-1, 1]) for (const f of [-7, -3.5, 0, 3.5, 5.6]) world.physics.addOrientedBox(fr(f, s * 1.2)[0], fr(f, s * 1.2)[1], 0.06, 0.1, yaw, KERB + 1.15, KERB + 2.9, 'pole', F().SOLID | F().SHOTS);
    const out = [];
    for (const f of [-4.6, 0.3, 5.0]) for (const y of [KERB + 1.15, KERB + 3.05]) {
      const [px, pz] = fr(f, 0);
      out.push({ x: px, z: pz, y, yaw });
    }
    return out;
  }

  /** A speedboat on a road trailer (static, solid): the hull pointing along yaw. */
  function boatTrailer(world, x, z, yaw, hull, trim) {
    const ctx = world.ctxAt(x, z);
    const fr = C().frame(x, z, yaw);
    if (VH.Water && VH.Water.addDecorBoat) VH.Water.addDecorBoat(x, z, 1.1, 3.2, yaw); // (scenery: F says so, marinas.js)
    const ob = (f, r, hf, hr, y0, y1, c) => {
      const [px, pz] = fr(f, r);
      ctx.prop.orientedBox(px, pz, hr, hf, yaw, KERB + y0, KERB + y1, c);
    };
    ob(0, 0, 2.8, 0.15, 0.45, 0.6, VH.col(0x5b6168)); // the trailer's spine
    ob(3.6, 0, 0.8, 0.06, 0.45, 0.55, VH.col(0x5b6168)); // the drawbar
    for (const s of [-1, 1]) C().wheel(ctx.prop, fr(-0.4, s * 0.9)[0], KERB + 0.33, fr(-0.4, s * 0.9)[1], 0.33, 0.2, yaw, 0x17181a);
    ob(-0.3, 0, 2.3, 1.0, 0.65, 1.55, VH.col(hull)); // the hull
    ob(2.4, 0, 0.5, 0.65, 0.85, 1.55, VH.col(hull)); // the bow
    ob(2.85, 0, 0.12, 0.3, 1.1, 1.5, VH.col(hull));
    ob(-0.3, 0, 2.32, 1.02, 1.2, 1.32, VH.col(trim)); // the stripe
    ob(0.6, 0, 0.06, 0.8, 1.55, 2.05, VH.col(0x9ec8d8)); // the windscreen
    ob(-2.75, 0, 0.18, 0.2, 0.6, 1.8, VH.col(0x2a2d31)); // the outboard
    for (const [f, hf, hr, top] of [[-0.3, 2.32, 1.02, 2.05], [2.4, 0.52, 0.66, 1.55], [-2.75, 0.18, 0.21, 1.8]]) world.physics.addOrientedBox(fr(f, 0)[0], fr(f, 0)[1], hr, hf, yaw, 0, KERB + top, 'metal', F().ALL); // the hull, the bow, the outboard
    world.physics.addOrientedBox(fr(3.6, 0)[0], fr(3.6, 0)[1], 0.1, 0.8, yaw, 0, KERB + 0.55, 'metal', F().SOLID);
  }

  /** A touring caravan (static, solid): body, windows, a door, its A-frame, along yaw. */
  function caravan(world, x, z, yaw, hex, stripe) {
    const ctx = world.ctxAt(x, z);
    const fr = C().frame(x, z, yaw);
    const ob = (f, r, hf, hr, y0, y1, c, surf) => {
      const [px, pz] = fr(f, r);
      (surf || ctx.prop).orientedBox(px, pz, hr, hf, yaw, KERB + y0, KERB + y1, c);
    };
    ob(0, 0, 2.7, 1.12, 0.45, 2.6, VH.col(hex));
    ob(0, 0, 2.6, 1.0, 2.6, 2.7, VH.colMul(VH.col(hex), 0.9));
    for (const s of [-1, 1]) ob(0, s * 1.125, 2.65, 0.01, 0.95, 1.15, VH.col(stripe));
    for (const s of [-1, 1]) for (const f of [-1.6, 1.4]) ob(f, s * 1.13, 0.5, 0.01, 1.4, 1.95, VH.col(0x26323e));
    ob(2.71, 0, 0.01, 0.8, 1.4, 1.9, VH.col(0x26323e)); // the front window
    ob(-0.3, 1.13, 0.35, 0.01, 0.55, 2.2, VH.col(0xe9e4d8)); // the door
    ob(3.3, 0, 0.6, 0.05, 0.4, 0.55, VH.col(0x3a3f45)); // the A-frame
    for (const s of [-1, 1]) C().wheel(ctx.prop, fr(-0.2, s * 1.05)[0], KERB + 0.3, fr(-0.2, s * 1.05)[1], 0.3, 0.18, yaw, 0x17181a);
    const [cx, cz] = fr(0, 0);
    world.physics.addOrientedBox(cx, cz, 1.15, 2.72, yaw, 0, KERB + 2.7, 'metal', F().ALL);
    world.physics.addOrientedBox(fr(3.3, 0)[0], fr(3.3, 0)[1], 0.08, 0.62, yaw, 0, KERB + 0.55, 'metal', F().SOLID);
  }

  /** The pound's shells: the rows (clamps, dents, spots for real cars), the visitors and staff, the hall, the flatbed. */
  function buildPDShells(world) {
    const WN = W(), TK = T();
    const set = TK.shells('gateway_pound');
    let seed = 900;
    const RUSTY = [0x7a5a3a, 0x5a4636, 0x6a6e64, 0x8a6a48];
    for (const b of PD.rowBays) {
      seed++;
      if ((seed * 13) % 10 < 3) continue;
      const dented = (seed * 7) % 5 === 0, clamped = !dented && (seed * 3) % 4 === 0;
      const it = set.add(b.x, b.z, b.yaw, { seed, hex: dented && seed % 2 ? RUSTY[seed % RUSTY.length] : undefined, tilt: dented ? ((seed % 3) - 1) * 0.035 : 0, spot: !dented && !clamped && (seed * 11) % 9 === 0 ? WN.parkedSpot(b.x, b.z, b.yaw, seed) : null });
      if (clamped) TK.clamp(world, b.x, b.z, b.yaw, KERB, it.shape, seed % 2 ? 1 : -1);
      if (dented) TK.damage(world, b.x, b.z, b.yaw, KERB, it.shape, seed % 2 ? 1 : -1, it.tilt);
    }
    for (const b of PD.frontBays) {
      seed++;
      if ((seed * 11) % 10 < 5) continue;
      set.add(b.x, b.z, b.yaw, { seed, spot: (seed * 7) % 4 === 0 ? WN.parkedSpot(b.x, b.z, b.yaw, seed) : null });
    }
    // The auction cars: clean, bright, every bay taken.
    const SHOW = [0xc8202a, 0xe8e8e4, 0x2a4a7a, 0x1c1e22, 0xd8a028, 0x3c6e8a, 0x30503a, 0x9aa0a6];
    PD.hallBays.forEach((b, i) => set.add(b.x, b.z, b.yaw, { seed: seed + i, hex: SHOW[i % SHOW.length] }));
    // Cars on the transporter's decks.
    (PD.carrier || []).forEach((d, i) => set.add(d.x, d.z, d.yaw, { seed: 70 + i * 3, y: d.y, shape: i % 2 ? 'hatch' : 'saloon' }));
    // A dented car on the recovery truck's bed.
    const fc = PD.flatbedCar;
    set.add(fc.x, fc.z, fc.yaw, { seed: 3, shape: 'hatch', hex: 0x8a1c1c, y: fc.y });
    TK.damage(world, fc.x, fc.z, fc.yaw, fc.y, 'hatch', 1);
    set.build(world);
  }

  // ------------------------------------------------------------- moving parts
  function fmtLap(t) {
    const m = Math.floor(t / 60), s = t - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
  }

  /** The timed laps at Redline MX, the pits' bikes, the counters and the parked cars. */
  class GatewayLife {
    constructor(game) {
      this.game = game;
      this.saveKey = 'gateway';
      this.t = 0;
      this.lap = { on: false, t0: 0, next: 0, prevZ: 0, best: 0, laps: 0, shown: false, told: false };
      this.lot = 0; // the pound's auction lot on offer (the next comes in when you buy)
      const world = game.world;
      if (!world || !world.gatewayBuilt) return;
      const WN = W();
      // The pits' bikes wait at their spots (taken, a fresh one appears there when nobody is looking).
      if (game.vehicles && game.vehicles.addFixedSpot) {
        for (const s of MX.bikeSpots || []) if (VH.Vehicle.typeSpec(s.type)) game.vehicles.addFixedSpot({ type: s.type, x: s.x, z: s.z, yaw: s.yaw, color: s.color, r: 3 });
      }
      // Parked cars: a real one may stand on some bays (the shell there steps aside).
      const list = [];
      for (const sh of world.townShells || []) for (const it of sh.list) if (it.spot) list.push(it.spot);
      WN.addParkedSpots(game, list);
      this._clearGates();
      if (game.interaction && game.interaction.on) {
        game.interaction.on('redlineBuy', (item, player) => this._buy(item, player, 'Redline MX'));
        game.interaction.on('longstayInfo', (item) => {
          if (item.what === 'timetable') {
            const env = game.environment;
            const h = env && env.hours !== undefined ? env.hours : 12;
            const mins = Math.floor((h % 1) * 60);
            const next = 10 - (mins % 10);
            VH.events.emit('notify', { title: 'Terminal shuttle', text: (h >= 1 && h < 5 ? 'Night service: every 30 minutes. ' : 'The next shuttle to the terminal leaves in ' + next + ' minute' + (next === 1 ? '' : 's') + '. ') + 'Free for Long Stay customers.', icon: '🚌' });
          } else {
            const LINES = ['"Lost your ticket? Everybody loses their ticket. Row letters are on the lamp posts, love."', '"The multi-storey roof has the best view of the planes. Not that I go up there on my break."', '"If you find a car with its lights left on, come and tell me. There is always one."'];
            this._talk = ((this._talk || 0) + 1) % LINES.length;
            VH.events.emit('notify', { title: 'The car park attendant', text: LINES[this._talk], icon: '🅿' });
          }
          return 2;
        });
        game.interaction.on('cargoBuy', (item, player) => this._buy(item, player, 'the Tailgate Café'));
        game.interaction.on('cargoInfo', (item) => {
          if (item.what === 'board') {
            const ARR = ['Flight GC 214 from Port Ambrose: 18 pallets, landed', 'Flight GC 330 from Saltmarsh: flowers (chilled), due 14:20', 'Container NWFU 418226: cleared, collect from A2', 'Flight GC 102 from Kestrel Bay: parcels, on time'];
            this._board = ((this._board || 0) + 1) % ARR.length;
            VH.events.emit('notify', { title: 'Arrivals board', text: ARR[this._board] + '.', icon: '📋' });
          } else {
            const LINES = ['"Papers? No? Then you are on foot, and you stay out of the forklift lanes."', '"Those boxes in stack C are going to the airport tonight. Do not ask me what is in them, I just open the gate."', '"The Tailgate does a fry-up that will keep you going till Thursday."'];
            this._guard = ((this._guard || 0) + 1) % LINES.length;
            VH.events.emit('notify', { title: 'The security guard', text: LINES[this._guard], icon: '👮' });
          }
          return 2;
        });
        game.interaction.on('poundBuy', (item, player) => this._auction(player));
        game.interaction.on('poundInfo', (item) => {
          if (item.what === 'lots') {
            const [type, price] = POUND_LOTS[this.lot % POUND_LOTS.length];
            const spec = VH.Vehicle.typeSpec(type);
            VH.events.emit('notify', { title: 'The lot board', text: 'Unclaimed after 90 days, sold as seen. On offer now: a ' + (spec ? spec.name : type) + ' for ' + VH.util.formatMoney(price) + ' (bid at the office on Cinder Road).', icon: '🔨' });
          } else {
            const LINES = ['"Towed? Everyone says they were only parked for a minute."', '"The clamped ones are waiting on their owners. The rusty ones have been waiting a very long time."', '"Auction cars go out through the release bay. Drive carefully, they have not been washed since the nineties."'];
            this._officer = ((this._officer || 0) + 1) % LINES.length;
            VH.events.emit('notify', { title: 'The pound officer', text: LINES[this._officer], icon: '🚔' });
          }
          return 2;
        });
        game.interaction.on('redlineBoard', () => {
          const L = this.lap;
          const text = L.best ? 'Your best lap: ' + fmtLap(L.best) + ' (' + L.laps + ' clean lap' + (L.laps === 1 ? '' : 's') + '). Beat it for $100.' : 'No lap on the board yet. Ride through the start/finish line on a bike and go round: $300 for your first clean lap.';
          VH.events.emit('notify', { title: 'Redline MX lap board', text, icon: '⏱' });
          return 2;
        });
      }
    }

    _buy(item, player, where) {
      if (player.money < item.price) {
        VH.events.emit('notify', { title: 'Not enough cash', text: VH.util.formatMoney(item.price) + ' at ' + where + '.', icon: '✕', tone: 'bad' });
        return 1;
      }
      player.money -= item.price;
      const before = player.health;
      if (item.heal) player.heal(item.heal);
      VH.events.emit('money:changed', { delta: -item.price, reason: where });
      const gained = Math.round(player.health - before);
      const LINES = {
        programme: ['A programme', 'Riders, teams and the lap record. The centre pages are a poster of the Sky Hook.', '📰'],
        roll: ['Bacon roll and a tea', 'Brown sauce, obviously. ', '☕'],
        burger: ['A Redline burger', 'Double patty, extra onions. ', '🍔'],
        fryup: ['A fry-up and a mug of tea', 'Eggs, beans, toast and a tea you could stand a spoon in. ', '🍳'],
      };
      const [title, text, icon] = LINES[item.what] || [where, '', '✓'];
      VH.events.emit('notify', { title, text: text + (item.heal ? (gained > 0 ? '+' + gained + ' health' : 'You were already feeling fine.') : ''), icon });
      return 1.5;
    }

    /** Keep kerbside parked cars out of the gates and drives (again after a new game: the streamer's clear() frees every spot). */
    _clearGates() {
      const game = this.game, WN = W();
      WN.clearSpots(game, [[MX.drive.x0 - 3, MX.z0 - 12, MX.drive.x1 + 3, MX.z0 + 2], [MX.southGate[0] - 3, MX.z1 - 2, MX.southGate[1] + 3, MX.z1 + 12]]);
      // Kerbside cars off the gates of the long stay and the cargo terminal.
      for (const G of [LS, CG, PD]) WN.clearSpots(game, [[G.inLane[0] - 4, G.z0 - 12, G.outLane[1] + 4, G.z0 + 2], [G.inLane[0] - 4, G.z1 - 2, G.outLane[1] + 4, G.z1 + 12]]);
      // ... and off the pound's release bay, the tow trucks' way out and the car parks' entrances.
      for (const [a0, a1] of [[PD.release.x0, PD.release.x1], [PD.tows[0] - 4, PD.tows[2] + 4], PD.visitors.gap, [PD.staff.x0 + 30, PD.staff.x0 + 37]]) WN.clearSpots(game, [[a0 - 4, PD.z0 - 12, a1 + 4, PD.z0 + 2]]);
    }

    /** The pound's auction: pay the lot's price, the car waits in the release bay, the next lot comes in. */
    _auction(player) {
      const g = this.game;
      const [type, price] = POUND_LOTS[this.lot % POUND_LOTS.length];
      const spec = VH.Vehicle.typeSpec(type);
      const name = spec ? spec.name : type;
      const R = PD.release, rx = (R.x0 + R.x1) / 2, rz = (R.z0 + R.z1) / 2;
      if (!spec || !g.vehicles) return 1;
      if (player.money < price) {
        VH.events.emit('notify', { title: 'Not enough cash', text: 'The ' + name + ' on offer is ' + VH.util.formatMoney(price) + '.', icon: '✕', tone: 'bad' });
        return 1;
      }
      if (g.vehicles.list.some((v) => !v.removed && Math.abs(v.pos.x - rx) < 5 && Math.abs(v.pos.z - rz) < 9)) {
        VH.events.emit('notify', { title: 'The release bay is busy', text: 'Move the car in the release bay first, then come back to collect your ' + name + '.', icon: '🚗' });
        return 2;
      }
      player.money -= price;
      VH.events.emit('money:changed', { delta: -price, reason: 'Gateway Pound auction' });
      g.vehicles.spawn(type, rx, rz, PI, { persistent: true });
      this.lot = (this.lot + 1) % POUND_LOTS.length;
      VH.events.emit('notify', { title: 'Sold to you!', text: 'Your ' + name + ' is waiting in the release bay, outside on the right. Next lot: ' + (VH.Vehicle.typeSpec(POUND_LOTS[this.lot][0]) || { name: POUND_LOTS[this.lot][0] }).name + '.', icon: '🔨', tone: 'good' });
      if (g.missions && g.missions.save) g.missions.save();
      return 2;
    }

    update(dt) {
      this.t += dt;
      const g = this.game;
      if (!g.world || !g.world.gatewayBuilt) return;
      this._shellT = (this._shellT || 0) - dt;
      if (this._shellT <= 0) {
        this._shellT = 0.5;
        T().updateShells(g.world, g.renderer.camera.position);
      }
      T().updateBarriers(g, dt);
      this._lapUpdate();
    }

    /** The lap clock: starts at the start/finish line on a bike (or any vehicle), checkpoints in order, best lap saved. */
    _lapUpdate() {
      const g = this.game, L = this.lap, p = g.player;
      if (!p) return;
      const v = p.inVehicle && p.vehicle && !p.vehicle.puppet ? p.vehicle : null; // (a passenger online rides no laps)
      const pos = p.inVehicle && p.vehicle ? p.vehicle.pos : p.pos;
      const inside = pos.x > MX.x0 && pos.x < MX.fenceX && pos.z > MX.z0 && pos.z < MX.z1;
      const busy = (g.missions && g.missions.run) || (g.challenges && g.challenges.active);
      if (!v || !inside || busy) {
        if (L.on) this._stopLap(!v ? 'You got off: the clock stops.' : !inside ? 'You left the track: the clock stops.' : null);
        L.prevZ = pos.z;
        L.told = inside && !busy ? L.told : false;
        return;
      }
      if (!L.told) {
        L.told = true;
        VH.events.emit('notify', { title: 'Redline MX', text: 'Ride through the start/finish line to start a timed lap.' + (L.best ? ' Your best: ' + fmtLap(L.best) + '.' : ''), icon: '🏁' });
      }
      const crossed = L.prevZ < MX.lineZ && pos.z >= MX.lineZ && pos.x > MX.lineX[0] - 1 && pos.x < MX.lineX[1] + 1;
      L.prevZ = pos.z;
      if (L.on) {
        const sx = SECTORS[L.next];
        if (sx && Math.hypot(pos.x - sx[0], pos.z - sx[1]) < 8) {
          L.next++;
          if (g.audio && g.audio.checkpoint) g.audio.checkpoint();
        }
        g.hud.setChallengeTimer(fmtLap(this.t - L.t0));
        g.hud.setChallengeInfo((L.best ? 'Best ' + fmtLap(L.best) + '  ·  ' : '') + 'Checkpoint ' + Math.min(L.next + 1, SECTORS.length) + ' / ' + SECTORS.length);
      }
      if (!crossed) return;
      if (L.on) {
        const secs = this.t - L.t0;
        if (L.next >= SECTORS.length) this._lapDone(secs);
        else {
          g.hud.popText('Lap not counted: you missed part of the track', 'bad');
          VH.events.emit('notify', { title: 'Lap not counted', text: 'You missed a section (' + (SECTORS.length - L.next) + ' checkpoint' + (SECTORS.length - L.next === 1 ? '' : 's') + '). The next lap has started.', icon: '✕', tone: 'bad' });
        }
      } else {
        g.hud.showChallenge(true, { name: 'Redline MX', kind: 'freerun' });
        L.on = true;
      }
      L.t0 = this.t;
      L.next = 0;
      if (g.audio && g.audio.checkpoint) g.audio.checkpoint();
    }

    _lapDone(secs) {
      const g = this.game, L = this.lap;
      const best = !L.best || secs < L.best;
      L.laps++;
      g.hud.popText('Lap ' + fmtLap(secs), best ? 'good' : '');
      if (L.laps === 1 || !L.best) {
        L.best = secs;
        g.giveMoney(300, 'Redline MX');
        VH.events.emit('notify', { title: 'Your first clean lap!', text: 'Redline MX in ' + fmtLap(secs) + '. That is on the board now. +$300', icon: '🏁', tone: 'good' });
      } else if (best) {
        const gain = L.best - secs;
        L.best = secs;
        g.giveMoney(100, 'Redline MX');
        VH.events.emit('notify', { title: 'New best lap!', text: fmtLap(secs) + ' (' + gain.toFixed(2) + ' s quicker). +$100', icon: '🏁', tone: 'good' });
      } else {
        VH.events.emit('notify', { title: 'Lap ' + fmtLap(secs), text: 'Your best is ' + fmtLap(L.best) + ' (+' + (secs - L.best).toFixed(2) + ' s).', icon: '⏱' });
      }
      if (g.achievements && g.achievements.check) g.achievements.check();
      if (g.missions && g.missions.save) g.missions.save();
    }

    _stopLap(why) {
      const L = this.lap;
      L.on = false;
      L.next = 0;
      this.game.hud.showChallenge(false);
      if (why) VH.events.emit('notify', { title: 'Redline MX', text: why, icon: '⏱' });
    }

    stats() {
      return this.lap.best ? [['Best lap at Redline MX', fmtLap(this.lap.best)]] : [];
    }
    serialize() {
      return { mxBest: this.lap.best, mxLaps: this.lap.laps, poundLot: this.lot };
    }
    load(d) {
      this.lap.best = (d && +d.mxBest) || 0;
      this.lap.laps = (d && +d.mxLaps) || 0;
      this.lot = (d && +d.poundLot) || 0;
      if (this.lap.on) this._stopLap(null);
    }
    reset() {
      if (this.lap.on) this._stopLap(null);
      this.lot = 0;
      if (this.game.world && this.game.world.gatewayBuilt) this._clearGates();
    }
    stop() {
      if (this.lap.on) this._stopLap(null);
    }
  }

  /** The car park's shells, and which ones stand on a parked-car spot. */
  function buildShells(world) {
    const WN = W(), TK = T();
    const set = TK.shells('redline_mx');
    let seed = 41;
    for (const b of MX.bays || []) {
      seed++;
      if ((seed * 7) % 9 < 2) continue; // a few empty bays
      const spot = (seed * 5) % 3 === 0 ? WN.parkedSpot(b.x, b.z, b.yaw, seed) : null;
      set.add(b.x, b.z, b.yaw, { seed, spot });
    }
    set.build(world);
  }

  // For play-tests (tools and the scratch scripts): the plan.
  VH.GatewayPlan = { MX, PIECES, JUMPS, SECTORS, centreLine };

  // -------------------------------------------------------------- register
  VH.Districts.register({
    id: D,
    name: 'Gateway Park',
    plots: ['redline_mx', 'longstay_parking', 'gateway_cargo', 'gateway_pound'],
    build(world, layout) {
      const t0 = performance.now();
      if (!layout.plots || !layout.plots.redline_mx || !VH.WNKit || !VH.CountryKit || !VH.SouthKit || !VH.TownKit) return;
      world.interactables = world.interactables || [];
      buildMX(world);
      buildShells(world);
      buildLongStay(world);
      buildLSShells(world);
      world.longstayBuilt = true;
      buildCargo(world);
      buildCGShells(world);
      world.cargoBuilt = true;
      buildPound(world);
      buildPDShells(world);
      world.poundBuilt = true;
      world.gatewayBuilt = true;
      this.buildMs = Math.round(performance.now() - t0);
    },
    registerPlaces(world, places) {
      if (!world.gatewayBuilt) return;
      const add = (id, p) => {
        const def = places.defs && places.defs[id];
        places.add(id, Object.assign({ district: D, desc: def && def.desc }, p));
      };
      add('redline_mx', { name: 'Redline MX', x: (MX.drive.x0 + MX.drive.x1) / 2 - 8, z: MX.z0 - 0.8, yaw: 0, kind: 'motocross', landmark: true });
      const extra = places.extra[D];
      if (extra) {
        extra.push(
          { x: MX.pitLane.x1 + 2, z: MX.lineZ + 2, yaw: -PI / 2, kinds: ['motocross', 'track', 'race'], name: 'The start/finish line, Redline MX' },
          { x: MX.stand.top ? MX.stand.top.back - 1 : -1382, z: -772, y: MX.stand.top ? MX.stand.top.y : KERB + 2.9, yaw: -PI / 2, kinds: ['motocross', 'stadium', 'overlook'], name: 'The Redline Stand' },
          { x: MX.tower.x0 + 2.5, z: MX.tower.z0 + 3, y: KERB + MX.tower.h, yaw: -PI / 2, kinds: ['rooftop', 'overlook', 'motocross'], name: 'The roof of the timing tower, Redline MX' },
          { x: MX.pits.x0 + 14, z: (MX.pits.z0 + MX.pits.z1) / 2, yaw: PI / 2, kinds: ['motocross', 'garage', 'yard'], name: 'The pits, Redline MX' },
          { x: -1332.4, z: -824.6, yaw: -PI / 2, kinds: ['cafe', 'bar', 'storefront', 'motocross'], name: 'The clubhouse, Redline MX' }, // on the veranda by the café counter
          { x: MX.south.x0 + 16, z: MX.south.z0 + 10, yaw: -PI / 2, kinds: ['diner', 'cafe', 'park'], name: 'The Redline Grill' },
          { x: -1340, z: -848, yaw: PI, kinds: ['parking', 'street'], name: 'The car park, Redline MX' },
          { x: -1500, z: -776, yaw: -PI / 2, kinds: ['motocross', 'field', 'track'], name: 'The infield, Redline MX' },
          { x: -1363, z: -829, yaw: 0, kinds: ['garage', 'yard', 'alley'], name: 'The bike wash, Redline MX' },
        );
      }
      if (!world.longstayBuilt) return;
      add('longstay_parking', { name: 'Gateway Long Stay', x: LS.inLane[0] - 3, z: LS.z0 - 0.8, yaw: 0, kind: 'parking', landmark: true });
      if (extra) {
        extra.push(
          { x: (LS.island[0] + LS.island[1]) / 2, z: LS.gateZ + 5, yaw: 0, kinds: ['parking', 'street', 'kerb'], name: 'The ticket booth, Gateway Long Stay' },
          { x: LS.shelter.x0 + 1.6, z: (LS.shelter.z0 + LS.shelter.z1) / 2, yaw: -PI / 2, kinds: ['taxi', 'drop', 'kerb', 'parking'], name: 'The terminal shuttle stop, Gateway Long Stay' },
          { x: -1230, z: -929, y: MS.d2, yaw: PI / 2, kinds: ['rooftop', 'overlook', 'parking', 'car_park'], name: 'The roof of the multi-storey, Gateway Long Stay' },
          { x: -1240, z: -909, yaw: PI / 2, kinds: ['car_park', 'parking', 'garage'], name: 'Inside the multi-storey, Gateway Long Stay' },
          { x: LS.ev.x0 + 34, z: LS.ev.z0 + 9.5, yaw: 0, kinds: ['parking', 'storefront'], name: 'The help point, Gateway Long Stay' },
          { x: -1230, z: -1003, yaw: PI / 2, kinds: ['parking', 'car_park', 'street'], name: 'Row C, Gateway Long Stay' },
          { x: -1100, z: -952.5, yaw: -PI / 2, kinds: ['parking', 'car_park', 'street'], name: 'Row K, Gateway Long Stay' },
        );
      }
      if (!world.cargoBuilt) return;
      add('gateway_cargo', { name: 'Gateway Cargo Terminal', x: CG.inLane[0] - 3, z: CG.z0 - 0.8, yaw: 0, kind: 'cargo', landmark: true });
      if (extra) {
        const H = CG.wh, low = CG.lowTops[1] || CG.lowTops[0];
        extra.push(
          { x: (CG.island[0] + CG.island[1]) / 2, z: CG.gateZ + 5.5, yaw: 0, kinds: ['warehouse', 'yard', 'street'], name: 'The gatehouse, Gateway Cargo' },
          { x: CG.docks[3], z: H.z1 + 8, yaw: PI, kinds: ['warehouse', 'yard', 'loading', 'dock'], name: 'The loading docks, Gateway Cargo' },
          { x: CG.door.x, z: H.z1 - 8, yaw: PI, kinds: ['warehouse', 'garage', 'interior'], name: 'Bay 8, inside the warehouse, Gateway Cargo' },
          { x: low.x, z: low.z, y: low.y, yaw: PI / 2, kinds: ['rooftop', 'overlook', 'yard'], name: 'On the containers, Gateway Cargo' },
          { x: CG.stackX[0] + 15, z: CG.stackZ[1] - 3.7, yaw: PI / 2, kinds: ['warehouse', 'yard', 'alley'], name: 'The container stacks, Gateway Cargo' },
          { x: -1010, z: -924, yaw: PI / 2, kinds: ['parking', 'yard', 'truck'], name: 'The lorry park, Gateway Cargo' },
          { x: CG.cafe.x0 - 2.5, z: (CG.cafe.z0 + CG.cafe.z1) / 2, yaw: PI / 2, kinds: ['cafe', 'diner', 'storefront'], name: 'The Tailgate Café, Gateway Cargo' },
          { x: CG.office.x1 - 5, z: CG.office.z1 + 1.6, yaw: PI, kinds: ['office', 'storefront', 'warehouse'], name: 'The office, Gateway Cargo' },
          { x: (CG.fuel.x0 + CG.fuel.x1) / 2 - 3, z: (CG.fuel.z0 + CG.fuel.z1) / 2, yaw: PI / 2, kinds: ['gas_station', 'yard'], name: 'The fuel island, Gateway Cargo' },
        );
      }
      if (!world.poundBuilt) return;
      add('gateway_pound', { name: 'Gateway Vehicle Pound', x: PD.office.x0 + 9, z: PD.z0 - 0.8, yaw: 0, kind: 'pound', landmark: true });
      if (extra) {
        extra.push(
          { x: PD.office.x0 + 9, z: PD.office.z0 + 2.5, yaw: 0, kinds: ['office', 'storefront', 'interior'], name: 'The release office, Gateway Vehicle Pound' },
          { x: (PD.release.x0 + PD.release.x1) / 2 + 9, z: -640, yaw: -PI / 2, kinds: ['parking', 'street', 'kerb'], name: 'The release bay, Gateway Vehicle Pound' },
          { x: -1520, z: -581.5, yaw: PI / 2, kinds: ['parking', 'yard', 'car_park'], name: 'Row C, Gateway Vehicle Pound' },
          { x: -1370, z: -615.5, yaw: -PI / 2, kinds: ['parking', 'yard', 'car_park'], name: 'Row I, Gateway Vehicle Pound' },
          { x: PD.hall.x0 + 3, z: (PD.hall.z0 + PD.hall.z1) / 2, yaw: PI / 2, kinds: ['warehouse', 'interior', 'garage'], name: 'The auction hall, Gateway Vehicle Pound' },
          { x: PD.shop.x0 + 17, z: PD.shop.z0 - 3, yaw: 0, kinds: ['garage', 'yard'], name: 'The recovery workshop, Gateway Vehicle Pound' },
          { x: -1505, z: -480, yaw: PI / 2, kinds: ['yard', 'alley'], name: 'The caravans and boats, Gateway Vehicle Pound' },
          { x: -1408, z: -505, yaw: PI, kinds: ['yard', 'alley', 'scrapyard'], name: 'The crusher, Gateway Vehicle Pound' },
        );
      }
    },
    System: GatewayLife,
  });

  // -------------------------------------------------------------- the map
  VH.MapPainters = VH.MapPainters || [];
  VH.MapPainters.push((g, layout, o) => {
    if (!layout.plots || !layout.plots.redline_mx || !VH.Districts.owner('redline_mx')) return;
    const R = o.R, P = MX;
    g.fillStyle = '#9cbc78';
    R(P.x0 + 1.6, P.z0 + 1.6, P.fenceX, P.z1 - 1.6);
    g.fillStyle = '#b8b0a0';
    R(P.fenceX, P.z0 + 1.6, P.x1 - 1.6, P.z1 - 1.6);
    // The track.
    const pts = centreLine(4);
    g.strokeStyle = '#8a6440';
    g.lineWidth = P.tw;
    g.lineJoin = 'round';
    g.beginPath();
    pts.forEach((q, i) => (i ? g.lineTo(q.x, q.z) : g.moveTo(q.x, q.z)));
    g.closePath();
    g.stroke();
    g.fillStyle = '#6e4c30';
    for (const J of JUMPS) {
      const L = J.pts2 ? J.pts2[J.pts2.length - 1][0] : J.pts ? J.pts[J.pts.length - 1][0] : J.whoops ? J.whoops * 3.6 : J.rollers * 9;
      const x1 = J.x + Math.sin(J.h) * L, z1 = J.z + Math.cos(J.h) * L;
      R(Math.min(J.x, x1) - (J.h % PI ? 0 : 3), Math.min(J.z, z1) - (J.h % PI ? 3 : 0), Math.max(J.x, x1) + (J.h % PI ? 0 : 3), Math.max(J.z, z1) + (J.h % PI ? 3 : 0));
    }
    W().mapBox(g, R, P.stand.x0, P.stand.z0, P.stand.x0 + 6.3, P.stand.z1, '#d8d4cc');
    W().mapBox(g, R, P.tower.x0, P.tower.z0, P.tower.x1, P.tower.z1, '#f2f2ee');
    W().mapBox(g, R, -1331, -834, -1312, -818, '#c8202a');
    g.fillStyle = '#d8d2c4';
    R(P.drive.x0, P.z0 + 1.6, P.drive.x1, P.pits.z0);
    if (!VH.Districts.owner('longstay_parking')) return;
    // Gateway Long Stay: the tarmac, the spine road, the rows, the multi-storey, the shuttle stop.
    const L = LS;
    g.fillStyle = '#9c9c98';
    R(L.x0 + 1.6, L.z0 + 1.6, L.x1 - 1.6, L.z1 - 1.6);
    g.fillStyle = '#7e7e7a';
    R(L.inLane[0], L.z0 + 1.6, L.outLane[1], L.z1 - 1.6);
    g.fillStyle = '#b4b4ae';
    for (const B of [L.west, L.east]) for (let m = 0; m < B.mods; m++) {
      const z0 = B.z0 + m * 17;
      R(B.x0, z0, B.x1, z0 + 5);
      R(B.x0, z0 + 12, B.x1, z0 + 17);
    }
    W().mapBox(g, R, MS.x0, MS.z0, MS.x1, MS.z1, '#c8c4bc');
    W().mapBox(g, R, L.shelter.x0, L.shelter.z0, L.shelter.x1, L.shelter.z1, '#2a55a8');
    g.fillStyle = '#2a7a3a';
    R(L.ev.x0, L.ev.z0, L.ev.x1, L.ev.z0 + 5);
    if (!VH.Districts.owner('gateway_cargo')) return;
    // Gateway Cargo: the yard, the spine road, the warehouse, the container blocks, the lorries' rows.
    const Cg = CG;
    g.fillStyle = '#b4b0a8';
    R(Cg.x0 + 1.6, Cg.z0 + 1.6, Cg.x1 - 1.6, Cg.z1 - 1.6);
    g.fillStyle = '#7e7e7a';
    R(Cg.inLane[0], Cg.z0 + 1.6, Cg.outLane[1], Cg.z1 - 1.6);
    W().mapBox(g, R, Cg.wh.x0, Cg.wh.z0, Cg.wh.x1, Cg.wh.z1, '#c4c9ce');
    g.fillStyle = '#1f6e5a';
    R(Cg.wh.x0, Cg.wh.z0, Cg.wh.x1, Cg.wh.z0 + 3);
    const BLK = ['#b8442c', '#2a5a8a', '#1f6e5a', '#d8a028'];
    for (let bi = 0; bi < Cg.stackX.length; bi++) for (let bj = 0; bj < Cg.stackZ.length; bj++) {
      g.fillStyle = BLK[(bi + bj) % BLK.length];
      R(Cg.stackX[bi], Cg.stackZ[bj], Cg.stackX[bi] + (bi === 2 && bj === 3 ? 2.7 : 11), Cg.stackZ[bj] + 37.5);
    }
    g.fillStyle = '#e8e4da';
    R(Cg.lorries.x0 - 1.3, -948, Cg.lorries.x0 + (Cg.lorries.n - 1) * 4.2 + 1.3, -933);
    R(Cg.lorries.x0 - 1.3, -915, Cg.lorries.x0 + (Cg.lorries.n - 1) * 4.2 + 1.3, -900);
    W().mapBox(g, R, Cg.office.x0, Cg.office.z0, Cg.office.x1, Cg.office.z1, '#f2f2ee');
    W().mapBox(g, R, Cg.cafe.x0, Cg.cafe.z0, Cg.cafe.x1, Cg.cafe.z1, '#c8202a');
    W().mapBox(g, R, Cg.fuel.x0, Cg.fuel.z0, Cg.fuel.x1, Cg.fuel.z1, '#f2f2ee');
    if (!VH.Districts.owner('gateway_pound')) return;
    // Gateway Vehicle Pound: the compound, the drive, the rows, the hall, the workshop, the office.
    const Pd = PD;
    g.fillStyle = '#a8a8a4';
    R(Pd.x0 + 1.6, Pd.z0 + 1.6, Pd.x1 - 1.6, Pd.z1 - 1.6);
    g.fillStyle = '#7e7e7a';
    R(Pd.inLane[0], Pd.z0 + 1.6, Pd.outLane[1], Pd.z1 - 1.6);
    g.fillStyle = '#c4c0b8';
    for (const B of [Pd.west, Pd.east, Pd.east2]) for (let m = 0; m < B.mods; m++) {
      const z0 = B.z0 + m * 17;
      R(B.x0, z0, B.x1, z0 + 5);
      R(B.x0, z0 + 12, B.x1, z0 + 17);
    }
    g.strokeStyle = '#3a3f45';
    g.lineWidth = 1.2;
    g.strokeRect(Pd.fence.x0, Pd.fence.z0, Pd.fence.x1 - Pd.fence.x0, Pd.fence.z1 - Pd.fence.z0);
    W().mapBox(g, R, Pd.hall.x0, Pd.hall.z0, Pd.hall.x1, Pd.hall.z1, '#23407a');
    W().mapBox(g, R, Pd.shop.x0, Pd.shop.z0, Pd.shop.x1, Pd.shop.z1, '#5b6168');
    W().mapBox(g, R, Pd.office.x0, Pd.office.z0, Pd.office.x1, Pd.office.z1, '#e8ecf2');
    g.fillStyle = '#f2c61f';
    R(Pd.release.x0, Pd.release.z0, Pd.release.x1, Pd.release.z1);
  });
})();
