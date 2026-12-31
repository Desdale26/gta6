/*
 * tools/sky-test.mjs — the wingsuit, the jetpack and the wingsuit courses (SKY: skysports.js, wingsuit.js, jetpack.js,
 * data/sky-courses.js; docs/dev/WILD.md "SKY").
 *
 *   cd /home/user/gta6-wild/sky && /home/user/gta6-wild/vb timeout 1500 nice -n -10 node vicehaven/tools/sky-test.mjs
 *   SHOTS=1 ...          also writes pictures (sky-*.png) to SHOTS_DIR (default <os tmp>/vicehaven-shots)
 *   --only shop,courses  some parts only (shop, flight, crash, base, prox, courses, jet, fixes, save, mp)
 *
 * Plays it through real key presses (tools/headless.mjs: T.press / T.hold on the real bindings): buys the wingsuit at
 * the Cloudbreak counter (E, the card, E), rides up for a skydive (the card), spreads the wings (Q), glides (the ratio and
 * the speed; the numbers, and how far it goes from 500 m hands off), dives (W), flares (S), rolls into a turn (D), checks the HUD and the chase camera, opens the canopy out of
 * it (Space) and lands; flies into a skyscraper (knocked out of the sky); takes a roof lift (E) and runs off the roof (a
 * BASE jump, then Q); skims the runway (the proximity bonus); flies all six wingsuit courses from their boards with an
 * autopilot that only presses W/A/S/D (every ring, a medal, the auto-opener after the finish, a safe landing), again with
 * the ghost of the best run in its wings, a run ended by the canopy, and a start refused while wanted; reads the noticeboard,
 * finds the rocket pack in the observatory (E), lights it (J), lifts off and climbs (Space), hovers, boosts (W + Shift),
 * sinks (Ctrl), keeps one-handed guns only, draws the police, lands and cuts it, flies into a wall on the boost, dies with
 * it lit; then the save (kept and loaded; an old save without it; a new game clears it) and the wire (another player's
 * wingsuit: the pose and the wings; an older game reads it as a plain freefall). Prints PASS/FAIL; exit code 1 on a FAIL.
 */
import { execSync } from 'node:child_process';
import { boot, shot, OUT } from './headless.mjs';

const results = [];
function record(name, ok, detail) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  — ' + JSON.stringify(detail) : ''));
}
const SHOTS = !!process.env.SHOTS;
const onlyArg = process.argv.indexOf('--only');
const ONLY = onlyArg > 0 ? new Set(process.argv[onlyArg + 1].split(',')) : null;
const part = (n) => !ONLY || ONLY.has(n);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pics = [];
const pic = async (name) => {
  if (!SHOTS) return;
  const f = await shot(p, 'sky-' + name);
  pics.push(f);
  console.log('  picture: ' + f);
};

const { b, p, errs } = await boot(1280, 720, 'medium');
await p.evaluate(() => VH.settings.set('gameplay.skydiveCine', 'off'));
const adv = (s) => p.evaluate((s) => VH.game.advance(s), s);

// In-page helpers: a wingsuit flight set up in the air, and the courses' autopilot (W/A/S/D only).
await p.evaluate(() => {
  const g = VH.game;
  window.SKY = {
    st() {
      const pl = g.player;
      const c = pl.parachute;
      const w = c && c.wing;
      return {
        state: pl.state, y: +pl.pos.y.toFixed(1), agl: +pl.skyAgl.toFixed(1), hp: Math.round(pl.health), grounded: pl.grounded,
        kmh: Math.round(Math.hypot(pl.vel.x, pl.vel.y, pl.vel.z) * 3.6), vy: +pl.vel.y.toFixed(1), heading: +pl.heading.toFixed(2),
        sky: !!c, open: !!(c && c.open), wing: !!(w && w.on), k: w ? +w.k.toFixed(2) : 0, gam: w ? +w.gam.toFixed(2) : 0, roll: w ? +w.roll.toFixed(2) : 0,
        jet: pl.jet ? { lit: pl.jet.lit } : null, money: pl.money, thrown: !!pl._thrown,
      };
    },
    /** In the air at (x, y, z) heading yaw at V m/s on path gam, the wings fully spread (as a course's start does). */
    wing(x, y, z, yaw, V, gam) {
      const pl = g.player;
      T.release();
      g.input.pressQueue.clear(); // (no press left over from before)
      pl.health = pl.maxHealth;
      pl.jet = null;
      pl.teleport(x, z, yaw, 0);
      pl.pos.set(x, y, z);
      pl.prevPos.copy(pl.pos);
      pl.grounded = false;
      pl.state = 'air';
      pl.chutePack = true;
      const ch = Math.cos(gam || 0);
      pl.vel.set(Math.sin(yaw) * V * ch, Math.sin(gam || 0) * V, Math.cos(yaw) * V * ch);
      pl._fallStartY = y;
      pl._startSky(false);
      const c = pl.parachute;
      c.wing = VH.Wingsuit.create(pl);
      c.wing.k = 1;
      c.t = 9;
      VH.events.emit('wingsuit:spread', { height: y, speed: V }); // (as the key does: the flight's stats and bonus start)
      g.cameraRig.snapBehind(pl);
      g.advance(0.05);
    },
  };
  window.SkyPilot = {
    keys(want) {
      for (const a of ['moveForward', 'moveBack', 'moveLeft', 'moveRight']) {
        if (want[a]) T.hold(a);
        else T.release(a);
      }
    },
    /** One decision every 0.05 s: roll for a point short of the ring on its line in, pitch for the path at its middle. */
    steer(run) {
      const pl = g.player;
      const c = pl.parachute;
      const w = c && c.wing;
      const want = {};
      if (!w || !w.on) return want;
      const cps = run.def.checkpoints;
      const cp = cps[Math.min(run.index, cps.length - 1)];
      const nx = cps[run.index + 1];
      const WS = VH.Wingsuit.WS;
      const pv = run.index > 0 ? cps[run.index - 1] : run.def.start;
      let ax = cp.x - pv.x;
      let az = cp.z - pv.z;
      const al = Math.hypot(ax, az) || 1;
      ax /= al;
      az /= al;
      const hd = Math.hypot(cp.x - pl.pos.x, cp.z - pl.pos.z);
      const lead = Math.min(hd * 0.45, 40);
      let dx = cp.x - ax * lead - pl.pos.x;
      let dz = cp.z - az * lead - pl.pos.z;
      if (nx && hd < 25) {
        const k = 1 - hd / 25;
        dx += (nx.x - cp.x) * 0.2 * k;
        dz += (nx.z - cp.z) * 0.2 * k;
      }
      const err = VH.math.wrapAngle(Math.atan2(dx, dz) - w.psi);
      const rollT = Math.max(-WS.rollMax, Math.min(WS.rollMax, -err * 3.2)); // (left, a rising heading, is a negative roll: A)
      if (w.roll < rollT - 0.06) want.moveRight = true;
      else if (w.roll > rollT + 0.06) want.moveLeft = true;
      const gamT = Math.atan2(cp.y - 1.0 - pl.pos.y, Math.max(1, hd));
      const corr = gamT + (gamT - w.gam) * 0.8;
      const pT = corr <= WS.gNeutral ? Math.min(1, (corr - WS.gNeutral) / (WS.gDive - WS.gNeutral)) : -Math.min(1, (corr - WS.gNeutral) / (WS.gFlare - WS.gNeutral));
      if (w.pitch < pT - 0.08) want.moveForward = true;
      else if (w.pitch > pT + 0.08) want.moveBack = true;
      return want;
    },
    /** E at the course's board, the countdown, then the pilot until the run ends. */
    fly(id, opts) {
      opts = opts || {};
      const C = g.challenges;
      const def = C.defs.find((d) => d.id === id);
      const pl = g.player;
      T.release();
      pl.teleport(def.marker.x + 1.2, def.marker.z, 0);
      g.advance(0.3);
      T.press('interact');
      g.advance(0.2);
      if (!C.run) return { id, result: 'not started' };
      let t = 0;
      while (C.run && C.run.phase !== 'running' && t < 8) {
        g.advance(0.1);
        t += 0.1;
      }
      const run = C.run;
      if (!run) return { id, result: 'no run' };
      let lastIdx = 0;
      let minK = 999;
      let maxK = 0;
      let ghost = 0;
      let ghostWings = 0;
      let pinned = 0;
      const crash = [];
      const off = VH.events.on('wingsuit:crash', (e) => crash.push([Math.round(pl.pos.x), Math.round(pl.pos.y), Math.round(pl.pos.z), run.index]));
      const pass = [];
      t = 0;
      while (C.run === run && t < 90) {
        if (opts.abortAt && t >= opts.abortAt) T.press('parachute');
        this.keys(this.steer(run));
        g.advance(0.05);
        t += 0.05;
        if (pl.skyPin) pinned++;
        const w = pl.parachute && pl.parachute.wing;
        if (w) {
          minK = Math.min(minK, w.V * 3.6);
          maxK = Math.max(maxK, w.V * 3.6);
        }
        if (C.ghost.root.visible) ghost++;
        if (C._ghostWings && C._ghostWings.mesh.visible) ghostWings++;
        if (C.run === run && run.index !== lastIdx) {
          const cp = run.def.checkpoints[run.index - 1];
          pass.push(+(pl.pos.y - cp.y).toFixed(1));
          lastIdx = run.index;
        }
        if (opts.picAt && Math.abs(t - opts.picAt) < 0.026) window.__pic = true;
        if (opts.picAt && t > opts.picAt) break;
      }
      T.release();
      if (typeof off === 'function') off();
      const res = C.results ? C.results.data : null;
      return {
        id, time: +run.time.toFixed(2), falls: run.falls, failed: !!(res && res.failed), reason: res && res.failed ? res.reason : '', medal: res ? res.medal || null : null,
        rings: run.def.checkpoints.length, minKmh: Math.round(minK), maxKmh: Math.round(maxK), ghost, ghostWings, pinned, crash, pass, running: C.run === run,
      };
    },
  };
});
const st = () => p.evaluate(() => SKY.st());
async function until(f, max, slice) {
  let s = await st();
  for (let t = 0; t < max && !f(s); t += slice || 0.1) {
    await adv(slice || 0.1);
    s = await st();
  }
  return s;
}
const closeResults = () => p.evaluate(() => {
  const C = VH.game.challenges;
  if (C.results) C._closeResults();
  VH.game.advance(0.2);
});

