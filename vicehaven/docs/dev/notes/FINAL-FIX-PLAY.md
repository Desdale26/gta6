# FINAL-FIX-PLAY notes (running log) — fixer for the 8 FINAL-PLAY findings
# (F0 M map _drawFull, F4 carnival key queue, F1 title 800x450, F7 d01 chase, F2 news notice vs minimap,
#  F3 Roadhog/Mud Pup wheelie, F5 kayak hire, F6 knock-out reason)

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/FINAL-FIX-PLAY/
Review: docs/dev/reports/FINAL-PLAY.md, notes/FINAL-PLAY.md (reviewer scripts in scratchpad/FINAL-PLAY/: lib.mjs, env.mjs, p*.mjs).
Report -> docs/dev/reports/FINAL-FIX-PLAY.md (and returned).
Other agent at the same time: FINAL-FIX-WORLD (owns district/world/vehicle-shadow/landmark files WORLD-FIX touched:
oldpaloma, coralmarina, sunreel, outskirts, carmodels, vehicles.js, dlc.js places, dlc-act3b...). palomacove.js is NOT one of theirs.
Do not edit core.js VERSION, ui.js _buildWhatsNew, main.js NEWS_KEY/_newsTip, README top.

## Session 1 (Dec 9) — HEAD c588e34
- [x] read COMMON, FINAL, FINAL-PLAY report + notes, FINAL-FIX-WORLD notes
- [x] F0 minimap.js update (~:1755): `if (this._fullOpen) return;` (was this._drawFull(), gone since fcf1e7a moved the map to
  mapview.js; mapview.frame draws via updateFull from main.js _mapFrame/_drawGameplay). Doc comment updated.
- [x] F4 carnival.js: Session._poll discards the queued presses of every ACTIONS key (read as held edges there; called in _begin x2
  and every _run frame, before def.update -> nothing stale at _release). Results card now holds Jay (frozen+keepPresses,
  interaction off; card {t, held, armed}); first 0.5 s drops interact/jump/crouch; then E / Space / A / C-B / a fresh move key
  (armed once move keys are up: dodgems' held W doesn't close it) / Esc / 7 s / death close it. _closeCard frees Jay unless a
  session or a scene (g.frozenControls) has him, discards interact/jump/crouch. _begin closes a lingering card first.
  t4.mjs (frozen clock, DOM keys): crab/shoot/dash/hoopla: 1 session, charged once ($3/$1), card stays (7 s with no keys),
  fresh E/Space close it with no new go, no money, no hop; held W keeps it, fresh W closes; Esc closes, no pause.
- [~] F1 menus.css: @media (max-height: 640px) and (max-height: 520px) title rules after .title-footer (safe center,
  overflow-y auto, smaller logo / DLC block / buttons, footer room). To measure at 800x450 (+ Continue) and 1280x720.
