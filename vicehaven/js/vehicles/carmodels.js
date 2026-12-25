/*
 * vehicles/carmodels.js — procedurally modelled cars. Nothing is loaded from files.
 *
 *   VH.CarModels.TYPES        { id: spec } for every vehicle type
 *   VH.CarModels.list()       the type ids
 *   VH.CarModels.build(id, { color, seed, lod })  → CarModel
 *
 * Local frame: the car faces +Z, +X is the car's LEFT, +Y is up, the origin is
 * the centre of the footprint at ground level and the tyres touch y = 0.
 *
 * How a body is made
 *   A side profile (a closed contour in the z–y plane, with the wheel arches cut
 *   out as arcs) is extruded across the width by a custom extruder that rounds
 *   every edge with a true quarter-round bevel and analytic normals. The side
 *   caps are re-triangulated into small triangles so the body can then be bent:
 *   plan-view taper and rounded nose and tail, tumblehome, fender peaks. Normals
 *   follow the bend through the deformation's Jacobian, so reflections stay
 *   smooth. The glasshouse is a second, narrower extrusion.
 *   Lamps, grilles, glass, plates, seams and decals are "patches": small grids
 *   ray-cast onto the finished body so they hug its curves exactly.
 *
 * Draw calls: every static part is merged (VH.GeometryBuilder) into one of three
 * meshes, plus one mesh per wheel = 7 calls per car.
 *   paint   MeshPhysicalMaterial, clearcoat; one shared material per colour
 *   trim    glass, rubber, chrome, plastic; ONE shared material for all cars and
 *           wheels (roughness and metalness travel per vertex in aRM)
 *   lights  lamps, plates and decals; one small material per car so lamps can be
 *           switched: an aLight group id per vertex indexes a uniform array of
 *           HDR emissive colours (headlights, tails, reverse, siren red / blue ...)
 * Geometry is cached per (type, lod, livery colour) and wheels per (size, style).
 *
 * No THREE access at load time: everything happens inside functions.
 */
