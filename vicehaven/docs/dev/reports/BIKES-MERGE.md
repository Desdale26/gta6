# BIKES-MERGE report: wild/bikes (BIKESHOT) merged into the main tree

**Status:** wild/bikes (b747138) is merged into the main tree (branch claude/eloquent-feynman-lfd2mh) on top of the six WILD merges. Git found no conflicts. Reading the code for clashes git can't see turned up two real joins between features, and both are fixed. Every test passes. Nothing is pushed. I left VH.VERSION, the What's new text, the one-time notice and the README bullets alone.

## Commits
| Commit | What |
|---|---|
| 2335dd3 | `git merge --no-ff wild/bikes` (no conflicts) |
| 8320902 | fix: hit volumes turn with a flipping bike; Jay knocked into deep water swims; bikeshot-test 15 and 16 |
| (this one) | this report, notes and perf files |

## Conflicts
None. Git auto-merged four files that both sides had changed:
- **combat.js:** BIKESHOT's rider trace, seat hits, blast, fire and npcFire changes sit beside swim's holstering, Outbreak's `noLoot` and the rampage loan in `serialize` / `load(keepWorld)`.
- **bikes.js:** stunts' one line, the `_attRoot` pitch in `_syncModel`.
- **feedback.js:** tune's tyre smoke, neon and horns sit beside BIKESHOT's smaller bike blast.
- **mp-puppets.js:** stunts' prevPitch, tune's look, swim and wings sit beside BIKESHOT's rider `onDamage`.

I read all four by hand, and `node --check` passes on every touched file.

## Clashes git didn't flag
**Fixed:**
1. **Stunts × BIKESHOT: riders couldn't be hit mid-flip.**
   - Cause: stuntphys.js draws a bike in a flip, round the loop or on the wall turned over as a whole (`_attRoot`). `rayRiders` still placed the rider's torso and head capsules upright, using only yaw and lean.
   - Effect: in a real backflip off the Colossus (Gravel Rat, real keys), a round at Jay's head as drawn missed: the old code returned -1. His head was 1.12 m *below* the bike.
   - Fix: bikes.js `rayRiders` now applies the bike's pitch (and roll on a curved surface) when `_attRoot` is set. Its early-reject sphere centres on the bike while it is turned.
   - New `Bike.saddlePoint()`: combat.js npcFire aims at the turned saddle, so police aim at where Jay actually is.
   - Remote bikes benefit too: mp-combat's `_traceRider` uses `rayRiders`, and remote flips arrive with their pitch.
2. **Boats × BIKESHOT: Jay thrown into water lay on the bottom.**
   - Cause: player.js `_knockStep` never checked for water.
   - Effect: thrown off his bike at Paloma Harbour's quay (by a blast, or by a crash), he tumbled down to the bay's bottom at -8 m, lay there 2.6 s, then rose. BIKESHOT adds more ways to be thrown, but the gap was there before it too.
   - Fix (player.js, 7 lines): a knocked Jay who reaches deep water goes into swim.js `checkAir`, gets a splash and swims. The ragdoll is cleared, and the dead are left alone.
   - After: swimming 0.6 s after the throw, never deeper than -2.5 m. The screenshot shows him treading water.

**Checked and fine:**
- **Stunt bail vs throwJay:**
  - A bad bike landing calls `v.crash()`, which calls `throwJay`.
  - `stuntphys.pre` drops the stunt state (wraps the flip angle, leaves the curved surface) once Jay is off: thrown, `fallOff`, or blown off by `explode`.
  - The street score loses the combo on `bike:thrown` with `player: true`, so a shot or blast throw counts as a wipe-out. An AI rider coming off doesn't affect it.
- **Tune:**
  - Bikes only take paint through `setColor`, which goes to `setDamage`, so the charred-wreck material still works.
  - No tuning row changes health or damage. engine/powerMul don't touch the damage numbers.
  - The lock-up clamps a stored bike's health to at least 150, the burning threshold.
- **Explosions from new features:**
  - Outbreak's bloater: no bikes in the arena.
  - The casino breach: damage 0.
  - havoc-air: radius r, already handled by blastDamage.
  - The jetpack and wingsuit cause no explosions.
