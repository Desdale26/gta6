# PARA-RECHECK notes (second play-test after PARA-FIX; read-only)

## Status
- Step 0 (started Dec 22 UTC): read COMMON.md, PARA.md. Reading PARA-CHECK/PARA-FIX reports next.

## Plan
1. Read PARA-CHECK + PARA-FIX reports and notes, git show 460dd6c summary.
2. Re-test PARA-CHECK's 10 findings with its scripts t1-t9 (scratchpad PARA-CHECK/).
3. Hunt for regressions listed in PARA.md's PARA-RECHECK key.
4. Shoot both cinematics 20+ stills, Sparrow + Skylark, day + night.
5. Run smoke, save-test, dry-run --dlc, para-test.
6. Report to docs/dev/reports/PARA-RECHECK.md.
- Step 1 (17:28): read PARA-CHECK/PARA-FIX reports+notes. Scratch: scratchpad/PARA-RECHECK/ (lib.mjs = PARA-CHECK's with my
  SHOTS_DIR; run.sh = PARA-FIX's busy-wait runner; t1-t9 copied from PARA-CHECK unchanged). chain1.sh started: t1 t2 t7 t6 t5 t4
  (logs t*.log). Code map: player.js 246-265 handsOff, 289 aim gate, 423-425 _canopyClear call, 491 openParachute, 512
  _openChute, 528 _closeChute, 576 skyFree, 588 _canopyClear, 634 _skyStep (654 chuteOpener), 953 knock -> 978 _skyKnock,
  987 _knockStep (1023 fall damage); skycine.js 193 _onChute cool-downs (212), 292 tick, 404 _end, 436 skip; aircraft.js
  1655 heli _step (1661 _abandoned, 1682 _adrift), 1739 _abandoned (only with p.parachute and him within 9 m);
  vehicles.js 738 exit >4 m up = _jumpOut (openParachute: quick canopy under 40 m) -> low hover exits drift the heli too.
  PoliceHeli is its own class (police.js) - not touched by the drift.
- Step 2a (18:55, resumed after the usage-limit stop): read t1/t2/t7/t6/t5/t4 logs. t1: 21 toggles, 0 pops, 1 opening cine
  (finding 2+5 fixed). t2: blast freefall 100->93 hp still falling, canopy blast canopy kept; aim off in freefall; cutscene
  opens canopy. t7/t6: camera-body min 1.98 m (jump:door), 0 frames <0.6 m in all sets (finding 1 fixed); both THREW on a
  copied-script bug (`i` not passed to ev) before the sweep stills / wall part -> fixed in scratch, rerun as chain2 (t4, t6).
  t5 is invalid on the new code (fake job without chuteOpener; run.cars error is the fake run) -> d20 must be redone via the
  real mission. t4 online: puppet carries on (0.31->0.35), the "2 pops" are the designed 0.3 s stow collapse at 0.1 s
  sampling; stun under canopy keeps canopy. t4 stopped at OO18 -> rerun in chain2 (t4.b.log, t6.b.log).
  t2 S8 oddity: canopy was already open (dT 17.6) right after teleport to roof+120 -> check why (carried state?).
- Step 2b (19:10): t4 rerun done (t4.b.log): online films at speed 1, no hold, online spam 1 film only, 0 errors; sheets
  sheets/t4-oj.jpg, t4-oo.jpg looked at: fine. t2 S8 oddity = harness (teleport() leaves `parachute`, fixedUpdate ends it
  next step; the test set state 'air' itself) - not a game bug. Looked at t1 reopen strip and t2 misc: no pop, fine.
- Step 3 scripts written (scratch): t10 heli drift (airport pad 5/8/15 m hover exits + back in; clinic roof pad 5/8 m;
  bail at 12/28 m/s at 60 m among towers), t11 canopy clear (wall at 8/20 m, blast beside wall, freefall blast+open,
  under Paloma Bridge deck x586, into the bay, onto a roof), t13 cool-downs, t14 REAL d20 job (FF dialogue, getIn, fly,
  bail, opener, dome), t12 online knocks (two pages skydiving together, blast/stun/blow/canopy blast, both views).
  chain3.sh: waits for chain2 (t6 queued behind TEX-FIX run35 probes), then t10 t11 t13 t14 t12, then films t3
  (TOD env added): sparrow set0 13h (sd), sparrow set1 22.5h (sn), skylark set2 13h (kd), skylark set0 22.5h (kn).
  Code notes: aircraft.js heli _step: _abandoned() on any exit >4 m (vehicles.js:738 _jumpOut) - drift keeps carried speed
  (exp(-0.15h)); _hitWorld only collision while flying. skycine _skipAt only for skipped openings (5 s); _onSkydive no
  cool-down. missions.js:3298 pilotless job aircraft removed >70 m away after 2.5 s.
- 19:10 chain2 (t6 rerun) waiting behind TEX-FIX run35 (fixprobe pair, up to 50 min). chain3 (regressions + films) and
  chain4 (para-test, smoke, save-test, dry-run --dlc -> para.log smoke.log save.log dry.log) queued behind it. t11 also
  glides into The Bowl's vehicle tunnel (x 118..128, h 4.8, under the main stand z 1490..1531). t3 logs camAir (camera
  inside the aircraft's box) per jump frame. If the run stops: rerun chain2/3/4 (they wait for each other).
- Step 2c (19:30): t6 rerun (t6.b.log): camera in wall 0/480, under 0; PARA-CHECK's canopy-in-wall measure (fixed tips
  +-3.45 m of a FULL canopy whenever stream>0.5) says walk 16, beside 76 of 240 (PARA-CHECK 124) - all during the streaming
  bundle (inflate 0..0.65) when those tips are not drawn -> overcount, not a finding by itself; t6-beside-after looked at:
  canopy in front of the tower. Short/Off/no-slowmo films (sheets t6-short.jpg, t6-noslow.jpg, night rain) fine.
  BOARD-ed helicopters in PARA-CHECK's lib had rotorRpm ~0.3 at the bail (spawned parked, play(1)): the heli FALLS with
  him (t6-sweep frames: heli right behind him). lib.mjs BOARD now sets rotorRpm=1 for helis (real hover) for my films.
