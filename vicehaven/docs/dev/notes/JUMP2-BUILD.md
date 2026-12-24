# JUMP2-BUILD notes (PARA.md point 13: quick door, slow-mo as he falls, Talon ejection seat)

Base f7592e5. Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/JUMP2-BUILD/

## Done
- (step 0) Read COMMON, PARA (points 7-13), reports PARA-CINE, DOOR-BUILD, DOOR-CHECK, DOOR-FIX; code skycine.js, player.js door beat.

## Next
- Worktree of v3.2.0 (25613b0) and film both v3.2.0 and v3.2.1 from Talon and Sparrow (every 1/15 s real, ts + camera speed per frame).

## Step 1: what he compared (films in scratch shots/v320-*, v321-*; logs v320.log, v321.log; film.mjs, sheet.sh)
- v3.2.0 (worktree scratch/v320 at 25613b0): F = out at once; time 1 -> 0.3 over 0.32 s real from F; shots door 1.0 / wide 0.95 / sweep 0.9 (+glide out); control back at 2.9 s (Talon 85 m/s) / 3.45 s (Sparrow hover). max ts step 0.055/frame.
- v3.2.1 (f7592e5): leave at 2.62 s real (time 0.85 through the door), orbit 2.63-4.42, wide, sweep, control at 6.7 s. Talon: he stands on the fuselage top for ~1.5 s (doorOut/sill/face shots), face close-up hold, then orbit under the wing. Clunky as he says.

## Step 2: built (first pass, films t1/s1/k1 look right)
- player.js: DOOR_BEAT full 0.8 / short 0.42 / quick 0.5 s, look 9 (never); EJECT {fire 0.12 (eject.js FIRE), rise 0.6, height 14, pelvis 0.93}; eject(v), ejectNow(), _ejectKick(), _ejectVisual(); _startSky takes this._ejectNext as parachute.eject; _skyStep launch block (scripted vel, kicks at T or on skip/knock after fire+0.2); updateVisual hook before _skyVisual; ledge-grab guard.
- js/vehicles/eject.js (new, script tag after entry.js): VH.Eject = vehicles.eject: seat prop (Kit geometry, jet's paint material), canopy prop (entry.canopyOf(v).lift in the jet's glass), compiled into post.sceneRT on vehicle:enter; fire/kick/seatTo/update/stop/live(); motor flare + smoke trail emitted from seatTo.
- entry.js: canopyOf(v) (keeps gm.userData.fullGeo); buildDoor uses fullGeo. aircraft.js: talon air.eject {z 2.45, y 2.02}. vehicles.js: this.eject, update, clear. models/talon.js: cockpit tub + coaming (matte kit). mp-session.js: 'en' on player:eject fire.
- skycine.js: DOOR_SETS (handle->doorOut / doorOut), LEAP_PLANS orbit only (2.15 Full slow), EJECT_PLANS (launch 'kick' + orbit), DOWN_TIME 0.45; doorBeat eject branch (Off: eject without film); _onSkydive guard; _start eject frame (c.side = flip, ly0); tick: leapAt for eject at T-0.16, _launchSprings (look ω45), 'kick' cue; _launchY (Hermite, camera from rest, rests over him at the top); _planOrbit rewritten: starts from the camera's last place (_lastRel/_lastLook/_lastFov/_lastRoll, recorded in apply), ends at the normal camera (retargeted per frame in _eval from _normPos), span 0.9-2.1 pi, score clear + near 3.5 rad; orbit not a cut; 'launch' own (skips own aircraft); skip -> ejectNow.
- Numbers (Full, slow): Talon control 3.5 s, max ts step 0.039/frame, max turn 4.9 deg/frame, Jay <= 12.4 deg off centre in the launch; Sparrow/Skylark leave at 0.78 s at ts 1, control 3.55 s.

## Next
- check smoke trail after moving _burn into seatTo; Short/Off/skip/wanted/night/Warden/Albatross films; para-test updates; full checks.

## Step 3: para-test updated, 80/80 (log scratch para2.log)
- Door checks rewritten for point 13 (out <= 0.85 s at ts 1, <= 2 shots, orbit 180+ while falling, 3-4 s, ts step < 0.05); Talon dropped from the door list (Warden moving + Skylark set 1 added); Talon ejection checks (props 2 then 0, glass cut, launch ts 1, rise >= 10, kick 0.6-0.9 with jet 20 m+ away, orbit 180+, 3-4.2 s; Off/Short/wanted/skip/scene; quit to title removes props); guns check on the Warden; tower checks moved nearer (55 m; mid-beat 30 m at 0.3 s), y base+90.
- Fixes from it: orbit 'low' candidate (emid -1.05) for hover helis on Short/quick (camera was in the Sparrow's box); skip-kick keeps the launch camera height (ej.tk).
- mp-test 35: added the Talon online check (ejectQuick, ts 1, no hold, out, rise > 6, props 2, B sees canopy > 0.5). Not run yet.

## Step 4: films b2 (Talon night, Sparrow Short, Warden night moving, Albatross over the sea) looked at; mp-test 3,35 31/31; d20 for real passes both runs (d20.log); shader trace (hitch*.log): the eject's only first-frame build is the same depth program v3.2.0's jump builds (Jay, pre-existing); props no longer cast shadows; fx pools compiled with the props. Handle shot's look steadied (40% doorway middle).
## Next: smoke, save-test, dry-run --dlc, validate-story; final dense films Talon + Sparrow; report.

## Step 5 (done): final fixes and checks
- Orbit planner: abandoned helis predicted easing to a 4.5 m/s drift (aircraft.js _abandoned) and sinking; timing uncertainty (x0.75, x1.3); first 3 samples not counted; a short way round (>= 100 deg) only when the long way meets the aircraft (o.short); doorOut always ahead of the door (orbit ~230 deg, not ~330). Seat drag 1.6/s horizontal (it no longer comes back past the camera).
- para-test harness: police reset right after the Warden's burst (an arrest via main.js arrested setTimeout cut the next walk-in short); bailFrom enters the spawned aircraft and logs/seats if the walk-in is cut short.
- Final: para-test 80/80, mp-test 3,35 31/31, smoke 73/73 (776), save-test pass, dry-run --dlc 51/51 and validate-story 0 problems (before the last cinematic-only edits; no mission files touched). Worktree removed. Report: docs/dev/reports/JUMP2-BUILD.md.
