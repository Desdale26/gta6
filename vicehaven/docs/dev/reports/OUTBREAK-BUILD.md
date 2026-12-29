# OUTBREAK-BUILD report

Branch wild/outbreak (worktree /home/user/gta6-wild/outbreak/vicehaven), from 8b89f01. I picked up from the WIP snapshot (afe4415). Commits since then: main.js hooks, then UI, test, balance, sound and power-ups, polish.

## What it is
Title → **Arcade** → **Outbreak**. The VHPD have fenced off four streets of Old Market (Market St z −96, Tanner Row z −192, Kiln Ave x −288, Lamplight Ave x −192). The ring is split into four sectors (A–D) by roller gates. It is always played at 23:24 with an overcast sky, and the story is off: no traffic, walkers, police, job markers, phone, cars or saving. Jay starts with a Kestrel 9 (90 rounds) and a knife.
- **Waves** of the Hungry, which are crowd agents running a HungryBrain. That adds 0 draw calls: crowd.js's ~14 instanced calls draw them all.
  - Shamblers from wave 1.
  - Runners from wave 3. They shriek when they see Jay.
  - Bloaters from wave 4, my own type. They swell up next to Jay and burst, and the burst kills the Hungry around them. A bloater Jay shoots counts as his kill, and its burst kills count too.
  - Brutes every 5th wave, and every odd wave from wave 7. They charge, roar and knock Jay down.
- **How they get in:** they tear planks off 12 barricaded gaps, climb through them, or haul themselves over the fences at the street ends.
- **Between waves** there is a 20 s break. G (or T, or D-pad right on a controller) brings the next wave on early. During the break Jay can:
  - buy from 15 wall-buys and lockers (13 guns and grenades or molotovs, armour, first aid). A gun he already owns sells its ammo for half price.
  - hold E at a barricade to nail planks back, for 10 points each, up to 25 planks a wave.
  - buy the 4 gates open (750 or 1,250 points).
  - use the airdrop crate: 950 points for a weapon roulette. After a few uses it can give a teddy bear, refund the points and move to another spot.
- **Power-ups:** 1.8% of kills drop one: Double Points (30 s), Max Ammo or Carpenter.
- **Scoring:** points × a combo multiplier up to x8. The multiplier drops a step when Jay is hit. Headshots and close kills are worth more.
- **Game over:** "OVERRUN", then a screen with 13 stats and a top-10 table with the new row lit, initials, Play again and Quit to the title. The table is stored in localStorage `vicehaven.outbreak.v1` and never touches the story save.
- **Look and sound:**
  - Pale skin, torn and bloodied clothes, grime and glowing eyes come from the crowd shader.
  - The shamble, runner lunge, brute, bloater, swipe and climb poses are in humanoid.js `_infectedPose`.
  - Groans, the shriek and the roar are procedural formant voices. Planks, hammering, the siren, the gate and the bell are synthesised.
  - The mode has its own score: a drone, a heartbeat that quickens with the horde, and stabs.

