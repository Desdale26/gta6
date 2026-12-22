# TEX-GROUND notes

## Status
- Step 0 DONE: read COMMON.md, TEX.md, TEX-AUDIT report + catalogue (G1-G10).

## FROM THE LEAD (Dec 22, 01:50 UTC) — read before your next step
TEX-OBJECTS has finished (reports/TEX-OBJECTS.md). Its perf.mjs run with both builders' work shows **GPU time (median) x1.71 at Medium and x1.81 at High** against tex-baseline (Low unchanged). That is the opposite of the user's goal ("aim for 60 fps"; he is at 35-40 fps on an Intel integrated GPU). Please do NOT finish without:
1. Finding what the rise is (your ground shader patch, 16x anisotropy, extra samples, the macro map) with back-to-back A/B on the same frame, and cutting it until Medium/High GPU time is no worse than tex-baseline (texture sharpness should come from the maps and mips, not from per-pixel work).
2. The 60 fps part of TEX.md that is yours: postfx.js (fewer full-screen passes, half-res bloom, cheaper AA on Medium), shadows (map size, extent, casters per tier), maxPixelRatio and the preset retune (High's GPU proxies ~40% under today's Ultra), the Intel autodetect, and initTexture of every map during loading (also TEX-OBJECTS' wallDetail map).
3. TEX-OBJECTS' note: 5 point/spot lights at intensity 0 stay in every lit shader (cost on every pixel); if a cheap fix exists (remove them from the scene while off, or a fixed small pool), take it, or write exactly what is needed in your report.
Report the GPU numbers per preset before/after in your report.

## Plan / decisions
- Tier plumbing: new graphics setting `textures` ('low'|'medium'|'high') in settings.js PRESETS (ultra -> 'high'); old saves get it from their preset in Settings.load. `VH.Textures.tier` is the tier in use (other builder reads it; event 'textures:tier' {tier} after a live change). Anisotropy per tier: low 4, medium 8, high device max (<=16), renderer.maxAnisotropy / materials._anisotropy.
- Low = the old shaders (no onBeforeCompile on ground), 512 maps with the improved painters. Medium/High: one ground shader patch on road/asphaltTop/sidewalk/plaza/plazaTop/grass/grassTop/concrete/decal (world-space macro map, anti-tiling, puddles via shared uVhWet). High adds normal maps (asphalt, paving).
- Auto quality does not touch textures (would recompile shaders; its own rule).
- Painters use a fast periodic lattice noise (Float32Array), not ValueNoise.fbm2 per pixel (load time).

## Done
- Step 1 (built, shots looked at): tier plumbing + G1-G9.
  - js/textures.js: TIERS (low/medium/high, ultra=high), fast periodic `field()` noise, new painters asphalt/paving/grass/concrete + macro (512 RGBA linear), grain (512, sand/dirt), waterNormal (256), normal maps (High: asphalt 1024, sidewalk/plaza 512). `VH.Textures.tier` NUMBER 0..3 (low, medium, high, ultra), `.tierName`, `.anisotropyFor(tier)`, `.anisotropy`, `.setTier(n)` (live repaint, emits 'textures:tier' {tier}), `.timings` (ms per map). wood/gravel/grime painters unchanged (own RNG each now).
  - settings.js: PRESETS gain `textures` ('low','medium','high','ultra'); Settings.load gives old saves the preset's value (custom: medium).
  - ui.js: Graphics > "Texture detail" select (after Detail distance... placed before Draw distance).
  - renderer.js:56-59: anisotropy by tier (4 / 8 / device max <=16).
  - main.js:162: generate(..., this.renderer.renderer) -> initTexture per map during loading.
  - materials.js ground section (before factory): GROUND_* glsl, groundPatch(), applyGround(); Materials.applyTextures(); shared uVhMacro/uVhGrain/uVhWaterN/uVhWet (added in create()). Water: footprint anti-alias for all tiers + VH_WATER_DETAIL normal-map ripples (Medium+).
  - weather.js _wetRoads: sets shared.uVhWet.
- Timings (in-browser, this box): tier Low 0.26 s, Medium ~0.66 s, High ~1.0 s for all maps (old: 0.30 s).

## For the other builder (TEX-OBJECTS)
- VH.Textures.tier is a number 0..3 (your signs.js reads it). It is set in renderer.init (before textures/materials). It can change live from the menu: listen to 'textures:tier' if a material should follow (your building shader reads the tier at compile: set material.needsUpdate = true on that event).
- I did not change gravel/grime painters (roof/grime are yours); they are not repainted on a tier change, only re-uploaded with the new anisotropy.
- Step 2 (perf): docs/dev/perf/tex-ground-1.{json,md} = perf.mjs src low/medium/high with BOTH builders' changes (other agent's browser running at the same time: ms noisy). Calls/tris unchanged within traffic noise (max calls L 421->430, M 686->668, H 890->897). render.gpu (swiftshader fill) M +77%, H +74% vs baseline: mostly not mine; isolated with A/B scripts in scratch bin/ (var.mjs, hi.mjs: same session, same view, ground shader on vs off).
  - First design cost on swiftshader: textureGrad (paving turn/flip trick) doubled plaza frame time -> removed (paving now: per-slab tone hash). 3 macro samples -> 1 (macro map redesigned: one 230 m sample carries broad R, hollows G ~10 m, oil B ~2 m, mix mask A). Second map sample only within 60 m (branch). Paving normal maps dropped (cost ~10% at plaza on High). Macro texture anisotropy 1, grain/water normal <= 4.
