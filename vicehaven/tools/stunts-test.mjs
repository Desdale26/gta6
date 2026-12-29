/*
 * tools/stunts-test.mjs — the WILD: STUNTS check (docs/dev/WILD.md, STUNTS): the street score,
 * the stunt physics (air control, two wheels, crash landings), the Gravity Yard stunt park
 * (loop, half-pipe, Wall of Death, the Colossus, the two-minute run) and the rampages.
 *
 *   cd /home/user/gta6-wild/stunts && timeout 1500 /home/user/gta6-wild/vb nice -n -10 node vicehaven/tools/stunts-test.mjs
 *   SHOTS=1 ...   also writes pictures to SHOTS_DIR (default <os tmp>/vicehaven-shots/stunts-*.png)
 *
 * Drives through real key presses (tools/headless.mjs: T.hold on the real bindings); a car is
 * set rolling at a speed and heading first (as if Jay had driven up to it), then the keys do the
 * rest. Rampage kills are dealt as Jay's own bullets (agent.damage with the player as the source).
 * Prints PASS/FAIL; exit code 1 on a FAIL.
 */
import { boot, shot, still } from './headless.mjs';

const results = [];
function record(name, ok, detail) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  — ' + JSON.stringify(detail) : ''));
}
const SHOTS = !!process.env.SHOTS;
const pic = async (name, cam) => (SHOTS ? (cam ? still(p, 'stunts-' + name, cam) : shot(p, 'stunts-' + name)) : null);

const { b, p, errs } = await boot(1280, 720, 'medium');
await p.evaluate(() => {
  const g = VH.game;
  window.EV = [];
  for (const n of ['stunt:air', 'stunt:two', 'stunt:crash', 'stunt:ride', 'streetscore:bank', 'streetscore:lost', 'stuntpark:start', 'stuntpark:done', 'rampage:start', 'rampage:done', 'rampage:fail']) {
    VH.events.on(n, (e) => EV.push(Object.assign({ n }, e && typeof e === 'object' ? { points: e.points, rolls: e.rolls, flips: e.flips, crash: e.crash, time: e.time, how: e.how, on: e.on, top: e.top, kind: e.el && e.el.kind, medal: e.medal, score: e.score, why: e.why, def: e.def && e.def.id, airTime: e.airTime } : {})));
  }
  // A car for Jay (the drifter: rear-wheel drive, light), and a way to set it rolling.
  window.CAR = null;
  window.PUT = (x, z, yaw, sp, type) => {
    let v = CAR;
    if (!v || v.wrecked || v.removed || (type && v.type !== type)) {
      if (g.player.inVehicle) g.vehicles.exitVehicle();
      g.advance(1.5);
      v = CAR = g.vehicles.spawn(type || 'drifter', x, z, yaw, { persistent: true });
    }
    if (g.player.vehicle !== v) {
      if (g.player.inVehicle) {
        g.vehicles.exitVehicle();
        g.advance(1.5);
      }
      v.place(x, z, yaw);
      g.player.teleport(x + Math.cos(yaw) * 2.6, z - Math.sin(yaw) * 2.6, 0, v.pos.y);
      g.advance(0.3);
      const t = g.vehicles.findEnterable(g.player.pos.x, g.player.pos.z, 6);
      if (t) g.vehicles.beginEnter(t);
      g.advance(2.5);
    }
    if (v.ride) VH.StuntPhys.detach(v, 'ground');
    v.pos.set(x, g.world.physics.groundHeight(x, z, 1.2), z);
    v.prevPos.copy(v.pos);
    v.yaw = v.prevYaw = yaw;
    v.vel.set(Math.sin(yaw) * sp, 0, Math.cos(yaw) * sp);
    v.omega = 0;
    v.pitch = v.roll = 0;
    v.grounded = true;
    v.airTime = 0;
    v.health = 1000;
    if (v.stunt) {
      v.stunt.tumble = 0;
      v.stunt.two = null;
    }
    EV.length = 0;
    return g.player.vehicle === v;
  };
  // Hold keys for a while; returns the car's track (time, x, y, z, speed, what it is on).
  window.RUN = (secs, keys, step) => {
    const v = CAR, out = [];
    T.release();
    if (keys && keys.length) T.hold(keys);
    step = step || 0.1;
    let t = 0;
    while (t < secs - 1e-6) {
      g.advance(step);
      t += step;
      const R = v.ride;
      out.push({ t: +t.toFixed(2), x: +v.pos.x.toFixed(1), y: +v.pos.y.toFixed(2), z: +v.pos.z.toFixed(1), sp: +Math.abs(v.vF).toFixed(1), on: R ? R.el.kind : v.grounded ? 'ground' : 'air', a: R ? +R.a.toFixed(1) : 0, roll: +v.roll.toFixed(2), pitch: +v.pitch.toFixed(2), hp: Math.round(v.health) });
    }
    T.release();
    return out;
  };
  // Hold W up the ramp till it leaves the ground, let go, then hold `keys` for up to `d` seconds in the air
  // (let go before then if it lands), and wait for the landing. Returns the landing's stunt:air and the damage.
  window.FLY = (keys, d, nitro) => {
    const v = CAR;
    T.release();
    T.hold(nitro ? ['moveForward', 'sprint'] : ['moveForward']);
    let t = 0;
    while (v.grounded && t < 6) { g.advance(0.05); t += 0.05; }
    T.release();
    g.advance(0.05);
    if (keys.length) T.hold(keys);
    let a = 0;
    while (a < d - 1e-6 && !v.grounded) { g.advance(0.05); a += 0.05; }
    T.release();
    t = 0;
    while (!v.grounded && t < 4) { g.advance(0.05); t += 0.05; }
    g.advance(0.3);
    return { air: EV.find((e) => e.n === 'stunt:air') || null, hp: Math.round(v.health), wrecked: !!v.wrecked };
  };
  window.SS = () => {
    const s = g.streetScore;
    return { c: s.c ? { base: Math.round(s.c.base), mult: s.c.mult, feed: s.c.feed.slice(), vis: s.root.classList.contains('visible') } : null, best: Object.assign({}, s.best), totals: Object.assign({}, s.totals) };
  };
});
const ev = () => p.evaluate(() => EV.slice());
const max = (rows, k) => rows.reduce((m, r) => Math.max(m, r[k]), -Infinity);

