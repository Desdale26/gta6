# CASINO-BUILD notes (running log)

Worktree /home/user/gta6-wild/casino/vicehaven, branch wild/casino (from 8b89f01).
Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/CASINO-BUILD/
Browser: ALWAYS `/home/user/gta6-wild/vb <cmd>`. Boot takes ~15 s.

## Site (decided)
Neon Strand block n_neonstrand_66, its north strip on the Strand: lots l0 (shophouse 4.4 m,
x 991..1024), l1 (shophouse 7.8 m, x 1024..1059) and l4 (shophouse 11.2 m, x 1059..1101),
all z -47..11. Site = x 991..1101, z -47..12 (the Strand's south pavement is z -51..-47,
the road on the west x ~980 is Bayfront? and the Castellane Palace forecourt (l5) is east).
The SOLSTICE night club blade sign stood on l1's face (1040, -47): moved.
Story place neon_strand (1070, -48) is a pavement/street point: unaffected.

## Design
- Gaming floor raised (first floor, FY = KERB + 5); the "vault level below" is the street-level
  podium under it (no underground: Isla Paloma is x > seawallX, ground < -1.4 reads as the sea).
- Grand steps from the Strand up to the doors; service door/loading dock on the west road.
- Interior is its own merged meshes (world.materials.prop / emissiveScreen with the same flags
  as the chunk 'interior'/'screen' surfaces: no new shader programs), visible only near/inside.

## Files (planned)
- js/casino-build.js   plan (claims the lots), the building + interior + colliders
- js/casino.js         VH.Casino world system: interior visibility, doors, people, prompts, blips,
                       stats, save, MP inert
- js/casino-games.js   slots x3, blackjack, roulette (rules, UI overlay, input)
- js/casino-heist.js   the heist: board, preps, crew, finale (quiet/loud), escape, payout, cooldown
- js/data/casino-lines.js  crew and staff lines
- css/casino.css
- tools/casino-test.mjs

## Done
- Step 1 (commit 1c5921f): js/casino-build.js (plan + building + interior + lock-up), main.js plan line,
  index.html tag, neonstrand.js Solstice moved to (885,-73) (club sign + places extra).
- Step 2 WIP (commit 4340bdc): js/casino.js (system as the 'gildedgull' district System; game.casino),
  js/casino-games.js (Slot/Blackjack/Roulette), js/casino-heist.js, js/data/casino-lines.js, css/casino.css;
  shared edits: main.js (lockchange keepFree, pause chain casino.escape), achievements.js (11 entries,
  'Casino' category), minimap.js (casino/heist glyphs, legend, priority), mapview.js (TYPES), phone.js
  (casino.phoneItems), voice-cast.js (PEOPLE gg_*, a GROUP).

## Map of key coordinates (PLAN in casino-build.js)
B x1000..1092 z-32..8; FY 5.15 (floor), SLAB 4.75, CEIL 11.65, ROOF 12.65. Doors x1041..1051 at z-32.
Stairs x1046 z-47..-37 w20. Dock door x1000 z-20..-14. Lift call points: vault (1088.7,2.4,y0.15),
floor (1088.7,2.6,y5.15), roof (1083.4,4.6,y12.65). Vault door (1072,-15) r1.6. Lock-up x1203..1221 z113..135.

## Test notes
- VH.game.advance does NOT run the scheduler: interaction prompts need g.scheduler.update(dt) in tests.
- Slot seats can be taken by NPC gamblers (s.taken='npc'): pick a free one in tests.
- Browser lock waits can be 15+ min: use timeout 3000 and run in the background.

- Resume (after the usage limit): snapshot dfd1265 re-checked (compact roulette strip, loot frames solid,
  patrol/guard moves, radio jackpot/heist lines, perf spots gullstreet/gullfloor) and kept.
- Fixes after resuming: heistAct cooldown 0 (a real-time cooldown ate alternate presses); _canStart refuses
  while a job runs; roulette wheel raised onto the rail with an open bowl (the rail's top hid the pockets);
  board subtitles above the board (css); Inside Man got a 'go' stage (Brent waits outside the Moonwave on
  his phone until Jay is within 40 m: from the lock-up he was 196 m away and the 90 m "lost" check failed
  the job at once); casino.ride() has a token so a reset during the 650 ms fade can't teleport/unfreeze late.
- casino-test.mjs: finale start and lift rides await their real-time setTimeouts (async evaluate); the
  Eyes prep waits for an unwatched moment before each photo.

- More fixes: Casino.reset()/Heist.reset() clear the figures and the board (new game, title; a continue
  loads after, like chopshops' _fresh); the finale's heat floor stops once Jay is in the getaway (loud runs
  could never lose the police, so never finish); test's loud setup picks Juno (8 s gate).
- casino-test.mjs 46/46 (ct9.log). validate-story: 0 problems (1 old warning).

- Final checks: perf before/after done (scratch/perf/casino-build.md), save-test all passed, dry-run --dlc --once All clear.

- smoke 73/73 (782 calls), casino-test 46/46 on the final test (ct10.log). Report written: docs/dev/reports/CASINO-BUILD.md.

## Next
Nothing: CASINO-BUILD finished; over to CASINO-CHECK / CASINO-REVIEW.
