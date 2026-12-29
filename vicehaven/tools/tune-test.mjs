/*
 * tools/tune-test.mjs — the tuning check: Torque Monkeys (tuneshops.js), the parts (tuning.js), the lock-up (garage.js).
 *
 *   cd /home/user/gta6-wild/<team> && timeout 1500 /home/user/gta6-wild/vb nice -n -10 node vicehaven/tools/tune-test.mjs
 *   SHOTS=1 ...   also writes pictures (the menu, the car) to SHOTS_DIR (default <os tmp>/vicehaven-shots/tune-*.png)
 *
 * Plays it through real key presses (tools/headless.mjs: T.hold / T.press on the real bindings): drives a car
 * into the Ironside bay (W, then S to stop), the menu opens round it with its own camera; W / S move down the
 * rows, A / D try options on the car, E buys (money, the bill, the Rep XP, the achievements), Space leaves (the
 * car as bought, nothing unpaid left on it). Measures 0-100 km/h and the top speed on the longest straight road
 * for every engine level (and the turbo), braking from 100, and the grip of the tyres. Then: the plate (a rude
 * one refused, the filter is the chat's), bikes (their rows only), a police car (refused), the police watching
 * (refused), the save (the car Jay sits in keeps its tuning; an old save without it loads), the lock-up (bought
 * at its board with E, a car driven in and left is kept, gone from the street when Jay is far, back in its bay
 * with its mods when he returns, saved and loaded, Dee's delivery, a tuned car left behind towed home), the
 * neon key, the online look (15 bits), the draw calls of a tuned car, and a new game leaving nothing behind.
 * Prints PASS/FAIL; exit code 1 on a FAIL.
 */
import { boot, shot, OUT } from './headless.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { buildTextFilter } from './build-textfilter.mjs';

const results = [];
function record(name, ok, detail) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  — ' + JSON.stringify(detail) : ''));
}
const SHOTS = !!process.env.SHOTS;
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

// The plate filter is the server's own, copied (lib/textfilter.js): it must be up to date.
record('js/lib/textfilter.js is current with server/filter.mjs (tools/build-textfilter.mjs)', fs.readFileSync(path.join(ROOT, 'js/lib/textfilter.js'), 'utf8') === buildTextFilter());

const { b, p, errs } = await boot(1280, 720, 'medium');
const adv = (s) => p.evaluate((s) => VH.game.advance(s), s);
const snap = async (name) => {
  if (!SHOTS) return;
  await p.evaluate(() => { const g = VH.game; if (g.cameraShot) for (let i = 0; i < 90; i++) g.cameraShot(1 / 60, g.renderer.camera); });
  await shot(p, 'tune-' + name);
};

// In-page helpers.
await p.evaluate(() => {
  const g = VH.game;
  window.TT = {
    shop(i) { return g.layout.tuneshops[i]; },
    /** Put Jay in a fresh car of `type` on the road in front of shop i, facing its door. */
    carAt(type, i, back, color) {
      const s = g.layout.tuneshops[i];
      const dx = Math.sin(s.yawIn), dz = Math.cos(s.yawIn);
      const x = s.door.x - dx * (back || 16), z = s.door.z - dz * (back || 16);
      if (g.player.inVehicle) g.vehicles.exitVehicle(true);
      g.player.teleport(x + dz * 3, z - dx * 3, s.yawIn, g.physics.groundHeight(x + dz * 3, z - dx * 3, 2));
      const v = g.vehicles.spawn(type, x, z, s.yawIn, { color, persistent: true, y: g.physics.groundHeight(x, z, 2) });
      g.vehicles.beginEnter({ v, side: 1, x: g.player.pos.x, z: g.player.pos.z });
      g.vehicles._finishEnter();
      g.advance(0.3);
      return v;
    },
    /** Drive in gently (W, easing off over 5 m/s), then S to stop. */
    driveIn(v, i) {
      const s = g.layout.tuneshops[i];
      const dx = Math.sin(s.yawIn), dz = Math.cos(s.yawIn);
      const along = () => (v.pos.x - s.centre.x) * dx + (v.pos.z - s.centre.z) * dz;
      for (let k = 0; k < 160; k++) {
        if (v.speed < 5) T.hold('moveForward'); else T.release('moveForward');
        g.advance(0.1);
        if (along() > -2.5) break;
      }
      T.release('moveForward');
      T.hold('moveBack');
      for (let k = 0; k < 60 && v.speed > 0.2; k++) g.advance(0.05);
      T.release('moveBack');
      g.advance(0.6);
      return { menu: !!g.tuneShops.menu, along: +along().toFixed(2), speed: +v.speed.toFixed(2) };
    },
    /** Jay walks up to v and gets in. */
    enter(v) {
      if (g.player.inVehicle) g.vehicles.exitVehicle(true);
      const lx = Math.cos(v.yaw) * 2.6, lz = -Math.sin(v.yaw) * 2.6;
      g.player.teleport(v.pos.x + lx, v.pos.z + lz, v.yaw, g.physics.groundHeight(v.pos.x + lx, v.pos.z + lz, 2));
      g.advance(0.2);
      g.vehicles.beginEnter({ v, side: 1, x: g.player.pos.x, z: g.player.pos.z });
      g.vehicles._finishEnter();
      g.advance(0.3);
      return g.player.vehicle === v;
    },
    row() { const m = g.tuneShops.menu; return m ? m.rows[m.row].id : null; },
    goRow(id) {
      const ts = g.tuneShops;
      for (let n = 0; n < 40 && ts.menu && ts.menu.rows[ts.menu.row].id !== id; n++) {
        T.press('moveBack');
        g.advance(0.05);
      }
      return this.row();
    },
    /** A/D n times (negative: left). */
    opt(n) {
      for (let k = 0; k < Math.abs(n); k++) {
        T.press(n > 0 ? 'moveRight' : 'moveLeft');
        g.advance(0.05);
      }
    },
    /** E (the real key: interaction.update hands it to the menu as interaction:idle). */
    buy() {
      T.press('interact');
      g.advance(0.4);
    },
    /** Space: done. */
    done() {
      T.hold('jump');
      g.advance(0.1);
      T.release('jump');
      g.advance(0.2);
    },
    /** The longest straight road (for the speed runs): [x0, z0, x1, z1]. */
    straight() {
      let best = null, bl = 0;
      for (const r of g.roadnet.roads) {
        const len = r.to - r.from;
        if (len > bl && (r.width || 14) >= 14) {
          bl = len;
          best = r;
        }
      }
      const off = (best.width || 14) * 0.25;
      return best.axis === 'x' ? [best.from + 20, best.coord + off, best.to - 20, best.coord + off] : [best.coord + off, best.from + 20, best.coord + off, best.to - 20];
    },
    /** 0-100 km/h (s), the top speed (km/h) and 100-0 (m) of v on the straight, traffic cleared. */
    run(v) {
      const [x0, z0, x1, z1] = this.straight();
      const yaw = Math.atan2(x1 - x0, z1 - z0);
      g.traffic.enabled = false;
      for (const o of g.vehicles.list.slice()) if (o !== v && !o.persistent) g.vehicles.remove(o);
      g.crowd && g.crowd.clear && g.crowd.clear();
      v.place(x0, z0, yaw, g.physics.groundHeight(x0, z0, 3));
      v.repair();
      g.player.teleport && null;
      g.advance(0.3);
      let t = 0, t100 = null, top = 0;
      const len = Math.hypot(x1 - x0, z1 - z0);
      T.hold('moveForward');
      while (t < 40) {
        g.advance(0.05);
        t += 0.05;
        const s = v.speed * 3.6;
        if (t100 === null && s >= 100) t100 = t;
        top = Math.max(top, s);
        const done = (v.pos.x - x0) * Math.sin(yaw) + (v.pos.z - z0) * Math.cos(yaw);
        if (done > len - 150) break;
      }
      T.release('moveForward');
      // Braking from 100: back to the start, up to 100, then S.
      v.place(x0, z0, yaw, g.physics.groundHeight(x0, z0, 3));
      g.advance(0.2);
      T.hold('moveForward');
      for (let k = 0; k < 400 && v.speed * 3.6 < 100; k++) g.advance(0.05);
      T.release('moveForward');
      const bx = v.pos.x, bz = v.pos.z;
      T.hold('moveBack');
      for (let k = 0; k < 300 && v.vF > 0.3; k++) g.advance(0.02);
      T.release('moveBack');
      const brake = Math.hypot(v.pos.x - bx, v.pos.z - bz);
      g.traffic.enabled = true;
      return { t100: t100 === null ? null : +t100.toFixed(2), top: Math.round(top), brake: +brake.toFixed(1), road: [x0, z0, x1, z1].map(Math.round) };
    },
  };
});

