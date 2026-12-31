/*
 * tools/bikeshot-test.mjs — shooting people off motorbikes, and bikes that can be wrecked (docs/dev/BIKESHOT.md).
 *
 *   cd /home/user/gta6 && timeout 1200 nice -n -10 node vicehaven/tools/bikeshot-test.mjs
 *   SHOTS=1 ...   also writes pictures to SHOTS_DIR (default <os tmp>/vicehaven-shots/bikeshot-*.png)
 *
 * Real shots through the real combat code: Jay holds the aim key and presses the fire key (T.hold /
 * T.press on the real bindings), and combat.js fires as it always does (trace, damage, hit markers,
 * events, police); the only help is the aim itself: combat._aimRay is pointed exactly at the spot under
 * test (no spread), so a head is a head. NPC shots go through combat.npcFire. Checks: a rider shot off
 * and killed by a pistol headshot (a person, a kill, the bike riderless and down, police called);
 * a wounded rider who doesn't get back on; a pillion shot off while the rider rides on; a missed rider
 * (the shot dents the bike); bikes wrecked by pistol shots, a rifle burst and shotgun blasts (counted);
 * a bike blowing up under its rider and a grenade-sized blast beside one; NPC fire on Jay riding a bike
 * (he is hit, the bike lasts); Jay killed in the saddle; a car exactly as before; no police or gang bikes;
 * Multiplayer's shooter side (a remote rider is a 'remote' hit, a remote traffic rider goes to the owner)
 * and owner side ('hi' rider) through the real MPCombat / MPWorld code on stub sessions.
 * Prints PASS/FAIL; exit code 1 on a FAIL. ONE browser (close it when done).
 */
import { boot, shot, still } from './headless.mjs';

const results = [];
const check = (ok, name) => {
  results.push({ ok: !!ok, name });
  console.log((ok ? 'PASS ' : 'FAIL ') + name);
};
const SHOTS = !!process.env.SHOTS;
const { b, p, errs } = await boot(1280, 720, 'medium');
const G = (fn, arg) => p.evaluate(fn, arg);

