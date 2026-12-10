# SPEED-MEASURE notes

## Status
- Step 1 (in progress): read COMMON/SPEED, main.js loop (advance 853, _update 947, _simulate ~1640, _drawGameplay 1674), renderer.js render 111, postfx.js render 310.
- Plan: tools/perf.mjs drives the real frame (`VH.game._update(1/60)`, game frozen so rAF does nothing), wraps every system's update with timers, splits renderer.render into matrix update / shadow pass / main pass / post, reads renderer.info and the main render list (draw calls by owner), gl.finish for "GPU" time.

## Facts
- Current source == v3.0 (+4.0 fill; mp files not loaded). VH.VERSION 3.0.0.
- 2.3 release uses settings key 'vicehaven-2.3.settings.v1' (copies from 'vicehaven.' once). Same PRESETS as 3.0.
- headless.mjs boot only stores {quality} -> graphics values stay High defaults! perf.mjs stores the full preset.

## Step 1 done: tools/perf.mjs built (header documents it)
- Drives `VH.game._update(1/60)` in rAF; wraps every update; render split (matrix/shadow/main/post); render.gpu = 1px readPixels sync (gl.finish returns at once in Chrome); renderBufferDirect hook in an untimed census frame gives draw calls by owner; --ablate, --profile, --compare.
- Trial numbers (High, 1280x720): 3.0 downtown frame 16.3 ms JS (sim 3.4, render 13.0: matrix 3.45, shadow 1.75, main 7.6), 858 calls, 1.03M tris, 8643 scene objects; 2.3 downtown 12.1 ms (sim 2.4, render 9.5, matrix 1.2), 751 calls, 727k tris, 3483 objects. Swiftshader GPU ~420 ms/frame both (fill bound, 1600x900 MSAA4).
- Step 2 (running): full baseline `--targets 2.3,src --presets high,medium,low --label baseline-3.0` -> docs/dev/perf/baseline-3.0.{json,md}; log in scratch baseline.log.

## Interim findings (High, from baseline-3.0 high runs; ms = headless JS, relative only)
- 3.0 vs 2.3 per spot: JS frame 15-21 ms vs 10-13.4 ms (+40-60%); draw calls about the SAME (3.0 427-930, 2.3 491-914; 3.0 even has fewer shadow calls 60-153 vs 126-241); triangles 3.0 0.5-1.43M vs 2.3 0.38-0.91M; swiftshader GPU (fill) 3.0 ~440-480 ms vs 2.3 ~400-440 (about +8%).
- render.matrix (scene.updateMatrixWorld, three r186 walks every object): 3.4-3.8 ms vs 1.2-1.4 (scene objects 8.6k vs 3.5k). Biggest single JS regression. Profile: updateMatrixWorld+multiplyMatrices = ~24% of JS at downtown.
- render.main (cull/sort/submit) 7.2-8.3 vs 5.8-6.5.
- sim 2.5-4.2 vs 1.8-2.8: vehicles.update 0.6-0.8 vs 0.3 (updateVisual/_syncModel on all ~80 cars incl. far fixed-spot planes/buses), world.update 0.2 vs 0.03 (props._cullCanopies loops every canopy on the map each frame, props.js:498; _hidden occluder test every chunk every frame world.js:1010), Game.blips/_mapState every frame (properties.js:424 builds label strings with formatMoney for every property each frame), hud.setCrosshairState reads root.clientHeight every frame (forced layout, hud.js:461).
- Hitches: traffic.update mean 5.5 ms with median 0 at downtown_night/harborpoint = a single ~150 ms frame: vehicles.spawn building a new car type/colour body the first time (carmodels.js cache by type/lod/colour, CSG cut-up) -> stutter.

## Step 2 done: baseline-3.0 (docs/dev/perf/baseline-3.0.{json,md}), all 3 presets, both builds, profiles.
## Census (downtown, High; scratch census.mjs): 3.0 vs 2.3
- world/props InstancedMesh 1859 vs 699 (all matrixAutoUpdate=true, static); world signs 686 vs 129 (auto); chunk meshes 5764 vs 1511 in 290 vs 176 chunks; car objects 1071 vs 596: 80 vehicles, 51 are fixed-spot persistent (planes, buses, tanks...) and 48 vehicles are >400 m away (2.3: 16 fixed, 14 far).
- world root + chunk groups have matrixAutoUpdate=true -> updateMatrix() flags matrixWorldNeedsUpdate -> force=true down the whole world tree: every chunk mesh's matrixWorld is recomputed every frame (multiplyMatrices 10% of JS).
- Step 3 next: targeted run (tri owners + ablation) label detail-high.