// ------------------------------------------------------------------ 1. the park is there
const park = await p.evaluate(() => {
  const g = VH.game, ph = g.world.physics, GY = VH.GravityYardPlan;
  return {
    built: !!g.world.gravityYardBuilt, sys: !!(g.gravityYard && g.gravityYard.built), ss: !!g.streetScore, rp: !!g.rampages, n: VH.Rampages.DEFS.length,
    place: !!(g.places && g.places.get('gravity_yard')),
    // The surfaces under a walker: the half-pipe deck, the kicker's lip, the Colossus's lip.
    deck: +ph.groundHeight(GY.PIPE.ox + 11, GY.PIPE.oz + 20, 20).toFixed(2),
    lip: +ph.groundHeight(GY.MEGA.x + 57.5, GY.MEGA.z, 20).toFixed(2),
    land: +ph.groundHeight(GY.MEGA.x + 76.5, GY.MEGA.z, 20).toFixed(2),
  };
});
record('the Gravity Yard is built on Freight Road, with its system, the street score and twelve rampages', park.built && park.sys && park.ss && park.rp && park.n === 12 && park.place, park);
record('the half-pipe deck and the Colossus are solid to stand on (6.65, 10.5, 9.5 m)', Math.abs(park.deck - 6.65) < 0.1 && Math.abs(park.lip - 10.5) < 0.2 && Math.abs(park.land - 9.5) < 0.2, park);
await pic('park', [-1060, 70, -900, -1180, 0, -770, 60]);

// ------------------------------------------------------------------ 2. the loop
await p.evaluate(() => PUT(-1268, -842, 0, 22));
let rows = await p.evaluate(() => RUN(4, ['moveForward'], 0.1));
let E = await ev();
let top = max(rows, 'y');
const rideOff = E.find((e) => e.n === 'stunt:ride' && !e.on);
record('the loop: in at 80 km/h with the throttle, right round (13 m up) and out on the exit lane', rows.some((r) => r.on === 'loop') && top > 12.5 && rideOff && rideOff.how === 'ground' && Math.abs(rows[rows.length - 1].x - -1260.5) < 1.5, { top, off: rideOff, end: rows[rows.length - 1] });
let S = await p.evaluate(() => SS());
record('the street score counts it: LOOP THE LOOP +2,500 on the meter', S.c && S.c.feed.some((f) => /LOOP THE LOOP/.test(f)) && S.c.vis && S.totals.loops === 1, S.c);
await p.evaluate(() => { CAR.vel.multiplyScalar(0.2); });
await p.evaluate(() => RUN(3.5, ['moveBack'], 0.25));
E = await ev();
const bank1 = E.find((e) => e.n === 'streetscore:bank');
record('easing off banks the combo (cash and Rep)', bank1 && bank1.points >= 2500, bank1);
// W kept down out of the loop: the exit lane ends in a tyre wall in front of the Colossus, a thump, not a wreck.
await p.evaluate(() => PUT(-1268, -842, 0, 22));
rows = await p.evaluate(() => RUN(9, ['moveForward'], 0.1));
record('the loop flat out and W kept down: caught by the tyre wall at the end of the exit lane (under 100 damage)', rows[rows.length - 1].hp > 900 && rows[rows.length - 1].z > -705 && rows[rows.length - 1].sp < 6, { end: rows[rows.length - 1] });
await p.evaluate(() => PUT(-1268, -836, 0, 11));
rows = await p.evaluate(() => RUN(8, [], 0.25));
E = await ev();
record('too slow (40 km/h, no throttle): up a little way, rolls back out, no harm', rows.some((r) => r.on === 'loop') && max(rows, 'y') < 9 && rows[rows.length - 1].on === 'ground' && rows[rows.length - 1].z < -812 && rows[rows.length - 1].hp === 1000, { top: max(rows, 'y'), end: rows[rows.length - 1] });

