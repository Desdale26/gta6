# TUNE-FIX notes (worktree /home/user/gta6-wild/tune/vicehaven, branch wild/tune)

Fixing TUNE-CHECK (94c75a5) and TUNE-REVIEW (a1183cc) findings. 12 distinct findings:
- R1/C1 try-on saved free (tuning.js _preview / missions save)
- R2/C2 chopped jays car towed home (chopshops _refuse/_swap, garage _towHome)
- C3 save in a bay car duplicates it (garage serialize + missions data.vehicle)
- C4 stored car culled after sitting in it (vehicles exitVehicle role abandoned, traffic cull)
- R5/C5 resetCars deletes stored cars (main.js resetCars, garage _watchInside splice)
- R3/C6 delivery at kerb lost on save (garage serialize)
- R4 lock-up stores mission / odd-job / King car
- R6 respray undone (tuning baseOf / respray:done)
- R7/C8 bike tyres (bikes.js _mu0)
- R8 horn try-on voice stays (tuneshops _honk, feedback.js)
- R9 stored cars spawned behind shut door within 150 m (garage NEAR)
- R10/C7 U on foot queued (tuning.js consume neon)

## Progress
- started: read COMMON/WILD, made notes.
- step 1 (commit 2): fixes in garage.js, tuning.js (paid(), respray base, bike _mu0, neon discard), tuneshops.js (v._paid, honkT), feedback.js (horn voice follows hornStyle), chopshops.js (_swap clears jays), missions.js (save uses Tuning.paid), vehicles.js (honkT holds horn).
- fix-shop.mjs / fix-shop2.mjs / fix-horn.mjs (scratch TUNE-FIX/): R1 engine Mk IV tried, quit+continue → engine null, top 55, money unchanged; save while open mods null colour base. R1b bought part saved. R6 respray green kept after revisit (2795594). R10 neonOn stays true; U in car still toggles. R7 kestrel mu riding 1.375/1.458/1.554 stock/sport/slicks. R8: found try-on honk was overwritten by _playerControls (v.horn = inp.down) so it mostly never sounded; now honkT; each tried horn makes its voice; after Done street honk is stock.
- next: fix-lockup.mjs (R2,R3,R4,R5,C3,C4), perf with filled lock-up (R9), smoke, save-test, tune-test, mp-test 3,5,35.
- step 2: NEAR 50 / FAR 70 (commit). fix-lockup.mjs all pass: chop towed 0; reset keeps [halcyon,vireo] parked; sat/exit role parked persistent, kept 2 after 170 m; save in bay → saved lockup [halcyon@0], vehicle vireo, 1 Vireo after Continue, kept again on exit, out when driven out; Dee waiting → saved delivery, brought again 84 m, delivered count unchanged; job/King/encounter not stored; spawn at <=50 m from centre, gone past 70; Ironside perf spot is 75 m. Shots in scratch TUNE-FIX/shots (c3-after-continue, door-open, r6-green) looked at.
- tune-test: first run 30/31 (the bay check assumed bay 0; the car now goes to the nearest free bay) → fixed the check, added 12 regression checks ("the holes ..."). Rerunning.
- next: lockperf.mjs (R9 cost), perf.mjs base vs src, smoke, save-test, mp-test 3,5,35, report.
- resumed after the usage limit (machine had rebooted; scratch survived). run2 (scratch TUNE-FIX/run2/all.sh, everything through vb in order): tune-test 43/43, 0 page errors. lockperf (Ironside perf spot, 75 m, full lock-up of 4 tuned cars): now 0 cars spawned, 614 calls / 686k tris; old NEAR 150 behaviour forced: 4 spawned, 625 calls / 703k tris. node --check on all touched files OK. Looked at shots tunefix-door-open (2 cars in bays behind the open door), tunefix-c3-after-continue (one Vireo, Jay in it, Halcyon in its bay), r6-green.
- next: perf base vs src, smoke, save-test, mp-test 3,5,35 (run2 still going), then report.
- run2 done: perf base→src downtown 11.7→11.3 ms/834→819, ironside 9.2→8.8/608→616, southgate 11.0→12.8/759→782 (p95 39 noise; rerun 11.8, p95 13.8), drive 9.7→9.8/643→647; smoke 73/73; save-test 26/26; mp-test 3,5,35 46/46. Report written: docs/dev/reports/TUNE-FIX.md. DONE.
