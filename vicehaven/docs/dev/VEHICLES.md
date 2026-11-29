# VICEHAVEN — motorbikes and more vehicles

Read docs/dev/COMMON.md first.

The user: "also can you add motorbikes and more vehicles pls".

The vehicle code is in `js/vehicles/`: `vehicle.js` (one vehicle: physics, damage), `vehicles.js` (the system: spawn, collisions, entering), `carmodels.js` (how car models are built from a kit, per type), `entry.js` (door styles and Jay getting in and out, per type), `traffic.js` (AI drivers; the twelve 3.0 districts and the six 4.0 districts have their own traffic mixes via `_mix`, which already lists `bus` and `tractor` though those types don't exist yet), `feedback.js`, `aircraft.js`, `tank.js`, `airsidecars.js` (the newest drivable types: baggage tug, catering truck, follow-me car, fire engine — the best example of adding drivable types end to end), and **`bikes.js` (started on Nov 12 and never finished or verified — see BIKES)**. Cars also appear in: parked-car spawning, the chop shops' wanted lists and prices, the spray shops, races, the phone, audio (`audio-drive.js` engine voices), the minimap, saves.

## BIKES — motorbikes
`js/vehicles/bikes.js` (982 lines, tagged in index.html) already defines five types with models, lean, wheelie, an 'astride' entry style, coming off, AI riders and parked bikes: kestrel (sports bike), roadhog (cruiser), gravelrat (dirt bike), nippy (scooter), mudpup (quad). It was written by a builder who was cut off; nobody has verified it. Start by reading it and testing every claim below in the game; fix, finish or rebuild what doesn't work. Requirements:
- Four rideable two-wheelers (original names) and the quad: a sports bike (fast, twitchy), a cruiser/chopper (slow turn-in, loud), a dirt bike (light, good off-road and on ramps, easy wheelies), a scooter (slow, comic), the quad bike (four fat tyres, open seat).
- **Riding:** they lean into corners (visual lean with speed and steering), accelerate hard, brake well, can wheelie (hold back/handbrake on throttle) and do stoppies if cheap, jump well off ramps, and never fall over while standing still (a kickstand when parked). Use the existing vehicle physics where you can (a narrow body, tuned grip) rather than a new simulator; it must feel good with keyboard and gamepad.
- **Rider:** Jay sits astride with hands on the bars and leans with the bike. Passengers ride pillion where the story engine puts crew in "his car" (one pillion seat).
- **On and off:** Jay swings a leg over and the engine starts; getting off, he steps off and the bike goes on its stand. Jacking a rider: he shoves them off.
- **Coming off:** a hard crash (a wall or a car at speed) throws the rider: Jay ragdolls off (ragdoll.js), takes damage in proportion, gets up; the bike slides and stops. Gentle bumps don't.
- **World:** AI riders in traffic (a few per district, more in sandpiper, halcyon and the old city centre; helmets), parked bikes at kerbs and in car parks, bikes in the chop shops' lists with sensible prices, spray-shop colours, drive-by shooting from the saddle as from a car, police chase them normally, the camera sits closer and lower than for a car, engine sounds per type (higher-pitched; a two-stroke buzz for the scooter and dirt bike). The Redline MX motocross plot in Gateway (see docs/WORLD.md) will be built by the map builder; make sure the dirt bike is good off-road.
- Check: mount, ride, lean, wheelie, jump a ramp, crash and get thrown, AI riders flowing in traffic without falling over or jamming, a passenger on the back, saving and loading while riding or with a bike parked.

## CARS — more vehicles
Eight new drivable vehicles, each a real addition to what the garage can do (original names), built like the existing ones (spec, model, entry profile, traffic/parked weights, chop-shop price, engine voice, map icon where needed):
- a **monster truck** (huge wheels, drives over cars and crushes them flat or at least climbs them; rare, parked at The Bowl / the Speedway);
- a **city bus** (long, slow, heavy, lots of seats; runs in traffic on the main avenues and from the Southgate bus and tram depot; stopping at a stop lets a few pedestrians "board" if that's cheap) — traffic.js's `bus` mix entries then come alive;
- an **ice-cream van** (a jingle on the horn, pastel livery; found at Sandpiper Beach, parks, Wonder Wharf);
- a **stretch limousine** (long, wallowy; around hotels on the Neon Strand and downtown);
- a **muscle car** (loud V8 voice, tail-happy);
- a **hypercar** (the fastest road car in the game; rare, Paloma Heights and Crestline);
- a **go-kart** (tiny, low, very quick steering; a few parked at the Southbay Speedway; open seat like the tug);
- a **rubbish truck** (big, heavy, slow; on rounds in the suburbs early in the day) — or an armoured cash van if a rubbish truck is awkward.
Also a **tractor** for Haverly Farms and Redwater (traffic.js's `tractor` mix entries): slow, big back wheels, open seat.
Add them where types are listed for traffic by district, keep the mix sensible (rare things rare), and make sure every one can be entered, driven, damaged, wrecked, sprayed, sold at a chop shop, saved and loaded. Screenshot each one (three-quarter view, day) and look at it: they must be recognisable at a glance and not look like recoloured copies of existing cars.

## VEH-REVIEW — the play-tester
Ride and drive every new bike and vehicle with real key presses (and the gamepad mapping if the helpers allow) and report real problems with evidence: handling and feel (does each one behave as described?), the bike lean, wheelie, ramp jumps and crashes, mounting/dismounting/jacking, AI riders and drivers in traffic for a few minutes in three districts (no falling over, jams or floating), parked spawns, the monster truck over cars, the bus stops, the ice-cream jingle, chop shops, spray shops, saves, draw calls in heavy traffic. **Also the airport:** check that every aircraft the brief says can be stolen from the ground can really be taken in normal play — each airliner type at a gate, at a remote stand and taxiing, a Skylark, and the visiting helicopter (an earlier test found the helicopter could never be stolen in normal play: see js/planesteal.js and js/airside.js) — and report what doesn't work. Severity high = broken, crashes, unusable; medium = clearly wrong or missing; low = polish.

## VEH-FIX — fix what the play-tester found
Verify each finding (they can be wrong), fix every real one including the lows, re-run what proves each, then the full checks in COMMON.md.
