# BOATS-CHECK notes (play-tester, read-only, wild/boats from 6c9b379)

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/BOATS-CHECK/
Every browser run through /home/user/gta6-wild/vb.

## Plan
1. Read boats-test.mjs, marinas.js, swim.js, boats.js API (done when ticked)
2. Own play script: swim (dive, crawl, sprint, tread, ladders, climb out), boats (each type, planing, aground, collisions, wake hop), races, police boat at 3 stars, hire, death/arrest/pause/quit to title/old save in water
3. perf.mjs on the builder's spots
4. MP check 5 boat case
5. Report + JSON

## Findings (evidence)
(none yet)

## Step 1 done: p1 (save/load, death, pause, arrest) — scratch p1.mjs/p1.log, shots in /tmp/vicehaven-shots/p1-*
- Save swimming → load: back swimming at the spot. OK.
- Save aboard Thunderchild on open water → load: back aboard, drives. OK. Aboard a moored Riptide → load: one boat, no twin. OK.
- Killed swimming → hospital, state ground, no swim left. OK. Pause/resume swimming OK.
- FINDING: arrested while swimming 2.4 m below the seawall: an officer on the boardwalk (y 0.1) 1.6 m away cuffs him (Jay y -2.4); police.js _updateBust on-foot branch has no height check. "Suspect in custody" (p1-E-cops).
- nit: every boat boarding (incl. climbing back aboard your own boat from the water, a paid hire) counts carsStolen++ (main.js:441-442) → Joyrider farmable. Pre-existing pattern for bikes too.
- Shots in headless go to /tmp/vicehaven-shots (SHOTS_DIR set after import is ignored: ESM hoisting).

## Steps 2-5 done: p2..p5 (handling, bridges, lake, cove, hulls, police) — logs p2.log..p5.log in scratch
- Handling (open water, 14 s full throttle): riptide 76 km/h (60 in 3 s), launch 45, swift 91, thunder 119, patrol 83, marshhog 68,
  rowboat 9-10, kayak 11. Coasting from speed sensible (riptide 74 -> 7 in 12 s). Banking roll 0.05-0.31. Feels distinct.
- Bridges: both causeways (z -288 south, z 790 north) have deck colliders minY -1.6 (water -1.1): nothing passes; lagoon boats
  (6 at Paloma Harbour + 3 Cove? no, Cove is outside) are locked in. Brief asks races "under the bridges". Known to builder.
- FINDING (high): wall hit registers twice in consecutive fixed steps at the same speed (p5: impacts [9.10,16.5 m/s,0,-1,hp 690],
  [9.12,16.8,0,-1,hp 362]); Riptide at 73 km/h into the north causeway: 626+650 crash -> wrecked, explodes instantly, Jay dead
  ("You were still inside when it blew up"). Car at 80 km/h into a wall: one hit, 650, survives.
- FINDING (high/med): Harbour Patrol boat at 3 stars runs over a swimmer: Helmsman target close 10 m, 5200 kg at ~68 km/h,
  swim._struck every fixed step (4 hits x 55 in 0.05 s) -> 100 to 0 instantly. p4/p5.
- Cove jet skis from the beach: wade, F, ride out OK. Swimmer vs moored hull: solid (stops at 1.52 m). Step off onto jetty OK.
- Car into Willow Lake: stopped by the lake rail (fine). Marsh Hog at the bank: stops at the rail (imp 10-16 km/h).
- Willow Slalom start ring (r 9.6 on a ~72x56 m lake) starts a race when cruising <32 km/h through it (boat warped to face gate 2,
  controls frozen 3 s). low.
- Running: perf.mjs (builder spots + drive + bridge) -> scratch perf/boats-check.md

## Step 6-7 done: perf, p6 (race death/arrest, water perf, swim pose), mpx (two players online)
- perf.mjs medium, builder spots + drive + bridge (scratch perf/boats-check.md): downtown 13.4 ms/621 calls, harborpoint 13.3/584,
  sandpiper 12.7/507 (p95 59 = machine noise: every timer spiked), coralmarina 13.3/554, oldpaloma 9.2/398, palomacove 10.2/360,
  drive 10.2/502, bridge 10.6/420. Matches builder's after numbers within noise.
- On the water: Thunderchild flat out turning with wakes: 492 calls (max 511), still at Coral Marina 240 calls; car downtown 625.
- Dying mid-race / arrested mid-race: race ends, HUD and gates gone, controls free. OK.
- Swim pose close up (p6-crawl-side, sprint, tread): reads fine.
- Online (mpx.mjs, server/local.mjs): B sees A swimming (flag 32768, puppet root rotX 1.56, y at the surface); B sees A's Riptide
  as a puppet at the right spot; A over the side: B sees A swimming. Hire online returns 0 (old trip); race rings hidden; no police boats.
- Running boats-test on HEAD (bt.log). Then report.

## Done
- boats-test on HEAD: 31/31. Report: docs/dev/reports/BOATS-CHECK.md and .json (7 findings: 2 high, 2 medium, 3 low).
