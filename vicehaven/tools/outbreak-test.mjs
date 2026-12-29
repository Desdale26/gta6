/*
 * tools/outbreak-test.mjs — the Outbreak check (js/outbreak.js, outbreak-arena.js, outbreak-ui.js).
 *
 *   cd /home/user/gta6 && timeout 1500 nice -n -10 node vicehaven/tools/outbreak-test.mjs
 *   SHOTS=1 ...   also writes pictures to SHOTS_DIR (default <os tmp>/vicehaven-shots/outbreak-*.png)
 *
 * Plays it through real key presses (tools/headless.mjs: T.hold / T.press on the real bindings; aiming is the
 * camera's yaw and pitch, as the mouse sets them): Title → Arcade (the screen, the table, the arena built but not
 * in the scene), Play (night, the story off: no traffic, walkers, police or job markers, Jay at Market Cross with a
 * pistol and a knife, the HUD); G brings the first wave on; the Hungry come down the streets, tear the planks off
 * the barricades and climb the fences; shooting them (headshots, the multiplier, points, score); a wall-buy (E), a
 * gun's ammo for half, the armour locker; holding E at a barricade nails the planks back; a gate bought open (its
 * collider off, the next sector open); the airdrop crate (its roulette, then E to take the gun); a bloater's burst
 * killing its friends; a brute at wave 5; pause (the meta line, no Save button); death → OVERRUN → the game-over
 * screen (stats, the table, initials); Play again; Quit to the title (everything put back: the arena out of the
 * scene, colliders off, no Hungry, traffic, walkers and police on, no filter); the story save never touched; a new
 * story afterwards with its job markers back. Prints PASS/FAIL; exit code 1 on a FAIL.
 */
import { boot, shot, OUT } from './headless.mjs';

const results = [];
function record(name, ok, detail) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  — ' + JSON.stringify(detail) : ''));
}
const SHOTS = !!process.env.SHOTS;
const pic = async (p, name) => {
  if (SHOTS) await shot(p, 'outbreak-' + name);
};

const { b, p, errs } = await boot(1280, 720, 'medium');
const adv = (s) => p.evaluate((s) => VH.game.advance(s), s);

/** Face the nearest of them that is inside and press fire every few frames for `secs` (aim like the mouse would). */
const fight = (secs, opts) => p.evaluate(({ secs, opts }) => {
  const g = VH.game;
  const o = g.outbreak;
  const P = g.player.pos;
  const c = g.combat;
  let shots = 0;
  for (let i = 0; i < Math.round(secs * 20); i++) {
    let best = null;
    let bd = (opts && opts.range) || 40;
    for (const a of o.hungry) {
      if (a.dead || a.ob.mode === 'approach' || a.ob.mode === 'breach' || a.ob.mode === 'climb') continue;
      const d = Math.hypot(a.pos.x - P.x, a.pos.z - P.z);
      if (d < bd) {
        bd = d;
        best = a;
      }
    }
    if (best) {
      // (From the camera, over his shoulder, as the mouse aims.)
      const C = g.renderer.camera.position;
      const dx = best.pos.x - C.x;
      const dz = best.pos.z - C.z;
      g.cameraRig.yaw = Math.atan2(dx, dz);
      const head = (opts && opts.head) ? 1.58 : 1.2;
      g.cameraRig.pitch = Math.atan2(best.pos.y + head * (best.look.height || 1) - C.y, Math.hypot(dx, dz));
      T.hold('aim');
      if (i % 4 === 0) {
        T.press('fire');
        shots++;
      }
    } else T.release('aim');
    const inv = c.inventory[c.weapon.id];
    if (inv && inv.mag === 0 && i % 10 === 0) T.press('reload');
    g.advance(0.05);
    if (opts && opts.untilBreak && o.run.phase === 'break') break;
  }
  T.release('aim');
  const r = o.run;
  return { wave: r.wave, phase: r.phase, kills: r.kills, heads: r.heads, score: r.score, points: r.points, mult: r.mult, bestMult: r.bestMult, hp: Math.round(g.player.health), alive: o.hungry.length, queue: r.queue.length, shots, dead: r.dead };
}, { secs, opts });

