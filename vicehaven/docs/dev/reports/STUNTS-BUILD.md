# STUNTS-BUILD report (worktree /home/user/gta6-wild/stunts/vicehaven, branch wild/stunts)

Resumed from the WIP snapshot (ae10e2c). The snapshot compiled (node --check on every file) and booted with no errors; it held the street score, the stunt physics and their hooks. I then built the park, the rampages, the wiring and the test. Commits on wild/stunts: 9a591c2 (the park), f5515e1 (rampages, wiring, test), then the funbox and camera commit, the solidity fixes and this report.

## What I built
- **Street score** (js/streetscore.js, VH.StreetScore, WORLD_SYSTEMS, saveKey `streetScore`). While Jay drives, drifts, near misses, oncoming lanes, air, barrel rolls and flips, two wheels, wheelies and stoppies, the loop, wall rides and vert air chain into a combo with a multiplier up to x10. A HUD meter (css/stunts.css) shows it. With nothing going for 2.6 s the combo banks: $1 per 40 points (capped at $2,500), Rep (now rate-limited: rep.js `LIMITS.streetScore`) and personal bests. A crash loses it. Gameplay → Street score turns it off. It doesn't run during jobs or challenges.
- **Stunt physics** (js/stuntphys.js). Only Jay's car, through 5 hooks in vehicle.js:
  - Air control: A/D roll, W/S pitch. A key held for more than 0.35 s at the lip is ignored until it's let go, so flat out off a ramp flies straight.
  - Crash landings: past about 65° from upright the car tumbles back onto its wheels.
  - Two wheels.
  - Riding curved surfaces in their own coordinates: the loop, the half-pipe (pops over the lip, capped to a few metres, and drops back in) and the Wall of Death (a rim keeps the car under it).
  - The whole car is drawn turned when it's far off level.
  - A side-on camera round the loop (camera.js hook).
- **The Gravity Yard** (js/districts/stuntpark.js, district system `game.gravityYard`, saveKey `gravityYard`). It's on Gateway Park block f_gateway_24, Freight Road (-1294..-1057, -863..-667), which was 7 lots of `trade` arch units (data/districts.js cell → `plot: 'gravity_yard'`, plus a landmark entry). It has:
  - the start arch and gate, the office with a bests board (E), a container stand with steps, floodlight masts, tyre walls
  - the kicker row: Starter, Side ramp (two wheels), the Twister, the Table
  - the 13 m loop on a gantry
  - a 58 m half-pipe with decks and stairs
  - the Wall of Death
  - the Colossus: a 10.4 m kicker, an 18 m gap and a 100 m landing
  - a funbox and a scrap-car jump
  - a stunt car, a sports car and a dirt bike waiting there
  - The two-minute run: drive through the arch. Every banked combo counts, even with the meter off. Bronze 15k / silver 40k / gold 80k pay $500 / $1,500 / $4,000 once; later medal runs pay $150, and a new best adds $250. The run is offline only.
  - Map glyph `stuntpark` (in rampages.js), a minimap painter, places.
- **Rampages** (js/rampages.js, WORLD_SYSTEMS, saveKey `rampages`). There are 12 hidden red skulls on Lantern Kings and Saltmarsh Salts turf (6 each), in three kinds:
  - kill N with a lent weapon (pistol, SMG, shotgun, rifle, bat, molotov, minigun)
  - run N over (a car waits if Jay is on foot)
  - wreck N gang cars that hunt him
  - Each has a timer card, music and a count. A win pays $2,000-3,500, Rep 150 and an achievement; all 12 pay +$25,000. Fail conditions: time runs out, Jay dies or is arrested, he leaves the turf (260 m), or a job starts. A failed skull comes back after 60 s.
  - The lent gun: `combat.loan` holds Jay's kit, and combat.serialize saves that instead (a one-line hook). Afterwards `combat.load(loan)` restores it exactly.
  - The phone gives a rumour of the nearest skull. Rampages are offline only.
- **Wiring**
  - Achievements (8): barrel_roll, two_wheels, loop, combo_10k, combo_100k, gravity_gold, rampage_one, rampage_all. `arsenal` can't be earned with a lent gun.
  - Dailies: street_combo, gravity_medal, rampage.
  - Phone Jobs rows: Gravity Yard, Rampages n/12 with the rumour.
  - Radio hooks to the existing `stunt` and `rampage` lines.
  - Settings: streetScore and airControl toggles.

## Files and hunks changed (vs 8b89f01)
- New: js/streetscore.js, js/stuntphys.js, js/rampages.js, js/districts/stuntpark.js, css/stunts.css, tools/stunts-test.mjs, docs/dev/perf/stunts-before.*, stunts-after.*, notes and this report.
- index.html:
  - +22 (stunts.css)
  - +240 (stuntpark.js after gateway.js)
  - +266 (stuntphys.js after vehicle.js)
  - +341 (streetscore.js)
  - +345 (rampages.js after fasttravel.js)
