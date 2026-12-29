# STUNTS-CHECK report (play-test, worktree /home/user/gta6-wild/stunts/vicehaven, branch wild/stunts)

I play-tested STUNTS-BUILD's work at 43016c9 in headless play, with real key presses through `tools/headless.mjs`. Every browser run went through `/home/user/gta6-wild/vb`. I changed no game or tool file. The usage limit stopped me once; this run picked up from my notes.

Scratch scripts, logs and screenshots are in `/tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/STUNTS-CHECK/` (s1..s18 `.mjs`/`.log`, `shots/`, contact sheets c4..c6, `perf/`). The findings are also in STUNTS-CHECK.json next to this file.

## Findings (real problems, most serious first)

### 1. HIGH: no barrel roll or flip can be landed in the park, and any trick off the Colossus damages or wrecks the car
- **What I tried (s12, s13).** 36 attempts with real keys. None landed a roll or a flip (`stunt:air` gave `rolls 0, flips 0` every time):
  - the Twister at 18, 24 and 30 m/s, holding A for 0.4 to 1.4 s
  - the Colossus with nitro, holding A, S or W for 0.6 to 1.5 s
  - the Colossus without nitro, holding A, D, S or W for 0.4 to 1.0 s, in both the drifter and the vireo
- **Air time is too short.**
  - The Colossus gives 1.2 to 1.43 s in the air; the Twister gives 0.85 to 1.0 s.
  - A roll ramps up from `smoothstep(0.2, 0.45, airTime)` to at most 4.6 rad/s (stuntphys.js:132 and 142). Landing counts only within 1.15 rad of level (stuntphys.js:267).
  - So a full roll needs about 1.7 s of air, which no ramp in the park gives.
- **Every trick key off the Colossus is a crash landing.**
  - A tap of A, D or S costs 254 to 424 car health.
  - A for 1.0 s or W for 0.5 s costs 1,000 (919 in one W run), which wrecks the car.
  - Flown straight, the jump costs 0 to 15 health.
- **What the player loses.**
  - The headline "barrel rolls and flips (A/D and W/S in the air)", the BARREL ROLL / FRONTFLIP / BACKFLIP tricks and the `barrel_roll` achievement can't be earned in the stunt park.
  - The giant ramp scores 789 to 943 points flown straight. One loop scores 7,500.
- **Why the builder's test missed it.** stunts-test only checks that the roll angle passes 0.7 rad (stunts-test.mjs:163-164). It never checks that a roll is landed.
- **The run that showed it (s10).** I did laps of the loop and a Colossus A-roll:
  - car health went 1000 → 746 → 491 → 237, and the 4th landing blew the car up with Jay inside
  - see finding 6 for what happened to the run.

### 2. HIGH: new game keeps the Gravity Yard and street-score progress (confirms STUNTS-REVIEW #1 in play)
- **What I did (s18).** I loaded a state with a Gravity Yard best of 52,000, 4 runs, bronze and silver, and street-score bests, then quit to the title and started a New Game.
- **Result.**
  - In the new game, `gravityYard.best` is still 52000, the medals are still bronze and silver, and `runs` is still 4.
  - `streetScore.best.combo` is still 99999 and `totals.banked` is still 123456.
  - The new game's first save contains all of this.
- **Cause.** stuntpark.js:818 and streetscore.js:542 `reset()` don't clear them.
- **Not tested.** The rampage half of #1: the state I injected used the wrong format (`load` wants `done` as an array), so I didn't test skulls.

### 3. MEDIUM: the half-pipe throws the car out over its end, 20 m up
- **What happens.**
  - Over the lip, the speed carried up is cut to `10 + (v-10)*0.3` m/s (stuntphys.js:443). At 29 to 40 m/s that's still 12 to 18 m above the 6.5 m lip: y 18.9 with plain W (s3) and 20+ with nitro (s2), not "a few metres".
  - Up there the car keeps moving along the pipe. If it passes `s > L` it detaches as `air` outside the pipe (stuntpark.js:130).
- **What I saw (s2, vireo).** Driving in at the north end with nitro and steering right once, the car went over the lip at z -776, two metres from the end (-774). It flew 20 m up outside the pipe and crash-landed with 1 flip: car health 1000 → 200.
- **How to trigger it.** Drive up either wall in the last third of the 58 m pipe at speed. At 30 m/s the whole pipe takes 2 s.
- **Screenshot.** s3-pipe shows VERT AIR 12.3 m.

### 4. MEDIUM: a key held from a ride turns into air input when the car leaves the ride
- **Code.**
  - `detach(v, 'air')` sets `S.wasAir = true` and `airTime = 0.6` (stuntphys.js:378-388).
  - So `air()` skips its takeoff block, which sets `holdP` and `holdR` (stuntphys.js:115-130).
  - `k` is already 1, so W held from the pipe or the wall is a full nose-down input straight away.
