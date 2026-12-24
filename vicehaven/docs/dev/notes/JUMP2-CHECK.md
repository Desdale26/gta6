# JUMP2-CHECK notes (play-test of PARA.md point 13, read-only)

Base f7592e5 + JUMP2-BUILD's uncommitted diff. Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/JUMP2-CHECK/

## Done
- (step 0) Read COMMON, PARA (12, 13, keys, running alongside), JUMP2-BUILD report and notes.

## Next
- Read DOOR/PARA reports briefly, the eject/skycine code; reuse JUMP2-BUILD film.mjs; film v3.2.0 / v3.2.1 / new from Talon and Sparrow.

## Step 1 (done): films and first findings
- Tools: scratch film.mjs (from JUMP2-BUILD's, + pitch/roll/vy, Jay root speed/turn per frame, logs/*.json), sheet.sh, dbg1.mjs (CASES of pitch/roll/vy, logs damage stack).
- Old builds extracted with git archive to scratch 25613b0/ and 4836c4a/ (FILE=.../index.html).
- Films: n-talon, n-sparrow (new); 25613b0-*, 4836c4a-* (old). Numbers: new Talon ctl 3.5 s, max ts step 0.039; v3.2.0 Talon 2.92 s, step 0.055; v3.2.1 6.68 s.
- FINDING A (high): Talon climbing (vel.y >= ~6-8 m/s at F; any pull-up): Jay killed instantly on F, 280 dmg 'car' from his own jet: player.js:420 dynamicResolver -> vehicles.js:535 resolvePlayer (feet at v.pos.y+h*0.56+0.05, player.js eject; the jet rises past 0.55h in one step; 'toward' = jet speed along centre->Jay ~85). dbg1 CASES vy 8, 15, pitch 15/30 all dead; vy 5 ok.
- FINDING B (med): Talon descending faster than 12 m/s (skycine.js:247 v.vel.y < -12) -> no ejection: the old v3.2.0 side jump (door>wide>sweep). After 30 frames of hands-off flight the jet sinks at 9 m/s; at 190 m/s any >3.6 deg descent; t-dive, t-burn films.
- FINDING C (med): banked/inverted Talon: seat drawn in the rolled cockpit then pulled up through the fuselage (player.js eject clamps pos.y over the jet top, offset closes over fire..fire+0.16); roll 90: Jay hidden behind the jet, then tiny & far; launch camera loses him off the top bar at 0.2-0.27 s (offc 16.7-24 deg). Films t-r180, t-r90b, t-r45. Level: head at 0.81 of the visible half (edge) at 0.22 s.
- FINDING D (low/med): Skylark door panel passes through Jay's neck/chest at the leap (d-sky-012/013); also in v3.2.1 (o-sky-036..038 through his face). Pre-existing, not fixed.
- FINDING E (low): Warden doorOut->orbit start at 2.6 m: head cut off by top bar 0.73-0.93 s (d-war-010..013).
- FINDING F (low/med): skip at 0.3 s mid-launch: rises +21 m for 1.4 s after (apex 631.7 at 1.67 s vs 616 normal), canopy can open while rising (e-spamSp opened at 0.6 s at +25 m/s).
- OK: F spam = skip after ~0.15 s grace; pause/resume fine; death mid-launch: props gone by 6.9 s, ts 1; knock -> quick kick; quit to title: props 0, ts 1.
- scen.mjs (events at times, END state). mp-climb.mjs = mp-test copy with vel.y 10 on the Talon (running).
- Online climb (mp-climb.mjs --only 3,35, Talon vel.y 10): A dead at once (hp 0, st dead), 30/31 (only that one fails; every original check passes).
- d20 for real (d20.mjs from JUMP2-BUILD): passes both runs, lands 3.5 m from the dome.
- Off ejection fine; second Talon has its canopy; d-alb Jay passes close under wing/behind gear (not clear clipping, not reported); 600 m orbit haze = as v3.2.0 (not reported).
- Low: handle shot only 0.28 s and the HUD is still fading over its first ~0.1 s (n-sparrow-000/001).
- CPU spike ~45 ms at ~0.7 s seen in films but not reproducible in prof.mjs (shots between frames): not reported.
## Step 2: report written to docs/dev/reports/JUMP2-CHECK.md
