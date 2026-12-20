# MP-CHECK-3 — play-test of stage 3 (trouble together)

Two or three headless pages (real keys for aiming, firing, F) on a local server, plus mp-bots to 8. Scripts and logs: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/MP-CHECK-3/ (s1b, s2-s10).

## Findings

1. **High — a player in a car can't be credited or blasted.** Rifle bursts at Bea's car while she drives it (s1b): car 824 → 40 → wrecked, Bea dies, and both pages' kill feeds say "Bea was knocked out", lastAttacker null, no credit to Ava. Two rockets on the same car: car 704 → 403, Bea's health stays 100. Cause: `MPCombat.remoteBlast` returns at once when we're in a vehicle (js/mp-combat.js:365, "the car takes it"), and hits on our car arrive as the puppet car's `hi` damage, which carries no attacker. The design says blasts are "credited to its sender".

2. **High — spawn protection survives firing a rocket or grenade.** Protected Ava (prot true, P flags 256) hip-fires a rocket at Bea (s3): Bea 100 → 45.7, Ava still protected afterwards (flags 288). `endProtection` only listens to combat:ray, combat:melee, vehicle:enter and aiming (mp-combat.js:57-59, 97); `_throw`/`_fireProjectile` (js/combat.js:1180, 1221) emit none of them. A shielded player can kill others.

3. **High — running over another player does nothing.** s4: Ava holds W at 22-25 m/s down the carriageway (x -96.9) through Bea; on Bea's page the car passes within 0.12-0.36 m of her centre, 3 runs out of 3: Bea unhurt, nudged 1.2 m, no knock, no credit. Cause (pre-existing, also single player, s5): js/vehicles/vehicles.js:565 `toward = -(v.vel.x * nx + v.vel.z * nz)`, where n points from the car to the player, so a car driving at you gives a negative value; s5: a car moving +z into Jay → hitBy null, moving −z away → hitBy speed 20.

4. **High — a wanted player's officers on foot are invisible to everyone else.** s8: Ava at 2 stars, Bea 20 m away. Ava's patrol cars are networked (Bea sees nids 65589 and 65610 at the same spots), but the officers who step out have no netId and aren't in `mp.world.ents`; for 30 s Bea's page shows no police on foot at all, and their shots aren't drawn for her (the npcFire hook needs an ent). Cause: `deployOfficers` runs from `PursuitDriver.update` (js/police.js:117) inside `VehicleSystem.fixedUpdate` (js/vehicles/vehicles.js:149), outside the wrapped `police.update`/`V.update` (js/mp-world.js:364-365), so `W.ctx` is null and `_onAgentSpawn` (mp-world.js:573) skips them. js/crowd.js:415 uses the same path.

5. **Medium — a shop one player has just robbed can be robbed again by another at once, and the bags collide.** s6: Ava robs store_7 (bag store_7|1, $370) and leaves. Bea's till is still full: `stores.until` is set only in the robber's game (js/world.js:794), and mp-holdup.js sends no refill time. Bea robs the same till straight away. Her bag key is store_7|1 too, because `_bagN` counts per client (js/mp-holdup.js:156, 165). The server overwrites Ava's bag (server/room.mjs:1519), and the client's `_bag` ignores the duplicate key (mp-holdup.js:312). In my run neither player was paid for standing on the bag spot (money 1500 → 1500 for both). That run placed them by teleport, so the missing payout's exact cause is not isolated.

## Verified working
- A shot at a clerk posed for another player's robbery goes to the robber's clerk, and the hold-up ends on both pages (s2).
- An overflow 9th bot is put in "Vicehaven 2" (s9).
- Bandwidth, measured as totals over 15.3 s with 2 pages, 6 firing and chatting bots, a firefight and heat 2 (s10): owner up 12.75 KB/s at 8 msg/s; the other page down 21.3 KB/s at 10 msg/s. Both are inside ≤24/≤25. The 1 s `net.stats` counter spiked to 51 KB/s on a slow page only because queued messages were processed in a burst (s9).
- Draw calls max 920 with 8 players.
- No page errors.
- Smoke: 73/73. save-test: all passed.

Not retested this round: reconnect, server restart, chat flood (covered by MP-CHECK-1/2).
