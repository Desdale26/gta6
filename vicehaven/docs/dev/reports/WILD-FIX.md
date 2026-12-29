# WILD-FIX report: the WILD-CHECK and WILD-REVIEW findings, fixed

**Status:** all 13 findings (WILD-CHECK F1-F9, WILD-REVIEW WR-1 to WR-4) were real, and all are fixed. F1 and WR-1 are the same bug. The downtown +1.7 ms from WILD-MERGE is not real: it doesn't show up in a profile or a full perf run. Every test passes on the fixed tree. The fixes are in commit bf64443; the report, notes and perf files are in the commit after it. Nothing is pushed. VH.VERSION, What's new, the one-time notice and the README bullets are left to the lead.

## Findings
| # | Verdict | Fix (file:line) |
|---|---|---|
| F1 / WR-1 (medium): the new jobs start on top of each other | **fixed** | There is now one shared check, `VH.util.jayBusy(g, own)` (core.js:311-334). It knows about missions, challenges, the heist, rampages, Gravity Yard runs, boat races, shifts, fares, hold-ups, chop and plane jobs, and any encounter Jay has joined. These all use it: rampages.js:190-193, stuntpark.js:759, marinas.js:653 and :897, challenges.js:262 (refuses with a toast), casino-heist.js:417 (refuses; its prompt filter now also hides challenge markers, :451), skysports.js:524-527 (lifts and courses), encounters.js:829, fasttravel.js:570 (the shuttle had the same gap). |
| F2 (medium): the meter and the encounter card share `.vh-street` | **fixed** | The meter's class is now `vh-sscore` (streetscore.js:84, all of css/stunts.css). It keeps the hiding it used to get by accident (cutscene, photo mode, map, phone, shop; stunts.css:28-35). It also moves down while an encounter card is up (stunts.css:161-164). The encounter card is left-aligned again and stays at 99 px. |
| F3 (medium): the Harbour Patrol shoots its own boat | **fixed** | The stand-in shooter carries `fromVehicle` (marinas.js:517), and `npcFire` leaves that boat out of the trace (combat.js:2050-2052). On an open boat (any boat except the patrol boat's cabin), 60% of shots are now aimed at Jay at the helm, and a hit wounds him (combat.js:2022-2029, :2076). |
| F4 (low): heist board focus goes out of sight at 960 | **fixed** | `_hilite` scrolls the board to keep the focused card in view (casino-heist.js:350-362). |
| F5 (low): at 960 the meter covers the rampage counter | **fixed** | With a rampage card up, the meter now sits at `max(46%, 21.5rem)`, below the card's foot (stunts.css:161-164). |
| F6 (low): the rampage card covers the checklist | **fixed** | While the rampage card is up, the checklist steps aside, as it does for a challenge (stunts.css:167-170). |
| F7 (low): the tuning menu opens mid-job | **fixed** | `_fits` refuses during any job, and refuses a job's car (tuneshops.js:666-671). Lock-up deliveries use the same check (garage.js:402). |
| F8 (low): cards and toasts carry across the title screen | **fixed** | `toTitle` now clears them (main.js:542-544). It calls the new hud.js `clearTransient` (:828-838) and achievements.js `clearToasts` (:272-276), and hides the intro card. The first district after a start no longer shows a banner. At 960 the intro card stays clear of the radar and the place name (style.css:483-496). |
| F9 (low): the casino roof has no way down | **fixed** | Without a keycard, the lift point on the roof becomes "Fire stairs down to the street". It fades and puts Jay on the street where a save on the roof already puts him (casino.js:743, :1112-1120, :1130). The staff lift still needs the keycard. |
| WR-2 (low): story progress counts in Outbreak | **fixed** | While Outbreak runs, nothing goes to the story: rep.js `_live`/`add` (:299, :239), dailies.js `_live` (:397), and achievements.js `unlock` (story ids only) and `_bump` (:206, :219). Arcade trophies still unlock. |
| WR-3 (low): the lock-up tows back sunk, baled and job cars | **fixed** | `_towHome` now skips a baled car (the crusher sets `baled`, ironside.js:1387) and a sunk or underwater car. It also skips job and story cars, using the same list as `_watchInside` plus the running job's cars (garage.js:357-391). |
| WR-4 (low, performance): `_swimPose` allocates every frame | **fixed** | It now uses module-level scratch objects and a stroke function that writes into them; nothing is allocated per call (humanoid.js:1006-1103). |

## How I checked
Headless runs through `vb`, with real keys where a player would press them. Scripts are in scratch WILD-FIX/.
- **f1.mjs, 10/10:**
  - During the Wheels prep, none of these start: the Lights Out skull, Courier Rush on E (no prompt), wing_bridge (toast), the Lagoon Sprint ring, the Torque Monkeys menu, the shuttle.
  - During a rampage, the heist prep and challenges are refused, and no street encounter starts.
  - During a Gravity Yard run, no street encounter starts.
  - Control: in free roam a mugging and Courier Rush still start.
- **f2.mjs, 7/7, at 1280 and 960:**
  - Rampage card against the checklist: the checklist's opacity is 0.
  - Meter against the rampage card: card y 195-314, meter y 323-365 at 960.
  - Meter against the encounter card: card y 99-187, left-aligned, one `.vh-street`.
  - Board: ArrowDown ×6 and back up, and the focus stays inside y 167-464 (scrollTop 0 → 94 → 0).
- **f3.mjs, 9/9:**
  - Patrol at three stars for 60 s (old run in brackets):
    | Jay | patrol rounds into its own boat | Jay hit |
    |---|---|---|
    | jet ski | 0 (was 52/52) | 10× |
    | launch | 0 (was 49/49) | 11× |
    | swimming | 0 (was 43/43) | 16× |

    The patrol boat stays at 1000.
  - Roof → street at 100 health.
  - The lock-up tows: sunk 0, underwater 0, baled 0, job car 0, ordinary car 1.
  - Story → Outbreak: none of the story's cards or banners follow; no district banner.
  - In Outbreak, headshots, pickups, Rep and hustles stay the same, and ob_brute still unlocks.
  - Outbreak → title → new game: no cards carried over. Story counting works again.
- **f4.mjs:** the intro card at 960 in Outbreak and the story.
- **Screenshots I looked at** (scratch WILD-FIX/shots):
  - wf-f1-heist-tune, wf-f1-rampage
  - wf-f5-splat_960, wf-f2-both_1280, wf-f4-board-down_960, wf-f6-rampage_960
  - wf-f8-ob_960 (before the style.css change) and wf-intro-outbreak_960 (after it). I tightened the place line's letter-spacing after that shot and did not take a new one.
  - wf-f9-roof, wf-f9-street

## Full checks (bf64443)
- **Browser tests:**
  - smoke 73/73 (780 draw calls)
  - save-test: all passed
  - team tests: stunts 45/45, outbreak 43/43, boats 31/31, casino 59/59, tune 43/43, sky 60/60, bikeshot 42/42
  - para-test 100/100
  - voice-test 93/0
  - mp-test --only 3,5,16,35: 50/50
  - dry-run --dlc: 51/51
- **validate-story:** 0 problems, 1 warning (the same one as before).
- **node --check:** every file I touched.

## Performance against v3.2.2
- **Profile at Downtown** (`perf.mjs --profile downtown`, order v3.2.2, now, v3.2.2, now):
  - frame ms: 11.8 / 11.8 → 12.3 / 10.7
  - draw calls: 623 / 613 → 602 / 623
  - render.matrix: equal
  - The CPU profiles have the same top functions in the same shares (three.js matrix updates and draw submission), and no WILD code in the top 30.
- **Sim:** about +0.1 to 0.3 ms, from more cars (80 → 100: the moored boats) and peds. The timers step in 0.05 ms, so this is close to their resolution.
- **Full run, 20 spots** (docs/dev/perf/wild-fix.md):
  - downtown 12.7 → 12.3, drive 9.2 → 8.6, onfoot 13.7 → 13.1 ms
  - worst view 680 draw calls (onfoot); every view stays under 1,000
  - The only real extra cost is the casino floor in use: sim +0.8 ms, +196k triangles.

## Left / rough
- The rampage skulls still draw during a job. They just don't trigger.
- The jetpack can still be lit during a heist prep. Nobody reported it, so I left it.
- Live Multiplayer and a real GPU were not tested.

## Files
- **js:** core.js, rampages.js, districts/stuntpark.js, districts/ironside.js, marinas.js, skysports.js, casino-heist.js, casino.js, challenges.js, encounters.js, fasttravel.js, tuneshops.js, garage.js, combat.js, hud.js, achievements.js, main.js, rep.js, dailies.js, humanoid.js, streetscore.js
- **css:** stunts.css, style.css
- **docs:** docs/dev/notes/WILD-FIX.md, docs/dev/perf/wild-fix.{md,json}, this report

Shared files (main.js, achievements.js) got small, local edits.