// ------------------------------------------------------------------ 3. the half-pipe
await p.evaluate(() => PUT(-1211, -840, 0, 16));
rows = await p.evaluate(() => RUN(0.7, ['moveForward', 'moveRight'], 0.1).concat(RUN(5, ['moveForward'], 0.2)));
E = await ev();
const vert = rows.filter((r) => r.on === 'pipe' && r.y > 7);
record('the half-pipe: up the wall, out over the lip and back in (still in the pipe, upright)', vert.length > 0 && max(rows, 'y') < 20 && rows.some((r, i) => i > 5 && r.on === 'pipe' && r.y < 1) && rows[rows.length - 1].hp > 900, { top: max(rows, 'y'), end: rows[rows.length - 1] });
await pic('pipe', [-1190, 12, -790, -1212, 5, -806, 60]);
S = await p.evaluate(() => SS());
record('VERT AIR scores', S.c && S.c.feed.some((f) => /VERT AIR/.test(f)), S.c && S.c.feed);
// Flat out with nitro up the wall in the last third of the pipe: a few metres over the lip, back in, never out past its end.
// (In at 108 km/h on a slant, it meets the far wall in the pipe's last third, with the end coming up.)
await p.evaluate(() => PUT(-1213.5, -846, 0.15, 30));
rows = await p.evaluate(() => RUN(4.5, ['moveForward', 'sprint'], 0.05).concat(RUN(2, ['moveBack'], 0.2)));
E = await ev();
const pipeOut = rows.filter((r) => r.z > -773 && r.y > 1);
record('flat out up the wall near the pipe\'s end: pops at most 7 m over the lip, comes back in (the end rail stops it running off), no flip, no crash', rows.some((r) => r.on === 'pipe' && r.y > 7 && r.z > -795) && max(rows, 'y') < 0.15 + 6.5 + 7 && pipeOut.length === 0 && !E.some((e) => e.n === 'stunt:crash') && !E.some((e) => e.n === 'stunt:air' && e.flips > 0) && rows[rows.length - 1].hp > 900, { top: max(rows, 'y'), out: pipeOut.slice(0, 3), end: rows[rows.length - 1], ev: E.filter((e) => /stunt:(air|crash)/.test(e.n)) });
// Leaving a ride into the air with W held doesn't flip the car (the key counts once let go and pressed again).
const held = await p.evaluate(() => {
  const g = VH.game, v = CAR;
  PUT(-1211, -840, 0, 12);
  T.hold(['moveForward']);
  for (let i = 0; i < 40 && !v.ride; i++) g.advance(0.05);
  g.advance(0.3);
  if (!v.ride) return { ride: false };
  VH.StuntPhys.detach(v, 'air');
  const S = v.stunt, hp = S.holdP;
  g.advance(0.6);
  T.release();
  return { ride: true, holdP: hp, pitch: +v.pitch.toFixed(2) };
});
record('W held as a car leaves a ride is ignored in the air till it\'s let go', held.ride && held.holdP === 1 && Math.abs(held.pitch) < 1, held);
await p.evaluate(() => RUN(3, ['moveBack'], 0.5));

