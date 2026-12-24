# JUMP2-FIX2 notes (fixer after JUMP2-RECHECK; PARA.md point 13)

Base 796f9bd (88c4d40 + lead's v3.2.2 prep). Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/JUMP2-FIX2/
Do not touch: js/core.js version, js/ui.js What's new, js/main.js NEWS_KEY/notice, README.md (lead).

## Findings to handle (RECHECK)
1 low-med: low door jump near buildings (Skylark 40 m/s 49/55 m heading +z dies on a 30 m roof; 45 m check at F only; film holds keys to 1.73 s).
2 low: seat swallows the parachute key for its 0.73 s ride even with no film (player.js:996).
3 low: Talon roll ~90: launch->orbit handover pops 0.47 m / 3.6 deg (skycine.js:893 e0 clamp asin(0.95) vs 0.967).
4 low: Albatross 60 m/s Full: camera rel speed 2.4 -> 35 m/s in a frame (_airPull exponential, skycine.js:1571; _planOrbit skips first 3 samples :996).

## WHERE YOU ARE
- DONE. Report docs/dev/reports/JUMP2-FIX2.md. Final code: para3 100/100, mp-test 3,35 32/32, smoke 73/73 (770 dc), save-test pass,
  dry-run --dlc 51/51, validate-story 0 problems, d20 x2 pass (3.2/3.4 m, hp 100), low airliner bails 20/35/49o/49/80 all hp 100.
- step 6: para2 99/100 (the 75 m roof check measured when the film had gone, not when the keys came back: test fixed to read
  skyHold, 0.05 s polls). mp-test --only 3,35 32/32. mppass.mjs (exitPassenger offline): airliner out at door z 15, 48 m/s, never
  in the wing; Sparrow z 0, 21 m/s (unchanged). validate-story 0 problems. node --check all 7 files. skycine tick's look ahead
  now every 3rd frame (c.way/c.wayN); _clearAlong moved above courseBlocked's doc. FINAL chain running in background:
  para3, smoke (TARGET unset), save-test, dry-run --dlc (logs para3/smoke/save/dry.log in scratch). Then d20.mjs (copied), report.
- (prev) step 5: para1 100/100. Films looked at: Ftl, Ftc (climb 9 + bank 24), Ftr (roll 90), Fsp, Fal, Kr49/Kr75 (roof). Found + fixed:
  eject.js fire(): props still live from an ejection a moment before were never prepared for the new jet (_prepare skips props in
  use) -> no canopy, Jay up through the closed glass (RECHECK's tpr and my tr90/Ftc had props 1): re-prepare after stop() when they
  were live. Plain bails keep z 0 (v3.2.0 framing) except the low-wing airliner (door z); door beat uses the sill z. para2.log running.
  Next: mp-test 3,35, smoke, save, dry-run, validate, d20, report.
- (prev) step 4: para-test additions written (JUMP2-FIX2 block after DOOR-FIX's tower checks: roof 49 m / 75 m, seat key Off 49 / Full 44,
  roll +-90 handover pop, airliner 60/90); para1.log running. mp-world.js passenger bail: same door z + keep. Next: para-test result,
  dense films (Talon level, Talon climbing+banked, Sparrow, Albatross, low Skylark), mp-test, smoke, save, dry-run, validate.
- (prev) step 3: all 4 fixed and re-filmed (1: k47 dz1..8 all live hp 96 = v3.2.0; 2: rT47o opens at the kick; 3: tr90 vr 0 at handover;
  4: dAlF relStep 0.22, aim 185, body >= 3.3, Jay never in the wing). Next: regression films vs RECHECK logs (cmpsum.mjs), para-test additions, full checks.

## Done
- step 0: read docs, RECHECK report/notes, FIX report.
- step 1: reproduced all 4 (scratch film2.mjs = RECHECK's + dz/dx + sw/ap/so/plan fields; SCN pre:0 needed for rK/rT/tr90):
  1: Skylark 49 m 40 m/s heading +z, dz 2..6 from HOME: dead on the 30 m roof (z~107+); dz 1 / 8 survive; v3.2.0 (scratch v320/) survives all (hp 96).
  2: Talon Off 49 m Space at 0.57: dead (rT47o).
  3: roll 90 pre 0 or 4: orbit start pops 0.455 m (27 m/s) and 212 deg/s at t 0.767.
  4: dAlF: planner picked wide=2 (emid -1.05, dip under him) and passed under the swept wing between engine and gear;
     _inAircraftAt's wing slab only covers +-2.2 m round the tip probe's z; early samples (i<3) not counted; pull 1 -> 0.6 at 10/s.
- step 2 code:
  - skycine _clearAlong(x,y,z,vx,vz,len,lanes): y over the highest _surfaceBelow straight under and along the way (5 m steps, +-3 m lanes).
    doorBeat: door needs min(agl, along sp*(leap+0.35)+8) >= 45 (kind from it); seat film needs min(agl, top, way, way+top-agl) >= 45.
    _onSkydive: agl = min(skyAgl, along hs*0.6+6). tick exit: also along hs*0.8 (1 lane) < 22.
  - player.js ride: parachute (or jump if unbound) consumed -> ej.chute; _ejectKick opens the canopy if ej.chute. ej.chute: false in eject().
  - skycine orbitEl(e0,e1,emid,k) (tanh-eased limit ORBIT_TOP 1.48 beyond max(e0,1.2) / min(e0,-1.2)); e0 clamp 0.95 -> 0.99; planner + _eval use it.
  - models/albatross.js: WING sections const (used by k.wing) + UNDER_WING box; VH.AircraftDefs.albatross.wing = {sections, under}.
    skycine _inAircraftAt: swept wing from sections (+0.6 chord, +-(t*c/2+0.7) height) and the under box.
  - planner counts samples from i=1 (was 3). _airPull: critically damped spring (W 16 in / 4 out, _airPullV), reset on start/cut.
- step 3 (finding 4 deeper): Jay himself went through the airliner's wing and gear (head/pelvis inside the wing 3-4 frames):
  vehicles.js _jumpOut put his physical start at the aircraft's middle (loc z 0), the drawn ride lerped him back 15 m from the
  front door into the wing root. FIX: _jumpOut starts him beside the door he used (db.sill.z, or air.doorZ on a plain bail),
  and from a plane whose model has a low swept wing (VH.AircraftDefs[type].wing: the Albatross) he keeps 0.8 of its level speed
  (was 0.35), so the wing, engines and gear pass over him only once he is well under them (60/90/115 m/s: 0 frames in the wing).
  _clearOfAircraft's lead now uses _relOffset (from him) not the aircraft's own speed (that false-flagged the airliner). Planner wide=3
  (rise over) tried and dropped (not needed; keeps planner cost). TEMP DBG hooks removed.
- step 4 regression (cmpsum.mjs vs RECHECK logs): tl60, tr90, trm90, tr180, tc12, dSpFh, dSpSm, dSkF, dSkS, dWaFh, dWaSm, spW, toff: same
  numbers (ts rate 2.32, aim <= 200 Full, inAir 0). dAlF old relStep 0.587/aim 244/relAcc 2116 -> 0.221/185/140; dAlS 0.555/334/inAir 1 -> 0.383/312/0.
  Low: rS47-75, rT47-75, rK47x/y, rK62, rK75, rK75b, rA80 all live (react 0.3). Talon 47-75 m at HOME +z: no eject film now (roof within
  0.6 s ahead), seat + Space at once -> lives hp 100.