- Step 3a (19:50) results: t13 cool-downs all as designed (skipped jump -> opening plays; fresh jump after a skip plays
  both; re-open 9.5 s after a skipped opening -> openAgain; 3 s after -> none by design). t10 A airport pad hover exits:
  5 m heli drifts 10 m, lands intact, re-entry OK (adrift false); 8 m and 15 m: the Sparrow WRECKS (hp 0) on landing -
  vertical fall is the OLD code (aircraft.js +24 lines only = drift), so pre-existing, not PARA-FIX's. Clinic roof pad 5/8 m:
  stays on the roof (8 m wrecks, same cause). t10 C invalid (spawned into a building at 38,-20) -> redone in t15 from plaza.
  t11: W wall (x 23, z 40, roof 101) 8 m: lands 7 m short, 0 in wall; 20 m fwd held: STOPS 6.7 m from the wall then sinks
  straight down at 11 m/s (look at stills in t15). Blast beside the wall: canopy in a solid 23 frames at (16,19.3,54)
  (something overhead at z~55) -> t15 B. Freefall blast+open 0.9 m from wall: 11 frames, hit a ledge at 18.4 m hp 32 (late
  opening, fine). D bridge invalid: Paloma Bridge deck is at y 0 (no underside). T/S landed short (bad start) -> t15.
  R roof: landed on the 101 m roof hp 100. t15 (chain5) queued after t12.
- Step 3b (20:00): t14 REAL d20 (dialogue ff, getIn, fly 150 m, bail, opener): opener at 3.4 s / 120 m agl, landed dome
  (dy 4, off 0) and terrace (off 40): step passed both. BUT the club Sparrow ends WRECKED and burning on the lawn beside
  the dome (t14-d20-0 picture; log removed:false wrecked:true y 0.1) - PARA-FIX said it vanishes 70 m above him. Hob "has
  control" and vanished. t16 (chain6) logs the heli's path (hover, and 15 m/s) to show why (pilotless rule
  missions.js:3298 needs >70 m with only height ABOVE him counting; heli falls past him). FINDING candidate.
  t12 online knocks: A's own view tumbles/swings, hp 100->92 (blast), 99 (stun), 89 (blow), 80 (canopy blast), skydive
  goes on, lands hp 100; B's puppet of A shows NOTHING (mode 1 pitch 1.57 / mode 10 rollZ 0 throughout) - knock not on the
  wire (mp-session.js:949-956). Before PARA-FIX a knock ended the skydive (B saw him knocked). LOW finding candidate.
