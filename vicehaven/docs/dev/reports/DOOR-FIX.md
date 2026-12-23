DOOR-FIX report (Dec 23): DOOR-CHECK's 10 findings and DOOR-REVIEW's 3, each verified, then fixed
Base 3dc3b4b; DOOR-BUILD's code from 9cc2616; my edits are on disk, not committed. Notes: docs/dev/notes/DOOR-FIX.md. Scratch (scripts, logs, stills): scratchpad DOOR-FIX/ (shots/f1-f4-*-sheet*.jpg).

FINDINGS: all 13 real, all fixed
- C1 High, crash. Real: holdSteady flew him into the tower (p2 crash2). Fix: skycine.js courseBlocked/_blockedAlong (248-279) casts a ray from each collision probe along the flight path (and levelled out), plus the terrain under it. doorBeat (236): if the path is blocked within plan.leap+0.8 s, no beat; he jumps at once, as with Off. A quick fallback still killed him at a 101 m tower, so I dropped it. In the beat, every 3rd step checks the rest of the beat +0.8 s and leaps at once (player.js:555).
- C2 Medium, Talon canopy. Real. The model's own canopy now lifts: entry.js canopyCut (329) splits the glass mesh behind the windscreen arch (BY_TYPE.talon cut 3.95) and lifts the top half, hinged at the back. _canopyUp swaps the model glass. The sill is the hull beside the cockpit (hullTop raycast), so he stands on the fuselage, not the glass. The canopy's grip shot now frames up to his middle (skycine.js:1016). aircraft.js:966 exposes model.glassMesh.
- C3 Medium, pause. Real. The pause action never skips a film (skycine.js:680, 690). Offline, the menu opens with him still aboard and the beat resumes after. Online, tick puts him back in his seat.
- C4 Low-medium, Warden arm. Real. apply keeps the beat's visibility (skycine.js:1361, player.js:661).
- C5 Low-medium, Skylark card. Real. The doorway is now a grid laid on the hull's own curve by rays (entry.js hullFit 192, holeGeometry 271). It is a lit, dim cabin gradient with a darker rim, hung on the body mesh, so it no longer overhangs or hangs under the belly. His arm now shows on the door edge (f3-sk1).
- C6 Low, Albatross. Real. His legs are hidden while his hips are still inside the doorway (player.js:701), so no knee blobs. Set 1's doorOut now runs to step1. High over the sea (or anywhere over 450 m) 'over' becomes grip/face, and a swapped shot never repeats the one before (skycine.js:368-376).
- C7 Low, Sparrow. Real. The handle bar is now under his fingers at the front edge (entry.js:495). Door paint carries the hull's colour row by row, so the white/red livery gets a white door with the stripe (paintRows 310).
- C8 Low, mission scene. Real. _scene ends the beat first and re-reads p.vehicle after the fade (missions.js:2251). Starting d20 mid-beat: no error, film stopped, time back to 1.
- C9 Low, F spam. Real. No entry from the air during a skydive. From an ordinary jump he must be level with the vehicle (main.js:1080). Ground entries are unchanged. beginEnter clears any skydive (vehicles.js:659).
- C10 Low, shader. Real. The loading precompile draws to the screen, but play draws into postfx's sceneRT, so the shader keys differ. entry._compileDoor (521) builds his door on vehicle:enter and compiles it into sceneRT. h3: no door program built during the beat. A load-time warm group did not work, so I removed it.
- R1 guns: combat.js:1143 returns early while doorBeat is set. Fire held: 0 shots (Talon, Warden).
- R2 Warden wide: d.wide is now eased toward wideTo; getting in or out resets it (entry.js:586, 638, 989). It goes 2.75 → 1.3 rad, with no snap.
- R3 allocation: profileFor is cached per profile, and door() returns the last door asked for (entry.js:83, 546).

TESTS (final code)
- para-test 70/70: 5 new checks (tower ahead, tower mid-beat, pause key, F mashed, guns quiet).
- mp-test --only 3,35 30/30.
- DOOR-CHECK's mp99 --only 3,99 16/16: online, F mashed never puts him back in.
- smoke 73/73 (805 calls). save-test passed. dry-run --dlc 51/51. validate-story 0 problems. node --check on every file.
- d20 for real, both runs: lands 3.4/3.5 m from the dome, the step passes, the Sparrow flies off, no errors.
- DOOR-CHECK's play.mjs: crash2, Esc, blur, spam F, wanted, hit, low and Off all as the brief asks.

FILMS LOOKED AT (24 stills each, in order)
- f1: Talon, Skylark, white Sparrow, Warden, Albatross over the sea.
- f2: Skylark Short; Talon, Warden and Sparrow at night; Albatross set 2.
- f3: Talon and Skylark set 1.
- f4 (final code): Sparrow, Skylark Short, Warden, Talon, Albatross.
- All films: 0 frames inside the aircraft, no camera jumps (worst 0.98 m), time back to 1.

LEFT / NOTES
- The 40-60 ms update spikes in a beat over a moving aircraft also happen with no F (world streaming): not the beat's.
- World shaders still compile mid-film for the C10 reason (pre-existing). renderer.precompile could compile into post.sceneRT. Not done: outside my files.
- The Talon's cockpit is a flat fuselage top once the canopy is up (no cabin, as before).
- Edits in shared files, all listed under "For the car pass" in my notes: aircraft.js (1 line), entry.js, vehicles.js (1 line), main.js, missions.js, combat.js.
