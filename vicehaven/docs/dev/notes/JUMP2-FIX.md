# JUMP2-FIX notes (fixer after JUMP2-CHECK and JUMP2-REVIEW; PARA.md point 13)

Base f7592e5 + JUMP2-BUILD's uncommitted diff. Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/JUMP2-FIX/

## Findings to handle
CHECK: A climb kills Jay (high); B dive >12 m/s no seat (high); C banked/inverted clips (med); D Skylark door through neck (med);
E skip rises 21 m (low); F Warden cam 2.6 m (low); G hand close-up 0.28 s / HUD fading (low).
REVIEW: R1 launch spring unstable <54 fps (high); R2 orbit a1 wrap snap (med); R3 = E.

## Done
- (step 0) Read COMMON, PARA (12, 13, keys, running alongside), JUMP2-BUILD/CHECK/REVIEW reports + notes; player.js diff.
- (step 1) A/B/C/R1/R2/E code done:
  - player.js eject(): launch axis ej.A = jet's up (q); no clamp, pos = cockpit seat + A*0.07 - 1 (feet), prevPos as the jet's; ej.off gone.
    _skyStep launch vel = (vx f, vy(1-k), vz f) + A*vy0*(1-k). _ejectKick early (skip/knock): rocket push along A cut to 2, vel.y <= 2.
    _ejectVisual: seat holds the jet's attitude until fire+0.1, upright by T-0.06; drawn offset removed.
  - vehicles.js _ejecting(): resolvePlayer/roofHeight skip ej.v while riding and 2 s after the kick (A).
  - skycine.js doorBeat: seat branch first: top = agl + vy*(fire+rise/2) + up.y*14; top<8 -> plain bail; else eject; film if mode!=off && agl>=45 && top>=45 && !courseBlocked(0.8) (B).
    _start eject: O/F from yaw; lp0, lA, lS (square to A, above the jet on a steep bank), lF = A x S. _launchSprings exact critically damped step along lA with 0.03 s lead (R1). _launchPos replaces _launchY (C). orbit a1L unwrap (R2).
  - Films (scratch shots t-climb/t-r90/t-r180/t-dive sheets): all eject cleanly, seat out along the cockpit's up, Jay <= 10.6 deg off centre, camera 6.3-7.8 m, ts step 0.039-0.042.
- Test note: film.mjs SETUP now sets g.timeScale = 1 (a stopped film left 0.39 when pre is short).
## Next: G (handle shot / HUD), D (Skylark door), F (Warden), skip test (E), fps test of the spring (R1), R2 test; para-test additions; full checks.
- (step 2) G/D/F + found-on-the-way, all filmed (scratch shots d-sky, d-sky2, d-war, d-sp, d-sp20, d-alb):
  - G: player.js DOOR_BEAT.full grip 0.02 let 0.32 open [0, 0.34]; door curve ease-out (moves from frame 0); skycine DOOR_SETS full set 2 'mid' -> 'open1' (both handle shots ~0.33 s); css/hud.css body.skycine .hud > * transition none (HUD gone on the cut).
  - D: entry.js skylark profile bail 1.57 (door level under the wing, as the Warden's 'bail'); player.js DOOR_TIP 0.4 for a gull door left over the doorway (db.tip, skyDoor.tip), crouch tips 0.25+tip; skydive.js this.tip added to movePitch, out by tau 0.3; no 0.35 up-arc under such a door. doorclr.mjs: head joint >= 0.23 below the panel (crown 0.2 above the joint) all through; was -0.01.
  - F: skycine doorOut (2.2-0.35e)*k + 0.55 out, +0.35 ahead (3.2-3.6 m, Albatross 4.8); its look moves from the doorway to his chest (pelvis-head joints) with db.out (1 once he is out). Warden head ndc <= 0.28 (was 0.75-0.79), dist 3.24-3.35.
  - Found: Sparrow/Warden orbit start dropped 0.48 m (rotor cap rceil-0.6 vs doorOut's ceil) -> doorOut capped at rceil-0.6 too; orbit cap now softMin (skycine top) + o.capD taken out over k 0..0.15 (no kink when it engages). Warden/Sparrow camera acc <= 1.6 per frame now.
  - Pre-existing, left: Albatross orbit pulled in by _clearOfAircraft for ~5 frames at ~1.0 s (engine/wing sweeping past in the planner's uncounted first 3 samples); CHECK's own d-alb film shows the same (15.7, 11.4 m/s blips).
## Next: tests (skip rise E, spring at 45/50 fps R1, view turned 180 in orbit R2), para-test additions, full checks, final films Talon + Sparrow.
- (step 3) Tests added: para-test (bailFrom(type,h,speed,key,att) sets pitch/roll/vy before the key; LOG offc/jup/aimErr; launchSum):
  Talon climbing 12 / pulled up 25 / diving 30 (seat + film, unhurt, out 6 m+); banked 90 / upside down / banked 45 climbing
  (out 10 m+ along its up, back <= 0.05, off <= 15, never inside); low 40 m sinking (no film, seat); skip rise <= 3 m;
  launch aim at 45 fps / 60 dropping 1 in 4 / 50 dropping 1 in 3 (aim <= 2.5 m, off <= 18); Sparrow orbit with the view
  swung 270 deg (no jump). mp-test 35: online climbing Talon (unhurt, kicked free). para1.log running.
- (step 4) Found by para-test: Short Sparrow orbit took the short way (127 deg) after the doorOut moves: planner short-way penalty 6 -> 12
  (a long way with one uncertain sample beats it; one in-aircraft sample (2) still does not). Films s-sp/s-sp2: 226 deg, no pull.
  para-test 92/92 (para2.log); mp-test --only 3,35 32/32 (mp1.log). node --check all touched files ok.
## Next: smoke, save-test, dry-run --dlc, validate-story; final dense films Talon + Sparrow; report.
- (step 5, final) smoke 73/73 (774 draw calls), save-test pass, validate-story 0 problems, dry-run --dlc 51/51, d20 played for real
  (lands 3.5 m from the dome, unhurt, step passes). Final dense films (every 1/15 s): F-talon (level), F-talonC (climbing 9 m/s,
  banked 24), F-sparrow; looked at in order. Report written: docs/dev/reports/JUMP2-FIX.md. Done.
