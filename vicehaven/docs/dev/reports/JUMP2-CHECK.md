JUMP2-CHECK report (play-test of PARA.md point 13 on f7592e5 plus JUMP2-BUILD's uncommitted diff). Read-only: I changed no game or tool file. Notes: docs/dev/notes/JUMP2-CHECK.md. Scratch: scratchpad JUMP2-CHECK/ (film.mjs, scen.mjs, dbg1.mjs, mp-climb.mjs, logs/*.json, shots/*-sheet*.jpg). v3.2.0 (25613b0) and v3.2.1 (4836c4a) were extracted with git archive and filmed from the same setup: a still every 1/15 s, with the time scale, the camera and Jay logged on every frame.

VERDICT
- Door aircraft: better than v3.2.0. He leaves at 0.78 s with time at 1 the whole way. There is no cut into the orbit, the time scale changes by at most 0.039 a frame (v3.2.0: 0.055), and control is back at 3.55 s (v3.2.0: 3.45 s; v3.2.1: 6.67 s). The orbit falls with him through the clouds.
- Talon: better than v3.2.0 only in level or gently sinking flight (canopy, rocket, kick, control at 3.5 s). Climbing kills Jay, diving gives v3.2.0's wing exit, and banking clips him through the jet. Until A to C are fixed, it does not reliably beat v3.2.0 in the jet he played.

FINDINGS
A (high) Ejecting from a climbing Talon kills Jay at once. With a climb of 8 m/s or more (about 5 degrees at 85 m/s, or any pull-up), F does 280 damage of type 'car' and he dies on frame 0. The seat and canopy are left flying.
- dbg1.mjs: climb 8, 15, pitch 15 and pitch 30 are all dead; climb 5 survives.
- Online too: mp-climb.mjs, a copy of mp-test 35 with the Talon's climb set to 10, shows A dead at once (30/31; every original check passes).
- Cause: player.js:635 puts his feet only 0.01h + 0.05 above the line vehicles.js:549 tests (0.55h). A climbing jet rises past that in one step. Now pilotless, it counts as a car hitting him (player.js:420), at its own 85 m/s along the line from its centre to him.
- para-test and mp-test only eject from level or sinking jets.

B (medium-high) A Talon descending faster than 12 m/s gets no ejection seat: skycine.js:247 falls back to the plain bail-out. Jay is shown standing on the wing beside the fuselage, v3.2.0's door, wide and sweep shots (films t-dive, t-burn-000..006). Hands-off flight already sinks 9 m/s, and at 190 m/s a 3.6-degree descent is enough. This is the "on top of the jet" he disliked.

C (medium) Banked or inverted Talon: the seat clips through the jet and the launch shot loses him.
- The seat is drawn in the rolled cockpit, then pulled up through the fuselage: the drawn position closes on the physics position, which player.js:635 clamps above the jet's top.
- Inverted, it fires out of the belly (t-r180-001).
- At 90 degrees of bank he is hidden behind the jet, then tiny and far off (t-r90b-001..005), because skycine.js:477 bases the camera on the jet's rolled side.
- In every case he leaves the top of the frame at 0.2–0.27 s, just as the rocket fires (offc 16.7–24 degrees: t-inv-003, t-r180-003, t-r90b-002/003). Level flight only just holds him: his head is at 0.81 of the visible half (n-talon-002).

D (medium) Skylark: the opened door panel passes through Jay's neck and chest as he goes (d-sky-012/013). v3.2.1 had it through his face (o-sky-036..038), so this is carried over, not fixed.

E (low-medium) A skip during the launch carries the seat's climb into freefall.
- K at 0.3 s: he rises another 21 m over 1.4 s, with control (apex 631.7 m at 1.67 s; the unskipped apex is 616 m). The cause is player.js:987/666: he keeps the seat's 31 m/s upward.
- The canopy can be opened while still rising: e-spamSp opened it at 0.6 s at +25 m/s.

F (low) Warden: the doorway shot and the start of the orbit are 2.6 m away, under the brief's 3–5 m, and his head is cut off by the top bar at 0.73–0.93 s (d-war-010..013).

G (low) The hand close-up lasts 0.28 s, and the HUD is still fading out over its first 0.1 s (n-sparrow-000/001). The Skylark's starts on a still, shut door (d-sky-000/001).

CHECKED, FINE
- Spamming F or the parachute key: it is a skip after about 0.15 s of grace, and the canopy key does nothing in the seat.
- Pause and resume mid-launch: fine.
- Death mid-launch: the props are gone by 6.9 s and time is back to 1.
- A knock mid-launch: he kicks free at once.
- Quitting to the title: no props are left and time is 1.
- Off: the ejection with no film.
- A second Talon has its own canopy.
- Wanted: the quick version, control at 2.0–2.2 s.
- Short: 2.28 s (Sparrow), 2.53 s (Talon).
- Albatross over the sea, Warden at night, and a Sparrow at 20 m/s all play.
- d20 played for real, twice: he lands 3.5 m from the dome and the step passes.
- mp-test 3,35: every original check passes.
- No page errors.
