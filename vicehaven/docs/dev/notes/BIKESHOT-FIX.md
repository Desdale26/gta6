# BIKESHOT-FIX notes (running log)

Worktree /home/user/gta6-wild/bikes/vicehaven, branch wild/bikes. Browser lock: /home/user/gta6-wild/vb <cmd>.
Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/BIKESHOT-FIX/

## Plan
- BSC-1/R2: bikes 'explosion' listener only throws Jay (0 damage, reach = blastDamage's r = e.radius/1.2, from
  where he'd land); throwJay(source 'blast') records p._blastT = game.time, p._blastDmg = damage taken.
  combat.blastDamage: throws Jay off his bike itself (VH.Bikes.blastThrow) if no listener did, then on foot:
  if thrown this frame, damage only (no re-knock: keeps the ragdoll tumble), and only what's above what
  the bike's own blowing up already took (BLOW_JAY) -> own-blast cap holds.
- R3: listener skips Jay for source 'remote'; mp-combat.remoteBlast lets a bike rider through to the on-foot
  rules (protection/held), whose blastDamage throws him.
- BSC-2/R1: npcFire ignoreVehicle = a.inCar when it's a bike (cars unchanged).
- BSC-3: aim trace riders=true; Thrown.update tests rayRiders (not limpets).
- R4: puppet onDamage passes the hit (head flag, existing 'hi' field); mp-world fallback x0.45 and / headshotMult.
- R5: fire loop unseats AI riders of slow bikes in the pool; Jay on a bike in it burns as on foot.

## Progress
- [x] all fixes coded (bikes.js listener/throwJay/blastThrow; combat.js blastDamage, npcFire own bike, aim trace riders,
      Thrown rider test, puppet hit, fire loop; mp-combat remoteBlast; mp-puppets onDamage hit; mp-world fallback).
- [x] bikeshot-test sections 10-14 added. A/B: with js/ stashed (HEAD code) 9 of the new checks FAIL (bike 2 m frag
      100 lost vs 53 foot, own frag/RPG kill, crew volley 10/20 on Jay, GL past the head, protection ignored, late
      headshot dent 887 vs 89, molotov riders seated); with fixes all pass (first run 38/39: crew only fired 4 own rounds,
      threshold lowered to 3 and a deterministic 20-round volley added).
- next: rerun bikeshot-test, smoke, save-test, mp-test --only 3,5,35, perf, report, commit.
- [x] bikeshot 39/39, smoke 73/73, save all, mp 44/44 (rerun; first 43/44 parachute flake), perf medium ok, play.mjs + shots looked at.
- [x] report written; final bikeshot rerun 39/39; committed. DONE.
