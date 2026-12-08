# WORLD-FIX notes (running log) — the fixer for the 12 WORLD-REVIEW findings

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/WORLD-FIX/
Review: docs/dev/reports/WORLD-REVIEW.md, notes/WORLD-REVIEW.md (scripts in scratch WORLD-REVIEW/: nav.js, nav2.js, walkup2.mjs, calls.mjs, roads.mjs)
Report goes to docs/dev/reports/WORLD-FIX.md (and is returned).
Other agent (Dec 7): FAIR-FIX2 has carnival*.js / carnival.css modified — do not touch.

## Session 1 (Dec 7) — started on HEAD 785974c
## Findings: status (1 plaza roofs, 2 lighthouse, 3 watchtowers, 4 lantern FS.bays, 5 Mill Lane lights, 6 Crestline palms,
## 7 High draw calls, 8 MX clubhouse spot, 9 spots on things, 10 pallet steps, 11 sunreel glass, 12 gateway awnings)
- [ ] all: verify
### Plan (code read, Dec 8)
- F4 lantern.js:802-806/962: staff car-park bays -> FS.staffBays (FS.bays stays the engine-door x list :605).
- F5 airfield.js:262-264: skip approach lamps where world.onRoad(x, z, 1) (Mill Lane x -1300 width 12).
- F6 outskirts.js:451: palms off the carriageway -> both verges (x -501.5 / -518.5, walls at -500/-520), staggered, clear of
  gates (lot gz +-4..6) and lamps. Crestline width 14 median 0 (citygen.js:25) — not adding a median (lanes/AI change).
