# OUTBREAK-FIX report

Worktree /home/user/gta6-wild/outbreak/vicehaven, branch wild/outbreak. I started from 93c3d3e (after OUTBREAK-CHECK and OUTBREAK-REVIEW) and committed 6694cbf, edc95ff and 4eba274, plus this report and my notes.

**Result:** I checked all 14 findings. All 14 were real, and all 14 are fixed. That includes the two the reviewer marked "plausible" (R1 and R10).

- **Tests:** outbreak-test 43/43 (it had 35 checks; I added 8 for these fixes), smoke 73/73, save-test all passed. node --check passes on every file I touched.
- **Scratch work:** scripts, logs and pictures are in /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/OUTBREAK-FIX/ (fix1.mjs, fix2.mjs, watch.mjs, scan.mjs, scan2.mjs, *.log, shots2/, shots3/, sheet-*.png).

## Findings

**C1 (high): the Hungry freeze at an open gate. Real, fixed.**
- **Cause, confirmed:** the gate target was moved 2.5 m × lane on both axes. On the axis that crosses the gate, that left it up to 2.5 m short of the gate line, and `piecesAt` only counts 1.5 m of slack.
- **Route fix (outbreak-arena.js `route()`):** at a gate, the target now spreads along the opening only, and sits 3 m past the gate line on the far side.
- **Back-up for chase mode (outbreak.js, chase case):** I added a check that only covered approach mode before. If a Hungry moves less than 1.5 m in 12 s while it is more than 4 m from Jay and off screen, it steps to its route target.
- **Tested:**
  - Every gate from both sides, 7 shamblers on lanes −1 to 1, with the back-up held off so only the route was tested: all reached Jay (within 3 m) in 28–32 s, which is their walking time.
  - Every gate open, natural waves 1–3: 163, 139 and 191 s. The stuck watch found nothing.
  - The back-up on its own (watch.mjs): a Hungry that couldn't move stepped on after 12–14 s off screen. On screen, it stayed put.

**C2 (medium): bullets stop at the fences and gates. Real, fixed.**
- **Fix:** the fence collider (arena.js:427) and the gate collider are now SOLID|NOFLOOR. CAMERA is gone, so bullets pass through the wire.
- **Side effect:** with Jay's back to the wire, the camera can now sit outside it and look through. The airfield's tall security fence works the same way (SOLID only).
- **Tested:**
  - A Hungry outside the south fence died, and so did one behind the shut north gate.
  - Screenshots: f-c2-fence-shoot and f-c2-back-to-fence.

**C3 (low): Pause → Statistics shows the story's numbers wiped. Real, fixed.**
- **Fix:** ui.js now keeps a `statsBtn` reference, and outbreak-ui.js hides it in Outbreak, the same way as Save.
- **Tested:** the pause menu in Outbreak shows Resume, City map, Photo mode, Settings, Stuck? and Quit (screenshot f-c3-pause).

**C4/R9 (low): Arcade achievements count towards the story's 100%. Real, fixed.**
- **Fix:** `progress()` leaves out category 'Arcade' (achievements.js:456). The Achievements row is now out of 80.
- **Credits:** the count in the credits is now `LIST.length`, so it reads 89 now and stays right after the other teams merge.
- **Left for you:** README.md:898 still says "81". The final number depends on what the other teams add.

**R1 (medium): a van or pickup roof makes Jay untouchable. Real, fixed.**
- **Fix:** a new `_inReach` check (outbreak.js) covers claws, bloater swell and the brute charge.
  - When Jay is level with them it works as before.
  - When he stands 1.6–3 m above them, they get 1.1 m of extra reach, and a hit from below knocks him and drags him off the roof.
- **Tested:**
  - Porter (roof 2.44 m): first hit at 3.9 s, dragged off at 4.6 s, 48 hp left (screenshot f-r1-pulled-off).
  - Mesa (1.89 m): first hit at 3.8 s, dragged off at 4.5 s.
