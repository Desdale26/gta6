/*
 * tools/mp-test.mjs — the Multiplayer play-test (docs/dev/MP_DESIGN.md §10.3; docs/MULTIPLAYER.md).
 *
 *   cd /home/user/gta6 && timeout 1500 nice -n -10 node vicehaven/tools/mp-test.mjs
 *   node vicehaven/tools/mp-test.mjs --only 1,3,8      some checks only (1–3 always run: they set up the pages)
 *   node vicehaven/tools/mp-test.mjs --server ws://127.0.0.1:8799 [--admin]   an already running server, e.g.
 *                       `npx wrangler dev --var TEST:1 --port 8799 --ip 127.0.0.1` in server/ (--admin: it has TEST on,
 *                       so the weather, drop, restart and overflow checks run too; without it they are skipped)
 *   node vicehaven/tools/mp-test.mjs --file dist/vicehaven.html     the single-file build instead of index.html
 *
 * Starts `node server/local.mjs` (TEST=1, a free port), opens ONE browser with two pages (A at
 * 1280x720, B at 800x450, both on the Low preset), each in its own browser context so each has its
 * own online profile. The pages are frozen like tools/headless.mjs does; time moves with
 * VH.game.advance() in 0.1 s slices with real time between them (the socket, the clock and the
 * interpolation run on real time), or with VH.game._update(1/60) where menus matter (the pause rule).
 * Keys are real key bindings (T.hold / T.press as in headless.mjs; the chat is typed with page.keyboard).
 * Other players for the overflow and cost checks are protocol bots made here (plain WebSockets).
 *
 * Checks (numbered as in MP_DESIGN.md §10.3): 1 inert, 2 no server, 3 join, 4 moves, 5 vehicles,
 * 6 collisions, 7 clock and weather, 8 chat, 9 the list, 10 the pause rule, 11 disconnects,
 * 12 overflow, 13 story off and the profile, 14 cost; stage 2 (shared streets, §10.3 "Stage 2 adds"):
 * 16 the same street life on both pages, 17 hits and knock-downs, 18 a wreck, 19 a parked car shoved,
 * 20 hand-over, 21 arriving together, 22 a lift on a bike, 23 map vs hidden tab, 24 orphans, bytes and a
 * reconnect, 25 a run-over and a car-jack, 26 local removals; stage 3 (trouble together, §8): 27 PvP with a
 * pistol, the kill feed, the hospital and spawn protection, 28 a punch, 29 car-jacking a player, 30 a shop
 * hold-up with a crew, 31 its bag shared and a second robber refused (and the shop then shut for both), 32 a rocket's
 * blast (fired by a protected player: that ends their protection), 33 a run-over credited, 34 a wanted player's officers
 * on foot seen by the other; 35 a skydive: B sees A's freefall, dive, canopy, steering and the canopy shut (and A's
 * opening cinematic runs at normal speed, the keys free), a quick re-open with no pop, a stun under the canopy, A's
 * knocks in the sky and A's tumble out of a helicopter's door (after the quick door beat at normal speed, the door
 * seen opening by B: DOOR-BUILD); behind A's pause menu the canopy opens itself (docs/dev/PARA.md); 36 a boat another player rode
 * and left: the other swims up and F takes it (its owner's game hands it over: BOATS-BUILD); a car stays its owner's; 37 the same
 * with the owner 900 m off, a boat its owner already let go (a ghost elsewhere), and a lift from the water with a gun in
 * hand (BOATS-FIX); 38 (only with --only 38: MP-FIX) one parked car and two players: a bumped kerb car cleared, refilled
 * and got into by both on one frame (exactly one gets in), and one got into while the other, with no copy of it, arrives (no
 * second car streams in under it). Pictures go to SHOTS_DIR (default
 * <os tmp>/vicehaven-shots/mp-*.png): look at them. Prints PASS/FAIL per assertion; exit code 1 on a FAIL.
 */
import { createRequire } from 'node:module';
import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const pw = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
const WS = createRequire(path.join(ROOT, 'server', 'package.json'))('ws');
const OUT = (process.env.SHOTS_DIR || path.join(os.tmpdir(), 'vicehaven-shots')).replace(/\/?$/, '/');
fs.mkdirSync(OUT, { recursive: true });

const arg = (k) => {
  const i = process.argv.indexOf(k);
  return i >= 0 ? process.argv[i + 1] : null;
};
const ONLY = arg('--only') ? new Set(arg('--only').split(',').map(Number)) : null;
const want = (n) => !ONLY || ONLY.has(n);
const EXTERNAL = arg('--server');
// --admin: that server runs with TEST on (`npx wrangler dev --var TEST:1`), so the admin checks run there too.
const ADMIN = !EXTERNAL || process.argv.includes('--admin');
const FILE = path.resolve(ROOT, arg('--file') || 'index.html');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------ results
const results = [];
function record(name, ok, detail) {
  results.push({ name, ok: !!ok, detail });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  — ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''));
}

// ------------------------------------------------------------------ the server
async function freePort() {
  return new Promise((res) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => res(p));
    });
  });
}
let srv = null;
let URL_WS = EXTERNAL;
let HTTP = EXTERNAL ? EXTERNAL.replace(/^ws/i, 'http').replace(/\/+$/, '') : null;
async function startServer() {
  const port = await freePort();
  srv = spawn(process.execPath, [path.join(ROOT, 'server', 'local.mjs')], {
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', TEST: '1', QUIET: process.env.MP_DEBUG ? '0' : '1', DEBUG: process.env.MP_DEBUG ? '1' : '0' },
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  URL_WS = 'ws://127.0.0.1:' + port;
  HTTP = 'http://127.0.0.1:' + port;
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(HTTP + '/');
      if (r.ok) return;
    } catch (e) {}
    await sleep(100);
  }
  throw new Error('mp-test: server/local.mjs did not start');
}

// ------------------------------------------------------------------ pages
let browser = null;
async function bootPage(label, w, h, quality, extraInit) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  p.label = label;
  p.errs = [];
  p.on('pageerror', (e) => {
    const m = label + ' PAGE ' + e.message + ' ' + (e.stack || '').split('\n').slice(0, 4).join(' | ');
    p.errs.push(m);
    console.log(m);
  });
  p.on('console', (m) => {
    if (m.type() === 'error' && !/GL Driver|WebGL/.test(m.text())) {
      p.errs.push(label + ' error: ' + m.text());
      console.log(label, 'ERR', m.text());
    }
  });
  await p.addInitScript((q) => {
    try {
      if (!sessionStorage.getItem('mpTestBooted')) {
        localStorage.clear();
        localStorage.setItem('vicehaven.settings.v1', JSON.stringify({ version: 1, graphics: { quality: q } }));
        sessionStorage.setItem('mpTestBooted', '1');
      }
    } catch (e) {}
    // Check 1: count every WebSocket the page makes.
    window.__ws = 0;
    const W = window.WebSocket;
    window.WebSocket = function (...a) {
      window.__ws++;
      return new W(...a);
    };
    window.WebSocket.prototype = W.prototype;
    Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
  }, quality);
  if (extraInit) await p.addInitScript(extraInit);
  await p.goto('file://' + FILE);
  await p.waitForFunction(() => (window.VH && VH.game && VH.game.state === 'title') || (window.VHBoot && VHBoot.fatalShown), null, { timeout: 400000 });
  await p.evaluate(async () => {
    const g = VH.game;
    g.input.requestLock = () => Promise.resolve(false);
    const a = g.audio;
    if (a && a.ctx) await a.ctx.suspend();
    if (a) {
      a.setPaused = () => {};
      a.unlock = () => {};
    }
    window.T = {
      hold(actions) { const i = g.input; i.enabled = true; for (const a of [].concat(actions)) i.codesDown.add(i.bindings[a][0]); },
      release(actions) { const i = g.input; for (const a of [].concat(actions || Object.keys(i.bindings))) i.codesDown.delete(i.bindings[a][0]); },
      press(a) { g.input.enabled = true; g.input._queuePress(a); },
      pos() { const P = g.player.pos; return [+P.x.toFixed(2), +P.y.toFixed(2), +P.z.toFixed(2)]; },
    };
  });
  return p;
}

/** Title → Multiplayer → name → Play; waits for the world. */
async function join(p, name, url) {
  await p.evaluate((u) => VH.MPProfile.setServer(u), url);
  await p.getByRole('button', { name: 'Multiplayer' }).first().click();
  if (await p.locator('.mp-editor .mp-input').isVisible()) await p.fill('.mp-editor .mp-input', name);
  await p.getByRole('button', { name: /Play|Try again/ }).click();
  await p.waitForFunction(() => VH.game.mp.active, null, { timeout: 30000 });
  await p.evaluate(() => {
    const g = VH.game;
    g.freeze(true);
    // Every feed line, for the assertions (the feed itself keeps only the last 8), and how the link closed.
    window.__feed = [];
    window.__net = [];
    const n = g.mp.net;
    const closed = n._closed.bind(n);
    // (and any gap of over 2 s between the socket's 100 ms ticks: the page was busy that long)
    const tick = n._tick.bind(n);
    let last = Date.now();
    n._tick = () => {
      const t = Date.now();
      if (t - last > 2000) window.__net.push(['busy', t - last, (t / 1000) % 1000 | 0]);
      last = t;
      tick();
    };
    clearInterval(n._timer);
    n._timer = setInterval(() => n._tick(), 100);
    n._closed = (code, why) => {
      window.__net.push([code, why, n.phase, (Date.now() / 1000) % 1000 | 0]);
      closed(code, why);
    };
    const ui = g.mp.ui;
    const line = ui._line.bind(ui);
    ui._line = (l) => {
      window.__feed.push((l.who ? l.who + ': ' : '') + l.text);
      line(l);
    };
  });
}

let pages = [];
/** Real time passes: every page advances `s` seconds in 0.1 s slices, about 0.1 s apart. */
async function step(s, ps) {
  ps = ps || pages;
  const n = Math.max(1, Math.round(s / 0.1));
  for (let k = 0; k < n; k++) {
    const t0 = Date.now();
    for (const p of ps) await p.evaluate(() => VH.game.advance(0.1));
    const left = 100 - (Date.now() - t0);
    if (left > 0) await sleep(left);
  }
}
/** Like step(), through the real frame body (menus, the map, the phone, photo mode). */
async function frames(s, ps) {
  ps = ps || pages;
  const n = Math.max(1, Math.round(s / 0.1));
  for (let k = 0; k < n; k++) {
    const t0 = Date.now();
    for (const p of ps) await p.evaluate(() => { VH.game._update(0.1); });
    const left = 100 - (Date.now() - t0);
    if (left > 0) await sleep(left);
  }
}
async function shot(p, name) {
  await p.evaluate(() => VH.game.renderOnce());
  const file = OUT + 'mp-' + name + '.png';
  await p.screenshot({ path: file });
  console.log('  picture: ' + file);
  return file;
}
const remote = (p, name) => p.evaluate((n) => {
  for (const r of VH.game.mp.puppets.players.values()) if (r.name === n) return { id: r.id, x: r.pos.x, y: r.pos.y, z: r.pos.z, mode: r.mode, flags: r.flags, vnid: r.vnid, visible: r.visible, look: r.lookArr, n: r.ring.n };
  return null;
}, name);

// ------------------------------------------------------------------ protocol bots
/** A bot: hello, then one 'u' a tick along a circle round (cx, cz), on foot or in a `type`. */
class Bot {
  constructor(i, url, opts) {
    this.i = i;
    this.o = opts || {};
    this.ws = new WS(url.replace(/\/+$/, '') + '/play', { headers: { Origin: 'null' } });
    this.welcome = null;
    this.closed = null;
    this.n = 0;
    this.ws.on('message', (d) => {
      let m;
      try {
        m = JSON.parse(String(d));
      } catch (e) {
        return;
      }
      if (m.t === 'welcome') this.welcome = m;
    });
    this.ws.on('close', (c) => (this.closed = c));
    this.ws.on('error', () => {});
    this.ws.on('open', () => {
      this.ws.send(JSON.stringify({ t: 'hello', v: this.o.v || 1, name: 'Bot ' + i, look: this.o.look, build: this.o.build }));
      this.timer = setInterval(() => this.tick(), 100);
    });
  }
  tick() {
    if (!this.welcome || this.ws.readyState !== 1) return;
    const o = this.o;
    const a = Date.now() / 1000 * (o.speed || 0.15) + this.i * 0.9;
    const r = o.r || 25;
    const x = (o.cx || 0) + Math.cos(a) * r;
    const z = (o.cz || 0) + Math.sin(a) * r;
    const y = o.y || 0;
    const nid = this.welcome.id * 65536 + 1;
    const yaw = Math.round(Math.atan2(-Math.sin(a), Math.cos(a)) * 1000); // (along the circle, in mrad)
    const P = [Math.round(x * 100), Math.round(y * 100), Math.round(z * 100), yaw, 0, 0, 0, o.type ? 5 : 0, 0, 0, 0, 'fists', 100, 0, o.type ? nid : 0, 0, 0, 0];
    const u = { t: 'u', n: ++this.n, at: Date.now(), p: P, ev: [] };
    if (o.type) {
      u.v = [nid, P[0], P[1], P[2], yaw, 0, 0, 0, 0, 0, 0, 50, 1, 100];
      if (this.n < 30) u.d = { [nid]: [nid, o.type, (0x3060c0 + this.i * 0x0a0806) & 0xffffff, this.i + 1, 0, 0, 0] };
    }
    this.ws.send(JSON.stringify(u));
  }
  close() {
    clearInterval(this.timer);
    try {
      this.ws.close(1000);
    } catch (e) {}
  }
}
async function bots(n, url, opts, from) {
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push(new Bot((from || 1) + i, url, opts));
    await sleep(60);
  }
  for (let k = 0; k < 50 && out.some((b) => !b.welcome && b.closed === null); k++) await sleep(100);
  return out;
}

