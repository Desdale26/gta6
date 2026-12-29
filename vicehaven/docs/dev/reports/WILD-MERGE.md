# WILD-MERGE report: the six WILD branches merged into the main tree

**Status:** all six branches are merged into the main tree (/home/user/gta6/vicehaven, branch claude/eloquent-feynman-lfd2mh). I merged them one at a time with `git merge --no-ff`, in this order: boats, casino, tune, sky, outbreak, stunts. Joining them up exposed two real bugs, and both are fixed. One team test needed a new expectation now that boats is in. On the final tree, every test passes. Nothing is pushed. I left VH.VERSION, the What's new text, the one-time notice and the README bullets alone, as the brief asks.

## Commits (on top of 5c73a30)
| Commit | What |
|---|---|
| 7496bb2 | merge wild/boats (no conflicts) |
| 8572c6e | merge wild/casino (no conflicts) |
| 5e1bb56 | merge wild/tune |
| 949cd18 | merge wild/sky, plus the jetpack-and-swimming join (skysports.js) |
| fb44e62 | sky-test accepts a landing in the water |
| a2fd33d | merge wild/outbreak |
| 64ea65b | garage.js: `mpOff` can be set (Outbreak with Torque Monkeys) |
| 0a5bb8d | merge wild/stunts |
| 3d70017 | this report, the notes and the perf files |

I worked out every conflict first in a trial worktree in scratch, with `git rerere` on. The main-tree merges reused those recorded resolutions. I diffed each main-tree merge against its trial: they are identical apart from my fixes.

## Conflicts and how I resolved them
Every conflict was two teams adding lines in the same place, so each resolution keeps both sides. The one exception is police.js.
- **tune**
  - index.html: water.css and tune.css; audio-water.js and tuning-audio.js.
  - main.js: `CasinoBuild.plan` and `TuneShops.plan`.
  - minimap.js: PRIORITY and LEGEND gain casino, heist, tune and garage.
  - radio-hosts.js: EVENTS gains boatrace, boatwreck and tuned. The casino and tune `on(...)` hooks are both kept.
- **sky**
  - index.html: sky.css, wingsuit.js, jetpack.js and skysports.js, beside the boats files.
  - radio-core.js: the event list in the doc comment.
  - main.js: WORLD_SYSTEMS gains SkySports.
  - radio-hosts.js: EVENTS gains jetpack and wingsuit, and sky's hooks are added.
  - **police.js `_updateBust`:** boats lets officers cuff Jay only within 1.2 m of his height; sky allowed 2.2 m. I kept 1.2 m. It is stricter, so it also covers sky's case: a hovering jetpack can't be cuffed. The two comments are merged into one.
- **outbreak**
  - index.html: outbreak.css.
  - main.js, the F key: a swimmer climbing aboard (`swim.tryBoard`) comes first, then Outbreak's "on foot" refusal.
  - minimap.js: PRIORITY gains obBuy, obCrate, obGate and obHungry.
- **stunts**
  - index.html: rampages.js.
  - main.js: WORLD_SYSTEMS now ends Tuning, TuneShops, Garage, SkySports, StreetScore, Rampages.
  - phone.js: bank reasons `tune` and `gravity_medal` / `rampage`.
  - radio-hosts.js: the boat hooks and the stunt hooks are both kept.
  - rep.js: LIMITS gains `boatrace` and `streetScore`.
  - **vehicles/vehicle.js `_syncModel`:** stuntphys.js's whole-car pose is kept, with tuning.js's `rideY` added to `m.body.position.y`.
- **Clean merges, checked by hand:**
  - No two teams use the same achievement id (128 in all), the same key binding, or the same MP flag bit (boats uses 32768; sky uses the `extra` field).
  - Street score and stunt physics only act on `kind === 'car'`, so boats are excluded.
  - The rampage skulls, tune lots, casino block and Outbreak arena don't overlap.

## Bugs found by joining the features (fixed)
1. **Outbreak would not start with Torque Monkeys in the game.**
   - Cause: garage.js had `get mpOff()` with no setter. `Outbreak.start` sets `mpOff` on every world system, so it threw "Cannot set property mpOff of #<Garage> which has only a getter". outbreak-test fell to 5/7.
   - Fix: garage.js:78-85. `mpOff` is now its own flag OR online, with a setter.
   - After: outbreak-test 43/43 and tune-test 43/43.