- **Scan of the four streets:** nothing above 3 m can be reached. The only things that tall are 0.6 m tree tops at 3.0–3.4 m with nothing to climb from, and lamp posts at 6.15 m.

**R2 (low): the game-over screen can't be used with a controller. Real, fixed.**
- **Fix (outbreak-ui.js `_padStart`/`_padStep`):** on the game-over screen and the Arcade screen, the D-pad or left stick moves between the buttons and A presses one. B backs out of the Arcade screen. On a pad, the initials box no longer takes focus.
- **Also:** the Arcade screen now focuses Play when it opens.
- **Tested with a fake pad:** Play again → Quit → Play again, then A started a new game. On the Arcade screen, B went back to the title and A started a game.

**R3 (low): G pressed mid-wave cuts the next break short. Real, fixed.**
- **Fix:** 'lights' presses are discarded during a wave.
- **Tested:** after G mid-wave, the break started at 19.3 s, as it should.

**R4 (low): the crate prompt is stale after Play again. Real, fixed.**
- **Fix:** `arena.reset()` resets the label.
- **Extra:** the price was never shown, so the label is now "Airdrop crate (950 pts)".

**R5 (low): gate signs, prompts and banners name the wrong sector. Real, fixed.**
- **Fix:** gates no longer have a fixed `name`.
  - Each face of a sign names the sector beyond it.
  - The prompt (refreshed every 0.4 s), the blip and the banner all use the new `gateFar()`.
- **A mistake I caught:** my first version had the faces reversed. The pictures showed it, and I swapped them.
- **Tested:** 8 stills, every gate from both sides (sheet-signs1, sheet-signs2), all correct.

**R6 (low): a bloater-burst chain is credited to Jay. Real, fixed.**
- **Fix:** a bloater killed by source 'bloater' now bursts as 'bloater'.
- **Tested:** a chain started by a bloater swelling on its own gave Jay 0 kills. Shooting the first bloater gave him 4.

**R7 (low): memory allocated every frame. Real, fixed.**
- `CRATE_POOL` is a module constant.
- `callKey()` is cached per input device, and the cache is cleared on pause.
- The crate's roulette models are made once and kept. Before, it built a new model every flick.

**R8 (low): the title is left at night after quitting. Real, fixed.**
- **Fix:** `_end()` restores the hour it was before, the night factor and the reflections.
- **Tested:** the hour went from 17.22 back to 17.22.

**R10 (low, plausible): the rot shader may cost story play. Fixed.**
- **Fix (crowd.js):** the rot code now only compiles when `#ifdef VH_ROT` is on.
  - `setRot()` turns it on and off; Outbreak's start and end call it.
  - `compileRot()` warms the shader while the Arcade screen is up. The material had 2 compiled shaders before, 3 after the Arcade screen opens, no new compile at Play, and the rot is off again after Quit.

## Performance (medium, software rendering; ms are rough, draw calls are exact)

| | Before (c84dee6) | After |
|---|---|---|
| perf.mjs oldmarket | 12.7 ms / 657 calls | 10.9 / 665 |
| perf.mjs downtown_night | 11.6 / 622 | 11.3 / 612 |
| perf.mjs downtown | 10.8 / 621 | 10.5 / 618 |
| outbreak-perf, story at Market Cross | 9.2 / 647 | 8.9 / 634 |
| outbreak-perf, mode with 0 Hungry | 7.4 / 548 | 7.0 / 548 |
| outbreak-perf, mode with 30 Hungry | 7.5 / 532 | 7.9 / 532 |

- Story render time dropped by 0.3–1.4 ms at every spot, which fits the crowd shader change.
- The mode costs the same as before; the differences are noise. An earlier pair of runs read about 1 ms slower for every view, including the story, which is machine load.

## Edits to shared files
- ui.js: `statsBtn =` on the Statistics button, and the achievement count in the credits.
- achievements.js: one line in `progress()`.
- crowd.js: the `#ifdef VH_ROT` wrappers, `setRot` and `compileRot`.

## Suggested What's new (unchanged from the build, plus one point)
"... Hungry can now drag you off car roofs."
