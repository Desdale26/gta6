# TUNE-CHECK report (play-test of wild/tune at 6610f22; read-only; every browser run under vb)

I played both Torque Monkeys shops and the lock-up through real key presses in headless play (scripts and logs in /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/TUNE-CHECK/: shop.mjs, shop2.mjs, shop3.mjs, shop4.mjs, south.mjs, lockup.mjs, lockup2.mjs, lockup3.mjs, with their .log files and shots/). There were 0 page errors in every run. The shops play well. The lock-up and the save have 8 real problems: three of them are free money or free cars, and three lose stored cars. Five of the 8 overlap with TUNE-REVIEW (a1183cc). The play runs confirm those five, and two problems are new.

## High
1. **A part you only try on is kept for free after Quit to Menu** (also TUNE-REVIEW #1). In shop4.mjs, a Halcyon at Ironside: D x4 on the Engine row (Monkey Mk IV, $26k, not bought), then Quit to Menu, then Continue. After the reload Jay is in the Halcyon with `engine 4` and top speed 62.7 m/s, and his money is unchanged ($40,400 before and after). Cause: `_preview` → `Tuning.apply` sets `v.mods` to the unpaid set (tuning.js:364), the save writes `mods: v.mods` (missions.js:3471), and `quitToTitle` saves before the menu closes (main.js:794-795). The 20 s autosave and the save on closing the tab do the same.
2. **Infinite money: chop a tuned car and it is towed home free** (also TUNE-REVIEW #2). In lockup3.mjs I fitted a $300 Clown horn to a Pipit at Southgate and sold it at Busted Spanner for $400. Dee then texted that it had been "towed back", and it was in the lock-up. I drove it off the floor, sold it again for $390, and it was towed home again (`towed 2`). Each loop pays about $400 for nothing. In lockup.mjs a tuned Pipit sold for $400 also came back (keptAfter 3, towed 1). Cause: chopshops.js:927 `V.remove(v)` fires `vehicle:removed` for a `jays` car, and `_towHome` (garage.js:321-334) stores it. `_refuse` (chopshops.js:835) does not check `jays`.
3. **Save while sitting in a stored car in its bay, and the car is duplicated** (new). In lockup2.mjs I got into the stored Vireo in bay 1 and did a real `_autoSave`, then Quit to Menu, then Continue. Jay came back sitting in a Vireo, and the lock-up still kept and parked its own Vireo (`kept [vireo, halcyon]`, `vireosHere 2`). He reversed out: 2 Vireos. In lockup.mjs the same save loaded 3 Vireos nearby. Cause: the save holds the car twice. It is `data.vehicle`, the car Jay sits in (missions.js:3471), and it is also in `garage.cars`, because `serialize` records every slot whose car is still inside (garage.js:479-484). Repeat it to fill the city with copies of the best tuned car (then see #2).

## Medium
4. **A stored car is lost if Jay sits in it, gets out in its bay and walks away** (new). In lockup.mjs I sat in stored car A in its bay and got out, sat in B and got out, then walked 180 m: A was removed (`aRemovedAt180m true`) and the lock-up went from 2 cars to 1 for good. Cause: `exitVehicle` sets `role='abandoned'` and `persistent=false` (vehicles.js:793-797). traffic.js:730-738 culls an abandoned car more than 170 m away and out of sight, which is before the lock-up's FAR = 190 m despawn (garage.js:30, 201). Then `_watchInside` sees `v.removed` and splices the entry out of `cars` (garage.js:219-223). Only B survived, because it was `lastPlayerCar`.
5. **Resetting the cars near the lock-up deletes every stored car** (also TUNE-REVIEW #5). In lockup2.mjs, `resetCars()` with Jay by the lock-up took the lock-up from `[vireo, halcyon]` to `[]` for good. `resetCars` removes every car except Jay's and the job's (main.js:1556-1566), and then garage.js:219-223 splices the entries. A job retry near the lock-up does this. Death and arrest were safe in my runs (lockup.mjs: 2 → 2), because the hospital and precinct are far away, so `_despawnAll` records the cars first.
6. **Dee's car is lost if it is waiting at the kerb when the game saves** (also TUNE-REVIEW #3). In lockup3.mjs, on a fresh boot, Dee delivered the car ("waiting", 84 m away) and I saved before getting in. The save had `garage.cars []` and `vehicle null`. After Continue there was no car and no delivery, and the $500 was gone. Cause: `serialize` adds `delivery.car` only while `!delivery.v` (garage.js:483).

## Low
7. **U pressed on foot flips the neon the next time Jay gets into a car** (also TUNE-REVIEW #10). In shop4.mjs, a car with neon on: I pressed U on foot and then got in, and `neonOn` went from true to false. The press stays queued (input.js:310, up to 4) until `consume('neon')` runs in a car (tuning.js:731).
8. **Bike tyres do nothing** (also TUNE-REVIEW #7). In shop4.mjs a Kestrel had `mu` 1.375. Fitting slicks set 1.554, and after 1 s of riding it was 1.375 again. bikes.js:690 resets `this.mu = this._mu0 * surface` every step. The menu still sells slicks ($5,000) and shows the grip bar going up.

## Checked and fine
- **Shop entry:** I drove into Ironside at 9.6 m/s and the menu opened. Southgate was fine in 5 runs. The one 45-damage hit was from traffic on Tramway St, not from the shop.
- **Shop refusals:** with too little money the menu says "You need $15,000". A police chase (heat 1) keeps the menu shut.
- **Menu keys:** the menu hides under the M map and under the pause menu and comes back after. A held S repeats (19 steps). F gets out cleanly and the try-on parts come off. Space is Done. Drive out and back in and it reopens.
- **Quit, title and new game:** quit to title closes the menu and a new game leaves no state behind.
- **Plate:** I typed it with the real keyboard ("mp pump" became MP PUMP for $350), and the letters did not open the map or the phone. Esc cancels the plate box without pausing.
- **Menu camera:** I looked at a contact sheet (rows3.jpg): the camera frames each row. The night menu with a fully tuned Vireo drew 441 calls at 5.3 ms.
- **Multiplayer:** mp-test --only 3,5,35 passed **46/46**, including the tuned car seen on B. An earlier run died at mp-test.mjs:772 only because the session was interrupted.
- **Perf** (tools/perf.mjs, high, v3.2.2 → branch):

  | Spot | Frame time (ms) | Draw calls |
  |---|---|---|
  | downtown | 12.6 → 11.8 | 815 → 804 |
  | ironside | 9.9 → 9.4 | 611 → 617 |
  | southgate | 12.1 → 11.4 | 776 → 789 |
  | drive | 10.1 → 9.7 | 639 → 635 |

  No regression. As TUNE-REVIEW #9 says, perf.mjs never owns a filled lock-up, so the cost of the stored cars within 150 m is not measured.

## Not reproduced by me
- TUNE-REVIEW #8 (a horn tried on stays on the car). My shop4 horn loop never reached the musical horn, so that test proves nothing. The code path the review cites is still there (tuneshops.js:884-893, feedback.js:286).
