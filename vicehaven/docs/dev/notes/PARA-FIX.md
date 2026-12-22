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
- Step 8 (16:27): para-test 43/46: FAIL skip glide jumps 10 (worst 1.56 m/frame) and Short worst 2.12 = my quaternion
  slerp (long arc; the axis flips near 180 deg) -> skycine arc(): bearing/height-angle/distance eased with the turn
  direction locked per glide (c.gSign/c.oSign), and the glide back takes up to 0.8 s for a long way round (_end, from
  _normPos). FAIL close shots (one set had a jump: same cause). FAIL spam check = test bug (re-open 0.25 s after shutting is
  inside the 0.35 s key rest, ignored) -> re-open at 0.42 s (PARA-CHECK's moment) and assert it happened. Rest PASS incl.
  heli drift (inside 0, 14.7 m off at 3 s), blast in the sky, aim, scene, tower (0 inside), d20 opener (opens 120 m,
  other jobs none). mp-test was killed by my runner (TEX-FIX perf recheck started at the same instant); retry queued.
  chain7: para-test again after chain6.
- Step 9 (16:47): smoke 73/73 (780 calls), save-test all passed, dry-run --dlc 51/51 (45 jobs; d20 both options ok),
  validate-story 0 problems 1 warning. mp-test 23/25: both new 35 checks failed on MY test timing (re-open 0.3 s after the
  shut = inside the key's 0.35 s rest -> never re-opened -> A fell and died before the stun) -> step(0.5); rerun queued
  (chain8), after para-test again (chain7), then f4 (films of the arc glides back: skip and Short).
- Step 10 (16:52): para-test 45/46: only the Skylark door-shot skip: 3 frames over 1.2 m (worst 1.21): the door camera rode
  the plane flying off while gliding back -> on the glide back the door shot lets go of the aircraft (c.doorRel, set in
  _end once the shot has been drawn: c.applied). Short worst .54 (was 2.12), close shots near 2.39-4.32, jumps 0.
  Queued: mp2 (chain8), f4 films (chain9), para3 (chain10).
- Step 11 (16:56): mp-test --only 3,35 25/25 (both new checks pass). para3 45/46: skip PASS now (worst .73), but the close-
  shots check saw one 2.12 m frame jump in set 1 (para2 had 0; the same 2.12 as para's Short) -> f5.mjs hunts it (per-frame
  cinematic state on a jump). Also: the glide back now aims from where the camera is at the blended aim point (Jay stays in
  frame: sheet-f4-short frames 8-9 had him at the edge); roll fades with w; the normal view's turn comes in as (1-w)^3.
- Step 12 (17:10): f6 (para-test's own harness) found the 2.12 m jump: the first frame of a shot right after a helicopter
  bail: the heli gets its 4.5 m/s push one step later, the predicted heli moves 1.8 m, the swing's clear side T turns
  and the swung camera jumped (swing fraction eased, T not). Fix: the swing is now an eased camera OFFSET from the shot
  (in at 10/s, back at 3/s, at most 0.6 m a frame; instant on a cut) -> _swingOff; _swingArc gone. chain12: f6c -> para4
  -> f4b (films) -> smoke2.
- Step 13 (17:17): para4 46/46 (all new checks; close shots near 2.39-4.32, jumps 0, worst .14-.73); f6c jumps 0; smoke2
  73/73 (761 calls) on the swing-offset code. f7 (Jay's angle off the frame centre per frame): the wide shot's look 22%
  toward a nearby helicopter took Jay to 23 deg off centre as he fell away (30 at the glide's start: bottom edge, sheet-f4b)
  -> the look shift is capped at 0.2 x the camera's distance (~11 deg). chain14: f7b, para5.
- Step 14 (17:24) DONE. Final code: para-test 46/46 (para5), mp-test --only 3,35 25/25 (mp3), f7b Jay <= 10.9 deg off
  centre, smoke 73/73 (761 calls, before the wide-look clamp), save-test all passed + dry-run --dlc 51/51 (before the last
  camera-only edits), validate-story 0 problems 1 warning, node --check OK on all 12 files. Report written to
  docs/dev/reports/PARA-FIX.md. No browser of mine left running.
