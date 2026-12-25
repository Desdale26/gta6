# CASINO-BUILD report: the Gilded Gull casino and "The Gilded Cage" heist

Worktree /home/user/gta6-wild/casino/vicehaven, branch wild/casino (from 8b89f01 = v3.2.2).
Commits: 1c5921f (building), 4340bdc (runtime/games/heist), dfd1265 (WIP snapshot, re-checked and kept),
5107d8b, 35b3c78, 6e210dd, da08583 (fixes after play-testing), notes commits, this report.
Review range: `git diff 8b89f01 wild/casino`.

## What I built

**The site** (Isla Paloma, Neon Strand block n_neonstrand_66): the Strand's north-side lots l0, l1 and l4
(three shophouses, x 991..1101, z -47..12) are claimed by `VH.CasinoBuild.plan` before the city is built
and replaced by the Gilded Gull. The SOLSTICE club sign that stood on l1's face at (1040, -47) moved to
(885, -73) with its place entry (neonstrand.js). The heist's lock-up replaces lot n_neonstrand_67_l4 (a
lowrise at the back of the Lantana Avenue car park, x 1171..1224, z 109..139).

**The building** (js/casino-build.js): a raised gaming floor (FY 5.15) over a street-level podium that
holds the vault level; grand steps up from the Strand to sliding front doors (x 1041..1051, z -32); a
service dock door on the west road; a tower with the name; a roof with a helipad and a lift house. Inside
(own merged meshes, drawn only from inside or by the doors): three banks of slots (Gull Rush, Tiki Fortune,
Neon Sevens, 22 cabinets each), two blackjack and two roulette tables, the Gilded Room (high limits:
blackjack $500-$10,000, roulette $100-$5,000, four $50-$500 slots) behind a velvet rope and a host, the
cashier's cage, the Crow's Nest bar, a gull statue, the staff door and corridor, the security office, the
staff lift (vault / floor / roof), and below: lockers, count room, ante-room with a gate, the vault with a
round door, trolleys, gold and deposit boxes. All walls, counters, tables, cabinets and stools are solid
(casino-test checks the podium, hall and vault walls and the doors).

**The casino at work** (js/casino.js, `game.casino`, the 'gildedgull' district System): about 43 people
(gamblers seated at slots and tables, dealers, croupiers, bartender, host, cashier, guards on patrol)
spawned within 160 m, cleared beyond 190 m; doors; spinning roulette wheels with a ball; seats by E;
the table-side screen (Overlay) the games draw on, camera on the table; bar drinks (+health); the host's
rope opens for a man with $25,000; a drawn gun gets one warning, keeping it out or firing sets the alarm
(heat 2, guards draw). No seat while wanted, broke, on a job, in a car or in Multiplayer. Saves lifetime
figures (wagered, paid, per game, biggest win, blackjacks...) shown in the phone item; Street Rep for big
wins (casino.js:979). Multiplayer: the casino is shut, empty, no blips, no seats (no server messages).

**The games** (js/casino-games.js): slots of three 32-stop reels, one line, exact RTP 94.9% computed from
the strips and shown; blackjack six decks, dealer peeks, stands on all 17s, 3:2, double any two (and after
split), split to three hands, split aces one card; roulette single zero with straights, splits, streets,
corners, six lines, dozens, columns, red/black, odd/even, halves on a clickable board, the wheel and ball
spun in 3D (the camera on the wheel, the screen down to a strip), result history. Mouse, keyboard and
controller all drive every button.

