# CASINO-FIX notes (running log)

Worktree /home/user/gta6-wild/casino/vicehaven, branch wild/casino. Base for fixes: 9499f56.
Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/CASINO-FIX/
Browser: ALWAYS `/home/user/gta6-wild/vb <cmd>`.

Findings: CASINO-CHECK (9) + CASINO-REVIEW (11), overlapping: frozen grab (C1=R2), pause at table (C2=R3),
roulette st/ln (C5=R10), drill listeners (C9=R8).

## Done (commits e25c852 + WIP 67aa44d, re-checked after the usage-limit stop: sound)
- C1/R2 frozen after grab: casino-heist.js _cleanup clears j.data.grab and player.frozen (unless a casino seat holds it).
- C2/R3 pause at table: Overlay._key ignores keys unless game.state playing/dialog; casino.onPause/onResume
  (main.js pause/resume) hold the screen and keep input off while seated; Blackjack.stop plays the hand out
  (no refund of a decided hand); player:unstuck → leave('unstuck') without snapping back to the stool.
- R1 saves: casino.fixSave(data) from missions._saveData: during a job, heist._preSave (pos, hour, heat 0,
  weapons, health, armour, car) like a mission rewind; otherwise vault level → dock apron, staff side → inside
  the front doors, roof on foot → the Strand.
- C3 perf: casino.js _hidePeople sets a.occluded (crowd.js visible check) for floor people the walls hide.
- R4 board: awake ignores menu sessions; _stepSession runs before the awake return.
- R5 dock: byDock shows the vault level through the open roller door (_hallOn/_vaultOn split).
- R6 lift/Eyes fades: _cancelRide on died/arrested/unstuck + dead check; Eyes throw-out guarded by _epoch.
- C4 preps: pause menu "Abandon job" (main.js abandonChallenge → heist.abandon); _walkedAway fails Wheels
  (car, Sparrow) and Eyes after 300 m beyond the stage's start distance.
- C5/R10 roulette: cursor row cy 5 = streets (even cx) / six lines (odd cx); dozens cy 6, outside cy 7; mouse
  clicks use the same lattice.
- C8 Eyes: a seen photo doesn't count.

## Next
C6 rope height, C7 slot camera, C9/R8 drill listeners, R7 SOLSTICE sign, R9 Eyes gun, R11 allocations,
Inside Man walk-away?, then tests (casino-test, smoke, save-test, validate-story, dry-run), perf, report.
