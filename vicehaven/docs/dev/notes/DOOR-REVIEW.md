# DOOR-REVIEW notes
Base 3dc3b4b; diff against working tree (player.js, humanoid.js, entry.js committed in 14dcb8b/43b2b41).
## Progress
- step 1: read COMMON, PARA briefs. Next: reports, diff.
- step 2: read reports, DOOR-BUILD notes, diffs (scratchpad DOOR-REVIEW/*.diff). Candidates so far:
  a) combat.js:1143-1170 no doorBeat gate: held fire -> Talon/Warden guns (aircraft.js:1281 fireWeapon, aims by the cine camera) and drive-by keep firing during the beat.
  b) entry.js holdDoor/grip -> profileFor Object.assign + door() key string per frame (alloc).
  checked fine: exitVehicle callers (all were bail-outs before), timescale paths, title stop(), mp 'en' receiver (mp-session 1156), plug rig, IK no carry-over.
- step 3: checked death (damage emits before _die -> skip -> leap, dies in air: ok), returnToCity/missions/mp exitVehicle (all bailed before too), phone, pause offline/online, skyAgl init, showOnly restore, splayD folded (humanoid 493). Next: skim para-test door section, then report.
- step 4 DONE: report written to docs/dev/reports/DOOR-REVIEW.md (3 findings: guns/drive-by live during beat; Warden d.wide left after leap; per-frame profileFor/key allocs).
