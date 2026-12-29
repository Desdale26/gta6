# WILD-CHECK notes (play-test of merged v3.3.0 tree, read-only)

Tree: /home/user/gta6/vicehaven @ c5cf885 (BIKES-MERGE). Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/WILD-CHECK/
Browser: always via /home/user/gta6-wild/vb.

## Done
- read COMMON, WILD, BIKESHOT docs

## Findings (so far)

## Next
- read WILD-MERGE report, headless header, team test tools for teleport coords/APIs

## Step 1 (done): discovery
- boot ok, no errors; start HUD 1280/960 fine (shots/wc-start_*.png). VH.VERSION still 3.2.2 (lead's job).
- Boats moored: Paloma Harbour ~ (468..528, -1034..-952), thunder (580,-806), quay x~777 z 614..747, riptides (1065,1540), marshhog (-1481,1317).
- Rampage skulls: (62,443) (-240,51) (148,-336) (-344,317) (-880,-262) (1128,-256) (-540,1430) (-553,1700) (-838,1614) (-1505,-480) (-808,330) (100,1380).
- Casino entrance ~ (1046,-48); floor y 5.15.

## Code leads to verify in play (cross-feature "busy" gaps)
- rampages.js:190 _busy() ignores casinoHeist.busy(), marinas race (marinas.run), skysports jetpack.
- casino-heist.js:408 _canStart ignores rampages.active, challenges.active, gravityYard.run, marinas.run.
- casino-heist.js:438 filter blocks only 'mission'/'casinoSeat': challenge markers (E) still start mid-heist (challenges.js:259 start has no busy check).
- skysports.js:524 busy() ignores casinoHeist, rampages, marinas race, gravityYard.
- marinas.js:651 race start ignores heist/rampage.
- missions.js:3473 save: vehicle restored only if VH.CarModels.list() has type -> boats? check save on a boat / swimming / jetpack / wingsuit.

## Step 2 (done): S1 save/continue matrix (scratch s1.mjs) — all fine
- swim, jet ski, bike, jetpack-lit (on ground; flight needs press jump then hold), wingsuit at 860 m, rampage, wingsuit course: save ok, Continue puts him safe (swim stays swim, boat restored, air -> ground below, rampage loan returned). No errors.

## Step 3 (done): S2 conflicts (scratch s2.mjs, shots s2-*)
- F1 CONFIRMED: during a heist prep (wheels) all of these start on top of it: rampage skull (walk in), Courier Rush (E at marker), wingsuit course wing_bridge, Lagoon Sprint boat race. Heist job keeps running underneath (HUD objective + challenge/rampage card together). shots s2-heist-rampage, s2-heist-course.
- rampage card (top right) covers the waypoint distance label ("1202 m") - minor.
- minigun rampage + jetpack lit: minigun stowed (fists) while rampage clock runs; cutting the pack at 22 m kills Jay (fall) - by design probably.

## Step 4 (done): S3 Outbreak transitions (s3.mjs) — Outbreak itself clean
- rampage/jet ski+heat3+police boat/jetpack lit+heist prep -> quit -> Arcade -> Play: no loan, no skulls, no rampage card, no police boats, no jet, heist off. Continue/New Game after: clean.
- Notifications/achievement toasts are real-time setTimeout only (hud.js:816) and nothing clears them on toTitle: story cards carry into Outbreak and the "Outbreak" card into the story (s3-continue2, s3-ob1). (WILD-MERGE note confirmed, low.)
- 960: "OUTBREAK · Hold the line" intro over district label (s3-ob1_960) - WILD-MERGE note confirmed, low/transient.

## Step 5 (done): S4/S4b world meetings (s4b.mjs)
- jetpack onto casino roof (12.65): only way down = keycard staff lift; stepping off: south 45hp left, north 34, east/west 2 hp (of 100). low.
- tuned drifter down slipway: sinks, swims, mods kept. OK. bike off quay: swims. OK.
- jetpack at 17.8 m, pistol: traffic Kestrel rider shot off at 49 m. OK.
- splat rampage + street score: 1280 stacked fine; 960 the score box covers the rampage counter+clock (s4b-splat_960). 

## Step 6 (done): S5 .vh-street CLASS CLASH (s5.mjs, compare with WILD-MERGE/vicehaven-3.2.2.html)
- streetscore.js:84 root class 'vh-street' == encounters.js:502 card class 'vh-street'. css/street.css (v3.2.2, loaded after stunts.css, index.html:22-23) overrides the meter: top 6.6rem (99px) not 31%, card bg/border/z11, body.armed top 11.6rem. stunts.css gives the encounter card text-align:right (v3.2.2: start) and moves it to 46% during rampage.
- Both up at once (drive + Street race encounter): both at top 99px, meter "CRASHED · 149 LOST" drawn over the encounter card (s5-now-both_1280). s5-cmp-encounter.png (old top, new bottom).

## Step 7 (done): S6 old game (s6.mjs, s6b.mjs)
- story start: m01_homecoming auto-starts, cutscene fine at 960. Sparrow bail at 700 m -> Q wingsuit spreads (131 km/h). OK.
- Talon eject with cine 'full' stalls at eject t=0.6 in headless (timeScale 0.3 forever) = harness artifact (cine needs frames; para-test passes). cine off: falls normally.
- pause/resume while swimming and jet flying keeps state. Death on lit jetpack: jet cleared, hospital respawn. Phone Things-to-do, map fine. MP button opens 'mp' screen offline.
- (death message "Thrown off your bike" came from MY object source; real sources are strings: not a bug)

## Step 8 (done): perf vs v3.2.2 (scratch WILD-CHECK/perf/wc-perf.{json,md}, run.log), medium, order v322,now,v322,now
- downtown frame 12.3/12.0 -> 12.6/12.8 ms (means 12.94/12.38 -> 12.85/12.58: equal); calls 608/626 -> 621/623; sim +0.30 (vehicles.fixedUpdate +0.22, cars counted 82 -> 105: moored boats etc.)
- onfoot 13.9/12.9 -> 13.5/12.9; calls 682/646 -> 690/668. drive 9.6/9.6 -> 9.9/9.3; calls 490 -> 493/492. programs 150 -> 161.
- WILD-MERGE's downtown +1.7 ms NOT reproduced: within noise now. No finding.

## Step 9 (done): S7 police on the water (s7.mjs, s7b.mjs, s7c.mjs)
- F3 CONFIRMED (medium): Harbour Patrol rounds all hit their OWN patrol boat. Jet ski still: 52/52 traces = car:patrol(pol), Jay 0 hits, jet ski 1000->1000. Launch: 49/49, patrol 1000->592. Swimmer: 43/43 car:patrol, Jay 0 hits, patrol 1000->642 (s7c-swim-heat).
  Cause: marinas.js:513-519 fake shooter at hull edge (hx+0.4 along aim, deck height) with no inCar; combat.js:2043-2044 npcFire passes own vehicle only for bikes (isBike). Boats branch same (trace(...,a,null) at its combat.js:1949).
- Kestrel at heat 3 on Grand Ave for 60 s: 0 police shots (pre-existing canSee per BIKES-MERGE; not mine).
- Torque Monkeys opens mid-heist (Wheels: Peregrine into bay -> menu). tuneshops.js:661-672 no missions.run/job check (chopshops.js:688,840 and garage.js:382 refuse during jobs). low.

## Step 10 (done): S8 HUD sweep 960/1280 (s8.mjs; sheets shots/sheet8a.png sheet8b.png), S9 board keys (s9.mjs)
- boat race, course, jet, swim, tune menu, slot, Gravity Yard: fit at 960. Toasts/level-up popups cover the challenge timer briefly (transient).
- rampage card (top 13rem) draws over the Getting Started checklist on foot at 960 and 1280 (STUNTS-FIX "rough", still open). low.
- F4 heist board at 960x540: .cas-board max-height 62vh (casino.css:551-557) scrolls but keyboard focus does not scroll: ArrowDown x4/x5 puts focus on "Quiet" (y 461-507) and the start row (512-558) below the visible board (167-464), scrollTop stays 0 (s9-board-down_960). No scrollIntoView in casino js. low-medium.

## Step 11 (done): S10 encounters (s10.mjs)
- street encounters start by themselves during a rampage (mugging, card pushed to 46% by stunts.css, right-aligned) and during a Gravity Yard run (car thief): encounters.js:809-845 knows none of the WILD jobs. Folded into F1 (and F2 for the look).

## Done: report docs/dev/reports/WILD-CHECK.md and WILD-CHECK.json written (F1-F9). Committed notes+report+json only.
