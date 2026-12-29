# TUNE-REVIEW report (code review of wild/tune, 8b89f01..6610f22; read-only, no browser)

I reviewed every hunk TUNE-BUILD listed and checked each one against the code it calls: main.js resetCars and quitToTitle, the missions retry and save code, chopshops, bikes.js, input.js, feedback.js and the server's descriptor checks. I found 10 real problems. Each one says how to trigger it.

## High
1. **A part you only try on can be saved, so you get it free.** `_preview` calls `Tuning.apply(v, m.cur)`, which sets `v.mods` to the set being tried on, unpaid (tuning.js:364). The save then writes `mods: v.mods` for the car Jay is sitting in (missions.js:3471). Saves happen every 20 s (main.js:581), when the page is hidden or closed (main.js:495-507), and in `quitToTitle`, which saves before `toTitle` closes the menu (main.js:795). How to trigger it: try on the Monkey Mk IV ($26k), press Esc, choose Quit to Menu, then Continue. The engine is fitted and nothing was paid. Do it once per row and the whole catalogue is free. Fix: save `m.saved` while the menu is open, or have the save read the menu's saved set.

## Medium
2. **Chop a tuned car and it comes back free.** When the chop shop sells a car, `_swap` calls `V.remove(v)` (chopshops.js:927). For a car marked `jays`, that fires `vehicle:removed` with `clearing:false`, and `_towHome` (garage.js:321-334) puts the car back in a free bay with Dee's "found it dumped" text. `_refuse` (chopshops.js:835) never checks `jays`. The loop: have Dee deliver it ($500), sell it (up to $4,000 for a Peregrine), it is towed home, repeat.
3. **A delivered car waiting at the kerb is lost on save and reload.** Once Dee's car has spawned (`d.v`), it has left `cars` (garage.js:358). `serialize` only adds `delivery.car` while `!delivery.v` (garage.js:483). How to trigger it: ask for a delivery, wait for "It's here", then Quit to Menu or close the tab before getting in. On Continue the car is gone, and so is the $500.
4. **The lock-up takes any car left inside it.** `_watchInside` (garage.js:238-264) does not skip job cars (`role 'mission'`, `missionOwned`: missions.js:1779-1781, oddjobs.js:446) or kept cars (`keep`, `storyName`). It sets `role='parked'` and `persistent=true`, and `_despawnAll` then removes the car once Jay is more than 190 m away.
   - A job car parked in the lock-up mid-job disappears.
   - The King of the Road gold car is stored as a plain copy, and `_spawnKingCar` makes a new one at Heron Corner, so you can farm duplicates to sell.
5. **Stored cars are deleted when the cars are reset near the lock-up.** `resetCars` (main.js:1556-1566) removes every car except Jay's own and the job's, including the bay cars. Unless Jay is past FAR, so that `_despawnAll` runs first, the next `_watchInside` sees `v.removed` and splices the entry out of `cars` (garage.js:220-224). How to trigger it: retry a job within 190 m of the lock-up (missions.js:3247/3264/3288/3296), with stored cars spawned in their bays. Fix: when a bay car is removed but not wrecked, clear `sl.v` and keep its entry.

## Low
6. **A respray is undone at the next visit.** `_tuneBase.color` is recorded only once (tuning.js:401-404). `respray:done` fixes the colour only when `v.mods` exists (tuning.js:709-714). How to trigger it: drive into Torque Monkeys and buy nothing, respray the car at Fresh Coat, then drive back in. `_refresh` applies `{}` and the car goes back to its old colour (tuneshops.js:1050-1052), and stays that way after Done.
7. **Bike tyres do nothing for grip.** bikes.js:690 sets `this.mu = this._mu0 * surface` on every step (`_mu0` comes from the constructor, line 624), so the `mu` that Tuning sets is overwritten. Sport and slick tyres cost $1,200 and $5,000, and the menu shows the grip bar going up.
8. **A horn you only try on stays on the car.** `_honk` rebuilds the horn voice in the style being tried (tuneshops.js:884-893). feedback.js:286 only builds a voice when there is none, and `_close` → `apply(saved)` resets `hornStyle` but not the voice. How to trigger it: try "Monkey Business", don't buy it, press Done. It plays on every honk until the car's voices are dropped. Going back to Stock has the same problem (`_honk` only runs when an option is chosen).
9. **The stored cars are drawn even with the door shut.** Every stored car spawns within NEAR = 150 m (garage.js:29, 200), whether the door is open or not: up to 4 cars with their kit and plate meshes, shadows and neon pools. perf.mjs's Ironside point (-320, 1500) is about 73 m from the lock-up, but the branch was measured without a lock-up owned and filled, so this cost was never counted. Fix: spawn the cars when the door starts to open (about 30 m).
10. **A U pressed on foot toggles the neon later.** The press is queued (input.js:310, up to 4), and `consume('neon')` only runs while Jay is in a car (tuning.js:731). The next car he gets into that has neon flips on or off at once.

## Checked, no problem found
- The kind bits: at most 65535, inside the server's 0..65535 check (room.mjs:857). Bit 0 is still the police bit.
- Old saves (`load(undefined)`, missing `mods`) and new game/title (`_clearing`, `reset`/`stop`).
- Multiplayer: the garage is mpOff through its getter, so it is never in the profile.
- The livery program key and tint clones (one program each), and the plate material cache.
- Rep, dailies, radio and achievements wiring.
- The keys: U is free, and typing in the plate box never reaches the game (input.js:151).
