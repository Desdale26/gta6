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
 * doors, and the refusals that keep the prompt: short of money (wanted or not), on a job, and Online (the door says the
 * lift is the story game's and E says so).
 *
 * Wanted (police.js RoofChase): at two stars up Vicehaven Tower and Northgate One (and three up Ardent Tower) the lift still
 * goes, the concierge looks the other way, the heat is kept and dispatch says which tower; ROOF.delay seconds later officers
 * climb out of the roof hatch and stand on the roof (on its height, not falling, not off the edge); a man who stays put is
 * cuffed up there; one who runs off the edge (W + Shift, Space at the parapet) is in a skydive, Q spreads the wings (the
 * Elevator Pitch achievement), dispatch says he jumped, the officers stop at the edge and, once he has gone, go back down
 * the hatch; at four stars the helicopter comes up over the roof. The hatches are solid no higher than drawn (Ardent's slope
 * too), and the heat put back by Continue up on a roof brings the officers up again. Prints PASS/FAIL; exit code 1 on a FAIL.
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
await refuse('short of money: the prompt still shows, E says how much it is', 'g.player.money = 10;', 'g.player.money = 1000;', /You need \$40/);
await refuse('wanted and short of money: still says how much it is (not taken)', 'g.police.setLevel(2, "test"); g.player.money = 10;', 'g.police.reset(); g.player.money = 1000;', /You need \$40/);
await refuse('on a job (an odd-job shift): the prompt still shows, E says finish it first', 'g.oddJobs._realShift = g.oddJobs.shift; g.oddJobs.shift = { fake: true };', 'g.oddJobs.shift = g.oddJobs._realShift || null;', /finish what you are doing/);

// ------------------------------------------------------------ wanted: up the lift with the police after him
await p.evaluate(() => {
  const g = VH.game;
  const R = VH.Police.ROOF;
  window.__radio = [];
  const d = g.dialogue;
  if (!d.__liftWrap) {
    d.__liftWrap = true;
    const o = d.radio.bind(d);
    d.radio = (n, t, v) => {
      window.__radio.push([+g.time.toFixed(2), t]);
      return o(n, t, v);
    };
  }
  window.__arrested = 0;
  if (!window.__arrOff) window.__arrOff = VH.events.on('player:arrested', () => window.__arrested++);
  /** The officers who came up the hatch: where they are and what they are doing. */
  LIFT.roofCops = () => g.police.officers.filter((a) => a.brain instanceof VH.Police.RoofOfficerBrain && !a.removed).map((a) => ({
    x: +a.pos.x.toFixed(2), y: +a.pos.y.toFixed(2), z: +a.pos.z.toFixed(2), held: !!a.held, dead: a.dead, under: +g.physics.groundHeight(a.pos.x, a.pos.z, a.pos.y + 0.5).toFixed(2), leaving: !!a.brain.run.leave,
  }));
  /** E at the lift's ring at this heat (the ride's fade runs on a real-time timer: then LIFT.up). */
  LIFT.ask = (L, lvl) => {
    const pl = g.player;
    LIFT.ground(L.at.x + L.door.nx * 1.5, L.at.z + L.door.nz * 1.5, Math.atan2(-L.door.nx, -L.door.nz));
    pl.money = 1000;
    pl.health = pl.maxHealth;
    if (g.combat && g.combat.inventory.fists) g.combat.select('fists'); // (unarmed: at two stars they cuff, not shoot)
    g.police.setLevel(lvl, 'test');
    g.advance(0.2);
    window.__radio.length = 0;
    T.press('interact');
    g.interaction.update();
    return { toast: g.hud.toast.textContent, m0: 1000 };
  };
  LIFT.up = (L) => {
    g.advance(0.05);
    const pl = g.player;
    return { ...LIFT.st(), lvl: g.police.level, roof: +Math.hypot(pl.pos.x - L.roof.x, pl.pos.z - L.roof.z).toFixed(2), radio: window.__radio.map((r) => r[1]), run: !!g.police.roof.run, t0: g.time };
  };
  /** Stand there (no keys) until the first officer is out of the hatch, and on until `more` s after: when, how many, standing where. */
  LIFT.meet = (L, lvl, more) => {
    const t0 = g.time;
    const out = { first: null, cops: [], fell: 0, low: 0, heldMax: 0 };
    const y0 = g.player.pos.y;
    for (let t = 0; t < R.delay[lvl] + 6; t += 0.05) {
      g.advance(0.05);
      const c = LIFT.roofCops();
      out.heldMax = Math.max(out.heldMax, c.filter((a) => a.held).length);
      if (c.some((a) => !a.held)) {
        out.first = +(g.time - t0).toFixed(2);
        break;
      }
    }
    for (let t = 0; t < more; t += 0.05) {
      g.advance(0.05);
      for (const a of LIFT.roofCops()) {
        if (a.held) continue;
        if (a.y < y0 - 45 || a.y < a.under - 0.2) out.fell++;
        if (Math.abs(a.y - a.under) > 0.7) out.low++;
      }
    }
    out.cops = LIFT.roofCops();
    out.lvl = g.police.level;
    out.arrested = window.__arrested;
    out.y = +g.player.pos.y.toFixed(1);
    return out;
  };
  window.__jumpStats = { skyAt: null };
});

const ROOF = await p.evaluate(() => VH.Police.ROOF);
const rideWanted = async (L, lvl) => {
  const a = await p.evaluate(([L, lvl]) => LIFT.ask(L, lvl), [L, lvl]);
  await sleep(700);
  const u = await p.evaluate((L) => LIFT.up(L), L);
  return { ...a, ...u };
};
// (Those out of the hatch: the last may still be on its ladder.)
const roofCopsOK = (m) => m.cops.some((c) => !c.held) && m.cops.every((c) => c.held || (c.y > 200 && Math.abs(c.y - c.under) < 0.7)) && m.fell === 0;

// Two stars up Vicehaven Tower: up, met, cuffed.
{
  const L = LIFTS.find((l) => l.id === 'vhtower');
  const r = await rideWanted(L, 2);
  record('two stars, E at ' + L.name + "'s door: up he goes all the same ($40), the concierge looks away, the heat is kept",
    r.y > 200 && r.roof < 3 && r.money === r.m0 - 40 && r.lvl === 2 && /Concierge|The lift/.test(r.toast) && r.run, r);
  record('dispatch says he took the lift up ' + L.name, r.radio.some((t) => t.includes(L.name)), r.radio);
  const m = await p.evaluate(([L]) => LIFT.meet(L, 2, 2.5), [L]);
  record('officers climb out of the roof hatch ' + ROOF.delay[2] + ' s after him (between ' + (ROOF.delay[2] - 0.5) + ' and ' + (ROOF.delay[2] + ROOF.climb + 1) + ' s) and stand on the roof (its height, nobody falling)',
    m.first >= ROOF.delay[2] - 0.5 && m.first <= ROOF.delay[2] + ROOF.climb + 1 && m.heldMax >= 1 && roofCopsOK(m), m);
  const bust = await p.evaluate(() => {
    const g = VH.game;
    for (let t = 0; t < 8 && !window.__arrested; t += 0.05) g.advance(0.05);
    return { arrested: window.__arrested, cops: LIFT.roofCops().length, y: +g.player.pos.y.toFixed(1) };
  });
  await sleep(2600); // (the arrest's fade and release run on real-time timers)
  const after = await p.evaluate(() => (VH.game.advance(0.3), { lvl: VH.game.police.level, cops: LIFT.roofCops().length, run: !!VH.game.police.roof.run, y: +VH.game.player.pos.y.toFixed(1), lid: Object.values(VH.game.police.roof.hatches).every((H) => H.lid.rotation.x === 0) }));
  record('a man who stays put on the roof is cuffed up there; released at the precinct, no officers left on the roof, the hatches shut',
    bust.arrested === 1 && bust.y > 200 && after.lvl === 0 && after.cops === 0 && !after.run && after.y < 50 && after.lid, { bust, after });
}

// Two stars up Northgate One: met, then off the edge in the wingsuit with them behind him.
{
  const L = LIFTS.find((l) => l.id === 'northgate1');
  await p.evaluate(() => {
    const g = VH.game;
    g.player.hasWingsuit = g.skySports.owned = true;
  });
  const r = await rideWanted(L, 2);
  record('two stars, E at ' + L.name + "'s door: up he goes, the heat kept, dispatch names the tower",
    r.y > 200 && r.roof < 3 && r.money === r.m0 - 40 && r.lvl === 2 && r.radio.some((t) => t.includes(L.name)), r);
  // (Off as soon as they are out: a second or two next to them and he is cuffed.)
  const m = await p.evaluate(([L]) => LIFT.meet(L, 2, 0.3), [L]);
  record('officers out of the hatch on ' + L.name + ' in time, standing on the roof', m.first >= ROOF.delay[2] - 0.5 && m.first <= ROOF.delay[2] + ROOF.climb + 1 && roofCopsOK(m), m);
  // Off the edge: W and Shift held, Space now and then (the parapet), as a player runs at it.
  const roofY = r.y;
  const j = await p.evaluate(([L, roofY]) => {
    const g = VH.game;
    const pl = g.player;
    const out = { fell: 0, minCopY: 999, arrested0: window.__arrested };
    g.cameraRig.yaw = L.roof.yaw;
    T.hold(['moveForward', 'sprint']);
    let t = 0;
    for (; t < 10 && !pl.parachute; t += 0.05) {
      if (Math.round(t * 20) % 20 === 0) T.press('jump');
      g.cameraRig.yaw = L.roof.yaw;
      g.advance(0.05);
      for (const c of LIFT.roofCops()) out.minCopY = Math.min(out.minCopY, c.y);
    }
    T.release();
    out.t = +t.toFixed(2);
    out.sky = !!pl.parachute;
    out.lvl = g.police.level;
    g.advance(0.4);
    T.press('wingsuit');
    g.advance(0.3);
    const c = pl.parachute;
    out.wing = !!(c && c.wing && c.wing.on);
    out.base = g.achievements.has('wing_base');
    out.pitch = g.achievements.has('base_wanted');
    out.y = +pl.pos.y.toFixed(1);
    out.lvl2 = g.police.level;
    for (let k = 0; k < 30; k++) {
      g.advance(0.05);
      for (const q of LIFT.roofCops()) out.minCopY = Math.min(out.minCopY, q.y);
    }
    out.radio = window.__radio.map((q) => q[1]);
    out.cuffed = window.__arrested - out.arrested0 || !!g._arresting;
    out.cops = LIFT.roofCops();
    out.minCopY = +out.minCopY.toFixed(2);
    return out;
  }, [L, roofY]);
  record('off the edge with them behind him: a skydive, Q spreads the wings, still wanted, Elevator Pitch (and Off the Edge)', j.sky && j.wing && j.lvl === 2 && j.lvl2 === 2 && j.base && j.pitch && !j.cuffed, j);
  record('dispatch says he went off the roof in a wingsuit', j.radio.some((t) => /wingsuit/.test(t) && t.includes(L.name)), j.radio);
  record('the officers chase him to the edge and stop there (nobody off the roof)', j.cops.length > 0 && j.minCopY > roofY - 3 && j.cops.every((c) => c.y > roofY - 3 && Math.abs(c.y - c.under) < 0.7), { minCopY: j.minCopY, roofY, cops: j.cops });
  // Canopy out now (he comes down close by, inside 200 m): the officers up there are not left standing on the roof.
  const gone = await p.evaluate(() => {
    const g = VH.game;
    const pc = g.police.roof;
    T.press('parachute');
    let downs = 0;
    let t = 0;
    for (; t < 60; t += 0.1) {
      g.advance(0.1);
      downs = Math.max(downs, pc.climbers.filter((c) => !c.up).length);
      if (!LIFT.roofCops().length && !pc.run) break;
    }
    const pl = g.player;
    return { t: +t.toFixed(1), downs, cops: LIFT.roofCops().length, run: !!pc.run, state: pl.state, y: +pl.pos.y.toFixed(1), from: Math.round(Math.hypot(pl.pos.x - pc.hatches.northgate1.x, pl.pos.z - pc.hatches.northgate1.z)), lvl: g.police.level };
  });
  record('once he has gone the officers walk back to the hatch and go down it (none left on the roof)', gone.cops === 0 && !gone.run && gone.downs >= 1 && gone.t < ROOF.back + 25, gone);
}

// Three stars up Ardent Tower (its sloping roof): they stand on the slope.
{
  const L = LIFTS.find((l) => l.id === 'northgate2');
  const r = await rideWanted(L, 3);
  const m = await p.evaluate(([L]) => {
    VH.game.player.godMode = true; // (at three stars they shoot)
    return LIFT.meet(L, 3, 3);
  }, [L]);
  record('three stars up ' + L.name + ': officers out of the hatch on the sloping roof, standing on it', r.lvl === 3 && r.y > 200 && m.first >= ROOF.delay[3] - 0.5 && m.first <= ROOF.delay[3] + ROOF.climb + 1 && roofCopsOK(m) && m.cops.length >= 2, { r: { y: r.y, lvl: r.lvl }, m });
  await p.evaluate(() => (VH.game.player.godMode = false));
}

// The hatches' curbs: nothing solid above the curb drawn there (Ardent Tower's is on a 40° slope: stepped, no invisible ledge).
{
  const hs = await p.evaluate(() => {
    const g = VH.game;
    const ph = g.physics;
    const out = [];
    for (const id in g.police.roof.hatches) {
      const H = g.police.roof.hatches[id];
      // The curb drawn: the frame's top face, H.top at its middle, tilted with the roof (the mesh's own up axis).
      const e = H.mesh.matrixWorld.elements;
      const ux = e[4], uy = e[5], uz = e[6];
      let worst = -9;
      for (let i = -0.7; i <= 0.71; i += 0.1) {
        for (let j = -0.7; j <= 0.71; j += 0.1) {
          const drawn = H.top - (ux * i + uz * j) / uy;
          worst = Math.max(worst, ph.groundHeight(H.x + i, H.z + j, H.top + 3) - drawn);
        }
      }
      out.push({ id, slope: +Math.hypot(ux / uy, uz / uy).toFixed(2), worst: +worst.toFixed(2) });
    }
    return out;
  });
  record('each roof hatch is solid no higher than its curb is drawn, on the slope too (worst within 0.05 m)', hs.length === 3 && hs.every((h) => h.worst < 0.05), hs);
}

// Continued from a save made up on a roof, wanted: the heat comes back (main.js setLevel 'save') and so do the officers.
{
  const L = LIFTS.find((l) => l.id === 'northgate1');
  const c = await p.evaluate(([L, ROOF]) => {
    const g = VH.game;
    LIFT.ground(L.at.x, L.at.z, 0);
    const pl = g.player;
    pl.teleport(L.roof.x, L.roof.z, L.roof.yaw, g.physics.groundHeight(L.roof.x, L.roof.z, 400));
    g.advance(0.3);
    window.__radio.length = 0;
    g.police.setLevel(1, 'save');
    g.police._sawPlayer();
    const run = !!g.police.roof.run;
    let t = 0;
    let out = 0;
    for (; t < ROOF.delay[1] + 4; t += 0.05) {
      g.advance(0.05);
      out = LIFT.roofCops().filter((a) => !a.held).length;
      if (out) break;
    }
    const st = { run, t: +t.toFixed(1), out, seen: g.police.seen, lvl: g.police.level, liftCall: window.__radio.some((q) => /lift/i.test(q[1])) };
    LIFT.ground(L.at.x, L.at.z, 0);
    return st;
  }, [L, ROOF]);
  record('Continue with the heat on a roof: the roof chase picks up again (officers up the hatch, no lobby-camera call)', c.run && c.out >= 1 && c.seen && c.lvl === 1 && !c.liftCall, c);
}

// Four stars up Vicehaven Tower: the helicopter comes up over the roof.
{
  const L = LIFTS.find((l) => l.id === 'vhtower');
  const r = await rideWanted(L, 4);
  const h = await p.evaluate(([L, roofY]) => {
    const g = VH.game;
    g.player.godMode = true;
    let t = 0;
    let best = null;
    for (; t < 25; t += 0.1) {
      g.advance(0.1);
      const H = g.police.heli;
      if (H && H.tracking && H.pos.y > roofY + 5 && Math.hypot(H.pos.x - L.roof.x, H.pos.z - L.roof.z) < 120) {
        best = { x: Math.round(H.pos.x), y: Math.round(H.pos.y), z: Math.round(H.pos.z) };
        break;
      }
    }
    return { t: +t.toFixed(1), heli: best, lvl: g.police.level, radio: window.__radio.map((q) => q[1]) };
  }, [L, r.y]);
  await p.evaluate(() => (VH.game.player.godMode = false));
  record('four stars up ' + L.name + ': the helicopter comes up over the roof and has him in its light', r.lvl === 4 && h.heli && h.t < 25, { ...h, roofY: r.y });
  await p.evaluate(() => LIFT.ground(VH.SkySports.LIFTS[0].at.x, VH.SkySports.LIFTS[0].at.z, 0));
}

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
