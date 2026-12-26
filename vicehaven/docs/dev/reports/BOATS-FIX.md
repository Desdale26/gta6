# BOATS-FIX report (wild/boats, afa2c62 → HEAD)

I checked all 18 findings from BOATS-CHECK (C1-C7) and BOATS-REVIEW (R1-R11) in play. All 18 were real, and all are now fixed, the lows included. C4, the bridges, needed new world work: both lagoon crossings now rise over a navigation span. Smoke, save-test, boats-test, validate-story and dry-run --dlc pass. mp-test --only 3,5,35 passes; one flaky count in check 5 passed on a rerun (details under Tests).

Scratch scripts and logs: `/tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/BOATS-FIX/`
- Play scripts: fix1.mjs, fix2.mjs, br1.mjs to br6.mjs, race.mjs (autopilot), mpr8.mjs (two players online), each with a matching .log.
- Contact sheets: fix1-sheet, br1-sheet1/2, br2-sheet1, br4-sheet, bt-sheet, mpr8-B-small.

Screenshots are in /tmp/vicehaven-shots (fix1-*, br1-*, br2-*, br4-*, br5-*, mpr8-B) and in scratch shots/ (boats-*). I looked at all of them.

## Findings

### Fixed in the first run (commits 6dfaa25, 3ae23df)

**C1 (high): a wall hit counted twice. Fixed.**
- Cause: the contact point was a corner 16 m along the causeway's parapet box, so a square-on hit became a spin and the hull hit again a step later.
- Fix: in `_satBox`, a face-to-face contact now uses the middle of the overlap along the face (vehicles.js:344).
- Before: two hits in one crash, hp 1000 → 690 → 362.
- After, one hit each, with no explosion:

  | Run | Speed | Health after |
  |---|---|---|
  | Riptide | 20.3 m/s | 499 |
  | Riptide at a glancing 0.35 rad | 18.6 then 2.6 m/s | 590 |
  | Thunderchild | 24.1 m/s | 480 |
  | A car into a wall | 22.2 m/s | 350 (as before) |

**C2 (high): the patrol boat runs a swimmer down. Fixed.**
- Helmsman (boats.js:1340): it brakes on a stopping curve, `vMax = sqrt(5·(d − close))`, and goes astern inside `close`. For a swimmer, `close` is 16 m (marinas.js:553).
- `swim._struck` (swim.js:351) hits once per knock: nothing again for 0.8 s, and the same boat not again for 2.5 s.
- After: in five runs the boat stood off 12.6-14.5 m, with no hits and no death. A driverless Swift sliding over him hits once for 37, and he lives on 78 hp.

**C3 (medium): arrested from a boardwalk 2.4 m above. Fixed.**
- No bust while he swims, and on foot only within 1.2 m of height (police.js:683, :688).
- After: an officer 1.7 m away and 2.7 m above gives bust 0.

**C5 (low) and R4 (medium): the start ring hijacks cruising boats, and stopping after the finish restarts the race. Fixed.**
- A ring arms only once the boat has been outside it, and the race starts after 0.8 s stopped in it (marinas.js:649). It says "Stop in the ring to start".
- After: cruising through the Slalom ring at 21 km/h starts nothing, and stopping starts it. Stopping in the ring after a finish starts nothing.

**C6 (low): boats counted as cars taken. Fixed.**
- main.js:442. After: boarding a moored Launch with F leaves carsStolen at 1, and a car still adds 1.

**C7 and R9 (low): per-frame allocation, and `_froze` never set. Fixed.**
- `_dropRemoved` works in place, and the alive count is a loop (marinas.js:443). `_froze` is set and cleared (:716).
- After: the police array is the same object from frame to frame.

**R1 (high): parachuting into the water leaves the skydive running. Fixed.**
- Going into the water now resets the skydive and quietens it (player.js:1530).
- After: skyView off, no canopy, wind 0, warn 0, camera turn 0.

