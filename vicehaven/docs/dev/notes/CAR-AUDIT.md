# CAR-AUDIT notes (running log)

Started Dec 23 (Sydney) on v3.2.0 (commit ecf18fe). Read-only on game code; I write tools/carshots.mjs, tools/carcheck.mjs, docs/dev/perf/car-*, scratch.

## Steps
- [x] Read COMMON.md, CARS.md, the user's two Peregrine shots (docs/dev/perf/car-user/).
- [ ] Map the code (carmodels.js builders, DEFS, INFO, LOD, doors; other vehicle files).
- [ ] tools/carshots.mjs
- [ ] tools/carcheck.mjs
- [ ] Shoot + check every model, look at every sheet.
- [ ] Catalogue + A/B split -> report.

## Dec 23 — tools/carshots.mjs built and tried (peregrine, halcyon; day, night, --user)
- Lot: runway 09/27 at (-200, -1450), heading 0; boot ~27 s, ~12-17 s per model day set, ~7-9 s night.
- --user reproduces his two views at the real Mercy General Peregrine (-378.65, 118): docs/dev/perf/car-shots/test/peregrine/user-*.jpg match his screenshots.
- Day/night sets spawn the palest palette colour; colours set does every palette colour + Pearl White/Gloss Black.
- Code map so far (carmodels.js): MeshData.tri winds to agree with vertex normals :112; contour :216; extrude :320 (caps via ShapeUtils.triangulateShape :365);
  deform :385; Surface ray-cast (face normals, hits[0]) :417-455; projectPatch :481; PartBuilder :639; COL :75 (glass 0x0f161c opaque in trim material);
  paintParams :906; wheelGeometry :997; LODQ :1116; bodyDeform :1121 (nose/tail pull-back sstep over endLen: folds if nose*1.5 > endLen);
  greenhouse :1180; Ctx detail kit :1190-1366 (headlight :1259, grille :1295, seams :1310, mirrors :1325 arm = black rod); addGlass :1369 (glass opaque, no interior);
  addArchLiners :1432; buildBody :1468 (arches appended to the body contour :1477 — an arch taller than the body line cuts through the bonnet);
  DEFS from :1617, peregrine :2353; INFO :2396; doors :2437-2680; farTrim :2695; CarModel :2760 (7 calls: paint, trim, lights, 4 wheels; far 3); setFar :3046.
- Other models: fleet.js kit (monster, bus, icecream, kart, bintruck, tractor), bikes.js (kestrel, roadhog, gravelrat, nippy, mudpup), aircraft.js + models/ (skylark, albatross, talon, sparrow, warden),
  tank.js (bastion), airsidecars.js (bagtug, caterer, followme=Mesa, firetruck), scenery: bay.js boats (ferry, yacht, motor, fishing, jetski), airside.js gseGeometry (tug, cart, belt, cater, fuel, stairs).
- NEXT: tools/carcheck.mjs.

## Dec 23 — tools/carcheck.mjs built; full run docs/dev/perf/car-check-before.{json,md} (55 models)
- Own BVH ray caster (14 view grids 48x48), components by welded position, parity inside test, silhouettes via a render target.
- ROOT CAUSE found (shared, extrude() :320-381): the side cap's earcut triangulation of the inset contour emits zero-area triangles and
  chords along collinear straight runs (contour() splits straight runs into maxSeg pieces: exact collinear points). MeshData.tri() :112 drops
  the zero-area ones, so the cap no longer shares those boundary vertices with the bevel ring -> T-junction cracks along the cap/bevel seam
  (halcyon 42 open edges, peregrine 102, straight from extrude before any deform; deform opens them). Probe: scratch probe4.mjs.
  Also the inset (mitred) contour self-crosses at sharp arch/sill corners (halcyon 1, peregrine 6 crossings).
- carshots full run (day, night, colours, user) started in background -> docs/dev/perf/car-shots/before/.

