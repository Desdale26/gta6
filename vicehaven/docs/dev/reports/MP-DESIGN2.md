MP-DESIGN2 report (design revision after MP-DESIGN-REVIEW)

I checked all 25 findings against the code and revised docs/dev/MP_DESIGN.md (1,859 lines). All are real except part of 9; each real one is fixed, and §12 "Review changes" lists them. No binding decision bent.

**High**
1. Story save written online: fixed. `MissionEngine.save()`/`autoSave()` (missions.js:3430/:3450) now hand over to the profile themselves, so gateway.js:1908/:1989 can't write `vicehaven.save.v1`.
2. Remote cars vanish: fixed. A spot copy turned into a puppet gets `role 'remote'` and `persistent`, and fixed-spot copies are detached (vehicles.js:804-811, :856-859). Our own car keeps `persistent` after getting out.

**Medium** (all fixed)
3. Rep back-dating: an explicit level-1 Rep record; no health/armour perks online.
4. The map steers: a new `input.held`, set only around the background simulation (`enabled` would break M, input.js:166).
5. Menus freeze our own simulation: the background runs `combat.update`, and so do dialogs; the gates at ambient.js:240 and oddjobs.js:523 open online.
6. Photo weather: a `W` arriving in photo mode is held and applied in `closePhoto` (main.js:1308).
7. Refilled spot reuses the nid: server spot generations, a fresh nid per claim, and refills only when nobody is watching.
8. Held victims: modes 8/9 are immune to PvP; respawn closes the gun-shop card and clears every hold.
9. Story gates: real for the Golden Grabber and d27. Not real for the m23 garage (activities.js:156 is only where a mission job starts, and those are off online). Only the free-roam gate ids are set; `available()` is empty; taxi fares ignore story `after`.
10. Hidden tab: a new P flag 4096; the menu flag (64) never moves cells.
11. Reconnect duplicates: nothing is spawned or removed while offline, the client reconciles by nid from `snap.ents`, and the driven car is kept through the rejoin.
12. Local removers: "removal is a request" (wrappers on `vehicles.remove`/`crowd.remove`).
13. NPC targets: `_target(a)` asks `npcTarget`; hits go as `pv` 'n'; the fort's alarm counts every player.
14. Vehicle weapons: projectiles are found by watching `combat.thrown`; one `vehicleShot` line each in tank.js and aircraft.js; the server checks the shot against the vehicle.
15. Cheating: the accepted risk is stated plainly. New checks: weapon held 0.3 s, ≤ 5 switches a second, vehicle-gun and NPC checks, bag claims within 4 m; `godMode` cleared.
16. Test plan: a browser context per page; `_update(1/60)` stepping for menus and CPU; check 13 with `noAutoSave` off, a Pound purchase and direct save calls; new checks for 2, 4-8, 10-14, 19, 22, 23.
17. Stage-2 bytes: smaller records grouped by cell, sent less often for things far from other players; recomputed to about 21 KB/s up and 22 KB/s down worst case (6/10 typical), with the same message count. The test asserts ≤ 24 up and ≤ 25 down.

**Low** (all fixed)
18. Fleet riders aim with `aimYaw`.
19. mapview gets a `player` type.
20. `exitPassenger` never touches the car; `_playerExtras` is skipped; features that act on the car you're in ignore puppets.
21. The model swap comes before `combat.load`.
22. Smashed props are sent as `fx` 's'.
23. `_bump` is off online; challenge records live in the profile.
24. The night tip is hidden online.
25. The server refuses new entities from a cell the sender no longer owns (`r`), and an orphan watchdog removes stuck puppets.

**Tests.** No game code changed (git status: docs only), so smoke, save-test, validate-story and dry-run weren't run. A script checked 108 file:line citations against the code: ten off-by-one lines corrected, all 108 match.

**Left rough:** PvP damage and stage-2 rates need tuning in play; MP-STREETS must sweep the 36 `player.vehicle` readers for passengers.

Files: /home/user/gta6/vicehaven/docs/dev/MP_DESIGN.md, /home/user/gta6/vicehaven/docs/dev/notes/MP-DESIGN2.md, this report; nothing else.
