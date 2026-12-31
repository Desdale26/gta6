/*
 * tools/lift-test.mjs — the roof lifts' doors (skysports.js LIFTS, _buildLifts): can a player find one, walk up to it and ride up?
 *
 *   cd /home/user/gta6 && timeout 900 nice -n -10 node vicehaven/tools/lift-test.mjs
 *   SHOTS=1 ...   also writes pictures (lift-*.png) to SHOTS_DIR (default <os tmp>/vicehaven-shots): each door from about 15 m
 *                 by day and by night, the prompt showing, the map with a lift's blip
 *
 * From a new game (the opening skipped, as headless.mjs boots it), for each of the three lifts: stands about 25 m out on the street
 * side (straight out from the door, and again off to either side), WALKS to the door on the real W key, steering by turning the
 * camera towards the ring (as a player does with the mouse), until the "Roof lift" prompt shows; then on up to the doors, facing
 * them, until he stops against them (the prompt still up), and E there: on the roof, a rig on his back, $40 paid. Then the doors themselves (drawn near, hidden far; the beam from down the street; the prompt anywhere in the ring
 * whichever way he faces; solid; nothing else's prompt in the ring), the phone row, the checklist, the blips at the
 * doors, and the refusals that keep the prompt: wanted (the concierge), short of money, on a job, and Online (the door says the
 * lift is the story game's and E says so). Prints PASS/FAIL; exit code 1 on a FAIL.
 */
import { boot, shot, still } from './headless.mjs';

const results = [];
function record(name, ok, detail) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  — ' + JSON.stringify(detail) : ''));
}
const SHOTS = !!process.env.SHOTS;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pics = [];

const { b, p, errs } = await boot(1280, 720, 'medium');
const adv = (s) => p.evaluate((s) => VH.game.advance(s), s);
await p.evaluate(() => VH.settings.set('gameplay.skydiveCine', 'off'));

await p.evaluate(() => {
  const g = VH.game;
  window.LIFT = {
    /** Back on the street, healthy, nothing after him, the lifts' cooldowns cleared. */
    ground(x, z, yaw) {
      const pl = g.player;
      T.release();
      g.input.pressQueue.clear();
      if (pl.state === 'dead') pl.respawn();
      if (pl.parachute) pl._endSky ? pl._endSky() : (pl.parachute = null);
      pl.state = 'ground';
      pl.health = pl.maxHealth;
      g.police.reset();
      for (const L of VH.SkySports.LIFTS) g.interaction.cooldowns.delete('sky_lift_' + L.id);
      pl.teleport(x, z, yaw, g.physics.groundHeight(x, z, 3));
      g.cameraRig.yaw = yaw;
      g.cameraRig.snapBehind(pl);
      g.advance(0.2);
    },
    hud() {
      const h = g.hud;
      return { prompt: h.prompt.classList.contains('visible') ? h.promptLabel.textContent : '', toast: h.toast.classList.contains('visible') ? h.toast.textContent : '' };
    },
    /** Walk at the ring on the real W key, the camera turned at it every 0.1 s; stop once the prompt for this lift is up. */
    walk(L, maxT) {
      const pl = g.player;
      const out = { t: 0, steps: 0 };
      T.hold('moveForward');
      for (let t = 0; t < maxT; t += 0.1) {
        g.cameraRig.yaw = Math.atan2(L.at.x - pl.pos.x, L.at.z - pl.pos.z);
        g.advance(0.1);
        out.t = +(t + 0.1).toFixed(1);
        const cur = g.interaction.current;
        if (cur && cur.id === 'sky_lift_' + L.id) break;
      }
      T.release();
      g.advance(0.15); // (he stops)
      const cur = g.interaction.current;
      out.item = cur ? cur.id : null;
      out.label = LIFT.hud().prompt;
      out.fromRing = +Math.hypot(pl.pos.x - L.at.x, pl.pos.z - L.at.z).toFixed(2);
      out.fromDoor = +Math.hypot(pl.pos.x - L.door.x, pl.pos.z - L.door.z).toFixed(2);
      out.state = pl.state;
      return out;
    },
    /** Then keep on at the doors themselves (facing them, W held) until he stops against them: the prompt must still be up. */
    toDoor(L, maxT) {
      const pl = g.player;
      const out = { t: 0, gone: 0 };
      T.hold('moveForward');
      let last = Infinity;
      for (let t = 0; t < maxT; t += 0.1) {
        g.cameraRig.yaw = Math.atan2(L.door.x - pl.pos.x, L.door.z - pl.pos.z);
        g.advance(0.1);
        out.t = +(t + 0.1).toFixed(1);
        const cur = g.interaction.current;
        if (!(cur && cur.id === 'sky_lift_' + L.id)) out.gone++;
        const d = Math.hypot(pl.pos.x - L.door.x, pl.pos.z - L.door.z);
        if (last - d < 0.01) break; // (against the doors)
        last = d;
      }
      T.release();
      g.advance(0.15);
      const cur = g.interaction.current;
      out.item = cur ? cur.id : null;
      out.label = LIFT.hud().prompt;
      out.fromDoor = +Math.hypot(pl.pos.x - L.door.x, pl.pos.z - L.door.z).toFixed(2);
      out.facing = +Math.cos(pl.heading - Math.atan2(-L.door.nx, -L.door.nz)).toFixed(2);
      return out;
    },
    st() {
      const pl = g.player;
      return { y: +pl.pos.y.toFixed(1), x: +pl.pos.x.toFixed(1), z: +pl.pos.z.toFixed(1), state: pl.state, money: pl.money, rig: !!pl.chutePack };
    },
  };
});

