/*
 * island.js — Isla Paloma's land, its shore, and the two road links across
 * the bay (VICEHAVEN 3.0).
 *
 *   land      each rectangle of VH.Data.island.land is a block of ground
 *             (y = 0 on top) standing out of the bay: grass where no road
 *             or block covers it, a stone seawall face down to the sea floor
 *   shore     a coping and a railing all round, with an invisible wall just
 *             outside it, open only where the bridges land
 *   bridges   the Paloma Bridge (Anchor Street, z = -288) and the Southbay
 *             Causeway (Seabreeze Street, z = 790): a deck under the road,
 *             walkways, parapets and railings that cars can't jump, piers
 *             down to the sea floor and, on the Paloma Bridge, two
 *             suspension towers with cables (scenery); 3.3: each rises
 *             on ramps over a navigation span in the middle (x 580-624,
 *             5.3 m clear over the water) so boats pass under it
 *
 * The roads themselves (the asphalt, its markings and the 'road' collider
 * the cars drive on) are ordinary road segments from citygen.js, at y = 0
 * like every other road. physics.terrain says land is at 0 here (world.js).
 *
 *   VH.Island.build(world, layout) -> { land, bridges, shore }
 *   VH.Island.bridgeAt(x, z)       -> the bridge under (x, z), or null
 *   VH.Island.deckY(br, x)         -> the road's height along a bridge (0 off the rise)
 *   VH.Island.raisedGap(road)      -> [x0, x1] where a road's flat paving stops for the rise (world.js)
 */
