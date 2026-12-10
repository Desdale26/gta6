# SPEED-MEASURE report

## What I built
`tools/perf.mjs` is new, and its header explains how to use it. It boots a target (`src`, `2.3`, `3.0`, `dist` or a path) at a preset in headless swiftshader and drives the game's real frame: `VH.game._update(1/60)` inside requestAnimationFrame. It runs 33 spots, each from 4 camera directions: the old districts, all 12 districts added in 3.0, the 6 added in 4.0, Isla Paloma, the bridge, the funfair at night, a shuttle stop, a run on foot and a 4.7 km drive at 30 m/s. For each spot it records the median and p95 of:
- every update: each core module and each of the 43 systems
- the render, split into matrices, shadow, main and post
- GPU time from a 1-pixel readback (`gl.finish` returns at once in Chrome)
- calls and triangles for each pass, and calls and triangles for each owner
- objects, casters, lights, programs, textures, cars and peds

Options: `--ablate` changes one setting at a time, `--profile` takes a CDP CPU profile, `--clock on` runs the clock as in play, and `--compare` lines up earlier runs.

Output is in `docs/dev/perf/`:
- `baseline-3.0.{json,md}`: 2.3 and 3.0 at High, Medium and Low, with profiles
- `detail-high`: triangles for each owner, plus the ablation
- `clock-on-high`

**How to read the numbers:** milliseconds are CPU-relative only. Counts are exact.

## Results: 3.0 against 2.3's worst spot
| Preset | 2.3's worst frame (headless JS) | Spots above it in 3.0 | 3.0's worst |
|---|---|---|---|
| High | 13.4 ms | 31 of 33 | 22.1 ms |
| Medium | 15.7 ms | 15 of 33 | – |
| Low | 9.7 ms | 31 of 33 | – |

- **Draw calls did not regress.** At High, 3.0 makes 427–930 calls against 2.3's 491–914, and 3.0 makes fewer shadow calls.
- **CPU went up 40–60% across the board.** Downtown at High went from 12.1 to 17.1 ms:
  - Matrices: +2.4 ms
  - Culling and submission: +1.8 ms
  - Simulation: +1.0 ms
- **Triangles went up about 40%.** 3.0 draws 1.0–1.43M against 2.3's 0.6–0.9M.
- **GPU (swiftshader fill) went up only 4–9%.**
- **Stutter:** p95 frame times are often 25–38 ms, from car models being built in the middle of play (S1).

The likely conclusion is that the user's PC is CPU-bound. That fits 3.0 being about 40% slower everywhere.

## Ranked list (full version with file:line in notes/SPEED-MEASURE.md)

### RENDER
1. **R1: Scene-graph matrices cost 3.5–3.8 ms; 2.3 spent 1.2–1.4.** 3.0 has 8.6k objects against 3.5k.
   - Cause: `world.root` (world.js:104) and every chunk group (world.js:133) have matrixAutoUpdate on. So all 5.8k chunk meshes, 1,859 prop InstancedMeshes (props.js:423/453), 686 signs (world.js:831) and the shells get their world matrix recomputed every frame.
   - Fix: turn matrixAutoUpdate off on static subtrees and call `updateMatrix()` once. Set `world.root.matrixWorldAutoUpdate=false` after the build, and update the few moving parts by hand.
   - Expected gain: about 2.5 ms.
2. **R2: Triangles.**
   - The chunk "prop" surface carries 124–164k (2.3: 20k).
   - "interior" carries 30–111k.
   - TownKit parked shells (town-kit.js:177) carry 75–82k in the main pass and up to 164k in the shadow pass. Each car park is one InstancedMesh that casts shadows.
   - Trees carry 80–123k.
   - Fix: tree LOD or impostors beyond about 150 m; move small merged detail onto the detail/minor surfaces; shells cast shadows only when near and use a low-poly far version; split batches into cells so the shadow camera can cull them.
