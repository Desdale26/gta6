# TOWN-A notes (running log) — Gateway Park + Lantern Heights landmarks

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/TOWN-A/

## Plan / files
- js/districts/town-kit.js  (VH.TownKit: shared parts for my plots: car shells (instanced, swap with real parked
  cars), lorry, forklift, container, floodlight mast, van+awning ...)
- js/districts/gateway.js   (register 'gateway': redline_mx, longstay_parking, gateway_cargo, gateway_pound)
- js/districts/lantern.js   (register 'lantern': lantern_school, kingfisher_park, lantern_fire_station)
- index.html: script tags after redwater.js (shared file, small edit)

## Plots (slab rects, from docs/WORLD.md)
- redline_mx      -1582..-1306, -863..-667  N Freight Rd(14) S Cinder Rd(14) W Westfield(12) E Mill Ln(12) front N
- longstay        -1294..-1057, -1063..-877 N College Rd(14) S Freight(14) W Mill(12) E Dustbowl(14) front N
- gateway_cargo   -1043..-857,  -1063..-877 N College S Freight W Dustbowl E Juniper (all 14) front N
- gateway_pound   -1582..-1306, -653..-447  N Cinder S Starview (14) W Westfield E Mill (12) front N
- lantern_school  -503..-391,   -653..-537  N Cinder S Lamplighter W School Ln E Cypress (14) front N
- kingfisher_park -625..-391,   -523..-395  N Lamplighter W Westgate Pkwy(22) E Cypress S open; front W
                  keep 'Outskirts rodeo' ramp (-560,-470) heading E: run-up x -625..-565, landing to -505 (z +-8)
- lantern_fire    -185..-103,   -523..-391  N Lamplighter S Northgate W Market Ave E Coral Ave front N

## Key facts (file:line)
- VH.Districts.register citygen.js:584; builders run world.js:248; registerPlaces main.js:282; Systems main.js:306
- WNKit westnorth-kit.js:634 (pave, solid, building, fence, stairs, ramp, deck, deckRails, stairFrame, sign, parkedSpot)
- SouthKit south-kit.js:168 (disc, drum, obox, air, profileRamp (jumps!), quarterProfile)
- CountryKit country-kit.js:503 (ground kinds dirt/track/soil/gravel, hedge, postRail, shed, wheel, blob)
- redwater.js:658 bleachers, :909 arena floodlights (world.floodlights push), interactables world.interactables.push
  + game.interaction.on(kind, fn(item, player)) returning a cooldown
- parked streamer vehicles.js:801 (cap 18 active within 105 m; spot.used when taken); addFixedSpot vehicles.js:839
- collider .disabled honoured by vehicles.js:241; flags=0 disables for physics queries
- HUD lap panel: hud.showChallenge(on,{name,kind}), setChallengeTimer, setChallengeInfo, popText (hud.js:212)
- stunt ramp builder activities.js:218 (groundHeight at ramp spot at construction; keep slab level there)

## Steps
- [x] 0 read docs/code, notes started
- [x] 1 town-kit.js (shells instanced + swap with real parked spots, lorry, forklift, container, van, awning,
      floodMast, barrierArm, cabin (walk-in room w/ door), desk, paint, flat); index.html tags after redwater.js
- [x] 2 Redline MX (gateway.js): track PIECES (centre line, 1.1 km), berms (banded ramp colliders), 6 JUMPS
      (lips: the physics only flies off a drop > 0.32 m, so tables sit 0.6-0.9 m under the kicker lip; cores
      via jumpCores inset 1.5 m and 0.45 m under the surface, else a bike hits them climbing the kicker),
      lap timer in GatewayLife (line z -814, 8 SECTORS, best saved in serialize mxBest/mxLaps, $300 first,
      $100 new best, HUD challenge panel), timing tower (stairs to roof), grandstand (tiers + back stairs),
      pits (8 teams, gravelrat/mudpup fixed spots), privateers, riders' camp, grill, clubhouse, wash, peewee loop.
      Verified: autopilot 2 laps 1:11.4/1:11.3 no crash ($300+$100); jumps fly 13-43 m at 10-18 m/s, no throws;
      solidity 4 quadrants 0/0; calls max 871 (ground), 501 (300 m up); day+night stills looked at.
      Test scripts: scratch TOWN-A/{views.mjs (stills+calls, json cams, 'night'), ride.mjs, jump.mjs}
