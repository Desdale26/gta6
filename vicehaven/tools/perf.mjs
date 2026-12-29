/*
 * tools/perf.mjs — the frame-cost profiler for the speed pass (docs/dev/SPEED.md).
 *
 *   cd /home/user/gta6 && nice -n -10 node vicehaven/tools/perf.mjs [options]
 *
 *   --targets src,2.3      what to measure, in order: src (index.html, the current source),
 *                          2.3 / 3.0 (releases/vicehaven-<v>.html), dist (dist/vicehaven.html),
 *                          or a path to any game .html (label = its file name)
 *   --presets low,medium,high   graphics presets (the whole preset is stored, as a player gets it)
 *   --spots all            or a comma list of spot ids (see SPOTS below); `--spots list` prints them
 *   --frames 6             measured frames per camera direction (4 directions per spot)
 *   --label NAME           output name: docs/dev/perf/NAME.json and NAME.md (default "perf-<date>")
 *   --profile ids          after measuring, take a Chrome CPU profile (CDP Profiler) at these spots
 *                          (default: downtown,neonstrand,funfair_night,drive; "none" for no profiles)
 *   --ablate ids           also measure these spots with one setting changed at a time (ABLATE)
 *   --clock off            on: the day/night clock runs as in play (lighting set every frame, the
 *                          reflections re-rendered every 2 s of real time: env.regenEnvMap)
 *   --size 1280x720        viewport
 *   --out DIR              output folder (default vicehaven/docs/dev/perf)
 *   --compare a.json,b.json  no browser: just print/write the side-by-side table of earlier runs
 *
 * What it does. For each target and preset it boots the game in headless Chromium (the same
 * swiftshader flags as smoke.mjs; ONE browser at a time, closed before the next), starts a new
 * game, freezes the real loop and then drives the real frame itself: each measured frame is one
 * requestAnimationFrame callback that calls VH.game._update(1/60), exactly what the game's own
 * loop does (tick, simulate, draw, HUD, minimap, audio, render). Every update method of the game,
 * of each core module and of each WORLD_SYSTEMS / district System is wrapped with a timer, and
 * the render is split into: scene.updateMatrixWorld (render.matrix), the shadow pass
 * (render.shadow), the scene pass (render.scene = matrix + shadow + culling + sorting + draw
 * submission; render.main = render.scene - matrix - shadow) and post-processing (render.post).
 * render.gpu: after the frame, a 1-pixel readPixels waits for the GPU to finish it (here the GPU
 * is swiftshader, a CPU rasteriser, so this is the pixel/fill cost: resolution, MSAA, overdraw,
 * shadow-map size, post passes). frame.interval is the rAF-to-rAF time of the spot frames.
 *
 * Per spot: 4 camera directions (yaw 0, 90, 180, 270), 3 warm-up frames each (not counted),
 * then --frames measured frames; reports median and 95th percentile of every timer, the draw
 * calls and triangles by pass (main / shadow / post, from renderer.info and a renderBufferDirect
 * hook in an extra frame that is not timed), draw calls by owner (scene node names), and counts:
 * scene objects, visible meshes, shadow-casting meshes, lights by type, programs, textures,
 * geometries, peds, cars.
 *
 * Spots with `v3: true` do not exist in 2.3: they are skipped there, and the table compares
 * them with 2.3's worst spot ("2.3 max") instead. The drive is a continuous scripted run at
 * 30 m/s along Anchor Street (Crestline -> Downtown -> Harbor Point -> Paloma Bridge -> Isla
 * Paloma) and Grand Avenue (Halcyon -> Northgate -> Downtown -> Palm Crescent -> Southgate ->
 * The Bowl); every frame is simulated, one in fifteen (every 7.5 m) is drawn and measured. On 2.3 the parts of
 * the route without a road there are skipped.
 *
 * READ THE NUMBERS RIGHT: this is software rendering on 4 CPUs. Milliseconds are only good
 * relative to each other (same machine, same run, nothing else running); counts (draw calls,
 * triangles, objects, casters, lights) are exact and match the player's PC. Compare before and
 * after back to back. Spot coordinates are the truth for "the same view": keep them stable.
 */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

// ------------------------------------------------------------------ options
const argv = process.argv.slice(2);
const opt = (name, def) => {
  const i = argv.indexOf('--' + name);
  return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : def;
};
const PRESETS = {
  low: { quality: 'low', renderScale: 0.75, maxPixelRatio: 1, shadows: 'off', drawDistance: 520, antialias: false, propDensity: 0.6, effects: 'low' },
  medium: { quality: 'medium', renderScale: 0.9, maxPixelRatio: 1, shadows: 'low', drawDistance: 720, antialias: false, propDensity: 0.85, effects: 'medium' },
  high: { quality: 'high', renderScale: 1.0, maxPixelRatio: 1.25, shadows: 'high', drawDistance: 950, antialias: true, propDensity: 1.0, effects: 'high' },
  ultra: { quality: 'ultra', renderScale: 1.0, maxPixelRatio: 2, shadows: 'ultra', drawDistance: 1400, antialias: true, propDensity: 1.0, effects: 'high' },
};