// --------------------------------------------------------------- the shop
const SHOP = await p.evaluate(() => VH.SkySports.SHOP);
if (part('shop') || part('flight') || part('courses') || part('base') || part('prox') || part('crash')) {
  await p.evaluate(({ s }) => {
    const g = VH.game;
    g.giveMoney(60000, 'test', true);
    g.player.teleport(s.stand.x + 0.4, s.stand.z, -Math.PI / 2, 0); // (y: on the hangar floor, not its roof)
    g.cameraRig.yaw = -Math.PI / 2;
    g.advance(1.5);
  }, { s: SHOP });
  const shop0 = await p.evaluate(() => {
    const g = VH.game;
    const S = g.skySports;
    return { ok: S.ok, kit: !!(S._kit && !S._kit.dead), counter: S.counterItem.enabled, shopShown: S.shop.visible, owned: S.owned, phone: (() => { const r = []; S.phoneItems((x) => r.push(x.id)); return r; })() };
  });
  record('Cloudbreak: the shop is built, Kit is behind the counter, its counter takes E, the phone lists the wingsuit', shop0.ok && shop0.kit && shop0.counter && shop0.shopShown && !shop0.owned && shop0.phone.includes('sky:shop'), shop0);
  await p.evaluate(() => T.press('interact'));
  await adv(0.3);
  const card = await p.evaluate(() => {
    const S = VH.game.skySports;
    return { open: S.open, rows: S.rows.map((r) => r.id), visible: S.cardEl.classList.contains('visible'), frozen: VH.game.player.frozen };
  });
  record('the counter (E) opens the card: wingsuit, rig, a ride up and the six courses', card.open && card.visible && card.rows.length === 9 && card.rows[0] === 'wingsuit' && card.rows.filter((r) => r.startsWith('course:')).length === 6, card);
  await pic('shop-card');
  const m0 = (await st()).money;
  await p.evaluate(() => T.press('interact'));
  await adv(0.3);
  const bought = await p.evaluate(() => ({ owned: VH.game.skySports.owned, has: VH.game.player.hasWingsuit, pack: VH.game.player.chutePack, money: VH.game.player.money }));
  record('E on the wingsuit buys it ($6,500): owned, a rig on his back', bought.owned && bought.has && bought.pack && m0 - bought.money === 6500, { ...bought, paid: m0 - bought.money });
  // The ride up: two rows down, E.
  await p.evaluate(() => T.press('moveBack'));
  await adv(0.1);
  await p.evaluate(() => T.press('moveBack'));
  await adv(0.1);
  await p.evaluate(() => T.press('interact'));
  await adv(0.1);
  await sleep(700);
  await adv(0.3);
  const up = await st();
  record('the card\'s ride up drops him over the runway, falling (a skydive)', up.sky && up.y > 850 && !up.grounded, up);
}

// --------------------------------------------------------------- flying it
if (part('flight')) {
  let s = await st();
  if (!s.sky) {
    await p.evaluate(() => {
      const g = VH.game;
      g.player.hasWingsuit = g.skySports.owned = true;
      const pl = g.player;
      pl.teleport(1470, 120, Math.PI, 0);
      pl.pos.y = 950;
      pl.grounded = false;
      pl.state = 'air';
      pl.chutePack = true;
      pl.vel.set(0, -8, -24);
      pl._fallStartY = 950;
      pl._startSky(false);
    });
  }
  await adv(1.5);
  await p.evaluate(() => T.press('wingsuit'));
  await adv(0.2);
  s = await st();
  const ach1 = await p.evaluate(() => VH.game.achievements.has('wingsuit'));
  record('Q in a freefall spreads the wingsuit (Birdman)', s.wing && ach1, s);
  await adv(8);
  const a = await p.evaluate(() => ({ x: VH.game.player.pos.x, y: VH.game.player.pos.y, z: VH.game.player.pos.z }));
  let kmin = 999;
  let kmax = 0;
  for (let i = 0; i < 12; i++) {
    await adv(0.5);
    const q = await st();
    kmin = Math.min(kmin, q.kmh);
    kmax = Math.max(kmax, q.kmh);
  }
  const bpos = await p.evaluate(() => ({ x: VH.game.player.pos.x, y: VH.game.player.pos.y, z: VH.game.player.pos.z }));
  const ratio = Math.hypot(bpos.x - a.x, bpos.z - a.z) / Math.max(0.1, a.y - bpos.y);
  record('hands off, he glides at about 3.2 to 1, 150-220 km/h', ratio > 2.95 && ratio < 3.45 && kmin >= 150 && kmax <= 220, { ratio: +ratio.toFixed(2), kmin, kmax });
  const look = await p.evaluate(() => {
    const g = VH.game;
    const pl = g.player;
    g.renderOnce();
    return {
      wings: pl._wings.mesh.visible, streaks: !!pl._streaks, label: g.hud.skyWingLabel.textContent, row: g.hud.skyWingRow.classList.contains('visible'), vs: g.hud.skyVs.textContent,
      camErr: +Math.abs(VH.math.wrapAngle(g.cameraRig.yaw - pl.heading)).toFixed(2), wingPose: +pl._sky.wing.toFixed(2), audioWing: pl.skyAudio.wing,
    };
  });
  record('the wings drawn on him, the HUD shows the airspeed and "Fold the wings", the camera chases behind him', look.wings && look.row && look.label === 'Fold the wings' && /km\/h/.test(look.vs) && look.camErr < 0.35 && look.wingPose > 0.9, look);
  await pic('glide');
  // Dive.
  await p.evaluate(() => T.hold('moveForward'));
  let dmax = 0;
  for (let i = 0; i < 14; i++) {
    await adv(0.5);
    dmax = Math.max(dmax, (await st()).kmh);
  }
  await p.evaluate(() => T.release('moveForward'));
  s = await st();
  record('W dives: the speed builds past 200 km/h (no more than 230)', dmax > 200 && dmax <= 232, { dmax, gam: s.gam });
  await pic('dive');
  // Flare.
  await p.evaluate(() => T.hold('moveBack'));
  let vyMax = -99;
  for (let i = 0; i < 16; i++) {
    await adv(0.15);
    vyMax = Math.max(vyMax, (await st()).vy);
  }
  await p.evaluate(() => T.release('moveBack'));
  const fl = await st();
  record('S flares: the speed traded back for height (climbing for a moment), slower after', vyMax > 0 && fl.kmh < dmax - 20, { vyMax, kmh: fl.kmh });
  await adv(2);
  // Turn right.
  const h0 = (await st()).heading;
  await p.evaluate(() => T.hold('moveRight'));
  await adv(0.6);
  const rollR = (await st()).roll;
  await adv(1.4);
  await p.evaluate(() => T.release('moveRight'));
  const h1 = (await st()).heading;
  const dh = Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0));
  record('D rolls him right and the bank turns him right', rollR > 0.6 && dh < -0.6, { rollR, dh: +dh.toFixed(2) });
  await pic('turn');
  // Q folds, Q spreads again, Space opens the canopy out of it.
  await p.evaluate(() => T.press('wingsuit'));
  await adv(0.7);
  const folded = await st();
  await p.evaluate(() => T.press('wingsuit'));
  await adv(0.7);
  const again = await st();
  record('Q folds the wings into a freefall and spreads them again', !folded.wing && again.wing, { folded: folded.wing, k: folded.k, again: again.wing });
  await p.evaluate(() => T.press('parachute'));
  await adv(0.3);
  const op = await st();
  const landed = await until((q) => q.grounded || q.state !== 'air', 120, 0.5); // (down on land, or in the water swimming: swim.js)
  record('Space opens the canopy out of the wingsuit (the wings fold) and he lands under it', op.open && !op.wing && (landed.state === 'ground' || landed.state === 'swim') && landed.hp > 50, { open: op.open, wing: op.wing, landed });
}

