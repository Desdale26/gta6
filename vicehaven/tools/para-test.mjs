/*
 * tools/para-test.mjs — the skydiving and parachute check (docs/dev/PARA.md).
 *
 *   cd /home/user/gta6 && timeout 1200 nice -n -10 node vicehaven/tools/para-test.mjs
 *   SHOTS=1 ...   also writes pictures of each pose to SHOTS_DIR (default <os tmp>/vicehaven-shots/para-*.png)
 *
 * Plays it through real key presses (tools/headless.mjs: T.hold / T.press on the real bindings):
 * gets into a Sparrow helicopter, climbs, bails out high up (and later out of a Skylark plane), falls free belly-down, dives (W),
 * flattens out (S), turns (D), opens the parachute (Space), flies the canopy (glide, steer, brake,
 * dive), shuts it, falls free again, opens it again and flares the landing; then a freefall into
 * the ground (a hard landing), a low bail-out (the canopy opens by itself), the bay (a soft splash
 * under the canopy, and a belly-flop survived), a long fall with a parachute on (a skydive) and
 * without one (not), a story job's automatic opener, the controller's A button, and the key in
 * Settings → Controls (old settings keep Space for it). Prints PASS/FAIL; exit code 1 on a FAIL.
 *
 * Then the cinematics (skycine.js), played through the real frame body (VH.game._update with the picture
 * not drawn: slow motion only shows there): the jump out of a helicopter and a plane (three shots, time
 * slowed and back, cuts only between shots, the camera never inside a wall, the aircraft or the ground),
 * the opening (its cut to the high shot after the canopy bites), a skip with Space (which must not open the
 * parachute) and with a controller button, a hit, a re-open in the same jump, and the settings (Short,
 * Off, Slow-motion moments off). Online (no slow motion, the controls never held): mp-test.mjs check 35.
 * The mechanics above run with the cinematics Off, as their timings are in game seconds.
 * PARA-FIX2: nobody at the keys in freefall, the run-out ended, the HUD's key with the parachute unbound, a hovering
 * helicopter settling, a wreck against a tower, and quitting to the title mid-cinematic.
 * DOOR-BUILD (point 12): the vehicle key high up now plays the door beat first (he gets up, opens the aircraft's door, steps
 * onto the sill and leaps: close shots, then a slow-motion orbit round him); the jump's own film above is started the way
 * every other way out starts it (vehicles.exitVehicle() without the key). The door beat from every aircraft (the door open
 * before he leaves, close shots before the leap, the orbit's arc, never inside the aircraft, the aircraft held steady), a
 * skip and the key again mid-door, Short, Off, too low, wanted, Slow-motion moments off, and a scene mid-door.
 * JUMP2-BUILD (point 13): the door is quick and at normal speed (out within 0.85 s, two shots at most), then the orbit as he
 * falls (time eased down, never stepping, and back up as it lands on the normal camera; 3-4 s in all); the Talon ejects (its
 * canopy and seat as props, gone after; the launch at normal speed, the orbit at the top), with Off, Short, wanted, a skip,
 * a scene and quitting to the title in it.
 * JUMP2-FIX2: a low jump flying at a roof (judged by the roof, the keys back in time, he lives), the parachute key while he
 * rides the seat with no film (the canopy opens as he kicks free), the banked Talon's launch-to-orbit handover (no pop), and
 * the airliner (out beside its door, never through its wing, the camera never inside it, no step or flick).
 */
import { boot, shot, OUT } from './headless.mjs';

const results = [];
function record(name, ok, detail) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  — ' + JSON.stringify(detail) : ''));
}
const SHOTS = !!process.env.SHOTS;

const { b, p, errs } = await boot(1280, 720, 'medium');
// (The mechanics first, without the cinematics: their slow motion would stretch every timing below.)
await p.evaluate(() => VH.settings.set('gameplay.skydiveCine', 'off'));
const adv = (s) => p.evaluate((s) => VH.game.advance(s), s);
const st = () => p.evaluate(() => {
  const pl = VH.game.player;
  const c = pl.parachute;
  return {
    state: pl.state, y: +pl.pos.y.toFixed(1), agl: +pl.skyAgl.toFixed(1), vy: +pl.vel.y.toFixed(1), vh: +Math.hypot(pl.vel.x, pl.vel.z).toFixed(1),
    hp: Math.round(pl.health), yaw: +VH.game.cameraRig.yaw.toFixed(2), heading: +pl.heading.toFixed(2), pack: pl.chutePack,
    chute: c ? { open: c.open, infl: +c.inflate.toFixed(2), opens: c.opens } : null,
    canopy: pl._chute.visible, free: +pl._sky.free.toFixed(2), canopyW: +pl._sky.canopyW.toFixed(2),
  };
});
const pic = async (name) => {
  if (SHOTS) console.log('  picture: ' + (await shot(p, 'para-' + name)));
};
/** Advance until f(state) or `max` seconds; returns the last state. */
async function until(f, max, slice) {
  let s = await st();
  for (let t = 0; t < max && !f(s); t += slice || 0.1) {
    await adv(slice || 0.1);
    s = await st();
  }
  return s;
}
/** Somewhere open with `h` metres of air under Jay, a skydive started as a bail-out does. */
const dropAt = (x, z, h, bail) => p.evaluate(({ x, z, h, bail }) => {
  const g = VH.game;
  const pl = g.player;
  T.release();
  if (pl.inVehicle) g.vehicles.exitVehicle();
  pl.health = pl.maxHealth;
  const gy = g.world.physics.groundHeight(x, z, 2000);
  pl.teleport(x, z, 0, gy);
  pl.pos.y = gy + h;
  pl.prevPos.copy(pl.pos);
  pl.vel.set(0, 0, 0);
  pl.state = 'air';
  pl.grounded = false;
  pl._fallStartY = pl.pos.y;
  if (bail) pl.openParachute();
  g.cameraRig.yaw = 0;
  return gy;
}, { x, z, h, bail });

