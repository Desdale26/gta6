# BOATS-FIX report (fix/boats, after BOATS-CHECK of c16f385)

Player report: Danny, "bro why ccant i drive any boats". BOATS-BUILD (c16f385) fixed the story side. BOATS-CHECK confirmed that and raised 8 findings, mostly online. I checked all 8 in play.
- 7 are fixed.
- F7 (the Swift parked along the quay from spot 12) is only partly fixed: I rejected the layout change. Reasons below.
- No new server message types. Everything uses the existing 'tk', 'jk' and 'rd' events, so the live server (modes 0..10) needs no redeploy.

The previous BOATS-FIX report (v3.3.0, wild/boats) is now `BOATS-FIX-v330.md`.

Scratch: `/tmp/claude-0/s/691957024189/scratchpad/boatsfix/BOATS-FIX/` (verify/, online/, mp/, f7/, shots2/, sweep/ with every suite's log).
Contact sheet: `docs/dev/reports/boats-contact.png` (12 labelled tiles; I looked at every tile).

## Findings

**F1 (high): online, a friend's abandoned boat said "Climb aboard", then "Can't get in", when the friend was more than about 400 m away. Fixed.**
- Cause: the owner checked the asker against its own copy of the asker's position. Beyond the server's 400 m range that copy is stale.
- Fix: the 'jk' handler in mp-world.js now takes the asker's latest record (`ring.last`). Once the asker is out of range it takes the server's map blip (`r.far`) instead. The limit is 20 m (was 15 m against the stale copy).
- Proof: mp-test 37a. A rides a jet ski, leaves it and goes 900 m away. B swims up, gets "Climb aboard", presses F and is aboard under the same nid. Before the fix, BOATS-CHECK's o2.mjs at 900 m gave "Can't get in" twice.

**F2 (high): online ghost boat. You could never take it, and its berth never refilled. Fixed.**
- Cause: the owner let the boat go ('vg'), but only players near the owner heard it. B's copy stayed where B last saw it, and B's F went as a 'jk' to an owner who no longer had the boat.
- Fix in mp-world.js `_askToEnter`: for an undriven puppet boat, B now always sends 'tk' first. The server grants it only if nobody owns the boat (the ghost). B sends 'jk' after it only if the owner is still in the room.
- Fix in mp-combat.js `onHandOver`, "ours now": B re-sends the boat's descriptor (from the descriptors map, the puppet, or one made from the vehicle) as pending, so other players can draw it again.
- The berth's spot now points at a boat that exists (B's), so the spot logic is consistent again.
- Proof: mp-test 37b. A lets a jet ski go while B is far off. B finds it, gets "Climb aboard", presses F and is aboard. A comes back and sees it as B's.
- Not done: an untouched ghost still sits there until someone presses F on it. There is no time-out for silent copies (see "Still rough").

**F3 (medium): Continue while standing on the pontoon's edge beside a moored boat, and the boat was gone. Fixed.**
- In vehicles.js `_onFootprint`, a boat spot ignores Jay when he stands on solid ground above the water (y > surface + 0.25): the pontoon or quay edge.
- If he really is on the spot (in the water) during the post-reset window, the spot is marked owed (`s._owed`). It refills as soon as he moves off, even in view.
- Proof: boats-play "edge". Continue 0.3 m off spots 1, 3 and 5: the boat is there, the prompt shows, and F boards. In the water on a spot as the world resets, the boat is back once he swims 4.6 m off. BOATS-CHECK's t1b repro now passes.

**F4 (medium): online, with a gun in hand you couldn't ride in a friend's boat. Fixed.**
- In `_askToEnter`, a boat with a driver is never a car-jack ('jk'); boats can't be jacked anyway. F always asks for a lift ('rd'), and the toast drops the gun hint. This applies to boats only: a tank lift would answer "It's full".
- The related gap is fixed too. swim.js `_findBoat` now accepts a friend's driven boat, so the prompt shows "Ask for a lift on the X" from the water. `_lift` accepts a swimmer and takes him out of the water first.
- Proof: mp-test 37c. Gun in hand, A swims up to B's stopped jet ski, gets "Ask for a lift", presses F and rides with B.