## Dec 23 — looking at day sheets (before set)
- vireo: smeared glass (cabin through glass), side intake flat black cut-out, diffuser fins hang below bumper, LOD2 nose/intake pop, wreck = tartan noise.
- halcyon: A-pillar white jagged spike through glass, taillight wraps the rear corner (red hooks on side), LOD2 face changes, chrome grille reads as pale slab.
- pipit: LOD1/2 side windows vanish (projectPatch returns null on any ray miss at the coarse cabin), glass top edge jaggies.
- ironclad / mesa / tern / sovereign / halcyon: grille() surround is a FILLED rect lifted 9 mm (off .003 + thick .006) and the grille 6 mm -> grille buried under the surround = flat chrome/white slab (Ctx.grille :1295-1300). Ironclad chrome bumpers float ahead of the corners and stick out sideways.
- porter (and medic): side rub strip (rect left y .62, 4.4 m) slices across the front wheel opening as a black blade.
- mesa: taillight at x .95 wraps around the corner -> red line along the bed side; bumpers float 4 cm off.
- interceptor: POLICE DOOR LIVERY MISSING (side view lights share 0.9% = same as plain halcyon): rect('left', .02, .61, 1.86, .64) top-front corner ray (z .95, y .93) passes over the waist ahead of the cabin -> projectPatch null. Roof white panel half buried, jagged.
- zephyr: arch breaks bonnet (-2.6 cm) + profile crosses 4x, bonnet vent black blob, door seams/horizontal seam lines, diffuser fins hang down, wing black slab, glass smeared white.
- tern: grille OK-ish (grey surround), LOD2 front side window gone; sovereign: grille buried under surround (pale slab, vbars only on top), A-pillar jaggies.
- bulwark: clean-ish; LOD2 decal 'BULWARK SECURE' breaks into fragments, side window torn. hauler: fuel tank floats, cargo box 4 cm over chassis, LOD2 side window torn.
- drifter: red tow hook floats 8 cm under the nose; glass smears. lowrider: grille buried (pale slab), chrome bumpers float 8 cm off ends, taillight wraps corner.
- beater: primer door 'quad' (paint part, off 3.5 mm, nu4 nv3) z-fights the door (paint/paint 25.7 permille, streaky blue-grey bands) and takes the metallic clearcoat (reads blue); LOD2 windows vanish.
- torrent: hood blower top floats 2 cm; grille OK; LOD2 grille slab. limo = sovereign issues; LOD2 side windows torn.
- scout: LIGHT BAR FLOATS in mid-air ahead of the windscreen (box at (0,1.9,2.0) — DEFS.scout :1880); grille buried; '>' chevrons on front fender (flares() wraps the front corner, also mesa/followme).
- medic: side decal wraps rear corner (red tag), rub strip blade across front wheel (vanDetails), cross sticker on windscreen; LOD2 decal garbled.
- PEREGRINE (his car), day-nose.jpg: the four 'black holes' = 2 bonnet vents (rect 'top' x±.36 z1.75, COL.grille) + the 2 FRONT TYRES/LINERS SEEN THROUGH THE BONNET (front arch top .74 > bonnet .607 at zF: profile breaks, carcheck -14.7 cm). Splitter plate (box 1.3x.025x.3 at y .08 z 2.2) hangs 4 cm under/ahead of the nose; ducktail blade floats 16 cm over the deck; 4 exhausts at y .56 stick out over the rear plate (y .52); roof fin box crosses the engine cover (41% inside); wipers float as black rods; mirrors on long black stalks; door cut jagged.
- shadeUnder (:1466) is a hard step (ny < -0.45 -> x0.12 vertex colour): folded/downward faces and lower curves go black in triangle-shaped smears ('blotchy', 'black slivers').
- aircraft (skylark, albatross, talon, sparrow, warden) and bastion: clean stylised; minor only (no wreck look; sparrow nose ring).
- caterer: crude boxes, tiny lamps, bland (low). bagtug: see sheet.
- FIRETRUCK: light bar FLOATS 18.5 m ahead of the truck at 3.2 m: airsidecars.js:278 red.scale.z = blue.scale.z = 5 scales lamps() geometry whose position is baked at z 3.7 (fleet.js lamps :293) -> z 18.5. Visible as two dark slabs in the sky in every firetruck view (and carshots framing pulled back by it).
- kestrel: crude white blob fairings, black slabs, plate holder hangs; roadhog OK-ish chopper.
- monster: flames decal boxes coplanar -> z-fight (47.5 permille). bus: stripes coplanar with sides (63 permille), black slab windscreen, square black arch cut-outs. icecream, tractor: fine stylised.
- bintruck: decal logo ring overlaps the 'C' of CITY; rear steps float just above ground; black slab windscreen. nippy: crude blobs. mudpup: rack bars float over fenders (float 72).

## Dec 23 — probes and second carcheck
- probe5 (scratch): police rect corner (z .95, y .93) MISSES the interceptor paint -> projectPatch null (confirmed). TRACK MISMATCH: TYPES.trackWidth (:2428-2433, from plan at zF) vs the
  drawn wheels (buildBody sideX ray hit :1495-1502): peregrine 1.633 physics vs 1.393 front / 1.481 rear drawn (wheels 12 cm/side inboard: tyres sunk 13 cm into the body),
  zephyr 1.648 vs 1.515/1.535, vireo 1.591 vs 1.495/1.535, drifter 1.557 vs 1.481/1.521, pipit 1.441 vs 1.361/1.462, halcyon 1.538 vs 1.487/1.565. Wheelbase matches.
- carcheck rerun after the two-way attach test + coplanar-double-face hole fix: road-car float 0-2 (real ones: scout light bar >16 cm, peregrine splitter 4 / ducktail 16,
  interceptor push-bar lower rail 8, drifter tow hook 8, van mirror stalks 2-4, hauler fuel tank 16 + rear lamp bar 8, followme beacons 8).
- Kit models: many 1-2 cm 'floats' are decals standing proud (fine); real: firetruck light bar z 18.5, gravelrat handlebar >16 cm over the fork, kestrel/mudpup bars, nippy headlamp 16 cm, bus/bintruck mirrors 8 cm.
- night: tail lamps read orange/yellow (E.tailRun/tailBrake :2752 saturate in the tonemapper); headlight patch wraps round the corner (halcyon nose night).
- colours run restarted with --sets colours (first attempt crashed: colourShots got null cur; fixed).

## Dec 23 — catalogue, report, split (DONE apart from the closing checks)
- Full catalogue: docs/dev/perf/car-catalogue.md (S1-S20 shared + per-model ranking + split). Report: docs/dev/reports/CAR-AUDIT.md.
- Shots: docs/dev/perf/car-shots/before/ (153 sheets: 55 day, 55 night, 43 colours; plus singles; 168 MB). run.json there.
- carcheck: docs/dev/perf/car-check-before.{md,json} (second run, with the two-way attach + coplanar double-face fixes).
- Split: A = S1-S20 + halcyon, cab, interceptor, unmarked, sovereign, limo, pipit, beater, tern. B = peregrine, zephyr, vireo, drifter, torrent, ironclad,
  lowrider, porter, medic, mesa, scout, bulwark, hauler + airsidecars.js, fleet.js kit, bikes.js (aircraft/tank/boats/GSE check only).
- Closing checks: smoke running (background), then save-test.
- Closing checks done: smoke 73/73 (805 draw calls), save-test passed, node --check both tools. No game code touched. DONE.
