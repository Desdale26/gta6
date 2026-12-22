# PARA-FIX2 notes (fixer after PARA-RECHECK and PARA-REVIEW; running log)

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/PARA-FIX2/

## Status
- Step 0 (Dec 22 UTC): read COMMON.md, PARA.md, PARA-CHECK/FIX/RECHECK/REVIEW reports and notes. No earlier PARA-FIX2 notes.
  Next: read the code each finding points at, verify, fix.

## Findings -> status
R1 MED d20 club Sparrow wrecks by the dome (missions.js ~3308 pilotless rule)      : FIXED (step flyOff)
R2 MED bailed heli keeps speed; wreck flies through towers (aircraft.js 1682/1151)  : FIXED (drift brakes; wreck collides)
R3 LOW online knock in the sky unseen by others (mp-session 949-956, mp-puppets)    : FIXED (P flag 8192/16384)
R4 LOW pre: seawall invisible wall 40 m stops canopy/freefall (landmarks.js 56/419) : FIXED (12 m + NOFLOOR)
R5 LOW pre: exit a Sparrow hovering >= 8 m -> wrecked on landing (aircraft.js)      : FIXED (unflown settles, autorotation)
V1 MED online freefall behind menu/chat never opens canopy -> dies (mp-session 1344) : FIXED (away-from-keys opener)
V2 LOW-MED quit to title mid-cinematic: title muffled + wind (skycine/main/audio)     : FIXED (skyCine.stop)
V3 LOW remote bail tumble never shown (mp-puppets 775/798 _lastMode)                 : FIXED
V4 LOW HUD '—' for an unbound parachute key; stale label (hud.js 649, settings 353)  : FIXED
V5 LOW d20 dome objective met in mid-air (missions.js 2058-2060)                      : FIXED (above -> grounded)
V6 LOW _runOut outlives the landing (player.js 741/311)                               : FIXED

## Step 1 (code read; verified by code, all 11 look real)
- R1 missions.js:3302-3309 pilotless rule needs >70 m (height above him only); story: Hob "has control" -> plan: job key
  `flyOff: true` (d20): a job heli Jay leaves in the air gets driver 'ai' + controller (climb away from Jay), removed once
  >150 m off and out of view (or >350 m); _cleanup removes a flying-off one.
- R2 aircraft.js Heli _step _adrift branch (vel *= exp(-.15h)) + Aircraft._wreckStep (no collision) + _hitWorld crash
  (keeps speed into the wall) -> plan: drift brakes at A.acc to the 4.5 m/s push (old braking, but to a drift away from
  him, not a stop); _wreckStep resolves a circle against SOLID (slides down the face); crash puts it back to prevPos.
- R5 unflown heli: tvy 0 hold while lift fades in 2.9 s -> free fall (sim: 5 m vs 8.1 dmg 662; 8 m vs 11 wrecked).
  Plan (scratch heli_sim.mjs "slow3_settle5"): unflown + airborne: settles (tvy -(1.2+.6h) >= -5) and the rotor runs
  down 3x slower in the air (autorotation): whole from <=20 m (vs <=4.9), damaged 30 m, wrecked 60 m+.
- R3 player._skyKnock -> one-tick P flag 8192 (+16384 = left) latched in mp-session _capture; puppet knocks once per
  record (n[0] stamp) in _sample -> _skyPose r.sky.knock(side). Flags 0..65535 pass the server (room.mjs:749).
- R4 landmarks.js:56 invisibleWall -10..40 (all callers are over-water edges at y 0-3) -> top 12 m.
- V1 add "hands off the keys" (input.held online menus, !input.enabled chat/dialog) -> auto-open like an AAD when low.
- V2 SkyCine.stop() (stop + _sound(0)) from main.js toTitle and _resetWorld; timeScale 1, _slowT 0.
- V3 mp-puppets _pose vehicle branch: set r._lastMode.
- V4 hud.js: label = parachute key, else Jump's (player._chuteKey rule); bindings change -> drop the skyKey cache.
- V5 missions.js goto: step.above -> require p.grounded.
- V6 player.js: _runOut cleared when not 'ground' or frozen (top of fixedUpdate) and in teleport.