3. **R3: Culling and submission cost 7.2–8.3 ms; 2.3 spent 6.0–6.5.** About 2.1k visible meshes are frustum-tested one by one.
   - Fix: cull whole chunks against the frustum; merge prop batches per chunk; hide fixed-spot vehicles beyond 400 m (from downtown you can see the aircraft: 15–26k triangles and about 10 calls).
4. **R4: Draw call budget.** These are not a regression, but slow PCs need fewer.
   - Chunk surfaces: about 15 materials × 35–40 chunks = 450–500 calls.
   - Cars: 47–74. Jay: 24–34, drawn in both passes. Signs: 9–22.
   - Fix: merge far chunks into one mesh per material per 2×2 block; put the ground materials in one atlas; merge Jay's meshes. Draw distance 520 alone cut calls by 32%.
5. **R5: Fill.** Ablation at downtown (swiftshader GPU):

   | Change | GPU change |
   |---|---|
   | Post-processing off | −27% |
   | Render scale 0.75 | −27% |
   | MSAA off | −17% |
   | Shadows off | −11% |

   These are the levers for Auto quality. Headless runs at device pixel ratio 1, so High's maxPixelRatio of 1.25 never shows here. On a PC at 125% Windows scaling, High draws 1.56× the pixels, so consider a cap of 1.0.
6. **R6: GPU memory.** Textures grow from 115 to 593 and geometries from 1.2k to 4.2k after visiting spots, because every sign has its own CanvasTexture. Fix: a sign atlas.

### SIM
1. **S1: Car body builds cause 27–116 ms hitches** whenever a new type or colour appears (carmodels.js:1426). hauler and beater take 28–60 ms on every new seed, so traffic and parked-car spawns stutter.
   - Fix: prebuild at load or time-slice; cache bodies by type and colour the paint per instance.
2. **S2: vehicles.update costs 0.6–0.8 ms; 2.3 spent 0.3** (vehicles.js:871). It syncs all 80 cars; 51 are persistent fixed spots and 48 are more than 400 m away.
   - Fix: skip parked or unmoved cars; hide and skip far ones.
3. **S3: Game.blips() and _mapState run every frame** (main.js:1234/1260). properties.js:424 formats money strings for every property each time.
   - Fix: cache at 4 Hz.
4. **S4: hud.setCrosshairState reads clientHeight every frame** (hud.js:464), which forces a layout.
   - Fix: cache it on resize.
5. **S5: props._cullCanopies loops over every canopy on the map each frame** (props.js:498).
   - Fix: a spatial grid.
6. **S6: world.update costs 0.2 ms; 2.3 spent 0.03.** It runs occluder tests on all 290 chunks every frame (world.js:1010), and setNightFactor touches every sign material every frame (world.js:1038, 0.15–0.2 ms with the clock on).
   - Fix: only update on change, and throttle.
7. **S7: Reflections are regenerated every 2 s of real time** while the clock runs (environment.js:426). That costs about 1.4 ms of JS plus a PMREM pass.
   - Fix: regenerate only when the sky has changed noticeably.
8. **S8: Crowd spawn spikes** of 1–2.6 ms at p95. Minor.

## What 2.3 did differently
Compared with 3.0, 2.3 had:
- 176 chunks against 290
- 1.5k chunk meshes against 5.8k
- 699 prop batches against 1,859
- 129 signs against 686
- 16 fixed-spot vehicles against 51
- 24 systems against 43
- no parked shells, and a light chunk prop surface (20k triangles against 124–164k)

## Checks and edits
I made no game changes; the only new tool is `tools/perf.mjs`, which passes `node --check`. Only my own browser ran during the runs, except that the ablation's milliseconds are noisy (the counts are fine). I did not run smoke or save-test because I touched no game files. Only my own files changed: `tools/perf.mjs`, `docs/dev/perf/*`, my notes and this report.

`headless.mjs` `boot(…, 'medium')` only stores `{quality}`, so the graphics values stay at the High defaults. `perf.mjs` stores the whole preset.
