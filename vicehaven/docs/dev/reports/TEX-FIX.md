# TEX-FIX report (fixer)

Build: the working tree on 1bc79fb, uncommitted. The parachute code is untouched. Baseline: v3.1 (a309d5e). "Paired" means old and new builds alternate in one browser at his screen (1280×720 CSS, DPR 1.5). Notes: docs/dev/notes/TEX-FIX.md.

## TEX-CHECK findings: 12 fixed, 1 improved but short
1. **HIGH, Ultra −1.2%: fixed for his laptop.** settings.js:95 `builtInGpu()` and the version-4 step at :269 move Ultra on built-in graphics to High, once. renderer.js:179 shows a notice. Paired, old Ultra → new High: **−43.5%**. Ultra itself (pixel cap 1.25, :39) is −29.5%. It keeps MSAA, as the setting for a separate graphics card.
2. **HIGH, Medium −5.6%: improved, still short of the aim.** Paired: −6.7% on the 8 views (−10.6% in an earlier run), −6.1% at perf.mjs's spots. Still slower: onfoot +7% and haverly +6%, both on tarmac at a grazing angle (the 1024 map). v3.1's Medium had no MSAA to remove, and most of the frame is lighting that v3.1 had too.
3. **HIGH, High only −14.7% vs old High: met for his move.** Old Ultra → new High −43.5%. Old High → new High **−18.2%**.
4. **HIGH, texture memory: fixed** (table below). signs.js:184 caps sign width per tier. Boards and atlases shrink by tier too.
5. **MEDIUM, High lost MSAA: fixed for lines and kerbs.**
   - The FXAA edge walk with sub-pixel blend.
   - Lines and kerb faces under 1.4 px are widened in the vertex shader (geometry.js:105, materials.js:768), at no measurable cost.
   - **Left:** far railings still step. 4× MSAA would cost +18% on High, so it stays a menu toggle.
6. **MEDIUM, shimmer: reduced; the road is still above v3.1.** Flicker on High, v3.1 → TEX-CHECK → now:

   | view | v3.1 | TEX-CHECK | now |
   |---|---|---|---|
   | road | 1.81 | 7.08 | 4.52 |
   | park | 1.95 | 5.10 | 3.53 |
   | downtown | 3.99 | 5.85 | 4.32 |
   | plaza | 4.67 | 5.83 | 4.72 |
7. **MEDIUM, roof stripes: fixed.** buildings.js:71 `cornice(..., roofed)`.
8. **MEDIUM, headlights under the heli: fixed.** renderer.js:284, two spot slots.
9. **MEDIUM, navy shaded tarmac: fixed.** The colour grade was the cause (postfx.js:230).
10. **LOW, rain at Medium: fixed.** materials.js:674, puddles and a wet sheen.
11. **LOW, Auto compiles on Ultra: fixed.** FXAA is now a uniform, so no Auto step compiles a program. renderer.js:344 skips steps that would change nothing.
12. **LOW, autodetect: fixed.** "Intel(R) Graphics", 0x7Dxx and 0x64xx → High (settings.js:293).
13. **LOW, live Texture detail: fixed.** signs.js:240/277 repaint signs, boards and atlases in place. Switching High → Low → Medium → High goes 198.5 → 75.1 → 107.8 → 198.5 MB.

## The High countryside
perf.mjs's +18–29% was mostly its run order: it measures v3.1, then the new build, and the other agent's browser overlapped the new build's half. Paired, with perf.mjs's own camera (5 country spots × 4 directions), High was −3% overall, but haverly +5% and palomacove +1–7%. Three costs, now cut:
- **Second grass sample:** the turned second map sample now applies to tarmac only (materials.js:690). It cost 3–12%.
- **FXAA floor:** grass texture set off FXAA's edge walk, costing 4–10%. The contrast floor is now 0.0625 instead of 0.0312 (postfx.js:176). Pixels between the two floors are left unsharpened, so flicker rises only 0–4%.
- **Building shader:** where a shop front fills the view, its `textureGrad`, inside a branch, cost 10–25%. It is now a plain sample with anisotropy 4 (materials.js:106/319).

Shots: shop-front edges and walls are unchanged (RMSE ≤ 0.7%, trees sway). Near grass is finer, like Medium's. **Final paired High: palomacove −15.9%, redwater −19.1%, haverly −2.8%, gateway −10.8%, oldpaloma −11.6%, onfoot −14.4%, downtown −20.5%.**

## Texture memory (MB: w×h×4×1.33, after the 19-pose tour)
| tier | v3.1 | TEX-CHECK | now | aim |
|---|---|---|---|---|
| Low | 375.7 | 117.4 | **75.0** | ≈ before |
| Medium | 375.7 | 176.7 | **107.8** | ≤ 110 |
| High | 375.7 | 286.1 | **198.5** | ≤ 200 |
| Ultra | 375.7 | 349.1 | 349.4 | — |

## Perf, final code
Paired, 8 views: Ultra→High 11199→6332 (−43.5%); High 7248→5932 (−18.2%); Medium 3289→3070 (−6.7%); Ultra 12243→8635 (−29.5%).

perf.mjs, 33 spots, v3.1 → now (docs/dev/perf/tex-fix-*.md):

| preset | render.gpu | frame ms | max calls | tris M | lights | boot s |
|---|---|---|---|---|---|---|
| Low* | 7114→4989 (−30%) | 321→302 | 486→472 | 9.53→9.60 | 7→5 | 10.1→7.9 |
| Medium | 13510→11662 (−14%) | 480→486 | 884→739 | 15.95→16.04 | 7→5 | 10.9→11.1 |
| High | 22180→17434 (−21%) | 554→528 | 926→915 | 20.09→20.12 | 7→5 | 11.2→10.9 |

*Low was run at Step 11. Low uses none of the code changed since.

- **High:** every spot is down except cindercreek (+1%). The countryside is down too: haverly −2%, palomacove −8%, redwater −21%.
- **Medium:** up at haverly (+9%) and oldpaloma (+7%). TEX-CHECK's onfoot, palomacove and lantern are now −20%, −21% and −21%.
- **CPU:** Medium's sim time went 15.7 → 17.2 ms. On High it is unchanged, and no texture code runs in the sim.

## Checks, final code
Smoke 73/73 (783 calls), save-test passed, mp-test 3,16,27 23/23, validate-story 0 problems, dry-run --dlc 51/51, node --check on all 19 files.

## Shots I looked at
- Before vs after: check vs fix at High (8 views) and Medium (4).
- Specific fixes: heli roofs, headlights, rain_night, lines and kerbs.
- v3.1 vs new at the palomacove and haverly spots.
- This step: shop_fronts (crop), grass_verge_car, haverly1, park_lawn, brick_terrace, glass_tower, downtown_foot, palm_close, heli_rooftops.
