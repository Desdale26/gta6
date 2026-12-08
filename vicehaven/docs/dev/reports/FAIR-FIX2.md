# FAIR-FIX2 report

All 10 FAIR-REVIEW findings checked: 9 real, 1 partly real (F4). All are fixed and re-run with real keys. This run I also did the regression checks, fixed what they turned up, and fixed the world reviewer's two Arcade Row items. Scripts and shots: scratchpad/FAIR-FIX2/.

## Findings
- **F1 [medium] Skyhook V view inside the seat ring: fixed.**
  - carnival-rides.js ~1123: the camera now sits out in front, to one side, looking back.
  - Measured 10.3 m from Jay on the climb, top and fall (was 2.09 m).
- **F2 [medium] Dodgems cars pile on Jay: fixed** (carnival-rides.js).
  - Also a bug: round.t never advanced, so each driver kept one target all 90 s.
  - Now at most 2 chasers. A car leaves Jay 3-5.5 s after a bump, and the cooldown is 1.5 s. Bonus 80 − 4 per hit taken.
  - The reviewer's bot steered the wrong way; I fixed my copy of it.
  - Good bot: 30-42 bumps, hit 29-40, 18-25 tickets. Careful: hit 7-16, bonus 16-52. Old code: hit 88.
- **F3 [medium] Prize Shack money farm: fixed** (carnival-shack.js).
  - Voucher and armour are now one a day (1,440 s of play), saved as 'daily'. Old saves load.
  - The list shows 'Tomorrow'. A second buy gives a caption and costs nothing.
  - Real keys: it holds through save/load and resets after 24 minutes.
- **F4 [medium] Lighthouse Stack too harsh: partly real, fixed** (carnival-arcade.js ~1664).
  - The bot's steady lateness is one a person would correct, but the window really was too tight.
  - Perfect window 0.05 s (as Crab Conga), slower swing, regrow 12, run bonus capped.
  - Reviewer's arcade.mjs, real keys: frame-perfect 27-33 tickets (was 24-25). 33 ms late: 8-15 tickets (was 1-3). Random: 1.
- **F5 [low] Racer save loads Jay on top: fixed.** carnival.js ~1239: a cabinet saves its stand, so Jay loads on the floor at 865, 0.15, 91.95.
- **F6 [low] Invisible wall under the low Riptide track: fixed** (neonstrand.js ~571).
  - Low sections are solid behind yellow rails.
  - From 1.95 to 3.2 m only the track and train are solid, so Jay walks under.
  - solidity 904,112,920,130 and 908,148,944,172: 0/0.
- **F7 [low] 'Camera: Far' toast on rides: fixed.** hud.js ~596 (one line): no toast during a fair session. Rides caption 'View: from your seat / from outside'.
- **F8 [low] Counter title over the neon, cube shelves: fixed.**
  - Lower camera; the title reads 'the Prize Counter'; the shelves hold plush.
  - Fits at 800x450 (shots at 800, 1280 and 1920 looked at).
- **F9 [low] 'Three balls' sign: fixed.** Sign and bark now say fifteen (carnival-games.js ~1439).
- **F10 [low] Text slips (all 4 real): fixed.**
  - 'Buy an ice cream'.
  - 'The Golden Grabber: 0 teddies'.
  - 'Hook-a-Duck'.
  - A 0-point go shows 'best 0 points'.

## This run
- **800x450 (shots looked at):**
  - The dodgems card title wrapped, so the bonus is now its own row.
  - A caption hidden under the card now drops to the foot of the screen while a card is up (carnival.css ~175).
  - Shack captions shortened to one line.
- **Invisible boxes (world reviewer):** the 12 regulars' boxes stayed solid while the fair slept and nobody was drawn.
  - They are now off until the figures are drawn (carnival-arcade.js ~4971, ~5019, ~5052).
  - solidity 855,75,875,118: 0/0 (was 6).
  - Jay still stops at the regulars in the hall.
- **'Arcade Row' spot (849,102) (world reviewer):** it was behind FAIR-FIX1's partition, in the shut stock room, and unused.
  - Moved to 862.5, 89 (neonstrand.js ~1475).
  - A real-key walk from the middle door takes 3.8 s.
- **Draw calls, medium:** doors 568-580, inside 594-620, counter 619, station and queue up to 964, midway up to 925.

## Tests
- node --check: all 8 touched files.
- Smoke: 73/73 (919 calls).
- save-test: all passed.
- validate-story: 0 problems.
- dry-run --dlc: 51/51 runs passed (45 jobs).

## Left
- Stack is still the hardest cabinet for someone always 133 ms late (1 ticket).
- North of the coaster, facing west, reads 1,020-1,047 calls. It read the same before F6. The city view causes it, not the fair.
