JUMP2-BUILD report (PARA.md point 13: a quick door, slow motion as he falls, an ejection seat in the Talon). Base f7592e5. Nothing is committed. Notes: docs/dev/notes/JUMP2-BUILD.md. Scratch: scratchpad JUMP2-BUILD/ (film.mjs, sheet.sh, logs, shots/*-sheet*.jpg).

WHAT HE COMPARED (dense films, a still every 1/15 s, time scale and camera logged)
- v3.2.0 (25613b0): out at once. Time eases to 0.3 straight away. Control back at 2.9 s (Talon) and 3.45 s (Sparrow).
- v3.2.1: he leaves at 2.6 s, with time at 0.85 through the door. In the Talon he stands on top of the jet for about 1.5 s, then a face close-up hold. Control back at 6.7 s.

WHAT IT DOES NOW
- **Door aircraft (Sparrow, Skylark, Warden, Albatross).**
  - The door beat runs at time 1 all the way to the push-off (player.js DOOR_BEAT): Full 0.8 s, Short 0.42 s, quick (online, wanted or hurt) 0.5 s. There is no look-down beat.
  - Shots (skycine.js DOOR_SETS): his hand yanking the door, then doorOut as he steps in and goes. Short has doorOut only. The airliner has doorOut only.
  - As he leaves, time eases down over 0.45 s (DOWN_TIME). The orbit carries straight on from where doorOut left the camera, so there is no cut.
  - It circles him while he falls and lands on the normal freefall camera. Its end is re-aimed every frame at camera.js's view, so the hand-over is nothing.
  - Time eases back up as it lands. The wide shot and the sweep are gone.
- **The Talon** (aircraft.js air.eject; player.js eject/_skyStep launch/_ejectVisual/_ejectKick; new js/vehicles/eject.js):
  - F high up and he is out of the jet at once. The canopy blows off and tumbles back. It is the jet's own glass, cut by entry.js canopyOf, and the jet keeps its glass without it.
  - The seat fires 0.12 s later on a flare and smoke trail and rises 14 m in 0.6 s, slowing to a stop. Meanwhile the jet flies on beneath.
  - At the top he tucks into the dive's crouch and kicks free. The seat falls away behind and below. That is the slow-motion orbit.
  - The launch shot rises after him on a cubic curve from rest to rest, with a sprung aim, so he stays within 14° of the middle of the picture.
  - The props are built and compiled into post.sceneRT on vehicle:enter, use the jet's own materials and cast no shadow. They are removed about 5 s later, and on quit, new game or load.
  - The cockpit now has a dark tub, which is what you see once the canopy is gone (models/talon.js).
  - **Off:** the ejection with no film.
  - **Skip, or a knock:** he kicks free once the seat is clear of the jet (0.2 s after it fires).
- **Online:** the quick version at time 1. The keys are never held. Other players see the canopy go up (an 'en' event; the server is unchanged).

VERIFIED (final code)
- **Totals on Full, from F to control:**
  - Talon 3.5 s: launch at time 1 until 0.6 s, kick at 0.73 s, worst time-scale step 0.039 per frame.
  - Door aircraft 3.55 s: out at 0.78 s at time 1, orbit arc 226–304°.
  - Short: 2.3 s (Sparrow) and 2.55 s (Talon).
- **Tests:**
  - para-test 80/80: point 12's checks rewritten, plus Talon checks for the props, Off, Short, wanted, skip, a scene and quitting to the title.
  - mp-test --only 3,35: 31/31. There is a new online Talon check.
  - smoke 73/73 (776 draw calls), save-test passed, dry-run --dlc 51/51, validate-story 0 problems, node --check on every file.
  - d20 played for real twice: lands 3.5 m from the dome, the step passes, the Sparrow flies off.
- **Films looked at in order:**
  - Talon: day, night, skip.
  - Sparrow: hover, 20 m/s, Short.
  - Skylark: both sides.
  - Warden: night, moving.
  - Albatross: over the sea.
  - In none of them was the camera inside the aircraft.
- **Shader builds during the ejection:** only the depth program that v3.2.0's own jump builds on its first frame (Jay; already there before this work).

ROUGH / LEFT
- The Talon's orbit is about 250° in 2.15 s, a little quick in its middle. The launch shot's aim turns up to 7°/frame for 2 frames as the rocket fires (that is the punch; the camera's own position never jerks).
- High up (500–600 m) the orbit's background is mostly haze, as in v3.2.0.
- A skip mid-launch leaves him rising another 20–40 m on the seat's momentum (with control).
- A test-harness fix in para-test: the Warden's gun burst brought the police, whose arrest (a setTimeout in main.js arrested) cut the next walk-in short.
- The lead may want to mention the ejection in What's new: ui.js's "Out of the door" item still describes v3.2.1.

FILES AND HUNKS (git diff f7592e5; all mine)
- js/vehicles/eject.js: new file (342 lines).
- index.html: 266 (script tag).
- js/skycine.js: 15,16 85 88 92 95 106 183 235 243 250 306 309 406 420 447 474 520 523 526 531 549 577 582 599 679 684 709 747 760 825 837 885 888 892 902 927 1092 1103 1110 1181 1185 1202 1244 1465 1506.
- js/player.js: 384, 606-711, 835, 840, 842, 978-1003, 1552, 1748-1764.
- js/vehicles/entry.js: 440, 445, 451, 596-612.
- js/vehicles/vehicles.js: 75, 955, 1009.
- js/vehicles/aircraft.js: 80.
- js/vehicles/models/talon.js: 433-440.
- js/mp-session.js: 564-567.
- tools/para-test.mjs: 30, 376, 406, 456-475, 479, 627-1065 (door section rewritten, Talon section, guns test on the Warden, tower distances), 1381-1395.
- tools/mp-test.mjs: 566-608.