// ------------------------------------------------------------------ 4. the Wall of Death
await p.evaluate(() => PUT(-1135, -835, 0, 20));
rows = await p.evaluate(() => RUN(1.6, ['moveForward'], 0.2).concat(RUN(1.6, ['moveForward', 'moveLeft'], 0.2), RUN(1.2, ['moveForward'], 0.2)));
const wall = rows.filter((r) => r.on === 'wall');
record('the Wall of Death: round the bank and up it under the rim (no higher than the top)', wall.length > 4 && max(wall, 'y') > 3 && max(rows, 'y') < 8, { top: max(rows, 'y'), n: wall.length });
S = await p.evaluate(() => SS());
record('WALL RIDE scores', S.c && S.c.feed.some((f) => /WALL RIDE/.test(f)), S.c && S.c.feed);
rows = await p.evaluate(() => RUN(6, ['moveForward'], 0.1));
record('out of the Wall of Death with W kept down: the tyre wall on the north fence catches it (under 100 damage)', rows[rows.length - 1].hp > 900 && rows[rows.length - 1].sp < 6, { end: rows[rows.length - 1], top: max(rows, 'sp') });
await p.evaluate(() => RUN(4, ['moveBack'], 0.5));

// ------------------------------------------------------------------ 5. the Colossus, a flip (W in the air)
await p.evaluate(() => PUT(-1290, -690, Math.PI / 2, 26));
rows = await p.evaluate(() => RUN(6, ['moveForward'], 0.2));
E = await ev();
let air = E.find((e) => e.n === 'stunt:air');
record('the Colossus flat out: a big launch (over 1.3 s in the air), flying straight with W still held, landed clean', air && air.airTime > 1.3 && max(rows, 'y') > 12 && !air.crash && air.flips === 0, { air, top: max(rows, 'y') });
rows = await p.evaluate(() => RUN(5, ['moveForward'], 0.1));
record('W kept down after the Colossus: the tyres at the end of the run-off catch it (car over 850)', rows[rows.length - 1].hp > 850 && rows[rows.length - 1].sp < 6, { end: rows[rows.length - 1] });
await p.evaluate(() => PUT(-1290, -690, Math.PI / 2, 26));
rows = await p.evaluate(() => RUN(2.8, ['moveForward'], 0.2).concat(RUN(0.15, [], 0.05), RUN(1.2, ['moveForward'], 0.1), RUN(2, [], 0.2)));
E = await ev();
air = E.find((e) => e.n === 'stunt:air');
record('W let go and pressed again in the air pitches the nose down (a front flip, or a crash landing if over-rotated)', air && (air.flips >= 1 || air.crash || Math.max(...rows.map((r) => r.pitch)) > 1.5), { air, rows: rows.filter((r, i) => i % 3 === 0).map((r) => [r.t, r.y, r.on, r.pitch]) });
await pic('mega');

// ------------------------------------------------------------------ 6. air control: a barrel roll off the Twister
await p.evaluate(() => PUT(-1218, -846, Math.PI / 2, 22));
rows = await p.evaluate(() => RUN(0.85, ['moveForward'], 0.1).concat(RUN(0.1, [], 0.05), RUN(0.9, ['moveLeft'], 0.1)));
const rolled = Math.max(...rows.map((r) => Math.abs(r.roll)));
record('A in the air rolls the car (the Twister starts it)', rolled > 0.7, { roll: rolled, rows: rows.filter((r, i) => i % 2).map((r) => [r.t, r.x, r.y, r.on, r.roll, r.pitch]) });
await p.evaluate(() => RUN(3, [], 0.25));
E = await ev();
air = E.find((e) => e.n === 'stunt:air');
record('every landing reports what happened up there (stunt:air)', !!air, air);
// Landed tricks: a key pressed in the air and let go, and the car finishes the turn and lands on its wheels.
const tricks = await p.evaluate(() => {
  const out = {};
  for (const [name, x, z, yaw, sp, keys, d, nitro, type] of [
    ['twisterRoll', -1222, -846, Math.PI / 2, 24, ['moveLeft'], 0.5, false],
    ['twisterRoll30', -1222, -846, Math.PI / 2, 30, ['moveRight'], 0.4, false],
    ['megaRoll', -1290, -690, Math.PI / 2, 26, ['moveLeft'], 0.6, false],
    ['megaBackflip', -1290, -690, Math.PI / 2, 26, ['moveBack'], 0.6, false],
    ['megaFrontflip', -1290, -690, Math.PI / 2, 26, ['moveForward'], 0.8, false],
    ['megaHeld', -1290, -690, Math.PI / 2, 26, ['moveLeft'], 3, false],
    ['bikeBackflip', -1290, -690, Math.PI / 2, 30, ['moveBack'], 0.4, true, 'gravelrat'],
    ['bikeFrontflip', -1290, -690, Math.PI / 2, 30, ['moveForward'], 0.5, true, 'gravelrat'],
  ]) {
    PUT(x, z, yaw, sp, type);
    const r = FLY(keys, d, nitro);
    out[name] = { rolls: r.air && r.air.rolls, flips: r.air && r.air.flips, crash: r.air && r.air.crash, t: r.air && +r.air.airTime.toFixed(2), hp: r.hp, wrecked: r.wrecked, on: VH.game.player.vehicle === CAR };
    RUN(2.5, ['moveBack'], 0.25);
  }
  PUT(-1250, -740, 0, 0, 'drifter'); // (back in the car for what follows)
  return out;
});
const landed = (q, k) => q && q[k] >= 1 && !q.crash && q.hp > 900;
record('a barrel roll off the Twister (A or D tapped in the air, let go) lands on its wheels', landed(tricks.twisterRoll, 'rolls') && landed(tricks.twisterRoll30, 'rolls'), tricks);
record('off the Colossus a barrel roll, a backflip (S) and a front flip (W) all land clean (under 100 damage)', landed(tricks.megaRoll, 'rolls') && landed(tricks.megaBackflip, 'flips') && landed(tricks.megaFrontflip, 'flips'), tricks);
record('a roll held on into the ground is a crash landing: a heavy knock, not a wreck', tricks.megaHeld.crash && !tricks.megaHeld.wrecked && tricks.megaHeld.hp > 550, tricks.megaHeld);
record('the dirt bike with nitro off the Colossus: a backflip (S) and a front flip (W) land, Jay still on it', landed(tricks.bikeBackflip, 'flips') && landed(tricks.bikeFrontflip, 'flips') && tricks.bikeBackflip.on && tricks.bikeFrontflip.on, { back: tricks.bikeBackflip, front: tricks.bikeFrontflip });

