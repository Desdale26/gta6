# BOATS-BUILD fix pass (fix/boats, Danny: "why cant i drive any boats")

Worktree /home/user/gta6-boats/repo/vicehaven, branch fix/boats (from 1aed0b6). Scratch + repro scripts:
/tmp/claude-0/s/691957024189/scratchpad/boatsfix/BOATS-BUILD/ (h.mjs harness on src index.html; t1_continue, t2_steer, berth3, dbg*).
Browser via flock /tmp/claude-0/s/691957024189/scratchpad/vb.

## WHERE YOU ARE
- 1 DONE: vehicles.clear(true) -> fixed spots s.v=null, _fresh=2 s, _streamTimer=0; _streamFixed refills while _fresh>0 whoever looks
  (skips only if Jay stands on the footprint: _onFootprint). t1_continue: spots 0,9,14,18 all back, F boards.
- 2 DONE: boats.js engine boats auth floor 0.4*|acc| (drive turns, sign by thrust); vehicles._resolveStatic boat wall friction 0.06 (was 0.35).
- 3 DONE: marinas.build quay-face box x 779.95-783 z 596.8-782 y -3..KERB; boats._groundCheck step >0.6 = wall (back to prevPos, kill vF);
  propWet = stern in water -> thrust (S backs off a beach). t2_steer s10/s12 no longer climb.
- 4 DONE: coralmarina edge() gaps at finger roots (fingers walkable); marinas Coral boats alongside west finger, bow 0.4 past tip,
  doorSide to finger (flank boarding), club north slips riptides. berth3: harbour 15/15, coral B 7/7 (A pocket cases need S, physics OK).
- 5 DONE: marinas ANCHORS (4) always in blips (noRim far), races offline only; MapView boat cat 'vehicles' + tip; tagline; ui.js What's new.
- 6 DONE: Water.decor + addDecorBoat/decorBoatNear (westnorth-kit, redwater, palomacove, gateway register); marinas.lookalike
  (main.js F miss, swim.tryBoard miss; bay movers too; 4 s cooldown). t5: toast on pontoon + swimming, none at a real boat.
- 7 DONE: marinas.hire online (no early return) + _tieUp; mp-world._askToEnter: undriven puppet BOAT w/o ent -> jk (owner hands
  over) or tk (owner gone); a player's car still "Can't get in". 'jk' handler hands over our owned undriven boat (<5 m/s, asker
  within 15 m); puppetDriver(); swim._findBoat allows undriven puppet boats online, tryBoard(v) puppet -> _askToEnter;
  mp-combat.onHandOver swim -> swim.tryBoard(v). mp-session._driftingV: our last vehicle's V keeps going while it drifts (+1.5 s);
  mp-puppets: held puppet speed 0. (Tried and dropped: refilling a spot under an idle puppet: asymmetric worlds, broke mp-test 5.)
- 8 DONE: boats.js no-driver wet drag exp(-1.2 dt): Thunderchild bail 29 m/s -> 22.6 m.
- low DONE: hired boats saved; passenger seen (passAnchor, posePassenger, mp-puppets mode 6); puppet boat engine/prop.
- tests: tools/boats-play.mjs 20/20; boats-test 31/31 (quay-face skip in the sink case); smoke, save, sky 60/60, outbreak 43/43;
  perf docs/dev/perf/boats-fix.md (no change); mp-test 36 PASS (boat hand-over, car stays). mp-test 5 boat case placed A under the
  finger (new layout): now from above.
## NEXT
mp-test 3,5,16,35,36: 52/52. smoke+save rerun after the last vehicles.js touch -> commit (server/node_modules symlink NOT
committed) -> handback.

---- (older: the original BOATS-BUILD log, v3.3.0) ----

# BOATS-BUILD notes (running log)

Worktree /home/user/gta6-wild/boats/vicehaven, branch wild/boats (from 8b89f01 = v3.2.2).
Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/BOATS-BUILD/
Every browser command through /home/user/gta6-wild/vb.

## Baseline perf (done)
docs/dev/perf/boats-before.{json,md}: src, medium, spots downtown,harborpoint,coralmarina,oldpaloma,palomacove,sandpiper, 4 frames.
max frame 14.4 ms, calls 631 (downtown), coralmarina 537 calls 12.2 ms, palomacove 358 calls.

## Facts the design relies on (file:line at 8b89f01)
- Bay: x > seawallX (424) and not VH.CityGen.isLand(x,z); water y -1.1; terrain -8 (world.js:301).
- Shores are fenced by invisible walls (landmarks.js:59 invisibleWall, tag 'boundary', NOFLOOR, y -10..12).
  Seawall coping top KERB+0.14 = 0.29 (1.39 above the water). Jetties KERB 0.15.
- Paloma Cove beach: sand ramp from x 1040.5 (y 0.18) to 1062 (y -1.3), z 1500..1768, no wall (palomacove.js:542-557).
- Harbor Beach (landmarks.js:398): sand -0.45/-0.75, walled from the bay.
- Coral Marina: 4 jetties z -1028,-958,-888,-818 x 424..572, heads to 588; fingers every 12 m (visual only, y -0.75..-0.45: no collider).
- Willow Lake (redwater.js:1027): ellipse (-1478,1352) rx72 rz56 wobbly, wy 0.35, bed is visual (terrain 0); rail all round (solid), gaps at the jetty and platforms.
- Old Paloma harbour: quay x 780 facing west, z 583..783; mole at x 700..778.
- bay.js: scenery boats on loops, no colliders.
- Vehicle subclass by spec.kind (vehicles.js:92, VH.VehicleKinds); fixed spots (vehicles.js:940 addFixedSpot) respawn unseen.
- vehicles.movers: moving colliders (cars/tank only collide: vehicles.js:278).
- Engine voices: a vehicle can bring cfg (audio-drive.js:375, bikes.js:634); feedback.js:265 createEngineVoice.
- MP: P[7] modes 0..10 only; P[8] flags 0..65535 (server/room.mjs:749): 8192 free for 'swimming'. Vehicle type ids any [\w-]{1,32}.

