# WILD-FIX notes (fix WILD-CHECK F1-F9 + WILD-REVIEW WR-1..4, perf downtown)

Tree: /home/user/gta6/vicehaven @ b78feb4 at start. Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/WILD-FIX/
Browser: always via /home/user/gta6-wild/vb. WILD-CHECK scripts: scratch WILD-CHECK/ (lib.mjs, s1..s10). v3.2.2 bundle: scratch WILD-MERGE/vicehaven-3.2.2.html

## Done
- read COMMON, WILD, BIKESHOT, WILD-MERGE report, WILD-CHECK notes

## Next
- code reading for F1/WR-1 shared busy check

## Step 1 (code done, not yet tested): F1/WR-1 shared busy check + F7 + WR-3
- core.js VH.util.jayBusy(g, own) (after keyLabel... before formatMoney): mission, challenge, heist, rampage, gravity, boatrace, shift, taxi, holdup, chop, plane, encounter(engaged).
- used in: rampages._busy, stuntpark.js:759 gravity, marinas.js:652 + :896, skysports.busy, casino-heist._canStart (+toast) and filter adds 'challenge', challenges.start (+toast), encounters._busyElsewhere, fasttravel._why, tuneshops._fits (F7 + job-car refusal), garage delivery.
- WR-3: garage._towHome skips v.baled (ironside.js _finish sets it), v.sunk, _underwater(v), job/story cars (same list as _watchInside) and _jobCar(v) (missions run.cars, heist job.cars).

## Step 2 (code done, not yet tested): the rest
- F2: meter class renamed vh-sscore (streetscore.js:84, css/stunts.css all); meter hides in cutscene/photo/map/phone/shop; body.street-on or rampage card -> top max(46%, 21.5rem) (F5); rampage card hides .hud-hints (F6).
- F3: combat.npcFire: own = a.fromVehicle for non-bike shooters (marinas.js shooter gets fromVehicle: v); open boats (def.pose != cabin): 60% of shots aimed at seatAnchor+0.55, a hit damages Jay (atHelm).
- F4: casino-heist._hilite scrolls the board box to keep focus in view.
- F7: tuneshops._fits refuses on jayBusy and job cars.
- F8: hud.clearTransient() + achievements.clearToasts() + ui.intro hidden, from main.toTitle; hud._lastDistrict reset (no district banner on first frame of next start).
- F9: casino roof lift point without access = 'Fire stairs down to the street' -> ride('street') -> P.street.
- WR-2: rep._live/add, dailies._live, achievements.unlock (non-Arcade) and _bump skip while outbreak.active.
- WR-4: humanoid._swimPose uses module scratch (SWIM_KEYS, SWIM_DIVE, _swTr, _swCr, swimArm).
- F8 extra: css/style.css @media (max-width:1100px) intro card left/right 18.5rem, smaller line (Outbreak intro over the place name at 960).

## Step 3 (done): scratch tests WILD-FIX/f1.mjs 10/10 (F1, F7), f2.mjs 7/7 (F2, F4, F5, F6), f3.mjs 9/9 (F3, F8, F9, WR-2, WR-3), f4.mjs intro at 960 (shots wf-*). All looked at.
## Next: perf profile downtown; then full test suite; commit.

## Step 4 (done): perf profile downtown (scratch WILD-FIX/perf/wf-prof.{json,md}, prof.log), order v322,src,v322,src
- frame 11.8/11.8 -> 12.3/10.7 ms (mean v322 11.8, src 11.5); sim 2.40/2.40 -> 2.75/2.50; render.matrix 1.00/1.00 -> 1.10/0.95; calls 623/613 -> 602/623.
- CPU profiles: same top functions in the same shares (three.js updateMatrixWorld, render loop, bindVertexArray); nothing new from WILD code in the top 30.
- The +1.7 ms is NOT real now (as WILD-CHECK found). Residual sim +0.1-0.35 = more peds/cars (crowd +0.1, cars 80->100 moored boats), timer step 0.05.
## Step 5: commit bf64443 (all fixes). Full suite running: scratch WILD-FIX/run.sh t1 (t1.status, t1-*.log).
- t1 results (on bf64443): smoke 73/73 (780 calls), save all passed, stunts 45/45, outbreak 43/43, boats 31/31, casino 59/59, tune 43/43, sky 60/60, bikeshot 42/42, para 100/100, voice 93/0, mp-test 3,5,16,35 50/50, dry-run --dlc 51/51; validate-story 0 problems 1 warning.
## Step 6: perf 20 spots v322 vs src running -> docs/dev/perf/wild-fix.{md,json} (log scratch WILD-FIX/perf/full.log). Then report + commit.
- perf done: docs/dev/perf/wild-fix.{md,json}; downtown 12.7 -> 12.3 ms, max 680 calls (onfoot), gullfloor sim +0.8.
## Step 7: report docs/dev/reports/WILD-FIX.md written; committing report + notes + perf. DONE after that.
