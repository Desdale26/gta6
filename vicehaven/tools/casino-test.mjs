/*
 * tools/casino-test.mjs — the Gilded Gull and the Gilded Cage, end to end (WILD, docs/dev/WILD.md CASINO).
 *
 *   cd /home/user/gta6-wild/casino && /home/user/gta6-wild/vb timeout 1500 nice -n -10 node vicehaven/tools/casino-test.mjs
 *   SHOTS=1 ...   also writes pictures to SHOTS_DIR (default <os tmp>/vicehaven-shots/casino-*.png)
 *
 * Headless (tools/headless.mjs; the game frozen, time moved by hand). Prompts are used the way a player
 * uses them: walk up (teleport beside), the prompt shows, E (T.press('interact')); the table-side
 * screen gets real key presses (page.keyboard). Checks:
 *   the building: walls and floors solid, the doors open for Jay, the steps climb to the floor, the
 *   inside drawn only near it; the slot's pay table (exact return), a slot spin, a blackjack hand,
 *   a roulette spin (each: the cash moves by exactly the net, the figures add up, Jay gets up with his
 *   controls back); wanted, broke and Multiplayer refuse a seat; the high-limit room's host;
 *   the alarm (a gun out on the floor); the heist: Dolores's text, the board, the three preps (Eyes,
 *   Inside Man, Wheels by car), the quiet finale (uniform, keycard, knock-out, the hack, the loop, the
 *   vault, the bags, the escape, the split) and the loud one (charge, drill, waves), the payout range,
 *   the cooldown; death mid-job; save and load (old saves without the casino); new game leaves nothing.
 * Prints PASS/FAIL; exit code 1 on a FAIL.
 */
import { boot, shot, OUT } from './headless.mjs';

const results = [];
function record(name, ok, detail) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  — ' + JSON.stringify(detail) : ''));
}
const SHOTS = !!process.env.SHOTS;
// A picture of what the player sees: a table's own camera shot when Jay is sat at one (main.js's frame
// applies it through game.cameraShot; renderOnce would put the follow camera back), else the usual.
const pic = async (name) => {
  if (!SHOTS) return;
  const seated = await p.evaluate(() => !!(VH.game.casino.session && VH.game.casino.session.cam));
  if (!seated) return shot(p, 'casino-' + name);
  await p.evaluate(() => { const g = VH.game; g.casino._shot(10, g.renderer.camera); g.renderer.render(g.scene, 1 / 60); });
  await p.screenshot({ path: OUT + 'casino-' + name + '_1280.png' });
};

const { b, p, errs } = await boot(1280, 720, 'medium');
await p.evaluate(() => {
  // Time with the prompts' scheduler (VH.game.advance alone doesn't run it).
  window.step = (t) => { const g = VH.game; const n = Math.max(1, Math.round(t / 0.1)); for (let i = 0; i < n; i++) { g.advance(t / n); g.scheduler.update(t / n); } };
  window.C = () => VH.game.casino;
  // Money that isn't the casino's (a Street Rep level's bonus, a payday): kept apart so the sums check the games alone.
  window.other = 0;
  VH.events.on('money:changed', (e) => { if (e.reason !== 'casino' && e.reason !== 'heist') window.other += e.delta || 0; });
  window.H = () => VH.game.casinoHeist;
});
const ev = (fn, a) => p.evaluate(fn, a);
const step = (t) => ev((t) => step(t), t);
const key = async (k, t) => { await p.keyboard.press(k); await step(t || 0.1); };

// ------------------------------------------------------------------ the building
const bld = await ev(() => {
  const g = VH.game, ph = g.physics, P = C().P;
  const r = {};
  r.ok = C().ok;
  r.floor = +ph.groundHeight(1046, -20, P.FY + 1).toFixed(2);
  r.vault = +ph.groundHeight(1046, -20, 2).toFixed(2);
  r.roof = +ph.groundHeight(1020, -14, 40).toFixed(2);
  // Walls: a ray from the street at the wall below the doors, and through the hall's side walls.
  const hit = (ox, oy, oz, dx, dy, dz, d) => !!ph.raycast(ox, oy, oz, dx, dy, dz, d, { flags: VH.COLLIDE.SOLID });
  r.podiumWall = hit(1020, 1.5, -40, 0, 0, 1, 12);
  r.hallWall = hit(990, P.FY + 2, -10, 1, 0, 0, 15);
  r.vaultWall = hit(1066, 1.5, -15, 1, 0, 0, 8);
  r.doorsShut = hit(1046, P.FY + 1.2, -36, 0, 0, 1, 6);
  r.hidden = !g.world.gildedGull.hall.visible || C()._shown !== 'floor';
  return r;
});
record('the Gilded Gull stands on the Strand (system up)', bld.ok, bld);
record('floor, vault level and roof are walkable heights', Math.abs(bld.floor - 5.15) < 0.01 && Math.abs(bld.vault - 0.15) < 0.05 && Math.abs(bld.roof - 12.65) < 0.05, bld);
record('the podium, hall and vault walls are solid; the front doors shut', bld.podiumWall && bld.hallWall && bld.vaultWall && bld.doorsShut, bld);

// Walk up the grand steps from the Strand and in through the doors.
await ev(() => { const g = VH.game; g.player.money = 20000; g.player.teleport(1046, -48.5, 0, 0.2); g.cameraRig.yaw = 0; step(0.5); T.hold('moveForward'); step(4.5); });
const walk1 = await ev(() => ({ pos: T.pos(), door: +C().doorOpen.toFixed(2), where: C().where }));
await ev(() => { step(3); T.release(); step(0.3); });
const walk2 = await ev(() => ({ pos: T.pos(), where: C().where, shown: C()._shown, hall: VH.game.world.gildedGull.hall.visible, people: C().people.length, visits: C().stats.visits }));
record('Jay climbs the steps and the doors slide open for him', walk1.door > 0.5 && walk1.pos[1] > 4.5, walk1);
record('he walks onto the floor; the inside is drawn and staffed', walk2.where === 'floor' && walk2.hall && walk2.people > 20 && walk2.visits === 1, walk2);
await pic('floor');

