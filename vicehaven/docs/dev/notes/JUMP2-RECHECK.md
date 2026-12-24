# JUMP2-RECHECK notes (independent play-test of 88c4d40, read-only)

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/JUMP2-RECHECK/
Tools there: film2.mjs (SCN json; any dt pattern: number | array | 'jitter' | 'spike'; drives VH.game._update(dt) as main.js _frame does;
stills every 1/15 s real via the real renderer.render, no extra camera update; logs/NAME.json per frame), tab.mjs (per-frame table),
cmp.mjs (vs 60 Hz ref + reference-free wobble; T0/T1 env), sheet.sh / sheet2.sh (contact sheets).

## WHERE YOU ARE
- DONE. Report: docs/dev/reports/JUMP2-RECHECK.md + .json (4 findings, all low / low-medium).

## Done
- Step 1: Talon level (tl60), climb 5/8/12/20, pitch 15/30/45, dive -12/-20/-40 at 85 and 190 m/s: all eject, hp 100, ts step max 0.039/frame
  (rate 2.33/s), control 3.52 s, camera never in the jet. Sheets looked at (tl60, tp45, tf40, tr90, tr180).
- Step 2: REVIEW 1 at dt 1/45, 1/30, 1/50, 16.7x3+33.3, 20/20/40, jitter 12-40 ms (2 seeds), 100 ms spikes: vs 60 Hz ref only a phase
  offset; wobble (frame off the dt-weighted line of its neighbours) <= 0.1 m / 0.85 deg after 0.3 s. REVIEW 1 is fixed.
- FINDING 1 (low-med): roll 90 Talon: launch->orbit handover pops 0.47 m and 3.6 deg in one frame (tr90 t=0.767):
  skycine.js:893 clamps e0 to asin(0.95) while the launch shot sat at y/r 0.967 (camera above the jet in a steep bank).
- Seen, not a problem: aim reverses within 1-2 frames as the rocket fires (0.13-0.17 s), following Jay's real velocity kick.

- Step 3 (run3/run-react): skip K 0.1 (ignored, grace) / 0.3 / 0.45 fine; Space spam fine (opens only after kick, falling);
  F spam = skip; Off = instant eject; Short 2.55 s; wanted/hurt quick 2.25 s; sea/city/night fine; roll -90/75 fine.
  Low: Talon 20 m: seat + auto canopy, lands on roof OK; 9 m: over the side. 44-49 m with no key press dies (as v3.2.0 would without
  a press). With a responsive player (Space 0.3 s after control): new Talon 49 m hp 74, Sparrow 100, Skylark 40 m/s DEAD (drifted
  onto a 30 m roof while canopy inflating; geometry), v3.2.0 Talon 85, Sparrow 93, Skylark 93.
- FINDING 2 (low-med): Off mode (or a no-film low ejection) Talon at 49 m: Space at 0.57 s is swallowed while riding the seat
  (player.js:994-995 inp.discard('parachute') during ej ride) -> he dies (rT47o) where v3.2.0 opened at once and survived (oT47o).
- FINDING 3 (low, known/left by FIX): Albatross 60 m/s Full: camera rel speed 2 -> 35 m/s in one frame at 1.033 (pulled in 4.8 -> 2.8 m
  over 5 frames by _airPull's exponential ease, skycine.js apply ~1567), aim flick 244 deg/s one frame at 1.133; wing root + gear
  sweep right past the camera (dAlF-015..017).
- Step 4: door aircraft Full/Short x hover/moving x day/night (run4): leave 0.8 s at ts 1 (Short 0.43), control 3.57 / 2.3, never
  in the aircraft; sheets dSpFh, dSkF, dWaFh, dAlF looked at.

- Step 5: REVIEW 2: mouse 180/360/-360 deg and stick +-1 for 1-2 s mid-orbit (Sparrow, Talon, Talon+jitter): no snaps; worst
  one-frame aim kink 2 deg at the instant the input stops (input-driven). Door at dt 1/30, 1/45, 16.7x3+33.3, jitter: smooth.
- FINDING 1 also at roll -90 (trm90): same 0.47 m pop. Not at roll 75 (y/r 0.913).
- Hitch at F (hitch*.mjs, real render, programs counted): the props/doors compile beforehand (no new program from them); first-F
  frames of 230-320 ms were world materials 500-1500 m away seen for the first time (terminal carousels, midway signs, arcade neon)
  as the shot turns toward the city: not jump-specific.
- Online: mp-bank.mjs (mp-test copy + 5 Talon cases: climb+bank 45, bank 90, inverted, pitch 45 climb 40, 180 m/s dive 30)
  --only 3,35: 37/37.

- Step 6: para-test 92/92; v3.2.0 films (oTl, oSp, oSk, oAl, oWa, +1/30 and jitter): ts rate 3.28/s, aim up to 850 deg/s, Sparrow
  and Warden camera in the aircraft 58 frames; new ts 2.33/s, aim ~185, 0 frames. Skylark both doors: head joint >= 0.14 m from the
  panel box after it opens (kL*, kR*; frames look clean). Sparrow wanted / Warden hurt: quick, control 2.03 s. d20 x2 passes.
- FINDING 4 (low-med): low door jump near buildings: Skylark 40 m/s 49/55 m heading +z: dies on a 30 m roof even with Space at
  control (rK47, rK55, rK47r0); v3.2.0 oK47 hp 93; other headings fine. Film holds keys to 1.73 s (v3.2.0 1.40), 45 m check at F.

## Next (none: finished)
- (old) Look at run3 sheets; door aircraft (Sparrow, Skylark, Warden, Albatross) Full/Short hover/moving day/night, + uneven dt door;
  REVIEW 2 swing (mouse/stick) during orbit; online mp-test 3,35 + mp-climb; para-test; d20; v3.2.0 films; hitch at F.
