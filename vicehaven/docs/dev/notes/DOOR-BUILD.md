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
- entry.js BY_TYPE.skylark len/y0/y1 (Step 1), BY_TYPE.sparrow y0 0.55->1.12, y1 1.85->2.3 and BY_TYPE.warden x 0.77, y0 1.84,
  y1 2.6 (Step 2): the door panels now match the doors painted on models/sparrow.js (shut lines z -0.22..1.02, angle 0.42..1.95
  on the cabin loft) and models/warden.js (the canopy side over the fuselage, hull side x 0.75). New optional profile field `x`
  (the door's plane; layout() used v.hx - 0.02, 0.37 m off the Warden's hull). If you reshape these cabins, keep them in step.
- aircraft.js SPECS skylark doorZ 0.6->1.34, sparrow doorZ 1.0->0.4 (Step 1).
- models/sparrow.js: the red/green side lights z 0.8 -> 1.2 (they sat on the door, glowing in the open doorway).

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

## Step 2 (Dec 23, after the limit; ~02:40 UTC on)
- Measured: Sparrow door panel was 0.55-1.85 but the painted door is ~1.12-2.45 (hull bubble 0.57-2.6); Warden door was at
  x 1.08 (hull 0.71-0.75) across the stub wing. Fixed in entry.js (see "For the car pass").
- Head through the roof: on the sill he stood up (duck -> stoop 0) under a 1.2-1.3 m door. Now `low` comes from the door's
  height (headTop(k) = 1.82 - 0.105k - 0.115k^2, measured with probe-duck.mjs) and is kept on the sill (max(low, stoop));
  looking down leans further out (+0.12) instead of straightening to 0.32.
- The cabins have no insides: the doorway is a black plane, so anything behind it is cut. Shots that look into the doorway
  steeply (the boots from above) while he is half out look wrong, so the step out is covered by doorOut (from out along the
  side, he comes out of the dark head first) and the boots/grip/over shots start once he is out (new cues stepH, look1).
- Slide-door grip moved round the front edge (+3 cm out) so his fingers show; the Full plan starts the door sooner (0.24).
- skycine.stop() (title, new/loaded game) also ends a door beat.
- Scratch: setup.mjs (shared setup, LIVERY=hex colour), side.mjs (fixed cameras on the aircraft through the beat),
  both.sh, run.sh (waits for no other browser), sheet.sh, probe-duck/dims/rays.mjs.
- Step 2 also (found on disk at the 03:07 UTC restart): para-test.mjs door section (+187 lines, not yet run), mp-test 35
  door-beat assertion (kind doorQuick online, B sees the door angle), scratch batch1.sh (films sp7/sk1/wd1/tl1/al1, all
  0 errors, shots ran 03:02-03:06). Restarted ("something went wrong") at 03:07: looking at batch1's sheets next.