// x, z: where Jay stands (pave: walk off the road along +x / +z / -x / -z to the pavement);
// hour: time of day; v3: not in 2.3. Keep these stable: before/after must see the same view.
const SPOTS = [
  { id: 'downtown', name: 'Downtown, Grand Avenue', x: 0, z: -150, pave: '+x' },
  { id: 'downtown_night', name: 'Downtown at night', x: 0, z: -150, pave: '+x', hour: 22 },
  { id: 'oldmarket', name: 'Old Market', x: -288, z: -150, pave: '+x' },
  { id: 'palmcrescent', name: 'Palm Crescent', x: -96, z: 192, pave: '+x' },
  { id: 'harborpoint', name: 'Harbor Point', x: 288, z: 0, pave: '+x' },
  { id: 'saltmarsh', name: 'Saltmarsh Docks', x: 288, z: 520, pave: '+x' },
  { id: 'crestline', name: 'Crestline Estates', x: -510, z: 0, pave: '+x' },
  { id: 'northgate', name: 'Northgate Heights', x: 0, z: -520, pave: '+x' },
  { id: 'airport', name: 'Airport terminal', x: -70, z: -1185, pave: '-z' },
  { id: 'onfoot', name: 'On foot, running down Grand Avenue', x: 0, z: -330, pave: '+x', walk: true },
  { id: 'drive', name: 'Drive at 30 m/s (Anchor St + Grand Ave)', drive: true },
  { id: 'sandpiper', name: 'Sandpiper Beach', x: 330, z: 900, pave: '-x', v3: true },
  { id: 'vistaverde', name: 'Vista Verde', x: -320, z: 900, pave: '+x', v3: true },
  { id: 'ironside', name: 'Ironside', x: -320, z: 1500, pave: '+x', v3: true },
  { id: 'thebowl', name: 'The Bowl', x: 200, z: 1470, pave: '+z', v3: true },
  { id: 'sunreel', name: 'Sunreel Studios', x: -850, z: 400, pave: '+x', v3: true },
  { id: 'cindercreek', name: 'Cinder Creek', x: -850, z: -400, pave: '+x', v3: true },
  { id: 'halcyon', name: 'Halcyon University', x: -360, z: -900, pave: '+x', v3: true },
  { id: 'coralmarina', name: 'Coral Marina', x: 288, z: -900, pave: '+x', v3: true },
  { id: 'neonstrand', name: 'Neon Strand (the Strip)', x: 980, z: -150, pave: '+x', v3: true },
  { id: 'oldpaloma', name: 'Old Paloma', x: 980, z: 500, pave: '+x', v3: true },
  { id: 'palomaheights', name: 'Paloma Heights', x: 980, z: -400, pave: '+x', v3: true },
  { id: 'palomafield', name: 'Paloma Field (airfield)', x: 1300, z: 100, pave: '+x', v3: true },
  { id: 'isla', name: 'Isla Paloma, Lantana Avenue', x: 1160, z: 0, pave: '+x', v3: true },
  { id: 'bridge', name: 'Paloma Bridge deck', x: 600, z: -284, deck: true, v3: true },
  { id: 'funfair_night', name: 'Funfair at night, rides running', x: 890, z: 61, fair: true, hour: 22, v3: true },
  { id: 'shuttle', name: 'Shuttle stop, Neon Strand', x: 870, z: -68, fair: true, v3: true },
  { id: 'gullstreet', name: 'The Strand outside the Gilded Gull (WILD)', x: 1046, z: -49.5, floorY: 0.15, v3: true },
  { id: 'gullfloor', name: 'The Gilded Gull, gaming floor (WILD)', x: 1046, z: -24, floorY: 5.15, v3: true },
  { id: 'haverly', name: 'Haverly Farms (4.0)', x: -1300, z: -1300, pave: '+x', v3: true },
  { id: 'gateway', name: 'Gateway Park (4.0)', x: -1050, z: -900, pave: '+x', v3: true },
  { id: 'lantern', name: 'Lantern Heights (4.0)', x: -360, z: -530, pave: '+z', v3: true },
  { id: 'southgate', name: 'Southgate (4.0)', x: -320, z: 500, pave: '+x', v3: true },
  { id: 'redwater', name: 'Redwater (4.0)', x: -1300, z: 550, pave: '+x', v3: true },
  { id: 'palomacove', name: 'Paloma Cove (4.0)', x: 760, z: 1650, pave: '+x', v3: true },
  { id: 'stuntpark', name: 'Gravity Yard stunt park (WILD), Freight Road', x: -1175, z: -870, pave: '+z', v3: true },
];
// The drive: legs of [x0, z0, x1, z1] along road centre lines, driven on the right-hand lane.
// --ablate: one change at a time on top of the preset.
const ABLATE = [
  ['preset', {}],
  ['no MSAA', { antialias: false }],
  ['shadows off', { shadows: 'off' }],
  ['shadows low', { shadows: 'low' }],
  ['no post', { effects: 'low' }],
  ['scale 0.75', { renderScale: 0.75 }],
  ['pixelRatio 1', { maxPixelRatio: 1 }],
  ['draw 520', { drawDistance: 520 }],
  ['props 0.6', { propDensity: 0.6 }],
];
const ROUTE = [
  [-630, -288, 1290, -288], // Anchor Street east: Crestline, Old Market, Downtown, Harbor Point, Paloma Bridge, Isla Paloma
  [0, -1090, 0, 1700], //      Grand Avenue south: Halcyon, Northgate, Downtown, Palm Crescent, Saltmarsh, Southgate, The Bowl
];

const outDir = path.resolve(opt('out', path.join(ROOT, 'docs/dev/perf')));
const label = opt('label', 'perf-' + new Date().toISOString().slice(0, 10));

if (opt('spots', '') === 'list') {
  for (const s of SPOTS) console.log(s.id.padEnd(16), s.v3 ? '(3.0+) ' : '       ', s.name);
  process.exit(0);
}

