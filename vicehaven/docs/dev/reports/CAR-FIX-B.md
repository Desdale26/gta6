# CAR-FIX-B report (Dec 23)

**Scope (CAR-AUDIT Part 3):** DEFS of peregrine, zephyr, vireo, drifter, torrent, ironclad, lowrider, porter, medic, mesa, scout, bulwark, hauler; fleet.js kit (bus, monster, bintruck, icecream, kart, tractor); bikes.js (5); airsidecars.js (firetruck, follow-me, caterer, bagtug). Full log: docs/dev/notes/CAR-FIX-B.md.

## What I built (js/vehicles/carmodels.js unless named)
- **Road cars** (DEFS vireo :2599, ironclad :2714, porter/medic :2770 + vanBay :2828, mesa/scout :2874, zephyr :3000, drifter :3225, lowrider :3260, torrent :3394, peregrine :3503; helpers outlineBlade/fineGrille ~:3452/:3489):
  - Profiles: wings stand over the wheels, so the arches have metal and no tyre shows through a bonnet. Profile crossings are 0 everywhere.
  - Lamps, mouths and grilles have depth, bars and frames (fineGrille). Splitters follow the nose. Intakes and scoops are slatted.
  - Bumpers, skirts and sills sit clear of the arches, and the seams sit at the real door cut.
  - Mirrors sit on the shoulder with short arms (0.035–0.045 m), so from above they no longer read as rods.
  - The lowrider's windscreen is see-through glass, and its open door shows the cockpit.
  - Van rear windows look into a lined load bay (shelves and parcels; the ambulance has a cot and cupboards).
- **Top view (the user's third screenshot):**
  - Side-window feet and belt mouldings moved above the shoulder: peregrine .845, zephyr .915, vireo .975, plus the rear windows on torrent and ironclad. Before this they stretched over the shoulder top as shards.
  - Windscreens now start where the cabin rises (`wsT`), so they no longer spill over the wings.
  - Zephyr rear window shortened. Drifter's rear side window moved off the deck.
  - The Peregrine's rear-deck fin is now six pairs of louvres, and its side scoop sits fully behind the door cut.
- **Kit vehicles:**
  - Hollow cabs with see-through glass (`seeGlass()`) and interiors on the bus, monster, bintruck, icecream and firetruck.
  - Bus wheel openings are now rounded, with 22 seats.
  - Floating parts reattached: lamps, steps, mirrors, the light bar, flasher spots and bike lamps.
  - Z-fight fixes on the monster's flames and rocker and on the firetruck's shutters.
  - Minor fixes, check only: bay.js fishing-boat band and airside.js tug wheels.

## Verified
- **Carcheck fixb5 (13 road cars):**
  - Draw calls are 5/3/3 on every car (no more than before), and degenerate triangles are 0.
  - Z-fight is down on vireo (7.2→3.2‰), zephyr (6.3→2.4), drifter (5.6→3.3), ironclad (7.0→4.7) and peregrine (6.4→5.0).
  - Triangles: peregrine 8654, zephyr 7886, vireo 8018. Most of the rise over v3.2.0 comes from the shared glass and interiors.
- **Scratch node checks:**
  - No seat or head rest pokes out (poke.mjs).
  - Window feet sit above the shoulder (sill.mjs).
  - Glass spill is ≤4.6 cm, at roof-curve corners only (spill.mjs).
  - Mirror arms are seated 2–6 cm into the body (mir2.mjs).
- **Sheets I looked at:**
  - fixb4: every road car by day, night and `--user`.
  - fixb5: zephyr, drifter and peregrine by day, night and in every colour.
  - fixb6: peregrine user-top, user-front, user-side, glass-side and door-open.
  - fixb3: top views of all 28 models.
  - The Peregrine's user-top view is clean now: no shards, no poking seat backs and no spill; the dash and wheel show through the glass.
- **Tests:**
  - Smoke 73/73, and save-test all passed.
  - `mp-test --only 3,16,29`: 20/20. A first run hit a page error, "Identifier 'AGES' has already been declared", from js/data/voice-cast.js, which VOICE-BUILD was editing at the time. The rerun was clean.

## Left / rough
- **Open doors on my tumblehome cars** (peregrine, vireo, zephyr): thin dark gaps run across the door skin just under the belt, where the door outline crosses the shoulder fold. This was already there in fixb2. It is in the shared door-cut code (CAR-FIX-A's); see fixb6/peregrine/day-door-open.jpg.
- **Drifter mirror:** the arm still lies about 20 cm across its wide shoulder.
- **Carcheck lights asymmetry** (peregrine 27%, zephyr 20%): the headlight tessellation is not mirrored exactly. Both lamps look the same in the shots.
- **Black wings** on vireo and drifter stay black (styling). Both are within the car's width.

## Edits outside my own blocks (all in carmodels.js; noted for CAR-FIX-A)
- `Ctx.mirrors` :1974: the arm starts at the skin at its own height.
- `buildBody` :2494: `seeThrough: see || !!d.openGlass`.
- `addInterior` ~:2324/:2340: `d.seatX`, and the floor and dash start at the glass foot when `wsT` is set. Default cars are unchanged.
- Door code: `d.openDoor` at :3626, :3793 and :4110.
