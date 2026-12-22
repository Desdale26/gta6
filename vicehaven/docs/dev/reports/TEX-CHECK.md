# TEX-CHECK report (reviewer)

Build: the texture pass as committed (c87a5c1; texture files unchanged up to e9f3a6b). Baseline: the v3.1 source (a309d5e) unpacked to scratch and measured back to back with the new build. Notes: docs/dev/notes/TEX-CHECK.md.

## What I ran
- Shots of all 19 poses at Low, Medium and High, with census (docs/dev/perf/tex-shots/check/). I looked at all 57 before/after pairs. I also shot Ultra with census.
- perf.mjs, v3.1 against the new build, all 33 spots: Low (tex-check.*), Medium (tex-check-mh.*), High (tex-check-h.*).
- A paired GPU proxy at his screen (1280×720 CSS at DPR 1.5, 8 poses, A/B in one browser).
- Paired CPU timing, first-view hitch, Auto quality steps, motion flicker, smoke, save-test, mp-test and solidity.

## Findings
HIGH
1. **Goal 2 is not met on Ultra, his preset:** 10670 → 10546 (−1.2%, aim about −40%). road_grazing got 22% slower. The version-3 migration (settings.js:241-244) keeps him on Ultra. Ultra holds 349 MB of textures.
2. **Goal 2 is not met on Medium:** 3689 → 3482 (−5.6%), where the aim was a bigger cut than High's. In perf.mjs, render.gpu fell only 4%, and some ground views got slower: onfoot +17%, palomacove +18% (also +46% on High), lantern +15% (+22% on High).
3. **High against old High is only −14.7%** (7115 → 6067; TEX.md asks about −40%). Against old Ultra it is −40.2%, which only just meets the target. downtown_foot (−34%), road_grazing (−33%), funfair (−37%) and plaza (−37%) each fall short.
4. **Texture memory is over budget** (every texture, as the brief counts it): High 286 MB (aim 200), Medium 177 MB (aim 110), Low 117 MB; before, every tier was 376 MB. Sign canvases alone take 142 MB at High and 84 MB at Medium.

MEDIUM
5. **High has no MSAA, so thin edges alias.** The kerb line breaks into dots, and railings and bumpers show stair-steps (crop of shop_fronts). That is short of "at least as good as today's Ultra".
6. **The ground shimmers in motion on High.** Flicker, v3.1 → now: road_grazing 1.81 → 7.08 (pixels that pop: 1.1% → 11%) and park_lawn 1.95 → 5.10. The biggest share comes from the FXAA sharpen, then anisotropy 16, then the asphalt normal map. On Medium the road goes 1.79 → 3.02.
7. **Helicopter views show stripes on roofs at High and Medium; Ultra's MSAA hides them.** The cause is coplanar faces: the cornice box's top face covers the whole roof at the same height as the roof quad (buildings.js:274-275, also 216-217, 298-299, 349-350, 418-419, 747-748). The new roof tint and gravel make the z-fight visible. It is not shadow acne and not the sharpen: I ruled both out.
8. **The headlights go dark under the helicopter.** One shared spot light: the searchlight (priority 2, police.js:323, 400 + 2600 × night the whole time it is up, police.js:990) beats the headlight (vehicles/feedback.js:42). In v3.1, both lit the road.
9. **Tarmac in shade is still navy at Medium and High.** At road_grazing it averages RGB 4,17,45 (Low: 88,88,94). Only sunlit tarmac was fixed.

LOW
10. **Rain at Medium shows no wet look or puddles.** High shows only a few glints far off.
11. **Auto quality on Ultra recompiles a shader on its first step.** The step removes MSAA, which switches VH_FXAA on (postfx.js:287-291) and compiles a program: that frame took 4401 ms against 569-754 ms around it. renderer.js:293 says no step changes a shader. On High, the first two steps now remove almost nothing.
12. **Autodetect misses plain "Intel(R) Graphics".** The test at settings.js:261 only matches `/\barc\b|iris/`, so Meteor Lake U-series laptops, which report that string, get Medium.
13. **A live change of Texture detail repaints only the ground.** Nothing else listens to 'textures:tier', so signs and atlases keep their size until a reload.

## What passed
- Counts: the most draw calls in a view went 422 → 413 at Low, 681 → 673 at Medium and 888 → 893 at High (the per-spot differences come from traffic and aircraft). Triangles are within 1%. Lights went 7 → 4.
- Low is clearly cheaper: render.gpu −30%, CPU −30%.
- Paired CPU: High 134.6 → 134.6 ms, Medium +4%.
- The High perf.mjs run overlapped with the other agent's browser at both ends, so trust its counts and the paired figures, not its milliseconds.
- Boot is not slower: 10.5 → 12.3 s at Low, 9.2 → 8.9 at Medium and 11.1 → 9.6 at High. There is no first-view hitch, Auto quality recovers, and the bundle grew by about 65 KB.
- Things that look better: palms, sand, apron joints, window frames, shop goods and calmer water. Number plates are original, signs stay readable at Low, and nothing looks like a real brand. Ultra's menu text says "separate, powerful graphics card".
- Smoke 73/73, save-test passed, mp-test 3,16,27 23/23, solidity at -30,-175,30,-125 clean, and v2 settings migrate.
