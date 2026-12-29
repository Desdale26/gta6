# BIKESHOT-CHECK notes (running log)

Worktree /home/user/gta6-wild/bikes/vicehaven, branch wild/bikes, at d9d2500 (BIKESHOT-BUILD done). Read-only play-test.
Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/BIKESHOT-CHECK/

## Progress
- [x] read COMMON, BIKESHOT, BUILD report+notes
- [x] S1 weapon sweep real aim (scratch s1.mjs): all hitscan classes knock the rider off; pistol wreck ~14 rounds, rifle 0.7 s, LMG 0.75 s, sniper 4, DMR 7. No issue.
- [x] S3 police on stationary bike: Jay dies 9-14 s (foot ~10 s); bike loses 170-340. Fair.
- [x] S4 FINDING: grenade near Jay on a bike hits him twice (bikes.js 1368 listener throwJay dmg, then combat.js 1042 blastDamage now he's off): 2 m NPC grenade foot 47 hp left / bike dead; own grenade 1 m foot 46 / bike dead (own cap 90 broken). Bike burning down under Jay: 55, OK.
- next: S5 rockets/GL/molotov/limpet at riders, crowd + wanted, natural pillions, drive-by, car/ped regression, saves, MP.
- [x] S5b FINDING: RPG / grenade launcher aimed at a stopped rider's head (5-7 m) fly through him and blow up 42-50 m behind (aim trace combat.js 1765 has no riders flag; Thrown.update 152-160 tests only crowd + rayCar box, bike box height 1.15 vs head 1.58). Chest aim hits the box: OK.
- [x] S7: pillion share 15-21% of spawns; heat/crimes for a rider kill = ped kill (killPed+shots, heat 2); wounded rider down->flee->walk, never remounts.
- [x] MP two clients (scratch mp-bike.mjs check 90, real server): rider hit = remote, A's bike damaged by B, A killed in saddle -> off, kill feed. 19/19.
- [x] bikeshot-test 28/28, save-test all ok (this checkout).
- next: S8 hitbox vs visible figure (stills), jack a two-up bike, drive-by from car and bike.
- [x] S8: hit volumes drawn over the figures (5 types) match torso/head; jack of a two-up bike: pillion flees; drive-by from bike and car takes riders off.
- [x] S9 FINDING (likely regression): job crew on the back of Jay's bike (real CrewBrain, missions.js 107-119) shooting at hostiles BEHIND: 6 rounds -> 3 hit Jay (31 dmg, player:shot from crew), 3 hit his bike, 0 hostiles hurt. Origin a.pos(+0.3)+1.35 m sits inside Jay's head sphere / pillion capsule (rayRiders returns t=0). Verify vs cbed9c9 copy next.
- [x] baseline cbed9c9 copy (scratch base/): crew 0/6 hits on Jay -> BSC-2 is a regression.
- [x] report docs/dev/reports/BIKESHOT-CHECK.md + .json written; committed. DONE.