// ------------------------------------------------------------------ 7. two wheels off the side ramp
await p.evaluate(() => PUT(-1252, -846, Math.PI / 2, 15));
rows = await p.evaluate(() => {
  const out = RUN(1.05, ['moveForward'], 0.05);
  // Hold it up: steer towards the raised (left) side while it's up.
  return out.concat(RUN(1.6, ['moveLeft'], 0.05));
});
E = await ev();
const two = E.find((e) => e.n === 'stunt:two');
record('the side ramp lifts one side: on two wheels (stunt:two)', !!two && rows.some((r) => Math.abs(r.roll) > 0.3), { two, maxRoll: Math.max(...rows.map((r) => Math.abs(r.roll))) });
await p.evaluate(() => RUN(3, ['moveBack'], 0.5));

// ------------------------------------------------------------------ 8. a drift on the street, a crash loses it
await p.evaluate(() => { VH.game.streetScore.drop(); PUT(-1250, -740, Math.PI / 2, 20); });
rows = await p.evaluate(() => RUN(0.6, ['moveForward', 'moveLeft', 'jump'], 0.1).concat(RUN(1.2, ['moveForward', 'moveLeft'], 0.1)));
S = await p.evaluate(() => SS());
record('a handbrake drift scores as it goes', S.c && S.c.base > 100, { c: S.c, rows: rows.filter((r, i) => i % 3 === 0).map((r) => [r.t, r.x, r.z, r.sp, r.on, r.hp]), ev: await ev() });
const lost = await p.evaluate(() => {
  const v = CAR;
  VH.events.emit('vehicle:impact', { v, other: null, speed: 14, slide: 0, x: v.pos.x, y: v.pos.y, z: v.pos.z, nx: 1, nz: 0 });
  return { c: !!VH.game.streetScore.c, ev: EV.filter((e) => e.n === 'streetscore:lost').length };
});
record('a crash at speed loses the combo', !lost.c && lost.ev === 1, lost);

