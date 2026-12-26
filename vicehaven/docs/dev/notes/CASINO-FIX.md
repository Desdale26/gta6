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

- C9/R8 drill listeners: _closeGame removes G.up (mouseup) and this._keyUp (keyup, capture).
- C6 rope: ropeTop collider y+1.0..2.6 (SOLID|NOFLOOR, no shots/camera), toggled with ropeCol.
- R11 allocations: casino.js _leaverAtDoor loop; heist loot/eyes/wheels stages plain loops, _objective(text,x,z,y)
  + _target() reuse one mark object, prompt actions cached (_fn('Dock'|'Hack'|'Gate'|'Charge'|'Drill'|'KO'),
  _koFn/_takeFn/_snapFn/_grabFn), objective strings cached (bagText, aimText).
- R9: _watchGuns skips only for heist.ownsAlarm() (the finale); Eyes already fails on C.alarm.
- Inside Man: _walkedAway on 'go'/'take' too.
- R7: SOLSTICE club(885, -74.32) on the hotel's set-back front; place z -72.3.

- Extra (found while fixing): Casino.load restores hlAccess after heist.load (a job ended by the load ran
  _resetParts and dropped it); the finale's _cleanup keeps hlAccess (taller rope could trap him in the room).
- casino-test.mjs: new CASINO-FIX block (death mid-grab, pause at table + Enter, forced up mid-hand, roulette
  street/line by keys, slot camera miss distance, rope jump, saves vault/job, gun in prep, abandon/walk away,
  board asleep, people hidden from street) + drill listener count + vault seen through dock.

- C7 slot camera: shot (side 0.25, back 0.8, FY+2.7) → machine (FY+0.3), fov 50 (slotcam.mjs sheets 1-6).
- Tried noShadow for indoor people (79c1f14): no measurable GPU gain → reverted (44ec902).
- Tests: casino-test 59/59, smoke 73/73, save-test ok, validate-story 0 problems, dry-run --dlc 51/51; perf casino-fix2.

## Next
Done: report docs/dev/reports/CASINO-FIX.md.
