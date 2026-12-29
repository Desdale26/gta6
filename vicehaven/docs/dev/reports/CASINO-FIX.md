# CASINO-FIX report: the play-test's and the review's findings on the Gilded Gull and the Gilded Cage

Worktree /home/user/gta6-wild/casino/vicehaven, branch wild/casino, fixes on top of 9499f56. Commits: e25c852, 67aa44d (snapshot, re-checked after the usage-limit stop), 501d936, 9c1f95f, e0b8c59, e29aea4, 79c1f14 (reverted in 44ec902) and this report. I checked every finding in the code before fixing it. All 20 were real; 4 were reported by both (C1=R2, C2=R3, C5=R10, C9=R8).

## Findings
| # | Finding | Result | Where |
|---|---|---|---|
| C1/R2 | Frozen after death or arrest mid-grab | **fixed** | casino-heist.js `_cleanup`: clears the grab and `player.frozen` unless a casino seat holds him. This covers the finale's opening fade too. |
| C2/R3 | Table screen live over the pause menu | **fixed** | `Overlay._key` ignores keys unless the game is playing or in dialog. `casino.onPause`/`onResume` (main.js pause/resume) hide the screen and, after a resume, keep Jay's controls off while he is seated. `Blackjack.stop` now plays the hand out instead of refunding it, so a lost hand can't be taken back. "Get unstuck" leaves the table where he stands (`player:unstuck` → `leave('unstuck')`). |
| C3 | 43 people drawn through the walls (main and shadow pass) | **fixed** | casino.js `_hidePeople` sets `a.occluded` (one new check in crowd.js) for floor people the walls hide: everyone when the camera is outside the hall, except anyone seen through the open front doors. |
| C4 | A prep can't be dropped | **fixed** | The pause menu shows "Abandon job" for heist jobs (main.js → `heist.abandon`). `_walkedAway` fails Eyes, Inside Man and Wheels (car or Sparrow) once Jay is 300 m further away than where the stage began. |
| C5/R10 | Roulette streets and six lines are mouse-only | **fixed** | A cursor row under the numbers: streets on even cx, six lines on odd. Dozens move to cy 6, the outside bets to cy 7. Mouse clicks use the same lattice. |
| C6 | The Gilded Room rope can be jumped | **fixed** | `ropeTop`, a collider from 1.0 to 2.6 m (SOLID and NOFLOOR, so it stops neither bullets nor the camera), toggled with the rope. Also: `Casino.load` now restores `hlAccess` after `heist.load`, and the finale's cleanup keeps it. Before, a job ended by a load dropped Jay's membership, and the taller rope could then shut him inside the room. |
| C7 | The slot camera looks at the back of his head | **fixed** | casino-games.js: the camera is high over his shoulder, looking down at the machine. The reels and topper now sit above the panel, with his head below them. |
| C8 | A photo taken in a guard's face counts | **fixed** | `_snap` marks the target done only when unseen, with a toast. |
| C9/R8 | The drill's window listeners are never removed | **fixed** | `_closeGame` removes the window `mouseup` and capture `keyup` listeners. |
| R1 | A save during a heist loads Jay inside sealed areas | **fixed** | `casino.fixSave(data)` from `missions._saveData`. During a job the save holds the pre-job position, hour, weapons, health and armour, with heat 0 (like a mission's rewind). With no job, the vault level saves to outside the dock, the staff side to just inside the front doors, and the roof on foot to the Strand. |
| R4 | The planning board wakes the casino 221 m away | **fixed** | A menu session no longer counts as awake. `_stepSession` runs before the asleep return. |
| R5 | Vault level not drawn through the open dock | **fixed** | A `byDock` case. Hall and vault visibility are now tracked separately (`_hallOn`/`_vaultOn`). |
| R6 | Death during the lift's fade revives him at 0 health | **fixed** | `_cancelRide` runs on death, arrest and unstick, and the timeout checks for death or arrest. The Eyes throw-out is guarded by `_epoch` and the same checks. |
| R7 | The SOLSTICE sign floats 1.3 m off its hotel | **fixed** | neonstrand.js: `club(885, -74.32)`, place z -72.3. I re-derived the 1.32 m inset with the review's script, and the screenshot shows it flush. |
| R9 | No reaction to a drawn gun during Eyes | **fixed** | `_watchGuns` now steps aside only for the finale (`ownsAlarm()`). |
| R11 | Per-frame allocation | **fixed** | Plain loops (`_leaverAtDoor`, and the loot, Eyes and Wheels stages). `_objective(text, x, z, y)` and `_target()` reuse one mark object. Every prompt action is made once (`_fn('Dock' \| 'Hack' \| 'Gate' \| 'Charge' \| 'Drill' \| 'KO')`, `_koFn`, `_takeFn`, `_snapFn`, `_grabFn`). The objective strings are cached. |

**Left: render.gpu at gullstreet is still above v3.2.2.**
- Draw calls and triangles now match v3.2.2, so the extra cost isn't the people. I checked this in my own measurement (ablate.mjs, render time per frame at gullstreet with readPixels): 270 ms without the people against 273 ms with them, in the second pass.
- What's left is most likely the pixel cost of the big new frontage.
- I tried stopping the indoor people casting shadows (79c1f14). It gave no measurable gain, so I reverted it (44ec902).
- On the floor itself, the city outside the walls is still drawn. Hiding it would need a world-level interior cull, so I've left that structural change out of this fix.

## Tests (final code)
- **casino-test.mjs: 59/59.**
  - It was 46 checks. The 13 new ones cover:
    - death mid-grab
    - pause at a table and Enter
    - a hand forced up mid-play
    - roulette street and six line by keys
    - the slot camera clearing his head (0.52 m)
    - the rope jump
    - vault and job saves
    - a gun during a prep
    - abandon and walk away
    - the board leaving the casino asleep (0 people)
    - people hidden from the street (43/43, 13 drawn on the floor)
    - the drill's listeners (2 added, 2 removed)
    - the vault seen through the open dock
  - A debug run traced the only two times the guards' "put that away" line played: both were the intended gun checks.
- **Other checks:**
  - smoke: all 73 checks passed (787 draw calls)
  - save-test: all passed
  - validate-story: 0 problems (1 warning, which was there before)
  - dry-run --dlc: 51/51
  - node --check on every file I touched
  - mp-test: not run. Its rule covers vehicle, player or MP code, which I didn't touch; casino-test's Multiplayer check passes.

## Perf
perf.mjs, medium preset, v3.2.2 → this branch. Scratch output: CASINO-FIX/perf/casino-fix2.

| spot | frame ms | draw calls | triangles | render.gpu |
|---|---|---|---|---|
| gullstreet | 9.3 → 8.9 | 405 → 399 | 453k → 452k (CASINO-CHECK measured 611k) | 225 → 257 |
| gullfloor | 8.7 → 10.9 | 402 → 428 | 476k → 672k | 184 → 316 |
| neonstrand | 9.2 → 9.9 | 466 → 442 | — | 250 → 243 |
| downtown | 10.3 → 11.3 | 619 → 611 | — | 233 → 238 |

On gullfloor the extra cost is the interior and its people, which is where the feature is in use. A first run had one p95 spike of 78 ms at gullstreet: it was the casino waking on the teleport, and the rerun's p95 was 14 ms.

## Screenshots I looked at
In /tmp/vicehaven-shots and the scratch folder:
- sheet-slotcam1 to 6 (camera options at a gull, tiki and Gilded Room slot)
- sheet-bank (the bank's layout)
- casino-slot-camera
- casino-roulette-street-keys
- casino-finale-dock-open (the inside through the raised door)
- sheet-ct1, sheet-ct2
- sheet-solstice

## Edits outside the casino files
- main.js: the pause and resume hooks, and the abandon branch
- missions.js: one `fixSave` line
- crowd.js: the `occluded` term
- neonstrand.js: the sign and its place
