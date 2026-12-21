# TEX-GROUND notes

## Status
- Step 0 DONE: read COMMON.md, TEX.md, TEX-AUDIT report + catalogue (G1-G10).

## Plan / decisions
- Tier plumbing: new graphics setting `textures` ('low'|'medium'|'high') in settings.js PRESETS (ultra -> 'high'); old saves get it from their preset in Settings.load. `VH.Textures.tier` is the tier in use (other builder reads it; event 'textures:tier' {tier} after a live change). Anisotropy per tier: low 4, medium 8, high device max (<=16), renderer.maxAnisotropy / materials._anisotropy.
- Low = the old shaders (no onBeforeCompile on ground), 512 maps with the improved painters. Medium/High: one ground shader patch on road/asphaltTop/sidewalk/plaza/plazaTop/grass/grassTop/concrete/decal (world-space macro map, anti-tiling, puddles via shared uVhWet). High adds normal maps (asphalt, paving).
- Auto quality does not touch textures (would recompile shaders; its own rule).
- Painters use a fast periodic lattice noise (Float32Array), not ValueNoise.fbm2 per pixel (load time).
