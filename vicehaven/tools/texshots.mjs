/*
 * tools/texshots.mjs — the texture pass's fixed screenshot views and texture census (docs/dev/TEX.md).
 *
 *   cd /home/user/gta6 && nice -n -10 node vicehaven/tools/texshots.mjs [options]
 *
 *   --target src           src (index.html), dist (dist/vicehaven.html) or a path to any game .html
 *   --preset medium        low | medium | high | ultra (the whole preset, as perf.mjs stores it)
 *   --out DIR              where the pictures go (default docs/dev/perf/tex-shots/<label>/<preset>)
 *   --label before         folder name under tex-shots/ (before, after, ...)
 *   --poses all            or a comma list of pose ids (see docs/dev/perf/tex-poses.json)
 *   --census on            also write the texture census: every texture the GPU holds (a WebGL hook
 *                          counts each texture upload, its size, format and mip levels: canvas
 *                          textures, render targets, shadow maps, cube maps), every texture three.js
 *                          materials in the scene point at (owner meshes, size, anisotropy, filters),
 *                          renderer.info.memory, and the boot / first-frame times
 *                          -> <out>/census.json (and a short summary on stdout)
 *   --size 1280x720        viewport
 *
 * The views are docs/dev/perf/tex-poses.json: a free camera [x, dy, z, tx, ty, tz, fov] where
 * dy is the height above the ground at (x, z) (physics.groundHeight; "abs": true for an absolute
 * y), an hour (13 unless given), weather (clear unless given), and optionally a car to park first
 * (a fixed type, place, heading and colour, so the close-up shows the same car every time), and
 * wet (how soaked the paving is, 0..1; rain takes minutes to soak it in play). Jay is
 * moved away from the camera, the HUD hidden, traffic and people are left as the game makes them.
 * Every later agent shoots exactly these poses: do not edit a pose, add a new id instead.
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
  return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : def;
};
const PRESETS = {
  low: { quality: 'low', renderScale: 0.75, maxPixelRatio: 1, shadows: 'off', drawDistance: 520, antialias: false, propDensity: 0.6, effects: 'low' },
  medium: { quality: 'medium', renderScale: 0.9, maxPixelRatio: 1, shadows: 'low', drawDistance: 720, antialias: false, propDensity: 0.85, effects: 'medium' },
  high: { quality: 'high', renderScale: 1.0, maxPixelRatio: 1.25, shadows: 'high', drawDistance: 950, antialias: true, propDensity: 1.0, effects: 'high' },
  ultra: { quality: 'ultra', renderScale: 1.0, maxPixelRatio: 2, shadows: 'ultra', drawDistance: 1400, antialias: true, propDensity: 1.0, effects: 'high' },
};
const target = opt('target', 'src');
const preset = opt('preset', 'medium');
const label = opt('label', 'before');
const outDir = path.resolve(opt('out', path.join(ROOT, 'docs/dev/perf/tex-shots', label, preset)));
const census = opt('census', 'off') === 'on';
const [W, H] = opt('size', '1280x720').split('x').map(Number);
const file = target === 'src' ? path.join(ROOT, 'index.html') : target === 'dist' ? path.join(ROOT, 'dist/vicehaven.html') : path.resolve(target);
const POSES = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/dev/perf/tex-poses.json'), 'utf8')).poses;
const want = opt('poses', 'all');
const poses = want === 'all' ? POSES : POSES.filter((p) => want.split(',').includes(p.id));
if (!PRESETS[preset]) throw new Error('unknown preset ' + preset);
fs.mkdirSync(outDir, { recursive: true });

// ------------------------------------------------------------------ the WebGL hook (runs before the game)
function glHook() {
  const T = (window.__texCensus = { live: new Map(), rb: new Map(), uploads: 0, nextId: 1 });
  const BPP = { 0x8058: 4, 0x8c43: 4, 0x1908: 4, 0x881a: 8, 0x8814: 16, 0x822f: 4, 0x8230: 8, 0x81a6: 4, 0x88f0: 4, 0x8cac: 4, 0x81a5: 2, 0x8229: 1, 0x822b: 2, 0x8d62: 2, 0x8051: 3, 0x8c41: 3, 0x1907: 3, 0x8cad: 8, 0x8c3a: 4 };
  for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
    if (!C) continue;
    const P = C.prototype;
    const binding = (gl, target) => gl.getParameter(target === gl.TEXTURE_2D ? gl.TEXTURE_BINDING_2D : target === gl.TEXTURE_CUBE_MAP || (target >= 0x8515 && target <= 0x851a) ? gl.TEXTURE_BINDING_CUBE_MAP : target === gl.TEXTURE_3D ? gl.TEXTURE_BINDING_3D : gl.TEXTURE_BINDING_2D_ARRAY);
    const rec = (gl, target, o) => {
      const t = binding(gl, target);
      if (!t) return;
      if (!t.__vhId) t.__vhId = T.nextId++;
      const cur = T.live.get(t.__vhId) || {};
      T.live.set(t.__vhId, Object.assign(cur, o));
      T.uploads++;
    };
    const oCreate = P.createTexture, oDelete = P.deleteTexture, oStorage = P.texStorage2D, oStorage3 = P.texStorage3D, oImage = P.texImage2D, oMip = P.generateMipmap, oRb = P.renderbufferStorage, oRbMs = P.renderbufferStorageMultisample;
    P.createTexture = function () { const t = oCreate.call(this); t.__vhId = T.nextId++; return t; };
    P.deleteTexture = function (t) { if (t && t.__vhId) T.live.delete(t.__vhId); return oDelete.call(this, t); };
    if (oStorage) P.texStorage2D = function (target, levels, fmt, w, h) {
      rec(this, target, { w, h, d: 1, levels, fmt, bpp: BPP[fmt] || 4, cube: target === this.TEXTURE_CUBE_MAP, kind: 'storage' });
      return oStorage.apply(this, arguments);
    };
    if (oStorage3) P.texStorage3D = function (target, levels, fmt, w, h, d) {
      rec(this, target, { w, h, d, levels, fmt, bpp: BPP[fmt] || 4, kind: 'storage3d' });
      return oStorage3.apply(this, arguments);
    };
    P.texImage2D = function (target, level, fmt) {
      if (level === 0) {
        let w, h;
        if (arguments.length >= 8) { w = arguments[3]; h = arguments[4]; } else { const src = arguments[5]; w = src && (src.width || src.videoWidth); h = src && (src.height || src.videoHeight); }
        const isCube = target >= 0x8515 && target <= 0x851a;
        rec(this, target, { w, h, d: 1, levels: 1, fmt, bpp: BPP[fmt] || 4, cube: isCube, kind: 'image' });
      }
      return oImage.apply(this, arguments);
    };
    P.generateMipmap = function (target) { const t = binding(this, target); if (t && t.__vhId && T.live.has(t.__vhId)) T.live.get(t.__vhId).mipGen = true; return oMip.call(this, target); };
    const rb = (gl, fmt, w, h, s) => { const r = gl.getParameter(gl.RENDERBUFFER_BINDING); if (!r) return; if (!r.__vhId) r.__vhId = T.nextId++; T.rb.set(r.__vhId, { w, h, samples: s || 1, fmt, bpp: BPP[fmt] || 4 }); };
    P.renderbufferStorage = function (t, fmt, w, h) { rb(this, fmt, w, h, 1); return oRb.apply(this, arguments); };
    if (oRbMs) P.renderbufferStorageMultisample = function (t, s, fmt, w, h) { rb(this, fmt, w, h, s); return oRbMs.apply(this, arguments); };
  }
}

/** Sum the hooked GPU textures (bytes incl. mips) and walk the scene for three.js texture owners. */
function takeCensus() {
  const T = window.__texCensus;
  const g = VH.game;
  const gpu = [];
  for (const [id, t] of T.live) {
    if (!t.w) continue;
    const faces = t.cube ? 6 : 1;
    const mips = t.levels > 1 || t.mipGen ? 4 / 3 : 1;
    gpu.push({ id, w: t.w, h: t.h, d: t.d || 1, fmt: t.fmt, cube: !!t.cube, mips: mips > 1, bytes: Math.round(t.w * t.h * (t.d || 1) * faces * t.bpp * mips) });
  }
  const rbs = [];
  for (const [, r] of T.rb) rbs.push({ w: r.w, h: r.h, samples: r.samples, fmt: r.fmt, bytes: r.w * r.h * r.bpp * r.samples });
  // three.js side: every texture a material in the scene points at.
  const seen = new Map();
  const add = (tex, owner, slot) => {
    if (!tex || !tex.isTexture || tex.isRenderTargetTexture) return;
    let e = seen.get(tex.uuid);
    if (!e) {
      const img = tex.image || (tex.source && tex.source.data) || {};
      e = { name: tex.name || '', kind: tex.isCanvasTexture ? 'canvas' : tex.isDataTexture ? 'data' : tex.isCubeTexture ? 'cube' : tex.constructor.name, w: img.width || 0, h: img.height || 0, anisotropy: tex.anisotropy, minFilter: tex.minFilter, magFilter: tex.magFilter, mips: tex.generateMipmaps, wrap: tex.wrapS, repeat: [tex.repeat.x, tex.repeat.y], srgb: tex.colorSpace, slots: new Set(), owners: new Map(), meshes: 0 };
      seen.set(tex.uuid, e);
    }
    e.slots.add(slot);
    e.meshes++;
    if (e.owners.size < 6) e.owners.set(owner, (e.owners.get(owner) || 0) + 1);
  };
  const SLOTS = ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'aoMap', 'bumpMap', 'lightMap', 'envMap', 'displacementMap'];
  const fromMat = (m, owner) => {
    if (!m) return;
    for (const s of SLOTS) if (m[s]) add(m[s], owner, s);
    if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) add(v, owner, 'uniform:' + k); }
    if (m.userData && m.userData.shader) for (const k in m.userData.shader.uniforms) { const v = m.userData.shader.uniforms[k].value; if (v && v.isTexture) add(v, owner, 'uniform:' + k); }
  };
  g.scene.traverse((o) => {
    if (!o.material) return;
    const owner = (o.name || (o.parent && o.parent.name) || o.type).slice(0, 40);
    for (const m of [].concat(o.material)) fromMat(m, owner);
    if (o.customDepthMaterial) fromMat(o.customDepthMaterial, owner);
  });
  // The building material's samplers live in onBeforeCompile: name them from VH.Textures.
  const named = new Map();
  if (VH.Textures && VH.Textures.list) for (const k in VH.Textures.list) named.set(VH.Textures.list[k].uuid, k);
  const three = [];
  for (const [uuid, e] of seen) three.push(Object.assign(e, { key: named.get(uuid) || '', slots: [...e.slots].join(','), owners: [...e.owners].map(([k, n]) => k + ' x' + n).join('; '), bytes: Math.round(e.w * e.h * 4 * (e.mips ? 4 / 3 : 1)) }));
  for (const k in (VH.Textures && VH.Textures.list) || {}) {
    const t = VH.Textures.list[k];
    if (!seen.has(t.uuid)) three.push({ key: k, name: '', kind: 'canvas', w: t.image.width, h: t.image.height, anisotropy: t.anisotropy, minFilter: t.minFilter, mips: t.generateMipmaps, slots: 'via onBeforeCompile', owners: '(building shader)', bytes: Math.round(t.image.width * t.image.height * 4 * 4 / 3) });
  }
  three.sort((a, b) => b.bytes - a.bytes);
  gpu.sort((a, b) => b.bytes - a.bytes);
  const sum = (l) => l.reduce((s, x) => s + x.bytes, 0);
  const R = g.renderer.renderer;
  return {
    gpuTextures: gpu.length,
    gpuTextureMB: +(sum(gpu) / 1048576).toFixed(2),
    gpuSampledMB: +(sum(gpu.filter((t) => t.mips)) / 1048576).toFixed(2),
    renderbufferMB: +(sum(rbs) / 1048576).toFixed(2),
    threeTextures: three.length,
    threeTextureMB: +(sum(three) / 1048576).toFixed(2),
    infoMemory: Object.assign({}, R.info.memory),
    maxAnisotropy: R.capabilities.getMaxAnisotropy(),
    gameAnisotropy: g.renderer.maxAnisotropy,
    gpu, renderbuffers: rbs, three,
  };
}

