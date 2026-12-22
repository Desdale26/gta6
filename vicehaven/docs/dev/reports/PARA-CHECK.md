PARA-CHECK report (Dec 22)
(Notes: docs/dev/notes/PARA-CHECK.md. Scripts, logs and pictures: scratchpad PARA-CHECK/, t1-t9. No game file touched.)

PROBLEMS
1. MEDIUM - The jump's "sweep" shot puts the camera inside Jay on helicopter bail-outs.
   - Camera to nearest joint: 0.33 / 0.22 / 0.42 m for sets 0/1/2, 11-22 frames under 0.6 m. Skylark: 0.82 m.
   - Frames j15, j16 and j18 are filled by his arm, pack and legs.
   - Likely cause: skycine.js:665-668 pulls the shot onto his middle while the abandoned helicopter falls beside him.
2. MEDIUM - Re-opening while the canopy is still stowing pops.
   - skydive.js:509-523 resets deployT to 0, so the chute, bundle and lines vanish in one frame, then regrow.
   - Spamming Space: 8 pops in 8 s; frame 25 shows the bundle, frame 26 nothing (reopen-strip.png).
   - Online, the other player sees the pop too (B's canopy 0.46 -> 0).
3. MEDIUM - A knock in the sky ends the skydive with no fall damage.
   - player.js:877 knock() calls _endSky; _knockStep caps the fall at 40 m/s and has no landing damage.
   - A blast at 384 m (freefall) and at 328 m (canopy): the canopy vanished at once, about 10 s of uncontrolled fall, landed unhurt.
   - Online, a stun-gun hit at 222 m (mp-combat.js:344): the same. Heavy melee and car hits take this path too.
4. MEDIUM - The abandoned helicopter falls through the opening canopy.
   - Online frames oo06-oo10 show it.
   - In single player, the "lines" shot hides Jay behind it for 0.45 s (o06-o08).
5. LOW-MEDIUM - Spamming the key chains cinematics.
   - Every re-open on Full starts a new opening shot with a cut (skycine.js:170).
   - 10 presses a second for 10 s: 11 opens, the canopy never inflated, a cut every 0.6-0.8 s, time scale wobbling 0.52-1.
6. LOW-MEDIUM (known) - The canopy goes into buildings.
   - Opened 1.8 m from the 234 m tower: inside it for 124 of 240 frames (t6-beside-after).
   - The camera stayed out of walls in all 480 frames.
7. LOW - Aiming in freefall.
   - humanoid.js:365 applies the standing aim arms after the sky pose.
   - The gun points at the ground while shots go to the crosshair, and his legs fill the view (t2-aim-fire).
8. LOW - The Gorse File (d20).
   - The slow-motion jump uses up Hob's three seconds, so the chute opens itself at about 69 m, leaving about 6 s under canopy.
   - Landing on the dome top (y 12.4; place y 7.4, 3.5 m tolerance) does not complete "Land on the observatory dome".
   - From 40 m and 58 m out he landed on the plaza.
   - player.js:583 opens the chute by itself in every job.
9. LOW - Dull wide shots.
   - Jay drawn over the tail boom, or overlapping the distant plane.
   - At night he is a speck.
10. LOW (known) - A cutscene holds him mid-air, freefall or canopy.

CHECKED AND FINE
- Online: speed 1, the controls are never held, no errors on either page.
- Short, Off and no slow motion all work.
- A hit or being wanted gives the short version.
- Opening at 2 m or 12 m kills him, as designed. Shutting over the bay: a belly-flop.
- The openings keep at least 2.1 m from his body.
- Draw calls in the shots: 115-766, against 695-752 in freefall. Script time about the same as freefall.
- The opening's first frame takes 8-15 ms and builds no shader.
- The first jump's 227-285 ms frame was world content the camera had not drawn before (the airport carousels, 10 textures, 242 geometries) after my test's jump straight to 320 m. Later jumps: 14-25 ms.
- I looked at every film in order: Sparrow, Skylark, online, Short, Off, no slow motion, the roof edge and d20.