// ------------------------------------------------------------------ the table
const fmt = (v, d = 1) => (v === undefined || v === null || Number.isNaN(v) ? '—' : typeof v === 'number' ? v.toFixed(d) : String(v));
const COLS = [
  ['frame ms', (s) => s.t['frame'] && s.t['frame'].med, 1],
  ['p95', (s) => s.t['frame'] && s.t['frame'].p95, 1],
  ['sim ms', (s) => s.t['sim'] && s.t['sim'].med, 2],
  ['render ms', (s) => s.t['render'] && s.t['render'].med, 2],
  ['shadow ms', (s) => s.t['render.shadow'] && s.t['render.shadow'].med, 2],
  ['calls', (s) => s.c.calls, 0],
  ['main', (s) => s.c.callsMain, 0],
  ['shadow', (s) => s.c.callsShadow, 0],
  ['tris k', (s) => s.c.triangles / 1000, 0],
  ['casters', (s) => s.c.shadowCasters, 0],
  ['vis meshes', (s) => s.c.visibleMeshes, 0],
  ['lights', (s) => s.c.lights, 0],
];
function table(runs) {
  // runs: [{ meta: { target, preset }, spots: { id: summary } }]
  const lines = [];
  const presets = [...new Set(runs.map((r) => r.meta.preset))];
  for (const preset of presets) {
    const rs = runs.filter((r) => r.meta.preset === preset);
    lines.push('', '### ' + preset + ' — ' + rs.map((r) => r.meta.target + ' (' + (r.meta.version || '?') + ')').join(' vs '), '');
    const head = ['spot'];
    for (const r of rs) for (const [n] of COLS) head.push(r.meta.target + ' ' + n);
    lines.push('| ' + head.join(' | ') + ' |', '|' + head.map(() => '---').join('|') + '|');
    const ids = [...new Set(rs.flatMap((r) => Object.keys(r.spots)))];
    const order = SPOTS.map((s) => s.id).filter((id) => ids.includes(id)).concat(ids.filter((id) => !SPOTS.find((s) => s.id === id)));
    for (const id of order) {
      const row = [id];
      for (const r of rs) {
        const s = r.spots[id];
        for (const [, f, d] of COLS) row.push(s ? fmt(f(s), d) : '—');
      }
      lines.push('| ' + row.join(' | ') + ' |');
    }
    // Each target's worst spot (what goal 1 compares 3.0's spots with).
    const row = ['**max**'];
    for (const r of rs) {
      const all = Object.values(r.spots);
      for (const [, f, d] of COLS) row.push('**' + fmt(Math.max(...all.map((s) => f(s) || 0)), d) + '**');
    }
    lines.push('| ' + row.join(' | ') + ' |');
  }
  return lines.join('\n');
}
function detail(run) {
  const lines = ['', '#### ' + run.meta.target + ' ' + run.meta.preset + ': where the time goes (median ms per frame) and draw calls by owner'];
  for (const [id, s] of Object.entries(run.spots)) {
    const timers = Object.entries(s.t).filter(([k, v]) => v.med >= 0.05 || k === 'sim' || k === 'render').sort((a, b) => b[1].med - a[1].med);
    lines.push('', '- **' + id + '** (' + s.name + '): ' + timers.map(([k, v]) => k + ' ' + v.med.toFixed(2) + (v.p95 > v.med * 1.5 + 0.2 ? ' (p95 ' + v.p95.toFixed(1) + ')' : '')).join(', '));
    lines.push('  - counts: ' + Object.entries(s.c).map(([k, v]) => k + ' ' + (typeof v === 'number' ? Math.round(v) : JSON.stringify(v))).join(', '));
    if (s.owners) lines.push('  - draw calls by owner (main pass): ' + s.owners.main.map(([k, v]) => k + ' ' + v).join(', '));
    if (s.owners) lines.push('  - draw calls by owner (shadow pass): ' + s.owners.shadow.map(([k, v]) => k + ' ' + v).join(', '));
    if (s.owners && s.owners.mainTris) lines.push('  - triangles (k) by owner (main pass): ' + s.owners.mainTris.map(([k, v]) => k + ' ' + Math.round(v / 1000)).join(', '));
    if (s.owners && s.owners.shadowTris) lines.push('  - triangles (k) by owner (shadow pass): ' + s.owners.shadowTris.map(([k, v]) => k + ' ' + Math.round(v / 1000)).join(', '));
  }
  if (run.ablation) {
    for (const [id, a] of Object.entries(run.ablation)) {
      lines.push('', '- ablation **' + id + '** (median ms; gpu = swiftshader fill): ' + Object.entries(a).map(([k, v]) => k + ': frame ' + fmt(v.frame) + ', render ' + fmt(v.render) + ', gpu ' + fmt(v.gpu, 0) + ', calls ' + v.calls).join('; '));
    }
  }
  if (run.profiles) {
    for (const [id, pr] of Object.entries(run.profiles)) {
      lines.push('', '- CPU profile **' + id + '** (' + pr.ms.toFixed(0) + ' ms sampled), self time: ' + pr.self.slice(0, 25).map((f) => f.fn + ' ' + f.pct.toFixed(1) + '%').join(', '));
      lines.push('  - inclusive: ' + pr.total.slice(0, 30).map((f) => f.fn + ' ' + f.pct.toFixed(1) + '%').join(', '));
    }
  }
  return lines.join('\n');
}

if (opt('compare', '')) {
  const runs = opt('compare', '').split(',').flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8')).runs);
  console.log(table(runs));
  process.exit(0);
}

