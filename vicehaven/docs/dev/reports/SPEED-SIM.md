# SPEED-SIM report

The simulation work is done. Per-frame simulation time in 3.0 (src) is now lower than in 2.3 at every spot where both were measured. Against the code before my edits (commit 346088d), simulation time drops by about 25-55% depending on the spot. The long one-off hitches when a car body was built are gone in normal play. Behaviour is unchanged: smoke, save-test, validate-story and dry-run --dlc all pass.

## Final numbers

### 1. Back-to-back, before (346088d) vs now (src)
High preset, 12 frames x 4 directions per spot, from tools/perf.mjs. Files: docs/dev/perf/speed-sim-b2b.{json,md}. Each cell is median / mean in ms of CPU time per frame. The renderer is software, so ms are relative. Another perf.mjs run started right after mine finished, so it did not overlap my measurement.

| spot | sim before | sim now | vehicles before -> now | crowd before -> now | mapState before -> now | crosshair before -> now | world.update before -> now |
|---|---|---|---|---|---|---|---|
| downtown | 3.3 / 5.69 | 1.8 / 2.64 | 0.5/0.76 -> 0.2/0.23 | 0.2/0.42 -> 0.2/0.19 | 0.3 -> 0.1 | 0.2 -> 0 | 0.2 -> 0 |
| airport | 4.05 / 4.18 | 2.4 / 2.58 | 0.5/0.63 -> 0.2/0.26 | 0.75/0.85 -> 0.5/0.52 | 0.2 -> 0.1 | 0.2 -> 0 | 0.1 -> 0 |
| harborpoint | 3.4 / 4.05 | 1.6 / 2.59 | 0.6/0.65 -> 0.2/0.31 | 0.3/0.66 -> 0.2/0.23 | 0.3 -> 0.1 | 0.2 -> 0 | 0.2 -> 0 |
| coralmarina | 2.6 / 3.59 | 1.75 / 1.88 | 0.5/0.52 -> 0.2/0.21 | 0.3/0.46 -> 0.25/0.29 | 0.2 -> 0.05 | 0.2 -> 0 | 0.1 -> 0 |
| funfair_night | 2.7 / 3.21 | 2.0 / 2.18 | 0.5/0.54 -> 0.2/0.31 | 0.3/0.41 -> 0.3/0.29 | 0.2 -> 0.1 | 0.2 -> 0 | 0.1 -> 0 |
| drive | 1.3 / 1.52 | 0.8 / 0.90 | 0.2/0.24 -> 0.1/0.12 | 0.2/0.24 -> 0.1/0.10 | 0.1 -> 0 | 0 -> 0 | 0.1 -> 0 |

The scenes are comparable: car counts (73-86) and ped counts match within noise, and draw calls are about the same. The world.update drop comes from SPEED-RENDER's world.js changes, not mine.

### 2. 2.3 vs src, sim median (ms)
From the final run (docs/dev/perf/speed-sim-final.{json,md}, 2026-12-11, high, 8 frames). That run completed: all 11 src spots and 6 of them on 2.3.

| spot | downtown | downtown_night | oldmarket | harborpoint | airport | drive |
|---|---|---|---|---|---|---|
| 2.3 | 2.05 | 2.60 | 1.90 | 2.00 | 2.90 | 1.20 |
| src | 2.00 | 1.80 | 1.75 | 1.80 | 2.30 | 1.00 |

The other src spots (sim median): vistaverde 1.80, sunreel 1.70, coralmarina 1.80, neonstrand 1.80, funfair_night 2.15. The highest src spot (airport 2.30) is under 2.3's busiest spot (2.90).

Sim means at the same spots, baseline-3.0 -> final: coralmarina 4.72 -> 1.93, airport 4.24 -> 2.65, harborpoint 8.01 -> 2.13, downtown_night 10.41 -> 2.27.
- In baseline-3.0, downtown_night and harborpoint were dominated by car-model build hitches.
- In the final run, downtown's mean of 4.05 comes from one outlier frame in game.simulate (mean 2.17 against a median of 0.3). This is the remaining case described below.

## What I changed (by SIM item, biggest first)
- **S1, car-body build hitches** (70-171 ms frames):
  - carmodels.js (a small addition, agreed in the notes): `isBuilt` and `prebuildNext`.
  - main.js title and pause screens: after 1 s on the title, build one unbuilt body per frame (every type, every livery colour, lod 0).
  - vehicle.js `_buildModel`: a livery car uses a colour that is already built, so play never stalls.
  - Result: after the warm-up (7.7 s headless, behind the title), every build or spawn takes 0.6 ms or less. The worst frame in the bench fell from 70-171 ms to 3-22 ms.
- **S2, vehicles.update**:
  - vehicle.js `updateVisual`: a car that is asleep and has not moved since it was last placed skips the lerp and `_syncModel` (`_atRest` / `_restKey`).
  - bikes.js: the same, except while a bike is toppling.
  - aircraft.js: the same idea (`_placedAt`).
  - About 59 of 79 vehicles downtown are at rest. vehicles cost went from 0.19-0.24 to 0.085-0.125 ms on the bench.
- **S3, blips and mapState**: properties.js builds shared blip objects once, keyed by upgrade state, instead of every frame (mapState 0.17 -> 0.03 on the bench).
- **S4, crosshair layout**: hud.js `setCrosshairState` caches the HUD height and clears it on resize, so it no longer forces a layout every frame (0.2-0.3 -> 0).
- **Traffic and collisions**:
  - traffic.js `_senseAhead`: one bounding box over the path samples, then tests only the vehicles inside it. This is an exact superset of the old test, in the same order.
  - vehicles.js `_collidePairs`: checks for a sleeping pair first.
  - vehicles.js `findEnterable`: a cheap box reject first.
- **Crowd**:
  - crowd.js: the movers list is built once per update; checks use squared speed and test distance before speed; the separation grid reuses pooled arrays.
  - S8, crowd spawn spikes: humanoid.js `rigFrom` / `_cloneRig`. Each crowd agent clones one template rig instead of building about 40 geometries that nothing draws. Cost per person fell from 1.18 to 0.15 ms, and joint matrices are identical.
- **S7, environment**: environment.js `setTime` re-renders the PMREM reflection only after the sky has moved 0.25 h (at dawn and dusk) or 0.5 h (otherwise). In photo mode, and on any cloud or weather change, it still re-renders at once.
- **S5 and S6** (props canopy cull, world.update chunk visibility): left to SPEED-RENDER, which owns world.js and props.js. world.update now measures about 0.

## Checks
- `node --check` on every file I touched: OK (re-run now).
- smoke 73/73, save-test all passed, validate-story 0 problems (1 known warning), dry-run --dlc 51/51. These ran before SPEED-RENDER's latest changes to world.js, props.js, renderer.js and settings.js, so SPEED-RENDER and SPEED-CHECK should re-run them on the final tree.

## Remaining / for the checker
- vehicles.fixedUpdate and game.simulate still have a mean above their median (downtown 0.65 vs 0.4, harborpoint 0.76 vs 0.2).
  - Cause: perf.mjs skips the title screen, so the first car of a non-livery type is built during play (72-88 ms, once per type).
  - In the real game the title warm-up builds these before play.
  - If the checker wants perf.mjs to see warm play, it should wait about 8 s on the title.
- Files:
  - Notes: docs/dev/notes/SPEED-SIM.md (file:line map).
  - Measurements: docs/dev/perf/speed-sim-final.{json,md} and docs/dev/perf/speed-sim-b2b.{json,md}.
