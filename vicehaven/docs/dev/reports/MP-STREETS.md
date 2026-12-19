# MP-STREETS report: stage 2, shared streets

**Built**
- **Server** (`server/room.mjs`, `protocol.mjs`):
  - the stage-2 seams are filled: `ownershipPass` (5 × 5 cover, nearest awake player, ties by join order, keep until someone is 2 cells nearer, hidden tabs own nothing), `_giveCell`, `_giveEntity`, `_heldBy`, `takeEntityDescriptors`, `takeEntities`, `removeEntities`, `leftOwnership`, `ownerEvent` (hi/kn/jk/rd) and `victimEvent` (cr, new `ry`);
  - rejoin `snap.ents`, entity→vehicle conversion, relay by 5 × 5 cells in `_send`, and entity paths in `_claim`;
- **Client** (`js/mp-world.js`, new, about 1,250 lines; VH.MPWorld = mp.world):
  - spawning only in owned cells; focus, distance and view shared between players; Medium densities online;
  - streaming at the design's rates; `AgentPuppet`;
  - hand-over in place; removal as a request (the thing is let go to the street);
  - hits, shoves and blasts handled by the owner; touched parked cars claimed; car-jacks; lifts (passenger, bike pillion);
  - the orphan watchdog; reconciling by nid after a drop.
- **Tests:** `server/test.mjs` check 13 (9 asserts); `tools/mp-test.mjs` checks 16–26.
- **Docs:** a "Shared streets" section in docs/MULTIPLAYER.md (with where it differs from MP_DESIGN); notes in server/README.md.

**Stage-1 bugs found and fixed**
- Bikes are `kind 'car'` with `isBike`, so their lean, wheelie and fall were never sent.
- `MPNet` dropped inbox messages when a page was busy. It now applies them, because a lost `e+` left street life that nobody streamed.
- Puppet cars used the newer record's speed. A car that stopped dead never knocked anyone down on its way there.

**Verified**
- **server/test.mjs:** 59/59 local, 58/58 against `npx wrangler dev`.
- **mp-test against wrangler dev:** `--only 16,17,18,21,25` passed 24/24.
- **Final full mp-test: 74/75.** Every stage-2 check passed:
  - **16:** the same nids within 90 m on both pages (20 walkers, 7 cars), none out of place, none doubled.
  - **17–19:** a forwarded bullet killed a walker; a knock-down showed on B within 0.3 s; a shot car was a wreck on both; a shoved parked car was claimed and sat in the same place on both.
  - **20–21:** after a hand-over B owned its whole view and nothing popped; arriving together gave 14 walkers against a target of 14, no cell owned twice.
  - **22–23:** a lift as a bike pillion (the passenger's horn did nothing, F out); the map moved no cells, a hidden tab gave its cells up in 0.3 s.
  - **24:** 0 orphans; A up 6.7 KB/s, B down 9.8 KB/s; a reconnect doubled nothing.
  - **25–26:** a run-over and an F car-jack; the owner's clear-out lost nothing in the other player's view, and its 11 cars drove on as traffic.
- **The one failure, check 14:** in full runs page A is busy for 12–23 s after the server-restart check and is timed out. Run alone, 14 passed: 877 draw calls with 7 others in view on Medium. Its CPU figure there was +1.8 ms (noisy) against a 1.5 ms target.
- **Single player:** smoke 73/73 (772 calls), save-test passed, validate-story 0 problems, `dry-run --dlc` 51/51, `node --check` on every touched file.
- **Screenshots looked at:** mp-16-street-A/B, mp-22-pillion-A.

**Left or rough**
- **Not built:**
  - player-owned people with no brain are not handed to their cell owner after 20 s;
  - the club and fair are not driven by the world clock;
  - ambient.js strollers stay local.
- **Parked cars can differ:** untouched spot copies are each game's nearest 18, so near the 100 m edge one screen can show a parked car where another shows none.
- **One car puppet after a reconnect:** it was 17 m off for a moment.
- **Not measured:**
  - the worst-case three-player line-up in the budget;
  - a passenger's camera in an aircraft.
- **Stage 2 makes Low pages heavier:** online they carry Medium street density (design §7.4). On this machine that makes the full mp-test more prone to busy-page timeouts (checks 11b and 14).

**Edits outside my own files** (all guarded; single player unchanged):
- **crowd.js:** the puppet hooks in `knock` and `damage`, `onSpawn`, `distFn`/`seenFn`/`focusFn`, the puppet step.
- **traffic.js:** `distFn`/`seenFn`/`focusFn`.
- **vehicles.js:** `onSpawn`; `_playerControls`/`_playerExtras` skipped for a passenger; `exitVehicle` hands a passenger to `exitPassenger`; `netStatic` cars kinematic.
- **police.js:** a patrol car in traffic counts as a witness.
- **fleet.js:** bus-stop queues filled only by the cell's owner.
- **bikes.js:** `mpPillion`.
- **Passenger guards:** chopshops, sprayshops, oddjobs, activities (stunt jumps, taxi), rep.js (miles), dailies.js (km), gateway.js (lap clock).
- **index.html:** the script tag.
