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
- [x] physics tuning: pipe (pop over the lip capped: 10 m/s + 30% of the rest), wall (rim capA, no flying out), mega and kickers
      (no slope over ~0.27: vehicle.js _ground4 samples wheels only STEP 0.42 above the car's middle; steeper = nose dives),
      custom cores (kicker()) 0.6 m under the surface from 3 m into rising segments (profileRamp cores hit a car's nose)
- [x] air control: keys held >0.35 s at the lip are ignored until let go (holdP/holdR); no nose-down rate carried
      at takeoff; nose can't drop over a crest at speed (ground(): 1.5 rad/s cap)
- [x] rampages.js (12 skulls, kill/splat/cars, loan via combat.loan + combat.serialize hook), achievements (8), rep LIMITS.streetScore,
      dailies (street_combo, gravity_medal, rampage), phone rows (Gravity Yard, rampage rumour) + HUSTLE_AT, radio hooks, map glyph 'stuntpark'
- [x] tools/stunts-test.mjs (30 checks; ~80 s)
- [x] funbox (-1200,-745) and scrap jump (z -760, kicker x -1150, cars -1136..-1122, landing -1118); side-on loop camera (camera.js hook)
- [x] solidity on 3 rects over the plot: 0/0 after fixes (pipe cores were turned 90 deg: invisible walls at z -803)
- [x] perf after (stunts-after), smoke x2, save-test, validate-story, dry-run --dlc (under vb!), mp-test --only 3,35 (32/32)
- [x] report docs/dev/reports/STUNTS-BUILD.md
NOTE: dry-run.mjs launches a browser: always through /home/user/gta6-wild/vb.