// ------------------------------------------------------------------ slots
const rtp = await ev(() => VH.CasinoGames.rtp());
record('the slots pay back about 95% (every stop counted)', rtp > 0.93 && rtp < 0.97, +rtp.toFixed(4));
const sitAt = (id) => ev((id) => {
  const g = VH.game;
  let s = id.startsWith('s') || id.startsWith('hl') ? C().P.slots.find((q) => q.id === id) : C().P.tables.find((q) => q.id === id);
  if (s.taken) s = C().P.slots.find((q) => !q.taken && !q.hl && q.bank === s.bank) || s;
  const st = C()._standSpot(s);
  g.player.teleport(st.x, st.z, st.yaw + Math.PI, 5.15);
  step(0.6);
  const cur = g.interaction.current;
  T.press('interact');
  step(0.3);
  return { prompt: cur && cur.label, session: C().session && C().session.kind, frozen: g.player.frozen, locked: !g.input.enabled };
}, id);
let r = await sitAt('s0w4');
record('E at a slot sits Jay down at Gull Rush (the prompt shows the limits)', r.session === 'slot' && /Gull Rush/.test(r.prompt) && r.frozen && r.locked, r);
const m0 = await ev(() => VH.game.player.money - window.other);
await key('ArrowRight', 0.1); // a $5 spin
for (let i = 0; i < 6; i++) await key('Space', 3.1);
r = await ev(() => ({ money: VH.game.player.money - window.other, st: C().stats.games.slot }));
record('slot spins: the cash moves by exactly what was paid less what was bet', r.st.n >= 5 && r.money - m0 === r.st.paid - r.st.wagered, { m0, ...r });
await pic('slot');
await key('Escape', 0.4);
r = await ev(() => ({ s: !!C().session, frozen: VH.game.player.frozen, input: VH.game.input.enabled, y: T.pos()[1], ui: C().ui.isOpen }));
record('Esc gets him up: controls back, the screen closed, on his feet beside the stool', !r.s && !r.frozen && r.input && !r.ui && Math.abs(r.y - 5.15) < 0.05, r);

// ------------------------------------------------------------------ blackjack
r = await sitAt('bj1');
record('blackjack: a seat at the $10 table', r.session === 'bj', r);
let bj0 = await ev(() => VH.game.player.money - window.other);
await key('Digit3'); await key('Digit3'); // $200
await key('Space', 2.6);
r = await ev(() => { const s = C().session.game; return { state: s.state, cards: s.hands[0].cards.length, dealer: s.dealer.length, hole: !!(s.dealer[1] && s.dealer[1].hole) }; });
record('Deal: two cards each, the dealer\'s second face down (or the hand already over on a blackjack)', (r.state === 'play' && r.cards === 2 && r.dealer === 2 && r.hole) || r.state === 'bet', r);
await key('KeyS', 3.0);
for (let i = 0; i < 4; i++) { await key('KeyR'); await key('Space', 2.6); await key('KeyH', 0.6); await key('KeyS', 3.0); }
r = await ev(() => ({ money: VH.game.player.money - window.other, st: C().stats.games.bj, state: C().session.game.state }));
record('blackjack hands settle: cash moves by the net', r.st.n >= 4 && r.money - bj0 === r.st.paid - r.st.wagered && r.state === 'bet', { bj0, ...r });
await pic('blackjack');
// The rules themselves.
r = await ev(() => {
  const V = VH.CasinoGames.bjValue;
  const c = (...rs) => rs.map((x) => ({ r: x, s: 0 }));
  return { bj: V(c(0, 12)).total, soft: V(c(0, 5)), hard: V(c(0, 5, 9)).total, aces: V(c(0, 0, 8)).total };
});
record('blackjack counting: A+K 21, A+6 soft 17, A+6+10 17, A+A+9 21', r.bj === 21 && r.soft.total === 17 && r.soft.soft && r.hard === 17 && r.aces === 21, r);
await key('Escape', 0.4);

// ------------------------------------------------------------------ roulette
r = await sitAt('rl1');
record('roulette: a seat at the $5 table', r.session === 'rl', r);
const rl0 = await ev(() => VH.game.player.money - window.other);
await key('Space'); // a straight-up on the cursor's number
for (let i = 0; i < 6; i++) await key('ArrowDown'); // to the even-money row
await key('Space');
await pic('roulette-bets');
await key('KeyS', 3.5);
r = await ev(() => ({ compact: C().ui.root.classList.contains('compact'), ball: C().wheels.find((w) => w.id === 'rl1').ball.visible, spin: !!C().wheels.find((w) => w.id === 'rl1').spin }));
record('Spin: the camera on the wheel, the screen down to a strip, the ball running', r.compact && r.spin, r);
await pic('roulette-spin');
await step(4.5);
r = await ev(() => ({ money: VH.game.player.money - window.other, st: C().stats.games.rl, msg: C().ui.msgEl.textContent, hist: C()._rlHistory.rl1 }));
record('the ball lands and the bets settle by the net', r.st.n === 1 && r.money - rl0 === r.st.paid - r.st.wagered && r.hist.length === 1, { rl0, ...r });
// Payouts by the book.
r = await ev(() => { const S = VH.CasinoGames.spotFor; return [S('n:17').pays, S('sp:17-20').pays, S('co:17-18-20-21').pays, S('st:16-17-18').pays, S('ln:16-17-18-19-20-21').pays, S('doz:2').nums.length, S('col:1').nums.length, S('red').nums.length, S('odd').nums.includes(0)]; });
record('roulette pays 35, 17, 8, 11, 5 to 1; dozens and columns of 12; red of 18; zero is no number\'s friend', JSON.stringify(r) === '[35,17,8,11,5,12,12,18,false]', r);
await step(3);
await key('Escape', 0.4);

