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
(none yet)
