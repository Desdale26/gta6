# VEH-FIX notes (fix the VEH-REVIEW findings)

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/VEH-FIX/
Findings: docs/dev/reports/VEH-REVIEW.md (+ .json). Reviewer scripts reused from scratchpad/VEH-REVIEW/.

## Status
- [x] read COMMON, VEHICLES, VEH-REVIEW report/json/notes
- [x] F1 HIGH monster passes through cars between its wheels -> REAL, FIXED. fleet.js: roofAt counts a fallen bike lower;
  CONTACTS table (axles/diffs at z +-1.65 clearance .74/.62, frame rails x +-.52 clearance .97); tyres sampled
  TYRE_LEAD 0.5 ahead of the hub with a tread margin .42; _ground4 rewritten (axle contact lifts its wheel pair, frame lifts
  all); squash once per step (_crushN), throws a bike's rider (o.crash 14); _resolvePair skips the bounce only when the
  car is engaged (_crushT < 0.2 s) or lower than the body (top < mon.y + 1.6). monster.mjs: halcyon/pipit/zephyr head-on/
  kestrel/nippy across/halcyon 45 & 90/mesa (1.89 m pickup) 6+10 m/s/mudpup/3 m/s: all crushed (flat .42, -420 hp, moved 0),
  AI kestrel/nippy riders thrown; truck lifts .24-.68 m. errs 0.
- [x] F2 HIGH cars inside fixed-spot vehicles -> REAL, FIXED (root: every build-time spot exclusion was wiped by
  clear()/resetCars, driveways/gates from clearSpots too). New spot flag `blocked` set where spots are excluded at build:
  fleet.js _fixed + LONG neighbours, westnorth-kit.js clearSpots; vehicles.js clear() `s.used = !!s.blocked`; main.js
  resetCars `s.used = !!s.blocked || ...` (1-line edit, shared file). fixed.mjs: 84 blocked, 0 free after newGame/respawn/
  2nd newGame; no free kerb spot under any fixed spot (all systems); limo/limo/peregrine: nothing inside; F at downtown
  limo -> limo in 1.3 s.
- [x] F3 MED heli never lands with Jay <13 m -> REAL, FIXED airside.js:4341: blocked only by something on the pad
  (< 6.5 m + its radius: rotor 5.25, painted square +-7). heli.mjs (fresh visit, Jay waiting x m from the middle, then W to
  the door, E): 10 m, 9 m, 8 m -> lands at t 99 s, walk 1.8-2.2 s, sparrow taken in 2.5-2.8 s (shot heli_8); 3 m (on the
  pad) -> hovers, leaves after 25 s (intended). Note: a stolen sparrow left on the pad blocks it too (correct).
- [x] F4 MED nobody boards buses -> REAL, FIXED. fleet.js: people now WAIT at stops near Jay: Fleet._waiting (1 Hz,
  stops < 120 m, 1-3 by a stop hash, 0-1 at night; spawned out of sight like crowd walkers: d >= 80 or not visible),
  _waitSpot (pavement 1.8-2.8 m back from the stop point, along the kerb, ground/solid checked, cached st.spots),
  module brains waiting() (stand facing the road, some on phones; flee/knocked -> brain dropped; expired d > 150) and
  boarding() (shared by passers-by). board(): waiting ones first (max 4 total), queue refills 25-60 s later.
  crowd:threat listener in the constructor sends waiting people running (crowd.threat skips brained agents).
  reset() clears queues. bus.mjs: Jay's bus from 100 m back, 6 stops: 1-4 passengers every time ($3-$12); still
  bus_waiting shows 3 people at a flag stop. busai.mjs: AI bus spawned on each stop's own road, 12/12 stops: pulled in
  at 14 s and took 1-4 people.
- [ ] F5 MED AI riders thrown by AI bumps (bikes.js ~770, ~1042)
- [ ] F6 MED junction gridlock (traffic.js ~349, ~375)
- [ ] F7 LOW bus barely fits spray_1 (sprayshops.js ~390)
- [ ] F8 LOW grass square at Sandpiper junction (160,1048)
- [ ] final checks: node --check, smoke, save-test (validate-story/dry-run if districts touched)

## Resume 2 (Dec 7, after the weekly limit)
- The lead committed WIP a53c8f9: bikes.js (+48: AI-vs-AI shunt < 1.5x throwAt doesn't throw; a thrown
  traffic rider gets a remount() brain: walks back, rides on with a fresh LaneDriver in 'shaken') and
  traffic.js (+37: _jamT/_jamLimit gridlock breaker using _ringWith (blocker ring of up to 5) and
  _roomBehind, reverses 1.6 s). Neither tested/logged in these notes. Scratch scripts remount.mjs,
  soak.mjs (BASE=1 env disables the ring breaker), bikesoak.mjs exist. Now: verify + finish F5, F6.
