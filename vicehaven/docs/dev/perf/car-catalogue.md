# Car-model catalogue (CAR-AUDIT, v3.2.0, Dec 23)

Every defect found on every vehicle model, worst first, with the picture that shows it, the root cause and the fix.
Pictures: `docs/dev/perf/car-shots/before/<model>/` (`sheet-day.jpg`, `sheet-night.jpg`, `sheet-colours.jpg`, and each tile as
`day-<view>.jpg` / `night-<view>.jpg` / `colour-<hex>-<view>.jpg`); views are front, front-left, left, rear-left, rear, rear-right,
right, front-right, high, nose, tail, wheel, glass, glass-side, door-open, wreck, lod0/lod1/lod2. His own two views of the Mercy
General Peregrine, reproduced in the game: `peregrine/user-front.jpg`, `peregrine/user-side.jpg` (they match
`docs/dev/perf/car-user/`). Numbers: `docs/dev/perf/car-check-before.md` (table) and `.json` (places). Re-shoot with
`node vicehaven/tools/carshots.mjs --only <id> --label <you> [--night] [--colours]`, re-check with `tools/carcheck.mjs --only <id> --label <you>`.
All line numbers are js/vehicles/carmodels.js unless another file is named.

## Baseline for "no slower" (carcheck, as the game draws them)

Road cars (carmodels.js bodies): **7 draw calls near** (paint, trim, lights, 4 wheels), **3 far** (setFar 1 and 2).
Triangles near / far-2: vireo 5806/1590, halcyon 5538/1516, pipit 5328/1462, ironclad 5742/1626, porter 5710/1576, mesa 7142/1642,
scout 8018/1750, cab 5814/1600, interceptor 6570/1668, zephyr 6496/1548, tern 6448/1626, sovereign 7066/1628, bulwark 7604/1650,
hauler 5162/1194, medic 6446/1672, drifter 5846/1586, lowrider 6282/1614, beater 5500/1514, unmarked 5902/1588, limo 12318/2196,
torrent 6744/1674, peregrine 6074/1582, followme (Mesa + sign) 7602/2102 in 10/6/6 calls. +30% of these is the budget.
Kit models (one mesh per part group, no far LOD): bus 11 calls 2848 tris, bintruck 12/3320, firetruck 12/2868, icecream 10/6598,
monster 9/5604, kart 8/1904, tractor 8/4476, bikes 8-9 / 2752-4924, skylark 5/14752, albatross 5/15036, talon 5/17928,
sparrow 6/5616, warden 6/9756, bastion 10/11664, bagtug 4/1304, caterer 6/1916; boats 2 calls, apron GSE 1 call each.

## Part 1 — shared builder defects (one fix repairs many models)

Ranked by how bad they look. "All road cars" = the 22 DEFS bodies plus the follow-me Mesa.

**S1. Glass is a flat black slab, no interior.** All road cars, every glass tile (e.g. `peregrine/day-glass.jpg`, `halcyon/day-glass-side.jpg`);
carcheck glass share of the front view 7-32%. Cause: windows are opaque trim patches in the one shared trim material
(`COL.glass` 0x0f161c, :75; `trimMaterial` :894; `addGlass` :1369) laid on a closed cabin shell, so nothing behind them can show;
the cabin interior exists only while a door is open (`interiorGeometry` :2621). Fix (A): give glass its own mesh and material
(MeshPhysical or Standard, transparent, tinted, low roughness, env reflections, `polygonOffset` so it always beats the pillars, no
shadow); cut the window openings out of the cabin shell (the door code's plane clipping, `doorPlanes`/`splitGeometry` :2476/:2503,
already does exactly this for door outlines); keep a cheap interior (tub, seats, dash, wheel: `interiorGeometry`) in every lod-0
body, merged into trim. Pay for the extra call by drawing the four wheels as one mesh (per-vertex wheel index, spin and steer from a
small uniform array, or an InstancedMesh): near 7 -> 5 calls. Keep `model.wheels[]` with its `pivot`/`spin` objects (vehicle.js
:676-681 steers and spins them; MP puppets drive the same model) and copy their rotations into the merged mesh each frame without
allocating. Far LOD: opaque tinted glass merged into `farTrim` (:2695), 3 calls.

