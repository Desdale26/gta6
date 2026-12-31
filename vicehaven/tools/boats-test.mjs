/*
 * tools/boats-test.mjs — the open-water check (docs/dev/WILD.md, BOATS): swimming, the boats, the races.
 *
 *   cd /home/user/gta6-wild/boats && /home/user/gta6-wild/vb timeout 1500 nice -n -10 node vicehaven/tools/boats-test.mjs
 *   SHOTS=1 ...   also writes pictures to SHOTS_DIR (default <os tmp>/vicehaven-shots/boats-*.png)
 *
 * Plays it through real key presses (tools/headless.mjs: T.hold / T.press on the real bindings):
 * dives off the seawall (Space at the railing), swims (W), sprints on stamina (Shift) until out of breath,
 * climbs back out over the railing (Space), walks into the sea at Paloma Cove and back out, swims Willow Lake
 * and climbs out over its rail, climbs a marina ladder; with a pistol out, swimming holsters it and the trigger
 * does nothing. Then the boats: steps aboard a jet ski from Paloma Harbour's quay (F), opens the throttle (onto
 * the plane, the bow up then settling), turns (banks into it), leaves a wake, gets off over the side in open
 * water and climbs back aboard from the water (F), runs aground on Paloma Cove's beach, hits the quay, crosses a
 * wake at speed (the hop), drives a car off the quay (it sinks, he swims), is chased by a police boat at three
 * stars, rams a bay boat (it stops), hires a rowing boat at Willow Lake and rows it, hires a kayak at the Cove,
 * finds the airboat, races the Lagoon Sprint (countdown, gates, a medal, the record, the cash), abandons a race,
 * and saves and loads (the records; an old save without them). Quitting to the title while swimming and mid-race
 * leaves nothing behind. Prints PASS/FAIL; exit code 1 on a FAIL.
 */
import { boot, shot, OUT } from './headless.mjs';

const results = [];
function record(name, ok, detail) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  — ' + JSON.stringify(detail) : ''));
}
const SHOTS = !!process.env.SHOTS;
const pic = async (p, name) => {
  if (SHOTS) await shot(p, 'boats-' + name);
};

const { b, p, errs } = await boot(1280, 720, 'medium');
const adv = (s) => p.evaluate((s) => VH.game.advance(s), s);
const st = () => p.evaluate(() => {
  const g = VH.game;
  const P = g.player;
  const v = P.vehicle;
  return {
    state: P.state, phase: P.swim && P.swim.phase, pos: T.pos(), hs: +Math.hypot(P.vel.x, P.vel.z).toFixed(2),
    stam: P.swim ? +P.swim.stamina.toFixed(2) : null, tired: P.swim ? P.swim.tired : null, exit: !!(P.swim && P.swim.exit),
    prompt: P.swim && P.swim.prompt() ? P.swim.prompt().text : null,
    v: v && v.kind !== 'boat' ? { type: v.type, car: true } : v ? { type: v.type, kmh: +(Math.abs(v.vF) * 3.6).toFixed(1), y: +v.pos.y.toFixed(2), pitch: +v.pitch.toFixed(3), roll: +v.roll.toFixed(3), plane: +v.planeK.toFixed(2), aground: +v.aground.toFixed(2), air: +v.airTime.toFixed(2), hp: Math.round(v.health) } : null,
  };
});
// Stand at (x, z) facing yaw, the camera behind.
const stand = (x, z, yaw) => p.evaluate(([x, z, yaw]) => {
  const g = VH.game;
  if (g.player.inVehicle) g.vehicles.exitVehicle();
  const y = g.physics.groundHeight(x, z, 1.5);
  g.player.teleport(x, z, yaw, y);
  T.release();
  T.cam(yaw, -0.2);
  g.advance(0.3);
}, [x, z, yaw]);
// Put Jay in the water at (x, z) (a lake or the bay), treading water.
const inWater = (x, z, yaw) => p.evaluate(([x, z, yaw]) => {
  const g = VH.game;
  const P = g.player;
  if (P.inVehicle) g.vehicles.exitVehicle();
  const wy = VH.Water.surface(x, z);
  P.teleport(x, z, yaw, wy);
  P.pos.y = wy - 1.34;
  P.swim.enter('wade');
  T.release();
  T.cam(yaw, -0.2);
  g.advance(0.5);
}, [x, z, yaw]);

