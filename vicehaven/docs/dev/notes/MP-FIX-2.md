# MP-FIX-2 notes (fixer for MP-CHECK-2 findings)

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/MP-FIX-2/
Reviewer scripts: scratchpad/MP-CHECK-2/ (s1..s10, t1, blib/h/lib/rlib)

## Status
- Start: read COMMON, MP, MP-CHECK-2 report+notes, MP-STREETS report+notes.

## Next
- Read code: mp-world.js, room.mjs _send/snapshot/victimEvent, crowd.js _carCheck, police.js crime hooks.

## Step 1 (code edits done, untested)
- #2 room.mjs _send: rejoin w/o position uses this.positions (pc from last pos); no 'x' when pc<0. mp-world _own('x') + _watch + rewelcome _forget before _removeNow; _record/_take rebuild if ent.obj.removed.
- #3 server isAwake(conn, now): quiet > LIMITS.ownerQuietMs (3000, protocol.mjs) owns no cells -> hand-over at ~3 s. Client _take race fixed (above).
- #1/#4 crowd.js update: puppets get _carCheck(a, true) vs our player-driven car only -> AgentPuppet.onCarHit (local down at once, hitAt, HIT_WAIT_MS 1.5 s) + kn with damage (protocol kn 'niiiii?', rate 10). Owner kn handler: damage>0 believed only if sender's puppet within HIT_RANGE 25 m; kill -> _crimeBy (cr killPed). Driver's own police get hitPed from local ped:hitByCar.
- #8 room ownerEvent counts crimesOwed[sender] per hi/kn; victimEvent cr needs owed>0 within LIMITS.crimeOwedMs 10 s and pos within nearM of sender. Client cr ignored if >150 m from own player.
- #5 vehicles.js _resolvePair: netStatic kinematic except vs our player-driven non-puppet car; mp-world _spotScan claims touched spot cars in any cell (netStatic=false at claim).
- #6 fresh rewelcome: puppets kept in place (_keepStale, nid 0), _build reuses matching stale (_fromStale: same D model/colour/seed or look, within 60/15 m); _staleWatch after 8 s: ours if our cell else removed out of view (max 30 s). mp-session fresh skips entity cars.
## Next: #7 README, #9 tip, then server test, mp-test, reviewer scripts s7/s8, t1, s2, s3, s5, s10.
- Step 2: #9 mp-session start sets g._newsShown=true (restored on quit) - lead's _newsTip untouched. server/test.mjs check 13: +4 asserts (rejoin no x, quiet owner 3 s, cr owed/kn damage); 22/22 --only 13; the 4 fail on HEAD room.mjs (verified).
- NEXT: browser checks with reviewer scripts (copy to scratch MP-FIX-2): s8 run-over, s3/t1 rejoin, s2 drop, s5 restart, s10 parked. Server: TEST=1 QUIET=1 PORT=8899 HOST=127.0.0.1 node server/local.mjs
- Step 3: s8b.mjs (my run-over script in scratch; 50 steps from standstill 40 m back): run 0 B: down at car-local z 2.63 (bumper), thrown ahead, A dead one tick later, B police level 2 (was 0). Later runs flaky geometry (car missed laterally / blocked) - script issue, re-checking with lx logged.
- s8b (person pinned in lane, early stop, 4 runs): all 4 on B down at car-local z 2.63-2.67 (bumper), thrown ahead (z rises to 3.8); A dead 1-2 ticks later; B police 0 -> 1,1,2,3 stars; A police 0. Shot fix-runover-B.png. #1 and #4 FIXED.
- t1 (protocol rejoin): 0 'x' before first record (was 5). s2 drop: B frozen t2-t3 only, t4 B owns 47 in place, 0 orphans, 0 lost (was 42 orphans/35 lost); after A back: 0 dup, 0 far. Shot s2-B-drop-6s: no news tip, radar clear. #3, #9 FIXED.
- s3 (A offline, 3 pages): B takes over at t4, C keeps all puppets, 0 orphans. s3b (C dropped by server admin drop, rejoins in 1 s): C kept 44/44 puppets (B 44), 0 dups (was 0/46 for 7 s). #2 FIXED.
- #6 extra: when the first rejoiner gets the cells, the old owner's re-described things get 'r' -> now held as stale (_holdRefused, within 20 s of a fresh welcome) and matched when the cell owner describes its copies; _staleWatch converts po-0 stale in our own cells at once (no 8 s wait). s5 x3 (both orders): every in-view thing kept on both pages (A 5-6/5-6, B 3-4/3-4), moving again ~1 s after reconnect, 0 dups, in sync. #6 FIXED.
- s10b (B 150 m from owner A, rams netStatic parked cars at 12 m/s, 3 runs): parked cars pushed 5.2/9.3/9.1 m, B keeps 3-4 m/s, B claims each (mine), A sees it as a puppet within 0.3-0.8 m (was: wall, 0.00 m). #5 FIXED.
- NEXT: #7 bandwidth measure (s9), README; then mp-test, wrangler, smoke, save-test.
- #7: s9 before (my build, old e rows): B 16-22.7 KB/s, C 18-21; server e rows now [owner, at - now, ...E] (offset; client env + dt; protocol.mjs + MULTIPLAYER.md wire notes) -> B 17.5-19, C 15.5-18, A up 12-13, A down 6.5, bots 13.3 (was 15.3). README stage-2 paragraph rewritten with the table. #7 FIXED (docs + ~15% cut).
- docs/MULTIPLAYER.md stage-2 bullets updated (run-over, cr check, parked claims, quiet owner, restarts, orphans). mp-test check 25 now asserts the driver-page down point lz > 0 (and logs stars).
- NEXT: mp-test --only 16-26 (log scratch/mpt1.log), then full mp-test, test.mjs full local + wrangler, smoke, save-test.
- mp-test --only 16-26: 31/33 (17 picked only 1 walker = sparse street flake; 25 owner polled too early -> test now polls owner 1.5 s). Rerun --only 16,17,25: 22/22 (25: driver down at lz 2.62, owner dead, driver 2 stars).
- server test.mjs full local: 62/62 (one earlier full run had check 11 fail 4 asserts, passed alone and on rerun: flake); wrangler dev: 61/61. mp-test vs wrangler --only 16,17,18,21,25: 24/24 (after making 17/18 pick the street's owner page and 17's pick radius 90 m; earlier wrangler runs: B owned the street, sparse walkers). gap.mjs: pages send at most every 0.6 s in setup, so the 3 s quiet rule doesn't fire on a merely slow page. wrangler stopped.
- NEXT: full mp-test (local), smoke, save-test, node --check, report.
- (run 2) full mp-test at 20:04 was 71/75: FAIL 16 (A missing 7 of its own nids that B shows), 17, 18, 24 (A 35 orphans owner=A's own id, server lacks them). Pre-fix MP-STREETS full run passed all stage 2. Suspect #3 quiet-owner 3 s rule on busy pages (gaps 2.5-6 s seen). Reproducing --only 5,16,17,18,24 MP_DEBUG=1 -> scratch mpt5.log
- --only 5,16,17,18,24: 36/36; --only 6-10,16,17,18,24: 47/47. Running full again MP_DEBUG=1 -> mpt-full2.log
- CAUSE of full-run 16/17/18/24: s11.mjs (scratch; A stalls 5 s in the pause menu while B stands still, then A only): A's cells go to B (the 3 s quiet rule, right); A's released puppets go as orphans while B is silent and NEVER come back (A had no D for its own old things: server counts them as sent). Repro: A pup 10-17 of 45, 28 missing after 19 s. Also a race: 'da' processed after 'e-' in the same message -> _release thought it unacked and removed it.
- FIX (step 4): mp-session _applyOne: m.da before world.apply. mp-world _release: descs.set(nid, D) so a later record rebuilds it; _systemsLetGo(o) (encounter using it ends 'expired') in _release and _holdRefused -- fixes the full-run page error encounters.js:1996 t.brain null (tourist released after A's timeout+rejoin). mp-test: orphan counters reset at stage-2 start (stage-1 checks freeze pages).
- s11 pause after fix: A 45/45 puppets back at t+0.3, onlyB 0 (was 28 missing). Running full mp-test -> mpt-full3.log
- full3: 73/75 (16,17,18,24 pass now; 14 CPU noise 16.2->18.0 ms; 26 cleared n=0: picking the owner, checking)
- --only 23,25,26,24: 23/23 (26 passes alone). server test.mjs local 62/62 (server unchanged since wrangler 61/61). Running smoke.
- smoke all passed (795 calls)
- save-test passed; validate-story 0 problems (1 warning); dry-run --dlc 51/51; node --check all touched files OK. Final full mp-test -> mpt-full4.log
- full4: 74/75, only 26 (n=0 again; server log: right after 25 B's cells went to A = B stalled past the 3 s quiet rule between the owner pick and the clear-out). mp-test 26 now re-checks owns() inside the clear-out evaluate and retries the pick (5 x 1 s). Full run 5 -> mpt-full5.log
- full5: 71/75: 5 (limo check got a bus), 10 (B moved 0.2 m), 26 (never owned, 5 tries), 14 CPU. 26 log: B 3 cells (~350 m) from A per server, records dropped 'teleports more than once in 3 s'. Diagnosing with --only 20,21,19,22,23,25,26 -> mpt8.log
- stage-2 subset 20,21,19,22,23,25,26: 25/25. Full run 6 with 26 diagnostics -> mpt-full6.log
- full6: 72/75: 26 (B at -34,-375 = the hospital: knocked out by 25's car, respawned mid-check), 24 dup (A sees B's car 131157 and a B-claimed spot car 131240 together at 27.8,90.6 = spot x28 where B's rammer car from 19 stands: _streamParked respawned a copy inside it, B's contact woke it, B claimed it), 14 CPU noise. full5's 5 and 10 failures didn't recur (flaky stage 1).
- FIX: vehicles.js _streamParked skips a spot with any car within 4 m (also an SP fix: no car spawned inside one left on a spot). mp-test 26: respawn/exit both players first; diagnostics on failure. Full run 7 -> mpt-full7.log; then smoke again (vehicles.js).
- full7: 74/75 (24 dup gone). 26: B at -34,-375 again: server log shows B moved 32 m (place) then 482 m: B was knocked down by 25's car and the hospital respawn landed mid-check (my respawn() pre-step was wrong: spawnPoint). mp-test 26 now waits (<=9 s) until neither player is knocked/dead. Full run 8 -> mpt-full8.log
- full8: 74/75, 26 again: not the hospital: main.js arrest (setTimeout teleport to police_station = -34,-375): 25's driver now gets stars (fix #4) and gets arrested mid-26. mp-test 26: police.reset both, wait for _arresting/knocked/dead to finish, reset again. Full run 9 -> mpt-full9.log
- FULL mp-test run 9: 75/75 (528 s). Smoke + save-test again (vehicles.js touched).
- smoke 73/73 (783 calls), save-test passed after vehicles.js fix. NEXT: screenshots, report.
- Screenshots looked at (mp-16 A/B, mp-14). Noted chopshops.js:694 'Jay, it's Gus' online (not mine). Report written: docs/dev/reports/MP-FIX-2.md. DONE.
