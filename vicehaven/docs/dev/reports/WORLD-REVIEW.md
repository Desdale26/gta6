WORLD-REVIEW report: the whole-world review (read-only; HEAD 51c1d78 = 4fab42c plus notes)

SUMMARY
Most of the map holds up. Of 179 climb targets, 139 passed on the first real-key walk-up, and I re-checked every failure. The story-place walk passed 532 of 562. Emptiness, solidity, the bump test and the stories are clean. 46 of the 52 new roads were driven end to end (the other 6 stopped in crashes with AI traffic), and all 12 stunt jumps launch. Three places can't be climbed (HIGH). There are five medium problems: a broken place, two sets of solid things standing on roads, High-preset draw calls and a spot inside a building. I also found four lows. Log, coordinates and scripts: docs/dev/notes/WORLD-REVIEW.md and scratch WORLD-REVIEW/.

HIGH
1. The roofs round Plaza Paloma can't be reached. The story place plaza_roofs (oldpaloma.js:1693) and the spot "A roof on Plaza Paloma" (:1708) are flat roofs at y 10.55 and 11.35. A search downward from the roofs finds no way below those heights: no stair, no hatch, and townHouse has no roof access. In d21 (dlc-act3b.js:222-225) Jay goes "Off the belfry ledge and onto the roofs". Jay can't do that; he can only shoot the gunmen from below.
2. The Coral Marina lighthouse (coralmarina.js:161-183) can't be entered or climbed.
   - The plinth collider (:165) is 0.75 m high, 0.59 m above the walkway, which is more than a walking step.
   - Two octagon boxes make the tower solid from 0 to the top (:173).
   - The door is a drawn box (:181), and there is no stair or gallery access.
   - In d07 (dlc-act1b.js:519-558) men carry boxes "out of the lighthouse" and Toby stands "in the doorway".
3. Fort watchtowers: the six towers (fort.js:41, 136-160) have ladder rungs drawn up one leg (:157-158) and a platform at 8 m with a parapet. There is no ladder mechanism anywhere in js/, so the ladder can't be climbed.

MEDIUM
4. Two Lantern Heights fire station places have a bad x.
   - lantern.js:802 sets `FS.bays = []` and refills it with car-park bay objects. This throws away the engine-door x list from :605.
   - registerPlaces then uses FS.bays[1] (:998) for lantern_fire_station and FS.bays[2] (:1011) for "The engine house" spot.
   - At runtime the place's x is "[object Object]", so its distances are NaN and no job can use either.
5. Solid approach-light posts stand on Mill Lane.
   - Five posts, 1.26 m high, stand on the centre line at x -1300, z -1455 to -1445.
   - The lamps come from airfield.js:262-264 and are made solid by :130.
   - Screenshot: c6_mill_lane_lights (lamps on the double yellow).
6. Solid palms stand on Crestline Drive. outskirts.js:451 puts 13 tall palms, each with a solid trunk, on x -510, every 60 m from z -363 to 327. Crestline is two lanes with no median (citygen.js:25: width 14, median 0), so the palms stand on the double yellow line. Screenshot: c6_crestline.
7. Draw calls on the High preset. I measured 29 spots at 4 yaws (1280x720, pitch -0.08, 13:00).
   - 14 spots are over 1,000 and none is over 1,400.
   - Re-measured on HEAD: Lantern fire station 1,217; Lantern park 1,151; Lantern school 1,141; downtown 1,126; Crestline 1,120.
   - Earlier run: Vista Verde 1,124; fort gate 1,112; Gateway 1,078; Halcyon 1,063; 80 m over Lantern 1,046; Sunreel 1,030; Sandpiper 1,020; Southgate 1,006; Cinder Creek 1,004.
   - Medium stays under 1,000 everywhere; the worst is 992 at the Lantern fire station.
8. The spot "The clubhouse, Redline MX" (gateway.js:2066, at -1325,-826) is inside the solid clubhouse box (:451: -1331 to -1312, -834 to -818). No current job uses it, but places.js:310 gives it to the next cafe place in Gateway. Screenshot: c5_MX_clubhouse_spot.

LOW
9. Other spots on top of things:
   - "The foot of the lighthouse" (coralmarina.js:390) is on the 0.75 m plinth.
   - "Inside the Verde Mall court" (vistaverde.js:701) is inside the fountain basin (r 3.2 at -98,726). Jay jumps in and stands at y 0.70 on the water (c7_mall_jumped).
   - The corn_maze landmark (haverly.js:1142) is on a picnic table (:647), at y 0.93.
10. Gateway Cargo "On the containers" (gateway.js:2094). The comment promises "steps of pallets" (:1181), but there is one 0.95 m pallet stack (:1192) under a 2.74 m container top. Walking alone fails; with the jump key Jay gets up.
11. The Sunreel sugar-glass windows (sunreel.js:119-125) are drawn whole, pilasters included, but have no collider and nothing breaks. Solidity reports 2 ghost clusters at x -962.9, z 319.9 (213 hits) and z 277.1 (189 hits).
12. The Gateway riders'-camp awnings (town-kit.js:437 via gateway.js:465-468) give 4 ghost clusters at -1366 to -1333, -731.6, y 2.55. Each canopy is 1.6 m above a picnic table, so Jay on the table walks through it.

VERIFIED CLEAN
- Walk-ups (real keys):
  - Clock-tower ledge 25.75, water tower and the 10 tanks, the belfry and lifeguard towers.
  - The commentary box, the rodeo stand, the MX jump and the fort water tower 22.17.
  - The fort lighthouse gallery 20.15, the airport drill tower, the helter-skelter 12.95 and the Cove slide.
- Re-checked from my last notes: Turbine 4 is reachable from Haverly Lane through the spur gate (67 s walk). Jay walks into Ironside's "Among the containers" through its 0.76 m gap.
- Solidity: 50 rectangles (every 3.0/4.0 district and the bridges) are clean apart from 11-12. The carnival's 6 "invisible" clusters are the arcade regulars' moving bodies (tool artefact).
- Bump test: Jay was walked into 48 objects of 30 kinds in 14 districts, and all 48 stopped him at the face.
- Emptiness, whole map: 0 empty, 93 open, 0 plot.
- Driving:
  - 75 roads scanned: no steps or water. The only things in a lane are 5 and 6.
  - Of the 52 new roads plus causeways, 46 were driven end to end; the other 6 stopped in crashes with AI traffic, with no fixed obstacle.
  - All 12 stunt jumps launch: 1.95-2.2 s of air, landing 21-40 m out. I re-drove Meridian Yard flyer and Quay jump from inside their fenced yards (checks9); my first run had started outside the fences.
- Stories: validate-story 0 problems (the old m29 warning). dry-run --dlc 51/51 passed on HEAD.

Not bugs:
- The anchor, arcade and signal roofs work by door plus fade-teleport, and the clinic helipad is reached by helicopter.
- Fenced compounds were beyond the planner's search range.
- Bot crashes into AI traffic.

Edits: none outside my notes, this report and scratch.
