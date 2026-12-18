/*
 * outskirts.js — the two districts outside the downtown grid.
 *
 *   Saltmarsh Docks (south-east): freight sheds, container yards, the
 *   Pier 9 transfer yard with its numbered loading bays, ship-to-shore
 *   gantry cranes on the quay, a freighter at its berth, a boatyard and the
 *   fish market.
 *
 *   Crestline Estates (west): walled mansions along Crestline Drive with
 *   gates, lawns, pools and palms, and the Voss compound, the biggest of
 *   them all, with a helipad, an infinity pool and a fountain court.
 *   4.0: gardens inside every wall (gardens(): lawns, tennis courts,
 *   fountains, topiary, statues, hedge mazes, pergolas, summerhouses).
 *
 * Both register named spots with places.js, so the story can stage scenes
 * at "a warehouse in the docks" or "a mansion in Crestline" and always land
 * somewhere that fits.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const KERB = 0.15;
  const F = () => VH.COLLIDE;

  function solid(world, x0, y0, z0, x1, y1, z1, tag) {
    world.physics.addBox(x0, y0, z0, x1, y1, z1, tag || 'building', F().ALL);
  }

  /** Paved yard: concrete top at ground level, with a road-tagged collider for grip and sound. */
  function apron(world, x0, z0, x1, z1, tone) {
    for (let x = x0; x < x1; x += 96) {
      for (let z = z0; z < z1; z += 96) {
        const xa = x;
        const za = z;
        const xb = Math.min(x1, x + 96);
        const zb = Math.min(z1, z + 96);
        const ctx = world.ctxAt((xa + xb) / 2, (za + zb) / 2);
        ctx.concrete.topRect(xa, za, xb, zb, 0.012, VH.col(tone || 0xb8b6b0), 6); // pale dock concrete, not road asphalt
        world.physics.addBox(xa, -1, za, xb, 0, zb, 'road', F().SOLID);
      }
    }
  }

  /** A shipping container (12.2 × 2.44 × 2.6) with end frames and ribbed sides. */
  function container(ctx, x, z, alongX, y, color) {
    const L = 12.2 / 2;
    const W = 2.44 / 2;
    const H = 2.6;
    const hx = alongX ? L : W;
    const hz = alongX ? W : L;
    const c = VH.col(color);
    const dark = VH.colMul(c, 0.62);
    ctx.propMatte.box(x - hx, y, z - hz, x + hx, y + H, z + hz, c);
    // Ribs along the long sides (a few thin strips read as corrugation; detail: under half a pixel beyond its reach).
    const n = 9;
    for (let i = 1; i < n; i++) {
      const t = -1 + (2 * i) / n;
      if (alongX) {
        ctx.detailMatte.box(x + t * L - 0.06, y + 0.1, z - hz - 0.03, x + t * L + 0.06, y + H - 0.1, z + hz + 0.03, dark);
      } else {
        ctx.detailMatte.box(x - hx - 0.03, y + 0.1, z + t * L - 0.06, x + hx + 0.03, y + H - 0.1, z + t * L + 0.06, dark);
      }
    }
    // End frames.
    if (alongX) {
      ctx.propMatte.box(x - hx - 0.05, y, z - hz - 0.05, x - hx + 0.2, y + H + 0.02, z + hz + 0.05, dark);
      ctx.propMatte.box(x + hx - 0.2, y, z - hz - 0.05, x + hx + 0.05, y + H + 0.02, z + hz + 0.05, dark);
    } else {
      ctx.propMatte.box(x - hx - 0.05, y, z - hz - 0.05, x + hx + 0.05, y + H + 0.02, z - hz + 0.2, dark);
      ctx.propMatte.box(x - hx - 0.05, y, z + hz - 0.2, x + hx + 0.05, y + H + 0.02, z + hz + 0.05, dark);
    }
  }

  const BOX_COLORS = [0xb8412c, 0x2d5e8c, 0x3f7d4f, 0xd9a332, 0x7a3f6b, 0xc9cbc4, 0x245a5a, 0xe06a1a, 0x5b6470, 0x8c2f2f];

  function stack(world, x, z, alongX, levels, rng) {
    const ctx = world.ctxAt(x, z);
    for (let i = 0; i < levels; i++) container(ctx, x, z, alongX, i * 2.6, BOX_COLORS[Math.floor(rng() * BOX_COLORS.length)]);
    const hx = alongX ? 6.1 : 1.22;
    const hz = alongX ? 1.22 : 6.1;
    world.physics.addBox(x - hx, 0, z - hz, x + hx, levels * 2.6, z + hz, 'container', F().ALL);
  }

  /** A freight shed: corrugated walls, roll-up doors on the front, a low-pitched roof. */
  function shed(world, x0, z0, x1, z1, frontZ, name, color) {
    const ctx = world.ctxAt((x0 + x1) / 2, (z0 + z1) / 2);
    const wall = VH.col(color || 0x8e959c);
    const trim = VH.colMul(wall, 0.7);
    const h = 11;
    ctx.concrete.box(x0, 0, z0, x1, 1.2, z1, VH.col(0x9a968e), { skip: { top: true } });
    ctx.prop.box(x0, 1.2, z0, x1, h, z1, wall, { skip: { bottom: true } });
    // Vertical ribs.
    for (let x = x0 + 1.5; x < x1 - 0.5; x += 3) {
      ctx.prop.box(x - 0.08, 1.2, z0 - 0.05, x + 0.08, h, z0 + 0.02, trim);
      ctx.prop.box(x - 0.08, 1.2, z1 - 0.02, x + 0.08, h, z1 + 0.05, trim);
    }
    // Roof ridge.
    ctx.prop.box(x0 - 0.4, h, z0 - 0.4, x1 + 0.4, h + 0.35, z1 + 0.4, VH.col(0x5d6168));
    ctx.prop.box(x0 + 1, h + 0.35, (z0 + z1) / 2 - 1.2, x1 - 1, h + 1.2, (z0 + z1) / 2 + 1.2, VH.col(0x6a6f76));
    // Roll-up doors and lamps on the front.
    const fz = frontZ;
    const out = fz === z0 ? -1 : 1;
    const doors = [];
    for (let x = x0 + 7; x < x1 - 6; x += 11) {
      ctx.prop.box(x - 2.6, 0.02, fz + out * 0.02, x + 2.6, 5.2, fz + out * 0.1, VH.col(0x6b7079));
      for (let y = 0.6; y < 5.1; y += 0.5) ctx.prop.box(x - 2.6, y, fz + out * 0.1, x + 2.6, y + 0.08, fz + out * 0.14, VH.col(0x565b63));
      ctx.screen.quad([x - 0.5, 6, fz + out * 0.35], [x + 0.5, 6, fz + out * 0.35], [x + 0.5, 6.3, fz + out * 0.35], [x - 0.5, 6.3, fz + out * 0.35], [0, 0, out], VH.col(0xfff1d8, 1.5));
      doors.push({ x, z: fz + out * 3, yaw: out > 0 ? Math.PI : 0 });
    }
    solid(world, x0, 0, z0, x1, h + 1.2, z1, 'metal');
    if (name) {
      world.signs = world.signs || [];
      world.signs.push({ x: (x0 + x1) / 2, y: h - 1.4, z: fz + out * 0.12, yaw: out > 0 ? 0 : Math.PI, w: Math.min(22, name.length * 0.9 + 3), h: 1.6, lines: [name], style: 'info' });
    }
    return doors;
  }

  /** A ship-to-shore gantry crane straddling the quay, boom out over the water. */
  function gantry(world, x, z, color) {
    const ctx = world.ctxAt(x, z);
    const c = VH.col(color || 0x2b6cb0);
    const legH = 34;
    const legs = [[x - 8, z - 7], [x + 8, z - 7], [x - 8, z + 7], [x + 8, z + 7]];
    for (const [lx, lz] of legs) {
      ctx.prop.box(lx - 0.7, 0, lz - 0.7, lx + 0.7, legH, lz + 0.7, c);
      solid(world, lx - 0.7, 0, lz - 0.7, lx + 0.7, legH, lz + 0.7, 'metal');
      ctx.prop.box(lx - 1, 0, lz - 1.3, lx + 1, 1.1, lz + 1.3, VH.col(0x333333));
    }
    // Cross beams and the portal.
    ctx.prop.box(x - 8.7, legH - 2, z - 7.7, x + 8.7, legH, z - 6.3, c);
    ctx.prop.box(x - 8.7, legH - 2, z + 6.3, x + 8.7, legH, z + 7.7, c);
    ctx.prop.box(x - 8.7, 12, z - 7.5, x - 7.3, 13, z + 7.5, c);
    ctx.prop.box(x + 7.3, 12, z - 7.5, x + 8.7, 13, z + 7.5, c);
    // Boom: back over the land and out over the bay.
    ctx.prop.box(x - 30, legH, z - 1.4, x + 52, legH + 2.4, z + 1.4, c);
    ctx.prop.box(x - 30, legH + 2.4, z - 1, x - 18, legH + 5, z + 1, VH.col(0x444a52)); // machinery house
    // Stays.
    const bar = new THREE.BoxGeometry(0.25, 0.25, 1);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const zAxis = new THREE.Vector3(0, 0, 1);
    const strut = (a, b) => {
      const d = new THREE.Vector3().subVectors(b, a);
      const len = d.length();
      q.setFromUnitVectors(zAxis, d.normalize());
      m.compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, len));
      ctx.prop.merge(bar, m, c);
    };
    const apex = new THREE.Vector3(x, legH + 14, z);
    ctx.prop.box(x - 0.6, legH, z - 0.6, x + 0.6, legH + 14, z + 0.6, c);
    strut(apex, new THREE.Vector3(x + 50, legH + 2.4, z));
    strut(apex, new THREE.Vector3(x + 25, legH + 2.4, z));
    strut(apex, new THREE.Vector3(x - 28, legH + 2.4, z));
    // Trolley and spreader over the water.
    ctx.prop.box(x + 20, legH - 1.2, z - 1.8, x + 24, legH, z + 1.8, VH.col(0x2a2e33));
    ctx.prop.box(x + 19, legH - 12, z - 1.3, x + 25, legH - 11.4, z + 1.3, VH.col(0xd9a332));
    world.beacons.push({ x: x + 52, y: legH + 2.6, z });
  }

  /** A freighter at its berth. */
  function ship(world, x0, z0, x1, z1, name) {
    const ctx = world.ctxAt((x0 + x1) / 2, (z0 + z1) / 2);
    const hull = VH.col(0x2a2f38);
    const red = VH.col(0x8c2f2f);
    const deck = 7.5;
    const cx = (x0 + x1) / 2;
    // Hull (tapered at the bow toward +Z).
    ctx.prop.box(x0, -4, z0, x1, deck, z1 - 14, hull);
    ctx.prop.box(x0, -4, z0, x1, 0.8, z1 - 14, red);
    const bow = [[x0, -4, z1 - 14], [x1, -4, z1 - 14], [cx, -4, z1]];
    ctx.prop.polygon([[x0, deck, z1 - 14], [x1, deck, z1 - 14], [cx, deck, z1]], VH.col(0x5a4636));
    ctx.prop.polygon([[x0, -4, z1 - 14], [cx, -4, z1], [cx, deck, z1], [x0, deck, z1 - 14]], hull);
    ctx.prop.polygon([[cx, -4, z1], [x1, -4, z1 - 14], [x1, deck, z1 - 14], [cx, deck, z1]], hull);
    void bow;
    ctx.prop.box(x0 + 0.3, deck, z0 + 0.3, x1 - 0.3, deck + 0.2, z1 - 14, VH.col(0x5a4636));
    // Containers on deck.
    const rng = new VH.RNG(name || 'ship');
    for (let z = z0 + 30; z < z1 - 22; z += 13) {
      for (let x = x0 + 2.5; x < x1 - 2; x += 2.6) {
        const lv = rng.int(1, 3);
        for (let i = 0; i < lv; i++) container(ctx, x, z, false, deck + 0.2 + i * 2.6, BOX_COLORS[rng.int(0, BOX_COLORS.length - 1)]);
      }
    }
    // Superstructure at the stern.
    const bw = VH.col(0xeceae4);
    ctx.b.box(x0 + 2, deck, z0 + 4, x1 - 2, deck + 16, z0 + 20, bw);
    ctx.b.box(x0 - 1, deck + 16, z0 + 8, x1 + 1, deck + 18, z0 + 16, bw);
    ctx.prop.box(cx - 1.5, deck + 18, z0 + 10, cx + 1.5, deck + 26, z0 + 13, red);
    ctx.screen.quad([x0 + 2.01, deck + 12, z0 + 6], [x0 + 2.01, deck + 12, z0 + 18], [x0 + 2.01, deck + 13.4, z0 + 18], [x0 + 2.01, deck + 13.4, z0 + 6], [-1, 0, 0], VH.col(0xfff1d8, 1.2));
    world.physics.addBox(x0, -8, z0, x1, deck + 16, z1, 'metal', F().ALL);
    world.signs = world.signs || [];
    world.signs.push({ x: x0 - 0.05, y: deck - 2, z: z1 - 26, yaw: -Math.PI / 2, w: 16, h: 1.8, lines: [name || 'ESPERANZA'], style: 'monolith' });
  }

  /** A chain-link fence line: posts, rails and a collider. Gaps are left where `gaps` say. */
  function fence(world, x0, z0, x1, z1, gaps) {
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const a0 = alongX ? Math.min(x0, x1) : Math.min(z0, z1);
    const a1 = alongX ? Math.max(x0, x1) : Math.max(z0, z1);
    const fixed = alongX ? z0 : x0;
    const segs = [];
    let cur = a0;
    const gs = (gaps || []).slice().sort((p, q) => p[0] - q[0]);
    for (const [g0, g1] of gs) {
      if (g0 > cur) segs.push([cur, g0]);
      cur = Math.max(cur, g1);
    }
    if (cur < a1) segs.push([cur, a1]);
    const post = VH.col(0x7d838a);
    for (const [s0, s1] of segs) {
      const ctx = world.ctxAt(alongX ? (s0 + s1) / 2 : fixed, alongX ? fixed : (s0 + s1) / 2);
      for (let p = s0; p <= s1 + 0.01; p += 3) {
        const x = alongX ? p : fixed;
        const z = alongX ? fixed : p;
        ctx.prop.box(x - 0.05, 0, z - 0.05, x + 0.05, 2.4, z + 0.05, post);
      }
      for (const y of [0.3, 1.25, 2.3]) {
        if (alongX) ctx.prop.box(s0, y, fixed - 0.03, s1, y + 0.05, fixed + 0.03, post);
        else ctx.prop.box(fixed - 0.03, y, s0, fixed + 0.03, y + 0.05, s1, post);
      }
      // The mesh: a faint dark panel.
      if (alongX) ctx.propMatte.box(s0, 0.3, fixed - 0.01, s1, 2.3, fixed + 0.01, VH.col(0x3a3f45));
      else ctx.propMatte.box(fixed - 0.01, 0.3, s0, fixed + 0.01, 2.3, s1, VH.col(0x3a3f45));
      if (alongX) world.physics.addBox(s0, 0, fixed - 0.1, s1, 2.4, fixed + 0.1, 'fence', F().SOLID | F().CAMERA);
      else world.physics.addBox(fixed - 0.1, 0, s0, fixed + 0.1, 2.4, s1, 'fence', F().SOLID | F().CAMERA);
    }
  }

  /** A 14 m floodlight mast with a lamp head that glows, and its pool of light. */
  function floodMast(world, x, z, radius) {
    const ctx = world.ctxAt(x, z);
    ctx.prop.box(x - 0.18, 0, z - 0.18, x + 0.18, 14, z + 0.18, VH.col(0x8a9099));
    ctx.prop.box(x - 1.3, 13.6, z - 0.35, x + 1.3, 14.4, z + 0.35, VH.col(0x2b2f36));
    ctx.screen.box(x - 1.15, 13.45, z - 0.25, x + 1.15, 13.62, z + 0.25, VH.col(0xf4f7ff, 2.4));
    world.physics.addBox(x - 0.2, 0, z - 0.2, x + 0.2, 14, z + 0.2, 'pole', F().ALL);
    (world.floodlights || (world.floodlights = [])).push({ x, z, r: radius, y: 0.03 });
  }

  /** A knee-high garden lantern and its warm pool of light. */
  function gardenLamp(world, ctx, x, z, radius) {
    ctx.prop.box(x - 0.07, 0, z - 0.07, x + 0.07, 1.0, z + 0.07, VH.col(0x2b2f36));
    ctx.screen.box(x - 0.16, 1.0, z - 0.16, x + 0.16, 1.32, z + 0.16, VH.col(0xffd9a0, 2.2));
    ctx.prop.box(x - 0.2, 1.32, z - 0.2, x + 0.2, 1.4, z + 0.2, VH.col(0x2b2f36));
    world.physics.addBox(x - 0.1, 0, z - 0.1, x + 0.1, 1.4, z + 0.1, 'pole', F().SOLID | F().SHOTS); // (4.0 audit: solid, like the gardens round it)
    (world.floodlights || (world.floodlights = [])).push({ x, z, r: radius, y: 0.03, strength: 0.6, tint: [1.4, 0.92, 0.55] });
  }

  /**
   * Belvedere's front: a two-storey portico of white columns under a
   * pediment, steps, and topiary cones flanking the door.
   */
  function portico(world, ctx, lot, dir) {
    const white = VH.col(0xf4f1ea);
    const trim = VH.col(0xd9d2c4);
    const face = dir > 0 ? lot.maxX : lot.minX; // the gate side of the lot
    const xIn = face - dir * 7; // hidden inside the house
    const xOut = face - dir * 1.2; // the portico's front edge
    const cz = lot.cz;
    const half = 9;
    const yTop = KERB + 6.0;
    // Steps and the porch floor.
    for (let i = 0; i < 3; i++) {
      const xo = xOut + dir * (0.9 - i * 0.45);
      ctx.concrete.box(Math.min(xIn, xo), 0, cz - half - 0.6 + i * 0.2, Math.max(xIn, xo), KERB * 0.4 * (i + 1), cz + half + 0.6 - i * 0.2, white);
    }
    world.physics.addBox(Math.min(xIn, xOut), -0.5, cz - half, Math.max(xIn, xOut), KERB * 1.2, cz + half, 'kerb');
    // Six columns with bases and capitals.
    for (let k = 0; k < 6; k++) {
      const z = cz - half + 1.2 + k * ((half * 2 - 2.4) / 5);
      const x = xOut - dir * 0.6;
      ctx.concrete.box(x - 0.55, KERB * 1.2, z - 0.55, x + 0.55, KERB * 1.2 + 0.35, z + 0.55, trim);
      ctx.concrete.box(x - 0.36, KERB * 1.2 + 0.35, z - 0.36, x + 0.36, yTop - 0.4, z + 0.36, white);
      ctx.concrete.box(x - 0.5, yTop - 0.4, z - 0.5, x + 0.5, yTop, z + 0.5, trim);
      solid(world, x - 0.38, 0, z - 0.38, x + 0.38, yTop, z + 0.38, 'pole');
    }
    // Entablature and pediment.
    ctx.concrete.box(Math.min(xIn, xOut - dir * 1.4), yTop, cz - half - 0.4, Math.max(xIn, xOut - dir * 1.4) + 0.001, yTop + 0.9, cz + half + 0.4, white);
    const xp = xOut - dir * 1.35;
    const yp = yTop + 0.9;
    ctx.concrete.polygon([[xp, yp, cz - half - 0.4], [xp, yp, cz + half + 0.4], [xp, yp + 2.6, cz]].map((v) => v), white);
    ctx.concrete.polygon([[xp, yp, cz + half + 0.4], [xp, yp, cz - half - 0.4], [xp, yp + 2.6, cz]].map((v) => v), white);
    // Uplights under the portico.
    for (const zz of [cz - half + 1, cz, cz + half - 1]) (world.floodlights || (world.floodlights = [])).push({ x: xOut - dir * 0.8, z: zz, r: 7, y: KERB * 1.2 + 0.03, strength: 0.9, tint: [1.4, 1.0, 0.7] });
    // Topiary: clipped cones in planters either side of the steps and along the drive.
    for (const zz of [cz - half - 2.2, cz + half + 2.2, cz - 4.2, cz + 4.2]) {
      const x = face + dir * (zz === cz - 4.2 || zz === cz + 4.2 ? 6 : 0.6);
      ctx.concrete.box(x - 0.7, 0, zz - 0.7, x + 0.7, 0.7, zz + 0.7, trim);
      ctx.hedge.box(x - 0.55, 0.7, zz - 0.55, x + 0.55, 1.9, zz + 0.55, VH.col(0x2e6b34));
      ctx.hedge.box(x - 0.38, 1.9, zz - 0.38, x + 0.38, 2.9, zz + 0.38, VH.col(0x2f7036));
      ctx.hedge.box(x - 0.2, 2.9, zz - 0.2, x + 0.2, 3.5, zz + 0.2, VH.col(0x317538));
      solid(world, x - 0.7, 0, zz - 0.7, x + 0.7, 2, zz + 0.7, 'prop');
    }
  }

  // ------------------------------------------------------------- docks
  function buildDocks(world, layout) {
    const rng = new VH.RNG('saltmarsh');
    const r = () => rng.next();
    const spots = [];
    const spot = (x, z, yaw, kinds, name, y) => spots.push({ x, z, yaw, kinds, name, y });
    const sea = layout.config.seawallX;

    // Paved yards between the roads.
    const yards = [
      [13, 391, 281, 462], [295, 391, sea - 0.4, 462], [13, 478, 281, 573], [295, 478, sea - 0.4, 573], [13, 587, 281, 630], [295, 587, sea - 0.4, 630],
    ];
    for (const [x0, z0, x1, z1] of yards) apron(world, x0, z0, x1, z1, 0xb0aea8);
    for (const [fx, fz] of [[60, 448], [136, 448], [212, 448], [145, 500], [145, 552]]) floodMast(world, fx, fz, 26);
    // Kerbside lamps along the dock roads.
    // (Not where a cross street runs through the kerb line.)
    const lamp = (x, z, yaw, axis) => {
      if (!world.onRoad(x, z, 1, axis)) world.addProp('streetlight', x, 0, z, yaw, 1);
    };
    for (let x = 20; x < 405; x += 32) {
      lamp(x, 461.3, Math.PI, 'x');
      lamp(x + 16, 478.7, 0, 'x');
      lamp(x, 572.3, Math.PI, 'x');
    }
    for (let z = 400; z < 620; z += 34) {
      lamp(280.3, z, Math.PI / 2, 'z');
      lamp(295.7, z + 17, -Math.PI / 2, 'z');
    }

    // Yard A: Saltmarsh Freight sheds.
    const names = ['SALTMARSH FREIGHT 1', 'SALTMARSH FREIGHT 2', 'COLD STORE 3'];
    [[22, 84], [98, 160], [174, 236]].forEach(([x0, x1], i) => {
      const doors = shed(world, x0, 402, x1, 440, 440, names[i], i === 2 ? 0xa9b4b8 : 0x8e959c);
      doors.forEach((d, k) => spot(d.x, d.z, d.yaw, ['warehouse', 'dock', 'garage'], names[i] + ' door ' + (k + 1)));
    });
    for (let x = 250; x < 276; x += 4.5) world.addProp('barrier', x, 0, 455, 0, 1);
    spot(258, 430, 0, ['parking', 'dock'], 'Truck lot');

    // Yard B and C: container stacks.
    for (let z = 400; z < 456; z += 5.2) {
      for (let x = 302; x < 392; x += 15) {
        if (r() < 0.2) continue;
        stack(world, x + 6.1, z + 1.2, true, 1 + Math.floor(r() * 3.2), r);
      }
    }
    spot(335, 427, Math.PI / 2, ['dock', 'alley'], 'Container stacks');
    for (let z = 484; z < 568; z += 6) {
      for (let x = 20; x < 270; x += 15) {
        if ((x > 130 && x < 160) || r() < 0.12) continue; // a lane through the middle
        stack(world, x + 6.1, z + 1.2, true, 1 + Math.floor(r() * 3.6), r);
      }
    }
    spot(145, 525, 0, ['dock', 'alley', 'warehouse'], 'The container maze');
    spot(60, 480.5, 0, ['dock', 'street'], 'Terminal gate');

    // Yard D: the Pier 9 transfer yard (Tidewater): a loading dock with numbered bays.
    const ld = { x0: 300, x1: 318, z0: 486, z1: 566 };
    const ctx = world.ctxAt(309, 526);
    ctx.b.box(ld.x0, 0, ld.z0, ld.x1, 7, ld.z1, VH.col(0xc8c2b4));
    ctx.concrete.box(ld.x1, 0, ld.z0, ld.x1 + 2.5, 1.2, ld.z1, VH.col(0x9a968e));
    solid(world, ld.x0, 0, ld.z0, ld.x1, 7, ld.z1, 'building');
    world.physics.addBox(ld.x1, 0, ld.z0, ld.x1 + 2.5, 1.2, ld.z1, 'kerb', F().ALL);
    world.signs = world.signs || [];
    world.signs.push({ x: ld.x1 + 0.02, y: 5.6, z: 526, yaw: Math.PI / 2, w: 16, h: 1.5, lines: ['PIER 9 TRANSFER YARD'], style: 'info' });
    let bay = 1;
    for (let z = ld.z0 + 3; z < ld.z1 - 2; z += 4.8) {
      ctx.prop.box(ld.x1 + 0.02, 1.2, z - 1.7, ld.x1 + 0.1, 4.6, z + 1.7, VH.col(bay === 14 ? 0xd9a332 : 0x6b7079));
      world.signs.push({ x: ld.x1 + 0.12, y: 5.1, z, yaw: Math.PI / 2, w: 1.2, h: 0.8, lines: [String(bay)], style: 'monolith' });
      // Bay lines on the ground.
      ctx.marks.topRect(ld.x1 + 2.5, z - 2.35, ld.x1 + 16, z - 2.2, 0.02, VH.col(0xe0b12e));
      spot(ld.x1 + 7, z, -Math.PI / 2, ['dock', 'warehouse'], 'Bay ' + bay);
      bay++;
    }
    // Gatehouse and fence.
    ctx.b.box(330, 0, 480, 336, 3.4, 484, VH.col(0xd8d2c6));
    solid(world, 330, 0, 480, 336, 3.4, 484, 'building');
    fence(world, 296, 479.5, sea - 1, 479.5, [[337, 352]]);
    fence(world, 296, 572, sea - 1, 572, [[340, 352]]);
    spot(344, 486, 0, ['dock', 'street', 'parking'], 'Pier 9 gate');
    for (let x = 322; x < 400; x += 26) world.addProp('streetlight', x, 0, 520, Math.PI / 2, 1.1);
    // Floodlight masts over the yard: bay 14 is never dark.
    for (const [fx, fz] of [[326, 496], [326, 548], [366, 496], [366, 548], [384, 536]]) floodMast(world, fx, fz, 24);

    // The quay: gantry cranes and a freighter at the berth.
    gantry(world, sea - 12, 500, 0x2b6cb0);
    gantry(world, sea - 12, 546, 0xe06a1a);
    ship(world, sea + 6, 466, sea + 28, 610, 'ESPERANZA');
    spot(sea - 6, 520, Math.PI / 2, ['dock', 'pier'], 'The quay');
    spot(sea - 6, 590, Math.PI / 2, ['dock', 'pier'], 'Freighter berth');
    for (let z = 470; z < 628; z += 9) world.addProp('bollard', sea - 1.3, 0, z, 0, 1.2);

    // Yard E: the boatyard (hulls on stands) and a big shed.
    shed(world, 22, 592, 110, 626, 592, 'SALTMARSH BOATWORKS', 0xa8a39a);
    const hullCtx = world.ctxAt(190, 608);
    for (let i = 0; i < 4; i++) {
      const x = 130 + i * 36;
      const c = VH.col([0xf2efe8, 0x2d5e8c, 0xb8412c, 0x245a5a][i]);
      hullCtx.prop.box(x, 1.4, 598, x + 22, 5.2, 618, c);
      hullCtx.prop.box(x + 2, 5.2, 600, x + 20, 5.5, 616, VH.col(0x8a6a4a));
      hullCtx.prop.box(x + 4, 5.5, 603, x + 11, 8.5, 613, VH.col(0xeceae4));
      for (const sx of [x + 3, x + 19]) hullCtx.prop.box(sx - 0.3, 0, 604, sx + 0.3, 1.4, 612, VH.col(0x5a5f66));
      solid(world, x, 0, 598, x + 22, 8.5, 618, 'metal');
    }
    spot(120, 588.5, 0, ['dock', 'warehouse', 'garage'], 'Boatworks');

    // Yard F: the fish market (stalls and crates, the Salts' turf).
    const fm = world.ctxAt(360, 608);
    for (let i = 0; i < 6; i++) {
      const x = 302 + i * 19;
      fm.propMatte.box(x, 0, 598, x + 14, 1, 606, VH.col(0x8a6a4a));
      fm.propMatte.box(x, 3.2, 597, x + 14, 3.45, 607, VH.col([0x2f7f86, 0xd8795e, 0xf0a030, 0x3d6b8f, 0xb24a7a, 0x9bc46a][i]));
      for (const px of [x + 0.3, x + 13.7]) fm.prop.box(px - 0.08, 0, 597.3, px + 0.08, 3.2, 597.5, VH.col(0x5a5f66));
      solid(world, x, 0, 598, x + 14, 1, 606, 'crate');
      for (let k = 0; k < 3; k++) world.addProp('bin', x + 2 + k * 4.5, 0, 612, 0, 1);
    }
    world.signs.push({ x: 360, y: 5, z: 596.9, yaw: 0, w: 12, h: 1.4, lines: ['SALTMARSH FISH MARKET'], style: 'neon', posts: true });
    spot(360, 592, 0, ['dock', 'storefront', 'bar', 'diner'], 'Fish market');
    spot(400, 620, Math.PI / 2, ['dock', 'pier', 'overlook'], 'The end of the quay');

    return { spots };
  }

  // ----------------------------------------------------------- estates
  function buildEstates(world, layout) {
    const rng = new VH.RNG('crestline');
    const spots = [];
    const district = VH.Data.districts.find((d) => d.id === 'crestline') || layout.blocks[0].district;
    const pal = { walls: [0xf4f1ea, 0xefe6d8, 0xe9ece8, 0xf2e2d0, 0xdfe8ea], roofs: [0x7a6a5a, 0x9a4e37, 0x5a5f66], accents: [0xffffff, 0x2f7f86] };
    const dist = Object.assign({}, district, { palette: pal });
    const rows = [[-380, -296], [-280, -190], [-186, -98], [-94, -10], [10, 98], [102, 190], [194, 280], [296, 380]];
    const lots = [];
    for (const [z0, z1] of rows) {
      lots.push({ x0: -500, x1: -394, z0, z1, gate: 'w' });
      lots.push({ x0: -628, x1: -520, z0, z1, gate: 'e' });
    }
    // The Voss compound: four western lots merged into one.
    const voss = { x0: -628, x1: -520, z0: -280, z1: -10, gate: 'e', voss: true };
    const plain = lots.filter((l) => !(l.gate === 'e' && l.z0 >= -280 && l.z1 <= -10));
    plain.push(voss);
    // 4.0: the gardens (gardens(), from mansion()): each lot's number, the fountains' water, the map's list.
    const gardenFountainList = [];
    layout.estateGardens = [];
    const poolList = [];
    plain.forEach((L, i) => {
      L.gardens = { index: i, fountains: gardenFountainList, out: layout.estateGardens, pools: poolList };
    });
    for (const L of plain) {
      const spotsHere = mansion(world, L, rng, dist, L.voss);
      spots.push(...spotsHere);
    }
    gardenFountains(world, gardenFountainList);
    estatePools(world, poolList);
    // Lamps along Crestline Drive.
    for (let z = -370; z < 375; z += 30) {
      if (!world.onRoad(-502.3, z, 1, 'z')) world.addProp('streetlight', -502.3, 0, z, Math.PI / 2, 1);
      if (!world.onRoad(-517.7, z + 15, 1, 'z')) world.addProp('streetlight', -517.7, 0, z + 15, -Math.PI / 2, 1);
    }
    // Palms along both verges (Crestline has no median: its centre line is the double yellow), each
    // midway between two lamps on its side, clear of the cross streets and the mansions' gates.
    for (const [px, z0, side] of [[-501.4, -355, 'w'], [-518.6, -340, 'e']]) {
      for (let z = z0; z < 375; z += 30) {
        if (plain.some((L) => L.gate === side && Math.abs(z - (L.z0 + L.z1) / 2) < (L.voss ? 6 : 4) + 2.5)) continue;
        if (world.onRoad(px, z, 3, 'z')) continue;
        world.addProp('palmTall', px, 0, z, z, 1);
      }
    }
    // Barriers at the dead ends.
    for (const z of [-379, 379]) for (let x = -515; x <= -505; x += 3.4) world.addProp('barrier', x, 0, z, 0, 1);
    return { spots };
  }

  function mansion(world, L, rng, dist, isVoss) {
    const spots = [];
    const ctx = world.ctxAt((L.x0 + L.x1) / 2, (L.z0 + L.z1) / 2);
    const wallCol = VH.col(0xefe9dd);
    const h = 2.3;
    const gateX = L.gate === 'e' ? L.x1 : L.x0;
    const gz = (L.z0 + L.z1) / 2;
    const gateHalf = isVoss ? 6 : 4;
    // Perimeter wall with a gate opening on the drive side.
    const wallSeg = (x0, z0, x1, z1) => {
      ctx.concrete.box(x0, 0, z0, x1, h, z1, wallCol);
      ctx.concrete.box(x0 - 0.1, h, z0 - 0.1, x1 + 0.1, h + 0.18, z1 + 0.1, VH.col(0xd8d0c0));
      solid(world, x0, 0, z0, x1, h + 0.2, z1, 'wall');
    };
    wallSeg(L.x0, L.z0, L.x1, L.z0 + 0.4);
    wallSeg(L.x0, L.z1 - 0.4, L.x1, L.z1);
    const farX = L.gate === 'e' ? L.x0 : L.x1 - 0.4;
    wallSeg(farX, L.z0, farX + 0.4, L.z1);
    const gx0 = L.gate === 'e' ? L.x1 - 0.4 : L.x0;
    wallSeg(gx0, L.z0, gx0 + 0.4, gz - gateHalf);
    wallSeg(gx0, gz + gateHalf, gx0 + 0.4, L.z1);
    for (const s of [-1, 1]) {
      const pz = gz + s * (gateHalf + 0.4);
      ctx.concrete.box(gx0 - 0.3, 0, pz - 0.5, gx0 + 0.7, 3.2, pz + 0.5, VH.col(0xd8d0c0));
      ctx.screen.quad([gx0 + (L.gate === 'e' ? 0.71 : -0.31), 2.6, pz - 0.2], [gx0 + (L.gate === 'e' ? 0.71 : -0.31), 2.6, pz + 0.2], [gx0 + (L.gate === 'e' ? 0.71 : -0.31), 2.9, pz + 0.2], [gx0 + (L.gate === 'e' ? 0.71 : -0.31), 2.9, pz - 0.2], [L.gate === 'e' ? 1 : -1, 0, 0], VH.col(0xffe2b0, 2));
      solid(world, gx0 - 0.3, 0, pz - 0.5, gx0 + 0.7, 3.2, pz + 0.5, 'wall');
    }
    // The house, set back from the gate.
    const depth = L.x1 - L.x0;
    const houseW = isVoss ? 46 : 26 + rng.range(-3, 5);
    const houseD = isVoss ? 34 : 20 + rng.range(-2, 4);
    const back = isVoss ? 0.55 : 0.58;
    const hx = L.gate === 'e' ? L.x0 + depth * (1 - back) : L.x1 - depth * (1 - back);
    const lot = {
      minX: hx - houseD / 2, maxX: hx + houseD / 2, minZ: gz - houseW / 2, maxZ: gz + houseW / 2,
      cx: hx, cz: gz, district: dist, kind: 'building', interior: false,
      front: { n: false, s: false, e: L.gate === 'e', w: L.gate === 'w' }, back: {},
      archetype: 'villa', floorRange: [2, 2], seed: rng.int(1, 1e9),
    };
    const hctx = world.ctxAt(lot.cx, lot.cz);
    // The house sits on a low plinth (buildings start at kerb height).
    hctx.concrete.box(lot.minX - 0.6, 0, lot.minZ - 0.6, lot.maxX + 0.6, KERB, lot.maxZ + 0.6, VH.col(0xe0dace));
    world.physics.addBox(lot.minX - 0.6, -0.5, lot.minZ - 0.6, lot.maxX + 0.6, KERB, lot.maxZ + 0.6, 'kerb');
    // Keep the generated house low and wide: clamp the archetype's height by giving it a small floor range.
    const top = VH.Buildings.buildLot(hctx, lot);
    if (isVoss) portico(world, hctx, lot, L.gate === 'e' ? 1 : -1);
    // Driveway and forecourt.
    const dx0 = Math.min(gateX, lot.front.e ? lot.maxX : lot.minX);
    const dx1 = Math.max(gateX, lot.front.e ? lot.maxX : lot.minX);
    ctx.plazaTop.topRect(dx0, gz - 3.2, dx1, gz + 3.2, 0.02, VH.col(0xe8e0d0), 4);
    // Pool behind the house.
    const px = L.gate === 'e' ? lot.minX - 12 : lot.maxX + 12;
    const pw = isVoss ? 26 : 12;
    const pd = isVoss ? 7 : 5;
    ctx.concrete.box(px - pd / 2 - 1.2, 0, gz - pw / 2 - 1.2, px + pd / 2 + 1.2, 0.2, gz + pw / 2 + 1.2, VH.col(0xefe9dd), { skip: { top: false } });
    L.gardens.pools.push({ x: px, z: gz, hx: pd / 2, hz: pw / 2 }); // (its water: estatePools())
    for (let k = -1; k <= 1; k += 2) world.addProp('palm', px + k * (pd / 2 + 3), 0, gz - pw / 2 - 2, k * 1.3, 0.95);
    for (let z = L.z0 + 8; z < L.z1 - 6; z += 14) world.addProp('palmTall', (L.x0 + L.x1) / 2 + (L.gate === 'e' ? 12 : -12), 0, z, z, 0.9 + rng.range(0, 0.2));
    // Hedges along the drive.
    for (const s of [-1, 1]) ctx.hedge.box(dx0 + 2, 0, gz + s * 4.2 - 0.5, dx1 - 2, 1.1, gz + s * 4.2 + 0.5, VH.col(0x355f2c));
    // Garden lamps: the drive, the pool, the gate. Belvedere is lit like a party every night.
    for (let x = dx0 + 3; x < dx1 - 1; x += isVoss ? 8 : 14) for (const s of [-1, 1]) gardenLamp(world, ctx, x, gz + s * 3.5, isVoss ? 7 : 6);
    for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) gardenLamp(world, ctx, px + ox * (pd / 2 + 1.5), gz + oz * (pw / 2 + 1.5), 5.5);
    if (isVoss) for (const oz of [-0.5, 0, 0.5]) gardenLamp(world, ctx, px + (pd / 2 + 1.5) * (L.gate === 'e' ? 1 : -1), gz + oz * pw * 0.8, 5.5);
    // Underwater lights: the pool glows turquoise at night.
    for (let z = gz - pw / 2 + pd / 2; z <= gz + pw / 2 - pd / 2 + 0.01; z += pd * 0.8) {
      (world.floodlights || (world.floodlights = [])).push({ x: px, z, r: pd * 0.55, y: 0.26, strength: 0.7, tint: [0.25, 0.95, 1.35] });
    }
    const gateOut = L.gate === 'e' ? 1 : -1;
    spots.push({ x: gateX + gateOut * 3, z: gz, yaw: L.gate === 'e' ? -Math.PI / 2 : Math.PI / 2, kinds: ['mansion', 'street'], name: isVoss ? 'The Voss estate gate' : 'Mansion gate' });
    spots.push({ x: (dx0 + dx1) / 2, z: gz + 1.5, yaw: L.gate === 'e' ? -Math.PI / 2 : Math.PI / 2, kinds: ['mansion', 'parking'], name: isVoss ? 'The Voss forecourt' : 'Mansion driveway' });
    spots.push({ x: px + gateOut * (pd / 2 + 2.5), z: gz, yaw: gateOut > 0 ? Math.PI / 2 : -Math.PI / 2, kinds: ['mansion', 'park', 'overlook'], name: isVoss ? 'The infinity pool' : 'Poolside' });
    if (isVoss) {
      // Helipad and fountain court.
      const hpX = L.gate === 'e' ? L.x0 + 18 : L.x1 - 18;
      const hpZ = L.z0 + 30;
      ctx.concrete.box(hpX - 10, 0, hpZ - 10, hpX + 10, 0.25, hpZ + 10, VH.col(0x7d838a));
      world.signs = world.signs || [];
      world.signs.push({ x: hpX, y: 0.27, z: hpZ, yaw: 0, w: 8, h: 8, lines: ['H'], style: 'monolith', flat: true });
      world.fountains = world.fountains || [];
      world.fountains.push({ x: (dx0 + dx1) / 2, y: 0.45, z: gz + 36, r: 5 });
      ctx.concrete.box((dx0 + dx1) / 2 - 5.6, 0, gz + 30.4, (dx0 + dx1) / 2 + 5.6, 0.5, gz + 41.6, VH.col(0xefe9dd));
      solid(world, (dx0 + dx1) / 2 - 5.6, 0, gz + 30.4, (dx0 + dx1) / 2 + 5.6, 0.5, gz + 41.6, 'wall');
      spots.push({ x: hpX, z: hpZ, yaw: 0, kinds: ['mansion', 'rooftop', 'overlook'], name: 'The helipad', voss: true });
      spots.push({ x: (dx0 + dx1) / 2, z: gz + 28, yaw: 0, kinds: ['mansion', 'park'], name: 'The fountain court', voss: true });
      world.signs.push({ x: gateX + gateOut * 0.8, y: 3.6, z: gz + gateHalf + 2.2, yaw: gateOut > 0 ? Math.PI / 2 : -Math.PI / 2, w: 4, h: 0.9, lines: ['VOSS'], style: 'plaque' });
    }
    // 4.0: the gardens inside the walls.
    if (VH.GroundsKit && L.gardens) L.gardens.out.push(...gardens(world, L, { lot, px, pw, pd, gz, dx0, dx1, isVoss, index: L.gardens.index, fountains: L.gardens.fountains }));
    void top;
    return spots;
  }

  // ------------------------------------------------------------ gardens
  // VICEHAVEN 4.0: each mansion's grounds inside its walls (gardens(), from
  // mansion()): striped lawns wherever the house, the drive and the pool
  // leave room, and by turns a tennis court, a formal garden round a
  // fountain, topiary, statues, a rose pergola with a summerhouse, a putting
  // green and a hedge maze, with loungers and parasols round the pool. Each
  // lot has random draws of its own (the estates' rng is left as it was, so
  // every house stands where it always did). Merged into the chunk builders
  // and solid; the fountains' water is one mesh for the whole estate.
  const GK = () => VH.GroundsKit;
  const STONE = 0xe8e2d4;
  const BOX = 0x2f5a2a; // clipped box hedge

  /** A chain-link fence along an axis-aligned line from the ground (posts, rails, mesh), solid, with gaps [[a0, a1], ...]. */
  function wireFence(world, x0, z0, x1, z1, h, gaps) {
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const a0 = alongX ? Math.min(x0, x1) : Math.min(z0, z1);
    const a1 = alongX ? Math.max(x0, x1) : Math.max(z0, z1);
    const c = alongX ? z0 : x0;
    const post = VH.col(0x2f4a3a);
    const mesh = VH.col(0x2a3a30);
    let cur = a0;
    const segs = [];
    for (const [g0, g1] of (gaps || []).slice().sort((p, q) => p[0] - q[0])) {
      if (g0 > cur) segs.push([cur, g0]);
      cur = Math.max(cur, g1);
    }
    if (cur < a1) segs.push([cur, a1]);
    const B = (p0, p1, cc0, cc1, y0, y1) => (alongX ? [p0, y0, cc0, p1, y1, cc1] : [cc0, y0, p0, cc1, y1, p1]);
    for (const [s0, s1] of segs) {
      const ctx = world.ctxAt(alongX ? (s0 + s1) / 2 : c, alongX ? c : (s0 + s1) / 2);
      for (let p = s0; p <= s1 + 0.01; p += Math.max(1, (s1 - s0) / Math.max(1, Math.round((s1 - s0) / 3)))) ctx.prop.box(...B(p - 0.05, p + 0.05, c - 0.05, c + 0.05, 0, h), post);
      for (const y of [0.1, h - 0.08]) ctx.prop.box(...B(s0, s1, c - 0.03, c + 0.03, y, y + 0.06), post);
      ctx.prop.box(...B(s0, s1, c - 0.01, c + 0.01, 0.1, h - 0.05), mesh);
      world.physics.addBox(...B(s0, s1, c - 0.1, c + 0.1, 0, h), 'fence', F().SOLID | F().CAMERA);
    }
  }

  /** A tennis court with its run-off inside a 3 m fence (r: the fence; the court runs along X when alongX). */
  function tennisCourt(world, r, alongX, gate) {
    const cx = (r.x0 + r.x1) / 2;
    const cz = (r.z0 + r.z1) / 2;
    GK().ground(world, r.x0, r.z0, r.x1, r.z1, 'courtGreenM', 0.016);
    const L = 23.77 / 2, D = 10.97 / 2, S = 8.23 / 2, SV = 6.4;
    const line = (a0, b0, a1, b1) => {
      const x0 = alongX ? cx + a0 : cx + b0, z0 = alongX ? cz + b0 : cz + a0;
      const x1 = alongX ? cx + a1 : cx + b1, z1 = alongX ? cz + b1 : cz + a1;
      world.ctxAt(cx, cz).marks.topRect(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), 0.034, VH.col(0xf4f4ef));
    };
    GK().ground(world, alongX ? cx - L : cx - D, alongX ? cz - D : cz - L, alongX ? cx + L : cx + D, alongX ? cz + D : cz + L, 'courtM', 0.026);
    for (const b of [-D, D]) line(-L, b - 0.025, L, b + 0.025);
    for (const b of [-S, S]) line(-L, b - 0.025, L, b + 0.025);
    for (const a of [-L, L]) line(a - 0.025, -D, a + 0.025, D);
    for (const a of [-SV, SV]) line(a - 0.025, -S, a + 0.025, S);
    line(-SV, -0.025, SV, 0.025);
    // The net: posts outside the sidelines, the net across the middle (vaulted).
    const ctx = world.ctxAt(cx, cz);
    const P = (a, b) => (alongX ? [cx + a, cz + b] : [cx + b, cz + a]);
    for (const b of [-D - 0.9, D + 0.9]) {
      const [px, pz] = P(0, b);
      ctx.prop.box(px - 0.05, 0, pz - 0.05, px + 0.05, 1.07, pz + 0.05, VH.col(0x2a3a30));
    }
    const [n0x, n0z] = P(-0.02, -D - 0.9);
    const [n1x, n1z] = P(0.02, D + 0.9);
    ctx.prop.box(Math.min(n0x, n1x), 0.05, Math.min(n0z, n1z), Math.max(n0x, n1x), 1.0, Math.max(n0z, n1z), VH.col(0x1d2420));
    ctx.prop.box(Math.min(n0x, n1x) - 0.01, 0.95, Math.min(n0z, n1z), Math.max(n0x, n1x) + 0.01, 1.03, Math.max(n0z, n1z), VH.col(0xf4f4ef));
    world.physics.addBox(Math.min(n0x, n1x) - 0.03, 0, Math.min(n0z, n1z), Math.max(n0x, n1x) + 0.03, 1.07, Math.max(n0z, n1z), 'fence', F().SOLID | F().SHOTS);
    // The fence, with a gate in it.
    const gx = gate === 'x0' || gate === 'x1';
    const gc = gx ? cz : cx;
    const gap = [[gc - 0.8, gc + 0.8]];
    wireFence(world, r.x0, r.z0, r.x1, r.z0, 3, gate === 'z0' ? gap : null);
    wireFence(world, r.x0, r.z1, r.x1, r.z1, 3, gate === 'z1' ? gap : null);
    wireFence(world, r.x0, r.z0, r.x0, r.z1, 3, gate === 'x0' ? gap : null);
    wireFence(world, r.x1, r.z0, r.x1, r.z1, 3, gate === 'x1' ? gap : null);
    const [bx, bz] = P(0, D + 2.6);
    world.addProp('bench', bx, 0, bz, alongX ? Math.PI : -Math.PI / 2, 1);
    return [r.x0, r.z0, r.x1, r.z1, '#3f6f8f'];
  }

  /** A stone fountain: a round basin, a column and a bowl; its water goes on the estate's list. */
  function fountain(world, cx, cz, r, list) {
    const ctx = world.ctxAt(cx, cz);
    ctx.concrete.cylinder(cx, 0, cz, r, r, 0.55, 24, VH.col(STONE), false);
    ctx.concrete.cylinder(cx, 0.55, cz, r, r - 0.3, 0.06, 24, VH.col(0xd8d0c0), false);
    ctx.prop.cylinder(cx, 0, cz, r - 0.3, r - 0.3, 0.3, 24, VH.col(0x5a7a8a), true);
    ctx.concrete.cylinder(cx, 0, cz, 0.4, 0.3, 1.5, 10, VH.col(STONE), false);
    ctx.concrete.cylinder(cx, 1.3, cz, 0.3, 1.2, 0.4, 14, VH.col(STONE), true, VH.col(0x8ab0c0));
    ctx.concrete.cylinder(cx, 1.7, cz, 0.15, 0.15, 0.9, 8, VH.col(STONE), true);
    VH.SouthKit.disc(world, cx, cz, r, 0, 0.55, 'stone', F().ALL);
    VH.SouthKit.disc(world, cx, cz, 0.45, 0, 2.6, 'stone', F().ALL);
    VH.SouthKit.disc(world, cx, cz, 1.2, 1.3, 1.7, 'stone', F().ALL); // the bowl
    list.push({ x: cx, y: 0.45, z: cz, r: r - 0.3 });
  }

  /** A formal garden (a parterre) s metres square: gravel walks, four box-edged beds, a fountain in the middle. */
  function parterre(world, cx, cz, s, rng, list) {
    GK().ground(world, cx - s / 2, cz - s / 2, cx + s / 2, cz + s / 2, 'gravel');
    const ctx = world.ctxAt(cx, cz);
    const flowers = [0xd84a5a, 0xf0c040, 0xb05ac8, 0xf08a30, 0xf4f0f0];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const a0 = 2.2, a1 = s / 2 - 1.2;
      const x0 = cx + sx * a0, x1 = cx + sx * a1, z0 = cz + sz * a0, z1 = cz + sz * a1;
      const bx0 = Math.min(x0, x1), bx1 = Math.max(x0, x1), bz0 = Math.min(z0, z1), bz1 = Math.max(z0, z1);
      const t = 0.35, h = 0.6;
      for (const [a, b, c, d] of [[bx0, bz0, bx1, bz0 + t], [bx0, bz1 - t, bx1, bz1], [bx0, bz0, bx0 + t, bz1], [bx1 - t, bz0, bx1, bz1]]) {
        ctx.hedge.box(a, 0, b, c, h, d, VH.col(BOX));
        world.physics.addBox(a, 0, b, c, h, d, 'hedge', F().ALL);
      }
      ctx.detail.box(bx0 + t, 0.02, bz0 + t, bx1 - t, 0.32, bz1 - t, VH.col(flowers[rng.int(0, flowers.length - 1)])); // solidity: passable (a bed of flowers, knee-low)
      // A clipped cone in the middle of each bed.
      const mx = (bx0 + bx1) / 2, mz = (bz0 + bz1) / 2;
      ctx.hedge.cylinder(mx, 0, mz, 0.7, 0.05, 2.2, 10, VH.col(BOX), false);
      VH.SouthKit.disc(world, mx, mz, 0.6, 0, 2.0, 'hedge', F().ALL);
    }
    fountain(world, cx, cz, 2.6, list);
    for (const [dx, dz, yaw] of [[0, -s / 2 + 0.6, 0], [0, s / 2 - 0.6, Math.PI]]) world.addProp('bench', cx + dx + 4, 0, cz + dz, yaw, 1);
    return [cx - s / 2, cz - s / 2, cx + s / 2, cz + s / 2, '#c8c0a8'];
  }

  /** Topiary: clipped cones, balls and spirals on stone plinths in a grid over r, a gravel walk through the middle. */
  function topiary(world, r, rng) {
    const alongX = r.x1 - r.x0 >= r.z1 - r.z0;
    const ctx = world.ctxAt((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2);
    const mid = alongX ? (r.z0 + r.z1) / 2 : (r.x0 + r.x1) / 2;
    if (alongX) GK().ground(world, r.x0, mid - 1.5, r.x1, mid + 1.5, 'gravel');
    else GK().ground(world, mid - 1.5, r.z0, mid + 1.5, r.z1, 'gravel');
    const len = alongX ? r.x1 - r.x0 : r.z1 - r.z0;
    const n = Math.max(2, Math.floor(len / 5));
    for (let i = 0; i < n; i++) {
      const a = (alongX ? r.x0 : r.z0) + ((i + 0.5) * len) / n;
      for (const s of [-1, 1]) {
        const b = mid + s * 3.6;
        const x = alongX ? a : b, z = alongX ? b : a;
        ctx.concrete.box(x - 0.55, 0, z - 0.55, x + 0.55, 0.5, z + 0.55, VH.col(STONE));
        const k = (i + (s > 0 ? 1 : 0) + rng.int(0, 2)) % 3;
        if (k === 0) ctx.hedge.cylinder(x, 0.5, z, 0.6, 0.04, 2.3, 10, VH.col(BOX), false);
        else if (k === 1) {
          ctx.prop.box(x - 0.06, 0.5, z - 0.06, x + 0.06, 1.3, z + 0.06, VH.col(0x5a4632));
          VH.CountryKit.blob(ctx.hedge, x, 1.75, z, 0.65, 0.6, 0.65, BOX);
        } else {
          for (let j = 0; j < 3; j++) VH.CountryKit.blob(ctx.hedge, x, 0.9 + j * 0.75, z, 0.55 - j * 0.12, 0.38, 0.55 - j * 0.12, BOX);
        }
        world.physics.addBox(x - 0.55, 0, z - 0.55, x + 0.55, 0.5, z + 0.55, 'stone', F().ALL);
        VH.SouthKit.disc(world, x, z, 0.6, 0.5, 2.8, 'hedge', F().ALL);
      }
    }
    return [r.x0, r.z0, r.x1, r.z1, '#4f7f42'];
  }

  /** A statue on a plinth (kind 0 a robed figure, 1 an urn, 2 a stone disc, 3 an obelisk), facing yaw. */
  function statue(world, x, z, yaw, kind) {
    const ctx = world.ctxAt(x, z);
    const st = VH.col(STONE);
    ctx.concrete.box(x - 0.7, 0, z - 0.7, x + 0.7, 1.2, z + 0.7, VH.col(0xd8d0c0));
    ctx.concrete.box(x - 0.8, 1.2, z - 0.8, x + 0.8, 1.32, z + 0.8, st);
    let top = 1.32;
    if (kind === 0) {
      ctx.prop.cylinder(x, 1.32, z, 0.42, 0.28, 1.3, 10, st, false);
      ctx.prop.box(x - 0.3, 2.6, z - 0.18, x + 0.3, 3.05, z + 0.18, st);
      VH.CountryKit.blob(ctx.prop, x, 3.25, z, 0.17, 0.2, 0.17, st);
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      VH.WNKit.beam(ctx.prop, x + Math.cos(yaw) * 0.28, 3.0, z - Math.sin(yaw) * 0.28, x + Math.cos(yaw) * 0.45 + fx * 0.3, 3.6, z - Math.sin(yaw) * 0.45 + fz * 0.3, 0.1, st);
      top = 3.6;
    } else if (kind === 1) {
      ctx.prop.cylinder(x, 1.32, z, 0.22, 0.18, 0.3, 12, st, false);
      ctx.prop.cylinder(x, 1.62, z, 0.3, 0.55, 0.45, 12, st, false);
      ctx.prop.cylinder(x, 2.07, z, 0.55, 0.42, 0.4, 12, st, false);
      ctx.prop.cylinder(x, 2.47, z, 0.5, 0.5, 0.1, 12, st, true);
      top = 2.57;
    } else if (kind === 2) {
      VH.CountryKit.wheel(ctx.prop, x, 2.4, z, 1.0, 0.25, yaw, STONE);
      ctx.prop.box(x - 0.12, 1.32, z - 0.12, x + 0.12, 1.6, z + 0.12, st);
      top = 3.4;
    } else {
      ctx.prop.cylinder(x, 1.32, z, 0.45, 0.12, 2.8, 4, st, true);
      top = 4.1;
    }
    world.physics.addBox(x - 0.8, 0, z - 0.8, x + 0.8, 1.32, z + 0.8, 'stone', F().ALL);
    world.physics.addBox(x - 0.45, 1.32, z - 0.45, x + 0.45, top, z + 0.45, 'stone', F().ALL);
  }

  /** A row of statues down a gravel walk over r. */
  function statueWalk(world, r, rng) {
    const alongX = r.x1 - r.x0 >= r.z1 - r.z0;
    const mid = alongX ? (r.z0 + r.z1) / 2 : (r.x0 + r.x1) / 2;
    if (alongX) GK().ground(world, r.x0, mid - 1.5, r.x1, mid + 1.5, 'gravel');
    else GK().ground(world, mid - 1.5, r.z0, mid + 1.5, r.z1, 'gravel');
    const len = alongX ? r.x1 - r.x0 : r.z1 - r.z0;
    const n = Math.max(2, Math.floor(len / 7));
    for (let i = 0; i < n; i++) {
      const a = (alongX ? r.x0 : r.z0) + ((i + 0.5) * len) / n;
      for (const s of [-1, 1]) {
        const b = mid + s * 3.4;
        statue(world, alongX ? a : b, alongX ? b : a, alongX ? (s > 0 ? Math.PI : 0) : (s > 0 ? -Math.PI / 2 : Math.PI / 2), (i + (s > 0 ? 2 : 0) + rng.int(0, 1)) % 4);
      }
    }
    return [r.x0, r.z0, r.x1, r.z1, '#c8c0a8'];
  }

  /** A rose pergola over a walk (posts, beams, roses on top), a summerhouse at its far end. */
  function pergola(world, r, alongX) {
    const ctx = world.ctxAt((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2);
    const wood = VH.col(0xf1ece0);
    const len = alongX ? r.x1 - r.x0 : r.z1 - r.z0;
    const pl = Math.max(9, len - 10);
    const a0 = alongX ? r.x0 : r.z0;
    const mid = alongX ? (r.z0 + r.z1) / 2 : (r.x0 + r.x1) / 2;
    if (alongX) GK().ground(world, a0, mid - 1.6, a0 + pl, mid + 1.6, 'gravel');
    else GK().ground(world, mid - 1.6, a0, mid + 1.6, a0 + pl, 'gravel');
    const P = (a, b) => (alongX ? [a, b] : [b, a]);
    for (let a = a0 + 0.3; a <= a0 + pl - 0.2; a += 3) {
      for (const s of [-1, 1]) {
        const [px, pz] = P(a, mid + s * 1.8);
        ctx.prop.box(px - 0.11, 0, pz - 0.11, px + 0.11, 2.6, pz + 0.11, wood);
        world.physics.addBox(px - 0.12, 0, pz - 0.12, px + 0.12, 2.6, pz + 0.12, 'wood', F().SOLID | F().SHOTS);
      }
      const [b0x, b0z] = P(a - 0.08, mid - 2.2);
      const [b1x, b1z] = P(a + 0.08, mid + 2.2);
      ctx.prop.box(Math.min(b0x, b1x), 2.6, Math.min(b0z, b1z), Math.max(b0x, b1x), 2.78, Math.max(b0z, b1z), wood, { bottom: true });
    }
    for (const s of [-1, 1]) {
      const [l0x, l0z] = P(a0, mid + s * 1.8 - 0.1);
      const [l1x, l1z] = P(a0 + pl, mid + s * 1.8 + 0.1);
      ctx.prop.box(Math.min(l0x, l1x), 2.78, Math.min(l0z, l1z), Math.max(l0x, l1x), 2.92, Math.max(l0z, l1z), wood, { bottom: true });
      const [r0x, r0z] = P(a0, mid + s * 1.8 - 0.45);
      const [r1x, r1z] = P(a0 + pl, mid + s * 1.8 + 0.45);
      ctx.hedge.box(Math.min(r0x, r1x), 2.92, Math.min(r0z, r1z), Math.max(r0x, r1x), 3.3, Math.max(r0z, r1z), VH.col(0x3c6a30), { bottom: true });
      for (let a = a0 + 1; a < a0 + pl; a += 1.4) {
        const [fx, fz] = P(a, mid + s * 1.8 + ((a * 7) % 3 - 1) * 0.25);
        ctx.detail.box(fx - 0.12, 3.28, fz - 0.12, fx + 0.12, 3.38, fz + 0.12, VH.col(a % 2.8 < 1.4 ? 0xe86a8a : 0xf4f0f0));
      }
    }
    // Benches under it, either side of the walk, facing in.
    for (const s of [-1, 1]) {
      const [bx, bz] = P(a0 + pl / 2, mid + s * 1.25);
      world.addProp('bench', bx, 0, bz, alongX ? (s > 0 ? Math.PI : 0) : (s > 0 ? -Math.PI / 2 : Math.PI / 2), 1);
    }
    // The summerhouse beyond the walk's end.
    const [sx, sz] = P(a0 + pl + 4.6, mid);
    summerhouse(world, sx, sz, 3.4, alongX ? -Math.PI / 2 : Math.PI);
    return [r.x0, r.z0, r.x1, r.z1, '#b8b0a0'];
  }

  /** An eight-sided summerhouse of radius r, its open side facing yaw: a raised floor, posts, low rails, a roof. */
  function summerhouse(world, cx, cz, r, yaw) {
    const ctx = world.ctxAt(cx, cz);
    const white = VH.col(0xf4f2ec);
    ctx.concrete.cylinder(cx, 0, cz, r + 0.3, r + 0.3, 0.3, 8, VH.col(STONE), true);
    VH.SouthKit.disc(world, cx, cz, r + 0.2, 0, 0.3, 'stone', F().ALL);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = cx + Math.cos(a) * r, pz = cz + Math.sin(a) * r;
      ctx.prop.box(px - 0.1, 0.3, pz - 0.1, px + 0.1, 2.9, pz + 0.1, white);
      world.physics.addBox(px - 0.12, 0, pz - 0.12, px + 0.12, 2.9, pz + 0.12, 'wood', F().SOLID | F().SHOTS);
      // A rail between this post and the next, except on the open side.
      const b = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8;
      const mid = (a + b) / 2;
      const facing = Math.cos(mid - (Math.PI / 2 - yaw));
      if (facing > 0.85) continue;
      const mx = cx + Math.cos(mid) * r * 0.93, mz = cz + Math.sin(mid) * r * 0.93;
      const half = r * Math.sin(Math.PI / 8);
      const ry = Math.PI / 2 - mid;
      ctx.prop.orientedBox(mx, mz, half, 0.05, ry, 0.95, 1.05, white);
      ctx.prop.orientedBox(mx, mz, half, 0.02, ry, 0.3, 0.95, VH.col(0xe0dcd2));
      world.physics.addOrientedBox(mx, mz, half, 0.08, ry, 0, 1.05, 'wood', F().SOLID | F().SHOTS);
    }
    ctx.prop.cylinder(cx, 2.9, cz, r + 0.5, r + 0.5, 0.15, 8, VH.col(0x6a8a8a), false);
    ctx.prop.cylinder(cx, 3.05, cz, r + 0.5, 0.15, 1.7, 8, VH.col(0x6a8a8a), true);
    ctx.prop.cylinder(cx, 2.89, cz, r + 0.5, r + 0.5, 0.01, 8, VH.col(0xf4f2ec), false);
    VH.SouthKit.capUnder(ctx.prop, cx, 2.9, cz, r + 0.5, 8, VH.col(0xf4f2ec));
    world.physics.addBox(cx - r - 0.5, 2.9, cz - r - 0.5, cx + r + 0.5, 3.4, cz + r + 0.5, 'wood', F().ALL);
    ctx.prop.cylinder(cx, 4.75, cz, 0.06, 0.02, 0.6, 6, VH.col(0xc9a45c), true);
    // A round bench inside, along the back.
    const bx = cx - Math.sin(yaw) * (r - 0.9), bz = cz - Math.cos(yaw) * (r - 0.9);
    ctx.prop.orientedBox(bx, bz, 1.2, 0.25, yaw, 0.3, 0.75, VH.col(0x8a6a48));
    world.physics.addOrientedBox(bx, bz, 1.2, 0.25, yaw, 0, 0.75, 'wood', F().ALL);
  }

  /** A putting green over r: smooth turf, three holes with flags, a bench. */
  function putting(world, r, rng) {
    GK().ground(world, r.x0, r.z0, r.x1, r.z1, 'turf', 0.016);
    const ctx = world.ctxAt((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2);
    for (let i = 0; i < 3; i++) {
      const x = r.x0 + 3 + rng.range(0, r.x1 - r.x0 - 6);
      const z = r.z0 + 3 + rng.range(0, r.z1 - r.z0 - 6);
      ctx.marks.topRect(x - 0.11, z - 0.11, x + 0.11, z + 0.11, 0.03, VH.col(0x101010));
      ctx.prop.box(x - 0.02, 0, z - 0.02, x + 0.02, 1.9, z + 0.02, VH.col(0xf4f4ef));
      ctx.prop.box(x + 0.02, 1.5, z - 0.01, x + 0.6, 1.88, z + 0.01, VH.col([0xd8262e, 0xf0c040, 0x2a55a8][i]));
      world.physics.addBox(x - 0.04, 0, z - 0.04, x + 0.04, 1.9, z + 0.04, 'pole', F().SOLID);
      world.physics.addBox(x, 1.5, z - 0.03, x + 0.6, 1.88, z + 0.03, 'flag', F().SOLID);
    }
    world.addProp('bench', r.x0 + 1.2, 0, (r.z0 + r.z1) / 2, Math.PI / 2, 1);
    return [r.x0, r.z0, r.x1, r.z1, '#6abf6a'];
  }

  /** A hedge maze n x n cells of 2 m at (x0, z0), a way in on one side, a statue in the middle (a random perfect maze). */
  function hedgeMaze(world, x0, z0, n, rng, entrySide) {
    const C = 2;
    const ctx = world.ctxAt(x0 + (n * C) / 2, z0 + (n * C) / 2);
    GK().ground(world, x0, z0, x0 + n * C, z0 + n * C, 'gravel');
    // walls: h[i][j] the wall south of cell (i, j) (between rows j and j+1), v[i][j] east of cell (i, j).
    const H = [], V = [];
    for (let i = 0; i < n; i++) {
      H.push(new Array(n).fill(true));
      V.push(new Array(n).fill(true));
    }
    const seen = new Set();
    const stack = [[0, 0]];
    seen.add('0,0');
    while (stack.length) {
      const [i, j] = stack[stack.length - 1];
      const next = [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n && !seen.has(a + ',' + b));
      if (!next.length) {
        stack.pop();
        continue;
      }
      const [a, b] = next[rng.int(0, next.length - 1)];
      if (a !== i) V[Math.min(a, i)][j] = false;
      else H[i][Math.min(b, j)] = false;
      seen.add(a + ',' + b);
      stack.push([a, b]);
    }
    // The middle 2 x 2 cells open (a little court with a statue).
    const m = Math.floor(n / 2) - 1;
    V[m][m] = V[m][m + 1] = H[m][m] = H[m + 1][m] = false;
    const t = 0.6, h = 1.9;
    const wall = (ax, az, bx, bz) => {
      const xa = Math.min(ax, bx) - t / 2, xb = Math.max(ax, bx) + t / 2, za = Math.min(az, bz) - t / 2, zb = Math.max(az, bz) + t / 2;
      ctx.hedge.box(xa, 0, za, xb, h, zb, VH.col(0x2f5a2a));
      world.physics.addBox(xa, 0, za, xb, h, zb, 'hedge', F().ALL);
    };
    // The outer walls (a gap in the middle of the entry side).
    const e = Math.floor(n / 2);
    for (let k = 0; k < n; k++) {
      if (!(entrySide === 'z0' && k === e)) wall(x0 + k * C, z0, x0 + (k + 1) * C, z0);
      if (!(entrySide === 'z1' && k === e)) wall(x0 + k * C, z0 + n * C, x0 + (k + 1) * C, z0 + n * C);
      if (!(entrySide === 'x0' && k === e)) wall(x0, z0 + k * C, x0, z0 + (k + 1) * C);
      if (!(entrySide === 'x1' && k === e)) wall(x0 + n * C, z0 + k * C, x0 + n * C, z0 + (k + 1) * C);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if (i < n - 1 && V[i][j]) wall(x0 + (i + 1) * C, z0 + j * C, x0 + (i + 1) * C, z0 + (j + 1) * C);
      if (j < n - 1 && H[i][j]) wall(x0 + i * C, z0 + (j + 1) * C, x0 + (i + 1) * C, z0 + (j + 1) * C);
    }
    statue(world, x0 + (m + 1) * C, z0 + (m + 1) * C, 0, 2);
    return [x0, z0, x0 + n * C, z0 + n * C, '#2f5a2a'];
  }

  /** Loungers and parasols on the far side of a pool (the side away from the house: dir -1 is -x of the pool). */
  function poolside(world, px, gz, pd, pw, dir) {
    const ctx = world.ctxAt(px, gz);
    const x = px + dir * (pd / 2 + 2.7);
    const n = Math.max(2, Math.floor(pw / 3));
    for (let i = 0; i < n; i++) {
      const z = gz - pw / 2 + 1.5 + (i * (pw - 3)) / Math.max(1, n - 1);
      ctx.detail.box(x - 1.0, 0.25, z - 0.35, x + 1.0, 0.38, z + 0.35, VH.col(0xf4f2ec));
      const bx = x + dir * 0.75;
      ctx.detail.box(bx - 0.25, 0.38, z - 0.35, bx + 0.25, 0.85, z + 0.35, VH.col(0xf4f2ec));
      ctx.detail.box(x - 0.9, 0.38, z - 0.3, x + 0.9, 0.44, z + 0.3, VH.col(0x2f7f86));
      world.physics.addBox(x - 1.0, 0, z - 0.35, x + 1.0, 0.85, z + 0.35, 'wood', F().ALL);
      if (i % 2 === 0 && i + 1 < n) {
        const pz = z + (pw - 3) / Math.max(1, n - 1) / 2;
        const qx = x + dir * 1.6;
        ctx.prop.box(qx - 0.04, 0, pz - 0.04, qx + 0.04, 2.5, pz + 0.04, VH.col(0xf4f2ec));
        ctx.prop.cylinder(qx, 2.1, pz, 1.6, 0.08, 0.5, 8, VH.col(0xf0e8d0), true);
        VH.SouthKit.capUnder(ctx.prop, qx, 2.1, pz, 1.6, 8, VH.col(0xe0d8c0));
        world.physics.addBox(qx - 0.06, 0, pz - 0.06, qx + 0.06, 2.5, pz + 0.06, 'pole', F().SOLID | F().SHOTS);
      }
    }
  }

  /**
   * One mansion's gardens. g = { lot (the house), px, pw, pd, gz, dx0, dx1, isVoss, index, fountains }.
   * Zones: the front lawns either side of the drive (between the palms and the gate wall), the side
   * gardens beside the house (from the far wall to the palms) and the pool's far side.
   */
  function gardens(world, L, g) {
    const rng = new VH.RNG('crestline-gardens-' + L.x0 + ',' + L.z0);
    const gateE = L.gate === 'e';
    const lot = g.lot;
    const inX0 = L.x0 + 0.4, inX1 = L.x1 - 0.4, inZ0 = L.z0 + 0.4, inZ1 = L.z1 - 0.4;
    const out = [];
    // Striped lawns over the whole lot (the house, the drive and the pool are drawn over them).
    for (let z = inZ0, k = 0; z < inZ1 - 0.01; z += 4, k++) GK().ground(world, inX0, z, inX1, Math.min(inZ1, z + 4), k % 2 ? 'lawn' : 'lawn2', 0.006);
    // Keep-outs: the palm line, the helipad and the fountain court (Voss).
    const palmX = (L.x0 + L.x1) / 2 + (gateE ? 12 : -12);
    const keepOut = [];
    if (g.isVoss) {
      const hpX = gateE ? L.x0 + 18 : L.x1 - 18;
      keepOut.push([hpX - 12, L.z0 + 18, hpX + 12, L.z0 + 42]);
      const fx = (g.dx0 + g.dx1) / 2;
      keepOut.push([fx - 8, g.gz + 28, fx + 8, g.gz + 44]);
    }
    const clear = (x0, z0, x1, z1) => keepOut.every((k) => x1 <= k[0] || x0 >= k[2] || z1 <= k[1] || z0 >= k[3]);
    // The zones.
    const front = gateE ? [palmX + 2, L.x1 - 1.6] : [L.x0 + 1.6, palmX - 2];
    const side = gateE ? [L.x0 + 1.6, palmX - 2] : [palmX + 2, L.x1 - 1.6];
    const zA = [L.z0 + 1.6, g.gz - 5.8];
    const zB = [g.gz + 5.8, L.z1 - 1.6];
    const sideA = [L.z0 + 1.6, lot.minZ - 2.5];
    const sideB = [lot.maxZ + 2.5, L.z1 - 1.6];
    const i = g.index;
    // Place a list of features one after another along a zone's long side; each one is skipped if it won't fit.
    const place = (x0, x1, z0, z1, feats) => {
      const alongX = x1 - x0 >= z1 - z0;
      let a = alongX ? x0 : z0;
      const aEnd = alongX ? x1 : z1;
      const b0 = alongX ? z0 : x0, b1 = alongX ? z1 : x1;
      for (const f of feats) {
        const la = f.w; // the feature's length along the zone
        const lb = f.d; // and across it
        if (a + la > aEnd || lb > b1 - b0) continue;
        const c = (b0 + b1) / 2;
        const rx0 = alongX ? a : c - lb / 2, rx1 = alongX ? a + la : c + lb / 2;
        const rz0 = alongX ? c - lb / 2 : a, rz1 = alongX ? c + lb / 2 : a + la;
        if (!clear(rx0, rz0, rx1, rz1)) {
          a += la + 3;
          continue;
        }
        out.push(f.make({ x0: rx0, z0: rz0, x1: rx1, z1: rz1 }, alongX));
        a += la + 4;
      }
    };
    const F_ = {
      tennis: { w: 36, d: 18, make: (r, ax) => tennisCourt(world, r, ax, ax ? (gateE ? 'x1' : 'x0') : 'z0') },
      parterre: { w: 20, d: 20, make: (r) => parterre(world, (r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, 20, rng, g.fountains) },
      putting: { w: 24, d: 15, make: (r) => putting(world, r, rng) },
      topiary: { w: 20, d: 11, make: (r) => topiary(world, r, rng) },
      statues: { w: 22, d: 10, make: (r) => statueWalk(world, r, rng) },
      maze: { w: 18.6, d: 18.6, make: (r) => hedgeMaze(world, r.x0 + 0.3, r.z0 + 0.3, 9, rng, gateE ? 'x1' : 'x0') },
      pergola: { w: 26, d: 9, make: (r, ax) => pergola(world, r, ax) },
    };
    const frontSets = [['tennis'], ['parterre'], ['putting', 'statues'], ['statues', 'topiary']];
    const frontSetsB = [['topiary', 'statues'], ['putting'], ['tennis'], ['parterre']];
    const sideSets = [['maze', 'pergola', 'topiary'], ['pergola', 'statues', 'parterre'], ['topiary', 'parterre', 'maze']];
    const sideSetsB = [['pergola', 'parterre', 'statues'], ['maze', 'topiary', 'pergola'], ['statues', 'pergola', 'topiary']];
    const pick = (names) => names.map((n) => F_[n]);
    if (g.isVoss) {
      place(front[0], front[1], zA[0], zA[1], pick(['tennis', 'statues']));
      place(front[0], front[1], zB[0], zB[1], pick(['parterre', 'topiary', 'putting']));
      // (Side A has the helipad at its far end: the features keep to the house's half, and a row beyond the pad.)
      place(gateE ? L.x0 + 32 : palmX + 2, gateE ? palmX - 2 : L.x1 - 32, sideA[0], sideA[1], pick(['maze', 'pergola', 'statues', 'topiary', 'parterre']));
      place(gateE ? L.x0 + 1.6 : L.x1 - 30, gateE ? L.x0 + 30 : L.x1 - 1.6, L.z0 + 46, sideA[1], pick(['topiary', 'statues', 'putting']));
      place(side[0], side[1], sideB[0], sideB[1], pick(['pergola', 'parterre', 'maze', 'topiary']));
    } else {
      place(front[0], front[1], zA[0], zA[1], pick(frontSets[i % 4]));
      place(front[0], front[1], zB[0], zB[1], pick(frontSetsB[i % 4]));
      place(side[0], side[1], sideA[0], sideA[1], pick(sideSets[i % 3]));
      place(side[0], side[1], sideB[0], sideB[1], pick(sideSetsB[i % 3]));
    }
    poolside(world, g.px, g.gz, g.pd, g.pw, gateE ? -1 : 1);
    // A stone terrace round the pool (under its surround).
    world.ctxAt(g.px, g.gz).plazaTop.topRect(g.px - g.pd / 2 - 4.5, g.gz - g.pw / 2 - 3.5, g.px + g.pd / 2 + 4.5, g.gz + g.pw / 2 + 3.5, 0.03, VH.col(0xe8e0d0), 4);
    return out;
  }

  /** The pools' water behind the houses: one mesh for the whole estate, like the fountains' (one draw call, not one a pool). */
  function estatePools(world, list) {
    if (!list.length) return;
    const pos = [], idx = [];
    for (const p of list) {
      const base = pos.length / 3;
      pos.push(p.x - p.hx, 0.24, p.z - p.hz, p.x + p.hx, 0.24, p.z - p.hz, p.x + p.hx, 0.24, p.z + p.hz, p.x - p.hx, 0.24, p.z + p.hz);
      idx.push(base + 3, base + 2, base + 1, base + 3, base + 1, base);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const nor = new Float32Array(pos.length);
    for (let k = 1; k < nor.length; k += 3) nor[k] = 1;
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, world.materials.fountainWater || world.materials.water);
    mesh.name = 'estate pools water';
    world.root.add(mesh);
  }

  /** The gardens' fountains' water: one mesh for the whole estate. */
  function gardenFountains(world, list) {
    if (!list.length) return;
    const pos = [], idx = [];
    for (const f of list) {
      const base = pos.length / 3;
      const n = 20;
      pos.push(f.x, f.y, f.z);
      for (let k = 0; k <= n; k++) {
        const a = (k / n) * Math.PI * 2;
        pos.push(f.x + Math.cos(a) * f.r, f.y, f.z + Math.sin(a) * f.r);
      }
      for (let k = 0; k < n; k++) idx.push(base, base + k + 2, base + k + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const nor = new Float32Array(pos.length);
    for (let k = 1; k < nor.length; k += 3) nor[k] = 1;
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    const uv = new Float32Array((pos.length / 3) * 2);
    for (let k = 0; k < pos.length / 3; k++) {
      uv[k * 2] = pos[k * 3] / 6;
      uv[k * 2 + 1] = pos[k * 3 + 2] / 6;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, world.materials.fountainWater || world.materials.water);
    mesh.name = 'garden fountains water';
    world.root.add(mesh);
  }

  VH.Docks = {
    build: buildDocks,
    registerPlaces(docks, places) {
      for (const s of docks.spots) places.extra.saltmarsh.push(Object.assign({ y: s.y }, s));
      // Fixed ids the story can rely on.
      const byName = (n) => docks.spots.find((s) => s.name === n);
      const add = (id, n, name) => {
        const s = byName(n);
        if (s) places.add(id, { name: name || s.name, x: s.x, z: s.z, yaw: s.yaw, kind: 'dock', district: 'saltmarsh' });
        if (s) s.used = true;
      };
      add('pier9_gate', 'Pier 9 gate', 'Pier 9 Transfer Yard');
      add('bay_14', 'Bay 14', 'Bay 14');
      add('container_maze', 'The container maze');
      add('the_quay', 'The quay');
      add('freighter_berth', 'Freighter berth', 'The Esperanza');
      add('fish_market', 'Fish market', 'Saltmarsh Fish Market');
      add('boatworks', 'Boatworks', 'Saltmarsh Boatworks');
      add('quay_end', 'The end of the quay');
    },
  };

  // 4.0: the gardens on the map (courts, formal gardens, mazes ...).
  VH.MapPainters = VH.MapPainters || [];
  VH.MapPainters.push((g, layout, o) => {
    for (const [x0, z0, x1, z1, col] of layout.estateGardens || []) {
      g.fillStyle = col;
      o.R(x0, z0, x1, z1);
    }
  });

  VH.Estates = {
    build: buildEstates,
    registerPlaces(estates, places) {
      for (const s of estates.spots) if (!s.voss) places.extra.crestline.push(Object.assign({}, s));
      const vossGate = estates.spots.find((s) => s.name === 'The Voss estate gate');
      const find = (n) => estates.spots.find((s) => s.name === n);
      const add = (id, s, name) => {
        if (!s) return;
        s.used = true;
        places.add(id, { name: name || s.name, x: s.x, z: s.z, yaw: s.yaw, kind: 'mansion', district: 'crestline' });
      };
      add('voss_estate', vossGate, 'The Voss Estate');
      add('voss_forecourt', find('The Voss forecourt'));
      add('voss_pool', find('The infinity pool'), 'The infinity pool');
      add('voss_helipad', find('The helipad'));
      add('voss_fountain', find('The fountain court'));
    },
  };
})();
