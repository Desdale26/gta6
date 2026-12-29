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

## Next
- play2: shoot-through checks with controls, pause menu visibility, city map, perch exploit (Jay on a car roof).
- perf.mjs same spots (oldmarket, downtown_night, downtown; medium, --out scratch); outbreak-perf at 30 and 40.
- builder's outbreak-test once.