try {
  // ------------------------------------------------------------------ the shops on the map
  const world = await p.evaluate(() => {
    const g = VH.game;
    const blips = g.blips().filter((b) => b.type === 'tune' || b.type === 'garage').map((b) => b.type + ':' + b.label);
    return { n: (g.layout.tuneshops || []).length, ids: (g.layout.tuneshops || []).map((s) => s.id + ' ' + s.district), places: ['tune_ironside', 'tune_southgate'].map((id) => !!g.places.get(id)), blips, lock: !!(g.garage && g.garage.ok) };
  });
  record('two Torque Monkeys shops (Ironside with the lock-up, Southgate), places, map blips', world.n === 2 && world.places.every(Boolean) && world.blips.filter((b) => b.startsWith('tune:')).length === 2 && world.blips.some((b) => b.startsWith('garage:')) && world.lock, world);

  // ------------------------------------------------------------------ drive in, the menu
  await p.evaluate(() => { VH.game.player.money = 500000; window._v = TT.carAt('vireo', 0, 16, 0x1f6fd1); });
  const stock = await p.evaluate(() => TT.run(window._v));
  record('stock Vireo GT on the straight: 0-100 and top speed measured', stock.t100 > 0 && stock.top > 150, stock);
  await p.evaluate(() => { const v = window._v; const g = VH.game; const s = TT.shop(0); const dx = Math.sin(s.yawIn), dz = Math.cos(s.yawIn); v.place(s.door.x - dx * 16, s.door.z - dz * 16, s.yawIn, g.physics.groundHeight(s.door.x - dx * 16, s.door.z - dz * 16, 2)); VH.game.advance(0.5); });
  const din = await p.evaluate(() => TT.driveIn(window._v, 0));
  const menu = await p.evaluate(() => { const g = VH.game; const m = g.tuneShops.menu; return { open: !!m, rows: m ? m.rows.length : 0, frozen: !!g.frozenControls, shot: !!g.cameraShot, panel: document.querySelector('.tune-menu').classList.contains('visible'), car: document.querySelector('.tune-car').textContent }; });
  record('drive into the bay with W and stop with S: the menu opens (19 rows, the car held, its own camera)', din.menu && menu.rows === 19 && menu.frozen && menu.shot && menu.panel, { din, menu });
  await snap('menu');
  // The camera stays inside the bay, round the car.
  const cam = await p.evaluate(() => {
    const g = VH.game, s = TT.shop(0), K = VH.Stores.kit, c = g.renderer.camera.position;
    const out = [];
    for (const id of ['engine', 'wheels', 'spoiler', 'neon', 'plate']) {
      TT.goRow(id);
      for (let i = 0; i < 150; i++) g.cameraShot(1 / 60, g.renderer.camera);
      const [u, q] = K.local(s.f, c.x, c.z);
      out.push([id, u > s.bay.u0 && u < s.bay.u1 && q < s.vb1, +Math.hypot(c.x - window._v.pos.x, c.z - window._v.pos.z).toFixed(1)]);
    }
    return out;
  });
  record('the menu camera eases round the car to each part and never leaves the bay (out of the door at most)', cam.every((r) => r[1] && r[2] > 2.5 && r[2] < 9), cam);

  // Performance, bought with the keys.
  const perf = await p.evaluate(() => {
    const g = VH.game, v = window._v, m0 = g.player.money;
    const xp0 = g.rep.total;
    const got = [];
    let costs = 0;
    VH.events.on('tune:bought', (e) => {
      got.push(e.cat + ':' + e.opt + ':' + e.cost);
      costs += e.cost;
    });
    const level0 = g.rep.level;
    TT.goRow('engine'); TT.opt(4); TT.buy();
    TT.goRow('turbo'); TT.opt(1); TT.buy();
    TT.goRow('brakes'); TT.opt(3); TT.buy();
    TT.goRow('nitro'); TT.opt(3); TT.buy();
    TT.goRow('tyres'); TT.opt(2); TT.buy();
    TT.goRow('susp'); TT.opt(3); TT.buy();
    // (A Rep level-up on the way pays $200 x the level: the bill is what the shop took.)
    let bonus = 0;
    for (let l = level0 + 1; l <= g.rep.level; l++) bonus += 200 * l;
    return { mods: v.mods, spent: m0 - g.player.money + bonus, costs, got, xp: g.rep.total - xp0, levels: [level0, g.rep.level] };
  });
  const want = 26000 + 12000 + 8500 + 16000 + 5000 + 3200;
  record('performance bought with A/D and E: engine Mk IV, turbo, race brakes, race nitro, slicks, coilovers; the bill right; Rep XP', perf.mods && perf.mods.engine === 4 && perf.mods.turbo === 1 && perf.mods.brakes === 3 && perf.mods.nitro === 3 && perf.mods.tyres === 2 && perf.mods.susp === 3 && perf.costs === want && perf.spent === want && perf.got.length === 6 && perf.xp > 0, perf);
  // Looks, with a try-on that's put back when left unbought.
  const looks = await p.evaluate(() => {
    const g = VH.game, v = window._v;
    TT.goRow('wheels'); TT.opt(3); const tried = v.model.wheelStyle; TT.goRow('spoiler'); const back = v.model.wheelStyle;
    TT.opt(4); TT.buy();
    TT.goRow('bonnet'); TT.opt(3); TT.buy();
    TT.goRow('bumper'); TT.opt(3); TT.buy();
    TT.goRow('c1'); TT.opt(1); TT.buy();
    TT.goRow('finish'); TT.opt(4); TT.buy();
    TT.goRow('livery'); TT.opt(4); TT.buy();
    TT.goRow('neon'); TT.opt(1); TT.buy();
    TT.goRow('tint'); TT.opt(2); TT.buy();
    TT.goRow('horn'); TT.opt(6); TT.buy();
    TT.goRow('smoke'); // (Performance: up the list)
    return { tried, back, mods: v.mods, kit: !!(v.model.kitPaint && v.model.kitPaint.visible && v.model.kitTrim && v.model.kitTrim.visible), liv: v.model._liv, fin: v.model._finishSet, neon: v.neon, horn: v.hornStyle, tint: v.model.tint };
  });
  record('rims tried on with A/D go back when the row is left unbought', looks.tried === 'mag' && looks.back === null, looks);
  record('looks bought: GT wing, scoop, race kit, paint, pearl, flames, neon, tint, the musical horn (on the model and the car)', looks.mods.spoiler === 4 && looks.mods.bonnet === 3 && looks.mods.bumper === 3 && typeof looks.mods.c1 === 'number' && looks.mods.finish === 4 && looks.mods.livery === 4 && looks.mods.neon === 1 && looks.mods.tint === 2 && looks.mods.horn === 6 && looks.kit && looks.liv && looks.liv.id === 4 && looks.fin === 'pearl' && !!looks.neon && looks.horn === 'tune' && looks.tint === 2, looks);
  await snap('looks');
  // The plate: rude refused, fine accepted (typed into the plate box).
  const plate = await p.evaluate(async () => {
    const g = VH.game, ts = g.tuneShops, v = window._v;
    TT.goRow('plate');
    TT.buy(); // E: the box opens
    const typing = ts.menu.typing;
    const box = document.querySelector('.tune-plate input');
    const type = (t) => { box.value = t; box.dispatchEvent(new Event('input')); box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); g.advance(0.2); };
    type('SH1TE');
    const rude = v.mods.plate || '';
    TT.buy();
    type('monkey 1');
    return { typing, rude, plate: v.mods.plate, mesh: !!(v.model.plateMesh && v.model.plateMesh.visible) };
  });
  record('custom plate: typed in, a rude one refused (the chat filter), a clean one fitted on the car', plate.typing && plate.rude === '' && plate.plate === 'MONKEY 1' && plate.mesh, plate);
  // Space: done. Nothing unpaid left on the car, controls back.
  const out = await p.evaluate(() => {
    const g = VH.game, v = window._v;
    TT.goRow('wheels'); TT.opt(5); // tried on, not bought
    TT.done();
    return { menu: !!g.tuneShops.menu, frozen: !!g.frozenControls, shot: !!g.cameraShot, wheels: v.model.wheelStyle, mods: v.mods, open: document.body.classList.contains('tune-open') };
  });
  record('Space leaves the menu: controls and camera back, the unbought rims taken off again', !out.menu && !out.frozen && !out.shot && out.wheels === null && !out.mods.wheels && !out.open, out);
  const again = await p.evaluate(() => { VH.game.advance(1); return !!VH.game.tuneShops.menu; });
  record('the menu does not come straight back while the car is still in the bay', !again);
  const ach = await p.evaluate(() => { const A = VH.game.achievements; return ['tune_first', 'tune_max', 'tune_show'].map((id) => [id, A.has(id)]); });
  record('achievements: Monkey Business and Fully Loaded', ach[0][1] && ach[1][1], ach);

  // ------------------------------------------------------------------ the numbers on the road
  const tuned = await p.evaluate(() => TT.run(window._v));
  record('tuned (Mk IV, turbo, race brakes, slicks): faster to 100, a higher top speed, a shorter stop', tuned.t100 < stock.t100 * 0.85 && tuned.top > stock.top + 15 && tuned.brake < stock.brake, { stock, tuned });
  const levels = await p.evaluate(() => {
    const g = VH.game;
    const out = [];
    for (const [engine, turbo] of [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [4, 1]]) {
      const v = TT.carAt('halcyon', 0, 30);
      VH.Tuning.apply(v, { engine, turbo });
      const r = TT.run(v);
      out.push({ engine, turbo, t100: r.t100, top: r.top });
      g.vehicles.exitVehicle(true);
      g.vehicles.remove(v);
    }
    return out;
  });
  const mono = levels.every((r, i) => i === 0 || (r.t100 <= levels[i - 1].t100 + 0.05 && r.top >= levels[i - 1].top - 1));
  record('every engine level (and the turbo) is quicker than the one before (Halcyon Merrow, 0-100 s / top km/h)', mono && levels[5].t100 < levels[0].t100 * 0.8, levels);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'tune-speeds.json'), JSON.stringify({ stock, tuned, levels }, null, 1));
  const grip = await p.evaluate(() => {
    const out = {};
    for (const [name, mods] of [['stock', {}], ['race', { tyres: 2, susp: 3 }], ['drift', { tyres: 3 }]]) {
      const v = TT.carAt('drifter', 0, 30);
      VH.Tuning.apply(v, mods);
      out[name] = { mu: +v.mu.toFixed(3), drift: v.driftGrip, h: +v.tune.h.toFixed(3), ride: v.model.rideY };
      VH.game.vehicles.exitVehicle(true);
      VH.game.vehicles.remove(v);
    }
    return out;
  });
  record('tyres and suspension change the handling (race: more grip, lower; drift: the tail lets go)', grip.race.mu > grip.stock.mu && grip.race.h < grip.stock.h && grip.drift.drift < 1 && grip.race.ride < 0, grip);

  // ------------------------------------------------------------------ neon, turbo, save
  const neon = await p.evaluate(() => {
    const g = VH.game;
    // (A fresh one with the same work: the speed runs may have knocked the first about.)
    const old = window._v;
    const v = TT.carAt('vireo', 0, 24, old.model.color);
    VH.Tuning.apply(v, old.mods);
    if (!old.removed && old !== v) g.vehicles.remove(old);
    window._v = v;
    const inCar = g.player.vehicle === v;
    const a = v.neonOn;
    T.press('neon');
    g.advance(0.2);
    const b2 = v.neonOn;
    T.press('neon');
    g.advance(0.2);
    // The turbo spools with throttle and revs.
    T.hold('moveForward');
    g.advance(2.5);
    const spool = g.tuning.spool, pm = v.powerMul;
    T.release('moveForward');
    g.advance(1.5);
    return { inCar, a, b: b2, c: v.neonOn, spool: +spool.toFixed(2), powerMul: +pm.toFixed(2), after: +g.tuning.spool.toFixed(2), frozen: !!g.frozenControls, turbo: v.turbo };
  });
  record('the neon key (U) switches the underglow off and on', neon.a === true && neon.b === false && neon.c === true, neon);
  record('the turbo spools up with throttle (more pull) and back down off it', neon.spool > 0.4 && neon.powerMul > 1.08 && neon.after < 0.15, neon);
  const save = await p.evaluate(() => {
    const g = VH.game;
    const data = g.missions._saveData();
    const mods = JSON.stringify(data.vehicle && data.vehicle.mods);
    g.vehicles.exitVehicle(true);
    g.vehicles.remove(window._v);
    g.missions.load(data);
    g.advance(0.5);
    const v = g.player.vehicle;
    window._v = v;
    const ok = v && JSON.stringify(v.mods) === mods && v.model.kitPaint && v.model.kitPaint.visible && v.topSpeed > v._tuneBase.topSpeed;
    // An old save: no mods anywhere.
    const old = JSON.parse(JSON.stringify(data));
    delete old.vehicle.mods;
    delete old.systems.tuneshops;
    delete old.systems.garage;
    let oldOk = true;
    try {
      g.vehicles.exitVehicle(true);
      g.vehicles.remove(v);
      g.missions.load(old);
      g.advance(0.3);
      oldOk = !!g.player.vehicle && !g.player.vehicle.mods && g.garage.owned === false;
      g.vehicles.exitVehicle(true);
      g.vehicles.remove(g.player.vehicle || {});
      g.missions.load(data);
      g.advance(0.3);
      window._v = g.player.vehicle;
    } catch (e) {
      oldOk = 'threw ' + e.message;
    }
    return { mods, ok: !!ok, oldOk };
  });
  record('a save keeps the tuning of the car Jay sits in (physics and looks back on load)', save.ok, save);
  record('an old save (no tuning, no lock-up) loads', save.oldOk === true, save.oldOk);

  // ------------------------------------------------------------------ refusals, bikes
  const refuse = await p.evaluate(() => {
    const g = VH.game;
    const cop = TT.carAt('interceptor', 1, 16);
    const a = TT.driveIn(cop, 1);
    g.vehicles.exitVehicle(true);
    g.vehicles.remove(cop);
    const car = TT.carAt('pipit', 1, 16);
    g.police.setLevel(2);
    g.police.fixT = 60; // (the callers have him: seen)
    g.police._sawPlayer();
    const b2 = TT.driveIn(car, 1);
    g.police.fixT = 0;
    g.police.setLevel(0);
    g.police.seen = false;
    g.advance(0.2);
    // Out of the bay and back in: now it opens.
    T.hold('moveBack');
    g.advance(2.5);
    T.release('moveBack');
    T.hold('moveForward');
    g.advance(0.2);
    T.release('moveForward');
    for (let k = 0; k < 40 && car.speed > 0.2; k++) { T.hold('moveBack'); g.advance(0.05); }
    T.release('moveBack');
    const c = TT.driveIn(car, 1);
    TT.done();
    g.vehicles.exitVehicle(true);
    g.vehicles.remove(car);
    return { police: a.menu, watched: b2.menu, later: c.menu };
  });
  record('a police car is turned away; so is any car with the police watching', !refuse.police && !refuse.watched && refuse.later, refuse);
  const bike = await p.evaluate(() => {
    const g = VH.game;
    const v = TT.carAt('kestrel', 1, 16);
    const d = TT.driveIn(v, 1);
    const m = g.tuneShops.menu;
    const rows = m ? m.rows.map((r) => r.id) : [];
    if (m) { TT.goRow('engine'); TT.opt(2); TT.buy(); TT.goRow('c1'); TT.opt(3); TT.buy(); TT.done(); }
    const r = { menu: d.menu, rows, mods: v.mods, colour: v.model.color };
    g.vehicles.exitVehicle(true);
    g.vehicles.remove(v);
    return r;
  });
  record('a motorbike gets its own rows (engine, brakes, tyres, smoke, paint, horn) and they fit', bike.menu && bike.rows.join() === 'engine,brakes,tyres,smoke,c1,horn' && bike.mods && bike.mods.engine === 2 && typeof bike.mods.c1 === 'number' && bike.colour === bike.mods.c1, bike);

  // ------------------------------------------------------------------ the lock-up
  const buy = await p.evaluate(() => {
    const g = VH.game, s = TT.shop(0), G = g.garage;
    if (g.player.inVehicle) g.vehicles.exitVehicle(true);
    const dx = Math.sin(s.yawIn), dz = Math.cos(s.yawIn);
    const x = s.forSale.x - dx * 1.4, z = s.forSale.z - dz * 1.4;
    g.player.teleport(x, z, s.yawIn, g.physics.groundHeight(x, z, 2));
    g.advance(0.5);
    let paid = 0;
    VH.events.on('money:changed', (e) => {
      if (e.reason === 'lock-up') paid -= e.delta;
    });
    T.press('interact');
    g.advance(0.5);
    return { owned: G.owned, paid, board: G._board ? G._board.visible : null };
  });
  record('the lock-up is bought with E at its For Sale board (and the board comes down)', buy.owned && buy.paid === 40000 && buy.board === false, buy);
  const store = await p.evaluate(() => {
    const g = VH.game, s = TT.shop(0), G = g.garage;
    // A tuned Vireo of Jay's (the earlier one was left in Ironside and cleared away as any abandoned car):
    // into the lock-up through its door (it rolls up), then out of the car.
    const mods = window._v.mods;
    const v = g.vehicles.spawn('vireo', s.door.x, s.door.z - 30, 0, { persistent: true, color: window._v.model.color, y: 0.2 });
    VH.Tuning.apply(v, mods);
    window._v = v;
    const dx = Math.sin(s.yawIn), dz = Math.cos(s.yawIn);
    v.place(s.lockDoor.x - dx * 12, s.lockDoor.z - dz * 12, s.yawIn, g.physics.groundHeight(s.lockDoor.x - dx * 12, s.lockDoor.z - dz * 12, 2));
    const entered = TT.enter(v);
    g.advance(2.0);
    const door = G._door;
    const along = () => (v.pos.x - s.lockCentre.x) * dx + (v.pos.z - s.lockCentre.z) * dz;
    for (let k = 0; k < 160 && along() < 0.5; k++) {
      if (v.speed < 4) T.hold('moveForward'); else T.release('moveForward');
      g.advance(0.1);
    }
    T.release('moveForward');
    T.hold('moveBack');
    for (let k = 0; k < 60 && v.speed > 0.2; k++) g.advance(0.05);
    T.release('moveBack');
    T.press('vehicle');
    g.advance(3);
    const [lu, lq] = VH.Stores.kit.local(s.f, v.pos.x, v.pos.z);
    return { entered, removed: !!v.removed, wrecked: v.wrecked, at: [+lu.toFixed(1), +lq.toFixed(1)], door, inCar: g.player.inVehicle, cars: G.cars.length, kept: G.slots.some((sl) => sl.v === v), mods: G.cars[0] && G.cars[0].mods };
  });
  record('the lock-up door rolls up for Jay; a car driven in and left (F) is kept, mods and all', store.door < 0.1 && !store.inCar && store.cars === 1 && store.kept && store.mods && store.mods.engine === 4, store);
  const away = await p.evaluate(() => {
    const g = VH.game, G = g.garage, s = TT.shop(0);
    g.player.teleport(s.lockCentre.x + 400, s.lockCentre.z - 600, 0, g.physics.groundHeight(s.lockCentre.x + 400, s.lockCentre.z - 600, 60));
    g.advance(1.5);
    const gone = !G.slots.some((sl) => sl.v) && g.vehicles.list.every((v) => v !== window._v || v.removed) && G.cars.length === 1;
    const saved = JSON.parse(JSON.stringify(G.serialize()));
    g.player.teleport(s.door.x, s.door.z, 0, g.physics.groundHeight(s.door.x, s.door.z, 2));
    g.advance(1.5);
    const sl = G.slots.find((q) => q.v);
    const back = sl && sl.v && JSON.stringify(sl.v.mods) === JSON.stringify(G.cars[0].mods) && !!sl.v.model.kitPaint;
    const at = sl && s.lockSpots[G.slots.indexOf(sl)]; // (the bay it was left in)
    const spot = sl && Math.hypot(sl.v.pos.x - at.x, sl.v.pos.z - at.z) + Math.abs(sl.v.pos.y - 0.15);
    // Save and load it.
    G.load(saved);
    g.advance(1);
    return { gone, back: !!back, spot: spot && +spot.toFixed(2), saved: saved.cars.length, owned: saved.owned, after: G.cars.length, real: G.slots.filter((q) => q.v).length };
  });
  record('far away the kept car is just a list; back near, it is parked in its bay with its mods; saved and loaded', away.gone && away.back && away.spot < 0.5 && away.saved === 1 && away.owned && away.after === 1 && away.real === 1, away);
  const deliver = await p.evaluate(() => {
    const g = VH.game, G = g.garage, s = TT.shop(0);
    // Out on the edge of Southgate, on foot: the phone's Garage app, Dee brings it.
    const t = TT.shop(1);
    g.player.teleport(t.door.x, t.door.z - 6, 0, g.physics.groundHeight(t.door.x, t.door.z - 6, 2));
    g.advance(1.0);
    g.phone.open('garage');
    const rows = document.querySelectorAll('.ph-garage-car').length;
    const m0 = g.player.money;
    const r = G.deliver(0);
    g.phone.close(true);
    g.advance(16);
    const d = G.delivery;
    const v = d && d.v;
    const dist = v ? Math.hypot(v.pos.x - g.player.pos.x, v.pos.z - g.player.pos.z) : null;
    const blip = g.blips().some((b) => b.type === 'garage' && /Your/.test(b.label) && b.flash);
    if (v) TT.enter(v);
    return { rows, r, fee: m0 - g.player.money, dist: dist && Math.round(dist), mods: v && v.mods && v.mods.engine, blip, after: G.cars.length, done: !G.delivery };
  });
  record('the Garage app lists the car; Dee delivers it to a kerb near Jay for $500, on the map until he gets in', deliver.rows >= 2 && deliver.r === true && deliver.fee === 500 && deliver.dist > 15 && deliver.dist < 130 && deliver.mods === 4 && deliver.blip && deliver.after === 0 && deliver.done, deliver);
  const tow = await p.evaluate(() => {
    const g = VH.game, G = g.garage;
    const v = g.player.vehicle;
    g.vehicles.exitVehicle(true);
    g.advance(0.5);
    // Left behind: once Jay has taken another car far away, the traffic system clears it (as any abandoned car).
    const other = TT.carAt('pipit', 0, 30);
    g.vehicles.exitVehicle(true);
    g.advance(1);
    for (let k = 0; k < 20 && !v.removed; k++) g.advance(0.5);
    g.vehicles.remove(other);
    return { removed: !!v.removed, cars: G.cars.length, towed: G.towed, mods: G.cars[0] && G.cars[0].mods && G.cars[0].mods.engine };
  });
  record('a tuned car of Jay\'s left behind and cleared away is towed home to the lock-up', tow.removed && tow.cars === 1 && tow.towed === 1 && tow.mods === 4, tow);

  // ------------------------------------------------------------------ the holes TUNE-CHECK and TUNE-REVIEW found
  const holes = await p.evaluate(() => {
    const g = VH.game, G = g.garage, L = G.s;
    const r = {};
    g.player.money = 1000000;
    // A part tried on (Mk IV, A/D) is not in a save made while the menu is up; the bought ones are.
    let v = TT.carAt('pipit', 0, 18);
    g.tuneShops._used = null;
    TT.driveIn(v, 0);
    TT.goRow('engine');
    TT.opt(4);
    const d1 = g.missions._saveData().vehicle;
    r.tryOn = { menu: !!g.tuneShops.menu, tried: v.mods && v.mods.engine, saved: d1.mods ? d1.mods.engine || 0 : 0 };
    // A horn tried on is heard (held for its time in play seconds), and gone after Space.
    TT.goRow('horn');
    TT.opt(1);
    r.horn = { held: v.honkT > 0 && v.horn, style: v.hornStyle };
    TT.done();
    r.horn.after = [v.hornStyle, v.honkT];
    // A respray after a visit is kept at the next visit (the car's own colour is the new one).
    v.model.setColor(0x2aa84a);
    VH.events.emit('respray:done', { v, color: 0x2aa84a, name: 'Green' });
    g.tuneShops._used = null; // (as if driven out and back in)
    g.advance(0.6);
    r.respray = { menu: !!g.tuneShops.menu, colour: v.model.color };
    TT.done();
    r.respray.after = v.model.color;
    // U on foot is dropped, not kept for the next car.
    g.vehicles.exitVehicle(); g.advance(0.6);
    VH.Tuning.apply(v, Object.assign({}, v.mods, { neon: 2 }));
    v.neonOn = true;
    T.press('neon'); g.advance(0.2);
    TT.enter(v);
    r.neonOn = v.neonOn;
    // A bike's tyres hold their grip on the road.
    const P = g.player.pos;
    const bk = g.vehicles.spawn('kestrel', P.x + 6, P.z + 6, 0, { persistent: true, y: g.physics.groundHeight(P.x + 6, P.z + 6, 2) });
    g.advance(0.2);
    const mu0 = bk.mu;
    VH.Tuning.apply(bk, { tyres: 2 });
    TT.enter(bk);
    T.hold('moveForward'); g.advance(1); T.release('moveForward'); g.advance(0.3);
    r.bike = { mu0: +mu0.toFixed(3), riding: +bk.mu.toFixed(3), surface: bk.surface };
    g.vehicles.exitVehicle(true); g.advance(0.3);
    g.vehicles.remove(bk);
    // The lock-up: two cars in their bays.
    const fill = () => {
      if (g.player.inVehicle) g.vehicles.exitVehicle(true);
      G.load({ owned: true, cars: [{ type: 'halcyon', mods: { engine: 2 } }, { type: 'vireo', mods: { engine: 4, neon: 2 } }] });
      for (const o of g.vehicles.list.slice()) if (Math.hypot(o.pos.x - L.lockCentre.x, o.pos.z - L.lockCentre.z) < 40) { o.jays = false; g.vehicles.remove(o); }
      g.player.teleport(L.lockDoor.x, L.lockDoor.z + 8, 0, g.physics.groundHeight(L.lockDoor.x, L.lockDoor.z + 8, 2));
      g.advance(1);
      return G.slots.filter((q) => q.v).length;
    };
    // Every car reset (a retry nearby): they stay, parked again.
    fill();
    g.resetCars(); g.advance(1);
    r.reset = [G.cars.length, G.slots.filter((q) => q.v && !q.v.removed).length];
    // Sat in and got out of in its bay: still parked, kept when Jay walks far off.
    const a = G.slots[0].v;
    TT.enter(a); g.vehicles.exitVehicle(); g.advance(0.6);
    r.sat = [a.role, a.persistent];
    g.player.teleport(L.lockCentre.x, L.lockCentre.z + 180, 0, g.physics.groundHeight(L.lockCentre.x, L.lockCentre.z + 180, 30)); g.advance(3);
    r.sat.push(G.cars.length);
    // Not there behind the shut door 75 m off (perf.mjs's Ironside spot), there at 40 m.
    g.player.teleport(-320, 1500, 0, g.physics.groundHeight(-320, 1500, 2)); g.advance(1);
    const far = G.slots.filter((q) => q.v).length;
    g.player.teleport(L.lockDoor.x, L.lockDoor.z + 30, 0, g.physics.groundHeight(L.lockDoor.x, L.lockDoor.z + 30, 2)); g.advance(1);
    r.near = { at75: far, d75: Math.round(Math.hypot(-320 - L.lockCentre.x, 1500 - L.lockCentre.z)), near: G.slots.filter((q) => q.v).length };
    // A save made sitting in a bay car keeps it once (as his car), and its bay.
    fill();
    TT.enter(G.slots[1].v);
    const sd = g.missions._saveData();
    r.inBay = { vehicle: sd.vehicle && sd.vehicle.type, lockup: sd.systems.garage.cars.map((c) => c.type + '@' + c.bay) };
    g.vehicles.exitVehicle(); g.advance(0.6);
    // A job car, the King of the Road car or a story car left in a bay is not the lock-up's.
    fill();
    G.load({ owned: true, cars: [] });
    const mk = (i, f) => { const at = L.lockSpots[i]; const o = g.vehicles.spawn('vireo', at.x, at.z, at.yaw, { y: g.physics.groundHeight(at.x, at.z, 1.5) }); f(o); return o; };
    mk(0, (o) => { o.missionOwned = true; o.role = 'mission'; o.persistent = true; });
    mk(1, (o) => { o.keep = true; o.storyName = 'Gold Vireo'; o.persistent = true; });
    g.advance(1.2);
    r.notMine = G.cars.length;
    // Dee's car waiting at the kerb is in a save (and comes again).
    fill();
    const t = TT.shop(1);
    g.player.teleport(t.door.x, t.door.z - 6, 0, g.physics.groundHeight(t.door.x, t.door.z - 6, 2)); g.advance(1.5);
    r.dee = { r: G.deliver(0) };
    g.advance(16);
    r.dee.waiting = !!(G.delivery && G.delivery.v);
    const gs = g.missions._saveData().systems.garage;
    r.dee.saved = gs.delivery && gs.delivery.type;
    G.load(gs);
    g.advance(10);
    r.dee.again = !!(G.delivery && G.delivery.v);
    if (r.dee.again) TT.enter(G.delivery.v);
    // A car of Jay's sold at a chop shop is gone, not towed home.
    const c = g.player.vehicle;
    const C = g.chopShops, cs = C.list[0];
    C.until = {};
    const towed = G.towed;
    if (c) {
      const cx = cs.door.x - Math.sin(cs.yawIn) * 12, cz = cs.door.z - Math.cos(cs.yawIn) * 12;
      c.place(cx, cz, cs.yawIn, g.physics.groundHeight(cx, cz, 2)); g.player.pos.copy(c.pos); g.advance(2);
      c.place(cs.centre.x, cs.centre.z, cs.yawIn, g.physics.groundHeight(cs.centre.x, cs.centre.z, 2)); g.player.pos.copy(c.pos);
      g.advance(9);
    }
    r.chop = { jays: !!(c && c.mods), sold: !!(c && c.removed), towed: G.towed - towed };
    return r;
  });
  record('a part only tried on is not in a save made with the menu up (Mk IV tried, nothing bought)', holes.tryOn.menu && holes.tryOn.tried === 4 && holes.tryOn.saved === 0, holes.tryOn);
  record('a horn tried on is held for its time, and gone (with its voice) after Space', holes.horn.held && holes.horn.style === 'truck' && holes.horn.after[0] === null && holes.horn.after[1] === 0, holes.horn);
  record('a respray after a visit stays at the next visit', holes.respray.menu && holes.respray.colour === 0x2aa84a && holes.respray.after === 0x2aa84a, holes.respray);
  record('U pressed on foot does not flip the neon of the next car', holes.neonOn === true, holes.neonOn);
  record('a bike\'s slicks keep their grip while riding', holes.bike.riding > holes.bike.mu0 * 1.1, holes.bike);
  record('the lock-up keeps its cars through a car reset nearby (a retry), parked again', holes.reset[0] === 2 && holes.reset[1] === 2, holes.reset);
  record('a stored car sat in and left in its bay stays parked and kept when Jay goes far', holes.sat[0] === 'parked' && holes.sat[1] === true && holes.sat[2] === 2, holes.sat);
  record('stored cars are not spawned behind the shut door at the Ironside perf spot, and are by the door', holes.near.at75 === 0 && holes.near.near === 2, holes.near);
  record('a save made sitting in a bay car holds it once (his car), the other in its bay', holes.inBay.vehicle === 'vireo' && holes.inBay.lockup.join() === 'halcyon@0', holes.inBay);
  record('a job car or the King of the Road car left in a bay is not kept', holes.notMine === 0, holes.notMine);
  record('Dee\'s car waiting at the kerb is in the save, and she brings it again after a load', holes.dee.r === true && holes.dee.waiting && holes.dee.saved === 'halcyon' && holes.dee.again, holes.dee);
  record('a car of Jay\'s sold at a chop shop is gone, not towed home', holes.chop.jays && holes.chop.sold && holes.chop.towed === 0, holes.chop);

  // ------------------------------------------------------------------ every road car
  const all = await p.evaluate(() => {
    const g = VH.game, T2 = VH.Tuning;
    const full = { engine: 4, turbo: 1, brakes: 3, susp: 2, nitro: 3, tyres: 3, smoke: 2, wheels: 8, spoiler: 3, bonnet: 1, bumper: 3, c1: 0x5b2394, c2: 0xffa31a, finish: 4, livery: 3, neon: 2, tint: 3, horn: 2, plate: 'TEST 1' };
    const out = { ok: [], refused: [], bad: [] };
    for (const id of VH.CarModels.list()) {
      const spec = VH.Vehicle.typeSpec(id);
      if (!spec || (spec.kind && spec.kind !== 'car' && spec.kind !== 'fleet' && spec.kind !== 'bike')) continue;
      let v = null;
      try {
        v = g.vehicles.spawn(id, 40, -150, 0, { persistent: true });
        const k = T2.kind(v);
        if (!k) {
          out.refused.push(id);
          continue;
        }
        const m = T2.apply(v, full);
        const kit = !!(v.model.kitPaint || v.model.kitTrim);
        if (!m || (k === 'car' && !kit)) out.bad.push(id + ': ' + JSON.stringify(m));
        else out.ok.push(id + (k === 'bike' ? '(bike)' : ''));
        T2.apply(v, {});
        if (v.mods || (v.model.kitTrim && v.model.kitTrim.visible)) out.bad.push(id + ' not stock again');
      } catch (e) {
        out.bad.push(id + ' threw ' + e.message);
      } finally {
        if (v) g.vehicles.remove(v);
      }
    }
    return out;
  });
  record('every road car takes the whole catalogue (and comes back to stock); bikes theirs; police and work vehicles turned away', all.bad.length === 0 && all.ok.length >= 20 && all.refused.includes('interceptor') && all.refused.includes('bus'), all);

  // ------------------------------------------------------------------ online look, draw calls
  const net = await p.evaluate(() => {
    const T2 = VH.Tuning;
    const m = { wheels: 10, spoiler: 4, neon: 3, susp: 2, livery: 4, engine: 4 };
    const bits = T2.pack(m);
    const u = T2.unpack(bits, 0xc8102e);
    const v = VH.game.vehicles.spawn('zephyr', 0, -150, 0, { persistent: true });
    const top0 = v.topSpeed;
    T2.lookOnline(v, bits, 0xc8102e);
    const r = { bits, fits: (bits << 1) < 65536, u, look: v.model.wheelStyle, top: v.topSpeed === top0, calls: v.model.meshes.length + [v.model.kitPaint, v.model.kitTrim, v.model.plateMesh].filter((x) => x && x.visible).length };
    VH.game.vehicles.remove(v);
    return r;
  });
  record('online: the look travels in 15 of the vehicle\'s kind bits (rims, wing, neon, ride, livery; the physics stay the driver\'s)', net.fits && net.u.wheels === 10 && net.u.spoiler === 4 && net.u.neon === 3 && net.u.susp === 2 && net.u.livery === 4 && !net.u.engine && net.look === 'turbine' && net.top, net);
  record('a fully tuned car is at most 10 draw calls (7 + the kit\'s 2 + a plate)', net.calls <= 10, net.calls);

  // ------------------------------------------------------------------ a new game
  const fresh = await p.evaluate(() => {
    const g = VH.game;
    const v = TT.carAt('vireo', 0, 16);
    TT.driveIn(v, 0);
    const open = !!g.tuneShops.menu;
    g.newGame();
    g.advance(2);
    return { open, menu: !!g.tuneShops.menu, frozen: !!g.frozenControls, shot: !!g.cameraShot, owned: g.garage.owned, cars: g.garage.cars.length, spent: g.tuneShops.spent, lockCars: g.vehicles.list.filter((q) => q.jays && q.persistent).length, cls: document.body.classList.contains('tune-open') };
  });
  record('a new game in the middle of the menu leaves nothing behind (menu, camera, controls, the lock-up and its cars)', fresh.open && !fresh.menu && !fresh.frozen && !fresh.shot && !fresh.owned && fresh.cars === 0 && fresh.spent === 0 && fresh.lockCars === 0 && !fresh.cls, fresh);
} catch (e) {
  console.log('FAIL (the test itself)', e);
  results.push({ name: 'test ran', ok: false });
}
record('no page errors', errs.length === 0, errs.slice(0, 5));
await b.close();
const bad = results.filter((r) => !r.ok);
console.log('\n[tune-test] ' + (results.length - bad.length) + '/' + results.length + ' passed' + (SHOTS ? ' (pictures in ' + OUT + ')' : ''));
process.exit(bad.length ? 1 : 0);