// ------------------------------------------------------------------ refusals, the host, the bar, the alarm
r = await ev(() => {
  const g = VH.game;
  const out = {};
  g.police.setLevel(1, 'test');
  const t = C().P.tables.find((q) => q.id === 'bj2');
  out.wanted = C().sit(t);
  g.police.setLevel(0, 'test');
  const money = g.player.money;
  g.player.money = 5;
  out.broke = C().sit(t);
  g.player.money = money;
  out.hlBefore = C().sit(C().P.tables.find((q) => q.id === 'hlbj'));
  return out;
});
record('no seat while wanted, broke or not a member of the Gilded Room', !r.wanted && !r.broke && !r.hlBefore, r);
r = await ev(() => {
  const g = VH.game;
  const H = C().P.hlDoor;
  g.player.money = 30000;
  g.player.teleport(H.x + 1.9, (H.z0 + H.z1) / 2, -Math.PI / 2, 5.15);
  step(0.6);
  const cur = g.interaction.current && g.interaction.current.kind;
  T.press('interact');
  step(0.5);
  return { cur, hl: C().hlAccess, rope: C().ropeCol.flags };
});
record('the host lets a man with $25,000 into the Gilded Room (the rope comes down)', r.cur === 'casinoHL' && r.hl && r.rope === 0, r);
r = await ev(() => {
  const g = VH.game;
  const P = C().P;
  g.player.teleport(P.bar.x - 0.4, P.bar.z, Math.PI / 2, 5.15);
  g.player.health = 50;
  step(0.6);
  T.press('interact');
  step(0.3);
  return { open: C().ui.isOpen, menu: !!(C().session && C().session.menu) };
});
await key('Digit2', 0.3);
r = Object.assign(r, await ev(() => ({ hp: VH.game.player.health, drinks: C().stats.drinks, open: C().ui.isOpen })));
record('the bar sells a drink (+health) and the list closes', r.menu && r.hp > 50 && r.drinks === 1, r);
r = await ev(() => {
  const g = VH.game;
  g.player.teleport(1046, -18, 0, 5.15);
  g.combat.giveWeapon('pistol', 60, true);
  g.combat.select('pistol');
  step(0.5);
  T.hold('aim');
  step(1.0);
  const warned = C()._warned > 0;
  step(3.5);
  T.release('aim');
  return { warned, alarm: C().alarm > 0, heat: g.police.level, guards: (C().guards || []).filter((a) => a.brain && a.brain.constructor === VH.CombatBrain).length };
});
record('a gun kept out on the floor: one warning, then the alarm (heat 2, the guards draw)', r.alarm && r.heat >= 2 && r.guards >= 3, r);
await ev(() => { const g = VH.game; g.player.aiming = false; g.combat.select('fists'); g.police.setLevel(0, 'test'); const keep = C().serialize(); C().reset(); C().load(keep); g.player.teleport(1046, -60, 0, 0.2); step(1); });

// ------------------------------------------------------------------ Multiplayer: shut
r = await ev(() => {
  const g = VH.game;
  C()._mpActive = () => true; // (as if a session were live: the real one needs a server)
  g.player.teleport(1046, -20, 0, 5.15);
  step(0.6);
  const out = { inert: C().mpInert, people: C().people.length, sit: C().sit(C().P.tables[0]), seat: C().seatItem.enabled, door: C().doorOpen };
  const blips = [];
  C().blips(blips, false);
  out.blips = blips.length;
  delete C()._mpActive;
  step(0.3);
  out.back = !C().mpInert;
  g.player.teleport(1046, -60, 0, 0.2);
  step(0.5);
  return out;
});
record('Multiplayer: the casino is shut and empty (no seats, no blips), back after', r.inert && r.people === 0 && !r.sit && !r.seat && r.blips === 0 && r.back, r);

// ------------------------------------------------------------------ the heist: Dolores and the board
r = await ev(() => {
  const g = VH.game;
  g.rep.level = 12;
  step(0.5);
  return { unlocked: H().state.unlocked };
});
record('Street Rep 12 after a visit: Dolores texts and the lock-up opens', r.unlocked, r);
const toBoard = () => ev(() => {
  const g = VH.game;
  const L = C().P.LOCKUP;
  g.player.teleport(L.x1 - 2.5, (L.z0 + L.z1) / 2, Math.PI / 2, 0.15);
  step(0.6);
  const cur = g.interaction.current && g.interaction.current.kind;
  T.press('interact');
  step(0.4);
  return { cur, open: C().ui.isOpen, board: !!C().ui.body.querySelector('.hb-card') };
});
r = await toBoard();
record('the planning board opens at the lock-up', r.cur === 'heistBoard' && r.open && r.board, r);
await pic('board');
// Keyboard on the board: down to the driver row, right, Enter picks Lupe.
await key('ArrowDown'); await key('ArrowRight'); await key('Enter');
r = await ev(() => H().state.crew.driver);
record('arrows and Enter pick crew on the board', r === 'lupe', r);
await key('Escape', 0.3);

// --- prep: Eyes on the Prize
r = await ev(() => {
  const g = VH.game;
  const out = { heat: g.police.level, mission: !!(g.missions && g.missions.run) };
  g.police.setLevel(0, 'test');
  H()._startPrep('eyes');
  step(0.3);
  out.job = H().job && H().job.id;
  if (!out.job) return out;
  g.player.teleport(1046, -30, 0, 5.15);
  step(0.5);
  const targets = H().job.data.targets;
  // A guard within 9 m looking his way (what _snap counts).
  const watched = () => (C().guards || []).some((a) => {
    if (a.dead || a.removed) return false;
    const dx = g.player.pos.x - a.pos.x, dz = g.player.pos.z - a.pos.z, d = Math.hypot(dx, dz);
    return d < 9 && (dx * Math.sin(a.heading) + dz * Math.cos(a.heading)) / Math.max(0.01, d) > 0.25;
  });
  out.waits = [];
  for (const t of targets) {
    if (!H().job) break;
    // (The keypad from along the cage front: the guard by the staff door looks out at the floor, not sideways.)
    if (t.id === 'keypad') g.player.teleport(t.at.x - 5.5, t.at.z - 0.8, Math.PI / 2, 5.15);
    else g.player.teleport(t.at.x + 1.2, t.at.z + 1.2, Math.PI, 5.15);
    // Face it.
    g.player.heading = g.player.prevHeading = Math.atan2(t.at.x - g.player.pos.x, t.at.z - g.player.pos.z);
    step(0.4);
    // Wait for a moment no guard's watching, as a player would.
    let w = 0;
    while (watched() && w < 60) { step(0.25); w++; }
    out.waits.push(w);
    T.press('interact');
    step(0.4);
  }
  out.done = targets.every((t) => t.done);
  out.susp = H().job && +H().job.data.susp.toFixed(2);
  out.stage = H().job && H().job.stage;
  const L = C().P.LOCKUP;
  g.player.teleport(L.x0 - 4, (L.door0 + L.door1) / 2, 0, 0.15);
  step(0.6);
  out.prep = H().state.preps.eyes;
  out.job2 = !!H().job;
  return out;
});
record('prep Eyes on the Prize: five photos unseen, back to Dolores', r.job === 'eyes' && r.done && r.susp < 0.5 && r.prep && !r.job2, r);