const LIFTS = await p.evaluate(() => VH.SkySports.LIFTS);

// ------------------------------------------------------------ walk up to each door and ride up
for (const L of LIFTS) {
  // About 25 m out from the door on the street side: straight out, and 40 degrees off to either side.
  for (const off of [0, 0.7, -0.7]) {
    const out = Math.atan2(L.door.nx, L.door.nz) + off;
    const sx = L.door.x + Math.sin(out) * 25;
    const sz = L.door.z + Math.cos(out) * 25;
    await p.evaluate(([x, z, L]) => LIFT.ground(x, z, Math.atan2(L.at.x - x, L.at.z - z)), [sx, sz, L]);
    const before = await p.evaluate(() => VH.game.interaction.current && VH.game.interaction.current.id);
    const w = await p.evaluate((L) => LIFT.walk(L, 25), L);
    const ok = !before && w.item === 'sky_lift_' + L.id && /^Roof lift: BASE jump off /.test(w.label) && w.label.includes(L.name) && w.label.includes('$40');
    record('walking up to ' + L.name + "'s door from 25 m (" + (off ? (off > 0 ? '40° to one side' : '40° to the other') : 'straight out from it') + '): the prompt shows', ok, { start: [Math.round(sx), Math.round(sz)], before, ...w });
    if (off === 0 && SHOTS) {
      await p.evaluate((L) => {
        const g = VH.game;
        g.cameraRig.yaw = Math.atan2(L.door.x - g.player.pos.x, L.door.z - g.player.pos.z);
        g.cameraRig.pitch = -0.05;
        g.advance(0.3);
      }, L);
      const f = await shot(p, 'lift-prompt-' + L.id);
      pics.push(f);
      console.log('  picture: ' + f);
    }
    if (off !== 0) continue;
    // On up to the doors (where a player stops): the prompt stays all the way, and E is pressed there, facing them.
    const dw = await p.evaluate((L) => LIFT.toDoor(L, 6), L);
    record('walking on up to ' + L.name + "'s doors, facing them: the prompt stays all the way, still up against the doors", dw.fromDoor < 1.2 && dw.facing > 0.9 && dw.gone === 0 && dw.item === 'sky_lift_' + L.id && /^Roof lift: BASE jump off /.test(dw.label), dw);
    // E: up to the roof, pressed at the doors (the lift's fade is on a real-time timer).
    await p.evaluate(() => {
      const g = VH.game;
      g.player.money = 1000;
      g.player.chutePack = false;
      window.__paid = [];
      if (!window.__payOff) window.__payOff = VH.events.on('money:changed', (e) => window.__paid && window.__paid.push([e.delta, e.reason]));
      T.press('interact');
      g.advance(0.1);
    });
    await sleep(700);
    await adv(0.5);
    const r = await p.evaluate((L) => ({ ...LIFT.st(), roof: +Math.hypot(VH.game.player.pos.x - L.roof.x, VH.game.player.pos.z - L.roof.z).toFixed(2), paid: window.__paid.slice() }), L);
    // (Paid: the lift's own charge. Anything else in those seconds, a bag of cash found or a rep payout, is not the lift's.)
    const lift = r.paid.filter(([d, why]) => why === 'roof lift');
    record('E against ' + L.name + "'s doors: on the roof (" + r.y + ' m), a rig on his back, $40 paid', r.y > 100 && r.state === 'ground' && r.roof < 3 && r.rig && lift.length === 1 && lift[0][0] === -40, r);
  }
}