// ------------------------------------------------------------------ 9. the setting turns it off
const off = await p.evaluate(() => {
  const g = VH.game;
  VH.settings.set('gameplay.streetScore', false);
  PUT(-1250, -740, Math.PI / 2, 20);
  RUN(0.6, ['moveForward', 'moveLeft', 'jump'], 0.1);
  RUN(1, ['moveForward', 'moveLeft'], 0.1);
  const c = !!g.streetScore.c;
  VH.settings.set('gameplay.streetScore', true);
  return { c };
});
record('Gameplay → Street score off: no meter, no scoring', !off.c, off);
const purse = await p.evaluate(() => {
  const g = VH.game, ss = g.streetScore, pays = [];
  let last = null;
  const off = VH.events.on('streetscore:bank', (e) => (last = e.cash));
  const big = () => {
    ss.drop();
    const c = ss._start();
    c.base = 50000;
    c.mult = 2;
    last = null;
    ss.bank();
    pays.push(last);
  };
  ss.purse = 3000; // (full, as at the start of a game)
  ss._purseT = g.time;
  big();
  big();
  big();
  ss.force(() => {}); // (nothing else pays out of it meanwhile)
  g.advance(60);
  ss.force(null);
  big();
  if (typeof off === 'function') off();
  return pays;
});
record('street-score cash comes from a purse ($3,000, refilling at $400 a minute): back-to-back 100k combos pay $2,700, $300, $0, then $400 a minute later', purse[0] === 2700 && purse[1] === 300 && purse[2] === 0 && purse[3] >= 390 && purse[3] <= 420, purse);
const bail = await p.evaluate(() => {
  const g = VH.game, ss = g.streetScore;
  PUT(-1250, -740, Math.PI / 2, 18);
  RUN(0.3, ['moveForward'], 0.1);
  const c = ss._start();
  c.base = 3000;
  g.vehicles.exitVehicle();
  g.advance(0.5);
  return { c: !!ss.c, lost: EV.filter((e) => e.n === 'streetscore:lost').length, bank: EV.filter((e) => e.n === 'streetscore:bank').length };
});
record('bailing out of a moving car loses the combo (it doesn\'t bank)', !bail.c && bail.lost === 1 && bail.bank === 0, bail);

// ------------------------------------------------------------------ 10. the two-minute run
await p.evaluate(() => RUN(3, ['moveBack'], 0.5));
const run = await p.evaluate(() => {
  const g = VH.game, gy = g.gravityYard;
  VH.settings.set('gameplay.streetScore', false); // (the run counts even with the meter off)
  PUT(-1074, -856, 0, 8);
  RUN(1.2, [], 0.1);
  const on = !!gy.run;
  const forced = !!g.streetScore.sink;
  // Round the loop in the run, then the clock runs out.
  PUT(-1268, -842, 0, 22);
  RUN(4, ['moveForward'], 0.1);
  RUN(4, ['moveBack'], 0.25);
  const score = gy.run ? gy.run.score : -1;
  gy.run.t = 0.5;
  const cash0 = g.player.money;
  RUN(1, ['moveBack'], 0.25);
  VH.settings.set('gameplay.streetScore', true);
  return { on, forced, score, over: !gy.run, best: gy.best, cash: g.player.money - cash0, sink: !!g.streetScore.sink, done: EV.find((e) => e.n === 'stuntpark:done') };
});
record('driving through the start arch starts a run, the score counting with the meter turned off', run.on && run.forced, run);
record('the run banks combos into its total and ends on the hooter (best saved, the street score back to normal)', run.score >= 2500 && run.over && run.best >= 2500 && !run.sink && run.done, run);
const medal = await p.evaluate(() => {
  const g = VH.game, gy = g.gravityYard;
  const cash0 = g.player.money;
  const why = [];
  const off = VH.events.on('money:changed', (e) => why.push(e.reason + ' ' + e.delta));
  gy._start();
  gy.run.score = 85000;
  gy.run.t = 0.05;
  RUN(0.5, [], 0.25);
  if (typeof off === 'function') off();
  return { cash: g.player.money - cash0, why, medals: Object.assign({}, gy.medals), ach: g.achievements.has('gravity_gold') };
});
record('gold (80,000) pays every medal once ($6,000, +$250 for a new best) and the achievement', medal.why.includes('Gravity Yard 6250') && medal.medals.gold && medal.medals.bronze && medal.ach, medal);
const wreck = await p.evaluate(() => {
  const g = VH.game, gy = g.gravityYard;
  PUT(-1200, -760, 0, 0);
  gy._start();
  gy.run.score = 20000;
  RUN(0.3);
  g.player.health = g.player.maxHealth;
  CAR.damage(5000, null, 'landing');
  for (let i = 0; i < 30 && !EV.find((e) => e.n === 'stuntpark:done'); i++) g.advance(0.5);
  const d = EV.find((e) => e.n === 'stuntpark:done');
  return { over: !gy.run, done: d || null, best: gy.best };
});
record('a car blown up mid-run ends it as a finished run: the banked score still wins its medal', wreck.over && wreck.done && wreck.done.medal === 'bronze' && wreck.best >= 20000, wreck);
await p.evaluate(() => { const g = VH.game; for (let i = 0; i < 30 && (g.state !== 'playing' || g.player.state === 'dead'); i++) g.advance(0.5); if (g.player.inVehicle) g.vehicles.exitVehicle(); g.advance(2); CAR = null; });
await p.evaluate(() => { const gy = VH.game.gravityYard; PUT(-1074, -846, 0, 0); RUN(0.2); VH.game.player.teleport(-1070, -900, 0); RUN(0.5); return !gy.run; });

