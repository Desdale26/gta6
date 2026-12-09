# FINAL-FIX-WORLD notes (running log) — fixer for the 7 FINAL-WORLD findings (M1 d21 roofs, L1 CM lighthouse inside,
# L2 glass oblique/behind shots, L3 pane mends round a car, L4 washing line over plaza_roofs/roof spot, L5 Miller z-fight, L6 High calls)

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/FINAL-FIX-WORLD/
Review: docs/dev/reports/FINAL-WORLD.md, notes/FINAL-WORLD.md. Report -> docs/dev/reports/FINAL-FIX-WORLD.md (and returned).
Other agent at the same time: FINAL-FIX-PLAY (owns everything except the district/world/vehicle-shadow/landmark files WORLD-FIX touched).
Do not edit core.js VERSION, ui.js _buildWhatsNew, main.js NEWS_KEY/_newsTip, README top.

## Session 1 (Dec 9) — HEAD c588e34
- [x] read COMMON, FINAL, FINAL-WORLD report+notes, WORLD-FIX report+notes
- Code changes (all node --check OK):
  - M1+L4 oldpaloma.js registerPlaces (~:1777-1784): plaza_roofs moved to x ex0+5 (1135, front half, off the 'cloth' line at 1140);
    NEW places plaza_roofs_west (west[1] = z214-240 next to the café, x wx1-5 = 1005, y KERB+10.2) and plaza_roofs_market (east[4] =
    z300-328, x 1135, y KERB+9.2); extra 'A roof' spot x wx1-5 = 1005 (was 1000 = on the line). dlc.js places +2 defs (:324-325);
    dlc-act3b.js roofGroup(group, at) (:51-54) + spawns roofs_a@plaza_roofs_west, roofs_b@plaza_roofs, roofs_c@plaza_roofs_market (:193-197);
    DLC_BIBLE.md place table +2 rows.
  - L1 coralmarina.js: under() helper (orientedBox underside, polygon facing down) (:69); wall panels with s0 > y0 get an underside (band
    joints, door lintel, gallery-door lintel); tread undersides; ceiling disc (16-gon out to the wall's inner corners +0.05) at top-0.1;
    gallery deck undersides.
  - L2 sunreel.js _ray: tests where the path meets the glass collider (minX/maxX face, front or back) instead of the pane plane.
  - L3 sunreel.js update(): mend waits for !_blocked(g) (no car's AABB in the collider footprint, nobody within 1.2 m of the frame).
  - L5 sunreel.js Miller's inner box xw-0.12..xw-0.08 (was -0.1..-0.06: back face coplanar with the pane box's back).
  - L6 carmodels.js farTrim()/CarModel.setFar (trim + 4 wheels at rest merged, cached per B.trim; 3 calls not 7), vehicles.js update
    calls setFar(d >= 70) on change; setDoorOpen drops far first. outskirts.js estatePools(): the 16 Crestline pool waters -> one mesh
    (water shader is world-space, so identical).
- Measured BEFORE L6 (cw1/cw2, High, 6,70): yaws S 810-836, E 783-787, N 806-809, W 1013-1067 (main ~926: chunks 612, cars ~130
  (7 calls each, 14 cars past 70 m), Jay 34 meshes, pools 14 at 427-738 m; shadow ~148).
- ft1 (after M1/L4): places clear (overlaps false, no colliders at body height); d21 groups: roofs_a 1002.8-1008,z226-227 y10.35
  (west row), roofs_b 1131-1137,z283.7-285.7 y10.55, roofs_c 1131.8-1138.9,z312.5-314.8 y9.35. Real-key walks: west stair -> roof4 ->
  roof3 11.35 -> roof2 9.15 -> roof1 10.35 OK; east stair -> market roof 9.35 -> roof3 10.55 OK; straight diagonal to the markers
  stops at the washing line (by design: walk round the line's end) -> re-walk via the ends in ft2.
- ft2/ft3 (after): L2 shots (game trace + combat:ray): bank + Miller's from the street at 0/30/45/55/65/75 deg (true angles, ft3) all
  BREAK, hit point on the glass face x -962.65; from inside 0/30/40/50 BREAK (Miller's 40-50 deg hit a hat stand first: correct);
  misses into the wall beside / the fascia do NOT break. L3: Miller's broken + vireo across it, Jay 80 m off 32 s -> NOT mended; F at
  the door gets Jay in (inCar true), reversed out, Jay away 7 s -> mended. Roof walks via the washing line's ends reach all 3 markers.
  L5 still ft2_miller_behind: no stripes. L1 stills ft2_lh_* / ft3_lh_*: tread undersides, lintel undersides, ceiling disc, gallery
  deck from below solid. ft4 magenta probe (sky hidden, bg magenta, no fog): CM inside ground/mid/landing x2 = 0% (doorway looking out
  9.6%, outside views 70-85%: expected); fort lighthouse inside 0% (no change needed there).
- L6 after (cw1 x2, High, 6,70): S 783-820, E 728-735, N 765-771, W 954-955 (was 1013-1067). ft6 far-car LOD at 72/90/140 m with a
  9-deg lens: near vs far differ only by the turned front wheels (stills ft6_near_72 / ft6_far_72 look the same); near-vs-near 0 px.
- NEXT: calls at the review's 29 views x 4 yaws High + Medium; solidity rects (CM lighthouse, Sunreel fronts, Plaza rows, Crestline
  pools); smoke, save-test, validate-story, dry-run --dlc; report.
- calls.mjs (copy of the reviewer's, the review's 29 views x 4 yaws, 1280x720, 13:00 clear): High MAX 963 (downtown 6,70 west;
  was 1,017/1,059), none over 1,000; Medium MAX 782 (was 838).
- solidity: -970,262,-955,335 (Sunreel fronts) 0/0; 985,185,1155,335 (plaza rows) 0/0; -640,-385,-380,-200 (Crestline pools) 0/0;
  reviewer's sol-all copy 576,-1066,596,-1054 (CM lighthouse) 0/0. validate-story: 0 problems, 1 warning (old m29).
  dry-run d21_ring_twice alone: passed. Full --dlc running -> scratch dryrun.txt.
- ft5 fort lighthouse shots (ft5_fort_*): treads look solid from below there?? -> geometry probe next (count down faces).

## Session 2 (Dec 9, resumed after the usage limit) — HEAD 054268a (the lead committed session 1's work)
- dry-run --dlc (session 1) finished: 51 / 51 runs passed (45 jobs) in 393 s, All clear (scratch dryrun.txt).
- NEXT: ft7 geometry probe (up/down faces inside the CM and fort shafts) to settle the fort lighthouse; then smoke, save-test; report placeholders.
- [x] fort lighthouse settled (ft7/ft8/ft9 geometry probes): its shaft has 182 down-facing / 166 up-facing triangles in 'interior 9,7';
  each tread has a bottom quad at top-0.14 (e.g. y 1.26 under the 1.40 tread, 1.51 under 1.65 ...), plus the ceiling at 22.65. Why:
  Old Paloma builds inside S().withUndersides (oldpaloma.js:1749, south-kit.js:64-91), which adds the underside to every box,
  orientedBox and cylinder that starts above KERB+0.3; Coral Marina does not build that way, hence its under() helper.
  With ft4's 0% magenta and the ft5 stills (ft5_fort_floor_up, ft5_fort_spiral_p04: solid treads): NO change needed at the fort.
- NEXT: smoke, save-test, then the report placeholders.
- [x] node --check on the 8 touched js files: OK. validate-story re-run: 0 problems, 1 warning (old m29). Report: FORT_LINE and DRYRUN_LINE filled.
- smoke running (scratch smoke.txt; FINAL-FIX-PLAY's browser is up at the same time). Then save-test, then SMOKE/SAVE/RESULTS lines.
- [x] smoke (source, nice -10, FINAL-FIX-PLAY's browser running too): 73 ok, 0 not ok, 'all checks passed', exit 0; draw calls under budget (794). NEXT: save-test.
- [x] save-test: 26 ok, 0 not ok, 'all save checks passed', exit 0. NEXT: fill SMOKE/SAVE/RESULTS lines, return the report.
- [x] report placeholders filled (RESULTS, SMOKE, SAVE; FORT and DRYRUN earlier). Done: returning the report.
