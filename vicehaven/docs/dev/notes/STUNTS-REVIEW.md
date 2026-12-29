# STUNTS-REVIEW notes

Code review (read-only, no browser) of wild/stunts (STUNTS-BUILD, last commit 43016c9) vs 8b89f01.

## Progress (all done; report + JSON written)
- [ ] small hunks (vehicle.js, bikes.js, camera.js, combat.js, settings/ui, achievements, dailies, phone, radio-hosts, rep, districts.js, main.js, index.html)
- [ ] js/streetscore.js
- [ ] js/stuntphys.js
- [ ] js/rampages.js
- [ ] js/districts/stuntpark.js
- [ ] report + JSON

## Findings (file:line, trigger)
- (done: small hunks, streetscore.js, rampages.js, stuntphys.js read once)
- F1 rampages.js:376-379 + _end 513-528: gang cars returned to traffic/abandoned keep v.plow=true and v.noEnter=true (vehicles.js:430 ploughs 6x mass; vehicles.js:628 skips noEnter for entry).
- F2 rampages.js:395 / 365 spawn caps (n+10 people, n+6 cars): targets killed the wrong way (own gun, police, crossfire, shot in splat) use up the cap -> run unwinnable until timer.
- F3 rampages.js:427: kill runs accept run-over kills (e.kind 'impact' while C.current is still the loan gun).
- F4 rampages.js:250/494-498: anything added to the kit during a run (gun shop buys, pickups, stash weapons) is wiped by C.load(loan) at the end.
- candidate: stuntphys pose() for MP puppets (prevPitch not maintained?) - check
- candidate: unwrapped pitch/roll after bail-out mid-flip (eject) -> spins on landing
- F5 MP: mp-puppets.js:256-307 fixed() never sets v.prevPitch/prevRoll (stay 0 from place()); stuntphys.js:506-509 pose lerps 0->pitch by render alpha -> another player's car round the loop / rolling flickers.
- F6 rampages _end -> combat.load(was) (combat.js:2109-2116): disposes every dropped pickup (cash/armour/guns from the kills), clears fires and thrown objects in flight.
- F7 stuntphys camera camW module-global never reset; only decays while driving (camera.js:247) -> after leaving the loop not by driving (bail, wasted, quit), next car anywhere eases toward loop side spot.
- F8 unwrapped pitch/roll after bail-out mid-flip (vehicles.js:754 exit allowed in air) -> non-player lerp spins back.
- F9 dailies.js rampage daily need lacks MP check (gravity_medal has it); dailies run online (not OFF_SYSTEMS).
- F10 rampages/gravity _busy miss g.oddJobs.shift (fasttravel.js:575 treats as busy).
- F11 street score cash uncapped rate: ~$2,500 per ~75 s of drifting (x10) -> ~$120k/h, vs odd jobs $150-500/call.
- F12 bail-out banks combo (streetscore.js:322).
- F0 (high) New Game: rampages.js:578, stuntpark.js:818, streetscore.js:542 reset() keep saved state; newGame never calls load().
- F13 content: 6 rampages target Lantern Kings (Teo's gang, Jay's allies; hostile:false in story); Lights Out on turf war 1 start.
- Done: report docs/dev/reports/STUNTS-REVIEW.md, JSON docs/dev/reports/STUNTS-REVIEW.json.
