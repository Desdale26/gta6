# MP-DESIGN notes (running log)

Output: docs/dev/MP_DESIGN.md (the design), report docs/dev/reports/MP-DESIGN.md.

## Done
- Step 0: read COMMON.md, MP.md. No earlier notes; no MP reports yet.

## Next
- Read code (main.js states/loop/Scheduler/WORLD_SYSTEMS, player, humanoid, input, vehicles, etc.), collect file:line hooks here.

## main.js map (read 2026-12-10)
- WORLD_SYSTEMS :27; Scheduler :47 (every(hz,fn)); boot :134; player :192; vehicles/traffic/crowd :208-210; ui actions :224-270 (newGame, continueGame, resume, quitToTitle, save, openMap, photoMode, toggleDaytime, unstick); police/combat :276-277; missions :286; systems loop :296-302 (game.lowerCamel); districtSystems :305-316; photo :317; minimap :318
- _setupScheduler :368 (15 Hz interaction, 4 Hz district); _bindEvents :384 (lockchange→pause :405, player:died :413, vehicle:enter :429, player:shot :438, dialogopen/close :454-468 set state dialog, settings:changed :469 clockRunning, beforeunload/pagehide/visibilitychange autosave + pause :485-497)
- toTitle :514; _resetWorld :531; _tickPlayTime :557 (autosave every 20 s); _autoSave :571 (noAutoSave flag); continueGame :591; newGame :621 (setTime 17.2, money 340); _startPlaying :651 (clockRunning, missions.refreshMarkers, first story job auto-start :685-697)
- pause :736 (state paused, autosave); resume :757; quitToTitle :770
- advance (tests) :853; _frame :922; _update :947 (pause key :955; state switch: title/intro/playing|dialog (map frame :989, phone frame :994)/photo/paused (renders nothing moves) :1018)
- _vehicleInput :1033 (F enter/exit :1036, R radio, map, phone.handleKey :1057, 'daytime' (T) toggleDaytime :1058)
- toggleDaytime :1062; slowmo :1216 (gated by gameplay.slowMotion setting); saveSystems/loadSystems :1223; blips :1234 (police units, missions, activities, club, systems)
- _mapState :1260; openMap :1271 (audio paused, game holds still: _mapFrame :1325 does not simulate!); openPhoto :1300 (state photo); arrested :1469 (fine, teleport police_station, resetCars); resetCars :1506 (removes ALL cars except own); returnToCity :1565; _waterRescue :1590; giveMoney :1608
- _simulate :1628 (timeScale slowmo; fixed 60 Hz vehicles.fixedUpdate + player.fixedUpdate; scheduler; death→hospital respawn at deadTime>5.1 :1651-1666, fee min(money,300), resetCars)
- _drawGameplay :1674 (vehicles.update, traffic/crowd.update, police/missions/activities/club/systems.update when playing|dialog, hud, minimap, render)
- NB map/phone open => playing branch returns early without _simulate: world freezes. Online must keep simulating remote puppets + net tick (and own body?)

