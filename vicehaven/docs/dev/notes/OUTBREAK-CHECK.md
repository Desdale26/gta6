# OUTBREAK-CHECK notes (play-tester, read-only)

Worktree /home/user/gta6-wild/outbreak/vicehaven, branch wild/outbreak, build under test c84dee6.
Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/OUTBREAK-CHECK/ (lib.mjs bot, play1.mjs, play2.mjs, logs, shots/)
Run: cd scratch && SHOTS_DIR=$PWD/shots timeout 1800 /home/user/gta6-wild/vb nice -n -10 node playN.mjs > playN.log

## Done
- Step 0: read COMMON.md, WILD.md, BUILD report, outbreak.js/arena/ui, main.js/missions/ui diffs.
- play1 (done): Title→Arcade→Play by clicks; escape attempts (sprint-jumps at 9 fence spots) all held; honest bot game
  w1 81s, w2 141s, w3 269s, died w4 393s (bot ran out of ammo, knife); no stuck Hungry; game over, initials typed by keyboard
  (AB1 ok), Esc on game-over does nothing (by design), Play again, pause→Quit, story save byte-identical, Continue ok
  (money 7777, hour 17.24, clock on, nothing hidden or off).

## Candidate findings (to confirm)
- Bullets stop at the chain-link fences and gates: their colliders carry CAMERA, and combat.trace uses SHOTS|CAMERA
  (combat.js:1432; outbreak-arena.js:427 fence flags, :572 gate). play1: shambler outside south fence at 11 m took 0 damage.
- Arcade achievements count in story 100% completion (achievements.js:456 counts every LIST entry but 'hundred').

- play2 (done): bullets at the chain-link confirmed stopped (rays end 5 m, at the fence; control inside dies; through a
  barricade window dies; climbing one hit). Pause in Outbreak shows Resume, City map, Photo mode, Settings, Statistics,
  Stuck?, Quit (story-only ones hidden). No reachable perch in sector A (only a tree crown at 2.59 m).
- play3 (done): story (5 jobs, $12,345, rifle, heat 3) → Quit → Arcade: clean (no heat, units, HUD wanted/money); Statistics
  in Outbreak reads "Story jobs 0 / 31" (start() wipes missions.completed); Continue restores 5 jobs, money, rifle.
  4 runners + brute at wave 7 kill a still Jay (100+100) in 5.8 s (balance, not a bug). ALL GATES OPEN + Jay at Clocktower
  Cross: wave 1 never ended in 150 s, 3 Hungry stood together at the N gate (-242.3, -193.5), minimap shows them.
  Cause (code): arena.route() targets gate node + 2.5*lane (x) / 1.75*lane (z) but piecesAt slack is 1.5 m, so a Hungry
  whose target lies >1.5 m short of the gate line reaches it and never enters the next piece (outbreak-arena.js:1024-1027,
  piecesAt :957, route :975).

- play4 (done): gate stall reproduced. Every gate open, 7 shamblers lanes -1..1, Jay 25 m past the gate, 30 s:
  N gate from the west lane -1 frozen at (-242.3,-193.9) target (-242.5,-193.8); from the east lane +1 frozen (-237.3,-190.1);
  S gate from the west lane -1 frozen (-242.7,-97.6). W (avenue) gate: none. Natural waves, all open, Jay at Lamplight
  Corner: wave 1 still '1 left' after 326 s, the last one frozen at (-242,-97.5) lane -0.77. Shot shots/c4-gate-stall.

## Next
- perf (running): perf.mjs oldmarket,downtown_night,downtown medium; perf2.mjs fight with bodies at cap and at 40.
- then: builder's outbreak-test once; smoke? (read-only: not needed, builder ran it); report + JSON.
- play2: shoot-through checks with controls, pause menu visibility, city map, perch exploit (Jay on a car roof).
- perf.mjs same spots (oldmarket, downtown_night, downtown; medium, --out scratch); outbreak-perf at 30 and 40.
- builder's outbreak-test once.
