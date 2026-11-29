# VICEHAVEN — fill the last empty plots (the town landmarks and the dressing jobs)

Read docs/dev/COMMON.md first.

The user: "ok now fill up the whole map bro i want no empty spaces".

The map plan as built is the "VICEHAVEN 4.0 — no empty spaces" section of docs/WORLD.md: the six 4.0 districts (`haverly` Haverly Farms, `gateway` Gateway Park, `lantern` Lantern Heights, `southgate` Southgate, `redwater` Redwater, `palomacove` Paloma Cove), their roads and the **landmark plot table** (exact rectangles, the roads on each side and their widths, the front). Every plot is still a placeholder lawn and sign except the eight Haverly and Redwater ones, which FILL-COUNTRY built: read js/districts/haverly.js, js/districts/redwater.js and js/districts/country-kit.js (`VH.CountryKit`) first — they are the model to follow (a district builder via `VH.Districts.register`, each landmark finished, solid and photographed before the next, places registered with `places.add` in `registerPlaces`, a map painter, cheap moving parts, detail surfaces hidden beyond 320 m). js/districts/westnorth-kit.js and js/districts/south-kit.js have more shared helpers (stairs, decks, rails, signs, fences, stair frames with a doorway — a stair cage must always have a way in).

Read the plot table's rules too: the four stunt ramps on Kingfisher Park, the Retail Park and the Market Hall (keep each ramp, its 60 m run-up and 50 m landing clear and driveable), runway 09's approach band, the cove's railings and the toll plaza.

For every landmark: original names and signs; real things to do or walk into where the place calls for it; everything above knee height solid (`tools/solidity.mjs` on the plot rectangle: 0 ghost, 0 invisible); stairs and ladders climbable from the ground; screenshots by day and night that you look at; draw calls from the nearest road and a high view under 1,000; a place id registered for it (the plot id) plus a few spots in `places.extra`; the map painter. At the end of each district, `tools/emptiness.mjs <district>` must show no empty cells except open ground you declare with `VH.Districts.open(label, rect)`.

## TOWN-A — Gateway Park and Lantern Heights (seven plots)
- `redline_mx` **Redline MX** (do this first): a motocross track in dirt with whoops, berms and at least three proper jumps whose colliders launch a dirt bike well, a start gate, pits with vans and awnings, a small grandstand you can climb, a timing tower, floodlights. If the game has a challenge or time-trial system (see js/challenges.js and js/activities.js), add a lap time trial with a start/finish line and a saved best lap. If the dirt bike (`gravelrat`, js/vehicles/bikes.js) exists, park a couple in the pits.
- `longstay_parking` **Gateway Long Stay**: an airport long-stay car park: barrier gates and a ticket booth, rows of parked cars (keep the active count within the parked-car cap), a two- or three-deck car park with drivable ramps, a shuttle-bus shelter, lighting columns, signs to the terminal.
- `gateway_cargo` **Gateway Cargo Terminal**: a big warehouse with loading docks and roller doors (one open, walk-in), stacked shipping containers (the low stacks climbable), forklifts and lorries at the docks, a gatehouse with a barrier, an office.
- `gateway_pound` **Gateway Vehicle Pound**: a high fence, a barrier gate, an office cabin you can walk into, rows of impounded cars (some clamped or dented), a tow truck, floodlights.
- `lantern_school` **Lantern Heights Primary School**: a low school building with its entrance, a playground (climbing frame, slide, painted games), a small field, a bike shed, railings with gates, the school sign.
- `kingfisher_park` **Kingfisher Park**: a pond with a kingfisher statue, paths, a playground, a bandstand, a café kiosk, benches and trees (keep the 'Outskirts rodeo' ramp, run-up and landing clear).
- `lantern_fire_station` **Lantern Heights Fire Station**: an engine bay with red doors (open), a fire engine parked inside (the drivable `firetruck` type exists), a drill tower with real stairs and a balcony, the station sign, hoses and kit.

## TOWN-B — Southgate and Paloma Cove (seven plots)
- `southgate_retail` **Southgate Retail Park**: three to five big-box stores with lit signs (original names), a big car park with bays, trolleys and lamp columns (keep the two stunt ramps and their run-ups clear).
- `southgate_market` **Southgate Market Hall**: a long hall you can walk into with rows of stalls inside (fruit and veg, fish, flowers, a bakery), skylights, entrances at the ends (keep 'Hedge jumper' clear).
- `southgate_cinema` **Southgate Multiplex**: a cinema with a marquee of original film titles, a lit lobby you can walk into with a ticket desk and a popcorn stand, posters.
- `southgate_depot` **Southgate Bus and Tram Depot**: a depot shed and yard with parked buses and trams (use the `bus` vehicle type if the vehicles builder has added it, otherwise models), a fuel point, a wash bay, offices.
- `cove_campsite` **Cove Campsite**: tents, caravans, a shower block, campfire circles with log seats, a camp shop, pitch markers, paths, a small playground.
- `cove_beach_club` **Cove Beach Club**: a pool with loungers and parasols, a bar counter, a deck over the sand, string lights, a DJ booth.
- `paloma_cove` **Paloma Cove**: the beach: sand, a lifeguard tower you can climb, rock pools, beach huts, kayaks and a jetty.

## TOWN-C — the dressing jobs (from docs/WORLD.md "What is left for the builders")
- **Fort Breakwater interior** (read js/fort.js first; only add): fill the listed gaps inside the walls with fitting army-base things (barracks, vehicle sheds, an obstacle course, a parade ground with flags, a firing range, water tower, sandbags), solid, nothing blocking the gate road or any place the story uses.
- **Airport infield and edges** (read js/airfield.js and js/airside.js first): grass, lights, signs, equipment stores, a radar, fences and service roads in the listed strips; never on a runway, taxiway, apron or under the approach paths, and nothing that blocks planes or the airside vehicles.
- **Crestline estate gardens** (read js/outskirts.js `Estates` first; only inside the garden walls): lawns with fountains, topiary, pools, tennis courts, statues.
- **The bay** (moving scenery on the water east of the seawall): a few boats that sail slow loops (yachts, a ferry, fishing boats, jet-skis), cheap (one or two draw calls each, asleep when far away), never crossing bridges or jetties.
Then run `tools/emptiness.mjs` over the whole map: no empty land left anywhere except declared open ground.