## input/settings/ui findings
- settings.js DEFAULT_BINDINGS :51-84: T = daytime, Tab = weaponWheel (hold), Enter unbound (pause menu Enter resumes ui.js:199; ui dialog Enter closes :189; dialogue scene skip dialogue.js:524). Free in play: Y U I O J K L N Z X Q (mapview/phone/photo use some only while open). load merge :186-200 nulls new defaults that collide.
- input.js: keydown ignores INPUT/TEXTAREA targets :149 (chat box safe); enabled=false => down()/moveVector()/mouse zero :311-366; releaseAll :383.
- ui.js: _buildTitle :205 (menu buttons: Continue/New/What's new/Settings/Credits/Quit); _buildPause :253 (Resume, City map, Story so far, Photo mode, Daytime, Job log, Settings, Progress, Statistics, Stuck?, Save game, Quit); _onKey :187.
- Decision: chat = keys bound to 'daytime' (T) + Enter in MP only; daytime toggle off in MP (shared clock). Player list: hold L (Tab is the weapon wheel) + "Players" pane in MP pause menu with Mute buttons (needs mouse).

## player/humanoid/crowd
- player.js states ground|air|climb|knocked|dead|vehicle; frozen :216; damage :628 (toughness by difficulty), knock :644, _die :710 emits player:died; respawn :746; updateVisual :756 (anim state object :837-862 — copy for puppets); NO swimming (main.js _waterRescue returns to shore).
- humanoid.js: full Humanoid ~45 meshes (too many draw calls for 7 puppets). rigOnly mode records parts :85.
- crowd.js: CrowdRenderer :97 instanced per joint (~14 calls + shadow), palette look slots skin/hair/top/shirt/bottom/shoes/cap/longHair/bag; randomLook :40; NOT exported (add `Crowd.Renderer = CrowdRenderer` hook near :1137). Agent :259; crowd.update :756 visibility 115 m; _animate :1001.
- Puppets: rig-only Humanoid animated with Jay's full anim state, drawn by a 2nd CrowdRenderer(max 8) => ~28 draw calls for all.

## vehicles
- vehicles.js: spawn :87 (VehicleKinds by spec.kind), remove :97, fixedUpdate :137 (controller.update for driver 'ai', v.fixedUpdate all, _collidePairs :376/_resolvePair :401), _playerControls :151 (game.frozenControls zeroes accel/steer :167), resolvePlayer :493 (car vs Jay => player:hitByCar), findEnterable :566, beginEnter :602, exitVehicle :692, update :871 (visual+LOD), clear :907.
- vehicle.js: driver 'player'|'ai'|null :143, role, health 1000, wrecked, burning, lightsOn, siren, horn; fixedUpdate :236 (prevPos copy then physics), damage :562, explode :591, updateVisual :609 (headlights/brake/reverse/siren), _syncModel :620 (pitch/roll/bounce/steer/wheelSpin).
- Kinds: car(Vehicle), bike(bikes.js:593 lean/wheelie/stoppie/fallen; poseRider :893 uses game.cameraRig.yaw for drive-by), plane/heli (aircraft.js:1056/1328), tank (tank.js:357 turret), fleet (fleet.js:1052 bus/monster/icecream/kart/bintruck/tractor), airside (airsidecars.js:329). NO drivable boats (bay.js boats scripted; kayak hire = notification).
- No passenger seat for Jay anywhere (taxi = Jay drives fares).

## more file:line (read 2026-12-10)
- environment.js setTime :296 (alwaysDay clamps unless env.freeTime), update :419 (clock dt/60 per s => 1 game h / real min).
- weather.js: STATES/ORDER/BLEND 35/HOLD 150-330 :23-33; _followSetting :132; setState :140; _next :152; update :165; fixed flag. Server mirrors this.
- photomode.js: freeTime :292, restore :330; state 'photo' freezes world (main.js :1015).
- fasttravel.js: _why :578; trip freezes Jay :901-904; clock skip :942 (guard in MP).
- missions.js: SAVE_KEY :26; refreshMarkers :916; blips :936; start :959; update :3270; _dlcUnlockCheck :839; save data :3401; autoSave :3450; loadSave :3478; load :3495; reset :3524 (reads save :3537).
- story gates read missions.completed: gunshops :501/:595/:866, combat :752/:922, worldpickups :123, activities :388, dailies :77, club :221, phone :1257, main _djLink :1184, achievements :406. Plan: MP completed = all ids (gates open) + DJ topical filter + achievements/storylog off.
- localStorage writers: settings, missions save, achievements (vicehaven.achievements.v1), challenges records, mapview prefs, main seen-keys.
- interaction.js update :41 (filter hook at :56); kinds: mission(main :287), cabinControls(cabin), carnival, challenge, shuttle, storeBuy, gunCounter, holdupBag/holdupSafe, property, chopMechanic, stashStairs, vending, clubbar, district kinds.
- crowd.spawn call sites: stores, gunshops, chopshops, club, fort, holdup(2), fleet(2), bikes, oddjobs(2), encounters, ambient, activities, police, combat(spawnEnemy), missions(4), airport files.
- combat.js: trace :1414, _fireHitscan :1562, _stun :1655, _melee :1740, _meleeLand :1775, blastDamage :1034, npcFire :1891, slowmo wheel :1229, onHospital :2014.
- police.js: crime :370 (state gate), _copWitness :392 (vehicles loop :401 exclude remote), canSee :419, setLevel :439, update :486, reset :736, heli class :856.
- holdup.js: busy :434, _start :560, _run :613, _takeDrop :915, _gunshot :1141, clerkDied :1190, _report :1195. Store ids per shop.
- vehicles: entry.door(v, side) entry.js:220 (d.target/closeIn); exitDoor :287. _resolvePair vehicles.js:401-490 (damage :484). feedback.js explosion :96 damages everything nearby (owner-side rule).
- minimap.js GLYPHS/buildSprites :754, _drawBlip :1999 (bl.letter supported).
- debug.js run :154 (cmds tp, car, heat, give, money, god, noclip, time, weather, spawn, wanted...).
- No CSP in index.html; scripts end with ui.js :332, debug :333, main :334.
- Hospitals: places kind hospital_front: mercy_general (alias hospital), paloma_clinic (palomaheights.js:1094).
- Weapons: pistol $400, ammo box 9mm $60; weaponUnlocked(def, completed) weapons-data.js:420.
- Cloudflare docs host NOT reachable from this session (developers.cloudflare.com ENOTFOUND): figures in design are assumed, must be checked.

## Key decisions so far
- Remote players: separate puppet list (mp-puppets), rig-only Humanoid + 2nd CrowdRenderer(8); HTML name tags.
- Remote/networked vehicles: real Vehicle via vehicles.spawn with v.puppet (vehicles.js fixedUpdate loop hook), kinematic in _resolvePair, damage forwarded only for direct hits.
- Rule: direct actions (bullets, melee, stun, jack, ride) forwarded to owner; physics (car hits, blasts, fire) applied owner-side (victim-side for players).
- Stage 2 street NPC puppets ARE crowd agents (proxy, a.puppet) so combat/police code works.
- Airport flights/life/havoc/cabin/planesteal OFF in MP; Airfield GA fixed spots stay; Terminal stays (verify fallback).
- Achievements + StoryLog + Missions OFF; activities jobs/races OFF (missions); taxi/stunts/lanterns ON.
- Chat: T ('daytime' action keys) + Enter; player list: hold L; pause menu Players pane (mute).

## Step 1 done: code read. Step 2: writing docs/dev/MP_DESIGN.md (parts: 0-3 protocol, 4 server, 5 client, 6 hooks, 7 stage 2, 8 stage 3, 9 cost, 10 tests, 11 risks).
- Numbers chosen: tick 10 Hz cap, adaptive 10/5/2/1 Hz; interp delay 120 ms (100-250); snap 5 m foot / 10 m vehicle; interest 400 m players, far blips 1 Hz; cells 128 m, interest R=2 (5x5); bounds x -1600..1560, z -1800..1800.
- MP profile key vicehaven.mp.profile.v1, server override vicehaven.mp.server.v1, prefs vicehaven.mp.prefs.v1; start cash $1,500 + pistol + 45 rounds; death fee $50; protection 5 s.
- Close codes 4000 timeout, 4001 flood, 4002 version, 4003 full, 4004 bad hello, 4005 server going away.
- Written so far: §0-§5 of MP_DESIGN.md (protocol, server, client). Next: §6 hooks table, §7 stage 2, §8 stage 3, §9 cost, §10 tests, §11 risks; then report.
- Step 2 done: MP_DESIGN.md complete (§0-§11, ~1390 lines). Amended: leave semantics, build note, advance hook :882, _storyStats hook, heroName sweep.
- Next: consistency read-through, then report (docs/dev/reports/MP-DESIGN.md) and handback.
- Read-through fixes: `da` descriptor acks; beginEnter wrapper for `en`; own-car removal by MPSession (persistent); police _copWitness hook moved to stage 1; terminal.js:3145 hook (airside.flights is a method); crowd think-chain hook :794-809.
- Step 3: report written to docs/dev/reports/MP-DESIGN.md. DONE.
