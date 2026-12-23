/*
 * tools/carshots.mjs — the car-model pass's pictures (docs/dev/CARS.md): every vehicle model the game
 * can show, shot the same way every time, with a contact sheet per model.
 *
 *   cd /home/user/gta6 && nice -n -10 node vicehaven/tools/carshots.mjs [options]
 *
 *   --only ids         a comma list of model ids (default: all). Ids are the vehicle types
 *                      (VH.CarModels.TYPES: road cars, fleet, bikes, aircraft, the tank, airside), plus
 *                      scenery models: boat:<kind> (the bay boats, bay.js: ferry, yacht, motor, fishing,
 *                      jetski) and gse:<kind> (airside.js's apron vehicles: tug, bagtug, cart, belt,
 *                      cater, fuel, stairs). `--only list` prints every id and stops.
 *                      Groups: cars (the carmodels.js bodies), fleet, bikes, air, airside, tank, scenery.
 *                      (Folders use '-' for ':', e.g. car-shots/<label>/boat-yacht/.)
 *   --label before     folder name: docs/dev/perf/car-shots/<label>/<model>/
 *   --night            also the night set (22:00, lamps on: running, then brake and reverse at the tail)
 *   --sets a,b         exactly these sets (day, night, colours), e.g. --sets colours to add them later
 *   --colours          also the colour set: every palette colour, plus the spray shop's Pearl White
 *                      and Gloss Black, from the front-left and the rear-right
 *   --user             also the user's three views (front, side, from above) of the white Peregrine where it stands by Mercy General
 *                      (Cypress Parkway; docs/dev/perf/car-user/) into <label>/peregrine/user-*.jpg
 *   --spot runway      where the cars stand: runway (Vicehaven International runway 09/27 at x -200:
 *                      clear, flat and neutral; nothing lands during a run, the game is frozen)
 *   --preset high      low | medium | high | ultra (the whole preset, as perf.mjs stores it; the user
 *                      plays High)
 *   --target src       src (index.html), dist (dist/vicehaven.html) or a path to any game .html
 *   --size 1024x640    the frame; tiles on the sheets are half that
 *   --singles on       off: write only the contact sheets
 *
 * What it shoots, per model (cameras are in the model's own frame, so every model is framed alike;
 * the distance scales with its size: about 5-6 m for a car, its whole length further for a bus or a jet;
 * the day and night sets use the palest palette colour, where facets, smears and black patches show most):
 *   day     8 angles round it at eye height (front, front-left, left, rear-left, rear, rear-right,
 *           right, front-right), a high three-quarter view, one from high above and behind, close-ups of the nose, the tail, the front
 *           left wheel, the windscreen (glass) and the side glass, the driver's door open (cars with real doors),
 *           a wreck (damage 1) and the three detail levels (near, far 1, far 2: CarModel.setFar) side
 *           by side through a long lens from 30 m (so a pop between them shows)
 *   night   the 8 angles and the nose, tail (running lights, then brake + reverse) and glass at 22:00
 *   colours the front-left and rear-right three-quarters in each colour
 * Each set gets a contact sheet, <model>/sheet-<set>.jpg (labelled tiles), and run.json in the label
 * folder lists what was shot (bounds, triangles and draw calls as the game draws it, errors).
 *
 * The game is frozen (time moves only in advance()), the HUD and every overlay are hidden, Jay is
 * hidden, other vehicles near the lot are removed; each model is spawned as the game spawns it
 * (vehicles.spawn, parked, asleep) and removed afterwards. ONE browser at a time on this machine;
 * this one is closed when the run ends.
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
const flag = (name) => argv.includes('--' + name);
const PRESETS = {
  low: { quality: 'low', renderScale: 0.75, maxPixelRatio: 1, shadows: 'off', drawDistance: 520, antialias: false, propDensity: 0.6, effects: 'low' },
  medium: { quality: 'medium', renderScale: 0.9, maxPixelRatio: 1, shadows: 'low', drawDistance: 720, antialias: false, propDensity: 0.85, effects: 'medium' },
  high: { quality: 'high', renderScale: 1.0, maxPixelRatio: 1.25, shadows: 'high', drawDistance: 950, antialias: true, propDensity: 1.0, effects: 'high' },
  ultra: { quality: 'ultra', renderScale: 1.0, maxPixelRatio: 2, shadows: 'ultra', drawDistance: 1400, antialias: true, propDensity: 1.0, effects: 'high' },
};
const SPOTS = {
  runway: { x: -200, z: -1450, heading: 0 },
};
const preset = opt('preset', 'high');
const label = opt('label', 'before');
const target = opt('target', 'src');
const spotName = opt('spot', 'runway');
const [W, H] = opt('size', '1024x640').split('x').map(Number);
const singles = opt('singles', 'on') !== 'off';
const want = opt('only', 'all');
const sets = opt('sets', null) ? opt('sets').split(',') : ['day'].concat(flag('night') ? ['night'] : [], flag('colours') ? ['colours'] : []);
const file = target === 'src' ? path.join(ROOT, 'index.html') : target === 'dist' ? path.join(ROOT, 'dist/vicehaven.html') : path.resolve(target);
const outRoot = path.join(ROOT, 'docs/dev/perf/car-shots', label);
if (!PRESETS[preset]) throw new Error('unknown preset ' + preset);
if (!SPOTS[spotName]) throw new Error('unknown spot ' + spotName);

// ------------------------------------------------------------------ in the page
// Everything below runs in the game page (installed once, as window.CS).
function install() {
  const g = VH.game;
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const CS = (window.CS = { cur: null, sheet: null, tiles: 0 });
  const canvas = g.renderer.renderer.domElement;
  const hideOverlays = () => {
    if (g.hud && g.hud.root) g.hud.root.style.visibility = 'hidden';
    for (const el of document.body.children) if (!el.contains(canvas)) el.style.visibility = 'hidden';
  };
  CS.ids = () => {
    const T = VH.CarModels.TYPES;
    const out = [];
    const D = VH.CarModels.DEFS;
    for (const id of Object.keys(T)) out.push({ id, kind: T[id].kind || 'car', group: D[id] ? 'cars' : T[id].kind === 'bike' ? 'bikes' : T[id].kind === 'plane' || T[id].kind === 'heli' ? 'air' : T[id].kind === 'airside' ? 'airside' : T[id].kind === 'tank' ? 'tank' : 'fleet' });
    const bay = g.districtSystems && g.districtSystems.bayboats;
    const kinds = new Set();
    if (bay) for (const b of bay.boats) kinds.add(b.B.kind);
    for (const k of kinds) out.push({ id: 'boat:' + k, kind: 'boat', group: 'scenery' });
    if (VH.Airside && VH.Airside.gseGeometry) for (const k of ['tug', 'bagtug', 'cart', 'belt', 'cater', 'fuel', 'stairs']) out.push({ id: 'gse:' + k, kind: 'gse', group: 'scenery' });
    return out;
  };
  CS.setup = (spot, hour) => {
    const env = g.environment;
    env.clockRunning = false;
    env.setTime(hour);
    if (g.weather) {
      g.weather.fixed = true;
      g.weather.setState('clear', 0.05);
      g.weather.wet = 0;
    }
    if (g.police && g.police.reset) g.police.reset();
    hideOverlays();
    CS.spot = spot;
    CS.hour = hour;
  };
  /** The lot: clear it, put Jay out of the way. */
  CS.clear = (radius) => {
    const s = CS.spot;
    for (const v of g.vehicles.list.slice()) if (v !== (CS.cur && CS.cur.v) && Math.hypot(v.pos.x - s.x, v.pos.z - s.z) < radius) g.vehicles.remove(v);
    const jx = s.x - 2, jz = s.z - radius - 8;
    g.player.teleport(jx, jz, 0, g.world.physics.groundHeight(jx, jz, 3) + 0.2);
  };
  /** Local bounds of everything visible under root (in root's frame). */
  const localBox = (root) => {
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    const box = new THREE.Box3();
    const m = new THREE.Matrix4();
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return;
      const geo = o.geometry;
      if (!geo.boundingBox) geo.computeBoundingBox();
      if (o.isInstancedMesh) return;
      const b = geo.boundingBox.clone().applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld));
      box.union(b);
    });
    return box;
  };
  CS.counts = (root) => {
    let calls = 0, tris = 0;
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      for (let p = o; p; p = p.parent) if (!p.visible) return;
      calls++;
      const geo = o.geometry;
      tris += (geo.index ? geo.index.count : geo.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1);
    });
    return { calls, tris: Math.round(tris) };
  };
  /** Spawn one model on the lot (removing the last). */
  CS.spawn = (id, color, look) => {
    CS.drop();
    const s = CS.spot;
    const gy = g.world.physics.groundHeight(s.x, s.z, 3);
    let v = null, root;
    if (id.startsWith('boat:')) {
      const bay = g.districtSystems.bayboats;
      const b = bay.boats.find((q) => q.B.kind === id.slice(5));
      root = b.root.clone();
      root.position.set(s.x, gy, s.z);
      root.rotation.set(0, s.heading, 0);
      root.visible = true;
      g.scene.add(root);
    } else if (id.startsWith('gse:')) {
      if (!CS.gseMat) CS.gseMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.12 }); // (airside.js mats().gse)
      root = new THREE.Group();
      const m = new THREE.Mesh(VH.Airside.gseGeometry(id.slice(4)), CS.gseMat);
      m.castShadow = m.receiveShadow = true;
      root.add(m);
      root.position.set(s.x, gy, s.z);
      root.rotation.set(0, s.heading, 0);
      g.scene.add(root);
    } else {
      const o = { persistent: true, sleeping: true, role: 'parked', seed: 7 };
      if (color === 'light') {
        // The palest palette colour: facets, smears and black patches show most on white.
        const pal = (VH.CarModels.TYPES[id].palette || []).slice();
        const lum = (h) => ((h >> 16) & 255) * 0.3 + ((h >> 8) & 255) * 0.59 + (h & 255) * 0.11;
        if (pal.length) o.color = pal.sort((a, b) => lum(b) - lum(a))[0];
      } else if (color !== undefined && color !== null) o.color = color;
      if (look) o.look = look;
      v = g.vehicles.spawn(id, s.x, s.z, s.heading, o);
      root = v.model.root;
    }
    CS.cur = { id, v, root, model: v ? v.model : null };
    CS.clear(30);
    g.advance(1.5);
    const box = localBox(root);
    const size = box.getSize(v3()), c = box.getCenter(v3());
    const diag = size.length();
    CS.cur.box = box;
    CS.cur.dist = Math.max(4.8, diag * 1.12);
    if (CS.cur.dist > 9) CS.clear(CS.cur.dist * 2.2);
    // The front-left wheel (largest z, x > 0), in the model's frame.
    let wheel = null;
    const M = CS.cur.model;
    if (M && M.wheels && M.wheels.length) {
      const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
      let best = -Infinity;
      for (const w of M.wheels) {
        const obj = w.pivot || w.mesh || w.obj || w;
        if (!obj || !obj.getWorldPosition) continue;
        const p = obj.getWorldPosition(v3()).applyMatrix4(inv);
        const sc = p.z + (p.x > 0 ? 100 : 0);
        if (sc > best) {
          best = sc;
          wheel = [p.x, p.y, p.z, w.radius || p.y];
        }
      }
    }
    CS.cur.wheel = wheel;
    // The windscreen: from the body's shape where there is one.
    const D = VH.CarModels.DEFS[id];
    if (D && D.glass && D.glass.ws) {
      const ws = D.glass.ws;
      CS.cur.glass = [0, (ws[0][1] + ws[1][1]) / 2, (ws[0][0] + ws[1][0]) / 2];
    } else CS.cur.glass = [0, box.min.y + size.y * 0.78, c.z + size.z * 0.18];
    const info = { id, box: [box.min.toArray().map((q) => +q.toFixed(2)), box.max.toArray().map((q) => +q.toFixed(2))], dist: +CS.cur.dist.toFixed(2), wheel: wheel && wheel.map((q) => +q.toFixed(3)), counts: CS.counts(root) };
    if (M && M.stats) info.stats = M.stats;
    if (M && typeof M.color === 'number') info.color = '#' + M.color.toString(16).padStart(6, '0');
    if (v) info.palette = (v.spec.palette || []).slice();
    info.carModel = !!(M && M.setFar);
    info.livery = !!(VH.CarModels.DEFS[id] && VH.CarModels.DEFS[id].livery);
    const PR = VH.VehicleEntry && VH.VehicleEntry.PROFILES;
    info.door = M && M.doorPivot ? Object.assign({ door: 'swing', open: 1.15 }, PR && PR[id]).door : null;
    return info;
  };
  CS.drop = () => {
    const c = CS.cur;
    if (!c) return;
    if (c.v) g.vehicles.remove(c.v);
    else if (c.root.parent) c.root.parent.remove(c.root);
    CS.cur = null;
  };
  /** Model state for the next picture. */
  CS.state = (st) => {
    const c = CS.cur, M = c.model;
    if (!M) return;
    if (c.v) c.v.lightsOn = !!st.lights;
    if (M.setHeadlights) M.setHeadlights(!!st.lights);
    if (M.setBrake) M.setBrake(!!st.brake);
    if (M.setReverse) M.setReverse(!!st.reverse);
    if (M.setDamage) M.setDamage(st.damage || 0);
    if (M.setFar) M.setFar(st.far || 0);
    if (M.doorPivot && st.door !== undefined) {
      const PR = (VH.VehicleEntry && VH.VehicleEntry.PROFILES) || {};
      const pr = Object.assign({ door: 'swing', open: 1.15 }, PR[c.id]);
      const piv = M.doorPivot(1);
      M.setDoorOpen(1, st.door > 0);
      const k = st.door;
      if (pr.door === 'scissor') piv.rotation.set(pr.open * k, -0.18 * k, 0, 'YXZ');
      else piv.rotation.set(0, -pr.open * k, 0);
    }
  };
  CS.sheetBegin = (cols, tileW, tileH, n, title) => {
    const cv = document.createElement('canvas');
    const rows = Math.ceil(n / cols);
    cv.width = cols * tileW;
    cv.height = rows * tileH + 28;
    const x = cv.getContext('2d');
    x.fillStyle = '#16181c';
    x.fillRect(0, 0, cv.width, cv.height);
    x.fillStyle = '#e8e8e8';
    x.font = 'bold 18px sans-serif';
    x.fillText(title, 8, 20);
    CS.sheet = { cv, x, cols, tileW, tileH };
    CS.tiles = 0;
  };
  /**
   * One picture. cam / tgt in the model's frame; fov in degrees. Returns a JPEG data URL (or '').
   */
  CS.shoot = (name, cam, tgt, fov, keep) => {
    const c = CS.cur;
    const cm = g.renderer.camera;
    c.root.updateMatrixWorld(true);
    const P = c.root.localToWorld(v3(cam[0], cam[1], cam[2]));
    const T = c.root.localToWorld(v3(tgt[0], tgt[1], tgt[2]));
    cm.position.copy(P);
    cm.lookAt(T);
    cm.fov = fov;
    cm.updateProjectionMatrix();
    cm.updateMatrixWorld();
    hideOverlays();
    g.player.model.root.visible = false;
    g.crowd.update(1 / 60, g.player.pos);
    g.world.update(1, cm.position);
    g.environment.update(0, v3(P.x, 0, P.z));
    if (g.renderer.post) g.renderer.post.flash = 0;
    g.renderer.render(g.scene, 1 / 60);
    const S = CS.sheet;
    if (S) {
      const i = CS.tiles++;
      const tx = (i % S.cols) * S.tileW, ty = 28 + Math.floor(i / S.cols) * S.tileH;
      S.x.drawImage(canvas, 0, 0, canvas.width, canvas.height, tx, ty, S.tileW, S.tileH);
      S.x.fillStyle = 'rgba(0,0,0,0.55)';
      S.x.fillRect(tx, ty, Math.min(S.tileW, 12 + name.length * 8.5), 22);
      S.x.fillStyle = '#ffffff';
      S.x.font = '15px sans-serif';
      S.x.fillText(name, tx + 6, ty + 16);
    }
    const url = keep ? canvas.toDataURL('image/jpeg', 0.86) : '';
    g.player.model.root.visible = true;
    return url;
  };
  CS.sheetEnd = () => {
    const url = CS.sheet.cv.toDataURL('image/jpeg', 0.84);
    CS.sheet = null;
    return url;
  };
  /** The user's Peregrine by Mercy General (vehicles.js _specialSpots): his front and side views. */
  CS.userPeregrine = () => {
    CS.drop();
    const x = -378.6, z = 118;
    g.player.teleport(x + 20, z + 20, 0, g.world.physics.groundHeight(x + 20, z + 20, 3) + 0.2);
    g.advance(3);
    const v = g.vehicles.list.find((q) => q.type === 'peregrine' && Math.hypot(q.pos.x - x, q.pos.z - z) < 14);
    if (!v) return null;
    CS.cur = { id: 'peregrine', v: null, root: v.model.root, model: v.model };
    v.model.setFar(0);
    return { x: +v.pos.x.toFixed(2), z: +v.pos.z.toFixed(2), color: v.model.color };
  };
}