**S2. The cabin pokes through the glass (white or black jagged smears, "dark smears").** All road cars: `halcyon/day-glass-side.jpg`
(white spike down the A-pillar), `vireo/day-glass.jpg`, `zephyr/day-high.jpg`, `pipit/day-tail.jpg` (wavy top edge). carcheck
"buried" 18-47 per mille and glass pieces 29-44% inside the shell. Cause: `addGlass` projects coarse 7x3 (sides 4x2) grids 4 mm off
the hit normal (:1372-1402, side windows :1418-1428); between grid points the rounded cabin bulges above the chords; the patch edges sit on the cabin's
bevel where it curves away. Fix (A): with S1's openings the problem goes away for side windows; for any remaining patch: denser
grids, a larger offset and polygonOffset on the glass material.

**S3. Front arch cut above the bonnet line: the nose folds and the tyres show through the bonnet (his "four black holes" and the
"collapsed nose").** `peregrine/day-nose.jpg`, `user-front.jpg`, `user-side.jpg`, `zephyr/day-wheel.jpg`. carcheck profile:
Peregrine front arch top 0.74 m, body 0.607 m there: arch 14.7 cm through the bonnet and a self-crossing side profile; Zephyr 2.6 cm
through, 4 crossings; Vireo only 2.9 cm of metal left. Cause: `buildBody` (:1478) appends the arch arcs to the profile without
checking them against it; `extrude`'s cap triangulation then fills a crossed polygon. Fix: B raises those profiles over the wheels
(the `dip` keeps the bonnet centre low); A adds a guard that refuses or clamps an arch within 4 cm of the line (dev warning).

**S4. Cracks along the cap / bevel seam (see-through slivers along the shoulder line and the sills).** All road cars, carcheck
"open" 56-194 open edges per car (`car-check-before.json` openAt). Cause, proved in scratch probe: `extrude` (:364-378) triangulates
the side cap with earcut; along straight runs `contour` (:250-258) leaves exactly collinear points, earcut answers with zero-area
triangles and chords across them, and `MeshData.tri` (:117) drops the zero-area ones, so the cap no longer shares those vertices
with the bevel ring (T-junctions; halcyon 42 open edges straight out of `extrude`, before any bend); `deform` then opens them.
Fix (A): after triangulating, split every triangle whose edge spans collinear boundary points into a fan through them and drop the
zero-area ones; carcheck "open" must read 0.

**S5. Folded bevel at sharp corners.** The mitred inset contour (`extrude` :326-345, mitre clamped at 2.2x) crosses itself at the
arch/sill corners (halcyon 1, peregrine 6 crossings). Fix (A): cap the inset per corner at half the shorter neighbouring segment.

**S6. Grilles with a surround are a flat chrome / white slab.** `mesa/day-nose.jpg`, `scout/day-nose.jpg`, `ironclad/day-nose.jpg`,
`lowrider/day-nose.jpg`, `sovereign/day-nose.jpg`, `limo/day-nose.jpg`, `followme/day-front-left.jpg`; halcyon family's chrome
grille reads pale. Cause: `Ctx.grille` (:1302-1309) draws the surround as a FILLED rect lifted 3 mm + 6 mm walls = 9 mm, and the
grille only 6 mm: the grille is buried under it. At lod 1 `thick` is dropped (`Ctx.patch` :1212), so far off the grille wins: a pop.
Fix (A): draw the surround as a frame (ring) or lift the grille and bars above off+thick of the surround.

**S7. A patch silently vanishes when one ray misses.** `projectPatch` returns null (:487). Shows as: the Interceptor's POLICE door
livery missing entirely (ray at z 0.95, y 0.93 misses: probe-confirmed; `interceptor/sheet-day.jpg`, side view lights share 0.9%
= a plain Halcyon); side windows gone at lod 1/2 (`pipit/day-lod2.jpg`, `tern/day-lod2.jpg`, `beater/day-lod2.jpg`); decals
garbled far off (`medic/day-lod2.jpg`, `bulwark/day-lod2.jpg`). Fix (A): never drop silently: clamp the failing grid points to the
last hit / shrink the rect, and log in debug builds.

**S8. Patches wrap round corners.** Rays are cast along fixed axes, so near a rounded corner the hits slide onto the next face:
tail lamps smear onto the sides (`halcyon/day-tail.jpg` red hooks, `mesa/day-rear-right.jpg` red line on the bed side,
`lowrider/day-tail.jpg`), headlights onto the wings (`halcyon/night-nose.jpg`), the medic decal round the back corner
(`medic/day-rear-left.jpg`), the flare patches make '>' chevrons on the Mesa/Scout/Follow-me front wings (`scout/day-wheel.jpg`);
on wedge noses the left and right headlights come out different shapes (carcheck lights asymmetry: Peregrine 41%, Zephyr 53%).
Fix (A): reject or pull in grid points whose hit normal is more than ~55 degrees off the projection axis; B then trims rects that
are simply too wide for their face.