// ------------------------------------------------------------------ one pose
function setPose(pose) {
  const g = VH.game;
  const env = g.environment;
  const W = g.world;
  env.clockRunning = false;
  env.setTime(pose.hour !== undefined ? pose.hour : 13);
  if (g.weather) {
    g.weather.fixed = true;
    g.weather.setState(pose.weather || 'clear', 0.05);
    // Wetness builds over minutes of rain (weather.js): a pose can start it soaked.
    g.weather.wet = pose.wet !== undefined ? pose.wet : 0;
  }
  if (g.police && g.police.reset) g.police.reset();
  const c = pose.cam;
  const gy = (x, z) => W.physics.groundHeight(x, z, pose.maxY || 3);
  const y = pose.abs ? c[1] : gy(c[0], c[2]) + c[1];
  const ty = pose.abs ? c[4] : gy(c[3], c[5]) + c[4];
  // Jay waits out of sight (behind the camera) so the crowd and the world stream around the view.
  const back = Math.atan2(c[0] - c[3], c[2] - c[5]);
  g.player.teleport(c[0] + Math.sin(back) * 3, c[2] + Math.cos(back) * 3, 0, gy(c[0] + Math.sin(back) * 3, c[2] + Math.cos(back) * 3) + 0.2);
  if (pose.car) {
    const k = pose.car;
    for (const v of g.vehicles.list.slice()) if (v !== g.player.vehicle && Math.hypot(v.pos.x - k.x, v.pos.z - k.z) < 6 && g.vehicles.remove) g.vehicles.remove(v);
    if (!window.__texCar) window.__texCar = {};
    if (!window.__texCar[pose.id]) window.__texCar[pose.id] = g.vehicles.spawn(k.type, k.x, k.z, k.heading, { color: k.color, persistent: true, sleeping: true, role: 'parked', seed: 7 });
  }
  g.advance(pose.settle || 2.5);
  const cam = g.renderer.camera;
  cam.position.set(c[0], y, c[2]);
  cam.lookAt(c[3], ty, c[5]);
  cam.fov = c[6] || 65;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  g.crowd.update(1 / 60, g.player.pos);
  g.world.update(1, cam.position);
  g.environment.update(0, new THREE.Vector3(c[0], 0, c[2]));
  return { y: +y.toFixed(2), ty: +ty.toFixed(2), district: (W.districtAt(c[0], c[2]) || {}).id || null, road: W.roadNameAt(c[0], c[2]) || null };
}

