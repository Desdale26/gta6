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