2. **The jetpack and swimming.**
   - Cause: sky put out a lit pack only on `player:splash`, and refused to light it only over the bay's waterfront. With boats, Jay can get into the water without a splash (down a slipway, or in Willow Lake), and once swimming he could light it.
   - Fix (skysports.js:472-477 and :813): a lit pack is put out on `player:swim {on}`, and J while swimming says "It won't light wet".
   - Checked with scratch x/xjet.mjs:
     - lit, then into the water: pack out, and it won't relight while swimming;
     - lit, then flown down into the bay: swimming, pack out.
3. **sky-test expectation (test only).** Two checks expected `state === 'ground'` after a canopy landing and after the marina course. Both now end in the bay, where Jay now swims. They now accept `ground` or `swim` (tools/sky-test.mjs:340-341, :476-479).

## Tests (logs in scratch WILD-MERGE/m1..m7-*.log)
**After each merge:**
| After | Results |
|---|---|
| boats | smoke 73/73 (774 calls); save-test passed; boats-test 31/31 |
| casino | smoke 73/73 (818); save passed; casino 59/59; boats 31/31 |
| tune | smoke 73/73; save passed; tune 43/43; boats 31/31; casino 59/59; mp-test --only 3,35 32/32 |
| sky | smoke 73/73; save passed; para-test 100/100; boats 31/31; mp-test 3,35 32/32. sky-test 58/60 at first, then 60/60 after the test fix. |
| outbreak | smoke 73/73 (794); save passed; boats 31/31; casino 59/59. outbreak-test 5/7 at first, then 43/43 after the garage fix; tune 43/43. |

**Final tree (0a5bb8d):**
- **Browser tests:**
  - smoke: all 73 passed (788 draw calls; budget 1,400)
  - save-test: all 26 passed
  - every team test: stunts 45/45, outbreak 43/43, boats 31/31, casino 59/59, tune 43/43, sky 60/60
  - para-test: 100/100
  - voice-test: 93 passed, 0 failed
  - dry-run --dlc: 51/51
- **validate-story:** 0 problems, 1 warning (the same one as before).
- **mp-test --only 3,5,16,35:**
  - First run 49/50. Check 5 "fleet (limo)" failed because F put A into the bus left there by the case before it. That is an ordering flake in the test; BOATS-FIX saw a flaky check 5 too.
  - Rerun: 50/50.
- **Cross-feature checks (scratch x/xcheck.mjs): 9/9, no page errors.**
  - Story play with a lock-up, the jetpack and a rampage running, then Title → Arcade → Outbreak: every world system is off (the lock-up too). No rampage, skull or street score shows, and J does nothing. Wave 1 comes in.
  - Quit to the title, then a new game: every system is on again. The skulls show, the jetpack lights, traffic, walkers and police are back, and the rot shader is off.
  - A lowered tuned Drifter: the stunt pose keeps its ride height (body y −0.075 = rideY), and the street score counts in it.
  - The same tuned car off Paloma Harbour's quay sinks, and Jay swims.

## Perf against v3.2.2
- **Setup:** tools/perf.mjs, medium preset. "v3.2.2" is a bundle I built from 8b89f01 (scratch WILD-MERGE/vicehaven-3.2.2.html); "now" is the merged src.
- **Runs:** run 1 measured v3.2.2 first (docs/dev/perf/wild-merge.md). Run 2 is a reverse-order rerun of five spots, merged first (wild-merge-rev.md).
- **Reading it:** milliseconds are software rendering and only good for comparing; counts are exact.

