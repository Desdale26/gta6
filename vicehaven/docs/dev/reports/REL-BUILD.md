# REL-BUILD: v3.3.0, the Wild Side update

**Status:** released in the main tree on branch claude/eloquent-feynman-lfd2mh. Nothing is pushed.
- **Commits:** f28ea86 (prep: version, What's new, notice, About, README), then the release commit (dist with the server, the headless TARGET switch, perf, contact sheets, notes, this report).
- **Notes:** docs/dev/notes/REL-BUILD.md.

## What changed
- **js/core.js:24-26:** `VERSION '3.3.0'` and `UPDATE_NAME 'Wild Side update'`. BUILD_NAME stays "Ten and Two", as in every 3.x release.
- **js/main.js:29:** `NEWS_KEY 'vicehaven.seen.news-v3.3.0'`. The `_newsTip` one-time notice (~1464) now summarises the update: swimming, boats and races, the Gilded Gull, Torque Monkeys, Cloudbreak, the Gravity Yard, street score, rampages, shooting riders off bikes, and Outbreak under Arcade.
- **js/ui.js What's new (~1230):** a new lead and 13 items: Swimming, Boats, The Gilded Gull, The Gilded Cage, Torque Monkeys, Your own lock-up, Wingsuit, Jetpack, Outbreak, Street score, The Gravity Yard, Rampages and Bikes have teeth.
  - The old top section is now "Also new in v3.2: the Freefall update", the same move v3.2.0 made. Its lead mentions 3.2.1 and 3.2.2, and their four items carry "v3.2.2:" and "v3.2.1:" labels. Everything older is unchanged.
  - Every text follows what shipped after the FIX and merge reports, checked against the code: the Halberd and Salts turf (not the Kings), the bridges' raised span, and "stop in the ring to start". Also the patrol shooting at you and "swim up and F takes it", the finish ring that must be flown through, and the Hungry dragging you off car roofs. Also the street score's cash purse ("bail out at speed and it is gone") and Arcade achievements left out of 100%.
  - Numbers checked in the code:
    - Gilded Room: Street Rep 8 or $25,000. Heist: Street Rep 12 plus a visit; $400k-$2M after cuts.
    - Lock-up: $40,000, with Dee's delivery at $500. Tuning: 12 rims, 6 horns, Street Rep discounts of up to 30% (10% at levels 6, 17 and 31).
    - Wingsuit: $6,500. Roof lifts: $40. Ride up: $300 to 950 m.
    - Outbreak: up to x8; G or T brings the next wave.
    - Gravity Yard: 15k, 40k and 80k points.
    - Rampages: 12; all twelve pay +$25,000.
    - Bikes: about 10 pistol rounds set one alight, and 12 wreck it (measured 12 here).
- **About paragraph (ui.js:1211):** adds eight boats, swimming, two Torque Monkeys shops and a lock-up, the Gilded Gull and its heist, the Gravity Yard, the street score, 12 rampages, four boat races, Cloudbreak with the wingsuit and six courses, the jetpack and Outbreak. The achievement count is computed: 128.
- **README.md:**
  - Top bullets: the vehicle line now reads "28 road vehicles, five motorbikes and eight boats", and there is a new "New in v3.3" bullet. The old "New in v3.2.2" is now "v3.2.2".
  - Controls: new key tables for the wingsuit and jetpack and for swimming and boats, and lines for Torque Monkeys, the Gilded Gull and Outbreak. The "Stuck?" line is corrected, because Jay swims now.
  - What's in the city: seven new paragraphs (bikes, water, Torque Monkeys, the casino, air, stunts, Outbreak). Achievements now say 128, with Arcade outside 100%.
  - Known limitations: removed "no swimming or boats".
  - Single-file size: 3 MB is now 11 MB. The 3 MB was already wrong at v3.2.2.
  - Checklist: the title-screen line is rewritten, the bay line is rewritten, and there are 13 new items.
- **tools/headless.mjs:** `TARGET=dist` now boots dist/vicehaven.html, as smoke and save-test already do. This let every team test run on the finished file.

## Bundle
- **Command:** `node vicehaven/tools/bundle.mjs --server wss://vicehaven-online.bigdgames.workers.dev`
- **Result:** 214 scripts, 23 stylesheets, 11.34 MB, with the server address in the file.

## Tests on dist/vicehaven.html
- **smoke:** 73/73 (778 draw calls)
- **save-test:** all passed
- **para-test:** 100/100
- **Team tests:**
  - boats 31/31, casino 59/59, sky 60/60, outbreak 43/43, stunts 45/45, bikeshot 42/42
  - tune 42/43, then 43/43 on the one rerun. The miss: a Street Rep level-up from 5 to 6 in the middle of the purchase switched on the level 6 Torque Monkeys discount for the last two parts (tyres $4,500, suspension $2,880). The test expects list price; the game was right.
- **mp-test** `--file dist/vicehaven.html --only 3,5,16,35`: 49/50. The only failure is case 2, which fails by design with the server built in. No rerun was needed.
- **Run on src (these tools have no dist mode):** voice-test 93 passed, 0 failed; dry-run --dlc 51/51 runs (45 jobs).
- **validate-story:** 0 problems, 1 warning (the old one).
- **Logs:** scratchpad REL-BUILD/logs/.

## Contact sheets (real keys, dist, 1280x720)
Files: docs/dev/reports/v330-contact-1.png and v330-contact-2.png, each 2400x1932 with 11 labelled tiles. I looked at every picture. Scripts: scratchpad REL-BUILD/contact*.mjs.

**v330-contact-1.png**
1. The title screen reads "v3.3 · Wild Side update".
2. What's new, top section.
3. What's new further down: Wingsuit and Jetpack.
4. The one-time notice, 20 s into play.
5. Swimming: only his head shows above the water at this distance.
6. A Riptide jet ski at 70 km/h, with spray and wake.
7. The Gilded Gull floor at 21:00, with 43 people, tables and chandeliers.
8. The Gilded Cage board, opened with E.
9. The Torque Monkeys menu, with rims tried on.
10. The tuned Vireo at night: GT wing, flames livery and purple neon.
11. The wingsuit at 163 km/h.

**v330-contact-2.png**
12. The canopy opened out of the wingsuit.
13. The jetpack over Grand Avenue.
14. On the Gravity Yard loop.
15. The meter showing "LOOP THE LOOP +2,500 x3".
16. The Cut! Print! rampage card, 0/15 with 1:58 left.
17. Outbreak wave 1, with Hungry at the fence.
18. A pillion shot off the back while the rider rides on.
19. A Kestrel rider shot off, tumbling, with blood.
20. The bike on its side and the rider on the road.
21. A Roadhog going up after 12 pistol rounds.
22. Its charred wreck, still burning.

**How the pictures were made:** the camera angles in tiles 19-22 are free stills. In the bike shots the aim is pointed by code, as bikeshot-test does; the fire key is real.

**What looks wrong or odd:**
- These are headless artefacts, not bugs:
  - Toasts and banners linger and show stale values, because their timers run in real time while the game is frozen.
  - The FPS readout shows 0-3.
  - The subtitles and the intro card stay up.
  - The "Rampage failed: test" card in tile 18 comes from my script.
- The title card still advertises "PLUS A NEW STORY: Chasing the Firecrest", as it has since v3.0. No release changed it. The lead may want a Wild Side card there.
- **Small real leftover:** the police DISPATCH radio card (dialogue.radio) survives quitting to the title and shows over Outbreak (tile 17). hud.clearTransient doesn't clear it, and it fades on its own timer. Low priority.
- An altimeter showed in a first jetpack picture. I checked it: that was the panel fading out after the canopy landing, and it hides correctly (scratch dbg-jet3).

## Perf: medium preset, dist against the v3.2.2 bundle
Each cell is frame ms / draw calls, v3.2.2 → v3.3.0.

| spot | run 1 (v3.2.2 first) | run 2 (v3.3.0 first) | wild-fix.md, v3.2.2 → src |
|---|---|---|---|
| downtown | 13.2/626 → 15.1/615 | 10.5/614 → 14.8/608 | 12.7/628 → 12.3/615 |
| drive | 9.5/493 → 11.3/492 | 9.4/489 → 10.0/495 | 9.2/497 → 8.6/488 |
| onfoot | 14.4/608 → 14.9/631 | 12.3/604 → 12.4/603 | 13.7/671 → 13.1/680 |
| stuntpark | 13.1/529 → 14.1/535 | 11.6/528 → 11.7/537 | 11.9/532 → 10.8/550 |

- **Downtown tiebreak** (3.2.2, dist, src, 3.2.2, dist): 13.3, 13.7, 13.0, 12.7 and 12.2 ms, with 607-627 calls. On the same machine within minutes, the gap is noise. The one steady difference is simulation time, about +0.2-0.3 ms (53 systems against 44), as WILD-FIX found.
- **Draw calls:** equal within traffic noise, and the worst is 631, far under 1,000.
- **Files:** docs/dev/perf/rel-3.3.0{,-rev,-downtown}.{md,json}.

## Left for the lead
- Push.
- Optionally, the title card and the DISPATCH card noted above.
