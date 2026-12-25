# TUNE-BUILD report (branch wild/tune, worktree /home/user/gta6-wild/tune/vicehaven, from 8b89f01 = v3.2.2)

## What I built
**Torque Monkeys** (an original chain), two tuning shops, and **Jay's lock-up**.
- **Shops** (js/tuneshops.js): Ironside takes car park lot n_ironside_27_l9 (parking -309,1401..-245,1459; door -295.7,1447.5, facing north into the bay). The big lot also holds the lock-up (door -278.9,1447.5) and a front office with a counter and a parts display. Southgate takes a car park in f_southgate_40/41 (door -341.5,540.9, centre -341.5,551.2). No story place used either lot, so places.js and ambient.js now skip lots marked `lot.tune`. Each shop is built in world.js's 3.0 lot loop as merged chunk surfaces. Drive into the bay and stop, and the menu opens on the right with an orbiting camera that eases to each part. A/D try a part on live, E buys it and Space is Done; on a pad it is the stick and the same buttons. A part tried on but not bought comes off again. Police cars, and any car while the police are watching, are turned away. The menu hides under the pause menu and the phone, and it closes on a cutscene, a new game or the title.
- **Catalogue** (js/tuning.js, 19 rows). Performance: engine x4 ($3k-$26k), twin-scroll turbo ($12k, with spool, whoosh and blow-off), brakes x3, suspension (lowered, slammed, coilovers, raised: you can see it and feel it), nitro x3 (capacity and refill), tyres (sport, slicks, drift), 8 tyre-smoke colours. Looks: 12 rims, 4 spoilers, 3 bonnets, 3 body kits, 8 paints plus "car's own", 5 finishes (gloss, metallic, matte, pearl, chrome), 5 liveries with a livery colour, 7 neon colours, 3 tints, 6 horns (including "Monkey Business", a musical one), and a custom plate of up to 8 characters, filtered like chat (js/lib/textfilter.js is generated from server/filter.mjs by tools/build-textfilter.mjs). Bikes get engine, brakes, tyres, smoke, paint and horn. The body kit is 2 shared-material meshes and the plate is 1 more; rims, paint, liveries and tint only swap materials. A fully tuned car is 6 draw calls in the test (the cap is 10).
- **Lock-up** (js/garage.js): $40,000, bought with E at its For Sale board. It has 4 bays. The door rolls up as Jay arrives. A car driven in and left is kept with its mods, colour and damage. Far away the cars are only a list; near, they are real parked cars. All of this is saved. The phone **Garage** app (in phone.js) has Dee deliver a stored car to a kerb near Jay for $500, with a map blip until he gets in. A tuned car of Jay's that is cleared away is towed home to the lock-up. The lock-up is shut in Multiplayer.
- **Wiring**: map and minimap icons, Jobs rows, a Rep perk (10% off at Rep 6, 17 and 31) and XP, 4 achievements (Monkey Business, Fully Loaded, Low and Glowing, The Collection), a Daily Hustle, the radio event 'tuned' (4 host lines), U toggles the neon (Settings > Vehicles), and missions.js saves and loads the mods of the car Jay sits in. Old saves load.
- **Online**: the look (rims, wing, neon, ride height, livery) travels in 15 bits of the vehicle's existing kind field (D[4], with bit 0 still meaning police). There is no new message type. The physics stay with the driver.

## Speeds (tune-test.mjs, measured)
| Car and tune | 0-100 km/h | Top speed | 100-0 km/h |
|---|---|---|---|
| Halcyon, stock | 4.7 s | 187 km/h | |
| Halcyon, engine level 1 | 4.25 s | 193 km/h | |
| Halcyon, engine level 2 | 3.85 s | 200 km/h | |
| Halcyon, engine level 3 | 3.5 s | 207 km/h | |
| Halcyon, engine level 4 | 3.2 s | 215 km/h | |
| Halcyon, engine level 4 + turbo | 3.0 s | 225 km/h | |
| Vireo, stock | 3.25 s | 240 km/h | 27.9 m |
| Vireo, fully tuned | 2.1 s | 287 km/h | 22.5 m |

Race and drift tyres change the grip (mu 1.14 stock, 1.35 race) and how far the tail lets go in a drift.

## Verified (all browser runs under vb)
- tools/tune-test.mjs: **31/31**, end to end through real keys.
- smoke 73/73 (775 calls). save-test: all passed.
- mp-test --only 3,5,35: **46/46**, including the 2 new tuned-car checks.
- dry-run --dlc 51/51. validate-story 0 problems. node --check passes on every touched file.
- solidity: Ironside (-315..-276 and -276..-238, z 1395..1465) 0 ghost and 0 invisible; Southgate (-355..-328 x 528..564) 0 and 0.
- Screenshots I looked at: both exteriors, kit contact sheets for 6 models, the menu, the lock-up at night with 3 tuned cars on its floor and their neon (after the z-fighting fix), a neon Vireo at night in the Ironside lot, purple drift smoke, the phone Lock-up app, the For Sale board, and B's view of a tuned puppet.