// --------------------------------------------------------------- how far it goes
if (part('flight')) {
  // The numbers: a hands-off glide of about 3.2 to 1 (it was 2.5) at 180 km/h, a sink of about 15 m/s, a full dive still 220 km/h.
  const ws = await p.evaluate(() => {
    const W = VH.Wingsuit.WS;
    return { ratio: W.ratio, glide: +(1 / Math.tan(-W.gNeutral)).toFixed(2), cruise: Math.round(W.vCruise * 3.6), sink: +(W.vCruise * Math.sin(-W.gNeutral)).toFixed(1), dive: Math.round(Math.sqrt((9.81 * Math.sin(-W.gDive)) / W.kDive) * 3.6) };
  });
  record('the wingsuit\'s numbers: a hands-off glide of 3.1-3.3 to 1 at about 180 km/h (a sink of 14-16 m/s), a full dive tops out at 210-230 km/h', ws.glide >= 3.1 && ws.glide <= 3.3 && ws.cruise >= 175 && ws.cruise <= 185 && ws.sink >= 14 && ws.sink <= 16 && ws.dive >= 210 && ws.dive <= 230, ws);
  // From 500 m up over Paloma Field, cruising north hands off, all the way down: about 3.2 m on for every metre down (at 2.5 it was 1,250 m from 500).
  await p.evaluate(() => {
    VH.game.player.hasWingsuit = true;
    SKY.wing(1470, 500, 120, Math.PI, VH.Wingsuit.WS.vCruise, VH.Wingsuit.WS.gNeutral);
  });
  const far = await p.evaluate(() => {
    const g = VH.game;
    const pl = g.player;
    const x0 = pl.pos.x;
    const y0 = pl.pos.y;
    const z0 = pl.pos.z;
    let t = 0;
    let sink = 0;
    let n = 0;
    while (pl.parachute && pl.parachute.wing && pl.parachute.wing.on && pl.state === 'air' && t < 90) {
      g.advance(0.05);
      t += 0.05;
      sink -= pl.vel.y;
      n++;
    }
    const d = Math.hypot(pl.pos.x - x0, pl.pos.z - z0);
    return { d: Math.round(d), drop: Math.round(y0 - pl.pos.y), ratio: +(d / Math.max(1, y0 - pl.pos.y)).toFixed(2), t: +t.toFixed(1), sink: +(sink / Math.max(1, n)).toFixed(1), state: pl.state };
  });
  record('hands off from 500 m he glides 3.0-3.4 m for every metre down (about 30% further than the old 2.5), at a sink of 14-16 m/s', far.ratio >= 3.0 && far.ratio <= 3.4 && far.d >= 1.2 * 2.5 * far.drop && far.sink >= 14 && far.sink <= 16 && far.t > 25, far);
  await until((q) => q.state === 'ground' || q.state === 'swim' || q.state === 'dead', 20, 0.5); // (into the ground at 180 km/h he is knocked down: up again)
  await p.evaluate(() => {
    const pl = VH.game.player;
    if (pl.state === 'dead') pl.respawn();
    pl.health = pl.maxHealth;
  });
}

// --------------------------------------------------------------- into a skyscraper
if (part('crash')) {
  const wall = await p.evaluate(() => {
    const ph = VH.game.world.physics;
    const hit = ph.raycast(-150, 120, -144, 1, 0, 0, 400, { flags: VH.COLLIDE.SOLID });
    return hit ? -150 + hit.t : null;
  });
  await p.evaluate(() => {
    VH.game.player.hasWingsuit = true;
  });
  await p.evaluate((wx) => SKY.wing(wx - 70, 150, -144, Math.PI / 2, 50, -0.38), wall);
  const c = await until((q) => q.state !== 'air', 6, 0.1);
  record('flown into Vicehaven Tower at speed: knocked out of the sky as a ragdoll, hurt', wall !== null && c.state === 'knocked' && c.hp < 100 && !c.sky, { wall, ...c });
  await pic('crash');
  await until((q) => q.state === 'ground' || q.state === 'dead', 20, 0.5);
  await p.evaluate(() => {
    const pl = VH.game.player;
    if (pl.state === 'dead') pl.respawn();
    pl.health = pl.maxHealth;
  });
}

// --------------------------------------------------------------- a BASE jump
if (part('base')) {
  const L = await p.evaluate(() => VH.SkySports.LIFTS[0]);
  await p.evaluate((L) => {
    const g = VH.game;
    g.player.hasWingsuit = g.skySports.owned = true;
    // On the pavement a step back from the door, facing the tower (as a player walks up to it).
    const yaw = Math.atan2(L.roof.x - L.at.x, L.roof.z - L.at.z);
    g.player.teleport(L.at.x - Math.sin(yaw) * 1.2, L.at.z - Math.cos(yaw) * 1.2, yaw, 0);
    g.cameraRig.yaw = yaw;
    g.advance(0.3);
    T.press('interact');
    g.advance(0.1);
  }, L);
  await sleep(600);
  await adv(0.6);
  const roof = await st();
  record('a roof lift (E at the foot of Vicehaven Tower, $40) takes him up to the roof', roof.y > 100 && roof.state === 'ground', roof);
  await pic('roof');
  await p.evaluate((yaw) => {
    VH.game.cameraRig.yaw = yaw;
    T.hold(['moveForward', 'sprint']);
  }, L.roof.yaw);
  let s = await st();
  for (let t = 0; t < 10 && !s.sky; t += 0.25) {
    if (Math.round(t * 4) % 4 === 0) await p.evaluate(() => T.press('jump'));
    await adv(0.25);
    s = await st();
  }
  await p.evaluate(() => T.release());
  await adv(0.6);
  await p.evaluate(() => T.press('wingsuit'));
  await adv(0.3);
  s = await st();
  const base = await p.evaluate(() => ({ ach: VH.game.achievements.has('wing_base'), base: Object.keys(VH.game.skySports.base) }));
  record('off the edge it is a skydive, Q spreads the wings: a BASE jump (Off the Edge)', s.sky && s.wing && base.ach && base.base.includes('vhtower'), { ...s, ...base });
  await adv(2);
  await pic('base');
  await p.evaluate(() => T.press('parachute'));
  await until((q) => q.state !== 'air', 60, 0.5);
  await p.evaluate(() => {
    const pl = VH.game.player;
    if (pl.state === 'dead') pl.respawn();
    pl.health = pl.maxHealth;
  });
}

