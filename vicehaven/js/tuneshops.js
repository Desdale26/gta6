/*
 * tuneshops.js — Torque Monkeys: the tuning garages. Drive into the bay and
 * stop, and the tuning menu opens round the car with an orbiting camera:
 * performance (engine, turbo, brakes, suspension, nitro, tyres, tyre smoke)
 * and looks (rims, spoilers, bonnets, body kits, paint, finishes, liveries,
 * neon, tint, horns, a custom plate). Every change shows on the car as you
 * pick it; E buys it. What the parts are and what they do: tuning.js.
 *
 *   VH.TuneShops.plan(layout)              takes one car park in Ironside and one in Southgate
 *   VH.TuneShops.buildLot(world, ctx, lot) builds one: the workshop with its wide roller door, a
 *                                          turntable bay inside, and (Ironside) the lock-up next door
 *                                          (garage.js runs it) and the front office
 *   new VH.TuneShops(game)                 the menu, the camera, the bill
 *
 * Keys in the menu: W / S (or the stick) the row, A / D the option, E buys it,
 * Space (or B) done. Prices come down with the Street Rep perk 'tune' (rep.js).
 * Cars and bikes only (tuning.js says what each can have); never a police car,
 * and not with the police watching.
 *
 * Each shop is laid out in its car park's frame (stores.js): u runs along the
 * street front, v runs in from the front edge of the lot.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp } = VH.math;
  const SALT = 'torque-monkeys-1';
  // Where the shops go: [district, the lot to take (the layout is fixed), the room it needs (W x D)].
  const SITES = [
    ['ironside', 'n_ironside_27_l9', 50, 34, true],
    ['southgate', 'f_southgate_41_l1', 20, 29, false],
  ];
  const WALL_H = 7.0; //  top of the walls above the kerb
  const CEIL = 6.3; //    inside ceiling above the kerb
  const DOOR_W = 7.0; //  the bay's roller door
  const DOOR_H = 4.6;
  const BAY_W = 16; //    the bay inside, across and in
  const BAY_D = 17;
  const LOCK_W = 17; //   the lock-up inside (garage.js: four bays along its back)
  const OFFICE_W = 8;
  const BRAND = { sign: ['TORQUE MONKEYS', 'PERFORMANCE · STYLE'], bg: ['#1b1b1f', '#34343c'], fg: '#ffb21f', band: 0xff8a1f, trim: 0x1b1b1f };
  const DISTRICT_NAME = { ironside: 'Ironside', southgate: 'Southgate' };
  const REPEAT0 = 0.36; // seconds before a held key repeats in the menu
  const REPEAT = 0.1;

  let K = null; // the frame helpers from stores.js

  function kit() {
    if (!K) K = VH.Stores && VH.Stores.kit;
    return K;
  }

  /** Which way the lot can face a street with room for the shop. */
  function fit(lot, W, D) {
    for (const side of ['s', 'n', 'e', 'w']) {
      if (!lot.front[side]) continue;
      const f = kit().frameFor(lot, side);
      if (f.W >= W && f.D >= D) return side;
    }
    return null;
  }

  // ------------------------------------------------------------ the shop
  function buildShop(world, ctx, s) {
    const { KERB, T, P, rect } = kit();
    const f = s.f;
    const D = kit().drawer(ctx, f);
    const rng = new VH.RNG(s.seed);
    const a0 = s.a0;
    const a1 = s.a1;
    const v0 = s.vb0;
    const v1 = s.vb1;
    const y0 = KERB;
    const yTop = KERB + WALL_H;
    const yc = y0 + CEIL;
    const band = VH.col(BRAND.band);
    const trim = VH.col(BRAND.trim);
    const wallCol = VH.col(rng.pick([0x9aa0a6, 0x8c939a, 0xa3a7ab]));
    const seed = rng.range(0, 100);
    const blankF = { style: 0, bay: 4, seed };
    const shopF = { ww: 0.9, wh: 0.82, style: 4, bay: 2.6, seed };
    const lot = s.lot;
    const metal = VH.col(0x2b2f35);
    const steel = VH.col(0x8a9097);
    const yellow = VH.col(0xf2c500);
    const black = VH.col(0x16171a);
    const FLAGS = VH.COLLIDE.ALL;
    const W = f.W;
    const doors = [[s.bay.d0, s.bay.d1, DOOR_H]];
    if (s.lock) doors.push([s.lock.d0, s.lock.d1, DOOR_H]);
    if (s.office) doors.push([s.office.d0, s.office.d1, 2.4]);

    // --- forecourt: asphalt round the building, guide lines to the doors, hazard strips at them
    for (const [u0, q0, u1, q1] of [[0, 0, W, v0], [0, v1, W, f.D], [0, v0, a0, v1], [a1, v0, W, v1]]) {
      if (u1 - u0 < 0.05 || q1 - q0 < 0.05) continue;
      const r = rect(f, u0, q0, u1, q1);
      ctx.asphaltTop.topRect(r[0], r[1], r[2], r[3], KERB, VH.col(0xc4c4c4), 6);
    }
    const flat = { skip: { n: true, s: true, e: true, w: true } };
    const mark = (u0, q0, u1, q1, col) => {
      const r = rect(f, u0, q0, u1, q1);
      ctx.marks.box(r[0], KERB, r[1], r[2], KERB + 0.001, r[3], col, flat);
    };
    for (const [d0, d1, h] of doors) {
      if (h < 3) continue;
      mark(d0 + 0.2, 0.8, d0 + 0.34, v0 - 0.6, yellow);
      mark(d1 - 0.34, 0.8, d1 - 0.2, v0 - 0.6, yellow);
      for (let u = d0, i = 0; u < d1 - 0.01; u += 0.5, i++) mark(u, v0 - 0.5, Math.min(u + 0.5, d1), v0 - 0.05, i % 2 ? black : yellow);
    }
    // A chequered strip across the bay's way in.
    for (let u = s.bay.d0 + 0.4, i = 0; u < s.bay.d1 - 0.4; u += 0.4, i++) {
      mark(u, v0 - 3.4, u + 0.4, v0 - 3.0, i % 2 ? black : VH.col(0xeeeeee));
      mark(u, v0 - 3.0, u + 0.4, v0 - 2.6, i % 2 ? VH.col(0xeeeeee) : black);
    }
    // Customer parking along the forecourt beyond the building, painted bays.
    if (W - a1 > 8) {
      for (let q = 3; q + 2.8 < v1; q += 3) mark(a1 + 2, q, W - 1.2, q + 0.12, VH.col(0xe8e8e0));
    }

    // --- shell
    const wallBox = (u0, q0, u1, q1, h0, h1, skipLocal, bottom) =>
      D.box('b', u0, h0, q0, u1, h1, q1, wallCol, { skipLocal, bottom, skip: { top: true } });
    const leftStreet = !!lot.front[D.sides.left] && a0 < 1;
    const rightStreet = !!lot.front[D.sides.right] && W - a1 < 1;
    wallBox(a0, v1 - T, a1, v1, y0, yTop, ['front']);
    wallBox(a0, v0, a0 + T, v1 - T, y0, yTop, ['right', 'front']);
    wallBox(a1 - T, v0, a1, v1 - T, y0, yTop, ['left', 'front']);
    if (leftStreet) D.facade(a0, v1, a0, v0, y0, WALL_H, -1, 0, wallCol, blankF);
    if (rightStreet) D.facade(a1, v0, a1, v1, y0, WALL_H, 1, 0, wallCol, blankF);
    // Inside walls between the rooms (each room draws its own side: only their colliders here).
    const parts = [s.bay.u1];
    if (s.lock) parts.push(s.lock.u1);
    // The front: wall pieces between the doors, the lintels over them, a fascia band.
    const cuts = doors.slice().sort((p, q) => p[0] - q[0]);
    let u = a0 + T;
    // (The office's front is glass: shop windows in the facade.)
    const faceOf = (u0) => (s.office && u0 >= s.office.u0 - T - 0.01 ? shopF : blankF);
    for (const [d0, d1, h] of cuts) {
      if (d0 - u > 0.02) {
        wallBox(u, v0, d0, v0 + T, y0, yTop, ['front', 'back']);
        D.facade(u, v0, d0, v0, y0, WALL_H, 0, -1, wallCol, faceOf(u));
      }
      wallBox(d0, v0, d1, v0 + T, y0 + h, yTop, ['back'], true);
      D.facade(d0, v0, d1, v0, y0 + h, WALL_H - h, 0, -1, wallCol, blankF);
      u = d1;
    }
    if (a1 - T - u > 0.02) {
      wallBox(u, v0, a1 - T, v0 + T, y0, yTop, ['front', 'back']);
      D.facade(u, v0, a1, v0, y0, WALL_H, 0, -1, wallCol, faceOf(u));
    }
    D.facade(a0, v0, a0 + T, v0, y0, WALL_H, 0, -1, wallCol, blankF);
    // The fascia: an orange band with a dark trim line, the length of the front.
    D.box('b', a0 - 0.15, y0 + DOOR_H + 0.4, v0 - 0.25, a1 + 0.15, yTop + 0.25, v0, band, { bottom: true });
    D.box('prop', a0 - 0.16, y0 + DOOR_H + 0.26, v0 - 0.27, a1 + 0.16, y0 + DOOR_H + 0.4, v0, trim, { bottom: true });
    // The roller doors' guides and drums (garage.js and the menu move the doors themselves).
    for (const [d0, d1, h] of doors) {
      if (h < 3) continue;
      D.box('prop', d0 - 0.14, y0, v0 - 0.08, d0, y0 + h, v0 + T, metal);
      D.box('prop', d1, y0, v0 - 0.08, d1 + 0.14, y0 + h, v0 + T, metal);
      D.box('prop', d0, y0 + h - 0.32, v0 + 0.04, d1, y0 + h, v0 + 0.12, steel, { bottom: true });
      D.box('interior', d0 - 0.1, y0 + h, v0 + T, d1 + 0.1, y0 + h + 0.6, v0 + T + 0.6, VH.col(0x5d636a), { bottom: true });
    }
    // Roof: a metal deck, parapet, extraction fans and a roof sign frame.
    const r = rect(f, a0, v0 - 0.25, a1, v1);
    ctx.b.quad([r[0], yTop, r[3]], [r[2], yTop, r[3]], [r[2], yTop, r[1]], [r[0], yTop, r[1]], [0, 1, 0], VH.col(0x7d8186), null, null, [0, 0, -1, seed]);
    const par = VH.colMul(wallCol, 0.85);
    D.box('b', a0, yTop, v1 - 0.25, a1, yTop + 0.5, v1, par);
    D.box('b', a0, yTop, v0 + T - 0.25, a0 + 0.25, yTop + 0.5, v1 - 0.25, par);
    D.box('b', a1 - 0.25, yTop, v0 + T - 0.25, a1, yTop + 0.5, v1 - 0.25, par);
    for (let k = 0; k < (s.lock ? 3 : 1); k++) {
      const fu = s.bay.u0 + 4 + k * 13, fv = v1 - 4;
      D.box('prop', fu - 0.9, yTop, fv - 0.9, fu + 0.9, yTop + 0.9, fv + 0.9, VH.col(0xa9afb5));
      D.box('prop', fu - 1.0, yTop + 0.9, fv - 1.0, fu + 1.0, yTop + 1.0, fv + 1.0, VH.col(0x6d737a));
    }
    // Colliders: walls, lintels, roof, the inside walls.
    D.collide(a0, 0, v1 - T, a1, yTop + 0.5, v1, 'building', FLAGS);
    D.collide(a0, 0, v0, a0 + T, yTop + 0.5, v1, 'building', FLAGS);
    D.collide(a1 - T, 0, v0, a1, yTop + 0.5, v1, 'building', FLAGS);
    u = a0;
    for (const [d0, d1, h] of cuts) {
      if (d0 - u > 0.02) D.collide(u, 0, v0 - 0.25, d0, yTop + 0.5, v0 + T, 'building', FLAGS);
      D.collide(d0, y0 + h, v0 - 0.25, d1, yTop + 0.5, v0 + T, 'building', FLAGS);
      u = d1;
    }
    if (a1 - u > 0.02) D.collide(u, 0, v0 - 0.25, a1, yTop + 0.5, v0 + T, 'building', FLAGS);
    D.collide(a0, yc, v0, a1, yTop + 0.5, v1, 'building', FLAGS);
    for (const pu of parts) if (pu < a1 - T - 0.5) D.collide(pu, 0, v0 + T, pu + T, yc, v1 - T, 'building', FLAGS);

    buildBay(world, ctx, s, D, rng);
    if (s.lock) buildLock(world, ctx, s, D, rng);
    if (s.office) buildOffice(world, ctx, s, D, rng);
    if (s.lock) buildYard(world, ctx, s, D, rng);

    // --- signs and light
    const yawOut = Math.atan2(-f.vx, -f.vz);
    const signs = world.signs || (world.signs = []);
    const [sx, sz] = P(f, (s.bay.u0 + s.bay.u1) / 2, v0 - 0.27);
    signs.push({ x: sx, y: y0 + DOOR_H + 0.4 + (WALL_H - DOOR_H - 0.15) / 2, z: sz, yaw: yawOut, w: Math.min(BAY_W - 1.5, 12), h: 1.6, lines: BRAND.sign, style: 'brand', colors: { bg: BRAND.bg, fg: BRAND.fg }, frame: BRAND.band });
    if (s.lock) {
      const [lx, lz] = P(f, (s.lock.u0 + s.lock.u1) / 2, v0 - 0.27);
      signs.push({ x: lx, y: y0 + DOOR_H + 0.4 + (WALL_H - DOOR_H - 0.15) / 2, z: lz, yaw: yawOut, w: 9, h: 1.3, lines: ['LOCK-UP', 'PRIVATE · KEEP CLEAR'], style: 'brand', colors: { bg: ['#2c2f36', '#454953'], fg: '#ffffff' }, frame: BRAND.trim });
    }
    if (s.office) {
      const [ox, oz] = P(f, (s.office.u0 + s.office.u1) / 2, v0 - 0.27);
      signs.push({ x: ox, y: y0 + DOOR_H + 0.4 + (WALL_H - DOOR_H - 0.15) / 2, z: oz, yaw: yawOut, w: 6.5, h: 1.1, lines: ['OFFICE', 'PARTS · BOOKINGS'], style: 'brand', colors: { bg: BRAND.bg, fg: '#ffffff' }, frame: BRAND.band });
    }
    const [nx, nz] = P(f, s.bay.d0 - 1.2, v0 - 0.02);
    signs.push({ x: nx, y: y0 + 2.7, z: nz, yaw: yawOut, w: 1.9, h: 0.5, lines: ['OPEN'], style: 'neon' });
    const pools = world.floodlights || (world.floodlights = []);
    const [cx, cz] = P(f, (s.bay.u0 + s.bay.u1) / 2, (v0 + v1) / 2);
    pools.push({ x: cx, z: cz, r: 8, y: KERB + 0.03 });
    const [fx, fz] = P(f, (s.bay.u0 + s.bay.u1) / 2, v0 - 4);
    pools.push({ x: fx, z: fz, r: 7, y: KERB + 0.03 });
    if (s.lock) {
      const [gx, gz] = P(f, (s.lock.u0 + s.lock.u1) / 2, v0 - 4);
      pools.push({ x: gx, z: gz, r: 7, y: KERB + 0.03 });
    }
    return yTop + 1.0;
  }

  /** A disc of quads (the turntable), in the frame at (u, v). */
  function disc(ctx, f, surf, u, v, y, r, col, segs) {
    const { P } = kit();
    const pts = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const [x, z] = P(f, u + Math.cos(a) * r, v + Math.sin(a) * r);
      pts.push([x, y, z]);
    }
    // (Counter-clockwise seen from above: polygon() takes its normal from the points.)
    const n0 = pts[0], n1 = pts[1], n2 = pts[2];
    const up = (n1[2] - n0[2]) * (n2[0] - n0[0]) - (n1[0] - n0[0]) * (n2[2] - n0[2]);
    if (up < 0) pts.reverse();
    ctx[surf].polygon(pts, col);
  }

  /** The tuning bay: epoxy floor, a turntable, a two-post lift, tool chests, a tyre rack, strip lights. */
  function buildBay(world, ctx, s, D, rng) {
    const { KERB, T } = kit();
    const f = s.f;
    const y0 = KERB;
    const yc = y0 + CEIL;
    const i0 = s.bay.u0, i1 = s.bay.u1, q0 = s.vb0 + T, q1 = s.vb1 - T;
    const uc = (i0 + i1) / 2, vc = (q0 + q1) / 2 + 0.5;
    const FLAGS = VH.COLLIDE.ALL;
    const steel = VH.col(0x8a9097);
    const metal = VH.col(0x2b2f35);
    const orange = VH.col(BRAND.band);
    const dado = VH.col(0x2a2c31);
    const wall = VH.col(0xd8dadc);
    const two = (u0, w0, u1, w1, nu, nv) => {
      D.vquad('interior', u0, w0, u1, w1, y0, y0 + 1.4, nu, nv, dado);
      D.vquad('interior', u0, w0, u1, w1, y0 + 1.4, y0 + 1.6, nu, nv, orange);
      D.vquad('interior', u0, w0, u1, w1, y0 + 1.6, yc, nu, nv, wall);
    };
    two(i0, q1, i1, q1, 0, -1);
    two(i0, q0, i0, q1, 1, 0);
    two(i1, q0, i1, q1, -1, 0);
    two(i0, q0, s.bay.d0, q0, 0, 1);
    two(s.bay.d1, q0, i1, q0, 0, 1);
    D.vquad('interior', s.bay.d0, q0, s.bay.d1, q0, y0 + DOOR_H + 0.6, yc, 0, 1, wall);
    // Floor: dark epoxy in big squares, the turntable in the middle with an orange ring.
    D.hquad('interior', i0, q0, i1, q1, y0 + 0.012, 1, VH.col(0x3a3d42));
    for (let a = i0 + 2; a < i1 - 0.1; a += 2) D.hquad('interior', a, q0, a + 0.03, q1, y0 + 0.016, 1, VH.col(0x2c2e32));
    for (let b = q0 + 2; b < q1 - 0.1; b += 2) D.hquad('interior', i0, b, i1, b + 0.03, y0 + 0.016, 1, VH.col(0x2c2e32));
    disc(ctx, f, 'interior', uc, vc, y0 + 0.02, 3.4, orange, 32);
    disc(ctx, f, 'interior', uc, vc, y0 + 0.024, 3.15, VH.col(0x55595f), 32);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI;
      const c = Math.cos(a) * 3.1, sn = Math.sin(a) * 3.1;
      const { P } = kit();
      const [x0, z0] = P(f, uc - c, vc - sn), [x1, z1] = P(f, uc + c, vc + sn);
      const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), nx = -dz / l * 0.02, nz = dx / l * 0.02;
      ctx.interior.quad([x0 - nx, y0 + 0.027, z0 - nz], [x1 - nx, y0 + 0.027, z1 - nz], [x1 + nx, y0 + 0.027, z1 + nz], [x0 + nx, y0 + 0.027, z0 + nz], [0, 1, 0], VH.col(0x404448));
    }
    // Ceiling and strip lights.
    D.hquad('interior', i0, q0, i1, q1, yc, -1, VH.col(0xcfd2d5));
    const lamp = VH.col(0xffffff, 1.8);
    for (const lu of [uc - 4, uc, uc + 4]) D.hquad('screen', lu - 0.15, q0 + 1.5, lu + 0.15, q1 - 1.5, yc - 0.01, -1, lamp);
    // A two-post lift on the left wall's side, arms folded.
    const lu0 = i0 + 0.6, lq = q0 + 4;
    for (const dq of [0, 3.6]) {
      D.box('interior', lu0, y0, lq + dq - 0.25, lu0 + 0.5, y0 + 4.2, lq + dq + 0.25, orange);
      D.box('interior', lu0 - 0.05, y0, lq + dq - 0.35, lu0 + 0.55, y0 + 0.08, lq + dq + 0.35, metal);
      D.box('interior', lu0 + 0.5, y0 + 0.5, lq + dq - 0.06, lu0 + 1.7, y0 + 0.62, lq + dq + 0.06, steel);
    }
    D.box('interior', lu0, y0 + 4.2, lq - 0.25, lu0 + 0.5, y0 + 4.5, lq + 3.85, orange);
    D.collide(lu0 - 0.05, 0, lq - 0.35, lu0 + 0.55, y0 + 4.5, lq + 0.35, 'shelf', FLAGS);
    D.collide(lu0 - 0.05, 0, lq + 3.25, lu0 + 0.55, y0 + 4.5, lq + 3.95, 'shelf', FLAGS);
    // Back wall: red tool chests, a workbench and a pegboard; posters above.
    const chest = (u0) => {
      D.box('interior', u0, y0, q1 - 0.7, u0 + 1.2, y0 + 1.05, q1, VH.col(0xc0262d));
      for (let k = 0; k < 5; k++) D.box('interior', u0 + 0.08, y0 + 0.15 + k * 0.18, q1 - 0.72, u0 + 1.12, y0 + 0.18 + k * 0.18, q1 - 0.7, steel);
      D.box('interior', u0, y0 + 1.05, q1 - 0.72, u0 + 1.2, y0 + 1.1, q1, metal);
    };
    chest(i0 + 3.0);
    chest(i0 + 4.4);
    D.collide(i0 + 3.0, 0, q1 - 0.72, i0 + 5.6, y0 + 1.1, q1, 'shelf', FLAGS);
    const bu0 = uc - 2, bu1 = uc + 2.5;
    D.box('interior', bu0, y0 + 0.9, q1 - 0.8, bu1, y0 + 1.0, q1, VH.col(0x6b5a48));
    for (const bx of [bu0 + 0.1, bu1 - 0.2]) D.box('interior', bx, y0, q1 - 0.75, bx + 0.1, y0 + 0.9, q1 - 0.05, metal);
    D.box('interior', bu0, y0 + 1.3, q1 - 0.03, bu1, y0 + 2.4, q1, VH.col(0x9a8466));
    for (let k = 0, uu = bu0 + 0.2; uu < bu1 - 0.2; uu += 0.32, k++) D.box('interior', uu, y0 + 1.55 + (k % 3) * 0.2, q1 - 0.1, uu + 0.06, y0 + 1.85 + (k % 2) * 0.2, q1 - 0.03, metal);
    D.collide(bu0, 0, q1 - 0.8, bu1, y0 + 1.0, q1, 'shelf', FLAGS);
    // Posters: big flat panels in the brand's colours.
    for (const [pu, col] of [[uc - 5.5, 0xff8a1f], [uc + 4.5, 0x1f6fd1], [uc + 6.4, 0xd21f3c]]) {
      if (pu < i0 + 0.5 || pu + 1.4 > i1 - 0.4) continue;
      D.vquad('interior', pu, q1 - 0.02, pu + 1.4, q1 - 0.02, y0 + 2.6, y0 + 4.4, 0, -1, VH.col(col));
      D.vquad('interior', pu + 0.15, q1 - 0.03, pu + 1.25, q1 - 0.03, y0 + 3.0, y0 + 3.8, 0, -1, VH.col(0x16171a));
    }
    // Right wall: a rack of wheels and tyres, three high.
    const ru = i1 - 0.55, rq0 = q0 + 3, rq1 = q1 - 3;
    for (const lvl of [0, 1, 2]) D.box('interior', ru - 0.5, y0 + 0.05 + lvl * 1.1, rq0, i1, y0 + 0.1 + lvl * 1.1, rq1, steel);
    for (const qq of [rq0, rq1 - 0.08]) D.box('interior', ru - 0.5, y0, qq, ru - 0.42, y0 + 3.3, qq + 0.08, metal);
    for (const lvl of [0, 1, 2]) {
      for (let qq = rq0 + 0.4; qq < rq1 - 0.3; qq += 0.75) {
        const [x, z] = kit().P(f, ru - 0.12, qq);
        ctx.interior.cylinder(x, y0 + 0.1 + lvl * 1.1, z, 0.33, 0.33, 0.24, 12, VH.col(0x121212), true, VH.col(rng.pick([0xc3c7cb, 0x2e3135, 0xc9a227])));
      }
    }
    D.collide(ru - 0.55, 0, rq0, i1, y0 + 3.3, rq1, 'shelf', FLAGS);
    // A stack of tyres by the door.
    for (let k = 0; k < 4; k++) {
      const [x, z] = kit().P(f, s.bay.d1 + 1.0, q0 + 0.9);
      ctx.interior.cylinder(x, y0 + k * 0.26, z, 0.34, 0.34, 0.25, 12, VH.col(0x111111), true, VH.col(0x1b1b1b));
    }
    D.collide(s.bay.d1 + 0.62, 0, q0 + 0.52, s.bay.d1 + 1.38, y0 + 1.04, q0 + 1.28, 'shelf', FLAGS);
  }

  /** The lock-up: four numbered bays along the back (garage.js parks the cars), a sofa, a fridge. */
  function buildLock(world, ctx, s, D, rng) {
    const { KERB, T } = kit();
    const y0 = KERB;
    const yc = y0 + CEIL;
    const i0 = s.lock.u0, i1 = s.lock.u1, q0 = s.vb0 + T, q1 = s.vb1 - T;
    const FLAGS = VH.COLLIDE.ALL;
    const wall = VH.col(0xe6e2d8);
    const dado = VH.col(0x6b3f2a);
    const two = (u0, w0, u1, w1, nu, nv) => {
      D.vquad('interior', u0, w0, u1, w1, y0, y0 + 1.1, nu, nv, dado);
      D.vquad('interior', u0, w0, u1, w1, y0 + 1.1, yc, nu, nv, wall);
    };
    two(i0, q1, i1, q1, 0, -1);
    two(i0, q0, i0, q1, 1, 0);
    two(i1, q0, i1, q1, -1, 0);
    two(i0, q0, s.lock.d0, q0, 0, 1);
    two(s.lock.d1, q0, i1, q0, 0, 1);
    D.vquad('interior', s.lock.d0, q0, s.lock.d1, q0, y0 + DOOR_H + 0.6, yc, 0, 1, wall);
    D.hquad('interior', i0, q0, i1, q1, y0 + 0.012, 1, VH.col(0x8f8a80));
    D.hquad('interior', i0, q0, i1, q1, yc, -1, VH.col(0xd9d6cf));
    const lamp = VH.col(0xfff4dc, 1.6);
    for (const lu of [i0 + 4, (i0 + i1) / 2, i1 - 4]) D.hquad('screen', lu - 0.15, q0 + 2, lu + 0.15, q1 - 2, yc - 0.01, -1, lamp);
    // The bays: white lines, a number on the wall at the end of each.
    const white = VH.col(0xf0f0ea);
    for (let k = 0; k <= 4; k++) {
      const uu = s.lock.bays[0].u - s.lock.bayW / 2 + k * s.lock.bayW;
      D.hquad('interior', uu - 0.06, q1 - 6.4, uu + 0.06, q1 - 0.2, y0 + 0.016, 1, white);
    }
    for (const b of s.lock.bays) {
      D.vquad('interior', b.u - 0.5, q1 - 0.02, b.u + 0.5, q1 - 0.02, y0 + 1.6, y0 + 2.6, 0, -1, VH.col(0xff8a1f));
      // The number as blocks (1 to 4 bars).
      for (let n = 0; n <= b.i; n++) D.vquad('interior', b.u - 0.3 + n * 0.17, q1 - 0.03, b.u - 0.2 + n * 0.17, q1 - 0.03, y0 + 1.8, y0 + 2.4, 0, -1, VH.col(0x16171a));
      D.box('interior', b.u - 0.9, y0, q1 - 0.5, b.u + 0.9, y0 + 0.12, q1 - 0.35, VH.col(0xf2c500)); // a wheel stop
    }
    // A sofa and a fridge by the door, a parts shelf on the side.
    const so = s.lock.d1 + 1.2;
    if (so + 2.4 < i1 - 0.3) {
      D.box('interior', so, y0, q0 + 0.4, so + 2.2, y0 + 0.45, q0 + 1.2, VH.col(0x3d2b22));
      D.box('interior', so, y0 + 0.45, q0 + 0.4, so + 2.2, y0 + 0.95, q0 + 0.6, VH.col(0x3d2b22));
      D.collide(so, 0, q0 + 0.4, so + 2.2, y0 + 0.95, q0 + 1.2, 'furniture', FLAGS);
      D.box('interior', i1 - 0.8, y0, q0 + 0.4, i1 - 0.1, y0 + 1.8, q0 + 1.1, VH.col(0xe8e8e4));
      D.box('interior', i1 - 0.82, y0 + 1.2, q0 + 1.0, i1 - 0.78, y0 + 1.6, q0 + 1.12, VH.col(0x8a9097));
      D.collide(i1 - 0.8, 0, q0 + 0.4, i1 - 0.1, y0 + 1.8, q0 + 1.1, 'furniture', FLAGS);
    }
    D.box('interior', i0, y0, q0 + 1.0, i0 + 0.5, y0 + 2.2, q0 + 4.5, VH.col(0x3b4047));
    for (let lvl = 0; lvl < 4; lvl++) {
      for (let qq = q0 + 1.15; qq < q0 + 4.3; qq += 0.45) {
        if (rng.chance(0.25)) continue;
        D.box('interior', i0 + 0.08, y0 + 0.1 + lvl * 0.52, qq, i0 + 0.45, y0 + 0.4 + lvl * 0.52, qq + 0.35, VH.col(rng.pick([0xc0262d, 0x1f6fd1, 0xf2c500, 0x2a2c30, 0xd8d4cc])));
      }
    }
    D.collide(i0, 0, q0 + 1.0, i0 + 0.5, y0 + 2.2, q0 + 4.5, 'shelf', FLAGS);
  }

  /** The office: a glass front, a counter, chairs and a parts display. */
  function buildOffice(world, ctx, s, D, rng) {
    const { KERB, T } = kit();
    const y0 = KERB;
    const yc = y0 + 3.2;
    const i0 = s.office.u0, i1 = s.office.u1, q0 = s.vb0 + T, q1 = s.vb1 - T;
    const FLAGS = VH.COLLIDE.ALL;
    const wall = VH.col(0xf0ede6);
    for (const [u0, w0, u1, w1, nu, nv] of [[i0, q1, i1, q1, 0, -1], [i0, q0, i0, q1, 1, 0], [i1, q0, i1, q1, -1, 0], [i0, q0, s.office.d0, q0, 0, 1], [s.office.d1, q0, i1, q0, 0, 1]]) {
      D.vquad('interior', u0, w0, u1, w1, y0, yc, nu, nv, wall);
    }
    D.vquad('interior', s.office.d0, q0, s.office.d1, q0, y0 + 2.4, yc, 0, 1, wall);
    D.hquad('interior', i0, q0, i1, q1, y0 + 0.012, 1, VH.col(0x2f3238));
    D.hquad('interior', i0, q0, i1, q1, yc, -1, VH.col(0xeeeeee));
    D.hquad('screen', (i0 + i1) / 2 - 1.5, (q0 + q1) / 2 - 0.15, (i0 + i1) / 2 + 1.5, (q0 + q1) / 2 + 0.15, yc - 0.01, -1, VH.col(0xffffff, 1.6));
    // A false ceiling at 3.2 m: the room above is the bay's height (closed off).
    D.collide(i0, yc, q0, i1, y0 + CEIL, q1, 'building', FLAGS);
    // The counter across the back, the till, a parts wall behind.
    const cq = q1 - 2.2;
    D.box('interior', i0 + 1, y0, cq, i1 - 1, y0 + 1.05, cq + 0.7, VH.col(0xff8a1f));
    D.box('interior', i0 + 0.95, y0 + 1.05, cq - 0.05, i1 - 0.95, y0 + 1.1, cq + 0.75, VH.col(0x1b1b1f));
    D.box('interior', i0 + 2, y0 + 1.1, cq + 0.2, i0 + 2.4, y0 + 1.35, cq + 0.5, VH.col(0x2a2c30));
    D.collide(i0 + 0.95, 0, cq - 0.05, i1 - 0.95, y0 + 1.1, cq + 0.75, 'counter', FLAGS);
    for (let lvl = 0; lvl < 3; lvl++) {
      D.box('interior', i0 + 0.5, y0 + 0.9 + lvl * 0.6, q1 - 0.4, i1 - 0.5, y0 + 0.94 + lvl * 0.6, q1, VH.col(0x8a9097));
      for (let uu = i0 + 0.7; uu < i1 - 0.8; uu += 0.55) D.box('interior', uu, y0 + 0.94 + lvl * 0.6, q1 - 0.35, uu + 0.4, y0 + 1.25 + lvl * 0.6, q1 - 0.05, VH.col(rng.pick([0xc0262d, 0x1f6fd1, 0xff8a1f, 0x2a2c30, 0xe8e8e4])));
    }
    D.collide(i0 + 0.5, 0, q1 - 0.4, i1 - 0.5, y0 + 2.4, q1, 'shelf', FLAGS);
    // Two chairs and a low table by the window.
    for (const cu of [i0 + 1.2, i0 + 2.4]) {
      D.box('interior', cu - 0.3, y0, q0 + 0.6, cu + 0.3, y0 + 0.45, q0 + 1.2, VH.col(0x1b1b1f));
      D.box('interior', cu - 0.3, y0 + 0.45, q0 + 1.1, cu + 0.3, y0 + 0.95, q0 + 1.2, VH.col(0x1b1b1f));
    }
    D.collide(i0 + 0.9, 0, q0 + 0.6, i0 + 2.7, y0 + 0.95, q0 + 1.2, 'furniture', FLAGS);
  }

  /** The yard behind and beside: tyre stacks, a project car under a cover, oil drums, a fence. */
  function buildYard(world, ctx, s, D, rng) {
    const { KERB, P } = kit();
    const f = s.f;
    const y0 = KERB;
    const FLAGS = VH.COLLIDE.ALL;
    const W = f.W;
    // A low wall round the back of the lot, posts and mesh above it.
    const fence = VH.col(0x8b8f94);
    const by = f.D - 0.6;
    D.box('prop', 0.4, y0, by, W - 0.4, y0 + 0.6, by + 0.25, VH.col(0xb0aaa0));
    for (let uu = 0.5; uu < W - 0.4; uu += 3) D.box('prop', uu, y0 + 0.6, by + 0.08, uu + 0.08, y0 + 2.4, by + 0.17, fence);
    D.box('prop', 0.4, y0 + 2.3, by + 0.1, W - 0.4, y0 + 2.36, by + 0.15, fence);
    D.collide(0.4, 0, by, W - 0.4, y0 + 2.4, by + 0.25, 'fence', FLAGS);
    // Tyre stacks behind the building.
    const stacks = [];
    for (let k = 0; k < 9; k++) {
      const uu = s.a0 + 2 + rng.range(0, s.a1 - s.a0 - 4), qq = s.vb1 + 2 + rng.range(0, Math.max(1, f.D - s.vb1 - 5));
      if (stacks.some(([a, b]) => Math.hypot(a - uu, b - qq) < 1.6)) continue;
      stacks.push([uu, qq]);
      const n = rng.int(3, 7);
      const [x, z] = P(f, uu, qq);
      for (let i = 0; i < n; i++) ctx.prop.cylinder(x, y0 + i * 0.26, z, 0.36, 0.36, 0.25, 12, VH.col(0x111111), true, VH.col(0x1d1d1d));
      D.collide(uu - 0.38, 0, qq - 0.38, uu + 0.38, y0 + n * 0.26, qq + 0.38, 'tyres', FLAGS);
    }
    // Oil drums in a row against the building's back wall.
    for (let k = 0; k < 5; k++) {
      const uu = s.a1 - 2 - k * 0.7, qq = s.vb1 + 0.55;
      const [x, z] = P(f, uu, qq);
      ctx.prop.cylinder(x, y0, z, 0.3, 0.3, 0.9, 10, VH.col(rng.pick([0x2a55d8, 0xc0262d, 0x2f6b3a])), true, VH.col(0x444444));
    }
    D.collide(s.a1 - 5.1, 0, s.vb1 + 0.2, s.a1 - 1.6, y0 + 0.9, s.vb1 + 0.9, 'drums', FLAGS);
    // A project car under a cover: a rounded lump (two boxes and a roof) in a grey tarpaulin.
    const pu = s.a1 + 6, pq = s.vb1 + 6;
    if (pu + 2.5 < W - 1 && pq + 3 < f.D - 1) {
      const tarp = VH.col(0x6d7378);
      D.box('prop', pu - 1, y0, pq - 2.3, pu + 1, y0 + 0.85, pq + 2.3, tarp);
      D.box('prop', pu - 0.8, y0 + 0.85, pq - 1.1, pu + 0.8, y0 + 1.35, pq + 0.9, tarp);
      D.collide(pu - 1, 0, pq - 2.3, pu + 1, y0 + 1.35, pq + 2.3, 'car', FLAGS);
      for (const [wu, wq] of [[-0.95, -1.5], [0.95, -1.5], [-0.95, 1.5], [0.95, 1.5]]) {
        D.box('prop', pu + wu - 0.06, y0, pq + wq - 0.32, pu + wu + 0.06, y0 + 0.5, pq + wq + 0.32, VH.col(0x111111));
      }
    }
  }

  // ---------------------------------------------------- the roller doors
  let doorTex = null;

  function shutterTexture() {
    if (doorTex) return doorTex;
    const c = document.createElement('canvas');
    c.width = 8;
    c.height = 32;
    const g = c.getContext('2d');
    g.fillStyle = '#b9bec3';
    g.fillRect(0, 0, 8, 32);
    g.fillStyle = '#dde0e3';
    g.fillRect(0, 4, 8, 10);
    g.fillStyle = '#767d84';
    g.fillRect(0, 28, 8, 4);
    doorTex = new THREE.CanvasTexture(c);
    doorTex.wrapS = doorTex.wrapT = THREE.RepeatWrapping;
    return doorTex;
  }

  /** A roller door mesh across [d0, d1] at the front wall (made once, hidden while rolled up). */
  function makeDoor(game, s, d0, d1, name) {
    const { KERB, P } = kit();
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: shutterTexture().clone(), metalness: 0.5, roughness: 0.45 });
    mat.map.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.BoxGeometry(d1 - d0, 1, 0.06), mat);
    const [x, z] = P(s.f, (d0 + d1) / 2, s.vb0 + 0.08);
    m.position.set(x, KERB + DOOR_H / 2, z);
    m.rotation.y = Math.atan2(s.f.vx, s.f.vz);
    m.castShadow = true;
    m.visible = false;
    m.name = name;
    game.scene.add(m);
    return m;
  }

  /** 0: rolled up, 1: down. */
  function setDoor(m, k) {
    if (!m) return;
    const { KERB } = kit();
    const h = Math.max(0.001, DOOR_H * k);
    m.visible = k > 0.002;
    m.scale.y = h;
    m.position.y = KERB + DOOR_H - h / 2;
    m.material.map.repeat.set(1, h / 0.24);
  }

  // ================================================================ shops
  class TuneShops {
    /** Choose the car parks that become the shops. Runs once, before the world is built. */
    static plan(layout) {
      const k = kit();
      if (!k) return [];
      const chosen = [];
      for (const [district, want, W, D, big] of SITES) {
        const lots = [];
        for (const b of layout.blocks3 || []) {
          if (!b.district || b.district.id !== district || b.kind === 'plot' || !b.lots) continue;
          for (const l of b.lots) if (l.kind === 'parking' && !l.store && !l.spray && !l.gun && !l.chop) lots.push(l);
        }
        // The lot picked for it (the layout is fixed), else the first that fits.
        lots.sort((p, q) => (p.id === want ? -1 : q.id === want ? 1 : k.hashString(p.id + SALT) - k.hashString(q.id + SALT)));
        for (const l of lots) {
          const side = fit(l, W, D);
          if (!side) continue;
          chosen.push({ lot: l, side, district, big });
          break;
        }
      }
      layout.tuneshops = chosen.map((c, i) => TuneShops._describe(layout, c, i));
      for (const s of layout.tuneshops) s.lot.tune = s;
      return layout.tuneshops;
    }

    static _describe(layout, c, i) {
      const k = kit();
      const { T } = k;
      const lot = c.lot;
      const f = k.frameFor(lot, c.side);
      const vb0 = c.big ? 13 : Math.max(9, f.D - BAY_D - 2 * T - 1.0);
      const vb1 = vb0 + BAY_D + 2 * T;
      const a0 = c.big ? 5 : Math.max(1.2, (f.W - BAY_W - 2 * T) / 2);
      const bay = { u0: a0 + T, u1: a0 + T + BAY_W };
      bay.d0 = (bay.u0 + bay.u1) / 2 - DOOR_W / 2;
      bay.d1 = bay.d0 + DOOR_W;
      let a1 = bay.u1 + T;
      let lock = null;
      let office = null;
      if (c.big) {
        lock = { u0: bay.u1 + T, u1: bay.u1 + T + LOCK_W };
        lock.d0 = (lock.u0 + lock.u1) / 2 - 3.75;
        lock.d1 = lock.d0 + 7.5;
        lock.bayW = 3.9;
        lock.bays = [0, 1, 2, 3].map((n) => ({ i: n, u: (lock.u0 + lock.u1) / 2 + (n - 1.5) * lock.bayW }));
        office = { u0: lock.u1 + T, u1: lock.u1 + T + OFFICE_W };
        office.d0 = office.u0 + 1.2;
        office.d1 = office.d0 + 1.6;
        a1 = office.u1 + T;
      }
      const at = (u, v) => {
        const [x, z] = k.P(f, u, v);
        return { x, z };
      };
      const front = at((bay.d0 + bay.d1) / 2, -3);
      const road = VH.CityGen.roadNameAt(layout, front.x, front.z);
      const s = {
        id: 'tune_' + c.district,
        name: 'Torque Monkeys ' + DISTRICT_NAME[c.district],
        road: road || '',
        lot,
        district: c.district,
        f, a0, a1, vb0, vb1, bay, lock, office,
        door: at((bay.d0 + bay.d1) / 2, vb0 - 1.5),
        centre: at((bay.u0 + bay.u1) / 2, (vb0 + vb1) / 2),
        yawIn: Math.atan2(f.vx, f.vz),
        seed: k.hashString(lot.id + SALT),
      };
      if (lock) {
        s.lockDoor = at((lock.d0 + lock.d1) / 2, vb0 - 1.5);
        s.lockCentre = at((lock.u0 + lock.u1) / 2, (vb0 + vb1) / 2);
        // The bays' parking spots: nose in, at the back wall (garage.js).
        s.lockSpots = lock.bays.map((b) => Object.assign(at(b.u, vb1 - T - 3.3), { yaw: Math.atan2(f.vx, f.vz) }));
        s.forSale = at(lock.d1 + 1.4, vb0 - 1.2); // the For Sale board, beside the door
      }
      return s;
    }

    static buildLot(world, ctx, lot) {
      return buildShop(world, ctx, lot.tune);
    }

    static registerPlaces(world, places) {
      for (const s of places.layout.tuneshops || []) {
        places.add(s.id, { name: s.name, x: s.door.x, z: s.door.z, yaw: s.yawIn, kind: 'tune', district: s.district });
      }
    }

    // ------------------------------------------------------------ runtime
    constructor(game) {
      this.game = game;
      this.list = game.layout.tuneshops || [];
      this.ok = this.list.length > 0 && !!kit() && !!VH.Tuning;
      this.saveKey = 'tuneshops';
      this.spent = 0;
      this.bought = 0; //   parts bought (all time in this save)
      this.visited = {}; // shop id → true
      this.here = null; //  the shop whose bay the player's car is in
      this.menu = null; //  the menu while it's up: { s, v, row, opt, saved }
      this._used = null; // the shop just left: no menu until the car has been out of the bay
      this._told = null;
      this._hold = { dir: 0, t: 0 };
      this._stick = { x: 0, y: 0 };
      this._cam = null;
      this._shown = '';
      if (!this.ok) return;
      this._buildHud();
      VH.events.on('interaction:idle', () => {
        if (this.menu && !this.menu.typing && this.game.state === 'playing') this._buy();
      });
    }

    /** The shop whose bay a vehicle is in, if any (all of it inside the door line). */
    shopAt(v) {
      const { T, local } = kit();
      for (const s of this.list) {
        if (Math.abs(v.pos.x - s.centre.x) > 22 || Math.abs(v.pos.z - s.centre.z) > 22) continue;
        const [u, q] = local(s.f, v.pos.x, v.pos.z);
        const half = Math.max(v.hz || 2.3, v.hx || 1);
        if (u > s.bay.u0 + 0.3 && u < s.bay.u1 - 0.3 && q - half > s.vb0 - 0.3 && q + half < s.vb1 - T) return s;
      }
      return null;
    }

    update(dt) {
      if (!this.ok) return;
      const g = this.game;
      const p = g.player;
      // Shaders a tuned car needs, compiled before one shows: near a shop (or any time a tuned car is about).
      if (g.tuning && !g.tuning._compiled) {
        for (const s of this.list) if (Math.hypot(p.pos.x - s.centre.x, p.pos.z - s.centre.z) < 160) g.tuning.warm();
      }
      if (this.menu) {
        this._menuStep(dt);
        return;
      }
      const v = p.inVehicle && !p.vehicle.puppet ? p.vehicle : null; // (a passenger can't have another player's car tuned)
      const s = v && !v.wrecked && v.driver === 'player' ? this.shopAt(v) : null;
      if (s !== this.here) {
        this.here = s;
        if (!s) {
          this._used = null;
          this._told = null;
        }
      }
      const busy = document.body.classList.contains('cutscene') || g.state !== 'playing';
      if (s && this._used !== s && Math.abs(v.speed) < 1.2 && !busy && this._fits(v, s)) this._open(v, s);
    }

    /** Road cars and bikes, never the police's or a job's, not with them watching, and not in the middle of a job. */
    _fits(v, s) {
      let no = null;
      const k = VH.Tuning.kind(v);
      if (VH.util.jayBusy(this.game)) no = "Not in the middle of a job. Finish it and come back."; // (as the chop shops and the lock-up: core.js)
      else if (v.missionOwned || v.role === 'mission') no = "That's a job car. Torque Monkeys aren't touching it.";
      else if (v.isPolice) no = "Torque Monkeys don't touch police motors. Bring something of your own.";
      else if (!k) no = 'Torque Monkeys only work on road cars and bikes.';
      else if (this.game.police && this.game.police.level > 0 && this.game.police.seen) no = 'The police can see you. Lose them first.';
      if (!no) return true;
      if (this._told !== s) {
        this._told = s;
        this.game.hud.showToast(no);
      }
      return false;
    }

    // ---------------------------------------------------------- the menu
    _buildHud() {
      const el = document.createElement('div');
      el.className = 'tune-menu';
      el.innerHTML =
        '<div class="tune-head"><b>TORQUE MONKEYS</b><span class="tune-where"></span></div>' +
        '<div class="tune-car"></div>' +
        '<div class="tune-list"></div>' +
        '<div class="tune-stats"></div>' +
        '<div class="tune-bill"></div>' +
        '<div class="tune-warn"></div>' +
        '<div class="tune-plate"><input maxlength="8" spellcheck="false" autocomplete="off"><span>Enter: done · Esc: cancel</span></div>' +
        '<div class="tune-keys"></div>';
      this.game.hud.root.appendChild(el);
      this.el = el;
      this.whereEl = el.querySelector('.tune-where');
      this.carEl = el.querySelector('.tune-car');
      this.listEl = el.querySelector('.tune-list');
      this.statsEl = el.querySelector('.tune-stats');
      this.billEl = el.querySelector('.tune-bill');
      this.warnEl = el.querySelector('.tune-warn');
      this.keysEl = el.querySelector('.tune-keys');
      this.plateBox = el.querySelector('.tune-plate');
      this.plateIn = el.querySelector('.tune-plate input');
      this.plateIn.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') this._plateDone(true);
        else if (e.key === 'Escape') {
          e.preventDefault();
          this._plateDone(false);
        }
      });
      this.plateIn.addEventListener('input', () => {
        const t = VH.Tuning.plateText(this.plateIn.value);
        if (this.plateIn.value.toUpperCase() !== t && this.plateIn.value.toUpperCase().trim() !== t) this.plateIn.value = t;
        if (this.menu) this._preview(this.menu, 'plate', t);
      });
    }

    /** The menu's rows for this car: every row it can have, the rest shown shut. */
    _rows(v) {
      return VH.Tuning.CATS.filter((c) => VH.Tuning.kind(v) === 'car' || c.bike);
    }

    _open(v, s) {
      const g = this.game;
      const inp = g.input;
      for (const a of ['moveLeft', 'moveRight', 'moveForward', 'moveBack', 'interact', 'jump']) inp.discard(a);
      if (g.tuning) g.tuning.warm();
      const saved = Object.assign({}, v.mods || {});
      if (!v._tuneBase) VH.Tuning.apply(v, saved); // (records what the car came as)
      this.menu = { s, v, row: 0, saved, cur: Object.assign({}, saved), typing: false, t: 0, spent: 0 };
      v._paid = saved; // (a save while the menu's up keeps what's paid for, not what's being tried on: Tuning.paid)
      this.menu.rows = this._rows(v);
      g.frozenControls = true;
      v.vel.x = 0;
      v.vel.z = 0;
      g.cameraShot = (dt, cam) => this._shot(dt, cam);
      this._cam = null;
      this._shown = '';
      this.el.classList.add('visible');
      document.body.classList.add('shop-open', 'tune-open');
      this._doneHeld = true; // (Space must come up and go down again to leave)
      if (!this.visited[s.id]) {
        this.visited[s.id] = true;
        VH.events.emit('tune:visit', { shop: s.id });
      }
      this.whereEl.textContent = s.name.replace('Torque Monkeys ', '') + (s.road ? ', ' + s.road : '');
      const spec = v.spec || {};
      this.carEl.textContent = [spec.make, spec.name || v.name].filter(Boolean).join(' ');
      this._renderList();
      this._refresh();
    }

    /** Put the menu away: anything picked but not paid for goes back as it was. */
    _close() {
      const m = this.menu;
      if (!m) return;
      if (m.typing) this._plateDone(false);
      this.menu = null;
      const g = this.game;
      m.v._paid = null;
      m.v.honkT = 0;
      if (!m.v.removed) VH.Tuning.apply(m.v, m.saved);
      g.frozenControls = false;
      g.cameraShot = null;
      this._used = m.s;
      this.el.classList.remove('visible');
      document.body.classList.remove('shop-open', 'tune-open');
      const p = g.player;
      if (p.inVehicle && g.cameraRig.snapToCar) g.cameraRig.snapToCar(p.vehicle);
      if (m.spent) g.hud.notify({ title: 'Torque Monkeys', text: 'Nice work. ' + VH.util.formatMoney(m.spent) + ' on the bill.', icon: '🔧', duration: 4500 });
      if (g.missions && g.missions.save && m.spent && !(g.mp && g.mp.active)) g.missions.autoSave();
    }

    /** The price after the Rep perk. */
    price(n) {
      const rep = this.game.rep;
      const k = rep && rep.perk ? rep.perk('tune') : 1;
      return Math.round((n * (k > 0 && k <= 1 ? k : 1)) / 10) * 10;
    }

    /** The option index a row shows for some mods. */
    _optOf(mods, c) {
      if (c.id === 'c1' || c.id === 'c2') return VH.Tuning.colourIndex(c.id, mods[c.id]);
      if (c.id === 'plate') return 0;
      return mods[c.id] || 0;
    }

    _menuStep(dt) {
      const m = this.menu;
      const g = this.game;
      const v = m.v;
      // (A scene starting, a job's camera, the car gone: the menu goes, as Space would.)
      if (v.wrecked || v.removed || !g.player.inVehicle || g.player.vehicle !== v || g.state === 'title' || document.body.classList.contains('cutscene')) {
        this._close();
        return;
      }
      v.vel.x = 0;
      v.vel.z = 0;
      m.t += dt;
      if (g.state !== 'playing' || m.typing) return;
      const inp = g.input;
      // Done: Space (or B). (The car's controls take the queued jump press every step, so the key itself.)
      const done = inp.down('jump') || (inp.pad && inp.pad.connected && inp.pad.down.has('jump'));
      if (done && !this._doneHeld) {
        this._doneHeld = true;
        this._close();
        return;
      }
      this._doneHeld = !!done;
      // Up and down the rows (a held key repeats), left and right through the options.
      const pad = inp.pad && inp.pad.connected ? inp.pad : null;
      let dy = 0;
      let dx = 0;
      if (inp.consume('moveForward')) dy--;
      if (inp.consume('moveBack')) dy++;
      if (inp.consume('moveLeft')) dx--;
      if (inp.consume('moveRight')) dx++;
      const hy = inp.down('moveForward') ? -1 : inp.down('moveBack') ? 1 : 0;
      const hx = inp.down('moveLeft') ? -1 : inp.down('moveRight') ? 1 : 0;
      const sy = pad ? pad.move.y : 0;
      const sx = pad ? pad.move.x : 0;
      if (Math.abs(sy) > 0.6 && Math.abs(this._stick.y) <= 0.6) dy += Math.sign(sy);
      if (Math.abs(sx) > 0.6 && Math.abs(this._stick.x) <= 0.6) dx += Math.sign(sx);
      this._stick.x = sx;
      this._stick.y = sy;
      const held = hy ? 'y' + hy : hx ? 'x' + hx : Math.abs(sy) > 0.6 ? 'y' + Math.sign(sy) : Math.abs(sx) > 0.6 ? 'x' + Math.sign(sx) : '';
      if (held && held === this._hold.dir) {
        this._hold.t += dt;
        if (this._hold.t > REPEAT0) {
          this._hold.t -= REPEAT;
          if (held[0] === 'y') dy += +held.slice(1);
          else dx += +held.slice(1);
        }
      } else this._hold = { dir: held, t: 0 };
      if (dy) this._moveRow(dy);
      if (dx) this._step(dx);
      this._refresh();
    }

    _moveRow(d) {
      const m = this.menu;
      const n = m.rows.length;
      // Leaving a row puts back what it had (unless bought).
      const c = m.rows[m.row];
      this._preview(m, c.id, c.id === 'plate' ? m.saved.plate || '' : this._savedOpt(m, c), true);
      m.row = (m.row + d + n) % n;
      this._cam = this._cam || null;
      if (this.game.audio.click) this.game.audio.click();
      this._renderList();
    }

    _savedOpt(m, c) {
      return this._optOf(m.saved, c);
    }

    /** A/D: the next option along, shown on the car straight away. */
    _step(d) {
      const m = this.menu;
      const c = m.rows[m.row];
      if (VH.Tuning.allowed(m.v, c) !== true || !c.opts) return;
      const n = c.opts.length;
      const cur = this._optOf(m.cur, c);
      this._preview(m, c.id, (cur + d + n) % n);
      if (this.game.audio.click) this.game.audio.click();
      this._renderList();
    }

    /** Try an option on (opt: its index; for the plate, the text). */
    _preview(m, id, opt, quiet) {
      const c = VH.Tuning.BY_ID[id];
      if (id === 'plate') m.cur.plate = opt || undefined;
      else if (id === 'c1') m.cur.c1 = c.opts[opt].hex === null ? undefined : c.opts[opt].hex;
      else if (id === 'c2') m.cur.c2 = c.opts[opt].hex;
      else m.cur[id] = opt || 0;
      // A livery picked before its colour: show it in the default second colour.
      if (id === 'livery' && opt && typeof m.cur.c2 !== 'number') m.cur.c2 = VH.Tuning.CATS.find((q) => q.id === 'c2').opts[VH.Tuning.C2_DEFAULT].hex;
      VH.Tuning.apply(m.v, m.cur);
      if (!quiet) {
        if (id === 'horn') this._honk(m.v); // (Stock too: it's heard as it'll be)
        if (id === 'neon' && opt) m.v.neonOn = true;
      }
      this._shown = '';
    }

    /** Give the new horn a blast so it can be heard (feedback.js rebuilds the voice for the new style). */
    _honk(v) {
      v.honkT = v.hornStyle === 'tune' ? 2.2 : 0.7; // (seconds of play: vehicles.js holds the horn down that long)
    }

    /** What the row's previewed option would cost now (0 when it's what's fitted). */
    _cost(m, c) {
      if (c.id === 'plate') {
        const t = m.cur.plate || '';
        return t && t !== (m.saved.plate || '') ? this.price(VH.Tuning.PLATE_PRICE) : 0;
      }
      const o = this._optOf(m.cur, c);
      if (o === this._optOf(m.saved, c)) return 0;
      if (c.id === 'c1' && c.opts[o].hex === null) return 0; // (back to the car's own colour: free)
      return this.price(c.opts[o].price);
    }

    /** E: buy the previewed option on this row, or (the plate row) start typing. */
    _buy() {
      const m = this.menu;
      const g = this.game;
      const c = m.rows[m.row];
      const ok = VH.Tuning.allowed(m.v, c);
      if (ok !== true) {
        g.hud.showToast(ok);
        return;
      }
      if (c.id === 'plate' && !m.typing && (m.cur.plate || '') === (m.saved.plate || '')) {
        this._plateStart();
        return;
      }
      const cost = this._cost(m, c);
      const same = c.id === 'plate' ? (m.cur.plate || '') === (m.saved.plate || '') : this._optOf(m.cur, c) === this._optOf(m.saved, c);
      if (same) {
        g.hud.showToast('Already fitted.');
        return;
      }
      if (g.player.money < cost) {
        g.hud.showToast('You need ' + VH.util.formatMoney(cost) + '.');
        if (g.audio.fail) g.audio.fail();
        return;
      }
      if (c.id === 'plate' && VH.Tuning.plateRude(m.cur.plate || '')) {
        g.hud.showToast("Torque Monkeys won't print that.");
        return;
      }
      g.player.money -= cost;
      if (cost) VH.events.emit('money:changed', { delta: -cost, reason: 'tuning' });
      // Bought: it's on the car for good.
      if (c.id === 'plate') m.saved.plate = m.cur.plate;
      else if (c.id === 'c1' || c.id === 'c2') {
        if (typeof m.cur[c.id] === 'number') m.saved[c.id] = m.cur[c.id];
        else delete m.saved[c.id];
      } else m.saved[c.id] = m.cur[c.id];
      if (c.id === 'livery' && m.cur.livery && typeof m.cur.c2 === 'number') m.saved.c2 = m.cur.c2;
      VH.Tuning.apply(m.v, m.saved);
      m.cur = Object.assign({}, m.saved);
      m.spent += cost;
      this.spent += cost;
      this.bought++;
      this._kaching(c);
      VH.events.emit('tune:bought', { v: m.v, cat: c.id, opt: this._optOf(m.saved, c), cost, mods: m.v.mods, shop: m.s.id });
      this._shown = '';
      this._renderList();
    }

    /** The sound of the work: an air wrench and the till. */
    _kaching(c) {
      const a = this.game.audio;
      if (!a || !a.ready || !a._hit) return;
      const t = a.ctx.currentTime;
      for (let n = 0; n < 6; n++) a._hit({ t: t + n * 0.07, type: 'bandpass', freq: 2400 + (n % 2) * 500, q: 3, peak: 0.08, attack: 0.002, decay: 0.05 });
      if (a.purchase) setTimeout(() => a.purchase(), 420);
    }

    _plateStart() {
      const m = this.menu;
      m.typing = true;
      this.plateBox.classList.add('visible');
      this.plateIn.value = m.cur.plate || '';
      setTimeout(() => this.plateIn.focus(), 0);
    }

    _plateDone(keep) {
      const m = this.menu;
      if (!m) return;
      m.typing = false;
      this.plateBox.classList.remove('visible');
      this.plateIn.blur();
      const t = VH.Tuning.plateText(this.plateIn.value);
      if (!keep || !t) {
        this._preview(m, 'plate', m.saved.plate || '', true);
        return;
      }
      if (VH.Tuning.plateRude(t)) {
        this.game.hud.showToast("Torque Monkeys won't print that.");
        this._preview(m, 'plate', m.saved.plate || '', true);
        return;
      }
      this._preview(m, 'plate', t, true);
      this._buy();
    }

    // ------------------------------------------------------- the panel
    _renderList() {
      const m = this.menu;
      const frag = document.createDocumentFragment();
      let group = '';
      m.rows.forEach((c, i) => {
        if (c.group !== group) {
          group = c.group;
          frag.appendChild(VH.util.el('div', 'tune-group', group));
        }
        const ok = VH.Tuning.allowed(m.v, c) === true;
        const row = VH.util.el('div', 'tune-row' + (i === m.row ? ' on' : '') + (ok ? '' : ' shut'));
        const name = VH.util.el('span', 'tune-name', c.name);
        let val;
        if (c.id === 'plate') val = m.cur.plate ? '"' + m.cur.plate + '"' : 'Standard';
        else val = c.opts[this._optOf(m.cur, c)].name;
        const right = VH.util.el('span', 'tune-val', ok ? (i === m.row ? '◀ ' + val + ' ▶' : val) : '—');
        if (c.id === 'c1' || c.id === 'c2') {
          const hex = c.opts[this._optOf(m.cur, c)].hex;
          if (hex !== null) {
            const sw = VH.util.el('i', 'tune-swatch');
            sw.style.background = '#' + hex.toString(16).padStart(6, '0');
            right.prepend(sw);
          }
        }
        row.append(name, right);
        frag.appendChild(row);
      });
      this.listEl.replaceChildren(frag);
      const on = this.listEl.querySelector('.tune-row.on');
      if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
    }

    /** Bars for the four numbers that matter: what's fitted, and the change picked. */
    _stats(v) {
      const k = VH.Tuning.kind(v);
      const tsp = v.topSpeed * (k === 'car' ? 1 : 1);
      return [
        ['Top speed', Math.round(tsp * 3.6) + ' km/h', clamp((tsp - 25) / 55, 0, 1)],
        ['Acceleration', '', clamp((v.accelG * (1 + (v.turbo || 0) * 0.7) - 0.4) / 1.2, 0, 1)],
        ['Braking', '', clamp((v.tune.brake - 0.7) / 1.3, 0, 1)],
        ['Grip', '', clamp((v.mu - 0.9) / 0.9, 0, 1)],
      ];
    }

    _refresh() {
      const m = this.menu;
      if (!m) return;
      const g = this.game;
      const c = m.rows[m.row];
      const cost = this._cost(m, c);
      const ok = VH.Tuning.allowed(m.v, c);
      const inp = g.input;
      const key = m.row + '|' + JSON.stringify(m.cur) + '|' + g.player.money + '|' + inp.lastDevice;
      if (key === this._shown) return;
      this._shown = key;
      // The numbers: fitted (dim) and as picked (bright).
      const now = this._stats(m.v);
      VH.Tuning.apply(m.v, m.saved);
      const was = this._stats(m.v);
      VH.Tuning.apply(m.v, m.cur);
      this.statsEl.replaceChildren(
        ...now.map(([name, txt, k], i) => {
          const row = VH.util.el('div', 'tune-stat');
          const bar = VH.util.el('div', 'tune-bar');
          const a = VH.util.el('i', 'was');
          a.style.width = Math.round(was[i][2] * 100) + '%';
          const b = VH.util.el('i', 'now' + (k > was[i][2] + 0.004 ? ' up' : k < was[i][2] - 0.004 ? ' down' : ''));
          b.style.width = Math.round(k * 100) + '%';
          bar.append(b, a);
          row.append(VH.util.el('span', '', name), bar, VH.util.el('em', '', txt));
          return row;
        })
      );
      const money = VH.util.formatMoney;
      const same = c.id === 'plate' ? (m.cur.plate || '') === (m.saved.plate || '') : this._optOf(m.cur, c) === this._optOf(m.saved, c);
      const disc = this.price(1000) < 1000 ? ' (Rep discount ' + Math.round(100 - this.price(1000) / 10) + '%)' : '';
      let bill;
      if (ok !== true) bill = ok;
      else if (c.id === 'plate' && same) bill = 'Custom plate ' + money(this.price(VH.Tuning.PLATE_PRICE)) + ': press ' + inp.labelFor('interact') + ' to type it';
      else if (same) bill = 'Fitted';
      else bill = (cost ? money(cost) : 'Free') + disc;
      this.billEl.textContent = bill;
      this.billEl.classList.toggle('fitted', same || ok !== true);
      const why = !same && ok === true && g.player.money < cost ? 'You need ' + money(cost) + ' (you have ' + money(g.player.money) + ').' : '';
      this.warnEl.textContent = why;
      const pad = inp.lastDevice === 'gamepad';
      const keys = pad
        ? [['Stick', 'choose'], [inp.labelFor('interact'), 'buy'], [inp.labelFor('jump'), 'done']]
        : [[inp.labelFor('moveForward') + ' ' + inp.labelFor('moveBack'), 'part'], [inp.labelFor('moveLeft') + ' ' + inp.labelFor('moveRight'), 'option'], [inp.labelFor('interact'), 'buy'], [inp.labelFor('jump'), 'done']];
      this.keysEl.replaceChildren(
        ...keys.map(([k, t]) => {
          const span = document.createElement('span');
          const b = document.createElement('kbd');
          b.textContent = k;
          span.append(b, ' ' + t);
          return span;
        })
      );
    }

    // ---------------------------------------------------------- the camera
    /** Round the car, easing to a view of the part on the row, drifting slowly. */
    _shot(dt, cam) {
      const m = this.menu;
      if (!m) return false;
      const { KERB, T, P, local } = kit();
      const v = m.v;
      const c = m.rows[m.row];
      const pre = VH.Tuning.CAM[c.cam] || VH.Tuning.CAM.orbit;
      const scale = clamp((v.hz || 2.3) / 2.3, 0.6, 1.5);
      const k = 1 - Math.exp(-3 * dt);
      const want = { yaw: pre.yaw + (pre.spin ? m.t * 0.35 : Math.sin(m.t * 0.4) * 0.22), y: pre.y, d: pre.d * scale };
      if (!this._cam) this._cam = Object.assign({}, want);
      const C = this._cam;
      // (The orbit's yaw winds on and on: ease along the short way.)
      let dyaw = want.yaw - C.yaw;
      dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      C.yaw += dyaw * k;
      C.y += (want.y - C.y) * k;
      C.d += (want.d - C.d) * k;
      const a = v.renderYaw + C.yaw;
      let x = v.renderPos.x + Math.sin(a) * C.d;
      let z = v.renderPos.z + Math.cos(a) * C.d;
      // Keep it inside the bay (out through the open door is fine).
      const s = m.s;
      const [u, q] = local(s.f, x, z);
      const uu = clamp(u, s.bay.u0 + 0.5, s.bay.u1 - 0.5);
      const qq = Math.min(q, s.vb1 - T - 0.5);
      if (uu !== u || qq !== q) [x, z] = P(s.f, uu, qq);
      cam.position.set(x, v.renderPos.y + C.y, z);
      cam.lookAt(v.renderPos.x, v.renderPos.y + 0.7, v.renderPos.z);
      cam.updateMatrixWorld();
      return true;
    }

    // ---------------------------------------------------------- contract
    blips(out) {
      if (!this.ok) return;
      for (const s of this.list) out.push({ x: s.door.x, z: s.door.z, type: 'tune', label: s.name, noRim: true });
    }

    stats() {
      if (!this.ok) return [];
      return [['Parts fitted at Torque Monkeys', String(this.bought)], ['Spent on tuning', VH.util.formatMoney(this.spent)]];
    }

    serialize() {
      return { spent: this.spent, bought: this.bought, visited: Object.assign({}, this.visited) };
    }

    load(d) {
      d = d || {};
      this.spent = d.spent || 0;
      this.bought = d.bought || 0;
      this.visited = Object.assign({}, d.visited || {});
    }

    stop() {
      if (!this.ok) return;
      if (this.menu) this._close();
    }

    reset() {
      if (!this.ok) return;
      this.stop();
      this.spent = 0;
      this.bought = 0;
      this.visited = {};
      this.here = null;
      this._used = null;
      this._told = null;
    }
  }

  TuneShops.makeDoor = makeDoor;
  TuneShops.setDoor = setDoor;
  TuneShops.DOOR_H = DOOR_H;

  // ------------------------------------------------------------------ map
  VH.MapPainters = VH.MapPainters || [];
  VH.MapPainters.push((g, layout, o) => {
    const k = kit();
    if (!k) return;
    for (const s of layout.tuneshops || []) {
      const r = k.rect(s.f, s.a0, s.vb0, s.a1, s.vb1);
      g.fillStyle = 'rgba(0, 0, 0, 0.3)';
      o.R(r[0] + 1, r[1] + 1, r[2] + 1, r[3] + 1);
      g.fillStyle = '#ff8a1f';
      o.R(r[0], r[1], r[2], r[3]);
    }
  });

  VH.TuneShops = TuneShops;
})();