// ------------------------------------------------------------------ in the page
/* eslint-disable no-undef */
function installProbe(clockOn) {
  const g = VH.game;
  const R = g.renderer.renderer;
  const P = (window.PERF = { on: false, acc: {}, owners: null, phase: 'main', threeCalls: 0, sceneMs: 0 });
  const done = new WeakSet();
  const wrap = (obj, name, label) => {
    if (!obj || typeof obj[name] !== 'function' || obj[name].__perf) return;
    const f = obj[name];
    const w = function () {
      if (!P.on) return f.apply(this, arguments);
      const t = performance.now();
      try {
        return f.apply(this, arguments);
      } finally {
        P.acc[label] = (P.acc[label] || 0) + performance.now() - t;
      }
    };
    w.__perf = true;
    obj[name] = w;
  };
  // The game's own frame pieces.
  for (const m of ['_update', '_simulate', '_drawGameplay', '_tickPlayTime', '_tickExtras', '_vehicleInput', '_updateFrustum', '_mapState', '_laterFeatureHints']) wrap(g, m, m === '_update' ? 'frame' : 'game.' + m.slice(1));
  // Core modules (every object on VH.game with an update method).
  for (const k of Object.keys(g)) {
    const o = g[k];
    if (!o || typeof o !== 'object' || o === g.renderer || done.has(o)) continue;
    if (typeof o.update === 'function') {
      done.add(o);
      const isSys = g.systems && g.systems.includes(o);
      wrap(o, 'update', (isSys ? 'sys.' : '') + k);
    }
  }
  for (const s of g.systems || []) {
    if (done.has(s)) continue;
    done.add(s);
    wrap(s, 'update', 'sys.' + (s.constructor && s.constructor.name !== 'Object' ? s.constructor.name : 'anon'));
  }
  wrap(g.vehicles, 'fixedUpdate', 'vehicles.fixedUpdate');
  wrap(g.player, 'fixedUpdate', 'player.fixedUpdate');
  wrap(g.player, 'updateVisual', 'player.updateVisual');
  wrap(g.cameraRig, 'handleInput', 'cameraRig.handleInput');
  if (g.minimap) wrap(g.minimap, 'updateFull', 'minimap.updateFull');
  if (g.missions) wrap(g.missions, 'updateCamera', 'missions.updateCamera');
  for (const m of ['setWeapon', 'setCrosshairState', 'setHeat']) wrap(g.hud, m, 'hud.' + m);
  // The render, split up.
  wrap(g.renderer, 'render', 'render');
  if (g.renderer.post) wrap(g.renderer.post, 'render', 'render.postTotal');
  wrap(g.scene, 'updateMatrixWorld', 'render.matrix');
  const sm = R.shadowMap;
  const smRender = sm.render;
  sm.render = function () {
    P.phase = 'shadow';
    const t = performance.now();
    const c0 = R.info.render.calls;
    const t0 = R.info.render.triangles;
    try {
      return smRender.apply(this, arguments);
    } finally {
      P.phase = 'main';
      if (P.on) P.acc['render.shadow'] = (P.acc['render.shadow'] || 0) + performance.now() - t;
      P.shadowCalls += R.info.render.calls - c0;
      P.shadowTris += R.info.render.triangles - t0;
    }
  };
  const tRender = R.render;
  R.render = function (scene) {
    const first = P.threeCalls === 0;
    P.threeCalls++;
    if (!first) P.phase = 'post';
    const t = performance.now();
    const c0 = R.info.render.calls;
    const t0 = R.info.render.triangles;
    try {
      return tRender.apply(this, arguments);
    } finally {
      if (first) {
        if (P.on) P.acc['render.scene'] = (P.acc['render.scene'] || 0) + performance.now() - t;
        P.sceneCalls += R.info.render.calls - c0;
        P.sceneTris += R.info.render.triangles - t0;
      }
      P.phase = 'main';
    }
  };
  // Draw calls by owner (only in the untimed "census" frame).
  const rbd = R.renderBufferDirect;
  const norm = (n) => {
    if (!n) return '';
    if (n.startsWith('props:')) return n.split(/[ <]/)[0];
    return n.split(/[\s:]/)[0].replace(/[-_](?=[a-z0-9_]*[0-9_]).*$/, '').replace(/^(car|sale|stash|holdup)[-:].*$/, '$1');
  };
  P.ownerOf = (o) => {
    const chain = [];
    let x = o;
    while (x && x.parent && x !== g.scene) {
      chain.push(x);
      x = x.parent;
    }
    const top = chain[chain.length - 1] || o;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    const anon = (m) => (m && m.name ? m.name : '') + (o.isInstancedMesh ? ' [inst]' : '') + (m ? ' (' + m.type.replace('Material', '') + ')' : '');
    let k = norm(top.name) || (top === o ? 'mesh ' + anon(mat) : top.type);
    if (top.name === 'world' && chain.length >= 3) k = 'world/' + (norm(chain[chain.length - 3].name) || 'surface ' + anon(mat));
    else if (top.name === 'world' && chain.length === 2) k = 'world/' + (norm(o.name) || anon(mat));
    return k;
  };
  R.renderBufferDirect = function (cam, scene, geo, mat, obj, group) {
    if (P.owners && P.phase !== 'post') {
      const m = P.owners[P.phase];
      const k = P.ownerOf(obj);
      m[k] = (m[k] || 0) + 1;
      // Triangles (approximate: the group or draw range, times the instances).
      const n = group ? group.count : geo.index ? geo.index.count : geo.attributes.position ? geo.attributes.position.count : 0;
      const tm = P.owners[P.phase + 'Tris'];
      tm[k] = (tm[k] || 0) + (Math.min(n, geo.drawRange.count) / 3) * (obj.isInstancedMesh ? obj.count : 1);
    }
    return rbd.apply(this, arguments);
  };
  if (g.environment) {
    wrap(g.environment, 'setTime', 'env.setTime');
    wrap(g.environment, '_regenerateEnvMap', 'env.regenEnvMap');
  }
  wrap(g.world, 'setNightFactor', 'world.setNightFactor');
  // Fixed conditions: no police, Jay can't be hurt, the clock stands still (--clock on: it runs, as in play).
  g.player.godMode = true;
  if (g.environment) g.environment.clockRunning = !!clockOn;
  return { version: VH.VERSION, systems: (g.systems || []).length };
}