// --- prep: Inside Man
r = await ev(() => {
  const g = VH.game;
  H()._startPrep('inside');
  step(0.5);
  const j = H().job;
  if (!j) return { job: null, heat: g.police.level };
  const a = j.data.brent;
  const out = { job: j.id, brent: !!a, stage0: j.stage };
  // From the lock-up to the Moonwave: he waits on his phone, and sets off once Jay's on the Strand.
  step(3);
  out.waited = j.stage === 'go' && Math.hypot(a.pos.x - 1214, a.pos.z + 71) < 1;
  g.player.teleport(a.pos.x - 30, a.pos.z - 4, Math.PI / 2, a.pos.y);
  step(0.5);
  out.stage1 = j.stage;
  // Close in behind him while he walks (not while he glances back).
  for (let i = 0; i < 80 && j.stage === 'tail'; i++) {
    const B = a.brain;
    if (!B.looking) {
      g.player.teleport(a.pos.x - Math.sin(a.heading) * 1.3, a.pos.z - Math.cos(a.heading) * 1.3, a.heading, a.pos.y);
      step(0.2);
      if (g.interaction.current && g.interaction.current.kind === 'heistAct') { T.press('interact'); step(0.3); }
    } else step(0.3);
  }
  out.stage = j.stage;
  out.down = a.state === 'down';
  g.player.teleport(a.pos.x + 1.2, a.pos.z, -Math.PI / 2, a.pos.y);
  step(1.5);
  if (g.interaction.current && g.interaction.current.kind === 'heistAct') { T.press('interact'); step(0.4); }
  out.stage2 = j.stage;
  const L = C().P.LOCKUP;
  g.player.teleport(L.x0 - 4, (L.door0 + L.door1) / 2, 0, 0.15);
  step(0.6);
  out.prep = H().state.preps.inside;
  out.susp = j.data.susp;
  return out;
});
record('prep Inside Man: Brent waits at the Moonwave, is tailed, knocked out from behind, keycard and uniform home', r.stage0 === 'go' && r.waited && r.stage1 === 'tail' && r.down && r.stage2 === 'home' && r.prep, r);

// --- prep: Wheels (the car)
r = await ev(() => {
  const g = VH.game;
  H()._startPrep('wheels', 'car');
  step(0.5);
  const j = H().job;
  if (!j) return { job: null, heat: g.police.level };
  const v = j.data.car;
  const out = { job: j.id, car: v && v.type, guards: j.data.guards.length };
  g.player.teleport(v.pos.x + 2, v.pos.z, 0, v.pos.y);
  g.vehicles.beginEnter({ v, side: 1, x: g.player.pos.x, z: g.player.pos.z });
  g.vehicles._finishEnter();
  step(0.5);
  out.stage = j.stage;
  g.police.setLevel(0, 'test');
  const L = C().P.LOCKUP;
  v.place(L.x0 - 6, (L.door0 + L.door1) / 2, 0);
  step(1.0);
  out.prep = H().state.preps.wheels;
  out.getaway = H().state.getaway;
  g.vehicles.exitVehicle && g.vehicles.exitVehicle();
  step(1.5);
  return out;
});
record('prep Wheels: the Peregrine taken from Villa Castellane and brought to the lock-up', r.car === 'peregrine' && r.guards === 3 && r.stage === 'drive' && r.prep && r.getaway === 'car', r);
r = await ev(() => H().state.preps);
record('all three preps done (and the board says so)', r.inside && r.wheels && r.eyes, r);

