/*
 * districts/stuntpark.js — the Gravity Yard stunt park (WILD: STUNTS) on
 * Freight Road, Gateway Park: the old trade-estate block east of Redline MX
 * (-1294..-1057, -863..-667; it was seven trade units, arch 'trade').
 *
 *   the kicker row     four kickers along the north lane: a starter, the
 *                      side ramp (two wheels), the Twister (a tilted lip that
 *                      starts a roll) and the Table
 *   the loop           a 13 m loop the loop (a corkscrew's sidestep so it
 *                      comes out beside where it went in), hung from a gantry
 *   the half-pipe      58 m long, 6.5 m to the lip: drive in at either end
 *                      and up the walls, fly out of the top and drop back in
 *   the Wall of Death  a horseshoe bank that turns vertical: ride round it
 *   the Colossus       the giant ramp: a 10 m kicker, an 18 m gap and a
 *                      100 m landing
 *   the funbox         a flat-topped box with a ramp up each side
 *   the scrap jump     a kicker over three crushed cars onto a landing
 *   the yard           the start arch, the office and its board (bests),
 *                      floodlight masts, tyre stacks, a stand on containers,
 *                      a stunt car and a dirt bike waiting by the office
 *
 * Everything above the knee is solid. The curved surfaces (loop, pipe,
 * wall) hand Jay's car to stuntphys.js (VH.StuntPhys.capture), which drives
 * it on the surface's own coordinates; their colliders (ramp bands and
 * walls) are for people on foot and anything else.
 *
 * The session: drive through the start arch for a two-minute run. The street
 * score (streetscore.js) counts even if its setting is off, every banked
 * combo adds to the run, and the total wins a medal (bronze 15,000, silver
 * 40,000, gold 80,000). Offline only (online the park is open, the run is not).
 * System: VH.GravityYard (saveKey 'gravityYard'): the best run and medals.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const KERB = 0.15;
  const PI = Math.PI;
  const F = () => VH.COLLIDE;
  const W = () => VH.WNKit;
  const S = () => VH.SouthKit;

  // ------------------------------------------------------------------ the plan
  const P = {
    x0: -1294, x1: -1057, z0: -863, z1: -667, edge: 1.6,
    gate: [-1082, -1066], //       the drive in from Freight Road
    lineZ: -849, //                 the start arch
    office: { x0: -1106, x1: -1092, z0: -859.6, z1: -854.6 },
    lane: -846, //                  the kicker row's lane (heading east)
    stand: { x0: -1104, x1: -1062, z0: -735, z1: -723 },
  };
  const LOOP = { ox: -1268, oz: -812, R: 6.5, W: 6, SH: 7.5 };
  const PIPE = { ox: -1212, oz: -832, L: 58, FL: 4, r: 5.5, VT: 1.0, deck: 3, CAP: 1.5, END: 2.3 }; // (end rails from CAP up the curve; a car's middle stays END in from them)
  const WALL = { ox: -1150, oz: -806, Rp: 15, rb: 4.5, VT: 2.5 };
  // (No riding slope over about 0.27: a car's wheels find the ground only so far above its middle, vehicle.js _ground4.)
  const MEGA = { x: -1284, z: -690, w: 12, up: [[0, 0], [10, 0.4], [20, 1.4], [30, 3.2], [40, 5.7], [50, 8.3], [58, 10.4]], down: [[76, 9.4], [84, 8.9], [99, 7.6], [124, 5.2], [154, 2.2], [177, 0]] };
  const KICKERS = [
    { name: 'Starter', x: -1272, pts: [[0, 0], [4, 0.4], [7, 1.2]] },
    { name: 'Side ramp', x: -1238, side: true, pts: [[0, 0], [5, 0.6], [9.5, 0.6]] },
    { name: 'The Twister', x: -1202, twist: [0.3, 2.6], pts: [[0, 0], [10, 1]] },
    { name: 'The Table', x: -1140, pts: [[0, 0], [4, 0.6], [9, 2.0]], pts2: [[9, 1.5], [19, 1.5], [34, 0]] },
  ];
  const FUNBOX = { x: -1200, z: -745, half: 4, h: 1.6, run: 6 };
  const BUSJUMP = { z: -760, kick: -1150, kpts: [[0, 0], [4, 0.5], [9, 1.8]], cars: [-1136, -1122], land: -1118, lpts: [[0, 1.3], [3, 1.2], [12, 0]] };
  const SESSION = 120; // seconds
  const MEDALS = [['gold', 80000, 4000], ['silver', 40000, 1500], ['bronze', 15000, 500]];
  const BRAND = { ink: 0x16181d, acid: 0xd4ff1e, orange: 0xff6a1a, steel: 0x8e959c, red: 0xc8202a, concrete: 0xb9b5ad, pipe: 0xc9c5bc };

  // ------------------------------------------------------------------ the curved surfaces
  // Each is a local frame (origin, yaw) and P(s, a, out): the point s along and a across, in local
  // metres (x across, y up, z along). stuntphys.js rides them; edge(R) says when the car leaves.
  function element(kind, ox, oz, yaw, def) {
    return Object.assign({ kind, ox, oy: KERB, oz, yaw, cos: Math.cos(yaw), sin: Math.sin(yaw), aAir: null, lipY: 0 }, def);
  }

  const loopEl = element('loop', LOOP.ox, LOOP.oz, 0, {
    R: LOOP.R,
    Lc: 2 * PI * LOOP.R,
    P(s, a, o) {
      const R = this.R;
      if (s < 0) {
        o.x = a;
        o.y = 0;
        o.z = s;
      } else if (s > this.Lc) {
        o.x = a + LOOP.SH;
        o.y = 0;
        o.z = s - this.Lc;
      } else {
        const t = s / R;
        o.x = a + (LOOP.SH * (t - Math.sin(t))) / (2 * PI);
        o.y = R * (1 - Math.cos(t));
        o.z = R * Math.sin(t);
      }
      return o;
    },
    edge(Rd) {
      if (Rd.s < -3.5 || Rd.s > this.Lc + 1.5) return 'ground';
      if (Math.abs(Rd.a) > LOOP.W / 2 + 0.4) return Rd.s < 1 || Rd.s > this.Lc - 1 ? 'ground' : 'air';
      return null;
    },
    /** Local coordinates of a world point: a car on the entry lane is caught. */
    catch(lx, lz, hl, v) {
      return lz > -3 && lz < 0.4 && Math.abs(lx) < LOOP.W / 2 - 0.4 && Math.abs(hl) < 0.6 && v.vF > 2 ? { s: lz, a: lx, psi: hl } : null;
    },
  });

  const pipeEl = element('pipe', PIPE.ox, PIPE.oz, 0, {
    aAir: PIPE.FL + (PI * PIPE.r) / 2 + PIPE.VT,
    lipY: PIPE.r + PIPE.VT,
    P(s, a, o) {
      const b = Math.abs(a);
      const sg = a < 0 ? -1 : 1;
      const FL = PIPE.FL, r = PIPE.r;
      if (b <= FL) {
        o.x = a;
        o.y = 0;
      } else if (b <= FL + (PI * r) / 2) {
        const f = (b - FL) / r;
        o.x = sg * (FL + r * Math.sin(f));
        o.y = r * (1 - Math.cos(f));
      } else {
        o.x = sg * (FL + r);
        o.y = r + (b - FL - (PI * r) / 2);
      }
      o.z = s;
      return o;
    },
    edge(Rd) {
      const b = Math.abs(Rd.a);
      // Above the lip (the virtual wall) the car stays over the pipe: it comes back down inside it, not past its end.
      if (b > this.aAir) {
        if (Rd.s < PIPE.END || Rd.s > PIPE.L - PIPE.END) Rd.s = Rd.s < PIPE.END ? PIPE.END : PIPE.L - PIPE.END;
        return null;
      }
      // Up a wall at either end: the end rail (buildPipe) stops it running off the end of the curve; what it
      // carried along the pipe goes into the rail, and it carries on up or down the wall.
      if (b > PIPE.FL + PIPE.CAP && (Rd.s < PIPE.END || Rd.s > PIPE.L - PIPE.END)) {
        const end = Rd.s < PIPE.END ? -1 : 1;
        Rd.s = end < 0 ? PIPE.END : PIPE.L - PIPE.END;
        if (Math.cos(Rd.psi) * end > 0) {
          // (Turned back off the rail a little, so it drifts back into the pipe rather than riding the end.)
          const sg = Math.sin(Rd.psi) >= 0 ? 1 : -1;
          Rd.sp *= Math.abs(Math.sin(Rd.psi)) * 0.85 + 0.1;
          Rd.psi = sg * (PI / 2 + end * 0.3);
        }
        return null;
      }
      if (Rd.s < 0 || Rd.s > PIPE.L) return b <= PIPE.FL + PIPE.CAP ? 'ground' : 'air';
      return null;
    },
    catch(lx, lz, hl, v) {
      return lz > 0.4 && lz < PIPE.L - 0.4 && Math.abs(lx) < PIPE.FL - 0.2 && Math.abs(v.vF) > 1.5 ? { s: lz, a: lx, psi: hl } : null;
    },
  });

  const wallEl = element('wall', WALL.ox, WALL.oz, 0, {
    capA: (PI * WALL.rb) / 2 + WALL.VT - 0.4, // (a rim over the top: no flying out of it)
    aTop: (PI * WALL.rb) / 2 + WALL.VT,
    lipY: WALL.rb + WALL.VT,
    P(s, a, o) {
      const f = s / WALL.Rp, rb = WALL.rb;
      let rr, y;
      if (a <= 0) {
        rr = WALL.Rp + a;
        y = 0;
      } else if (a <= (PI * rb) / 2) {
        const q = a / rb;
        rr = WALL.Rp + rb * Math.sin(q);
        y = rb * (1 - Math.cos(q));
      } else {
        rr = WALL.Rp + rb;
        y = rb + (a - (PI * rb) / 2);
      }
      o.x = rr * Math.cos(f);
      o.y = y;
      o.z = rr * Math.sin(f);
      return o;
    },
    edge(Rd) {
      if (Rd.s < 0 || Rd.s > PI * WALL.Rp) return Rd.a <= 0.4 ? 'ground' : 'air';
      if (Rd.a < -1.2) return 'ground';
      return null;
    },
    catch(lx, lz, hl, v) {
      const r = Math.hypot(lx, lz);
      if (lz < 0.5 || r < WALL.Rp - 0.6 || r > WALL.Rp + 0.8 || Math.abs(v.vF) < 3) return null;
      const f = Math.atan2(lz, lx);
      // Heading against the surface's tangents (along: (-sin f, cos f); across, outwards: (cos f, sin f)).
      const fx = Math.sin(hl), fz = Math.cos(hl);
      const along = -fx * Math.sin(f) + fz * Math.cos(f);
      const out = fx * Math.cos(f) + fz * Math.sin(f);
      return { s: f * WALL.Rp, a: r - WALL.Rp, psi: Math.atan2(out, along) };
    },
  });

  const ELEMENTS = [loopEl, pipeEl, wallEl];

  // ------------------------------------------------------------------ drawing helpers
  const _o = { x: 0, y: 0, z: 0 };
  const _o2 = { x: 0, y: 0, z: 0 };
  const _o3 = { x: 0, y: 0, z: 0 };
  /** World point of an element's surface at (s, a), lifted `up` along its normal. */
  function wp(el, s, a, up) {
    el.P(s, a, _o);
    let nx = 0, ny = 1, nz = 0;
    if (up) {
      const h = 0.05;
      el.P(s + h, a, _o2);
      el.P(s - h, a, _o3);
      const tx = _o2.x - _o3.x, ty = _o2.y - _o3.y, tz = _o2.z - _o3.z;
      el.P(s, a + h, _o2);
      el.P(s, a - h, _o3);
      const ux = _o2.x - _o3.x, uy = _o2.y - _o3.y, uz = _o2.z - _o3.z;
      nx = ty * uz - tz * uy;
      ny = tz * ux - tx * uz;
      nz = tx * uy - ty * ux;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l;
      ny /= l;
      nz /= l;
      el.P(s, a, _o);
    }
    const x = _o.x + nx * (up || 0), y = _o.y + ny * (up || 0), z = _o.z + nz * (up || 0);
    return [el.ox + x * el.cos + z * el.sin, el.oy + y, el.oz - x * el.sin + z * el.cos];
  }

  /** A grid of quads over an element's surface, lifted `up` and facing out of the surface (or into it: flip). */
  function strip(surf, el, s0, s1, ns, as, up, color, flip) {
    const col = VH.col(color);
    for (let i = 0; i < ns; i++) {
      const sa = s0 + ((s1 - s0) * i) / ns, sb = s0 + ((s1 - s0) * (i + 1)) / ns;
      for (let j = 0; j < as.length - 1; j++) {
        const q = [wp(el, sa, as[j], up), wp(el, sb, as[j], up), wp(el, sb, as[j + 1], up), wp(el, sa, as[j + 1], up)];
        const mid = wp(el, (sa + sb) / 2, (as[j] + as[j + 1]) / 2, up + (flip ? 1 : -1));
        S().face(surf, q, col, mid);
      }
    }
  }

  /** A thin wall standing out of the surface along a = const, from `lo` to `hi` off it (seen from both sides). */
  function rail(surf, el, s0, s1, ns, a, lo, hi, color) {
    const col = VH.col(color);
    for (let i = 0; i < ns; i++) {
      const sa = s0 + ((s1 - s0) * i) / ns, sb = s0 + ((s1 - s0) * (i + 1)) / ns;
      const q = [wp(el, sa, a, lo), wp(el, sb, a, lo), wp(el, sb, a, hi), wp(el, sa, a, hi)];
      const m = wp(el, (sa + sb) / 2, a, (lo + hi) / 2);
      const e1 = wp(el, (sa + sb) / 2, a + 1, (lo + hi) / 2);
      S().face(surf, q, col, e1);
      S().face(surf, q.slice().reverse(), col, [2 * m[0] - e1[0], 2 * m[1] - e1[1], 2 * m[2] - e1[2]]);
    }
  }

  /** A rail standing out of the surface across it (s = const, through the points as[]), `hi` off it, seen from both sides. */
  function endRail(surf, el, s, as, hi, color) {
    const col = VH.col(color);
    for (let j = 0; j < as.length - 1; j++) {
      const q = [wp(el, s, as[j], 0), wp(el, s, as[j + 1], 0), wp(el, s, as[j + 1], hi), wp(el, s, as[j], hi)];
      const m = wp(el, s, (as[j] + as[j + 1]) / 2, hi / 2);
      const e1 = wp(el, s + 1, (as[j] + as[j + 1]) / 2, hi / 2);
      S().face(surf, q, col, e1);
      S().face(surf, q.slice().reverse(), col, [2 * m[0] - e1[0], 2 * m[1] - e1[1], 2 * m[2] - e1[2]]);
    }
  }

  // ------------------------------------------------------------------ the ground, the fence, the gate
  function buildYard(world) {
    const WN = W();
    const e = P.edge;
    WN.pave(world, P.x0 + e, P.z0 + e, P.x1 - e, P.z1 - e, 0xa8a59e, 'plazaTop', KERB + 0.004);
    // Lane paint: the kicker row, the run-ins.
    WN.mark(world, -1286, P.lane - 3.1, -1104, P.lane - 2.95, 0xd4ff1e, KERB + 0.012);
    WN.mark(world, -1286, P.lane + 2.95, -1104, P.lane + 3.1, 0xd4ff1e, KERB + 0.012);
    for (let x = -1280; x < -1110; x += 12) WN.mark(world, x, P.lane - 0.12, x + 5, P.lane + 0.12, 0xf4f4ef, KERB + 0.012);
    WN.mark(world, LOOP.ox - 3, LOOP.oz - 34, LOOP.ox - 2.85, LOOP.oz - 3, 0xd4ff1e, KERB + 0.012);
    WN.mark(world, LOOP.ox + 2.85, LOOP.oz - 34, LOOP.ox + 3, LOOP.oz - 3, 0xd4ff1e, KERB + 0.012);
    WN.mark(world, WALL.ox + WALL.Rp - 3, WALL.oz - 26, WALL.ox + WALL.Rp - 2.85, WALL.oz - 2, 0xd4ff1e, KERB + 0.012);
    WN.mark(world, WALL.ox + WALL.Rp + 2.85, WALL.oz - 26, WALL.ox + WALL.Rp + 3, WALL.oz - 2, 0xd4ff1e, KERB + 0.012);
    WN.mark(world, MEGA.x - 6, MEGA.z - MEGA.w / 2 - 0.15, MEGA.x, MEGA.z - MEGA.w / 2, 0xff6a1a, KERB + 0.012);
    WN.mark(world, MEGA.x - 6, MEGA.z + MEGA.w / 2, MEGA.x, MEGA.z + MEGA.w / 2 + 0.15, 0xff6a1a, KERB + 0.012);
    // The fence round the plot, the gate onto Freight Road, a walkers' gate onto Mill Lane.
    const fx0 = P.x0 + e + 0.6, fx1 = P.x1 - e - 0.6, fz0 = P.z0 + e + 0.6, fz1 = P.z1 - e - 0.6;
    WN.fence(world, fx0, fz0, fx1, fz0, [P.gate], 'chain', 2.4);
    WN.fence(world, fx0, fz1, fx1, fz1, [], 'chain', 2.4);
    WN.fence(world, fx0, fz0, fx0, fz1, [[-770, -764]], 'chain', 2.4);
    WN.fence(world, fx1, fz0, fx1, fz1, [], 'chain', 2.4);
    // The start arch over the drive: two black pillars, a beam with the name both ways.
    const ax0 = P.gate[0] - 0.6, ax1 = P.gate[1] + 0.6, az = P.lineZ;
    const ctx = world.ctxAt((ax0 + ax1) / 2, az);
    for (const x of [ax0, ax1]) WN.solid(world, ctx.prop, x - 0.45, KERB, az - 0.45, x + 0.45, KERB + 6.4, az + 0.45, BRAND.ink, null, 'pole', F().ALL);
    ctx.prop.box(ax0 - 0.5, KERB + 5.2, az - 0.5, ax1 + 0.5, KERB + 6.6, az + 0.5, VH.col(BRAND.ink));
    for (let i = 0; i < 18; i++) {
      const x0 = ax0 + i * ((ax1 - ax0) / 18);
      ctx.marks.topRect(x0, az - 0.3, x0 + (ax1 - ax0) / 18, az + 0.3, KERB + 0.02, VH.col(i % 2 ? BRAND.ink : 0xf4f4ef));
    }
    VH.Landmarks.sign(world, { x: (ax0 + ax1) / 2, y: KERB + 5.9, z: az - 0.52, yaw: PI, w: 15, h: 1.2, lines: ['GRAVITY YARD'], style: 'brand', colors: { bg: ['#16181d', '#2a2d33'], fg: '#d4ff1e' } });
    VH.Landmarks.sign(world, { x: (ax0 + ax1) / 2, y: KERB + 5.9, z: az + 0.52, yaw: 0, w: 15, h: 1.2, lines: ['START · TWO MINUTES · SCORE BIG'], style: 'brand', colors: { bg: ['#d4ff1e', '#b8e000'], fg: '#16181d' } });
    WN.sign(world, { x: P.gate[0] - 14, y: KERB + 3.4, z: P.z0 + 3.2, yaw: PI, w: 10, h: 2.4, lines: ['GRAVITY YARD', 'Stunt park · Loop · Half-pipe · Wall of Death · The Colossus'], style: 'brand', colors: { bg: ['#16181d', '#2a2d33'], fg: '#d4ff1e' }, posts: true, frame: 0x16181d });
  }

  // ------------------------------------------------------------------ the office, the stand, the props
  function buildOffice(world) {
    const WN = W();
    const O = P.office;
    const ctx = world.ctxAt((O.x0 + O.x1) / 2, (O.z0 + O.z1) / 2);
    // A site cabin on blocks: walls, a door and a window on the yard side, a flat roof.
    WN.solid(world, ctx.prop, O.x0, KERB, O.z0, O.x1, KERB + 3.0, O.z1, 0x2a2d33, null, 'building', F().ALL);
    ctx.prop.box(O.x0 - 0.15, KERB + 3.0, O.z0 - 0.15, O.x1 + 0.15, KERB + 3.25, O.z1 + 0.15, VH.col(BRAND.ink));
    ctx.prop.box(O.x0 + 2, KERB + 0.1, O.z1 + 0.01, O.x0 + 3.1, KERB + 2.2, O.z1 + 0.05, VH.col(BRAND.acid)); // the door
    ctx.prop.box(O.x0 + 4.5, KERB + 1.2, O.z1 + 0.01, O.x1 - 1, KERB + 2.3, O.z1 + 0.05, VH.col(0x9fc3d8)); // the window
    ctx.prop.box(O.x0, KERB + 2.45, O.z1 + 0.01, O.x1, KERB + 2.85, O.z1 + 0.06, VH.col(BRAND.acid)); // a stripe
    VH.Landmarks.sign(world, { x: (O.x0 + O.x1) / 2, y: KERB + 3.75, z: O.z1 + 0.1, yaw: 0, w: 8, h: 0.9, lines: ['GRAVITY YARD · OFFICE'], style: 'brand', colors: { bg: ['#16181d', '#2a2d33'], fg: '#d4ff1e' } });
    // The board by the door (the interactable reads it out).
    const bx = O.x0 - 1.2, bz = O.z0 + 2.5; // (on the office's west end, out of the kicker lane's way)
    WN.solid(world, ctx.prop, bx - 0.08, KERB, bz - 1.3, bx + 0.08, KERB + 2.2, bz - 1.2, BRAND.ink, null, 'pole', F().SOLID | F().SHOTS);
    WN.solid(world, ctx.prop, bx - 0.08, KERB, bz + 1.2, bx + 0.08, KERB + 2.2, bz + 1.3, BRAND.ink, null, 'pole', F().SOLID | F().SHOTS);
    VH.Landmarks.sign(world, { x: bx - 0.02, y: KERB + 1.55, z: bz, yaw: -PI / 2, w: 2.5, h: 1.2, lines: ['TODAY\'S BEST', 'Gold 80,000 · Silver 40,000 · Bronze 15,000'], style: 'brand', colors: { bg: ['#16181d', '#2a2d33'], fg: '#ffffff' } });
    world.interactables.push({ id: 'gravity_board', kind: 'gravityBoard', x: bx - 1, y: KERB + 1, z: bz, radius: 1.8, label: 'Read the Gravity Yard board' });
    // The stand: a row of containers with benches on top, steps at the end.
    const St = P.stand;
    const sc = world.ctxAt((St.x0 + St.x1) / 2, (St.z0 + St.z1) / 2);
    const cols = [0xb8442c, 0x2a5a8a, 0x1f6e5a];
    for (let i = 0; i < 3; i++) {
      const x0 = St.x0 + i * 14, x1 = x0 + 13.6;
      WN.solid(world, sc.prop, x0, KERB, St.z0, x1, KERB + 2.6, St.z1 - 9.5, cols[i], null, 'container', F().ALL);
      for (let k = 0; k < 6; k++) sc.prop.box(x0 + 0.2 + k * 2.25, KERB + 0.3, St.z0 - 0.02, x0 + 0.4 + k * 2.25, KERB + 2.3, St.z0, VH.col(0x222222));
    }
    WN.deck(world, sc.prop, St.x0, St.z0, St.x0 + 41.6, St.z1 - 9.5, KERB + 2.8, 0x8a6a48, 'wood', 0.2);
    for (let i = 0; i < 4; i++) sc.wood.box(St.x0 + 1 + i * 10.4, KERB + 2.8, St.z0 + 0.8, St.x0 + 9.4 + i * 10.4, KERB + 3.25, St.z0 + 1.3, VH.col(0x6b4e33)); // benches (solidity: passable, seat height)
    const szm = (St.z0 + St.z1 - 9.5) / 2;
    WN.deckRails(world, St.x0, St.z0, St.x0 + 41.6, St.z1 - 9.5, KERB + 2.8, [{ side: 'e', a0: szm - 1.1, a1: szm + 1.1 }], 0x3a3f45);
    WN.stairs(world, sc.prop, St.x0 + 41.6 + 4.6, szm, 'w', 4.6, 2.0, KERB, KERB + 2.8, 0x8e959c);
    // Floodlight masts (dark at night: no new lights) and tyre stacks on the corners and by the run-offs.
    for (const [x, z] of [[-1286, -856], [-1064, -760], [-1286, -720], [-1180, -856], [-1120, -720]]) {
      const c = world.ctxAt(x, z);
      WN.solid(world, c.prop, x - 0.25, KERB, z - 0.25, x + 0.25, KERB + 14, z + 0.25, 0x5b6168, null, 'pole', F().ALL);
      c.prop.box(x - 1.6, KERB + 13.4, z - 0.35, x + 1.6, KERB + 14.6, z + 0.35, VH.col(0x2a2d33));
      for (let k = 0; k < 4; k++) c.prop.box(x - 1.45 + k * 0.78, KERB + 13.55, z + 0.36, x - 0.85 + k * 0.78, KERB + 14.45, z + 0.4, VH.col(0xf6f2d8));
    }
    const tyres = (x, z, n) => {
      const c = world.ctxAt(x, z);
      for (let k = 0; k < n; k++) {
        const y = KERB + k * 0.3;
        c.prop.box(x - 0.42, y, z - 0.42, x + 0.42, y + 0.28, z + 0.42, VH.col(k % 2 ? 0x1c1d20 : 0x2a2b2f));
      }
      c.prop.box(x - 0.43, KERB + n * 0.3 - 0.06, z - 0.43, x + 0.43, KERB + n * 0.3 - 0.02, z + 0.43, VH.col(n % 2 ? BRAND.acid : BRAND.orange));
      const col = world.physics.addBox(x - 0.42, 0, z - 0.42, x + 0.42, KERB + n * 0.3, z + 0.42, 'tyres', F().ALL);
      if (col) col.onHit = tyreHit;
    };
    for (let i = 0; i < 15; i++) tyres(-1063, -697 + i * 1.0, 4); //    the end of the Colossus's run-off
    for (let i = 0; i < 9; i++) tyres(-1100 + i * 1.0, -672, 4);
    for (let i = 0; i < 6; i++) tyres(-1290, -836 + i * 1.0, 3);
    for (let i = 0; i < 5; i++) tyres(-1062, -840 + i * 1.0, 3);
    // Tyre walls where the run-outs end at full throttle: the loop's exit lane and the half-pipe's south end (into
    // the Colossus's side) and the Wall of Death's way out (the north fence).
    for (let i = 0; i < 43; i++) tyres(-1268 + i * 1.0, -697.1, 4); //  (and the half-pipe's south exit: the kicker's side...)
    for (let i = 0; i < 22; i++) tyres(-1207 + i * 1.0, -697.1, 4); //  (...and the landing's, either side of the gap)
    for (let i = 0; i < 22; i++) tyres(-1176 + i * 1.0, -860.4, 4);
  }

  /**
   * The tyre stacks give: a car hitting them is caught (most of its speed into them soaked up, a scrape along
   * them slowed), so a run-out taken flat out ends in a thump, not a wreck (vehicles.js collideStatic calls
   * this before it resolves the hit; what's left is a knock at under 22 km/h).
   */
  function tyreHit(v, r) {
    const vn = v.vel.x * r.nx + v.vel.z * r.nz;
    if (vn >= -6) return;
    const keep = Math.max(vn * 0.1, -5.5);
    v.vel.x += r.nx * (keep - vn);
    v.vel.z += r.nz * (keep - vn);
    const vt = v.vel.x * -r.nz + v.vel.z * r.nx;
    v.vel.x -= -r.nz * vt * 0.45;
    v.vel.z -= r.nx * vt * 0.45;
    v.omega *= 0.5;
    if (v.driver === 'player' && v.sys && v.sys.game && v.sys.game.cameraRig) v.sys.game.cameraRig.addShake(Math.min(0.6, -vn * 0.015));
  }

  /**
   * A profile ramp for cars at speed: no cores straight under each segment (a car's nose would meet the
   * next one's top on a steep run-up), but cores kept 0.6 m under the riding surface and starting 3 m
   * into a rising segment, so a car or a bike hitting the side stops and one riding up never touches.
   */
  function kicker(world, surf, x, z, heading, w, pts, hex, o) {
    const prof = pts.map((q) => [q[0], KERB + q[1]]);
    S().profileRamp(world, surf, x, z, heading, w, prof, hex, Object.assign({ core: false }, o));
    const fx = Math.sin(heading), fz = Math.cos(heading);
    for (let i = 0; i < pts.length - 1; i++) {
      const [u0, y0] = pts[i], [u1, y1] = pts[i + 1];
      const lo = Math.min(y0, y1);
      if (lo < 0.75) continue;
      const a = u0 + (i > 0 && pts[i - 1][1] < y0 ? 3 : 0), b = u1 - 0.1;
      if (b - a < 0.5) continue;
      const um = (a + b) / 2;
      world.physics.addOrientedBox(x + fx * um, z + fz * um, w / 2, (b - a) / 2, heading, 0, KERB + lo - Math.min(0.6, lo - 0.45), (o && o.tag) || 'metal', F().SOLID | F().SHOTS);
    }
  }

  // ------------------------------------------------------------------ the kicker row
  function buildKickers(world) {
    const z = P.lane;
    for (const K of KICKERS) {
      const ctx = world.ctxAt(K.x + 10, z);
      const o = { side: 0x5b6168, tag: 'metal' };
      if (K.side) {
        // One side of the car up a narrow ramp; at its end the high side drops: two wheels.
        kicker(world, ctx.propMatte, K.x, z - 1.25, PI / 2, 1.7, K.pts, BRAND.orange, o);
      } else if (K.twist) {
        // Six strips, each lip higher than the last: the car leaves it rolling.
        const n = 6, w = 6;
        for (let i = 0; i < n; i++) {
          const h = K.twist[0] + ((K.twist[1] - K.twist[0]) * i) / (n - 1);
          const zz = z - w / 2 + (i + 0.5) * (w / n);
          kicker(world, ctx.propMatte, K.x, zz, PI / 2, w / n + 0.01, [[0, 0], [10, h]], i % 2 ? BRAND.acid : 0xe9ff6a, o);
        }
      } else {
        kicker(world, ctx.propMatte, K.x, z, PI / 2, 6, K.pts, BRAND.acid, o);
        if (K.pts2) kicker(world, ctx.propMatte, K.x, z, PI / 2, 6, K.pts2, 0x7d838a, o);
      }
      W().sign(world, { x: K.x - 3, y: KERB + 1.6, z: z - 4.6, yaw: PI, w: 2.8, h: 0.7, lines: [K.name.toUpperCase()], style: 'brand', colors: { bg: ['#16181d', '#2a2d33'], fg: '#d4ff1e' }, posts: true });
    }
  }

  // ------------------------------------------------------------------ the funbox and the scrap jump
  function buildFunbox(world) {
    const B = FUNBOX, ctx = world.ctxAt(B.x, B.z);
    const o = { side: 0x5b6168, tag: 'metal' };
    // Four ramps up to a flat top, one from each side.
    for (const [hx, hz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const heading = Math.atan2(-hx, -hz); // (towards the middle)
      const d = B.half + B.run;
      kicker(world, ctx.propMatte, B.x + hx * d, B.z + hz * d, heading, B.half * 2, [[0, 0], [B.run, B.h]], hx ? BRAND.acid : BRAND.orange, o);
    }
    W().solid(world, ctx.propMatte, B.x - B.half, KERB, B.z - B.half, B.x + B.half, KERB + B.h, B.z + B.half, 0x7d838a, null, 'metal', F().ALL);
    ctx.marks.topRect(B.x - 1.2, B.z - 1.2, B.x + 1.2, B.z + 1.2, KERB + B.h + 0.01, VH.col(BRAND.ink));
    // The scrap jump: a kicker, three crushed cars, a landing.
    const J = BUSJUMP, cj = world.ctxAt((J.kick + J.land) / 2, J.z);
    kicker(world, cj.propMatte, J.kick, J.z, PI / 2, 6, J.kpts, BRAND.acid, o);
    kicker(world, cj.propMatte, J.land, J.z, PI / 2, 6, J.lpts, 0x7d838a, o);
    const paint = [0x8a3a2a, 0x2a4a6a, 0x6a6a3a];
    for (let i = 0; i < 3; i++) {
      const x0 = J.cars[0] + i * 4.7, x1 = x0 + 4.2;
      W().solid(world, cj.prop, x0, KERB, J.z - 1.0, x1, KERB + 0.75, J.z + 1.0, paint[i], null, 'car', F().ALL);
      cj.prop.box(x0 + 0.7, KERB + 0.75, J.z - 0.85, x1 - 0.9, KERB + 1.15, J.z + 0.85, VH.col(paint[i], 0.8)); // the squashed roof
      world.physics.addBox(x0 + 0.7, KERB + 0.75, J.z - 0.85, x1 - 0.9, KERB + 1.15, J.z + 0.85, 'car', F().ALL);
      cj.prop.box(x0 + 0.75, KERB + 0.8, J.z - 0.87, x1 - 0.95, KERB + 1.08, J.z + 0.87, VH.col(0x2a3038));
      for (const dx of [0.7, 3.4]) for (const sg of [-1, 1]) cj.prop.box(x0 + dx - 0.32, KERB, J.z + sg * 1.0 - 0.1, x0 + dx + 0.32, KERB + 0.62, J.z + sg * 1.0 + 0.1, VH.col(0x16181d));
    }
    W().sign(world, { x: J.kick - 2, y: KERB + 1.6, z: J.z - 4.4, yaw: PI, w: 3.2, h: 0.7, lines: ['SCRAP JUMP'], style: 'brand', colors: { bg: ['#16181d', '#2a2d33'], fg: '#d4ff1e' }, posts: true });
  }

  // ------------------------------------------------------------------ the loop
  function buildLoop(world) {
    const el = loopEl, L = el.Lc, hw = LOOP.W / 2;
    const ctx = world.ctxAt(el.ox, el.oz + 3);
    const as = [-hw, -hw / 2, 0, hw / 2, hw];
    // The track: its riding face, its underside (red steel), yellow rails both sides, a little in at the ends.
    strip(ctx.prop, el, 0.4, L - 0.4, 56, as, 0.02, 0xd8d4cc, false);
    strip(ctx.prop, el, 0.4, L - 0.4, 56, [-hw, hw], -0.28, BRAND.red, true);
    rail(ctx.prop, el, 2.2, L - 2.2, 52, -hw - 0.02, -0.28, 0.55, BRAND.acid);
    rail(ctx.prop, el, 2.2, L - 2.2, 52, hw + 0.02, -0.28, 0.55, BRAND.acid);
    // The run-in plates at the bottom (a finger's height: you drive straight on).
    const plate = VH.col(0xd8d4cc);
    ctx.marks.topRect(el.ox - hw, el.oz - 3, el.ox + hw, el.oz + 0.4, KERB + 0.02, plate);
    ctx.marks.topRect(el.ox + LOOP.SH - hw, el.oz - 0.4, el.ox + LOOP.SH + hw, el.oz + 3, KERB + 0.02, plate);
    // Colliders: the low ends of the track (in and out) as ramps people can walk up, and a wall box round
    // every stretch more than a metre up.
    const n = 48;
    for (let i = 0; i < n; i++) {
      const s0 = (L * i) / n, s1 = (L * (i + 1)) / n;
      const p0 = el.P(s0, 0, { x: 0, y: 0, z: 0 }), p1 = el.P(s1, 0, { x: 0, y: 0, z: 0 });
      if (Math.max(p0.y, p1.y) < 1.1) {
        const up = p1.y > p0.y; // (rising along +z on the way in, along -z on the way out)
        const lo = up ? p0 : p1, hi = up ? p1 : p0;
        world.physics.addRamp(el.ox + (p0.x + p1.x) / 2, el.oz + (p0.z + p1.z) / 2, hw, Math.max(0.05, Math.abs(p1.z - p0.z) / 2), up ? 0 : PI, 0, KERB + lo.y, KERB + hi.y, 'metal', F().ALL);
        continue;
      }
      const zMin = Math.min(p0.z, p1.z) - 0.2, zMax = Math.max(p0.z, p1.z) + 0.2;
      const xm = (p0.x + p1.x) / 2;
      world.physics.addOrientedBox(el.ox + xm, el.oz + (zMin + zMax) / 2, hw + 0.1, (zMax - zMin) / 2, 0, KERB + Math.min(p0.y, p1.y) - 0.3, KERB + Math.max(p0.y, p1.y) + 0.3, 'metal', F().ALL);
    }
    // The gantry it hangs from: two legs either side, a beam over the top.
    const top = KERB + 2 * LOOP.R + 0.3;
    const lx0 = el.ox - hw - 1.6, lx1 = el.ox + LOOP.SH + hw + 1.6;
    for (const x of [lx0, lx1]) {
      for (const dz of [-2.2, 2.2]) W().beam(ctx.prop, x, KERB, el.oz + dz, x, top + 0.9, el.oz + dz * 0.25, 0.4, VH.col(BRAND.ink));
      world.physics.addBox(x - 0.35, 0, el.oz - 2.4, x + 0.35, top + 0.9, el.oz + 2.4, 'metal', F().ALL);
    }
    ctx.prop.box(lx0 - 0.3, top + 0.4, el.oz - 0.4, lx1 + 0.3, top + 1.2, el.oz + 0.4, VH.col(BRAND.ink));
    world.physics.addBox(lx0 - 0.3, top + 0.4, el.oz - 0.4, lx1 + 0.3, top + 1.2, el.oz + 0.4, 'metal', F().ALL);
    for (const x of [el.ox + 1, el.ox + LOOP.SH * 0.5, el.ox + LOOP.SH - 1]) W().beam(ctx.prop, x, top + 0.45, el.oz, x, top - 0.3, el.oz, 0.14, VH.col(BRAND.steel));
    VH.Landmarks.sign(world, { x: (lx0 + lx1) / 2, y: top + 0.8, z: el.oz - 0.42, yaw: PI, w: 9, h: 0.7, lines: ['THE LOOP · 70 KM/H OR BUST'], style: 'brand', colors: { bg: ['#16181d', '#2a2d33'], fg: '#d4ff1e' } });
  }

  // ------------------------------------------------------------------ the half-pipe
  function buildPipe(world) {
    const el = pipeEl, L = PIPE.L, FL = PIPE.FL, r = PIPE.r;
    const aTop = el.aAir;
    const ctx = world.ctxAt(el.ox, el.oz + L / 2);
    const curve = [];
    for (let k = 0; k <= 10; k++) curve.push(FL + ((PI * r) / 2) * (k / 10));
    const right = [-FL, -FL / 2, 0, FL / 2, FL].concat(curve.slice(1), [aTop]);
    const left = curve.slice().reverse().map((a) => -a);
    left.unshift(-aTop);
    // The riding faces in two lengths (each quad is the pipe's full length cut in two).
    strip(ctx.concrete, el, 0, L, 2, left.concat(right.slice(1)), 0.01, PIPE.color || BRAND.pipe, false);
    // Coping (steel), decks, back walls, end caps.
    const xo = FL + r, deckY = KERB + el.lipY;
    for (const sg of [-1, 1]) {
      const x0 = el.ox + sg * xo, x1 = el.ox + sg * (xo + 0.3 + PIPE.deck);
      const lo = Math.min(x0, x1), hi = Math.max(x0, x1);
      ctx.prop.box(sg < 0 ? x0 - 0.3 : x0, deckY - 0.12, el.oz, sg < 0 ? x0 : x0 + 0.3, deckY + 0.06, el.oz + L, VH.col(BRAND.steel)); // the coping
      ctx.concrete.box(lo, KERB, el.oz, hi, deckY, el.oz + L, VH.col(0x9a968e), { skip: { top: false } });
      ctx.plazaTop.topRect(lo + (sg < 0 ? 0 : 0.3), el.oz, hi - (sg < 0 ? 0.3 : 0), el.oz + L, deckY + 0.01, VH.col(0x8e8a82), 3);
      // The end caps: vertical strips under each curve step, at both ends.
      for (const zc of [el.oz, el.oz + L]) {
        for (let k = 0; k < curve.length - 1; k++) {
          const pa = el.P(0, sg * curve[k], { x: 0, y: 0, z: 0 }), pb = el.P(0, sg * curve[k + 1], { x: 0, y: 0, z: 0 });
          const q = [[el.ox + pa.x, KERB, zc], [el.ox + pb.x, KERB, zc], [el.ox + pb.x, KERB + pb.y, zc], [el.ox + pa.x, KERB + pa.y, zc]];
          S().face(ctx.concrete, q, VH.col(0x9a968e), [el.ox + (pa.x + pb.x) / 2, KERB + 0.5, zc + (zc === el.oz ? 1 : -1)]);
        }
      }
      // End rails on the curve (from 20 cm up to the lip), both ends: a car riding the wall into the end is
      // stopped running off it (pipeEl.edge); the floor between stays open to drive in and out.
      const ca = [FL + PIPE.CAP].concat(curve.filter((a) => a > FL + PIPE.CAP + 0.2), [aTop]).map((a) => sg * a);
      for (const sr of [0.25, L - 0.25]) {
        endRail(ctx.prop, el, sr, ca, 1.0, BRAND.acid);
        for (let k = 0; k < ca.length - 1; k++) {
          // (Round the four corners of the rail's panel: on the steep part it stands out sideways from the wall.)
          const q = [wp(el, sr, ca[k], 0), wp(el, sr, ca[k + 1], 0), wp(el, sr, ca[k + 1], 1.0), wp(el, sr, ca[k], 1.0)];
          const xs = q.map((c) => c[0]), ys = q.map((c) => c[1]);
          world.physics.addBox(Math.min(...xs) - 0.04, Math.min(...ys), el.oz + sr - 0.08, Math.max(...xs) + 0.04, Math.max(...ys), el.oz + sr + 0.08, 'railing', F().SOLID | F().CAMERA);
        }
      }
      // Railings along the deck's outer edge.
      const rx = el.ox + sg * (xo + 0.3 + PIPE.deck - 0.1);
      const gz0 = el.oz + L - 2.2, gz1 = el.oz + L - 0.2; // (the opening at the top of the steps)
      for (const [z0, z1] of [[el.oz, gz0], [gz1, el.oz + L]]) {
        for (let z = z0; z <= z1 + 0.01; z += Math.max(0.5, (z1 - z0) / Math.ceil((z1 - z0) / 2.9))) ctx.prop.box(rx - 0.04, deckY, z - 0.04, rx + 0.04, deckY + 1.05, z + 0.04, VH.col(BRAND.steel));
        ctx.prop.box(rx - 0.04, deckY + 1.0, z0, rx + 0.04, deckY + 1.08, z1, VH.col(BRAND.steel));
        world.physics.addBox(rx - 0.06, deckY, z0, rx + 0.06, deckY + 1.08, z1, 'railing', F().SOLID | F().CAMERA);
      }
      // Colliders: ramp bands up the curve while it is under 55 degrees, then the wall and the deck as one box.
      let kWall = curve.length - 1;
      for (let k = 0; k < curve.length - 1; k++) {
        const pa = el.P(0, sg * curve[k], { x: 0, y: 0, z: 0 }), pb = el.P(0, sg * curve[k + 1], { x: 0, y: 0, z: 0 });
        const slope = Math.atan2(pb.y - pa.y, Math.abs(pb.x - pa.x));
        if (slope > 0.96) {
          kWall = k;
          break;
        }
        const cx = el.ox + (pa.x + pb.x) / 2, hzr = Math.abs(pb.x - pa.x) / 2;
        world.physics.addRamp(cx, el.oz + L / 2, L / 2, hzr, sg > 0 ? PI / 2 : -PI / 2, 0, KERB + pa.y, KERB + pb.y, 'concrete', F().ALL);
        if (pa.y > 0.3) world.physics.addOrientedBox(cx, el.oz + L / 2, hzr, L / 2, 0, 0, KERB + pa.y - 0.03, 'concrete', F().SOLID | F().SHOTS);
      }
      const pw = el.P(0, sg * curve[kWall], { x: 0, y: 0, z: 0 });
      const wx0 = el.ox + pw.x, wx1 = el.ox + sg * (xo + 0.3 + PIPE.deck);
      world.physics.addBox(Math.min(wx0, wx1), 0, el.oz, Math.max(wx0, wx1), deckY, el.oz + L, 'concrete', F().ALL);
      // Steps up to each deck near the south end, straight out from its side.
      W().stairs(world, ctx.prop, el.ox + sg * (xo + 0.3 + PIPE.deck + 13.5), el.oz + L - 1.2, sg > 0 ? 'w' : 'e', 13.5, 1.8, KERB, deckY, 0x8e959c);
    }
    VH.Landmarks.sign(world, { x: el.ox, y: KERB + 3.6, z: el.oz - 2.2, yaw: PI, w: 9.2, h: 0.8, lines: ['THE HALF-PIPE'], style: 'brand', colors: { bg: ['#16181d', '#2a2d33'], fg: '#d4ff1e' } });
    W().solid(world, ctx.prop, el.ox - 4.75, KERB, el.oz - 2.3, el.ox - 4.55, KERB + 3.2, el.oz - 2.1, BRAND.ink, null, 'pole', F().SOLID | F().SHOTS);
    W().solid(world, ctx.prop, el.ox + 4.55, KERB, el.oz - 2.3, el.ox + 4.75, KERB + 3.2, el.oz - 2.1, BRAND.ink, null, 'pole', F().SOLID | F().SHOTS);
  }

  // ------------------------------------------------------------------ the Wall of Death
  function buildWall(world) {
    const el = wallEl, Rp = WALL.Rp, rb = WALL.rb;
    const Ls = PI * Rp, aTop = el.aTop;
    const ctx = world.ctxAt(el.ox, el.oz + 10);
    const as = [];
    for (let k = 0; k <= 8; k++) as.push(((PI * rb) / 2) * (k / 8));
    as.push(aTop);
    strip(ctx.concrete, el, 0, Ls, 30, as, 0.01, 0xc9c5bc, false);
    // Painted bands on the bank (the lip line, a dashed line half way up).
    strip(ctx.prop, el, 0, Ls, 30, [aTop - 0.6, aTop - 0.25], 0.02, BRAND.red, false);
    const outR = Rp + rb + 0.5, top = KERB + el.lipY;
    const n = 30;
    for (let i = 0; i < n; i++) {
      const f0 = (PI * i) / n, f1 = (PI * (i + 1)) / n, fm = (f0 + f1) / 2;
      const pt = (rr, y, f) => [el.ox + rr * Math.cos(f), y, el.oz + rr * Math.sin(f)];
      const c = [el.ox, KERB + 1, el.oz];
      // The outer wall (painted), its top.
      S().face(ctx.prop, [pt(outR, KERB, f0), pt(outR, KERB, f1), pt(outR, top, f1), pt(outR, top, f0)], VH.col(i % 2 ? BRAND.ink : BRAND.acid), c);
      S().face(ctx.prop, [pt(Rp + rb - 0.6, top, f0), pt(Rp + rb - 0.6, top, f1), pt(outR, top, f1), pt(outR, top, f0)], VH.col(BRAND.steel), [el.ox + (Rp + rb) * Math.cos(fm), -10, el.oz + (Rp + rb) * Math.sin(fm)]);
      S().face(ctx.prop, [pt(Rp + rb - 0.6, top - 0.15, f0), pt(Rp + rb - 0.6, top - 0.15, f1), pt(outR, top - 0.15, f1), pt(outR, top - 0.15, f0)], VH.col(BRAND.steel), [el.ox + (Rp + rb) * Math.cos(fm), 50, el.oz + (Rp + rb) * Math.sin(fm)]);
      S().face(ctx.prop, [pt(Rp + rb - 0.6, top - 0.15, f0), pt(Rp + rb - 0.6, top - 0.15, f1), pt(Rp + rb - 0.6, top, f1), pt(Rp + rb - 0.6, top, f0)], VH.col(BRAND.steel), [el.ox + 40 * Math.cos(fm), top, el.oz + 40 * Math.sin(fm)]); // (the rim's lip, facing in)
      // Colliders: the gentle foot of the bank as ramps, the rest of it a solid wall to the top.
      const half = (f1 - f0) / 2;
      const yaw = Math.atan2(Math.cos(fm), Math.sin(fm)); // local +Z outwards
      let rWall = Rp + rb;
      for (let k = 0; k < as.length - 2; k++) {
        const pa = el.P(fm * Rp, as[k], { x: 0, y: 0, z: 0 }), pb = el.P(fm * Rp, as[k + 1], { x: 0, y: 0, z: 0 });
        const ra = Math.hypot(pa.x, pa.z), rbb = Math.hypot(pb.x, pb.z);
        if (Math.atan2(pb.y - pa.y, rbb - ra) > 0.96) {
          rWall = ra;
          break;
        }
        const rm = (ra + rbb) / 2, wide = Math.max(ra, rbb) * Math.tan(half) + 0.1;
        world.physics.addRamp(el.ox + rm * Math.cos(fm), el.oz + rm * Math.sin(fm), wide, (rbb - ra) / 2, yaw, 0, KERB + pa.y, KERB + pb.y, 'concrete', F().ALL);
      }
      const rm = (rWall + outR) / 2;
      world.physics.addOrientedBox(el.ox + rm * Math.cos(fm), el.oz + rm * Math.sin(fm), outR * Math.tan(half) + 0.1, (outR - rWall) / 2, yaw, 0, top, 'concrete', F().ALL);
    }
    // The open ends: caps over the bank's profile.
    for (const f of [0, PI]) {
      for (let k = 0; k < as.length - 1; k++) {
        const pa = el.P(f * Rp, as[k], { x: 0, y: 0, z: 0 }), pb = el.P(f * Rp, as[k + 1], { x: 0, y: 0, z: 0 });
        const q = [[el.ox + pa.x, KERB, el.oz + pa.z], [el.ox + pb.x, KERB, el.oz + pb.z], [el.ox + pb.x, KERB + pb.y, el.oz + pb.z], [el.ox + pa.x, KERB + pa.y, el.oz + pa.z]];
        S().face(ctx.concrete, q, VH.col(0x9a968e), [el.ox + pa.x, KERB + 0.5, el.oz + 1]);
      }
      const pe = el.P(f * Rp, aTop, { x: 0, y: 0, z: 0 });
      const sx = Math.sign(pe.x);
      S().face(ctx.prop, [[el.ox + pe.x, KERB, el.oz - 0.01], [el.ox + sx * outR, KERB, el.oz - 0.01], [el.ox + sx * outR, top, el.oz - 0.01], [el.ox + pe.x, top, el.oz - 0.01]], VH.col(BRAND.ink), [el.ox + pe.x, KERB + 1, el.oz + 1]);
    }
    VH.Landmarks.sign(world, { x: el.ox, y: top + 1.2, z: el.oz + outR + 0.05, yaw: 0, w: 10, h: 1.2, lines: ['THE WALL OF DEATH'], style: 'brand', colors: { bg: ['#c8202a', '#8a1418'], fg: '#ffffff' } });
    W().solid(world, ctx.prop, el.ox - 4.2, top, el.oz + outR - 0.1, el.ox - 4.0, top + 1.8, el.oz + outR + 0.1, BRAND.ink, null, 'pole', F().SOLID | F().SHOTS);
    W().solid(world, ctx.prop, el.ox + 4.0, top, el.oz + outR - 0.1, el.ox + 4.2, top + 1.8, el.oz + outR + 0.1, BRAND.ink, null, 'pole', F().SOLID | F().SHOTS);
  }

  // ------------------------------------------------------------------ the Colossus
  function buildMega(world) {
    const M = MEGA;
    const ctxA = world.ctxAt(M.x + 30, M.z), ctxB = world.ctxAt(M.x + 120, M.z);
    const o = { side: 0x3a3f45, tag: 'metal' };
    kicker(world, ctxA.propMatte, M.x, M.z, PI / 2, M.w, M.up, BRAND.acid, o);
    kicker(world, ctxB.propMatte, M.x, M.z, PI / 2, M.w, M.down, 0x9aa0a6, o);
    // Chevrons up the kicker, the lip in orange, rails along both sides of the take-off.
    const lip = M.up[M.up.length - 1];
    for (let u = 4; u < lip[0] - 3; u += 7) {
      let y = 0;
      for (let i = 0; i < M.up.length - 1; i++) if (u >= M.up[i][0] && u <= M.up[i + 1][0]) y = M.up[i][1] + ((M.up[i + 1][1] - M.up[i][1]) * (u - M.up[i][0])) / (M.up[i + 1][0] - M.up[i][0]);
      const x = M.x + u;
      ctxA.marks.topRect(x, M.z - 1.5, x + 1.2, M.z + 1.5, KERB + y + 0.06, VH.col(BRAND.ink));
    }
    const lx = M.x + lip[0];
    ctxA.prop.box(lx - 0.6, KERB + lip[1] - 0.05, M.z - M.w / 2, lx, KERB + lip[1] + 0.04, M.z + M.w / 2, VH.col(BRAND.orange));
    for (const sg of [-1, 1]) {
      const zr = M.z + sg * (M.w / 2 - 0.12);
      for (let i = 2; i < M.up.length; i++) {
        const [u, y] = M.up[i];
        ctxA.prop.box(M.x + u - 0.05, KERB + y, zr - 0.05, M.x + u + 0.05, KERB + y + 1.1, zr + 0.05, VH.col(BRAND.steel));
      }
      for (let i = 2; i < M.up.length - 1; i++) {
        const [u0, y0] = M.up[i], [u1, y1] = M.up[i + 1];
        W().beam(ctxA.prop, M.x + u0, KERB + y0 + 1.05, zr, M.x + u1, KERB + y1 + 1.05, zr, 0.07, VH.col(BRAND.steel));
        world.physics.addRamp(M.x + (u0 + u1) / 2, zr, (u1 - u0) / 2, 0.06, PI / 2, KERB + y0, KERB + y0 + 1.1, KERB + y1 + 1.1, 'railing', F().SOLID | F().CAMERA | F().NOFLOOR); // (from the deck up, not from the ground)
      }
    }
    VH.Landmarks.sign(world, { x: M.x + 10, y: KERB + 4.4, z: M.z - M.w / 2 - 0.6, yaw: PI, w: 10, h: 1.6, lines: ['THE COLOSSUS', '10 m kicker · 18 m gap · send it'], style: 'brand', colors: { bg: ['#ff6a1a', '#d24f0a'], fg: '#16181d' } });
    W().solid(world, ctxA.prop, M.x + 6.6, KERB, M.z - M.w / 2 - 0.7, M.x + 6.8, KERB + 4.4, M.z - M.w / 2 - 0.5, BRAND.ink, null, 'pole', F().SOLID | F().SHOTS);
    W().solid(world, ctxA.prop, M.x + 13.2, KERB, M.z - M.w / 2 - 0.7, M.x + 13.4, KERB + 4.4, M.z - M.w / 2 - 0.5, BRAND.ink, null, 'pole', F().SOLID | F().SHOTS);
  }

  // ------------------------------------------------------------------ the map
  VH.MapPainters = VH.MapPainters || [];
  VH.MapPainters.push((g, layout, o) => {
    if (!layout.plots || !layout.plots.gravity_yard || !VH.Districts.owner('gravity_yard')) return;
    const R = o.R, e = P.edge;
    g.fillStyle = '#a8a59e';
    R(P.x0 + e, P.z0 + e, P.x1 - e, P.z1 - e);
    g.fillStyle = '#d4ff1e';
    for (const K of KICKERS) R(K.x, P.lane - 3, K.x + K.pts[K.pts.length - 1][0] + (K.pts2 ? 26 : 0), P.lane + 3);
    g.fillStyle = '#ff6a1a';
    R(MEGA.x, MEGA.z - MEGA.w / 2, MEGA.x + MEGA.up[MEGA.up.length - 1][0], MEGA.z + MEGA.w / 2);
    g.fillStyle = '#9aa0a6';
    R(MEGA.x + MEGA.down[0][0], MEGA.z - MEGA.w / 2, MEGA.x + MEGA.down[MEGA.down.length - 1][0], MEGA.z + MEGA.w / 2);
    g.fillStyle = '#c9c5bc';
    const pw = PIPE.FL + PIPE.r + 0.3 + PIPE.deck;
    R(PIPE.ox - pw, PIPE.oz, PIPE.ox + pw, PIPE.oz + PIPE.L);
    g.fillStyle = '#e8e4da';
    R(PIPE.ox - PIPE.FL, PIPE.oz, PIPE.ox + PIPE.FL, PIPE.oz + PIPE.L);
    g.strokeStyle = '#c8202a';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(LOOP.ox + LOOP.SH / 2, LOOP.oz, LOOP.R, 0, PI * 2);
    g.stroke();
    g.strokeStyle = '#16181d';
    g.lineWidth = WALL.rb + 0.5;
    g.beginPath();
    g.arc(WALL.ox, WALL.oz, WALL.Rp + WALL.rb / 2 + 0.25, 0, PI);
    g.stroke();
    g.fillStyle = '#7d838a';
    const fb = FUNBOX.half + FUNBOX.run;
    R(FUNBOX.x - fb, FUNBOX.z - FUNBOX.half, FUNBOX.x + fb, FUNBOX.z + FUNBOX.half);
    R(FUNBOX.x - FUNBOX.half, FUNBOX.z - fb, FUNBOX.x + FUNBOX.half, FUNBOX.z + fb);
    R(BUSJUMP.kick, BUSJUMP.z - 3, BUSJUMP.land + 12, BUSJUMP.z + 3);
    W().mapBox(g, R, P.office.x0, P.office.z0, P.office.x1, P.office.z1, '#2a2d33');
    W().mapBox(g, R, P.stand.x0, P.stand.z0, P.stand.x0 + 41.6, P.stand.z1 - 9.5, '#b8442c');
  });

  // ------------------------------------------------------------------ the session and the surfaces
  function fmtScore(n) {
    return Math.round(n).toLocaleString('en-GB');
  }

  class GravityYard {
    constructor(game) {
      this.game = game;
      this.saveKey = 'gravityYard';
      this.best = 0;
      this.medals = { bronze: false, silver: false, gold: false };
      this.runs = 0;
      this.run = null; //       the session under way { t, score, combos }
      this.told = false;
      this._prevZ = 0;
      game.gravityYard = this; // (rampages.js and the phone look for it here)
      const world = game.world;
      this.built = !!(world && world.gravityYardBuilt);
      if (!this.built) return;
      game.interaction.on('gravityBoard', () => {
        this._board();
        return 0.5;
      });
      if (game.vehicles && game.vehicles.addFixedSpot) {
        const spots = [
          { type: 'drifter', x: -1086, z: -828, yaw: PI, color: 0xd4ff1e },
          { type: 'vireo', x: -1080, z: -828, yaw: PI, color: 0xff6a1a },
          { type: 'gravelrat', x: -1074, z: -828, yaw: PI, color: 0x16181d },
        ];
        for (const s of spots) if (VH.Vehicle.typeSpec(s.type)) game.vehicles.addFixedSpot(Object.assign({ r: 3 }, s));
      }
    }

    static inside(x, z) {
      return x > P.x0 && x < P.x1 && z > P.z0 && z < P.z1;
    }

    update(dt) {
      if (!this.built) return;
      const g = this.game, p = g.player;
      if (!p || g.state !== 'playing') return;
      const v = p.inVehicle && p.vehicle && !p.vehicle.puppet && p.vehicle.driver === 'player' ? p.vehicle : null;
      const pos = v ? v.pos : p.pos;
      const inside = GravityYard.inside(pos.x, pos.z);
      // Jay's car onto a curved surface.
      if (v && inside && v.kind === 'car' && !v.ride && v.grounded && !v.wrecked && VH.StuntPhys) this._catch(v);
      this._session(dt, v, pos, inside);
    }

    _catch(v) {
      for (const el of ELEMENTS) {
        const dx = v.pos.x - el.ox, dz = v.pos.z - el.oz;
        if (Math.abs(dx) > 40 || Math.abs(dz) > 70) continue;
        if (Math.abs(v.pos.y - el.oy) > 0.6) continue;
        const lx = dx * el.cos - dz * el.sin, lz = dx * el.sin + dz * el.cos;
        const hl = VH.math.wrapAngle(v.yaw - el.yaw);
        const c = el.catch(lx, lz, hl, v);
        if (!c) continue;
        VH.StuntPhys.capture(v, el, c.s, c.a, c.psi, v.vF);
        return;
      }
    }

    // ---- the two-minute run
    _session(dt, v, pos, inside) {
      const g = this.game;
      const busy = (g.missions && g.missions.run) || (g.challenges && g.challenges.active) || (g.mp && g.mp.active) || (g.rampages && g.rampages.active) || (g.oddJobs && g.oddJobs.shift);
      const crossed = this._prevZ < P.lineZ && pos.z >= P.lineZ && pos.x > P.gate[0] - 1 && pos.x < P.gate[1] + 1;
      this._prevZ = pos.z;
      const R = this.run;
      if (R) {
        // Wrecked (blown up, Jay thrown out by the blast): the run ends there and what's banked counts (a medal,
        // a best), not thrown away as if he'd got out.
        if (v ? v.wrecked : R.v && R.v.wrecked && !busy) {
          this._end(null, true, true);
          return;
        }
        if (!v || !inside || busy) {
          this._end(!v ? 'You got out: the run is over.' : !inside ? 'You left the yard: the run is over.' : null);
          return;
        }
        R.v = v;
        R.t -= dt;
        const ss = g.streetScore;
        const live = ss && ss.c ? Math.round(ss.c.base * ss.c.mult) : 0;
        this._hudT = (this._hudT || 0) - dt;
        if (this._hudT <= 0) {
          this._hudT = 0.1;
          const m = Math.ceil(Math.max(0, R.t));
          g.hud.setChallengeTimer(Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'), R.t < 15 ? 'urgent' : '');
          const next = MEDALS.slice().reverse().find((q) => R.score < q[1]);
          g.hud.setChallengeInfo('Score ' + fmtScore(R.score) + (live ? '  (+' + fmtScore(live) + ')' : '') + (next ? '  ·  ' + next[0][0].toUpperCase() + next[0].slice(1) + ' ' + fmtScore(next[1]) : '  ·  GOLD'));
        }
        if (R.t <= 0) {
          if (ss && ss.c) ss.bank(); // the combo going at the hooter counts
          this._end(null, true);
        }
        return;
      }
      if (!v || !inside || busy) {
        if (!inside) this.told = false;
        return;
      }
      if (!this.told) {
        this.told = true;
        VH.events.emit('notify', { title: 'Gravity Yard', text: 'Drive through the start arch for a two-minute run: every trick counts, the street score banks into your total.' + (this.best ? ' Your best: ' + fmtScore(this.best) + '.' : ''), icon: '🛹' });
      }
      if (crossed && v.kind === 'car') this._start();
    }

    _start() {
      const g = this.game;
      this.run = { t: SESSION, score: 0, combos: 0 };
      this.runs++;
      if (g.streetScore) {
        g.streetScore.drop();
        g.streetScore.force((pts) => {
          if (!this.run) return;
          this.run.score += pts;
          this.run.combos++;
          g.hud.popText('+' + fmtScore(pts), 'good');
        });
      }
      g.hud.showChallenge(true, { name: 'Gravity Yard', kind: 'freerun' });
      if (g.audio && g.audio.checkpoint) g.audio.checkpoint();
      VH.events.emit('stuntpark:start', {});
    }

    _end(why, finished, wrecked) {
      const g = this.game, R = this.run;
      if (!R) return;
      this.run = null;
      if (g.streetScore) {
        g.streetScore.force(null);
        g.streetScore.drop();
      }
      g.hud.showChallenge(false);
      if (!finished) {
        if (why) VH.events.emit('notify', { title: 'Gravity Yard', text: why, icon: '⏱' });
        return;
      }
      const score = R.score;
      const medal = MEDALS.find((q) => score >= q[1]);
      const isBest = score > this.best;
      let cash = 0;
      if (medal) {
        // Each medal pays once in full (and the ones under it, if skipped); after that a little for a medal run.
        for (const q of MEDALS.slice().reverse()) {
          if (score >= q[1] && !this.medals[q[0]]) {
            this.medals[q[0]] = true;
            cash += q[2];
          }
        }
        if (!cash) cash = 150;
      }
      if (isBest && this.best > 0) cash += 250;
      if (isBest) this.best = score;
      if (cash) g.giveMoney(cash, 'Gravity Yard');
      if (g.rep && medal) g.rep.add(medal[0] === 'gold' ? 120 : medal[0] === 'silver' ? 70 : 35, 'stuntpark');
      const title = medal ? medal[0].charAt(0).toUpperCase() + medal[0].slice(1) + ' at the Gravity Yard!' : wrecked ? 'Wrecked!' : 'Time!';
      VH.events.emit('notify', {
        title, icon: medal ? (medal[0] === 'gold' ? '🥇' : medal[0] === 'silver' ? '🥈' : '🥉') : wrecked ? '💥' : '⏱', tone: medal ? 'good' : '',
        text: (wrecked ? 'Wrecked: the run ends there. ' : '') + 'Score ' + fmtScore(score) + ' from ' + R.combos + ' combo' + (R.combos === 1 ? '' : 's') + '.' + (isBest ? ' A new best.' : ' Best: ' + fmtScore(this.best) + '.') + (cash ? ' +' + VH.util.formatMoney(cash) : '') + (medal && medal[0] !== 'gold' ? ' Next: ' + MEDALS[MEDALS.indexOf(medal) - 1][0] + ' at ' + fmtScore(MEDALS[MEDALS.indexOf(medal) - 1][1]) + '.' : !medal ? ' Bronze is ' + fmtScore(MEDALS[2][1]) + '.' : ''),
      });
      g.hud.popText(fmtScore(score), medal ? 'good' : '');
      VH.events.emit('stuntpark:done', { score, medal: medal ? medal[0] : null, best: isBest, wrecked: !!wrecked });
      if (g.achievements && medal && medal[0] === 'gold') g.achievements.unlock('gravity_gold');
      if (g.missions && g.missions.save) g.missions.save({ silent: true });
    }

    _board() {
      const M = this.medals;
      const have = ['gold', 'silver', 'bronze'].filter((k) => M[k]);
      VH.events.emit('notify', {
        title: 'The Gravity Yard board', icon: '🛹',
        text: (this.best ? 'Your best run: ' + fmtScore(this.best) + (have.length ? ' (' + have[0] + ')' : '') + '. ' : 'No run on the board yet. ') + 'Drive through the start arch for two minutes of tricks: bronze 15,000, silver 40,000, gold 80,000. The loop wants 70 km/h, the Colossus wants more.',
      });
    }

    blips(out, busy) {
      if (!this.built || busy) return;
      out.push({ x: -1074, z: -845, type: 'stuntpark', label: 'Gravity Yard' + (this.best ? ' (best ' + fmtScore(this.best) + ')' : '') });
    }

    stats() {
      return this.best ? [['Best Gravity Yard run', fmtScore(this.best)]] : [];
    }

    serialize() {
      return { best: this.best, runs: this.runs, medals: Object.assign({}, this.medals) };
    }

    load(d) {
      if (this.run) this._end(null);
      this.best = (d && +d.best) || 0;
      this.runs = (d && +d.runs) || 0;
      this.medals = { bronze: !!(d && d.medals && d.medals.bronze), silver: !!(d && d.medals && d.medals.silver), gold: !!(d && d.medals && d.medals.gold) };
    }

    reset() {
      // A new game (or before a save loads): no best, runs or medals carried over from the last one.
      if (this.run) this._end(null);
      this.told = false;
      this.best = 0;
      this.runs = 0;
      this.medals = { bronze: false, silver: false, gold: false };
    }

    stop() {
      if (this.run) this._end(null);
      const v = this.game.player && this.game.player.vehicle;
      if (v && v.ride && VH.StuntPhys) VH.StuntPhys.detach(v, 'ground');
    }
  }

  // -------------------------------------------------------------- register
  VH.Districts.register({
    id: 'stuntpark',
    name: 'Gravity Yard',
    plots: ['gravity_yard'],
    build(world, layout) {
      const t0 = performance.now();
      if (!layout.plots || !layout.plots.gravity_yard || !VH.WNKit || !VH.SouthKit) return;
      world.interactables = world.interactables || [];
      buildYard(world);
      buildOffice(world);
      buildKickers(world);
      buildLoop(world);
      buildPipe(world);
      buildWall(world);
      buildMega(world);
      buildFunbox(world);
      VH.Districts.open(P.x0 + 2, P.z0 + 2, P.x1 - 2, P.z1 - 2, 'Gravity Yard stunt park');
      world.gravityYardBuilt = true;
      this.buildMs = Math.round(performance.now() - t0);
    },
    registerPlaces(world, places) {
      if (!world.gravityYardBuilt) return;
      const def = places.defs && places.defs.gravity_yard;
      places.add('gravity_yard', { district: 'gateway', desc: def && def.desc, name: 'Gravity Yard', x: (P.gate[0] + P.gate[1]) / 2, z: P.z0 - 0.8, yaw: 0, kind: 'stuntpark', landmark: true });
      const extra = places.extra && places.extra.gateway;
      if (extra) {
        extra.push(
          { x: (P.gate[0] + P.gate[1]) / 2, z: P.lineZ + 4, yaw: 0, kinds: ['stunt', 'yard', 'parking'], name: 'The start arch, Gravity Yard' },
          { x: P.office.x0 - 2.5, z: P.office.z0 + 2.5, yaw: PI / 2, kinds: ['office', 'storefront', 'yard'], name: 'The office, Gravity Yard' },
          { x: PIPE.ox + PIPE.FL + PIPE.r + 2, z: PIPE.oz + 20, y: KERB + pipeEl.lipY, yaw: -PI / 2, kinds: ['overlook', 'stunt', 'rooftop'], name: 'On the half-pipe deck, Gravity Yard' },
          { x: P.stand.x0 + 20, z: P.stand.z0 + 1.2, y: KERB + 2.8, yaw: PI, kinds: ['stadium', 'overlook', 'stunt'], name: 'The container stand, Gravity Yard' },
          { x: MEGA.x + 60, z: MEGA.z + MEGA.w / 2 + 4, yaw: 0, kinds: ['stunt', 'yard', 'field'], name: 'Under the Colossus, Gravity Yard' },
        );
      }
    },
    System: GravityYard,
  });

  // For play-tests (tools/stunts-test.mjs): the plan and the surfaces.
  VH.GravityYardPlan = { P, LOOP, PIPE, WALL, MEGA, KICKERS, FUNBOX, BUSJUMP, ELEMENTS, MEDALS, SESSION };
})();
