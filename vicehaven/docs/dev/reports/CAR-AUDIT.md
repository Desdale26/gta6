CAR-AUDIT report (v3.2.0, Dec 23). Read-only on game code.

**Built**
- `tools/carshots.mjs` (documented header): boots the game on High, parks each model on the runway lot (vehicles.spawn, parked, palest palette colour) and shoots 8 eye-level angles, a high view, nose, tail, wheel, windscreen, side glass, door open, wreck and the three detail levels side by side through a long lens, by day; night (lamps, then brake and reverse); every palette colour plus Pearl White / Gloss Black; `--user` re-creates his two Peregrine views at Mercy General. One labelled contact sheet per set. Options `--only`, `--label`, `--night`, `--colours`, `--sets`, `--preset`, `--target`.
- `tools/carcheck.mjs`: per model, from the meshes the game draws (own BVH ray caster, 14 view grids): draw calls and triangles near / far 1 / far 2, degenerate triangles, see-through back faces, z-fight pairs, patches sunk into the panel, open edges on the body shells, floating parts, parts crossing the body, left/right asymmetry, tyre-to-arch gap and tyre-to-body-side, ground contact, far-LOD silhouette difference, near-black and glass share of the view, and DEFS profile checks (arch through the body line, self-crossing profile, nose/tail fold, cabin wider than body).
- Output: `docs/dev/perf/car-shots/before/<model>/` (55 models: 22 road bodies, follow-me, 6 fleet kit, 5 bikes, 5 aircraft, tank, 3 more airside, 5 boats, 7 apron GSE; 153 sheets plus singles, 168 MB JPEG), `car-check-before.md/.json`, and the full catalogue **`docs/dev/perf/car-catalogue.md`** (every defect, its shot, root cause with file:line, fix, ranked). I looked at every day sheet, the night and colour sheets of the road cars, and close-ups where a sheet was unclear.

**What is wrong (detail in the catalogue)**
His Peregrine: the "four black holes" are two flat bonnet vents plus the two front tyres seen through the bonnet, because the front arch (top 0.74 m) is cut 14.7 cm above the bonnet line (0.607 m) and the side profile crosses itself; the splitter plate hangs under the nose, the ducktail floats 16 cm over the deck, the exhausts cover the plate, the wheels sit 12 cm inboard of the physics track, and the glass is a black slab with the cabin poking through.

Shared builder defects hit every road car: opaque black glass with no interior (S1); the cabin through the glass (S2); T-junction cracks on every body side, proved from `extrude` (earcut zero-area triangles on collinear runs dropped by `MeshData.tri`, 56-194 open edges per car) (S4); grille surrounds bury their grilles (S6); `projectPatch` silently drops a whole patch on one missed ray, so the **Interceptor's police door livery is missing** and side windows vanish at lod 1/2 (S7); patches wrap round corners and across arches (S8, S9); the hard `shadeUnder` step paints black smears (S10); stray mirror stalks and wipers (S11, S12); drawn track differs from physics by up to 24 cm (S13); far-LOD pops (S14); orange night tail lamps, flat lamps, faceted paint, tartan wrecks, flat silver/white (S16-S20).

Model bugs beyond the shared ones: firetruck light bar floats 18.5 m ahead in the sky (airsidecars.js:278 scales baked lamp geometry), Scout light bar floats in mid-air, Zephyr arch through the bonnet plus black vent/wing/fins, Vireo 2.9 cm arch margin, Beater primer door z-fights, bus/monster decals z-fight, bike bars float. Aircraft, tank, boats and GSE are clean.

Baseline for "no slower": road cars 7 calls near / 3 far, 5.2k-8.0k triangles near (limo 12.3k), 1.2k-2.2k far 2 (table in the catalogue).

**Split**
- **CAR-FIX-A**: shared S1-S20 (builder, atlas, materials, LOD, doors, glass with window openings and an interior, wheel merge to pay for the glass call, one track formula), then Halcyon, Cab, Interceptor, Unmarked, Sovereign, Limo, Pipit, Beater, Tern.
- **CAR-FIX-B**: DEFS of Peregrine, Zephyr, Vireo, Drifter, Torrent, Ironclad, Lowrider, Porter, Medic, Mesa, Scout, Bulwark, Hauler, plus airsidecars.js, fleet.js kit models and bikes.js (aircraft, tank, boats, GSE: check only). B starts with its own numbers (Peregrine first), re-shoots after A lands S6/S8/S13.

**Verified**: smoke 73/73 (805 draw calls), save-test passed, `node --check` on both tools; the Mercy General Peregrine re-created by `--user` matches his two screenshots. carcheck caveats: kit-model "float" also lists decals standing 1-2 cm proud; generic arch numbers are unreliable for kit models.

**Edits outside my files**: none (game code untouched).