## Files and hunks (diff against 8b89f01)
- **New:**
  - js/outbreak.js (mode, brain, audio, spending, power-ups, game over)
  - js/outbreak-arena.js (fences found from the city's colliders, barricades, gates, wall-buys, crate, colliders flagged 0 outside the mode, navigation ring)
  - js/outbreak-ui.js
  - css/outbreak.css
  - tools/outbreak-test.mjs
  - tools/outbreak-perf.mjs
  - docs/dev/perf/outbreak-before.*, docs/dev/perf/outbreak-after.*
- **index.html:** @27 css link; @355 three script tags after mp-session.js.
- **js/main.js:**
  - @233 `actions.arcade`
  - @262 unstick
  - @325 construct
  - @425 player:died
  - @484 settings clock
  - @594 `_autoSave` refuses
  - @681 clockRunning
  - @697 `_startPlaying`
  - @781 pause
  - @800 quitToTitle
  - @917–920 advance loop: activities and club off, `outbreak.update`
  - @1089 F → noCars
  - @1107 P → noPhone
  - @1111 T → callWave
  - @1119 toggleDaytime
  - @1296 `blips()` early return
  - @1721 deathTick instead of the hospital
  - @1783–1786 `_drawGameplay`: same as 917–920
- **js/missions.js:** @925 refreshMarkers, @964 start, @3309 update, @3484 save, @3507 autoSave. All of them refuse while Outbreak is on.
- **js/ui.js:** @244/250 the title's Arcade button; @298 `this.saveBtn` (hidden in the mode).
- **js/combat.js:** @722 `_drop` returns for `a.noLoot`.
- **js/achievements.js:** @106 eight 'Arcade' achievements after 'hundred'.
- **js/minimap.js:** @89 PRIORITY; @463 glyphs obHungry, obGate, obBuy, obCrate.
- **js/mapview.js:** @111 TYPES.
- **js/crowd.js:** @52 ROT_NOISE; @88/110/120 shader varyings and rot colour; @256 `iStyle.w = look.infected`; @1105 `anim.infected`.
- **js/humanoid.js:** @476 call; @745 `_infectedPose`.

## Verified
- **outbreak-test.mjs: 35/35.** It uses real key presses:
  - the Arcade screen, and the arena built only when it opens (not in the scene)
  - the story off, the start kit, the fences and a shut gate solid
  - G brings a wave on; breaching, climbing and chasing
  - shooting with headshots and the multiplier, clearing a wave
  - a wall-buy, its half-price ammo, armour, nailing planks back, a gate, the crate
  - a bloater chain, the wave 5 mix, the alive cap
  - pause (no Save or Daytime buttons, everything frozen)
  - death → game over → initials → Play again → Quit, with everything put back (scene, colliders, prompts, no Hungry, traffic, walkers and police on, systems on)
  - the story save byte-identical, Continue afterwards, and no start while Multiplayer is on
- **Other checks:**
  - smoke: 73/73, run twice
  - save-test: all passed (26 ok)
  - node --check: every touched file
  - validate-story and dry-run: not needed (no places, missions or districts touched)
- **Screenshots I looked at:** the Arcade screen, the start, waves 1 and 5, the line-up of the four types, a swarm, a burst, climbers, a breach, wall-buys, a gate, a power-up and the game over. They led to fixes: the wall-buy boards were turned 90°, the start was day-lit, the burst looked like fire, the blood was too red and pops overlapped.

## Perf (medium, perf.mjs, same spots as before)
| spot | before: ms / draw calls | after: ms / draw calls |
|---|---|---|
| oldmarket | 12.9 / 653 | 11.6 / 660 |
| downtown_night | 9.8 / 617 | 10.4 / 630 |
| downtown | 10.6 / 629 | 11.9 / 625 |

These differences are noise (traffic). The mode adds nothing until the Arcade screen opens.

outbreak-perf.mjs at Market Cross at night:
| view | frame ms | draw calls | crowd update |
|---|---|---|---|
| story | 12.1 | 637 | |
| mode, 0 Hungry | 9.0 | 548 | |
| mode, 30 Hungry chasing | 9.4 | 532 | 0.4 ms |

The alive cap is 22/30/36/40 for low/medium/high/ultra. No lights, shadow casters or per-frame allocations were added, and the shaders are compiled while the Arcade screen is up.

## Rough or left
- Parked cars stream into the arena. They make good cover, but the Hungry slide round them rather than path round them.
- Nothing was wired to Rep, the phone or the radio. Outbreak is separate from the story save, and the radio only plays in cars, which aren't allowed in the mode.
- Gamepad navigation of the Arcade and game-over screens relies on button focus and has not been tested on a pad.
- The interaction cooldowns run on real time. That only matters in headless tests.

## Suggested What's new
**Outbreak (Title → Arcade).** The VHPD have fenced off four streets of Old Market after dark and left you inside. The Hungry come in waves: shamblers, screaming runners, bloaters that burst and take their friends with them, and brutes that charge. Nail the barricades back up, buy guns off the walls, open the gates for more room, gamble on the airdrop crate and grab the power-ups the dead drop. Chain kills for up to x8. Your best scores go on Outbreak's own high-score table, and your story save is never touched. Eight new Arcade achievements.
