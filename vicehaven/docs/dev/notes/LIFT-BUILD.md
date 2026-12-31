# LIFT-BUILD notes

## WHERE YOU ARE
DONE (committed). Report: docs/dev/reports/LIFT-BUILD.md.
- js/skysports.js: LIFTS have `door {x,z,nx,nz}`; `at` (ring centre, item, blips, GPS, phone) = door + n*2.5 (LIFT_RING).
  Doors: Vicehaven Tower south forecourt (31,-114,+z); Northgate One = skyline Coral Spire east face (-32.06,-450,+x);
  Ardent = The Wedge west face (36.5,-448,-x). Roofs unchanged.
- liftAtlas() (map + glow canvases), _buildLifts() (shared geometry, 3 meshes/lift, colliders), _liftDoors(p) (LIFT_SEE 260 m,
  ring pulse), _liftLabel(L, online). Item radius 3.2; online: enabled, label "(in the story game)", _ride toasts. Blips
  hidden online (unchanged, by choice).
- Wording: noticeboard note, wingsuit notify, phone row, map tip, ui.js What's new, README.
- Tests: tools/lift-test.mjs 22/22; sky-test 60/60 (online check updated); smoke 73/73 (787 calls); save-test passed.
- Perf: docs/dev/perf/lift-build.md (dist vs src: downtown 611->620, night 629->639, northgate 629->613 calls).
## NEXT
Nothing. Possible polish: map card title shows the type name, not the tower.
