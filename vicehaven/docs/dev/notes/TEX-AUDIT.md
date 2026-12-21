# TEX-AUDIT notes

## Status
- Step 0: read COMMON.md, TEX.md. Starting baseline.
- Step 1 (running): perf baseline `tools/perf.mjs --targets src --presets low,medium,high --profile none --label tex-baseline` -> docs/dev/perf/tex-baseline.{json,md}.
- Step 2 (written, not yet run): tools/texshots.mjs (boots a target at a preset, optional --census on = WebGL upload hook + three.js texture walk + boot/first-frame times; shoots docs/dev/perf/tex-poses.json into docs/dev/perf/tex-shots/<label>/<preset>/).

## File:line map (static)
- js/textures.js:212-233 generate(); 8 canvases: asphalt/sidewalk/plaza/grass/wood 512, concrete/gravel/grime 256; toTexture :20 (repeat, trilinear, mips, aniso = renderer.maxAnisotropy).
- js/renderer.js:56 maxAnisotropy = min(8, device); same on every preset. main.js:162-164 generate + materials._anisotropy.
- js/world.js:48-77 SURFACES: uvScale m/repeat: road 6, sidewalk 3, plaza 4, grass 6, concrete 4, wood 2 (asphaltTop/grassTop/plazaTop same). Sand = plazaTop tinted (world.js:765) - no sand texture.
- js/materials.js:69-152 building shader: walls = vertex colour x grime(256, world-space 0.09/m) x ao; roofs gravel(256, 0.25/m). No brick/panel/render detail; windows procedural (aGrid/aFacade). :231-311 water: analytic waves, no texture. :347-348 prop/propMatte = pure vertex colour.
- js/buildings.js archetypes 160-1132; terrace :1081 "brick" (:1098) is only a colour.
- js/vehicles/carmodels.js:699-812 atlas 1024^2 (police/cab/plate/checker/medic), aniso 4; paint MeshPhysical clearcoat :861; interior flat :2636.
- js/signs.js:185 paint(): 120 px/m, cap 1024x512, one CanvasTexture per sign, aniso materials._anisotropy.
- js/humanoid.js:33 flat MeshStandard per colour (cached).
- Step 1 DONE: perf baseline docs/dev/perf/tex-baseline.{json,md} (src v3.1.0, low/medium/high, all 34 spots, profile none). Max calls low 421 / medium 686 / high 890; drive 404/653/643.
- Step 2 DONE: tools/texshots.mjs + docs/dev/perf/tex-poses.json (19 poses). Before sets shot with census: docs/dev/perf/tex-shots/before/{low,medium,high}/ (*.png + census.json). Poses were tuned on a probe run (deleted) before the baseline; the JSON is now frozen.
- Census (GPU via WebGL hook, after the 19-pose tour): sampled textures low 171.7 / medium 178.6 / high 184.1 MB; + targets (shadow map, post, env) 12 / 26 / 53 MB; renderbuffers 18 / 21 / 64 MB. Boot to title 7.3-7.5 s; first playable (title + newGame + 3 s) 15-20 s.
- Scene references 707 three.js textures = 375.7 MB if all uploaded: Signs.paint canvases 565 tex / 219 MB, southgate boards 63 / 56.5 MB, terminal 4 / 32 MB, arcade 13.7, place signs 10.9, sunloop 10.7. The 8 shared ground/building textures = 8 MB (2%).
- Timing: Textures.generate 0.30 s today; one 1024^2 fbm layer 146 ms (main thread, swiftshader box); initTexture 2048^2 + mips 59 ms; 512 3.5 ms. renderer.js:138 compiles programs at load but no initTexture anywhere.
- Next: look at every before shot (done for medium), write catalogue + report.
- Step 3 DONE: rain_night got "wet": 0.84 (texshots sets weather.wet; wetness otherwise builds at dt/20) and was reshot at all three presets (run.json beside census.json).
- Step 4 DONE: looked at all 19 Medium shots + High road_grazing/plaza/parked_car/rain_night + Low downtown_foot. Catalogue written: docs/dev/perf/tex-catalogue.md (baseline table, per-view notes, G1-G10 GROUND, O1-O10 OBJECTS).
- Step 5 DONE: report docs/dev/reports/TEX-AUDIT.md.
- Decisions: settings in texshots store auto:false (Auto quality off for stable pictures); Jay is teleported 3 m behind the camera and hidden; all DOM overlays hidden.
- Caveat for builders: three.js applies anisotropy only at upload (verified in js/lib/three.min.js setTextureParameters) -> changing it at runtime re-uploads.