// --------------------------------------------------------------- the proximity bonus
if (part('prox')) {
  const m0 = (await st()).money;
  await p.evaluate(() => {
    const ph = VH.game.world.physics;
    const gy = ph.groundHeight(1470, 300, 50);
    SKY.wing(1470, gy + 3.2, 300, Math.PI, 56, -0.02);
    T.hold('moveBack');
  });
  let near = 99;
  for (let i = 0; i < 30; i++) {
    await adv(0.1);
    near = Math.min(near, await p.evaluate(() => (VH.game.player.parachute && VH.game.player.parachute.wing ? VH.game.player.parachute.wing.near : 99)));
  }
  await p.evaluate(() => T.release());
  await adv(2);
  const px = await p.evaluate(() => ({ cash: VH.game.skySports.proxCash, best: VH.game.skySports.proxBest, ach: VH.game.achievements.has('wing_prox') }));
  const s = await st();
  record('skimming the runway fast: a proximity bonus paid when he pulls away (Proximity Pilot)', px.cash > 0 && s.money > m0 && px.ach && near < 5, { ...px, near: +near.toFixed(1), paid: s.money - m0, state: s.state });
  await p.evaluate(() => T.press('parachute'));
  await until((q) => q.state !== 'air', 60, 0.5);
  await p.evaluate(() => {
    const pl = VH.game.player;
    if (pl.state === 'dead') pl.respawn();
    pl.health = pl.maxHealth;
  });
}

// --------------------------------------------------------------- the courses
if (part('courses')) {
  await p.evaluate(() => {
    const g = VH.game;
    g.player.hasWingsuit = g.skySports.owned = true;
    g.player.chutePack = true;
    g.advance(0.6); // (the boards come out for a wingsuit owner: skysports.js _courseBoards)
  });
  const boards = await p.evaluate(() => {
    const g = VH.game;
    const C = g.challenges;
    const near = C.markers.find((m) => m.def.id === 'wing_canyon');
    const far = C.markers.find((m) => m.def.id === 'wing_turbines');
    g.player.teleport(near.def.marker.x + 30, near.def.marker.z, 0, 0);
    g.advance(0.6);
    const r = { near: near.group.visible, far: far.group.visible };
    g.skySports.owned = false;
    g.advance(0.6);
    r.unowned = near.group.visible;
    g.skySports.owned = true;
    g.advance(0.6);
    return r;
  });
  record('the course boards show for a wingsuit owner, near (not a far one, not without a wingsuit)', boards.near && !boards.far && !boards.unowned, boards);
  const ids = await p.evaluate(() => VH.Data.skyCourses.map((c) => c.id));
  const blips = await p.evaluate(() => {
    const out = [];
    VH.game.skySports.blips(out, false);
    return out.map((o) => o.type);
  });
  record('the map shows Cloudbreak, three roof lifts and the six courses', blips.filter((t) => t === 'skycourse').length === 6 && blips.includes('skyshop') && blips.filter((t) => t === 'skybase').length === 3, blips);
  const times = {};
  for (const id of ids) {
    const r = await p.evaluate((id) => SkyPilot.fly(id), id);
    times[id] = r.time;
    // After the finish: the auto-opener, and down safely (on land, or into the water and swimming: swim.js).
    const after = await until((q) => q.state !== 'air', 40, 0.5);
    record('course ' + id + ': from its board (E), held for the countdown, every ring flown (' + r.rings + '), a medal, then the canopy and a safe landing',
      !r.failed && !r.running && r.falls === 0 && r.medal && r.pinned === 0 && (after.state === 'ground' || after.state === 'swim') && after.hp > 40, { ...r, after: { state: after.state, hp: after.hp } });
    await closeResults();
  }
  const ach = await p.evaluate(() => ({ all: VH.game.achievements.has('wing_all'), gold: VH.game.achievements.has('wing_gold'), recs: Object.keys(VH.game.challenges.records).filter((k) => /^wing_/.test(k)).length }));
  record('every course flown: Ring Master (and Golden Wings for six golds)', ach.all && ach.recs === 6, { ...ach, times });
  // Again: the ghost of the best run flies with him, in its wings.
  const g2 = await p.evaluate(() => SkyPilot.fly('wing_canyon'));
  await until((q) => q.state !== 'air', 40, 0.5);
  record('a second run races the ghost of the best one, drawn in its wings', g2.ghost > 50 && g2.ghostWings > 50 && !g2.failed, g2);
  await closeResults();
  // A ghost saved before the rings were lowered (the old 2.5 glide: 60 m higher at the start) is not flown; the next run's ghost
  // takes its place, and the best time stays.
  const old = await p.evaluate(() => {
    const r = VH.game.challenges.records.wing_canyon;
    const keep = { best: r.best, ghost: r.ghost };
    r.ghost = r.ghost.map((f) => { const q = f.slice(); q[2] += 60 * (1 - f[0] / 25); return q; });
    r.best = 1;
    window.__keep = keep;
    return { fits: VH.SkyCourses.ghostFits(VH.game.challenges.defs.find((d) => d.id === 'wing_canyon'), r.ghost) };
  });
  const g3 = await p.evaluate(() => SkyPilot.fly('wing_canyon'));
  await until((q) => q.state !== 'air', 40, 0.5);
  const oldAfter = await p.evaluate(() => {
    const C = VH.game.challenges;
    const r = C.records.wing_canyon;
    const out = { best: r.best, fits: VH.SkyCourses.ghostFits(C.defs.find((d) => d.id === 'wing_canyon'), r.ghost) };
    r.best = window.__keep.best;
    return out;
  });
  record('an old ghost (from before the rings were lowered) is not flown; the next run becomes the ghost, and the best time stays', !old.fits && g3.ghost === 0 && !g3.failed && oldAfter.fits && oldAfter.best === 1, { old, ghost: g3.ghost, failed: g3.failed, oldAfter });
  await closeResults();
  if (SHOTS) {
    await p.evaluate(() => SkyPilot.fly('wing_needle', { picAt: 9 }));
    await pic('course-ghost');
    await p.evaluate(() => {
      const C = VH.game.challenges;
      if (C.run) C._fail('test');
    });
    await adv(0.2);
    await p.evaluate(() => T.press('parachute'));
    await until((q) => q.state !== 'air', 60, 0.5);
    await closeResults();
  }
  // The canopy before the last ring ends the run.
  const ab = await p.evaluate(() => SkyPilot.fly('wing_bridge', { abortAt: 4 }));
  await until((q) => q.state !== 'air', 60, 0.5);
  record('opening the canopy mid-course ends the run', ab.failed && /Canopy/.test(ab.reason), { failed: ab.failed, reason: ab.reason });
  await closeResults();
  // Wanted: no start.
  const wanted = await p.evaluate(() => {
    const g = VH.game;
    g.police.setLevel(2);
    g.challenges.start('wing_canyon');
    const run = !!g.challenges.run;
    g.police.reset();
    return { run };
  });
  record('with the police after him a course does not start', !wanted.run, wanted);
  await p.evaluate(() => {
    const pl = VH.game.player;
    if (pl.state === 'dead') pl.respawn();
    pl.health = pl.maxHealth;
  });
}

