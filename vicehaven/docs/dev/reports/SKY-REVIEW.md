# SKY-REVIEW: code review of wild/sky (8b89f01..44475a0)

Read-only review with no browser. I went through every hunk SKY-BUILD lists: player.js, wingsuit.js, jetpack.js, skysports.js, challenges.js, sky-courses.js, the mp-session/mp-puppets wire, input/settings/hud/camera/humanoid/skydive/police/radio, and the server's P[16] and speed checks. Each finding below has file:line and a way to trigger it.

## Findings (7: 2 medium, 5 low)

**1. MEDIUM: retrying a course while the crash ragdoll is still tumbling leaves a stale ragdoll, and the next crash snaps him back to the old crash site.**
- After a wall or ground crash the run fails at once with "You hit something". The results card accepts E to retry after 0.4 s (challenges.js:628), but the ragdoll tumbles for up to 3 s.
- `VH.SkyCourses.canStart` refuses only 'vehicle' or dead (skysports.js:1044), so a knocked Jay may start again. `place()` (skysports.js:1053-1078) sets `state = 'air'`, but it never calls `_clearRagdoll()` or resets `_thrown`.
- `_knockStep` is the only thing that clears the ragdoll, and it stops running once he is out of 'knocked'. So `_ragdoll` survives into the new run.
- On the next crash, updateVisual reuses it (`if (!this._ragdoll)`, player.js:1619). `_knockStep` then sets `pos.x/z = r.pelvis` (player.js:1488), and Jay tumbles at the previous crash site.
- To trigger: crash on any course, press E on the results card within about 2 s, then crash again.
- Fix: refuse 'knocked' in canStart, or call `p._clearRagdoll(); p._thrown = false;` in place().

**2. MEDIUM: online, Cloudbreak's props are invisible but still solid.**
- Online `show` is false (skysports.js:808-811), so the shop and boards meshes are hidden. The physics boxes from `_buildShop` stay in place: the counter, the shelves, the 3 suit stands with their wing boxes, 4 crates, the bench and the 2 sign posts on the apron (skysports.js:316-386).
- Online players walk into invisible walls in Hangar 2 and on the apron at (1387,-110).
- Related: `blips()` (929) still shows the shop and the 3 roof lifts online, and the lift prompts stay enabled (they only toast). The report says these are "hidden and inert online".
- Fix: show the shop online (it does nothing there), or remove its colliders online. Skip the blips online and disable the lift items.

**3. LOW: the roof lifts, the $300 ride up and a course start all teleport Jay during a story mission, odd-job shift, taxi fare or engaged encounter.**
- `_ride`, `_dropRide` and `_choose` check only online play and police.
- The shuttle refuses these cases as BUSY (fasttravel.js:568-575). The counter card and the lift items stay usable during a mission.

**4. LOW: `_dropRide` has no guard in its timer, and it keeps a lit jetpack.**
- Its 280 ms `setTimeout` (skysports.js:715) does not check `g.state`, unlike `_ride` (697). Quitting to the title, or a mission starting, in that window still teleports him and starts a skydive.
- With the jetpack lit on the hangar floor, which is allowed, he skydives with its flames, its roar and a police `crime('jetpack')` every 5 s. `jetNow` excludes the jetpack's flight, but `Rig.update`, `jetK` and the crime loop only test `jet.lit && state === 'air'`.
- `place()` clears `p.jet`; `_dropRide` doesn't.

**5. LOW: the jetpack's one-hand swap leaves `combat._preDriveby` set, so a later vehicle exit swaps his weapon.**
- `_oneHand` calls `cb._drivebySwap()` (skysports.js:785), which records `_preDriveby = current` (combat.js:1510). Only `vehicle:exit` clears it (combat.js:713-714).
- To trigger: light the jetpack holding a rifle, cut it, carry on with the pistol, then get into and out of any car. He is switched back to the rifle.

**6. LOW: the $250 "Parachute rig" from the counter is lost on Continue.**
- It only sets `p.chutePack = true` (skysports.js:628). Neither `serialize()` nor the player save keeps it, and `load()` restores it only for a wingsuit owner (993).

**7. LOW: the stats are wrong after jetpack and wingsuit flights.**
- `liftoff` sets `_fallStartY` at the take-off point (jetpack.js:46). A slow jetpack descent from a roof to the street records the roof's height as "Longest fall" (player.js:1239).
- Each Q spread counts as a new "Wingsuit flight" (skysports.js:452). It also restarts `_flight` (446), so folding and spreading again resets the "Longest wingsuit flight" measure.

## Checked and fine
- **Multiplayer wire:** extra 401..689 is inside the server's ±1e6 range, and mode 1 allows 140 m/s. An older game decodes it as a plain freefall.
- **Saves:** old saves load with `load(undefined)`.
- **New game and Continue:** both reset `hasWingsuit` before `respawn()` (main.js:620-655).
- **Key bindings:** a saved set of keys keeps the defaults unless Q or J is already taken (settings.js:241-254).
- **Countdown hold:** `skyPin` is cleared on abandon, fail and stop.
- **Shaders:** the wings, the jet rig and the ghost wings are drawn once at load. The puppets' wings share the player's material program.
- **Audio:** the jet roar stops while paused (the audio context is suspended).
- **Radio lines:** they keep the content rules.
