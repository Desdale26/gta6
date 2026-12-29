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