- **Rampages and the horde:** gang fire uses npcFire, so a rider in the way comes off. Riders who come off are civilians, so rampage counts are unaffected.
- **Multiplayer:** no new message types.

## Tests
- **bikeshot-test:** 39/39 on the merge, then **42/42** after the fix (new: the mid-backflip head hit, the saddle aim 0.22 m from his chest, and swimming at the quay).
- **Team and old-game suites:**
  - stunts-test 45/45
  - smoke 73/73 (798 draw calls)
  - save-test 26/26
  - outbreak-test 43/43
  - tune-test 43/43
  - boats-test 31/31
  - sky-test 60/60
  - casino-test 59/59
  - para-test 100/100
  - dry-run --dlc 51/51
  - validate-story: 0 problems, 1 warning (the old one)
- **mp-test --only 3,5,16,35:**
  - First run 49/50. Check 16 stage 2 had one street puppet 1.06 m off, against a 1 m limit.
  - Rerun 50/50. That check is street sync, which BIKESHOT doesn't touch.

## Play check (real keys; aim pointed as bikeshot-test does)
Scripts: scratch x1, x2, x3.
- **A traffic rider in live downtown traffic:**
  - Shot off with one pistol round at 27 m.
  - Their pillion came off with them.
  - The bike went down (fallen 1).
- **A Roadhog and a pistol:** on fire after 10 rounds, wrecked after 12. The screenshot shows it burning.
- **The Gravity Yard:**
  - A Gravel Rat backflip off the Colossus landed clean: BACKFLIP x2, 3,463 points.
  - Over-rotated (30 m/s, S held 1.2 s): `stunt:air` crash, then `bike:thrown` and `stunt:crash`. Jay flew over the bars, and the bike lay down with no rider left to hit. Screenshots looked at.
- **Police at heat 3, Jay stopped on a Kestrel:**
  - 17 rounds hit him and 6 hit the bike (still 830/1000).
  - Killed at 69 s. His body came off and the bike went down.
  - In one earlier run, two officers stood 14 m away for 40 s without firing: `canSee`, police.js, which nothing here changed.

## Perf (perf.mjs medium; "WM" = a bundle of 388bec8, the WILD-MERGE tree)
| spot | run 1 (WM first) ms / calls | run 2 (now first) ms / calls |
|---|---|---|
| downtown | 12.7 → 13.4 / 614 → 620 | 12.4 vs 11.7 / 627 vs 622 |
| onfoot | 13.3 → 12.6 / 639 → 611 | 13.1 vs 13.3 / 597 vs 661 |
| drive | 9.8 → 10.4 / 490 → 489 | 9.2 vs 10.1 / 494 vs 605 |
| stuntpark | 12.2 → 11.8 / 544 → 538 | 12.2 vs 11.9 / 536 vs 546 |

**Reading the numbers:**
- **Drive's 605 in run 2:** I checked it with a drive-only run, now / WM / now / WM: 489, 490.5, 487.5, 495.5. The 605 was traffic randomness.
- **Timing:** milliseconds swing both ways within ±0.7 ms with the run order. Sim time is about equal: 2.3–3.05 ms now against 2.4–2.7 ms for WM (drive 1.0–1.1 both).
- **Draw calls:** within traffic noise, and every view is under 680. WILD-MERGE's numbers (downtown 604–625, onfoot 672, drive 492, stuntpark 532) still hold.
- **Cost:** BIKESHOT adds no idle work. The `rayRiders` change only costs anything while a bullet passes within 2.2 m of a bike.

Files: docs/dev/perf/bikes-merge{,-rev,-drive}.{md,json}.

## Rough edges seen, not merge bugs (for the lead and WILD-FIX)
- **A riderless bike flying into the bay** keeps about 20 m/s until it sinks. One hit a swimming Jay: swim.js `_struck` gives him 0.6× its speed, and he glides about 40 m at 1.7 m/s² (boats).
- **Jet skis:** their riders still can't be shot off (they are boats; BIKESHOT is motorbikes only).

## Files I edited
- js/vehicles/bikes.js (`rayRiders`, `saddlePoint`)
- js/combat.js (npcFire's saddle aim)
- js/player.js (`_knockStep` into water)
- tools/bikeshot-test.mjs (sections 15 and 16)
- this report, docs/dev/notes/BIKES-MERGE.md, and the perf files
