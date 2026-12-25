# BOATS-REVIEW notes

Code review (read-only, no browser) of wild/boats against 8b89f01.

## Progress
- Started: read COMMON.md, WILD.md, BOATS-BUILD report. Diff: 28 files, +4196.
- Read the whole diff: water.js, swim.js, boats.js (physics, fx, helmsman), marinas.js, and the hunks in player/vehicles/main/camera/combat/mp/phone/bay/districts/radio/achievements.
- Findings so far (all from code; no browser):
  1. Skydive into water: swim branch returns before _updateSky (player.js:1591-1594 vs 1675), _skyQuiet only for vehicle/knocked/dead (1528): canopy, sky camera, wind, altimeter beeps stay on.
  2. Willow Lake walk-on-water: exitVehicle spot uses physics ground = meadow 0.2 m under wy (vehicles.js:778-783, redwater.js:1027); checkGround/checkAir never switch to swim (swim.js:149-173).
  3. Officers/peds walk into water on the bed and can arrest a swimmer (police.js:285-290, 676-686; crowd.js:862-864); quay railing removed (marinas.js:54-58).
  4. Races restart when stopping after the finish (finish = start for 3 races; marinas.js:582-617).
  5. Patrol boat cannot be taken (marinas.js:443-455, 497-500; swim.js:653): Coastguard/Admiral unobtainable.
  6. Boat race Rep uncapped ('boatrace' not in rep.js LIMITS).
  7. Wrecked boats never sink (boats.js:1000-1003 vs spring 943-954).
  8. MP passenger in sunk puppet car not rescued (main.js:1657-1677).
  9. Per-frame filter allocations in _updatePolice (marinas.js:438, 457).
  10. VH.Boats.prebuild never called.
  11. Boat races show as "Street race" on the big map (mapview.js:79).
- Next: write report + JSON, commit notes and report.
- Report and JSON written; committing.
