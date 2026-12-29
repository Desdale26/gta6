/*
 * tools/headless.mjs — a small helper for headless play-tests (for builders and reviewers).
 *
 *   import { boot, shot, still } from '/home/user/gta6/vicehaven/tools/headless.mjs';
 *   const { b, p, errs } = await boot(1280, 720, 'medium');   // index.html, new game, frozen
 *   await p.evaluate(() => { VH.game.player.teleport(x, z, yaw, y); VH.game.advance(0.5); });
 *   await p.evaluate(() => { T.hold('moveForward'); VH.game.advance(2); T.release(); });
 *   await shot(p, 'name');          // what the player sees
 *   await still(p, 'name', [x, y, z, tx, ty, tz, fov]);   // a free camera picture
 *   await b.close();
 *
 * The game is frozen after boot: time only moves with VH.game.advance(seconds), so
 * tests behave the same on a slow software renderer. FPS means nothing here.
 * T.hold(action) / T.release(action) press the real key bindings (input.bindings);
 * T.press(action) queues one press; the walk key goes where the camera looks
 * (set VH.game.cameraRig.yaw: 0 = south (+z), PI = north, PI/2 = east).
 * Pictures go to SHOTS_DIR (default: <os tmp>/vicehaven-shots). Look at them.
 * ONE browser at a time on this machine, and close it when done (memory).
 */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const pw = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
export const OUT = (process.env.SHOTS_DIR || path.join(os.tmpdir(), 'vicehaven-shots')).replace(/\/?$/, '/');
fs.mkdirSync(OUT, { recursive: true });

/** Boot index.html (or opts.file, e.g. dist/vicehaven.html; or TARGET=dist), start a new game, freeze it, install window.T. */
export async function boot(w = 1280, h = 720, quality = 'medium', opts = {}) {
  const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const p = await b.newPage({ viewport: { width: w, height: h } });
  const errs = [];
  p.on('pageerror', (e) => { const m = 'PAGE ' + e.message + ' ' + (e.stack || '').split('\n').slice(0, 4).join(' | '); errs.push(m); console.log(m); });
  p.on('console', (m) => { if (m.type() === 'error') { errs.push('error: ' + m.text()); console.log('ERR', m.text()); } if (opts.log && m.type() === 'log') console.log('LOG', m.text()); });
  await p.addInitScript((q) => { try { localStorage.clear(); localStorage.setItem('vicehaven.settings.v1', JSON.stringify({ version: 1, graphics: { quality: q } })); } catch (e) {} }, quality);
  // TARGET=dist (as smoke.mjs and save-test.mjs take it) boots the single-file build instead of index.html.
  const file = opts.file || path.join(path.dirname(new URL(import.meta.url).pathname), '..', process.env.TARGET === 'dist' ? 'dist/vicehaven.html' : 'index.html');
  await p.goto('file://' + path.resolve(file));
  await p.waitForFunction(() => (window.VH && VH.game && VH.game.state === 'title') || (window.VHBoot && VHBoot.fatalShown), null, { timeout: 400000 });
  await p.evaluate(() => { const g = VH.game; g.freeze(true); g.noAutoStory = true; g.noAutoSave = true; g.input.requestLock = () => Promise.resolve(false); g.newGame(); g.advance(3); });
  await p.evaluate(async () => { const a = VH.game.audio; if (a && a.ctx) await a.ctx.suspend(); if (a) { a.setPaused = () => {}; a.unlock = () => {}; } });
  await p.evaluate(() => {
    const g = VH.game;
    window.T = {
      hold(actions) { const i = g.input; i.enabled = true; for (const a of [].concat(actions)) { const c = i.bindings[a][0]; i.codesDown.add(c); } },
      release(actions) { const i = g.input; for (const a of [].concat(actions || Object.keys(i.bindings))) { const c = i.bindings[a][0]; i.codesDown.delete(c); } },
      press(a) { g.input.enabled = true; g.input._queuePress(a); },
      pos() { const P = g.player.pos; return [+P.x.toFixed(2), +P.y.toFixed(2), +P.z.toFixed(2)]; },
      cam(yaw, pitch) { const r = g.cameraRig; if (yaw !== undefined) r.yaw = yaw; if (pitch !== undefined) r.pitch = pitch; },
    };
  });
  return { b, p, errs };
}

/** A screenshot of what the player sees. Returns the file path. */
export async function shot(p, name) {
  await p.evaluate(() => VH.game.renderOnce());
  const vp = p.viewportSize();
  const f = OUT + name + '_' + vp.width + '.png';
  await p.screenshot({ path: f, timeout: 120000 });
  return f;
}

/** A free-camera still. cam = [x, y, z, tx, ty, tz, fov]; opts.hud: keep the HUD; opts.hideJay. */
export async function still(p, name, cam, opts = {}) {
  await p.evaluate(({ cam, hideHud, hideJay }) => {
    const g = VH.game;
    if (hideHud && g.hud && g.hud.root) g.hud.root.style.visibility = 'hidden';
    if (hideJay) g.player.model.root.visible = false;
    const c = g.renderer.camera;
    c.position.set(cam[0], cam[1], cam[2]); c.lookAt(cam[3], cam[4], cam[5]);
    if (cam[6]) c.fov = cam[6];
    c.updateProjectionMatrix(); c.updateMatrixWorld();
    g.crowd.update(1 / 60, g.player.pos);
    g.world.update(1, c.position);
    g.environment.update(0, new THREE.Vector3(cam[0], 0, cam[2]));
    if (g.renderer.post) g.renderer.post.flash = 0;
    g.renderer.render(g.scene, 1 / 60);
    g.player.model.root.visible = true;
    if (g.hud && g.hud.root) g.hud.root.style.visibility = '';
    c.fov = g.cameraRig.fov || c.fov;
  }, { cam, hideHud: opts.hud !== true, hideJay: !!opts.hideJay });
  const vp = p.viewportSize();
  const f = OUT + name + '_' + vp.width + '.png';
  await p.screenshot({ path: f, timeout: 120000 });
  return f;
}
