TOWN-B report: Southgate and Paloma Cove, all seven plots built

I resumed from the notes after the 5-hour cut-off (the Retail Park was in 63a5dfb). Everything is built, played through with key presses, solidity-scanned and photographed by day and night. Full log with coordinates: docs/dev/notes/TOWN-B.md.

WHAT I BUILT
- js/districts/southgate.js (2,491 lines; VH.SGKit kit at :36). The System is SouthgateLife (:2171).
  - Market Hall (MK :979, buildMarket :1083). The session-1 code was there but never wired up; I wired it and finished it.
    - The brick hall has a glazed roof lantern, doors at both ends and a cross aisle. Inside are four rows of stalls and The Kettle tea stall.
    - Market Lane keeps the Hedge jumper clear. The square has gazebo stalls and a clock tower whose hands follow the game clock (:1427).
    - Food trucks round the fountain, a stage with steps (:1541), parasol tables, a smoothie cart, flower-bed gardens and a car park.
    - 11 things to buy.
  - Multiplex (CN :1611): the marquee with film titles, a lit lobby (ticket desk, popcorn stand, pick and mix, posters), and Screen 1 you walk into and climb, 19 tiers. Also a totem sign, poster cases and a car park.
  - Depot (DP :1867):
    - Tram shed with three trams and fitters' platforms.
    - Six-lane bus garage with a roof gantry.
    - Yard: bus stands, fuel point, a bus wash whose brushes spin while you drive through (:2121), a gate with lifting barriers, the office, staff parking.
    - CARS's two real Citybuses at (-40, 575/583) now stand on two of my stands.
- js/districts/palomacove.js (new, 954 lines; PalomaCoveLife :788).
  - Campsite (:229): a gate with a barrier, a walk-in camp shop and shower block, seven hedged fields of numbered pitches (tents, caravans, campervans), three campfire circles, and a playground (swings, a slide with a ladder, a climbing frame, a see-saw).
  - Beach Club (:362): a deck with a pool you can wade into, loungers, the Driftwood bar (soft drinks only), a DJ booth, string lights, a walk-in clubhouse, cabanas, a surfboard rack and a car park.
  - Beach (:530):
    - The promenade and 48 beach huts, every fourth one open.
    - The sand runs down into the water.
    - A lifeguard tower you can climb (:649) and rock pools.
    - Kayak hire, plus a jetty out over the water with rails and invisible walls (:707).
    - An ice-lolly kiosk; towels, parasols and sandcastles.
  - Toll plaza on Cove Road (:767): booths on both verges and a canopy over the road; both lanes stay open.
- Each plot has its place id, extra spots and a map painter.
- Occluders:
  - Screen 1, the lobby, the tram shed and the garage are registered as open on their east side; the five Retail Park stores as open on their south side. From inside, the world behind them isn't drawn.

VERIFIED
- Play-tests with real keys (mkplay/cnplay/dpplay/pcplay.mjs in scratch):
  - Every door and aisle walked; all stairs, tiers, the gantry, platforms, the tower, the slide and the deck climbed.
  - Buys: market $100→$68, cinema →$82, cove →$84; all 7 cove talkers answer.
  - Hedge jumper: 28.8 m/s, highest point y 3.34, lands at z ≈ 550, rolls on clear.
  - A car drives through the depot gate (the barriers lift) and the wash (the brushes spin, message shown).
  - In the pool you stand on the floor at y 0.15; you can walk into the sea to y -0.9 and back without being sent home.
- Solidity: every plot in 2–4 rectangles plus the toll is 0 ghost, 0 invisible.
- Emptiness: southgate and palomacove both 0 empty cells, 0 plots.
- Draw calls (player camera; "before" = the same build with the plot empty):

| View | Calls | Before |
|---|---|---|
| Market, Southbay Rd | 1,211 | 1,160 |
| Market, Southshore Blvd | 1,117 | 1,075 |
| Market, Birchwood Ave | 1,042 | 1,006 |
| Market, Hollyhock Ave | 1,053 | 995 |
| Cinema, Grand Ave | 695 | 1,017 |
| Cinema, Tramway St | 1,217 | 1,251 |
| Cinema, Southshore Blvd | 1,005 | 1,040 |
| Cinema, Coral Ave | 752 | 935 |
| Depot, four roads | 626–933 | 925–1,051 |
| Retail Park, Westgate Pkwy | 957 | was 1,131 before the store occluders |
| Retail Park, Southbay Rd | 950 | was 1,088 |
| Inside Freshfields | 587 | was 1,084 |
| Paloma Cove, everywhere | 496–721 | – |

- Checks:
  - Smoke test 73/73 (954 calls).
  - Save-test passes.
  - validate-story: 0 problems (the old m29 warning only).
  - dry-run --dlc: not run (the 5-hour limit cut the builder off first; the lead marked TOWN-B done and the world reviewer runs it).

STILL OVER 1,000 OR ROUGH
- The market's road views: the city round it was already 1,000–1,160. The open hall and square can't be occluders.
- The skylight strip in the hall glows at night like a lamp.
- Interiors are dim at night, as elsewhere in the game; I added light pools.
- Not built: Cove Crazy Golf (WORLD.md mentions it). A crazy-golf course you can't play would break the "looks usable" rule.
- Small gaps in TownKit (TOWN-A's file): a lift barrier's arm mesh reaches about 0.3 m past its collider (I put a rest box at its tip), and barriers only lift when GatewayLife runs (my Systems now call updateBarriers when Gateway isn't built).
- Gotchas:
  - WN.solid() colliders always start at y 0, so raised canopies need prop.box plus addBox.
  - physics.raycast pads boxes by about 5 cm.
- Fixed from session 1: the Retail Park's place was 0.8 m into the road.

EDITS OUTSIDE MY FILES
- index.html: a palomacove.js script tag after southgate.js.
- js/island.js:260–261: two lines adding isl.shoreGaps (palomacove.js opens the beach's railing there).
