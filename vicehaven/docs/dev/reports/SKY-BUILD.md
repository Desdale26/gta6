# SKY-BUILD report: wingsuit, jetpack and wingsuit courses

Worktree /home/user/gta6-wild/sky/vicehaven, branch wild/sky (from 8b89f01 = v3.2.2). Built over two sessions (Dec 26, then
resumed Dec 29 after the weekly limit from the branch's commits; notes in docs/dev/notes/SKY-BUILD.md).

## What is built

- **Wingsuit** (js/wingsuit.js, player.js): bought at **Cloudbreak Skydive Co.** in Hangar 2 at Paloma Field ($6,500; Kit
  behind the counter, wingsuits on stands, shelves of rigs, packing mats, a canopy under the roof, a noticeboard, a sign on
  the apron). Q (pad L3) in any freefall spreads it: about 2.5:1 hands off at 168-175 km/h, W dives to 209 km/h, S flares
  (climbs for a moment, the speed traded back), A/D roll into a coordinated turn, Q folds it, Space opens the canopy out of it.
  Wings drawn over the posed body (one dynamic mesh, about a dozen triangles), a glide pose, a chase camera along the flight
  path, FOV and distance by speed and proximity, the wind roar and streaks of the skydive, a proximity whoosh, the HUD's
  airspeed and key row. Into a wall or the ground at speed: knocked out of the sky as a ragdoll, hurt by the speed.
  Proximity bonus: under 6 m at over 144 km/h pays when he pulls away (cash, a little Street Rep).
- **BASE jumps**: roof lifts at the foot of Vicehaven Tower, Northgate One and Ardent Tower ($40, a rig comes with it): off the
  edge it is a skydive, Q spreads the wings. The card's "ride up" drops him at 950 m over the runway ($300).
- **Six wingsuit courses** (js/data/sky-courses.js, run by challenges.js kind 'wingsuit'): Northgate Needle, Grand Avenue
  Canyon, Paloma Bridge Run (finishes through the window of the bridge's first tower), Turbine Alley (Haverly wind farm,
  in beside the last blades), Observatory Hill (a dive past the dome), Lighthouse Line (Coral Marina). Start in the air from
  the board (E), the Cloudbreak card or the phone; held for the countdown; rings judged where he crosses their plane (a miss
  costs 3 s); hitting anything, landing or opening the canopy ends the run; after the finish the auto-opener puts the canopy
  out if he is under 70 m. Medals, one-time rewards ($1,000 / $500 / $250), Street Rep, the **ghost of the best run, posed in
  its wings**. Every leg was checked clear of solid geometry by raycast; heights are worked back from the last ring at a
  2.25 glide (a turn or a slow patch can be made up), the last ring 32-40 m up.
- **Jetpack** (js/jetpack.js, skysports.js): Dr Ferrante's rocket pack in a crate under the Paloma Observatory's dome, hinted by
  the Cloudbreak noticeboard and by four radio hosts. J (pad D-pad down) lights/cuts it; Space lifts off and climbs, Ctrl sinks,
  hands off it hovers, W flies where the view looks, Shift boosts to 34 m/s, a 400 m ceiling. Twin flames (one additive
  mesh), sparks and smoke, dust under a low hover, a roar and a whump on lighting. One-handed guns and throwables only (a
  two-handed gun goes away, also if picked off the wheel in the air). The police are told (crime 'jetpack', heat 1).
  Into a wall on the boost knocks him out of the air.
- **Wiring**: map and minimap glyphs (skyshop, skycourse, skybase; course boards and blips only once he owns the wingsuit),
  phone Jobs app rows, 7 achievements (Birdman, Off the Edge, Proximity Pilot, Ring Master, Golden Wings, Rocket Man,
  Unlicensed Aircraft), Street Rep, radio (js/data/radio-sky.js: the hint, plus lines for a jetpack lift-off and a wingsuit
  flight), saves (saveKey 'sky'; old saves load), new game / title / death / respawn / vehicles leave nothing lit or pinned,
  keys in Settings → Controls. **Multiplayer**: the wingsuit works online for everyone and goes on the wire in the existing
  freefall field (P[16] mode 1, 400 + path and bank: no new message type); other players see the pose and the wings; an
  older game reads it as a plain freefall. Shop, lifts, courses and jetpack are story-only (hidden and inert online).

- **Land** (WILD rule 7, SKY's sites): nothing replaced. Cloudbreak fills the existing empty Hangar 2 at Paloma Field
  (districts/palomafield.js HANGARS[1], x 1340..1384, z -104..-66; its sign on the apron at 1387,-110); the roof lifts are
  interaction points on the pavement at the foot of Vicehaven Tower (21,-144), Northgate One (-21,-450) and Ardent Tower
  (21,-448), landing on their roofs; the rocket pack's crate stands in the Paloma Observatory (1246.6,-419.2).

## Verified

- tools/sky-test.mjs (new, through vb): **43/43 PASS**, all by real key presses (the shop card, Q/W/S/D/Space, E at lifts,
  boards, the noticeboard and the crate, J/Space/Ctrl/Shift), including all six courses flown by an autopilot that only presses
  W/A/S/D (every ring, gold, safe landing after the auto-opener), a ghost run, the canopy abort, the save, the title and the wire.
  Autopilot times: Needle 25.9 s, Canyon 22.4, Bridge 15.5, Turbines 22.8, Observatory 18.1, Marina 16.9 (gold = time + 0.5 s
  rounded up; silver and bronze looser).
- smoke **73/73** (draw calls 773); save-test **all passed**; para-test **100/100**; mp-test --only 3,35 **32/32**;
  radio-test all passed (608 bits); node --check on every touched file. solidity on Hangar 2 (1338,-108 to 1392,-62): 0 ghost, 0 invisible (and the stands' wings made solid).
- Pictures looked at (scratchpad shots/): glide, dive, turn (chase camera, wings), the course with the ghost in its wings over
  Northgate at night, the jetpack hovering and boosting, the shop and card, the roof.

## Performance (tools/perf.mjs, medium, same six spots; docs/dev/perf/sky-before.md and sky-after.md)

| spot | calls before | after | frame ms before | after |
|---|---|---|---|---|
| downtown | 611 | 621 | 13.1 | 12.3 |
| northgate | 604 | 605 | 11.5 | 11.2 |
| onfoot | 638 | 627 | 11.1 | 12.5 |
| palomaheights | 413 | 402 | 8.3 | 9.3 |
| palomafield | 449 | 444 | 8.8 | 8.4 |
| bridge | 423 | 419 | 8.7 | 8.6 |

By owner the only differences are traffic (cars and bikes come and go); nothing of SKY draws in an ordinary view (checked
in a separate run: shop and signs 2 calls within 650 m of Hangar 2; course boards hidden unless owned and within 420 m;
the warmed wings, ghost wings and pack hidden). A first perf run showed +5 to +9 calls from the six new course boards; that
is why they now appear only for an owner and near. In flight: wings +1 call (+1 shadow); jetpack +2 (+1 shadow); a course
ghost +1. One raycast a step while the wings are out. No per-frame allocation in the flight, the wings or the pack; the
sky audio schedules nothing while silent; every new shader is drawn once while loading (wings, ghost wings, pack, flame).

## Files and hunks (diff 8b89f01..HEAD)

New: js/wingsuit.js, js/jetpack.js, js/skysports.js, js/data/sky-courses.js, js/data/radio-sky.js, css/sky.css,
tools/sky-test.mjs, docs/dev/perf/sky-before.*, sky-after.*, docs/dev/notes/SKY-BUILD.md, this report.

Changed:
- index.html: +css/sky.css (l.27), data/sky-courses.js (183), wingsuit.js + jetpack.js after skydive.js (250-251),
  data/radio-sky.js (262), skysports.js before challenges.js (346).
- player.js: state fields (113-120), the wings and the jet rig built and warmed (138-147), _skyT fields (138), a stray
  wingsuit press dropped outside a freefall (230), the skyPin hold (264-269), jetLit/jetNow (344-347) and the horizontal-speed
  skip (363-364), liftoff instead of a jump (377-378), no ledge grab on the jet (403), jetpack step (415), wall crashes at
  wingsuit speed and on the boost (446-461), no heading damping on the jet (517), _openChute folds the wings (904), Q in
  _skyStep (1067-1068), the wingsuit hand-over and folding (1089-1104), _toggleWings and _wingCrash (1153-1194), the wingsuit
  ground crash in _land (1221-1230), knock and death cut the jet (1452, 1547), respawn (1585-1586), the jet pose (1695-1706),
  the jet rig update (1725), _skyTargets wing fields (1745-1748), the pack hidden under the jet (1788), the wings drawn
  (1805-1812), skyView/skyAudio fields (1825-1839), _skyQuiet (1845-1850), PIN_DROP (1898-1899).
- challenges.js: board label (129), _course meta.course (162-164), canStart (262-263), skyPin cleared (314, 548), hideGhost
  (325), place in the countdown (356-361), release at GO (382), the wingsuit branch of the run (415-430), _miss (478-495),
  no beam for a sky ring (513), "rings missed" (618), ghost frame extra (653-660), wingsuit ghost (669, 678, 683-686), "Ring" (704).
- skydive.js: SkyVisual wing field and pose (478, 480, 497), body along the path (581-585), roll (606), pose out (628-629).
- humanoid.js: the wing pose (671-696). camera.js: chase (271-275), FOV (320), distance (337).
- hud.js: wing key row (624-629), airspeed and the row (647-657), the warning (671-672).
- input.js: pad buttons 10/13 (39, 42), labelFor (131). settings.js: bindings (65-66), labels (118-119).
- main.js: WORLD_SYSTEMS += 'SkySports' (27). achievements.js: 7 entries (51-57). phone.js: Jobs rows (1190-1192).
- mp-session.js: NOT_IN_PROFILE sky (31), the wingsuit in P[16] (972-974). mp-puppets.js: _wings call (740), wingW (793-794),
  wing unpack (798-803), _wings (841-851), dispose wings (854-857), hide wings (866).
- police.js: crime 'jetpack' (366). radio-hosts.js: EVENTS (51), listeners (226-229). data/radio-core.js: event list doc (34).
  tools/radio-test.mjs: FILES += radio-sky.js (36).

## Rough or left

- The courses descend fast by nature (2.5:1): the low, close passes are at the ends; Turbine Alley's rings are above the
  rotors except the last two. A human may beat gold by a little with dives; the autopilot does not dive.
- Kit is a crowd agent with no voice lines (toasts only). The hangar interior is furnished but roomy.
- Online the wingsuit is everyone's but needs a parachute rig from an aircraft to start a freefall.

## Suggested What's new

"**Sky's the limit.** Cloudbreak Skydive Co. has opened in Hangar 2 at Paloma Field. Buy a wingsuit, then spread it in any
freefall (Q): glide at 180 km/h, dive past 200, flare, and skim the rooftops for a proximity bonus. Roof lifts in Northgate
and Downtown take you up for a BASE jump, and six wingsuit ring courses (Northgate, Grand Avenue, the Paloma Bridge, the
Haverly wind farm, the observatory and Coral Marina) have medals and the ghost of your best run. And somebody at the Paloma
Observatory has lost a rocket pack. Listen to the radio."
