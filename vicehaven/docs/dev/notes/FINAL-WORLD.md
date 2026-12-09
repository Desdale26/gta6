# FINAL-WORLD notes (running log) — reviewer re-checking the 12 WORLD-FIX fixes (read-only apart from notes + scratch)

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/FINAL-WORLD/
Report goes to docs/dev/reports/FINAL-WORLD.md (and is returned). HEAD 04f9a7f (fix commit 0edcda1; old build = 0edcda1~1).

## Session 1 (Dec 8)
- [x] read COMMON, FINAL, WORLD-FIX + WORLD-REVIEW reports and notes
- [ ] 1 each of the 12 fixes (own real-key walks/drives)
- [ ] 2 what they could have broken (fog cull/sign far vs old build; car shadows 25 m; sunreel panes; oldpaloma stairs + d21; solidity rects)
- [ ] 3 draw calls High/Medium busiest views; emptiness once

### Tools (scratch FINAL-WORLD/): lib.mjs (boot + in-page W.walk real-key waypoint walker, W.cols collider query, W.drive), w1.mjs ...
  (run with SHOTS_DIR=<scratch>/FINAL-WORLD/shots: lib sets it too late; boot 20 s; game boots at night -> setTime(13) for stills)
### Step 1 results
- w1 places: lantern_fire_station x -164.5 z -523.8 (number); engine-house spot -156,-505; no NaN place anywhere (all P.map x numeric).
- w1 Plaza Paloma real-key walks: WEST square -> south stair (1009.2->994.2, z 328.7) -> landing -> roof4 8.75 -> roof3 11.35 ->
  'A roof' (1000,276) 11.35 -> roof2 9.15 -> roof1 10.35 -> roof0 8.55 OK; EAST -> roof4 9.35 -> roof3 10.55 -> plaza_roofs (1140,285)
  10.55 -> roof2 8.95 -> roof1 11.15 -> roof0 9.75 OK. All 10 roofs + both places reached, 0 page errors.

