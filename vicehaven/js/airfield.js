/*
 * airfield.js — Vicehaven International, the airport north of the city.
 *
 * Grand Avenue runs north from Northgate Heights through open country to
 * Airport Road, where the terminal stands. Airside, behind the fence: the
 * apron with its jet bridges, a control tower, a general-aviation apron
 * with two hangars and a helipad, a parallel taxiway and runway 09/27
 * (1.3 km, east-west; departures go out over the bay). A service gate off
 * Airport Road lets Jay in. 4.0 (Airfield._infield): the west fire
 * station, the fuel farm, the approach radar, the ground-handling base, air
 * cargo and the flight kitchen, the perimeter road, the water-rescue point,
 * the operations block and, outside the fence, the runway viewing area.
 *
 *   VH.Airfield.build(world, layout)      the geometry (world build time)
 *   VH.Airfield.registerPlaces(world, p)  airport_terminal, _apron, ...
 *   new VH.Airfield(game)                 the parked aircraft Jay can take
 *                                         (fixed vehicle spots), blips, the
 *                                         tower's radar and the windsock,
 *                                         and the airliners that take off
 *                                         and land on their own.
 *
 * Everything static goes into the shared chunk builders, so the airport
 * costs a handful of draw calls, not one per light.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const { clamp, lerp, smoothstep } = VH.math;
  const F = () => VH.COLLIDE;

  // ---------------------------------------------------------------- plan
  const RWY = { x0: -1000, x1: 300, z: -1450, w: 60 }; // runway 09/27
  const TWY = { x0: -960, x1: 260, z: -1365, w: 24 }; // parallel taxiway
  const LINKS = [-950, -600, -250, 100, 250]; // runway <-> taxiway connectors (x)
  const APRON = { x0: -520, x1: 60, z0: -1352, z1: -1250 };
  const GA = { x0: 60, x1: 330, z0: -1352, z1: -1200 };
  const SERVICE = { x0: 30, x1: 60, z0: -1250, z1: -1189 }; // gate road from Airport Road
  const TERMINAL = { x0: -430, x1: -80, z0: -1245, z1: -1196, h: 15 };
  const TOWER = { x: -40, z: -1225 };
  const HANGARS = [{ x0: 90, x1: 170 }, { x0: 200, x1: 280 }]; // z -1262..-1205, doors north
  const HELIPAD = { x: 302, z: -1300 };
  const CARPARK = { x0: -400, x1: -120, z0: -1171, z1: -1112 };
  const FENCE_Z = -1194; // the airside fence runs along here (landside is south of it)
  // The four contact stands behind the terminal, one per gate (A1..A4). An airliner
  // parks nose-in (yaw 0, facing south towards the terminal) with its centre at
  // (x, z); `door` is where its front left (port, +x) door sill is then (the
  // Albatross: door 15 m ahead of its centre, 2.1 m out, sill 3 m up), which is
  // where each jet bridge ends (terminal.js).
  const STANDS = [-390, -300, -210, -120].map((x, i) => ({ id: i + 1, gate: 'A' + (i + 1), x, z: -1276, yaw: 0, door: { x: x + 2.1, y: 3.0, z: -1276 + 15.0 } }));
  const REMOTE = { x: -470, z: -1300 }; // the remote stand (stairs, no bridge), nose out to the taxiway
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
        const ctx = world.ctxAt((x + xb) / 2, (z + zb) / 2);
        ctx.asphaltTop.topRect(x, z, xb, zb, 0.014, VH.col(tone || 0x9a9a9a), 6);
        world.physics.addBox(x, -1, z, xb, 0, zb, 'road', F().SOLID);
      }
    }
  }

  /** A painted rectangle (markings) a hair above the paving. */
  function mark(world, x0, z0, x1, z1, color, y) {
    const ctx = world.ctxAt((x0 + x1) / 2, (z0 + z1) / 2);
    ctx.marks.topRect(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), y || 0.02, VH.col(color));
  }

  /** A painted line along a polyline ([x, z] points), optionally dashed [on, off] (metres). */
  function stripe(world, pts, w, color, dash, y) {
    const col = VH.col(color);
    const yy = y || 0.021;
    let run = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1];
      const [bx, bz] = pts[i];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1e-4) continue;
      const nx = (-(bz - az) / len) * (w / 2);
      const nz = ((bx - ax) / len) * (w / 2);
      // Dashes: paint only the "on" parts of this piece.
      let t0 = 0;
      while (t0 < len) {
        let t1 = len;
        let on = true;
        if (dash) {
          const ph = (run + t0) % (dash[0] + dash[1]);
          on = ph < dash[0];
          t1 = Math.min(len, t0 + (on ? dash[0] - ph : dash[0] + dash[1] - ph));
        }
        if (on) {
          const x0 = ax + ((bx - ax) * t0) / len;
          const z0 = az + ((bz - az) * t0) / len;
          const x1 = ax + ((bx - ax) * t1) / len;
          const z1 = az + ((bz - az) * t1) / len;
          const q = [[x0 - nx, yy, z0 - nz], [x1 - nx, yy, z1 - nz], [x1 + nx, yy, z1 + nz], [x0 + nx, yy, z0 + nz]];
          // Wind it to face up.
          const cy = (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]);
          if (cy < 0) q.reverse();
          world.ctxAt((x0 + x1) / 2, (z0 + z1) / 2).marks.quad(q[0], q[1], q[2], q[3], [0, 1, 0], col);
        }
        t0 = t1;
      }
      run += len;
    }
  }

  /** A little light on a stalk (runway and taxiway edges, approach lights). */
  function lamp(world, x, z, hex, mul, h) {
    const ctx = world.ctxAt(x, z);
    const top = h || 0.32;
    ctx.prop.box(x - 0.05, 0, z - 0.05, x + 0.05, top - 0.08, z + 0.05, VH.col(0x5a5f66));
    ctx.screen.box(x - 0.14, top - 0.1, z - 0.14, x + 0.14, top + 0.06, z + 0.14, VH.col(hex, mul || 2.4));
    // The approach lights' stalks stand out in the farmland (4.0): solid. The knee-high edge lights stay as they were.
    if (top > 0.6) world.physics.addBox(x - 0.05, 0, z - 0.05, x + 0.05, top + 0.06, z + 0.05, 'pole', F().SOLID);
  }

  /** A box drawn into a surface and made solid. */
  function solid(world, surf, x0, y0, z0, x1, y1, z1, color, opts, tag) {
    surf.box(x0, y0, z0, x1, y1, z1, VH.col(color), opts);
    world.physics.addBox(x0, Math.min(y0, 0), z0, x1, y1, z1, tag || 'building', F().ALL);
  }

  /** Chain-link fence with gaps (after outskirts.js). */
  function fence(world, x0, z0, x1, z1, gaps) {
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const a0 = alongX ? Math.min(x0, x1) : Math.min(z0, z1);
    const a1 = alongX ? Math.max(x0, x1) : Math.max(z0, z1);
    const fixed = alongX ? z0 : x0;
    const segs = [];
    let cur = a0;
    for (const [g0, g1] of (gaps || []).slice().sort((p, q) => p[0] - q[0])) {
      if (g0 > cur) segs.push([cur, g0]);
      cur = Math.max(cur, g1);
    }
    if (cur < a1) segs.push([cur, a1]);
    const post = VH.col(0x7d838a);
    const mesh = VH.col(0x3a3f45);
    for (const [s0, s1] of segs) {
      for (let c0 = s0; c0 < s1; c0 += 96) {
        const c1 = Math.min(s1, c0 + 96);
        const ctx = world.ctxAt(alongX ? (c0 + c1) / 2 : fixed, alongX ? fixed : (c0 + c1) / 2);
        for (let p = c0; p <= c1 + 0.01; p += 3) {
          const x = alongX ? p : fixed;
          const z = alongX ? fixed : p;
          ctx.prop.box(x - 0.05, 0, z - 0.05, x + 0.05, 2.6, z + 0.05, post);
        }
        for (const y of [0.3, 1.3, 2.45]) {
          if (alongX) ctx.prop.box(c0, y, fixed - 0.03, c1, y + 0.05, fixed + 0.03, post);
          else ctx.prop.box(fixed - 0.03, y, c0, fixed + 0.03, y + 0.05, c1, post);
        }
        if (alongX) ctx.propMatte.box(c0, 0.3, fixed - 0.01, c1, 2.45, fixed + 0.01, mesh);
        else ctx.propMatte.box(fixed - 0.01, 0.3, c0, fixed + 0.01, 2.45, c1, mesh);
      }
      if (alongX) world.physics.addBox(s0, 0, fixed - 0.1, s1, 2.6, fixed + 0.1, 'fence', F().SOLID | F().CAMERA);
      else world.physics.addBox(fixed - 0.1, 0, s0, fixed + 0.1, 2.6, s1, 'fence', F().SOLID | F().CAMERA);
    }
  }

  /** Big block digits for the runway designators, drawn from 3 x 5 cells. */
  const DIGITS = {
    0: ['111', '101', '101', '101', '111'], 2: ['111', '001', '111', '100', '111'],
    7: ['111', '001', '010', '010', '010'], 9: ['111', '101', '111', '001', '111'],
  };
  function designator(world, text, cx, cz, facing) {
    // facing +1: read by a plane rolling east (x grows); -1 rolling west.
    const cell = 3.2;
    const digitW = cell * 3;
    const gap = 3;
    const total = text.length * digitW + (text.length - 1) * gap;
    for (let i = 0; i < text.length; i++) {
      const rows = DIGITS[text[i]];
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 3; c++) {
          if (rows[r][c] !== '1') continue;
          // The top of each digit is the far end, as a landing pilot reads it.
          const along = cx + facing * ((2.5 - r) * cell * 1.6);
          const across = cz + facing * (-total / 2 + i * (digitW + gap) + c * cell + cell / 2);
          const a0 = along - cell * 0.8;
          const a1 = along + cell * 0.8;
          mark(world, a0, across - cell / 2, a1, across + cell / 2, 0xf4f4ef, 0.022);
        }
      }
    }
  }

  // --------------------------------------------------------------- build
  class Airfield {
    static build(world, layout) {
      const data = {
        runway: RWY, taxiway: TWY, links: LINKS, apron: APRON, ga: GA, service: SERVICE, terminal: TERMINAL,
        tower: TOWER, hangars: HANGARS, helipad: HELIPAD, carpark: CARPARK, fenceZ: FENCE_Z, stands: STANDS, remote: REMOTE,
        // The airside fence (see _fences): the GPS goes in by the service gate.
        fence: { minX: -1030, maxX: 345, minZ: -1510, maxZ: FENCE_Z }, gate: { x: 45, z: FENCE_Z + 8 },
      };
      layout.airport = data;
      Airfield._runway(world);
      Airfield._aprons(world);
      if (VH.Terminal && VH.Terminal.build) VH.Terminal.build(world, layout, data); // the walk-in terminal
      else Airfield._terminal(world);
      Airfield._tower(world);
      Airfield._hangars(world);
      Airfield._landside(world, layout);
      Airfield._fences(world);
      Airfield._infield(world, layout, data); // 4.0: the infield and the edges
      return data;
    }

    static _runway(world) {
      const r = RWY;
      const z0 = r.z - r.w / 2;
      const z1 = r.z + r.w / 2;
      asphalt(world, r.x0 - 60, z0, r.x1 + 60, z1, 0x8c8c8c);
      // Blast pads at the ends (yellow chevrons on darker paving).
      for (const [xa, xb] of [[r.x0 - 60, r.x0], [r.x1, r.x1 + 60]]) {
        for (let x = xa + 6; x < xb - 4; x += 12) {
          mark(world, x, r.z - 1, x + 4, r.z + 1, 0xe0b12e);
          for (const s of [-1, 1]) mark(world, x, r.z + s * 6, x + 3, r.z + s * 9, 0xe0b12e);
        }
      }
      // Edge lines, threshold bars ("piano keys"), centre dashes, touchdown bars, aiming points.
      mark(world, r.x0, z0 + 1, r.x1, z0 + 1.9, 0xf4f4ef);
      mark(world, r.x0, z1 - 1.9, r.x1, z1 - 1, 0xf4f4ef);
      for (const [x, dir] of [[r.x0, 1], [r.x1, -1]]) {
        for (let i = 0; i < 12; i++) {
          const across = z0 + 4 + i * 4.6 + (i >= 6 ? 3.4 : 0);
          mark(world, x + dir * 4, across, x + dir * 34, across + 2.4, 0xf4f4ef);
        }
        mark(world, x + dir * 1, z0 + 2, x + dir * 2.4, z1 - 2, 0xf4f4ef);
        for (const t of [150, 300, 450]) {
          for (const s of [-1, 1]) mark(world, x + dir * t, r.z + s * 7, x + dir * (t + 22), r.z + s * 11, 0xf4f4ef);
        }
        for (const s of [-1, 1]) mark(world, x + dir * 300, r.z + s * 13, x + dir * 350, r.z + s * 20, 0xf4f4ef);
      }
      designator(world, '09', r.x0 + 62, r.z, 1);
      designator(world, '27', r.x1 - 62, r.z, -1);
      for (let x = r.x0 + 110; x < r.x1 - 110; x += 50) mark(world, x, r.z - 0.45, x + 30, r.z + 0.45, 0xf4f4ef);
      // Edge lights; green at the thresholds, red at the ends.
      for (let x = r.x0; x <= r.x1 + 0.1; x += 60) for (const z of [z0 - 1.5, z1 + 1.5]) lamp(world, x, z, 0xfff4dc, 2.2);
      for (let z = z0 + 3; z < z1 - 2; z += 6) {
        lamp(world, r.x0 - 1.5, z, 0x5cff8a, 2.6);
        lamp(world, r.x1 + 1.5, z, 0x5cff8a, 2.6);
        lamp(world, r.x0 - 60, z, 0xff4a3a, 2.6);
        lamp(world, r.x1 + 60, z, 0xff4a3a, 2.6);
      }
      // Approach lights west of the runway (east of it is the bay); none in a road (Mill Lane crosses them).
      for (let x = r.x0 - 90; x > r.x0 - 390; x -= 30) {
        for (let k = -2; k <= 2; k++) if (!world.onRoad(x, r.z + k * 2.5, 1)) lamp(world, x, r.z + k * 2.5, 0xffffff, 2.8, 1.2);
      }
      // Windsock pole (the sock itself waves in the runtime) and a sign board.
      const ws = { x: r.x0 + 40, z: z0 - 30 };
      const ctx = world.ctxAt(ws.x, ws.z);
      ctx.prop.box(ws.x - 0.09, 0, ws.z - 0.09, ws.x + 0.09, 6.2, ws.z + 0.09, VH.col(0xd8dcdf));
      world.physics.addBox(ws.x - 0.12, 0, ws.z - 0.12, ws.x + 0.12, 6.2, ws.z + 0.12, 'pole', F().ALL);
      world.airfieldWindsock = { x: ws.x, y: 6.1, z: ws.z };
    }

    static _aprons(world) {
      const t = TWY;
      asphalt(world, t.x0, t.z - t.w / 2, t.x1, t.z + t.w / 2, 0x949494);
      for (let x = t.x0; x < t.x1; x += 10) mark(world, x, t.z - 0.3, Math.min(t.x1, x + 10), t.z + 0.3, 0xe0b12e);
      for (let x = t.x0; x <= t.x1 + 0.1; x += 40) for (const z of [t.z - t.w / 2 - 1, t.z + t.w / 2 + 1]) lamp(world, x, z, 0x3d7bff, 2.6, 0.3);
      const rz1 = RWY.z + RWY.w / 2; // the runway's south edge (the runway is north of the taxiway)
      const tz0 = t.z - t.w / 2;
      for (const x of LINKS) {
        asphalt(world, x - 12, rz1, x + 12, tz0, 0x949494);
        mark(world, x - 0.3, rz1, x + 0.3, tz0, 0xe0b12e);
        // Hold-short bars across the link near the runway.
        mark(world, x - 12, rz1 + 6, x + 12, rz1 + 6.5, 0xe0b12e);
        mark(world, x - 12, rz1 + 7.2, x + 12, rz1 + 7.7, 0xe0b12e);
      }
      pave(world, APRON.x0, APRON.z0, APRON.x1, APRON.z1, 0xbcbab3);
      pave(world, GA.x0, GA.z0, GA.x1, GA.z1, 0xb6b4ad);
      pave(world, SERVICE.x0, SERVICE.z0, SERVICE.x1, SERVICE.z1, 0xb0aea7);
      // Stand markings. airside.js lays out the taxilane, the stands' turn-ins and
      // stop bars, the airside road and the equipment pads (VH.Airside.markings).
      let AM = null;
      try {
        AM = VH.Airside && VH.Airside.markings ? VH.Airside.markings() : null;
      } catch (err) {
        console.warn('[airfield] airside markings', err);
      }
      if (AM) {
        // (The remote stands' apron, west of this one, comes with them.)
        for (const p of AM.pads || []) pave(world, p.x0, p.z0, p.x1, p.z1, 0xb9b7b0);
        for (const l of AM.lines) stripe(world, l.pts, l.w, l.color, l.dash);
        for (const r of AM.rects) mark(world, r[0], r[1], r[2], r[3], r[4], 0.022);
        for (const s of STANDS) for (const k of [-1, 1]) mark(world, s.x + k * 20, s.z - 18, s.x + k * 20 + 0.4 * k, s.z + 8, 0xf4f4ef);
      } else {
        for (const s of STANDS) {
          mark(world, s.x - 0.3, APRON.z0, s.x + 0.3, s.z + 22, 0xe0b12e);
          mark(world, s.x - 5, s.z + 19.5, s.x + 5, s.z + 20.2, 0xe0b12e);
          for (const k of [-1, 1]) mark(world, s.x + k * 20, s.z - 24, s.x + k * 20 + 0.4 * k, s.z + 24, 0xf4f4ef);
        }
        mark(world, -380, APRON.z0 - 1, -170, APRON.z0 - 0.4, 0xe0b12e);
      }
      // Taxi line from the taxiway onto the GA apron.
      mark(world, 100, GA.z0 - 1, 300, GA.z0 - 0.4, 0xe0b12e);
      // Helipad: a circle of light posts, an H and a ring.
      const h = HELIPAD;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        lamp(world, h.x + Math.cos(a) * 10.5, h.z + Math.sin(a) * 10.5, 0x8dff9c, 2.2, 0.2);
      }
      mark(world, h.x - 9, h.z - 9, h.x + 9, h.z - 8.4, 0xf4f4ef, 0.021);
      mark(world, h.x - 9, h.z + 8.4, h.x + 9, h.z + 9, 0xf4f4ef, 0.021);
      mark(world, h.x - 9, h.z - 8.4, h.x - 8.4, h.z + 8.4, 0xf4f4ef, 0.021);
      mark(world, h.x + 8.4, h.z - 8.4, h.x + 9, h.z + 8.4, 0xf4f4ef, 0.021);
      mark(world, h.x - 3.4, h.z - 4.5, h.x - 2.2, h.z + 4.5, 0xf4f4ef, 0.022);
      mark(world, h.x + 2.2, h.z - 4.5, h.x + 3.4, h.z + 4.5, 0xf4f4ef, 0.022);
      mark(world, h.x - 2.2, h.z - 0.6, h.x + 2.2, h.z + 0.6, 0xf4f4ef, 0.022);
      // Spare ground equipment: a fuel bowser and baggage carts (with airside.js, parked
      // off the stands and the vehicles' routes, between the hangars).
      const spares = AM ? AM.spares : [[-232, -1272, 2.4, 7, 0xd7dbe0], [-205, -1262, 1.6, 3, 0xe0b12e], [-200, -1262, 1.6, 3, 0xe0b12e], [-195, -1262, 1.6, 3, 0xe0b12e]];
      for (const [x, z, sx, sz, c] of spares) {
        solid(world, world.ctxAt(x, z).propMatte, x - sx / 2, 0, z - sz / 2, x + sx / 2, 2.2, z + sz / 2, c, null, 'vehicle');
      }
      world.floodlights = world.floodlights || [];
      const masts = AM ? AM.masts : [[-470, -1300], [-90, -1340], [20, -1300], [180, -1330]];
      for (const [x, z] of masts) Airfield._floodMast(world, x, z, 34);
    }

    static _floodMast(world, x, z, radius) {
      const ctx = world.ctxAt(x, z);
      ctx.prop.box(x - 0.2, 0, z - 0.2, x + 0.2, 18, z + 0.2, VH.col(0x8a9099));
      ctx.prop.box(x - 1.6, 17.6, z - 0.4, x + 1.6, 18.5, z + 0.4, VH.col(0x2b2f36));
      ctx.screen.box(x - 1.45, 17.42, z - 0.3, x + 1.45, 17.62, z + 0.3, VH.col(0xf4f7ff, 2.4));
      world.physics.addBox(x - 0.22, 0, z - 0.22, x + 0.22, 18, z + 0.22, 'pole', F().ALL);
      world.floodlights.push({ x, z, r: radius, y: 0.03 });
    }

    static _terminal(world) {
      const T = TERMINAL;
      const cx = (T.x0 + T.x1) / 2;
      const ctx = world.ctxAt(cx, (T.z0 + T.z1) / 2);
      const b = ctx.b;
      const glass = { bay: 4, floorH: 5, ww: 0.94, wh: 0.86, style: 2, seed: 7 };
      const fac = (blank) => (blank ? [0, 0, 0, 3] : [glass.ww, glass.wh, glass.style, glass.seed]);
      const stone = VH.col(0xe8e2d6);
      const walls = VH.col(0x9fb5c4);
      // A two-storey glass hall on a stone plinth, split into chunk-sized pieces.
      for (let x = T.x0; x < T.x1; x += 70) {
        const x1 = Math.min(T.x1, x + 70);
        const c2 = world.ctxAt((x + x1) / 2, (T.z0 + T.z1) / 2);
        c2.b.box(x, 0, T.z0, x1, 0.8, T.z1, stone, { skip: { top: true } });
        const bays = Math.round((x1 - x) / glass.bay);
        c2.b.wall([x, 0.8, T.z1], 1, 0, x1 - x, 10, walls, null, [0, bays, 0, 2], fac(false));
        c2.b.wall([x1, 0.8, T.z0], -1, 0, x1 - x, 10, walls, null, [0, bays, 0, 2], fac(false));
        // The wave roof: three overlapping bands rising to the middle, overhanging both sides.
        c2.b.box(x, 10.8, T.z0 - 3, x1, 11.4, T.z1 + 3, VH.col(0xf2f0ea), { bottom: true });
        c2.b.box(x, 11.4, T.z0 + 6, x1, 12.6, T.z1 - 6, VH.col(0xf2f0ea));
        c2.b.box(x, 12.6, T.z0 + 15, x1, 13.4, T.z1 - 15, VH.col(0xdedcd5));
      }
      for (const [x, ux, uz] of [[T.x0, 0, 1], [T.x1, 0, -1]]) {
        const o = ux === 0 && uz === 1 ? [T.x0, 0.8, T.z0] : [T.x1, 0.8, T.z1];
        b.wall(o, ux, uz, T.z1 - T.z0, 10, walls, null, [0, Math.round((T.z1 - T.z0) / glass.bay), 0, 2], fac(false));
      }
      world.physics.addBox(T.x0, 0, T.z0, T.x1, 13.4, T.z1, 'building', F().ALL);
      // The forecourt between the doors and Airport Road.
      pave(world, T.x0, T.z1, T.x1, -1189.2, 0xcfcac0, 0.016);
      // Drop-off canopy over the kerb with columns, and the big sign.
      const cz0 = T.z1;
      const cz1 = T.z1 + 6.2;
      for (let x = T.x0 + 20; x < T.x1 - 20; x += 70) {
        const x1 = Math.min(T.x1 - 20, x + 70);
        const c3 = world.ctxAt((x + x1) / 2, cz1);
        c3.prop.box(x, 6.2, cz0, x1, 6.6, cz1, VH.col(0xf2f0ea), { bottom: true });
        c3.screen.box(x + 0.5, 6.15, cz1 - 2, x1 - 0.5, 6.2, cz1 - 1.4, VH.col(0xfff1d8, 1.6));
      }
      for (let x = T.x0 + 25; x < T.x1 - 20; x += 25) solid(world, world.ctxAt(x, cz1).prop, x - 0.3, KERB, cz1 - 1, x + 0.3, 6.2, cz1 - 0.4, 0xd8d4cb, null, 'pole');
      (world.signs || (world.signs = [])).push({ x: cx, y: 9.3, z: T.z1 + 0.12, yaw: 0, w: 46, h: 3.4, lines: ['VICEHAVEN INTERNATIONAL'], style: 'monolith' });
      (world.signs || (world.signs = [])).push({ x: T.x0 + 60, y: 5.2, z: cz1 + 0.05, yaw: 0, w: 12, h: 1.2, lines: ['DEPARTURES  ✈'], style: 'info' });
      (world.signs || (world.signs = [])).push({ x: T.x1 - 60, y: 5.2, z: cz1 + 0.05, yaw: 0, w: 12, h: 1.2, lines: ['ARRIVALS  ✈'], style: 'info' });
      // Jet bridges out to the two stands.
      for (const s of STANDS) {
        const c4 = world.ctxAt(s.x, T.z0 - 12);
        const bx0 = s.x - 6.5;
        solid(world, c4.prop, bx0 - 1.8, 4.2, T.z0 - 14, bx0 + 1.8, 7.0, T.z0, 0xc9ccd0, { bottom: true }, 'bridge');
        solid(world, c4.prop, bx0 - 2.6, 4.0, T.z0 - 19, bx0 + 2.6, 7.4, T.z0 - 14, 0xb5b9be, { bottom: true }, 'bridge');
        solid(world, c4.prop, bx0 - 0.5, 0, T.z0 - 17, bx0 + 0.5, 4.0, T.z0 - 16, 0x5a5f66, null, 'pole');
        c4.screen.box(bx0 - 1.7, 6.95, T.z0 - 13.8, bx0 + 1.7, 7.0, T.z0 - 0.2, VH.col(0xfff1d8, 1.2));
      }
    }

    static _tower(world) {
      const t = TOWER;
      const ctx = world.ctxAt(t.x, t.z);
      const shaft = VH.col(0xe6e3dc);
      ctx.b.box(t.x - 3.6, 0, t.z - 3.6, t.x + 3.6, 44, t.z + 3.6, shaft, { top: shaft });
      // Vertical window slits up the shaft.
      for (const [o, ux, uz] of [[[t.x - 1, 6, t.z + 3.61], 1, 0], [[t.x + 1, 6, t.z - 3.61], -1, 0]]) ctx.b.wall(o, ux, uz, 2, 36, VH.col(0x9fb5c4), null, [0, 1, 0, 12], [0.8, 0.85, 2, 5]);
      // The cab: a wider band of glass, a roof and a mast.
      ctx.b.box(t.x - 6.5, 44, t.z - 6.5, t.x + 6.5, 45.2, t.z + 6.5, VH.col(0xcfcac0), { bottom: true });
      const cab = VH.col(0x4d6a82);
      for (const [o, ux, uz] of [[[t.x - 6, 45.2, t.z + 6], 1, 0], [[t.x + 6, 45.2, t.z - 6], -1, 0], [[t.x + 6, 45.2, t.z + 6], 0, -1], [[t.x - 6, 45.2, t.z - 6], 0, 1]]) {
        ctx.b.wall(o, ux, uz, 12, 5, cab, null, [0, 4, 0, 1], [0.92, 0.9, 2, 9]);
      }
      ctx.screen.box(t.x - 5.9, 45.25, t.z - 5.9, t.x + 5.9, 50.1, t.z + 5.9, VH.col(0x9fd8ff, 0.35));
      ctx.b.box(t.x - 7, 50.2, t.z - 7, t.x + 7, 51.2, t.z + 7, VH.col(0xf2f0ea), { bottom: true });
      ctx.prop.box(t.x - 0.15, 51.2, t.z - 0.15, t.x + 0.15, 58, t.z + 0.15, VH.col(0x8a9099));
      world.physics.addBox(t.x - 3.6, 0, t.z - 3.6, t.x + 3.6, 44, t.z + 3.6, 'building', F().ALL);
      world.physics.addBox(t.x - 7, 44, t.z - 7, t.x + 7, 51.2, t.z + 7, 'building', F().ALL);
      world.beacons.push({ x: t.x, y: 58.2, z: t.z });
      world.airfieldRadar = { x: t.x + 3, y: 51.2, z: t.z + 3 };
    }

    static _hangars(world) {
      const z0 = -1262;
      const z1 = -1205;
      for (const [i, hg] of HANGARS.entries()) {
        const ctx = world.ctxAt((hg.x0 + hg.x1) / 2, (z0 + z1) / 2);
        const wall = VH.col(i ? 0x8e959c : 0x9aa1a8);
        const trim = VH.colMul(wall, 0.72);
        const H = 14;
        // Side and back walls (the front is a big open door facing the apron).
        solid(world, ctx.prop, hg.x0, 0, z0, hg.x0 + 0.5, H, z1, i ? 0x8e959c : 0x9aa1a8);
        solid(world, ctx.prop, hg.x1 - 0.5, 0, z0, hg.x1, H, z1, i ? 0x8e959c : 0x9aa1a8);
        solid(world, ctx.prop, hg.x0, 0, z1 - 0.5, hg.x1, H, z1, i ? 0x8e959c : 0x9aa1a8);
        solid(world, ctx.prop, hg.x0, 10.5, z0, hg.x1, H, z0 + 0.6, i ? 0x8e959c : 0x9aa1a8, { bottom: true });
        // The curved roof: a few stepped slabs, and the inside of it.
        for (let k = 0; k < 4; k++) {
          const inset = k * 7;
          ctx.prop.box(hg.x0 - 0.3, H + k * 0.9, z0 + inset * 0.15 - 0.3, hg.x1 + 0.3, H + (k + 1) * 0.9, z1 - inset * 0.15 + 0.3, k % 2 ? trim : wall, { bottom: k === 0 });
        }
        world.physics.addBox(hg.x0, H, z0, hg.x1, H + 3.6, z1, 'building', F().ALL);
        // Ribs on the walls, lights inside, a floor.
        for (let x = hg.x0 + 4; x < hg.x1 - 2; x += 6) ctx.prop.box(x - 0.1, 0, z1 + 0.0, x + 0.1, H, z1 + 0.15, trim);
        ctx.concrete.topRect(hg.x0 + 0.5, z0, hg.x1 - 0.5, z1 - 0.5, 0.02, VH.col(0x9d9b95), 6);
        for (let x = hg.x0 + 10; x < hg.x1 - 5; x += 15) ctx.screen.box(x - 2, H - 0.25, (z0 + z1) / 2 - 0.4, x + 2, H - 0.1, (z0 + z1) / 2 + 0.4, VH.col(0xf4f7ff, 1.8));
        (world.signs || (world.signs = [])).push({ x: (hg.x0 + hg.x1) / 2, y: 12.2, z: z0 - 0.1, yaw: Math.PI, w: 20, h: 1.8, lines: [i ? 'HANGAR 2  ·  CHARTER' : 'HANGAR 1  ·  ARDEA FLYING CLUB'], style: 'info' });
      }
    }

    static _landside(world, layout) {
      // Car park: bays and lamp posts.
      const C = CARPARK;
      pave(world, C.x0, C.z0, C.x1, C.z1, 0x8f8f8f, 0.014);
      for (let x = C.x0 + 4; x < C.x1 - 4; x += 3) {
        mark(world, x, C.z0 + 4, x + 0.12, C.z0 + 9, 0xf4f4ef, 0.022);
        mark(world, x, C.z1 - 9, x + 0.12, C.z1 - 4, 0xf4f4ef, 0.022);
      }
      for (let x = C.x0 + 20; x < C.x1; x += 40) world.addProp('streetlight', x, 0, (C.z0 + C.z1) / 2, 0, 1);
      // Street lights along Grand Avenue to the airport and along Airport Road,
      // where the roadside strips (suburbs.js) don't already light the pavement.
      const strips = layout.strips || [];
      const onStrip = (x, z) => strips.some((s) => x >= s.x0 - 1 && x <= s.x1 + 1 && z >= s.z0 - 1 && z <= s.z1 + 1);
      const lamp = (x, z, yaw) => {
        if (!onStrip(x, z)) world.addProp('streetlight', x, 0, z, yaw, 1);
      };
      for (let z = -1160; z < -660; z += 38) {
        lamp(15.5, z, -Math.PI / 2);
        if (z + 19 < -655) lamp(-15.5, z + 19, Math.PI / 2); // not inside the Northgate plaza
      }
      for (let x = -740; x < 330; x += 40) {
        if (x > -440 && x < -70) continue; // the terminal's canopy
        if (Math.abs(x) < 20 || (x > 20 && x < 70)) continue; // the junction, the gate
        lamp(x, -1191.5, 0);
        if (Math.abs(x + 20) > 20) lamp(x + 20, -1168.5, Math.PI); // not on Grand Avenue itself
      }
      (world.signs || (world.signs = [])).push({ x: 26, y: 3.2, z: -1150, yaw: -Math.PI / 2, w: 9, h: 3, lines: ['VICEHAVEN', 'INTERNATIONAL ✈'], style: 'welcome' });
      const ctx = world.ctxAt(26, -1150);
      ctx.prop.box(25.8, 0, -1154.2, 26.2, 1.7, -1153.8, VH.col(0x5a5f66));
      ctx.prop.box(25.8, 0, -1146.2, 26.2, 1.7, -1145.8, VH.col(0x5a5f66));
    }

    static _fences(world) {
      const z = FENCE_Z;
      const W = -1030;
      const E = 345;
      const N = -1510;
      // Landside line: west of the terminal, between it and the gate, east of the gate.
      fence(world, W, z, TERMINAL.x0, z);
      fence(world, TERMINAL.x1, z, SERVICE.x0, z);
      fence(world, SERVICE.x1, z, E, z);
      fence(world, E, z, E, N);
      fence(world, W, N, E, N);
      fence(world, W, z, W, N);
      // The gate: a guard hut and a raised barrier arm.
      const ctx = world.ctxAt(SERVICE.x0, z);
      solid(world, ctx.prop, SERVICE.x0 - 4.5, 0, z + 1, SERVICE.x0 - 1, 2.8, z + 4, 0xe8e2d6, null, 'building');
      ctx.screen.box(SERVICE.x0 - 1.02, 1.2, z + 1.5, SERVICE.x0 - 0.98, 2.2, z + 3.5, VH.col(0xfff1d8, 1.0));
      ctx.prop.box(SERVICE.x0 - 0.3, 0, z - 0.3, SERVICE.x0 + 0.3, 1.1, z + 0.3, VH.col(0xe0b12e));
      ctx.prop.box(SERVICE.x0 - 0.08, 1.0, z - 0.08, SERVICE.x0 + 0.08, 7.5, z + 0.08, VH.col(0xd8262e));
      (world.signs || (world.signs = [])).push({ x: SERVICE.x1 + 6, y: 2.4, z: z + 0.5, yaw: 0, w: 8, h: 1.6, lines: ['AIRSIDE', 'Authorised vehicles only'], style: 'info' });
    }

    /**
     * VICEHAVEN 4.0: the infield and the edges (the grass the 3.0 airport
     * left): west of the cargo stands the airport fire station, the fuel
     * farm, the approach radar and the ground-handling base; along the
     * landside fence the cargo sheds and the flight kitchen; inside the
     * north fence the perimeter road with the runway's distance boards, its
     * approach-path lights (PAPI), the glide-slope mast and a weather
     * station; the operations block and staff car park by the tower; the
     * water-rescue point at the east end; and outside the fence at the east
     * end a viewing area for plane spotters. Nothing stands on a runway,
     * taxiway or apron, under the approach, or on the airliners' or the
     * ground vehicles' routes (airside.js); the grass of the runway strip is
     * kept clear and declared open ground. data.grounds: [x0, z0, x1, z1,
     * colour] for the map.
     */
    static _infield(world, layout, data) {
      const K = VH.GroundsKit;
      const WN = VH.WNKit;
      const TK = VH.TownKit;
      const CK = VH.CountryKit;
      const SK = VH.SouthKit;
      if (!K || !WN || !TK || !CK || !SK) return;
      const PI = Math.PI;
      const G = (data.grounds = []);
      const keep = (x0, z0, x1, z1, col) => G.push([x0, z0, x1, z1, col]);
      const air = (surf, x0, y0, z0, x1, y1, z1, hex, tag) => SK.air(world, surf, x0, y0, z0, x1, y1, z1, hex, tag || 'building');
      const bowser = (x, z, yaw, hex) => {
        K.armyLorry(world, x, z, yaw, hex || 0xe8e4da, false);
        const [tx, tz] = CK.frame(x, z, yaw)(-1.0, 0);
        CK.wheel(world.ctxAt(x, z).prop, tx, 2.05, tz, 1.05, 5.0, yaw + PI / 2, 0xd8dcdf);
        world.physics.addOrientedBox(tx, tz, 1.1, 2.55, yaw, 0, 3.1, 'metal', F().ALL);
      };
      /** A baggage cart (low sides, a canopy), solid. */
      const cart = (x, z, yaw, hex) => {
        const ctx = world.ctxAt(x, z);
        const s = ctx.detail;
        s.orientedBox(x, z, 0.8, 1.5, yaw, 0.35, 0.5, VH.col(0x5a5f66));
        s.orientedBox(x, z, 0.82, 1.52, yaw, 0.5, 0.95, VH.col(hex || 0xe0b12e));
        s.orientedBox(x, z, 0.85, 1.55, yaw, 1.75, 1.85, VH.col(0x3a3f45));
        for (const [f, r] of [[-1.4, -0.75], [-1.4, 0.75], [1.4, -0.75], [1.4, 0.75]]) {
          const [px, pz] = CK.frame(x, z, yaw)(f, r);
          s.orientedBox(px, pz, 0.04, 0.04, yaw, 0.95, 1.75, VH.col(0x3a3f45));
        }
        world.physics.addOrientedBox(x, z, 0.85, 1.55, yaw, 0, 1.85, 'metal', F().ALL);
      };
      /** A unit load device (an airliner's luggage container, slope-sided) on its dolly, solid. */
      const uld = (x, z, yaw, hex) => {
        const ctx = world.ctxAt(x, z);
        ctx.detail.orientedBox(x, z, 0.85, 0.85, yaw, 0.3, 0.45, VH.col(0x5a5f66));
        ctx.prop.orientedBox(x, z, 0.78, 0.78, yaw, 0.45, 2.05, VH.col(hex || 0xc9ccd0));
        world.physics.addOrientedBox(x, z, 0.85, 0.85, yaw, 0, 2.05, 'metal', F().ALL);
      };
      /** A tug (a low tractor with a cab), solid. */
      const tug = (x, z, yaw, hex) => {
        const ctx = world.ctxAt(x, z);
        const fr = CK.frame(x, z, yaw);
        const ob = (f, r, hf, hr, y0, y1, c) => {
          const [px, pz] = fr(f, r);
          ctx.detail.orientedBox(px, pz, hr, hf, yaw, y0, y1, c);
        };
        ob(0, 0, 1.5, 0.8, 0.3, 1.0, VH.col(hex || 0xe0b12e));
        ob(-0.6, 0, 0.6, 0.75, 1.0, 1.9, VH.col(0x1d2832));
        for (const f of [-1.0, 1.0]) for (const r of [-0.8, 0.8]) {
          const [px, pz] = fr(f, r);
          CK.wheel(ctx.detail, px, 0.32, pz, 0.32, 0.25, yaw, 0x17181a);
        }
        world.physics.addOrientedBox(x, z, 0.85, 1.55, yaw, 0, 1.9, 'vehicle', F().ALL);
      };

      // The welcome sign's posts on Grand Avenue (3.0) get their colliders (the 4.0 audit).
      for (const z of [-1154, -1146]) world.physics.addBox(25.8, 0, z - 0.2, 26.2, 1.7, z + 0.2, 'pole', F().SOLID | F().SHOTS);

      // ---- The west infield's service road (to the cargo stands), and its link onto the taxiway.
      asphalt(world, -1026, -1336, -742, -1328, 0x8a8a8a);
      asphalt(world, -972, -1353, -960, -1336, 0x8a8a8a);
      mark(world, -1026, -1335.7, -742, -1335.5, 0xf4f4ef);
      mark(world, -1026, -1328.5, -742, -1328.3, 0xf4f4ef);
      keep(-1026, -1336, -742, -1328, '#62666b');

      // ---- The west fire station (the main one is havoc-air.js's, on the GA apron): three bays facing the taxiway, the crew block, the drill tower, the training ground.
      pave(world, -1024, -1328, -974, -1318, 0xa7a49b);
      K.bayShed(world, -1022, -1318, -976, -1294, 7, 'n', 3, { wall: 0xe8e4da, roof: 0x8e2a24 });
      keep(-1024, -1328, -974, -1278, '#e8e4da');
      for (let i = 0; i < 3; i++) {
        const x = -1022 + (46 / 3) * (i + 0.5);
        K.armyLorry(world, x, -1306, PI, 0xd8262e, 0xd8262e);
        world.ctxAt(x, -1306).screen.box(x - 0.6, 2.92, -1309.2, x + 0.6, 3.08, -1308.6, VH.col(0x3d7bff, 2.0));
      }
      K.board(world, -999, 6.3, -1318.1, PI, 10, 0.8, ['WEST FIRE STATION'], 'brand');
      K.hut(world, -1022, -1292, -990, -1278, 6, 0xe8e4da, 's', -1006, 211, true);
      {
        // The drill tower: a stair in a steel cage beside a tall block with windows.
        const ctx = world.ctxAt(-985, -1270);
        const sf = WN.stairFrame(world, ctx, -985, -1272, 12, 0xd8262e);
        for (let f = 1; f <= sf.flights; f++) {
          const yy = 0.15 + f * sf.rise + 1.0;
          WN.beam(ctx.prop, sf.fx0, yy, sf.fz0, sf.fx1, yy, sf.fz0, 0.06, 0xd8262e);
        }
        world.physics.addBox(sf.fx0, 0.75, sf.fz0 - 0.12, sf.fx1, 13.05, sf.fz0, 'railing', F().SOLID);
        for (const x of [sf.fx0, sf.fx1]) for (const z of [sf.fz0, sf.fz1]) world.physics.addBox(x - 0.1, 0, z - 0.1, x + 0.1, 1.0, z + 0.1, 'metal', F().SOLID); // the cage's corner posts, to the ground
        K.hut(world, sf.fx1, -1276, sf.fx1 + 7, -1264, 13, 0xc9c1a8, null, 0, 213);
      }
      pave(world, -1024, -1262, -994, -1206, 0x8f8c84);
      keep(-1024, -1262, -994, -1206, '#8f8c84');
      pave(world, -994, -1264, -960, -1222, 0xa7a49b); // the fire station's yard
      keep(-994, -1264, -960, -1222, '#a7a49b');
      K.armyLorry(world, -977, -1250, -PI / 2, 0xd8262e, 0xd8262e);
      K.jeep(world, -980, -1232, -PI / 2, 0xd8262e);
      {
        const ctx = world.ctxAt(-1009, -1236);
        CK.wheel(ctx.prop, -1009, 2.2, -1236, 2.0, 22, PI / 2, 0x5a5a56);
        CK.wheel(ctx.prop, -1009, 2.2, -1247.6, 1.4, 1.0, PI / 2, 0x2a2b2a);
        ctx.prop.box(-1009.15, 3.8, -1228, -1008.85, 7.2, -1225.5, VH.col(0x4a4a46)); // the tail fin
        ctx.prop.box(-1016, 2.0, -1238, -1002, 2.3, -1234, VH.col(0x4a4a46), { bottom: true }); // the wings
        world.physics.addBox(-1011, 0, -1248.1, -1007, 4.2, -1225, 'metal', F().ALL);
        world.physics.addBox(-1016, 2.0, -1238, -1002, 2.3, -1234, 'metal', F().ALL);
        world.physics.addBox(-1009.15, 3.8, -1228, -1008.85, 7.2, -1225.5, 'metal', F().ALL);
        for (const z of [-1258, -1214]) for (const x of [-1020, -998]) solid(world, ctx.prop, x - 0.2, 0, z - 0.2, x + 0.2, 0.9, z + 0.2, 0xd8262e, null, 'metal'); // hydrants
        K.board(world, -996, 1.6, -1258, PI / 2, 3.6, 0.8, ['FIRE TRAINING GROUND'], 'brand', true);
      }

      // ---- The approach radar, by the fence.
      pave(world, -992, -1222, -974, -1204, 0xa7a49b);
      {
        const ctx = world.ctxAt(-983, -1213);
        solid(world, ctx.concrete, -987, 0, -1217, -979, 2.5, -1209, 0xd8d4cb, null, 'building');
        solid(world, ctx.concrete, -984.5, 2.5, -1214.5, -981.5, 14, -1211.5, 0xe6e3dc, null, 'building');
        ctx.prop.cylinder(-983, 14, -1213, 1.6, 1.2, 0.8, 12, VH.col(0x8a8f95), true);
        solid(world, ctx.prop, -992, 0, -1221, -988, 2.6, -1215, 0xe6e3dc, null, 'building');
        world.airfieldRadar2 = { x: -983, y: 14.8, z: -1213 };
      }
      keep(-992, -1222, -974, -1204, '#d8d4cb');

      // ---- The fuel farm: four tanks in a bund wall, the pump house and the tankers' stand.
      {
        pave(world, -960, -1328, -866, -1300, 0xa7a49b);
        pave(world, -956, -1300, -870, -1226, 0x9a978d);
        keep(-960, -1328, -866, -1206, '#b0ada4');
        const ctx = world.ctxAt(-913, -1263);
        for (const [a, b, c, d] of [[-956, -1300, -870, -1299.7], [-956, -1226.3, -870, -1226], [-956, -1300, -955.7, -1226], [-870.3, -1300, -870, -1226]]) solid(world, ctx.concrete, a, 0, b, c, 1.2, d, 0xb6b1a5, null, 'wall');
        for (const [x, z] of [[-936, -1281], [-890, -1281], [-936, -1245], [-890, -1245]]) {
          SK.drum(world, ctx.prop, x, 0, z, 8, 10, 28, 0xe8e4da, 'tank');
          ctx.prop.cylinder(x, 10, z, 8.05, 8.05, 0.35, 28, VH.col(0xb6b1a5), false);
          ctx.prop.cylinder(x, 4.6, z, 8.05, 8.05, 0.6, 28, VH.col(0x2f7f86), false);
        }
        for (const z of [-1263.5, -1260.5]) {
          solid(world, ctx.prop, -936, 0.6, z - 0.2, -890, 0.95, z + 0.2, 0x8a8f95, null, 'metal');
          for (const x of [-926, -913, -900]) solid(world, ctx.prop, x - 0.12, 0, z - 0.12, x + 0.12, 0.6, z + 0.12, 0x5a5f66, null, 'pole');
        }
        pave(world, -960, -1222, -866, -1206, 0xa7a49b);
        K.hut(world, -956, -1222, -940, -1208, 4, 0xd8d4cb, 'e', -1215, 221, true);
        K.board(world, -939.9, 3.2, -1215, PI / 2, 3.2, 0.5, ['PUMP HOUSE'], 'info');
        bowser(-918, -1214, PI / 2);
        bowser(-896, -1214, PI / 2);
        for (const x of [-929, -907, -885]) {
          solid(world, ctx.prop, x - 0.15, 0, -1218.6, x + 0.15, 5.2, -1218.3, 0x5a5f66, null, 'pole');
          air(ctx.prop, x - 1.0, 5.0, -1219, x + 1.0, 5.3, -1209.4, 0x5a5f66);
        }
        K.board(world, -870, 1.8, -1324, PI / 2, 4, 1.0, ['FUEL FARM', 'NO SMOKING · NO NAKED FLAMES'], 'brand', true);
      }

      // ---- The ground-handling base: the equipment sheds, the office, the yard of carts and containers.
      {
        pave(world, -856, -1328, -748, -1200, 0xa7a49b);
        keep(-856, -1328, -748, -1200, '#a7a49b');
        K.bayShed(world, -852, -1318, -772, -1294, 6, 'n', 5, { wall: 0xd8d4cb, roof: 0x5a5f66 });
        keep(-852, -1318, -772, -1294, '#d8d4cb');
        K.board(world, -812, 5.4, -1318.1, PI, 9, 0.7, ['GROUND HANDLING BASE'], 'info');
        for (let i = 0; i < 5; i++) {
          const x = -852 + 16 * (i + 0.5);
          if (i === 2) {
            // An aircraft stair truck.
            const ctx = world.ctxAt(x, -1306);
            solid(world, ctx.detail, x - 1.2, 0, -1312, x + 1.2, 1.4, -1302, 0xe8e4da, null, 'metal');
            for (let k = 0; k < 10; k++) ctx.detail.box(x - 0.9, 1.4 + k * 0.35, -1311 + k * 0.6, x + 0.9, 1.6 + k * 0.35, -1310.4 + k * 0.6, VH.col(0x8a8f95));
            world.physics.addBox(x - 0.9, 1.4, -1311, x + 0.9, 5.1, -1305, 'metal', F().SOLID);
          } else if (i === 4) {
            K.armyLorry(world, x, -1306, PI, 0xf2f2ee, 0xf2f2ee); // a catering truck in for a service
          } else {
            tug(x - 3, -1308, PI, i === 1 ? 0xd8262e : 0xe0b12e);
            tug(x + 3, -1308, PI);
          }
        }
        K.hut(world, -852, -1290, -826, -1272, 5, 0xd8d4cb, 'e', -1281, 231, true);
        for (let row = 0; row < 3; row++) for (let i = 0; i < 7; i++) cart(-816 + i * 3.2, -1280 + row * 5, 0, [0xe0b12e, 0x2f7f86, 0xe0b12e][row]);
        for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) uld(-846 + i * 2.6, -1260 + row * 3.2, 0, 0xc9ccd0);
        for (let i = 0; i < 4; i++) tug(-818 + i * 4, -1244, 0, 0xe0b12e);
        K.armyLorry(world, -800, -1226, PI / 2, 0xf2f2ee, 0xf2f2ee);
        K.armyLorry(world, -800, -1212, PI / 2, 0xf2f2ee, 0xf2f2ee);
        bowser(-840, -1222, -PI / 2);
        TK.floodMast(world, -770, -1268, 14, -PI / 2, 18, 4);
        TK.floodMast(world, -846, -1238, 14, PI / 2, 18, 4);
      }

      // ---- Along the landside fence: the cargo sheds and the flight kitchen.
      {
        pave(world, -742, -1266, -560, -1254, 0xb0aea7);
        keep(-742, -1266, -560, -1254, '#b0aea7');
        K.bayShed(world, -740, -1254, -680, -1212, 9, 'n', 4, { wall: 0xc9ccd0, roof: 0x6f7468 });
        keep(-740, -1254, -680, -1212, '#c9ccd0');
        K.hut(world, -678, -1254, -566, -1206, 11, 0xc9ccd0, null, 0, 241);
        keep(-678, -1254, -566, -1206, '#c9ccd0');
        const ctx = world.ctxAt(-620, -1255);
        for (let x = -670; x < -570; x += 14) {
          ctx.prop.box(x, 0, -1254.08, x + 6, 5.2, -1254.0, VH.col(0x6f7468)); // roller doors (down)
          for (let y = 0.4; y < 5.2; y += 0.4) ctx.detail.box(x, y, -1254.12, x + 6, y + 0.04, -1254.08, VH.col(0x5a5f66));
          solid(world, ctx.concrete, x - 0.5, 0, -1255.2, x + 6.5, 1.1, -1254, 0xb6b1a5, null, 'wall'); // a dock leveller
        }
        K.board(world, -622, 9.0, -1254.1, PI, 14, 1.2, ['VICEHAVEN AIR CARGO'], 'brand');
        K.board(world, -710, 8.4, -1254.1, PI, 8, 0.6, ['TRANSIT SHED'], 'info');
        for (let i = 0; i < 6; i++) uld(-733 + i * 2.6, -1236, 0, 0xc9ccd0);
        for (let i = 0; i < 4; i++) uld(-704 + i * 2.6, -1240, 0, 0x8a8f95);
        tug(-716, -1246, PI);
        for (let i = 0; i < 12; i++) uld(-660 + i * 7.5, -1260, 0, i % 3 ? 0xc9ccd0 : 0x8a8f95);
        // The flight kitchen.
        pave(world, -560, -1250, -430, -1198, 0xb0aea7);
        pave(world, -560, -1266, -520, -1250, 0xb0aea7);
        keep(-560, -1266, -430, -1198, '#b0aea7');
        K.hut(world, -556, -1246, -476, -1210, 8, 0xe8e4da, 'n', -516, 243);
        keep(-556, -1246, -476, -1210, '#e8e4da');
        K.board(world, -516, 6.6, -1246.1, PI, 10, 0.8, ['BAYSIDE FLIGHT KITCHEN'], 'info');
        solid(world, ctx.concrete, -552, 0, -1249, -530, 1.2, -1246, 0xb6b1a5, null, 'wall');
        solid(world, ctx.concrete, -502, 0, -1249, -480, 1.2, -1246, 0xb6b1a5, null, 'wall');
        K.armyLorry(world, -541, -1258, PI, 0xf2f2ee, 0xf2f2ee);
        K.armyLorry(world, -489, -1258, PI, 0xf2f2ee, 0xf2f2ee);
        K.hut(world, -466, -1240, -450, -1226, 3.4, 0xd8d4cb, 'e', -1233, 245, true);
        K.board(world, -449.9, 2.95, -1233, PI / 2, 3.6, 0.5, ['AIRSIDE SECURITY'], 'info');
        for (const x of [-462, -452]) K.jeep(world, x, -1212, 0, 0x2a55a8);
      }

      // ---- By the tower: the operations block, a garden, the staff car park.
      {
        K.hut(world, -76, -1246, -52, -1230, 7, 0xe6e3dc, 'e', -1238, 261, true);
        K.board(world, -51.9, 3.0, -1238, PI / 2, 5, 0.5, ['AIRPORT OPERATIONS'], 'info');
        keep(-76, -1246, -52, -1230, '#e6e3dc');
        K.ground(world, -78, -1228, -46, -1198, 'lawn');
        K.ground(world, -46, -1218, -32, -1198, 'lawn');
        K.ground(world, -64, -1230, -58, -1198, 'gravel');
        keep(-78, -1228, -32, -1198, '#7da35a');
        for (const z of [-1222, -1210]) world.addProp('bench', -56, 0, z, -PI / 2, 1);
        world.addProp('treeB', -72, 0, -1206, 1, 0.9);
        asphalt(world, -30, -1246, 30, -1198, 0x8a8a8a);
        keep(-30, -1246, 30, -1198, '#62666b');
        const cars = TK.shells('airport staff');
        let k = 0;
        for (let x = -26.65; x < 26; x += 2.7) {
          mark(world, x - 1.29, -1246, x - 1.23, -1240, 0xf4f4ef, 0.022);
          mark(world, x - 1.29, -1204, x - 1.23, -1198, 0xf4f4ef, 0.022);
          k++;
          if (k % 3 !== 0) cars.add(x, -1243, PI, { y: 0, seed: k + 300 });
          if (k % 2) cars.add(x, -1201, 0, { y: 0, seed: k + 330 });
        }
        cars.build(world);
        K.board(world, 27.5, 2.2, -1222, PI / 2, 4.4, 0.9, ['STAFF PARKING', 'PERMIT HOLDERS ONLY'], 'info', true);
      }

      // ---- Inside the north fence: the perimeter road, the runway's boards and lights, the glide slope, a weather station.
      asphalt(world, -1027, -1506, 342, -1498, 0x8a8a8a);
      keep(-1027, -1506, 342, -1498, '#62666b');
      for (let k = 1; k <= 4; k++) {
        const x = RWY.x1 - k * 304.8;
        K.board(world, x, 1.0, -1488, -PI / 2, 1.2, 1.0, [String(k)], 'monolith', true);
      }
      {
        // PAPI: four boxes of lights beside the touchdown zone (two show red, two white, on the glide path).
        const ctx = world.ctxAt(-690, -1490);
        for (let i = 0; i < 4; i++) {
          const z = -1486 - i * 3;
          solid(world, ctx.prop, -690.6, 0, z - 0.6, -689.4, 0.8, z + 0.6, 0xd8d4cb, null, 'metal');
          ctx.screen.box(-690.66, 0.35, z - 0.4, -690.6, 0.65, z + 0.4, VH.col(i < 2 ? 0xff3a2a : 0xf4f7ff, 2.4));
        }
        // The glide slope: a slim mast with its aerials, and the hut.
        const gx = -640, gz = -1492;
        ctx.prop.box(gx - 0.15, 0, gz - 0.15, gx + 0.15, 9, gz + 0.15, VH.col(0xf4f4ef));
        for (const y of [2.5, 5, 7.5]) ctx.prop.box(gx - 0.5, y, gz - 0.9, gx - 0.15, y + 1.2, gz + 0.9, VH.col(0xd8dcdf));
        for (let y = 0; y < 9; y += 1.5) ctx.prop.box(gx - 0.16, y, gz - 0.16, gx + 0.16, y + 0.75, gz + 0.16, VH.col(0xd8262e));
        world.physics.addBox(gx - 0.5, 0, gz - 0.9, gx + 0.16, 9, gz + 0.9, 'pole', F().ALL);
        solid(world, ctx.prop, gx + 2, 0, gz - 1.5, gx + 5, 2.6, gz + 1.5, 0xe6e3dc, null, 'building');
        // The weather station: a white picket compound, a louvred screen, the wind mast.
        const mx = -150, mz = -1492;
        for (const [a, b, c, d] of [[mx - 4, mz - 4, mx + 4, mz - 3.9], [mx - 4, mz + 3.9, mx + 4, mz + 4], [mx - 4, mz - 4, mx - 3.9, mz + 4], [mx + 3.9, mz - 4, mx + 4, mz + 4]]) {
          solid(world, world.ctxAt(mx, mz).prop, a, 0, b, c, 1.1, d, 0xf4f4ef, null, 'fence');
        }
        const mctx = world.ctxAt(mx, mz);
        solid(world, mctx.prop, mx - 1.6, 0, mz - 0.6, mx - 0.4, 1.7, mz + 0.6, 0xf4f4ef, null, 'wood');
        mctx.prop.box(mx + 1.9, 0, mz - 0.06, mx + 2.1, 8, mz + 0.06, VH.col(0xb8bcc0));
        world.physics.addBox(mx + 1.88, 0, mz - 0.1, mx + 2.12, 8, mz + 0.1, 'pole', F().ALL);
        for (const a of [0, 2.1, 4.2]) mctx.prop.box(mx + 2 + Math.cos(a) * 0.5 - 0.08, 8, mz + Math.sin(a) * 0.5 - 0.08, mx + 2 + Math.cos(a) * 0.5 + 0.08, 8.16, mz + Math.sin(a) * 0.5 + 0.08, VH.col(0x2a2d31));
        mctx.prop.box(mx + 1.5, 7.9, mz - 0.03, mx + 2.5, 7.95, mz + 0.03, VH.col(0x2a2d31));
        K.ground(world, mx - 3.9, mz - 3.9, mx + 3.9, mz + 3.9, 'lawn2');
      }

      // ---- The runway strip: grass kept clear for the aircraft (open ground), with the signs at each link.
      VH.Districts.open(TWY.x0 - 2, RWY.z + RWY.w / 2 + 1, TWY.x1 + 2, TWY.z - TWY.w / 2 - 1, 'Runway 09/27 strip, kept clear for aircraft');
      VH.Districts.open(-1030, RWY.z + RWY.w / 2 + 1, TWY.x0 - 2, -1336, 'Runway 09 end, kept clear for the departure hold');
      for (const [i, x] of LINKS.entries()) {
        K.board(world, x + 22, 0.9, -1402, PI / 2, 1.2, 0.8, ['L' + (i + 1)], 'monolith', true);
        K.board(world, x - 22, 0.9, -1409, PI / 2, 1.8, 0.8, ['09-27'], 'brand', true);
      }

      // ---- The water-rescue point at the east end (the bay is just past the fence).
      {
        pave(world, 268, -1406, 342, -1358, 0xa7a49b);
        keep(268, -1406, 342, -1358, '#a7a49b');
        const boatOn = (x, z) => {
          const ctx = world.ctxAt(x, z);
          ctx.detail.box(x - 1.2, 0.5, z - 4.5, x + 1.2, 0.7, z + 4.5, VH.col(0x3a3d36));
          for (const dz of [-2.5, 2.5]) for (const s of [-1, 1]) CK.wheel(ctx.detail, x + s * 1.25, 0.4, z + dz, 0.4, 0.25, 0, 0x17181a);
          ctx.prop.box(x - 1.3, 0.7, z - 3.2, x + 1.3, 1.9, z + 4, VH.col(0xff6a1a));
          ctx.prop.orientedBox(x, z - 3.9, 1.1, 0.7, 0, 0.9, 1.9, VH.col(0xff6a1a));
          ctx.prop.box(x - 0.9, 1.9, z - 0.5, x + 0.9, 2.9, z + 1.8, VH.col(0xf2f2ee));
          ctx.prop.box(x - 1.32, 1.4, z - 3, x + 1.32, 1.6, z + 3.8, VH.col(0x2a2d31));
          world.physics.addBox(x - 1.35, 0, z - 4.6, x + 1.35, 2.9, z + 4.5, 'metal', F().ALL);
        };
        boatOn(286, -1386);
        boatOn(298, -1386);
        K.hut(world, 318, -1400, 336, -1386, 3.2, 0xe8e4da, 'w', -1393, 251, true);
        K.board(world, 317.9, 2.9, -1393, -PI / 2, 4, 0.5, ['WATER RESCUE'], 'brand');
        tug(306, -1368, PI / 2);
      }

      // ---- Outside the fence at the east end: the runway viewing area (plane spotters' car park, a deck, a path).
      {
        asphalt(world, 348, -1414, 377, -1354, 0x8a8a8a);
        keep(348, -1414, 377, -1354, '#62666b');
        const cars = TK.shells('runway viewing');
        let k = 0;
        for (let z = -1411.3; z < -1356; z += 2.7) {
          mark(world, 348, z - 1.35, 354, z - 1.29, 0xf4f4ef, 0.022);
          k++;
          if (k % 3 !== 2) cars.add(351, z, -PI / 2, { y: 0, seed: k + 400 });
        }
        cars.build(world);
        const ctx = world.ctxAt(361, -1340);
        K.ground(world, 347, -1354, 376, -1326, 'lawn');
        K.ground(world, 347, -1300, 376, -1196, 'lawn');
        keep(347, -1354, 376, -1196, '#7da35a');
        pave(world, 349, -1326, 375, -1300, 0xd8d4cb);
        WN.deck(world, ctx.wood, 349, -1350, 373, -1334, 2.6, 0x8a6a48, 'deck');
        WN.deckRails(world, 349, -1350, 373, -1334, 2.6, [{ side: 's', a0: 350.9, a1: 353.1 }, { side: 's', a0: 368.9, a1: 371.1 }], 0x3f454c);
        WN.stairs(world, ctx.wood, 352, -1326.5, 'n', 7.5, 2.2, 0, 2.6, 0x8a6a48, { railHex: 0x3f454c });
        WN.stairs(world, ctx.wood, 370, -1326.5, 'n', 7.5, 2.2, 0, 2.6, 0x8a6a48, { railHex: 0x3f454c });
        for (const x of [349.3, 355, 361, 367, 372.7]) for (const z of [-1349.7, -1334.3]) solid(world, ctx.wood, x - 0.15, 0, z - 0.15, x + 0.15, 2.4, z + 0.15, 0x6b4e33, null, 'wood');
        for (const x of [355, 361, 367]) world.addProp('bench', x, 2.6, -1340, -PI / 2, 1);
        for (const z of [-1347, -1343]) {
          // Coin-free telescopes along the rail.
          ctx.prop.box(349.9, 2.6, z - 0.08, 350.06, 3.7, z + 0.08, VH.col(0x2a2d31));
          ctx.prop.box(349.6, 3.7, z - 0.18, 350.4, 4.0, z + 0.18, VH.col(0x2f7f86));
          world.physics.addBox(349.6, 2.6, z - 0.18, 350.4, 4.0, z + 0.18, 'metal', F().SOLID | F().SHOTS);
        }
        K.board(world, 361, 1.6, -1325.8, 0, 6, 1.0, ['RUNWAY 27 VIEWING AREA', 'PLEASE STAY BEHIND THE FENCE'], 'park', true);
        // A snack van.
        solid(world, ctx.prop, 356, 0.4, -1316, 366, 3.0, -1311.6, 0xf2f2ee, null, 'metal');
        ctx.prop.box(358, 1.3, -1311.6, 364, 2.2, -1311.55, VH.col(0x1d2832));
        air(ctx.prop, 357.5, 2.5, -1311.6, 364.5, 2.62, -1310.2, 0xd84a5a);
        for (const s of [-1, 1]) for (const x of [358, 364]) CK.wheel(ctx.prop, x, 0.4, -1313.8 + s * 2.2, 0.4, 0.25, PI / 2, 0x17181a);
        K.board(world, 361, 3.4, -1311.5, 0, 4.6, 0.6, ['PLANE SPOTTERS SNACKS'], 'neon');
        for (const x of [352, 370]) world.addProp('bench', x, 0, -1304, 0, 1);
        for (const z of [-1404, -1376, -1352]) world.addProp('streetlight', 376, 0, z, -PI / 2, 1);
        world.addProp('streetlight', 348, 0, -1318, PI / 2, 1);
        K.ground(world, 358, -1300, 364, -1196, 'gravel');
        for (const z of [-1290, -1250, -1210]) world.addProp('streetlight', 365, 0, z, PI / 2, 1);
        for (const z of [-1280, -1240]) world.addProp('bench', 356, 0, z, PI / 2, 1);
        for (const z of [-1266, -1226]) world.addProp('treeB', 371, 0, z, z, 0.9);
      }

      // ---- Landside: the pick-up car park west of Grand Avenue, the garden verge east of it, the path on past the east end.
      {
        asphalt(world, -116, -1170, -18, -1124, 0x8a8a8a);
        keep(-116, -1170, -18, -1124, '#62666b');
        const cars = TK.shells('airport pick-up');
        let k = 0;
        for (let x = -113.3; x < -20; x += 2.7) {
          mark(world, x - 1.29, -1170, x - 1.23, -1164, 0xf4f4ef, 0.022);
          mark(world, x - 1.29, -1130, x - 1.23, -1124, 0xf4f4ef, 0.022);
          k++;
          if (k % 4 === 1 || k % 5 === 2) cars.add(x, -1167.2, PI, { y: 0, seed: k + 500 });
          if (k % 3 === 0) cars.add(x, -1127, 0, { y: 0, seed: k + 540 });
        }
        cars.build(world);
        K.board(world, -67, 2.4, -1146, 0, 6, 1.0, ['PICK-UP CAR PARK', 'FIRST 20 MINUTES FREE'], 'info', true);
        K.ground(world, -116, -1122, -16, -1090, 'lawn');
        K.ground(world, 16, -1168, 38, -1137, 'lawn'); // (the roadside strip on Airport Road starts at x 38)
        K.ground(world, 16, -1137, 60, -1090, 'lawn');
        keep(-116, -1122, -16, -1090, '#7da35a');
        keep(16, -1168, 38, -1137, '#7da35a');
        keep(16, -1137, 60, -1090, '#7da35a');
        const bed = (x0, z0, x1, z1, hex) => {
          const ctx = world.ctxAt((x0 + x1) / 2, (z0 + z1) / 2);
          ctx.hedge.box(x0, 0, z0, x1, 0.5, z1, VH.col(0x4a7a34));
          ctx.detail.box(x0 + 0.2, 0.5, z0 + 0.2, x1 - 0.2, 0.62, z1 - 0.2, VH.col(hex)); // solidity: passable (flowers on the bed)
          world.physics.addBox(x0, 0, z0, x1, 0.5, z1, 'hedge', F().ALL);
        };
        for (const [i, x] of [-108, -88, -68, -48, -28].entries()) bed(x, -1112, x + 12, -1100, [0xd84a5a, 0xf0c040, 0xb05ac8, 0xf08a30, 0xd84a5a][i]);
        for (const [i, z] of [-1130, -1112, -1094].entries()) bed(30, z, 52, z + 8, [0xf0c040, 0xd84a5a, 0xb05ac8][i]);
        for (const z of [-1126, -1108]) world.addProp('palm', 22, 0, z, z, 1);
        for (const x of [-98, -58]) world.addProp('palmTall', x, 0, -1094, x, 1);
        // A bus stop on Grand Avenue for the airport.
        const ctx = world.ctxAt(17, -1104);
        for (const z of [-1106, -1102.5]) solid(world, ctx.prop, 16.5, 0, z - 0.06, 16.62, 2.5, z + 0.06, 0x5a5f66, null, 'pole');
        SK.air(world, ctx.prop, 15.6, 2.5, -1106.3, 17.6, 2.62, -1102.2, 0x5a5f66, 'building');
        solid(world, ctx.prop, 17.5, 0.3, -1106.2, 17.56, 2.4, -1102.3, 0x9ec0cc, null, 'glass');
        world.addProp('bench', 17, 0, -1104.2, -PI / 2, 1);
        K.board(world, 15.4, 2.2, -1101.6, -PI / 2, 0.6, 0.6, ['BUS'], 'road', true);
        // Past the east end of Airport Road to Seawall Drive, and north of the viewing area.
        K.ground(world, 341, -1196, 376, -1130, 'lawn');
        K.ground(world, 358, -1196, 364, -1132, 'gravel');
        keep(341, -1196, 376, -1130, '#7da35a');
        world.addProp('streetlight', 365, 0, -1170, PI / 2, 1);
        world.addProp('bench', 356, 0, -1160, PI / 2, 1);
        K.ground(world, 347, -1508, 376, -1482, 'lawn');
        K.ground(world, 361, -1482, 376, -1416, 'lawn');
        K.ground(world, 366, -1506, 372, -1416, 'gravel');
        keep(347, -1508, 376, -1482, '#7da35a');
        keep(361, -1482, 376, -1416, '#7da35a');
        world.addProp('bench', 364, 0, -1496, PI / 2, 1);
        world.addProp('streetlight', 373, 0, -1460, -PI / 2, 1);
      }

      K.flushBoards(world);
    }

    static registerPlaces(world, places) {
      if (!world.airfield) return;
      const T = TERMINAL;
      places.add('airport_terminal', { name: 'Vicehaven International, Departures', x: (T.x0 + T.x1) / 2, z: T.z1 + 4, yaw: Math.PI, kind: 'airport', district: 'airport' });
      places.add('airport_apron', { name: 'The apron, Vicehaven International', x: -230, z: -1320, yaw: Math.PI, kind: 'airport', district: 'airport' });
      places.add('airport_hangars', { name: 'The hangars, Vicehaven International', x: 185, z: -1285, yaw: 0, kind: 'airport', district: 'airport' });
      places.add('airport_helipad', { name: 'The helipad, Vicehaven International', x: HELIPAD.x - 14, z: HELIPAD.z, yaw: Math.PI / 2, kind: 'airport', district: 'airport' });
      places.add('airport_gate', { name: 'The airside gate, Airport Road', x: 45, z: -1186, yaw: Math.PI, kind: 'airport', district: 'airport' });
      // 4.0: the infield and the edges (Airfield._infield).
      if (!world.airfield.grounds) return;
      places.add('airport_west_fire_station', { name: 'The west fire station, Vicehaven International', x: -999, z: -1324, yaw: Math.PI, kind: 'airport', district: 'airport' });
      places.add('airport_fuel_farm', { name: 'The fuel farm, Vicehaven International', x: -913, z: -1314, yaw: Math.PI, kind: 'airport', district: 'airport' });
      places.add('airport_cargo', { name: 'Vicehaven Air Cargo', x: -650, z: -1262, yaw: 0, kind: 'airport', district: 'airport' });
      places.add('airport_handling', { name: 'The ground handling base, Vicehaven International', x: -800, z: -1290, yaw: 0, kind: 'airport', district: 'airport' });
      places.add('airport_viewing', { name: 'The runway viewing area, Seawall Drive', x: 361, z: -1320, yaw: Math.PI, kind: 'airport', district: 'airport' });
    }

    // ------------------------------------------------------------ runtime
    constructor(game) {
      this.game = game;
      this.ok = !!game.world.airfield;
      if (!this.ok) return;
      this.spots = [];
      const V = game.vehicles;
      const add = (type, x, z, yaw, color) => {
        if (!VH.Vehicle.typeSpec(type)) return;
        this.spots.push(V.addFixedSpot({ type, x, z, yaw, color, r: type === 'albatross' ? 24 : 9 }));
      };
      // Nose out toward the taxiway (it can't push back).
      add('albatross', REMOTE.x, REMOTE.z, Math.PI); // the one Jay can fly: on the remote stand, west of the gates
      add('skylark', 130, -1290, Math.PI);
      add('skylark', 240, -1290, Math.PI);
      add('sparrow', HELIPAD.x, HELIPAD.z, Math.PI);
      this._buildAnimated();
      // airside.js runs the whole airside (flights, stands, ground crew) when it's there.
      this.traffic = VH.Airside ? null : new AirTraffic(game);
    }

    _buildAnimated() {
      const g = this.game;
      const w = g.world;
      // The windsock: a striped cone that swings with the (fixed) wind.
      const ws = w.airfieldWindsock;
      if (ws) {
        const geo = new THREE.CylinderGeometry(0.42, 0.18, 3.2, 10, 1, true);
        geo.rotateZ(-Math.PI / 2);
        geo.translate(1.6, 0, 0);
        const mat = new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: 0.8, side: THREE.DoubleSide });
        this.sock = new THREE.Mesh(geo, mat);
        this.sock.position.set(ws.x, ws.y, ws.z);
        g.scene.add(this.sock);
      }
      const rd = w.airfieldRadar;
      if (rd) {
        const geo = new THREE.BoxGeometry(5, 1.1, 0.25);
        geo.translate(0, 1.6, 0);
        this.radar = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xdfe3e6, roughness: 0.5 }));
        this.radar.position.set(rd.x, rd.y, rd.z);
        g.scene.add(this.radar);
      }
      // 4.0: the approach radar's antenna, by the fence west of the cargo stands.
      const r2 = w.airfieldRadar2;
      if (r2) {
        const geo2 = new THREE.BoxGeometry(8, 1.5, 0.35);
        geo2.translate(0, 0.9, 0.35);
        this.radar2 = new THREE.Mesh(geo2, this.radar ? this.radar.material : new THREE.MeshStandardMaterial({ color: 0xdfe3e6, roughness: 0.5 }));
        this.radar2.position.set(r2.x, r2.y, r2.z);
        this.radar2.name = 'approach radar';
        g.scene.add(this.radar2);
      }
      this._t = 0;
    }

    update(dt) {
      if (!this.ok) return;
      this._t += dt;
      if (this.radar) this.radar.rotation.y += dt * 1.6;
      if (this.radar2) this.radar2.rotation.y += dt * 2.2;
      if (this.sock) {
        // Wind from the east-southeast, gusting.
        const gust = Math.sin(this._t * 0.7) * 0.15 + Math.sin(this._t * 2.3) * 0.05;
        this.sock.rotation.set(0, Math.PI * 0.9 + gust, -0.18 + gust * 0.6);
      }
      if (this.traffic) this.traffic.update(dt);
    }

    blips(out, missionRunning) {
      if (!this.ok) return; // parked aircraft show during jobs too
      for (const s of this.spots) {
        const v = s.v;
        if (!v || v.removed || v.wrecked || v.driver) continue;
        if (Math.hypot(v.pos.x - s.x, v.pos.z - s.z) > 30) continue;
        out.push({ x: v.pos.x, z: v.pos.z, type: v.kind === 'heli' ? 'heli' : 'plane', heading: v.yaw, noRim: true, label: v.name });
      }
    }

    reset() {
      if (this.traffic) this.traffic.reset();
    }

    stop() {
      if (this.traffic) this.traffic.stopSound();
    }
  }

  // ---------------------------------------------------------- air traffic
  /**
   * Airliners that use the runway on their own: one takes off every few
   * minutes and climbs out over the bay; another comes in over the water,
   * lands, rolls out and turns off. Scenery only (no physics, not in the
   * vehicle list): they hold short if Jay is on the runway, and an arrival
   * goes around. Each has a jet voice that carries a long way.
   */
  class AirTraffic {
    constructor(game) {
      this.game = game;
      this.planes = [];
      this._next = 25; // first movement soon after the game starts
      this._kind = 0;
    }

    _jayOnRunway() {
      const p = this.game.player.pos;
      return p.x > RWY.x0 - 80 && p.x < RWY.x1 + 80 && Math.abs(p.z - RWY.z) < RWY.w / 2 + 10 && p.y < 30;
    }

    update(dt) {
      const g = this.game;
      if (!VH.AircraftModels) return;
      this._next -= dt;
      if (this._next <= 0 && this.planes.length < 2) {
        this._next = 95 + Math.random() * 70;
        this._spawn(this._kind++ % 2 === 0 ? 'departure' : 'arrival');
      }
      for (const pl of this.planes) this._fly(pl, dt);
      for (const pl of this.planes.filter((q) => q.done)) {
        g.scene.remove(pl.model.root);
        pl.model.dispose();
        if (pl.voice) pl.voice.stop();
      }
      this.planes = this.planes.filter((q) => !q.done);
    }

    _spawn(kind) {
      const g = this.game;
      const colors = [0x1fa3a3, 0xff4f8b, 0x1d4fb8, 0xd29a1c];
      const model = VH.AircraftModels.build('albatross', colors[Math.floor(Math.random() * colors.length)]);
      g.scene.add(model.root);
      const pl = { kind, model, t: 0, phase: kind === 'departure' ? 'hold' : 'approach', x: 0, y: 0, z: RWY.z, speed: 0, pitch: 0, yaw: 0, voice: null, done: false };
      if (kind === 'departure') {
        // Lined up at the west end, rolling east.
        pl.x = RWY.x0 + 20;
        pl.yaw = Math.PI / 2;
      } else {
        // Over the bay, three degrees down to the east end, landing westbound.
        pl.x = 3400;
        pl.y = Math.tan(0.052) * (3400 - (RWY.x1 - 150));
        pl.speed = 72;
        pl.yaw = -Math.PI / 2;
      }
      this.planes.push(pl);
    }

    _fly(pl, dt) {
      const g = this.game;
      pl.t += dt;
      const busy = this._jayOnRunway();
      if (pl.kind === 'departure') {
        if (pl.phase === 'hold') {
          if (pl.t > 8 && !busy) pl.phase = 'roll';
        } else if (pl.phase === 'roll') {
          if (busy && pl.speed < 50) pl.speed = Math.max(0, pl.speed - 6 * dt); // reject the takeoff
          else pl.speed += 2.4 * dt;
          if (pl.speed > 66) pl.phase = 'climb';
        } else {
          pl.speed = Math.min(110, pl.speed + 1.2 * dt);
          pl.pitch = Math.min(0.17, pl.pitch + 0.08 * dt);
          pl.y += Math.sin(pl.pitch) * pl.speed * dt;
        }
        pl.x += Math.cos(pl.pitch) * pl.speed * dt;
        if (pl.x > 4200) pl.done = true;
      } else {
        const tdx = RWY.x1 - 150;
        if (pl.phase === 'approach') {
          if (busy && pl.x < tdx + 1600) pl.phase = 'goaround';
          pl.x -= pl.speed * dt;
          pl.y = Math.max(0, Math.tan(0.052) * (pl.x - tdx));
          pl.pitch = 0.04;
          if (pl.x <= tdx) {
            pl.phase = 'rollout';
            pl.y = 0;
          }
        } else if (pl.phase === 'goaround') {
          pl.pitch = Math.min(0.15, pl.pitch + 0.06 * dt);
          pl.speed = Math.min(105, pl.speed + 2 * dt);
          pl.x -= pl.speed * dt;
          pl.y += Math.sin(pl.pitch) * pl.speed * dt;
          if (pl.x < -3000) pl.done = true;
        } else {
          pl.pitch = Math.max(0, pl.pitch - 0.1 * dt);
          pl.speed = Math.max(8, pl.speed - 3.2 * dt);
          pl.x -= pl.speed * dt;
          // Turned off at the far end: gone once nobody's looking.
          if (pl.x < RWY.x0 + 80 && (!g.isVisible(pl.x, 4, pl.z, 25) || pl.x < RWY.x0 - 40)) pl.done = true;
        }
      }
      const m = pl.model;
      m.root.position.set(pl.x, pl.y, pl.z);
      m.root.rotation.set(0, pl.yaw, 0);
      m.body.rotation.set(-pl.pitch, 0, 0);
      m.setNav(true, pl.t);
      if (m.gear) m.gear.visible = pl.y < 120;
      this._sound(pl);
    }

    _sound(pl) {
      const g = this.game;
      const audio = g.audio;
      const fb = g.vehicleFeedback;
      if (!audio || !audio.ready || !audio.createJet || !fb) return;
      const gain = fb._gain(pl.x, pl.z, 70, pl.y) * 0.9;
      if (!pl.voice && gain > 0.02) pl.voice = audio.createJet();
      if (pl.voice) pl.voice.update({ gain, pan: fb._pan(pl.x, pl.z), thrust: pl.kind === 'departure' && pl.phase !== 'hold' ? 0.9 : 0.45, burner: 0 });
    }

    stopSound() {
      for (const pl of this.planes) {
        if (pl.voice) pl.voice.stop();
        pl.voice = null;
      }
    }

    reset() {
      for (const pl of this.planes) pl.done = true;
      this.update(0);
      this._next = 25;
    }
  }

  // ------------------------------------------------------------------ map
  VH.MapPainters = VH.MapPainters || [];
  VH.MapPainters.push((g, layout, o) => {
    const a = layout.airport;
    if (!a) return;
    const R = o.R;
    const r = a.runway;
    g.fillStyle = '#9b9f9c';
    R(a.apron.x0, a.apron.z0, a.apron.x1, a.apron.z1);
    const pad = VH.Airside && VH.Airside.CARGO_PAD;
    if (pad) R(pad.x0, pad.z0, pad.x1, pad.z1);
    R(a.ga.x0, a.ga.z0, a.ga.x1, a.ga.z1);
    R(a.service.x0, a.service.z0, a.service.x1, a.service.z1);
    R(a.carpark.x0, a.carpark.z0, a.carpark.x1, a.carpark.z1);
    g.fillStyle = '#4d5157';
    R(r.x0 - 60, r.z - r.w / 2, r.x1 + 60, r.z + r.w / 2);
    R(a.taxiway.x0, a.taxiway.z - a.taxiway.w / 2, a.taxiway.x1, a.taxiway.z + a.taxiway.w / 2);
    for (const x of a.links) R(x - 12, r.z + r.w / 2, x + 12, a.taxiway.z - a.taxiway.w / 2);
    g.fillStyle = 'rgba(240, 240, 235, 0.85)';
    for (let x = r.x0 + 110; x < r.x1 - 110; x += 50) R(x, r.z - 0.6, x + 30, r.z + 0.6);
    for (const [x, d] of [[r.x0, 1], [r.x1, -1]]) for (let i = 0; i < 12; i++) R(Math.min(x + d * 4, x + d * 34), r.z - r.w / 2 + 4 + i * 4.6 + (i >= 6 ? 3.4 : 0), Math.max(x + d * 4, x + d * 34), r.z - r.w / 2 + 6.4 + i * 4.6 + (i >= 6 ? 3.4 : 0));
    g.fillStyle = 'rgba(224, 177, 46, 0.8)';
    R(a.taxiway.x0, a.taxiway.z - 0.5, a.taxiway.x1, a.taxiway.z + 0.5);
    // 4.0: the infield and the edges (Airfield._infield), background first.
    for (const [x0, z0, x1, z1, col] of a.grounds || []) {
      g.fillStyle = col;
      R(x0, z0, x1, z1);
    }
    // Buildings with a shadow.
    const bld = (x0, z0, x1, z1, col) => {
      g.fillStyle = 'rgba(0, 0, 0, 0.3)';
      R(x0 + 2, z0 + 2, x1 + 2, z1 + 2);
      g.fillStyle = col;
      R(x0, z0, x1, z1);
    };
    const T = a.terminal;
    bld(T.x0, T.z0, T.x1, T.z1, '#d9dfe4');
    // The jet bridges (terminal.js lays them out; the old ones otherwise).
    for (const r of a.bridgeRects || a.stands.map((s) => [s.x - 8.3, T.z0 - 19, s.x - 4.7, T.z0])) bld(r[0], r[1], r[2], r[3], '#c9ccd0');
    for (const h of a.hangars) bld(h.x0, -1262, h.x1, -1205, '#9aa1a8');
    bld(a.tower.x - 6.5, a.tower.z - 6.5, a.tower.x + 6.5, a.tower.z + 6.5, '#e6e3dc');
    g.fillStyle = 'rgba(141, 255, 156, 0.6)';
    o.circle(a.helipad.x, a.helipad.z, 10.5);
    g.fillStyle = '#9b9f9c';
    o.circle(a.helipad.x, a.helipad.z, 9);
    g.fillStyle = 'rgba(244, 244, 239, 0.9)';
    R(a.helipad.x - 3.4, a.helipad.z - 4.5, a.helipad.x - 2.2, a.helipad.z + 4.5);
    R(a.helipad.x + 2.2, a.helipad.z - 4.5, a.helipad.x + 3.4, a.helipad.z + 4.5);
    R(a.helipad.x - 2.2, a.helipad.z - 0.6, a.helipad.x + 2.2, a.helipad.z + 0.6);
    // The fence line.
    g.fillStyle = 'rgba(30, 34, 40, 0.55)';
    const fz = a.fenceZ;
    R(-1030, fz - 0.6, 345, fz + 0.6);
    R(-1030, -1510.6, 345, -1509.4);
    R(-1030.6, -1510, -1029.4, fz);
    R(344.4, -1510, 345.6, fz);
  });

  VH.Airfield = Airfield;
})();
