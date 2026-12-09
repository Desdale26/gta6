# FINAL-FIX-PLAY report

All 8 FINAL-PLAY findings were real and are fixed. I also found two other problems: an arrest-retry bug, which is fixed, and a save-test failure caused by my own hud.js edit, which I reverted. Log: docs/dev/notes/FINAL-FIX-PLAY.md. Scripts and shots: scratchpad/FINAL-FIX-PLAY/.

## Findings
- **F0 (high), fixed.** minimap.js:1756 now returns while the full map is open. It used to call the removed `_drawFull`. Pressing M no longer throws.
- **F4 (medium), fixed.** carnival.js `_poll` (:455) drops play-key presses queued during a go. The results card (:927, `_closeCard` :1012) holds Jay and ignores E, Space and C for 0.5 s.
  - t4.mjs, with real key events at four stalls: each go is charged once, the card stays 7 s, and a new E or Space closes it without starting a new go.
- **F1 (medium), fixed.** menus.css :118 and :139 add rules for short windows.
  - The base `.title-left` (:70) is now auto-width, uses safe centring and scrolls vertically if it has to.
  - Reason: my first version clipped the logo to 'VICEHAVEI' at 1366x620.
  - t1/t1c, 16 cases (8 sizes at text 1 and 1.5): nothing is cut off and nothing scrolls sideways.
  - At 800x450 with Continue showing: Quit is at 365–395 px and the footer at 424 px. 1280x720 is unchanged.
- **F7 (medium), fixed.**
  - Cause: the Drifter spawned facing into the yard. The hunters arrived at up to 30 m/s, and a ram at about 10 m/s threw the Drifter from 85 to 118 km/h into traffic.
  - dlc-act1a.js:75 turns the Drifter to face out of the gate.
  - dlc-act1a.js:42/167: `gsEasy` gives the two hunters `hunt {start 4, ram 7, back 1.8}`.
  - missions.js:431: HuntDriver takes these options. `_capClosing` (:584) also slows their approach while they are still following the lanes. The options survive a checkpoint retry. Defaults are unchanged and documented in mission-format.md.
  - Before: 0 of 12 runs reached the truck stop (the reviewer's 5 and my 7 on the old build).
  - After, the reviewer's driver: 2 of 5 reached. The other runs ended in its own crashes; the hunters did 0–53 damage per run.
  - After, a slow newcomer with traffic: 3 of 5 reached. The hunters still closed to 2–8 m and shoved it 3–14 times.
  - Assisted full run: 'JOB COMPLETE / LOT 17 / +$1,500'. It was assisted three ways:
    - the Drifter took 4% damage;
    - the police were cleared after 60 s;
    - a taxi took it back to the storage gate.
- **F2 (low), fixed by layout only.** `_newsTip` is untouched.
  - hud.css:1759: the notification stack is no longer clipped and draws above the radar.
  - t2: all 9 lines are readable at 800x450 (before, cut off at 144 px) and at 1280x720 with 150% text.
- **F3 (low), fixed.** bikes.js:661 now counts a wheelie above 60% of each bike's own wheelie angle.
  - t3, Space held for 6 s: the Roadhog and Mud Pup count 5.9 s (before, 1.7 and 2.2), with the toast and the trophy.
  - The other three bikes are unchanged. Short taps never count.
- **F5 (low), fixed.** palomacove.js:734 and :806: 'Hire a kayak $6' charges $6 and narrates the trip, like Willow Lake's boats. 'Not enough cash' appears when you can't pay.
- **F6 (low), fixed.** main.js:413 gives a knock-out reason for each of 10 causes. All 10 checked in t56.

## Found while testing
- **Arrest retry, fixed.** Pressing E within 2.3 s of an arrest put Jay back in his car. Then the arrest moved him to the precinct while the job kept running.
  - missions.js:3169: `tryRetry` now waits for the arrest to finish.
  - t8: pressing E at 850 ms and at 3550 ms both return Jay to the checkpoint in the Drifter.
- **My hud.js edit, reverted.** It kept the newest notification card. On Continue, Gus's text then pushed out the 'left off' note, and save-test failed.
  - hud.js is back to the original (the lead committed my version in 2abc938). F2 still holds with the CSS alone.

## Checks
- `node --check`: all 8 files OK.
- validate-story: 0 problems.
- `dry-run --dlc`: 51/51 passed.
- save-test: all passed.
- smoke: 73/73 on the final state.

## Edits outside my files
- main.js:413
- minimap.js:1756
