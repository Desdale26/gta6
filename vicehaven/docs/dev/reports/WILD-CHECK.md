# WILD-CHECK: play-test of the merged v3.3.0 tree

**Tree:** /home/user/gta6/vicehaven at c5cf885 (all six WILD branches plus wild/bikes). Read-only: I changed no game or tool file.
**How:** headless Chromium through `/home/user/gta6-wild/vb`, with real key presses (`T.hold` / `T.press`, `page.keyboard`). I put Jay at each feature by teleport, then played it with keys. I looked at every screenshot.
**Scripts:** scratch `WILD-CHECK/s1.mjs` … `s10.mjs`.
**Screenshots:** scratch `WILD-CHECK/shots/`.
**Perf:** scratch `WILD-CHECK/perf/wc-perf.{json,md}`.
**Notes:** docs/dev/notes/WILD-CHECK.md. **Findings JSON:** docs/dev/reports/WILD-CHECK.json.

## Summary
- **3 medium problems**, all where features meet:
  1. The new jobs don't block each other.
  2. The street score meter and the old street-encounter card share a CSS class.
  3. The Harbour Patrol shoots its own boat.
- **6 low problems.**
- **No page errors** in any run.
- **Perf is on par with v3.2.2.** WILD-MERGE's +1.7 ms at Downtown did not come back.

## Findings

### F1 (medium): the new jobs don't block each other, so they run on top of each other
**What I did (s2.mjs):** started the heist prep "Wheels" (`H()._startPrep('wheels','car')`), then, one after another:
- walked into the Lights Out skull (W);
- pressed E at the Courier Rush marker;
- started the wing_bridge course;
- stopped a jet ski in the Lagoon Sprint ring.

**What happened:**
- Every one of them started.
- The heist job stayed `wheels` underneath all of them.
- The heist objective and the rampage card show together (shots s2-heist-rampage, s2-heist-course).

**The same with street encounters (s10.mjs):**
- A mugging started by itself during the Cut! Print! rampage (s10-rampage-encounter).
- A car thief started during a Gravity Yard run (s10-gy-encounter).

**Code (where each system checks that Jay is free; none of them knows about the others):**
| What doesn't block | Where | What it ignores |
|---|---|---|
| Rampage start | rampages.js:190-193 `_busy` | `casinoHeist.busy()`, `marinas.run` |
| Challenge start | challenges.js:259-263 `start` | any busy check at all |
| Wingsuit course and roof lifts | skysports.js:524-535 `busy` | heist, rampage, boat race, Gravity Yard run |
| Boat race start | marinas.js:651 | heist, rampage |
| Street encounters | encounters.js:809-845 `_freeRoam` / `_busyElsewhere` | rampage, heist, Gravity Yard run |
| Heist prep start | casino-heist.js:408-418 `_canStart` | rampage, challenge, race, Gravity Yard run |

The heist's prompt filter (casino-heist.js:438) blocks only `mission` and `casinoSeat`.

**Suggested fix:** one shared "Jay is on a job" check that every one of these uses.

### F2 (medium): the street score meter wears the street-encounter card's CSS, and the two sit on top of each other
**Cause:**
- streetscore.js:84 builds its root as `div.vh-street`.
- encounters.js:502 (v3.2.2) uses the same class for the street-encounter card.
- index.html loads css/stunts.css (line 22), then css/street.css (line 23), so street.css wins where the two clash.

**What it does to the meter:**
- It sits at `top: 6.6rem` (street.css:13), not stunts.css's 31%.
- It gets the card's gradient box, border and z-index 11.
- It moves to 11.6rem when Jay is armed (street.css:36-37).

**What it does to the encounter card:**
- stunts.css:8-28 right-aligns its text (`text-align` reads `right`; v3.2.2 reads `start`).
- stunts.css:151-155 pushes it down to 46% during a rampage or challenge.

**Evidence (s5.mjs, the same steps run on the WILD-MERGE v3.2.2 bundle for comparison):**
- With a drift and a Street race encounter up together, both boxes sit at top 99 px. The meter's "CRASHED · 149 LOST" is drawn over the encounter card (s5-now-both_1280).
- s5-cmp-encounter.png shows the encounter card in v3.2.2 (top) and now (bottom), its text pushed right.

**Suggested fix:** rename the meter's class, for example `vh-sscore`, in streetscore.js and stunts.css.