**The heist** (js/casino-heist.js, js/data/casino-lines.js): unlocks after a visit and Street Rep 12
(UNLOCK_REP); Dolores Finch (ex-pit boss) texts, her planning board is in the lock-up. Preps: Inside Man
(Brent waits outside the Moonwave, tail him, knock him out unseen: keycard and uniform), Wheels (a Peregrine
from Villa Castellane, or the flying club's Sparrow onto the casino roof), Eyes on the Prize (photograph
the floor's cameras and the staff keypad unseen). Crew: three drivers, hackers and gunmen with skills and
cuts. Quiet: 02:30 in uniform, badge in at the dock, lift, knock out the office guard, a hack minigame
(camera loop 120-230 s by hacker), the gate, the vault, up to 7 grabs, the theft found in the car (heat 2).
Loud: vest and rifle, a charge on the dock door, the hacker opens the gate, a drill minigame on the vault
door with waves of security, four stars out. Take $400k-$2M (loud: dye packs cost a fifth; Dolores 10%,
crew cuts); 2,400 s cooldown; preps redone each go, crew remembered. 14 voiced characters (voice-cast.js
gg_*). Dying, arrest, load, new game or title ends a job and puts everything back.

## Files and hunks changed (vs 8b89f01)
New files (whole file): css/casino.css (696), js/casino-build.js (1162), js/casino.js (1574),
js/casino-games.js (1548), js/casino-heist.js (1727), js/data/casino-lines.js (124), tools/casino-test.mjs
(625), docs/dev/notes/CASINO-BUILD.md, docs/dev/reports/CASINO-BUILD.md.
Shared files:
- index.html: @@ +25 casino.css link; @@ +336..340 five script tags (casino-build, casino, casino-games, data/casino-lines, casino-heist).
- js/main.js: @@ +186 `VH.CasinoBuild.plan(this.layout)`; @@ 408 and 413 pointer-lock keep-free and no-pause while `casino.keepFree()`; @@ +987..988 the pad's Menu calls `casino.escape()` at a table.
- js/achievements.js: @@ +105..115 eleven 'Casino' achievements.
- js/minimap.js: @@ 89 PRIORITY casino/heist; @@ +113..114 legend; @@ +602..634 casino and heist glyphs.
- js/mapview.js: @@ +94..95 TYPES casino and heist.
- js/phone.js: @@ +1204..1207 `casino.phoneItems()` in the Jobs list.
- js/radio-hosts.js: @@ +225..226 casino:jackpot and heist:done to host events.
- js/data/radio-harbor.js, radio-pulse.js, radio-sunset.js: @@ +146/+133/+139 one jackpot and one heist host line each.
- js/data/voice-cast.js: @@ +217..231 PEOPLE gg_*; @@ +243 their GROUP.
- js/districts/neonstrand.js: @@ 860 Solstice club sign moved to (885, -73); @@ 1480 its place entry.
- tools/perf.mjs: @@ +105..106 spots gullstreet and gullfloor; @@ +382 floorY for an upper floor.

## Verified
- tools/casino-test.mjs: 46/46 (run on the final commit; log ct10). Covers the building, doors, solidity, every game
  through E and key presses with exact cash movement, slot RTP 0.9489, blackjack totals, roulette pays, the
  Gilded Room, the bar, the gun alarm, Multiplayer inert, unlock, board, all three preps, quiet finale
  (take $1.81M), loud finale (take $1.31M, less than quiet), achievements, death mid-job, save/load and an
  old save, new game from a seat.
- smoke: all 73 checks passed (draw calls 782). save-test: all save checks passed. dry-run --dlc --once: All clear.
  validate-story: 0 problems (1 old warning). node --check on every touched file.
- Screenshots looked at (scratch shots/): floor, slot, blackjack, roulette board and spin, planning board,
  dock, office, vault, drill.

## Performance (tools/perf.mjs, medium preset, v3.2.2 build vs this branch)
| spot | frame ms before/after | p95 | sim ms | calls | tris k |
|---|---|---|---|---|---|
| gullstreet (outside the doors) | 8.0 / 8.1 | 9.9 / 10.1 | 1.90 / 2.40 | 416 / 425 | 447 / 615 |
| gullfloor (on the gaming floor) | 7.5 / 7.6 | 8.4 / 11.5 | 2.00 / 2.55 | 390 / 421 | 460 / 655 |
| neonstrand (district view) | 8.1 / 7.9 | 10.3 / 9.3 | 2.00 / 2.10 | 441 / 458 | 546 / 551 |
| downtown (ordinary city) | 9.0 / 9.2 | 11.6 / 11.3 | 1.70 / 1.70 | 617 / 626 | 552 / 530 |
Draw calls stay far under 1,000. The 43 people add about 0.5 ms sim near the casino and nothing elsewhere.
The interior adds one material (hallMaterial, a stable customProgramCacheKey), compiled at load
(casino.js:435) so there is no first-entry hitch. The gullfloor p95 rise (11.5) is one run; worth a recheck.

## Rough or left
- The quiet finale's guards are simple patrols (cone and distance), not full stealth AI.
- The Sparrow getaway (roof) is covered by code and the board, not by casino-test (the test uses the car).
- Subtitles in test shots linger because the test advances game time faster than real time.
- The 0.5 ms sim from the floor's people could be cut further by stepping seated gamblers less often.

## Suggested What's new
**The Gilded Gull is open.** A casino on the Neon Strand: walk up the steps onto a real gaming floor with
three slot machines (Gull Rush, Tiki Fortune, Neon Sevens), blackjack (3:2, splits and doubles), single-zero
roulette with a wheel you watch, the Crow's Nest bar and, for high rollers, the Gilded Room. Chips are cash,
and the house edge is honest. Reach Street Rep 12 after a visit and Dolores Finch, the old pit boss, has a
job for you: **The Gilded Cage**. Three prep jobs, a crew of drivers, hackers and gunmen, then the vault:
the quiet way in a stolen uniform, or the loud way with a drill and four stars. Up to $2 million a go.