// --------------------------------------------------------------- the rocket pack
if (part('jet')) {
  const JET = await p.evaluate(() => VH.SkySports.JET);
  await p.evaluate(({ s }) => {
    const g = VH.game;
    g.player.teleport(s.board.x, s.board.z - 1.3, Math.PI, 0);
    g.advance(0.3);
    T.press('interact');
    g.advance(0.3);
  }, { s: SHOP });
  const note = await p.evaluate(() => VH.game.skySports.readNote);
  const hint = await p.evaluate(() => VH.Data.radio.bits.filter((b) => b.when && b.when.offline && /rocket pack|jet ?pack|JETPACK/i.test(JSON.stringify(b.say || b))).length);
  record('the noticeboard (E) gives the rocket pack away, and so do four radio hosts', note && hint >= 4, { note, hint });
  await p.evaluate((J) => {
    const g = VH.game;
    g.player.teleport(J.x + 1.1, J.z + 0.9, Math.PI, 0); // (under the dome)
    g.advance(0.4);
    T.press('interact');
    g.advance(0.3);
  }, JET);
  const found = await p.evaluate(() => ({ has: VH.game.player.hasJetpack, found: VH.game.skySports.jetFound, ach: VH.game.achievements.has('jetpack'), shown: VH.game.skySports.jetHolder.visible }));
  record('in the observatory, E at the crate takes the rocket pack (Rocket Man)', found.has && found.found && found.ach && !found.shown, found);
  // Out on the apron: J lights it, Space lifts off.
  let crimes = 0;
  await p.evaluate(() => {
    const g = VH.game;
    g.combat.giveWeapon('rifle', 60, true);
    g.combat.select('rifle');
    g.player.teleport(1420, -30, Math.PI);
    g.cameraRig.yaw = Math.PI;
    g.advance(0.3);
    const c0 = g.police.crime.bind(g.police);
    window.__crimes = 0;
    g.police.crime = (k, x, z, s) => {
      if (k === 'jetpack') window.__crimes++;
      return c0(k, x, z, s);
    };
    T.press('jetpack');
    g.advance(0.2);
  });
  const lit = await p.evaluate(() => ({ jet: VH.game.player.jet, weapon: VH.game.combat.current, flame: VH.game.player._jetRig.flame.visible, pack: VH.game.player._jetRig.mesh.visible }));
  record('J lights it on his back (flames), and the rifle goes away for a one-handed gun', lit.jet && lit.jet.lit && lit.pack && lit.weapon !== 'rifle', lit);
  const y0 = (await st()).y;
  await p.evaluate(() => {
    T.press('jump');
    VH.game.advance(0.1);
    T.hold('jump');
  });
  await adv(3);
  await p.evaluate(() => T.release('jump'));
  const climb = await st();
  record('Space lifts him off and holding it climbs', climb.state === 'air' && climb.y - y0 > 18, { rise: +(climb.y - y0).toFixed(1), vy: climb.vy });
  await adv(2.5);
  const hov = await st();
  record('let go, he hovers (holds the height)', Math.abs(hov.vy) < 1.2 && hov.state === 'air', hov);
  await pic('jet-hover');
  await p.evaluate(() => T.hold(['moveForward', 'sprint']));
  await adv(4);
  const fast = await p.evaluate(() => Math.hypot(VH.game.player.vel.x, VH.game.player.vel.z));
  await pic('jet-boost');
  await p.evaluate(() => T.release());
  await adv(2);
  const coast = await p.evaluate(() => Math.hypot(VH.game.player.vel.x, VH.game.player.vel.z));
  record('W flies him where the view looks, Shift boosts to over 30 m/s, and he slows to a hover when let go', fast > 30 && fast < 36 && coast < fast * 0.5, { fast: +fast.toFixed(1), coast: +coast.toFixed(1) });
  await p.evaluate(() => {
    VH.game.combat.select('rifle');
  });
  await adv(0.2);
  const oneHand = await p.evaluate(() => VH.game.combat.current);
  crimes = await p.evaluate(() => window.__crimes);
  record('a two-handed gun picked in the air goes away again; the police are told about a man on a rocket', oneHand !== 'rifle' && crimes >= 1, { oneHand, crimes });
  const yS = (await st()).y;
  await p.evaluate(() => T.hold('crouch'));
  await adv(1.5);
  const sink = await st();
  record('Ctrl (held) sinks him', yS - sink.y > 8, { drop: +(yS - sink.y).toFixed(1) });
  const down = await until((q) => q.grounded, 15, 0.25);
  await p.evaluate(() => T.release());
  await adv(0.3);
  const crouched = await p.evaluate(() => VH.game.player.crouched);
  await p.evaluate(() => T.press('jetpack'));
  await adv(0.3);
  const cut = await st();
  record('down on the ground, J cuts it (no stray crouch)', down.grounded && !cut.jet && !crouched && down.hp > 90, { down: down.grounded, jet: cut.jet, crouched, hp: down.hp });
  // Into a wall on the boost.
  const wall = await p.evaluate(() => {
    const ph = VH.game.world.physics;
    const hit = ph.raycast(-150, 60, -144, 1, 0, 0, 400, { flags: VH.COLLIDE.SOLID });
    return hit ? -150 + hit.t : null;
  });
  await p.evaluate((wx) => {
    const g = VH.game;
    const pl = g.player;
    pl.teleport(wx - 45, -144, Math.PI / 2, 0);
    pl.pos.y = 60;
    pl.prevPos.copy(pl.pos);
    pl.grounded = false;
    pl.state = 'air';
    pl.jet = { lit: true, thrust: 0.6, boost: 0, air: 1 };
    g.cameraRig.yaw = Math.PI / 2;
    T.hold(['moveForward', 'sprint']);
  }, wall);
  const hitw = await until((q) => q.state !== 'air', 6, 0.1);
  await p.evaluate(() => T.release());
  record('into a wall on the boost: knocked out of the air, the pack cut out', hitw.state === 'knocked' && (!hitw.jet || !hitw.jet.lit), hitw);
  await until((q) => q.state === 'ground' || q.state === 'dead', 25, 0.5);
  // Killed with it lit: nothing left lit after the respawn.
  await p.evaluate(() => {
    const g = VH.game;
    const pl = g.player;
    if (pl.state === 'dead') pl.respawn();
    pl.health = pl.maxHealth;
    T.press('jetpack');
    g.advance(0.2);
    pl.damage(500, 'fall');
    g.advance(0.5);
  });
  const dead = await st();
  await p.evaluate(() => VH.game.player.respawn());
  await adv(0.5);
  const back = await st();
  record('killed with it lit: it cuts out, and he is back from hospital without it lit', dead.state === 'dead' && !dead.jet && !back.jet, { dead: dead.state, jet: dead.jet, back: back.jet });
}