- Step 3: oil spots fewer/weaker (aerial looked spotty), puddle glints stronger.
- Step 4 (cost trims): paving/concrete no longer sample the macro map (slab tone hash only); puddles + night glints only on tarmac and skipped when dry (uniform branch). Paving normal maps removed.
  - Final A/B, same session, render+readPixels ms, ground patch on vs a v3.1-like setup (aniso 8, no patch, no normal map), bin/hi.mjs:
    Medium: downtown_foot 544/507 (+7%), road_grazing 516/476 (+8%), plaza 551/553 (0), park_lawn 541/486 (+11%), beach 389/378 (+3%), harbour 392/386 (+2%), airport_apron 464/421 (+10%), aerial 625/632 (-1%).
    High: downtown 568/503 (+13%), road 528/456 (+16%), plaza 523/533 (-2%), park 527/473 (+11%), beach 402/368 (+9%), harbour 378/368 (+3%), airport 494/397 (+24%: anisotropy 16 is ~10% of it, normal map 2-5%), aerial 629/608 (+3%).
    Low: no patch, anisotropy 4 (was 8) -> cheaper than v3.1.
- Step 5: shots all 19 poses x low/medium/high with census: Medium set + census in docs/dev/perf/tex-shots/ground/medium/; low/high in scratch s4/. Boot to title L 6.21 / M 6.71 / H 7.31 s (baseline 7.33 / 7.47 / 7.52). GPU sampled textures after tour L 65 / M 103 / H 172 MB (both builders; baseline 172 / 179 / 184).
  - My ground maps: Low 8.0 MB (= v3.1), Medium 19.7 MB, High 37 MB (asphalt 1024 + normal 1024, grass/sidewalk/plaza/concrete 1024, macro 512, grain 512, water normal 256, wood/gravel/grime as before).
- Next: smoke, save-test, mp-test 3,16,27; report.
- Step 6 (smoke 73/73, save-test pass, mp-test --only 3,16,27 23/23; live tier change via applyPreset and the select works, 'textures:tier' fires).
- Step 7 (lead note + TEX.md 60 fps part): GPU proxy script bin/gpu.mjs = 8 poses, 1280x720 CSS at deviceScaleFactor 1.5 (his screen), median render+readPixels ms summed; v3.1 code from a scratch git worktree (scratch v31/, commit a309d5e; remove with `git worktree remove` at the end).
  - v3.1 sums: Ultra 7264 (1920x1080, MSAA4, shadow 4096, bloom from half res), High 5173, Medium 2158.
  - Current High before retune but with FXAA + quarter bloom: 4970; the 5 idle lights (intensity 0) cost 11% (4428 with them hidden).
  - Built: postfx.js FXAA in the composite (VH_FXAA) when antialias and no MSAA; MSAA only with graphics.msaa (Ultra); bloom from quarter res unless MSAA.
  - renderer.js LightPool: one shared point + one spot light; fx.js flash (prio 3), feedback.js siren (2) / headlight (spot 1), police.js heliSpot (spot 2), club.js light (1) register instead of scene.add (one line each). resolve() in Renderer.render.
  - settings.js: PRESETS gain msaa (ultra only), ultra maxPixelRatio 2 -> 1.5, SHADOW_TIERS.ultra 4096/120 -> 3072/105; version 3 migration re-applies the preset values for preset players; autodetect: Arc / Iris -> High.
  - ui.js: "Best anti-aliasing (4x MSAA)" toggle, preset and anti-aliasing help text.
  - main.js: upload TEX-OBJECTS' wallDetail during loading.
