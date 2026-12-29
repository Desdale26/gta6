# WILD-REVIEW notes
Code review (read-only, no browser) of git diff 8b89f01..HEAD in /home/user/gta6 (HEAD c5cf885).
## Status
- [ ] read WILD-MERGE report, conflict resolutions
- [ ] shared files review
## Findings so far
(none yet)
## Done
- read COMMON/WILD/BIKESHOT, WILD-MERGE report; listed files >1 branch touched (main, achievements, index, radio-hosts, phone, mp-puppets, combat, settings, rep, mp-session, missions, minimap, mapview, humanoid, crowd, camera, player, vehicle(s), bikes, feedback, ui, police, dailies, world)
- achievement ids: 128 unique, every unlock id exists. saveKeys unique.
- key bindings: Q wingsuit, J jetpack, U neon; pad L3 sprint+wingsuit, Dpad-down horn+jetpack. No clash found yet.
- BIKES-MERGE rayRiders/saddlePoint rotation math checked vs stuntphys pose (YXZ): correct.
## Candidate findings
1. (low) garage.js:360 _towHome tows a SUNK tuned car (main.js:1695 sets v.sunk, never wrecked) home free, "dumped on the street". boats x tune.
2. (medium) busy lists don't know each other: rampages.js:190 _busy lacks casinoHeist.busy()/marinas.run; casino-heist.js:408 _canStart lacks rampages.active, gravityYard.run, challenges.active, marinas.run; stuntpark.js:759 lacks casinoHeist; skysports.js:524 busy() (roof lifts teleport) lacks casinoHeist/rampages/gravityYard. casino x stunts x sky.
3. (low, perf rule) humanoid.js _swimPose (~line 1015) allocates tr/cr objects, arm() arrays, closures, key array every frame per swimmer (Jay + remote swimmers). Not flagged by BOATS-REVIEW.
4. (low) Outbreak: story listeners stay live (only update() is mpOff): achievements.js:383 combat:hit head bumps 'headshots' (Sharpshooter), :386 pickup:collected (Scavenger, outbreak drops via combat.addPickup outbreak.js:1326); rep.js:303 on() only checks state, :368 +75 XP per achievement incl ob_* -> Rep level-up banners in Outbreak (needFor(1)=80), _applyVitals health perk at L5.
1b. extend #1: _towHome also takes crushed cars (ironside.js:1387 vehicles.remove after baling) and job cars (missions.js:3153 removes run.cars; casino-heist _car missionOwned) once tuned (tuneshops _fits has no mission/missionOwned check; tune:bought sets jays) - bypasses _watchInside's own exclusions (garage.js:258).
4b. extend #4: dailies.js:406/414 _event only checks state; Dailies.reset rolls tasks (dailies.js:604) -> 'pickups' (pickup:collected) and 'rep' (rep:xp) tasks complete in Outbreak with banner + giveMoney (dailies.js:462-465).
## Checked, fine
- mp: no new message types; swim flag 32768 unique; tune look 15 bits <<1 in kindBits (police from type, not D[4]); wingsuit in extra; mp-world 'hi' rider/pillion kinds inside existing message.
- Outbreak start/quit: systems mpOff incl. district systems (casino, marinas, gravityYard are district Systems); garage setter OK; loan restored by rampages.stop on toTitle before Outbreak.
- combat.loan never cleared by combat.load(null) but every path (toTitle stop, reset, load, died, arrested) ends the run first.
- heist _begin is on foot at the board, so preSave.vehicle (no mods) is normally null: not a finding.
- radio EVENTS lacks jackpot/heist but that is casino-branch as built (EVENTS only feeds 'hot'), not a merge loss.
## Next
- DONE: report + JSON written and committed