### F3 (medium): the Harbour Patrol shoots its own boat, never Jay
**What I did (s7b.mjs, s7c.mjs):** at three stars, logged every `combat.trace` made inside `npcFire` for 60 s.

| Jay on | Rounds fired | Rounds that hit the patrol's own boat | Hits on Jay | Damage |
|---|---|---|---|---|
| a stopped jet ski | 52 | 52 (`car:patrol(pol)`) | 0 | jet ski stayed at 1000 |
| a launch | 49 | 49 | 0 | patrol boat 1000 → 592 |
| swimming | 43 | 43 | 0 | patrol boat 1000 → 642 (s7c-swim-heat) |

**Cause:**
- marinas.js:513-519 puts a stand-in shooter at the hull's edge at deck height, with no `inCar`.
- combat.js:2043-2044 `npcFire` leaves the shooter's own vehicle out of the trace only when it is a bike (`a.inCar.isBike`).
- So the trace starts inside the patrol's hull box and stops there.
- The boats branch had the same trace call (its combat.js:1949, `trace(..., a, null)`), so this was never merge damage.

**Also:** once the trace is fixed, a rider on a jet ski would still take nothing. Only bikes get the saddle aim (combat.js:2014), so rounds would land on the hull.

### F4 (low/medium): at 960x540 the heist board's keyboard focus moves out of sight
**Cause:** `.cas-board` has `max-height: 62vh; overflow-y: auto` (casino.css:551-557), but nothing scrolls the focused card into view. No `scrollIntoView` appears in any casino-*.js file.

**What I did (s9.mjs):** opened the board at 960x540 and pressed ArrowDown.
- At 4 presses, focus is on "Quiet" (y 461-507).
- At 5 presses, focus is on the start row (y 512-558).
- The board only shows y 167-464, and `scrollTop` stays 0.
- The way in and the start button can't be seen while choosing them by keyboard or pad (s9-board-down_960; compare s8-board_1280).

### F5 (low): at 960x540 the street score box covers the rampage counter and clock
**Cause:** the rampage card is placed at `top: 13rem`, which doesn't change with screen height (stunts.css:157-160). The meter moves to `top: 46%` under it (stunts.css:151-155). At a 540 px-high screen the two overlap.

**Evidence:** Convention Crashers rampage, driving its car. At 1280 the two stack cleanly; at 960 the meter covers "1 / 12" and the clock (s4b-splat_960).

### F6 (low): the rampage card covers the Getting Started checklist
**Where:** on foot, at 1280 and 960 (s8-rampage_960; the checklist is still up in early play).
**Status:** STUNTS-FIX already listed this as "rough". It is still open.

### F7 (low): Torque Monkeys opens in the middle of a job
**Cause:** tuneshops.js:661-672 checks only for cutscenes, the game state, police cars and police watching. It has no job check. The chop shops refuse during jobs (chopshops.js:688 and :840), and so does the lock-up (garage.js:382).
**Evidence (s7.mjs):** during the heist prep Wheels, I drove the Peregrine into the Ironside bay and the menu opened (`menu: true`, job still `wheels`).
**Not tested:** the same during a story mission. The world keeps running while the menu is up (only `frozenControls` is set).

### F8 (low): pop-up cards and toasts carry across the title screen
**Cause:** hud.js:800-821 removes notify cards on a real-time `setTimeout` only. Achievement toasts work the same way. Nothing clears either on `toTitle`, on starting Outbreak, or on Continue.

**Evidence:**
- Story cards and a "Birdman" toast showed in Outbreak (s3-ob1).
- The "Outbreak" card and a jetpack hint showed in the story after Continue (s3-continue2).
- This is wider than WILD-MERGE's note: it happens in both directions.

**Also confirmed:** WILD-MERGE's other 960x540 note. The "OUTBREAK · Hold the line until dawn" line sits over the district label for its few seconds (s3-ob1_960).

### F9 (low): flown onto the Gilded Gull roof, there is no way down except a keycard lift
**What I did (s4b.mjs):**
- Jetpacked onto the roof (y 12.65; `casino.where` reads `roof`) and cut the pack.
- Searched the whole roof for prompts: the only way off is the staff lift, which needs a keycard.
- Walked off each edge from full health (100).

**Health left after stepping off each edge:**
| Edge | Lands on | Health left |
|---|---|---|
| South | the podium | 45 |
| North | — | 34 |
| East | the street | 2 |
| West | the street | 2 |

