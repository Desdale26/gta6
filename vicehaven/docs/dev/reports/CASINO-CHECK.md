# CASINO-CHECK report: playing the Gilded Gull and the Gilded Cage

**What I tested:** worktree /home/user/gta6-wild/casino/vicehaven, branch wild/casino at 1cb96ad. I changed no game or tool files.

**How:** six headless play scripts (a, b, b2, c, d, e and f.mjs, each with a .log) in /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/CASINO-CHECK/. Screenshots are in /tmp/vicehaven-shots/cc-*.png, and I looked at the contact sheets sheetA1, sheetA2, sheetB-slotcams, sheetB-pause and sheetC1. casino-test passed 46/46 on my run (ct.log).

## Findings (most severe first)

1. **High: killed or arrested mid-grab, Jay can't move afterwards.**
   - Cause: a grab sets `p.frozen = true` (casino-heist.js:1288-1290). The job then fails, but `_cleanup` (526) never clears it, and neither the respawn nor the release on bail does.
   - Evidence:
     - c.log "death mid-grab": back at the hospital with `frozen: true`; holding W for 1.5 s moved him 0 m.
     - e.log "after arrest": the same at the police station.
     - f.log: only the pause menu's "Stuck? Back to the street" frees him (main.js:1628).
   - Risk: in the loud finale every grab is 1.8 s under fire, so this will happen.

2. **Medium: pausing at a table leaves the table screen live over the pause menu.**
   - When it happens: switching tab or app pauses the game (visibilitychange).
   - Cause:
     - `Overlay.hold()` is only called from `Casino.update` (casino.js:1437), which doesn't run while paused.
     - `Overlay._key` (279) still takes every key.
   - Evidence:
     - b.log: Enter, which the pause menu says resumes, dealt a $100 blackjack hand while paused (`delta -100`). Esc then did nothing (a hand in play), and the session stayed open.
     - cc-b-paused-enter_1280.png: the panel covers Progress, Statistics, Stuck?, Save game and Quit to Menu.
   - Also: `resume()` sets `input.enabled = true` while Jay is still seated (main.js:785; b.log "pause+resume seated").

3. **Medium: performance. The 43 casino people are drawn from the street, through the walls, in the main and the shadow pass.**
   - When: they are drawn whenever Jay is within 160 m.
   - perf.mjs, medium preset, v3.2.2 before → this branch after (perf/casino-check.json):

     | spot | peds | crowd triangles, main and shadow | render.gpu (pixel cost) |
     |---|---|---|---|
     | gullstreet | 16 → 60 | 18.9k → 75.5k each | 200.5 → 257.9 ms (+29%) |
     | gullfloor | — | — | 174.6 → 285.7 ms (+64%) |
     | downtown (control) | — | — | 216.7 → 216.9 ms |
     | neonstrand (control) | — | — | 229.2 → 224.3 ms |

   - Simulation at gullstreet is +1.0 ms (crowd 0.3 → 0.8 ms).
   - The builder's own perf JSON shows the same rise (235.8 → 283.9 and 199.9 → 322.5 ms), but render.gpu was left out of the report's table.
   - The gullfloor p95 of 70.5 ms was a single spike: in my d.mjs the wake frame took 17 ms and a 216-frame drive past peaked at 16 ms.

4. **Medium-low: a prep job can't be dropped.**
   - Eyes on the Prize never fails if Jay walks away, and from the code neither does Wheels by car. The pause menu has no Abandon button.
   - Meanwhile story missions and the casino seats are filtered out (casino-heist.js:427).
   - Evidence: c.log "eyes: walk away for good". After 90 s at (300, 0) the job was still running, with `missionItemsAllowed: false`, `seatAllowed: false` and `abandonShown: false`.

5. **Low: roulette streets and six lines are mouse-only.**
   - Cause: `_cursorSpot` (casino-games.js:1092) never returns `st:` or `ln:`.
   - Evidence: b2.log, where the key cursor never reached a street or a six line; c.log, where mouse clicks did place `st:10-11-12` and `ln:10-…-15`.
   - The brief says mouse, keyboard and controller all work.

6. **Low: the Gilded Room rope can be jumped.**
   - Its collider is only 1.0 m high (casino.js:513).
   - Evidence: a.log, a jump from x 1031 landed at (1021.7, 5.15, -2.7) inside the room without access. No one reacted, though the seats in there still refuse him.

7. **Low: the slot camera looks at the back of Jay's head.**
   - The camera (casino-games.js:296-299) is 0.75 m behind the stool and looks at the machine through his head.
   - Evidence: all six bank and side seats in sheetB-slotcams.jpg. The 3D machine is never seen: the panel covers the lower half and his head the rest.

8. **Low: Eyes on the Prize photos taken in a guard's face still count.**
   - Cause: `_snap` marks the target done before the seen check (casino-heist.js:866). Being seen adds only +0.6 suspicion, which wears off at 0.035/s.
   - Evidence: c.log "eyes seen", a photo 2 m in front of the door guard: suspicion 0.58 and the job carried on.

9. **Low: the drill's listeners are never removed.**
   - Each drill adds a window `mouseup` and a `keyup` listener (casino-heist.js:1568-1570), and `_closeGame` (1475) never removes them.

## Checked and fine
- **Walking in and solidity:**
  - Up the steps by keys; the doors open.
  - Solid: slot banks, both table kinds, the bar, the cage, the statue, columns, walls, the staff door and the terrace edges.
- **Bar, cage and host:** all work; the host lets him in at $26,000.
- **Gun:** a drawn gun gets a warning, then the alarm (heat 2, five guards draw).
- **Slots:** spam and Esc during a spin, auto ×10, and broke all behave.
- **Blackjack:** a rigged split and double paid exactly +$400.
- **Forced up:** death refunds the hand, arrest settles the spin, wanted refuses a seat, and Multiplayer ends the session and empties the floor.
- **Controller:** sit, chips, deal, stand and leave all work at blackjack.
- **Heist:** unlock, the lock-up on foot, the board by keys, Inside Man spotted, the Sparrow prep, the hack by keys (4 presses) and the drill by keys (40 s, 2 waves). A new game during the finale's fade and death on the drill leave nothing behind.

## Feel and fun
The games are honest and quick, and the blackjack and roulette screens read well. The heist preps are short and the board is clear. The softlock (1) and the pause problem (2) are the only things a player would really hit.