// ------------------------------------------------------------------ 11. a rampage: kill type, the gun on loan
const rp1 = await p.evaluate(() => {
  const g = VH.game, R = g.rampages;
  if (g.player.inVehicle) g.vehicles.exitVehicle();
  g.advance(2);
  g.combat.giveWeapon('shotgun', 20, true);
  g.combat.select('shotgun');
  const before = JSON.stringify(g.combat.serialize());
  const s = R.skulls.find((q) => q.d.id === 'cut_print');
  g.player.teleport(s.x + 6, s.z, 0, g.world.physics.groundHeight(s.x + 6, s.z, 3));
  g.advance(1);
  const shown = !!s.mesh;
  g.player.teleport(s.x, s.z, 0, g.world.physics.groundHeight(s.x, s.z, 3));
  g.advance(0.5);
  const on = !!R.run;
  const gun = g.combat.current;
  const saved = JSON.stringify(g.combat.serialize());
  g.advance(4);
  const spawned = R.run ? R.run.agents.length : 0;
  // Run over doesn't count in a kill rampage (and doesn't use up the gang's numbers).
  const a0 = R.run.agents.find((q) => !q.dead && !q.removed);
  a0.damage(500, 'player', 'impact', { x: a0.pos.x, y: a0.pos.y + 1, z: a0.pos.z, dx: 0, dy: 0, dz: 1 });
  g.advance(0.3);
  const splat = { got: R.run.got, wasted: R.run.wasted };
  // Gang members down to Jay's own (loaned) gun.
  let guard = 0;
  while (R.run && guard++ < 60) {
    const a = R.run.agents.find((q) => !q.dead && !q.removed);
    if (a) a.damage(500, 'player', 'bullet', { x: a.pos.x, y: a.pos.y + 1, z: a.pos.z, dx: 0, dy: 0, dz: 1 });
    g.advance(0.7);
  }
  const after = JSON.stringify(g.combat.serialize());
  return { shown, on, gun, splat, savedSame: saved === before, spawned, done: !!R.done.cut_print, restored: after === before && !g.combat.loan, current: g.combat.current, ev: EV.filter((e) => /^rampage/.test(e.n)).map((e) => e.n + ':' + e.def), count: R.count() };
});
record('a skull shows near it and walking into it starts the rampage with the pistol on loan', rp1.shown && rp1.on && rp1.gun === 'pistol' && rp1.spawned > 0, rp1);
record('a save made mid-rampage keeps Jay\'s own guns (not the loan)', rp1.savedSame, rp1);
record('a kill rampage doesn\'t count a run-over (and it doesn\'t use up the gang\'s numbers)', rp1.splat.got === 0 && rp1.splat.wasted === 1, rp1.splat);
record('fifteen Salts down: rampage complete, the skull done, Jay\'s guns exactly as they were', rp1.done && rp1.restored && rp1.current === 'shotgun' && rp1.count === 1, rp1);
await pic('rampage');

// ------------------------------------------------------------------ 12. a rampage failed (death), and the skull's return
const rp2 = await p.evaluate(() => {
  const g = VH.game, R = g.rampages;
  const s = R.skulls.find((q) => q.d.id === 'trailer_trash');
  g.player.teleport(s.x, s.z, 0, g.world.physics.groundHeight(s.x, s.z, 3));
  g.advance(0.6);
  const on = !!R.run;
  g.advance(2);
  const kit = !!g.combat.inventory.minigun;
  g.player.damage(9999, 'bullet');
  g.advance(1);
  const failed = !R.run;
  const noMinigun = !g.combat.inventory.minigun && !g.combat.loan;
  const cool = R.cool.trailer_trash > g.time;
  return { on, kit, failed, noMinigun, cool, music: !!(g.audio && g.audio._musicOn), card: R.card.classList.contains('visible') };
});
record('dying mid-rampage fails it, takes the loaned minigun back, hides the card and the skull for a minute', rp2.on && rp2.kit && rp2.failed && rp2.noMinigun && rp2.cool && !rp2.card, rp2);
await p.evaluate(() => { const g = VH.game; g.advance(12); });

