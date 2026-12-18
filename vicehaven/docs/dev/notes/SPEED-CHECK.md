# SPEED-CHECK notes

## Status
- Step 0 (2026-12-18): read COMMON, SPEED, SPEED-MEASURE/RENDER/SIM reports. Working tree: town-kit.js and vehicles.js modified (uncommitted, SPEED-RENDER's last edits). Machine idle.
- Step 1 (running): perf `--targets 2.3,src --presets high,medium,low --profile none --label speed-check` -> docs/dev/perf/speed-check.{json,md}; log scratch SPEED-CHECK/perf.log.

## Next
- code review of the speed edits (world.js freezeStatic/_cullView, props LOD, town-kit shells, vehicles haze-hide, renderer AutoQuality, settings), then screenshots 3.0 vs src at medium/high, solidity, dry-run, smoke.
- Step 2 (code review, done while perf runs): read diffs 8032d1b..now of world.js (freezeStatic/_cullView), props.js (tree LOD, canopy grid), town-kit.js (shell LOD), vehicles.js (haze hide), renderer.js (AutoQuality, benchmark), settings.js/ui.js/postfx.js. Suspicions to test: (a) Auto tier 4 sets shadows 'off' -> shadowMap.enabled false -> every material recompiles (hitch) the first time; (b) chunk Box3 cached by child count (stale if an InstancedMesh fills later); (c) haze unhide can undo another system's hide.
- Scratch shoot script: SPEED-CHECK/shoot.mjs <label> <file|src> <preset> -> shots/<preset>/<id>_<s|n>_<label>.png (33 ground spots x 2 yaws + 10 stills).
- perf speed-check running: 79+/132 spots at 06:55
- Step 1 DONE (perf speed-check, 2.3 + src x high/medium/low, nothing else running; scratch goal1.mjs = per preset, src spots above 2.3's max):
  - High (2.3 max: frame 12.80, render 10.45, sim 2.70, calls 918, tris 910k, casters 744): OVER at palmcrescent tris 950k, vistaverde 917k, southgate tris 1071k + render 10.55, lantern frame 13.40 / render 10.80 (earlier run 12.3: ms noisy ~1 ms). p95 lantern 19.2, southgate 19.8 vs 17.4.
  - Medium (2.3 max frame 11.80, tris 820k): OVER southgate tris 890k only.
  - Low (2.3 max frame 8.60, render 6.60, tris 469k): OVER tris palmcrescent 536k, vistaverde 485k, southgate 557k; frame funfair_night 8.95, shuttle 9.05 (render 6.65).
  - GPU (swiftshader fill, relative): High southgate 487 / gateway 435 vs 2.3 max 431; Medium southgate 278, gateway 275, funfair_night 270 vs 260; Low southgate 173, funfair_night 171, gateway 150 vs 140. Drive same route: High frame 9.3 vs 2.3 7.9, gpu 369 vs 306 (+21%); Low gpu 123 vs 100.
  - Big win vs baseline-3.0: downtown High 17.1 -> 11.8 ms, vistaverde 20.8 -> 10.7, southgate 16.7 -> 12.6. calls and casters under 2.3 everywhere.
- validate-story: 0 problems, 1 known warning.
