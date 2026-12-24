JUMP2-RECHECK report (independent play-test of 88c4d40, src index.html). Read-only: no game or tool file changed. Notes: docs/dev/notes/JUMP2-RECHECK.md. Scratch: scratchpad JUMP2-RECHECK/ (film2.mjs, tab.mjs, cmp.mjs, hitch*.mjs, mp-bank.mjs, logs/*.json, shots/*-s.jpg).

HOW: film2.mjs drives VH.game._update(dt) exactly as main.js _frame does, with any dt (1/45, 1/30, 1/50, 16.7x3+33.3, 20/20/40, random 12-40 ms, 100 ms spikes), real key presses, a mouse delta or a fake gamepad. A still every 1/15 s is drawn with the real renderer, with no extra camera update. Every frame logs the time scale, the camera, its aim, Jay and his screen position, and whether the camera is in the aircraft.

VERDICT
- Door aircraft beat v3.2.0. He leaves at 0.80 s with time at 1 (Short: 0.43 s). Time eases at most 2.33/s (v3.2.0: 3.28/s). The worst aim speed is about 185 deg/s (v3.2.0: 410-850). The camera is never inside the aircraft (v3.2.0 Sparrow and Warden: 58 frames each). Control is back at 3.57 s (v3.2.0: 2.85-3.47). Compare dSpFh / dSkF / dWaFh with oSp.
- The Talon clearly beats v3.2.0. The canopy blows, the seat rockets up, he kicks free and the camera orbits him (tl60-000..040). v3.2.0 has him standing on the wing (oTl-000..008). The ejection works climbing, diving, banked, inverted and at 180 m/s. Control is back at 3.52 s (v3.2.0: 2.93).

FINDINGS
1. Low-medium: low door jumps near buildings.
   - Trigger: Skylark at 40 m/s, 49 or 55 m up, heading +z from the start spot (rK47, rK55). Space is pressed 0 or 0.3 s after control returns.
   - Result: he dies on a 30 m roof. v3.2.0 survives the same F (oK47, hp 93). Other headings survive (rK47x/y).
   - Cause 1: the 45 m check (skycine.js:267) is made where F is pressed. The beat then carries him 17 m further on.
   - Cause 2: the film holds the keys to 1.73 s (v3.2.0: 1.40 s). Its skyAgl<22 exit only looks straight down, so it misses the roof he drifts onto.
2. Low: the seat swallows the parachute key.
   - player.js:996 discards the parachute key for the whole 0.73 s seat ride, even with no film (Off, or 40-45 m).
   - Talon on Off at 49 m: Space at 0.57 s is lost and he dies (rT47o). v3.2.0 opens the canopy (oT47o). A second press after the kick works (rT47o2).
3. Low: the Talon banked about 80 degrees or more pops the camera at the launch-to-orbit handover.
   - The camera jumps 0.47 m and the aim 3.6 degrees in one frame, and the city jumps in frame (fR90-044 to 045; tr90/trm90 t=0.767).
   - Cause: skycine.js:893 clamps e0 to asin(0.95), while the overhead launch shot sits at y/r 0.967.
4. Low (FIX left it as pre-existing): Albatross at 60 m/s on Full.
   - The camera's speed relative to him jumps from 2.4 to 35 m/s in one frame at 1.03 s, then it is pulled in from 4.8 to 2.8 m.
   - The aim flicks 4 degrees in one frame at 1.13 s, as the wing root and the gear sweep past (dAlF-015..017).
   - Cause: _airPull's exponential ease (skycine.js:1571) starts at full speed, and _planOrbit skips its first 3 samples (skycine.js:996).

CHECKED, FINE
- CHECK A-G on the final code:
  - A, B, C: climbs of 5, 8, 12 and 20 m/s and pitch 15/30/45 leave him unhurt; dives of -12/-20/-40 at 85 and 180 m/s all eject; 45/90/180 degrees of bank and climbing+banked are clear of the jet.
  - D: his head joint stays at least 0.14 m from the door box on both Skylark doors.
  - E: K at 0.1 s is ignored (grace); K at 0.3 and 0.45 s gives control at 0.90 and 1.05 s with no extra climb; Space spam opens the canopy only after the kick, while he falls.
  - F: the Warden doorway shot is 3.2-3.8 m away and his head stays within 0.38 of the half-frame.
  - G: the hand shot lasts 0.32 s and the HUD is gone on frame 0.
- REVIEW 1: uneven dt through the launch, the orbit and the door gives only a phase offset against 60 Hz. No frame sits more than 0.12 m or 0.85 degrees off the line between its neighbours (cmp.mjs).
- REVIEW 2: mouse swings of 180/360/-360 degrees and the stick held for 1-2 s mid-orbit cause no snaps. The worst kink is 2 degrees, when the input stops.
- Every door aircraft, Full/Short, hovering/moving, day/night; sea; city; wanted; hurt (2.03-2.27 s); slow motion off; Off.
- First-frame compiles: the props and doors are compiled beforehand. The hitches at F were world materials 500-1500 m away seen for the first time.
- para-test 92/92.
- mp-test --only 3,35 plus 5 banked/climbing/diving Talons online: 37/37.
- d20 played twice: he lands 3.5 m from the dome and the step passes.
- No page errors.