// ------------------------------------------------------------------ shot lists (model frame: +z forward, +x left)
function dayShots(info, cur) {
  const [mn, mx] = info.box;
  const L = mx[2] - mn[2], Wd = mx[0] - mn[0], Ht = mx[1] - mn[1];
  const cz = (mx[2] + mn[2]) / 2, cy = mn[1] + Ht * 0.45;
  const d = info.dist;
  const eye = Math.max(1.6, Math.min(Ht * 0.55, 3));
  const big = L > 9;
  const out = [];
  const names = ['front', 'front-left', 'left', 'rear-left', 'rear', 'rear-right', 'right', 'front-right'];
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    out.push({ name: names[k], cam: [Math.sin(a) * d, eye, cz + Math.cos(a) * d], tgt: [0, cy, cz], fov: 50 });
  }
  out.push({ name: 'high', cam: [d * 0.62, Ht + Math.max(2.4, d * 0.42), cz + d * 0.62], tgt: [0, Ht * 0.5, cz], fov: 50 });
  // From high above and behind, as the chase camera or a high view sees it (the user's third screenshot).
  out.push({ name: 'top', cam: [d * 0.05, Ht + d * 0.95, cz - d * 0.45], tgt: [0, Ht * 0.35, cz + L * 0.04], fov: 50 });
  // Close-ups.
  const zN = mx[2], zT = mn[2];
  const s = big ? L / 5 : 1;
  out.push({ name: 'nose', cam: [Wd * 0.42 + 0.5 * s, Math.min(Ht * 0.7, 1.1 * s) + 0.25, zN + 1.5 * s], tgt: [Wd * 0.22, Math.min(Ht * 0.38, 0.6 * s), zN - 0.15 * s], fov: 46 });
  out.push({ name: 'tail', cam: [-(Wd * 0.42 + 0.5 * s), Math.min(Ht * 0.7, 1.1 * s) + 0.25, zT - 1.5 * s], tgt: [-Wd * 0.22, Math.min(Ht * 0.45, 0.7 * s), zT + 0.15 * s], fov: 46 });
  if (info.wheel) {
    const [wx, wy, wz, wr] = info.wheel;
    const r = Math.max(0.3, wr || wy);
    out.push({ name: 'wheel', cam: [wx + 1.1 + r * 2.2, wy + 0.35 + r * 0.4, wz + 0.5 + r], tgt: [wx, wy + r * 0.15, wz], fov: 42 });
  }
  const gl = cur.glass;
  out.push({ name: 'glass', cam: [Wd * 0.35 + 0.4, gl[1] + 0.9, gl[2] + 2.4 * s], tgt: gl, fov: 44 });
  out.push({ name: 'glass-side', cam: [mx[0] + 1.6 * s, Math.max(gl[1] + 0.1, 1.5), cz + 0.2], tgt: [0, gl[1] - 0.05, cz], fov: 46 });
  if (info.door) out.push({ name: 'door-open', cam: [mx[0] + 2.4, 1.55, cz + 2.6], tgt: [mx[0] * 0.5, Ht * 0.5, cz + 0.2], fov: 50, state: { door: 1 } });
  out.push({ name: 'wreck', cam: [Math.sin(Math.PI / 4) * d, eye, cz + Math.cos(Math.PI / 4) * d], tgt: [0, cy, cz], fov: 50, state: { damage: 1 } });
  if (info.carModel) {
    // The three detail levels, through a long lens from 30 m (front-left), so a pop between them shows.
    const far = 30, fov = (2 * Math.atan((Math.max(L, Ht * 2) * 0.36) / far) * 180) / Math.PI;
    for (const lv of [0, 1, 2]) out.push({ name: 'lod' + lv, cam: [far * 0.6, 2.2, cz + far * 0.8], tgt: [0, cy, cz], fov, state: { far: lv } });
  }
  return out;
}