## Perf (tools/perf.mjs, high, v3.2.2 vs this branch, final run)
| Spot | Frame time (ms), v3.2.2 → branch | Draw calls, v3.2.2 → branch |
|---|---|---|
| downtown | 17.3 → 16.1 | 824 → 818 |
| ironside (about 50 m from the shop) | 13.3 → 11.6 | 606 → 615 |
| southgate (about 45 m from the shop) | 14.9 → 14.5 | 778 → 794 |

The earlier run, which included the drive route, showed drive 13.0 → 12.8 ms and 629 → 635 calls. Shaders for tuned parts are compiled ahead of first use (Tuning.warm), the neon is a pooled light, and there are no new shadow-casting lights and no per-frame allocation.

## Rough or left
- The lock-up interior at night is a cool blue under its strip lights, like other interiors; it has no warm fill light, which I left out to save the cost.
- One headless still taken just after setTime(22) rendered with day lighting. The next still was correct, so this looks like a headless timing artefact.

## Files and hunks (diff against 8b89f01; line numbers are on the branch)
New: css/tune.css, js/tuning.js, js/tuning-audio.js, js/tuneshops.js, js/garage.js, js/lib/textfilter.js, tools/build-textfilter.mjs, tools/tune-test.mjs, docs/dev/notes/TUNE-BUILD.md, this report.

Changed:
- index.html: 27 (tune.css), 206-209 (textfilter, tuning, tuneshops, garage scripts), 259 (tuning-audio).
- js/main.js: 27 (WORLD_SYSTEMS gains Tuning, TuneShops, Garage), 186-187 (TuneShops.plan).
- js/world.js: 751-752 (lot.tune builds the shop).
- js/ambient.js: 217. js/places.js: 441 (both skip lot.tune).
- js/vehicles/carmodels.js: 1306-1324, 1352-1355, 1358-1359, 1364-1369, 1375-1431, 1434, 1438, 1477, 1479, 1526-1527, 1531, 2026-2035, 2639, 2653, 2667-2692, 3696-3698, 4349, 4375, 4377, 4386-4414, 4421, 4491-4497. These add plate anchors, wheel-set styles, finishes, the livery shader in paint and damaged paint, setPaint/setWheels/setTint, the tint material, fit scans and the API.
- js/vehicles/vehicle.js: 161-166 (powerMul, nitroMul, driftGrip, mods), 342, 384, 681 (rideY).
- js/vehicles/vehicles.js: 114 (vehicle:removed for Jay's cars), 227-228 and 233 (nitroDrain, nitroFill), 1032 and 1037 (_clearing).
- js/vehicles/feedback.js: 164, 182-191 (the neon pool), 286 (createHorn(v.hornStyle)).
- js/fx.js: 838 and 840 (tyreSmoke tint).
- js/minimap.js: 89, 113-114, 495-534 (tune and garage icons). js/mapview.js: 92-93.
- js/phone.js: 92, 127, 129, 160, 840, 1311-1325 (the Garage app, Jobs rows, the tune kind).
- js/rep.js: 24, 61, 67, 75, 98, 126-127, 142, 193, 346-349 (the perk, XP and events).
- js/achievements.js: 43-46, 276-286. js/dailies.js: 200-203. js/settings.js: 81, 139 (neon on KeyU).
- js/radio-hosts.js: 51, 226. js/data/radio-harbor.js: 116. radio-pulse.js: 102. radio-sunset.js: 107, 286.
- js/missions.js: 3470-3471, 3571-3576 (the car's mods saved and loaded).
- js/mp-session.js: 591, 595-596, 687, 1053. js/mp-puppets.js: 490 (the look in the kind bits).
- tools/mp-test.mjs: 782-817 (check 5: a tuned car, and a later change, seen on B).

## Suggested What's new
**Torque Monkeys and your own lock-up.** Two new tuning shops, in Ironside and Southgate. Drive into the bay and pick from engine tunes up to the Monkey Mk IV, a twin-scroll turbo that whooshes and sneezes, race brakes, lowered or raised suspension, nitro tanks, slicks or drift tyres with coloured smoke. Then make it yours: 12 rims, wings, scoops, body kits, five paint finishes up to chrome, liveries, neon underglow (U switches it), window tint, six horns (one plays a tune) and your own number plate. Street Rep gets you a discount. Next door, buy a four-bay lock-up that keeps your cars exactly as you left them, and get Dee to bring one to you from the phone's new Garage app. In Multiplayer, your friends see your rims, wing, neon and stance.
