# DOOR-FIX notes (running log)

Base 3dc3b4b; DOOR-BUILD's code is in WIP 9cc2616. Findings to resolve: DOOR-CHECK 1-10 (reports/DOOR-CHECK.md),
DOOR-REVIEW 1-3 (reports/DOOR-REVIEW.md). CAR-FIX runs alongside (aircraft.js, entry.js, vehicles.js shared: own hunks
only; one browser at a time, pgrep -f chrom). Scratch: scratchpad DOOR-FIX/.

## Status
- Step 0: read COMMON, PARA, DOOR-CHECK, DOOR-REVIEW, DOOR-BUILD report/notes. No code yet.
- Plan (order): C1 crash (skycine courseBlocked: doorBeat start + each beat step), C2 Talon canopy (entry.js: the model's
  own canopy glass becomes the panel; aircraft.js model.glassMesh), C3 pause key (skycine _press/_padCheck), C4 Warden
  arm (apply leaves visibility to the beat), C5 Skylark black card, C6 Albatross legs/over-sea, C7 Sparrow handle end +
  colour, C8 missions _scene TypeError, C9 F re-enter from 'air', C10 door panel shader warm; R1 guns in the beat
  (combat.js), R2 Warden d.wide, R3 per-frame allocation in entry.js helpers.
- Step 1 (code, not yet run in a browser):
  - C1 skycine.js courseBlocked/_blockedAlong (rays from each probe along vel, and levelled; terrain under the way);
    doorBeat: blocked for plan.leap+0.8 -> quick if that is clear, else no beat; player.js _doorBeatStep every 3rd
    step courseBlocked(v, 0.7) -> skyCine.skip()/leapNow. db.n, db.shown fields.
  - C3 skycine _press/_padCheck: the pause action never skips (menu stops/freezes the film; door: back in seat online).
  - C4 skycine apply: setVisible(player.doorBeat ? doorBeat.shown : true); player.js sets db.shown.
  - C8 missions.js _scene: endDoorBeat(false) before the fade; v re-read after the sleep.
  - C9 main.js _vehicleInput: no entry from 'air' with a parachute; entry only level with it (-2.5..height+1.5);
    vehicles.js beginEnter: _endSky if a parachute is still set.
  - R1 combat.js update: early return while p.doorBeat (no fire, aiming false).
  - R2 entry.js: d.wide numeric, eased to wideTo (begin/exitDoor 0, holdDoor 1); real doors get wide/wideTo 0.
  - R3 entry.js: profileFor cached per profile (PROFILES map, read-only), door() last-door cache (_lastDoor, cleared on
    delete/reset); reset also removes holes.
- Step 2 (code, not yet run):
  - C2 entry.js: BY_TYPE.talon cut 3.95; canopyCut (model glass split by triangle: lift = behind the cut, top half;
    stay = the rest, shared vertices, WeakMap per geometry); buildDoor canopy branch uses it (pivot at its back on
    the spine), _canopyUp swaps the model glass geometry (counted); doorway canopy: sill = hullTop raycast beside the
    cockpit, z1 <= cut - 0.05. aircraft.js:966 model.glassMesh (car pass: note).
  - C5/C7 entry.js: hullFit (per body geometry+door: 9 colour rows y0..belt, doorway grid 6x7 rays onto the hull),
    holeGeometry (lit vertex-colour cabin dark, rim darker), holeMat now MeshStandard vertexColors, paintRows (door
    paint box 8 rows, the stripe carried), slide handle by the front edge (-0.17) for aircraft.
  - C10 entry.js: warm group (door paint/glass/trim/hole materials at y -3000, compiled by the loading precompile,
    removed after 4 s of play); vehicle:enter builds an aircraft's door.
  - C6 player.js: legs (hipL/hipR) hidden while the pelvis is inside the doorway plane (non-canopy); restored at
    leap/end. skycine: full set 1 doorOut until step1 (was stepH); 'over' swapped to grip/face when agl>450 or
    over the sea above 250 m.
