# STUNTS-FIX report (worktree /home/user/gta6-wild/stunts/vicehaven, branch wild/stunts)

I checked every STUNTS-CHECK finding (C1-C6) and every STUNTS-REVIEW finding (R1-R14; C2 is R1 seen in play) against the code and in headless play, and fixed all 19 that were real. All are fixed; none was "not real" and none is left. Every browser run went through /home/user/gta6-wild/vb. Commits on wild/stunts, after 6e3d413: the fixes in four commits, then notes, perf and this report.

## Findings

### STUNTS-CHECK
- **C1 (high) No roll or flip could be landed; tricks off the Colossus wrecked the car → fixed.**
  - Confirmed first: 0 rolls landed in a sweep like the checker's.
  - The cause: the air rates were too slow for the park's air time, and the car kept spinning after the key was let go.
  - The fix (js/stuntphys.js):
    - Rates are now roll 7.6 rad/s, pitch 5.8 (car) and 6.0 (bike) (:71). Air control starts within 0.05-0.2 s of take-off, and the ease is faster.
    - New `finish()` (:78): when the key is let go, the car carries on to the next upright if it is past halfway, or goes back if not. Holding the key into the ground is still a crash landing.
    - The roll tolerance on landing is now 1.25 rad.
    - A crash landing costs 80 + 11 × impact (:317), about 220 off the Colossus.
  - In play (real keys, tools/stunts-test.mjs and scratch f1/f6):
    - Twister at 24 and 30 m/s, A or D for 0.3-1.4 s: roll landed, no damage.
    - Colossus, A, D, S or W for 0.3-1.0 s: every roll and flip landed, 46-62 damage (the same as flying it straight).
    - Holding the key through the landing gives a crash landing at about 290, and the car is not wrecked.
    - The Twister at 18 m/s (0.85 s in the air) is still too short for a roll. That is skill, not a bug.
- **C2 (high) New Game kept stunt progress → fixed (with R1).**
- **C3 (medium) The half-pipe threw the car out over its end → fixed.**
  - The pop over the lip is capped at 8 + (v-8) × 0.1 m/s (stuntphys.js:487). That is 3-5 m over the lip, where it used to be 12-18 m.
  - Above the lip the car is held over the pipe (stuntpark.js:129 edge).
  - The real fault was below the lip: a car riding the curved wall off the end of the pipe flew 56 m. Each curved wall now has a visible acid-yellow rail at both ends (`endRail`, :255, with walker colliders). A car that reaches a rail loses its along-the-pipe speed into it and turns back into the pipe. The flat floor stays open for driving in and out.
  - In play (f5c): 5 slanted flat-out entries all stayed in the pipe, topping out at 10-11.6 m (the lip is at 6.65 m), with no crash.
- **C4 (medium) A key held from a ride became full air input → fixed.**
  - `detach(v, 'air')` now marks held W/S and A/D as ignored until they are let go, as at a ramp lip (:430).
  - A car leaving a wall or the top of the loop now rights itself in the air.
- **C5 (medium) Run-outs ended in walls → fixed.**
  - Every tyre stack is now soft. `tyreHit` (stuntpark.js:366) is a collider `onHit` that cuts the speed into the tyres to 5.5 m/s and takes 45% off a scrape.
  - New tyre walls:
    - along the Colossus's north side, x -1268..-1226 and -1207..-1186 at z -697.1 (the loop's exit lane and the half-pipe's south exit)
    - along the north fence opposite the Wall of Death's exit, x -1176..-1155 at z -860.4
  - In play with W held:
    - loop exit: stopped at z -699.7 with 0 damage, and the combo survived (it banked 43,680)
    - Wall of Death exit: 77 damage
    - Colossus run-off: 62 damage, which includes the landing
- **C6 (low) A wreck ended the run as "You got out" → fixed.** A wrecked car now ends the run as a finished run (stuntpark.js:765): a 'Wrecked!' card with the banked score, and the medal and best count. In the test, a car blown up at 20,000 points won bronze.

### STUNTS-REVIEW
- **R1 (high) Progress survived a New Game → fixed.** `reset()` now clears the Gravity Yard's best, runs and medals, the street score's bests and totals, and the rampage skulls done. A load still restores them, because reset runs first. Tested in play: a new game after 85,000 / 100,000 / 1 skull starts from zero.
- **R2 (medium) Remote cars flickered → fixed.** mp-puppets.js:260 now sets prevPitch and prevRoll each step. This is checked by reading the code only; I did not test it live online.
- **R3 (medium) Six rampages targeted the Kings → fixed.**
  - Those six now fight Halberd Security, the story's enemy: grey ironclads, pistols, SMGs and shotguns (rampages.js:35).
  - The ids are kept, so old saves still match.
  - Lights Out moved from lantern_alley (the turf-war marker) to halberd_depot.
  - Crown Jewels is now called Signal Failure.
  - Seen in play: the Fish Supper card says "10 Halberd Security", and the spawns are faction halberd.
