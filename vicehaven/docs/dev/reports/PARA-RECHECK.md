PARA-RECHECK report (Dec 22-23)
Notes: docs/dev/notes/PARA-RECHECK.md. Scripts, logs and pictures: scratchpad PARA-RECHECK/. No game file touched.

PROBLEMS
1. MEDIUM - d20: the club Sparrow still crashes and burns beside the dome (PARA-FIX #8 says it vanishes).
   - The real job (t14, t16): Sparrow 150 m over the observatory, out with the vehicle key.
   - The opener fires at 120 m and he lands on the dome or the terrace, so the step passes.
   - But the Sparrow hovers about 6 s, never more than 57-64 m above him, so missions.js:3308 (over 70 m) never removes it.
   - It drops past him and is wrecked 21-37 m from the dome; he lands beside it (t14-d20-0.png).

2. MEDIUM - A bailed helicopter keeps its speed, and its wreck flies through towers.
   - aircraft.js:1682-1686 keeps an empty helicopter's speed (loses 14 % a second). Before PARA-FIX it braked at 7 m/s².
   - Out of a Sparrow doing 28 m/s, 60 m over Civic Plaza: it flies on 80 m and its rotor hits a tower at 3.75 s.
   - The burning wreck carries on at 16 m/s through two towers, inside them from 5.0 to 6.5 s (t15, t18).
   - t18-wreck-14..17: the fireball reaches the wall, then is inside.
   - aircraft.js:1151 _wreckStep moves a wreck with no collision; the drift now carries wrecks into buildings.

3. LOW - Online, nobody else sees a knock in the sky (t12, two pages skydiving together).
   - A was blasted in freefall, then stunned, punched and blasted under the canopy.
   - On A's screen he tumbles and swings. B's puppet of A never moves: mode 1 at pitch 1.57, mode 10 at roll 0.
   - mp-session.js:949-956 sends only dive/bank or steer/brake. Before PARA-FIX, B at least saw him knocked down.

4. LOW, pre-existing - The bay's invisible wall (landmarks.js:56, placed at :419, up to 40 m).
   - Gliding off the boardwalk at 34 m, he stops in mid-air at the seawall and sinks onto the boards (t17-seawall.png).
   - Falling free off it at 22 m, he slid down the wall and died.

5. LOW, pre-existing - Leaving a Sparrow hovering 8 m or more up wrecks it when it lands.
   - Seen on the airport pad at 8 and 15 m and on the clinic roof at 8 m (t10).
   - From 5 m it lands whole and he gets back in.

CHECKED AND FINE
- PARA-CHECK's own scenarios:
  - camera never under 1.98 m from Jay;
  - 21 toggles, 0 pops; re-opens carry on, online too;
  - knocks hurt and the skydive goes on;
  - a spammed key plays one opening; no aiming in freefall; a scene opens the canopy.
- Cool-downs: skipped films never block a fresh jump's films. A re-open 9.5 s after a skipped opening plays one shot.
- Bailing out 42-90 m up and pressing Space at once: always lands at 100 hp.
- Walls: his body was never inside one.
  - Gliding into a building at 8 and 20 m, and onto a 101 m roof: fine.
  - Into The Bowl's tunnel: the stand stops the canopy.
  - A blast beside a wall put a canopy tip in a corner for 0.4 s.
- Films (jump and opening, Sparrow and Skylark, day and night, 24 stills each, looked at in order): no clipping, the camera never inside an aircraft, Jay clear at night.
- Openings take 8-20 ms and build no shaders.
  - The night Skylark's first jump frame (370 ms) built 4 shaders for world content not drawn before the teleport (airport carousels, airliners), as PARA-CHECK found.
- Final code: para-test 46/46, smoke 73/73 (809 calls), save-test passed, dry-run --dlc 51/51.