// ------------------------------------------------------------------ the quiet finale
r = await ev(async () => {
  const g = VH.game;
  const s = H().state;
  s.crew = { driver: 'kenny', hacker: 'norris', gunman: 'boone' };
  s.approach = 'quiet';
  if (g.player.inVehicle) g.vehicles.exitVehicle();
  step(1);
  const money0 = g.player.money;
  H()._startFinale();
  await new Promise((res) => setTimeout(res, 500)); // (the fade's own timer)
  step(1.2);
  const j = H().job;
  return { job: j && j.id, stage: j && j.stage, hour: +g.environment.hours.toFixed(1), uniform: !!H()._uni && H()._uni.length > 0, guards: j && j.data.guards.length, money0, bag: j && j.data.bag };
});
record('the quiet finale: 02:30 at the dock, in uniform, the vault level guarded', r.job === 'finale' && r.stage === 'q_dock' && Math.abs(r.hour - 2.5) < 0.2 && r.uniform && r.guards === 5 && r.bag === 7, r);
const money0 = r.money0;
await pic('finale-dock');
r = await ev(async () => {
  const g = VH.game;
  const P = C().P;
  const j = H().job;
  g.player.teleport(P.DOCK.x - 1.4, (P.DOCK.z0 + P.DOCK.z1) / 2, Math.PI / 2, 0.15);
  step(0.5);
  T.press('interact');
  step(4);
  const out = { dock: +C().dockOpen.toFixed(2), stage: j.stage };
  // Up the staff lift to the office (the ride itself).
  C().ride('floor');
  await new Promise((res) => setTimeout(res, 800)); // (the lift's own timer)
  step(1.2);
  out.where = C().where;
  // Behind the office guard: the knock-out.
  const o = j.data.office;
  g.player.teleport(o.pos.x, o.pos.z - 1.2, 0, P.FY);
  step(0.3);
  out.koPrompt = g.interaction.current && g.interaction.current.label;
  T.press('interact');
  step(1.5);
  out.ko = j.data.ko.includes(o);
  out.alarm = j.data.alarm;
  // The console.
  const d = P.secDesk;
  g.player.teleport(d.x, d.z - 1.6, 0, P.FY);
  step(0.4);
  out.hackPrompt = g.interaction.current && g.interaction.current.label;
  T.press('interact');
  step(0.3);
  out.game = H()._game && H()._game.kind;
  return out;
});
record('badge in at the dock, up the lift, knock the office guard out unseen', r.dock > 0.7 && r.where === 'floor' && r.ko && !r.alarm, r);
record('the security console: the hack opens on the table-side screen', r.game === 'hack', r);
for (let i = 0; i < 4; i++) {
  await ev(() => { const G = H()._game; if (G) { G.x = G.at; G.lock = 0; } });
  await key('Space', 0.1);
}
r = await ev(() => { const j = H().job; return { hacked: j.data.hacked, loop: Math.round(j.data.loop), stage: j.stage, game: !!H()._game }; });
record('four locks: cameras looping (Byte: 120 s) and the time lock off', r.hacked && r.loop > 110 && r.stage === 'q_vault' && !r.game, r);
await pic('finale-office');
r = await ev(async () => {
  const g = VH.game;
  const P = C().P;
  const j = H().job;
  C().ride('vault');
  await new Promise((res) => setTimeout(res, 800)); // (the lift's own timer)
  step(1.2);
  const G = P.anteGate;
  g.player.teleport((G.x0 + G.x1) / 2, G.z + 1.4, Math.PI, 0.15);
  step(0.5);
  T.press('interact');
  step(7);
  const out = { gate: +C().gateOpen.toFixed(2), vault: +C().vaultOpen.toFixed(2), stage: j.stage };
  // Fill the bags: walk to each, E, hold still.
  for (const l of H()._loot) {
    if (j.stage !== 'loot') break;
    g.player.teleport(l.def.x - 1.0, l.def.z, Math.PI / 2, 0.15);
    step(0.4);
    if (g.interaction.current && g.interaction.current.kind === 'heistAct') { T.press('interact'); step(3.2); }
  }
  out.carried = j.data.carried.length;
  out.stage2 = j.stage;
  out.alarm = j.data.alarm;
  return out;
});
record('through the gate, the vault swings open, seven grabs fill the bags', r.gate > 0.7 && r.vault > 0.5 && r.carried === 7 && r.stage2 === 'exit' && !r.alarm, r);
await pic('finale-vault');
r = await ev(() => {
  const g = VH.game;
  const j = H().job;
  const v = j.data.getaway;
  g.player.teleport(v.pos.x + 2, v.pos.z, 0, v.pos.y);
  g.vehicles.beginEnter({ v, side: 1, x: g.player.pos.x, z: g.player.pos.z });
  g.vehicles._finishEnter();
  step(0.6);
  const out = { stage: j.stage, heat: g.police.level, uniformOff: !H()._uni || true };
  g.police.setLevel(0, 'test');
  const L = C().P.LOCKUP;
  v.place(L.x0 - 6, (L.door0 + L.door1) / 2, 0);
  v.vel && v.vel.set(0, 0, 0);
  step(1.0);
  out.done = !H().job;
  out.take = g.player.money;
  out.state = JSON.parse(JSON.stringify(H().state));
  out.ach = ['heist_quiet', 'heist_max', 'heist_preps'].filter((a) => g.achievements.has(a));
  out.people = C().people.length;
  return out;
});
const take = r.take - money0;
record('in the car: the theft is found (heat 2), lose them, home: the split', r.stage === 'escape' && r.heat === 2 && r.done, r);
record('the take lands between $400,000 and $2,000,000 and the cooldown starts; the preps reset', take >= 400000 && take <= 2000000 && r.state.cooldown > 2000 && !r.state.preps.inside && r.state.runs === 1, { take, cooldown: r.state.cooldown, best: r.state.best });
record('achievements: Silent Partner, Doing Your Homework', r.ach.includes('heist_quiet') && r.ach.includes('heist_preps'), r.ach);
r = await ev(() => ({ uni: !!H()._uni, filter: !!VH.game.interaction.filter, obj: document.querySelector('.hud-objtext') ? document.querySelector('.hud-objtext').textContent : '', access: C().staffAccess, vault: C().vaultOpen }));
record('afterwards: no uniform, no job prompts, the casino locked up again', !r.uni && !r.filter && !r.access && r.vault === 0, r);

