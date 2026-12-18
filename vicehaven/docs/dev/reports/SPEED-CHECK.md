# SPEED-CHECK report

I made no changes to the game. I wrote only my notes, this report, `docs/dev/perf/speed-check.{json,md}`, and scratch scripts under scratchpad `SPEED-CHECK/` (shoot, goal1, envstep, auto, tierhitch, prebuild).

## What I ran
Each run was the only browser on the machine.

- **Perf.** `tools/perf.mjs --targets 2.3,src --presets high,medium,low --profile none --label speed-check`, compared with `baseline-3.0`. `goal1.mjs` checks each src spot against 2.3's worst spot for frame, sim, render, calls, triangles and casters, and also reports GPU.
- **Screenshots.** `releases/vicehaven-3.0.html` against src at High and Medium:
  - all 31 perf spots from 2 directions each
  - 2 evening spots and 10 free-camera stills of my own: the downtown skyline, Palm Crescent trees, the long-stay car park, Crestline, the bridge from Isla, the funfair by day, the airport apron, Vista Verde in the evening, Neon at night, and Southgate at 17:30
- **Checks:**
  - solidity on 3 rectangles (both long-stay surfaces, Southgate market): 0 ghost, 0 invisible
  - smoke 73/73
  - save-test: all passed
  - validate-story: 0 problems (1 known warning)
  - dry-run --dlc: 51/51
- **Auto quality** in the real unfrozen loop.

## Good
- Since `baseline-3.0` (High), the frame time has come down a lot:

  | Spot | Baseline | Now |
  |---|---|---|
  | Downtown | 17.1 ms | 11.8 ms |
  | Vista Verde | 20.8 ms | 10.7 ms |
  | Southgate | 16.7 ms | 12.6 ms |
  | Drive | 14.1 ms | 9.3 ms |

- Calls, shadow casters and sim are below 2.3's worst at every spot and preset.
- Screenshots: the ground views show the same content in 3.0 and src (the HUD differs from random events). In the stills nothing is missing, and the trees, parked cars and far blocks read the same. One src frame caught a fade mid-way; when I shot it again on its own, it matched 3.0.
- Auto quality steps down cleanly. At about 7 fps it went from scale 1 to 0.6 in 5 s, then tiers 1 to 4 over 40 s, with no hunting.

## Findings

### 1. HIGH: Goal 1 is not met at these spots
`docs/dev/perf/speed-check.md`. Each cell is src against 2.3's worst spot.

**High**

| Spot | Triangles | Frame | Render |
|---|---|---|---|
| Southgate | 1071k vs 910k (+18%) | – | 10.55 vs 10.45 ms |
| Palm Crescent | 950k vs 910k | – | – |
| Vista Verde | 917k vs 910k | – | – |
| Lantern | – | 13.4 vs 12.8 ms | 10.8 vs 10.45 ms |

Frame p95 is also above 2.3's worst (17.4) at Lantern (19.2) and Southgate (19.8).

**Medium:** Southgate triangles are 890k against 820k.

**Low**

| Spot | Triangles | Frame | Render |
|---|---|---|---|
| Southgate | 557k vs 469k (+19%) | – | – |
| Palm Crescent | 536k vs 469k | – | – |
| Vista Verde | 485k vs 469k | – | – |
| Shuttle | – | 9.05 vs 8.6 ms | 6.65 vs 6.6 ms |
| Funfair at night | – | 8.95 vs 8.6 ms | – |

**Fill (GPU, swiftshader, relative)** is above 2.3's worst:

| Preset | Spots above | 2.3's worst |
|---|---|---|
| High | Southgate 487 (+13%), Gateway 435 | 431 |
| Medium | Southgate 278, Gateway 275, funfair 270 | 260 |
| Low | Southgate 173 (+24%), funfair 171, Gateway 150 | 140 |

**The drive, on the same route:**
- High: 9.3 ms against 2.3's 7.9 ms, and GPU 369 against 306
- Low: GPU 123 against 100

Milliseconds are noisy here (an earlier run had Lantern at 12.3). The triangle counts are exact. The biggest owner left is the chunk "prop" surface (SPEED-RENDER report).

### 2. HIGH: At dusk the lighting jumps every 15 s
The cause is in `environment.js:313-314` (S7): the reflections are only rebuilt after 0.25 h at dawn and dusk, or 0.5 h at other times. The clock runs at 1 game hour per real minute. So the image-based light lags for up to 15 s and then snaps in a single frame. 3.0 rebuilt it every 2 s.

`envstep.mjs` measured the same Southgate still with the reflections made at the earlier hour, then rebuilt:

| Hours | Change in mean brightness | RMSE |
|---|---|---|
| 18.0 → 18.25 | −16% (21.4 → 17.9) | 9.4% |
| 6.0 → 6.25 | +5.7% | – |
| Midday | about 0 | – |

In `env/pair_18.png` the lit building fronts go dark all at once.

### 3. MEDIUM: Auto quality freezes the game when it changes tier
`renderer.js:199-204` (TIERS) and `_applyTier` (`renderer.js:348`). Turning shadows off (`renderer.js:83`) or post-processing off (`postfx.js:241`) makes every material recompile. In `tierhitch.mjs` (640x360, steady frame 200 ms), the first frame after each change took:

| First switch to | Frame |
|---|---|
| Tier 1 | 1799 ms |
| Tier 3 | 2896 ms |
| Tier 4 | 3733 ms |

- The program count went from 120 to 147.
- Stepping back up was cached.
- A second trip to tier 4 still took 527 ms, and programs kept growing to 168.
- In the live run, the tier changes took 649 ms and 1509 ms.

This stall lands exactly when the PC is already struggling. A fix is to precompile the tier variants while loading, or to avoid program-changing switches (for example, keep `shadowMap.enabled` and stop casting instead).

### 4. LOW: Auto quality never acts below 4 fps
`renderer.js:257` treats every frame over 250 ms as a pause and restarts the window. At 1280x720 headless (2 fps), the scale stayed at 1 and the tier at 0 for 120 s.

## Not checked
- The goal of 60 fps headroom on Medium: this cannot be judged with a software GPU.
