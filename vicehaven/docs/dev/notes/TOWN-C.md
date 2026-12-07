# TOWN-C notes (running log) — the dressing jobs

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/TOWN-C/

Jobs (FILL-TOWN.md TOWN-C; WORLD.md "What is left for the builders"):
1. Fort Breakwater interior (js/fort.js, only add)
2. Airport infield and edges (js/airfield.js, js/airside.js)
3. Crestline estate gardens (js/outskirts.js Estates, only inside garden walls)
4. The bay: moving boats east of the seawall
5. emptiness.mjs over the whole map: no empty land except declared open

## Steps
- [x] 0 read COMMON, FILL-TOWN, WORLD 4.0, TOWN-B report; notes started (session 1)
- [x] 1 Fort Breakwater interior (session 1). ALL ADDITIONS in js/fort.js (git diff: insertions only):
      helpers after floodMast() ("the grounds (4.0 fill)": ground/obox/board(SGKit atlas)/jeep/armyLorry/bayShed/hut/
      magazine/tent/bagWall/radioMast/hoop/goal/guardianTank/flagpole), static Fort._grounds(world, data) called at the
      end of Fort.build (data.grounds = [x0,z0,x1,z1,col] painted by the fort map painter before its buildings),
      6 places (fort_range, fort_assault_course, fort_parade, fort_water_tower, fort_memorial, fort_visitors),
      parade flags: world.fortParadeFlags -> one merged mesh in _buildAnimated, _waveParade() when d < 520.
      Layout (kept clear: roads, strip, taxiways, helipads, motor pool, soldiers' routes in Fort._posts):
        perimeter dirt track 6 m inside all walls (east side skips z -30..30);
        rifle range x -1490..-1434: firing point z 94..109 (canopy, 8 lanes), banks z 0/-100/-200, butts z -310..-290.8,
          range office cabin (-1478..-1466, 111..119), red flag; range stores yard x -1490..-1434 z -390..-312 (radar in it);
        fuel point bund x -1474..-1450 z 126..210, pump house cabin, bowser (-1442,182); generator house x -1490..-1446 z 220..274;
        crash rescue shed x -1488..-1458 z 334..358 (2 red tenders), fire rig pad z 362..392, windsock (-1440,376);
        assault course: lanes x -1364..-1352 / -1328..-1318 z -88..234 (loop), START/FINISH z 222, A-frame z 7..20,
          scramble tower z -7..13 (lane E), instructors' platform x -1346..-1334 z 100..108 (+ stairs); gravel path x -1377..-1371;
        reviewing stand x -1298..-1268 z 61..72.6 (5 tiers of 0.4 m, roof 4.4); 6 waving flags x -1177 z +-24/38/52;
        gym hut x -1298..-1266 z 80..114; court + 5-a-side x -1295..-1265 z 126..208; canteen z 214..232;
        cookhouse x -1238..-1202 z 76..110 + yard z 110..148; workshop bayShed x -1176..-1140 z 98..144 + wash x -1182..-1166 z 70..92;
        guardroom x -1170..-1148 z 32..50; MP post z -40..-14; post room x -1302..-1282 z -90..-70 (+ forecourt);
        magazines x -1370/-1346/-1322 (+16) z 266..290; block D x -1368..-1312 z 302..318 + walkway y 3.5 + stair (-1309, 320..327);
        field camp x -1370..-1304 z 330..392; QM stores x -1294..-1266 z 262..292; container yards; MT park z 354..392;
        medical x -1238..-1206 z -160..-128; courts z -206..-176; signals hut + radio mast (-1170,-176); WATER TOWER (-1148,-230)
          climbable (WN.waterTower stair: true, foot ~(-1153,-220)); officers' mess x -1236..-1204 z -240..-214; lawns;
        jeep park x -1244..-1196 z -282..-248; hangar 2 x -1164..-1138 z -390..-356 + heli fuel + windsock; MT sheds x -1242..-1196 z -392..-372;
        field training x -1372..-1274 z -282..-234; barracks square + yards; sports field (tartan + pitch) x -1370..-1264 z -390..-304;
        OUTSIDE (no alarm): visitors' car park x -1117..-1093 z 24..70 (+ x -1093..-1062 z 11..48), museum (walk-in cabin
          x -1116..-1100 z 80..102, heli/gun/jeep exhibits), memorial garden x -1118..-1092 z -190..-22 (tank on plinth (-1099,-60)),
          welcome sign + flags + bus stop x -1093..-1062 z -48..-12.
      Emptiness: fort region 0 empty cells with 3 grid alignments (was 259 + outskirts 2).
      Stills looked at (f_*.png, gate/museum/memorial). TODO: solidity (small rects), night stills, draw calls, play-test stair.
