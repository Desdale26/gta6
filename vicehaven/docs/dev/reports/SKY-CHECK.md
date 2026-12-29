# SKY-CHECK report: play-test of the wingsuit, the jetpack and the courses

**Status:** 7 real problems: 1 high, 3 medium, 3 low. Branch wild/sky at 44475a0, worktree /home/user/gta6-wild/sky/vicehaven. I changed no game or tool files and committed only my notes and this report. Scratch scripts, logs and pictures are in /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/SKY-CHECK/ (c1-c5.mjs and .log, shots/, perf/).

## What I ran (every browser run inside /home/user/gta6-wild/vb)
| Check | Result |
|---|---|
| tools/sky-test.mjs (SHOTS=1) | 43/43, no page errors. I looked at the contact sheet and the single pictures. |
| tools/para-test.mjs | 100/100 |
| perf.mjs, medium, the builder's 6 spots | Same as SKY-BUILD's sky-after (table below). No SKY owner in any ordinary view. |
| c1-c5: my own play-tests, real key presses | Findings below |

**Perf (draw calls / frame ms, medium):**
| spot | SKY-BUILD before | SKY-BUILD after | mine |
|---|---|---|---|
| downtown | 611 / 13.1 | 621 / 12.3 | 621 / 11.8 |
| northgate | 604 / 11.5 | 605 / 11.2 | 605 / 11.9 |
| onfoot | 638 / 11.1 | 627 / 12.5 | 607 / 12.1 |
| palomaheights | 413 / 8.3 | 402 / 9.3 | 419 / 9.8 |
| palomafield | 449 / 8.8 | 444 / 8.4 | 449 / 8.6 |
| bridge | 423 / 8.7 | 419 / 8.6 | 421 / 9.2 |

At palomaheights the draw calls by owner differ from the "before" run only in traffic: car 31 → 29, plus a bike.

## Findings

### 1. HIGH: the Ardent Tower roof lift drops him where the obvious BASE jump kills him
- **Where:** skysports.js:51 (LIFTS northgate2: roof (76,-448), yaw -PI/2).
- **The roof:** the crown is at 224 m. In the direction the lift faces him, a setback at 196 m runs from 16 to 36 m out. In 12 of 16 other directions the crown drops clear to the street. Height samples of the roof: c4 "crowns" and c2 "profiles".
- **What happens:** run off as he is turned (W+Shift, the same way sky-test does it on Vicehaven Tower). He drops 28 m onto the setback, too little height for the rig to make it a skydive.
  - Events: player:land at 33 m/s, then player:died at (53.3, 196, -448). Then the hospital.
  - The same happened in all 3 runs (c1 hands-off, c1 dive, c2).
- **Cost to the player:** the roof card says "Run off the edge" and charges $40. The paid BASE jump at one of the three lifts kills him every time unless he turns round first.

### 2. MEDIUM: the Northgate One lift faces him straight at Ardent Tower
- **Where:** skysports.js:50 (roof (-50,-450), yaw +PI/2).
- Ardent Tower's 196 m setback is 68 m across Grand Avenue. If he runs off as turned and spreads the wings (Q) at once, he crashes into it 3-4 s later. After the crash he falls to his death.
  - Hands off: wingsuit:crash at (37, 156, -450), 33 m/s.
  - Holding W: (38, 153, -450), 31 m/s.
- shots/chk-base-ng1_1280.png shows the tower filling the frame 1.5 s before the hit.
- There is just time to bank away, but only if he knows to. A first BASE jump from here ends as a crash and a death.
- Vicehaven Tower's lift is fine: a long glide to a landing.

### 3. MEDIUM: the jetpack stays lit into the on-foot challenges, and they can be won flying
- **Where:** challenges.js:259 start() and :292 _place() teleport him but never cut p.jet. Only SkyCourses.place does that (skysports.js ~1056). teleport() (player.js) leaves p.jet alone.
- **Evidence (c4):**
  - Lit, then E at the Yard Run board: at GO the jet is still lit.
  - Flying checkpoint to checkpoint, never touching the parkour: **GOLD 0:29.52 (gold is 36 s), +$500, "New personal best"**.
  - All 10 checkpoints: shots/chk-yard-jet-result_1280.png shows the flames.
- Courier Rush starts the same way.

### 4. MEDIUM: hovering on the jetpack over the police gets him arrested in mid-air
- **Where:** police.js:687 _updateBust counts an officer within 1.7 m horizontally, at any height. This check is older than SKY, but the jetpack makes it the normal outcome: flying is itself a crime (heat 1, every 5 s).
- **Evidence (c3):**
  - He hovered 27 m over open ground at heat 2. The officers ran in under him (1.3, 1.6 and 2.0 m away) and bust rose.
  - Result: **ARRESTED at y = 27**, with "Suspect in custody" (shots/chk-hover-police_1280.png).

### 5. LOW: an arrest leaves the jetpack lit
- **Where:** main.js:1517-1544 arrested() teleports him to the precinct and never touches p.jet. skysports.js:823 cuts it only in a vehicle, when dead or unlit.
- After both the mid-air arrest (finding 4) and an arrest on the ground: jet lit and flames on at Central Precinct (shots/chk-after-arrest_1280.png). WILD rule 4 says arrest leaves no state behind.

### 6. LOW: missing the finish ring still finishes the course, with a medal and the cash
- **Where:** challenges.js:479-490. _miss() on the last ring calls _finish().
- **Evidence (c3):** the autopilot aimed the last ring 25 m wide, so the finish ring was never flown through. Both runs still finished:
  - Grand Avenue Canyon: SILVER 25.57 s, +$500.
  - Paloma Bridge Run: SILVER 18.48 s, +$500. The Bridge's finish is the window in the tower, so he can fly round it.

### 7. LOW: the jetpack stays lit through the sea
- Holding Ctrl over the bay, he sinks to y -4.3 with the pack still lit, splashes, and gets "Jay swam back to shore".
- He stands on Bayfront Drive with the flames still burning (c4 jet-sea, shots/chk-jet-sea_1280.png). skysports.js:823 never cuts the pack in water.

## Checked and fine
- **Shop and BASE:** buying at the counter (E, E, Space to leave) works. The Vicehaven Tower BASE jump flies hands off to a landing.
- **Courses:**
  - Pause in the countdown and mid-run, then resume: fine.
  - Quit to the title from the pause menu in the countdown: the run is abandoned and nobody is left pinned in the air.
  - Killed mid-course: "Wasted", then back from hospital wearing the rig.
- **Wingsuit crashes and water:**
  - Into Vicehaven Tower at 125 m: knocked out, then killed by the fall.
  - Into the bay at full speed: a splash and no damage. Lenient, but fine.
- **Jetpack:**
  - Cut at 260 m: with a rig it becomes a skydive, then the wings, then a relight (smooth). Without a rig he falls to his death, which is the player's choice.
  - The ceiling holds at 381 m.
- **Q during a bail-out film:** a real keydown skips the film and the press with it, as designed for every key (skycine.js _press).
- **How hard the courses are:** an autopilot reacting 0.2 s late still took gold on 5 of 6 courses (Needle bronze). At 0.3 s late it took no medal on any. Gold is strict but reachable.
- No page errors in any run.

## Not covered
- A live Multiplayer server: sky-test's wire check passed.
- smoke and save-test: SKY-BUILD ran them, and I did not repeat them so the shared browser was free.
