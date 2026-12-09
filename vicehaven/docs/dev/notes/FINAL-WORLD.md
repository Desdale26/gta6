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