- [x] 3 Gateway Long Stay (gateway.js buildLongStay ~:600-870, LS/MS consts ~:575): barriers (TK.liftBarrier,
      updateBarriers from GatewayLife), booth (cabin, attendant talk 'longstayInfo'), pay machines, 13 rows
      (A-E west, F-M east), multi-storey MS x -1286..-1196 z -944..-890 (levels KERB, 3.35, 6.55; ramp1
      ground->L1 rising west at z -896..-890, ramp2 L1->roof rising east at z -944..-938, stairs x -1289.5),
      shuttle lay-by + shelter + timetable, EV row + help point, places (longstay_parking + 7 extras),
      map painter, world.longstayBuilt.
      Fixed (session 2): real parked cars spawned ON their shell's collider (floated 1.45 m, MX too):
      TK.updateShells now sets the car down on the bay when its shell hides. Wall drawn under the upper
      flight (was invisible). Trolley collider trimmed to the frames.
      Verified: ramp1 0.15->3.35, ramp2 3.35->6.55 by car; stairs on foot 0.15->3.65->6.55; barrier lifts
      (a=0.8) and car passes; solidity 4 quadrants 0/0; calls day max 808 (air), night 816; stills looked at.
      Scratch: mscp.mjs, r1.mjs (ramps/barrier/stairs), probe1.mjs (parked-car heights), ls1/ls2.json.

- [x] 4 Gateway Cargo (gateway.js CG consts + buildCargo..buildCGShells, inserted before "moving parts"):
      spine road x -936..-918 (gates z -1053 N / -886 S, liftBarriers), gatehouse (guard talk 'cargoInfo'),
      warehouse x -1032..-946 z -1034..-990 h 11.5 (closed WN.building + hollow Bay 8 x -962..-946, door at
      x -954 w 5.2 on the south face; interior surfaces lit), 7 docks (rubber shelters via SouthKit.air),
      racking (rackZ), forklifts, lorries at docks, 12 container blocks (stackX/stackZ; block A rows 0-1
      one high + pallet steps = climbable), reach stacker in C4, office (desks, arrivals board 'cargoInfo'),
      staff car park shells, lorry park rows, weighbridge + hut, Tailgate Café ('cargoBuy' fry-up $7),
      fuel island, trailer drop, parts shed, fence, 10 flood masts; places gateway_cargo + 9 extras; painter.
      Kit changes: TK.container(.., ribs) side option; forklift raised-fork collider; lorry chassis inside
      its collider; desk screen collider. GatewayLife clears kerbside spots at LS + CG gates.
      Verified: walk into Bay 8; climb pallet -> container (y 2.74) and walk across; café $100->$93; guard,
      board notes; car through the N gate at speed (barrier lifts); solidity 4 quadrants 0/0; calls day
      max 868 (gate), night 908 (gate); stills day+night looked at. Scratch: cgplay.mjs, cg1/cg2.json.
- [x] 5 Gateway Vehicle Pound (gateway.js PD consts + buildPound..buildPDShells, before "moving parts"):
      front strip outside the fence (z -651..-628): release office x -1480..-1458 (walk in; counter with
      AUCTIONS window 'poundBuy' = rotating POUND_LOTS, car spawns in the release bay x -1430..-1418, saved
      as poundLot; RELEASES window 'poundInfo' officer), visitors' + staff bays, 3 tow trucks (towTruck),
      release bay. Compound fence 3.2 m x -1576..-1312 z -628..-451, drive x -1453..-1435 with barriers
      (gateZ -631, south -455). Rows: west 8 mods (A-H), east 3 (I-K), east2 1 (L); shells clamped (TK.clamp)
      / dented (TK.damage + tilt) / some real spots. Auction hall x -1428..-1372 z -566..-526 (open west
      side, cars on show, rostrum + steps, seats, lot board 'poundInfo' lots), workshop shed + flatbed with a
      car, storage: boats (boatTrailer), caravans, vans, crushed cubes, crusher, carCarrier (6 shells), skips.
      Places gateway_pound + 8 extras; painter.
      Fixed: kerbside spots were re-freed by vehicles.clear(true) on a new game (so clearSpots in a System
      constructor did nothing after newGame - true for every district using it!). GatewayLife now has
      _clearGates() run in the constructor and in reset(). Pound exits added.
      Verified: walk into office (stops at counter), auction no-cash/buy ($1000->$880, beater in bay)/busy,
      officer + lot board, walk into hall, drive the bought car out onto Cinder Rd; solidity 6 sixths 0/0;
      calls road 745, air 651, night 646; hall/crusher views looking east ~940-1000 (city beyond, signs 130
      in view: world cost, not the plot). Signs: each is its own draw call (world.js _buildSigns) - row
      letters made oneSided. Scratch: pdplay.mjs, calls.mjs, signs.mjs, pd1-3.json.
