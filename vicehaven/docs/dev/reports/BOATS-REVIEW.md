# BOATS-REVIEW report (wild/boats, diff 8b89f01..6c9b379)

I did a code review only: no browser, and I changed no game or tool files. I read the whole diff: water.js, swim.js, vehicles/boats.js, marinas.js, audio-water.js, and the changed parts of player, vehicles, main, camera, combat, mp-session, mp-puppets, phone, bay, the three district files, radio, achievements and humanoid. I checked how the new code meets police.js, crowd.js, rep.js, skydive and audio, and the server's P record limits. Every finding below comes from reading the code, so the fixer should confirm each one in play.

## High
1. **Parachuting into the water leaves the skydive running while he swims.**
   - Cause: `_splash` clears `parachute`, and `checkAir` then puts him in 'swim'. From then on, updateVisual returns at the swim branch (player.js:1591-1595), before `_skyVisual`/`_updateSky` (sv.update about 1672; skyView/skyAudio 1729-1742). `_skyQuiet` only runs for vehicle, knocked and dead (player.js:1528).
   - Result: until he climbs out:
     - the canopy mesh and wind streaks hang where they were;
     - `skyView.on` stays true, so the camera stays in skydive mode, raised by `canopy*2.5`, and turns by the last `sky.turn` every frame (camera.js:263-271);
     - `skyAudio.wind` and `warn` keep their last values, so after a free-fall belly-flop the wind roars and the altimeter beeps fast (audio.js:228-252).
   - To trigger: skydive into the bay, with the canopy open or shut, steering with A/D as you land.
2. **You can walk on Willow Lake.**
   - The lake's bed is only painted. Its physics ground is the meadow, about 0.2 m under the surface: `wy` is KERB+0.2 (redwater.js:1027), and water.js:9-10 says the same.
   - Getting off a boat: `exitVehicle` takes the first try point where `|groundHeight - v.pos.y| <= exitRise` (vehicles.js:778-785). On the lake that is the meadow, so pressing F in a rowing boat or the Marsh Hog in the middle of the lake stands Jay on the water.
   - `checkGround` (swim.js:160-173) compares `wy - p.pos.y`, which is 0.2, with 1.35, so he never starts swimming. `checkAir` (swim.js:153) needs him lower than `wy-0.3`, so stepping off the island hump or vaulting a jetty rail does the same.
   - Fix: both checks should use `VH.Water.floor`, which knows about the lake, and exitVehicle should not count a lake's meadow as ground.

## Medium
3. **Officers on foot follow him into the water and can arrest him there.**
   - The brief says "Police on foot cannot follow quickly". There is no swim handling in police.js or crowd.js.
   - OfficerBrain chases at 5.4 m/s straight at him (police.js:285-290). Crowd agents simply drop onto whatever ground is below them (crowd.js:862-864), so they run along the sea bed under water. The bust check is horizontal only (police.js:676-686, under 1.7 m).
   - The build removed the railing along about 190 m of Paloma Harbour's quay (marinas.js:54-58), so officers and fleeing pedestrians walk off it, as they already could at Paloma Cove's beach.
   - A jacked patrol boat's officer is also spawned and shoved into the water (crowd.js:415, entry.js shove).
4. **Stopping after the finish starts the race again.**
   - Three races finish exactly where they start, or within the start ring: Marina Run, Willow Lake Slalom, and Lagoon Sprint (finish 10 m from the start, ring 14.4 m) (marinas.js:65,71,83).
   - After `_finish`, the next `update` calls `_raceStartCheck` with no cooldown (marinas.js:582-617, 810). Below 9 m/s inside the ring, it teleports the boat back to the start and begins a countdown with the controls frozen, while the results are still on screen.
5. **The Harbour Patrol boat can't be taken in normal play, so Coastguard and Admiral can't be won.**
   - None is moored (marinas.js:253-285).
   - A chasing boat stops 10 m short of a swimmer (`close: 10`, marinas.js:497-500). F in the water ignores a boat with a driver (swim.js:653).
   - With Jay ashore, `want` is 0 and the boat idles wherever it is (marinas.js:443, 452-455). It never comes within the 3.2 m that findEnterable needs (vehicles.js:621-632).

## Low
6. **Race Rep has no cap.** `rep.add(25 or a medal amount, 'boatrace')` (marinas.js:743) pays 25 for any finish, even with no medal. 'boatrace' is not in rep.js LIMITS (131-141). Repeating the 30 s Slalom gives about 3,000 Rep an hour, while challenges are capped at 300 per 10 min (rep.js:309-311).
7. **Wrecked boats never sink.** After `sinkT > 6`, `pos.y -= 0.35*dt` (boats.js:1000-1003), but the float spring (943-954) cancels it: the wreck settles about 8 cm lower and floats. The header and the radio lines say it goes down.
8. **Multiplayer: a passenger in a sunk car is no longer rescued.** When `p.vehicle` is a puppet, the new branch returns (main.js:1657-1677), and the old swim-to-shore path (1679-1687) can't be reached any more. The passenger stays under water until he presses F.
9. **Allocation every frame:** `_updatePolice` builds new filtered arrays twice a frame, even with no police boats (marinas.js:438, 457).
10. **No prebuild for boats:** `VH.Boats.prebuild()` (boats.js:1360) is never called. Each type and colour builds its geometry the first time it spawns (the police boat at 3 stars, hired boats, moorings streaming in), against WILD rule 3.
11. **Wrong label on the big map:** boat race blips use type 'race' (marinas.js:836), so the map calls them "Street race" with the tip "Drive into the marker" (mapview.js:79).

## Checked and fine
- Old saves load: `marinas.load(undefined)` and `distanceSwum || 0` both work.
- New game, the title, death, arrest and teleports clear the swim (teleport and updateVisual reset it) and clear police and hired boats.
- Flag 32768 is within the server's 0..65535 range (server/room.mjs:749), and swimmers' y fits.
- Interaction prompts are for on-foot only.
- Script order: entry.js loads before boats.js; minimap and mapview load before marinas.js.
- Shared files (main.js, player.js, vehicles.js) have small, local hunks.
- Content: original makes; the radio lines are within the rules.
