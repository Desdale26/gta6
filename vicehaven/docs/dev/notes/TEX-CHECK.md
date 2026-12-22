# TEX-CHECK notes (reviewer)

## Status
- Step 0: read COMMON.md, TEX.md. Notes started. Next: read TEX-AUDIT/GROUND/OBJECTS reports + notes, perf files.
- Step 1 DONE: read TEX-AUDIT/GROUND/OBJECTS reports+notes. v3.1 source (a309d5e = tex-baseline source) extracted with git archive to scratch TEX-CHECK/v31/vicehaven (no worktree).
- Step 2 RUNNING: scratch TEX-CHECK/shots.sh -> texshots --label check --census on, medium/high/low -> docs/dev/perf/tex-shots/check/<preset>/ (waits for the other agent's browser first). Log scratch TEX-CHECK/shots.log.
- Plan next: perf.mjs --targets <v31>,src low/medium/high all spots --profile none --label tex-check; his-screen pair (old Ultra vs new High/Ultra); motion shimmer test; first-view hitch; auto quality; smoke, save-test, mp-test 3,16,27, solidity spot.
- Step 2 DONE: shots in docs/dev/perf/tex-shots/check/{low,medium,high} + census.json. Census after tour (GPU sampled): L 65.4 / M 103.5 / H 171.7 MB (before 172/179/184). three.js ALL textures (brief formula, long session): L 117.4 / M 176.7 / H 286.1 MB (before 375.7). Boot to title L 7.06 / M 8.12 / H 9.46 s (same box, not paired).
- Step 3 RUNNING: perf.sh -> perf.mjs v31 vs src, low/medium/high, all spots, label tex-check (docs/dev/perf/tex-check.*), log scratch perf.log.
- Static review so far: LightPool (renderer.js:231-283) one spot light shared by heliSpot (prio 2, intensity 400+2600*night whenever the heli is up, police.js:990) and the player's headlight (prio 1, feedback.js:223) -> at night in a heli chase the headlights stop lighting the road. TO VERIFY with a shot.
- Step 4 DONE (looked at all 57 pairs: Medium + High full pairs, Low as contact sheets; crops in scratch TEX-CHECK/crops/):
  - heli_rooftops High+Medium: screen-horizontal light stripes over flat dark roofs, much stronger than before (crops/heli.png). Cause not yet isolated.
  - High lost MSAA: thin geometry (kerb-side white edge line, railings, car bumper edges) breaks into dots/stair-steps (crops/line_h.png shop_fronts 960,380 x3; Medium had this already before).
  - Shaded tarmac still navy at Medium/High: road_grazing road avg RGB (crop 900x200+100+500) before 0,6,37 -> now 0,12,43 (M) / 4,17,45 (H); Low 88,88,94. Sunlit tarmac fixed (downtown_foot 39,51,76 -> 69,72,84).
  - Good: palms, sand ripples, airport concrete joints, window frames, storefront goods, water moire reduced, plates original (KTR 207 etc.), signs read the same at Low.
  - rain_night Medium: no visible puddles/sheen (crops/rain_mh.png); High: a few glints far down the road + normal-map crack highlights.
- Texture MB (brief formula = every texture, three.js census): L 117.4 / M 176.7 / H 286.1 MB vs aims ~as now / 110 / 200. Signs.paint alone: M 84 MB, H 142 MB (461 tex). Tour-only GPU sampled: 65 / 103 / 172.
- Static findings (to verify in browser after perf):
  - materials.js:665-699 groundPatch: sidewalk (VH_TILES 2.0) and plaza/plazaTop (4.0) are kind 1 with the same customProgramCacheKey 'vh-ground-v1-k1-t1' and identical flags (std, map, vertexColors: materials.js:763-764,777); three.js keys programs on material.defines + customProgramCacheKey (not shader.defines set in onBeforeCompile) -> they share ONE program, so one of them gets the other's slab size. Verify: renderer.properties.get(mat).currentProgram identity.
  - Auto quality on Ultra: effects high->medium drops MSAA and turns VH_FXAA on -> composite recompiles (postfx.js:283-291); renderer.js TIERS comment says no step changes a shader. Verify with probe 'auto'.
  - Autodetect settings.js:261 /\barc\b|iris/ -> plain "Intel(R) Graphics" (Meteor Lake U-series, likely his Portege X30W-M) gets Medium.
  - File size: TEX-touched js grew ~65 KB (OK, < 300 KB).
- Scratch tool: TEX-CHECK/probe.mjs tests heli | headlight | motion | hitch | auto | pair (args: test outdir html[|html2] gjson[|gjson2] WxH@dpr).
- Step 5 QUEUED: scratch TEX-CHECK/after.sh (waits for perf.mjs and any browser) -> probe progs, heli, headlight (new+old), auto (High, Ultra), hitch (v31|src High), motion (High, Medium), pairs at 1280x720@1.5 (oldUltra|newHigh, oldUltra|newUltra, oldHigh|newHigh, oldMedium|newMedium). Outputs scratch TEX-CHECK/out*/, log after.log. Then: smoke, save-test, mp-test --only 3,16,27, solidity spot.
- perf.sh was KILLED by the 30-min background limit during v31 Medium (Low pair saved: docs/dev/perf/tex-check.{json,md} = LOW ONLY). Must rerun Medium/High (timeout 7200000!).
- Probe results so far (scratch TEX-CHECK/out/):
  - progs: sidewalk and plaza DO get separate programs with the right VH_TILES (2.0 / 4.0) -> my static suspicion was wrong, NOT a finding.
  - heli (src High, heli_rooftops crop): stripes stay with uSharpen 0 and with receiveShadow off on every mesh -> not shadow acne, not the sharpen; horizontal screen-space bands on horizontal roofs = iso-depth lines -> coplanar roof surfaces z-fighting, made visible by the new roof shading (faint before). (tier0 shot invalid: setTier is async.) out/heli_grid.png.
  - headlight: night, in a car, police level 4: v3.1 heliSpot 3000 + headlight 170 both lit; now LightPool spot = 3000 (heli) and the headlight pool on the road is gone (out/headlight_grid.png, bottom-right vs top-right).
- after.sh killed after the auto(High) probe (30-min limit); after2.sh (bash, 2 h limit) runs autoU, hitch, motion H/M, 4 pairs -> after2.log.
- auto (out/autoH, out/autoU, synthetic medians into AutoQuality._decide): High steps 0.9..0.6, tiers 1-4, back to tier 0, 0 new programs. Ultra: first tier step (effects medium -> MSAA off, VH_FXAA on) compiles 1 new program, that frame 4401 ms vs 569-754 around it (swiftshader); renderer.js:293 comment says no step changes a shader. On High the first two Auto steps now remove almost nothing (no MSAA left; glow 5->4).
- hitch (out/hitch-*.json, High 1280x720, v31/src alternating x2): title v31 21.1/20.3 s, src 14.3/21.9 s (noisy, not slower); sum of first frames at 8 far poses v31 13202/11916 ms, src 12293/11386 (no new hitch); steady frames v31 6287/5603, src 5229/4635 (-17%). Programs after tour 131/127 -> 156. Shader-size proxy via WEBGL_debug_shaders gave nothing useful (dropped).
- motion (out/motionH, out/motionM; 9 frames, camera steps 0.03 m fwd / 0.06 m side, film grain off; flicker = mean |2f_t - f_t-1 - f_t+1| per channel 0..255, popPct = % pixels with sum > 60), v31 -> now:
  High: road_grazing 1.81->7.08 (pop 1.1%->11.0%), downtown_foot 3.99->5.85 (4.5->8.3%), park_lawn 1.95->5.10 (0.5->5.8%), heli_rooftops 2.19->3.11, aerial 1.90->2.41, funfair_night 2.12->2.92, shop_fronts 4.13->5.85, plaza 4.67->5.83.
  Medium: road_grazing 1.79->3.02 (1.1->2.2%), park_lawn 1.93->3.90 (0.5->3.0%), others within ~15%.
  (Metric also grows with legit detail: shimmer probe queued (after3.sh) to split it: v31 / now / sharpen 0 / + no asphalt normal map / + aniso 4, with 4-frame crop strips.)
- Queued (background, 2 h limits): after3.sh (shimmer probe -> out/shimmer/), final.sh (smoke, save-test, mp-test --only 3,16,27, solidity -30,-175,30,-125 -> final.log), then perf2.sh to launch by hand (perf.mjs v31,src medium,high all spots, label tex-check-mh).
- PAIRS at his screen (1280x720 CSS @1.5, sum of 8 pose medians render+readPixels ms, A/B alternating in one browser; out/pair*/):
  - old Ultra -> new High: 10783 -> 6445 = -40.2% (per pose: downtown -34, road_grazing -33, park -44, airport -39, aerial -50, funfair -37, harbour -48, plaza -37).
  - old Ultra -> new Ultra: 10670 -> 10546 = -1.2% (road_grazing 1144->1396 +22%, airport 1210->1275 +5%). His preset; migration keeps him on it.
  - old High -> new High: 7115 -> 6067 = -14.7% (road_grazing 731->784 +7%).
  - settings migration seen working: v2 settings with quality ultra/high -> new preset values (msaa true, maxPixelRatio 1.5 / msaa false).
  - old Medium -> new Medium: 3689 -> 3482 = -5.6% (road_grazing 354->374 +6%, downtown -2%, aerial -14%, funfair -13%).
- Step 5 DONE (after2). Running: after3 (shimmer), then final.sh.
- shimmer (out/shimmer/, High, crops of the mid/far ground, 9 frames 0.03 m steps): flicker v31 -> now -> sharpen0 -> +no asphalt normal -> +aniso 4:
  road_grazing 1.05 -> 2.09 -> 1.80 -> 1.67 -> 1.57 (flicker/spatial-detail ratio 0.048 -> 0.084);
  park_lawn 1.20 -> 2.97 -> 2.19 -> 2.19 -> 1.85 (ratio 0.097 -> 0.163); downtown_foot 2.05 -> 2.73 -> 2.14 -> 2.04 -> 1.86 (0.102 -> 0.126).
  The FXAA sharpen is the biggest single part; aniso 16 and the normal map next; the rest is the new maps' fine detail (lawn flower specks).
- Queued perf2.sh (after final.sh): probe cpu (paired CPU submission ms, High and Medium, 10 poses), then perf.mjs v31,src medium,high all spots --frames 3 (label tex-check-mh). final.sh was waiting on the other agent's save-test at 06:20.
- 06:13 smoke started (final.sh); the other agent ran dry-run and then mp-test --only 5,8,13 at the same time (2 browsers).
- Low finding (static): no listener for 'textures:tier' outside materials.js (grep): signs/boards/atlases keep their load-time px/m after a live Texture detail change, so memory does not drop until reload.

## FROM THE LEAD (Dec 22, ~6pm Sydney)
The radio pass is done. The parachute builder (PARA-BUILD) starts now and will use a browser too: keep waiting for the other browser before yours (pgrep -f chrom), and keep before/after timings paired in one browser so contention hits both sides equally.
- Goal 3: smoke 73/73 (06:13, with the other agent's radio WIP on disk and its mp-test running alongside); save-test all passed (06:17). mp-test 3,16,27 running 06:21.
- mp-test --only 3,16,27: 23/23 passed (06:21); solidity -30,-175,30,-125: 0 ghost, 0 invisible. final.sh DONE. perf2.sh (cpu probes, then perf medium/high --frames 3) running.
- cpu High (paired, gl.finish then the render call alone, 10 poses, 1280x720): v31 134.6 ms sum -> now 134.6 (ratio 1.000; per pose -17%..+8%); calls per pose within ±5% (traffic).
- cpu Medium: 113.6 -> 118.4 ms (+4.2%; per pose -17%..+31%, airport 10.5->13.8). perf medium/high (--frames 3) started 06:32 -> docs/dev/perf/tex-check-mh.*.
- Next: Ultra census (texshots --preset ultra --census on --poses road_grazing --out scratch), then write report.
- perf Medium (tex-check-mh, v31 vs src back to back, 33 spots + drive, 3 frames): sums render.gpu 13257->12746 (-4%), render.main 281->252 (-10%), frame 485->436; max calls 681->672, max tris 690k->704k, programs 133->161, lights 7->4. Spots worse >15%: onfoot gpu 339.6->396.0 (+17%), palomacove gpu 304.8->358.9 (+18%); airport main 6.55->9.75, isla main 6.55->8.30 (3-frame CPU noise); funfair_night tris 454k->478k; sandpiper calls 490->512 (baseline 524).
- RESUMED (Dec 22 ~08:55 UTC) after the 5-hour stop. tex-check-mh holds medium v31, medium src, high v31 only (high src missing). Texture code unchanged since (textures/materials/postfx/renderer/signs identical to HEAD e9f3a6b). PARA-BUILD WIP on disk, so I measure HEAD unpacked to scratch TEX-CHECK/head/ instead of src. perf3.sh: perf v31,head high all spots --frames 3 (label tex-check-h), then Ultra census (texshots --preset ultra --census on --poses all -> scratch TEX-CHECK/ultra). Log perf3.log. Report draft: scratch TEX-CHECK/report_draft.md.
- perf High (tex-check-h, v31 vs HEAD unpacked, 33 spots, 3 frames, 08:55-09:32): sums render.gpu 22325->20851 (-6.6%), render.main 325->346 (+6.4%), frame 544->577; max calls 888->893, max tris 884k->884k, programs 136->161, lights 7->4. CONTENDED: PARA-BUILD's t1 ran at the start (v31 downtown sim 1.00 vs 0.50) and something in head's second half (sim 0.3->0.5-0.7 from ironside on; main +20..77% there). First half gpu -5..-35%. Trust counts + my paired probes (pairHH -14.7%, cpuH 1.000). Calls diffs = traffic/aircraft (owners diff), not texture splits. palomacove gpu up in both runs (M +18%, H +46%), lantern (M +15%, H +22%).
- Roof stripes ROOT CAUSE (static): buildings.js:274-275 (also 216-217, 298-299, 349-350, 418-419, 747-748): cornice box top face at top+h covers the whole roof (outset) and the roof quad sits at exactly top+h -> coplanar; pre-existing geometry, texture pass gave the roof quad per-roof tint/membrane/gravel so the fight shows. Ultra census running (09:34).
- Ultra census (HEAD, scratch TEX-CHECK/ultra/): three.js 607 textures 349.1 MB (brief formula); GPU after tour 300.3 MB (sampled 208.7), renderbuffers 63.7 MB. Ultra heli_rooftops: no roof stripes (MSAA hides the z-fight); High stripes (crops/heli_hu_full.png).
- DONE: report written to docs/dev/reports/TEX-CHECK.md (13 findings: 4 high, 5 medium, 4 low). Nothing left to run.