// ------------------------------------------------------------------ the loud finale
// (The drill's window listeners: every one it adds must go again when its screen closes.)
await ev(() => {
  window.lis = { add: 0, rem: 0 };
  const A = window.addEventListener, R = window.removeEventListener;
  window.addEventListener = function (t, f, o) { if ((t === 'mouseup' || t === 'keyup') && H() && H()._game && H()._game.kind === 'drill') window.lis.add++; return A.call(this, t, f, o); };
  window.removeEventListener = function (t, f, o) { if ((t === 'mouseup' || t === 'keyup') && H() && (f === H()._keyUp || (H()._game && f === H()._game.up))) window.lis.rem++; return R.call(this, t, f, o); };
});
r = await ev(async () => {
  const g = VH.game;
  if (g.player.inVehicle) g.vehicles.exitVehicle();
  step(1);
  const s = H().state;
  s.cooldown = 0;
  s.preps = { inside: true, wheels: true, eyes: true };
  s.approach = 'loud';
  s.crew.gunman = 'carmen';
  s.crew.hacker = 'juno';
  g.player.health = g.player.maxHealth;
  H()._startFinale();
  await new Promise((res) => setTimeout(res, 500)); // (the fade's own timer)
  step(1.2);
  const j = H().job;
  const out = { stage: j.stage, gunman: !!j.data.gunman, armor: g.player.armor, rifle: g.combat.has('rifle'), enemies: j.spawned.filter((a) => a.heistHostile).length };
  const P = C().P;
  g.player.godMode = true;
  g.player.teleport(P.DOCK.x - 1.4, (P.DOCK.z0 + P.DOCK.z1) / 2, Math.PI / 2, 0.15);
  step(0.5);
  T.press('interact');
  step(0.5);
  g.player.teleport(P.DOCK.x - 12, (P.DOCK.z0 + P.DOCK.z1) / 2, Math.PI / 2, 0.15);
  step(4.5);
  out.dock = C().dockOpen;
  out.stage2 = j.stage;
  out.alarm = C().alarm > 0;
  // From the street outside the blown door, the vault level is drawn through it.
  const cam = g.renderer.camera.position;
  out.vaultSeen = !!C()._vaultOn && cam.x < P.DOCK.x;
  return out;
});
record('the loud finale: the gunman, a vest and a rifle; the charge blows the dock door', r.gunman && r.armor >= 100 && r.rifle && r.enemies === 4 && r.dock === 1 && r.stage2 === 'l_gate' && r.alarm, r);
record('the vault level is drawn through the open dock door from outside', r.vaultSeen, r);
await pic('finale-dock-open');
r = await ev(() => {
  const g = VH.game;
  const P = C().P;
  const j = H().job;
  // Out of their way: the guards are dealt with (the test isn't a shooting gallery).
  for (const a of j.spawned) if (a.heistHostile && !a.dead) a.damage(999, 'player', 'bullet');
  const G = P.anteGate;
  g.player.teleport((G.x0 + G.x1) / 2, G.z + 3, Math.PI, 0.15);
  step(10);
  const out = { gate: +C().gateOpen.toFixed(2), stage: j.stage };
  const V = P.vaultDoor;
  g.player.teleport(V.x - 1.6, V.z, Math.PI / 2, 0.15);
  step(0.5);
  T.press('interact');
  step(0.3);
  out.drill = H()._game && H()._game.kind;
  return out;
});
record('Juno opens the gate (8 s); the drill goes on the vault door', r.gate > 0.7 && r.stage === 'l_drill' && r.drill === 'drill', r);
await pic('finale-drill');
// Hold the drill in the green: down for a beat, up for a beat (Space held by the screen's own key handler).
r = await ev(() => {
  const g = VH.game;
  const j = H().job;
  const G = H()._game;
  let jams = 0;
  for (let i = 0; i < 900 && H()._game; i++) {
    G.keyHold = G.press < 0.7;
    step(0.1);
    if (G.jam > 0) jams++;
    for (const a of j.spawned) if (a.heistHostile && !a.dead && Math.random() < 0.05) a.damage(999, 'player', 'bullet');
  }
  return { drill: +j.data.drill.toFixed(2), waves: j.data.waves, stage: j.stage, jams };
});
record('the drill through the door with waves of security (two)', r.drill >= 1 && r.waves === 2 && r.stage === 'loot', r);
r = await ev(() => Object.assign({ keyUp: !!H()._keyUp }, window.lis));
record('the drill leaves no window listeners behind', r.add >= 2 && r.add === r.rem && !r.keyUp, r);
r = await ev(() => {
  const g = VH.game;
  const j = H().job;
  step(7);
  // (A grab is under way when the job ends: the freeze must not outlive it. A cancelled grab, then on.)
  const l0 = H()._loot[0];
  g.player.teleport(l0.def.x - 1.0, l0.def.z, Math.PI / 2, 0.15);
  step(0.4);
  T.press('interact');
  step(0.3);
  window.grabFrozen = g.player.frozen && !!j.data.grab;
  j.data.grab = null;
  g.player.frozen = false;
  for (const l of H()._loot) {
    if (j.stage !== 'loot') break;
    g.player.teleport(l.def.x - 1.0, l.def.z, Math.PI / 2, 0.15);
    step(0.4);
    if (g.interaction.current && g.interaction.current.kind === 'heistAct') { T.press('interact'); step(2.2); }
  }
  const out = { carried: j.data.carried.length, stage: j.stage };
  const v = j.data.getaway;
  g.player.teleport(v.pos.x + 2, v.pos.z, 0, v.pos.y);
  g.vehicles.beginEnter({ v, side: 1, x: g.player.pos.x, z: g.player.pos.z });
  g.vehicles._finishEnter();
  step(0.6);
  out.heat = g.police.level;
  g.police.setLevel(0, 'test');
  const L = C().P.LOCKUP;
  v.place(L.x0 - 6, (L.door0 + L.door1) / 2, 0);
  v.vel && v.vel.set(0, 0, 0);
  step(1.0);
  out.done = !H().job;
  if (!out.done) out.left = { stage: j.stage, heat: g.police.level, speed: +(v.speed || 0).toFixed(2), inCar: g.player.vehicle === v, at: H()._atLockup(10) };
  out.last = H().state.last;
  out.loud = g.achievements.has('heist_loud');
  g.player.godMode = false;
  return out;
});
record('loud: six grabs (Carmen\'s extra bag), out with four stars, home', r.carried === 6 && r.heat >= 3 && r.done && r.last.approach === 'loud' && r.loud, r);
record('loud pays less than quiet for the same haul (dye packs)', r.last.gross < 6 * 520000 * 0.81, r.last);

// ------------------------------------------------------------------ CASINO-FIX: the play-test's and the review's cases
// Killed mid-grab: up at the hospital and able to walk.
r = await ev(async () => {
  const g = VH.game;
  if (g.player.inVehicle) g.vehicles.exitVehicle();
  step(1);
  const s = H().state;
  s.cooldown = 0;
  s.preps = { inside: true, wheels: true, eyes: true };
  s.approach = 'loud';
  H()._startFinale();
  await new Promise((res) => setTimeout(res, 500));
  step(1.2);
  const j = H().job;
  // Straight to the vault with the bags (what a real night gets to), then a grab, then a fatal shot.
  j.data.drill = 1;
  C().vaultTarget = 1;
  C().vaultOpen = 1;
  for (const a of j.spawned) if (a.heistHostile && !a.dead) a.damage(999, 'player', 'bullet');
  H()._stage('loot');
  const l0 = H()._loot[0];
  g.player.teleport(l0.def.x - 1.0, l0.def.z, Math.PI / 2, 0.15);
  step(0.4);
  T.press('interact');
  step(0.3);
  const out = { grabbing: !!(j.data.grab && g.player.frozen) };
  g.player.damage(9999, 'test');
  step(8);
  if (g.player.state === 'dead' && g.respawn) g.respawn();
  step(2);
  out.job = !!H().job;
  out.frozen = g.player.frozen;
  const x0 = g.player.pos.x, z0 = g.player.pos.z;
  g.cameraRig.yaw = g.player.heading;
  T.hold('moveForward');
  step(1.5);
  T.release('moveForward');
  out.moved = +Math.hypot(g.player.pos.x - x0, g.player.pos.z - z0).toFixed(2);
  return out;
});
record('killed mid-grab: the job ends and Jay walks away from the hospital (not frozen)', (r.grabbing || (await ev(() => window.grabFrozen))) && !r.job && !r.frozen && r.moved > 1, r);

