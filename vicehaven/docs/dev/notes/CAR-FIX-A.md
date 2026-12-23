# CAR-FIX-A notes (running log)

Started Dec 23 on v3.2.0 (ecf18fe) + CAR-AUDIT's tools. Owns: S1-S20 (shared builder, atlas, materials, LOD, doors, glass, wheel merge,
track) in js/vehicles/carmodels.js, then DEFS of halcyon, cab, interceptor, unmarked, sovereign, limo, pipit, beater, tern.
Order (catalogue Part 3): S4/S5, S7/S8/S9, S6, S3 guard, S13, S1/S2 (+wheel merge), S10-S12, S15-S20, S14 last.

## Steps
- [x] Read COMMON.md, CARS.md, catalogue, audit notes, carcheck table.
- Scratch node harness (no browser): scratchpad/CAR-FIX-A/harness.cjs loads three + geometry.js + carmodels.js with internals
  exposed as VH._CMI (string-injected at load, game code untouched); probe1 (open edges per shell), probe3 (2D cap debug, DBG=1),
  probe4 (contour self-crossings), probe5 (build every type). A full CarModel builds in node in ~150 ms.
- [x] S4 DONE: mendCollinear() (before refine) splits every cap edge with a boundary point on it, drops slivers (extrude cap).
- [x] S5 DONE: extrude insets limited per point: 45% of the ray distance across the body (thin decks over arches), edge-shrink
  passes (no inset edge < 30% of its contour edge), then a crossing pass (crossing inset edges pull their ends back x0.6).
  Raw shells (lower + cabin, lod 0 and 1, all 22 types): 0 open edges, 0 inset crossings (was 6-138 open).
