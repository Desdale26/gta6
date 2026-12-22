# TEX-FIX notes (fixer)

Brief: docs/dev/TEX.md (TEX-FIX), findings: docs/dev/reports/TEX-CHECK.md (13). Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/TEX-FIX/
TEX-CHECK tools in scratch TEX-CHECK/: probe.mjs (heli|headlight|motion|hitch|auto|pair), v31/ (v3.1 source), head/ (HEAD unpacked).

## Status
- Step 0 DONE (Dec 22 ~09:45 UTC): read COMMON.md, TEX.md, TEX-CHECK report+notes, TEX-GROUND/OBJECTS notes. PARA-BUILD WIP on disk (settings.js, ui.js, main.js shared).
- Step 1 DONE (code only, not yet measured):
  - #7 roof stripes: buildings.js cornice(..., roofed) :68-80: 'rim' skips the box top under the roof and tops only the outset rim (4 topRects); 'all' (tower setbacks :225, roof covers the outset) skips the top. Callers :225 :283 :307 :358 :427 :756.
  - #8 headlights: renderer.js LightPool now 1 point + 2 spot slots (real.slots), resolve() fills slots from the highest-priority lit sources. Comments at feedback.js:42, police.js:323.
  - #11 Auto: postfx.js FXAA is a uniform (uFxaa), no define -> no compile when MSAA goes; renderer.js TIERS [medium/high, medium/low, bare/low, bare/off] + _next()/_levels() skip steps that change nothing for the player's settings.
  - #12 autodetect: settings.js:275 Xe test = intel && (arc|iris|intel(r) graphics|0x7Dxx|0x64xx).
- Step 2 (code, not yet measured): #4/#13 signs.js: WIDEST [320,384,512,1024] px cap per sign (height half), cache key without tier/aniso, follow(tex, remake)/tierTexture(paintFull): 'textures:tier' repaints every follower in place (6 ms slices). Atlases follow too: carnival-arcade paintArtCanvas, carnival-midway paintAtlasCanvas, fasttravel paintAtlasCanvas, terminal buildSigns (signAtlas again) + terminal _boardCanvas (boards), southgate flushBoards (layout at full size, painted at k [0.6,0.7,0.85,1]).
  - renderer.js cheaperShadowTaps: shadowmap_pars_fragment Vogel taps rotated by one mat2 (2 trig instead of 10; same taps).
  - materials.js ground (cache key v2): vhDist/vhWfw in GROUND_MAP; slab tones fade by fwidth; tarmac repair edge AA by fwidth; 2nd sample 60->45 m; asphalt normal map fades 16-40 m and is skipped beyond.
- Measurements (scratch TEX-FIX/out, his screen 1280x720@1.5; fixprobe.mjs split/pair/eval; presets.sh):
  - split (sequential, sum 8 poses): new Ultra full 12313 (scene 11311, flat-material scene 1963 -> fragment 83%, post 897), old Ultra 10887 (post 1407), new High 6182, new Medium 3159, old Medium 3078. Fragment shading dominates every preset.
  - matcost High (one page, noisy +-15%): flatGround saves 35-70% of the scene pass (airport 580->170, park 650->305, plaza 800->390); noEnv 10-35%; noShadowRecv 5-20%; flatBuilding ~10-20%.
- Step 3 (code + checked by shots):
  - #9 navy: cause = postfx grade (contrast as a straight line about 0.5 in display-linear pushed darks down by 0.025, then +0.012 blue tint): road_grazing shaded tarmac HDR 0.042/0.046/0.059 (barely cool) -> final 4,15,42. postfx.js grade now 0.5*pow(2c, uContrast) and a proportional shadow tint (x6 share). Shot: shaded road dark grey (out/shots3/p0/road_grazing.png); night funfair barely changes (darks a touch more readable).
  - #7 roof stripes FIXED: out/heli_cmp.png (before stripes/navy triangles, after clean).
  - #8 headlights FIXED: out/headlight/hl_cmp.png (pool on the road with the heli up; heliSpot 3000 in slot 1, headlight 170 in slot 2).
  - #10 rain: materials.js puddles threshold 0.8-0.25*wet (was 0.86-0.2), darker (x0.55), night glow puddle*(0.35+0.6*oil) + wet sheen 0.1-0.3 in the hollows, fresnel^2. Medium rain_night now shows glossy warm puddles (out/shots5/p1/rain_night.png).
  - #5 AA: postfx.js FXAA replaced by the FXAA 3.11 "quality" walk (edge ends up to ~12 px each way + sub-pixel blend), sharpen 0.4 -> 0.25 (cross taps). MSAA on High costs +18% (4x) / +29% (2x) of the frame on the proxy (out/aaNH): not taken. Crop out/aaNH/cmp_aa3.png: long edges smooth, far kerb line still broken into longer, softer dashes (sub-pixel).
  - #1 settings.js v4 migration: Ultra + built-in GPU (builtInGpu(): intel/uhd/iris/mali/adreno/swiftshader..., not Arc A/B cards) -> High once, saved; renderer.js shows a one-time notice 'Graphics: Ultra -> High'. defaults() version 4.
  - ground probe (out/groundNH, flicker on a ground crop at DPR 1.5): road base 1.86, an8 1.82, an4 1.77, noNormal 1.69, sharpen 0 1.57; lawn 2.73 / 2.68 / 2.37 / - / 1.97; downtown 2.88/2.85/2.65/2.67/2.20. Timings in that probe were too noisy to use.
- Step 4:
  - #11 auto (probe.mjs auto, out/autoU, out/autoH): 0 new programs at every step now. Ultra's first step frame 5645 ms (scale 0.6->1, MSAA off, shadow map 3072->2048 all at once; the step back up with MSAA on 1001 ms): swiftshader building pipeline routines for the first non-MSAA target, not a shader compile. High: 647 ms vs ~550 around it.
  - aniso pair (out/pairAniso, High, 8 poses): 16 -> 8 = -1.4%, -> 4 = -6.4% (noise ~5%): KEEP 16 (brief: device max on High).
  - pairU3 (his screen, old Ultra | new Ultra mpr 1.5 | new Ultra mpr 1.25): 11106 | 10778 (-3%) | 8243 (-25.8%). -> PRESETS.ultra.maxPixelRatio 1.25 (settings.js:39); v4 migration re-applies the Ultra preset for non-built-in GPUs.
  - settest.js (scratch, node vm): v3/v2 Ultra + Intel(R) Graphics -> High, moved, saved v4; NVIDIA / Arc A770 -> Ultra mpr 1.25 msaa; v4 Ultra picked again stays; first run Intel(R) Graphics -> High, UHD 620 -> Medium.
  - #5 markings: geometry.js widen option (aWiden = partner corner across thin quads <0.4 m, 2.5x long; append copies it), world.js SURFACES.marks opts {widen:true}, materials.js markingsPatch: vertex shader widens stripes under 1.4 px to 1.4 px, paint mixed toward 0.1 grey by coverage; uVhViewport from the target size in material.onBeforeRender. NOT YET TESTED (run8 shots will show).