- [x] 1b Fort verified: solidity via scratch sol2.mjs (= tools/solidity.mjs but plain ground y<0.05 inside the rect also seeds
      "reach": the stock tool only floods from 'road'-tagged ground, and groundHeight gives no collider on the fort's asphalt, so
      it tested NOTHING inside the fort) on 9 rects (fort in 8 + outside strip): 0 ghost, 0 invisible. Fixed on the way:
      fort.js solid() always starts colliders at y<=0 -> raised roofs/lintels/canopies now SouthKit.air(); the ORIGINAL fuel
      tanks (box collider inside a r6 cylinder) and camo-net poles got matching colliders (additions in _grounds).
      Play-tested with keys (walk.mjs; NOFORT=1 switches the alarm off): water tower stair to the catwalk y 22, block D walkway
      y 3.5, reviewing stand top tier y 2.0, A-frame 2.4, scramble tower 3.2, platform 1.6, museum, range office, workshop,
      hangar, MT shed, crash shed all walked in.
- [x] 2 Airport infield + edges (session 1): js/airfield.js additions only: Airfield._infield(world, layout, data) called at the
      end of build (data.grounds for the map painter, before its buildings), radar2 antenna (world.airfieldRadar2, rotates
      in update), 5 places (airport_fire_station, _fuel_farm, _cargo, _handling, _viewing). Uses VH.GroundsKit (exported
      from fort.js: the fort's helpers at ground level y 0).
      West infield: service road z -1336..-1328 x -1026..-742 (+ link x -972..-960 to the taxiway's SW corner);
        fire station bayShed x -1022..-976 z -1318..-1294 (3 red tenders), crew hut, drill tower = WN.stairFrame(-985,-1272,12)
        + block, training rig pad x -1024..-994 z -1262..-1206, yard x -994..-960 z -1264..-1222; radar (-983,-1213) y 14.8;
        fuel farm bund x -956..-870 z -1300..-1226 (4 drums r8 h10), pump house, 2 bowsers + gantry z -1222..-1206;
        handling base pave x -856..-748 z -1328..-1200 (bayShed 5 bays, office, carts, ULDs, tugs, catering lorries).
      Cargo: transit bayShed x -740..-680 z -1254..-1212, warehouse x -678..-566, ULD rows; flight kitchen x -556..-476
        z -1246..-1210 (pave to -1266 at x -560..-520), security hut + jeeps. Tower: ops hut x -76..-52, lawn, staff car park
        x -30..30 z -1246..-1198 (shells). North: perimeter road z -1506..-1498 x -1027..342, distance boards 1-4,
        PAPI x -690, glide slope (-640,-1492), met station (-150,-1492). Runway strip declared open (2 rects).
        Water rescue pad x 268..342 z -1406..-1358. Viewing area x 347..377: car park z -1414..-1354, deck y 2.6
        x 349..373 z -1350..-1334 (stairs at x 352/370 from z -1326.5), snack van, lawns + path z -1508..-1130.
        Landside: pick-up car park x -116..-18 z -1170..-1124, lawns + beds, bus stop (17,-1104).
      Emptiness: airport region 0 empty with 3 alignments (was 232+2). TODO: stills, solidity, walk tests.
- [x] 2b Airport verified + fixes: sol2 on 12 rects: only kit/old ghosts -> fixed: stairFrame corner posts (drill tower,
      water tower) get colliders to the ground; the 3.0 welcome-sign posts (26,-1150) colliders; havoc-air.js's fire station
      lockers had none (+1 line in havoc-air.js _buildStation). My station renamed WEST FIRE STATION (havoc-air.js already has
      the airport fire station on the GA apron, x 288..326 z -1262..-1226), place id airport_west_fire_station.
      hut(..., walk=true) = TownKit.cabin walk-in room + desk + bench: fort guardroom, MP post, post room, canteen, signals,
      oil store, generator house; airport crew block, pump house, GSE office, security, ops, rescue hut. All walked into
      with keys (hutwalk.json), plus drill tower to y 12 and the viewing deck y 2.6, fire/GSE/transit sheds.
- [x] 3 Crestline gardens (session 1): js/outskirts.js additions only: "gardens" section after mansion(): wireFence,
      tennisCourt, fountain, parterre, topiary, statue(4 kinds), statueWalk, pergola(+summerhouse), summerhouse (walk-in,
      8 posts, rails, open side), putting, hedgeMaze (9x9 cells of 2 m, random perfect maze per lot, open 2x2 middle with a
      statue), poolside (loungers + parasols on the pool's far side), gardens(world, L, g) (own RNG per lot
      'crestline-gardens-x0,z0': the estates' rng untouched), gardenFountains (all garden fountain water = ONE mesh).
      Zones per lot: front lawns either side of the drive between the palm line (x = centre +-12) and the gate wall,
      side gardens beside the house (far wall to the palm line), pool far side; Voss keeps out of its helipad and
      fountain court. Hooked: buildEstates sets L.gardens {index, fountains, out: layout.estateGardens}; mansion() calls
      gardens() at its end; a MapPainter paints layout.estateGardens. fort.js GROUNDS += courtGreen.
      Emptiness crestline: 0 empty with 3 alignments (was 110). Stills c_*.png looked at.
- [x] 3b Crestline solidity (sol2, 8 rects): ghosts were the ORIGINAL garden lanterns (gardenLamp: no collider -> added one
      line), my fountain bowls (disc collider added) and putting flags (collider). TODO rerun.
- [x] 4 The bay (session 1): NEW js/bay.js (VH.BayBoats, registered as district builder 'bayboats' with build(){} and System;
      index.html tag after palomacove.js). 13 boats (ferry, 4 yachts, 2 motor yachts, 2 fishing boats, 4 jet-skis) on
      ellipse/figure-8 loops (BOATS table, centres/radii), each = 1 merged vertex-colour mesh + 1 unlit nav-light mesh;
      hidden + not moved when the camera is > 1100 m + radius from its loop centre (keeps time). Meshes named 'boat-*'
      (emptiness/solidity skip them). Loops clear of bridges z -288/790/1784 (x<780/600), marina piers (x<560), cove jetty
      (z 1548, x<1078) and shores. Stills boat_*.png looked at.
- [x] 5 Whole map: tools/emptiness.mjs -> 0 empty, 0 plot, 93 open (base 605 empty). Crestline solidity rerun 0/0.
      Garden walks with keys (gwalk.mjs): a hedge maze solved (BFS on ray-tested cells) and walked to the middle (19 cells),
      a pergola walked through into its summerhouse (y 0.3), a tennis court entered by its gate. Pergola bench moved off
      the walk (it blocked it).
      Draw calls (calls.mjs after vs base = HEAD copies of my files in scratch base/): fort gate 552/428, fort road N
      804/706, S 766/675, memorial 419/335; Airport Rd 495/454 & 459/444; Seawall Dr viewing 922/830; Grand Ave N 493/454;
      Crestline Dr 1170/1126, 1062/1036, cross st 1015/959 (city already >1000 there); boardwalk 716/701; marina 536/528.
      Cuts made: dressing boards culled beyond 380 m (world.dressingBoards, BayBoats.update), garden courts on the
      markings surface (courtM/courtGreenM), prop instead of wood/propMatte in the gardens.
      Night stills n_*.png looked at. Viewing area got 4 street lights.
      Docs: README paragraph after Fort Breakwater + bay.js in the file list; WORLD.md "Done since (TOWN-C)"; file headers.
      validate-story: 0 problems (m29 warning only). Smoke test running (smoke.log in scratch).
      Story places checked: 'airport_fire_station' is havoc-air's (mine is airport_west_fire_station); fort_breakwater
      (-1300,0) is on the untouched parade; voss_* spots kept clear (helipad/fountain keep-outs, pool spot house side).
- [x] 6 Final checks (session 2, after the 5-hour cut; lead committed fea53dc; machine rebooted, idle):
      session 1 left: smoke.log 73/73 "all checks passed" (finished 18:43, file headers edited 18:41 so rerun);
      dryrun.log (18:58): d01/d02 ok, d03/d04 HANG, d05 "Target closed" (likely memory pressure then) -> rerun.
      node --check on fort/airfield/outskirts/bay/havoc-air: ok. Smoke rerun (idle machine): 73/73 "all checks passed", 962 calls.
      save-test: all save checks passed (26 ok, EXIT 0). validate-story: 0 problems (m29 warning only).
      dry-run --dlc (idle): 51/51 runs passed (45 jobs) in 354 s, "All clear" -> session 1's d03/d04/d05 misses were load.
- [x] 7 Report written: docs/dev/reports/TOWN-C.md. DONE.
