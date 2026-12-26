# BOATS-FIX notes (fixer, wild/boats, from afa2c62)

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/BOATS-FIX/
Every browser run through /home/user/gta6-wild/vb.

## Findings to verify and fix (C = BOATS-CHECK, R = BOATS-REVIEW)
- C1 high: wall hit counted twice -> jet ski wrecks/explodes (vehicles.js:387, boats.js:997)
- C2 high: patrol boat runs down swimmer; swim hit every fixed step (marinas.js:499, boats.js:1338, swim.js:270/343)
- C3 med: arrest from boardwalk 2.4 m above (police.js:686 no height check)
- C4 med: causeways in the water, lagoon closed, no racing under bridges
- C5 low: Willow Slalom ring auto-starts while cruising
- C6 low: every boat boarding counts as a car taken (main.js:441)
- C7/R9 low: per-frame .filter in _updatePolice; this._froze never set (marinas.js:918)
- R1 high: parachute into water leaves skydive running (player.js:1591)
- R2 high: walk on Willow Lake (swim.js checkGround/checkAir)
- R3 med: police on foot follow swimmer on the sea bed; Paloma Harbour quay rail removed (marinas.js:54-58)
- R4 med: stopping after the finish restarts race
- R5 med: police boat can't be taken (Coastguard/Admiral)
- R6 low: race Rep no cap
- R7 low: wrecked boats never sink
- R8 low: MP passenger in sunk car not rescued (main.js:1657)
- R10 low: VH.Boats.prebuild never called
- R11 low: big map says 'Street race' for boat races

## Progress
- C1 verified real (c1.mjs: contact point 16 m along the causeway's 0.3 m parapet box -> impulse into spin, vel 20.3 -> 20.2, second hit next step).
  Fixed in vehicles.js _satBox: face-to-face contact = middle of the overlap along the face. After: one hit (hp 499), vel.z -3.65. Commit 1.
- Code fixes committed (not yet play-verified): C2 (Helmsman vMax=sqrt(5*(d-close)), close 16 for a swimmer; swim._struck 0.8 s / same boat 2.5 s),
  R5 (swim._findBoat allows a police boat with driver 'ai'; board = crew over the side, jacked), C5/R4 (S.armed per ring, stop <1.5 m/s for 0.8 s),
  C7/R9 (_dropRemoved in place, alive count loop, _froze set/cleared), R6 (rep 'boatraceMedal' + 'boatrace' [120,600] in rep.js),
  R11 (type 'boatrace', MV.TYPES.boatrace, glyph alias), R1 (player.js swim -> _sky.reset + _skyQuiet), R2 (swim.checkGround lake floor),
  R3/C3 (crowd._deepAhead stops agents at deep water; police officers hold; _updateBust: no swim, |dy|<=1.2), C6 (main.js boats not cars),
  R7 (boats float line sinks after 6 s), R8 (main.js passenger of a puppet car), R10 (VH.Boats.prebuild(group) all palettes + warm models).
- Next: verification play script (fix1.mjs), boats-test update (race start = stop in ring), then C4 bridges (raised navigation spans).