- Step 8 (after a machine reset at ~02:43; this box now runs swiftshader ~30% slower than before, so only same-session numbers compare):
  - renderer.js:11-26 `skipIdleLights`: THREE.ShaderChunk.lights_fragment_begin patched at load so a point/spot light whose colour×intensity is 0 skips its block (uniform branch, no recompiles, same picture). Same-session A/B at High (bin/gpu-ab.mjs, A-B-A): with skip 5956/6270, without 6315 -> ~3% on swiftshader with the 2 pool lights idle.
  - LightPool.resolve: no per-frame array/iterator (indexed loops).
  - Checked (bin/lights.mjs, High): chunk patched, scene has 2 dynamic lights (pool), sources point 3 / spot 2, explosion flash lights the player and street (shot looked at), no console errors.
  - Running: bin/run3.sh -> gpu-b2b.log (v3.1 vs now, Ultra/High/Medium, his screen).
  - gpu-b2b.log (single runs, this box; run-to-run noise here is up to ~20%, so see the paired runs next): v3.1 Ultra 10196, High 7820, Medium 3347; now High 6415 (-37% vs old Ultra, -18% vs old High), Medium 3314 (-1%), Ultra 12275 (noisy: an earlier run the same hour gave 10156).
  - materials.js GROUND_MAP: the second (anti-tiling) map sample is also skipped where its mix weight is 0 (outside the macro patches), not only beyond 60 m.
  - postfx.js FXAA: non-edge pixels get a light sharpen from the same four taps (uSharpen 0.4, no extra fetches). Shots at his screen (s7/, bin/shotpair.mjs): old Ultra is crisper at silhouettes (native 1080p + MSAA), new High is richer on every surface; the sharpen visibly recovers texture crispness after the 1600x900 -> 1920x1080 stretch.
  - ui.js: post-processing High help text "plus a wider glow and film grain" (was "full-res bloom", never true).
  - Running: bin/run4.sh -> gpu-pair.log (bin/pair.mjs: two builds in one browser, alternate A/B per pose).
  - Paired GPU proxy (gpu-pair.log; bin/pair.mjs, his screen 1280x720 CSS @1.5, 8 poses, sum of median render+readPixels ms, A/B alternating in one browser):
    new High / old Ultra 6628 / 11581 = 0.572 (-43%: target met); new High / old High 6151 / 7370 = 0.835 (-16%); new Medium / old Medium 3114 / 3207 = 0.971 (-3%);
    new Ultra / old Ultra 1.052 with half-res bloom -> bloom from quarter res on every level (postfx.js:16, :321) -> 11194 / 11443 = 0.978 (-2%). Ultra keeps 4x MSAA (its point; menu says "separate, powerful graphics card").
  - Running: perf.mjs v3.1 vs src, 8 spots, low/medium/high -> docs/dev/perf/tex-ground-2.{json,md} (perf2.log). Next: texshots High (FXAA+sharpen, night bloom), smoke, save-test, mp-test 3,16,27, report.
- Step 9 (resumed after the usage limit, machine reset ~03:56): perf2.log had crashed (browser closed at perf.mjs:617, no output). Rerun: perf.mjs --targets v31,src, low/medium/high, spots downtown,downtown_night,palmcrescent,harborpoint,airport,sandpiper,isla,funfair_night -> docs/dev/perf/tex-ground-2.* (scratch perf3.log). Then texshots High, smoke, save-test, mp-test, node --check, git worktree remove v31, report.
  - perf.mjs done: docs/dev/perf/tex-ground-2.{json,md} (v3.1 worktree vs src, 8 spots, 1280x720 DPR 1, sequential so ±20%): render.gpu sum Low 2081->1886 (-9%), Medium 3542->3616 (+2%), High 5420->4727 (-13%); max calls L 406/405, M 646/645, H 840/844; max tris L 430k/431k, M 667k/658k, H 811k/806k; lights 7 -> 4; programs L 69->77, M 131->155, H 132->158 (ground kinds + TEX-OBJECTS); render.main CPU L +18% / M +10% / H -2% (sequential noise; see paired).
  - Paired oldLow/newLow at his screen: 1810 / 1432 = 0.791 (-21%).
  - texshots High -> docs/dev/perf/tex-shots/ground/high (+census: GPU sampled 171.6 MB after the tour, first playable 29.4 s incl. new game on this slowed box). Looked at funfair_night (bloom fine), rain_night, road_grazing, parked_car, heli_rooftops.
  - heli_rooftops: screen-aligned stripes on flat dark roofs (High and Medium, faint in before/high). Not shadow acne (persists with bias -0.0022 and normalBias x3, s8/bias-cmp.png); looks like coplanar roof surfaces z-fighting, made visible by TEX-OBJECTS' roof map; the FXAA sharpen adds a little (s8/heli-cmp.png). For TEX-CHECK/TEX-FIX.
  - Next: smoke, save-test, mp-test 3,16,27, worktree remove, report.
  - Smoke 73/73 (with RADIO-BUILD's work in progress on disk), save-test pass, mp-test --only 3,16,27 23/23, node --check 12 files ok. Scratch v31 worktree removed (git worktree remove + prune).
- DONE. Report: docs/dev/reports/TEX-GROUND.md.
