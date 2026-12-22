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
