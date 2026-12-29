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
- fix1.mjs / fix2.mjs (scratch) play-verified: C1 (riptide 1 hit 20.3 m/s hp 499; glancing 18.6 then 2.6; thunder 1 hit; car 22.2 one hit hp 350 as before),
  C2 (patrol stands off 13-14.5 m, no hits; driverless Swift over a swimmer: one hit of 37), R5 (prompt 'Take the Harbour Patrol', aboard),
  C3 (officer 1.7 m off, 2.7 m above: bust 0), C5 (cruise 21 km/h through ring: no start; stop: starts), R4 (no restart after finish),
  R6 (rep 30 x4 then capped), R2 (out of rowing boat mid-lake: swim), R1 (no canopy/skyView/wind after chute into bay), R7 (wreck to -7.4),
  C6 (moored launch boarded with F: count unchanged; car +1), R11 (Boat race), C7 (same array).
  Helmsman: d<close now astern while vF > 0.4 (was 1: it crept to 8.7 m).
- C4 (in progress): raised navigation spans. island.js SPANS {paloma_bridge, southbay_causeway: x 580-624}, RAMP 60 (eased), RISE 5.4,
  SOFFIT 4.2 (5.3 m over the water); buildRaised: ramps in 6 m pieces (road/marks/walkways/parapets/railings, ramp colliders), embankment,
  span underside, abutments x0-2.4..x0 / x1..x1+2.4 (sea floor to 5.1, proud 0.5), red/green lights. Piers skipped in the channel.
  world.js _buildSegment: flat road/collider/marks cut at VH.Island.raisedGap(road) = [520, 684]. neonstrand.js festoon follows deckY.
  marinas.js: MOUTHS (602,-288)/(602,790); _via routes police boats through a span between lagoon and bay; Lagoon Sprint re-gated
  under both spans twice (24 gates) -> medal times to re-measure. boats-test race start: cruise through (no start), then stop in ring.
- br1-br3 verified: profile 0 -> 5.4 eased, walkway 5.55, ceiling 4.2 over the channel; car Paloma Bridge at 138-180 km/h no hits
  (Southbay runs hit traffic cars mesa/pipit only); Jay walks up the walkway; riptide, patrol (tallest) and Thunderchild under the spans: no hits;
  riptide into the embankment: solid (18.6 m/s, one hit); swim under: fine; police boat follows a jet ski through the Southbay span (x 602) no hits;
  R3: officers stop at the quay edge (x 780, y 0), no bust while he swims; out of the water they cuff him. Stills br2-* (daytime) looked at.
- Lagoon Sprint: mid-lagoon zigzag kept (the Harbor Point pier at ~545,10). Autopilot 172.7 s, no impacts -> gold 177 / 195 / 222, pay 1200/600/260.
- R3 (jacked crew): crowd.js: a non-down agent deep in the bay (y < wy-0.9) splashes and is removed (swims off).
- WORLD.md and island.js header document the spans.
- br4-br6: car both ways over Southbay with traffic cleared 109-176 km/h no hits, maxY 5.4; deep-water walker/officer removed; race shot under span.
- Suite: smoke 73/73 (784 calls), save-test pass, boats-test 31/31 (autopilot 165.1 s -> gold 169/186/211), mp-test 3,5,35: one flaky count in 5
  (copiesBefore 2: traffic car within 6 m) -> rerun --only 3,5 queued; mpr8.mjs (R8 online passenger) passes; validate-story 0 problems.
- WILD.md had been committed by mistake in 446b826: untracked again (git rm --cached), file kept.
- Report drafted: docs/dev/reports/BOATS-FIX.md (placeholders MPRERUN / DRYRUN / PERF).
- Done: dry-run --dlc 51/51; mp-test --only 3,5 rerun 29/29; perf after (scratch perf/boats-fix.md) vs BOATS-CHECK: calls same or lower, ms within noise. Report final.
