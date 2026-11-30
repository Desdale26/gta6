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