/** Teleport to a spot and get the place settled (sim only, no drawing). */
function goSpot(s) {
  const g = VH.game;
  const env = g.environment;
  env.setTime(s.hour !== undefined ? s.hour : 13);
  if (g.police && g.police.reset) g.police.reset();
  if (g.player.inVehicle && g.vehicles.exitVehicle) {
    try {
      g.player.vehicle.setSpeed(0);
      g.vehicles.exitVehicle();
      g.advance(1.5);
    } catch (e) {}
  }
  const W = g.world;
  let x = s.x;
  let z = s.z;
  let y = 0;
  if (s.pave) {
    // Walk off the road onto the pavement.
    const ax = s.pave[1];
    const sg = s.pave[0] === '+' ? 1 : -1;
    let onRoad = false;
    for (let d = 0; d < 40; d += 0.5) {
      const px = ax === 'x' ? x + sg * d : x;
      const pz = ax === 'z' ? z + sg * d : z;
      const r = W.roadNameAt(px, pz);
      if (r) onRoad = true;
      else if (onRoad || d > 12) {
        x = ax === 'x' ? px + sg * 1.5 : px;
        z = ax === 'z' ? pz + sg * 1.5 : pz;
        break;
      }
    }
    y = 0.6;
  } else if (s.deck) y = W.physics.groundHeight(x, z, 40);
  else if (s.floorY !== undefined) y = W.physics.groundHeight(x, z, s.floorY + 0.5); // (a floor of a building: WILD's casino)
  else y = W.physics.groundHeight(x, z, 3);
  const valid = !s.v3 || !!(W.districtAt(x, z) || (VH.Island && VH.Island.bridgeAt && VH.Island.bridgeAt(x, z)));
  g.player.teleport(x, z, 0, y);
  g.cameraRig.yaw = 0;
  if (g.cameraRig.snapBehind) g.cameraRig.snapBehind(g.player);
  g.advance(2);
  return { x: +x.toFixed(1), z: +z.toFixed(1), y: +g.player.pos.y.toFixed(2), road: W.roadNameAt(x, z), district: (W.districtAt(x, z) || {}).id || null, valid };
}

