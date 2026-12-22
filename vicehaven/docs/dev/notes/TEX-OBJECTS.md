# TEX-OBJECTS notes

Brief: docs/dev/TEX.md (TEX-OBJECTS section), catalogue O1-O10 in docs/dev/perf/tex-catalogue.md.
Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/TEX-OBJECTS/

## Plan (in order)
1. O3 signs: tier ppm + texture cache in signs.js; `VH.Signs.tier()` / `VH.Signs.fit()` helper for district canvases (terminal, arcade, sunloop, southgate boards). Biggest memory lever.
2. O10 anisotropy hard-coded 4 -> tier.
3. O1/O2/O4/O5 building shader (materials.js building part): wall detail, shop windows, roofs, grime.
4. O7 cars: plates, tyres, lights in the atlas.
5. O6 palms/trees foliage noise; O8 people cloth.

## Tier (until TEX-GROUND's plumbing exists)
`VH.Signs.tier()` in signs.js: VH.Textures.tier if it is a number, else from VH.settings graphics.quality
(low 0, medium 1, high 2, ultra 3; custom: by effects). Read at build time only.

## Done
- Step 1 (O3 + part of O10), signs and boards by tier:
  - signs.js: PPM [64, 80, 104, 120] (Low..Ultra, was 120 everywhere), size caps scale too; identical signs share one
    texture (cache keyed by style/size/colours/lines/aniso/tier; anisotropy 1 = atlas use, never cached);
    `VH.Signs.tier() / scale() / fit(canvas,k) / aniso()`.
  - southgate.js flushBoards: ppm x [0.7, 0.8, 1, 1], atlas width only as wide as the boards need (was always 2048).
  - terminal.js: sign atlas through fit(); live departure boards painted in 2048x1024 units on a canvas x[0.6,0.75,1,1] (ctx.scale).
  - carnival-arcade.js art, carnival-midway.js atlas, fasttravel.js Sunloop atlas through fit(); aniso() there and on the carpet,
    properties.js sale signs, fleet.js lettering.
  - Medium census after the 19-view tour: sampled 178.6 -> 91.1 MB, three.js all-textures 375.7 -> 164.7 MB.
- Step 2 (O1/O2/O4/O5) building shader, materials.js building section only (createBuildingMaterial + BUILDING_* glsl):
  - define VH_TIER (= VH.Signs.tier() at create; Low = the old code path exactly), cache key 'vh-building-v2-t<tier>'.
  - Medium+: `wallDetail()` 256^2 RGBA DataTexture (r mottle, g blotches, b streaks, a speckle; 0.35 MB, ~40 ms) sampled at
    20 m and 2 m in world space (replaces the old grime sample on walls; uGrime still bound for Low).
  - Walls: kind from vertex colour + seed: brick (r > 1.8 g, g >= 0.9 b) courses 0.24 x 0.08 m with mortar; grey -> precast
    panels with joints on the window grid; else render mottle. Detail fades by metres-per-pixel (no shimmer).
  - Punched windows: frame (light or dark by seed), stone sill, rain run under sill; High: lintel + glazing bars. Pane sky
    gradient, some curtains.
  - Storefronts: centre mullion, shelves of goods (hash colours), counter, warm/cool walls; night glow x0.75 (was 1.5), day 0.17.
  - Roofs: gravel blends to its mip mean by distance (moire), membrane seams, patches, per-roof tint, 30% pale membrane.
  - Checked close-ups: brick reads at 3 m and 8 m, frames and sills good (scratch v2/).
- (Lead committed steps 1-2 mid-way; TEX.md updated: user on Ultra, Intel iGPU, aim 60 fps, ~40% less GPU work; I own
  per-object material cost: lights, transparency, shadow casting of props and cars. Cars: materials/textures only, CARS.md pass follows.)