- [x] 6 emptiness gateway: 0 empty cells (800 + 242 land cells).
- [x] 7 lantern.js (NEW; index.html tag after gateway.js) registers 'lantern': SC (school), KP (park), FS (fire).
      School: classrooms (WN.building x3 round the entrance hall = TK.cabin, walk in: office 'schoolInfo',
      lost property, trophy cabinet), wing, sports hall (K.shed), playground games (hopscotch 'schoolInfo'
      hop: face north from the south), play area (climbFrame: steps E, mound slide W via profileRamp,
      swings, monkey bars), field (lanes, pitch, goals), bike shed, garden (beds, polytunnel), staff bays,
      railings() with open gates. Park: rodeo lawn kept clear (x -623..-503, z -480..-460, low markers),
      paths, K.pond (cx -462 cz -430 rx 42 rz 21) + kingfisher statue, bandstand (steps S, lamps), Kiosk
      ('parkBuy' ice cream $3), playground (climbFrame, swings, roundabout, springers, seesaw, sandpit),
      games cage x -411..-394, outdoor gym, orchard (canopies on the hedge surface = leaves), benches,
      lamps, hedge S. Fire: engine house x -179..-150 z -514..-496 (3 open red doors; real 'firetruck'
      fixed spot bay 1 y KERB; static fireEngine bay 2; lockers, reels, pole, safety board 'fireInfo'),
      station block, drill tower (WN.stairFrame 3 flights, tower 12x6 along its open side, roof balcony
      13.35 m), drill yard (wreck, ladders, hose rack, tank), staff bays, garden (1952 engine, bell
      'fireInfo' bell, flagpole). LanternLife System (fixed spot, spots, _clearGates on reset, handlers).
      Kit changes: TK.cabin floor 5 cm up (lawn showed through), shell mirrors in / collider w+0.06.
      Verified: walk in school; frame up (1.75) and slide down; bandstand deck 1.05; kiosk $50->$47;
      tower 0.15->4.55->8.95->13.35 and onto the roof; tender in bay 1 driven out onto Lamplighter St;
      notes for office/lost/band/board/bell; solidity school 4, park 4, fire 2 rects all 0/0;
      emptiness lantern 0 (1 empty cell is northgate's strip, not mine).
      Draw calls: Lantern road views 1,030-1,350 — the city round it is ~1,030+ even looking away from the
      plots (calls3.mjs); my plots ~70 meshes of ~800 in view. Scratch: ltplay.mjs, calls2/3.mjs, lt1/2.json.
- [x] 8 final checks (session 3): node --check town-kit/gateway/lantern ok; save-test all passed; validate-story
      0 problems (1 old warning m29 book_van); dry-run --dlc 51/51.
- [x] 9 smoke 73/73 (renderer 1,024 calls). Lantern road views (calls3.mjs, player cam, pitch -0.08; yaw 0 = +z):
      into plots: school from Cinder Rd (-447,-660,0) 1270; school from Lamplighter (-447,-530,pi) 1116;
      park from Lamplighter (-447,-530,0) 1160; park from Westgate Pkwy (-636,-460,pi/2) 1205; park from
      Cypress Ave (-384,-460,-pi/2) 1287; fire from Lamplighter (-144,-530,0) 1310; fire from Northgate
      (-144,-384,pi) 1087; fire from Coral Ave (-96,-460,-pi/2) 1255. Facing away: 954, 1003, 1017, 953.
      calls2.mjs breakdown: only 38-95 meshes centred in my plots (18-24 of them real vehicles' wheels/parts,
      7-26 signs) of 860-1,110 in view; 120-194 signs in view (one call each, world.js _buildSigns).
- NEXT: report (done when sent).
