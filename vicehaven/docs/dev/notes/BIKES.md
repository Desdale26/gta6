# BIKES notes (running log)

## Status
- Step 0 (Nov 29): read bikes.js (982 lines) + vehicle.js physics. Wiring already present from the
  Nov 12 builder: index.html:261 tag, player.js:648 (throwNext) / :770 (poseRider) / :778 (ragdoll),
  entry.js:868 ('astride' -> VH.Bikes.mount), chopshops.js:70,78-79 (prices + hot list).
- Step 1: first headless tests (scratch: /tmp/claude-0/.../scratchpad/BIKES/{t1,handling,turn}.mjs).
  Works: spawn, parked lean on stand (0.14), F mounts (walk/open/in), Jay visible astride, accel,
  braking (kestrel 188->0 in 94 m), wheelie angles, stoppie 0.2. Crash into a wall at 30 m/s threw him.
  BROKEN: full-lock coasting at 15 m/s spins every two-wheeler round (omega -> 3.4, vL -> -7.5);
  with throttle the front is saturated (steer 0.5 rad at speed) -> huge understeer.
  Cause: bike h/L (~0.45) and tiny inertia vs vehicle.js tyre model; lock not limited for a bike.

## Map (file:line)
- vehicle.js: CLASS tune 19-28; steer lock 265; axle loads 331-336; tyre forces 344-380;
  low-speed kinematic blend 397-412; ballistic 278-296; _land 495.
- vehicles.js: _playerControls 151 (handbrake = jump; pad rt/lt accel); _impact 348 emits vehicle:impact.
- traffic.js: TRAFFIC_TYPES 22; spawnAt 625; v4 _mix 652/687 (passes a type -> bikes wrapper skipped!).
- camera.js: car follow 375-440 (dist 4.2+hz*0.95, up 0.55+h*0.35).
- missions.js: save vehicle 3390, load 3485 (only the ridden vehicle is saved).
- Test spots: runway x -1000..300, z -1450 (w 60); stunt ramp 'The long field' (-470, 470) heading east.

- Step 2 DONE: carving model in Bike.fixedUpdate (bikes.js ~628-675): steer capped to what turnG
  needs (AI: turnG >= 1.3 so traffic.js's bends work); after super, omega blended to v*tan(steer)/L
  (rate spec.carve, capped by turnG*grip/v) and vL damped (6/s; handbrake skid 0.7/s). New spec
  fields turnG/carve. Result: no spin-outs, kestrel ~1.3g carve, roadhog 0.8g slow turn-in.
- Step 3 DONE: bike crash damage x0.45 (Bike.damage), stand hidden while fallen, camera.js:425-429
  `v.camNear` (bikes 0.8: 4.1 m back, lower), pillion figure in the crew member's own colours
  (riderGeo(type, pillion, look)), gravelrat got a pillion seat (seats 2).
- Step 4 DONE: traffic wrapper rolls bikes for every traffic spawn (v4 districts with a mix too);
  TRAFFIC_SHARE covers all districts; BIKES_BY_DISTRICT (scooters at halcyon, quads/dirt bikes on
  farms, cruisers in ironside) for traffic and parked spots.
- Verified (headless): mount/dismount by F (stand down, lean 0.14), jack = shove (rider knocked down),
  crew CrewBrain gets on the back (pillion visible) and off; crash at 124 km/h -> ragdoll, -62 hp
  before armour, up after 2.8 s, bike slides and stops in 1.8 s; ramp 'The long field' all five jump
  (gravelrat 40 m at 107 km/h), no throw on landing. Traffic soak 180 s x3 districts: 1-3.7 bikes
  avg, 0 thrown after the AI fix, 0 floating, 0 lean over max. Draw calls 750-1165 in traffic views.

- Step 5 DONE: drive-by arm/head follow the camera yaw (poseRider; verified hitting a car to the
  side, picture db_right_still), engine kind 'sports'/'muscle' for pops (kestrel/roadhog),
  wheelie toast + achievement 'wheelie' (achievements.js LIST + bike:wheelie listener: shared file,
  2 small edits), README: Motorbikes paragraph, Space row, file tree, checklist line, limitation
  line no longer says "no motorbikes". Riderless bike after a bail topples (_topple); a parked or
  riderless two-wheeler hit at >= throwAt is knocked over.
- Verified: spray shop (card, respray d8202a->ff6a1f), chop shop (offer 1400, sold, Jay out),
  police (3 units within 3.4 m in 25 s), save/load while riding (type+colour back, Jay astride,
  rides off at 18 m/s).

- Step 6 DONE: surface under Jay's bike (Bike._surfaceStep, 4 Hz): 'dirt' collider -> gravel, a
  world.lawns rect under bare ground/kerb -> grass, else asphalt. (vehicle.js never sets
  v.surface for cars, and world.surfaceAt calls every road outside the core 'grass', so it can't
  be used as is.) Road tyres x0.85 grip on grass (net 0.58), offroad x1.45 (net ~1.0); corner cap
  rough 0.6 (road) / 1.0 (offroad) and a hard omega clamp at 1.15x cap. Redline MX plot lawn:
  gravelrat 0-60 2.1 s, 1.21 g, brakes 50->0 in 8.9 m; kestrel 2.7 s, 0.86 g, 12.2 m; roadhog worst.
- Riding a knocked-over bike: it rights itself as Jay gets on (fallen -> 0 in the 'open'/'in' phases).

## Decisions
- Stand on the left; parked lean 0.14. Foot down below 1.2 m/s (two-wheelers only).
- Only the ridden vehicle is saved (missions.js) - parked bikes are deterministic spots.

- Step 7 DONE (final checks): node --check bikes.js/camera.js/achievements.js; smoke 73/73 (draw calls
  968); save-test all passed; gentle bumps at 4-7 m/s don't throw; a parked kerb bike is back after
  a save/load.

## Left / rough
- Gamepad wheelie path (A or stick back) only read in code, not driven headless.
- A bike is ~9 draw calls (frame, paint, forks, 2 lamps, stand, 2 wheels, rider) vs a car's 7.
- Only the ridden vehicle is saved (as for cars). Extra crew beyond one ride along unseen.
- Kerbside bikes sit on the car-sized parking line (~1 m out from the kerb).

## Next
- Nothing open for BIKES. VEH-REVIEW will play-test.