- Tier now from VH.Textures.tierFor() (TEX-GROUND's 'textures' setting: low/medium/high/ultra = 0..3) in VH.Signs.tier().
- Step 3 live tier: materials.js Materials.create makes `tierNow` + wallDetail always (0.35 MB, also on Low); building,
  foliage, foliagePalm read tierNow.t in onBeforeCompile/cache key; 'textures:tier' event -> needsUpdate (recompile only).
- Step 4 O7 cars (carmodels.js): 8 original plates (PLATE_AT/PLATE_TEXT/PLATES, plateFor(id) per model, plateNow set in
  buildBody), atlas aniso by tier; tyres: RM.tyre [0.91,0] on the tyre revolve, trim shader TYRE_FRAGMENT (tread grooves,
  sipes, sidewall rings) when tier >= 1, cache key 'vh-car-trim-v2[t]'. (Car-model pass: keep RM.tyre on tyres.)
- Step 5 O6 plants: materials.js LEAF_FRAGMENT via addSway(..., more): canopy mottle + bark fibres (wallDetail, local space);
  `foliagePalm` material (VH_PALM): leaflets, midrib, trunk ring scars from frond uv. props.js palmGeometry: GeometryBuilder
  {uv, uvScale 1000}, frond quads carry uv; palm/palmTall use M.foliagePalm. Shots: palms clearly better, canopies mottled.
- Step 6 GPU cost: A/B tool (scratch tools/ab.mjs: same frame, my materials at the tier vs tier 0 via 'textures:tier',
  min of 16 frames, High): first version +2..15% of a swiftshader frame (heli roofs worst). Cheapened: wall/roof normal from
  a vertex varying (vWallUp) instead of dFdx cross, fine detail sample only near (textureGrad, derivatives hoisted out of
  branches), brick/panel/seam work in branches far facades skip, no second gravel sample, curtain walls skip wall
  patterns, cheaper goods colours. Now roughly +2..6% (very noisy: the other agent's browser shares the CPU).
  Offset: `foliageSolid` (FrontSide) for tree/treeB/shrub (closed blobs: half the triangles rasterised, no hidden back
  faces shaded); palms and hedges (open tubes) stay double-sided.
- Census after the 19-view tour (with TEX-GROUND's current ground work): Medium sampled 103.5 MB (was 178.6), High 174.3
  (was 184.1). Sign close-ups at Medium (80 px/m) read cleanly (scratch sg/).

## For the other builder (TEX-GROUND)
- materials.js: I only edit the building section (BUILDING_* glsl, wallDetail(), createBuildingMaterial). Grime/gravel
  textures stay yours (still sampled: gravel on roofs, grime on Low).
- My tier helper is VH.Signs.tier(); if you add VH.Textures.tier (a number 0..3) it is used automatically.
- Please `renderer.initTexture` materials.list.building.userData.wallDetail with your textures during loading (256^2).
- materials.js: I also own the foliage section (addSway now takes an optional `more(shader)`, key may be a function) and
  `foliagePalm` in the list; Materials.create listens to 'textures:tier' for building/foliage/palm.

- Step 7 checks: perf.mjs low/medium/high (scratch perf/tex-objects.*) vs tex-baseline: calls per spot flat on average
  (Low +6, Medium -5, High -18); the hooked-frame owner tables for onfoot/drive show no increase (their median rise is route
  variance under load). render.gpu (swiftshader) median ratio Low 1.00, Medium 1.71, High 1.81: my own A/B is +2..6% of
  a High frame, so most of that is elsewhere (ground shaders, anisotropy 16 on a software rasteriser): for TEX-GROUND/lead.
  smoke 73/73, save-test pass, validate-story 0 problems, dry-run --dlc 51/51. Report written.

## Next
- perf.mjs low/medium/high vs tex-baseline (calls must not rise), smoke, save-test, dry-run --dlc, report.
- Not done: O3 per-chunk sign atlas (draw calls), O8 people cloth (humanoid parts include skin: needs care), O9 props.
