FINAL-WORLD report: a re-check of the 12 WORLD-FIX fixes on HEAD 36ad00d/c588e34 (read-only; no world code has changed since 0edcda1). I used my own scripts, real key presses and my own screenshots. Log: docs/dev/notes/FINAL-WORLD.md. Scripts and shots: scratch FINAL-WORLD/.

SUMMARY
All 12 fixes work when played. I found 1 medium problem and 6 lows. I found nothing high: nothing is broken or out of reach.

MEDIUM
M1. In d21 the objectives send Jay to the wrong roofs. "Clear the roofs on the west side" (dlc-act3b.js:223), "...east side" (:255) and "One more lot. Over the market" (:264) all point at gunmen who spawn at plaza_roofs (:52-53, :193, :197). plaza_roofs is a single roof in the east row (oldpaloma.js:1780).
- I ran missions._spawnPeople with d21's three groups. All 9 gunmen stood at x 1136-1145, z 284-287, y 10.55, on the east house z 270-300.
- Now that the roofs can be walked, the west row (x 990-1010) is empty when the objective says to go there.

LOW
L1. Coral Marina lighthouse, inside, looking up (shots w12_lh_inside_up, w13_lh_spiral_lookup):
- The sky shows as blue rings at the 4 band joints. The wall boxes have no bottom faces (coralmarina.js:187), and each band steps in 0.18 m.
- The top is open to the sky. The "ceiling" is a 0.1 m ring, because the cylinder has caps=false (:233).
- The treads have no undersides (:213), so from below they look like outlines.

L2. Sugar glass stops bullets without breaking at angles more than about 47° from square-on, and from behind. I sent the game's own trace plus 'combat:ray':
- From the street, shots at 0°, 30° and 45° broke the pane. Shots at 55° and 65° did not.
- From behind (-968), shots at 0° and 30° did not break it.
- Cause: the glass collider is 0.85 m deep (sunreel.js:174), but _ray only counts the pane if it lies within dist+0.5 (:895).

L3. A pane can mend around a parked car. The mend only checks Jay's distance (sunreel.js:910).
- I parked a vireo across Miller's window, walked 82 m away and waited 32 s. The pane mended through the car.
- Back at the door (-962.2,321.6), pressing F did not get Jay in. Sprinting into the pane or shooting it frees the car again.

L4. plaza_roofs (1140,285, y 10.55) and the spot "A roof on Plaza Paloma" (1000,276, y 11.35; oldpaloma.js:1795) are both inside the washing line's collider, which is now solid (:686, at x = the house's middle).
- A collider query at Jay's body height returns 'cloth' at both points.
- Jay stops 0.4 m short of each marker.

L5. Miller's window flickers (z-fighting) when seen from behind. The back face of the inner window box (sunreel.js:400, L.xw-0.1) sits in the same plane as the pane box's back face (:825). The vertical stripes show in w13_miller_behind; the bank pane (w13_bank_behind) is clean.

L6. On High the start view is still over the 1,000 aim. At 6,70 facing west it measured 1,017 and 1,059 calls in two runs (WORLD-FIX reported a High maximum of 980).
- Breakdown of 1,027 calls: chunk surfaces 607, shadows 130, people 68, cars about 70.
- Every other view of the review's 29 views x 4 yaws is at or under 981 on High. Medium is at most 838.
- Note: the headless boot(q) does not apply the preset; I called VH.settings.applyPreset like smoke.mjs does.

VERIFIED CLEAN (real keys)
- Plaza Paloma: all 10 roofs, both places and both stairs walked.
- Coral Marina lighthouse: from the door to the gallery in 10 s, then round the gallery; the railing holds.
- Fort: all 6 watchtowers reached y 8.
- Pallets: up to the container top at 2.74.
- Spots: MX veranda, Verde Mall, corn maze (table moved off the path) and the foot of the lighthouse.
- Lantern: the fire-station place (-164.5,-523.8) and the engine-house spot (-156,-505) walked.
- Roads: Mill Lane and Crestline driven end to end in both lanes, with 0 static hits; every impact was with AI traffic.
- Awnings: Jay walks under them. On a table he can only crouch, and his head stays below the canopy.
- Sugar glass: running stops at the pane and sprinting breaks it. The d04 ramp jump at 18-33 m/s goes through Miller's at y ≤ 0.96 with no damage. Stage 9 and the western set are more than 200 m away, so the pane mends before take two.
- Plaza stairs: nothing on a road, a door, a place or a parked-car spot. The pavement south of them is still open.
- Dry-run: d04 and d21 pass.
- Solidity:
  - The tool over 19 rectangles: 0 ghost, 0 invisible.
  - The fort and the lighthouse were out of the tool's reach, so I ran a scratch copy that tests every standing point: also 0/0.
- Fog cull and sign distance: I compared the old build (a worktree at 0edcda1~1) with the new one, using 16 camera spots in clear, dusk, night, rain and storm on High, with pixel diffs.
  - The only differences were toasts, traffic and rain.
  - Three night towers beyond camera.far (1,150 m) now disappear at the edge of the screen. In the old build they already vanished when looked at straight on, so this is not a regression.
- Car shadows: the near and far casters gave identical pixels; the switch happens at 25.05 m.
- Emptiness: 0 empty, 93 open, 0 plot.

Edits: none outside my notes, this report and scratch. I moved emptiness.png, which the tool had written to the repo root, into scratch, and removed the worktree.