- Step 3 (browser, scratch DOOR-FIX/): films f1-* (tl, sk, sp white, wd, al sea set 1) looked at: Talon's own canopy
  lifts, Jay on the fuselage beside the cockpit; Skylark/Sparrow doors carry the stripe; doorway on the hull curve;
  Warden: no arm through the shut door; Albatross: no knee blobs, the over shot swapped to face over the sea.
  play.mjs (DOOR-CHECK's) p1.log: crash2 Full -> quick beat, lives (plane wrecked behind him); Esc: paused aboard, beat
  resumes; blur same; spamF/spamF2: never back in; wanted/hit/low/Off as before. play2.mjs p2-p4.log: guns 0 shots
  during the beat (Talon, Warden, fire held); Warden door eases 2.75 -> 1.3 rad on getting in; d20 started mid-beat:
  no TypeError, beat ends in his seat; obstacle 45 m ahead mid-beat: leaps at once, lives.
  Spikes of 40-60 ms in update while flying: also with no F (world streaming), not the beat (probe2).
  C10: the load-time warm group did not help (the scene is drawn into postfx's sceneRT, so play-time program keys
  differ from the loading precompile's: a pre-existing cause of world shaders built mid-film too). Replaced with
  entry._compileDoor on vehicle:enter (renderer.compile of the door pivot and hole into post.sceneRT, scene lights):
  h3.log: no door program built during the beat (Sparrow, Skylark).
- Step 4: C9 level check only from 'air' (ground entries as before: para-test's settled-heli check failed with it).
  C1 changed: a blocked course now means no beat at all (out at once, as Off): the quick beat's 0.8 s still killed
  him by a 101 m tower (the wreck goes up near him). In-beat look-ahead = the rest of the beat + 0.8 s (was 0.7 s).
  skycine: canopy 'grip' reframed (higher, further, up to his middle); a swapped shot never repeats the one before.
  tools/para-test.mjs: DOOR-FIX block (after the scene-mid-door check): aboardAt, tall (a 100 m+ collider near the
  spot), pullChute; checks: tower ahead (no beat, lives), tower mid-beat (leaps at once, lives), pause key, F
  mashed, jet guns quiet. para4.log: 70/70.
- Next: mp-test --only 3,35 (+ DOOR-CHECK's case 99), smoke, save-test, dry-run --dlc, validate-story, d20 real.
- Step 5 (checks): mp-test --only 3,35 30/30 (mp1.log); DOOR-CHECK's mp99 --only 3,99 16/16 (online: F mashed never
  back aboard; Esc no longer leaps him); d20 for real both runs (lands 3.4/3.5 m from the dome, step passes, the
  Sparrow flies off, removed, no errors); validate-story 0 problems; smoke 73/73 (768 calls); save-test passed.
  Then: the doorway grid now in the body mesh's own frame and hung on m.meshes[0] (cache per body geometry is safe
  if the body is ever offset from the root). Running dry-run --dlc; then final films, para-test, smoke again.

## For the car pass (edits in shared files)
- aircraft.js:966 AircraftModel.glassMesh (the model's glass mesh; entry.js lifts the Talon's canopy from it).
- entry.js BY_TYPE.talon cut 3.95 (the windscreen's arch on models/talon.js: the glass behind it, top half, lifts as
  the canopy). If the Talon's canopy loft or arch moves, move cut with it.
- entry.js aircraft doors (gull/slide): door paint carries the body's colour rows (hullFit raycasts the body mesh), and
  the doorway is a grid on the body's curve, hung on m.meshes[0]. Both follow the model, nothing to keep in step.
- FINAL (16:28 UTC): films f4-* (final code: Sparrow white, Skylark Short, Warden, Talon, Albatross) looked at; para-test
  70/70, smoke 73/73 (805 calls), mp-test --only 3,35 30/30, save-test ok, dry-run --dlc 51/51, validate-story 0
  problems, d20 real both runs ok, mp99 --only 3,99 16/16. Report: docs/dev/reports/DOOR-FIX.md. Done.
