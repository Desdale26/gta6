# STUNTS-FIX notes (fixer; worktree /home/user/gta6-wild/stunts/vicehaven, branch wild/stunts from 6e3d413)
Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/STUNTS-FIX/
Every browser run through /home/user/gta6-wild/vb.
Scope: STUNTS-CHECK findings C1-C6 and STUNTS-REVIEW findings R1-R14 (C2 = R1).

## Status
- [ ] read code
- [x] read code; findings mapped (C1..C6, R1..R14)
- [x] commit 1: stuntphys air (ROLL 7.6, PITCH 5.8/6.0, onset smoothstep(0.05,0.2), finish() on let-go, landing roll tol 1.25, crash dmg 80+11*impact), detach air holdP/holdR + usedP/R, pre() wraps attitude when not Jay's, camera camW reset on gap/other car, pipe lip cap 8+(v-8)*0.1, pipe edge clamps s above lip; resets (GY, streetscore, rampages); busy + oddJobs.shift; dailies MP; mp-puppets prevPitch; rampages kitOf/addGains + combat.load(data, keepWorld), plow/noEnter cleared, wasted cap, impact not counted in kill runs
- f1b sweep (scratch f1.mjs): Twister 24/30 m/s A 0.3-1.4 s -> R1 landed; Colossus+nitro A/D 0.3-1.0 -> R1, S/W 0.5-2.0 -> F1, held 2 s A -> crash. 18 m/s Twister too short (crash if A >=0.5 s).
- NEXT: C5 run-offs, C6 wreck result, R3 gangs (Kings -> Halberd), R6 cash rate, R14 bail, tests
- [x] commit 2: tyreHit (stuntpark.js, col.onHit on every tyre stack: normal speed into them cut to <=5.5 m/s, scrape 45% off) + new stacks: loop exit lane x -1268..-1253 z -697.1; Wall of Death exit north fence x -1176..-1155 z -860.4. GY wreck -> _end(null, true, true) (result counts, 'Wrecked!'). streetscore purse 3000 / +400 per min, 'CASH TAPPED OUT'; bail (left car |vF|>6 or airborne) -> lose('BAILED'). Rampages: GANGS.kings -> halberd (ironclad/sovereign grey, pistol/smg/shotgun); ids kept; lights_out moved lantern_alley -> halberd_depot; crown_jewels renamed 'Signal Failure'.
- st1 (stunts-test): 39/44; fails were test placement (PUT inside the pipe/onto the Colossus ramp) and purse not full; fixed the test. f3: R10 cam 6.8 m from first frame after bailing on the loop; R11 pitch 5.6 -> -0.61 -> 0 the short way.
- NEXT: st2, perf (label stunts-fix), smoke, save-test, mp-test --only 3,35, validate-story, dry-run --dlc, solidity on tyre rects, screenshots, report
- [x] commit 3: half-pipe end rails (PIPE.CAP 1.5, END 2.3; pipeEl.edge clamps s, along-speed into the rail, psi turned back 0.3 off it; endRail() visuals + walker boxes); tyres along the Colossus's north side x -1268..-1226 and -1207..-1186 (z -697.1). f5c: 5 slanted flat-out entries stay in the pipe (top 10-11.6 m = 3.3-5 m over the lip), straight-through exit caught by tyres (hp 1000).
- st3: stunts-test 44/44.
- NEXT: perf (stunts-fix), smoke, save-test, mp-test --only 3,35, validate-story, dry-run --dlc, solidity, contact sheet, report
- perf: stunts-fix (all 5 spots, under 1,000) + stunts-fix-ab (6e3d413 vs src back to back: drive 464->490, stuntpark 543->539 calls; drive swings 464-577 with traffic between runs). Copied into docs/dev/perf.
- smoke 73/73 (797 calls), save-test all passed, mp-test --only 3,35 32/32, validate-story 0 problems 1 warning (book_van), dry-run --dlc 51/51 all clear.
- f6 screenshots (roll mid/landed, backflip mid/landed, loop tyres, pipe rails, wall tyres, Halberd card) looked at: sheet1.png, sheet2.png. f7: the WoD run-out's 77 damage is the landing off the end of the bank (impact 13.7), not the tyres (3.1 m/s).
- report written docs/dev/reports/STUNTS-FIX.md; NEXT: solidity results, f8 bike flips, commit
- [x] commit 5: finish() weighs timeLeft() (ground under / 0.35 s ahead) with a landing slack (car pitch 0.8, bike 0.6, roll 0.95) and a 0.2 s turn-round cost; PITCH_BIKE 7.6; end-rail colliders cover the whole panel (solidity ghosts gone). f1f sweep: Twister 24/30 A 0.3-1.4 -> R1; Colossus all R1/F1 landed; held 2 s -> crash 264. f8n: bike+nitro (1.8 s air) S 0.35/0.5, W 0.5 flips landed; bike no nitro (0.93 s) backs out safely.
- st7 stunts-test 45/45 (added bike flips). solidity pipe ends 0/0. smoke rerun 73/73 (810 calls). Colossus side INVISIBLE (-1259,-699) is pre-existing (27 hits on 6e3d413 base tree, 18 now): left, in report.
- report final. Waiting on mp-test / save-test rerun (another team's perf held the lock).
- final reruns on the last code: smoke 73/73 (810), mp-test --only 3,35 32/32, save-test passed. DONE.
