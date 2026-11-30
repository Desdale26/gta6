# CARS notes (running log)

## Status
- Step 0 (Nov 30): read COMMON/VEHICLES briefs, BIKES notes, airsidecars.js (pattern), vehicle.js,
  vehicles.js, traffic.js, entry.js, carmodels.js DEFS/INFO, chopshops/sprayshops/audio hooks.

- Step 1 DONE: carmodels.js DEFS limo (stretchDef of the Sovereign, +2.5 m at z -0.3, 5 side windows,
  raised roof panel), torrent (notchback, vinyl roof, blower, quad square lamps, side pipes, stripes),
  peregrine (long-tail, fin blade, light blades, diffuser); INFO rows; WHEEL_STYLES slot/turbine.
- Step 2 DONE: js/vehicles/fleet.js (new): SPECS/OWN/VOICES, kit models (FleetModel + SHAPES per type,
  signs on canvas for the van and the bin lorry), FleetCar (kind 'fleet'), entry profiles, monster
  crush (_ground4 + _resolvePair wrapper), bus stops (_busStop/_jayStop + Fleet.board), bin rounds,
  jingle (horn), traffic/parked wrappers (TRAFFIC/PARKED by district, hours filter), district builder
  'fleet' (flag bus stops on avenues -> world.busStops; System: Fleet = fixed spots + blips).
  index.html:265 script tag; chopshops.js:71-72 prices + hot pools.
- Screenshots looked at (scratchpad CARS/shots c34_*/crear_*): all 9 recognisable; fixed wells
  (liners were outside the wheels), van sign, bin lorry (rounded top, ribs, sign, mouth), fin.

- Step 3 (Nov 30 resume) DONE: FIXED spots in fleet.js (Fleet._fixed: y from groundHeight(x,z,3) so the
  pit karts aren't put on the garage roof; kerbside spots within len/2+4 m marked used); depot buses added on
  the first Fleet.update unless a 'bus' fixed spot already sits in the depot rect (TOWN-B owns the depot).
  Spots: monster (200,1600) infield + (72,1312) stadium car park; karts (125/135/145,1571) yaw PI pit garages;
  icecream (345,940) promenade, (-241,155) Founders Pk, (889,-30) Wonder Wharf, (-615,-458) Kingfisher;
  limo (828.6,-282.6) Strand hotel, (-101.3,-355.4) downtown hotel; peregrine (848.4,-475.4) Heights villa,
  (-493,-337) Crestline drive; tractor (-1398,-1731) Haverly barn, (-659,783) Redwater ranch; bintruck
  (-676,1619.5) recycling lorry row; depot buses (-40,575/583) yaw PI/2.
- Step 4 (handling, runway x -990 z -1450, scratch handling.mjs): tuned. Results (0-60 / 0-100 / top km/h):
  monster 2.8/5.4/128; bus 9.3/-/77; icecream 6.8/-/94; limo 4.4/7.9/160; peregrine 1.6/2.6/279+ (t200 6 s,
  fastest: Zephyr 1.8/3.1); kart 2.4/-/99, 1.0-1.2 g; tractor -/-/43; bintruck 5/-/75. accelG floor in
  vehicle.js is 0.38 g, so heavy ones get spec.accelG (bus/bin 0.24, van 0.3, limo 0.42).
  Torrent tune rear 1.1 / assist 0.42 (1.2/0.38 spun at full lock from 115 km/h).
- Step 5 (world.mjs): F in / drive / F out, damage+wreck, spray, chop, save/load pass for all 9 (the first run's
  bintruck/tractor failures were wrecks left on the test spot). Torrent couldn't be resprayed (livery: true for
  its stripes): carmodels.js setColor now rebuilds a `respray: true` livery body in the new colour, and
  CarModel.livery is false for it.

- Step 6 (features.mjs): monster crushes halcyon/pipit/mesa/zephyr flat (0.42) at 11 m/s and keeps going; it
  ghosted through the Mesa before (roof 1.73 > pos.y+1.4 -> not climbed, but _resolvePair skipped the hit):
  CLIMB = 2.1 now both for crushable() height and the roof limit. AI bus stops at a flag stop (front door
  1.1 m past), doors open 7 s, 3 of 4 walkers board, drives on. Jay's bus: own _jayCD (was stuck behind the
  4-10 s AI cooldown), fares $3 a head + toast, 'bus:stop' {boarded}. Jingle: horn -> 2 plays, 56 tones,
  repeat press while playing ignored (audio ctx resumed for the test). Torrent respray f2a900 -> 7ccf2a.