// ------------------------------------------------------------ the doors themselves
const doors = await p.evaluate(() => {
  const g = VH.game;
  const S = g.skySports;
  const pl = g.player;
  const out = { lifts: S.lifts.length, meshes: 0, far: null, near: null, solid: [], clear: [], others: [], blips: [] };
  LIFT.ground(1395, -85, 0);
  S.update(0.016);
  out.far = S.lifts.map((D) => D.body.visible || D.boards.visible || D.ring.visible || D.beam.visible);
  for (const D of S.lifts) out.meshes += [D.body, D.boards, D.ring, D.beam].length;
  // Standing anywhere in the ring or against the doors, facing the doors, side-on or facing away: the prompt shows.
  out.grid = [];
  for (const D of S.lifts) {
    const L = D.L;
    const k = L.door;
    const toDoor = Math.atan2(-k.nx, -k.nz);
    for (const r of [0.6, 1.2, 1.8, 2.5, 3.2, 4.0]) {
      for (const side of [0, 1.4, -1.4]) {
        for (const [face, yaw] of [['door', toDoor], ['side', toDoor + Math.PI / 2], ['away', toDoor + Math.PI]]) {
          const x = k.x + k.nx * r + k.nz * side;
          const z = k.z + k.nz * r - k.nx * side;
          pl.teleport(x, z, yaw, g.physics.groundHeight(x, z, 3));
          g.interaction.update();
          const cur = g.interaction.current;
          if (!(cur && cur.id === 'sky_lift_' + L.id)) out.grid.push([L.id, r, side, face, cur ? cur.id : null]);
        }
      }
    }
  }
  out.gridN = S.lifts.length * 6 * 3 * 3;
  for (const D of S.lifts) {
    const L = D.L;
    LIFT.ground(L.at.x, L.at.z, 0);
    S.update(0.016);
    out.near = (out.near || []).concat(D.body.visible && D.boards.visible && D.ring.visible && !D.beam.visible);
    // The beam over the ring: up from down the street (60 m out), not close to, not on a story job.
    LIFT.ground(L.at.x + L.door.nx * 60, L.at.z + L.door.nz * 60, 0);
    S.update(0.016);
    const run = g.missions.run;
    g.missions.run = { fake: true };
    S.update(0.016);
    const onJob = D.beam.visible;
    g.missions.run = run;
    S.update(0.016);
    out.beam = (out.beam || []).concat(D.beam.visible && !onJob);
    LIFT.ground(L.at.x, L.at.z, 0);
    // Walking into the door's frame stops him (the pillars, the portal); the ring itself is clear to stand in.
    const ph = g.physics;
    const k = L.door;
    out.solid.push(ph.overlaps(k.x + k.nx * 0.3 + k.nz * 2.0, k.z + k.nz * 0.3 + k.nx * 2.0, 0.2, 0.5, 1.5) && ph.overlaps(k.x + k.nx * 0.15, k.z + k.nz * 0.15, 0.1, 0.5, 1.5));
    out.clear.push(!ph.overlaps(L.at.x, L.at.z, 0.6, 0.45, 1.9));
    // Nothing else's prompt reaches into the ring.
    out.others.push(g.interaction.items.filter((it) => it.enabled && it.kind !== 'skyLift' && Math.hypot(it.x - L.at.x, it.z - L.at.z) < it.radius + 3.2).map((it) => it.id));
  }
  const bl = [];
  S.blips(bl, false);
  out.blips = bl.filter((x) => x.type === 'skybase').map((x) => [x.x, x.z]);
  out.blipsAtRings = S.lifts.every((D) => out.blips.some(([x, z]) => Math.hypot(x - D.L.at.x, z - D.L.at.z) < 0.01));
  return out;
});
record('each door is four meshes, hidden from far off (Paloma Field) and drawn near (the beam not close to)', doors.lifts === 3 && doors.meshes === 12 && doors.far.every((v) => !v) && doors.near.every(Boolean), { meshes: doors.meshes, far: doors.far, near: doors.near });
record('the beam over each ring shows from 60 m down the street, and not on a story job', doors.beam.length === 3 && doors.beam.every(Boolean), doors.beam);
record('the prompt shows anywhere in the ring and against the doors, facing the doors, side-on or away (' + doors.gridN + ' spots)', doors.grid.length === 0, doors.grid.slice(0, 12));
record('the doors are solid and the rings are clear to stand in', doors.solid.every(Boolean) && doors.clear.every(Boolean), { solid: doors.solid, clear: doors.clear });
record("no other prompt reaches into a lift's ring", doors.others.every((o) => o.length === 0), doors.others);
record('the map and radar blips (and so the GPS) are at the doors', doors.blips.length === 3 && doors.blipsAtRings, doors.blips);

