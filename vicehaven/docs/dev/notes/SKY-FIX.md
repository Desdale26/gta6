# SKY-FIX notes

Worktree /home/user/gta6-wild/sky/vicehaven, branch wild/sky. Findings: reports/SKY-CHECK.md (C1-C7), reports/SKY-REVIEW.md (R1-R7).

## Step 1 (earlier run, WIP SNAPSHOT 9493930): fix edits, re-checked in this run
- C1/C2 lifts: skysports.js LIFTS yaw: Northgate One -PI/2 (west), Ardent 2.0 (ENE, to the water). Roof card text "Run straight off the edge ahead".
- C3: challenges.js start() calls skySports.stowJet(); _toggleJet already refuses in a run.
- C4: police.js _updateBust skips officers > 2.2 m above/below him.
- C5: skysports 'player:arrested' -> stowJet; _toggleJet refuses while g._arresting.
- C6: challenges.js _miss on the finish ring -> _fail('Missed the finish').
- C7: 'player:splash' -> stowJet + toast; 'player:unstuck' -> stowJet; won't light in the water (_toggleJet).
- R1: SkyCourses.place: p._clearRagdoll(); p._thrown = false.
- R2: shop/boards meshes shown online too (props are solid); blips() skips online; lift items disabled online (liftItems).
- R3: skySports.busy() (as fasttravel _why) refuses lifts, the ride up, the card's course rows, canStart.
- R4: _dropRide timer re-checks state/busy/dead/vehicle (refunds), stowJet before the drop.
- R5: _oneHand restores combat._preDriveby; remembers _preJet; stowJet(true) from the key gives it back.
- R6: serialize rig: chutePack; load restores it.
- R7: jetpack.js step sets _fallStartY each frame; wingsuit:spread in the same freefall (same p.parachute) continues the flight.
- tools/sky-test.mjs: new part 'fixes' with a check per finding.

## Step 2 (this run)
- sky-test --only fixes: 17/18 first; the failures were test-side (diving 10 s into the ground is the player's choice: now 4 s dive then level;
  interaction's 1.5 s real-time cooldown between two Ardent rides: cleared in the test; a fake odd-job shift stepped by oddjobs: now only
  for the moment of asking). Then 18/18. Full sky-test 60/60 (commit 8ee0041).
- Play script p1 (scratch SKY-FIX/p1.mjs): hover 60 s at heat 2 with officers 1.3-1.8 m under him: bust 0; landed among them: arrested at
  y 0.1; after: no jet, no flames. Missed finish on Canyon and Bridge: fail, no medal, $0 (the +$800 seen once was a Street Rep level-up bonus).
  Clean runs still gold. NG1 and Ardent lifts: run off as turned + Q: glide, no crash.
- Found: Ardent Tower = skyline.js The Wedge (x 38..86, z -461..-435): its roof is a glass slope 196 (west) -> 236 (east), but its collision
  was two flat boxes (196 west half, 224 east half). The lift's roof (76,-448) put him 3.7 m inside the drawn glass; the camera behind him
  (yaw 2.0) was inside it: a blank screen. Fixed: skyline.js wedge: the east-half box replaced by physics.addRamp(cx, cz, hd, hw, PI/2, 0,
  196, 236) (local +Z -> world +X at yaw PI/2, as landmarks.js uses -PI/2 for -X). Lift roof now (82,-449) at 232.7 m, 4.4 m from the high
  edge, yaw 2.0. Walked down and up the slope fine (p4).
- Missed finish fail now runs the auto-opener (skysports.autoOpen, shared with challenge:finish); the miss penalty isn't added to a failed time.

## Done
sky-test 60/60, para 100/100, smoke 73/73, save-test pass, solidity 0/0, perf sky-fix; report written.
