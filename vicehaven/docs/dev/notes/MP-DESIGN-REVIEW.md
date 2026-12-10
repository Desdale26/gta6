# MP-DESIGN-REVIEW notes

Reviewer of docs/dev/MP_DESIGN.md (1,397 lines). Read-only on code.

## Progress
- [x] Read COMMON.md, MP.md, MP-DESIGN report
- [x] Read MP_DESIGN.md (sections 0..11; hooks table at §6 lines 799-903)
- [ ] Check hooks table against code
- [ ] States coverage, hand-over, PvP/hold-up authority, budget, SP untouched, test plan
- [ ] Write report

## Findings (draft)
- F1 HIGH story save written online: gateway.js:1908 (pound auction) and :1989 (Redline MX lap) call g.missions.save() directly, bypassing _autoSave redirect; missions.js:3430 save() unguarded. Design §5.3/§6 only redirects main.js:571. Would write completed=ALL ids into vicehaven.save.v1.
- F2 MED rep.js:559-562 load(undefined) -> _backdate() counts XP for every missions.completed id; design §5.2 sets completed=ALL (step 3) before loadSystems (step 4) -> brand-new MP profile gets high Street Rep + perks (health +75, armor +50 via _applyVitals rep.js:200). Also Rep perks unaddressed in PvP balance (§8.2/8.8 assume 100 HP).
- F3 MED map open: openMap (main.js:1271) leaves input.enabled TRUE (mapview pans with WASD, mapview.js:936); design §5.5 claims "input.enabled is false as today" and mp.background runs _simulate -> player.fixedUpdate reads moveVector (player.js:232) -> Jay walks/drives while panning map online.
- F4 MED photo mode: photomode.close restores pre-open weather snapshot (photomode.js:332-343) -> a server W during photo mode is lost until next change (150-330 s). Design §5.5 only pauses the clock.
- F5 MED stage 2: local removers bypass "out of everyone's view": fasttravel._fillStreets (fasttravel.js:946-974 removes traffic >220 m + walkers >140 m, spawns walkers), police._cleanup (police.js:701-706 own view only), ambient._endChase (:327), encounters (:1103), oddjobs._releaseCar (:1261). Not in stage-2 hooks. Pops for other players / duplicates.
- F6 HIGH stage 1 observer copies: §5.8 turns local spot copy into puppet "same object" but copy keeps role 'parked', persistent false, v.spot/v.fixedSpot. vehicles.js:805-811 _streamParked removes role parked && !persistent >150 m from local focus -> A's car vanishes on B's screen when >150 m from B (interest is 400 m). _streamFixed vehicles.js:858-861 resets persistent=false on a fixed-spot vehicle driven away (not player.vehicle/lastPlayerCar) -> also undoes MPSession's persistent on owner side.
- F7 MED fixed spots refill (vehicles.js:845-866) but nid = spot id (§3.2/§7.2) and claim keyed by spot (§4.3 release only when vehicle gone + nobody near 1 min) -> refilled vehicle cannot be claimed by others ("Someone beat you to it") or two vehicles share one nid.
- F8 MED PvP vs players held by a script (mode 8): gunshops.js card sets player.frozen (:561), closes only on state!=playing/police/keys (:659-697), not on death -> shot dead at the counter online, respawn (player.js:130 spawn doesn't clear frozen) leaves card open + frozen at hospital. Design §8.2 victim checks ignore frozen/held. Also stall games, sprayshop/chopshop frozenControls.
- F9 MED "world doesn't stop" incomplete: combat.update (thrown grenades/rockets, fires, pickups, reload; combat.js:1053-1100) and _tickExtras (_waterRescue) and challenges.update run only in the 'playing' branch (main.js:1004-1010). Design's paused branch and mp.background (§5.5) omit them -> own projectiles/fires freeze mid-air while paused/map/phone/dialog; blast fx delayed for everyone.
- F10 LOW fleet.js:1333-1335 poseRider also reads game.cameraRig.yaw for drive-by aim; hooks table only patches bikes.js:915.
- F11 MED gates-open side effects: completed=ALL hides Golden Grabber at the fair (carnival-games.js:573-577, :642-657 prompt disabled), opens d27 powder store (oldpaloma.js:1690-1694), m23 garage gone (activities.js:156): carnival game lost online + story-end spoilers.
- F12 MED §7.7 hidden-tab owner rule keyed on P flag 64 'away' which also = pause/map/phone/photo (§3.5) -> server cannot tell; either every menu/map open drops cells (churn), or hidden tabs keep cells frozen. Needs separate bit.
- F13 MED stage 2 reconnect: §5.13 keeps playing locally; no rule to drop/convert the entities the client owned before the drop (handed to others meanwhile) -> duplicates on rejoin; also cells the client spawns into while offline.
- F14 MED stage-2 budget: 30 agents*5Hz*45B=6.75KB/s + 15 cars*10Hz*75B=11.25KB/s = 18KB/s > stated <=12KB/s up (§3.10, §7.11), and test §10.3 asserts <=12/<=20.
- F15 MED PvP "console trick can't reach victim" false: server weapon check is P[11] which attacker sends; inventory/money in localStorage profile (editable) -> any weapon at legal rate. bc bag claim no server range check (room.positions exists).
- F16 LOW hand-over window: old owner may spawn/register in cell before processing '-' -> server drops, old owner later converts to puppet with no E -> orphan frozen puppet (persistent, never removed).
- F17 LOW ride-along: vehicles.exitVehicle sets v.driver=null (vehicles.js:713/746) on puppet; _playerExtras(pv) (vehicles.js:147) still runs for passenger (horn/lights/nitro on puppet). Stage-2 hook guards only _playerControls.
- F18 LOW achievements: event handlers still _bump counters online (achievements.js:229-343), saved at :356 when back in SP -> online headshots/near misses count toward story trophies.
- F19 LOW night tip main.js:1343 "Press T to switch to daytime" online T = chat.
- F20 MED vehicle weapons bypass the hooked paths: tank cannon pushes VH.Rocket into combat.thrown directly (tank.js:535), jet/heli rockets (aircraft.js:1319), tank MG (tank.js:547) and aircraft gun (aircraft.js:1277) trace + handle only agent/car/world. Stage 1: no pj (shell/rocket not drawn for observers), sh built from gunshot+combat:ray pair but combat:ray only from _fireHitscan (combat.js:1597). Stage 3: hit.type 'remote' unhandled -> tank MG / aircraft guns can't hurt players (brief: PvP every weapon + vehicle).
- F21 MED test plan: mp-test runs 2-3 pages in ONE browser context -> shared localStorage (headless boot clears it per page, tools/headless.mjs:41); profile is per-machine (§5.3 "two tabs share") -> pages share name/look/profile; check #13 runs with noAutoSave (headless:42) and never exercises direct missions.save callers (F1). Need separate contexts. cpuMs only measured in rAF (main.js:930) which headless freezes -> check 14 cpu delta unmeasurable.
- F22 LOW §5.2 step 4 combat.load (attaches weapon to p.model.joints.elbowR, combat.js:869-871) before step 5 model swap -> weapon left on Jay's hidden model; needs _attachModel after swap.
- F23 MED NPC -> remote player damage undefined: CombatBrain._target() is always game.player (combat.js:508-510), npcFire damages only g.player. §8.7 makes fort soldiers cell-owned "so a firefight looks the same" -> they only ever fight the cell owner; a non-owner intruder is ignored/invulnerable. Same for any cell-owned hostile.
- F24 LOW mapview.js has its own TYPES (:73); unknown 'player' -> TYPES.mission (:1144, :1315): remote players listed as "Story job" in the map's list/filters. No mapview hook in §6.
- F25 LOW smashed props not shared: puppets skip vehicle physics (props.smash via vehicles.js:262/_smash :364); §3.7 has fx 's' but no source (vehicle:smash, vehicles.js:372) or "apply to prop" rule -> A's flattened lamp post still solid on B.
- Checked OK: main.js hook lines (±1), missions/achievements/interaction/phone/minimap/weather/terminal/bikes/debug lines exist; no boats/swimming (claims true); KeyL unbound; _impact damages both cars; carnival handles death; club ends dance on damage; budget §4.8 arithmetic right for stage 1.
- F9 extra evidence: ambient.js:240 and oddjobs.js:523 also gate on state playing.

## Status
- DONE: report written to docs/dev/reports/MP-DESIGN-REVIEW.md (2 high, 15 medium, 8 low).
