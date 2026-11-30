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
- Probe fixed-spot coordinates (Speedway pits, stadium, depot, beach, parks, wharf, hotels, Heights,
  farms, recycling) and fill FIXED; test driving each (feel), monster over cars, bus stops, jingle,
  spray/chop/save; traffic soak; README; smoke + save-test.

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
