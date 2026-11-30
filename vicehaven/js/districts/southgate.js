/*
 * districts/southgate.js — Southgate's landmarks (VICEHAVEN 4.0, FILL-TOWN):
 * buses, bargains and the big screen.
 *
 *   southgate_retail   Southgate Retail Park on Westgate Parkway: five big
 *                      stores in a row (Homestead with its garden centre,
 *                      Voltbox, the Freshfields supermarket, Kitbag and Paws
 *                      & Claws), each with a lit sign and a front you walk
 *                      into (Freshfields has its tills, aisles, bakery and
 *                      café), the big car park with its bays, trolley
 *                      shelters and lamp columns, the service yard behind,
 *                      the Bean There drive-through, the EV hub and the
 *                      recycling bank; the 'Estate lawn' and 'The long field'
 *                      stunt ramps keep their run-ups and landings along the
 *                      shop-front aisle
 *
 * Static parts are merged into the chunk builders (VH.WNKit, VH.CountryKit,
 * VH.SouthKit, VH.TownKit) like gateway.js and lantern.js. The shared parts
 * for this file and palomacove.js are VH.SGKit (below): walk-in rooms of any
 * size, boards painted into one texture per chunk (one draw call for all the
 * small signs of a chunk), trolleys, lamp columns.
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
  const D = 'southgate';

  // ------------------------------------------------------------- the kit
  /** Split [a0, a1] round the gaps [[g0, g1], ...] (keeps pieces longer than 5 cm). */
  function cut(a0, a1, gaps) {
    let out = [[a0, a1]];
    for (const [g0, g1] of gaps || []) {
      const next = [];
      for (const [p, q] of out) {
        if (g1 <= p || g0 >= q) next.push([p, q]);
        else {
          if (g0 > p) next.push([p, g0]);
          if (g1 < q) next.push([g1, q]);
        }
      }
      out = next;
    }
    return out.filter(([p, q]) => q - p > 0.05);
  }

  /**
   * A room you walk into, any size: walls round r with doorways and glazed
   * runs, a flat roof, a ceiling, a floor and strip lights. The outside of
   * the walls draws on o.outer ('b' by default), the inside on the interior
   * surface (lit like the street, never in the roof's shadow).
   * r = { x0, z0, x1, z1 }; o = { y0, h (eaves), ceil (the inner ceiling's
   * height above y0, default h), t (wall), wall, lining, roof (hex, or false:
   * the caller roofs it), floor (hex | false), doors: [{ side, at, w, h }],
   * glass: [{ side, a0, a1, top }] (a0..a1 along the side, glass up to top),
   * lights (spacing in m, 0 for none), skip: { n|s|e|w } (a side drawn by
   * the caller) }. Returns the ctx.
   */
  function room(world, r, o) {
    o = o || {};
    const ctx = world.ctxAt((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2);
    const y0 = o.y0 === undefined ? KERB : o.y0;
    const h = o.h || 3.2, t = o.t || 0.25, ceil = Math.min(h, o.ceil || h);
    const wall = VH.col(o.wall || 0xe8e4da), lining = VH.col(o.lining || 0xf2efe8);
    const outer = ctx[o.outer || 'b'];
    const trim = VH.col(o.trim || 0x3a3f45);
    const glassC = VH.col(o.glassHex || 0xa8d4e8, 0.55);
    const sides = {
      n: { alongX: true, c0: r.z0, c1: r.z0 + t, a0: r.x0, a1: r.x1, inner: 1 },
      s: { alongX: true, c0: r.z1 - t, c1: r.z1, a0: r.x0, a1: r.x1, inner: -1 },
      w: { alongX: false, c0: r.x0, c1: r.x0 + t, a0: r.z0, a1: r.z1, inner: 1 },
      e: { alongX: false, c0: r.x1 - t, c1: r.x1, a0: r.z0, a1: r.z1, inner: -1 },
    };
    const B = (S0, a, b, c0, c1, ya, yb) => (S0.alongX ? [a, ya, c0, b, yb, c1] : [c0, ya, a, c1, yb, b]);
    for (const k of Object.keys(sides)) {
      if (o.skip && o.skip[k]) continue;
      const S0 = sides[k];
      const doors = (o.doors || []).filter((d) => d.side === k).map((d) => [d.at - d.w / 2, d.at + d.w / 2, d.h || 2.3]);
      const glass = (o.glass || []).filter((g) => g.side === k);
      const gaps = doors.map((d) => [d[0], d[1]]).concat(glass.map((g) => [g.a0, g.a1]));
      // The inner lining: a skin 3 cm inside the wall's inner face.
      const li0 = S0.inner > 0 ? S0.c1 : S0.c0 - 0.03, li1 = S0.inner > 0 ? S0.c1 + 0.03 : S0.c0;
      const solidRun = (a, b, ya, yb) => {
        outer.box(...B(S0, a, b, S0.c0, S0.c1, ya, yb), wall, ya > y0 + 0.4 ? { bottom: true } : undefined);
        if (ya < y0 + ceil) ctx.interior.box(...B(S0, a, b, li0, li1, ya, Math.min(yb, y0 + ceil)), lining, ya > y0 + 0.4 ? { bottom: true } : undefined);
        const bx = B(S0, a, b, Math.min(S0.c0, li0), Math.max(S0.c1, li1), ya <= y0 + 0.01 ? 0 : ya, yb);
        world.physics.addBox(bx[0], bx[1], bx[2], bx[3], bx[4], bx[5], o.tag || 'building', F().ALL);
      };
      for (const [a, b] of cut(S0.a0, S0.a1, gaps)) solidRun(a, b, y0, y0 + h);
      // Doorways: the lintel over each, a frame round it.
      for (const [a, b, dh] of doors) {
        if (dh < h) solidRun(a, b, y0 + dh, y0 + h);
        for (const p of [a, b]) ctx.prop.box(...B(S0, p - 0.06, p + 0.06, S0.c0 - 0.03, S0.c1 + 0.03, y0, y0 + dh), trim); // solidity: passable (the door frame, against the wall's end)
      }
      // Glazed runs (cut round any doorway in them): a plinth, the glass with mullions, the wall above.
      for (const g of glass) {
        const top = g.top || Math.min(h, 3.0);
        for (const [a, b] of cut(g.a0, g.a1, doors.map((d) => [d[0], d[1]]))) {
          solidRun(a, b, y0, y0 + 0.35);
          if (top < h) solidRun(a, b, y0 + top, y0 + h);
          const mid = (S0.c0 + S0.c1) / 2;
          ctx.screen.box(...B(S0, a, b, mid - 0.03, mid + 0.03, y0 + 0.35, y0 + top), glassC);
          const n = Math.max(1, Math.round((b - a) / 1.6));
          for (let i = 0; i <= n; i++) {
            const p = a + ((b - a) * i) / n;
            ctx.prop.box(...B(S0, p - 0.05, p + 0.05, mid - 0.06, mid + 0.06, y0 + 0.35, y0 + top), trim);
          }
          ctx.prop.box(...B(S0, a, b, mid - 0.07, mid + 0.07, y0 + top - 0.08, y0 + top), trim, { bottom: true });
          const bx = B(S0, a, b, mid - 0.08, mid + 0.08, y0 + 0.35, y0 + top);
          world.physics.addBox(bx[0], bx[1], bx[2], bx[3], bx[4], bx[5], 'glass', F().ALL);
        }
      }
    }
    // The roof, the ceiling, the floor, the lights.
    if (o.roof !== false) {
      ctx.prop.box(r.x0 - 0.2, y0 + h, r.z0 - 0.2, r.x1 + 0.2, y0 + h + 0.3, r.z1 + 0.2, VH.col(o.roof || 0x6a6e74), { bottom: true });
      world.physics.addBox(r.x0 - 0.2, y0 + h, r.z0 - 0.2, r.x1 + 0.2, y0 + h + 0.3, r.z1 + 0.2, 'building', F().ALL);
    }
    if (ceil < h) {
      ctx.interior.box(r.x0 + t, y0 + ceil, r.z0 + t, r.x1 - t, y0 + ceil + 0.05, r.z1 - t, VH.col(o.ceilHex || 0xf4f2ec), { bottom: true });
      world.physics.addBox(r.x0 + t, y0 + ceil, r.z0 + t, r.x1 - t, y0 + h, r.z1 - t, 'building', F().ALL);
    } else if (o.roof !== false) {
      ctx.interior.box(r.x0 + t, y0 + h - 0.04, r.z0 + t, r.x1 - t, y0 + h, r.z1 - t, VH.col(o.ceilHex || 0xf4f2ec), { bottom: true });
    }
    if (o.floor !== false) ctx.interior.topRect(r.x0 + t, r.z0 + t, r.x1 - t, r.z1 - t, y0 + 0.05, VH.col(o.floor || 0xc8c4bc));
    const step = o.lights === undefined ? 4 : o.lights;
    if (step) {
      const alongX = r.x1 - r.x0 >= r.z1 - r.z0;
      const L0 = alongX ? r.x0 : r.z0, L1 = alongX ? r.x1 : r.z1;
      const n = Math.max(1, Math.floor((L1 - L0 - 2) / step));
      const rows = Math.max(1, Math.round(((alongX ? r.z1 - r.z0 : r.x1 - r.x0) - 2) / 6));
      for (let i = 0; i < n; i++) {
        const a = L0 + 1 + ((L1 - L0 - 2) * (i + 0.5)) / n;
        for (let j = 0; j < rows; j++) {
          const c = (alongX ? r.z0 : r.x0) + ((alongX ? r.z1 - r.z0 : r.x1 - r.x0) * (j + 0.5)) / rows;
          const yl = y0 + ceil - 0.06;
          if (alongX) ctx.screen.box(a - 0.6, yl, c - 0.09, a + 0.6, yl + 0.04, c + 0.09, VH.col(0xfff6e0, 1.3), { bottom: true });
          else ctx.screen.box(c - 0.09, yl, a - 0.6, c + 0.09, yl + 0.04, a + 0.6, VH.col(0xfff6e0, 1.3), { bottom: true });
        }
      }
    }
    return ctx;
  }

  /**
   * Boards: small signs (a stall's name, a poster, a pitch number) painted
   * into one texture per chunk and drawn as one mesh, so a hundred of them
   * cost one draw call. spec as VH.Landmarks.sign ({ x, y, z, yaw, w, h,
   * lines, style, colors }) plus ppm (pixels a metre, default 70), frame
   * (backing board hex, or false), twoSided. Low boards are solid.
   */
  function board(world, spec) {
    (world.sgBoards || (world.sgBoards = [])).push(spec);
    const ctx = world.ctxAt(spec.x, spec.z);
    const low = spec.y - spec.h / 2 - 0.06;
    if (spec.frame !== false) ctx.prop.orientedBox(spec.x, spec.z, spec.w / 2 + 0.05, 0.04, spec.yaw || 0, low, spec.y + spec.h / 2 + 0.06, VH.col(spec.frame || 0x2b2f35));
    if (low < 2.1 && spec.solid !== false) world.physics.addOrientedBox(spec.x, spec.z, spec.w / 2 + 0.06, 0.08, spec.yaw || 0, low, spec.y + spec.h / 2 + 0.06, 'sign', F().SOLID | F().SHOTS);
  }

  /** A board on two posts (a free-standing sign), the posts solid. */
  function postBoard(world, spec) {
    board(world, spec);
    const ctx = world.ctxAt(spec.x, spec.z);
    const yaw = spec.yaw || 0;
    for (const s of [-1, 1]) {
      const px = spec.x + Math.cos(yaw) * s * spec.w * 0.38, pz = spec.z - Math.sin(yaw) * s * spec.w * 0.38;
      ctx.prop.orientedBox(px, pz, 0.07, 0.07, yaw, 0, spec.y - spec.h / 2, VH.col(spec.frame || 0x2b2f35));
      world.physics.addOrientedBox(px, pz, 0.1, 0.1, yaw, -0.2, spec.y - spec.h / 2, 'sign', F().SOLID | F().SHOTS);
    }
  }

  /** Paint every board into its chunk's atlas and add the meshes (once, at the end of a build). */
  function flushBoards(world) {
    const list = world.sgBoards || [];
    world.sgBoards = [];
    if (!list.length || !VH.Signs) return;
    const groups = new Map();
    for (const s of list) {
      const neon = s.style === 'neon' || s.style === 'brand';
      const key = world.chunkAt(s.x, s.z).key + '|' + (neon ? 1 : 0);
      if (!groups.has(key)) groups.set(key, { chunk: world.chunkAt(s.x, s.z), neon, specs: [] });
      groups.get(key).specs.push(s);
    }
    const CW = 2048;
    world.sgBoardMats = world.sgBoardMats || [];
    for (const grp of groups.values()) {
      // Shelf packing, tallest first.
      const items = grp.specs.map((s) => {
        const ppm = s.ppm || 70;
        let w = Math.max(16, Math.round(s.w * ppm)), h = Math.max(8, Math.round(s.h * ppm));
        const k = Math.min(1, (CW - 4) / w, 512 / h);
        w = Math.round(w * k);
        h = Math.round(h * k);
        return { s, w, h };
      }).sort((a, b) => b.h - a.h);
      let x = 0, y = 0, rowH = 0;
      for (const it of items) {
        if (x + it.w + 2 > CW) {
          x = 0;
          y += rowH + 2;
          rowH = 0;
        }
        it.px = x;
        it.py = y;
        x += it.w + 2;
        rowH = Math.max(rowH, it.h);
      }
      const CH = Math.max(16, y + rowH);
      const canvas = document.createElement('canvas');
      canvas.width = CW;
      canvas.height = CH;
      const g = canvas.getContext('2d');
      for (const it of items) {
        const tex = VH.Signs.paint({ w: it.s.w, h: it.s.h, lines: it.s.lines, style: it.s.style, colors: it.s.colors }, 1);
        g.drawImage(tex.image, it.px, it.py, it.w, it.h);
        tex.dispose();
      }
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = world.materials._anisotropy || 4;
      const mat = new THREE.MeshStandardMaterial({
        map, emissiveMap: map, emissive: new THREE.Color(0, 0, 0), roughness: 0.55, metalness: 0,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
      });
      mat.userData.neon = grp.neon;
      world.sgBoardMats.push(mat);
      const pos = [], nor = [], uv = [], idx = [];
      for (const it of items) {
        const s = it.s, yaw = s.yaw || 0;
        const u0 = it.px / CW, u1 = (it.px + it.w) / CW, vT = 1 - it.py / CH, vB = 1 - (it.py + it.h) / CH;
        for (const side of s.twoSided ? [1, -1] : [1]) {
          const fx = Math.sin(yaw) * side, fz = Math.cos(yaw) * side;
          const off = s.frame === false ? 0.004 : 0.045;
          const cx = s.x + fx * off, cz = s.z + fz * off;
          // The board's right (u = 1) as seen from in front.
          const rx = Math.cos(yaw) * side, rz = -Math.sin(yaw) * side;
          const hw = s.w / 2, hh = s.h / 2;
          const base = pos.length / 3;
          pos.push(cx - rx * hw, s.y + hh, cz - rz * hw, cx - rx * hw, s.y - hh, cz - rz * hw, cx + rx * hw, s.y + hh, cz + rz * hw, cx + rx * hw, s.y - hh, cz + rz * hw);
          for (let k = 0; k < 4; k++) nor.push(fx, 0, fz);
          uv.push(u0, vT, u0, vB, u1, vT, u1, vB);
          idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      mesh.name = 'boards ' + grp.chunk.key;
      grp.chunk.group.add(mesh);
    }
  }

  /** The boards glow with the signs at night: hand their materials to the world's list (from a System, after the signs are built). */
  function adoptBoards(world) {
    if (!world || !world.sgBoardMats || !world.signMaterials) return;
    for (const m of world.sgBoardMats) if (!world.signMaterials.includes(m)) world.signMaterials.push(m);
  }

  /** A shopping trolley facing yaw (a wire basket on a frame, four castors), solid to the handle. */
  function trolley(world, x, z, yaw, hex) {
    const ctx = world.ctxAt(x, z);
    const fr = C().frame(x, z, yaw);
    const wire = VH.col(0xb8bec4), plastic = VH.col(hex || 0x2a7a3a);
    const ob = (f, r, hf, hr, y0, y1, c) => {
      const [px, pz] = fr(f, r);
      ctx.detail.orientedBox(px, pz, hr, hf, yaw, KERB + y0, KERB + y1, c);
    };
    ob(0.05, 0, 0.42, 0.27, 0.5, 0.52, wire); // the basket's floor
    for (const s of [-1, 1]) ob(0.05, s * 0.27, 0.42, 0.01, 0.52, 0.95, wire); // the sides
    ob(0.47, 0, 0.01, 0.25, 0.52, 0.9, wire); // the nose
    ob(-0.37, 0, 0.01, 0.27, 0.55, 0.98, wire); // the back (the flap)
    ob(-0.5, 0, 0.025, 0.28, 0.98, 1.03, plastic); // the handle
    ob(0.05, 0, 0.45, 0.03, 0.12, 0.16, wire); // the frame
    for (const f of [-0.35, 0.42]) for (const s of [-1, 1]) ob(f, s * 0.22, 0.04, 0.02, 0.0, 0.14, VH.col(0x2a2d31));
    world.physics.addOrientedBox(x, z, 0.3, 0.52, yaw, 0, KERB + 1.03, 'metal', F().SOLID | F().SHOTS);
  }

  /** A line of trolleys nested in a row along yaw (n of them, 0.32 m apart), one collider. */
  function trolleyLine(world, x, z, yaw, n, hex) {
    const ctx = world.ctxAt(x, z);
    const fr = C().frame(x, z, yaw);
    const wire = VH.col(0xb8bec4), plastic = VH.col(hex || 0x2a7a3a);
    const len = 0.95 + (n - 1) * 0.32;
    for (let i = 0; i < n; i++) {
      const f0 = len / 2 - 0.47 - i * 0.32;
      const ob = (f, r, hf, hr, y0, y1, c) => {
        const [px, pz] = fr(f0 + f, r);
        ctx.detail.orientedBox(px, pz, hr, hf, yaw, KERB + y0, KERB + y1, c);
      };
      for (const s of [-1, 1]) ob(0, s * 0.27, 0.42, 0.01, 0.52, 0.95, wire);
      ob(0.42, 0, 0.01, 0.25, 0.52, 0.9, wire);
      ob(-0.55, 0, 0.025, 0.28, 0.98, 1.03, plastic);
      for (const s of [-1, 1]) ob(0, s * 0.22, 0.42, 0.02, 0.1, 0.14, VH.col(0x2a2d31));
    }
    const [cx, cz] = fr(0, 0);
    world.physics.addOrientedBox(cx, cz, 0.3, len / 2 + 0.05, yaw, 0, KERB + 1.03, 'metal', F().SOLID | F().SHOTS);
  }

  /** A trolley shelter: a steel frame with a curved-look roof over a few trolley lines (open at yaw's +f end). */
  function trolleyShelter(world, x, z, yaw, len, hex) {
    const ctx = world.ctxAt(x, z);
    const fr = C().frame(x, z, yaw);
    const steel = VH.col(0x8e959c);
    const W2 = 1.4;
    for (const f of [-len / 2, 0, len / 2]) for (const s of [-1, 1]) {
      const [px, pz] = fr(f, s * W2);
      S().obox(world, ctx.prop, px, pz, 0.05, 0.05, yaw, KERB, KERB + 2.2, 0x8e959c, 'pole', F().SOLID | F().SHOTS);
    }
    const [cx, cz] = fr(0, 0);
    ctx.prop.orientedBox(cx, cz, W2 + 0.2, len / 2 + 0.1, yaw, KERB + 2.2, KERB + 2.3, steel);
    ctx.prop.orientedBox(cx, cz, W2 - 0.2, len / 2 + 0.1, yaw, KERB + 2.3, KERB + 2.42, VH.col(hex || 0x2a7a3a));
    // The closed end: a panel with the trolley sign.
    const [ex, ez] = fr(-len / 2 - 0.05, 0);
    S().obox(world, ctx.prop, ex, ez, W2, 0.03, yaw, KERB + 0.15, KERB + 1.2, 0xc8ccd0, 'metal', F().SOLID | F().SHOTS);
    for (const s of [-1, 1]) {
      const [px, pz] = fr(0, s * W2);
      ctx.prop.orientedBox(px, pz, 0.025, len / 2, yaw, KERB + 0.95, KERB + 1.0, steel);
      world.physics.addOrientedBox(px, pz, 0.06, len / 2, yaw, 0, KERB + 1.0, 'railing', F().SOLID | F().SHOTS);
    }
    for (const s of [-0.65, 0.65]) {
      const [px, pz] = fr(-0.2, s);
      trolleyLine(world, px, pz, yaw, Math.max(2, Math.round((len - 1.4) / 0.32)), hex);
    }
  }

  /** A car-park lamp column: a tall grey pole with one or two heads (glow at night), and the light's pool. */
  function lampColumn(world, x, z, yaw, two) {
    const ctx = world.ctxAt(x, z);
    const grey = VH.col(0x8e959c);
    ctx.prop.cylinder(x, KERB, z, 0.13, 0.09, 8, 6, grey, true);
    S().disc(world, x, z, 0.14, 0, KERB + 8, 'pole', F().SOLID | F().SHOTS);
    for (const s of two ? [-1, 1] : [1]) {
      const fx = Math.sin(yaw) * s, fz = Math.cos(yaw) * s;
      W().beam(ctx.prop, x, KERB + 7.9, z, x + fx * 1.2, KERB + 8.05, z + fz * 1.2, 0.07, grey);
      ctx.prop.orientedBox(x + fx * 1.35, z + fz * 1.35, 0.22, 0.4, yaw, KERB + 7.92, KERB + 8.12, VH.col(0x3a3f45));
      ctx.screen.orientedBox(x + fx * 1.35, z + fz * 1.35, 0.18, 0.34, yaw, KERB + 7.9, KERB + 7.93, VH.col(0xfff2d8, 2.4));
      (world.floodlights || (world.floodlights = [])).push({ x: x + fx * 2.5, z: z + fz * 2.5, r: 9, y: KERB + 0.03, strength: 0.45 });
    }
  }

  /** A painted parking bay outline: the two side lines (and the end line) of a bay at (x, z), depth along yaw's axis. */
  function bayLines(world, x, z, alongX, w, d, hex) {
    // alongX: bays sit side by side along x (cars nose north or south).
    const c = hex || 0xf4f4ef;
    if (alongX) for (const s of [-1, 1]) W().mark(world, x + s * w / 2 - 0.06, z - d / 2, x + s * w / 2 + 0.06, z + d / 2, c);
    else for (const s of [-1, 1]) W().mark(world, x - d / 2, z + s * w / 2 - 0.06, x + d / 2, z + s * w / 2 + 0.06, c);
  }

  /** A park bench (slats, a back, iron ends) facing yaw, solid; drawn on the detail surface. */
  function bench(world, x, z, yaw) {
    const ctx = world.ctxAt(x, z);
    const fr = C().frame(x, z, yaw);
    const wood = VH.col(0x9a7448), iron = VH.col(0x2a2d31);
    const ob = (f, r, hf, hr, y0, y1, c) => {
      const [px, pz] = fr(f, r);
      ctx.detail.orientedBox(px, pz, hr, hf, yaw, KERB + y0, KERB + y1, c);
    };
    ob(0.02, 0, 0.22, 0.85, 0.42, 0.47, wood);
    ob(-0.22, 0, 0.03, 0.85, 0.5, 0.88, wood);
    for (const s of [-0.75, 0.75]) ob(-0.02, s, 0.24, 0.03, 0, 0.62, iron);
    world.physics.addOrientedBox(x, z, 0.88, 0.26, yaw, 0, KERB + 0.88, 'bench', F().SOLID | F().SHOTS);
  }

  /** A kerbed planting island (a raised bed with a low kerb), a tree or a shrub on it. Solid to its kerb. */
  function island(world, x0, z0, x1, z1, tree) {
    const ctx = world.ctxAt((x0 + x1) / 2, (z0 + z1) / 2);
    ctx.concrete.box(x0, KERB, z0, x1, KERB + 0.15, z1, VH.col(0xc8c4bc), { uvScale: 2 });
    ctx.grassTop.topRect(x0 + 0.15, z0 + 0.15, x1 - 0.15, z1 - 0.15, KERB + 0.152, VH.col(0xe0ecc8), 4);
    world.physics.addBox(x0, 0, z0, x1, KERB + 0.15, z1, 'kerb', F().SOLID);
    if (tree) world.addProp(tree, (x0 + x1) / 2, KERB + 0.15, (z0 + z1) / 2, x0 * 0.37, 0.9);
  }

  // ------------------------------------------------------- the retail park
  // The plot (-625..-391, 395..651): Westgate Parkway west (the main way in),
  // Southbay Road south, Cypress Parkway east, the Crestline walls north.
  // The stores face south across the shop-front aisle (z 457..482), which is
  // also the two stunt ramps' run-ups and landings: nothing stands in it.
  const RP = {
    x0: -625, x1: -391, z0: 395, z1: 651, e: 1.6,
    back: 408, front: 448, walk: 457, aisle: 482, // store backs, fronts, the walkway's edge, the aisle's south edge
    yard: { z0: 397, z1: 407 }, // the service road behind the stores
    garden: { x0: -621, x1: -603, z0: 410, z1: 448 },
    stores: [
      { id: 'homestead', x0: -601, x1: -556, h: 10, fd: 13, wall: 0xd8d2c4, band: 0xe07a1f, name: 'HOMESTEAD', sub: 'Home · Garden · DIY', bg: ['#e8862a', '#c4601a'], door: -578.5 },
      { id: 'voltbox', x0: -552, x1: -523, h: 9, fd: 12, wall: 0x2a3440, band: 0x1f6fd8, name: 'VOLTBOX', sub: 'TVs · Laptops · Games', bg: ['#1f6fd8', '#15498f'], door: -537.5 },
      { id: 'freshfields', x0: -517, x1: -455, h: 11, fd: 22, wall: 0xe8e6de, band: 0x2a8a3a, name: 'FRESHFIELDS', sub: 'Supermarket · Bakery · Café', bg: ['#2f9a45', '#1f7030'], door: -505 },
      { id: 'kitbag', x0: -451, x1: -424, h: 9, fd: 12, wall: 0xdcdcd8, band: 0xc8202a, name: 'KITBAG', sub: 'Sports · Outdoors', bg: ['#d8282e', '#a01c20'], door: -437.5 },
      { id: 'paws', x0: -420, x1: -396, h: 8, fd: 12, wall: 0xe8e0f0, band: 0x6a3a9a, name: 'PAWS & CLAWS', sub: 'Pet superstore', bg: ['#7a48b0', '#56307e'], door: -408 },
    ],
    // The car park: double rows of bays (10 m) between 7 m aisles; the west and east blocks either side of the cross drive.
    rows: [482, 499, 516, 533, 550, 567, 584, 601],
    verge: [-623.4, -619.5], west: [-610, -527], cross: [-527, -517], spine: [-517, -510], east: [-510, -406],
    southDrive: [611, 619],
    entrances: { west: [532, 548], south: [-584, -572], east: [552, 566] },
    ramps: [[-560, 470], [-470, 470]],
    cafe: { x0: -604, x1: -590, z0: 624, z1: 638 },
    ev: { x0: -566, x1: -528, z0: 624, z1: 640 },
    recycle: { x0: -520, x1: -498, z0: 628, z1: 640 },
    collect: { x0: -490, x1: -452, z0: 624, z1: 640 },
    picnic: { x0: -446, x1: -398, z0: 622, z1: 642 },
  };
  const BAY_W = 2.6, BAY_D = 5;

  function buildRetail(world) {
    const WN = W(), P = RP, e = P.e;
    RP.shellSet = T().shells('southgate_retail');
    // The ground: tarmac over everything but the walkway in front of the stores and the garden centre's yard.
    WN.pave(world, P.x0 + e, P.yard.z0, P.x1 - e, P.yard.z1, 0xa8a8a8, 'asphaltTop', KERB + 0.012);
    WN.pave(world, P.x0 + e, P.walk, P.x1 - e, P.z1 - e - 6, 0xbdbdbd, 'asphaltTop', KERB + 0.012);
    WN.pave(world, P.x0 + e, P.front, P.x1 - e, P.walk, 0xd8d0c0, 'plazaTop', KERB + 0.02);
    WN.pave(world, P.x0 + e, P.yard.z1, P.garden.x0, P.walk, 0xd8d0c0, 'plazaTop', KERB + 0.02);
    for (const s of P.stores) buildStore(world, s);
    buildGardenCentre(world);
    buildRetailYard(world);
    buildCarPark(world);
    buildRetailSouth(world);
    buildRetailEdges(world);
    buildFreshfields(world);
    dressStores(world);
    RP.shellSet.build(world);
  }

  /**
   * A big-box store: the closed shed behind, a hollow front you walk into
   * (fd deep, ceiling at 4.6 m) behind a glass front with sliding doors, a
   * canopy over the walkway, the lit sign on the fascia, the loading door at
   * the back.
   */
  function buildStore(world, s) {
    const WN = W(), P = RP;
    const zf = P.front, zb = P.back, zi = zf - s.fd, top = KERB + s.h, ceil = 4.6;
    s.zf = zf;
    s.zi = zi;
    s.ceil = ceil;
    // The closed part behind (blank cladding, its front face is the foyer's back wall).
    WN.building(world, s.x0, zb, s.x1, zi, s.h, { wall: s.wall, roof: 0x8d8a84, style: 0, parapet: 0.6, gravel: false, sides: { s: 'skip' } });
    // The foyer.
    const ctx = room(world, { x0: s.x0, z0: zi, x1: s.x1, z1: zf }, {
      h: s.h, ceil, wall: s.wall, lining: 0xe2ded4, roof: 0x8d8a84, floor: 0xa8a49a, ceilHex: 0xdcdad4, lights: 4.5, t: 0.3,
      doors: [{ side: 's', at: s.door, w: 4, h: 3.0 }],
      glass: [{ side: 's', a0: s.x0 + 1.2, a1: s.x1 - 1.2, top: 3.8 }],
      skip: { n: true },
    });
    // The back wall of the foyer (the shed's front face), lined.
    ctx.interior.box(s.x0 + 0.3, KERB, zi, s.x1 - 0.3, KERB + ceil, zi + 0.04, VH.col(0xe2ded4));
    world.physics.addBox(s.x0 + 0.3, 0, zi, s.x1 - 0.3, KERB + ceil, zi + 0.04, 'building', F().ALL);
    // The fascia band in the store's colour along the front and the sides' front ends, a parapet line.
    const band = VH.col(s.band);
    ctx.prop.box(s.x0 - 0.05, top - 2.6, zf, s.x1 + 0.05, top - 0.4, zf + 0.06, band);
    for (const x of [s.x0 - 0.06, s.x1]) ctx.prop.box(x, top - 2.6, zi, x + 0.06, top - 0.4, zf, band);
    // The canopy over the walkway: a slab on posts, lights under it.
    const cz1 = P.walk - 1.2;
    ctx.prop.box(s.x0 - 0.3, KERB + 4.2, zf, s.x1 + 0.3, KERB + 4.5, cz1, VH.col(0xe8e8e4), { bottom: true });
    ctx.prop.box(s.x0 - 0.3, KERB + 4.5, cz1 - 0.08, s.x1 + 0.3, KERB + 4.8, cz1, band);
    world.physics.addBox(s.x0 - 0.3, KERB + 4.2, zf, s.x1 + 0.3, KERB + 4.8, cz1, 'building', F().ALL);
    const nPost = Math.max(2, Math.round((s.x1 - s.x0) / 8));
    for (let i = 0; i <= nPost; i++) {
      const x = s.x0 + 0.4 + ((s.x1 - s.x0 - 0.8) * i) / nPost;
      if (Math.abs(x - s.door) < 2.6) continue;
      S().drum(world, ctx.prop, x, KERB, cz1 - 0.4, 0.12, 4.2, 8, 0xd8dcdf, 'pole', F().SOLID | F().SHOTS);
    }
    for (let x = s.x0 + 2; x < s.x1 - 1; x += 4) ctx.screen.box(x - 0.5, KERB + 4.17, zf + 1.5, x + 0.5, KERB + 4.2, zf + 1.7, VH.col(0xfff6e0, 1.2), { bottom: true });
    // The sliding doors, parted (a panel either side of the opening, inside the glass line).
    for (const sd of [-1, 1]) ctx.screen.box(s.door + sd * 2 - 0.6 * (sd > 0 ? 0 : 1), KERB + 0.05, zf - 0.32, s.door + sd * 2 + 0.6 * (sd > 0 ? 1 : 0), KERB + 2.95, zf - 0.28, VH.col(0xa8d4e8, 0.55)); // solidity: passable (the open door leaf, behind the glass beside the doorway)
    T().paint(world, s.door, zf + 1.2, 1.8, 1.0, 0, 0x3a3f45, KERB + 0.025); // the mat
    // The lit sign on the fascia.
    VH.Landmarks.sign(world, { x: (s.x0 + s.x1) / 2, y: top - 1.5, z: zf + 0.1, yaw: 0, w: Math.min(s.x1 - s.x0 - 4, 22), h: 2.2, lines: [s.name], style: 'brand', colors: { bg: s.bg, fg: '#ffffff' }, frame: s.band });
    board(world, { x: s.door, y: KERB + 3.45, z: zf + 0.05, yaw: 0, w: 3.6, h: 0.5, lines: [s.sub], style: 'info', frame: false, solid: false });
    // Round the back: a roller door and a dock, a door for the staff.
    const bx = (s.x0 + s.x1) / 2 + ((s.x1 - s.x0) > 40 ? 8 : 0);
    const bc = world.ctxAt(bx, zb);
    bc.prop.box(bx - 2, KERB + 0.9, zb - 0.06, bx + 2, KERB + 4.6, zb, VH.col(0xb8bec4));
    for (let y = KERB + 1.2; y < KERB + 4.5; y += 0.32) bc.detail.box(bx - 2, y, zb - 0.08, bx + 2, y + 0.04, zb - 0.06, VH.col(0x8e959c));
    S().air(world, bc.concrete, bx - 3, 0, zb - 2.2, bx + 3, KERB + 0.95, zb, 0xb4b0a8, 'concrete', F().ALL);
    for (const sd of [-1, 1]) S().air(world, bc.prop, bx + sd * 2.2 - 0.15, KERB + 0.55, zb - 2.45, bx + sd * 2.2 + 0.15, KERB + 0.95, zb - 2.2, 0x17181a, 'rubber', F().SOLID | F().SHOTS);
    bc.prop.box(s.x0 + 2, KERB, zb - 0.06, s.x0 + 3, KERB + 2.2, zb, VH.col(0x5a6068));
  }

  /** Homestead's garden centre: a fenced yard of plant benches, sheds and a greenhouse, open to the walkway. */
  function buildGardenCentre(world) {
    const WN = W(), K = C(), G = RP.garden;
    const ctx = world.ctxAt((G.x0 + G.x1) / 2, (G.z0 + G.z1) / 2);
    WN.pave(world, G.x0, G.z0, G.x1, G.z1, 0xb8b0a0, 'plazaTop', KERB + 0.025);
    // The fence: green weld mesh on the west and north, the store's wall east; the gate (open) to the walkway.
    const green = 0x2f5a3a;
    for (const [x0, z0, x1, z1, gaps] of [[G.x0, G.z0, G.x0, G.z1, []], [G.x0, G.z0, G.x1, G.z0, []], [G.x0, G.z1, G.x1, G.z1, [[G.x0 + 6, G.x0 + 12]]]]) {
      const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
      for (const [a, b] of cut(alongX ? x0 : z0, alongX ? x1 : z1, gaps)) {
        const R = (q0, q1, c0, c1, ya, yb) => (alongX ? [q0, ya, c0, q1, yb, c1] : [c0, ya, q0, c1, yb, q1]);
        const c = alongX ? z0 : x0;
        const pc = world.ctxAt(alongX ? (a + b) / 2 : c, alongX ? c : (a + b) / 2);
        pc.detail.box(...R(a, b, c - 0.015, c + 0.015, KERB + 0.1, KERB + 2.4), VH.col(green));
        for (let p = a; p <= b + 0.01; p += 2.5) pc.prop.box(...R(Math.min(p, b) - 0.05, Math.min(p, b) + 0.05, c - 0.05, c + 0.05, KERB, KERB + 2.5), VH.col(green));
        const bx = R(a, b, c - 0.08, c + 0.08, 0, KERB + 2.5);
        world.physics.addBox(bx[0], bx[1], bx[2], bx[3], bx[4], bx[5], 'fence', F().SOLID | F().CAMERA);
      }
    }
    // The greenhouse (glass on a low wall, a pitched glass roof) along the north fence: walk in from the south.
    const gh = { x0: G.x0 + 1.5, x1: G.x1 - 1.5, z0: G.z0 + 1.5, z1: G.z0 + 11 };
    room(world, gh, {
      h: 3.2, wall: 0xd8dcd8, lining: 0xe8ece8, roof: false, floor: 0x9a9488, lights: 0, t: 0.12, outer: 'prop',
      doors: [{ side: 's', at: (gh.x0 + gh.x1) / 2, w: 2.2, h: 2.4 }],
      glass: [{ side: 's', a0: gh.x0 + 0.3, a1: gh.x1 - 0.3, top: 3.0 }, { side: 'w', a0: gh.z0 + 0.3, a1: gh.z1 - 0.3, top: 3.0 }, { side: 'e', a0: gh.z0 + 0.3, a1: gh.z1 - 0.3, top: 3.0 }, { side: 'n', a0: gh.x0 + 0.3, a1: gh.x1 - 0.3, top: 3.0 }],
    });
    for (const sd of [-1, 1]) {
      const zc = (gh.z0 + gh.z1) / 2 + (sd * (gh.z1 - gh.z0)) / 4;
      W().tiltBox(ctx.screen, (gh.x0 + gh.x1) / 2, KERB + 3.2 + 0.9, zc, gh.x1 - gh.x0 + 0.2, 0.05, (gh.z1 - gh.z0) / 2 + 0.4, 0, sd * 0.36, [0.62, 0.78, 0.82]);
    }
    world.physics.addBox(gh.x0, KERB + 3.2, gh.z0, gh.x1, KERB + 4.9, gh.z1, 'glass', F().ALL);
    // Benches of plants inside it and out in the yard (solid tables, pots and plants on top).
    const bench = (x0, z0, x1, z1, seed) => {
      const bc = world.ctxAt((x0 + x1) / 2, (z0 + z1) / 2);
      bc.detail.box(x0, KERB + 0.7, z0, x1, KERB + 0.78, z1, VH.col(0x9a7448));
      for (const x of [x0 + 0.1, x1 - 0.1]) for (const z of [z0 + 0.1, z1 - 0.1]) bc.detail.box(x - 0.04, KERB, z - 0.04, x + 0.04, KERB + 0.7, z + 0.04, VH.col(0x7a5a38));
      const PL = [0x3f7a3a, 0x5a9a48, 0xc8302a, 0xe8b21c, 0xd85a9a, 0xf2f2ee, 0x7a4ab0, 0x4a8a3a];
      let k = seed;
      for (let x = x0 + 0.35; x < x1 - 0.2; x += 0.55) for (let z = z0 + 0.3; z < z1 - 0.2; z += 0.55) {
        k++;
        bc.detail.box(x - 0.14, KERB + 0.78, z - 0.14, x + 0.14, KERB + 1.0, z + 0.14, VH.col(0xb85a3a));
        C().blob(bc.detail, x, KERB + 1.15, z, 0.22, 0.2, 0.22, PL[(k * 7) % PL.length]);
      }
      world.physics.addBox(x0, 0, z0, x1, KERB + 1.3, z1, 'furniture', F().SOLID | F().SHOTS);
    };
    bench(gh.x0 + 0.8, gh.z0 + 1.2, gh.x0 + 2.0, gh.z1 - 1.0, 1);
    bench(gh.x1 - 2.0, gh.z0 + 1.2, gh.x1 - 0.8, gh.z1 - 1.0, 5);
    bench((gh.x0 + gh.x1) / 2 - 1.6, gh.z0 + 1.0, (gh.x0 + gh.x1) / 2 + 1.6, gh.z0 + 2.0, 9);
    // A path up the middle from the gate to the greenhouse door; benches of plants along the east side.
    WN.pave(world, G.x0 + 7, gh.z1, G.x0 + 11, G.z1, 0xd8d0c0, 'plazaTop', KERB + 0.03);
    for (let z = gh.z1 + 3; z < G.z1 - 4; z += 4.5) bench(G.x1 - 4.5, z, G.x1 - 3.0, z + 3, Math.round(z) + 3);
    // On the west side: a garden shed and a summer house on show, bags of compost, a water feature.
    K.shed(world, { x0: G.x0 + 1, x1: G.x0 + 4.5, z0: gh.z1 + 3, z1: gh.z1 + 5.5 }, { h: 2.0, wall: 0x6a8a5a, roof: 0x4a4e54, rise: 0.8, sides: { s: 'blank', n: 'blank' } });
    K.shed(world, { x0: G.x0 + 1, x1: G.x0 + 4.5, z0: gh.z1 + 9, z1: gh.z1 + 12.5 }, { h: 2.1, wall: 0xe8dcc0, roof: 0x8a4a3a, rise: 1.0 });
    for (let i = 0; i < 3; i++) {
      const bx0 = G.x0 + 1 + i * 1.05, top = KERB + 0.45 + (i % 2) * 0.3;
      S().air(world, world.ctxAt(bx0, G.z1 - 9).detail, bx0, KERB, G.z1 - 10, bx0 + 0.9, top, G.z1 - 9, [0x3a5a2a, 0x6a4a2a, 0x3a5a2a][i], 'crate', F().SOLID | F().SHOTS); // bags of compost
    }
    const fx = G.x0 + 3.2, fz = G.z1 - 4;
    S().drum(world, ctx.prop, fx, KERB, fz, 0.9, 0.5, 14, 0xb8b4ac, 'stone', F().SOLID | F().SHOTS);
    S().drum(world, ctx.prop, fx, KERB + 0.5, fz, 0.3, 0.75, 10, 0xc8c4bc, 'stone', F().SOLID | F().SHOTS);
    ctx.screen.cylinder(fx, KERB + 0.505, fz, 0.86, 0.86, 0.01, 14, VH.col(0x6ab8d8, 0.8), true); // solidity: passable (the water, on the basin's top)
    board(world, { x: G.x0 + 9, y: KERB + 3.1, z: G.z1 + 0.1, yaw: 0, w: 7, h: 0.9, lines: ['GARDEN CENTRE'], style: 'brand', colors: { bg: ['#3f8a3a', '#2a6a2a'], fg: '#ffffff' }, ppm: 90, twoSided: true });
    for (const x of [G.x0 + 5.8, G.x0 + 12.2]) S().drum(world, ctx.prop, x, KERB, G.z1, 0.09, 3.0, 8, green, 'pole', F().SOLID | F().SHOTS);
    ctx.prop.box(G.x0 + 5.7, KERB + 2.6, G.z1 - 0.06, G.x0 + 12.3, KERB + 3.0, G.z1 + 0.06, VH.col(green));
  }

  /** The service road behind the stores: lorries at the docks, roll cages, bins, a fence on the Crestline side. */
  function buildRetailYard(world) {
    const TK = T(), P = RP, Y = P.yard;
    // The fence along the north edge, and the yard's gates (open) at each end.
    W().fence(world, P.x0 + 2, Y.z0 - 0.6, P.x1 - 2, Y.z0 - 0.6, [], 'chain', 2.4);
    for (const x of [P.x0 + 2.2, P.x1 - 2.2]) T().barrierArm(world, x, Y.z1 + 0.6, x < -500 ? 0 : PI, 4, true);
    postBoard(world, { x: P.x0 + 4, y: KERB + 1.6, z: Y.z1 + 1.4, yaw: -PI / 2, w: 2.6, h: 0.9, lines: ['DELIVERIES', 'Service yard only'], style: 'info', twoSided: true });
    postBoard(world, { x: P.x1 - 4, y: KERB + 1.6, z: Y.z1 + 1.4, yaw: PI / 2, w: 2.6, h: 0.9, lines: ['DELIVERIES', 'Service yard only'], style: 'info', twoSided: true });
    // Lorries unloading along the road by two of the docks.
    TK.lorry(world, -578.5, Y.z0 + 5.5, PI / 2, { cab: 0xe07a1f, box: 0xf2f2ee, len: 9, word: 'HOMESTEAD' });
    TK.lorry(world, -486 + 8, Y.z0 + 5.5, -PI / 2, { cab: 0x2a8a3a, box: 0xf2f2ee, len: 9, word: 'FRESHFIELDS' });
    // Roll cages, wheelie bins and a compactor along the backs.
    const ctx = world.ctxAt(-500, Y.z1);
    for (const x of [-590, -545, -530, -440, -412]) {
      for (let i = 0; i < 3; i++) {
        const cx = x + i * 0.9;
        const c = world.ctxAt(cx, P.back - 1);
        c.detail.box(cx - 0.4, KERB, P.back - 1.6, cx + 0.4, KERB + 1.7, P.back - 0.9, VH.col(0x8e959c));
        world.physics.addBox(cx - 0.42, 0, P.back - 1.62, cx + 0.42, KERB + 1.7, P.back - 0.88, 'metal', F().SOLID | F().SHOTS);
      }
    }
    for (const x of [-565, -505, -432]) {
      S().obox(world, ctx.prop, x, P.back - 1.6, 1.4, 1.0, 0, KERB, KERB + 1.5, 0x2a6a3a, 'metal', F().ALL);
      ctx.prop.box(x - 1.4, KERB + 1.5, P.back - 2.6, x + 1.4, KERB + 1.6, P.back - 0.6, VH.col(0x1f4a2a));
      world.physics.addBox(x - 1.4, KERB + 1.5, P.back - 2.6, x + 1.4, KERB + 1.6, P.back - 0.6, 'metal', F().ALL);
    }
    S().obox(world, ctx.prop, -466, P.back - 1.8, 2.6, 1.3, 0, KERB, KERB + 2.4, 0x8a8f86, 'metal', F().ALL); // the cardboard baler
  }

  /** The car park: the bays (shells, some real cars), islands with trees, lamp columns, trolley shelters, crossings. */
  function buildCarPark(world) {
    const WN = W(), TK = T(), P = RP;
    const set = RP.shellSet;
    let seed = 500;
    const yel = 0xf2c61f;
    // The shop-front aisle: a dashed centre line and the walkway's kerb line (keep it all clear: the ramps).
    for (let x = P.x0 + 4; x < P.x1 - 4; x += 6) {
      if (P.ramps.some(([rx]) => Math.abs(x - rx) < 6)) continue;
      WN.mark(world, x, 469.85, x + 3, 470.15, 0xf4f4ef);
    }
    WN.mark(world, P.x0 + e(), P.walk - 0.1, P.x1 - e(), P.walk + 0.1, yel);
    // Zebra crossings from the walkway over the aisle at each store's door.
    for (const s of P.stores) {
      if (P.ramps.some(([rx]) => Math.abs(s.door - rx) < 10)) continue;
      for (let z = P.walk + 0.6; z < P.aisle - 0.5; z += 1.2) WN.mark(world, s.door - 2, z, s.door + 2, z + 0.6, 0xf4f4ef);
    }
    // The rows.
    const blocks = [P.west, P.east];
    for (let ri = 0; ri < P.rows.length; ri++) {
      const z0 = P.rows[ri], zm = z0 + BAY_D, z1 = z0 + 2 * BAY_D;
      for (const [bx0, bx1] of blocks) {
        const n = Math.floor((bx1 - bx0 - 6) / BAY_W);
        const x0 = bx0 + 3;
        // Islands at both ends of the double row, a tree in each; a lamp column in the middle island.
        island(world, bx0, z0 + 0.5, bx0 + 2.6, z1 - 0.5, 'treeB');
        island(world, bx1 - 2.6, z0 + 0.5, bx1, z1 - 0.5, 'treeB');
        WN.mark(world, x0, zm - 0.06, x0 + n * BAY_W, zm + 0.06, 0xf4f4ef);
        const mid = Math.floor(n / 2);
        for (let i = 0; i < n; i++) {
          const x = x0 + (i + 0.5) * BAY_W;
          if (Math.abs(i - mid) < 1) {
            if (i === mid) {
              island(world, x - BAY_W / 2 + 0.2, z0 + 0.4, x + BAY_W / 2 - 0.2, z1 - 0.4, null);
              lampColumn(world, x, (z0 + z1) / 2, 0, true);
            }
            continue;
          }
          // A trolley shelter every so often in place of two bays.
          if (ri % 2 === 1 && (i === 4 || i === n - 5)) {
            if (i === 4 || i === n - 5) trolleyShelter(world, x + BAY_W / 2, z0 + BAY_D / 2, PI / 2, 4.2, P.stores[(ri + i) % 5].band);
            continue;
          }
          if (ri % 2 === 1 && (i === 5 || i === n - 4)) continue;
          for (const half of [0, 1]) {
            const bz = half ? zm + BAY_D / 2 : z0 + BAY_D / 2;
            bayLines(world, x, bz, true, BAY_W, BAY_D);
            seed++;
            // Busier near the stores; some bays empty.
            const fill = ri < 2 ? 0.72 : ri < 5 ? 0.55 : 0.38;
            if (((seed * 37) % 100) / 100 > fill) continue;
            const yaw = half ? ((seed * 13) % 5 < 4 ? PI : 0) : ((seed * 13) % 5 < 4 ? 0 : PI);
            // A few of them (by the stores) are real cars you can take: each real car costs ten draw calls, so not many.
            set.add(x, bz, yaw, { seed, spot: ri === 0 && !half && i % 9 === 4 ? WN.parkedSpot(x, bz, yaw, seed) : null });
          }
        }
        // Blue badge and parent-and-child bays nearest the stores (painted blocks at the bay ends).
        if (ri === 0) for (let i = 0; i < 8; i++) {
          const x = x0 + (i + 0.5) * BAY_W + (bx0 < -560 ? (n - 8) * BAY_W : 0);
          T().paint(world, x, z0 + 0.5, BAY_W / 2 - 0.2, 0.35, 0, i < 4 ? 0x2a55a8 : 0xd85a9a, KERB + 0.024);
        }
      }
      // A walkway across the cross drive at each row (a zebra), and the spine's paving.
      for (let z = z0 + 1; z < z1 - 1; z += 1.2) WN.mark(world, P.cross[0] + 0.5, z, P.cross[1] - 0.5, z + 0.6, 0xf4f4ef);
    }
    // The spine: a paved path with trees from the south drive to the walkway in front of Freshfields.
    WN.pave(world, P.spine[0], P.aisle, P.spine[1], P.southDrive[0], 0xd8d0c0, 'plazaTop', KERB + 0.03);
    for (let z = P.aisle + 6; z < P.southDrive[0] - 4; z += 17) {
      island(world, P.spine[0] + 1.2, z, P.spine[1] - 1.2, z + 3.2, 'treeB');
      bench(world, (P.spine[0] + P.spine[1]) / 2, z + 7, PI / 2);
    }
    // The west verge (grass, trees) between the pavement and the west drive, open at the main entrance.
    for (const [z0, z1] of [[P.aisle, P.entrances.west[0]], [P.entrances.west[1], P.southDrive[1]]]) island(world, P.verge[0], z0 + 0.5, P.verge[1], z1 - 0.5, null);
    for (let z = P.aisle + 8; z < P.southDrive[1] - 4; z += 16) if (z < P.entrances.west[0] - 4 || z > P.entrances.west[1] + 4) world.addProp('treeB', (P.verge[0] + P.verge[1]) / 2, KERB + 0.15, z, z, 0.85);
    // Lamp columns along the walkway (clear of the aisle) and the drives.
    for (let x = P.x0 + 14; x < P.x1 - 10; x += 34) lampColumn(world, x, P.walk - 0.5, 0, false);
    for (let z = P.aisle + 22; z < P.southDrive[1]; z += 34) {
      if (z < P.entrances.west[0] - 3 || z > P.entrances.west[1] + 3) lampColumn(world, (P.verge[0] + P.verge[1]) / 2, z + 0.01, PI / 2, false);
      if (z < P.entrances.east[0] - 3 || z > P.entrances.east[1] + 3) lampColumn(world, P.x1 - e() - 1.2, z, -PI / 2, false);
    }
    // Loose trolleys left in the aisles (a few).
    for (const [x, z, yaw] of [[-596, 494, 0.4], [-551, 529, 2.1], [-470, 546, -0.7], [-421, 513, 1.2], [-584, 580, 2.8], [-448, 596, 0.2], [-505, 512, 1.7]]) trolley(world, x, z, yaw, 0x2a8a3a);

  }

  const e = () => RP.e;

  /** The south strip: the Bean There café (a drive-through hatch too), the EV hub, the recycling bank, click and collect, the picnic lawn, the hedge. */
  function buildRetailSouth(world) {
    const WN = W(), TK = T(), P = RP, K = C();
    const sd = P.southDrive;
    // The south drive's edge line; the strip south of it is tarmac, grass along the road behind a hedge.
    WN.mark(world, P.x0 + 6, sd[1] + 0.1, P.x1 - 6, sd[1] + 0.3, 0xf4f4ef);
    WN.pave(world, P.x0 + e(), P.z1 - e() - 6, P.x1 - e(), P.z1 - e(), 0xe0ecc8, 'grassTop', KERB + 0.01);
    world.addLawn(P.x0 + e(), P.z1 - e() - 6, P.x1 - e(), P.z1 - e());
    C().hedge(world, P.x0 + 4, P.z1 - 4.5, P.x1 - 4, P.z1 - 4.5, [[P.entrances.south[0] - 1, P.entrances.south[1] + 1]], 1.2, 1.0, 0x3f6a30);
    // Bean There: a café pod you walk into from the car park, a hatch on its west side for the drive-through lane.
    const CF = P.cafe;
    const cctx = room(world, CF, {
      h: 3.6, wall: 0x5a3a28, lining: 0xf2e6d4, roof: 0x2a2d31, floor: 0x9a7a5a, lights: 3, t: 0.25,
      doors: [{ side: 'n', at: CF.x0 + 3, w: 1.6, h: 2.3 }],
      glass: [{ side: 'n', a0: CF.x0 + 5, a1: CF.x1 - 1, top: 3.0 }, { side: 'e', a0: CF.z0 + 1, a1: CF.z0 + 5.5, top: 3.0 }],
    });
    board(world, { x: (CF.x0 + CF.x1) / 2, y: KERB + 4.3, z: CF.z0 - 0.1, yaw: PI, w: 9, h: 1.3, lines: ['BEAN THERE'], style: 'brand', colors: { bg: ['#6a4028', '#4a2a18'], fg: '#ffe8c0' }, ppm: 90 });
    // The counter across the room (customers north of it), the coffee machine, the menu over the back.
    WN.solid(world, cctx.interior, CF.x0 + 1, KERB, CF.z0 + 6, CF.x1 - 1, KERB + 1.05, CF.z0 + 7, 0x7a4a2a, null, 'furniture', F().SOLID | F().SHOTS);
    W().solid(world, cctx.interior, CF.x0 + 4, KERB + 1.05, CF.z0 + 6.2, CF.x0 + 5, KERB + 1.6, CF.z0 + 6.8, 0xc8ccd0, null, 'furniture', F().SOLID | F().SHOTS);
    cctx.screen.box(CF.x0 + 1.5, KERB + 2.2, CF.z1 - 0.32, CF.x1 - 1.5, KERB + 2.9, CF.z1 - 0.28, VH.col(0x2a2020, 1.0));
    board(world, { x: (CF.x0 + CF.x1) / 2, y: KERB + 2.55, z: CF.z1 - 0.33, yaw: PI, w: 6, h: 0.6, lines: ['FLAT WHITE · HOT CHOC · TOASTIES'], style: 'neon', frame: false, solid: false });
    world.interactables.push({ id: 'retail_cafe', kind: 'retailBuy', x: (CF.x0 + CF.x1) / 2, y: KERB + 1, z: CF.z0 + 4.8, radius: 1.8, label: 'Buy a hot chocolate ($3)', price: 3, heal: 10, what: 'cafe' });
    // Tables outside the glass, under parasols.
    for (const x of [CF.x0 + 3, CF.x0 + 7.5, CF.x0 + 12]) {
      K.picnicTable(world, x, CF.z0 - 3.5, 0, 0x6a4028);
      K.parasol(world, x, CF.z0 - 3.5, 0xd85a2a, 3.0);
    }
    // The drive-through: a hatch on the west wall, the order point and the lane's arrows (in off the south drive, out south of the pod).
    const hz = CF.z0 + 9.5;
    cctx.prop.box(CF.x0 - 0.5, KERB + 1.0, hz - 1, CF.x0, KERB + 1.08, hz + 1, VH.col(0x2a2d31));
    cctx.screen.box(CF.x0 - 0.02, KERB + 1.1, hz - 0.9, CF.x0 - 0.01, KERB + 2.0, hz + 0.9, VH.col(0xffd8a0, 0.9));
    world.physics.addBox(CF.x0 - 0.52, 0, hz - 1, CF.x0, KERB + 1.08, hz + 1, 'furniture', F().SOLID | F().SHOTS);
    S().obox(world, cctx.prop, CF.x0 - 3.6, CF.z0 + 1, 0.35, 0.25, 0, KERB, KERB + 1.6, 0x4a2a18, 'metal', F().SOLID | F().SHOTS);
    cctx.screen.box(CF.x0 - 3.31, KERB + 1.0, CF.z0 + 0.7, CF.x0 - 3.29, KERB + 1.5, CF.z0 + 1.3, VH.col(0xffd8a0, 1.2));
    WN.mark(world, CF.x0 - 6.4, sd[1] + 0.3, CF.x0 - 6.2, CF.z1 + 4, 0xf4f4ef);
    for (const [x, z, yaw] of [[CF.x0 - 3.2, CF.z0 - 2, 0], [CF.x0 - 3.2, CF.z1 - 2, 0], [CF.x0 + 4, CF.z1 + 2.5, PI / 2], [CF.x1 + 3, CF.z1 + 2.5, PI / 2]]) TK.paint(world, x, z, 0.3, 1.2, yaw, 0xf4f4ef, KERB + 0.024);
    // The EV hub: a canopy of solar panels over six charging bays, cars on charge.
    const EV = P.ev;
    const ectx = world.ctxAt((EV.x0 + EV.x1) / 2, (EV.z0 + EV.z1) / 2);
    for (let x = EV.x0 + 3; x <= EV.x1 - 3 + 0.01; x += (EV.x1 - EV.x0 - 6) / 2) S().drum(world, ectx.prop, x, KERB, (EV.z0 + EV.z1) / 2 + 3, 0.16, 3.6, 8, 0xd8dcdf, 'pole', F().SOLID | F().SHOTS);
    W().tiltBox(ectx.prop, (EV.x0 + EV.x1) / 2, KERB + 4.0, (EV.z0 + EV.z1) / 2, EV.x1 - EV.x0, 0.12, EV.z1 - EV.z0 - 2, 0, 0.08, [0.85, 0.87, 0.88]);
    W().tiltBox(ectx.prop, (EV.x0 + EV.x1) / 2, KERB + 4.08, (EV.z0 + EV.z1) / 2, EV.x1 - EV.x0 - 0.4, 0.04, EV.z1 - EV.z0 - 2.4, 0, 0.08, [0.12, 0.18, 0.32]);
    world.physics.addBox(EV.x0, KERB + 3.55, EV.z0 + 1, EV.x1, KERB + 4.5, EV.z1 - 1, 'metal', F().SHOTS | F().CAMERA);
    const ev = RP.shellSet;
    for (let i = 0; i < 6; i++) {
      const x = EV.x0 + 4 + i * ((EV.x1 - EV.x0 - 8) / 5);
      S().obox(world, ectx.prop, x + 1.4, EV.z0 + 0.6, 0.3, 0.2, 0, KERB, KERB + 1.6, 0xf2f2ee, 'metal', F().SOLID | F().SHOTS);
      ectx.screen.box(x + 1.22, KERB + 1.1, EV.z0 + 0.81, x + 1.58, KERB + 1.4, EV.z0 + 0.82, VH.col(0x3ae07a, 1.6));
      bayLines(world, x, EV.z0 + 4, true, 3.0, 6.0, 0x3ae07a);
      TK.paint(world, x, EV.z0 + 4, 1.3, 2.8, 0, 0x2a8a5a, KERB + 0.02);
      if (i !== 2 && i !== 5) ev.add(x, EV.z0 + 4, PI, { seed: 700 + i });
    }
    board(world, { x: EV.x0 - 0.6, y: KERB + 2.2, z: EV.z0 + 4, yaw: -PI / 2, w: 2.4, h: 0.7, lines: ['EV CHARGING', 'Rapid · 6 bays'], style: 'info', twoSided: true });
    for (const s of [-1, 1]) S().drum(world, ectx.prop, EV.x0 - 0.6 + s * 0.9, KERB, EV.z0 + 4, 0.05, 1.85, 6, 0x3a3f45, 'pole', F().SOLID | F().SHOTS);
    // The recycling bank: big bins in a row on a paved pad.
    const RC = P.recycle;
    WN.pave(world, RC.x0, RC.z0, RC.x1, RC.z1, 0xc8c4bc, 'plazaTop', KERB + 0.025);
    const rctx = world.ctxAt((RC.x0 + RC.x1) / 2, (RC.z0 + RC.z1) / 2);
    const BINS = [[0x2a7a3a, 'GLASS'], [0x2a55a8, 'PAPER'], [0x8e959c, 'CANS'], [0xc8202a, 'CLOTHES'], [0xe8b21c, 'PLASTIC']];
    BINS.forEach(([hex, word], i) => {
      const x = RC.x0 + 2.2 + i * 4.2;
      S().obox(world, rctx.prop, x, RC.z0 + 5, 1.5, 1.2, 0, KERB, KERB + 1.9, hex, 'metal', F().SOLID | F().SHOTS);
      rctx.prop.box(x - 1.4, KERB + 1.9, RC.z0 + 3.9, x + 1.4, KERB + 2.05, RC.z0 + 6.1, VH.colMul(VH.col(hex), 0.8));
      board(world, { x, y: KERB + 1.35, z: RC.z0 + 3.78, yaw: PI, w: 1.6, h: 0.4, lines: [word], style: 'info', frame: false, solid: false });
    });
    // Click and collect: a canopy over six bays and the hatch in its booth.
    const CC = P.collect;
    const kctx = world.ctxAt((CC.x0 + CC.x1) / 2, (CC.z0 + CC.z1) / 2);
    for (const x of [CC.x0 + 1, (CC.x0 + CC.x1) / 2, CC.x1 - 1]) S().drum(world, kctx.prop, x, KERB, CC.z1 - 1.5, 0.15, 3.8, 8, 0x2a8a3a, 'pole', F().SOLID | F().SHOTS);
    kctx.prop.box(CC.x0, KERB + 3.8, CC.z0 + 2, CC.x1, KERB + 4.1, CC.z1 - 1, VH.col(0xf2f2ee), { bottom: true });
    kctx.prop.box(CC.x0, KERB + 4.1, CC.z1 - 1.3, CC.x1, KERB + 4.7, CC.z1 - 1, VH.col(0x2a8a3a));
    world.physics.addBox(CC.x0, KERB + 3.8, CC.z0 + 2, CC.x1, KERB + 4.7, CC.z1 - 1, 'metal', F().ALL);
    for (let i = 0; i < 6; i++) {
      const x = CC.x0 + 3.5 + i * ((CC.x1 - CC.x0 - 7) / 5);
      bayLines(world, x, CC.z0 + 6.5, true, 3.0, 6.0);
      kctx.screen.box(x - 0.6, KERB + 3.76, CC.z0 + 6, x + 0.6, KERB + 3.8, CC.z0 + 7, VH.col(0xfff6e0, 1.2), { bottom: true });
      board(world, { x, y: KERB + 3.45, z: CC.z1 - 1.6, yaw: PI, w: 0.8, h: 0.5, lines: [String(i + 1)], style: 'brand', colors: { bg: ['#2f9a45', '#1f7030'], fg: '#ffffff' }, frame: false, solid: false });
    }
    board(world, { x: (CC.x0 + CC.x1) / 2, y: KERB + 4.4, z: CC.z1 - 1.32, yaw: PI, w: 12, h: 0.55, lines: ['FRESHFIELDS CLICK & COLLECT'], style: 'brand', colors: { bg: ['#2f9a45', '#1f7030'], fg: '#ffffff' }, frame: 0x2a8a3a, ppm: 90 });
    // The picnic lawn by the corner: tables, trees, a play hill of grass for the little ones.
    const PC = P.picnic;
    WN.pave(world, PC.x0, PC.z0, PC.x1, PC.z1, 0xe0ecc8, 'grassTop', KERB + 0.014);
    world.addLawn(PC.x0, PC.z0, PC.x1, PC.z1);
    for (const [x, z] of [[PC.x0 + 6, PC.z0 + 6], [PC.x0 + 16, PC.z0 + 12], [PC.x0 + 30, PC.z0 + 7]]) K.picnicTable(world, x, z, 0.3, 0x9a7448);
    for (const [x, z] of [[PC.x0 + 3, PC.z1 - 3], [PC.x0 + 22, PC.z0 + 3], [PC.x1 - 6, PC.z0 + 4], [PC.x1 - 12, PC.z1 - 4]]) world.addProp('treeB', x, KERB, z, x, 1.0);
    S().profileRamp(world, world.ctxAt(PC.x1 - 14, (PC.z0 + PC.z1) / 2).grassTop, PC.x1 - 20, (PC.z0 + PC.z1) / 2, PI / 2, 8, [[0, KERB + 0.02], [4, KERB + 1.2], [7, KERB + 1.2], [11, KERB + 0.02]], 0x8ab86a, { side: 0x6a9a48, tag: 'grass' });
    bench(world, PC.x0 + 10, PC.z1 - 2, PI);
    world.addProp('bin', PC.x0 + 12, KERB, PC.z1 - 2, 0, 1);
  }

  /** The edges: the entrances (the totem sign at the main one), street trees and lamps on the pavements. */
  function buildRetailEdges(world) {
    const P = RP;
    // The totem by the main entrance on Westgate Parkway, listing the stores.
    const tx = P.x0 + 4, tz = P.entrances.west[0] - 4;
    const tctx = world.ctxAt(tx, tz);
    S().obox(world, tctx.b, tx, tz, 0.5, 2.0, 0, KERB, KERB + 9, 0x2a2d31, 'building', F().ALL);
    board(world, { x: tx - 0.52, y: KERB + 7.6, z: tz, yaw: -PI / 2, w: 3.8, h: 2.2, lines: ['SOUTHGATE', 'RETAIL PARK'], style: 'brand', colors: { bg: ['#2a2d31', '#1b1d22'], fg: '#ffffff' }, frame: false, ppm: 90 });
    P.stores.forEach((s, i) => board(world, { x: tx - 0.52, y: KERB + 5.8 - i * 0.95, z: tz, yaw: -PI / 2, w: 3.6, h: 0.8, lines: [s.name], style: 'brand', colors: { bg: s.bg, fg: '#ffffff' }, frame: false }));
    // Entrance and exit paint on the way in from Westgate Parkway and Southbay Road.
    for (const [x, z, yaw] of [[P.x0 + 6, 536, PI / 2], [P.x0 + 6, 544, -PI / 2]]) T().paint(world, x, z, 0.3, 1.4, yaw, 0xf4f4ef, KERB + 0.024);
    // Street trees and lamps on the pavements (the builder plants its own frontage).
    const skipW = (z) => (z > P.entrances.west[0] - 3 && z < P.entrances.west[1] + 3) || (z > P.yard.z0 - 3 && z < P.yard.z1 + 3) || (z > 457 && z < 482);
    for (let z = P.z0 + 18; z < P.z1 - 6; z += 22) if (!skipW(z)) world.addProp('treeB', P.x0 + 0.9, KERB, z, z, 0.9);
    for (let z = P.z0 + 29; z < P.z1 - 6; z += 44) if (!skipW(z)) world.addProp('streetlight', P.x0 + 0.5, KERB, z, -PI / 2, 1);
    const skipE = (z) => (z > P.entrances.east[0] - 3 && z < P.entrances.east[1] + 3) || (z > P.yard.z0 - 3 && z < P.yard.z1 + 3) || (z > 457 && z < 482);
    for (let z = P.z0 + 18; z < P.z1 - 6; z += 22) if (!skipE(z)) world.addProp('treeB', P.x1 - 0.9, KERB, z, z, 0.9);
    for (let z = P.z0 + 29; z < P.z1 - 6; z += 44) if (!skipE(z)) lampColumn(world, P.x1 - 0.5, z, PI / 2, false);
    for (let x = P.x0 + 14; x < P.x1 - 6; x += 44) if (!(x > P.entrances.south[0] - 3 && x < P.entrances.south[1] + 3)) world.addProp('streetlight', x, KERB, P.z1 - 0.5, 0, 1);
    for (let x = P.x0 + 25; x < P.x1 - 6; x += 22) if (!(x > P.entrances.south[0] - 3 && x < P.entrances.south[1] + 3)) world.addProp('treeB', x, KERB, P.z1 - 0.9, x, 0.9);
  }

  /** Freshfields inside: tills, aisles of shelves, the fruit and veg, the bakery counter, the café, the customer desk. */
  function buildFreshfields(world) {
    const s = RP.stores.find((q) => q.id === 'freshfields');
    const ctx = world.ctxAt((s.x0 + s.x1) / 2, (s.zi + s.zf) / 2);
    const li = ctx.interior;
    const green = VH.col(0x2a8a3a);
    // The tills: four checkouts in a row across the store, 7 m in from the glass.
    const tz = s.zf - 7;
    for (let i = 0; i < 5; i++) {
      const x = s.door + 3 + i * 3.4;
      W().solid(world, li, x - 0.45, KERB, tz - 1.4, x + 0.45, KERB + 0.9, tz + 1.4, 0xd8dcdf, null, 'furniture', F().SOLID | F().SHOTS);
      li.box(x - 0.4, KERB + 0.9, tz - 1.3, x + 0.4, KERB + 0.92, tz + 0.5, VH.col(0x1b1d22)); // the belt
      li.box(x - 0.2, KERB + 0.9, tz + 0.7, x + 0.2, KERB + 1.25, tz + 1.0, VH.col(0x3a3f45)); // the till
      world.physics.addBox(x - 0.22, KERB + 0.9, tz + 0.68, x + 0.22, KERB + 1.25, tz + 1.02, 'furniture', F().SOLID | F().SHOTS);
      li.box(x - 0.03, KERB + 0.9, tz + 1.15, x + 0.03, KERB + 2.2, tz + 1.21, VH.col(0x8e959c));
      li.box(x - 0.16, KERB + 2.2, tz + 1.12, x + 0.16, KERB + 2.42, tz + 1.24, VH.col(0x2a2d31));
      ctx.screen.box(x - 0.12, KERB + 2.24, tz + 1.24, x + 0.12, KERB + 2.38, tz + 1.25, VH.col(0x3ae07a, 1.6)); // the lane light
      world.physics.addBox(x - 0.08, KERB + 0.9, tz + 1.1, x + 0.08, KERB + 2.42, tz + 1.26, 'pole', F().SOLID | F().SHOTS);
    }
    board(world, { x: s.door + 9.8, y: KERB + 3.2, z: tz - 0.05, yaw: 0, w: 5, h: 0.55, lines: ['CHECKOUTS'], style: 'brand', colors: { bg: ['#2f9a45', '#1f7030'], fg: '#ffffff' }, frame: false, solid: false });
    // The customer service desk by the door (west of it), with the meal deal.
    const dx = s.door - 6;
    W().solid(world, li, dx - 2.4, KERB, tz + 1.5, dx + 2.4, KERB + 1.05, tz + 2.3, 0x2a8a3a, null, 'furniture', F().SOLID | F().SHOTS);
    li.box(dx - 2.4, KERB + 1.05, tz + 1.45, dx + 2.4, KERB + 1.1, tz + 2.35, VH.col(0xf2f2ee));
    board(world, { x: dx, y: KERB + 3.3, z: tz + 0.6, yaw: 0, w: 4, h: 0.55, lines: ['CUSTOMER SERVICE'], style: 'info', frame: false, solid: false });
    world.interactables.push({ id: 'retail_mealdeal', kind: 'retailBuy', x: dx, y: KERB + 1, z: tz + 3.4, radius: 1.8, label: 'Buy a meal deal ($6)', price: 6, heal: 35, what: 'mealdeal' });
    // Trolleys parked inside the door, baskets on a stand.
    trolleyLine(world, s.door - 3.2, s.zf - 2.2, PI / 2, 6, 0x2a8a3a);
    // The aisles: shelf runs from the back wall towards the tills, end caps, the aisle signs hanging over them.
    const GOODS = [0xc8302a, 0xe8b21c, 0x2a55a8, 0xf2f2ee, 0x3a8a3a, 0xd85a9a, 0x8a5a2a, 0x6ab8d8];
    let k = 0;
    const aisleNames = ['BREAD · CEREAL', 'TINS · PASTA', 'DRINKS', 'SNACKS', 'HOUSEHOLD', 'FROZEN'];
    for (let i = 0; i < 6; i++) {
      const x = s.x0 + 22 + i * 6.2;
      const z0 = s.zi + 1.5, z1 = tz - 3.2;
      W().solid(world, li, x - 0.7, KERB, z0, x + 0.7, KERB + 1.9, z1, 0xe8e8e4, null, 'shelf', F().ALL);
      for (const sd of [-1, 1]) for (const ly of [0.25, 0.75, 1.25]) for (let z = z0 + 0.1; z < z1 - 0.4; z += 0.9) {
        k++;
        const xa = x + sd * 0.71;
        li.box(Math.min(xa, xa + sd * 0.04), KERB + ly, z, Math.max(xa, xa + sd * 0.04), KERB + ly + 0.36, z + 0.8, VH.col(GOODS[(k * 5 + i) % GOODS.length]));
      }
      li.box(x - 0.72, KERB, z1, x + 0.72, KERB + 1.9, z1 + 0.04, VH.col(0x2a8a3a));
      board(world, { x, y: KERB + 3.5, z: z1 - 0.5, yaw: 0, w: 2.8, h: 0.5, lines: [aisleNames[i]], style: 'info', twoSided: true, frame: 0x2a8a3a, solid: false });
      li.box(x - 0.02, KERB + 3.76, z1 - 0.52, x + 0.02, KERB + s.ceil, z1 - 0.48, VH.col(0x8e959c));
    }
    // The fruit and veg: crates on stepped stands between the door and the aisles.
    const FRUIT = [0xd8302a, 0xf2a020, 0xe8d020, 0x5aa83a, 0x8a3a8a, 0xf27a2a, 0x3a8a2a, 0xc8b060];
    for (let j = 0; j < 3; j++) {
      const z = s.zi + 3 + j * 3.6;
      const x0 = s.x0 + 2, x1 = s.x0 + 16;
      W().solid(world, li, x0, KERB, z, x1, KERB + 0.9, z + 1.6, 0x8a6a48, null, 'furniture', F().SOLID | F().SHOTS);
      world.physics.addBox(x0, KERB + 0.9, z, x1, KERB + 1.2, z + 1.6, 'furniture', F().SOLID | F().SHOTS); // the crates and the fruit
      for (let x = x0 + 0.1; x < x1 - 0.5; x += 0.8) {
        k++;
        li.box(x, KERB + 0.9, z + 0.1, x + 0.7, KERB + 1.02, z + 1.5, VH.col(0x9a7a50));
        for (let q = 0; q < 2; q++) C().blob(li, x + 0.35, KERB + 1.06, z + 0.45 + q * 0.7, 0.3, 0.1, 0.3, FRUIT[(k + q * 3) % FRUIT.length]);
      }
    }
    board(world, { x: s.x0 + 9, y: KERB + 3.4, z: s.zi + 0.1, yaw: 0, w: 5, h: 0.6, lines: ['FRUIT & VEG'], style: 'brand', colors: { bg: ['#2f9a45', '#1f7030'], fg: '#ffffff' }, frame: false, solid: false });
    // The bakery counter along the east wall: a glass case of loaves and buns, the ovens behind.
    const bx = s.x1 - 2.2;
    W().solid(world, li, bx - 0.8, KERB, s.zi + 2, bx + 0.6, KERB + 1.1, s.zi + 11, 0xc8a46a, null, 'furniture', F().SOLID | F().SHOTS);
    ctx.screen.box(bx - 0.75, KERB + 1.1, s.zi + 2.1, bx + 0.55, KERB + 1.5, s.zi + 10.9, VH.col(0xfff0d0, 0.7));
    for (let z = s.zi + 2.5; z < s.zi + 10.6; z += 0.6) C().blob(li, bx - 0.1, KERB + 1.18, z, 0.25, 0.1, 0.2, [0xc88a3a, 0xa86a2a, 0xe8c080][Math.round(z * 3) % 3]);
    li.box(s.x1 - 0.4, KERB, s.zi + 2, s.x1 - 0.32, KERB + 2.4, s.zi + 11, VH.col(0x8e959c));
    board(world, { x: s.x1 - 0.36, y: KERB + 3.2, z: s.zi + 6.5, yaw: -PI / 2, w: 4, h: 0.6, lines: ['THE BAKERY'], style: 'brand', colors: { bg: ['#b8742a', '#8a5420'], fg: '#ffffff' }, frame: false, solid: false });
    world.interactables.push({ id: 'retail_bakery', kind: 'retailBuy', x: bx - 2.0, y: KERB + 1, z: s.zi + 6.5, radius: 1.8, label: 'Buy a sausage roll ($2)', price: 2, heal: 12, what: 'bakery' });
    // The café in the south-east corner: tables and chairs by the glass.
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const x = s.x1 - 9 + i * 2.6, z = s.zf - 4.2 + j * 2.2;
      li.cylinder(x, KERB, z, 0.06, 0.06, 0.72, 6, VH.col(0x3a3f45), false);
      li.cylinder(x, KERB + 0.72, z, 0.45, 0.45, 0.04, 10, VH.col(0xf2f2ee), true);
      S().disc(world, x, z, 0.46, 0, KERB + 0.76, 'furniture', F().SOLID | F().SHOTS);
      for (const sd of [-1, 1]) {
        li.box(x + sd * 0.75 - 0.2, KERB + 0.42, z - 0.2, x + sd * 0.75 + 0.2, KERB + 0.47, z + 0.2, VH.col(0x2a8a3a));
        li.box(x + sd * 0.95 - 0.03, KERB + 0.47, z - 0.2, x + sd * 0.95 + 0.03, KERB + 0.9, z + 0.2, VH.col(0x2a8a3a));
        world.physics.addBox(x + sd * 0.75 - 0.24, 0, z - 0.22, x + sd * 0.75 + 0.24, KERB + 0.9, z + 0.22, 'furniture', F().SOLID | F().SHOTS);
      }
    }
    board(world, { x: s.x1 - 6.4, y: KERB + 3.3, z: s.zf - 0.45, yaw: PI, w: 3.4, h: 0.55, lines: ['CAFÉ'], style: 'brand', colors: { bg: ['#2f9a45', '#1f7030'], fg: '#ffffff' }, frame: false, solid: false });
    // The back wall's staff door and a cash machine on the front by the door.
    li.box(s.x0 + 18, KERB, s.zi + 0.04, s.x0 + 19.4, KERB + 2.2, s.zi + 0.08, VH.col(0x5a6068));
    board(world, { x: s.x0 + 18.7, y: KERB + 2.5, z: s.zi + 0.1, yaw: 0, w: 1.4, h: 0.3, lines: ['STAFF ONLY'], style: 'info', frame: false, solid: false });
    W().solid(world, ctx.prop, s.door + 3.2, KERB, s.zf + 0.02, s.door + 4.2, KERB + 1.9, s.zf + 0.5, 0x3a3f45, null, 'metal', F().SOLID | F().SHOTS);
    ctx.screen.box(s.door + 3.4, KERB + 1.2, s.zf + 0.51, s.door + 4.0, KERB + 1.6, s.zf + 0.52, VH.col(0x6ab8e8, 1.2));
  }

  /** The other stores' fronts: displays, counters (each a thing to look at or buy). */
  function dressStores(world) {
    const SH = (id) => RP.stores.find((q) => q.id === id);
    // Homestead: paint racks, a kitchen on show, a counter; tins of paint.
    {
      const s = SH('homestead'), ctx = world.ctxAt((s.x0 + s.x1) / 2, (s.zi + s.zf) / 2), li = ctx.interior;
      const PAINT = [0xf2f2ee, 0xe8d8b0, 0x8ab8d8, 0xd85a5a, 0x5a9a6a, 0xf2c61f, 0x7a5ab0, 0x3a3f45];
      for (let i = 0; i < 4; i++) {
        const x = s.x0 + 3 + i * 3.4;
        W().solid(world, li, x - 1.3, KERB, s.zi + 1, x + 1.3, KERB + 2.0, s.zi + 1.8, 0xd8d2c4, null, 'shelf', F().ALL);
        for (let r = 0; r < 4; r++) for (let q = 0; q < 6; q++) li.box(x - 1.2 + q * 0.4, KERB + 0.15 + r * 0.48, s.zi + 1.82, x - 0.9 + q * 0.4, KERB + 0.5 + r * 0.48, s.zi + 1.9, VH.col(PAINT[(i + r + q) % PAINT.length]));
      }
      // A kitchen on show: units, a worktop, wall cupboards.
      const kx = s.x1 - 10;
      W().solid(world, li, kx, KERB, s.zi + 1, kx + 7, KERB + 0.92, s.zi + 1.7, 0x5a7a9a, null, 'furniture', F().SOLID | F().SHOTS);
      li.box(kx - 0.02, KERB + 0.92, s.zi + 0.98, kx + 7.02, KERB + 0.97, s.zi + 1.74, VH.col(0xe8e4da));
      li.box(kx, KERB + 1.6, s.zi + 0.3, kx + 7, KERB + 2.4, s.zi + 0.7, VH.col(0x5a7a9a));
      W().solid(world, li, s.x1 - 4, KERB, s.zf - 4.5, s.x1 - 1, KERB + 1.05, s.zf - 3.7, 0xe07a1f, null, 'furniture', F().SOLID | F().SHOTS);
      world.interactables.push({ id: 'retail_homestead', kind: 'retailInfo', x: s.x1 - 2.5, y: KERB + 1, z: s.zf - 2.6, radius: 1.8, label: 'Ask about paint', what: 'homestead' });
      for (let i = 0; i < 4; i++) trolley(world, s.x0 + 2.2 + i * 0.75, s.zf - 2.5, PI, 0xe07a1f);
    }
    // Voltbox: a wall of tellies (they glow), games consoles to try, laptops on tables.
    {
      const s = SH('voltbox'), ctx = world.ctxAt((s.x0 + s.x1) / 2, (s.zi + s.zf) / 2), li = ctx.interior;
      const TV = [0x3a8ae8, 0xe85a3a, 0x3ae07a, 0xe8c83a, 0x8a5ae8];
      for (let r = 0; r < 3; r++) for (let q = 0; q < 6; q++) {
        const x = s.x0 + 3 + q * 3.9, y = KERB + 0.8 + r * 1.15;
        li.box(x - 1.6, y, s.zi + 0.05, x + 1.6, y + 0.95, s.zi + 0.15, VH.col(0x1b1d22));
        ctx.screen.box(x - 1.5, y + 0.05, s.zi + 0.16, x + 1.5, y + 0.9, s.zi + 0.17, VH.col(TV[(r * 2 + q) % TV.length], 1.1));
      }
      for (let i = 0; i < 3; i++) {
        const x = s.x0 + 6 + i * 8;
        W().solid(world, li, x - 1.8, KERB, s.zi + 5, x + 1.8, KERB + 0.9, s.zi + 6.4, 0xd8dcdf, null, 'furniture', F().SOLID | F().SHOTS);
        world.physics.addBox(x - 1.55, KERB + 0.9, s.zi + 5.2, x + 1.55, KERB + 1.3, s.zi + 5.85, 'furniture', F().SOLID | F().SHOTS); // the laptops
        for (let q = 0; q < 3; q++) {
          li.box(x - 1.5 + q * 1.1, KERB + 0.9, s.zi + 5.3, x - 0.9 + q * 1.1, KERB + 0.92, s.zi + 5.8, VH.col(0x3a3f45));
          ctx.screen.box(x - 1.5 + q * 1.1, KERB + 0.92, s.zi + 5.25, x - 0.9 + q * 1.1, KERB + 1.3, s.zi + 5.28, VH.col(0x6ab8e8, 0.9));
        }
      }
      W().solid(world, li, s.x1 - 6, KERB, s.zf - 4.5, s.x1 - 1.5, KERB + 1.05, s.zf - 3.7, 0x1f6fd8, null, 'furniture', F().SOLID | F().SHOTS);
      world.interactables.push({ id: 'retail_voltbox', kind: 'retailInfo', x: s.x0 + 14, y: KERB + 1, z: s.zi + 7.6, radius: 2.2, label: 'Try the new games console', what: 'voltbox' });
    }
    // Kitbag: bikes on a rack, football shirts, a ball cage, a treadmill.
    {
      const s = SH('kitbag'), ctx = world.ctxAt((s.x0 + s.x1) / 2, (s.zi + s.zf) / 2), li = ctx.interior;
      for (let i = 0; i < 5; i++) {
        const x = s.x0 + 3 + i * 2.2;
        for (const wz of [-0.55, 0.55]) C().wheel(li, x, KERB + 0.36, s.zi + 2 + wz, 0.34, 0.05, PI / 2, 0x1b1d22);
        li.box(x - 0.03, KERB + 0.36, s.zi + 1.45, x + 0.03, KERB + 0.95, s.zi + 2.55, VH.col([0xc8202a, 0x2a55a8, 0x3ae07a, 0xe8b21c, 0xf2f2ee][i]));
        world.physics.addBox(x - 0.1, 0, s.zi + 1.1, x + 0.1, KERB + 0.95, s.zi + 2.9, 'furniture', F().SOLID | F().SHOTS);
      }
      for (let i = 0; i < 8; i++) li.box(s.x0 + 14 + i * 1.3, KERB + 1.2, s.zi + 0.1, s.x0 + 14.9 + i * 1.3, KERB + 2.2, s.zi + 0.16, VH.col([0xc8202a, 0xf2f2ee, 0x2a55a8, 0x3a8a3a][i % 4]));
      W().solid(world, li, s.x1 - 5, KERB, s.zi + 4, s.x1 - 2, KERB + 1.4, s.zi + 6, 0x3a3f45, null, 'furniture', F().SOLID | F().SHOTS);
      for (let i = 0; i < 6; i++) C().blob(li, s.x1 - 4.5 + (i % 3) * 1.0, KERB + 1.6, s.zi + 4.5 + Math.floor(i / 3) * 1.0, 0.22, 0.22, 0.22, i % 2 ? 0xf2f2ee : 0xe8862a);
      W().solid(world, li, s.x1 - 6, KERB, s.zf - 4.5, s.x1 - 1.5, KERB + 1.05, s.zf - 3.7, 0xc8202a, null, 'furniture', F().SOLID | F().SHOTS);
      world.interactables.push({ id: 'retail_kitbag', kind: 'retailBuy', x: s.x1 - 3.7, y: KERB + 1, z: s.zf - 2.6, radius: 1.8, label: 'Buy an energy drink ($2)', price: 2, heal: 8, what: 'kitbag' });
    }
    // Paws & Claws: fish tanks (they glow), a hutch, sacks of food, the counter.
    {
      const s = SH('paws'), ctx = world.ctxAt((s.x0 + s.x1) / 2, (s.zi + s.zf) / 2), li = ctx.interior;
      for (let r = 0; r < 2; r++) for (let q = 0; q < 5; q++) {
        const x = s.x0 + 3 + q * 2.0, y = KERB + 0.5 + r * 0.9;
        li.box(x - 0.9, y - 0.05, s.zi + 0.1, x + 0.9, y, s.zi + 0.8, VH.col(0x2a2d31));
        ctx.screen.box(x - 0.85, y, s.zi + 0.12, x + 0.85, y + 0.75, s.zi + 0.78, VH.col(0x4ab8d8, 0.9));
        C().blob(li, x + 0.2 * (q % 2 ? 1 : -1), y + 0.35, s.zi + 0.79, 0.1, 0.05, 0.02, 0xf2a020);
      }
      world.physics.addBox(s.x0 + 2, 0, s.zi + 0.1, s.x0 + 12, KERB + 2.2, s.zi + 0.85, 'shelf', F().ALL);
      for (let i = 0; i < 5; i++) W().solid(world, li, s.x1 - 9 + i * 1.3, KERB, s.zi + 4, s.x1 - 8.1 + i * 1.3, KERB + 0.6 + (i % 2) * 0.25, s.zi + 4.7, [0xb89a6a, 0x8a5a2a][i % 2], null, 'crate', F().SOLID | F().SHOTS);
      W().solid(world, li, s.x1 - 6, KERB, s.zf - 4.5, s.x1 - 1.5, KERB + 1.05, s.zf - 3.7, 0x6a3a9a, null, 'furniture', F().SOLID | F().SHOTS);
      world.interactables.push({ id: 'retail_paws', kind: 'retailInfo', x: s.x0 + 7, y: KERB + 1, z: s.zi + 2.2, radius: 2.2, label: 'Look at the fish', what: 'paws' });
    }
  }

  // ------------------------------------------------------ the market hall
  // The plot (-313..-167, 391..651): Southshore Boulevard north, Southbay
  // Road south (the front), Birchwood Avenue west, Hollyhock Avenue east.
  // Market Lane runs straight through it north to south (x -258..-242): the
  // 'Hedge jumper' ramp (-250, 520, heading south) stands in it, its run-up
  // and landing are the lane. The hall is west of the lane, the market square
  // (stalls under gazebos, the food trucks, the clock, the car park) east.
  const MK = {
    x0: -313, x1: -167, z0: 391, z1: 651, e: 1.6,
    lane: [-258, -242],
    hall: { x0: -298, x1: -272, z0: 440, z1: 600, h: 7.5, rise: 4.5, door: 6 },
    cross: [514, 526], // the hall's cross aisle (side doors at z 520)
    rows: { w: -296, c: -285, e: -274, d: 3.5 }, // the stall rows' centre lines (the middle row is back to back)
    stallW: 5,
    sq: { x0: -240, x1: -169 },
    gaz: { z0: 397, z1: 466 }, // the outdoor stalls
    food: { z0: 472, z1: 560 }, // the food trucks and the tables
    park: { z0: 566, z1: 642 }, // the car park
    clock: { x: -180, z: 406 },
    fountain: { x: -205, z: 516, r: 4.5 },
    entries: { east: [596, 610], south: [-214, -202] },
  };
  const BRICK = 0x9c4a34, CREAM = 0xe8dcc0, IRON = 0x2f5a4a;

  /** Goods on a stall's counter (kind decides what), drawn on surf; u, v: the counter's top centre in the stall's frame. */
  const STALL_KINDS = {
    veg: { canopy: 0x2a8a3a, goods: [0xd8302a, 0xf2a020, 0x5aa83a, 0x3a7a2a, 0xe8d020, 0x8a3a8a, 0xc8b060, 0xf27a2a] },
    fruit: { canopy: 0xe8862a, goods: [0xd8302a, 0xf2c61f, 0x5aa83a, 0xf27a2a, 0x8a2a5a, 0xe85a5a, 0xf2e05a] },
    fish: { canopy: 0x2a6ab8, goods: [0xb8c4cc, 0x8e9aa4, 0xd8a0a0, 0xa8b4bc] },
    flowers: { canopy: 0xd85a9a, goods: [0xd8302a, 0xf2c61f, 0xf2f2ee, 0xd85a9a, 0x8a5ae8, 0xf27a2a, 0xe8a0c8] },
    bakery: { canopy: 0xb8742a, goods: [0xc88a3a, 0xa86a2a, 0xe8c080, 0xd8a050] },
    cheese: { canopy: 0xe8c83a, goods: [0xf2d860, 0xe8c040, 0xf8f0d0, 0xd89a30] },
    sweets: { canopy: 0xe85a9a, goods: [0xf25a8a, 0x5ab8f2, 0xf2e05a, 0x8ae85a, 0xf2a020, 0xc85ae8] },
    books: { canopy: 0x5a3a8a, goods: [0xc8202a, 0x2a55a8, 0x3a8a3a, 0xe8b21c, 0x3a3f45, 0xf2f2ee, 0x8a5a2a] },
    deli: { canopy: 0x6a8a2a, goods: [0x5a7a2a, 0x3a2a2a, 0xc8302a, 0xe8d8a0, 0x8a5a3a] },
    bric: { canopy: 0x3a6a8a, goods: [0xc8ccd0, 0x8a5a2a, 0xe8b21c, 0x2a55a8, 0xc8202a, 0xf2f2ee] },
  };

  /**
   * A market stall facing yaw (the customers' side): a counter with the
   * goods on it, shelves behind, corner posts, a coloured fascia with the
   * stall's name and a canopy. w wide (along the row), d deep. Solid.
   * closed: the shutter is down.
   */
  function stall(world, x, z, yaw, w, d, kind, name, seed, closed) {
    const ctx = world.ctxAt(x, z), li = ctx.interior;
    const K = STALL_KINDS[kind] || STALL_KINDS.bric;
    const fr = C().frame(x, z, yaw);
    const ob = (f, r, hf, hr, y0, y1, hex) => {
      const [px, pz] = fr(f, r);
      li.orientedBox(px, pz, hr, hf, yaw, KERB + y0, KERB + y1, Array.isArray(hex) ? hex : VH.col(hex));
    };
    const col = (f, r, hf, hr, y0, y1) => {
      const [px, pz] = fr(f, r);
      world.physics.addOrientedBox(px, pz, hr, hf, yaw, y0 > 0.3 ? KERB + y0 : 0, KERB + y1, 'furniture', F().SOLID | F().SHOTS);
    };
    const hw = w / 2 - 0.12, fc = d / 2 - 0.45;
    // The frame: posts at the front corners, a fascia in the stall's colour, a canopy.
    for (const s of [-1, 1]) {
      ob(d / 2 - 0.08, s * hw, 0.05, 0.05, 0, 2.75, 0x3a3f45);
      col(d / 2 - 0.08, s * hw, 0.07, 0.07, 0, 2.75);
    }
    ob(d / 2 - 0.06, 0, 0.04, hw + 0.05, 2.4, 2.75, K.canopy);
    ob(0, 0, d / 2, hw + 0.05, 2.75, 2.8, VH.colMul(VH.col(K.canopy), 0.85));
    if (name) board(world, { x: fr(d / 2 - 0.01, 0)[0], y: KERB + 2.575, z: fr(d / 2 - 0.01, 0)[1], yaw, w: Math.min(w - 0.5, 4.2), h: 0.3, lines: [name], style: 'brand', colors: { bg: ['#' + K.canopy.toString(16).padStart(6, '0'), '#' + VH.colMul(VH.col(K.canopy), 0.7).map((v) => Math.round(Math.min(1, v) * 255).toString(16).padStart(2, '0')).join('')], fg: '#ffffff' }, frame: false, solid: false, ppm: 60 });
    if (closed) {
      // The shutter down: slats from the counter line to the fascia.
      ob(d / 2 - 0.1, 0, 0.04, hw, 0, 2.4, 0x8e959c);
      for (let y = 0.2; y < 2.4; y += 0.3) ob(d / 2 - 0.05, 0, 0.01, hw, y, y + 0.03, 0x6a7078);
      col(d / 2 - 0.1, 0, 0.08, hw, 0, 2.4);
      return;
    }
    // The back shelves with stock, the counter at the front.
    ob(-d / 2 + 0.3, 0, 0.25, hw, 0, 1.9, 0x8a6a48);
    col(-d / 2 + 0.3, 0, 0.27, hw, 0, 1.9);
    let k = seed;
    for (const ly of [0.55, 1.05, 1.5]) for (let r = -hw + 0.3; r < hw - 0.2; r += 0.55) {
      k++;
      ob(-d / 2 + 0.58, r, 0.04, 0.22, ly, ly + 0.32, K.goods[(k * 7) % K.goods.length]);
    }
    ob(fc, 0, 0.4, hw, 0, 0.92, kind === 'fish' ? 0xe8eef0 : 0x7a5a3a);
    ob(fc, 0, 0.42, hw + 0.02, 0.92, 0.97, kind === 'fish' ? 0xc8d4d8 : 0xb89a6a);
    col(fc, 0, 0.42, hw + 0.02, 0, 1.3);
    // The goods on the counter.
    for (let r = -hw + 0.3; r < hw - 0.2; r += 0.5) for (const f of [fc - 0.2, fc + 0.2]) {
      k++;
      const c = K.goods[(k * 5 + 3) % K.goods.length];
      const [px, pz] = fr(f, r);
      if (kind === 'veg' || kind === 'fruit') {
        ob(f, r, 0.18, 0.22, 0.97, 1.05, 0x9a7a50);
        C().blob(li, px, KERB + 1.1, pz, 0.2, 0.08, 0.2, c);
      } else if (kind === 'fish') {
        ob(f, r, 0.16, 0.05, 0.97, 1.03, c);
        if (k % 4 === 0) C().blob(li, px, KERB + 1.03, pz, 0.05, 0.04, 0.05, 0xf2e05a);
      } else if (kind === 'flowers') {
        li.cylinder(px, KERB + 0.97, pz, 0.12, 0.14, 0.25, 6, VH.col(0x2a4a3a), true);
        C().blob(li, px, KERB + 1.3, pz, 0.18, 0.12, 0.18, c);
      } else if (kind === 'bakery' || kind === 'cheese') {
        if (kind === 'cheese' && k % 2) li.cylinder(px, KERB + 0.97, pz, 0.16, 0.16, 0.12, 8, VH.col(c), true);
        else C().blob(li, px, KERB + 1.03, pz, 0.18, 0.07, 0.11, c);
      } else if (kind === 'sweets') {
        li.cylinder(px, KERB + 0.97, pz, 0.08, 0.08, 0.24, 6, VH.col(c, 1), true);
      } else if (kind === 'books') {
        ob(f, r, 0.14, 0.2, 0.97, 1.03 + (k % 3) * 0.03, c);
      } else {
        ob(f, r, 0.12, 0.15, 0.97, 1.08 + (k % 2) * 0.06, c);
      }
    }
    if (kind === 'bakery') ctx.screen.orientedBox(fr(fc + 0.1, 0)[0], fr(fc + 0.1, 0)[1], hw - 0.1, 0.02, yaw, KERB + 0.97, KERB + 1.28, VH.col(0xfff0d0, 0.6)); // solidity: passable (the cake case's glass, inside the counter's collider)
  }

  function buildMarket(world) {
    const WN = W(), M = MK, e = M.e;
    // The ground: the lane's tarmac, the hall's plazas paved in stone, the square in brick paviors.
    WN.pave(world, M.lane[0], M.z0 + e, M.lane[1], M.z1 - e, 0x8e8e8e, 'asphaltTop', KERB + 0.012);
    WN.pave(world, M.x0 + e, M.z0 + e, M.lane[0], M.z1 - e, 0xd8ccb4, 'plazaTop', KERB + 0.02);
    WN.pave(world, M.lane[1], M.z0 + e, M.x1 - e, M.park.z0, 0xc8a890, 'plazaTop', KERB + 0.02);
    WN.pave(world, M.lane[1], M.park.z0, M.x1 - e, M.z1 - e, 0xa8a8a8, 'asphaltTop', KERB + 0.012);
    buildHall(world);
    buildHallStalls(world);
    buildHallOutside(world);
    buildLane(world);
    buildSquare(world);
    buildFoodCourt(world);
    buildMarketPark(world);
  }

  /** The hall: brick walls with tall windows, doors at both ends and the cross aisle, a slate roof with a glazed lantern, iron trusses. */
  function buildHall(world) {
    const WN = W(), H = MK.hall, y0 = KERB, top = y0 + H.h, cx = (H.x0 + H.x1) / 2;
    const glass = [];
    for (const side of ['w', 'e']) for (let z = H.z0 + 8; z < H.z1 - 4; z += 8) {
      if (Math.abs(z - 520) < 6) continue;
      glass.push({ side, a0: z - 1.6, a1: z + 1.6, top: 5.6 });
    }
    glass.push({ side: 'n', a0: cx - 9, a1: cx - 5, top: 5.6 }, { side: 'n', a0: cx + 5, a1: cx + 9, top: 5.6 });
    glass.push({ side: 's', a0: cx - 9, a1: cx - 5, top: 5.6 }, { side: 's', a0: cx + 5, a1: cx + 9, top: 5.6 });
    const ctx = room(world, H, {
      h: H.h, t: 0.5, wall: BRICK, lining: CREAM, roof: false, floor: 0x9a9284, lights: 0, trim: 0x2f3a34, glassHex: 0xb8dce8,
      doors: [{ side: 'n', at: cx, w: H.door, h: 4.6 }, { side: 's', at: cx, w: H.door, h: 4.6 }, { side: 'w', at: 520, w: 3.2, h: 3.0 }, { side: 'e', at: 520, w: 3.2, h: 3.0 }],
      glass,
    });
    // Brick pilasters between the windows (and at the corners), a stone band at the eaves.
    for (const x of [H.x0 - 0.25, H.x1 + 0.25]) for (let z = H.z0 + 4; z <= H.z1 - 3.9; z += 8) {
      if (Math.abs(z - 520) < 2.5) continue;
      S().air(world, ctx.b, x - 0.25, 0, z - 0.45, x + 0.25, top, z + 0.45, VH.colMul(VH.col(BRICK), 0.85), 'building', F().ALL);
    }
    for (const [x0, z0, x1, z1] of [[H.x0 - 0.1, H.z0 - 0.1, H.x1 + 0.1, H.z0 + 0.4], [H.x0 - 0.1, H.z1 - 0.4, H.x1 + 0.1, H.z1 + 0.1], [H.x0 - 0.1, H.z0, H.x0 + 0.4, H.z1], [H.x1 - 0.4, H.z0, H.x1 + 0.1, H.z1]]) ctx.prop.box(x0, top - 0.5, z0, x1, top, z1, VH.col(0xe8e0cc));
    // The roof: slate slopes (ridge along z) with the gables filled, the glazed lantern along the ridge.
    const span = H.x1 - H.x0;
    WN.gable(ctx.b, H.x0 - 0.5, H.z0 - 0.4, H.x1 + 0.5, H.z1 + 0.4, top, H.rise, 'z', 0x4a5058, BRICK);
    // The gables from inside (cream), and the inner skin of the roof (lit, never in the roof's own shadow), short of the ridge.
    for (const z of [H.z0 + 0.5, H.z1 - 0.5]) ctx.interior.polygon(z < (H.z0 + H.z1) / 2 ? [[H.x1, top, z], [cx, top + H.rise, z], [H.x0, top, z]] : [[H.x0, top, z], [cx, top + H.rise, z], [H.x1, top, z]], VH.col(CREAM));
    const ang = Math.atan2(H.rise, span / 2);
    for (const s of [-1, 1]) {
      const run = span / 2 - 3.2, mx = cx + s * (3.2 + run / 2), my = top - 0.35 + (H.rise * (span / 2 - 3.2 - run / 2)) / (span / 2);
      WN.tiltBox(ctx.interior, mx, my, (H.z0 + H.z1) / 2, run / Math.cos(ang) + 0.1, 0.06, H.z1 - H.z0 - 1, 0, 0, VH.col(0xd8d0bc));
      // (tiltBox rolls about X: for slopes across x, turn the box a quarter and roll it.)
    }
    world.physics.addBox(H.x0, top, H.z0, H.x1, top + H.rise, H.z1, 'building', F().CAMERA | F().SHOTS);
    // The lantern: glazed sides, a low cap; inside, a bright strip of sky along the ridge.
    const ly = top + H.rise - 0.6;
    ctx.prop.box(cx - 3.2, ly, H.z0 + 6, cx + 3.2, ly + 0.3, H.z1 - 6, VH.col(0x3a3f45));
    ctx.screen.box(cx - 3.0, ly + 0.3, H.z0 + 6.2, cx + 3.0, ly + 1.6, H.z1 - 6.2, VH.col(0xa8d4e8, 0.6));
    W().gable(ctx.prop, cx - 3.6, H.z0 + 5.8, cx + 3.6, H.z1 - 5.8, ly + 1.6, 0.8, 'z', 0x3a3f45, 0x3a3f45);
    ctx.screen.box(cx - 3.0, ly - 0.02, H.z0 + 6.2, cx + 3.0, ly, H.z1 - 6.2, VH.col(0xe8f4fa, 1.25), { bottom: true });
    // Iron: a truss every 8 m (a tie at the eaves, rafters to the ridge, a king post), columns down the middle row.
    const iron = VH.col(IRON);
    for (let z = H.z0 + 8; z < H.z1 - 4; z += 8) {
      WN.beam(ctx.interior, H.x0 + 0.5, top - 0.6, z, H.x1 - 0.5, top - 0.6, z, 0.18, iron);
      WN.beam(ctx.interior, H.x0 + 0.5, top - 0.5, z, cx - 3.2, ly - 0.05, z, 0.16, iron);
      WN.beam(ctx.interior, H.x1 - 0.5, top - 0.5, z, cx + 3.2, ly - 0.05, z, 0.16, iron);
      WN.beam(ctx.interior, cx, top - 0.6, z, cx, ly, z, 0.12, iron);
      for (const s of [-1, 1]) WN.beam(ctx.interior, cx + s * 6, top - 0.6, z, cx + s * 3.2, ly - 0.05, z, 0.1, iron);
      if (Math.abs(z - 520) > 5) S().drum(world, ctx.interior, MK.rows.c, KERB, z, 0.16, H.h - 0.6, 8, IRON, 'pole', F().SOLID | F().SHOTS);
      // Pendant lamps over the two aisles.
      for (const x of [(MK.rows.w + MK.rows.c) / 2, (MK.rows.c + MK.rows.e) / 2]) {
        ctx.interior.box(x - 0.02, 4.6, z - 0.02, x + 0.02, top - 0.6, z + 0.02, VH.col(0x2a2d31));
        ctx.interior.cylinder(x, 4.35, z, 0.5, 0.12, 0.3, 8, iron, true);
        ctx.screen.cylinder(x, 4.3, z, 0.42, 0.42, 0.05, 8, VH.col(0xfff0d0, 2.0), true);
      }
    }
  }

  /** The stalls: four rows down the hall (the middle two back to back), the cross aisle's tea stall and tables. */
  function buildHallStalls(world) {
    const H = MK.hall, R = MK.rows, d = R.d, w = MK.stallW;
    // What sells where: produce and flowers at the north end, fish and the deli in the middle, bakery and the rest south.
    const NAMES = {
      veg: ["GREENWAY'S GREENGROCER", 'HARLOW FRUIT & VEG', 'PATEL & SONS VEG', 'ROOTS & SHOOTS'],
      fruit: ['BERRY GOOD FRUIT', 'THE ORCHARD STALL', 'TOP BANANA'],
      flowers: ['PETAL & STEM', 'BLOOMS OF SOUTHGATE', 'BUCKETS OF SUNSHINE'],
      fish: ['SALT & SILVER', 'THE CATCH OF THE DAY', 'HARBOUR FRESH FISH'],
      deli: ['OLIVE & ONION DELI', 'THE PICKLE JAR', 'SPICE ROUTE'],
      cheese: ['THE CHEESE WHEEL', 'SAY CHEESE'],
      bakery: ['UPPER CRUST BAKERY', 'THE BREAD BIN', 'RISE & SHINE'],
      sweets: ['SHERBET LANE', 'THE HUMBUG'],
      books: ['PAGE TURNERS', 'VINYL HOLLOW', 'COMICS CORNER'],
      bric: ['KEYS CUT · SHOES MENDED', 'PHONE FIX', 'SOCKS & SMALLS', 'TOY CHEST', 'HONEY POT', 'KNIT ONE'],
    };
    const used = {};
    const nameFor = (kind) => {
      const L = NAMES[kind];
      used[kind] = (used[kind] || 0) + 1;
      return L[(used[kind] - 1) % L.length];
    };
    const kindAt = (z, rowIdx, i) => {
      if (z < 470) return ['flowers', 'veg', 'fruit', 'veg'][(rowIdx + i) % 4];
      if (z < 514) return ['veg', 'fruit', 'cheese', 'deli', 'books'][(rowIdx * 2 + i) % 5];
      if (z < 560) return ['fish', 'deli', 'fish', 'bric', 'sweets'][(rowIdx * 3 + i) % 5];
      return ['bakery', 'bric', 'books', 'sweets', 'bakery', 'bric'][(rowIdx + i * 2) % 6];
    };
    let seed = 11;
    const rows = [[R.w, PI / 2], [R.c - d / 2, -PI / 2], [R.c + d / 2, PI / 2], [R.e, -PI / 2]];
    for (const [z0, z1] of [[H.z0 + 7, MK.cross[0]], [MK.cross[1], H.z1 - 7]]) {
      const n = Math.floor((z1 - z0) / w);
      rows.forEach(([x, yaw], ri) => {
        for (let i = 0; i < n; i++) {
          const z = z0 + (i + 0.5) * w + ((z1 - z0) - n * w) / 2;
          seed++;
          // A walk-through gap halfway down each half, through the middle rows.
          if ((ri === 1 || ri === 2) && i === Math.floor(n / 2)) continue;
          const kind = kindAt(z, ri, i);
          const closed = (seed * 37) % 11 === 0;
          stall(world, x, z, yaw, w, d, kind, closed ? null : nameFor(kind), seed, closed);
          if (!closed && (seed * 13) % 7 === 0) MK.buys = MK.buys || [];
          if (!closed) (MK.stallSpots = MK.stallSpots || []).push({ x, z, yaw, kind });
        }
      });
    }
    // The things to buy: one of each kind that sells food or flowers.
    const fr = (s) => C().frame(s.x, s.z, s.yaw)(MK.rows.d / 2 + 1.0, 0);
    const ITEMS = { fruit: ['a bag of cherries', 2, 8], bakery: ['a jam doughnut', 1, 6], cheese: ['a wedge of Southgate Blue', 3, 10], sweets: ['a quarter of rhubarb and custards', 1, 4], flowers: ['a bunch of sunflowers', 4, 0], fish: ['a pot of prawns', 3, 10] };
    for (const kind of Object.keys(ITEMS)) {
      const s = (MK.stallSpots || []).find((q) => q.kind === kind);
      if (!s) continue;
      const [ix, iz] = fr(s);
      world.interactables.push({ id: 'market_' + kind, kind: 'marketBuy', x: ix, y: KERB + 1, z: iz, radius: 1.5, label: 'Buy ' + ITEMS[kind][0] + ' ($' + ITEMS[kind][1] + ')', price: ITEMS[kind][1], heal: ITEMS[kind][2], what: kind, name: ITEMS[kind][0] });
    }
    // The cross aisle: the Kettle tea stall in the middle and its tables either side.
    const cz = (MK.cross[0] + MK.cross[1]) / 2, ctx = world.ctxAt(R.c, cz), li = ctx.interior;
    W().solid(world, li, R.c - 2.2, KERB, cz - 1.6, R.c + 2.2, KERB + 1.0, cz + 1.6, 0x2f5a4a, null, 'furniture', F().SOLID | F().SHOTS);
    li.box(R.c - 2.25, KERB + 1.0, cz - 1.65, R.c + 2.25, KERB + 1.05, cz + 1.65, VH.col(0xb89a6a));
    li.cylinder(R.c - 1.2, KERB + 1.05, cz, 0.25, 0.25, 0.5, 8, VH.col(0xc8ccd0), true); // the urn
    world.physics.addBox(R.c - 1.45, KERB + 1.05, cz - 0.25, R.c - 0.95, KERB + 1.55, cz + 0.25, 'furniture', F().SOLID | F().SHOTS);
    for (const s of [-1, 1]) S().drum(world, li, R.c + s * 2.1, KERB, cz, 0.06, 2.8, 6, IRON, 'pole', F().SOLID | F().SHOTS);
    li.box(R.c - 2.4, KERB + 2.8, cz - 1.8, R.c + 2.4, KERB + 2.9, cz + 1.8, VH.col(0x2f5a4a), { bottom: true });
    board(world, { x: R.c, y: KERB + 3.25, z: cz, yaw: PI / 2, w: 3.6, h: 0.6, lines: ['THE KETTLE', 'Tea · Toast · Cake'], style: 'brand', colors: { bg: ['#2f5a4a', '#1f4034'], fg: '#f2e6c8' }, frame: 0x2f5a4a, twoSided: true, solid: false });
    world.interactables.push({ id: 'market_tea', kind: 'marketBuy', x: R.c - 3.2, y: KERB + 1, z: cz, radius: 1.6, label: 'Buy a tea and a slice of cake ($3)', price: 3, heal: 15, what: 'tea', name: 'a tea and a slice of cake' });
    for (const x of [R.w + 3.6, R.e - 3.6]) for (const dz of [-3.2, 3.2]) {
      const tz = cz + dz * 0.55;
      li.cylinder(x, KERB, tz, 0.06, 0.06, 0.74, 6, VH.col(0x2a2d31), false);
      li.cylinder(x, KERB + 0.74, tz, 0.5, 0.5, 0.04, 10, VH.col(0xf2ece0), true);
      S().disc(world, x, tz, 0.5, 0, KERB + 0.78, 'furniture', F().SOLID | F().SHOTS);
      for (const s of [-1, 1]) {
        li.box(x + s * 0.8 - 0.2, KERB + 0.44, tz - 0.2, x + s * 0.8 + 0.2, KERB + 0.48, tz + 0.2, VH.col(IRON));
        li.box(x + s * 1.0 - 0.03, KERB + 0.48, tz - 0.2, x + s * 1.0 + 0.03, KERB + 0.92, tz + 0.2, VH.col(IRON));
        world.physics.addBox(x + s * 0.8 - 0.24, 0, tz - 0.22, x + s * 0.8 + 0.24, KERB + 0.92, tz + 0.22, 'furniture', F().SOLID | F().SHOTS);
      }
    }
    // The noticeboards inside the end doors.
    for (const [z, yaw] of [[H.z0 + 0.56, 0], [H.z1 - 0.56, PI]]) {
      for (const s of [-1, 1]) board(world, { x: (H.x0 + H.x1) / 2 + s * 6.5, y: KERB + 1.8, z, yaw, w: 2.2, h: 1.2, lines: s < 0 ? ['MARKET DAYS', 'Mon–Sat 8 till 6', 'Sunday: car boot'] : ['THIS WEEK', 'Pumpkin weigh-off Sat', 'Choir on the square Sun'], style: 'info', frame: 0x5a3a28, solid: false });
    }
  }

  /** Outside the hall: the end façades (signs, a clock, lamps), the plazas, the strips each side. */
  function buildHallOutside(world) {
    const WN = W(), H = MK.hall, M = MK, cx = (H.x0 + H.x1) / 2, top = KERB + H.h;
    for (const [z, yaw, out] of [[H.z0, PI, -1], [H.z1, 0, 1]]) {
      const c = world.ctxAt(cx, z);
      // The stone arch round the doors, the name over them, a round window in the gable.
      for (const s of [-1, 1]) S().air(world, c.prop, cx + s * (H.door / 2 + 0.35) - 0.35, 0, Math.min(z, z + out * 0.35), cx + s * (H.door / 2 + 0.35) + 0.35, KERB + 5.4, Math.max(z, z + out * 0.35), 0xe8e0cc, 'building', F().ALL);
      c.prop.box(cx - H.door / 2 - 0.7, KERB + 4.6, Math.min(z, z + out * 0.35), cx + H.door / 2 + 0.7, KERB + 5.4, Math.max(z, z + out * 0.35), VH.col(0xe8e0cc));
      VH.Landmarks.sign(world, { x: cx, y: KERB + 6.3, z: z + out * 0.3, yaw, w: 12, h: 1.3, lines: ['SOUTHGATE MARKET HALL'], style: 'plaque', oneSided: true });
      c.screen.cylinder(cx, top + 1.2, z + out * 0.27, 1.1, 1.1, 0.02, 16, VH.col(0xb8dce8, 0.7), true);
      board(world, { x: cx, y: top + 3.0, z: z + out * 0.06, yaw, w: 2.2, h: 0.55, lines: ['1898'], style: 'plaque', frame: false, solid: false });
      // Lamps either side of the doors.
      for (const s of [-1, 1]) WN.lamp(world, cx + s * 5.2, z + out * 0.5, 0xffe8b0, 2.4, 0.5, KERB + 3.4);
      for (const s of [-1, 1]) world.physics.addBox(cx + s * 5.2 - 0.18, KERB + 3.4, Math.min(z, z + out * 0.66), cx + s * 5.2 + 0.18, KERB + 3.95, Math.max(z, z + out * 0.66), 'pole', F().SOLID | F().SHOTS);
    }
    // The north plaza: flower barrows, the Market Porter statue, trees and benches.
    const nz = (M.z0 + H.z0) / 2;
    const pc = world.ctxAt(cx, nz);
    S().air(world, pc.concrete, cx - 1.4, 0, nz - 1.4, cx + 1.4, KERB + 1.2, nz + 1.4, 0xd8d0c0, 'stone', F().ALL);
    // The porter: a bronze figure pushing a barrow (blocks and a wheel), on the plinth.
    const bronze = VH.col(0x6a5a3a), py = KERB + 1.2;
    pc.prop.box(cx - 0.25, py, nz + 0.1, cx + 0.25, py + 0.9, nz + 0.45, bronze);
    pc.prop.box(cx - 0.3, py + 0.9, nz + 0.05, cx + 0.3, py + 1.6, nz + 0.5, bronze);
    C().blob(pc.prop, cx, py + 1.8, nz + 0.25, 0.17, 0.2, 0.17, 0x6a5a3a);
    pc.prop.box(cx - 0.5, py + 0.5, nz - 1.1, cx + 0.5, py + 0.9, nz - 0.1, bronze);
    for (const s of [-1, 1]) WN.beam(pc.prop, cx + s * 0.45, py + 1.1, nz + 0.1, cx + s * 0.45, py + 0.85, nz - 0.3, 0.07, bronze);
    C().wheel(pc.prop, cx, py + 0.28, nz - 1.2, 0.28, 0.08, 0, 0x6a5a3a);
    world.physics.addBox(cx - 0.6, py, nz - 1.4, cx + 0.6, py + 2.0, nz + 0.6, 'monument', F().ALL);
    board(world, { x: cx, y: KERB + 0.75, z: nz + 1.42, yaw: 0, w: 2.2, h: 0.6, lines: ['THE MARKET PORTER', 'For all who carried'], style: 'plaque', frame: false, solid: false });
    for (const [x, z] of [[cx - 10, nz - 10], [cx + 10, nz - 10], [cx - 10, nz + 10], [cx + 10, nz + 10]]) world.addProp('treeB', x, KERB, z, x, 1.0);
    for (const [x, z, yaw] of [[cx - 5, nz - 6, 0], [cx + 5, nz - 6, 0], [cx - 5, nz + 6, PI], [cx + 5, nz + 6, PI]]) bench(world, x, z, yaw);
    // Flower barrows by the north doors and in the front plaza (a cart of buckets under a little canopy).
    const barrow = (x, z, yaw) => {
      const ctx = world.ctxAt(x, z);
      const fr = C().frame(x, z, yaw);
      const ob = (f, r, hf, hr, y0, y1, hex) => { const [px, pz] = fr(f, r); ctx.detail.orientedBox(px, pz, hr, hf, yaw, KERB + y0, KERB + y1, VH.col(hex)); };
      ob(0, 0, 0.7, 1.2, 0.5, 0.75, 0x2f5a4a);
      for (const s of [-1, 1]) C().wheel(ctx.detail, fr(0, s * 1.1)[0], KERB + 0.4, fr(0, s * 1.1)[1], 0.4, 0.06, yaw + PI / 2, 0x3a2a1a);
      const FL = STALL_KINDS.flowers.goods;
      let k = Math.round(x);
      for (let f = -0.45; f < 0.5; f += 0.45) for (let r = -0.9; r < 1.0; r += 0.45) {
        k++;
        const [px, pz] = fr(f, r);
        ctx.detail.cylinder(px, KERB + 0.75, pz, 0.12, 0.14, 0.25, 6, VH.col(0x2a4a3a), true);
        C().blob(ctx.detail, px, KERB + 1.12, pz, 0.18, 0.13, 0.18, FL[(k * 3) % FL.length]);
      }
      for (const s of [-1, 1]) ob(0, s * 1.15, 0.03, 0.03, 0.75, 2.4, 0x2f5a4a);
      ob(0, 0, 0.85, 1.35, 2.4, 2.5, 0xd85a9a);
      world.physics.addOrientedBox(x, z, 1.3, 0.8, yaw, 0, KERB + 1.35, 'furniture', F().SOLID | F().SHOTS);
    };
    for (const [x, z, yaw] of [[cx - 9, H.z0 - 4, 0], [cx + 9, H.z0 - 4, 0], [cx - 9, H.z1 + 4, PI], [cx + 9, H.z1 + 4, PI]]) barrow(x, z, yaw);
    // The front plaza on Southbay Road: the market's arch at the pavement, trees, bike racks.
    const fz = M.z1 - M.e - 1.2;
    const ac = world.ctxAt(cx, fz);
    for (const s of [-1, 1]) S().drum(world, ac.prop, cx + s * 5, KERB, fz, 0.22, 5.2, 10, IRON, 'pole', F().SOLID | F().SHOTS);
    ac.prop.box(cx - 5.4, KERB + 5.2, fz - 0.15, cx + 5.4, KERB + 5.5, fz + 0.15, VH.col(IRON));
    VH.Landmarks.sign(world, { x: cx, y: KERB + 4.55, z: fz, yaw: 0, w: 9.4, h: 1.1, lines: ['SOUTHGATE MARKET'], style: 'brand', colors: { bg: ['#2f5a4a', '#1f4034'], fg: '#f2e6c8' }, twoSided: true, frame: IRON });
    for (const [x, z] of [[cx - 12, (H.z1 + M.z1) / 2], [cx + 12, (H.z1 + M.z1) / 2], [M.x0 + 5, H.z1 + 6], [M.x0 + 5, H.z0 - 6]]) world.addProp('treeB', x, KERB, z, x, 1.0);
    for (let i = 0; i < 6; i++) {
      const x = cx - 14 + i * 1.0;
      const c = world.ctxAt(x, fz - 6);
      c.detail.box(x - 0.03, KERB, fz - 6.4, x + 0.03, KERB + 0.8, fz - 5.6, VH.col(0x8e959c));
      c.detail.box(x - 0.03, KERB + 0.74, fz - 6.4, x + 0.03, KERB + 0.8, fz - 5.6, VH.col(0x8e959c));
    }
    world.physics.addBox(cx - 14.1, 0, fz - 6.45, cx - 8.9, KERB + 0.8, fz - 5.55, 'railing', F().SOLID | F().SHOTS);
    // The west strip along Birchwood Avenue: trees, benches and bins, the side door's porch at the cross aisle.
    for (let z = H.z0 + 6; z < H.z1 - 4; z += 16) {
      if (Math.abs(z - 520) < 8) continue;
      world.addProp('treeB', M.x0 + 6, KERB, z, z, 0.95);
      bench(world, H.x0 - 3, z + 8, -PI / 2);
    }
    for (let z = H.z0 + 20; z < H.z1; z += 48) world.addProp('streetlight', M.x0 + 0.5, KERB, z, -PI / 2, 1);
    // Between the hall and the lane: the traders' loading strip (vans, crates, bins).
    const LX = (H.x1 + M.lane[0]) / 2;
    T().van(world, LX + 1, 462, 0, { hex: 0xf2f2ee, stripe: 0x2a8a3a });
    T().van(world, LX + 1, 580, PI, { hex: 0x2a55a8, stripe: 0xf2f2ee });
    for (const z of [474, 476.2, 566, 568.2]) S().air(world, world.ctxAt(H.x1 + 1.2, z).detail, H.x1 + 0.6, KERB, z - 0.9, H.x1 + 1.8, KERB + 0.9, z + 0.9, 0x9a7a50, 'crate', F().SOLID | F().SHOTS);
    for (const z of [492, 548]) {
      S().obox(world, world.ctxAt(H.x1 + 1.6, z).prop, H.x1 + 1.6, z, 1.0, 0.7, 0, KERB, KERB + 1.3, 0x2a6a3a, 'metal', F().ALL);
    }
    for (const z of [450, 590]) T().paint(world, LX, z, 2.4, 6, 0, 0xf2c61f, KERB + 0.024);
  }

  /** Market Lane: the tarmac through the plot, the ramp's run-up and landing kept clear, bollards along its sides, signs at both ends. */
  function buildLane(world) {
    const WN = W(), M = MK, L = M.lane, e = M.e;
    for (const x of L) WN.mark(world, x + (x === L[0] ? 0.2 : -0.35), M.z0 + 4, x + (x === L[0] ? 0.35 : -0.2), M.z1 - 4, 0xf4f4ef);
    // Bollards along both sides (crossings at the hall's doors and the north and south ends).
    for (const x of [L[0] - 0.6, L[1] + 0.6]) for (let z = M.z0 + 8; z < M.z1 - 6; z += 4) {
      if (Math.abs(z - 440) < 4 || Math.abs(z - 600) < 4 || Math.abs(z - 520) < 3) continue;
      world.addProp('bollard', x, KERB, z, 0, 1);
    }
    for (const z of [440, 600]) for (let x = L[0] + 1; x < L[1] - 1; x += 1.4) WN.mark(world, x, z - 2.2, x + 0.7, z + 2.2, 0xf4f4ef);
    for (const [z, yaw] of [[M.z0 + e + 3, PI], [M.z1 - e - 3, 0]]) postBoard(world, { x: L[0] - 2.2, y: KERB + 2.0, z, yaw, w: 2.2, h: 0.8, lines: ['MARKET LANE', 'Slow · 10 mph'], style: 'info', twoSided: true });
    // The ramp's lane markings: the chevrons painted on the run-up.
    for (let z = 462; z < 508; z += 8) for (const s of [-1, 1]) T().paint(world, -250 + s * 1.1, z, 0.18, 1.4, s * 0.6, 0xf2c61f, KERB + 0.022);
  }

  /** The market square east of the lane: rows of stalls under gazebos, the clock tower. */
  function buildSquare(world) {
    const M = MK, Q = M.sq, G = M.gaz, TK = T();
    const KINDS = ['veg', 'flowers', 'bric', 'fruit', 'books', 'sweets', 'deli', 'bric'];
    const COLS = [0xc8202a, 0x2a55a8, 0x2a8a3a, 0xe8862a, 0xf2f2ee, 0x6a3a9a];
    const NAMES = ['PLANTS & POTS', 'RETRO RECORDS', 'CANDLE CORNER', 'BITS & BOBS', 'HATS & SCARVES', 'JAM TODAY', 'PEBBLE ART', 'BAGS OF BAGS', 'KITE CORNER', 'CROCHET CRITTERS', 'HOT NUTS', 'PICTURE THIS'];
    let k = 0;
    // Three rows of gazebos facing aisles, along x.
    for (const [z, yaw] of [[G.z0 + 6, 0], [G.z0 + 26, PI], [G.z0 + 34, 0], [G.z0 + 54, PI]]) {
      for (let x = Q.x0 + 6; x < Q.x1 - 14; x += 6.5) {
        k++;
        if (k % 9 === 4) continue; // a gap to walk through
        TK.awning(world, x, z, yaw, 3.6, 3.6, COLS[k % COLS.length]);
        // The trestle table under it, with the goods.
        const ctx = world.ctxAt(x, z), fr = C().frame(x, z, yaw);
        const [tx, tz] = fr(1.0, 0);
        ctx.detail.orientedBox(tx, tz, 1.5, 0.4, yaw, KERB + 0.72, KERB + 0.78, VH.col(0xf2f2ee));
        for (const s of [-1, 1]) { const [lx, lz] = fr(1.0, s * 1.4); ctx.detail.orientedBox(lx, lz, 0.03, 0.35, yaw, KERB, KERB + 0.72, VH.col(0x8e959c)); }
        const K0 = STALL_KINDS[KINDS[k % KINDS.length]];
        for (let r = -1.2; r <= 1.21; r += 0.4) { const [gx, gz] = fr(1.0 + ((r * 10) % 2 ? 0.1 : -0.1), r); C().blob(ctx.detail, gx, KERB + 0.86, gz, 0.15, 0.08, 0.15, K0.goods[(k + Math.round(r * 5)) % K0.goods.length]); }
        world.physics.addOrientedBox(tx, tz, 1.55, 0.45, yaw, 0, KERB + 0.95, 'furniture', F().SOLID | F().SHOTS);
        if (k % 3 === 0) board(world, { x: fr(1.82, 0)[0], y: KERB + 2.15, z: fr(1.82, 0)[1], yaw, w: 2.8, h: 0.26, lines: [NAMES[k % NAMES.length]], style: 'brand', colors: { bg: ['#1b1d22', '#2a2d33'], fg: '#ffffff' }, frame: false, solid: false, ppm: 60 });
      }
    }
    // The clock tower at the square's corner: brick, a stone cap, four faces whose hands keep the game's time.
    const C0 = M.clock, h = 13;
    const cc = world.ctxAt(C0.x, C0.z);
    S().air(world, cc.b, C0.x - 1.6, 0, C0.z - 1.6, C0.x + 1.6, KERB + h, C0.z + 1.6, BRICK, 'building', F().ALL);
    S().air(world, cc.prop, C0.x - 1.9, 0, C0.z - 1.9, C0.x + 1.9, KERB + 1.0, C0.z + 1.9, 0xe8e0cc, 'stone', F().ALL);
    cc.prop.box(C0.x - 1.8, KERB + h, C0.z - 1.8, C0.x + 1.8, KERB + h + 0.4, C0.z + 1.8, VH.col(0xe8e0cc));
    cc.prop.cylinder(C0.x, KERB + h + 0.4, C0.z, 1.6, 0.0, 2.6, 4, VH.col(0x2f5a4a), false);
    world.physics.addBox(C0.x - 1.8, KERB + h, C0.z - 1.8, C0.x + 1.8, KERB + h + 3, C0.z + 1.8, 'building', F().ALL);
    const faces = [];
    for (const [fx, fz, yaw] of [[0, 1, 0], [0, -1, PI], [1, 0, PI / 2], [-1, 0, -PI / 2]]) {
      const x = C0.x + fx * 1.62, z = C0.z + fz * 1.62, y = KERB + h - 1.6;
      // The dial: a white disc in a black ring (it glows at night), facing out.
      const ring = new THREE.CircleGeometry(1.05, 24), dial = new THREE.CircleGeometry(0.95, 24);
      for (const [g, c, off] of [[ring, 0x1b1d22, 0.0], [dial, 0xf4f0e4, 0.01]]) {
        g.rotateY(yaw);
        g.translate(x + fx * off, y, z + fz * off);
        const m = new THREE.Matrix4();
        cc[c === 0x1b1d22 ? 'prop' : 'screen'].merge(g, m, VH.col(c, c === 0x1b1d22 ? 1 : 0.9));
      }
      faces.push({ x: x + fx * 0.03, y, z: z + fz * 0.03, yaw });
    }
    M.clockFaces = faces;
    board(world, { x: C0.x, y: KERB + 3.2, z: C0.z + 1.62, yaw: 0, w: 2.4, h: 0.5, lines: ['SOUTHGATE CLOCK · 1902'], style: 'plaque', frame: false, solid: false });
  }

  /** The hands of the square's clock: one instanced mesh, set to the game's time of day (ClockHands.set from the System). */
  function clockHands(world) {
    const faces = MK.clockFaces;
    if (!faces) return null;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);
    const mesh = new THREE.InstancedMesh(geo, VH.Materials.get('prop'), faces.length * 2);
    const k = new THREE.Color(0x1b1d22);
    for (let i = 0; i < faces.length * 2; i++) mesh.setColorAt(i, k);
    mesh.name = 'clock hands';
    world.chunkAt(MK.clock.x, MK.clock.z).group.add(mesh);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
    let last = -1;
    const set = (hours) => {
      const minute = Math.floor(hours * 60) % 720;
      if (minute === last) return;
      last = minute;
      faces.forEach((f, i) => {
        for (const [j, len, wd, ang] of [[0, 0.55, 0.07, ((minute / 60) / 12) * PI * 2], [1, 0.82, 0.045, ((minute % 60) / 60) * PI * 2]]) {
          // The hand turns clockwise as seen from in front of the face (its normal is (sin yaw, 0, cos yaw)).
          e.set(0, f.yaw, -ang, 'YXZ');
          q.setFromEuler(e);
          p.set(f.x + Math.sin(f.yaw) * (0.02 + j * 0.01), f.y, f.z + Math.cos(f.yaw) * (0.02 + j * 0.01));
          s.set(wd, len, 0.02);
          m.compose(p, q, s);
          mesh.setMatrixAt(i * 2 + j, m);
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    };
    set(12);
    return { mesh, set };
  }

  /** The food court: three food trucks facing tables under string lights, the fountain in the middle. */
  function buildFoodCourt(world) {
    const WN = W(), M = MK, Q = M.sq, Fd = M.food, TK = T(), K = C();
    // The fountain: a stone basin and a bowl on a column, water in both (world.fountains draws the water).
    const Fo = M.fountain;
    const fc = world.ctxAt(Fo.x, Fo.z);
    S().drum(world, fc.prop, Fo.x, KERB, Fo.z, Fo.r, 0.55, 20, 0xd8d0c0, 'stone', F().SOLID | F().SHOTS);
    S().drum(world, fc.prop, Fo.x, KERB + 0.55, Fo.z, 0.35, 1.3, 10, 0xd8d0c0, 'stone', F().SOLID | F().SHOTS);
    fc.prop.cylinder(Fo.x, KERB + 1.85, Fo.z, 0.5, 1.4, 0.35, 14, VH.col(0xd8d0c0), true);
    world.physics.addBox(Fo.x - 1.0, KERB + 1.85, Fo.z - 1.0, Fo.x + 1.0, KERB + 2.2, Fo.z + 1.0, 'stone', F().SOLID | F().SHOTS);
    (world.fountains || (world.fountains = [])).push({ x: Fo.x, y: KERB + 0.56, z: Fo.z, r: Fo.r - 0.3 });
    (world.fountains || (world.fountains = [])).push({ x: Fo.x, y: KERB + 2.21, z: Fo.z, r: 1.25 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2;
      bench(world, Fo.x + Math.cos(a) * (Fo.r + 2.2), Fo.z + Math.sin(a) * (Fo.r + 2.2), PI / 2 - a);
    }
    // The trucks along the east side, hatches open to the west, a menu board and an awning each.
    const TRUCKS = [
      { z: Fd.z0 + 12, hex: 0xe8b21c, stripe: 0xc8202a, name: 'CHIP SHACK', sub: 'Loaded fries · Fish bites', item: ['a tray of loaded fries', 4, 20], what: 'fries' },
      { z: Fd.z0 + 44, hex: 0xd85a9a, stripe: 0xf2f2ee, name: 'CHURRO CHURRO', sub: 'Churros · Hot chocolate', item: ['a bag of churros', 3, 12], what: 'churros' },
      { z: Fd.z0 + 76, hex: 0x2a8a8a, stripe: 0xf2c61f, name: 'BAO WOW', sub: 'Bao buns · Noodles', item: ['two bao buns', 5, 25], what: 'bao' },
    ];
    for (const t of TRUCKS) {
      const x = Q.x1 - 6;
      TK.van(world, x, t.z, PI, { hex: t.hex, stripe: t.stripe });
      const c = world.ctxAt(x, t.z);
      // The hatch on the west side (local left of a van facing -z... the van's side at x - 1.0), its shelf and the awning over it.
      c.prop.box(x - 1.05, KERB + 1.1, t.z - 1.6, x - 1.0, KERB + 2.0, t.z + 0.8, VH.col(0x1b1d22));
      c.screen.box(x - 1.06, KERB + 1.2, t.z - 1.5, x - 1.05, KERB + 1.9, t.z + 0.7, VH.col(0xfff0d0, 0.8));
      S().air(world, c.prop, x - 1.45, KERB + 1.05, t.z - 1.6, x - 1.0, KERB + 1.12, t.z + 0.8, 0xc8ccd0, 'metal', F().SOLID | F().SHOTS);
      c.prop.box(x - 2.4, KERB + 2.3, t.z - 1.8, x - 1.0, KERB + 2.36, t.z + 1.0, VH.col(t.stripe), { bottom: true });
      board(world, { x: x - 1.04, y: KERB + 2.65, z: t.z - 0.4, yaw: -PI / 2, w: 3.2, h: 0.5, lines: [t.name], style: 'brand', colors: { bg: ['#' + t.hex.toString(16).padStart(6, '0'), '#1b1d22'], fg: '#ffffff' }, frame: false, solid: false });
      postBoard(world, { x: x - 4.2, y: KERB + 1.3, z: t.z + 2.2, yaw: -PI / 2, w: 1.4, h: 1.0, lines: [t.name, t.sub, '$' + t.item[1]], style: 'info', twoSided: true });
      world.interactables.push({ id: 'market_' + t.what, kind: 'marketBuy', x: x - 2.4, y: KERB + 1, z: t.z - 0.4, radius: 1.6, label: 'Buy ' + t.item[0] + ' ($' + t.item[1] + ')', price: t.item[1], heal: t.item[2], what: t.what, name: t.item[0] });
    }
    // Picnic tables in rows between the trucks and the fountain, string lights over them.
    for (let z = Fd.z0 + 6; z < Fd.z1 - 4; z += 7) for (const x of [Q.x1 - 18, Q.x1 - 25]) {
      if (Math.abs(z - Fo.z) < 9 && Math.abs(x - Fo.x) < 10) continue;
      K.picnicTable(world, x, z, PI / 2, 0x6a8a9a);
    }
    for (const x of [Q.x1 - 14, Q.x1 - 29]) for (let z = Fd.z0 + 2; z < Fd.z1; z += 22) {
      S().drum(world, world.ctxAt(x, z).prop, x, KERB, z, 0.08, 4.6, 6, 0x3a3f45, 'pole', F().SOLID | F().SHOTS);
    }
    for (let z = Fd.z0 + 2; z + 22 < Fd.z1; z += 22) {
      for (const x of [Q.x1 - 14, Q.x1 - 29]) WN.festoon(world, x, KERB + 4.5, z, x, KERB + 4.5, z + 22, 0.5, [0xfff0b0, 0xffb060, 0xff8080, 0x80d0ff], 1.4);
      WN.festoon(world, Q.x1 - 14, KERB + 4.5, z, Q.x1 - 29, KERB + 4.5, z + 22, 0.7, [0xfff0b0, 0xffb060], 1.6);
    }
    // Trees and planters along the lane side, a busker's spot with a chalked circle.
    for (let z = Fd.z0 + 6; z < Fd.z1; z += 14) world.addProp('treeB', Q.x0 + 2.5, KERB, z, z, 0.9);
    T().paint(world, Q.x0 + 14, Fd.z1 - 10, 1.6, 1.6, 0.4, 0xe8e0cc, KERB + 0.024);
    board(world, { x: Q.x0 + 14, y: KERB + 0.5, z: Fd.z1 - 12.2, yaw: 0, w: 1.0, h: 0.5, lines: ['BUSKERS', 'Sat & Sun'], style: 'info', frame: 0x2b2f35 });
  }

  /** The car park in the square's south end (shells, a couple of real cars), its way in from Hollyhock Avenue and out onto Southbay Road. */
  function buildMarketPark(world) {
    const WN = W(), M = MK, Q = M.sq, P = M.park, set = MK.shellSet;
    let seed = 900;
    // Rows along x: bays facing north and south either side of a centre line, aisles between.
    for (const z0 of [P.z0 + 7, P.z0 + 24, P.z0 + 41, P.z0 + 58]) {
      const n = Math.floor((Q.x1 - Q.x0 - 14) / BAY_W);
      const x0 = Q.x0 + 4;
      island(world, x0 - 3, z0 + 0.5, x0 - 0.4, z0 + 9.5, 'treeB');
      WN.mark(world, x0, z0 + 4.94, x0 + n * BAY_W, z0 + 5.06, 0xf4f4ef);
      for (let i = 0; i < n; i++) {
        const x = x0 + (i + 0.5) * BAY_W;
        for (const half of [0, 1]) {
          const bz = z0 + (half ? 7.5 : 2.5);
          if (z0 + 10 > P.z1 && half) continue;
          bayLines(world, x, bz, true, BAY_W, BAY_D);
          seed++;
          if (((seed * 37) % 100) / 100 > 0.5) continue;
          const yaw = half ? PI : 0;
          set.add(x, bz, yaw, { seed, spot: (seed % 23 === 0) ? WN.parkedSpot(x, bz, yaw, seed) : null });
        }
      }
    }
    // The pay machine and the tariff board by the walkway, lamp columns.
    S().obox(world, world.ctxAt(Q.x0 + 2, P.z0 + 3).prop, Q.x0 + 1.5, P.z0 + 3, 0.35, 0.25, PI / 2, KERB, KERB + 1.7, 0x2a55a8, 'metal', F().SOLID | F().SHOTS);
    postBoard(world, { x: Q.x0 + 1.5, y: KERB + 1.6, z: P.z0 + 5.5, yaw: PI / 2, w: 1.6, h: 1.0, lines: ['MARKET PARKING', '£1 an hour · Free Sundays'.replace('£', '$')], style: 'info', twoSided: true });
    for (const x of [Q.x0 + 18, Q.x0 + 44]) for (const z of [P.z0 + 22.5, P.z0 + 56.5]) lampColumn(world, x, z, 0, true);
    for (const [x, z, yaw] of [[M.x1 - 4, M.entries.east[0] + 2, PI / 2], [M.entries.south[0] + 3, M.z1 - 4, 0]]) T().paint(world, x, z, 0.3, 1.4, yaw, 0xf4f4ef, KERB + 0.024);
  }

  // ------------------------------------------------------------- moving parts
  /** Southgate's counters, the car parks' shells and kerbside spots. */
  class SouthgateLife {
    constructor(game) {
      this.game = game;
      this.t = 0;
      const world = game.world;
      if (!world || !world.southgateBuilt) return;
      adoptBoards(world);
      const list = [];
      for (const sh of world.townShells || []) if (/^southgate/.test(sh.name)) for (const it of sh.list) if (it.spot) list.push(it.spot);
      W().addParkedSpots(game, list);
      this._clearGates();
      if (game.interaction && game.interaction.on) {
        game.interaction.on('retailBuy', (item, player) => this._buy(item, player));
        game.interaction.on('retailInfo', (item) => this._info(item));
      }
    }

    _clearGates() {
      const P = RP;
      W().clearSpots(this.game, [
        [P.x0 - 14, P.entrances.west[0] - 4, P.x0 + 2, P.entrances.west[1] + 4],
        [P.x0 - 14, P.yard.z0 - 4, P.x0 + 2, P.yard.z1 + 4],
        [P.x1 - 2, P.entrances.east[0] - 4, P.x1 + 12, P.entrances.east[1] + 4],
        [P.x1 - 2, P.yard.z0 - 4, P.x1 + 12, P.yard.z1 + 4],
        [P.entrances.south[0] - 4, P.z1 - 2, P.entrances.south[1] + 4, P.z1 + 12],
        [P.x0 - 14, 455, P.x0 + 2, 485], // the stunt run-ups leave by the aisle
        [P.x1 - 2, 455, P.x1 + 12, 485],
      ]);
    }

    _buy(item, player) {
      const where = { cafe: 'Bean There', mealdeal: 'Freshfields', bakery: 'the Freshfields bakery', kitbag: 'Kitbag' }[item.what] || 'the till';
      if (player.money < item.price) {
        VH.events.emit('notify', { title: 'Not enough cash', text: VH.util.formatMoney(item.price) + ' at ' + where + '.', icon: '✕', tone: 'bad' });
        return 1;
      }
      player.money -= item.price;
      const before = player.health;
      if (item.heal) player.heal(item.heal);
      VH.events.emit('money:changed', { delta: -item.price, reason: where });
      const gained = Math.round(player.health - before);
      const T0 = {
        cafe: ['A hot chocolate', 'Cream, marshmallows and a flake. The barista draws a smiley face in the froth.', '☕'],
        mealdeal: ['The meal deal', 'A chicken wrap, a bag of crisps and a fruit smoothie. A classic.', '🥪'],
        bakery: ['A sausage roll', 'Still warm from the oven. Flaky pastry everywhere.', '🥐'],
        kitbag: ['An energy drink', 'Fizzy, blue and very sugary. Your legs feel ready for anything.', '🥤'],
      }[item.what] || ['Bought', '', '🛒'];
      VH.events.emit('notify', { title: T0[0], text: T0[1] + ' ' + (gained > 0 ? '+' + gained + ' health' : ''), icon: T0[2] });
      return 1.5;
    }

    _info(item) {
      const L = {
        homestead: ['Homestead paint desk', ['"Magnolia, Barley White or Gentle Fog? They are all beige, love."', '"Two coats. Always two coats."', '"The garden centre has a summer house on offer. Very roomy."']],
        voltbox: ['Voltbox demo pod', ['You set a new lap record on Turbo Karts 4. A kid behind you claps.', 'You lose three races in a row to the demo\'s computer player. Rude.', 'The salesman says the new console is "basically a spaceship". It is not.']],
        paws: ['The fish tanks', ['A clownfish stares at you. You stare back. It wins.', 'The sign says the big goldfish is called Admiral Bubbles. He is very old and very calm.', 'Two tetras chase each other round a plastic castle.']],
      }[item.what];
      if (!L) return 1;
      this._k = (this._k || 0) + 1;
      VH.events.emit('notify', { title: L[0], text: L[1][this._k % L[1].length], icon: item.what === 'paws' ? '🐠' : item.what === 'voltbox' ? '🎮' : '🎨' });
      return 2;
    }

    update(dt) {
      this.t += dt;
      const g = this.game;
      if (!g.world || !g.world.southgateBuilt) return;
      // Gateway's System updates every set of shells (TownKit); without it, do it here.
      if (!g.world.gatewayBuilt && !g.world.lanternBuilt) {
        this._shellT = (this._shellT || 0) - dt;
        if (this._shellT <= 0) {
          this._shellT = 0.5;
          T().updateShells(g.world, g.renderer.camera.position);
        }
      }
    }

    reset() {
      if (this.game.world && this.game.world.southgateBuilt) this._clearGates();
    }
    stop() {}
  }

  // For play-tests: the plan.
  VH.SouthgatePlan = { RP };
  VH.SGKit = { cut, room, bench, board, postBoard, flushBoards, adoptBoards, trolley, trolleyLine, lampColumn, island, bayLines };

  // -------------------------------------------------------------- register
  VH.Districts.register({
    id: D,
    name: 'Southgate',
    plots: ['southgate_retail'],
    build(world, layout) {
      const t0 = performance.now();
      if (!layout.plots || !layout.plots.southgate_retail || !VH.WNKit || !VH.CountryKit || !VH.SouthKit || !VH.TownKit) return;
      world.interactables = world.interactables || [];
      S().withUndersides(() => {
        buildRetail(world);
      });
      flushBoards(world);
      world.southgateBuilt = true;
      this.buildMs = Math.round(performance.now() - t0);
    },
    registerPlaces(world, places) {
      if (!world.southgateBuilt) return;
      const add = (id, p) => {
        const def = places.defs && places.defs[id];
        places.add(id, Object.assign({ district: D, desc: def && def.desc }, p));
      };
      add('southgate_retail', { name: 'Southgate Retail Park', x: RP.x0 - 0.8, z: (RP.entrances.west[0] + RP.entrances.west[1]) / 2 + 12, yaw: PI / 2, kind: 'retail', landmark: true });
      const extra = places.extra[D];
      if (extra) {
        const ff = RP.stores.find((q) => q.id === 'freshfields');
        extra.push(
          { x: ff.door, z: ff.zf - 3, yaw: PI, kinds: ['retail', 'superstore', 'interior', 'shop'], name: 'Inside Freshfields, Southgate Retail Park' },
          { x: ff.door, z: RP.walk - 2, yaw: 0, kinds: ['retail', 'storefront', 'superstore'], name: 'Outside Freshfields, Southgate Retail Park' },
          { x: -578.5, z: RP.walk - 2, yaw: 0, kinds: ['retail', 'storefront'], name: 'Outside Homestead, Southgate Retail Park' },
          { x: -540, z: 560, yaw: 0, kinds: ['parking', 'retail', 'carpark'], name: 'The car park, Southgate Retail Park' },
          { x: -514, z: 470, yaw: PI / 2, kinds: ['parking', 'stunt'], name: 'The shop-front aisle, Southgate Retail Park' },
          { x: RP.garden.x0 + 9, z: RP.garden.z1 - 3, yaw: PI, kinds: ['garden', 'retail', 'park'], name: 'The garden centre, Southgate Retail Park' },
          { x: -500, z: RP.yard.z0 + 5, yaw: PI / 2, kinds: ['loading_bay', 'yard', 'depot'], name: 'The service yard, Southgate Retail Park' },
          { x: RP.cafe.x0 + 3, z: RP.cafe.z0 - 2, yaw: 0, kinds: ['cafe', 'storefront'], name: 'Bean There, Southgate Retail Park' },
        );
      }
    },
    System: SouthgateLife,
  });

  // -------------------------------------------------------------- the map
  VH.MapPainters = VH.MapPainters || [];
  VH.MapPainters.push((g, layout, o) => {
    if (!layout.plots || !layout.plots.southgate_retail || !VH.Districts.owner('southgate_retail')) return;
    const R = o.R, WN = W(), P = RP;
    g.fillStyle = '#8f8f8f';
    R(P.x0 + 1.6, P.walk, P.x1 - 1.6, P.z1 - 7.6);
    R(P.x0 + 1.6, P.yard.z0, P.x1 - 1.6, P.yard.z1);
    g.fillStyle = '#d8d0c0';
    R(P.x0 + 1.6, P.front, P.x1 - 1.6, P.walk);
    R(P.spine[0], P.aisle, P.spine[1], P.southDrive[0]);
    g.fillStyle = '#9cbc78';
    R(P.x0 + 1.6, P.z1 - 7.6, P.x1 - 1.6, P.z1 - 1.6);
    g.fillStyle = '#6a9a5a';
    R(P.garden.x0, P.garden.z0, P.garden.x1, P.garden.z1);
    for (const s of P.stores) WN.mapBox(g, R, s.x0, P.back, s.x1, P.front, '#' + s.band.toString(16).padStart(6, '0'));
    WN.mapBox(g, R, P.cafe.x0, P.cafe.z0, P.cafe.x1, P.cafe.z1, '#6a4028');
  });
})();