## Session 2 (Dec 9, HEAD 36ad00d/c588e34; no world code changed since 0edcda1)
- w2 re-run (0 page errors): fort towers ALL 6 walked ground -> y 8.0 on top (NE -1132,-388 from the south); +24 gate tower has sandbags
  (-1135.6,23.2 / -1134.4,21) by its stair foot but walk passed. Pallets: -913.35,-999.7 -> y 2.74 container top at -911.66,-993.6 OK.
  Spots walked: MX veranda -1332.3,-824.6 y 0.45 OK; Verde Mall -91.25,726 y 0.15 OK (no colliders); corn maze place -1572.2,-1371.3 y 0.15
  OK (table now -1572,-1378.4 off the path); LH foot 585.35,-1060 y 0.55 OK. Awnings k0-3 (x -1366.5+11k): walked under to z -733.3 OK;
  table jump try maxY 1.23, never on top (end z -733.7, need to check if it went round/through the table).
  Lighthouse from 575.7,-1060 STUCK at start (walker didn't move: start in water/breakwater?) -> w3/w3b retry.
- w3b: the first LH walk was blocked by a 'building' collider 579,-1060 hx3 hz1.9 y0-2.75 (a hut on the breakwater, 576-582) in front of
  the door; breakwater stone z -1064..-1056 so 2.1 m gaps each side. w3: round the hut via z -1062.9 -> door 588.0,-1060.2 -> 90/90 spiral
  waypoints, y 0.55 -> 19.95 gallery (10 s game time) -> round the gallery to the west side OK; railing stops Jay at 586.39 (r 3.6). 0 errors.
- Shots looked at: w3b_breakwater (hut 576-582 straddles the breakwater walk, door visible behind), w3_lh_gallery_view (Jay on gallery
  looking west over the breakwater + marina: fine), w2_lh_out, w2_camp (awnings + tables + vans fine).
- Awning canopy collider (town-kit.js:439) y 2.45-2.67 SOLID: vehicles collideStatic uses v.height (vehicles.js:236-243) so tall vans
  now meet canopies (correct). Camp awnings gateway.js:468 (canopy x ax+-2.1, z -732.9..-730.3), table gateway.js:469 (bench collider
  top 0.93, hx .92 hz .86 at z -731.4), van collider z -736.0..-734.0. TODO: per-tick trace of the table jump (pushed through to z -733.7?).
- w4 FS: place lantern_fire_station -164.5,-523.8 (only story user is itself); engine-house spot -156,-505 (clear, no colliders). Walked
  from Lamplighter St (-144,-530, road) -> place (3.2 s) -> into the engine house -> spot y 0.15 OK. (car type ids: vireo, halcyon, cab...;
  not 'sedan'.) Drives running (w4 with FS disabled).
- w4 drives (vireo, entered with F, real W/S/A/D, 14-16 m/s; 'vehicle:impact' other=null = static): Mill Lane x-1303 S->N -1690..-454
  FULL, x-1297 N->S -450..-1686 FULL; Crestline x-513.5 S->N FULL 0 hits, x-506.5 N->S FULL. The other 4 runs stopped in crashes with AI
  traffic (every impact was car-car). ZERO static impacts on any of the 8 runs => no posts/palms in either lane. 0 page errors.
- Worktree of the old build made: scratch FINAL-WORLD/old (785974c = 0edcda1~1). Fog: density = 1.75/drawDistance*(1+2.4*weather.fog)
  (environment.js:291,325); FogExp2 98.2% at 2.0/d (new cull, world.js:979) vs 99.5% at 2.3/d. w5.mjs written (sunreel + awning trace).
- w5 (0 errors): panes = bank i0 x-963 z271-283 (1 col), Miller's i1 z313-327 (pane + 4 hat-stand cols). Running Jay stopped at -962.35,
  sprint broke the bank pane, walked in to -968.25. d04 (dlc-act1a.js:956-1000) ramp jump with real keys (drifter, -860,320 west, held
  18/24/28/32/33 m/s): crossed x-962 at y 0.22-0.96 (roof <=2.26, fascia from 3.75), Miller's broke every time, car on to -976, health 1000.
  Places: stage_nine 212 m, western set 230 m from Miller's -> pane mends between takes (t>30 & >70 m) as the take-two line wants.
  SHOTS via combat.trace + the same 'combat:ray' event: from the street normal/30/45 deg BREAK; 55 deg (hit t 22.05) and 65 deg do NOT
  (bullet stops on the 0.85 m-thick glass collider, sunreel.js:174 cx0..cx1, while _ray (:899-911) needs t_pane <= dist+0.5); from behind
  (-968) normal and 30 deg do NOT break. -> LOW finding (bulletproof at oblique angles / from behind).
  Awning trace (0.05 s ticks): max step 0.23 m (no pop); Jay climbs onto the table CROUCHED (player.js:489 fitsCrouched; 0.93+1.2=2.13
  < canopy 2.45) and jumps cap at 1.23 -> consistent (WORLD-FIX's "jump-climbing onto it fails" is not literally true). TODO shot of it.
  MEND test: pane mended with a car parked across it (Jay 82 m away, 32 s) -> my F entry missed the car (placement) -> redo in w6.
  No sunreel key in saves (state resets; fine). TODO: Jay at a saved spot inside an intact pane (pushed out?).
- w6 (0 errors): MEND: Miller's pane mended (Jay 82 m off, 32 s) with a vireo parked across it (-963,320 facing west); walking to its
  door (-962.16,321.59) and pressing F does NOT get Jay in (door is behind the re-solid pane). Recoverable by sprinting/shooting the pane
  again -> LOW finding (mend ignores vehicles: sunreel.js update() ~:916-919).
  INPANE: Jay placed inside the intact bank pane -> pushed to -963.8 (inside); walk out blocked (sprint breaks it) -> fine, no finding.
  TABLE: Jay ends crouched on the camp table (crouch 1, h 1.2, canStand false); shot w6_table_crouch: head under the canopy -> fine.
  PALOMA ground: new stair + stepped walls occupy z 327.9-329.75 of the pavement south of each end house (W x 992.6-1010, E 1130-1147.4);
  no road, no interactable, no place/spot, no parked-car spot within 3-4 m; ground south of 329.9 is kerb/pavement with no colliders
  (pavement still open). Shots w6_paloma_e_stair (fine). BLOCKED: plaza_roofs (1140,285,y10.55) and spot 'A roof on Plaza Paloma'
  (1000,276,y11.35) both stand inside the now-solid washing line 'cloth' (oldpaloma.js:686, lx=(x0+x1)/2 = the places' x) -> LOW finding.
  d21 places: plaza_cafe 994,189.2; paloma_plaza 1070,236; bell_tower 1085,17.15,334; plaza_roofs 1140,10.55,285; old_lanes 1030.5,399;
  paloma_harbour 797,770. Gunman spawned at 1142.3,10.55,286.1 (east row) before my fake run broke (run.groups must be a Map).
  d21 text: roofs_a 'Clear the roofs on the west side' (dlc-act3b.js:223), roofs_b 'east side' (:255), roofs_c 'Over the market' (:262)
  ALL spawn at plaza_roofs (:50-53, :193/197) = one east-row roof -> MEDIUM finding (objective points at the empty west row).
- w7 (0 errors): d21 groups via missions._spawnPeople: roofs_a/b/c all 9 gunmen at x1136.4-1144.6 z284.5-286.5 y10.55 (east row house
  z270-300) -> confirms the MEDIUM. Route on foot (real keys): (1085,324) square -> east stair foot 1127.4,328.7 -> landing 9.35 ->
  roof4 -> roof3 -> beside plaza_roofs 1141.1,284.9 OK. (w7 "down" stuck + respawn at -318.8,169 was my own live gunmen killing Jay:
  artefact; w7b re-walk of roof4 both ways clean; walking west on roof4 stops at the washing-line pole 1140,325.96 - solid, fine;
  parapets W 1130.15 / S 1138.25,327.85 present.) w7c: stair foot -> 1110,331 -> 1091.5,395 -> 1055,398 OK (old_lanes 1030.5,399 is
  behind a building x1033-1055 from that side: my route, not a fix issue).
- NEXT: dry-run d04+d21 (tool), then step 2 fog/sign compare old vs new, car shadows 25 m, solidity rects, step 3 draw calls + emptiness.
- dry-run d04_stunt_double + d21_ring_twice: 2/2 passed.
- Step 2 fog/sign compare (cmp.mjs/cmp2.mjs, diff.mjs = in-page pixel diff; dirs cmp_old/cmp_new, cmp2_*; High 1280x720):
  9 spots x 5 skies (clear 13, dusk 19.4, night 23.5, rain, storm=thickest fog, density .00184/.00405/.00494) + 7 night/dusk/day
  flight/ground spots. Only differences: toasts, moving cars, rain streaks, and the CM lighthouse (rebuilt). Calls new < old everywhere
  (e.g. heli150 1065->945, helipad 1206->1061). One real difference: night/dusk heli120 Isla view (900,120,600 -> 1000,0,-200): 3 lit
  downtown towers at the LEFT EDGE are drawn in old, not new (w9 probe: chunks 96,-480 top 237 @1212 m, 288,-480 @1111, -96,-288 @1199
  fogged in new; cull 1086 vs 1249). BUT the same towers straight ahead (B view) are beyond camera.far (950+200=1150, a plane) in BOTH
  builds: old showed them only at screen edges -> new is more consistent; not a finding (far, not middle distance).
- Car shadows (w10, High): all 6 car models have 7 meshes (paint,trim,lights,4 wheels); stills with setShadows(2) vs (1): pixel diff 0
  (only toasts); live switch at 24.55->25.05 m (2->1) logged; shots either side identical apart from the 0.8 m move. No finding.
  (aircraft.js:1038 / tank.js:345 set castShadow = 2/1/0 numbers: truthy, works.)
- NEXT: solidity rects; draw calls High/Medium at the review's 29 spots x 4 yaws; emptiness; report.
- Solidity (tools/solidity.mjs, 19 rects: 6 fort towers, CM lighthouse, pallets, MX veranda, camp awnings, corn table, Verde Mall spot,
  Mill Lane lamps, Crestline both halves, both Plaza Paloma rows, Sunreel fronts, Lantern staff car park): 0 ghost / 0 invisible.
  Fort + lighthouse were out of reach for the tool (0 rays) -> scratch copy sol-all.mjs (all standing points, stone/wall/stairs decks):
  fort 6 rects + lighthouse 576,-1066..596,-1054: 1,152-3,312 rays each, 0 ghost / 0 invisible.
- Draw calls (calls.mjs, the review's 29 views x 4 yaws, 1280x720, 13:00 clear, pitch -0.08). NB headless boot(q) does NOT apply the
  preset (dd stays 950/shadows high for 'medium'): I call VH.settings.applyPreset(q) (+ effects high) like smoke.mjs.
  High: max 1,017 (downtown start spot 6,70 facing west; 1,059 in an earlier run), everything else <= 981 (Lantern park), fire stn 962,
  fort gate 953; heli views 457-661. Medium: max 838 (downtown), fire stn 833. w11 breakdown at 6,70 west on High: 1,027 calls =
  chunk surfaces 607, shadows 130, humanoids 68, cars ~70 -> LOW finding (WORLD-FIX said High max 980, all under 1,000).
- Emptiness: 0 empty, 93 open, 0 plot (tool wrote emptiness.png to the repo root: moved it to scratch).
- Close stills (w12/w13, High): LH inside looking up: sky through the 4 band joints (wall boxes have no bottom face,
  coralmarina.js:187, each band 0.18 m further in), open top (ceiling = cylinder caps false, :233), treads see-through from below
  (:213 no bottom) -> LOW finding (shots w12_lh_inside_up, w13_lh_spiral_lookup). Miller's pane from behind: faint vertical stripes =
  z-fighting of the inner window box back face (sunreel.js:400, L.xw-0.1) with the pane box back face (x-0.1, :825); bank clean -> LOW.
  Gallery outside, roof stairs, landing, pallets, NE tower: fine.
- FINDINGS: M1 d21 objective/west vs east-roof spawns; L1 LH interior sky/treads; L2 oblique/behind shots don't break panes;
  L3 pane mends round a parked car; L4 plaza_roofs + roof spot inside the solid washing line; L5 Miller's z-fight; L6 High 1,017-1,059.
- DONE: report written to docs/dev/reports/FINAL-WORLD.md. Worktree removed.