## Step 2 (code written, node --check OK; not yet run)
- player.js: _runOut cleared at the top of fixedUpdate when state !== 'ground' or frozen, and in teleport (V6);
  _skyStep: away-from-keys opener `(!inp.enabled || inp.held) && !open && cool<=0 && vy<-18 && agl < 40-2.4*vy` (V1);
  _skyKnock sets this.skyKnocked = side (R3); constructor + _startSky reset it.
- mp-session.js _capture: p.skyKnocked -> _latch |= 8192 (| 16384 left), cleared (R3).
- mp-puppets.js _sample: (n[9] & 8192) once per record stamp n[0] -> r.sky.knock(side) in modes 1/10 (R3);
  _pose vehicle branch sets r._lastMode (V3).
- skycine.js stop() (public: _stop + _jolt 0 + _sound(0)); main.js _skyStop() (skyCine.stop, _slowT 0, timeScale 1)
  from toTitle and _resetWorld (V2).
- hud.js skyKey label: parachute's key, else Jump's; settings:changed bindings -> delete _cache.skyKey (V4).
- missions.js goto: `step.above && !v && !p.grounded` -> not met (V5). flyOff: job key; pilotless loop -> _flyOff(v)
  (driver 'ai', controller: hYaw damps to away-from-Jay, fwd ramps 0.4-3 s, up 0.7 to +45 m, boost after 3 s);
  removed when >150 m and not isVisible, or >350 m; _cleanup removes; _snapshotRun skips (R1).
  data/dlc-act3a.js d20 flyOff: true; docs/mission-format.md documents it.
- aircraft.js: _wreckStep resolveCircle (r clamp(min(hx,hz),1,2.5), y+0.4..y+height, step 0.4): loses its way into
  the wall (x1.2) and 40 %; _hitWorld crash: back to prevPos, horizontal x0.3 (R2). Heli _step: unflown (no driver,
  flying) rotor runs down at spool*6 and tvy -5 (settles) (R5); _adrift brakes at A.acc*resp*(0.25+0.75 lift) to
  _driftX/_driftZ (the 4.5 m/s push) (R2).
