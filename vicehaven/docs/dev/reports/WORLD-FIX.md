WORLD-FIX report: the 12 WORLD-REVIEW findings (on HEAD 785974c). All 12 were real; all 12 are fixed. Log: docs/dev/notes/WORLD-FIX.md. Scripts: scratch WORLD-FIX/. Screenshots: /tmp/vicehaven-shots (wu2_*, f2_*, f3_*, f4_*).

HIGH
1. Plaza Paloma roofs: fixed (oldpaloma.js).
   - townHouse (:632) now builds its own solid parapets, with gaps where stairs arrive.
   - roofStair (:737) adds a stair from each lower roof up to its taller neighbour, along the back.
   - plazaRoofs (:755) adds a 16 m stone stair from the square up the south end of each row, then a landing.
   - The washing lines are solid too (:686).
   - Real-key walks reached all 10 roofs, plaza_roofs and "A roof on Plaza Paloma". The bump walks stopped at every parapet, washing line and stair wall.
2. Coral Marina lighthouse: fixed. I rebuilt it hollow (coralmarina.js:161-260), like the fort lighthouse:
   - the plinth is a 0.4 m step up, with two steps on the landward side;
   - an open doorway on the west, with the door leaf standing open (solid);
   - a spiral stair whose treads reach out to each band's wall;
   - a gallery door on the east side, and a railed gallery at 19.95 m.
   - A real-key walk went from the walk, through the door, to the gallery in 11.4 s of game time. Screenshots f2_lh_top and f2_lh_end show Jay on the gallery.
3. Fort watchtowers: fixed (fort.js:41, 140).
   - Each tower has a 50-degree steel stair with solid rails, up to a gap in its parapet. The drawn ladder is gone.
   - The north-east tower's stair is on its south side, because Hangar 2 is in the way on the west.
   - All 6 were walked from the ground to y 8.

MEDIUM
4. Lantern fire station place: fixed. The car-park bays now go in FS.staffBays (lantern.js:802, 962). The place's x is now -164.5 and the engine-house spot's is -156; both were walked.
5. Mill Lane posts: fixed. Approach lamps are skipped where world.onRoad (airfield.js:261-264). The lane scan finds 0 posts there.
6. Crestline palms: fixed. The palms now stand on both verges, between the lamps, clear of gates and cross streets (outskirts.js:451). The lane scan finds only the 6 dead-end barriers, and shot f4_crestline shows a clear centre line.
7. Draw calls on High: fixed. calls2 (a hook that counts draw calls per object) showed where they go: shadows 251, of which cars were about 140 (7 meshes each); 81 signs, 66 of them over 450 m away. I changed three things:
   - Chunk fog culling now stops at 2.0/density, which is 98% fogged; before it was 2.3, 99.5% (world.js:979).
   - A sign's far distance now uses its smaller side (world.js:894).
   - Beyond 25 m a car's shadow comes from its body only (vehicles.js:885, carmodels.js:2931).
   - The review's 29 spots × 4 yaws: High max 980 (it was 1,217), Medium max 848 (it was 992). Every spot is under 1,000. Smoke: 813.
8. Redline MX clubhouse spot: fixed. It is now on the veranda at -1332.4,-824.6 (gateway.js:2076). Jay can stand there, and it was walked.

LOW
9. Spots on top of things: all fixed.
   - The Verde Mall spot is now at -91.5,726, beside the fountain (vistaverde.js:701).
   - The corn maze's picnic table was standing on the straw path to the maze door. I moved it to z -1378.4 (haverly.js:647), so the place is at ground level, 0.15.
   - "The foot of the lighthouse" is now at 585.4 on the plinth, and it was walked.
10. Pallet steps: fixed. There are now six stacks of empty pallets, 0.43 m per step, up to the container top (gateway.js:1189). The walk reached it with no jump; shot f4_pallets.
11. Sunreel sugar glass: fixed (sunreel.js).
   - The holes now hold only a breakable pane: no pilasters, glass or lit panel in them, and the fascia above is solid.
   - SunreelLife adds one small mesh. A car, a shot, or Jay at a sprint breaks a pane: glints and a sound play, and the colliders switch off. The pane is put back after 30 s once Jay is more than 70 m away. Miller's hat stands go with the glass.
   - Test results:
     - A car went through Miller's window, still speeding up, with no damage.
     - Running Jay was stopped at the bank pane; sprinting Jay broke it.
     - A shot broke a pane, and the panes were mended afterwards.
12. Riders'-camp awnings: fixed. Every awning's canopy is now solid (town-kit.js:438). Jay can't stand on the table under one, and jump-climbing onto it fails.

CHECKS
- Solidity: 17 rectangles over every changed area came back 0/0. The fort and the breakwater needed a scratch copy that counts walled and stone ground; that also came back 0/0.
- Emptiness: 0 empty, 93 open, 0 plot.
- Drives with real keys along both centre lines: 0 hits.
- Smoke: 73/73. save-test: passed. validate-story: 0 problems (the old m29 warning). dry-run --dlc: 51/51.

NOTES
- In d21 the objective says "the west side", but every gunman group spawns at plaza_roofs, which is the east row (dlc-act3b.js:50-53, 222). I left the story data alone.
- The other agent's files (carnival*, neonstrand.js) are untouched.

Edits outside the district files: world.js, vehicles.js, carmodels.js, airfield.js, outskirts.js, fort.js and town-kit.js (all local).
