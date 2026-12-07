# WORLD-REVIEW notes (running log) — the whole-world reviewer (read-only apart from notes + scratch)

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/WORLD-REVIEW/
Report goes to docs/dev/reports/WORLD-REVIEW.md (and is returned).

## Steps
- [x] 0 read COMMON, WORLD-REVIEW brief, TOWN-A/B/C reports, TOWN-C notes, LEAD (session 1, Nov 30)
- [x] 1 walk-up check DONE (Dec 7): wu4 139/179 OK first pass; every failure re-checked (wu5, checks1-4, tanks.mjs)
- [x] 2 solidity: batches A-D DONE; bump.jsonl 48 objects, 30 kinds, 14 districts: 48/48 stopped at the face (gap 0.30-0.53)
- [x] 3 looks usable (folded into 1/2/5: clubhouse spot, lighthouse door, watchtower ladder, turbine doors drawn, slide OK)
- [x] 4 emptiness whole map: 0 empty, 93 open, 0 plot (emptiness.txt/png in scratch)
- [x] 5 driving: roads.json (75 roads; blocks: Mill Lane approach-light bar x-1300 z-1455..-1445 on the centre line (airfield.js:262/130),
  Crestline median palms on a no-median road (outskirts.js:451); 0 steps/water); drive.jsonl 52 v3/v4 roads + causeways driven:
  46 complete, the rest stopped by bot crashes into AI traffic (no lights obeyed), no static blocker; ramps.jsonl 13 ramps: all new-district
  ramps launch (2.1-2.2 s air, 38-40 m); downtown -60,18 is a terrace ramp; traffic census moving, no gridlock
- [x] 6 draw calls: calls.jsonl, 29 spots x 4 yaws (pitch -0.08, 13:00). Medium max 959 (none >1000). High: 14 spots >1000, max 1222 (Lantern fire stn Lamplighter yaw 0), none >1400
- [ ] 7 validate-story + dry-run --dlc

## Scripts (scratch WORLD-REVIEW/)
- sol.sh A|B|C|D: tools/solidity.mjs over the 3.0/4.0 district rects in <=520 m pieces -> sol-X.txt/json, sol-progress.txt
- nav.js (in-page A* walk-only planner NAV.plan + real-key walker NAV.walk), probe.mjs (targets: places/spots y>1, stair-cluster tops),
  walkup.mjs targets.json out.jsonl --walk; calls.mjs spots.json out.jsonl (Medium+High, 4 yaws, free-cam high views);
  roads.mjs (solid things in lanes, steps/water in road surface, road ends meeting no road)
- validate-story (node, no browser): 0 problems, 1 warning (m29 book_van, old)

## Findings so far
(none yet)

## Session 2 (Dec 7) — resumed
- On disk from session 1 (not logged before the cut): sol-A done (batch A rects: all 0/0 except 4 ghosts at -1366..-1333,-731.6 y2.55
  town-kit.js:437 < gateway.js:468/465); plan1.jsonl = A* walk-only plans for 179 targets (wtargets.json): 128 found, 51 not;
  plan2.jsonl = 15 of the 51 replanned with pad 220 (wt2.json), 1 found. No real-key walks yet.

