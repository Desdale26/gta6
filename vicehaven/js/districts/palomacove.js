/*
 * districts/palomacove.js — Paloma Cove's landmarks (VICEHAVEN 4.0, FILL-TOWN):
 * toll paid, flip-flops on.
 *
 *   cove_campsite    Cove Campsite: the gate and the camp shop on Cove Road,
 *                    gravel tracks between hedged fields of pitches (tents,
 *                    caravans, campervans, numbered posts), the shower block
 *                    you walk into, campfire circles with log seats, the
 *                    playground (swings, a slide, a climbing frame)
 *   cove_beach_club  Cove Beach Club: the clubhouse on Shell Street, the deck
 *                    over the sand with the pool you can wade into, loungers
 *                    and parasols, the Driftwood bar, the DJ booth, string
 *                    lights; sunbeds on the sand to the shore
 *   paloma_cove      Paloma Cove: the beach. The promenade on Dolphin Road,
 *                    the beach huts, the sand running on down into the water
 *                    (the islet's railing opens for it), the lifeguard tower
 *                    you climb, the rock pools, the kayaks and their jetty,
 *                    the ice-lolly kiosk
 *   (and the toll plaza at the Cove Causeway's island end on Cove Road: the
 *   booths on the verges and the canopy over both lanes; traffic drives on)
 *
 * Static parts go into the chunk builders like southgate.js, with its kit
 * (VH.SGKit: rooms, boards in one texture a chunk, benches, lamp columns).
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
  const G = () => VH.SGKit;
  const D = 'palomacove';

  // ----------------------------------------------------------------- plan
  const CV = {
    x0: 603, x1: 753, z0: 1483, z1: 1777, e: 1.6,
    gate: [690, 702], drive: [693, 699], // the way in from Cove Road, the main track north
    tracks: [1540, 1620, 1700], // the cross tracks (5 m wide), x 608..748
    shop: { x0: 706, x1: 728, z0: 1748, z1: 1768, h: 3.4 },
    showers: { x0: 712, x1: 736, z0: 1628, z1: 1644, h: 3.2 },
    play: { x0: 610, x1: 642, z0: 1490, z1: 1522 },
    fires: [[664, 1512], [724, 1512], [742, 1586]],
  };
  const CB = {
    x0: 763, x1: 937, z0: 1483, z1: 1593, e: 1.6,
    deck: { x0: 775, x1: 925, z0: 1503, z1: 1556, y: KERB + 0.9 },
    pool: { x0: 812, x1: 884, z0: 1514, z1: 1540, water: KERB + 0.72 },
    club: { x0: 820, x1: 880, z0: 1562, z1: 1587, h: 4.2 },
    bar: { x0: 896, x1: 920, z0: 1510, z1: 1530 },
    dj: { x0: 780, x1: 794, z0: 1520, z1: 1536 },
    gate: [842, 858],
    park: { x0: 886, x1: 933, z0: 1562, z1: 1590 },
  };
  const PB = {
    x0: 947, x1: 1037, z0: 1483, z1: 1781, e: 1.6,
    prom: [948.6, 957], low: 957.4, // the promenade, the low wall to the sand
    sea: 1040, wet: 1052, shore: 1062, yShore: -1.3, gap: [1500, 1768], // the sand slopes from the shore line into the bay
    huts: { x0: 958.2, x1: 961, z: [[1556, 1640], [1660, 1744]] },
    tower: { x: 1014, z: 1640, half: 2.2, y: KERB + 3.3 },
    rocks: { x0: 985, x1: 1035, z0: 1486, z1: 1528 },
    jetty: { z: 1548, w: 3, x1: 1078 },
    kiosk: { x0: 948.6, x1: 953, z0: 1765, z1: 1775 },
  };
  const TOLL = { x0: 615, x1: 641, z0: 1772, z1: 1795.1, road: [1777, 1791] }; // (clear of the shore lamps at x 612 and 652)
  const SAND = 0xe6cf98;

  // The beach runs on into the bay: the islet's shore railing opens there (island.js reads this at build time).
  if (VH.Data && VH.Data.island) {
    VH.Data.island.shoreGaps = (VH.Data.island.shoreGaps || []).concat([{ axis: 'z', at: PB.sea, a0: PB.gap[0], a1: PB.gap[1] }]);
  }

  // ------------------------------------------------------------- pieces
  /** A dome tent: a half dome in the tent's colour, a darker door, guy pegs; solid. */
  function domeTent(world, x, z, yaw, hex, r) {
    const ctx = world.ctxAt(x, z), d = ctx.detail;
    r = r || 1.4;
    C().blob(d, x, KERB, z, r, r * 0.85, r * 0.8, hex);
    const fr = C().frame(x, z, yaw);
    const [dx, dz] = fr(r * 0.72, 0);
    d.orientedBox(dx, dz, 0.45, 0.1, yaw, KERB, KERB + r * 0.62, VH.col(VH.colMul(VH.col(hex), 0.45)));
    // The dome is an ellipsoid on the world's axes (r along x, 0.8 r along z): a wide low box and a narrower high one.
    world.physics.addBox(x - r * 0.95, 0, z - r * 0.76, x + r * 0.95, KERB + r * 0.45, z + r * 0.76, 'tent', F().SOLID | F().SHOTS);
    world.physics.addBox(x - r * 0.72, 0, z - r * 0.58, x + r * 0.72, KERB + r * 0.86, z + r * 0.58, 'tent', F().SOLID | F().SHOTS);
  }

  /** A ridge tent: a long pitched roof down to the ground (gables filled), a flysheet colour; solid. */
  function ridgeTent(world, x, z, yaw, hex, len) {
    const ctx = world.ctxAt(x, z);
    len = len || 3.2;
    const alongX = Math.abs(Math.sin(yaw)) > 0.5;
    const hl = len / 2, hw = 1.2;
    if (alongX) W().gable(ctx.detail, x - hl, z - hw, x + hl, z + hw, KERB, 1.5, 'x', hex, VH.colMul(VH.col(hex), 0.7));
    else W().gable(ctx.detail, x - hw, z - hl, x + hw, z + hl, KERB, 1.5, 'z', hex, VH.colMul(VH.col(hex), 0.7));
    for (const [k, top] of [[1.05, KERB + 0.75], [0.55, KERB + 1.75]]) world.physics.addBox(alongX ? x - hl - 0.3 : x - hw * k, 0, alongX ? z - hw * k : z - hl - 0.3, alongX ? x + hl + 0.3 : x + hw * k, top, alongX ? z + hw * k : z + hl + 0.3, 'tent', F().SOLID | F().SHOTS);
  }

  /** A touring caravan: a rounded-look box on one axle, a window band, a door, the A-frame and hitch; an awning on some. */
  function caravan(world, x, z, yaw, stripe, awning) {
    const ctx = world.ctxAt(x, z), fr = C().frame(x, z, yaw);
    const ob = (f, r, hf, hr, y0, y1, hex) => {
      const [px, pz] = fr(f, r);
      ctx.prop.orientedBox(px, pz, hr, hf, yaw, KERB + y0, KERB + y1, Array.isArray(hex) ? hex : VH.col(hex));
    };
    ob(0, 0, 3.1, 1.12, 0.45, 2.6, 0xf2f0e8);
    ob(0, 0, 2.95, 1.0, 2.6, 2.7, 0xe8e6de);
    ob(0, 0, 3.12, 1.13, 1.0, 1.2, stripe);
    for (const s of [-1, 1]) ob(0.3, s * 1.13, 2.2, 0.01, 1.5, 2.15, 0x1d2832);
    ob(3.11, 0, 0.01, 0.8, 1.5, 2.2, 0x1d2832);
    ob(-0.8, 1.135, 0.38, 0.01, 0.5, 2.3, VH.colMul(VH.col(stripe), 0.7)); // the door
    for (const s of [-1, 1]) {
      const [wx, wz] = fr(-0.3, s * 1.0);
      C().wheel(ctx.prop, wx, KERB + 0.33, wz, 0.33, 0.2, yaw, 0x17181a);
    }
    const [hx, hz] = fr(3.4, 0), [hx2, hz2] = fr(4.3, 0);
    W().beam(ctx.prop, hx, KERB + 0.55, hz, hx2, KERB + 0.45, hz2, 0.09, VH.col(0x3a3f45));
    ob(4.3, 0, 0.08, 0.08, 0, 0.45, 0x3a3f45); // the jockey wheel's leg
    world.physics.addOrientedBox(x, z, 1.15, 3.15, yaw, 0, KERB + 2.7, 'metal', F().ALL);
    const [hcx, hcz] = fr(3.8, 0);
    world.physics.addOrientedBox(hcx, hcz, 0.2, 0.65, yaw, 0, KERB + 0.65, 'metal', F().SOLID | F().SHOTS); // the hitch
    if (awning) {
      const [ax, az] = fr(0, 2.6);
      ctx.prop.orientedBox(ax, az, 1.5, 3.0, yaw, KERB + 2.3, KERB + 2.4, VH.col(stripe), { bottom: true });
      for (const sf of [-1, 1]) {
        const [px, pz] = fr(sf * 2.8, 3.95);
        S().obox(world, ctx.prop, px, pz, 0.04, 0.04, yaw, KERB, KERB + 2.3, 0xc8ccd0, 'pole', F().SOLID | F().SHOTS);
      }
    }
  }

  /** A campfire circle: a ring of stones, the logs and the embers (they glow), four log seats round it. */
  function campfire(world, x, z) {
    const ctx = world.ctxAt(x, z), d = ctx.detail;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2;
      C().blob(d, x + Math.cos(a) * 1.0, KERB + 0.1, z + Math.sin(a) * 1.0, 0.22, 0.18, 0.2, 0x8e8a84);
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * PI;
      W().beam(d, x - Math.cos(a) * 0.6, KERB + 0.12, z - Math.sin(a) * 0.6, x + Math.cos(a) * 0.6, KERB + 0.12, z + Math.sin(a) * 0.6, 0.14, VH.col(0x4a3220));
    }
    ctx.screen.cylinder(x, KERB + 0.02, z, 0.55, 0.3, 0.12, 8, VH.col(0xff7a2a, 1.6), true);
    world.physics.addBox(x - 1.2, 0, z - 1.2, x + 1.2, KERB + 0.3, z + 1.2, 'stone', F().SOLID);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2 + PI / 4, cx = x + Math.cos(a) * 3.2, cz = z + Math.sin(a) * 3.2;
      const tx = -Math.sin(a) * 0.9, tz = Math.cos(a) * 0.9;
      W().beam(d, cx - tx, KERB + 0.22, cz - tz, cx + tx, KERB + 0.22, cz + tz, 0.42, VH.col(0x7a5a38));
      world.physics.addOrientedBox(cx, cz, 0.95, 0.24, -a + PI / 2, 0, KERB + 0.44, 'bench', F().SOLID | F().SHOTS);
    }
    (world.floodlights || (world.floodlights = [])).push({ x, z, r: 5, y: KERB + 0.03, strength: 0.7, tint: [1.5, 0.9, 0.5] });
  }

  /** A sun lounger facing yaw (a reclined back), solid to the knee. */
  function lounger(world, x, z, yaw, y, hex) {
    const ctx = world.ctxAt(x, z), fr = C().frame(x, z, yaw);
    ctx.detail.orientedBox(x, z, 0.33, 0.95, yaw, y + 0.28, y + 0.36, VH.col(hex || 0xf2f2ee));
    // The back: raised at the head end (drawn and solid as one box).
    const [bx, bz] = fr(-0.86, 0);
    ctx.detail.orientedBox(bx, bz, 0.33, 0.07, yaw, y + 0.36, y + 0.86, VH.col(hex || 0xf2f2ee));
    for (const f of [-0.8, 0.8]) for (const s of [-1, 1]) {
      const [px, pz] = fr(f, s * 0.28);
      ctx.detail.box(px - 0.03, y, pz - 0.03, px + 0.03, y + 0.28, pz + 0.03, VH.col(0xc8ccd0));
    }
    world.physics.addOrientedBox(x, z, 0.35, 1.0, yaw, y - 0.2, y + 0.3, 'furniture', F().SOLID | F().SHOTS); // (a touch under the cushion: knee high)
    world.physics.addOrientedBox(bx, bz, 0.35, 0.09, yaw, y + 0.3, y + 0.86, 'furniture', F().SOLID | F().SHOTS);
  }

  /** A parasol at height y (a pole and a canopy), the pole solid. */
  function parasol(world, x, z, y, hex) {
    const ctx = world.ctxAt(x, z);
    ctx.detail.cylinder(x, y, z, 0.04, 0.04, 2.9, 6, VH.col(0xd8d8d0), true);
    ctx.detail.cylinder(x, y + 2.4, z, 1.6, 0.05, 0.55, 8, VH.col(hex), true);
    world.physics.addBox(x - 0.08, y - 0.3, z - 0.08, x + 0.08, y + 2.9, z + 0.08, 'pole', F().SOLID | F().SHOTS);
  }

  /** A playground: swings, a slide with its ladder, a climbing frame, a see-saw; safety surface; a low fence with a gate. */
  function playground(world, P) {
    const WN = W(), ctx = world.ctxAt((P.x0 + P.x1) / 2, (P.z0 + P.z1) / 2), d = ctx.detail;
    WN.pave(world, P.x0, P.z0, P.x1, P.z1, 0x3a8a5a, 'decal', KERB + 0.02, 2);
    WN.fence(world, P.x0, P.z0, P.x1, P.z0, [], 'picket', 1.0);
    WN.fence(world, P.x0, P.z0, P.x0, P.z1, [], 'picket', 1.0);
    WN.fence(world, P.x1, P.z0, P.x1, P.z1, [], 'picket', 1.0);
    WN.fence(world, P.x0, P.z1, P.x1, P.z1, [[P.x1 - 8, P.x1 - 5]], 'picket', 1.0);
    // Swings: an A-frame each end, the top bar, two seats on chains.
    const sx = P.x0 + 6, sz0 = P.z0 + 4, sz1 = P.z0 + 12;
    for (const z of [sz0, sz1]) for (const s of [-1, 1]) {
      WN.beam(ctx.prop, sx + s * 1.1, KERB, z, sx, KERB + 2.4, z, 0.08, VH.col(0xc8202a));
      world.physics.addBox(sx + s * 1.1 - 0.1, 0, z - 0.1, sx + s * 1.1 + 0.1, KERB + 1.2, z + 0.1, 'pole', F().SOLID | F().SHOTS);
    }
    WN.beam(ctx.prop, sx, KERB + 2.4, sz0, sx, KERB + 2.4, sz1, 0.1, VH.col(0xc8202a));
    for (const z of [sz0 + 2.5, sz1 - 2.5]) {
      for (const dz of [-0.25, 0.25]) d.box(sx - 0.01, KERB + 0.55, z + dz - 0.01, sx + 0.01, KERB + 2.4, z + dz + 0.01, VH.col(0x8e959c));
      d.box(sx - 0.2, KERB + 0.5, z - 0.3, sx + 0.2, KERB + 0.56, z + 0.3, VH.col(0x1b1d22));
      world.physics.addBox(sx - 0.22, KERB + 0.4, z - 0.32, sx + 0.22, KERB + 1.4, z + 0.32, 'pole', F().SOLID | F().SHOTS);
    }
    // The slide: a ladder up the back to a platform, the chute down to the north.
    const lx = P.x0 + 18, lz = P.z0 + 20, top = KERB + 1.8;
    WN.deck(world, ctx.prop, lx - 0.8, lz - 0.8, lx + 0.8, lz + 0.8, top, 0x2a55a8, 'plank');
    for (const [px, pz] of [[lx - 0.75, lz - 0.75], [lx + 0.75, lz - 0.75], [lx - 0.75, lz + 0.75], [lx + 0.75, lz + 0.75]]) S().obox(world, ctx.prop, px, pz, 0.06, 0.06, 0, KERB, top + 0.9, 0x2a55a8, 'pole', F().SOLID | F().SHOTS);
    WN.stairs(world, ctx.prop, lx, lz + 3.3, 'n', 2.5, 0.9, KERB, top, 0xe8b21c);
    const len = 4.2;
    WN.tiltBox(ctx.prop, lx, (top + KERB + 0.3) / 2, lz - 0.8 - len / 2 + 0.2, 0.8, 0.06, Math.hypot(len, top - KERB - 0.3), 0, -Math.atan2(top - KERB - 0.3, len), VH.col(0xe8b21c));
    world.physics.addRamp(lx, lz - 0.8 - len / 2, 0.42, len / 2, 0, 0, KERB + 0.3, top, 'plank', F().SOLID);
    for (const s of [-1, 1]) {
      WN.tiltBox(ctx.prop, lx + s * 0.42, (top + KERB + 0.3) / 2 + 0.15, lz - 0.8 - len / 2 + 0.2, 0.05, 0.25, Math.hypot(len, top - KERB - 0.3), 0, -Math.atan2(top - KERB - 0.3, len), VH.col(0xe8b21c));
      world.physics.addRamp(lx + s * 0.42, lz - 0.8 - len / 2, 0.05, len / 2, 0, 0, KERB + 0.6, top + 0.35, 'plank', F().SOLID); // the chute's sides
    }
    // The climbing frame: a cube of bars you can climb onto (solid to its top bar).
    const cx = P.x1 - 9, cz = P.z0 + 9, ch = 1.9;
    for (const dx of [-1.5, 0, 1.5]) for (const dz of [-1.5, 0, 1.5]) d.box(cx + dx - 0.04, KERB, cz + dz - 0.04, cx + dx + 0.04, KERB + ch, cz + dz + 0.04, VH.col(0x2a8a3a));
    for (const y of [0.6, 1.25, ch]) {
      for (const dz of [-1.5, 0, 1.5]) d.box(cx - 1.5, KERB + y - 0.03, cz + dz - 0.03, cx + 1.5, KERB + y + 0.03, cz + dz + 0.03, VH.col(0x2a8a3a));
      for (const dx of [-1.5, 0, 1.5]) d.box(cx + dx - 0.03, KERB + y - 0.03, cz - 1.5, cx + dx + 0.03, KERB + y + 0.03, cz + 1.5, VH.col(0x2a8a3a));
    }
    world.physics.addBox(cx - 1.55, 0, cz - 1.55, cx + 1.55, KERB + ch, cz + 1.55, 'metal', F().SOLID | F().SHOTS);
    // The see-saw.
    const qx = P.x1 - 9, qz = P.z1 - 7;
    WN.tiltBox(ctx.prop, qx, KERB + 0.45, qz, 3.6, 0.08, 0.3, PI / 2, 0.18, VH.col(0xe86a2a));
    ctx.prop.box(qx - 0.2, KERB, qz - 0.2, qx + 0.2, KERB + 0.45, qz + 0.2, VH.col(0x3a3f45));
    world.physics.addBox(qx - 0.2, 0, qz - 1.85, qx + 0.2, KERB + 0.8, qz + 1.85, 'plank', F().SOLID | F().SHOTS); // (the plank runs along z)
    G().board(world, { x: P.x1 - 6.5, y: KERB + 1.5, z: P.z1 + 0.06, yaw: 0, w: 2.2, h: 0.6, lines: ['PLAYGROUND', 'Under 12s · Please close the gate'], style: 'info', frame: 0x2b2f35 });
  }

  // ---------------------------------------------------------- the campsite
  function buildCampsite(world) {
    const WN = W(), P = CV, e = P.e;
    WN.pave(world, P.x0 + e, P.z0 + e, P.x1 - e, P.z1 - e, 0xb8d890, 'grassTop', KERB + 0.005, 6);
    // The gravel tracks: the drive from the gate north, the cross tracks.
    const GRAVEL = 0xc8b898;
    WN.pave(world, P.drive[0], P.z0 + 6, P.drive[1], P.z1 - e, GRAVEL, 'decal', KERB + 0.015, 3);
    WN.pave(world, P.gate[0], P.z1 - 12, P.gate[1], P.z1 - e, GRAVEL, 'decal', KERB + 0.016, 3);
    for (const z of P.tracks) WN.pave(world, P.x0 + 5, z - 2.5, P.x1 - 5, z + 2.5, GRAVEL, 'decal', KERB + 0.015, 3);
    // The fields: hedges round each (gaps onto the tracks), pitches inside.
    const fields = [];
    const bands = [[P.z0 + 5, P.tracks[0] - 2.5], [P.tracks[0] + 2.5, P.tracks[1] - 2.5], [P.tracks[1] + 2.5, P.tracks[2] - 2.5], [P.tracks[2] + 2.5, P.shop.z0 - 4]];
    bands.forEach(([z0, z1], bi) => {
      for (const [x0, x1] of [[P.x0 + 4, P.drive[0] - 1], [P.drive[1] + 1, P.x1 - 4]]) fields.push({ x0, x1, z0, z1: bi === 3 && x0 < P.drive[0] ? P.z1 - 6 : z1, bi, west: x0 < P.drive[0] });
    });
    const TENTS = [0x2a8a3a, 0xe8862a, 0x2a6ab8, 0xc8202a, 0xe8b21c, 0x6a3a9a, 0x3a8a8a];
    let n = 0, pitch = 0;
    for (const f of fields) {
      // Leave room for the playground, the campfires, the showers.
      if (f.bi === 0) continue; // the north field: the playground, the campfires and the meadow (below)
      C().hedge(world, f.x0, f.z0 + 0.5, f.x1, f.z0 + 0.5, [[(f.x0 + f.x1) / 2 - 3, (f.x0 + f.x1) / 2 + 3]], 1.1, 0.8); // the north field: the playground, the campfires and the meadow (below)
      // Pitches in rows across the field (13 m apart), 10 m along each row, a grass lane between.
      const rowsZ = [];
      for (let z = f.z0 + 8; z < f.z1 - 5; z += 13) rowsZ.push(z);
      for (const pz of rowsZ) for (let px = f.x0 + 7; px < f.x1 - 5; px += 10) {
        if (f.bi === 2 && !f.west && px > P.showers.x0 - 8 && pz > P.showers.z0 - 8 && pz < P.showers.z1 + 8) continue;
        if (P.fires.some(([fx, fz]) => Math.abs(fx - px) < 10 && Math.abs(fz - pz) < 8)) continue;
        n++;
        pitch++;
        const k = (n * 7) % 10;
        const face = rowsZ.indexOf(pz) % 2 ? PI : 0;
        if (f.bi === 3 || k < 2) caravan(world, px, pz, face === 0 ? PI / 2 : -PI / 2, TENTS[n % TENTS.length], n % 3 === 0);
        else if (k < 4) T().van(world, px, pz, PI / 2, { hex: [0xf2f2ee, 0x5ab8a8, 0xe8b21c][n % 3], stripe: TENTS[(n + 2) % TENTS.length] });
        else if (k < 7) domeTent(world, px, pz, face, TENTS[n % TENTS.length], 1.3 + (n % 3) * 0.2);
        else if (k < 9) ridgeTent(world, px, pz, PI / 2, TENTS[(n + 3) % TENTS.length], 3.4);
        // (k 9: an empty pitch, just the post)
        // The pitch post with its number, a camping chair or two by the tents.
        const postZ = pz + (face === 0 ? -4 : 4);
        S().obox(world, world.ctxAt(px - 4, postZ).detail, px - 4, postZ, 0.08, 0.08, 0, KERB, KERB + 1.0, 0x7a5a38, 'pole', F().SOLID | F().SHOTS);
        G().board(world, { x: px - 4, y: KERB + 0.85, z: postZ + (face === 0 ? -0.09 : 0.09), yaw: face === 0 ? PI : 0, w: 0.34, h: 0.26, lines: [String(pitch)], style: 'brand', colors: { bg: ['#2a7a4a', '#1f5a36'], fg: '#ffffff' }, frame: false, solid: false, ppm: 120 });
        if (k >= 4 && k < 9) for (const s of [-1, 1]) {
          const cx = px + 3 + s * 0.6, cz = pz + (face === 0 ? -2.2 : 2.2);
          const c = world.ctxAt(cx, cz);
          c.detail.box(cx - 0.25, KERB + 0.4, cz - 0.25, cx + 0.25, KERB + 0.45, cz + 0.25, VH.col(TENTS[(n + 4) % TENTS.length]));
          c.detail.box(cx - 0.25, KERB + 0.45, cz + (face === 0 ? -0.25 : 0.2), cx + 0.25, KERB + 0.95, cz + (face === 0 ? -0.2 : 0.25), VH.col(TENTS[(n + 4) % TENTS.length]));
          world.physics.addBox(cx - 0.27, 0, cz - 0.27, cx + 0.27, KERB + 0.95, cz + 0.27, 'furniture', F().SOLID | F().SHOTS);
        }
      }
      // Trees along the field's outer edge.
      for (let z = f.z0 + 6; z < f.z1 - 4; z += 16) world.addProp('treeB', f.west ? f.x0 + 1.5 : f.x1 - 1.5, KERB, z, z, 0.95);
    }
    // The north field: the playground (north-west), the campfire circles, the meadow with picnic tables.
    playground(world, P.play);
    for (const [x, z] of P.fires) campfire(world, x, z);
    for (const [x, z] of [[680, 1500], [708, 1528], [740, 1500], [655, 1530]]) C().picnicTable(world, x, z, 0, 0x9a7448);
    G().postBoard(world, { x: P.drive[1] + 2.5, y: KERB + 1.6, z: P.tracks[0] - 4, yaw: -PI / 2, w: 1.8, h: 1.1, lines: ['CAMPFIRES', 'Ring of stones only', 'Out by 11pm please'], style: 'info', twoSided: true });
    buildCampShop(world);
    buildShowers(world);
    // The gate: the arch over the way in, the barrier, the welcome board.
    const gx0 = P.gate[0], gx1 = P.gate[1], gz = P.z1 - 3;
    const gc = world.ctxAt((gx0 + gx1) / 2, gz);
    for (const x of [gx0 - 0.4, gx1 + 0.4]) S().obox(world, gc.wood, x, gz, 0.2, 0.2, 0, KERB, KERB + 4.6, 0x7a5a38, 'pole', F().SOLID | F().SHOTS);
    gc.wood.box(gx0 - 0.8, KERB + 4.3, gz - 0.25, gx1 + 0.8, KERB + 4.7, gz + 0.25, VH.col(0x7a5a38));
    G().board(world, { x: (gx0 + gx1) / 2, y: KERB + 3.75, z: gz + 0.28, yaw: 0, w: 9, h: 0.9, lines: ['COVE CAMPSITE'], style: 'brand', colors: { bg: ['#2a7a4a', '#1f5a36'], fg: '#f2ece0' }, frame: false, solid: false, twoSided: true, ppm: 90 });
    T().liftBarrier(world, gx1 - 0.2, gz - 2, PI, gx1 - gx0 + 0.2);
    S().air(world, gc.prop, gx0 - 1.05, 0, gz - 2.2, gx0 - 0.35, KERB + 1.25, gz - 1.8, 0x3a3f45, 'pole', F().SOLID | F().SHOTS); // the arm's rest (its tip sits in it)
    G().postBoard(world, { x: gx0 - 4, y: KERB + 1.7, z: P.z1 - 4, yaw: 0, w: 2.6, h: 1.4, lines: ['WELCOME CAMPERS', 'Check in at the shop', 'Quiet after 10pm · 5 mph'], style: 'info', twoSided: true });
    // Hedges round the site (the shore side and the road side), gaps at the gate.
    C().hedge(world, P.x0 + 2, P.z0 + 2, P.x1 - 2, P.z0 + 2, [], 1.3, 1.0);
    C().hedge(world, P.x0 + 2, P.z0 + 2, P.x0 + 2, P.z1 - 2, [], 1.3, 1.0);
    C().hedge(world, P.x0 + 2, P.z1 - 2, P.x1 - 2, P.z1 - 2, [[gx0 - 1, gx1 + 1], [TOLL.x0 - 2, TOLL.x1 + 2]], 1.3, 1.0);
    C().hedge(world, P.x1 - 2, P.z0 + 2, P.x1 - 2, P.z1 - 2, [[P.tracks[2] - 3, P.tracks[2] + 3]], 1.3, 1.0);
    // Lamps along the drive.
    for (let z = P.z0 + 30; z < P.z1 - 10; z += 50) {
      W().lamp(world, P.drive[1] + 0.6, z, 0xffe8b0, 2.0, 2.6);
      world.physics.addBox(P.drive[1] + 0.45, 0, z - 0.15, P.drive[1] + 0.75, KERB + 2.7, z + 0.15, 'pole', F().SOLID | F().SHOTS);
    }
  }

  /** The camp shop and reception: a counter, shelves of supplies, the gas bottles outside. */
  function buildCampShop(world) {
    const R = CV.shop, SG = G();
    const ctx = SG.room(world, R, {
      h: R.h, t: 0.25, wall: 0x8a6a48, lining: 0xf2ece0, roof: 0x2a7a4a, floor: 0xb89a6a, lights: 3,
      doors: [{ side: 'w', at: R.z0 + 10, w: 2.2, h: 2.4 }],
      glass: [{ side: 'w', a0: R.z0 + 2, a1: R.z0 + 7, top: 2.5 }, { side: 'w', a0: R.z0 + 13, a1: R.z1 - 2, top: 2.5 }],
    });
    const li = ctx.interior;
    W().solid(world, li, R.x0 + 6, KERB, R.z0 + 3, R.x0 + 7, KERB + 1.05, R.z1 - 6, 0x7a5a38, null, 'furniture', F().SOLID | F().SHOTS);
    for (let x = R.x0 + 10; x < R.x1 - 2; x += 3) {
      W().solid(world, li, x, KERB, R.z0 + 4, x + 0.6, KERB + 1.8, R.z1 - 4, 0x8e959c, null, 'shelf', F().SOLID | F().SHOTS);
      for (let z = R.z0 + 4.4; z < R.z1 - 4.2; z += 0.5) for (const y of [0.5, 1.0, 1.5]) li.box(x - 0.05, KERB + y, z, x + 0.65, KERB + y + 0.28, z + 0.35, VH.col([0xc8202a, 0x2a6ab8, 0xe8b21c, 0x2a8a3a, 0xf2f2ee][Math.round(z * 3 + y * 7 + x) % 5]));
    }
    SG.board(world, { x: R.x0 - 0.02, y: KERB + 2.9, z: (R.z0 + R.z1) / 2, yaw: -PI / 2, w: 8, h: 0.6, lines: ['CAMP SHOP · RECEPTION'], style: 'brand', colors: { bg: ['#2a7a4a', '#1f5a36'], fg: '#ffffff' }, frame: false, solid: false });
    world.interactables.push({ id: 'cove_marsh', kind: 'coveBuy', x: R.x0 + 4.6, y: KERB + 1, z: R.z0 + 6, radius: 1.6, label: 'Buy a bag of marshmallows ($2)', price: 2, heal: 6, what: 'marsh', name: 'a bag of marshmallows' });
    world.interactables.push({ id: 'cove_torch', kind: 'coveBuy', x: R.x0 + 4.6, y: KERB + 1, z: R.z1 - 8, radius: 1.6, label: 'Buy a head torch ($5)', price: 5, heal: 0, what: 'torch', name: 'a head torch' });
    // The gas bottles' cage outside, the recycling bins.
    const gx = R.x1 + 1.2, gz = R.z0 + 4;
    W().solid(world, world.ctxAt(gx, gz).prop, gx - 0.8, KERB, gz - 1.2, gx + 0.8, KERB + 1.6, gz + 1.2, 0x8e959c, null, 'metal', F().ALL);
    for (const [z, c] of [[R.z1 - 4, 0x2a8a3a], [R.z1 - 2.6, 0x2a55a8]]) S().obox(world, world.ctxAt(gx, z).prop, gx, z, 0.5, 0.6, 0, KERB, KERB + 1.2, c, 'metal', F().ALL);
  }

  /** The shower block: two halves (doors on the track side), cubicles and basins inside. */
  function buildShowers(world) {
    const R = CV.showers, SG = G(), mz = (R.z0 + R.z1) / 2;
    const ctx = SG.room(world, R, {
      h: R.h, t: 0.25, wall: 0xe8e4da, lining: 0xd8e8f0, roof: 0x5a6066, floor: 0xa8c8d8, lights: 4,
      doors: [{ side: 'n', at: R.x0 + 5, w: 1.6, h: 2.3 }, { side: 's', at: R.x0 + 5, w: 1.6, h: 2.3 }],
    });
    const li = ctx.interior;
    // The wall between the halves, the cubicles along the east, the basins along the west of each half.
    W().solid(world, li, R.x0 + 0.25, KERB, mz - 0.1, R.x1 - 0.25, KERB + R.h, mz + 0.1, 0xd8e8f0, null, 'building', F().ALL);
    for (const [z0, z1] of [[R.z0 + 0.25, mz - 0.1], [mz + 0.1, R.z1 - 0.25]]) {
      for (let x = R.x1 - 10; x < R.x1 - 0.5; x += 2.0) {
        W().solid(world, li, x, KERB, z0, x + 0.08, KERB + 2.1, z1 - 2.6, 0x5ab8d8, null, 'building', F().SOLID | F().SHOTS);
        li.box(x + 0.1, KERB + 1.9, z0 + 0.2, x + 0.3, KERB + 2.0, z0 + 0.4, VH.col(0xc8ccd0));
      }
      const zb = z0 < mz ? z0 + 0.5 : z1 - 0.5;
      for (let x = R.x0 + 8; x < R.x1 - 12; x += 1.5) {
        W().solid(world, li, x - 0.3, KERB, zb - 0.3, x + 0.3, KERB + 0.9, zb + 0.3, 0xf2f2ee, null, 'furniture', F().SOLID | F().SHOTS);
        li.box(x - 0.25, KERB + 1.3, zb - (z0 < mz ? 0.26 : -0.24), x + 0.25, KERB + 1.9, zb - (z0 < mz ? 0.24 : -0.26), VH.col(0xd8e8f0, 1.1));
      }
    }
    SG.board(world, { x: R.x0 + 5, y: KERB + 2.75, z: R.z0 - 0.02, yaw: PI, w: 3.4, h: 0.45, lines: ['SHOWERS · TOILETS'], style: 'brand', colors: { bg: ['#2a6ab8', '#1d4a80'], fg: '#ffffff' }, frame: false, solid: false });
    SG.board(world, { x: R.x0 + 5, y: KERB + 2.75, z: R.z1 + 0.02, yaw: 0, w: 3.4, h: 0.45, lines: ['SHOWERS · TOILETS'], style: 'brand', colors: { bg: ['#2a6ab8', '#1d4a80'], fg: '#ffffff' }, frame: false, solid: false });
    // The washing-up sinks outside under a little roof.
    const wx = R.x0 - 2.2;
    S().obox(world, world.ctxAt(wx, mz).prop, wx, mz, 0.5, 2.5, 0, KERB, KERB + 0.95, 0xc8ccd0, 'metal', F().ALL);
    world.ctxAt(wx, mz).prop.box(wx - 0.9, KERB + 2.4, mz - 3, wx + 0.9, KERB + 2.5, mz + 3, VH.col(0x5a6066), { bottom: true });
    for (const dz of [-2.8, 2.8]) S().obox(world, world.ctxAt(wx, mz).prop, wx + 0.7, mz + dz, 0.05, 0.05, 0, KERB, KERB + 2.4, 0x8e959c, 'pole', F().SOLID | F().SHOTS);
    world.physics.addBox(wx - 0.9, KERB + 2.4, mz - 3, wx + 0.9, KERB + 2.5, mz + 3, 'building', F().ALL);
  }

  // -------------------------------------------------------- the beach club
  function buildBeachClub(world) {
    const WN = W(), P = CB, e = P.e, SG = G(), Dk = P.deck, Pl = P.pool;
    // Sand from the shore to the deck and round it; paving along Shell Street.
    WN.pave(world, P.x0 + e, P.z0 + e, P.x1 - e, P.club.z0 - 3, SAND, 'decal', KERB + 0.01, 4);
    WN.pave(world, P.x0 + e, P.club.z0 - 3, P.x1 - e, P.z1 - e, 0xe8dcc8, 'plazaTop', KERB + 0.02, 3);
    // The deck: a timber platform 0.75 m up, the pool sunk into it (its floor is the ground: wade in), steps all round.
    const ctx = world.ctxAt((Dk.x0 + Dk.x1) / 2, (Dk.z0 + Dk.z1) / 2);
    const DECK = VH.col(0xb08a5a);
    const pieces = [[Dk.x0, Dk.z0, Dk.x1, Pl.z0], [Dk.x0, Pl.z1, Dk.x1, Dk.z1], [Dk.x0, Pl.z0, Pl.x0, Pl.z1], [Pl.x1, Pl.z0, Dk.x1, Pl.z1]];
    for (const [x0, z0, x1, z1] of pieces) {
      WN.tiles(world, x0, z0, x1, z1, (a, b, c, d, cc) => cc.wood.box(a, KERB, b, c, Dk.y, d, DECK, { uvScale: 2 }));
      world.physics.addBox(x0, 0, z0, x1, Dk.y, z1, 'plank', F().SOLID | F().SHOTS);
    }
    // The pool: tiled sides and floor, the water (a surface you walk into; it glows after dark), the steps at the west end.
    ctx.interior.topRect(Pl.x0, Pl.z0, Pl.x1, Pl.z1, KERB + 0.01, VH.col(0x5ab8d8));
    for (const [x0, z0, x1, z1] of [[Pl.x0, Pl.z0, Pl.x1, Pl.z0 + 0.05], [Pl.x0, Pl.z1 - 0.05, Pl.x1, Pl.z1], [Pl.x0, Pl.z0, Pl.x0 + 0.05, Pl.z1], [Pl.x1 - 0.05, Pl.z0, Pl.x1, Pl.z1]]) ctx.interior.box(x0, KERB, z0, x1, Dk.y - 0.02, z1, VH.col(0x8ad0e8));
    ctx.screen.topRect(Pl.x0, Pl.z0, Pl.x1, Pl.z1, Pl.water, VH.col(0x5fc8e0, 0.6)); // solidity: passable (the pool's water)
    ctx.prop.box(Pl.x0 - 0.3, Dk.y, Pl.z0 - 0.3, Pl.x1 + 0.3, Dk.y + 0.04, Pl.z0, VH.col(0xf2f0e8));
    ctx.prop.box(Pl.x0 - 0.3, Dk.y, Pl.z1, Pl.x1 + 0.3, Dk.y + 0.04, Pl.z1 + 0.3, VH.col(0xf2f0e8));
    for (let i = 0; i < 4; i++) {
      const y = KERB + (i + 1) * ((Dk.y - KERB) / 4); // the widest step lowest, the top one flush with the deck by the wall
      ctx.prop.box(Pl.x0, KERB, Pl.z0 + 0.05, Pl.x0 + 3.2 - i * 0.8, y, Pl.z0 + 4, VH.col(0xf2f0e8));
    }
    world.physics.addRamp(Pl.x0 + 1.6, Pl.z0 + 2.0, 2.0, 1.6, PI / 2 + PI, 0, KERB + 0.225, Dk.y + 0.05, 'plank', F().SOLID); // (up to the steps' noses)
    (world.floodlights || (world.floodlights = [])).push({ x: (Pl.x0 + Pl.x1) / 2, z: (Pl.z0 + Pl.z1) / 2, r: 18, y: Pl.water + 0.01, strength: 0.5, tint: [0.6, 1.1, 1.4] });
    // Steps up onto the deck: from the sand (north), from the clubhouse (south), at both ends.
    for (const x of [Dk.x0 + 20, (Dk.x0 + Dk.x1) / 2, Dk.x1 - 20]) {
      WN.stairs(world, ctx.wood, x, Dk.z0 - 2.4, 's', 2.4, 3.2, KERB, Dk.y, 0xb08a5a);
      WN.stairs(world, ctx.wood, x, Dk.z1 + 2.4, 'n', 2.4, 3.2, KERB, Dk.y, 0xb08a5a);
    }
    // Loungers in rows each side of the pool, parasols between them.
    const PAR = [0xf2f2ee, 0x2a8a8a, 0xe8862a, 0xd85a9a];
    let k = 0;
    for (let x = Pl.x0 + 2; x < Pl.x1 - 1; x += 3.2) {
      for (const [z, yaw] of [[Pl.z0 - 3.2, PI], [Pl.z1 + 3.2, 0]]) {
        lounger(world, x, z, yaw, Dk.y, k % 2 ? 0xf2f2ee : 0x2a8a8a);
        if (k % 2 === 0) parasol(world, x + 1.6, z + (yaw ? 1.6 : -1.6), Dk.y, PAR[(k / 2) % PAR.length | 0]);
        k++;
      }
    }
    // String lights across the deck.
    for (let x = Dk.x0 + 4; x < P.bar.x0 - 2; x += 24) {
      for (const z of [Dk.z0 + 1, Dk.z1 - 1]) S().drum(world, world.ctxAt(x, z).prop, x, Dk.y, z, 0.07, 4.4, 6, 0x3a3f45, 'pole', F().SOLID | F().SHOTS);
      WN.festoon(world, x, Dk.y + 4.3, Dk.z0 + 1, x, Dk.y + 4.3, Dk.z1 - 1, 0.9, [0xfff0b0, 0xffb060, 0x80d0ff, 0xff80c0], 1.3);
      if (x + 24 < P.bar.x0 - 2) for (const z of [Dk.z0 + 1, Dk.z1 - 1]) WN.festoon(world, x, Dk.y + 4.3, z, x + 24, Dk.y + 4.3, z, 0.7, [0xfff0b0, 0xffb060], 1.5);
    }
    buildClubBar(world);
    buildDJ(world);
    buildClubhouse(world);
    // On the sand: sunbeds and parasols in rows to the shore, the lifebuoy post.
    k = 0;
    for (let x = P.x0 + 8; x < P.x1 - 6; x += 6) for (const z of [P.z0 + 6, P.z0 + 12]) {
      lounger(world, x, z, PI, KERB, [0xf2f2ee, 0xe8b21c, 0x2a8a8a][k % 3]);
      if (k % 2) parasol(world, x + 2.6, z, KERB, PAR[k % PAR.length]);
      k++;
    }
    // Palms in planters along Shell Street, the gate.
    for (let x = P.x0 + 6; x < P.x1 - 4; x += 14) if (Math.abs(x - (P.gate[0] + P.gate[1]) / 2) > 12 && (x < P.park.x0 - 2)) world.addProp('palm', x, KERB, P.z1 - 3.5, x, 1.0);
    const gx = (P.gate[0] + P.gate[1]) / 2, gz = P.z1 - 2.4, gc = world.ctxAt(gx, gz);
    for (const x of [P.gate[0], P.gate[1]]) S().obox(world, gc.wood, x, gz, 0.25, 0.25, 0, KERB, KERB + 4.4, 0xf2f0e8, 'pole', F().SOLID | F().SHOTS);
    gc.wood.box(P.gate[0] - 0.5, KERB + 4.2, gz - 0.3, P.gate[1] + 0.5, KERB + 4.6, gz + 0.3, VH.col(0xf2f0e8));
    VH.Landmarks.sign(world, { x: gx, y: KERB + 3.5, z: gz + 0.32, yaw: 0, w: 11, h: 1.1, lines: ['COVE BEACH CLUB'], style: 'neon', oneSided: true });
    // The club's car park on Shell Street (shells).
    const set = PCv.shells;
    let seed = 50;
    for (let x = P.park.x0 + 1; x < P.park.x1 - 1; x += 2.6) for (const [z, yaw] of [[P.park.z0 + 3, 0], [P.park.z1 - 3, PI]]) {
      G().bayLines(world, x + 1.3, z, true, 2.6, 5);
      seed++;
      if (((seed * 37) % 100) / 100 > 0.55) continue;
      set.add(x + 1.3, z, yaw, { seed, spot: seed % 9 === 0 ? W().parkedSpot(x + 1.3, z, yaw, seed) : null });
    }
  }

  /** The Driftwood bar on the deck: a counter under a pergola, stools, the bottle shelves (smoothies and shakes). */
  function buildClubBar(world) {
    const B = CB.bar, y = CB.deck.y, ctx = world.ctxAt((B.x0 + B.x1) / 2, (B.z0 + B.z1) / 2), WN = W();
    // The counter: an L facing west and north.
    WN.solid(world, ctx.wood, B.x0 + 4, y, B.z0 + 4, B.x0 + 5, y + 1.1, B.z1 - 2, 0x7a5a38, null, 'furniture', F().SOLID | F().SHOTS);
    WN.solid(world, ctx.wood, B.x0 + 4, y, B.z1 - 3, B.x1 - 3, y + 1.1, B.z1 - 2, 0x7a5a38, null, 'furniture', F().SOLID | F().SHOTS);
    ctx.prop.box(B.x0 + 3.85, y + 1.1, B.z0 + 3.85, B.x0 + 5.15, y + 1.16, B.z1 - 1.85, VH.col(0xe8dcc0));
    ctx.prop.box(B.x0 + 3.85, y + 1.1, B.z1 - 3.15, B.x1 - 2.85, y + 1.16, B.z1 - 1.85, VH.col(0xe8dcc0));
    // The back bar: shelves of bottles of juice and syrup, the blender.
    WN.solid(world, ctx.wood, B.x1 - 1.2, y, B.z0 + 3, B.x1 - 0.4, y + 2.2, B.z1 - 5, 0x5a4a3a, null, 'shelf', F().SOLID | F().SHOTS);
    let k = 0;
    for (let z = B.z0 + 3.3; z < B.z1 - 5.2; z += 0.35) for (const yy of [1.0, 1.6]) ctx.screen.cylinder(B.x1 - 1.3, y + yy, z, 0.07, 0.07, 0.3, 6, VH.col([0xf2a020, 0xe83a5a, 0x8ae85a, 0x5ab8f2][k++ % 4], 0.9), true);
    // Stools along the counter.
    for (let z = B.z0 + 5; z < B.z1 - 3.5; z += 1.3) {
      ctx.detail.cylinder(B.x0 + 3.2, y, z, 0.05, 0.05, 0.75, 6, VH.col(0x3a3f45), true);
      ctx.detail.cylinder(B.x0 + 3.2, y + 0.75, z, 0.22, 0.22, 0.06, 8, VH.col(0x2a8a8a), true);
      S().disc(world, B.x0 + 3.2, z, 0.22, y - 0.2, y + 0.81, 'furniture', F().SOLID | F().SHOTS);
    }
    // The pergola over it, with a thatch of palm leaves.
    for (const [x, z] of [[B.x0 + 2, B.z0 + 2], [B.x1 - 0.2, B.z0 + 2], [B.x0 + 2, B.z1], [B.x1 - 0.2, B.z1]]) S().drum(world, ctx.wood, x, y, z, 0.15, 3.2, 8, 0x7a5a38, 'pole', F().SOLID | F().SHOTS);
    W().gable(ctx.prop, B.x0 + 1.4, B.z0 + 1.4, B.x1 + 0.4, B.z1 + 0.6, y + 3.2, 1.1, 'x', 0xc8a868, 0xc8a868);
    world.physics.addBox(B.x0 + 1.4, y + 3.2, B.z0 + 1.4, B.x1 + 0.4, y + 4.3, B.z1 + 0.6, 'building', F().CAMERA | F().SHOTS);
    G().board(world, { x: B.x0 + 1.4, y: y + 3.0, z: (B.z0 + B.z1) / 2, yaw: -PI / 2, w: 6, h: 0.6, lines: ['THE DRIFTWOOD BAR'], style: 'brand', colors: { bg: ['#2a8a8a', '#1f6a6a'], fg: '#fff6d8' }, frame: false, solid: false, twoSided: true });
    world.interactables.push({ id: 'club_cooler', kind: 'coveBuy', x: B.x0 + 2.4, y: y + 1, z: B.z0 + 8, radius: 1.6, label: 'Buy a Cove Cooler ($4)', price: 4, heal: 14, what: 'cooler', name: 'a Cove Cooler' });
    world.interactables.push({ id: 'club_shake', kind: 'coveBuy', x: B.x0 + 2.4, y: y + 1, z: B.z0 + 13, radius: 1.6, label: 'Buy a strawberry milkshake ($3)', price: 3, heal: 10, what: 'shake', name: 'a strawberry milkshake' });
  }

  /** The DJ booth: a raised booth at the deck's west end, the decks, speaker stacks, a lighting truss with coloured lamps. */
  function buildDJ(world) {
    const B = CB.dj, y = CB.deck.y, ctx = world.ctxAt((B.x0 + B.x1) / 2, (B.z0 + B.z1) / 2), WN = W(), cz = (B.z0 + B.z1) / 2;
    WN.solid(world, ctx.prop, B.x0, y, B.z0 + 3, B.x0 + 6, y + 0.5, B.z1 - 3, 0x1b1d22, null, 'plank', F().SOLID | F().SHOTS);
    WN.stairs(world, ctx.prop, B.x0 + 7.2, cz + 3.5, 'w', 1.2, 1.0, y, y + 0.5, 0x3a3f45);
    // The booth: a desk facing east with the decks and a glowing mixer.
    WN.solid(world, ctx.prop, B.x0 + 4, y + 0.5, B.z0 + 5, B.x0 + 4.8, y + 1.5, B.z1 - 5, 0x2a2d31, null, 'furniture', F().SOLID | F().SHOTS);
    for (const dz of [-1.6, 1.6]) ctx.prop.cylinder(B.x0 + 4.4, y + 1.5, cz + dz, 0.32, 0.32, 0.05, 14, VH.col(0x111214), true);
    ctx.screen.box(B.x0 + 4.1, y + 1.5, cz - 0.6, B.x0 + 4.7, y + 1.56, cz + 0.6, VH.col(0x5ab8f2, 1.4));
    G().board(world, { x: B.x0 + 4.82, y: y + 1.0, z: cz, yaw: PI / 2, w: 3.2, h: 0.6, lines: ['DJ SUNNY D'], style: 'brand', colors: { bg: ['#d85a9a', '#8a3a9a'], fg: '#ffffff' }, frame: false, solid: false });
    // Speakers either side, the truss over the booth with coloured lamps.
    for (const z of [B.z0 + 1.2, B.z1 - 1.2]) {
      WN.solid(world, ctx.prop, B.x0 + 3.5, y, z - 0.6, B.x0 + 4.7, y + 2.2, z + 0.6, 0x1b1d22, null, 'furniture', F().SOLID | F().SHOTS);
      for (const yy of [0.6, 1.6]) ctx.prop.cylinder(B.x0 + 4.71, y + yy, z, 0.32, 0.32, 0.02, 10, VH.col(0x3a3f45), true);
      S().drum(world, ctx.prop, B.x0 + 1, y, z, 0.1, 4.2, 6, 0x8e959c, 'pole', F().SOLID | F().SHOTS);
    }
    WN.beam(ctx.prop, B.x0 + 1, y + 4.2, B.z0 + 1.2, B.x0 + 1, y + 4.2, B.z1 - 1.2, 0.2, VH.col(0x8e959c));
    const LC = [0xff4080, 0x40c0ff, 0xffe040, 0x80ff60];
    for (let i = 0; i < 6; i++) ctx.screen.box(B.x0 + 1.1, y + 3.85, B.z0 + 3 + i * 2, B.x0 + 1.5, y + 4.1, B.z0 + 3.4 + i * 2, VH.col(LC[i % 4], 1.8));
    world.interactables.push({ id: 'club_dj', kind: 'coveInfo', x: B.x0 + 6.2, y: y + 1, z: cz, radius: 1.8, label: 'Request a song', what: 'dj' });
    (world.floodlights || (world.floodlights = [])).push({ x: B.x0 + 8, z: cz, r: 7, y: y + 0.02, strength: 0.6, tint: [1.4, 0.7, 1.4] });
  }

  /** The clubhouse: reception, lockers and towels, sofas; doors to Shell Street and to the deck. */
  function buildClubhouse(world) {
    const R = CB.club, SG = G(), cx = (R.x0 + R.x1) / 2;
    const ctx = SG.room(world, R, {
      h: R.h, t: 0.3, wall: 0xf2f0e8, lining: 0xf8f4ea, roof: 0x2a8a8a, floor: 0xd8c8a8, lights: 4,
      doors: [{ side: 's', at: cx, w: 3, h: 2.6 }, { side: 'n', at: cx, w: 4, h: 2.6 }],
      glass: [{ side: 'n', a0: R.x0 + 3, a1: cx - 4, top: 3.2 }, { side: 'n', a0: cx + 4, a1: R.x1 - 3, top: 3.2 }, { side: 's', a0: R.x0 + 3, a1: cx - 5, top: 2.8 }, { side: 's', a0: cx + 5, a1: R.x1 - 3, top: 2.8 }],
    });
    const li = ctx.interior, WN = W();
    // The reception counter east of the way through (south door to north door), the desk behind it.
    WN.solid(world, li, cx + 4, KERB, R.z1 - 6, cx + 13, KERB + 1.1, R.z1 - 5.2, 0x2a8a8a, null, 'furniture', F().SOLID | F().SHOTS);
    li.box(cx + 3.95, KERB + 1.1, R.z1 - 6.05, cx + 13.05, KERB + 1.15, R.z1 - 5.15, VH.col(0xf2f0e8));
    T().desk(world, cx + 8.5, R.z1 - 3.8, PI, 0xb08a5a);
    for (let x = R.x0 + 1; x < R.x0 + 14; x += 0.6) WN.solid(world, li, x, KERB, R.z0 + 0.3, x + 0.56, KERB + 1.9, R.z0 + 0.9, [0x2a8a8a, 0xe8b21c, 0xd85a9a][Math.round(x * 1.7) % 3], null, 'furniture', F().SOLID | F().SHOTS);
    for (let x = R.x1 - 14; x < R.x1 - 1; x += 1.2) for (const yy of [0.4, 1.0, 1.6]) li.box(x, KERB + yy, R.z0 + 0.35, x + 1.0, KERB + yy + 0.35, R.z0 + 0.85, VH.col([0xf2f2ee, 0x5ab8d8, 0xe8b21c][Math.round(x + yy * 3) % 3]));
    world.physics.addBox(R.x1 - 14, 0, R.z0 + 0.3, R.x1 - 1, KERB + 2.0, R.z0 + 0.9, 'shelf', F().SOLID | F().SHOTS);
    for (const x of [R.x0 + 8, R.x1 - 8]) {
      WN.solid(world, li, x - 1.5, KERB, R.z0 + 10, x + 1.5, KERB + 0.45, R.z0 + 11, 0xe8862a, null, 'furniture', F().SOLID | F().SHOTS);
      WN.solid(world, li, x - 1.5, KERB, R.z0 + 11, x + 1.5, KERB + 0.9, R.z0 + 11.4, 0xe8862a, null, 'furniture', F().SOLID | F().SHOTS);
    }
    SG.board(world, { x: cx, y: KERB + 3.5, z: R.z1 + 0.02, yaw: 0, w: 10, h: 0.7, lines: ['COVE BEACH CLUB · MEMBERS AND GUESTS'], style: 'brand', colors: { bg: ['#2a8a8a', '#1f6a6a'], fg: '#ffffff' }, frame: false, solid: false });
    world.interactables.push({ id: 'club_desk', kind: 'coveInfo', x: cx + 8.5, y: KERB + 1, z: R.z1 - 7, radius: 1.8, label: 'Ask at the desk', what: 'desk' });
    // West of the clubhouse: the cabanas (day beds under canopies, the curtains tied back), facing the deck.
    for (let i = 0; i < 4; i++) {
      const x0 = CB.x0 + 5 + i * 12.5, x1 = x0 + 9, z0 = R.z0, z1 = R.z0 + 10, cc = world.ctxAt((x0 + x1) / 2, (z0 + z1) / 2);
      for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) S().obox(world, cc.wood, px, pz, 0.12, 0.12, 0, KERB, KERB + 2.8, 0xf2f0e8, 'pole', F().SOLID | F().SHOTS);
      cc.prop.box(x0 - 0.3, KERB + 2.8, z0 - 0.3, x1 + 0.3, KERB + 3.0, z1 + 0.3, VH.col([0x2a8a8a, 0xf2f0e8, 0xe8862a, 0xf2f0e8][i]), { bottom: true });
      world.physics.addBox(x0 - 0.3, KERB + 2.8, z0 - 0.3, x1 + 0.3, KERB + 3.0, z1 + 0.3, 'building', F().ALL);
      W().solid(world, cc.detail, x0 - 0.1, KERB + 0.2, z1 - 6, x0 + 0.1, KERB + 2.7, z1 - 0.2, 0xf8f4ea, null, 'fence', F().SOLID | F().SHOTS); // the back curtain (west)
      W().solid(world, cc.detail, x0 + 0.2, KERB + 0.2, z1 - 0.1, x1 - 0.2, KERB + 2.7, z1 + 0.1, 0xf8f4ea, null, 'fence', F().SOLID | F().SHOTS); // the curtain on the street side
      W().solid(world, cc.detail, x0 + 1, KERB, z0 + 3, x1 - 1, KERB + 0.55, z0 + 7, 0xf2f2ee, null, 'furniture', F().SOLID | F().SHOTS);
      for (let k = 0; k < 3; k++) C().blob(cc.detail, x0 + 2 + k * 2.5, KERB + 0.65, z0 + 6.4, 0.5, 0.2, 0.3, [0xe8b21c, 0x2a8a8a, 0xd85a9a][(i + k) % 3]);
    }
    // The surfboard rack along the street: boards on end against a rail (solid), the hire board.
    const sz = R.z0 + 16;
    for (let x = CB.x0 + 6; x < R.x0 - 6; x += 0.9) {
      const cc = world.ctxAt(x, sz);
      W().tiltBox(cc.detail, x, KERB + 1.2, sz, 0.55, 2.3, 0.08, 0, 0.12, VH.col([0xe8862a, 0x2a8a8a, 0xf2f2ee, 0xd85a9a, 0xe8b21c][Math.round(x) % 5]));
    }
    W().solid(world, world.ctxAt((CB.x0 + R.x0) / 2, sz).prop, CB.x0 + 5.5, KERB + 1.6, sz + 0.25, R.x0 - 5.5, KERB + 1.7, sz + 0.35, 0x7a5a38, null, 'railing', F().SOLID | F().SHOTS);
    world.physics.addBox(CB.x0 + 5.5, 0, sz - 0.4, R.x0 - 5.5, KERB + 2.4, sz + 0.35, 'furniture', F().SOLID | F().SHOTS);
    G().postBoard(world, { x: CB.x0 + 4, y: KERB + 1.6, z: sz + 2, yaw: 0, w: 1.8, h: 0.9, lines: ['SURF & PADDLE', 'Boards for hire'], style: 'info', twoSided: true });
  }

  // ------------------------------------------------------------ the beach
  function buildBeach(world) {
    const WN = W(), P = PB, e = P.e, SG = G();
    // The promenade (pastel tiles) and the low wall to the sand, open at the paths.
    WN.pave(world, P.x0 + e, P.z0 + e, P.prom[1], P.z1 - e, 0xe8c4a8, 'plazaTop', KERB + 0.02, 2.5);
    WN.pave(world, P.low, P.z0 + e, P.x1 + 0.5, P.z1 - e, SAND, 'decal', KERB + 0.01, 4);
    const paths = [[1540, 1546], [1650, 1656], [1752, 1764]];
    for (const [a, b] of SG.cut(P.z0 + 4, P.z1 - 4, paths)) {
      const c = world.ctxAt(P.prom[1] + 0.2, (a + b) / 2);
      WN.tiles(world, P.prom[1], a, P.low, b, (x0, z0, x1, z1, cc) => cc.concrete.box(x0, KERB, z0, x1, KERB + 0.45, z1, VH.col(0xf2e8d8), { uvScale: 3 }));
      world.physics.addBox(P.prom[1], 0, a, P.low, KERB + 0.45, b, 'kerb', F().SOLID | F().SHOTS);
      void c;
    }
    // Beyond the shore line: sand over the edge strip, the slope down into the water, the surf.
    WN.pave(world, P.x1, P.gap[0], P.sea + 0.5, P.gap[1], SAND, 'decal', KERB + 0.012, 4);
    world.physics.addBox(P.x1, -0.5, P.gap[0], P.sea + 0.5, KERB + 0.03, P.gap[1], 'sand', F().SOLID);
    const yTop = KERB + 0.03, zA = P.gap[0], zB = P.gap[1];
    for (let z = zA; z < zB - 1e-6; z += 48) {
      const zb = Math.min(zB, z + 48);
      const ctx = world.ctxAt(P.sea + 10, (z + zb) / 2);
      const kWet = (P.wet - P.sea - 0.5) / (P.shore - P.sea - 0.5), yWet = yTop + (P.yShore - yTop) * kWet;
      S().face(ctx.decal, [[P.sea + 0.5, yTop, z], [P.sea + 0.5, yTop, zb], [P.wet, yWet, zb], [P.wet, yWet, z]], VH.col(SAND), [P.sea + 5, -50, (z + zb) / 2]);
      S().face(ctx.decal, [[P.wet, yWet, z], [P.wet, yWet, zb], [P.shore, P.yShore, zb], [P.shore, P.yShore, z]], VH.col(0xb39a6c), [P.sea + 5, -50, (z + zb) / 2]);
      S().face(ctx.decal, [[P.shore, P.yShore, z], [P.shore, P.yShore, zb], [P.shore + 6, -4, zb], [P.shore + 6, -4, z]], VH.col(0x8f7a55), [P.sea + 5, -50, (z + zb) / 2]);
      const xFoam = P.sea + 0.5 + ((-1.1 - yTop) / (P.yShore - yTop)) * (P.shore - P.sea - 0.5);
      ctx.screen.box(xFoam - 0.6, -1.08, z, xFoam + 0.6, -1.05, zb, VH.col(0xf4f8fa, 0.95));
    }
    const len = P.shore - P.sea - 0.5;
    world.physics.addRamp(P.sea + 0.5 + len / 2, (zA + zB) / 2, (zB - zA) / 2, len / 2, -PI / 2, -4, P.yShore, yTop, 'sand', F().SOLID);
    // (3.3: and on under the water as drawn, down to 4 m: you wade out until you swim, boats run up it.)
    world.physics.addRamp(P.shore + 3, (zA + zB) / 2, (zB - zA) / 2, 3, -PI / 2, -8, -4, P.yShore, 'sand', F().SOLID);
    // The ends of the opening: a groyne of rocks each side (where the railing starts again).
    for (const z of [zA, zB]) for (let x = P.x1 - 1; x < P.shore + 4; x += 2.2) {
      const y = x < P.sea ? KERB : yTop + (P.yShore - yTop) * Math.min(1, (x - P.sea) / len);
      C().blob(world.ctxAt(x, z).detail, x, y + 0.2, z, 1.3, 0.9, 1.2, 0x8e8a84);
      world.physics.addBox(x - 1.1, y - 1, z - 1.0, x + 1.1, y + 1.0, z + 1.0, 'stone', F().SOLID | F().SHOTS);
    }
    // Promenade furniture: lamps, benches facing the sea, palms.
    for (let z = P.z0 + 10; z < P.kiosk.z0 - 6; z += 24) {
      world.addProp('streetlight', P.x0 + 2.4, KERB, z, -PI / 2, 1);
      SG.bench(world, P.prom[1] - 1.0, z + 8, PI / 2);
      if (z + 12 < P.kiosk.z0 - 3) world.addProp('palm', P.x0 + 2.4, KERB, z + 12, z, 1.0);
    }
    buildHuts(world);
    buildTower(world);
    buildRockPools(world);
    buildKayaks(world);
    buildKiosk(world);
    // Towels and windbreaks on the sand, parasols, sandcastles, deckchairs.
    const COL = [0xd8302a, 0x2a6ab8, 0xf2c61f, 0x2a8a3a, 0xd85a9a, 0xf2f2ee];
    let k = 0;
    for (let z = 1562; z < 1756; z += 9) for (const x0 of [972, 984, 996, 1008, 1020, 1031]) {
      k++;
      const x = x0 + ((z * 7) % 5) - 2;
      if ((k * 5) % 7 > 3) continue; // gaps between the families
      if (Math.abs(z - P.tower.z) < 12 && Math.abs(x - P.tower.x) < 8) continue;
      if (Math.abs(z - P.jetty.z) < 6) continue;
      if ((k * 3) % 11 === 0) {
        // A sandcastle: a mound, four towers, a moat line, a bucket and spade.
        const sc = world.ctxAt(x, z);
        C().blob(sc.detail, x, KERB, z, 1.0, 0.45, 1.0, 0xd8bc80);
        for (const [dx, dz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) sc.detail.cylinder(x + dx, KERB + 0.2, z + dz, 0.18, 0.22, 0.5, 6, VH.col(0xd8bc80), true);
        sc.detail.cylinder(x + 1.5, KERB, z + 0.4, 0.15, 0.12, 0.25, 8, VH.col(COL[k % COL.length]), true);
        world.physics.addBox(x - 0.9, 0, z - 0.9, x + 0.9, KERB + 0.7, z + 0.9, 'sand', F().SOLID);
        continue;
      }
      if ((k * 3) % 11 === 5) {
        for (const dz of [-0.6, 0.6]) {
          W().tiltBox(world.ctxAt(x, z + dz).detail, x, KERB + 0.5, z + dz, 0.55, 0.9, 0.06, PI / 2, 0.35, VH.col(COL[(k + 3) % COL.length]));
          world.physics.addBox(x - 0.4, 0, z + dz - 0.3, x + 0.4, KERB + 0.9, z + dz + 0.3, 'furniture', F().SOLID | F().SHOTS);
        }
        continue;
      }
      const tc = world.ctxAt(x, z);
      tc.detail.box(x - 0.8, KERB + 0.01, z - 0.45, x + 0.8, KERB + 0.03, z + 0.45, VH.col(COL[k % COL.length]));
      if (k % 3 === 0) parasol(world, x + 1.4, z, KERB, COL[(k + 2) % COL.length]);
      if (k % 4 === 1) {
        for (let i = 0; i < 4; i++) tc.detail.box(x - 1.6 + i * 1.1, KERB, z - 1.4, x - 1.55 + i * 1.1, KERB + 1.1, z - 1.35, VH.col(0x7a5a38));
        tc.detail.box(x - 1.6, KERB + 0.15, z - 1.42, x + 1.75, KERB + 1.05, z - 1.38, VH.col(COL[(k + 1) % COL.length]));
        world.physics.addBox(x - 1.65, 0, z - 1.45, x + 1.8, KERB + 1.1, z - 1.3, 'fence', F().SOLID | F().SHOTS);
      }
    }
    // Outdoor showers by the paths.
    for (const [a, b] of paths) {
      const z = (a + b) / 2 + 5, x = P.low + 2;
      S().drum(world, world.ctxAt(x, z).prop, x, KERB, z, 0.08, 2.4, 6, 0xc8ccd0, 'pole', F().SOLID | F().SHOTS);
      world.ctxAt(x, z).prop.cylinder(x + 0.25, KERB + 2.3, z, 0.16, 0.05, 0.1, 8, VH.col(0xc8ccd0), true);
    }
  }

  /** The beach huts: a row each side of the middle path, gabled, pastel, with numbers; every fourth one open with deckchairs inside. */
  function buildHuts(world) {
    const P = PB, H = P.huts, PAST = [0xf2a0b0, 0x8ad0e8, 0xf2e08a, 0xa8e0a0, 0xd0b0f0, 0xf2c090, 0xf2f2ee];
    let n = 0;
    for (const [z0, z1] of H.z) for (let z = z0; z + 2.6 <= z1; z += 3.4) {
      n++;
      const ctx = world.ctxAt((H.x0 + H.x1) / 2, z + 1.3), hex = PAST[n % PAST.length];
      const zb = z + 2.6, open = n % 4 === 2;
      // Back and sides, the roof, the front with its doors (shut, or folded back on the open ones).
      W().solid(world, ctx.wood, H.x0, KERB, z, H.x0 + 0.15, KERB + 2.2, zb, hex, null, 'building', F().ALL);
      for (const [a, b] of [[z, z + 0.15], [zb - 0.15, zb]]) W().solid(world, ctx.wood, H.x0, KERB, a, H.x1, KERB + 2.2, b, hex, null, 'building', F().ALL);
      W().gable(ctx.prop, H.x0 - 0.2, z - 0.15, H.x1 + 0.3, zb + 0.15, KERB + 2.2, 0.9, 'x', 0xf2f2ee, hex);
      world.physics.addBox(H.x0, KERB + 2.2, z, H.x1, KERB + 3.1, zb, 'building', F().ALL);
      if (!open) {
        W().solid(world, ctx.wood, H.x1 - 0.1, KERB, z + 0.15, H.x1, KERB + 2.2, zb - 0.15, VH.colMul(VH.col(hex), 0.85), null, 'building', F().ALL);
        ctx.prop.box(H.x1, KERB + 0.15, z + 1.27, H.x1 + 0.02, KERB + 2.0, z + 1.33, VH.col(0xf2f2ee));
      } else {
        ctx.interior.topRect(H.x0 + 0.15, z + 0.15, H.x1, zb - 0.15, KERB + 0.04, VH.col(0xc8a878));
        for (const s of [-1, 1]) ctx.wood.box(H.x1, KERB, s < 0 ? z - 1.1 : zb + 0.95, H.x1 + 0.1, KERB + 2.1, s < 0 ? z - 0.95 : zb + 1.1, VH.colMul(VH.col(hex), 0.85)); // solidity: passable (the doors folded back flat to the hut's front)
        // Deckchairs inside, a kettle on a shelf.
        for (const dz of [0.7, 1.9]) {
          W().tiltBox(ctx.detail, H.x0 + 0.9, KERB + 0.55, z + dz, 0.08, 0.9, 0.55, 0, 0, VH.col([0xd8302a, 0x2a6ab8][dz > 1 ? 1 : 0]));
          world.physics.addBox(H.x0 + 0.5, 0, z + dz - 0.3, H.x0 + 1.3, KERB + 0.95, z + dz + 0.3, 'furniture', F().SOLID | F().SHOTS);
        }
        ctx.interior.box(H.x0 + 0.15, KERB + 1.1, z + 0.3, H.x0 + 0.5, KERB + 1.15, zb - 0.3, VH.col(0xf2f2ee));
        world.physics.addBox(H.x0 + 0.15, KERB + 1.1, z + 0.3, H.x0 + 0.5, KERB + 1.15, zb - 0.3, 'shelf', F().SOLID | F().SHOTS);
      }
      G().board(world, { x: H.x1 + 0.03, y: KERB + 2.5, z: z + 1.3, yaw: PI / 2, w: 0.5, h: 0.32, lines: [String(n)], style: 'info', frame: false, solid: false, ppm: 120 });
    }
  }

  /** The lifeguard tower: a hut on stilts, stairs up the back, a deck with a rail round it, the flag, the lifebuoy. */
  function buildTower(world) {
    const Tw = PB.tower, ctx = world.ctxAt(Tw.x, Tw.z), WN = W(), h = Tw.half, y = Tw.y;
    for (const [dx, dz] of [[-h, -h], [h, -h], [-h, h], [h, h]]) S().obox(world, ctx.wood, Tw.x + dx * 0.92, Tw.z + dz * 0.92, 0.12, 0.12, 0, KERB, y, 0xf2f2ee, 'pole', F().SOLID | F().SHOTS);
    WN.deck(world, ctx.wood, Tw.x - h, Tw.z - h, Tw.x + h, Tw.z + h, y, 0xf2f2ee, 'plank');
    // The hut on the deck's west half (open to the sea), red and white.
    // (walls up on the deck: drawn and given colliders from the deck up, not from the sand)
    const wallUp = (x0, z0, x1, z1, hex) => {
      ctx.prop.box(x0, y, z0, x1, y + 2.3, z1, VH.col(hex));
      world.physics.addBox(x0, y, z0, x1, y + 2.3, z1, 'building', F().ALL);
    };
    wallUp(Tw.x - h, Tw.z - h, Tw.x - h + 0.15, Tw.z + h, 0xc8202a);
    for (const z of [Tw.z - h, Tw.z + h - 0.15]) wallUp(Tw.x - h, z, Tw.x, z + 0.15, 0xf2f2ee);
    ctx.prop.box(Tw.x - h - 0.3, y + 2.3, Tw.z - h - 0.3, Tw.x + h + 0.3, y + 2.45, Tw.z + h + 0.3, VH.col(0xc8202a), { bottom: true });
    world.physics.addBox(Tw.x - h - 0.3, y + 2.3, Tw.z - h - 0.3, Tw.x + h + 0.3, y + 2.45, Tw.z + h + 0.3, 'building', F().ALL);
    for (const [x, z] of [[Tw.x + h, Tw.z - h], [Tw.x + h, Tw.z + h]]) S().obox(world, ctx.prop, x - 0.05, z + (z < Tw.z ? 0.05 : -0.05), 0.05, 0.05, 0, y, y + 2.3, 0xf2f2ee, 'pole', F().SOLID | F().SHOTS);
    // The rail round the open sides (the stairs come up through a gap on the south edge).
    VH.Landmarks.railing(world, ctx, Tw.x + h - 0.05, Tw.z - h + 0.1, Tw.x + h - 0.05, Tw.z + h - 0.1, y, { color: 0xf2f2ee });
    VH.Landmarks.railing(world, ctx, Tw.x - h + 0.2, Tw.z - h + 0.05, Tw.x + h - 0.1, Tw.z - h + 0.05, y, { color: 0xf2f2ee });
    WN.stairs(world, ctx.wood, Tw.x + 0.6, Tw.z + h + 6.4, 'n', 6.4, 1.1, KERB, y, 0xf2f2ee);
    VH.Landmarks.railing(world, ctx, Tw.x - h + 0.2, Tw.z + h - 0.05, Tw.x - 0.1, Tw.z + h - 0.05, y, { color: 0xf2f2ee });
    VH.Landmarks.railing(world, ctx, Tw.x + 1.3, Tw.z + h - 0.05, Tw.x + h - 0.1, Tw.z + h - 0.05, y, { color: 0xf2f2ee });
    // The flag on a pole, the lifebuoy, the sign.
    S().drum(world, ctx.prop, Tw.x - h + 0.3, y + 2.45, Tw.z - h + 0.3, 0.04, 2.4, 6, 0xc8ccd0, 'pole', F().SOLID | F().SHOTS);
    ctx.prop.box(Tw.x - h + 0.33, y + 4.2, Tw.z - h + 0.28, Tw.x - h + 1.4, y + 4.8, Tw.z - h + 0.32, VH.col(0xc8202a));
    ctx.prop.box(Tw.x - h + 0.33, y + 4.5, Tw.z - h + 0.27, Tw.x - h + 1.4, y + 4.8, Tw.z - h + 0.33, VH.col(0xf2c61f));
    ctx.prop.cylinder(Tw.x + h + 0.02, y + 1.0, Tw.z, 0.35, 0.35, 0.08, 12, VH.col(0xe86a2a), true);
    G().board(world, { x: Tw.x + h + 0.06, y: y - 0.6, z: Tw.z, yaw: PI / 2, w: 2.4, h: 0.5, lines: ['LIFEGUARD · TOWER 1'], style: 'brand', colors: { bg: ['#c8202a', '#a01c20'], fg: '#ffffff' }, frame: false, solid: false });
    world.interactables.push({ id: 'cove_lifeguard', kind: 'coveInfo', x: Tw.x, y: y + 1, z: Tw.z, radius: 1.8, label: 'Talk to the lifeguard', what: 'lifeguard' });
  }

  /** The rock pools at the north end: boulders round three pools of water (shallow, you can stand in them). */
  function buildRockPools(world) {
    const R = PB.rocks, ctx = world.ctxAt((R.x0 + R.x1) / 2, (R.z0 + R.z1) / 2);
    const pools = [[1000, 1500, 4], [1018, 1512, 5], [1026, 1495, 3.2]];
    for (const [x, z, r] of pools) {
      ctx.screen.cylinder(x, KERB + 0.05, z, r, r, 0.02, 14, VH.col(0x4aa8c8, 0.5), true); // solidity: passable (the pool's water)
      const n = Math.round(r * 3);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * PI * 2, rr = r + 0.9, s = 0.7 + ((i * 7) % 5) * 0.12;
        const bx = x + Math.cos(a) * rr, bz = z + Math.sin(a) * rr;
        C().blob(ctx.detail, bx, KERB + 0.2, bz, s * 1.1, s * 0.7, s, [0x8e8a84, 0x7a7670, 0x9a958c][i % 3]);
        world.physics.addBox(bx - s * 0.8, 0, bz - s * 0.75, bx + s * 0.8, KERB + 0.2 + s * 0.6, bz + s * 0.75, 'stone', F().SOLID | F().SHOTS);
      }
      // Weed and a starfish or two.
      C().blob(ctx.detail, x + r * 0.3, KERB + 0.06, z - r * 0.2, 0.25, 0.04, 0.25, 0xe86a2a);
      C().blob(ctx.detail, x - r * 0.4, KERB + 0.06, z + r * 0.3, 0.4, 0.05, 0.3, 0x3a7a3a);
    }
    // Big boulders along the north end.
    for (let x = R.x0; x < R.x1 - 1; x += 5.5) {
      const s = 1.4 + ((x * 3) % 7) * 0.15;
      C().blob(ctx.detail, x, KERB + 0.3, R.z0 + 1.2, s, s * 0.8, s * 0.9, 0x8e8a84);
      world.physics.addBox(x - s * 0.95, 0, R.z0 + 1.2 - s * 0.85, x + s * 0.95, KERB + 0.3 + s * 0.7, R.z0 + 1.2 + s * 0.85, 'stone', F().SOLID | F().SHOTS);
    }
    G().postBoard(world, { x: R.x0 - 3, y: KERB + 1.2, z: R.z1 - 2, yaw: PI / 2, w: 1.6, h: 0.9, lines: ['ROCK POOLS', 'Look, don’t take!', 'Crabs bite (a bit)'], style: 'info', twoSided: true });
    world.interactables.push({ id: 'cove_rockpool', kind: 'coveInfo', x: 1018, y: KERB + 0.6, z: 1512 + 5.6, radius: 2.0, label: 'Look in the rock pool', what: 'rockpool' });
  }

  /** The kayaks: a rack of them on the sand, the hire hut, the jetty over the water with two tied up. */
  function buildKayaks(world) {
    const P = PB, J = P.jetty, WN = W();
    const KC = [0xe8862a, 0xe8b21c, 0x2a8a3a, 0xc8202a, 0x2a6ab8, 0xd85a9a];
    const kayak = (x, y, z, yaw, hex) => {
      const ctx = world.ctxAt(x, z);
      ctx.detail.orientedBox(x, z, 0.32, 1.7, yaw, y, y + 0.3, VH.col(hex));
      const fr = C().frame(x, z, yaw);
      for (const f of [-1, 1]) {
        const [px, pz] = fr(f * 1.95, 0);
        ctx.detail.orientedBox(px, pz, 0.18, 0.3, yaw, y + 0.05, y + 0.25, VH.col(hex));
      }
      const [cx, cz] = fr(0, 0);
      ctx.detail.orientedBox(cx, cz, 0.22, 0.4, yaw, y + 0.3, y + 0.32, VH.col(0x1b1d22));
      if (VH.Water && VH.Water.addDecorBoat) VH.Water.addDecorBoat(x, z, 0.4, 2, yaw); // (on the rack or tied up for show: F says so, marinas.js)
    };
    // The rack: two tiers of kayaks on a timber frame.
    const rx = 1018, rz = J.z - 8;
    const rc = world.ctxAt(rx, rz);
    for (const dz of [-2, 2]) for (const dx of [-1.5, 1.5]) rc.wood.box(rx + dx - 0.08, KERB, rz + dz - 0.08, rx + dx + 0.08, KERB + 1.5, rz + dz + 0.08, VH.col(0x7a5a38));
    for (const y of [0.55, 1.2]) for (const dz of [-2, 2]) rc.wood.box(rx - 1.6, KERB + y - 0.05, rz + dz - 0.06, rx + 1.6, KERB + y, rz + dz + 0.06, VH.col(0x7a5a38));
    let k = 0;
    for (const y of [0.55, 1.2]) for (const dx of [-0.8, 0, 0.8]) kayak(rx + dx, KERB + y, rz, 0, KC[k++ % KC.length]);
    world.physics.addBox(rx - 1.15, 0, rz - 2.2, rx + 1.15, KERB + 1.55, rz + 2.2, 'furniture', F().SOLID | F().SHOTS);
    for (const dz of [-2, 2]) for (const dx of [-1.5, 1.5]) world.physics.addBox(rx + dx - 0.1, 0, rz + dz - 0.1, rx + dx + 0.1, KERB + 1.5, rz + dz + 0.1, 'pole', F().SOLID | F().SHOTS);
    // The hire hut beside it.
    const hx = rx - 8, hz = rz;
    T().cabin(world, { x0: hx - 2, z0: hz - 2.5, x1: hx + 2, z1: hz + 2.5 }, 'e', { wall: 0x5ab8d8, roof: 0xf2f2ee });
    G().board(world, { x: hx + 2.03, y: KERB + 2.9, z: hz, yaw: PI / 2, w: 3, h: 0.45, lines: ['KAYAK HIRE'], style: 'brand', colors: { bg: ['#e8862a', '#c4601a'], fg: '#ffffff' }, frame: false, solid: false });
    world.interactables.push({ id: 'cove_kayak', kind: 'coveKayak', x: hx + 3.2, y: KERB + 1, z: hz, radius: 1.8, label: 'Hire a kayak', price: 6 });
    // The jetty: a timber deck on piles from the sand out over the water, rails along it, a ladder down at the end.
    const y = KERB, z0 = J.z - J.w / 2, z1 = J.z + J.w / 2;
    WN.tiles(world, P.x1 - 6, z0, J.x1, z1, (a, b, c, d, ctx) => {
      ctx.wood.box(a, y - 0.35, b, c, y + 0.05, d, VH.col(0xa8865a), { bottom: true, uvScale: 2 });
      for (let x = a + 1; x < c; x += 4) if (x > P.sea) for (const z of [b + 0.25, d - 0.25]) ctx.wood.box(x - 0.15, -3, z - 0.15, x + 0.15, y - 0.35, z + 0.15, VH.col(0x5a4a3a));
    });
    world.physics.addBox(P.x1 - 6, y - 0.5, z0, J.x1, y + 0.05, z1, 'pier', F().SOLID | F().SHOTS);
    const jc = world.ctxAt((P.sea + J.x1) / 2, J.z);
    for (const z of [z0 + 0.08, z1 - 0.08]) VH.Landmarks.railing(world, jc, P.sea + 1, z, J.x1 - 0.1, z, y + 0.05, { color: 0xe8e4dc });
    VH.Landmarks.railing(world, jc, J.x1 - 0.1, z0 + 0.1, J.x1 - 0.1, z1 - 0.1, y + 0.05, { color: 0xe8e4dc });
    for (const z of [z0, z1]) VH.Landmarks.invisibleWall(world, P.sea + 0.5, z - 0.3, J.x1 + 0.3, z + 0.3);
    VH.Landmarks.invisibleWall(world, J.x1, z0, J.x1 + 0.4, z1);
    // Two kayaks tied up on the water by the jetty's end.
    kayak(J.x1 - 6, -1.05, z1 + 1.2, PI / 2, KC[1]);
    kayak(J.x1 - 11, -1.05, z1 + 1.4, PI / 2, KC[4]);
  }

  /** The ice-lolly kiosk at the promenade's south end: a hatch, a menu, a freezer, a striped awning. */
  function buildKiosk(world) {
    const K0 = PB.kiosk, cz = (K0.z0 + K0.z1) / 2;
    T().cabin(world, { x0: K0.x0, z0: K0.z0, x1: K0.x1, z1: K0.z1 }, 'w', { wall: 0xf2a0b0, roof: 0xf2f2ee, h: 2.8 });
    const ctx = world.ctxAt(K0.x1, cz);
    ctx.prop.box(K0.x1, KERB + 1.0, cz - 2, K0.x1 + 0.6, KERB + 1.06, cz + 2, VH.col(0xf2f2ee));
    world.physics.addBox(K0.x1, 0, cz - 2, K0.x1 + 0.6, KERB + 1.06, cz + 2, 'furniture', F().SOLID | F().SHOTS);
    for (let i = 0; i < 8; i++) ctx.prop.box(K0.x1, KERB + 2.6, cz - 3 + i * 0.75, K0.x1 + 1.6, KERB + 2.7, cz - 2.25 + i * 0.75, VH.col(i % 2 ? 0xf2a0b0 : 0xf2f2ee), { bottom: true });
    world.physics.addBox(K0.x1, KERB + 2.6, cz - 3, K0.x1 + 1.6, KERB + 2.7, cz + 3, 'building', F().ALL);
    G().board(world, { x: K0.x1 + 0.02, y: KERB + 2.2, z: cz, yaw: PI / 2, w: 4.2, h: 0.6, lines: ['LOLLY HUT', 'Ice lollies · Cones · Slushies'], style: 'brand', colors: { bg: ['#f2a0b0', '#d87088'], fg: '#ffffff' }, frame: false, solid: false });
    world.interactables.push({ id: 'cove_lolly', kind: 'coveBuy', x: K0.x1 + 1.4, y: KERB + 1, z: cz, radius: 1.6, label: 'Buy an ice lolly ($2)', price: 2, heal: 8, what: 'lolly', name: 'an ice lolly' });
  }

  // ---------------------------------------------------------- the toll plaza
  /** The toll plaza on Cove Road: a booth on each verge, the canopy over both lanes on columns at the verges, signs. */
  function buildToll(world) {
    const Q = TOLL, cx = (Q.x0 + Q.x1) / 2, ctx = world.ctxAt(cx, (Q.road[0] + Q.road[1]) / 2);
    for (const [z0, z1, side] of [[Q.z0, Q.road[0] - 0.4, 's'], [Q.road[1] + 0.4, Q.z1, 'n']]) {
      T().cabin(world, { x0: cx - 3, z0, x1: cx + 3, z1 }, side, { wall: 0xf2f0e8, roof: 0x2a8a8a, at: cx + 1.8, door: 1.0 });
      const wz = side === 's' ? z1 + 0.02 : z0 - 0.02;
      ctx.screen.box(cx - 2.2, KERB + 1.1, Math.min(wz, wz + (side === 's' ? 0.02 : -0.02)), cx + 0.6, KERB + 2.0, Math.max(wz, wz + (side === 's' ? 0.02 : -0.02)), VH.col(0xbfe0f0, 0.6));
      G().board(world, { x: cx - 0.8, y: KERB + 2.45, z: side === 's' ? z1 + 0.03 : z0 - 0.03, yaw: side === 's' ? 0 : PI, w: 2.4, h: 0.35, lines: ['TOLL'], style: 'brand', colors: { bg: ['#2a8a8a', '#1f6a6a'], fg: '#ffffff' }, frame: false, solid: false });
      world.interactables.push({ id: 'cove_toll_' + side, kind: 'coveInfo', x: cx - 0.8, y: KERB + 1, z: side === 's' ? z1 + 1.0 : z0 - 1.0, radius: 1.6, label: 'Pay the toll', what: 'toll' });
    }
    // The canopy: columns on both verges, a deep fascia over the road with the welcome.
    for (const x of [Q.x0 + 1, Q.x1 - 1]) for (const z of [Q.z0 + 1.2, Q.z1 - 1.2]) S().drum(world, ctx.prop, x, KERB, z, 0.3, 6.2, 10, 0xf2f0e8, 'pole', F().SOLID | F().SHOTS);
    ctx.prop.box(Q.x0, KERB + 6.2, Q.z0, Q.x1, KERB + 6.9, Q.z1, VH.col(0xf2f0e8), { bottom: true });
    ctx.prop.box(Q.x0 - 0.05, KERB + 6.3, Q.z0 - 0.05, Q.x1 + 0.05, KERB + 6.6, Q.z1 + 0.05, VH.col(0x2a8a8a));
    ctx.screen.box(Q.x0 + 1, KERB + 6.18, Q.road[0] + 1, Q.x1 - 1, KERB + 6.2, Q.road[1] - 1, VH.col(0xfff6e0, 1.4), { bottom: true });
    world.physics.addBox(Q.x0, KERB + 6.2, Q.z0, Q.x1, KERB + 6.9, Q.z1, 'building', F().ALL);
    for (const [x, yaw] of [[Q.x0 - 0.06, -PI / 2], [Q.x1 + 0.06, PI / 2]]) VH.Landmarks.sign(world, { x, y: KERB + 6.55, z: (Q.z0 + Q.z1) / 2, yaw, w: 18, h: 0.65, lines: [yaw < 0 ? 'PALOMA COVE · TOLL PAID, FLIP-FLOPS ON' : 'COVE CAUSEWAY · DRIVE SAFELY'], style: 'brand', colors: { bg: ['#2a8a8a', '#1f6a6a'], fg: '#ffffff' }, oneSided: true });
    (world.floodlights || (world.floodlights = [])).push({ x: cx, z: (Q.road[0] + Q.road[1]) / 2, r: 12, y: 0.05, strength: 0.6 });
  }

  // ------------------------------------------------------------- moving parts
  /** Paloma Cove's counters and kiosks, the shells' kerbside spots. */
  class PalomaCoveLife {
    constructor(game) {
      this.game = game;
      const world = game.world;
      if (!world || !world.palomacoveBuilt) return;
      G().adoptBoards(world);
      const list = [];
      for (const sh of world.townShells || []) if (/^palomacove/.test(sh.name)) for (const it of sh.list) if (it.spot) list.push(it.spot);
      W().addParkedSpots(game, list);
      this._clear();
      if (game.interaction && game.interaction.on) {
        game.interaction.on('coveBuy', (item, player) => this._buy(item, player));
        game.interaction.on('coveInfo', (item) => this._info(item));
        game.interaction.on('coveKayak', (item, player) => this._kayak(item, player));
      }
    }

    /** The kayak hire: pay at the hut, paddle out to the end of the jetty and back (as Willow Lake's rowing boats). */
    _kayak(item, player) {
      // A real kayak beside the end of the jetty (marinas.js, online too); the paddle out and back only if it can't tie one up.
      const g = this.game;
      const hired = g.marinas && g.marinas.hire ? g.marinas.hire('kayak', item, player) : 0;
      if (hired) return hired;
      if (player.money < item.price) {
        VH.events.emit('notify', { title: 'Not enough cash', text: 'A kayak is ' + VH.util.formatMoney(item.price) + ' an hour.', icon: '✕', tone: 'bad' });
        return 1;
      }
      player.money -= item.price;
      VH.events.emit('money:changed', { delta: -item.price, reason: 'Paloma Cove' });
      this.paddles = (this.paddles || 0) + 1;
      const SIGHTS = ['a turtle poking its head up and going straight back down', 'a crab clinging to the jetty piles', 'little silver fish darting under the kayak', 'a pelican diving for its lunch', 'a seagull that tries to land on your paddle'];
      VH.events.emit('notify', { title: 'Out on the water', text: 'Life jacket on, you paddle out past the end of the jetty and back' + (this.paddles === 1 ? ', in circles for the first bit. ' : '. ') + 'You see ' + SIGHTS[(this.paddles + 1) % SIGHTS.length] + '.', icon: '🛶', tone: 'good' });
      return 5;
    }

    _clear() {
      // The campsite's gate, the club's gate and car park, the toll plaza's verges.
      W().clearSpots(this.game, [
        [CV.gate[0] - 4, CV.z1 - 2, CV.gate[1] + 4, CV.z1 + 10],
        [CB.gate[0] - 4, CB.z1 - 2, CB.gate[1] + 4, CB.z1 + 10],
        [CB.park.x0 - 2, CB.z1 - 2, CB.park.x1 + 2, CB.z1 + 10],
        [TOLL.x0 - 10, TOLL.z0 - 2, TOLL.x1 + 10, TOLL.z1 + 2],
      ]);
    }

    _buy(item, player) {
      if (player.money < item.price) {
        VH.events.emit('notify', { title: 'Not enough cash', text: VH.util.formatMoney(item.price) + ' for ' + item.name + '.', icon: '✕', tone: 'bad' });
        return 1;
      }
      player.money -= item.price;
      const before = player.health;
      if (item.heal) player.heal(item.heal);
      VH.events.emit('money:changed', { delta: -item.price, reason: 'Paloma Cove' });
      const gained = Math.round(player.health - before);
      const L = {
        marsh: ['Pink and white, for toasting on a stick. Do not drop them in the fire.', '🔥'],
        torch: ['It is very bright. You blind yourself checking it works.', '🔦'],
        cooler: ['Pineapple, lime and a lot of crushed ice, with a paper umbrella.', '🍹'],
        shake: ['So thick the straw stands up on its own.', '🥤'],
        lolly: ['A rocket lolly: strawberry, lemon and orange. It melts faster than you can eat it.', '🍭'],
      }[item.what] || ['', '🛒'];
      VH.events.emit('notify', { title: item.name.charAt(0).toUpperCase() + item.name.slice(1), text: L[0] + (gained > 0 ? ' +' + gained + ' health' : ''), icon: L[1] });
      return 1.5;
    }

    _info(item) {
      const L = {
        dj: ['DJ Sunny D', ['"One cheesy summer classic coming up!" The whole deck starts dancing.', '"Requests are open till sunset. After that it is all steel drums."', 'The DJ gives you a thumbs up and drops the bass. A seagull flies off.']],
        desk: ['Cove Beach Club', ['"Day passes are free this week. Towels on the left, smiles on the right."', '"The pool is shallow at the steps end. No bombing, please."', '"Lost a flip-flop? We have a whole box of left ones."']],
        lifeguard: ['Lifeguard', ['"Swim between the flags. And put some sun cream on, you look like a lobster."', '"I did see a dolphin this morning. Probably. It might have been a bin bag."', '"Red flag means no swimming. Yellow flag means be careful. No flag means I am on my break."']],
        rockpool: ['The rock pool', ['A tiny crab waves a claw at you. Rude.', 'There is a starfish, three snails and a very small, very cross fish.', 'Something squishy closes up when your shadow falls on it. An anemone!']],
        toll: ['Toll plaza', ['"Toll paid, flip-flops on! Enjoy the cove."', '"Free crossing for anybody wearing sunglasses. Lucky you."', '"Mind the seagulls on the causeway, they think they own it."']],
      }[item.what];
      if (!L) return 1;
      this._k = ((this._k || 0) + 1) % 3;
      VH.events.emit('notify', { title: L[0], text: L[1][this._k], icon: { dj: '🎧', desk: '🏖', lifeguard: '🛟', rockpool: '🦀', toll: '🎫' }[item.what] });
      return 2;
    }

    update(dt) {
      const g = this.game;
      if (!g.world || !g.world.palomacoveBuilt) return;
      // The shells and barriers: Gateway's or Southgate's System runs them when either is there.
      if (!g.world.gatewayBuilt && !g.world.lanternBuilt && !g.world.southgateBuilt) {
        this._shellT = (this._shellT || 0) - dt;
        if (this._shellT <= 0) {
          this._shellT = 0.5;
          T().updateShells(g.world, g.renderer.camera.position);
        }
      }
      if (!g.world.gatewayBuilt && !g.world.southgateBuilt) T().updateBarriers(g, dt);
    }

    reset() {
      if (this.game.world && this.game.world.palomacoveBuilt) this._clear();
    }
    stop() {}
  }

  // -------------------------------------------------------------- register
  const PCv = {};
  VH.PalomaCovePlan = { CV, CB, PB, TOLL };
  VH.Districts.register({
    id: D,
    name: 'Paloma Cove',
    plots: ['cove_campsite', 'cove_beach_club', 'paloma_cove'],
    build(world, layout) {
      const t0 = performance.now();
      if (!layout.plots || !layout.plots.paloma_cove || !VH.SGKit || !VH.WNKit || !VH.CountryKit || !VH.SouthKit || !VH.TownKit) return;
      world.interactables = world.interactables || [];
      PCv.shells = T().shells('palomacove');
      S().withUndersides(() => {
        if (layout.plots.cove_campsite) buildCampsite(world);
        if (layout.plots.cove_beach_club) buildBeachClub(world);
        buildBeach(world);
        buildToll(world);
      });
      PCv.shells.build(world);
      G().flushBoards(world);
      world.palomacoveBuilt = true;
      this.buildMs = Math.round(performance.now() - t0);
    },
    registerPlaces(world, places) {
      if (!world.palomacoveBuilt) return;
      const add = (id, p) => {
        const def = places.defs && places.defs[id];
        places.add(id, Object.assign({ district: D, desc: def && def.desc }, p));
      };
      add('cove_campsite', { name: 'Cove Campsite', x: (CV.gate[0] + CV.gate[1]) / 2, z: CV.z1 - 0.8, yaw: PI, kind: 'campsite', landmark: true });
      add('cove_beach_club', { name: 'Cove Beach Club', x: (CB.gate[0] + CB.gate[1]) / 2, z: CB.z1 - 0.8, yaw: PI, kind: 'club', landmark: true });
      add('paloma_cove', { name: 'Paloma Cove', x: PB.x0 + 0.8, z: 1653, yaw: PI / 2, kind: 'beach', landmark: true });
      const extra = places.extra[D];
      if (extra) extra.push(
        { x: CV.shop.x0 - 3, z: CV.shop.z0 + 10, yaw: PI / 2, kinds: ['shop', 'storefront', 'campsite'], name: 'The camp shop, Cove Campsite' },
        { x: CV.fires[0][0] + 4, z: CV.fires[0][1] + 4, yaw: -PI * 0.75, kinds: ['campsite', 'park'], name: 'The campfire circle, Cove Campsite' },
        { x: CV.showers.x0 - 4, z: CV.showers.z0 - 3, yaw: PI / 2, kinds: ['campsite', 'interior'], name: 'The shower block, Cove Campsite' },
        { x: CV.play.x1 + 3, z: CV.play.z1 + 3, yaw: -PI * 0.75, kinds: ['park', 'playground'], name: 'The playground, Cove Campsite' },
        { x: (CB.pool.x0 + CB.pool.x1) / 2, z: CB.pool.z1 + 6, yaw: PI, kinds: ['pool', 'club', 'bar'], name: 'By the pool, Cove Beach Club' },
        { x: CB.bar.x0 + 1.5, z: (CB.bar.z0 + CB.bar.z1) / 2, yaw: PI / 2, kinds: ['bar', 'club'], name: 'The Driftwood bar, Cove Beach Club' },
        { x: 1000, z: 1600, yaw: PI / 2, kinds: ['beach', 'overlook'], name: 'On the sand, Paloma Cove' },
        { x: PB.tower.x - 1, z: PB.tower.z, yaw: PI / 2, y: PB.tower.y, kinds: ['beach', 'overlook', 'rooftop'], name: 'Up the lifeguard tower, Paloma Cove' },
        { x: 1012, z: 1520, yaw: 0, kinds: ['beach', 'park'], name: 'The rock pools, Paloma Cove' },
        { x: PB.jetty.x1 - 4, z: PB.jetty.z, yaw: -PI / 2, kinds: ['pier', 'beach', 'overlook'], name: 'The end of the kayak jetty, Paloma Cove' },
        { x: (TOLL.x0 + TOLL.x1) / 2, z: TOLL.z0 - 2, yaw: 0, kinds: ['street', 'gate'], name: 'The toll plaza, Cove Road' },
      );
    },
    System: PalomaCoveLife,
  });

  // -------------------------------------------------------------- the map
  VH.MapPainters = VH.MapPainters || [];
  VH.MapPainters.push((g, layout, o) => {
    if (!layout.plots || !layout.plots.paloma_cove || !VH.Districts.owner('paloma_cove')) return;
    const R = o.R, WN = W();
    // The campsite: grass, the gravel tracks, the buildings.
    g.fillStyle = '#9cc078';
    R(CV.x0 + 1.6, CV.z0 + 1.6, CV.x1 - 1.6, CV.z1 - 1.6);
    g.fillStyle = '#c8b898';
    R(CV.drive[0], CV.z0 + 6, CV.drive[1], CV.z1 - 1.6);
    for (const z of CV.tracks) R(CV.x0 + 5, z - 2.5, CV.x1 - 5, z + 2.5);
    WN.mapBox(g, R, CV.shop.x0, CV.shop.z0, CV.shop.x1, CV.shop.z1, '#8a6a48');
    WN.mapBox(g, R, CV.showers.x0, CV.showers.z0, CV.showers.x1, CV.showers.z1, '#d8d4ca');
    // The club: sand, the deck, the pool, the clubhouse.
    g.fillStyle = '#e6cf98';
    R(CB.x0 + 1.6, CB.z0 + 1.6, CB.x1 - 1.6, CB.club.z0 - 3);
    g.fillStyle = '#b08a5a';
    R(CB.deck.x0, CB.deck.z0, CB.deck.x1, CB.deck.z1);
    g.fillStyle = '#5fc8e0';
    R(CB.pool.x0, CB.pool.z0, CB.pool.x1, CB.pool.z1);
    WN.mapBox(g, R, CB.club.x0, CB.club.z0, CB.club.x1, CB.club.z1, '#f2f0e8');
    // The beach: the promenade, the sand (on into the water), the huts, the jetty.
    g.fillStyle = '#e8c4a8';
    R(PB.x0 + 1.6, PB.z0 + 1.6, PB.prom[1], PB.z1 - 1.6);
    g.fillStyle = '#e6cf98';
    R(PB.low, PB.z0 + 1.6, PB.x1, PB.z1 - 1.6);
    R(PB.x1, PB.gap[0], PB.wet, PB.gap[1]);
    g.fillStyle = '#a8865a';
    R(PB.x1 - 6, PB.jetty.z - PB.jetty.w / 2, PB.jetty.x1, PB.jetty.z + PB.jetty.w / 2);
    g.fillStyle = '#f2a0b0';
    for (const [z0, z1] of PB.huts.z) R(PB.huts.x0, z0, PB.huts.x1, z1);
    // The toll canopy.
    WN.mapBox(g, R, TOLL.x0, TOLL.z0, TOLL.x1, TOLL.z1, '#2a8a8a');
  });
})();