// ======================================================================== the run
const t0 = Date.now();
try {
  if (!EXTERNAL) await startServer();
  console.log('server: ' + URL_WS + (EXTERNAL ? ' (external)' : ' (server/local.mjs, TEST=1)'));
  browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });

  // A known story save, achievements and records (check 13): byte-identical afterwards.
  const story = () => {
    if (sessionStorage.getItem('mpStory')) return;
    sessionStorage.setItem('mpStory', '1');
    localStorage.setItem('vicehaven.achievements.v1', JSON.stringify({ unlocked: { first_wheels: 1 }, counters: { cars: 3 } }));
    localStorage.setItem('vicehaven.records.v1', JSON.stringify({ test: { best: 12.5 } }));
  };
  const A = await bootPage('A', 1280, 720, 'low', story);
  const B = await bootPage('B', 800, 450, 'low');
  pages = [A, B];
  // A real story save on A: a short new game, money, a save, back to the title.
  await A.evaluate(() => {
    const g = VH.game;
    g.freeze(true);
    g.noAutoStory = true;
    g.newGame();
    g.advance(3);
    g.player.money = 4321;
    g.missions.save();
    g.quitToTitle();
  });
  const before = await A.evaluate(() => ({ save: localStorage.getItem('vicehaven.save.v1'), ach: localStorage.getItem('vicehaven.achievements.v1'), rec: localStorage.getItem('vicehaven.records.v1') }));

  // ---------------------------------------------------------------- 1. inert
  {
    const s = await A.evaluate(() => ({ ws: window.__ws, mp: !!VH.game.mp, active: VH.game.mp.active, dom: document.querySelectorAll('.mp-hud, .mp-tags, #screen-mp').length, net: !!VH.game.mp.net, puppets: !!VH.game.mp.puppets }));
    record('1. inert before Multiplayer: no socket, not active, no mp DOM, no net or puppets', s.ws === 0 && s.mp && !s.active && s.dom === 0 && !s.net && !s.puppets, s);
    record('1. a story save was written in single player', !!before.save && before.save.length > 100);
  }

  // ---------------------------------------------------------------- 2. no server
  {
    await B.getByRole('button', { name: 'Multiplayer' }).first().click();
    await B.fill('.mp-editor .mp-input', 'Bea');
    const s = await B.evaluate(() => {
      const u = VH.game.mp.ui;
      return { warn: getComputedStyle(u.noServer).display !== 'none' && u.noServer.textContent, play: u.playBtn.disabled, ws: window.__ws, url: VH.MPProfile.serverUrl() };
    });
    // (A bundle made with --server has its address built in: nothing to check here on that file.)
    if (s.url && FILE !== path.resolve(ROOT, 'index.html')) console.log('  -  2. no server: skipped, this bundle has a server built in (' + s.url + ')');
    else record('2. no server: the screen says so, Play disabled, no socket', !!s.warn && s.play && s.ws === 0 && !s.url, s);
    await B.evaluate(() => VH.game.mp.ui._back());
  }

  // ---------------------------------------------------------------- 3. join
  {
    await join(A, 'Ava', URL_WS);
    await A.evaluate(() => VH.game.advance(2.5)); // the intro card
    await join(B, 'Bea', URL_WS);
    const t = Date.now();
    await B.evaluate(() => VH.game.advance(2.5));
    let sa = null;
    let sb = null;
    for (let k = 0; k < 20 && !(sa && sb && sa.n && sb.n); k++) {
      await step(0.1);
      sa = await remote(A, 'Bea');
      sb = await remote(B, 'Ava');
    }
    const w = await Promise.all(pages.map((p) => p.evaluate(() => ({ world: VH.game.mp.worldId, name: VH.game.mp.name, state: VH.game.state, ws: window.__ws }))));
    record('3. both pages in one world, playing, one socket each', w[0].world === w[1].world && w[0].state === 'playing' && w[1].state === 'playing' && w[0].ws === 1 && w[1].ws === 1, w);
    record('3. each page has a puppet of the other within 1 s of the second join', !!(sa && sb && sa.n && sb.n), { ms: Date.now() - t });
    await step(1.2);
    const a = await A.evaluate(() => T.pos());
    sb = await remote(B, 'Ava');
    const d = sb ? Math.hypot(sb.x - a[0], sb.z - a[2]) : 99;
    record('3. standing still: A on B within 0.3 m of A on A', d < 0.3, { d: +d.toFixed(3) });
    const look = await A.evaluate(() => VH.MPProfile.load().look);
    record("3. A's outfit on B is A's chosen look", sb && JSON.stringify(sb.look) === JSON.stringify(look), { look, seen: sb && sb.look });
    const lines = await A.evaluate(() => window.__feed.join(' | '));
    record('3. A sees "Bea joined"', /Bea joined/.test(lines), lines);
    const sp = await Promise.all(pages.map((p) => p.evaluate(() => T.pos())));
    record('3. joiners do not stand inside each other', Math.hypot(sp[0][0] - sp[1][0], sp[0][2] - sp[1][2]) > 0.8, sp);
    // Face each other for the pictures.
    await A.evaluate(() => { const g = VH.game; const r = [...g.mp.puppets.players.values()][0]; g.cameraRig.yaw = Math.atan2(r.pos.x - g.player.pos.x, r.pos.z - g.player.pos.z) ; });
    await B.evaluate(() => { const g = VH.game; g.player.teleport(g.player.pos.x + 4, g.player.pos.z + 5, 0, g.world.physics.groundHeight(g.player.pos.x + 4, g.player.pos.z + 5, g.player.pos.y + 1.2)); });
    await step(1);
    await B.evaluate(() => { const g = VH.game; const r = [...g.mp.puppets.players.values()][0]; g.cameraRig.yaw = Math.atan2(r.pos.x - g.player.pos.x, r.pos.z - g.player.pos.z) ; });
    await A.evaluate(() => { const g = VH.game; const r = [...g.mp.puppets.players.values()][0]; g.cameraRig.yaw = Math.atan2(r.pos.x - g.player.pos.x, r.pos.z - g.player.pos.z) ; });
    await step(0.3);
    await shot(A, '3-join-A-1280');
    await shot(B, '3-join-B-800');
  }

  // ---------------------------------------------------------------- 4. moves
  if (want(4)) {
    const seen = { sprint: 0, crouch: 0, air: 0, walk: 0 };
    const watch = async (s) => {
      for (let k = 0; k < Math.round(s / 0.1); k++) {
        await step(0.1);
        const r = await remote(B, 'Ava');
        if (!r) continue;
        if (r.flags & 2) seen.sprint++;
        if (r.flags & 1) seen.crouch++;
        if (r.mode === 1) seen.air++;
        if (r.mode === 0 && !(r.flags & 2)) seen.walk++;
      }
    };
    await A.evaluate(() => T.hold(['moveForward', 'sprint']));
    await watch(1.5);
    await A.evaluate(() => T.release());
    await A.evaluate(() => T.press('crouch'));
    await watch(1);
    await A.evaluate(() => { T.press('crouch'); });
    await watch(0.5);
    await A.evaluate(() => T.press('jump'));
    await watch(1.2);
    record('4. B sees A sprint (Shift), crouch (C) and jump (Space)', seen.sprint > 2 && seen.crouch > 2 && seen.air > 0, seen);
    const a = await A.evaluate(() => T.pos());
    await step(0.6);
    const r = await remote(B, 'Ava');
    record('4. after the moves A on B within 0.3 m', r && Math.hypot(r.x - a[0], r.z - a[2]) < 0.3, { a, r: r && [r.x, r.y, r.z] });
  }

  // ---------------------------------------------------------------- 35. a skydive (docs/dev/PARA.md)
  if (want(35)) {
    // A starts a skydive 450 m up, 30 m to the side of B (as bailing out of an aircraft does), dives, opens the
    // canopy, steers it and shuts it again; B's puppet of A takes each pose and shows (and stows) the canopy.
    const home = await A.evaluate(() => T.pos());
    await B.evaluate(() => { const g = VH.game; const r = [...g.mp.puppets.players.values()][0]; g.cameraRig.pitch = 0.9; if (r) g.cameraRig.yaw = Math.atan2(r.pos.x - g.player.pos.x, r.pos.z - g.player.pos.z); });
    await A.evaluate(() => {
      const g = VH.game;
      const pl = g.player;
      const x = pl.pos.x + 20;
      const z = pl.pos.z + 20;
      pl.teleport(x, z, 0, g.world.physics.groundHeight(x, z, 2000));
      pl.pos.y += 450;
      pl.prevPos.copy(pl.pos);
      pl.state = 'air';
      pl.grounded = false;
      pl.openParachute();
    });
    const seen = () => B.evaluate(() => {
      const r = [...VH.game.mp.puppets.players.values()].find((q) => q.name === 'Ava');
      if (!r) return null;
      const sv = r.sky;
      return { mode: r.mode, extra: r.extra, y: +r.pos.y.toFixed(1), free: sv ? +sv.free.toFixed(2) : 0, canopyW: sv ? +sv.canopyW.toFixed(2) : 0, pitch: sv ? +sv.pitch.toFixed(2) : 0, dive: sv ? +sv.dive.toFixed(2) : 0, steer: sv ? +sv.steer.toFixed(2) : 0, canopy: !!(r.canopy && r.canopy.visible), inflate: sv ? +sv.chute.inflate.toFixed(2) : 0, knockT: sv ? +sv.knockT.toFixed(2) : 99, rollZ: sv ? +sv.rollZ.toFixed(3) : 0, move: sv ? sv.move : false, tumbleT: sv ? +sv.tumbleT.toFixed(2) : 99 };
    });
    await step(2);
    const free = await seen();
    record('35. B sees A in freefall: mode 1 with the pose in extra, belly-down (pitch about 90°)', free && free.mode === 1 && free.extra > 0 && free.free > 0.9 && Math.abs(free.pitch - Math.PI / 2) < 0.35, free);
    await A.evaluate(() => T.hold('moveForward'));
    await step(1.5);
    const dive = await seen();
    await A.evaluate(() => T.release());
    record('35. B sees A dive head-down (W)', dive && dive.dive > 0.5 && dive.pitch > 2, dive);
    await step(0.5);
    await A.evaluate(() => T.press('parachute'));
    await step(0.3);
    // (A's own view: the opening's cinematic, online at normal speed with the keys free: skycine.js.)
    const cineA = await A.evaluate(() => { const g = VH.game; const c = g.skyCine && g.skyCine.c; return { kind: c ? c.kind : null, shot: c ? c.shots[c.i][0] : null, lo: c ? c.lo : 0, ts: g.timeScale, hold: g.player.skyHold }; });
    await step(2.2);
    const open = await seen();
    // B's picture of A's canopy from 13 m away (B's own view is on the ground, far below).
    await B.evaluate(() => {
      const g = VH.game;
      const r = [...g.mp.puppets.players.values()].find((q) => q.name === 'Ava');
      const c = g.renderer.camera;
      c.position.set(r.pos.x + 11, r.pos.y + 4, r.pos.z + 7);
      c.lookAt(r.pos.x, r.pos.y + 3.4, r.pos.z);
      c.updateMatrixWorld();
      g.renderer.render(g.scene, 1 / 60);
    });
    await B.screenshot({ path: OUT + 'mp-35-canopy-B.png' });
    console.log('  picture: ' + OUT + 'mp-35-canopy-B.png');
    record('35. A opens the parachute: B sees mode 10 and the canopy, fully inflated, A hanging under it', open && open.mode === 10 && open.canopy && open.inflate > 0.95 && open.canopyW > 0.8, open);
    await A.evaluate(() => T.hold('moveRight'));
    await step(1.2);
    const steer = await seen();
    await A.evaluate(() => T.release());
    record('35. B sees A steer the canopy (D)', steer && steer.mode === 10 && steer.steer > 0.4, steer);
    const cineEnd = await A.evaluate(() => !!(VH.game.skyCine && VH.game.skyCine.c));
    record('35. online A\'s opening cinematic plays its shots at normal speed, never holds the keys, and is over by now', cineA.kind === 'open' && cineA.lo === 1 && cineA.ts === 1 && !cineA.hold && !cineEnd, { cineA, cineEnd });
    await A.evaluate(() => T.press('parachute'));
    await step(0.3);
    const shut = await seen();
    await step(1.2);
    const gone = await seen();
    record('35. A shuts it: B sees freefall again and the canopy stowed away', shut && shut.mode === 1 && gone && gone.mode === 1 && !gone.canopy && gone.free > 0.8, { shut, gone });
    // (PARA-FIX2) A blasted in freefall: B sees the tumble too (P flag 8192), and A still falling free. (After the
    // opening above: a hit gives the short cinematic.)
    await A.evaluate(() => VH.game.player.knock(4, 'blast'));
    await step(0.5);
    const knockFree = await seen();
    record('35. A knocked about in freefall: B sees the tumble (and A still in freefall) (PARA-FIX2)', knockFree && knockFree.mode === 1 && knockFree.knockT < 0.9, knockFree);
    // (PARA-FIX) A shuts it and opens it again before it has packed away: on B it carries on from where it was, no pop.
    await B.evaluate(() => {
      const P = VH.game.mp.puppets;
      if (!P._canopyRec) {
        P._canopyRec = P._canopy;
        P._canopy = function (r, dt) {
          if (window.CANREC && r.name === 'Ava' && r.sky) window.CANREC.push([r.sky.chute.pilot, r.sky.chute.stream, r.sky.chute.inflate, r.mode]);
          return P._canopyRec.call(this, r, dt);
        };
      }
    });
    await A.evaluate(() => T.press('parachute'));
    await step(0.8);
    await A.evaluate(() => T.press('parachute'));
    await step(0.5); // (the key rests 0.35 s after a shut; at 0.5 s the bag is still partly out)
    await B.evaluate(() => { window.CANREC = []; });
    await A.evaluate(() => T.press('parachute'));
    await step(1.5);
    const rec = await B.evaluate(() => { const r = window.CANREC; window.CANREC = null; return r; });
    let pop = 0;
    for (let k = 1; k < rec.length; k++) if (rec[k][3] === 10) for (let q = 0; q < 3; q++) pop = Math.max(pop, rec[k - 1][q] - rec[k][q]);
    record('35. A opens it again before it has packed away: B sees it carry on from where it was (nothing pops back into the pack)', rec.length > 5 && rec.some((q) => q[3] === 10) && pop < 0.05, { frames: rec.length, pop: +pop.toFixed(3) });
    // (PARA-FIX) A is stunned under the canopy: knocked about, but B still sees the canopy and A under it.
    await step(1.5);
    await A.evaluate(() => VH.game.player.knock(1, 'pvp'));
    await step(0.6);
    const stun = await seen();
    record('35. A stunned under the canopy: B still sees the canopy (mode 10), not a knock-down in mid-air', stun && stun.mode === 10 && stun.canopy, stun);
    record('35. ... and B sees the knock swing A under it (PARA-FIX2)', stun && stun.knockT < 1 && Math.abs(stun.rollZ) > 0.02, stun);
    // (PARA-FIX2) Behind A's pause menu in freefall (the game runs on, A's hands held): the canopy opens itself low
    // down, and A lands alive.
    await A.evaluate(() => { const g = VH.game; const pl = g.player; pl._endSky(); pl.health = 100; pl.teleport(pl.pos.x, pl.pos.z, 0, g.world.physics.groundHeight(pl.pos.x, pl.pos.z, pl.pos.y)); pl.pos.y += 260; pl.prevPos.copy(pl.pos); pl.state = 'air'; pl.grounded = false; pl.chutePack = true; });
    await step(0.5, [A]);
    await A.evaluate(() => VH.game.pause());
    let auto = null;
    for (let k = 0; k < 400; k++) {
      const t0 = Date.now();
      const q = await A.evaluate(() => { const g = VH.game; g._update(0.1); const pl = g.player; const c = pl.parachute; return { st: pl.state, game: g.state, open: !!(c && c.open), agl: Math.round(pl.skyAgl), vy: +pl.vel.y.toFixed(1), hp: Math.round(pl.health) }; });
      await B.evaluate(() => VH.game.advance(0.1));
      if (q.open && !auto) auto = { opened: q };
      if (q.st !== 'air') {
        auto = Object.assign(auto || {}, { end: q });
        break;
      }
      const left = 100 - (Date.now() - t0);
      if (left > 0) await sleep(left);
    }
    await A.evaluate(() => VH.game.resume());
    await frames(0.3, [A]);
    record('35. behind A\'s pause menu in freefall, the canopy opens itself low down and A lands alive (PARA-FIX2)', auto && auto.opened && auto.opened.game === 'paused' && auto.opened.agl < 200 && auto.end && auto.end.st === 'ground' && auto.end.hp > 50, auto);
    // (PARA-FIX2) Out of a helicopter's door: B sees A tumble out (the dive out of the door), not jump from the seat to the arch.
    await A.evaluate(() => {
      const g = VH.game; const pl = g.player;
      const x = pl.pos.x + 8, z = pl.pos.z;
      const v = g.vehicles.spawn('sparrow', x, z, 0, { y: g.world.physics.groundHeight(x, z, pl.pos.y + 3) });
      g.vehicles.beginEnter({ v, side: 1, x: pl.pos.x, z: pl.pos.z });
      g.vehicles._finishEnter();
      v.pos.y += 300; v.prevPos.y += 300; v.flying = true; v.rotorRpm = 1;
      window.MP35V = v;
    });
    await step(1.2);
    const inHeli = await seen();
    const nid35 = await A.evaluate(() => window.MP35V.netId || 0);
    await A.evaluate(() => T.press('vehicle'));
    // (DOOR-BUILD) Online the key starts the quick door beat at normal speed (under a second at the door, time never
    // slowed, the keys never held), and B sees the helicopter's door open as A gets up.
    let tumble = null;
    const doorA = { kind: '', aboard: 0, ts: 1, hold: false };
    let doorB = 0;
    for (let k = 0; k < 20 && !(tumble && tumble.move); k++) {
      await step(0.1);
      const a = await A.evaluate(() => { const g = VH.game; const c = g.skyCine.c; return { db: g.player.doorBeat ? g.player.doorBeat.t : -1, kind: c ? c.kind : '', ts: g.timeScale, hold: g.player.skyHold }; });
      if (a.kind && !doorA.kind) doorA.kind = a.kind;
      doorA.aboard = Math.max(doorA.aboard, a.db);
      doorA.ts = Math.min(doorA.ts, a.ts);
      doorA.hold = doorA.hold || a.hold;
      doorB = Math.max(doorB, await B.evaluate((nid) => { const g = VH.game; const v = g.mp.puppets.vehicles.get(nid); const d = v && g.vehicles.entry.doors.get(v.id + ':1'); return d ? d.angle : 0; }, nid35));
      const q = await seen();
      if (q && q.mode === 1) tumble = q;
    }
    record('35. A bails out of a helicopter: B sees A tumble out of the door (PARA-FIX2)', inHeli && (inHeli.mode === 5 || inHeli.mode === 6) && tumble && tumble.move && tumble.tumbleT < 1.5, { inHeli: inHeli && inHeli.mode, tumble });
    record('35. online the key plays the quick door beat at normal speed (under a second at the door, keys free) and B sees the door open (DOOR-BUILD)',
      doorA.kind === 'doorQuick' && doorA.aboard > 0.3 && doorA.aboard < 1 && doorA.ts === 1 && !doorA.hold && doorB > 0.5, { doorA, doorB: +doorB.toFixed(2), nid35 });
    await step(1);
    await A.evaluate(() => { const g = VH.game; const v = window.MP35V; if (v && !v.removed) g.vehicles.remove(v); window.MP35V = null; });
    // (JUMP2-BUILD) Out of the Talon online: its ejection at normal speed (time never slowed, the keys never held), A out
    // of the jet at once and up off it; B sees A come out above the jet and the jet's canopy go up.
    await A.evaluate((q) => { const g = VH.game; const pl = g.player; T.release(); pl._endSky(); pl.teleport(q[0], q[2], 0, g.world.physics.groundHeight(q[0], q[2], q[1] + 2)); }, home);
    await step(1);
    await A.evaluate(() => {
      const g = VH.game; const pl = g.player;
      const x = pl.pos.x + 8, z = pl.pos.z;
      const v = g.vehicles.spawn('talon', x, z, 0, { y: g.world.physics.groundHeight(x, z, pl.pos.y + 3) });
      g.vehicles.beginEnter({ v, side: 1, x: pl.pos.x, z: pl.pos.z });
      g.vehicles._finishEnter();
      v.pos.y += 400; v.prevPos.y += 400; v.flying = true; v.throttle = 0.8;
      v.vel.set(Math.sin(v.yaw) * 70, 0, Math.cos(v.yaw) * 70);
      if (v.q) v.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), v.yaw);
      window.MP35V = v;
    });
    await step(1);
    const nidT = await A.evaluate(() => window.MP35V.netId || 0);
    await A.evaluate(() => T.press('vehicle'));
    const ejA = { kind: '', ts: 1, hold: false, out: false, rise: 0, props: 0 };
    let ejB = { canopy: 0, above: -99 };
    const y0 = await A.evaluate(() => window.MP35V.pos.y);
    for (let k = 0; k < 12; k++) {
      await step(0.1);
      const a = await A.evaluate(() => { const g = VH.game; const c = g.skyCine.c; const pl = g.player; return { kind: c ? c.kind : '', ts: g.timeScale, hold: pl.skyHold, st: pl.state, y: pl.pos.y, props: g.vehicles.eject ? g.vehicles.eject.live() : 0 }; });
      if (a.kind && !ejA.kind) ejA.kind = a.kind;
      ejA.ts = Math.min(ejA.ts, a.ts);
      ejA.hold = ejA.hold || a.hold;
      ejA.out = ejA.out || a.st === 'air';
      ejA.rise = Math.max(ejA.rise, a.y - y0);
      ejA.props = Math.max(ejA.props, a.props);
      const b = await B.evaluate((nid) => {
        const g = VH.game; const P = g.mp.puppets; const v = P.vehicles.get(nid);
        const d = v && g.vehicles.entry.doors.get(v.id + ':1');
        let above = -99;
        for (const pp of P.players ? P.players.values() : []) if (pp && pp.pos && v) above = Math.max(above, pp.pos.y - v.pos.y);
        return { canopy: d ? d.angle : 0, above };
      }, nidT);
      ejB = { canopy: Math.max(ejB.canopy, b.canopy), above: Math.max(ejB.above, b.above) };
    }
    record('35. online the Talon\'s key is its ejection at normal speed (keys free, time never slowed): A out at once and up off the jet; B sees the canopy go up (JUMP2-BUILD)',
      ejA.kind === 'ejectQuick' && ejA.ts === 1 && !ejA.hold && ejA.out && ejA.rise > 6 && ejA.props === 2 && ejB.canopy > 0.5, { ejA, ejB, nidT });
    await step(1);
    await A.evaluate(() => { const g = VH.game; const v = window.MP35V; if (v && !v.removed) g.vehicles.remove(v); window.MP35V = null; });
    // (JUMP2-FIX) And out of a climbing Talon (JUMP2-CHECK A: its own jet hit him and killed him): A unhurt, out and up.
    await A.evaluate((q) => { const g = VH.game; const pl = g.player; T.release(); pl._endSky(); if (pl.state === 'dead') pl.respawn(); pl.health = pl.maxHealth; pl.teleport(q[0], q[2], 0, g.world.physics.groundHeight(q[0], q[2], q[1] + 2)); }, home);
    await step(1);
    await A.evaluate(() => {
      const g = VH.game; const pl = g.player;
      const x = pl.pos.x + 8, z = pl.pos.z;
      const v = g.vehicles.spawn('talon', x, z, 0, { y: g.world.physics.groundHeight(x, z, pl.pos.y + 3) });
      g.vehicles.beginEnter({ v, side: 1, x: pl.pos.x, z: pl.pos.z });
      g.vehicles._finishEnter();
      v.pos.y += 400; v.prevPos.y += 400; v.flying = true; v.throttle = 0.8;
      if (v.q) v.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), v.yaw).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.25));
      v.vel.set(0, 0, 1).applyQuaternion(v.q || new THREE.Quaternion()).multiplyScalar(80);
      window.MP35V = v;
    });
    await step(0.2);
    await A.evaluate(() => { const v = window.MP35V; v.vel.y = Math.max(v.vel.y, 12); T.press('vehicle'); });
    await step(1.2);
    const ejC = await A.evaluate(() => { const g = VH.game; const pl = g.player; const v = window.MP35V; return { st: pl.state, hp: Math.round(pl.health), max: pl.maxHealth, above: +(pl.pos.y - v.pos.y).toFixed(1), kicked: !!(pl.parachute && pl.parachute.eject && pl.parachute.eject.done) }; });
    record('35. online out of a climbing Talon: A unhurt by his own jet, out on the seat and kicked free of it (JUMP2-FIX)', ejC.st === 'air' && ejC.hp === ejC.max && ejC.kicked, ejC);
    await step(1);
    await A.evaluate(() => { const g = VH.game; const v = window.MP35V; if (v && !v.removed) g.vehicles.remove(v); window.MP35V = null; });
    const errs = await Promise.all(pages.map((p) => p.errs.length));
    record('35. no page errors on either page', errs[0] + errs[1] === 0, errs);
    await A.evaluate((q) => { const g = VH.game; const pl = g.player; T.release(); pl._endSky(); pl.teleport(q[0], q[2], 0, g.world.physics.groundHeight(q[0], q[2], q[1] + 2)); }, home);
    await step(2);
  }

  // ---------------------------------------------------------------- 5. vehicles
  let carNid = 0;
  if (want(5) || want(6) || want(10)) {
    // The nearest parked car to A, on both pages: A walks to its door and presses F.
    const car = await A.evaluate(() => {
      const g = VH.game;
      const P = g.player.pos;
      let best = null;
      let bd = 1e9;
      for (const v of g.vehicles.list) {
        if (v.role !== 'parked' || v.kind !== 'car' || v.puppet) continue;
        const d = Math.hypot(v.pos.x - P.x, v.pos.z - P.z);
        if (d < bd) {
          bd = d;
          best = v;
        }
      }
      if (!best) return null;
      const v = best;
      const sx = Math.cos(v.yaw);
      const sz = -Math.sin(v.yaw);
      const side = (v.hx || 1) + 0.9;
      const x = v.pos.x - sx * side;
      const z = v.pos.z - sz * side;
      g.player.teleport(x, z, v.yaw, g.world.physics.groundHeight(x, z, v.pos.y + 1.5));
      return { x: v.pos.x, z: v.pos.z, type: v.type, d: bd };
    });
    if (!car) record('5. a parked car near A', false);
    else {
      await step(1);
      // B is there too (so its own copy of the parked car exists).
      await B.evaluate((c) => { const g = VH.game; const x = c.x + 6, z = c.z + 6; g.player.teleport(x, z, 0, g.world.physics.groundHeight(x, z, 30)); }, car);
      await step(1.5);
      const copiesBefore = await B.evaluate((c) => VH.game.vehicles.list.filter((v) => Math.hypot(v.pos.x - c.x, v.pos.z - c.z) < 6).length, car);
      await A.evaluate(() => T.press('vehicle'));
      for (let k = 0; k < 40; k++) {
        await step(0.1);
        if (await A.evaluate(() => VH.game.player.inVehicle)) break;
      }
      const inA = await A.evaluate(() => { const v = VH.game.player.vehicle; return v ? { nid: v.netId, type: v.type, color: v.model.color } : null; });
      record('5. A gets into the parked car with F', !!(inA && inA.nid), inA);
      carNid = inA && inA.nid;
      await step(0.8);
      const onB = await B.evaluate((c) => {
        const near = VH.game.vehicles.list.filter((v) => Math.hypot(v.pos.x - c.x, v.pos.z - c.z) < 6);
        return { n: near.length, puppet: near.map((v) => !!v.puppet), type: near.map((v) => v.type), color: near.map((v) => v.model.color) };
      }, car);
      record("5. B's copy of that car became the puppet (one car there, the same type and colour)", copiesBefore === 1 && onB.n === 1 && onB.puppet[0] && onB.type[0] === inA.type && onB.color[0] === inA.color, { copiesBefore, onB });
      await A.evaluate(() => T.hold('moveForward'));
      await step(4);
      await A.evaluate(() => T.release());
      await A.evaluate(() => T.hold('jump')); // the handbrake
      await step(2.5);
      await A.evaluate(() => T.release());
      await step(0.5);
      const a = await A.evaluate(() => { const v = VH.game.player.vehicle; return [v.pos.x, v.pos.z, v.speed]; });
      const b = await B.evaluate((nid) => { const v = VH.game.mp.puppets.vehicles.get(nid); return v ? [v.pos.x, v.pos.z, v.puppet.driven] : null; }, carNid);
      const moved = Math.hypot(a[0] - car.x, a[1] - car.z);
      record("5. A drove; B's puppet of A's car within 2 m of A's own (stopped)", b && moved > 8 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 2, { moved: +moved.toFixed(1), a, b });
      await A.evaluate(() => T.press('lights'));
      await A.evaluate(() => T.hold('horn'));
      await step(0.6);
      const fl = await B.evaluate((nid) => { const v = VH.game.mp.puppets.vehicles.get(nid); return v ? { lights: v.lightsOn, horn: v.horn } : null; }, carNid);
      await A.evaluate(() => T.release());
      await step(0.4);
      const fl2 = await B.evaluate((nid) => { const v = VH.game.mp.puppets.vehicles.get(nid); return v ? { lights: v.lightsOn, horn: v.horn } : null; }, carNid);
      record('5. headlights (G) and horn (H) on B', fl && fl.lights && fl.horn && fl2 && !fl2.horn, { held: fl, after: fl2 });
      await B.evaluate((nid) => { const g = VH.game; const r = [...g.mp.puppets.players.values()][0]; const v = g.mp.puppets.vehicles.get(nid); if (v) { const x = v.pos.x + 7, z = v.pos.z + 7; g.player.teleport(x, z, 0, g.world.physics.groundHeight(x, z, v.pos.y + 3)); g.cameraRig.yaw = Math.atan2(v.pos.x - x, v.pos.z - z) ; } }, carNid);
      await step(0.5);
      await shot(B, '5-car-B-800');
      // B presses F at A's car (that one: the first puppet can be street life) with nothing in hand: never B's to drive
      // while A is in it, a lift at most (§7.9). (With a gun in hand B would take it, at this crawl, A no longer
      // protected once in a car: §8.5, check 29. MP-FIX: that is what failed here, whenever A's game had seen B arrive.)
      await B.evaluate((nid) => { const g = VH.game; const C = g.combat; if (C.inventory.fists) C.select('fists'); else C.current = 'fists'; const v = g.mp.puppets.vehicles.get(nid); const x = v.pos.x - Math.cos(v.yaw) * 2.2, z = v.pos.z + Math.sin(v.yaw) * 2.2; g.player.teleport(x, z, v.yaw, g.world.physics.groundHeight(x, z, v.pos.y + 1.5)); }, carNid);
      await step(0.6); // (A's game has seen B arrive: a car-jack's 8 m check, mp-combat.js onJack, would pass)
      await B.evaluate(() => T.press('vehicle'));
      await step(1.5);
      const bIn = await B.evaluate(() => { const g = VH.game; const v = g.player.vehicle; return { inV: g.player.inVehicle, pass: g.player.passengerOf || 0, nid: v ? v.netId : 0, driver: !!(v && !v.puppet) }; });
      const aIn = await A.evaluate((nid) => { const g = VH.game; const v = g.player.vehicle; return { nid: v ? v.netId : 0, mine: g.mp.owned.get(nid) === v }; }, carNid);
      record("5. B can't take A's car while A is in it (no gun: at most a lift; A still at the wheel, still A's)", !bIn.driver && (!bIn.inV || (bIn.pass && bIn.nid === carNid)) && aIn.nid === carNid && aIn.mine, { b: bIn, a: aIn });
      if (bIn.pass) await B.evaluate(() => T.press('vehicle'));
      await step(0.5);
      await A.evaluate(() => T.press('vehicle'));
      await step(2);
    }
    // Every other kind: a motorbike, a bus, a boat, a plane, a helicopter and the tank, spawned by A's side; A gets in with F.
    const kinds = await A.evaluate(() => {
      const T = VH.CarModels.TYPES;
      const list = Array.isArray(T) ? T : Object.values(T);
      const out = {};
      for (const t of list) if (t && !out[t.kind || 'car']) out[t.kind || 'car'] = t.id;
      const bus = list.find((t) => /bus/i.test(t.id) || /bus/i.test(t.cls || ''));
      if (bus) out.bus = bus.id;
      return out;
    });
    console.log('  kinds: ' + JSON.stringify(kinds));
    for (const kind of ['bike', 'bus', 'fleet', 'heli', 'plane', 'tank', 'boat']) {
      const type = kinds[kind];
      if (!type || !want(5)) continue;
      const got = await A.evaluate(({ type, kind }) => {
        const g = VH.game;
        // Somewhere open, away from the last vehicle: the airfield for aircraft, the fort for the tank, a boat's own spot,
        // Civic Plaza for the rest.
        const sp = g.layout.spawn;
        const q = g.safeSpotNear(sp.x + 10, sp.z + 10);
        let x = q.x;
        let z = q.z;
        let moored = null;
        if (kind === 'plane' || kind === 'heli' || kind === 'tank') {
          const s = g.vehicles.fixedSpots.find((f) => VH.Vehicle.typeSpec(f.type) && VH.Vehicle.typeSpec(f.type).kind === kind);
          if (s) {
            x = s.x + 30;
            z = s.z;
          }
        } else if (kind === 'boat') {
          // (One moored on its own spot, 3.3: that boat itself, not a second one on top of it.)
          const s = g.vehicles.fixedSpots.find((f) => f.type === type && f.v && !f.v.removed && !f.v.driver) || g.vehicles.fixedSpots.find((f) => VH.Vehicle.typeSpec(f.type) && VH.Vehicle.typeSpec(f.type).kind === 'boat');
          if (!s) return null;
          x = s.x;
          z = s.z;
          if (s.v && !s.v.removed && s.v.type === type) moored = s.v;
        }
        const y = g.world.physics.groundHeight(x, z, 60);
        const v = moored || g.vehicles.spawn(type, x, z, kind === 'plane' || kind === 'heli' || kind === 'tank' ? 0 : q.yaw || 0, { y: kind === 'boat' ? undefined : y });
        const side = (v.hx || 1) + (v.doorX ? Math.abs(v.doorX) : 0.9);
        const px = x - side;
        // (Beside a moored boat is a pontoon or a quay, or the water: looked for from above, not from the sea bed.)
        g.player.teleport(px, z, 0, g.world.physics.groundHeight(px, z, kind === 'boat' ? 2 : y + 2));
        return { x, z, id: v.id };
      }, { type, kind });
      if (!got) continue;
      await step(0.5);
      await B.evaluate((c) => { const g = VH.game; const x = c.x + 18, z = c.z + 18; g.player.teleport(x, z, 0, g.world.physics.groundHeight(x, z, 80)); g.cameraRig.yaw = Math.atan2(c.x - x, c.z - z) ; }, got);
      await step(1);
      // (On their feet first: a knock from passing traffic waits out.)
      const st0 = await A.evaluate(() => VH.game.player.state);
      for (let k = 0; k < 50 && (await A.evaluate(() => VH.game.player.state)) !== 'ground'; k++) await step(0.1);
      await A.evaluate(() => T.press('vehicle'));
      for (let k = 0; k < 40; k++) {
        await step(0.1);
        if (await A.evaluate(() => VH.game.player.inVehicle)) break;
      }
      if (st0 !== 'ground') console.log('  (A was ' + st0 + ' before getting on the ' + kind + ')');
      if (!(await A.evaluate(() => VH.game.player.inVehicle))) {
        console.log('  (A not aboard the ' + kind + ': ' + JSON.stringify(await A.evaluate((id) => {
          const g = VH.game;
          const P = g.player;
          const v = g.vehicles.list.find((o) => o.id === id);
          const sw = P.swim;
          return { state: P.state, phase: sw && sw.phase, pos: [P.pos.x, P.pos.y, P.pos.z].map((n) => +n.toFixed(2)), v: v && { puppet: !!v.puppet, removed: v.removed, at: [v.pos.x, v.pos.z].map((n) => +n.toFixed(2)), sp: v.speed, driver: v.driver, netId: v.netId }, boat: sw && sw.boat && sw.boat.id, find: sw && sw._findBoat && (sw._findBoat() || {}).id, toast: g.hud.toast && g.hud.toast.textContent, entering: !!g.vehicles.entering };
        }, got.id)) + ')');
      }
      await A.evaluate(() => T.hold('moveForward'));
      await step(kind === 'plane' || kind === 'bike' ? 0.6 : 1.5); // (gently: a bike throws its rider at a wall)
      await A.evaluate(() => T.release());
      await step(1);
      const a = await A.evaluate(() => { const v = VH.game.player.vehicle; return v ? { nid: v.netId, type: v.type, color: v.model.color, x: v.pos.x, z: v.pos.z } : null; });
      const b = a ? await B.evaluate((nid) => { const v = VH.game.mp.puppets.vehicles.get(nid); return v ? { type: v.type, color: v.model.color, x: v.pos.x, z: v.pos.z, kind: v.kind, vis: v.model.root.visible } : null; }, a.nid) : null;
      const rider = await remote(B, 'Ava');
      record(`5. ${kind} (${type}): A in it with F; B's puppet the right type and colour, in place, A shown as in it`, !!(a && b && a.type === type && a.type === b.type && a.color === b.color && Math.hypot(a.x - b.x, a.z - b.z) < 3 && b.vis && rider && rider.mode === 5 && rider.vnid === a.nid), { a, b, rider: rider && [rider.mode, rider.vnid] });
      if (kind === 'bike' || kind === 'heli' || kind === 'tank') await shot(B, '5-' + kind + '-B-800');
      await A.evaluate(() => T.press('vehicle'));
      await step(2.5);
      // (Out, and that vehicle cleared away: the next kind is made on the same spot, and F there could find this one
      // first: MP-FIX saw A get back into the bus beside a new limo.)
      await A.evaluate(() => { const g = VH.game; if (g.player.inVehicle) g.vehicles.exitVehicle(); const lv = g.vehicles.lastPlayerCar; if (lv && !lv.removed && lv.kind !== 'boat') g.vehicles.remove(lv); });
      await step(0.5);
    }
    // A tuned car (tuning.js): its look travels in the descriptor's kind bits; a change made later is sent again.
    if (want(5) && (await A.evaluate(() => !!VH.Tuning))) {
      const tc = await A.evaluate(() => {
        const g = VH.game;
        if (g.player.inVehicle) g.vehicles.exitVehicle();
        const sp = g.layout.spawn;
        const q = g.safeSpotNear(sp.x - 12, sp.z + 12);
        const y = g.world.physics.groundHeight(q.x, q.z, 60);
        const v = g.vehicles.spawn('zephyr', q.x, q.z, q.yaw || 0, { y, color: 0xc8102e });
        VH.Tuning.apply(v, { wheels: 10, spoiler: 4, neon: 3, susp: 2, livery: 1, c2: 0xf2f1ec, engine: 4 });
        const px = q.x - (v.hx + 0.9);
        g.player.teleport(px, q.z, 0, g.world.physics.groundHeight(px, q.z, y + 2));
        return { x: q.x, z: q.z };
      });
      await step(0.5);
      await B.evaluate((c) => { const g = VH.game; const x = c.x + 14, z = c.z + 14; g.player.teleport(x, z, 0, g.world.physics.groundHeight(x, z, 80)); g.cameraRig.yaw = Math.atan2(c.x - x, c.z - z); }, tc);
      await A.evaluate(() => T.press('vehicle'));
      for (let k = 0; k < 40; k++) {
        await step(0.1);
        if (await A.evaluate(() => VH.game.player.inVehicle)) break;
      }
      await step(1.5);
      const look = (nid) => B.evaluate((nid) => { const v = VH.game.mp.puppets.vehicles.get(nid); return v ? { wheels: v.model.wheelStyle || null, kit: !!(v.model.kitTrim && v.model.kitTrim.visible), neon: !!v.neon, ride: v.model.rideY || 0, liv: v.model._liv ? v.model._liv.id : 0, color: v.model.color, top: v.topSpeed } : null; }, nid);
      const nid = await A.evaluate(() => VH.game.player.vehicle && VH.game.player.vehicle.netId);
      const t1 = nid ? await look(nid) : null;
      record("5. a tuned car on B: its rims, wing, neon, lowered ride and stripes (the kind bits), its colour; the physics B's own copy's", !!(t1 && t1.wheels === 'turbine' && t1.kit && t1.neon && t1.ride < 0 && t1.liv === 1 && t1.color === 0xc8102e), t1);
      await A.evaluate(() => { const v = VH.game.player.vehicle; VH.Tuning.apply(v, Object.assign({}, v.mods, { wheels: 3, neon: 0 })); });
      await step(2.5);
      const t2 = nid ? await look(nid) : null;
      record('5. ... and a change of rims and neon reaches B a moment later', !!(t2 && t2.wheels === 'mag' && !t2.neon), t2);
      await shot(B, '5-tuned-B-800');
      await A.evaluate(() => T.press('vehicle'));
      await step(2.5);
      await A.evaluate(() => { const g = VH.game; if (g.player.inVehicle) g.vehicles.exitVehicle(); });
      await step(0.5);
    }
    // Two pages pressing F on the same parked car: one gets in.
    if (want(5)) {
      const c = await A.evaluate(() => {
        const g = VH.game;
        if (g.player.inVehicle) g.vehicles.exitVehicle();
        const P = g.player.pos;
        const v = g.vehicles.list.filter((v) => v.role === 'parked' && v.kind === 'car' && !v.puppet).sort((a, b) => Math.hypot(a.pos.x - P.x, a.pos.z - P.z) - Math.hypot(b.pos.x - P.x, b.pos.z - P.z))[0];
        return v ? { x: v.pos.x, z: v.pos.z, yaw: v.yaw, hx: v.hx, type: v.type, fixed: !!v.fixedSpot, kerb: !!v.spot } : null;
      });
      if (c) {
        console.log('  the car: ' + JSON.stringify(c));
        for (const [p, sgn] of [[A, -1], [B, 1]]) {
          await p.evaluate(({ c, sgn }) => {
            const g = VH.game;
            const x = c.x + Math.cos(c.yaw) * sgn * (c.hx + 0.9);
            const z = c.z - Math.sin(c.yaw) * sgn * (c.hx + 0.9);
            g.player.teleport(x, z, c.yaw, g.world.physics.groundHeight(x, z, 40));
          }, { c, sgn });
        }
        await step(1.5);
        await A.evaluate(() => T.press('vehicle'));
        await B.evaluate(() => T.press('vehicle'));
        await step(3);
        const ins = await Promise.all(pages.map((p) => p.evaluate(() => { const v = VH.game.player.vehicle; return { inV: VH.game.player.inVehicle, nid: v && v.netId, type: v && v.type, at: v && [Math.round(v.pos.x), Math.round(v.pos.z)], fixed: !!(v && v._mpSpot && v._mpSpot.spot && v._mpSpot.spot.type), spot: v && v._mpSpot && [v._mpSpot.id, v._mpSpot.gen] }; })));
        const feedB = await B.evaluate(() => window.__feed.slice(-3).join(' | ') + ' / ' + (document.querySelector('.toast, .hud-toast') || {}).textContent);
        record('5. both press F on one car: exactly one gets in', ins.filter((i) => i.inV).length === 1, { ins, feedB });
        for (const p of pages) await p.evaluate(() => { if (VH.game.player.inVehicle) T.press('vehicle'); });
        await step(2);
      }
    }
  }

  // ---------------------------------------------------------------- 38. one parked car, two players (MP-FIX; only with --only 38)
  // A kerb spot near the spawn (the Porter's in check 5, or the nearest to it). (a) Its car is bumped on A's game (as
  // A's Torrent did in check 5): A claims it as street life; it is cleared; both games refill the spot; A and B get in
  // on the same frame: exactly one may, and the games agree on the spot's generation. (b) A gets into it while B,
  // with no copy, arrives after the claim: no second car may stream in under A's on B.
  if (ONLY && ONLY.has(38)) {
    const SP = await A.evaluate(() => { const S = VH.game.vehicles.spots.filter((q) => q.road && !q.blocked).sort((a, b) => Math.hypot(a.x + 67.4, a.z - 90.65) - Math.hypot(b.x + 67.4, b.z - 90.65)); return [S[0].x, S[0].z]; });
    console.log('  the spot: ' + JSON.stringify(SP));
    const N = +(process.env.MP_RACE_N || 3);
    let fails = 0;
    let stale = 0;
    const copy = (p) => p.evaluate((s) => { const g = VH.game; const q = g.vehicles.spots.find((q) => Math.hypot(q.x - s[0], q.z - s[1]) < 1); const v = q && q.vehicle; return v && !v.puppet && !v.removed && v.role === 'parked' ? { id: v.id, x: v.pos.x, z: v.pos.z, yaw: v.yaw, hx: v.hx, type: v.type } : null; }, SP);
    const gen = (p) => p.evaluate((s) => { const g = VH.game; const q = g.vehicles.spots.find((q) => Math.hypot(q.x - s[0], q.z - s[1]) < 1); return g.mp.spotGen.get(q._mpId) || 0; }, SP);
    for (let it = 0; it < N; it++) {
      for (const p of pages) await p.evaluate(() => { const g = VH.game; if (g.player.inVehicle) g.vehicles.exitVehicle(); });
      await step(0.5);
      // Clean: our cars go; both go far off (the parked cars round the spot stream out), then come back 20 m from the
      // spot, looking away from it, so it fills again on both games.
      const away = async () => {
        for (const [p, dx] of [[A, 0], [B, 4]]) await p.evaluate(({ dx, s }) => { const g = VH.game; const x = s[0] + 420 + dx, z = s[1]; g.player.teleport(x, z, 0, g.world.physics.groundHeight(x, z, 30)); }, { dx, s: SP });
        await step(1.5);
        for (const p of pages) await p.evaluate((s) => { const g = VH.game; for (const v of g.vehicles.list.slice()) if (Math.hypot(v.pos.x - s[0], v.pos.z - s[1]) < 12 && v !== g.player.vehicle) g.mp.world._removeNow(v); for (const q of g.vehicles.spots) if (Math.hypot(q.x - s[0], q.z - s[1]) < 1) { q.vehicle = null; q.used = false; } }, SP);
        for (const [p, dx] of [[A, 0], [B, 4]]) await p.evaluate(({ dx, s }) => { const g = VH.game; const x = s[0] + dx, z = s[1] - 20; g.player.teleport(x, z, Math.PI, g.world.physics.groundHeight(x, z, 30)); g.cameraRig.yaw = Math.PI; }, { dx, s: SP });
      };
      for (const p of pages) await p.evaluate(() => { const g = VH.game; for (const v of Array.from(g.mp.owned.values())) g.vehicles.remove(v); });
      await away();
      let ca = null, cb = null;
      for (let k = 0; k < 30 && !(ca && cb); k++) { await step(0.5); ca = await copy(A); cb = await copy(B); }
      if (!ca || !cb) { console.log('  it ' + it + ': no copies ' + JSON.stringify([ca, cb]) + ' B near: ' + JSON.stringify(await B.evaluate((s) => { const g = VH.game; const q = g.vehicles.spots.find((q) => Math.hypot(q.x - s[0], q.z - s[1]) < 1); return { q: [!!q.vehicle, q.used], P: [Math.round(g.player.pos.x), Math.round(g.player.pos.z)], parked: g.vehicles.list.filter((v) => v.role === 'parked' && !v.persistent).length, near: g.vehicles.list.filter((v) => Math.hypot(v.pos.x - s[0], v.pos.z - s[1]) < 6).map((v) => [v.type, v.role, !!v.puppet]) }; }, SP))); fails++; continue; }
      // 1. A's copy is bumped (woken and shoved 0.8 m): A's game claims it as street life.
      await A.evaluate((s) => { const g = VH.game; const q = g.vehicles.spots.find((q) => Math.hypot(q.x - s[0], q.z - s[1]) < 1); const v = q.vehicle; v.wake(); v.pos.x += 0.8; }, SP);
      await step(1.5);
      const g1 = [await gen(A), await gen(B)];
      // 2. A clears that car away (A stands near: removed at once); B's puppet of it goes too; both refill the spot.
      await A.evaluate((s) => { const g = VH.game; for (const v of g.vehicles.list.slice()) if (Math.hypot(v.pos.x - s[0], v.pos.z - s[1]) < 5 && v.netId && !v.puppet) g.vehicles.remove(v); }, SP);
      await step(1);
      await away();
      ca = cb = null;
      for (let k = 0; k < 40 && !(ca && cb); k++) { await step(0.5); ca = await copy(A); cb = await copy(B); }
      if (!ca || !cb) { console.log('  it ' + it + ': no refills ' + JSON.stringify([ca, cb])); fails++; continue; }
      const g2 = [await gen(A), await gen(B)];
      if (g2[0] !== g2[1]) stale++;
      // 3. Both by a door of their own copy; both get in on the same frame.
      for (const [p, sgn] of [[A, -1], [B, 1]]) {
        await p.evaluate(({ c, sgn }) => {
          const g = VH.game;
          const x = c.x + Math.cos(c.yaw) * sgn * (c.hx + 0.9);
          const z = c.z - Math.sin(c.yaw) * sgn * (c.hx + 0.9);
          g.player.teleport(x, z, c.yaw, g.world.physics.groundHeight(x, z, 40));
        }, { c: sgn < 0 ? ca : cb, sgn });
      }
      await step(1);
      for (const p of pages) await p.evaluate((s) => { const g = VH.game; const V = g.vehicles; const q = V.spots.find((q) => Math.hypot(q.x - s[0], q.z - s[1]) < 1); const v = q.vehicle; if (!v || v.puppet) return; const P = g.player.pos; const side = v.worldToLocal(P.x, P.z, {}).x >= 0 ? 1 : -1; const d0 = V._doorPoint(v, side, 0.5, {}); V.beginEnter({ v, side, x: d0.x, z: d0.z }); }, SP);
      await step(3);
      const ins = await Promise.all(pages.map((p) => p.evaluate(() => { const v = VH.game.player.vehicle; return { inV: VH.game.player.inVehicle, nid: v && v.netId, at: v && [Math.round(v.pos.x), Math.round(v.pos.z)], spot: v && v._mpSpot && v._mpSpot.gen, toast: VH.game.hud.toastEl ? VH.game.hud.toastEl.textContent : undefined }; })));
      const ok = ins.filter((i) => i.inV).length === 1;
      if (!ok) fails++;
      console.log('  it ' + it + ' ' + (ok ? 'ok  ' : 'FAIL') + ' gens after the bump ' + JSON.stringify(g1) + ', at the race ' + JSON.stringify(g2) + ' ' + JSON.stringify(ins));
    }
    record('38. a bumped kerb car, cleared and refilled; A and B get in on the same frame, ' + N + ' times: exactly one gets in each time, and the generations agree', fails === 0 && stale === 0, { fails, stale, N });

    fails = 0;
    for (let it = 0; it < N; it++) {
      for (const p of pages) await p.evaluate(() => { const g = VH.game; if (g.player.inVehicle) g.vehicles.exitVehicle(); });
      await step(0.5);
      for (const p of pages) await p.evaluate(() => { const g = VH.game; for (const v of Array.from(g.mp.owned.values())) g.vehicles.remove(v); });
      // Both far off (everything round the spot streams out), A back 20 m from it, B stays away (no copy of it on B).
      for (const [p, dx] of [[A, 0], [B, 4]]) await p.evaluate(({ dx, s }) => { const g = VH.game; const x = s[0] + 420 + dx, z = s[1]; g.player.teleport(x, z, 0, g.world.physics.groundHeight(x, z, 30)); }, { dx, s: SP });
      await step(1.5);
      for (const p of pages) await p.evaluate((s) => { const g = VH.game; for (const v of g.vehicles.list.slice()) if (Math.hypot(v.pos.x - s[0], v.pos.z - s[1]) < 12 && v !== g.player.vehicle) g.mp.world._removeNow(v); for (const q of g.vehicles.spots) if (Math.hypot(q.x - s[0], q.z - s[1]) < 1) { q.vehicle = null; q.used = false; } }, SP);
      await A.evaluate((s) => { const g = VH.game; const x = s[0], z = s[1] - 20; g.player.teleport(x, z, Math.PI, g.world.physics.groundHeight(x, z, 30)); g.cameraRig.yaw = Math.PI; }, SP);
      let ca = null;
      for (let k = 0; k < 30 && !ca; k++) { await step(0.5); ca = await A.evaluate((s) => { const g = VH.game; const q = g.vehicles.spots.find((q) => Math.hypot(q.x - s[0], q.z - s[1]) < 1); const v = q && q.vehicle; return v && !v.puppet && v.role === 'parked' ? { x: v.pos.x, z: v.pos.z, yaw: v.yaw, hx: v.hx } : null; }, SP); }
      if (!ca) { console.log('  it ' + it + ': no copy on A'); fails++; continue; }
      // A gets in; once B has heard the claim, B arrives 8 m off the spot, looking away from it.
      await A.evaluate((c) => { const g = VH.game; const x = c.x - Math.cos(c.yaw) * (c.hx + 0.9), z = c.z + Math.sin(c.yaw) * (c.hx + 0.9); g.player.teleport(x, z, c.yaw, g.world.physics.groundHeight(x, z, 40)); }, ca);
      await step(0.3);
      await A.evaluate((s) => { const g = VH.game; const V = g.vehicles; const q = V.spots.find((q) => Math.hypot(q.x - s[0], q.z - s[1]) < 1); const v = q.vehicle; const P = g.player.pos; const side = v.worldToLocal(P.x, P.z, {}).x >= 0 ? 1 : -1; const d0 = V._doorPoint(v, side, 0.5, {}); V.beginEnter({ v, side, x: d0.x, z: d0.z }); }, SP);
      await step(0.4);
      await B.evaluate((s) => { const g = VH.game; const x = s[0] - 8, z = s[1] - 3; g.player.teleport(x, z, -Math.PI / 2, g.world.physics.groundHeight(x, z, 30)); g.cameraRig.yaw = -Math.PI / 2; }, SP);
      let worst = 0;
      const seen = [];
      for (let k = 0; k < 30; k++) {
        await step(0.1);
        const r = await B.evaluate((s) => { const g = VH.game; return g.vehicles.list.filter((v) => Math.hypot(v.pos.x - s[0], v.pos.z - s[1]) < 4).map((v) => (v.puppet ? 'P' : 'L') + v.id); }, SP);
        worst = Math.max(worst, r.length);
        const key = r.join(',');
        if (seen[seen.length - 1] !== key) seen.push(key);
      }
      const ok = worst <= 1 && (await A.evaluate(() => VH.game.player.inVehicle));
      if (!ok) fails++;
      console.log('  it ' + it + ' ' + (ok ? 'ok  ' : 'FAIL') + ' B at the spot over 3 s (P puppet, L local copy): ' + seen.map((x) => '[' + x + ']').join(' '));
    }
    record('38. a kerb car A gets into, B arriving after the claim with no copy of it: never a second car at the spot on B, ' + N + ' times', fails === 0, { fails, N });
  }

  // ---------------------------------------------------------------- 36. a boat (or a car) another player left
  if (want(36)) {
    // A takes a moored jet ski at Paloma Harbour, runs it out and goes over the side; B swims up to it (the prompt says
    // so), F: A's game hands it over and B climbs aboard (BOATS-BUILD: before, "F Get in" then "Can't get in").
    const ga = await A.evaluate(() => {
      const g = VH.game;
      if (g.player.inVehicle) g.vehicles.exitVehicle();
      const s = g.marinas.spots.find((q) => q.type === 'riptide' && q.stern && q.v && !q.v.removed && !q.v.driver);
      if (!s) return null;
      const v = s.v;
      const x = v.pos.x - Math.sin(v.yaw) * (v.hz + 1.2), z = v.pos.z - Math.cos(v.yaw) * (v.hz + 1.2);
      g.player.teleport(x, z, v.yaw, g.world.physics.groundHeight(x, z, 2));
      g.police.reset();
      return { x: v.pos.x, z: v.pos.z };
    });
    if (ga) {
      await B.evaluate((c) => { const g = VH.game; if (g.player.inVehicle) g.vehicles.exitVehicle(); const x = c.x + 4, z = c.z + 30; g.player.teleport(x, z, 0, g.world.physics.groundHeight(x, z, 2)); g.police.reset(); }, ga);
      await step(1);
      await A.evaluate(() => T.press('vehicle'));
      for (let k = 0; k < 40 && !(await A.evaluate(() => VH.game.player.inVehicle)); k++) await step(0.1);
      await A.evaluate(() => T.hold('moveForward'));
      await step(1.2);
      await A.evaluate(() => T.release());
      await step(1.5);
      await A.evaluate(() => T.press('vehicle'));
      await step(3);
      const a1 = await A.evaluate(() => { const g = VH.game; const v = g.vehicles.lastPlayerCar; return { state: g.player.state, inV: g.player.inVehicle, nid: v && v.netId, x: v && v.pos.x, z: v && v.pos.z, sp: v && v.speed }; });
      // A swims well off; B goes in the water beside the jet ski.
      await A.evaluate(() => { const g = VH.game; const P = g.player; P.teleport(P.pos.x - 25, P.pos.z, 0, P.pos.y); });
      const b0 = await B.evaluate((nid) => {
        const g = VH.game;
        const v = g.mp.puppets.vehicles.get(nid);
        if (!v) return null;
        const P = g.player;
        const x = v.pos.x + Math.cos(v.yaw) * (v.hx + 1.0), z = v.pos.z - Math.sin(v.yaw) * (v.hx + 1.0);
        const wy = VH.Water.surface(x, z);
        P.teleport(x, z, 0, wy);
        P.pos.y = wy - 1.34;
        P.swim.enter('wade');
        g.advance(0.3);
        const pr = P.swim.prompt();
        const W = g.mp.world;
        return { prompt: pr && pr.text, state: P.state, phase: P.swim.phase, online: W.online, sp: +v.speed.toFixed(2), driver: W.puppetDriver(v), d: +Math.hypot(v.pos.x - P.pos.x, v.pos.z - P.pos.z).toFixed(2), inList: g.vehicles.list.includes(v) };
      }, a1.nid);
      await step(0.5);
      await B.evaluate(() => T.press('vehicle'));
      for (let k = 0; k < 50 && !(await B.evaluate(() => VH.game.player.inVehicle)); k++) await step(0.1);
      const b1 = await B.evaluate(() => { const g = VH.game; const v = g.player.vehicle; return { inV: g.player.inVehicle, nid: v && v.netId, type: v && v.type, owned: !!(v && g.mp.owned.get(v.netId) === v) }; });
      await step(1);
      const a2 = await A.evaluate((nid) => { const g = VH.game; const v = g.mp.puppets.vehicles.get(nid); return { puppet: !!v, owner: v && v.puppet.owner, mine: g.mp.owned.has(nid) }; }, a1.nid);
      record('36. a jet ski A rode and left: B swims up ("Climb aboard"), F, A\'s game hands it over, B is aboard (the same nid), A sees B\'s puppet', !!(a1.nid && !a1.inV && b0 && /Climb aboard/.test(b0.prompt || '') && b1.inV && b1.nid === a1.nid && b1.owned && a2.puppet && !a2.mine), { a1, b0, b1, a2 });
      await B.evaluate(() => T.hold('moveForward'));
      await step(1);
      await B.evaluate(() => T.release());
      await shot(A, '36-boat-taken-A');
      for (const p of pages) await p.evaluate(() => { const g = VH.game; if (g.player.inVehicle) g.vehicles.exitVehicle(); });
      await step(1);
      // A car: A drives one a few metres and gets out; B walks up to its door and presses F: a player's car is not
      // handed over (only boats are: there is no other way out to the water for B).
      const c = await A.evaluate(() => {
        const g = VH.game;
        const sp = g.layout.spawn;
        const q = g.safeSpotNear(sp.x + 20, sp.z - 10);
        const y = g.world.physics.groundHeight(q.x, q.z, 60);
        const v = g.vehicles.spawn('zephyr', q.x, q.z, q.yaw || 0, { y });
        const px = q.x - (v.hx + 0.9);
        g.player.teleport(px, q.z, 0, g.world.physics.groundHeight(px, q.z, y + 2));
        return { x: q.x, z: q.z };
      });
      await B.evaluate((c) => { const g = VH.game; const x = c.x + 12, z = c.z + 12; g.player.teleport(x, z, 0, g.world.physics.groundHeight(x, z, 60)); }, c);
      await step(0.5);
      await A.evaluate(() => T.press('vehicle'));
      for (let k = 0; k < 40 && !(await A.evaluate(() => VH.game.player.inVehicle)); k++) await step(0.1);
      await A.evaluate(() => T.hold('moveForward'));
      await step(0.6);
      await A.evaluate(() => T.release());
      await step(1.5);
      await A.evaluate(() => T.press('vehicle'));
      await step(2.5);
      const ca = await A.evaluate(() => { const g = VH.game; const v = g.vehicles.lastPlayerCar; if (g.player.inVehicle) g.vehicles.exitVehicle(); const P = g.player; P.teleport(P.pos.x - 6, P.pos.z - 6, 0, g.world.physics.groundHeight(P.pos.x - 6, P.pos.z - 6, P.pos.y + 2)); return { nid: v && v.netId, x: v && v.pos.x, z: v && v.pos.z, yaw: v && v.yaw }; });
      await step(1);
      const cb0 = await B.evaluate((ca) => {
        const g = VH.game;
        const v = g.mp.puppets.vehicles.get(ca.nid);
        if (!v) return null;
        const x = v.pos.x + Math.cos(v.yaw) * (v.hx + 0.8), z = v.pos.z - Math.sin(v.yaw) * (v.hx + 0.8);
        g.player.teleport(x, z, 0, g.world.physics.groundHeight(x, z, v.pos.y + 2));
        g.advance(0.2);
        g._vehiclePrompt();
        return { prompt: g.hud.carPrompt.classList.contains('visible') ? g.hud.carPromptLabel.textContent : null };
      }, ca);
      await B.evaluate(() => T.press('vehicle'));
      for (let k = 0; k < 50 && !(await B.evaluate(() => VH.game.player.inVehicle)); k++) await step(0.1);
      const cb1 = await B.evaluate(() => { const g = VH.game; const v = g.player.vehicle; return { inV: g.player.inVehicle, nid: v && v.netId }; });
      record('36. ... but a car A drove and left stays A\'s: B walks up, F, "Can\'t get in"', !!(ca.nid && cb0 && !cb1.inV), { ca, cb0, cb1 });
      for (const p of pages) await p.evaluate(() => { const g = VH.game; if (g.player.inVehicle) g.vehicles.exitVehicle(); });
      await step(1);
    } else record('36. a boat another player left: a moored jet ski at the harbour', false, 'no spot');
  }

  // ---------------------------------------------------------------- 37. a boat whose owner is far away (BOATS-FIX)
  if (want(37)) {
    // The owner's game judged "beside it" by its last sight of the asker, stale beyond the 400 m interest range, and a
    // boat its owner had already let go (its 'vg' heard only near the owner) still said "Climb aboard". Both said
    // "Can't get in". Then a lift from the water, with a gun in hand (boats can't be jacked): the rider is seen
    // aboard on their own screen too.
    const out = async () => { for (const p of pages) await p.evaluate(() => { const g = VH.game; if (g.player.inVehicle) g.vehicles.exitVehicle(); g.police.reset(); g.player.health = 100; }); };
    await out();
    // A rides a moored jet ski at Paloma Harbour out, over the side; returns its nid and where it lies.
    const ride = async (skip) => {
      const ga = await A.evaluate((skip) => {
        const g = VH.game;
        const s = g.marinas.spots.filter((q) => q.type === 'riptide' && q.stern && q.v && !q.v.removed && !q.v.driver && !q.v.puppet)[skip];
        if (!s) return null;
        const v = s.v;
        const x = v.pos.x - Math.sin(v.yaw) * (v.hz + 1.2), z = v.pos.z - Math.cos(v.yaw) * (v.hz + 1.2);
        g.player.teleport(x, z, v.yaw, g.world.physics.groundHeight(x, z, 2));
        return { x: v.pos.x, z: v.pos.z };
      }, skip);
      if (!ga) return null;
      await step(1);
      await A.evaluate(() => T.press('vehicle'));
      for (let k = 0; k < 40 && !(await A.evaluate(() => VH.game.player.inVehicle)); k++) await step(0.1);
      await A.evaluate(() => T.hold('moveForward'));
      await step(1.5);
      await A.evaluate(() => T.release());
      await step(2);
      await A.evaluate(() => T.press('vehicle'));
      await step(3);
      return A.evaluate(() => { const g = VH.game; const v = g.vehicles.lastPlayerCar; return { inV: g.player.inVehicle, nid: v && v.netId, x: v && +v.pos.x.toFixed(1), z: v && +v.pos.z.toFixed(1) }; });
    };
    // A goes about d metres off (on land, to the north-east).
    const away = (d, c) => A.evaluate(([d, c]) => { const g = VH.game; const q = g.safeSpotNear(c.x + d * 0.6, c.z + d * 0.8); g.player.teleport(q.x, q.z, 0, g.world.physics.groundHeight(q.x, q.z, 60)); }, [d, c]);
    // B into the water beside the boat as B's game has it, then F (from the water); aboard?
    const swimF = async (P, nid) => {
      const b0 = await P.evaluate((nid) => {
        const g = VH.game;
        const v = g.mp.puppets.vehicles.get(nid);
        if (!v) return null;
        const P = g.player;
        if (P.inVehicle) g.vehicles.exitVehicle();
        const x = v.pos.x + Math.cos(v.yaw) * (v.hx + 1.0), z = v.pos.z - Math.sin(v.yaw) * (v.hx + 1.0);
        const wy = VH.Water.surface(x, z);
        P.teleport(x, z, 0, wy);
        P.pos.y = wy - 1.34;
        P.swim.enter('wade');
        g.advance(0.3);
        const pr = P.swim.prompt();
        return { prompt: pr && pr.text, at: [+v.pos.x.toFixed(1), +v.pos.z.toFixed(1)], d: +Math.hypot(v.pos.x - P.pos.x, v.pos.z - P.pos.z).toFixed(2) };
      }, nid);
      await step(2); // (time for the owner to hear where the asker is now: the server's map blips come once a second)
      await P.evaluate(() => {
        const h = VH.game.hud;
        if (!h._t37) { const t = (h._t37 = h.showToast.bind(h)); h.showToast = (m, ...r) => { (window.__t37 || (window.__t37 = [])).push(m); return t(m, ...r); }; }
        window.__t37 = [];
        T.press('vehicle');
      });
      for (let k = 0; k < 50 && !(await P.evaluate(() => VH.game.player.inVehicle)); k++) await step(0.1);
      const b1 = await P.evaluate(() => { const g = VH.game; const v = g.player.vehicle; return { inV: g.player.inVehicle, nid: v && v.netId, owned: !!(v && g.mp.owned.get(v.netId) === v), passengerOf: g.player.passengerOf, toasts: (window.__t37 || []).slice(-2) }; });
      return { b0, b1 };
    };
    // a) A keeps it (B is near it), but A is 900 m away: its last sight of B is from the quay.
    await B.evaluate(() => { const g = VH.game; const x = 790, z = 640; g.player.teleport(x, z, 0, g.world.physics.groundHeight(x, z, 2)); });
    await step(1);
    const a1 = await ride(0);
    if (a1 && a1.nid) {
      await away(900, a1);
      await step(6);
      const aHas = await A.evaluate((nid) => { const v = VH.game.mp.owned.get(nid); return !!(v && !v.removed); }, a1.nid);
      const r = await swimF(B, a1.nid);
      record('37a. A 900 m from the jet ski A left (still A\'s): B swims up ("Climb aboard"), F, aboard under the same nid', !!(aHas && r.b0 && /Climb aboard/.test(r.b0.prompt || '') && r.b1.inV && r.b1.nid === a1.nid && r.b1.owned), { a1, aHas, ...r });
    } else record('37a. a jet ski A left, A far away', false, { a1 });
    await out();
    // b) A ghost: B far off while A rides another one out and leaves it, then goes far away: A's game lets it go.
    await B.evaluate(() => { const g = VH.game; const sp = g.layout.spawn; const q = g.safeSpotNear(sp.x + 3, sp.z + 3); g.player.teleport(q.x, q.z, 0, q.y); });
    await step(1);
    const a2 = await ride(1);
    if (a2 && a2.nid) {
      await away(900, a2);
      let gone = false;
      for (let k = 0; k < 20 && !gone; k++) {
        await step(1);
        gone = await A.evaluate((nid) => !VH.game.mp.owned.has(nid), a2.nid);
      }
      const dbg = await A.evaluate((nid) => { const g = VH.game, S = g.mp, v = S.owned.get(nid); if (!v) return null; const me = g.player.pos; return { dMe: Math.round(Math.hypot(v.pos.x - me.x, v.pos.z - me.z)), near: Math.round(S._nearestOther(v.pos.x, v.pos.z)), seen: S.seenByAnyone(v.pos.x, v.pos.y + 1, v.pos.z, 4), last: v === S._lastCar, me: [Math.round(me.x), Math.round(me.z)] }; }, a2.nid);
      const ghost = await B.evaluate((nid) => { const v = VH.game.mp.puppets.vehicles.get(nid); return v ? [+v.pos.x.toFixed(1), +v.pos.z.toFixed(1)] : null; }, a2.nid);
      const r = await swimF(B, a2.nid);
      // A comes back: B's boat is on A's screen, B's.
      await B.evaluate(() => T.hold('moveForward'));
      await step(1);
      await B.evaluate(() => T.release());
      await A.evaluate((c) => { const g = VH.game; const x = 790, z = c.z + 20; g.player.teleport(x, z, 0, g.world.physics.groundHeight(x, z, 2)); }, a2);
      await step(4);
      const seen = await A.evaluate((nid) => { const g = VH.game; const v = g.mp.puppets.vehicles.get(nid); return v ? { owner: v.puppet.owner, type: v.type, at: [+v.pos.x.toFixed(1), +v.pos.z.toFixed(1)] } : null; }, a2.nid);
      const bId = await B.evaluate(() => VH.game.mp.id);
      const dbg2 = { B: await B.evaluate((nid) => { const S = VH.game.mp, v = S.owned.get(nid); return { owned: !!v, pend: S.pendingD.has(nid), D: S.descriptors.get(nid), at: v && [Math.round(v.pos.x), Math.round(v.pos.z)], inV: VH.game.player.vehicle === v }; }, a2.nid),
        A: await A.evaluate((nid) => { const g = VH.game, S = g.mp; return { D: S.descriptors.get(nid), me: [Math.round(g.player.pos.x), Math.round(g.player.pos.z)], keys: [...S.puppets.vehicles.keys()].slice(0, 12), ownedA: S.owned.has(nid), list: g.vehicles.list.filter((v) => v.netId === nid || (v.puppet && v.puppet.nid === nid)).length }; }, a2.nid) };
      record('37b. a jet ski A had let go (B far off then): B finds it, "Climb aboard", F, aboard; A comes back and sees it as B\'s', !!(gone && ghost && r.b0 && /Climb aboard/.test(r.b0.prompt || '') && r.b1.inV && r.b1.owned && seen && seen.owner === bId && seen.type === 'riptide'), { a2, gone, dbg, ghost, ...r, seen, bId, dbg2 });
      // c) B at its helm, stopped; A (a pistol in hand) swims up: "Ask for a lift", F, riding along, and on A's own
      // screen A sits in it.
      for (let k = 0; k < 30 && (await B.evaluate(() => { const v = VH.game.player.vehicle; return !!v && v.speed > 0.3; })); k++) await step(0.5);
      const wA = await A.evaluate(() => { const g = VH.game; const C = g.combat; if (!C.has('pistol')) C.giveWeapon('pistol', 60, true); C.select('pistol'); return C.weapon && C.weapon.id; });
      const bs = await B.evaluate(() => { const v = VH.game.player.vehicle; return v ? +v.speed.toFixed(2) : null; });
      const c = await swimF(A, a2.nid);
      await step(1);
      const vis = await A.evaluate(() => { const g = VH.game; g.renderOnce(); return g.player.model.root.visible; });
      if (c.b1.passengerOf) await shot(A, '37-riding-along-A');
      record('37c. a gun in hand, A swims up to B\'s stopped jet ski: "Ask for a lift", F, riding with B, seen aboard on A\'s own screen', !!(r.b1.inV && /Ask for a lift/.test((c.b0 && c.b0.prompt) || '') && c.b1.passengerOf && vis), { wA, bs, ...c, vis });
    } else record('37b. a second jet ski A rides and leaves', false, { a2 });
    await out();
    await step(1);
  }

  // Back to Civic Plaza for the rest, out of any car, wanted level and wounds cleared (the fort's soldiers shoot).
  if (want(5) || want(6) || want(10) || want(36) || want(37)) {
    for (const [p, k] of [[A, 0], [B, 1]]) {
      await p.evaluate((k) => {
        const g = VH.game;
        if (g.player.inVehicle) g.vehicles.exitVehicle();
        const sp = g.layout.spawn;
        const q = g.safeSpotNear(sp.x + 6 + k * 3, sp.z + 4);
        g.player.teleport(q.x, q.z, 0, q.y);
        g.police.reset();
        g.player.health = 100;
      }, k);
    }
    await step(2);
  }

  // ---------------------------------------------------------------- 6. collisions
  if (want(6)) {
    // B parks a car; A drives into it: A bounces off, B's car doesn't move on A (a puppet is kinematic).
    const setup = await B.evaluate(() => {
      const g = VH.game;
      if (g.player.inVehicle) g.vehicles.exitVehicle();
      const x = g.player.pos.x;
      const z = g.player.pos.z;
      const T = VH.CarModels.TYPES;
      const list = Array.isArray(T) ? T : Object.values(T);
      const type = list.find((t) => !t.kind || t.kind === 'car').id;
      const v = g.vehicles.spawn(type, x + 4, z, Math.PI / 2, { y: g.world.physics.groundHeight(x + 4, z, g.player.pos.y + 2) });
      g.player.teleport(x + 4, z - 2.5, 0, g.player.pos.y);
      return { type, x: x + 4, z };
    });
    await step(0.5);
    await B.evaluate(() => T.press('vehicle'));
    await step(3);
    const bnid = await B.evaluate(() => VH.game.player.vehicle && VH.game.player.vehicle.netId);
    await A.evaluate(({ s }) => {
      const g = VH.game;
      if (g.player.inVehicle) g.vehicles.exitVehicle();
      const x = s.x;
      const z = s.z - 14;
      const T = VH.CarModels.TYPES;
      const list = Array.isArray(T) ? T : Object.values(T);
      const v = g.vehicles.spawn(s.type, x, z, 0, { y: g.world.physics.groundHeight(x, z, 40) });
      g.player.teleport(x - 2.4, z, 0, g.world.physics.groundHeight(x - 2.4, z, 40));
    }, { s: setup });
    await step(0.5);
    await A.evaluate(() => T.press('vehicle'));
    await step(3);
    const pre = await A.evaluate((nid) => { const v = VH.game.mp.puppets.vehicles.get(nid); return v ? [v.pos.x, v.pos.z, v.health] : null; }, bnid);
    await A.evaluate(() => T.hold('moveForward'));
    let minGap = 99;
    for (let k = 0; k < 30; k++) {
      await step(0.1);
      const g = await A.evaluate((nid) => { const a = VH.game.player.vehicle; const b = VH.game.mp.puppets.vehicles.get(nid); return a && b ? Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) : 99; }, bnid);
      minGap = Math.min(minGap, g);
    }
    await A.evaluate(() => T.release());
    await step(1);
    const post = await A.evaluate((nid) => { const v = VH.game.mp.puppets.vehicles.get(nid); return v ? [v.pos.x, v.pos.z, v.health] : null; }, bnid);
    const own = await B.evaluate(() => { const v = VH.game.player.vehicle; return v ? [v.pos.x, v.pos.z, v.health] : null; });
    record("6. A's car can't pass through B's car (closest centres apart ≥ 1.5 m)", minGap >= 1.5, { minGap: +minGap.toFixed(2) });
    // B's own game moves and damages its own car (the owner applies the hit); on A the puppet just follows B's stream.
    record("6. on A, B's car (a puppet) is where B's game has it, with B's health", post && own && Math.hypot(own[0] - post[0], own[1] - post[1]) < 0.5 && Math.abs(post[2] - own[2]) <= 10, { pre, post, onB: own });
    await shot(A, '6-ram-A-1280');
    for (const p of pages) await p.evaluate(() => { if (VH.game.player.inVehicle) T.press('vehicle'); });
    await step(2);
  }

  // ---------------------------------------------------------------- 7. clock and weather
  if (want(7)) {
    const h = await Promise.all(pages.map((p) => p.evaluate(() => VH.game.environment.hours)));
    const dh = Math.min(Math.abs(h[0] - h[1]), 24 - Math.abs(h[0] - h[1]));
    record('7. the hours agree across pages (within 0.02 h)', dh < 0.02, { h });
    // A pauses: its clock still runs (real frames through _update).
    await A.evaluate(() => VH.game.pause());
    const h0 = await A.evaluate(() => VH.game.environment.hours);
    await frames(2, [A]);
    const h1 = await A.evaluate(() => VH.game.environment.hours);
    record('7. paused on A, the hours keep rising', h1 > h0 || h1 < h0 - 20, { h0, h1, state: await A.evaluate(() => VH.game.state) });
    await A.evaluate(() => VH.game.resume());
    if (ADMIN) {
      await A.evaluate(() => VH.game.mp.net._send({ t: 'admin', op: 'weather', s: 'rain', blend: 0 }));
      await step(1.2);
      const w = await Promise.all(pages.map((p) => p.evaluate(() => VH.game.weather.state)));
      record("7. the server's rain on both pages within 1 s", w.every((s) => s === 'rain'), w);
      // Photo mode: a storm while A has the panel open; closing it brings the server's weather back.
      const ph = await A.evaluate(() => { const g = VH.game; if (!g.openPhoto && !g.photo) return false; g.pause(); g.openPhoto(); return g.state; });
      await A.evaluate(() => VH.game.mp.net._send({ t: 'admin', op: 'weather', s: 'storm', blend: 0 }));
      await frames(0.6, [A]);
      await A.evaluate(() => { const g = VH.game; if (g.closePhoto) g.closePhoto(); g.resume(); });
      await step(1);
      const w2 = await A.evaluate(() => VH.game.weather.state);
      record('7. photo mode → storm → closed: A shows the storm', w2 === 'storm', { photo: ph, w2 });
    }
    const ad = await A.evaluate(() => { const g = VH.game; const t0 = g.environment.hours; g.settings.set('gameplay.alwaysDay', true); if (g.applySettings) g.applySettings(); g.toggleDaytime(); g.advance(0.2); const t1 = g.environment.hours; g.settings.set('gameplay.alwaysDay', false); return { t0, t1, running: g.environment.clockRunning }; });
    record('7. Always daytime and the daytime toggle change nothing online', Math.abs(ad.t1 - ad.t0) < 0.05 && !ad.running, ad);
  }

  // ---------------------------------------------------------------- 8. chat
  const say = async (p, text) => {
    await p.evaluate(() => T.press('daytime'));
    await p.evaluate(() => VH.game.advance(0.05));
    await p.keyboard.type(text, { delay: 5 });
    await p.keyboard.press('Enter');
    await step(0.3);
  };
  if (want(8)) {
    await say(A, 'hello from Ava');
    await step(0.5);
    let fb = await B.evaluate(() => window.__feed.join(' | '));
    record('8. A presses T, types, Enter → "Ava: hello from Ava" on B', /Ava: hello from Ava/.test(fb), fb.slice(-200));
    await step(1.2);
    await say(A, 'that is sh1t');
    await step(1.2);
    await say(A, 'visit www.example.com or call 07700 900123');
    await step(0.6);
    fb = await B.evaluate(() => window.__feed.slice(-2).join(' | '));
    record('8. a disguised swear, a link and a phone number are starred', /s\*\*\*/.test(fb) && !/example\.com/.test(fb) && !/900123/.test(fb) && !/sh1t/.test(fb), fb);
    await step(1.5);
    for (const t of ['one', 'two', 'three', 'four', 'five']) await say(A, 'flood ' + t);
    await step(0.8);
    const fa = await A.evaluate(() => window.__feed.slice(-4).join(' | '));
    fb = await B.evaluate(() => window.__feed.slice(-6).join(' | '));
    record('8. 5 lines in about a second: not all get through, and A is told to slow down', !/flood five/.test(fb) && /slow|wait|fast/i.test(fa), { A: fa, B: fb });
    // Esc in the chat box closes the box, not into the pause menu.
    await A.evaluate(() => T.press('daytime'));
    await A.evaluate(() => VH.game.advance(0.05));
    const open = await A.evaluate(() => VH.game.mp.chatOpen);
    await A.keyboard.press('Escape');
    await frames(0.2, [A]);
    const st = await A.evaluate(() => ({ chat: VH.game.mp.chatOpen, state: VH.game.state }));
    record('8. Esc in the chat box closes it and does not pause', open && !st.chat && st.state === 'playing', st);
    // B mutes A: A's next line is not shown on B.
    await B.evaluate(() => { const g = VH.game; const r = [...g.mp.puppets.players.values()].find((r) => r.name === 'Ava'); g.mp.toggleMute(r.id); });
    await step(3);
    await say(A, 'can you hear me');
    await step(0.6);
    fb = await B.evaluate(() => window.__feed.slice(-3).join(' | '));
    record("8. muted on B: A's next line absent on B", !/can you hear me/.test(fb), fb);
    await B.evaluate(() => VH.game.mp.muted.clear());
    // B turns Chat off: no player lines.
    await B.evaluate(() => { const s = VH.game.mp; s.prefs.chat = false; VH.MPProfile.setPrefs ? VH.MPProfile.setPrefs(s.prefs) : null; });
    await step(1.5);
    await say(A, 'chat off test');
    await step(0.6);
    fb = await B.evaluate(() => window.__feed.slice(-3).join(' | '));
    record('8. Chat off on B: no player lines', !/chat off test/.test(fb), fb);
    await B.evaluate(() => { const s = VH.game.mp; s.prefs.chat = true; });
    await shot(B, '8-chat-B-800');
  }

  // ---------------------------------------------------------------- 9. the list
  if (want(9)) {
    await B.keyboard.down('KeyL');
    await step(0.5, [B]);
    const txt = await B.evaluate(() => { const l = document.querySelector('.mp-list'); return l && l.classList.contains('show') ? l.innerText : ''; });
    await shot(B, '9-list-B-800');
    await B.keyboard.up('KeyL');
    await step(0.3, [B]);
    record('9. holding L on B lists Ava and Bea (you)', /Ava/.test(txt) && /Bea \(you\)/.test(txt), txt.replace(/\n/g, ' / '));
  }

  // ---------------------------------------------------------------- 10. the pause rule
  if (want(10)) {
    await A.evaluate(() => VH.game.pause());
    const bBefore = await remote(A, 'Bea');
    await B.evaluate(() => T.hold('moveForward'));
    for (let k = 0; k < 15; k++) {
      const t0 = Date.now();
      await A.evaluate(() => { VH.game._update(0.1); });
      await B.evaluate(() => VH.game.advance(0.1));
      const left = 100 - (Date.now() - t0);
      if (left > 0) await sleep(left);
    }
    await B.evaluate(() => T.release());
    const bAfter = await remote(A, 'Bea');
    const aOnB = await remote(B, 'Ava');
    record("10. behind A's pause menu, B keeps moving on A", bBefore && bAfter && Math.hypot(bAfter.x - bBefore.x, bAfter.z - bBefore.z) > 2, { before: bBefore && [bBefore.x, bBefore.z], after: bAfter && [bAfter.x, bAfter.z] });
    record('10. B sees A as away (paused)', aOnB && !!(aOnB.flags & 64), aOnB && aOnB.flags);
    // Held hands: W held behind the pause menu moves nothing.
    const p0 = await A.evaluate(() => T.pos());
    await A.evaluate(() => T.hold('moveForward'));
    await frames(1, [A]);
    await A.evaluate(() => T.release());
    const p1 = await A.evaluate(() => T.pos());
    record('10. paused, W held for 1 s: A stays put', Math.hypot(p1[0] - p0[0], p1[2] - p0[2]) < 0.05, { p0, p1 });
    await A.evaluate(() => VH.game.resume());
    await frames(0.3, [A]);
    // The map open: the world carries on too.
    await A.evaluate(() => T.press('map'));
    await frames(0.3, [A]);
    const mapOpen = await A.evaluate(() => !!(VH.game.minimap && VH.game.minimap.isFullOpen));
    const m0 = await remote(A, 'Bea');
    await B.evaluate(() => T.hold('moveBack'));
    for (let k = 0; k < 12; k++) {
      const t0 = Date.now();
      await A.evaluate(() => { VH.game._update(0.1); });
      await B.evaluate(() => VH.game.advance(0.1));
      const left = 100 - (Date.now() - t0);
      if (left > 0) await sleep(left);
    }
    await B.evaluate(() => T.release());
    const m1 = await remote(A, 'Bea');
    record('10. with the map open on A, B keeps moving on A', mapOpen && m0 && m1 && Math.hypot(m1.x - m0.x, m1.z - m0.z) > 2, { mapOpen, m0: m0 && [m0.x, m0.z], m1: m1 && [m1.x, m1.z] });
    await A.evaluate(() => T.press('map'));
    await frames(0.3, [A]);
    await A.evaluate(() => { const g = VH.game; if (g.minimap && g.minimap.isFullOpen && g.minimap.closeFull) g.minimap.closeFull(); });
  }

  // ================================================================ stage 2: shared streets (§10.3 "Stage 2 adds")
  // Checks 16–26. Each page reports its street life with S2.ents(): [nid, kind, mine, x, y, z, state, owner].
  if ([16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26].some(want)) {
    const helpers = () => {
      window.S2 = {
        ents(cx, cz, R) {
          const W = VH.game.mp.world;
          const out = [];
          for (const e of W.ents.values()) {
            const o = e.obj;
            if (o.removed) continue;
            const d = Math.hypot(o.pos.x - cx, o.pos.z - cz);
            if (d > R) continue;
            const st = e.kind === 'a' ? (o.dead ? 'dead' : o.state) : o.wrecked ? 'wreck' : 'ok';
            out.push([e.nid, e.kind, e.mine ? 1 : 0, +o.pos.x.toFixed(2), +o.pos.y.toFixed(2), +o.pos.z.toFixed(2), st, e.owner, +(o.speed || 0).toFixed(2)]);
          }
          return out;
        },
        snap() {
          const W = VH.game.mp.world;
          return Object.assign(W.snapshot(), { stats: VH.game.mp.net.stats, cellsList: [...W.cells], orphanLog: W.orphanLog });
        },
        // The server's own table (TEST admin 'info'): [nid, owner, cell, kind, po] for the given nids.
        info(nids) {
          const n = VH.game.mp.net;
          return new Promise((res) => {
            const on = (ev) => {
              let m = null;
              try { m = JSON.parse(ev.data); } catch (e) {}
              if (!m || m.t !== 'info') return;
              n.ws.removeEventListener('message', on);
              const want = new Set(nids);
              res({ cells: m.cells.length, ents: m.ents.filter((x) => want.has(x[0])), missing: nids.filter((id) => !m.ents.some((x) => x[0] === id)) });
            };
            n.ws.addEventListener('message', on);
            n._send({ t: 'admin', op: 'info' });
            setTimeout(() => res(null), 2000);
          });
        },
        // Duplicates: two walkers (or two cars) of different nids nearly on top of each other.
        dups(cx, cz, R) {
          const g = VH.game;
          const L = [];
          for (const a of g.crowd.agents) if (!a.removed && !a.hidden && Math.hypot(a.pos.x - cx, a.pos.z - cz) < R) L.push(['a', a.pos.x, a.pos.z, a.netId || 0]);
          for (const v of g.vehicles.list) if (!v.removed && Math.hypot(v.pos.x - cx, v.pos.z - cz) < R) L.push(['c', v.pos.x, v.pos.z, v.netId || 0]);
          let n = 0;
          window.__dups = [];
          for (let i = 0; i < L.length; i++) {
            for (let k = i + 1; k < L.length; k++) {
              if (L[i][0] === L[k][0] && Math.hypot(L[i][1] - L[k][1], L[i][2] - L[k][2]) < (L[i][0] === 'a' ? 0.25 : 1.2)) {
                n++;
                window.__dups.push([L[i][0], L[i][3], L[k][3], +L[i][1].toFixed(1), +L[i][2].toFixed(1)]);
              }
            }
          }
          return n;
        },
      };
    };
    for (const p of pages) await p.evaluate(helpers);
    for (const p of pages) await p.evaluate(() => { const h = VH.game.hud; const t = h.showToast.bind(h); window.__toasts = []; h.showToast = (m, ...r) => { window.__toasts.push(m); return t(m, ...r); }; });
    // Both playing (a page can be left in the pause menu by the checks before: online it doesn't stop the
    // world, but it holds the keys), each on foot.
    const playing = () => Promise.all(pages.map((p) => p.evaluate(() => { const g = VH.game; if (g.state === 'paused') g.resume(); if (g.minimap && g.minimap.isFullOpen && g.toggleMap) g.toggleMap(); return g.state; })));
    await playing();
    // Where they were: the later checks (11, 12, 14) run there, as before stage 2.
    const home = await Promise.all(pages.map((p) => p.evaluate(() => T.pos())));
    // Back to the street: both on foot, A on a pavement downtown, B 30 m along it.
    for (const p of pages) await p.evaluate(() => { const g = VH.game; if (g.player.inVehicle) g.vehicles.exitVehicle(); g.player.respawn && g.player.state !== 'ground' && g.player.respawn(); });
    const spot = await A.evaluate(() => {
      const g = VH.game;
      const lp = g.vehicles.net.nearestLane(40, 60, 0, 300);
      const s = Math.sin(lp.heading);
      const c = Math.cos(lp.heading);
      // On the pavement: half the road's width and a bit from its middle.
      const off = lp.road.width / 2 + 2.2;
      const x = lp.road.axis === 'z' ? lp.road.coord + off : lp.x;
      const z = lp.road.axis === 'z' ? lp.z : lp.road.coord + off;
      return { x, z, s, c };
    });
    const place = (p, dx) => p.evaluate((q) => {
      const g = VH.game;
      const x = q.x + q.s * q.dx;
      const z = q.z + q.c * q.dx;
      g.player.teleport(x, z, 0, g.world.physics.groundHeight(x, z, 60));
      g.cameraRig.yaw = Math.atan2(q.s, q.c);
    }, Object.assign({ dx }, spot));
    await place(A, 0);
    await place(B, 30);
    await step(8); // the street fills round them; the server hands out the cells
    // Check 24 counts the orphans of stage 2 only: the stage-1 checks run one page for seconds while the
    // other stands still (7's pause, 10), so a page whose cells moved meanwhile rightly lets its puppets go then.
    for (const p of pages) await p.evaluate(() => { const W = VH.game.mp.world; VH.game.mp.net.stats.orphans = 0; W.orphanLog.length = 0; });
    const mid = { x: spot.x + spot.s * 15, z: spot.z + spot.c * 15 };
    const compare = async () => {
      const ea = await A.evaluate((m) => S2.ents(m.x, m.z, 110), mid);
      const eb = await B.evaluate((m) => S2.ents(m.x, m.z, 110), mid);
      const ma = new Map(ea.map((e) => [e[0], e]));
      const mb = new Map(eb.map((e) => [e[0], e]));
      // Within 90 m of the middle: every nid on one page is on the other (a little slack at the edge).
      const inner = (e) => Math.hypot(e[3] - mid.x, e[5] - mid.z) < 90;
      const missingOnB = ea.filter((e) => inner(e) && !mb.has(e[0])).map((e) => e[0]);
      const missingOnA = eb.filter((e) => inner(e) && !ma.has(e[0])).map((e) => e[0]);
      const bothOwn = ea.filter((e) => e[2] && mb.has(e[0]) && mb.get(e[0])[2]).length;
      const noOwner = ea.filter((e) => !e[2] && mb.has(e[0]) && !mb.get(e[0])[2]).length;
      let far = 0;
      let worst = 0;
      for (const e of ea) {
        const o = mb.get(e[0]);
        if (!o) continue;
        const d = Math.hypot(e[3] - o[3], e[5] - o[5]);
        const slack = 1 + Math.max(e[8], o[8]) * 0.2; // (the puppet is drawn ~120 ms behind its owner)
        worst = Math.max(worst, d - slack + 1);
        if (d > slack) far++;
      }
      return { na: ea.length, nb: eb.length, walkersA: ea.filter((e) => e[1] === 'a').length, carsA: ea.filter((e) => e[1] === 'c').length, missingOnB, missingOnA, bothOwn, noOwner, far, worst: +worst.toFixed(2) };
    };

    // 16. The same street life on both pages.
    if (want(16)) {
      const c = await compare();
      const dA = await A.evaluate((m) => S2.dups(m.x, m.z, 110), mid);
      const dB = await B.evaluate((m) => S2.dups(m.x, m.z, 110), mid);
      record('16. stage 2: the walkers and traffic within 90 m are the same nids on both pages (some of each)', c.walkersA >= 5 && c.carsA >= 1 && c.missingOnB.length === 0 && c.missingOnA.length === 0, c);
      record('16. stage 2: each one has exactly one owner, and the puppet stands where the owner has it (within 1 m, time-aligned)', c.bothOwn === 0 && c.noOwner === 0 && c.far === 0, c);
      record('16. stage 2: nothing doubled (no two people or cars on top of each other) on either page', dA === 0 && dB === 0, { dA, dB });
      await shot(A, '16-street-A-1280');
      await shot(B, '16-street-B-800');
    }

    // 17. B shoots a walker A owns (the hit goes to A); A's game knocks one down: B sees the same one go down.
    // (The owner is whichever page owns the street round the middle now: a page busy for more than 3 s
    // hands its cells on, server/room.mjs isAwake.)
    const streetOwner = async () => {
      const n = await Promise.all(pages.map((p) => p.evaluate((m) => { let k = 0; for (const e of VH.game.mp.world.ents.values()) if (e.mine && Math.hypot(e.obj.pos.x - m.x, e.obj.pos.z - m.z) < 90) k++; return k; }, mid)));
      return n[1] > n[0] ? [B, A] : [A, B];
    };
    if (want(17)) {
      const [O, N] = await streetOwner();
      const pick = await O.evaluate((m) => {
        const W = VH.game.mp.world;
        const out = [];
        for (const e of W.ents.values()) if (e.mine && e.kind === 'a' && !e.obj.dead && e.obj.state !== 'down' && !e.po && Math.hypot(e.obj.pos.x - m.x, e.obj.pos.z - m.z) < 90) out.push(e.nid);
        return out.slice(0, 2);
      }, mid);
      let res = { pick };
      if (pick.length >= 2) {
        await step(0.5);
        // B: as combat.js does for a bullet (source 'player').
        const shotB = await N.evaluate((nid) => { const e = VH.game.mp.world.ents.get(nid); if (!e || e.mine) return 'not a puppet here'; e.obj.damage(500, 'player', 'bullet', { x: e.obj.pos.x, y: e.obj.pos.y + 1.4, z: e.obj.pos.z, dx: 1, dy: 0, dz: 0, head: false }); return 'ok'; }, pick[0]);
        // A: its own walker knocked flying (what a car does in crowd._carCheck).
        await O.evaluate((nid) => { const e = VH.game.mp.world.ents.get(nid); e.obj.knock(6, 3, 0, 400, 'remote'); }, pick[1]);
        let t = 0;
        let s = null;
        for (; t < 30; t++) {
          await step(0.1);
          s = await N.evaluate((n) => n.map((nid) => { const e = VH.game.mp.world.ents.get(nid); return e ? (e.obj.dead ? 'dead' : e.obj.state) : 'missing'; }), pick);
          if (s[0] === 'dead' && (s[1] === 'dead' || s[1] === 'down')) break;
        }
        const a = await O.evaluate((n) => n.map((nid) => { const e = VH.game.mp.world.ents.get(nid); return e ? (e.obj.dead ? 'dead' : e.obj.state) : 'missing'; }), pick);
        res = { pick, shotB, onA: a, onB: s, seconds: +(t / 10).toFixed(1) };
      }
      record('17. stage 2: B shoots A\'s walker → dead on A and on B; A knocks one down → down on B within 1 s', res.onA && res.onA[0] === 'dead' && res.onB[0] === 'dead' && res.onB[1] !== 'walk' && res.onB[1] !== 'flee' && res.seconds <= 1.5, res);
    }

    // 18. A car shot to a wreck by B is a wreck on A and B.
    if (want(18)) {
      const [O, N] = await streetOwner();
      const nid = await O.evaluate((m) => {
        for (const e of VH.game.mp.world.ents.values()) if (e.mine && e.kind === 'c' && !e.obj.wrecked && Math.hypot(e.obj.pos.x - m.x, e.obj.pos.z - m.z) < 90) return e.nid;
        return 0;
      }, mid);
      const onB = await N.evaluate((n) => { const e = VH.game.mp.world.ents.get(n); if (!e) return 'missing'; e.obj.damage(1500, 'player', 'bullet'); return e.mine ? 'mine' : 'puppet'; }, nid);
      let w = null;
      for (let k = 0; k < 20; k++) {
        await step(0.1);
        w = await Promise.all([O, N].map((p) => p.evaluate((n) => { const e = VH.game.mp.world.ents.get(n); return e ? !!e.obj.wrecked : null; }, nid)));
        if (w[0] && w[1]) break;
      }
      record('18. stage 2: B shoots A\'s traffic car to a wreck → a wreck on both pages', nid && onB === 'puppet' && w[0] === true && w[1] === true, { nid, onB, wrecked: w });
    }

    // 20. Hand-over: A owns the cells round B; A goes 600 m away; B's view of the 60 m round it never gains or loses one.
    if (want(20)) {
      const posB = await B.evaluate(() => T.pos());
      const before = await B.evaluate((p) => S2.ents(p[0], p[2], 80).map((e) => e[0]), posB);
      const ownersBefore = await A.evaluate(() => S2.snap());
      await A.evaluate((q) => { const g = VH.game; const x = q.x + 600; const z = q.z; g.player.teleport(x, z, 0, g.world.physics.groundHeight(x, z, 80)); }, spot);
      let changes = 0;
      let lost = [];
      let gained = [];
      for (let k = 0; k < 30; k++) {
        await step(0.1);
        const now = await B.evaluate((p) => S2.ents(p[0], p[2], 80).map((e) => [e[0], e[2], e[3], e[5]]), posB);
        const ids = new Set(now.map((e) => e[0]));
        // Lost: gone from B altogether (a car that simply drove out of the 80 m is still there).
        const all = new Set(await B.evaluate(() => [...VH.game.mp.world.ents.values()].filter((e) => !e.obj.removed).map((e) => e.nid)));
        for (const id of before) if (!ids.has(id) && !all.has(id) && !lost.includes(id)) lost.push(id);
        for (const e of now) if (!before.includes(e[0]) && !gained.some((x) => x[0] === e[0])) gained.push([e[0], +Math.hypot(e[2] - posB[0], e[3] - posB[2]).toFixed(1)]);
        if (k === 29) changes = now.length - now.filter((e) => e[1]).length; // (still someone else's)
      }
      const sB = await B.evaluate(() => S2.snap());
      // (A walker may walk out of 80 m during 3 s; new ones only come in at the edge or are spawned 45 m off.)
      record('20. stage 2: hand-over: A leaves → B owns the cells round it and everything in its 80 m view, which loses or gains nothing',
        sB.cells >= 9 && changes === 0 && before.length >= 3 && lost.length <= 1 && gained.every((x) => x[1] >= 44), { cellsA: ownersBefore.cells, cellsB: sB.cells, n: before.length, notB: changes, lost, gained });
      await place(A, 0);
      await step(3);
    }

    // 21. Arriving together: both jump to a fresh street on the same frame → one owner per cell, the right number of people.
    if (want(21)) {
      const far = await A.evaluate(() => {
        const g = VH.game;
        const lp = g.vehicles.net.nearestLane(-700, 700, 0, 400) || g.vehicles.net.nearestLane(600, -600, 0, 400);
        return { x: lp.x + Math.cos(lp.heading) * 7, z: lp.z - Math.sin(lp.heading) * 7 };
      });
      await Promise.all(pages.map((p, i) => p.evaluate((q) => { const g = VH.game; const x = q.x + q.i * 6; g.player.teleport(x, q.z, 0, g.world.physics.groundHeight(x, q.z, 80)); }, Object.assign({ i }, far))));
      await step(7);
      const ea = await A.evaluate((q) => S2.ents(q.x, q.z, 140), far);
      const eb = await B.evaluate((q) => S2.ents(q.x, q.z, 140), far);
      const ca = await A.evaluate(() => S2.snap().cellsList);
      const cb = await B.evaluate(() => S2.snap().cellsList);
      const both = ca.filter((c) => cb.includes(c)).length;
      const ids = ea.map((e) => e[0]);
      const dupIds = ids.length - new Set(ids).size;
      const walkers = ea.filter((e) => e[1] === 'a' && e[7] && Math.hypot(e[3] - far.x, e[5] - far.z) < 140).length;
      const target = await A.evaluate(() => VH.game.crowd.targetCount);
      const dA = await A.evaluate((q) => S2.dups(q.x, q.z, 140), far);
      record('21. stage 2: arriving together → no cell owned twice, no nid twice, the walkers near them the target (not double)',
        both === 0 && dupIds === 0 && dA === 0 && walkers <= Math.ceil(target * 1.3) && walkers >= Math.floor(target * 0.4), { cellsA: ca.length, cellsB: cb.length, both, dupIds, dA, walkers, target, onB: eb.length });
      await place(A, 0);
      await place(B, 30);
      await step(4);
    }

    await playing();
    // 19. A parked car shoved by B's car (B's own game doesn't move it) moves on both pages.
    if (want(19)) {
      // The page that owns the street there keeps the parked car; the other one rams it.
      const ownsMid = await A.evaluate((m) => VH.game.mp.world.owns(m.x, m.z), mid);
      const [O, N] = ownsMid ? [A, B] : [B, A];
      const cands = await O.evaluate((m) => {
        const g = VH.game;
        const L = [];
        for (const v of g.vehicles.list) if (v.role === 'parked' && !v.netId && !v.puppet && v.spot && g.mp.world.owns(v.pos.x, v.pos.z)) L.push({ x: v.pos.x, z: v.pos.z, yaw: v.yaw, type: v.type, d: Math.hypot(v.pos.x - m.x, v.pos.z - m.z) });
        return L.sort((a, b) => a.d - b.d).slice(0, 12);
      }, mid);
      // One the rammer has too (each game streams its own nearest spots), with room behind it for the ram.
      const r = await N.evaluate((L) => {
        const g = VH.game;
        for (const q of L) {
          const here = g.vehicles.list.find((v) => v.type === q.type && Math.hypot(v.pos.x - q.x, v.pos.z - q.z) < 0.4);
          if (!here) continue;
          for (const flip of [0, Math.PI]) {
            const yaw = q.yaw + flip;
            const x = q.x - Math.sin(yaw) * 7;
            const z = q.z - Math.cos(yaw) * 7;
            if (g.vehicles.list.some((v) => v !== here && Math.hypot(v.pos.x - x, v.pos.z - z) < 4)) continue;
            return Object.assign({}, q, { yaw });
          }
        }
        return null;
      }, cands);
      let res = { parked: r };
      if (r) {
        // B in a car of its own, 7 m behind the parked one, rolling into it at 9 m/s.
        await N.evaluate((q) => {
          const g = VH.game;
          const fx = Math.sin(q.yaw);
          const fz = Math.cos(q.yaw);
          const x = q.x - fx * 7;
          const z = q.z - fz * 7;
          g.player.teleport(x + 3, z + 3, 0, g.world.physics.groundHeight(x + 3, z + 3, 60));
          const v = g.vehicles.spawn('halcyon', x, z, q.yaw, {});
          g.vehicles.beginEnter({ v, side: 1, x: v.pos.x + 1, z: v.pos.z });
          window.__ram = v;
        }, r);
        await step(2.5);
        const inB = await N.evaluate(() => VH.game.player.vehicle === window.__ram);
        const statB0 = await N.evaluate((q) => { const g = VH.game; for (const v of g.vehicles.list) if (Math.hypot(v.pos.x - q.x, v.pos.z - q.z) < 0.6 && v !== window.__ram) return { netStatic: !!v.netStatic, role: v.role }; return null; }, r);
        await N.evaluate((q) => { const v = window.__ram; const x = q.x - Math.sin(q.yaw) * 7; const z = q.z - Math.cos(q.yaw) * 7; v.pos.x = x; v.pos.z = z; v.yaw = q.yaw; v.prevPos.copy(v.pos); v.vel.set(Math.sin(q.yaw) * 9, 0, Math.cos(q.yaw) * 9); v.wake(); }, r);
        await step(3);
        const onA = await O.evaluate((q) => { for (const v of VH.game.vehicles.list) if (v.type === q.type && Math.hypot(v.pos.x - q.x, v.pos.z - q.z) < 14 && v.netId) return { moved: +Math.hypot(v.pos.x - q.x, v.pos.z - q.z).toFixed(2), nid: v.netId, x: v.pos.x, z: v.pos.z }; return null; }, r);
        const near = await O.evaluate((q) => VH.game.vehicles.list.filter((v) => Math.hypot(v.pos.x - q.x, v.pos.z - q.z) < 12).map((v) => [v.type, v.netId || 0, v.role, !!v.sleeping, !!v.netStatic, !!v.puppet, +v.pos.x.toFixed(1), +v.pos.z.toFixed(1)]), r);
        const ram = await N.evaluate(() => { const v = window.__ram; return [v.netId, +v.pos.x.toFixed(1), +v.pos.z.toFixed(1), +v.speed.toFixed(1)]; });
        const onB = onA ? await N.evaluate((n) => { const e = VH.game.mp.world.ents.get(n); return e ? { x: e.obj.pos.x, z: e.obj.pos.z, mine: e.mine } : null; }, onA.nid) : null;
        res = { parked: r, inB, statB0, near, ram, onA, onB, apart: onA && onB ? +Math.hypot(onA.x - onB.x, onA.z - onB.z).toFixed(2) : null };
        await N.evaluate(() => { const g = VH.game; if (g.player.inVehicle) g.vehicles.exitVehicle(); });
      }
      res.owner = ownsMid ? 'A' : 'B';
      record('19. stage 2: one page\'s car shoves a parked car in the other\'s cell → it moves on the owner, the rammer sees the same car where the owner has it', res.onA && res.onA.moved > 0.5 && res.onB && res.apart < 1.5, res);
    }

    await playing();
    // 22. A lift on a bike: B rides on the back of A's bike; B's keys don't drive it; F gets B off by a door.
    if (want(22)) {
      await A.evaluate(() => {
        const g = VH.game;
        const p = g.player.pos;
        const T2 = VH.Bikes && VH.Bikes.SPECS ? Object.keys(VH.Bikes.SPECS).find((k) => VH.Bikes.SPECS[k].pil) : null;
        const v = g.vehicles.spawn(T2 || 'kestrel', p.x + 3, p.z, 0, {});
        g.vehicles.beginEnter({ v, side: 1, x: v.pos.x + 1, z: v.pos.z });
        window.__bike = v;
      });
      await step(2.5);
      const bike = await A.evaluate(() => ({ nid: window.__bike.netId, x: window.__bike.pos.x, z: window.__bike.pos.z, yaw: window.__bike.yaw, inA: VH.game.player.vehicle === window.__bike, type: window.__bike.type }));
      await B.evaluate((q) => { const g = VH.game; const x = q.x - Math.cos(q.yaw) * 1.4; const z = q.z + Math.sin(q.yaw) * 1.4; g.player.teleport(x, z, 0, g.world.physics.groundHeight(x, z, 60)); }, bike);
      await step(1);
      await B.evaluate(() => VH.game.combat.select('fists')); // (asking for a lift: a gun in hand would take the bike instead, stage 3)
      await B.evaluate(() => T.press('vehicle'));
      await step(1.5);
      const rideB = await B.evaluate(() => ({ passenger: VH.game.player.passengerOf, inPuppet: !!(VH.game.player.vehicle && VH.game.player.vehicle.puppet), mode: VH.game.mp.P[7] }));
      const seenA = await remote(A, 'Bea');
      const pil = await A.evaluate(() => !!window.__bike.mpPillion);
      await shot(A, '22-pillion-A-1280');
      // B leans on the horn and the lights: nothing happens to A's bike.
      await B.evaluate(() => T.hold(['horn']));
      await step(0.6);
      const hornA = await A.evaluate(() => !!window.__bike.horn);
      await B.evaluate(() => T.release(['horn']));
      await B.evaluate(() => T.press('vehicle'));
      await step(1);
      const outB = await B.evaluate(() => ({ state: VH.game.player.state, passenger: VH.game.player.passengerOf, vehicle: !!VH.game.player.vehicle }));
      const still = await A.evaluate(() => ({ driver: window.__bike.driver, inA: VH.game.player.vehicle === window.__bike }));
      const pupB = await B.evaluate((n) => { const v = VH.game.mp.puppets.vehicles.get(n); return v ? !!v.puppet : null; }, bike.nid);
      record('22. stage 2: a lift: F by A\'s bike → B rides as a passenger (mode 6), shown as A\'s pillion',
        bike.inA && rideB.passenger && rideB.inPuppet && rideB.mode === 6 && seenA && seenA.mode === 6 && pil, { bike, rideB, seenA: seenA && seenA.mode, pil });
      record('22. stage 2: the passenger\'s horn does nothing to A\'s bike; F puts B off, A still riding it, a puppet on B',
        !hornA && outB.state === 'ground' && !outB.passenger && !outB.vehicle && still.driver === 'player' && still.inA && pupB === true, { hornA, outB, still, pupB });
      await A.evaluate(() => { const g = VH.game; if (g.player.inVehicle) g.vehicles.exitVehicle(); });
      await step(1);
    }

    // 23. A hidden tab gives up its cells within a second or so; the map open does not.
    if (want(23)) {
      await place(A, 0);
      await place(B, 30);
      await step(2);
      const c0 = await Promise.all(pages.map((p) => p.evaluate(() => S2.snap().cellsList)));
      const owner = c0[0].length >= c0[1].length ? A : B;
      const other = owner === A ? B : A;
      await owner.evaluate(() => VH.game.toggleMap && VH.game.toggleMap());
      let moved = 0;
      for (let k = 0; k < 15; k++) {
        await frames(0.1, [owner]);
        await step(0.1, [other]);
        const c = await other.evaluate(() => S2.snap().cells);
        if (k === 0) moved = c;
        else if (c !== moved) moved = -1;
      }
      const mapNoChange = moved !== -1;
      await owner.evaluate(() => VH.game.toggleMap && VH.game.toggleMap());
      await frames(0.2, [owner]);
      await owner.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
      const t = Date.now();
      let gained = false;
      for (let k = 0; k < 25 && !gained; k++) {
        await step(0.1);
        const c = await other.evaluate(() => S2.snap().cells);
        gained = c > c0[owner === A ? 1 : 0].length;
      }
      const s = ((Date.now() - t) / 1000).toFixed(1);
      await owner.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
      await step(2);
      record('23. stage 2: the owner opens the map → no cell changes hands; its tab hidden → the other gains its cells within ~1 s',
        mapNoChange && gained && +s <= 2.5, { mapNoChange, gained, s, ownerCells: c0[owner === A ? 0 : 1].length });
    }

    await playing();
    // 25. Run over and car-jack: the other page's car knocks down a walker the owner owns; then it jacks
    // one of the owner's traffic cars with F (the owner hands it over, the jack sequence runs).
    if (want(25)) {
      // (Nobody wanted: a walker A knocked down in 17 may have died on its owner B's game, and its 'cr' made A wanted;
      // then everyone round flees and no walker is out walking here. MP-FIX saw it in 3 full runs.)
      for (const p of pages) await p.evaluate(() => VH.game.police.reset());
      await place(A, 0);
      await place(B, 30);
      await step(2);
      // A walker one page owns near the middle (whichever page has one); the other page runs it over.
      const findWalker = (m) => {
        const g = VH.game;
        let best = null;
        for (const e of g.mp.world.ents.values()) {
          const a = e.obj;
          if (!e.mine || e.kind !== 'a' || e.po || a.dead || a.state !== 'walk') continue;
          const d = Math.hypot(a.pos.x - m.x, a.pos.z - m.z);
          if (d < 70 && (!best || d < best.d)) best = { nid: e.nid, d };
        }
        return best && best.nid;
      };
      let wnid = 0;
      let ownsMid = false;
      for (let k = 0; k < 8 && !wnid; k++) {
        if (k) await step(1); // (the street fills again round them after anyone fled)
        wnid = await A.evaluate(findWalker, mid);
        ownsMid = !!wnid;
        if (!wnid) wnid = await B.evaluate(findWalker, mid);
      }
      let [O, N] = ownsMid ? [A, B] : [B, A];
      // (held where it stands for the test, as someone waiting to cross)
      // (crossing the road: its owner stands it in the middle of the nearest lane with nothing in the way)
      if (wnid) {
        await O.evaluate((n) => {
          const g = VH.game;
          const a = g.mp.world.ents.get(n).obj;
          a.brain = { update(x) { x.moveSpeed = 0; x.speed = 0; } };
          for (let r = 0; r < 200; r += 20) {
            const lp = g.vehicles.net.nearestLane(a.pos.x + r, a.pos.z, undefined, 40);
            if (!lp) continue;
            const back = { x: lp.x - Math.sin(lp.heading) * 9, z: lp.z - Math.cos(lp.heading) * 9 };
            if (g.vehicles.list.some((v) => Math.hypot(v.pos.x - lp.x, v.pos.z - lp.z) < 6 || Math.hypot(v.pos.x - back.x, v.pos.z - back.z) < 6)) continue;
            a.pos.set(lp.x, g.world.physics.groundHeight(lp.x, lp.z, a.pos.y + 2), lp.z);
            a.heading = lp.heading + Math.PI / 2;
            break;
          }
        }, wnid);
        await step(1);
      }
      let run = { wnid };
      if (wnid) {
        await N.evaluate((n) => {
          const g = VH.game;
          const a = g.mp.world.ents.get(n).obj;
          const yaw = a.heading + Math.PI / 2;
          const x = a.pos.x - Math.sin(yaw) * 9;
          const z = a.pos.z - Math.cos(yaw) * 9;
          g.player.teleport(x + 2, z + 2, 0, g.world.physics.groundHeight(x + 2, z + 2, 60));
          const v = g.vehicles.spawn('halcyon', x, z, yaw, {});
          g.vehicles.beginEnter({ v, side: 1, x: v.pos.x + 1, z: v.pos.z });
          g.vehicles._finishEnter(); // (straight in: the getting-in walk is check 5's)
          window.__runner = v;
        }, wnid);
        await step(2.5);
        // Floor it at them (a fresh aim: they kept walking).
        await N.evaluate((n) => {
          const g = VH.game;
          const a = g.mp.world.ents.get(n).obj;
          const v = window.__runner;
          // From a side with nothing solid in the way (a walker on the pavement has a wall on one side).
          let yaw = Math.atan2(a.pos.x - v.pos.x, a.pos.z - v.pos.z);
          for (let k = 0; k < 8; k++) {
            const t = yaw + k * Math.PI / 4;
            const hit = g.world.physics.raycast(a.pos.x, a.pos.y + 0.8, a.pos.z, -Math.sin(t), 0, -Math.cos(t), 10, { flags: VH.COLLIDE.SOLID });
            const gy = g.world.physics.groundHeight(a.pos.x - Math.sin(t) * 8, a.pos.z - Math.cos(t) * 8, a.pos.y + 1.5);
            if (!hit && Math.abs(gy - a.pos.y) < 0.6) {
              yaw = t;
              break;
            }
          }
          const x = a.pos.x - Math.sin(yaw) * 8;
          const z = a.pos.z - Math.cos(yaw) * 8;
          v.pos.x = x;
          v.pos.z = z;
          v.pos.y = g.world.physics.groundHeight(x, z, a.pos.y + 1.5);
          v.yaw = yaw;
          v.prevPos.copy(v.pos);
          v.vel.set(Math.sin(yaw) * 12, 0, Math.cos(yaw) * 12);
          v.wake();
          T.hold('moveForward'); // (foot down)
        }, wnid);
        let s = null;
        const trace = [];
        for (let k = 0; k < 25; k++) {
          await step(0.1);
          s = await N.evaluate((n) => { const e = VH.game.mp.world.ents.get(n); return e ? (e.obj.dead ? 'dead' : e.obj.state) : 'missing'; }, wnid);
          if (k % 3 === 0) {
            const nn = await N.evaluate(() => { const v = window.__runner; return [v.netId, +v.pos.x.toFixed(1), +v.pos.z.toFixed(1), +v.speed.toFixed(1)]; });
            const oo = await O.evaluate((q) => { const g = VH.game; const v = g.mp.puppets.vehicles.get(q[0]); const a = g.mp.world.ents.get(q[1]).obj; return [v ? [+v.pos.x.toFixed(1), +v.pos.z.toFixed(1), +v.speed.toFixed(1), +v.pos.y.toFixed(1)] : null, [+a.pos.x.toFixed(1), +a.pos.z.toFixed(1), +a.pos.y.toFixed(1), a.state]]; }, [nn[0], wnid]);
            trace.push([nn.slice(1), oo]);
          }
          if (s === 'down' || s === 'dead') break;
        }
        // Where they went down on the driver's page, in the car's frame: in front of its middle, not behind it.
        const lz = await N.evaluate((n) => { const e = VH.game.mp.world.ents.get(n); if (!e) return null; const l = window.__runner.worldToLocal(e.obj.pos.x, e.obj.pos.z, {}); return +l.z.toFixed(2); }, wnid);
        const stars = await N.evaluate(() => VH.game.police.level);
        await N.evaluate(() => T.release('moveForward'));
        // (The owner hears of it a moment later: its `kn`.)
        let o = null;
        for (let k = 0; k < 15; k++) {
          o = await O.evaluate((n) => { const e = VH.game.mp.world.ents.get(n); return e ? (e.obj.dead ? 'dead' : e.obj.state) : 'missing'; }, wnid);
          if (o === 'down' || o === 'dead') break;
          await step(0.1);
        }
        const inN = await N.evaluate(() => VH.game.player.vehicle === window.__runner);
        run = { wnid, onOwner: o, onDriver: s, lz, stars, owner: ownsMid ? 'A' : 'B', inN, path: (o === 'down' || o === 'dead') ? trace.length : trace };
        await N.evaluate(() => { const g = VH.game; if (g.player.inVehicle) g.vehicles.exitVehicle(); });
        await step(1);
      }
      record('25. stage 2: the other page\'s car runs over the owner\'s walker → down on the owner and on the driver\'s page at the bumper (not behind the car)',
        (run.onOwner === 'down' || run.onOwner === 'dead') && (run.onDriver === 'down' || run.onDriver === 'dead') && run.lz !== null && run.lz > 0, run);

      // The car-jack: the nearest traffic car one page owns, held at a standstill (as at a red light).
      const findCar = (m) => {
        const g = VH.game;
        let best = null;
        for (const e of g.mp.world.ents.values()) {
          const v = e.obj;
          if (!e.mine || e.kind !== 'c' || v.wrecked || v.driver !== 'ai' || v.isBike || v.kind !== 'car') continue;
          const d = Math.hypot(v.pos.x - m.x, v.pos.z - m.z);
          // (with dry ground by its door: not a car on the bay's edge)
          const dp = g.vehicles._doorPoint(v, 1, 1.2, {});
          const wf = g.layout.waterfront;
          if (Math.abs(g.world.physics.groundHeight(dp.x, dp.z, v.pos.y + 2) - v.pos.y) > 0.8 || (wf && dp.x > wf.seawallX - 8)) continue;
          if (d < 90 && (!best || d < best.d)) best = { nid: e.nid, d };
        }
        return best && best.nid;
      };
      for (const p of pages) await p.evaluate(() => { const g = VH.game; if (g.player.inVehicle) g.vehicles.exitVehicle(); });
      await step(0.5);
      ownsMid = !!(await A.evaluate(findCar, mid));
      [O, N] = ownsMid ? [A, B] : [B, A];
      const cnid = await O.evaluate((m) => {
        const g = VH.game;
        let best = null;
        for (const e of g.mp.world.ents.values()) {
          const v = e.obj;
          if (!e.mine || e.kind !== 'c' || v.wrecked || v.driver !== 'ai' || v.isBike || v.kind !== 'car') continue;
          const d = Math.hypot(v.pos.x - m.x, v.pos.z - m.z);
          const dp = g.vehicles._doorPoint(v, 1, 1.2, {});
          const wf = g.layout.waterfront;
          if (Math.abs(g.world.physics.groundHeight(dp.x, dp.z, v.pos.y + 2) - v.pos.y) > 0.8 || (wf && dp.x > wf.seawallX - 8)) continue;
          if (d < 90 && (!best || d < best.d)) best = { nid: e.nid, d };
        }
        if (!best) return 0;
        const v = g.mp.world.ents.get(best.nid).obj;
        v.controller = { update(c) { c.input.accel = 0; c.input.brake = 1; c.input.handbrake = 1; c.input.steer = 0; }, onJacked: () => null };
        return best.nid;
      }, mid);
      let jack = { cnid };
      if (cnid) {
        await step(3);
        await N.evaluate((n) => {
          const g = VH.game;
          const v = g.mp.world.ents.get(n).obj;
          const d = g.vehicles._doorPoint(v, 1, 1.2, {});
          g.player.teleport(d.x, d.z, v.yaw - Math.PI / 2, g.world.physics.groundHeight(d.x, d.z, v.pos.y + 2));
        }, cnid);
        await step(0.5);
        const offer = await N.evaluate(() => { const g = VH.game; const t = g.vehicles.findEnterable(g.player.pos.x, g.player.pos.z, 3.2); return t ? [t.v.netId, !!t.v.puppet, +t.v.speed.toFixed(1)] : null; });
        const before = await N.evaluate(() => { const g = VH.game; const W = g.mp.world; window.__asks = 0; const f = W._askToEnter.bind(W); W._askToEnter = (t) => { window.__asks++; return f(t); }; return { state: g.state, p: g.player.state, frozen: !!g.player.frozen, entering: !!g.vehicles.entering, inV: !!g.player.vehicle }; });
        await N.evaluate(() => T.press('vehicle'));
        await step(0.3);
        before.asks = await N.evaluate(() => window.__asks);
        const asked = await N.evaluate(() => VH.game.mp.world._jack);
        let inN = null;
        for (let k = 0; k < 50; k++) {
          await step(0.1);
          inN = await N.evaluate((n) => { const g = VH.game; const v = g.player.vehicle; return { inIt: !!v && v.netId === n && !v.puppet, entering: !!g.vehicles.entering, driver: v ? v.driver : null }; }, cnid);
          if (inN.inIt) break;
        }
        await step(1.5);
        const onO = await O.evaluate((n) => {
          const g = VH.game;
          const v = g.mp.puppets.vehicles.get(n);
          let drivenBy = null;
          for (const r of g.mp.puppets.players.values()) if (r.vnid === n) drivenBy = r.name;
          return { puppet: !!(v && v.puppet), street: g.mp.world.ents.has(n), drivenBy };
        }, cnid);
        const toasts = await N.evaluate(() => window.__toasts.slice(-3));
        const ownerSide = await O.evaluate((n) => { const g = VH.game; const e = g.mp.world.ents.get(n); return { ent: e ? { mine: e.mine, speed: +e.obj.speed.toFixed(1), wrecked: e.obj.wrecked } : null, inVeh: g.player.vehicle ? g.player.vehicle.netId : 0, owned: g.mp.owned.has(n), jack: g.mp.world._jack }; }, cnid);
        jack = { cnid, offer, before, asked: asked && asked.nid, inN, onO, toasts, ownerSide };
        await N.evaluate(() => { const g = VH.game; if (g.player.inVehicle) g.vehicles.exitVehicle(); });
        await step(1);
      }
      record('25. stage 2: F by the owner\'s traffic car on the other page → the owner hands it over, the other drives it (same nid), the owner sees it as their car',
        jack.inN && jack.inN.inIt && jack.onO.puppet && !jack.onO.street && !!jack.onO.drivenBy, jack);
    }

    // 26. Local removals are requests: the owner's systems clear its street life by its own distance or view
    // (the shuttle's arrival, its police losing interest, an odd job letting a car go: fasttravel.js,
    // police.js, oddjobs.js all call vehicles.remove / crowd.remove). What the other player can see stays.
    if (want(26)) {
      // (25's run-over is a crime now, so the driver may be wanted, even mid-arrest, and its car can knock
      // the owner's player over too: let a running arrest or hospital trip finish, then clear the stars, or
      // the trip to the precinct or the hospital moves them away in the middle of this check.)
      for (const p of pages) await p.evaluate(() => VH.game.police.reset());
      for (let k = 0; k < 90; k++) {
        const busy = await Promise.all(pages.map((p) => p.evaluate(() => { const g = VH.game; const s = g.player.state; return s === 'dead' || s === 'knocked' || !!g._arresting; })));
        if (!busy.includes(true)) break;
        await step(0.1);
      }
      for (const p of pages) await p.evaluate(() => { const g = VH.game; g.police.reset(); if (g.player.inVehicle) g.vehicles.exitVehicle(); });
      await place(A, 0);
      await place(B, 30);
      await step(5);
      // (On a busy machine a page can stall past the server's 3 s quiet rule and its cells move on, so the
      // owner is checked again in the same breath as the clear-out, and the pick retried if it changed.)
      let owner = null;
      let other = null;
      let before = [];
      let cleared = null;
      for (let k = 0; k < 5 && !cleared; k++) {
        if (k) await step(1);
        const posB = await B.evaluate(() => T.pos());
        owner = (await A.evaluate((p) => S2.ents(p[0], p[2], 80).filter((e) => e[2]).length, posB)) >= (await B.evaluate((p) => S2.ents(p[0], p[2], 80).filter((e) => e[2]).length, posB)) ? A : B;
        other = owner === A ? B : A;
        const posO = await other.evaluate(() => T.pos());
        before = await other.evaluate((p) => S2.ents(p[0], p[2], 80).map((e) => e[0]), posO);
        // The owner goes off on the shuttle (far away), and its systems clear everything they made round the other.
        cleared = await owner.evaluate((q) => {
          const g = VH.game;
          const p = q.p;
          if (!g.mp.world.owns(p[0], p[2])) return null;
          const x = q.x + 900;
          g.player.teleport(x, q.z, 0, g.world.physics.groundHeight(x, q.z, 80));
          let n = 0;
          for (const e of Array.from(g.mp.world.ents.values())) {
            if (!e.mine || Math.hypot(e.obj.pos.x - p[0], e.obj.pos.z - p[2]) > 80) continue;
            if (e.kind === 'c') g.vehicles.remove(e.obj);
            else g.crowd.remove(e.obj);
            n++;
          }
          const kept = [...g.mp.world.ents.values()].filter((e) => e.mine && !e.obj.removed && Math.hypot(e.obj.pos.x - p[0], e.obj.pos.z - p[2]) < 80);
          return { n, kept: kept.length, traffic: kept.filter((e) => e.kind === 'c' && e.obj.role === 'traffic' && e.obj.controller).length, cars: kept.filter((e) => e.kind === 'c').length };
        }, Object.assign({ p: posO }, spot));
      }
      if (!cleared) {
        const where = async (p) => p.evaluate(() => { const g = VH.game; return { pos: T.pos(), dead: !!g.player.isDead, inV: !!g.player.vehicle, state: g.state, p: g.player.state, cells: g.mp.world.cells.size, mine: [...g.mp.world.ents.values()].filter((e) => e.mine).length }; });
        cleared = { n: 0, kept: 0, traffic: 0, cars: 0, why: 'the owner never held the cell round the other', A: await where(A), B: await where(B) };
      }
      let lostInView = [];
      for (let k = 0; k < 20; k++) {
        await step(0.1);
        // (gone from the other page altogether; one that walked or drove out of the 60 m is still there)
        const now = new Set(await other.evaluate(() => [...VH.game.mp.world.ents.values()].filter((e) => !e.obj.removed).map((e) => e.nid)));
        for (const id of before) if (!now.has(id) && !lostInView.includes(id)) lostInView.push(id);
      }
      record('26. stage 2: the owner\'s systems clear its street life round the other player → nothing in the other\'s 80 m goes; the cars drive on as traffic',
        cleared.n >= 3 && cleared.kept === cleared.n && lostInView.length <= 1 && cleared.traffic >= cleared.cars - 1, { before: before.length, cleared, lostInView });
      await place(A, 0);
      await place(B, 30);
      await step(3);
    }

    // 24. Orphans, the byte budget, and the reconnect: nothing twice afterwards.
    if (want(24)) {
      await step(3);
      const sa = await A.evaluate(() => S2.snap());
      const sb = await B.evaluate(() => S2.snap());
      let why = null;
      if (sa.orphans || sb.orphans) {
        // What the server says about them, and what each page holds.
        const ids = sa.orphanLog.concat(sb.orphanLog).map((x) => x[0]).slice(0, 8);
        why = {
          server: await A.evaluate((n) => S2.info(n), ids),
          onA: await A.evaluate((n) => n.map((id) => { const e = VH.game.mp.world.ents.get(id); return e ? [id, e.mine, e.owner, !!e.obj.removed] : [id, 'none']; }), ids),
          onB: await B.evaluate((n) => n.map((id) => { const e = VH.game.mp.world.ents.get(id); return e ? [id, e.mine, e.owner, !!e.obj.removed] : [id, 'none']; }), ids),
          ids: await Promise.all(pages.map((p) => p.evaluate(() => VH.game.mp.id))),
        };
      }
      record('24. stage 2: no orphan puppets on either page', sa.orphans === 0 && sb.orphans === 0, { A: sa.orphans, B: sb.orphans, logA: sa.orphanLog.slice(0, 6), logB: sb.orphanLog.slice(0, 6), why });
      record('24. stage 2: bytes a second within the budget (≤ 24 KB/s up, ≤ 25 KB/s down; typical recorded)',
        sa.stats.upBytes <= 24000 && sa.stats.downBytes <= 25000 && sb.stats.upBytes <= 24000 && sb.stats.downBytes <= 25000,
        { A: { up: Math.round(sa.stats.upBytes), down: Math.round(sa.stats.downBytes), msgs: +sa.stats.upMsgs.toFixed(1) }, B: { up: Math.round(sb.stats.upBytes), down: Math.round(sb.stats.downBytes), msgs: +sb.stats.upMsgs.toFixed(1) }, mineA: sa.mine, mineB: sb.mine });
      if (ADMIN) {
        // The owner drops; B takes its cells; it comes back: nothing twice, the sets agree again.
        const idA = await A.evaluate(() => VH.game.mp.id);
        await B.evaluate((id) => VH.game.mp.net._send({ t: 'admin', op: 'drop', id }), idA);
        await step(8);
        const back = await A.evaluate(() => ({ phase: VH.game.mp.net.phase, id: VH.game.mp.id }));
        let worstDup = 0;
        for (let k = 0; k < 10; k++) {
          await step(0.2);
          worstDup = Math.max(worstDup, await A.evaluate((m) => S2.dups(m.x, m.z, 120), mid), await B.evaluate((m) => S2.dups(m.x, m.z, 120), mid));
        }
        const c = await compare();
        const which = await Promise.all(pages.map((p) => p.evaluate(() => window.__dups || [])));
        record('24. stage 2: the owner drops and reconnects → nothing doubled on either page; the street sets agree again',
          back.phase === 'online' && worstDup === 0 && c.missingOnA.length <= 1 && c.missingOnB.length <= 1 && c.bothOwn === 0, { back, worstDup, which, c });
      }
    }
    // Back where they were, for the checks after these.
    for (let i = 0; i < pages.length; i++) await pages[i].evaluate((q) => { const g = VH.game; if (g.player.inVehicle) g.vehicles.exitVehicle(); g.player.teleport(q[0], q[2], 0, g.world.physics.groundHeight(q[0], q[2], q[1] + 2)); }, home[i]);
    await step(3);
  }

  // ---------------------------------------------------------------- stage 3: trouble together (27–31)
  if ([27, 28, 29, 30, 31, 32, 33, 34].some(want)) {
    const helpers3 = () => {
      window.S3 = {
        // Point the camera (and so the shot) at a point: a few rounds of measuring the camera's own forward ray.
        async aimAt(x, y, z) {
          const g = VH.game;
          const R = g.cameraRig;
          const cam = g.renderer.camera;
          const err = () => {
            const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
            const d = new THREE.Vector3(x - cam.position.x, y - cam.position.y, z - cam.position.z).normalize();
            let ey = Math.atan2(d.x, d.z) - Math.atan2(f.x, f.z);
            ey = Math.atan2(Math.sin(ey), Math.cos(ey));
            return [ey, Math.asin(d.y) - Math.asin(f.y)];
          };
          g.advance(0.02);
          let sy = 1;
          let sp = 1;
          let e0 = err();
          for (let i = 0; i < 12; i++) {
            R.yaw += sy * e0[0];
            R.pitch = (R.pitch || 0) + sp * e0[1];
            g.advance(0.02);
            const e1 = err();
            if (Math.abs(e1[0]) > Math.abs(e0[0]) + 1e-4) sy = -sy;
            if (Math.abs(e1[1]) > Math.abs(e0[1]) + 1e-4) sp = -sp;
            e0 = e1;
            if (Math.abs(e0[0]) < 0.004 && Math.abs(e0[1]) < 0.004) break;
          }
          return e0.map((v) => +v.toFixed(4));
        },
        me() {
          const g = VH.game;
          const p = g.player;
          return { hp: +p.health.toFixed(1), ar: +p.armor.toFixed(1), state: p.state, dead: p.isDead, money: p.money, prot: g.mp.combat.protectedNow, x: +p.pos.x.toFixed(2), z: +p.pos.z.toFixed(2), veh: p.vehicle ? p.vehicle.netId || -1 : 0, heat: g.police.level, kills: (window.__kills || []).slice() };
        },
        arm(id, n) {
          const c = VH.game.combat;
          c.giveWeapon(id, n || 120, true);
          c.select(id);
        },
      };
      const g = VH.game;
      window.__kills = [];
      const k = g.mp.ui.kill.bind(g.mp.ui);
      g.mp.ui.kill = (t, m) => {
        window.__kills.push(t);
        k(t, m);
      };
    };
    for (const p of pages) await p.evaluate(helpers3);
    for (const p of pages) await p.evaluate(() => { const g = VH.game; if (g.state === 'paused') g.resume(); if (g.player.inVehicle) g.vehicles.exitVehicle(); g.police.reset(); g.mp.combat.protectUntil = 0; g.player.health = 100; g.player.armor = 0; });
    const home3 = await Promise.all(pages.map((p) => p.evaluate(() => T.pos())));
    // An open pavement: A, and B 9 m along it.
    const lane = await A.evaluate(() => {
      const g = VH.game;
      const lp = g.vehicles.net.nearestLane(-60, 140, 0, 300);
      const off = lp.road.width / 2 + 2.2;
      const x = lp.road.axis === 'z' ? lp.road.coord + off : lp.x;
      const z = lp.road.axis === 'z' ? lp.z : lp.road.coord + off;
      return { x, z, s: Math.sin(lp.heading), c: Math.cos(lp.heading) };
    });
    const put = (p, d) => p.evaluate((q) => {
      const g = VH.game;
      const x = q.x + q.s * q.d;
      const z = q.z + q.c * q.d;
      g.player.teleport(x, z, 0, g.world.physics.groundHeight(x, z, 60));
      g.player.vel.set(0, 0, 0);
    }, Object.assign({ d }, lane));
    const at = async (p, who) => {
      const r = await remote(p, who);
      return r;
    };
    const fireAt = async (S, who, n) => {
      // Real keys: aim held, fire pressed, the camera pointed at their chest.
      const r = await at(S, who);
      if (!r) return 'no puppet';
      await S.evaluate(() => T.hold('aim'));
      await step(0.4, [S]);
      const e = await S.evaluate((q) => S3.aimAt(q.x, q.y + 1.15, q.z), r);
      for (let i = 0; i < n; i++) {
        await S.evaluate(() => T.press('fire'));
        await step(0.3);
      }
      await S.evaluate(() => T.release('aim'));
      return e;
    };

    // 27. PvP: A shoots B with a pistol until B is knocked out; the kill feed; B wakes at a hospital, protected.
    if (want(27)) {
      await put(A, 0);
      await put(B, 9);
      await A.evaluate(() => S3.arm('pistol', 120));
      await step(1.5);
      const b0 = await B.evaluate(() => S3.me());
      const aim = await fireAt(A, 'Bea', 2);
      await step(0.5);
      const b1 = await B.evaluate(() => S3.me());
      const marker = await A.evaluate(() => VH.game.combat.hitEvent || null);
      record('27. stage 3: A shoots B (pistol, real keys) → B\'s own game takes the damage', b1.hp < b0.hp, { aim, b0: b0.hp, b1: b1.hp, marker });
      let b = b1;
      for (let k = 0; k < 8 && !b.dead; k++) {
        await fireAt(A, 'Bea', 3);
        b = await B.evaluate(() => S3.me());
      }
      await step(0.6);
      const fa = await A.evaluate(() => S3.me());
      const fb = await B.evaluate(() => S3.me());
      record('27. stage 3: B knocked out → "Ava took out Bea" in both kill feeds', b.dead && fa.kills.some((t) => /Ava took out Bea/.test(t)) && fb.kills.some((t) => /Ava took out Bea/.test(t)), { dead: b.dead, a: fa.kills, b: fb.kills });
      await shot(A, '27-ko-A-1280');
      let w = null;
      for (let k = 0; k < 80; k++) {
        await step(0.1);
        w = await B.evaluate(() => S3.me());
        if (!w.dead && w.state !== 'dead') break;
      }
      await step(0.6);
      const ra = await remote(A, 'Bea');
      record('27. stage 3: B is back on its feet after about 5 s, $50 poorer, spawn-protected (A sees the shield flag)', !w.dead && w.prot && w.money === b0.money - Math.min(50, b0.money) && ra && (ra.flags & 256) > 0, { w, flags: ra && ra.flags, before: b0.money });
      // A shot at a protected player does nothing.
      await put(B, 9);
      await step(1);
      const p0 = await B.evaluate(() => S3.me());
      await fireAt(A, 'Bea', 2);
      await step(0.4);
      const p1 = await B.evaluate(() => S3.me());
      record('27. stage 3: shots at a spawn-protected player do no harm', p1.hp >= p0.hp && p1.prot, { p0: p0.hp, p1: p1.hp, prot: p1.prot });
      await shot(B, '27-protected-B-800');
      await B.evaluate(() => { VH.game.mp.combat.protectUntil = 0; });
    }

    // 28. Melee: B punches A (fists, real key) → A's health drops; A's police hear it as an assault on B's side.
    if (want(28)) {
      await put(A, 0);
      await put(B, 1.1);
      await B.evaluate(() => VH.game.combat.select('fists'));
      await A.evaluate(() => { VH.game.player.health = 100; VH.game.player.armor = 0; VH.game.mp.combat.protectUntil = 0; });
      await step(0.8);
      await B.evaluate(() => { const g = VH.game; const r = [...g.mp.puppets.players.values()][0]; g.player.heading = Math.atan2(r.pos.x - g.player.pos.x, r.pos.z - g.player.pos.z); g.cameraRig.yaw = g.player.heading; });
      const a0 = await A.evaluate(() => S3.me());
      for (let i = 0; i < 4; i++) {
        await B.evaluate(() => T.press('fire'));
        await step(0.5);
      }
      const a1 = await A.evaluate(() => S3.me());
      record('28. stage 3: B punches A (fists, real key) → A\'s health drops', a1.hp < a0.hp, { a0: a0.hp, a1: a1.hp });
    }

    // 29. Car-jack: A sits in a car; B, gun in hand, presses F by it → B drives it, A is out (the same nid).
    if (want(29)) {
      await put(A, 0);
      await put(B, 7);
      await A.evaluate(() => { const g = VH.game; g.mp.combat.protectUntil = 0; g.player.health = 100; });
      const nid = await A.evaluate(() => {
        const g = VH.game;
        const p = g.player;
        const v = g.vehicles.spawn('halcyon', p.pos.x + 3, p.pos.z, 0, {});
        return v ? 1 : 0;
      });
      await A.evaluate(() => T.press('vehicle'));
      for (let k = 0; k < 40; k++) {
        await step(0.1);
        if ((await A.evaluate(() => S3.me())).veh) break;
      }
      await step(1);
      const inA = await A.evaluate(() => S3.me());
      await B.evaluate(() => S3.arm('pistol', 60));
      await B.evaluate((q) => { const g = VH.game; const v = g.mp.puppets.vehicles.get(q); if (v) g.player.teleport(v.pos.x + Math.cos(v.yaw) * 2.2, v.pos.z - Math.sin(v.yaw) * 2.2, 0, g.world.physics.groundHeight(v.pos.x, v.pos.z, 60)); }, inA.veh);
      await step(1);
      await B.evaluate(() => T.press('vehicle'));
      let bq = null;
      for (let k = 0; k < 50; k++) {
        await step(0.1);
        bq = await B.evaluate(() => S3.me());
        if (bq.veh) break;
      }
      await step(1);
      const aq = await A.evaluate(() => S3.me());
      const seen = await remote(A, 'Bea');
      const carA = await A.evaluate((n) => { const v = VH.game.mp.puppets.vehicles.get(n); return v ? [+v.pos.x.toFixed(1), +v.pos.z.toFixed(1), +v.renderPos.x.toFixed(1), +v.renderPos.z.toFixed(1), !!v.puppet, v.puppet && v.puppet.owner] : null; }, inA.veh);
      const carB = await B.evaluate(() => { const v = VH.game.player.vehicle; return v ? [+v.pos.x.toFixed(1), +v.pos.z.toFixed(1), !!v.puppet] : null; });
      const gap = carA && carB ? Math.hypot(carA[0] - carB[0], carA[1] - carB[1]) : 99;
      record('29. stage 3: B (gun in hand) presses F at A\'s car → B drives it under the same nid, A is out, A sees B in it (where B has it)',
        inA.veh > 0 && bq.veh === inA.veh && !aq.veh && seen && seen.mode === 5 && seen.vnid === inA.veh && gap < 1.5, { nid, a: inA.veh, b: bq.veh, aAfter: aq.veh, seen: seen && [seen.mode, seen.vnid, +seen.x.toFixed(1), +seen.z.toFixed(1)], carA, carB });
      await shot(A, '29-jacked-A-1280');
      await B.evaluate(() => { const g = VH.game; if (g.player.inVehicle) g.vehicles.exitVehicle(); });
      await step(1);
    }

    // 32. A blast: A fires a rocket at B's feet (real keys) → B's own game takes the blast, credited to A.
    if (want(32)) {
      await put(A, 0);
      await put(B, 16);
      for (const p of pages) await p.evaluate(() => { const g = VH.game; g.mp.combat.protectUntil = 0; g.player.health = 100; g.player.armor = 0; });
      await A.evaluate(() => S3.arm('rpg', 4));
      await step(1);
      // (A has just come back from the hospital: firing a rocket ends A's own spawn protection.)
      await A.evaluate(() => VH.game.mp.combat.protect(30));
      const b0 = await B.evaluate(() => S3.me());
      const r = await remote(A, 'Bea');
      await A.evaluate(() => T.hold('aim'));
      await step(0.5, [A]);
      if (r) await A.evaluate((q) => S3.aimAt(q.x, q.y + 0.1, q.z), r);
      await A.evaluate(() => T.press('fire'));
      await step(2);
      await A.evaluate(() => T.release('aim'));
      const b1 = await B.evaluate(() => S3.me());
      const by = await B.evaluate(() => { const L = VH.game.mp.combat.lastAttacker; return L ? [L.id, L.weapon] : null; });
      record('32. stage 3: A\'s rocket at B\'s feet → B\'s own game takes the blast (hurt or knocked out), credited to A',
        b1.hp < b0.hp && (b1.dead || (by && by[1] === 'blast')) && (!b1.dead || b1.kills.some((t) => /Ava took out Bea/.test(t))), { b0: b0.hp, b1: b1.hp, dead: b1.dead, by, kills: b1.kills.slice(-2) });
      const protA = await A.evaluate(() => S3.me().prot);
      const shieldOnB = await B.evaluate(() => { for (const r of VH.game.mp.puppets.players.values()) if (r.name === 'Ava') return !!(r.flags & 256); return null; });
      record('32. stage 3: firing the rocket ended A\'s own spawn protection (A and B both see it gone)', protA === false && shieldOnB === false, { protA, shieldOnB });
      for (let k = 0; k < 70 && (await B.evaluate(() => VH.game.player.isDead)); k++) await step(0.1);
      await step(1);
    }

    // 30–31. A shop hold-up: A robs it, B (in the shop, gun up) joins the crew; the bag's cash is shared;
    // B's clerk is posed like A's; a second robber is refused.
    if (want(30) || want(31)) {
      const shop = await A.evaluate(() => {
        const g = VH.game;
        const st = g.stores;
        let best = null;
        for (const s of st.list) {
          if (!s.hold || !st.isOpen(s)) continue;
          const d = Math.hypot(s.centre.x - g.player.pos.x, s.centre.z - g.player.pos.z);
          if (!best || d < best.d) best = { id: s.id, d, c: s.hold.clerkFront || null };
        }
        return best;
      });
      // Into the shop: in front of the counter, facing the clerk.
      const enter = (p, side) => p.evaluate((q) => {
        const g = VH.game;
        const s = g.stores.byId.get(q.id);
        const ck = s.clerk;
        const fx = Math.sin(ck.heading || 0);
        const fz = Math.cos(ck.heading || 0);
        const x = ck.x + fx * 2.6 + fz * q.side;
        const z = ck.z + fz * 2.6 - fx * q.side;
        g.player.teleport(x, z, 0, g.world.physics.groundHeight(x, z, (ck.y || 0) + 1.5));
        g.player.vel.set(0, 0, 0);
      }, { id: shop.id, side });
      await A.evaluate(() => { const g = VH.game; g.police.reset(); g.player.health = 100; S3.arm('pistol', 120); });
      await B.evaluate(() => { const g = VH.game; g.police.reset(); g.player.health = 100; S3.arm('pistol', 120); });
      await enter(A, 0.5);
      await enter(B, -0.6);
      await step(2);
      const clerkAt = (p) => p.evaluate((id) => { const g = VH.game; const a = g.stores.clerks.get(id); return a ? { x: a.pos.x, y: a.pos.y, z: a.pos.z, mode: a.brain && a.brain.mode, busy: a.brain && a.brain.busy, dead: a.dead } : null; }, shop.id);
      const cA = await clerkAt(A);
      // (A clerk who does as he's told, for a test that has to finish: holdup.js picks his nerve from the
      // shop, its robberies and the game's salt; a hero who draws on the robber is another story.)
      await A.evaluate((id) => {
        const ho = VH.game.stores.holdup;
        const n = ho._shop(id).n;
        for (let salt = 1; salt < 500; salt++) if (new VH.RNG(id + '|' + n + '|' + salt).next() < 0.3) { ho.salt = salt; break; }
      }, shop.id);
      await A.evaluate(() => T.hold('aim'));
      await step(0.4, [A]);
      await A.evaluate((q) => S3.aimAt(q.x, q.y + 1.2, q.z), cA);
      let lockB = null;
      for (let k = 0; k < 30; k++) {
        await step(0.1);
        lockB = await B.evaluate((id) => { const L = VH.game.mp.holdups.locks.get(id); return L ? L.owner : 0; }, shop.id);
        if (lockB) break;
      }
      const ida = await A.evaluate(() => VH.game.mp.id);
      // (A's game starts its hold-up on its next frame after the server's start: give it a moment.)
      let runA = null;
      for (let k = 0; k < 10 && !runA; k++) {
        runA = await A.evaluate(() => { const h = VH.game.stores.holdup.active; return h ? h.phase : null; });
        if (!runA) await step(0.1);
      }
      // B, in the shop with its gun up at its own copy of the clerk: into the crew.
      const cB = await clerkAt(B);
      await B.evaluate(() => T.hold('aim'));
      await step(0.4, [B]);
      await B.evaluate((q) => S3.aimAt(q.x, q.y + 1.2, q.z), cB);
      await step(2);
      const crewA = await A.evaluate((id) => { const L = VH.game.mp.holdups.locks.get(id); return L ? [...L.crew] : []; }, shop.id);
      const poseB = await clerkAt(B);
      if (want(30)) {
        record('30. stage 3: A holds up a shop → the server\'s lock (B knows it is A\'s), A\'s hold-up runs', lockB === ida && !!runA, { lockB, ida, runA });
        record('30. stage 3: B covering the clerk joins A\'s crew; B\'s own clerk is posed for A\'s hold-up (busy, not idle)', crewA.length === 2 && poseB && poseB.busy && poseB.mode !== 'idle', { crewA, poseB });
        await shot(B, '30-holdup-B-800');
      }
      // A second robber: B's own attempt is refused while A's runs.
      const busyB = await B.evaluate((id) => { const g = VH.game; return g.stores.holdup.busy(g.stores.byId.get(id)); }, shop.id);
      // Keep both covering until the bag lands (tapping E now and then hurries a stubborn clerk).
      let drop = null;
      for (let k = 0; k < 60 && !drop; k++) {
        await step(0.5);
        if (k % 6 === 5) await A.evaluate(() => T.press('interact'));
        drop = await A.evaluate(() => { const d = VH.game.stores.holdup.drops.find((x) => x.mpKey); return d ? { x: d.at.x, y: d.at.y, z: d.at.z, key: d.mpKey, amount: d.amount } : null; });
        if (process.env.MP_DEBUG3) console.log('  hold-up', k, JSON.stringify(await A.evaluate(() => { const g = VH.game; const h = g.stores.holdup.active; return h ? [h.phase, +h.fill.toFixed(2), h.covered, +h.grace.toFixed(2), +h.idle.toFixed(1), h.pers, h.stalled, g.player.aiming] : 'none'; })));
      }
      await step(0.5);
      const dropB = await B.evaluate(() => { const d = VH.game.stores.holdup.drops.find((x) => x.mpKey); return d ? d.mpKey : null; });
      const m0 = await Promise.all(pages.map((p) => p.evaluate(() => VH.game.player.money)));
      for (const p of pages) await p.evaluate(() => { window.__money = []; VH.events.on('money:changed', (e) => window.__money.push([e.delta, e.reason])); });
      // B walks over the bag (it is drawn on B's screen too): B claims it; the crew share it.
      await A.evaluate(() => T.release('aim'));
      await B.evaluate(() => T.release('aim'));
      if (drop) await B.evaluate((q) => { const g = VH.game; g.player.teleport(q.x, q.z, 0, g.world.physics.groundHeight(q.x, q.z, q.y + 0.5)); }, drop);
      await step(2);
      const m1 = await Promise.all(pages.map((p) => p.evaluate(() => VH.game.player.money)));
      const left = await Promise.all(pages.map((p) => p.evaluate(() => VH.game.stores.holdup.drops.filter((x) => x.mpKey).length)));
      const why = await Promise.all(pages.map((p) => p.evaluate(() => window.__money)));
      if (want(31)) {
        record('31. stage 3: while A robs the shop, B can\'t start its own (busy)', busyB === true, { busyB });
        record('31. stage 3: A\'s bag lands and B sees it too', !!drop && dropB === drop.key, { drop, dropB });
        // (the hold-up money only: a robbery can also level up Street Rep, which pays its own bonus)
        const gA = why[0].filter((x) => x[1] === 'hold-up').reduce((t, x) => t + x[0], 0);
        const gB = why[1].filter((x) => x[1] === 'hold-up').reduce((t, x) => t + x[0], 0);
        record('31. stage 3: B walks over the bag → the crew share it (each gets about half), and it is gone on both pages',
          !!drop && gA > 0 && gB > 0 && Math.abs(gA - gB) <= 1 + drop.amount * 0.3 && left[0] === 0 && left[1] === 0, { amount: drop && drop.amount, gA, gB, left, why });
      }
      await A.evaluate(() => { const h = VH.game.stores.holdup; if (h.active) h._end('left'); });
      await step(1);
      if (want(31)) {
        // Cash left the shop: its till is empty on every page, not just the robber's (the server's `shut`).
        const open = await Promise.all(pages.map((p) => p.evaluate((id) => VH.game.stores.isOpen(VH.game.stores.byId.get(id)), shop.id)));
        record('31. stage 3: after the hold-up the shop is shut on both pages (the till is empty for everyone)', open.every((o) => o === false), { open });
      }
    }

    // 33. A run-over: A drives (W held) through B standing in the lane: B is knocked out, credited to A.
    if (want(33)) {
      for (const p of pages) await p.evaluate(() => { const g = VH.game; g.police.reset(); g.mp.combat.protectUntil = 0; g.player.health = 100; g.player.armor = 0; });
      const ln = await A.evaluate(() => { const lp = VH.game.vehicles.net.nearestLane(-60, 140, 0, 300); return { x: lp.x, z: lp.z, h: lp.heading, s: Math.sin(lp.heading), c: Math.cos(lp.heading) }; });
      await A.evaluate((q) => { const g = VH.game; const x = q.x - q.s * 45 + q.c * 3, z = q.z - q.c * 45 - q.s * 3; g.player.teleport(x, z, 0, g.world.physics.groundHeight(x, z, 3)); S3.arm('fists'); g.vehicles.spawn('halcyon', q.x - q.s * 45, q.z - q.c * 45, q.h, {}); }, ln);
      await A.evaluate(() => T.press('vehicle'));
      for (let k = 0; k < 40 && !(await A.evaluate(() => VH.game.player.inVehicle)); k++) await step(0.1);
      await A.evaluate((h) => { const v = VH.game.player.vehicle; if (v) { v.yaw = h; v.prevYaw = h; } }, ln.h);
      const vx = await A.evaluate(() => { const v = VH.game.player.vehicle; return v ? [v.pos.x, v.pos.z] : null; });
      await B.evaluate((q) => { const g = VH.game; const x = q.v[0] + q.s * 45, z = q.v[1] + q.c * 45; g.player.teleport(x, z, 0, g.world.physics.groundHeight(x, z, 3)); g.mp.combat.protectUntil = 0; }, Object.assign({ v: vx || [0, 0] }, ln));
      await step(1.5);
      await B.evaluate(() => { VH.game.player.health = 12; });
      await A.evaluate(() => T.hold('moveForward'));
      let b = null;
      for (let k = 0; k < 70; k++) {
        await step(0.1);
        b = await B.evaluate(() => S3.me());
        if (b.dead || b.state === 'knocked') break;
      }
      await A.evaluate(() => T.release('moveForward'));
      await step(2);
      const kills = await Promise.all(pages.map((p) => p.evaluate(() => (window.__kills || []).slice(-1)[0] || '')));
      const aEnd = await A.evaluate(() => { const g = VH.game; const v = g.player.vehicle; return { hp: Math.round(g.player.health), state: g.player.state, car: v ? [Math.round(v.health), +v.pos.x.toFixed(1), +v.pos.z.toFixed(1), +v.speed.toFixed(1)] : null }; });
      record('33. stage 3: A drives through B (real keys) → B is knocked out, and both kill feeds credit A ("a car")',
        !!vx && !!b && b.dead && kills.every((t) => /Ava took out Bea \(a car\)/.test(t)), { car: vx, lane: ln, b: b && [b.hp, b.state, b.dead, b.x, b.z], aEnd, kills });
      for (let k = 0; k < 90 && (await B.evaluate(() => VH.game.player.isDead)); k++) await step(0.1);
      await A.evaluate(() => { const g = VH.game; if (g.player.inVehicle) g.vehicles.exitVehicle(); });
      await step(1);
    }

    // 34. Wanted: A at 2 stars, B nearby: the officers stepping out of A's patrol cars are on B's page too.
    if (want(34)) {
      for (const p of pages) await p.evaluate(() => { const g = VH.game; g.police.reset(); g.mp.combat.protectUntil = 0; g.player.health = 100; });
      await put(A, 0);
      await put(B, 20);
      await step(1);
      await A.evaluate(() => { const g = VH.game; g.player.health = 100000; g.player.maxHealth = 100000; g.police.setLevel(2, 'test'); });
      let a = null;
      let seen = [];
      for (let k = 0; k < 25; k++) {
        await step(1);
        a = await A.evaluate(() => { const g = VH.game; const W = g.mp.world; return g.police.officers.filter((o) => !o.removed && !o.dead).map((o) => [o.netId || 0, W.ents.has(o.netId), +o.pos.x.toFixed(1), +o.pos.z.toFixed(1)]); });
        if (a.length) {
          await step(1.5);
          a = await A.evaluate(() => { const g = VH.game; const W = g.mp.world; return g.police.officers.filter((o) => !o.removed && !o.dead).map((o) => [o.netId || 0, W.ents.has(o.netId), +o.pos.x.toFixed(1), +o.pos.z.toFixed(1)]); });
          seen = await B.evaluate(() => { const out = []; for (const e of VH.game.mp.world.ents.values()) if (!e.mine && e.kind === 'a' && e.obj && e.obj.faction === 'police') out.push([e.nid, +e.obj.pos.x.toFixed(1), +e.obj.pos.z.toFixed(1)]); return out; });
          break;
        }
      }
      const match = (a || []).every((o) => o[0] && o[1] && seen.some((q) => q[0] === o[0] && Math.hypot(q[1] - o[2], q[2] - o[3]) < 4));
      record('34. stage 3: A wanted (2 stars): the officers out of A\'s patrol cars are networked, and B sees each of them where A has them',
        !!a && a.length > 0 && match, { officersA: a, onB: seen });
      await A.evaluate(() => { const g = VH.game; g.police.reset(); g.player.maxHealth = 100; g.player.health = 100; });
      await step(1);
    }
    for (let i = 0; i < pages.length; i++) await pages[i].evaluate((q) => { const g = VH.game; T.release(); if (g.player.inVehicle) g.vehicles.exitVehicle(); g.police.reset(); g.player.teleport(q[0], q[2], 0, g.world.physics.groundHeight(q[0], q[2], q[1] + 2)); }, home3[i]);
    await step(3);
  }

  // ---------------------------------------------------------------- 13 (part). the story untouched
  {
    const s = await A.evaluate(() => {
      const g = VH.game;
      const m = g.missions;
      try {
        m.save();
        m.autoSave && m.autoSave();
      } catch (e) {}
      g.player.money += 250;
      g._autoSave();
      return { run: !!m.run, avail: (m.available ? m.available() : []).length, money: g.player.money, maxH: g.player.maxHealth, apps: g.phone && g.phone.hiddenApps ? Object.keys(g.phone.hiddenApps) : null };
    });
    const after = await A.evaluate(() => ({ save: localStorage.getItem('vicehaven.save.v1'), ach: localStorage.getItem('vicehaven.achievements.v1'), rec: localStorage.getItem('vicehaven.records.v1'), prof: JSON.parse(localStorage.getItem('vicehaven.mp.profile.v1') || 'null') }));
    record('13. online: no mission running, none available, max health 100', !s.run && s.avail === 0 && s.maxH === 100, s);
    record('13. the story save, achievements and records are byte-identical after saving online', after.save === before.save && after.ach === before.ach && after.rec === before.rec, { save: after.save === before.save, ach: after.ach === before.ach, rec: after.rec === before.rec });
    record('13. the online profile holds the online money', after.prof && after.prof.money === s.money, { prof: after.prof && after.prof.money, money: s.money });
  }

  // ---------------------------------------------------------------- 11. disconnects (local server only)
  if (want(11) && ADMIN) {
    const idB = await B.evaluate(() => VH.game.mp.id);
    // A mutes B first: the mute must hold when B comes back (it is kept by B's mute tag, not dropped on L).
    await A.evaluate(() => { const g = VH.game; const r = [...g.mp.puppets.players.values()].find((r) => r.name === 'Bea'); g.mp.toggleMute(r.id); });
    await B.evaluate(() => VH.game.mp.net._send({ t: 'admin', op: 'drop' }));
    let back = null;
    const t = Date.now();
    for (let k = 0; k < 120 && !back; k++) {
      await step(0.1);
      back = await B.evaluate(() => (VH.game.mp.net.phase === 'online' && VH.game.mp.net._welcomed ? VH.game.mp.id : null));
      if (back && Date.now() - t < 300) back = null; // (still the old socket)
    }
    const fb = await B.evaluate(() => window.__feed.slice(-3).join(' | '));
    record('11. a dropped link: B reconnects with the same id', back === idB, { back, idB, s: ((Date.now() - t) / 1000).toFixed(1), fb });
    await step(1.5);
    await say(B, 'still muted');
    await step(0.8);
    const fa = await A.evaluate(() => window.__feed.slice(-4).join(' | '));
    const stillMuted = await A.evaluate(() => { const g = VH.game; const r = [...g.mp.puppets.players.values()].find((r) => r.name === 'Bea'); return !!r && g.mp.isMuted(r.id); });
    record("11. A's mute of B holds after B's drop and return (B's line absent on A)", stillMuted && !/still muted/.test(fa), { stillMuted, fa });
    await A.evaluate(() => VH.game.mp.muted.clear());
    // The server restarts: both find their way into one new world.
    await fetch(HTTP + '/admin/reset');
    let w = null;
    const t2 = Date.now();
    for (let k = 0; k < 250; k++) {
      await step(0.1);
      w = await Promise.all(pages.map((p) => p.evaluate(() => ({ phase: VH.game.mp.net && VH.game.mp.net.phase, world: VH.game.mp.worldId, active: VH.game.mp.active }))));
      if (w.every((x) => x.phase === 'online' && x.active) && w[0].world === w[1].world && Date.now() - t2 > 1500) break;
    }
    let seen = null;
    for (let k = 0; k < 30 && !seen; k++) {
      await step(0.1);
      seen = await remote(A, 'Bea');
      if (seen && !seen.n) seen = null;
    }
    record('11. server restarted: both back online in one world, still seeing each other', w.every((x) => x.phase === 'online' && x.active) && w[0].world === w[1].world && !!seen, { w, s: ((Date.now() - t2) / 1000).toFixed(1) });
  }

  // ---------------------------------------------------------------- 12. overflow (local server only)
  if (want(12) && ADMIN) {
    const info = await A.evaluate(() => ({ look: VH.MPProfile.load().look, build: VH.VERSION }));
    const pos = await A.evaluate(() => T.pos());
    const bs = await bots(6, URL_WS, { look: info.look, build: info.build, cx: pos[0], cz: pos[2], r: 30 });
    const worlds = bs.map((b) => b.welcome && b.welcome.world);
    const w0 = await A.evaluate(() => VH.game.mp.worldId);
    record('12. six bots join A and B in their world (8 in it)', worlds.every((w) => w === w0), { worlds, w0 });
    const nine = await bots(1, URL_WS, { look: info.look, build: info.build }, 7);
    record('12. a 9th player overflows into a new world', nine[0].welcome && nine[0].welcome.world !== w0, nine[0].welcome && { world: nine[0].welcome.world, label: nine[0].welcome.label });
    await step(1.5);
    const n = await A.evaluate(() => VH.game.mp.puppets.players.size);
    record('12. A sees the 7 others of its world', n === 7, { n });
    // ---------------------------------------------------------------- 14. cost (the bots driving round A)
    if (want(14)) {
      for (const b of bs) b.close();
      nine[0].close();
      await step(1);
      const type = await A.evaluate(() => { const T = VH.CarModels.TYPES; const l = Array.isArray(T) ? T : Object.values(T); return l.find((t) => !t.kind || t.kind === 'car').id; });
      await A.evaluate(() => { const g = VH.game; g.settings.set('graphics.quality', 'medium'); if (g.applySettings) g.applySettings(); });
      // B stands in view too: 6 bot cars and B are the 7 others (a world holds 8).
      await B.evaluate((p) => { const g = VH.game; const x = p[0] + 4, z = p[2] + 12; g.player.teleport(x, z, 0, g.world.physics.groundHeight(x, z, p[1] + 2)); }, pos);
      // (In short runs with real time between them: a page busy for 10 s is timed out by the server.)
      const cpu = async () => {
        let ms = 0;
        let n = 0;
        let calls = 0;
        for (let k = 0; k < 30; k++) {
          const r = await A.evaluate((warm) => {
            const g = VH.game;
            const t = performance.now();
            for (let i = 0; i < 4; i++) g._update(1 / 60);
            const R = g.renderer.renderer || g.renderer;
            return { ms: performance.now() - t, calls: R.info ? R.info.render.calls : 0, warm };
          }, k < 10);
          if (!r.warm) {
            ms += r.ms;
            n += 4;
            calls = Math.max(calls, r.calls);
          }
          await sleep(60);
        }
        return { ms: ms / n, calls };
      };
      await step(1);
      const base = await cpu();
      // The real protocol bots (tools/mp-bots.mjs), six cars on a 40 m circle beside A.
      const drivers = spawn(process.execPath, [path.join(ROOT, 'tools', 'mp-bots.mjs'), '--server', URL_WS, '--n', '6', '--kinds', 'car', '--route', 'circle', '--at', pos[0] + ',' + (pos[2] + 45), '--y', String(pos[1]), '--seconds', '90', '--quiet'], { stdio: ['ignore', 'pipe', 'inherit'] });
      let botOut = '';
      drivers.stdout.on('data', (d) => (botOut += d));
      await step(3);
      const seen = await A.evaluate(() => ({ players: VH.game.mp.puppets.players.size, cars: VH.game.mp.puppets.vehicles.size }));
      await A.evaluate(() => { const g = VH.game; g.cameraRig.yaw = 0; });
      const busy = await cpu();
      await step(2);
      const st = await A.evaluate(() => VH.game.mp.net.stats); // (per second, over the last second of ordinary steps)
      await shot(A, '14-seven-cars-A-1280');
      record('14. 6 bot cars and B round A on Medium: draw calls under 1,000', busy.calls < 1000 && seen.cars >= 6 && seen.players === 7, { base, busy, seen });
      record('14. CPU: the frame body costs ≤ 1.5 ms more with them (a busy machine noted)', busy.ms - base.ms <= 1.5, { base: +base.ms.toFixed(2), busy: +busy.ms.toFixed(2) });
      record('14. A sends at most 10 messages a second', st.upMsgs <= 10.5, st);
      drivers.kill('SIGINT');
      await sleep(500);
      console.log('  mp-bots: ' + botOut.trim().split('\n').slice(-4).join(' / '));
      await A.evaluate(() => { const g = VH.game; g.settings.set('graphics.quality', 'low'); if (g.applySettings) g.applySettings(); });
    } else {
      for (const b of bs) b.close();
      nine[0].close();
    }
  }

  // ---------------------------------------------------------------- 11b. a closed tab
  if (want(11)) {
    await B.close();
    pages = [A];
    let gone = false;
    const t = Date.now();
    for (let k = 0; k < 120 && !gone; k++) {
      await step(0.1);
      gone = !(await remote(A, 'Bea'));
    }
    const fa = await A.evaluate(() => window.__feed.slice(-3).join(' | '));
    record('11. B closes its tab: A drops B within 11 s with a line', gone && Date.now() - t < 11000 && /Bea (left|lost connection)/.test(fa), { s: ((Date.now() - t) / 1000).toFixed(1), fa });
  }

  // ---------------------------------------------------------------- 13. after the session
  {
    await A.evaluate(() => VH.game.pause());
    await A.evaluate(() => VH.game.quitToTitle());
    await A.evaluate(() => VH.game.advance(0.2));
    const s = await A.evaluate(() => ({ state: VH.game.state, active: VH.game.mp.active, held: VH.game.input.held, mpOff: VH.game.systems.filter((x) => x.mpOff).length, ws: VH.game.mp.net, body: document.body.classList.contains('mp-online') }));
    record('13. Leave Multiplayer: the title, nothing online left', s.state === 'title' && !s.active && !s.held && s.mpOff === 0 && !s.ws && !s.body, s);
    const after = await A.evaluate(() => ({ save: localStorage.getItem('vicehaven.save.v1'), ach: localStorage.getItem('vicehaven.achievements.v1'), rec: localStorage.getItem('vicehaven.records.v1') }));
    record('13. after leaving: the story save, achievements and records still byte-identical', after.save === before.save && after.ach === before.ach && after.rec === before.rec);
    const c = await A.evaluate(() => {
      const g = VH.game;
      g.continueGame();
      g.advance(3);
      // The first gun he has, out: it must sit in Jay's own hand.
      const inv = Object.keys(g.combat.inventory || {}).filter((id) => id !== 'fists');
      if (inv.length) g.combat.select(inv[0]);
      let o = g.combat._model;
      while (o && o !== g.player.model.root) o = o.parent;
      return { state: g.state, money: g.player.money, name: g.player.name, weapon: g.combat.weapon.id, gun: !inv.length || !!o, clock: g.environment.clockRunning, held: g.input.held };
    });
    record('13. Continue loads the story save (its money, Jay with the gun in his hand)', c.money === 4321 && c.gun && !c.held && /Jay/.test(c.name), c);
  }
} catch (e) {
  record('mp-test ran to the end', false, String(e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e));
} finally {
  for (const p of pages) {
    try {
      const n = await p.evaluate(() => window.__net || []);
      if (n.length) console.log('  ' + p.label + ' link closes: ' + JSON.stringify(n));
    } catch (e) {}
  }
  const errs = pages.flatMap((p) => p.errs || []);
  record('no page errors', errs.length === 0, errs.slice(0, 5));
  if (browser) await browser.close();
  if (srv) srv.kill();
  const bad = results.filter((r) => !r.ok);
  console.log(`\nmp-test: ${results.length - bad.length}/${results.length} passed in ${((Date.now() - t0) / 1000).toFixed(0)} s` + (bad.length ? '\nFAILED:\n  ' + bad.map((r) => r.name).join('\n  ') : ''));
  process.exit(bad.length ? 1 : 0);
}
