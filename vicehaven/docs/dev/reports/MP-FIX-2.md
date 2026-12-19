# MP-FIX-2 report: fixes for the MP-CHECK-2 findings

All 9 findings were real, and all 9 are fixed. Each was re-checked with the reviewer's scripts or my own. The scripts are in the scratchpad at `MP-FIX-2/`.

## The findings

1. **High: the non-owner's car drove through people. Fixed.**
   - Code: `js/crowd.js:826` and `:908`; `AgentPuppet.onCarHit` in mp-world.js (`HIT_WAIT_MS` and `HIT_RANGE` at :52), plus a damage field on `kn`.
   - Re-check (s8b, 4 runs): on the driver's page the person went down at the bumper (car-local z 2.63–2.67) and was thrown ahead. The owner's page showed them dead 1–2 ticks later.
2. **High: a rejoin by token wiped the puppets. Fixed.**
   - Code: room.mjs:565 now uses the last known position, so no `x` is sent before the first P. In mp-world, `_own('x')` forgets the entity before removing it.
   - Re-check: t1 sent 0 `x` (was 5). s3b kept 44 of 44 puppets with 0 duplicates (was 0 of 46).
3. **Medium: the owner's Wi-Fi drop froze the street, then lost it. Fixed.**
   - Code: room.mjs `isAwake` with `LIMITS.ownerQuietMs` 3000 (protocol.mjs:70), and the client `_take` race.
   - Re-check (s2 drop): B froze for 2–3 s only and then owned the 47 things in place. 0 orphans, 0 lost (was 42 orphans and 35 lost), 0 duplicates after A came back.
4. **Medium: non-owner run-overs gave nobody a crime. Fixed.**
   - Code: the driver's own police hear `ped:hitByCar`, and a kill is reported as a crime.
   - Re-check (s8b): B went from 0 to 1–3 stars. mp-test 25 logs 2 stars.
5. **Medium: parked cars were immovable walls. Fixed.**
   - Code: vehicles.js:439 (`netStatic` gives way to our player's car), and `_spotScan` claims touched spot cars in any cell.
   - Re-check (s10b, 3 runs): parked cars pushed 5.2, 9.3 and 9.1 m. B claims each one, and A sees it within 0.3–0.8 m.
6. **Low: a server restart popped street life. Fixed.**
   - Code: `_keepStale`, `_holdRefused`, `_fromStale` and `_staleWatch` in mp-world.
   - Re-check (s5, 3 runs, both orders): everything in view kept on both pages and moving again within about 1 s. 0 duplicates.
7. **Low: down traffic was double the README figure. Fixed.**
   - Code: e rows now carry a time offset instead of a 13-digit time, about 15% less down.
   - Measured: B 17.5–19 KB/s, C 15.5–18 KB/s, bots 13.3 KB/s (was 15.3).
   - Docs: the server/README.md table and the wire notes in docs/MULTIPLAYER.md are updated.
8. **Low: fake crime reports. Fixed.**
   - Code: room.mjs:1343–1359. A `cr` counts only if the receiver owes the sender one (from a `hi` or `kn` within 10 s), and the reported position must be near the sender. The client also ignores a `cr` more than 150 m away.
9. **Low: the What's new tip showed online. Fixed.**
   - Code: mp-session.js:137–138 sets `_newsShown` while online and restores it on quit. Main.js is untouched.
   - Checked: no tip on the 800x450 shots.

The protocol tests gained 4 asserts in server/test.mjs check 13. All 4 fail on the old room.mjs.

## Bugs found by the full mp-test after those fixes

The first full run was 71/75 (16, 17, 18 and 24 failed, plus a page error), so I fixed these too:

- **Puppets lost for good after a quiet-owner hand-over.** The old owner had no D for things it had made itself, and the server counts them as already sent. So once the orphan watch removed them, they never came back.
  - Reproduced with s11 (A stalls 5 s in the pause menu): 28 of 45 were still missing after 19 s.
  - Fix: `_release` keeps the D in `descs` (mp-world.js:1161). Now all 45 come back.
- **A race with acks.** `da` was applied after the `e-` in the same message, so a just-acked thing was taken as unacked and removed.
  - Fix: acks are applied first (mp-session.js:976).
- **Page error at encounters.js:1996.** After a timeout and rejoin, a tourist from a street encounter was handed away while the encounter was still running.
  - Fix: `_systemsLetGo` (mp-world.js:1139) ends that encounter before the tourist becomes a puppet.
- **A parked car spawned inside another car.** `_streamParked` could spawn a car inside one left on a spot. This made duplicates online (mp-test 24) and could also happen in single player.
  - Fix: vehicles.js:882 skips a spot with any car within 4 m.
- **mp-test fixes:**
  - The orphan count is reset when stage 2 starts. The stage-1 checks deliberately hold one page still.
  - Check 26 waits for any arrest or hospital trip to finish and clears the stars before it places the players. The run-over is now a crime, so the driver was being arrested in the middle of the check.
  - Check 26 re-checks the owner inside the clear-out.

## Test results

| Test | Result |
|---|---|
| mp-test, full run | **75/75** (528 s); the runs before it went 71 → 73 → 74, as described above |
| server/test.mjs on the local server | 62/62 |
| server/test.mjs on wrangler dev | 61/61 (the server hasn't changed since) |
| mp-test against wrangler dev, checks 16, 17, 18, 21, 25 | 24/24 |
| smoke | 73/73, 783 draw calls |
| save-test | passed |
| validate-story | 0 problems, 1 warning |
| dry-run --dlc | 51/51 |
| `node --check` on every file I touched | passed |

Screenshots I looked at:
- mp-16 (A and B): the street, name tags, no tip.
- mp-14: 7 others in view, 1,005 draw calls at base and 940 with them in view.
- fix-runover-B and s2-B-drop-6s.

## Left or rough

- **Check 14 (CPU) is noisy on this machine.** It failed in 2 of the 7 full runs, by up to 2.6 ms, which is load and not a change.
- **Flaky stage-1 checks.** One full run had checks 5 (the limo check picked up the bus) and 10 fail once; they did not recur.
- **Not mine, for the lead or MP-CHECK-3:** online, chopshops.js:694 still texts "Jay, it's Gus…" (seen on mp-16). Online the player isn't Jay.

## Files I edited

- Game code: js/crowd.js, js/mp-session.js, js/mp-world.js and js/vehicles/vehicles.js. vehicles.js is a game file; its change is the one-line spot check above.
- Server: server/room.mjs, server/protocol.mjs, server/test.mjs and server/README.md.
- Tests and docs: tools/mp-test.mjs and docs/MULTIPLAYER.md.