// ------------------------------------------------------------ the phone and the checklist
const misc = await p.evaluate(() => {
  const g = VH.game;
  const S = g.skySports;
  const owned = S.owned;
  S.owned = false;
  const rows = [];
  S.phoneItems((r) => rows.push(r.id));
  S.owned = owned;
  return { rows, ticked: !!g.hud.checklist.interact };
});
record("the phone's Jobs app has a BASE jump row without a wingsuit", misc.rows.includes('sky:lift') && misc.rows.includes('sky:shop'), misc.rows);
record("riding a lift does not tick the checklist's 'Use a vending machine or the city guide'", !misc.ticked, misc);

// ------------------------------------------------------------ refusals keep the prompt
const L0 = LIFTS[0];
const refuse = async (name, setup, undo, want) => {
  const r = await p.evaluate(([L, setup, undo]) => {
    const g = VH.game;
    const pl = g.player;
    LIFT.ground(L.at.x + L.door.nx * 1.5, L.at.z + L.door.nz * 1.5, Math.atan2(-L.door.nx, -L.door.nz));
    pl.money = 1000;
    // (Set up only for the moment of asking, as sky-test.mjs does: a stand-in shift isn't one the odd-job system could step.)
    new Function('g', setup)(g);
    g.interaction.update();
    const label = LIFT.hud().prompt;
    const m0 = pl.money;
    T.press('interact');
    g.interaction.update();
    const toast = g.hud.toast.textContent;
    const after = pl.money;
    new Function('g', undo)(g);
    window.__ref = { label, m0, after, toast };
    return true;
  }, [L0, setup, undo]);
  await sleep(700);
  const o = await p.evaluate(() => {
    VH.game.advance(0.3);
    return Object.assign({}, window.__ref, LIFT.st());
  });
  record(name, r && /Roof lift/.test(o.label) && want.test(o.toast) && o.y < 20 && o.after === o.m0, o);
};
await refuse('wanted: the prompt still shows, E says the concierge will not let him up (not taken, not charged)', 'g.police.setLevel(1, "test");', 'g.police.reset();', /concierge/);
await refuse('short of money: the prompt still shows, E says how much it is', 'g.player.money = 10;', 'g.player.money = 1000;', /You need \$40/);
await refuse('on a job (an odd-job shift): the prompt still shows, E says finish it first', 'g.oddJobs._realShift = g.oddJobs.shift; g.oddJobs.shift = { fake: true };', 'g.oddJobs.shift = g.oddJobs._realShift || null;', /finish what you are doing/);