**R2 (high): walking on Willow Lake. Fixed.**
- `checkGround` now uses the lake's real depth (swim.js:175).
- After: out of a rowing boat in the middle of the lake, he swims (y -0.98).

**R5 (medium): the police boat can't be taken. Fixed.**
- You can swim up to a police boat lying still and press F ("Take the Harbour Patrol"). The crew go over the side and it counts as jacked (swim.js:665, board step).
- After: aboard at 3 stars, and Coastguard unlocks.

**R6 (low): race Rep has no cap. Fixed.**
- A better medal pays 'boatraceMedal' once. A repeat pays only with a medal, capped by `rep.js LIMITS.boatrace [120, 600]` (marinas.js:829, rep.js:141).
- After: 12 gold repeats paid 30 × 4 and then nothing.

**R7 (low): wrecks never sink. Fixed.**
- The float line sinks after 6 s (boats.js:945). After: the wreck goes from -1.12 to -7.42 (sea floor -8).

**R8 (low): an online passenger in a sunk car is not rescued. Fixed.**
- main.js:1660. Checked online with mpr8.mjs (two players): B rides in A's car, and A drives off Paloma Harbour's quay. The car reaches the bottom, B gets out about 1.5 s later and swims up (y -8 → -4.3).
- Rough: B shows "knocked" for 2 s on the bottom before swimming. That is the passenger dismount path.

**R10 (low): boats are not prebuilt. Fixed.**
- `VH.Boats.prebuild(group)` builds every type in every colour, plus warm models drawn once while loading. marinas.js:613 calls it, and its first update drops the models.

**R11 (low): the big map says "Street race". Fixed.**
- Type 'boatrace': "Boat race", with its own tip and the race glyph (marinas.js:1048).

### R3 (medium): police on foot follow a swimmer. Fixed (first run, plus this run)
- People stop at the edge of deep water (crowd.js `_deepAhead`, :867/:896), and officers hold there (police.js:289).
- After: three officers deployed on Paloma Harbour's quay stop at x 780 (y 0), 8 m from him, with no bust. Once he climbs out, they arrest him.
- New this run: anyone who still ends up deep in the bay is removed with a splash, as if they swam off (crowd.js:829/:840). That covers a crew member shoved off a jacked boat, or someone over a quay in a scuffle. Verified: a walker and an officer put on the sea bed are both gone within a second.
- The quay stays open: it is a working quay, and nobody walks off it now.

### C4 (medium): the causeways sit in the water. Fixed (this run)
**What I built** (island.js:157-300):
- The Paloma Bridge and the Southbay Causeway rise 5.4 m over a navigation span at x 580-624.
- The ramps are 60 m long and eased (13.5% at their steepest), at x 520-580 and 624-684. They stand on a solid embankment whose sides are the parapets.
- The span's underside is 5.3 m above the water. It rests on two abutments that go down to the sea floor, with a red and a green light on each.
- There are no piers in the channel. Lamps, hangers and the causeway's festoon lights (neonstrand.js:990) follow `VH.Island.deckY`.
- world.js:564 stops the flat road, its collider and its markings at `VH.Island.raisedGap` (x 520-684).
- Everything merges into the existing chunk surfaces, so there are no new draw calls.

**Verified:**
- Road height goes smoothly 0 → 5.4. Clearance over the channel is 4.2.
- A car crosses at 109-180 km/h both ways on both bridges with no hits and no hop (max y 5.4). The other Southbay runs hit only traffic cars (mesa, pipit).
- Jay walks up the walkway (y 5.55).
- The Riptide, the patrol (the tallest boat) and the Thunderchild pass under with no hits. The embankment is solid (a Riptide into it: one hit). He swims under.

**Police boats:** marinas.js:454 `_via` sends a police boat through the nearer span between the lagoon and a bay. Verified: it followed a jet ski through the Southbay span at x 602, with no hits.

