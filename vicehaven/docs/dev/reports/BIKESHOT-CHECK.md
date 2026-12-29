# BIKESHOT-CHECK report (play-test, read-only)

Branch wild/bikes at d9d2500, worktree /home/user/gta6-wild/bikes/vicehaven. No game or tool files changed. Every browser run went through /home/user/gta6-wild/vb. Scratch scripts: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/BIKESHOT-CHECK/ (s1–s9, mp-bike.mjs).

## Findings (3)

**1. Jay on a bike takes blast damage twice (important).**
- Cause: bikes.js 1368 'explosion' listener throws Jay off with damage. Then the caller's combat.blastDamage (combat.js 350 → 1039) hits him again, because he is now on foot.
- The same pattern is in havoc-air.js 1003-1004 and aircraft.js 1871-1872.
- Real Thrown._explode with an NPC frag:
  - 2 m away: on foot he is left on 47 hp; on a bike he dies (knocks of 96 and 88).
  - 4 m away: on foot 68 hp; on a bike 28.
- Jay's own grenade at 1 m: on foot the 90 cap leaves him on 46; on a bike he dies (90 + 90). That breaks the "your own blast doesn't kill you outright below Hard" rule.

**2. Crew riding on the back of Jay's bike shoot Jay (important, regression).**
- How: the real CrewBrain rides along (missions.js 112-119: a.pos = bike centre + 0.3, and hidden, so no muzzle). npcFire's trace now tests riders (combat.js 2012) and ignores only the shooter. The ray starts inside Jay's head/torso volume, so rayRiders returns t = 0, then onJay (2015) and p.damage.
- Test: a stationary bike, three hostiles 16-20 m behind, 20 s.
  - cbed9c9: 0 of 6 rounds hit Jay, and a hostile was hurt.
  - This branch: 6 of 7 rounds hit Jay (41 + 21 damage, `player:shot` from the crew member), and 0 hostiles were hurt.
- Hostiles ahead or to the side: no hits on Jay.

**3. Rockets and grenade-launcher rounds pass through a rider's head (medium).**
- Cause: the aim trace (combat.js 1765) has no riders flag, so a crosshair on the head finds the world 47-75 m behind. Thrown.update (152-160) tests only the crowd and the rayCar box, which is 1.15-1.25 m high; heads sit at 1.58 m.
- Test: a two-up bike stopped 5.4 m in front of Jay.
  - RPG at the head blew up 41.9 m behind. Both riders rode on untouched (screenshot s5-rpg-head: rider and white-helmeted pillion still seated).
  - Grenade launcher at the head: the same, 49.7 m behind.
  - Aimed at the chest, both hit the box and wreck the bike (2 dead).
- Before the change, nobody on a bike could be hit at all. Now bullets hit them and rockets don't.

## What works (verified)

**Every hitscan weapon, real aim** (camera turned onto the target, real `_aimRay` with spread and assist):
- Pistol, revolver, SMG, PDW, LMG and rifle take the rider off in 1 round.
- Shotgun and sawn-off do it in 1 blast at 9 m.
- Sniper and DMR headshots kill. The minigun needs 8-9 ticks while it spins up.
- Body shots wreck a moving bike in:
  - pistol: 14 rounds
  - revolver: 7
  - rifle: 0.7 s
  - LMG: 0.75 s
  - PDW: 1.0 s
  - SMG: 2.4 s
  - sniper: 4
  - DMR: 7
- The blast kills a rider who is still on the bike.

**People, police and traffic:**
- Hit volumes drawn over five bike types (stills s8-hitbox-*) sit on the torsos and helmets.
- A witnessed rider kill gives killPed + shots and heat 2, the same as a pedestrian.
- A wounded rider goes down, flees and walks away. He never remounts.
- Pillions are 15-21% of 1,800 real spawns. Jacking a two-up bike: the pillion runs off.
- Drive-bys from a bike and from a car take riders off.

**Jay under fire:**
- 4 officers at 14 m, Jay sitting still: on a bike he dies in 9-14 s (4 runs), on foot in 10 s. His bike loses 170-340 health.
- Shot dead on a bike: the body comes off and the bike goes down. Respawn is normal.
- His bike burning down under him costs 55 hp.

**Multiplayer**, two real clients on the local server (mp-test copy plus my check 90): 19/19 passed.
- B's pistol on A in the saddle is a remote hit (A lost 20 hp).
- Shots low on A's bike damage A's bike (-522 after 6 rounds).
- A shot dead on the bike comes off, with "Bea took out Ava" in both kill feeds.

**Suites:** bikeshot-test 28/28; save-test all ok; no page errors in any run. I did not re-run smoke or perf (the build ran them at the same code).
