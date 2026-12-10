MP-DESIGN-REVIEW report (adversarial review of docs/dev/MP_DESIGN.md; read-only)

I read COMMON.md, MP.md, the design (all 1,397 lines) and its notes, then checked the code each section relies on. I grepped and read the cited lines in main.js, missions.js, vehicles/*.js, crowd.js, combat.js, police.js, holdup.js, player.js, rep.js, gunshops.js, photomode.js, mapview.js, fasttravel.js, gateway.js, carnival-games.js, tank.js, aircraft.js and tools/headless.mjs. I ran no browser. Notes: docs/dev/notes/MP-DESIGN-REVIEW.md. The only files I wrote are my notes and this report.

**What holds up.** The §6 hook lines exist and say what the design quotes, give or take a line (for example, the `fixedUpdate` loop is vehicles.js:145, not :146). The claims about no swimming and no drivable boats are true: there are only seven vehicle kinds, and the kayak hire is a notice. KeyL is unbound. Carnival sessions and the club's dance already end on death or damage. Car-on-car contacts damage both cars (`_impact` and :484). The §4.8 stage-1 request arithmetic is right. The inert-until-Play rule holds for every hook as written.

**HIGH**

1. **The story save is written online.** The Gateway Pound auction (gateway.js:1908) and Redline MX laps (gateway.js:1989) call `g.missions.save()` directly. That skips the one redirect in `_autoSave` (main.js:571). `missions.save()` (missions.js:3430) would then write the online state, with `completed` holding every job id, into `vicehaven.save.v1`. The son's story save would show the story as finished. Fix: guard `save()` and `autoSave()` in missions.js itself. Test check 13 would not catch this (see 16).

2. **Remote cars vanish from other players' screens (stage 1).** §5.8 turns the observer's own parked or fixed-spot copy into the puppet "same object", but the copy keeps `role 'parked'`, `persistent false` and `v.spot`/`v.fixedSpot`.
   - `_streamParked` removes non-persistent parked cars more than 150 m from the local player (vehicles.js:805-811). So A's car disappears on B's screen at 150 m, well inside the 400 m interest range.
   - `_streamFixed` resets `persistent = !!v.missionOwned` on a fixed-spot vehicle that has moved away from its spot (vehicles.js:858). That also undoes the `persistent` flag MPSession sets on the owner's side.
   - The conversion must set `role='remote'`, `persistent=true` and detach the spot.

**MEDIUM**

3. **A new online profile starts with high Street Rep.** §5.2 opens the story gates (step 3) before loading the profile (step 4). `rep.load(undefined)` calls `_backdate()`, which counts XP for every id in `missions.completed` (rep.js:559-589). A brand-new player gets levels, cash and perks: +25/+50 maximum health and armour (rep.js:58-80, `_applyVitals` :200). §8.2/§8.8 balance PvP assuming 100 health and ignore Rep perks.

4. **The map steers your character online.** `openMap` leaves `input.enabled` true (main.js:1271-1286), because the map pans with WASD (mapview.js:936, no `stopPropagation`). §5.5 says "input.enabled is false as today", but that is only true for the phone (phone.js:338). With `mp.background` simulating, `player.fixedUpdate` reads `moveVector()` (player.js:232), and aircraft read `playerControls` (vehicles.js:155). Jay walks, or the plane banks, while the map is panned.

5. **The world partly stops anyway.** `combat.update` (thrown grenades and rockets, fires, pickups, reload; combat.js:1053-1100) and `challenges.update` run only in the `playing` branch (main.js:1007-1009). `_tickExtras` runs only in playing/dialog (main.js:1003). Ambient (ambient.js:240) and odd jobs (oddjobs.js:523) also gate on `playing`. The design's paused branch and `mp.background` leave all of these out. As a result:
   - your grenade hangs in mid-air while you are in a menu;
   - its blast (`fx`) reaches everyone late;
   - your ambient chase freezes for everyone watching.

6. **Photo mode loses the weather.** `photomode.close()` puts back the weather it saved when the panel opened (photomode.js:332-343). A server `W` that arrives while the panel is open is lost until the next change, 150-330 s later. Defer `W` while photo mode is open and apply it on close.

7. **A refilled fixed spot is a second vehicle with the same id.** A vehicle's nid is its spot id (§3.2, §7.2), and a spot claim is released only once the vehicle has gone (§4.3). But `_streamFixed` refills the spot (vehicles.js:845-866). While A keeps the fort tank, nobody can take the new tank at the spot ("Someone beat you to it"); if anyone does, two vehicles share one nid. Fix: add a spot generation to the claim and the nid.

8. **PvP can catch players who are frozen by a menu or script.** The gun-shop card freezes the player (gunshops.js:561). It closes only on a state change, police heat or a key (:659-697), never on death, and `player.spawn` doesn't unfreeze (player.js:130). A player shot dead at the counter respawns at the hospital, still frozen, with the card open. Spray-shop and chop-shop `frozenControls` and stall games (mode 8) are the same. Fix: the victim refuses `pv` while held (mode 8 or a shop card) or closes these sessions on death.

9. **Opening the story gates removes a fair game and shows the story's end.** With `completed` set to every id, the Golden Grabber case is hidden and its prompt disabled (carnival-games.js:574-577, :642-657). That breaks decision 2 ("the funfair stays") and "every carnival game to work". It also blows open the d27 powder store (oldpaloma.js:1690-1694) and removes the m23 garage (activities.js:156), which spoils the story for the son. Fix: open only the gates free roam needs (guns, pickups, taxi, Hustles), for example with a separate `mp.unlocked` that those readers consult.

10. **The server can't tell a hidden tab from an open menu (stage 2).** §7.7 makes a hidden tab give up its cells when it sends `away`. But P flag 64 also means pause, map, phone or photo (§3.5). Either every menu or map hands cells over and back (pops and churn), or hidden tabs keep their cells frozen. A separate `hidden` bit is needed.

11. **Reconnecting duplicates street life (stage 2).** §5.13 keeps playing locally while disconnected. Nothing says that on `welcome` the client must drop or convert the entities it owned before the drop, which were handed to others in the meantime, or anything it spawned while offline. You get duplicates by nid.

12. **Players and their own NPCs remove things in front of others (stage 2).** Only traffic.js and crowd.js get the "out of everyone's view" test. These still remove by local view or distance:
    - fasttravel `_fillStreets` (fasttravel.js:946-974);
    - police `_cleanup` (police.js:701-706);
    - ambient `_endChase` (:327);
    - encounters (:1103);
    - odd jobs `_releaseCar` (:1261);
    - the club (club.js:466).

    The things they remove are player-owned entities that others see, so they pop out of view in front of other players.

13. **Hostile NPCs only fight their owner.** `CombatBrain._target()` is always `game.player` (combat.js:508-510), and `npcFire` damages only `g.player`. §8.7 makes the fort soldiers cell-owned "so a firefight looks the same", but then they fight only the cell owner; an intruder who doesn't own the cell is ignored. NPC-on-remote-player damage needs a rule (a target choice across players, and hits sent to the victim like `pv`).

14. **Vehicle weapons bypass every hook.** The tank cannon (tank.js:535) and aircraft rockets (aircraft.js:1319) push `VH.Rocket` straight into `combat.thrown`, so no `pj` is sent and observers never see the shell. The tank MG (tank.js:547) and aircraft guns (aircraft.js:1277) trace by themselves and handle only agent, car and world hits, and `combat:ray` (which `sh` needs) comes only from `_fireHitscan` (combat.js:1597). So stage 1 sends no tracer or projectile for these weapons, and in stage 3 a hit of type `remote` is dropped: these guns can't hurt players.

15. **Cheating is easier than the design says.** "A page-console trick can't reach the victim at all" (§8.2) is not true:
    - the server's weapon check is P[11], which the attacker itself sends;
    - cash and weapons live in the editable localStorage profile, so any F12 user fires a minigun at a legal rate;
    - the victim side has `player.godMode` (player.js:629);
    - `bc` bag claims have no server range check, although `room.positions` exists.

    State the accepted risk plainly, add the cheap checks (bag-claim range, weapon-switch rate), and test a forged weapon.

16. **The test plan doesn't prove decision 3 or the cost.**
    - Check 13 runs under headless `noAutoSave` (tools/headless.mjs:42) and never buys at the Pound or rides a Redline lap, so it can't catch finding 1.
    - `cpuMs` is only measured in `_frame` (main.js:930), which headless freezes, so check 14's CPU delta can't be read.
    - There are no checks for 7, 8, 11, 13 or 14.

17. **The stage-2 budget doesn't add up.** 30 agents × 5 Hz × 45 B is 6.75 KB/s, and 15 cars × 10 Hz × 75 B is 11.25 KB/s: 18 KB/s up, against the stated limit of 12 KB/s or less (§3.10, §7.11). It is more again for an owner covering 2-3 players. The stage-2 test asserts 12 KB/s or less, so it fails as designed.

**LOW**

18. fleet.js:1333-1335 `poseRider` reads `game.cameraRig.yaw` for drive-by aim; only bikes.js:915 is hooked.
19. mapview.js has its own TYPES table (:73). An unknown `player` blip falls back to `TYPES.mission` (:1144, :1315), so remote players are listed and filtered as "Story job". mapview needs a hook.
20. Passengers (stage 2): `exitVehicle` sets `v.driver = null` on the puppet (vehicles.js:713, :746). `_playerExtras(pv)` (vehicles.js:147) still runs for the passenger: horn, lights and nitro on someone else's car.
21. `combat.load` (step 4) attaches the weapon to `p.model` (combat.js:869-871) before the model swap (step 5). Call `_attachModel()` again after the swap.
22. Smashed props aren't shared. Puppets skip static collisions (vehicles.js:247-265). `fx` 's' exists, but nothing sends it (`vehicle:smash`, :372) or applies it to the prop. A lamp post A flattened still stands solid on B's screen.
23. Achievement event handlers still `_bump` counters online (achievements.js:229-343). The counters are saved later (:356), so online headshots and near misses count towards story trophies. Challenge records (challenges.js:248) are the same.
24. The night tip (main.js:1351) says "Press T to switch to daytime"; online, T opens the chat.
25. Hand-over window: an old owner can spawn into a cell before it processes `-`. The server drops the entity, the old owner then turns it into a puppet that never gets an E, and that puppet stays frozen for good.

**Left for MP-DESIGN2:** none of the above is a reason to change a binding decision; each has a local fix in the design. Findings 1 and 2 must be fixed before MP-CLIENT-1 builds.