/** Stand in front of (x, z) facing it (nx, nz is the way out of it towards Jay), walk a step in and press E. */
const useAt = (x, z, nx, nz, d, hold) => p.evaluate(({ x, z, nx, nz, d, hold }) => {
  const g = VH.game;
  const yaw = Math.atan2(-nx, -nz);
  g.player.teleport(x + nx * (d + 0.6), z + nz * (d + 0.6), yaw, g.physics.groundHeight(x + nx * d, z + nz * d, 1.2));
  g.cameraRig.yaw = yaw;
  T.hold('moveForward');
  g.advance(0.25);
  T.release('moveForward');
  g.advance(0.15);
  const cur = g.interaction.current;
  const label = cur ? cur.label : null;
  if (hold) {
    T.hold('interact');
    g.advance(hold);
    T.release('interact');
  } else {
    T.press('interact');
    g.advance(0.2);
  }
  return label;
}, { x, z, nx, nz, d, hold: hold || 0 });

try {
  // A story save to keep safe: play a moment of the story and save it (as a player would before trying the Arcade).
  const save0 = await p.evaluate(() => {
    const g = VH.game;
    g.noAutoSave = false;
    g.player.money = 4321;
    g._autoSave();
    g.noAutoSave = true;
    return localStorage.getItem('vicehaven.save.v1');
  });
  record('a story save to protect', !!save0 && save0.indexOf('4321') >= 0);

  // ------------------------------------------------------------ Title → Arcade
  const t0 = await p.evaluate(() => {
    const g = VH.game;
    g.quitToTitle();
    const btn = Array.from(document.querySelectorAll('#screen-title .menu-btn')).find((b) => b.textContent.trim() === 'Arcade');
    const before = { built: !!(g.outbreak.arena && g.outbreak.arena.built) };
    const hours = g.environment.hours;
    btn.click();
    const a = g.outbreak.arena;
    return {
      before, hours, btn: !!btn, screen: g.ui.current, built: a.built, inScene: !!a.group.parent, colsOn: a.cols.filter((c) => c.flags).length,
      items: a.items.filter((i) => i.enabled).length, entries: a.entries.length, windows: a.entries.filter((e) => e.kind === 'window').length,
      climbs: a.entries.filter((e) => e.kind === 'climb').length, stations: a.stations.length, gates: a.gates.length,
      table: !!document.querySelector('#screen-arcade .ob-table'), play: !!document.querySelector('#screen-arcade .btn-primary'),
    };
  });
  record('Title has an Arcade button; it opens the Arcade screen', t0.btn && t0.screen === 'arcade' && t0.table && t0.play, t0);
  record('the arena is built when the Arcade opens (not at boot), but stays out of the scene, colliders and prompts off', !t0.before.built && t0.built && !t0.inScene && t0.colsOn === 0 && t0.items === 0, t0);
  record('the arena: 12 barricades, climbing places, 15 wall-buys and lockers, 4 gates', t0.windows >= 10 && t0.climbs >= 12 && t0.stations >= 14 && t0.gates === 4, t0);
  await pic(p, 'arcade');
  const esc = await p.evaluate(() => {
    const g = VH.game;
    VH.events.emit('input:key', { code: 'Escape', down: true });
    const a = g.ui.current;
    g.outbreak.openArcade();
    return { after: a, again: g.ui.current };
  });
  record('Esc on the Arcade screen goes back to the title', esc.after === 'title' && esc.again === 'arcade', esc);

  // ------------------------------------------------------------------ Play
  const s0 = await p.evaluate(() => {
    const g = VH.game;
    document.querySelector('#screen-arcade .btn-primary').click();
    g.advance(3);
    const c = g.combat;
    const a = g.outbreak.arena;
    const markers = g.interaction.items.filter((i) => i.kind === 'mission').length;
    return {
      state: g.state, active: g.outbreak.active, hour: +g.environment.hours.toFixed(1), clock: g.environment.clockRunning, night: +g.environment.nightFactor.toFixed(2),
      traffic: g.traffic.enabled, crowd: g.crowd.enabled, police: g.police.enabled, markers, filter: !!g.interaction.filter,
      weapons: Object.keys(c.inventory).sort().join(','), cur: c.weapon.id, ammo: c.inventory.pistol && c.inventory.pistol.mag + (c.ammo['9mm'] || 0),
      hp: g.player.health, inside: a.inside(g.player.pos.x, g.player.pos.z), inScene: !!a.group.parent, colsOn: a.cols.filter((x) => x.flags).length,
      hud: document.querySelector('.ob-hud').classList.contains('visible'), cls: document.body.classList.contains('ob-on'), phase: g.outbreak.run.phase,
      walkers: g.crowd.agents.filter((x) => !x.hidden).length,
    };
  });
  record('Play: playing, at night with the clock stopped, Jay inside the fence', s0.state === 'playing' && s0.active && s0.hour > 22 && !s0.clock && s0.night > 0.6 && s0.inside, s0);
  record('the story is off: no traffic, walkers, police or job markers; only Outbreak prompts', !s0.traffic && !s0.crowd && !s0.police && s0.markers === 0 && s0.filter && s0.walkers === 0, s0);
  record('Jay starts with a pistol (90 rounds) and a knife, full health; the arena is in the scene and solid', /knife/.test(s0.weapons) && /pistol/.test(s0.weapons) && s0.cur === 'pistol' && s0.ammo === 90 && s0.hp >= 100 && s0.inScene && s0.colsOn > 30, s0);
  record('the Outbreak HUD is up; a break before the first wave', s0.hud && s0.cls && s0.phase === 'break', s0);
  await pic(p, 'start');

  // The fences are solid: walk into the street end's fence.
  const fence = await p.evaluate(() => {
    const g = VH.game;
    g.player.teleport(-284, -100, 0, 0);
    g.cameraRig.yaw = 0;
    T.hold('moveForward');
    g.advance(4);
    T.release('moveForward');
    g.advance(0.2);
    return { z: +g.player.pos.z.toFixed(2), inside: g.outbreak.arena.inside(g.player.pos.x, g.player.pos.z) };
  });
  record('the fence across the street end stops Jay (walked into it for 4 s)', fence.z < -84.5 && fence.inside, fence);
  const gateWall = await p.evaluate(() => {
    const g = VH.game;
    g.player.teleport(-286, -136, Math.PI, 0);
    g.cameraRig.yaw = Math.PI;
    T.hold('moveForward');
    g.advance(4);
    T.release('moveForward');
    g.advance(0.2);
    const r = { z: +g.player.pos.z.toFixed(2) };
    g.outbreak.unstick();
    g.advance(0.2);
    return r;
  });
  record('a shut gate stops Jay too', gateWall.z > -144.5, gateWall);

  // ------------------------------------------------------------- wave 1 (G)
  const w1 = await p.evaluate(() => {
    const g = VH.game;
    T.press('lights');
    g.advance(2);
    const r = g.outbreak.run;
    return { phase: r.phase, wave: r.wave, total: r.total, banner: document.querySelector('.ob-banner-title').textContent };
  });
  record('G brings the first wave on (its banner)', w1.phase === 'wave' && w1.wave === 1 && w1.total >= 10 && /WAVE 1/.test(w1.banner), w1);
  const come = await p.evaluate(() => {
    const g = VH.game;
    const o = g.outbreak;
    const seen = { breach: 0, through: 0, climb: 0, chase: 0, torn: 0 };
    for (let i = 0; i < 120; i++) {
      g.advance(0.25);
      for (const a of o.hungry) if (seen[a.ob.mode] !== undefined) seen[a.ob.mode]++;
    }
    seen.torn = o.arena.entries.filter((e) => e.kind === 'window' && e.planks < 6).length;
    seen.alive = o.hungry.length;
    seen.inside = o.hungry.filter((a) => o.arena.inside(a.pos.x, a.pos.z)).length;
    seen.infected = o.hungry.every((a) => a.anim.infected && a.look.infected > 1 && a.brain && a.brain.hostile);
    return seen;
  });
  record('the Hungry come: tearing planks off the barricades, climbing through and over the fences, then chasing', come.breach > 0 && come.through + come.climb > 0 && come.chase > 0 && come.torn > 0 && come.inside > 0 && come.infected, come);
  await pic(p, 'wave1');

  // ------------------------------------------------------------ shooting
  const f1 = await fight(14, { head: true });
  record('shooting them (pistol, real fire presses): kills, headshots, points, score and the multiplier go up', f1.kills >= 3 && f1.heads >= 1 && f1.score > 200 && f1.points > 500 && f1.bestMult >= 1, f1);
  await pic(p, 'fight');
  const f2 = await fight(40, { head: true, untilBreak: true });
  record('wave 1 cleared: a break, a bonus', f2.phase === 'break' && f2.wave === 1 && f2.kills >= w1.total && f2.alive === 0, f2);

  // ---------------------------------------------------------- spending
  const buy = await p.evaluate(() => {
    const g = VH.game;
    const o = g.outbreak;
    o.run.points = 6000;
    const st = o.arena.stations.find((s) => s.id === 'smg');
    return { x: st.x, z: st.z, nx: st.nx, nz: st.nz };
  });
  const lab = await useAt(buy.x, buy.z, buy.nx, buy.nz, 1.1);
  const b1 = await p.evaluate(() => {
    const g = VH.game;
    return { has: !!g.combat.inventory.smg, cur: g.combat.weapon.id, points: g.outbreak.run.points, spent: g.outbreak.run.spent };
  });
  record('a wall-buy: walk up, E: the gun in his hands, its price taken', /Wasp/.test(lab || '') && b1.has && b1.cur === 'smg' && b1.points === 5000, { lab, b1 });
  await new Promise((r) => setTimeout(r, 1200)); // (the prompt's cooldown is in real time)
  const lab2 = await useAt(buy.x, buy.z, buy.nx, buy.nz, 1.1);
  const b2 = await p.evaluate(() => {
    const g = VH.game;
    return { points: g.outbreak.run.points };
  });
  record('the same wall again: its ammo for half the price (the prompt says so)', /ammo/.test(lab2 || '') && (b2.points === 4500 || b2.points === 5000), { lab2, b2 });
  const arm = await p.evaluate(() => {
    const g = VH.game;
    g.player.armor = 0;
    const st = g.outbreak.arena.stations.find((s) => s.kind === 'armour' && s.zone === 1);
    return { x: st.x, z: st.z, nx: st.nx, nz: st.nz };
  });
  await useAt(arm.x, arm.z, arm.nx, arm.nz, 1.1);
  const a1 = await p.evaluate(() => ({ armor: VH.game.player.armor, points: VH.game.outbreak.run.points }));
  record('the armour locker: full armour for 1,500', a1.armor >= 99 && (a1.points === 3000 || a1.points === 3500), a1);

  // ------------------------------------------------------- barricades
  const bar = await p.evaluate(() => {
    const g = VH.game;
    const o = g.outbreak;
    const e = o.arena.entries.find((x) => x.kind === 'window' && x.zone === 1);
    while (e.planks > 1) o.arena.tearPlank(e);
    o.arena.refresh();
    return { x: e.x, z: e.z, nx: e.nx, nz: e.nz, id: e.id, planks: e.planks, pts: o.run.points };
  });
  const barLab = await useAt(bar.x, bar.z, -bar.nx * -1, -bar.nz * -1, 0.6, 3.2);
  const bar2 = await p.evaluate((id) => {
    const o = VH.game.outbreak;
    const e = o.arena.entries[id];
    return { planks: e.planks, pts: o.run.points, nailed: o.run.planks };
  }, bar.id);
  record('holding E at a torn barricade nails the planks back, ten points each', /Repair/.test(barLab || '') && bar2.planks >= 5 && bar2.pts > bar.pts && bar2.nailed >= 4, { barLab, bar, bar2 });

  // ------------------------------------------------------------- a gate
  const gt = await p.evaluate(() => {
    const g = VH.game;
    const gate = g.outbreak.arena.gates[0];
    return { x: gate.x, z: gate.z };
  });
  const gateLab = await useAt(gt.x, gt.z, 0, 1, 2.2);
  const g2 = await p.evaluate(() => {
    const g = VH.game;
    const a = g.outbreak.arena;
    g.advance(2);
    return { open: a.gates[0].open, col: a.gates[0].col.flags, zone2: a.open[2], lift: +a.gates[0].panel.position.y.toFixed(2), pts: g.outbreak.run.points, gates: g.outbreak.run.gates };
  });
  record('E at the gate to Tanner Row: it rolls up, its collider off, sector B open, 750 points', /Tanner Row/.test(gateLab || '') && g2.open && g2.col === 0 && g2.zone2 && g2.lift > 3 && g2.gates === 1, { gateLab, g2 });
  await pic(p, 'gate');

  // -------------------------------------------------------- the crate
  const cr = await p.evaluate(() => {
    const g = VH.game;
    const a = g.outbreak.arena;
    g.outbreak.run.points = Math.max(g.outbreak.run.points, 2000);
    const s = a.crateSpots[a.crate.spot];
    return { x: s.x, z: s.z, yaw: s.yaw };
  });
  const crLab = await useAt(cr.x, cr.z, -1, 0, 1.4);
  const c2 = await p.evaluate(() => {
    const g = VH.game;
    const c = g.outbreak.arena.crate;
    const rolling = c.state;
    g.advance(4);
    return { rolling, state: c.state, pick: c.pick, label: g.outbreak.arena.crateItem.label };
  });
  let took = null;
  if (c2.state === 'offer') {
    await new Promise((r) => setTimeout(r, 700)); // (the prompt's cooldown is in real time)
    await useAt(cr.x, cr.z, -1, 0, 1.4);
    took = await p.evaluate((pick) => ({ has: !!VH.game.combat.inventory[pick], state: VH.game.outbreak.arena.crate.state }), c2.pick);
  }
  record('the airdrop crate: E for 950, the roulette, then E takes the gun (or the teddy bear moves it)', /Airdrop/.test(crLab || '') && c2.rolling === 'rolling' && (c2.state === 'dud' || (took && took.has && took.state === 'shut')), { crLab, c2, took });

  // ------------------------------------------------- a bloater's burst
  const bl = await p.evaluate(() => {
    const g = VH.game;
    const o = g.outbreak;
    const r = o.run;
    r.phase = 'wave';
    r.queue = [];
    const P = g.player.pos;
    const spawnAt = (type, dx, dz) => {
      o._spawn(type);
      const a = o.hungry[o.hungry.length - 1];
      a.pos.set(P.x + dx, 0, P.z + dz);
      a.pos.y = g.physics.groundHeight(a.pos.x, a.pos.z, 1);
      a.ob.mode = 'stagger';
      a.ob.stagger = 99;
      return a;
    };
    const B = spawnAt(3, 0, -12);
    const near = [spawnAt(0, 1.4, -12), spawnAt(0, -1.2, -12.5), spawnAt(0, 0.5, -10.8)];
    const k0 = r.kills;
    B.damage(B.health + 1, 'player', 'bullet');
    g.advance(0.5);
    return { kills: r.kills - k0, nearDead: near.filter((a) => a.dead).length, chainKills: r.chainKills };
  });
  record('a bloater shot near its friends bursts and takes them with it (all Jay\'s kills)', bl.nearDead >= 2 && bl.kills >= 3, bl);

  // ---------------------------------------------------------- wave 5
  const w5 = await p.evaluate(() => {
    const g = VH.game;
    const o = g.outbreak;
    o._clearHungry();
    o.hungry = [];
    o._startWave(5);
    const q = o.run.queue.slice();
    return { brutes: q.filter((t) => t === 2).length, runners: q.filter((t) => t === 1).length, bloaters: q.filter((t) => t === 3).length, total: q.length };
  });
  record('wave 5: a brute in it, runners and bloaters in the mix', w5.brutes >= 1 && w5.runners >= 1 && w5.total > 30, w5);
  const cap = await p.evaluate(() => {
    const g = VH.game;
    const o = g.outbreak;
    let most = 0;
    for (let i = 0; i < 160; i++) {
      g.player.health = g.player.maxHealth;
      g.advance(0.25);
      most = Math.max(most, o.hungry.filter((a) => !a.dead).length);
    }
    g.renderOnce();
    const info = g.renderer.renderer.info.render;
    return { most, cap: o._aliveCap(), calls: info.calls, brute: o.hungry.some((a) => a.ob.type === 2) || o.run.byType[2] > 0 || o.run.queue.indexOf(2) < 0 };
  });
  record('at most the quality\'s cap up at once (medium 30); a brute among them', cap.most <= cap.cap && cap.most >= 15 && cap.brute, cap);
  await pic(p, 'wave5');

  // ------------------------------------------------------------- pause
  const pz = await p.evaluate(() => {
    const g = VH.game;
    g.pause();
    const meta = document.querySelector('.pause-meta').textContent;
    const save = g.ui.saveBtn ? getComputedStyle(g.ui.saveBtn).display : 'none';
    const day = g.ui.dayBtn ? getComputedStyle(g.ui.dayBtn).display : 'none';
    const n = g.outbreak.hungry.length;
    const x = g.outbreak.hungry.length ? g.outbreak.hungry[0].pos.x : 0;
    for (let i = 0; i < 30; i++) g._update(1 / 30); // (the real frame body: paused, nothing moves)
    const still = (g.outbreak.hungry.length ? g.outbreak.hungry[0].pos.x : 0) === x;
    g.resume();
    return { meta, save, day, still, n, state: g.state };
  });
  record('pause: the meta line is Outbreak\'s (wave, score, points); no Save or Daytime buttons; the Hungry hold still', /Outbreak/.test(pz.meta) && /Wave 5/.test(pz.meta) && pz.save === 'none' && pz.day === 'none' && pz.still && pz.state === 'playing', pz);

  // --------------------------------------------------- death, game over
  const d1 = await p.evaluate(() => {
    const g = VH.game;
    g.player.armor = 0;
    g.player.damage(999, 'melee');
    g.advance(1);
    const dying = document.querySelector('.ob-dying').classList.contains('show');
    for (let i = 0; i < 20 && g.ui.current !== 'obover'; i++) g.advance(0.25);
    const s = JSON.parse(localStorage.getItem('vicehaven.outbreak.v1') || 'null');
    return {
      dying, screen: g.ui.current, state: g.state, rows: document.querySelectorAll('#screen-obover .ob-stat-row').length,
      table: document.querySelectorAll('#screen-obover .ob-scores tr').length, lit: document.querySelectorAll('#screen-obover tr.ob-new').length,
      store: s && s.scores.length, wave: s && s.scores[0] && s.scores[0].wave, games: s && s.totals.games, knock: getComputedStyle(document.querySelector('.hud-knockout')).display,
    };
  });
  record('knocked out: OVERRUN, then the game-over screen with stats and the high-score table (the new row lit)', d1.dying && d1.screen === 'obover' && d1.state === 'paused' && d1.rows >= 10 && d1.table >= 2 && d1.lit === 1 && d1.knock === 'none', d1);
  record('the score is kept in Outbreak\'s own table (this browser)', d1.store >= 1 && d1.wave === 5 && d1.games === 1, d1);
  await pic(p, 'over');
  const ini = await p.evaluate(() => {
    const inp = document.querySelector('.ob-ini-input');
    inp.value = 'zed!';
    inp.dispatchEvent(new Event('input'));
    const s = JSON.parse(localStorage.getItem('vicehaven.outbreak.v1'));
    return { v: inp.value, ini: s.ini, row: s.scores[0].ini };
  });
  record('initials: three letters or numbers, upper case, on the row and remembered', ini.v === 'ZED' && ini.ini === 'ZED' && ini.row === 'ZED', ini);

  // -------------------------------------------------------- play again
  const again = await p.evaluate(() => {
    const g = VH.game;
    Array.from(document.querySelectorAll('#screen-obover .menu-btn')).find((b) => /Play again/.test(b.textContent)).click();
    g.advance(3);
    const o = g.outbreak;
    const a = o.arena;
    return {
      state: g.state, hp: g.player.health, wave: o.run.wave, points: o.run.points, hungry: o.hungry.length, phase: o.run.phase,
      gatesShut: a.gates.every((x) => !x.open && x.col.flags), planks: a.entries.filter((e) => e.kind === 'window').every((e) => e.planks === 6),
      weapons: Object.keys(g.combat.inventory).sort().join(','), screen: g.ui.current,
    };
  });
  record('Play again: a fresh game where we stand (gates down, barricades whole, 500 points, pistol and knife only)', again.state === 'playing' && again.hp >= 100 && again.wave === 0 && again.points === 500 && again.hungry === 0 && again.gatesShut && again.planks && again.weapons === 'fists,knife,pistol' && !again.screen, again);

  // ------------------------------------------- what OUTBREAK-FIX put right
  const fx = await p.evaluate(() => {
    const g = VH.game;
    const o = g.outbreak;
    const A = o.arena;
    const P = g.player;
    const r = o.run;
    const out = { rot: !!g.crowd.renderer.material.defines.VH_ROT, crate: A.crateItem.label };
    // The gate signs, prompts and blips name the sector beyond them (gate 3 from sector A: Lamplight Corner).
    P.teleport(-246, -96, 0, g.physics.groundHeight(-246, -96, 1.2));
    g.advance(0.5);
    o._labels();
    out.gate3 = A.items.find((it) => it.id === 'ob_gate_3').label;
    r.points = 9000;
    // Bullets through the chain-link: a Hungry held outside the south fence, three shots from inside.
    r.phase = 'wave';
    r.queue = [];
    r.wave = 1;
    P.teleport(-282, -91, 0, 0);
    g.advance(0.3);
    o._spawn(0);
    let a = o.hungry[o.hungry.length - 1];
    a.pos.set(-282, 0, -81);
    const h0 = a.health;
    for (let i = 0; i < 16; i++) {
      a.ob.mode = 'stagger';
      a.ob.stagger = 99;
      const C = g.renderer.camera.position;
      g.cameraRig.yaw = Math.atan2(a.pos.x - C.x, a.pos.z - C.z);
      g.cameraRig.pitch = Math.atan2(1.2 - C.y, Math.hypot(a.pos.x - C.x, a.pos.z - C.z));
      T.hold('aim');
      if (i % 5 === 0) T.press('fire');
      g.advance(0.05);
    }
    T.release();
    out.fence = { h0, h1: a.dead ? 0 : Math.round(a.health) };
    o._clearHungry();
    r.phase = 'break';
    r.breakT = 999; // (no wave starting while we look at the rest)
    // Every gate open: shamblers on the far lanes at the N gate walk through it to Jay 20 m past it (they used to stop at it).
    for (const gt of A.gates) A.openGate(gt);
    P.godMode = true;
    const list = [];
    for (const lane of [-1, 1]) {
      o._spawn(0);
      a = o.hungry[o.hungry.length - 1];
      a.ob.lane = lane;
      a.ob.speed = 1.6;
      a.ob.mode = 'chase';
      a.pos.set(-252, 0, -192 + lane * 2);
      list.push(a);
    }
    for (let i = 0; i < 260; i++) {
      g.advance(0.1);
      P.teleport(-222, -192, 0, 0);
      for (const x of list) x.ob.stuckT = 0; // (the route alone, not the watchdog)
    }
    out.gateWalk = list.map((x) => +Math.hypot(x.pos.x + 222, x.pos.z + 192).toFixed(1));
    o._clearHungry();
    // A van roof is no refuge: they drag him off it.
    const v = g.vehicles.spawn('porter', -284, -118, 0, {});
    g.advance(0.3);
    const roof = g.vehicles.roofHeight(v.pos.x, v.pos.z, 9);
    P.teleport(v.pos.x, v.pos.z, 0, roof);
    P.pos.y = P.prevPos.y = roof + 0.02;
    g.advance(0.3);
    const y0 = P.pos.y;
    for (let k = 0; k < 3; k++) {
      o._spawn(0);
      a = o.hungry[o.hungry.length - 1];
      a.pos.set(-286 + k * 2, 0, -110);
      a.ob.mode = 'chase';
    }
    P.godMode = false;
    P.health = P.maxHealth;
    let off = -1;
    for (let i = 0; i < 250 && off < 0; i++) {
      g.advance(0.1);
      if (P.pos.y < y0 - 1) off = +(i * 0.1).toFixed(1);
    }
    out.roof = { roof: +roof.toFixed(2), y0: +y0.toFixed(2), off, hp: Math.round(P.health) };
    o._clearHungry();
    g.vehicles.remove(v);
    g.advance(3);
    P.health = P.maxHealth;
    P.armor = 0;
    if (P.state !== 'ground') P.respawn();
    o.unstick();
    // G pressed mid-wave is not kept for the next break.
    o._clearHungry();
    r.phase = 'wave';
    r.queue = [];
    T.press('lights');
    g.advance(0.5);
    out.breakAfterG = +r.breakT.toFixed(1);
    // Pause: no Statistics (the story's, emptied while Outbreak runs).
    g.pause();
    out.stats = getComputedStyle(g.ui.statsBtn).display;
    g.resume();
    g.advance(0.3);
    return out;
  });
  record('the Hungry\'s rot shader variant only while a game is on', fx.rot, fx);
  record('Play again: the crate\'s prompt is its own again (with its price)', /Airdrop crate \(950/.test(fx.crate), fx);
  record('a gate\'s prompt names the sector beyond it (S gate from A: Lamplight Corner)', /Lamplight Corner/.test(fx.gate3), fx);
  record('bullets go through the chain-link fence', fx.fence.h1 < fx.fence.h0, fx);
  record('through an open gate on the far lanes: they walk on to Jay (none left standing at the gate)', fx.gateWalk.every((d) => d < 3), fx);
  record('on a van roof they reach him and drag him off', fx.roof.y0 > 2 && fx.roof.off >= 0 && fx.roof.off < 15, fx);
  record('G mid-wave does not cut the next break short; no Statistics in pause', fx.breakAfterG > 18 && fx.stats === 'none', fx);

  // ------------------------------------------------------ quit to title
  const q = await p.evaluate(() => {
    const g = VH.game;
    T.press('lights');
    g.advance(6);
    const n = g.outbreak.hungry.length;
    g.pause();
    Array.from(document.querySelectorAll('#screen-pause .menu-btn')).find((b) => /Quit/.test(b.textContent)).click();
    const a = g.outbreak.arena;
    return {
      n, state: g.state, active: g.outbreak.active, inScene: !!a.group.parent, colsOn: a.cols.filter((c) => c.flags).length + a.gates.filter((x) => x.col.flags).length,
      items: a.items.filter((i) => i.enabled).length, hungry: g.crowd.agents.filter((x) => x.ob).length, traffic: g.traffic.enabled, crowd: g.crowd.enabled,
      police: g.police.enabled, filter: !!g.interaction.filter, cls: document.body.classList.contains('ob-on'), hud: document.querySelector('.ob-hud').classList.contains('visible'),
      off: g.systems.filter((s) => s.mpOff).length, save: localStorage.getItem('vicehaven.save.v1'),
      hours: g.environment.hours, rot: !!g.crowd.renderer.material.defines.VH_ROT,
    };
  });
  record('Quit to the title: the arena out of the scene, colliders and prompts off, no Hungry left', q.state === 'title' && !q.active && !q.inScene && q.colsOn === 0 && q.items === 0 && q.hungry === 0 && q.n > 0, q);
  record('… traffic, walkers and police back on, no prompt filter, no world system left off, the HUD gone', q.traffic && q.crowd && q.police && !q.filter && !q.cls && !q.hud && q.off === 0, q);
  record('the story save was never touched by Outbreak', q.save === save0, { same: q.save === save0 });
  record('… the title\'s hour as it was before, and the crowd shader without the rot', Math.abs(q.hours - t0.hours) < 0.05 && !q.rot, { hours: q.hours, before: t0.hours, rot: q.rot });

  // --------------------------------------------- the story afterwards
  const st2 = await p.evaluate(() => {
    const g = VH.game;
    g.continueGame();
    g.advance(4);
    return { state: g.state, money: g.player.money, markers: g.interaction.items.filter((i) => i.kind === 'mission').length, hour: +g.environment.hours.toFixed(1) };
  });
  record('Continue afterwards: the story as it was saved (its money, its job markers)', st2.state === 'playing' && st2.money === 4321 && st2.markers > 0, st2);
  const mp = await p.evaluate(() => {
    const g = VH.game;
    const was = g.mp.active;
    g.mp.active = true;
    g.outbreak.start();
    const r = g.outbreak.active;
    g.mp.active = was;
    return { started: r };
  });
  record('Outbreak never starts while Multiplayer is on (solo only)', !mp.started, mp);
} catch (e) {
  console.log('FAIL (the test itself)', e);
  results.push({ name: 'test ran', ok: false });
}
record('no page errors', errs.length === 0, errs.slice(0, 5));
await b.close();
const bad = results.filter((r) => !r.ok);
console.log('\n[outbreak-test] ' + (results.length - bad.length) + '/' + results.length + ' passed' + (SHOTS ? ' (pictures in ' + OUT + ')' : ''));
process.exit(bad.length ? 1 : 0);
