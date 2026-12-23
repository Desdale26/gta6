DOOR-BUILD report (PARA.md point 12: the door and the leap). Base 3dc3b4b; WIP snapshots 43b2b41, 14dcb8b, then this session's edits on disk (not committed).

WHAT IT DOES
- F high up (main.js -> vehicles.exitVehicle(true)) asks skycine.doorBeat(v) (skycine.js:222): a plane or helicopter, Full/Short, 45 m+ AGL, not dropping faster than 12 m/s, no scene or menu. Online, or wanted/hurt (_hurried): the quick beat (0.8 s, normal speed). Too low, Off, or any other way out (explosion, arrest, missions, mp): out at once as before.
- He stays aboard (state 'vehicle', driver 'player') through the beat, so d20's flyOff and the pilotless rules start only at the leap. player.js startDoorBeat/_doorBeatStep/leapNow/_leap/endDoorBeat/_doorBeatVisual (player.js:502-700), plans DOOR_BEAT (player.js:1589). The cabins have no insides, so he starts at the door: rises from inside the hull into the doorway, reaches, grips the aircraft's own door panel (entry.js grip point), pushes/slides it open (entry.js holdDoor), steps onto the sill, braces on the frame, looks down, crouches (humanoid.js _doorPose:750, LEAP_CROUCH:738 = the jump move's tau-0 crouch, reach IK), and leaps: _jumpOut from the sill he was drawn on (skyDoor), so the existing dive carries on with no pop.
- Aircraft: Sparrow (slide; every livery), Skylark (gull), Warden (gull, swung wider: bail 2.75; leap clears its stub wings: reach), Talon (canopy), Albatross and freighter (plug, VH.PlugDoor). Police helicopters are AI-only (not vehicles); an online passenger seat has no beat.
- The aircraft holds steady while he is aboard: Plane.holdSteady (heading, throttle, levels out any climb/sink), Heli.holdSteady (hover or course), via vehicles._playerControls.
- Film (skycine.js): DOOR_SETS (3 sets per mode, mirrored by flip) of close shots cut on the beat's cues (handle, doorOut, sill, face, over, grip; _eval:873+), time 0.85 (Full); at the leap time eases to 0.3 and one planned orbit (_planOrbit:682, 'orbit' _eval:969) of 183-206 deg round him outside the open side, swept against the aircraft over its whole move, kept under a rotor's disc; then the trimmed wide and sweep. Full 6.7 s real, Short 3.2 s, quick 2.4 s. Any key, click, pad or F again: out at once, door left open, camera glides back. Cutscene/scene/menu/vehicle gone: back in his seat, door shutting.
- Online: mp-session sends the existing 'en' event at the start, so others see the door open (no new modes, old builds fine).

THIS SESSION (after the limit)
- _planOrbit used last frame's drawing of him (6 m behind on the Talon at 90 m/s): now the sill (skyDoor), 25 samples (was 11). Probe over 11 films of every aircraft: 0 frames in the aircraft box.
- para-test's door section run for the first time; fixed: close shot ends as soon as he is out; sweep 0.8 s / glide 0.55 (was a 1.37 m/frame whip); wide after the orbit from a hovering helicopter taken at the end the orbit reached (it crossed under the Sparrow's skid); arc() (PARA-CINE helper) now keeps the turn nearest last frame's (its sign rule wrapped 2 pi mid-glide: a 1.84 m one-frame jump); orbit ceiling rceil-0.6 (grazed the Warden's rotor-tip probe); F again mid-door skips via skyCine.skip (glides back). Test harness: damage timer, rotor/throttle at cruise, Albatross met airborne, levelled-out climb measure, diagnostics.

VERIFIED (final code)
- para-test 65/65 (20 door checks: every aircraft and set, Full/Short/Off/too low/wanted/slow-mo off/skip/F again/scene, plane and heli hold, d20). mp-test --only 3,35 30/30 (quick beat online at time 1, keys free, B sees the door open). smoke 73/73 (797 draw calls). save-test passed. dry-run --dlc 51/51. validate-story 0 problems. node --check on every file.
- Films looked at this session: Sparrow hover set 0 and Talon set 1 (36 stills each, scratch shots/b7*); batches 1-6 earlier (all aircraft, day/night, sea).

ROUGH / LEFT
- Warden on the move (20 m/s): the wide shot passes 0.5 m behind its tail end at belly height for 2 frames (inside the 0.6 m margin only, not the model).
- Not re-shot this session: night and sea films (earlier batches only).

FILES AND HUNKS (mine; git diff 3dc3b4b)
- js/skycine.js: all hunks (header 14; DOOR_SETS/LEAP_PLANS/CLOSE 76-101; arc 120-144; field 161; doorBeat 217-235; _onSkydive guard 240; _start door plans/fields 301-380; tick 425-490; _cue 497-520; _nextShot 530-565; _end 574; skip 602-610; _focus/_dp/_planOrbit 669-752; _eval close shots + orbit 873-985; _shotScore 1007; apply 1204-1250).
- js/player.js: +116, +224, +243, 494-692 (the door beat), 1327-1330, 1477-1487 (_updateSky reach), 1586-1601 (constants).
- js/humanoid.js: 332-333 (animate -> _doorPose), 736-897 (LEAP_CROUCH, _doorPose, reach).
- js/vehicles/entry.js: every hunk (header 25; BY_TYPE skylark/sparrow/warden 73-77; holeMat 97-102; layout x 137; hullColour 144-176; buildDoor paint/hole/grip 188-265; _poseDoor/update 307-330; doorway/holdDoor/grip/letGo 359-447; _plugTick 472).
- js/vehicles/aircraft.js: 56 and 90 (doorZ), 1420-1428 Plane.holdSteady, 1686-1693 Heli.holdSteady. NOT mine: 715 (glass, car pass).
- js/vehicles/vehicles.js: 163-170, 738-755, 810-822. js/camera.js 247-251. js/main.js 1079. js/mp-session.js 560-563. js/vehicles/models/sparrow.js 143-144.
- tools/para-test.mjs: 25-29, 389-401, 418-466, 475-503, 602-774. tools/mp-test.mjs: both hunks (30-31, 543-563).
- Not mine: ui.js (voices), carmodels/fleet/bikes/airsidecars/activities/airside/bay/dialogue/radio-hosts/voice-cast, carcheck/carshots/voice-test.
