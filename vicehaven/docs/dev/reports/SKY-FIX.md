# SKY-FIX report: every SKY-CHECK and SKY-REVIEW finding checked and fixed

**Where:** worktree /home/user/gta6-wild/sky/vicehaven, branch wild/sky. My work starts from 8735041: the WIP SNAPSHOT 9493930, then 8ee0041, the Wedge and auto-opener commit, then notes and this report.

**Outcome:** I checked all 14 findings. All 14 were real and all 14 are fixed. I also found and fixed one more problem: the Ardent Tower roof was solid where nothing is drawn.

**Tests:** sky-test 60/60 (43 old checks plus 17 new ones in a `fixes` part, one per finding). para-test 100/100, smoke 73/73, save-test all passed. solidity on the Wedge gave 0 ghost and 0 invisible. node --check passes on every file I touched. Every browser run went through /home/user/gta6-wild/vb.

## Findings

| # | Finding | Verdict | Fix (file) |
|---|---|---|---|
| C1 high | The straight BASE jump from the Ardent lift lands on the setback and kills him | **fixed** | skysports.js LIFTS: he now faces yaw 2.0, east-north-east toward the water, and lands at (82,-449). See "Extra" below. |
| C2 med | The Northgate One lift faces Ardent Tower | **fixed** | He now faces yaw -PI/2, west, away from the towers. The roof card says "Run straight off the edge ahead, the clear side". |
| C3 med | The jetpack stays lit into on-foot challenges; Yard Run gold flown | **fixed** | challenges.js start() calls skySports.stowJet(). _toggleJet already refuses during a run. |
| C4 med | Arrested in mid-air while hovering | **fixed** | police.js _updateBust skips officers more than 2.2 m above or below him. |
| C5 low | An arrest leaves the jetpack lit | **fixed** | 'player:arrested' calls stowJet. _toggleJet refuses while g._arresting is set. |
| C6 low | A missed finish ring still medals | **fixed** | challenges.js _miss on the last ring calls _fail('Missed the finish'), with no penalty added. If he is low, the auto-opener now opens the canopy: it is the new skysports.autoOpen, shared with challenge:finish. |
| C7 low | The jetpack stays lit through the sea | **fixed** | 'player:splash' calls stowJet and shows a toast. 'player:unstuck' calls stowJet. The pack will not light in the water ("It won't light wet"). |
| R1 med | Retrying during the crash ragdoll leaves a stale ragdoll | **fixed** | SkyCourses.place now calls p._clearRagdoll() and sets p._thrown = false. |
| R2 med | Online, the Cloudbreak props are invisible but solid | **fixed** | The shop and boards are drawn online too, since they are solid. Kit and the card stay offline. blips() skips online, and the lift items are disabled online. |
| R3 low | Lifts, the ride up and courses teleport him during a job | **fixed** | New skySports.busy() makes the same checks as fasttravel `_why`. It gates _ride, the card's ride-up and course rows, and SkyCourses.canStart. |
| R4 low | The _dropRide timer has no guard and keeps a lit jetpack | **fixed** | The timer checks the state again (title, busy, dead, in a vehicle) and refunds the $300. It stows the jet before the drop. |
| R5 low | The one-hand swap leaves _preDriveby set | **fixed** | _oneHand restores combat._preDriveby. Cutting the jet with the key gives the two-handed gun back (stowJet(true)). |
| R6 low | The $250 rig is lost on Continue | **fixed** | serialize() saves `rig` and load() restores it. Old saves load. |
| R7 low | Stats after jetpack and wingsuit flights are wrong | **fixed** | jetpack.js step sets _fallStartY every frame. A fold and spread in the same freefall continues the same flight. |

## Extra: Ardent Tower's roof was solid where nothing was drawn
- Ardent Tower is skyline.js "The Wedge", at x 38..86, z -461..-435. Its glass roof is drawn as one slope from 196 m (west) to 236 m (east).
- Its collision was two flat boxes, at 196 m and 224 m. The old lift point put Jay 3.7 m inside the drawn glass. With the new heading, the camera sat inside it too, and the screen was blank (picture p2-ardent-roof).
- **Fix:** skyline.js wedge(). The east box is replaced by `physics.addRamp(cx, cz, hd, hw, PI/2, 0, 196, 236)`, so the roof is solid exactly where it is drawn. The lift now lets him out at 232.7 m, 4.4 m from the high edge.
- I walked down and back up the slope without trouble (p4).
- I checked the Northgate Needle course rings: none is inside the changed volume.

## Verified in play (scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/SKY-FIX/, p1-p4)
**Police**
- Hovering at 27 m at heat 2 for 60 s, with officers 1.3-1.8 m under him: bust stayed at 0.
- After he landed among them: arrested at y 0.1.
- Released with no jet and no flames.

**Courses**
- Grand Avenue Canyon and the Bridge Run, last ring flown 25 m wide:
  - The run fails with "Missed the finish": no medal, $0. A +$800 seen once was a Street Rep level-up bonus.
  - The canopy opens at about 30 m above the ground.
- Clean runs of both still take gold.

**Lifts**
- All three lifts tried two ways: run off as turned with Q, then hands off or diving: 10 s of glide and no crash.
- Ardent: 161 m at 3 s, then landed in the city.

**Ride up**
- With the jet lit: out of the door with no jet.

**Screenshots I looked at**
- fix-roof-* and sky-fix-roof-*: all three roofs, with Jay visible.
- fix-glide3/7-*.
- p3 and p4: the Wedge's slope and Jay standing on the drawn glass.
- fix-hover-police, fix-after-arrest (no flames at the precinct).
- fix-miss-* (the "Missed the finish" card), fix-drop-ride, sky-fix-jet-sea (the "It won't light wet" toast).
- sky-sheet.png.

**sky-test changes**
- The new `fixes` part.
- The test-side causes of its first failures:
  - A 10 s dive into the ground is the player's choice, so the test now dives for 4 s, then levels out.
  - The interaction's 1.5 s real-time cooldown is cleared between rides.
  - The stand-in odd-job shift is never stepped.

## Perf (tools/perf.mjs, medium, the same six spots; docs/dev/perf/sky-fix.md)
| spot | SKY-BUILD after | SKY-FIX |
|---|---|---|
| downtown | 621 / 12.3 | 611 / 9.1 |
| northgate | 605 / 11.2 | 597 / 10.4 |
| onfoot | 627 / 12.5 | 626 / 9.8 |
| palomaheights | 402 / 9.3 | 410 / 7.8 |
| palomafield | 444 / 8.4 | 449 / 7.3 |
| bridge | 419 / 8.6 | 414 / 7.2 |

Cells are draw calls / frame ms. The draw-call differences are traffic, and the ms show the machine was less busy, not a speed-up.
- No per-frame allocation added. busy() runs only on presses, and the lift items are toggled only when online play changes.
- Smoke's draw calls: 793.

## Files
js/challenges.js, js/jetpack.js, js/police.js, js/skyline.js (the Wedge collider only), js/skysports.js and tools/sky-test.mjs. Also docs/dev/perf/sky-fix.*, notes/SKY-FIX.md and this report.

## Left / rough
- Nothing is left open.
- The skyline.js edit (one collider) sits outside the SKY files. WILD-MERGE should keep it.
- Online, the shop's props are now drawn near Paloma Field, the same as offline: 2 calls within 650 m.

## Suggested What's new line
"Sky fixes: the roof lifts face the clear way off, Ardent Tower's glass roof is solid, the rocket pack is put away by arrests, the sea and challenges, and the finish ring has to be flown through."
