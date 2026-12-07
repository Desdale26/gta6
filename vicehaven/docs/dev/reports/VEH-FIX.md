VEH-FIX report: fixes for the eight VEH-REVIEW findings

**Summary.** All eight findings were real, and all eight are fixed.
- F1-F4 were fixed and verified in the first run. The lead committed them in a53c8f9.
- F5-F8 are fixed in this run.

I also found two root causes the review didn't name:
- **AI riders steered too little.** This was the main reason they crashed.
- **A body lying in the lane** held traffic up for up to 70 s.

Every test was headless with real keys where a player would act. The scripts and shots are in the scratch folder VEH-FIX/ (temporary).

**Final checks:**
- `node --check` passes on every file I touched.
- Smoke test: 73/73.
- save-test: all passed.
- validate-story: 0 problems.

**Files changed:**
- First run: fleet.js, vehicles.js, westnorth-kit.js, airside.js, and one line in main.js (a shared file).
- This run: bikes.js, traffic.js, crowd.js, sprayshops.js and world.js.

**Findings**

1. **HIGH, monster truck drives through cars: real, fixed** (fleet.js:963-1160).
   - The truck now has a contact table for its axles, diffs and frame rails.
   - Its tyres are sampled 0.5 m ahead of the hub.
   - `_ground4` was rewritten, and a car is squashed once per step.
   - Crushing a bike throws its rider.
   - The truck skips the bounce only when it is already on top of the car.
   - monster.mjs: every case was crushed (flat 0.42, -420 hp, not moved), and the truck lifted 0.24-0.68 m. Cases: Halcyon, Pipit, Zephyr head-on, Halcyon at 45° and 90°, Mesa at 6 and 10 m/s, a lengthways Kestrel, a crosswise Nippy, a Mudpup, and 3 m/s.
   - AI riders were thrown.

2. **HIGH, cars spawn inside fixed-spot vehicles: real, fixed.**
   - Cause: `clear()` and `resetCars` freed every parking spot that had been excluded at build time, including driveways and gates.
   - Fix: a new spot flag, `blocked`, is set in fleet.js (`_fixed` and the long neighbours) and in westnorth-kit.js (`clearSpots`). vehicles.js:907 and main.js:1512 keep blocked spots taken.
   - fixed.mjs: 84 spots are blocked, and none is freed after a new game, a respawn or a second new game. Nothing spawns inside a limo or the Peregrine.
   - Pressing F at the downtown limo puts Jay in the limo in 1.3 s.

3. **MEDIUM, helicopter never lands with Jay nearby: real, fixed** (airside.js:4341).
   - Only something on the pad now waves it off: within 6.5 m plus the obstacle's radius.
   - heli.mjs, Jay waiting 10, 9 or 8 m away: it lands, he walks up, and takes the Sparrow with E in 2.5-2.8 s.
   - Jay standing on the pad: it hovers and leaves, as intended.

4. **MEDIUM, nobody boards a bus: real, fixed** (fleet.js:1013-1630).
   - People now wait at stops near Jay, 0-3 per stop (fewer at night).
   - The queue refills after 25-60 s, and a threat sends them running.
   - bus.mjs: Jay's bus took 1-4 passengers at each of 6 stops.
   - busai.mjs rerun: an AI bus pulled in at 9 of 12 stops and took 1-3 people. The 3 misses were the test spawning the bus off the stop's line (21 m to the side, or already past the stop).

5. **MEDIUM, AI riders thrown in traffic: real.**
   - thrown.mjs logged each throw. Riders ran wide on turns, drifted up to 5.9 m out of lane, and rode into parked cars, a signal pole and oncoming traffic.
   - Cause: bikes.js scaled an AI rider's steering by need/lock, which is meant for the player's stick. Riders steered only 20-40% of what traffic.js asked for.
   - Fixes in bikes.js:
     - :668: the AI's steer is now capped, not scaled.
     - :773: an AI-vs-AI shunt below 1.5x the throw speed doesn't throw the rider.
     - :1033-1078: a thrown traffic rider gets up, walks back and rides on, unless Jay is standing over the bike.
   - lanetrack.mjs: bike distance from the lane line went from p95 1.94 m to 0.24 m (max 5.93 to 0.87). Cars score 0.23 m.
   - Bike-heavy Sandpiper soak, 300 s: 5 throws went down to 1 (a car turning across at 15.9 m/s), and bike bumps went from 27 to 12.
   - remount.mjs: the rider is back on and riding in 3.75 s.
   - Normal soaks, 29 minutes: 1 throw, at 14.6 m/s.

6. **MEDIUM, junction gridlock: real, fixed.**
   - traffic.js:351-361, plus `_ringWith` (:530) and `_roomBehind` (:542): a car stopped nose to nose in a ring of up to five waiting cars backs off after 2.5-7.5 s. The one with room behind it goes first.
   - 8 soaks (4 downtown, 3 Sandpiper including 2 with ordinary cars only, 1 Halcyon): 7 rings formed, every one broke within 2.5-3.5 s, and no car stopped for 30 s or more.
   - **Also fixed:** a pedestrian lying dead in the lane held cars 21-70 s, until the crowd cleared the body away.
     - crowd.js:858: `blockingPoint` now returns the person and can skip one.
     - traffic.js:471 and :644: traffic goes round a body the way it goes round a parked car.
     - body.mjs: 3 cars stopped, then went round with at least 1.9 m to spare and no damage.

7. **LOW, bus barely fits spray_1: real, fixed** (sprayshops.js:62, :392, :428, :632).
   - A vehicle that fits now counts even when it stops up to 1.6 m short, and the shop rolls it the rest of the way in before the door comes down.
   - Stopped further out with its nose in, Jay gets "Pull right in: the door has to come down behind you." once.
   - spray.mjs (real W, Space, E, S):
     - Bus 0.6 m short in all 4 shops: card shown, rolled in (tail 0.15 m inside, nose 0.55 m or 2.55 m off the back wall), resprayed and repaired.
     - Bus 2.4 m short: no card, and the hint shows.
     - A Halcyon and a Refuser also passed.
     - No hint appears while backing out.
   - Stills spray_f7_0_before and spray_f7_2_door show the bus outside the door line, then inside with the door coming down.

8. **LOW, grass square at the Sandpiper junction: real, and wider than reported.**
   - Cause: world.js `_buildGround` cut the outer roads out of the ground-level grass, but not their junctions. All 169 junctions outside the city core had grass at the same height as the tarmac.
   - Fix: world.js:376 cuts those junctions out too.
   - probe.mjs: (160,1050), (0,920), (288,660) and (-96,-760) now hit only road, and the still probe_sp_after shows tarmac.

**Left / rough**
- AI traffic has no give-way rule at junctions. A car turning left can still cut across oncoming traffic, which caused the one remaining hard throw and some car-to-car bumps. Adding one would be a larger traffic change.
- A body not flagged as on the road was never an obstacle, so cars drive over it. I left this unchanged.
- bikes.js turns a share of `traffic.spawnAt` calls into bikes, even when a type is given. Only traffic.js calls it, so this doesn't matter in play.
- The headless `shot()` ignores `game.cameraShot`, so I used `still()` for the spray pictures.
- Engine sounds and a real gamepad were not tested.