/** Counts that need a scene walk (done once per direction, outside the timed frames). */
function census() {
  const g = VH.game;
  const R = g.renderer.renderer;
  const cam = g.renderer.camera;
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  const sphere = new THREE.Sphere();
  const c = { objects: 0, meshes: 0, visibleMeshes: 0, inFrustum: 0, shadowCasters: 0, instanced: 0, instances: 0, lights: 0, pointLights: 0, spotLights: 0, shadowLights: 0, sprites: 0 };
  const walk = (o, vis) => {
    c.objects++;
    const v = vis && o.visible;
    if (o.isMesh || o.isLine || o.isPoints || o.isSprite) {
      c.meshes++;
      if (v) {
        c.visibleMeshes++;
        if (o.isSprite) c.sprites++;
        if (o.castShadow) c.shadowCasters++;
        if (o.isInstancedMesh) {
          c.instanced++;
          c.instances += o.count;
        }
        if (!o.frustumCulled) c.inFrustum++;
        else if (o.geometry) {
          if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
          if (o.isInstancedMesh && o.boundingSphere === null && o.computeBoundingSphere) o.computeBoundingSphere();
          sphere.copy(o.isInstancedMesh && o.boundingSphere ? o.boundingSphere : o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
          if (frustum.intersectsSphere(sphere)) c.inFrustum++;
        }
      }
    }
    if (o.isLight && v) {
      c.lights++;
      if (o.isPointLight) c.pointLights++;
      if (o.isSpotLight) c.spotLights++;
      if (o.castShadow) c.shadowLights++;
    }
    for (const ch of o.children) walk(ch, v);
  };
  walk(g.scene, true);
  c.programs = R.info.programs ? R.info.programs.length : 0;
  c.textures = R.info.memory.textures;
  c.geometries = R.info.memory.geometries;
  c.peds = g.crowd && g.crowd.agents ? g.crowd.agents.length : 0;
  c.cars = g.vehicles && g.vehicles.list ? g.vehicles.list.length : 0;
  const size = R.getDrawingBufferSize(new THREE.Vector2());
  c.buffer = size.x + 'x' + size.y;
  return c;
}

/** One frame the way the game's loop runs it, inside a real requestAnimationFrame. */
function frames(n, opts) {
  const g = VH.game;
  const P = window.PERF;
  const R = g.renderer.renderer;
  const gl = R.getContext();
  const px = new Uint8Array(4);
  return new Promise((resolve) => {
    const out = [];
    let last = 0;
    let i = 0;
    const step = () => {
      const now = performance.now();
      if (opts.yaw !== undefined) g.cameraRig.yaw = opts.yaw;
      // A drive: the frames between two measured ones run here, straight away (simulated, not drawn).
      if (opts.every > 1) {
        const saved = g.renderer.render;
        g.renderer.render = () => {};
        for (let k = 1; k < opts.every; k++) {
          if (opts.drive) opts.drive();
          g._update(1 / 60);
        }
        g.renderer.render = saved;
      }
      if (opts.drive) opts.drive();
      const measure = i >= (opts.warm || 0);
      const census = opts.census && i === n - 1;
      P.acc = {};
      P.threeCalls = 0;
      P.shadowCalls = P.shadowTris = P.sceneCalls = P.sceneTris = 0;
      P.on = measure;
      if (census) P.owners = { main: {}, shadow: {}, mainTris: {}, shadowTris: {} };
      const skipRender = false;
      g._update(1 / 60);
      // Wait for the GPU (swiftshader: the CPU rasteriser) to finish this frame: a 1-pixel
      // readback is a real sync point (gl.finish() returns at once in Chrome).
      let fin = 0;
      if (measure && !skipRender && !opts.noSync) {
        const t = performance.now();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        fin = performance.now() - t;
      }
      P.on = false;
      if (measure) {
        const a = P.acc;
        const r = {};
        for (const k in a) r[k] = a[k];
        r['render.gpu'] = fin;
        if (!opts.every) r['frame.interval'] = last ? now - last : NaN;
        const info = R.info.render;
        r.$calls = info.calls;
        r.$tris = info.triangles;
        r.$callsShadow = P.shadowCalls;
        r.$callsMain = P.sceneCalls - P.shadowCalls;
        r.$callsPost = info.calls - P.sceneCalls;
        r.$trisShadow = P.shadowTris;
        r.$trisMain = P.sceneTris - P.shadowTris;
        if (census) {
          r.$owners = P.owners;
          r.$census = window.__census();
        }
        out.push(r);
      } else if (census) {
        out.push({ $owners: P.owners, $census: window.__census(), $censusOnly: true });
      }
      P.owners = null;
      last = now;
      i++;
      if (i < n) requestAnimationFrame(step);
      else resolve(out);
    };
    requestAnimationFrame(step);
  });
}

// ------------------------------------------------------------------ node side
function q(arr, p) {
  const a = arr.filter((v) => Number.isFinite(v)).sort((x, y) => x - y);
  if (!a.length) return NaN;
  const i = (a.length - 1) * p;
  const lo = Math.floor(i);
  return a[lo] + (a[Math.min(lo + 1, a.length - 1)] - a[lo]) * (i - lo);
}
function summarise(name, frames) {
  const timed = frames.filter((f) => !f.$censusOnly);
  const keys = new Set();
  for (const f of timed) for (const k of Object.keys(f)) if (!k.startsWith('$')) keys.add(k);
  const t = {};
  for (const k of keys) {
    const vals = timed.map((f) => f[k] || 0);
    t[k] = { med: +q(vals, 0.5).toFixed(3), p95: +q(vals, 0.95).toFixed(3), mean: +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(3) };
  }
  // Derived: simulation = the frame minus the render; the scene pass minus matrices and shadows; post.
  const derive = (k, fn) => {
    const vals = timed.map(fn);
    t[k] = { med: +q(vals, 0.5).toFixed(3), p95: +q(vals, 0.95).toFixed(3), mean: +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(3) };
  };
  derive('sim', (f) => (f.frame || 0) - (f.render || 0));
  derive('render.main', (f) => (f['render.scene'] || 0) - (f['render.matrix'] || 0) - (f['render.shadow'] || 0));
  if (timed.some((f) => f['render.postTotal'])) derive('render.post', (f) => (f['render.postTotal'] || 0) - (f['render.scene'] || 0));
  const cen = frames.filter((f) => f.$census).map((f) => f.$census);
  const c = {};
  const med = (k) => q(timed.map((f) => f[k]), 0.5);
  c.calls = med('$calls');
  c.callsMain = med('$callsMain');
  c.callsShadow = med('$callsShadow');
  c.callsPost = med('$callsPost');
  c.triangles = med('$tris');
  c.trianglesMain = med('$trisMain');
  c.trianglesShadow = med('$trisShadow');
  c.callsMax = Math.max(...timed.map((f) => f.$calls || 0));
  for (const k of Object.keys(cen[0] || {})) c[k] = typeof cen[0][k] === 'number' ? q(cen.map((x) => x[k]), 0.5) : cen[0][k];
  // Draw calls by owner: averaged over the census frames, top entries.
  const own = { main: {}, shadow: {}, mainTris: {}, shadowTris: {} };
  const ownFrames = frames.filter((f) => f.$owners);
  for (const f of ownFrames) for (const ph of Object.keys(own)) if (f.$owners[ph]) for (const [k, v] of Object.entries(f.$owners[ph])) own[ph][k] = (own[ph][k] || 0) + v / ownFrames.length;
  const top = (m) => Object.entries(m).map(([k, v]) => [k, Math.round(v)]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 30);
  return { name, t, c, owners: ownFrames.length ? { main: top(own.main), shadow: top(own.shadow), mainTris: top(own.mainTris), shadowTris: top(own.shadowTris) } : null };
}

function summariseProfile(profile) {
  const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
  const parent = new Map();
  for (const n of profile.nodes) for (const ch of n.children || []) parent.set(ch, n.id);
  const selfUs = new Map();
  for (let i = 0; i < profile.samples.length; i++) selfUs.set(profile.samples[i], (selfUs.get(profile.samples[i]) || 0) + (profile.timeDeltas[i] || 0));
  const key = (n) => {
    const cf = n.callFrame;
    const file = cf.url ? cf.url.split('/').pop() : '';
    return (cf.functionName || '(anonymous)') + (file ? ' ' + file + ':' + (cf.lineNumber + 1) : '');
  };
  const self = new Map();
  const total = new Map();
  let all = 0;
  const IDLE = new Set(['(program)', '(idle)', '(root)']);
  for (const [id, us] of selfUs) {
    const n = nodes.get(id);
    // Percentages are of the JS thread's busy time: "(program)" is mostly the wait for the GPU process.
    if (!IDLE.has(n.callFrame.functionName)) all += us;
    self.set(key(n), (self.get(key(n)) || 0) + us);
    const seen = new Set();
    for (let x = id; x !== undefined; x = parent.get(x)) {
      const k = key(nodes.get(x));
      if (seen.has(k)) continue;
      seen.add(k);
      total.set(k, (total.get(k) || 0) + us);
    }
  }
  const list = (m) => [...m].filter(([k]) => !IDLE.has(k)).sort((a, b) => b[1] - a[1]).slice(0, 60).map(([fn, us]) => ({ fn, ms: +(us / 1000).toFixed(1), pct: (100 * us) / all }));
  return { ms: all / 1000, self: list(self), total: list(total), idle: [...IDLE].map((k) => [k, +((self.get(k) || 0) / 1000).toFixed(1)]) };
}

async function measureTarget(pw, target, presetName, spots, nFrames, profileIds, size) {
  const file =
    target === 'src' ? path.join(ROOT, 'index.html')
      : target === 'dist' ? path.join(ROOT, 'dist/vicehaven.html')
        : /^\d+\.\d+$/.test(target) ? path.join(ROOT, 'releases/vicehaven-' + target + '.html')
          : path.resolve(target);
  if (!fs.existsSync(file)) throw new Error('no such target ' + file);
  const is23 = /2\.3/.test(path.basename(file)) || target === '2.3';
  const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const [w, h] = size;
  const p = await b.newPage({ viewport: { width: w, height: h } });
  const errs = [];
  p.on('pageerror', (e) => {
    errs.push(e.message);
    console.log('  PAGE', e.message);
  });
  const preset = PRESETS[presetName];
  await p.addInitScript((gr) => {
    try {
      localStorage.clear();
      const s = JSON.stringify({ version: 1, graphics: Object.assign({ fov: 65, showFps: true }, gr) });
      localStorage.setItem('vicehaven.settings.v1', s);
      localStorage.setItem('vicehaven-2.3.settings.v1', s);
    } catch (e) {}
  }, preset);
  const t0 = Date.now();
  await p.goto('file://' + file);
  await p.waitForFunction(() => (window.VH && VH.game && VH.game.state === 'title') || (window.VHBoot && VHBoot.fatalShown), null, { timeout: 600000 });
  const bootMs = Date.now() - t0;
  await p.evaluate(() => {
    const g = VH.game;
    g.freeze(true);
    g.noAutoStory = true;
    g.noAutoSave = true;
    g.input.requestLock = () => Promise.resolve(false);
    g.newGame();
    g.advance(3);
  });
  await p.evaluate(async () => {
    const a = VH.game.audio;
    if (a && a.ctx) await a.ctx.suspend();
    if (a) {
      a.setPaused = () => {};
      a.unlock = () => {};
    }
  });
  const info = await p.evaluate(`(${installProbe.toString()})(${clockOn})`);
  await p.evaluate(`window.__census = ${census.toString()}; window.__frames = ${frames.toString()}; window.__goSpot = ${goSpot.toString()};`);
  const graphics = await p.evaluate(() => VH.game.settings.data.graphics);
  console.log(`[perf] ${target} ${presetName}: v${info.version}, ${info.systems} systems, booted in ${(bootMs / 1000).toFixed(1)} s, graphics ${JSON.stringify(graphics)}`);
  const run = { meta: { target, file: path.relative(ROOT, file), preset: presetName, version: info.version, viewport: w + 'x' + h, date: new Date().toISOString(), bootMs, graphics }, spots: {}, where: {}, errors: errs, profiles: {} };

  const doSpot = async (s, profile) => {
    if (s.drive) return driveSpot(p, s, profile, run);
    const where = await p.evaluate((s) => window.__goSpot(s), s);
    if (!where.valid) {
      console.log(`  ${s.id}: not in this build, skipped`);
      return null;
    }
    run.where[s.id] = where;
    let out = [];
    // A walk: run along the street with the real keys (W + sprint), camera ahead.
    if (s.walk) {
      await p.evaluate(() => {
        const g = VH.game;
        g.input.enabled = true;
        for (const a of ['moveForward', 'sprint']) g.input.codesDown.add(g.input.bindings[a][0]);
      });
      out = await p.evaluate((n) => window.__frames(n, { yaw: 0, warm: 4, census: true }), nFrames * 4 + 4);
      await p.evaluate(() => VH.game.input.codesDown.clear());
    } else {
      for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) out = out.concat(await p.evaluate(({ n, yaw }) => window.__frames(n, { yaw, warm: 3, census: true }), { n: nFrames + 4, yaw }));
    }
    return out;
  };

  for (const s of spots) {
    if (s.v3 && is23) continue;
    const t = Date.now();
    const out = await doSpot(s);
    if (!out) continue;
    run.spots[s.id] = summarise(s.name, out);
    const sm = run.spots[s.id];
    console.log(`  ${s.id.padEnd(15)} frame ${fmt(sm.t.frame.med)} ms (p95 ${fmt(sm.t.frame.p95)}), sim ${fmt(sm.t.sim.med, 2)}, render ${fmt(sm.t.render && sm.t.render.med, 2)}, calls ${sm.c.calls} (main ${sm.c.callsMain}, shadow ${sm.c.callsShadow}), tris ${Math.round(sm.c.triangles / 1000)}k, casters ${sm.c.shadowCasters}, lights ${sm.c.lights}  [${((Date.now() - t) / 1000).toFixed(0)} s]`);
  }

  // Ablation: the same spot with one setting changed at a time (what each costs).
  if (ablateIds.length) {
    run.ablation = {};
    for (const id of ablateIds) {
      const s = SPOTS.find((x) => x.id === id);
      if (!s || s.drive || (s.v3 && is23)) continue;
      run.ablation[id] = {};
      for (const [vname, change] of ABLATE) {
        await p.evaluate(({ preset, change }) => {
          const st = VH.game.settings;
          for (const [k, v] of Object.entries(Object.assign({}, preset, change))) if (k !== 'quality') st.set('graphics.' + k, v);
        }, { preset, change });
        await p.evaluate((s) => window.__goSpot(s), s);
        let out = [];
        for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) out = out.concat(await p.evaluate(({ n, yaw }) => window.__frames(n, { yaw, warm: 3 }), { n: nFrames + 3, yaw }));
        const sm = summarise(vname, out);
        run.ablation[id][vname] = { frame: sm.t.frame.med, sim: sm.t.sim.med, render: sm.t.render.med, gpu: sm.t['render.gpu'].med, shadow: sm.t['render.shadow'] ? sm.t['render.shadow'].med : 0, calls: sm.c.calls, callsShadow: sm.c.callsShadow, tris: sm.c.triangles };
        console.log(`  ablate ${id} ${vname.padEnd(14)} ` + JSON.stringify(run.ablation[id][vname]));
      }
      await p.evaluate((preset) => {
        const st = VH.game.settings;
        for (const [k, v] of Object.entries(preset)) if (k !== 'quality') st.set('graphics.' + k, v);
      }, preset);
    }
  }

  // CPU profiles at a few spots (separate pass: the profiler slows the frame down).
  if (profileIds.length) {
    const cdp = await p.context().newCDPSession(p);
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
    for (const id of profileIds) {
      const s = SPOTS.find((x) => x.id === id);
      if (!s || (s.v3 && is23)) continue;
      if (!s.drive) {
        const where = await p.evaluate((s) => window.__goSpot(s), s);
        if (!where.valid) continue;
        await p.evaluate(() => window.__frames(6, { yaw: 0, noSync: true }));
      }
      await cdp.send('Profiler.start');
      if (s.drive) await driveSpot(p, s, true, run);
      else for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) await p.evaluate((yaw) => window.__frames(15, { yaw, noSync: true }), yaw);
      const { profile } = await cdp.send('Profiler.stop');
      run.profiles[id] = summariseProfile(profile);
      console.log(`  profile ${id}: ` + run.profiles[id].self.slice(0, 8).map((f) => f.fn + ' ' + f.pct.toFixed(1) + '%').join(', '));
    }
    await cdp.detach();
  }
  await b.close();
  return run;
}

