# OUTBREAK-CHECK report

I tested build c84dee6 on wild/outbreak and changed no game or tool files. I found four real problems. The worst (high) is that once a street gate is open, Hungry can freeze beside it for good, so the wave never ends. Everything else held up: the start and quit cycle, saves, performance and the looks. The builder's outbreak-test still passes 35/35.

Scripts, logs and screenshots are in /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/OUTBREAK-CHECK/ (play1-8.mjs, perf2.mjs, *.log, shots/). The running log is docs/dev/notes/OUTBREAK-CHECK.md.

## Findings

**1. High: Hungry freeze at an open street gate, so the wave never ends.**
- **What happened:**
  - play3: all gates open, Jay at Clocktower Cross. After 150 s wave 1 still showed "3 left". The three stood together at the north gate, (-242.3, -193.5), and the minimap showed them there (shots/c3-allopen).
  - play4: seven shamblers on lanes -1 to 1, Jay standing 25 m past the gate, 30 s each time:
    - north gate from the west: lane -1 stopped at (-242.3, -193.9);
    - north gate from the east: lane +1 stopped at (-237.3, -190.1);
    - south gate: lane -1 stopped at (-242.7, -97.6).
  - A natural game with every gate open: wave 1 still showed "1 left" after 326 s, frozen at (-242, -97.5) on lane -0.77.
  - play8: the lane -1 shambler stood at (-242.4..-242.7, -193.5..-193.9) from 20 s to 90 s, while the lane 0.2 one reached Jay at 45 s. It only moved again when Jay walked back to the gate (shots/c8-frozen-at-gate).
- **Cause:** `route()` (outbreak-arena.js:1026-1028) aims at the gate node moved by `2.5 * lane`. Its target can sit up to 2.5 m short of the gate line, but `piecesAt(..., 1.5)` (:984, :956) only counts a Hungry as in the next piece within 1.5 m of the line. So it reaches its target, never counts as through, and keeps aiming at the same spot. The 30 s unstick at outbreak.js:961 only covers approach mode, not chase.

**2. Medium: bullets stop at the see-through chain-link fences and the gates.**
- **What happened:** play2: a shambler outside the south fence took 0 damage. All ray ends were at z -85.12, the fence line. A control at the same range inside the fence died, and so did one behind a barricade window. play8: four shots, all ending at (-282.3, -85.12), shambler at full health.
- **Cause:** the fence and gate colliders carry CAMERA (outbreak-arena.js:427, :571), and combat.js:1432 traces bullets against SHOTS|CAMERA. The barricade's own collider lets bullets through, which makes the fences look like a mistake. Players will shoot the Hungry they can see walking up outside and see their shots spark off the wire.

**3. Low: Pause → Statistics in Outbreak shows the story's numbers wiped.**
- **What happened:** play3: the story save had 5 story jobs, $12,345 and a rifle. In Outbreak, Statistics read "Story jobs 0 / 31". `start()` empties missions.completed (outbreak.js:460), and Statistics is not one of the story-only (sp-only) buttons hidden in the mode (ui.js:296).
- **Why it matters:** players may think their save is gone. It isn't: Continue brings back 5 jobs, the money and the rifle.

**4. Low: the eight Arcade achievements count towards the story's 100%.**
- **What happened:** achievements.js:456 counts every achievement except 'hundred' (88 of them, weight 18 of 137).
- **Why it matters:** a player at 100% drops to about 98.8% and needs wave 10 and 50,000 in Outbreak to get back. That clashes with the mode being kept "apart from the story".

## What I checked that held up
- **Getting in by clicks:** Title → Arcade → Play, then Back, and Esc on the Arcade screen.
- **Escaping:** sprint-jumps at nine fence and corner spots all failed.
- **Standing out of reach:** there is no spot to stand on that the Hungry can't reach; the only high surface in sector A is a 2.59 m tree crown.
- **Mashing keys:** 18 actions mashed in the break left no car, no phone and no daytime.
- **Pause and game over:**
  - pausing during OVERRUN still leads to the game-over screen;
  - Esc on the game-over screen does nothing (by design);
  - initials typed on the real keyboard work (ab1 → AB1).
- **Play again:** works, including after dying mid-roulette (the crate is shut again).
- **Changing quality mid-wave:** switching to Low lowers the cap from 30 to 22, with no new spawns until they are under it.
- **Coming from a busy story:** 5 jobs done, heat 3, then Quit → Arcade:
  - inside Outbreak there were no police, no wanted or money HUD, and no traffic moving;
  - the story save stayed byte-identical;
  - Continue brought everything back.
- **Waves:** an honest bot game (it buys guns and armour, repairs, and calls waves with G) reached wave 4 in 6:33.
  - Wave 1 took 70 s, wave 2 60 s, wave 3 128 s.
  - No Hungry got stuck with only sector A open.
  - Four runners and a brute kill a Jay who stands still with full health and armour in 5.8 s (fair).
- **Looks:** the four kinds look right close up (shots/c5-four-kinds, c5-coming).

## Perf
- **perf.mjs, medium:**

  | Spot | ms / draw calls | Builder's figures |
  |---|---|---|
  | oldmarket | 12.4 / 660 | 11.6 / 660 |
  | downtown_night | 12.4 / 638 | 10.4 / 630 |
  | downtown | 10.6 / 628 | 11.9 / 625 |

  The differences are noise.
- **My fight run (perf2.mjs, medium):**

  | View | ms / draw calls |
  |---|---|
  | Story, Market Cross | 11.7 / 640 |
  | Mode, 0 Hungry | 9.6 / 554 |
  | Wave 8, shooting, 30 Hungry | 8.1 / 476 |
  | 40 Hungry chasing, shooting | 9.8 / 480 (p95 22.6) |

  The mode is cheaper than the story view.

## Verdict on fun
It is polished and complete: the menus, the HUD, the banners, the game-over table, and the wall-buy, repair and gate loop. Finding 1 badly hurts the gates, though, and they are the mode's progression. Finding 2 makes the fences feel wrong. Wave 1 is slow: 70 s for 11 shamblers.