(function () {
  'use strict';

  const VH = window.VH;
  const KERB = 0.15;
  const SEA_FLOOR = -8;
  const WALK = 2.2; // walkway on each side of a bridge's carriageway

  const rectsOverlap = (a, b) => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;

  /** The island's land, less the roads and blocks drawn over it (no z-fighting). */
  function buildLand(world, layout, isl) {
    const sub = VH.World.subtractRect;
    const covers = [];
    for (const s of layout.segments) covers.push(s);
    for (const j of layout.intersections) covers.push({ minX: j.x - j.halfX, maxX: j.x + j.halfX, minZ: j.z - j.halfZ, maxZ: j.z + j.halfZ });
    const stone = VH.col(0xa9a39a);
    for (const land of isl.land) {
      // Grass on top, split into 96 m tiles so each lands in its chunk.
      let rects = [land];
      for (const c of covers) if (rectsOverlap(c, land)) rects = sub(rects, c);
      for (const r of rects) {
        for (let x = r.minX; x < r.maxX; x += 96) {
          for (let z = r.minZ; z < r.maxZ; z += 96) {
            const x1 = Math.min(r.maxX, x + 96);
            const z1 = Math.min(r.maxZ, z + 96);
            const ctx = world.ctxAt((x + x1) / 2, (z + z1) / 2);
            ctx.grass.topRect(x, z, x1, z1, 0, VH.col(0xffffff), 6);
          }
        }
      }
    }
    // The seawall faces: one box per 96 m of shore, down to the sea floor.
    for (const e of shoreEdges(isl)) {
      const alongX = e.axis === 'x';
      for (let a = e.from; a < e.to; a += 96) {
        const b = Math.min(e.to, a + 96);
        const cx = alongX ? (a + b) / 2 : e.coord;
        const cz = alongX ? e.coord : (a + b) / 2;
        const ctx = world.ctxAt(cx, cz);
        const t = 0.6;
        if (alongX) ctx.concrete.box(a, SEA_FLOOR, e.coord - (e.out < 0 ? t : 0), b, -0.02, e.coord + (e.out > 0 ? t : 0), stone, { uvScale: 4, skip: { top: true } });
        else ctx.concrete.box(e.coord - (e.out < 0 ? t : 0), SEA_FLOOR, a, e.coord + (e.out > 0 ? t : 0), -0.02, b, stone, { uvScale: 4, skip: { top: true } });
      }
    }
  }

  /**
   * The outline of the land as axis-aligned edges: { axis ('x' runs
   * east-west), coord, from, to, out (+1/-1: which way the sea is) }.
   * Edges shared by two land rectangles are left out.
   */
  function shoreEdges(isl) {
    const out = [];
    const L = isl.land;
    const covered = (x, z) => L.some((r) => x > r.minX - 0.01 && x < r.maxX + 0.01 && z > r.minZ - 0.01 && z < r.maxZ + 0.01);
    for (const r of L) {
      const sides = [
        { axis: 'x', coord: r.minZ, from: r.minX, to: r.maxX, out: -1 },
        { axis: 'x', coord: r.maxZ, from: r.minX, to: r.maxX, out: 1 },
        { axis: 'z', coord: r.minX, from: r.minZ, to: r.maxZ, out: -1 },
        { axis: 'z', coord: r.maxX, from: r.minZ, to: r.maxZ, out: 1 },
      ];
      for (const s of sides) {
        // Walk the side in 4 m steps, keeping the runs with sea beyond them.
        let run = null;
        for (let a = s.from; a <= s.to + 0.01; a += 4) {
          const p = Math.min(a, s.to);
          const sx = s.axis === 'x' ? p : s.coord + s.out * 1;
          const sz = s.axis === 'x' ? s.coord + s.out * 1 : p;
          const sea = !covered(sx, sz);
          if (sea && !run) run = { axis: s.axis, coord: s.coord, from: p, to: p, out: s.out };
          if (sea && run) run.to = p;
          if ((!sea || p >= s.to) && run) {
            if (run.to - run.from > 1) out.push(run);
            run = null;
          }
        }
      }
    }
    return out;
  }

  /** Coping, railing and an invisible wall along the shore, open where roads cross it. */
  function buildShore(world, isl, gaps) {
    const L = VH.Landmarks;
    for (const e of shoreEdges(isl)) {
      const alongX = e.axis === 'x';
      let pieces = [[e.from, e.to]];
      for (const g of gaps) {
        if (g.axis !== e.axis || Math.abs(g.at - e.coord) > 0.5) continue; // a gap in this edge (same axis, same line)
        const next = [];
        for (const [pa, pb] of pieces) {
          if (pb <= g.a0 || pa >= g.a1) next.push([pa, pb]);
          else {
            if (pa < g.a0) next.push([pa, g.a0]);
            if (pb > g.a1) next.push([g.a1, pb]);
          }
        }
        pieces = next;
      }
      for (const [pa, pb] of pieces) {
        for (let a = pa; a < pb - 0.01; a += 48) {
          const b = Math.min(pb, a + 48);
          const c = e.coord - e.out * 0.4; // just inside the edge
          const ctx = world.ctxAt(alongX ? (a + b) / 2 : c, alongX ? c : (a + b) / 2);
          if (alongX) {
            ctx.concrete.box(a, 0, c - 0.45, b, KERB + 0.14, c + 0.45, VH.col(0xd8d2c6), { uvScale: 4 });
            L.railing(world, ctx, a, c, b, c, KERB + 0.14, { height: 1.0 });
            L.invisibleWall(world, a, e.coord + (e.out > 0 ? 0.1 : -0.8), b, e.coord + (e.out > 0 ? 0.8 : -0.1));
          } else {
            ctx.concrete.box(c - 0.45, 0, a, c + 0.45, KERB + 0.14, b, VH.col(0xd8d2c6), { uvScale: 4 });
            L.railing(world, ctx, c, a, c, b, KERB + 0.14, { height: 1.0 });
            L.invisibleWall(world, e.coord + (e.out > 0 ? 0.1 : -0.8), a, e.coord + (e.out > 0 ? 0.8 : -0.1), b);
          }
        }
        // Lamps along the shore every 40 m.
        for (let a = pa + 12; a < pb - 6; a += 40) {
          const c = e.coord - e.out * 1.6;
          const yaw = alongX ? (e.out > 0 ? 0 : Math.PI) : e.out > 0 ? Math.PI / 2 : -Math.PI / 2;
          if (alongX) world.addProp('streetlight', a, 0, c, yaw + Math.PI, 1);
          else world.addProp('streetlight', c, 0, a, yaw + Math.PI, 1);
        }
      }
    }
  }

  // 3.3 (BOATS): each lagoon crossing rises over a navigation span in its middle, so boats pass between the
  // lagoon and the bays (the Lagoon Sprint goes under both). The flat road stops at the ramps' feet (world.js
  // asks raisedGap); buildRaised builds the ramps on their solid embankment, the span and its abutments.
  const SPANS = { paloma_bridge: [580, 624], southbay_causeway: [580, 624] };
  const RAMP = 60; //    each ramp's length (an eased rise, 13.5% at its steepest)
  const RISE = 5.4; //   the road over the span
  const SOFFIT = 4.2; // the span's underside: 5.3 m over the water

  /** A bridge's raised stretch: the span [x0, x1] and the ramps' feet r0, r1 (or null). */
  function spanOf(br) {
    const s = br && SPANS[br.id];
    return s ? { x0: s[0], x1: s[1], r0: s[0] - RAMP, r1: s[1] + RAMP, rise: RISE, soffit: SOFFIT } : null;
  }

  /** The road's height at x along a bridge (0 off its raised stretch). */
  function deckY(br, x) {
    const s = spanOf(br);
    if (!s || x <= s.r0 || x >= s.r1) return 0;
    if (x >= s.x0 && x <= s.x1) return RISE;
    const t = x < s.x0 ? (x - s.r0) / RAMP : (s.r1 - x) / RAMP;
    return RISE * t * t * (3 - 2 * t);
  }

  /**
   * A bridge's raised stretch: two ramps on a solid embankment (the parapets are its sides, down into the
   * water) up to the span on its two abutments, the navigation channel under it. Merged into the chunks like
   * the rest of the bridge (no draw calls of its own); solid everywhere a boat, a car or Jay can reach.
   */
  function buildRaised(world, br, S, o) {
    const ph = world.physics;
    const F = VH.COLLIDE;
    const { half, z, zIn0, zIn1, deck, walkCol } = o;
    const P0 = zIn0 - 0.3; // the parapets' outer faces
    const P1 = zIn1 + 0.3;
    const PT = KERB + 0.55; // the parapet's top over the road
    const segs = (world.layout && world.layout.segments) || [];
    const sg = segs.find((q) => q.road.axis === 'x' && q.road.coord === z);
    const road = sg ? sg.road : { median: 0, lanesPerDirection: 2 };
    const M = road.median || 0;
    const n = road.lanesPerDirection || 1;
    const laneW = (half - M / 2 - 0.5) / n;
    const asphalt = [0.97, 0.97, 0.97];
    const WHITE = VH.col(0xe9e7df);
    const YELLOW = VH.col(0xe0b12e);
    const rail = VH.col(0xe8e4dc);
    // The road's markings as on the flat (world.js): edge lines, the double yellow, dashed lane lines.
    const bands = [[-(half - 0.4) - 0.075, -(half - 0.4) + 0.075, WHITE], [half - 0.4 - 0.075, half - 0.4 + 0.075, WHITE]];
    if (!M) bands.push([-0.22, -0.1, YELLOW], [0.1, 0.22, YELLOW]);
    const dashes = [];
    for (let k = 1; k < n; k++) dashes.push(M / 2 + k * laneW, -(M / 2 + k * laneW));
    const Y = (x) => deckY(br, x);
    // A strip facing up across z0..z1, from xa (height ya) to xb (yb).
    const top = (b, xa, ya, xb, yb, z0, z1, col) => b.polygon([[xa, ya, z1], [xb, yb, z1], [xb, yb, z0], [xa, ya, z0]], col);
    // An upright face at zz from xa to xb, bottom ya0..yb0, top ya1..yb1, facing +z (s > 0) or -z.
    const face = (b, xa, ya0, ya1, xb, yb0, yb1, zz, s, col) => {
      if (s > 0) b.polygon([[xa, ya0, zz], [xb, yb0, zz], [xb, yb1, zz], [xa, ya1, zz]], col);
      else b.polygon([[xb, yb0, zz], [xa, ya0, zz], [xa, ya1, zz], [xb, yb1, zz]], col);
    };
    // A ramp collider across z0..z1 from (xa, ya) to (xb, yb).
    const slope = (xa, ya, xb, yb, z0, z1, tag) => {
      if (Math.abs(yb - ya) < 1e-4) return ph.addBox(xa, S.soffit, z0, xb, ya, z1, tag);
      const up = yb > ya;
      return ph.addRamp((xa + xb) / 2, (z0 + z1) / 2, (z1 - z0) / 2, (xb - xa) / 2, up ? Math.PI / 2 : -Math.PI / 2, -1.6, Math.min(ya, yb), Math.max(ya, yb), tag);
    };
    const box = new THREE.BoxGeometry(1, 1, 1);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const zAxis = new THREE.Vector3(0, 0, 1);
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();

    const piece = (xa, xb) => {
      const ya = Y(xa);
      const yb = Y(xb);
      const onSpan = xa >= S.x0 - 1e-3 && xb <= S.x1 + 1e-3;
      const bot = onSpan ? S.soffit : -1.6; // (over the channel, the deck; elsewhere the embankment, into the water)
      const ctx = world.ctxAt((xa + xb) / 2, z);
      // The carriageway and its markings.
      top(ctx.road, xa, ya, xb, yb, z - half, z + half, asphalt);
      for (const [c0, c1, col] of bands) top(ctx.marks, xa, ya + 0.005, xb, yb + 0.005, z + c0, z + c1, col);
      for (const off of dashes) {
        for (let p = Math.floor(xa / 8) * 8 + 1; p < xb; p += 8) {
          const d0 = Math.max(p, xa);
          const d1 = Math.min(p + 3, xb);
          if (d1 - d0 > 0.05) top(ctx.marks, d0, Y(d0) + 0.005, d1, Y(d1) + 0.005, z + off - 0.07, z + off + 0.07, WHITE);
        }
      }
      slope(xa, ya, xb, yb, z - half, z + half, 'road');
      // The walkways, a kerb up from the road.
      for (const [w0, w1, s] of [[zIn0, z - half, 1], [z + half, zIn1, -1]]) {
        top(ctx.concrete, xa, ya + KERB, xb, yb + KERB, w0, w1, walkCol);
        face(ctx.concrete, xa, ya, ya + KERB, xb, yb, yb + KERB, s > 0 ? w1 : w0, s, walkCol);
        slope(xa, ya + KERB, xb, yb + KERB, w0, w1, 'kerb');
      }
      // The parapets (their outer faces are the embankment's sides, or the span's fascia) and the railing on top.
      for (const [p0, p1, s] of [[P0, zIn0, -1], [zIn1, P1, 1]]) {
        top(ctx.concrete, xa, ya + PT, xb, yb + PT, p0, p1, deck);
        face(ctx.concrete, xa, bot, ya + PT, xb, bot, yb + PT, s < 0 ? p0 : p1, s, deck);
        face(ctx.concrete, xa, ya + KERB, ya + PT, xb, yb + KERB, yb + PT, s < 0 ? p1 : p0, -s, deck);
        ph.addBox(xa, bot, p0, xb, Math.max(ya, yb) + 2.2, p1, 'railing', F.SOLID | F.SHOTS);
        const zr = s < 0 ? zIn0 - 0.15 : zIn1 + 0.15;
        const len = Math.hypot(xb - xa, yb - ya);
        const ang = Math.atan2(yb - ya, xb - xa);
        for (const [h, th] of [[0.57, 0.06], [0.3, 0.04]]) {
          v.set((xa + xb) / 2, (ya + yb) / 2 + PT + h, zr);
          q.setFromAxisAngle(zAxis, ang);
          sc.set(len + 0.02, th, 0.07);
          m.compose(v, q, sc);
          ctx.prop.merge(box, m, rail);
        }
        for (let px = Math.ceil(xa / 2.4) * 2.4; px < xb; px += 2.4) ctx.prop.box(px - 0.04, Y(px) + PT, zr - 0.04, px + 0.04, Y(px) + PT + 0.6, zr + 0.04, rail);
      }
    };

    // The ramps, in 6 m pieces, and the span.
    const STEP = 6;
    for (let a = S.r0; a < S.x0 - 1e-3; a += STEP) piece(a, Math.min(S.x0, a + STEP));
    piece(S.x0, S.x1);
    for (let a = S.x1; a < S.r1 - 1e-3; a += STEP) piece(a, Math.min(S.r1, a + STEP));
    // Under the ramps, the embankment (the parapets are its sides).
    ph.addBox(S.r0, -1.6, P0, S.x0, 0, P1, 'concrete');
    ph.addBox(S.x1, -1.6, P0, S.r1, 0, P1, 'concrete');
    // The span's underside, and the two abutments down to the sea floor (a little proud of the parapets), with
    // a red and a green light on each, either side of the channel.
    const cs = world.ctxAt((S.x0 + S.x1) / 2, z);
    cs.concrete.polygon([[S.x0, S.soffit, P0], [S.x1, S.soffit, P0], [S.x1, S.soffit, P1], [S.x0, S.soffit, P1]], VH.colMul(deck, 0.8));
    for (const [a, b, out] of [[S.x0 - 2.4, S.x0, 1], [S.x1, S.x1 + 2.4, -1]]) {
      const c = world.ctxAt((a + b) / 2, z);
      c.concrete.box(a, SEA_FLOOR, P0 - 0.5, b, S.rise - 0.3, P1 + 0.5, deck, { uvScale: 4 });
      ph.addBox(a, SEA_FLOOR, P0 - 0.5, b, S.rise - 0.3, P1 + 0.5, 'pier', F.ALL);
      const fx = out > 0 ? b + 0.02 : a - 0.06;
      for (const [zz, col] of [[P0 + 0.6, 0xff2a1e], [P1 - 0.6, 0x2aff5a]]) c.screen.box(fx, S.soffit - 1.0, zz - 0.2, fx + 0.04, S.soffit - 0.6, zz + 0.2, VH.col(col, 2.4));
    }
  }

  /** A bridge (or causeway) along an x-running road between the seawall and the island. */
  function buildBridge(world, br) {
    const L = VH.Landmarks;
    const half = br.width / 2;
    const z = br.coord;
    const deck = VH.col(0xbab4aa);
    const walkCol = VH.col(0xcfcac0);
    const steel = VH.col(0xe8e4dc);
    const zIn0 = z - half - WALK;
    const zIn1 = z + half + WALK;
    const S = spanOf(br);
    if (S) buildRaised(world, br, S, { half, z, zIn0, zIn1, deck, walkCol });
    // The flat deck, in 48 m pieces either side of the raised stretch.
    const flat = [];
    for (const [f, t] of S ? [[br.from, S.r0], [S.r1, br.to]] : [[br.from, br.to]]) {
      for (let a = f; a < t - 0.01; a += 48) flat.push([a, Math.min(t, a + 48)]);
    }
    for (const [a, b] of flat) {
      const ctx = world.ctxAt((a + b) / 2, z);
      // The deck slab under the road and the walkways.
      ctx.concrete.box(a, -1.6, zIn0 - 0.3, b, -0.02, zIn1 + 0.3, deck, { uvScale: 4, bottom: true, skip: { top: true, w: a > br.from, e: b < br.to } });
      for (const [w0, w1] of [[zIn0, z - half], [z + half, zIn1]]) {
        ctx.concrete.box(a, -0.02, w0, b, KERB, w1, walkCol, { uvScale: 4, skip: { w: a > br.from, e: b < br.to } });
        world.physics.addBox(a, -1.6, w0, b, KERB, w1, 'kerb');
      }
      // Parapets: a low concrete wall and a railing on top, cars and Jay stay on.
      for (const [p0, p1] of [[zIn0 - 0.3, zIn0], [zIn1, zIn1 + 0.3]]) {
        ctx.concrete.box(a, KERB, p0, b, KERB + 0.55, p1, deck, { uvScale: 4, skip: { w: a > br.from, e: b < br.to } });
        world.physics.addBox(a, -1.6, p0, b, 2.2, p1, 'railing', VH.COLLIDE.SOLID | VH.COLLIDE.SHOTS);
      }
      L.railing(world, ctx, a, zIn0 - 0.15, b, zIn0 - 0.15, KERB + 0.55, { height: 0.6, color: 0xe8e4dc });
      L.railing(world, ctx, a, zIn1 + 0.15, b, zIn1 + 0.15, KERB + 0.55, { height: 0.6, color: 0xe8e4dc });
    }
    // Piers every 36 m.
    for (let x = br.from + 30; x < br.to - 10; x += 36) {
      if (S && x > S.x0 - 3 && x < S.x1 + 3) continue; // (the navigation channel)
      const ctx = world.ctxAt(x, z);
      ctx.concrete.box(x - 1.4, SEA_FLOOR, zIn0 + 1, x + 1.4, -1.6, zIn1 - 1, deck, { uvScale: 4 });
      world.physics.addBox(x - 1.4, SEA_FLOOR, zIn0 + 1, x + 1.4, -1.6, zIn1 - 1, 'pier');
    }
    // Lamps on the walkways.
    for (let x = br.from + 14; x < br.to - 8; x += 28) {
      world.addProp('streetlight', x, deckY(br, x) + KERB, zIn0 + 0.6, 0, 1);
      world.addProp('streetlight', x + 14, deckY(br, x + 14) + KERB, zIn1 - 0.6, Math.PI, 1);
    }
    // Suspension towers and cables (scenery: the deck carries the cars).
    const TOP = 52;
    const box = new THREE.BoxGeometry(1, 1, 1);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const towers = br.towers || [];
    for (const tx of towers) {
      const ctx = world.ctxAt(tx, z);
      for (const zz of [zIn0 - 1.4, zIn1 + 1.4]) {
        ctx.concrete.box(tx - 1.6, SEA_FLOOR, zz - 1.1, tx + 1.6, TOP, zz + 1.1, steel, { uvScale: 4 });
        world.physics.addBox(tx - 1.6, SEA_FLOOR, zz - 1.1, tx + 1.6, TOP, zz + 1.1, 'pier', VH.COLLIDE.ALL);
      }
      // Cross beams.
      for (const y of [TOP - 3, 24]) ctx.concrete.box(tx - 1.2, y, zIn0 - 2.5, tx + 1.2, y + 2.4, zIn1 + 2.5, steel, { uvScale: 4, bottom: true });
      ctx.prop.box(tx - 0.4, TOP, zIn0 - 1.6, tx + 0.4, TOP + 1.2, zIn0 - 1.2, VH.col(0xd23a2a));
      world.beacons.push({ x: tx, y: TOP + 1.5, z: zIn0 - 1.4 });
    }
    if (towers.length) {
      // The main cables: a sagging chain of straight pieces from shore to tower to tower to shore,
      // with hangers down to the deck every 12 m.
      const anchors = [br.from + 4, ...towers, br.to - 4];
      for (const zz of [zIn0 - 1.4, zIn1 + 1.4]) {
        for (let i = 0; i < anchors.length - 1; i++) {
          const x0 = anchors[i];
          const x1 = anchors[i + 1];
          const y0 = i === 0 ? KERB + 2 : TOP - 1;
          const y1 = i === anchors.length - 2 ? KERB + 2 : TOP - 1;
          const sag = i === 0 || i === anchors.length - 2 ? 0 : 22;
          const N = 8;
          const yAt = (t) => y0 + (y1 - y0) * t - sag * 4 * t * (1 - t) * (y0 === y1 ? 1 : 0.3);
          for (let k = 0; k < N; k++) {
            const ta = k / N;
            const tb = (k + 1) / N;
            const xa = x0 + (x1 - x0) * ta;
            const xb = x0 + (x1 - x0) * tb;
            const ya = yAt(ta);
            const yb = yAt(tb);
            const len = Math.hypot(xb - xa, yb - ya);
            const ctx = world.ctxAt((xa + xb) / 2, z);
            v.set((xa + xb) / 2, (ya + yb) / 2, zz);
            q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.atan2(yb - ya, xb - xa));
            sc.set(len + 0.1, 0.35, 0.35);
            m.compose(v, q, sc);
            ctx.prop.merge(box, m, steel);
          }
          for (let x = x0 + 6; x < x1 - 3; x += 12) {
            const y = yAt((x - x0) / (x1 - x0));
            if (y < deckY(br, x) + KERB + 3) continue;
            const ctx = world.ctxAt(x, z);
            ctx.prop.box(x - 0.06, deckY(br, x) + KERB + 0.55, zz - 0.06, x + 0.06, y, zz + 0.06, steel);
          }
        }
      }
    }
    if (VH.Landmarks.sign) {
      VH.Landmarks.sign(world, { x: br.from + 6, y: KERB + 4.6, z: zIn0 - 0.6, yaw: Math.PI, w: 7, h: 1.2, lines: [br.name.toUpperCase()], style: 'info', posts: false, twoSided: true });
    }
  }

  const Island = {
    build(world, layout) {
      const isl = layout.config.island;
      if (!isl) return null;
      buildLand(world, layout, isl);
      // Gaps in the shore railing where the bridges land, and in the mainland seawall where they start.
      const gaps = [];
      for (const br of isl.bridges) {
        const w = br.width / 2 + WALK + 0.4;
        gaps.push({ axis: 'z', at: br.to, a0: br.coord - w, a1: br.coord + w });
      }
      // 4.0: openings a district builder asks for (Paloma Cove's beach runs on into the water), { axis, at, a0, a1 }.
      for (const g of isl.shoreGaps || []) gaps.push(g);
      buildShore(world, isl, gaps);
      for (const br of isl.bridges) buildBridge(world, br);
      this.bridges = isl.bridges;
      return { land: isl.land, bridges: isl.bridges };
    },

    /** The bridge at (x, z), if any. */
    bridgeAt(x, z) {
      for (const br of this.bridges || []) {
        if (x >= br.from && x <= br.to && Math.abs(z - br.coord) <= br.width / 2 + WALK + 0.4) return br;
      }
      return null;
    },

    shoreEdges,
    spanOf,
    deckY,

    /** world.js: where the flat road along `road` stops for a bridge's raised stretch, [from, to] along it, or null. */
    raisedGap(road) {
      if (road.axis !== 'x') return null;
      const br = ((VH.Data && VH.Data.island && VH.Data.island.bridges) || []).find((b) => b.axis === 'x' && b.coord === road.coord);
      const s = spanOf(br);
      return s ? [s.r0, s.r1] : null;
    },
  };

  VH.Island = Island;
})();