**F5 (low): a passenger couldn't see themselves in an open boat. Fixed.**
- player.js: when Jay is riding along (`passengerOf`) and the vehicle has `posePassenger`, he is posed there instead of hidden.
- Proof: mp-test 37c checks that A is visible on A's own screen. Contact sheet tile 4 shows A behind Bea on the jet ski, "Riding with Bea".

**F6 (low): scenery hulls in the yacht club's south channel stuck out past the finger tips. Fixed.**
- coralmarina.js: club scenery boats on the channel side are at most finger length minus 1.2 m, so they end at z -1040.
- Proof: boats-play "cove": 8 hulls, lowest z -1040.00. Tile 5 shows a jet ski in the channel.

**F7 (low): panicky W+D from Harbour spot 12 parks the Swift along the quay. Partly fixed; the rest rejected.**
- Wall slide: in vehicles.js, a hull's wall friction stays 0.06 at low slide speed and rises to 0.30 between 10 and 18 m/s. Low-speed pivoting off a quay is unchanged, and a full-speed grind now loses more speed.
  - My first version ramped between 5 and 15 m/s. It made boats-play's "trapped" check fail: the Swift at spot 12 after W+A held 3 s. That run is deterministic, and it passes 28/28 with the 10-18 ramp.
- Spot-12 pocket after 8 s of W+D: still as BOATS-CHECK found it. The Swift lies along the quay face, with the moored Riptide spot (z 668.8) astern and scenery boat 72 ahead. S+A swings it out, then W leaves.
  - Rejected because it would need a layout change on the busy quay. It is escapable, and boats-play's 3 s trap check and the scripted driver (28/28 out within 40 s) both pass.
  - I could not reproduce BOATS-CHECK's 20 m/s slide along the north wall with the scripts I had, so the benefit of the wall-friction change is not measured.

**F8 (low): map anchor name; the cove's rack kayaks. Fixed.**
- The anchor now reads "Boats: Paloma Harbour (the Old Paloma quay)" (marinas.js ANCHORS).
- palomacove.js registers the rack kayaks as scenery too, so F there says "Not that one. Kayaks are for hire at the hut on the beach…" (tile 6).

## Found during the sweep

**bikeshot-test check 16 failed: it found no clear stretch of quay. Fixed in the test.**
- Cause: BOATS-BUILD's stone edge collider along the quay face (marinas.js:170, x 780-783, top at kerb height) sits inside the test's "is this stretch clear" box at every z, so cz was 0.
- Fix: the test ignores that low stone edge. It now finds z 650, and all 42 pass.
- This failure came from c16f385, not from this pass.

## Tests (src, in the worktree, all through the flock)

| Suite | Result |
|---|---|
| boats-play (+ new parts edge, cove) | 25/25 |
| boats-test | 31/31 |
| smoke | 73/73 (788 draw calls; 802 on the re-run, both under budget) |
| save-test | 26/26 |
| sky-test | 60/60 |
| outbreak-test | 43/43 |
| casino-test | 59/59 |
| stunts-test | 45/45 |
| bikeshot-test | 42/42 (after the test fix above) |
| tune-test | 43/43 |
| para-test | 100/100 |
| mp-test --only 3,5,16,35,36,37 | 54/55. The one fail was 5's "B's copy became the puppet": a passing traffic halcyon was counted as a second copy. That case is known to be flaky. |
| mp-test --only 5, rerun | 31/31 |
| validate-story | 0 problems, 1 warning (as before) |
| dry-run --dlc | 51/51 |

Notes on the runs:
- mp-test 36 is BOATS-BUILD's hand-over case. 37 is new: 37a far owner, 37b ghost, 37c armed lift from the water plus seeing yourself.
- Most of the sweep ran on the tree with the first F7 ramp (5-15 m/s): save, sky, outbreak, casino, stunts. The suites that touch boats were re-run after it was narrowed: boats-play, boats-test, bikeshot, tune, para, mp, story and dlc. Smoke was re-run too (73/73).

## Still rough
- Online ghost copies are never timed out. A boat whose owner let it go out of earshot stays drawn, at the berth, until someone presses F (which now works) or the owner leaves the room. Its berth refills only once it is taken and moved.
- Spot 12's W+D pocket (F7). It can be escaped, but it is not obvious.
- Online, the asker's position for a far hand-over comes from the server's map blip. It updates about once a second, so the 20 m limit is lenient on purpose.