// Paused at a table: the screen steps aside, Enter resumes the game (not a hand), and he's still seated after.
r = await ev(() => {
  const g = VH.game;
  g.player.money = Math.max(g.player.money, 2000);
  g.police.setLevel(0, 'test');
  g.player.teleport(1046, -20, 0, 5.15);
  step(0.5);
  C().sit(C().P.tables.find((q) => q.id === 'bj1'));
  step(0.3);
  window.m0 = g.player.money;
  g.pause();
  return { sat: !!C().session, state: g.state, held: C().ui.root.classList.contains('hidden-pause') };
});
await p.keyboard.press('Enter');
await step(0.5);
r = Object.assign(r, await ev(() => {
  const g = VH.game;
  return { after: g.state, delta: g.player.money - window.m0, bj: C().session && C().session.game.state, shown: !C().ui.root.classList.contains('hidden-pause'), input: g.input.enabled, frozen: g.player.frozen };
}));
record('paused at a table: the screen steps aside, Enter resumes (no hand dealt), still seated with Jay\'s keys off', r.sat && r.state === 'paused' && r.held && r.after === 'playing' && r.delta === 0 && r.bj === 'bet' && r.shown && !r.input && r.frozen, r);
// Forced up mid-hand: the hand is played out, never handed back.
r = await ev(() => {
  const g = VH.game;
  const bj = C().session.game;
  const m0 = g.player.money, w0 = C().stats.wagered, p0 = C().stats.paid;
  bj.bet = 100;
  bj.deal();
  step(0.3); // (mid-deal)
  C().leave('alarm');
  step(0.2);
  return { session: !!C().session, net: g.player.money - m0, settled: C().stats.paid - p0 - (C().stats.wagered - w0) };
});
record('forced up mid-hand: the hand is played out (the cash moves by its result, no refund)', !r.session && r.net === r.settled, r);
await ev(() => { VH.game.police.setLevel(0, 'test'); C().alarm = 0; });

// Roulette by keys: a street and a six line from the row under the numbers.
r = await sitAt('rl1');
await key('ArrowDown'); await key('ArrowDown'); await key('ArrowDown'); // cy 2 → 5: the streets
await key('Space');
await key('ArrowRight');
await key('Space');
await pic('roulette-street-keys');
r = await ev(() => [...C().session.game.bets.keys()]);
record('roulette by keys: a street and a six line (st:, ln:) from the cursor', r.some((k) => k.startsWith('st:')) && r.some((k) => k.startsWith('ln:')), r);
await key('KeyS', 3.5);
await step(6);
await key('Escape', 0.4);

// The slot's camera: over his shoulder, the machine's screen clear of his head.
r = await sitAt('s0w4');
r = await ev(() => {
  const g = VH.game, s = C().session;
  if (!s) return { ok: false };
  C()._shot(10, g.renderer.camera);
  const c = g.renderer.camera.position, sp = s.spot, FY = C().P.FY;
  // The line from the camera to the middle of the reels, and Jay's head (seated: about 1.45 m over the floor).
  const ax = c.x, ay = c.y, az = c.z, bx = sp.x, by = FY + 1.37, bz = sp.z;
  const hx = sp.seat.x, hy = FY + 1.45, hz = sp.seat.z;
  const vx = bx - ax, vy = by - ay, vz = bz - az;
  const t = Math.max(0, Math.min(1, ((hx - ax) * vx + (hy - ay) * vy + (hz - az) * vz) / (vx * vx + vy * vy + vz * vz)));
  const miss = Math.hypot(ax + vx * t - hx, ay + vy * t - hy, az + vz * t - hz);
  return { ok: true, miss: +miss.toFixed(2) };
});
record('the slot\'s camera sees the machine past Jay\'s head (over his shoulder)', r.ok && r.miss > 0.3, r);
await pic('slot-camera');
await key('Escape', 0.4);

// The Gilded Room's rope: no jumping it.
r = await ev(() => {
  const g = VH.game;
  const H0 = C().P.hlDoor;
  C().hlAccess = false;
  step(0.3);
  g.player.teleport(H0.x + 1.7, (H0.z0 + H0.z1) / 2, -Math.PI / 2, 5.15);
  step(0.3);
  g.cameraRig.yaw = -Math.PI / 2;
  T.hold('moveForward');
  step(0.25);
  T.press('jump');
  step(1.5);
  T.release('moveForward');
  return { x: +g.player.pos.x.toFixed(2), rope: H0.x + 0.8, outside: g.player.pos.x > H0.x + 0.95 };
});
record('the Gilded Room\'s rope can\'t be jumped', r.outside, r);

// Saves: never inside the locked staff side; during a job, where the job began.
r = await ev(() => {
  const g = VH.game, P = C().P;
  const out = {};
  g.player.teleport(1080, -10, Math.PI, 0.15); // the vault level, no job, no access
  step(0.3);
  out.where = C().where;
  const d1 = g.missions._saveData();
  out.vaultSave = { x: +d1.pos.x.toFixed(1), y: +d1.pos.y.toFixed(2), z: +d1.pos.z.toFixed(1) };
  out.vaultOut = Math.abs(d1.pos.x - (P.dockApron.x - 3)) < 0.1 && Math.abs(d1.pos.z - (P.dockApron.z + 6)) < 0.1;
  const L = P.LOCKUP;
  g.player.teleport(L.x0 - 4, (L.door0 + L.door1) / 2, 0, 0.15);
  step(0.3);
  H().state.cooldown = 0;
  H()._startPrep('eyes');
  step(0.3);
  out.job = H().job && H().job.id;
  g.player.teleport(1080, -10, Math.PI, 0.15);
  g.police.setLevel(3, 'test');
  g.environment.hours = 2.5;
  step(0.3);
  const d2 = g.missions._saveData();
  out.jobSave = { x: +d2.pos.x.toFixed(1), z: +d2.pos.z.toFixed(1), heat: d2.heat, hours: d2.hours };
  out.jobOk = Math.abs(d2.pos.x - (L.x0 - 4)) < 0.5 && d2.heat === 0 && d2.hours !== 2.5;
  g.police.setLevel(0, 'test');
  return out;
});
record('a save in the vault level comes back outside the dock; one during a job, where the job began (no heat)', r.where === 'vault' && r.vaultOut && r.job === 'eyes' && r.jobOk, r);

