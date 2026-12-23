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

## For the other builder (CAR-FIX-B)
- S8 now DROPS what wraps: mesa/scout tail lamp rear@(0.95, 1.02) 3x1 is gone entirely (it sits on the bed wall's 8 cm rear face:
  move it in / make it narrower); zephyr front@(0.55, 0.20) and peregrine front@(0.50, 0.19) 5x1 patches also gone (wrap under
  the nose). Patches that lose cells (yours): ironclad left@(-1.23,0.98) 4x1, zephyr left@(-0.78,0.5), drifter left@(-1.06,0.88),
  torrent left@(1.47,0.90) and (-1.07,0.99), peregrine left@(-0.75,0.48) (intakes / flares over arches: narrow them).
- S3 guard warns in the console for vireo (1.0 cm), zephyr (7.6), peregrine (19.9): those arches are flattened 4 cm under the
  body line until you raise the profiles; the tyre tops still show through those bonnets meanwhile.
- Wheels now sit at the physics track (S13): re-check that your arches wrap the tyres (carcheck arch 'out').