// --------------------------------------------------------------- what the play-test and the review found (SKY-FIX)
if (part('fixes')) {
  await p.evaluate(() => {
    const g = VH.game;
    const pl = g.player;
    if (pl.state === 'dead') pl.respawn();
    g.police.reset();
    pl.hasWingsuit = g.skySports.owned = true;
    pl.hasJetpack = g.skySports.jetFound = true;
    g.player.money = Math.max(g.player.money, 5000);
  });
  // Every roof lift faces the clear way off: run straight off as turned, then hands off with the wings out (and holding W).
  const L3 = await p.evaluate(() => VH.SkySports.LIFTS);
  for (const L of L3) {
    for (const dive of [false, true]) {
      await p.evaluate((L) => {
        const g = VH.game;
        const pl = g.player;
        T.release();
        g.input.pressQueue.clear();
        if (pl.state === 'dead') pl.respawn();
        if (pl.state !== 'ground') {
          pl.parachute = null;
          pl.state = 'ground';
        }
        pl.health = pl.maxHealth;
        g.police.reset();
        g._wetT = 0;
        const yaw = Math.atan2(L.roof.x - L.at.x, L.roof.z - L.at.z);
        pl.teleport(L.at.x - Math.sin(yaw) * 1.2, L.at.z - Math.cos(yaw) * 1.2, yaw, 0);
        g.cameraRig.yaw = yaw;
        g.advance(0.3);
        g.interaction.cooldowns.delete('sky_lift_' + L.id); // (its 1.5 s of real time between presses: the last ride can be quicker than that here)
        window.__liftDiag = { state: pl.state, police: g.police.level, busy: g.skySports.busy(), item: g.interaction.current && g.interaction.current.id, on: g.interaction.enabled, gs: g.state, frozen: pl.frozen, x: Math.round(pl.pos.x), y: +pl.pos.y.toFixed(1), z: Math.round(pl.pos.z), hd: +pl.heading.toFixed(2), noclip: !!pl.noclip };
        T.press('interact');
        g.advance(0.1);
      }, L);
      await sleep(600);
      await adv(0.6);
      if (!dive) await pic('fix-roof-' + L.id); // (the way the lift turns him: the clear side)
      const r = await p.evaluate((dive) => {
        const g = VH.game;
        const pl = g.player;
        const y0 = pl.pos.y;
        const ev = [];
        const offs = ['wingsuit:crash', 'player:land', 'player:died'].map((n) => VH.events.on(n, (e) => ev.push(n + '@' + Math.round(pl.pos.y))));
        // Run straight off the way the lift turned him (as a player does: W, the view left alone).
        T.hold(['moveForward', 'sprint']);
        let t = 0;
        while (!pl.parachute && t < 10 && pl.state !== 'dead') {
          g.advance(0.1);
          t += 0.1;
        }
        T.release();
        const sky = !!pl.parachute;
        g.advance(0.6);
        T.press('wingsuit');
        g.advance(0.2);
        // Ten seconds of glide: hands off, or diving for the first four (the speed a player picks up off the roof) and then levelling out.
        if (dive) T.hold('moveForward');
        for (let k = 0; k < 40 && pl.parachute && !pl.parachute.open; k++) {
          if (k === 16) T.release();
          g.advance(0.25);
        }
        T.release();
        const c = pl.parachute;
        const out = { y0: Math.round(y0), sky, y: Math.round(pl.pos.y), state: pl.state, wing: !!(c && c.wing && c.wing.on), ev: ev.slice() };
        if (!sky) out.diag = window.__liftDiag;
        for (const f of offs) if (typeof f === 'function') f();
        // Down safely for the next one.
        if (pl.parachute && pl.state === 'air') {
          T.press('parachute');
          for (let k = 0; k < 200 && pl.state === 'air'; k++) g.advance(0.25);
        }
        if (pl.state === 'dead') pl.respawn();
        pl.health = pl.maxHealth;
        return out;
      }, dive);
      record('the ' + L.name + ' lift faces the clear side: off as turned and ' + (dive ? 'diving' : 'hands off') + ', ten seconds of glide and no crash', r.sky && r.wing && r.state === 'air' && !r.ev.length, r);
    }
  }
  // A lit jetpack goes away when an on-foot challenge starts (the Yard Run is run, not flown).
  const yard = await p.evaluate(() => {
    const g = VH.game;
    const pl = g.player;
    const C = g.challenges;
    const def = C.defs.find((d) => d.id === 'yard_run');
    pl.teleport(def.marker.x + 1.2, def.marker.z, 0);
    g.advance(0.3);
    T.press('jetpack');
    g.advance(0.2);
    const litBefore = !!(pl.jet && pl.jet.lit);
    T.press('interact');
    g.advance(0.2);
    let t = 0;
    while (C.run && C.run.phase !== 'running' && t < 8) {
      g.advance(0.1);
      t += 0.1;
    }
    const r = { litBefore, run: !!C.run, phase: C.run && C.run.phase, jet: pl.jet };
    T.press('jetpack'); // (and not lit in the run either)
    g.advance(0.2);
    r.relit = pl.jet;
    C.abandon(true);
    g.advance(0.2);
    return r;
  });
  record('a lit jetpack is put away when an on-foot challenge starts (the Yard Run), and cannot be lit in it', yard.litBefore && yard.run && yard.phase === 'running' && !yard.jet && !yard.relit, yard);
  // Over their heads, nobody cuffs him; within reach they do.
  const bust = await p.evaluate(() => {
    const g = VH.game;
    const pl = g.player;
    const P = g.police;
    pl.teleport(1420, -30, 0);
    g.advance(0.2);
    const cop = { pos: { x: pl.pos.x + 1.0, y: pl.pos.y - 20, z: pl.pos.z }, dead: false, removed: false, held: false, state: 'chase' };
    P.officers.push(cop);
    const arrested0 = g._arresting;
    P.bust = 0;
    for (let i = 0; i < 10; i++) P._updateBust(0.1);
    const above = P.bust;
    cop.pos.y = pl.pos.y;
    for (let i = 0; i < 5; i++) P._updateBust(0.1);
    const beside = P.bust;
    P.officers.splice(P.officers.indexOf(cop), 1);
    P.bust = 0;
    return { above: +above.toFixed(2), beside: +beside.toFixed(2), arrested0 };
  });
  record('an officer 20 m below him can\'t arrest him (hovering on the jetpack); one beside him can', bust.above === 0 && bust.beside > 0.2, bust);
  // Arrested with it lit: put away, not burning at the precinct.
  const arr = await p.evaluate(() => {
    const g = VH.game;
    const pl = g.player;
    pl.teleport(1420, -30, 0);
    g.advance(0.2);
    T.press('jetpack');
    g.advance(0.2);
    const lit = !!(pl.jet && pl.jet.lit);
    g.arrested();
    return { lit };
  });
  await sleep(2600);
  await adv(0.5);
  const arr2 = await p.evaluate(() => {
    const g = VH.game;
    const pl = g.player;
    const sp = g.places.get('police_station');
    return { jet: pl.jet, flame: pl._jetRig.flame.visible, atPrecinct: Math.hypot(pl.pos.x - sp.x, pl.pos.z - sp.z) < 15, arresting: !!g._arresting };
  });
  await pic('fix-after-arrest');
  record('arrested with the jetpack lit: released at the precinct with it put away (no flames)', arr.lit && !arr2.jet && !arr2.flame && arr2.atPrecinct && !arr2.arresting, { ...arr, ...arr2 });
  // Into the sea with it lit: it splutters out, and won't light in the water.
  const sea = await p.evaluate(() => {
    const g = VH.game;
    const pl = g.player;
    const wf = g.layout.waterfront;
    const x = wf.seawallX + 60;
    let z = -300;
    for (let k = 0; k < 60 && g.physics.groundHeight(x, z, 20) > wf.waterLevel - 2; k++) z += 25; // (open water)
    pl.teleport(x, z, Math.PI / 2, 0);
    pl.pos.y = 8;
    pl.prevPos.copy(pl.pos);
    pl.grounded = false;
    pl.state = 'air';
    pl.jet = { lit: true, thrust: 0.6, boost: 0, air: 1 };
    let splash = 0;
    const off = VH.events.on('player:splash', () => splash++);
    T.hold('crouch');
    for (let k = 0; k < 30 && !splash; k++) g.advance(0.1);
    T.release();
    g.advance(0.3);
    const r = { splash, jet: pl.jet, y: +pl.pos.y.toFixed(1) };
    T.press('jetpack');
    g.advance(0.2);
    r.relit = pl.jet;
    if (typeof off === 'function') off();
    return r;
  });
  await pic('fix-jet-sea');
  Object.assign(sea, await p.evaluate(() => {
    const g = VH.game;
    const pl = g.player;
    const r = {};
    g.returnToCity('water');
    g.advance(0.5);
    r.ashore = pl.jet;
    return r;
  }));
  record('into the sea with the jetpack lit: it splutters out, won\'t light in the water, and he is ashore without it lit', sea.splash && !sea.jet && !sea.relit && !sea.ashore, sea);
  // The finish ring has to be flown through: flown past it, the run is over (no medal, no cash).
  const miss = await p.evaluate(() => {
    const g = VH.game;
    const pl = g.player;
    const C = g.challenges;
    const out = [];
    for (const id of ['wing_canyon', 'wing_bridge']) {
      const def = C.defs.find((d) => d.id === id);
      const m0 = pl.money;
      pl.teleport(def.marker.x + 1.2, def.marker.z, 0);
      g.advance(0.3);
      T.press('interact');
      g.advance(0.2);
      let t = 0;
      while (C.run && C.run.phase !== 'running' && t < 8) {
        g.advance(0.1);
        t += 0.1;
      }
      const run = C.run;
      if (!run) {
        out.push({ id, started: false });
        continue;
      }
      // The last ring: up to it on its line in, 25 m wide of it.
      const cps = def.checkpoints;
      run.index = cps.length - 1;
      const cp = cps[run.index];
      const pv = cps[run.index - 1];
      let nx = cp.x - pv.x;
      let nz = cp.z - pv.z;
      const nl = Math.hypot(nx, nz);
      nx /= nl;
      nz /= nl;
      pl.pos.set(cp.x - nx * 30 - nz * 25, cp.y, cp.z - nz * 30 + nx * 25);
      pl.prevPos.copy(pl.pos);
      pl.vel.set(nx * 45, 0, nz * 45);
      run._lp = null;
      for (let k = 0; k < 40 && C.run === run; k++) g.advance(0.05);
      const res = C.results ? C.results.data : null;
      out.push({ id, failed: !!(res && res.failed), reason: res ? res.reason : null, medal: res ? res.medal || null : null, cash: pl.money - m0, canopy: !!(pl.parachute && pl.parachute.open), agl: Math.round(pl.skyAgl) });
      if (C.run) C.abandon(true);
      C._closeResults();
      if (pl.parachute) {
        T.press('parachute');
        for (let k = 0; k < 200 && pl.state === 'air'; k++) g.advance(0.25);
      }
      if (pl.state === 'dead') pl.respawn();
      pl.health = pl.maxHealth;
    }
    return out;
  });
  record('flying past the finish ring ends the run (Grand Avenue Canyon, the Paloma Bridge Run): no medal, no cash, and low down the auto-opener puts the canopy out', miss.length === 2 && miss.every((m) => m.failed && m.reason === 'Missed the finish' && !m.medal && m.cash === 0 && m.canopy), miss);
  // Retried while the crash's ragdoll still tumbles: the next crash happens where he crashes, not where he crashed before.
  const rag = await p.evaluate(() => {
    const g = VH.game;
    const pl = g.player;
    const C = g.challenges;
    const def = C.defs.find((d) => d.id === 'wing_needle');
    pl.teleport(def.marker.x + 1.2, def.marker.z, 0);
    g.advance(0.3);
    T.press('interact');
    g.advance(0.2);
    let t = 0;
    while (C.run && C.run.phase !== 'running' && t < 8) {
      g.advance(0.1);
      t += 0.1;
    }
    // Crash 1: into the ground at speed (down to the ground under him, then the crash the wings make there).
    const crashHere = () => {
      g.advance(0.5);
      pl.pos.y = g.physics.groundHeight(pl.pos.x, pl.pos.z, pl.pos.y) + 0.3;
      pl.prevPos.copy(pl.pos);
      pl.vel.set(Math.sin(pl.heading) * 25, -6, Math.cos(pl.heading) * 25);
      pl._wingCrash(25, 0, 0, true);
      g.advance(0.05);
    };
    crashHere();
    const crash1 = { x: Math.round(pl.pos.x), z: Math.round(pl.pos.z), state: pl.state };
    g.advance(0.5);
    const tumbling = !!pl._ragdoll;
    T.press('interact'); // (E on the results card: again)
    g.advance(0.2);
    t = 0;
    while (C.run && C.run.phase !== 'running' && t < 8) {
      g.advance(0.1);
      t += 0.1;
    }
    const started = !!C.run;
    // Fly on a while, then crash 2 the same way.
    for (let k = 0; k < 30 && C.run; k++) g.advance(0.1);
    crashHere();
    const c2 = { x: pl.pos.x, z: pl.pos.z };
    g.advance(0.3);
    const after = { x: pl.pos.x, z: pl.pos.z };
    const r = { crash1, tumbling, started, jump: +Math.hypot(after.x - c2.x, after.z - c2.z).toFixed(1), toOld: +Math.hypot(after.x - crash1.x, after.z - crash1.z).toFixed(1), state: pl.state };
    if (C.run) C.abandon(true);
    C._closeResults();
    for (let k = 0; k < 80 && pl.state === 'knocked'; k++) g.advance(0.1);
    if (pl.state === 'dead') pl.respawn();
    pl.health = pl.maxHealth;
    return r;
  });
  record('retried from the results card while the crash ragdoll tumbles: the next crash stays where it happens', rag.started && rag.jump < 8 && rag.toOld > 30, rag);
  // The one-handed swap: cut by the key, the rifle comes back; no stale drive-by memory for the next car.
  const hand = await p.evaluate(() => {
    const g = VH.game;
    const pl = g.player;
    const cb = g.combat;
    pl.teleport(1420, -30, 0);
    g.advance(0.2);
    cb.giveWeapon('rifle', 60, true);
    cb.giveWeapon('pistol', 60, true);
    cb.select('rifle');
    g.advance(0.2);
    T.press('jetpack');
    g.advance(0.2);
    const lit = { jet: !!pl.jet, w: cb.current, pre: cb._preDriveby };
    T.press('jetpack');
    g.advance(0.2);
    return { lit, cut: { jet: !!pl.jet, w: cb.current, pre: cb._preDriveby } };
  });
  record('lit holding the rifle: a one-handed gun, and cut by the key the rifle is back (no stale drive-by swap for the next car)', hand.lit.jet && hand.lit.w !== 'rifle' && !hand.lit.pre && !hand.cut.jet && hand.cut.w === 'rifle' && !hand.cut.pre, hand);
  // The lifts and the ride up refuse during a job (as the shuttle does); online the shop's props are seen (they are solid) and nothing of it is on the map.
  const busy = await p.evaluate((L) => {
    const g = VH.game;
    const pl = g.player;
    const S = g.skySports;
    const m0 = pl.money;
    const yaw = Math.atan2(L.roof.x - L.at.x, L.roof.z - L.at.z);
    pl.teleport(L.at.x - Math.sin(yaw) * 1.2, L.at.z - Math.cos(yaw) * 1.2, yaw, 0);
    g.advance(0.3);
    // (A stand-in shift, only for the moment of asking: the odd-job system itself isn't stepped with it.)
    const had = g.oddJobs.shift;
    if (!had) g.oddJobs.shift = { fake: true };
    const busyNow = S.busy();
    S._ride(L);
    if (!had) g.oddJobs.shift = null;
    return { busy: busyNow, paid: m0 - pl.money, after: S.busy() };
  }, L3[0]);
  await sleep(600);
  busy.y = await p.evaluate(() => (VH.game.advance(0.3), Math.round(VH.game.player.pos.y)));
  record('a roof lift refuses on a job (an odd-job shift): not taken up, not charged', busy.busy && busy.y < 20 && busy.paid === 0 && !busy.after, busy);
  const online = await p.evaluate(() => {
    const g = VH.game;
    const S = g.skySports;
    const pl = g.player;
    pl.teleport(1395, -85, -Math.PI / 2);
    g.advance(0.2);
    const real = g.mp;
    g.mp = Object.assign(Object.create(real || {}), { active: true });
    let r;
    try {
      S.update(0.016);
      const out = [];
      S.blips(out, false);
      // (The lift doors stay, and so do their prompts: they say the lift is the story game's, and E says so: lift-test.mjs.)
      r = { shop: S.shop.visible, boards: S.boards.visible, blips: out.length, lifts: S.liftItems.every((it) => it.enabled && /in the story game/.test(it.label)), counter: S.counterItem.enabled };
    } finally {
      g.mp = real;
    }
    S.update(0.016);
    r.liftsBack = S.liftItems.every((it) => it.enabled && /BASE jump off/.test(it.label));
    return r;
  });
  record('online: Hangar 2\'s props are seen (they are solid), no Cloudbreak blips, the counter inert, the lift doors say they are the story game\'s; offline again the lifts work', online.shop && online.boards && online.blips === 0 && online.lifts && !online.counter && online.liftsBack, online);
  // The rig bought at the counter is kept in the save; stats: a jetpack descent is no fall, a fold and spread is one flight.
  const kept = await p.evaluate(() => {
    const g = VH.game;
    const S = g.skySports;
    const pl = g.player;
    S.owned = false;
    pl.hasWingsuit = false;
    pl.chutePack = true;
    const data = JSON.parse(JSON.stringify(g.saveSystems()));
    pl.respawn();
    const gone = pl.chutePack;
    g.loadSystems(data);
    const r = { saved: data.sky.rig, gone, back: pl.chutePack };
    S.owned = pl.hasWingsuit = true;
    return r;
  });
  record('a parachute rig bought at the counter is kept in the save', kept.saved && !kept.gone && kept.back, kept);
  const stats = await p.evaluate(() => {
    const g = VH.game;
    const pl = g.player;
    const S = g.skySports;
    // Up 60 m on the pack and gently down again: no 60 m fall.
    pl.teleport(1420, -30, 0);
    g.advance(0.2);
    pl.stats.longestFall = 0;
    T.press('jetpack');
    g.advance(0.2);
    T.press('jump');
    g.advance(0.1);
    T.hold('jump');
    g.advance(6);
    T.release();
    const top = pl.pos.y;
    T.hold('crouch');
    for (let k = 0; k < 120 && !pl.grounded; k++) g.advance(0.1);
    T.release();
    g.advance(0.3);
    T.press('jetpack');
    g.advance(0.2);
    const fall = pl.stats.longestFall;
    // A wingsuit flight, folded and spread again: still one flight.
    SKY.wing(1500, 700, 200, Math.PI, 45, -0.35);
    const f0 = S.flights;
    g.advance(3);
    T.press('wingsuit');
    g.advance(0.6);
    T.press('wingsuit');
    g.advance(3);
    const r = { top: Math.round(top), fall: +fall.toFixed(1), flights: S.flights - f0, longest: Math.round(S._flight ? S._flight.d : 0) };
    T.press('parachute');
    for (let k = 0; k < 400 && pl.state === 'air'; k++) g.advance(0.25);
    if (pl.state === 'dead') pl.respawn();
    pl.health = pl.maxHealth;
    return r;
  });
  record('stats: down from 60 m on the jetpack is no "longest fall"; folding and spreading the wings is one flight that goes on', stats.top > 50 && stats.fall < 5 && stats.flights === 0 && stats.longest > 200, stats);
}

