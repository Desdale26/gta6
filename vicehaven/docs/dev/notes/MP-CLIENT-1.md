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

## Run 3 (2026-12-19, resumed after the speed pass; hooks put back by the lead's revert)
- Hook re-check vs the speed pass: OK, no edits needed.
  - Remote players: rigs are rigOnly Humanoids outside the scene, drawn by their own Crowd.Renderer (instanced, added to
    game.scene, not world.root); _pose calls root.updateMatrixWorld(true) every frame; guns/canopies are scene children with
    matrixAutoUpdate=false and set matrices by hand. So world.root's freeze and _cullView (chunk groups only) don't touch them.
  - Puppet vehicles: ordinary Vehicles in vehicles.list (model under game.scene). VehPuppet.fixed copies prevPos/prevYaw and sets
    v.sleeping=false every step, so Vehicle._atRest() is never true (updateVisual always re-places them); the far LOD (setFar 1/2)
    and the haze hide (only past fog / 400*hz, undone by the same code) run on them like any car; _collidePairs: puppet+puppet skip
    after the sleeping skip; puppets never wake()/move; findEnterable skips puppets before the reach reject.
- Step 4 done: first join between 2 pages (one browser, two contexts, 800x450, low) against the real server/local.mjs as it stands
  (MP-SERVER's notes don't say "local server ready" yet, but its local.mjs already relays; no stub needed). Both in w-1, each sees the
  other (tag, "joined" line), a walk on page 1 shows on page 0 within 0.5 m. Scratch script: scratchpad/MP-CLIENT-1/first.mjs.
  Fix: _spawnSpot spreads joiners along the kerb by id (two used to stand inside each other).
  Test recipe: title → VH.MPProfile.setServer(url) → click Multiplayer → fill '.mp-editor .mp-input' → Play → wait mp.active →
  freeze + advance(0.1) per page with ~60 ms real sleeps (the socket and the interpolation run on real time).
- Step 5 (part): tools/bundle.mjs --server ws(s)://… (validated; replaces `VH.MP_SERVER_URL = '';` once, fails loudly otherwise).
  tools/mp-test.mjs written (checks 1-14 of MP_DESIGN §10.3, protocol bots inside it for 12/14; --only, --server, --file;
  MP_DEBUG=1 shows the server's drop reasons). NOTE: a hook reformats tools/mp-test.mjs after edits (line wrapping): re-read before editing.
  Fixes found by it: mp-session _ownedTick removes at most 2 own cars a second (server rate for vg is 2/s, burst 3: more were dropped);
  mp-net _tick: after a late tick (page busy > 1 s) the silence clock gets 2 s grace (a busy page used to declare the link lost
  with the server's messages still queued, then reconnect).
- Step 6 done: docs/MULTIPLAYER.md (files, inert rule, the session, the wire summary, puppets and the speed pass, clock/weather/pause,
  death/cars/profile, connection codes, hooks summary, testing, seams for stages 2-3).
- mp-net: a 4004 while reconnecting (wasOnline) is now retried like a drop (it is our hello arriving late from a busy page; the same
  hello got us in before). Deviation from MP_DESIGN §5.13 (4004 → back to the screen), which still holds before the first welcome.
- Found while running mp-test: on a busy machine (the other agent's wrangler/tests) the pages block for seconds; the server then times
  them out (expected). The test's bot descriptors had colours > 0xffffff (bots kicked): fixed.
- mp-session _rewelcome: a welcome into a NEW world or with a new id (server restart) now removes the old world's puppet vehicles,
  clears spot generations/claim, and re-networks our own cars under the new id (before: "described nid X, which is not theirs" forever).
- mp-test: back to Civic Plaza after the vehicle kinds (the fort's soldiers were shooting the players in later checks); cost check
  uses tools/mp-bots.mjs (6 cars, circle) + B; frames() steps _update(0.1) once per slice (1280x720 software render ~1-5 s a frame
  here: a page busy 10 s gets timed out by the server); CPU check in chunks of 4 frames.
- Step 7 done: mp-test 57/57 against server/local.mjs (488 s) and 57/57 against `npx wrangler dev --var TEST:1 --port 8799`
  (`--server ws://127.0.0.1:8799 --admin`, 496 s). Cost (Medium, 1280x720, 6 mp-bots cars + B in the world, 8 total): 949-951 draw
  calls (base 904-931 in that Civic Plaza view), frame body +0..1.3 ms; mp-bots: 9.8 msg/s 8.4 KB/s down, 10 msg/s 1.7 KB/s up per bot.
  mp-test: --admin for external servers with TEST on. css/mp.css: on short screens the chat feed and box sit above the action prompt.
- Step 8: node --check all OK; smoke/save-test/validate-story/dry-run next.
- Step 8 done: smoke 73/73 (822 calls), save-test all passed, validate-story 0 problems (1 old warning), dry-run --dlc 51/51.
  (dry-run overlapped the smoke run by mistake: both passed.) mp-test --only 8,9 after the CSS move: 23/23, picture looked at.
- FINISHED. Report: docs/dev/reports/MP-CLIENT-1.md.