- Step 3c (20:12): t16 CONFIRMS d20 finding: club Sparrow hovers ~6 s after the bail, "toJay" (height above him only)
  peaks 57-64 m (<70: missions.js:3298 never removes it) as the opener (3.4 s, 120 m agl) slows him; it then drops past
  him and is wrecked 21.5 m (off 0) / 36.7 m (off 20) from the dome at 10.5 s while he is still 62-68 m up; he lands
  beside the burning wreck (t14-d20-0 picture). t15: W20 stop is the 18.4 m podium wall at x 17.5 (fine); blast case =
  canopy tip on the podium's corner (18.3,18.7,54) ~0.4 s (minor); tunnel: canopy nose hits the stand, lands 3.6 m short
  (fine). NEW: (a) seawall x 424: canopy stopped at 26 m and below, he lands on the boardwalk (can't glide into the bay
  from land low) -> t17 probes the collider and freefall; (b) bail at 60 m hovering + no Space = dead (expected) -> t17
  tests 45/55/65/80 m with Space spam (Full and Off); (c) heli bailed at 28 m/s crashes into the podium and its WRECK
  carries on THROUGH the building (inWall true 5-6 s, x 35->51 inside box 17.5..48.5): _wreckStep has no collision;
  the drift (keeps 28 m/s) exposes it -> t17 pictures. Film sd (Sparrow day) looked at: fine. run.sh now flock-serialised
  (t3-sd and t15 had overlapped at 20:05: sd timings unreliable).
- Step 3d (20:18): t17/t18: seawall = landmarks.js:56/419 invisible 'boundary' wall up to 40 m (pre-existing): body in
  freefall and canopy both stop at x 422.6-423.9 below 40 m and slide down onto the boardwalk (t17-seawall picture) - LOW,
  pre-existing (not PARA-FIX). Low bails 42-90 m with Space until open then let go: all land hp 100 (Full and Off) - fine
  (t17's deaths were my toggle-spam). Wreck: Sparrow bailed at 28 m/s, 60 m up over the plaza: keeps its speed (drift),
  rotor hits at 3.75 s (16,48,52) -> wrecked, wreck flies on at 16 m/s THROUGH tower B (19.5..43.5 x 55.5..82.5, 73.8 m)
  and tower D (50.5..80.5 x 57.5..80.5, 93 m) (t18 inWall frames 5.0-6.5 s; stills t18-wreck-14..17: fireball at the
  face, then gone inside). FINDING: aircraft.js _wreckStep (1151) has no collision; exposed by the drift keeping the bail
  speed (1682-1686). Films sn looked at: fine (the second white heli in t3 wide shots = the script's earlier jump's heli).
- Step 4 (20:25): films done, all 8 sheets looked at in order (sheets/film-{sd,sn,kd,kn}-{j,o}.jpg): no clipping, camAir
  inBox 0 in all jump frames, camBody min 2.35-2.64 m; night ok (Jay ~100 px in the wide shot). Artefact: the t3 script's
  first (timing) jump leaves its aircraft beside the second (white heli in sn wide shots) - not the game. kn agl 288->310
  between frames = flew off a 27 m roof (skyAgl is height above what is under him) - fine. Timing: kn (Skylark, night)
  jump FIRST FRAME 374 ms with 4 NEW shader programs (sn/kd 0 new); kd jump frames 12-30 spikes 97/177 ms; freefall
  also had a 258 ms frame (streaming). -> t19 (chain9) finds the owners of the 4 programs. chain4: para-test running
  (passes so far).
- Step 5 (20:22): para-test 46/46 (para.log). t19: the night Skylark first-frame 370 ms = 4 programs of WORLD content seen
  for the first time after the teleport (terminal carousels, aircraft-albatross airliners MeshBasic) - PARA-CHECK's known
  cause, not new; second jump 17 ms, 0 new. smoke -> save-test -> dry-run --dlc running (chain4).
  Report findings planned: (1) MED d20 club Sparrow wreck by the dome (t14/t16); (2) MED drift -> wreck through towers
  (t15/t18, aircraft.js 1151/1682); (3) LOW online knock invisible to others (t12, mp-session.js 949-956); (4) LOW pre-existing
  seawall invisible wall 40 m (landmarks.js:56/419; t15/t17); (5) LOW pre-existing hover exit >= 8 m wrecks the Sparrow (t10).
- Step 6 DONE (20:40): smoke 73/73 (809 calls), save-test all passed, dry-run --dlc 51/51 (359 s), para-test 46/46, all
  on the final working tree. Report written to docs/dev/reports/PARA-RECHECK.md (5 findings: 2 MEDIUM d20 wreck by the
  dome + drift wreck through towers; LOW online knock unseen; LOW pre-existing bay invisible wall 40 m; LOW pre-existing
  hover exit >= 8 m wrecks the Sparrow). No browser of mine left running (the one up now is TEX-FIX's fixprobe).
