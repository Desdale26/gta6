# SPEED-RENDER report

## What I built
- **R1: matrices** (world.js:358/367/402). `freezeStatic()` freezes the 6k objects under `world.root`. `scene.matrixAutoUpdate=false` matters most, because the Scene was forcing a matrix update down all 8.7k objects every frame. `world.root.updateMatrixWorld` skips the walk and wakes for 2 frames on `childadded`. Barrier arms (town-kit.js `updateBarriers`) now update their own matrices. Downtown matrices went from 3.5 to 1.3 ms. A movers check over 30 spots, day and night, found no mismatches.
- **R3: view cull** (world.js:414 `_cullView`, from `scene.onBeforeRender`). A chunk is hidden when it is fogged, occluded, or outside the frustum together with its sun-extruded shadow box. Pixel diffs of cull on/off match those of identical renders. `world.noViewCull` turns it off for tests.
- **R3b: far vehicles** (vehicles.js `update`, a small edit in SPEED-SIM's file). A vehicle is hidden beyond the smaller of 200× its length (about 4 px) and where the chunks stop (98% fog). It is never the player's own vehicle, and it is only un-hidden by the code that hid it. This hides 26–38 vehicles and saves about 20 calls and 45–50k triangles at downtown and Neon Strand. The only pixel differences were HUD toasts and a blinking light.
- **R2: tree LOD** (props.js:283-295, 446, 572; `LOD_FAR` 200 m). Far trees and palms use a quarter of the faces and share `instanceMatrix`. Across 8 views compared with LOD on and off, only the HUD changed, and zoomed crops look the same. Triangles fell 8–15% per frame.
- **R2: parked-car shells** (town-kit.js `shellGeometry(far)`, `relod`, `updateShells`, `SHELL_LOD` 150 m). Each shape gets a near pair and a far pair; the far model has about 110 faces instead of 266. They are packed at 2 Hz, and hidden spot shells are drawn in neither pair. The bounding box stays full-size for the chunk cull. The far model also casts shadows: without that, the long evening shadows went missing. Parked-car triangles (main/shadow): Southgate 82k/116k → 43k/58k, Gateway 207k/202k → 105k/94k. Total for one Long Stay view: 1.24M → 0.74M. Spot hide and show still toggle the collider.
- **R2: interiors**: no change. Hiding them beyond 200 m saved nothing in 6 of 7 views; they already stop at 400 m.
- **Goal 3: Auto quality** (settings.js:179-199, renderer.js:132-206+, postfx.js:241, ui.js toggle). It is on by default.
  - It lowers the resolution first, from 1.0 down to 0.6, then steps effects and shadows down. It uses hysteresis and backoff, and only acts while you are playing.
  - On first launch, a benchmark of 0.8 s or less picks the preset.
  - Old settings files load; they get `auto`.
  - I tested it with synthetic frame-time models: GPU-bound, very slow, capped at 30 fps, CPU-bound, and a fast PC.
- **R5:** High keeps maxPixelRatio 1.25. 2.3's High had 1.25 too, and Auto's dynamic resolution scales a high-DPI PC down first.
- **R6** (sign atlas): not done. It is not quick, and it affects memory only.
- Done for SPEED-SIM: S5 (canopy grid) and S6 (occlusion only on chunks still in view; night-glow throttle).

## Measured: docs/dev/perf/speed-render-final.{md,json}
This run includes SPEED-SIM's work, and only my browser was running.

| Preset | 2.3 worst frame | 3.0 baseline worst | Now worst |
|---|---|---|---|
| High | 12.9 ms | 22.1 ms (31 of 33 spots above 2.3) | 12.3 ms (no spot above 2.3's frame time, calls or shadow casters) |
| Medium | 11.9 ms | – | only oldmarket above 2.3: 12.8 ms (render 9.8 against 9.5) |
| Low | 9.7 ms | – | no frame-time excess |

| High spot | 3.0 baseline | Now |
|---|---|---|
| Downtown | 17.1 ms | 10.3 ms (2.3: 10.6) |
| Southgate | 16.7 ms | 11.4 ms |
| Gateway | 16.3 ms | 11.1 ms |
| Drive | 14.1 ms | 9.4 ms |

Shadow casters at downtown fell from 810 to 422.

## Still over 2.3's worst
- **High:**
  - Simulation at the airport (2.7 ms) and the shuttle (2.4 ms), against 2.35. This is SPEED-SIM's area.
  - Render on foot: 10.45 ms against 10.30.
  - Triangles at Southgate (1057k) and Palm Crescent (958k), against 930k.
- **Medium:** triangles at Southgate, 893k against 836k.
- **Low:** triangles at Southgate, Palm Crescent and Vista Verde (484k).

The biggest owner left is the merged chunk "prop" surface: 116–125k at Palm Crescent, against 20k in 2.3. Next would be moving small detail onto the distance-limited detail and minor surfaces. A finer interior split is a second option.

## Checks
- `node --check` passes on every file I touched.
- smoke: 73/73
- save-test: all passed
- validate-story: 0 problems
- dry-run --dlc: 51/51

## Edits outside my files
- vehicles.js: the far-vehicle hide
- town-kit.js: barrier matrices and the shells (scene content)
- props.js: S5 canopies
