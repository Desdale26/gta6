# TEX-AUDIT: texture and flat-surface catalogue (v3.1.0 baseline, 21 Dec)

Baseline files: `tex-baseline.{md,json}` (perf.mjs, Low/Medium/High, all 34 spots), `tex-poses.json` (19 frozen views),
`tex-shots/before/<preset>/*.png` and `census.json` (`node vicehaven/tools/texshots.mjs --preset P --label L [--census on]`).

## Baseline numbers

| | Low | Medium | High |
|---|---|---|---|
| perf max draw calls (all spots) | 421 | 686 | 890 |
| perf drive calls / tris k | 404 / 317 | 653 / 579 | 643 / 667 |
| perf max frame ms (swiftshader, relative) | 9.5 | 11.8 | 14.4 |
| boot to title (s) | 7.33 | 7.47 | 7.52 |
| first playable (title + new game + 3 s sim, s) | 15.2 | 19.4 | 20.5 |
| GPU textures at start: count / MB (sampled, mipmapped MB) | 58 / 58.0 (46.0) | 66 / 72.8 (46.7) | 68 / 110.7 (57.3) |
| GPU textures after the 19-view tour: count / MB (sampled MB) | 202 / 183.7 (171.7) | 215 / 204.8 (178.6) | 221 / 237.5 (184.1) |
| render targets (shadow map, post, env) after tour, MB | 12.0 | 26.2 | 53.4 |
| renderbuffers (MSAA, depth) MB | 18 | 21 | 64 |
| renderer.info.memory.textures after tour | 200 | 213 | 219 |

MB = width x height x 4 (x 4/3 with mips), counted by a WebGL hook on every texture upload (texshots.mjs `glHook`).
Anisotropy: device max 16 (swiftshader), the game uses 8 on every preset (renderer.js:56).
Texture generation today: `VH.Textures.generate` 0.30 s. One 1024^2 fbm pixel loop 146 ms; `initTexture` of a 2048^2 canvas with mips 59 ms, 512^2 3.5 ms (this box).

**Where texture memory is now.** The scene references 707 three.js textures = 375.7 MB if all are uploaded (a texture
uploads on first draw and is never freed, so a long session that visits everywhere ends near this, on any preset):
`VH.Signs.paint` canvases 565 textures / 219 MB (120 px/m, cap 1024x512, one texture + one material + one mesh per sign,
aniso 8; world.js:989, places.js:568, carnival-games.js:601), Southgate chunk boards 63 / 56.5 MB (districts/southgate.js:238-250,
already atlased per chunk, up to 2048 wide), airport terminal 4 / 32 MB (terminal.js:1704 2048^2 signs, 2327 2048x1024 boards),
arcade art 13.7 MB (carnival-arcade.js:4189), place signs 10.9, Sunloop signs 10.7 (fasttravel.js:168), car atlas 5.3 (carmodels.js:699).
**The 8 shared ground/building textures are 8 MB (2%).** So ground upgrades are cheap in memory; the ~200 MB High budget is only
reachable if sign canvases scale with the tier (see O3).

## What looks low quality in each view (Medium unless said; Low/High differ only in shadows/post/MSAA, textures are identical)

- downtown_foot: asphalt reads navy-blue (Low: grey; the Medium/High grade tints it), the same 6 m crack set repeats every tile, no oil, patches or kerb wear; pavement slabs uniform; ground-floor storefronts read as grey gradient shutters; palms flat low-poly fronds.
- road_grazing: past ~10 m the road is one flat navy colour (512 px tile mips away at aniso 8); lanes crisp; walls flat with grime stretched vertically.
- plaza: 1 m tiles, one tone pair, repeat obvious; bunting shadows are stair-stepped blocks (Medium and High: shadow-map, not texture).
- park_lawn: grass blurry up close and the yellow dry patches repeat in rows every 6 m; trees are smooth blobs.
- beach: sand is a flat colour (no grain, ripples, footprints); promenade tiles OK.
- brick_terrace: render walls flat white with soft grime, windows flat dark rectangles with no frames or sills; red brick elsewhere (shop_fronts, Halcyon) is flat red, no courses.
- glass_tower: the strongest view (procedural curtain wall with env reflections); podium glass slightly banded.
- shop_fronts: walls flat orange/brown, grime streaks read as wood grain close up; storefront glass is a grey gradient with no display.
- parked_car: paint good (clearcoat); tyres/wheels flat grey, headlights flat, plate "VH 4821" soft and the same on every car; car shadow striped (shadow acne) at High.
- harbour_water: waves fine near, moire bands mid-distance; quay edge flat grey; grass verge blurry.
- palm_close: trunk flat brown bands, fronds flat green paper with no leaflets.
- funfair_night: reads well; paving fine; red promenade tiles flat.
- isla: dark side street, pavement fine, walls flat blue with grime.
- airport_apron: concrete is large soft blotches with no slab joints; markings crisp.
- heli_rooftops / aerial_overview: roofs one dark gravel tone with fine noise only; plazas bright flat; some roofs show diagonal moire stripes; little texture variety block to block.
- pavement_down: slab joints OK, surface plain, kerb a flat strip.
- grass_verge_car: lawn repeat visible across the frame.
- rain_night (wet 0.84): the road only gets darker and smoother; no reflections of shop light or lamps, no puddles; asphalt detail invisible; storefront glass blows out white.

