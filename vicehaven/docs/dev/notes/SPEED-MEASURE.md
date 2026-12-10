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
