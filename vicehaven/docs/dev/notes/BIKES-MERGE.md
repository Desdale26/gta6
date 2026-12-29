# BIKES-MERGE notes

Merging wild/bikes (b747138, from cbed9c9) into main tree claude/eloquent-feynman-lfd2mh (HEAD 388bec8 at start).
Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/BIKES-MERGE/
Untracked docs/dev/wild-finish-workflow.js belongs to the lead: never stage it.

## Steps
- [ ] 1 merge --no-ff wild/bikes, resolve conflicts
- [x] 1 merged: 2335dd3 (no textual conflicts; auto-merged combat.js, bikes.js, feedback.js, mp-puppets.js). node --check ok.
## Semantic review so far
- stunt flip crash (stuntphys land: bike bad landing -> v.crash -> throwJay) OK; stuntphys.pre wraps pitch/detaches ride when driver leaves (covers throwJay/fallOff/explode mid-air).
- streetscore loses combo on bike:thrown player:true (shot/blast throw too) - fine; AI unseat emits player:false.
- tuning: bikes only get setColor -> setDamage (BIKESHOT burnt keeps working); no health mods. garage stores health clamp 150..1000.
- explosion emitters: outbreak (no bikes there), casino-heist (dmg 0), havoc-air (radius r).
- TODO: rayRiders ignores stuntphys whole-bike pose (_attRoot: flips, loop) -> add pitch/ride roll. NPC saddle aim too.
- TODO: knocked/thrown Jay into deep water: _knockStep has no water check (sinks, lies underwater, then wades) - test.
- [x] 2 bikeshot-test on merge 39/39 (t1). Play x1/x2/x3 (scratch): rider shot off in traffic, Roadhog wrecked in 12 pistol rounds (fire at 10), Gravity Yard backflip + crash flip (sp 30, S 1.2 s -> thrown), police killed Jay on bike at 69 s (body off, bike down; one run cops stood at 14 m not firing 40 s - canSee, police.js untouched).
- [x] 3 fix commit: rayRiders/saddlePoint turn with stuntphys pose (bikes.js), npcFire aims saddlePoint (combat.js), player.js _knockStep -> swim.checkAir. bikeshot-test 42/42 (t3).
- Observed, not fixed (boats): swim.js _struck gives a swimmer 0.6x a vehicle's speed and he glides ~40 m at 1.7 m/s2 decel; a riderless bike flying into the water keeps ~20 m/s until it sinks.
## Next: stunts, smoke, save, outbreak, tune, boats, sky, casino, para, mp 3,5,16,35, validate-story, dry-run --dlc, perf.
- [x] 4 suite on 8320902: stunts 45/45, smoke 73/73 (798 calls), save 26/26, outbreak 43/43, tune 43/43, boats 31/31, sky 60/60, casino 59/59, para 100/100, validate-story 0 problems 1 warning. mp + dry-run running (scratch s-mp.log, s-dry.log).
- perf A/B prepared: scratch vicehaven-wildmerge.html = bundle of 388bec8 (worktree scratch/pre, remove at the end).
- [x] 5 mp --only 3,5,16,35: 49/50 (16 stage 2: one puppet 1.06 m off, limit 1 m), rerun 50/50. dry-run --dlc 51/51.
- [x] 6 perf medium (docs/dev/perf/bikes-merge(.md/.json) wildmerge-bundle first; bikes-merge-rev src first):
  run1 WM->now: downtown 12.7->13.4 ms 614->620 calls; onfoot 13.3->12.6 639->611; drive 9.8->10.4 490->489; stuntpark 12.2->11.8 544->538
  run2 now/WM: downtown 11.7/12.4 622/627; onfoot 13.3/13.1 661/597; drive 10.1/9.2 605/494; stuntpark 11.9/12.2 546/536
  drive 605 checked: extra drive-only run (scratch perf/bikes-merge-drive) src,WM,src,WM.
  drive-only check src/WM/src/WM: 489 / 490.5 / 487.5 / 495.5 calls -> the 605 was traffic noise.
- [x] 7 report docs/dev/reports/BIKES-MERGE.md written; committed with notes and perf. DONE (scratch worktree removed).