**Lagoon Sprint:** now goes under both bridges twice (24 gates).
- race.mjs (an autopilot that brakes for turns) did 172.7 s. boats-test's autopilot did 165.1 s. Neither hit anything.
- Gold 169 / silver 186 / bronze 211, paying $1,200 / 600 / 260.

**Pictures:** br2-* in daylight, from the lagoon, the side, the north and the road on top, from under the span, and from the air. br4-race-under-southbay shows the race going under.

**Docs:** docs/WORLD.md, and the island.js header.

## Tests
- **Smoke:** 73/73, with 784 draw calls.
- **save-test:** all passed.
- **boats-test:** 31/31. The race start now cruises through the ring (no start), then stops in it.
- **validate-story:** 0 problems.
- **mp-test --only 3,5,35:**
  - Everything passed except "5. B's copy of that car became the puppet". Its `copiesBefore` counts every vehicle within 6 m, and was 2: a traffic car passing by.
  - The part that matters passed: one puppet of the right type and colour.
  - The rerun of --only 3,5 is below.
- **mp-test --only 3,5, rerun:** 29/29, and check 5 passes (copiesBefore 1).
- **dry-run --dlc:** 51/51 runs pass (45 jobs). I ran it because I touched world.js and neonstrand.js.
- **mpr8.mjs (R8):** passes.
- **node --check:** clean on every file I touched.

## Perf
perf.mjs, medium preset, on BOATS-CHECK's spots. Before is BOATS-CHECK's run of the same build without these fixes; after is this run (scratch perf/boats-fix.md).

| spot | before ms / calls | after ms / calls |
|---|---|---|
| downtown | 13.4 / 621 | 12.8 / 613 |
| harborpoint | 13.3 / 584 | 12.0 / 560 |
| sandpiper | 12.7 / 507 | 10.2 / 507 |
| coralmarina | 13.3 / 554 | 11.3 / 551 |
| oldpaloma | 9.2 / 398 | 9.6 / 399 |
| palomacove | 10.2 / 360 | 8.0 / 357 |
| drive | 10.2 / 502 | 8.8 / 493 |
| bridge | 10.6 / 420 | 8.1 / 414 |

- The bridge spot now stands on the raised span at y 5.4.
- Draw calls are the same or lower everywhere, because the span merges into the chunk surfaces. Frame-time differences are within machine noise.
- Downtown's p95 of 49.8 ms was one frame where every timer spiked together, which is machine noise. BOATS-CHECK saw the same thing at Sandpiper.
- The new per-frame work has no allocation and costs little:
  - Each moving person does one `Water.surface` test, which is a comparison on dry land.
  - The bay check runs only below y -1.9.
  - `_via` is a few comparisons for each police boat.

## Files changed (afa2c62 → HEAD)
js/vehicles/vehicles.js, js/vehicles/boats.js, js/marinas.js, js/swim.js, js/police.js, js/crowd.js, js/player.js, js/main.js, js/rep.js, js/island.js, js/world.js, js/districts/neonstrand.js, tools/boats-test.mjs, docs/WORLD.md, plus these notes and this report.

Shared-file hunks are small: main.js (2), player.js (1), vehicles.js (1), world.js (1, `_buildSegment`) and neonstrand.js (1, the causeway festoon loop; the CASINO team works on the Neon Strand, so watch for a conflict at merge).

## Left or rough
- An online passenger shows "knocked" for 2 s on the bottom before swimming up (the existing passenger dismount).
- A police boat between the north and south bays still steers straight (round the island, no path-finding). It spawns in its target's stretch of water, so this rarely shows.

## Suggested What's new
"Open water, fixed up: Isla Paloma's two bridges now rise over a navigation span, so you can take a boat under them from the lagoon out to the bay, and the Lagoon Sprint now goes under both. The Harbour Patrol stands off a swimmer instead of running him over (swim up and take their boat), a head-on knock no longer wrecks a jet ski, and the police can't cuff you from the quay while you swim."
