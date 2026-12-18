# SPEED-FIX report

All four SPEED-CHECK findings were real. Three are fixed. Finding 1 (goal 1) is met on every exact count; what is left is run-to-run noise in the millisecond figures and the relative swiftshader fill at Medium and Low. Scratch scripts are in scratchpad `SPEED-FIX/`; notes are in `docs/dev/notes/SPEED-FIX.md`.

## Findings

**1. HIGH: Goal 1 not met. Fixed for triangles, calls and casters; ms are noise; Medium/Low fill left.** `propsrc.mjs` and `drawnsrc.mjs` (which generator drew the triangles at each spot) showed most of the chunk "prop" surface was sub-pixel relief beyond 320 m. Each fix draws the same thing more cheaply:
- Ribs and corrugations moved to the distance-limited `detail` surface: containers, sheet walls, wagons, roll doors, outskirts containers, wagon bogies (ironside.js, cindercreek.js, outskirts.js). Picket fences: pickets become detail, with one thin board on a new far-only `propFar` surface (world.js `distant`).
- world.js `splitGeometry`: `detail*` surfaces are cut into 64 m pieces and `interior` into 32 m pieces. The pieces share vertex buffers, and cells under 600 triangles are pooled. Rooms are now hidden by each piece's own distance, not the chunk's.
- Cars: past 150 m `CarModel.setFar(2)` draws the existing low-detail build, about 1.6k triangles instead of about 6k. These bodies are built while loading (`prebuildLow`, 0.27 s), never in play.
- Trees, palms and parked shells cast their shadow with their far model, through InstancedMesh count hooks: count 0 in the picture, all instances in the shadow pass. A batch casts only while one of its members is inside the sun's shadow map (`Environment.shadowTest`).
- `renderer.detailScale()` scales the LOD distances by pixel density (Low 0.75, Medium 0.9), so detail goes at the same size on screen.
- Tried and reverted: a layer-1 tree shadow proxy (r186 tests layers against the view camera, so the near palms lost their shadows).

Visual checks (`vis.mjs`, the same frame with each change toggled, crops viewed):
- cars at 160 and 220 m through a 5x lens: 265 px differ (rear-window shading)
- ribs at 380 m: 28 px
- pickets: 0 px
- rooms: 0 px
- shells at 18:06: 0 px
- tree shadows: outline detail only

Solidity: 0/0 on the rail yard, Cinder Creek and the Southgate market.

**2. HIGH: Dusk lighting jumps. Fixed.** environment.js `_skyMoved` rebuilds the reflections once the sky has changed about 1.5%, and the 2 s cap is kept. At dusk that means every 2 s, as in 3.0; at midday about every 12 s. The worst step is now −2.0% (RMSE 1.4%), down from −16% (9.4%) (`envrate.mjs`).

**3. MEDIUM: Auto freezes on a tier change. Fixed.**
- No tier changes a shader any more. "Shadows off" under Auto keeps the shadow map and casters but sets intensity 0 and stops updating (environment.js `held`, `settings.shadowTier(own)`).
- The last effects tier is `bare`: post-processing stays on, without the glow (postfx.js, settings `EFFECT_CAPS`).
- Programs stayed at 120 through 12 switches. First frames at tiers 2, 3 and 4 took 144/139/126 ms, against 2896 and 3733 ms before.
- Left: tier 1 (MSAA off) has one 2 s frame with 10 ms of JS: swiftshader's per-sample-count pipeline JIT, cached afterwards. No three.js shader changes there.

**4. LOW: Auto inactive below 4 fps. Fixed.** renderer.js: a pause is now a gap over 2 s, and a window may be 3 frames over 2.5 s. At about 2 fps (1280x720) the scale goes 1 to 0.6 in 26 s and tiers 1–4 follow, with no hunting.

## Tests (final code)
- smoke 73/73
- save-test: all passed
- validate-story: 0 problems (1 known warning)
- dry-run --dlc: 51/51
- `node --check` on every touched file

## Final perf (`docs/dev/perf/speed-fix.*`, 2.3 + src, nothing else running)

| Preset | src worst tris | 2.3 worst tris (SPEED-CHECK's run / this run) | src worst calls | 2.3 worst calls | Southgate tris before → now |
|---|---|---|---|---|---|
| High | 884k (Southgate) | 910k / 990k | 889 | 918 / 963 | 1071k → 884k |
| Medium | 691k | 820k / 881k | 671 | 798 / 858 | 890k → 691k |
| Low | 448k | 469k / 504k | 427 | 543 / 581 | 557k → 448k |

- **Shadow casters:** src at most 434, against 2.3's 742.
- **Other SPEED-CHECK spots, now** (all under):
  - Palm Crescent High 819k / Low 431k
  - Vista Verde 659k / 359k
  - Lantern frame 10.35 ms, against 13.4 before
  - Low: shuttle 6.8 ms and funfair 6.2 ms (were 9.05 and 8.95)
- **Drive, High:** 9.5 ms and 673k triangles, against 2.3's 10.2 ms / 990k in this run.
- **ms is noise:** 2.3's own maxima moved by up to 1.6 ms between runs. A back-to-back A/B against 3108dc2 (`perf/ab.*`) shows this work is CPU-neutral (sum of frame 155.0 vs 156.4 ms; render 124.5 vs 125.3; sim 28.7 vs 29.0). The single-spot overruns in this run are High downtown render 11.35 vs 10.70, and Medium airport/onfoot sim. They follow no change.
- **Left: GPU fill (relative).** High is level: Southgate 431, against 2.3's 431 (SPEED-CHECK's run) and 458 (this run). Medium is 284 against 260–270, and Low is 162 against 140–145 (Southgate, Gateway). Fill is pixels and overdraw, not triangles; on a slow PC Auto's dynamic resolution covers it.

## Edits
Files changed:
- renderer.js, postfx.js, settings.js, environment.js
- world.js, props.js
- carmodels.js, vehicles.js
- town-kit.js, ironside.js, cindercreek.js, westnorth-kit.js, outskirts.js
- main.js: one line, `prebuildLow`