try {
  // ------------------------------------------------------------ out of the helicopter
  const spot = await p.evaluate(() => {
    const g = VH.game;
    const pl = g.player;
    const x = pl.pos.x;
    const z = pl.pos.z;
    g.vehicles.spawn('sparrow', x + 5, z, 0, { y: g.world.physics.groundHeight(x + 5, z, pl.pos.y + 3) });
    pl.teleport(x + 2.3, z, Math.PI / 2, pl.pos.y);
    return { x, z };
  });
  await p.evaluate(() => T.press('vehicle'));
  await adv(3);
  record('aboard a Sparrow, Jay has a parachute pack', await p.evaluate(() => VH.game.player.inVehicle && VH.game.player.chutePack));
  await p.evaluate(() => T.hold('jump'));
  await adv(4);
  await p.evaluate(() => T.release());
  await p.evaluate(() => { const v = VH.game.player.vehicle; v.pos.y += 1100; v.prevPos.y += 1100; });
  await adv(0.3);
  await p.evaluate(() => T.press('vehicle'));
  await adv(0.1);
  let s = await st();
  const hud = await p.evaluate(() => { VH.game.renderOnce(); const h = VH.game.hud; return h.sky ? { on: h.sky.classList.contains('visible'), key: h.skyKey.textContent, label: h.skyKeyLabel.textContent, alt: h.skyAltV.textContent } : null; });
  record('bailing out at 1,100 m: a skydive, canopy shut, the altimeter up with "Space  Open parachute"',
    s.state === 'air' && s.chute && !s.chute.open && s.agl > 1000 && hud && hud.on && hud.key === 'Space' && /Open parachute/.test(hud.label), { s, hud });
  await adv(0.4);
  await pic('1-bail');
  await adv(5);
  s = await st();
  await pic('2-belly');
  record('belly-down freefall: terminal speed 48–56 m/s, body horizontal', s.vy < -48 && s.vy > -56 && s.free > 0.95, s);

  await p.evaluate(() => T.hold('moveForward'));
  await adv(4);
  s = await st();
  await pic('3-dive');
  await p.evaluate(() => T.release());
  record('W dives head-down: faster (over 65 m/s) and tracking forward (over 15 m/s)', s.vy < -65 && s.vh > 15, s);

  await p.evaluate(() => T.hold('moveBack'));
  await adv(4);
  s = await st();
  await pic('4-flat');
  await p.evaluate(() => T.release());
  record('S flattens out: slower (under 47 m/s)', s.vy > -47, s);

  const yaw0 = (await st()).yaw;
  await p.evaluate(() => T.hold('moveRight'));
  await adv(1.2);
  s = await st();
  await pic('5-bank');
  await p.evaluate(() => T.release());
  const turned = Math.abs(((s.yaw - yaw0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  record('D banks and turns (the view and Jay with it)', turned > 0.8 && Math.abs(((s.heading - s.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.6, { turned: +turned.toFixed(2), s });

  // ------------------------------------------------------------ open, fly, shut, again
  await adv(1);
  const before = await st();
  await p.evaluate(() => T.press('parachute'));
  await adv(0.5);
  const half = await st();
  await pic('6-deploying');
  await adv(1.7);
  s = await st();
  record('Space opens it: still fast half a second in (no instant stop), under 10 m/s two seconds in',
    half.chute.open && half.vy < -25 && s.vy > -10 && s.chute.infl > 0.99 && s.canopy, { before: before.vy, half: half.vy, s });
  await adv(2.5);
  s = await st();
  await pic('7-canopy');
  record('under the canopy: falls 6.5–9 m/s (quicker than the old 5), glides 8.5–11 m/s', s.vy < -6.5 && s.vy > -9 && s.vh > 8.5 && s.vh < 11, s);
  const hud2 = await p.evaluate(() => { VH.game.renderOnce(); return VH.game.hud.skyKeyLabel.textContent; });
  record('the HUD now says "Close parachute"', /Close parachute/.test(hud2), hud2);

  const yaw1 = (await st()).yaw;
  await p.evaluate(() => T.hold('moveRight'));
  await adv(1.5);
  s = await st();
  await pic('8-steer');
  await p.evaluate(() => T.release());
  const turned2 = Math.abs(((s.yaw - yaw1 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  record('D steers the canopy round', turned2 > 0.6, { turned: +turned2.toFixed(2) });
  await adv(1.5);
  await p.evaluate(() => T.hold('moveBack'));
  await adv(0.8);
  s = await st();
  await pic('9-brake');
  await p.evaluate(() => T.release());
  record('S brakes and flares: slower down (under 6 m/s) and forward (under 7.5 m/s)', s.vy > -6 && s.vh < 7.5, s);
  await adv(2.5);
  await p.evaluate(() => T.hold('moveForward'));
  await adv(2);
  s = await st();
  await p.evaluate(() => T.release());
  record('W dives the canopy: quicker down (over 9.5 m/s)', s.vy < -9.5, s);

  await p.evaluate(() => T.press('parachute'));
  await adv(0.2);
  const shut = await st();
  await pic('10-closing');
  await adv(1);
  const shut2 = await st();
  await adv(1.5);
  s = await st();
  record('Space again shuts it: the canopy collapses into the pack (still showing 0.2 s in, gone after 1.2 s) and he falls free again',
    shut.chute && !shut.chute.open && shut.canopy && !shut2.canopy && s.vy < -25 && s.free > 0.9, { shut, shut2, s });
  await p.evaluate(() => T.press('parachute'));
  await adv(2.5);
  s = await st();
  record('and opens it again', s.chute && s.chute.open && s.chute.opens === 2 && s.vy > -10, s);

  // ------------------------------------------------------------ the flare
  // The final approach over the airport's runway (open ground, x -1000..300 along z -1450), heading east.
  await p.evaluate(() => {
    const g = VH.game;
    const pl = g.player;
    pl.pos.set(-500, g.world.physics.groundHeight(-500, -1450, 2000) + 70, -1450);
    pl.prevPos.copy(pl.pos);
    pl.heading = pl.prevHeading = Math.PI / 2;
    g.cameraRig.yaw = Math.PI / 2;
  });
  s = await until((q) => !q.chute || q.agl < 5.5, 60, 0.25);
  await p.evaluate(() => T.hold('moveBack'));
  s = await until((q) => q.state !== 'air', 10);
  const land = await p.evaluate(() => ({ runOut: VH.game.player._runOut || 0, hp: VH.game.player.health }));
  await p.evaluate(() => T.release());
  await adv(0.3);
  const runV = (await st()).vh;
  await pic('11-landed');
  record('a flared landing under the canopy: soft (no damage) and he runs it out', s.state === 'ground' && land.hp >= 100 && land.runOut > 0 && runV > 2, { s, land, runV });
  await adv(1);
  record('the canopy is packed away after landing, the pack kept', !(await st()).canopy && (await st()).pack);

  // ------------------------------------------------------------ hard landing
  await dropAt(spot.x, spot.z, 220, true);
  s = await until((q) => q.state !== 'air', 20, 0.2);
  record('falling free into the ground from 220 m: a hard landing (knocked out)', s.state === 'dead', s);
  await p.evaluate(() => { const pl = VH.game.player; pl.respawn(); pl.teleport(pl.pos.x, pl.pos.z, 0); });
  await adv(0.5);
  record('back from hospital without the parachute', !(await st()).pack);

  // ------------------------------------------------------------ low bail-out
  await dropAt(spot.x, spot.z, 25, true);
  await adv(0.1);
  const low = await st();
  s = await until((q) => q.state !== 'air', 10);
  record('bailing out low (25 m): the canopy opens by itself and he lands unhurt', low.chute && low.chute.open && s.state === 'ground' && s.hp >= 90, { low, s });

  // ------------------------------------------------------------ the bay
  const bay = { x: 520, z: 160 };
  const deep = await p.evaluate((q) => { const g = VH.game; return { g: g.world.physics.groundHeight(q.x, q.z, 100), w: g.layout.waterfront.waterLevel }; }, bay);
  await p.evaluate(() => { window.__splash = 0; VH.events.on('player:splash', () => window.__splash++); });
  await dropAt(bay.x, bay.z, 120, true);
  await adv(0.3);
  await p.evaluate(() => T.press('parachute'));
  s = await until((q) => !q.chute, 40, 0.25);
  const wet = await p.evaluate(() => ({ splash: window.__splash, y: VH.game.player.pos.y, hp: VH.game.player.health }));
  record('under the canopy into the bay: a splash, no damage', deep.g < deep.w && wet.splash === 1 && wet.hp >= 100 && wet.y < deep.w + 0.5, { deep, wet });
  await adv(3);
  await dropAt(bay.x, bay.z, 200, true);
  s = await until((q) => !q.chute, 20, 0.25);
  const flop = await p.evaluate(() => ({ splash: window.__splash, hp: VH.game.player.health, state: VH.game.player.state }));
  record('falling free into the bay from 200 m: a belly-flop that stings but is survived', flop.splash === 2 && flop.state !== 'dead' && flop.hp > 50 && flop.hp < 100, flop);
  await adv(3);

  // ------------------------------------------------------------ long falls
  await p.evaluate(() => { VH.game.player.chutePack = true; });
  await dropAt(spot.x, spot.z, 120, false);
  await adv(0.8);
  const withPack = await st();
  await p.evaluate(() => { const pl = VH.game.player; pl._endSky(); pl.chutePack = false; });
  await dropAt(spot.x, spot.z, 120, false);
  await adv(0.8);
  const noPack = await st();
  record('a long fall with a parachute on turns into a skydive; without one it does not', withPack.chute && !withPack.chute.open && !noPack.chute, { withPack, noPack });
  await until((q) => q.state !== 'air', 10);
  await p.evaluate(() => { const pl = VH.game.player; if (pl.state === 'dead') pl.respawn(); pl.health = pl.maxHealth; });

  // ------------------------------------------------------------ the story's automatic opener
  // (A pretend job: missions.run set, its engine idle meanwhile.)
  // (A job that packs one: `chuteOpener`, d20's. Any other job leaves it to him: PARA-FIX.)
  await p.evaluate(() => { const M = VH.game.missions; M._testRun = M.run; M._testUpdate = M.update; M.update = () => {}; M.run = { m: { chuteOpener: true }, test: true }; });
  await dropAt(spot.x, spot.z, 200, true);
  s = await until((q) => q.state !== 'air' || (q.chute && q.chute.open), 20, 0.1);
  const auto = await st();
  s = await until((q) => q.state !== 'air', 20);
  await p.evaluate(() => { VH.game.missions.run = { m: {}, test: true }; });
  await dropAt(spot.x, spot.z, 200, true);
  await adv(4);
  const manual = await st();
  await p.evaluate(() => { const M = VH.game.missions; M.run = M._testRun || null; M.update = M._testUpdate; });
  await p.evaluate(() => T.press('parachute'));
  await until((q) => q.state !== 'air', 20);
  record('in d20 (chuteOpener) the parachute opens by itself (Hob: "count three, the chute does the rest") and he lands unhurt; other jobs leave it to him',
    auto.chute && auto.chute.open && auto.agl > 110 && s.state === 'ground' && s.hp >= 90 && manual.chute && !manual.chute.open, { auto, s, manual });

  // ------------------------------------------------------------ out of a plane
  const plane = await p.evaluate((q) => {
    const g = VH.game;
    const pl = g.player;
    T.release();
    if (pl.state === 'dead') pl.respawn();
    pl.health = pl.maxHealth;
    pl.teleport(q.x + 2.3, q.z, Math.PI / 2);
    const v = g.vehicles.spawn('skylark', q.x + 4.2, q.z, 0, { y: g.world.physics.groundHeight(q.x + 4.2, q.z, pl.pos.y + 3) });
    const t = g.vehicles.findEnterable(pl.pos.x, pl.pos.z, 6);
    if (t) g.vehicles.beginEnter(t);
    return { v: !!v, t: !!t };
  }, spot);
  await adv(3);
  await p.evaluate(() => {
    // Up at 700 m doing 45 m/s (as if flown there).
    const pl = VH.game.player;
    const v = pl.vehicle;
    v.flying = true;
    v.pos.y += 700;
    v.prevPos.y += 700;
    v.vel.set(Math.sin(v.yaw) * 45, 0, Math.cos(v.yaw) * 45);
  });
  await adv(0.2);
  await p.evaluate(() => T.press('vehicle'));
  await adv(0.2);
  const out = await st();
  await adv(4);
  s = await st();
  await pic('12-plane');
  record('out of a Skylark plane at 45 m/s and 700 m: a skydive that carries the plane\'s speed, then settles belly-down',
    plane.v && out.state === 'air' && out.chute && !out.chute.open && out.vh > 10 && s.vh < 5 && s.vy < -40 && s.free > 0.9, { plane, out, s });
  await p.evaluate(() => T.press('parachute'));
  await adv(3);
  s = await st();
  record('and the canopy opens over the plane\'s bail-out too', s.chute && s.chute.open && s.vy > -10, s);
  await until((q) => q.state !== 'air', 120, 0.5);

  // ------------------------------------------------------------ the controller and the key
  await dropAt(spot.x, spot.z, 300, true);
  await adv(1);
  // A pretend controller with A held for a moment (input.js polls navigator.getGamepads every step).
  await p.evaluate(() => {
    const btn = (on) => ({ pressed: on, value: on ? 1 : 0 });
    const pad = { connected: true, id: 'test pad', axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, (_, i) => btn(i === 0)) };
    window.__pads = navigator.getGamepads;
    navigator.getGamepads = () => [pad];
    window.__pad = pad;
  });
  await adv(0.1);
  await p.evaluate(() => { window.__pad.buttons[0] = { pressed: false, value: 0 }; });
  await adv(0.3);
  await p.evaluate(() => { navigator.getGamepads = window.__pads; });
  s = await st();
  record('the controller\'s A button opens it in the air', s.chute && s.chute.open, s);
  await until((q) => q.state !== 'air', 60, 0.25);
  const keys = await p.evaluate(() => {
    const cur = VH.settings.get('controls.bindings');
    const info = VH.ACTION_INFO.parachute;
    // Old settings, saved before the parachute had a key: it still gets Space (shared with Jump).
    const old = JSON.parse(localStorage.getItem('vicehaven.settings.v1') || '{}');
    const sb = JSON.parse(JSON.stringify(cur));
    delete sb.parachute;
    localStorage.setItem('vicehaven.settings.v1', JSON.stringify(Object.assign({}, old, { controls: { bindings: sb } })));
    const fresh = new VH.Settings();
    const migrated = fresh.data.controls.bindings.parachute;
    // Rebinding Jump to Space again leaves the parachute on it (they share), another key moves it.
    fresh.setBinding('jump', 0, 'Space');
    const shared = fresh.data.controls.bindings.parachute[0];
    localStorage.setItem('vicehaven.settings.v1', JSON.stringify(old));
    return { cur: cur.parachute, label: info && info.label, migrated, shared };
  });
  record('Settings → Controls: "Open / close parachute (in the air)" on Space; old settings get Space too', keys.cur[0] === 'Space' && /parachute/.test(keys.label) && keys.migrated[0] === 'Space' && keys.shared === 'Space', keys);

  // ------------------------------------------------------------ the cinematics
  await p.evaluate(() => {
    const g = VH.game;
    // The real frame body without drawing, recording what the camera does each frame into window.LOG.
    window.PLAY = (sec, dt = 1 / 60) => {
      const n = Math.round(sec / dt);
      const r = g.renderer.render;
      g.renderer.render = () => {};
      const sc = g.skyCine;
      const cam = g.renderer.camera;
      const J = new THREE.Vector3();
      try {
        for (let i = 0; i < n; i++) {
          g._update(dt);
          const c = sc.c;
          sc._focus(J);
          const v = window.AIR;
          const ej = g.player.parachute && g.player.parachute.eject;
          let inAir = false;
          if (v) {
            const l = v.worldToLocal(cam.position.x, cam.position.z, {});
            const ly = cam.position.y - v.pos.y;
            inAir = Math.abs(l.x) < v.hx && Math.abs(l.z) < v.hz && ly > 0 && ly < v.height;
          }
          const ph = g.physics;
          const floor = ph.groundHeight(cam.position.x, cam.position.z, cam.position.y + 0.5);
          window.LOG.push({
            kind: c ? c.kind : '', i: c ? c.i : -1, shot: c && c.shots[c.i] ? c.shots[c.i][0] : '', out: c ? c.out >= 0 : false, rt: c ? c.rt : 0,
            ts: g.timeScale, w: sc.w, hold: g.player.skyHold, snatch: c ? c.snatchAt : -1,
            rx: cam.position.x - J.x, ry: cam.position.y - J.y, rz: cam.position.z - J.z,
            wall: ph.overlaps(cam.position.x, cam.position.z, 0.05, cam.position.y - 0.05, cam.position.y + 0.05), inAir, low: cam.position.y - floor,
            open: !!(g.player.parachute && g.player.parachute.open),
            // (PARA-FIX: the camera to the nearest joint of his rig; the canopy's stages as drawn, and its inflation)
            body: bodyDist(cam.position), vis: [g.player._sky.chute.pilot, g.player._sky.chute.stream, g.player._sky.chute.inflate],
            infl: g.player.parachute ? g.player.parachute.inflate : -1,
            // (DOOR-BUILD: the door beat's time and door, the camera inside the aircraft as skycine.js tests it, its bearing
            // round him in the aircraft's frame (0 straight out of the door), and the aircraft's heading, speed and climb)
            st: g.player.state, db: g.player.doorBeat ? g.player.doorBeat.t : -1, dk: g.player.doorBeat ? g.player.doorBeat.door : -1,
            ia: !!(v && !v.removed && sc._inAircraftAt(cam.position, v, 0, 0, 0)),
            // (the camera inboard of the door's plane, by the doorway: inside the hull, for the close shots)
            cin: !!(c && c.D && v && !v.removed && (() => {
              const l = v.worldToLocal(cam.position.x, cam.position.z, {});
              const ly = cam.position.y - v.pos.y;
              return Math.abs(l.x) < Math.abs(c.D.x) - 0.02 && ly > c.D.y0 - 0.6 && ly < c.D.y1 + 0.6 && Math.abs(l.z - (c.D.z0 + c.D.z1) / 2) < 3;
            })()),
            az: c && c.side ? Math.atan2((cam.position.x - J.x) * c.Fx + (cam.position.z - J.z) * c.Fz, (cam.position.x - J.x) * c.Ox + (cam.position.z - J.z) * c.Oz) : null,
            ayaw: v ? v.yaw : 0, aspd: v ? Math.hypot(v.vel.x, v.vel.z) : 0, avy: v ? v.vel.y : 0, drv: v ? v.driver || null : null,
            // (JUMP2-BUILD: his height, the ejection seat's launch (game s, -1 none; done once he has kicked free), the
            // ejection's props in the scene, and how far the aircraft is from him)
            py: g.player.pos.y, osh: !!(c && c.orbit && c.orbit.short), ejT: ej ? ej.t : -1, ejDone: !!(ej && ej.done), props: g.vehicles.eject ? g.vehicles.eject.live() : 0,
            aDist: v && !v.removed ? Math.hypot(v.pos.x - g.player.pos.x, v.pos.y - g.player.pos.y, v.pos.z - g.player.pos.z) : -1,
            // (JUMP2-FIX: how far off the middle of the picture he is (degrees); his middle out from the aircraft along
            // its up (the way an ejection seat fires); the launch shot's aim from him along that way, metres)
            offc: (() => {
              const fw = FW.set(0, 0, -1).applyQuaternion(cam.quaternion);
              const to = TO.subVectors(J, cam.position).normalize();
              return (Math.acos(Math.max(-1, Math.min(1, fw.dot(to)))) * 180) / Math.PI;
            })(),
            jup: v && !v.removed ? TO.subVectors(J, v.renderPos).dot(FW.set(0, 1, 0).applyQuaternion(v.renderQ || v.q || QI)) : 0,
            aimErr: c && c.kind.startsWith('eject') && c.cur && c.cur.id === 'launch' && c.lookY === c.lookY ? c.lookY - (J.x * c.lA.x + (J.y + 0.4) * c.lA.y + J.z * c.lA.z) : 0,
          });
        }
      } finally { g.renderer.render = r; }
    };
    window.LOG = [];
    const JV = new THREE.Vector3();
    const FW = new THREE.Vector3();
    const TO = new THREE.Vector3();
    const QI = new THREE.Quaternion();
    function bodyDist(c) {
      const J = g.player.model.joints;
      g.player.model.root.updateMatrixWorld(true);
      let best = 1e9;
      for (const k in J) best = Math.min(best, JV.setFromMatrixPosition(J[k].matrixWorld).distanceTo(c));
      return best;
    }
  });
  const play = (s) => p.evaluate((s) => PLAY(s), s);
  const takeLog = () => p.evaluate(() => { const l = window.LOG; window.LOG = []; return l; });
  const setCine = (m, slow) => p.evaluate(({ m, slow }) => { VH.settings.set('gameplay.skydiveCine', m); VH.settings.set('gameplay.slowMotion', slow); }, { m, slow });
  /**
   * Into an aircraft by the spot, up `h` metres doing `speed` m/s, and out of its door: with the vehicle key (key: the door
   * beat first, DOOR-BUILD) or at once, as every other way out does (the jump's own film).
   */
  const bailFrom = async (type, h, speed, key, att) => {
    await p.evaluate(({ q, type, h, speed }) => {
      const g = VH.game;
      const pl = g.player;
      T.release();
      if (pl.state === 'dead') pl.respawn();
      if (pl.parachute) pl._endSky();
      pl.health = pl.maxHealth;
      pl._sinceDamage = 99; // (a bump on the last landing is not "hurt": skycine.js _hurried)
      // (The last one, flying on or falling without him, out of the way.)
      if (window.AIR && !window.AIR.removed && window.AIR !== pl.vehicle) g.vehicles.remove(window.AIR);
      pl.teleport(q.x + 2.3, q.z, Math.PI / 2);
      // (The airliner does not fit here on the ground: it is met up there, flying, and he is put in its seat.)
      const big = type === 'albatross';
      const v = g.vehicles.spawn(type, q.x + 4.6, q.z, 0, { y: g.world.physics.groundHeight(q.x + 4.6, q.z, pl.pos.y + 3) + (big ? h : 0) });
      window.AIR = v;
      window.AIR_UP = big;
      if (big) {
        v.flying = true;
        v.throttle = 0.8;
        v.vel.set(Math.sin(v.yaw) * speed, 0, Math.cos(v.yaw) * speed);
        g.vehicles.beginEnter({ v, side: v.doorSide || 1, x: pl.pos.x, z: pl.pos.z });
        g.vehicles._finishEnter();
        return;
      }
      // (Into the one just put there: JUMP2-BUILD, not whatever else the long run has left lying about the spot.)
      const t = g.vehicles.findEnterable(pl.pos.x, pl.pos.z, 8);
      window.ENTER_DBG = t ? { type: t.v.type, same: t.v === v } : null;
      g.vehicles.beginEnter(t && t.v === v ? t : { v, side: v.doorSide || 1, x: pl.pos.x, z: pl.pos.z });
    }, { q: spot, type, h, speed });
    await adv(3);
    // (JUMP2-BUILD: once in a long run the walk to the door was cut short by something left over from an earlier check;
    // say what, then seat him, as the airliner is: the checks below are about the jump, not the walk in.)
    const miss = await p.evaluate(() => {
      const g = VH.game;
      if (g.player.vehicle || !window.AIR || window.AIR.removed) return null;
      const pl = g.player;
      const why = { st: pl.state, hp: pl.health, entering: !!g.vehicles.entering, found: window.ENTER_DBG, arresting: !!g._arresting, wanted: g.police.level, knockT: pl._knockT, pos: [pl.pos.x, pl.pos.y, pl.pos.z].map((a) => +a.toFixed(1)) };
      if (pl.state === 'knocked' || pl.state === 'dead') pl.respawn();
      g.vehicles.entering = null;
      g.vehicles.beginEnter({ v: window.AIR, side: window.AIR.doorSide || 1, x: pl.pos.x, z: pl.pos.z });
      g.vehicles._finishEnter();
      return why;
    });
    if (miss) console.log('  (the walk in to the ' + type + ' was cut short: ' + JSON.stringify(miss) + '; seated directly)');
    await p.evaluate(({ h, speed }) => {
      const g = VH.game;
      const v = g.player.vehicle;
      if (!v) throw new Error('not aboard: ' + JSON.stringify({ st: g.player.state, entering: !!g.vehicles.entering, beat: !!g.player.doorBeat, cine: g.skyCine.c && g.skyCine.c.kind, air: window.AIR && window.AIR.type, airGone: !!(window.AIR && window.AIR.removed), wrecked: !!(window.AIR && window.AIR.wrecked), hp: g.player.health, found: window.ENTER_DBG, gs: g.state, frozen: !!g.frozenControls, mission: !!(g.missions && g.missions.run) }));
      v.flying = true;
      if (v.kind === 'heli') v.rotorRpm = 1; // (up there it is flying: its rotor at speed, a plane's engine at cruise)
      else v.throttle = 0.8;
      if (!window.AIR_UP) {
        v.pos.y += h;
        v.prevPos.y += h;
      }
      v.vel.set(Math.sin(v.yaw) * speed, 0, Math.cos(v.yaw) * speed);
      g.cameraRig.yaw = v.yaw;
    }, { h, speed });
    await play(0.3);
    // (JUMP2-FIX, att: the aircraft pitched (deg, nose up), rolled (deg, right wing down) and climbing or sinking (vy, m/s)
    // as the key goes, flying along its nose at that speed.)
    if (att) {
      await p.evaluate(({ a, speed }) => {
        const v = VH.game.player.vehicle;
        if (!v || !v.q) return;
        v.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), v.yaw);
        v.q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -(a.pitch || 0) * Math.PI / 180));
        v.q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (a.roll || 0) * Math.PI / 180));
        v.vel.set(0, 0, 1).applyQuaternion(v.q).multiplyScalar(speed);
        if (a.vy !== undefined) v.vel.y = a.vy;
        if (v.prevQ) v.prevQ.copy(v.q);
        if (v.renderQ) v.renderQ.copy(v.q);
      }, { a: att, speed });
    }
    await p.evaluate((key) => { window.LOG = []; if (key) T.press('vehicle'); else VH.game.vehicles.exitVehicle(); }, !!key);
    await play(1 / 60);
  };
  const cine = () => p.evaluate(() => { const c = VH.game.skyCine.c; return c ? { kind: c.kind, shot: c.shots[c.i][0], out: c.out >= 0, lo: c.lo } : null; });
  /** From a log: the shots in order, the lowest time scale, how long it played, jumps of the camera (relative to Jay) not on a cut. */
  const sum = (log) => {
    const shots = [];
    let lo = 1;
    let jumps = 0;
    const jumpAt = []; // (the first few: shot, metres, real s)
    let worst = 0;
    let end = -1;
    let wall = 0;
    let inAir = 0;
    let low = 99;
    let dts = 0;
    for (let k = 0; k < log.length; k++) {
      const f = log[k];
      if (f.kind && f.shot && shots[shots.length - 1] !== f.shot) shots.push(f.shot);
      lo = Math.min(lo, f.ts);
      if (k > 0) dts = Math.max(dts, Math.abs(f.ts - log[k - 1].ts));
      if (f.w > 0.01) {
        if (f.wall) wall++;
        if (f.inAir) inAir++;
        low = Math.min(low, f.low);
      }
      if (end < 0 && k > 0 && !f.kind && log[k - 1].kind) end = k;
      if (k > 0) {
        const q = log[k - 1];
        const cut = f.i !== q.i || f.kind !== q.kind;
        const d = Math.hypot(f.rx - q.rx, f.ry - q.ry, f.rz - q.rz);
        if (!cut && (f.w > 0.01 || q.w > 0.01)) {
          worst = Math.max(worst, d);
          if (d > 1.2 && jumps++ < 4) jumpAt.push([f.shot, +d.toFixed(2), +f.rt.toFixed(2)]);
        }
      }
    }
    return { shots: shots.join(' > '), lo: +lo.toFixed(2), real: end < 0 ? -1 : +(end / 60).toFixed(2), jumps, jumpAt, worst: +worst.toFixed(2), maxTimeStep: +dts.toFixed(3), wall, inAir, low: +low.toFixed(1) };
  };

  await setCine('full', true);
  // Out of a Sparrow 600 m up: the jump.
  await bailFrom('sparrow', 600, 0);
  const j0 = await p.evaluate(() => ({ c: VH.game.skyCine.c && VH.game.skyCine.c.kind, bars: document.body.classList.contains('skycine'), hold: VH.game.player.skyHold }));
  await play(4.5);
  let L = await takeLog();
  let S = sum(L);
  let after = await st();
  record('the jump out of a helicopter: a cinematic (bars up, the keys held), three shots from the door, wide and round him, time down to 0.3 and smoothly back, 2.5–3.8 s, then the normal freefall',
    j0.c === 'jump' && j0.bars && j0.hold && S.shots === 'door > wide > sweep' && S.lo <= 0.32 && S.maxTimeStep < 0.07 && S.real >= 2.5 && S.real <= 3.8 &&
    after.free > 0.9 && !(await cine()) && (await p.evaluate(() => VH.game.timeScale)) === 1, { j0, S, after });
  record('the jump\'s camera: no jumps but the cuts, never in a wall, the aircraft or the ground', S.jumps === 0 && S.wall === 0 && S.inAir === 0 && S.low > 1, S);
  if (SHOTS) await pic('13-cine-after');
  // The opening.
  await play(1);
  await p.evaluate(() => { window.LOG = []; T.press('parachute'); });
  await play(4.5);
  L = await takeLog();
  S = sum(L);
  const cutHigh = L.findIndex((f) => f.shot === 'high');
  const snatchRt = L.find((f) => f.snatch >= 0);
  record('the opening: a cinematic up past his boots, from the side, and from high above once the canopy bites; slowed and back, 2.2–4 s',
    S.shots === 'boots > lines > high' && S.lo <= 0.52 && S.real >= 2.2 && S.real <= 4 && cutHigh > 0 && snatchRt && L[cutHigh].rt >= snatchRt.snatch && S.jumps === 0 && S.wall === 0 && S.low > 1,
    { S, cutHigh: cutHigh > 0 ? +L[cutHigh].rt.toFixed(2) : -1, snatch: snatchRt ? +snatchRt.snatch.toFixed(2) : -1 });
  // Shut it, open it again in the same jump: one shot.
  await p.evaluate(() => T.press('parachute'));
  await play(1.5);
  await p.evaluate(() => { window.LOG = []; T.press('parachute'); });
  await play(3);
  S = sum(await takeLog());
  record('opened again in the same jump: a shorter cinematic (one shot)', (S.shots === 'high' || S.shots === 'boots') && S.real > 0.8 && S.real < 2.6, S);
  await until((q) => q.state !== 'air', 120, 0.5);

  // A skip with Space, out of a Skylark plane at 45 m/s: back at once, and Space does not open the parachute.
  await bailFrom('skylark', 700, 45);
  await play(0.6);
  const sk0 = await cine();
  await p.keyboard.press('Space');
  await play(1 / 60);
  const sk1 = await cine();
  await play(0.8);
  L = await takeLog();
  S = sum(L);
  const sk2 = await st();
  record('out of a plane: the jump plays; any key (Space) skips it, a glide back, and does not open the parachute',
    sk0 && sk0.kind === 'jump' && !sk0.out && sk1 && sk1.out && !(await cine()) && sk2.chute && !sk2.chute.open && S.jumps === 0 && S.inAir === 0 && S.maxTimeStep < 0.07, { sk0, sk1, S, sk2 });
  // A controller button (B) skips it too.
  await p.evaluate(() => T.press('parachute'));
  await play(1);
  const pd0 = await cine();
  await p.evaluate(() => {
    const btn = (on) => ({ pressed: on, value: on ? 1 : 0 });
    window.__pads = navigator.getGamepads;
    window.__pad = { connected: true, id: 'test pad', axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, (_, i) => btn(i === 1)) };
    navigator.getGamepads = () => [window.__pad];
  });
  await play(0.05);
  await p.evaluate(() => { navigator.getGamepads = window.__pads; });
  await play(0.05);
  const pd1 = await cine();
  record('a controller button skips it', pd0 && pd0.kind.startsWith('open') && !pd0.out && (!pd1 || pd1.out), { pd0, pd1 });
  await until((q) => q.state !== 'air', 120, 0.5);

  // A hit during the cinematic: control back at once. Wanted: the short one.
  await bailFrom('sparrow', 600, 0);
  await play(0.5);
  await p.evaluate(() => VH.game.player.damage(5, 'test'));
  await play(1 / 60);
  const hit = await cine();
  await play(1);
  await p.evaluate(() => { VH.game.player._sinceDamage = 99; VH.game.police.level = 2; });
  await p.evaluate(() => T.press('parachute'));
  await play(0.1);
  const wanted = await cine();
  await p.evaluate(() => VH.game.police.reset());
  record('hit during it: it ends at once; wanted: the short version', hit && hit.out && wanted && wanted.kind === 'openShort', { hit, wanted });
  await until((q) => q.state !== 'air', 120, 0.5);

  // The settings: Short, Off, and Slow-motion moments off.
  await setCine('short', true);
  await bailFrom('sparrow', 600, 0);
  await play(3);
  S = sum(await takeLog());
  record('Skydive cinematics: Short: one shot, half the slow motion (0.6), shorter', S.shots === 'wide' && S.lo >= 0.55 && S.lo <= 0.65 && S.real > 1.2 && S.real < 2.4, S);
  await setCine('off', true);
  await bailFrom('sparrow', 600, 0);
  await play(1);
  S = sum(await takeLog());
  record('Off: no cinematic, no slow motion', S.shots === '' && S.lo === 1, S);
  await setCine('full', false);
  await bailFrom('sparrow', 600, 0);
  await play(3.5);
  S = sum(await takeLog());
  record('Slow-motion moments off: the shots still play, at normal speed', S.shots === 'door > wide > sweep' && S.lo === 1 && S.real > 1.6 && S.real < 3.2 && S.jumps === 0, S);
  await setCine('full', true);

  // ------------------------------------------------------------ the door and the leap (DOOR-BUILD, PARA.md point 12; JUMP2-BUILD, point 13)
  // The vehicle key high up: he yanks the aircraft's own door open and pushes off from the doorway, quick and at normal
  // speed (two quick shots at most); then, as he falls away, time eases down and the camera circles him (one orbit, falling
  // with him) and lands on the normal camera as time comes back up. 3-4 s from the key to control on Full.
  const CLOSE = ['handle', 'doorOut', 'sill', 'face', 'over', 'grip'];
  /** From a log of a door film: aboard (game s at the door), the door as far as it opened, the shots before and after the
   * leap, the slowest time before it and in the orbit, the orbit's arc round him (degrees, in the aircraft's frame), frames
   * with the camera inside the aircraft, how long it played (real s), and how steadily the aircraft flew while he was aboard;
   * when he left (real s from the key), and whether every orbit frame had him out and falling (lower at its end). */
  const doorSum = (L) => {
    const pre = [];
    const post = [];
    let aboard = 0;
    let door = 0;
    let preLo = 1;
    let orbLo = 1;
    let arc = 0;
    let prevAz = null;
    let ia = 0;
    const iaAt = []; // (the first few: shot, real s, its weight, the beat's time)
    let end = -1;
    let leapRt = -1;
    let leapK = -1;
    let yaw0 = null;
    let spd0 = 0;
    let yawDev = 0;
    let spdDev = 0;
    let vyMax = 0;
    let pilot = true; // (his at the controls all the while he is aboard: d20's flyOff and the pilotless rules wait)
    let orbOut = true;
    let short = false; // (the orbit went the short way round: the long way would have met the aircraft)
    let orbY0 = null;
    let orbY1 = null;
    for (let k = 0; k < L.length; k++) {
      const f = L[k];
      if (f.db >= 0) {
        if (f.drv !== 'player') pilot = false;
        aboard = Math.max(aboard, f.db);
        door = Math.max(door, f.dk);
        if (f.shot && pre[pre.length - 1] !== f.shot) pre.push(f.shot);
        preLo = Math.min(preLo, f.ts);
        if (f.db > 0.15) {
          if (yaw0 === null) {
            yaw0 = f.ayaw;
            spd0 = f.aspd;
          }
          yawDev = Math.max(yawDev, Math.abs(Math.atan2(Math.sin(f.ayaw - yaw0), Math.cos(f.ayaw - yaw0))));
          spdDev = Math.max(spdDev, Math.abs(f.aspd - spd0));
          if (f.db > 0.5) vyMax = Math.max(vyMax, Math.abs(f.avy)); // (any climb or sink he got up in levelled out by then)
        }
      } else {
        if (leapRt < 0 && k > 0 && L[k - 1].db >= 0) {
          leapRt = f.rt;
          leapK = k;
        }
        // (The frame he leaps on still shows the close shot it began in, his pose carried on: the orbit carries on from it.)
        if (f.kind && f.shot && post[post.length - 1] !== f.shot && !(CLOSE.includes(f.shot) && f.rt - leapRt < 0.05)) post.push(f.shot);
      }
      if (f.shot === 'orbit' && !f.out && f.az !== null) {
        if (prevAz !== null) arc += Math.atan2(Math.sin(f.az - prevAz), Math.cos(f.az - prevAz));
        prevAz = f.az;
        orbLo = Math.min(orbLo, f.ts);
        if (f.osh) short = true;
        if (f.st !== 'air' || f.db >= 0) orbOut = false;
        if (orbY0 === null) orbY0 = f.py;
        orbY1 = f.py;
      }
      // (The close shots are on the aircraft, just outside its side: never inboard of the door's plane. The orbit: never
      // inside the box skycine.js keeps it out of, wings and rotor included.)
      if (f.w > 0.01 && (CLOSE.includes(f.shot) ? f.cin : f.ia) && ia++ < 3) iaAt.push([f.shot, +f.rt.toFixed(2), +f.w.toFixed(2), f.db]);
      if (end < 0 && k > 0 && !f.kind && L[k - 1].kind) end = k;
    }
    const s = sum(L);
    return {
      kind: L[0] ? L[0].kind : '', aboard: +aboard.toFixed(2), door: +door.toFixed(2), pre: pre.join(' > '), post: post.join(' > '), preLo: +preLo.toFixed(2),
      orbLo: +orbLo.toFixed(2), arc: Math.round(Math.abs(arc) * 180 / Math.PI), inAir: ia, iaAt, real: end < 0 ? -1 : +(end / 60).toFixed(2), leapRt: +leapRt.toFixed(2),
      left: leapK < 0 ? -1 : +(leapK / 60).toFixed(2), jumps: s.jumps, jumpAt: s.jumpAt, worst: s.worst, wall: s.wall, low: s.low, maxTimeStep: s.maxTimeStep,
      yawDev: +yawDev.toFixed(3), spdDev: +spdDev.toFixed(2), vyMax: +vyMax.toFixed(2),
      closeOnly: pre.length > 0 && pre.every((q) => CLOSE.includes(q)), pilot, orbFalls: orbOut && orbY0 !== null && orbY1 < orbY0 - 1, short,
    };
  };
  const doorFilm = async (type, h, speed, set, secs) => {
    await p.evaluate((set) => { VH.game.skyCine.doorSet = set; }, set);
    await bailFrom(type, h, speed, true);
    await play(secs || 6);
    const D = doorSum(await takeLog());
    D.after = await st();
    D.ts = await p.evaluate(() => VH.game.timeScale);
    D.type = type;
    D.set = set;
    return D;
  };
  await setCine('full', true);
  let D = await doorFilm('sparrow', 600, 0, 0);
  record('the key high up in a hovering Sparrow: its door yanked all the way open and he is out within 0.85 s, at normal speed all the way (time 1), two quick shots at most; then, falling, slow motion (0.3) and an orbit of 180°+ round him, and nothing after it; 3–4 s to control; then the normal freefall',
    D.kind === 'door' && D.aboard <= 0.85 && D.left > 0 && D.left <= 0.85 && D.door > 0.98 && D.closeOnly && D.pre.split(' > ').length <= 2 && D.preLo === 1 &&
    D.post === 'orbit' && D.orbLo <= 0.32 && D.arc >= 180 && D.orbFalls && D.real >= 3 && D.real <= 4 && D.maxTimeStep < 0.05 && D.after.state === 'air' && D.after.free > 0.9 && D.ts === 1, D);
  record('the door film\'s camera: never inside the aircraft, no jumps but the cuts, never in a wall or the ground', D.inAir === 0 && D.jumps === 0 && D.wall === 0 && D.low > 1, D);
  record('the helicopter holds its hover while he is at the door, his at the controls till he leaps (so d20\'s flyOff and the pilotless rule start at the leap)', D.spdDev < 0.8 && D.vyMax < 1 && D.pilot, D);
  await until((q) => q.state !== 'air', 120, 0.5);
  // Every aircraft he can bail out of by a door (planes at flying speed), both sets of shots. (The Talon: its seat, below.)
  const films = [];
  for (const [type, h, speed, set] of [['sparrow', 500, 0, 1], ['sparrow', 500, 20, 0], ['skylark', 700, 45, 0], ['skylark', 700, 45, 1], ['warden', 500, 0, 1], ['warden', 500, 20, 0], ['albatross', 900, 75, 0]]) {
    D = await doorFilm(type, h, speed, set);
    films.push(D);
    await until((q) => q.state !== 'air', 120, 0.5);
  }
  record('every aircraft with a door (Sparrow hovering and moving, Skylark, Warden hovering and moving, Albatross; both sets): the door open as he goes, out within 0.85 s at time 1, two shots at most, then an orbit of 180°+ as he falls (100°+ the short way round where the long way would meet the aircraft), never inside the aircraft, no jumps, time never stepping, 3–4.2 s',
    films.every((q) => q.kind === 'door' && q.door > 0.9 && q.closeOnly && q.pre.split(' > ').length <= 2 && q.left > 0 && q.left <= 0.85 && q.preLo === 1 && q.post === 'orbit' && (q.arc >= 180 || (q.short && q.arc >= 100)) && q.orbFalls && q.inAir === 0 && q.jumps === 0 && q.maxTimeStep < 0.05 && q.after.state === 'air' && q.real >= 3 && q.real <= 4.2),
    films.map((q) => ({ type: q.type, set: q.set, door: q.door, pre: q.pre, post: q.post, left: q.left, arc: q.arc, short: q.short, falls: q.orbFalls, inAir: q.inAir, iaAt: q.iaAt, jumps: q.jumps, jumpAt: q.jumpAt, worst: q.worst, dts: q.maxTimeStep, real: q.real })));
  const pl = films.filter((q) => q.type !== 'sparrow' && q.type !== 'warden');
  record('a plane flies on level at its speed while he is at the door (heading within 0.05 rad, speed within 4 m/s, levelling out: no climb or sink over 3.5 m/s by the last 0.3 s)',
    pl.every((q) => q.yawDev < 0.05 && q.spdDev < 4 && q.vyMax < 3.5), pl.map((q) => ({ type: q.type, yawDev: q.yawDev, spdDev: q.spdDev, vyMax: q.vyMax })));
  // A skip mid-door (any key): out at once from where he got to, the door left open, the camera gliding back.
  await bailFrom('sparrow', 600, 0, true);
  await play(0.6);
  const sk = await p.evaluate(() => ({ db: !!VH.game.player.doorBeat, c: VH.game.skyCine.c && VH.game.skyCine.c.kind }));
  await p.keyboard.press('KeyK');
  await play(1 / 60);
  const sk3 = await p.evaluate(() => {
    const g = VH.game;
    const v = window.AIR;
    const d = g.vehicles.entry.doors.get(v.id + ':1') || g.vehicles.entry.doors.get(v.id + ':-1');
    return { st: g.player.state, db: !!g.player.doorBeat, out: g.skyCine.c ? g.skyCine.c.out >= 0 : null, door: d ? +d.angle.toFixed(2) : -1, target: d ? d.target : -1 };
  });
  await play(1.2);
  D = doorSum(await takeLog());
  const sk4 = await st();
  record('a key mid-door skips it: he leaps at once from where he was, the door is left open, the camera glides back, time back to 1, the parachute shut',
    sk.db && sk.c === 'door' && sk3.st === 'air' && !sk3.db && sk3.out && sk3.door >= 0.7 && sk3.target === 1 && D.jumps === 0 && D.inAir === 0 && !(await cine()) &&
    (await p.evaluate(() => VH.game.timeScale)) === 1 && sk4.chute && !sk4.chute.open, { sk, sk3, D, sk4 });
  await until((q) => q.state !== 'air', 120, 0.5);
  // The key again mid-door: the same (out at once, nothing else).
  await bailFrom('skylark', 700, 45, true);
  await play(0.35);
  const ff0 = await p.evaluate(() => !!VH.game.player.doorBeat);
  await p.evaluate(() => T.press('vehicle'));
  await play(2 / 60);
  const ff = await p.evaluate(() => ({ st: VH.game.player.state, db: !!VH.game.player.doorBeat, inV: VH.game.player.inVehicle, c: VH.game.skyCine.c ? VH.game.skyCine.c.out >= 0 : null }));
  record('the key again mid-door: he leaps at once', ff0 && ff.st === 'air' && !ff.db && !ff.inV && ff.c !== false, { ff0, ff });
  await until((q) => q.state !== 'air', 120, 0.5);
  // Short: one quick shot (about 0.4 s) and a shorter orbit. Off: out at once. Too low for the film: out at once.
  await setCine('short', true);
  D = await doorFilm('sparrow', 600, 0, 0, 4);
  record('Skydive cinematics: Short: out within 0.45 s in one shot at normal speed, then the orbit (slowed), about 2 s in all', D.kind === 'doorShort' && D.door > 0.9 && D.closeOnly && D.pre.split(' > ').length === 1 && D.left > 0 && D.left <= 0.45 && D.preLo === 1 && D.post === 'orbit' && D.arc >= 150 && D.orbFalls && D.orbLo < 0.6 && D.real >= 1.6 && D.real <= 2.6 && D.maxTimeStep < 0.05 && D.inAir === 0, D);
  await until((q) => q.state !== 'air', 120, 0.5);
  await setCine('off', true);
  await bailFrom('sparrow', 600, 0, true);
  await play(2 / 60);
  const off = await p.evaluate(() => ({ st: VH.game.player.state, db: !!VH.game.player.doorBeat, c: !!VH.game.skyCine.c }));
  record('Off: the key high up puts him straight out (no door beat, no film)', off.st === 'air' && !off.db && !off.c, off);
  await until((q) => q.state !== 'air', 120, 0.5);
  await setCine('full', true);
  await bailFrom('sparrow', 35, 0, true);
  await play(2 / 60);
  const lowD = await p.evaluate(() => ({ st: VH.game.player.state, db: !!VH.game.player.doorBeat }));
  await until((q) => q.state !== 'air', 30, 0.5);
  const lowD2 = await st();
  record('too low for the film (35 m): out at once as before, and the parachute brings him down', lowD.st === 'air' && !lowD.db && lowD2.state === 'ground' && lowD2.hp >= 90, { lowD, lowD2 });
  // Wanted: the quick one, control back fast. Slow-motion moments off: the shots at normal speed.
  await p.evaluate(() => { VH.game.police.level = 2; });
  D = await doorFilm('sparrow', 600, 0, 0, 3);
  await p.evaluate(() => VH.game.police.reset());
  record('wanted: the quick door beat (out within 0.55 s, no slow motion before the leap), then the orbit and control back within 2.5 s',
    D.kind === 'doorQuick' && D.aboard < 0.55 && D.preLo === 1 && D.post === 'orbit' && D.real > 0 && D.real <= 2.5 && D.inAir === 0, D);
  await until((q) => q.state !== 'air', 120, 0.5);
  await setCine('full', false);
  D = await doorFilm('sparrow', 600, 0, 0, 7);
  record('Slow-motion moments off: the door film still plays, at normal speed', D.kind === 'door' && D.preLo === 1 && D.orbLo === 1 && D.closeOnly && D.arc >= 180 && D.post === 'orbit' && D.jumps === 0, D);
  await until((q) => q.state !== 'air', 120, 0.5);
  await setCine('full', true);
  // A scene mid-door: back in his seat (nothing left of it: no film, time 1, the door shutting), and the aircraft is his again.
  await bailFrom('sparrow', 600, 0, true);
  await play(0.4);
  await p.evaluate(() => document.body.classList.add('cutscene'));
  await play(0.2);
  const scn = await p.evaluate(() => {
    const g = VH.game;
    const v = window.AIR;
    const d = g.vehicles.entry.doors.get(v.id + ':1') || g.vehicles.entry.doors.get(v.id + ':-1');
    return { st: g.player.state, inV: g.player.vehicle === v, db: !!g.player.doorBeat, c: !!g.skyCine.c, ts: g.timeScale, target: d ? d.target : -1, bars: document.body.classList.contains('skycine'), shown: g.player.model.root.visible };
  });
  await p.evaluate(() => document.body.classList.remove('cutscene'));
  await play(1);
  const scn2 = await p.evaluate(() => ({ db: !!VH.game.player.doorBeat, inV: VH.game.player.inVehicle, ts: VH.game.timeScale }));
  record('a scene mid-door ends it: back in his seat, no film, time 1, the door shutting', scn.st === 'vehicle' && scn.inV && !scn.db && !scn.c && scn.ts === 1 && scn.target === 0 && !scn.bars && !scn.shown && !scn2.db && scn2.inV && scn2.ts === 1, { scn, scn2 });
  await p.evaluate(() => VH.game.vehicles.exitVehicle());
  await until((q) => q.state !== 'air', 120, 0.5);

  // ------------------------------------------------------------ the Talon's ejection seat (JUMP2-BUILD, PARA.md point 13)
  // The vehicle key high up in the jet: the canopy blows off and the seat fires him up out of the cockpit (props built
  // beforehand), the jet flying on beneath; at the top he kicks free of the seat and that is the slow-motion orbit; then
  // the freefall. No door beat, no standing on the jet. The props are gone a few seconds later.
  /** From a log of an ejection: the shots, out of the jet at once, the time scale before the top (1), the climb, how far
   * the jet had gone by the top, the orbit's arc, props in the scene, the camera's jumps, how long it played. */
  const ejectSum = (L) => {
    const s = sum(L);
    let arc = 0;
    let prevAz = null;
    let rise = 0;
    let y0 = null;
    let kickK = -1;
    let away = -1;
    let early = 1; // (the slowest time in the first 0.5 s)
    let props0 = 0;
    let vehicleFrames = 0;
    let ia = 0;
    for (let k = 0; k < L.length; k++) {
      const f = L[k];
      if (y0 === null) y0 = f.py;
      if (f.st === 'vehicle') vehicleFrames++;
      if (k < 30) early = Math.min(early, f.ts);
      if (k === 2) props0 = f.props;
      if (!f.ejDone && f.ejT >= 0) rise = Math.max(rise, f.py - y0);
      if (kickK < 0 && f.ejDone) {
        kickK = k;
        away = f.aDist;
      }
      if (f.shot === 'orbit' && !f.out && f.az !== null) {
        if (prevAz !== null) arc += Math.atan2(Math.sin(f.az - prevAz), Math.cos(f.az - prevAz));
        prevAz = f.az;
      }
      if (f.w > 0.01 && f.ia) ia++;
    }
    return {
      kind: L[0] ? L[0].kind : '', shots: s.shots, out0: L[0] ? L[0].st : '', vehicleFrames, early: +early.toFixed(2), lo: s.lo, rise: +rise.toFixed(1),
      kick: kickK < 0 ? -1 : +(kickK / 60).toFixed(2), away: +away.toFixed(1), arc: Math.round(Math.abs(arc) * 180 / Math.PI), props0, inAir: ia,
      jumps: s.jumps, jumpAt: s.jumpAt, worst: s.worst, maxTimeStep: s.maxTimeStep, real: s.real, wall: s.wall,
    };
  };
  const glassCut = () => p.evaluate(() => {
    const v = window.AIR;
    const gm = v && v.model && v.model.glassMesh;
    const cut = gm && VH.game.vehicles.entry.canopyOf(v);
    return !!(cut && gm.geometry === cut.stay);
  });
  await setCine('full', true);
  await bailFrom('talon', 700, 85, true);
  const ej0 = await p.evaluate(() => ({ props: VH.game.vehicles.eject.live(), c: VH.game.skyCine.c && VH.game.skyCine.c.kind, st: VH.game.player.state, drv: window.AIR.driver || null }));
  const cut0 = await glassCut();
  await play(5);
  let E = ejectSum(await takeLog());
  E.ts = await p.evaluate(() => VH.game.timeScale);
  E.after = await st();
  E.jet = await p.evaluate(() => ({ drv: window.AIR.driver || null, flying: !!window.AIR.flying, removed: !!window.AIR.removed, spd: +Math.hypot(window.AIR.vel.x, window.AIR.vel.z).toFixed(1) }));
  record('the key high up in the Talon: the ejection (no door beat): out of the jet at once, the canopy blown off (its glass without it) and the seat with him (2 props), the jet flying on pilotless',
    ej0.c === 'eject' && ej0.st === 'air' && ej0.props === 2 && cut0 && E.vehicleFrames === 0 && ej0.drv === null && E.jet.flying && E.jet.spd > 40, { ej0, cut0, jet: E.jet });
  record('the ejection film: the launch at normal speed (time 1 for its first half second), up 10 m+ on the seat, kicking free at the top (0.6–0.9 s) with the jet 20 m+ away, then slow motion (0.3) and an orbit of 180°+ as he falls; time never stepping; 3–4.2 s; then the normal freefall',
    E.kind === 'eject' && E.shots === 'launch > orbit' && E.early === 1 && E.rise >= 10 && E.kick >= 0.6 && E.kick <= 0.9 && E.away >= 20 && E.lo <= 0.32 && E.arc >= 180 &&
    E.maxTimeStep < 0.05 && E.real >= 3 && E.real <= 4.2 && E.ts === 1 && E.after.state === 'air' && E.after.free > 0.9 && !E.after.chute.open, E);
  record('the ejection film\'s camera: never inside the jet, no jumps (not even a cut after the first frame), never in a wall', E.inAir === 0 && E.jumps === 0 && E.wall === 0, E);
  await play(6);
  const ej1 = await p.evaluate(() => VH.game.vehicles.eject.live());
  record('the canopy and the seat are gone a few seconds later (nothing left in the scene)', ej1 === 0, { ej1 });
  await until((q) => q.state !== 'air', 120, 0.5);
  // Off: the ejection without the film (no slow motion, no bars), the same climb out of it.
  await setCine('off', true);
  await bailFrom('talon', 700, 85, true);
  await play(1.2);
  E = ejectSum(await takeLog());
  E.c = await cine();
  record('Off in the Talon: the ejection still happens (out at once, the props, the climb, kicking free), with no film and no slow motion', E.kind === '' && !E.c && E.vehicleFrames === 0 && E.props0 === 2 && E.rise >= 10 && E.kick > 0 && E.lo === 1, E);
  await until((q) => q.state !== 'air', 120, 0.5);
  // Short, and wanted (the quick one: normal speed); a key in the launch (out of the seat at once, the camera gliding back).
  await setCine('short', true);
  await bailFrom('talon', 700, 85, true);
  await play(4);
  E = ejectSum(await takeLog());
  record('Short in the Talon: the launch and a shorter orbit, about 2–3 s', E.kind === 'ejectShort' && E.shots === 'launch > orbit' && E.real >= 1.8 && E.real <= 3 && E.maxTimeStep < 0.05 && E.jumps === 0, E);
  await until((q) => q.state !== 'air', 120, 0.5);
  await setCine('full', true);
  await p.evaluate(() => { VH.game.police.level = 2; });
  await bailFrom('talon', 700, 85, true);
  await play(3);
  E = ejectSum(await takeLog());
  await p.evaluate(() => VH.game.police.reset());
  record('wanted in the Talon: the quick ejection (the launch at normal speed), control back within 2.5 s', E.kind === 'ejectQuick' && E.early === 1 && E.real > 0 && E.real <= 2.5, E);
  await until((q) => q.state !== 'air', 120, 0.5);
  await bailFrom('talon', 700, 85, true);
  await play(0.3);
  await p.keyboard.press('KeyK');
  await play(0.4);
  const eks = await p.evaluate(() => { const ej = VH.game.player.parachute && VH.game.player.parachute.eject; return { done: !!(ej && ej.done), t: ej ? +ej.t.toFixed(2) : -1, out: VH.game.skyCine.c ? VH.game.skyCine.c.out >= 0 : null }; });
  await play(1);
  E = ejectSum(await takeLog());
  E.ts = await p.evaluate(() => VH.game.timeScale);
  record('a key in the launch: he kicks free of the seat at once (before the top), the camera glides back, time back to 1', eks.done && eks.t < 0.6 && eks.out !== false && !(await cine()) && E.ts === 1 && E.jumps === 0, { eks, E });
  await until((q) => q.state !== 'air', 120, 0.5);
  // A scene in the launch: the film stops, time 1, and the seat lets go of him (nothing held).
  await bailFrom('talon', 700, 85, true);
  await play(0.3);
  await p.evaluate(() => document.body.classList.add('cutscene'));
  await play(0.6);
  const esc = await p.evaluate(() => ({ c: !!VH.game.skyCine.c, ts: VH.game.timeScale, held: !!(VH.game.vehicles.eject.seat && VH.game.vehicles.eject.seat.held), bars: document.body.classList.contains('skycine') }));
  await p.evaluate(() => document.body.classList.remove('cutscene'));
  record('a scene in the launch ends the film cleanly (no film, time 1, no bars), and the seat lets him go at the top', !esc.c && esc.ts === 1 && !esc.held && !esc.bars, esc);
  await until((q) => q.state !== 'air', 120, 0.5);

  // ------------------------------------------------------------ JUMP2-CHECK's and JUMP2-REVIEW's findings, fixed (JUMP2-FIX)
  // The jet climbing, diving, banked or upside down as the key goes: the seat every time, fired out the way the cockpit
  // faces (never back through the jet), his own jet never hitting him, and the launch shot keeping him in the picture.
  /** The launch from a log: how far out of the jet along its up he was at the top, the most he came back in early on, how
   * far off the middle of the picture the launch shot let him go, the most its aim was off him, when he kicked free. */
  const launchSum = (L) => {
    let jup0 = null;
    let out = 0;
    let back = 0;
    let off = 0;
    let aim = 0;
    let kickK = -1;
    for (let k = 0; k < L.length; k++) {
      const f = L[k];
      if (f.ejT < 0) continue;
      if (jup0 === null) jup0 = f.jup;
      if (!f.ejDone) {
        const q = L[k - 1];
        if (q && q.ejT >= 0.14 && f.ejT <= 0.42) back = Math.max(back, q.jup - f.jup);
        out = f.jup - jup0;
        if (f.shot === 'launch' && f.w > 0.5) off = Math.max(off, f.offc);
        aim = Math.max(aim, Math.abs(f.aimErr));
      } else if (kickK < 0) kickK = k;
    }
    return { out: +out.toFixed(1), back: +back.toFixed(2), off: +off.toFixed(1), aim: +aim.toFixed(2), kick: kickK < 0 ? -1 : +(kickK / 60).toFixed(2) };
  };
  const hurt = () => p.evaluate(() => ({ hp: Math.round(VH.game.player.health), max: VH.game.player.maxHealth, st: VH.game.player.state }));
  await setCine('full', true);
  for (const [what, att, spd] of [['climbing at 12 m/s', { vy: 12 }, 85], ['pulled up 25°', { pitch: 25 }, 85], ['diving at 30 m/s', { vy: -30 }, 120]]) {
    await bailFrom('talon', 700, spd, true, att);
    const k0 = await cine();
    await play(1.2);
    const h = await hurt();
    L = await takeLog();
    E = Object.assign(ejectSum(L), launchSum(L));
    record('the Talon ' + what + ': the ejection seat and its film (not the old jump off the wing), up out of the jet 6 m+, unhurt by his own jet',
      k0 && k0.kind === 'eject' && E.props0 === 2 && E.vehicleFrames === 0 && E.out >= 6 && E.kick > 0 && h.st === 'air' && h.hp === h.max, { k0, E, h });
    await until((q) => q.state !== 'air', 120, 0.5);
  }
  for (const [what, att] of [['banked 90°', { roll: 90 }], ['upside down', { roll: 180 }], ['banked 45° and climbing', { roll: -45, pitch: 15 }]]) {
    await bailFrom('talon', 700, 85, true, att);
    await play(1.2);
    const h = await hurt();
    L = await takeLog();
    E = Object.assign(ejectSum(L), launchSum(L));
    record('the Talon ' + what + ': the seat fires out the way the cockpit faces (10 m+, never back into the jet), the launch shot keeps him within 15° of the middle, never inside the jet',
      E.kind === 'eject' && E.out >= 10 && E.back <= 0.05 && E.off <= 15 && E.inAir === 0 && E.jumps === 0 && h.hp === h.max, { E, h });
    await until((q) => q.state !== 'air', 120, 0.5);
  }
  // Low over the ground in a dive (no room for the film): the seat still, at once, with no film.
  await bailFrom('talon', 40, 85, true, { vy: -8 });
  await play(1);
  L = await takeLog();
  E = ejectSum(L);
  const lowE = { c: await cine(), h: await hurt() };
  record('the Talon low (40 m, sinking): the ejection without its film, never the old jump off the wing', E.props0 === 2 && E.vehicleFrames === 0 && !lowE.c && E.rise >= 8 && lowE.h.st !== 'dead', { E, lowE });
  await until((q) => q.state !== 'air', 120, 0.5);
  // A skip in the launch (or a knock): out of the seat, not carried on up by its motor for another 20 m.
  await bailFrom('talon', 700, 85, true);
  await play(0.3);
  await p.keyboard.press('KeyK');
  await play(2);
  L = await takeLog();
  {
    const ks = L.findIndex((f) => f.ejDone);
    const y0 = ks >= 0 ? L[ks].py : 0;
    const apex = ks >= 0 ? Math.max(...L.slice(ks).map((f) => f.py)) : 99;
    const canopy = L.some((f) => f.open);
    record('a skip in the launch: free of the seat at once and rising no more than 3 m after it (was 21 m)', ks >= 0 && apex - y0 <= 3, { kick: ks / 60, rise: +(apex - y0).toFixed(1), canopy });
  }
  await until((q) => q.state !== 'air', 120, 0.5);
  // The launch shot's aim at a lower frame rate (JUMP2-REVIEW 1: the spring blew up below 54 fps): 45 fps, then 60 fps
  // dropping every fourth frame. Its aim stays within a metre or so of him, and he stays in the middle of the picture.
  for (const [what, steps] of [['at 45 fps', [1 / 45]], ['at 60 fps dropping one frame in four', [1 / 60, 1 / 60, 1 / 60, 1 / 30]], ['at 50 fps dropping one in three', [1 / 50, 1 / 50, 1 / 25]]]) {
    await bailFrom('talon', 700, 85, true);
    await p.evaluate((steps) => { let t = 0; let i = 0; while (t < 1.1) { const d = steps[i++ % steps.length]; PLAY(d, d); t += d; } }, steps);
    L = await takeLog();
    E = launchSum(L);
    record('the launch shot ' + what + ': its aim steady on him (within 2.5 m) and him within 18° of the middle', E.aim <= 2.5 && E.off <= 18 && E.kick > 0, E);
    await play(3);
    await until((q) => q.state !== 'air', 120, 0.5);
  }
  // The view turned round past half a turn during the orbit (JUMP2-REVIEW 2: the camera snapped across him).
  await bailFrom('sparrow', 700, 0, true);
  await play(0.9);
  await takeLog();
  await p.evaluate(() => { for (let i = 0; i < 80; i++) { VH.game.cameraRig.yaw += 3.4 / 60; PLAY(1 / 60); } });
  L = await takeLog();
  S = sum(L);
  record('the view swung round 270° by the stick during the orbit: the orbit follows it round, never snapping across him', S.jumps === 0 && S.worst <= 0.6 && L.some((f) => f.shot === 'orbit'), S);
  await play(3);
  await until((q) => q.state !== 'air', 120, 0.5);

  // ------------------------------------------------------------ DOOR-CHECK's and DOOR-REVIEW's findings, fixed (DOOR-FIX)
  // Aboard an aircraft put up at (x, z, y) heading yaw at speed (o), no key pressed yet.
  const aboardAt = async (type, o) => {
    await p.evaluate(({ q, type }) => {
      const g = VH.game;
      const pl = g.player;
      T.release();
      if (pl.state === 'dead') pl.respawn();
      if (pl.parachute) pl._endSky();
      pl.health = pl.maxHealth;
      pl._sinceDamage = 99;
      if (window.AIR && !window.AIR.removed && window.AIR !== pl.vehicle) g.vehicles.remove(window.AIR);
      pl.teleport(q.x + 2.3, q.z, Math.PI / 2);
      window.AIR = g.vehicles.spawn(type, q.x + 4.6, q.z, 0, { y: g.world.physics.groundHeight(q.x + 4.6, q.z, pl.pos.y + 3) });
      window.AIR_UP = false;
      const t = g.vehicles.findEnterable(pl.pos.x, pl.pos.z, 8);
      if (t) g.vehicles.beginEnter(t);
    }, { q: spot, type });
    await adv(3);
    await p.evaluate((o) => {
      const g = VH.game;
      const v = g.player.vehicle;
      if (!v) throw new Error('not aboard');
      v.place(o.x, o.z, o.yaw, o.y);
      v.flying = true;
      if (v.kind === 'heli') v.rotorRpm = 1;
      else v.throttle = 0.8;
      v.vel.set(Math.sin(o.yaw) * o.speed, 0, Math.cos(o.yaw) * o.speed);
      if (v.q) v.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), o.yaw);
      g.player.pos.copy(v.pos);
      g.cameraRig.yaw = o.yaw;
    }, o);
    await play(2 / 60);
  };
  // A tower near the spot (95 m+ tall), and where to fly at it from, `d` m short of its face.
  const tall = await p.evaluate((q) => {
    const ph = VH.game.world.physics;
    let best = null;
    ph.query(q.x - 1200, q.z - 1200, q.x + 1200, q.z + 1200, (c) => {
      if (!(c.flags & VH.COLLIDE.SOLID) || c.hx < 5 || c.hz < 5 || !(c.maxY > 0)) return;
      const base = ph.terrain(c.cx, c.cz);
      if (c.maxY - base < 100) return;
      const d = Math.hypot(c.cx - q.x, c.cz - q.z);
      if (!best || d < best.d) best = { x: c.cx, z: c.cz, top: c.maxY, base, d, r: Math.hypot(c.hx, c.hz) };
    });
    return best;
  }, spot);
  // (Out low over the ground, he must open it as soon as he can, as a player would.)
  const pullChute = async (sec) => {
    for (let t = 0; t < sec; t += 0.2) {
      await play(0.2);
      await p.evaluate(() => {
        const pl = VH.game.player;
        if (pl.state === 'air' && pl.parachute && !pl.parachute.open && !VH.game.skyCine.c) T.press('parachute');
      });
    }
  };
  const at = (d) => {
    // (From the spot's side of it, toward its middle: its corner within r, so from r + d out.)
    const l = Math.hypot(spot.x - tall.x, spot.z - tall.z) || 1;
    const ux = (spot.x - tall.x) / l;
    const uz = (spot.z - tall.z) / l;
    return { x: tall.x + ux * (tall.r + d), z: tall.z + uz * (tall.r + d), yaw: Math.atan2(-ux, -uz), y: tall.base + 90, speed: 45 };
  };
  if (tall) {
    // F with a tower 55 m ahead (DOOR-CHECK 1: the Full beat held its course into it and he died in his seat; JUMP2-BUILD:
    // the beat is 0.8 s now, so the tower is nearer, inside its 1.6 s look ahead).
    await aboardAt('skylark', at(55));
    await p.evaluate(() => T.press('vehicle'));
    await play(2 / 60);
    const cr0 = await p.evaluate(() => ({ c: VH.game.skyCine.c ? VH.game.skyCine.c.kind : null, db: !!VH.game.player.doorBeat, st: VH.game.player.state }));
    await pullChute(6);
    const cr1 = await p.evaluate(() => ({ st: VH.game.player.state, hp: Math.round(VH.game.player.health), wrecked: !!window.AIR.wrecked }));
    record('F with a tower ahead: no door beat holding course into it (out at once, as with the setting Off), and he lives', !cr0.db && cr0.st === 'air' && cr1.st !== 'dead' && cr1.hp > 0, { tall, cr0, cr1 });
    await until((q) => q.state !== 'air', 120, 0.5);
    // Clear when it starts, then turned at it 30 m off mid-beat (a turn, a drift: in its way before he would be out): he
    // leaps at once.
    await aboardAt('skylark', at(400));
    await p.evaluate(() => T.press('vehicle'));
    await play(0.3);
    const ib0 = await p.evaluate(() => ({ c: VH.game.skyCine.c ? VH.game.skyCine.c.kind : null, db: !!VH.game.player.doorBeat }));
    await p.evaluate((o) => {
      const v = window.AIR;
      v.place(o.x, o.z, o.yaw, o.y);
      v.vel.set(Math.sin(o.yaw) * o.speed, 0, Math.cos(o.yaw) * o.speed);
      if (v.q) v.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), o.yaw);
      if (VH.game.player.doorBeat) VH.game.player.doorBeat.heading = o.yaw;
    }, at(30));
    await play(0.2);
    const ib1 = await p.evaluate(() => ({ st: VH.game.player.state, db: !!VH.game.player.doorBeat }));
    await pullChute(6);
    const ib2 = await p.evaluate(() => ({ st: VH.game.player.state, hp: Math.round(VH.game.player.health) }));
    record('a tower coming up mid-beat: he leaps at once and lives', ib0.db && ib1.st === 'air' && !ib1.db && ib2.st !== 'dead' && ib2.hp > 0, { ib0, ib1, ib2 });
    await until((q) => q.state !== 'air', 120, 0.5);
  } else record('F with a tower ahead (no tower near the spot to try it on)', false, { tall });

  // ------------------------------------------------------------ JUMP2-RECHECK's findings, fixed (JUMP2-FIX2)
  // A low jump toward a roof (JUMP2-RECHECK 1: the 45 m test was made only straight under the aircraft at the key, the beat
  // carried him on 17 m and he came down on a 30 m roof he never saw, where v3.2.0 lived): F at 49 m in a Skylark flying at
  // a roof 25-40 m high: judged by the roof (no door beat: out at once), and with the key as soon as it can be he lives.
  const roof = await p.evaluate((q) => {
    const ph = VH.game.world.physics;
    let best = null;
    ph.query(q.x - 400, q.z - 400, q.x + 400, q.z + 400, (c) => {
      if (!(c.flags & VH.COLLIDE.SOLID) || c.hx < 6 || c.hz < 6 || !(c.maxY > 0)) return;
      const base = ph.terrain(c.cx, c.cz);
      const top = ph.groundHeight(c.cx, c.cz, base + 60) - base;
      if (top < 25 || top > 40) return;
      const d = Math.hypot(c.cx - q.x, c.cz - q.z);
      if (!best || d < best.d) best = { x: c.cx, z: c.cz, top, base, d, r: Math.hypot(c.hx, c.hz) };
    });
    return best;
  }, spot);
  if (roof) {
    // (From 20 m short of its corner on the spot's side, flying at its middle, with whatever lies under the way there.)
    const l = Math.hypot(spot.x - roof.x, spot.z - roof.z) || 1;
    const ux = (spot.x - roof.x) / l;
    const uz = (spot.z - roof.z) / l;
    const o = { x: roof.x + ux * (roof.r + 20), z: roof.z + uz * (roof.r + 20), yaw: Math.atan2(-ux, -uz), speed: 40 };
    o.y = (await p.evaluate((o) => VH.game.world.physics.groundHeight(o.x, o.z, 200), o)) + 49;
    await setCine('full', true);
    await aboardAt('skylark', o);
    await p.evaluate(() => T.press('vehicle'));
    await play(2 / 60);
    const lr0 = await p.evaluate(() => ({ db: !!VH.game.player.doorBeat, c: VH.game.skyCine.c ? VH.game.skyCine.c.kind : null, st: VH.game.player.state }));
    await pullChute(8);
    await until((q) => q.state !== 'air', 60, 0.5);
    const lr1 = await hurt();
    record('F at 49 m flying at a 25-40 m roof: judged by the roof (no door beat, out at once) and, with the key as soon as he can, he lives',
      !lr0.db && lr0.st === 'air' && lr1.st !== 'dead' && lr1.hp > 0, { roof, o, lr0, lr1 });
    // The same from 75 m (over the roof by 35-50 m): if it plays at all, the film hands back the keys while he is still
    // well over the roof he is drifting onto (its look ahead along his way), and he lives.
    o.y += 26;
    await aboardAt('skylark', o);
    await p.evaluate(() => T.press('vehicle'));
    await play(2 / 60);
    const hr0 = await p.evaluate(() => ({ db: !!VH.game.player.doorBeat, c: VH.game.skyCine.c ? VH.game.skyCine.c.kind : null }));
    let keysAt = null;
    for (let t = 0; t < 8 && !keysAt; t += 0.05) {
      await play(0.05);
      keysAt = await p.evaluate((r) => {
        const pl = VH.game.player;
        if (pl.state !== 'air' || pl.skyHold) return null; // (the keys his again: the film gliding out, or over)
        const ph = VH.game.world.physics;
        let over = 1e9;
        for (let d = 0; d <= 12; d += 2) over = Math.min(over, pl.pos.y - ph.groundHeight(pl.pos.x + (pl.vel.x / (Math.hypot(pl.vel.x, pl.vel.z) || 1)) * d, pl.pos.z + (pl.vel.z / (Math.hypot(pl.vel.x, pl.vel.z) || 1)) * d, pl.pos.y));
        return { over: +over.toFixed(1), y: +pl.pos.y.toFixed(1) };
      }, roof);
    }
    await pullChute(8);
    await until((q) => q.state !== 'air', 60, 0.5);
    const hr1 = await hurt();
    record('F at 75 m flying at that roof: the keys back with 18 m+ to go over whatever is under his way, and he lives', keysAt && keysAt.over >= 18 && hr1.st !== 'dead' && hr1.hp > 0, { hr0, keysAt, hr1 });
  } else record('a low jump at a roof (no 25-40 m roof near the spot to try it on)', false, { roof });
  // The parachute key while he rides the seat with no film holding the keys (JUMP2-RECHECK 2: it was thrown away and he
  // died where v3.2.0 opened): Off at 49 m, and on Full at 44 m (too low for the film): the canopy opens as he kicks free.
  for (const [what, mode, h] of [['Off, 49 m', 'off', 49], ['Full, 44 m (no film)', 'full', 44]]) {
    await setCine(mode, true);
    await bailFrom('talon', h, 85, true);
    await play(0.3);
    const sk0 = await p.evaluate(() => { const c = VH.game.player.parachute; return { riding: !!(c && c.eject && !c.eject.done), film: !!VH.game.skyCine.c }; });
    await p.evaluate(() => T.press('parachute'));
    await play(0.7);
    const sk1 = await p.evaluate(() => { const c = VH.game.player.parachute; return { kicked: !!(c && c.eject && c.eject.done), open: !!(c && c.open), opens: c ? c.opens : -1 }; });
    await until((q) => q.state !== 'air', 60, 0.5);
    const sk2 = await hurt();
    record('the parachute key while riding the seat (' + what + '): kept, the canopy opens as he kicks free, and he lives',
      sk0.riding && !sk0.film && sk1.kicked && sk1.open && sk1.opens === 1 && sk2.st !== 'dead' && sk2.hp > 0, { sk0, sk1, sk2 });
  }
  await setCine('full', true);
  // Banked 90° either way (JUMP2-RECHECK 3: the launch shot sat high over the jet, at 0.97 of its distance up, and the
  // orbit began from 0.95: a 0.47 m pop in one frame): the orbit starts exactly where the launch shot left the camera.
  for (const roll of [90, -90]) {
    await bailFrom('talon', 700, 85, true, { roll });
    await play(1.4);
    L = await takeLog();
    const k = L.findIndex((f, i) => i > 0 && f.shot === 'orbit' && L[i - 1].shot === 'launch');
    let pop = 99;
    if (k > 0) {
      pop = 0;
      for (let i = Math.max(1, k - 2); i <= Math.min(L.length - 1, k + 2); i++) pop = Math.max(pop, Math.hypot(L[i].rx - L[i - 1].rx, L[i].ry - L[i - 1].ry, L[i].rz - L[i - 1].rz));
    }
    const up = k > 0 ? +(L[k - 1].ry / Math.hypot(L[k - 1].rx, L[k - 1].ry, L[k - 1].rz)).toFixed(3) : null;
    record('the Talon banked ' + roll + '°: the launch shot hands over to the orbit with no pop (under 0.1 m a frame round it)', k > 0 && pop < 0.1, { at: k / 60, pop: +pop.toFixed(3), up });
    await play(3);
    await until((q) => q.state !== 'air', 120, 0.5);
  }
  // The airliner (JUMP2-RECHECK 4: the camera pulled in at 35 m/s in one frame and its aim flicked as the wing root and the
  // gear swept past; and he himself went through the wing, put out by its middle 15 m behind the door he was drawn from):
  // out beside the front door, never inside the wing (its model's own sections), the camera never inside the airliner,
  // no step in the camera (round him) over 0.3 m a frame and no turn of its aim over 4° a frame (at 60 and 90 m/s).
  for (const speed of [60, 90]) {
    await bailFrom('albatross', 600, speed, true);
    const al = await p.evaluate(() => {
      const g = VH.game;
      const pl = g.player;
      const v = window.AIR;
      const W = VH.AircraftDefs.albatross.wing.sections;
      const cam = g.renderer.camera;
      const r = g.renderer.render;
      g.renderer.render = () => {};
      const J = new THREE.Vector3();
      const q = new THREE.Vector3();
      const fw = new THREE.Vector3();
      const pf = new THREE.Vector3();
      const pr = new THREE.Vector3();
      let jayIn = 0, camIn = 0, step = 0, aim = 0, startZ = null, n = 0, orbit = 0, lastI = -1;
      try {
        for (let i = 0; i < 240; i++) {
          const wasAboard = !!pl.doorBeat;
          g._update(1 / 60);
          const sc = g.skyCine;
          if (wasAboard && !pl.doorBeat && startZ === null) startZ = +(v.worldToLocal(pl.pos.x, pl.pos.z, {}).z - v.doorZ).toFixed(2);
          if (!sc.c || v.removed) { pr.set(NaN, 0, 0); continue; }
          if (sc.c.cur && sc.c.cur.id === 'orbit') orbit++;
          pl.model.root.updateMatrixWorld(true);
          for (const k in pl.model.joints) {
            q.setFromMatrixPosition(pl.model.joints[k].matrixWorld);
            const l = v.worldToLocal(q.x, q.z, {});
            const ly = q.y - v.renderPos.y;
            const ax = Math.abs(l.x);
            if (ax < W[0].x || ax > W[W.length - 1].x) continue;
            let s = 0;
            while (s < W.length - 2 && ax > W[s + 1].x) s++;
            const f = (ax - W[s].x) / (W[s + 1].x - W[s].x);
            const le = W[s].z + (W[s + 1].z - W[s].z) * f;
            const ch = W[s].c + (W[s + 1].c - W[s].c) * f;
            const wy = W[s].y + (W[s + 1].y - W[s].y) * f;
            const th = (ch * (W[s].t + (W[s + 1].t - W[s].t) * f)) / 2;
            if (l.z < le && l.z > le - ch && Math.abs(ly - wy) < th) { jayIn++; break; }
          }
          if (sc.w > 0.01 && sc._inAircraftAt(cam.position, v, 0, 0, 0)) camIn++;
          sc._focus(J);
          fw.set(0, 0, -1).applyQuaternion(cam.quaternion);
          const rel = q.subVectors(cam.position, J);
          // (Not across a cut between the door's two shots; the orbit carries straight on from the last.)
          if (pr.x === pr.x && !(sc.c.i !== lastI && sc.c.cur.id !== 'orbit')) {
            step = Math.max(step, rel.distanceTo(pr));
            aim = Math.max(aim, (Math.acos(Math.max(-1, Math.min(1, fw.dot(pf)))) * 180) / Math.PI);
          }
          lastI = sc.c.i;
          pr.copy(rel);
          pf.copy(fw);
          n++;
        }
      } finally { g.renderer.render = r; }
      return { jayIn, camIn, step: +step.toFixed(3), aim: +aim.toFixed(2), startZ, n, orbit };
    });
    record('out of the airliner at ' + speed + ' m/s: out beside its door, never through its wing, the camera never inside it, no step over 0.3 m or turn over 4° a frame',
      al.orbit > 30 && al.jayIn === 0 && al.camIn === 0 && al.step <= 0.3 && al.aim <= 4 && al.startZ !== null && Math.abs(al.startZ) < 2, al);
    await play(2);
    await until((q) => q.state !== 'air', 120, 0.5);
  }
  // The pause key mid-door (DOOR-CHECK 3): the menu over him still aboard, the beat carrying on afterwards.
  await bailFrom('sparrow', 600, 0, true);
  await play(0.6);
  await p.keyboard.press('Escape');
  await play(2 / 60);
  const pz = await p.evaluate(() => ({ gs: VH.game.state, st: VH.game.player.state, db: !!VH.game.player.doorBeat }));
  await p.evaluate(() => VH.game.resume());
  await play(0.4);
  const pz2 = await p.evaluate(() => ({ gs: VH.game.state, st: VH.game.player.state, db: VH.game.player.doorBeat ? +VH.game.player.doorBeat.t.toFixed(2) : -1 }));
  record('the pause key mid-door: paused with him still aboard (not thrown out under the menu), the beat carries on after', pz.gs === 'paused' && pz.st === 'vehicle' && pz.db && pz2.gs === 'playing' && (pz2.st === 'air' || pz2.db > 0.6), { pz, pz2 });
  await play(2.5); // (out of the door by now)
  await until((q) => q.state !== 'air', 120, 0.5);
  // The key mashed (DOOR-CHECK 9): out on the second press, never back into the hovering helicopter.
  await bailFrom('sparrow', 600, 0, true);
  for (let i = 0; i < 8; i++) {
    await play(0.1);
    await p.evaluate(() => T.press('vehicle'));
  }
  await play(1.5);
  const mash = await p.evaluate(() => ({ st: VH.game.player.state, inV: VH.game.player.inVehicle, entering: !!VH.game.vehicles.entering }));
  record('the vehicle key mashed through the beat: out, and never back into the hovering helicopter in mid-air', mash.st === 'air' && !mash.inV && !mash.entering, mash);
  await until((q) => q.state !== 'air', 120, 0.5);
  // Its guns while he is at the door (DOOR-REVIEW 1): quiet, with fire held from before the key. (The Warden: the Talon has
  // a seat now, and no door beat.)
  await aboardAt('warden', { x: spot.x, z: spot.z, yaw: 0, y: 600, speed: 20 });
  await p.evaluate(() => {
    const v = window.AIR;
    window.FIRED = 0;
    const f = v.fireWeapon.bind(v);
    v.fireWeapon = (c, inp, held, pressed, dt) => {
      if (held || pressed) window.FIRED++;
      return f(c, inp, held, pressed, dt);
    };
    T.hold('fire');
  });
  await play(0.2);
  const g0 = await p.evaluate(() => window.FIRED);
  await p.evaluate(() => T.press('vehicle'));
  await play(0.6);
  const g1 = await p.evaluate(() => ({ fired: window.FIRED, db: !!VH.game.player.doorBeat }));
  // (Its burst before the key brings the police, who would arrest him as he lands: nobody wanted for what follows.)
  const wantedAfterGuns = await p.evaluate(() => { T.release('fire'); const lv = VH.game.police.level; VH.game.police.reset(); return lv; });
  record('the gunship\'s guns are quiet while he is at the door (fire held from before the key)', g0 > 0 && g1.db && g1.fired === g0, { before: g0, g1 });
  await play(2); // (out of the door by now)
  await until((q) => q.state !== 'air', 120, 0.5);
  await p.evaluate(() => VH.game.police.reset());
  console.log('  (police level after the gunship\'s burst: ' + wantedAfterGuns + ', reset; arresting: ' + (await p.evaluate(() => !!VH.game._arresting)) + ')');

  // ------------------------------------------------------------ PARA-CHECK's findings, fixed (PARA-FIX)
  // The jump's close shots out of a hovering helicopter (every set): never in his body (PARA-CHECK: 0.2–0.4 m).
  const sets = [];
  for (const set of [0, 1, 2]) {
    await p.evaluate((set) => { VH.game.skyCine.set = set; }, set);
    await bailFrom('sparrow', 600, 0);
    await play(4);
    L = await takeLog();
    let near = 99;
    for (const f of L) if (f.kind && f.w > 0.5) near = Math.min(near, f.body);
    S = sum(L);
    sets.push({ set, near: +near.toFixed(2), jumps: S.jumps, worst: S.worst, inAir: S.inAir });
    await until((q) => q.state !== 'air', 120, 0.5);
  }
  record('out of a hovering helicopter the jump\'s close shots keep clear of his body (over 1 m from every joint, all three sets; no jumps, never in it)',
    sets.every((q) => q.near > 1 && q.jumps === 0 && q.inAir === 0), sets);
  // The helicopter left in the air drifts off: an early opening is never under it.
  await setCine('off', true);
  await bailFrom('sparrow', 500, 0);
  await play(1);
  await p.evaluate(() => T.press('parachute'));
  // (Each frame for 10 s: the canopy where it is drawn, and Jay, never inside the helicopter, which is off to one side.)
  const heli = await p.evaluate(() => {
    const g = VH.game;
    const pl = g.player;
    const v = window.AIR;
    const sc = g.skyCine;
    const V = new THREE.Vector3();
    const r = g.renderer.render;
    g.renderer.render = () => {};
    let inside = 0;
    let at3 = -1;
    try {
      for (let i = 0; i < 600; i++) {
        g._update(1 / 60);
        if (!v || v.removed || pl.state !== 'air') break;
        if (i === 120) at3 = Math.hypot(v.pos.x - pl.pos.x, v.pos.z - pl.pos.z);
        let hit = sc._inAircraftAt(V.set(pl.pos.x, pl.pos.y + 1, pl.pos.z), v, 0, 0, 0);
        const ch = pl._sky.chute;
        if (pl._chute.visible && ch.stream > 0.5) {
          for (const sx of [-1, -0.5, 0, 0.5, 1]) {
            if ((ch.inflate - (Math.abs(sx) * 0.36 + 0.03)) / 0.58 < 0.6) continue; // (not out there yet)
            V.set(sx * 3.45, 5.25 - Math.abs(sx) * 0.88, 0).applyMatrix4(pl._chute.mesh.matrix);
            if (sc._inAircraftAt(V, v, 0, 0, 0)) hit = true;
          }
        }
        if (hit) inside++;
      }
    } finally {
      g.renderer.render = r;
    }
    return { inside, sideways3s: +at3.toFixed(1) };
  });
  record('the helicopter he jumped out of drifts away: opened a second out, it never comes through him or his canopy', heli.inside === 0 && heli.sideways3s > 9, heli);
  await until((q) => q.state !== 'air', 120, 0.5);
  // Opened again before it has gone back into the pack: it carries on from where it was (no pop), no cinematic.
  await setCine('full', true);
  await bailFrom('sparrow', 900, 0);
  await play(4.5);
  await p.evaluate(() => T.press('parachute'));
  await play(4.5);
  await p.evaluate(() => T.press('parachute'));
  await play(0.42); // (PARA-CHECK's moment: the bag still half out; a press sooner is inside the key's 0.35 s rest)
  await takeLog();
  await p.evaluate(() => T.press('parachute'));
  await play(1.5);
  L = await takeLog();
  let pop = 0;
  for (let k = 1; k < L.length; k++) if (L[k].open) for (let q = 0; q < 3; q++) pop = Math.max(pop, L[k - 1].vis[q] - L[k].vis[q]);
  for (let k = 1; k < L.length; k++) if (L[k].open && L[k - 1].open) pop = Math.max(pop, L[k - 1].infl - L[k].infl);
  record('opened again before it has packed away: it fills from where it was (nothing drops back into the pack), and no cinematic for that',
    L.length && L[0].vis[1] > 0.05 && L.some((f) => f.open) && pop < 0.03 && L.every((f) => !f.kind), { at: L.length ? L[0].vis.map((v) => +v.toFixed(2)) : null, pop: +pop.toFixed(3), cine: [...new Set(L.map((f) => f.kind))] });
  // Key spam: an opening skipped, then shut and opened again: no new cinematic straight away (no cut after cut).
  await p.evaluate(() => T.press('parachute'));
  await play(2);
  await p.evaluate(() => T.press('parachute'));
  await play(0.3);
  const sp0 = await cine();
  await p.keyboard.press('Space');
  await play(0.7);
  await p.evaluate(() => T.press('parachute'));
  await play(1);
  await takeLog();
  await p.evaluate(() => T.press('parachute'));
  await play(1);
  L = await takeLog();
  record('the key again and again: an opening skipped, the canopy shut and opened again plays no new cinematic for a few seconds', sp0 && sp0.kind === 'openAgain' && L.some((f) => f.open) && L.every((f) => !f.kind), { sp0, cine: [...new Set(L.map((f) => f.kind))] });
  await until((q) => q.state !== 'air', 120, 0.5);
  // A blast beside him in freefall and under the canopy: knocked about, hurt, and the skydive goes on (the canopy stays).
  await setCine('off', true);
  await bailFrom('sparrow', 700, 0);
  await play(3);
  const blast = () => p.evaluate(() => { const pl = VH.game.player; VH.game.combat.blastDamage(pl.pos.x + 2, pl.pos.y + 0.9, pl.pos.z, 6, 30, 'npc'); });
  const k0 = await st();
  await blast();
  await play(1);
  const k1 = await st();
  await p.evaluate(() => T.press('parachute'));
  await play(3);
  await blast();
  await play(1);
  const k2 = await st();
  s = await until((q) => q.state !== 'air', 120, 0.5);
  record('a blast beside him in the sky: hurt and knocked about, but the skydive goes on (falling free, then the canopy kept open) and he lands it',
    k1.state === 'air' && k1.chute && k1.vy < -30 && k1.hp < k0.hp && k2.state === 'air' && k2.chute && k2.chute.open && k2.canopy && s.state === 'ground' && s.hp > 40, { k0, k1, k2, s });
  // No aiming in freefall (both arms fly him); under the canopy he can.
  await p.evaluate(() => { const c = VH.game.combat; c.giveWeapon('pistol', 60, true); c.select('pistol'); });
  await bailFrom('sparrow', 700, 0);
  await play(2);
  await p.evaluate(() => T.hold('aim'));
  await play(0.4);
  const aimFree = await p.evaluate(() => VH.game.player.aiming);
  await p.evaluate(() => T.release());
  await p.evaluate(() => T.press('parachute'));
  await play(3);
  await p.evaluate(() => T.hold('aim'));
  await play(0.4);
  const aimCanopy = await p.evaluate(() => VH.game.player.aiming);
  await p.evaluate(() => { T.release(); VH.game.combat.select('fists'); });
  record('no aiming in freefall; under the canopy he can', !aimFree && aimCanopy, { aimFree, aimCanopy });
  await until((q) => q.state !== 'air', 120, 0.5);
  // A scene that starts in freefall: not held in the air; the canopy opens itself and he comes down gently.
  await bailFrom('sparrow', 600, 0);
  await play(2.5);
  await p.evaluate(() => { const g = VH.game; g.player.frozen = true; g.frozenControls = true; document.body.classList.add('cutscene'); });
  await play(3);
  const sc1 = await st();
  s = await until((q) => q.state !== 'air', 120, 0.5);
  await p.evaluate(() => { const g = VH.game; g.player.frozen = false; g.frozenControls = false; document.body.classList.remove('cutscene'); });
  record('a scene in a skydive: not held in the air: the canopy opens itself and he lands softly', sc1.state === 'air' && sc1.chute && sc1.chute.open && sc1.vy < -4 && s.state === 'ground' && s.hp >= 90, { sc1, s });
  // Opened beside a tall tower's face: the canopy is solid, it slides him off rather than into the building.
  const tower = { x: -36.25, z: -460, roof: 234.5 }; // (a 234 m tower's east face, PARA-CHECK)
  await p.evaluate((q) => {
    const g = VH.game;
    const pl = g.player;
    if (pl.state === 'dead') pl.respawn();
    pl.health = pl.maxHealth;
    pl.chutePack = true;
    pl.teleport(q.x + 1.8, q.z, Math.PI / 2, q.roof + 60);
    pl.pos.y = q.roof + 30;
    pl.prevPos.copy(pl.pos);
    pl.vel.set(0, 0, 0);
    pl.state = 'air';
    pl.grounded = false;
    pl._fallStartY = pl.pos.y;
    g.cameraRig.yaw = Math.PI / 2;
  }, tower);
  await play(1.6);
  await p.evaluate(() => T.press('parachute'));
  await play(1.4);
  const wallIn = await p.evaluate(() => {
    const pl = VH.game.player;
    const ph = VH.game.physics;
    const V = new THREE.Vector3();
    let n = 0;
    for (const [lx, ly] of [[-3.45, 4.37], [0, 5.25], [3.45, 4.37]]) {
      V.set(lx, ly, 0).applyMatrix4(pl._chute.mesh.matrix);
      if (ph.overlaps(V.x, V.z, 0.3, V.y - 0.3, V.y + 0.3)) n++;
    }
    return { n, x: +pl.pos.x.toFixed(1), shown: pl._chute.visible };
  });
  record('opened right beside a tower: the canopy keeps him off its face (none of it inside the building once open)', wallIn.shown && wallIn.n === 0 && wallIn.x > tower.x + 3, wallIn);
  await until((q) => q.state !== 'air', 120, 0.5);
  await setCine('full', true);

  // ------------------------------------------------------------ PARA-RECHECK's and PARA-REVIEW's findings, fixed (PARA-FIX2)
  await setCine('off', true);
  // Nobody at the keys in freefall (online the game runs on behind the pause menu, the map, the phone and the chat):
  // the canopy opens itself low down, so he lands (PARA-REVIEW: he hit the ground at 53 m/s).
  const away = {};
  for (const how of ['held', 'chat']) {
    await dropAt(spot.x, spot.z, 420, true);
    await adv(0.5);
    await p.evaluate((how) => { const i = VH.game.input; T.release(); if (how === 'held') i.held = true; else i.enabled = false; }, how);
    let opened = null;
    let q = await st();
    for (let t = 0; t < 90 && q.state === 'air'; t += 0.1) {
      await adv(0.1);
      q = await st();
      if (!opened && q.chute && q.chute.open) opened = { agl: q.agl, vy: q.vy };
    }
    await p.evaluate(() => { const i = VH.game.input; i.held = false; i.enabled = true; });
    away[how] = { opened, landed: q.state, hp: q.hp };
  }
  record('nobody at the keys in freefall (behind a menu online, or typing in the chat): the canopy opens itself low down and he lands unhurt',
    ['held', 'chat'].every((k) => away[k].opened && away[k].opened.agl < 200 && away[k].landed === 'ground' && away[k].hp >= 90), away);
  // A flared landing's run-out ends with a scene, a teleport or a knock (PARA-REVIEW: he jogged on by himself later).
  const runOut = await p.evaluate(() => {
    const g = VH.game;
    const pl = g.player;
    if (pl.state === 'dead') pl.respawn();
    const out = {};
    pl._runOut = 0.9;
    pl.frozen = true;
    g.advance(0.05);
    out.frozen = +(pl._runOut || 0).toFixed(2);
    pl.frozen = false;
    pl._runOut = 0.9;
    pl.teleport(pl.pos.x + 3, pl.pos.z, pl.heading, pl.pos.y);
    out.teleport = +(pl._runOut || 0).toFixed(2);
    pl._runOut = 0.9;
    pl.knock(1, 'blast');
    g.advance(0.05);
    out.knock = +(pl._runOut || 0).toFixed(2);
    g.advance(3);
    return out;
  });
  record('a flared landing\'s run-out ends with a scene, a teleport or a knock', runOut.frozen === 0 && runOut.teleport === 0 && runOut.knock === 0, runOut);
  // The HUD names the key that works: with the parachute unbound the Jump key does it (PARA-REVIEW: it showed "—").
  await dropAt(spot.x, spot.z, 600, true);
  await adv(0.3);
  const keyLab = await p.evaluate(() => {
    const g = VH.game;
    const S = VH.settings;
    const lab = () => { g.input.lastDevice = 'keyboard'; g._update(1 / 60); return g.hud.skyKey.textContent; };
    const out = { normal: lab() };
    S.setBinding('parachute', 0, null);
    S.setBinding('parachute', 1, null);
    out.unbound = lab();
    S.setBinding('jump', 0, 'KeyJ');
    out.jumpOnJ = lab();
    S.resetBindings();
    out.reset = lab();
    return out;
  });
  record('the HUD\'s parachute key: the Jump key\'s when the parachute is unbound, and a key rebound mid-skydive shows at once',
    keyLab.normal === 'Space' && keyLab.unbound === 'Space' && keyLab.jumpOnJ === 'J' && keyLab.reset === 'Space', keyLab);
  await until((q) => q.state !== 'air', 120, 0.5);
  // Out of a helicopter hovering 15 m up: it settles down whole, and he gets back in (PARA-RECHECK: wrecked from 8 m).
  await bailFrom('sparrow', 15, 0);
  const settle = await p.evaluate(() => {
    const g = VH.game;
    const v = window.AIR;
    const r = g.renderer.render;
    g.renderer.render = () => {};
    let down = -1;
    try {
      for (let i = 0; i < 900 && down < 0; i++) {
        g._update(1 / 60);
        if (!v.flying) down = i / 60;
      }
    } finally {
      g.renderer.render = r;
    }
    return { down: +down.toFixed(2), hp: Math.round(v.health), wrecked: !!v.wrecked };
  });
  await until((q) => q.state !== 'air', 10, 0.2);
  await p.evaluate(() => { const g = VH.game; const v = window.AIR; const pl = g.player; pl.teleport(v.pos.x - 3.5, v.pos.z, 0, g.world.physics.groundHeight(v.pos.x - 3.5, v.pos.z, v.pos.y + 2)); T.press('vehicle'); });
  await adv(3);
  settle.backIn = await p.evaluate(() => VH.game.player.vehicle === window.AIR);
  record('out of a helicopter hovering 15 m up: it settles down whole and he gets back in', settle.down > 0 && !settle.wrecked && settle.hp > 800 && settle.backIn, settle);
  await p.evaluate(() => { const g = VH.game; if (g.player.inVehicle) g.vehicles.exitVehicle(); });
  await adv(1);
  // Bailed at 28 m/s, it eases off; flown into a tower, its burning wreck stops at the face and drops (PARA-RECHECK:
  // it flew on through two towers).
  await p.evaluate(() => {
    const g = VH.game;
    const pl = g.player;
    pl.health = pl.maxHealth;
    const x = -15, z = 68;
    const gy = g.world.physics.groundHeight(x, z, 5);
    if (window.AIR && !window.AIR.removed) g.vehicles.remove(window.AIR);
    const v = g.vehicles.spawn('sparrow', x, z, Math.PI / 2, { y: gy });
    pl.teleport(v.pos.x, v.pos.z, v.yaw, gy);
    g.vehicles.beginEnter({ v, side: 1, x: pl.pos.x, z: pl.pos.z });
    g.vehicles._finishEnter();
    v.pos.y = gy + 40; v.prevPos.copy(v.pos); v.flying = true; v.rotorRpm = 1;
    v.vel.set(28, 0, 0);
    g.cameraRig.yaw = Math.PI / 2;
    window.AIR = v;
  });
  await play(0.2);
  await p.evaluate(() => T.press('vehicle'));
  const wreck = await p.evaluate(() => {
    const g = VH.game;
    const v = window.AIR;
    const ph = g.world.physics;
    const pl = g.player;
    pl.maxHealth = pl.health = 1e6; // (he lives to see it)
    const r = g.renderer.render;
    g.renderer.render = () => {};
    let inWall = 0;
    let wreckedAt = null;
    try {
      for (let i = 0; i < 600; i++) {
        g._update(1 / 60);
        if (v.wrecked && !wreckedAt) wreckedAt = [v.pos.x, v.pos.y].map((a) => +a.toFixed(1));
        if (v.wrecked && ph.overlaps(v.pos.x, v.pos.z, 0.8, v.pos.y + 0.5, v.pos.y + 1.5)) inWall++;
      }
    } finally {
      g.renderer.render = r;
      pl.maxHealth = pl.health = 100;
    }
    return { wreckedAt, inWall, end: [v.pos.x, v.pos.y].map((a) => +a.toFixed(1)), x0: -15 };
  });
  record('a helicopter wreck stops against a tower and falls by it, never inside it', wreck.wreckedAt && wreck.inWall === 0, wreck);
  await until((q) => q.state !== 'air', 60, 0.5);
  // Quit to the title in the middle of the jump cinematic: no muffle, wind or slow motion left on the title
  // (PARA-REVIEW). Last: it leaves the game.
  await setCine('full', true);
  await bailFrom('sparrow', 300, 0);
  await play(0.5);
  const quit = await p.evaluate(() => {
    const g = VH.game;
    const a = g.audio;
    // (muffle: the level the cinematic last gave audio.cine(), the low-pass and the wind's swell)
    const before = { cine: !!g.skyCine.c, ts: +g.timeScale.toFixed(2), muffle: +g.skyCine._muffle.toFixed(2), k: a ? +(a._cineK || 0).toFixed(2) : null };
    g.quitToTitle();
    for (let i = 0; i < 20; i++) g._update(1 / 60);
    return { before, state: g.state, cine: !!g.skyCine.c, ts: g.timeScale, muffle: g.skyCine._muffle, k: a ? a._cineK : null, bars: document.body.classList.contains('skycine') };
  });
  record('quit to the title in the jump cinematic: nothing of it left (no muffle, no slow motion, no bars)',
    quit.before.cine && quit.before.ts < 0.9 && quit.before.muffle > 0.3 && quit.state === 'title' && !quit.cine && quit.ts === 1 && quit.muffle === 0 && !quit.k && !quit.bars, quit);
  // And in an ejection's launch (JUMP2-BUILD): its canopy and seat gone too.
  await p.evaluate(() => { const g = VH.game; g.newGame(); g.advance(3); });
  await setCine('full', true);
  await bailFrom('talon', 600, 85, true);
  await play(0.3);
  const quitE = await p.evaluate(() => {
    const g = VH.game;
    const before = { props: g.vehicles.eject.live(), cine: !!g.skyCine.c };
    g.quitToTitle();
    for (let i = 0; i < 20; i++) g._update(1 / 60);
    let inScene = 0;
    g.scene.traverse((o) => { if (o.name === 'eject-seat' || o.name === 'eject-canopy') inScene++; });
    return { before, state: g.state, props: g.vehicles.eject.live(), inScene, ts: g.timeScale, cine: !!g.skyCine.c };
  });
  record('quit to the title in an ejection: its canopy and seat gone from the scene, no film, time 1', quitE.before.props === 2 && quitE.before.cine && quitE.state === 'title' && quitE.props === 0 && quitE.inScene === 0 && quitE.ts === 1 && !quitE.cine, quitE);
} catch (e) {
  console.log('FAIL (the test itself)', e);
  results.push({ name: 'test ran', ok: false });
}
record('no page errors', errs.length === 0, errs.slice(0, 5));
await b.close();
const bad = results.filter((r) => !r.ok);
console.log('\n[para-test] ' + (results.length - bad.length) + '/' + results.length + ' passed' + (SHOTS ? ' (pictures in ' + OUT + ')' : ''));
process.exit(bad.length ? 1 : 0);
