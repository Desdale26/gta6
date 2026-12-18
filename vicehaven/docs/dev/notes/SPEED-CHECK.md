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
- Step 3 screenshots DONE: shoot.mjs v30/src x high/medium (scratch shots/, pairs/, grids/). Ground views at the 31 spots: same content (HUD/money differ: random events). One src tour frame was mid-fade (x_eve_downtown, Jay hidden, dark): re-shot alone -> identical to 3.0 (test-flow noise). Stills differ in lighting only (env-map timing).
- FINDING (lighting jump): environment.js:308-314 (S7) reflections only re-made after 0.25 h (dusk) / 0.5 h. Clock = 1 game h per 60 s, so at dusk the IBL lags up to 15 s then jumps. scratch envstep.mjs (still over Southgate): 18.0->18.25 mean luminance 21.37 -> 17.86 (-16%), RMSE 9.4% in one frame; dawn 6.0->6.25 +5.7%; midday 0. Picture env/pair_18.png: lit facades go dark at once.
- Step 4 Auto quality: scratch auto.mjs (real loop unfrozen). 1280x720 swiftshader = 2 fps: Auto never acts in 120 s (renderer.js frame(): every dt > 250 ms counts as a pause) -> below 4 fps no safety net (low). 400x225 (~6-8 fps): steps 1 -> 0.9 -> 0.8 -> 0.7 -> 0.6 in 5 s, then tiers 1..4 at 26/38/45/56 s, no step back, no hunting. Transition frames: tier3 649 ms, tier4 1509 ms.
- FINDING (tier hitch): scratch tierhitch.mjs (640x360, frozen, renderOnce + readPixels): steady 200 ms; first switch to tier1 1799 ms, tier3 2896 ms, tier4 3733 ms (programs 120 -> 147: every material recompiles for post off / shadowMap.enabled=false); back up cached (~230); 2nd time tier4 527 ms, programs 151 -> 168 (keeps growing per cycle).
- Step 5 checks DONE: solidity 3 rects (long stay W/E, Southgate market) 0/0; dry-run --dlc 51/51; save-test all passed; smoke 73/73. prebuild.mjs: 38 bodies left after title load, 2.9 s, worst 295 ms a frame (title only; not a finding).
- Report written: docs/dev/reports/SPEED-CHECK.md. DONE.
