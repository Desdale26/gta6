/*
 * tools/carcheck.mjs — geometry checks for every vehicle model (the car-model pass, docs/dev/CARS.md).
 *
 *   cd /home/user/gta6 && nice -n -10 node vicehaven/tools/carcheck.mjs [options]
 *
 *   --only ids         comma list of model ids or groups (as tools/carshots.mjs: cars, fleet, bikes,
 *                      air, airside, tank, scenery, or ids such as peregrine, boat:ferry, gse:fuel)
 *   --label before     output: docs/dev/perf/car-check-<label>.json (everything) and .md (the table)
 *   --target src       src (index.html), dist or a path to any game .html
 *   --rays 48          rays per side of each view grid (14 view directions)
 *
 * Each model is spawned as the game spawns it (parked, asleep, its palest palette colour) on the
 * runway lot and measured in its own frame (+z forward, +x left, y up) from the meshes the game
 * draws. A small BVH over every drawn triangle makes the ray work cheap. Columns of the table:
 *
 *   calls/tris    draw calls and triangles near, and for a CarModel far 1 / far 2 (setFar: 70 m and
 *                 the low-detail build further out)
 *   degen         degenerate triangles (area under 1e-7 m², or an edge under 0.05 mm)
 *   holes %       rays from outside (14 directions, an orthographic grid each) whose first hit is a
 *                 back face of a one-sided material: the renderer culls it, so you see through the
 *                 skin there (a flipped face, a fold, an inside-out part). Per mille of hit rays.
 *   2-side bk     first hits on the back of a double-sided face (lit as if from inside)
 *   zfight ‰      first two front faces along a ray less than 1.2 mm apart with different colour or
 *                 finish (they flicker); "thin" 1.2-2.5 mm (they flicker past about 50 m)
 *   buried ‰      the body (paint) is hit first and a patch (trim / lights) lies under it within
 *                 2 cm: a decal, lamp, glass or seam that sinks into the panel
 *   open          open (boundary) edges on the closed body shells (CarModel lower body and cabin)
 *   float         parts (connected pieces) with nothing else within 1 cm: hanging in the air (patches
 *                 stand 3-8 mm off the panel by design)
 *   cross         parts that pass through the closed body or sink into it (20-80% of their points
 *                 inside the body shells; arch liners, wheels and the shells are left out): a glass,
 *                 lamp or decal patch that dips under the panel, a fin through the deck
 *   asym %        vertices with no mirror partner (x -> -x) within 1 cm, per part (paint / trim / lights)
 *   arch F/R      straight up from the tyre top: the gap to the first thing (the arch liner) and to the
 *                 first body panel (cm; "open" when nothing is there within 50 cm: the arch shows the
 *                 sky), and the tyre's outer face against the body side at the arch (cm, + = sticks out)
 *   contact       the lowest tyre point against the ground where the game parks it (cm)
 *   lod %         silhouette difference near vs far 2 (XOR over union, worst of 6 views)
 *   dark %        of the side and front views: near-black trim (not glass, tyres or liners) seen first;
 *                 glass %: glass seen first (the glass is opaque: nothing of the interior shows);
 *                 the JSON's darkPaint: the most body paint seen darkened to under 20% by the underside
 *                 shade (buildBody shadeUnder) from any view at or above the horizon (folded panels)
 *   profile       carmodels.js DEFS checks: an arch that cuts above the body line (cm of body over the
 *                 arch, negative = the arch breaks through the bonnet / deck), a self-crossing side
 *                 profile, a nose or tail pull-back that folds the skin (nose * 1.5 / endLen > 1), a
 *                 cabin wider than the body under it
 *
 * ONE browser at a time on this machine; this one is closed when the run ends.
 */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const pw = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

const argv = process.argv.slice(2);
const opt = (name, def) => {
  const i = argv.indexOf('--' + name);
  return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[i + 1] : def;
};
const label = opt('label', 'before');
const target = opt('target', 'src');
const want = opt('only', 'all');
const RAYS = +opt('rays', 48);
const file = target === 'src' ? path.join(ROOT, 'index.html') : target === 'dist' ? path.join(ROOT, 'dist/vicehaven.html') : path.resolve(target);
const HIGH = { quality: 'high', renderScale: 1.0, maxPixelRatio: 1.25, shadows: 'high', drawDistance: 950, antialias: true, propDensity: 1.0, effects: 'high' };

// carmodels.js's own contour() (pure maths), lifted from the source so the profile checks follow any change to it.
const src = fs.readFileSync(path.join(ROOT, 'js/vehicles/carmodels.js'), 'utf8');
const cStart = src.indexOf('  function contour(points, segs, maxSeg) {');
const cEnd = src.indexOf('\n  }\n', cStart) + 4;
const CONTOUR_SRC = cStart >= 0 ? src.slice(cStart, cEnd) : '';

