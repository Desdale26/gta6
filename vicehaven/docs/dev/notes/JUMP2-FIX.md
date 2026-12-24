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