**S9. Patches across holes.** A ray through a wheel arch lands on the far side: the Porter/Medic rub strip (:1804) is a black blade
across the front wheel (`porter/day-wheel.jpg`, `medic/day-wheel.jpg`). Fix (A): treat a hit far deeper than its neighbours as a
miss (S7 handling); B shortens the strip to stop at the arches.

**S10. Black triangular smears on lower panels and folds ("blotchy").** `shadeUnder` (:1466) multiplies the vertex colour by 0.12 as
a hard step at normal.y < -0.45: every folded or downward-curving face turns black in triangle-shaped gradients
(`peregrine/day-nose.jpg`, user-front). Fix (A): a smooth ramp (e.g. 1 -> 0.4 over ny -0.2..-0.8).

**S11. Mirrors read as stray black rods; the mirror glass hangs off the housing.** `peregrine/user-front.jpg`, `vireo/day-front.jpg`;
the mirror-glass quad is a flat rectangle wider than the housing's flat face, so its corners stand 2-4 cm clear of the rounded
edges on every car (carcheck's one-way vertex test). `Ctx.mirrors` (:1331-1348): a black box stalk
`reach` long and an unrotated glass quad on a housing rotated 0.12 rad with 3 cm rounded edges. Fix (A): body-coloured, shorter,
shaped stalks; the glass inset into the housing's rear face and rotated with it.

**S12. Wipers float as black rods.** `peregrine/day-nose.jpg`, `user-front.jpg`. `addGlass` wipers (:1407-1415): flat 0.55 m boxes
dropped 1.2 cm above a ray hit and rolled -0.18 rad, on curved cowls. Fix (A): lay them on the glass plane, or leave them off.

**S13. Wheel and tyre geometry vs the physics.** Drawn wheels sit where `buildBody` finds the body side by ray (`sideX` :1502-1507), physics
uses `TYPES.trackWidth` from the plan (:2428-2433): Peregrine physics track 1.633 m, drawn 1.393 front / 1.481 rear (tyres 13 cm
inside the body, carcheck arch "out" -13.2); Zephyr 1.648 vs 1.515/1.535, Vireo 1.591 vs 1.495/1.535, Drifter 1.557 vs 1.481/1.521,
Pipit 1.441 vs 1.361/1.462, Halcyon 1.538 vs 1.487/1.565. Fix (A): one formula; drawing the wheels at the physics track keeps the
driving feel and pushes the sunken tyres out to the arches; B then checks every arch wraps its tyre (carcheck arch out -1..-3 cm).

**S14. Far LOD pops.** carcheck silhouette difference near vs far-2 1.4-5.3%; the lod tiles show the face changing at the switch
(grille chrome -> black, S6), windows disappearing (S7), DRLs/louvres gone (`lod0`-only details), glass turning a blue gradient.
Cause: `LODQ[1]` (:1116) coarser body changes where patches land; `thick` dropped at lod 1 (:1212). Fix (A): after S6/S7 keep
every visible detail at lod 1 at reduced density; target carcheck lod2 under 3% and no visible change in the lod tiles.

**S15. Liners one-sided.** `addArchLiners` (:1432-1462) quads face the wheel only: from low angles the back faces cull and you see into
the body (carcheck holes cluster at the liners and wheels on every car, 13-40 per mille). Fix (A): add the reverse faces (cheap).

**S16. Night tail lamps read orange/yellow, not red.** `halcyon/sheet-night.jpg` tail tiles, `interceptor/night-tail.jpg`.
`E.tailRun` [1.2, .03, .02] and `E.tailBrake` [6, .12, .05] (:2752) saturate through the tonemapper. Fix (A): lower, purer reds
(about [0.8,.01,.01] running, [2.5,.02,.01] brake) and check the bloom.

**S17. Lamps by day are flat grey lenses in black bezels.** Every nose tile. `Ctx.headlight` (:1260): lens 0xd2d8de, bezel black, pods
only on some. Fix (A): a chrome reflector / projector layer under a clear lens, a lighter bezel; lamps need to read as lamps.

**S18. Paint facets.** Side caps are re-triangulated at `capEdge` 0.5 m (:1117) and then bent by plan/tumble/nose, so clearcoat
reflections show big flat triangles (`peregrine/user-side.jpg`, `halcyon/day-nose.jpg` bumper corners). Fix (A): capEdge ~0.3 and
one more width step at lod 0 (+~10% paint triangles); S10 removes the dark blotches.

**S19. Wrecks look tartan.** `damagedPaintMaterial` (:928): dents and dirt from a product of three sines give a regular check pattern
(every `day-wreck.jpg`). Works, looks wrong. Fix (A): value noise, fewer larger dents near the ends.

**S20. Silver and white.** `halcyon/sheet-colours.jpg`: silver b8bcc0 reads as off-white (no metallic), whites are flat paper at noon.
`paintParams` (:906). Fix (A): metal flake for mid-light metallics, a little more roughness/less clearcoat brightness on whites.

## Part 2 — per model (worst first). "Sx" = shared item above; it applies on top of S1/S2/S4/S10/S11/S14/S15 which hit all road cars.

1. **Peregrine** (DEFS :2353; his car). Nose fold and tyres through the bonnet (S3: profile :2356, raise it to >= 0.80 over z 1.0-1.9
   and let `dip` lower the centre); two bonnet vents :2372 are big flat black pads spilling over the bonnet curve (give them depth
   and a grille, smaller); splitter :2371 is a flat black plate hanging 3-4 cm below the nose and sticking out past its pulled-back corners
   (shape it to the nose plan, attach it, no overhang); ducktail blade :2387 floats 16 cm above the deck (carcheck float); roof fin :2382 runs through the
   engine cover (41% inside); four exhausts :2390 at y .56 sit over the rear plate :2389 at .52; headlight blade :2368 is a grey slit
   and differs left/right (S8); seams :2376 lean into dark lines across the door; side intakes :2374 flat black holes with no inside;
   wheels 12 cm inboard (S13); door cut jagged (`door-open`). Shots: `user-front`, `user-side`, `day-nose`, `day-wheel`, `day-tail`, `day-door-open`.
2. **Zephyr** (:1937). Arch 2.6 cm through the bonnet, profile crosses itself (S3, :1940); bonnet vent :1954 a black blob; door
   seams and the horizontal seam :1957 draw dark lines across the door; diffuser fins :1963 (thick .07) hang below as black teeth;
   wing :1966 a black slab on black stalks; headlights asymmetric (S8). `day-nose`, `day-tail`, `day-high`.
3. **Firetruck** (airsidecars.js :266). Its light bar floats 18.5 m ahead at 3.2 m (dark slabs in the sky in every view):
   :278 `red.scale.z = blue.scale.z = 5` scales `lamps()` geometry whose position is baked at z 3.7 (fleet.js :293). Build the bar
   with its real size instead. `firetruck/day-nose.jpg`, `day-front-left.jpg`.
4. **Scout** (:1870). Light bar :1880 floats in mid-air ahead of the windscreen (no mount, >16 cm from anything); grille slab (S6);
   chevrons (S8). `scout/day-front-left.jpg`, `day-glass.jpg`.
5. **Interceptor** (:1902, `policeExtras` :1909). Door livery missing (S7, rect :1911); roof panel half buried and jagged under the
   light bar; lower push-bar rail :1916 floats 8 cm off; glass. `interceptor/day-high.jpg`, `sheet-day.jpg`.
6. **Vireo** (:1621). Only 2.9 cm over the front arch (S3); side intake :1641 a flat black cut-out; diffuser fins :1649 hang below;
   glass smears. `vireo/day-glass-side.jpg`, `day-tail.jpg`.
7. **Mesa / Follow-me** (:1824; airsidecars.js :287). Grille slab (S6); tail lamp at x .95 wraps the corner (S8); flare chevrons (S8);
   mirror stalks end 4 cm short of the body (S11). Follow-me: two dark beacon spheres and the sign stand 8 cm
   off the roof. `mesa/day-nose.jpg`, `day-rear-right.jpg`, `followme/day-front-left.jpg`.
8. **Ironclad** (:1724). Grille slab (S6); grille 1.74 wide on a 1.77 nose so its ends wrap; outer headlight at the corner;
   chrome bumpers :1742/:1747 are straight bars wider than the pulled-in corners: their ends stick out past the body. `ironclad/day-nose.jpg`, `day-tail.jpg`.
9. **Lowrider** (:2177). Grille slab (S6); chrome bumpers :2199/:2202 overhang the rounded ends with a visible gap; tail lamp wraps (S8). `lowrider/day-tail.jpg`.
10. **Porter / Medic** (:1772, `vanDetails` :1787, medic :2140). Rub strip blade across the front wheel (S9, :1804); mirror stalks 4 cm
    off; medic decal wraps the rear corner (S8); a cross sticker on the windscreen; LOD decal garbled (S7). `porter/day-wheel.jpg`.
11. **Halcyon / Cab / Unmarked** (:1660, `halcyonDetails` :1579, :1885, :2238). A-pillar spike through the glass (S2); tail lamps
    wrap (S8); chrome grille pale (S6); the exhaust pipe hangs below the bumper. `halcyon/day-glass-side.jpg`.
12. **Sovereign / Limo** (:2020, :2267). Grille buried (S6: pale slab, bars only on top); A-pillar jaggies; limo LOD windows torn (S7).
13. **Pipit / Beater** (:1678, `pipitDetails` :1694, :2232). Cabin 2.5 cm wider than the body at the rear corners (z -1.88); LOD
    windows vanish (S7); Beater's primer door (`quad` part paint, off 3.5 mm, nu 4 nv 3) z-fights the door (paint/paint 25.7 per
    mille, blue-grey streaks) and takes the metallic clearcoat so it reads blue, not primer. `beater/day-glass-side.jpg`.
