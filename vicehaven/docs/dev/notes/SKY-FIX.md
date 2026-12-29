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

## Next
node --check, sky-test --only fixes, full sky-test, para-test, smoke, save-test, perf, screenshots, report.
