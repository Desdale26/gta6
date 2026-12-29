# STUNTS-FIX report (worktree /home/user/gta6-wild/stunts/vicehaven, branch wild/stunts)

I checked every STUNTS-CHECK finding (C1-C6) and every STUNTS-REVIEW finding (R1-R14; C2 is R1 seen in play) against the code, then in headless play with real keys. All 19 were real and all are fixed; none is "not real" or "left". Every browser run went through /home/user/gta6-wild/vb. The work is in five fix commits on wild/stunts after 6e3d413, plus notes, perf and this report.

## STUNTS-CHECK
- **C1 (high) No roll or flip could be landed; any trick off the Colossus hurt or wrecked the car → fixed.**
  - I confirmed it first: no roll landed in a sweep like the checker's.
  - Cause: the air rates were too slow for the park's air time, and a car kept spinning after the key was let go.
  - The fix is in js/stuntphys.js.
    - New rates (:72): roll 7.6 rad/s, pitch 5.8 (car) and 7.6 (bike). Air control starts within 0.05-0.2 s of take-off, and the ease is quicker.
    - New `finish()` (:82): let go mid-trick and the car finishes it, on to the next upright past halfway or back if not. `timeLeft()` (:95) estimates the time to landing from the ground under the car or a little ahead, so a trick the car can't complete in time backs out.
    - Holding the key into the ground is still a crash landing. The roll tolerance at landing is 1.25 rad. A crash landing costs 80 + 11 × impact (:336), about 220 off the Colossus.
  - In play (real keys; stunts-test, and scratch f1 and f8n):
    - Twister at 24 or 30 m/s, A or D for 0.3-1.4 s: roll landed, no damage.
    - Colossus, A, D, S or W for 0.3-1.0 s: every roll and flip landed, with the same 46-62 damage as flying it straight.
    - A key held through the landing: a crash landing at about 290 damage, not a wreck.
    - Dirt bike with nitro (1.8 s in the air): backflip and front flip landed.
    - Still not possible, which is skill rather than a bug: the Twister at 18 m/s (0.85 s in the air), and the bike without nitro (0.93 s; it backs out safely).
- **C2 (high) New Game kept stunt progress → fixed (with R1).**
- **C3 (medium) The half-pipe threw the car out over its end → fixed.**
  - The pop over the lip is capped at 8 + (v-8) × 0.1 m/s (stuntphys.js:506). That is 3-5 m over the lip, where it was 12-18 m.
  - Above the lip, the car is held over the pipe (stuntpark.js pipeEl.edge).
  - The real fault was below the lip: a car riding the curved wall off the end of the pipe flew 56 m. Each curved wall now has a visible acid-yellow rail at both ends (`endRail`, :255), with walker colliders. A car reaching a rail loses its along-the-pipe speed and turns back into the pipe. The flat floor stays open for driving in and out.
  - f5c: five slanted flat-out entries all stayed in the pipe, topping out at 10-11.6 m (the lip is at 6.65 m), with no crash.
- **C4 (medium) A key held from a ride became full air input → fixed.**
  - `detach(v, 'air')` (:449) ignores W/S and A/D held from the ride until they are let go, as at a ramp lip.
  - A car leaving a wall or the top of the loop now rights itself in the air.
- **C5 (medium) Run-outs ended in walls → fixed.**
  - Every tyre stack is now soft. `tyreHit` (stuntpark.js:366), a collider `onHit`, cuts the speed going into the tyres to 5.5 m/s and takes 45% off a scrape.
  - New tyre walls:
    - along the Colossus's north side, x -1268..-1226 and -1207..-1186 at z -697.1 (the loop's exit lane and the half-pipe's south exit)
    - along the north fence opposite the Wall of Death's exit, x -1176..-1155 at z -860.4
  - Results with W held:
    - Loop exit: stopped at z -699.7 with 0 damage, and the combo survived (it banked 43,680).
    - Colossus run-off: 62 damage, which includes the landing.
    - Wall of Death exit: 77 damage. That is the drop off the end of the bank (a landing at 13.7 m/s, f7), not the tyres, which were hit at 3.1 m/s for nothing. It used to be 650.
- **C6 (low) A wreck ended the run as "You got out" → fixed.** A wrecked car now ends the run as a finished run (:767), with a "Wrecked!" card. The banked score's medal and best count. Tested: a car blown up at 20,000 points won bronze.

## STUNTS-REVIEW
- **R1 (high) New Game kept stunt progress → fixed.**
  - `reset()` now clears the Gravity Yard best, runs and medals, the street score's bests and totals, and the skulls done.
  - Saves still load, because reset runs before load.
  - Tested: after 85,000 / 100,000 / 1 skull, a new game starts from zero.
- **R2 (medium) Remote cars flickered online → fixed.** mp-puppets.js:260 sets prevPitch and prevRoll each step. Checked by reading the code; not tested live online.
- **R3 (medium) Six rampages targeted the Kings → fixed.**
  - Those six now fight Halberd Security, the story's enemy: grey ironclads, pistols, SMGs and shotguns (rampages.js:35).
  - The ids are kept, so saves still find them.
  - Lights Out moved from lantern_alley (the turf-war marker) to halberd_depot.
  - Crown Jewels is now called Signal Failure.
  - Seen in play: the card reads "10 Halberd Security" and the spawns are faction halberd.