Wounded, stepping off kills him.

**Note:** the save is already covered: casino.js:935 (fixSave) moves a roof save to the Strand.

## Checked and fine
- **Save, quit to title, Continue (s1):** I tried six moments:
  - swimming;
  - on a moving jet ski;
  - on a Gravel Rat;
  - jetpack lit;
  - wingsuit at 860 m;
  - mid-rampage and mid-course.

  Each one saves. On Continue, the boat comes back, the swimmer still swims, and a save made in the air puts him on the ground below. The rampage's lent gun is handed back.
- **Outbreak (s3):** I entered it from Title > Arcade > Play straight after:
  - a running rampage;
  - a jet ski chase at three stars with the patrol out;
  - a lit jetpack;
  - a heist prep.

  Each time: no lent gun, no skulls, no rampage card, no police boats, no jetpack, no heist. J does nothing; G starts wave 1. The pause menu shows no Save button. Dying shows the game-over screen. Continue and New Game afterwards were clean.
- **Joins:**
  - A tuned Drifter driven down the slipway sinks with its mods on, and Jay swims (s4b-slipway). A bike off the quay: he swims.
  - From a jetpack at 17.8 m, one pistol round knocked a traffic Kestrel rider off at 49 m (s4b-jet-rider).
  - A Sparrow bail-out at 700 m, then Q, spreads the wingsuit (131 km/h).
  - A lit jetpack walked onto the casino floor: no crash, and the police are told.
  - Death on a lit jetpack: the pack goes away, and he wakes at the hospital.
- **The old game (s6):**
  - The story's first job (Homecoming) starts by itself, and its cutscene is fine at 960.
  - Pause and resume keep him swimming or flying.
  - The phone's Things to do, the map with its new blips, and the Multiplayer screen offline all work.
  - The Talon ejection stalls only in the frozen headless harness with the cinematic on. para-test passes it, and with the cinematic off he falls normally.
- **HUD at 960x540 and 1280x720 (s8, sheets shots/sheet8a.png and sheet8b.png):** these fit at both sizes:
  - boat race and speedo;
  - wingsuit course;
  - jetpack;
  - swim stamina;
  - the tuning menu;
  - Gull Rush slot (a $5 spin by keys);
  - the Gravity Yard timer.
- **Performance against v3.2.2** (perf.mjs, medium preset; run order v3.2.2, now, v3.2.2, now):

  | Spot | Frame ms, v3.2.2 | Frame ms, now | Draw calls, v3.2.2 | Draw calls, now |
  |---|---|---|---|---|
  | Downtown | 12.3 / 12.0 | 12.6 / 12.8 | 608 / 626 | 621 / 623 |
  | On foot | 13.9 / 12.9 | 13.5 / 12.9 | 682 / 646 | 690 / 668 |
  | Drive | 9.6 / 9.6 | 9.9 / 9.3 | 490 | 493 / 492 |

  - Downtown frame means are the same (12.94 and 12.38 before, 12.85 and 12.58 now).
  - Simulation is +0.3 ms, mostly `vehicles.fixedUpdate` (+0.22 ms). The game now counts 105 vehicles there against 82 (the moored boats and others).
  - Shader programs: 150 → 161.
  - Every view stays far under 1,000 draw calls.

## Verdict per feature (honest)
- **Boats and swimming:** feel complete and joined up (slipway, quay, sinking cars, save). The police on the water are toothless (F3).
- **Casino and heist:** the tables play well. The board at 960 (F4) and the heist's open door to every other job (F1) need work.
- **Tuning:** solid. Small gap: it opens mid-job (F7).
- **Sky:** the wingsuit straight out of a bail-out and the jetpack are the most fun new things. The casino roof is a trap (F9).
- **Outbreak:** the cleanest mode switch in the game.
- **Street score:** works, but looks like a street encounter and sits in its place (F2, F5).
- **Rampages:** work and hand the gun back properly. They overlap other HUD (F5, F6) and other jobs (F1).
- **Gravity Yard:** fine.
- **Shooting riders off bikes and bike wrecks:** works from any height, and he swims when thrown into the bay.

## Not covered
- Live Multiplayer (mp-test passed in BIKES-MERGE).
- Full story missions played through.
- A real GPU.
- I re-ran none of the team tests: BIKES-MERGE ran them all on this tree.
