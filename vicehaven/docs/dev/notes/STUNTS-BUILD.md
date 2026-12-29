# STUNTS-BUILD notes (worktree /home/user/gta6-wild/stunts/vicehaven, branch wild/stunts)

## Plan (files)
- js/streetscore.js   VH.StreetScore (WORLD_SYSTEMS): chained points while driving, HUD meter, PBs, cash/Rep, events
- js/stuntphys.js     VH.StuntPhys: air control (barrel rolls, flips), crash landings, two wheels; surface riding (loop, half-pipe, wall ride)
- js/rampages.js      VH.Rampages (WORLD_SYSTEMS): 12 skulls, timed gang challenges
- js/districts/stuntpark.js  Gravity Yard stunt park on Gateway Park block f_gateway_24 (-1294,-863..-1057,-667; was arch 'trade', 7 lots)
  data/districts.js: the cell became { plot: 'gravity_yard' } + a landmark entry (kind 'stuntpark', major).
  District system = game.districtSystems.stuntpark (GravityYard), saveKey 'gravityYard'.
- tools/stunts-test.mjs
- perf: tools/perf.mjs gained spot 'stuntpark' (-1175,-870 Freight Road)

## Layout (stuntpark.js consts)
- gate x -1082..-1066 on Freight Road, start arch z -849 (drive through southwards: 2-min session)
- kicker lane z -846 heading east: Starter -1272, Side ramp -1236 (0.6 m, left wheels), Twister -1200, Table -1130
- loop origin (-1268,-812) yaw 0 (+z), R 6.5, sidestep SH 7.5 (exit lane x -1260.5)
- half-pipe origin (-1212,-832) along +z, L 58, flat +-4, r 5.5, vert 1 (lip 6.5), decks 3 m, stairs at the south end
- wall of death centre (-1150,-806), Rp 15, rb 4.5, vert 2.5; enter east side (x -1135) heading south, exit west heading north
- Colossus: x -1282 heading east at z -690, w 12, kicker to 10.8 m at u 54, landing u 72 (9.4 m) to 175
- office x -1106..-1092 z -859..-852 (board interactable 'gravityBoard'); stand on containers x -1104..-1062 z -735..-732
- fixed spots: drifter, vireo, gravelrat at z -828 x -1086/-1080/-1074

## Steps
- [x] baseline perf (stunts-before, in docs/dev/perf)
- [x] snapshot re-checked: all files node --check, boots, no errors
- [x] stuntpark.js built, park visible, loop ride works (23 m/s + W: full loop, LOOP THE LOOP 2,500)
- [ ] physics tuning: pipe, wall, mega, two wheels (fixed: WN.solid makes boxes from the ground: the loop beam was a wall)
- [ ] rampages.js, achievements, rep, dailies, phone, map glyphs, radio
- [ ] stunts-test.mjs, perf after, smoke, save-test, validate-story, dry-run, mp-test 3,35
