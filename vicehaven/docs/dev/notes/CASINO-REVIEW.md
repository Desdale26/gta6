# CASINO-REVIEW notes

Code review (read-only, no browser) of `git diff 8b89f01 wild/casino` (CASINO-BUILD, final 1cb96ad).

## Progress
- Started. Read COMMON.md, WILD.md. No prior notes.
- Layout checked in node (no browser): scratch CASINO-REVIEW/layout.cjs, plan2.cjs. Casino claims n_neonstrand_66_l0/l1/l4;
  lock-up sits inside PARKING lot n_neonstrand_67_l4 (not claimed; no store/spray/gun/chop takes it). Solstice moved onto
  hotel n_neonstrand_62_l16 south face (z -73).
- Read: shared-file diffs, casino.js whole, casino-heist.js 1-610, 902-1727.

## Findings so far (candidates)
1. Save during heist finale keeps pos (missions._saveData) but heist/casino state rewinds: load -> Jay in vault level/office with
   dock, gate, staff door, lift all locked (casino-heist.js:1693 serialize, casino.js:1518 load, missions.js:3564). Escape only via
   pause > unstick (main.js:260).
2. Death during a loot grab leaves player.frozen = true (casino-heist.js:1289; _cleanup 526 never unfreezes; respawn doesn't either).
3. Pause while seated (tab hidden -> main.js:505 pause): Casino.update not run when paused (main.js:912/1768), so ui.hold never
   hides the overlay; z 28 > .screen 20; its capture keydown listener swallows pause-menu keys; Esc gets up from table. resume()
   sets input.enabled=true while seated.
4. Drill listeners (window mouseup, keyup capture) never removed (casino-heist.js:1570-1574; _closeGame 1475).
5. _moveParts allocates a closure per frame (people.some) - minor.
- Read rest: casino-heist.js preps 606-900, finale 1103-1412; casino-games.js slots/bj/roulette; lines; radio; css z-index.
- More candidates:
6. Board at the lock-up (221 m from casino centre 1046,-12) opens a menu session -> awake = ... || !!session (casino.js:1384)
   -> _spawnPeople (43 agents) on every board open, cleared on close.
7. Dock interior (vault group) not drawn from outside with the dock door open (show logic casino.js:1391-1396).
8. ride() timeout (casino.js:1065) teleports after death -> state 'ground' at 0 health (player.js:173).
9. Solstice sign at z -73 on hotel 62_l16 whose wall is at z -74.32 (inset.s 1.325, scratch inset.cjs): floats 1.3 m.
10. Eyes prep: _watchGuns returns while heist busy (casino.js:1268) -> guns on the floor ignored during casing.
11. Roulette streets/six lines mouse-only (_cursorSpot never yields st:/ln:).
12. BJ stop() refunds a hand already decided (leave('moved') after pause>Get unstuck while seated).
- Next: write report + JSON, commit.
- Report written: docs/dev/reports/CASINO-REVIEW.md (+ .json). 11 findings: 1 high, 3 medium, 7 low. Committed.

## Next
Nothing: CASINO-REVIEW finished; over to CASINO-FIX.