| spot | frame ms, run 1 | sim ms | draw calls | triangles | frame ms, run 2 |
|---|---|---|---|---|---|
| downtown | 12.1 → 13.8 | 2.55 → 2.80 | 625 → 604 | 544k → 532k | 9.0 → 10.65 |
| downtown_night | 12.2 → 13.0 | 2.40 → 2.95 | 636 → 631 | 587k → 593k | |
| onfoot | 13.8 → 14.8 | 2.60 → 3.25 | 690 → 672 | 607k → 584k | |
| drive | 8.25 → 9.5 | 0.80 → 1.00 | 487 → 492 | 543k → 547k | 7.7 → 7.8 |
| northgate | 9.35 → 12.1 | 1.80 → 2.70 | 614 → 620 | 574k → 564k | 9.6 → 9.3 |
| oldmarket | 11.9 → 13.2 | 2.10 → 2.65 | 676 → 680 | 605k → 603k | |
| harborpoint | 10.8 → 10.85 | 2.10 → 2.10 | 569 → 572 | 554k → 547k | |
| neonstrand | 7.9 → 8.6 | 1.85 → 2.40 | 447 → 448 | 544k → 568k | |
| gullstreet (casino front) | 8.3 → 8.3 | 2.10 → 2.30 | 420 → 433 | 465k → 495k | |
| gullfloor (casino floor) | 8.25 → 10.05 | 2.20 → 3.35 | 404 → 432 | 462k → 683k | |
| ironside (tune shop) | 7.95 → 7.85 | 1.75 → 1.80 | 500 → 512 | 450k → 463k | |
| southgate (tune shop) | 10.5 → 9.95 | 2.00 → 2.05 | 590 → 598 | 700k → 701k | |
| palomafield (sky shop) | 7.85 → 7.6 | 1.70 → 1.70 | 447 → 452 | 396k → 411k | |
| stuntpark | 9.05 → 11.8 | 1.65 → 2.20 | 528 → 532 | 610k → 606k | 8.05 → 8.75 |
| gateway | 10.35 → 11.15 | 1.90 → 2.20 | 608 → 631 | 638k → 651k | |
| coralmarina | 9.35 → 9.15 | 1.90 → 2.10 | 559 → 557 | 492k → 486k | |
| palomacove | 7.85 → 8.1 | 1.80 → 2.00 | 358 → 366 | 332k → 339k | |
| bridge | 8.8 → 8.0 | 1.70 → 1.70 | 410 → 426 | 366k → 387k | |
| funfair_night | 9.25 → 7.8 | 2.00 → 2.00 | 422 → 442 | 456k → 501k | |
| isla | 10.0 → 7.8 | 2.30 → 1.80 | 436 → 432 | 562k → 554k | 7.55 → 7.2 |

**What the numbers say:**
- **Draw calls:** every ordinary view stays under 1,000; the worst is 680 (oldmarket). Draw calls and triangles are the same as v3.2.2 within a few percent. The exceptions are the casino floor (+221k triangles), where that feature is in use, and gateway (+23 calls, the stunt park in view).
- **Scene objects:** at Downtown I counted the scene in both builds (scratch x/xobjs.mjs). Visible objects are 1,429 in v3.2.2 against 1,439 now, out of 9,588 against 9,864 in all. The extra objects are mostly 19 moored boats with their models hidden at that distance, and the hidden course rings.
- **Timing differences:** the big gaps in run 1 (northgate +2.75, stuntpark +2.75) mostly disappear in the reverse-order run (northgate 9.6 → 9.3, isla 7.55 → 7.2). They came from the run order, not the code.
- **What stays:**
  - **sim +0.25 to 0.5 ms everywhere.** The game now runs 53 systems where v3.2.2 ran 44, and each new idle update is below the timer's 0.05 ms step.
  - **Downtown about +1.7 ms in both orders:** sim +0.3 to 0.4, render.main +0.75 to 0.85, matrix +0.15 to 0.35, with equal draw calls. I could not tie this to one feature. WILD-CHECK and WILD-FIX should look at it, with a CPU profile (`--profile downtown`).

## Left for WILD-CHECK (seen, not merge bugs)
- In my Outbreak screenshot, a story achievement toast ("Six Figures", earned a second before quitting to the title) was still showing in the arena. At 960×540, the district label also overlaps the OUTBREAK banner.
- mp-test check 5's bus-then-limo order can pick the wrong vehicle.
- The casino heist's getaway choices are a car or the Sparrow helicopter, not a boat.

## Files I edited
- js/skysports.js (jetpack and swimming)
- js/garage.js (the `mpOff` setter)
- tools/sky-test.mjs (two expectations)
- the conflict resolutions in index.html, main.js, minimap.js, radio-hosts.js, data/radio-core.js, police.js, phone.js, rep.js and vehicles/vehicle.js
- docs/dev/notes/WILD-MERGE.md, docs/dev/perf/wild-merge(-rev).{md,json}, and this report

Not committed: wild-wip/bikes.bundle and the BIKESHOT findings belong to someone else's work in progress.
