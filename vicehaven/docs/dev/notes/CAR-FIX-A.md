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
- (later) Van cabs now get openings and an interior too (porter, medic, bulwark, hauler): the cab box is derived from your glass
  data (ws line, side[0].b / .r); if you move those, the box follows. Ctx.exhaust tips now stand 6 cm out (were 15) and the
  inner disc faces back. Lamps are fitted to their face (fitSpan) before projecting; wide wraparound lamps come out shorter.