(function () {
  'use strict';

  const VH = window.VH;

  // ------------------------------------------------------------- helpers
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  function sstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }
  /** Smooth interpolation through [t, value] keys sorted by t. */
  function keyed(keys, t) {
    if (!keys || !keys.length) return 1;
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i][0]) return lerp(keys[i - 1][1], keys[i][1], sstep(keys[i - 1][0], keys[i][0], t));
    }
    return keys[keys.length - 1][1];
  }

  // Roughness / metalness presets for the trim and lights materials.
  const RM = {
    glass: [0.03, 0.0],
    rubber: [0.9, 0.0],
    tyre: [0.91, 0.0], // rubber that the trim shader gives tread and sidewall detail (TYRE_FRAGMENT)
    tread: [0.95, 0.0],
    plastic: [0.62, 0.0],
    satin: [0.42, 0.35],
    chrome: [0.1, 1.0],
    alloy: [0.26, 0.9],
    metal: [0.4, 0.85],
    disc: [0.45, 0.8],
    lens: [0.1, 0.12],
    tail: [0.1, 0.1],
    decal: [0.34, 0.0],
    gloss: [0.22, 0.1],
    dark: [0.55, 0.2],
  };

  const COL = {
    glass: 0x0f161c,
    black: 0x0b0b0c,
    plastic: 0x17181a,
    grille: 0x0a0b0c,
    chrome: 0xdadde0,
    rubber: 0x141414,
    liner: 0x070707,
    headLens: 0xd6dde3,
    tailLens: 0x8c0a0c,
    reverse: 0xdadada,
    amber: 0xc0620a,
    white: 0xffffff,
    mirror: 0x3c4852,
  };

  // Emissive light groups (index into the per-car uniform array).
  const G = { NONE: 0, HEAD: 1, DRL: 2, TAIL: 3, REVERSE: 4, RED: 5, BLUE: 6, SIGN: 7, PLATE: 8, AMBER: 9, WHITE: 10 };
  const GROUPS = 11;

  // ------------------------------------------------------------ MeshData
  /** A small indexed mesh under construction (positions, normals, optional uv). */
  class MeshData {
    constructor() {
      this.p = [];
      this.n = [];
      this.i = [];
      this.uv = null;
    }
    v(x, y, z, nx, ny, nz) {
      this.p.push(x, y, z);
      const l = Math.hypot(nx, ny, nz) || 1;
      this.n.push(nx / l, ny / l, nz / l);
      return this.p.length / 3 - 1;
    }
    /** A triangle, wound so its face agrees with its vertex normals. */
    tri(a, b, c) {
      const P = this.p, N = this.n;
      const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2];
      const ux = P[b * 3] - ax, uy = P[b * 3 + 1] - ay, uz = P[b * 3 + 2] - az;
      const vx = P[c * 3] - ax, vy = P[c * 3 + 1] - ay, vz = P[c * 3 + 2] - az;
      const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
      if (fx * fx + fy * fy + fz * fz < 1e-16) return;
      const nx = N[a * 3] + N[b * 3] + N[c * 3];
      const ny = N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1];
      const nz = N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2];
      if (fx * nx + fy * ny + fz * nz < 0) this.i.push(a, c, b);
      else this.i.push(a, b, c);
    }
    quad(a, b, c, d) {
      this.tri(a, b, c);
      this.tri(a, c, d);
    }
    /** A flat quad with its own vertices; `hint` says which way is outward. */
    flat(p0, p1, p2, p3, hint) {
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
      const vx = p3[0] - p0[0], vy = p3[1] - p0[1], vz = p3[2] - p0[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (hint && nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const a = this.v(p0[0], p0[1], p0[2], nx, ny, nz);
      const b = this.v(p1[0], p1[1], p1[2], nx, ny, nz);
      const c = this.v(p2[0], p2[1], p2[2], nx, ny, nz);
      const d = this.v(p3[0], p3[1], p3[2], nx, ny, nz);
      this.quad(a, b, c, d);
    }
    append(o) {
      const base = this.p.length / 3;
      for (let k = 0; k < o.p.length; k++) {
        this.p.push(o.p[k]);
        this.n.push(o.n[k]);
      }
      for (let k = 0; k < o.i.length; k++) this.i.push(base + o.i[k]);
      return this;
    }
    /** Apply a THREE.Matrix4 (positions and normals). */
    applyMatrix(m) {
      const e = m.elements;
      const nm = new THREE.Matrix3().getNormalMatrix(m).elements;
      const P = this.p, N = this.n;
      for (let k = 0; k < P.length; k += 3) {
        const x = P[k], y = P[k + 1], z = P[k + 2];
        P[k] = e[0] * x + e[4] * y + e[8] * z + e[12];
        P[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        P[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        const a = N[k], b = N[k + 1], c = N[k + 2];
        let nx = nm[0] * a + nm[3] * b + nm[6] * c;
        let ny = nm[1] * a + nm[4] * b + nm[7] * c;
        let nz = nm[2] * a + nm[5] * b + nm[8] * c;
        const l = Math.hypot(nx, ny, nz) || 1;
        N[k] = nx / l;
        N[k + 1] = ny / l;
        N[k + 2] = nz / l;
      }
      // A mirroring matrix flips the winding.
      if (m.determinant() < 0) {
        for (let k = 0; k < this.i.length; k += 3) {
          const t = this.i[k + 1];
          this.i[k + 1] = this.i[k + 2];
          this.i[k + 2] = t;
        }
      }
      return this;
    }
    at(x, y, z, ry, rx, rz) {
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0, 'YXZ'));
      m.setPosition(x, y, z);
      return this.applyMatrix(m);
    }
    get triCount() {
      return this.i.length / 3;
    }
    toGeometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setIndex(this.i);
      g.computeBoundingSphere();
      g.computeBoundingBox();
      return g;
    }
  }

  function fromGeometry(geo) {
    const md = new MeshData();
    const pos = geo.attributes.position, nrm = geo.attributes.normal;
    for (let k = 0; k < pos.count; k++) md.v(pos.getX(k), pos.getY(k), pos.getZ(k), nrm.getX(k), nrm.getY(k), nrm.getZ(k));
    if (geo.index) for (let k = 0; k < geo.index.count; k++) md.i.push(geo.index.getX(k));
    else for (let k = 0; k < pos.count; k++) md.i.push(k);
    return md;
  }

  /** One geometry from several with the same attributes (the first one's set), indices offset. */
  function concatGeometry(list) {
    let nv = 0, ni = 0;
    for (const g of list) {
      nv += g.attributes.position.count;
      ni += g.index ? g.index.count : g.attributes.position.count;
    }
    const out = new THREE.BufferGeometry();
    for (const name of Object.keys(list[0].attributes)) {
      const size = list[0].attributes[name].itemSize, arr = new Float32Array(nv * size);
      let o = 0;
      for (const g of list) {
        const a = g.attributes[name], n = g.attributes.position.count;
        if (a && a.itemSize === size) arr.set(a.array.subarray(0, n * size), o);
        o += n * size;
      }
      out.setAttribute(name, new THREE.BufferAttribute(arr, size));
    }
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let o = 0, base = 0;
    for (const g of list) {
      const n = g.attributes.position.count;
      if (g.index) for (let k = 0; k < g.index.count; k++) idx[o++] = base + g.index.array[k];
      else for (let k = 0; k < n; k++) idx[o++] = base + k;
      base += n;
    }
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    out.computeBoundingSphere();
    out.computeBoundingBox();
    return out;
  }

  // ------------------------------------------------------------ contours
  /**
   * Control points → a finely sampled closed contour in (z, y).
   *   [z, y]        a sharp corner         [z, y, r]  rounded over about r metres
   *   { arch: [zc, yc, radius], y, top }    a wheel arch cut up from the base line y (flattened at top)
   */
  function contour(points, segs, maxSeg) {
    const base = [];
    for (const p of points) {
      if (p.arch) {
        const zc = p.arch[0], yc = p.arch[1], ra = p.arch[2];
        const a0 = Math.asin(clamp((p.y - yc) / ra, -0.99, 0.99));
        const nA = Math.max(6, Math.round(segs * 3.6));
        for (let i = 0; i <= nA; i++) {
          const a = lerp(Math.PI - a0, a0, i / nA);
          base.push([zc + ra * Math.cos(a), Math.min(yc + ra * Math.sin(a), p.top === undefined ? Infinity : p.top), 0]);
        }
      } else base.push([p[0], p[1], p[2] || 0]);
    }
    const out = [];
    const n = base.length;
    for (let i = 0; i < n; i++) {
      const p = base[i], r = p[2];
      if (!r) {
        out.push([p[0], p[1]]);
        continue;
      }
      const a = base[(i + n - 1) % n], b = base[(i + 1) % n];
      const la = Math.hypot(a[0] - p[0], a[1] - p[1]) || 1, lb = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
      const ta = Math.min(r, la * 0.5) / la, tb = Math.min(r, lb * 0.5) / lb;
      const A = [p[0] + (a[0] - p[0]) * ta, p[1] + (a[1] - p[1]) * ta];
      const B = [p[0] + (b[0] - p[0]) * tb, p[1] + (b[1] - p[1]) * tb];
      const d1x = (p[0] - a[0]) / la, d1y = (p[1] - a[1]) / la, d2x = (b[0] - p[0]) / lb, d2y = (b[1] - p[1]) / lb;
      const ang = Math.acos(clamp(d1x * d2x + d1y * d2y, -1, 1));
      const k = Math.max(1, Math.ceil(segs * ang / (Math.PI / 2)));
      for (let s = 0; s <= k; s++) {
        const t = s / k, u = 1 - t;
        out.push([u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1]]);
      }
    }
    // Split long straight runs so the body can bend smoothly; drop duplicates.
    const res = [];
    for (let i = 0; i < out.length; i++) {
      const p = out[i], q = out[(i + 1) % out.length];
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d < 1e-4) continue;
      res.push(p);
      const k = Math.ceil(d / maxSeg);
      for (let s = 1; s < k; s++) res.push([lerp(p[0], q[0], s / k), lerp(p[1], q[1], s / k)]);
    }
    // Counter-clockwise seen from +X (z to the right, y up).
    let area = 0;
    for (let i = 0; i < res.length; i++) {
      const p = res[i], q = res[(i + 1) % res.length];
      area += p[0] * q[1] - q[0] * p[1];
    }
    if (area < 0) res.reverse();
    return res;
  }

  /**
   * Earcut answers the exactly collinear points of a straight run (contour splits them) with zero-area
   * triangles and with chords that run along the boundary past them; MeshData.tri drops the zero-area
   * ones, so the cap would no longer share those points with the bevel ring (T-junctions that open into
   * cracks when the body is bent). Split every edge that has a boundary point (index < nb) on it, then
   * drop the slivers.
   */
  function mendCollinear(verts, tris, nb) {
    const out = [], stack = tris.slice();
    for (let guard = 0; stack.length && guard < 40000; guard++) {
      const T = stack.pop();
      let split = false;
      for (let e = 0; e < 3 && !split; e++) {
        const a = T[e], b = T[(e + 1) % 3], c = T[(e + 2) % 3];
        const ax = verts[a][0], ay = verts[a][1], dx = verts[b][0] - ax, dy = verts[b][1] - ay;
        const l2 = dx * dx + dy * dy;
        if (l2 < 1e-12) continue;
        for (let k = 0; k < nb; k++) {
          if (k === a || k === b || k === c) continue;
          const px = verts[k][0] - ax, py = verts[k][1] - ay;
          const t = (px * dx + py * dy) / l2;
          if (t <= 1e-6 || t >= 1 - 1e-6) continue;
          const cr = px * dy - py * dx;
          if (cr * cr > 1e-12 * l2) continue; // more than a micron off the edge
          stack.push([a, k, c], [k, b, c]);
          split = true;
          break;
        }
      }
      if (split) continue;
      const [a, b, c] = T;
      const ar = (verts[b][0] - verts[a][0]) * (verts[c][1] - verts[a][1]) - (verts[b][1] - verts[a][1]) * (verts[c][0] - verts[a][0]);
      if (Math.abs(ar) > 1e-10) out.push(T);
    }
    return out;
  }

  /** Longest-edge bisection of a 2D triangulation until every edge is short (maxLen: metres, or a function of z). */
  function refine(verts, tris, maxLen) {
    const lim = typeof maxLen === 'function' ? maxLen : () => maxLen;
    const d2 = (a, b) => {
      const dx = verts[a][0] - verts[b][0], dy = verts[a][1] - verts[b][1];
      return dx * dx + dy * dy;
    };
    let guard = 0;
    for (let t = 0; t < tris.length && guard < 6000; ) {
      const T = tris[t];
      let e = 0, best = d2(T[0], T[1]);
      const l1 = d2(T[1], T[2]), l2 = d2(T[2], T[0]);
      if (l1 > best) {
        best = l1;
        e = 1;
      }
      if (l2 > best) {
        best = l2;
        e = 2;
      }
      const ml = lim((verts[T[0]][0] + verts[T[1]][0] + verts[T[2]][0]) / 3);
      if (best <= ml * ml) {
        t++;
        continue;
      }
      guard++;
      const a = T[e], b = T[(e + 1) % 3];
      const m = verts.length;
      verts.push([(verts[a][0] + verts[b][0]) / 2, (verts[a][1] + verts[b][1]) / 2]);
      for (let s = 0, n = tris.length; s < n; s++) {
        const S = tris[s];
        for (let k = 0; k < 3; k++) {
          const p = S[k], q = S[(k + 1) % 3];
          if ((p === a && q === b) || (p === b && q === a)) {
            const r = S[(k + 2) % 3];
            tris[s] = [p, m, r];
            tris.push([m, q, r]);
            break;
          }
        }
      }
    }
  }

  const CREASE_COS = Math.cos(40 * Math.PI / 180);

  /**
   * Extrude a contour across the car's width (x) with quarter-round edges of
   * radius `bevel`. Normals are analytic; flat side caps are re-triangulated
   * into triangles no longer than `capEdge` so they can be bent later.
   */
  function extrude(cont, width, bevel, bevelSegs, steps, capEdge) {
    const n = cont.length;
    const recs = [];
    for (let k = 0; k < n; k++) {
      const p = cont[k], a = cont[(k + n - 1) % n], b = cont[(k + 1) % n];
      let dz = p[0] - a[0], dy = p[1] - a[1];
      let l = Math.hypot(dz, dy) || 1;
      const n1z = dy / l, n1y = -dz / l;
      dz = b[0] - p[0];
      dy = b[1] - p[1];
      l = Math.hypot(dz, dy) || 1;
      const n2z = dy / l, n2y = -dz / l;
      const dot = n1z * n2z + n1y * n2y;
      let mz = (n1z + n2z) / (1 + dot), my = (n1y + n2y) / (1 + dot);
      const ml = Math.hypot(mz, my);
      if (ml > 2.2) {
        mz *= 2.2 / ml;
        my *= 2.2 / ml;
      }
      if (dot < CREASE_COS) {
        recs.push({ z: p[0], y: p[1], nz: n1z, ny: n1y, mz, my });
        recs.push({ z: p[0], y: p[1], nz: n2z, ny: n2y, mz, my, dup: true });
      } else {
        const sz = n1z + n2z, sy = n1y + n2y, sl = Math.hypot(sz, sy) || 1;
        recs.push({ z: p[0], y: p[1], nz: sz / sl, ny: sy / sl, mz, my });
      }
    }
    const hw = width / 2, b = Math.min(bevel, hw * 0.9);
    // Where the contour turns tightly (nose and arch corners, the windscreen base) the mitred insets
    // of neighbouring points can pass each other and fold the cap: shrink the inset there until no
    // inset edge is shorter than 30% of its edge on the contour. Where the body is thinner than two
    // bevels (a deck just over an arch), no inset goes more than 45% of the way across.
    const U = recs.filter((q) => !q.dup);
    for (let k = 0; k < U.length; k++) {
      const p = U[k], ml = Math.hypot(p.mz, p.my);
      if (ml < 1e-6) continue;
      const dz = -p.mz / ml, dy = -p.my / ml;
      let near = Infinity;
      for (let j = 0; j < U.length; j++) {
        const j2 = (j + 1) % U.length;
        if (j === k || j2 === k) continue;
        const a = U[j], c = U[j2], ez = c.z - a.z, ey = c.y - a.y;
        const den = dz * ey - dy * ez;
        if (Math.abs(den) < 1e-9) continue;
        const wz = a.z - p.z, wy = a.y - p.y;
        const t = (wz * ey - wy * ez) / den, s = (wz * dy - wy * dz) / den;
        if (t > 1e-6 && s >= 0 && s <= 1 && t < near) near = t;
      }
      if (ml * b > 0.45 * near) {
        const f = (0.45 * near) / (ml * b);
        p.mz *= f;
        p.my *= f;
      }
    }
    for (let pass = 0; pass < 12; pass++) {
      let ok = true;
      for (let k = 0; k < U.length; k++) {
        const p = U[k], q = U[(k + 1) % U.length];
        const tz = q.z - p.z, ty = q.y - p.y, L = Math.hypot(tz, ty);
        if (L < 1e-6) continue;
        const shrink = (b * ((q.mz - p.mz) * tz + (q.my - p.my) * ty)) / L;
        if (shrink > 0.7 * L) {
          const f = (0.7 * L) / shrink;
          p.mz *= f;
          p.my *= f;
          q.mz *= f;
          q.my *= f;
          ok = false;
        }
      }
      if (ok) break;
    }
    // Last, any two inset edges that still cross pull their ends back toward the contour.
    const ins = (q) => [q.z - q.mz * b, q.y - q.my * b];
    const side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    for (let pass = 0; pass < 10; pass++) {
      const P = U.map(ins), N = P.length, hit = new Set();
      for (let i = 0; i < N; i++) {
        const a = P[i], a2 = P[(i + 1) % N];
        for (let j = i + 2; j < N; j++) {
          if (i === 0 && j === N - 1) continue;
          const c = P[j], c2 = P[(j + 1) % N];
          if (side(a, a2, c) * side(a, a2, c2) < 0 && side(c, c2, a) * side(c, c2, a2) < 0) {
            hit.add(i).add((i + 1) % N).add(j).add((j + 1) % N);
          }
        }
      }
      if (!hit.size) break;
      for (const k of hit) {
        U[k].mz *= 0.6;
        U[k].my *= 0.6;
      }
    }
    for (let k = 1; k < recs.length; k++) {
      if (recs[k].dup) {
        recs[k].mz = recs[k - 1].mz;
        recs[k].my = recs[k - 1].my;
      }
    }
    const rings = [];
    const ring = (sign, t) => rings.push({ x: sign * (hw - b + b * Math.cos(t)), d: b * (1 - Math.sin(t)), cx: sign * Math.cos(t), s: Math.sin(t) });
    for (let j = 0; j <= bevelSegs; j++) ring(1, (j / bevelSegs) * Math.PI / 2);
    for (let s = 1; s < steps; s++) rings.push({ x: hw - b - (2 * (hw - b) * s) / steps, d: 0, cx: 0, s: 1 });
    for (let j = bevelSegs; j >= 0; j--) ring(-1, (j / bevelSegs) * Math.PI / 2);

    const md = new MeshData();
    const idx = rings.map((r) => recs.map((q) => md.v(r.x, q.y - q.my * r.d, q.z - q.mz * r.d, r.cx, q.ny * r.s, q.nz * r.s)));
    const R = recs.length;
    for (let r = 0; r < rings.length - 1; r++) {
      for (let q = 0; q < R; q++) {
        const q2 = (q + 1) % R;
        if (recs[q2].dup) continue;
        md.quad(idx[r][q], idx[r][q2], idx[r + 1][q2], idx[r + 1][q]);
      }
    }
    // Side caps.
    const capRec = [];
    recs.forEach((q, k) => {
      if (!q.dup) capRec.push(k);
    });
    const verts = capRec.map((k) => [recs[k].z - recs[k].mz * b, recs[k].y - recs[k].my * b]);
    const nb = verts.length;
    const tris = mendCollinear(verts, THREE.ShapeUtils.triangulateShape(verts.map((v) => new THREE.Vector2(v[0], v[1])), []), nb);
    refine(verts, tris, capEdge);
    for (const side of [0, rings.length - 1]) {
      const sgn = side === 0 ? 1 : -1;
      const map = [];
      for (let k = 0; k < verts.length; k++) {
        map.push(k < nb ? idx[side][capRec[k]] : md.v(sgn * hw, verts[k][1], verts[k][0], sgn, 0, 0));
      }
      for (const T of tris) md.tri(map[T[0]], map[T[1]], map[T[2]]);
    }
    return md;
  }

  /** Bend a mesh by fn(x, y, z, out); normals follow via the Jacobian. */
  function deform(md, fn) {
    const P = md.p, N = md.n, e = 1e-3;
    const o = [0, 0, 0], a = [0, 0, 0], b = [0, 0, 0];
    const c0 = [0, 0, 0], c1 = [0, 0, 0], c2 = [0, 0, 0];
    const diff = (c) => {
      c[0] = (a[0] - b[0]) / (2 * e);
      c[1] = (a[1] - b[1]) / (2 * e);
      c[2] = (a[2] - b[2]) / (2 * e);
    };
    for (let k = 0; k < P.length; k += 3) {
      const x = P[k], y = P[k + 1], z = P[k + 2];
      fn(x + e, y, z, a); fn(x - e, y, z, b); diff(c0);
      fn(x, y + e, z, a); fn(x, y - e, z, b); diff(c1);
      fn(x, y, z + e, a); fn(x, y, z - e, b); diff(c2);
      fn(x, y, z, o);
      const nx = N[k], ny = N[k + 1], nz = N[k + 2];
      // Cofactor matrix times the normal (the inverse transpose up to scale).
      const rx = (c1[1] * c2[2] - c1[2] * c2[1]) * nx + (c2[1] * c0[2] - c2[2] * c0[1]) * ny + (c0[1] * c1[2] - c0[2] * c1[1]) * nz;
      const ry = (c1[2] * c2[0] - c1[0] * c2[2]) * nx + (c2[2] * c0[0] - c2[0] * c0[2]) * ny + (c0[2] * c1[0] - c0[0] * c1[2]) * nz;
      const rz = (c1[0] * c2[1] - c1[1] * c2[0]) * nx + (c2[0] * c0[1] - c2[1] * c0[0]) * ny + (c0[0] * c1[1] - c0[1] * c1[0]) * nz;
      const l = Math.hypot(rx, ry, rz) || 1;
      P[k] = o[0];
      P[k + 1] = o[1];
      P[k + 2] = o[2];
      N[k] = rx / l;
      N[k + 1] = ry / l;
      N[k + 2] = rz / l;
    }
    return md;
  }

  // ------------------------------------------------------------- surface
  /**
   * Ray casting against the finished body, for laying patches onto it: every triangle, both faces, the
   * nearest hit with the smoothly interpolated normal. Rays along an axis (most of them) look only at the
   * triangles in their cell of a 2D grid over the other two axes, built the first time it is needed.
   */
  class Surface {
    constructor(mds) {
      let n = 0;
      for (const md of mds) n += md.i.length / 3;
      const P = (this.P = new Float32Array(n * 9)), N = (this.N = new Float32Array(n * 9));
      let o = 0;
      for (const md of mds) {
        for (let k = 0; k < md.i.length; k++, o += 3) {
          const v = md.i[k] * 3;
          P[o] = md.p[v];
          P[o + 1] = md.p[v + 1];
          P[o + 2] = md.p[v + 2];
          N[o] = md.n[v];
          N[o + 1] = md.n[v + 1];
          N[o + 2] = md.n[v + 2];
        }
      }
      this.n = n;
      this.grids = [null, null, null];
    }
    /** The grid for rays along axis ax: cells over the other two axes listing the triangles over them. */
    grid(ax) {
      if (this.grids[ax]) return this.grids[ax];
      const P = this.P, a1 = (ax + 1) % 3, a2 = (ax + 2) % 3;
      let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (let k = 0; k < P.length; k += 3) {
        u0 = Math.min(u0, P[k + a1]);
        u1 = Math.max(u1, P[k + a1]);
        v0 = Math.min(v0, P[k + a2]);
        v1 = Math.max(v1, P[k + a2]);
      }
      const cs = Math.max(0.04, Math.max(u1 - u0, v1 - v0) / 64);
      const nu = Math.max(1, Math.ceil((u1 - u0) / cs) + 1), nv = Math.max(1, Math.ceil((v1 - v0) / cs) + 1);
      const cells = new Array(nu * nv);
      for (let t = 0; t < this.n; t++) {
        const o = t * 9;
        const ta = Math.min(P[o + a1], P[o + 3 + a1], P[o + 6 + a1]), tb = Math.max(P[o + a1], P[o + 3 + a1], P[o + 6 + a1]);
        const tc = Math.min(P[o + a2], P[o + 3 + a2], P[o + 6 + a2]), td = Math.max(P[o + a2], P[o + 3 + a2], P[o + 6 + a2]);
        const i0 = Math.floor((ta - u0) / cs), i1 = Math.floor((tb - u0) / cs), j0 = Math.floor((tc - v0) / cs), j1 = Math.floor((td - v0) / cs);
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) (cells[j * nu + i] = cells[j * nu + i] || []).push(t);
      }
      return (this.grids[ax] = { a1, a2, u0, v0, cs, nu, nv, cells });
    }
    /** The triangles whose bounds overlap the box [x0, y0, z0, x1, y1, z1] (a list for cast()), of `from` if given. */
    near(b, from) {
      let B = this.bb;
      if (!B) {
        const P = this.P;
        B = this.bb = new Float32Array(this.n * 6);
        for (let t = 0, o = 0; t < this.n; t++, o += 9) {
          for (let j = 0; j < 3; j++) {
            B[t * 6 + j] = Math.min(P[o + j], P[o + 3 + j], P[o + 6 + j]);
            B[t * 6 + 3 + j] = Math.max(P[o + j], P[o + 3 + j], P[o + 6 + j]);
          }
        }
      }
      const out = [], count = from ? from.length : this.n;
      for (let q = 0; q < count; q++) {
        const t = from ? from[q] : q, o = t * 6;
        if (B[o + 3] < b[0] || B[o] > b[3] || B[o + 4] < b[1] || B[o + 1] > b[4] || B[o + 5] < b[2] || B[o + 2] > b[5]) continue;
        out.push(t);
      }
      return out;
    }
    /**
     * The nearest hit along the ray: { p, n, t }, or null. `only`: test just these triangles (near()); `tOnly`:
     * return just the distance (-1 for a miss).
     */
    cast(ox, oy, oz, dx, dy, dz, only, tOnly) {
      const l = Math.hypot(dx, dy, dz) || 1;
      dx /= l;
      dy /= l;
      dz /= l;
      const ad = [Math.abs(dx), Math.abs(dy), Math.abs(dz)];
      const ax = only ? -1 : ad[0] > 0.9999999 ? 0 : ad[1] > 0.9999999 ? 1 : ad[2] > 0.9999999 ? 2 : -1;
      let list = only || null;
      if (ax >= 0) {
        const g = this.grid(ax), o = [ox, oy, oz];
        const i = Math.floor((o[g.a1] - g.u0) / g.cs), j = Math.floor((o[g.a2] - g.v0) / g.cs);
        if (i < 0 || j < 0 || i >= g.nu || j >= g.nv) return null;
        list = g.cells[j * g.nu + i];
        if (!list) return null;
      }
      const P = this.P;
      let best = Infinity, bt = -1, bu = 0, bv = 0;
      const count = list ? list.length : this.n;
      for (let q = 0; q < count; q++) {
        const t = list ? list[q] : q, o = t * 9;
        const ax0 = P[o], ay0 = P[o + 1], az0 = P[o + 2];
        const e1x = P[o + 3] - ax0, e1y = P[o + 4] - ay0, e1z = P[o + 5] - az0;
        const e2x = P[o + 6] - ax0, e2y = P[o + 7] - ay0, e2z = P[o + 8] - az0;
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
        const det = e1x * px + e1y * py + e1z * pz;
        if (det > -1e-12 && det < 1e-12) continue;
        const inv = 1 / det;
        const sx = ox - ax0, sy = oy - ay0, sz = oz - az0;
        const u = (sx * px + sy * py + sz * pz) * inv;
        if (u < 0 || u > 1) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
        const v = (dx * qx + dy * qy + dz * qz) * inv;
        if (v < 0 || u + v > 1) continue;
        const tt = (e2x * qx + e2y * qy + e2z * qz) * inv;
        if (tt > 1e-9 && tt < best) {
          best = tt;
          bt = t;
          bu = u;
          bv = v;
        }
      }
      if (tOnly) return bt < 0 ? -1 : best;
      if (bt < 0) return null;
      const N = this.N, o = bt * 9, w = 1 - bu - bv;
      const n = new THREE.Vector3(w * N[o] + bu * N[o + 3] + bv * N[o + 6], w * N[o + 1] + bu * N[o + 4] + bv * N[o + 7], w * N[o + 2] + bu * N[o + 5] + bv * N[o + 8]).normalize();
      if (n.x * dx + n.y * dy + n.z * dz > 0) n.negate();
      return { p: new THREE.Vector3(ox + dx * best, oy + dy * best, oz + dz * best), n, t: best };
    }
    face(face, a, b) {
      switch (face) {
        case 'front': return this.cast(a, b, 30, 0, 0, -1);
        case 'rear': return this.cast(a, b, -30, 0, 0, 1);
        case 'left': return this.cast(30, b, a, -1, 0, 0);
        case 'right': return this.cast(-30, b, a, 1, 0, 0);
        case 'top': return this.cast(a, 30, b, 0, -1, 0);
        default: {
          // { o(a, b) → [x, y, z], d: [dx, dy, dz] }
          const o = face.o(a, b);
          return this.cast(o[0], o[1], o[2], face.d[0], face.d[1], face.d[2]);
        }
      }
    }
    dispose() {
      this.P = this.N = null;
      this.grids = null;
    }
  }

  /** (u, v) in [0, 1]² → a rounded / skewed / tapered rectangle in plane coords. */
  function rectMap(cx, cy, w, h, round, skew, taper) {
    return (u, v) => {
      let x = u * 2 - 1, y = v * 2 - 1;
      if (round) {
        const dx = x * Math.sqrt(1 - (y * y) / 2), dy = y * Math.sqrt(1 - (x * x) / 2);
        x = lerp(x, dx, round);
        y = lerp(y, dy, round);
      }
      const sx = 1 + (taper || 0) * y;
      return [cx + x * w * 0.5 * sx + (skew || 0) * y * h * 0.5, cy + y * h * 0.5];
    };
  }
  /** A frame round a rectMap: u runs round it, v from the outer (w0 x h0) to the inner edge (w1 x h1). */
  function ringMap(cx, cy, w0, h0, w1, h1, round, taper) {
    const outer = rectMap(cx, cy, w0, h0, round, 0, taper), inner = rectMap(cx, cy, w1, h1, round, 0, taper);
    return (u, v) => {
      const t = (((u % 1) + 1) % 1) * 4, k = Math.floor(t), f = t - k;
      const su = k === 0 ? f : k === 1 ? 1 : k === 2 ? 1 - f : 0, sv = k === 0 ? 0 : k === 1 ? f : k === 2 ? 1 : 1 - f;
      const a = outer(su, sv), b = inner(su, sv);
      return [lerp(a[0], b[0], v), lerp(a[1], b[1], v)];
    };
  }
  /** Bilinear quad: c0 (u0 v0), c1 (u1 v0), c2 (u1 v1), c3 (u0 v1). */
  function quadMap(c0, c1, c2, c3) {
    return (u, v) => [
      lerp(lerp(c0[0], c1[0], u), lerp(c3[0], c2[0], u), v),
      lerp(lerp(c0[1], c1[1], u), lerp(c3[1], c2[1], u), v),
    ];
  }

  /**
   * A grid laid onto the surface: each grid point is ray-cast and lifted `off`
   * along the surface normal. With `thick`, the panel stands proud of the body
   * on little walls. A grid point is no good where its ray misses, where the hit
   * turns more than `wrap` (a cosine) away from most of the others (round a corner onto
   * the next face) or lies far deeper than the rest (through a wheel arch onto
   * the far side): an edge point is pulled in toward the middle until it lands
   * well, and any cell still touching a bad point is left out. Returns null only
   * when nothing is left.
   */
  const PATCH_CELL = [0.15, 0.32]; // the largest patch cell, per lod (metres)
  const WRAP_COS = [Math.cos(50 * Math.PI / 180), Math.cos(72 * Math.PI / 180)]; // per lod (lod 1's bevels are 45° chamfers)
  const patchStats = { dropped: 0, trimmed: 0 };
  /**
   * How far each vertex of a patch must rise to clear the surface it was laid on: 10 points over every triangle
   * (4 on small ones) are cast back onto the surface along their normals, and a triangle's worst depth goes to
   * its three corners (so lifting them lifts the whole triangle clear). Returns the per-vertex depths and the
   * worst. Only the patch's face is tested (md.top), not its walls.
   */
  const CLEAR_AT = [];
  for (let i = 0; i <= 3; i++) for (let j = 0; i + j <= 3; j++) CLEAR_AT.push([i / 3, j / 3, 1 - (i + j) / 3]);
  const CLEAR_FEW = [[1 / 3, 1 / 3, 1 / 3], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5]]; // (small triangles)
  function clearance(surf, md) {
    const P = md.p, N = md.n, I = md.i, R = 0.08, nI = md.top || I.length;
    const need = new Float32Array(P.length / 3);
    let worst = 0;
    const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let k = 0; k < P.length; k++) {
      box[k % 3] = Math.min(box[k % 3], P[k] - R);
      box[3 + (k % 3)] = Math.max(box[3 + (k % 3)], P[k] + R);
    }
    const only = surf.near(box);
    const tb = [0, 0, 0, 0, 0, 0];
    for (let k = 0; k < nI; k += 3) {
      const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3;
      for (let j = 0; j < 3; j++) {
        tb[j] = Math.min(P[a + j], P[b + j], P[c + j]) - R;
        tb[3 + j] = Math.max(P[a + j], P[b + j], P[c + j]) + R;
      }
      const sub = surf.near(tb, only);
      if (!sub.length) continue;
      const e = Math.max(Math.abs(P[a] - P[b]) + Math.abs(P[a + 1] - P[b + 1]) + Math.abs(P[a + 2] - P[b + 2]), Math.abs(P[a] - P[c]) + Math.abs(P[a + 1] - P[c + 1]) + Math.abs(P[a + 2] - P[c + 2]));
      let tri = 0;
      for (const w of e > 0.1 ? CLEAR_AT : CLEAR_FEW) {
        let nx = w[0] * N[a] + w[1] * N[b] + w[2] * N[c], ny = w[0] * N[a + 1] + w[1] * N[b + 1] + w[2] * N[c + 1], nz = w[0] * N[a + 2] + w[1] * N[b + 2] + w[2] * N[c + 2];
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l;
        ny /= l;
        nz /= l;
        const x = w[0] * P[a] + w[1] * P[b] + w[2] * P[c], y = w[0] * P[a + 1] + w[1] * P[b + 1] + w[2] * P[c + 1], z = w[0] * P[a + 2] + w[1] * P[b + 2] + w[2] * P[c + 2];
        const t = surf.cast(x + nx * R, y + ny * R, z + nz * R, -nx, -ny, -nz, sub, true);
        if (t >= 0 && t < R) tri = Math.max(tri, R - t);
      }
      if (!tri) continue;
      for (let j = 0; j < 3; j++) need[I[k + j]] = Math.max(need[I[k + j]], tri);
      worst = Math.max(worst, tri);
    }
    return { need, worst };
  }
  /** Every vertex of a patch takes the patch's mean normal. */
  function flatNormals(md) {
    const N = md.n;
    let x = 0, y = 0, z = 0;
    for (let k = 0; k < N.length; k += 3) {
      x += N[k];
      y += N[k + 1];
      z += N[k + 2];
    }
    const l = Math.hypot(x, y, z) || 1;
    for (let k = 0; k < N.length; k += 3) {
      N[k] = x / l;
      N[k + 1] = y / l;
      N[k + 2] = z / l;
    }
  }
  function projectPatch(surf, face, map, nu, nv, off, thick, wrap) {
    const wc = wrap === undefined ? WRAP_COS[0] : wrap;
    const W = nu + 1, grid = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const ab = map(i / nu, j / nv);
      grid.push(surf.face(face, ab[0], ab[1]));
    }
    // The reference: the hit whose normal most of the others agree with, and the median depth along the ray.
    const hits = grid.filter(Boolean);
    if (!hits.length) {
      patchStats.dropped++;
      return null;
    }
    let ref = hits[0], most = -1;
    for (const h of hits) {
      let agree = 0;
      for (const h2 of hits) if (h.n.dot(h2.n) >= wc) agree++;
      if (agree > most) {
        most = agree;
        ref = h;
      }
    }
    const ts = hits.map((h) => h.t).sort((x, y) => x - y);
    const med = ts[ts.length >> 1];
    const mad = ts.map((t) => Math.abs(t - med)).sort((x, y) => x - y)[ts.length >> 1];
    const deep = med + Math.max(0.3, mad * 4);
    const good = (h) => !!h && h.n.dot(ref.n) >= wc && h.t <= deep;
    let ok = grid.map(good);
    let trimmed = false;
    // First trim whole sides (a lamp too wide for its face comes out a little shorter, with straight
    // edges): each bad point near an edge moves that edge in, up to 40%.
    let mp = map;
    const box = [0, 1, 0, 1];
    for (let pass = 0; pass < 5 && ok.includes(false); pass++) {
      const cut = [false, false, false, false];
      ok.forEach((g, k) => {
        if (g) return;
        const i = k % W, u = i / nu, v = (k - i) / W / nv;
        const dd = [u, 1 - u, v, 1 - v], m = Math.min(...dd);
        if (m < 0.3) cut[dd.indexOf(m)] = true;
      });
      if (!cut.includes(true)) break;
      for (let e = 0; e < 4; e++) if (cut[e]) box[e] += e % 2 ? -0.08 : 0.08;
      mp = (u, v) => map(lerp(box[0], box[1], u), lerp(box[2], box[3], v));
      for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) grid[k] = surf.face(face, ...mp(i / nu, j / nv));
      ok = grid.map(good);
      trimmed = true;
    }
    // Then pull any edge point still bad toward the middle.
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const k = j * W + i;
      if (ok[k] || (i > 0 && i < nu && j > 0 && j < nv)) continue;
      for (const f of [0.12, 0.25, 0.4]) {
        const h = surf.face(face, ...mp(lerp(i / nu, 0.5, f), lerp(j / nv, 0.5, f)));
        if (good(h)) {
          grid[k] = h;
          ok[k] = true;
          trimmed = true;
          break;
        }
      }
    }
    const cells = [];
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const k = j * W + i;
      if (ok[k] && ok[k + 1] && ok[k + W + 1] && ok[k + W]) cells.push([k, k + 1, k + W + 1, k + W]);
    }
    if (!cells.length) {
      patchStats.dropped++;
      return null;
    }
    if (trimmed || cells.length < nu * nv) patchStats.trimmed++;
    const md = new MeshData();
    md.uv = [];
    const o = off + (thick || 0);
    const top = grid.map((h, k) => {
      if (!ok[k]) return -1;
      md.uv.push((k % W) / nu, Math.floor(k / W) / nv);
      return md.v(h.p.x + h.n.x * o, h.p.y + h.n.y * o, h.p.z + h.n.z * o, h.n.x, h.n.y, h.n.z);
    });
    for (const c of cells) md.quad(top[c[0]], top[c[1]], top[c[2]], top[c[3]]);
    md.top = md.i.length; // (the face; walls follow, md.ln: the panel's normal at every vertex, for clear())
    if (thick > 0) {
      // Walls down to the panel along the outline of the cells that are left (by position, so a
      // closed ring's seam is not an edge).
      const pk = grid.map((h) => (h ? Math.round(h.p.x * 1e4) + ',' + Math.round(h.p.y * 1e4) + ',' + Math.round(h.p.z * 1e4) : ''));
      md.ln = md.n.slice();
      const edges = new Map();
      for (const c of cells) {
        for (let e = 0; e < 4; e++) {
          const a = c[e], b = c[(e + 1) % 4], key = pk[a] < pk[b] ? pk[a] + '_' + pk[b] : pk[b] + '_' + pk[a];
          const prev = edges.get(key);
          edges.set(key, prev ? null : [a, b, c]);
        }
      }
      for (const v of edges.values()) {
        if (!v) continue;
        const [a, b, c] = v, g1 = grid[a], g2 = grid[b];
        let cx = 0, cy = 0, cz = 0;
        for (const k of c) {
          cx += grid[k].p.x / 4;
          cy += grid[k].p.y / 4;
          cz += grid[k].p.z / 4;
        }
        const A = [g1.p.x + g1.n.x * o, g1.p.y + g1.n.y * o, g1.p.z + g1.n.z * o];
        const B = [g2.p.x + g2.n.x * o, g2.p.y + g2.n.y * o, g2.p.z + g2.n.z * o];
        const C = [g2.p.x - g2.n.x * 0.01, g2.p.y - g2.n.y * 0.01, g2.p.z - g2.n.z * 0.01];
        const D = [g1.p.x - g1.n.x * 0.01, g1.p.y - g1.n.y * 0.01, g1.p.z - g1.n.z * 0.01];
        md.flat(A, B, C, D, [(g1.p.x + g2.p.x) / 2 - cx, (g1.p.y + g2.p.y) / 2 - cy, (g1.p.z + g2.p.z) / 2 - cz]);
        for (const g of [g1, g2, g2, g1]) md.ln.push(g.n.x, g.n.y, g.n.z);
        for (let q = 0; q < 4; q++) md.uv.push(md.uv[top[a] * 2], md.uv[top[a] * 2 + 1]);
      }
    }
    return md;
  }

  // ---------------------------------------------------------- primitives
  /** Rounded box centred at the origin (sx, sy, sz full sizes, r edge radius). */
  function roundBox(sx, sy, sz, r, lod) {
    const md = new MeshData();
    const h = [sx / 2, sy / 2, sz / 2];
    r = Math.min(r, h[0] * 0.95, h[1] * 0.95, h[2] * 0.95);
    const vals = (k) => {
      if (lod || r < 0.012) return [-1, 1];
      const t = 1 - r / h[k];
      return [-1, -t, t, 1];
    };
    // Each face: axis `ax` fixed at ±1, the other two axes sampled.
    for (let ax = 0; ax < 3; ax++) {
      const a1 = (ax + 1) % 3, a2 = (ax + 2) % 3;
      const s1 = vals(a1), s2 = vals(a2);
      for (const sg of [-1, 1]) {
        const ids = [];
        for (let j = 0; j < s2.length; j++) {
          for (let i = 0; i < s1.length; i++) {
            const q = [0, 0, 0];
            q[ax] = sg * h[ax];
            q[a1] = s1[i] * h[a1];
            q[a2] = s2[j] * h[a2];
            const inner = [0, 1, 2].map((k) => clamp(q[k], -(h[k] - r), h[k] - r));
            let dx = q[0] - inner[0], dy = q[1] - inner[1], dz = q[2] - inner[2];
            const l = Math.hypot(dx, dy, dz);
            if (l < 1e-6 || lod || r < 0.012) {
              const nn = [0, 0, 0];
              nn[ax] = sg;
              ids.push(md.v(q[0], q[1], q[2], nn[0], nn[1], nn[2]));
            } else {
              dx /= l;
              dy /= l;
              dz /= l;
              ids.push(md.v(inner[0] + dx * r, inner[1] + dy * r, inner[2] + dz * r, dx, dy, dz));
            }
          }
        }
        const w = s1.length;
        for (let j = 0; j < s2.length - 1; j++) {
          for (let i = 0; i < w - 1; i++) md.quad(ids[j * w + i], ids[j * w + i + 1], ids[(j + 1) * w + i + 1], ids[(j + 1) * w + i]);
        }
      }
    }
    return md;
  }

  /** Cylinder along X (axle direction), radius r, length len, centred. */
  function cylX(r, len, segs, capOut) {
    const md = new MeshData();
    const ring = [];
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
      ring.push([md.v(-len / 2, c * r, sn * r, 0, c, sn), md.v(len / 2, c * r, sn * r, 0, c, sn)]);
    }
    for (let s = 0; s < segs; s++) md.quad(ring[s][0], ring[s + 1][0], ring[s + 1][1], ring[s][1]);
    if (capOut) {
      for (const sg of capOut === 2 ? [-1, 1] : [1]) {
        const c0 = md.v((sg * len) / 2, 0, 0, sg, 0, 0);
        const rim = [];
        for (let s = 0; s <= segs; s++) {
          const a = (s / segs) * Math.PI * 2;
          rim.push(md.v((sg * len) / 2, Math.cos(a) * r, Math.sin(a) * r, sg, 0, 0));
        }
        for (let s = 0; s < segs; s++) md.tri(c0, rim[s], rim[s + 1]);
      }
    }
    return md;
  }

  /** Surface of revolution about the X axis. prof: [[radius, axial, sharp?], ...]. */
  function revolve(prof, segs) {
    const recs = [];
    const n = prof.length;
    for (let k = 0; k < n; k++) {
      const p = prof[k], a = prof[Math.max(0, k - 1)], b = prof[Math.min(n - 1, k + 1)];
      const t1 = [p[0] - a[0], p[1] - a[1]], t2 = [b[0] - p[0], b[1] - p[1]];
      const nrm = (t) => {
        const l = Math.hypot(t[0], t[1]) || 1;
        return [t[1] / l, -t[0] / l]; // (radial, axial)
      };
      if (p[2] && k > 0 && k < n - 1) {
        recs.push({ r: p[0], a: p[1], n: nrm(t1) });
        recs.push({ r: p[0], a: p[1], n: nrm(t2), dup: true });
      } else {
        const t = [t1[0] + t2[0], t1[1] + t2[1]];
        recs.push({ r: p[0], a: p[1], n: nrm(k === 0 ? t2 : k === n - 1 ? t1 : t) });
      }
    }
    const md = new MeshData();
    const rows = [];
    for (let s = 0; s <= segs; s++) {
      const ang = (s / segs) * Math.PI * 2, c = Math.cos(ang), sn = Math.sin(ang);
      rows.push(recs.map((q) => md.v(q.a, q.r * c, q.r * sn, q.n[1], q.n[0] * c, q.n[0] * sn)));
    }
    for (let s = 0; s < segs; s++) {
      for (let k = 0; k < recs.length - 1; k++) {
        if (recs[k + 1].dup) continue;
        md.quad(rows[s][k], rows[s][k + 1], rows[s + 1][k + 1], rows[s + 1][k]);
      }
    }
    return md;
  }

  // -------------------------------------------------------- part builder
  const WHITE_UV = [0.5, 0.2];

  /** Wraps VH.GeometryBuilder and carries the extra per-vertex channels. */
  class PartBuilder {
    constructor(kind) {
      this.kind = kind; // 'paint' | 'trim' | 'lights'
      this.gb = new VH.GeometryBuilder();
      this.rm = [];
      this.lt = kind === 'lights' ? [] : null;
      this.uv = kind === 'lights' ? [] : null;
    }
    /**
     * Add a MeshData. color: sRGB hex or linear [r, g, b]; rm: [roughness, metalness];
     * light: emissive group; uvRect: atlas rect [u0, v0, u1, v1] (with flipU);
     * shade(x, y, z, nx, ny, nz) → brightness multiplier (optional).
     */
    add(md, color, rm, light, uvRect, flipU, shade) {
      if (!md) return;
      const gb = this.gb, base = gb.count, P = md.p, N = md.n;
      const c = Array.isArray(color) ? color : VH.col(color);
      rm = rm || RM.plastic;
      for (let k = 0, v = 0; k < P.length; k += 3, v++) {
        let cc = c;
        if (shade) {
          const m = shade(P[k], P[k + 1], P[k + 2], N[k], N[k + 1], N[k + 2]);
          if (m !== 1) cc = [c[0] * m, c[1] * m, c[2] * m];
        }
        gb.vertex(P[k], P[k + 1], P[k + 2], N[k], N[k + 1], N[k + 2], cc);
        this.rm.push(rm[0], rm[1]);
        if (this.lt) {
          this.lt.push(light || 0);
          if (uvRect && md.uv) {
            const u = flipU ? 1 - md.uv[v * 2] : md.uv[v * 2];
            this.uv.push(lerp(uvRect[0], uvRect[2], u), lerp(uvRect[1], uvRect[3], md.uv[v * 2 + 1]));
          } else this.uv.push(WHITE_UV[0], WHITE_UV[1]);
        }
      }
      for (let k = 0; k < md.i.length; k++) gb.idx.push(base + md.i[k]);
    }
    get tris() {
      return this.gb.idx.length / 3;
    }
    get isEmpty() {
      return this.gb.isEmpty;
    }
    build() {
      if (this.gb.isEmpty) {
        // Keep the mesh valid: a single degenerate triangle.
        const md = new MeshData();
        md.v(0, 0, 0, 0, 1, 0);
        md.i.push(0, 0, 0);
        this.add(md, COL.black, RM.plastic);
      }
      const g = this.gb.build();
      if (this.kind !== 'paint') g.setAttribute('aRM', new THREE.Float32BufferAttribute(this.rm, 2));
      if (this.lt) {
        g.setAttribute('aLight', new THREE.Float32BufferAttribute(this.lt, 1));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
      }
      return g;
    }
  }

  // ----------------------------------------------------------- materials
  const cache = { paint: new Map(), bodies: new Map(), wheels: new Map(), wheelSets: new Map(), trim: null, glass: null, atlas: null, programs: 0 };

  /** Canvas atlas: police and ambulance door panels, CAB sign, plates, checker. */
  const ATLAS = { W: 1024, H: 1024 };
  function reg(x0, y0, x1, y1) {
    // Canvas pixels (y down) → uv rect with v up (CanvasTexture flips Y).
    return [x0 / ATLAS.W, 1 - y1 / ATLAS.H, x1 / ATLAS.W, 1 - y0 / ATLAS.H];
  }
  const UVR = {
    police: reg(0, 0, 1024, 300),
    cab: reg(0, 300, 512, 428),
    plate: reg(512, 300, 1024, 428), // (the first of PLATES; kept for anything that asks for 'plate')
    checker: reg(0, 428, 1024, 460),
    medic: reg(0, 460, 1024, 700),
    cross: reg(0, 700, 240, 940),
    cash: reg(240, 700, 1024, 900),
  };
  // Number plates: eight different registrations, 256 x 64 each (two rows in the old plate's place,
  // one row along the bottom). Each model wears its own (plateFor), so a street of cars shows several.
  const PLATE_AT = [[512, 300], [768, 300], [512, 364], [768, 364], [0, 948], [256, 948], [512, 948], [768, 948]];
  const PLATE_TEXT = ['VH 4821', 'KTR 207', 'SUN 58C', 'PB 1193', 'BAY 7Q2', 'MX 3304', 'GLW 816', 'VH 92 LA'];
  const PLATES = PLATE_AT.map(([x, y]) => reg(x, y, x + 256, y + 64));
  const plateNow = { i: 0 };
  function plateFor(id) {
    let h = 7;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    return h % PLATES.length;
  }

  function atlasTexture() {
    if (cache.atlas) return cache.atlas;
    // The texture tier's share of it (VH.Signs.fit: 1024 px on Ultra, 683 on Medium), following the menu.
    cache.atlas = VH.Signs && VH.Signs.tierTexture ? VH.Signs.tierTexture(paintAtlas) : new THREE.CanvasTexture(paintAtlas());
    cache.atlas.colorSpace = THREE.SRGBColorSpace;
    return cache.atlas;
  }

  function paintAtlas() {
    const cv = document.createElement('canvas');
    cv.width = ATLAS.W;
    cv.height = ATLAS.H;
    const g = cv.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, ATLAS.W, ATLAS.H);
    const font = (w, px, fam) => (g.font = w + ' ' + px + 'px ' + (fam || '"Arial Black", "Segoe UI", Arial, sans-serif'));
    g.textAlign = 'center';
    g.textBaseline = 'middle';

    // Police door panel (white doors): star badge, VICEHAVEN over POLICE, a pin stripe.
    g.fillStyle = '#0b1c3d';
    g.fillRect(0, 262, 1024, 10);
    font('bold', 50);
    g.fillStyle = '#0b1c3d';
    g.fillText('V I C E H A V E N', 560, 80);
    font('900', 140);
    g.fillText('POLICE', 560, 180);
    const star = (cx, cy, R, r, col) => {
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r : R;
        g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      g.closePath();
      g.fillStyle = col;
      g.fill();
    };
    g.beginPath();
    g.arc(120, 140, 86, 0, Math.PI * 2);
    g.fillStyle = '#0b1c3d';
    g.fill();
    g.beginPath();
    g.arc(120, 140, 74, 0, Math.PI * 2);
    g.fillStyle = '#d7b04a';
    g.fill();
    star(120, 140, 62, 26, '#0b1c3d');

    // CAB roof sign: glowing letters on a dark panel.
    g.fillStyle = '#0d0b08';
    g.fillRect(0, 300, 512, 128);
    font('900', 104);
    g.fillStyle = '#ffe7a8';
    g.fillText('CAB', 256, 368);

    // Number plates: a cream plate, navy border and letters, the city's name in red over a little sunset.
    PLATE_AT.forEach(([x, y], i) => {
      g.fillStyle = '#eceae2';
      g.fillRect(x, y, 256, 64);
      const sun = g.createLinearGradient(0, y + 4, 0, y + 20);
      sun.addColorStop(0, '#ffcf6a');
      sun.addColorStop(1, '#ff8a5c');
      g.fillStyle = sun;
      g.beginPath();
      g.arc(x + 128, y + 21, 15, Math.PI, 0);
      g.fill();
      g.strokeStyle = '#1b2a52';
      g.lineWidth = 4;
      g.strokeRect(x + 4, y + 4, 248, 56);
      font('bold', 11, 'Arial, sans-serif');
      g.fillStyle = '#b3202a';
      g.fillText('V I C E H A V E N', x + 128, y + 13);
      font('bold', 38, '"Arial Narrow", Arial, sans-serif');
      g.fillStyle = '#1b2a52';
      g.fillText(PLATE_TEXT[i], x + 128, y + 39, 232);
    });

    // Taxi checker strip: 2 rows of 16 px squares.
    for (let x = 0; x < 64; x++) {
      for (let y = 0; y < 2; y++) {
        g.fillStyle = (x + y) % 2 ? '#101010' : '#f4f4f0';
        g.fillRect(x * 16, 428 + y * 16, 16, 16);
      }
    }

    // Ambulance side panel: red stripe band and lettering on white.
    g.fillStyle = '#c3121b';
    g.fillRect(0, 560, 1024, 70);
    g.fillStyle = '#f2c21b';
    g.fillRect(0, 630, 1024, 14);
    font('900', 96);
    g.fillStyle = '#c3121b';
    g.fillText('AMBULANCE', 512, 505);
    font('bold', 40);
    g.fillStyle = '#ffffff';
    g.fillText('VICEHAVEN MEDICAL', 512, 596);

    // Medical cross (for rear doors and roof).
    g.fillStyle = '#ffffff';
    g.fillRect(0, 700, 240, 240);
    g.fillStyle = '#c3121b';
    g.fillRect(90, 720, 60, 200);
    g.fillRect(20, 790, 200, 60);

    // Cash-in-transit side: a green band with a shield.
    g.fillStyle = '#1d3b2a';
    g.fillRect(240, 700, 784, 200);
    g.fillStyle = '#d7b04a';
    g.fillRect(240, 700, 784, 10);
    g.fillRect(240, 890, 784, 10);
    font('900', 80);
    g.fillStyle = '#e9e4d0';
    g.fillText('BULWARK SECURE', 660, 800);

    return cv;
  }

  const RM_VERTEX = /* glsl */ `
    attribute vec2 aRM;
    varying vec2 vRM;
  `;
  const LIGHT_VERTEX = /* glsl */ `
    attribute float aLight;
    flat varying float vLight;
  `;

  // Tyres (texture tier Medium and up): grooves and sipes in the tread, fine rings and a dusty
  // grey on the sidewalls, in the wheel's own space (x is the axle), faded out where a pixel is
  // wider than a groove. Only pixels with the tyre's roughness (RM.tyre) take it.
  const TYRE_FRAGMENT = /* glsl */ `
    if (abs(vRM.x - 0.91) < 0.004) {
      float tR = length(vObj.yz);
      float tFw = fwidth(vObj.x) + fwidth(tR);
      float tDet = 1.0 - smoothstep(0.004, 0.014, tFw);
      if (abs(vObjN.x) < 0.55) {
        float groove = smoothstep(0.4, 0.46, abs(fract(vObj.x / 0.055) - 0.5));
        float sipe = step(0.82, fract(atan(vObj.z, vObj.y) * 9.549 + step(0.5, fract(vObj.x / 0.11)) * 0.5)) * (1.0 - groove);
        diffuseColor.rgb *= 1.0 - max(groove * 0.75, sipe * 0.45) * tDet;
      } else {
        diffuseColor.rgb = diffuseColor.rgb * (0.85 + 0.3 * step(0.5, fract(tR * 75.0)) * tDet) + vec3(0.006, 0.0055, 0.005);
      }
    }
  `;

  function injectCarShader(shader, lights, tyres) {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n' + RM_VERTEX + (lights ? LIGHT_VERTEX : '') + (tyres ? 'varying vec3 vObj;\nvarying vec3 vObjN;\n' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRM = aRM;' + (lights ? '\nvLight = aLight;' : '') + (tyres ? '\nvObj = position;\nvObjN = normal;' : ''));
    let fs = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vRM;\n' + (lights ? 'flat varying float vLight;\nuniform vec3 uLE[' + GROUPS + '];\n' : '') + (tyres ? 'varying vec3 vObj;\nvarying vec3 vObjN;\n' : ''))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRM.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRM.y;');
    if (tyres) fs = fs.replace('#include <color_fragment>', '#include <color_fragment>\n' + TYRE_FRAGMENT);
    if (lights) {
      fs = fs.replace(
        '#include <emissivemap_fragment>',
        `{
          int vhG = int(vLight + 0.5);
          vec3 vhE = uLE[vhG];
          // Signs and plates glow through their printed texture.
          if (vhG == 7 || vhG == 8) vhE *= diffuseColor.rgb;
          totalEmissiveRadiance = vhE;
        }`
      );
    }
    shader.fragmentShader = fs;
  }

  /**
   * Car glass over a cabin with its windows cut: tinted, see-through and glossy (the sky and the street in it),
   * turning to a mirror at grazing angles. One material for every car.
   */
  function glassMaterial() {
    if (cache.glass) return cache.glass;
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    m.onBeforeCompile = (shader) => {
      injectCarShader(shader, false, false);
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'diffuseColor.a = mix(diffuseColor.a, 1.0, 0.85 * pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0));\n#include <opaque_fragment>'
      );
    };
    m.customProgramCacheKey = () => 'vh-car-glass-v1';
    m.name = 'car-glass';
    cache.glass = m;
    return m;
  }

  /** Tinted windows (the tuning shop): the car's glass, darker and less see-through, shared per level. */
  function tintMaterial(see, level) {
    if (!level) return see ? glassMaterial() : trimMaterial();
    const key = (see ? 'g' : 't') + level;
    const tints = cache.tints || (cache.tints = new Map());
    let m = tints.get(key);
    if (m) return m;
    const k = [1, 0.62, 0.38, 0.16][level];
    const src = see ? glassMaterial() : trimMaterial();
    m = src.clone();
    m.onBeforeCompile = src.onBeforeCompile; // (the same program: clone() leaves these behind)
    m.customProgramCacheKey = src.customProgramCacheKey;
    m.color.setScalar(k);
    if (see) m.opacity = [0.5, 0.68, 0.82, 0.93][level];
    m.name = 'car-tint-' + level;
    tints.set(key, m);
    return m;
  }

  /** The one trim material shared by every car and wheel. */
  function trimMaterial() {
    if (cache.trim) return cache.trim;
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
    const tyres = VH.Signs && VH.Signs.tier ? VH.Signs.tier() >= 1 : false; // texture tier Medium and up
    m.onBeforeCompile = (shader) => injectCarShader(shader, false, tyres);
    m.customProgramCacheKey = () => 'vh-car-trim-v2' + (tyres ? 't' : '');
    m.name = 'car-trim';
    cache.trim = m;
    return m;
  }

  /** Clearcoated metallic paint, shared per colour. `finish` tweaks matte / solid colours. */
  function paintParams(hex, finish) {
    const c = new THREE.Color(hex);
    const sum = c.r + c.g + c.b, sat = Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b);
    const light = sum > 1.9; // very pale colours read grey when too metallic
    // (The paint gives way by a depth step or two to whatever lies on it: lamps, glass and liveries a few mm proud
    // z-fought with it far off, where a depth step is a centimetre or more.)
    const p = { color: hex, vertexColors: true, metalness: light ? 0.22 : 0.5, roughness: light ? 0.3 : 0.35, clearcoat: 1, clearcoatRoughness: 0.08, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 };
    // Whites: a solid colour a shade under paper white (it shapes in the sun instead of burning out flat),
    // the clearcoat giving the gloss. Silvers and greys: metal flake.
    if (light) Object.assign(p, { color: c.clone().multiplyScalar(0.84), metalness: 0.04, roughness: 0.42, clearcoatRoughness: 0.05 });
    else if (sat < 0.06 && sum > 0.45) Object.assign(p, { metalness: 0.82, roughness: 0.34 });
    if (finish === 'matte') Object.assign(p, { metalness: 0.05, roughness: 0.78, clearcoat: 0.08, clearcoatRoughness: 0.6 });
    if (finish === 'candy') Object.assign(p, { metalness: 0.7, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03 });
    if (finish === 'pearl') Object.assign(p, { metalness: 0.35, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.04, sheen: 0.4, sheenColor: 0xfff2e0 });
    // The tuning shop's finishes (tuning.js): solid gloss, heavy metal flake, and chrome.
    if (finish === 'gloss') Object.assign(p, { color: hex, metalness: 0.04, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03 });
    if (finish === 'metallic') Object.assign(p, { color: hex, metalness: 0.78, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 });
    if (finish === 'chrome') Object.assign(p, { color: c.clone().lerp(new THREE.Color(0xffffff), 0.35), metalness: 1, roughness: 0.07, clearcoat: 0.5, clearcoatRoughness: 0.02 });
    return p;
  }
  function paintMaterial(hex, finish, liv) {
    const key = hex + '|' + (finish || '') + (liv ? '|' + liveryKey(liv) : '');
    let m = cache.paint.get(key);
    if (!m) {
      m = new THREE.MeshPhysicalMaterial(paintParams(hex, finish));
      m.name = 'car-paint-' + hex.toString(16);
      if (liv) {
        const u = liveryUniforms(liv);
        m.userData.liv = u;
        m.onBeforeCompile = (shader) => liveryInject(shader, u);
        m.customProgramCacheKey = () => 'vh-car-livery-v1';
      }
      cache.paint.set(key, m);
    }
    return m;
  }

  // Liveries (the tuning shop, tuning.js): a pattern in the second colour, worked out in the paint's own
  // fragment shader from the body's car-space position and normal. No geometry, no extra draw call: one
  // shared program for every pattern (uLiv picks it). liv = { id: 1..5, c2: hex, dim: [half width, height, half length] }.
  //   1 twin stripes   2 two-tone   3 side bolt   4 flames   5 chequered bonnet
  const LIVERY_FRAGMENT = `
    {
      vec3 P = vLvP, N = normalize(vLvN);
      float hw = uLvDim.x, H = uLvDim.y, hl = uLvDim.z, m = 0.0, edge = 0.0;
      int id = int(uLv + 0.5);
      float aa = 0.012;
      if (id == 1) {
        float ax = abs(P.x);
        m = smoothstep(0.07, 0.07 + aa, ax) * (1.0 - smoothstep(0.235, 0.235 + aa, ax)) * smoothstep(-0.35, -0.2, N.y) * step(H * 0.28, P.y);
      } else if (id == 2) {
        float line = H * 0.43;
        m = 1.0 - smoothstep(line - aa * 0.5, line + aa * 0.5, P.y);
        float pin = abs(P.y - line - 0.035);
        edge = (1.0 - smoothstep(0.007, 0.007 + aa * 0.6, pin)) * smoothstep(0.3, 0.6, abs(N.x));
      } else if (id == 3) {
        float side = smoothstep(0.3, 0.6, abs(N.x));
        float yc = H * (0.4 + 0.17 * P.z / hl);
        float b = abs(P.y - yc);
        m = side * (1.0 - smoothstep(H * 0.05, H * 0.05 + aa, b));
        edge = side * (1.0 - smoothstep(H * 0.012, H * 0.012 + aa * 0.6, abs(b - H * 0.085)));
      } else if (id == 4) {
        float s = hl - P.z;
        float across = abs(N.x) > 0.45 ? P.y / H : abs(P.x) / hw * 0.7 + 0.3;
        float len = hl * (0.5 + 0.42 * (0.5 + 0.5 * sin(across * 23.0)) * (0.65 + 0.35 * sin(across * 9.0 + 1.3)));
        m = (1.0 - smoothstep(len - aa, len + aa, s)) * step(H * 0.14, P.y);
        edge = m * smoothstep(len - 0.14, len - 0.02, s);
      } else if (id == 5) {
        float c = mod(floor(P.x / 0.16) + floor(P.z / 0.16), 2.0);
        m = c * smoothstep(0.55, 0.7, N.y) * step(hl * 0.3, P.z) * step(abs(P.x), hw * 0.72);
      }
      vec3 shade = diffuseColor.rgb / max(diffuse, vec3(0.001));
      vec3 c2 = uLvC2 * clamp(shade, 0.0, 1.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, c2, clamp(m, 0.0, 1.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, id == 4 ? min(c2 * 1.6 + vec3(0.12, 0.08, 0.0), vec3(1.0)) : vec3(0.92) * clamp(shade, 0.0, 1.0), clamp(edge, 0.0, 1.0));
    }`;
  function liveryKey(liv) {
    return liv.id + ':' + liv.c2 + ':' + liv.dim.join(',');
  }
  function liveryUniforms(liv) {
    return { uLv: { value: liv.id }, uLvC2: { value: new THREE.Color(liv.c2) }, uLvDim: { value: new THREE.Vector3(liv.dim[0], liv.dim[1], liv.dim[2]) } };
  }
  function liveryInject(shader, u) {
    shader.uniforms.uLv = u.uLv;
    shader.uniforms.uLvC2 = u.uLvC2;
    shader.uniforms.uLvDim = u.uLvDim;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLvP;\nvarying vec3 vLvN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLvP = position;\nvLvN = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uLv;\nuniform vec3 uLvC2;\nuniform vec3 uLvDim;\nvarying vec3 vLvP;\nvarying vec3 vLvN;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + LIVERY_FRAGMENT);
  }

  // Damage: dents pushed in along the normal (strongest at the nose and tail),
  // darker, dirtier and rougher paint with a dulled clearcoat.
  function damagedPaintMaterial(hex, finish, halfLength, liv) {
    const m = new THREE.MeshPhysicalMaterial(paintParams(hex, finish));
    const u = { uDamage: { value: 0 }, uHalfLen: { value: halfLength } };
    m.userData.uniforms = u;
    const lu = liv ? liveryUniforms(liv) : null;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uDamage = u.uDamage;
      shader.uniforms.uHalfLen = u.uHalfLen;
      // Value noise (-1..1): irregular dents and grime, no repeating check.
      const noise = `
        float vhH(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float vhN(vec3 p) {
          vec3 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(vhH(i), vhH(i + vec3(1.0, 0.0, 0.0)), f.x), mix(vhH(i + vec3(0.0, 1.0, 0.0)), vhH(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
                     mix(mix(vhH(i + vec3(0.0, 0.0, 1.0)), vhH(i + vec3(1.0, 0.0, 1.0)), f.x), mix(vhH(i + vec3(0.0, 1.0, 1.0)), vhH(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z) * 2.0 - 1.0;
        }`;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uDamage;\nuniform float uHalfLen;\nvarying vec3 vDmgPos;\n' + noise)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vDmgPos = position;
          {
            float ends = smoothstep(uHalfLen * 0.4, uHalfLen, abs(position.z));
            float dent = max(0.0, vhN(position * 1.3 + 3.7) * 1.4 - 0.25) * (0.2 + ends * 1.6);
            transformed -= objectNormal * dent * uDamage * 0.055;
          }`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uDamage;\nvarying vec3 vDmgPos;\n' + noise)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float vhDirt = clamp(0.45 + 0.55 * vhN(vDmgPos * 2.3) + 0.3 * vhN(vDmgPos * 9.0), 0.0, 1.0) * uDamage;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.35 + vec3(0.035, 0.028, 0.02), vhDirt * 0.9);`
        )
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.8, uDamage * 0.85);')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= 1.0 - uDamage * 0.9;');
      if (lu) liveryInject(shader, lu); // (after the dirt's own lines go in: the livery lies under the grime)
    };
    m.customProgramCacheKey = () => 'vh-car-paint-damage-v2' + (lu ? 'l' : '');
    return m;
  }

  function lightsMaterial(le) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: atlasTexture(), roughness: 1, metalness: 0 });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uLE = { value: le };
      injectCarShader(shader, true);
    };
    m.customProgramCacheKey = () => 'vh-car-lights-v1';
    m.name = 'car-lights';
    return m;
  }

  /**
   * The four wheels as one mesh (wheelSet): each vertex knows its wheel (aWheel), and the wheel turns about
   * its centre (uWC) by its steer and spin (uWR: cos and sin of each), copied from model.wheels[i].pivot /
   * .spin each frame (CarModel._syncWheels). One material per car, like the lights.
   */
  function wheelMaterial(u) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
    const tyres = VH.Signs && VH.Signs.tier ? VH.Signs.tier() >= 1 : false;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uWC = u.uWC;
      shader.uniforms.uWR = u.uWR;
      injectCarShader(shader, false, tyres);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aWheel;\nuniform vec3 uWC[4];\nuniform vec4 uWR[4];')
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
          int vhW = int(aWheel + 0.5);
          vec4 vhR = uWR[vhW];
          vec3 vhC = uWC[vhW];
          mat3 vhM = mat3(vhR.x, 0.0, -vhR.y, 0.0, 1.0, 0.0, vhR.y, 0.0, vhR.x) * mat3(1.0, 0.0, 0.0, 0.0, vhR.z, vhR.w, 0.0, -vhR.w, vhR.z);
          objectNormal = vhM * objectNormal;`
        )
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = vhC + vhM * (transformed - vhC);')
        .replace('vObj = position;', 'vObj = position - vhC;');
    };
    m.customProgramCacheKey = () => 'vh-car-wheels-v1' + (tyres ? 't' : '');
    m.name = 'car-wheels';
    return m;
  }

  /** The four wheels of a body at rest, in the car's frame, as one geometry with aWheel (cached per type and lod). */
  function wheelSet(id, B, style) {
    const key = id + '|' + B.lod + (style ? '|' + style : '');
    let g = cache.wheelSets.get(key);
    if (g) return g;
    const d = DEFS[id];
    const parts = B.wheels.map((w) => wheelGeometry(w.radius, w.width, style || d.wheel || 'alloy', B.lod, d.whitewall));
    let nv = 0, ni = 0;
    for (const p of parts) {
      nv += p.attributes.position.count;
      ni += p.index.count;
    }
    g = new THREE.BufferGeometry();
    const m = new THREE.Matrix4(), v = new THREE.Vector3();
    for (const name of ['position', 'normal', 'color', 'aRM']) {
      const size = parts[0].attributes[name].itemSize, arr = new Float32Array(nv * size);
      let o = 0;
      parts.forEach((p, k) => {
        const a = p.attributes[name], n = a.count, w = B.wheels[k];
        arr.set(a.array.subarray(0, n * size), o * size);
        if (name === 'position' || name === 'normal') {
          m.makeRotationY(w.x < 0 ? Math.PI : 0).setPosition(w.x, w.radius, w.z);
          for (let i = o * 3; i < (o + n) * 3; i += 3) {
            v.set(arr[i], arr[i + 1], arr[i + 2]);
            if (name === 'position') v.applyMatrix4(m);
            else v.transformDirection(m);
            arr[i] = v.x;
            arr[i + 1] = v.y;
            arr[i + 2] = v.z;
          }
        }
        o += n;
      });
      g.setAttribute(name, new THREE.BufferAttribute(arr, size));
    }
    const wi = new Float32Array(nv), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let o = 0, base = 0;
    parts.forEach((p, k) => {
      const n = p.attributes.position.count;
      wi.fill(k, base, base + n);
      for (let i = 0; i < p.index.count; i++) idx[o++] = base + p.index.array[i];
      base += n;
    });
    g.setAttribute('aWheel', new THREE.BufferAttribute(wi, 1));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingSphere();
    g.userData.tris = ni / 3;
    cache.wheelSets.set(key, g);
    return g;
  }

  // -------------------------------------------------------------- wheels
  /**
   * Wheel styles:
   *   alloy  5 wide spokes, silver        split  5 twin spokes, graphite, polished lip
   *   mag    5 chunky chrome spokes        steel  dished steel with a hubcap
   *   truck  6 spokes, black, machined lip  wire  chrome wire / many thin spokes (lowrider)
   *   mesh   8 spokes, bronze (tuner)      wwall  steel + chrome cap with a white sidewall
   */
  const WHEEL_STYLES = {
    alloy: { spokes: 5, pair: 0, w0: 0.07, w1: 0.1, col: 0xc3c7cb, rm: RM.alloy, lip: 0xc3c7cb, dish: 0.035 },
    split: { spokes: 5, pair: 0.12, w0: 0.034, w1: 0.05, col: 0x2e3135, rm: [0.3, 0.8], lip: 0xd0d3d6, dish: 0.05 },
    mag: { spokes: 5, pair: 0, w0: 0.1, w1: 0.12, col: 0xe2e4e6, rm: RM.chrome, lip: 0xe2e4e6, dish: 0.045 },
    steel: { steel: true, col: 0x2a2b2d, rm: [0.45, 0.6], cap: 0xd6d8da, lip: 0x2a2b2d },
    silversteel: { steel: true, col: 0x9a9da1, rm: [0.4, 0.7], cap: 0xb8bbbe, lip: 0x9a9da1 },
    truck: { spokes: 6, pair: 0, w0: 0.08, w1: 0.1, col: 0x232426, rm: [0.4, 0.6], lip: 0xb9bcc0, dish: 0.03 },
    wire: { spokes: 14, pair: 0, w0: 0.012, w1: 0.016, col: 0xe8eaec, rm: RM.chrome, lip: 0xe8eaec, dish: 0.07, knock: true },
    mesh: { spokes: 8, pair: 0, w0: 0.03, w1: 0.05, col: 0x8a6a3a, rm: [0.3, 0.9], lip: 0xd0d3d6, dish: 0.06 },
    rusty: { steel: true, col: 0x5a4636, rm: [0.8, 0.3], cap: 0x5a4636, lip: 0x5a4636 },
  };

  function wheelGeometry(R, width, styleName, lod, whitewall) {
    const key = [R.toFixed(3), width.toFixed(3), styleName, lod, whitewall ? 1 : 0].join('|');
    let g = cache.wheels.get(key);
    if (g) return g;
    const st = WHEEL_STYLES[styleName] || WHEEL_STYLES.alloy;
    const pb = new PartBuilder('trim');
    const segs = lod ? 10 : 16;
    const hw = width / 2;
    const rimR = R * (styleName === 'truck' || styleName === 'steel' || styleName === 'silversteel' || styleName === 'rusty' || whitewall ? 0.62 : 0.7);

    // Tyre: rounded shoulders, slightly bulged sidewalls. Outboard is +X.
    const sh = Math.min(0.045, width * 0.2);
    const tyre = revolve(lod ? [
      [rimR - 0.005, -hw + 0.02], [R - sh, -hw + 0.004], [R, -hw + sh], [R, hw - sh], [R - sh, hw - 0.004], [rimR - 0.005, hw - 0.02],
    ] : [
      [rimR - 0.005, -hw + 0.025],
      [R - sh * 0.9, -hw + 0.004],
      [R - sh * 0.25, -hw + sh * 0.35],
      [R, -hw + sh],
      [R, hw - sh],
      [R - sh * 0.25, hw - sh * 0.35],
      [R - sh * 0.9, hw - 0.004],
      [rimR - 0.005, hw - 0.025],
    ], segs);
    pb.add(tyre, COL.rubber, RM.tyre, 0, null, false, (x, y, z, nx) => (Math.abs(x) < hw - sh * 0.6 ? 0.8 : 1));
    if (whitewall) {
      // A white band on the outboard sidewall.
      const ww = revolve([[rimR + 0.012, hw - 0.0005], [rimR + (R - rimR) * 0.6, hw + 0.0015]], segs);
      pb.add(ww, 0xecebe6, [0.6, 0], 0);
    }

    // Barrel (inside of the rim, seen through the spokes).
    if (!lod) pb.add(revolve([[rimR - 0.004, hw - 0.03], [rimR - 0.004, -hw + 0.03]], segs), 0x3a3c40, RM.metal);
    // Lip / flange.
    pb.add(revolve(lod ? [[rimR + 0.01, hw - 0.02], [rimR - 0.03, hw - 0.03]] : [
      [rimR + 0.014, hw - 0.018],
      [rimR - 0.006, hw - 0.01],
      [rimR - 0.03, hw - 0.028],
    ], segs), st.lip, st.rm === RM.chrome ? RM.chrome : RM.alloy);

    // Brake disc behind the spokes.
    const aDisc = hw - 0.12;
    if (!lod) {
      pb.add(revolve([[rimR - 0.045, aDisc], [0.07, aDisc]], segs), 0x6f7174, RM.disc);
    }

    const aRim = hw - 0.03; // outer face of the spokes at the rim
    if (st.steel) {
      // Dished steel wheel with vent holes and a hubcap.
      const face = revolve(lod ? [[rimR - 0.028, hw - 0.055], [0.001, hw - 0.075]] : [
        [rimR - 0.028, hw - 0.055],
        [rimR * 0.55, hw - 0.065, 1],
        [0.001, hw - 0.075],
      ], segs);
      pb.add(face, st.col, st.rm);
      if (!lod) {
        const holes = new MeshData();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + 0.3, r0 = rimR * 0.62, c = Math.cos(a), s = Math.sin(a);
          const tx = -s, tz = c;
          const x = hw - 0.064;
          const p = (dr, dt) => [x, (r0 + dr) * c + dt * tx, (r0 + dr) * s + dt * tz];
          holes.flat(p(-0.035, -0.022), p(0.035, -0.022), p(0.035, 0.022), p(-0.035, 0.022), [1, 0, 0]);
        }
        pb.add(holes, 0x050505, RM.plastic);
      }
      pb.add(revolve([[0.001, hw - 0.035], [0.06, hw - 0.045], [0.09, hw - 0.075]], lod ? 6 : 10), st.cap, st.rm === RM.chrome ? RM.chrome : [0.2, 0.9]);
    } else {
      const spokes = new MeshData();
      const n = st.spokes;
      const r0 = 0.07, r1 = rimR - 0.024;
      const aHub = aRim - st.dish;
      const list = [];
      for (let k = 0; k < n; k++) {
        const base = (k / n) * Math.PI * 2;
        if (st.pair) list.push(base - st.pair, base + st.pair);
        else list.push(base);
      }
      const th = 0.026;
      for (const a of list) {
        const c = Math.cos(a), s = Math.sin(a), tx = -s, tz = c;
        const P = (r, w, ax) => [ax, r * c + w * tx, r * s + w * tz];
        const f0 = P(r0, -st.w0 / 2, aHub), f1 = P(r0, st.w0 / 2, aHub), f2 = P(r1, st.w1 / 2, aRim), f3 = P(r1, -st.w1 / 2, aRim);
        const b0 = P(r0, -st.w0 / 2, aHub - th), b1 = P(r0, st.w0 / 2, aHub - th), b2 = P(r1, st.w1 / 2, aRim - th), b3 = P(r1, -st.w1 / 2, aRim - th);
        spokes.flat(f0, f1, f2, f3, [1, 0, 0]);
        if (!lod) {
          spokes.flat(f1, b1, b2, f2, [0, tx, tz]);
          spokes.flat(f0, f3, b3, b0, [0, -tx, -tz]);
        }
      }
      if (st.knock && !lod) {
        // Wire wheels: a second, crossed layer of spokes.
        for (let k = 0; k < n; k++) {
          const a = ((k + 0.5) / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), tx = -s, tz = c;
          const P = (r, w, ax) => [ax, r * c + w * tx, r * s + w * tz];
          spokes.flat(P(r0, -0.006, aHub - 0.02), P(r0, 0.006, aHub - 0.02), P(r1, 0.008, aRim - 0.03), P(r1, -0.008, aRim - 0.03), [1, 0, 0]);
        }
      }
      pb.add(spokes, st.col, st.rm);
      // Hub and centre cap.
      pb.add(revolve([[0.001, aHub + 0.012], [0.06, aHub + 0.006], [0.082, aHub - 0.03]], lod ? 6 : 10), st.col, st.rm);
      if (!lod) pb.add(revolve([[0.001, aHub + 0.02], [0.032, aHub + 0.012]], 8), st.knock ? 0xe8eaec : 0x1a1b1d, st.knock ? RM.chrome : RM.gloss);
      if (false) {
        const nuts = new MeshData();
        const cnt = n === 6 ? 6 : 5;
        for (let k = 0; k < cnt; k++) {
          const a = (k / cnt) * Math.PI * 2 + Math.PI / cnt;
          nuts.append(cylX(0.011, 0.02, 6, 1).at(aHub + 0.012, Math.cos(a) * 0.052, Math.sin(a) * 0.052));
        }
        pb.add(nuts, 0xd0d3d6, RM.chrome);
      }
    }
    g = pb.build();
    g.userData.tris = pb.tris;
    cache.wheels.set(key, g);
    return g;
  }

  // ------------------------------------------------------ body pipeline
  const LODQ = [
    { segs: 3, maxSeg: 0.3, bevelSegs: 2, steps: 3, capEdge: 0.5, capEnds: 0.32, cabSteps: 3, nu: 1 },
    { segs: 2, maxSeg: 0.6, bevelSegs: 1, steps: 1, capEdge: 1.1, cabSteps: 1, nu: 0.5 }, // (segs 2: rounded corners stay round far off, so the switch does not pop)
  ];

  function bodyDeform(d) {
    const hw = d.W / 2, zN = d.L / 2, zT = -d.L / 2, endLen = d.endLen || 0.5;
    return (x, y, z, o) => {
      const pm = d.plan ? keyed(d.plan, z) : 1;
      const tb = d.tumble ? 1 - d.tumble[2] * sstep(d.tumble[0], d.tumble[1], y) : 1;
      const q = (x / hw) * (x / hw);
      let Z = z;
      if (d.nose) Z -= d.nose * q * sstep(zN - endLen, zN, z);
      if (d.tail) Z += d.tail * q * sstep(zT + endLen, zT, z);
      let Y = y;
      if (d.dip) {
        // Fender peaks: the middle of the hood (and deck) sits lower than the wings.
        for (const dp of d.dip) {
          const m = sstep(dp[0], dp[0] + 0.35, z) * (1 - sstep(dp[1] - 0.35, dp[1], z));
          const bump = 1 - sstep(dp[4] || 0.3, (dp[4] || 0.3) + 0.4, Math.abs(x) / hw);
          if (y > dp[3]) Y = dp[3] + (Y - dp[3]) * (1 - dp[2] * m * bump);
        }
      }
      if (d.rake) Y += d.rake * z; // stance: nose-down tilt
      let X = x * pm * tb;
      if (d.dents) {
        // Static dents [x, y, z, radius, depth]: pushed in toward the car's centre.
        for (const dn of d.dents) {
          const dx = x - dn[0], dy = y - dn[1], dz = z - dn[2];
          const r2 = (dx * dx + dy * dy + dz * dz) / (dn[3] * dn[3]);
          if (r2 < 1) {
            const f = (1 - r2) * (1 - r2) * dn[4];
            if (Math.abs(dn[0]) > 0.3) X -= Math.sign(dn[0]) * f;
            else Z -= Math.sign(dn[2]) * f;
          }
        }
      }
      o[0] = X;
      o[1] = Y;
      o[2] = Z;
    };
  }

  /** A wheel's centre x: the tyre's outer face `inset` inside the body side (plan width) at its axle. */
  function wheelX(d, z, tyreW) {
    return (d.W / 2) * keyed(d.plan, z) - tyreW / 2 - (d.inset === undefined ? 0.025 : d.inset);
  }

  function cabinDeform(c) {
    const hw = c.width / 2;
    return (x, y, z, o) => {
      const t = clamp((y - c.y0) / (c.y1 - c.y0), 0, 1);
      const q = (x / hw) * (x / hw);
      o[0] = x * (1 - (c.tumble || 0) * t) * (c.plan ? keyed(c.plan, z) : 1);
      o[1] = y + (c.crown || 0) * (1 - q) * sstep(c.y1 - 0.3, c.y1, y);
      let Z = z;
      if (c.wf) Z -= c.wf[0] * q * sstep(c.wf[1], c.wf[2], z);
      if (c.wr) Z += c.wr[0] * q * sstep(c.wr[1], c.wr[2], z);
      o[2] = Z;
    };
  }

  /**
   * A glasshouse from a few numbers. Returns the contour points and the two
   * glass lines (windshield base → top, rear window top → base).
   *   zb, yb      windshield base          top: [z, y]  windshield top / roof front
   *   rear: [z, y] roof rear               base: [z, y] rear glass base
   *   bot          hidden bottom y          r: corner radii [base, top, rear, base]
   */
  function greenhouse(g) {
    const r = g.r || [0.03, 0.2, 0.2, 0.05];
    const pts = [[g.zb + 0.07, g.bot], [g.zb, g.yb, r[0]], [g.top[0], g.top[1], r[1]]];
    if (g.mid) pts.push([g.mid[0], g.mid[1], g.mid[2] || 0.4]);
    pts.push([g.rear[0], g.rear[1], r[2]], [g.base[0], g.base[1], r[3]], [g.base[0] - (g.baseOut || 0.06), g.bot]);
    return { pts, ws: [[g.zb, g.yb], g.top], rw: [g.rear, g.base] };
  }

  const zAt = (line, y) => lerp(line[0][0], line[1][0], (y - line[0][1]) / (line[1][1] - line[0][1]));

  class Ctx {
    constructor(def, lod, surf, hex) {
      this.def = def;
      this.lod = lod;
      this.q = LODQ[lod];
      this.surf = surf;
      this.hex = hex;
      this.paint = new PartBuilder('paint');
      this.trim = new PartBuilder('trim');
      this.lights = new PartBuilder('lights');
      this.glass = new PartBuilder('glass'); // its own mesh: see-through where the cabin has its windows cut (addGlass)
      this.inside = new PartBuilder('trim'); // the cabin's furniture (addInterior): drawn with the trim, kept out of the doors
      this.holes = lod === 0 && !!def.glass && !def.solidGlass ? [] : null; // window openings to cut from the shell under the glass
      this.liftGroup = null; // (clear(): the lift the layers of one detail share)
      this.bodyCol = def.livery ? VH.col(hex) : [1, 1, 1];
      this.anchors = { headlights: [], taillights: [], exhaust: [], siren: null };
      this.whole = { paint: [], trim: [] }; // triangle ranges a door never cuts (each mirror: it goes whole, with the door or the body)
    }
    col(c) {
      if (c === 'body') return this.bodyCol;
      return c === undefined ? COL.black : c;
    }
    /** A patch laid onto the body. See projectPatch; o.part picks the mesh. */
    patch(face, map, o) {
      if (o.lod0 && this.lod) return null;
      const f = this.q.nu;
      let nu = Math.max(1, Math.round((o.nu || 4) * f)), nv = Math.max(1, Math.round((o.nv || 1) * f));
      if (typeof face === 'string') {
        // Cells no bigger than PATCH_CELL: on a coarse grid a curved panel bulges through a big decal
        // between its grid points (dark streaks across it, windows torn far off).
        const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), cell = PATCH_CELL[this.lod];
        nu = Math.min(24, Math.max(nu, Math.ceil(Math.max(len(map(0, 0.5), map(1, 0.5)), len(map(0, 0), map(1, 0)), len(map(0, 1), map(1, 1))) / cell)));
        nv = Math.min(12, Math.max(nv, Math.ceil(Math.max(len(map(0.5, 0), map(0.5, 1)), len(map(0, 0), map(0, 1)), len(map(1, 0), map(1, 1))) / cell)));
      }
      // (Lettering keeps lod 0's wrap far off: on lod 1's chamfered shoulder it would fold over the top.)
      const wrap = o.wrap === undefined ? WRAP_COS[o.uv ? 0 : this.lod] : o.wrap;
      // (Far off, lod 1, the glass stands 1.2 cm proud: a few mm sank into the coarse cabin's depth there, a pale band.)
      const off = Math.max(o.off === undefined ? 0.004 : o.off, this.lod && o.part === 'glass' ? 0.012 : 0), thick = this.lod ? 0 : o.thick || 0;
      let f2 = face, map2 = map;
      if (o.mirror) {
        if (face === 'left') f2 = 'right';
        else if (face === 'right') f2 = 'left';
        else if (typeof face === 'string') map2 = (u, v) => {
          const ab = map(u, v);
          return [-ab[0], ab[1]];
        };
        else {
          const fo = face.o;
          f2 = { o: (a, b) => { const p = fo(a, b); return [-p[0], p[1], p[2]]; }, d: [-face.d[0], face.d[1], face.d[2]] };
        }
      }
      let md = projectPatch(this.surf, face, map, nu, nv, off, thick, wrap);
      if (!md) return null;
      let md2 = o.mirror ? projectPatch(this.surf, f2, map2, nu, nv, off, thick, wrap) : null;
      // (Near, glass needs no lift: the cabin is cut away under it, and its rim is under the frit.)
      if (!this.lod && o.part === 'glass') return this.lay(md, md2, face, f2, o);
      let cs = [clearance(this.surf, md), md2 && clearance(this.surf, md2)];
      // Near, a lamp or grille layer that dips more than 5 mm under a bulging panel between its rows (a grille
      // on a rounded nose showed the paint between its bars) is laid again on a grid twice as fine across its
      // long cells, while that helps (twice at most), so that what is left to lift (clear()) is a millimetre or two.
      const worst = (c) => Math.max(c[0].worst, c[1] ? c[1].worst : 0);
      for (let k = 0; !this.lod && this.liftGroup !== null && k < 2 && worst(cs) > 0.005; k++) {
        const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
        const cw = len(map(0, 0.5), map(1, 0.5)) / nu, ch = len(map(0.5, 0), map(0.5, 1)) / nv;
        const nu2 = cw * 1.5 >= ch ? Math.min(48, nu * 2) : nu, nv2 = ch * 1.5 >= cw ? Math.min(24, nv * 2) : nv;
        if (nu2 === nu && nv2 === nv) break;
        const a = projectPatch(this.surf, face, map, nu2, nv2, off, thick, wrap);
        const b = o.mirror ? projectPatch(this.surf, f2, map2, nu2, nv2, off, thick, wrap) : null;
        if (!a || (o.mirror && !b)) break;
        const cs2 = [clearance(this.surf, a), b && clearance(this.surf, b)];
        if (worst(cs2) > worst(cs) * 0.7) break;
        [md, md2, nu, nv, cs] = [a, b, nu2, nv2, cs2];
      }
      this.clear(md, md2, cs);
      // Far-off glass takes one normal per pane: the coarse cabin's normals turn up toward the roof and the
      // bonnet at its edges, and the pane caught the sky there (a pale band the near glass does not have).
      if (this.lod && o.part === 'glass') for (const m of md2 ? [md, md2] : [md]) flatNormals(m);
      return this.lay(md, md2, face, f2, o);
    }
    /** Add a laid patch (and its mirror image) to its part. */
    lay(md, md2, face, f2, o) {
      const pb = this[o.part || 'trim'];
      const flip = o.text ? face === 'left' || face === 'rear' : !!o.flipU;
      pb.add(md, this.col(o.color), o.rm, o.light, o.uv, flip);
      if (md2) pb.add(md2, this.col(o.color), o.rm, o.light, o.uv, o.text ? f2 === 'left' || f2 === 'rear' : !!o.flipU);
      return md;
    }
    /**
     * A patch sinks under the body between its grid points where the panel bulges (most far off, lod 1: lamps,
     * glass and liveries vanished at the switch; near, a grille on a rounded nose let the paint through between
     * its bars): the patch and its mirror image are lifted along their normals where they dip under the panel,
     * to clear it by 1 mm (at most 4 cm far off, under a pixel where lod 1 is drawn; near, 6 mm for a lamp or
     * grille, which patch() has laid on a finer grid where it dipped deep, and 4 mm for the rest: a seam over the
     * shoulder would stand off it). The layers of one detail (bezel, lens, inner lens; a grille and its bars) and
     * a patch on walls rise as one by the largest lift so far (this.liftGroup, set by the detail), so they keep
     * their order and their walls.
     */
    clear(md, md2, cs) {
      const cap = this.lod ? 0.04 : this.liftGroup !== null ? 0.006 : 0.004;
      for (const m of md2 ? [md, md2] : [md]) {
        const c = cs ? cs[m === md ? 0 : 1] : clearance(this.surf, m), P = m.p, N = m.ln || m.n;
        if (this.liftGroup !== null || m.top < m.i.length) {
          const L = Math.max(this.liftGroup || 0, c.worst ? Math.min(c.worst + 0.001, cap) : 0);
          if (this.liftGroup !== null) this.liftGroup = L;
          if (L) for (let k = 0; k < P.length; k++) P[k] += N[k] * L;
          continue;
        }
        if (!c.worst) continue;
        for (let v = 0; v < c.need.length; v++) {
          const L = c.need[v] ? Math.min(c.need[v] + 0.001, cap) : 0;
          for (let j = 0; j < 3; j++) P[v * 3 + j] += N[v * 3 + j] * L;
        }
      }
    }
    rect(face, cx, cy, w, h, o) {
      return this.patch(face, rectMap(cx, cy, w, h, o.round, o.skew, o.taper), o);
    }
    quad(face, c0, c1, c2, c3, o) {
      return this.patch(face, quadMap(c0, c1, c2, c3), o);
    }
    hit(face, a, b) {
      return this.surf.face(face, a, b);
    }
    /**
     * A lamp's span [centre, width] along a (x on the front or rear) moved in from its outer end so that it
     * stays on the face it sits on (the normal within 37° of the one at its middle, along its top, middle and
     * foot), its inner end kept.
     */
    fitSpan(face, a, b, w, hh) {
      const mid = this.hit(face, a, b);
      if (!mid || typeof face !== 'string') return [a, w];
      const sg = Math.sign(a) || 1, inner = a - (sg * w) / 2;
      let lo = Math.abs(a), hi = Math.abs(a) + w / 2;
      const ok = (m) => {
        for (const db of [-hh / 2, 0, hh / 2]) {
          const h = this.hit(face, sg * m, b + db);
          if (!h || h.n.dot(mid.n) < (this.lod ? 0.7 : 0.8) || Math.abs(h.t - mid.t) > 0.25) return false;
        }
        return true;
      };
      if (ok(hi)) return [a, w];
      for (let k = 0; k < 10; k++) {
        const m = (lo + hi) / 2;
        if (ok(m)) lo = m;
        else hi = m;
      }
      const outer = sg * (lo - 0.006);
      return [(inner + outer) / 2, Math.abs(outer - inner)];
    }
    add(part, md, color, rm, light) {
      this[part].add(md, this.col(color), rm, light);
    }
    /** Rounded box, optionally mirrored across x. */
    box(part, x, y, z, sx, sy, sz, r, color, rm, o) {
      o = o || {};
      if (o.lod0 && this.lod) return;
      const make = (sx0) => roundBox(sx, sy, sz, r, this.lod).at(sx0, y, z, o.ry || 0, o.rx || 0, o.rz || 0);
      this.add(part, make(x), color, rm, o.light);
      if (o.mirror) {
        const md = roundBox(sx, sy, sz, r, this.lod).at(-x, y, z, -(o.ry || 0), o.rx || 0, -(o.rz || 0));
        this.add(part, md, color, rm, o.light);
      }
    }

    // ---- detail kit -------------------------------------------------
    /**
     * A headlamp: a graphite bezel, the lens, and in it one or two chrome reflector bowls (o.pods, default by
     * the lamp's shape; 0 for none) each with a projector lens that lights up with the lamp.
     */
    headlight(face, x, y, w, h, o) {
      o = o || {};
      this.liftGroup = 0;
      const lv = this.lod ? 4 : 2; // (two rows far off too: one row spans the crease over a lamp's top, deep under it)
      const round = o.round === undefined ? 0.5 : o.round;
      const mirror = o.mirror !== false;
      if (o.bezel !== null) {
        const f = this.fitSpan(face, x, y, w + 0.024, h + 0.024);
        x = f[0];
        w = Math.min(w, f[1] - 0.024);
      } else [x, w] = this.fitSpan(face, x, y, w, h);
      if (o.bezel !== null) this.rect(face, x, y, w + 0.024, h + 0.024, { round, skew: o.skew, taper: o.taper, color: o.bezel || 0x2a2d31, rm: RM.satin, nu: 5, nv: lv, off: 0.003, mirror });
      this.rect(face, x, y, w, h, { part: 'lights', round, skew: o.skew, taper: o.taper, color: o.lens || COL.headLens, rm: RM.lens, light: o.group || G.HEAD, nu: 5, nv: lv, off: 0.0055, mirror });
      if (o.drl) {
        const d = o.drl;
        this.rect(face, x + (d.dx || 0), y + d.dy, w * (d.w || 0.9), d.h || 0.018, { part: 'lights', round: 0.8, skew: o.skew, color: 0xffffff, rm: RM.lens, light: G.DRL, nu: 5, off: 0.0075, mirror });
      }
      const pods = o.pods === undefined ? (w > h * 2.4 ? 2 : 1) : o.pods;
      if (pods && !this.lod) {
        for (let k = 0; k < pods; k++) {
          const px = x + (k - (pods - 1) / 2) * (w / (pods + 0.4)), py = y + (o.podDy || 0);
          const r = Math.min(h * 0.62, w / (pods + 1));
          this.rect(face, px, py, r, r, { part: 'lights', round: 1, color: 0xf3f5f7, rm: [0.22, 0.08], light: o.group || G.HEAD, nu: 4, nv: 2, off: 0.0075, mirror });
          this.rect(face, px, py, r * 0.5, r * 0.5, { part: 'lights', round: 1, color: 0x8b98a6, rm: [0.05, 0.3], light: o.group || G.HEAD, nu: 3, nv: 2, off: 0.009, mirror });
        }
      }
      this.liftGroup = null;
      const hp = this.hit(face, x, y);
      if (hp) {
        this.anchors.headlights.push(hp.p.clone());
        if (mirror) this.anchors.headlights.push(new THREE.Vector3(-hp.p.x, hp.p.y, hp.p.z));
      }
    }
    /** A tail lamp: bezel, a dark red rim round a brighter red inner lens, the reversing lamp and a light line on top. */
    taillight(face, x, y, w, h, o) {
      o = o || {};
      this.liftGroup = 0;
      const lv = this.lod ? 4 : 2;
      const round = o.round === undefined ? 0.35 : o.round;
      const mirror = o.mirror !== false;
      if (o.bezel !== null) {
        const f = this.fitSpan(face, x, y, w + 0.02, h + 0.02);
        x = f[0];
        w = Math.min(w, f[1] - 0.02);
      } else [x, w] = this.fitSpan(face, x, y, w, h);
      if (o.bezel !== null) this.rect(face, x, y, w + 0.02, h + 0.02, { round, skew: o.skew, taper: o.taper, color: o.bezel || 0x1c1d20, rm: RM.gloss, nu: 5, nv: lv, off: 0.003, mirror });
      this.rect(face, x, y, w, h, { part: 'lights', round, skew: o.skew, taper: o.taper, color: o.lens || COL.tailLens, rm: RM.tail, light: G.TAIL, nu: 5, nv: lv, off: 0.005, mirror });
      if (!o.lens) this.rect(face, x, y, Math.max(w - 0.03, w * 0.8), Math.max(h - 0.03, h * 0.66), { part: 'lights', round, skew: o.skew, taper: o.taper, color: 0xb3141b, rm: RM.tail, light: G.TAIL, nu: 5, nv: lv, off: 0.0065, mirror });
      if (o.rev) {
        const r = o.rev;
        this.rect(face, x + (r.dx || 0), y + (r.dy || 0), r.w, r.h, { part: 'lights', round: r.round || 0.4, color: COL.reverse, rm: RM.lens, light: G.REVERSE, nu: 3, off: 0.008, mirror });
      }
      if (o.line && !this.lod) this.rect(face, x, y + o.line, w * 0.96, 0.012, { part: 'lights', round: 0.5, color: 0xff3030, rm: RM.tail, light: G.TAIL, nu: 5, off: 0.008, mirror });
      this.liftGroup = null;
      const hp = this.hit(face, x, y);
      if (hp) {
        this.anchors.taillights.push(hp.p.clone());
        if (mirror) this.anchors.taillights.push(new THREE.Vector3(-hp.p.x, hp.p.y, hp.p.z));
      }
    }
    plate(face, y, o) {
      o = o || {};
      const w = o.w || 0.46, h = o.h || 0.115;
      const md = this.rect(face, o.x || 0, y, w, h, { part: 'lights', round: 0.1, color: 0xffffff, rm: RM.decal, light: face === 'rear' ? G.PLATE : G.NONE, uv: PLATES[plateNow.i], text: true, nu: 2, off: o.off || 0.01, thick: 0.006 });
      // Where it sits (the tuning shop lays a custom plate over it: tuning.js).
      if (md && md.p.length) {
        const P = md.p, N = md.n, n = P.length / 3, c = [0, 0, 0], k = [0, 0, 0];
        for (let i = 0; i < P.length; i += 3) for (let j = 0; j < 3; j++) {
          c[j] += P[i + j] / n;
          k[j] += N[i + j];
        }
        (this.anchors.plates || (this.anchors.plates = [])).push({ face, w, h, p: c, n: k });
      }
    }
    grille(y, w, h, o) {
      o = o || {};
      this.liftGroup = 0;
      const round = o.round === undefined ? 0.3 : o.round;
      // The surround is a frame standing 9 mm proud on walls; the grille lies 5 mm lower inside it (so the
      // frame's inner walls show its depth), the bars between.
      if (o.surround) this.patch('front', ringMap(o.x || 0, y, w + 0.04, h + 0.04, w, h, round, o.taper), { color: o.surround, rm: o.surround === COL.chrome ? RM.chrome : RM.gloss, nu: 24, nv: 1, off: 0.003, thick: 0.006 });
      this.rect('front', o.x || 0, y, w, h, { round, taper: o.taper, color: o.color || COL.grille, rm: RM.dark, nu: 6, nv: 2, off: o.surround ? 0.004 : 0.003 });
      const barOff = o.surround ? 0.0075 : 0.0065;
      const bars = o.bars || 0;
      for (let k = 0; k < bars; k++) {
        const by = y - h / 2 + (h * (k + 1)) / (bars + 1);
        this.rect('front', o.x || 0, by, w * 0.96, o.barH || 0.012, { round: 0.2, taper: o.taper, color: o.barColor || COL.chrome, rm: o.barColor ? RM.satin : RM.chrome, nu: 6, off: barOff });
      }
      const vbars = o.vbars || 0;
      for (let k = 0; k < vbars; k++) {
        const bx = (o.x || 0) - w / 2 + (w * (k + 1)) / (vbars + 1);
        this.rect('front', bx, y, 0.012, h * 0.94, { round: 0.2, color: o.barColor || COL.chrome, rm: o.barColor ? RM.satin : RM.chrome, nu: 1, nv: 2, off: barOff });
      }
      this.liftGroup = null;
    }
    /** Thin dark panel gaps on both sides: vertical lines at the given z. */
    seams(list) {
      if (this.lod) return;
      for (const s of list) {
        if (s.z !== undefined) this.quad('left', [s.z - 0.004 + (s.lean || 0) * 0, s.y0], [s.z + 0.004, s.y0], [s.z + 0.004 + (s.lean || 0), s.y1], [s.z - 0.004 + (s.lean || 0), s.y1], { color: 0x050505, rm: RM.plastic, nu: 1, nv: 3, off: 0.0035, mirror: true });
        else this.quad('left', [s.z0, s.y - 0.004], [s.z1, s.y - 0.004], [s.z1, s.y + 0.004], [s.z0, s.y + 0.004], { color: 0x050505, rm: RM.plastic, nu: 6, nv: 1, off: 0.0035, mirror: true });
      }
    }
    handles(zs, y, color) {
      if (this.lod) return;
      for (const z of zs) this.rect('left', z, y, 0.15, 0.032, { round: 0.9, color: color || COL.chrome, rm: color ? RM.gloss : RM.chrome, nu: 3, off: 0.003, thick: 0.01, mirror: true });
    }
    /**
     * Door mirrors at (z, y) on the body side: a housing `sz` wide (outward), `sy` tall and `sx` deep, its
     * inner edge `reach` off the body on a short arm in the housing's colour, toed in a little, the glass
     * set into its rear face.
     */
    mirrors(z, y, o) {
      o = o || {};
      const h = this.hit('left', z, y - 0.12) || this.hit('left', z, y);
      if (!h) return;
      const reach = o.reach === undefined ? 0.05 : o.reach, dep = Math.max(0.06, o.sx || 0.07), sy = o.sy || 0.1, wid = o.sz || 0.18;
      const col = o.color || 'body', part = col === 'body' ? 'paint' : 'trim';
      const r = Math.min(0.022, sy * 0.3, dep * 0.3);
      const xc = h.p.x + reach + wid / 2, yc = y + 0.05;
      const m = new THREE.Matrix4();
      for (const sg of [1, -1]) {
        const p0 = this.paint.tris, t0 = this.trim.tris;
        m.makeRotationY(sg * 0.12).setPosition(sg * xc, yc, z);
        this.add(part, roundBox(wid, sy, dep, r, this.lod).applyMatrix(m), col, RM.gloss); // (lod 1: a plain box, so they do not pop)
        const g = new MeshData();
        const gx = wid / 2 - r - 0.004, gy = sy / 2 - r - 0.004, gz = -dep / 2 - 0.0015;
        g.flat([-gx, -gy, gz], [gx, -gy, gz], [gx, gy, gz], [-gx, gy, gz], [0, 0, -1]);
        this.add('trim', g.applyMatrix(m), COL.mirror, RM.chrome);
        // The arm: from just inside the skin to the housing's inner end (the skin at the arm's own height when
        // the side tucks in above the hit by up to 15 cm: else the arm stood off a rounded shoulder in the air).
        const ha = this.hit('left', z, y + 0.03), xs = ha && ha.p.x < h.p.x && ha.p.x > h.p.x - 0.15 ? ha.p.x : h.p.x;
        const x0 = xs - 0.02, x1 = h.p.x + reach + 0.03;
        this.add(part, roundBox(x1 - x0, Math.min(0.04, sy * 0.45), Math.min(0.05, dep * 0.8), 0.012, 1).at(sg * (x0 + x1) / 2, y + 0.03, z + 0.01, 0, 0, 0), col, RM.gloss);
        this.whole.paint.push([p0, this.paint.tris, sg * xc, yc, z]); // (with the mirror's middle: its parts go one way)
        this.whole.trim.push([t0, this.trim.tris, sg * xc, yc, z]);
      }
    }
    exhaust(xs, y, r, o) {
      o = o || {};
      for (const x of xs) {
        // The tip stands 6 cm out behind the bumper face above it; a dark disc 1 cm inside it faces back.
        const h = this.hit('rear', x, y + r + 0.02);
        const tip = h ? h.p.z - 0.06 : -this.def.L / 2 - 0.02;
        const md = cylX(r, 0.16, this.lod ? 8 : 14, 0).at(x, y, tip + 0.08, Math.PI / 2);
        this.add('trim', md, o.color || COL.chrome, o.color ? RM.metal : RM.chrome);
        if (!this.lod) this.add('trim', cylX(r * 0.8, 0.02, 12, 1).at(x, y, tip + 0.02, Math.PI / 2), 0x050505, RM.plastic);
        this.anchors.exhaust.push(new THREE.Vector3(x, y, tip - 0.02));
      }
    }
    /** A roof sign / light bar body with its base; returns the roof height used. */
    roofY(z, x) {
      const h = this.hit('top', x || 0, z);
      return h ? h.p.y : this.def.H;
    }
  }

  // ------------------------------------------------------------ glass
  /** A convex polygon in 2D moved in by r on every side (corners where the moved edges meet). */
  function insetPoly(P, r) {
    let cx = 0, cy = 0;
    for (const q of P) {
      cx += q[0] / P.length;
      cy += q[1] / P.length;
    }
    const lines = P.map((a, i) => {
      const b = P[(i + 1) % P.length];
      let nx = -(b[1] - a[1]), ny = b[0] - a[0];
      const l = Math.hypot(nx, ny) || 1;
      nx /= l;
      ny /= l;
      if (nx * (cx - a[0]) + ny * (cy - a[1]) < 0) {
        nx = -nx;
        ny = -ny;
      }
      return { x: a[0] + nx * r, y: a[1] + ny * r, dx: b[0] - a[0], dy: b[1] - a[1] };
    });
    return lines.map((L1, i) => {
      const L0 = lines[(i + P.length - 1) % P.length];
      const den = L0.dx * L1.dy - L0.dy * L1.dx;
      if (Math.abs(den) < 1e-9) return [L1.x, L1.y];
      const t = ((L1.x - L0.x) * L1.dy - (L1.y - L0.y) * L1.dx) / den;
      return [L0.x + L0.dx * t, L0.y + L0.dy * t];
    });
  }
  /** A frame between two quads (corner lists c0..c3 as quadMap): u runs round it, v from outer to inner. */
  function quadRingMap(O, I) {
    const mo = quadMap(O[0], O[1], O[2], O[3]), mi = quadMap(I[0], I[1], I[2], I[3]);
    return (u, v) => {
      const t = (((u % 1) + 1) % 1) * 4, k = Math.floor(t), f = t - k;
      const su = k === 0 ? f : k === 1 ? 1 : k === 2 ? 1 - f : 0, sv = k === 0 ? 0 : k === 1 ? f : k === 2 ? 1 : 1 - f;
      const a = mo(su, sv), b = mi(su, sv);
      return [lerp(a[0], b[0], v), lerp(a[1], b[1], v)];
    };
  }

  /**
   * Cut convex volumes (each a list of planes [ax, ay, az, c], a·p + c >= 0 inside) out of a mesh: what
   * lies inside any of them is clipped away. Untouched triangles keep their vertices.
   */
  function cutMesh(md, holes) {
    const out = new MeshData();
    out.p = md.p.slice();
    out.n = md.n.slice();
    const dist = (pl, v) => pl[0] * v[0] + pl[1] * v[1] + pl[2] * v[2] + pl[3];
    const vert = (i) => [md.p[i * 3], md.p[i * 3 + 1], md.p[i * 3 + 2], md.n[i * 3], md.n[i * 3 + 1], md.n[i * 3 + 2], i];
    const mix = (a, b, t) => {
      const v = [0, 0, 0, 0, 0, 0, -1];
      for (let k = 0; k < 6; k++) v[k] = a[k] + (b[k] - a[k]) * t;
      return v;
    };
    for (let t = 0; t < md.i.length; t += 3) {
      let polys = [[vert(md.i[t]), vert(md.i[t + 1]), vert(md.i[t + 2])]];
      let touched = false;
      for (const H of holes) {
        const next = [];
        for (const poly of polys) {
          if (H.some((pl) => poly.every((v) => dist(pl, v) < 0))) {
            next.push(poly);
            continue;
          }
          touched = true;
          let inside = poly;
          for (const pl of H) {
            const inn = [], outp = [];
            for (let k = 0; k < inside.length; k++) {
              const a = inside[k], b = inside[(k + 1) % inside.length];
              const da = dist(pl, a), db = dist(pl, b);
              if (da >= 0) inn.push(a);
              else outp.push(a);
              if ((da >= 0) !== (db >= 0)) {
                const m = mix(a, b, da / (da - db));
                inn.push(m);
                outp.push(m);
              }
            }
            if (outp.length >= 3) next.push(outp);
            inside = inn;
            if (inside.length < 3) break;
          }
        }
        polys = next;
      }
      if (!touched) {
        out.i.push(md.i[t], md.i[t + 1], md.i[t + 2]);
        continue;
      }
      for (const poly of polys) {
        const ids = poly.map((v) => (v[6] >= 0 ? v[6] : out.v(v[0], v[1], v[2], v[3], v[4], v[5])));
        for (let k = 1; k + 1 < ids.length; k++) out.i.push(ids[0], ids[k], ids[k + 1]);
      }
    }
    return tidyCut(out);
  }
  /**
   * After a cut: points closer than 0.1 mm become one, slivers go, and an edge that a cut point sits on
   * (a triangle the cut never touched, next to one it did) is split there, so no hairline cracks open.
   */
  function tidyCut(md) {
    const P = md.p, nv = P.length / 3, cell = new Map(), rep = new Int32Array(nv);
    // (Points under 0.06 mm apart weld, found in the neighbouring cells too: two a hair apart either side of a
    // cell's edge stayed apart and left a needle triangle.)
    for (let v = 0; v < nv; v++) {
      const ix = Math.floor(P[v * 3] * 1e4), iy = Math.floor(P[v * 3 + 1] * 1e4), iz = Math.floor(P[v * 3 + 2] * 1e4);
      let r = -1;
      for (let dx = -1; dx <= 1 && r < 0; dx++) for (let dy = -1; dy <= 1 && r < 0; dy++) for (let dz = -1; dz <= 1 && r < 0; dz++) {
        const list = cell.get(ix + dx + ',' + (iy + dy) + ',' + (iz + dz));
        if (list) for (const u of list) if (Math.hypot(P[u * 3] - P[v * 3], P[u * 3 + 1] - P[v * 3 + 1], P[u * 3 + 2] - P[v * 3 + 2]) < 6e-5) {
          r = u;
          break;
        }
      }
      if (r < 0) {
        const k = ix + ',' + iy + ',' + iz;
        if (!cell.has(k)) cell.set(k, []);
        cell.get(k).push(v);
        r = v;
      }
      rep[v] = r;
    }
    const area2 = (a, b, c) => {
      const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
      const vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
      return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    };
    let tris = [];
    for (let k = 0; k < md.i.length; k += 3) {
      const a = rep[md.i[k]], b = rep[md.i[k + 1]], c = rep[md.i[k + 2]];
      if (a !== b && b !== c && c !== a && area2(a, b, c) > 2e-7) tris.push([a, b, c]);
    }
    for (let pass = 0; pass < 6; pass++) {
      const E = new Map();
      for (const T of tris) for (let e = 0; e < 3; e++) {
        const a = T[e], b = T[(e + 1) % 3], key = a < b ? a + '_' + b : b + '_' + a;
        E.set(key, (E.get(key) || 0) + 1);
      }
      const open = new Set();
      for (const [key, n] of E) if (n === 1) for (const v of key.split('_')) open.add(+v);
      const ov = [...open];
      let changed = false;
      const next = [];
      for (const T of tris) {
        let done = false;
        for (let e = 0; e < 3 && !done; e++) {
          const a = T[e], b = T[(e + 1) % 3], c = T[(e + 2) % 3], key = a < b ? a + '_' + b : b + '_' + a;
          if (E.get(key) !== 1) continue;
          const dx = P[b * 3] - P[a * 3], dy = P[b * 3 + 1] - P[a * 3 + 1], dz = P[b * 3 + 2] - P[a * 3 + 2];
          const l2 = dx * dx + dy * dy + dz * dz;
          for (const v of ov) {
            if (v === a || v === b || v === c) continue;
            const px = P[v * 3] - P[a * 3], py = P[v * 3 + 1] - P[a * 3 + 1], pz = P[v * 3 + 2] - P[a * 3 + 2];
            const t = (px * dx + py * dy + pz * dz) / l2;
            if (t <= 0.001 || t >= 0.999) continue;
            const ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t;
            if (ex * ex + ey * ey + ez * ez > 1e-10) continue;
            next.push([a, v, c], [v, b, c]);
            done = changed = true;
            break;
          }
        }
        if (!done) next.push(T);
      }
      tris = next;
      if (!changed) break;
    }
    md.i = [];
    for (const T of tris) md.i.push(T[0], T[1], T[2]);
    return md;
  }

  const GLASS_RIM = 0.028; // the black frit band round each window, under the glass
  // The opening is cut 1 cm under the frit's inner edge: cut flush with it, the paint showed under the frit's lip
  // (it stands 3 mm off the cabin) as a broken white line along the screen's top and pillars.
  const GLASS_CUT = GLASS_RIM - 0.01;

  function addGlass(ctx, target, g) {
    const d = ctx.def;
    const inset = g.inset || 0.075;
    const holes = ctx.holes;
    // Windshield / rear window: rays along the glass line's outward normal.
    const line = (ln, sign, t0, t1, ins) => {
      const [p0, p1] = ln;
      let nz = p1[1] - p0[1], ny = -(p1[0] - p0[0]);
      const l = Math.hypot(nz, ny) || 1;
      nz /= l;
      ny /= l;
      if (nz * sign < 0) {
        nz = -nz;
        ny = -ny;
      }
      const face = {
        o: (a, b) => {
          const z = lerp(p0[0], p1[0], b), y = lerp(p0[1], p1[1], b);
          return [a, y + ny * 2, z + nz * 2];
        },
        d: [0, -ny, -nz],
      };
      // Half width at each height from a sideways ray just inside the glass.
      const halfAt = (b) => {
        const z = lerp(p0[0], p1[0], b) - nz * 0.06, y = lerp(p0[1], p1[1], b) - ny * 0.06;
        const h = ctx.surf.cast(5, y, z, -1, 0, 0);
        return h ? Math.abs(h.p.x) : d.W * 0.4;
      };
      // ...and no wider than the face that looks along the glass: the corner beyond is the pillar.
      const facing = (b) => {
        let lo = 0, hi = d.W / 2;
        for (let k = 0; k < 12; k++) {
          const m = (lo + hi) / 2, h = ctx.surf.face(face, m, b);
          if (h && h.n.y * ny + h.n.z * nz > 0.88) lo = m;
          else hi = m;
        }
        return lo;
      };
      const hb0 = Math.min(halfAt(t0 + 0.02) - ins, facing(t0 + 0.06) - 0.01), hb1 = Math.min(halfAt(t1 - 0.02) - ins, facing(t1 - 0.06) - 0.01);
      const map = (u, v) => {
        const b = lerp(t0, t1, v);
        return [(u * 2 - 1) * lerp(hb0, hb1, v), b];
      };
      // (glass and its frit follow the cabin wherever it goes: no wrap test, so the opening is always covered)
      ctx.patch(face, map, { part: 'glass', color: COL.glass, rm: RM.glass, nu: ctx.lod ? 7 : 9, nv: ctx.lod ? 3 : 4, off: 0.005, wrap: -1 });
      if (holes) {
        // The opening: GLASS_RIM inside the glass all round, no deeper than 15 cm under it; the frit round it.
        const L = l, rb = GLASS_RIM / L;
        const O = [[-hb0, t0], [hb0, t0], [hb1, t1], [-hb1, t1]];
        // (Along the foot the frit is 7 cm deep: the glass's corners there lie over the body's top, beyond the cabin's
        // rounded corners, and showed it white through the glass.)
        const rf = 0.07 / L, r0 = sign > 0 ? rf : rb, r1 = sign > 0 ? rb : rf;
        const I = [[-(hb0 - GLASS_RIM), t0 + r0], [hb0 - GLASS_RIM, t0 + r0], [hb1 - GLASS_RIM, t1 - r1], [-(hb1 - GLASS_RIM), t1 - r1]];
        ctx.patch(face, quadRingMap(O, I), { color: COL.black, rm: RM.gloss, nu: 48, nv: 1, off: 0.003, wrap: -1 });
        const ez = (p1[0] - p0[0]) / L, ey = (p1[1] - p0[1]) / L, k0 = p0[0] * ez + p0[1] * ey;
        const s0 = t0 * L + (sign > 0 ? GLASS_RIM : GLASS_CUT), s1 = t1 * L - (sign > 0 ? GLASS_CUT : GLASS_RIM); // (at the foot, flush: deeper it cut into the cabin's base)
        const B = (hb1 - hb0) / ((t1 - t0) * L), A = hb0 - B * t0 * L - GLASS_CUT;
        holes.push([
          [0, ey, ez, -k0 - s0],
          [0, -ey, -ez, k0 + s1],
          [-1, B * ey, B * ez, A - B * k0],
          [1, B * ey, B * ez, A - B * k0],
          [0, ny, nz, -(p0[0] * nz + p0[1] * ny) + 0.15],
        ]);
      }
      return { face, hb0, hb1, nz, ny };
    };
    if (g.ws) {
      const ws = line(g.ws, 1, g.wsT ? g.wsT[0] : 0.05, g.wsT ? g.wsT[1] : 0.9, inset);
      // Wipers: two blades lying on the glass along its foot.
      if (!ctx.lod && g.wipers !== false) {
        const b = (g.wsT ? g.wsT[0] : 0.05) + 0.07;
        const rx = Math.atan2(ws.nz, ws.ny);
        for (const x of [0.27, -0.3]) {
          const h = ctx.surf.face(ws.face, x, b);
          if (!h) continue;
          ctx.add('trim', roundBox(Math.min(0.5, ws.hb0 * 0.62), 0.01, 0.022, 0.004, 1).at(h.p.x - 0.03, h.p.y + h.n.y * 0.011, h.p.z + h.n.z * 0.011, 0, rx, 0), 0x18191b, RM.satin);
        }
      }
    }
    if (g.rw) line(g.rw, -1, g.rwT ? g.rwT[0] : 0.08, g.rwT ? g.rwT[1] : 0.92, g.rwInset || inset);
    // Side windows: quads in (z, y) on the left side, mirrored.
    const xCut = d.cabin ? d.cabin.width * 0.22 : d.W * 0.3;
    for (const w of g.side || []) {
      const zf = (y) => (w.f === 'A' ? zAt(g.ws, y) - (g.aw || 0.1) : w.f);
      const zr = (y) => (w.r === 'C' ? zAt(g.rw, y) + (g.cw || 0.12) : w.r);
      const b = w.b, t = w.t;
      const O = [[zf(b), b], [zr(b), b], [zr(t), t], [zf(t), t]];
      ctx.quad('left', O[0], O[1], O[2], O[3], { part: 'glass', color: COL.glass, rm: RM.glass, nu: 4, nv: 2, off: 0.005, mirror: true, wrap: -1 });
      if (holes) {
        const I = insetPoly(O, GLASS_RIM), IC = insetPoly(O, GLASS_CUT);
        ctx.patch('left', quadRingMap(O, I), { color: COL.black, rm: RM.gloss, nu: 24, nv: 1, off: 0.003, mirror: true, wrap: -1 });
        const planes = IC.map((a, i) => {
          const c = IC[(i + 1) % 4];
          let nz = -(c[1] - a[1]), ny = c[0] - a[0];
          const m = IC[(i + 2) % 4];
          if (nz * (m[0] - a[0]) + ny * (m[1] - a[1]) < 0) {
            nz = -nz;
            ny = -ny;
          }
          return [0, ny, nz, -(ny * a[1] + nz * a[0])];
        });
        holes.push(planes.concat([[1, 0, 0, -xCut]]), planes.concat([[-1, 0, 0, -xCut]]));
      }
      if (w.trim !== false && !ctx.lod) {
        // Belt moulding under the window.
        ctx.quad('left', [zf(b) + 0.01, b - 0.022], [zr(b) - 0.01, b - 0.022], [zr(b) - 0.01, b - 0.004], [zf(b) + 0.01, b - 0.004], { color: g.beltColor || COL.black, rm: g.beltColor ? RM.chrome : RM.gloss, nu: 4, nv: 1, off: 0.003, mirror: true });
      }
    }
  }

  /**
   * What shows through the windows (lod 0 cars with a cut cabin): the cabin shell's lining, seen from inside
   * (a low-detail copy 2 cm in, with the same openings: it goes into the trim, so the doors take their part
   * of it), a dark floor over the body's top inside the cabin, the seat backs and head rests, the dash and the
   * wheel (into ctx.inside: they stay put when a door opens).
   */
  function addInterior(ctx, lower, cabMesh) {
    const d = ctx.def, g = d.glass;
    const q1 = LODQ[1];
    let c = d.cabin, lin;
    if (c) {
      lin = extrude(contour(c.pts, q1.segs, q1.maxSeg), c.width, c.bevel || 0.07, q1.bevelSegs, q1.cabSteps, q1.capEdge);
      deform(lin, cabinDeform(c));
    } else {
      // A van's cab: a box inside the body behind the windscreen (its face 5 cm in under the glass), from
      // under the side windows to under the roof, back to the first side window's rear edge.
      const [p0, p1] = g.ws, L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      const nz = -(p1[1] - p0[1]) / L, ny = (p1[0] - p0[0]) / L; // inward (back and down)
      const w0 = g.side && g.side[0];
      const bot = (w0 ? w0.b : p0[1]) - 0.22, back = (w0 && typeof w0.r === 'number' ? w0.r : p1[0] - 0.9) - 0.12;
      const top = ctx.roofY((p1[0] + back) / 2, 0) - 0.07;
      const at = (y) => [p0[0] + nz * 0.05 + ((y - p0[1] - ny * 0.05) * (p1[0] - p0[0])) / (p1[1] - p0[1]), y];
      const hi = Math.min(top, p1[1] + ny * 0.05);
      const pts = [[back, bot], at(bot), at(hi), [Math.min(at(hi)[0] - 0.12, at(hi)[0] - (top - hi)), top], [back, top]];
      const width = d.W * Math.min(keyed(d.plan, at(bot)[0]), keyed(d.plan, back)) * (1 - (d.tumble ? d.tumble[2] : 0)) - 0.16;
      c = { pts, width, base: back };
      lin = extrude(contour(pts, q1.segs, q1.maxSeg), width, 0.04, q1.bevelSegs, q1.cabSteps, q1.capEdge);
    }
    for (let k = 0; k < lin.p.length; k += 3) {
      for (let j = 0; j < 3; j++) {
        lin.p[k + j] -= lin.n[k + j] * 0.02;
        lin.n[k + j] = -lin.n[k + j];
      }
    }
    for (let k = 0; k < lin.i.length; k += 3) {
      const t = lin.i[k + 1];
      lin.i[k + 1] = lin.i[k + 2];
      lin.i[k + 2] = t;
    }
    ctx.trim.add(cutMesh(lin, ctx.holes), 0x2c2d31, RM.plastic);
    // (A cabin car whose windscreen starts up its line, d.glass.wsT: the floor and the dash start at the glass foot, or the
    // floor shows on the cowl in front of the glass.)
    const zb = g && g.ws ? (d.cabin && g.wsT ? lerp(g.ws[0][0], g.ws[1][0], g.wsT[0]) : g.ws[0][0]) : c.pts[1][0];
    const zr0 = c.base === undefined ? c.pts[c.pts.length - 2][0] : c.base;
    // The floor: the body's top under the cabin, from inside (a van's cab box has its own floor).
    // It reaches out to the lining, just inside the cabin's skin at its foot (found by rays at each z), or a strip
    // of the body's top showed white along each side inside, under the lining's lower edge, through the glass. At
    // the back it starts where the cabin stands 10 cm over the deck (nearer its foot it would poke out of it).
    if (d.cabin) {
      const low = new Surface([lower]), cs = new Surface([cabMesh]);
      let z0 = zr0 + 0.01;
      for (; z0 < zr0 + 0.3; z0 += 0.01) {
        const ct = cs.cast(0, 5, z0, 0, -1, 0), dk = low.cast(0, 5, z0, 0, -1, 0);
        if (ct && dk && ct.p.y > dk.p.y + 0.1) break;
      }
      const z1 = zb - 0.04, n = 12, hws = [];
      const zAtV = (v) => lerp(z0, z1, 0.5 - 0.5 * Math.cos(Math.PI * v)); // (closer toward the ends, where the cabin's corners round off)
      for (let k = 0; k <= n; k++) {
        // (at the deck's height there, which on a low car is above the cabin's own foot, buried in the body)
        const z = zAtV(k / n), dk = low.cast(c.width * 0.3, 5, z, 0, -1, 0);
        const h = cs.cast(5, Math.max(c.y0, dk ? dk.p.y : c.y0) + 0.015, z, -1, 0, 0);
        let hw = h && h.p.x > 0.2 ? h.p.x - 0.015 : c.width / 2 - 0.06;
        // ...and under the cabin's skin seen from above (its foot rounds in: a floor on a higher deck poked out).
        for (let j = 0; j < 10; j++, hw -= 0.01) {
          const top = cs.cast(hw, 5, z, 0, -1, 0), deck = low.cast(hw, 5, z, 0, -1, 0);
          if (top && (!deck || top.p.y > deck.p.y + 0.012)) break;
        }
        hws.push(hw);
      }
      cs.dispose();
      const map = (u, v) => {
        const t = v * n, k = Math.min(n - 1, Math.floor(t));
        return [Math.sin((u - 0.5) * Math.PI) * lerp(hws[k], hws[k + 1], t - k), zAtV(v)]; // (columns closer at the sides, where the top rounds off)
      };
      const floor = projectPatch(low, 'top', map, 8, n, 0.006, 0); // (cells of about 20 cm: a coarse floor sagged into the deck)
      low.dispose();
      if (floor) ctx.inside.add(floor, 0x17181b, RM.rubber);
    }
    // Seats, dash, wheel.
    const seatZ = d.seatZ === undefined ? 0 : d.seatZ;
    // (d.seatX: a narrow cabin with a steep tumblehome seats them closer in, under the roof at the head rest's outer edge.)
    const sx = d.seatX || 0.37, sw = d.seatX ? 0.44 : 0.48;
    const roofAt = (z) => ctx.roofY(z, d.seatX ? sx + 0.14 : 0.37);
    const y0 = d.cabin ? d.sill + 0.3 : c.pts[0][1];
    // A seat back leaning back 0.16 rad; its head rests stand on its top edge (returned: [y, z] of it).
    const seat = (x, z, w) => {
      const top = Math.min(y0 + 0.65, roofAt(z - 0.3) - 0.14), hh = (top - y0) / 2;
      ctx.inside.add(roundBox(w, top - y0, 0.13, 0.04, 1).at(x, y0 + hh, z - 0.3, 0, -0.16, 0), 0x25272d, RM.plastic);
      return [y0 + hh + hh * Math.cos(0.16), z - 0.3 - hh * Math.sin(0.16)];
    };
    const rest = (x, e, w) => ctx.inside.add(roundBox(w, 0.15, 0.1, 0.035, 1).at(x, e[0] + 0.055, e[1] - 0.012, 0, -0.16, 0), 0x25272d, RM.plastic);
    for (const x of [sx, -sx]) rest(x, seat(x, seatZ, sw), 0.26);
    // Rear benches: d.rows (their z), else one behind the front seats when it has more than two seats.
    const rows = d.rows || ((TYPES[ctx.id] ? TYPES[ctx.id].seats : INFO[ctx.id][7]) > 2 ? [seatZ - 0.88] : []);
    for (const rearZ of rows) {
      if (rearZ - 0.4 < zr0 + 0.1) continue;
      const e = seat(0, rearZ, c.width - 0.3);
      for (const x of [0.4, -0.4]) rest(x, e, 0.24);
    }
    if (g && g.ws) {
      const yb = d.cabin && g.wsT ? lerp(g.ws[0][1], g.ws[1][1], g.wsT[0]) : g.ws[0][1];
      const dz = zb - 0.24;
      ctx.inside.add(roundBox(c.width - 0.22, 0.16, 0.36, 0.05, 1).at(0, yb - 0.1, dz, 0, 0, 0), 0x1d1e22, RM.plastic);
      const wheel = fromGeometry(new THREE.TorusGeometry(0.17, 0.021, 4, 14));
      ctx.inside.add(wheel.at(sx, yb - 0.02, dz - 0.28, 0, -1.15, 0), 0x141517, RM.satin); // (in front of the driver's seat)
    }
  }

  // ------------------------------------------------------- arch liners
  function addArchLiners(ctx, wheels, arches) {
    const segs = ctx.lod ? 6 : 12;
    for (const w of wheels) {
      if (w.x < 0) continue;
      const a = arches[w.front ? 0 : 1];
      if (!a) continue;
      const ra = a.ra - 0.012;
      const a0 = Math.asin(clamp((ctx.def.sill - a.yc) / a.ra, -0.99, 0.99));
      const xIn = w.x - w.width / 2 - 0.035;
      const hit = ctx.hit('left', w.z + a.ra + 0.06, a.yc + 0.05);
      const xOut = (hit ? hit.p.x : ctx.def.W / 2) - ctx.def.bevel * 0.6;
      for (const sg of [1, -1]) {
        const md = new MeshData();
        // Both faces: from a low angle the back of the liner shows past the tyre.
        for (const f of [1, -1]) {
          const row = [];
          for (let s = 0; s <= segs; s++) {
            const ang = lerp(a0, Math.PI - a0, s / segs), c = Math.cos(ang), sn = Math.sin(ang);
            const y = Math.min(a.yc + ra * sn, a.top === undefined ? Infinity : a.top - 0.012), z = w.z + ra * c;
            row.push([md.v(sg * xIn, y, z, 0, -sn * f, -c * f), md.v(sg * xOut, y, z, 0, -sn * f, -c * f)]);
          }
          for (let s = 0; s < segs; s++) md.quad(row[s][0], row[s + 1][0], row[s + 1][1], row[s][1]);
        }
        // Blocker disc: hides the tunnel through the body and the far wheel.
        const c0 = md.v(sg * xIn, a.yc, w.z, sg, 0, 0);
        const rim = [];
        for (let s = 0; s <= segs * 2; s++) {
          const ang = (s / (segs * 2)) * Math.PI * 2;
          rim.push(md.v(sg * xIn, a.yc + Math.sin(ang) * a.ra, w.z + Math.cos(ang) * a.ra, sg, 0, 0));
        }
        for (let s = 0; s < segs * 2; s++) md.tri(c0, rim[s], rim[s + 1]);
        ctx.add('trim', md, COL.liner, RM.rubber);
      }
    }
  }

  // --------------------------------------------------- building a body
  // Undersides a little darker (they see the road, not the sky): a smooth ramp, so a fold or a lower curve
  // shades off gently instead of turning black in triangle-shaped steps.
  const shadeUnder = (x, y, z, nx, ny) => (ny > -0.2 ? 1 : 1 - 0.6 * sstep(-0.2, -0.85, ny));

  /**
   * The highest an arch may reach (front, rear): 4 cm under the body line above it. An arch that would
   * cut through the bonnet or the deck crosses the side profile (a folded nose, the tyre through the
   * bonnet); it is flattened there instead, with a warning (raise the profile over the wheel).
   */
  function archTops(id, d, zF, zR, raF, raR) {
    const P = contour(d.body, 1, 0.6);
    const lineAt = (z) => {
      let y = -Infinity;
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i + 1) % P.length];
        if ((a[0] - z) * (b[0] - z) > 0 || a[0] === b[0]) continue;
        y = Math.max(y, lerp(a[1], b[1], (z - a[0]) / (b[0] - a[0])));
      }
      return y;
    };
    return [[zF, raF, 'front'], [zR, raR, 'rear']].map(([zc, ra, name]) => {
      let line = Infinity;
      for (let k = -3; k <= 3; k++) line = Math.min(line, lineAt(zc + (k / 3) * ra * 0.6));
      const top = line - 0.04;
      if ((name === 'rear' && d.noRearArch) || !isFinite(line) || d.R + ra <= top) return undefined;
      console.warn('[carmodels] ' + id + ': the ' + name + ' arch reaches ' + ((d.R + ra - line) * 100).toFixed(1) + ' cm past the body line; flattened');
      return top;
    });
  }

  function buildBody(id, lod, hex) {
    const d = DEFS[id];
    const key = id + '|' + lod + (d.livery ? '|' + hex : '');
    const hit = cache.bodies.get(key);
    if (hit) return hit;
    const q = LODQ[lod];
    const t0 = performance.now();

    const zF = d.L / 2 - d.fo, zR = -d.L / 2 + d.ro;
    const raF = d.R + (d.archGap === undefined ? 0.06 : d.archGap), raR = d.R + (d.archGapR === undefined ? (d.archGap === undefined ? 0.06 : d.archGap) : d.archGapR);
    const tops = archTops(id, d, zF, zR, raF, raR);
    const pts = d.body.concat(d.noRearArch ? [{ arch: [zF, d.R, raF], y: d.sill, top: tops[0] }] : [{ arch: [zR, d.R, raR], y: d.sill, top: tops[1] }, { arch: [zF, d.R, raF], y: d.sill, top: tops[0] }]);
    // Finer side triangles toward the nose and tail, where the pull-back bends them most (flat facets
    // show in the clearcoat there). (Never under maxSeg: the cap's rim must not be split.)
    const endZ = d.L / 2 - (d.endLen || 0.5) - 0.35;
    const capEdge = q.capEnds ? (z) => (Math.abs(z) > endZ ? q.capEnds : q.capEdge) : q.capEdge;
    // Far off (lod 1) the deck still gets a ring down its middle, or the nose's rounding and the dip between
    // the wings only bent the sides, and the far body's nose came out short and high (the Peregrine's popped).
    const steps = lod && (d.nose || d.dip) ? 2 : q.steps;
    const lower = extrude(contour(pts, q.segs, q.maxSeg), d.W, d.bevel, q.bevelSegs, steps, capEdge);
    deform(lower, bodyDeform(d));
    const parts = [lower];
    let cab = null;
    if (d.cabin) {
      const c = d.cabin;
      cab = extrude(contour(c.pts, q.segs, q.maxSeg), c.width, c.bevel || 0.07, q.bevelSegs, q.cabSteps, q.capEdge);
      deform(cab, cabinDeform(c));
      parts.push(cab);
    }
    const extra = d.extraBodies ? d.extraBodies(q, lod) : [];
    for (const e of extra) parts.push(e.md);

    const surf = new Surface(parts);
    plateNow.i = plateFor(id);
    const ctx = new Ctx(d, lod, surf, hex);
    ctx.id = id;
    for (const e of extra) ctx.add(e.part || 'paint', e.md, e.color || 'body', e.rm, e.light);

    // Wheels: tyres sit just inside the body side at each axle, where the physics has them (wheelX).
    const wheels = [];
    const tyreW = d.tyreW || 0.22, tyreWR = d.tyreWR || tyreW;
    const xF = wheelX(d, zF, tyreW), xR = wheelX(d, zR, tyreWR);
    for (const [x, z, front, w] of [[xF, zF, true, tyreW], [-xF, zF, true, tyreW], [xR, zR, false, tyreWR], [-xR, zR, false, tyreWR]]) {
      wheels.push({ x, z, front, width: w, radius: d.R });
    }
    addArchLiners(ctx, wheels, [{ ra: raF, yc: d.R, top: tops[0] }, d.noRearArch ? null : { ra: raR, yc: d.R, top: tops[1] }]);
    if (d.glass) addGlass(ctx, cab, d.glass);
    if (d.details) d.details(ctx, d);
    // The cabin shell, with its windows cut out where the glass is (lod 0), and what shows through them.
    // (A body without a cabin, a van, has its cab's windows cut from the body itself.)
    const see = !!(ctx.holes && ctx.holes.length);
    ctx.paint.add(see && !cab ? cutMesh(lower, ctx.holes) : lower, ctx.bodyCol, null, 0, null, false, shadeUnder);
    if (cab) ctx.paint.add(see ? cutMesh(cab, ctx.holes) : cab, d.cabin.color ? ctx.col(d.cabin.color) : ctx.bodyCol, null, 0, null, false, shadeUnder);
    if (see) addInterior(ctx, lower, cab);
    const fit = lod ? null : fitScan(surf, d);

    const trimShell = ctx.trim.build(), interior = see ? ctx.inside.build() : null;
    const out = {
      paint: ctx.paint.build(),
      trim: interior ? concatGeometry([trimShell, interior]) : trimShell,
      trimShell, // the trim without the cabin's furniture (the doors split it; far off it is all that is drawn)
      interior,
      glass: ctx.glass.isEmpty ? null : ctx.glass.build(),
      seeThrough: see || !!d.openGlass, // the glass is see-through (the cabin has its openings; an open car's windshield)
      holes: see ? ctx.holes : null,
      lights: ctx.lights.build(),
      wheels,
      anchors: ctx.anchors,
      fit, // where a body kit goes (tuning.js)
      whole: ctx.whole,
      arches: d.noRearArch ? [[zF, d.R, raF]] : [[zF, d.R, raF], [zR, d.R, raR]], // (the doors leave the liners on the body)
      tris: ctx.paint.tris + ctx.trim.tris + ctx.inside.tris + ctx.lights.tris + ctx.glass.tris,
      trackF: xF * 2,
      trackR: xR * 2,
      ms: performance.now() - t0,
      lod,
    };
    surf.dispose();
    cache.bodies.set(key, out);
    return out;
  }

  /**
   * The body's shape where the tuning shop bolts things on (tuning.js): the top line down the middle
   * (top[i] at z = -L/2 + L * i / 48, -1 where there is no body), the nose and tail at bumper height, the
   * underside at the nose, the middle of the sill and the tail, and the sill's outside.
   */
  function fitScan(surf, d) {
    const L = d.L, N = 48, top = new Float32Array(N + 1);
    for (let i = 0; i <= N; i++) {
      const h = surf.cast(0, 30, -L / 2 + (L * i) / N, 0, -1, 0);
      top[i] = h ? +h.p.y.toFixed(3) : -1;
    }
    const yb = Math.max(0.3, d.R * 1.05);
    const ext = (dir) => {
      const h = surf.cast(0, yb, dir * 30, 0, 0, -dir);
      return h ? h.p.z : (dir * L) / 2;
    };
    const noseZ = ext(1), tailZ = ext(-1);
    const under = (x, z) => {
      const h = surf.cast(x, -3, z, 0, 1, 0);
      return h ? h.p.y : d.sill || 0.3;
    };
    const sh = surf.cast(30, (d.sill || 0.3) + 0.08, 0, -1, 0, 0);
    const sideX = sh ? sh.p.x : d.W / 2;
    return { top, L, noseZ, tailZ, yb, noseUnder: under(0, noseZ - 0.12), tailUnder: under(0, tailZ + 0.12), sillUnder: under(sideX - 0.07, 0), sideX };
  }

  // ------------------------------------------------------ shared details
  /** A textured quad (uv 0..1) with its own normal. */
  function uvQuad(p0, p1, p2, p3, hint) {
    const md = new MeshData();
    md.flat(p0, p1, p2, p3, hint);
    md.uv = [0, 0, 1, 0, 1, 1, 0, 1];
    return md;
  }

  /** Black wheel-arch flares following the arch lip on both sides. */
  function flares(ctx, zc, ra, yc, width, color) {
    const a0 = Math.asin(clamp((ctx.def.sill - yc) / ra, -0.99, 0.99));
    const map = (u, v) => {
      const ang = lerp(Math.PI - a0 + 0.05, a0 - 0.05, u), r = ra + lerp(0.004, width, v);
      return [zc + r * Math.cos(ang), yc + r * Math.sin(ang)];
    };
    ctx.patch('left', map, { color: color || COL.plastic, rm: RM.plastic, nu: 10, nv: 1, off: 0.004, thick: 0.014, mirror: true });
  }

  /** Rear wing on two stalks. */
  function wing(ctx, z, y, span, chord, o) {
    o = o || {};
    const col = o.color || 0x131416;
    const part = col === 'body' ? 'paint' : 'trim';
    ctx.box(part, 0, y, z, span, 0.035, chord, 0.015, col, RM.satin, { rx: o.tilt === undefined ? -0.12 : o.tilt });
    if (o.plates !== false) ctx.box(part, span / 2, y + 0.02, z - 0.01, 0.018, o.plateH || 0.16, chord * 1.2, 0.006, col, RM.satin, { mirror: true });
    const deck = ctx.hit('top', span * 0.3, z);
    const y0 = deck ? deck.p.y : y - 0.2;
    const h = y - y0;
    ctx.box('trim', span * 0.3, y0 + h / 2, z + 0.02, 0.03, h + 0.02, 0.12, 0.008, 0x1a1b1d, RM.satin, { mirror: true });
  }

  /** Roof light bar (police red / blue or ambulance red / white). */
  function lightBar(ctx, z, o) {
    o = o || {};
    const w = o.w || 1.2;
    const y = ctx.roofY(z, 0);
    ctx.box('trim', 0, y + 0.03, z, w + 0.04, 0.05, 0.3, 0.02, COL.black, RM.gloss);
    const seg = w / 2 - 0.08;
    const lens = (x, sw, group, col) => ctx.box('lights', x, y + 0.095, z, sw, 0.08, 0.25, 0.03, col, RM.lens, { light: group });
    lens(0.08 + seg / 2, seg, o.left || G.RED, o.leftCol || 0xa8121a);
    lens(-0.08 - seg / 2, seg, o.right || G.BLUE, o.rightCol || 0x1636b0);
    lens(0, 0.14, o.mid || G.NONE, 0xd8dde2);
    ctx.anchors.siren = new THREE.Vector3(0, y + 0.1, z);
  }

  /** The common sedan face and tail (Halcyon and its taxi / police versions). */
  function halcyonDetails(ctx, o) {
    o = o || {};
    ctx.headlight('front', 0.6, 0.665, 0.44, 0.115, { round: 0.45, taper: 0.12, pods: 2, drl: { dy: -0.047, h: 0.014, w: 0.86 } });
    ctx.grille(0.6, 0.64, 0.12, { surround: o.chrome === false ? COL.black : COL.chrome, bars: 2, round: 0.35, barColor: o.chrome === false ? 0x2a2c2f : undefined });
    ctx.rect('front', 0, 0.345, 1.02, 0.11, { round: 0.6, color: COL.grille, rm: RM.dark, nu: 6, off: 0.003 });
    ctx.rect('front', 0.66, 0.35, 0.1, 0.055, { part: 'lights', round: 0.7, color: 0xe8edf0, rm: RM.lens, light: G.DRL, nu: 3, off: 0.005, mirror: true, lod0: true });
    ctx.rect('front', 0, 0.265, 1.5, 0.04, { round: 0.5, color: COL.plastic, rm: RM.plastic, nu: 6, off: 0.003, thick: 0.01 });
    ctx.plate('front', 0.465);
    // Tail.
    ctx.taillight('rear', 0.62, 0.84, 0.42, 0.12, { round: 0.3, taper: -0.1, rev: { dx: -0.13, dy: -0.025, w: 0.1, h: 0.04 }, line: 0.03 });
    ctx.rect('rear', 0, 0.865, 0.74, 0.03, { round: 0.4, color: o.chrome === false ? COL.black : COL.chrome, rm: o.chrome === false ? RM.gloss : RM.chrome, nu: 5, off: 0.004 });
    ctx.plate('rear', 0.63);
    ctx.rect('rear', 0, 0.345, 1.5, 0.12, { round: 0.5, color: COL.plastic, rm: RM.plastic, nu: 6, off: 0.003 });
    ctx.rect('rear', 0.7, 0.42, 0.1, 0.03, { part: 'lights', round: 0.6, color: 0x700a0a, rm: RM.tail, light: G.NONE, nu: 2, off: 0.005, mirror: true, lod0: true });
    ctx.exhaust([-0.55], 0.29, 0.036);
    // Sides.
    ctx.seams([
      { z: 0.95, y0: 0.26, y1: 0.93 },
      { z: -0.38, y0: 0.25, y1: 0.95 },
      { z: -1.0, y0: 0.58, y1: 0.95, lean: 0.03 },
    ]);
    ctx.handles([0.18, -0.72], 0.8, o.chrome === false ? COL.black : undefined);
    ctx.rect('left', 0, 0.255, 1.9, 0.05, { round: 0.5, color: COL.plastic, rm: RM.plastic, nu: 8, off: 0.003, thick: 0.01, mirror: true });
    ctx.mirrors(0.6, 0.86, { color: o.mirrorColor || 'body' }); // the arm 4 cm into the shoulder (at 0.965 it hung 8 cm above it)
    ctx.rect('left', 1.9, 0.62, 0.07, 0.03, { part: 'lights', round: 0.7, color: COL.amber, rm: RM.lens, light: G.AMBER, nu: 2, off: 0.004, mirror: true, lod0: true });
  }

  function sedanGlass() {
    const gh = greenhouse({ zb: 0.74, yb: 0.93, top: [-0.12, 1.42], mid: [-0.6, 1.46, 0.35], rear: [-1.08, 1.42], base: [-1.72, 1.0], bot: 0.84, r: [0.03, 0.22, 0.22, 0.05] });
    return {
      cabin: { pts: gh.pts, width: 1.62, bevel: 0.07, tumble: 0.16, y0: 0.92, y1: 1.46, crown: 0.02, wf: [0.07, -0.12, 0.74], wr: [0.05, -1.08, -1.72] },
      glass: { ws: gh.ws, rw: gh.rw, aw: 0.09, cw: 0.2, side: [{ f: 'A', r: -0.34, b: 0.99, t: 1.37 }, { f: -0.42, r: 'C', b: 0.99, t: 1.37 }] },
    };
  }

  // ------------------------------------------------------- definitions
  // Body numbers are metres in the car frame. Profiles run from the front
  // bottom, up the nose, over the top and down the tail; the arches are added.
  const DEFS = {};

  // 1. Vireo GT: low, wide mid-engine coupe.
  const VIREO_GH = greenhouse({ zb: 0.62, yb: 0.84, top: [-0.28, 1.14], mid: [-0.62, 1.16, 0.35], rear: [-0.95, 1.12], base: [-1.85, 0.93], bot: 0.72, r: [0.03, 0.25, 0.3, 0.1] });
  DEFS.vireo = {
    cabin: { pts: VIREO_GH.pts, width: 1.4, bevel: 0.08, tumble: 0.18, y0: 0.85, y1: 1.16, crown: 0.02, wf: [0.1, -0.28, 0.62], wr: [0.08, -0.95, -1.85] },
    glass: { ws: VIREO_GH.ws, wsT: [0.33, 0.9], rw: VIREO_GH.rw, rwT: [0.05, 0.45], aw: 0.09, side: [{ f: 'A', r: -0.85, b: 0.975, t: 1.08 }] }, // (foot and belt above the shoulder: 0.94 at the rear)
    L: 4.45, W: 1.98, H: 1.17, fo: 0.98, ro: 0.86, R: 0.34, tyreW: 0.25, tyreWR: 0.31, sill: 0.13, archGap: 0.04, wheel: 'split',
    body: [
      // The wings rise over the front wheels (10 cm of metal over the arch; the dip keeps the bonnet low between them).
      [2.06, 0.15, 0.03], [2.225, 0.28, 0.08], [2.2, 0.42, 0.12], [1.9, 0.65, 0.3], [1.3, 0.885, 0.38], [0.55, 0.875, 0.1],
      [-0.3, 0.9, 0.4], [-1.3, 0.98, 0.3], [-1.95, 0.97, 0.12], [-2.18, 0.94, 0.05], [-2.225, 0.78, 0.08], [-2.2, 0.45, 0.06],
      [-2.08, 0.2, 0.04], [-1.95, 0.15, 0.02],
    ],
    bevel: 0.05,
    // Full width over both axles (the tyres stay inside the body).
    plan: [[-2.225, 0.9], [-1.8, 0.99], [-1.365, 1.0], [-0.95, 0.99], [-0.6, 0.93], [0.3, 0.91], [0.8, 0.945], [1.245, 0.955], [1.6, 0.95], [1.9, 0.9], [2.225, 0.78]],
    nose: 0.12, tail: 0.08, endLen: 0.55, tumble: [0.68, 1.05, 0.12],
    dip: [[0.75, 2.3, 0.14, 0.3, 0.26]],
    seatZ: -0.35,
    details(ctx) {
      ctx.headlight('front', 0.64, 0.5, 0.36, 0.065, { round: 0.6, skew: 0.5, taper: -0.2, drl: { dy: -0.028, h: 0.012, w: 0.9 }, pods: 2 });
      ctx.rect('front', 0.52, 0.3, 0.36, 0.1, { round: 0.5, taper: 0.15, color: COL.grille, rm: RM.dark, nu: 8, nv: 3, off: 0.005, mirror: true });
      ctx.rect('front', 0, 0.3, 0.52, 0.1, { round: 0.5, color: COL.grille, rm: RM.dark, nu: 8, nv: 3, off: 0.005 });
      if (!ctx.lod) for (const x of [0.52, 0, -0.52]) ctx.rect('front', x, 0.3, x ? 0.33 : 0.48, 0.01, { round: 0.3, color: 0x2a2c30, rm: RM.satin, nu: 8, off: 0.008 });
      outlineBlade(ctx, 'front', 0.155, 0.78, 0.035, 0.2, 0.016, 0x101113, RM.satin);
      // Slatted scoops on the doors' tails, skirts clear of the arches.
      ctx.rect('left', -0.64, 0.56, 0.36, 0.18, { round: 0.5, taper: -0.3, skew: -0.3, color: 0x1a1b1e, rm: RM.dark, nu: 8, nv: 4, off: 0.006, mirror: true });
      if (!ctx.lod) for (const dy of [-0.04, 0.0, 0.04]) ctx.rect('left', -0.64 - dy * 0.3, 0.56 + dy, 0.3 - dy * 1.2, 0.01, { round: 0.3, color: 0x2c2e32, rm: RM.satin, nu: 8, off: 0.009, mirror: true });
      ctx.rect('left', -0.03, 0.19, 1.6, 0.06, { round: 0.4, color: 0x101113, rm: RM.satin, nu: 10, off: 0.003, thick: 0.012, mirror: true });
      // The door shut lines, where the real door is cut (doorShape).
      ctx.seams([{ z: 0.185, y0: 0.23, y1: 0.86 }, { z: -0.89, y0: 0.25, y1: 0.9 }]);
      ctx.mirrors(0.42, 0.8, { reach: 0.035, sx: 0.085, sy: 0.08, sz: 0.16 }); // the arm on the shoulder (at 0.86 it stood 8 cm above it)
      // Tail: a full-width light blade, diffuser with strakes, twin centre exhausts.
      ctx.rect('rear', 0, 0.83, 1.66, 0.032, { part: 'lights', round: 0.6, color: COL.tailLens, rm: RM.tail, light: G.TAIL, nu: 10, off: 0.005 });
      ctx.taillight('rear', 0.66, 0.8, 0.34, 0.07, { round: 0.7, skew: -0.4, rev: { dx: -0.08, dy: -0.005, w: 0.08, h: 0.03 } });
      ctx.rect('rear', 0, 0.33, 1.5, 0.2, { round: 0.4, color: COL.grille, rm: RM.dark, nu: 12, nv: 4, off: 0.004 });
      if (!ctx.lod) for (const x of [0.3, 0.52]) ctx.rect('rear', x, 0.32, 0.016, 0.16, { color: 0x1a1b1d, rm: RM.satin, nu: 1, nv: 2, off: 0.004, thick: 0.014, mirror: true });
      ctx.plate('rear', 0.58);
      ctx.exhaust([-0.12, 0.12], 0.38, 0.045);
      ctx.rect('rear', 0, 0.5, 1.2, 0.1, { round: 0.6, color: COL.grille, rm: RM.dark, nu: 12, nv: 2, off: 0.004, lod0: true });
      // Engine cover louvres and a low wing.
      if (!ctx.lod) for (let k = 0; k < 5; k++) ctx.rect('top', 0, -1.3 - k * 0.1, 0.9, 0.028, { color: 0x0c0d0e, rm: RM.dark, nu: 4, off: 0.003, thick: 0.01 });
      wing(ctx, -1.98, 1.06, 1.66, 0.26, { tilt: -0.1, plateH: 0.12 });
    },
  };

  // 2. Halcyon: the everyday four-door.
  DEFS.halcyon = Object.assign({
    L: 4.72, W: 1.84, H: 1.48, fo: 0.96, ro: 1.0, R: 0.335, tyreW: 0.225, sill: 0.22, archGap: 0.06, wheel: 'alloy',
    body: [
      [2.28, 0.26, 0.04], [2.36, 0.42, 0.1], [2.35, 0.62, 0.1], [2.24, 0.77, 0.14], [1.4, 0.88, 0.4], [0.74, 0.93, 0.1],
      [-1.0, 0.95, 0.4], [-1.7, 0.99, 0.2], [-2.22, 0.99, 0.14], [-2.35, 0.88, 0.1], [-2.36, 0.6, 0.1], [-2.33, 0.32, 0.06],
      [-2.22, 0.25, 0.03],
    ],
    bevel: 0.06,
    plan: [[-2.36, 0.9], [-1.9, 0.975], [-1.2, 1.0], [0.6, 1.0], [1.5, 0.985], [2.0, 0.95], [2.36, 0.87]],
    nose: 0.1, tail: 0.08, endLen: 0.5, tumble: [0.62, 1.0, 0.07],
    details(ctx) {
      halcyonDetails(ctx);
    },
  }, sedanGlass());

  // 3. Pipit: small hatchback.
  (function () {
    const gh = greenhouse({ zb: 0.86, yb: 0.92, top: [0.08, 1.44], mid: [-0.7, 1.49, 0.4], rear: [-1.58, 1.46], base: [-1.86, 1.0], bot: 0.84, r: [0.03, 0.22, 0.14, 0.05], baseOut: 0.02 });
    DEFS.pipit = {
      L: 3.86, W: 1.72, H: 1.5, fo: 0.76, ro: 0.62, R: 0.3, tyreW: 0.195, sill: 0.2, archGap: 0.055, wheel: 'alloy',
      body: [
        [1.84, 0.24, 0.04], [1.93, 0.42, 0.1], [1.91, 0.62, 0.1], [1.78, 0.76, 0.14], [1.2, 0.87, 0.3], [0.86, 0.92, 0.08],
        [-0.6, 0.97, 0.4], [-1.84, 0.99, 0.08], [-1.93, 0.9, 0.08], [-1.93, 0.45, 0.1], [-1.88, 0.28, 0.05], [-1.8, 0.23, 0.03],
      ],
      bevel: 0.06,
      plan: [[-1.93, 0.92], [-1.5, 0.99], [0.5, 1.0], [1.2, 0.98], [1.6, 0.94], [1.93, 0.86]],
      nose: 0.1, tail: 0.06, endLen: 0.45, tumble: [0.62, 0.99, 0.06],
      cabin: { pts: gh.pts, width: 1.56, bevel: 0.07, tumble: 0.15, y0: 0.92, y1: 1.49, crown: 0.02, wf: [0.06, 0.08, 0.86], wr: [0.05, -1.58, -1.86], plan: [[-1.9, 0.94], [-1.55, 1.0]] },
      glass: { ws: gh.ws, rw: gh.rw, rwT: [0.06, 0.85], aw: 0.09, cw: 0.14, side: [{ f: 'A', r: -0.25, b: 0.98, t: 1.41 }, { f: -0.33, r: 'C', b: 0.98, t: 1.41 }] },
      details(ctx, d) {
        pipitDetails(ctx, d);
      },
    };
  })();
  function pipitDetails(ctx, d) {
    const beater = !!d.beater;
    ctx.headlight('front', 0.56, 0.665, 0.32, 0.15, { round: 0.75, pods: 1, lens: beater ? 0x8a8a80 : undefined, drl: beater ? null : { dy: -0.06, h: 0.014, w: 0.7 } });
    ctx.grille(0.63, 0.48, 0.08, { round: 0.6, bars: 1, barColor: 0x303235 });
    ctx.rect('front', 0, 0.36, 0.92, 0.13, { round: 0.6, color: COL.grille, rm: RM.dark, nu: 6, off: 0.003 });
    ctx.plate('front', 0.49, { w: 0.42, h: 0.105 });
    ctx.taillight('rear', 0.66, 0.84, 0.19, 0.2, { round: 0.3, rev: { dy: -0.06, w: 0.12, h: 0.035 } });
    ctx.plate('rear', 0.62, { w: 0.42, h: 0.105 });
    ctx.rect('rear', 0, 0.34, 1.4, 0.12, { round: 0.5, color: COL.plastic, rm: RM.plastic, nu: 6, off: 0.003 });
    ctx.exhaust([-0.5], 0.27, 0.03, { color: beater ? 0x3a3027 : undefined });
    ctx.seams([{ z: 0.8, y0: 0.24, y1: 0.93 }, { z: -0.29, y0: 0.24, y1: 0.96 }, { z: -0.9, y0: 0.52, y1: 0.97, lean: 0.02 }]);
    ctx.handles([0.1, -0.65], 0.81, COL.black);
    ctx.rect('left', -0.05, 0.25, 1.6, 0.05, { round: 0.5, color: COL.plastic, rm: RM.plastic, nu: 6, off: 0.003, thick: 0.008, mirror: true });
    ctx.mirrors(0.72, 0.86, { color: beater ? COL.black : 'body', sy: 0.09, sz: 0.15 }); // arm into the shoulder
    // Roof spoiler over the hatch.
    const y = ctx.roofY(-1.55, 0);
    ctx.box('paint', 0, y + 0.015, -1.62, 1.28, 0.04, 0.2, 0.018, 'body', null, { rx: 0.18 });
    if (beater) {
      // Mismatched primer door, rust, a dented rear quarter (see dents below).
      // (Primer is flat grey: trim, not the clearcoated paint, and 4 mm proud so the door never shows through.)
      ctx.quad('left', [0.79, 0.27], [-0.27, 0.27], [-0.27, 0.95], [0.79, 0.94], { color: 0x92816f, rm: [0.9, 0.0], nu: 4, nv: 3, off: 0.004 }); // (a warm putty grey: the sky's blue light turned a neutral grey slate blue on every palette)
      for (const [z, yy, s] of [[1.64, 0.46, 0.12], [-0.1, 0.28, 0.1], [1.1, 0.75, 0.08]]) {
        ctx.rect('left', z, yy, s * 1.3, s, { round: 1, color: 0x5b3a22, rm: [0.95, 0.1], nu: 3, nv: 2, off: 0.0045, mirror: z < 0 });
      }
      // Rust eating round the rear arch lips.
      const zR = -d.L / 2 + d.ro, ra = d.R + d.archGap, a0 = Math.asin(clamp((d.sill - d.R) / ra, -0.99, 0.99));
      ctx.patch('left', (u, v) => {
        const ang = lerp(Math.PI - a0 - 0.05, Math.PI * 0.42, u), rr = ra + lerp(0.012, 0.075, v);
        return [zR + rr * Math.cos(ang), d.R + rr * Math.sin(ang)];
      }, { color: 0x5b3a22, rm: [0.95, 0.1], nu: 8, nv: 1, off: 0.0045, mirror: true });
      ctx.rect('rear', -0.3, 0.72, 0.3, 0.14, { round: 1, color: 0x5b3a22, rm: [0.95, 0.1], nu: 3, nv: 2, off: 0.003, lod0: true });
    }
  }

  // 4. Ironclad 68: long-hood fastback muscle car with a scoop and twin stripes.
  (function () {
    const gh = greenhouse({ zb: 0.45, yb: 0.92, top: [-0.28, 1.32], mid: [-0.7, 1.34, 0.3], rear: [-1.05, 1.31], base: [-2.1, 0.99], bot: 0.84, r: [0.03, 0.18, 0.3, 0.1] });
    DEFS.ironclad = {
      L: 5.0, W: 1.92, H: 1.35, fo: 1.08, ro: 1.12, R: 0.345, tyreW: 0.25, tyreWR: 0.27, sill: 0.2, archGap: 0.065, wheel: 'mag', livery: true,
      body: [
        [2.42, 0.25, 0.03], [2.5, 0.36, 0.04], [2.51, 0.72, 0.05], [2.44, 0.84, 0.06], [1.6, 0.89, 0.5], [0.45, 0.92, 0.1],
        [-0.5, 0.93, 0.3], [-1.35, 0.98, 0.3], [-2.3, 0.98, 0.1], [-2.5, 0.93, 0.05], [-2.5, 0.4, 0.05], [-2.42, 0.25, 0.03],
      ],
      bevel: 0.05,
      plan: [[-2.5, 0.93], [-2.1, 0.985], [-1.38, 1.0], [-0.5, 0.965], [0.6, 0.97], [1.42, 0.985], [2.2, 0.96], [2.5, 0.92]],
      nose: 0.05, tail: 0.04, endLen: 0.4, tumble: [0.66, 0.98, 0.06],
      cabin: { pts: gh.pts, width: 1.52, bevel: 0.07, tumble: 0.15, y0: 0.92, y1: 1.34, crown: 0.015, wf: [0.05, -0.28, 0.45], wr: [0.03, -1.05, -2.1] },
      glass: { ws: gh.ws, wsT: [0.13, 0.9], rw: gh.rw, rwT: [0.04, 0.55], aw: 0.09, cw: 0.35, beltColor: COL.chrome, side: [{ f: 'A', r: -0.62, b: 0.98, t: 1.28 }, { f: -0.7, r: 'C', b: 1.005, t: 1.26 }] },
      seatZ: -0.25,
      details(ctx) {
        const stripe = stripeFor(ctx.hex);
        // Full-width grille with four round lamps.
        // (Inside the corners: the nose turns away past x 0.85.)
        ctx.patch('front', ringMap(0, 0.6, 1.64, 0.26, 1.6, 0.22, 0.15), { color: COL.chrome, rm: RM.chrome, nu: 20, nv: 1, off: 0.003, thick: 0.006 });
        ctx.rect('front', 0, 0.6, 1.6, 0.22, { round: 0.15, color: COL.grille, rm: RM.dark, nu: 14, nv: 3, off: 0.0045 });
        ctx.rect('front', 0, 0.6, 1.54, 0.012, { round: 0.2, color: COL.chrome, rm: RM.chrome, nu: 12, off: 0.0075 });
        for (const x of [0.7, 0.5]) {
          ctx.headlight('front', x, 0.6, 0.15, 0.15, { round: 1, bezel: null, pods: 0 });
          ctx.patch('front', ringMap(x, 0.6, 0.18, 0.18, 0.15, 0.15, 1), { color: COL.chrome, rm: RM.chrome, nu: 12, nv: 1, off: 0.004, thick: 0.004, mirror: true });
        }
        ctx.rect('front', 0, 0.6, 0.3, 0.1, { color: 0x1a1b1d, rm: RM.satin, round: 0.3, nu: 3, off: 0.01, lod0: true });
        // Chrome bumpers that wrap round the corners (a straight bar stood out past them).
        outlineBlade(ctx, 'front', 0.36, 0.88, 0.05, 0.03, 0.1, COL.chrome, RM.chrome, 0.36);
        ctx.plate('front', 0.36, { off: 0.05 });
        // Tail panel with wide lamps; chrome bumper.
        ctx.rect('rear', 0, 0.75, 1.66, 0.2, { round: 0.15, color: 0x0c0c0d, rm: RM.gloss, nu: 12, nv: 2, off: 0.003 });
        ctx.taillight('rear', 0.5, 0.75, 0.66, 0.13, { round: 0.12, bezel: COL.chrome, rev: { dx: -0.26, w: 0.1, h: 0.08, round: 0.2 } });
        outlineBlade(ctx, 'rear', 0.38, 0.88, 0.05, 0.03, 0.1, COL.chrome, RM.chrome, 0.38);
        ctx.plate('rear', 0.56);
        ctx.exhaust([0.55, -0.55], 0.25, 0.04);
        // The door shut lines where the real door is cut (doorShape).
        ctx.seams([{ z: 0.311, y0: 0.27, y1: 0.92 }, { z: -0.66, y0: 0.27, y1: 0.93 }]);
        ctx.handles([-0.45], 0.82);
        ctx.rect('left', 0.02, 0.27, 1.88, 0.022, { color: COL.chrome, rm: RM.chrome, nu: 12, off: 0.003, mirror: true });
        ctx.mirrors(0.38, 0.87, { color: COL.chrome, sx: 0.075, sy: 0.07, sz: 0.12, reach: 0.045 }); // arm on the shoulder
        // Twin stripes over hood, roof, fastback and deck, and a hood scoop.
        for (const x of [0.13, -0.13]) {
          for (const [z0, z1, n] of [[0.52, 2.47, 16], [-1.07, -0.26, 8], [-2.47, -1.64, 8]]) {
            ctx.rect('top', x, (z0 + z1) / 2, 0.16, z1 - z0, { part: 'paint', color: stripe, nu: 1, nv: n, off: 0.006 });
          }
        }
        const hy = ctx.roofY(1.3, 0);
        ctx.box('paint', 0, hy + 0.04, 1.3, 0.62, 0.1, 0.72, 0.04, 'body');
        ctx.box('trim', 0, hy + 0.05, 1.67, 0.5, 0.055, 0.03, 0.012, COL.grille, RM.dark);
      },
    };
  })();
  function stripeFor(hex) {
    const c = new THREE.Color(hex);
    return c.r + c.g + c.b > 1.4 ? 0x141414 : 0xf1efe8;
  }

  // 5. Porter: boxy high-roof delivery van (6th: medic uses the same body).
  DEFS.porter = {
    L: 5.2, W: 2.02, H: 2.44, fo: 0.95, ro: 0.98, R: 0.36, tyreW: 0.225, sill: 0.3, archGap: 0.075, wheel: 'silversteel',
    body: [
      [2.52, 0.33, 0.03], [2.6, 0.48, 0.06], [2.59, 0.86, 0.12], [2.42, 1.08, 0.2], [1.95, 1.2, 0.12], [1.28, 2.08, 0.28],
      [0.7, 2.4, 0.3], [-2.45, 2.42, 0.12], [-2.6, 2.3, 0.08], [-2.6, 0.52, 0.05], [-2.54, 0.34, 0.03],
    ],
    bevel: 0.08,
    plan: [[-2.6, 0.97], [-2.3, 1.0], [1.7, 1.0], [2.2, 0.96], [2.6, 0.88]],
    nose: 0.14, tail: 0.03, endLen: 0.6, tumble: [1.4, 2.42, 0.07],
    glass: { ws: [[1.95, 1.2], [1.28, 2.08]], wsT: [0.08, 0.86], inset: 0.09, aw: 0.1, side: [{ f: 'A', r: 0.42, b: 1.25, t: 1.95 }] },
    seatZ: 0.95,
    details(ctx, d) {
      vanDetails(ctx, d);
    },
  };
  function vanDetails(ctx, d) {
    const medic = !!d.medic;
    ctx.headlight('front', 0.72, 0.95, 0.36, 0.16, { round: 0.3, pods: 1, drl: { dy: -0.065, h: 0.014, w: 0.8 } });
    ctx.grille(0.88, 0.86, 0.18, { round: 0.3, bars: 3, barColor: 0x3a3c3f });
    ctx.rect('front', 0, 0.46, 2.0, 0.26, { round: 0.3, color: COL.plastic, rm: RM.plastic, nu: 8, nv: 2, off: 0.004, thick: 0.03 });
    ctx.plate('front', 0.5, { off: 0.045 });
    ctx.taillight('rear', 0.9, 1.0, 0.13, 0.5, { round: 0.2, rev: { dy: -0.18, w: 0.1, h: 0.08 } });
    ctx.rect('rear', 0, 0.45, 2.0, 0.22, { round: 0.3, color: COL.plastic, rm: RM.plastic, nu: 8, off: 0.004, thick: 0.03 });
    ctx.plate('rear', 0.72, { w: 0.42 });
    ctx.rect('rear', 0, 1.4, 0.008, 1.8, { color: 0x050505, rm: RM.plastic, nu: 1, nv: 3, off: 0.003, lod0: true });
    // The rear door windows: glass over openings into the load bay (lod 0; they were opaque black panels).
    for (const x of [0.46, -0.46]) ctx.rect('rear', x, 1.78, 0.62, 0.42, { part: 'glass', round: 0.2, color: COL.glass, rm: RM.glass, nu: 2, off: 0.005 });
    if (ctx.holes) vanBay(ctx, d);
    ctx.exhaust([-0.6], 0.35, 0.035, { color: 0x4a4a4a });
    ctx.seams([
      { z: 1.2, y0: 0.82, y1: 1.3 }, { z: 0.36, y0: 0.35, y1: 2.05 }, { z: -0.92, y0: 0.35, y1: 2.05 },
      { z0: -0.92, z1: 0.36, y: 2.05 },
    ]);
    ctx.handles([0.5, -0.8], 1.02, COL.black);
    // The rub strip runs between the wheel openings (it used to cross the front wheel).
    ctx.rect('left', 0.02, 0.62, 2.46, 0.09, { round: 0.3, color: COL.plastic, rm: RM.plastic, nu: 12, off: 0.003, thick: 0.012, mirror: true });
    ctx.mirrors(1.45, 1.32, { reach: 0.16, sx: 0.07, sy: 0.24, sz: 0.2, color: COL.black });
    ctx.rect('left', 2.35, 0.9, 0.06, 0.035, { part: 'lights', round: 0.7, color: COL.amber, rm: RM.lens, light: G.AMBER, nu: 2, off: 0.004, mirror: true, lod0: true });
    if (medic) {
      ctx.rect('left', -1.0, 1.32, 2.7, 0.68, { part: 'lights', color: 0xffffff, rm: RM.decal, uv: UVR.medic, text: true, nu: 8, nv: 2, off: 0.0045, mirror: true });
      ctx.rect('left', 1.28, 1.13, 0.95, 0.07, { part: 'lights', color: 0xc3121b, rm: RM.decal, nu: 4, off: 0.0045, mirror: true });
      for (const x of [0.46, -0.46]) ctx.rect('rear', x, 1.2, 0.34, 0.34, { part: 'lights', color: 0xffffff, rm: RM.decal, uv: UVR.cross, nu: 2, off: 0.005 });
      // The cross on the bonnet (it was a sticker across the windscreen).
      ctx.rect('top', 0, 2.17, 0.3, 0.3, { part: 'lights', color: 0xffffff, rm: RM.decal, uv: UVR.cross, nu: 3, nv: 3, off: 0.005, lod0: true });
      lightBar(ctx, 0.95, { w: 1.5, left: G.RED, right: G.RED, mid: G.WHITE, leftCol: 0xa8121a, rightCol: 0xa8121a });
      for (const x of [0.92, -0.92]) {
        const y = ctx.roofY(-2.4, x * 0.9);
        ctx.box('lights', x * 0.95, y + 0.05, -2.42, 0.14, 0.1, 0.14, 0.03, x > 0 ? 0xa8121a : 0xd8dde2, RM.lens, { light: x > 0 ? G.RED : G.WHITE });
      }
      ctx.rect('front', 0.3, 0.62, 0.12, 0.05, { part: 'lights', round: 0.5, color: 0xd8dde2, rm: RM.lens, light: G.WHITE, nu: 2, off: 0.01, mirror: true, lod0: true });
    }
  }

  /**
   * What a van's rear door windows look into (lod 0): their openings with a frit band round each, and the load
   * bay, a lined box seen from inside (its faces turned in) from the doors to the cab, with a dark floor; shelves
   * of parcels in the van, a cot and cupboards in the ambulance. Plain boxes: a few dozen triangles.
   */
  function vanBay(ctx, d) {
    const hz = ctx.hit('rear', 0.46, 1.78), zr = hz ? hz.p.z : -d.L / 2;
    for (const x of [0.46, -0.46]) {
      ctx.patch('rear', ringMap(x, 1.78, 0.62, 0.42, 0.56, 0.36, 0.2), { color: COL.black, rm: RM.gloss, nu: 24, nv: 1, off: 0.003, wrap: -1 });
      ctx.holes.push([[1, 0, 0, 0.28 - x], [-1, 0, 0, x + 0.28], [0, 1, 0, -1.6], [0, -1, 0, 1.96], [0, 0, -1, zr + 0.15]]);
    }
    const z0 = zr + 0.02, z1 = d.glass.side[0].r - 0.15, zm = (z0 + z1) / 2;
    let xw = d.W / 2;
    for (const z of [z0 + 0.04, zm, z1]) for (const y of [0.9, 2.0]) {
      const q = ctx.hit('left', z, y);
      if (q) xw = Math.min(xw, q.p.x);
    }
    xw -= 0.06;
    const y0 = 0.62, y1 = Math.min(ctx.roofY(zm, 0), ctx.roofY(z0 + 0.04, xw)) - 0.07;
    const bay = roundBox(xw * 2, y1 - y0, z1 - z0, 0, 1).at(0, (y0 + y1) / 2, zm, 0, 0, 0);
    for (let k = 0; k < bay.n.length; k++) bay.n[k] = -bay.n[k];
    for (let k = 0; k < bay.i.length; k += 3) {
      const t = bay.i[k + 1];
      bay.i[k + 1] = bay.i[k + 2];
      bay.i[k + 2] = t;
    }
    ctx.inside.add(cutMesh(bay, ctx.holes), 0x5a5d62, RM.plastic); // (its back wall opened where the windows are)
    const box = (x, y, z, sx, sy, sz, col, rm) => ctx.inside.add(roundBox(sx, sy, sz, 0, 1).at(x, y, z, 0, 0, 0), col, rm || RM.plastic);
    box(0, y0 + 0.012, zm, xw * 2 - 0.02, 0.02, z1 - z0 - 0.02, 0x1e1f22, RM.rubber);
    if (d.medic) {
      // The cot down the left, cupboards high along both walls, a bench seat on the right.
      box(0.42, y0 + 0.21, zm - 0.15, 0.48, 0.38, 1.85, 0x8d939a, RM.metal);
      box(0.42, y0 + 0.45, zm - 0.15, 0.56, 0.1, 1.95, 0xe6ebee);
      for (const sg of [1, -1]) box(sg * (xw - 0.17), y1 - 0.22, zm + 0.15, 0.32, 0.4, z1 - z0 - 0.8, 0xd3d8dc);
      box(-(xw - 0.26), y0 + 0.24, zm - 0.2, 0.5, 0.46, 1.3, 0x2b4f7d);
    } else {
      // A shelf along each wall at window height with parcels on it, and parcels stacked on the floor at the front.
      for (const sg of [1, -1]) {
        box(sg * (xw - 0.2), 1.42, zm, 0.4, 0.03, z1 - z0 - 0.3, 0x7b7f85, RM.metal);
        box(sg * (xw - 0.22), 1.6, zm + 0.5, 0.34, 0.33, 0.42, 0xa77c4e);
        box(sg * (xw - 0.2), 1.57, zm - 0.35, 0.36, 0.27, 0.5, 0xb68a59);
      }
      box(0.3, y0 + 0.28, z1 - 0.32, 0.62, 0.56, 0.6, 0x9c7346);
      box(-0.35, y0 + 0.22, z1 - 0.3, 0.55, 0.44, 0.55, 0xa77c4e);
      box(0.25, y0 + 0.75, z1 - 0.34, 0.48, 0.38, 0.5, 0xb68a59);
    }
  }

  // 6. Mesa: pickup with an open bed.
  (function () {
    const gh = greenhouse({ zb: 0.95, yb: 1.28, top: [0.25, 1.86], mid: [-0.3, 1.88, 0.2], rear: [-0.78, 1.87], base: [-0.84, 1.32], bot: 1.2, r: [0.03, 0.14, 0.06, 0.02], baseOut: 0.02 });
    DEFS.mesa = {
      L: 5.4, W: 2.0, H: 1.89, fo: 0.95, ro: 1.12, R: 0.41, tyreW: 0.27, sill: 0.4, archGap: 0.07, wheel: 'truck',
      body: [
        [2.62, 0.42, 0.03], [2.7, 0.55, 0.05], [2.7, 1.02, 0.06], [2.6, 1.17, 0.08], [1.6, 1.24, 0.3], [0.95, 1.28, 0.05],
        [-0.82, 1.3, 0.02], [-0.86, 1.3], [-0.86, 1.0], [-2.64, 1.0, 0.02], [-2.7, 0.94, 0.03], [-2.7, 0.52, 0.04], [-2.62, 0.42, 0.03],
      ],
      bevel: 0.06,
      plan: [[-2.7, 0.99], [1.8, 1.0], [2.3, 0.98], [2.7, 0.93]],
      nose: 0.06, tail: 0.0, endLen: 0.4, tumble: [1.0, 1.3, 0.03],
      cabin: { pts: gh.pts, width: 1.84, bevel: 0.06, tumble: 0.1, y0: 1.28, y1: 1.88, crown: 0.015, wf: [0.05, 0.25, 0.95] },
      glass: { ws: gh.ws, rw: gh.rw, rwT: [0.15, 0.85], rwInset: 0.25, aw: 0.1, side: [{ f: 'A', r: -0.05, b: 1.36, t: 1.8 }, { f: -0.13, r: -0.66, b: 1.36, t: 1.8 }] },
      seatZ: 0.25,
      extraBodies(q, lod) {
        // Bed walls and tailgate are part of the surface, so lamps can sit on them.
        const x = 0.99 - 0.04;
        return [
          { md: roundBox(0.08, 0.34, 1.8, 0.03, lod).at(x, 1.15, -1.78) },
          { md: roundBox(0.08, 0.34, 1.8, 0.03, lod).at(-x, 1.15, -1.78) },
          { md: roundBox(1.84, 0.33, 0.07, 0.025, lod).at(0, 1.145, -2.655) },
        ];
      },
      details(ctx) {
        ctx.grille(0.92, 1.3, 0.34, { surround: COL.chrome, bars: 3, vbars: 2, round: 0.15 });
        ctx.headlight('front', 0.8, 0.95, 0.28, 0.2, { round: 0.2, pods: 2, drl: { dy: -0.085, h: 0.014, w: 0.9 } });
        ctx.box('trim', 0, 0.56, 2.72, 1.84, 0.2, 0.16, 0.04, 0x2a2b2d, RM.satin);
        ctx.box('trim', 0.45, 0.5, 2.82, 0.06, 0.06, 0.06, 0.02, 0xb01818, RM.gloss, { mirror: true, lod0: true });
        // Bed: floor, wheel humps, rail caps, tailgate handle.
        ctx.box('trim', 0, 1.012, -1.78, 1.82, 0.02, 1.76, 0.005, 0x1a1a1b, RM.rubber);
        ctx.box('trim', 0.72, 1.07, -1.58, 0.3, 0.14, 0.95, 0.05, 0x1a1a1b, RM.rubber, { mirror: true });
        ctx.box('trim', 0.95, 1.33, -1.78, 0.1, 0.025, 1.82, 0.01, COL.plastic, RM.plastic, { mirror: true });
        ctx.rect('rear', 0, 1.24, 0.22, 0.04, { color: COL.black, rm: RM.gloss, round: 0.6, nu: 2, off: 0.003, thick: 0.01 });
        // Tail lamps on the tailgate's ends (the bed walls' ends are only 2 cm flat: a lamp there wrapped).
        ctx.taillight('rear', 0.83, 1.14, 0.09, 0.22, { round: 0.2, rev: { dy: -0.08, w: 0.06, h: 0.05 }, bezel: null });
        ctx.box('trim', 0, 0.56, -2.74, 1.84, 0.16, 0.14, 0.04, 0x2a2b2d, RM.satin);
        ctx.plate('rear', 0.77);
        ctx.exhaust([-0.7], 0.46, 0.04, { color: 0x505050 });
        flares(ctx, 1.75, 0.48, 0.41, 0.075);
        flares(ctx, -1.58, 0.48, 0.41, 0.075);
        ctx.box('trim', 1.0, 0.42, 0.1, 0.14, 0.035, 1.5, 0.012, COL.plastic, RM.plastic, { mirror: true });
        // The door shut lines where the real door is cut (doorShape).
        ctx.seams([{ z: 0.823, y0: 0.47, y1: 1.27 }, { z: -0.09, y0: 0.47, y1: 1.29 }]);
        ctx.handles([0.35, -0.5], 1.12, COL.black);
        ctx.mirrors(0.78, 1.3, { reach: 0.16, sx: 0.07, sy: 0.2, sz: 0.2, color: COL.black }); // arm into the shoulder
      },
    };
  })();

  // 6b. Scout: the army's jeep, a Mesa with a roll cage, a spare and a matt coat.
  DEFS.scout = Object.assign({}, DEFS.mesa, {
    finish: 'matte',
    details(ctx, d) {
      DEFS.mesa.details(ctx, d);
      const cage = 0x26281f;
      ctx.box('trim', 0, 1.98, -0.9, 1.74, 0.07, 0.07, 0.02, cage, RM.satin);
      ctx.box('trim', 0.84, 1.66, -0.9, 0.07, 0.66, 0.07, 0.02, cage, RM.satin, { mirror: true });
      ctx.box('trim', 0.84, 1.66, -2.45, 0.07, 0.66, 0.07, 0.02, cage, RM.satin, { mirror: true });
      ctx.box('trim', 0.84, 1.98, -1.68, 0.07, 0.07, 1.55, 0.02, cage, RM.satin, { mirror: true });
      ctx.box('trim', 0, 1.3, -2.25, 0.62, 0.62, 0.24, 0.12, 0x151515, RM.rubber);
      // A lamp bar on the cab roof (it used to hang in the air ahead of the windscreen): two feet, four spot lamps.
      const ry = ctx.roofY(0.05, 0);
      ctx.box('trim', 0, ry + 0.085, 0.05, 1.3, 0.045, 0.05, 0.012, cage, RM.satin);
      ctx.box('trim', 0.55, ry + 0.035, 0.05, 0.05, 0.08, 0.06, 0.012, cage, RM.satin, { mirror: true });
      for (const x of [0.17, 0.45, -0.17, -0.45]) {
        ctx.add('trim', cylX(0.065, 0.08, ctx.lod ? 8 : 14, 2).at(x, ry + 0.14, 0.06, -Math.PI / 2), cage, RM.satin);
        ctx.add('lights', cylX(0.054, 0.006, ctx.lod ? 8 : 14, 1).at(x, ry + 0.14, 0.1, -Math.PI / 2), COL.headLens, RM.lens, G.HEAD);
      }
    },
  });

  // 7. Halcyon Cab: the taxi.
  DEFS.cab = Object.assign({}, DEFS.halcyon, {
    wheel: 'silversteel',
    details(ctx) {
      halcyonDetails(ctx);
      ctx.rect('left', -0.02, 0.72, 1.86, 0.062, { part: 'lights', color: 0xffffff, rm: RM.decal, uv: UVR.checker, nu: 8, off: 0.0045, mirror: true });
      const z = -0.55, y = ctx.roofY(z, 0);
      ctx.box('trim', 0, y + 0.02, z, 0.5, 0.03, 0.22, 0.01, COL.black, RM.gloss);
      ctx.box('paint', 0, y + 0.115, z, 0.74, 0.17, 0.2, 0.05, 'body');
      for (const s of [1, -1]) {
        const zz = z + s * 0.101, hw = 0.33, y0 = y + 0.05, y1 = y + 0.18;
        const q = s > 0 ? uvQuad([-hw, y0, zz], [hw, y0, zz], [hw, y1, zz], [-hw, y1, zz], [0, 0, 1]) : uvQuad([hw, y0, zz], [-hw, y0, zz], [-hw, y1, zz], [hw, y1, zz], [0, 0, -1]);
        ctx.lights.add(q, 0xffffff, RM.lens, G.SIGN, UVR.cab, false);
      }
    },
  });

  // 8. Halcyon Interceptor: black-and-white police car.
  DEFS.interceptor = Object.assign({}, DEFS.halcyon, {
    wheel: 'steel', livery: true, siren: 'police',
    details(ctx) {
      halcyonDetails(ctx, { chrome: false, mirrorColor: COL.black });
      policeExtras(ctx, true);
    },
  });
  function policeExtras(ctx, marked) {
    if (marked) {
      ctx.rect('left', 0.02, 0.61, 1.86, 0.64, { part: 'lights', color: 0xffffff, rm: RM.decal, uv: UVR.police, text: true, nu: 6, nv: 3, off: 0.0045, mirror: true });
      ctx.rect('top', 0, -0.6, 1.24, 0.92, { part: 'paint', color: 0xf2f2f0, nu: 4, nv: 4, off: 0.003 });
      lightBar(ctx, -0.42, { w: 1.2 });
      // Push bar.
      for (const x of [0.3, -0.3]) {
        ctx.box('trim', x, 0.52, 2.44, 0.06, 0.46, 0.06, 0.02, COL.black, RM.gloss);
        ctx.box('trim', x, 0.33, 2.3, 0.05, 0.05, 0.26, 0.008, COL.black, RM.gloss); // bracket back under the bumper
      }
      ctx.box('trim', 0, 0.7, 2.46, 0.84, 0.05, 0.05, 0.02, COL.black, RM.gloss);
      ctx.box('trim', 0, 0.4, 2.45, 0.66, 0.05, 0.05, 0.02, COL.black, RM.gloss); // (the lower rail runs post to post)
    }
    // Grille and rear-deck strobes.
    for (const [x, g, c] of [[0.2, G.RED, 0x5a0a0a], [-0.2, G.BLUE, 0x0a1450]]) {
      ctx.rect('front', x, 0.6, 0.12, 0.035, { part: 'lights', round: 0.5, color: c, rm: RM.lens, light: g, nu: 2, off: 0.012 });
      ctx.rect('front', x * 3.2, 0.35, 0.07, 0.03, { part: 'lights', round: 0.5, color: c, rm: RM.lens, light: g, nu: 2, off: 0.008 });
    }
    if (!marked) {
      const rw = DEFS.halcyon.glass.rw;
      const z = lerp(rw[0][0], rw[1][0], 0.12), y = lerp(rw[0][1], rw[1][1], 0.12);
      for (const [x, g, c] of [[0.3, G.RED, 0x3a0808], [-0.3, G.BLUE, 0x08103a]]) {
        const h = ctx.surf.cast(x, y + 2, z, 0, -1, 0);
        if (h) ctx.box('lights', x, h.p.y - 0.005, h.p.z + 0.01, 0.34, 0.035, 0.05, 0.012, c, RM.lens, { light: g });
      }
      ctx.anchors.siren = new THREE.Vector3(0, 1.3, -1.1);
    }
  }

  // 9. Zephyr RS: wedge hypercar with scissor-door lines and a big wing.
  (function () {
    const gh = greenhouse({ zb: 0.72, yb: 0.78, top: [-0.35, 1.06], mid: [-0.65, 1.08, 0.3], rear: [-0.95, 1.05], base: [-2.0, 0.93], bot: 0.66, r: [0.02, 0.35, 0.4, 0.2] });
    DEFS.zephyr = {
      L: 4.6, W: 2.04, H: 1.1, fo: 1.02, ro: 0.98, R: 0.35, tyreW: 0.26, tyreWR: 0.34, sill: 0.11, archGap: 0.035, wheel: 'split',
      body: [
        // A sharp wedge: flat-topped wings stand over the front wheels (11 cm of metal over the arch) and
        // drop to the windscreen base; the dip cuts the bonnet down between them.
        [2.18, 0.13, 0.02], [2.31, 0.19, 0.03], [2.28, 0.29, 0.05], [1.8, 0.76, 0.12], [1.0, 0.9, 0.2], [0.74, 0.79, 0.06],
        [-0.4, 0.86, 0.3], [-1.32, 0.96, 0.3], [-2.1, 0.96, 0.06], [-2.3, 0.9, 0.05], [-2.3, 0.4, 0.05], [-2.2, 0.16, 0.03], [-2.05, 0.12, 0.02],
      ],
      bevel: 0.045,
      // Full width over both axles (the tyres stay inside the body).
      plan: [[-2.3, 0.92], [-1.9, 0.99], [-1.32, 1.0], [-0.85, 0.985], [-0.45, 0.9], [0.4, 0.9], [0.7, 0.955], [1.28, 0.96], [1.7, 0.95], [2.0, 0.86], [2.3, 0.72]],
      nose: 0.2, tail: 0.06, endLen: 0.7, tumble: [0.68, 1.05, 0.14],
      dip: [[0.85, 2.1, 0.3, 0.2, 0.3]],
      cabin: { pts: gh.pts, width: 1.3, bevel: 0.08, tumble: 0.2, y0: 0.78, y1: 1.08, crown: 0.03, wf: [0.14, -0.35, 0.72], wr: [0.1, -0.95, -2.0] },
      glass: { ws: gh.ws, wsT: [0.33, 0.9], rw: gh.rw, rwT: [0.05, 0.34], aw: 0.08, side: [{ f: 'A', r: -0.62, b: 0.915, t: 1.0 }] }, // (foot and belt above the shoulder, 0.83-0.88)
      seatZ: -0.4,
      seatX: 0.3, // (seats in from the tucked-in canopy sides)
      details(ctx) {
        // Slim square-cut lamps on the wing fronts, a wide mouth, a splitter that follows the nose.
        ctx.headlight('front', 0.64, 0.5, 0.36, 0.06, { round: 0.25, skew: 0.7, taper: -0.2, pods: 3, podDy: 0.002, drl: { dy: -0.04, h: 0.01, w: 0.95 } });
        ctx.rect('front', 0, 0.235, 1.1, 0.06, { round: 0.3, color: COL.grille, rm: RM.dark, nu: 16, nv: 3, off: 0.006 });
        if (!ctx.lod) for (const dy of [-0.012, 0.012]) ctx.rect('front', 0, 0.235 + dy, 1.06, 0.008, { round: 0.3, color: 0x2a2c30, rm: RM.satin, nu: 16, off: 0.009 });
        outlineBlade(ctx, 'front', 0.13, 0.8, 0.04, 0.2, 0.016, 0x101113, RM.satin);
        // Two slatted vents on the bonnet.
        for (const x of [0.2, -0.2]) {
          ctx.rect('top', x, 1.5, 0.24, 0.3, { round: 0.4, color: 0x1a1b1e, rm: RM.dark, nu: 3, nv: 4, off: 0.003 });
          if (!ctx.lod) for (let k = 0; k < 5; k++) ctx.rect('top', x, 1.39 + k * 0.055, 0.22, 0.012, { round: 0.3, color: 0x2c2e32, rm: RM.satin, nu: 3, off: 0.0055 });
        }
        // A scoop over the door's tail into the engine bay, then the rear wing's air.
        ctx.rect('left', -0.76, 0.5, 0.26, 0.18, { round: 0.4, skew: -0.45, color: 0x1a1b1e, rm: RM.dark, nu: 8, nv: 4, off: 0.006, mirror: true });
        if (!ctx.lod) for (const dy of [-0.04, 0.0, 0.04]) ctx.rect('left', -0.76 - dy * 0.45, 0.5 + dy, 0.23, 0.01, { round: 0.3, color: 0x2c2e32, rm: RM.satin, nu: 8, off: 0.009, mirror: true });
        ctx.rect('left', -0.02, 0.17, 1.7, 0.06, { round: 0.4, color: 0x101113, rm: RM.satin, nu: 10, off: 0.003, thick: 0.012, mirror: true });
        // The door shut lines, where the real (scissor) door is cut (doorShape).
        ctx.seams([{ z: 0.174, y0: 0.21, y1: 0.8 }, { z: -0.66, y0: 0.21, y1: 0.87 }]);
        ctx.mirrors(0.52, 0.74, { reach: 0.035, sx: 0.085, sy: 0.07, sz: 0.15 }); // arm on the wing top
        ctx.rect('rear', 0, 0.8, 1.7, 0.03, { part: 'lights', round: 0.6, color: COL.tailLens, rm: RM.tail, light: G.TAIL, nu: 10, off: 0.005 });
        ctx.rect('rear', 0.4, 0.76, 0.12, 0.025, { part: 'lights', round: 0.6, color: COL.reverse, rm: RM.lens, light: G.REVERSE, nu: 2, off: 0.005, mirror: true });
        ctx.rect('rear', 0, 0.28, 1.64, 0.24, { round: 0.4, color: COL.grille, rm: RM.dark, nu: 12, nv: 4, off: 0.004 });
        ctx.rect('rear', 0, 0.6, 1.2, 0.16, { round: 0.5, color: 0x0c0d0e, rm: RM.dark, nu: 10, nv: 2, off: 0.004 });
        if (!ctx.lod) for (const x of [0.25, 0.5]) ctx.rect('rear', x, 0.28, 0.016, 0.2, { color: 0x1a1b1d, rm: RM.satin, nu: 1, nv: 2, off: 0.004, thick: 0.016, mirror: true });
        ctx.plate('rear', 0.44, { w: 0.4, h: 0.1 });
        ctx.exhaust([-0.09, 0.09], 0.6, 0.05, { color: 0x3a3632 });
        // The big wing in the body colour, on black stalks.
        wing(ctx, -2.02, 1.3, 1.92, 0.36, { tilt: -0.16, plateH: 0.22, color: 'body' });
      },
    };
  })();

  // 10. Tern: mid-size SUV with roof rails.
  (function () {
    const gh = greenhouse({ zb: 0.82, yb: 1.1, top: [0.02, 1.66], mid: [-1.0, 1.7, 0.5], rear: [-2.12, 1.66], base: [-2.3, 1.16], bot: 1.02, r: [0.03, 0.2, 0.14, 0.06], baseOut: 0.03 });
    DEFS.tern = {
      L: 4.75, W: 1.92, H: 1.76, fo: 0.95, ro: 1.0, R: 0.37, tyreW: 0.24, sill: 0.33, archGap: 0.07, wheel: 'alloy',
      body: [
        [2.3, 0.36, 0.03], [2.375, 0.52, 0.08], [2.36, 0.82, 0.1], [2.24, 0.98, 0.14], [1.4, 1.06, 0.35], [0.82, 1.1, 0.08],
        [-1.9, 1.14, 0.08], [-2.3, 1.13, 0.08], [-2.375, 1.0, 0.08], [-2.375, 0.55, 0.1], [-2.3, 0.37, 0.04],
      ],
      bevel: 0.07,
      plan: [[-2.375, 0.94], [-1.9, 0.99], [1.5, 1.0], [2.0, 0.965], [2.375, 0.9]],
      nose: 0.1, tail: 0.06, endLen: 0.5, tumble: [0.8, 1.14, 0.06],
      cabin: { pts: gh.pts, width: 1.76, bevel: 0.07, tumble: 0.12, y0: 1.1, y1: 1.7, crown: 0.02, wf: [0.07, 0.02, 0.82], wr: [0.06, -2.12, -2.3], plan: [[-2.34, 0.94], [-1.95, 1.0]] },
      glass: { ws: gh.ws, rw: gh.rw, rwT: [0.08, 0.85], aw: 0.1, cw: 0.13, side: [{ f: 'A', r: -0.28, b: 1.16, t: 1.6 }, { f: -0.36, r: -1.28, b: 1.16, t: 1.6 }, { f: -1.36, r: 'C', b: 1.16, t: 1.58 }] },
      seatZ: 0.15,
      details(ctx) {
        ctx.headlight('front', 0.64, 0.93, 0.4, 0.1, { round: 0.4, skew: -0.3, taper: -0.15, pods: 2, drl: { dy: -0.042, h: 0.013, w: 0.9 } });
        ctx.grille(0.79, 0.92, 0.24, { surround: 0x6d7075, bars: 3, round: 0.3, barColor: 0x2c2e31 });
        ctx.rect('front', 0, 0.47, 0.9, 0.1, { round: 0.4, color: 0xa8acb0, rm: RM.satin, nu: 5, off: 0.004, thick: 0.01 });
        ctx.rect('front', 0, 0.58, 1.8, 0.1, { round: 0.4, color: COL.plastic, rm: RM.plastic, nu: 8, off: 0.003 });
        ctx.plate('front', 0.64, { off: 0.012 });
        ctx.taillight('rear', 0.66, 1.0, 0.34, 0.13, { round: 0.3, skew: 0.2, rev: { dx: -0.1, dy: -0.03, w: 0.1, h: 0.04 }, line: 0.035 });
        ctx.plate('rear', 0.8);
        ctx.rect('rear', 0, 0.48, 1.74, 0.18, { round: 0.4, color: COL.plastic, rm: RM.plastic, nu: 8, off: 0.003, thick: 0.012 });
        ctx.rect('rear', 0, 0.44, 0.8, 0.06, { round: 0.4, color: 0xa8acb0, rm: RM.satin, nu: 4, off: 0.006 });
        ctx.exhaust([-0.6], 0.4, 0.04);
        flares(ctx, 2.375 - 0.95, 0.44, 0.37, 0.06);
        flares(ctx, -2.375 + 1.0, 0.44, 0.37, 0.06);
        ctx.rect('left', 0.02, 0.42, 1.55, 0.14, { round: 0.3, color: COL.plastic, rm: RM.plastic, nu: 6, off: 0.003, thick: 0.01, mirror: true });
        ctx.seams([{ z: 0.93, y0: 0.4, y1: 1.1 }, { z: -0.32, y0: 0.36, y1: 1.14 }, { z: -1.06, y0: 0.82, y1: 1.14, lean: 0.03 }]);
        ctx.handles([0.35, -0.72], 1.0);
        ctx.mirrors(0.72, 1.03, { reach: 0.12, sy: 0.12, sz: 0.19 }); // arm into the shoulder
        // Roof rails.
        for (const x of [0.62]) {
          const y = ctx.roofY(-1.0, x);
          ctx.box('trim', x, y + 0.055, -1.0, 0.04, 0.03, 2.0, 0.012, 0xb4b8bc, RM.alloy, { mirror: true });
          for (const z of [-0.08, -1.92]) {
            const yy = ctx.roofY(z, x);
            ctx.box('trim', x, (yy + y + 0.05) / 2, z, 0.05, y + 0.06 - yy, 0.08, 0.012, COL.plastic, RM.plastic, { mirror: true });
          }
        }
      },
    };
  })();

  // 11. Sovereign: long luxury saloon with chrome everywhere.
  WHEEL_STYLES.lux = { spokes: 10, pair: 0, w0: 0.028, w1: 0.045, col: 0xdfe2e5, rm: RM.chrome, lip: 0xdfe2e5, dish: 0.04 };
  (function () {
    const gh = greenhouse({ zb: 1.0, yb: 0.98, top: [0.1, 1.47], mid: [-0.7, 1.5, 0.5], rear: [-1.35, 1.47], base: [-2.0, 1.04], bot: 0.88, r: [0.03, 0.22, 0.24, 0.05] });
    DEFS.sovereign = {
      L: 5.6, W: 1.95, H: 1.52, fo: 1.0, ro: 1.15, R: 0.36, tyreW: 0.245, sill: 0.22, archGap: 0.06, wheel: 'lux',
      finishFor: (hex) => (new THREE.Color(hex).r > 0.6 ? 'pearl' : ''),
      body: [
        [2.72, 0.26, 0.04], [2.8, 0.42, 0.08], [2.8, 0.7, 0.08], [2.7, 0.84, 0.1], [1.7, 0.94, 0.5], [1.0, 0.98, 0.1],
        [-1.4, 1.0, 0.4], [-2.0, 1.03, 0.2], [-2.68, 1.02, 0.1], [-2.8, 0.92, 0.08], [-2.8, 0.55, 0.08], [-2.74, 0.3, 0.05], [-2.64, 0.25, 0.03],
      ],
      bevel: 0.06,
      plan: [[-2.8, 0.93], [-2.3, 0.985], [-1.6, 1.0], [1.8, 1.0], [2.4, 0.975], [2.8, 0.92]],
      nose: 0.06, tail: 0.06, endLen: 0.5, tumble: [0.66, 1.03, 0.06],
      cabin: { pts: gh.pts, width: 1.7, bevel: 0.07, tumble: 0.14, y0: 0.98, y1: 1.5, crown: 0.02, wf: [0.07, 0.1, 1.0], wr: [0.05, -1.35, -2.0] },
      glass: { ws: gh.ws, rw: gh.rw, aw: 0.1, cw: 0.2, beltColor: COL.chrome, side: [{ f: 'A', r: -0.26, b: 1.04, t: 1.41 }, { f: -0.34, r: -1.18, b: 1.04, t: 1.41 }, { f: -1.26, r: 'C', b: 1.04, t: 1.4 }] },
      seatZ: 0.35,
      details(ctx) {
        ctx.grille(0.64, 0.5, 0.26, { surround: COL.chrome, vbars: 7, bars: 0, round: 0.12 });
        ctx.box('trim', 0, ctx.roofY(2.62, 0) + 0.03, 2.62, 0.02, 0.06, 0.07, 0.006, COL.chrome, RM.chrome, { lod0: true });
        ctx.headlight('front', 0.66, 0.7, 0.36, 0.1, { round: 0.4, taper: 0.1, pods: 2, bezel: COL.chrome, drl: { dy: -0.04, h: 0.012, w: 0.86 } });
        ctx.rect('front', 0, 0.37, 1.5, 0.12, { round: 0.5, color: COL.grille, rm: RM.dark, nu: 6, off: 0.003 });
        ctx.rect('front', 0, 0.44, 1.56, 0.02, { color: COL.chrome, rm: RM.chrome, nu: 6, off: 0.005 });
        ctx.plate('front', 0.34, { off: 0.012 });
        ctx.taillight('rear', 0.64, 0.86, 0.42, 0.1, { round: 0.3, bezel: COL.chrome, rev: { dx: -0.14, w: 0.1, h: 0.04 }, line: 0.025 });
        ctx.rect('rear', 0, 0.87, 0.84, 0.035, { round: 0.3, color: COL.chrome, rm: RM.chrome, nu: 5, off: 0.004 });
        ctx.plate('rear', 0.64);
        ctx.rect('rear', 0, 0.36, 1.6, 0.12, { round: 0.5, color: COL.plastic, rm: RM.plastic, nu: 6, off: 0.003 });
        ctx.rect('rear', 0, 0.43, 1.6, 0.02, { color: COL.chrome, rm: RM.chrome, nu: 6, off: 0.005 });
        ctx.exhaust([0.55, -0.55], 0.3, 0.04);
        ctx.seams([{ z: 1.33, y0: 0.26, y1: 0.98 }, { z: -0.3, y0: 0.25, y1: 1.0 }, { z: -1.22, y0: 0.62, y1: 1.02, lean: 0.03 }]);
        ctx.handles([0.55, -0.95], 0.84);
        ctx.rect('left', 0, 0.36, 4.2, 0.025, { color: COL.chrome, rm: RM.chrome, nu: 10, off: 0.003, mirror: true });
        ctx.mirrors(0.92, 0.91, { color: 'body', sz: 0.19 }); // arm into the shoulder
      },
    };
  })();

  // 12. Bulwark: armoured cash-in-transit truck.
  DEFS.bulwark = {
    L: 6.0, W: 2.3, H: 2.7, fo: 1.1, ro: 1.25, R: 0.46, tyreW: 0.3, sill: 0.45, archGap: 0.07, wheel: 'truck',
    body: [
      [2.9, 0.45, 0.03], [3.0, 0.6, 0.04], [3.0, 1.2, 0.06], [2.9, 1.34, 0.08], [2.2, 1.42, 0.1], [1.95, 1.46, 0.04],
      [1.55, 2.25, 0.12], [0.9, 2.3, 0.06], [0.85, 2.3], [0.8, 2.66, 0.05], [-2.92, 2.66, 0.06], [-3.0, 2.58, 0.05],
      [-3.0, 0.62, 0.04], [-2.92, 0.47, 0.03],
    ],
    bevel: 0.05,
    plan: [[-3.0, 1.0], [2.2, 1.0], [3.0, 0.94]],
    nose: 0.05, tail: 0, endLen: 0.5, tumble: [1.6, 2.66, 0.04],
    glass: { ws: [[1.95, 1.46], [1.55, 2.25]], wsT: [0.1, 0.85], inset: 0.12, aw: 0.12, side: [{ f: 'A', r: 1.05, b: 1.62, t: 2.12 }] },
    seatZ: 1.3,
    details(ctx) {
      ctx.grille(1.05, 1.3, 0.35, { bars: 4, barColor: 0x3a3c3f, round: 0.1 });
      ctx.headlight('front', 0.84, 1.05, 0.26, 0.2, { round: 0.2, pods: 1 });
      ctx.box('trim', 0, 0.62, 3.03, 2.14, 0.26, 0.2, 0.03, 0x1c1d1f, RM.satin);
      ctx.plate('front', 0.62, { off: 0.11 });
      ctx.taillight('rear', 1.02, 1.1, 0.12, 0.4, { round: 0.2, rev: { dy: -0.14, w: 0.09, h: 0.07 } });
      ctx.box('trim', 0, 0.6, -3.03, 2.3, 0.24, 0.18, 0.03, 0x1c1d1f, RM.satin);
      ctx.plate('rear', 0.95);
      ctx.rect('rear', 0, 1.7, 0.01, 1.7, { color: 0x050505, rm: RM.plastic, nu: 1, nv: 3, off: 0.003, lod0: true });
      for (const x of [0.4, -0.4]) ctx.rect('rear', x, 2.1, 0.24, 0.14, { round: 0.2, color: COL.glass, rm: RM.glass, nu: 1, off: 0.004 });
      for (const y of [1.1, 2.3]) for (const x of [1.02, -1.02]) ctx.box('trim', x, y, -3.02, 0.06, 0.16, 0.04, 0.01, 0x505356, RM.metal, { lod0: true });
      // Armour plate lines, gun-port windows, a side hatch, the company band.
      ctx.seams([
        { z0: -2.95, z1: 0.75, y: 1.3 }, { z0: -2.95, z1: 0.75, y: 2.4 }, { z: -0.6, y0: 1.3, y1: 2.4 }, { z: -1.9, y0: 1.3, y1: 2.4 },
        { z: 1.05, y0: 0.9, y1: 2.2 }, { z: 0.72, y0: 0.6, y1: 2.6 },
      ]);
      for (const z of [0.0, -2.4]) ctx.rect('left', z, 2.12, 0.34, 0.12, { round: 0.2, color: COL.glass, rm: RM.glass, nu: 1, off: 0.004, mirror: true });
      ctx.rect('left', -1.25, 1.84, 1.1, 0.72, { part: 'lights', color: 0xffffff, rm: RM.decal, uv: UVR.cash, text: true, nu: 4, nv: 2, off: 0.0045, mirror: true });
      ctx.handles([0.9], 1.4, COL.black);
      ctx.box('trim', 1.12, 0.5, -0.4, 0.14, 0.04, 1.6, 0.012, COL.plastic, RM.plastic, { mirror: true });
      ctx.mirrors(1.7, 1.72, { reach: 0.18, sx: 0.07, sy: 0.26, sz: 0.22, color: COL.black });
      for (const x of [1.0, -1.0]) {
        const y = ctx.roofY(0.6, x);
        ctx.box('lights', x, y + 0.04, 0.62, 0.12, 0.07, 0.07, 0.02, COL.amber, RM.lens, { light: G.AMBER });
      }
      ctx.exhaust([-0.8], 0.5, 0.05, { color: 0x505050 });
    },
  };

  // 13. Hauler: box truck (cab plus a cargo box on a chassis).
  DEFS.hauler = {
    L: 6.8, W: 2.3, H: 3.2, fo: 1.15, ro: 1.6, R: 0.47, tyreW: 0.28, tyreWR: 0.34, sill: 0.48, archGap: 0.07, wheel: 'silversteel', livery: true, noRearArch: true,
    body: [
      [3.3, 0.5, 0.03], [3.4, 0.64, 0.05], [3.4, 1.28, 0.08], [3.3, 1.44, 0.1], [2.85, 1.52, 0.1], [2.62, 1.56, 0.04],
      [2.25, 2.55, 0.18], [1.4, 2.66, 0.12], [1.05, 2.64, 0.06], [1.0, 2.5], [1.0, 0.55], [1.1, 0.5, 0.02],
    ],
    bevel: 0.07,
    plan: [[1.0, 1.0], [2.8, 1.0], [3.4, 0.95]],
    nose: 0.06, tail: 0, endLen: 0.5, tumble: [1.7, 2.66, 0.05],
    glass: { ws: [[2.62, 1.56], [2.25, 2.55]], wsT: [0.08, 0.86], inset: 0.1, aw: 0.1, side: [{ f: 'A', r: 1.35, b: 1.8, t: 2.45 }] },
    seatZ: 1.9,
    extraBodies(q, lod) {
      return [{ md: roundBox(2.36, 2.1, 4.36, 0.05, lod).at(0, 2.11, -1.2), color: 0xefefeb }];
    },
    details(ctx) {
      ctx.grille(1.05, 1.4, 0.4, { bars: 4, barColor: 0x3a3c3f, round: 0.1 });
      ctx.headlight('front', 0.85, 1.02, 0.3, 0.2, { round: 0.25, pods: 1, drl: { dy: -0.085, h: 0.014 } });
      ctx.box('trim', 0, 0.66, 3.44, 2.3, 0.26, 0.16, 0.03, 0x2a2b2d, RM.satin);
      ctx.plate('front', 0.66, { off: 0.1 });
      ctx.seams([{ z: 2.0, y0: 0.9, y1: 2.5 }, { z: 1.1, y0: 0.62, y1: 2.5 }]);
      ctx.handles([1.3], 1.55, COL.black);
      ctx.mirrors(2.4, 1.95, { reach: 0.2, sx: 0.07, sy: 0.28, sz: 0.22, color: COL.black });
      // Chassis, fuel tank, rear mudguards and bumper.
      ctx.box('trim', 0, 0.8, -1.3, 1.0, 0.18, 4.2, 0.02, 0x161718, RM.satin);
      // The fuel tank hangs against the chassis rail on two straps (it used to float 12 cm off it).
      ctx.box('trim', 0.69, 0.8, -0.2, 0.38, 0.34, 0.8, 0.12, 0x9ea1a4, RM.alloy, { lod0: true });
      if (!ctx.lod) for (const z of [-0.45, 0.05]) ctx.box('trim', 0.66, 0.8, z, 0.36, 0.37, 0.05, 0.01, 0x161718, RM.satin);
      ctx.box('trim', 1.0, 1.04, -1.8, 0.4, 0.04, 1.1, 0.015, COL.plastic, RM.plastic, { mirror: true });
      // A deep rear bumper carries the lamps (they stood 8 cm above the old one, beside nothing).
      ctx.box('trim', 0, 0.68, -3.32, 2.2, 0.2, 0.12, 0.02, 0x2a2b2d, RM.satin);
      for (const x of [0.95, -0.95]) {
        ctx.box('lights', x, 0.69, -3.385, 0.24, 0.1, 0.05, 0.015, COL.tailLens, RM.tail, { light: G.TAIL });
        ctx.box('lights', x * 0.78, 0.69, -3.385, 0.08, 0.08, 0.05, 0.015, COL.reverse, RM.lens, { light: G.REVERSE });
      }
      ctx.anchors.taillights.push(new THREE.Vector3(0.95, 0.69, -3.42), new THREE.Vector3(-0.95, 0.69, -3.42));
      ctx.plate('rear', 1.3, { w: 0.42 });
      // Box: roll-up door with slats, a colour band, side markers.
      ctx.rect('rear', 0, 2.0, 2.06, 1.8, { color: 0xd4d6d6, rm: RM.satin, nu: 2, nv: 2, off: 0.004 });
      if (!ctx.lod) for (let k = 1; k < 9; k++) ctx.rect('rear', 0, 1.1 + k * 0.2, 2.04, 0.008, { color: 0x8a8d90, rm: RM.satin, nu: 2, off: 0.006 });
      ctx.rect('left', -1.2, 1.35, 4.2, 0.16, { part: 'paint', color: 'body', nu: 8, off: 0.003, mirror: true });
      for (const z of [0.6, -1.2, -3.0]) ctx.rect('left', z, 1.14, 0.08, 0.04, { part: 'lights', color: COL.amber, rm: RM.lens, light: G.AMBER, nu: 1, off: 0.004, mirror: true, lod0: true });
      ctx.exhaust([-0.9], 0.55, 0.05, { color: 0x505050 });
    },
  };

  // 14. Medic One: ambulance on the Porter body.
  DEFS.medic = Object.assign({}, DEFS.porter, { medic: true, siren: 'medic', wheel: 'silversteel' });

  // 15. Drifter S: tuned rear-drive coupe with a lip kit, a wing and stance.
  (function () {
    const gh = greenhouse({ zb: 0.72, yb: 0.82, top: [-0.2, 1.27], mid: [-0.6, 1.3, 0.3], rear: [-1.0, 1.26], base: [-1.62, 0.9], bot: 0.74, r: [0.03, 0.2, 0.25, 0.06] });
    DEFS.drifter = {
      L: 4.3, W: 1.8, H: 1.3, fo: 0.9, ro: 0.9, R: 0.32, tyreW: 0.235, tyreWR: 0.255, sill: 0.13, archGap: 0.035, inset: 0.004, wheel: 'mesh',
      body: [
        [2.05, 0.15, 0.03], [2.15, 0.3, 0.06], [2.14, 0.5, 0.08], [2.02, 0.64, 0.12], [1.3, 0.76, 0.35], [0.72, 0.82, 0.08],
        [-0.9, 0.86, 0.4], [-1.6, 0.9, 0.15], [-2.05, 0.9, 0.08], [-2.15, 0.8, 0.06], [-2.15, 0.45, 0.08], [-2.08, 0.2, 0.04], [-1.98, 0.15, 0.02],
      ],
      bevel: 0.055,
      plan: [[-2.15, 0.9], [-1.7, 0.99], [-1.25, 1.0], [0.0, 0.965], [1.25, 1.0], [1.8, 0.95], [2.15, 0.85]],
      nose: 0.1, tail: 0.08, endLen: 0.5, tumble: [0.55, 0.9, 0.08],
      cabin: { pts: gh.pts, width: 1.5, bevel: 0.07, tumble: 0.16, y0: 0.82, y1: 1.3, crown: 0.02, wf: [0.07, -0.2, 0.72], wr: [0.05, -1.0, -1.62] },
      glass: { ws: gh.ws, wsT: [0.13, 0.9], rw: gh.rw, aw: 0.09, cw: 0.22, side: [{ f: 'A', r: -0.55, b: 0.88, t: 1.22 }, { f: -0.62, r: 'C', b: 0.89, t: 1.2 }] },
      seatZ: -0.2,
      details(ctx) {
        ctx.headlight('front', 0.58, 0.575, 0.4, 0.07, { round: 0.5, skew: 0.3, taper: -0.2, pods: 2, drl: { dy: -0.03, h: 0.01, w: 0.9 } });
        ctx.rect('front', 0, 0.31, 1.26, 0.15, { round: 0.5, taper: 0.1, color: COL.grille, rm: RM.dark, nu: 16, nv: 3, off: 0.006 });
        if (!ctx.lod) for (const dy of [-0.035, 0.0, 0.035]) ctx.rect('front', 0, 0.31 + dy, 1.12 + dy * 1.2, 0.01, { round: 0.3, color: 0x2a2c30, rm: RM.satin, nu: 16, off: 0.009 });
        ctx.rect('front', 0, 0.165, 1.74, 0.04, { round: 0.3, color: 0x0d0e0f, rm: RM.satin, nu: 12, off: 0.003, thick: 0.018 });
        // A red tow strap loop bolted to the bumper (its back half inside the bumper).
        const hook = ctx.hit('front', -0.5, 0.215);
        if (hook) ctx.box('trim', -0.5, 0.215, hook.p.z + 0.012, 0.06, 0.03, 0.06, 0.01, 0xd01818, RM.gloss, { lod0: true });
        ctx.plate('front', 0.44, { w: 0.4, h: 0.1 });
        ctx.rect('left', 0, 0.19, 1.74, 0.075, { round: 0.3, color: 0x0d0e0f, rm: RM.satin, nu: 10, off: 0.003, thick: 0.022, mirror: true });
        ctx.seams([{ z: 0.567, y0: 0.22, y1: 0.83 }, { z: -0.59, y0: 0.24, y1: 0.85 }]); // where doorShape cuts the door
        ctx.handles([-0.55], 0.74, COL.black);
        ctx.mirrors(0.55, 0.81, { reach: -0.05, sx: 0.085, sy: 0.075, sz: 0.15 }); // the housing over the wide shoulder's edge, so the arm is short
        for (const x of [0.66, 0.45]) ctx.taillight('rear', x, 0.76, 0.14, 0.14, { round: 1, bezel: COL.black, rev: x < 0.5 ? { w: 0.05, h: 0.05, round: 1 } : null });
        ctx.rect('rear', 0, 0.3, 1.5, 0.2, { round: 0.4, color: 0x0d0e0f, rm: RM.satin, nu: 12, nv: 3, off: 0.004, thick: 0.012 });
        ctx.plate('rear', 0.56, { w: 0.4, h: 0.1 });
        ctx.exhaust([-0.55], 0.27, 0.058, { color: 0x6b5a48 });
        wing(ctx, -1.96, 1.12, 1.62, 0.26, { tilt: -0.14, plateH: 0.15 });
      },
    };
  })();

  // 16. Duchess: 70s convertible land yacht, top down, candy paint, whitewalls.
  DEFS.lowrider = {
    L: 5.7, W: 2.02, H: 1.26, fo: 1.2, ro: 1.3, R: 0.34, tyreW: 0.21, sill: 0.18, archGap: 0.07, wheel: 'wire', whitewall: true, finish: 'candy',
    openGlass: true, // the windshield is see-through glass (no cabin, no openings to cut)
    openDoor: { top: 0.95, floor: 0.62 }, // the doors' top edge; an open door shows the modelled cockpit (tub only under its floor)
    body: [
      [2.76, 0.24, 0.03], [2.85, 0.34, 0.04], [2.86, 0.66, 0.05], [2.8, 0.78, 0.06], [1.8, 0.85, 0.6], [0.6, 0.9, 0.04],
      [0.5, 0.9], [0.48, 0.6], [-1.15, 0.6], [-1.17, 0.91], [-2.5, 0.93, 0.3], [-2.8, 0.9, 0.06], [-2.86, 0.8, 0.05],
      [-2.86, 0.4, 0.05], [-2.76, 0.24, 0.03],
    ],
    bevel: 0.05,
    plan: [[-2.86, 0.94], [-2.3, 0.995], [-1.6, 1.0], [1.8, 1.0], [2.4, 0.975], [2.86, 0.93]],
    nose: 0.05, tail: 0.05, endLen: 0.4,
    seatZ: -0.05,
    extraBodies(q, lod) {
      // Door tops beside the open cockpit.
      const x = 1.01 - 0.045;
      return [
        { md: roundBox(0.09, 0.33, 1.7, 0.035, lod).at(x, 0.745, -0.33) },
        { md: roundBox(0.09, 0.33, 1.7, 0.035, lod).at(-x, 0.745, -0.33) },
      ];
    },
    details(ctx) {
      // The grille between the lamps (its frame stood over the inner lamps), the lamps inside the corners.
      fineGrille(ctx, 0.56, 1.02, 0.2, { surround: COL.chrome, vbars: 8, round: 0.08 });
      for (const x of [0.62, 0.8]) ctx.headlight('front', x, 0.58, 0.16, 0.14, { round: 0.3, bezel: COL.chrome, pods: 0 });
      // Chrome bumpers that wrap round the rounded ends (straight bars stood out past them).
      outlineBlade(ctx, 'front', 0.34, 0.95, 0.06, 0.03, 0.14, COL.chrome, RM.chrome, 0.34);
      ctx.plate('front', 0.34, { off: 0.06 });
      ctx.taillight('rear', 0.52, 0.62, 0.7, 0.1, { round: 0.1, bezel: COL.chrome, rev: { dx: -0.3, w: 0.08, h: 0.06 } });
      outlineBlade(ctx, 'rear', 0.36, 0.95, 0.06, 0.03, 0.14, COL.chrome, RM.chrome, 0.36);
      ctx.plate('rear', 0.5);
      ctx.exhaust([-0.6], 0.24, 0.04);
      ctx.rect('left', -0.1, 0.62, 4.9, 0.028, { color: COL.chrome, rm: RM.chrome, nu: 12, off: 0.003, mirror: true });
      // The door shut lines where the real door is cut (doorShape: an open car's door).
      ctx.seams([{ z: 0.85, y0: 0.26, y1: 0.89 }, { z: -0.45, y0: 0.26, y1: 0.9 }]);
      ctx.handles([-0.9], 0.8);
      ctx.box('trim', 0, ctx.roofY(2.7, 0) + 0.035, 2.72, 0.03, 0.06, 0.1, 0.01, COL.chrome, RM.chrome, { lod0: true });
      // Open cockpit: carpet, benches, dash, wheel, windshield, folded top.
      const seat = 0xe9dcc4, carpet = 0x2a0d12;
      ctx.box('trim', 0, 0.605, -0.33, 1.84, 0.012, 1.62, 0.004, carpet, RM.rubber);
      for (const [z, back] of [[-0.02, -0.26], [-0.8, -1.05]]) {
        ctx.box('trim', 0, 0.68, z, 1.8, 0.16, 0.5, 0.06, seat, [0.55, 0], {});
        ctx.box('trim', 0, 0.87, back, 1.8, 0.4, 0.13, 0.06, seat, [0.55, 0], { rx: 0.14 });
      }
      ctx.box('trim', 0, 0.86, 0.4, 1.84, 0.13, 0.22, 0.04, 0x1a0a0c, RM.plastic);
      if (!ctx.lod) {
        const ring = fromGeometry(new THREE.TorusGeometry(0.18, 0.016, 6, 18)).at(0.42, 0.97, 0.22, 0, -0.45);
        ctx.add('trim', ring, COL.chrome, RM.chrome);
      }
      const th = -0.62, h = 0.44, zb = 0.5, yb = 0.9;
      const cy = yb + (h / 2) * Math.cos(th), cz = zb + (h / 2) * Math.sin(th);
      ctx.box('glass', 0, cy, cz, 1.64, h, 0.012, 0.004, COL.glass, RM.glass, { rx: th }); // see-through (d.openGlass)
      ctx.box('trim', 0, yb + h * Math.cos(th), zb + h * Math.sin(th), 1.7, 0.028, 0.03, 0.01, COL.chrome, RM.chrome, { rx: th });
      ctx.box('trim', 0.84, cy, cz, 0.028, h + 0.02, 0.03, 0.01, COL.chrome, RM.chrome, { rx: th, mirror: true });
      ctx.box('trim', 0, 0.98, -1.28, 1.76, 0.12, 0.3, 0.05, 0xd8ccb2, [0.7, 0]);
      ctx.mirrors(0.62, 0.84, { color: COL.chrome, sx: 0.07, sy: 0.06, sz: 0.11, reach: 0.04 }); // on the door top
    },
  };

  // 17. Pipit Rustbucket: an old beaten-up compact.
  DEFS.beater = Object.assign({}, DEFS.pipit, {
    livery: true, beater: true, finish: 'matte', wheel: 'rusty',
    dents: [[0.86, 0.62, -1.55, 0.34, 0.06], [0.3, 0.55, 1.93, 0.3, 0.05]],
  });

  // 18. Halcyon Detective: unmarked police sedan with hidden strobes.
  DEFS.unmarked = Object.assign({}, DEFS.halcyon, {
    wheel: 'steel', siren: 'police',
    details(ctx) {
      halcyonDetails(ctx, { chrome: false });
      policeExtras(ctx, false);
      if (!ctx.lod) {
        const h = ctx.hit('left', 0.66, 1.0);
        if (h) ctx.add('trim', cylX(0.05, 0.12, 10, 1).at(h.p.x + 0.07, 1.06, 0.62, Math.PI / 2), COL.chrome, RM.chrome);
        const t = ctx.hit('top', -0.5, -2.0);
        if (t) ctx.box('trim', -0.5, t.p.y + 0.12, -2.0, 0.008, 0.25, 0.008, 0.003, COL.black, RM.plastic);
      }
    },
  });

  // 19. Sovereign Stretch: the Sovereign with 2.5 m let in behind the front doors, a run of
  // dark side windows down the stretch, a raised roof panel and a chrome waistline.
  /** A body def lengthened by d metres at z = zc (everything ahead moves forward d/2, behind back d/2). */
  function stretchDef(src, zc, d) {
    const s = (z) => (z >= zc ? z + d / 2 : z - d / 2);
    const pts = (list) => list.map((p) => (Array.isArray(p) ? [s(p[0])].concat(p.slice(1)) : p));
    const out = Object.assign({}, src, { L: src.L + d, body: pts(src.body), plan: pts(src.plan) });
    if (src.dip) out.dip = src.dip.map((p) => [s(p[0]), s(p[1])].concat(p.slice(2)));
    if (src.seatZ !== undefined) out.seatZ = s(src.seatZ);
    const c = src.cabin;
    out.cabin = Object.assign({}, c, { pts: pts(c.pts), wf: c.wf && [c.wf[0], s(c.wf[1]), s(c.wf[2])], wr: c.wr && [c.wr[0], s(c.wr[1]), s(c.wr[2])] });
    const g = src.glass;
    out.glass = Object.assign({}, g, { ws: pts(g.ws), rw: pts(g.rw), side: g.side.map((w) => Object.assign({}, w, { f: typeof w.f === 'number' ? s(w.f) : w.f, r: typeof w.r === 'number' ? s(w.r) : w.r })) });
    return out;
  }
  DEFS.limo = Object.assign(stretchDef(DEFS.sovereign, -0.3, 2.5), {
    wheel: 'lux',
    rows: [-0.45, -1.85], // two rear benches down the stretch
    details(ctx) {
      ctx.grille(0.64, 0.5, 0.26, { surround: COL.chrome, vbars: 7, bars: 0, round: 0.12 });
      ctx.box('trim', 0, ctx.roofY(3.87, 0) + 0.03, 3.87, 0.02, 0.06, 0.07, 0.006, COL.chrome, RM.chrome, { lod0: true });
      ctx.headlight('front', 0.66, 0.7, 0.36, 0.1, { round: 0.4, taper: 0.1, pods: 2, bezel: COL.chrome, drl: { dy: -0.04, h: 0.012, w: 0.86 } });
      ctx.rect('front', 0, 0.37, 1.5, 0.12, { round: 0.5, color: COL.grille, rm: RM.dark, nu: 6, off: 0.003 });
      ctx.rect('front', 0, 0.44, 1.56, 0.02, { color: COL.chrome, rm: RM.chrome, nu: 6, off: 0.005 });
      ctx.plate('front', 0.34, { off: 0.012 });
      ctx.taillight('rear', 0.64, 0.86, 0.42, 0.1, { round: 0.3, bezel: COL.chrome, rev: { dx: -0.14, w: 0.1, h: 0.04 }, line: 0.025 });
      ctx.rect('rear', 0, 0.87, 0.84, 0.035, { round: 0.3, color: COL.chrome, rm: RM.chrome, nu: 5, off: 0.004 });
      ctx.plate('rear', 0.64);
      ctx.rect('rear', 0, 0.36, 1.6, 0.12, { round: 0.5, color: COL.plastic, rm: RM.plastic, nu: 6, off: 0.003 });
      ctx.rect('rear', 0, 0.43, 1.6, 0.02, { color: COL.chrome, rm: RM.chrome, nu: 6, off: 0.005 });
      ctx.exhaust([0.55, -0.55], 0.3, 0.04);
      // Front doors, the long middle panel, the rear doors.
      ctx.seams([{ z: 2.58, y0: 0.26, y1: 0.98 }, { z: 0.95, y0: 0.25, y1: 1.0 }, { z: -1.55, y0: 0.25, y1: 1.0 }, { z: -2.47, y0: 0.62, y1: 1.02, lean: 0.03 }]);
      ctx.handles([1.8, -2.2], 0.84);
      ctx.rect('left', -0.3, 0.36, 6.7, 0.025, { color: COL.chrome, rm: RM.chrome, nu: 16, off: 0.003, mirror: true });
      ctx.rect('left', -0.3, 0.99, 6.4, 0.02, { color: COL.chrome, rm: RM.chrome, nu: 16, off: 0.003, mirror: true });
      ctx.mirrors(2.17, 0.91, { color: 'body', sz: 0.19 }); // arm into the shoulder
      // A raised roof panel over the stretch, and a little aerial at the back.
      const ry = ctx.roofY(-0.3, 0);
      ctx.box('paint', 0, ry + 0.03, -0.3, 1.36, 0.07, 2.9, 0.035, 'body');
      ctx.box('trim', 0.45, ctx.roofY(-2.3, 0.45) + 0.11, -2.3, 0.008, 0.22, 0.008, 0.003, COL.black, RM.plastic, { lod0: true });
    },
  });
  // The front door's window, then the stretch's two long windows, the rear door's and the quarter light.
  DEFS.limo.glass.side = [
    { f: 'A', r: 0.99, b: 1.04, t: 1.41 }, { f: 0.91, r: -0.27, b: 1.04, t: 1.41 }, { f: -0.35, r: -1.51, b: 1.04, t: 1.41 },
    { f: -1.59, r: -2.43, b: 1.04, t: 1.41 }, { f: -2.51, r: 'C', b: 1.04, t: 1.4 },
  ];

  // 20. Torrent SS: a square-rigged 70s notchback muscle coupe, a supercharger standing up
  // through the bonnet, a black vinyl roof, a ducktail, side pipes and fat rear tyres.
  WHEEL_STYLES.slot = { spokes: 6, pair: 0, w0: 0.05, w1: 0.075, col: 0xcfd2d5, rm: RM.alloy, lip: 0xe2e4e6, dish: 0.07 };
  (function () {
    const gh = greenhouse({ zb: 0.35, yb: 0.95, top: [-0.35, 1.31], rear: [-1.25, 1.3], base: [-1.62, 0.99], bot: 0.86, r: [0.03, 0.12, 0.12, 0.08] });
    DEFS.torrent = {
      L: 5.12, W: 1.98, H: 1.32, fo: 1.1, ro: 1.16, R: 0.35, tyreW: 0.25, tyreWR: 0.33, sill: 0.2, archGap: 0.06, wheel: 'slot', livery: true, respray: true,
      body: [
        [2.48, 0.24, 0.03], [2.56, 0.36, 0.03], [2.57, 0.74, 0.03], [2.49, 0.86, 0.04], [1.5, 0.92, 0.3], [0.35, 0.95, 0.1],
        [-0.6, 0.97, 0.3], [-1.62, 0.99, 0.2], [-2.44, 1.0, 0.05], [-2.56, 1.05, 0.02], [-2.59, 0.94, 0.03], [-2.57, 0.42, 0.04], [-2.48, 0.24, 0.03],
      ],
      bevel: 0.045,
      plan: [[-2.59, 0.95], [-2.2, 1.0], [-1.4, 1.0], [-0.5, 0.975], [0.6, 0.98], [1.5, 1.0], [2.3, 0.985], [2.57, 0.95]],
      nose: 0.02, tail: 0.02, endLen: 0.35, tumble: [0.7, 1.0, 0.05],
      cabin: { pts: gh.pts, width: 1.56, bevel: 0.06, tumble: 0.1, y0: 0.95, y1: 1.31, crown: 0.012, wf: [0.05, -0.35, 0.35], wr: [0.03, -1.25, -1.62], color: 0x161617 },
      glass: { ws: gh.ws, wsT: [0.15, 0.9], rw: gh.rw, aw: 0.09, cw: 0.3, beltColor: COL.chrome, side: [{ f: 'A', r: -0.75, b: 1.0, t: 1.26 }, { f: -0.83, r: 'C', b: 1.01, t: 1.24 }] },
      seatZ: -0.3,
      details(ctx) {
        const stripe = stripeFor(ctx.hex);
        // A full-width black grille panel in a chrome frame, four square lamps in chrome rings; a chrome blade bumper.
        ctx.patch('front', ringMap(0, 0.6, 1.86, 0.3, 1.8, 0.25, 0.06), { color: COL.chrome, rm: RM.chrome, nu: 20, nv: 1, off: 0.003, thick: 0.006 });
        ctx.rect('front', 0, 0.6, 1.8, 0.25, { round: 0.06, color: 0x0c0c0d, rm: RM.gloss, nu: 14, nv: 3, off: 0.004 });
        ctx.rect('front', 0, 0.6, 0.84, 0.2, { round: 0.06, color: COL.grille, rm: RM.dark, nu: 8, nv: 3, off: 0.0055 });
        for (const by of [0.553, 0.647]) ctx.rect('front', 0, by, 0.82, 0.012, { round: 0.2, color: 0x3a3b3e, rm: RM.satin, nu: 8, off: 0.0075 });
        for (let k = 1; k <= 7; k++) ctx.rect('front', -0.42 + k * 0.105, 0.6, 0.012, 0.19, { round: 0.2, color: 0x3a3b3e, rm: RM.satin, nu: 1, nv: 2, off: 0.0075 }); // (far off too: no pop)
        for (const x of [0.79, 0.59]) {
          ctx.headlight('front', x, 0.6, 0.15, 0.15, { round: 0.18, bezel: null, pods: 0 });
          ctx.patch('front', ringMap(x, 0.6, 0.178, 0.178, 0.15, 0.15, 0.18), { color: COL.chrome, rm: RM.chrome, nu: 12, nv: 1, off: 0.004, thick: 0.004, mirror: true });
        }
        ctx.box('trim', 0, 0.36, 2.58, 1.86, 0.11, 0.1, 0.03, COL.chrome, RM.chrome);
        ctx.plate('front', 0.36, { off: 0.07 });
        // A full-width tail lamp bar and a chrome bumper.
        ctx.rect('rear', 0, 0.76, 1.8, 0.18, { round: 0.08, color: 0x0c0c0d, rm: RM.gloss, nu: 8, off: 0.003 });
        ctx.taillight('rear', 0.45, 0.76, 0.8, 0.12, { round: 0.06, bezel: COL.chrome, rev: { dx: -0.36, w: 0.07, h: 0.08, round: 0.1 } });
        ctx.box('trim', 0, 0.38, -2.6, 1.86, 0.11, 0.1, 0.03, COL.chrome, RM.chrome);
        ctx.plate('rear', 0.58);
        // Side pipes under the doors.
        ctx.box('trim', 0.98, 0.25, -0.2, 0.1, 0.1, 1.7, 0.045, COL.chrome, RM.chrome, { mirror: true });
        // The door shut lines where the real door is cut (doorShape).
        ctx.seams([{ z: 0.223, y0: 0.27, y1: 0.95 }, { z: -0.79, y0: 0.27, y1: 0.97 }]);
        ctx.handles([-0.55], 0.85);
        ctx.mirrors(0.3, 0.9, { color: COL.chrome, sx: 0.075, sy: 0.07, sz: 0.12, reach: 0.045 }); // arm on the shoulder
        // A bold flank stripe above the wheel arches, and a band across the boot.
        // (It follows the shoulder line, which falls toward the nose.)
        ctx.quad('left', [2.42, 0.785], [0, 0.865], [0, 0.91], [2.42, 0.83], { part: 'paint', color: stripe, nu: 24, off: 0.004, mirror: true });
        ctx.quad('left', [0, 0.865], [-2.42, 0.9], [-2.42, 0.945], [0, 0.91], { part: 'paint', color: stripe, nu: 24, off: 0.004, mirror: true });
        ctx.rect('top', 0, -2.1, 1.7, 0.22, { part: 'paint', color: stripe, nu: 8, nv: 1, off: 0.005 });
        // The blower: a chrome case through the bonnet, a black scoop on top.
        const hy = ctx.roofY(1.45, 0);
        ctx.box('trim', 0, hy + 0.1, 1.45, 0.4, 0.24, 0.56, 0.04, COL.chrome, RM.chrome);
        ctx.box('trim', 0, hy + 0.28, 1.5, 0.46, 0.14, 0.36, 0.04, 0x141414, RM.dark);
        ctx.box('trim', 0, hy + 0.29, 1.675, 0.38, 0.08, 0.02, 0.008, 0x050505, RM.plastic);
      },
    };
  })();

  // Shaped parts that follow the finished body (the Peregrine's and Zephyr's splitters and fins).
  /**
   * A thin blade that follows the body's outline in plan at height y (face 'front': a splitter under the
   * nose; 'rear': a diffuser lip; a deep one is a wraparound bumper bar): rays across ±x0 at height ys
   * (default just above the blade) find the body, the blade stands `reach` proud of it (rounding off at
   * the ends) and runs `under` back into it, `t` thick.
   */
  function outlineBlade(ctx, face, y, x0, reach, under, t, color, rm, ys) {
    const n = ctx.lod ? 8 : 20, s = face === 'front' ? 1 : -1;
    const P = [];
    for (let k = 0; k <= n; k++) {
      const u = (k / n) * 2 - 1, x = u * x0;
      const h = ctx.hit(face, x, ys === undefined ? y + t / 2 + 0.012 : ys);
      const z = h ? h.p.z : s * (ctx.def.L / 2 - 0.1);
      const e = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u), 6)));
      P.push([x, z + s * reach * e, z - s * under]);
    }
    const md = new MeshData(), y0 = y - t / 2, y1 = y + t / 2;
    // The outer face is rounded (a deep bar bulges out by up to 3.5 cm, its normals turning from up to down),
    // so chrome catches a highlight along it instead of reading as a flat pale strip; a thin blade barely bulges.
    const rows = t > 0.05 ? (ctx.lod ? 2 : 4) : 1, A = 1.15, bulge = rows > 1 ? Math.min(0.035, t * 0.3, reach * 0.7) : 0;
    const T = [], Bt = [], O = [];
    for (let k = 0; k <= n; k++) {
      const [x, zo, zi] = P[k];
      const a = P[Math.max(0, k - 1)], b = P[Math.min(n, k + 1)];
      let nx = -s * (b[1] - a[1]), nz = s * (b[0] - a[0]);
      const nl = Math.hypot(nx, nz) || 1;
      nx /= nl;
      nz /= nl;
      T.push([md.v(x, y1, zo, 0, 1, 0), md.v(x, y1, zi, 0, 1, 0)]);
      Bt.push([md.v(x, y0, zo, 0, -1, 0), md.v(x, y0, zi, 0, -1, 0)]);
      const col = [];
      for (let j = 0; j <= rows; j++) {
        const ang = rows > 1 ? lerp(-A, A, j / rows) : 0, c = Math.cos(ang), sn = Math.sin(ang);
        const e = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs((k / n) * 2 - 1), 6))); // (no bulge at the ends: they meet the end caps)
        const yy = rows > 1 ? y + (t / 2) * (sn / Math.sin(A)) : j ? y1 : y0, out = (e * bulge * (c - Math.cos(A))) / (1 - Math.cos(A));
        col.push(rows > 1 ? md.v(x + nx * out, yy, zo + nz * out, nx * c, sn, nz * c) : md.v(x, yy, zo, nx, 0, nz));
      }
      O.push(col);
    }
    for (let k = 0; k < n; k++) {
      md.quad(T[k][0], T[k + 1][0], T[k + 1][1], T[k][1]);
      md.quad(Bt[k][0], Bt[k + 1][0], Bt[k + 1][1], Bt[k][1]);
      for (let j = 0; j < rows; j++) md.quad(O[k][j], O[k + 1][j], O[k + 1][j + 1], O[k][j + 1]);
    }
    for (const k of [0, n]) {
      const [x, zo, zi] = P[k], sx = k ? 1 : -1;
      md.quad(md.v(x, y0, zo, sx, 0, 0), md.v(x, y0, zi, sx, 0, 0), md.v(x, y1, zi, sx, 0, 0), md.v(x, y1, zo, sx, 0, 0));
    }
    ctx.add(color === 'body' ? 'paint' : 'trim', md, color, rm);
  }

  /**
   * A grille on the front in fine cells (about 7 cm, 3 rows) so a bent nose cannot poke through between
   * them: an optional frame (o.surround) 9 mm proud on walls, the grille 4.5 mm, bars 7.5 mm.
   */
  function fineGrille(ctx, y, w, h, o) {
    const x = o.x || 0, round = o.round === undefined ? 0.3 : o.round, nu = Math.max(6, Math.ceil(w / 0.07));
    if (o.surround) ctx.patch('front', ringMap(x, y, w + 0.04, h + 0.04, w, h, round, o.taper), { color: o.surround, rm: o.surround === COL.chrome ? RM.chrome : RM.gloss, nu: nu * 2, nv: 1, off: 0.003, thick: 0.006 });
    ctx.rect('front', x, y, w, h, { round, taper: o.taper, color: o.color || COL.grille, rm: RM.dark, nu, nv: 3, off: 0.0045 });
    const bc = o.barColor || COL.chrome, brm = o.barColor ? RM.satin : RM.chrome;
    for (let k = 0; k < (o.bars || 0); k++) ctx.rect('front', x, y - h / 2 + (h * (k + 1)) / (o.bars + 1), w * 0.96, o.barH || 0.012, { round: 0.2, taper: o.taper, color: bc, rm: brm, nu, off: 0.0075 });
    if (!ctx.lod) for (let k = 0; k < (o.vbars || 0); k++) ctx.rect('front', x - w / 2 + (w * (k + 1)) / (o.vbars + 1), y, 0.012, h * 0.94, { round: 0.2, color: bc, rm: brm, nu: 1, nv: 3, off: 0.0075 });
  }

  // 21. Peregrine: the fastest car in Vicehaven. A long-tail hypercar, the canopy set well forward,
  // louvres in the engine cover, light blades front and back and a huge diffuser.
  WHEEL_STYLES.turbine = { spokes: 10, pair: 0, w0: 0.02, w1: 0.04, col: 0x1b1c1f, rm: [0.3, 0.8], lip: 0xc8a050, dish: 0.03 };
  // Two more rims for the tuning shop (tuning.js): satin black five-spoke, gold mesh with a polished lip.
  WHEEL_STYLES.blackout = { spokes: 5, pair: 0, w0: 0.085, w1: 0.11, col: 0x121314, rm: [0.5, 0.35], lip: 0x121314, dish: 0.05 };
  WHEEL_STYLES.goldmesh = { spokes: 10, pair: 0.1, w0: 0.02, w1: 0.032, col: 0xc9a227, rm: [0.22, 0.95], lip: 0xe2e4e6, dish: 0.07 };
  (function () {
    const gh = greenhouse({ zb: 0.95, yb: 0.74, top: [0.0, 1.05], mid: [-0.45, 1.07, 0.3], rear: [-0.85, 1.03], base: [-2.05, 0.86], bot: 0.62, r: [0.02, 0.4, 0.45, 0.25] });
    DEFS.peregrine = {
      L: 4.9, W: 2.05, H: 1.08, fo: 1.0, ro: 1.12, R: 0.355, tyreW: 0.27, tyreWR: 0.35, sill: 0.1, archGap: 0.03, wheel: 'turbine',
      body: [
        // The front wings stand up over the wheels (the arch keeps 11 cm of metal under them: twice the
        // bevel and more, or the side panel folds); the dip lowers the bonnet between them.
        [2.32, 0.12, 0.02], [2.48, 0.17, 0.03], [2.47, 0.26, 0.06], [2.2, 0.45, 0.2], [1.86, 0.77, 0.28], [1.42, 0.885, 0.32], [0.95, 0.75, 0.12],
        [-0.3, 0.8, 0.3], [-1.0, 0.86, 0.3], [-1.55, 0.92, 0.35], [-2.25, 0.86, 0.1], [-2.43, 0.89, 0.02], [-2.47, 0.83, 0.03], [-2.45, 0.38, 0.05], [-2.36, 0.16, 0.03], [-2.2, 0.12, 0.02],
      ],
      bevel: 0.045,
      // Full width over both axles (the tyres stay inside the body), pinched between them, a rounded nose.
      plan: [[-2.47, 0.86], [-2.0, 0.97], [-1.35, 1.0], [-0.85, 0.98], [-0.4, 0.87], [0.4, 0.87], [1.1, 0.95], [1.45, 0.953], [1.85, 0.94], [2.2, 0.84], [2.47, 0.66]],
      nose: 0.24, tail: 0.04, endLen: 0.75, tumble: [0.7, 1.05, 0.16],
      dip: [[1.0, 2.25, 0.3, 0.2, 0.32]],
      cabin: { pts: gh.pts, width: 1.28, bevel: 0.09, tumble: 0.24, y0: 0.74, y1: 1.07, crown: 0.04, wf: [0.16, 0.0, 0.95], wr: [0.12, -0.85, -2.05] },
      glass: { ws: gh.ws, wsT: [0.25, 0.9], rw: gh.rw, rwT: [0.05, 0.35], aw: 0.08, side: [{ f: 'A', r: -0.42, b: 0.845, t: 0.99 }] }, // (foot and belt above the shoulder, 0.76-0.81)
      seatZ: -0.15,
      seatX: 0.3, // (the canopy tucks in hard: at 0.37 the seat backs and head rests came through its sides)
      details(ctx) {
        // Slim lamps on the front of each wing, a low mouth with a bar, a splitter that follows the nose.
        ctx.headlight('front', 0.62, 0.45, 0.42, 0.08, { round: 0.8, skew: 0.9, taper: -0.35, pods: 3, drl: { dy: -0.05, h: 0.011, w: 0.9 } });
        ctx.rect('front', 0, 0.235, 0.78, 0.06, { round: 0.6, color: COL.grille, rm: RM.dark, nu: 14, nv: 3, off: 0.006 });
        if (!ctx.lod) ctx.rect('front', 0, 0.235, 0.74, 0.011, { round: 0.3, color: 0x2a2c30, rm: RM.satin, nu: 14, off: 0.009 });
        // A duct across the bonnet behind the nose (air from the mouth leaves over the top).
        ctx.rect('top', 0, 2.02, 0.52, 0.16, { round: 0.7, color: 0x1a1b1e, rm: RM.dark, nu: 5, nv: 2, off: 0.003 });
        if (!ctx.lod) for (const dz of [-0.04, 0, 0.04]) ctx.rect('top', 0, 2.02 + dz, 0.46, 0.012, { round: 0.4, color: 0x2c2e32, rm: RM.satin, nu: 5, off: 0.005, thick: 0.004 });
        ctx.rect('front', 0.6, 0.28, 0.22, 0.09, { round: 0.6, skew: 0.4, taper: 0.25, color: 0x1a1b1e, rm: RM.dark, nu: 8, nv: 4, off: 0.0045, mirror: true });
        if (!ctx.lod) for (const dy of [-0.02, 0.012]) ctx.rect('front', 0.6 + dy * 0.4, 0.28 + dy, 0.2, 0.01, { round: 0.3, color: 0x2c2e32, rm: RM.satin, nu: 8, off: 0.0075, mirror: true });
        outlineBlade(ctx, 'front', 0.125, 0.74, 0.045, 0.22, 0.018, 0x141517, RM.satin);
        // Louvres over the front wheels.
        if (!ctx.lod) for (let k = 0; k < 5; k++) ctx.rect('top', 0.75, 1.2 + k * 0.06, 0.2, 0.024, { round: 0.7, color: COL.grille, rm: RM.dark, nu: 3, off: 0.003, mirror: true });
        // Behind each door a scoop into the engine bay: a body-coloured lip, a dark inlet with slats (all of it behind the
        // door's cut at -0.46, or the open door carries slivers of it).
        ctx.rect('left', -0.735, 0.47, 0.32, 0.2, { round: 0.5, skew: -0.35, taper: -0.2, color: 0x1a1b1e, rm: RM.dark, nu: 8, nv: 4, off: 0.005, mirror: true });
        if (!ctx.lod) for (const dy of [-0.045, 0.0, 0.045]) ctx.rect('left', -0.735 - dy * 0.35, 0.47 + dy, 0.28 + dy * 0.9, 0.012, { round: 0.3, color: 0x2c2e32, rm: RM.satin, nu: 8, off: 0.0075, thick: 0.004, mirror: true });
        ctx.rect('left', -0.565, 0.47, 0.035, 0.22, { part: 'paint', color: 'body', skew: -0.35, round: 0.4, nu: 1, nv: 3, off: 0.004, thick: 0.014, mirror: true });
        ctx.rect('left', 0.06, 0.18, 1.94, 0.06, { round: 0.4, color: 0x101113, rm: RM.satin, nu: 10, off: 0.003, thick: 0.012, mirror: true });
        // The door shut lines, where the real door (doorShape) is cut.
        ctx.seams([{ z: 0.598, y0: 0.2, y1: 0.76 }, { z: -0.46, y0: 0.2, y1: 0.8 }]);
        ctx.mirrors(0.6, 0.71, { reach: 0.035, sx: 0.085, sy: 0.06, sz: 0.14 }); // arm on the wing's edge
        // Louvres in the engine cover behind the rear window (a fin down its middle read as a rod from above).
        if (!ctx.lod) for (let k = 0; k < 6; k++) ctx.rect('top', 0.3, -1.52 - k * 0.085, 0.36, 0.028, { round: 0.7, color: COL.grille, rm: RM.dark, nu: 4, off: 0.003, mirror: true });
        // A thin light blade across the tail under the ducktail, the diffuser, the plate between two pairs of pipes.
        ctx.rect('rear', 0, 0.75, 1.62, 0.03, { part: 'lights', round: 0.6, color: COL.tailLens, rm: RM.tail, light: G.TAIL, nu: 10, off: 0.005 });
        ctx.rect('rear', 0.6, 0.7, 0.14, 0.022, { part: 'lights', round: 0.6, color: COL.reverse, rm: RM.lens, light: G.REVERSE, nu: 2, off: 0.005, mirror: true });
        ctx.rect('rear', 0, 0.265, 1.6, 0.2, { round: 0.3, color: COL.grille, rm: RM.dark, nu: 12, nv: 4, off: 0.004 });
        if (!ctx.lod) for (const x of [0.2, 0.52]) ctx.rect('rear', x, 0.28, 0.014, 0.16, { color: 0x1c1d20, rm: RM.satin, nu: 1, nv: 2, off: 0.004, thick: 0.014, mirror: true });
        ctx.plate('rear', 0.47, { w: 0.4, h: 0.1 });
        ctx.exhaust([0.3, 0.41, -0.3, -0.41], 0.47, 0.042, { color: 0x3a3632 });
      },
    };
  })();

  // --------------------------------------------------------------- specs
  const INFO = {
    vireo: ['Vireo GT', 'Aurel', 'sports', 1420, 71, 0.92, 0.9, 2, [0xff6a1a, 0xff3d8b, 0x13b5b1, 0xf2f2ee, 0x121314]],
    halcyon: ['Halcyon', 'Merrow', 'sedan', 1480, 55, 0.48, 0.58, 4, [0xb8bcc0, 0x1d2e52, 0x5c1420, 0xefefea, 0xcbbd9c, 0x3a3d42, 0x1f4030]],
    pipit: ['Pipit', 'Kobo', 'compact', 1050, 46, 0.4, 0.56, 4, [0xf2c61f, 0x9fe0c4, 0xc8202a, 0x78b8e8, 0xf2f2ee]],
    ironclad: ['Ironclad 68', 'Dunmore', 'muscle', 1650, 66, 0.8, 0.5, 4, [0x0e0e10, 0xa8101c, 0x3b1558, 0xd29a1c]],
    porter: ['Porter', 'Hask', 'van', 2400, 40, 0.22, 0.42, 2, [0xf1f1ee, 0xb9bcbf, 0x6b4a32]],
    mesa: ['Mesa', 'Dunmore', 'pickup', 2150, 50, 0.45, 0.5, 4, [0xa8161c, 0x1f3a26, 0xb59a70, 0x111214]],
    scout: ['Scout 4x4', 'Breakwater Arsenal', 'pickup', 2300, 46, 0.52, 0.62, 4, [0x4b5320, 0x5d6b3c, 0x6b6545]],
    cab: ['Halcyon Cab', 'Merrow', 'taxi', 1520, 52, 0.45, 0.56, 4, [0xf5b800]],
    interceptor: ['Halcyon Interceptor', 'Merrow', 'police', 1620, 64, 0.72, 0.68, 4, [0x0d0e10]],
    zephyr: ['Zephyr RS', 'Aurel', 'sports', 1350, 72, 1.0, 0.95, 2, [0xe8e6e0, 0x1a1c20, 0xd4ff1e, 0x2a55d8, 0xb81c1c]],
    tern: ['Tern', 'Kobo', 'suv', 1780, 52, 0.5, 0.55, 5, [0xeeeeea, 0x2b2f35, 0x7a8288, 0x6e1a1a, 0x2b4a6e, 0x4d5a3a]],
    sovereign: ['Sovereign', 'Merrow', 'sedan', 2250, 60, 0.6, 0.6, 4, [0x0a0a0c, 0xeeeae2, 0x0a0a0c, 0x141c33, 0xb9a98c]],
    bulwark: ['Bulwark', 'Hask', 'van', 6000, 32, 0.1, 0.35, 2, [0xdcdad2, 0x8c8f93, 0x1f3a2a]],
    hauler: ['Hauler', 'Hask', 'van', 5000, 30, 0.1, 0.35, 2, [0xf1f1ee, 0x1e4f9a, 0xb8161c, 0x2a6a3a, 0xe0a81a]],
    medic: ['Medic One', 'Hask', 'van', 2800, 42, 0.28, 0.45, 2, [0xf4f4f1]],
    drifter: ['Drifter S', 'Kobo', 'sports', 1180, 62, 0.74, 0.38, 4, [0xf1f0ea, 0x3a2a5e, 0xf2c500, 0x1d4fb8, 0x111111]],
    lowrider: ['Duchess', 'Dunmore', 'muscle', 2100, 48, 0.38, 0.4, 4, [0x9a0a1e, 0x4a0f5e, 0x0a6f7a, 0xb8862a, 0x1f6b2a]],
    beater: ['Pipit Rustbucket', 'Kobo', 'compact', 980, 36, 0.18, 0.4, 4, [0x7a8c7e, 0x9c6d5a, 0x8f8a73, 0x5f6f86]],
    unmarked: ['Halcyon Detective', 'Merrow', 'police', 1580, 62, 0.7, 0.66, 4, [0x3a3d42, 0x23262b, 0x4a4d52]],
    // vehicles/fleet.js drives these three (its voices, the limo's wallow, the Peregrine's top speed).
    limo: ['Sovereign Stretch', 'Merrow', 'sedan', 3300, 52, 0.3, 0.45, 6, [0x0a0a0c, 0xf2f2ee, 0x0a0a0c, 0x23262b, 0xe8e2d4]],
    torrent: ['Torrent SS', 'Dunmore', 'muscle', 1720, 64, 0.9, 0.42, 4, [0xf2a900, 0x0f5a2f, 0xd2461a, 0x1b3f8f, 0xe9e6dc, 0x101012]],
    peregrine: ['Peregrine', 'Aurel', 'sports', 1250, 72, 1.0, 0.98, 2, [0x14161a, 0xf2f2ee, 0xff6a00, 0x0d6e5e, 0x7a0f1e, 0xc9c2b0]],
  };

  const TYPES = {};
  for (const id of Object.keys(INFO)) {
    const i = INFO[id], d = DEFS[id];
    const zF = d.L / 2 - d.fo, zR = -d.L / 2 + d.ro;
    const track = 2 * wheelX(d, zF, d.tyreW || 0.22);
    TYPES[id] = {
      id, name: i[0], make: i[1], cls: i[2],
      length: d.L, width: d.W, height: d.H,
      wheelbase: +(zF - zR).toFixed(3), trackWidth: +track.toFixed(3), wheelRadius: d.R,
      mass: i[3], topSpeed: i[4], accel: i[5], grip: i[6], seats: i[7], palette: i[8],
      siren: d.siren || null,
    };
  }

  // --------------------------------------------------------- real doors
  // Each front door is cut out of the body itself (paint, trim and lights:
  // its window, handle, badges and all), along the window line and the
  // pillars, so it can swing open on a hinge and leave a real opening with
  // the cabin behind it. Built the first time a door opens; the car draws
  // its usual one-piece body whenever the doors are shut.

  /** The door outline in (z, y), the depth it reaches in, and the hinge. */
  function doorShape(d) {
    const g = d.glass;
    const w = g && g.side && g.side[0];
    const seatZ = d.seatZ === undefined ? 0 : d.seatZ;
    const zF = d.L / 2 - d.fo;
    const raF = d.R + (d.archGap === undefined ? 0.06 : d.archGap);
    const y0 = d.sill + 0.05;
    let poly, xIn, belt;
    if (w && g.ws && typeof w.r === 'number') {
      const b = w.b, t = w.t + 0.03;
      const frontB = zAt(g.ws, b) - 0.03; // the windscreen pillar at the window line
      const frontT = zAt(g.ws, t) - (g.aw || 0.1) * 0.6;
      const rear = w.r - 0.04; // half way across the pillar behind the window
      // Over the front wheel (cab-forward vans) the door starts above the arch.
      const yF = frontB > zF - raF - 0.05 ? Math.max(y0, d.R + raF + 0.04) : y0;
      poly = [[frontB, yF], [rear, y0], [rear, t], [Math.min(frontT, frontB), t], [frontB, b]];
      belt = b;
      xIn = d.cabin ? (d.cabin.width / 2) * 0.72 : d.W / 2 - 0.16;
    } else {
      // An open car (the Duchess): just the panel below the top of the body.
      const len = 1.3;
      const front = seatZ + 0.25 + len / 2;
      const top = d.openDoor ? d.openDoor.top : d.H - 0.06; // (d.H is the windshield's top on the Duchess)
      poly = [[front, y0], [front - len, y0], [front - len, top], [front, top]];
      belt = top;
      xIn = d.W / 2 - 0.16;
    }
    return { poly, xIn, belt, hingeZ: poly[0][0] };
  }

  /** Planes (a·p + c >= 0 inside) bounding one side's door. */
  function doorPlanes(shape, side) {
    const P = shape.poly;
    let cz = 0, cy = 0;
    for (const q of P) {
      cz += q[0] / P.length;
      cy += q[1] / P.length;
    }
    const planes = [[side, 0, 0, -shape.xIn]]; // [ax, ay, az, c]
    for (let i = 0; i < P.length; i++) {
      const [z0, y0] = P[i];
      const [z1, y1] = P[(i + 1) % P.length];
      // Edge normal in (z, y), pointed at the middle.
      let nz = -(y1 - y0), ny = z1 - z0;
      if (nz * (cz - z0) + ny * (cy - y0) < 0) {
        nz = -nz;
        ny = -ny;
      }
      if (Math.hypot(nz, ny) < 1e-6) continue;
      planes.push([0, ny, nz, -(ny * y0 + nz * z0)]);
    }
    return planes;
  }

  /**
   * Split a geometry: the triangles (clipped to the planes) inside each
   * door → doors[side], the rest → body. Every attribute is interpolated.
   * whole: triangle ranges [from, to, x, y, z] that go uncut (the mirrors: with the door whose outline holds
   * x, y, z, else the body); arches: [z, y, r] circles
   * whose liners and blocker discs stay on the body.
   */
  function splitGeometry(geo, sides, whole, arches) {
    const src = geo.index ? geo.toNonIndexed() : geo;
    const names = Object.keys(src.attributes);
    const sizes = names.map((n) => src.attributes[n].itemSize);
    const S = sizes.reduce((a, b) => a + b, 0);
    const nIdx = names.indexOf('normal');
    const nOff = sizes.slice(0, nIdx).reduce((a, b) => a + b, 0);
    const count = src.attributes.position.count;
    const all = new Float32Array(count * S);
    for (let v = 0; v < count; v++) {
      let o = v * S;
      for (let a = 0; a < names.length; a++) {
        const at = src.attributes[names[a]];
        for (let c = 0; c < sizes[a]; c++) all[o++] = at.array[v * sizes[a] + c];
      }
    }
    const body = [];
    const doors = sides.map(() => []);
    const vert = (i) => all.subarray(i * S, i * S + S);
    const dist = (pl, p) => pl[0] * p[0] + pl[1] * p[1] + pl[2] * p[2] + pl[3];
    const mix = (a, b, t) => {
      const o = new Float32Array(S);
      for (let k = 0; k < S; k++) o[k] = a[k] + (b[k] - a[k]) * t;
      if (nIdx >= 0) {
        const l = Math.hypot(o[nOff], o[nOff + 1], o[nOff + 2]) || 1;
        o[nOff] /= l;
        o[nOff + 1] /= l;
        o[nOff + 2] /= l;
      }
      return o;
    };
    const emit = (out, poly) => {
      for (let k = 1; k + 1 < poly.length; k++) out.push(poly[0], poly[k], poly[k + 1]);
    };
    const clip = (poly, pl) => {
      const inn = [], out = [];
      for (let k = 0; k < poly.length; k++) {
        const a = poly[k], b = poly[(k + 1) % poly.length];
        const da = dist(pl, a), db = dist(pl, b);
        if (da >= 0) inn.push(a);
        else out.push(a);
        if ((da >= 0) !== (db >= 0)) {
          const m = mix(a, b, da / (da - db));
          inn.push(m);
          out.push(m);
        }
      }
      return [inn, out];
    };
    // A mirror (a whole range) goes uncut: with the door whose outline holds its middle (a van's), else it
    // stays on the body (a car's, on the pillar's foot).
    const wholeSide = (whole || []).map((r) => sides.findIndex((planes) => planes.every((pl) => dist(pl, [r[2], r[3], r[4]]) >= 0)));
    for (let i = 0; i < count; i += 3) {
      let poly = [vert(i), vert(i + 1), vert(i + 2)];
      let placed = false;
      const w = whole ? whole.findIndex((r) => i / 3 >= r[0] && i / 3 < r[1]) : -1;
      if (w >= 0) {
        emit(wholeSide[w] >= 0 ? doors[wholeSide[w]] : body, poly);
        continue;
      }
      for (let s = 0; s < sides.length && !placed; s++) {
        const planes = sides[s];
        // Wholly outside one plane: not this door.
        if (planes.some((pl) => dist(pl, poly[0]) < 0 && dist(pl, poly[1]) < 0 && dist(pl, poly[2]) < 0)) continue;
        // The door is all of the skin inside its outline, the shoulder's top and its fold under the belt
        // too (leaving the flat-ish faces on the body tore the door of a car whose side tucks in). The arch
        // liners and blocker discs stay on the body (a van's door runs over its front wheel).
        if (arches) {
          const cy = (poly[0][1] + poly[1][1] + poly[2][1]) / 3, cz = (poly[0][2] + poly[1][2] + poly[2][2]) / 3;
          if (arches.some((a) => Math.hypot(cz - a[0], cy - a[1]) < a[2] + 0.005)) break;
        }
        let inside = poly;
        for (const pl of planes) {
          const [inn, out] = clip(inside, pl);
          if (out.length >= 3) emit(body, out);
          inside = inn;
          if (inside.length < 3) break;
        }
        if (inside.length >= 3) emit(doors[s], inside);
        placed = true;
      }
      if (!placed) emit(body, poly);
    }
    const make = (list) => {
      const g = new THREE.BufferGeometry();
      let off = 0;
      for (let a = 0; a < names.length; a++) {
        const n = sizes[a];
        const arr = new Float32Array(list.length * n);
        for (let v = 0; v < list.length; v++) for (let c = 0; c < n; c++) arr[v * n + c] = list[v][off + c];
        g.setAttribute(names[a], new THREE.BufferAttribute(arr, n));
        off += n;
      }
      g.computeBoundingSphere();
      return g;
    };
    if (src !== geo) src.dispose();
    return { body: make(body), doors: doors.map(make) };
  }

  /** The cut-up body for a car (cached with its body): the shell with the openings, and each door. */
  function doorParts(id, B) {
    if (B.doorParts !== undefined) return B.doorParts;
    const d = DEFS[id];
    const shape = doorShape(d);
    const sides = [doorPlanes(shape, 1), doorPlanes(shape, -1)];
    const out = { shape, body: {}, doors: [{}, {}] };
    for (const part of ['paint', 'trim', 'lights', 'glass']) {
      // (the cabin's furniture is not cut: it stays with the body)
      const src = part === 'trim' ? B.trimShell || B.trim : B[part];
      if (!src) continue;
      const r = splitGeometry(src, sides, B.whole && B.whole[part], B.arches);
      out.body[part] = part === 'trim' && B.interior ? concatGeometry([r.body, B.interior]) : r.body;
      out.doors[0][part] = r.doors[0];
      out.doors[1][part] = r.doors[1];
    }
    // Hinge on the front edge, at the door's outermost point.
    out.hinge = [1, -1].map((side, k) => {
      const pos = out.doors[k].paint.attributes.position;
      let mx = d.W / 2 - 0.05;
      for (let i = 0; i < pos.count; i++) mx = Math.max(mx, Math.min(d.W / 2, pos.getX(i) * side)); // (a mirror on the door is not its edge)
      return new THREE.Vector3(side * mx, shape.belt, shape.hingeZ);
    });
    out.interior = interiorGeometry(d, shape);
    B.doorParts = out;
    return out;
  }

  /** What shows through an open door: a dark tub (inward faces only), seats, a dash and a wheel. */
  function interiorGeometry(d, shape) {
    const P = shape.poly;
    let z0 = Infinity, z1 = -Infinity;
    for (const q of P) {
      z0 = Math.min(z0, q[0]);
      z1 = Math.max(z1, q[0]);
    }
    // The tub stays below the window line and behind the windscreen pillar so
    // it never shows outside the body (above it, the far window is the view).
    const y0 = d.sill + 0.04;
    const tubTop = d.openDoor ? d.openDoor.floor : shape.belt + 0.03; // (an open car: only under its cockpit floor)
    const tubZ0 = z0 - 0.9, tubZ1 = z1 - 0.02;
    const hx = d.W / 2 - 0.1;
    const tub = new THREE.BoxGeometry(hx * 2, tubTop - y0, tubZ1 - tubZ0);
    tub.translate(0, (tubTop + y0) / 2, (tubZ0 + tubZ1) / 2);
    const seatZ = d.seatZ === undefined ? 0 : d.seatZ;
    const parts = [];
    const box = (w, h, l, x, y, z, rx) => {
      const b = new THREE.BoxGeometry(w, h, l);
      if (rx) b.rotateX(rx);
      b.translate(x, y, z);
      parts.push(b);
    };
    const sy = d.sill + 0.22;
    for (const x of [0.37, -0.37]) {
      box(0.5, 0.14, 0.5, x, sy, seatZ); // cushion
      box(0.5, 0.62, 0.12, x, sy + 0.36, seatZ - 0.28, -0.18); // back
      box(0.26, 0.14, 0.1, x, sy + 0.72, seatZ - 0.33, -0.18); // headrest
    }
    // The dash sits under the window line and inside the cabin's width (it mustn't poke through the bonnet).
    const dashZ = Math.min(z1 - 0.12, seatZ + 0.9);
    const dashW = d.cabin ? d.cabin.width * 0.8 : d.W - 0.45;
    box(dashW, 0.16, 0.26, 0, shape.belt - 0.16, dashZ);
    const wheel = new THREE.TorusGeometry(0.17, 0.022, 6, 18);
    wheel.rotateX(-0.45);
    wheel.translate(0.37, shape.belt - 0.04, dashZ - 0.22);
    parts.push(wheel);
    // One geometry for the furniture (the tub draws back faces on its own).
    const flat = parts.map((g) => g.toNonIndexed());
    let n = 0;
    for (const g of flat) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    let o = 0;
    for (const g of flat) {
      pos.set(g.attributes.position.array, o * 3);
      nor.set(g.attributes.normal.array, o * 3);
      o += g.attributes.position.count;
      g.dispose();
    }
    for (const g of parts) g.dispose();
    const furniture = new THREE.BufferGeometry();
    furniture.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    furniture.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    furniture.computeBoundingSphere();
    return { tub, furniture };
  }

  let INTERIOR_MATS = null;
  function interiorMats() {
    if (!INTERIOR_MATS) {
      INTERIOR_MATS = {
        tub: new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.9, metalness: 0, side: THREE.BackSide }),
        seat: new THREE.MeshStandardMaterial({ color: 0x24262c, roughness: 0.75, metalness: 0 }),
        card: new THREE.MeshStandardMaterial({ color: 0x1c1d22, roughness: 0.8, metalness: 0, side: THREE.BackSide }),
      };
    }
    return INTERIOR_MATS;
  }

  /**
   * A car seen from far off (CarModel.setFar): its trim and its four wheels at rest, one geometry on the
   * one trim material, cached with the body it belongs to (so once per type, or per livery colour).
   */
  const farTrims = new WeakMap();
  function farTrim(model, B) {
    B = B || model._B;
    let out = farTrims.get(B.trim);
    if (out) return out;
    // The trim without the cabin's furniture, the glass (opaque here: nothing shows through it that far
    // off) and the wheels at rest (the low-detail body, setFar level 2, goes with the low-detail wheels).
    // (An open car's windshield is left out: opaque, it stood up as a dark slab where the near one is clear.)
    const shell = B.trimShell || B.trim, glass = DEFS[model.id].openGlass ? null : B.glass;
    const parts = [shell];
    if (glass) parts.push(glass);
    parts.push(wheelSet(model.id, B));
    out = concatGeometry(parts);
    if (glass) glassFar(out, shell.attributes.position.count, glass.attributes.position.count);
    farTrims.set(B.trim, out);
    return out;
  }
  /**
   * Opaque glass drawn far off (or on a body without its openings) as it looks near: dark, with a soft sheen
   * (a mirror-smooth opaque pane shows the bright sky and reads as a pale blue slab).
   */
  function glassFar(g, from, count) {
    const rm = g.attributes.aRM.array, col = g.attributes.color.array;
    for (let v = from; v < from + count; v++) {
      rm[v * 2] = 0.3;
      rm[v * 2 + 1] = 0;
      col[v * 3] *= 0.75;
      col[v * 3 + 1] *= 0.8;
      col[v * 3 + 2] *= 0.85;
    }
  }

  // ------------------------------------------------------------ CarModel
  const E = {
    headOn: [4, 3.8, 3.3], headOff: [0.15, 0.15, 0.15],
    drlOn: [3.2, 3.1, 2.9], drlOff: [0.12, 0.12, 0.12],
    // Tail reds stay red through the tone curve at night's exposure (about 3x): a hotter red bleeds into
    // green there and reads orange, hence low values and a touch less than no green on the brake.
    tailRun: [0.45, 0, 0.012], tailBrake: [1.1, -0.03, 0.02], tailOff: [0.22, 0.006, 0.004],
    revOn: [3, 3, 3], revOff: [0.04, 0.04, 0.04],
    red: [6, 0.2, 0.1], blue: [0.2, 0.5, 7], white: [6, 6, 6], sirenOff: [0.05, 0.05, 0.05],
    signOn: [2.6, 2.3, 1.5], signDay: [1.1, 1.0, 0.7],
    plateOn: [0.3, 0.3, 0.28], zero: [0, 0, 0],
    amberOn: [1.2, 0.45, 0.03], amberOff: [0.06, 0.025, 0.0],
  };

  class CarModel {
    constructor(id, opts) {
      opts = opts || {};
      const spec = TYPES[id], d = DEFS[id];
      this.id = id;
      this.spec = spec;
      this.lod = opts.lod ? 1 : 0;
      let color = opts.color;
      if (color === undefined || color === null) {
        const rng = new VH.RNG((opts.seed || 0) >>> 0);
        rng.next();
        color = spec.palette[Math.floor(rng.next() * spec.palette.length) % spec.palette.length];
      }
      this.color = color;
      const B = buildBody(id, this.lod, color);
      this.stats = { triangles: B.tris, buildMs: B.ms };
      this.finish = d.finishFor ? d.finishFor(color) : d.finish || '';
      this.livery = !!d.livery && !d.respray; // the colours are painted into the body: no respray (unless it can be rebuilt in a new one)
      this._paintHex = d.livery ? 0xffffff : color;
      this._paintShared = paintMaterial(this._paintHex, this.finish);
      this._dmgMat = null;
      this.le = new Float32Array(GROUPS * 3);
      this.lightMat = lightsMaterial(this.le);

      this.root = new THREE.Group();
      this.root.name = 'car-' + id;
      this.body = new THREE.Group();
      this.body.name = 'car-body';
      this.root.add(this.body);
      this.meshes = [];
      const mk = (geo, mat, parent, name) => {
        const m = new THREE.Mesh(geo, mat);
        m.name = name;
        m.castShadow = true;
        m.receiveShadow = true;
        parent.add(m);
        this.meshes.push(m);
        return m;
      };
      this._B = B;
      this._doors = null; // built the first time a door opens (doorPivot)
      this._doorOpen = [false, false];
      this.paintMesh = mk(B.paint, this._paintShared, this.body, 'paint');
      this.trimMesh = mk(B.trim, trimMaterial(), this.body, 'trim');
      this.lightsMesh = mk(B.lights, this.lightMat, this.body, 'lights');
      // The glass: see-through over the cut cabin (glassMaterial), else opaque like the trim. Casts no shadow.
      this.glassMesh = B.glass ? mk(B.glass, B.seeThrough ? glassMaterial() : trimMaterial(), this.body, 'glass') : null;
      if (this.glassMesh) this.glassMesh.castShadow = false;

      // The wheels: one mesh (wheelSet). Each keeps its pivot (steer, rotation.y) and spin (rotation.x)
      // for vehicle.js to turn; _syncWheels copies them into the mesh's uniforms as it is drawn.
      this._wU = { uWC: { value: B.wheels.map((w) => new THREE.Vector3(w.x, w.radius, w.z)) }, uWR: { value: B.wheels.map(() => new THREE.Vector4(1, 0, 1, 0)) } };
      this.wheelMat = wheelMaterial(this._wU);
      const ws = wheelSet(id, B);
      this.wheelMesh = mk(ws, this.wheelMat, this.root, 'wheels');
      this.wheelMesh.onBeforeRender = () => this._syncWheels();
      this.stats.triangles += ws.userData.tris;
      this.wheels = [];
      for (const w of B.wheels) {
        const pivot = new THREE.Group();
        pivot.position.set(w.x, w.radius, w.z);
        const spin = new THREE.Object3D();
        pivot.add(spin);
        this.root.add(pivot);
        this.wheels.push({ pivot, spin, mesh: this.wheelMesh, x: w.x, z: w.z, radius: w.radius, width: w.width, front: w.front });
      }
      this.stats.drawCalls = this.meshes.length;

      const seatZ = d.seatZ === undefined ? 0 : d.seatZ;
      const A = B.anchors;
      this.anchors = {
        driverSeat: new THREE.Vector3(0.37, d.sill + 0.34, seatZ),
        doorLeft: new THREE.Vector3(d.W / 2 + 0.45, 0, seatZ + 0.25),
        doorRight: new THREE.Vector3(-d.W / 2 - 0.45, 0, seatZ + 0.25),
        headlights: A.headlights.map((v) => v.clone()),
        taillights: A.taillights.map((v) => v.clone()),
        exhaust: A.exhaust.map((v) => v.clone()),
        siren: A.siren ? A.siren.clone() : null,
      };
      this.state = { head: false, brake: false, reverse: false, siren: null, damage: 0 };
      this.sirenState = { red: 0, blue: 0 };
      this._apply();
    }

    _syncWheels() {
      const R = this._wU.uWR.value;
      for (let i = 0; i < this.wheels.length; i++) {
        const w = this.wheels[i], st = w.pivot.rotation.y, sp = w.spin.rotation.x;
        R[i].set(Math.cos(st), Math.sin(st), Math.cos(sp), Math.sin(sp));
      }
      this.wheelMat.uniformsNeedUpdate = true;
    }

    _set(g, v) {
      this.le[g * 3] = v[0];
      this.le[g * 3 + 1] = v[1];
      this.le[g * 3 + 2] = v[2];
    }

    _apply() {
      const s = this.state;
      this._set(G.NONE, E.zero);
      this._set(G.HEAD, s.head ? E.headOn : E.headOff);
      this._set(G.DRL, s.head ? E.drlOn : E.drlOff);
      this._set(G.TAIL, s.brake ? E.tailBrake : s.head ? E.tailRun : E.tailOff);
      this._set(G.REVERSE, s.reverse ? E.revOn : E.revOff);
      this._set(G.SIGN, s.head ? E.signOn : E.signDay);
      this._set(G.PLATE, s.head ? E.plateOn : E.zero);
      this._set(G.AMBER, s.head ? E.amberOn : E.amberOff);
      const r = this.sirenState;
      const medic = this.spec.siren === 'medic';
      this._set(G.RED, r.red ? E.red : E.sirenOff);
      this._set(G.BLUE, r.blue ? E.blue : E.sirenOff);
      this._set(G.WHITE, medic && r.blue ? E.white : E.sirenOff);
    }

    setHeadlights(on) {
      on = !!on;
      if (on !== this.state.head) {
        this.state.head = on;
        this._apply();
      }
    }
    setBrake(on) {
      on = !!on;
      if (on !== this.state.brake) {
        this.state.brake = on;
        this._apply();
      }
    }
    setReverse(on) {
      on = !!on;
      if (on !== this.state.reverse) {
        this.state.reverse = on;
        this._apply();
      }
    }

    /**
     * Emergency lights. t = time in seconds (null = off). Sides alternate
     * 2.5 times a second; each side's turn is a quad flash (four strobes).
     * Returns { red, blue } (0 or 1) so the game can drive a real light.
     * For the ambulance, "blue" is its white phase.
     */
    setSiren(t) {
      if (!this.spec.siren) return null;
      const r = this.sirenState;
      let red = 0, blue = 0;
      if (t !== null && t !== undefined && isFinite(t)) {
        const cyc = (((t * 1.25) % 1) + 1) % 1;
        const k = ((cyc % 0.5) * 2) * 4;
        const on = k - Math.floor(k) < 0.55 ? 1 : 0;
        red = cyc < 0.5 ? on : 0;
        blue = cyc < 0.5 ? 0 : on;
      }
      if (red !== r.red || blue !== r.blue) {
        r.red = red;
        r.blue = blue;
        this._apply();
      }
      return r;
    }

    // ------------------------------------------------------------ doors
    /**
     * The front door on one side (1 = driver's, -1 = passenger's) as a
     * hinged part of the car: a Group at the hinge, the door cut from the
     * body inside it. Turn it (rotation.y to swing it open) and call
     * setDoorOpen while it isn't shut.
     */
    doorPivot(side) {
      if (!this._doors) this._buildDoors();
      return this._doors.pivots[side > 0 ? 0 : 1];
    }

    _buildDoors() {
      const parts = doorParts(this.id, this._B);
      const IM = interiorMats();
      const pivots = [];
      this._doorPaint = [];
      for (let k = 0; k < 2; k++) {
        const h = parts.hinge[k];
        const pivot = new THREE.Group();
        pivot.name = 'door-' + (k ? 'right' : 'left');
        pivot.position.copy(h);
        const add = (geo, mat, name) => {
          const m = new THREE.Mesh(geo, mat);
          m.name = name;
          m.position.set(-h.x, -h.y, -h.z); // the geometry stays in car space (dents line up)
          m.castShadow = true;
          m.receiveShadow = true;
          pivot.add(m);
          return m;
        };
        const D = parts.doors[k];
        this._doorPaint.push(add(D.paint, this.paintMesh.material, 'door-paint'));
        add(D.trim, trimMaterial(), 'door-trim');
        add(D.lights, this.lightMat, 'door-lights');
        if (D.glass) add(D.glass, this.glassMesh.material, 'door-glass').castShadow = false;
        // The inside of the door: the same shell, seen from behind, in dark trim.
        add(D.paint, IM.card, 'door-card').castShadow = false;
        add(D.trim, IM.card, 'door-card-glass').castShadow = false;
        pivot.visible = false;
        this.body.add(pivot);
        pivots.push(pivot);
      }
      const cabin = new THREE.Group();
      cabin.name = 'cabin';
      cabin.add(new THREE.Mesh(parts.interior.tub, IM.tub));
      if (!this._B.interior && !DEFS[this.id].openDoor) cabin.add(new THREE.Mesh(parts.interior.furniture, IM.seat)); // (else the trim has them)
      cabin.visible = false;
      this.body.add(cabin);
      this._doors = { parts, pivots, cabin };
    }

    /** Open (any amount) or shut: while either door is open the body has its openings and the cabin shows. */
    setDoorOpen(side, open) {
      if (open && this._isFar) this.setFar(false); // (the far trim is the shut car's)
      if (!this._doors) this._buildDoors();
      this._doorOpen[side > 0 ? 0 : 1] = !!open;
      const any = this._doorOpen[0] || this._doorOpen[1];
      const D = this._doors;
      if (any === !!D.cut) return;
      D.cut = any;
      const B = this._B, P = D.parts.body;
      this.paintMesh.geometry = any ? P.paint : B.paint;
      this.trimMesh.geometry = any ? P.trim : B.trim;
      this.lightsMesh.geometry = any ? P.lights : B.lights;
      if (this.glassMesh) this.glassMesh.geometry = any ? P.glass : B.glass;
      for (const pv of D.pivots) {
        pv.visible = any;
        if (!any) pv.rotation.set(0, 0, 0);
      }
      D.cabin.visible = any;
    }

    _syncDoorPaint() {
      if (this._doorPaint) for (const m of this._doorPaint) m.material = this.paintMesh.material;
      if (this.kitPaint) this.kitPaint.material = this.paintMesh.material; // (a body kit's painted parts: tuning.js)
    }

    /** A new coat of paint (the body shop). Liveries can't be resprayed (false), unless their def says respray. */
    setColor(hex) {
      const d = DEFS[this.id];
      if (d.livery && !d.respray) return false;
      if (d.livery) {
        // Colours painted into the body round its stripes (the Torrent): rebuild it in the new colour.
        if (this._doors) {
          for (const pv of this._doors.pivots) this.body.remove(pv);
          this.body.remove(this._doors.cabin);
          this._doors = null;
          this._doorPaint = null;
          this._doorOpen = [false, false];
        }
        this.color = hex;
        this._B = buildBody(this.id, this.lod, hex);
        this.paintMesh.geometry = this._B.paint;
        this.trimMesh.geometry = this._B.trim;
        this.lightsMesh.geometry = this._B.lights;
        if (this.glassMesh) this.glassMesh.geometry = this._B.glass;
        if (this._farMesh && this._isFar) this._farMesh.geometry = farTrim(this, this._isFar === 2 ? buildBody(this.id, 1, hex) : this._B);
        return true;
      }
      this.color = hex;
      this.finish = this._finishSet || (d.finishFor ? d.finishFor(hex) : d.finish || '');
      this._paintHex = hex;
      this._paintShared = paintMaterial(hex, this.finish, this._liv);
      if (this._dmgMat) this._dmgMat.dispose();
      this._dmgMat = null;
      this.paintMesh.material = this._paintShared;
      this.setDamage(this.state.damage);
      this._syncDoorPaint();
      return true;
    }

    /**
     * The tuning shop's paint (tuning.js): a colour, a finish ('' for the car's own: gloss, metallic, matte,
     * pearl, chrome) and a livery { id, c2 } in a second colour (or null). A livery body can't take it (false).
     */
    setPaint(hex, finish, livery) {
      const d = DEFS[this.id];
      if (d.livery) return false;
      this._finishSet = finish || '';
      this._liv = livery && livery.id ? { id: livery.id, c2: livery.c2 >>> 0, dim: [+(d.W / 2).toFixed(3), +this.spec.height.toFixed(3), +(d.L / 2).toFixed(3)] } : null;
      return this.setColor(hex);
    }

    /** The tuning shop's rims (tuning.js): a WHEEL_STYLES name, or null for the car's own. */
    setWheels(style) {
      style = style && WHEEL_STYLES[style] ? style : null;
      if (style === (this.wheelStyle || null)) return;
      this.wheelStyle = style;
      this.wheelMesh.geometry = wheelSet(this.id, this._B, style);
    }

    /** Window tint (tuning.js): 0 the car's own glass, 1..3 darker. One shared material per level. */
    setTint(level) {
      level = clamp(level | 0, 0, 3);
      if (!this.glassMesh || level === (this.tint || 0)) return;
      this.tint = level;
      this.glassMesh.material = tintMaterial(this._B.seeThrough, level);
      if (this._doors) for (const pv of this._doors.pivots) for (const m of pv.children) if (m.name === 'door-glass') m.material = this.glassMesh.material;
    }

    /** 0..1: dents at the nose and tail, darker, rougher, dulled paint. */
    setDamage(dmg) {
      dmg = clamp(+dmg || 0, 0, 1);
      this.state.damage = dmg;
      if (dmg > 0.02) {
        if (!this._dmgMat) {
          this._dmgMat = damagedPaintMaterial(this._paintHex, this.finish, this.spec.length / 2, this._liv);
          this.paintMesh.material = this._dmgMat;
        }
        this._dmgMat.userData.uniforms.uDamage.value = dmg;
      } else if (this._dmgMat) {
        this.paintMesh.material = this._paintShared;
        this._dmgMat.dispose();
        this._dmgMat = null;
      }
      this._syncDoorPaint();
    }

    setVisible(v) {
      this.root.visible = !!v;
    }

    /** cast: true or 2 every part; 1 the body shell alone (it carries the whole silhouette); false none. */
    setShadows(cast) {
      for (const m of this.meshes) m.castShadow = m !== this.glassMesh && (cast === true || cast >= 2 || (!!cast && m === this.paintMesh));
    }

    /**
     * Far off (vehicles.js: past 70 m, where it casts no shadow either) the trim and the wheels are drawn
     * as one mesh at rest (the wheels' turn and spin are under a pixel there): 3 draw calls, not 7.
     * Level 2 (further still, vehicles.js) draws the low-detail build of the same car (LODQ[1]: a quarter of
     * the triangles; its bevels and curve steps are under a pixel or two there). true means level 1.
     */
    setFar(on) {
      let level = on === true ? 1 : +on || 0;
      if (this._doors && this._doors.cut) level = 0;
      if (this.lod) level = Math.min(level, 1); // (already the low-detail build)
      // Never build one in play (a stall): the title screen and the pause menu build them (prebuildNext).
      if (level === 2 && !VH.CarModels.isBuilt(this.id, this.color, 1)) level = 1;
      if (level === (this._isFar || 0)) return;
      this._isFar = level;
      const B = level === 2 ? buildBody(this.id, 1, this.color) : this._B;
      if (level) {
        if (!this._farMesh) {
          this._farMesh = new THREE.Mesh(farTrim(this, B), trimMaterial());
          this._farMesh.name = 'trim-far';
          this._farMesh.castShadow = false;
          this._farMesh.receiveShadow = true;
          this.body.add(this._farMesh);
        }
        this._farMesh.geometry = farTrim(this, B); // (a livery respray builds a new body)
      }
      if (!this._doors || !this._doorOpen.some(Boolean)) {
        this.paintMesh.geometry = B.paint;
        this.lightsMesh.geometry = B.lights;
      }
      if (this._farMesh) this._farMesh.visible = !!level;
      this.trimMesh.visible = !level;
      this.wheelMesh.visible = !level;
      if (this.glassMesh) this.glassMesh.visible = !level;
    }

    dispose() {
      if (this.root.parent) this.root.parent.remove(this.root);
      this.lightMat.dispose();
      this.wheelMat.dispose();
      if (this._dmgMat) this._dmgMat.dispose();
      this._dmgMat = null;
    }
  }

  // ----------------------------------------------------------------- API
  VH.CarModels = {
    TYPES,
    DEFS, // shapes (vehicles/entry.js fits the opening doors to the windows)
    GROUPS: G,
    /** For tuning.js: the shared trim material (its body kits are trim, colour per vertex), the rim styles. */
    trimMaterial() {
      return trimMaterial();
    },
    wheelStyles() {
      return Object.keys(WHEEL_STYLES);
    },
    list() {
      return Object.keys(TYPES);
    },
    /** build(typeId, { color, seed, lod }) → CarModel. */
    build(typeId, opts) {
      if (!TYPES[typeId]) throw new Error('Unknown car type ' + typeId);
      return new CarModel(typeId, opts);
    },
    /** Build (and cache) the geometry for some types ahead of time. */
    prebuild(ids, lods) {
      for (const id of ids || Object.keys(TYPES)) {
        for (const lod of lods || [0, 1]) {
          const d = DEFS[id];
          buildBody(id, lod, d.livery ? TYPES[id].palette[0] : 0);
        }
      }
    },
    /** Build every low-detail body (every livery colour): CarModel.setFar draws them far off. */
    prebuildLow() {
      for (const id of Object.keys(TYPES)) {
        const d = DEFS[id];
        if (!d) continue;
        for (const hex of d.livery ? TYPES[id].palette : [0]) if (!this.isBuilt(id, hex, 1)) buildBody(id, 1, hex);
      }
    },
    /** Is this body built already (so build() will not stall the frame)? A livery is a body per colour. */
    isBuilt(id, color, lod) {
      const d = DEFS[id];
      return !!d && cache.bodies.has(id + '|' + (lod ? 1 : 0) + (d.livery ? '|' + color : ''));
    },
    /**
     * Build one body not yet built (every type's, every livery colour; lod 0, then the low-detail builds that
     * CarModel.setFar draws far off), or return false when all are.
     */
    prebuildNext() {
      if (cache.allBuilt) return false;
      for (const lod of [0, 1]) {
        for (const id of Object.keys(TYPES)) {
          const d = DEFS[id];
          if (!d) continue;
          for (const hex of d.livery ? TYPES[id].palette : [0]) {
            if (this.isBuilt(id, hex, lod)) continue;
            buildBody(id, lod, hex);
            return true;
          }
        }
      }
      cache.allBuilt = true;
      return false;
    },
    /** Free every cached geometry and shared material (for a full reload). */
    clearCache() {
      for (const b of cache.bodies.values()) {
        b.paint.dispose();
        b.trim.dispose();
        b.lights.dispose();
        if (b.glass) b.glass.dispose();
        if (b.interior) {
          b.interior.dispose();
          b.trimShell.dispose();
        }
      }
      for (const g of cache.wheels.values()) g.dispose();
      for (const g of cache.wheelSets.values()) g.dispose();
      cache.wheelSets.clear();
      for (const m of cache.paint.values()) m.dispose();
      if (cache.trim) cache.trim.dispose();
      if (cache.glass) cache.glass.dispose();
      cache.glass = null;
      if (cache.atlas) cache.atlas.dispose();
      cache.bodies.clear();
      cache.allBuilt = false;
      cache.wheels.clear();
      cache.paint.clear();
      cache.trim = null;
      cache.atlas = null;
    },
    CarModel,
  };
})();