- **Play.** In s2, the exit over the end of the pipe with W held gave `flips 1`, a crash landing and `stunt:crash landing`.
- **Why it matters.** At takeoff from a ramp, held keys are ignored on purpose. Leaving a ride should do the same.

### 5. MEDIUM: run-outs end in walls if the throttle stays down
- **Loop (s3).** Jay has to hold W all the way round. Kept held, the exit lane runs from x -1260.5 straight into the side of the Colossus at (-1260.5, -698.2):
  - the car hits at 48 m/s and drops from 1000 to 350 health
  - this happened from all three run-ups (10, 16 and 22 m)
- **Wall of Death exit with W held (s3).** The car hits the north fence at (-1166, -858.5) at 37 m/s: 1000 → 350 health, and `streetscore:lost 864`.
- **The Colossus with W held after touchdown (s2).** The car hits the east fence at 48 to 52 m/s:
  - the drifter dropped from 965 to 315 health
  - the vireo dropped from 850 to 200, then exploded, and Jay was knocked out (s2-mega-vireo)
- **Braking works (s3).**
  - From the loop exit the car stops at z -747 to -757.
  - From a Colossus touchdown it stops at x -1152 (x -1124 with nitro), still on the landing.
- **Why it's still a problem.** The player gets about 2 s from the side-on loop camera to a solid wall. The builder noted the loop exit ("room to brake"), but at the throttle the park is built to need, every exit ends in a big hit.

### 6. LOW: a wrecked car ends the two-minute run with "You got out", and the score is thrown away
- **What happened (s10).** I drove through the arch and played. The car blew up on a crash landing with 34,730 points on the board, which is past bronze (15,000).
- **Result.**
  - The run ended with the notice "You got out: the run is over." (stuntpark.js:698).
  - There was no result card, no medal and no best.
  - Jay never pressed F: he was knocked out in the blast.
- **Expected.** A wreck should end the run as a finished run, or at least say what happened.

## What I checked and found fine
- **The park.**
  - The arch from Freight Road at (-1074, -871) starts the run.
  - Pause freezes the clock (no time lost over 5 s paused).
  - F mid-run ends it and hides the HUD.
  - Dying on the loop ends the run, Jay respawns, and the next car's camera is normal (6.3 m behind; no loop pull).
- **The loop.** It goes right round from standing starts 10 to 22 m out and from the north fence.
- **The Colossus flown straight** is clean (0 to 15 health lost) and stops on the landing when braked.
- **Wall of Death** riding works.
- **Run-ups.** W plus nitro takes the drifter from 0 to 30 m/s in 2.8 s, so the run-ups are long enough.
- **Street score.**
  - A wheelie scores (WHEELIE 767, banked).
  - Drifts score when W is held through the handbrake: 133 to 379 points at 18 to 26 m/s.
  - The meter, banking and the "CRASHED · 864 LOST" card all show.
- **Rampages.**
  - All 12 skulls can be reached on foot from most directions (s7).
  - The car rampage Repo Men was won with real aiming (s16): 6 cars in about 100 s, $3,000 plus the `rampage_one` achievement. Jay's kit came back exactly and the wanted level was 0 afterwards.
  - The kill rampage Cut! Print! counted every kill (source player, pistol).
  - Death, running out of time and quitting to the title all end the run cleanly: kit restored exactly, card hidden, gang members removed (s14-s18).
- **Performance** (tools/perf.mjs, medium, src, 4 frames × 4 directions, the builder's route; ms are relative under swiftshader):

  | spot | frame ms | draw calls | builder after |
  |---|---|---|---|
  | downtown | 12.8 | 623 | 11.1 / 629 |
  | drive | 8.5 | 487 | 8.5 / 490 |
  | cindercreek | 8.8 | 593 | 9.4 / 595 |
  | gateway | 9.1 | 639 | 10.0 / 640 |
  | stuntpark | 8.9 | 513 | 10.6 / 503 |

  This matches the builder's after-numbers within noise. Every spot is under 1,000 draw calls.

## Not verified by me
- **Winning a kill rampage.** My simple bot got 3 to 7 of 15 in 2 minutes because the gang holds cover 13 to 17 m out. That's a limit of the bot, so I don't count it as a finding. Nobody has won a kill rampage by play: stunts-test deals the kills directly.
- **A splat rampage.** My driving bot got stuck.
- **Street-score money per minute** (STUNTS-REVIEW #6).
- **Multiplayer live.** By code, the skulls hide and runs end when `mp.active` is set.
