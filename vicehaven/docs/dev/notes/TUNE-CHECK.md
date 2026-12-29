# TUNE-CHECK notes (play-tester, read-only, worktree /home/user/gta6-wild/tune/vicehaven, branch wild/tune at 6610f22)
Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/TUNE-CHECK/ (lockup.mjs, lockup2.mjs, shop.mjs, *.log, shots/)

## Done
- Read COMMON.md, WILD.md, TUNE-BUILD report; read tuneshops.js 600-1187, tuning.js, garage.js (all), chopshops.js sale path, main.js resetCars/arrest/death.
- lockup.mjs (under vb, 0 page errors):
  - CONFIRMED chop-shop money loop: tuned Pipit (bought Street tune for real at Southgate) sold at Busted Spanner for $400
    -> garage._towHome (vehicle:removed, jays) puts it in the lock-up free (keptAfter 3, towed 1). chopshops.js:927 V.remove; garage.js:325.
  - CONFIRMED loss: sit in kept car A in its bay, get out there (exitVehicle sets persistent=false, vehicles.js:797), sit in/out of B,
    walk 180 m: traffic.js:735 culls A (abandoned, >170 m unseen) before garage FAR=190 despawn -> _watchInside splices it (garage.js:219-223). cars 2 -> 1.
  - save while sitting in a kept car in its bay: save has it both as data.vehicle and in garage.cars -> dupe (rechecking via real save/continue in lockup2).
  - death / arrest near the lock-up: cars kept (hospital and precinct are far, despawnAll records before _watchInside).
  - Dee + save result contaminated (stale car); rerun in lockup2.

## Next
- lockup2.mjs (resetCars near lock-up, real save/continue dupe, Dee save), shop.mjs (keys, map, pause, F, title, Southgate, police, night stills).
- perf.mjs ironside/southgate/downtown vs TUNE-BUILD/base (v3.2.2) — same spots as builder.
- lockup2.mjs: resetCars() with Jay by the lock-up -> both kept cars gone for good (2 -> 0) (same root cause: garage.js:219-223 splices a removed slot car).
  No mission start within 230 m of the lock-up, so it needs a checkpoint retry nearby; death/arrest teleport far first (safe).
  DUPE CONFIRMED via real _autoSave -> quitToTitle -> continueGame: Jay in the Vireo + the lock-up still keeps and parks a Vireo; drive out -> 2 Vireos.
  Dee save test contaminated again (my own vehicles.remove of a jays car got towed home); rerun fresh in lockup3.mjs.
- Queued (bg): shop.mjs, lockup3.mjs, shop2.mjs, perf (base=TUNE-BUILD/base v3.2.2 vs src, high, downtown/ironside/southgate/drive, out $S/perf).
- lockup3 (fresh boot): Dee's car waiting at the kerb + save -> save has garage.cars [] and vehicle null -> car (and $500) lost on reload.
  Chop loop x2 with one $300 Clown horn: sold $400 -> towed home -> out of lock-up -> sold $390 -> towed home again (towed 2). Infinite money.
- shop.mjs: Ironside at 9.6 m/s ok; no-money refusal ok; M map over menu hides menu ok; pause hides/resumes ok; held S repeats; F exits cleanly;
  quit to title + new game clean; Southgate ok (the one 45 dmg hit was traffic on Tramway St, south.mjs: 4 more runs clean).
- shop2.mjs: plate typed with the real keyboard ("mp pump" -> MP PUMP, $350), letters don't open map/phone; Esc cancels without pausing. OK.
  NB headless shot() uses renderOnce (camera rig, not g.cameraShot): menu stills show the chase cam. shop3.mjs renders through g._update.
- Queued: shop3.mjs (real-frame camera per row, night menu draw calls, reopen), perf (chain b69qbniko).
- (after restart 23:09) shop3.log: 0 errors; menu cams per row recorded; night fully tuned menu 441 calls 5.3 ms; drive out and back reopens (menu true).
- perf (high, base v3.2.2 vs branch): downtown 12.6->11.8 ms 815->804; ironside 9.9->9.4 611->617; southgate 12.1->11.4 776->789; drive 10.1->9.7 639->635. No regression.
- mp5.log (mp-test --only 3,5?) died at mp-test.mjs:772 "Target page closed" at 23:08 = the session interruption, not proven a bug. Rerun mp-test --only 3,5,35.
- 23:15 queued (bg, vb): mp-test --only 3,5,35 -> $S/mp5b.log; then shop4.mjs (try-on + Quit to Menu = free part? horn tried on after Done, U on foot, bike tyres mu) -> $S/shop4.log.
- TUNE-REVIEW (a1183cc) already lists chop loop, Dee kerb loss, resetCars loss; my unique: traffic cull of an exited kept car (loss) and save-in-bay dupe.
- mp-test --only 3,5,35 rerun: 46/46 (the earlier failure was the interruption).
- shop4.log (0 errors): CONFIRMED try-on Mk IV + Quit to Menu + Continue -> engine 4 fitted, top 62.7 m/s, money unchanged (40400 -> 40400).
  CONFIRMED U on foot then get into a neon car -> neonOn true -> false. CONFIRMED bike tyres: Kestrel mu 1.375 -> 1.554 (slicks) -> 1.375 after 1 s ridden.
  Horn try-on test inconclusive (my loop never reached the musical horn: option id is not 'tune'); not reported by me (TUNE-REVIEW #8 covers it by code).
- Next: report + JSON, commit notes/report.
- Report and JSON written; committed.