14. **Tern** (:1974). Cabin 2.4 cm wider than the body at the tail (z -2.33); front side window gone at lod 2 (S7).
15. **Drifter** (:2145). Red tow hook :2161 floats 8 cm under the nose; S13 (track). `drifter/day-front.jpg`.
16. **Torrent** (:2305). Only shared items (grille pops at lod 2).
17. **Hauler** (:2097). Fuel tank :2121 hangs 16 cm from anything; the rear lamps stand 8 cm off their bar; mirror stalks short.
18. **Bulwark** (:2055). Clean apart from shared items; mirror stalks short (S11); decal fragments at lod 2 (S7).
19. **Bus** (fleet.js kit). Stripes coplanar with the sides z-fight (63 per mille); black slab windscreen; square black arch holes;
    mirrors 8 cm off. `bus/sheet-day.jpg`.
20. **Monster** (fleet.js). Flame decal boxes z-fight (47.5 per mille). Otherwise good.
21. **Bintruck** (fleet.js). Decal logo ring overlaps the C of CITY (`bintruck/day-glass-side.jpg`); rear steps float above the ground;
    black slab windscreen.
22. **Bikes** (bikes.js). Gravel Rat handlebar floats >16 cm above the fork; Kestrel blob fairings and a hanging plate holder; Nippy's
    head lamp 16 cm off; Mud Pup rack bars float over the fenders and a bar under it. Crude but readable. `gravelrat/day-nose.jpg`.
