# OUTBREAK-BUILD notes (running log)

Worktree /home/user/gta6-wild/outbreak/vicehaven, branch wild/outbreak (from 8b89f01 = v3.2.2).
Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/OUTBREAK-BUILD/

## Step 0 (start, Dec 26): fresh start, nothing on the branch yet
- Read COMMON.md, WILD.md. Baseline perf running: label outbreak-before (oldmarket, downtown_night, downtown; medium).

## Design (decided)
- Mode object like Multiplayer: `game.outbreak = new VH.Outbreak(game)` (js/outbreak.js), inert until Title -> Arcade -> Outbreak.
- Infected = crowd agents (crowd.js instanced renderer: 0 extra draw calls) with an OutbreakBrain; look via palette
  (pale skin) + iStyle.w = "infected" flag in the crowd shader (torn clothes showing skin, grime, blood).
- Shamble/lurch poses: Humanoid.animate option `infected` (_infectedPose), passed from crowd._animate (an.infected).
- Arena: Old Market streets at night (loop of avenues x -288/-192, streets z -192/-96), fences only in the mode
  (colliders with flags toggled 0 outside the mode, like terminal.js/carnival.js do).

## Step 1 (resume, Dec 29): snapshot re-checked, wired in, playable end to end
- Snapshot sound: node --check passes; fixed FENCE_TOP (missing static), HungryBrain.hostile, deathTick double count,
  weather updated twice, input.held misuse; agents of other systems inside the fence hidden (a.hidden) and restored.
- New: js/outbreak-ui.js (Arcade screen, HUD, banners, pops, game over + initials), css/outbreak.css.
- Wiring: index.html (css + 3 scripts after mp-session.js), main.js (construct; actions.arcade; unstick; player:died;
  _autoSave refuses; clockRunning; _startPlaying; pause/quit; F = noCars; P = noPhone; T = callWave; toggleDaytime;
  blips() early return with outbreak's own; deathTick instead of hospital; activities/club off; outbreak.update after
  systems in both loops), missions.js (refreshMarkers/start/update/save/autoSave refuse in Outbreak), ui.js (Arcade
  title button, ui.saveBtn), combat.js (_drop: a.noLoot), achievements.js (8 'Arcade' ones after 'hundred'),
  minimap.js (glyphs obHungry/obGate/obBuy/obCrate + PRIORITY), mapview.js (TYPES), crowd.js (rot shader, blood toned down).
- Arena fixes: wall-buy boards were turned 90 degrees (orientedBox: hx across, hz along at atan2(ux,uz)); board drawn
  unlit (glow builder); prompts at the board / frame (0.25 m out) so they are in front of Jay; pistol ammo wall-buy;
  crate spot A moved to z -142 (was on the Wasp's board).
- Balance: shambler hp 60+16(n-1), speed 1.0+0.06n (cap 2.4); brute 700+140n; pistol 90 rounds; ammo drop 6% (+10% low).
- tools/outbreak-test.mjs: 35 checks, 34/35 then 35/35 after the test's own fixes (aim from the camera position;
  interaction cooldowns are real time).
- Next: perf after (perf.mjs + a 30-Hungry spot), smoke, save-test, validate/dry-run not needed (no places/missions data).
