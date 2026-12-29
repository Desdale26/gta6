# SKY-REVIEW notes (code review of wild/sky, 8b89f01..44475a0; read-only, no browser)

Started Dec 29. Reviewing SKY-BUILD diff.

## Progress
- [ ] player.js  - [ ] wingsuit.js  - [ ] jetpack.js  - [ ] skysports.js  - [ ] challenges.js
- [ ] skydive/humanoid/camera/hud/input/settings  - [ ] mp-session/mp-puppets  - [ ] misc wiring

## Findings (candidate)
- Reviewed: player.js diff, wingsuit.js, jetpack.js, skysports.js (all), challenges.js diff, sky-courses.js, mp-session/mp-puppets diffs,
  input/settings/hud/camera/humanoid/skydive/police/radio diffs, server/room.mjs P[16] range (-1e6..1e6 OK; speed free 140 OK).
- Candidates so far:
  1. Online: shop mesh hidden (skysports.js update show=!online) but its physics boxes stay -> invisible solid counter/shelves/stands/crates/bench/sign posts in Hangar 2 online. Also blips (shop, lifts) and lift prompts still online.
  2. Roof lift (_ride) and $300 drop (_dropRide) teleport during a story mission / taxi / odd-job shift / encounter; fasttravel.js:568 refuses these (BUSY).
  3. _dropRide setTimeout has no state guard (_ride has one) and keeps a lit jetpack -> skydive with jet flames/roar/police crime.
  4. Retry from results card while crash ragdoll tumbles -> stale _ragdoll (canStart allows knocked; place() no _clearRagdoll) -> next crash snaps to old site.
  5. _oneHand -> combat._preDriveby left set -> next vehicle exit reselects rifle.
  6. $250 rig not saved.  7. Longest-fall stat from jetpack; flights++ per spread.
- Rejected after checking: legSplay (used), MP speed/range (ok), bindings merge (ok), newGame/continue resets (ok), auto-opener online (vy -18.57 < -18 fires), ledge grab in flare (too niche), pause audio (ctx suspended).
- DONE Dec 29: report docs/dev/reports/SKY-REVIEW.md + SKY-REVIEW.json.
