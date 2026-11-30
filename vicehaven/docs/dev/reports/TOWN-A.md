TOWN-A report: Gateway Park and Lantern Heights, all seven plots

I didn't rebuild anything this session. All seven plots were already built and verified in earlier sessions, and the lead committed them in 70feaa9. This session I ran the final checks and measured draw calls on the Lantern roads.

WHAT WAS BUILT (in earlier sessions; the full log with file:line references is in docs/dev/notes/TOWN-A.md)
- js/districts/town-kit.js (VH.TownKit, line 694): parked-car shells that swap with real parked cars, plus barriers, lorries, forklifts, containers, vans, awnings, flood masts, walk-in cabins, desks and tow trucks.
- js/districts/gateway.js:
  - Redline MX (buildMX :136): 1.1 km dirt track with berms, 6 jumps, start gate, grandstand, timing tower, pits with dirt bikes, floodlights. Lap time trial with a saved best lap is in GatewayLife (:1776, save at :1993).
  - Long Stay (:617): barrier gates, ticket booth, 13 rows, a three-level car park with drivable ramps, shuttle shelter, EV row.
  - Cargo (:923): warehouse with a walk-in Bay 8, docks, forklifts and lorries, climbable low container stacks, gatehouse, office, café.
  - Pound (:1365): 3.2 m fence, gates, walk-in office with a working auction, clamped and dented cars, tow trucks, auction hall, crusher.
- js/districts/lantern.js:
  - School (:158): walk-in entrance hall, playground (climbing frame, slide, swings), field, bike shed, railings with gates.
  - Kingfisher Park (:370): pond and statue, bandstand, kiosk, playground. The rodeo ramp, run-up and landing are kept clear.
  - Fire station (:614): engine bay with open red doors and a drivable firetruck, drill tower with stairs to a 13.35 m balcony.
  - LanternLife is at :857.
- Edit outside my files: index.html:236-238, three script tags.

CHECKS THIS SESSION
- node --check on town-kit.js, gateway.js and lantern.js: all OK.
- save-test: all save checks passed.
- validate-story: 0 problems. Its one warning (m29_tidewater_again "book_van" never spawned) is a story issue, not from my files.
- dry-run --dlc: 51/51 runs passed (45 jobs).
- Smoke: 73/73 passed, renderer at 1,024 calls.
- Earlier sessions: solidity 0 ghost / 0 invisible on every plot rectangle; emptiness gateway 0 empty cells. Lantern shows 1 empty cell, in Northgate's strip outside my plots; northgate is not one of my districts.

LANTERN ROAD VIEWS FOR THE WORLD REVIEWER (1,030-1,350 range)
These are player-camera draw calls at x,z,yaw, pitch -0.08, Medium preset, yaw 0 = facing +z. The script is calls3.mjs in my scratch folder.
- Above 1,000:
  - School from Cinder Rd (-447,-660,0): 1,270
  - School from Lamplighter St (-447,-530,pi): 1,116
  - Park from Lamplighter St (-447,-530,0): 1,160
  - Park from Westgate Pkwy (-636,-460,pi/2): 1,205
  - Park from Cypress Ave (-384,-460,-pi/2): 1,287
  - Fire station from Lamplighter St (-144,-530,0): 1,310
  - Fire station from Northgate Rd (-144,-384,pi): 1,087
  - Fire station from Coral Ave (-96,-460,-pi/2): 1,255
- Facing away from the plots:
  - Cinder Rd, looking north (-447,-660,pi): 954
  - Westgate Pkwy, looking west (-636,-460,-pi/2): 1,003
  - Lamplighter St, looking north (-144,-530,pi): 1,017
  - Market Ave, looking east (-192,-460,pi/2): 953

The cause is mostly outside my plots (calls2.mjs breakdown):
- Of 860-1,110 meshes in view, only 38-95 are centred inside my three plots. 18-24 of those are parts of real spawned vehicles (wheels, the firetruck) and 7-26 are signs.
- 120-194 signs are in view in these shots, and each sign is its own draw call (world.js _buildSigns). Merging signs city-wide would bring every view here under 1,000.
- Hiding the signs, shells and barrier arms near each spot saves only 2-24 calls.
- My Gateway plots stay under 1,000 from their roads and from the air: worst Long Stay 816, Cargo 908, MX 871. The one exception is the pound's hall and crusher views looking east, which reach about 940-1,000 because of the city behind them.

WHAT'S LEFT
- Nothing on my plots. The Lantern road-view calls above need a world-level fix (sign merging or chunk culling).
- I found and fixed a bug that affects other districts too: vehicles.clear(true) on a new game frees the kerbside parked-car spots again. Any district that clears spots only in its System constructor loses that after New Game. GatewayLife and LanternLife now also clear theirs in reset() via _clearGates; other districts' builders should check theirs.
- docs/dev/notes/FT-FIX.md shows as modified in the working tree. That is the other agent's file, not mine.

Files: /home/user/gta6/vicehaven/js/districts/town-kit.js, /home/user/gta6/vicehaven/js/districts/gateway.js, /home/user/gta6/vicehaven/js/districts/lantern.js, /home/user/gta6/vicehaven/docs/dev/notes/TOWN-A.md (updated this session, not yet committed).