## Catalogue, ranked by (looks bad x screen share)

Cost: 1024^2 RGBA + mips = 5.3 MB, 512^2 = 1.33, 256^2 = 0.33, 2048^2 = 21.3. "Calls 0" = no new material/draw call if done by
replacing the map or in the existing material's onBeforeCompile.

### GROUND (TEX-GROUND)

| # | item (file:line) | now | upgrade (Low / Medium / High) | technique, cost |
|---|---|---|---|---|
| G1 | Asphalt: road + asphaltTop (textures.js:67, :216; materials.js:326, :346; world.js:50, :58 uvScale 6) | 512^2 over 6 m (85 px/m), 7 cracks repeat per tile, blue-grey albedo, aniso 8 | 512 / 1024 / 1024 (+2048 Ultra) | Two-scale: base at 6 m + same map at ~1.7x scale and 0.27x scale blended; world-space macro tint (one 256-512 R8 noise at ~0.01/m) for patches, oil and wear; slightly warmer/lighter grey so the grade does not turn it navy; normal+roughness packed 512/1024 on High (cracks and aggregate catch light; roughness drives the wet look). onBeforeCompile on road/asphaltTop, 2-3 extra samples. Mem: Med +4 MB, High +9 MB. Calls 0. |
| G2 | Grass: grass + grassTop (textures.js:130, :219; world.js:55-56 uvScale 6) | 512^2/6 m, dry patches tile every 6 m, smooth | 512 / 1024 / 1024 | Macro variation (world-space dry/lush, mowing stripes in parks), detail layer at ~1 m for blades; breaks the 6 m rows. Calls 0. Med +4, High +4 MB. |
| G3 | Wet roads (weather.js:35, :229-240) | roughness to 0.22 and darker; nothing reflects | Low as now / puddle mask / puddles + streaks | Puddle mask from the macro noise (roughness ~0.05, darker albedo) and stronger env/sky term at night; uniform uWet into the G1 shader; no per-frame texture work. Calls 0. |
| G4 | Sand and dirt/gravel yards on the untextured `decal` material: sandpiper.js:151-152, palomacove.js:234-236, :365, :534, :543, ironside.js:281, :649, :778, :932 | flat vertex colour | 256 / 512 / 1024 sand + 512 dirt/gravel | New `sand`/`dirt` surfaces with uv (world.js SURFACES) or world-space sampling; +1 call only in chunks that have sand. Wet sand darker band already exists. +1.6 / +6.6 MB. |
| G5 | Pavement: sidewalk (textures.js:105, :217; uvScale 3, 1.5 m slabs) | 512^2, uniform slabs | 512 / 1024 / 1024 | Per-slab tone, chips, gum spots, cracks, edge wear; macro tint. Kerb top is concrete (G7). Calls 0. +4 MB. |
| G6 | Plaza paving (textures.js:105, :218; uvScale 4; also promenades, beach paths via plazaTop: 117 pave calls) | 512^2, 4x4 1 m tiles, 2 tones | 512 / 1024 / 1024 | More tile tones, laid patterns, grout dirt; macro variation (big plazas show the repeat most). +4 MB. |
| G7 | Concrete (textures.js:146, :220; uvScale 4; kerbs, apron, walls of solid boxes) | 256^2 | 256 / 512 / 1024 | Slab joints for aprons, stains; 256 is the blurriest texture on screen at the airport. +1 / +5 MB. |
| G8 | Anisotropy (renderer.js:56, main.js:162-164; signs/terminal/southgate read `materials._anisotropy`) | min(8, device) on every preset | 4 / 8 / device max (16) | Tier field (e.g. `VH.Textures.tier`). Caution: three.js applies anisotropy only when it uploads a texture (setTextureParameters), so changing it later means `needsUpdate` = a re-upload of every texture (a hitch). Auto quality should leave it alone, or re-upload a few small textures over several frames. |
| G9 | Water (materials.js:231-311) | analytic waves, moire bands mid-distance | as now / + 256 normal map / + 512 normal map | Two scrolling normal-map samples near the camera fading out with distance; the moire term (`g *= mix(0.25..)`) faded sooner. +0.3 / +1.3 MB, no new material. |
| G10 | Wood decks (textures.js:157, :221; uvScale 2) | 512^2 OK | 512 / 512 / 1024 | Low priority; add nail lines and per-plank weathering. |