## Step 3 done: detail-high (tri owners + ablation), clock-on-high, spawn probe (scratch spawnprobe.mjs)
- Ablation downtown High (swiftshader GPU ms, 3.0): preset 450, no MSAA 374 (-17%), shadows off 399 (-11%), no post 330 (-27%), scale 0.75 329 (-27%), draw 520 -> calls 857->584 (-32%). Headless DPR is 1, so High's maxPixelRatio 1.25 never shows here; on a PC at 125% Windows scaling High draws 1.56x the pixels.
- Clock running (as in play): world.setNightFactor 0.15-0.2 ms/frame (all sign materials), env regen ~1-1.4 ms JS each 2 s real time.
- Car body build on first (type, colour/seed): tern 77 ms, sovereign 116, ironclad 72; hauler 27-29 and beater 58-60 ms on EVERY new seed -> traffic/parked spawns hitch (traffic mean 5.5 ms with median 0 at downtown_night / harborpoint).

## RANKED LIST (final; numbers High, headless, downtown unless said)
RENDER
R1 Scene-graph matrices: render.matrix 3.5-3.8 ms vs 2.3's 1.2-1.4 (8.6k objects vs 3.5k). world.root (world.js:104) and every chunk group (world.js:133) are matrixAutoUpdate -> whole world subtree recomputed every frame; 1859 prop InstancedMeshes (props.js:423/453), 686 signs (world.js:831), TownKit shells (districts/town-kit.js:177), stashes 360 objs, sale signs, place signs, far fixed vehicles all auto. Fix: static subtrees matrixAutoUpdate=false + updateMatrix() once, world.root.matrixWorldAutoUpdate=false after build (update by hand the few moving parts: barriers, boards, fountain). Expect -2.5 ms.
R2 Triangles 1.0-1.43M vs 0.6-0.9M: world 'prop' chunk surface 124-164k (2.3: 20k), 'interior' 30-111k, TownKit parked shells 75-82k main + up to 164k in the SHADOW pass (southgate; one InstancedMesh per car park, castShadow, bounding sphere spans the park), trees (props tree/treeB/palm) 80-123k main, vistaverde trees 113k shadow. Fix: LOD/distance for trees (cross-quad impostor > ~150 m), move small merged stuff to `detail`/`minor` surfaces, shells: castShadow only near (< shadow extent + radius) and low-poly far shell, split shell/tree batches by cell so the shadow camera culls them.
R3 Culling/submission render.main 7.2-8.3 vs 6.0-6.5: per-mesh frustum tests on ~2.1k visible meshes (intersectsObject ~6% JS). Fix: chunk-level frustum cull (hide whole chunk group when its box is outside the frustum, before three walks it), merge prop batches per chunk (or 2x2), hide fixed-spot vehicles beyond 400 m (aircraft 15-26k tris and ~10 calls visible from downtown).
R4 Draw calls (not the regression: 3.0 427-930 vs 2.3 491-914 High; shadow calls 3.0 fewer). Chunk surfaces ~15 materials x 35-40 chunks = 450-500 calls; cars 47-74; Jay 24-34 x2 passes; signs 9-22. Fix for the slow-PC budget: far-chunk merge (one mesh per material per 2x2 chunks beyond ~400 m), texture-atlas the ground materials (road/asphaltTop/sidewalk/plazaTop/grassTop/grass) into one, Jay's 24 meshes -> few merged parts.
R5 Fill (GPU): ablation above. Auto-quality levers in order: post (bloom+composite) / renderScale / MSAA / shadows. Consider High maxPixelRatio 1.0 (DPR scaling invisible here).
R6 Memory: textures 115 -> 593, geometries 1.2k -> 4.2k after visiting spots (per-sign CanvasTexture, district builds) vs 2.3 ~190/1.9k: sign atlas.
SIM
S1 Car-model build hitches 27-116 ms per new type/colour (carmodels.js:1426 bodies cache, vehicle.js:173, spawns from traffic.js:735, vehicles.js:822): prebuild the palette at load or time-slice, cache bodies by type and colour the paint by material/instance colour.
S2 vehicles.update 0.6-0.8 ms vs 0.3 (vehicles.js:871): updateVisual/_syncModel/setShadows on all ~80 vehicles, 51 of them fixed-spot persistent (48 >400 m). Fix: skip sleeping/parked/unmoved, hide & skip far fixed spots.
S3 Game.blips()/_mapState every frame (main.js:1234/1260/1729): properties.js:424 formats label strings with formatMoney for every property, every frame (~2% JS, allocates). Cache at 4 Hz / on change.
S4 hud.setCrosshairState reads root.clientHeight every frame (hud.js:464) = forced layout; cache on resize.
S5 props._cullCanopies loops every canopy on the map each frame (props.js:498; ~1% JS, 3x the trees of 2.3): spatial grid / only near camera.
S6 world.update 0.2 vs 0.03: occluder _hidden() every frame for all 290 chunks (world.js:1010); setNightFactor all sign mats every frame (world.js:1038 via main.js:1704): only when glow changes.
S7 env reflections regen every 2 s real time while the clock runs (environment.js:426): only when the sky changed noticeably.
S8 crowd p95 spikes 1-2.6 ms at spawn ticks (crowd.js:759), minor.

## Status: DONE. Report in docs/dev/reports/SPEED-MEASURE.md. For later re-measures: same spots/flags, e.g. `--targets 2.3,src --presets high,medium --label after-X` and `--compare baseline-3.0.json,after-X.json`.
