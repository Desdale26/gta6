# LIFT-FIX notes

## WHERE YOU ARE
DONE: all fixed/rejected, tests passed (see docs/dev/reports/LIFT-FIX.md), contact sheet docs/dev/reports/lift-contact.png,
committed (not pushed).
## NEXT
Nothing. Rough: the beam is hidden behind buildings from 140 m round Vicehaven Tower; the GPS pin covers the lift icon.

## LOG

Verifying LIFT-CHECK findings; planned fixes:
1 (high) prompt at door: interaction item flag `omni` (skips the behind-Jay cut) on skyLift items. interaction.js + skysports.js.
2 (high) dist stale: rebundle at the end.
3 map icon: glyph on a disc, cluster off (skysports.js MK.GLYPHS.skybase, MV.TYPES.skybase).
4 door hard to see far: a faint orange beam over the ring, hidden within ~15 m.
5 double label at GPS pin: mapview.js label loop skips a same-text label at the same spot.
6 checklist: hud.js ticks 'interact' only for vending/kiosk.
7 toasts overlap: reject (existing HUD stacking, not the lifts).
8 phone row without wingsuit: skysports.js phoneItems.
9 planter: reject (solid street furniture, 3 m gap along the wall).
10 bundle.mjs: --out, refuse unknown flags.
## NEXT
Implement, lift-test door check, tests, bundle, dist tests, contact sheet, commit, report.
- DONE (src): omni flag (interaction.js:65, skysports.js item), phone row, map glyph disc + no cluster, mapview GPS label dedupe,
  hud.js checklist kinds, beam (LIFT_BEAM 45 / LIFT_NEAR 22, ringMat, skysports _buildLifts + _liftDoors), bundle.mjs --out + strict args.
  lift-test 29/29 on src (new: walk on to doors + E there, 162-spot grid, beam, phone row, checklist).
- NEXT: sky-test + smoke on src, bundle, dist tests, contact sheet, commit, report.
- Beam changed to normal-blended RGBA orange (beamMat, toneMapped false; additive washed out to white at night) + lift shaders
  precompiled in _buildLifts (probe at title: built, never shown). README paragraph updated. bundle.mjs --out done.
- First dist round (additive beam) passed: smoke 73/73 (776 calls), save ok, lift 29/29, mp 49/50 (case 2 by design).
- NEXT: rerun src lift/sky/smoke, rebundle, dist smoke/save/lift/mp, contact sheet (contact.mjs in scratch), commit, report.
