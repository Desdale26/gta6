# BIKESHOT-REVIEW notes (running log)

Read-only code review of git diff cbed9c9..wild/bikes. Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/BIKESHOT-REVIEW/

## Done
- Read COMMON.md, BIKESHOT.md, BUILD report/notes, full diff.
- Code-read candidates (to verify in headless):
  1. Blast double damage on Jay on a bike: bikes.js 'explosion' listener throwJay(dmg) then combat.js:350 blastDamage
     sees p.state 'ground' and hurts him again (grenade/rocket/charge/aircraft bombs/havoc-air).
  2. Crew riding pillion (missions.js:110-120, npcFire from car.pos+0.3) may trace into Jay's own rider capsule -> onJay.
  3. MP remoteBlast: Jay on bike returns early (mp-combat 405) but world.remoteBlast -> feedback.explosion -> 'explosion'
     -> bikes listener throws/damages Jay without protectedNow/held checks.
  4. mp-world 'hi' rider fallback: amount is unscaled s.dmg (not *0.45) when unseat fails -> 2.2x (x head mult) bike dmg.
## Next
- headless scratch test for 1, 2, NPC hit-rate on bike vs on foot.
## Verified (headless)
- 1 CONFIRMED (blast 2.5 m: 100.9 bike vs 47.8 foot). 2 CONFIRMED (crew heading 0: rear targets 10/10 hit Jay).
- 3, 4 by code reading. Cop rate 60/400 bike vs 183/400 foot (fine). Seat-aimed hits 50/50 (fine).
- Report + JSON written: docs/dev/reports/BIKESHOT-REVIEW.{md,json}. DONE.
