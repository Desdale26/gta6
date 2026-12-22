# PARA-BUILD notes (running log)

## Status
- Step 0 (Dec 22): read COMMON.md, PARA.md and the code. No earlier notes. Plan below.
- Step 1 (code written, NOT yet run in a browser: TEX-CHECK's perf.mjs held the browser):
  js/skydive.js (new; script tag in index.html after crowd.js), humanoid.js `_skyPose` + legSplay/roll DOFs +
  splayDL/DR offsets, player.js skydive (openParachute/_startSky/_openChute/_closeChute/_endSky/_skyStep/_splash/
  _landOn/_skyVisual/_updateSky/_buildPack), camera.js sky mode, hud.js `_updateSky` + css/hud.css `.hud-sky`,
  audio.js `_skyAudio`/chute()/splash(), main.js audio.update `sky:` (1 line), settings.js `parachute` binding
  (SHARES jump<->parachute), input.js pad A → ['jump','parachute'], ui.js Flying help + pad note,
  mp-session.js mode 1/10 extra = packWire, mp-puppets.js `_skyPose`/`_canopy`/`_dropCanopy` (new Canopy).
  tools/para-test.mjs written. Scratch play script: scratchpad/PARA-BUILD/t1.mjs.

- Step 2 (resumed after the usage limit, Dec 22 ~09:00): node --check passes on every touched file. t1.mjs ran
  (bail at 1,123 m): belly 48→53 m/s, dive 70.7 m/s + 23 m/s forward after 3 s, flat 44, open: still -50 at
  +0.5 s, -29 at +1 s, -10.5 at +1.4 s, -7.6/9.5 glide; steer, brake (-4.3 / 6.4), canopy dive -10.8; shut →
  freefall at 0.35 s; reopen; flared landing at 0 damage with run-out 0.87 s. 0 page errors. Looked at shots.
  Fixes from the shots: altimeter moved to the bottom right (speedo's place; it overlapped the Getting Started
  list; .skydiving lifts .hud-banner); "On Top of the World" fired while skydiving past 150 m (achievements.js:397
  now needs p.grounded); toggle pull pose brings the hands to the hips (was at the head); camera under the
  canopy pulled back (+5.6 m, eye +2.5) and freefall closer (0.7 + 1.9·speedK); story opener also fires 3 s
  after the bail-out (Hob: "count three, the chute does the rest") as well as low down.
  Then (09:36-10:00): t2 pose sheet looked at (tumble, belly, dive, flat, bank, deploy stages, canopy from 8 sides,
  steer, brake, close); t3 camera numbers at 1280x720 High: freefall cur 5.4 m fov 72, canopy cur 9.1 fov 70 (whole
  canopy in frame). Tweaks: hands on toggles (shoulder 2.55, elbow 0.6), dive pitch +0.95, freefall camera
  0.3 + 1.7·speedK. _skyQuiet() (player.js) turns the skydive camera/wind off when knocked/killed/in a car (they
  were left on), no blood pool in mid-air for a ragdoll falling from the sky. Run-out after a flare works while
  still holding S (he used to walk backwards). para-test fixes (bail at 1,100 m, renderOnce for the HUD, the flare
  over the runway at x -500 z -1450, a stubbed job): para-test 26/26 PASS.
  Browser etiquette: check with `ps -eo comm | grep '^chrom'` (pgrep -f chrom matches other agents' shells).
- Step 3 (10:00): mp-test --only 3,35: 22/22 (check 35 now also pictures A's canopy from B: their colour, OK);
  validate-story 0 problems (1 old warning); smoke 73/73 (789 calls); save-test all passed. Added a Skylark plane
  bail-out (700 m, 45 m/s) to para-test. Waiting on TEX-FIX's fixprobe for the browser: final.sh in scratch runs
  para-test then dry-run --dlc when it is free (log scratch PARA-BUILD/final.log).

- Step 4 (10:18): para-test 28/28 (with the plane), dry-run --dlc 51/51 runs (45 jobs). Report written to
  docs/dev/reports/PARA-BUILD.md. PARA-BUILD DONE.

## Next (for PARA-CINE / PARA-CHECK)
- Left for PARA-CHECK/FIX: the canopy has no collision (clips walls), photo mode "Hide Jay" leaves the canopy,
  a cutscene during a skydive holds him in mid-air (as before), puppets do not show the pack, the canopy stows
  back into the pack on landing (no collapse on the ground).

## Code map (as found, before my edits)
- player.js: air step gravity + old chute ~l.332-350 (`parachute = {t, open}`, opens at 0.7 s, -5 m/s cap, 7 m/s steer);
  `openParachute()` l.434; `_landOn` l.438 (impact capped at 5 with canopy); `_die` sets parachute null;
  `updateVisual` handsUp 0.85 l.863; `_updateCanopy` l.871 (old dome, child of model.root).
- vehicles/vehicles.js:787 `_jumpOut` (bail if aircraft > 4 m up) → p.openParachute(); mp-world.js:1460 same online.
- main.js:1614 returnToCity sets p.parachute = null; main.js:1787 audio.update({height, speed...}); main.js:1249 slowmo.
- mp-session.js:949 mode 10 = canopy open; server/room.mjs:747 accepts modes 0..10 ONLY (live server) → no new mode;
  P[16] extra is any int ±1e6, ignored by old clients in modes 1 and 10.
- mp-puppets.js:719 handsUp for mode 10, :759 `_canopy` (old dome).
- settings.js DEFAULT_BINDINGS / ACTION_INFO; setBinding removes a code from other actions (one key one action);
  load() nulls a new action's default key if already used → special share rule needed for jump/parachute on Space.
- input.js PAD_BUTTONS 0: 'jump' (array allowed), labelFor pad map.
- hud.js update(dt, s) gets s.player (no main.js edit needed for the HUD).
- ui.js:1282 the "Flying" help line; controls pane ui.js:437 lists every DEFAULT_BINDINGS action.
- Story: dlc-act3a.js:829 Hob: "You'll have a parachute. It opens itself." (fly 150 m to paloma_observatory, jump, land on dome r 20).

## Decisions
- No new MP mode: freefall = mode 1 + extra (packed dive/bank), canopy = mode 10 + extra (steer/brake). extra 0 = old client.
- Key: new action `parachute` default Space, allowed to share with `jump` (never live at once). Pad A.
- Pack: Jay gets a parachute pack when he gets into any plane or helicopter (or bails out); kept (repacked) until he
  respawns from hospital (respawn()). With the pack, any fall with > 30 m clear below goes into freefall.
- Bail-out below 40 m: canopy deploys straight away (as before). Above: freefall, Space opens.
- Story jobs: an automatic opener fires 3 s after a bail-out, or below 70 m still falling fast (Hob: "It opens itself", "count three").
- New file js/skydive.js (canopy mesh + inflation shader, speed streaks, wire packing), shared by player and puppets.