function nightShots(info, cur) {
  const day = dayShots(info, cur);
  const pick = (n) => day.find((s) => s.name === n);
  const out = [];
  for (const n of ['front', 'front-left', 'left', 'rear-left', 'rear', 'rear-right', 'right', 'front-right', 'nose', 'glass']) if (pick(n)) out.push(Object.assign({}, pick(n), { state: { lights: true } }));
  if (pick('tail')) {
    out.push(Object.assign({}, pick('tail'), { state: { lights: true } }));
    out.push(Object.assign({}, pick('tail'), { name: 'tail-brake-rev', state: { lights: true, brake: true, reverse: true } }));
  }
  return out;
}

function colourShots(info, cur) {
  const day = dayShots(info, cur);
  return [day.find((s) => s.name === 'front-left'), day.find((s) => s.name === 'rear-right')];
}

// ------------------------------------------------------------------ main
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
const run = { label, preset, target, spot: spotName, size: [W, H], date: new Date().toISOString(), sets, models: {} };
const write = (f, url) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
};
try {
  const p = await b.newPage({ viewport: { width: W, height: H } });
  const errs = [];
  p.on('pageerror', (e) => errs.push('PAGE ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('error: ' + m.text()); });
  await p.addInitScript((gfx) => { try { localStorage.clear(); localStorage.setItem('vicehaven.settings.v1', JSON.stringify({ version: 1, graphics: Object.assign({ auto: false }, gfx) })); } catch (e) {} }, PRESETS[preset]);
  const t0 = Date.now();
  await p.goto('file://' + file);
  await p.waitForFunction(() => (window.VH && VH.game && VH.game.state === 'title') || (window.VHBoot && VHBoot.fatalShown), null, { timeout: 400000, polling: 100 });
  // (Settings version 4 moves Ultra to High on built-in graphics, swiftshader included: put the asked-for preset back.)
  const moved = await p.evaluate((q) => { const s = VH.settings; if (s && s.data.graphics.quality !== q && s.applyPreset) { s.applyPreset(q); return true; } return false; }, preset);
  if (moved) await p.waitForFunction(() => !(VH.Textures && VH.Textures._busy), null, { timeout: 120000, polling: 200 });
  run.version = await p.evaluate(() => {
    const g = VH.game;
    g.freeze(true); g.noAutoStory = true; g.noAutoSave = true; g.input.requestLock = () => Promise.resolve(false);
    g.newGame(); g.advance(3);
    if (VH.CarModels.prebuildLow) VH.CarModels.prebuildLow(); // (CarModel.setFar level 2 needs the low-detail bodies)
    return VH.VERSION;
  });
  await p.evaluate(async () => { const a = VH.game.audio; if (a && a.ctx) await a.ctx.suspend(); if (a) { a.setPaused = () => {}; a.unlock = () => {}; } });
  await p.evaluate(`(${install.toString()})()`);
  const all = await p.evaluate(() => CS.ids());
  if (want === 'list') {
    for (const m of all) console.log(m.id.padEnd(16), m.kind.padEnd(8), m.group);
  } else {
    const groups = ['cars', 'fleet', 'bikes', 'air', 'airside', 'tank', 'scenery'];
    const asked = want === 'all' ? null : want.split(',');
    const models = all.filter((m) => !asked || asked.includes(m.id) || asked.includes(m.group));
    if (asked) for (const a of asked) if (!groups.includes(a) && !all.find((m) => m.id === a)) console.log('[carshots] no such model: ' + a);
    console.log(`[carshots] v${run.version} ${preset} ${spotName}: ${models.length} models, sets ${sets.join(', ')} (boot ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    const spot = SPOTS[spotName];
    for (const set of sets) {
      await p.evaluate(([s, h]) => CS.setup(s, h), [spot, set === 'night' ? 22 : 13]);
      for (const m of models) {
        const s0 = Date.now();
        const dir = path.join(outRoot, m.id.replace(':', '-'));
        const rec = (run.models[m.id] = run.models[m.id] || { kind: m.kind, group: m.group });
        try {
          let info = await p.evaluate((id) => CS.spawn(id, 'light'), m.id);
          if (set === 'day') Object.assign(rec, info);
          let list;
          if (set === 'colours') {
            const pal = (info.palette || []).slice();
            if (!info.livery && m.kind !== 'boat' && m.kind !== 'gse') for (const c of [0xf0efe9, 0x101113]) if (!pal.includes(c)) pal.push(c);
            if (!pal.length) { await p.evaluate(() => CS.drop()); continue; }
            const sh = colourShots(info, { glass: [0, 1, 0] });
            await p.evaluate(([n, t]) => CS.sheetBegin(4, 512, 320, n, t), [pal.length * 2, `${m.id} — colours (${preset}, ${label})`]);
            for (const c of pal) {
              info = await p.evaluate((a) => CS.spawn(a[0], a[1]), [m.id, c]);
              const hex = c.toString(16).padStart(6, '0');
              for (const s of sh) {
                const url = await p.evaluate((a) => CS.shoot(a[0], a[1], a[2], a[3], a[4]), [hex + ' ' + s.name, s.cam, s.tgt, s.fov, singles]);
                if (singles) write(path.join(dir, `colour-${hex}-${s.name}.jpg`), url);
              }
            }
          } else {
            const cur = await p.evaluate(() => ({ glass: CS.cur.glass }));
            list = set === 'day' ? dayShots(info, cur) : nightShots(info, cur);
            await p.evaluate(([n, t]) => CS.sheetBegin(4, 512, 320, n, t), [list.length, `${m.id} — ${set} (${preset}, ${label})`]);
            for (const s of list) {
              await p.evaluate((st) => CS.state(st), Object.assign({ lights: set === 'night' }, s.state || {}));
              const url = await p.evaluate((a) => CS.shoot(a[0], a[1], a[2], a[3], a[4]), [s.name, s.cam, s.tgt, s.fov, singles]);
              if (singles) write(path.join(dir, `${set}-${s.name}.jpg`), url);
              if (s.state) await p.evaluate(() => CS.state({ lights: false, door: 0 }));
            }
          }
          write(path.join(dir, `sheet-${set}.jpg`), await p.evaluate(() => CS.sheetEnd()));
          await p.evaluate(() => CS.drop());
          console.log(`  ${set.padEnd(7)} ${m.id.padEnd(14)} ${rec.counts ? rec.counts.calls + ' calls ' + rec.counts.tris + ' tris' : ''} [${((Date.now() - s0) / 1000).toFixed(1)} s]`);
        } catch (e) {
          rec.error = (rec.error || '') + set + ': ' + String(e.message || e).slice(0, 300) + ' ';
          console.log(`  ${set.padEnd(7)} ${m.id.padEnd(14)} FAILED ${String(e.message || e).slice(0, 200)}`);
          await p.evaluate(() => { try { CS.sheet = null; CS.drop(); } catch (e) {} });
        }
      }
    }
    if (flag('user') && (!asked || asked.includes('peregrine') || asked.includes('cars') || asked.includes('fleet'))) {
      await p.evaluate(() => CS.setup(CS.spot, 13));
      const u = await p.evaluate(() => CS.userPeregrine());
      if (u) {
        const dir = path.join(outRoot, 'peregrine');
        // (As his screenshots frame it: close and from above, his side view from the car's left, nose to the left.)
        write(path.join(dir, 'user-front.jpg'), await p.evaluate(() => CS.shoot('user-front', [0.25, 2.4, 5.4], [0, 0.45, 0.2], 42, true)));
        write(path.join(dir, 'user-side.jpg'), await p.evaluate(() => CS.shoot('user-side', [4.6, 2.6, 0.9], [0, 0.5, -0.1], 46, true)));
        write(path.join(dir, 'user-top.jpg'), await p.evaluate(() => CS.shoot('user-top', [0.3, 5.6, 3.2], [0, 0.4, -0.25], 46, true)));
        run.user = u;
        console.log('  user    peregrine at ' + JSON.stringify(u));
      } else console.log('  user    the Mercy General Peregrine was not found');
    }
    run.errors = errs.slice(0, 30);
    if (errs.length) console.log('[carshots] page errors:', errs.slice(0, 5).join(' | '));
    fs.mkdirSync(outRoot, { recursive: true });
    const old = fs.existsSync(path.join(outRoot, 'run.json')) ? JSON.parse(fs.readFileSync(path.join(outRoot, 'run.json'), 'utf8')) : null;
    if (old && old.models) run.models = Object.assign(old.models, run.models);
    fs.writeFileSync(path.join(outRoot, 'run.json'), JSON.stringify(run, null, 1));
    console.log('[carshots] wrote ' + path.relative(ROOT, outRoot));
  }
} finally {
  await b.close();
}