- F8 gateway.js:2066 spot -> on the veranda (cb.x0 - 1.4 = -1332.4, -826), deck KERB+0.3 (gateway.js:454).
- F9 vistaverde.js:701 spot out of the fountain basin; haverly.js:1142 corn_maze place off the table (:647); CM lighthouse foot.
- F12 town-kit.js:437 awning canopy gets a SOLID collider (KERB+2.3..2.52).
- F10 gateway.js:1189-1193: real walk steps of empty pallets (6 x 0.43 m) up the west face of the low row.
- F11 sunreel.js: front() stops drawing glass/pilasters in holes; the two panes (bank win, Miller's) become breakable
  meshes in SunreelLife (solid to Jay, a car/sprint breaks them: fx.glass + sound, back after a while).
- F3 fort.js watchtower(): ladder rungs -> a steep steel stair on the compound side up to a parapet gap.
- F2 coralmarina.js:161-183 lighthouse: plinth steps, hollow tower (panels), doorway west, spiral stair (like
  oldpaloma.js buildLighthouse :492), gallery with door + railing below the lantern room.
- F1 oldpaloma.js: townHouse parapets solid (own parapet with gaps), stairs between neighbouring roofs, a stone stair up
  the south end of each row (z 328 face) -> plaza_roofs (east[3]) and 'A roof' (west[3]) walkable.
- F7 measure main vs shadow pass split on High at the worst spots first; then decide (signs batching / shadow casters).
### Done (code, Dec 8) — all node --check OK; fc1.mjs boot: 0 page errors, data checks pass
- F4 lantern.js:802-806 FS.staffBays (+:962); place x now -164.5 (number), engine spot -156.
- F5 airfield.js:261-264 onRoad skip: Mill Lane colliders x-1306..-1294 z-1460..-1440: none.
- F6 outskirts.js:451-460: palms on both verges (-501.4 east from z-355, -518.6 west from z-340, every 30 m, skip gates
  +-6.5 (Voss +-8.5) and cross streets); lane scan: only the dead-end barriers at z+-379.
- F8 gateway.js spot -> (-1332.4, -824.6) veranda (gy 0.45, clear). F9 vistaverde.js spot -> (-91.5, 726) (clear);
  haverly.js:647 table (-1572,-1372) -> (-1572,-1378.4) (it stood on the straw path; place now gy 0.15).
- F12 town-kit.js awning(): canopy collider SOLID (tag 'awning') KERB+2.3..2.52.
- F10 gateway.js buildStacks: 6 pallet steps (3k empty pallets, rise 0.432) x X0-0.85..X0+0.14, z Z0+12.75..18.75.
- F11 sunreel.js front(): holes hold no glass/pilasters/lit panel; fascia collider over holes; pane collider 'glass'
  (col.brk={sunreel,i}) -> world.sunreelGlass; bank/Miller panes + hat stands (with colliders) -> parts; SunreelLife:
  one mesh (prop material), breakPane on vehicle:hitStatic (>1.5 m/s, collider off before the car resolves),
  combat:ray/npcRay, Jay sprinting (>5.6 m/s toward, within 0.6 m); mends after 30 s with Jay >70 m away; reset() mends.
- F3 fort.js watchtower(): parapet gap (z+-0.62) on the compound side (sx = x<CENTER.x ? +1 : -1); 50-degree closed
  steel stair (WNKit.stairs, w 1.2) from x+sx*(2.2+6.59) to the platform edge; rails: beams + ramp colliders from 0.
- F2 coralmarina.js lighthouse: plinth y0 KERB+0.4 (disc collider) + 2 steps west; 5 bands x 16 panels (rAt(k)), door
  panel west (k0, opening 2.3), exit east (k4, yG=top-2.6); spiral treads per band radius; landing; gallery ring
  r gr0..gr0+1.25 with railing; lantern room on top; spot 'foot of the lighthouse' -> (585.4, -1060) on the plinth.
- F1 oldpaloma.js: townHouse(o) own solid parapets (gaps / none per side); roofStair(); plazaRoofs(): roof stairs at the
  back (cx = back +- 1.25) on the lower roof of each pair, access wallStair (noEnd) 16 m along z 328 face from the front
  corner + 2 m landing + parapets (W: x 991.6-993.6, E: 1146.4-1148.4); laundry lines solid (tag 'cloth', SOLID only).
- Running: walkup2.mjs wt-fix.json -> wu1.jsonl (27 targets).
### Walk-ups (real forward key; reviewer's nav.js/nav2.js/walkup2.mjs copied to scratch WORLD-FIX)
- wu1/wu2: all 10 plaza roofs + plaza_roofs + 'A roof' + both front halves OK (W0/W1/E0/E1 needed pad 220: >90 m from
  the stairs); fort towers: 5 by planner, the NE one (-1132,-388, stair moved to its south side: Hangar 2 at x-1164..-1138
  was in the way of a west stair) by a straight real-key walk fc3 (ground -> 8.0 -> far parapet); foot of the lighthouse,
  containers (pallet steps), MX clubhouse, mall court, corn maze, engine house OK. Lighthouse gallery: planner flood
  fails at the narrow gallery door grid, but fc2 real-key walk of the treads: door -> 19.95 gallery OK (11.4 s).
### F7 draw calls (calls2.mjs: renderBufferDirect hook by object; calls4.mjs what-ifs) — High, Lantern FS 1,214:
  main 973 (signs 81, 66 of them >450 m: big signs drawn to 200 x max(w,h)), shadow 251 (cars 7 meshes each ~140,
  humanoids 34). What-ifs: car shadow body-only >25 m -53..-118; signs by min(w,h) -41..-62; chunk fog cull 2.0/density
  (98%) instead of 2.3 (99.5%; chunks to 1.31 x drawDistance on High) -45..-116.
- Applied: world.js:974-979 cull 2.0/density; world.js _farSign SIGN_PX x min(w,h); vehicles.js:884 cast 2/1/0
  (25 m / 70 m); carmodels.js setShadows(1) = paint mesh only. Running calls.mjs (29 spots) -> calls-fix.jsonl.
- calls-fix.jsonl (29 spots x 4 yaws, calls.mjs as the review): High max 980 (Lantern school), 974 fire stn, 971 park,
  956 downtown, 952 fort gate, 927 Crestline; Medium max 848. Every spot under 1,000 (review: High 14 spots over, max 1,217).
- fc4: car through Miller's (breaks at x-963.9, car on to -984 accelerating, no damage); Jay running 4.6 m/s stopped at
  -962.35 (intact), sprinting 7.4 m/s breaks the bank pane; mended after 35 s away; combat:ray breaks it; reset() mends.
  Awning: table under the canopy not standable (overlaps), jump-climb max y 1.23 (no). Stills looked at: plaza stairs both
  rows, roofs, pallets, Crestline verges, Miller before/after, lighthouse out/top/gallery, NE tower stair, far haze.
- fc5 roof bumps (real key): W3 front parapet stop 1009.4, W4 south parapet 327.4, through the gap onto the landing ->
  329.1 (its parapet), E2->E3 stair side wall 1147.5, up that stair onto E3 10.55, E1 north parapet 216.6; laundry 999.64/1140.36.
- Solidity (tools/solidity.mjs, 17 rects: plaza 985,185,1155,335, Crestline both halves, camp, cargo column, Sunreel fronts,
  corn yard, MX, Mill Lane, mall court): 0 ghost 0 invisible. Fort tower rects + lighthouse need a scratch copy
  (solidity-all.mjs: every point reachable, stone/stairs decks): 0/0 (the tool skips walled compounds and the breakwater).
- roads.mjs lane scan: Mill Lane 0, Crestline only the 6 dead-end barriers (was 13 palms + barriers, 5 poles); steps 0.
- fc6 centre-line drives (real keys, 16 m/s): Mill Lane both ways over the old light row, Crestline both ways end to end: 0 hits.
- NEXT: node --check all, smoke, save-test, validate-story, dry-run --dlc, emptiness; report.
- Final checks: node --check all 18 changed js files OK (carnival*/neonstrand are the other agent's); smoke 73/73 (draw
  calls 813 at the High render); save-test all passed; validate-story 0 problems, 1 warning (old m29). dry-run --dlc running
  -> scratch dryrun.txt; then emptiness.
- Observed, not changed (story data): d21 objective 'Clear the roofs on the west side' but roofGroup spawns every group at
  plaza_roofs (the east row, dlc-act3b.js:50-53/222-223).
- dry-run --dlc: 51/51 runs passed (45 jobs), All clear (scratch dryrun.txt). Emptiness whole map: 0 empty, 93 open, 0 plot.
- REPORT WRITTEN: docs/dev/reports/WORLD-FIX.md. All 12 findings fixed. Session done.
