CAR-FIX-A report (Dec 23). I own the shared builder S1-S20 in js/vehicles/carmodels.js and the models Halcyon, Cab, Interceptor, Unmarked, Sovereign, Limo, Pipit, Beater and Tern. My running notes are in docs/dev/notes/CAR-FIX-A.md.

**What I built (carmodels.js)**
- **Cracks and folds (S4, S5):** `mendCollinear` :309 and the per-point inset limits in `extrude` :390. Body shells now have 0 open edges (before: 56-194 per car).
- **Patches (S7-S9):** `projectPatch` :805. A bad ray no longer drops the whole patch. Sides that wrap a corner are trimmed, and cells over an arch are dropped. The Interceptor's police livery draws again, and the lod-1 windows are whole.
  - `Surface` :563 is a new ray caster, faster than THREE.Raycaster. It has grids for rays along an axis and `near()` for box queries.
  - `fitSpan` :1830 keeps lamps on their own face.
- **Grilles (S6):** `Ctx.grille` :1936 has a proud frame round the grille. **Arch guard (S3):** `archTops` :2414. **Track (S13):** `wheelX` :1669, so the drawn track now equals the physics track.
- **Glass and interior (S1, S2):**
  - `addGlass` :2177 cuts real window openings: `cutMesh` / `tidyCut` :2059.
  - The glass is its own see-through mesh (`glassMaterial` :1290).
  - `addInterior` :2291 adds seats, dash, wheel and lining. This includes van cabs.
- **Wheels:** the four wheels are now one mesh with a steer/spin shader (`wheelSet` :1436, `wheelMaterial` :1409). Draw calls per car went from 7 to 5 near (3 far).
- **S10-S20:**
  - S10: smooth `shadeUnder`.
  - S11: `mirrors` :1974 rebuilt.
  - S12: the wipers lie on the glass.
  - S15: the arch liners are two-sided.
  - S16: tail lamp colours in `E` :3888 now read red.
  - S17: lamps have chrome reflector pods and an inner red lens.
  - S18 (partial): finer side caps near the nose and tail only.
  - S19: wrecks use noise dents.
  - S20: `paintParams` :1319 handles silver and white.
- **Far LOD (S14), this session:**
  - `clearance` :752 and `Ctx.clear` :1799 lift any patch that dips under the panel between its grid points, per vertex. A lamp's or grille's layers lift as one group (`liftGroup`). The cap is 4 cm far off; near it is 4 mm, or 6 mm for lamps and grilles after a finer re-lay where they dip more than 5 mm.
  - `Ctx.patch` :1726 / `lay` :1782. Mirrors now draw at lod 1. Lamps keep two rows at lod 1. Lettering keeps lod 0's wrap. Far glass takes one normal per pane (`flatNormals` :790).
  - This also fixed a near bug: the Tern's paint showed between its grille bars.
- **Models:**
  - Interceptor: push-bar brackets.
  - Beater: a primer door in flat mid-grey trim (no z-fight; it reads as grey primer now, not blue), and rust moved off the arches.
  - Pipit and Tern: cabin plan pulled in (no longer wider than the body).
  - Limo: two rear benches.

**Verified**
- Shots in docs/dev/perf/car-shots/fixa/<model>/ (all 9: day with the new top view, night, colours). I looked at every day sheet, plus the Halcyon and Interceptor night sheets and the Halcyon colour sheet. All three detail levels now agree (livery, lamps, mirrors, windows), the top views are clean, the tail lamps read red at night, and silver, black and white look right.
- carcheck docs/dev/perf/car-check-fixa.md, compared with car-check-before.md (the values in brackets):

| Check | After | Before |
|---|---|---|
| Draw calls (near/far) | 5/3/3 | 7/3/3 |
| Open edges | 0 | 56-194 |
| Buried patches (‰) | 0.8-11.4 | 25-47 |
| Z-fight (‰) | 4.6-12.4 | 10.8-25.7 |
| Far-LOD silhouette diff (%) | 2.3-3.2 | 2.4-5.3 |
| Profile flags | 0 | Pipit, Tern, Beater flagged |
| Degenerate triangles | 0 | — |

- Triangles near:

| Model | Now | v3.2.0 |
|---|---|---|
| Halcyon | 7782 | 5538 |
| Cab | 8078 | 5814 |
| Interceptor | 9192 | 6570 |
| Unmarked | 8146 | 5902 |
| Sovereign | 8952 | 7066 |
| Limo | 14772 | 12318 |
| Pipit | 7386 | 5328 |
| Beater | 7658 | 5500 |
| Tern | 9770 | 6448 |

  That is +20% to +51% overall. Without the glass, frit and interior that S1/S2 need (about 1.1-1.3k triangles), it is +13% to +25%.
- Build time in node: all 44 bodies take about 1.75 s (v3.2.0: 3.2 s). The 37 low-detail builds made at load take 0.22 s.
- Smoke passed 73/73 (793 draw calls; v3.2.0 had 805). save-test passed. mp-test --only 3,16,29 passed 20/20. `node --check` passes on carmodels.js and carcheck.mjs.

**Left or rough**
- perf.mjs drive and parking spots were not run (that is CAR-CHECK's run).
- S18 covers only the ends of the body.
- At lod 2, raked windscreens are a little paler at the top. This is under a pixel at 150 m or more.
- carcheck lists the head rests as 'float': they are sunk 1.9 cm into the seat backs, but no vertex is within 1 cm of another part. This is a false positive.

**Edits outside my own blocks**
- tools/carcheck.mjs: small edits. It now reads glass from the glass mesh, takes the interior from `_B.interior`, and skips window rims when counting open edges.
- CAR-FIX-B's notes are in mine under "For the other builder". Near patches now lift up to 4-6 mm.
- I did not touch aircraft or doors.