- landmarks.js invisibleWall top 40 -> 12 m (R4); docs/WORLD.md says so. world.js:866 map-edge boundary untouched.
- Next: headless tests (scratch PARA-FIX2/), then para-test, mp-test --only 3,35, smoke, save-test, dry-run, validate.
- Step 3 (20:58): flyOff moved from the job to a STEP option (d20's jump goto: `flyOff: true`): missions.js update reads
  run.m.steps[run.stepIndex].flyOff, so a low hop-out during the earlier fly step keeps the generic rule (no fly-away +
  "You abandoned" fail). mission-format.md: goto `above` now says "only once he is down on it"; new flyOff row.
  mp-session start clears p.skyKnocked. docs/MULTIPLAYER.md + docs/dev/MP_DESIGN.md list P flags 8192/16384.
  tools/mp-test.mjs check 35: + B sees A's freefall knock (knockT), + the stun swings A on B (rollZ), + behind A's pause
  menu the canopy opens itself and A lands, + B sees A tumble out of a Sparrow's door (sky.move).
  tools/para-test.mjs: new PARA-FIX2 section (away from keys held/chat, run-out ends, HUD key unbound/rebound, 15 m
  hover settles + back in, wreck vs tower B (-15,68 east 28 m/s 40 m up), quit to title mid-cinematic: last).
  Scratch tests f1 (real d20), f2 (helis), f3 (seawall, away, runOut, HUD, title) queued as chain1 behind TEX-FIX run43.
- Step 4 (21:05) RESULTS (scratch f1-f4 logs, shots/):
  f3: V1 held/chat belly: opens at agl 163 (vy -53), lands hp 100; after a dive (75 m/s) opens at 173 m, hp 100; at the
  keys: no auto-open, dies (as designed). V4: default Space; parachute unbound -> Space (Jump's); jump -> J -> J;
  parachute -> O -> O; reset Space. V2: Esc in the jump cine pauses, quitToTitle -> title, cine null, ts 1, overlay off
  (headless audio.ready false: _cineK untested there; code path _sound(0) -> audio.cine(0)). V6 checks in f3 broken
  (my flare loop never set _runOut); para-test checks it directly instead.
  R4 scan: walkable tops within 5 m of the bay walls: lighthouse gallery 19.9 m (589,-1060) behind its railing, a 7.1 m
  roof (628,1784), container-ish 3.5 m; the rest lamps/palms -> 12 m keeps feet out. Canopy 34 m and 20 m glide over into
  the bay (shot f3-seawall). BUT freefall at 22 m LANDED ON THE WALL TOP at 12 m (hp 33) -> physics.js FLAGS.NOFLOOR (8):
  groundHeight skips it; invisibleWall SOLID|NOFLOOR. WORLD.md says so. f4: canopy crossing at 12.05-13 m passes over;
  straight down onto it -> pushed into the water (hp 90 splash); on foot still kept out (x 423.6); free22 now meets the
  wall just under 12 m and drops on the boards (a 12 m wall, fine).
  f2: hover exits airport pad 5/8/12/15/20 m: heli lands whole (hp 1000), back in; 30 m: hp 216 (damaged); clinic roof
  8/15 m: whole, stays on the roof. 28 m/s at 60 m over the plaza: eases to the 4.5 m/s drift, went 64 m, no tower,
  wrecked by its fall at (-0.2,0,74). C2 (straight at tower B 40 m up): crash at x 14.2, wreck stops at 16.9-18.3 (face
  19.5) and drops; 1 frame grazing the 18.4 m podium corner (resolve step 0.4 ignored a top just above its belly) ->
  step 0. 160 m bails 0/12/28 m/s: heli settles then falls, wrecked 46-67 m from Jay; Jay lands hp 100.
  f1 real d20 (off 0 and 20/15 m/s): Sparrow driver 'ai' flyOff, climbs to +35 m, 36 m/s, removed at 9 s (150 m, out of
  view), never wrecked; opener at 3.4 s/120 m; landed dome (dy 4) / terrace (dy -0.7) hp 100; step passed; never met in
  mid-air. Shots f1-d20-0-* (no wreck by the dome).
- Next: para-test, mp-test --only 3,35, then smoke, save-test, dry-run --dlc, validate-story.
- Step 5 (21:30): para-test 52/52 (46 + 6 PARA-FIX2 checks; before the _muffle strengthening of the title check).
  mp-test --only 3,35 28/29: the only FAIL was PARA-FIX's "opening cinematic ... kind 'open'": my new freefall knock
  1 s before the opening made it openShort (hit within 4 s -> short, by design; f5 offline: openShort ends 1.9 s).
  All 5 new online checks PASSED (B sees freefall knock knockT .3; stun swing rollZ .61; behind A's pause the canopy
  opens at agl 152 and A lands hp 100; B sees A tumble out of the Sparrow: move true, tumbleT .1). -> mp-test: the
  freefall knock moved after "A shuts it", start 450 m (was 400) to keep the margin; rerun mp2 running.
  para-test title check now also asserts skyCine._muffle > .3 before and 0 after (headless audio isn't ready, so
  _cineK can't show it). validate-story: 0 problems, 1 warning (as before). node --check OK on all 13 touched files.
  chain3 queued: smoke -> save-test -> dry-run --dlc -> para-test (para2.log).
- Step 6 DONE (21:58): mp-test --only 3,35 29/29 (mp2.log, after moving the freefall knock); final chain3 on the final
  code: smoke 73/73 (806 calls), save-test all passed, dry-run --dlc 51/51 (d20 both options), para-test 52/52 (para2:
  title check muffle 1 -> 0). validate-story 0 problems 1 warning. Report: docs/dev/reports/PARA-FIX2.md. No browser or
  test of mine left running.
