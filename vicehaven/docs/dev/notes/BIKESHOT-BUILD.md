# BIKESHOT-BUILD notes (running log)

Worktree /home/user/gta6-wild/bikes/vicehaven, branch wild/bikes. Browser lock: /home/user/gta6-wild/vb <cmd>.
Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/BIKESHOT-BUILD/

## Scouting (verified at cbed9c9)
- Police/oddjobs aim at p.vehicle when Jay rides: npcFire's aimed hit on the target car does dmg*0.6 to the bike
  (pistol ~6/hit vs 1000 health); Jay takes NOTHING on a bike today.
- No police/gang/mission bikes exist: AI riders = traffic bikes only (bikes.js TrafficSystem.spawnAt wrap).
  Pillions only with Jay (crew inCar) or MP (mpPillion).
- trace(): crowd raycast (vertical cylinder), then rayCar box (height = v.height, rider's chest/head above it).
- Event order: bikes.js 'explosion' listener registers at script load, before crowd's (constructor) -> runs first.

## Plan / decisions
- trace(..., riders) 10th arg: 'rider' result {v, seat:'rider'|'pillion', head, jay}. Rider wins over the bike box
  when within 0.75 m of the box entry. Hit volume: torso capsule hip->shoulder r .26 + head sphere r .18 in the
  bike's leaned frame (ridePose pts).
- Bike.unseat(seat, why, ...) -> crowd agent (look matched to the kit rider), bike wobbles then topples.
- Player hitscan: rider hits gathered per bike+seat, unseated after the pellet loop, then the normal struck loop.
- Bike.damage: bullet x5.8 (player/remote), NPC on Jay's bike lower; blast/fire x2.5; crash x0.45 (as before).
- Bike explosion scale 0.55 (feedback.js). Bike.explode throws rider/pillion/Jay first.
- AI pillions on ~20% of two-seat traffic bikes (helmeted kit figure, bounded geometry cache).
- MP: traceRemote tests remote riders on bikes (mode 5/6) -> 'remote'; puppet traffic bikes: 'hi' kind 'rider'/'pillion'
  (no new message; old clients treat as bike damage).

## Progress
- [x] perf before: scratchpad perf/before.md (downtown 10.3 ms / 616 calls, onfoot 10.7 / 600, drive 8.0 / 493)
- [x] bikes.js: HURT, PILLION_SHARE, rayCapsule/raySphere, Bike.riderMask/rayRiders/unseat/_personLook/explode/damage,
      wobble in fixedUpdate, AI pillion in spawnAt wrap + updateVisual, jack takes pillion off, throwRider via unseat,
      throwJay(damage, source), fallOff on player:died, 'explosion' listener.
- [x] combat.js: trace(..., riders), seatHit(), hitscan 'rider' gather -> unseat after pellet loop, npcFire aim at Jay
      on a bike + onJay branch + rider-in-the-way. feedback.js: bike blast 0.55 / 110 people dmg, smaller smoke.
- [x] mp-combat.js _traceRider; mp-world.js 'hi' rider/pillion; aircraft.js / tank.js guns seatHit.
- [x] tools/bikeshot-test.mjs 28/28 (torso capsule had to be flattened: 0.16 deep x 0.26 half-wide, else it hid the head from behind)
- [x] trace: the car box above 0.9 x seat height doesn't shield a rider (shots from behind hit the bike's
      tail box first); test aims lean-aware (a bike leans 0.4 rad through the junction).
- [x] wreck burnt look: shared mats().burnt on the frame when setDamage(1).
- [x] bikeshot-test 28/28, smoke 73/73, save-test all, mp-test --only 3,5,35 44/44, validate-story 0 problems.
- [x] perf after (scratch perf/after.md); A/B run against a cbed9c9 copy for the drive spot's call variance.
- [x] report docs/dev/reports/BIKESHOT-BUILD.md, committed. DONE.