// ------------------------------------------------------------------ in the page
function install(CONTOUR_SRC) {
  const g = VH.game;
  const CK = (window.CK = {});
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  let contour = null;
  try {
    // eslint-disable-next-line no-new-func
    contour = new Function('clamp', 'lerp', CONTOUR_SRC + '\nreturn contour;')(clamp, lerp);
  } catch (e) {
    contour = null;
  }
  const lumLin = (r, gg, b) => 0.2126 * r + 0.7152 * gg + 0.0722 * b;

  // ---------------------------------------------------------------- triangles of a model, in its frame
  function collect(root) {
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const P = [], info = [];
    const m = new THREE.Matrix4(), nm = new THREE.Matrix3();
    const a = new THREE.Vector3();
    const meshes = [];
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry || o.isInstancedMesh) return;
      for (let p = o; p && p !== root.parent; p = p.parent) if (!p.visible) return;
      meshes.push(o);
    });
    meshes.forEach((o, mi) => {
      m.multiplyMatrices(inv, o.matrixWorld);
      const geo = o.geometry, pos = geo.attributes.position, col = geo.attributes.color, rm = geo.attributes.aRM, lt = geo.attributes.aLight;
      const idx = geo.index;
      const n = idx ? idx.count : pos.count;
      const mat = Array.isArray(o.material) ? o.material[0] : o.material;
      const side = mat ? mat.side : 0;
      const matCol = mat && mat.color ? [mat.color.r, mat.color.g, mat.color.b] : [1, 1, 1];
      const vc = mat && mat.vertexColors;
      const name = o.name || (o.parent && o.parent.name) || 'mesh';
      for (let k = 0; k + 2 < n; k += 3) {
        let cr = 0, cg = 0, cb = 0, r0 = -1, lg = 0;
        for (let j = 0; j < 3; j++) {
          const vi = idx ? idx.getX(k + j) : k + j;
          a.fromBufferAttribute(pos, vi).applyMatrix4(m);
          P.push(a.x, a.y, a.z);
          if (vc && col) {
            cr += col.getX(vi) / 3;
            cg += col.getY(vi) / 3;
            cb += col.getZ(vi) / 3;
          }
          if (j === 0) {
            if (rm) r0 = rm.getX(vi);
            if (lt) lg = Math.round(lt.getX(vi));
          }
        }
        if (!(vc && col)) {
          cr = 1;
          cg = 1;
          cb = 1;
        }
        info.push({ mesh: mi, name, side, c: [cr * matCol[0], cg * matCol[1], cb * matCol[2]], rough: r0, light: lg });
      }
    });
    return { P: new Float32Array(P), info, meshes: meshes.map((o) => ({ name: o.name, tris: (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3, side: (Array.isArray(o.material) ? o.material[0] : o.material).side })) };
  }

  // ---------------------------------------------------------------- BVH
  function bvh(P) {
    const n = P.length / 9;
    const order = new Uint32Array(n);
    const cx = new Float32Array(n * 3);
    for (let t = 0; t < n; t++) {
      order[t] = t;
      for (let k = 0; k < 3; k++) cx[t * 3 + k] = (P[t * 9 + k] + P[t * 9 + 3 + k] + P[t * 9 + 6 + k]) / 3;
    }
    const nodes = [];
    const build = (s, e) => {
      const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      const c = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (let i = s; i < e; i++) {
        const t = order[i];
        for (let v = 0; v < 3; v++) for (let k = 0; k < 3; k++) {
          const q = P[t * 9 + v * 3 + k];
          if (q < b[k]) b[k] = q;
          if (q > b[k + 3]) b[k + 3] = q;
        }
        for (let k = 0; k < 3; k++) {
          const q = cx[t * 3 + k];
          if (q < c[k]) c[k] = q;
          if (q > c[k + 3]) c[k + 3] = q;
        }
      }
      const node = { b, s, e, l: -1, r: -1 };
      const id = nodes.length;
      nodes.push(node);
      if (e - s <= 4) return id;
      let ax = 0;
      if (c[4] - c[1] > c[3 + ax] - c[ax]) ax = 1;
      if (c[5] - c[2] > c[3 + ax] - c[ax]) ax = 2;
      const mid = (c[ax] + c[ax + 3]) / 2;
      let i = s, j = e - 1;
      while (i <= j) {
        if (cx[order[i] * 3 + ax] < mid) i++;
        else {
          const tmp = order[i];
          order[i] = order[j];
          order[j] = tmp;
          j--;
        }
      }
      let m = i;
      if (m === s || m === e) m = (s + e) >> 1;
      node.l = build(s, m);
      node.r = build(m, e);
      return id;
    };
    if (n) build(0, n);
    return { P, order, nodes, n };
  }
  const EPS = 1e-9;
  /** Every hit along a ray (t, triangle, facing: dot(face normal, dir)). */
  function hits(B, o, d, out) {
    out.length = 0;
    if (!B.n) return out;
    const P = B.P, stack = [0];
    const inv = [1 / d[0], 1 / d[1], 1 / d[2]];
    while (stack.length) {
      const nd = B.nodes[stack.pop()];
      const b = nd.b;
      let t0 = 0, t1 = 1e9;
      for (let k = 0; k < 3; k++) {
        let ta = (b[k] - o[k]) * inv[k], tb = (b[k + 3] - o[k]) * inv[k];
        if (ta > tb) { const q = ta; ta = tb; tb = q; }
        if (ta > t0) t0 = ta;
        if (tb < t1) t1 = tb;
        if (t0 > t1 + 1e-7) break;
      }
      if (t0 > t1 + 1e-7) continue;
      if (nd.l >= 0) {
        stack.push(nd.l, nd.r);
        continue;
      }
      for (let i = nd.s; i < nd.e; i++) {
        const t = B.order[i], q = t * 9;
        const e1x = P[q + 3] - P[q], e1y = P[q + 4] - P[q + 1], e1z = P[q + 5] - P[q + 2];
        const e2x = P[q + 6] - P[q], e2y = P[q + 7] - P[q + 1], e2z = P[q + 8] - P[q + 2];
        const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x;
        const det = e1x * px + e1y * py + e1z * pz;
        if (det > -EPS && det < EPS) continue;
        const id = 1 / det;
        const sx = o[0] - P[q], sy = o[1] - P[q + 1], sz = o[2] - P[q + 2];
        const u = (sx * px + sy * py + sz * pz) * id;
        if (u < 0 || u > 1) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
        const v = (d[0] * qx + d[1] * qy + d[2] * qz) * id;
        if (v < 0 || u + v > 1) continue;
        const tt = (e2x * qx + e2y * qy + e2z * qz) * id;
        if (tt <= 1e-6) continue;
        // Face normal e1 x e2 against the ray.
        const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
        out.push({ t: tt, tri: t, facing: nx * d[0] + ny * d[1] + nz * d[2] });
      }
    }
    out.sort((x, y) => x.t - y.t);
    return out;
  }
  /** Is there a triangle (not of component `skip`) within r of point p? */
  function near(B, comp, skip, p, r) {
    const P = B.P, stack = [0];
    const r2 = r * r;
    const a = new THREE.Vector3(), bb = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3(), tri = new THREE.Triangle();
    const pt = new THREE.Vector3(p[0], p[1], p[2]);
    while (stack.length) {
      const nd = B.nodes[stack.pop()];
      const b = nd.b;
      let dd = 0;
      for (let k = 0; k < 3; k++) {
        const v = p[k] < b[k] ? b[k] - p[k] : p[k] > b[k + 3] ? p[k] - b[k + 3] : 0;
        dd += v * v;
      }
      if (dd > r2) continue;
      if (nd.l >= 0) {
        stack.push(nd.l, nd.r);
        continue;
      }
      for (let i = nd.s; i < nd.e; i++) {
        const t = B.order[i];
        if (comp[t] === skip) continue;
        const o = t * 9;
        a.set(P[o], P[o + 1], P[o + 2]);
        bb.set(P[o + 3], P[o + 4], P[o + 5]);
        c.set(P[o + 6], P[o + 7], P[o + 8]);
        tri.set(a, bb, c);
        tri.closestPointToPoint(pt, q);
        if (q.distanceToSquared(pt) <= r2) return true;
      }
    }
    return false;
  }

  // ---------------------------------------------------------------- connected pieces (welded by position)
  function components(P) {
    const n = P.length / 9;
    const key = (i) => Math.round(P[i] * 1e4) + ',' + Math.round(P[i + 1] * 1e4) + ',' + Math.round(P[i + 2] * 1e4);
    const vid = new Map();
    const tv = new Int32Array(n * 3);
    for (let t = 0; t < n; t++) for (let v = 0; v < 3; v++) {
      const k = key(t * 9 + v * 3);
      let id = vid.get(k);
      if (id === undefined) {
        id = vid.size;
        vid.set(k, id);
      }
      tv[t * 3 + v] = id;
    }
    const par = new Int32Array(vid.size);
    for (let i = 0; i < par.length; i++) par[i] = i;
    const find = (x) => {
      while (par[x] !== x) {
        par[x] = par[par[x]];
        x = par[x];
      }
      return x;
    };
    for (let t = 0; t < n; t++) {
      const a = find(tv[t * 3]), b = find(tv[t * 3 + 1]), c = find(tv[t * 3 + 2]);
      par[b] = a;
      par[find(c)] = a;
    }
    const comp = new Int32Array(n);
    const ids = new Map();
    for (let t = 0; t < n; t++) {
      const r = find(tv[t * 3]);
      let id = ids.get(r);
      if (id === undefined) {
        id = ids.size;
        ids.set(r, id);
      }
      comp[t] = id;
    }
    return { comp, count: ids.size, tv };
  }

  /** Boundary edges of the triangles in `set` (welded vertex ids). */
  // holes: the window openings cut from a cabin (CarModel._B.holes, plane volumes): their rims are not cracks.
  function openEdges(P, tv, set, holes) {
    const e = new Map();
    for (const t of set) for (let k = 0; k < 3; k++) {
      const a = tv[t * 3 + k], b = tv[t * 3 + ((k + 1) % 3)];
      const key = a < b ? a + '_' + b : b + '_' + a;
      e.set(key, (e.get(key) || 0) + 1);
    }
    let open = 0, len = 0;
    const where = [];
    const vpos = new Map();
    for (const t of set) for (let k = 0; k < 3; k++) vpos.set(tv[t * 3 + k], [P[t * 9 + k * 3], P[t * 9 + k * 3 + 1], P[t * 9 + k * 3 + 2]]);
    for (const [key, c] of e) {
      if (c !== 1) continue;
      const [a, b] = key.split('_').map(Number);
      const pa = vpos.get(a), pb = vpos.get(b);
      if (holes) {
        const m = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2, (pa[2] + pb[2]) / 2];
        if (holes.some((H) => H.every((pl) => pl[0] * m[0] + pl[1] * m[1] + pl[2] * m[2] + pl[3] > -0.003))) continue;
      }
      open++;
      len += Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]);
      if (where.length < 6) where.push(pa.map((q) => +q.toFixed(2)));
    }
    return { open, len: +len.toFixed(2), where };
  }

  // ---------------------------------------------------------------- silhouettes (far LOD)
  let silRT = null;
  function silhouettes(root, views) {
    const R = g.renderer.renderer;
    const Wd = 200, Hd = 120;
    if (!silRT) silRT = new THREE.WebGLRenderTarget(Wd, Hd);
    const sc = new THREE.Scene();
    sc.background = new THREE.Color(0);
    sc.overrideMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    const parent = root.parent;
    const pos = root.position.clone(), rot = root.rotation.clone();
    sc.add(root);
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
    const cam = new THREE.OrthographicCamera(-r * 1.67, r * 1.67, r, -r, 0.01, r * 10);
    const masks = [];
    const buf = new Uint8Array(Wd * Hd * 4);
    const prev = R.getRenderTarget();
    for (const v of views) {
      cam.position.set(c.x + v[0] * r * 3, c.y + v[1] * r * 3, c.z + v[2] * r * 3);
      cam.lookAt(c);
      cam.updateMatrixWorld();
      R.setRenderTarget(silRT);
      R.clear();
      R.render(sc, cam);
      R.readRenderTargetPixels(silRT, 0, 0, Wd, Hd, buf);
      const m = new Uint8Array(Wd * Hd);
      for (let i = 0; i < Wd * Hd; i++) m[i] = buf[i * 4] > 127 ? 1 : 0;
      masks.push(m);
    }
    R.setRenderTarget(prev);
    sc.remove(root);
    if (parent) parent.add(root);
    root.position.copy(pos);
    root.rotation.copy(rot);
    root.updateMatrixWorld(true);
    return masks;
  }
  const SIL_VIEWS = [[0, 0.15, 1], [0, 0.15, -1], [1, 0.15, 0], [0.7, 0.3, 0.7], [-0.7, 0.3, -0.7], [0.05, 1, 0.02]];

  // ---------------------------------------------------------------- the profile (DEFS) checks
  function profileChecks(d) {
    const out = { flags: [] };
    if (!contour) {
      out.flags.push('contour() not found');
      return out;
    }
    const zF = d.L / 2 - d.fo, zR = -d.L / 2 + d.ro;
    const gapF = d.archGap === undefined ? 0.06 : d.archGap;
    const gapR = d.archGapR === undefined ? gapF : d.archGapR;
    const raF = d.R + gapF, raR = d.R + gapR;
    const body = contour(d.body, 3, 0.05);
    // The body's top line: the highest point of the plain profile at each z (without the arches).
    const topAt = (z) => {
      let best = -Infinity;
      for (let i = 0; i < body.length; i++) {
        const p = body[i], q = body[(i + 1) % body.length];
        if ((p[0] - z) * (q[0] - z) > 0 || p[0] === q[0]) continue;
        const y = lerp(p[1], q[1], (z - p[0]) / (q[0] - p[0]));
        if (y > best) best = y;
      }
      return best;
    };
    const arches = [['F', zF, raF]];
    if (!d.noRearArch) arches.push(['R', zR, raR]);
    out.arch = {};
    for (const [nm, zc, ra] of arches) {
      // Metal over the arch: the body top minus the arch at each angle (worst one).
      let worst = Infinity, at = null;
      for (let k = 1; k < 36; k++) {
        const a = (k / 36) * Math.PI;
        const z = zc + ra * Math.cos(a), y = d.R + ra * Math.sin(a);
        const top = topAt(z);
        if (top === -Infinity) continue;
        const m = top - y;
        if (m < worst) {
          worst = m;
          at = +z.toFixed(2);
        }
      }
      out.arch[nm] = { over: +(worst * 100).toFixed(1), at, top: +(topAt(zc) * 100).toFixed(1), archTop: +((d.R + ra) * 100).toFixed(1) };
      if (worst < 0.04) out.flags.push(`${nm} arch ${worst < 0 ? 'breaks through the body line' : 'leaves under 4 cm of body'} (${(worst * 100).toFixed(1)} cm at z ${at})`);
    }
    // The whole side profile with the arches, as buildBody makes it: does it cross itself?
    const pts = d.body.concat(d.noRearArch ? [{ arch: [zF, d.R, raF], y: d.sill }] : [{ arch: [zR, d.R, raR], y: d.sill }, { arch: [zF, d.R, raF], y: d.sill }]);
    const full = contour(pts, 3, 0.3);
    let crossings = 0;
    const cr = [];
    const seg = (p, q, r, s) => {
      const d1 = (s[0] - r[0]) * (p[1] - r[1]) - (s[1] - r[1]) * (p[0] - r[0]);
      const d2 = (s[0] - r[0]) * (q[1] - r[1]) - (s[1] - r[1]) * (q[0] - r[0]);
      const d3 = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
      const d4 = (q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]);
      return d1 * d2 < 0 && d3 * d4 < 0;
    };
    for (let i = 0; i < full.length; i++) {
      for (let j = i + 2; j < full.length; j++) {
        if (i === 0 && j === full.length - 1) continue;
        if (seg(full[i], full[(i + 1) % full.length], full[j], full[(j + 1) % full.length])) {
          crossings++;
          if (cr.length < 4) cr.push([+full[i][0].toFixed(2), +full[i][1].toFixed(2)]);
        }
      }
    }
    out.crossings = crossings;
    if (crossings) out.flags.push(`side profile crosses itself ${crossings}x near ${JSON.stringify(cr)}`);
    const endLen = d.endLen || 0.5;
    for (const k of ['nose', 'tail']) {
      if (!d[k]) continue;
      const fold = (d[k] * 1.5) / endLen;
      out[k + 'Fold'] = +fold.toFixed(2);
      if (fold > 1) out.flags.push(`${k} pull-back folds the skin (${k} ${d[k]} * 1.5 / endLen ${endLen} = ${fold.toFixed(2)})`);
    }
    if (d.cabin) {
      const c = d.cabin;
      let worst = 0, at = null;
      for (const p of c.pts) {
        const z = p[0];
        const keyedAt = (ks) => {
          if (z <= ks[0][0]) return ks[0][1];
          for (let i = 1; i < ks.length; i++) if (z <= ks[i][0]) {
            const t = clamp((z - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0]), 0, 1);
            return lerp(ks[i - 1][1], ks[i][1], t * t * (3 - 2 * t));
          }
          return ks[ks.length - 1][1];
        };
        const pm = d.plan ? (() => {
          let ks = d.plan;
          if (z <= ks[0][0]) return ks[0][1];
          for (let i = 1; i < ks.length; i++) if (z <= ks[i][0]) {
            const t = clamp((z - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0]), 0, 1);
            return lerp(ks[i - 1][1], ks[i][1], t * t * (3 - 2 * t));
          }
          return ks[ks.length - 1][1];
        })() : 1;
        const tb = d.tumble ? 1 - d.tumble[2] * (c.y0 > d.tumble[1] ? 1 : c.y0 < d.tumble[0] ? 0 : (c.y0 - d.tumble[0]) / (d.tumble[1] - d.tumble[0])) : 1;
        const bodyHalf = (d.W / 2) * pm * tb;
        const cabHalf = (c.width / 2) * (c.plan ? keyedAt(c.plan) : 1); // (the cabin's own plan narrows it too)
        if (cabHalf - bodyHalf > worst) {
          worst = cabHalf - bodyHalf;
          at = z;
        }
      }
      if (worst > 0.01) out.flags.push(`cabin wider than the body under it by ${(worst * 100).toFixed(1)} cm a side (z ${at})`);
      out.cabinOver = +(worst * 100).toFixed(1);
    }
    return out;
  }

  // ---------------------------------------------------------------- one model
  CK.check = (id, opts) => {
    const RAYS = opts.rays;
    const res = { id };
    const t0 = performance.now();
    // Spawn as the game does, on the lot (carshots.mjs CS.spawn).
    const s = { x: -200, z: -1450 };
    let v = null, root;
    if (id.startsWith('boat:')) {
      const b = g.districtSystems.bayboats.boats.find((q) => q.B.kind === id.slice(5));
      root = b.root.clone();
      root.position.set(s.x, 0, s.z);
      root.visible = true;
      g.scene.add(root);
    } else if (id.startsWith('gse:')) {
      root = new THREE.Group();
      const m = new THREE.Mesh(VH.Airside.gseGeometry(id.slice(4)), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.12 }));
      root.add(m);
      root.position.set(s.x, 0, s.z);
      g.scene.add(root);
    } else {
      const pal = (VH.CarModels.TYPES[id].palette || []).slice();
      const lum = (h) => ((h >> 16) & 255) * 0.3 + ((h >> 8) & 255) * 0.59 + (h & 255) * 0.11;
      const o = { persistent: true, sleeping: true, role: 'parked', seed: 7 };
      if (pal.length) o.color = pal.sort((a, b) => lum(b) - lum(a))[0];
      for (const q of g.vehicles.list.slice()) if (Math.hypot(q.pos.x - s.x, q.pos.z - s.z) < 40) g.vehicles.remove(q);
      v = g.vehicles.spawn(id, s.x, s.z, 0, o);
      g.advance(1.5);
      root = v.model.root;
    }
    const M = v ? v.model : null;
    // A bike parked leans onto its side stand: measure it upright (bikes.js turns model.body about z).
    if (v && v.twoWheeler && M.body) {
      M.body.rotation.z = 0;
      M.body.updateMatrixWorld(true);
    }
    const isCar = !!(M && M.setFar);
    const D = VH.CarModels.DEFS[id];
    if (isCar) M.setFar(0);
    // Counts.
    const counts = (r) => {
      let calls = 0, tris = 0;
      r.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        for (let p = o; p && p !== r.parent; p = p.parent) if (!p.visible) return;
        calls++;
        tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      });
      return { calls, tris: Math.round(tris) };
    };
    res.near = counts(root);
    if (isCar) {
      M.setFar(1);
      res.far1 = counts(root);
      M.setFar(2);
      res.far2 = counts(root);
      res.far2built = M._isFar === 2;
      M.setFar(0);
    }
    // Contact: the lowest tyre point against the ground there.
    const gy = g.world.physics.groundHeight(s.x, s.z, 3);
    const wheels = [];
    if (M && M.wheels) {
      root.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
      for (const w of M.wheels) {
        const obj = w.pivot || w.mesh;
        if (!obj || !obj.getWorldPosition) continue;
        const wp = obj.getWorldPosition(new THREE.Vector3());
        const lp = wp.clone().applyMatrix4(inv);
        wheels.push({ x: lp.x, y: lp.y, z: lp.z, r: w.radius || lp.y, w: w.width || 0.22, front: !!w.front, worldLow: wp.y - (w.radius || 0) - gy });
      }
      if (wheels.length) res.contact = +((Math.min(...wheels.map((w) => w.worldLow))) * 100).toFixed(1);
    }

    // Triangles in the model frame.
    const T = collect(root);
    const n = T.P.length / 9;
    res.meshes = T.meshes;
    // Degenerate triangles.
    let degen = 0;
    for (let t = 0; t < n; t++) {
      const o = t * 9, P = T.P;
      const ux = P[o + 3] - P[o], uy = P[o + 4] - P[o + 1], uz = P[o + 5] - P[o + 2];
      const vx = P[o + 6] - P[o], vy = P[o + 7] - P[o + 1], vz = P[o + 8] - P[o + 2];
      const ar = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
      const e1 = Math.hypot(ux, uy, uz), e2 = Math.hypot(vx, vy, vz), e3 = Math.hypot(P[o + 6] - P[o + 3], P[o + 7] - P[o + 4], P[o + 8] - P[o + 5]);
      if (ar < 1e-7 || Math.min(e1, e2, e3) < 5e-5) degen++;
    }
    res.degen = degen;
    const B = bvh(T.P);
    const kindOf = (t) => {
      const i = T.info[t];
      const nm = i.name;
      if (nm === 'wheel' || /wheel|tyre|tire/i.test(nm)) return 'wheel';
      if (isCar) {
        if (nm === 'paint') return 'paint';
        if (nm === 'lights') return 'lights';
        if (Math.abs(i.rough - 0.03) < 0.002) return 'glass';
        if (Math.abs(i.rough - 0.91) < 0.003) return 'tyre';
        if (Math.abs(i.rough - 0.9) < 0.003 && lumLin(i.c[0], i.c[1], i.c[2]) < 0.003) return 'liner';
        return 'trim';
      }
      return /glass|window/i.test(nm) ? 'glass' : /light|lamp/i.test(nm) ? 'lights' : 'body';
    };
    const kinds = new Array(n);
    for (let t = 0; t < n; t++) kinds[t] = kindOf(t);
    const box = new THREE.Box3();
    for (let k = 0; k < T.P.length; k += 3) box.expandByPoint(new THREE.Vector3(T.P[k], T.P[k + 1], T.P[k + 2]));
    const cen = box.getCenter(new THREE.Vector3()), rad = box.getSize(new THREE.Vector3()).length() / 2;
    res.size = box.getSize(new THREE.Vector3()).toArray().map((q) => +q.toFixed(2));

    // ------------- the ray grids from 14 directions
    const dirs = [];
    for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -0.35, 0.94], [0, 0, 1], [0, 0, -1]]) dirs.push(d);
    for (const sx of [1, -1]) for (const sz of [1, -1]) {
      dirs.push([sx * 0.66, 0.35, sz * 0.66]);
      dirs.push([sx * 0.69, -0.2, sz * 0.69]);
    }
    const hl = [];
    let hitRays = 0, holes = 0, back2 = 0, zf = 0, thin = 0, buried = 0;
    const holeAt = [], zfAt = [], buriedAt = [];
    const viewStats = {};
    const cell = (2 * rad) / RAYS;
    const pushAt = (arr, p, extra) => {
      if (arr.length < 400) arr.push([+p[0].toFixed(2), +p[1].toFixed(2), +p[2].toFixed(2), extra]);
    };
    for (const d0 of dirs) {
      const l = Math.hypot(d0[0], d0[1], d0[2]);
      const d = [-d0[0] / l, -d0[1] / l, -d0[2] / l]; // rays travel toward the model from direction d0
      // A basis across the ray.
      const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      let ux = up[1] * d[2] - up[2] * d[1], uy = up[2] * d[0] - up[0] * d[2], uz = up[0] * d[1] - up[1] * d[0];
      const ul = Math.hypot(ux, uy, uz);
      ux /= ul; uy /= ul; uz /= ul;
      const vx = d[1] * uz - d[2] * uy, vy = d[2] * ux - d[0] * uz, vz = d[0] * uy - d[1] * ux;
      const vs = { rays: 0, paint: 0, glass: 0, dark: 0, tyre: 0, liner: 0, lights: 0, trim: 0, wheel: 0, body: 0, darkPaint: 0 };
      for (let i = 0; i < RAYS; i++) for (let j = 0; j < RAYS; j++) {
        const a = (i + 0.5) / RAYS * 2 - 1, b = (j + 0.5) / RAYS * 2 - 1;
        const o = [cen.x - d[0] * (rad + 2) + (ux * a + vx * b) * rad, cen.y - d[1] * (rad + 2) + (uy * a + vy * b) * rad, cen.z - d[2] * (rad + 2) + (uz * a + vz * b) * rad];
        hits(B, o, d, hl);
        if (!hl.length) continue;
        hitRays++;
        vs.rays++;
        // The first hit the renderer draws: a front face, or any face of a double-sided material.
        let first = -1;
        for (let k = 0; k < hl.length; k++) {
          const h = hl[k], inf = T.info[h.tri];
          if (h.facing < 0 || inf.side === 2) {
            first = k;
            break;
          }
          if (k === 0 && inf.side === 0 && !(hl[1] && hl[1].t - h.t < 1e-4 && hl[1].facing < 0)) {
            // The nearest surface is a culled back face (and no front face shares its place, as a
            // two-sided sail made of both windings does): the skin is see-through here.
            holes++;
            const p = [o[0] + d[0] * h.t, o[1] + d[1] * h.t, o[2] + d[2] * h.t];
            pushAt(holeAt, p, kinds[h.tri]);
          }
        }
        if (first < 0) continue;
        const h1 = hl[first], i1 = T.info[h1.tri], k1 = kinds[h1.tri];
        if (h1.facing > 0 && i1.side === 2) back2++;
        vs[k1 === 'trim' && lumLin(i1.c[0], i1.c[1], i1.c[2]) < 0.012 ? 'dark' : k1] = (vs[k1 === 'trim' && lumLin(i1.c[0], i1.c[1], i1.c[2]) < 0.012 ? 'dark' : k1] || 0) + 1;
        if (k1 === 'paint' && lumLin(i1.c[0], i1.c[1], i1.c[2]) < 0.2) vs.darkPaint++;
        const p1 = [o[0] + d[0] * h1.t, o[1] + d[1] * h1.t, o[2] + d[2] * h1.t];
        // The next front face behind it.
        for (let k = first + 1; k < hl.length; k++) {
          const h2 = hl[k];
          if (h2.facing >= 0 && T.info[h2.tri].side !== 2) continue;
          const gap = h2.t - h1.t;
          const i2 = T.info[h2.tri], k2 = kinds[h2.tri];
          const dc = Math.abs(i1.c[0] - i2.c[0]) + Math.abs(i1.c[1] - i2.c[1]) + Math.abs(i1.c[2] - i2.c[2]) + Math.abs(i1.rough - i2.rough) + (k1 !== k2 ? 1 : 0);
          if (gap < 1e-5 && i1.mesh === i2.mesh && dc < 0.02) break; // a shared edge
          if (dc > 0.03 && k1 !== 'wheel' && k2 !== 'wheel') {
            if (gap < 0.0012) {
              zf++;
              pushAt(zfAt, p1, k1 + '/' + k2);
            } else if (gap < 0.0025) thin++;
          }
          if (k1 === 'paint' && (k2 === 'trim' || k2 === 'lights' || k2 === 'glass') && gap < 0.02) {
            buried++;
            pushAt(buriedAt, p1, k2);
          }
          break;
        }
      }
      viewStats[d0.map((q) => q.toFixed(2)).join(',')] = vs;
    }
    const pm = (x) => +((1000 * x) / Math.max(1, hitRays)).toFixed(1);
    res.rays = hitRays;
    res.holes = pm(holes);
    res.back2 = pm(back2);
    res.zfight = pm(zf);
    res.thin = pm(thin);
    res.buried = pm(buried);
    // Where: cluster the sample points (10 cm cells), biggest first.
    const cluster = (arr) => {
      const m = new Map();
      for (const p of arr) {
        const k = Math.round(p[0] * 5) + ',' + Math.round(p[1] * 5) + ',' + Math.round(p[2] * 5);
        const e = m.get(k) || { n: 0, p: [p[0], p[1], p[2]], what: p[3] };
        e.n++;
        m.set(k, e);
      }
      return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 8).map((e) => ({ n: e.n, at: e.p, what: e.what }));
    };
    res.holeAt = cluster(holeAt);
    res.zfightAt = cluster(zfAt);
    res.buriedAt = cluster(buriedAt);
    // Views: the front, the side, the top as shares of hit rays.
    const share = (vs) => {
      const o = {};
      for (const k of Object.keys(vs)) if (k !== 'rays' && vs[k]) o[k] = +((100 * vs[k]) / vs.rays).toFixed(1);
      return o;
    };
    res.views = {};
    for (const [k, vs] of Object.entries(viewStats)) res.views[k] = share(vs);
    const vFront = viewStats['0.00,0.00,1.00'], vSide = viewStats['1.00,0.00,0.00'];
    res.darkFront = vFront && vFront.rays ? +((100 * (vFront.dark || 0)) / vFront.rays).toFixed(1) : 0;
    res.darkSide = vSide && vSide.rays ? +((100 * (vSide.dark || 0)) / vSide.rays).toFixed(1) : 0;
    res.glassFront = vFront && vFront.rays ? +((100 * (vFront.glass || 0)) / vFront.rays).toFixed(1) : 0;
    res.glassSide = vSide && vSide.rays ? +((100 * (vSide.glass || 0)) / vSide.rays).toFixed(1) : 0;
    let dpMax = 0;
    for (const [k, vs] of Object.entries(viewStats)) {
      const dy = +k.split(',')[1];
      if (vs.rays && dy >= 0 && dy < 0.9) dpMax = Math.max(dpMax, (100 * vs.darkPaint) / vs.rays);
    }
    res.darkPaint = +dpMax.toFixed(1);

    // ------------- pieces: floating, crossing the body, open edges on the shells
    const C = components(T.P);
    const pieces = [];
    for (let t = 0; t < n; t++) {
      const c = C.comp[t];
      let e = pieces[c];
      if (!e) e = pieces[c] = { id: c, tris: [], kind: kinds[t], col: T.info[t].c, mesh: T.info[t].name };
      e.tris.push(t);
    }
    // The body shells: the two biggest paint pieces (lower body, cabin) on a CarModel.
    let shells = [];
    if (isCar) shells = pieces.filter((p) => p.kind === 'paint').sort((a, b) => b.tris.length - a.tris.length).slice(0, D && D.cabin ? 2 : 1);
    res.open = 0;
    res.openLen = 0;
    res.openAt = [];
    for (const sh of shells) {
      const oe = openEdges(T.P, C.tv, sh.tris, M && M._B ? M._B.holes : null);
      res.open += oe.open;
      res.openLen += oe.len;
      res.openAt.push(...oe.where);
    }
    res.openLen = +res.openLen.toFixed(2);
    // Floating: every vertex of the piece more than 1 cm from any other piece (patches stand 3-8 mm off
    // the panel by design; wheels are left out: they hang on pivots and sit in their arches).
    const P = T.P;
    const floating = [];
    for (const pc of pieces) {
      if (!pc || pc.kind === 'wheel' || pc.kind === 'tyre') continue;
      if (shells.includes(pc)) continue;
      let attached = false;
      const step = Math.max(1, Math.floor(pc.tris.length / 30));
      for (let k = 0; k < pc.tris.length && !attached; k += step) {
        const t = pc.tris[k];
        for (let vv = 0; vv < 3 && !attached; vv++) {
          const q = [P[t * 9 + vv * 3], P[t * 9 + vv * 3 + 1], P[t * 9 + vv * 3 + 2]];
          if (near(B, C.comp, pc.id, q, 0.01)) attached = true;
        }
      }
      if (!attached) {
        // The other way round: another piece's point inside this one's box (an arm through a mirror head)
        // or within 1 cm of its surface.
        const bb0 = new THREE.Box3();
        for (const t of pc.tris) for (let vv = 0; vv < 3; vv++) bb0.expandByPoint(new THREE.Vector3(P[t * 9 + vv * 3], P[t * 9 + vv * 3 + 1], P[t * 9 + vv * 3 + 2]));
        const big = bb0.clone().expandByScalar(0.01);
        const PB = new Float32Array(pc.tris.length * 9);
        pc.tris.forEach((t, i) => PB.set(P.subarray(t * 9, t * 9 + 9), i * 9));
        const own = bvh(PB);
        const none = new Int32Array(pc.tris.length).fill(-1);
        const v3 = new THREE.Vector3();
        for (let t = 0; t < n && !attached; t++) {
          if (C.comp[t] === pc.id || kinds[t] === 'wheel' || kinds[t] === 'tyre') continue;
          for (let vv = 0; vv < 3 && !attached; vv++) {
            v3.set(P[t * 9 + vv * 3], P[t * 9 + vv * 3 + 1], P[t * 9 + vv * 3 + 2]);
            if (!big.containsPoint(v3)) continue;
            if (bb0.containsPoint(v3) || near(own, none, -2, [v3.x, v3.y, v3.z], 0.01)) attached = true;
          }
        }
      }
      if (attached) continue;
      // How far off: grow the radius.
      let gap = null;
      for (const r of [0.02, 0.04, 0.08, 0.16]) {
        let found = false;
        for (let k = 0; k < pc.tris.length && !found; k += step) {
          const t = pc.tris[k];
          for (let vv = 0; vv < 3 && !found; vv++) if (near(B, C.comp, pc.id, [P[t * 9 + vv * 3], P[t * 9 + vv * 3 + 1], P[t * 9 + vv * 3 + 2]], r)) found = true;
        }
        if (found) {
          gap = r;
          break;
        }
      }
      const bb = new THREE.Box3();
      for (const t of pc.tris) for (let vv = 0; vv < 3; vv++) bb.expandByPoint(new THREE.Vector3(P[t * 9 + vv * 3], P[t * 9 + vv * 3 + 1], P[t * 9 + vv * 3 + 2]));
      const cc = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3());
      floating.push({ kind: pc.kind, at: cc.toArray().map((q) => +q.toFixed(2)), size: sz.toArray().map((q) => +q.toFixed(2)), col: '#' + new THREE.Color(...pc.col).getHexString(), gapUpTo: gap === null ? '>16cm' : gap * 100 + 'cm' });
    }
    res.float = floating.length;
    res.floatAt = floating.slice(0, 12);
    // Crossing the closed body (CarModel): parity of crossings of the shells along +y and +x rays.
    res.cross = 0;
    res.crossAt = [];
    if (shells.length) {
      const shellTris = [];
      for (const sh of shells) shellTris.push(...sh.tris);
      const SP = new Float32Array(shellTris.length * 9);
      shellTris.forEach((t, i) => SP.set(T.P.subarray(t * 9, t * 9 + 9), i * 9));
      const SB = bvh(SP);
      const hl2 = [];
      const inside = (q) => {
        let votes = 0;
        for (const d of [[0, 1, 0], [1, 0, 0], [0, 0, 1]]) {
          hits(SB, q, d, hl2);
          if (hl2.length % 2 === 1) votes++;
        }
        return votes >= 2;
      };
      for (const pc of pieces) {
        if (!pc || shells.includes(pc) || pc.kind === 'wheel' || pc.kind === 'tyre' || pc.kind === 'liner') continue;
        let ins = 0, tot = 0;
        const step = Math.max(1, Math.floor(pc.tris.length / 24));
        for (let k = 0; k < pc.tris.length; k += step) {
          const t = pc.tris[k];
          const q = [(P[t * 9] + P[t * 9 + 3] + P[t * 9 + 6]) / 3, (P[t * 9 + 1] + P[t * 9 + 4] + P[t * 9 + 7]) / 3, (P[t * 9 + 2] + P[t * 9 + 5] + P[t * 9 + 8]) / 3];
          tot++;
          if (inside(q)) ins++;
        }
        const f = ins / tot;
        if (f > 0.2 && f < 0.8 && tot >= 4) {
          res.cross++;
          const bb = new THREE.Box3();
          for (const t of pc.tris) for (let vv = 0; vv < 3; vv++) bb.expandByPoint(new THREE.Vector3(P[t * 9 + vv * 3], P[t * 9 + vv * 3 + 1], P[t * 9 + vv * 3 + 2]));
          if (res.crossAt.length < 12) res.crossAt.push({ kind: pc.kind, inside: +(f * 100).toFixed(0) + '%', at: bb.getCenter(new THREE.Vector3()).toArray().map((q) => +q.toFixed(2)), size: bb.getSize(new THREE.Vector3()).toArray().map((q) => +q.toFixed(2)), col: '#' + new THREE.Color(...pc.col).getHexString() });
        }
      }
    }

    // ------------- left / right symmetry, per part
    res.asym = {};
    res.asymAt = {};
    const parts = isCar ? ['paint', 'trim', 'lights'] : ['body'];
    for (const part of parts) {
      const pts = [];
      for (let t = 0; t < n; t++) {
        const k = kinds[t];
        const inPart = isCar ? (part === 'trim' ? k === 'trim' || k === 'glass' || k === 'liner' : k === part) : k !== 'wheel';
        if (!inPart) continue;
        for (let vv = 0; vv < 3; vv++) pts.push(P[t * 9 + vv * 3], P[t * 9 + vv * 3 + 1], P[t * 9 + vv * 3 + 2]);
      }
      const grid = new Map();
      const cs = 0.01;
      const key = (x, y, z) => Math.floor(x / cs) + ',' + Math.floor(y / cs) + ',' + Math.floor(z / cs);
      for (let k = 0; k < pts.length; k += 3) {
        const kk = key(pts[k], pts[k + 1], pts[k + 2]);
        let a = grid.get(kk);
        if (!a) grid.set(kk, (a = []));
        a.push(k);
      }
      let bad = 0, tot = 0;
      const where = [];
      for (let k = 0; k < pts.length; k += 3) {
        const x = -pts[k], y = pts[k + 1], z = pts[k + 2];
        if (Math.abs(x) < 0.005) continue;
        tot++;
        let ok = false;
        const ix = Math.floor(x / cs), iy = Math.floor(y / cs), iz = Math.floor(z / cs);
        for (let a = -1; a <= 1 && !ok; a++) for (let b = -1; b <= 1 && !ok; b++) for (let c = -1; c <= 1 && !ok; c++) {
          const arr = grid.get(ix + a + ',' + (iy + b) + ',' + (iz + c));
          if (!arr) continue;
          for (const q of arr) if (Math.hypot(pts[q] - x, pts[q + 1] - y, pts[q + 2] - z) < 0.01) {
            ok = true;
            break;
          }
        }
        if (!ok) {
          bad++;
          if (where.length < 300) where.push([+pts[k].toFixed(2), +y.toFixed(2), +z.toFixed(2)]);
        }
      }
      res.asym[part] = tot ? +((100 * bad) / tot).toFixed(1) : 0;
      res.asymAt[part] = cluster(where.map((p) => [p[0], p[1], p[2], part])).slice(0, 5);
    }

    // ------------- wheels in their arches (front-left and rear-left)
    if (wheels.length) {
      res.arch = {};
      const hl3 = [];
      for (const w of wheels) {
        if (w.x < 0) continue;
        const nm = w.front ? 'F' : 'R';
        if (res.arch[nm]) continue;
        // Straight up from the tyre top, at the tyre's mid-plane: the first thing (the arch liner on a
        // CarModel) and the first body panel (none within 50 cm: the arch is open to the sky).
        const o = [w.x, w.y + w.r + 0.002, w.z];
        hits(B, o, [0, 1, 0], hl3);
        let up = null, panel = null;
        for (const h of hl3) {
          const k = kinds[h.tri];
          if (k === 'wheel' || k === 'tyre') continue;
          if (up === null) up = h.t;
          if (panel === null && (k === 'paint' || k === 'body')) panel = h.t;
        }
        // Around the arch: rays from the axle at 30..150 degrees.
        let minGap = Infinity, openRays = 0;
        for (let a = 30; a <= 150; a += 15) {
          const ang = (a * Math.PI) / 180;
          const d = [0, Math.sin(ang), Math.cos(ang)];
          hits(B, [w.x, w.y, w.z], d, hl3);
          let t = null;
          for (const h of hl3) if (kinds[h.tri] !== 'wheel' && kinds[h.tri] !== 'tyre' && h.t > w.r * 0.95) {
            t = h.t;
            break;
          }
          if (t === null || t > w.r + 0.5) openRays++;
          else minGap = Math.min(minGap, t - w.r);
        }
        // The tyre's outer face against the body side just ahead of the arch.
        let side = null;
        for (const dz of [w.r + 0.12, -(w.r + 0.12)]) {
          hits(B, [w.x + 3, w.y + 0.05, w.z + dz], [-1, 0, 0], hl3);
          for (const h of hl3) if (kinds[h.tri] === 'paint' || kinds[h.tri] === 'body') {
            const x = w.x + 3 - h.t;
            side = side === null ? x : Math.max(side, x);
            break;
          }
        }
        const outer = w.x + w.w / 2;
        res.arch[nm] = { top: up === null || up > 0.5 ? 'open' : +(up * 100).toFixed(1), panel: panel === null || panel > 0.5 ? 'open' : +(panel * 100).toFixed(1), min: minGap === Infinity ? null : +(minGap * 100).toFixed(1), openRays, out: side === null ? null : +((outer - side) * 100).toFixed(1), r: +w.r.toFixed(3) };
      }
    }

    // ------------- far LOD silhouettes (CarModel)
    if (isCar) {
      const near0 = silhouettes(root, SIL_VIEWS);
      M.setFar(2);
      const far2 = silhouettes(root, SIL_VIEWS);
      M.setFar(1);
      const far1 = silhouettes(root, SIL_VIEWS);
      M.setFar(0);
      const diff = (A, Bm) => {
        let x = 0, u = 0;
        for (let i = 0; i < A.length; i++) {
          if (A[i] || Bm[i]) u++;
          if (A[i] !== Bm[i]) x++;
        }
        return u ? (100 * x) / u : 0;
      };
      res.lod2 = +Math.max(...near0.map((m, i) => diff(m, far2[i]))).toFixed(1);
      res.lod1 = +Math.max(...near0.map((m, i) => diff(m, far1[i]))).toFixed(1);
    }

    // ------------- the profile (DEFS)
    if (D && D.body) res.profile = profileChecks(D);
    // Glass and interior.
    if (isCar) {
      const tm = (M.glassMesh || M.trimMesh).material;
      res.glassOpaque = !tm.transparent;
      res.interior = !!(M._B && M._B.interior);
      M.root.traverse((o) => { if (o.name === 'cabin' && o.visible) res.interior = true; });
    }
    res.ms = Math.round(performance.now() - t0);
    if (v) g.vehicles.remove(v);
    else if (root.parent) root.parent.remove(root);
    return res;
  };
  CK.ids = () => {
    const T = VH.CarModels.TYPES, D = VH.CarModels.DEFS;
    const out = [];
    for (const id of Object.keys(T)) out.push({ id, kind: T[id].kind || 'car', group: D[id] ? 'cars' : T[id].kind === 'bike' ? 'bikes' : T[id].kind === 'plane' || T[id].kind === 'heli' ? 'air' : T[id].kind === 'airside' ? 'airside' : T[id].kind === 'tank' ? 'tank' : 'fleet' });
    const bay = g.districtSystems && g.districtSystems.bayboats;
    const kinds = new Set();
    if (bay) for (const b of bay.boats) kinds.add(b.B.kind);
    for (const k of kinds) out.push({ id: 'boat:' + k, kind: 'boat', group: 'scenery' });
    if (VH.Airside && VH.Airside.gseGeometry) for (const k of ['tug', 'bagtug', 'cart', 'belt', 'cater', 'fuel', 'stairs']) out.push({ id: 'gse:' + k, kind: 'gse', group: 'scenery' });
    return out;
  };
}