Loading: 1024 painters in the current per-pixel style cost ~150 ms per fbm layer here; six 1024 textures with 2-3 layers is
~2.5 s, over the +2 s budget. Reuse one periodic noise field for several painters, generate the detail/normal layers at 512, or move
painters to a worker with OffscreenCanvas; `renderer.initTexture` each during loading (none is done today; first-view hitch).

### OBJECTS (TEX-OBJECTS)

| # | item (file:line) | now | upgrade | technique, cost |
|---|---|---|---|---|
| O1 | Building walls (materials.js:69-152 shader; buildings.js archetypes :160-1132, terrace :1081/:1098 "brick" is a colour) | vertex colour x grime 256^2 (world-space, 0.09/m, stretched vertically) x AO | Medium: brick courses / render / concrete panel / cladding detail; High: + window frames, sills, lintels | A small detail atlas (2x2 of 512 = 1024^2, 5.3 MB) sampled in world space or from vGrid, material picked per facade (pack into aFacade.w or a new 1-float attribute: memory only, no calls); faded out with the existing `lod` term so far walls do not shimmer. 1-2 samples on building pixels only. |
| O2 | Storefronts (style 4, materials.js:112-149) | grey gradient "shutter" look by day, blown-out white at night | displays/shelves silhouettes, mullions, warmer interior, night glow capped | Procedural in the same shader (no texture) or a 512 "shop interior" atlas strip; clamp night emissive. |
| O3 | Signs (signs.js:185-192, world.js:985-1000; places.js:568) | 565 textures / 219 MB, 120 px/m on every tier, own material + mesh each | Low 48 px/m, Medium 80, High 120; atlas per chunk | Tier-scaled ppm, and the Southgate per-chunk atlas pattern (southgate.js:238-282) for world signs: frees ~100-170 MB for the ground and walls, and cuts draw calls. Text must stay readable at its intended distance. |
| O4 | Roofs (materials.js:86-88 gravel 256^2 at 0.25/m) | one dark tone, moire on some roofs from the helicopter | 256 / 512 / 512 + macro tint | Membrane seams, patches, stains; per-building tint via seed. Calls 0. |
| O5 | Grime (textures.js:193, :223, 256^2) | streaks read as wood grain close up | 256 / 512 / 512 | Two scales (fine near, broad far), less vertical stretch. |
| O6 | Palms and trees (materials.js:216 foliage = vertex colour; props.js:21 palmGeometry) | flat fronds, banded trunk, blob canopies | leaf breakup on Medium+ | One 256-512 leaf-noise map projected in object/world space in the foliage onBeforeCompile (keeps instancing and the depth material); bark ring texture for trunks. ~0.3-1.3 MB, calls 0. |
| O7 | Cars (carmodels.js:699-812 atlas 1024^2 aniso 4; trim :850; interior :2636; plate region :706) | plates soft and identical, tyres/lights flat | plate variants (original text), tyre sidewall/tread, light lenses in the atlas; aniso from the tier | Same atlas size or 1024x2048 on High (+5.3 MB); paint already clearcoat physical. |
| O8 | People (humanoid.js:33 one flat material per colour, cached) | flat cloth | subtle fabric/denim noise | One shared 256 white-based map on the cached materials (no new materials). 0.3 MB. |
| O9 | Props (materials.js:347-348 prop/propMatte vertex colour) | flat | leave; at most a shared world-space micro-noise on propMatte | Low priority, risk of shimmer. |
| O10 | Car atlas / sign / board anisotropy hard-coded 4 (carmodels.js:812, fleet.js:773, carnival-midway.js:130, fasttravel.js:244, properties.js:155, carnival-arcade.js:4209/4299) | 4 | follow the tier | One-line each. |

Not textures, but they read as low quality in the shots (for the lead / TEX-CHECK, outside both builders' files): stair-stepped
bunting shadows on Plaza Paloma (Medium and High) and striped shadow acne under cars (High).
