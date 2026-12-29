# BIKESHOT-FIX report

Branch wild/bikes (worktree /home/user/gta6-wild/bikes/vicehaven). All 8 findings were real: each was reproduced on the
unfixed code (the new bikeshot-test checks run with js/ stashed: 9 FAIL), and all are fixed.

## Findings
- **BSC-1 / R2 (one bug: blasts hurt Jay on a bike twice)** — real. Before: NPC frag at 2 m left 53 lost on foot but 100
  (dead) on a bike; 4 m 32 vs 72; his own frag at 1 m 54 vs 100 (dead: the below-Hard cap broken); two blast hits each.
  Fix: the bikes.js 'explosion' listener (bikes.js:1388) now only throws Jay off (`blastThrow`, bikes.js:1283), at the
  reach a blast has for him on foot (e.radius / 1.2, measured from his chest where he sits), with no damage. combat.js
  `blastDamage` (combat.js:1048) hurts him once, as on foot; it also throws him itself if no listener did (havoc-air.js
  emits r, not 1.2 r). If he was thrown by a blast this frame (`p._blastT`/`_blastDmg`, set in throwJay) it adds only what
  is above what the bike going up under him already took (BLOW_JAY 55) and keeps his ragdoll tumble. So his own rocket
  that wrecks his bike also stays under the 90 cap. After: 53/53, 32/32, own frag 54/54, own RPG wrecking the bike 54
  (cap kept), one blast hit each time. A car going up beside him throws him off his bike unhurt, as on foot it does nothing
  to him (car blasts never called blastDamage).
- **BSC-2 / R1 (crew on the back shoot Jay)** — real (regression). Before: real CrewBrain, hostiles behind: 4 of 4 own
  rounds hit Jay; 20 aimed rounds at targets behind / behind-left: 10 on Jay. Fix: npcFire ignores the shooter's own vehicle
  when it is a bike (combat.js:2040; cars unchanged, as the brief asks). After: 0 of 3 own rounds and 0 of 20 aimed.
- **BSC-3 (rockets / GL rounds pass through a rider's head)** — real. Before: the GL round at a stopped rider's head flew on
  past (no explosion near the bike in 1.2 s; both still seated). (The RPG in my geometry happened to dip into the box at
  0.9 m; CHECK's 5.4 m case flew 42 m on.) Fix: the projectile aim trace passes riders=true (combat.js:1783) and
  Thrown.update tests `rayRiders` in its vehicle loop (combat.js:163; not for limpets, which stick to the bike itself).
  After: RPG and GL both go off 0.4 m from the bike, both riders off (dead). Play test with the real keys and aim: RPG at a
  head 5.5 m off, explosion at the bike, 2 dead, wreck (looked at the screenshots).
- **R3 (MP remote blasts ignore spawn protection on a bike)** — real. Before: protected Jay on his bike was thrown and lost
  50. Fix: the listener leaves 'remote' blasts alone; mp-combat.js remoteBlast (405) lets Jay on his own bike through to
  the on-foot rules (protection, held, lastAttacker), and blastDamage throws him. After: unprotected 55 lost, kill credit to
  the sender; protected: stays on, unhurt.
- **R4 (MP 'hi' rider fallback dents with person damage)** — real: a pistol headshot that found the rider already off
  dented 887 of 1000. Fix: the shooter sends the rider hit with its point and head flag in the existing 'hi' fields
  (combat.js:1707, mp-puppets.js onDamage; no new message); the owner (mp-world.js:1271-1290) dents by amount x 0.45 and
  takes the headshot multiplier back out, and passes the hit (head flag) to the unseated rider. After: 89 = one body round.
- **R5 (fire pools never unseat a rider)** — real: riders sat in a molotov pool, untouched. Fix: the fire loop
  (combat.js:1970-1984) unseats the riders of a bike stopped or slow (< 5 m/s) inside the pool, with the fire's owner as the
  source; the crowd fire then burns them. Riding through, they ride on. Jay on his own bike now burns as on foot. After:
  both off and burning (34 hp after 3 s); play test with a real molotov: both off, fleeing at 35 hp (screenshot).

## Tests
- bikeshot-test: 39/39 (28 old + 11 new: sections 10-14 cover every finding). With js/ stashed: 9 of the new FAIL.
- Play (real keys): riding at 18.5 m/s, gang frag 2.5 m beside him: thrown, tumbling, 1 blast hit, 56 hp left (screenshot
  shows the tumble); RPG and molotov at a two-up bike as above. Scratch: .../scratchpad/BIKESHOT-FIX/play.mjs, shots/.
- smoke 73/73. save-test: all passed. mp-test --only 3,5,35: 43/44 then 44/44 (the one miss, "B sees the knock swing A under
  the canopy", is the parachute stream, untouched here; it passed on the rerun with no change).
- perf (medium, software rendering; machine shared): downtown 10.9 ms / 620 calls, onfoot 10.8 / 685, drive 8.2 / 491
  (BUILD after: 9.6/617, 9.6/653, 8.1/599). sim ms 2.1/2.3/0.7 (BUILD 2.1/2.0/0.9). The new code runs only when a
  projectile is in flight, a blast or a fire happens: no idle cost, no allocation per frame (one small hit object per MP rider
  hit), no new shaders.
- node --check on every touched file.

## Rough edges / notes
- Crew in a CAR still fire with ignoreVehicle null, as before (kept to "do not change car behaviour").
- In the test's crew run the CrewBrain fired only 3-4 times in 20 s at hostiles behind (they flee from the gunfire);
  the deterministic 20-round volley is the real check.

Files: js/combat.js, js/vehicles/bikes.js, js/mp-combat.js, js/mp-world.js, js/mp-puppets.js, tools/bikeshot-test.mjs.
