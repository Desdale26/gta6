# MP-CHECK-2 notes (play-test of stage 2, read-only)

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/MP-CHECK-2/

## Done
- Read COMMON.md, MP.md, reports MP-STREETS, MP-CHECK-1, MP-FIX-1.

## Next
- Read MULTIPLAYER.md "Shared streets", MP_DESIGN stage-2 sections, room.mjs ownership, mp-world.js.
- Write own bot/browser scripts.
- Server: TEST=1 QUIET=1 PORT=8899 HOST=127.0.0.1 node server/local.mjs (bg, log scratch/server.log). blib.mjs copied from MP-CHECK-1 (shots -> MP-CHECK-2/shots), h.mjs helpers (H.all, H.snap, H2.pos, H2.dups).
- s1 (A,B at (40,105) pavement, 40 s): networked sync perfect (0 missing either side); only local things are 8 spot parked cars (by design). Street sparse but SP (sp.mjs, medium) is equally sparse there (5-8 walkers/70 m) -> not a finding.
- Code-read candidates: cr victim event unchecked (any client can make any player wanted: mp-world.js event 'cr' -> police.crime; room victimEvent no check);
  bus boarding removal >60 m from owner -> _toStreet (NEAR_ME heuristic) low; fresh rewelcome pops puppets.
- s2.mjs <x z drop|close>: owner A offline 16 s / tab closed, B watches its puppets (frozen/gone/jumped).
- s2 drop (A owner offline 16 s, B watching, 2 pages): t2-t5 all 40 moving puppets frozen on B; t6 orphan watchdog removed 42 (35 of 40 tracked gone, 5 in view stay frozen); A's leave seen at ~6.5 s (client closed its socket at 5 s silence, close reached server); B got 25 cells; 35 tracked nids never came back (suspected race: orphan removed via _removeNow without _forget, '+' arrives before next _watch -> _take on removed obj -> fill() gx -> server drops for all). After A back: sync clean (0 dup, 0 far).
- s2 close (tab closed): clean hand-over, B owns 25 cells at t1, nothing gone in view. OK.
- s3 (3 pages; A owner offline): C dropped+rejoined at t2 (busy page) and lost ALL 46 puppets until t9 (A's timeout hand-over).
  Root cause found + reproduced at protocol level (t1.mjs): a rejoin via the 'back' path (server saw the close) has conn.x === null until its first P; room.mjs _send (≈line 1471-1482) then sends ['x', nid] for every entity snapshot() just put in sentE. Client _own('x') removes them (no _forget) and records pushed into removed objs until the next _watch.
- s5.mjs (server restart with street life) written, not yet run.
- t1.mjs CONFIRMED: rejoin via 'back' path -> snap.ents lists 5 entities, then the first s (before the rejoiner sends anything) carries ['x'] for all 5.
- s5 server restart: both back in w-1 in ~2 s; A (owner) kept its 4 in view; B's 3 in-view puppets removed and rebuilt as new objects (pop) - low. No dups, sync ok after.
- Code: run-overs by a non-owner give no crime to anyone (ped:hitByCar/agent:died on owner have source = puppet car; police.js:333-340 need driver 'player'; mp-world only sends cr from the 'hi' kill path). s6.mjs tests it + run-over latency.
- sp2.mjs (SP baseline, person standing in lane, car 15 m/s): dies at contact (lz 3.28), car keeps 13 m/s, body thrown ahead.
- s7.mjs (MP, A's standing person, B's car launched at 15 m/s): run0 on B the car passes THROUGH the standing person for 0.3 s (lz 2.34 -> -1.95) and they die behind the car; A had them dead 1 tick after contact. run1: never knocked on either page (car drove through). Teleport may be a factor -> s8.mjs repeats with real W driving from 40 m.
- s8.mjs (real W driving ~21 m/s into A's standing person, 3 runs): on B the car passes clean through the person every run; person still 'walk' at lz -3.49/-5.75 (behind the rear bumper), dies on B ~0.4-0.5 s after bumper contact; A registers 1 tick after its puppet arrives. Shot s7-B.png: person standing upright between camera and car at 92 km/h. Police 0/0 after 5 kills (weak; code evidence main).
- s9.mjs (A,B,C a cell apart + 5 mp-bots road route, 8 players): A owns all 25 cells round it (B in the next cell owns 0: hysteresis), A up 8-13 KB/s 5-7 msg/s; B down 20-22 KB/s, C 17-22 KB/s, 10 msg/s; 0 orphans; sim ms/frame A 1.56, B 0.9, C 1.04. README says 6-9 KB/s down for the one next to it -> understated (low).
- NEXT: smoke + save-test, then report.
- smoke 73/73 (800 calls). save-test running. s10.mjs (parked cars netStatic for a non-owner far from owner) prepared.
- save-test passed. s10.mjs (B 150 m from A, A owns B's cells): B at 12 m/s into netStatic parked cars A has no copy of: B's car 11.8 -> 0 in 0.2 s, health 1000->797, parked moved 0.00 (2 of 2 valid runs). Wall.
- Report written: docs/dev/reports/MP-CHECK-2.md. FINISHED (server on 8899 stopped).
