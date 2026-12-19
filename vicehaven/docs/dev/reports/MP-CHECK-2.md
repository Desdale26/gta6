# MP-CHECK-2 report: play-test of stage 2 (shared streets)

My scripts are in `scratchpad/MP-CHECK-2/`: `s1`–`s10` drive two or three browser pages against `server/local.mjs` (TEST=1); `t1` is a protocol bot test; `sp`/`sp2` are single-player baselines. Screenshots are in `shots/`.

## High
**1. When the second player runs someone over, the car drives straight through them (s7, s8).**
- What I did: A stood a person in a lane, and B drove at them with W held, at about 21 m/s, three times.
- What B saw: every time, the person was still standing after they had passed the rear bumper (3.5 m behind it). They dropped dead behind the car 0.4–0.5 s later.
- What A saw: the death came one tick after B's puppet car reached the person.
- In single player (sp2) the person dies at the bumper and is thrown ahead of the car. Shot `s7-B.png` shows the person upright between the camera and the car at 92 km/h.
- Why it matters: the later joiner owns no cells while the two are together, so every run-over B does looks like this. This is the "walk through things" complaint.
- Cause: crowd.js:823 skips `_carCheck` for puppets, and only the owner's physics knocks the person down.

**2. After a rejoin, the street round the rejoiner is wiped (t1, s3).**
- Why: a rejoin by token after the server saw the close has `conn.x === null` until its first P. room.mjs:1463 then sets `pc = -1`, and :1481 sends `['x', nid]` for every entity that `snapshot()` (:572) has just listed.
- t1 shows this deterministically: `snap.ents` listed 5 entities, and the first `s` carried `x` for all 5.
- In the browser (s3), C dropped and rejoined while A, the owner, was offline. C had 0 of 46 puppets for 7 s, while B still showed all 46.
- The client makes it worse: `_own('x')` (mp-world.js:803) removes the object without `_forget`. Records that arrive before the next `_watch` are pushed into the removed object (mp-world.js:826).

## Medium
**3. When the owner's Wi-Fi drops, the street freezes, then empties (s2 drop).**
- B saw all 40 moving puppets frozen for 5 s (people mid-stride, cars stopped dead in the lane).
- At 6 s the orphan watchdog removed 42 of the 47.
- When A's cells reached B (about 6.5 s), 35 of the 40 I tracked never came back.
- The likely race:
  - `_watch` removes with `_removeNow` (mp-world.js:1355) but forgets the entry only on its next pass.
  - A `+` in between makes `_take` (mp-world.js:894) adopt the removed object.
  - `fill` (mp-world.js:688) then sends `gx`, and the server deletes the thing for everyone.
- Suggestion: hand an owner's cells on after about 2 s without records, keeping its place.

**4. Run-overs by a non-owner are no crime for anyone.**
- `ped:hitByCar` and `agent:died` run on the owner's game with `source` = the puppet car (crowd.js:905). police.js:333–340 want `driver 'player'` / `source 'player'`.
- `cr` is only sent after a forwarded `hi` kill (mp-world.js:1072).
- In s8, after 5 kills, both games' police were at 0. That result is weak on its own; the code path above is the evidence.

**5. Parked cars become walls for a player whose cells someone else owns (s10).**
- Setup: A owns B's cells from about 150 m away (the hysteresis keeps them).
- B's copies there are `netStatic` (mp-world.js:1314), but A's game has no copy of them (it keeps only its nearest 18, within 105 m).
- B rammed two of them at 12 m/s: B's car went from 11.8 to 0 m/s in 0.2 s and its health fell from 1000 to 797. The parked car moved 0.00 m, and nothing was claimed.

## Low
6. **A server restart makes things pop (s5).** B's 3 people in view were removed and rebuilt as new objects. A kept its own.
7. **Down bytes are about double what server/README.md:140 says.**
   - The README says 6–9 KB/s down for the player next to the owner.
   - With 3 pages a cell apart and 5 bots (8 players) in a quiet street (s9), B and C took 17–22 KB/s down, which is the design's worst case with no firefight in it. A sent 8–13 KB/s up.
8. **`cr` is unchecked.**
   - room.mjs `victimEvent` (:1345) relays any sender's `cr` to any player, 5 a second. The receiver calls `police.crime` at the position given (mp-world.js:1054).
   - So one line typed in the console can give a friend stars.
9. **At 800x450 the "New in Vicehaven 3.0.1" tip shows online** (`s2-B-drop-6s.png`). It covers the radar and talks about story jobs. This is the lead's `_newsTip`.

## Checked and fine
- **Same street on both pages:** in s1 (40 s), nothing networked was missing on either page. The only local-only things were the 8 spot parked cars. The street is sparse there, but single player is just as sparse (sp).
- **A tab closed mid-play (s2 close):** B owned all 25 cells within 1 s and nothing in view went.
- **After a drop or a restart:** no duplicates, nobody owned anything twice, and no puppet was more than 3 m off.
- **8 players:** 0 orphans. Simulation cost per frame was 1.56 ms for the owner and 0.9–1.04 ms for the others.
- **Single player:** smoke 73/73 (800 calls), save-test passed.

The builder already listed as not built: the world clock for the club and fair, ambient.js strollers, and handing brainless player-owned people on.

I edited only my notes and this report.
