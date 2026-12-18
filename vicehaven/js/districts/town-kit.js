/*
 * districts/town-kit.js — shared parts for the Gateway Park and Lantern
 * Heights landmarks (VICEHAVEN 4.0, FILL-TOWN): js/districts/gateway.js and
 * js/districts/lantern.js. Exposed as VH.TownKit.
 *
 *   shells     rows of parked cars drawn as instanced shells (a few draw
 *              calls for a whole car park), each solid; a shell standing on
 *              one of the parked-car streamer's spots steps aside while a
 *              real car (one you can take) is parked there, and comes back
 *              when the real one is gone (updateShells, from a System)
 *   lorry, forklift, container, van, awning, floodMast, barrierArm, cabin
 *              merged into the chunk builders and solid
 *
 * Everything else draws into the chunk surfaces through VH.WNKit and
 * VH.CountryKit like the other 4.0 builders.
 */
(function () {
  'use strict';

  const VH = window.VH;
  const KERB = 0.15;
  const F = () => VH.COLLIDE;
  const W = () => VH.WNKit;
  const S = () => VH.SouthKit;
  const C = () => VH.CountryKit;

  // ------------------------------------------------------------ the shells
  /**
   * A small mesh builder for the shell models: boxes, hexahedra (8 corners)
   * and wheels, each with a vertex colour, merged into one BufferGeometry.
   */
  function shellBuilder() {
    const pos = [], nor = [], col = [];
    const tri = (a, b, c, k) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      for (const p of [a, b, c]) {
        pos.push(p[0], p[1], p[2]);
        nor.push(nx, ny, nz);
        col.push(k.r, k.g, k.b);
      }
    };
    const quad = (a, b, c, d, k) => { tri(a, b, c, k); tri(a, c, d, k); };
    const api = {
      /** A hexahedron from its bottom ring (b) and top ring (t), each [x, z] corners in order -x-z, +x-z, +x+z, -x+z. */
      hex(b, yb, t, yt, hexCol, noBottom) {
        const k = new THREE.Color(hexCol);
        const B = b.map((p) => [p[0], yb, p[1]]);
        const T = t.map((p) => [p[0], yt, p[1]]);
        quad(T[0], T[3], T[2], T[1], k); // top (counter-clockwise seen from above)
        if (!noBottom) quad(B[0], B[1], B[2], B[3], k);
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4;
          quad(B[j], B[i], T[i], T[j], k);
        }
      },
      box(x0, y0, z0, x1, y1, z1, hexCol, noBottom) {
        api.hex([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y1, hexCol, noBottom);
      },
      /** A wheel on an axle along X: an 8-sided drum. */
      wheel(x, y, z, r, w, hexCol) {
        const k = new THREE.Color(hexCol);
        const n = 6;
        const P = (i, s) => {
          const a = (i / n) * Math.PI * 2;
          return [x + s * w / 2, y + Math.sin(a) * r, z + Math.cos(a) * r];
        };
        for (let i = 0; i < n; i++) {
          quad(P(i, 1), P(i + 1, 1), P(i + 1, -1), P(i, -1), k);
          tri([x + w / 2, y, z], P(i + 1, 1), P(i, 1), k);
          tri([x - w / 2, y, z], P(i, -1), P(i + 1, -1), k);
        }
      },
      geometry() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        g.computeBoundingSphere();
        return g;
      },
    };
    return api;
  }

  /**
   * The shell models (local +Z is the nose, the wheels on y = 0): a saloon,
   * a hatchback and an estate. Each is two geometries: `paint` (white, tinted
   * per car) and `trim` (glass, tyres, lights, bumpers). len/half width for the collider.
   */
  const SHAPES = {
    saloon: { len: 4.5, w: 0.92, h: 1.42, cab: [-1.25, 0.95, -0.95, 0.45], nose: 2.25, tail: -2.25, bootY: 0.98, bonnetY: 0.92, wz: 1.38 },
    hatch: { len: 3.95, w: 0.88, h: 1.45, cab: [-1.85, 0.8, -1.7, 0.3], nose: 1.98, tail: -1.98, bootY: 1.0, bonnetY: 0.9, wz: 1.22 },
    estate: { len: 4.7, w: 0.94, h: 1.6, cab: [-2.15, 1.0, -2.05, 0.45], nose: 2.35, tail: -2.35, bootY: 1.05, bonnetY: 1.0, wz: 1.48, tall: true },
  };
  let SHELL_GEO = null;
  let SHELL_FAR = null;
  /**
   * far: the far version (SHELL_LOD), the same outline in about 110 faces, not 266: the body, bonnet, boot,
   * roof, glass and bumpers, the wheels as plain blocks; no pillars, lights, plates or mirrors.
   */
  function shellGeometry(far) {
    if (far ? SHELL_FAR : SHELL_GEO) return far ? SHELL_FAR : SHELL_GEO;
    const out = {};
    if (far) SHELL_FAR = out;
    else SHELL_GEO = out;
    for (const name of Object.keys(SHAPES)) {
      const s = SHAPES[name];
      const paint = shellBuilder();
      const trim = shellBuilder();
      const w = s.w, lo = s.tall ? 0.42 : 0.34, belt = s.tall ? 1.02 : 0.86;
      const [cb0, cb1, ct0, ct1] = s.cab; // the cabin's foot (rear, front) and roof (rear, front) along z
      const roofY = s.h;
      // The body: sills to the waistline, a bonnet and a boot deck a touch higher.
      paint.box(-w, lo, s.tail + 0.08, w, belt, s.nose - 0.08, 0xffffff, true);
      paint.hex([[-w + 0.04, 0.9], [w - 0.04, 0.9], [w - 0.06, s.nose - 0.12], [-w + 0.06, s.nose - 0.12]], belt,
        [[-w + 0.06, cb1], [w - 0.06, cb1], [w - 0.1, s.nose - 0.2], [-w + 0.1, s.nose - 0.2]], s.bonnetY, 0xffffff, true);
      if (cb0 > s.tail + 0.4) paint.box(-w + 0.04, belt, s.tail + 0.12, w - 0.04, s.bootY, cb0, 0xffffff, true);
      // The cabin: glass on a sloped frame, the roof painted.
      const gw = w - 0.06, rw = w - 0.16;
      trim.hex([[-gw, cb0], [gw, cb0], [gw, cb1], [-gw, cb1]], belt, [[-rw, ct0], [rw, ct0], [rw, ct1], [-rw, ct1]], roofY - 0.06, 0x1d2832, true);
      paint.box(-rw - 0.02, roofY - 0.06, ct0 + 0.02, rw + 0.02, roofY, ct1 - 0.02, 0xffffff, true);
      if (far) {
        trim.box(-w - 0.02, lo - 0.04, s.nose - 0.12, w + 0.02, lo + 0.2, s.nose + 0.04, 0x2a2d31, true);
        trim.box(-w - 0.02, lo - 0.04, s.tail - 0.04, w + 0.02, lo + 0.2, s.tail + 0.12, 0x2a2d31, true);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          const wx = sx * (w - 0.1), wz = sz * s.wz;
          trim.box(wx - 0.11, 0, wz - 0.3, wx + 0.11, 0.64, wz + 0.3, 0x17181a, true);
        }
        out[name] = { paint: paint.geometry(), trim: trim.geometry() };
        continue;
      }
      // The pillars between the windows (painted).
      for (const sx of [-1, 1]) paint.hex([[sx * gw - 0.02, -0.05], [sx * gw + 0.02, -0.05], [sx * gw + 0.02, 0.07], [sx * gw - 0.02, 0.07]], belt,
        [[sx * rw - 0.02, -0.12], [sx * rw + 0.02, -0.12], [sx * rw + 0.02, 0.0], [sx * rw - 0.02, 0.0]], roofY - 0.06, 0xffffff, true);
      // Bumpers, lights, plates, mirrors, tyres and hubs.
      trim.box(-w - 0.02, lo - 0.04, s.nose - 0.12, w + 0.02, lo + 0.2, s.nose + 0.04, 0x2a2d31, true);
      trim.box(-w - 0.02, lo - 0.04, s.tail - 0.04, w + 0.02, lo + 0.2, s.tail + 0.12, 0x2a2d31, true);
      for (const sx of [-1, 1]) {
        trim.box(sx * w * 0.86 - 0.17, belt - 0.2, s.nose - 0.1, sx * w * 0.86 + 0.17, belt - 0.06, s.nose - 0.05, 0xf4f1e2, true);
        trim.box(sx * w * 0.84 - 0.16, belt - 0.22, s.tail + 0.05, sx * w * 0.84 + 0.16, belt - 0.06, s.tail + 0.1, 0xb21a16, true);
        trim.box(sx * (w + 0.08) - 0.05, belt + 0.02, cb1 - 0.12, sx * (w + 0.08) + 0.05, belt + 0.15, cb1, 0x22262a, true); // the mirrors
      }
      trim.box(-0.26, lo + 0.04, s.nose + 0.04, 0.26, lo + 0.16, s.nose + 0.06, 0xf2f2ee, true);
      trim.box(-0.26, lo + 0.22, s.tail + 0.02, 0.26, lo + 0.34, s.tail + 0.04, 0xf2cf2a, true);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        trim.wheel(sx * (w - 0.1), 0.32, sz * s.wz, 0.32, 0.22, 0x17181a);
      }
      out[name] = { paint: paint.geometry(), trim: trim.geometry() };
    }
    return out;
  }

  const SHELL_COLOURS = [0xe8e8e4, 0x1c1e22, 0x9aa0a6, 0x5b6168, 0x2a4a7a, 0x8a1c1c, 0xc8c2b0, 0x30503a, 0x1f2f4a, 0xd8d4cc, 0x6a2a3a, 0x3c6e8a, 0xb88a2a, 0x7a7e84];

  /**
   * A set of shells for one landmark: add(x, z, yaw, o) for each bay, then
   * build(world). o = { y (base, default KERB), shape, hex, spot (a parked-car
   * spot: the shell hides while a real car stands there), seed }.
   */
  function shells(name) {
    const list = [];
    return {
      name,
      list,
      add(x, z, yaw, o) {
        o = o || {};
        const seed = o.seed === undefined ? list.length * 7 + 3 : o.seed;
        const shapes = ['saloon', 'hatch', 'saloon', 'estate', 'hatch'];
        list.push({ x, z, yaw, y: o.y === undefined ? KERB : o.y, shape: o.shape || shapes[Math.abs(seed * 13 + 5) % shapes.length], hex: o.hex === undefined ? SHELL_COLOURS[Math.abs(seed * 31 + 11) % SHELL_COLOURS.length] : o.hex, spot: o.spot || null, tilt: o.tilt || 0 });
        return list[list.length - 1];
      },
      build(world) {
        const geo = shellGeometry();
        const mat = VH.Materials.get('prop');
        const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
        const e = new THREE.Euler();
        const k = new THREE.Color();
        this.meshes = [];
        let cx = 0, cz = 0;
        for (const it of list) { cx += it.x; cz += it.z; }
        cx /= Math.max(1, list.length);
        cz /= Math.max(1, list.length);
        this.cx = cx;
        this.cz = cz;
        this.radius = 0;
        for (const it of list) this.radius = Math.max(this.radius, Math.hypot(it.x - cx, it.z - cz));
        const group = world.chunkAt(cx, cz).group;
        const farGeo = shellGeometry(true);
        // Per shape four meshes: the near pair (paint, trim) holds the shells within SHELL_LOD of the camera,
        // the far pair the rest; updateShells packs each list (relod), so each shell is drawn once. The far pair
        // casts shadows too (a low sun stretches the shadow map far along the ground), with its plain model.
        this.lods = [];
        for (const shape of Object.keys(SHAPES)) {
          const items = list.filter((it) => it.shape === shape);
          if (!items.length) continue;
          const mk = (g) => new THREE.InstancedMesh(g, mat, items.length);
          const L = { items, near: [mk(geo[shape].paint), mk(geo[shape].trim)], far: [mk(farGeo[shape].paint), mk(farGeo[shape].trim)] };
          items.forEach((it, i) => {
            e.set(it.tilt, it.yaw, 0, 'YXZ');
            q.setFromEuler(e);
            p.set(it.x, it.y, it.z);
            m.compose(p, q, sc);
            k.setHex(it.hex);
            for (const pair of [L.near, L.far]) {
              pair[0].setMatrixAt(i, m);
              pair[1].setMatrixAt(i, m);
              pair[0].setColorAt(i, k);
            }
            it.mat = m.clone();
            it.colour = k.clone();
            it.hidden = false;
            it.near = true;
            const S0 = SHAPES[shape];
            it.cols = [world.physics.addOrientedBox(it.x, it.z, S0.w + 0.06, S0.len / 2, it.yaw, it.y - 0.2, it.y + S0.h, 'metal', F().SOLID | F().SHOTS)];
          });
          for (const mesh of L.near.concat(L.far)) {
            mesh.instanceMatrix.needsUpdate = true;
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            // The box covers every bay (the chunk's view-cull box is made from it); the sphere follows the packed list.
            mesh.computeBoundingBox();
            mesh.computeBoundingSphere();
            mesh.name = 'parked cars: ' + name;
            mesh.matrixAutoUpdate = false;
            group.add(mesh);
            this.meshes.push(mesh);
          }
          for (const mesh of L.far) {
            mesh.count = 0;
            mesh.visible = false;
            // In the picture its own (far) shells; for the sun every shell (relod).
            mesh.onBeforeRender = () => { mesh.count = L.nFar || 0; };
            mesh.onBeforeShadow = () => { mesh.count = L.nCast || 0; };
          }
          for (const mesh of L.near) mesh.castShadow = false;
          this.lods.push(L);
        }
        world.townShells = world.townShells || [];
        world.townShells.push(this);
        return this;
      },
    };
  }

  // Shells further than this from the camera (checked twice a second) are drawn with the far model (also in
  // the shadow pass): at 150 m a car is twenty pixels long and the two models read the same.
  // VH.TownKit.SHELL_LOD (tests can set it).
  const SHELL_LOD = 150;

  /** Pack each shape's shells into its near and far meshes: hidden ones in neither, so nothing is drawn for them. */
  function relod(set, show) {
    for (const L of set.lods) {
      let n = 0, f = 0;
      for (const it of L.items) {
        if (it.hidden) continue;
        const pair = it.near ? L.near : L.far;
        const i = it.near ? n++ : f++;
        pair[0].setMatrixAt(i, it.mat);
        pair[1].setMatrixAt(i, it.mat);
        pair[0].setColorAt(i, it.colour);
      }
      // The far pair also holds the near shells, after its own: it casts every shell's shadow (the plain
      // model's outline reads the same in the shadow map) and the near pair none. Its count is set as each
      // pass draws it (shells(): onBeforeRender / onBeforeShadow; three.js reads it after those hooks).
      let k = f;
      for (const it of L.items) {
        if (it.hidden || !it.near) continue;
        L.far[0].setMatrixAt(k, it.mat);
        L.far[1].setMatrixAt(k, it.mat);
        k++;
      }
      L.nFar = f;
      L.nCast = k;
      for (const [pair, c] of [[L.near, n], [L.far, k]]) {
        for (const mesh of pair) {
          mesh.count = c;
          mesh.visible = show && c > 0;
          if (!c) continue;
          mesh.instanceMatrix.needsUpdate = true;
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
          mesh.computeBoundingSphere();
        }
      }
    }
  }

  /**
   * Hide each shell whose spot has a real car (or was emptied by taking it); show it again when the spot is free.
   * Twice a second (the districts' Systems): near shells get the full model, far ones the plain one (SHELL_LOD).
   */
  function updateShells(world, cam) {
    // Fewer pixels (Low, Medium, Auto quality): the plain model takes over nearer, at the same size on screen.
    const R = VH.game && VH.game.renderer;
    const lod = VH.TownKit.SHELL_LOD * (R && R.detailScale ? R.detailScale() : 1);
    const env = VH.game && VH.game.environment;
    const inShadow = env && env.shadowTest ? env.shadowTest(30) : null; // (30 m: the half second until the next check)
    for (const set of world.townShells || []) {
      if (!set.lods) continue;
      // A whole car park out of sight beyond 600 m is not drawn.
      const show = !cam || Math.hypot(cam.x - set.cx, cam.z - set.cz) <= 600 + (set.radius || 0);
      let dirty = show !== set.shown;
      set.shown = show;
      for (const it of set.list) {
        if (show && cam) {
          const near = Math.hypot(cam.x - it.x, cam.z - it.z) < lod;
          if (near !== it.near) {
            it.near = near;
            dirty = true;
          }
        }
        if (!it.spot) continue;
        const hide = !!(it.spot.vehicle || it.spot.used);
        if (hide === it.hidden) continue;
        it.hidden = hide;
        dirty = true;
        for (const c of it.cols) {
          c.disabled = hide;
          if (hide) {
            if (c.flags) c._flags = c.flags;
            c.flags = 0;
          } else if (c._flags) c.flags = c._flags;
        }
        // The streamer stood the real car on the shell's collider (still there when it spawned): set it down on the bay.
        const v = hide && it.spot.vehicle;
        if (v && v.pos.y > it.y + 0.3 && Math.abs(v.pos.x - it.x) < 1 && Math.abs(v.pos.z - it.z) < 1) v.place(v.pos.x, v.pos.z, v.yaw, it.y);
      }
      if (dirty) relod(set, show);
      // The far pair casts every shell's shadow (relod; a low sun stretches the shadow map far along the ground),
      // only while one of them stands inside the sun's shadow map (Environment.shadowTest).
      if (show && cam) for (const L of set.lods) {
        let cast = false;
        if (L.nCast > 0 && inShadow) for (const it of L.items) if (!it.hidden && inShadow(it.x, it.y + 1, it.z)) { cast = true; break; }
        if (L.far[0].castShadow !== cast) for (const mesh of L.far) mesh.castShadow = cast;
      }
    }
  }


  /**
   * A wheel clamp on a shell's front wheel (side sx: 1 = the car's right),
   * yellow, inside the shell's collider. y is the shell's base.
   */
  function clamp(world, x, z, yaw, y, shape, sx) {
    const S0 = SHAPES[shape] || SHAPES.saloon;
    const ctx = world.ctxAt(x, z);
    const fr = C().frame(x, z, yaw);
    const yel = VH.col(0xf2c61f), dark = VH.col(0x2a2d31);
    const ob = (lx, lz, hr, hf, y0, y1, c) => {
      const [px, pz] = fr(lz, lx);
      ctx.detail.orientedBox(px, pz, hr, hf, yaw, y + y0, y + y1, c);
    };
    ob(sx * (S0.w + 0.025), S0.wz, 0.015, 0.27, 0.06, 0.58, yel); // the plate over the wheel
    ob(sx * (S0.w - 0.12), S0.wz, 0.15, 0.06, 0.62, 0.7, yel); // the arm over the tyre
    ob(sx * (S0.w + 0.025), S0.wz - 0.3, 0.015, 0.08, 0.22, 0.46, dark); // the lock
  }

  /** Damage on a shell: a primer-grey door, a smashed headlight, a scraped wing (side sx); tilt as the shell's. */
  function damage(world, x, z, yaw, y, shape, sx, tilt) {
    const S0 = SHAPES[shape] || SHAPES.saloon;
    const ctx = world.ctxAt(x, z);
    const fr = C().frame(x, z, yaw);
    const belt = S0.tall ? 1.02 : 0.86;
    const ob = (lx, lz, hr, hf, y0, y1, hex) => {
      const [px, pz] = fr(lz, lx);
      const dy = -lz * (tilt || 0); // the shell pitches about its middle
      ctx.detail.orientedBox(px, pz, hr, hf, yaw, y + y0 + dy, y + y1 + dy, VH.col(hex));
    };
    ob(sx * (S0.w + 0.008), 0.15, 0.01, 0.5, 0.42, belt - 0.03, 0x8a8f86); // the primer door
    ob(sx * S0.w * 0.86, S0.nose - 0.04, 0.18, 0.025, belt - 0.21, belt - 0.05, 0x17181a); // the smashed headlight
    ob(sx * (S0.w + 0.008), S0.nose - 0.6, 0.01, 0.35, 0.5, 0.7, 0x5b4a3a); // a scrape along the wing
  }

  // ------------------------------------------------------------ vehicles
  /**
   * A lorry: a cab and a trailer, merged and solid. o = { cab (hex), box
   * (trailer hex, or null for a flatbed), len (trailer), container (hex: a
   * container on the flatbed), word }.
   */
  function lorry(world, x, z, yaw, o) {
    o = o || {};
    const ctx = world.ctxAt(x, z);
    const K = C();
    const fr = K.frame(x, z, yaw);
    const cab = VH.col(o.cab || 0xd8dcdf);
    const dark = VH.col(0x2a2d31);
    const tl = o.len || 12;
    const y = o.y === undefined ? KERB : o.y;
    // Local: the cab's nose at f = +tl/2 + 3, the trailer behind it.
    const ob = (f, r, hf, hr, y0, y1, c, surf) => {
      const [px, pz] = fr(f, r);
      (surf || ctx.prop).orientedBox(px, pz, hr, hf, yaw, y + y0, y + y1, c);
    };
    const fc = tl / 2 + 1.5;
    ob(fc, 0, 1.2, 1.25, 0.55, 2.9, cab); // the cab
    ob(fc + 1.05, 0, 0.16, 1.1, 1.5, 2.6, VH.col(0x1d2832)); // the windscreen
    ob(fc + 1.22, 0, 0.04, 1.0, 0.65, 1.35, dark); // the grille
    for (const s of [-0.85, 0.85]) ob(fc + 1.24, s, 0.03, 0.2, 0.75, 0.95, VH.col(0xf4f1e2));
    ob(fc - 1.35, 0, 0.2, 0.9, 0.4, 3.1, dark); // the exhaust stack and fairing behind the cab
    ob(fc - 0.6, 0, 2.0, 1.2, 0.3, 0.6, dark); // the chassis under the cab
    // The trailer.
    if (o.box !== null) {
      ob(0, 0, tl / 2, 1.27, 1.25, 4.0, VH.col(o.box || 0xf2f2ee));
      ob(-tl / 2 - 0.02, 0, 0.03, 1.2, 1.3, 3.95, VH.colMul(VH.col(o.box || 0xf2f2ee), 0.82)); // the rear doors
    } else {
      ob(0, 0, tl / 2, 1.25, 1.1, 1.4, VH.col(0x4a4e54));
      if (o.container) container(world, fr(0, 0)[0], fr(0, 0)[1], yaw + Math.PI / 2, y + 1.4, o.container, tl > 11 ? 12.2 : 6.1, true);
    }
    ob(0, 0, tl / 2 - 0.3, 0.9, 0.5, 1.25, dark);
    for (const f of [fc + 0.6, fc - 2.2, -tl / 2 + 1.0, -tl / 2 + 2.4]) for (const s of [-1, 1]) {
      const [px, pz] = fr(f, s * 1.05);
      K.wheel(ctx.prop, px, y + 0.5, pz, 0.5, 0.4, yaw, 0x17181a);
    }
    // Solid: the cab and the trailer (the trailer's underside is open below the knee only).
    const [cx0, cz0] = fr(fc, 0);
    world.physics.addOrientedBox(cx0, cz0, 1.3, 1.45, yaw, 0, y + 3.1, 'metal', F().ALL);
    const [tx0, tz0] = fr(-0.6 + 0.6, 0);
    world.physics.addOrientedBox(tx0, tz0, 1.3, tl / 2 + 0.05, yaw, 0, y + (o.box !== null ? 4.0 : o.container ? 4.0 : 1.4), 'metal', F().ALL);
    if (o.word) {
      const [sx, sz] = fr(0, 1.29);
      if (o.box !== null) VH.Landmarks.sign(world, { x: sx, y: y + 2.7, z: sz, yaw: yaw + Math.PI / 2, w: Math.min(9, tl - 2), h: 1.2, lines: [o.word], style: 'brand', colors: o.colors });
    }
  }

  /** A forklift (counterbalance, mast and forks), solid. */
  function forklift(world, x, z, yaw, hex, raise) {
    const ctx = world.ctxAt(x, z);
    const fr = C().frame(x, z, yaw);
    const body = VH.col(hex || 0xe8b21c);
    const dark = VH.col(0x2a2d31);
    const ob = (f, r, hf, hr, y0, y1, c) => {
      const [px, pz] = fr(f, r);
      ctx.detail.orientedBox(px, pz, hr, hf, yaw, KERB + y0, KERB + y1, c);
    };
    ob(-0.3, 0, 0.9, 0.55, 0.25, 1.1, body); // the body
    ob(-0.95, 0, 0.3, 0.55, 0.25, 1.35, VH.colMul(body, 0.8)); // the counterweight
    for (const s of [-0.5, 0.5]) for (const f of [-0.9, 0.35]) ob(f, s * 0.95, 0.05, 0.05, 1.1, 2.2, dark); // the overhead guard's posts
    ob(-0.28, 0, 0.7, 0.55, 2.2, 2.28, dark); // the guard's roof
    ob(-0.2, 0, 0.25, 0.25, 1.1, 1.45, VH.col(0x1f1f22)); // the seat
    for (const s of [-1, 1]) ob(0.72, s * 0.32, 0.05, 0.05, 0.1, 2.6, VH.col(0x3a3f45)); // the mast
    const fy = raise || 0.12;
    for (const s of [-1, 1]) ob(1.28, s * 0.3, 0.55, 0.06, fy, fy + 0.06, VH.col(0x3a3f45)); // the forks
    ob(0.8, 0, 0.04, 0.42, fy, fy + 1.0, VH.col(0x3a3f45)); // the carriage
    for (const f of [0.35, -0.85]) for (const s of [-1, 1]) {
      const [px, pz] = fr(f, s * 0.55);
      C().wheel(ctx.detail, px, KERB + 0.3, pz, 0.3, 0.24, yaw, 0x17181a);
    }
    const [cx, cz] = fr(-0.2, 0);
    world.physics.addOrientedBox(cx, cz, 0.68, 1.15, yaw, 0, KERB + 2.3, 'metal', F().SOLID | F().SHOTS);
    const [kx, kz] = fr(1.3, 0);
    world.physics.addOrientedBox(kx, kz, 0.4, 0.6, yaw, fy > 0.5 ? KERB + fy - 0.05 : 0, KERB + fy + 0.1, 'metal', F().SOLID | F().SHOTS); // raised forks: nothing under them
  }

  /**
   * A shipping container (6.1 or 12.2 m) centred at (x, z), its length along
   * local X turned by yaw (world (cos yaw, -sin yaw)), its base at y.
   * Corrugated sides, doors at the +X end, corner posts. Solid unless
   * `noCollider`. `ribs`: which long sides get ribs (-1 or 1: one side, 0:
   * none, as inside a block; default both). Returns its top height.
   */
  function container(world, x, z, yaw, y, hex, len, noCollider, ribs) {
    const ctx = world.ctxAt(x, z);
    const L = (len || 6.1) / 2, Wd = 1.22, H = 2.59;
    const c = VH.col(hex || 0xb8442c);
    const dark = VH.colMul(c, 0.72);
    ctx.prop.orientedBox(x, z, L, Wd, yaw, y, y + H, c);
    // Ribs along both long sides (every 0.6 m).
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    for (let a = -L + 0.4; a < L - 0.3; a += 0.6) {
      for (const s of [-1, 1]) {
        if (ribs !== undefined && ribs !== s) continue;
        const px = x + a * cs + s * (Wd + 0.02) * sn, pz = z - a * sn + s * (Wd + 0.02) * cs;
        ctx.detail.orientedBox(px, pz, 0.1, 0.03, yaw, y + 0.15, y + H - 0.15, dark);
      }
    }
    // The doors (an end with bars) and the corner posts.
    const ex = x + (L + 0.02) * cs, ez = z - (L + 0.02) * sn;
    ctx.detail.orientedBox(ex, ez, 0.03, Wd - 0.08, yaw, y + 0.12, y + H - 0.12, dark);
    for (const r of [-0.6, -0.2, 0.2, 0.6]) {
      const px = ex + 0.03 * cs + r * sn, pz = ez - 0.03 * sn + r * cs;
      ctx.detail.orientedBox(px, pz, 0.02, 0.025, yaw, y + 0.2, y + H - 0.2, VH.col(0x8a8f95));
    }
    for (const a of [-L, L]) for (const s of [-1, 1]) {
      const px = x + a * cs * 0.995 + s * Wd * sn * 0.97, pz = z - a * sn * 0.995 + s * Wd * cs * 0.97;
      ctx.prop.orientedBox(px, pz, 0.09, 0.09, yaw, y, y + H + 0.01, VH.colMul(c, 0.6));
    }
    if (!noCollider) world.physics.addOrientedBox(x, z, L, Wd, yaw, y > KERB + 0.5 ? y : 0, y + H, 'container', F().ALL);
    return y + H;
  }

  /** A panel van (a race team's), merged and solid; o = { hex, stripe }. */
  function van(world, x, z, yaw, o) {
    o = o || {};
    const ctx = world.ctxAt(x, z);
    const fr = C().frame(x, z, yaw);
    const body = VH.col(o.hex || 0xf2f2ee);
    const ob = (f, r, hf, hr, y0, y1, c, surf) => {
      const [px, pz] = fr(f, r);
      (surf || ctx.prop).orientedBox(px, pz, hr, hf, yaw, KERB + y0, KERB + y1, c);
    };
    ob(-0.5, 0, 2.0, 1.0, 0.4, 2.45, body); // the box
    ob(2.0, 0, 0.6, 0.98, 0.4, 1.5, body); // the bonnet
    ob(1.55, 0, 0.18, 0.92, 1.5, 2.3, VH.col(0x1d2832)); // the windscreen
    for (const s of [-1, 1]) ob(1.0, s * 1.005, 0.45, 0.01, 1.45, 2.15, VH.col(0x1d2832)); // the cab's side windows
    if (o.stripe) for (const s of [-1, 1]) ob(-0.3, s * 1.01, 1.9, 0.01, 1.1, 1.45, VH.col(o.stripe));
    ob(2.6, 0, 0.06, 1.0, 0.35, 0.65, VH.col(0x2a2d31)); // the bumper
    ob(-2.55, 0, 0.06, 1.0, 0.35, 0.65, VH.col(0x2a2d31));
    for (const s of [-1, 1]) ob(2.6, s * 0.72, 0.02, 0.16, 0.8, 1.0, VH.col(0xf4f1e2));
    for (const f of [1.75, -1.65]) for (const s of [-1, 1]) {
      const [px, pz] = fr(f, s * 0.88);
      C().wheel(ctx.prop, px, KERB + 0.36, pz, 0.36, 0.24, yaw, 0x17181a);
    }
    const [cx, cz] = fr(0.05, 0);
    world.physics.addOrientedBox(cx, cz, 1.02, 2.62, yaw, 0, KERB + 2.45, 'metal', F().ALL);
  }

  /** A pop-up awning (four legs, a canopy with a valance), its legs solid. */
  function awning(world, x, z, yaw, w, d, hex, word) {
    const ctx = world.ctxAt(x, z);
    const fr = C().frame(x, z, yaw);
    const leg = VH.col(0xc8ccd0);
    const can = VH.col(hex || 0xc8202a);
    for (const sf of [-1, 1]) for (const sr of [-1, 1]) {
      const [px, pz] = fr(sf * (d / 2 - 0.05), sr * (w / 2 - 0.05));
      ctx.detail.box(px - 0.04, KERB, pz - 0.04, px + 0.04, KERB + 2.3, pz + 0.04, leg);
      world.physics.addBox(px - 0.06, 0, pz - 0.06, px + 0.06, KERB + 2.3, pz + 0.06, 'pole', F().SOLID | F().SHOTS);
    }
    const [cx, cz] = fr(0, 0);
    ctx.detail.orientedBox(cx, cz, w / 2, d / 2, yaw, KERB + 2.3, KERB + 2.36, can);
    // The crown: a smaller raised panel over the middle.
    ctx.detail.orientedBox(cx, cz, w / 2 - 0.5, d / 2 - 0.5, yaw, KERB + 2.36, KERB + 2.52, VH.colMul(can, 1.08));
    // The canopy is solid too (someone up on a table under it meets it, not their head through it).
    world.physics.addOrientedBox(cx, cz, w / 2, d / 2, yaw, KERB + 2.3, KERB + 2.52, 'awning', F().SOLID);
    for (const sf of [-1, 1]) {
      const [px, pz] = fr(sf * d / 2, 0);
      ctx.detail.orientedBox(px, pz, w / 2, 0.01, yaw, KERB + 2.0, KERB + 2.3, VH.colMul(can, 0.85));
    }
    if (word) {
      const [px, pz] = fr(d / 2 + 0.03, 0);
      VH.Landmarks.sign(world, { x: px, y: KERB + 2.15, z: pz, yaw, w: Math.min(w - 0.3, 3.2), h: 0.28, lines: [word], style: 'brand', colors: { bg: ['#1b1d22', '#2a2d33'], fg: '#ffffff' }, frame: 0x1b1d22 });
    }
  }

  /**
   * A floodlight mast: a tapered pole with a bank of lamps facing `face`
   * (yaw) that glows at night, and a pool of light on the ground.
   */
  function floodMast(world, x, z, h, face, poolR, n) {
    const ctx = world.ctxAt(x, z);
    const grey = VH.col(0x8e959c);
    ctx.prop.cylinder(x, KERB, z, 0.24, 0.15, h, 8, grey, true);
    S().disc(world, x, z, 0.25, 0, KERB + h, 'pole', F().SOLID | F().SHOTS);
    const fx = Math.sin(face), fz = Math.cos(face);
    const k = n || 4;
    const bw = 0.75 * k;
    const bx = x + fx * 0.3, bz = z + fz * 0.3;
    ctx.prop.orientedBox(bx, bz, bw / 2, 0.25, face, KERB + h - 0.4, KERB + h + 0.9, VH.col(0x3a3f45));
    ctx.screen.orientedBox(bx + fx * 0.26, bz + fz * 0.26, bw / 2 - 0.1, 0.01, face, KERB + h - 0.3, KERB + h + 0.8, VH.col(0xfff4d8, 2.2));
    world.floodlights = world.floodlights || [];
    if (poolR) world.floodlights.push({ x: x + fx * poolR * 1.1, z: z + fz * poolR * 1.1, r: poolR, y: KERB + 0.03, strength: 0.6 });
  }

  /**
   * A barrier gate across a lane: the post box at (x, z) and an arm `len`
   * long along yaw's local +X, raised (open) or down. The post is solid;
   * the down arm is solid to people (cars stop at it).
   */
  function barrierArm(world, x, z, yaw, len, open) {
    const ctx = world.ctxAt(x, z);
    const fr = C().frame(x, z, yaw);
    ctx.prop.orientedBox(x, z, 0.25, 0.25, yaw, KERB, KERB + 1.05, VH.col(0xe8b21c));
    world.physics.addOrientedBox(x, z, 0.27, 0.27, yaw, 0, KERB + 1.05, 'metal', F().ALL);
    const y = KERB + 0.95;
    if (open) {
      for (let i = 0; i < 6; i++) {
        const y0 = y + (i / 6) * (len - 0.3), y1 = y + ((i + 1) / 6) * (len - 0.3);
        ctx.prop.orientedBox(x, z, 0.06, 0.06, yaw, y0, y1, VH.col(i % 2 ? 0xc8202a : 0xf2f2ee));
      }
      world.physics.addOrientedBox(x, z, 0.08, 0.08, yaw, y, y + len - 0.3, 'pole', F().SOLID | F().SHOTS);
    } else {
      for (let i = 0; i < 6; i++) {
        const [px, pz] = fr(0, 0.3 + (i + 0.5) * (len - 0.3) / 6);
        ctx.prop.orientedBox(px, pz, (len - 0.3) / 12, 0.05, yaw + Math.PI / 2, y - 0.06, y + 0.06, VH.col(i % 2 ? 0xc8202a : 0xf2f2ee));
      }
      const [mx, mz] = fr(0, 0.3 + (len - 0.3) / 2);
      world.physics.addOrientedBox(mx, mz, (len - 0.3) / 2, 0.08, yaw + Math.PI / 2, y - 0.08, y + 0.08, 'pole', F().ALL);
      const [ex, ez] = fr(0, len);
      ctx.prop.box(ex - 0.06, KERB, ez - 0.06, ex + 0.06, y, ez + 0.06, VH.col(0x3a3f45)); // the rest post
      world.physics.addBox(ex - 0.08, 0, ez - 0.08, ex + 0.08, y, ez + 0.08, 'pole', F().SOLID | F().SHOTS);
    }
  }

  /**
   * A room you can walk into: four walls with a doorway (side 'n' | 's' |
   * 'e' | 'w', `door` wide, centred at `at` along that side), windows, a flat
   * roof, a floor, a strip light inside (glows at night). r = { x0, z0, x1, z1 }.
   * o = { h, wall, roof, trim, at, door, y0 }. Returns the ctx.
   */
  function cabin(world, r, side, o) {
    o = o || {};
    const ctx = world.ctxAt((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2);
    const h = o.h || 2.7, t = 0.15, y0 = o.y0 === undefined ? KERB : o.y0;
    const wall = VH.col(o.wall || 0xe8e4da);
    const trim = VH.col(o.trim || 0x3a3f45);
    const dw = o.door || 1.2;
    const along = side === 'n' || side === 's';
    const mid = o.at === undefined ? (along ? (r.x0 + r.x1) / 2 : (r.z0 + r.z1) / 2) : o.at;
    const wallBox = (x0, z0, x1, z1) => {
      ctx.b.box(x0, y0, z0, x1, y0 + h, z1, wall);
      world.physics.addBox(x0, 0, z0, x1, y0 + h, z1, 'building', F().ALL);
    };
    const sides = {
      n: [r.x0, r.z0, r.x1, r.z0 + t], s: [r.x0, r.z1 - t, r.x1, r.z1],
      w: [r.x0, r.z0, r.x0 + t, r.z1], e: [r.x1 - t, r.z0, r.x1, r.z1],
    };
    for (const k of Object.keys(sides)) {
      const [x0, z0, x1, z1] = sides[k];
      if (k !== side) { wallBox(x0, z0, x1, z1); continue; }
      if (along) {
        wallBox(x0, z0, mid - dw / 2, z1);
        wallBox(mid + dw / 2, z0, x1, z1);
        ctx.b.box(mid - dw / 2, y0 + 2.2, z0, mid + dw / 2, y0 + h, z1, wall);
        world.physics.addBox(mid - dw / 2, y0 + 2.2, z0, mid + dw / 2, y0 + h, z1, 'building', F().ALL);
        ctx.prop.box(mid - dw / 2 - 0.06, y0, z0 - 0.02, mid - dw / 2, y0 + 2.2, z1 + 0.02, trim); // solidity: passable (the door frame, inside the wall's collider)
        ctx.prop.box(mid + dw / 2, y0, z0 - 0.02, mid + dw / 2 + 0.06, y0 + 2.2, z1 + 0.02, trim); // solidity: passable (the door frame, inside the wall's collider)
      } else {
        wallBox(x0, z0, x1, mid - dw / 2);
        wallBox(x0, mid + dw / 2, x1, z1);
        ctx.b.box(x0, y0 + 2.2, mid - dw / 2, x1, y0 + h, mid + dw / 2, wall);
        world.physics.addBox(x0, y0 + 2.2, mid - dw / 2, x1, y0 + h, mid + dw / 2, 'building', F().ALL);
        ctx.prop.box(x0 - 0.02, y0, mid - dw / 2 - 0.06, x1 + 0.02, y0 + 2.2, mid - dw / 2, trim); // solidity: passable (the door frame, inside the wall's collider)
        ctx.prop.box(x0 - 0.02, y0, mid + dw / 2, x1 + 0.02, y0 + 2.2, mid + dw / 2 + 0.06, trim); // solidity: passable (the door frame, inside the wall's collider)
      }
    }
    // Windows: glass panels on the outside of the long walls (glow a little at night).
    const glass = VH.col(0xbfe0f0, 0.5);
    const winY0 = y0 + 1.0, winY1 = y0 + 2.0;
    for (const k of ['n', 's', 'e', 'w']) {
      const [x0, z0, x1, z1] = sides[k];
      const lenW = (k === 'n' || k === 's') ? x1 - x0 : z1 - z0;
      const nWin = Math.max(1, Math.floor(lenW / 3));
      for (let i = 0; i < nWin; i++) {
        const a = (i + 0.5) / nWin;
        const c = (k === 'n' || k === 's') ? x0 + a * (x1 - x0) : z0 + a * (z1 - z0);
        if (k === side && Math.abs(c - mid) < dw / 2 + 0.9) continue;
        const half = Math.min(0.8, lenW / nWin / 2 - 0.4);
        if (half < 0.3) continue;
        if (k === 'n') ctx.screen.box(c - half, winY0, z0 - 0.02, c + half, winY1, z0 - 0.01, glass);
        else if (k === 's') ctx.screen.box(c - half, winY0, z1 + 0.01, c + half, winY1, z1 + 0.02, glass);
        else if (k === 'w') ctx.screen.box(x0 - 0.02, winY0, c - half, x0 - 0.01, winY1, c + half, glass);
        else ctx.screen.box(x1 + 0.01, winY0, c - half, x1 + 0.02, winY1, c + half, glass);
      }
    }
    // The roof (a slab with a lip), the floor and a strip light.
    ctx.prop.box(r.x0 - 0.15, y0 + h, r.z0 - 0.15, r.x1 + 0.15, y0 + h + 0.18, r.z1 + 0.15, VH.col(o.roof || 0x5a5e64), { bottom: true });
    world.physics.addBox(r.x0 - 0.15, y0 + h, r.z0 - 0.15, r.x1 + 0.15, y0 + h + 0.18, r.z1 + 0.15, 'building', F().ALL);
    ctx.interior.topRect(r.x0 + t, r.z0 + t, r.x1 - t, r.z1 - t, y0 + 0.05, VH.col(0x9a9890)); // (5 cm up: a lawn or tarmac under it never shows through)
    const lx = (r.x0 + r.x1) / 2, lz = (r.z0 + r.z1) / 2;
    ctx.screen.box(lx - 0.6, y0 + h - 0.06, lz - 0.08, lx + 0.6, y0 + h - 0.02, lz + 0.08, VH.col(0xfff6e0, 1.2));
    return ctx;
  }

  /**
   * A barrier that lifts for cars: the post box at (x, z), the arm `len` long
   * along yaw's local +X (world (cos yaw, -sin yaw)). The arm is a mesh of
   * its own that swings up while a vehicle is near (updateBarriers) and its
   * collider goes with it; people walk round it.
   */
  let ARM_GEO = null;
  function liftBarrier(world, x, z, yaw, len) {
    const ctx = world.ctxAt(x, z);
    ctx.prop.orientedBox(x, z, 0.25, 0.25, yaw, KERB, KERB + 1.05, VH.col(0xe8b21c));
    world.physics.addOrientedBox(x, z, 0.27, 0.27, yaw, 0, KERB + 1.05, 'metal', F().ALL);
    ctx.prop.orientedBox(x, z, 0.18, 0.05, yaw, KERB + 1.05, KERB + 1.12, VH.col(0x1b1d22));
    if (!ARM_GEO) {
      const b = shellBuilder();
      for (let i = 0; i < 8; i++) b.box(0.25 + i * 0.6, -0.06, -0.05, 0.25 + (i + 1) * 0.6, 0.06, 0.05, i % 2 ? 0xc8202a : 0xf2f2ee);
      ARM_GEO = b.geometry();
    }
    const mesh = new THREE.Mesh(ARM_GEO, VH.Materials.get('prop'));
    mesh.position.set(x, KERB + 0.95, z);
    mesh.rotation.order = 'YZX';
    mesh.rotation.y = yaw;
    mesh.scale.x = (len - 0.25) / 4.8;
    mesh.castShadow = true;
    mesh.name = 'barrier arm';
    world.chunkAt(x, z).group.add(mesh);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const mx = x + c * len / 2, mz = z - s * len / 2;
    const col = world.physics.addOrientedBox(mx, mz, len / 2 - 0.2, 0.08, yaw, KERB + 0.85, KERB + 1.05, 'pole', F().ALL);
    // The rest post at the far end.
    const ex = x + c * (len + 0.05), ez = z - s * (len + 0.05);
    ctx.prop.box(ex - 0.06, KERB, ez - 0.06, ex + 0.06, KERB + 0.9, ez + 0.06, VH.col(0x3a3f45));
    world.physics.addBox(ex - 0.08, 0, ez - 0.08, ex + 0.08, KERB + 0.9, ez + 0.08, 'pole', F().SOLID | F().SHOTS);
    const B = { mesh, col, x: mx, z: mz, a: 0, flags: col.flags };
    (world.townBarriers || (world.townBarriers = [])).push(B);
    return B;
  }

  /** Lift each barrier while a vehicle (Jay's, or one he is in) is within 9 m of its arm; lower it after. */
  function updateBarriers(game, dt) {
    const world = game.world;
    if (!world || !world.townBarriers) return;
    const list = game.vehicles && game.vehicles.list;
    for (const B of world.townBarriers) {
      let near = false;
      if (list) for (const v of list) {
        if (v.removed || v.role === 'parked') continue;
        const dx = v.pos.x - B.x, dz = v.pos.z - B.z;
        if (dx * dx + dz * dz < 81) { near = true; break; }
      }
      const target = near ? 1 : 0;
      if (B.a === target) continue;
      B.a = target > B.a ? Math.min(1, B.a + dt * 1.6) : Math.max(0, B.a - dt * 0.9);
      B.mesh.rotation.z = B.a * 1.45;
      B.mesh.updateMatrix(); // (the world's built meshes do not update their matrices themselves: World.freezeStatic)
      B.mesh.updateMatrixWorld();
      const up = B.a > 0.35;
      B.col.disabled = up;
      B.col.flags = up ? 0 : B.flags;
    }
  }

  /** A shuttle bus (static), merged and solid: o = { hex, stripe, word }. */
  function bus(world, x, z, yaw, o) {
    o = o || {};
    const ctx = world.ctxAt(x, z);
    const fr = C().frame(x, z, yaw);
    const body = VH.col(o.hex || 0xf2f2ee);
    const ob = (f, r, hf, hr, y0, y1, c) => {
      const [px, pz] = fr(f, r);
      ctx.prop.orientedBox(px, pz, hr, hf, yaw, KERB + y0, KERB + y1, c);
    };
    ob(0, 0, 5.4, 1.25, 0.35, 3.0, body);
    for (const s of [-1, 1]) ob(0.4, s * 1.26, 4.6, 0.01, 1.35, 2.45, VH.col(0x1d2832)); // the windows
    ob(5.41, 0, 0.01, 1.15, 1.2, 2.7, VH.col(0x1d2832)); // the windscreen
    if (o.stripe) for (const s of [-1, 1]) ob(0, s * 1.262, 5.3, 0.01, 0.75, 1.05, VH.col(o.stripe));
    ob(-5.41, 0, 0.01, 1.1, 1.6, 2.6, VH.col(0x1d2832));
    ob(5.42, 0, 0.02, 0.9, 2.75, 2.95, VH.col(0xffb43a)); // the destination board (it glows at night: drawn twice below)
    ctx.screen.orientedBox(fr(5.44, 0)[0], fr(5.44, 0)[1], 0.88, 0.01, yaw, KERB + 2.76, KERB + 2.94, VH.col(0xffb43a, 1.4));
    ob(0, 0, 4.6, 1.0, 3.0, 3.2, VH.col(0xc8ccd0)); // the roof pod
    for (const f of [3.6, -3.4]) for (const s of [-1, 1]) {
      const [px, pz] = fr(f, s * 1.1);
      C().wheel(ctx.prop, px, KERB + 0.48, pz, 0.48, 0.32, yaw, 0x17181a);
    }
    world.physics.addOrientedBox(x, z, 1.3, 5.45, yaw, 0, KERB + 3.2, 'metal', F().ALL);
    if (o.word) {
      const [sx, sz] = fr(0, 1.27);
      VH.Landmarks.sign(world, { x: sx, y: KERB + 0.9 + 0.01, z: sz, yaw: yaw + PI2, w: 5, h: 0.36, lines: [o.word], style: 'brand', colors: o.colors || { bg: ['#2a55a8', '#1d3f80'], fg: '#ffffff' } });
    }
  }
  const PI2 = Math.PI / 2;

  /** A desk with a chair and a screen (solid to the knee and up). */
  function desk(world, x, z, yaw, hex) {
    const ctx = world.ctxAt(x, z);
    const fr = C().frame(x, z, yaw);
    ctx.interior.orientedBox(x, z, 0.7, 0.35, yaw, KERB + 0.72, KERB + 0.76, VH.col(hex || 0x8a6a48));
    for (const s of [-1, 1]) {
      const [px, pz] = fr(0, s * 0.62);
      ctx.interior.orientedBox(px, pz, 0.04, 0.32, yaw, KERB, KERB + 0.72, VH.col(0x3a3f45));
    }
    const [sx, sz] = fr(0.15, 0.1);
    ctx.interior.orientedBox(sx, sz, 0.25, 0.03, yaw, KERB + 0.78, KERB + 1.1, VH.col(0x1b1d22));
    ctx.screen.orientedBox(sx + Math.sin(yaw) * -0.035, sz + Math.cos(yaw) * -0.035, 0.22, 0.005, yaw, KERB + 0.8, KERB + 1.08, VH.col(0x6ab8e8, 0.8));
    const [cx, cz] = fr(-0.65, 0);
    ctx.interior.orientedBox(cx, cz, 0.24, 0.24, yaw, KERB + 0.42, KERB + 0.48, VH.col(0x2a2d31));
    ctx.interior.orientedBox(cx + Math.sin(yaw) * -0.22, cz + Math.cos(yaw) * -0.22, 0.24, 0.03, yaw, KERB + 0.48, KERB + 0.95, VH.col(0x2a2d31));
    world.physics.addOrientedBox(x, z, 0.72, 0.37, yaw, 0, KERB + 0.78, 'furniture', F().SOLID | F().SHOTS);
    world.physics.addOrientedBox(sx, sz, 0.27, 0.05, yaw, KERB + 0.78, KERB + 1.1, 'furniture', F().SOLID | F().SHOTS); // the screen
    world.physics.addOrientedBox(cx, cz, 0.26, 0.26, yaw, 0, KERB + 0.95, 'furniture', F().SOLID | F().SHOTS);
  }

  /** A paint line or block on the ground, any angle: a thin oriented box on the decal surface. */
  function paint(world, cx, cz, hx, hz, yaw, hex, y) {
    const ctx = world.ctxAt(cx, cz);
    ctx.marks.orientedBox(cx, cz, hx, hz, yaw, (y === undefined ? KERB : y) + 0.004, (y === undefined ? KERB : y) + 0.02, VH.col(hex || 0xf4f4ef)); // solidity: passable (paint)
  }

  /** A flat convex polygon facing up at height y on a surface: pts [[x, z], ...] in either winding. */
  function flat(surf, pts, y, col) {
    let a = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      a += p[0] * q[1] - q[0] * p[1];
    }
    const P = pts.map((p) => [p[0], y, p[1]]);
    if (a > 0) P.reverse();
    surf.polygon(P, Array.isArray(col) ? col : VH.col(col));
  }

  VH.TownKit = { KERB, SHELL_LOD, shells, updateShells, clamp, damage, SHAPES, liftBarrier, updateBarriers, bus, lorry, forklift, container, van, awning, floodMast, barrierArm, cabin, desk, paint, flat, SHELL_COLOURS };
})();