- **R4 (medium) Rampage cars kept plow and noEnter → fixed.** `_end` clears both. Tested.
- **R5 (medium) Ending a rampage wiped the street → fixed.** The kit comes back through `combat.load(data, keepWorld)` (combat.js:2110). Drops, fires and anything thrown stay. Tested: a dropped pickup survives.
- **R6 (medium) Street-score cash had no rate limit → fixed.**
  - Cash comes from a purse of $3,000 that refills at $400 a minute (streetscore.js:42).
  - When the purse runs dry, the banner says "CASH TAPPED OUT".
  - Tested: four 100k combos paid $2,700, $300, $0, then $400 a minute later.
- **R7 (low) Wasted kills soft-locked the spawn cap → fixed.** Kills that don't count no longer use it up: the wrong gun, not by Jay, or a car removed without being wrecked.
- **R8 (low) Kill rampages counted run-overs → fixed.** They are now refused. Tested: got 0, wasted 1.
- **R9 (low) Things gained during a rampage were lost → fixed.**
  - `kitOf`/`addGains` keep new guns and any ammo gained for other pools.
  - The loaned gun's own pool shows "Full" at the gun shop, so it can't be bought.
  - Tested: a rifle picked up was kept, and the minigun went back.
- **R10 (low) The loop camera fired elsewhere → fixed.** camW resets after a gap or in a different car (stuntphys.js:596). Tested (f3): after bailing at the top of the loop, the next car's camera was 6.8 m behind it from the first frame.
- **R11 (low) A car left mid-flip spun backwards → fixed.** `pre()` wraps the attitude of a car Jay isn't driving. Tested: 5.6 rad became -0.61, then went to 0 the short way.
- **R12 (low) The rampage Daily was offered online → fixed.** It has an MP check (dailies.js:196).
- **R13 (low) Runs started during odd-job shifts → fixed.** Both busy checks include `oddJobs.shift`.
- **R14 (low) Bailing out banked the combo → fixed.** Leaving a car moving at over 6 m/s, or in the air, loses it ("BAILED"). Tested.

## Tests and checks
- **tools/stunts-test.mjs:** 45/45. It had 30 checks; the new ones cover:
  - landed rolls and flips, a held roll that crash-lands, and bike flips
  - the pipe's end
  - keys held from a ride
  - the three tyre walls
  - the wreck result
  - the purse and bailing out
  - run-overs, gains, drops and car flags after a rampage
  - a new game resetting progress
- **smoke:** 73/73 (797 draw calls).
- **save-test:** passed.
- **mp-test --only 3,35:** 32/32.
- **validate-story:** 0 problems, 1 warning (book_van, which was already there).
- **dry-run --dlc:** 51/51.
- **solidity:** the pipe ends and the Wall of Death tyres are clean. The Colossus side has 1 INVISIBLE cluster at (-1259, -699): the builder's rail collider (stuntpark.js buildMega). It is pre-existing: 27 hits on 6e3d413, 18 now.
- The smoke, mp-test and save-test reruns on the final code are listed in the notes.

## Performance
tools/perf.mjs, medium preset:

| spot | 6e3d413 (back to back) | now (back to back) | full run (docs/dev/perf/stunts-fix.md) |
|---|---|---|---|
| downtown | – | – | 624 calls / 12.2 ms |
| drive | 464 calls / 7.4 ms | 490 calls / 7.5 ms | 577 calls |
| cindercreek | – | – | 594 calls |
| gateway | – | – | 627 calls |
| stuntpark | 543 calls / 8.7 ms | 539 calls / 8.4 ms | 517 calls |

- The drive's draw calls swing from 464 to 577 between runs with the traffic.
- Every spot is under 1,000 draw calls.
- The tyres and rails merge into existing chunk surfaces: no new meshes, lights or materials.
- The only per-frame cost added is one ground query per substep, and only while Jay's car is finishing a trick in the air.

## Screenshots I looked at
In the scratch folder (STUNTS-FIX/shots, sheet1.png, sheet2.png):
- the car mid-roll and landed (BARREL ROLL +1,500)
- the Colossus backflip upside down and landed (BACKFLIP +1,300, and the Barrel Roll achievement)
- the loop's tyre wall coming up, and the car caught against it
- the pipe's end rails
- the Wall of Death tyres and the Colossus tyre row
- the Halberd rampage card

## Edits outside the feature files
- combat.js: `load(data, keepWorld)`
- mp-puppets.js: 4 lines
- dailies.js: 1 line

## Rough
- The rampage card can cover the new-game Getting started checklist (from the builder's notes).

## Suggested What's new
- Barrel rolls and flips: press A/D or W/S in the air and let go, and the car finishes the turn. Roll off the Twister, flip off the Colossus (with nitro on a bike).
- Twelve red skulls are hidden on Halberd and Salts turf.
