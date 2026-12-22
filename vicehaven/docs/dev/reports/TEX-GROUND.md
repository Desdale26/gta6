# TEX-GROUND report

All code is in the lead's commits up to c87a5c1. This last run changed no code. It ran perf, shots and the checks.

## Built
- **Tiers:** `graphics.textures` low/medium/high/ultra (settings.js:24-40). Old saves take their preset's value (settings.js:211-215). Menu "Texture detail" (ui.js:39). `VH.Textures.tier` is 0..3 and `setTier` repaints live and emits 'textures:tier' (textures.js:684-790). Anisotropy is 4 / 8 / device max (up to 16) (renderer.js:73-76). Every map, and TEX-OBJECTS' wallDetail, is uploaded with initTexture during loading (textures.js:732, main.js:162-164).
- **Ground (G1-G9):** new asphalt, paving, grass, concrete, macro, grain and water-normal painters on a fast periodic noise (textures.js:107-600). Maps are 512 px at Low and 1024 px at Medium/High; High adds an asphalt normal map.
  - At Medium and up, one ground shader patch (materials.js:553-720): a single 230 m world-space macro sample (tone, hollows, oil, mix mask), and a second anti-tiling sample only within 60 m and where the mask asks for it.
  - Puddles and night glints appear on tarmac only when it is wet (uVhWet, weather.js:235).
  - Water: footprint anti-aliasing on every tier, normal-map ripples from Medium up.
  - Low keeps the old shaders.
- **60 fps:**
  - postfx.js:153-190: FXAA inside the composite pass (no extra pass), with a light sharpen on pixels that are not on an edge.
  - MSAA only when `graphics.msaa` is set (Ultra) (postfx.js:285). Bloom starts at quarter resolution on every level (postfx.js:322).
  - renderer.js:14-26: a point or spot light that is off skips its lighting block (uniform branch, no recompiles).
  - renderer.js:231-283 LightPool: the 5 occasional lights (explosion flash, siren, headlights, helicopter searchlight, club light) now share one point light and one spot light. Lights per lit shader went from 7 to 4.
  - settings.js: Ultra's pixel ratio 2 → 1.5 and its shadow map 4096/120 → 3072/105 (:48). The version-3 migration re-applies the new preset values for players on a preset (:239-244). Autodetect: Arc or Iris → High (:261). Menu text at ui.js:30 and :50.

## GPU proxy before/after
Paired A/B in one browser at his screen (1280×720 CSS, DPR 1.5). Each figure is the sum over 8 poses of the median render+readPixels ms (swiftshader). "v3.1" is commit a309d5e.

| preset | v3.1 | now | change |
|---|---|---|---|
| Low | 1810 | 1432 | **-21%** |
| Medium | 3207 | 3114 | -3% |
| High | 7370 | 6151 | -16% |
| Ultra | 11443 | 11194 | -2% |
| **new High vs old Ultra** | 11581 | 6628 | **-43% (target met)** |

Pixel proxies at his screen:
- Old Ultra: 1920×1080 with 4× MSAA = 8.3 M samples, a 16.8 M-texel shadow map, bloom from 960×540.
- New High: 1600×900 with FXAA = 1.44 M samples (-83%), a 4.2 M-texel shadow map (-75%), bloom from 400×225, draw distance 950 m instead of 1400 m.

perf.mjs (docs/dev/perf/tex-ground-2.*, 8 spots, runs one after the other so ±20%):
- render.gpu: Low -9%, Medium +2%, High -13%.
- Max draw calls: Low 406→405, Medium 646→645, High 840→844. Triangles unchanged.
- Lights 7→4. Shader programs: Low 69→77, Medium 131→155, High 132→158.

Texture memory (census after the tour, GPU sampled): High 171.6 MB, Medium 103 MB, Low 65 MB. My ground maps are 8.0 / 19.7 / 37 MB. Generating them takes 0.26 / 0.66 / 1.0 s (was 0.30 s), and boot to the title screen is not slower.

## Verified
- Smoke 73/73, save-test passed, mp-test `--only 3,16,27` 23/23, `node --check` on all 12 touched files.
- Shots looked at in docs/dev/perf/tex-shots/ground/high/ (all 19 views plus the census): funfair_night (bloom as before), rain_night (wet sheen and glints), road_grazing (crisp lane lines at distance), parked_car, heli_rooftops. The Medium set is in ground/medium/.

## Short or rough
- **Ultra is only 2% cheaper:** it keeps 4× MSAA at 1080p (the menu says "separate, powerful graphics card"). **The user plays Ultra and the migration keeps his preset, so he must pick High to get the 43% cut.** Please say so in What's new, or migrate Ultra → High on Intel GPUs if you want it to happen by itself.
- **Medium is only 3% cheaper** (it had no MSAA to remove). Views mostly filled with ground cost 6-8% more (downtown_foot, road_grazing, airport_apron); the others cost less.
- **CPU render.main (perf.mjs): Low +18%, Medium +10%, High -2%.** These are sequential runs and I did not pair them. There are more shader programs now. TEX-CHECK should measure this back to back.
- **Helicopter view:** flat dark roofs show stripes running across the screen, at Medium and High (faint before). It is not shadow acne: the stripes stay with the shadow bias raised about 10×. It looks like two roof surfaces in the same plane fighting for depth, now visible because of TEX-OBJECTS' new roof map. The sharpen makes it slightly worse (scratch TEX-GROUND/s8/heli-cmp.png and bias-cmp.png).
- **Autodetect:** a GPU that reports plain "Intel(R) Graphics" (some Meteor Lake laptops) still gets Medium.

## Edits outside my files
- One line each in fx.js:752, club.js:160, police.js:323 and vehicles/feedback.js:39,42 (`VH.LightPool.add` instead of `scene.add`).
- main.js:162-164, weather.js:235, and the materials.js ground and water sections.
- The scratch v3.1 git worktree has been removed.
