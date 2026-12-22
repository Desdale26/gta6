# PARA-FIX notes (fixer; running log)

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/PARA-FIX/

## Status
- Step 0 (Dec 22): read COMMON.md, PARA.md, PARA-CHECK report+notes (10 findings), PARA-CINE/PARA-BUILD notes. No earlier
  PARA-FIX notes. TEX-FIX is running perf (browser busy). Next: read the code each finding points at.

## Findings (PARA-CHECK) -> status
1 sweep camera inside Jay (skycine 665)       : ?
2 re-open pop (skydive SkyVisual.update)       : ?
3 knock in the sky ends skydive, no damage     : ?
4 abandoned heli through canopy / hides Jay    : ?
5 key spam chains cinematics                   : ?
6 canopy through buildings                     : ?
7 aim pose in freefall                         : ?
8 d20 opener low / dome landing / opener in every job : ?
9 dull wide shots                              : ?
10 cutscene freezes him mid-air                : ?

## Code read (Dec 22) and plan
- Gravity is 20 m/s2 (player.js P.gravity): 3 s of freefall = ~75 m. So d20's opener "3 s" fired at agl 68 by design
  (not the slow-mo); PARA-CHECK's BOARD spawns the heli with rotorRpm 0 -> it was FALLING at the bail (artifact, but a
  diving bail is legit). Abandoned heli (aircraft.js heli _step): rotor spools down 6.4 s, ctl 0 -> it actively brakes its
  horizontal speed to 0 (resp) and falls with no drag -> comes down on him.
- Plan: F2 SkyVisual holds pilot/stream/inflate on a re-open (+ player._openChute holds c.inflate); F5 skycine no opening
  cine for a quick re-open / after a recent skip / chained; F1+F4+F9 skycine: side chosen by path clearance + line of
  sight + backdrop, aircraft avoidance swings round Jay (never into him), wide shot on the aircraft's line, door shot cut
  when he has dropped away; aircraft.js: abandoned heli drifts away from the bail side and coasts (no active braking);
  F3 knock() in a skydive = damage + tumble, skydive goes on; _knockStep fall damage when knocked off a height;
  F6 canopy push-out (3 circles along the span, canopy height) in fixedUpdate; F7 no aim/fire in freefall (combat gate);
  F8 mission flag chuteOpener (d20 only), opener once, earlier (2 s / agl 100); goto `above` (dome top counts);
  F10 frozen in a skydive -> hands-off: the canopy opens itself and he drifts down (no mid-air hang).

- Step 1 (code written, node --check OK, not yet run): 
  * skydive.js SkyVisual: _from {pilot,stream,inflate} held on a re-open (max with the curves), throwArm only when the
    pilot chute was in; knock(side) + knockT tumble (kt) + pitch wobble.
  * player.js: handsOff (frozen in a skydive) in fixedUpdate + NO_MOVE; aiming && !skyFree; _canopyClear after the
    body resolve; _startSky {hold, shutAt, knockT}; _openChute holds c.inflate, snatched if > .55, event `stowed`;
    _closeChute shutAt; opener only with run.m.chuteOpener, once (opens===0), 3 s or agl<120; handsOff opens it;
    knockT control fade; _skyVy; knock() -> _skyKnock in a skydive; _knockY + fall damage in _knockStep (cap -55);
    get skyFree; _canopyClear (3 circles r .2+1.3k at +-2.3k along the span, y +4.2..+7.9, eased 9 m/s).
  * combat.js:1142 gate + p.skyFree. ui.js Flying help: no aiming in freefall.
  * missions.js goto `above`; dlc-act3a.js d20 chuteOpener: true, goto above 7.5; mission-format.md both.
  * aircraft.js Heli _step: _flown/_abandoned() (player within 9 m: +4.5 m/s away, spin .5 rad/s * lift, _adrift
    coasting with drag .15/s instead of braking to a stop).
  * skycine.js: _clock/_skipAt/_endAt; _onChute skips stowed===false, 5 s after an opening skip, 1.5 s after an end
    (again); door shot cut when _camJ > 9.5; wide: aircraft heading, plane from the side (od 4.4-6, fd -1.2..-2.6),
    heli along (5.2-7.2) at od .5-.9; _shotScore (4 samples, walls, aircraft where it will be, sight + BEHIND);
    _nearAir/_relOffset/_sightBlocked/_swingNeed/_swingTo; apply: swing round (eased, instant on a cut), last-resort
    pull floored at 1.6 m; _inAircraftAt.
- Next: test script PARA-FIX/f1.mjs (each finding), then para-test, mp-test 3,35, smoke, save-test, validate, dry-run.
- Step 2 (15:10): canopy push-out follows the streaming bundle (trail lean, one circle while it is a bundle); skycine
  swing capped at ~0.6 m of arc a frame (_swingArc). tools/para-test.mjs: LOG has body (cam->nearest joint), vis, infl;
  opener check now with m.chuteOpener (+ a job without it: no auto-open); new PARA-FIX section (close shots > 1 m, heli
  drift / no canopy under it, re-open no pop + no cine, spam after a skipped opening, blast in the sky, aim, scene, tower).
  tools/mp-test.mjs check 35: + quick re-open seen by B (no pop), + stun under the canopy (B still sees mode 10).
  Scratch tests: PARA-FIX/f1.mjs (2,5,3,7,10), f2.mjs (1,4,9 films), f3.mjs (6 walls, 8 d20). run.sh waits for any
  browser AND any other agent's test/perf process (TEX-FIX perf medium running 14:52-~15:50).
