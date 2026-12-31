/*
 * tools/boats-play.mjs — can Danny drive a boat? (BOATS-BUILD: "bro why cant i drive any boats")
 *
 *   cd /home/user/gta6/vicehaven && timeout 1500 nice -n -10 node tools/boats-play.mjs
 *   ONLY=continue,edge,cove,berths,quay,bail,lookalike,map,finger,hire   some parts only (comma list)
 *   SHOTS=1 ...   also writes pictures to SHOTS_DIR (default <os tmp>/vicehaven-shots/boatsplay-*.png): look at them
 *   TARGET=dist   the single-file build instead of index.html
 *
 * Every key here is a real key press (Playwright's page.keyboard on the page, after the title screen's New Game
 * button, as a player starts): F, W/A/S/D. Time moves with VH.game.advance() (the game is frozen, so a slow
 * software renderer plays the same). Checks:
 *   continue   Continue next to a moored boat at each marina (Coral, Paloma Harbour, Paloma Cove, Willow Lake):
 *              the boat is there under the fade, F boards it; every fixed spot (the planes, the tanks too) is filled
 *              within 2 s; saved sitting in a moored boat: Continue puts him in it and no twin appears on the spot
 *   berths     every jetty and quay berth: W from the berth with A/D steering for a point out in the fairway reaches it
 *              (12 s); W+A / W+D held 3 s from the berth never leaves it trapped (S or W with a lock then moves it
 *              3 m); and from there a scripted driver reaches the fairway (40 s; 26 of the 28 at least)
 *   quay       a jet ski driven into Paloma Harbour's quay never climbs it, and S backs it off; one run up the slipway
 *              backs off with S
 *   bail       over the side of a Thunderchild at full speed: it stops within 40 m
 *   lookalike  F beside a scenery boat on a pontoon, and swimming beside a bay boat: "Not that one..."; none at a real one
 *   map        the four boat anchors on the map at the spawn (any distance), during a job and online; their filter
 *   finger     walking (W) down a Coral Marina pontoon to a moored boat: the prompt, F boards
 *   hire       a hired rowing boat still at the jetty comes back after Continue (once, and the money taken once)
 *   edge       (BOATS-FIX) Continue standing on a Coral finger's edge 0.3 m off a moored boat: it is there, F boards;
 *              in the water on a spot as the world resets: back as soon as he swims off it
 *   cove       (BOATS-FIX) F at Paloma Cove's kayak rack says where to hire one; the yacht club channel's scenery boats
 *              end at the finger tips; the harbour's map anchor names the Old Paloma quay
 * Prints PASS/FAIL; exit code 1 on a FAIL. ONE browser at a time on this machine.
 */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const pw = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
const OUT = (process.env.SHOTS_DIR || path.join(os.tmpdir(), 'vicehaven-shots')).replace(/\/?$/, '/');
fs.mkdirSync(OUT, { recursive: true });
const SHOTS = !!process.env.SHOTS;
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const want = (k) => !ONLY || ONLY.has(k);
const FILE = path.join(path.dirname(new URL(import.meta.url).pathname), '..', process.env.TARGET === 'dist' ? 'dist/vicehaven.html' : 'index.html');

const results = [];
function record(name, ok, detail) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  — ' + JSON.stringify(detail) : ''));
}

const b = await pw.chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
p.on('dialog', (d) => d.accept());
p.on('pageerror', (e) => { errs.push(e.message); console.log('PAGE', e.message); });
await p.addInitScript(() => { try { if (!sessionStorage.getItem('bp')) { localStorage.clear(); sessionStorage.setItem('bp', '1'); } } catch (e) {} });
await p.goto('file://' + path.resolve(FILE));
await p.waitForFunction(() => window.VH && VH.game && VH.game.freeze && document.querySelector('#screen-title button'), null, { timeout: 400000 });
await p.evaluate(() => { VH.game.freeze(true); VH.game.noAutoStory = true; });
await p.waitForTimeout(800);