function drawPose() {
  const g = VH.game;
  const t0 = performance.now();
  if (g.hud && g.hud.root) g.hud.root.style.visibility = 'hidden';
  // Subtitles, toasts and every other overlay: only the game canvas shows.
  const canvas = g.renderer.renderer.domElement;
  for (const el of document.body.children) if (!el.contains(canvas)) el.style.visibility = 'hidden';
  g.player.model.root.visible = false;
  if (g.renderer.post) g.renderer.post.flash = 0;
  g.renderer.render(g.scene, 1 / 60);
  return performance.now() - t0;
}

// ------------------------------------------------------------------ main
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
const result = { target, preset, file: path.relative(ROOT, file), date: new Date().toISOString(), size: [W, H], poses: {} };
try {
  const p = await b.newPage({ viewport: { width: W, height: H } });
  const errs = [];
  p.on('pageerror', (e) => errs.push('PAGE ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('error: ' + m.text()); });
  if (census) await p.addInitScript(glHook);
  await p.addInitScript((g) => { try { localStorage.clear(); localStorage.setItem('vicehaven.settings.v1', JSON.stringify({ version: 1, graphics: Object.assign({ auto: false }, g) })); } catch (e) {} }, PRESETS[preset]);
  const t0 = Date.now();
  await p.goto('file://' + file);
  await p.waitForFunction(() => (window.VH && VH.game && VH.game.state === 'title') || (window.VHBoot && VHBoot.fatalShown), null, { timeout: 400000, polling: 100 });
  result.bootToTitleS = +((Date.now() - t0) / 1000).toFixed(2);
  // (Settings version 4 moves Ultra to High on built-in graphics, swiftshader included: put the asked-for preset back.)
  const moved = await p.evaluate((q) => { const s = VH.settings; if (s && s.data.graphics.quality !== q && s.applyPreset) { s.applyPreset(q); return true; } return false; }, preset);
  if (moved) await p.waitForFunction(() => !(VH.Textures && VH.Textures._busy), null, { timeout: 120000, polling: 200 });
  const ng = await p.evaluate(() => {
    const g = VH.game;
    g.freeze(true); g.noAutoStory = true; g.noAutoSave = true; g.input.requestLock = () => Promise.resolve(false);
    const a = performance.now();
    g.newGame(); g.advance(0.1);
    const b2 = performance.now();
    g.renderOnce();
    const c = performance.now();
    g.advance(3);
    return { newGameMs: b2 - a, firstFrameMs: c - b2, version: VH.VERSION };
  });
  await p.evaluate(async () => { const a = VH.game.audio; if (a && a.ctx) await a.ctx.suspend(); if (a) { a.setPaused = () => {}; a.unlock = () => {}; } });
  result.bootToPlayableS = +((Date.now() - t0) / 1000).toFixed(2);
  Object.assign(result, ng);
  console.log(`[texshots] ${target} ${preset} v${ng.version}: title ${result.bootToTitleS} s, first playable ${result.bootToPlayableS} s (new game ${ng.newGameMs.toFixed(0)} ms, first frame ${ng.firstFrameMs.toFixed(0)} ms)`);
  if (census) {
    result.censusAtStart = await p.evaluate(`(${takeCensus.toString()})()`);
    const c = result.censusAtStart;
    console.log(`[texshots] census at start: GPU ${c.gpuTextures} textures ${c.gpuTextureMB} MB (sampled, mipmapped ${c.gpuSampledMB} MB), renderbuffers ${c.renderbufferMB} MB; three.js ${c.threeTextures} textures ${c.threeTextureMB} MB; info.memory ${JSON.stringify(c.infoMemory)}; aniso max ${c.maxAnisotropy} game ${c.gameAnisotropy}`);
  }
  for (const pose of poses) {
    const s = Date.now();
    const where = await p.evaluate(`(${setPose.toString()})(${JSON.stringify(pose)})`);
    const ms = await p.evaluate(`(${drawPose.toString()})()`);
    const f = path.join(outDir, pose.id + '.png');
    await p.screenshot({ path: f, timeout: 120000 });
    result.poses[pose.id] = Object.assign(where, { renderMs: +ms.toFixed(1) });
    console.log(`  ${pose.id.padEnd(16)} ${JSON.stringify(where)} [${((Date.now() - s) / 1000).toFixed(1)} s]`);
  }
  if (census) {
    result.censusAtEnd = await p.evaluate(`(${takeCensus.toString()})()`);
    const c = result.censusAtEnd;
    console.log(`[texshots] census after the tour: GPU ${c.gpuTextures} textures ${c.gpuTextureMB} MB (sampled ${c.gpuSampledMB} MB), renderbuffers ${c.renderbufferMB} MB; three.js ${c.threeTextures} textures ${c.threeTextureMB} MB; info.memory ${JSON.stringify(c.infoMemory)}`);
  }
  result.errors = errs.slice(0, 20);
  if (errs.length) console.log('[texshots] page errors:', errs.slice(0, 5).join(' | '));
} finally {
  await b.close();
}
fs.writeFileSync(path.join(outDir, census ? 'census.json' : 'run.json'), JSON.stringify(result, null, 1));
console.log('[texshots] wrote ' + path.relative(ROOT, outDir));