// ------------------------------------------------------------------ 13. a car rampage and a splat rampage start right
const rp3 = await p.evaluate(() => {
  const g = VH.game, R = g.rampages;
  if (g.player.state === 'dead' || g.player.health <= 0) g.advance(10);
  const s = R.skulls.find((q) => q.d.id === 'away_fans');
  g.player.teleport(s.x, s.z, 0, g.world.physics.groundHeight(s.x, s.z, 3));
  g.advance(0.6);
  const on = !!R.run;
  g.advance(6);
  const cars = R.run ? R.run.cars.length : 0;
  // Wreck one.
  if (R.run && R.run.cars[0]) R.run.cars[0].v.damage(5000, 'player', 'blast');
  g.advance(1.5);
  const got = R.run ? R.run.got : -1;
  // Something picked up on the way is kept; what's lying in the street stays; the gang's cars are plain traffic again.
  g.combat.giveWeapon('rifle', 30, true);
  const drop = g.combat.addPickup('cash', null, 50, s.x + 30, s.y + 0.5, s.z + 30, false, true);
  const gangCars = R.run ? R.run.cars.map((c) => c.v).filter((v) => !v.removed && !v.wrecked) : [];
  R.fail(null);
  const kept = { rifle: !!g.combat.inventory.rifle, minigun: !!g.combat.inventory.minigun, drop: !drop.gone && g.combat.pickups.includes(drop), flags: gangCars.length > 0 && gangCars.every((v) => !v.plow && !v.noEnter) };
  const s2 = R.skulls.find((q) => q.d.id === 'impounded');
  g.player.teleport(s2.x, s2.z, 0, g.world.physics.groundHeight(s2.x, s2.z, 3));
  g.advance(0.6);
  const on2 = !!R.run, car = !!(R.run && R.run.car);
  R.fail(null);
  return { on, cars, got, on2, car, kept };
});
record('a car rampage sends gang cars at Jay and counts a wrecked one', rp3.on && rp3.cars > 0 && rp3.got === 1, rp3);
record('a run-them-over rampage leaves a car on the road for Jay on foot', rp3.on2 && rp3.car, rp3);
record('after a rampage: a gun picked up on the way is kept (the loan isn\'t), drops stay in the street, the gang\'s cars are plain traffic', rp3.kept.rifle && !rp3.kept.minigun && rp3.kept.drop && rp3.kept.flags, rp3.kept);

// ------------------------------------------------------------------ 14. saves: new state saves and loads, old saves load
const sv = await p.evaluate(() => {
  const g = VH.game;
  const data = g.saveSystems();
  const keys = { ss: !!data.streetScore, gy: !!data.gravityYard, rp: !!data.rampages };
  const best = g.streetScore.best.combo, gyBest = g.gravityYard.best, done = g.rampages.count();
  g.loadSystems({}); // an old save: none of these keys
  const cleared = g.streetScore.best.combo === 0 && g.gravityYard.best === 0 && g.rampages.count() === 0;
  g.loadSystems(JSON.parse(JSON.stringify(data)));
  return { keys, cleared, back: g.streetScore.best.combo === best && g.gravityYard.best === gyBest && g.rampages.count() === done && done === 1 };
});
record('the street score, the Gravity Yard and the rampages save and load; an old save loads clean', sv.keys.ss && sv.keys.gy && sv.keys.rp && sv.cleared && sv.back, sv);

// ------------------------------------------------------------------ 15. back to the title and a new game leave nothing behind
const clean = await p.evaluate(() => {
  const g = VH.game;
  const s = g.rampages.skulls.find((q) => q.d.id === 'salt_wound');
  g.player.teleport(s.x, s.z, 0, g.world.physics.groundHeight(s.x, s.z, 3));
  g.advance(0.6);
  const on = !!g.rampages.run;
  const had = { gy: g.gravityYard.best, ss: g.streetScore.best.combo, rp: g.rampages.count() };
  g.newGame();
  g.advance(3);
  const fresh = g.gravityYard.best === 0 && g.gravityYard.runs === 0 && !g.gravityYard.medals.gold && g.streetScore.best.combo === 0 && g.streetScore.totals.banked === 0 && g.rampages.count() === 0;
  return { on, had, fresh, run: !!g.rampages.run, loan: !!g.combat.loan, card: g.rampages.card.classList.contains('visible'), meter: g.streetScore.root.classList.contains('visible'), gy: !!g.gravityYard.run, sink: !!g.streetScore.sink };
});
record('a new game mid-rampage leaves no run, no loan, no card, no meter', clean.on && !clean.run && !clean.loan && !clean.card && !clean.meter && !clean.gy && !clean.sink, clean);
record('a new game starts the stunt progress afresh (no Gravity Yard best or medals, no street-score bests, every skull back)', clean.had.gy > 0 && clean.had.ss > 0 && clean.had.rp > 0 && clean.fresh, clean);

record('no page errors', errs.length === 0, errs.slice(0, 5));
await b.close();
const failed = results.filter((r) => !r.ok);
console.log('\n' + (results.length - failed.length) + ' / ' + results.length + ' passed');
process.exit(failed.length ? 1 : 0);