const adv = (n, dt = 0.05) => p.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) VH.game.advance(dt); }, [n, dt]);
async function ready() {
  for (let i = 0; i < 2000; i++) {
    const ok = await p.evaluate(() => { const g = VH.game; for (let k = 0; k < 4; k++) g.advance(0.05); return g.state === 'playing' && g.input.enabled && !g.player.frozen; });
    if (ok) return true;
  }
  return false;
}
async function pic(name) {
  if (!SHOTS) return;
  await p.evaluate(() => VH.game.renderOnce());
  await p.screenshot({ path: OUT + 'boatsplay-' + name + '.png' });
}
async function pressF() {
  await p.keyboard.press('KeyF');
  for (let i = 0; i < 60; i++) {
    if (await p.evaluate(() => { const g = VH.game; g.advance(0.05); g.advance(0.05); return g.player.inVehicle && !g.vehicles.entering; })) return true;
  }
  return false;
}
async function outOf() {
  await p.evaluate(() => { const g = VH.game; if (g.player.inVehicle) g.vehicles.exitVehicle(); g.advance(0.2); });
}
const prompt = () => p.evaluate(() => { const g = VH.game; g._vehiclePrompt(); return g.hud.carPrompt.classList.contains('visible') ? g.hud.carPromptLabel.textContent : null; });
// Where Jay stands to step aboard spot i's boat: behind the stern on the quay, on the pontoon beside it, or in the water.
const standBy = (i) => p.evaluate((i) => {
  const g = VH.game;
  const P = g.player;
  if (P.inVehicle) g.vehicles.exitVehicle();
  const s = g.marinas.spots[i];
  const v = s.v;
  if (!v || v.removed) return null;
  const sn = Math.sin(v.yaw), cs = Math.cos(v.yaw);
  const side = v.doorSide || 1;
  for (const [lz, lx] of [[-(v.hz + 1.1), 0], [0, side * (v.hx + 1.0)], [0, -side * (v.hx + 1.0)]]) {
    const x = v.pos.x + sn * lz + cs * lx, z = v.pos.z + cs * lz - sn * lx;
    const y = g.physics.groundHeight(x, z, 1.5);
    if (y > -0.6) {
      P.teleport(x, z, Math.atan2(v.pos.x - x, v.pos.z - z), y);
      for (let k = 0; k < 6; k++) g.advance(0.05);
      return { x, z, swim: false };
    }
  }
  // Nowhere to stand (the Cove's jet skis in the shallows): in the water beside it.
  const x = v.pos.x + cs * side * (v.hx + 0.9), z = v.pos.z - sn * side * (v.hx + 0.9);
  const wy = VH.Water.surface(x, z);
  P.teleport(x, z, 0, wy);
  P.pos.y = wy - 1.34;
  P.swim.enter('wade');
  g.advance(0.3);
  return { x, z, swim: true };
}, i);
// The boat back on its spot as it was moored (between the berth runs).
const remoor = (i) => p.evaluate((i) => {
  const g = VH.game;
  const s = g.marinas.spots[i];
  if (g.player.inVehicle) g.vehicles.exitVehicle();
  let v = s.v;
  if (!v || v.removed) v = g.vehicles.lastPlayerCar;
  if (v && v.kind === 'boat' && v.type === s.type) {
    v.place(s.x, s.z, s.yaw);
    v.vel.set(0, 0, 0);
    v.omega = v.vF = v.vL = 0;
    v.yaw = s.yaw;
    v.aground = 0;
    v.health = 1000;
    v.sleeping = true;
    s.v = v;
    v.fixedSpot = s;
  }
  g.advance(0.2);
}, i);
const down = new Set();
async function keys(list) {
  for (const k of [...down]) if (!list.includes(k)) { await p.keyboard.up(k); down.delete(k); }
  for (const k of list) if (!down.has(k)) { await p.keyboard.down(k); down.add(k); }
}
/**
 * A player's steering for a point: W and A/D by the bearing. Stuck (slower than 0.6 m/s for 1 s), what a player
 * tries in turn: S with the lock that swings the bow round (9 m at least), then W with full
 * left lock, then W with full right lock (3 s each, or until it has moved 6 m). Backing out it keeps going (up to 14 m,
 * 8 s) until the bow points roughly back the way out, as a player would before opening up again.
 */
async function steerTo(tgt, T, unstick) {
  let stuckT = 0, escT = 0, esc = -1, nEsc = 0, at0 = null;
  for (let t = 0; t < T; t += 0.1) {
    const r = await p.evaluate((tgt) => { const g = VH.game; const v = g.player.vehicle; g.advance(0.05); g.advance(0.05); if (!v) return null; const w = Math.atan2(tgt.x - v.pos.x, tgt.z - v.pos.z); return { x: v.pos.x, z: v.pos.z, d: Math.hypot(tgt.x - v.pos.x, tgt.z - v.pos.z), err: Math.atan2(Math.sin(w - v.yaw), Math.cos(w - v.yaw)), sp: v.speed }; }, tgt);
    if (!r) break;
    if (r.d < 8) { await keys([]); return +t.toFixed(1); }
    if (escT > 0) {
      escT -= 0.1;
      { const m = Math.hypot(r.x - at0.x, r.z - at0.z); if (esc === 0 ? (m > 9 && Math.abs(r.err) < 2.2) || m > 14 || (m > 3 && Math.abs(r.err) < 0.8) : m > 6) escT = 0; }
      await keys(esc === 0 ? ['KeyS', r.err > 0 ? 'KeyD' : 'KeyA'] : ['KeyW', esc === 1 ? 'KeyA' : 'KeyD']);
      continue;
    }
    stuckT = r.sp < 0.6 ? stuckT + 0.1 : 0;
    if (unstick && stuckT > 1) {
      stuckT = 0;
      esc = nEsc++ % 3;
      escT = esc === 0 ? 8 : 3;
      at0 = { x: r.x, z: r.z };
      continue;
    }
    if (stuckT === 0) nEsc = 0; // (moving again: start over at S next time)
    await keys(r.err > 0.12 ? ['KeyW', 'KeyA'] : r.err < -0.12 ? ['KeyW', 'KeyD'] : ['KeyW']);
  }
  await keys([]);
  return null;
}

