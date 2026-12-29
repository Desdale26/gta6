# WILD-REVIEW: code review of the merged Wild Side update

**Scope:** `git diff 8b89f01..HEAD` (HEAD c5cf885) in /home/user/gta6: the six WILD merges and BIKES-MERGE.
- I read the code only. I used no browser and changed no game or tool file.
- I focused on the files more than one branch touched, every conflict resolution, and shared state (WORLD_SYSTEMS, mpOff, save keys, New Game resets, achievement ids, key bindings, listeners, per-frame cost, update order, Multiplayer).
- The findings are also saved as JSON: docs/dev/reports/WILD-REVIEW.json. Notes: docs/dev/notes/WILD-REVIEW.md.

**Result:** 4 real problems: 1 medium and 3 low. None breaks a test, and I found no merge resolution that lost one side's code.

## Findings

### WR-1 (medium): a rampage or a Gravity Yard run can start in the middle of a Gilded Cage job
Each new activity checks whether Jay is already busy, but its list doesn't include the other new activities.
- **rampages.js:190-192** `_busy()` checks missions, challenges, odd jobs, the Gravity Yard and MP. It doesn't check `casinoHeist.busy()` or `marinas.run`. Line 223 starts a rampage as soon as Jay is near a skull.
- **stuntpark.js:759:** no check for the heist.
- **casino-heist.js:408-417** `_canStart`: doesn't check `rampages.active`, `gravityYard.run`, `challenges.active` or `marinas.run`.
- **skysports.js:524-535** `busy()` guards the roof lifts, which teleport Jay up a tower, and the courses. It doesn't check the heist, rampages or the Gravity Yard.
- **marinas.js:652** (boat race start): likewise.
- The heist only filters out mission and casino-seat interaction items (casino-heist.js:438). Skulls and the Gravity Yard arch trigger by distance, so the filter doesn't stop them.

**Repro:**
1. Start the "Inside Man" prep. It sends Jay to the Moonwave (1218,-73).
2. Drive behind the Convention Centre (1128,-256).
3. The "Convention Crashers" rampage starts on top of the heist job: two timers, rampage music and its card over the heist title, and a gang spawned.

The same happens with the Gravity Yard arch during the Peregrine prep, or a roof lift taken during a job or a rampage.

**Fix:** one shared "is Jay on something" check used by all five systems.

### WR-2 (low): story achievements, Street Rep and Daily Hustles still count inside Outbreak
Outbreak only stops the story systems' `update()` (main.js:926, outbreak.js:466-471). Their event listeners keep running.
- **Achievements (achievements.js:384-389):** headshots count towards Sharpshooter and pickups towards Scavenger. `unlock()` writes to the profile shared by every save.
- **Street Rep:** rep.js:303-305 only checks the game state. Each achievement gives +75 XP (rep.js:368), including Outbreak's own (outbreak.js:849-850, 1312-1320). Level 2 needs only 80 XP, so the first one shows a level-up banner. With enough of them, the level-5 max-health perk applies in the arcade.
- **Daily Hustles:** `_resetWorld` rolls new tasks (dailies.js:604), and `_event` (dailies.js:406/414) only checks the game state. "Collect 3-6 pickups" and "Earn N Rep" complete from Outbreak's drops (outbreak.js:1326-1328), with the banner and the cash (dailies.js:462-465).
- **Fix:** skip these while `game.outbreak.active`, keeping the Arcade achievements.

### WR-3 (low): the lock-up tows back tuned cars that were sunk, crushed or belonged to a job
- **The check:** garage.js:357-370 `_towHome` only skips a car that is being cleared, is wrecked, has no mods or is already in a bay.
- **What gets through:**
  - A car that sank in the bay is never marked wrecked (main.js:1693-1697).
  - The Ironside crusher bales a car, then removes it without wrecking it (ironside.js:1374-1387).
  - Torque Monkeys will tune a job's car, because `_fits` has no mission check (tuneshops.js:665-676), and `tune:bought` marks it as Jay's (garage.js:66-68). Story jobs remove their cars at the end (missions.js:3153), and so does the heist (casino-heist.js:627).
- **Inconsistency:** `_watchInside` already refuses job and story cars (garage.js:259); `_towHome` doesn't.
- **Repro:**
  1. Own the lock-up with a free bay, and fit any part to a car.
  2. Drive it off Paloma Harbour's quay and swim away.
  3. Dee texts "Found your car dumped on the street", and the car is back in a bay with its mods.

### WR-4 (low, performance rule): swimming allocates every frame
humanoid.js:1014-1067 `_swimPose` creates new objects and arrays on every call:
- two objects of 18 fields each, two closures, the arrays `arm()` returns, a 16-entry key array, and 16 small arrays during a dive.

It runs every frame for Jay while he swims and for every remote swimmer online (mp-puppets.js:740). The fix is module-level scratch objects, as the rest of humanoid.js uses. BOATS-REVIEW didn't list this.

## Checked and fine
- **Achievements and save keys:**
  - 128 achievement ids, all unique; every `unlock('id')` in the tree names a real one.
  - Save keys are unique.
- **Key bindings:** Q (wingsuit, freefall only), J (jetpack) and U (neon) clash with nothing. On the pad, L3 is sprint plus wingsuit and D-pad down is horn plus jetpack; the jetpack refuses in a vehicle.
- **Multiplayer:** no new message types or modes.
  - Swimming is mode 0 plus flag 32768, which no other flag uses. The jetpack flies as mode 1.
  - The wingsuit travels in the `extra` field.
  - The tuned look is 15 bits shifted left by 1 in the descriptor's kindBits. Police status still comes from the vehicle type.
  - BIKESHOT's rider hits go in the existing `hi` event.
- **BIKES-MERGE fixes:**
  - The rotations in `rayRiders` and `saddlePoint` exactly match and invert stuntphys's pose (YXZ order; a bike only rolls on a curved ride).
  - `_knockStep`'s water check is guarded against death and clears the ragdoll.
- **Outbreak start and quit:**
  - Every world and district system (casino, marinas and the Gravity Yard included) is switched off and back on.
  - The garage's new `mpOff` setter works.
  - A rampage's loaned gun is always handed back before `combat.load(null)`.
- **WILD-MERGE resolutions:**
  - the police 1.2 m cuff band;
  - the F key order;
  - `rideY` with the stunt pose;
  - WORLD_SYSTEMS order: Rep and Achievements are built before the new systems that send them events;
  - the radio EVENTS list. It lacks casino's jackpot and heist, but casino's own branch never had them, so nothing was lost in the merge.
- **Event listeners:** Outbreak's handlers are hooked only once, the casino overlays remove theirs, and no new system adds listeners in update or start.

Edits outside my notes and report: none. Committed: only my notes, this report and the JSON.