- [x] S3 guard DONE: archTops() (before buildBody): arch top limited to 4 cm under the body line over it (contour of d.body
  sampled over +-60% of the arch), flattened in contour() (`top` on the arch spec) and in the liners, console.warn
  '[carmodels] <id>: the front arch reaches X cm past the body line; flattened'. Warns today: vireo 1.0, zephyr 7.6,
  peregrine 19.9 (B's DEFS: raise the profile over the wheel; the tyre still shows through those bonnets until B does).
- [x] S15 DONE: arch liner arcs drawn both ways (addArchLiners).
- [x] S7/S8/S9 DONE: projectPatch(surf, face, map, nu, nv, off, thick, wrap) never drops a whole patch for one bad ray. A grid
  point is bad when its ray misses, its hit normal is more than 50° (lod 1: 72°, WRAP_COS) off the normal most hits agree on
  (round a corner), or it lies deeper than median + max(0.3 m, 4 MAD) along the ray (through an arch onto the far side). Bad
  edge points are pulled toward the middle (12/25/40%), cells still touching a bad point are left out; walls (thick) follow
  the outline of the cells left (keyed by position). Surface.cast returns t (distance). Patches dropped over all 22 types x 2
  lods: 64 -> 6 (the Interceptor's door livery now draws; side windows at lod 1 draw). patchStats {dropped, trimmed}.
- [x] S6 DONE: Ctx.grille: surround is a frame (ringMap, nu 24) 9 mm proud on walls; grille 4 mm (5 mm below the frame top),
  bars 7.5 mm; bars at lod 1 too (no pop). Without a surround: grille 3 mm, bars 6.5 mm.
- [x] S13 DONE: wheelX(d, z, tyreW) = (W/2)*plan(z) - tyreW/2 - inset, used by TYPES.trackWidth (front) and buildBody (front at
  zF, rear at zR with tyreWR). Drawn front track = physics track for every type.

- [x] Patch density: Ctx.patch caps cells at PATCH_CELL 0.15 m (string faces, lod 0) so a curved panel cannot bulge through a big
  decal (the Interceptor livery had dark diagonal streaks). An adaptive bulge test was tried and dropped (13 s for 4 builds).
- [x] Wheel merge DONE: wheelSet(id, B) = the four wheels at rest in the car frame, one geometry with aWheel (cache.wheelSets per
  type|lod); wheelMaterial(u) per car (program 'vh-car-wheels-v1'): vertex shader turns each wheel about uWC[i] by uWR[i] = (cos,
  sin) of steer and spin; CarModel._syncWheels (wheelMesh.onBeforeRender, no allocation, sets uniformsNeedUpdate) copies them from
  model.wheels[i].pivot.rotation.y / spin.rotation.x (pivot + spin Object3Ds kept in root for vehicle.js, airside.js, carcheck).
  wheels[i].mesh = the shared wheelMesh. Shadows use the rest pose. Tested in game: steer 0.45 shows, vehicle._syncModel drives it.
- [x] S1/S2 DONE (glass, openings, interior): Ctx.glass PartBuilder (kind 'glass' = trim attributes) -> B.glass, its own mesh,
  glassMaterial() (shared, transparent 0.5, depthWrite off, polygonOffset, alpha rises to 0.85 at grazing angles: 'vh-car-glass-v1')
  when B.seeThrough, else the trim material (opaque: vans without a cabin, lowrider, lod 1). lod 0 + d.cabin (+ !d.solidGlass):
  addGlass records ctx.holes (plane volumes: windscreen/rear: along the glass line, GLASS_RIM 2.8 cm inside the glass, <= 15 cm
  deep; side windows: insetPoly of the window quad, x beyond cabin.width*0.22 each side) and lays a black frit ring
  (quadRingMap) under each glass edge; buildBody adds the cabin to paint AFTER details, cut by cutMesh(cab, holes); addInterior:
  lining = lod-1 cabin extrusion 2 cm in, flipped, cut the same (into ctx.trim so doors carry their part), floor (projectPatch on a
  lower-body-only Surface), seat backs + head rests (rear bench if seats > 2 and it fits), dash, wheel (TorusGeometry) into
  ctx.inside. B.trim = concat(trimShell, interior); B.trimShell, B.interior, B.holes, B.seeThrough. glass/frit patches use
  o.wrap = -1 (no wrap test: the opening must always be covered). Wipers lie on the glass along its foot (S12).
- [x] Doors: doorParts splits paint, trimShell (+ interior concatenated to the body part), lights, glass; door pivot gets a
  'door-glass' mesh; setDoorOpen swaps glass too; the open-door cabin group keeps only the tub when B.interior exists.
- [x] setFar: glassMesh hidden far; farTrim = trimShell + glass (opaque there) + wheelSet. setColor (livery) swaps glass + far mesh.
  setShadows never makes glass cast. clearCache disposes glass/interior/trimShell/wheelSets.
- [x] S10 DONE: shadeUnder = 1 - 0.6 * sstep(-0.2, -0.85, ny) (smooth). S11 DONE: Ctx.mirrors rebuilt: housing sz wide (outward),
  sy tall, sx deep, in its colour, toed 0.12, glass inset in its rear face (same matrix), short arm in the housing colour.
- [x] S16 DONE: E.tailRun [0.45, 0, 0.012], tailBrake [1.1, -0.03, 0.02] (ACES fit at night exposure ~3.2x: computed red stays red).
- [x] S17 DONE: headlight: graphite satin bezel, lens 0xd6dde3 (RM.lens now [0.1, 0.12]), default reflector pods (1 or 2 by shape,
  o.pods 0 = none) with a projector dot; DRL kept at lod 1. taillight: bezel 0x1c1d20, dark rim + brighter inner red (unless
  o.lens), rev/line at 8 mm.
- [x] S18 (part): LODQ[0].capEnds 0.32 m: side caps refined finer within endLen + 0.35 m of the nose and tail (refine takes a
  function of z). Uniform 0.32 doubled paint triangles (sovereign 3757 -> 7103): not used.
- [x] S19 DONE: damagedPaintMaterial value noise (vhH/vhN), fewer larger dents toward the ends ('vh-car-paint-damage-v2').
- [x] S20 DONE: paintParams: pale colours albedo x0.84, metalness 0.04, roughness 0.42 (clearcoat does the gloss); neutral greys
  and silvers (sat < 0.06) metalness 0.82, roughness 0.34.
- Seams lifted to 3.5 mm (they broke up where the side bulged).
- Triangles now (node build, lod 0, total incl. wheels): halcyon 7470 (5538 before), interceptor 8856 (6570), sovereign 8857 (7066),
  pipit 7174 (5328), tern 9256 (6448), limo 14549 (12318), beater 7414, cab 7766, unmarked 7834. Draw calls near 5 (was 7), far 3.

- [x] Surface rewritten (no THREE.Raycaster): own Moller-Trumbore over Float32Arrays, nearest hit, interpolated normal, t;
  axis-aligned rays use a lazily built 2D grid per axis (64 cells a side). All 44 bodies (lod 0 + 1) build in 1.7 s in node
  (v3.2.0: 3.2 s; with the old raycaster and my extra casts it had grown to 9.1 s).
- [x] projectPatch: before the per-point pull-in, whole sides are trimmed (up to 5 x 8%) where bad points sit near an edge (lamps
  too wide for their face come out shorter with straight ends). Patches dropped over all types x 2 lods: 0.
- [x] Ctx.fitSpan(face, a, b, w, h): headlight/taillight spans moved in from the outer end so the lamp (with its bezel) stays on
  its face (normal within 37° of the middle's along top/middle/foot). Windscreen/rear glass also stop where the face stops
  looking along the glass (facing(), dot 0.88).
- [x] cutMesh output goes through tidyCut: weld < 0.1 mm, drop slivers (area2 < 2e-7), split edges a cut point sits on
  (T-junctions). Shell open edges (excluding window rims) 0 on all my models; degenerate triangles 0.
- [x] Van cabs (no d.cabin: porter, medic, bulwark, hauler): ctx.holes now for any lod-0 body with glass; the cab windows are
  cut from the lower body; addInterior builds a cab box (flipped extrusion: from under the side windows to under the roof,
  face 5 cm in under the windscreen, back to the first side window's rear edge) + seats/dash/wheel. Lowrider has no glass.
- [x] Exhaust (shared Ctx.exhaust): tip 6 cm out behind the bumper face, inner dark disc now faces back (was culled).
- [x] Far glass (farTrim -> glassFar): roughness 0.3, colour x0.75-0.85: no pale-blue slab far off. farTrim uses concatGeometry.
- [x] Patch density at lod 1 too (PATCH_CELL [0.15, 0.32]): lod-1 windows no longer torn. Grille vbars at lod 1.
- [x] carcheck (tools/carcheck.mjs, CAR-AUDIT's tool; small edits): glass mesh material for glassOpaque, interior from
  M._B.interior, shell open edges skip window rims (M._B.holes, 3 mm).
- Models so far: interceptor push-bar brackets (box under the bumper to each post); beater primer door in trim (flat grey,
  4 mm), rust moved off the arch openings + a rust band round the rear arch lips; pipit/tern cabin plan pulls the rear
  corners in (cabin wider than body, catalogue 13/14); limo d.rows [-0.45, -1.85] (two benches down the stretch).
- carcheck fixa7 (all road cars, before tidyCut): 5 calls near / 3 far everywhere (followme 8/6/6); arch out halcyon -3.4/-2.8
  (was -6/-2.5); buried halcyon 17.6 (45.7). NEXT: reshoot my 9 (day, night, colours), carcheck, LOD tiles, then smoke etc.

## Resumed Dec 23 ~02:40 UTC (after the 5-hour limit; WIP snapshot 43b2b41)
- [x] S14 (far LOD, setFar level 2 = the lod-1 body): node silhouette tool scratchpad sil.cjs (carcheck's lod2 metric, rasterised in
  node: XOR/union, 6 views, which mesh differs). Causes found: mirrors lod-0 only (10+ px in front/rear views); lod-1 patches buried
  under the coarse body between their grid points (lamps 3-4 cm deep at the nose crease, windscreen/side glass 15-19 mm, the police
  livery's top row folded onto the shoulder chamfer, plates cut).
  Fixes (carmodels.js): clearance(surf, md) + Surface.near(box) + cast(..., only, tOnly) (near projectPatch); Ctx.clear(md, md2) after
  projectPatch at lod 1: each vertex rises along its normal by the worst depth of its triangles (10 samples per big triangle, 4 per
  small) + 1.5 mm, cap 4 cm; layers of one detail share one lift (Ctx.liftGroup set by headlight/taillight/grille) so their order
  holds. Lamps: two rows at lod 1 (lv = 4 -> nv 2) and fitSpan dot 0.7 at lod 1 (was 0.45: wrapped the chamfer, spans 5 cm wider
  than lod 0). Lettering (o.uv) keeps lod 0's wrap (50 deg) at lod 1. Mirrors at lod 1 (plain boxes). Node lod2 % now: halcyon 2.8,
  cab 2.4, interceptor 2.8, unmarked 2.8, sovereign 2.4, limo 2.7, pipit 2.5, beater 2.6, tern 2.3 (was 3.0-4.2). All lod-1 bodies
  (37 with liveries) build in 281 ms in node (v3.2.0: 144 ms; prebuildLow at load).
- Someone (B?) changed Ctx.mirrors' arm (skin at the arm's height): kept.
- [x] Shots fixa (day, night, colours, my 9, before the lod-0 lift below): clean; lod tiles consistent now (police livery whole at
  lod 2, lamps, mirrors, plates). Found: Tern grille at lod 0 showed the white paint between its bars (grille 6.4 mm under the round
  nose between rows); lod-2 windscreen paler at its foot (coarse cabin normals catch the sky).
- [x] Clearance at lod 0 too (Ctx.patch -> clear(md, md2, cs)): lamp/grille layers (liftGroup) are laid on a 2x finer grid while
  that cuts the dip by 30% (dip > 5 mm, twice at most), then the group lifts (cap 6 mm); other patches lift per vertex, cap 4 mm
  (a seam over the shoulder would stand off); near glass is not lifted (cut cabin under it). md.top / md.ln: walls rise with their
  face (along the panel normal). Far glass: one normal per pane (flatNormals). Surface.near(box, from) uses cached triangle bounds;
  clearance filters per triangle. Build times (node): 22 lod-0 bodies 1.58 s (HEAD 1.07 s), 37 lod-1 0.22 s (HEAD 0.14 s).
  Triangles now: halcyon 7782, cab 8078, interceptor 9192, unmarked 8146, sovereign 8952, limo 14772, pipit 7386, beater 7658,
  tern 9770 (fixa: 7542/7838/8952/7906/8928/14748/7226/7498/9446). Open edges 0 (interceptor 32 = its roof panel's rim, as HEAD).
- [x] fixa11 (tern, halcyon, pipit day, with the lead's new 'top' view): Tern grille clean (no paint between bars), lods agree,
  top views clean (glass, mirrors, lamps). Triangles vs v3.2.0 without S1/S2's glass+frit+interior (~1.1-1.3k): halcyon +13%,
  tern +25% (with them +40%/+51%; draw calls 7 -> 5).
- Browser queue: scratchpad CAR-FIX-A/wb.sh (waits for no chrome). B and DOOR-BUILD shoot a lot; queue runs in the background.
- [x] Shots docs/dev/perf/car-shots/fixa/<model>/ (9 models, day incl. 'top', night, colours): looked at every day sheet, the
  night sheets of halcyon/interceptor, colour sheet of halcyon (silver reads metallic, black and white right). All lods agree
  (livery, lamps, mirrors, windows). Through-the-glass white dot at night = a distant airfield light seen through both windows.
- [x] carcheck docs/dev/perf/car-check-fixa.{md,json}: calls 5/3/3 (was 7/3/3); open 0 (56-194); buried 0.8-11.4 per mille
  (25-47); z-fight 4.6-12.4 (10.8-25.7); lod2 2.3-3.2 % (2.4-5.3); profile flags 0 (pipit, tern, beater were flagged); degen 0.
  'float' 2-6 = the head rests (sunk 1.9 cm into the seat backs; no vertex within 1 cm of another part: a false positive).
- [x] Beater primer door 0x8b8e86 read pale blue-grey in daylight: now 0x6c6d68, roughness 0.9 (reshoot queued in final.sh).
- [x] Final checks (Dec 23 ~03:55 UTC, src): smoke 73/73 (793 draw calls; v3.2.0 805), save-test all passed, mp-test --only 3,16,29
  20/20 (81 s), beater day reshot (primer door mid grey now). node --check carmodels.js, carcheck.mjs.
- [x] Report: docs/dev/reports/CAR-FIX-A.md. DONE. Left for CAR-CHECK: perf.mjs drive/parking (not run by me), S18 is only finer
  end caps, lod-2 raked windscreens a little paler at the top (sub-pixel at >= 150 m).

## For the other builder (CAR-FIX-B)
- S8 now DROPS what wraps: mesa/scout tail lamp rear@(0.95, 1.02) 3x1 is gone entirely (it sits on the bed wall's 8 cm rear face:
  move it in / make it narrower); zephyr front@(0.55, 0.20) and peregrine front@(0.50, 0.19) 5x1 patches also gone (wrap under
  the nose). Patches that lose cells (yours): ironclad left@(-1.23,0.98) 4x1, zephyr left@(-0.78,0.5), drifter left@(-1.06,0.88),
  torrent left@(1.47,0.90) and (-1.07,0.99), peregrine left@(-0.75,0.48) (intakes / flares over arches: narrow them).
- S3 guard warns in the console for vireo (1.0 cm), zephyr (7.6), peregrine (19.9): those arches are flattened 4 cm under the
  body line until you raise the profiles; the tyre tops still show through those bonnets meanwhile.
- Wheels now sit at the physics track (S13): re-check that your arches wrap the tyres (carcheck arch 'out').
- Shared changes you get for free (Dec 23, later): glass is its own see-through mesh over a cut cabin with an interior (cabin cars,
  lod 0); vans without d.cabin (porter, medic, bulwark, hauler) and the lowrider keep opaque glass for now (I will look at van cabs);
  set d.solidGlass to keep any cabin car's glass opaque. Mirrors: Ctx.mirrors now reads sz as the housing WIDTH outward, sy height,
  sx depth (your truck/van calls with sz .2-.22 become wide mirrors: check them). Headlights get chrome reflector pods by default
  (pass pods: 0 to keep a plain lens). Tail lamps get an inner brighter red unless you pass o.lens. Wheels are one merged mesh.
- (resumed) Far LOD: lod-1 patches now rise clear of the coarse body (Ctx.clear), mirrors draw at lod 1, lamps have two rows at
  lod 1 and fit with dot 0.7. Node lod2 % for yours (scratchpad CAR-FIX-A/sil.cjs): peregrine rear 8.8 (paint: your profile at
  lod 1), zephyr side 4.1, vireo side 3.7, medic rear 3.6 (lights 28 px only at lod 1: the same in HEAD), ironclad rear 3.6.
- (resumed, later) Near (lod 0) too, every patch is now lifted clear of the panel where it dipped under it between grid points
  (per vertex, at most 4 mm; lamp/grille layers as one group, at most 6 mm, after a finer re-lay where they dipped > 5 mm; glass
  is left alone). Your lamps and grilles may come out a few mm prouder over round noses: that is the paint no longer showing
  between grille bars and lamp rows. If a part of yours must stay flush, give it o.off and keep it on a flat face.
- (later) Van cabs now get openings and an interior too (porter, medic, bulwark, hauler): the cab box is derived from your glass
  data (ws line, side[0].b / .r); if you move those, the box follows. Ctx.exhaust tips now stand 6 cm out (were 15) and the
  inner disc faces back. Lamps are fitted to their face (fitSpan) before projecting; wide wraparound lamps come out shorter.

## FROM THE LEAD (Dec 23, 1:45pm Sydney): his third screenshot, from above
The user sent docs/dev/perf/car-user/peregrine-top.png ("also fix this"): the v3.2.0 Peregrine from above and behind. CARS.md has a new section on it (read it). In short: the top view must be clean too (bonnet ovals, the glass a black hole with shards, mirror stalks as long rods, a rod standing up off the rear deck, the wing a black slab wider than the car, the splitter plate past the nose, blotchy paint). Check your models from above before you call them done.