- Step 7 traffic (traffic.mjs, 150 s): downtown/sandpiper/haverly/vistaverde @9h, downtown/neonstrand/
  palomaheights @14h: fleet 0.8-3 per district on average, no floating/flipped; bin lorries make 2-4 stops
  each in vistaverde; tractors in haverly (AI farmer visible). One bus (43 s) and one limo (61 s) stalls seen
  once downtown; a forced 9-bus / 15-limo downtown soak (busjam.mjs) had none. Buses now only replace a spawn
  on roads >= 18 m wide; STOP_GAP 220; neonstrand share 0.13.
  Draw calls: kit models 8-12 (bus 11, bin 12), carmodels 7. Parked fixed fleet vehicles beyond FAR=320 m
  are hidden (Fleet.update), worth 30-53 calls in views near several spots.
- Fixed spots verified streaming in on the ground (fixed.mjs): all 18 incl. both depot buses (r: 4 so the
  second isn't blocked by the first); karts in the pit garages, Peregrine on the Crestline drive.

- Step 8 DONE: README (The bigger garage paragraph, H row, file tree, checklist line); Torrent added to
  encounters.js RACERS, ambient.js GETAWAY, oddjobs.js CROOK_CARS[1]. Final handling: Torrent 3.0/4.9 s,
  power-slides 15-17 m/s sideways at full lock from 144 km/h without spinning; kart 1.0-1.24 g.
  Checks: node --check (fleet, carmodels, encounters, ambient, oddjobs); smoke 73/73 twice (1004 / 1002 calls;
  fleet is 7 of them in the smoke view); save-test all passed; validate-story 0 problems.
- Left: the Southgate depot is TOWN-B's (two buses wait on its lawn until it's built; they step aside if
  the depot builder adds 'bus' fixed spots in the plot). Engine voices unheard headless. Gamepad untested.

## Plan
- New file js/vehicles/fleet.js (tag after bikes.js in index.html): SPECS + kit models (VH.AircraftKit)
  for monster, bus, icecream, kart, bintruck, tractor; a Vehicle subclass (kind 'fleet') for all 9
  (voices, jingle, monster crush/climb, bus stops, rubbish rounds); traffic/parked wrappers by
  district; fixed spots (Bowl/Speedway monster, pits karts, depot buses, beach/park/wharf vans,
  hotel limos, Heights/Crestline hypercar, farm tractors); blips via a world system.
- carmodels.js: DEFS + INFO for limo (stretched Sovereign), muscle (new notchback), hypercar (new).
- Names (original; avoid GTA names): limo 'Sovereign Stretch' (Merrow), muscle 'Torrent SS'
  (Merrow?), hyper 'Peregrine' (Aurel), monster 'Ground Shaker' (Dunmore), bus 'Citybus' (Hask),
  icecream 'Sundae Van', kart 'Zipkart' (Bellamy), bin truck 'Refuser' (Hask), tractor (Thornbury).

## Next
- Done; report sent. (VEH-REVIEW / VEH-FIX next.)

## Map (file:line)
- vehicle.js: CLASS 38; topSpeed clamp 28..72 (:96, subclasses override via spec.top); accelG :97;
  _substep 247; _ground4 471 (mid sample lets the body rest on a raised surface); damage 557
  (bulwark x0.45); _syncModel 610 (m.body rotation/position, wheels pivot/spin).
- vehicles.js: PARKED_TYPES 42; spawn 87 (VH.VehicleKinds[spec.kind]); _playerControls 151
  (v.horn :177); _resolvePair 401 (pair skip by height :386); _buildParkingSpots 769; addFixedSpot 839.
- traffic.js: TRAFFIC_TYPES 22; spawnAt 634; v4 mix 652 (weightedPick skips unknown types:
  'bus'/'tractor' in districts.js 4.0 mixes come alive once registered).
- entry.js: BY_TYPE 45 (door none for open seats), BY_CLS 77.
- chopshops.js:67-69 CLASS_VALUE/MODEL_VALUE; sprayshops.js:420 _fits (model.livery blocks), :634 setColor.
- audio-drive.js KINDS 356 (vehicle.createEngineVoice(audio) -> audio.createEngine({kind,cfg})).
- feedback.js:277 horn voice from v.horn. missions.js:3390 save {type, color: model.color}.
- main.js:27 WORLD_SYSTEMS; blips(out) per system (fort.js:636 pattern, type 'car' + heading + label).
