# SKY-CHECK notes (play-tester, read-only)

Worktree /home/user/gta6-wild/sky/vicehaven, branch wild/sky at 44475a0 (SKY-BUILD done).
Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/SKY-CHECK/ (c1.mjs, c2.mjs ... + logs, shots/)
Headless note: the HUD only updates in the frame loop / renderOnce, and its panels fade by CSS: a shot right after renderOnce can show a stale panel (sky-test's jet-hover shot shows the skydive panel for that reason: NOT a bug).

## Done
- read COMMON.md, WILD.md, SKY-BUILD report, wingsuit.js, jetpack.js, skysports.js (most), player.js / challenges.js / hud / input / settings / camera / mp diffs.
- sky-test.mjs rerun: 43/43, no page errors (skytest.log, shots/sky-sheet.png).
- c1: BASE from each lift (run off, Q, hands off / W): VH Tower fine; Northgate One straight into Ardent Tower (crash at x 36-38, y 153-156, then dead from the fall) both modes; Ardent Tower: never a skydive, player:died at (53,196,-448) -> hospital. Tower crash at 125 m: dead. Wingsuit into the bay at speed: splash, no damage. Jet stays lit into the Yard Run (phase running, jet true).

## Findings so far
1. Northgate One lift faces you at Ardent Tower: a straight BASE jump hits it ~4 s later and kills (shots/chk-base-ng1_1280.png).
2. Ardent Tower lift: running off the roof the way it faces kills him (falls onto a lower part, no skydive). Investigating in c2.
3. Jetpack stays lit into on-foot challenges (Yard Run, Courier Rush): challenges.start/_place never cut it (only SkyCourses.place does). c2 tries to fly the Yard Run on it.

## Next
- c2 results; then: course abuse (pause, quit to title in countdown, die mid-run, retry, missing rings / last ring), jet arrest/police escalation, jet+mission/cutscene, perf.mjs same routes, smoke + save-test once.
