/*
 * tools/outbreak-perf.mjs — Outbreak's own cost (frame ms, draw calls, the crowd's update) at Market Cross at night:
 * the story there (Outbreak inert), the mode before wave 1, and the mode with 30 Hungry up and chasing.
 *   cd /home/user/gta6 && nice -n -10 node vicehaven/tools/outbreak-perf.mjs [low|medium|high|ultra]
 */
// Outbreak's own cost: the same spot (Market Cross, 23:24), the story vs the mode with 0 and with 30 Hungry up.
import { boot } from './headless.mjs';
const { b, p, errs } = await boot(1280, 720, process.argv[2] || 'medium');
const measure = (label) => p.evaluate(async (label) => {
  const g = VH.game;
  const R = g.renderer.renderer;
  const out = { label, ms: [], calls: [], crowd: [], tris: [] };
  for (const yaw of [Math.PI, Math.PI / 2, 0, -Math.PI / 2]) {
    g.cameraRig.yaw = yaw;
    for (let i = 0; i < 14; i++) {
      await new Promise((r) => requestAnimationFrame(r));
      if (g.outbreak.active && g.outbreak.run) { g.player.health = g.player.maxHealth; }
      const t0 = performance.now();
      const c0 = performance.now();
      g._update(1 / 60);
      const t1 = performance.now();
      if (i >= 4) {
        out.ms.push(t1 - t0);
        out.calls.push(R.info.render.calls);
        out.tris.push(R.info.render.triangles);
      }
    }
  }
  // the crowd's update alone (the Hungry's brains, animation, palette)
  for (let i = 0; i < 20; i++) { const t0 = performance.now(); g.crowd.update(1 / 60, g.player.pos); out.crowd.push(performance.now() - t0); }
  const med = (a) => { const s = a.slice().sort((x, y) => x - y); return +s[Math.floor(s.length / 2)].toFixed(2); };
  const p95 = (a) => { const s = a.slice().sort((x, y) => x - y); return +s[Math.floor(s.length * 0.95)].toFixed(2); };
  return { label, frameMs: med(out.ms), p95: p95(out.ms), calls: med(out.calls), callsMax: Math.max(...out.calls), trisK: Math.round(med(out.tris) / 1000), crowdMs: med(out.crowd), agents: g.crowd.agents.length, hungry: g.outbreak.hungry ? g.outbreak.hungry.filter((a) => !a.dead).length : 0 };
}, label);
try {
  await p.evaluate(() => { const g = VH.game; g.environment.setTime(23.4); g.environment.clockRunning = false; g.world.setNightFactor(g.environment.shared.uWindowGlow.value); g.player.teleport(-284.5, -112, Math.PI, 0); g.advance(3); g.freeze(false); g.freeze(true); });
  const rows = [];
  rows.push(await measure('story, Old Market 23:24 (Outbreak inert)'));
  await p.evaluate(() => { const g = VH.game; g.quitToTitle(); g.outbreak.openArcade(); g.outbreak.start(); g.advance(3); });
  rows.push(await measure('Outbreak, before wave 1 (0 Hungry)'));
  await p.evaluate(() => {
    const g = VH.game, o = g.outbreak;
    o.run.phase = 'wave'; o.run.wave = 8; o.run.queue = []; o.run.breakT = 999;
    const P = g.player.pos;
    for (let i = 0; i < 30; i++) {
      o._spawn(i % 7 === 3 ? 1 : i === 15 ? 2 : i % 9 === 4 ? 3 : 0);
      const a = o.hungry[o.hungry.length - 1];
      const ang = (i / 30) * Math.PI * 2; const r = 8 + (i % 5) * 4;
      let x = P.x + Math.sin(ang) * r * 0.35, z = P.z + Math.cos(ang) * r;
      a.pos.set(x, 0, z); a.pos.y = g.physics.groundHeight(x, z, 1);
      a.ob.mode = 'chase';
    }
    g.player.godMode = true;
    g.advance(1);
  });
  rows.push(await measure('Outbreak, 30 Hungry up and chasing'));
  console.log(JSON.stringify(rows, null, 1));
} catch (e) { console.log('FAIL', e.message); }
console.log('errors', errs.length, errs.slice(0, 3).join('\n'));
await b.close();
