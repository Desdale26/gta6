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
        W().sign(world, { x: B.x0 + 0.8, y: KERB + 2.4, z: z0 + 8.5, yaw: B === P.east ? -PI / 2 : PI / 2, w: 0.9, h: 0.9, lines: [letter], style: 'info', posts: true });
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
      ctx.detail.box(Sh.x1 + 2.15, KERB + 0.2, z - 0.2, Sh.x1 + 2.2, KERB + 1.0, z + 0.2, VH.col(0x8e959c));
    }
    world.physics.addBox(Sh.x1 + 1.2, 0, Sh.z1 + 2.8, Sh.x1 + 2.2, KERB + 1.0, Sh.z1 + 4.7, 'metal', F().SOLID | F().SHOTS);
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
      WN.clearSpots(game, [[MX.drive.x0 - 3, MX.z0 - 12, MX.drive.x1 + 3, MX.z0 + 2], [MX.southGate[0] - 3, MX.z1 - 2, MX.southGate[1] + 3, MX.z1 + 12]]);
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
      };
      const [title, text, icon] = LINES[item.what] || [where, '', '✓'];
      VH.events.emit('notify', { title, text: text + (item.heal ? (gained > 0 ? '+' + gained + ' health' : 'You were already feeling fine.') : ''), icon });
      return 1.5;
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
      const v = p.inVehicle && p.vehicle ? p.vehicle : null;
      const pos = v ? v.pos : p.pos;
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
      return { mxBest: this.lap.best, mxLaps: this.lap.laps };
    }
    load(d) {
      this.lap.best = (d && +d.mxBest) || 0;
      this.lap.laps = (d && +d.mxLaps) || 0;
      if (this.lap.on) this._stopLap(null);
    }
    reset() {
      if (this.lap.on) this._stopLap(null);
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
    plots: ['redline_mx', 'longstay_parking'],
    build(world, layout) {
      const t0 = performance.now();
      if (!layout.plots || !layout.plots.redline_mx || !VH.WNKit || !VH.CountryKit || !VH.SouthKit || !VH.TownKit) return;
      world.interactables = world.interactables || [];
      buildMX(world);
      buildShells(world);
      buildLongStay(world);
      buildLSShells(world);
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
          { x: -1325, z: -826, yaw: -PI / 2, kinds: ['cafe', 'bar', 'storefront', 'motocross'], name: 'The clubhouse, Redline MX' },
          { x: MX.south.x0 + 16, z: MX.south.z0 + 10, yaw: -PI / 2, kinds: ['diner', 'cafe', 'park'], name: 'The Redline Grill' },
          { x: -1340, z: -848, yaw: PI, kinds: ['parking', 'street'], name: 'The car park, Redline MX' },
          { x: -1500, z: -776, yaw: -PI / 2, kinds: ['motocross', 'field', 'track'], name: 'The infield, Redline MX' },
          { x: -1363, z: -829, yaw: 0, kinds: ['garage', 'yard', 'alley'], name: 'The bike wash, Redline MX' },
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
  });
})();
