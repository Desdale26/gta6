# PARA-RECHECK notes (second play-test after PARA-FIX; read-only)

## Status
- Step 0 (started Dec 22 UTC): read COMMON.md, PARA.md. Reading PARA-CHECK/PARA-FIX reports next.

## Plan
1. Read PARA-CHECK + PARA-FIX reports and notes, git show 460dd6c summary.
2. Re-test PARA-CHECK's 10 findings with its scripts t1-t9 (scratchpad PARA-CHECK/).
3. Hunt for regressions listed in PARA.md's PARA-RECHECK key.
4. Shoot both cinematics 20+ stills, Sparrow + Skylark, day + night.
5. Run smoke, save-test, dry-run --dlc, para-test.
6. Report to docs/dev/reports/PARA-RECHECK.md.
- Step 1 (17:28): read PARA-CHECK/PARA-FIX reports+notes. Scratch: scratchpad/PARA-RECHECK/ (lib.mjs = PARA-CHECK's with my
  SHOTS_DIR; run.sh = PARA-FIX's busy-wait runner; t1-t9 copied from PARA-CHECK unchanged). chain1.sh started: t1 t2 t7 t6 t5 t4
  (logs t*.log). Code map: player.js 246-265 handsOff, 289 aim gate, 423-425 _canopyClear call, 491 openParachute, 512
  _openChute, 528 _closeChute, 576 skyFree, 588 _canopyClear, 634 _skyStep (654 chuteOpener), 953 knock -> 978 _skyKnock,
  987 _knockStep (1023 fall damage); skycine.js 193 _onChute cool-downs (212), 292 tick, 404 _end, 436 skip; aircraft.js
  1655 heli _step (1661 _abandoned, 1682 _adrift), 1739 _abandoned (only with p.parachute and him within 9 m);
  vehicles.js 738 exit >4 m up = _jumpOut (openParachute: quick canopy under 40 m) -> low hover exits drift the heli too.
  PoliceHeli is its own class (police.js) - not touched by the drift.