- F5 progress: remount.mjs passes (thrown at 20 m/s -> back on and riding in 3.75 s, moved 14 m, not with
  Jay standing by; AI shunt 10 m/s on a nippy stays on, 13 thrown; Jay at 10 thrown). thrown.mjs (new: wraps
  bike crash, logs what an AI rider was thrown by + its history): the remaining throws were bikes riding into
  PARKED cars at the kerb, a signal pole on a junction corner, kerb props, and head-on into oncoming traffic
  after a turn. ROOT CAUSE: bikes.js fixedUpdate scaled inp.steer by need/lock for AI too, so an AI rider
  steered only ~20-40% of the angle traffic.js asked for -> ran wide and wandered. FIX bikes.js ~667: AI is
  clamped to need instead (player scaling kept). lanetrack.mjs (sandpiper 150 s, half bikes): bike offset from
  lane line p95 1.94 -> 0.24 m, max 5.93 -> 0.87 (cars 0.23/1.25); curves p95 2.04 -> 1.26 (cars 1.51).
- F5 after the steer fix: thrown.mjs sandpiper half-bikes 300 s: 5 thrown -> 1 (a Mesa turning left across a
  kestrel at 15.9 m/s closing: a real smash); AI-bike bumps 27 -> 12. downtown 300 s: 1 (pole, before fix).
- F6 soaks (soak.mjs, with the ring breaker + bike steer fix): dtE downtown 300 s: 1 ring broken in 2.5 s, no
  stall >= 30 s (longest still 14.5 s); spE sandpiper: 1 ring 2.5 s, none; dtF downtown: 0 rings, none; dtG
  (-97,-300 17h): 3 rings, longest 3.5 s, none; spNF (ordinary cars only): a halcyon held 70 s at (158,1054) by a
  PERSON on the road (pGap 1.4, blk null) with 2 queued -> TODO look at pedestrians standing in that junction.
  BASE=1 sandpiper (breaker off): no ring formed that run (random).
- F7 code done (sprayshops.js): PULL 1.6 m slack in shopAt for a vehicle that fits (2*hz+0.3 < booth), job.pull
  rolls it in along +q (f.vx,f.vz) at 2.2 m/s before the door timeline starts (j.t frozen). spray.mjs written.
- F8 ROOT: world.js _buildGround subtracts outer road SEGMENTS from the y=0 ground grass but not the
  intersections: all 169 junctions outside the core had grass level with the tarmac (z-fight; grass won in
  Sandpiper). FIX world.js ~373: subtract outer intersections too. probe.mjs: (160,1050), (0,920), (288,660),
  (-96,-760) now hit only 'road'; shot probe_sp_after shows tarmac.
- F7 DONE + hint: sprayshops.js _shortOf(): nose > 1 m into a booth, stopped 1.2 s, back still out (beyond the
  slack) -> toast 'Pull right in: the door has to come down behind you.' once a visit (not while backing out
  after a respray: _finish sets _shortTold). spray.mjs (real W/Space/E): bus 0.6 m short in all 4 shops -> card,
  rolled in to tail 0.15 inside, door down, nose 0.55 m (spray_1) / 2.55 m clear of the back wall, recoloured,
  repaired, backed out with S, no card/hint after; bus 0.09 short spray_1 ok; bus 2.4 short -> no card, the
  hint; halcyon mid-booth (pull 0) ok; bintruck 0.76 short spray_2 ok. Pictures spray_f7_0_before /
  _2_door (forecourt still: bus inside, door coming down). (paid -270 in the first run = the daily
  'respray' task's reward.) Note: headless shot() ignores game.cameraShot (renderOnce): use still().
- F6 extra (found in spNF/pblock.mjs): a BODY lying in the lane (a pedestrian knocked down crossing, onRoad
  true) held traffic 21.5 s / 70 s until the crowd cleared it (deadTime > 25 s AND out of sight). FIX:
  crowd.js blockingPoint returns the person (or null) and skips `except`; traffic.js _senseAhead notes
  _bodyAhead (dead or state 'down'), _bypassStep treats it like a parked car (stub {agent,pos,hx .5,hz 1}),
  the bypassed body is skipped while going round. body.mjs: 3 halcyons stop, wait (a red light ahead too),
  go round with 1.9-2.5 m centre clearance, no damage. (Bodies with onRoad false were never obstacles:
  unchanged, cars drive over them as before.)
- NEXT: final soaks (dt + sp with bikes, spNF), then node --check, smoke, save-test, validate-story/dry-run
  (world.js ground touched -> run them), report.
- Final soaks (all fixes in): dtH downtown 300 s: 2 rings broken in <= 3 s, no stall; 1 nippy thrown at 14.6 m/s
  239 m from Jay (a real smash; its rider expired out of range, so no remount there). spNF2 (cars only):
  clean, longest still 11.5 s. halH halcyon 240 s: clean. Totals for F6 over 8 soaks: 7 rings, all broken in
  2.5-3.5 s, no car stopped >= 30 s except the body case (now fixed). validate-story: 0 problems.
- NOW: smoke test, save-test, then report.
- FINAL CHECKS: node --check bikes/traffic/crowd/sprayshops/world OK; smoke 73/73 ("all checks passed");
  save-test all passed; validate-story 0 problems (1 old warning). busai.mjs regression: 9/12 stops pulled in
  and boarded 1-3; the 3 misses were the TEST (bikes.js swaps a share of traffic.spawnAt calls for bikes even
  with an explicit type -> re-roll added; oldmarket/Westgate-vistaverde: the test's spawn lane wasn't on the
  stop's line, lo.x 21 m / already past). In game only traffic.js calls spawnAt (random mix), so harmless.
- Report written: docs/dev/reports/VEH-FIX.md. DONE.