// --------------------------------------------------------------- saves
if (part('save')) {
  const sv = await p.evaluate(() => {
    const g = VH.game;
    const S = g.skySports;
    S.owned = true;
    S.jetFound = true;
    S.flights = Math.max(3, S.flights);
    const data = JSON.parse(JSON.stringify(g.saveSystems()));
    g.newGame();
    g.advance(1);
    const fresh = { owned: S.owned, jet: S.jetFound, has: g.player.hasWingsuit, hasJ: g.player.hasJetpack, pin: g.player.skyPin, lit: !!g.player.jet };
    g.loadSystems(data);
    const loaded = { owned: S.owned, jet: S.jetFound, has: g.player.hasWingsuit, hasJ: g.player.hasJetpack, flights: S.flights, holder: S.jetHolder.visible };
    let oldOk = true;
    try {
      const old = JSON.parse(JSON.stringify(data));
      delete old.sky;
      g.loadSystems(old);
    } catch (e) {
      oldOk = String(e);
    }
    const old = { owned: S.owned, has: g.player.hasWingsuit, ok: oldOk };
    return { saved: data.sky, fresh, loaded, old };
  });
  record('a new game clears it all; the save keeps the wingsuit, the rocket pack and the stats; an old save without them loads',
    !sv.fresh.owned && !sv.fresh.has && !sv.fresh.hasJ && !sv.fresh.lit && sv.loaded.owned && sv.loaded.has && sv.loaded.hasJ && sv.loaded.flights >= 3 && !sv.loaded.holder && sv.old.ok === true && !sv.old.owned && !sv.old.has, sv);
  const title = await p.evaluate(() => {
    const g = VH.game;
    g.player.jet = { lit: true, thrust: 0.6, boost: 0, air: 0 };
    g.player.skyPin = true;
    g.toTitle();
    const r = { jet: g.player.jet, pin: g.player.skyPin };
    g.newGame();
    g.advance(1);
    return r;
  });
  record('back to the title: no jetpack lit, nobody pinned in the air', !title.jet && !title.pin, title);
}