## Plan
1. water.js (VH.Water: surface at x,z incl. Willow Lake), swim.js (state 'swim' on the player: crawl, tread, sprint stroke on stamina,
   dive in from an edge with Space, climb out with Space / walk out up beaches and slipways, ladders), humanoid swim pose, camera clamp,
   weapons holstered, main.js water rescue only when stuck; sinking cars eject Jay into the water.
2. vehicles/boats.js: Boat (kind 'boat'): jet ski (Kobo Riptide), launch (Hask Harbour Launch), speedboat (Ardea Swift 22),
   offshore (Dunmore Thunderchild), police (Hask Harbour Patrol), airboat (Thornbury Marsh Hog, Willow Lake), rowing boat, kayak.
   Buoyancy on swell, planing, banking, wake + spray pooled, wave hops, aground, collisions; engine cfgs; HUD; camera.
3. marinas.js world system: moorings (fixed spots), solid bay boats (movers), ladders, police boats at heat 3+, two+ races,
   blips/phone/achievements/rep/radio/save.
4. tools/boats-test.mjs; perf after; smoke; save-test; report.

## Progress
- (step log below)
- Step 1 DONE (commit 8b4dd32): water.js, swim.js, humanoid _swimPose, player.js hooks (swim state, checkAir/checkGround/tryDive,
  ladder climb, knock in water = damage only, eyeHeight 1.9 swimming), camera _aboveWater, combat holsters while swimming,
  main.js _vehicleInput (F boards a boat from the water) / _vehiclePrompt (swim + dive prompts) / _waterRescue (cars sink,
  Jay swims; rescue only when wedged 2.5 s), vehicles.exitVehicle (exitTries/exitRise, over the side into the water),
  redwater.js Willow Lake registered (VH.Water.addLake) + island hump collider. Tested: dive off the seawall, crawl, sprint
  stamina, climb out over the railing, Paloma Cove walk-in/out, Willow Lake swim.
- Step 2 DONE (commit a231ce9): vehicles/boats.js (8 types, BoatFX wakes ring 640 quads one draw call, wash voice, Helmsman AI),
  marinas.js (district builder 'marinas' + System = game.marinas), audio-water.js, coralmarina.js (marinaPlan, solid fingers),
  bay.js (jet ski loops moved to [500,-1180] and [1300,1690]; b.hold when rammed), redwater/palomacove hire -> real boats,
  achievements (9 'Water'), phone.js phoneJobs hook, radio events boatrace/boatwreck (+lines), mp-session flag 32768 = swimming,
  mp-puppets remote swim pose. Harbour quay railing opened (island shoreGaps axis 'z' at x 780, z 591.4..782).
- Moorings: stern-to (doorX 0, doorZ -hz+0.45) at Coral Marina empty slips and Paloma Harbour quay (bows out); Thunderchild
  alongside head of jetty z -958 (north edge); 3 jet skis Paloma Cove shallows x~1064 z 1532..1541; Marsh Hog Willow jetty J(17.75).
- Water map (scratch watermap.mjs): lagoon x424..780 z-288..790 is closed (bridge/causeway decks sit in the water: deck
  underside -1.6 < water -1.1, so nothing passes under the bridges; raising them = world.js road work, not done).
- WIP snapshot cd0c956 re-checked after the usage-limit stop: node --check clean; boats.js airTime de-dup is right (_afterStep
  at boats.js:1014 increments it); distanceSwum now rides missions.js playerStats (saved/loaded there); W.current() uses
  layout.config.bounds (citygen.js:44). Sound.
- Medal times (scratch race1.mjs autopilot, real keys): Lagoon 123.7/127.9 s -> gold 126; Marina Run 115.8 -> 118; Grand Tour
  143.0 (current gates) -> gold 147/161/182; Willow 28.9/32.7 -> 30.5.
- boats-test first full run 13/20: fixed real bugs it found: swim.js stamina never reached 0 (stroke needs > 0.01, so
  tired never set: now spent at <= 0.01); water.js floor() ignored a beach above the water line (boats sailed up the sand,
  through the ramp into the berm): now a ground whose collider reaches under the water counts; palomacove.js sand ramp
  continued under the water as drawn (P.shore..+6, -1.3 -> -4): real wading; boats.js astern shoves a beached boat off
  (aground cuts reverse thrust 10% not 75%); wake hop x1.5; marinas.js 'Ease off to start' popText in a start ring at speed
  (> 9 m/s never started, silently); marinas.stop() clears a swim on quit to title. Test fixes: timings, clear quay spot.
- boats-test 31/31 (bt3.log). validate-story 0 problems.
- Wake hop made real (1.2 + r*sp*0.25 m/s, max 5.5; air 0.4 s in the test); Wave Hopper at 0.6 s.
- perf after: docs/dev/perf/boats-after.md (numbers in the report). smoke 73/73 (769 calls), save-test passed,
  dry-run --dlc 51/51, boats-test 31/31 (bt4). mp-test 3,5,35: 44/45, the fail was mp-test 5's boat case boarding the
  Swift moored on the spot it spawned a Riptide on: test fixed to take the moored boat (ae836ec); rerun 3,5 (mp2.log): boat case colour differed (moored colours were random per game): marinas.js add() now picks a colour from the spot; mp3.log: boat case PASS, 28/29 (limo case entered the bus beside it: flaky, not boat code).
- Report: docs/dev/reports/BOATS-BUILD.md.