try {
  // The harness: a quiet street (no traffic or passers-by of its own), Jay armed, the aim exact.
  await G(() => {
    const g = VH.game;
    g.traffic.enabled = false;
    g.crowd.enabled = false;
    for (const v of g.vehicles.list.slice()) if (v.role === 'traffic' || v.role === 'parked') g.vehicles.remove(v);
    for (const a of g.crowd.agents.slice()) if (!a.persistent) g.crowd.remove(a);
    g.player.godMode = true;
    const c = g.combat;
    const aimRay = c._aimRay;
    c._aimRay = function (spread, noAssist) {
      const r = aimRay.call(this, 0, true);
      const t = window.AIMF && window.AIMF();
      if (t) r.d.set(t[0] - r.o.x, t[1] - r.o.y, t[2] - r.o.z).normalize();
      return r;
    };
    const P = (v, pil) => VH.Bikes.ridePose(v.type, pil).pts;
    window.H = {
      // (Where the figure is drawn: leaned with the bike, as rayRiders leans it.)
      at(v, y, z) { const r = v.twoWheeler ? -v.lean : 0; const w = v.localToWorld(-y * Math.sin(r), z, {}); return [w.x, v.pos.y + y * Math.cos(r), w.z]; },
      head(v, pil) { const q = P(v, pil); return H.at(v, q.hdY, q.hdZ); },
      chest(v, pil) { const q = P(v, pil); return H.at(v, (q.hipY + q.shY) / 2 + 0.05, (q.hipZ + q.shZ) / 2); },
      engine(v) { const w = v.localToWorld(0, v.hz * 0.55, {}); return [w.x, v.pos.y + 0.5, w.z]; },
      // A traffic bike on Grand Avenue riding away from Jay, `ahead` metres up the road.
      bike(type, ahead, pillion) {
        const g = VH.game;
        const lp = g.roadnet.nearestLane(0, -150 + ahead, 0, 12);
        const v = g.traffic.spawnAt(lp, type);
        if (v.type !== type) { g.vehicles.remove(v); return H.bike(type, ahead, pillion); } // (the bike mix may swap a car in: try again)
        v.aiPillion = pillion ? { helmet: 0xf2f2ee, top: 0x6e1a1a, bottom: 0x2e3f5c, skin: 0xc68a62 } : null;
        v._crewT = 0;
        return v;
      },
      jay(x, z, yaw) { const g = VH.game; g.player.teleport(x, z, yaw, g.physics.groundHeight(x, z, 1.2)); g.cameraRig.yaw = yaw; g.advance(0.3); },
      clear() {
        const g = VH.game;
        window.AIMF = null;
        T.release();
        for (const v of g.vehicles.list.slice()) if (v !== g.player.vehicle && v.role !== 'player') g.vehicles.remove(v);
        for (const a of g.crowd.agents.slice()) if (!a.persistent) g.crowd.remove(a);
        g.police.reset();
        g.player.godMode = true;
        g.combat.fires.length = 0; // (the last test's burning wrecks: out of the pictures)
        if (g.fx.fires) g.fx.fires.length = 0;
      },
      fire(n, gap) { for (let i = 0; i < n; i++) { T.press('fire'); VH.game.advance(gap || 0.3); } },
      newPeople(before) { return VH.game.crowd.agents.filter((a) => !before.includes(a)); },
    };
    window.HITS = [];
    VH.events.on('combat:hit', (e) => HITS.push(e.kind));
  });

  // 1. A pistol headshot: the rider comes off dead, the bike goes on alone and down; police are called.
  const s1 = await G(() => {
    const g = VH.game;
    H.jay(-6.5, -150, 0);
    g.combat.giveWeapon('pistol', 200, true);
    g.combat.select('pistol');
    const v = H.bike('kestrel', 16, false);
    g.advance(1.2);
    const before = g.crowd.agents.slice();
    const sp0 = v.speed;
    window.AIMF = () => H.head(v);
    HITS.length = 0;
    T.hold('aim');
    g.advance(0.3);
    const died = [];
    const off = VH.events.on('agent:died', (e) => died.push(e));
    const crimes = [];
    const crime = g.police.crime;
    g.police.crime = function (kind, x, z) { crimes.push(kind); return crime.call(this, kind, x, z); };
    H.fire(1, 0.05);
    const fresh = H.newPeople(before);
    const a = fresh[0];
    const r = { sp0, driver: v.driver, gone: v._riderGone, people: fresh.length, dead: !!(a && a.dead), head: !!(a && a.lastHit && a.lastHit.head), bySrc: a && a.lastAttacker, kind: a && a.lastKind, hits: HITS.slice(), died: died.length && died[0].source, heat0: g.police.level };
    window.AIMF = null;
    T.release('aim');
    g.advance(2.5);
    off();
    g.police.crime = crime;
    Object.assign(r, { fallen: v.fallen, speed: v.speed, crimes, agentY: a ? a.pos.y : null, v: v.id });
    window._v1 = v;
    window._a1 = a;
    return r;
  });
  console.log('  ', JSON.stringify(s1));
  check(s1.driver === null && s1.gone && s1.people === 1, 'a pistol shot to the head takes the rider off the bike as a person (' + s1.people + ')');
  check(s1.dead && s1.head && s1.kind === 'bullet' && s1.bySrc === 'player' && s1.died === 'player', 'the rider dies of the headshot, a bullet from Jay (agent:died, source player)');
  check(s1.hits.includes('kill'), 'the hit marker shows the kill (' + s1.hits.join(',') + ')');
  check(s1.fallen > 0.9, 'the riderless bike rolls on and goes down on its side (fallen ' + (+s1.fallen).toFixed(2) + ', it was doing ' + (+s1.sp0).toFixed(1) + ' m/s)');
  check(s1.crimes.includes('killPed') && s1.crimes.includes('shots'), 'the police hear of it as of any pedestrian shot dead (crimes: ' + s1.crimes.join(', ') + ')');

  // 2. A body shot from further off: wounded, off the bike, and doesn't climb back on.
  const s2 = await G(() => {
    const g = VH.game;
    H.clear();
    H.jay(-6.5, -150, 0);
    const v = H.bike('roadhog', 34, false);
    g.advance(1);
    const before = g.crowd.agents.slice();
    window.AIMF = () => H.chest(v);
    T.hold('aim');
    g.advance(0.3);
    const dist = Math.hypot(v.pos.x - g.player.pos.x, v.pos.z - g.player.pos.z);
    const seen = [];
    const trace = g.combat.trace;
    g.combat.trace = function () { const r = trace.apply(this, arguments); seen.push(r.type + '@' + r.t.toFixed(1)); return r; };
    H.fire(1, 0.05);
    g.combat.trace = trace;
    window.AIMF = null;
    T.release('aim');
    const a = H.newPeople(before)[0];
    const r = { dist: +dist.toFixed(1), lean: +v.lean.toFixed(2), seen, off: v.driver === null, alive: !!a && !a.dead, hp: a && Math.round(a.health) };
    g.advance(10);
    Object.assign(r, { later: { driver: v.driver, brain: !!(a && a.brain), state: a && a.state, dist: a ? +Math.hypot(a.pos.x - v.pos.x, a.pos.z - v.pos.z).toFixed(1) : null, removed: !!(a && a.removed) } });
    return r;
  });
  console.log('  ', JSON.stringify(s2));
  check(s2.off && s2.alive && s2.hp < 100, 'a body shot knocks the rider off wounded (' + s2.hp + ' health left)');
  check(s2.later.driver === null && !s2.later.brain, 'a rider who was shot never gets back on (10 s later the bike is still riderless; ' + s2.later.state + ', ' + s2.later.dist + ' m from it)');

  // 3. A pillion: shot off on their own; the rider rides on, faster.
  const s3 = await G(() => {
    const g = VH.game;
    H.clear();
    H.jay(-6.5, -150, 0);
    const v = H.bike('kestrel', 15, true);
    g.advance(1);
    const vis0 = !!(v.model.pillion && v.model.pillion.visible);
    const sp0 = v.speed;
    const before = g.crowd.agents.slice();
    window.AIMF = () => H.chest(v, true);
    T.hold('aim');
    g.advance(0.3);
    H.fire(1, 0.05);
    window.AIMF = null;
    T.release('aim');
    const a = H.newPeople(before)[0];
    const r = { vis0, vis: !!(v.model.pillion && v.model.pillion.visible), people: H.newPeople(before).length, hurt: !!a && a.health < 100, driver: v.driver, aggressive: !!(v.controller && v.controller.aggressive), sp0 };
    g.advance(2);
    r.sp = v.speed;
    r.driver2 = v.driver;
    return r;
  });
  console.log('  ', JSON.stringify(s3));
  check(s3.vis0 && !s3.vis && s3.people === 1 && s3.hurt, 'the one on the back is shot off on their own (a person, hurt; the kit figure gone)');
  check(s3.driver === 'ai' && s3.driver2 === 'ai' && s3.aggressive, 'the rider rides on and makes off (aggressive; ' + (+s3.sp0).toFixed(1) + ' then ' + (+s3.sp).toFixed(1) + ' m/s)');

  // 4. A shot that misses the rider dents the bike instead.
  const s4 = await G(() => {
    const g = VH.game;
    H.clear();
    H.jay(-6.5, -150, 0);
    const v = H.bike('roadhog', 12, false);
    g.advance(0.6);
    const h0 = v.health;
    window.AIMF = () => { const w = v.localToWorld(0, -v.hz * 0.85, {}); return [w.x, v.pos.y + 0.45, w.z]; }; // the back wheel, below the seat
    T.hold('aim');
    g.advance(0.3);
    H.fire(1, 0.05);
    window.AIMF = null;
    T.release('aim');
    return { driver: v.driver, dent: Math.round(h0 - v.health) };
  });
  console.log('  ', JSON.stringify(s4));
  check(s4.driver === 'ai' && s4.dent > 50, 'a round into the back wheel misses the rider and dents the bike (' + s4.dent + ' of 1000)');

  // 5. Bikes are not indestructible: parked bikes shot until they go up.
  const s5 = await G(() => {
    const g = VH.game;
    const out = {};
    const parked = (type, d) => {
      H.clear();
      H.jay(-6.5, -150, 0);
      const v = g.vehicles.spawn(type, -3.75, -150 + d, Math.PI / 2, { role: 'parked' });
      v.role = 'parked';
      g.advance(0.4);
      return v;
    };
    // Pistol: shots to fire and to a wreck.
    let v = parked('kestrel', 12);
    g.combat.giveWeapon('pistol', 200, true);
    g.combat.select('pistol');
    window.AIMF = () => H.engine(v);
    T.hold('aim');
    g.advance(0.3);
    let n = 0;
    let fireAt = 0;
    while (!v.wrecked && n < 40) {
      if (g.combat.inventory.pistol.mag === 0) g.advance(2.5);
      H.fire(1, 0.3);
      n++;
      if (!fireAt && v.burning > 0) fireAt = n;
    }
    out.pistol = { shots: n, fireAt, wrecked: v.wrecked, smoke: true };
    // Burning on its own: blows up within seconds.
    v = parked('nippy', 10);
    v.damage(150, 'player', 'bullet'); // 870 of 1000: on fire
    const burning = v.burning > 0;
    g.advance(8);
    out.burn = { burning, wrecked: v.wrecked };
    // Rifle: how long a burst takes.
    v = parked('roadhog', 20);
    g.combat.giveWeapon('rifle', 300, true);
    g.combat.select('rifle');
    window.AIMF = () => H.engine(v);
    T.hold('aim');
    g.advance(0.4);
    T.hold('fire');
    let t = 0;
    while (!v.wrecked && t < 6) { g.advance(0.05); t += 0.05; }
    T.release('fire');
    out.rifle = { seconds: +t.toFixed(2), wrecked: v.wrecked };
    // SMG.
    v = parked('kestrel', 12);
    g.combat.giveWeapon('smg', 300, true);
    g.combat.select('smg');
    window.AIMF = () => H.engine(v);
    T.hold('aim');
    g.advance(0.4);
    T.hold('fire');
    t = 0;
    while (!v.wrecked && t < 6) { g.advance(0.05); t += 0.05; }
    T.release('fire');
    out.smg = { seconds: +t.toFixed(2), wrecked: v.wrecked };
    // Shotgun at 6 m.
    v = parked('gravelrat', 6);
    g.combat.giveWeapon('shotgun', 60, true);
    g.combat.select('shotgun');
    window.AIMF = () => H.engine(v);
    T.hold('aim');
    g.advance(0.4);
    n = 0;
    while (!v.wrecked && n < 10) { H.fire(1, 1.0); n++; }
    out.shotgun = { blasts: n, wrecked: v.wrecked };
    window.AIMF = null;
    T.release();
    // A car takes what it always did: 0.45 of a pistol round (34) a hit.
    H.clear();
    H.jay(-6.5, -150, 0);
    const car = g.vehicles.spawn('pipit', -3.75, -140, Math.PI / 2, { role: 'parked' });
    g.advance(0.3);
    g.combat.giveWeapon('pistol', 200, true);
    g.combat.select('pistol');
    window.AIMF = () => { const w = car.localToWorld(0, car.hz * 0.5, {}); return [w.x, car.pos.y + 0.7, w.z]; };
    T.hold('aim');
    g.advance(0.3);
    const h0 = car.health;
    H.fire(4, 0.3);
    out.car = { per: +((h0 - car.health) / 4).toFixed(2), tr: g.combat.trace(-3.75, car.pos.y + 0.8, -150, 0, 0, 1, 30, null, null, true).type };
    window.AIMF = null;
    T.release();
    return out;
  });
  console.log('  ', JSON.stringify(s5));
  check(s5.pistol.wrecked && s5.pistol.shots >= 8 && s5.pistol.shots <= 15, 'a pistol wrecks a motorbike in ' + s5.pistol.shots + ' body shots (on fire after ' + s5.pistol.fireAt + ')');
  check(s5.burn.burning && s5.burn.wrecked, 'a burning bike blows up on its own');
  check(s5.rifle.wrecked && s5.rifle.seconds <= 2.2, 'a rifle burst wrecks one in ' + s5.rifle.seconds + ' s');
  check(s5.smg.wrecked && s5.smg.seconds <= 2.2, 'an SMG burst wrecks one in ' + s5.smg.seconds + ' s');
  check(s5.shotgun.wrecked && s5.shotgun.blasts <= 3, 'a shotgun wrecks one at 6 m in ' + s5.shotgun.blasts + ' blasts');
  check(Math.abs(s5.car.per - 34 * 0.45) < 0.6 && s5.car.tr === 'car', 'a car takes the same as before from a pistol (' + s5.car.per + ' a shot of 1000), and a bullet trace still calls it a car');

  // 6. A bike blowing up throws its rider; a blast beside a bike throws its rider and passenger.
  const s6 = await G(() => {
    const g = VH.game;
    H.clear();
    H.jay(-6.5, -150, 0);
    let v = H.bike('kestrel', 14, true);
    g.advance(0.8);
    let before = g.crowd.agents.slice();
    v.health = 60;
    window.AIMF = () => H.engine(v);
    g.combat.select('pistol');
    T.hold('aim');
    g.advance(0.3);
    H.fire(1, 0.05);
    window.AIMF = null;
    T.release('aim');
    const ppl = H.newPeople(before);
    const r = { wrecked: v.wrecked, driver: v.driver, people: ppl.length, hurt: ppl.map((a) => (a.dead ? 'dead' : Math.round(a.health))), down: ppl.every((a) => a.state === 'down') };
    // A grenade-sized blast (the frag's own numbers) three metres from a moving bike.
    H.clear();
    H.jay(-6.5, -150, 0);
    v = H.bike('roadhog', 18, true);
    g.advance(0.8);
    before = g.crowd.agents.slice();
    const w = v.localToWorld(3, 0, {});
    const frag = VH.Data.weaponsById.grenade;
    g.vehicleFeedback.explosion(w.x, v.pos.y + 0.3, w.z, (frag.blastRadius || 7) / 8, 'player', frag.damage);
    const pp = H.newPeople(before);
    r.blast = { driver: v.driver, wrecked: v.wrecked, health: Math.round(v.health), people: pp.length, hurt: pp.map((a) => (a.dead ? 'dead' : Math.round(a.health))), down: pp.every((a) => a.state === 'down') };
    g.advance(0.2);
    return r;
  });
  console.log('  ', JSON.stringify(s6));
  check(s6.wrecked && s6.driver === null && s6.people === 2 && s6.down, 'a bike that blows up throws its rider and passenger off (' + s6.hurt.join(', ') + ')');
  check(s6.blast.driver === null && s6.blast.people === 2 && s6.blast.down && s6.blast.hurt.every((h) => h === 'dead' || h < 100), 'a blast beside a bike throws both riders and hurts them (' + s6.blast.hurt.join(', ') + '; the bike ' + (s6.blast.wrecked ? 'wrecked' : s6.blast.health + ' of 1000') + ')');

  // 6b. Pictures: a rider shot off mid-street (the person tumbling, the bike weaving), and a burning bike.
  if (SHOTS) {
    const side = () => G(() => { const v = window._v10; const a = window._a10; const c = v.localToWorld(-5.5, 1.5, {}); const tx = a ? (a.pos.x + v.pos.x) / 2 : v.pos.x; const tz = a ? (a.pos.z + v.pos.z) / 2 : v.pos.z; return [c.x, v.pos.y + 1.6, c.z, tx, v.pos.y + 0.7, tz, 55]; });
    await G(() => {
      const g = VH.game;
      H.clear();
      H.jay(-6.5, -150, 0);
      const v = H.bike('kestrel', 14, false);
      g.advance(1);
      const before = g.crowd.agents.slice();
      window.AIMF = () => H.chest(v);
      T.hold('aim');
      g.advance(0.3);
      H.fire(1, 0.05);
      window.AIMF = null;
      T.release();
      window._a10 = H.newPeople(before)[0];
      g.advance(0.25);
      window._v10 = v;
    });
    console.log('   shot', await still(p, 'bikeshot-10-thrown', await side()));
    await G(() => { VH.game.advance(1.4); });
    console.log('   shot', await still(p, 'bikeshot-10b-down', await side()));
    await G(() => {
      const g = VH.game;
      H.clear();
      H.jay(-6.5, -150, 0);
      const v = H.bike('roadhog', 12, true);
      g.advance(1);
      window._v10 = v;
      window._a10 = null;
    });
    console.log('   shot', await still(p, 'bikeshot-10c-two-up', await side()));
    await G(() => {
      const g = VH.game;
      const v = window._v10;
      const before = g.crowd.agents.slice();
      window.AIMF = () => H.chest(v, true);
      T.hold('aim');
      g.advance(0.3);
      H.fire(1, 0.05);
      window.AIMF = null;
      T.release();
      window._a10 = H.newPeople(before)[0];
      g.advance(0.4);
    });
    console.log('   shot', await still(p, 'bikeshot-10c2-pillion-off', await side()));
    await G(() => {
      const g = VH.game;
      H.clear();
      H.jay(-6.5, -150, 0);
      H.jay(-6.5, -175, 0);
      const v = g.vehicles.spawn('roadhog', -3.75, -168, Math.PI / 2, { role: 'parked' });
      v.role = 'abandoned';
      v.damage(150, 'player', 'bullet'); // (130 left: on fire)
      g.advance(2);
      window._v10 = v;
      window._a10 = null;
    });
    console.log('   shot', await still(p, 'bikeshot-10d-burning', await side()));
    await G(() => { VH.game.advance(6.5); });
    console.log('   shot', await still(p, 'bikeshot-10e-wreck', await side()));
  }

  // 7. NPC fire on Jay riding a bike: Jay is hit; the bike takes some and lasts.
  const s7 = await G(() => {
    const g = VH.game;
    H.clear();
    const v = g.vehicles.spawn('kestrel', 1.6, -146, 0, { role: 'parked' });
    v.role = 'parked';
    H.jay(1.6 + 1.2, -146.4, 0);
    g.advance(0.3);
    T.press('vehicle');
    g.advance(2.5);
    const on = g.player.vehicle === v;
    const cop = g.combat.spawnEnemy(1.6, -126, { faction: 'halberd', weapon: 'pistol', alert: false, hostile: false, health: 100 });
    cop.brain = null;
    const p = g.player;
    p.godMode = false;
    p.health = p.maxHealth;
    p.armor = 0;
    let jayHits = 0;
    let bikeHits = 0;
    const offShot = VH.events.on('player:shot', () => jayHits++);
    const h0 = v.health;
    let lastH = v.health;
    for (let i = 0; i < 40; i++) {
      g.combat.npcFire(cop, v, 'pistol', 0.95);
      if (v.health < lastH) bikeHits++;
      lastH = v.health;
      p.health = p.maxHealth; // (kept alive to count)
      g.advance(0.05);
    }
    offShot();
    const r = { on, jayHits, bikeHits, perBike: bikeHits ? +((h0 - v.health) / bikeHits).toFixed(1) : 0, health: Math.round(v.health), wrecked: v.wrecked, still: p.vehicle === v };
    // Then until he drops: the body leaves the saddle and the bike goes on without him.
    p.godMode = false;
    p.health = 25;
    let n = 0;
    while (p.state !== 'dead' && n < 60) { g.combat.npcFire(cop, v, 'pistol', 0.95); g.advance(0.05); n++; }
    r.dead = p.state === 'dead';
    r.after = { pv: !!p.vehicle, driver: v.driver, visible: !!p.model.root.visible };
    g.advance(1.5);
    r.after.fallen = +v.fallen.toFixed(2);
    window._cop = cop;
    window._v7 = v;
    return r;
  });
  console.log('  ', JSON.stringify(s7));
  check(s7.on && s7.jayHits >= 15, 'NPC fire hits Jay riding a bike (' + s7.jayHits + ' of 40 well-aimed rounds; before, none)');
  check(s7.bikeHits >= 2 && !s7.wrecked && s7.still, 'the bike takes the rest (' + s7.bikeHits + ' hits, ' + s7.perBike + ' each) and survives a long volley (' + s7.health + ' of 1000 left)');
  check(s7.dead && !s7.after.pv && s7.after.driver === null && s7.after.fallen > 0.9, 'shot dead in the saddle: Jay comes off and the bike goes down without him');
  if (SHOTS) console.log('   shot', await shot(p, 'bikeshot-7-jay-down'));
  await G(() => { const g = VH.game; g.player.respawn(); g.advance(1); g.player.godMode = true; });

  // 8. No police, gang or story bikes exist to check; a stray NPC round off another target hits a rider in the way.
  const s8 = await G(() => {
    const g = VH.game;
    H.clear();
    const p = g.player;
    const police = Object.values(VH.CarModels.TYPES).filter((t) => t.kind === 'bike' && (t.police || t.siren)).length;
    H.jay(-6.5, -150, 0);
    const v = H.bike('kestrel', 12, false);
    g.advance(0.3);
    v.setSpeed && v.setSpeed(0);
    v.controller = null;
    v.input.accel = 0;
    v.input.handbrake = 1;
    g.advance(0.5);
    const shooter = g.combat.spawnEnemy(v.pos.x, v.pos.z - 8, { faction: 'halberd', weapon: 'pistol', alert: false, hostile: false, health: 100 });
    shooter.brain = null;
    const target = g.combat.spawnEnemy(v.pos.x, v.pos.z + 8, { faction: 'civilian', weapon: 'fists', alert: false, hostile: false, health: 100 });
    target.brain = null;
    g.advance(0.2);
    const before = g.crowd.agents.slice();
    const head = H.chest(v);
    // The shooter's gun is aimed (well) at the man beyond the bike: the rider is in the way.
    shooter.heading = Math.atan2(target.pos.x - shooter.pos.x, target.pos.z - shooter.pos.z);
    let n = 0;
    while (v.driver === 'ai' && n < 30) { g.combat.npcFire(shooter, target, 'pistol', 1); g.advance(0.05); n++; }
    const pp = H.newPeople(before);
    return { police, off: v.driver === null, people: pp.length, hurt: pp.map((a) => (a.dead ? 'dead' : Math.round(a.health))), by: pp[0] && pp[0].lastAttacker === shooter, n, head };
  });
  console.log('  ', JSON.stringify(s8));
  check(s8.police === 0, 'there are no police or gang bikes in the game (the only AI riders are traffic)');
  check(s8.off && s8.people === 1 && s8.by, 'an NPC round that finds a rider in the way takes them off the bike (' + s8.n + ' rounds; ' + s8.hurt.join(', ') + ')');

  // 9. Multiplayer, on stub sessions through the real code: a remote rider is a 'remote' hit; a remote
  //    traffic bike's rider goes to its owner as 'hi' rider; the owner takes them off.
  const s9 = await G(() => {
    const g = VH.game;
    H.clear();
    H.jay(-6.5, -150, 0);
    const out = {};
    // Shooter side: another player (id 7) riding a puppet bike (nid 900) 12 m ahead.
    const v = g.vehicles.spawn('kestrel', -3.75, -138, Math.PI, { role: 'parked' });
    v.netId = 900;
    v.driver = null;
    const sent = [];
    const r = { id: 7, mode: 5, vnid: 900, flags: 0, ring: { n: 3 }, fade: 1, far: false, pos: v.pos, vel: { x: 0, z: 0 } };
    const session = { puppets: { players: new Map([[7, r]]), vehicles: new Map([[900, v]]) }, _ev: (e) => sent.push(e), world: null };
    const mpc = Object.create(VH.MPCombat.prototype);
    mpc.s = session;
    mpc.game = g;
    mpc._crime = () => {};
    const mp0 = g.mp;
    // (Online only for the trace and the shot themselves: the rest of the game would want a real session.)
    const online = (fn) => { g.mp = { active: true, combat: mpc }; try { return fn(); } finally { g.mp = mp0; } };
    g.advance(0.2);
    const q = VH.Bikes.ridePose('kestrel', false).pts;
    const w = v.localToWorld(0, (q.hipZ + q.shZ) / 2, {});
    const cam = g.renderer.camera.position;
    const dir = [w.x - cam.x, v.pos.y + (q.hipY + q.shY) / 2 - cam.y, w.z - cam.z];
    const l = Math.hypot(...dir);
    const tr = online(() => g.combat.trace(cam.x, cam.y, cam.z, dir[0] / l, dir[1] / l, dir[2] / l, 60, null, null, true));
    out.trace = tr.type + (tr.pl ? ':' + tr.pl.id : '');
    window.AIMF = () => [w.x, v.pos.y + (q.hipY + q.shY) / 2, w.z];
    g.combat.select('pistol');
    T.hold('aim');
    g.advance(0.3);
    const pistol = VH.Data.weaponsById.pistol;
    online(() => g.combat._fireHitscan(pistol, false));
    out.pv = sent.filter((e) => e[0] === 'pv').map((e) => e.slice(0, 5));
    out.bike = Math.round(v.health);
    // A puppet traffic bike (an AI rider in someone else's game): the rider hit goes to its owner.
    r.mode = 0;
    r.far = true;
    v.driver = 'ai';
    v._riderGone = false;
    const told = [];
    v.puppet = { onDamage: (vv, amount, source, kind) => told.push([kind, Math.round(amount), source]) };
    const before = g.crowd.agents.slice();
    online(() => g.combat._fireHitscan(pistol, false));
    out.owner = told;
    out.localPeople = H.newPeople(before).length;
    v.puppet = null;
    // Owner side: MPWorld.event(['hi', from, nid, 'rider', amount, ...]) on a bike of ours.
    const world = Object.create(VH.MPWorld.prototype);
    world.game = g;
    world.session = { owned: new Map(), _ev: (e) => sent.push(e), combat: null };
    world.ents = new Map([[901, { mine: true, obj: null }]]);
    const v2 = H.bike('nippy', 22, false);
    world.ents.get(901).obj = v2;
    g.advance(0.3);
    const b2 = g.crowd.agents.slice();
    world.event(['hi', 7, 901, 'rider', 160, 0, 0, 0, 0, 0, 0, 0, 'pistol']);
    const pp = H.newPeople(b2);
    out.ownerSide = { driver: v2.driver, people: pp.length, dead: !!(pp[0] && pp[0].dead), cr: sent.filter((e) => e[0] === 'cr').length };
    // An old-style hit ('bullet') on the same kind of bike still only dents it.
    const v3 = H.bike('nippy', 30, false);
    world.ents.set(902, { mine: true, obj: v3 });
    g.advance(0.2);
    const h3 = v3.health;
    world.event(['hi', 7, 902, 'bullet', 20, 0, 0, 0, 0, 0, 0, 0, 'pistol']);
    out.oldHit = { driver: v3.driver, dent: Math.round(h3 - v3.health) };
    window.AIMF = null;
    T.release();
    g.mp = mp0;
    return out;
  });
  console.log('  ', JSON.stringify(s9));
  check(s9.trace === 'remote:7' && s9.pv.length === 1 && s9.pv[0][1] === 7 && s9.bike === 1000, 'a remote player riding a bike is a remote hit (pv to them; their game takes it; the bike untouched)');
  check(s9.owner.length === 1 && s9.owner[0][0] === 'rider' && s9.owner[0][2] === 'player' && s9.localPeople === 0, "a rider on someone else's traffic bike goes to its owner (hi 'rider', " + (s9.owner[0] || [])[1] + ' damage), not spawned here');
  check(s9.ownerSide.driver === null && s9.ownerSide.people === 1 && s9.ownerSide.dead && s9.ownerSide.cr === 1, "the owner takes the rider off and reports the kill ('cr')");
  check(s9.oldHit.driver === 'ai' && s9.oldHit.dent > 0, 'an ordinary bullet hit from another game still dents the bike (' + s9.oldHit.dent + ')');

  // 10. Blasts on Jay riding a bike: hurt once, as on foot (BIKESHOT-FIX BSC-1/R2): the frag's own Thrown._explode.
  await G(() => {
    window.MOUNT = (type) => {
      const g = VH.game;
      const pl = g.player;
      if (pl.state === 'dead') { pl.respawn(); g.advance(1); }
      if (pl.inVehicle) { g.vehicles.exitVehicle(); g.advance(1); }
      H.clear();
      const v = g.vehicles.spawn(type || 'kestrel', 1.6, -146, 0, { role: 'parked' });
      v.role = 'parked';
      H.jay(1.6 + 1.2, -146.4, 0);
      T.press('vehicle');
      for (let i = 0; i < 25 && !pl.inVehicle; i++) g.advance(0.2);
      v.vel.set(0, 0, 0);
      g.advance(0.5);
      return pl.vehicle === v ? v : null;
    };
    // One blast at `dist` metres to the side of where Jay is (on his bike or standing there), and what it did to him.
    window.BLAST = (onBike, dist, owner, wid) => {
      const g = VH.game;
      const pl = g.player;
      let v = null;
      if (onBike) v = MOUNT();
      else {
        if (pl.state === 'dead') { pl.respawn(); g.advance(1); }
        if (pl.inVehicle) { g.vehicles.exitVehicle(); g.advance(1); }
        H.clear();
        H.jay(1.6, -146, 0);
        g.advance(0.5);
      }
      const base = v ? v.pos : pl.pos;
      const by = owner === 'player' ? 'player' : g.combat.spawnEnemy(base.x + 30, base.z + 30, { faction: 'halberd', weapon: 'pistol', alert: false, hostile: false });
      if (by !== 'player') by.brain = null;
      pl.godMode = false;
      pl.health = pl.maxHealth;
      pl.armor = 0;
      let n = 0;
      const off = VH.events.on('player:damaged', (e) => { if (e.source === 'blast') n++; });
      const th = new VH.Combat.Thrown(g.combat, VH.Data.weaponsById[wid || 'grenade'], base.x + dist, base.y + 0.3, base.z, 0, 0, 0, by);
      th._explode();
      g.advance(0.05);
      off();
      const r = { lost: Math.round(pl.maxHealth - pl.health), n, off: !pl.inVehicle, state: pl.state, wrecked: v ? v.wrecked : null };
      pl.godMode = true;
      g.advance(2.5);
      return r;
    };
  });
  const s10 = await G(() => {
    const out = {};
    for (const dist of [2, 4]) out['npc' + dist] = { foot: BLAST(false, dist, 'npc'), bike: BLAST(true, dist, 'npc') };
    out.own1 = { foot: BLAST(false, 1, 'player'), bike: BLAST(true, 1, 'player') };
    out.rpg = { foot: BLAST(false, 1.5, 'player', 'rpg'), bike: BLAST(true, 1.5, 'player', 'rpg') };
    out.diff = VH.game.settings.get('gameplay.difficulty');
    return out;
  });
  console.log('  ', JSON.stringify(s10));
  for (const dist of [2, 4]) {
    const r = s10['npc' + dist];
    check(r.bike.off && r.bike.n === 1 && r.bike.lost <= r.foot.lost + 2 && r.bike.lost >= r.foot.lost * 0.6, 'an NPC frag ' + dist + ' m from Jay on his bike throws him off and hurts him once, as on foot (' + r.bike.lost + ' lost on the bike, ' + r.foot.lost + ' on foot)');
  }
  check(s10.own1.bike.off && s10.own1.bike.state !== 'dead' && s10.own1.bike.lost <= 90 && s10.own1.bike.n === 1, 'his own frag at 1 m off his bike hurts but does not kill him below Hard (' + s10.own1.bike.lost + ' lost; on foot ' + s10.own1.foot.lost + '; ' + s10.diff + ')');
  check(s10.rpg.bike.wrecked && s10.rpg.bike.state !== 'dead' && s10.rpg.bike.lost <= 90, 'his own rocket wrecking the bike under him: thrown, hurt no more than the 90 cap (' + s10.rpg.bike.lost + ' lost; on foot ' + s10.rpg.foot.lost + ')');

  // 11. A crew member riding on the back of Jay's bike shoots at hostiles behind: never into Jay (BSC-2/R1).
  const s11 = await G(() => {
    const g = VH.game;
    const pl = g.player;
    const v = MOUNT('roadhog');
    pl.godMode = true;
    const cw = v.localToWorld(v.hx + 1.2, -0.5, {});
    const crew = g.crowd.spawn(cw.x, cw.z, { faction: 'crew', persistent: true });
    crew.brain = new VH.MissionBrains.CrewBrain(g.missions, 'pistol');
    crew.faction = 'crew';
    for (let i = 0; i < 20 && crew.inCar !== v; i++) { v.vel.set(0, 0, 0); g.advance(0.2); }
    const r = { on: crew.inCar === v, shown: !!v.model._pillionOn, fired: 0, onJay: 0, onBike: 0 };
    const hs = [[0, -16], [2, -20], [-2, -18]].map(([lx, lz]) => { const q = v.localToWorld(lx, lz, {}); const h = g.crowd.spawn(q.x, q.z, { faction: 'gang', persistent: true }); h.missionHostile = true; h.brain = null; return h; });
    const nf = g.combat.npcFire;
    g.combat.npcFire = function (a) { if (a === crew) r.fired++; return nf.apply(this, arguments); };
    const off = VH.events.on('player:shot', (e) => { if (e.from === crew) r.onJay++; });
    const vd = v.damage;
    v.damage = function (amt, src) { if (src === crew) r.onBike++; return vd.apply(this, arguments); };
    const h0 = hs.map((h) => h.health);
    for (let t = 0; t < 20; t += 0.25) { v.vel.set(0, 0, 0); g.advance(0.25); }
    off();
    g.combat.npcFire = nf;
    delete v.damage;
    r.hurt = hs.filter((h, i) => h.health < h0[i] || h.dead).length;
    // And a steady volley at one behind and one behind-left (the review's case: ten well-aimed rounds each).
    r.volley = 0;
    r.volleyJay = 0;
    const off2 = VH.events.on('player:shot', (e) => { if (e.from === crew) r.volleyJay++; });
    for (const [lx, lz] of [[0, -15], [-8, -13]]) {
      const q = v.localToWorld(lx, lz, {});
      const h = g.crowd.spawn(q.x, q.z, { faction: 'gang', persistent: true });
      h.brain = null;
      for (let i = 0; i < 10; i++) { g.combat.npcFire(crew, h, 'pistol', 0.95); r.volley++; h.health = 100; g.advance(0.05); }
      g.crowd.remove(h);
    }
    off2();
    g.crowd.remove(crew);
    for (const h of hs) g.crowd.remove(h);
    return r;
  });
  console.log('  ', JSON.stringify(s11));
  check(s11.on && s11.shown && s11.fired >= 1 && s11.onJay === 0 && s11.onBike === 0 && s11.volleyJay === 0, 'a crew member on the back of Jay\'s bike shoots at hostiles behind without hitting Jay or the bike (' + s11.fired + ' rounds of their own, ' + s11.hurt + ' of 3 hostiles hit; then ' + s11.volley + ' aimed rounds behind, ' + s11.volleyJay + ' on Jay)');

  // 12. A rocket and a grenade-launcher round at a stopped rider's head meet them there (BSC-3).
  const s12 = await G(() => {
    const g = VH.game;
    const pl = g.player;
    if (pl.inVehicle) { g.vehicles.exitVehicle(); g.advance(1); }
    const out = {};
    for (const wid of ['rpg', 'glauncher']) {
      H.clear();
      H.jay(-6.5, -150, 0);
      const v = g.vehicles.spawn('kestrel', -3.75, -144.6, Math.PI, { role: 'parked' });
      v.driver = 'ai';
      v._riderGone = false;
      v.role = 'traffic';
      v.aiPillion = { helmet: 0xf2f2ee, top: 0x6e1a1a, bottom: 0x2e3f5c, skin: 0xc68a62 };
      g.advance(0.2);
      v.vel.set(0, 0, 0);
      const before = g.crowd.agents.slice();
      let at = null;
      const off = VH.events.on('explosion', (e) => { if (!at) at = +Math.hypot(e.x - v.pos.x, e.z - v.pos.z).toFixed(1); });
      g.combat.giveWeapon(wid, 5, true);
      g.combat.select(wid);
      const hd = H.head(v);
      window.AIMF = () => hd;
      T.hold('aim');
      g.advance(0.3);
      T.press('fire');
      for (let i = 0; i < 12 && at === null; i++) g.advance(0.1);
      off();
      window.AIMF = null;
      T.release();
      const ppl = H.newPeople(before);
      out[wid] = { at, dist: +Math.hypot(v.pos.x - pl.pos.x, v.pos.z - pl.pos.z).toFixed(1), people: ppl.length, hurt: ppl.map((a) => (a.dead ? 'dead' : Math.round(a.health))), seated: !!v.driver || !!v.aiPillion };
      g.advance(1);
    }
    return out;
  });
  console.log('  ', JSON.stringify(s12));
  for (const wid of ['rpg', 'glauncher']) {
    const r = s12[wid];
    check(r.at !== null && r.at < 2.5 && r.people === 2 && !r.seated, (wid === 'rpg' ? 'a rocket' : 'a grenade-launcher round') + ' at a stopped rider\'s head (' + r.dist + ' m) goes off on them (' + r.at + ' m from the bike) and takes both riders off (' + r.hurt.join(', ') + ')');
  }

  // 13. Multiplayer: another player's blast on Jay riding a bike goes by the on-foot rules (R3), and a rider
  //     hit that finds the rider already off dents the owner's bike as a bullet on a vehicle does (R4).
  const s13 = await G(() => {
    const g = VH.game;
    const pl = g.player;
    const out = {};
    const mpc = Object.create(VH.MPCombat.prototype);
    mpc.s = { id: 3 };
    mpc.game = g;
    const blastAt = (protect) => {
      const v = MOUNT();
      pl.godMode = false;
      pl.health = pl.maxHealth;
      pl.armor = 0;
      mpc.protectUntil = protect ? g.time + 30 : 0;
      Object.defineProperty(mpc, 'protectedNow', { get: () => protect, configurable: true });
      mpc.held = () => false;
      const x = v.pos.x + 2.5;
      const y = v.pos.y + 0.3;
      const z = v.pos.z;
      // (As mp-session.js does with an 'fx' x: our body first, then what we own.)
      mpc.remoteBlast(x, y, z, 1, 7);
      g.vehicleFeedback.explosion(x, y, z, 1, 'remote', 160);
      g.advance(0.05);
      const r = { lost: Math.round(pl.maxHealth - pl.health), off: !pl.inVehicle, by: mpc.lastAttacker ? mpc.lastAttacker.id : 0 };
      mpc.lastAttacker = null;
      pl.godMode = true;
      g.advance(2);
      return r;
    };
    out.open = blastAt(false);
    out.protected = blastAt(true);
    if (pl.inVehicle) { g.vehicles.exitVehicle(); g.advance(1); }
    // R4: 'hi' rider on a bike of ours whose rider has already gone: a pistol headshot's worth (34 x 2.5).
    const world = Object.create(VH.MPWorld.prototype);
    world.game = g;
    world.session = { owned: new Map(), _ev: () => {}, combat: null };
    const v2 = H.bike('nippy', 22, false);
    world.ents = new Map([[903, { mine: true, obj: v2 }]]);
    g.advance(0.2);
    v2.unseat('rider', 'crash');
    const h2 = v2.health;
    const pistol = VH.Data.weaponsById.pistol;
    world.event(['hi', 7, 903, 'rider', Math.round(pistol.damage * pistol.headshotMult), 0, 0, 0, 0, 0, 0, 1, 'pistol']);
    out.late = { dent: Math.round(h2 - v2.health), body: Math.round(pistol.damage * 0.45 * 5.8) };
    return out;
  });
  console.log('  ', JSON.stringify(s13));
  check(s13.open.off && s13.open.lost > 10 && s13.open.by === 7, 'another player\'s blast beside Jay on his bike throws him off and hurts him as on foot, theirs for the kill feed (' + s13.open.lost + ' lost)');
  check(!s13.protected.off && s13.protected.lost === 0, 'spawn protection holds for Jay on his bike against another player\'s blast (stayed on, unhurt)');
  check(Math.abs(s13.late.dent - s13.late.body) <= 2, "a remote rider headshot that finds the rider already off dents the bike as one body round would (" + s13.late.dent + ' of 1000, a body round ' + s13.late.body + ')');

  // 14. A molotov's pool under a bike stopped with two up: they get off and burn (R5); riding through, they ride on.
  const s14 = await G(() => {
    const g = VH.game;
    const pl = g.player;
    if (pl.inVehicle) { g.vehicles.exitVehicle(); g.advance(1); }
    H.clear();
    H.jay(-6.5, -150, 0);
    const v = g.vehicles.spawn('roadhog', -3.75, -140, Math.PI, { role: 'parked' });
    v.driver = 'ai';
    v._riderGone = false;
    v.role = 'traffic';
    v.aiPillion = { helmet: 0xf2f2ee, top: 0x6e1a1a, bottom: 0x2e3f5c, skin: 0xc68a62 };
    g.advance(0.2);
    v.vel.set(0, 0, 0);
    const before = g.crowd.agents.slice();
    g.combat.fires.push({ x: v.pos.x, z: v.pos.z, r: 2.2, t: 6, dps: 22, owner: 'player' });
    for (let i = 0; i < 12; i++) { v.vel.set(0, 0, 0); g.advance(0.25); }
    const ppl = H.newPeople(before);
    const r = { seated: !!v.driver || !!v.aiPillion, people: ppl.length, burnt: ppl.filter((a) => a.dead || a.health < 100).length, hurt: ppl.map((a) => (a.dead ? 'dead' : Math.round(a.health))) };
    g.combat.fires.length = 0;
    return r;
  });
  console.log('  ', JSON.stringify(s14));
  check(!s14.seated && s14.people === 2 && s14.burnt === 2, 'riders on a bike stopped in a molotov\'s flames get off it and burn (' + s14.hurt.join(', ') + ')');

  // 15. The Gravity Yard (stunts, BIKES-MERGE): mid-backflip off the Colossus the bike is drawn turned over as a
  // whole (stuntphys.js pose); a round meets Jay where he is drawn, and shooters aim at that saddle.
  const s15 = await G(() => {
    const g = VH.game;
    const pl = g.player;
    if (pl.inVehicle) { g.vehicles.exitVehicle(); g.advance(1.5); }
    H.clear();
    const v = g.vehicles.spawn('gravelrat', -1290, -690, Math.PI / 2, { persistent: true });
    pl.teleport(-1290, -687.8, 0, v.pos.y);
    g.advance(0.3);
    T.press('vehicle');
    g.advance(2.5);
    const on = pl.vehicle === v;
    v.vel.set(30, 0, 0);
    T.hold('moveForward');
    let t = 0;
    while (v.grounded && t < 6) { g.advance(0.05); t += 0.05; }
    T.release();
    g.advance(0.05);
    T.hold('moveBack');
    let mid = null;
    for (let k = 0; k < 60 && !v.grounded && !mid; k++) {
      g.advance(0.025);
      if (!(v._attRoot && Math.abs(VH.math.wrapAngle(v.pitch)) > 2.2)) continue;
      const pitch = VH.math.wrapAngle(v.pitch);
      g.renderOnce();
      const hw = new THREE.Vector3();
      pl.model.joints.head.getWorldPosition(hw);
      hw.y += 0.1;
      const ch = new THREE.Vector3();
      pl.model.joints.spine.getWorldPosition(ch);
      // From 8 m off to its side, level, straight at his head as drawn.
      const ox = hw.x + Math.cos(v.yaw) * 8;
      const oz = hw.z - Math.sin(v.yaw) * 8;
      const dx = (hw.x - ox) / 8;
      const dz = (hw.z - oz) / 8;
      const out = { seat: '', head: false };
      const tr = g.combat.trace(ox, hw.y, oz, dx, 0, dz, 20, null, null, true);
      const sp = v.saddlePoint(0.4, { x: 0, y: 0, z: 0 });
      mid = { pitch: +pitch.toFixed(2), headBelowBike: +(v.pos.y - hw.y).toFixed(2), hit: tr.type, seat: tr.seat, head: tr.head, t: +tr.t.toFixed(2), saddleToChest: +Math.hypot(sp.x - ch.x, sp.y - ch.y, sp.z - ch.z).toFixed(2) };
      void out;
    }
    T.release();
    t = 0;
    while (!v.grounded && t < 4) { g.advance(0.05); t += 0.05; }
    g.advance(0.5);
    return { on, mid, landedOn: pl.vehicle === v };
  });
  console.log('  ', JSON.stringify(s15));
  check(s15.on && s15.mid && s15.mid.hit === 'rider' && s15.mid.seat === 'rider' && s15.mid.headBelowBike > 0, 'mid-backflip off the Colossus (upside down: his head ' + (s15.mid && s15.mid.headBelowBike) + ' m below the bike), a round at Jay\'s head as drawn hits him (' + (s15.mid && s15.mid.hit) + (s15.mid && s15.mid.head ? ', head' : '') + ')');
  check(s15.mid && s15.mid.saddleToChest < 0.6, 'shooters aim at the saddle turned with the bike (' + (s15.mid && s15.mid.saddleToChest) + ' m from his chest as drawn)');

  // 16. Boats (BIKES-MERGE): blown off his bike riding over the quay's edge at Paloma Harbour, Jay comes up
  // swimming; he doesn't tumble down to lie on the bay's bottom.
  const s16 = await G(() => {
    const g = VH.game;
    const pl = g.player;
    if (pl.inVehicle) { g.vehicles.exitVehicle(); g.advance(1.5); }
    H.clear();
    // A clear stretch of the quay (x ~ 780, the bay to the west) and its edge.
    let cz = 0;
    for (let z = 596; z < 780 && !cz; z += 2) {
      let clear = !g.vehicles.list.some((o) => !o.removed && Math.abs(o.pos.x - 775) < 8 && Math.abs(o.pos.z - z) < 7);
      // (Not the quay's own stone edge, x 780-783 at deck height: BOATS-BUILD, so hulls can't climb it.)
      g.physics.query(765, z - 3.5, 781.5, z + 3.5, (c) => { if (c.maxY > -1 && c.minY < 1.5 && c.tag !== 'kerb' && !(c.tag === 'stone' && c.maxY < 0.5 && c.minX >= 779.5)) clear = false; });
      if (clear) cz = z;
    }
    let edge = 0;
    for (let x = 760; x < 800 && !edge; x += 0.25) {
      const wy = VH.Water.surface(x, cz);
      if (wy === null || g.physics.groundHeight(x, cz, 5) > wy + 0.3) edge = x;
    }
    const v = g.vehicles.spawn('kestrel', edge + 14, cz, -Math.PI / 2, { persistent: true });
    pl.teleport(edge + 14, cz + 2.2, 0, v.pos.y);
    g.advance(0.3);
    T.press('vehicle');
    g.advance(2.5);
    const on = pl.vehicle === v;
    v.vel.set(-12, 0, 0);
    T.hold('moveForward');
    for (let k = 0; k < 60 && v.pos.x > edge + 2.5; k++) g.advance(0.05);
    T.release();
    g.vehicleFeedback.explosion(v.pos.x + 2.5, v.pos.y + 0.6, cz + 1.5, 0.5, null, 40);
    const thrown = pl.vehicle !== v;
    let t = 0;
    let swimAt = -1;
    let low = 0;
    while (t < 5) {
      g.advance(0.1);
      t += 0.1;
      if (pl.state === 'swim' && swimAt < 0) swimAt = t;
      low = Math.min(low, pl.pos.y);
    }
    return { cz, edge, on, thrown, swimAt: +swimAt.toFixed(1), state: pl.state, lowest: +low.toFixed(2), floor: +VH.Water.floor(pl.pos.x, pl.pos.z, VH.Water.surface(pl.pos.x, pl.pos.z)).toFixed(2) };
  });
  console.log('  ', JSON.stringify(s16));
  check(s16.on && s16.thrown && s16.state === 'swim' && s16.swimAt >= 0 && s16.swimAt < 1.2 && s16.lowest > s16.floor + 0.5, 'blown off his bike over the quay\'s edge, Jay comes up swimming (in the water ' + s16.swimAt + ' s after, lowest ' + s16.lowest + ' m, the bottom ' + s16.floor + ' m)');

} catch (e) {
  console.log('ERROR', e.stack || e);
  check(false, 'the test ran to the end');
}
check(errs.length === 0, 'no page errors (' + errs.length + ')');
await b.close();
const bad = results.filter((r) => !r.ok);
console.log(bad.length ? bad.length + ' FAILED of ' + results.length : 'ALL ' + results.length + ' PASSED');
process.exit(bad.length ? 1 : 0);