// ------------------------------------------------------------------ main
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
const out = { label, target, date: new Date().toISOString(), rays: RAYS, models: {} };
try {
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push('PAGE ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('error: ' + m.text()); });
  await p.addInitScript((gfx) => { try { localStorage.clear(); localStorage.setItem('vicehaven.settings.v1', JSON.stringify({ version: 1, graphics: Object.assign({ auto: false }, gfx) })); } catch (e) {} }, HIGH);
  await p.goto('file://' + file);
  await p.waitForFunction(() => (window.VH && VH.game && VH.game.state === 'title') || (window.VHBoot && VHBoot.fatalShown), null, { timeout: 400000, polling: 100 });
  out.version = await p.evaluate(() => {
    const g = VH.game;
    g.freeze(true); g.noAutoStory = true; g.noAutoSave = true; g.input.requestLock = () => Promise.resolve(false);
    g.newGame(); g.advance(2);
    g.player.teleport(-200, -1500, 0, g.world.physics.groundHeight(-200, -1500, 3) + 0.2);
    g.advance(1);
    if (VH.CarModels.prebuildLow) VH.CarModels.prebuildLow();
    return VH.VERSION;
  });
  await p.evaluate(async () => { const a = VH.game.audio; if (a && a.ctx) await a.ctx.suspend(); if (a) { a.setPaused = () => {}; a.unlock = () => {}; } });
  await p.evaluate(`(${install.toString()})(${JSON.stringify(CONTOUR_SRC)})`);
  const all = await p.evaluate(() => CK.ids());
  const asked = want === 'all' ? null : want.split(',');
  const models = all.filter((m) => !asked || asked.includes(m.id) || asked.includes(m.group));
  console.log(`[carcheck] v${out.version}: ${models.length} models, ${RAYS}x${RAYS} rays x 14 views${CONTOUR_SRC ? '' : ' (contour() not found: no profile checks)'}`);
  const rows = [];
  const f = (x) => (x === undefined || x === null ? '-' : String(x));
  for (const m of models) {
    try {
      const r = await p.evaluate(([id, rays]) => CK.check(id, { rays }), [m.id, RAYS]);
      r.group = m.group;
      out.models[m.id] = r;
      const arch = r.arch ? ['F', 'R'].map((k) => (r.arch[k] ? `${r.arch[k].top}/${r.arch[k].panel}/${f(r.arch[k].out)}` : '-')).join(' ') : '-';
      const calls = r.far1 ? `${r.near.calls}/${r.far1.calls}/${r.far2.calls}` : `${r.near.calls}`;
      const tris = r.far2 ? `${r.near.tris}/${r.far2.tris}` : `${r.near.tris}`;
      const asym = Object.values(r.asym).join('/');
      const prof = r.profile ? r.profile.flags.length + (r.profile.flags.length ? '!' : '') : '-';
      rows.push([m.id, calls, tris, r.degen, r.holes, r.back2, r.zfight + '/' + r.thin, r.buried, r.open !== undefined ? r.open : '-', r.float, r.cross, asym, arch, f(r.contact), r.lod2 !== undefined ? r.lod2 : '-', `${r.darkFront}/${r.darkSide}`, `${r.glassFront}/${r.glassSide}`, prof]);
      console.log(rows[rows.length - 1].join(' | ') + `  [${(r.ms / 1000).toFixed(1)} s]`);
    } catch (e) {
      out.models[m.id] = { error: String(e.message || e).slice(0, 400) };
      console.log(m.id + ' FAILED ' + String(e.message || e).slice(0, 300));
    }
  }
  out.errors = errs.slice(0, 30);
  const head = ['model', 'calls n/f1/f2', 'tris n/f2', 'degen', 'holes ‰', '2-side bk ‰', 'zfight/thin ‰', 'buried ‰', 'open', 'float', 'cross', 'asym % p/t/l', 'arch top/panel/out cm F R', 'contact cm', 'lod2 %', 'dark % F/S', 'glass % F/S', 'profile'];
  const md = ['# carcheck ' + label + ' (v' + out.version + ', ' + out.date.slice(0, 16) + ')', '', 'See tools/carcheck.mjs for what each column measures; the JSON next to this file has the places.', '', '| ' + head.join(' | ') + ' |', '|' + head.map(() => '---').join('|') + '|', ...rows.map((r) => '| ' + r.join(' | ') + ' |')];
  for (const [id, r] of Object.entries(out.models)) if (r.profile && r.profile.flags.length) md.push('', `- **${id}** profile: ` + r.profile.flags.join('; '));
  const dir = path.join(ROOT, 'docs/dev/perf');
  fs.writeFileSync(path.join(dir, `car-check-${label}.json`), JSON.stringify(out, null, 1));
  fs.writeFileSync(path.join(dir, `car-check-${label}.md`), md.join('\n') + '\n');
  console.log(`[carcheck] wrote docs/dev/perf/car-check-${label}.json and .md`);
  if (errs.length) console.log('[carcheck] page errors:', errs.slice(0, 5).join(' | '));
} finally {
  await b.close();
}
