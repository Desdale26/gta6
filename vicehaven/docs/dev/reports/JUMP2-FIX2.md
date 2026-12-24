JUMP2-FIX2 report (fixer after JUMP2-RECHECK; PARA.md point 13). Base 796f9bd (88c4d40 + the lead's v3.2.2 prep). Nothing committed. I did not touch the lead's lines (core.js version, ui.js What's new, main.js NEWS_KEY/notice, README). Tested on src index.html. Notes: docs/dev/notes/JUMP2-FIX2.md. Scratch: scratchpad JUMP2-FIX2/ (film2.mjs, tab.mjs, cmpsum.mjs, alb.sh, mppass.mjs, logs/, shots/*-sheet*.jpg, para*/mp1/smoke/save/dry.log).

FINDINGS (each played in the game first; all 4 real)
1. Low door jump near a roof (low-medium): REAL. A Skylark at 49 m and 40 m/s, flying +z from the start spot, offset 2-6 m: he died on the 30 m roof in 5 of 7 runs. v3.2.0 lived in every run (hp 96).
   FIX, js/skycine.js:
   - _clearAlong (:311) finds the highest ground, roof or sea straight down and along the way ahead, on 3 lanes.
   - doorBeat door branch (:286-296): judged along the beat's flight plus 0.35 s of drift plus 8 m. Under 45 m: no beat, he is out at once. Short or Full is chosen from the same height.
   - doorBeat seat branch (:275-281): the Talon film uses the same check (top of the launch over the highest point ahead).
   - _onSkydive (:382): the same check before the v3.2.0 jump film.
   - tick (:620-623): the film also hands the keys back when a roof edge is under his path within the next 0.8 s, not only straight below. This is checked every 3rd frame.
   Result: offsets 1-8 m all live (hp 96, the same as v3.2.0). rS/rT 47-75 m, rK47 at other headings, rK62/75 and rA80 all live.
2. The seat swallowed the parachute key (low): REAL. Talon on Off at 49 m, Space at 0.57 s: he died.
   FIX, js/player.js:
   - :997-1000: a press during the seat ride that reaches the player (no film is holding the keys) is kept as ej.chute. A film's own presses still only skip it.
   - :683: the canopy opens at the kick. ej.chute is initialised at :622.
   Result: the canopy opens at 0.73 s and he lives.
3. Talon in a 90° bank: one-frame pop at the launch-to-orbit handover (low): REAL. 0.455 m (27 m/s) and 212°/s in one frame at t=0.767, at roll +90 and -90.
   FIX, js/skycine.js:
   - e0 clamp raised from asin(0.95) to asin(0.99) (:952).
   - New orbitEl (:60-71), used by both the planner and _eval. It eases the elevation onto a limit of 1.48 rad, but only above where the orbit starts, so the orbit starts exactly where the launch shot left the camera and never goes over the top.
   Result: 0.0 m/s and 0°/s at the handover. The stills (Ftr) show no jump in the city below.
4. Albatross at 60 m/s: the camera's speed jumped and its aim flicked (low): REAL, and worse than reported. Jay himself went through the wing, then the gear (head and pelvis inside the wing for 3-4 frames).
   Cause: vehicles.js _jumpOut put him at the airliner's middle (local z 0), so his drawn ride took him 15 m back from the front door into the wing root. _inAircraftAt modelled only the wing tip. The planner skipped its first 3 samples. _airPull was a first-order ease, so it started at full speed. _clearOfAircraft's look-ahead used the aircraft's own speed.
   FIXES:
   - js/vehicles/vehicles.js _jumpOut (:825-840): he starts beside the door he used (the beat's sill z; on a plain bail, air.doorZ only on a low-wing plane, so the v3.2.0 framing of small aircraft is unchanged). From the low-wing airliner he keeps 0.8 of its level speed (was 0.35), so the wing, engines and gear pass over him only once he is well below them.
   - js/mp-world.js exitPassenger (:1451-1461): the same for an online passenger.
   - js/vehicles/models/albatross.js (:61-69, :164, :240): the wing sections are now one constant WING, used to build the model and exported with the box under it (VH.AircraftDefs.albatross.wing).
   - js/skycine.js:
     - _inAircraftAt (:1571-1590) tests that swept wing and the engine/gear box.
     - The planner counts from sample 1 (:1056).
     - _airPull is a critically damped spring (:1652-1665).
     - _clearOfAircraft looks ahead relative to him (:1519-1526).
   Result: dAlF before → after:
     - step 0.587 → 0.221 m/frame
     - speed change 2116 → 140 m/s²
     - aim 244 → 185°/s (the normal orbit end)
     - nearest joint 2.09 → 3.29 m
     - Jay in the wing 3-4 → 0 frames (also 0 at 90 and 115 m/s, on Short and on Off)
     - camera inside the aircraft 0
   The film now dips under him while the airliner passes overhead.

FOUND ON THE WAY, FIXED
- js/vehicles/eject.js fire (:166-170): ejecting again while the last ejection's props were still in the scene (RECHECK's tpr, my tr90/Ftc after another film) left the canopy on the jet, and he rose through the closed glass (1 prop instead of 2). It is now rebuilt for the new jet. Now 2 props, and the canopy blows (Ftc).

TESTS (final code)
- para-test 100/100. The 8 new checks would fail on 88c4d40:
  - roof at 49 m and at 75 m
  - seat key on Off/49 m and on Full/44 m
  - roll ±90 handover pop
  - airliner at 60 and 90 m/s
- mp-test --only 3,35: 32/32.
- smoke (TARGET unset, src): 73/73, 770 draw calls.
- save-test: passed.
- dry-run --dlc: 51/51.
- validate-story: 0 problems (1 old warning).
- node --check: all 7 touched files.
- mppass.mjs (offline exitPassenger): out of the airliner at door z 15 and 48 m/s, never in the wing. The Sparrow is unchanged.
- Low airliner bails (20 m, 35 m, 49 m on Off and on Full, 80 m): never in the wing, and every one lands with hp 100.
- d20 played for real, twice: lands 3.2 m and 3.4 m from the dome with hp 100, the step passes, no page errors.
- Against RECHECK's logs, no regressions: tl60, tr90, trm90, tr180, tc12, dSpFh, dSpSm, dSkF, dSkS, dWaFh, dWaSm, spW and toff give the same numbers. Time scale changes at most 0.039 a frame; the camera is never inside an aircraft.

FILMS LOOKED AT IN ORDER (a still every 1/15 s)
- Ftl: Talon level. The canopy blows, the seat flares, the kick, the orbit overhead, and it settles; control at 3.52 s.
- Ftc: Talon climbing 9 m/s and banked 24°. The canopy blows (after the eject.js fix).
- Ftr: Talon banked 90°. No pop.
- Fsp: Sparrow. Hand, door, step, leap, orbit; control at 3.57 s.
- Fal: Albatross. Out at the door, under the belly, the engines and gear passing overhead.
- Kr49 / Kr75: Skylark at the roof. No beat; v3.2.0's own jump film, framed as in v3.2.0.

LEFT
- Near tall buildings, low jumps (under about 45 m of clearance along the way) now skip the door beat and the Talon's film, by design (safety first, as point 12 says).
- spW (wanted, quick) still turns its aim at 431°/s at its end. This is the same as on 88c4d40 and was not in the findings.

EDITS OUTSIDE JUMP2's FILES: js/mp-world.js (passenger bail, 3 lines), js/vehicles/models/albatross.js (the wing data, no visual change), js/vehicles/eject.js (fire), js/vehicles/vehicles.js (_jumpOut).
