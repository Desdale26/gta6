# MP-DESIGN2 notes (revise MP_DESIGN.md after the review)

## Status
- [x] read COMMON.md, MP.md, MP_DESIGN.md (1,397 lines), review report + notes, MP-DESIGN report/notes
- [x] verify each of the 25 findings against the code (all below)
- [x] revise MP_DESIGN.md (sections touched listed under "Edits"; now ~1,860 lines)
- [x] "Review changes" section at the end (§12)
- [x] citation check: 108 file:line anchors scripted against the code (scratchpad/MP-DESIGN2/cites.txt), 10 off-by-one fixed, all match
- [x] report to docs/dev/reports/MP-DESIGN2.md, then handback

## Findings verified (review number -> verdict, evidence)
1 HIGH story save: REAL. gateway.js:1908 (Pound auction) and :1989 (Redline lap) call g.missions.save(); missions.js:3430 save() writes SAVE_KEY; autoSave :3450 also reads the save (loadSave) first. Only writer of vicehaven.save.v1 is missions.js. Fix: guard save()+autoSave() in missions.js -> mp.saveProfile().
2 HIGH remote cars vanish: REAL. vehicles.js:801-811 _streamParked removes role 'parked' && !persistent at >150 m; :845-866 _streamFixed resets persistent=!!missionOwned on a driven-off spot vehicle (:856-859). Entry sets role 'player' (vehicles.js:678) only on the driver's game. Fix: conversion sets role 'remote', persistent, keep; fixed spot detached (s.v=null, v.fixedSpot=null); parked spot keeps s.vehicle link (vehicles.remove clears it, :102).
3 MED Rep backdate: REAL. rep.js:559-562 load(undefined) -> _backdate (:578-612) counts missions.completed; perks health 25 at L5/24/40, armour 25 at L13/32/48 (rep.js:57-82); _applyVitals :200. Odd jobs mastery perks also add maxHealth/maxArmor (oddjobs.js:1192-1211). Fix: no "all completed" (finding 9), new profile carries an explicit rep record, vitals perks off online (rep.perk + oddjobs._applyVitals hooks).
4 MED map steers: REAL. openMap main.js:1270-1284 leaves input.enabled true; input.down/moveVector gate only on enabled (input.js:312,334); keydown queues presses while enabled (input.js:164). Setting enabled=false would break M on the map (press not queued). Fix: input.held flag (down/consume/moveVector/lookVector/takeMouseDelta) set only inside mp's background/paused simulation bracket.
5 MED menus freeze own sim: REAL. main.js:1003-1010 combat.update/challenges only in 'playing'; _tickExtras playing/dialog; ambient.js:240 gates playing|dialog (not only playing as review says), oddjobs.js:523 _step only 'playing'. advance() (main.js:853) ignores map/phone/pause branches entirely. Fix: mp.background list incl. combat.update + _waterRescue under input.held; ambient/oddjobs gate hooks; dialog state runs combat.update online.
6 MED photo weather: REAL. photomode.js:330-343 close() restores the weather snapshot. Fix: W deferred while photo open; mp.onPhotoClosed (main.js closePhoto) re-applies server weather.
7 MED refilled spot same nid: REAL. _streamFixed refills (vehicles.js:860-865); kerb spots refill after remove clears s.vehicle. Fix: spot generations in the server's spot table; nid allocated at claim; C carries gen and nid.
8 MED frozen victims: REAL. gunshops.js:560-563 frozen/keepPresses/interaction off; _cardInput closes only on state!=playing or heat (:662); player.spawn (player.js:129) and respawn don't clear frozen. frozenControls setters: chopshops:887, sprayshops:617, fasttravel:904. Fix: held (mode 8/9) victims immune to PvP sources; mp.respawn clears holds and closes cards.
9 MED gates: REAL for grabber (carnival-games.js:571-577, :642-658) and d27 powder store (oldpaloma.js:1690-1694). NOT REAL for "m23 garage": activities.js:156 is only Dex's-list mission-job start (jobs off online). Also found: taxi fare lines with `after` (activities.js:557-559) would spoil; dailies jobsOpen reads missions.available() (dailies.js:87). Fix: curated free-roam gate set (weapons shopAfter, taxiRequires m03, club VIP vt3_last_call, worldpickups after ids) + missions.available() [] online + fares ignore `after` online.
10 MED hidden vs away: REAL (design flaw). New P flag 4096 hidden.
11 MED reconnect dupes: REAL (design gap). Reconcile by nid on welcome; no spawning while offline.
12 MED local removers: REAL. fasttravel.js:946-975, police.js:697-707/:724-730, ambient _endChase :325, encounters :1103, oddjobs :1257-1262, club.js:466, ironside crusher :1386. Fix: "removal is a request" wrapper on vehicles.remove / crowd.remove (veto puppets; release seen owned entities to ambient).
13 MED NPC targets: REAL. combat.js:508-510 _target = game.player; npcFire (:1891) damages p or agents. Users online: fort SoldierBrain (fort.js:616), holdup clerk/guard (holdup.js:1132, :1634), encounters security (:1266), oddjobs gangs (:900), gunshop clerk (:397, place cast). Fix: mp.combat.npcTarget + npcHit -> pv kind 'n'; fort alarm counts remote players inside.
14 MED vehicle weapons: REAL. tank.js:535 cannon (VH.Rocket into combat.thrown), :547-563 MG trace; aircraft.js:1277 _fireGun, :1319 _fireRocket. combat:ray only combat.js:1597. Fix: pj by polling combat.thrown for new entries (covers all sources; replaces the _throw/_fireProjectile wrappers); one mp hook line in tank MG + aircraft _fireGun -> sh and stage-3 pv ('tankmg', 'airgun'); server validates these by the attacker's vehicle type.
15 MED cheating: REAL. P[11] self-reported; profile in localStorage; player.godMode (player.js:629) via debug 'god'; bc no range check. Fix: honest statement; godMode cleared + debug limited; server: weapon held >=0.3 s in P stream, <=5 weapon changes/s, bag-claim range 4 m from room.positions; forged-weapon test.
16 MED test plan: REAL. headless.mjs:42 noAutoSave; cpuMs only in _frame (main.js:927-936) and advance() bypasses the state branches. Reviewer notes F21: pages in one context share localStorage (headless.mjs:38 clears it). Fix: contexts per page; _update(1/60) timing; direct save calls + Pound purchase; new checks.
17 MED stage-2 bytes: REAL (6.75+11.25=18 KB/s > 12). Fix: compact cell-relative E (agent ~30 B, car ~50 B), relevance tiers, still things silent; new worked figures and targets.
18 LOW fleet poseRider: REAL fleet.js:1332-1334 reads cameraRig.yaw.
19 LOW mapview TYPES: REAL mapview.js:73 table, fallback TYPES.mission at :1144 and :1315; draws via minimap._drawBlip (:2154) so only TYPES/list need hooks.
20 LOW passenger: REAL vehicles.js:711-722 and _jumpOut :742-751 mutate the car; _playerExtras :147. Also found: car-acting features read player.vehicle (chopshops.js:768, sprayshops.js:410, oddjobs.js:516, activities.js:276/:385).
21 LOW weapon on Jay's model: REAL combat.js:869-871 attaches to p.model.joints.elbowR.
22 LOW smashed props: REAL vehicles.js:259-262 _smash :364-372 (props.smash props.js:387).
23 LOW achievements counters: REAL achievements.js:166 _bump via listeners :229+; saved :356/_save :172. Challenge records challenges.js:21/104/238-248 (machine-wide key).
24 LOW night tip: REAL main.js:~1343-1351 (in _tickExtras).
25 LOW orphan puppet: REAL (design gap).