- Step 3 (15:20) f1 RESULTS (medium, 0 errors): 2 re-open at 0.42/0.7 s after shutting: worst one-frame drop 0 (PARA-CHECK
  case: at re-open {p .76, s .41} -> carries on); 0.1/0.25 s presses fall in the 0.35 s cooldown (ignored, as designed);
  spam (cine off) 0 pops. 5 spam Full 10/s for 10 s: 1 cinematic (was 11), ts min .7, 41/600 frames slowed; normal
  open -> boots/lines/high, re-open later -> openAgain:high. 3 blast in freefall: air, hp 100->89, vy -43->-40.6, pitch
  wobble 1.46-1.89; under canopy: canopy kept every frame, hp 98->86, landed hp 100. Knocked off the 234 m roof (no pack):
  now dies (was unhurt). 7 freefall aim false, mag 12->12; canopy aim true, 12->11. 10 scene in freefall: canopy opens
  itself, vy -7.6, lands hp 100.
  f2 RESULTS: sweep min cam-joint 1.65-2.31 m hover/diving Sparrow sets 0-2 + Warden (PARA-CHECK .22-.42), 0 frames < 1 m;
  Skylark set 1 0.6 m (4 frames < 1 m) = the wide->sweep GLIDE chord through him -> FIXED: glides between shots and back
  to the normal view now go round him (quaternion slerp of the direction, distance lerped; wall-swept on the way back).
  Heli drift: open 0.6 s after the bail: min 7.6 m, canopy never in the heli; 1.5-5 s: >= 24 m; 3 s after bail 13.5 m away.
  Films looked at (sheet-f2-sp0-j / sp0-o / sk1-j / hopen): Sparrow wide from below with the heli above-beside, clear; no heli
  in the opening shots; Skylark wide: plane across the frame, Jay clear. f2 N part and f3 crashed on test bugs (fixed).
- Next: chain2 (f3 walls+d20, then f2 ONLY=JN skylark1/sparrow2d/sparrow0 films + noslow), then para-test, mp-test 3,35.
- Step 4 (15:32): f3 RESULTS: d20 (chuteOpener): opened at agl 118-120 (game 1.7-2.1 s), landed on the dome top (y 11.4,
  dy 4, met with above 7.5) from 0 m off, and on the terrace from 40/58 m off (d 3.0-3.4, met); walked off the dome to the
  terrace (y 11.4 -> 7.4) and on down; a job without the flag: no auto-open. Shot f3-d20-0: the abandoned Sparrow crashed
  burning on the lawn ~25 m off in the PRETEND job -> missions.js:3307 pilotless job aircraft now also counts height
  above him (gone once 70 m away up there; d20's Sparrow vanishes over him, as Hob's "rotor fading over the hill").
  Walls: PARA-CHECK's canIn test counts the fixed tip points even while the canopy is a bundle (artifact); the real case:
  the opening swing tilts the canopy back ~20 deg into a wall 1.8 m behind -> _canopyClear now uses the canopy as DRAWN
  (mesh.matrix: lag, tilt, swing) with the shader's width (smoothstep .32-.68 of inflate). f3b re-measures (drawn parts).
  f2b: Skylark set 1 sweep min 2.22 m (was 0.6, glide fixed); diving Sparrow set 2 film looked at: Jay clear of the falling
  heli in every frame (my 'hidden' count uses the inflated rotor-slab margin: conservative); noslow Skylark: door shot 0.35 s,
  Jay big diving out, then the wide shot (no speck).
- Step 5 (15:40): push-out 14 m/s cap, width smoothstep(.28,.62) (ahead of the cells). f3c (drawn parts only): walk-off
  0/240, beside (1.8 m off, opened level with the roof) 0/240 (PARA-CHECK 124), glide at the face 0/300: he slides along it
  and round the corner (shot f3-glide-mid: canopy outside the facade). Tower = box x[-65.5,-36] z[-467.5,-432].
  photomode.js: Hide Jay also hides his canopy and lines (PARA-BUILD's leftover; restored on close).
  validate-story: 0 problems, 1 warning (as before).
  Queue: chain4 = f3c (done) -> para-test -> mp-test --only 3,35; waiting on TEX-FIX's motion probes, then their perf
  high (~80 min) -> then smoke, save-test, dry-run --dlc.
- Step 6 (15:45): aircraft.js _abandoned only for a real bail-out (p.parachute set: getting out of a low hover is not);
  hud.js: no hip crosshair in freefall (p.skyFree). node --check OK on all 12 touched files. Waiting for TEX-FIX's perf
  high (15:41, up to 80 min) before chain4's para-test + mp-test, then smoke, save-test, dry-run --dlc.
  Files I touched: js/skydive.js, skycine.js, player.js, combat.js (gate), hud.js (crosshair), ui.js (help), missions.js
  (goto above; pilotless job aircraft above him), data/dlc-act3a.js (d20 chuteOpener, above 7.5), vehicles/aircraft.js
  (heli drift), photomode.js (Hide Jay hides the canopy), docs/mission-format.md, tools/para-test.mjs, tools/mp-test.mjs.
- Step 7 (16:00): para-test's heli check now measures, per frame for 10 s, Jay and the drawn canopy inside the helicopter
  (skyCine._inAircraftAt) + 9 m off at 3 s. chain6.sh (scratch) = para-test -> mp-test 3,35 -> smoke -> save-test ->
  dry-run --dlc back to back, each waiting for TEX-FIX's browser (perf high running since 15:41). Logs scratch
  PARA-FIX/{para,mp,smoke,save,dry}.log, chain6.log. Report draft: scratch PARA-FIX/report_draft.md (trim to < 600 words).
- 16:20 run.sh busy() matched ITS OWN argv (tools/para-test.mjs in the bash -c string): fixed to ^(timeout|nice|node) processes; chain6 restarted (TEX-FIX run25 perf rechecks running).