// --------------------------------------------------------------- the wire
if (part('mp')) {
  const mp = await p.evaluate(() => {
    const W = VH.Wingsuit;
    const x = W.packWire(-0.45, 0.6);
    const o = { a: 0, b: 0 };
    const isWing = W.unpackWire(x, o);
    const s = { a: 0, b: 0 };
    const olderGame = VH.Skydive.unpackWire(x, s); // (an older game: not its range, a plain freefall)
    const plain = W.unpackWire(VH.Skydive.packWire(0.5, 0.5), { a: 0, b: 0 });
    // Another player's wingsuit drawn by the puppets.
    const g = VH.game;
    const P = new VH.MPPuppets({ game: g });
    const r = P.addPlayer(7, 'Tester', null);
    r.mode = 1;
    r.extra = x;
    r.pos.set(1400, 300, -200);
    r.vel.set(0, -18, 45);
    r.heading = 0;
    for (let i = 0; i < 40; i++) P._pose(r, 1 / 30, 30);
    const shown = { wing: +(r.sky ? r.sky.wing : 0).toFixed(2), mesh: !!(r.wings && r.wings.mesh.visible) };
    r.mode = 10;
    r.extra = VH.Skydive.packWire(0, 0);
    for (let i = 0; i < 60; i++) P._pose(r, 1 / 30, 30);
    const after = { wing: +(r.sky ? r.sky.wing : 0).toFixed(2), mesh: !!(r.wings && r.wings.mesh.visible) };
    P.removePlayer(7);
    P.dispose && P.dispose();
    return { x, isWing, gam: +o.a.toFixed(2), roll: +o.b.toFixed(2), olderGame, plain, shown, after, wingsGone: !r.wings };
  });
  record('online: the wingsuit goes on the wire in the freefall field (path and bank), an older game reads a plain freefall, and another player\'s wings are drawn and folded',
    mp.isWing && Math.abs(mp.gam + 0.45) < 0.1 && Math.abs(mp.roll - 0.6) < 0.13 && !mp.olderGame && !mp.plain && mp.shown.wing > 0.8 && mp.shown.mesh && !mp.after.mesh && mp.wingsGone, mp);
}

record('no page errors', errs.length === 0, errs.slice(0, 5));
await b.close();
if (SHOTS && pics.length) {
  try {
    execSync('convert ' + pics.map((f) => '"' + f + '"').join(' ') + ' -resize 640x360 -append "' + OUT + 'sky-sheet.png"');
    console.log('  contact sheet: ' + OUT + 'sky-sheet.png');
  } catch (e) {
    console.log('  (no contact sheet: ' + e.message.split('\n')[0] + ')');
  }
}
const failed = results.filter((r) => !r.ok);
console.log('\n' + (results.length - failed.length) + '/' + results.length + ' passed' + (failed.length ? '; FAILED: ' + failed.map((f) => f.name).join(' | ') : ''));
process.exit(failed.length ? 1 : 0);
