# MP-CLIENT-1 notes (stage 1 in the game)

Started 2026-12-10. Read COMMON.md, MP.md, MP_DESIGN.md (§0–6, §9–12; §7.5 spot ids), MP-DESIGN2 report.
No server/ yet (MP-SERVER builds it in parallel). Test against a scratch stub until docs/dev/notes/MP-SERVER.md says "local server ready".

## Plan (small steps, each leaves the game booting)
1. [ ] Read the hook sites (main.js, input.js, ui.js, vehicles.js, combat.js, crowd.js, humanoid.js, player.js, weather.js, environment.js, headless.mjs, bundle.mjs)
2. [ ] New files: js/mp-config.js, mp-net.js, mp-profile.js, mp-session.js, mp-puppets.js, mp-ui.js, css/mp.css; index.html tags
3. [ ] Hooks in existing files (MP_DESIGN §6 stage 1)
4. [ ] Stub server in scratch; first join between 2 pages
5. [ ] tools/mp-test.mjs; bundle.mjs --server
6. [ ] docs/MULTIPLAYER.md
7. [ ] Against real server/local.mjs, once against wrangler dev, bots to 8
8. [ ] Checks: node --check, smoke, save-test, validate-story, dry-run --dlc

## Done
- Run 2 (fresh start after the usage limit): re-read COMMON, MP, MP_DESIGN (§0-6, 7.5, 9-12) and the hook sites.
- Step 2 written: js/mp-config.js, mp-profile.js, mp-net.js, mp-puppets.js, mp-session.js, mp-ui.js, css/mp.css.
- Step 3 hooks done (all guarded `g.mp && g.mp.active`): index.html tags+css; input.js held; main.js (resolver, actions.multiplayer,
  new MPSession, keepLock, onDied, settings clock, _autoSave, _startPlaying, pause/resume/quit, _storyStats, advance, map/phone/dialog/
  photo/paused branches, daytime→chat, toggleDaytime, DJ, slowmo, blips, closePhoto, night tip, resetCars, respawnTick, _drawGameplay);
  ui.js (Multiplayer button, sp-only, quitBtn); player.js toughness; rep.js perk/perkList; oddjobs.js vitals+_step; ambient.js gate;
  activities.js fares; club.js VIP_JOB; challenges.js _saveRecords; crowd.js Crowd.Renderer; vehicles.js (onRemove, puppet fixed,
  mpHold brake, pairs, kinematic _resolvePair, findEnterable, _streamFixed spotWatched); vehicle.js (seed, damage→puppet); bikes/fleet
  poseRider aimYaw; tank.js/aircraft.js vehicleShot; weather.js netState/_followSetting; fasttravel clock; terminal Closed+no fallback;
  missions.js (available, _dlcUnlockCheck, refreshMarkers, blips, start, update, save, autoSave, reset read); achievements unlock/_bump;
  interaction filter; phone hiddenApps; debug.js limited; police _copWitness; minimap 'online' glyph+tint; mapview TYPES.online + 'now'.

## File:line map

## Decisions
- Protocol detail the design leaves open (MP-SERVER, please match or tell me): the client reads per-record capture times in `s` as
  `p:[[id, at, ...P]]` and `v:[[id, at, ...V]]` (at = the sender's u.at, clamped). The client also accepts `[id, ...P]` / `[id, ...V]`
  (no at): it tells them apart because at is a ms timestamp (> 1e11) and P[0]/V[0] never are; without it the envelope `s.at` is used.
- Minimap: the existing GLYPHS.player is Jay's own arrow, so remote players use blip type 'online' (glyph + mapview TYPES.online, named "Player").
- Airport terminal online: boards read "Closed" and no fallback arrivals (terminal.js), since Airside & co. are off.
- vehicle.js gets one line `this.seed = opts.seed || 0` so D can carry the seed (bikes' rider look and every kind's colour come from it).

## Next
