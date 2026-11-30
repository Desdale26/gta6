# TOWN-B notes (running log) — Southgate + Paloma Cove landmarks

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/TOWN-B/

## Plan / files
- js/districts/southgate.js  (register 'southgate': southgate_retail, southgate_market, southgate_cinema, southgate_depot)
- js/districts/palomacove.js (register 'palomacove': cove_campsite, cove_beach_club, paloma_cove)
- reuse VH.TownKit (town-kit.js, TOWN-A's), WNKit, SouthKit, CountryKit
- index.html: script tags after lantern.js (shared file, small edit)

## Plots (slab rects, docs/WORLD.md)
- southgate_retail -625..-391, 395..651  N open S Southbay(18) W Westgate Pkwy(22) E Cypress(14) front W
    keep ramps 'Estate lawn' (-560,470) heading W, 'The long field' (-470,470) heading E (run-up 60, landing 50)
- southgate_market -313..-167, 391..651  N Southshore Blvd(14) S Southbay(18) W Birchwood(14) E Hollyhock(14) front S
    keep 'Hedge jumper' (-250,520) heading S
- southgate_cinema -89..-13, 391..513    N Southshore S Tramway W Coral E Grand Ave(26) front E
- southgate_depot  -153..-13, 527..651   N Tramway S Southbay(18) W Hollyhock E Grand(26) front E
- cove_campsite    603..753, 1483..1777  N open S Cove Rd(14) W open E Lagoon Rd(14) front S (shore edges: railing)
- cove_beach_club  763..937, 1483..1593  N open S Shell St(14) W/E open front S
- paloma_cove      947..1037, 1483..1781 W Dolphin Rd(14) N/S/E open front W
- toll plaza at causeway's island end on Cove Rd (x 600..640), never blocking a lane

## Steps
- [x] 0 read COMMON, FILL-TOWN, WORLD 4.0; notes started (session 1)
- [x] 1 southgate.js (NEW; index.html tag after lantern.js) + VH.SGKit (room: walk-in room any size with doors/glass
      runs/ceiling/lights; board/postBoard + flushBoards: small signs painted into ONE atlas texture per chunk
      (1 draw call), adoptBoards in the System pushes their materials into world.signMaterials (night glow);
      trolley, trolleyLine, trolleyShelter, lampColumn, island, bench, bayLines).
      Retail Park (RP consts): 5 stores z 408..448 (back..front) with walk-in foyers (room(), fd 12-22, ceil 4.6,
      glass front + 4 m door at s.door): Homestead (+garden centre x -621..-603 with greenhouse), Voltbox,
      Freshfields (door -505: tills, 6 aisles, fruit & veg, bakery, café, customer desk), Kitbag, Paws & Claws;
      walkway z 448..457 with canopies; AISLE z 457..482 kept clear = both ramps' run-ups/landings;
      service yard z 397..407; car park rows z 482..611 (RP.rows, west -610..-527, cross drive -527..-517,
      spine -517..-510, east -510..-406), shells set 'southgate_retail' (7 real spots only, row 0: real cars
      cost ~10 calls each), lamp columns, trolley shelters; south strip: Bean There café (walk-in + drive hatch),
      EV hub, recycling, click & collect, picnic lawn, hedge. Interactables 'retailBuy'/'retailInfo' (SouthgateLife).
      Verified: walked into all 5 stores + greenhouse + café; buys $100->$87; both stunt ramps jump (car 26 m/s,
      y 3.1) and land clear; solidity 4 quadrants + south strip 0/0; day+night stills looked at.
      Calls (calls.mjs = player cam pitch -0.08, no time set): Westgate (-636,500,e) 1131 vs 1034 BEFORE my plot
      (baseline measured with index.html minus my tag); Southbay (-500,660,n) 1088 vs 1027. views.mjs (13:00):
      road 1072, air 928, inside FF 1084. The city round it is already >1000 here.
      Scratch: views.mjs (SHOTS_DIR env!), calls.mjs (BASE=<html without my tags> for baseline), surf.mjs
      (chunk surface list), rpplay.mjs, rp2.json.
- [x] 2 Market Hall (session 2; code from session 1 wired + finished). MK consts (southgate.js ~:990): hall x -298..-272,
      z 440..600 (doors n/s at x -285, side doors z 520), stall rows x -296 / -285 (back to back) / -274, aisles at
      x -291.4 and -278.6; Market Lane x -258..-242 (Hedge jumper (-250,520) heading S, run-up z 460..520, landing to 590
      all clear); square x -240..-169: gazebos z 397..466, food court z 472..560 (trucks x -175, fountain (-205,516),
      parasol tables x -232..-216 z 480..500, smoothie cart (-232,512), stage x -236..-226 z 526..542 front east,
      steps from x -223.8), car park z 566..642 (east entry z 596..610, south exit x -214..-202); flower beds
      (flowerBed) both plazas; hedges. Wired: MK.shellSet 'southgate_market', MK.hands (System sets from
      environment.hours), plots += southgate_market, world.southgateMarket, _clearGates (lane ends, entries),
      'marketBuy' (_marketBuy: 11 items), places (front z 651.8 + 7 extras), map painter, night pools in the hall.
      Fixed: roof inner skin was flat (tiltBox needs yaw PI/2 + roll), glazing strip sloped, lantern curb slab removed.
      Verified (mkplay.mjs): in by S door, aisles, W side door, N door; 11 buys $100->$68; stage steps y 1.15;
      bed kerb blocks; Hedge jumper: 28.8 m/s, max y 3.34, lands z ~550, rolls on to 587 clear.
      Solidity 4 quadrants 0/0 (after shrub colliders, fountain bowl disc, cart blenders, parasols 3.0).
      Calls (calls.mjs, after vs BASE=base_nomk.html): Southbay (-285,662,n) 1211 vs 1160; Birchwood (-322,520,e)
      1042 vs 1006; Hollyhock (-158,520,w) 1053 vs 995; Southshore (-240,382,s) 1117 vs 1075. City already >1000.
      Stills day+night looked at (mk3/mk4: hall, front, north, stage, park, air).
      Occluders: the market hall is low (7.65 m) and wide open round it; the Retail Park stores (8-11 m) neither -
      a chunk is only culled if all 8 corners incl. its top (15-30 m) are behind: worked through, no gain expected.
- [x] 3 Multiplex (session 2). CN consts + FILMS (southgate.js, after the market): block x -80..-32 z 404..500 h 13
      (closed wings via WN.building: z 404..420, x -80..-46 z 420..438, z 484..500); lobby room x -46..-32 z 420..484
      (h 7.5, ceil 5.2, glass E, doors at z 452 w 6); Screen 1 room x -80..-46 z 438..484 (doors E at z 442/480,
      screen board on the E wall, tiers rise W from x -53: 19 x 1.15 m x 0.4 m, seats at the back of each tier,
      side aisles 2.2 m + middle aisle); marquee x -32..-24.5 z 438..466; totem (-18,409); poster cases x -22;
      car park bays nosed in from Tramway St z 503..508 (shells in the shared SG.shells 'southgate_town' set,
      which the market uses too); 'cinemaBuy' -> _marketBuy(item, player, where) (ticket gives a film review).
      OCCLUDERS: Screen 1 and the lobby registered with open 'x1' -> big wins.
      Verified (cnplay.mjs): in by the front doors, Screen 1 door, up the N aisle to the back (y 7.75), across,
      down the middle, out by door 2; 4 buys $100->$82; market E side door round The Kettle passable.
      Solidity 2 halves: 0/0 after making the 'SCREENS 2-8' notice solid. Stills day + night looked at.
      Calls after vs BASE: Grand Ave (-6,452,w) 695 vs 1017; Tramway (-50,520,n) 1217 vs 1251; Southshore
      (-50,384,s) 1005 vs 1040; Coral (-96,450,e) 752 vs 935; lobby 604; Screen 1 563.
      Also fixed: retail/market places were 0.8 m into the road (now on the slab's pavement).
- [x] 4 Depot (session 2). DP consts (southgate.js, after the cinema): tram shed room x -148..-76 z 532..562 (doors E
      at tracks z 539/547/555, rails out to buffers at x -60, trams via tram(), platforms + steps on the middle road);
      bus garage room x -148..-96 z 568..644 (6 lane doors E at z 575..635, static T().bus in lanes 1,2,4,6, lane 3
      bus + roof gantry deck at y 3.15 with stairs from the door); yard stands x -62/-40 z 567..591 (CARS' two real
      Citybuses at (-40,575),(-40,583) are on stands; Fleet spawned them: fixedSpots confirmed); fuel point x -54..-42
      z 534..558; bus wash gantry at (-30,547) lane w 6.6, brushes = one InstancedMesh spun by SouthgateLife._wash
      when Jay's vehicle is under it (+ notify); gate z 598..612 on Grand Ave with two liftBarriers (posts at the
      gate's sides); office room x -40..-18 z 622..646 (door N at x -34, desks, route map, lockers, mess table;
      floor above WN.building solid:false + own collider from y 3.55); staff car park x -70..-44 z 620..646; chain
      fence round. 'depotInfo' -> _depotInfo. Occluders: tram shed + garage (open 'x1').
      GOTCHA: WN.solid() colliders always start at y 0 - an elevated canopy/gantry must use prop.box + addBox.
      GOTCHA: updateBarriers runs in GatewayLife only; SouthgateLife now runs it when gateway is not built.
      Verified (dpplay.mjs): garage gantry y 3.15; tram platform y 1.35; office in + talk; car through the gate
      (barriers lift), straight through the wash (brushes spin, notify) and past the fuel point.
      Solidity 4 quadrants 0/0. Calls after vs BASE: Grand Ave gate (-6,605,w) 933 vs 941; Southbay (-80,660,n)
      927 vs 1051; Hollyhock (-160,590,e) 626 vs 925; Tramway (-80,520,s) 751 vs 976; garage inside 528.
      emptiness southgate: 0 empty, 0 plots. Day + night stills looked at.
- [x] 5 Paloma Cove (session 2): js/districts/palomacove.js (CV/CB/PB/TOLL consts at the top; PalomaCoveLife System;
      'coveBuy' 5 items, 'coveInfo' 7 talkers), index.html tag after southgate.js, js/island.js 2-line hook
      (isl.shoreGaps; palomacove.js pushes the beach gap x 1040, z 1500..1768 at load; sand slopes into the bay
      like Sandpiper, groyne rocks at the gap's ends). Campsite: gate + liftBarrier (+ rest box for its tip),
      shop room (W door), shower block room (N/S doors), 7 hedged fields of pitches (tents/caravans/vans + posts),
      3 campfires, playground (swings, slide w/ ladder + chute ramp, climbing frame, see-saw). Club: deck y 1.05
      with the pool sunk in it (floor = ground, water at 0.87, steps + ramp), loungers/parasols, Driftwood bar,
      DJ booth, clubhouse room (S + N doors), cabanas, surf rack, car park (shells 'palomacove'). Beach: prom,
      low wall w/ paths, 48 huts (every 4th open), lifeguard tower (stairs, deck y 3.45), rock pools, kayak
      rack + hire cabin + jetty to x 1078 (rails + invisible walls), lolly kiosk, towels/parasols/sandcastles.
      Toll plaza x 615..641 (booths on both verges, canopy y 6.35, signs; lanes open).
      GOTCHA: physics.raycast pads boxes ~5 cm: a low seat collider must top out under 0.5 m or it reads INVISIBLE.
      Verified (pcplay.mjs): shop in + 5 buys $100->$84, 7 talkers, showers in, slide ladder y 1.95, deck y 1.05,
      into the pool by the steps, wade, out; clubhouse S->N door; tower top y 3.45; walk into the sea to y -0.9
      and back (not 'sunk'); jetty end. Solidity: campsite 4 rects, club 2, beach 2 (+slope), toll: all 0/0.
      emptiness palomacove: 0 empty, 0 plots. Calls 496-721 everywhere. Day + night stills looked at.
- [x] 6 Occluders for the Retail Park stores (whole store box, open 'z1'): Freshfields inside 1084 -> 587; Westgate
      (-636,500,e) 1131 -> 957; Southbay (-500,660,n) 1088 -> 950.
- [ ] 7 Final checks: node --check, smoke, save-test, validate-story, dry-run --dlc; report.