## Edits to MP_DESIGN.md (done so far)
- header + contents (§12 added); §0 bullets (save in missions.js; menus hold only hands)
- §1 rows: achievements counters/records, photo weather, Rep/odd-job vitals perks, honest cheating row, story gates row
- §3.2 ids (spot gen, nid at claim); §3.5 P mode 8/9 held + flag 4096 hidden, P[11] note; §3.6 D gen; §3.7 sh/pj/fx s/tk/pv 'n'; C event; §3.8 compact E + 'r' refused; §3.10 stage-2 budget table (7.2 KB/s per neighbourhood, up 5/16, down 9/20)
- §4.3 weapon history + switch rate; spot generations; leave (drop = gone for ownership); §4.7 claims/spots/route
- §5.2 order (model swap before combat.load), curated gates, godMode, rep record, records; quit (_attachModel, records, held)
- §5.3 profile (records, rep record, missions.js redirect, direct callers, noAutoSave)
- §5.4 rows (MissionEngine available(), gates curated set, achievements _bump, challenges, Rep perks, phone markers, night tip, debug)
- §5.5 rewritten: input.held bracket, chat = enabled false, background list (combat.update, _waterRescue), ambient/oddjobs gates

## Next
- Edit MP_DESIGN.md section by section; then §12 Review changes; report.
- §5.6 events: vehicle guns vehicleShot lines, pj by polling combat.thrown (Thrown pos/vel, VH.Rocket p/d), fx x by source, fx s from vehicle:smash
- §5.7 fleet poseRider aimYaw; prop smash apply rule
- §5.8 spot generations + conversion (role remote, persistent, detach fixed spot; kerb keeps s.vehicle); own car persistent re-set on vehicle:exit (not keep: chop shop refuses keep, chopshops.js:844)
- §5.9 weather record + applyWeather + photo deferral (closePhoto hook)
- §5.11 mapview TYPES player; §5.12 respawn releases holds (gunShops._closeCard etc.); §5.13 hidden flag + stage-2 reconcile row
- §6 stage 1 rows added (missions save/autoSave/available, input.held, rep.perk, oddjobs vitals+gate, ambient gate, fares, club export, challenges, closePhoto, night tip, fleet, tank/aircraft vehicleShot, mapview, achievements _bump; wrappers row without pj)
- §6 stage 2 rows (playerExtras, exitVehicle passenger, car-acting features, removal wrappers, spots rows); stage 3 rows (fort inside, _target(a), npcFire, vehicleShot pv)
- NEXT: §7.4 removal rule, §7.5 spot gens, §7.7 hidden/reconnect/orphan, §7.9 passenger, §7.11 budget; §8.2/8.3/8.4/8.6/8.7/8.8; §9; §10; §11; §12
- §7.4 removal-is-a-request rule; §7.5 gens + refill seenByAnyone (stage-1 hook vehicles.js:849); §7.7 hidden flag, 'r' refusal, orphan watchdog, reconnect reconcile (snap.ents); §7.9 passenger exit; §7.11 budget; §3.4 snap.ents
- §8.2 rewritten (honest limits, weapon history, vehicle guns, NPC 'n', held victims); §8.3 rockets credited, held; §8.4 respawn releases holds; §8.6 bag range; §8.7 NPC targets + fort; §8.8 equal bodies
- §9 cost rows + CPU measurement; §10.1 tests 11/13/14; §10.3 contexts + _update stepping + checks 5/7/10/13/14 + stage-2/3 lists; §10.4; §11 risks
- consistency: §5.1 module roles, §5.10 chat enabled=false, §7.2 ids, §7.3 puppet cars persistent, §8.5 tk toId, §5.14 inert
- NEXT: §12 Review changes; final consistency grep; report
- §12 Review changes written; stage-2 bytes redone honestly (agent ~40 B, car ~65 B grouped by cell; 9.5 KB/s per neighbourhood; worst up ~21, down ~22; typical 6/10; test asserts <=24/<=25)
- reconnect keeps the driven car (server keeps P[14] vehicle for the rejoin window)
- DONE. No game code touched (git status: docs only). Smoke/save-test not run: docs-only step.
