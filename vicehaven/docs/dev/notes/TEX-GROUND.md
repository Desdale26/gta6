# TEX-GROUND notes

## Status
- Step 0 DONE: read COMMON.md, TEX.md, TEX-AUDIT report + catalogue (G1-G10).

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