23. **Caterer, Bag tug** (airsidecars.js). Bland boxes, tiny lamps; no defects beyond that.
24. **Kart, Tractor, Ice-cream van, Roadhog**: stylised and clean; nothing to fix beyond the shared glass look on the van.
25. **Aircraft (Skylark, Albatross, Talon, Sparrow, Warden), Bastion**: clean; damage shows nothing (`wreck` tiles). Optional.
26. **Boats (ferry, yacht, motor, fishing, jetski), apron GSE (tug, bagtug, cart, belt, cater, fuel, stairs)**: scenery, clean at the
    distances they are seen; the fishing boat has a z-fighting panel (100 per mille) and gse:tug a little (20). Optional.

## Part 3 — the split

**CAR-FIX-A** (owns every shared builder function, the atlas and materials, LOD, doors, glass): S1-S20, then the models whose defects
are mostly shared: Halcyon, Cab, Interceptor, Unmarked, Sovereign, Limo, Pipit, Beater, Tern (9). Order: S4/S5 (cracks), S7/S8/S9
(projection), S6 (grille), S3 guard, S13 (track), then S1/S2 (glass, openings, interior, wheel merge), S10-S12, S15-S20, then S14 (LOD) last.

**CAR-FIX-B** (DEFS blocks of its half and every vehicle built outside carmodels.js): Peregrine, Zephyr, Vireo, Drifter, Torrent,
Ironclad, Lowrider, Porter, Medic, Mesa, Scout, Bulwark, Hauler (13 DEFS), and airsidecars.js (firetruck light bar, follow-me
extras, caterer, bag tug), fleet.js kit (bus, monster, bintruck, kart, tractor, ice-cream van), bikes.js (5), aircraft/tank/boats/GSE
(check only). Start with the defects that are its own numbers: Peregrine profile and parts, Zephyr, firetruck bar, Scout bar, bumpers;
re-shoot the S6/S8/S13 models after A lands those.
