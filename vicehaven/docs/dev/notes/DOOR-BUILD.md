# DOOR-BUILD notes (running log)

Base commit 3dc3b4b. Brief: docs/dev/PARA.md point 12 + the DOOR-BUILD key. CAR-AUDIT / CAR-FIX-A/B run alongside
(they only check the aircraft; carmodels.js is theirs). One browser at a time (pgrep -f chrom).

## Status
- Step 0 (Dec 23): read COMMON, PARA, PARA-CINE/FIX/FIX2 reports, skycine.js, the skydive bits of player.js, skydive.js
  SkyVisual, humanoid.js _skyPose, entry.js (doors, plug rig), vehicles.js exitVehicle/_jumpOut, aircraft.js specs/controls,
  missions.js _flyOff, mp-world exitPassenger, mp-session 'en'/'ex'. Plan below. No code yet.

## Plan (decisions)
- Aircraft he can bail out of (driver): Skylark (gull door), Talon (canopy), Albatross (+ freighter look; plug door, VH.PlugDoor),
  Sparrow (slide door; every livery: club, airport, helipad, d20's), Warden (gull door). Police helicopters are AI only
  (police.js PoliceHeli, not a vehicle): nothing to bail out of. Online passenger seat (mp-world exitPassenger): no beat (as now).
- He stays ABOARD during the beat (p.vehicle = v, state 'vehicle', v.driver 'player'): cancelling it (cutscene, menu online,
  vehicle gone) leaves him in his seat with nothing changed; d20's flyOff and the pilotless rules only start at the leap.
  The leap calls vehicles._jumpOut(v) as now, from the sill the beat ended on (skyDoor), so the jump move carries on.
- Only F (main.js _vehicleInput -> exitVehicle(true)) starts a beat; every other exitVehicle caller (explosion, arrest,
  missions, mp) leaves at once as now (and ends a beat cleanly). F again / any key / click / pad: skip = out at once.
- The aircraft holds steady while he is aboard: vehicles._playerControls asks skyCine.holdAircraft(v, dt) (heli: hold fwd,
  heading, altitude; plane: throttle, wings level, nose level).
- Door: entry.js helpers (holdDoor / letGo / doorFrame), the door panels parented to the aircraft body (pitch/roll).
- Starts at the door (the cabins have no interiors): he rises from his seat hidden inside the hull and comes out of the
  doorway as the door opens. Feet kept on the sill by measuring the rig.
- Camera: a new 'orbit' shot in skycine (one eased arc round him, on the open side, under the rotor/wing, widened on the
  airliner), carried on round him as he drops away, then the trimmed wide + sweep.

## For the car pass (edits in shared files)
- (none yet)

## FROM THE LEAD (Dec 23, 12:10pm Sydney): the user changed the camera ask; your run was stopped and restarted for it
His words: "actually maybe only circle for the initial jump as a slo mo but have really cinematic shots and close ups of
stuff happening before the jump". PARA.md point 12 is rewritten (read it again): BEFORE the jump, short cinematic shots
and close-ups that cut on the beats (his hand on the handle, the door opening with the wind tearing in, his boots onto
the sill, his face looking down, over his shoulder through the doorway at the city, his hand on the frame), each with a
little movement, 2-3 varied sets; THE LEAP: slow motion with one continuous orbit round him, carried on as he drops away,
then the trimmed wide + sweep. Your Step 0 decisions above still stand (he stays aboard during the beat, F only, the
aircraft holds steady, entry.js door helpers, the cabins have no interiors so the close-ups are shot from outside or in the
doorway). Only the camera plan changes: close-up shots first, the orbit only on the leap.
