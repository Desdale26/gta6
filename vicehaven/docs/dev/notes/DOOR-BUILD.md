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

## Step 1 plan (restart, Dec 23 after the lead's note): the code layout
- Trigger: main.js _vehicleInput -> vehicles.exitVehicle(true); exitVehicle(byKey) asks skyCine.doorBeat(v) (mode, agl >= 45,
  not falling fast, not blocked, online short) before _jumpOut. Every other caller: out at once (unchanged).
- player.js owns the beat: p.doorBeat { v, side, kind, t (game s, fixedUpdate), plan {open, step, look, crouch, leap}, vt
  (render clock) }. He stays aboard (state 'vehicle'); updateVisual draws him at the doorway (aircraft frame, renderQ) with
  humanoid door poses (s.door -> Humanoid._doorPose) and a contact fix (root shifted so the hand meets the handle/frame and
  the feet the sill). At plan.leap: skyDoor = his last root in the aircraft frame, vehicles._jumpOut(v) -> the existing
  jump move carries on from the crouch (its tau 0 pose = the beat's last pose, same root transform).
- entry.js (small): doorway(v, side) (the door's opening from layout/profile, or the plug's SILL), holdDoor(v, side, k),
  handlePoint(v, side, out) (on the panel as posed), letGo(v, side); a dark doorway panel behind slide/gull doors.
- aircraft.js (small): Plane.holdSteady / Heli.holdSteady (level, heading, speed; heli hover); vehicles._playerControls
  calls it while a beat runs.
- skycine.js: kind 'door' (Full), 'doorShort', 'doorFast' (online / hurried): close-up shots cut on the beat's cues
  (handle, doorOut, boots, face, over, grip; 3 sets, mirrored), time 0.85 before the leap, then at the leap 0.3 and the
  'orbit' shot (one eased arc, >= 180 deg, 2.5-5 m, outside the open side, chosen from candidates swept against the aircraft
  over its whole move), glide to a trimmed 'wide' and 'sweep', out. camera.js: the cine hook also in the vehicle view.

## Step 1 done (Dec 23): code written, first film plays end to end (Sparrow, Full: 6.25 s real, no errors)
File map (my hunks):
- js/vehicles/entry.js: header lines; HOLE material (holeMat); buildDoor: `hole` (dark doorway behind gull/slide
  doors) and `grip` (panel-frame point a hand pushes), aircraft panels painted in m.color; _poseDoor shows the hole;
  update() removes it; new doorway / holdDoor / grip / letGo (after exitDoor); _plugTick drops 'bail' once flown;
  BY_TYPE.skylark door matched to its model (len 1.8, y0 0.92, y1 2.12).
- js/vehicles/aircraft.js: SPECS skylark doorZ 0.6 -> 1.34, sparrow doorZ 1.0 -> 0.4 (their models' painted doors);
  Plane.holdSteady(heading), Heli.holdSteady(heading, fwd).
- js/vehicles/vehicles.js: _playerControls (holdSteady while p.doorBeat), exitVehicle(byKey) (leapNow / skyCine.doorBeat
  / _jumpOut; endDoorBeat if landed), _jumpOut (door side from the beat, side in vehicle:exit, no 2nd door sound).
- js/main.js _vehicleInput: exitVehicle(true).  js/camera.js update(): cine.apply in the vehicle view.
- js/humanoid.js: animate calls _doorPose (s.door); LEAP_CROUCH (= _skyPose jump crouch at tau 0); _doorPose; reach (IK).
- js/player.js: doorBeat field; fixedUpdate (validity check before the dead return; _doorBeatStep in the vehicle
  branch); updateVisual vehicle branch -> _doorBeatVisual; section "the door beat" (startDoorBeat, _doorBeatStep,
  leapNow, _leap, endDoorBeat, _doorBeatVisual); DOOR_BEAT / DOOR_ANIM / DBV constants.
- js/skycine.js: header; DOOR_SETS, LEAP_PLANS, CLOSE; doorSet; doorBeat(v); _onSkydive guard; _start door plans and
  fields (pre, leapAt, leapFrom, D, side, Fx/Fz, big, ceil, orbit); tick (aboard, leap detection, cues, time, sound);
  _cue; _nextShot (no Ox for door films, _planOrbit); _end (doorRel for CLOSE); skip (leapNow); _shotScore; _dp;
  _planOrbit; _eval cases handle/doorOut/boots/face/over/grip/orbit; apply (own = CLOSE).
Scratch: scratchpad DOOR-BUILD/film.mjs (TYPE H SPEED MODE NIGHT SET N NAME SEA SLOW SKIPAT FRAMES LOG), shots/.
Next: fix from the first film (handle too tight on the skid strut, boots looking up from under the cabin, head through
the roof inside -> deeper stoop, black panels -> painted), then every aircraft, then para-test, mp.
