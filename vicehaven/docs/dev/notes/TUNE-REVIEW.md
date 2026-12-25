# TUNE-REVIEW notes (code review, read-only, no browser)

Branch wild/tune, review of 8b89f01..6610f22 (TUNE-BUILD's report lists the hunks).

## Done
- read COMMON.md, WILD.md, TUNE-BUILD report
- reviewed: garage.js (all), tuning.js (API, apply, pack, system), tuneshops.js 600-1187 (runtime), tuning-audio.js,
  carmodels/vehicle/vehicles/feedback/fx/missions/mp-session/mp-puppets/settings/rep/achievements/dailies/phone hunks
- cross-checked callers: main.js resetCars (1556), _resetWorld (548), missions retry (3240-3300), chopshops _swap (918),
  bikes.js mu per step (690), missions.autoSave (3503), main.js pagehide/visibilitychange saves (495-507), server room.mjs kind 0..65535

## Findings (candidates, all verified in code)
1. HIGH exploit: autosave/pagehide while a part is previewed saves v.mods = previewed (missions.js 3470, tuning.js apply sets v.mods). Reload = free part.
2. MED data loss: delivered car waiting at the kerb is in neither list: garage.js serialize 482-483 skips delivery when d.v; reload/quit = car gone ($500 too).
3. MED data loss: resetCars (job retry near Ironside) removes bay cars; _watchInside 220-224 splices removed cars from this.cars (only safe if _despawnAll runs first, i.e. Jay >190 m).
4. MED exploit: chop a tuned car of Jay's (jays) -> vehicles.remove -> _towHome tows it back free (garage.js 321-334; chopshops.js 918-927). Loop: deliver $500, chop up to $4000+, towed back.
5. MED: lock-up keeps any car (job cars, King of the Road gold car, story cars): garage.js 238-264 has no missionOwned/role mission/keep/storyName checks; despawn removes them (mission breaks), gold car duplicates.
6. LOW-MED: respray after a no-buy visit is undone at the next visit: _tuneBase.color captured once (tuning.js 401-404), respray:done (709-714) only fixes v.mods.c1 when v.mods exists.
7. LOW: bike tyres do nothing for grip: bikes.js 690 sets this.mu = this._mu0 * surface every step, overwriting tuning's mu.
8. LOW: previewed horn sticks after leaving without buying: _honk rebuilds vo.horn (tuneshops 884-893); feedback.js 286 only builds when none; _close's apply(saved) doesn't rebuild.
9. LOW perf: four stored cars spawned within 150 m (garage.js 29, 200) even with the door shut; perf.mjs ironside point (-320,1500) is ~73 m away but perf ran without a filled lock-up.
10. LOW: U pressed on foot is queued (input.js 310, up to 4) and toggles the neon on next entering a neon car (tuning.js 729 consumes only in a car).

## Next
- done: report and JSON written and committed
