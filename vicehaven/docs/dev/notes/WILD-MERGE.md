# WILD-MERGE notes

Main tree /home/user/gta6/vicehaven, branch claude/eloquent-feynman-lfd2mh. Start HEAD 5c73a30 (docs-only commits on top of 8b89f01 = v3.2.2).
Merge order: boats, casino, tune, sky, outbreak, stunts (git merge --no-ff wild/<team>).
Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/WILD-MERGE/

## Progress
- boats merged clean: 7496bb2. m1: smoke 73/73 (774 calls), save-test pass, boats-test running.
- Trial merges of all six done in scratch worktree $S/trial (rerere enabled, resolutions recorded in .git/rr-cache, so the main-tree merges reapply them).
  Conflicts: casino none; tune index.html, main.js (plan line), minimap.js (PRIORITY/LEGEND), radio-hosts.js (EVENTS/on) — all unions.
  sky: index.html, radio-core.js doc, main.js WORLD_SYSTEMS, police.js bust height (boats 1.2 vs sky 2.2 -> kept 1.2, covers both), radio-hosts.
  outbreak: index.html, main.js F key (swim tryBoard before outbreak noCars), minimap PRIORITY.
  stunts: index.html, main.js WORLD_SYSTEMS, phone.js (tune + gravity/rampage), radio-hosts, rep.js LIMITS, vehicle.js _syncModel (StuntPhys pose + tune rideY).
- Semantic fix to make at sky merge: skysports.js jetpack vs boats swimming (stow on player:swim on, refuse to light while state==='swim'; old check only knew the bay via _waterfront).
- v3.2.2 bundle for perf: $S/vicehaven-3.2.2.html (worktree $S/v322 at 8b89f01).
- casino 8572c6e (clean). m2: smoke 73/73 (818), save pass, casino-test 59/59, boats-test 31/31.
- tune 5e1bb56 (rerere = trial resolution). m3: smoke 73/73, save pass, tune-test 43/43, boats 31/31, casino 59/59, mp-test 3,35 32/32.
- sky 949cd18 (+ skysports.js jetpack/swim fix). m4: smoke, save pass; sky-test 58/60 (two landings now end swimming in the bay) -> test fix 2d? (sky-test accepts 'swim') then 60/60; para-test 100/100; boats 31/31; mp-test 3,35 32/32. xjet.mjs (scratch x/) verified: lit jetpack + swim.enter -> jet null, won't relight swimming; flown down into the bay -> swim, jet null.
- outbreak a2fd33d (rerere). m5 running: smoke save outbreak-test boats casino.
- Next: stunts (conflicts: index, main WORLD_SYSTEMS, phone, radio-hosts, rep LIMITS, vehicle.js _syncModel), then final suite + xcheck (outbreak after story, systems back) + perf vs $S/vicehaven-3.2.2.html.
- outbreak-test in m5 failed 5/7: garage.js `get mpOff` (no setter) threw in Outbreak.start. Fixed: setter + _mpOff flag (64ea65b). Then outbreak 43/43, tune 43/43.
- stunts 0a5bb8d (rerere). Final suite m6 (all on 0a5bb8d): smoke 73/73, save pass, stunts 45/45, outbreak 43/43, boats 31/31, casino 59/59, tune 43/43, sky 60/60, para 100/100, voice 93/0, mp-test 3,5,16,35 49/50 (5 fleet: F took the bus left from the previous case; flaky test order) -> rerun m7 50/50. validate-story 0 problems 1 warning. dry-run --dlc 51/51.
- xcheck.mjs (scratch x/) 9/9: story->Outbreak->story with lock-up, jetpack, rampage; tuned lowered car + stuntphys pose keeps rideY; street score in a tuned car; tuned car off the quay -> swim.
  Seen in the outbreak shot: a story achievement toast (Six Figures) carried into Outbreak (set money just before quitting), district label overlaps the OUTBREAK banner at 960x540. Not merge issues; for WILD-CHECK.
- perf running: label wild-merge, medium, v3.2.2 bundle vs src, 20 spots -> docs/dev/perf/wild-merge.md
- perf done: docs/dev/perf/wild-merge.md (20 spots, 3.2.2 first) and wild-merge-rev.md (5 spots, src first). Draw calls/tris equal except gullfloor; run-1 gaps mostly order noise; persistent: sim +0.25-0.5 (53 vs 44 systems), downtown +1.7 ms both orders (unexplained; profile in WILD-FIX).
- xobjs.mjs: downtown visible objects 1429 vs 1439; +276 hidden (19 moored boats, course rings).
- DONE: report docs/dev/reports/WILD-MERGE.md committed with notes and perf. Not committed (others' WIP): wild-wip/bikes.bundle, wild-findings/BIKESHOT-*.json.
