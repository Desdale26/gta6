# STUNTS-REVIEW report

I reviewed STUNTS-BUILD's diff on wild/stunts (43016c9) against 8b89f01, reading the code only. I used no browser and changed no game files. Below are 14 findings, most serious first. Each one gives file:line and how to trigger it. Details are in STUNTS-REVIEW.json.

## High
1. **New Game keeps the old game's stunt progress.**
   - main.js `newGame` → `_resetWorld` (main.js:558) only calls each system's `reset()`. It never calls `load()`.
   - The other saved systems clear their state in `reset()`: rep.js:620, stashes.js:569, dailies.js:588. The new ones don't:
     - Rampages.reset (rampages.js:578) keeps `done`.
     - GravityYard.reset (stuntpark.js:818) keeps best, runs and medals.
     - StreetScore.reset (streetscore.js:542) keeps bests and totals.
   - **Trigger:** finish a skull and win a medal, quit to the title, start a New Game.
   - **Result:** that skull is missing, the phone says "1 of 12", the medal pays only $150, and the first autosave writes all of this into the new save.

## Medium
2. **Online, other players' cars flicker when far off level.**
   - mp-puppets.js `fixed()` (256-307) sets prevPos and prevYaw but never prevPitch or prevRoll. Those stay 0 from `place()` (vehicle.js:203).
   - `pose()` (stuntphys.js:506-509) blends from 0 to the real pitch by the render alpha.
   - So a remote car on the loop, mid-roll or on two wheels is drawn at a random fraction of its real attitude every frame, swapping between the whole-car and body-only paths.
3. **Half the rampages target Jay's allies.**
   - The Lantern Kings are led by Teo, Jay's friend (story.js:32). They are `hostile: false` all through the story (story-act2.js:366, story-act3m23.js:106 and 484).
   - Yet 6 of the 12 rampages are massacres of Kings (rampages.js:40-45).
   - "Lights Out" is at lantern_alley. That is turf war 1's start point, where Jay defends the Kings' lanterns (story-extras.js:743), so the skull sits on that job's marker.
4. **Rampage gang cars keep two flags after the run.**
   - They get `plow = true` and `noEnter = true` (rampages.js:378-379). `_end` (513-528) never clears them.
   - The cars go back to traffic and shove other cars with 6× mass (vehicles.js:430-437). Jay can't carjack them (vehicles.js:628).
5. **Ending a rampage wipes the street.**
   - `_end` calls `combat.load(was)` (rampages.js:497). That disposes every dropped pickup and clears all fires and anything thrown that is still in the air (combat.js:2110-2116, 2054).
   - On a win, the cash, armour and guns the last kills dropped vanish at once.
6. **Street score money has no rate limit (balance; plausible, not played).**
   - $1 per 40 points, capped at $2,500 a combo (streetscore.js:249) but not over time.
   - At x10, drifting at about 25° and 15 m/s (streetscore.js:339) reaches 100k points in about 80 s. That is roughly $1,900 a minute, anywhere.
   - For comparison, the $300k Meridian Suites pays $8,000 every 8 minutes, about $1,000 a minute (properties.js:43, 32).

## Low
7. **A rampage can become impossible to finish.** Kills that don't count still use up the spawn cap of n+10 people or n+6 cars (rampages.js:395, 365). That means wrong-gun kills, or shooting in a run-over rampage. After 10 wasted, nobody spawns until the timer runs out.
8. **Kill rampages accept run-overs.** With the SMG or pistol rampages, the lent gun stays selected in a car (combat.js:1505), so `kind 'impact'` kills count (rampages.js:427).
9. **Anything gained during a rampage is lost.** Gun-shop buys (gunshops.js:721-730, which has no busy check) and picked-up guns are overwritten when the old kit comes back (rampages.js:250 and 494-498).
10. **The loop camera can fire elsewhere in the city.** `camW` is a module-wide value (stuntphys.js:526). It only fades while Jay is driving (camera.js:247) and is never reset. If he bails out, dies or quits on the loop, the next car he drives anywhere pulls the camera toward the loop for about 0.5 s.
11. **A car spins backwards after a mid-air bail-out.** Bailing out is allowed in the air (vehicles.js:771). Pitch and roll are only wrapped in `land()`, and only for Jay's car (stuntphys.js:255). So a car left mid-flip lerps from about 6 rad back to level and visibly turns backwards.
12. **The "Finish a rampage" Daily can be offered online.** Its `need` (dailies.js:196) has no MP check, but rampages are inert online. Dailies run online, and gravity_medal at line 193 does have the check.
13. **Rampages and Gravity Yard runs can start during an odd-job shift.** Neither busy check looks at `oddJobs.shift` (rampages.js:164, stuntpark.js:692). fasttravel.js:575 treats a shift as busy.
14. **Bailing out banks the combo.** Leaving the car banks the combo (streetscore.js:322), so bailing just before a crash or explosion keeps it.

## Checked and fine
- Old saves load (every new `load` copes with undefined data).
- A save made mid-rampage stores Jay's own guns (combat.js:2088).
- Quitting to the title, death and arrest all bring the old kit back.
- No new server messages.
- The scratch state in stuntphys.js is allocation-free.
- No game data with coordinates was inside the replaced block.