/** The drive: a car at 30 m/s along ROUTE, every frame simulated, every 15th drawn and measured. */
async function driveSpot(p, s, profiling, run) {
  const res = await p.evaluate(async (args) => {
    const { ROUTE, profiling } = args;
    const maxMeters = profiling ? 600 : Infinity; // a profile needs ~30 s of driving, not the whole route
    const g = VH.game;
    const W = g.world;
    g.environment.setTime(13);
    if (g.police && g.police.reset) g.police.reset();
    const [x0, z0, x1, z1] = ROUTE[0];
    g.player.teleport(x0 - 10, z0 - 8, 0, 0.6);
    g.advance(0.5);
    let v = g.player.vehicle;
    if (!v) {
      v = g.vehicles.spawn('vireo', x0 - 10, z0 - 5, Math.PI / 2, { persistent: true });
      g.advance(0.2);
      const t = g.vehicles.findEnterable(g.player.pos.x, g.player.pos.z, 6);
      if (t) g.vehicles.beginEnter(t);
      g.advance(2.5);
      v = g.player.vehicle;
    }
    if (!v) return { error: 'could not get into a car' };
    const SPEED = 30;
    const DT = 1 / 60;
    let out = [];
    let skipped = 0;
    let driven = 0;
    for (const [ax, az, bx, bz] of ROUTE) {
      if (driven >= maxMeters) break;
      const len = Math.hypot(bx - ax, bz - az);
      const ux = (bx - ax) / len;
      const uz = (bz - az) / len;
      const yaw = Math.atan2(ux, uz);
      // Right-hand lane: to the driver's right is (-uz, ux) rotated... (yaw 0 faces +z; right is -x).
      const rx = -uz;
      const rz = ux;
      const lane = 3.5;
      // Split the leg into stretches that have a road in this build.
      let d = 0;
      while (d < len && driven < maxMeters) {
        const cx = ax + ux * d + rx * lane;
        const cz = az + uz * d + rz * lane;
        if (!W.roadNameAt(ax + ux * d, az + uz * d) && !(VH.Island && VH.Island.bridgeAt && VH.Island.bridgeAt(cx, cz))) {
          d += 20;
          skipped += 20;
          continue;
        }
        // Drive this stretch (up to 300 m, then check the road again).
        const end = Math.min(len, d + 300);
        const every = profiling ? 3 : 15;
        const n = Math.max(1, Math.round((end - d) / (SPEED * DT) / every));
        let k = 0;
        const place = () => {
          const dd = d + k * SPEED * DT;
          const px = ax + ux * dd + rx * lane;
          const pz = az + uz * dd + rz * lane;
          const gy = W.physics.groundHeight(px, pz, (v.pos.y || 0) + 3);
          v.place(px, pz, yaw, gy);
          v.setSpeed(SPEED);
          if (v.health !== undefined) v.health = 1000;
          k++;
        };
        const f = await window.__frames(n, { drive: place, every, noSync: profiling, census: !profiling && out.length % 25 === 0 });
        out = out.concat(f);
        driven += end - d;
        d = end;
      }
    }
    return { out, skipped, driven };
  }, { ROUTE, profiling });
  if (res.error) {
    console.log('  drive: ' + res.error);
    return null;
  }
  if (!profiling) run.where.drive = { driven: Math.round(res.driven), skipped: res.skipped };
  return res.out;
}