// ------------------------------------------------------------ Online: the door is there and says so
const online = await p.evaluate((L) => {
  const g = VH.game;
  const S = g.skySports;
  const pl = g.player;
  LIFT.ground(L.at.x + L.door.nx * 1.5, L.at.z + L.door.nz * 1.5, Math.atan2(-L.door.nx, -L.door.nz));
  pl.money = 1000;
  const real = g.mp;
  g.mp = Object.assign(Object.create(real || {}), { active: true });
  const out = {};
  try {
    S.update(0.016);
    g.interaction.update();
    out.label = LIFT.hud().prompt;
    out.item = g.interaction.current && g.interaction.current.id;
    out.drawn = S.lifts.find((D) => D.L.id === L.id).boards.visible;
    const bl = [];
    S.blips(bl, false);
    out.blips = bl.length;
    T.press('interact');
    g.interaction.update();
    out.toast = g.hud.toast.textContent;
    out.y = +pl.pos.y.toFixed(1);
    out.money = pl.money;
  } finally {
    g.mp = real;
  }
  S.update(0.016);
  g.interaction.update();
  out.labelBack = LIFT.hud().prompt;
  return out;
}, LIFTS[1]);
await sleep(700);
online.yAfter = await p.evaluate(() => (VH.game.advance(0.2), +VH.game.player.pos.y.toFixed(1)));
record('Online: the door is drawn, its prompt says the lift is in the story game, E says so too (not taken, not charged), no blips',
  online.drawn && online.item === 'sky_lift_' + LIFTS[1].id && /in the story game/.test(online.label) && /Roof lifts are in the story game/.test(online.toast) && online.money === 1000 && online.yAfter < 20 && online.blips === 0, online);
record('offline again the prompt is the BASE jump with its price', /^Roof lift: BASE jump off .*\$40/.test(online.labelBack), online.labelBack);

// ------------------------------------------------------------ pictures
if (SHOTS) {
  // (The stills without the HUD's cards over them.)
  const bare = await p.addStyleTag({ content: 'body > *:not(canvas) { visibility: hidden !important; }' });
  for (const [hour, tag] of [[13, 'day'], [22.5, 'night']]) {
    await p.evaluate((h) => {
      const g = VH.game;
      g.environment.clockRunning = false;
      g.environment.setTime(h);
    }, hour);
    for (const L of LIFTS) {
      // About 15 m out and a little off to the side, at eye height.
      const out = Math.atan2(L.door.nx, L.door.nz) + 0.35;
      const cx = L.door.x + Math.sin(out) * 15;
      const cz = L.door.z + Math.cos(out) * 15;
      await p.evaluate(([x, z]) => LIFT.ground(x, z, 0), [cx, cz]);
      const f = await still(p, 'lift-' + tag + '-' + L.id, [cx, 1.8, cz, L.door.x, 3.2, L.door.z, 60], { hideJay: true });
      pics.push(f);
      console.log('  picture: ' + f);
    }
  }
  await bare.evaluate((el) => el.remove());
  // The map: each lift's blip picked (its card, the route there), from a street a block or two away.
  for (const [L, ox, oz] of [[L0, -60, 90], [LIFTS[1], 40, 120]]) {
    const card = await p.evaluate(([L, ox, oz]) => {
      const g = VH.game;
      g.environment.setTime(13);
      LIFT.ground(L.at.x + ox, L.at.z + oz, Math.PI);
      g.toggleMap();
      g.advance(0.2);
      const V = g.minimap.view;
      const t = (V.state.blips || []).find((x) => x.type === 'skybase' && Math.hypot(x.x - L.at.x, x.z - L.at.z) < 0.01);
      if (t) V._select(t, true);
      for (let i = 0; i < 20; i++) g.advance(0.05);
      return t ? V._card.textContent.slice(0, 160) : null;
    }, [L, ox, oz]);
    const f = await shot(p, 'lift-map-' + L.id);
    pics.push(f);
    console.log('  picture: ' + f + '  card: ' + card);
    await p.evaluate(() => VH.game.toggleMap());
  }
}

const pageErrs = errs.filter((e) => !/favicon|WebGL|GPU stall/i.test(e));
record('no page errors', pageErrs.length === 0, pageErrs.slice(0, 5));
await b.close();
const failed = results.filter((r) => !r.ok);
console.log('\n' + (results.length - failed.length) + '/' + results.length + ' passed' + (pics.length ? '; pictures: ' + pics.length : ''));
process.exit(failed.length ? 1 : 0);
