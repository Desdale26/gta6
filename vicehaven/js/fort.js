/*
 * fort.js — Fort Breakwater, the army base at the west end of Meridian
 * Boulevard.
 *
 * A walled compound with razor wire, a gatehouse, watchtowers, barracks,
 * an HQ with a flag, a radar dome, fuel tanks, a motor pool with tanks and
 * jeeps, two helipads and a 760 m airstrip with a fighter jet at the end.
 * 4.0 (Fort._grounds): the rest of the base on the open grass (a rifle
 * range, an assault course, a reviewing stand and flags, a water tower,
 * stores, sheds, huts you walk into, a field camp, a sports field) and,
 * outside the gate, a car park, a museum and a memorial garden.
 *
 *   VH.Fort.build(world, layout)      the geometry (world build time)
 *   VH.Fort.registerPlaces(world, p)  fort_gate, fort_motor_pool, ...
 *   new VH.Fort(game)                 soldiers (spawned while Jay is near),
 *                                     the restricted area, the alarm, and
 *                                     the military vehicles Jay can steal.
 *
 * Rules: walking (driving, flying low) into the base gets a warning and
 * three seconds to leave; stay, shoot, or steal something and the alarm
 * goes: every soldier opens fire and the police come at four stars (five
 * for a stolen tank, jet or gunship). Killing a soldier counts for four.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp, dampAngle } = VH.math;
  const F = () => VH.COLLIDE;

  // ---------------------------------------------------------------- plan
  const WALL = { x0: -1500, x1: -1120, z0: -400, z1: 400, h: 3.4, t: 0.6 };
  const GATE = { z0: -9, z1: 9 };
  const STRIP = { x: -1400, w: 40, z0: -380, z1: 380 };
  const ROAD_X = -1250; // the north-south road inside
  const PARADE = { x0: -1310, x1: -1180, z0: -60, z1: 60 };
  const MOTOR = { x0: -1222, x1: -1140, z0: 150, z1: 345 };
  const HELIPADS = [{ x: -1180, z: -320 }, { x: -1180, z: -262 }];
  const HQ = { x0: -1185, x1: -1140, z0: -110, z1: -72 };
  const BARRACKS = [-205, -165, -125].map((z) => ({ x0: -1362, x1: -1292, z0: z, z1: z + 18 }));
  const TOWERS = [[-1488, -388, 'e'], [-1488, 388, 'e'], [-1132, -388, 's'], [-1132, 388, 'w'], [-1132, -24, 'w'], [-1132, 24, 'w']]; // x, z, the side its stair is on
  const TOWER_Y = 8;
  const FUEL = [[-1462, 140], [-1462, 168], [-1462, 196]];
  const RADAR = { x: -1460, z: -320 };
  const CENTER = { x: -1310, z: 0 };
  const KERB = 0.15;

  function pave(world, x0, z0, x1, z1, color, y) {
    for (let x = x0; x < x1; x += 96) {
      for (let z = z0; z < z1; z += 96) {
        const xb = Math.min(x1, x + 96);
        const zb = Math.min(z1, z + 96);
        const ctx = world.ctxAt((x + xb) / 2, (z + zb) / 2);
        ctx.concrete.topRect(x, z, xb, zb, y || 0.012, VH.col(color), 6);
        world.physics.addBox(x, -1, z, xb, 0, zb, 'road', F().SOLID);
      }
    }
  }

  function asphalt(world, x0, z0, x1, z1, tone) {
    for (let x = x0; x < x1; x += 96) {
      for (let z = z0; z < z1; z += 96) {
        const xb = Math.min(x1, x + 96);
        const zb = Math.min(z1, z + 96);
        world.ctxAt((x + xb) / 2, (z + zb) / 2).asphaltTop.topRect(x, z, xb, zb, 0.014, VH.col(tone || 0x8f8f8f), 6);
        world.physics.addBox(x, -1, z, xb, 0, zb, 'road', F().SOLID);
      }
    }
  }

  function mark(world, x0, z0, x1, z1, color, y) {
    world.ctxAt((x0 + x1) / 2, (z0 + z1) / 2).marks.topRect(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), y || 0.02, VH.col(color));
  }

  function solid(world, surf, x0, y0, z0, x1, y1, z1, color, opts, tag) {
    surf.box(x0, y0, z0, x1, y1, z1, VH.col(color), opts);
    world.physics.addBox(x0, Math.min(y0, 0), z0, x1, y1, z1, tag || 'building', F().ALL);
  }

  /** A low building with windows (the building shader) and a flat roof. */
  function block(world, x0, z0, x1, z1, h, color, floors, seed) {
    const ctx = world.ctxAt((x0 + x1) / 2, (z0 + z1) / 2);
    const b = ctx.b;
    const wall = VH.col(color);
    const fac = [0.55, 0.5, 1, seed || 3];
    const fl = floors || 2;
    b.box(x0, 0, z0, x1, 0.6, z1, VH.colMul(wall, 0.8), { skip: { top: true } });
    b.wall([x0, 0.6, z1], 1, 0, x1 - x0, h - 0.6, wall, null, [0, Math.round((x1 - x0) / 4), 0, fl], fac);
    b.wall([x1, 0.6, z0], -1, 0, x1 - x0, h - 0.6, wall, null, [0, Math.round((x1 - x0) / 4), 0, fl], fac);
    b.wall([x1, 0.6, z1], 0, -1, z1 - z0, h - 0.6, wall, null, [0, Math.round((z1 - z0) / 4), 0, fl], fac);
    b.wall([x0, 0.6, z0], 0, 1, z1 - z0, h - 0.6, wall, null, [0, Math.round((z1 - z0) / 4), 0, fl], fac);
    b.quad([x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0], [0, 1, 0], VH.col(0x6b6e62), null, null, [0, 0, -1, seed || 3]);
    ctx.prop.box(x0 - 0.2, h, z0 - 0.2, x1 + 0.2, h + 0.5, z0 + 0.25, VH.colMul(wall, 0.75));
    ctx.prop.box(x0 - 0.2, h, z1 - 0.25, x1 + 0.2, h + 0.5, z1 + 0.2, VH.colMul(wall, 0.75));
    world.physics.addBox(x0, 0, z0, x1, h + 0.5, z1, 'building', F().ALL);
  }

  /** A stretch of perimeter wall with razor wire on top (split into chunk-sized pieces). */
  function wall(world, x0, z0, x1, z1) {
    const W = WALL;
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const a0 = alongX ? Math.min(x0, x1) : Math.min(z0, z1);
    const a1 = alongX ? Math.max(x0, x1) : Math.max(z0, z1);
    const fixed = alongX ? z0 : x0;
    const t = W.t / 2;
    const concrete = VH.col(0xb6b1a5);
    const coping = VH.col(0x8e8a80);
    const wire = VH.col(0x2f3234);
    for (let p = a0; p < a1; p += 48) {
      const q = Math.min(a1, p + 48);
      const r = alongX ? [p, fixed - t, q, fixed + t] : [fixed - t, p, fixed + t, q];
      const ctx = world.ctxAt((r[0] + r[2]) / 2, (r[1] + r[3]) / 2);
      ctx.concrete.box(r[0], 0, r[1], r[2], W.h, r[3], concrete);
      ctx.prop.box(r[0] - 0.05, W.h, r[1] - 0.05, r[2] + 0.05, W.h + 0.18, r[3] + 0.05, coping);
      // Wire coils: a tube and Y-arms every few metres.
      const wr = alongX ? [p, fixed - 0.18, q, fixed + 0.18] : [fixed - 0.18, p, fixed + 0.18, q];
      ctx.prop.box(wr[0], W.h + 0.55, wr[1], wr[2], W.h + 0.85, wr[3], wire);
      for (let s = p + 1.5; s < q; s += 3) {
        const x = alongX ? s : fixed;
        const z = alongX ? fixed : s;
        ctx.prop.box(x - 0.04, W.h + 0.18, z - 0.04, x + 0.04, W.h + 0.95, z + 0.04, wire);
      }
      // Panels: a joint every 4 m.
      for (let s = p + 4; s < q - 0.5; s += 4) {
        const x = alongX ? s : fixed;
        const z = alongX ? fixed : s;
        if (alongX) ctx.prop.box(x - 0.06, 0, z - t - 0.03, x + 0.06, W.h, z + t + 0.03, coping);
        else ctx.prop.box(x - t - 0.03, 0, z - 0.06, x + t + 0.03, W.h, z + 0.06, coping);
      }
    }
    if (alongX) world.physics.addBox(a0, 0, fixed - t, a1, W.h + 1, fixed + t, 'wall', F().ALL);
    else world.physics.addBox(fixed - t, 0, a0, fixed + t, W.h + 1, a1, 'wall', F().ALL);
  }

  /**
   * A watchtower: four legs, a platform with a parapet, a roof, a searchlight, and a steep steel
   * stair up to it from the compound side (boxed in down to the ground, rails both sides) that
   * comes up through a gap in the parapet.
   */
  function watchtower(world, x, z, side) {
    const ctx = world.ctxAt(x, z);
    const steel = VH.col(0x4d5444);
    const olive = VH.col(0x5d6b3c);
    const y = TOWER_Y;
    for (const [dx, dz] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) {
      ctx.prop.box(x + dx - 0.15, 0, z + dz - 0.15, x + dx + 0.15, y, z + dz + 0.15, steel);
      world.physics.addBox(x + dx - 0.15, 0, z + dz - 0.15, x + dx + 0.15, y, z + dz + 0.15, 'pole', F().ALL);
    }
    ctx.prop.box(x - 1.7, 3.6, z - 1.75, x + 1.7, 3.8, z - 1.6, steel);
    ctx.prop.box(x - 1.7, 3.6, z + 1.6, x + 1.7, 3.8, z + 1.75, steel);
    // Platform (soldiers stand on it), parapet and roof.
    ctx.prop.box(x - 2.2, y - 0.25, z - 2.2, x + 2.2, y, z + 2.2, olive, { bottom: true });
    world.physics.addBox(x - 2.2, y - 0.25, z - 2.2, x + 2.2, y, z + 2.2, 'platform', F().ALL);
    // The parapet, open over the stair's head on its side (ux, uz: from the tower out to the stair).
    const ux = side === 'e' ? 1 : side === 'w' ? -1 : 0, uz = side === 's' ? 1 : side === 'n' ? -1 : 0, gw = 0.62;
    const para = (x0, z0, x1, z1) => {
      ctx.prop.box(x0, y, z0, x1, y + 1.1, z1, olive);
      world.physics.addBox(x0, y, z0, x1, y + 1.1, z1, 'parapet', F().SOLID | F().CAMERA);
    };
    for (const [sd, a, b, c, d] of [['n', -2.2, -2.2, 2.2, -2.05], ['s', -2.2, 2.05, 2.2, 2.2], ['w', -2.2, -2.2, -2.05, 2.2], ['e', 2.05, -2.2, 2.2, 2.2]]) {
      if (sd !== side) para(x + a, z + b, x + c, z + d);
      else if (uz === 0) {
        para(x + a, z - 2.2, x + c, z - gw);
        para(x + a, z + gw, x + c, z + 2.2);
      } else {
        para(x - 2.2, z + b, x - gw, z + d);
        para(x + gw, z + b, x + 2.2, z + d);
      }
    }
    for (const [dx, dz] of [[-2.1, -2.1], [2.1, -2.1], [-2.1, 2.1], [2.1, 2.1]]) ctx.prop.box(x + dx - 0.06, y, z + dz - 0.06, x + dx + 0.06, y + 2.6, z + dz + 0.06, steel);
    ctx.prop.box(x - 2.6, y + 2.6, z - 2.6, x + 2.6, y + 2.85, z + 2.6, olive, { bottom: true });
    // The stair: 50 degrees, steps drawn solid to the ground (its collider is the same wedge), a
    // handrail each side solid from the ground up to the rail (under the rail it is inside the stair).
    const run = (y - KERB) / Math.tan((50 * Math.PI) / 180), sw = 1.2;
    const fx = x + ux * (2.2 + run), fz = z + uz * (2.2 + run);
    const dir = { e: 'w', w: 'e', s: 'n', n: 's' }[side], yaw = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[dir];
    VH.WNKit.stairs(world, ctx.prop, fx, fz, dir, run, sw, 0, y, 0x4d5444, { rails: false, tag: 'metal' });
    for (const s2 of [-1, 1]) {
      const ox = -uz * s2 * (sw / 2 - 0.05), oz = ux * s2 * (sw / 2 - 0.05);
      VH.WNKit.beam(ctx.prop, fx + ox, 1.0, fz + oz, x + ux * 2.2 + ox, y + 1.0, z + uz * 2.2 + oz, 0.05, steel);
      for (let k = 0; k <= 4; k++) {
        const t = k / 4, px = fx - ux * run * t + ox, pz = fz - uz * run * t + oz, py = y * t;
        ctx.prop.box(px - 0.035, py, pz - 0.035, px + 0.035, py + 1.0, pz + 0.035, steel);
      }
      world.physics.addRamp(x + ux * (2.2 + run / 2) + ox, z + uz * (2.2 + run / 2) + oz, 0.05, run / 2, yaw, 0, 1.0, y + 1.0, 'railing', F().SOLID);
    }
    ctx.screen.box(x - 0.35, y + 1.3, z - 0.35, x + 0.35, y + 1.7, z + 0.35, VH.col(0xf4f7ff, 1.8));
  }

  function helipad(world, h) {
    pave(world, h.x - 12, h.z - 12, h.x + 12, h.z + 12, 0x9a9890, 0.016);
    const w = 0xf4f4ef;
    mark(world, h.x - 3.4, h.z - 4.5, h.x - 2.2, h.z + 4.5, w, 0.024);
    mark(world, h.x + 2.2, h.z - 4.5, h.x + 3.4, h.z + 4.5, w, 0.024);
    mark(world, h.x - 2.2, h.z - 0.6, h.x + 2.2, h.z + 0.6, w, 0.024);
    mark(world, h.x - 10, h.z - 10, h.x + 10, h.z - 9.4, 0xe0b12e, 0.024);
    mark(world, h.x - 10, h.z + 9.4, h.x + 10, h.z + 10, 0xe0b12e, 0.024);
    mark(world, h.x - 10, h.z - 9.4, h.x - 9.4, h.z + 9.4, 0xe0b12e, 0.024);
    mark(world, h.x + 9.4, h.z - 9.4, h.x + 10, h.z + 9.4, 0xe0b12e, 0.024);
    const ctx = world.ctxAt(h.x, h.z);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const x = h.x + Math.cos(a) * 11;
      const z = h.z + Math.sin(a) * 11;
      ctx.screen.box(x - 0.12, 0.05, z - 0.12, x + 0.12, 0.25, z + 0.12, VH.col(0x8dff9c, 2.2));
    }
  }

  /** Sandbags in a horseshoe. */
  function sandbags(world, x, z, yaw) {
    const ctx = world.ctxAt(x, z);
    const c = VH.col(0xa8956a);
    const s = Math.sin(yaw);
    const k = Math.cos(yaw);
    for (const [lx, lz, hx, hz] of [[0, 1.6, 2.2, 0.45], [-2.2, 0.4, 0.45, 1.6], [2.2, 0.4, 0.45, 1.6]]) {
      const cx = x + lx * k + lz * s;
      const cz = z - lx * s + lz * k;
      ctx.propMatte.orientedBox(cx, cz, hx, hz, yaw, 0, 1.1, c);
      world.physics.addOrientedBox(cx, cz, hx, hz, yaw, 0, 1.1, 'sandbags', F().ALL);
    }
  }

  function crates(world, x, z, n, seed) {
    const ctx = world.ctxAt(x, z);
    const rng = new VH.RNG('fortcrates' + seed);
    for (let i = 0; i < n; i++) {
      const cx = x + (i % 3) * 1.6;
      const cz = z + Math.floor(i / 3) * 1.6;
      const h = rng.chance(0.4) ? 2.4 : 1.2;
      ctx.propMatte.box(cx - 0.7, 0, cz - 0.7, cx + 0.7, h, cz + 0.7, VH.col(rng.chance(0.5) ? 0x5d6b3c : 0x6b6545));
      ctx.prop.box(cx - 0.72, 0.5, cz - 0.72, cx + 0.72, 0.6, cz + 0.72, VH.col(0x3a3d36));
      world.physics.addBox(cx - 0.7, 0, cz - 0.7, cx + 0.7, h, cz + 0.7, 'crate', F().ALL);
    }
  }

  function floodMast(world, x, z, radius) {
    const ctx = world.ctxAt(x, z);
    ctx.prop.box(x - 0.18, 0, z - 0.18, x + 0.18, 15, z + 0.18, VH.col(0x6f7468));
    ctx.prop.box(x - 1.3, 14.6, z - 0.35, x + 1.3, 15.4, z + 0.35, VH.col(0x2b2f36));
    ctx.screen.box(x - 1.15, 14.45, z - 0.25, x + 1.15, 14.62, z + 0.25, VH.col(0xf4f7ff, 2.4));
    world.physics.addBox(x - 0.2, 0, z - 0.2, x + 0.2, 15, z + 0.2, 'pole', F().ALL);
    (world.floodlights || (world.floodlights = [])).push({ x, z, r: radius, y: 0.03 });
  }

  // ----------------------------------------------- the grounds (4.0 fill)
  // The open grass inside the walls holds the rest of an army base now
  // (Fort._grounds): a firing range, an assault course, a reviewing stand
  // and flags on the parade ground, a water tower you can climb, earth-
  // covered stores, vehicle sheds, a workshop and wash, a cookhouse, a gym
  // and courts, a medical centre, a field camp, a helicopter hangar, the
  // crash-rescue shed by the airstrip, a fuel point, a perimeter track, and
  // outside the gate a visitors' car park and a memorial garden with a tank
  // on a plinth. All of it is merged into the chunk builders and solid;
  // nothing stands on the gate road, the roads, the airstrip, the helipads,
  // the motor pool or the soldiers' beats (Fort._posts).
  const WNK = () => VH.WNKit;
  const TNK = () => VH.TownKit;
  const CNK = () => VH.CountryKit;
  const SGK = () => VH.SGKit;
  const SKT = () => VH.SouthKit;
  const OLIVE = 0x4b5320;
  const SAND = 0xa8956a;
  // Ground paint: [surface, colour, brightness] (as VH.CountryKit's ground).
  const GROUNDS = {
    track: ['asphaltTop', 0x9a8466, 4.4], dirt: ['asphaltTop', 0xa4865c, 4.5], mud: ['asphaltTop', 0x6b4f35, 4.5],
    gravel: ['marks', 0x9c9486, 1], sand: ['marks', 0xc9b07a, 1], lawn: ['grassTop', 0xf0f4e0, 1], lawn2: ['grassTop', 0xd2e2b8, 1],
    turf: ['grassTop', 0xb8e6a0, 1.1], court: ['asphaltTop', 0x3f6f8f, 2.6], tartan: ['asphaltTop', 0xb0503a, 3.2],
    courtGreen: ['asphaltTop', 0x3a7a4a, 2.6],
    // (Flat paint on the markings surface, which most chunks have already: a garden's tennis court costs no draw call.)
    courtM: ['marks', 0x3f6f8f, 1], courtGreenM: ['marks', 0x3a7a4a, 1],
  };

  /** Flat ground paint (a dirt track, a lawn, a court) a hair over the grass, cut on the chunk grid. The ground is the collider. */
  function ground(world, x0, z0, x1, z1, kind, y) {
    const g = GROUNDS[kind] || GROUNDS.dirt;
    const col = VH.col(g[1], g[2]);
    WNK().tiles(world, x0, z0, x1, z1, (a, b, c, d, ctx) => ctx[g[0]].topRect(a, b, c, d, y || (g[0] === 'marks' ? 0.018 : 0.013), col, 6));
  }

  /**
   * Paint the boards (VH.SGKit) into their atlases and keep the meshes this
   * made in world.dressingBoards: VH.BayBoats hides them beyond 380 m (small
   * signs can't be read from there, and each is a draw call).
   */
  function flushBoards(world) {
    const K = SGK();
    if (!K) return;
    const old = new Set();
    for (const c of world.chunks.values()) for (const m of c.group.children) if (/^boards /.test(m.name)) old.add(m);
    K.flushBoards(world);
    const mine = world.dressingBoards || (world.dressingBoards = []);
    for (const c of world.chunks.values()) {
      for (const m of c.group.children) {
        if (!/^boards /.test(m.name) || old.has(m)) continue;
        const sp = m.geometry.boundingSphere;
        mine.push({ mesh: m, x: sp.center.x, z: sp.center.z, r: sp.radius });
      }
    }
  }

  /** An oriented box drawn into a surface and made solid. */
  function obox(world, surf, cx, cz, hx, hz, yaw, y0, y1, hex, tag, flags) {
    surf.orientedBox(cx, cz, hx, hz, yaw, y0, y1, Array.isArray(hex) ? hex : VH.col(hex));
    world.physics.addOrientedBox(cx, cz, hx, hz, yaw, Math.min(0, y0), y1, tag || 'metal', flags === undefined ? F().ALL : flags);
  }

  /** A small sign painted into its chunk's board atlas (VH.SGKit: one draw call a chunk); on posts if `posts`. */
  function board(world, x, y, z, yaw, w, h, lines, style, posts) {
    const K = SGK();
    if (!K) return;
    const spec = { x, y, z, yaw, w, h, lines, style: style || 'info' };
    if (posts) K.postBoard(world, spec);
    else K.board(world, spec);
  }

  /** An army jeep (a soft-top utility truck), nose along yaw, solid. */
  function jeep(world, x, z, yaw, hex) {
    const ctx = world.ctxAt(x, z);
    const s = ctx.detail;
    const fr = CNK().frame(x, z, yaw);
    const body = VH.col(hex || OLIVE);
    const dark = VH.col(0x23261f);
    const ob = (f, r, hf, hr, y0, y1, c) => {
      const [px, pz] = fr(f, r);
      s.orientedBox(px, pz, hr, hf, yaw, y0, y1, c);
    };
    ob(0, 0, 2.1, 0.92, 0.45, 1.1, body); // the body
    ob(1.4, 0, 0.7, 0.9, 1.1, 1.22, VH.colMul(body, 0.9)); // the bonnet
    ob(0.62, 0, 0.05, 0.9, 1.1, 1.75, VH.col(0x1d2832)); // the windscreen
    ob(-0.75, 0, 1.35, 0.94, 1.1, 1.95, VH.col(0x6b6545)); // the canvas top
    ob(2.12, 0, 0.06, 0.95, 0.4, 0.62, dark); // the bumper
    ob(-2.2, 0, 0.12, 0.42, 0.6, 1.4, dark); // the spare wheel
    for (const r of [-0.62, 0.62]) {
      const [px, pz] = fr(2.11, r);
      ctx.screen.orientedBox(px, pz, 0.14, 0.03, yaw, 0.85, 1.0, VH.col(0xfff4dc, 1.2));
    }
    for (const f of [-1.35, 1.35]) for (const r of [-0.86, 0.86]) {
      const [px, pz] = fr(f, r);
      CNK().wheel(s, px, 0.42, pz, 0.42, 0.3, yaw, 0x17181a);
    }
    world.physics.addOrientedBox(x, z, 0.98, 2.25, yaw, 0, 1.95, 'vehicle', F().ALL);
  }

  /** A three-axle army lorry with a canvas tilt over the back (TownKit's lorry is a road haulier); tilt: false (none) or a colour. */
  function armyLorry(world, x, z, yaw, hex, tilt) {
    const ctx = world.ctxAt(x, z);
    const s = ctx.detail;
    const fr = CNK().frame(x, z, yaw);
    const body = VH.col(hex || OLIVE);
    const dark = VH.col(0x23261f);
    const ob = (f, r, hf, hr, y0, y1, c, surf) => {
      const [px, pz] = fr(f, r);
      (surf || s).orientedBox(px, pz, hr, hf, yaw, y0, y1, c);
    };
    ob(0, 0, 3.6, 0.55, 0.55, 0.95, dark); // the chassis
    ob(2.75, 0, 0.95, 1.2, 0.95, 2.9, body); // the cab
    ob(3.72, 0, 0.04, 1.05, 1.95, 2.65, VH.col(0x1d2832)); // the windscreen
    ob(-1.0, 0, 2.6, 1.25, 0.95, 1.75, body); // the load bed
    if (tilt !== false) ob(-1.0, 0, 2.55, 1.22, 1.75, 3.25, VH.col(typeof tilt === 'number' ? tilt : 0x5f6140)); // the canvas tilt (or a tender's body)
    for (const f of [2.8, -1.1, -2.6]) for (const r of [-1.0, 1.0]) {
      const [px, pz] = fr(f, r);
      CNK().wheel(s, px, 0.55, pz, 0.55, 0.42, yaw, 0x17181a);
    }
    world.physics.addOrientedBox(x, z, 1.28, 3.75, yaw, 0, tilt !== false ? 3.25 : 2.9, 'vehicle', F().ALL);
  }

  /**
   * A shed open along one side (`side` 'n' | 's' | 'e' | 'w'): walls on the
   * other three, piers between `bays` bays along the open side, a lintel,
   * a flat roof with strip lights under it. You walk (or drive) in.
   */
  function bayShed(world, x0, z0, x1, z1, h, side, bays, o) {
    o = o || {};
    const ctx = world.ctxAt((x0 + x1) / 2, (z0 + z1) / 2);
    const t = 0.3;
    const W = (a, b, c, d, y0, y1) => solid(world, ctx.concrete, a, y0 || 0, b, c, y1 || h, d, o.wall || 0xa9a48f, null, 'building');
    if (side !== 'n') W(x0, z0, x1, z0 + t);
    if (side !== 's') W(x0, z1 - t, x1, z1);
    if (side !== 'w') W(x0, z0, x0 + t, z1);
    if (side !== 'e') W(x1 - t, z0, x1, z1);
    const along = side === 'n' || side === 's';
    const a0 = along ? x0 : z0;
    const a1 = along ? x1 : z1;
    const edge = side === 'n' ? z0 : side === 's' ? z1 : side === 'w' ? x0 : x1;
    const inward = side === 'n' || side === 'w' ? 1 : -1;
    const lintel = h - 0.9;
    for (let i = 0; i <= bays; i++) {
      const a = a0 + ((a1 - a0) * i) / bays;
      const p0 = Math.max(a0, a - 0.3);
      const p1 = Math.min(a1, a + 0.3);
      const e0 = Math.min(edge, edge + inward * 0.6);
      const e1 = Math.max(edge, edge + inward * 0.6);
      if (along) W(p0, e0, p1, e1);
      else W(e0, p0, e1, p1);
    }
    // The lintel and the roof are in the air: their colliders start where they are drawn.
    const e0 = Math.min(edge, edge + inward * 0.6), e1 = Math.max(edge, edge + inward * 0.6);
    if (along) SKT().air(world, ctx.concrete, x0, lintel, e0, x1, h, e1, o.wall || 0xa9a48f, 'building');
    else SKT().air(world, ctx.concrete, e0, lintel, z0, e1, h, z1, o.wall || 0xa9a48f, 'building');
    SKT().air(world, ctx.prop, x0 - 0.3, h, z0 - 0.3, x1 + 0.3, h + 0.35, z1 + 0.3, o.roof || 0x5d6b3c, 'building');
    ctx.interior.topRect(x0 + t, z0 + t, x1 - t, z1 - t, 0.03, VH.col(0x9a978d));
    // Bay lines on the floor and a strip light over each bay.
    for (let i = 0; i < bays; i++) {
      const a = a0 + ((a1 - a0) * (i + 0.5)) / bays;
      const c0 = along ? z0 + 1.5 : x0 + 1.5;
      const c1 = along ? z1 - 1.5 : x1 - 1.5;
      if (along) ctx.screen.box(a - 0.09, h - 0.08, c0, a + 0.09, h - 0.02, c1, VH.col(0xfff6e0, 1.2), { bottom: true });
      else ctx.screen.box(c0, h - 0.08, a - 0.09, c1, h - 0.02, a + 0.09, VH.col(0xfff6e0, 1.2), { bottom: true });
      if (i > 0) {
        const b = a0 + ((a1 - a0) * i) / bays;
        if (along) mark(world, b - 0.08, z0 + 1, b + 0.08, z1 - 1, 0xe0b12e, 0.04);
        else mark(world, x0 + 1, b - 0.08, x1 - 1, b + 0.08, 0xe0b12e, 0.04);
      }
    }
    return ctx;
  }

  /**
   * A low building with windows, the fort's way (block()), its door painted on
   * the `door` side at `at`; or, `walk`, a room you go into by that door
   * (VH.TownKit's cabin) with a desk along the far wall and a bench.
   */
  function hut(world, x0, z0, x1, z1, h, color, door, at, seed, walk) {
    const ctx = world.ctxAt((x0 + x1) / 2, (z0 + z1) / 2);
    const dk = VH.col(0x3a3d36);
    const c = at === undefined ? ((door === 'n' || door === 's') ? (x0 + x1) / 2 : (z0 + z1) / 2) : at;
    if (walk && door) {
      TNK().cabin(world, { x0, z0, x1, z1 }, door, { y0: 0, h: Math.min(h, 3.6), wall: color, roof: 0x5d6b3c, trim: 0x3a3d36, at: c, door: 1.6 });
      // The desk faces the door from the far wall; the bench is along a side wall.
      const far = { n: [c - 1.3, z1 - 1.05, c + 1.3, z1 - 0.2], s: [c - 1.3, z0 + 0.2, c + 1.3, z0 + 1.05], e: [x0 + 0.2, c - 1.3, x0 + 1.05, c + 1.3], w: [x1 - 1.05, c - 1.3, x1 - 0.2, c + 1.3] }[door];
      solid(world, ctx.wood, far[0], 0, far[1], far[2], 0.85, far[3], 0x6b4e33, null, 'wood');
      const side = door === 'n' || door === 's' ? [x0 + 0.2, (z0 + z1) / 2 - 1.4, x0 + 0.65, (z0 + z1) / 2 + 1.4] : [(x0 + x1) / 2 - 1.4, z0 + 0.2, (x0 + x1) / 2 + 1.4, z0 + 0.65];
      solid(world, ctx.wood, side[0], 0, side[1], side[2], 0.45, side[3], 0x8a6a48, null, 'wood');
    } else {
      block(world, x0, z0, x1, z1, h, color, Math.max(1, Math.round(h / 3.2)), seed);
      if (door === 's') ctx.prop.box(c - 0.8, 0, z1, c + 0.8, 2.2, z1 + 0.06, dk);
      else if (door === 'n') ctx.prop.box(c - 0.8, 0, z0 - 0.06, c + 0.8, 2.2, z0, dk);
      else if (door === 'e') ctx.prop.box(x1, 0, c - 0.8, x1 + 0.06, 2.2, c + 0.8, dk);
      else if (door === 'w') ctx.prop.box(x0 - 0.06, 0, c - 0.8, x0, 2.2, c + 0.8, dk);
    }
    if (door) {
      // A canopy over the door and a lamp.
      const cz = door === 's' ? z1 : door === 'n' ? z0 : null;
      const cx = door === 'e' ? x1 : door === 'w' ? x0 : null;
      if (cz !== null) ctx.prop.box(c - 1.3, 2.5, Math.min(cz, cz + (door === 's' ? 1.2 : -1.2)), c + 1.3, 2.62, Math.max(cz, cz + (door === 's' ? 1.2 : -1.2)), VH.col(0x5d6b3c), { bottom: true });
      if (cx !== null) ctx.prop.box(Math.min(cx, cx + (door === 'e' ? 1.2 : -1.2)), 2.5, c - 1.3, Math.max(cx, cx + (door === 'e' ? 1.2 : -1.2)), 2.62, c + 1.3, VH.col(0x5d6b3c), { bottom: true });
    }
  }

  /**
   * An earth-covered store (an igloo): a concrete headwall with steel doors
   * facing north (-z) at z0, the grassed mound behind it to z1.
   */
  function magazine(world, x0, z0, x1, z1, label) {
    const ctx = world.ctxAt((x0 + x1) / 2, (z0 + z1) / 2);
    const earth = VH.col(0x5f7a3a);
    const cx = (x0 + x1) / 2;
    ctx.propMatte.box(x0, 0, z0 + 1, x1, 2.2, z1, earth);
    WNK().gable(ctx.propMatte, x0, z0 + 1, x1, z1, 2.2, 2.4, 'z', 0x5f7a3a, 0x5f7a3a);
    ctx.concrete.box(x0 - 1.4, 0, z0, x1 + 1.4, 4.0, z0 + 1, VH.col(0xb6b1a5));
    ctx.prop.box(x0 - 1.5, 4.0, z0 - 0.1, x1 + 1.5, 4.25, z0 + 1.1, VH.col(0x8e8a80));
    ctx.prop.box(cx - 1.9, 0, z0 - 0.06, cx + 1.9, 3.1, z0, VH.col(0x3c4a2e));
    ctx.prop.box(cx - 0.03, 0.1, z0 - 0.08, cx + 0.03, 3.0, z0 - 0.05, VH.col(0x23261f));
    world.physics.addBox(x0 - 1.4, 0, z0, x1 + 1.4, 4.25, z1, 'building', F().ALL);
    // The ends of the headwall step down into the bank.
    board(world, cx, 3.45, z0 - 0.08, Math.PI, 2.4, 0.6, [label], 'info');
    ctx.screen.box(cx - 0.25, 3.2, z0 - 0.16, cx + 0.25, 3.32, z0 - 0.04, VH.col(0xfff1d8, 1.6));
  }

  /** A big olive frame tent (ridge along `axis`), its door at the low end of the other axis. Solid. */
  function tent(world, x0, z0, x1, z1, axis, door) {
    const ctx = world.ctxAt((x0 + x1) / 2, (z0 + z1) / 2);
    const canvas = 0x5f6140;
    ctx.propMatte.box(x0, 0, z0, x1, 1.8, z1, VH.col(canvas));
    WNK().gable(ctx.propMatte, x0, z0, x1, z1, 1.8, 1.5, axis, canvas, canvas);
    world.physics.addBox(x0, 0, z0, x1, 3.3, z1, 'canvas', F().ALL);
    world.physics.addBox(x0 - 0.4, 1.3, z0 - 0.4, x1 + 0.4, 3.3, z1 + 0.4, 'canvas', F().ALL); // the roof's overhang
    const dk = VH.col(0x2f3122);
    if (door === 'n') ctx.prop.box((x0 + x1) / 2 - 0.9, 0, z0 - 0.04, (x0 + x1) / 2 + 0.9, 2.0, z0, dk);
    else if (door === 's') ctx.prop.box((x0 + x1) / 2 - 0.9, 0, z1, (x0 + x1) / 2 + 0.9, 2.0, z1 + 0.04, dk);
    else if (door === 'w') ctx.prop.box(x0 - 0.04, 0, (z0 + z1) / 2 - 0.9, x0, 2.0, (z0 + z1) / 2 + 0.9, dk);
    else ctx.prop.box(x1, 0, (z0 + z1) / 2 - 0.9, x1 + 0.04, 2.0, (z0 + z1) / 2 + 0.9, dk);
    // Guy ropes' pegs along the long sides (knee-low).
    const d = ctx.detail;
    if (axis === 'x') for (let x = x0 + 1; x < x1; x += 2.5) for (const z of [z0 - 0.9, z1 + 0.9]) d.box(x - 0.04, 0, z - 0.04, x + 0.04, 0.3, z + 0.04, VH.col(0x3a3d36)); // solidity: passable (tent pegs, ankle-high)
    if (axis === 'z') for (let z = z0 + 1; z < z1; z += 2.5) for (const x of [x0 - 0.9, x1 + 0.9]) d.box(x - 0.04, 0, z - 0.04, x + 0.04, 0.3, z + 0.04, VH.col(0x3a3d36)); // solidity: passable (tent pegs, ankle-high)
  }

  /** A straight sandbag wall, `h` high, with courses drawn on it. */
  function bagWall(world, x0, z0, x1, z1, h) {
    const ctx = world.ctxAt((x0 + x1) / 2, (z0 + z1) / 2);
    const H = h || 1.1;
    ctx.propMatte.box(x0, 0, z0, x1, H, z1, VH.col(SAND));
    for (let y = 0.28; y < H - 0.1; y += 0.28) ctx.detailMatte.box(x0 - 0.02, y, z0 - 0.02, x1 + 0.02, y + 0.04, z1 + 0.02, VH.col(0x8c7a54));
    world.physics.addBox(x0, 0, z0, x1, H, z1, 'sandbags', F().ALL);
  }

  /** A lattice radio mast with aerials and a red beacon on top. */
  function radioMast(world, x, z, h) {
    const ctx = world.ctxAt(x, z);
    const steel = VH.col(0xb8bcc0);
    const red = VH.col(0xc8402e);
    const WN = WNK();
    const leg = (i, y) => {
      const r = 1.1 - (0.8 * y) / h;
      const a = (i / 3) * Math.PI * 2 + 0.3;
      return [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    };
    for (let i = 0; i < 3; i++) {
      const p = leg(i, 0);
      const q = leg(i, h);
      WN.beam(ctx.prop, p[0], 0, p[2], q[0], h, q[2], 0.12, i === 0 ? steel : steel);
    }
    for (let y = 3; y < h; y += 3) {
      for (let i = 0; i < 3; i++) {
        const a = leg(i, y - 3);
        const b = leg((i + 1) % 3, y);
        WN.beam(ctx.prop, a[0], a[1], a[2], b[0], b[1], b[2], 0.05, (y / 3) % 2 ? red : steel);
        const c = leg(i, y);
        WN.beam(ctx.prop, c[0], y, c[2], b[0], y, b[2], 0.05, steel);
      }
    }
    for (const [dx, dz, yy] of [[0.6, 0, h - 3], [-0.4, 0.4, h - 6]]) ctx.prop.box(x + dx - 0.25, yy - 0.8, z + dz - 0.25, x + dx + 0.25, yy + 0.8, z + dz + 0.25, VH.col(0xeef0f2));
    ctx.prop.box(x - 0.04, h, z - 0.04, x + 0.04, h + 3, z + 0.04, steel);
    ctx.concrete.box(x - 1.5, 0, z - 1.5, x + 1.5, 0.4, z + 1.5, VH.col(0xb6b1a5));
    world.physics.addBox(x - 1.5, 0, z - 1.5, x + 1.5, Math.min(h, 12), z + 1.5, 'metal', F().ALL);
    world.beacons.push({ x, y: h + 3.2, z });
  }

  /** A basketball hoop on a post at (x, z), the board facing yaw. */
  function hoop(world, x, z, yaw) {
    const ctx = world.ctxAt(x, z);
    const fr = CNK().frame(x, z, yaw);
    const grey = VH.col(0x5a5f66);
    ctx.prop.box(x - 0.09, 0, z - 0.09, x + 0.09, 3.3, z + 0.09, grey);
    world.physics.addBox(x - 0.12, 0, z - 0.12, x + 0.12, 3.3, z + 0.12, 'pole', F().SOLID | F().SHOTS);
    const [bx, bz] = fr(0.9, 0);
    ctx.prop.orientedBox(bx, bz, 0.9, 0.03, yaw, 2.9, 3.95, VH.col(0xf4f4ef));
    const [ax, az] = fr(0.45, 0);
    ctx.prop.orientedBox(ax, az, 0.06, 0.45, yaw, 3.1, 3.2, grey);
    const [rx, rz] = fr(1.18, 0);
    ctx.prop.cylinder(rx, 3.05, rz, 0.23, 0.23, 0.03, 10, VH.col(0xe06a1a), false);
  }

  /** A football goal centred at (x, z), its mouth facing yaw, `w` wide. */
  function goal(world, x, z, yaw, w) {
    const ctx = world.ctxAt(x, z);
    const fr = CNK().frame(x, z, yaw);
    const white = VH.col(0xf4f4ef);
    for (const r of [-w / 2, w / 2]) {
      const [px, pz] = fr(0, r);
      ctx.prop.box(px - 0.06, 0, pz - 0.06, px + 0.06, 2.44, pz + 0.06, white);
      world.physics.addBox(px - 0.08, 0, pz - 0.08, px + 0.08, 2.44, pz + 0.08, 'pole', F().SOLID | F().SHOTS);
    }
    const [cx, cz] = fr(0, 0);
    ctx.prop.orientedBox(cx, cz, w / 2 + 0.06, 0.06, yaw, 2.38, 2.5, white);
    // The net: a back and two sides, solid (the ball would stay in; Jay does).
    const [nx, nz] = fr(-1.6, 0);
    obox(world, ctx.detailMatte, nx, nz, w / 2, 0.02, yaw, 0, 2.0, 0xd8dcdf, 'fence', F().SOLID);
    for (const r of [-w / 2, w / 2]) {
      const [sx, sz] = fr(-0.8, r);
      obox(world, ctx.detailMatte, sx, sz, 0.02, 0.8, yaw, 0, 2.2, 0xd8dcdf, 'fence', F().SOLID);
    }
  }

  /** A gate guardian: an old battle tank on a plinth (scenery, solid), its gun along yaw. */
  function guardianTank(world, x, z, yaw) {
    const ctx = world.ctxAt(x, z);
    const fr = CNK().frame(x, z, yaw);
    const hull = VH.col(0x56603a);
    const dark = VH.col(0x2a2c24);
    ctx.concrete.orientedBox(x, z, 2.4, 4.4, yaw, 0, 1.0, VH.col(0xc9c4b6));
    ctx.prop.orientedBox(x, z, 2.5, 4.5, yaw, 0.95, 1.05, VH.col(0x9a968a));
    const ob = (f, r, hf, hr, y0, y1, c) => {
      const [px, pz] = fr(f, r);
      ctx.prop.orientedBox(px, pz, hr, hf, yaw, y0, y1, c);
    };
    for (const r of [-1.45, 1.45]) ob(0, r, 3.6, 0.45, 1.05, 1.95, dark); // tracks
    ob(0, 0, 3.4, 1.0, 1.3, 2.3, hull); // hull
    ob(3.2, 0, 0.35, 1.0, 1.3, 2.0, hull); // glacis
    ob(-0.3, 0, 1.5, 1.2, 2.3, 2.95, hull); // turret
    ob(-1.9, 0, 0.3, 0.9, 2.35, 2.85, VH.colMul(hull, 0.85)); // bustle
    const [gx, gz] = fr(1.25, 0);
    const [tx, tz] = fr(5.4, 0);
    WNK().beam(ctx.prop, gx, 2.62, gz, tx, 2.72, tz, 0.2, hull);
    for (const f of [-2.6, -1.3, 0, 1.3, 2.6]) for (const r of [-1.45, 1.45]) {
      const [px, pz] = fr(f, r);
      CNK().wheel(ctx.prop, px, 1.45, pz, 0.38, 0.92, yaw, 0x3a3d32);
    }
    world.physics.addOrientedBox(x, z, 2.5, 4.5, yaw, 0, 2.95, 'metal', F().ALL);
  }

  /** A flagpole with a still flag (the parade's flags wave: Fort._buildAnimated). */
  function flagpole(world, x, z, h) {
    const ctx = world.ctxAt(x, z);
    ctx.prop.box(x - 0.08, 0, z - 0.08, x + 0.08, h, z + 0.08, VH.col(0xd8dcdf));
    ctx.prop.cylinder(x, h, z, 0.14, 0.14, 0.14, 8, VH.col(0xd8b04a), true);
    ctx.concrete.box(x - 0.5, 0, z - 0.5, x + 0.5, 0.25, z + 0.5, VH.col(0xb6b1a5));
    world.physics.addBox(x - 0.5, 0, z - 0.5, x + 0.5, 0.25, z + 0.5, 'kerb', F().ALL);
    world.physics.addBox(x - 0.11, 0, z - 0.11, x + 0.11, h, z + 0.11, 'pole', F().ALL);
  }

  /** The grounds' parts, for the airport's infield (airfield.js) and the Crestline gardens (outskirts.js): ground level is y 0. */
  VH.GroundsKit = { ground, obox, board, flushBoards, jeep, armyLorry, bayShed, hut, magazine, tent, bagWall, radioMast, hoop, goal, guardianTank, flagpole, crates, sandbags };

  // ------------------------------------------------------------ soldiers
  const ARMY_LOOK = { hair: 0x16110d, top: 0x4b5320, trim: 0x4b5320, shirt: 0x3f4a26, bottom: 0x3d4a2a, shoes: 0x1a1a14, cap: true, longHair: false, height: 1.0, build: 1.1 };

  /**
   * A soldier: walks a beat (or holds a post) until the alarm, then fights
   * like any armed enemy. Made on first use (combat.js loads after this file).
   */
  let SoldierBrain = null;
  function soldierBrain() {
    if (SoldierBrain) return SoldierBrain;
    SoldierBrain = class extends VH.CombatBrain {
    constructor(combat, opts, fort, post) {
      super(combat, opts);
      this.fort = fort;
      this.route = post.route || null;
      this.hold = !!post.hold;
      this.wp = 0;
      this.home = { x: post.x, z: post.z, heading: post.heading || 0 };
      this._pause = 0;
    }

    update(a, dt) {
      super.update(a, dt);
      if (a.dead || this.state !== 'idle') return;
      if (this.route) this._walk(a, dt);
      else a.heading = dampAngle(a.heading, this.home.heading, 2, dt);
    }

    _walk(a, dt) {
      if (this._pause > 0) {
        this._pause -= dt;
        return;
      }
      const p = this.route[this.wp];
      const dx = p[0] - a.pos.x;
      const dz = p[1] - a.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 1) {
        this.wp = (this.wp + 1) % this.route.length;
        this._pause = 1 + Math.random() * 3;
        return;
      }
      a.heading = dampAngle(a.heading, Math.atan2(dx, dz), 5, dt);
      a.moveSpeed = 1.45;
    }

    _chooseMove(a, d, w) {
      // Snipers in the towers stay up there.
      if (this.hold) {
        this._goal = null;
        return;
      }
      super._chooseMove(a, d, w);
    }

    expired() {
      return false; // the fort removes its own
    }
    };
    return SoldierBrain;
  }

  // ================================================================ fort
  class Fort {
    static build(world, layout) {
      const W = WALL;
      const data = { wall: W, gate: GATE, strip: STRIP, roadX: ROAD_X, parade: PARADE, motor: MOTOR, helipads: HELIPADS, hq: HQ, barracks: BARRACKS, towers: TOWERS, fuel: FUEL, radar: RADAR };
      layout.fort = data;
      // Grounds: the airstrip, roads, the parade ground, the motor pool.
      asphalt(world, STRIP.x - STRIP.w / 2, STRIP.z0, STRIP.x + STRIP.w / 2, STRIP.z1, 0x868686);
      for (let z = STRIP.z0 + 40; z < STRIP.z1 - 40; z += 40) mark(world, STRIP.x - 0.4, z, STRIP.x + 0.4, z + 22, 0xf4f4ef);
      mark(world, STRIP.x - STRIP.w / 2 + 1, STRIP.z0, STRIP.x - STRIP.w / 2 + 1.7, STRIP.z1, 0xf4f4ef);
      mark(world, STRIP.x + STRIP.w / 2 - 1.7, STRIP.z0, STRIP.x + STRIP.w / 2 - 1, STRIP.z1, 0xf4f4ef);
      for (const [z, d] of [[STRIP.z0, 1], [STRIP.z1, -1]]) {
        for (let i = 0; i < 8; i++) mark(world, STRIP.x - 16 + i * 4.2, z + d * 6, STRIP.x - 14 + i * 4.2, z + d * 28, 0xf4f4ef);
      }
      for (let z = STRIP.z0; z <= STRIP.z1; z += 60) for (const x of [STRIP.x - STRIP.w / 2 - 1.2, STRIP.x + STRIP.w / 2 + 1.2]) {
        world.ctxAt(x, z).screen.box(x - 0.12, 0.1, z - 0.12, x + 0.12, 0.3, z + 0.12, VH.col(0xfff4dc, 2.2));
      }
      asphalt(world, WALL.x1 - 10, GATE.z0, WALL.x1 + 22, GATE.z1, 0x8a8a8a); // the gate apron
      asphalt(world, PARADE.x1, GATE.z0 + 1, WALL.x1 - 10, GATE.z1 - 1, 0x8a8a8a);
      asphalt(world, ROAD_X - 6, -370, ROAD_X + 6, 370, 0x8a8a8a);
      asphalt(world, STRIP.x + STRIP.w / 2, 240, ROAD_X - 6, 256, 0x8a8a8a); // taxiway to the strip
      asphalt(world, STRIP.x + STRIP.w / 2, -296, ROAD_X - 6, -284, 0x8a8a8a);
      asphalt(world, ROAD_X + 6, -296, HELIPADS[0].x - 12, -284, 0x8a8a8a);
      pave(world, PARADE.x0, PARADE.z0, PARADE.x1, PARADE.z1, 0xb3b0a6);
      for (let x = PARADE.x0 + 10; x < PARADE.x1 - 5; x += 10) mark(world, x, PARADE.z0 + 4, x + 0.3, PARADE.z1 - 4, 0xe9e6dc);
      pave(world, ROAD_X + 6, MOTOR.z0, MOTOR.x1, MOTOR.z1, 0xa7a49b);
      pave(world, ROAD_X + 6, HQ.z0 - 8, HQ.x1 + 6, HQ.z1 + 30, 0xaeaba2, 0.014);
      for (const h of HELIPADS) helipad(world, h);
      // Walls, the gate and its towers.
      wall(world, W.x0, W.z0, W.x1, W.z0);
      wall(world, W.x0, W.z1, W.x1, W.z1);
      wall(world, W.x0, W.z0, W.x0, W.z1);
      wall(world, W.x1, W.z0, W.x1, GATE.z0);
      wall(world, W.x1, GATE.z1, W.x1, W.z1);
      const gctx = world.ctxAt(W.x1, 0);
      for (const z of [GATE.z0 - 0.8, GATE.z1 + 0.8]) solid(world, gctx.concrete, W.x1 - 0.8, 0, z - 0.8, W.x1 + 0.8, 5, z + 0.8, 0x9c978b, null, 'wall');
      solid(world, gctx.prop, W.x1 - 9, 0, GATE.z1 + 2, W.x1 - 3, 3, GATE.z1 + 7, 0xd8d1bf, null, 'building'); // gatehouse
      gctx.screen.box(W.x1 - 3.02, 1.2, GATE.z1 + 2.6, W.x1 - 2.98, 2.3, GATE.z1 + 6.4, VH.col(0xfff1d8, 1.0));
      gctx.prop.box(W.x1 - 9.3, 3, GATE.z1 + 1.7, W.x1 - 2.7, 3.3, GATE.z1 + 7.3, VH.col(0x5d6b3c), { bottom: true });
      gctx.prop.box(W.x1 + 1.2, 0, GATE.z1 - 0.4, W.x1 + 1.8, 1.1, GATE.z1 + 0.2, VH.col(0xe0b12e));
      world.physics.addBox(W.x1 + 1.2, 0, GATE.z1 - 0.4, W.x1 + 1.8, 1.1, GATE.z1 + 0.2, 'pole', VH.COLLIDE.SOLID); // the barrier's post (4.0 audit)
      gctx.prop.box(W.x1 + 1.43, 1.0, GATE.z1 - 0.2, W.x1 + 1.57, 9, GATE.z1 - 0.06, VH.col(0xd8262e)); // barrier, up
      for (let z = GATE.z0 + 1; z < GATE.z1 - 0.5; z += 2.4) gctx.prop.box(W.x1 + 8, 0, z, W.x1 + 8.6, 0.25, z + 1.2, VH.col(0xe0b12e)); // road blockers, lowered
      (world.signs || (world.signs = [])).push({ x: W.x1 + 0.35, y: 2.2, z: GATE.z0 - 14, yaw: Math.PI / 2, w: 11, h: 2.6, lines: ['FORT BREAKWATER', 'RESTRICTED AREA', 'NO UNAUTHORISED ENTRY'], style: 'brand' });
      (world.signs || (world.signs = [])).push({ x: W.x1 + 0.35, y: 2.2, z: GATE.z1 + 14, yaw: Math.PI / 2, w: 11, h: 2.6, lines: ['WARNING', 'USE OF DEADLY FORCE', 'AUTHORISED'], style: 'brand' });
      for (const [x, z, side] of TOWERS) watchtower(world, x, z, side);
      // Buildings.
      block(world, HQ.x0, HQ.z0, HQ.x1, HQ.z1, 8.5, 0xc9c1a8, 2, 11);
      (world.signs || (world.signs = [])).push({ x: (HQ.x0 + HQ.x1) / 2, y: 6.6, z: HQ.z1 + 0.12, yaw: 0, w: 14, h: 1.4, lines: ['HEADQUARTERS · FORT BREAKWATER'], style: 'monolith' });
      for (const [i, br] of BARRACKS.entries()) block(world, br.x0, br.z0, br.x1, br.z1, 5.5, i === 1 ? 0xb8b08f : 0xc2bb9c, 1, 20 + i);
      block(world, ROAD_X + 12, MOTOR.z1 - 1, MOTOR.x1, MOTOR.z1 + 16, 7, 0xa9a48f, 1, 31); // vehicle shed
      // The flag, the radar dome, fuel tanks.
      const fctx = world.ctxAt(HQ.x1 + 5, HQ.z1 + 8);
      fctx.prop.box(HQ.x1 + 4.9, 0, HQ.z1 + 7.9, HQ.x1 + 5.1, 14, HQ.z1 + 8.1, VH.col(0xd8dcdf));
      world.physics.addBox(HQ.x1 + 4.85, 0, HQ.z1 + 7.85, HQ.x1 + 5.15, 14, HQ.z1 + 8.15, 'pole', F().ALL);
      world.fortFlag = { x: HQ.x1 + 5, y: 13.6, z: HQ.z1 + 8 };
      const rctx = world.ctxAt(RADAR.x, RADAR.z);
      rctx.concrete.box(RADAR.x - 3, 0, RADAR.z - 3, RADAR.x + 3, 10, RADAR.z + 3, VH.col(0xb6b1a5));
      rctx.prop.cylinder(RADAR.x, 10, RADAR.z, 4.2, 4.2, 0.6, 18, VH.col(0x8e8a80), true, VH.col(0x8e8a80));
      world.physics.addBox(RADAR.x - 3, 0, RADAR.z - 3, RADAR.x + 3, 10.6, RADAR.z + 3, 'building', F().ALL);
      world.fortRadar = { x: RADAR.x, y: 10.6, z: RADAR.z };
      for (const [x, z] of FUEL) {
        const ctx = world.ctxAt(x, z);
        ctx.prop.cylinder(x, 0, z, 6, 6, 8, 20, VH.col(0xc8c4b6), true, VH.col(0xb0ac9e));
        ctx.prop.box(x - 6.2, 3.6, z - 0.3, x + 6.2, 4.2, z + 0.3, VH.col(0x5d6b3c));
        world.physics.addBox(x - 5, 0, z - 5, x + 5, 8, z + 5, 'tank', F().ALL);
      }
      // A hardened shelter beside the strip (the jet waits on the strip itself).
      const sx0 = STRIP.x - STRIP.w / 2 - 52;
      const sctx = world.ctxAt(sx0 + 22, 300);
      for (let k = 0; k < 5; k++) sctx.concrete.box(sx0 + k * 2, 0, 280 + k * 0.4, sx0 + 44 - k * 2, 8 + k * 1.1, 320 - k * 0.4, VH.col(k % 2 ? 0x9a978d : 0xa8a59a), { skip: { s: k > 0, n: k > 0 } });
      world.physics.addBox(sx0, 0, 280, sx0 + 44, 13.5, 320, 'building', F().ALL);
      // Clutter: sandbags, crates, a camo net, fences round the motor pool.
      sandbags(world, WALL.x1 - 16, GATE.z0 - 8, Math.PI / 2);
      sandbags(world, WALL.x1 - 16, GATE.z1 + 12, Math.PI / 2);
      sandbags(world, HELIPADS[0].x + 18, HELIPADS[0].z, -Math.PI / 2);
      crates(world, -1236, 60, 7, 1);
      crates(world, -1440, 230, 9, 2);
      crates(world, -1330, -260, 6, 3);
      const nctx = world.ctxAt(-1435, 236);
      for (const [x, z] of [[-1442, 228], [-1428, 228], [-1442, 244], [-1428, 244]]) nctx.prop.box(x - 0.08, 0, z - 0.08, x + 0.08, 3.6, z + 0.08, VH.col(0x3a3d36));
      nctx.propMatte.box(-1444, 3.5, 226, -1426, 3.62, 246, VH.col(0x4b5320), { bottom: true });
      // (Clear of the airstrip: masts beside it, not on its centre line.)
      for (const [x, z] of [[-1190, 0], [-1300, -140], [-1300, 140], [-1440, -200], [-1440, 200], [-1180, 250], [-1180, -200]]) floodMast(world, x, z, 34);
      Fort._grounds(world, data); // 4.0: the rest of the base on the open grass
      return data;
    }

    /**
     * VICEHAVEN 4.0: the rest of an army base on the open grass inside the
     * walls, and a car park and a memorial garden outside the gate (see "the
     * grounds" above). data.grounds: [x0, z0, x1, z1, colour] for the map.
     */
    static _grounds(world, data) {
      if (!WNK() || !TNK() || !CNK()) return;
      const WN = WNK();
      const TK = TNK();
      const W = WALL;
      const G = (data.grounds = []);
      const keep = (x0, z0, x1, z1, col) => G.push([x0, z0, x1, z1, col]);
      const PI = Math.PI;

      // The fuel tanks' and the camouflage net's colliders, matched to what is drawn (the 4.0 audit found them walk-through at the edges).
      for (const [x, z] of FUEL) SKT().disc(world, x, z, 6.2, 0, 8, 'tank', F().ALL);
      for (const [x, z] of [[-1442, 228], [-1428, 228], [-1442, 244], [-1428, 244]]) world.physics.addBox(x - 0.1, 0, z - 0.1, x + 0.1, 3.6, z + 0.1, 'pole', F().SOLID | F().SHOTS);

      // ---- The perimeter track, just inside the walls.
      ground(world, W.x0 + 0.5, W.z0 + 0.5, W.x0 + 6.5, W.z1 - 0.5, 'track');
      ground(world, W.x0 + 6.5, W.z0 + 0.5, W.x1 - 0.5, W.z0 + 6.5, 'track');
      ground(world, W.x0 + 6.5, W.z1 - 6.5, W.x1 - 0.5, W.z1 - 0.5, 'track');
      ground(world, W.x1 - 6.5, W.z0 + 6.5, W.x1 - 0.5, -30, 'track');
      ground(world, W.x1 - 6.5, 30, W.x1 - 0.5, W.z1 - 6.5, 'track');
      for (const r of [[W.x0, W.z0, W.x0 + 6.5, W.z1], [W.x0, W.z0, W.x1, W.z0 + 6.5], [W.x0, W.z1 - 6.5, W.x1, W.z1], [W.x1 - 6.5, W.z0, W.x1, -30], [W.x1 - 6.5, 30, W.x1, W.z1]]) keep(...r, '#a8936c');

      // ---- The rifle range along the west wall: the firing point at z 94..108, the butts at the north end.
      const RG = { x0: -1490, x1: -1434, zf: 100, zb: -296 };
      const lanes = 8;
      const lw = (RG.x1 - RG.x0) / lanes;
      for (let i = 0; i < lanes; i++) ground(world, RG.x0 + i * lw, RG.zb + 6, RG.x0 + (i + 1) * lw, 94, i % 2 ? 'lawn' : 'lawn2');
      keep(RG.x0, RG.zb + 6, RG.x1, 94, '#88a45e');
      {
        const ctx = world.ctxAt(-1462, -300);
        // The stop butt (an earth bank), its sand face, the target gallery and the mantlet wall in front.
        solid(world, ctx.propMatte, RG.x0 - 1, 0, -310, RG.x1 + 1, 7.5, -298, 0x6f6345, null, 'dirt');
        solid(world, ctx.propMatte, RG.x0 - 1, 0, -298, RG.x1 + 1, 3.6, -294, 0xc9b07a, null, 'dirt');
        solid(world, ctx.concrete, RG.x0 - 1, 0, -294, RG.x0, 1.8, -290.8, 0xb6b1a5, null, 'wall');
        solid(world, ctx.concrete, RG.x1, 0, -294, RG.x1 + 1, 1.8, -290.8, 0xb6b1a5, null, 'wall');
        solid(world, ctx.concrete, RG.x0, 0, -292, RG.x1, 1.8, -290.8, 0xb6b1a5, null, 'wall');
        keep(RG.x0 - 1, -310, RG.x1 + 1, -290.8, '#7d6e4c');
        for (let i = 0; i < lanes; i++) {
          const x = RG.x0 + (i + 0.5) * lw;
          for (const dx of [-0.75, 0.75]) ctx.prop.box(x + dx - 0.05, 0, -293.2, x + dx + 0.05, 3.3, -293.1, VH.col(0x6b4e33));
          world.physics.addBox(x - 0.85, 0, -293.3, x + 0.85, 3.3, -293.0, 'wood', F().SOLID | F().SHOTS);
          ctx.prop.box(x - 0.65, 1.95, -293.05, x + 0.65, 3.25, -293.0, VH.col(0xf1ece0));
          ctx.prop.box(x - 0.42, 2.18, -293.0, x + 0.42, 3.02, -292.98, VH.col(0x23261f));
          ctx.prop.box(x - 0.27, 2.33, -292.98, x + 0.27, 2.87, -292.96, VH.col(0xf1ece0));
          ctx.prop.box(x - 0.1, 2.5, -292.96, x + 0.1, 2.7, -292.94, VH.col(0x23261f));
          board(world, x, 3.75, -292.95, 0, 0.7, 0.5, [String(i + 1)], 'info');
        }
      }
      // Firing points at 100, 200 and 300 m (low banks) and the lane posts.
      for (const [z, m] of [[0, '300 m'], [-100, '200 m'], [-200, '100 m']]) {
        const ctx = world.ctxAt(-1462, z);
        solid(world, ctx.propMatte, RG.x0, 0, z - 1.5, RG.x1, 0.7, z + 1.5, 0x7a6a4a, null, 'dirt');
        board(world, RG.x0 + 1.4, 1.5, z + 1.7, 0, 1.6, 0.7, [m], 'info', true);
      }
      board(world, RG.x0 + 1.4, 1.5, 90, 0, 1.6, 0.7, ['400 m'], 'info', true);
      for (let i = 0; i <= lanes; i++) {
        const x = RG.x0 + i * lw;
        for (let z = 50; z > RG.zb + 10; z -= 100) {
          const ctx = world.ctxAt(x, z);
          ctx.detail.box(x - 0.07, 0, z - 0.07, x + 0.07, 1.0, z + 0.07, VH.col(0xf1ece0));
          ctx.detail.box(x - 0.08, 0.8, z - 0.08, x + 0.08, 1.0, z + 0.08, VH.col(0xc8402e));
          world.physics.addBox(x - 0.09, 0, z - 0.09, x + 0.09, 1.0, z + 0.09, 'pole', F().SOLID | F().SHOTS);
        }
      }
      {
        // The firing point: a pad under a canopy, mats and low screens between the lanes.
        pave(world, RG.x0, 94, RG.x1, 109, 0xb3b0a6);
        const ctx = world.ctxAt(-1462, 102);
        SKT().air(world, ctx.prop, RG.x0 - 0.5, 3.1, 99, RG.x1 + 0.5, 3.35, 109.5, 0x5d6b3c, 'building');
        for (let i = 0; i <= lanes; i++) {
          const x = RG.x0 + i * lw;
          for (const z of [99.4, 109]) solid(world, ctx.prop, x - 0.12, 0, z - 0.12, x + 0.12, 3.1, z + 0.12, 0x3a3d36, null, 'pole');
          if (i > 0 && i < lanes) solid(world, ctx.wood, x - 0.06, 0, 95.5, x + 0.06, 1.2, 102.5, 0x8a6a48, null, 'wood');
        }
        for (let i = 0; i < lanes; i++) {
          const x = RG.x0 + (i + 0.5) * lw;
          ctx.detail.box(x - 1.0, 0.012, 96.5, x + 1.0, 0.05, 99.0, VH.col(0x3c4a2e)); // solidity: passable (a firing mat)
          ctx.screen.box(x - 0.6, 3.02, 104, x + 0.6, 3.08, 104.18, VH.col(0xfff6e0, 1.2), { bottom: true });
        }
        board(world, (RG.x0 + RG.x1) / 2, 2.6, 99.2, PI, 9, 0.8, ['BREAKWATER RANGES · FIRING POINT'], 'brand');
        TK.cabin(world, { x0: -1478, z0: 111, x1: -1466, z1: 119 }, 'n', { y0: 0, h: 2.8, wall: 0xc2bb9c, roof: 0x5d6b3c });
        board(world, -1472, 2.5, 110.84, PI, 3.2, 0.5, ['RANGE OFFICE'], 'info');
        // The red flag: up while the range is live.
        const fx = -1437, fz = 113;
        ctx.prop.box(fx - 0.07, 0, fz - 0.07, fx + 0.07, 9, fz + 0.07, VH.col(0xd8dcdf));
        world.physics.addBox(fx - 0.1, 0, fz - 0.1, fx + 0.1, 9, fz + 0.1, 'pole', F().ALL);
        ctx.prop.box(fx + 0.07, 7.7, fz - 0.02, fx + 1.9, 8.85, fz + 0.02, VH.col(0xd8262e));
        board(world, -1445, 1.5, 118, 0, 4.4, 1.1, ['DANGER · LIVE FIRING', 'WHEN THE RED FLAG FLIES'], 'brand', true);
        keep(RG.x0, 94, RG.x1, 109, '#b3b0a6');
        keep(-1478, 111, -1466, 119, '#c2bb9c');
      }

      // ---- The range stores, in the south-west corner.
      pave(world, -1490, -390, -1434, -312, 0xa7a49b);
      keep(-1490, -390, -1434, -312, '#a7a49b');
      hut(world, -1488, -386, -1462, -368, 4.5, 0xc2bb9c, 'e', -377, 41);
      board(world, -1461.9, 3.3, -377, PI / 2, 3.6, 0.5, ['RANGE STORES'], 'info');
      keep(-1488, -386, -1462, -368, '#c2bb9c');
      bayShed(world, -1458, -390, -1440, -376, 3.6, 'n', 2, { wall: 0xb6b1a5 });
      keep(-1458, -390, -1440, -376, '#b6b1a5');
      for (let k = 0; k < 2; k++) crates(world, -1456.6 + k * 9, -386.5, 3, 20 + k);
      sandbags(world, -1450, -350, 0);
      sandbags(world, -1478, -348, 0);
      jeep(world, -1446, -364, PI / 2);

      // ---- The fuel point by the fuel tanks: a bund wall, the pump house and a bowser.
      {
        const ctx = world.ctxAt(-1462, 168);
        pave(world, -1474, 126, -1450, 210, 0xa7a49b);
        for (const [a, b, c, d] of [[-1474, 126, -1450, 126.3], [-1474, 209.7, -1450, 210], [-1474, 126, -1473.7, 210], [-1450.3, 126, -1450, 210]]) {
          solid(world, ctx.concrete, a, 0, b, c, 1.1, d, 0xb6b1a5, null, 'wall');
        }
        pave(world, -1450, 122, -1434, 216, 0xb3b0a6);
        keep(-1474, 122, -1434, 216, '#b0ada4');
        TK.cabin(world, { x0: -1446, z0: 140, x1: -1436, z1: 148 }, 'e', { y0: 0, h: 2.6, wall: 0xc2bb9c, roof: 0x5d6b3c });
        // Pipes from the tanks over the bund to the pump house.
        for (const z of [142.5, 145.5]) solid(world, ctx.prop, -1457, 0.45, z - 0.12, -1446, 0.7, z + 0.12, 0x8a8f95, null, 'metal');
        for (const z of [142.5, 145.5]) for (const x of [-1455, -1448]) solid(world, ctx.prop, x - 0.1, 0, z - 0.1, x + 0.1, 0.45, z + 0.1, 0x5a5f66, null, 'pole');
        // The bowser, filled and waiting.
        armyLorry(world, -1442, 182, PI, OLIVE, false);
        const [tx, tz] = CNK().frame(-1442, 182, PI)(-1.0, 0);
        CNK().wheel(ctx.prop, tx, 2.05, tz, 1.05, 5.0, PI + PI / 2, 0x5d6b3c);
        world.physics.addOrientedBox(tx, tz, 1.1, 2.55, PI, 0, 3.1, 'metal', F().ALL);
        solid(world, ctx.prop, -1437.4, 0, 159.6, -1436.6, 1.1, 160.4, 0xd8262e, null, 'metal');
        board(world, -1434.6, 1.6, 128, PI / 2, 3.6, 1.0, ['FUEL POINT', 'NO NAKED FLAMES'], 'brand', true);
      }

      // ---- Crash rescue by the airstrip: the tenders' shed, the fire training rig, the windsock.
      {
        bayShed(world, -1488, 334, -1458, 358, 6.5, 'e', 2, { wall: 0xc9c1a8, roof: 0x8e2a24 });
        keep(-1488, 334, -1458, 358, '#c9c1a8');
        pave(world, -1458, 328, -1432, 362, 0xaeaba2);
        keep(-1458, 328, -1432, 362, '#aeaba2');
        for (const z of [340, 352]) {
          armyLorry(world, -1472, z, PI / 2, 0xc8302a, 0xc8302a);
          const ctx = world.ctxAt(-1472, z);
          ctx.screen.box(-1469.6, 2.9, z - 0.6, -1469.1, 3.08, z + 0.6, VH.col(0x3d7bff, 2.0));
        }
        board(world, -1457.6, 5.7, 346, PI / 2, 6, 0.9, ['CRASH RESCUE'], 'brand');
        // A burnt-out fuselage on a concrete pad: the crews' fire training rig.
        pave(world, -1490, 362, -1432, 392, 0x8f8c84);
        keep(-1490, 362, -1432, 392, '#8f8c84');
        const ctx = world.ctxAt(-1466, 378);
        CNK().wheel(ctx.prop, -1468, 2.2, 378, 2.0, 18, 0, 0x5a5a56);
        CNK().wheel(ctx.prop, -1458.6, 2.2, 378, 1.4, 1.0, 0, 0x2a2b2a);
        ctx.prop.box(-1470, 2.0, 372, -1466, 2.3, 384, VH.col(0x4a4a46), { bottom: true }); // the stub wings
        world.physics.addBox(-1470, 2.0, 372, -1466, 2.3, 384, 'metal', F().ALL);
        world.physics.addBox(-1477, 0, 376, -1458, 4.2, 380, 'metal', F().ALL);
        for (const x of [-1474, -1462]) solid(world, ctx.concrete, x - 0.8, 0, 376.5, x + 0.8, 0.6, 379.5, 0xb6b1a5, null, 'wall');
        // The windsock (still; the airfield's waves).
        const wx = -1440, wz = 376;
        ctx.prop.box(wx - 0.08, 0, wz - 0.08, wx + 0.08, 6, wz + 0.08, VH.col(0xd8dcdf));
        world.physics.addBox(wx - 0.11, 0, wz - 0.11, wx + 0.11, 6, wz + 0.11, 'pole', F().ALL);
        for (let k = 0; k < 4; k++) CNK().wheel(ctx.prop, wx + 0.4 + k * 0.7 + 0.35, 5.6 - k * 0.12, wz, 0.42 - k * 0.06, 0.7, PI / 2 + PI / 2, k % 2 ? 0xf4f4ef : 0xff6a1a);
      }

      // ---- The assault course: a loop of two lanes of obstacles, the soldiers' path along the strip.
      {
        ground(world, -1377, -282, -1371, 238, 'gravel');
        keep(-1377, -282, -1371, 238, '#9c9486');
        const LW = { x0: -1364, x1: -1352 }; // run north (to -z)
        const LE = { x0: -1328, x1: -1318 }; // run south (to +z)
        ground(world, LW.x0, -88, LW.x1, 234, 'dirt');
        ground(world, LE.x0, -88, LE.x1, 234, 'dirt');
        ground(world, LW.x1, -88, LE.x0, -80, 'dirt');
        ground(world, LW.x1, 226, LE.x0, 234, 'dirt');
        keep(LW.x0, -88, LE.x1, 234, '#a4865c');
        const ctx = (z) => world.ctxAt(-1340, z);
        const xw = (LW.x0 + LW.x1) / 2;
        const xe = (LE.x0 + LE.x1) / 2;
        const lowWall = (x0, x1, z, h, t) => solid(world, ctx(z).wood, x0, 0, z - (t || 0.2), x1, h, z + (t || 0.2), 0x8a6a48, null, 'wood');
        const hurdle = (x0, x1, z, h) => {
          const c = ctx(z);
          for (const x of [x0, x1]) c.wood.box(x - 0.07, 0, z - 0.07, x + 0.07, h, z + 0.07, VH.col(0x6b4e33));
          c.wood.box(x0, h - 0.16, z - 0.06, x1, h, z + 0.06, VH.col(0xd8b04a));
          world.physics.addBox(x0 - 0.07, 0, z - 0.08, x1 + 0.07, h, z + 0.08, 'wood', F().SOLID | F().SHOTS);
        };
        const stumps = (x0, x1, z0, z1) => {
          let k = 0;
          for (let z = z0; z < z1; z += 1.6) {
            const x = k % 2 ? x0 : x1;
            const h = [0.3, 0.5, 0.7, 0.5][k % 4];
            ctx(z).wood.cylinder(x, 0, z, 0.3, 0.3, h, 8, VH.col(0x6b4e33), true, VH.col(0xb08a5c));
            SKT().disc(world, x, z, 0.3, 0, h, 'wood', F().ALL);
            k++;
          }
        };
        // The start (and finish) gantry.
        for (const x of [LW.x0 - 0.4, LW.x1 + 0.4]) solid(world, ctx(222).prop, x - 0.15, 0, 221.85, x + 0.15, 4, 222.15, 0x3a3d36, null, 'pole');
        ctx(222).prop.box(LW.x0 - 0.5, 3.5, 221.8, LW.x1 + 0.5, 3.75, 222.2, VH.col(0x3a3d36), { bottom: true });
        board(world, xw, 3.1, 221.75, PI, 5, 0.7, ['START · FINISH'], 'brand');
        board(world, xw, 3.1, 222.25, 0, 5, 0.7, ['ASSAULT COURSE'], 'brand');
        // Lane west, northward.
        lowWall(LW.x0 + 1, LW.x1 - 1, 200, 0.9);
        lowWall(LW.x0 + 1, LW.x1 - 1, 194, 0.9);
        for (let z = 172; z < 180; z += 1.6) for (let x = LW.x0 + 2; x < LW.x1 - 1; x += 1.6) ctx(z).detail.cylinder(x, 0, z, 0.45, 0.45, 0.24, 10, VH.col(0x1d1e20), true, VH.col(0x101112)); // solidity: passable (tyres flat on the ground)
        for (const x of [LW.x0 + 3, LW.x1 - 3]) {
          const c = ctx(151);
          c.wood.box(x - 0.11, 0.18, 147, x + 0.11, 0.38, 155, VH.col(0x8a6a48));
          for (const z of [147.5, 151, 154.5]) c.wood.box(x - 0.15, 0, z - 0.15, x + 0.15, 0.2, z + 0.15, VH.col(0x6b4e33));
          world.physics.addBox(x - 0.12, 0, 147, x + 0.12, 0.38, 155, 'wood', F().SOLID | F().SHOTS);
        }
        lowWall(LW.x0 + 1, LW.x1 - 1, 130, 1.6, 0.45);
        for (const x of [LW.x0 + 2.5, LW.x1 - 2.5]) solid(world, ctx(131).wood, x - 0.6, 0, 130.45, x + 0.6, 0.55, 131.4, 0x6b4e33, null, 'wood');
        for (const z of [108, 104, 100]) hurdle(LW.x0 + 1.5, LW.x1 - 1.5, z, 0.8);
        stumps(LW.x0 + 3, LW.x1 - 3, 74, 84);
        // The crawl net (knee-low: you crawl under it, or just run through).
        ctx(45).detailMatte.box(LW.x0 + 1, 0.3, 40, LW.x1 - 1, 0.34, 50, VH.col(0x4a4e38)); // solidity: passable (a crawl net on pegs, knee-low)
        for (let z = 40; z <= 50; z += 2.5) for (const x of [LW.x0 + 1, LW.x1 - 1]) ctx(z).detail.box(x - 0.04, 0, z - 0.04, x + 0.04, 0.34, z + 0.04, VH.col(0x3a3d36)); // solidity: passable (the net's pegs)
        // The A-frame: up and over.
        {
          const c = ctx(14);
          WN.stairs(world, c.wood, xw, 20, 'n', 6, 4, 0, 2.4, 0x8a6a48, { railHex: 0x3a3d36 });
          WN.deck(world, c.wood, xw - 2, 13, xw + 2, 14, 2.4, 0x8a6a48, 'wood');
          WN.stairs(world, c.wood, xw, 7, 's', 6, 4, 0, 2.4, 0x8a6a48, { railHex: 0x3a3d36 });
          for (const x of [xw - 2, xw + 2]) solid(world, c.prop, x - 0.04, 2.4, 13, x + 0.04, 3.4, 14, 0x3a3d36, null, 'railing');
        }
        bagWall(world, LW.x0, -12, LW.x1 - 4, -11.4, 1.0);
        bagWall(world, LW.x0 + 4, -20, LW.x1, -19.4, 1.0);
        bagWall(world, LW.x0, -28, LW.x1 - 4, -27.4, 1.0);
        ground(world, LW.x0, -58, LW.x1, -50, 'mud', 0.015);
        {
          const c = ctx(-54);
          for (const x of [LW.x0 + 0.5, LW.x1 - 0.5]) solid(world, c.wood, x - 0.12, 0, -54.12, x + 0.12, 5, -53.88, 0x6b4e33, null, 'wood');
          c.wood.box(LW.x0 + 0.5, 4.8, -54.1, LW.x1 - 0.5, 5.0, -53.9, VH.col(0x6b4e33));
          for (const x of [xw - 2, xw, xw + 2]) {
            c.detail.box(x - 0.03, 1.2, -54.03, x + 0.03, 4.8, -53.97, VH.col(0xb89a62));
            world.physics.addBox(x - 0.05, 1.2, -54.05, x + 0.05, 4.8, -53.95, 'rope', F().SOLID);
          }
        }
        // Lane east, southward.
        {
          const c = ctx(-60);
          for (const x of [LE.x0 + 1.5, LE.x1 - 1.5]) for (const z of [-64, -56]) solid(world, c.prop, x - 0.08, 0, z - 0.08, x + 0.08, 2.45, z + 0.08, 0x3a3d36, null, 'pole');
          for (const x of [LE.x0 + 1.5, LE.x1 - 1.5]) c.prop.box(x - 0.05, 2.35, -64, x + 0.05, 2.45, -56, VH.col(0x5a5f66));
          for (let z = -63.5; z < -56; z += 0.5) c.prop.box(LE.x0 + 1.5, 2.36, z - 0.03, LE.x1 - 1.5, 2.42, z + 0.03, VH.col(0x8a8f95));
        }
        for (const x of [xe - 3, xe, xe + 3]) {
          const c = ctx(-30);
          CNK().wheel(c.prop, x, 0.2, -30, 0.6, 4, PI / 2, 0xb6b1a5);
          world.physics.addBox(x - 0.6, 0, -32, x + 0.6, 0.8, -28, 'wall', F().ALL);
        }
        {
          // The scramble tower: steps up, a platform, a cargo net down.
          const c = ctx(3);
          const tx0 = LE.x0 + 0.5, tx1 = LE.x1 - 0.5;
          WN.stairs(world, c.wood, xe, -7, 's', 7, 4, 0, 3.2, 0x8a6a48, { railHex: 0x3a3d36 });
          WN.deck(world, c.wood, tx0, 0, tx1, 6, 3.2, 0x8a6a48, 'wood');
          WN.deckRails(world, tx0, 0, tx1, 6, 3.2, [{ side: 'n', a0: xe - 2, a1: xe + 2 }, { side: 's', a0: xe - 2, a1: xe + 2 }], 0x3a3d36);
          for (const x of [tx0, tx1]) for (const z of [0, 6]) solid(world, c.wood, x - 0.12, 0, z - 0.12, x + 0.12, 3.2, z + 0.12, 0x6b4e33, null, 'wood');
          WN.stairs(world, c.detailWood, xe, 13, 'n', 7, 4, 0, 3.2, 0x5a4632, { railHex: 0x3a3d36 });
          for (let z = 6.5; z < 13; z += 0.7) c.detail.box(xe - 2, 3.2 - ((z - 6) / 7) * 3.2 + 0.02, z - 0.02, xe + 2, 3.2 - ((z - 6) / 7) * 3.2 + 0.06, z + 0.02, VH.col(0xb89a62)); // solidity: passable (the net's strands lie on the steps)
        }
        {
          const c = ctx(35);
          for (const x of [LE.x0 + 0.5, LE.x1 - 0.5]) solid(world, c.wood, x - 0.12, 0, 34.88, x + 0.12, 6, 35.12, 0x6b4e33, null, 'wood');
          c.wood.box(LE.x0 + 0.5, 5.8, 34.9, LE.x1 - 0.5, 6.0, 35.1, VH.col(0x6b4e33));
          for (const x of [xe - 2, xe, xe + 2]) {
            c.detail.box(x - 0.03, 0.6, 34.97, x + 0.03, 5.8, 35.03, VH.col(0xb89a62));
            world.physics.addBox(x - 0.05, 0.6, 34.95, x + 0.05, 5.8, 35.05, 'rope', F().SOLID);
          }
        }
        lowWall(LE.x0 + 1, LE.x1 - 1, 60, 0.9);
        lowWall(LE.x0 + 1, LE.x1 - 1, 66, 0.9);
        stumps(LE.x0 + 3, LE.x1 - 3, 86, 96);
        lowWall(LE.x0 + 1, LE.x1 - 1, 114, 1.6, 0.45);
        for (const x of [LE.x0 + 2.5, LE.x1 - 2.5]) solid(world, ctx(113).wood, x - 0.6, 0, 112.6, x + 0.6, 0.55, 113.55, 0x6b4e33, null, 'wood');
        for (const z of [140, 144, 148]) hurdle(LE.x0 + 1.5, LE.x1 - 1.5, z, 0.8);
        hurdle(LE.x0 + 1.5, LE.x1 - 1.5, 175, 1.1);
        bagWall(world, LE.x0, 200, LE.x1 - 4, 200.6, 1.0);
        bagWall(world, LE.x0 + 4, 208, LE.x1, 208.6, 1.0);
        // Between the lanes: the instructors' platform, benches, a time board, lamps.
        {
          const c = ctx(104);
          WN.deck(world, c.wood, -1346, 100, -1334, 108, 1.6, 0x8a6a48, 'wood');
          WN.deckRails(world, -1346, 100, -1334, 108, 1.6, [{ side: 's', a0: -1341.5, a1: -1338.5 }], 0x3a3d36);
          for (const x of [-1346, -1334]) for (const z of [100, 108]) solid(world, c.wood, x - 0.12, 0, z - 0.12, x + 0.12, 1.6, z + 0.12, 0x6b4e33, null, 'wood');
          WN.stairs(world, c.wood, -1340, 112.5, 'n', 4.5, 3, 0, 1.6, 0x8a6a48, { railHex: 0x3a3d36 });
          ground(world, -1350, 96, -1330, 118, 'gravel');
        }
        ground(world, -1342, -80, -1338, 96, 'gravel');
        ground(world, -1342, 118, -1338, 226, 'gravel');
        for (const z of [-40, 20, 70, 160, 200]) world.addProp('bench', -1346, 0, z, PI / 2, 1);
        for (const z of [-60, 0, 60, 120, 180]) world.addProp('streetlight', -1332.5, 0, z, PI / 2, 1);
        board(world, -1340, 2.0, 236, 0, 3.6, 1.1, ['ASSAULT COURSE', 'RECORD 4:12'], 'info', true);
      }

      // ---- The parade ground: the reviewing stand on its south side, the flags along its east end.
      {
        const ctx = world.ctxAt(-1283, 70);
        for (let k = 0; k < 5; k++) {
          const z0 = 66 + k * 1.2;
          solid(world, ctx.concrete, -1298, 0, z0, -1268, 0.4 * (k + 1), 72.2, 0xc9c4b6, null, 'stand');
          ctx.prop.topRect(-1297.6, z0 + 0.55, -1268.4, z0 + 1.15, 0.4 * (k + 1) + 0.01, VH.col(0x3c6e4a)); // the seats, painted
        }
        solid(world, ctx.concrete, -1298.3, 0, 72.2, -1267.7, 4.4, 72.5, 0xb6b1a5, null, 'wall');
        for (const x of [-1298.3, -1268]) solid(world, ctx.concrete, x, 0, 65.4, x + 0.3, 4.4, 72.5, 0xb6b1a5, null, 'wall');
        SKT().air(world, ctx.prop, -1298.6, 4.4, 64.8, -1267.4, 4.62, 72.6, 0x5d6b3c, 'building');
        ctx.screen.box(-1297, 4.32, 67.5, -1269, 4.38, 67.7, VH.col(0xfff6e0, 1.2), { bottom: true });
        board(world, -1283, 4.0, 64.75, PI, 8, 0.6, ['REVIEWING STAND'], 'info');
        // The saluting base in front, with its lectern.
        solid(world, ctx.concrete, -1288, 0, 61, -1278, 0.4, 65.4, 0xd8d1bf, null, 'stand');
        solid(world, ctx.wood, -1283.4, 0.4, 61.6, -1282.6, 1.55, 62.2, 0x6b4e33, null, 'wood');
        keep(-1298.6, 61, -1267.4, 72.6, '#b6b1a5');
        // The flags: six poles beside the gate road (their flags wave: Fort._buildAnimated).
        world.fortParadeFlags = [];
        for (const z of [-52, -38, -24, 24, 38, 52]) {
          flagpole(world, -1177, z, 10);
          world.fortParadeFlags.push({ x: -1177, y: 9.7, z });
        }
      }

      // ---- The gym behind the stand, and the courts and the canteen hut along the road.
      hut(world, -1298, 80, -1266, 114, 7, 0xb8b08f, 'e', 97, 51);
      board(world, -1265.9, 5.6, 97, PI / 2, 5, 0.8, ['GYMNASIUM'], 'info');
      keep(-1298, 80, -1266, 114, '#b8b08f');
      ground(world, -1295, 126, -1265, 158, 'court');
      for (const [a, b, c, d] of [[-1294, 127, -1266, 127.15], [-1294, 156.85, -1266, 157], [-1294, 127, -1293.85, 157], [-1266.15, 127, -1266, 157], [-1294, 141.92, -1266, 142.08]]) mark(world, a, b, c, d, 0xf4f4ef, 0.02);
      hoop(world, -1280, 126.6, 0);
      hoop(world, -1280, 157.4, PI);
      ground(world, -1295, 162, -1265, 208, 'turf');
      for (const [a, b, c, d] of [[-1294, 163, -1266, 163.15], [-1294, 206.85, -1266, 207], [-1294, 163, -1293.85, 207], [-1266.15, 163, -1266, 207], [-1294, 184.92, -1266, 185.08]]) mark(world, a, b, c, d, 0xf4f4ef, 0.02);
      goal(world, -1280, 163.3, 0, 5);
      goal(world, -1280, 206.7, PI, 5);
      keep(-1295, 126, -1265, 208, '#5d8a5a');
      hut(world, -1294, 214, -1274, 232, 3.6, 0xc2bb9c, 'e', 223, 53, true);
      board(world, -1273.9, 3.0, 223, PI / 2, 3.6, 0.6, ['CANTEEN'], 'info');
      keep(-1294, 214, -1274, 232, '#c2bb9c');
      for (const z of [216, 222, 228]) world.addProp('bench', -1268, 0, z, PI / 2, 1);
      ground(world, -1274, 212, -1264, 234, 'gravel');

      // ---- The cookhouse, east of the road across from the stand.
      pave(world, -1243, 66, -1198, 75, 0xaeaba2);
      hut(world, -1238, 76, -1202, 110, 6, 0xc9c1a8, 'n', -1220, 61);
      board(world, -1220, 3.6, 75.9, PI, 5, 0.8, ['COOKHOUSE'], 'info');
      keep(-1243, 66, -1198, 110, '#c9c1a8');
      world.addProp('dumpster', -1199.5, 0, 92, PI / 2, 1);
      world.addProp('dumpster', -1199.5, 0, 100, PI / 2, 1);
      for (const x of [-1236, -1228, -1212, -1204]) world.addProp('bench', x, 0, 70, 0, 1);

      // ---- The workshop and the wash, south of the motor pool.
      pave(world, -1186, 66, -1130, 146, 0xa7a49b);
      keep(-1186, 66, -1130, 146, '#a7a49b');
      bayShed(world, -1176, 98, -1140, 144, 6, 'w', 3, { wall: 0xa9a48f });
      board(world, -1176.4, 5.5, 121, -PI / 2, 6, 0.8, ['VEHICLE WORKSHOP'], 'info');
      keep(-1176, 98, -1140, 144, '#a9a48f');
      jeep(world, -1160, 105.5, -PI / 2);
      armyLorry(world, -1158, 121, -PI / 2);
      {
        const ctx = world.ctxAt(-1158, 136);
        solid(world, ctx.prop, -1146, 0, 132, -1141.5, 0.95, 140, 0x8e1e1e, null, 'metal'); // tool chests
        solid(world, ctx.wood, -1162, 0, 141.5, -1150, 0.9, 143.2, 0x8a6a48, null, 'wood'); // the bench
        solid(world, ctx.prop, -1160, 0, 134, -1157, 1.2, 136.5, 0x3a3d36, null, 'metal'); // an engine on its stand
      }
      {
        const ctx = world.ctxAt(-1174, 81);
        pave(world, -1182, 70, -1166, 92, 0x8f8c84, 0.016);
        mark(world, -1182, 70, -1181.8, 92, 0xe0b12e, 0.024);
        mark(world, -1166.2, 70, -1166, 92, 0xe0b12e, 0.024);
        for (const z of [72, 81, 90]) {
          for (const x of [-1182.6, -1165.4]) solid(world, ctx.prop, x - 0.15, 0, z - 0.15, x + 0.15, 4.6, z + 0.15, 0x5a5f66, null, 'pole');
          ctx.prop.box(-1182.6, 4.4, z - 0.12, -1165.4, 4.6, z + 0.12, VH.col(0x5a5f66), { bottom: true });
          ctx.prop.box(-1174.6, 3.9, z - 0.1, -1173.4, 4.4, z + 0.1, VH.col(0x2f7f86));
        }
        jeep(world, -1174, 81, 0);
        board(world, -1183, 2.0, 68, 0, 3.2, 0.6, ['WASH BAY'], 'info', true);
        hut(world, -1160, 70, -1146, 86, 3.2, 0xb6b1a5, 'w', 78, 81, true);
        board(world, -1160.1, 2.9, 78, -PI / 2, 3.2, 0.5, ['OIL STORE'], 'info');
      }

      // ---- By the gate: the guardroom (north) and the police post (south).
      hut(world, -1170, 32, -1148, 50, 4, 0xd8d1bf, 'n', -1159, 71, true);
      board(world, -1159, 3.3, 31.9, PI, 4, 0.6, ['GUARDROOM'], 'info');
      keep(-1170, 32, -1148, 50, '#d8d1bf');
      pave(world, -1146, 28, -1136, 62, 0xaeaba2);
      jeep(world, -1141, 40, 0, 0x3a3d36);
      jeep(world, -1141, 54, 0);
      pave(world, -1174, -40, -1140, -14, 0xaeaba2);
      hut(world, -1168, -36, -1156, -26, 3.2, 0xd8d1bf, 's', -1162, 72, true);
      board(world, -1162, 2.9, -25.9, 0, 3.8, 0.5, ['MILITARY POLICE'], 'info');
      jeep(world, -1148, -30, 0, 0x3a3d36);
      bagWall(world, -1174, -16, -1166, -15.4, 1.0);
      keep(-1174, -40, -1140, -14, '#aeaba2');

      // ---- North of the strip's taxiway: the earth-covered stores, the accommodation block, the field camp.
      pave(world, -1372, 256, -1304, 266, 0xaeaba2);
      for (const [i, x0] of [-1370, -1346, -1322].entries()) {
        magazine(world, x0, 266, x0 + 16, 290, 'STORE ' + (i + 1));
        keep(x0 - 1.4, 266, x0 + 17.4, 290, '#5f7a3a');
      }
      {
        block(world, -1368, 302, -1312, 318, 7, 0xc2bb9c, 2, 24);
        keep(-1368, 302, -1312, 318, '#c2bb9c');
        const ctx = world.ctxAt(-1340, 320);
        // The first-floor walkway along the south face, and its stair at the east end.
        WN.deck(world, ctx.prop, -1366, 318, -1307, 320.2, 3.5, 0x8f969c, 'metal');
        WN.deckRails(world, -1366, 318, -1307, 320.2, 3.5, [{ side: 'n', a0: -1366, a1: -1312 }, { side: 's', a0: -1310.2, a1: -1307.8 }], 0x3f454c);
        for (const x of [-1365.5, -1357.5, -1349.5, -1341.5, -1333.5, -1325.5, -1317.5, -1307.2]) solid(world, ctx.prop, x - 0.1, 0, 320 - 0.1, x + 0.1, 3.3, 320 + 0.1, 0x5a5f66, null, 'pole');
        WN.stairs(world, ctx.prop, -1309, 327, 'n', 6.8, 2.2, 0, 3.5, 0x8f969c, { railHex: 0x3f454c });
        for (let x = -1362; x < -1314; x += 8) {
          ctx.prop.box(x - 0.6, 0, 318, x + 0.6, 2.2, 318.06, VH.col(0x3c4a2e));
          ctx.prop.box(x - 0.6, 3.5, 318, x + 0.6, 5.7, 318.06, VH.col(0x3c4a2e));
        }
        board(world, -1340, 6.3, 318.1, 0, 7, 0.6, ['ACCOMMODATION · BLOCK D'], 'info');
      }
      ground(world, -1370, 330, -1304, 392, 'dirt');
      keep(-1370, 330, -1304, 392, '#a4865c');
      tent(world, -1368, 334, -1356, 342, 'x', 's');
      tent(world, -1350, 334, -1338, 342, 'x', 's');
      tent(world, -1368, 352, -1356, 360, 'x', 's');
      tent(world, -1350, 352, -1338, 360, 'x', 's');
      {
        // The field kitchen under a camouflage net.
        const ctx = world.ctxAt(-1323, 341);
        for (const [x, z] of [[-1332, 334], [-1314, 334], [-1332, 348], [-1314, 348]]) solid(world, ctx.prop, x - 0.08, 0, z - 0.08, x + 0.08, 3.6, z + 0.08, 0x3a3d36, null, 'pole');
        ctx.propMatte.box(-1333, 3.5, 333, -1313, 3.62, 349, VH.col(0x4b5320), { bottom: true });
        for (const z of [338, 344]) {
          solid(world, ctx.wood, -1328, 0, z - 0.45, -1318, 0.78, z + 0.45, 0x6b6545, null, 'wood');
          for (const s of [-1, 1]) solid(world, ctx.wood, -1328, 0, z + s * 1.0 - 0.15, -1318, 0.45, z + s * 1.0 + 0.15, 0x6b6545, null, 'wood');
        }
        solid(world, ctx.prop, -1331, 0, 334.5, -1329, 1.1, 336.5, 0x5a5f66, null, 'metal'); // the field cooker
        CNK().wheel(ctx.prop, -1316, 0.9, 336, 0.6, 2.0, 0, 0x4b5320); // the water trailer
        world.physics.addBox(-1317.2, 0, 335, -1314.8, 1.5, 337, 'metal', F().ALL);
      }
      jeep(world, -1324, 372, PI / 2);
      jeep(world, -1324, 380, PI / 2, 0x5d6b3c);
      sandbags(world, -1360, 380, 0);
      sandbags(world, -1342, 380, 0);
      // The quartermaster's stores and the container yard, east of the camp.
      hut(world, -1294, 262, -1266, 292, 6, 0xa9a48f, 'e', 277, 33);
      board(world, -1265.9, 4.8, 277, PI / 2, 5, 0.7, ["QUARTERMASTER'S STORES"], 'info');
      keep(-1294, 262, -1266, 292, '#a9a48f');
      {
        const ctx = world.ctxAt(-1264.5, 277);
        solid(world, ctx.concrete, -1266, 0, 269, -1263, 1.1, 285, 0xb6b1a5, null, 'wall');
      }
      pave(world, -1296, 296, -1262, 346, 0xa7a49b);
      keep(-1296, 296, -1262, 346, '#a7a49b');
      const cols = [0x4b5320, 0x6b6545, 0x8a8f95, 0x5d6b3c, 0xa8956a];
      for (const [i, x] of [-1290, -1280, -1270].entries()) {
        for (const [j, z] of [306.1, 320.1, 334.1].entries()) {
          TK.container(world, x, z, PI / 2, 0, cols[(i * 3 + j) % cols.length], 12.2);
          if (i === 1 && j !== 1) TK.container(world, x, z, PI / 2, 2.59, cols[(i + j + 2) % cols.length], 12.2);
        }
      }
      pave(world, -1298, 354, -1262, 392, 0x8f8f8f);
      keep(-1298, 354, -1262, 392, '#8f8f8f');
      for (const x of [-1290, -1280, -1270]) armyLorry(world, x, 373, PI);
      // North of the vehicle shed: the quartermaster's container yard.
      pave(world, -1240, 362, -1126, 392, 0xa7a49b);
      keep(-1240, 362, -1126, 392, '#a7a49b');
      for (let k = 0; k < 7; k++) {
        const x = -1229 + k * 13.5;
        TK.container(world, x, 369, 0, 0, cols[k % cols.length], 12.2, false, 1);
        if (k % 3 === 1) TK.container(world, x, 369, 0, 2.59, cols[(k + 2) % cols.length], 12.2, false, 1);
        if (k < 6) TK.container(world, x, 384, 0, 0, cols[(k + 3) % cols.length], 12.2, false, -1);
      }

      // ---- South of HQ: the medical centre, the courts, the signals hut and mast, the water tower.
      hut(world, -1238, -160, -1206, -128, 5, 0xe8e4da, 'e', -144, 61);
      {
        const ctx = world.ctxAt(-1206, -144);
        ctx.prop.box(-1205.95, 3.4, -144.25, -1205.9, 4.6, -143.75, VH.col(0x2f8a4a));
        ctx.prop.box(-1205.95, 3.75, -144.6, -1205.9, 4.25, -143.4, VH.col(0x2f8a4a));
        board(world, -1205.85, 2.9, -140, PI / 2, 4, 0.5, ['MEDICAL CENTRE'], 'info');
      }
      keep(-1238, -160, -1206, -128, '#e8e4da');
      jeep(world, -1197, -150, 0, 0xe8e4da);
      ground(world, -1240, -206, -1206, -176, 'court');
      for (const [a, b, c, d] of [[-1239, -205, -1207, -204.85], [-1239, -177.15, -1207, -177], [-1239, -205, -1238.85, -177], [-1207.15, -205, -1207, -177], [-1239, -191.08, -1207, -190.92]]) mark(world, a, b, c, d, 0xf4f4ef, 0.02);
      hoop(world, -1223, -205.4, 0);
      hoop(world, -1223, -176.6, PI);
      keep(-1240, -206, -1206, -176, '#3f6f8f');
      hut(world, -1198, -196, -1184, -184, 3.4, 0xc2bb9c, 'w', -190, 71, true);
      board(world, -1198.1, 2.95, -190, -PI / 2, 3, 0.5, ['SIGNALS'], 'info');
      keep(-1198, -196, -1184, -184, '#c2bb9c');
      radioMast(world, -1170, -176, 28);
      {
        const wt = WN.waterTower(world, -1148, -230, { stair: true, h: 22, r: 6, tank: 0x9aa088, cap: 0x7d836c, leg: 0x6f7468 });
        data.waterTower = { x: -1148, z: -230, foot: wt.stairFoot };
        // The stair cage's corner posts are solid right down to the ground.
        for (const x of [-1153.95, -1142.05]) for (const z of [-222.4, -219.0]) world.physics.addBox(x - 0.1, 0, z - 0.1, x + 0.1, 1.0, z + 0.1, 'metal', F().SOLID);
        keep(-1156, -238, -1140, -219, '#6f7468');
      }
      ground(world, -1204, -170, -1130, -124, 'lawn');
      ground(world, -1182, -216, -1130, -170, 'lawn');
      keep(-1204, -170, -1130, -124, '#7da35a');
      keep(-1182, -216, -1130, -170, '#7da35a');
      for (const [x, z] of [[-1190, -160], [-1176, -140], [-1164, -128]]) world.addProp('treeB', x, 0, z, x, 0.9);
      for (const z of [-150, -134]) world.addProp('bench', -1184, 0, z, -PI / 2, 1);
      pave(world, -1244, -172, -1206, -166, 0xb3b0a6);
      // The jeep park off the helipads' taxiway.
      pave(world, -1244, -282, -1196, -248, 0x8f8f8f);
      keep(-1244, -282, -1196, -248, '#8f8f8f');
      for (let k = 0; k < 9; k++) mark(world, -1240 + k * 4.4, -270, -1239.85 + k * 4.4, -252, 0xf4f4ef, 0.022);
      for (const [k, x] of [-1237.8, -1233.4, -1229, -1220.2, -1215.8, -1207].entries()) jeep(world, x, -260, PI, k === 3 ? 0x6b6545 : OLIVE);

      // ---- By the helipads: the helicopter hangar, its fuel point and windsock.
      pave(world, -1166, -392, -1129, -252, 0xa7a49b);
      keep(-1166, -392, -1129, -252, '#a7a49b');
      bayShed(world, -1164, -390, -1138, -356, 8, 'w', 1, { wall: 0xb6b1a5, roof: 0x6f7468 });
      board(world, -1164.4, 7.3, -373, -PI / 2, 6, 0.9, ['HANGAR 2'], 'info');
      keep(-1164, -390, -1138, -356, '#b6b1a5');
      {
        const ctx = world.ctxAt(-1150, -372);
        solid(world, ctx.prop, -1144, 0, -386, -1140, 1.0, -360, 0x8e1e1e, null, 'metal'); // tool chests along the back
        solid(world, ctx.prop, -1158, 0, -368, -1154, 1.1, -364, 0x5a5f66, null, 'metal'); // a tug
        for (const z of [-384, -380]) solid(world, ctx.prop, -1160, 0, z - 1, -1150, 0.5, z + 1, 0x6b6545, null, 'metal'); // spare rotor blades on trestles
        crates(world, -1160, -388.5, 3, 30);
        const fz = -294;
        ctx.concrete.box(-1146, 0, fz - 6, -1134, 0.6, fz + 6, VH.col(0xb6b1a5));
        world.physics.addBox(-1146, 0, fz - 6, -1134, 0.6, fz + 6, 'wall', F().ALL);
        ctx.prop.cylinder(-1140, 0.6, fz, 2.2, 2.2, 3.2, 14, VH.col(0x5d6b3c), true, VH.col(0x4b5320));
        SKT().disc(world, -1140, fz, 2.2, 0.6, 3.8, 'metal', F().ALL);
        board(world, -1146.1, 1.8, fz + 3, -PI / 2, 3, 0.8, ['AVIATION FUEL', 'NO SMOKING'], 'brand', true);
        const wx = -1136, wz = -262;
        ctx.prop.box(wx - 0.08, 0, wz - 0.08, wx + 0.08, 6, wz + 0.08, VH.col(0xd8dcdf));
        world.physics.addBox(wx - 0.11, 0, wz - 0.11, wx + 0.11, 6, wz + 0.11, 'pole', F().ALL);
        for (let k = 0; k < 4; k++) CNK().wheel(ctx.prop, wx - 0.75 - k * 0.7, 5.6 - k * 0.12, wz, 0.42 - k * 0.06, 0.7, 0, k % 2 ? 0xf4f4ef : 0xff6a1a);
        for (const z of [-338, -300, -262]) solid(world, ctx.prop, -1164.3, 0, z - 0.3, -1163.7, 1.0, z + 0.3, 0xd8262e, null, 'metal'); // fire extinguisher trolleys
      }
      // The vehicle sheds south of the helipads, off the end of the road.
      asphalt(world, ROAD_X + 6, -372, -1196, -296, 0x8a8a8a);
      keep(ROAD_X + 6, -372, -1196, -296, '#62666b');
      armyLorry(world, -1236, -322, PI / 2);
      armyLorry(world, -1236, -310, PI / 2, 0x5d6b3c);
      bayShed(world, -1242, -392, -1196, -372, 6, 's', 4, { wall: 0xa9a48f });
      keep(-1242, -392, -1196, -372, '#a9a48f');
      for (const [k, x] of [-1236.25, -1224.75, -1213.25, -1201.75].entries()) {
        if (k === 3) jeep(world, x, -380, 0);
        else armyLorry(world, x, -382, 0, k === 1 ? 0x5d6b3c : OLIVE);
      }
      board(world, -1219, 5.5, -371.9, 0, 6, 0.8, ['MT SHEDS'], 'info');

      // ---- Between the barracks and the taxiway: the field training area.
      ground(world, -1372, -282, -1274, -234, 'dirt');
      keep(-1372, -282, -1274, -234, '#a4865c');
      ground(world, -1366, -274, -1336, -271, 'mud', 0.015);
      bagWall(world, -1366, -275.2, -1336, -274.6, 0.8);
      bagWall(world, -1366, -270.4, -1336, -269.8, 0.8);
      sandbags(world, -1352, -246, 0);
      sandbags(world, -1312, -246, 0);
      sandbags(world, -1282, -268, PI);
      tent(world, -1322, -278, -1310, -270, 'x', 'n');
      tent(world, -1304, -278, -1292, -270, 'x', 'n');
      crates(world, -1284, -246, 6, 40);

      // ---- Between the barracks and the road: their square, the bike shelters, lamps.
      pave(world, -1290, -212, -1273, -100, 0xb3b0a6);
      keep(-1290, -212, -1273, -100, '#b3b0a6');
      for (const z of [-196, -156, -116]) pave(world, -1273, z - 2, -1256, z + 2, 0xb3b0a6);
      for (const z0 of [-186, -146]) {
        const ctx = world.ctxAt(-1281, z0 + 8);
        for (const [x, z] of [[-1284, z0], [-1278, z0], [-1284, z0 + 16], [-1278, z0 + 16]]) solid(world, ctx.prop, x - 0.08, 0, z - 0.08, x + 0.08, 2.4, z + 0.08, 0x3a3d36, null, 'pole');
        ctx.prop.box(-1284.4, 2.4, z0 - 0.4, -1277.6, 2.55, z0 + 16.4, VH.col(0x5d6b3c), { bottom: true });
        for (let z = z0 + 1.5; z < z0 + 15; z += 1.2) {
          ctx.detail.box(-1281.05, 0, z - 0.4, -1280.95, 0.8, z + 0.4, VH.col(0x8a8f95));
        }
        world.physics.addBox(-1281.1, 0, z0 + 1, -1280.9, 0.8, z0 + 15, 'metal', F().SOLID | F().SHOTS);
      }
      for (const z of [-166, -126]) world.addProp('bench', -1276, 0, z, -PI / 2, 1);
      for (const z of [-206, -166, -126]) world.addProp('streetlight', -1289, 0, z, PI / 2, 1);

      // ---- The sports field in the south-west corner: a pitch inside a running track.
      {
        const T0 = { x0: -1370, z0: -390, x1: -1264, z1: -304 };
        ground(world, T0.x0, T0.z0, T0.x1, T0.z0 + 5, 'tartan');
        ground(world, T0.x0, T0.z1 - 5, T0.x1, T0.z1, 'tartan');
        ground(world, T0.x0, T0.z0 + 5, T0.x0 + 5, T0.z1 - 5, 'tartan');
        ground(world, T0.x1 - 5, T0.z0 + 5, T0.x1, T0.z1 - 5, 'tartan');
        ground(world, T0.x0 + 5, T0.z0 + 5, T0.x1 - 5, T0.z1 - 5, 'turf');
        keep(T0.x0, T0.z0, T0.x1, T0.z1, '#a0604a');
        keep(T0.x0 + 5, T0.z0 + 5, T0.x1 - 5, T0.z1 - 5, '#5d8a5a');
        const P = { x0: -1361, z0: -381, x1: -1273, z1: -313 };
        const L = (a, b, c, d) => mark(world, a, b, c, d, 0xf4f4ef, 0.02);
        L(P.x0, P.z0, P.x1, P.z0 + 0.15);
        L(P.x0, P.z1 - 0.15, P.x1, P.z1);
        L(P.x0, P.z0, P.x0 + 0.15, P.z1);
        L(P.x1 - 0.15, P.z0, P.x1, P.z1);
        L(-1317.08, P.z0, -1316.92, P.z1);
        for (const [x0, x1] of [[P.x0, P.x0 + 16], [P.x1 - 16, P.x1]]) {
          L(x0, -362, x1, -361.85);
          L(x0, -332.15, x1, -332);
          L(x0 === P.x0 ? x1 - 0.15 : x0, -362, x0 === P.x0 ? x1 : x0 + 0.15, -332);
        }
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * PI * 2;
          const x = -1317 + Math.cos(a) * 9;
          const z = -347 + Math.sin(a) * 9;
          L(x - 0.4, z - 0.4, x + 0.4, z + 0.4);
        }
        goal(world, P.x0 + 0.3, -347, PI / 2, 7.3);
        goal(world, P.x1 - 0.3, -347, -PI / 2, 7.3);
        for (const z of [-380, -314]) TK.floodMast(world, -1261, z, 14, -PI / 2, 18, 4);
        for (const z of [-370, -360, -334, -324]) world.addProp('bench', -1261, 0, z, -PI / 2, 1);
      }

      // ---- Outside the gate: the visitors' car park (north) and the memorial garden (south).
      {
        asphalt(world, -1108, GATE.z1, -1100, 24, 0x8a8a8a);
        asphalt(world, -1117, 24, -1093, 70, 0x8a8a8a);
        keep(-1117, GATE.z1, -1093, 70, '#62666b');
        const cars = TK.shells('fort visitors');
        for (let z = 27; z < 68; z += 2.7) {
          mark(world, -1117, z - 0.06, -1111, z + 0.06, 0xf4f4ef, 0.022);
          mark(world, -1099, z - 0.06, -1093, z + 0.06, 0xf4f4ef, 0.022);
        }
        let k = 0;
        for (let z = 28.35; z < 67; z += 2.7) {
          k++;
          if (k % 3 === 0) cars.add(-1114.2, z, -PI / 2, { y: 0, seed: k });
          if (k % 4 === 1) cars.add(-1095.8, z, PI / 2, { y: 0, seed: k + 50 });
        }
        cars.build(world);
        board(world, -1104, 2.4, 71, PI, 4.4, 1.0, ['VISITORS', 'REPORT TO THE GUARDROOM'], 'info', true);
        for (const z of [32, 52]) world.addProp('streetlight', -1105, 0, z, 0, 1);
      }
      {
        ground(world, -1118, -190, -1092, -22, 'lawn');
        ground(world, -1108, -188, -1104, -24, 'gravel');
        keep(-1118, -190, -1092, -22, '#7da35a');
        const ctx = world.ctxAt(-1105, -100);
        for (const [z0, z1] of [[-190, -150], [-142, -66], [-54, -22]]) {
          ctx.hedge.box(-1118, 0, z0, -1116.8, 1.3, z1, VH.col(0x355f2c));
          world.physics.addBox(-1118, 0, z0, -1116.8, 1.3, z1, 'hedge', F().ALL);
        }
        guardianTank(world, -1099, -60, PI / 2);
        board(world, -1104, 1.1, -54, PI / 2, 1.6, 0.5, ['BATTLE TANK · 1962-1994'], 'info');
        for (const z of [-104, -112, -120]) flagpole(world, -1112, z, 8);
        for (const z of [-104, -112, -120]) {
          const fx = -1112;
          ctx.prop.box(fx + 0.09, 6.9, z - 0.02, fx + 1.6, 7.9, z + 0.02, VH.col(z === -112 ? 0x1f6f6a : 0xd8c070));
        }
        solid(world, ctx.concrete, -1101, 0, -142, -1099, 1.6, -138, 0xd8d4cb, null, 'stone');
        board(world, -1101.05, 1.0, -140, -PI / 2, 1.6, 0.9, ['IN MEMORY OF', 'ALL WHO SERVED', 'FORT BREAKWATER'], 'plaque');
        for (const z of [-130, -150, -84]) world.addProp('bench', -1098, 0, z, -PI / 2, 1);
        for (const z of [-170, -130, -90, -40]) world.addProp('streetlight', -1103, 0, z, PI / 2, 1);
        for (const z of [-180, -160, -32]) world.addProp('treeB', -1096, 0, z, z, 0.9);
      }

      // ---- The rest of the gaps between them.
      // The soldiers' beats round the barracks are gravel paths (paint: they walk them).
      ground(world, -1371, -233, -1267, -227, 'gravel');
      ground(world, -1273, -227, -1267, -98, 'gravel');
      ground(world, -1371, -98, -1267, -92, 'gravel');
      // The yards between the barrack blocks.
      for (const z0 of [-185, -145]) {
        pave(world, -1360, z0, -1294, z0 + 18, 0xb3b0a6);
        keep(-1360, z0, -1294, z0 + 18, '#b3b0a6');
        for (const x of [-1346, -1310]) world.addProp('bench', x, 0, z0 + 9, 0, 1);
        world.addProp('streetlight', -1328, 0, z0 + 9, 0, 1);
        const ctx = world.ctxAt(-1328, z0 + 9);
        for (const x of [-1340, -1316]) {
          for (const dx of [-3, 3]) solid(world, ctx.detail, x + dx - 0.05, 0, z0 + 13.95, x + dx + 0.05, 1.9, z0 + 14.05, 0x8a8f95, null, 'pole');
          ctx.detail.box(x - 3, 1.85, z0 + 13.98, x + 3, 1.88, z0 + 14.02, VH.col(0xd8dcdf)); // a washing line
        }
      }
      // The post room and barber's by the parade ground.
      hut(world, -1302, -90, -1282, -70, 3.5, 0xd8d1bf, 's', -1292, 91, true);
      board(world, -1292, 2.9, -69.9, 0, 4.4, 0.55, ['POST ROOM · BARBER'], 'info');
      keep(-1302, -90, -1282, -70, '#d8d1bf');
      // The cookhouse's delivery yard.
      pave(world, -1243, 110, -1192, 148, 0xa7a49b);
      keep(-1243, 110, -1192, 148, '#a7a49b');
      armyLorry(world, -1215, 132, -PI / 2, 0x5d6b3c);
      jeep(world, -1232, 140, PI);
      // The officers' mess between the jeep park and the courts.
      hut(world, -1236, -240, -1204, -214, 6, 0xc9c1a8, 'e', -227, 91);
      board(world, -1203.9, 4.5, -227, PI / 2, 4.4, 0.6, ["OFFICERS' MESS"], 'info');
      keep(-1236, -240, -1204, -214, '#c9c1a8');
      pave(world, -1204, -246, -1182, -208, 0xb3b0a6);
      keep(-1204, -246, -1182, -208, '#b3b0a6');
      for (const z of [-236, -218]) world.addProp('bench', -1190, 0, z, -PI / 2, 1);
      for (const [x, z] of [[-1160, -200], [-1144, -186], [-1138, -150]]) world.addProp('treeB', x, 0, z, x, 0.9);
      for (const z of [-196, -180]) world.addProp('bench', -1150, 0, z, PI / 2, 1);
      // The generator house north of the fuel point.
      pave(world, -1490, 220, -1446, 274, 0xa7a49b);
      keep(-1490, 220, -1446, 274, '#a7a49b');
      hut(world, -1488, 226, -1470, 244, 4.5, 0xb6b1a5, 'e', 235, 101, true);
      board(world, -1469.9, 3.0, 235, PI / 2, 4, 0.55, ['GENERATOR HOUSE'], 'info');
      keep(-1488, 226, -1470, 244, '#b6b1a5');
      {
        const ctx = world.ctxAt(-1458, 240);
        for (const z of [230, 240, 250]) {
          solid(world, ctx.prop, -1462, 0, z - 1.6, -1452, 2.2, z + 1.6, 0x4b5320, null, 'metal');
          ctx.prop.box(-1460.2, 2.2, z - 0.2, -1459.8, 3.6, z + 0.2, VH.col(0x3a3d36));
          ctx.detail.box(-1452.05, 0.6, z - 1.2, -1451.95, 1.8, z + 1.2, VH.col(0x23261f));
        }
        solid(world, ctx.prop, -1486, 0, 252, -1478, 2.6, 262, 0x8a8f95, null, 'metal'); // the transformer
        board(world, -1477.9, 1.8, 257, PI / 2, 1.8, 0.8, ['DANGER', 'HIGH VOLTAGE'], 'brand');
        for (const z of [222.5, 271.5]) bagWall(world, -1466, z - 0.3, -1448, z + 0.3, 1.0);
      }

      // ---- The last bits of grass between them.
      ground(world, -1182, -248, -1156, -216, 'lawn');
      keep(-1182, -248, -1156, -216, '#7da35a');
      pave(world, -1282, -92, -1257, -62, 0xb3b0a6);
      keep(-1282, -92, -1257, -62, '#b3b0a6');
      board(world, -1268, 1.6, -63, 0, 3.0, 1.2, ['NOTICES', 'DUTY ROSTER · SPORTS · MESS MENU'], 'info', true);
      for (const x of [-1278, -1262]) world.addProp('bench', x, 0, -80, 0, 1);
      pave(world, -1492, 276, -1473, 328, 0xa7a49b);
      keep(-1492, 276, -1473, 328, '#a7a49b');
      crates(world, -1490, 300, 6, 50);
      jeep(world, -1482, 286, 0, 0x3a3d36);
      pave(world, -1196, -392, -1166, -334, 0xa7a49b);
      keep(-1196, -392, -1166, -334, '#a7a49b');
      pave(world, -1192, -308, -1168, -274, 0xa7a49b);
      keep(-1192, -308, -1168, -274, '#a7a49b');
      {
        // Beside the end of Meridian Boulevard: more parking (north) and the welcome sign (south).
        asphalt(world, -1093, 11, -1062, 48, 0x8a8a8a);
        keep(-1093, 11, -1062, 48, '#62666b');
        const cars = TK.shells('fort visitors 2');
        for (let x = -1091; x < -1063; x += 2.7) {
          mark(world, x - 0.06, 32, x + 0.06, 38, 0xf4f4ef, 0.022);
          mark(world, x - 0.06, 42, x + 0.06, 48, 0xf4f4ef, 0.022);
        }
        let k = 0;
        for (let x = -1089.65; x < -1064; x += 2.7) {
          k++;
          if (k % 3 !== 1) cars.add(x, 35.2, PI, { y: 0, seed: k + 90 });
          if (k % 2) cars.add(x, 45.2, 0, { y: 0, seed: k + 120 });
        }
        cars.build(world);
        ground(world, -1093, -48, -1062, -12, 'lawn');
        keep(-1093, -48, -1062, -12, '#7da35a');
        const ctx = world.ctxAt(-1078, -30);
        solid(world, ctx.concrete, -1088, 0, -27, -1068, 1.6, -25.8, 0xd8d4cb, null, 'stone');
        solid(world, ctx.prop, -1088.2, 1.6, -27.2, -1067.8, 1.75, -25.6, 0xb6b1a5, null, 'stone');
        board(world, -1078, 0.95, -25.75, 0, 17, 1.0, ['FORT BREAKWATER'], 'monolith');
        for (const x of [-1086, -1070]) {
          ctx.hedge.box(x - 2.5, 0, -24.5, x + 2.5, 0.5, -22.5, VH.col(0x6a8a3a));
          world.physics.addBox(x - 2.5, 0, -24.5, x + 2.5, 0.5, -22.5, 'hedge', F().ALL);
          ctx.detail.box(x - 2.3, 0.5, -24.3, x + 2.3, 0.62, -22.7, VH.col(0xd84a5a)); // solidity: passable (flowers on the bed)
        }
        for (const x of [-1084, -1078, -1072]) flagpole(world, x, -34, 8);
        for (const x of [-1084, -1078, -1072]) ctx.prop.box(x + 0.09, 6.9, -34.02, x + 1.6, 7.9, -33.98, VH.col(x === -1078 ? 0x1f6f6a : 0xd8c070));
        // A bus stop for the visitors.
        for (const x of [-1066, -1062.5]) solid(world, ctx.prop, x - 0.06, 0, -14.6, x + 0.06, 2.5, -14.48, 0x5a5f66, null, 'pole');
        ctx.prop.box(-1066.3, 2.5, -15.6, -1062.2, 2.62, -13.6, VH.col(0x5a5f66), { bottom: true });
        solid(world, ctx.prop, -1066.2, 0.3, -15.5, -1062.3, 2.4, -15.44, 0x9ec0cc, null, 'glass');
        world.addProp('bench', -1064.2, 0, -14.9, 0, 1);
        board(world, -1061.6, 2.2, -13.3, 0, 0.6, 0.6, ['BUS'], 'road', true);
      }

      // ---- Outside the gate, north of the car park: the Fort Breakwater Museum, its yard of old machines.
      {
        ground(world, -1118, 74, -1092, 200, 'lawn');
        ground(world, -1099, 106, -1095, 198, 'gravel');
        keep(-1118, 74, -1092, 200, '#7da35a');
        pave(world, -1117, 76, -1093, 106, 0xd8d4cb);
        TK.cabin(world, { x0: -1116, z0: 80, x1: -1100, z1: 102 }, 'e', { y0: 0, h: 4, wall: 0xd8d1bf, roof: 0x5d6b3c, door: 2.4, at: 91 });
        keep(-1116, 80, -1100, 102, '#d8d1bf');
        board(world, -1099.9, 3.4, 91, PI / 2, 5, 0.6, ['MUSEUM'], 'monolith');
        const ctx = world.ctxAt(-1108, 91);
        // Inside: glass cases down the middle, boards on the walls.
        for (const z of [85, 91, 97]) {
          solid(world, ctx.wood, -1110, 0, z - 1.2, -1106, 0.9, z + 1.2, 0x6b4e33, null, 'wood');
          ctx.screen.box(-1109.8, 0.9, z - 1.0, -1106.2, 1.25, z + 1.0, VH.col(0xbfe0f0, 0.45));
          world.physics.addBox(-1110, 0.9, z - 1.2, -1106, 1.25, z + 1.2, 'glass', F().SOLID | F().SHOTS);
        }
        board(world, -1115.8, 2.0, 86, PI / 2, 3.4, 1.0, ['THE FORT, 1951', 'BUILT TO GUARD THE BAY'], 'plaque');
        board(world, -1115.8, 2.0, 96, PI / 2, 3.4, 1.0, ['THE AIRSTRIP', 'OPENED IN 1968'], 'plaque');
        board(world, -1108, 2.0, 80.2, 0, 3.4, 1.0, ['THE GREAT STORM OF 1989', 'THE FORT TAKES IN THE CITY'], 'plaque');
        board(world, -1094, 2.0, 108, PI / 2, 3.8, 1.2, ['FORT BREAKWATER MUSEUM', 'OPEN DAILY · FREE ENTRY'], 'plaque', true);
        // An old helicopter on a plinth.
        {
          const hx = -1105, hz = 128;
          ctx.concrete.box(hx - 3, 0, hz - 6, hx + 3, 0.8, hz + 6, VH.col(0xc9c4b6));
          ctx.prop.box(hx - 1.2, 0.8, hz - 3, hx + 1.2, 3.0, hz + 1.6, VH.col(0x56603a));
          ctx.prop.box(hx - 1.15, 1.7, hz - 3.6, hx + 1.15, 2.9, hz - 3.0, VH.col(0x1d2832));
          ctx.prop.box(hx - 0.3, 1.9, hz + 1.6, hx + 0.3, 2.5, hz + 8.5, VH.col(0x56603a));
          ctx.prop.box(hx - 0.08, 2.0, hz + 7.8, hx + 0.08, 3.6, hz + 8.6, VH.col(0x56603a));
          ctx.prop.box(hx - 0.15, 3.0, hz - 0.5, hx + 0.15, 3.5, hz - 0.2, VH.col(0x3a3d36));
          ctx.prop.box(hx - 0.2, 3.45, hz - 5.6, hx + 0.2, 3.52, hz + 4.9, VH.col(0x2a2c24));
          ctx.prop.box(hx - 5.2, 3.45, hz - 0.55, hx + 5.2, 3.52, hz - 0.15, VH.col(0x2a2c24));
          for (const s of [-1, 1]) ctx.prop.box(hx + s * 1.3 - 0.06, 0.8, hz - 2.6, hx + s * 1.3 + 0.06, 1.0, hz + 1.2, VH.col(0x3a3d36));
          world.physics.addBox(hx - 3, 0, hz - 6, hx + 3, 0.8, hz + 6, 'wall', F().ALL);
          world.physics.addBox(hx - 1.3, 0.8, hz - 3.6, hx + 1.3, 3.0, hz + 1.6, 'metal', F().ALL);
          world.physics.addBox(hx - 0.3, 1.9, hz + 1.6, hx + 0.3, 3.6, hz + 8.6, 'metal', F().ALL);
          board(world, hx + 3.05, 0.45, hz, PI / 2, 2.0, 0.5, ['SCOUT HELICOPTER · 1971'], 'info');
        }
        // A field gun and an old jeep.
        {
          const gx = -1105, gz = 152;
          ctx.concrete.box(gx - 2.5, 0, gz - 3, gx + 2.5, 0.5, gz + 3, VH.col(0xc9c4b6));
          ctx.prop.box(gx - 0.9, 0.5, gz - 0.8, gx + 0.9, 1.5, gz + 0.8, VH.col(0x56603a));
          for (const s of [-1, 1]) CNK().wheel(ctx.prop, gx + s * 1.1, 1.15, gz, 0.65, 0.25, 0, 0x2a2c24);
          WNK().beam(ctx.prop, gx, 1.3, gz - 0.2, gx, 1.9, gz - 3.4, 0.16, 0x56603a);
          for (const s of [-1, 1]) WNK().beam(ctx.prop, gx + s * 0.3, 0.7, gz + 0.6, gx + s * 1.2, 0.55, gz + 2.8, 0.14, 0x56603a);
          world.physics.addBox(gx - 2.5, 0, gz - 3, gx + 2.5, 0.5, gz + 3, 'wall', F().ALL);
          world.physics.addBox(gx - 1.4, 0.5, gz - 1.0, gx + 1.4, 1.9, gz + 2.9, 'metal', F().ALL);
          world.physics.addBox(gx - 0.2, 1.2, gz - 3.5, gx + 0.2, 2.0, gz - 1.0, 'metal', F().ALL); // the barrel
          board(world, gx + 2.55, 0.3, gz, PI / 2, 1.8, 0.4, ['FIELD GUN · 1958'], 'info');
          jeep(world, -1105, 176, PI, 0x6b6545);
          board(world, -1102.5, 0.6, 176, PI / 2, 1.6, 0.5, ['JEEP · 1962'], 'info', true);
        }
        for (const z of [118, 140, 164, 188]) world.addProp('bench', -1114, 0, z, PI / 2, 1);
        for (const z of [112, 160, 196]) world.addProp('streetlight', -1093.5, 0, z, -PI / 2, 1);
      }

      flushBoards(world);
    }

    static registerPlaces(world, places) {
      if (!world.fort) return;
      places.add('fort_gate', { name: 'The gate of Fort Breakwater, Meridian Boulevard', x: WALL.x1 + 30, z: GATE.z1 + 14, yaw: -Math.PI / 2, kind: 'fort', district: 'fort' });
      places.add('fort_motor_pool', { name: 'The motor pool, Fort Breakwater', x: -1236, z: 250, yaw: Math.PI / 2, kind: 'fort', district: 'fort' });
      places.add('fort_airstrip', { name: 'The airstrip, Fort Breakwater', x: STRIP.x + STRIP.w / 2 + 6, z: 300, yaw: -Math.PI / 2, kind: 'fort', district: 'fort' });
      places.add('fort_helipad', { name: 'The helipads, Fort Breakwater', x: HELIPADS[0].x + 16, z: -290, yaw: -Math.PI / 2, kind: 'fort', district: 'fort' });
      // 4.0: the grounds (Fort._grounds).
      if (!world.fort.grounds) return;
      places.add('fort_range', { name: 'The rifle range, Fort Breakwater', x: -1462, z: 106, yaw: Math.PI, kind: 'fort', district: 'fort' });
      places.add('fort_assault_course', { name: 'The assault course, Fort Breakwater', x: -1345, z: 228, yaw: Math.PI, kind: 'fort', district: 'fort' });
      places.add('fort_parade', { name: 'The parade ground, Fort Breakwater', x: -1283, z: 58, yaw: Math.PI, kind: 'fort', district: 'fort' });
      places.add('fort_water_tower', { name: 'The water tower, Fort Breakwater', x: -1155, z: -215, yaw: Math.PI, kind: 'fort', district: 'fort' });
      places.add('fort_memorial', { name: 'The memorial garden, Fort Breakwater', x: -1106, z: -80, yaw: Math.PI, kind: 'fort', district: 'fort' });
      places.add('fort_visitors', { name: "The visitors' car park, Fort Breakwater", x: -1104, z: 45, yaw: Math.PI, kind: 'fort', district: 'fort' });
    }

    // ------------------------------------------------------------ runtime
    constructor(game) {
      this.game = game;
      this.ok = !!game.world.fort;
      if (!this.ok) return;
      this.saveKey = null;
      this.soldiers = [];
      this.alarm = false;
      this.warn = -1; // seconds left of the warning, -1 when none
      this._clearT = 0;
      this._sawT = 0;
      this.spots = [];
      const V = game.vehicles;
      const add = (type, x, z, yaw, color) => {
        if (!VH.Vehicle.typeSpec(type)) return;
        this.spots.push(V.addFixedSpot({
          type, x, z, yaw, color, r: type === 'talon' ? 12 : type === 'warden' ? 11 : 6,
          onSpawn: (v) => {
            v.military = true;
          },
        }));
      };
      add('bastion', -1196, 200, -Math.PI / 2);
      add('bastion', -1196, 225, -Math.PI / 2);
      add('scout', -1196, 260, -Math.PI / 2, 0x4b5320);
      add('scout', -1196, 278, -Math.PI / 2, 0x5d6b3c);
      add('scout', -1196, 296, -Math.PI / 2, 0x4b5320);
      add('talon', STRIP.x, STRIP.z1 - 30, Math.PI);
      add('warden', HELIPADS[0].x, HELIPADS[0].z, -Math.PI / 2);
      this._posts = Fort._posts();
      this._buildHud();
      this._buildAnimated();
      this._bind();
    }

    /** Where the soldiers stand or walk. */
    static _posts() {
      const posts = [
        { x: WALL.x1 + 6, z: GATE.z0 - 4, heading: Math.PI / 2 },
        { x: WALL.x1 + 6, z: GATE.z1 + 4, heading: Math.PI / 2 },
        { x: HELIPADS[0].x + 16, z: HELIPADS[0].z + 4, heading: Math.PI / 2 },
        { x: -1230, z: 190, heading: -Math.PI / 2 },
        { x: -1230, z: 300, heading: -Math.PI / 2 },
        { x: PARADE.x0 + 10, z: PARADE.z0 + 10, route: [[PARADE.x0 + 10, PARADE.z0 + 10], [PARADE.x1 - 10, PARADE.z0 + 10], [PARADE.x1 - 10, PARADE.z1 - 10], [PARADE.x0 + 10, PARADE.z1 - 10]] },
        { x: STRIP.x + 26, z: -300, route: [[STRIP.x + 26, -300], [STRIP.x + 26, 300]] },
        { x: -1270, z: -230, route: [[-1270, -230], [-1270, -95], [-1375, -95], [-1375, -230]] },
        { x: -1190, z: 120, route: [[-1190, 120], [-1190, 350], [-1300, 350], [-1300, 120]] },
      ];
      for (const [x, z] of TOWERS) posts.push({ x, z, hold: true, tower: true, heading: Math.atan2(CENTER.x - x, CENTER.z - z) + Math.PI });
      return posts;
    }

    _bind() {
      VH.events.on('vehicle:enter', (e) => {
        if (!this.ok || !e.v.military || !e.v.fixedSpot) return;
        this._raise('steal');
        const pol = this.game.police;
        if (pol && !(this.game.missions && this.game.missions.suppressHeat)) {
          pol.setLevel(5, 'military');
          pol._sawPlayer();
          pol._dispatch && pol._dispatch('report', { kind: 'stealMilitary', x: e.v.pos.x, z: e.v.pos.z, heat: 5 });
        }
      });
      VH.events.on('agent:died', (e) => {
        if (!this.ok || !e.agent || e.agent.faction !== 'army' || e.source !== 'player') return;
        const pol = this.game.police;
        if (pol) {
          pol.crime('killSoldier', e.agent.pos.x, e.agent.pos.z);
          if (!(this.game.missions && this.game.missions.suppressHeat) && pol.level < 4) {
            pol.setLevel(4, 'military');
            pol._sawPlayer();
          }
        }
        this._raise('kill');
      });
      VH.events.on('gunshot', (e) => {
        if (!this.ok || !e.byPlayer) return;
        if (this._inside(e.x, e.z, 40)) this._raise('shots');
      });
      VH.events.on('agent:hurt', (e) => {
        if (this.ok && e.agent && e.agent.faction === 'army' && e.source === 'player') this._raise('hit');
      });
    }

    _inside(x, z, pad) {
      const p = pad || 0;
      return x > WALL.x0 - p && x < WALL.x1 + p && z > WALL.z0 - p && z < WALL.z1 + p;
    }

    /** Sound the alarm: everybody fights. */
    _raise() {
      if (this.alarm) return;
      this.alarm = true;
      this.warn = -1;
      this._hud(false);
      for (const s of this.soldiers) {
        if (s.a.dead || s.a.removed) continue;
        s.a.brain.hostile = true;
        s.a.brain.setAlert(s.a);
      }
      this.game.hud.notify({ title: 'Fort Breakwater', text: 'The alarm is up. Get out.', icon: '⚠', tone: 'bad' });
    }

    // ---------------------------------------------------------------- HUD
    _buildHud() {
      const el = document.createElement('div');
      el.className = 'vh-restricted';
      el.innerHTML = '<div class="vh-restricted-title">RESTRICTED AREA</div><div class="vh-restricted-sub">Leave now <span class="vh-restricted-count">3</span></div>';
      this.game.hud.root.appendChild(el);
      this.hudEl = el;
      this.countEl = el.querySelector('.vh-restricted-count');
    }

    _hud(on, n) {
      if (!this.hudEl) return;
      this.hudEl.classList.toggle('visible', !!on);
      if (on && this.countEl.textContent !== String(n)) this.countEl.textContent = String(n);
    }

    _buildAnimated() {
      const g = this.game;
      const f = g.world.fortFlag;
      if (f) {
        // Our own flag: teal and sand halves with a white star.
        const c = document.createElement('canvas');
        c.width = 128;
        c.height = 80;
        const x = c.getContext('2d');
        x.fillStyle = '#1f6f6a';
        x.fillRect(0, 0, 128, 40);
        x.fillStyle = '#d8c070';
        x.fillRect(0, 40, 128, 40);
        x.fillStyle = '#ffffff';
        x.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? 9 : 22;
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          x.lineTo(40 + Math.cos(a) * r, 40 + Math.sin(a) * r);
        }
        x.fill();
        const tex = new THREE.CanvasTexture(c);
        if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
        this.flagGeo = new THREE.PlaneGeometry(3.2, 2, 12, 1);
        this.flagGeo.translate(1.6, -1, 0);
        this.flagBase = Float32Array.from(this.flagGeo.attributes.position.array);
        this.flag = new THREE.Mesh(this.flagGeo, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.9 }));
        this.flag.position.set(f.x, f.y, f.z);
        g.scene.add(this.flag);
        // 4.0: the flags by the parade ground, one mesh for all six (_waveParade).
        const pf = g.world.fortParadeFlags;
        if (pf && pf.length) {
          const one = new THREE.PlaneGeometry(2.4, 1.5, 8, 1);
          one.translate(1.2, -0.75, 0);
          const n = one.attributes.position.count;
          const pos = new Float32Array(n * 3 * pf.length);
          const uv = new Float32Array(n * 2 * pf.length);
          const idx = [];
          pf.forEach((p, k) => {
            for (let i = 0; i < n; i++) {
              pos[(k * n + i) * 3] = p.x + one.attributes.position.getX(i);
              pos[(k * n + i) * 3 + 1] = p.y + one.attributes.position.getY(i);
              pos[(k * n + i) * 3 + 2] = p.z;
              uv[(k * n + i) * 2] = one.attributes.uv.getX(i);
              uv[(k * n + i) * 2 + 1] = one.attributes.uv.getY(i);
            }
            for (let i = 0; i < one.index.count; i++) idx.push(k * n + one.index.getX(i));
          });
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
          geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
          geo.setIndex(idx);
          geo.computeVertexNormals();
          geo.computeBoundingSphere();
          this.paradeGeo = geo;
          this.paradeBase = Float32Array.from(pos);
          this.paradeN = n;
          this.paradePoles = pf;
          this.paradeFlags = new THREE.Mesh(geo, this.flag.material);
          this.paradeFlags.name = 'fort parade flags';
          g.scene.add(this.paradeFlags);
        }
      }
      const r = g.world.fortRadar;
      if (r) {
        const dish = new THREE.Group();
        const m = new THREE.MeshStandardMaterial({ color: 0xd8dcdf, roughness: 0.6, side: THREE.DoubleSide });
        const bowl = new THREE.Mesh(new THREE.SphereGeometry(3.4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 3.2), m);
        bowl.rotation.x = Math.PI / 2 + 0.5;
        bowl.position.y = 2.4;
        dish.add(bowl);
        dish.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, 2.4, 8).translate(0, 1.2, 0), m));
        dish.position.set(r.x, r.y, r.z);
        g.scene.add(dish);
        this.radar = dish;
      }
      this._t = 0;
    }

    // ------------------------------------------------------------- frame
    update(dt) {
      if (!this.ok) return;
      const g = this.game;
      this._t += dt;
      if (this.radar) this.radar.rotation.y += dt * 0.9;
      if (this.flag) this._wave();
      const p = g.player;
      const v = p.vehicle;
      const pos = p.pos;
      const d = Math.hypot(pos.x - CENTER.x, pos.z - CENTER.z);
      if (this.paradeFlags && d < 520) this._waveParade();
      // Soldiers come and go with Jay.
      if (d < 340 && this.soldiers.length === 0) this._spawnSoldiers();
      else if (d > 430 && this.soldiers.length) this._clearSoldiers();
      // The restricted area: inside the walls (or flying low over them).
      const alt = v && v.flying ? v.altitude || 0 : 0;
      const inside = this._inside(pos.x, pos.z) && alt < 120 && !p.isDead && g.state === 'playing';
      const jobArea = g.missions && g.missions.run && g.missions.suppressHeat;
      if (inside && !jobArea) {
        if (!this.alarm) {
          if (this.warn < 0) this.warn = 3;
          this.warn -= dt;
          this._hud(true, Math.max(1, Math.ceil(this.warn)));
          if (this.warn <= 0) this._raise('trespass');
        }
        if (this.alarm) {
          // Inside with the alarm up: four stars, and they always know where he is.
          this._sawT -= dt;
          if (this._sawT <= 0) {
            this._sawT = 1;
            const pol = g.police;
            if (pol && pol.level < 4) pol.setLevel(4, 'military');
            if (pol) pol._sawPlayer();
          }
        }
      } else if (this.warn >= 0) {
        this.warn = -1;
        this._hud(false);
      }
      // Gone and forgotten: the alarm resets once he's well away and the heat is off.
      if (this.alarm && d > 450 && (!g.police || g.police.level === 0)) {
        this._clearT += dt;
        if (this._clearT > 20) {
          this.alarm = false;
          this._clearT = 0;
        }
      } else this._clearT = 0;
      this._siren(dt, d);
    }

    _wave() {
      const pos = this.flagGeo.attributes.position;
      const base = this.flagBase;
      const t = this._t;
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3];
        pos.array[i * 3 + 2] = Math.sin(x * 2.2 - t * 5) * 0.18 * (x / 3.2);
      }
      pos.needsUpdate = true;
    }

    /** The parade ground's six flags (one mesh), waving out of step with each other. */
    _waveParade() {
      const pos = this.paradeGeo.attributes.position;
      const base = this.paradeBase;
      const t = this._t;
      const n = this.paradeN;
      for (let k = 0; k < this.paradePoles.length; k++) {
        const p = this.paradePoles[k];
        for (let i = k * n; i < (k + 1) * n; i++) {
          const lx = base[i * 3] - p.x;
          pos.array[i * 3 + 2] = p.z + Math.sin(lx * 2.4 - t * 5 + k * 0.9) * 0.16 * (lx / 2.4);
        }
      }
      pos.needsUpdate = true;
    }

    _siren(dt, d) {
      const g = this.game;
      const audio = g.audio;
      if (!audio || !audio.ready || !audio.createSiren) return;
      const on = this.alarm && d < 700;
      if (on && !this.voice) this.voice = audio.createSiren({ style: 'wail' });
      if (this.voice) {
        const gain = on ? 0.55 / (1 + Math.pow(d / 160, 1.4)) : 0;
        this.voice.update({ gain, pan: g.vehicleFeedback ? g.vehicleFeedback._pan(CENTER.x, CENTER.z) : 0, style: 'wail', dopplerRate: 0.82 });
        if (!on && this.voice) {
          this.voice.stop();
          this.voice = null;
        }
      }
    }

    _spawnSoldiers() {
      const g = this.game;
      for (const post of this._posts) {
        const look = Object.assign({}, ARMY_LOOK, { skin: VH.Crowd.randomLook().skin });
        const a = g.crowd.spawn(post.x, post.z, { look, faction: 'army', role: 'enemy', persistent: true, health: 120, armor: 60, heading: post.heading || 0, name: 'Soldier' });
        a.weapon = 'rifle';
        const opts = { weapon: 'rifle', accuracy: post.tower ? 0.42 : 0.5, hostile: this.alarm, alert: this.alarm, guard: post.tower ? { x: post.x, z: post.z, r: 0.6 } : { x: post.x, z: post.z, r: post.route ? 120 : 14 } };
        a.brain = new (soldierBrain())(g.combat, opts, this, post);
        if (post.tower) {
          a.pos.y = TOWER_Y;
          a.pos.x = post.x;
          a.pos.z = post.z;
        }
        this.soldiers.push({ a, post });
      }
    }

    _clearSoldiers() {
      for (const s of this.soldiers) if (!s.a.removed) this.game.crowd.remove(s.a);
      this.soldiers = [];
    }

    blips(out, missionRunning) {
      if (!this.ok) return; // parked military vehicles show during jobs too
      for (const s of this.spots) {
        const v = s.v;
        if (!v || v.removed || v.wrecked || v.driver) continue;
        if (Math.hypot(v.pos.x - s.x, v.pos.z - s.z) > 30) continue;
        out.push({ x: v.pos.x, z: v.pos.z, type: v.kind === 'tank' ? 'tank' : v.kind === 'heli' ? 'heli' : v.kind === 'plane' ? 'plane' : 'car', heading: v.yaw, noRim: true, label: v.name });
      }
      if (this.alarm) {
        for (const s of this.soldiers) if (!s.a.dead && !s.a.removed) out.push({ x: s.a.pos.x, z: s.a.pos.z, type: 'enemy', noRim: true });
      }
    }

    stop() {
      if (!this.ok) return;
      this._hud(false);
      if (this.voice) {
        this.voice.stop();
        this.voice = null;
      }
    }

    reset() {
      if (!this.ok) return;
      this.stop();
      this._clearSoldiers();
      this.alarm = false;
      this.warn = -1;
      this._clearT = 0;
    }
  }

  // ------------------------------------------------------------------ map
  VH.MapPainters = VH.MapPainters || [];
  VH.MapPainters.push((g, layout, o) => {
    const f = layout.fort;
    if (!f) return;
    const R = o.R;
    const W = f.wall;
    g.fillStyle = 'rgba(120, 124, 96, 0.35)';
    R(W.x0, W.z0, W.x1, W.z1);
    g.fillStyle = '#4d5157';
    R(f.strip.x - f.strip.w / 2, f.strip.z0, f.strip.x + f.strip.w / 2, f.strip.z1);
    g.fillStyle = '#62666b';
    R(f.roadX - 6, -370, f.roadX + 6, 370);
    R(f.parade.x1, f.gate.z0 + 1, W.x1, f.gate.z1 - 1);
    R(f.strip.x + f.strip.w / 2, 240, f.roadX - 6, 256);
    R(f.strip.x + f.strip.w / 2, -296, f.roadX - 6, -284);
    g.fillStyle = '#9b9a92';
    R(f.parade.x0, f.parade.z0, f.parade.x1, f.parade.z1);
    R(f.roadX + 6, f.motor.z0, f.motor.x1, f.motor.z1);
    for (const h of f.helipads) R(h.x - 12, h.z - 12, h.x + 12, h.z + 12);
    g.fillStyle = 'rgba(240, 240, 235, 0.8)';
    for (let z = f.strip.z0 + 40; z < f.strip.z1 - 40; z += 40) R(f.strip.x - 0.6, z, f.strip.x + 0.6, z + 22);
    // 4.0: the grounds (Fort._grounds), background first.
    for (const [x0, z0, x1, z1, col] of f.grounds || []) {
      g.fillStyle = col;
      R(x0, z0, x1, z1);
    }
    const bld = (x0, z0, x1, z1, col) => {
      g.fillStyle = 'rgba(0, 0, 0, 0.3)';
      R(x0 + 2, z0 + 2, x1 + 2, z1 + 2);
      g.fillStyle = col;
      R(x0, z0, x1, z1);
    };
    bld(f.hq.x0, f.hq.z0, f.hq.x1, f.hq.z1, '#c9c1a8');
    for (const b of f.barracks) bld(b.x0, b.z0, b.x1, b.z1, '#c2bb9c');
    bld(f.roadX + 12, f.motor.z1 - 1, f.motor.x1, f.motor.z1 + 16, '#a9a48f');
    bld(f.strip.x - f.strip.w / 2 - 52, 280, f.strip.x - f.strip.w / 2 - 8, 320, '#a8a59a');
    for (const [x, z] of f.fuel) {
      g.fillStyle = '#c8c4b6';
      o.circle(x, z, 6);
    }
    // The walls.
    g.fillStyle = '#d9d4c6';
    R(W.x0 - 0.6, W.z0 - 0.6, W.x1 + 0.6, W.z0 + 0.6);
    R(W.x0 - 0.6, W.z1 - 0.6, W.x1 + 0.6, W.z1 + 0.6);
    R(W.x0 - 0.6, W.z0, W.x0 + 0.6, W.z1);
    R(W.x1 - 0.6, W.z0, W.x1 + 0.6, f.gate.z0);
    R(W.x1 - 0.6, f.gate.z1, W.x1 + 0.6, W.z1);
    g.fillStyle = '#5d6b3c';
    for (const [x, z] of f.towers) R(x - 2.2, z - 2.2, x + 2.2, z + 2.2);
  });

  VH.Fort = Fort;
})();
