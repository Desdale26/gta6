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