## Step 3 (Dec 23, 03:07 UTC restart on): fixes from batch1/batch2 films (all aircraft, sheets looked at)
- entry.js: aircraft door panels now take the colour painted on the body where the door is (hullColour: a raycast onto
  the body mesh at 3 spots, vertex colour; the Skylark's white door was red/green before); BY_TYPE.warden `bail: 2.75`
  (the gull door held right up while he climbs out: holdDoor sets d.wide; reset once shut) - it cut through his chest.
- skycine.js: handle shot dropped on the plug (Albatross) and canopy (Talon) - nothing to see; 'over' swapped to 'face'
  on a heli wider than its doorway (Warden: looked down onto the stub wing); 'over' reframed (above, along the side,
  his head low-inner, the city past it; from ahead of a slide door); 'grip' wider; gull doors: ceil y1-0.5, handle shot
  low by the sill, face from further out (the door was across his face); sill wider round a canopy; wide's glide-in
  0.35->0.6 s (a whip pan from the orbit's end), its time 0.75->0.85.
- player.js _doorBeatVisual: nothing drawn through a shut non-slide door (the Warden's forearm lay on its hull).
- para-test door films: close shots checked against the door's plane (cin), the rest against _inAircraftAt.
- Scratch: batch2.sh (b2*), film.mjs (hull = door-plane check now), leap.mjs (frames around the leap).
- To check: the Talon's 1.28 m jump of J on the leap frame (one game step at 90 m/s: a pop of Jay?).
- (03:50) More from batch3-6: gull grip moved to the panel's lower edge (fingers show from outside; entry.js); the gull
  handle cam further out/ahead; Albatross grip scaled by c.big; Talon sill looks at his middle; the Warden leap clears
  its stub wings (doorBeat.reach 1: _jumpOut puts him 1 m further out; player.js _updateSky: out first, then down);
  skycine.apply refreshes his rig's matrices for a close shot on the leap frame (the Talon's 1.28 m one-frame camera
  jolt at 90 m/s); _planOrbit also tries a 1.25x wider, higher arc; the orbit is kept under a rotor's disc (c.rceil;
  the Warden's orbit ran 0.4 m under its blades, inside _inAircraftAt's rotor slab).
- Next: orbit2 probe (Warden/Talon box frames), then para-test, mp-test --only 3,35, smoke, save-test, dry-run, validate.

## Step 4 (Dec 23, resumed ~09:30 UTC after the limit)
- orbit probe (scratch orbit8.mjs, orbitall.sh): the planner's J0 came from last frame's drawing (_focus), a game step
  behind (6 m at the Talon's 90 m/s), so its predicted arc missed the wing tip it then passed 1.1 m from (3 frames in
  _inAircraftAt). skycine.js _planOrbit: J0 from p.skyDoor (the sill he is drawn from), 25 samples instead of 11.
  orbitall: warden x3, sparrow x2, skylark x2, talon x2, albatross x2: 0 box frames, 0 errors.
- Next: para-test, mp-test --only 3,35, smoke, save-test, dry-run --dlc, validate-story, report.
- para-test's door section run for the first time (10:20 UTC on): fixes from it:
  - test harness: bailFrom resets _sinceDamage (a bump on the last landing made every later film the hurried
    doorQuick), a helicopter's rotor at speed and a plane's throttle at cruise up there, the Albatross met in the air
    (it does not fit on the ground at the spot: wrecked); a plane's climb/sink judged once levelled (db > 0.8);
    the leap frame's close shot not counted as "after the leap"; diagnostics jumpAt / iaAt.
  - skycine.js: tick: a close shot ends as soon as he is out (was: 0.2 s at least); full sweep 0.8 s, glide 0.55
    (a 1.37 m/frame whip from the wide); the wide after the orbit out of a HOVERING helicopter is taken at the end
    the orbit came round to (it crossed under the Sparrow's skid); arc() keeps the turn nearest last frame's (was a
    sign that wrapped by 2 pi once the turn passed 1.2 rad the other way: a 1.84 m one-frame jump in the sweep's
    glide; pre-existing PARA-CINE helper, gSign/oSign now NaN at a glide's start); orbit ceiling rceil - 0.6 (was
    0.25: the Warden's rotor-tip probe grazed).
  - vehicles.exitVehicle: F again mid-door goes through skyCine.skip() (the camera glides back, as any key).
- jumpsall (sparrow + warden, hover and 20 m/s, jump sets 0-2, both flips): no camera step over 1.2 m/frame; left:
  the Warden on the move, its wide shot 0.5 m behind its tail end at belly height for 2 frames (in the 0.6 m margin).
- FINAL (11:35 UTC): para-test 65/65, mp-test --only 3,35 30/30, smoke 73/73, save-test ok, dry-run --dlc 51/51,
  validate-story 0 problems. Films b7sp0 / b7tl1 looked at. Report: docs/dev/reports/DOOR-BUILD.md. Done.
