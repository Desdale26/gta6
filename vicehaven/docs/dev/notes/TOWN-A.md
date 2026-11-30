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
