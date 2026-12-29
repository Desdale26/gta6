# REL-CHECK notes (v3.3.0 Wild Side release check)
Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/REL-CHECK/
Checking dist/vicehaven.html at commit b9ff7a7.
## Done
- s1.mjs (real clicks on dist from file://): title, What's new, Credits/About, Settings 5 tabs, Multiplayer screen, Arcade screen, New Game, pause. 0 page errors, 0 console errors (only GL perf warnings). Shots in scratch shots/s1-*.
  - MP screen Back/Play cut off at panel foot (panel scrolls; mp UI unchanged since 796f9bd = pre-existing). Esc with name input focused doesn't leave MP screen (pre-existing).
  - One-time notice not seen in ~2.5 min real time (game time slow in swiftshader; needs 20 s game time). Check via boot()+advance.
- rc.mjs helper (scratch): launch() keeps localStorage across reload (sessionStorage flag), newGame() = real New Game click with noAutoStory, continueGame() = reload + real Continue click, saveGame() = Esc + Save game + Resume (noAutoSave false around the click!).
- s2.mjs boats/swim: notice OK (Wild Side text, key set), dive/swim, jet ski 61 km/h, Lagoon Sprint gold paid, rowing hire $8, save swimming -> Continue: record back + still swimming; from save: Willow Slalom gold paid. Marina Run with my crude autopilot did NOT finish in 300 s (runLeft) -> investigate (autopilot or blocked gate?). 0 page errors.
- rc.mjs FIX: don't localStorage.clear() in init script (sessionStorage flag was lost on one reload -> save wiped by MY script). Now only seeds settings.
- s3.mjs casino/heist/tune/lockup: all real (walk in, slot/bj/roulette with keys, Gilded Room via $, Rep12 unlock, board opens, real click Eyes prep, prep done; tune Ironside engine $2,700, lock-up $40k, car kept; save/Continue restores all; from save casino again OK (my FAILs there were cumulative-stat test bug), Southgate wheels, Garage delivery $500). 0 errors.
- Marina Run: my autopilot rams a wall at (554,-890) after gate 4 and sits at 0 km/h (no reverse logic) -> try stuck-reverse autopilot once; probably not a game bug.
- s4.mjs sky/outbreak: shop buy $6,500, ride up $300 to 943 m, Q spread 155 km/h, W dive 203 km/h (7 s), canopy, land; roof lift $40 to roof, BASE + Q; wing_canyon gold; noticeboard + crate; Outbreak via real clicks Title>Arcade>Play, G wave 1, cleared with real fire presses, death -> OVERRUN screen + own table, Quit to the title, Continue story intact (wingsuit, jetpack, record, money); reload+Continue; wing_needle gold from save. 0 errors.
  - Jetpack "no lift": HARNESS (liftoff consumes a jump *press*; T.hold queues none). J lights fine. Recheck with real p.keyboard in s5.
  - Esc via p.keyboard doesn't pause while frozen (pause handled in RAF frame) = harness.
- s5.mjs: jetpack on REAL keyboard works (rise 31 m, 34 m/s, J cuts). Street score loop+bank, drift scores; Gravity Yard arch->2 min->gold 142,500, $8,900 paid; rider shot off (2 presses), bike alight at 12th press, wrecked 13th (What's new: ~10 / a couple more: OK-ish); save/Continue all stunt state back; from save again OK. 0 errors.
  - s5b: cut_print rampage completes with real fire (aim at chest), ~95 s. salt_wound: walking north from 5 m south Jay sticks at 3.1 m from the skull (blocked) -> s6 tests every skull from 4 sides.
- s6mp: live MP connect via proxy to wss://vicehaven-online.bigdgames.workers.dev/play: in ("Vicehaven 1 · 1 player"), pause shows Leave Multiplayer, left to title. 0 errors.
- s6: all 12 skulls reachable on foot (salt_wound from E/W only; crown_jewels, scrap_value, recycling_day 3 of 4 sides). Marina Run: my autopilot crashes into jetty berths; s7 raycast: all race legs clear (one 3 m-offset ray on marina_run 1>2) -> not a game bug.
- s8 (Edge UA): isEdge true, footer "Running in Microsoft Edge ✓", no errors. Swim stamina box at bottom-right (1100,650)-(1250,693), NOT under the radar as What's new says; district banner overlaps it (s8-swim-sprint).
- s8b-e: crawl visibility varies with swell (head+feet only at times); NOT a finding (pitch -0.12/-0.16/-0.2 and wade entry all show him).
- Text review: README "eight paints in five finishes" wrong (16 colours, tuning.js:119-124). Other numbers checked OK (prices, medals, caps, x8/x10, 30%, pillion 20%, rampage $2,000-3,500, 128 achievements computed). Content scan of new files: nothing against the rules.
- DONE -> report + json written.
## Findings (all low)
1. What's new Swimming: "(the bar under the radar)" - the stamina bar is bottom-right (css/water.css:3-6).
2. District banner overlaps the swim stamina box bottom-right.
3. README Torque Monkeys: "eight paints" - there are 16.
Pre-existing (not new): MP screen Back/Play cut off at 1280x720 (panel scrolls); Esc doesn't leave MP screen with the name field focused.
## Next
- read texts, play features, menus, mp connect, console
