# BIKESHOT-BUILD report

Branch wild/bikes in /home/user/gta6-wild/bikes/vicehaven. Commits: f821750 and 414eb6b, plus the one that adds this report. Nothing pushed.

## What was wrong (checked at cbed9c9)
The lead's scouting was right. One more thing: police and odd-job shooters aim at `p.vehicle` when Jay rides, and an aimed hit on a vehicle only dents it. So **Jay on a bike could not be shot at all**, and the bike lost about 6 health a hit out of 1000. There are no police, gang or story bikes anywhere. The only AI riders are traffic (bikes.js wraps TrafficSystem.spawnAt). Pillions only appeared with Jay (crew) or in Multiplayer.

## What I built (file:line)
- **Hit test, js/vehicles/bikes.js 873 `rayRiders`:** each seated person is a flattened torso capsule (hips to shoulders, 0.52 m wide and 0.32 m deep) plus a head sphere, placed where `ridePose` sits them and leaned with the bike. A 2.2 m reject test runs first. Nothing is allocated, and the kit mesh is never raycast. The helpers are at 623/649, `riderMask` at 858, and head points were added to ridePose.
- **combat.js 1432 `trace(..., riders)`:** a bullet ray can return `{type:'rider', v, seat, head}`. The rider wins unless the bike box is struck more than 0.75 m in front of them and below 0.9 × seat height. Above that height the box is only air around them; without this rule, shots from behind hit the bike's tail.
- **Player shots, combat.js 1632/1683:** every pellet's rider hits are collected first. After the loop, `Bike.unseat` (bikes.js 928) turns the rider into a crowd agent dressed like the kit figure (jacket, jeans, a cap for the helmet), knocked off with the bike's speed plus the bullet's push. That agent then goes through the existing `struck` path. So bleeding, ragdolls, headshots (×4.5 for the pistol), hit and kill markers, `agent:died`, police `killPed`/`shots` and stats all behave exactly as for a pedestrian. A shot rider never remounts. The riderless bike coasts, weaves for 0.35–0.75 s (fixedUpdate 713) and then topples through the existing fall-and-slide path.
- **Pillions:** 20% of two-seat traffic bikes now carry a helmeted pillion (spawnAt wrap 1412; one extra draw call, cache limited to 25 looks per type; single player only). A shot pillion falls off to the side, and the rider panics (aggressive, ×1.3 speed) and rides on. If the rider is shot, crashes or gets jacked, the pillion comes off too.
- **NPC fire, combat.js 1983/2022:** when the target is Jay on a bike, 65% of shots are aimed at him in the saddle. A hit on him does the same damage as on foot. If he dies in the saddle, `fallOff` (1275) throws his body off and the bike goes over. AI riders caught by NPC fire come off as people. A crew member riding pillion with Jay still counts as the bike, so story crew stay safe.
- **Bikes can be wrecked:** `Bike.damage` (830, HURT at 122) applies bullets ×5.8 (2.6 × the weapon's damage), blasts ×2.5, fire ×2 and crashes ×0.45 (as before). NPC fire on Jay's own bike is ×3.5. `Bike.explode` (841) throws the rider, the pillion and Jay first; Jay takes 55. The blast is smaller (feedback.js 71: 0.55 scale, 110 damage to people), engine smoke is lighter, and the wreck is charred using one shared material.
- **Blasts, bikes.js 1368:** a blast throws anyone on a bike within 85% of its radius. Jay takes the on-foot blast formula.
- **Multiplayer, no new messages:**
  - A remote player on a bike becomes a `remote` hit (mp-combat.js 155 `_traceRider`), and their own game applies the damage.
  - A rider on someone else's traffic bike is sent to its owner as `hi` with kind `rider`/`pillion`. The owner takes them off and reports the kill (mp-world.js 1270). Older clients just treat it as a dent.
  - Aircraft guns (aircraft.js 1322) and the tank's MG (tank.js 548) also knock riders off.

## Numbers (tools/bikeshot-test.mjs, real fire-key presses)
- Pistol: on fire after 10 body shots, wrecked after 12. A burning bike blows up within 7 s.
- Rifle burst: 1.15 s. SMG burst: 1.5 s. Shotgun at 6 m: 3 blasts.
- A car still takes 15.3 per pistol round, the same as before.
- Out of 40 well-aimed cop rounds at Jay on a bike, 20–25 hit him and 12–16 hit the bike (21.6 each). The bike was still at about 700/1000 afterwards.

## Tests
- **bikeshot-test 28/28.** It covers:
  - headshot kill, with the kill marker and `killPed`
  - a wounded rider who doesn't get back on after 10 s
  - a pillion shot off while the rider rides on
  - a back-wheel shot that misses the rider and dents the bike
  - the wreck counts above, and a car unchanged
  - a bike blast and a grenade throwing both riders off
  - NPC fire hitting Jay, and Jay shot dead in the saddle
  - an NPC round taking a rider in the way off the bike
  - Multiplayer shooter and owner sides, on stub sessions running the real MPCombat/MPWorld code
- **Other suites:** smoke 73/73, save-test all passed, mp-test `--only 3,5,35` 44/44, validate-story 0 problems.
- **Perf (medium):**

  | Spot | Before | After | A/B before | A/B after |
  |---|---|---|---|---|
  | downtown | 10.3 ms / 616 calls | 9.6 / 617 | 9.3 / 618 | 12.6 / 630 |
  | onfoot | 10.7 / 600 | 9.6 / 653 | 9.7 / 633 | 11.7 / 611 |
  | drive | 8.0 / 493 | 8.1 / 599 | 8.4 / 486 | 8.0 / 499 |

  Before/After are separate runs. The A/B columns come from one run (old copy first, then the new build), which shows that the draw-call differences are traffic randomness, as is the ms jitter on a shared machine. The change adds no per-frame work and no new shader programs.
- **Screenshots I looked at:** rider tumbling beside the weaving bike, then lying on the road with the bike down; two-up traffic; pillion on the road while the rider rides off; burning bike; charred burning wreck; Jay's body beside his fallen bike.

## Rough edges and what's left
- Melee and molotov fire don't knock riders off. The hit volumes leave out arms and legs, so a shin shot hits the bike.
- A pillion's fall can make the rider brake briefly for the body (traffic.js's existing body check).
- The test aims exactly at the spot under test (`_aimRay` set to the target), so it doesn't measure aiming difficulty.

## Edits outside bikes.js
combat.js, mp-combat.js, mp-world.js, vehicles/feedback.js, vehicles/aircraft.js, vehicles/tank.js (all small, local edits), and the new tools/bikeshot-test.mjs.

## Suggested What's new text
"Bikes have teeth now, and so do bullets. Shoot a rider and they come off the bike: hurt, dead or running, and they won't climb back on. The bike rolls on, weaves and goes down. Some riders carry a passenger you can pick off the back. Bikes are no longer bulletproof: a dozen pistol rounds sets one alight, and it blows up with whoever's still on it. Watch yourself too: on a bike there's nothing between you and a copper's bullet."