// A gun out on the floor during a prep: the warning still comes.
r = await ev(() => {
  const g = VH.game;
  C().alarm = 0;
  C()._warned = -999;
  g.player.teleport(1046, -18, 0, 5.15);
  g.combat.giveWeapon('pistol', 60, true);
  g.combat.select('pistol');
  step(0.5);
  T.hold('aim');
  step(1.0);
  T.release('aim');
  g.player.aiming = false;
  g.combat.select('fists');
  step(0.3);
  return { job: H().job && H().job.id, warned: C()._warned > 0 };
});
record('a gun drawn during the Eyes prep gets the guards\' warning', r.job === 'eyes' && r.warned, r);

// The pause menu drops a prep; walking away for good drops one too.
r = await ev(() => {
  const g = VH.game;
  g.pause();
  const btn = g.ui.abandonBtn;
  const out = { shown: btn.style.display !== 'none', label: btn.textContent.trim() };
  btn.click();
  step(0.3);
  out.job = !!H().job;
  out.state = g.state;
  const L = C().P.LOCKUP;
  g.player.teleport(L.x0 - 4, (L.door0 + L.door1) / 2, 0, 0.15);
  step(0.3);
  H()._startPrep('eyes');
  step(0.3);
  out.job2 = !!H().job;
  g.player.teleport(300, 0, 0, g.physics.groundHeight(300, 0, 40));
  step(1);
  out.job3 = !!H().job;
  return out;
});
record('a prep can be dropped: "Abandon job" in the pause menu, or by walking away', r.shown && /Abandon job/.test(r.label) && !r.job && r.state === 'playing' && r.job2 && !r.job3, r);

// The planning board, 220 m away, leaves the casino asleep.
r = await toBoard();
r = Object.assign(r, await ev(() => ({ awake: C().awake, people: C().people.length })));
record('the planning board opens without waking the casino (no people built 220 m away)', r.open && !r.awake && r.people === 0, r);
await key('Escape', 0.3);

// From the street with the doors shut, the floor's people aren't drawn (walls); through the open doors, they are.
r = await ev(() => {
  const g = VH.game, P = C().P, D = P.DOOR;
  g.player.teleport((D.x0 + D.x1) / 2, D.z - 16, Math.PI, g.physics.groundHeight((D.x0 + D.x1) / 2, D.z - 16, 3));
  g.cameraRig.yaw = Math.PI;
  step(1.5);
  const inside = C().people.filter((a) => a.pos.x > P.IN.x0 && a.pos.x < P.IN.x1 && a.pos.z > P.IN.z0 && a.pos.z < P.IN.z1);
  const out = { awake: C().awake, inside: inside.length, drawnShut: inside.filter((a) => a.visible).length, hidden: inside.filter((a) => a.occluded).length, door: +C().doorOpen.toFixed(2) };
  g.player.teleport(1046, -20, 0, 5.15);
  step(1);
  out.drawnIn = C().people.filter((a) => a.visible).length;
  return out;
});
record('from the street the floor\'s people are hidden by the walls; on the floor they are drawn', r.awake && r.inside > 20 && (r.door > 0.02 || (r.drawnShut === 0 && r.hidden === r.inside)) && r.drawnIn > 5, r);

// ------------------------------------------------------------------ dying on a job; save and load; a new game
r = await ev(() => {
  const g = VH.game;
  if (g.player.inVehicle) g.vehicles.exitVehicle();
  step(1);
  const s = H().state;
  s.cooldown = 0;
  H()._startPrep('eyes');
  step(0.3);
  const had = !!H().job;
  g.player.damage(9999, 'test');
  step(0.3);
  return { had, job: !!H().job, filter: !!g.interaction.filter };
});
record('dying on a job ends it and leaves nothing behind', r.had && !r.job && !r.filter, r);
await ev(() => { const g = VH.game; step(8); if (g.player.state === 'dead' && g.respawn) g.respawn(); step(2); });
r = await ev(() => {
  const C0 = C();
  const d = JSON.parse(JSON.stringify(C0.serialize()));
  const before = { wagered: C0.stats.wagered, runs: H().state.runs, best: H().state.best, crew: H().state.crew.driver, unlocked: H().state.unlocked };
  C0.load(undefined); // an old save: no casino
  const fresh = { wagered: C0.stats.wagered, runs: H().state.runs, unlocked: H().state.unlocked };
  C0.load(d);
  const after = { wagered: C0.stats.wagered, runs: H().state.runs, best: H().state.best, crew: H().state.crew.driver, unlocked: H().state.unlocked };
  return { before, fresh, after };
});
record('save and load: the figures and the heist board come back; an old save starts fresh', JSON.stringify(r.before) === JSON.stringify(r.after) && r.fresh.wagered === 0 && r.fresh.runs === 0 && !r.fresh.unlocked, r);
r = await ev(() => {
  const g = VH.game;
  g.player.teleport(1046, -20, 0, 5.15);
  step(0.5);
  C().sit(C().P.tables.find((q) => q.id === 'bj1'));
  step(0.2);
  const sat = !!C().session;
  g.newGame();
  g.advance(3);
  return { sat, session: !!C().session, ui: C().ui.isOpen, heist: !!H().job, stats: C().stats.wagered, input: g.input.enabled };
});
record('a new game from a seat: nothing left behind (no seat, no screen, fresh figures)', r.sat && !r.session && !r.ui && !r.heist && r.stats === 0, r);

await b.close();
const bad = results.filter((x) => !x.ok);
if (errs.length) console.log('page errors:\n' + errs.join('\n'));
console.log('\n[casino-test] ' + (results.length - bad.length) + '/' + results.length + ' passed' + (SHOTS ? ' (pictures in ' + OUT + ')' : ''));
process.exit(bad.length || errs.length ? 1 : 0);