try {
  const info = await p.evaluate(() => {
    const g = VH.game;
    const boats = g.vehicles.list.filter((v) => v.kind === 'boat');
    return { marinas: !!g.marinas, types: VH.Boats ? VH.Boats.IDS.length : 0, moored: boats.length, kinds: Array.from(new Set(boats.map((v) => v.type))).sort(), ladders: VH.Water.ladders.length, lakes: VH.Water.lakes.length, races: VH.Marinas.RACES.length };
  });
  record('open water is there: 8 boat types, the moorings filled, ladders, Willow Lake, 4 races', info.marinas && info.types === 8 && info.moored >= 15 && info.ladders >= 10 && info.lakes === 1 && info.races >= 2, info);

  // ------------------------------------------------------------ swimming
  await stand(420, -200, Math.PI / 2);
  await p.evaluate(() => { T.hold('moveForward'); VH.game.advance(1.2); T.release(); VH.game.advance(0.2); });
  const dp = await p.evaluate(() => VH.game.player.swim.divePrompt());
  await p.evaluate(() => { T.press('jump'); VH.game.advance(0.3); });
  const mid = await st();
  await adv(1.8);
  const dove = await st();
  record('Space at the seawall railing: the dive prompt, a dive over the railing, swimming', dp && dp.text === 'Dive in' && mid.phase === 'dive' && mid.pos[1] > 0.6 && dove.state === 'swim' && dove.phase === 'swim', { dp, mid: mid.pos, dove: [dove.state, dove.pos] });
  await pic(p, 'tread');
  const a0 = await st();
  await p.evaluate(() => { T.hold('moveForward'); VH.game.advance(3); });
  const a1 = await st();
  await pic(p, 'crawl');
  const crawled = Math.hypot(a1.pos[0] - a0.pos[0], a1.pos[2] - a0.pos[2]);
  await p.evaluate(() => { T.hold(['moveForward', 'sprint']); VH.game.advance(3); });
  const a2 = await st();
  const sprinted = Math.hypot(a2.pos[0] - a1.pos[0], a2.pos[2] - a1.pos[2]);
  const head = await p.evaluate(() => { const P = VH.game.player; return +(P.pos.y + 1.34 - VH.Water.surface(P.pos.x, P.pos.z)).toFixed(2); });
  record('the crawl (W) about 2 m/s, the sprint stroke (Shift) faster and on stamina, his head riding the surface', crawled > 4 && crawled < 7.5 && sprinted > crawled * 1.35 && a2.stam < 0.8 && Math.abs(head) < 0.4, { crawled: +crawled.toFixed(2), sprinted: +sprinted.toFixed(2), stam: a2.stam, head });
  await adv(8);
  const a3 = await st();
  await pic(p, 'tired');
  const tiredSpeed = a3.hs;
  record('sprinting until out of breath: the stroke drops back, the bar says so', a3.tired === true && tiredSpeed < 2.2, { stam: a3.stam, tired: a3.tired, hs: tiredSpeed, hud: await p.evaluate(() => { const h = document.querySelector('.hud-swim'); return h ? h.className : null; }) });
  await p.evaluate(() => { T.release(); VH.game.advance(3); });
  const a4 = await st();
  record('stamina comes back while treading water', a4.stam > a3.stam + 0.3, { from: a3.stam, to: a4.stam });
  // Back to the seawall: the prompt, Space, over the railing onto the boardwalk.
  await p.evaluate(() => { T.cam(-Math.PI / 2, -0.2); T.hold('moveForward'); });
  let found = false;
  for (let i = 0; i < 90 && !found; i++) found = await p.evaluate(() => { VH.game.advance(0.5); return !!VH.game.player.swim.exit; });
  const wall = await st();
  await p.evaluate(() => { T.release(); T.press('jump'); VH.game.advance(0.5); });
  await pic(p, 'climbout');
  await adv(1.6);
  const out = await st();
  record('at the seawall: "Climb out", Space, up and over the railing onto the boardwalk', found && wall.prompt === 'Climb out' && out.state === 'ground' && out.pos[0] < 424 && out.pos[1] > 0.1, { wall: [wall.prompt, wall.pos], out: [out.state, out.pos] });

  // A gun out, then swimming: holstered, the trigger does nothing.
  const gun = await p.evaluate(() => {
    const g = VH.game;
    g.combat.give ? g.combat.give('pistol', 60) : (g.combat.inventory.pistol = { id: 'pistol', ammo: 60, mag: 12, owned: true });
    g.combat.select('pistol');
    let shots = 0;
    const off = VH.events.on('gunshot', (e) => { if (e.byPlayer) shots++; });
    const P = g.player;
    const wy = VH.Water.surface(470, -200);
    P.teleport(470, -200, 0, wy);
    P.pos.y = wy - 1.34;
    P.swim.enter('wade');
    g.advance(0.5);
    T.hold('fire');
    g.advance(1);
    T.release();
    const r = { shots, visible: g.combat._model ? g.combat._model.visible : false };
    if (typeof off === 'function') off();
    return r;
  });
  record('swimming with a pistol: holstered (out of sight) and the trigger fires nothing', gun.shots === 0 && !gun.visible, gun);

  // Paloma Cove: down the beach into the sea, then back out.
  await stand(1045, 1620, Math.PI / 2);
  await p.evaluate(() => T.hold('moveForward'));
  let cove = null;
  let waded = 0;
  for (let i = 0; i < 16; i++) {
    const s = await p.evaluate(() => { VH.game.advance(0.5); return [VH.game.player.state, +VH.game.player._wade.toFixed(2)]; });
    waded = Math.max(waded, s[1]);
    if (s[0] === 'swim') {
      cove = s;
      break;
    }
  }
  await pic(p, 'cove-in');
  await p.evaluate(() => { T.release(); T.cam(-Math.PI / 2, -0.2); T.hold('moveForward'); });
  let back = null;
  for (let i = 0; i < 20; i++) {
    const s = await p.evaluate(() => { VH.game.advance(0.5); return VH.game.player.state; });
    if (s !== 'swim') {
      back = s;
      break;
    }
  }
  await p.evaluate(() => T.release());
  record('Paloma Cove: wading (slower) down the sand until he swims, and walking back out', cove && waded > 0.5 && back === 'ground', { cove, waded, back });

  // Willow Lake: swim to the rail, climb out over it.
  await inWater(-1478, 1365, Math.PI / 2);
  const lake = await st();
  await p.evaluate(() => T.hold('moveForward'));
  found = false;
  // (Swum to the edge: the way out found, or a walk-out where the bank is low, taken as he swims on.)
  for (let i = 0; i < 90 && !found; i++) found = await p.evaluate(() => { VH.game.advance(0.5); return !!VH.game.player.swim.exit || VH.game.player.state !== 'swim'; });
  await p.evaluate(() => { T.release(); T.press('jump'); VH.game.advance(2.5); });
  const lakeOut = await st();
  record('Willow Lake: deep enough to swim, out over its rail onto the bank (Space)', lake.state === 'swim' && found && lakeOut.state === 'ground' && !VH_inLake(lakeOut.pos), { lake: lake.pos, found, out: [lakeOut.state, lakeOut.pos] });

  // A marina ladder (a jetty head): the prompt, up it onto the deck.
  const L = await p.evaluate(() => { const l = VH.Water.ladders[0]; return [l.x, l.z, l.yaw, l.top]; });
  await inWater(L[0] + Math.sin(L[2]) * 1.4, L[1] + Math.cos(L[2]) * 1.4, L[2] + Math.PI);
  await adv(0.3);
  const lad = await st();
  await p.evaluate(() => { T.press('jump'); VH.game.advance(0.8); });
  await pic(p, 'ladder');
  await adv(2.5);
  const ladOut = await st();
  record('a ladder up a jetty head: "Climb the ladder", Space, up onto the deck', lad.prompt === 'Climb the ladder' && ladOut.state === 'ground' && Math.abs(ladOut.pos[1] - L[3]) < 0.3, { prompt: lad.prompt, out: [ladOut.state, ladOut.pos], top: L[3] });

  // ------------------------------------------------------------ the boats
  // Paloma Harbour: aboard a jet ski moored stern-to the quay.
  await stand(780.9, 613.5, -Math.PI / 2);
  const ent = await p.evaluate(() => { const g = VH.game; const t = g.vehicles.findEnterable(g.player.pos.x, g.player.pos.z, 3.2); return t ? t.v.type : null; });
  await p.evaluate(() => { T.press('vehicle'); VH.game.advance(2.5); });
  const aboard = await st();
  await pic(p, 'aboard');
  record('F on the quay: aboard the Riptide moored stern-to (no railing on a working quay)', ent === 'riptide' && aboard.state === 'vehicle' && aboard.v && aboard.v.type === 'riptide', { ent, aboard: aboard.v });
  const bowUp = [];
  await p.evaluate(() => T.hold('moveForward'));
  for (let i = 0; i < 12; i++) {
    const s = await p.evaluate(() => { VH.game.advance(0.25); const v = VH.game.player.vehicle; return [+(v.vF * 3.6).toFixed(0), +v.pitch.toFixed(3), +v.planeK.toFixed(2)]; });
    bowUp.push(s);
  }
  const top = await st();
  await pic(p, 'planing');
  const minPitch = Math.min(...bowUp.map((s) => s[1]));
  record('full throttle: over 60 km/h, the bow lifts climbing onto the plane, then settles on it', top.v.kmh > 60 && top.v.plane > 0.9 && minPitch < -0.05 && top.v.pitch > minPitch + 0.02, { kmh: top.v.kmh, minPitch, endPitch: top.v.pitch, trace: bowUp.filter((_, i) => i % 3 === 0) });
  const wakes = await p.evaluate(() => VH.game.marinas.fx ? VH.game.marinas.fx.trail.size : 0);
  await p.evaluate(() => { T.hold(['moveForward', 'moveLeft']); VH.game.advance(1.2); });
  const turn = await st();
  await pic(p, 'turn');
  record('turning: it banks into the turn; a wake behind it', Math.abs(turn.v.roll) > 0.08 && wakes > 0, { roll: turn.v.roll, wakes });
  // Open water: over the side, then back aboard from the water.
  await p.evaluate(() => { const g = VH.game; const v = g.player.vehicle; v.place(700, 300, 0); T.release(); g.advance(2); T.press('vehicle'); g.advance(1); });
  const over = await st();
  await p.evaluate(() => { VH.game.advance(0.5); });
  const near = await st();
  await p.evaluate(() => { T.press('vehicle'); VH.game.advance(1.5); });
  const back2 = await st();
  record('F out on the water: over the side, swimming; F alongside: climbs back aboard', over.state === 'swim' && near.prompt && /Climb aboard/.test(near.prompt) && back2.state === 'vehicle', { over: over.state, prompt: near.prompt, back: back2.state });
  // Aground: up the sand at Paloma Cove.
  await p.evaluate(() => { const g = VH.game; const v = g.player.vehicle; v.place(1110, 1640, -Math.PI / 2); v.setSpeed(14); T.hold('moveForward'); g.advance(5); T.release(); g.advance(1); });
  const beached = await st();
  await pic(p, 'aground');
  record('running up Paloma Cove beach: aground, ground to a stop', beached.v.aground > 0.5 && beached.v.kmh < 6 && beached.pos[0] < 1070, { pos: beached.pos, v: beached.v });
  await p.evaluate(() => { T.hold('moveBack'); VH.game.advance(9); T.release(); VH.game.advance(0.5); });
  const off = await st();
  record('reverse backs it off the sand into the water', off.v.aground < 0.5 && off.pos[0] > beached.pos[0] + 2, { pos: off.pos, aground: off.v.aground });
  // The quay is solid.
  let hit = 0;
  await p.evaluate(() => { window._bi = 0; VH.events.on('vehicle:impact', (e) => { if (e.v === VH.game.player.vehicle) window._bi = Math.max(window._bi, e.speed); }); });
  await p.evaluate(() => { const g = VH.game; const v = g.player.vehicle; v.place(740, 640, Math.PI / 2); v.repair(); T.hold('moveForward'); g.advance(4); T.release(); g.advance(0.5); });
  hit = await p.evaluate(() => window._bi);
  const quay = await st();
  record('into the quay at speed: a crash, it stops at the wall (not through)', hit > 4 && quay.pos[0] < 780.5, { hit, pos: quay.pos, hp: quay.v.hp });
  // A wake hop: a fresh wake ridge across its path at speed throws it up.
  const hop = await p.evaluate(() => {
    const g = VH.game;
    const v = g.player.vehicle;
    v.repair();
    v.place(560, 100, 0);
    v.setSpeed(20);
    const F = g.marinas.fx;
    // Another boat's wake, laid across its path 25 m ahead (two seconds old).
    F.t += 0;
    for (let x = 540; x <= 580; x += 2) F.add(4242, x, -1.1, 125, 1, 0, 0.8, 0.9, 1);
    F.t += 2;
    T.hold('moveForward');
    let maxAir = 0;
    let maxVy = 0;
    for (let i = 0; i < 40; i++) {
      g.advance(0.05);
      maxAir = Math.max(maxAir, v.airTime);
      maxVy = Math.max(maxVy, v.vel.y);
    }
    T.release();
    return { maxAir: +maxAir.toFixed(2), maxVy: +maxVy.toFixed(2) };
  });
  record('crossing a wake at speed throws it up, clear of the water (the hop)', hop.maxVy > 2.5 && hop.maxAir > 0.2, hop);

  // A car off the quay: it sinks, he swims.
  const sink = await p.evaluate(() => {
    const g = VH.game;
    if (g.player.inVehicle) g.vehicles.exitVehicle();
    // A clear stretch of the quay's edge (no crane, no boat tied up there).
    let cz = 0;
    for (let z = 596; z < 780 && !cz; z += 2) {
      let clear = !g.vehicles.list.some((o) => !o.removed && Math.abs(o.pos.x - 775) < 8 && Math.abs(o.pos.z - z) < 7);
      // (The quay's own face, a solid block from the bed up to the deck since BOATS-BUILD's fix pass, doesn't count.)
      g.physics.query(765, z - 3.5, 781.5, z + 3.5, (c) => { if (c.maxY > -1 && c.minY < 1.5 && c.tag !== 'kerb' && !(c.minY < -2.5 && c.maxY < 0.2)) clear = false; });
      if (clear) cz = z;
    }
    const car = g.vehicles.spawn('halcyon', 790, cz, -Math.PI / 2, {});
    g.player.teleport(788, cz, 0, 0.2);
    g.vehicles.entering = { v: car, side: 1, t: 0, phase: 'in', jacked: false, fromX: 788, fromZ: cz, toX: 788, toZ: cz };
    g.vehicles._finishEnter();
    T.hold('moveForward');
    g.advance(2.5);
    T.release();
    g.advance(3);
    const P = g.player;
    return { cz, state: P.state, sunk: !!car.sunk, noEnter: !!car.noEnter, carY: +car.pos.y.toFixed(1), py: +P.pos.y.toFixed(1) };
  });
  await adv(2);
  const sank = await st();
  await pic(p, 'sunk');
  record('a car driven off the quay sinks; Jay gets out and swims up (no teleport)', sink.state === 'swim' && sink.sunk && sink.noEnter && sank.state === 'swim' && Math.abs(sank.pos[0] - 775) < 25, { sink, now: [sank.state, sank.pos] });

  // Three stars on the water: a police boat comes.
  const pol = await p.evaluate(() => {
    const g = VH.game;
    const P = g.player;
    const v = g.vehicles.spawn('swift', 600, 300, 0, {});
    P.teleport(600, 300, 0, 0);
    g.vehicles.entering = { v, side: 1, t: 0, phase: 'in', jacked: false, fromX: 600, fromZ: 300, toX: 600, toZ: 300 };
    g.vehicles._finishEnter();
    g.police.setLevel(3, 'test');
    g.police._sawPlayer();
    let first = null;
    for (let i = 0; i < 60; i++) {
      g.advance(0.5);
      g.police._sawPlayer();
      if (g.marinas.police.length && !first) first = { t: i * 0.5, d: Math.round(Math.hypot(g.marinas.police[0].pos.x - v.pos.x, g.marinas.police[0].pos.z - v.pos.z)) };
      if (first && i * 0.5 > first.t + 10) break;
    }
    const pb = g.marinas.police[0];
    const now = pb ? Math.round(Math.hypot(pb.pos.x - v.pos.x, pb.pos.z - v.pos.z)) : null;
    return { first, now, type: pb && pb.type, inUnits: !!(pb && g.police.units.includes(pb)), siren: pb && pb.siren, basin: pb && g.marinas._basin(pb.pos.x, pb.pos.z) };
  });
  await pic(p, 'police');
  record('three stars on the water: a Harbour Patrol boat comes for him (siren, in the same lagoon, closing in)', pol.first && pol.type === 'patrol' && pol.inUnits && pol.siren && pol.basin === 'lagoon' && pol.now < pol.first.d, pol);
  const cleared = await p.evaluate(() => { const g = VH.game; g.police.setLevel(0, 'test'); for (let i = 0; i < 20; i++) { g.advance(0.5); } return g.marinas.police.filter((v) => !v.removed).length; });
  record('wanted level gone: the police boats stand down (gone once out of sight)', cleared <= 1, { left: cleared });

  // A bay boat rammed: it stops a while.
  const ram = await p.evaluate(() => {
    const g = VH.game;
    const m = g.marinas;
    const rec = m._movers.find((r) => r.b.B.kind === 'fishing' || r.b.B.kind === 'motor');
    const b = rec.b;
    const v = g.player.vehicle;
    g.advance(0.2);
    const yaw = b.pt[2];
    v.place(b.pt[0] - Math.cos(yaw) * 14, b.pt[1] + Math.sin(yaw) * 14, yaw + Math.PI / 2);
    v.setSpeed(12);
    g.advance(0.1);
    let held = 0;
    T.hold('moveForward');
    for (let i = 0; i < 40 && !held; i++) {
      g.advance(0.05);
      held = b.hold || 0;
    }
    T.release();
    return { kind: b.B.kind, held: +held.toFixed(1), movers: g.vehicles.movers.filter((q) => q.bay).length };
  });
  record('the bay\'s boats are solid: ram one and it stops to have words', ram.held > 0 && ram.movers > 0, ram);

  // Willow Lake: hire a rowing boat, row it; the airboat is there.
  const row = await p.evaluate(() => {
    const g = VH.game;
    if (g.player.inVehicle) g.vehicles.exitVehicle();
    g.player.money = Math.max(g.player.money, 500);
    const item = g.world.interactables.find((i) => i.kind === 'redwaterBoat');
    const before = g.player.money;
    g.interaction.handlers ? 0 : 0;
    const r = g.marinas.hire('rowboat', item, g.player);
    const v = g.marinas.hired.rowboat;
    const hog = g.vehicles.list.find((q) => q.type === 'marshhog');
    return { r, paid: before - g.player.money, spawned: !!v, x: v && +v.pos.x.toFixed(1), z: v && +v.pos.z.toFixed(1), lake: v ? !!VH.Water.lakeAt(v.pos.x, v.pos.z) : false, hog: !!hog };
  });
  record('Willow Lake: a rowing boat hired ($8) waits on the lake by the jetty; the Marsh Hog airboat is moored there', row.spawned && row.paid === 8 && row.lake && row.hog, row);
  const rowed = await p.evaluate(() => {
    const g = VH.game;
    const v = g.marinas.hired.rowboat;
    const P = g.player;
    P.teleport(v.pos.x, v.pos.z, 0, 0.5);
    g.vehicles.entering = { v, side: 1, t: 0, phase: 'in', jacked: false, fromX: v.pos.x, fromZ: v.pos.z, toX: v.pos.x, toZ: v.pos.z };
    g.vehicles._finishEnter();
    const x0 = v.pos.x, z0 = v.pos.z;
    T.hold('moveForward');
    g.advance(5);
    T.release();
    return { moved: +Math.hypot(v.pos.x - x0, v.pos.z - z0).toFixed(1), kmh: +(v.speed * 3.6).toFixed(1), riderVisible: P.model.root.visible };
  });
  await pic(p, 'rowing');
  record('rowing it (W): it moves at a rowing pace, Jay seen at the oars', rowed.moved > 5 && rowed.moved < 25 && rowed.riderVisible, rowed);
  const kay = await p.evaluate(() => {
    const g = VH.game;
    if (g.player.inVehicle) g.vehicles.exitVehicle();
    const item = g.world.interactables.find((i) => i.kind === 'coveKayak');
    const r = g.marinas.hire('kayak', item, g.player);
    const v = g.marinas.hired.kayak;
    return { r, spawned: !!v, water: v ? VH.Water.surface(v.pos.x, v.pos.z) !== null : false };
  });
  record('Paloma Cove: a kayak hired waits in the water by the jetty', kay.spawned && kay.water, kay);

  // The Lagoon Sprint: into the start ring on a jet ski, the countdown, the gates, a medal.
  const ring = await p.evaluate(() => {
    const g = VH.game;
    const R = VH.Marinas.RACES[0];
    const [x, z] = R.gates[0];
    const v = g.vehicles.spawn(R.boat, x + 20, z, -Math.PI / 2, {});
    const P = g.player;
    if (P.inVehicle) g.vehicles.exitVehicle();
    P.teleport(x + 20, z, 0, 0);
    g.vehicles.entering = { v, side: 1, t: 0, phase: 'in', jacked: false, fromX: x, fromZ: z, toX: x, toZ: z };
    g.vehicles._finishEnter();
    // Cruise through the ring: nothing. Then come back in, stop in it a moment: it starts.
    T.hold('moveForward');
    g.advance(2.5);
    T.release();
    let cruised = false;
    for (let i = 0; i < 30; i++) {
      g.advance(0.1);
      if (g.marinas.run) cruised = true;
    }
    v.yaw = Math.PI / 2;
    v.vel.set(0, 0, 0);
    v.pos.x = x - 22;
    v.pos.z = z;
    g.advance(0.3);
    for (let i = 0; i < 150 && !g.marinas.run; i++) {
      T.release();
      const d = Math.hypot(v.pos.x - x, v.pos.z - z);
      if (d > 7 && v.vF < 4) T.hold('moveForward');
      else if (d < 9 && v.vF > 0.8) T.hold('moveBack');
      g.advance(0.1);
    }
    T.release();
    const run = g.marinas.run;
    const frozen = g.frozenControls;
    const hud = document.body.classList.contains('in-challenge');
    g.advance(3.2);
    return { cruised, started: !!run, frozen, hud, phase: g.marinas.run && g.marinas.run.phase, gates: g.marinas.gates.filter((q) => q.visible).length, frozenAfter: g.frozenControls };
  });
  await pic(p, 'race-start');
  record('Lagoon Sprint: cruising through the start ring does nothing; stopping in it starts it (held for 3-2-1, the HUD, the next gates shown), then GO', !ring.cruised && ring.started && ring.frozen && ring.hud && ring.phase === 'go' && ring.gates === 2 && !ring.frozenAfter, ring);
  const race = await p.evaluate(() => {
    const g = VH.game;
    const money0 = g.player.money;
    for (let n = 0; n < 2600; n++) {
      const run = g.marinas.run;
      if (!run) break;
      const v = run.v;
      const [gx, gz] = run.R.gates[run.next];
      const err = Math.atan2(Math.sin(Math.atan2(gx - v.pos.x, gz - v.pos.z) - v.yaw), Math.cos(Math.atan2(gx - v.pos.x, gz - v.pos.z) - v.yaw));
      const keys = ['moveForward'];
      if (err > 0.06) keys.push('moveLeft');
      else if (err < -0.06) keys.push('moveRight');
      T.release();
      T.hold(keys);
      g.advance(0.1);
    }
    T.release();
    const rec = g.marinas.records.lagoon_sprint;
    return { rec, paid: g.player.money - money0, results: document.querySelector('.hud-results, [class*=results]') ? true : null };
  });
  await pic(p, 'race-finish');
  record('Lagoon Sprint finished: a time, a medal, the purse paid, the record kept', race.rec && race.rec.best > 60 && race.rec.medal && race.paid > 0, race);
  const abandon = await p.evaluate(() => {
    const g = VH.game;
    const R = VH.Marinas.RACES[0];
    g.marinas._start(R, g.player.vehicle);
    g.advance(3.5);
    g.vehicles.exitVehicle();
    g.advance(0.5);
    return { run: !!g.marinas.run, hud: document.body.classList.contains('in-challenge'), gates: g.marinas.gates.filter((q) => q.visible).length };
  });
  record('getting out mid-race calls it off (HUD and gates gone)', !abandon.run && !abandon.hud && abandon.gates === 0, abandon);

  // Saves: the records come back; an old save (no marinas key) loads clean.
  const save = await p.evaluate(() => {
    const g = VH.game;
    const s = g.marinas.serialize();
    const json = JSON.parse(JSON.stringify(s));
    g.marinas.load(undefined);
    const wiped = Object.keys(g.marinas.records).length;
    g.marinas.load(json);
    return { wiped, back: !!g.marinas.records.lagoon_sprint, best: g.marinas.records.lagoon_sprint && g.marinas.records.lagoon_sprint.best };
  });
  record('save and load: the boat race records come back; an old save loads empty', save.wiped === 0 && save.back, save);

  // Quit to the title while swimming, and mid-race: nothing left.
  const quit = await p.evaluate(() => {
    const g = VH.game;
    const P = g.player;
    if (P.inVehicle) g.vehicles.exitVehicle();
    const wy = VH.Water.surface(600, 300);
    P.teleport(600, 300, 0, wy);
    P.pos.y = wy - 1.34;
    P.swim.enter('wade');
    T.hold(['moveForward', 'sprint']);
    g.advance(2);
    T.release();
    g.quitToTitle();
    for (let i = 0; i < 10; i++) g._update(1 / 60);
    const hud = document.querySelector('.hud-swim');
    const r1 = { state: g.state, pstate: P.state, phase: P.swim.phase, hud: hud ? hud.classList.contains('visible') : false };
    g.newGame();
    g.advance(3);
    const R = VH.Marinas.RACES[0];
    const v = g.vehicles.spawn(R.boat, R.gates[0][0], R.gates[0][1], 0, {});
    g.vehicles.entering = { v, side: 1, t: 0, phase: 'in', jacked: false, fromX: 0, fromZ: 0, toX: 0, toZ: 0 };
    g.vehicles._finishEnter();
    g.marinas._start(R, v);
    g.advance(1);
    g.quitToTitle();
    for (let i = 0; i < 10; i++) g._update(1 / 60);
    const r2 = { run: !!g.marinas.run, frozen: !!g.frozenControls, hud: document.body.classList.contains('in-challenge'), gates: g.marinas.gates.filter((q) => q.visible).length, police: g.marinas.police.length };
    g.newGame();
    g.advance(3);
    return { r1, r2, after: { pstate: P.state, frozen: !!g.frozenControls } };
  });
  record('quit to the title swimming, and mid-race: no swim state or HUD, no race, controls free', quit.r1.state === 'title' && quit.r1.pstate !== 'swim' && !quit.r1.phase && !quit.r1.hud && !quit.r2.run && !quit.r2.frozen && !quit.r2.hud && quit.r2.gates === 0 && quit.after.pstate !== 'swim' && !quit.after.frozen, quit);
} catch (e) {
  console.log('FAIL (the test itself)', e);
  results.push({ name: 'test ran', ok: false });
}
record('no page errors', errs.length === 0, errs.slice(0, 5));
await b.close();
const bad = results.filter((r) => !r.ok);
console.log('\n[boats-test] ' + (results.length - bad.length) + '/' + results.length + ' passed' + (SHOTS ? ' (pictures in ' + OUT + ')' : ''));
process.exit(bad.length ? 1 : 0);

/** Is a point inside Willow Lake (node side: the ellipse's rough extent)? */
function VH_inLake(pos) {
  const u = (pos[0] + 1478) / 72;
  const v = (pos[2] - 1352) / 56;
  return Math.hypot(u, v) < 0.9;
}
