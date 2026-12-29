# SKY-CHECK notes (play-tester, read-only)

Worktree /home/user/gta6-wild/sky/vicehaven, branch wild/sky at 44475a0 (SKY-BUILD done).
Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/SKY-CHECK/ (c1.mjs, c2.mjs ... + logs, shots/)
Headless note: the HUD only updates in the frame loop / renderOnce, and its panels fade by CSS: a shot right after renderOnce can show a stale panel (sky-test's jet-hover shot shows the skydive panel for that reason: NOT a bug).

## Done
- read COMMON.md, WILD.md, SKY-BUILD report, wingsuit.js, jetpack.js, skysports.js (most), player.js / challenges.js / hud / input / settings / camera / mp diffs.
- sky-test.mjs rerun: 43/43, no page errors (skytest.log, shots/sky-sheet.png).
- c1: BASE from each lift (run off, Q, hands off / W): VH Tower fine; Northgate One straight into Ardent Tower (crash at x 36-38, y 153-156, then dead from the fall) both modes; Ardent Tower: never a skydive, player:died at (53,196,-448) -> hospital. Tower crash at 125 m: dead. Wingsuit into the bay at speed: splash, no damage. Jet stays lit into the Yard Run (phase running, jet true).

- c2: roof profiles along each lift's line (Ardent: crown 224 for 12 m, setback 196 from 16 to 36 m, then street; NG1: 235 to 20 m, street, Ardent's setback 196 at 88 m). Ardent run-off: lands on the 196 setback at 33 m/s, player:died (53.3,196,-448). Jet cut at 260 m without a rig: dies (player's choice, not reported). With a rig: skydive, Q wings, J relights fine. Ceiling: 381 m max. Jet stays lit through the Yard Run: flew 5 of 10 checkpoints with a clumsy pilot.
- c3: pause in countdown / run fine. g.toTitle() directly left the run alive -- NOT the user path (quitToTitle abandons): retracted. Missing the LAST ring on purpose (25 m wide): canyon silver $500, bridge silver $500 (finish without the finish ring). Human-lag pilot: 0.2 s lag gold on 5/6 (needle bronze, 2 misses); 0.3 s lag + 0.25 s key changes: no medal on any (3-6 misses each): feel note only. Hover at 27 m on the jet at heat 2: officers gather under him, ARRESTED in mid-air (police._updateBust has no height check). After the arrest (and a ground arrest) the jet is still lit at the precinct (flame on).

- c4: crowns all round (Ardent: only the lift's direction hits the setback). Jet into the bay: splash, swam back to shore, still lit. Yard Run on the jet: GOLD 29.52 s (gold 36) +$500. Real quitToTitle in countdown: clean. 
- c5: Q during the Full bail film with T.press is eaten, but a real keydown skips the film (skycine _press) by design: not reported. Killed mid-course: Wasted, respawn with rig: fine.
- perf (scratch perf/sky-check.md): matches SKY-BUILD's sky-after; palomaheights diff is traffic only. para-test 100/100.
- DONE: report docs/dev/reports/SKY-CHECK.md + SKY-CHECK.json.

## Findings
0. (high) Ardent Tower lift: straight BASE jump always kills (setback 196 in the facing direction).
1. Northgate One lift faces you at Ardent Tower: a straight BASE jump hits it ~4 s later and kills (shots/chk-base-ng1_1280.png).
2. (merged into 0)
3. Jetpack stays lit into on-foot challenges (Yard Run, Courier Rush): challenges.start/_place never cut it (only SkyCourses.place does).
4. Hovering on the jetpack over police: arrested in mid-air (shots/chk-hover-police_1280.png: 'Suspect in custody' at y 27).
5. Arrest leaves the jetpack lit (main.js arrested() teleports, never touches p.jet): shots/chk-after-arrest_1280.png.
7. Jet stays lit through the sea (swam back to shore with flames).
6. The finish ring can be missed and the run still finishes with a medal (_miss -> _finish on the last ring): silver + $500 on two courses.

## Next
- Nothing: finished.
