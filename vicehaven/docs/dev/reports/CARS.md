CARS report (resumed after the usage-limit cut-off; continued from docs/dev/notes/CARS.md)

I finished the nine new vehicles and tested them in the game with real key presses. Smoke test 73/73, run twice (1004 and 1002 draw calls; only 7 of those come from my vehicles in the smoke view). Save-test passed and validate-story found 0 problems.

**What I built or changed since 70feaa9**
- **Fixed spots** (js/vehicles/fleet.js:1369 FIXED, `_fixed` :1414). 18 vehicles always wait at their spots, and I checked each one appears on the ground:
  - two monster trucks: the Speedway infield and the stadium car park;
  - three karts in the Speedway pit garages;
  - four ice-cream vans: Sandpiper promenade, Founders Park, Wonder Wharf and Kingfisher Park;
  - two limos at hotel doors, on the Neon Strand and downtown;
  - two Peregrines: outside a Paloma Heights villa and on a Crestline mansion drive;
  - two tractors: a Haverly barn and Redwater Ranch;
  - a Refuser in the Redwater recycling lorry row;
  - two buses at the Southgate depot (:1397).
- **How the spots behave:**
  - Each spot sits on the real ground level, so karts aren't put on the garage roof.
  - The kerb parking spaces around a spot are kept clear.
  - Parked ones more than 320 m away aren't drawn (:1493). Near several spots that saves 30 to 53 draw calls.
- **Handling** (on the runway; 0-60 / 0-100 km/h / top speed):

  | Vehicle | 0-60 | 0-100 | Top |
  |---|---|---|---|
  | Monster truck | 2.8 s | 5.4 s | 128 |
  | Bus | 9.3 s | – | 77 |
  | Ice-cream van | 6.8 s | – | 94 |
  | Limo | 4.4 s | 7.9 s | 160 |
  | Torrent | 3.0 s | 4.9 s | 221 |
  | Peregrine | 1.6 s | 2.6 s | 279+ |
  | Kart | 2.4 s | – | 99 |
  | Refuser | 5 s | – | 75 |
  | Tractor | – | – | 43 |

  - The Peregrine is the fastest car in the game (0-200 in 6 s); the Zephyr does 1.8 / 3.1 s.
  - The Torrent spins its wheels off the line and slides 15-17 m/s sideways at full lock from 144 km/h without spinning round.
  - The kart corners at 1.0-1.24 g.
  - vehicle.js never lets a vehicle accelerate at less than 0.38 g, so the heavy ones set their own lower figure in their specs.
- **Monster truck over cars:** it flattened a Halcyon, a Pipit, a Mesa and a Zephyr at 11 m/s and kept going. Before the fix it drove straight through the Mesa because the Mesa's roof was too high to climb. Now there is one height limit, 2.1 m (:949), for both what it climbs and what it crushes.
- **Buses:**
  - An AI bus pulled in at a flag stop, opened its doors for 7 s, took on 3 of the 4 people waiting, then drove on.
  - Jay's bus didn't open its doors at a stop until up to 10 s after he got in; that's fixed. Passengers now pay a $3 fare each, with an on-screen message (`_jayStop` :1121).
  - Buses from the district traffic shares only appear on roads at least 18 m wide. Flag stops are now every 220 m.
- **Ice-cream jingle:** pressing the horn played the jingle twice in the test; a press while it's still playing is ignored.
- **Every type:** F to get in, drive, F to get out, damage and wreck, spray shop, chop shop, and save/load all pass.
- **Torrent respray:** its painted-in stripes meant it couldn't be resprayed. carmodels.js:2878 now rebuilds the body in the new colour for models marked `respray: true` (:2259).
- **Traffic soaks** (150 s each in seven districts at 9h and 14h):
  - 0.8 to 3 of the new vehicles on average, none floating or flipped;
  - each rubbish lorry made 2-4 bin stops in Vista Verde;
  - AI farmers visible on the tractors;
  - fewer limos on the Neon Strand now.

**Pictures I looked at:** every fixed spot; the pit karts; the depot buses; the monster truck mid-climb and the flattened cars; the bus at a stop with a passenger boarding; Jay at the wheel of the kart; the AI tractor; the resprayed Torrent. The three-quarter views of all nine were checked in the earlier session.

**Left or rough**
- The Southgate depot plot belongs to TOWN-B and is still a lawn, so its two buses wait on grass. If the depot builder adds its own bus spots there, mine step aside.
- I saw two stalls once in a downtown soak (a bus for 43 s, a limo for 61 s). A forced soak with 9 buses and 15 limos had none, so I couldn't reproduce it.
- I couldn't hear the engine sounds headless, and the gamepad is untested.
- The new kit-built vehicles cost 8-12 draw calls each (bus 11, Refuser 12), against a car's 7.

**Edits outside my own files (small)**
- README.md: a "The bigger garage" paragraph, the H row in the controls (jingle), the file tree, and a checklist line.
- js/encounters.js RACERS, js/ambient.js GETAWAY, js/oddjobs.js CROOK_CARS[1]: added 'torrent'.

Notes: /home/user/gta6/vicehaven/docs/dev/notes/CARS.md. Test scripts: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/CARS/
