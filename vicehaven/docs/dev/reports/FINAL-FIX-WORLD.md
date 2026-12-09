FINAL-FIX-WORLD report: the 7 FINAL-WORLD findings (on HEAD c588e34). All 7 were real, and all 7 are fixed. Log: docs/dev/notes/FINAL-FIX-WORLD.md. Scripts and shots: scratch FINAL-FIX-WORLD/ (ft1-ft9, cw1-cw3, calls.mjs).

SUMMARY
I checked every finding with my own scripts before changing anything, then fixed each one in the file that builds the thing and re-ran what proves it. The fort lighthouse needed no change: Old Paloma already draws its undersides. Everything passes: node --check, solidity 0/0 over every fix, validate-story with 0 problems, dry-run --dlc 51/51, smoke 73/73 and save-test 26/26. On High the review's busiest views now peak at 963 draw calls.

MEDIUM
M1. d21's objectives sent Jay to the wrong roofs: fixed.
- Real: all three groups spawned at plaza_roofs, the east row (dlc-act3b.js:52-53).
- The fix gives each objective its own roof. Two new places in oldpaloma.js (registerPlaces, ~:1778-1784):
  - plaza_roofs_west, on the west row next door to the café (z 214-240). That is where Inés shouts at "a gunman on the next roof".
  - plaza_roofs_market, on the east row's end roof, over the market (z 300-328).
  - plaza_roofs stays on the east row, for "the east side" and the opening scene.
- Story data, a few lines in the other fixer's files:
  - roofGroup(group, at) and the three spawns (dlc-act3b.js:51-54, 193-197);
  - two place definitions (dlc.js:324-325);
  - two rows in DLC_BIBLE.md's place table.
- Proof: missions._spawnPeople with d21's groups put roofs_a at x 1002.8-1008, z 226-227, y 10.35 (west row); roofs_b at x 1131-1137, z 284-286, y 10.55; roofs_c at x 1132-1139, z 312-315, y 9.35.
- Real-key walks reached all three: the west stair, then roofs 4, 3, 2 and 1; the east stair, then the market roof, then roof 3.
- dry-run d21 passes, alone and in --dlc.

LOW
L1. Coral Marina lighthouse, sky inside and see-through treads: fixed (coralmarina.js).
- A small under() helper (:69) draws the missing face that looks down. It is used on:
  - every wall panel that starts above the plinth (the band joints, the door and gallery-door lintels);
  - every tread;
  - the gallery deck.
- A ceiling disc at top - 0.1, out to the 16-sided wall's corners.
- Proof (ft4): the sky hidden and the background painted magenta, from the floor, mid-stair and the landing (twice): 0% magenta. Through the doorway, looking out, 9.6%, as it should be.
- Shots ft2_lh_inside_up, ft2_lh_door_up, ft2_lh_gallery_below, ft3_lh_ceiling and ft3_lh_spiral_p0/p04: solid treads, lintels, ceiling and gallery. The play camera on the stair still shows Jay.
- The fort lighthouse needs no change. It also measured 0% magenta, and a count of the faces inside its shaft found an underside under every tread (182 faces looking down, 166 looking up; e.g. y 1.26 under the 1.40 tread) and under the ceiling. Old Paloma is built inside SouthKit.withUndersides (oldpaloma.js:1749, south-kit.js:64-91), which draws those undersides for it; Coral Marina is not, hence its own helper. Shots ft5_fort_floor_up and ft5_fort_spiral_p04 show solid treads.

L2. Sugar glass was bulletproof at a slant and from behind: fixed. _ray (sunreel.js:891) now tests where the path meets the glass collider's street or shop face, not the pane's own plane.
- Proof: I fired the game's own trace plus 'combat:ray' at both panes from the street, at true angles of 0, 30, 45, 55, 65 and 75° on both sides, and from inside at 0, 30 and 40°. All break.
- At Miller's from inside at 40-50°, a hat stand stops the bullet first, which is correct.
- Shots into the wall beside the pane and into the fascia above it do not break it.

L3. A pane mended round a parked car: fixed. The mend now also needs _blocked() to be false (sunreel.js:925): no car's footprint in the frame and nobody standing in it.
- Proof: I broke Miller's pane and parked a vireo across it, with Jay 80 m away. After 32 s the pane was not mended.
- Back at the car, F got Jay in, and he reversed out. Once Jay was away again, the pane mended.

L4. plaza_roofs and "A roof on Plaza Paloma" stood in the solid washing line: fixed. Both, and the two new places, are now 5 m in from the square side of the roof. The line runs down the middle (oldpaloma.js ~:1782, :1799).
- Proof: no overlap and no collider at body height at any of the four.
- Real-key walks from the stair tops round the end of the line reached each marker to within 0.4 m.

L5. Miller's window flickered from behind: fixed. Its inner box is now at xw-0.12..-0.08, like the bank's (sunreel.js:400); its back face had been in the same plane as the pane's. Shot ft2_miller_behind shows no stripes.

L6. High, the start view was over 1,000 draw calls: fixed. Real: 1,013-1,067 facing west. Of those, cars took about 130 (7 meshes each, 14 cars beyond 70 m) and 14 Crestline pools took 14.
- Far cars: past 70 m, where a car already casts no shadow, its trim and four wheels are drawn as one cached mesh at rest. That is 3 calls instead of 7 (carmodels.js farTrim/setFar; vehicles.js:890).
  - An open door switches it back first.
  - Through a 9° lens at 72, 90 and 140 m, the only difference is the turned front wheels (shots ft6_near_72 and ft6_far_72).
- The Crestline pool water is now one mesh, like the garden fountains (outskirts.js estatePools). The water shader works in world space, so it looks the same.
- Proof: the review's 29 views × 4 yaws give a High maximum of 963 (the start view; it had been 1,017-1,059) with none over 1,000, and a Medium maximum of 782 (had been 838). The start view facing west measured 954-955 in two runs.

CHECKS
- node --check: all 8 touched js files.
- Solidity:
  - Sunreel fronts, both Plaza Paloma rows and the Crestline pools: 0/0.
  - The lighthouse (the reviewer's all-points copy): 0/0.
- validate-story: 0 problems (the old m29 warning).
- dry-run --dlc: 51 / 51 runs passed (45 jobs) in 393 s, "All clear" (d21 included).
- smoke (source, nice -10, with FINAL-FIX-PLAY's browser running at the same time): 73 ok, 0 not ok, "all checks passed", including the final High render (draw calls under budget, 794).
- save-test: 26 ok, 0 not ok, "all save checks passed".

Edits outside my files (kept small):
- dlc-act3b.js and dlc.js (above);
- docs/DLC_BIBLE.md (2 rows).
My own files: oldpaloma.js, coralmarina.js, sunreel.js, carmodels.js, vehicles.js and outskirts.js.