await p.click('#screen-title button:has-text("New Game")');
record('a new game from the title screen, playing', await ready());
await p.evaluate(() => { const g = VH.game; g.noAutoSave = true; window.__toasts = []; const o = g.hud.showToast.bind(g.hud); g.hud.showToast = (t) => { window.__toasts.push(t); o(t); }; });
const toasts = () => p.evaluate(() => { const t = window.__toasts.slice(); window.__toasts.length = 0; return t; });
const spots = await p.evaluate(() => VH.game.marinas.spots.map((s, i) => ({ i, type: s.type, x: s.x, z: s.z, yaw: s.yaw, berth: !!(s.stern || s.slip), hz: VH.Boats.TYPES[s.type].spec.length / 2 })));
const pick = (f) => spots.find(f);

try {
  // ------------------------------------------------------------ Continue at each marina
  if (want('continue')) {
    const places = [['Coral Marina', pick((s) => s.type === 'swift' && s.berth && s.x < 600)], ['Paloma Harbour', pick((s) => s.type === 'riptide' && s.x > 700 && s.x < 800)], ['Paloma Cove', pick((s) => s.x > 1000)], ['Willow Lake', pick((s) => s.type === 'marshhog')]];
    for (const [name, s] of places) {
      if (!s) { record('continue at ' + name + ': a moored boat there', false); continue; }
      await standBy(s.i);
      await p.evaluate(() => { const g = VH.game; g.noAutoSave = false; g._autoSave(); g.noAutoSave = true; g.quitToTitle(); });
      await p.waitForTimeout(300);
      await p.click('#screen-title button:has-text("Continue")');
      const early = await p.evaluate((i) => { const g = VH.game; g.advance(0.05); g.advance(0.05); const fx = g.vehicles.fixedSpots; return { boat: !!(g.marinas.spots[i].v && !g.marinas.spots[i].v.removed), filled: fx.filter((f) => f.v && !f.v.removed).length, total: fx.length, state: g.state }; }, s.i);
      await ready();
      await adv(10);
      const all = await p.evaluate(() => { const fx = VH.game.vehicles.fixedSpots; return { filled: fx.filter((f) => f.v && !f.v.removed).length, total: fx.length, types: Array.from(new Set(fx.map((f) => VH.Vehicle.typeSpec(f.type).kind))).sort().join(',') }; });
      const pr = await prompt();
      const sw = await p.evaluate(() => VH.game.player.state === 'swim' && VH.game.player.swim.prompt());
      const ok = await pressF();
      const inIt = await p.evaluate((i) => VH.game.player.vehicle === VH.game.marinas.spots[i].v, s.i);
      record('continue at ' + name + ': the moored ' + s.type + ' is there at once (the first frame after Continue), every fixed spot filled (' + all.types + '), F boards it', early.boat && all.filled === all.total && ok && inIt, { early, all, prompt: pr || (sw && sw.text), ok, inIt });
      if (name === 'Coral Marina') await pic('continue-coral');
      await outOf();
    }
    // Saved aboard a moored boat on its own spot: Continue, aboard it, and only one boat there.
    const s = pick((q) => q.type === 'launch' && q.x > 700);
    await standBy(s.i);
    const boarded = await pressF();
    await p.evaluate(() => { const g = VH.game; g.noAutoSave = false; g._autoSave(); g.noAutoSave = true; g.quitToTitle(); });
    await p.waitForTimeout(300);
    await p.click('#screen-title button:has-text("Continue")');
    await ready();
    await adv(20);
    const twin = await p.evaluate((s) => { const g = VH.game; const near = g.vehicles.list.filter((v) => !v.removed && Math.hypot(v.pos.x - s.x, v.pos.z - s.z) < 4); return { inV: g.player.inVehicle, type: g.player.vehicle && g.player.vehicle.type, near: near.length }; }, s);
    record('saved aboard a moored launch: Continue puts him in it, no second one on the spot', boarded && twin.inV && twin.type === 'launch' && twin.near === 1, twin);
    await outOf();
  }

  // ------------------------------------------------------------ Continue on the pontoon's edge (BOATS-FIX)
  if (want('edge')) {
    // Saved standing on the very edge of a Coral finger, 0.3 m off a moored boat's flank (where the prompt shows):
    // its spot counted as "Jay on the footprint", so it never came back while he was near.
    const res = [];
    for (const s of spots.filter((q) => q.berth && q.x < 600 && q.type !== 'riptide').slice(0, 3)) {
      const st = await p.evaluate((i) => { const g = VH.game, v = g.marinas.spots[i].v; if (!v) return null; const side = v.doorSide || 1; const sn = Math.sin(v.yaw), cs = Math.cos(v.yaw); const lx = side * (v.hx + 0.3); const x = v.pos.x + cs * lx, z = v.pos.z - sn * lx; const y = g.physics.groundHeight(x, z, 1.5); g.player.teleport(x, z, Math.atan2(v.pos.x - x, v.pos.z - z), y); for (let k = 0; k < 10; k++) g.advance(0.05); return { y: +g.player.pos.y.toFixed(2), state: g.player.state }; }, s.i);
      const before = await prompt();
      await p.evaluate(() => { const g = VH.game; g.noAutoSave = false; g._autoSave(); g.noAutoSave = true; g.quitToTitle(); });
      await p.waitForTimeout(300);
      await p.click('#screen-title button:has-text("Continue")');
      await ready();
      await adv(10);
      const after = await p.evaluate((i) => { const g = VH.game, sp = g.marinas.spots[i]; return { boat: !!(sp.v && !sp.v.removed), jay: [+g.player.pos.x.toFixed(2), +g.player.pos.y.toFixed(2), +g.player.pos.z.toFixed(2)] }; }, s.i);
      const pr = await prompt();
      const ok = await pressF();
      res.push({ i: s.i, type: s.type, st, before, after, pr, ok });
      if (res.length === 1) await pic('continue-edge');
      await outOf();
      await remoor(s.i);
    }
    record('Continue on the pontoon\'s edge 0.3 m off a moored boat (3 berths): the boat is there, the prompt, F boards', res.length === 3 && res.every((r) => r.st && r.st.y > -0.6 && r.after.boat && /Get in/.test(r.pr || '') && r.ok), res);
    // In the water on a spot as the world resets: owed, and back as soon as he swims off it (even in view).
    const s = pick((q) => q.type === 'swift' && q.berth && q.x < 600);
    const w0 = await p.evaluate((i) => {
      const g = VH.game, sp = g.marinas.spots[i], v = sp.v;
      const x = v.pos.x, z = v.pos.z;
      g.vehicles.remove(v);
      sp.v = null;
      const wy = VH.Water.surface(x, z);
      const P = g.player;
      P.teleport(x, z, sp.yaw + Math.PI, wy); P.pos.y = wy - 1.34; P.swim.enter('wade');
      g.cameraRig.yaw = P.heading;
      g.vehicles._fresh = 2;
      for (let k = 0; k < 50; k++) g.advance(0.05);
      return { state: P.state, back: !!(sp.v && !sp.v.removed), owed: !!sp._owed };
    }, s.i);
    await p.keyboard.down('KeyW');
    let w1 = null;
    for (let k = 0; k < 40 && !(w1 && w1.back); k++) {
      await adv(5);
      w1 = await p.evaluate((i) => { const g = VH.game, sp = g.marinas.spots[i]; return { back: !!(sp.v && !sp.v.removed), d: +Math.hypot(g.player.pos.x - sp.x, g.player.pos.z - sp.z).toFixed(1), state: g.player.state }; }, s.i);
    }
    await p.keyboard.up('KeyW');
    record('in the water on a moored boat\'s spot as the world resets: not there under him, back as soon as he swims off it', w0.state === 'swim' && !w0.back && w0.owed && w1 && w1.back && w1.d < 14, { w0, w1 });
    await outOf();
    await adv(20);
  }

  // ------------------------------------------------------------ Paloma Cove's kayak rack, the club channel, the anchor's name (BOATS-FIX)
  if (want('cove')) {
    await p.evaluate(() => { const g = VH.game; const x = 1018 + 2.6, z = g.marinas && VH.Water.decor.filter((q) => q.x > 1010 && q.x < 1025).map((q) => q.z)[0]; g.player.teleport(x, z, -Math.PI / 2, g.physics.groundHeight(x, z, 3)); for (let k = 0; k < 10; k++) g.advance(0.05); g.marinas._lookT = -99; });
    await toasts();
    await p.keyboard.press('KeyF');
    await adv(2);
    const t = await toasts();
    record('F at the kayak rack on Paloma Cove\'s sand: "Not that one" naming the hire hut', t.length === 1 && /hut/.test(t[0]), t);
    const club = await p.evaluate(() => VH.Water.decor.filter((q) => q.x > 430 && q.x < 572 && q.z < -1030 && q.z > -1050).map((q) => +(q.z - q.hz).toFixed(2)));
    record('the yacht club\'s channel side: its scenery boats end at the finger tips (z -1040), not out in the channel', club.length > 0 && Math.min(...club) >= -1040.05, { n: club.length, minZ: Math.min(...club) });
    const name = await p.evaluate(() => { const out = []; VH.game.marinas.blips(out, false); const a = out.find((b) => /Paloma Harbour/.test(b.label || b.name || '')); return a && (a.label || a.name); });
    record('the harbour\'s anchor names the Old Paloma quay (the map labels the area Old Paloma / Fort San Paloma)', /Old Paloma/.test(name || ''), name);
  }

  // ------------------------------------------------------------ out of every berth
  if (want('berths')) {
    let outN = 0, freeN = 0, unN = 0, n = 0;
    const fails = [];
    let worst = 0;
    for (const s of spots.filter((q) => q.berth)) {
      n++;
      const c = Math.cos(s.yaw);
      const tgt = s.x > 700 ? { x: s.x - 40, z: s.z } : s.z < -1030 ? { x: s.x + 25, z: -1049 } : { x: s.x + 25, z: s.z + c * (s.hz + 12) };
      await remoor(s.i);
      await standBy(s.i);
      if (!(await pressF())) { fails.push([s.i, 'board']); continue; }
      const t = await steerTo(tgt, 12, false);
      if (t !== null) { outN++; worst = Math.max(worst, t); } else fails.push([s.i, s.type, 'W+steer']);
      if (SHOTS && t !== null && (s.i === 3 || s.i === 12)) await pic('leaving-' + (s.x > 700 ? 'harbour' : 'coral'));
      for (const k of ['KeyA', 'KeyD']) {
        await remoor(s.i);
        await standBy(s.i);
        if (!(await pressF())) { fails.push([s.i, 'board']); continue; }
        await keys(['KeyW', k]);
        await adv(60);
        // Wherever that left it (nose in a pocket, against the jetty, alongside a hull): not trapped. S, else W with
        // either lock, for 3 s moves it 3 m.
        let moved = 0;
        for (const ks of [['KeyS'], ['KeyW', 'KeyA'], ['KeyW', 'KeyD']]) {
          const a0 = await p.evaluate(() => { const v = VH.game.player.vehicle; return { x: v.pos.x, z: v.pos.z }; });
          await keys(ks);
          await adv(60);
          await keys([]);
          const a1 = await p.evaluate(() => { const v = VH.game.player.vehicle; return { x: v.pos.x, z: v.pos.z }; });
          moved = Math.hypot(a1.x - a0.x, a1.z - a0.z);
          if (moved > 3) break;
        }
        if (moved > 3) unN++;
        else fails.push([s.i, s.type, 'trapped W+' + k.slice(3)]);
        const t2 = await steerTo(tgt, 40, true);
        if (t2 !== null) freeN++;
        else fails.push([s.i, s.type, 'W+' + k.slice(3)]);
      }
    }
    await remoor(0);
    record('every berth (' + n + '): W with A/D steering reaches the fairway within 12 s', outN === n, { outN, worst, fails: fails.filter((f) => f[2] === 'W+steer') });
    record('every berth: W+A or W+D held 3 s from the berth never leaves it trapped (S, or W with a lock, moves it 3 m)', unN === n * 2, { unN, of: n * 2, fails: fails.filter((f) => /trapped/.test(f[2])) });
    // (The scripted driver below is cruder than a player in the tightest pockets: up to 2 of the 28 may run out of time.)
    record('every berth: after that, the scripted driver (when stuck: S with lock, else full lock either way) gets out to the fairway within 40 s in 26+ of 28', freeN >= n * 2 - 2, { freeN, of: n * 2, fails: fails.filter((f) => f[2] !== 'W+steer' && !/trapped/.test(f[2])) });
  }

  // ------------------------------------------------------------ the harbour quay and the slipway
  if (want('quay')) {
    const s = pick((q) => q.type === 'riptide' && q.x > 700 && q.x < 800);
    await standBy(s.i);
    await pressF();
    const r = await p.evaluate(() => { const g = VH.game; const v = g.player.vehicle; v.place(748, 660, Math.PI / 2); v.vel.set(0, 0, 0); v.omega = 0; v.yaw = Math.PI / 2; v.sleeping = false; g.advance(0.1); return true; });
    await keys(['KeyW']);
    let maxX = 0, maxY = -9, ag = 0;
    for (let k = 0; k < 50; k++) {
      const q = await p.evaluate(() => { const g = VH.game; for (let j = 0; j < 2; j++) g.advance(0.05); const v = g.player.vehicle; return { x: v.pos.x, y: v.pos.y, ag: v.aground }; });
      maxX = Math.max(maxX, q.x); maxY = Math.max(maxY, q.y); ag = Math.max(ag, q.ag);
    }
    await keys(['KeyW', 'KeyA']);
    await adv(30);
    for (let k = 0; k < 30; k++) {
      const q = await p.evaluate(() => { const g = VH.game; for (let j = 0; j < 2; j++) g.advance(0.05); const v = g.player.vehicle; return { x: v.pos.x, y: v.pos.y, ag: v.aground }; });
      maxX = Math.max(maxX, q.x); maxY = Math.max(maxY, q.y); ag = Math.max(ag, q.ag);
    }
    await keys([]);
    const before = await p.evaluate(() => { const v = VH.game.player.vehicle; return { x: v.pos.x, z: v.pos.z }; });
    await keys(['KeyS']);
    await adv(60);
    await keys([]);
    const after = await p.evaluate(() => { const v = VH.game.player.vehicle; return { x: v.pos.x, z: v.pos.z, onW: v.onWater }; });
    const back = Math.hypot(after.x - before.x, after.z - before.z);
    await pic('quay');
    record('Paloma Harbour quay: a jet ski driven at it (and along it with A) never gets up on it; S backs it off', r && maxX < 780.2 && maxY < -0.3 && ag < 0.5 && back > 4 && after.onW, { maxX: +maxX.toFixed(2), maxY: +maxY.toFixed(2), ag, back: +back.toFixed(1) });
    // In the water at the quay: he can still climb out onto it (the face is a wall, the deck on top as before).
    const sw = await p.evaluate(() => {
      const g = VH.game;
      if (g.player.inVehicle) g.vehicles.exitVehicle();
      const P = g.player;
      const wy = VH.Water.surface(778.6, 700);
      P.teleport(778.6, 700, Math.PI / 2, wy);
      P.pos.y = wy - 1.34;
      P.swim.enter('wade');
      g.cameraRig.yaw = Math.PI / 2;
      for (let k = 0; k < 6; k++) g.advance(0.05);
      const pr = P.swim.prompt();
      return { state: P.state, prompt: pr && pr.text };
    });
    await p.keyboard.down('KeyW');
    await adv(4);
    await p.keyboard.press('Space');
    await adv(40);
    await p.keyboard.up('KeyW');
    const out = await p.evaluate(() => { const P = VH.game.player; return { state: P.state, x: +P.pos.x.toFixed(2), y: +P.pos.y.toFixed(2) }; });
    record('swimming at the harbour quay: "Climb out", Space, up onto the quay', sw.state === 'swim' && /Climb/.test(sw.prompt || '') && out.state === 'ground' && out.x > 780 && out.y > 0, { sw, out });
    await standBy(s.i);
    await pressF();
    // Up the slipway bow first, then S.
    await p.evaluate(() => { const g = VH.game; const v = g.player.vehicle; v.place(745, 594.1, Math.PI / 2); v.vel.set(0, 0, 0); v.omega = 0; v.yaw = Math.PI / 2; g.advance(0.1); });
    await keys(['KeyW']);
    await adv(80);
    await keys([]);
    const up = await p.evaluate(() => { const v = VH.game.player.vehicle; return { x: v.pos.x, y: v.pos.y, ag: v.aground, onW: v.onWater }; });
    await keys(['KeyS']);
    await adv(80);
    await keys([]);
    const off = await p.evaluate(() => { const v = VH.game.player.vehicle; return { x: v.pos.x, ag: v.aground, onW: v.onWater }; });
    record('the slipway: run up it bow first (aground), S backs it off into the water', up.ag > 0.5 && off.onW && off.x < up.x - 3, { up, off });
    await outOf();
    await remoor(s.i);
  }

  // ------------------------------------------------------------ bail out at speed
  if (want('bail')) {
    const s = pick((q) => q.type === 'thunder');
    await standBy(s.i);
    await pressF();
    await keys(['KeyW']);
    await adv(200);
    await keys([]);
    const b0 = await p.evaluate(() => { const v = VH.game.player.vehicle; window.__bv = v; return { x: v.pos.x, z: v.pos.z, sp: v.speed }; });
    await p.keyboard.press('KeyF');
    let b1 = null;
    for (let k = 0; k < 120; k++) {
      b1 = await p.evaluate(() => { const v = window.__bv; VH.game.advance(0.25); VH.game.advance(0.25); return { x: v.pos.x, z: v.pos.z, sp: v.speed, st: VH.game.player.state }; });
      if (b1.sp < 0.3) break;
    }
    const d = Math.hypot(b1.x - b0.x, b1.z - b0.z);
    record('over the side of a Thunderchild at full speed: it stops within 40 m (swimmable back)', b0.sp > 20 && b1.st === 'swim' && b1.sp < 0.3 && d < 40, { from: +b0.sp.toFixed(1), dist: +d.toFixed(1) });
    await outOf();
    await remoor(s.i);
  }

  // ------------------------------------------------------------ lookalikes
  if (want('lookalike')) {
    const at = await p.evaluate(() => {
      const g = VH.game;
      const b = VH.Water.decor.find((q) => q.x > 430 && q.x < 570 && q.z > -1000 && q.z < -960 && q.hz < 8);
      const x = b.x - 6, z = b.z;
      g.player.teleport(x, z, Math.PI / 2, g.physics.groundHeight(x, z, 1));
      g.cameraRig.yaw = Math.PI / 2;
      for (let k = 0; k < 10; k++) g.advance(0.05);
      g.marinas._lookT = -99;
      return { x, z, state: g.player.state };
    });
    await toasts();
    await p.keyboard.press('KeyF');
    await adv(2);
    await pic('lookalike');
    const t1 = await toasts();
    await p.keyboard.press('KeyF');
    await adv(2);
    const t2 = await toasts();
    record('F on a pontoon beside a scenery boat: "Not that one..." (and not again straight away)', at.state === 'ground' && t1.length === 1 && /Not that one/.test(t1[0]) && t2.length === 0, { t1, t2 });
    const sw = await p.evaluate(() => {
      const g = VH.game; const M = g.marinas; M._updateMovers();
      const P = g.player; let best = null;
      for (const rec of M._movers) { if (!rec.b.root.visible) continue; const d = Math.hypot(rec.b.pt[0] - P.pos.x, rec.b.pt[1] - P.pos.z); if (!best || d < best.d) best = { d, rec }; }
      if (!best) return null;
      // (Beside it, off its beam: its heading is pt[2]; the collider sits rec.off ahead of pt.)
      const rec = best.rec, b = rec.b, yaw = b.pt[2], hx = rec.cols[0].hx;
      b.hold = 30;
      const cx = b.pt[0] + Math.sin(yaw) * rec.off, cz = b.pt[1] + Math.cos(yaw) * rec.off;
      const x = cx + Math.cos(yaw) * (hx + 2), z = cz - Math.sin(yaw) * (hx + 2);
      const wy = VH.Water.surface(x, z);
      if (wy === null) return { land: [x, z] };
      P.teleport(x, z, 0, wy); P.pos.y = wy - 1.34; P.swim.enter('wade'); g.advance(0.3);
      M._updateMovers();
      M._lookT = -99;
      return { kind: b.B.kind, state: P.state, phase: P.swim.phase };
    });
    await p.keyboard.press('KeyF');
    await adv(2);
    const t3 = await toasts();
    record('F swimming beside a bay boat going by: "Not that one..."', sw && sw.state === 'swim' && t3.length === 1 && /Not that one/.test(t3[0]), { sw, t3 });
    const s = pick((q) => q.type === 'swift' && q.berth && q.x < 600);
    await adv(100);
    await standBy(s.i);
    const ok = await pressF();
    const t4 = await toasts();
    record('F at a boat you can take: aboard, no "not that one"', ok && !t4.some((t) => /Not that one/.test(t)), { ok, t4 });
    await outOf();
    await remoor(s.i);
  }

  // ------------------------------------------------------------ the map
  if (want('map')) {
    const m = await p.evaluate(() => {
      const g = VH.game;
      if (g.player.inVehicle) g.vehicles.exitVehicle();
      const sp = g.layout.spawn;
      const q = g.safeSpotNear(sp.x, sp.z);
      g.player.teleport(q.x, q.z, 0, q.y);
      g.advance(0.2);
      const n = (o) => o.filter((b) => b.type === 'boat').length;
      const atSpawn = n(g.blips());
      const job = [];
      g.marinas.blips(job, true);
      const real = g.mp;
      g.mp = { active: true };
      const on = [];
      g.marinas.blips(on, false);
      g.mp = real;
      return { atSpawn, job: n(job), online: n(on), onlineRaces: on.filter((b) => b.type === 'boatrace').length, cat: VH.MapView.TYPES.boat.cat, tip: VH.MapView.TYPES.boat.tip };
    });
    record('the map: the four boat anchors from the spawn, during a job and online (no races online); under Vehicles', m.atSpawn === 4 && m.job === 4 && m.online === 4 && m.onlineRaces === 0 && m.cat === 'vehicles', m);
    if (SHOTS) {
      // The whole island, Vehicles only (the four anchors among the planes and the tanks); not saved as a preference.
      await p.evaluate(() => {
        const g = VH.game;
        g.toggleMap();
        const mv = g.minimap.view;
        for (const k in mv.show) mv.show[k] = k === 'vehicles';
        mv._staticDirty = true;
        mv._refreshToggles();
        mv.showAll();
        Object.assign(mv.v, mv.goal); // (there at once, no glide)
        for (let k = 0; k < 10; k++) g._update(0.1);
      });
      await p.waitForTimeout(300);
      await p.evaluate(() => { for (let k = 0; k < 4; k++) VH.game._update(0.1); });
      await p.screenshot({ path: OUT + 'boatsplay-map.png' });
      await p.evaluate(() => { const g = VH.game; const mv = g.minimap.view; for (const k in mv.show) mv.show[k] = true; mv._staticDirty = true; if (g.closeMap) g.closeMap(); g._update(0.1); });
    }
  }

  // ------------------------------------------------------------ down the pontoon
  if (want('finger')) {
    const s = pick((q) => q.type === 'swift' && q.berth && q.x < 600);
    await remoor(s.i);
    const st = await p.evaluate((s) => {
      const g = VH.game;
      const v = g.marinas.spots[s.i].v;
      // On the jetty at the root of the pontoon beside it, facing down the pontoon.
      const fx = v.pos.x - v.hx - 0.3 - 0.8;
      const dir = Math.cos(v.yaw) > 0 ? 1 : -1;
      const z = v.pos.z - dir * (v.hz + 0.4) - dir * 1.5;
      g.player.teleport(fx, z, dir > 0 ? 0 : Math.PI, g.physics.groundHeight(fx, z, 1));
      g.cameraRig.yaw = dir > 0 ? 0 : Math.PI;
      for (let k = 0; k < 6; k++) g.advance(0.05);
      return { x: fx, z, y: g.player.pos.y };
    }, s);
    let pr = null;
    await keys(['KeyW']);
    for (let k = 0; k < 60 && !pr; k++) {
      await adv(2);
      pr = await prompt();
    }
    await keys([]);
    await adv(4);
    const pos = await p.evaluate(() => { const P = VH.game.player; return { y: +P.pos.y.toFixed(2), state: P.state }; });
    await pic('finger');
    const ok = await pressF();
    record('walking down a Coral Marina pontoon (W) to a moored Swift: the prompt, F boards', !!pr && /Get in/.test(pr) && pos.state === 'ground' && ok, { st, pr, pos, ok });
    await outOf();
    await remoor(s.i);
  }

  // ------------------------------------------------------------ hire, saved
  if (want('hire')) {
    const h = await p.evaluate(() => { const g = VH.game; if (g.player.inVehicle) g.vehicles.exitVehicle(); g.player.money = 500; const r = g.marinas.hire('rowboat', { price: 8 }, g.player); const v = g.marinas.hired.rowboat; return { r, money: g.player.money, at: v && [v.pos.x, v.pos.z] }; });
    await p.evaluate(() => { const g = VH.game; g.noAutoSave = false; g._autoSave(); g.noAutoSave = true; g.quitToTitle(); });
    await p.waitForTimeout(300);
    await p.click('#screen-title button:has-text("Continue")');
    await ready();
    await adv(10);
    const c = await p.evaluate(() => { const g = VH.game; const v = g.marinas.hired.rowboat; return { money: g.player.money, boat: !!(v && !v.removed), at: v && [v.pos.x, v.pos.z], n: g.vehicles.list.filter((o) => o.type === 'rowboat' && !o.removed).length }; });
    record('a hired rowing boat still at the jetty comes back after Continue (one of it, paid for once)', h.r === 2 && c.boat && c.n === 1 && c.money === h.money && Math.hypot(c.at[0] - h.at[0], c.at[1] - h.at[1]) < 1, { h, c });
  }
} catch (e) {
  record('ran to the end', false, String(e && e.stack || e).slice(0, 400));
}

record('no page errors', errs.length === 0, errs.slice(0, 3));
await b.close();
const fails = results.filter((r) => !r.ok).length;
console.log((fails ? 'FAILED ' + fails : 'ALL PASSED') + ' (' + results.length + ' checks)');
process.exit(fails ? 1 : 0);