// ------------------------------------------------------------------ main
const pw = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
const targets = opt('targets', 'src,2.3').split(',');
const presets = opt('presets', 'low,medium,high').split(',');
const spotArg = opt('spots', 'all');
const spots = spotArg === 'all' ? SPOTS : spotArg.split(',').map((id) => SPOTS.find((s) => s.id === id)).filter(Boolean);
const nFrames = +opt('frames', 6);
const profArg = opt('profile', 'downtown,neonstrand,funfair_night,drive');
const profileIds = profArg === 'none' ? [] : profArg.split(',');
const clockOn = opt('clock', 'off') === 'on';
const ablateIds = opt('ablate', '') ? opt('ablate', '').split(',') : [];
const size = opt('size', '1280x720').split('x').map(Number);
fs.mkdirSync(outDir, { recursive: true });

const runs = [];
const save = () => {
  const json = { label, note: 'tools/perf.mjs: headless swiftshader on this machine; compare ms relatively, counts exactly', runs };
  fs.writeFileSync(path.join(outDir, label + '.json'), JSON.stringify(json, null, 1));
  const md = ['# Perf: ' + label, '', 'tools/perf.mjs, ' + new Date().toISOString() + ', viewport ' + size.join('x') + ', ' + nFrames + ' frames x 4 directions per spot. Software rendering: ms are relative; counts are exact.', table(runs)].concat(runs.map(detail));
  fs.writeFileSync(path.join(outDir, label + '.md'), md.join('\n') + '\n');
};
for (const preset of presets) {
  for (const target of targets) {
    const run = await measureTarget(pw, target, preset, spots, nFrames, profileIds, size);
    runs.push(run);
    save();
  }
}
console.log(table(runs));
console.log('\n[perf] wrote ' + path.join(outDir, label + '.json') + ' and .md');