### Step 2 solidity results (sol-A..D.txt, all 3.0/4.0 rects + bridges)
- All 0/0 except: (a) gateway riders' camp awnings 4 GHOST -1366..-1333,-731.6 y2.55 (town-kit.js:437 awning canopy < gateway.js:468)
  -> verify ground height under them (checks1.mjs); (b) sunreel -962.9,319.9 / 277.1: sugar-glass holes (by design, sunreel.js:102)
  but the pilasters drawn inside the holes (sunreel.js:122/125) are ghost too, not marked passable -> low;
  (c) carnival 6 INVISIBLE 861-869,84-110 = carnival-arcade.js:4963 movable 'flesh' boxes of the hall regulars (dynamic figures,
  tool artifact; funfair fixer's area).
- Old city districts not scanned (brief: new districts); TOWN-C scanned fort/airport/crestline.
### Step 1 tooling (session 2)
- nav2.js: NAV.down (reverse flood from the top to ground) + NAV.full (road->exit plan, then real-key walk). walkup2.mjs runner
  (warm-up walk first: the first walk of a session doesn't move Jay). probe2.mjs = probe without rail ramps -> targets2.json -> wt3.json (179).
- wu3 (first full run) was spoiled by walker bugs; fixed in nav/nav2: Dijkstra reverse flood with edge penalty (keeps to the
  middle of switchback stairs), vehicles near the route removed before walking (parked cars blocked Jay at road starts),
  waypoints thinned (<0.5 m), level check at each waypoint, retry = replan from Jay's spot (NAV.plan o.sy), forward-plan fallback
  when the flood (pad 160) finds no ground. Test set (water tower, commentary box, estate study, half-pipe, plank, Bowl stair) all OK.
- Running: wu4.jsonl / wu4.log (all 179, walking, shots in scratch shots/).
- Known (code-read): plaza_roofs + 'A roof on Plaza Paloma' (oldpaloma.js:1693/1708) roof:true without a door, townHouse has no
  roof access; d21 (dlc-act3b.js) narrates 'Off the belfry ledge and onto the roofs'. Fort watchtowers (fort.js:135-160) draw a
  ladder up one leg but no way up. Bowl aisle stairs end at the front row (normal; reached from the top walkway).

### Step 1 results (wu4/wu5 + checks)
- Real-key walk-ups OK: water_tower_top, sheriff_roof, clocktower_ledge (25.75), lifeguard towers 7/8, commentary_box, bell_tower,
  crusher_belt_top, estate_study, paloma_observatory, all spots except below; Bowl stand stairs, tanks (tanks.mjs: all 10 reach rim),
  rodeo stand (via the strip between the arena fence and the stand: top 3.51), MX jump (from south gate), compost/push bays (from
  lorry gate), fort water tower 22.17 + fort stair (from the gate), airport drill tower (through its doorway, z -1269.3),
  Cove slide (checks3: up 2.0, slides down), lifeguard 405,1175.
- Planner-only failures explained (not bugs): rail tops, narrow-band tank stair, pad limits (fort/MX/recycling), walker locked at
  some road starts (no collider/vehicle there: half-pipe Orchard St, Cinder Rd), apron 0 vs stair 0.37.
- FINDINGS: (1) plaza_roofs + 'A roof on Plaza Paloma' unreachable (down flood: no way below 10.55/11.35; townHouse no access;
  d21 narrates going onto the roofs). (2) 'On the containers' spot (gateway.js:2094) only by jump-climb pallet 1.1 -> container 2.74
  (checks1: onTop with jump; walk-only no). (3) fort watchtowers ladder drawn (fort.js:159), platform y8, no way up (code).
  (4) anchor/arcade/signal roofs = door+fade-teleport (missions.js:1995) by design; clinic_helipad heli-only by design.
- Gateway awning 'ghosts' = canopy 1.5 m over a picnic table top (ground 0.93 = table); only when standing on the table -> low.
- FINDING (code + page): lantern.js:802 overwrites FS.bays (the engine-bay door x's [-173,-164.5,-156], :605) with staff-car-park
  bay objects; registerPlaces then uses FS.bays[1] (:998) and FS.bays[2] (:1011) -> place 'lantern_fire_station' has x = {x,z,yaw}
  object (dbg3: typeof x object, value {x:-122.5,z:-508.1}) and the 'engine house' spot too; jobs skip them (NaN distances).
- Running: wp1.jsonl (story places with y<=1 + every 3rd 4.0 spot + other 3.0 spots), walk from nearest road.
### Places walk (wp1.jsonl: 562 = 260 story places y<=1 + spots) 532 OK
- Also OK: fort lighthouse gallery 20.15 (88 s walk), helter-skelter top 12.95 (wu-extra).
- FINDINGS: MX 'The clubhouse' spot (-1325,-826) inside the solid clubhouse box (-1331..-1312,-834..-818, 0..3.55);
  Coral Marina lighthouse (coralmarina.js:161-183): base plinth 0.75 (0.6 over the 0.15 walkway, can't step), tower solid
  (octagon boxes to the top), door only drawn, no stair -> can't get in or up; spot 'The foot of the lighthouse' on the plinth.
  Verde Mall court spot (-96,726) on a 0.7 stone box with 5 identical colliders [-98,726,3.18x0.84]; corn_maze place on a
  picnic table (0.93); Turbine 4 spot / Ironside 'Among the containers' no ground route (pad 300) - check shots;
  Arcade Row (849,102) under the arcade hall roof, no route (funfair area, regulars' movable boxes).
- Not bugs: airport/fort places = fenced compounds beyond the planner pad (gates; TOWN-C walked); walker locks at some road starts.
- NEXT: emptiness, calls, roads+drive2+ramps, bump (40 objects), dry-run --dlc, report.
- dry-run --dlc running -> dryrun.txt (started after bump). validate-story re-run Dec 7: 0 problems, 1 warning (m29 book_van).

## Session 3 (Dec 7 late, HEAD 51c1d78 = 4fab42c + notes) — resumed after the usage cut
- dryrun.txt from session 2 was killed mid-run (browser closed by the cut). Re-running dry-run --dlc -> dryrun2.txt.
- Left: open items (Turbine 4 spot, Ironside 'Among the containers', Verde Mall court, corn maze), then report.