- js/main.js:27: WORLD_SYSTEMS gains 'StreetScore', 'Rampages'.
- js/vehicles/vehicle.js:
  - 203-205: reset prevPitch/prevRoll, ride and stunt.
  - 257-258: prevPitch/prevRoll in fixedUpdate.
  - 273: StuntPhys.pre.
  - 306-310: the air branch → StuntPhys.air.
  - 491-493: grounded roll → StuntPhys.ground.
  - 526: _land → StuntPhys.land.
  - 679-688: _syncModel(alpha) → StuntPhys.pose.
- js/vehicles/bikes.js:827: no body pitch while the root is turned.
- js/camera.js:247: StuntPhys.camera.
- js/combat.js:2088: serialize returns the loan.
- js/settings.js:160-161, js/ui.js:77-78: the two toggles.
- js/achievements.js: 36-42 (6 Driving), 71-72 (2 Combat), 395 (arsenal not with a loan).
- js/dailies.js:186-196.
- js/phone.js: 159 (HUSTLE_AT), 1282-1295 (rows).
- js/radio-hosts.js:221-228.
- js/rep.js:141.
- js/data/districts.js: 929 (the cell), 1024 (the landmark).
- tools/perf.mjs:111: spot `stuntpark`.

## Verified
- tools/stunts-test.mjs passes 30/30 (about 80 s). It drives with real keys and covers:
  - the park standing and solid
  - the loop: right round at 80 km/h with the throttle, LOOP THE LOOP scored, banked; too slow rolls back harmlessly
  - the half-pipe: vert air and back in
  - the Wall of Death: under the rim
  - the Colossus: flat out lands clean; W pressed in the air flips it
  - an A roll off the Twister
  - two wheels off the side ramp
  - a drift scores, and a crash loses it
  - the setting turns it off
  - the two-minute run, and gold paying $6,250 with the achievement
  - a kill rampage won with the lent pistol: a mid-run save keeps Jay's own guns, which come back exactly
  - death failing a rampage and taking the minigun back
  - a car rampage, and a splat rampage's car
  - saves and old saves
  - a new game mid-rampage
  - no page errors
- smoke: all checks passed, twice: before the solidity fixes (807 draw calls) and again after them, on the final build. stunts-test passed 30/30 again on the final build.
- save-test: passed.
- validate-story: 0 problems, 1 warning (book_van).
- dry-run --dlc: all clear.
- mp-test --only 3,35: 32/32.
- solidity: three rectangles cover the whole plot with 0 ghost and 0 invisible (2 hits of 3 at the Colossus rail ends were fixed after). The scan found and I fixed: the loop gantry beam was a floor-to-sky wall (WN.solid boxes start at the ground); the half-pipe's core boxes were turned 90° (invisible walls across the park at z -803); the loop's low ends; the scrap-car roofs.
- Screenshots looked at: the park overview, the loop (chase cam, then side-on), the half-pipe air, the Wall of Death, the Colossus, the funbox, the scrap jump, the skull, the rampage card with enemy blips, the meter.

## Performance (tools/perf.mjs, medium, src, 4 frames x 4 directions; ms relative under swiftshader)
| spot | frame ms before → after | draw calls before → after |
|---|---|---|
| downtown | 14.6 → 11.1 | 621 → 629 |
| drive | 8.8 → 8.5 | 491 → 490 |
| cindercreek | 11.8 → 9.4 | 604 → 595 |
| gateway | 12.4 → 10.0 | 605 → 640 (the park is in view) |
| stuntpark (Freight Road) | 10.8 → 10.6 | 532 → 503 |

The geometry is merged into chunk surfaces and the park adds no lights. Shadow-casting meshes in view at the stuntpark spot rose from 300 to 328 (the merged park surfaces), but its shadow draw calls fell from 92 to 84. The skull's shaders are compiled ahead. There's no per-frame allocation in the hot paths: StuntPhys uses scratch objects, the meter only writes to the DOM when a value changes, and oncoming is checked 4 times a second.

## Process note
I twice started tools/dry-run.mjs outside /home/user/gta6-wild/vb: I hadn't checked that it opens a browser. I killed both within about a minute, and re-ran it through vb (all clear). The notes now say so.

## Rough or left
- Riding works online, but whether another player sees the loop drawn depends on the pitch/roll sync. I didn't measure that online.
- The rampage card can sit over the new-game Getting started checklist for the first minutes.
- The loop exit lane points 100 m towards the side of the Colossus: there's room to brake.
- Rampage gang members raise the wanted level like any shooting, which I kept on purpose.

## Suggested What's new
**Wild Side: stunts.**
- Your driving now earns a street score: drifts, near misses, big air, barrel rolls and flips (A/D and W/S in the air), two wheels and wheelies chain into a combo that banks cash and Rep. Crash and it's gone.
- The Gravity Yard on Freight Road has a loop the loop, a half-pipe, the Wall of Death, the Colossus mega ramp and more. Drive through the arch for a two-minute run at bronze, silver and gold.
- Twelve red skulls are hidden on Kings and Salts turf. Each starts a timed rampage, and finding them all pays big.