- **R4 (medium) Rampage cars kept plow and noEnter → fixed.** `_end` clears both (:557).
- **R5 (medium) Ending a rampage wiped the street → fixed.** `combat.load(data, keepWorld)` (combat.js:2110) hands the kit back without clearing drops, fires or anything thrown. Tested: a dropped pickup survives.
- **R6 (medium) Street-score cash had no rate limit → fixed.** Cash now comes from a purse of $3,000 that refills at $400 a minute (streetscore.js:42). When it runs dry the meter says "CASH TAPPED OUT". Tested: four 100k combos paid $2,700, $300, $0, then $400 a minute later.
- **R7 (low) Wasted kills soft-locked the spawn cap → fixed.** Kills that don't count (the wrong gun, not Jay's, a car removed without being wrecked) no longer use up the cap (:395, :425).
- **R8 (low) Kill rampages counted run-overs → fixed.** They are now refused (:460). Tested: got 0, wasted 1.
- **R9 (low) Guns gained during a rampage were lost → fixed.** `kitOf`/`addGains` (:97) keep new guns and ammo for other pools. The loaned gun's own pool shows "Full" in the gun shop. Tested: a rifle picked up was kept and the minigun went back.
- **R10 (low) The loop camera fired elsewhere → fixed.** camW resets after a gap or in a different car (stuntphys.js:577). Tested (f3): after bailing at the top of the loop, the next car's camera was 6.8 m behind from the first frame.
- **R11 (low) A car left mid-flip spun backwards → fixed.** `pre()` wraps the attitude of a car Jay is no longer driving. Tested: pitch 5.6 wrapped to -0.61, then went to 0 the short way.
- **R12 (low) The rampage Daily could be offered online → fixed.** It now checks for Multiplayer (dailies.js:196).
- **R13 (low) Runs could start during an odd-job shift → fixed.** Both busy checks now look at `oddJobs.shift`.
- **R14 (low) Bailing out banked the combo → fixed.** Leaving a car that is moving faster than 6 m/s, or in the air, loses the combo ("BAILED"). Tested.

## Tests
- tools/stunts-test.mjs: 44/44 (it was 30 checks). The 14 new checks cover:
  - landed rolls and flips, and a held roll that crash-lands
  - the pipe's end
  - held keys after leaving a ride
  - the tyre walls at the three run-outs
  - the wreck result
  - the purse, and bailing out
  - run-over kills, gains, drops and car flags after a rampage
  - a new game resetting progress
- See also the CHAIN results at the end.

## Performance
tools/perf.mjs, medium, back to back against 6e3d413:
- drive: 464 → 490 calls, 7.4 → 7.5 ms
- stuntpark: 543 → 539 calls, 8.7 → 8.4 ms

The full run (docs/dev/perf/stunts-fix.md):
- downtown 624 calls / 12.2 ms
- cindercreek 594
- gateway 627
- stuntpark 517
- drive 577: the drive's count swings 464-577 between runs with the traffic

All are under 1,000. The tyres and rails merge into existing chunk surfaces: no new meshes, lights or materials, and there is nothing per frame.

## Screenshots looked at
In the scratch folder (STUNTS-FIX/shots, sheet1.png, sheet2.png):
- the car mid-roll and landed (BARREL ROLL +1,500)
- the Colossus backflip upside down and landed (BACKFLIP +1,300, the Barrel Roll achievement)
- the loop's tyre wall coming up and the car caught against it
- the pipe's end rails
- the Wall of Death tyres
- the Colossus tyre row
- the Halberd rampage card

## Edits outside the feature files
- combat.js: `load(data, keepWorld)`
- mp-puppets.js: 4 lines
- dailies.js: 1 line

## Still rough
- The rampage card can still cover the new-game "Getting started" checklist (the builder's note).
- Driving straight through the pipe flat out runs on to the Colossus tyres. That is safe now.

## Suggested What's new (replaces the stunts lines)
- Barrel rolls and flips: press A/D or W/S in the air and let go, and the car finishes the turn. Land the Twister's roll, or flip off the Colossus.
- Twelve red skulls are hidden on Halberd and Salts turf.
