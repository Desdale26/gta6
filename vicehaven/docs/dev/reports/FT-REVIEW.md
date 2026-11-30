# FT-REVIEW report

FT-REVIEW of the Sunloop Shuttle. I played it in headless Chromium using real inputs: E at the stops, W/S/arrows/Enter/Space/Esc/Backspace in the panel, mouse hover and clicks on rows and the × button, a fake standard gamepad (Y opens, stick and D-pad choose, A rides, B and Menu close), and F, walk and fire keys during trips. Notes: docs/dev/notes/FT-REVIEW.md. Scripts and screenshots: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/FT-REVIEW/ (s1 to s9 .mjs/.json, shots/). I edited no game files.

Passed (with evidence):
- Solidity: solidity.mjs on all eight stop rectangles (mid ±8 m) found 0 ghost, 0 invisible.
- Looks: day and night stills of every stop (shots/m_<id>.png, m_night_along.png). Fascia, board, flag and the pool of light all show. The pavement is clear: about 2.5 m between the front posts and the kerb. The nearest junction is at least 33 m along the kerb. No story place is within 38 m.
- Unlocking: I walked up to all eight. Each gave the toast "Shuttle stop unlocked: <name>" and the prompt. The 8th unlocked "Next Stop: Everywhere". Locked stops are grey on the big map and open ones teal. Clicking a stop icon on the big map set the GPS ("Sunreel Studios stop", shots/bigmap_wp.png). The legend has both entries.
- Trips: 14 pairs covering every stop as a destination, including both island stops and Redwater. Each one:
  - Jay landed on the pavement (y 0.15, never on a road).
  - He faced across the road at 43°, with the camera 3.0–3.5 m behind him and inside no collider.
  - No car within 5 m, no walker within 1.2 m, no falling over the next 3.5 s.
  - The fare paid matched the row shown ($10–$59).
  - The clock moved by the trip minutes (7–39) plus about 2 minutes of normal passing time.
  - Each trip took 2.05 s. Streets were filled at fade-in (e.g. Sunreel: 11 walkers within 80 m, 22 cars within 150 m, the same 20 s later).
  - Landing shots: shots/trip01–14.
- Refusals that work:
  - Wanted level: toast shown; heat rising while the panel is open closes it.
  - Story job running: "Not now — you're busy."; a job starting while the panel is open closes it.
  - Challenge: the prompt is switched off.
  - In a car: no prompt, and E does nothing.
  - Not enough cash: red fares, "Not enough cash" in the footer, and a toast with the fare.
  - Only one stop found: a clear message, and Enter does nothing.
- Fair rides, stalls and cabinets: covered in code (carnival.session/_card). I couldn't test them in play because no stop prompt can be reached from the funfair.
- Panel: keyboard, mouse and gamepad all work, and Esc or Menu closes without pausing. It fits at 1024x600, 1920x1080 and 2560x1440. At 640x400 the list scrolls and the map is hidden.
- Saves: save and continue with 3 stops and 2 trips kept everything. An old save without the fasttravel key, a save with no systems block, and a new game each load with only Civic Plaza open, and the stops can be unlocked again.
- Stats show "3/8" and trip count.
- Draw calls in the landing view: medium Civic 766 / Neon Strand 722; high 1110 / 913. The sign mesh costs 1 call.
- dist/vicehaven.html was rebuilt after the last change to fasttravel.js.

Not covered: firing a gun during a trip (headless has no pointer lock, so no shot fires), the smoke test and save-test (I changed no game files). For reference, another agent has uncommitted edits to js/camera.js and js/vehicles/bikes.js; my runs used whatever was on disk.

Problems found: 5, listed below.

## Findings

### [high] A street race (and other timed street encounters) isn't refused, and the shuttle wins the race
js/fasttravel.js:549

_why() (fasttravel.js:549-571) never checks g.encounters, so the shuttle runs during street races, lifts and muggings that have a clock. Evidence (s6b.json): a race was started next to Civic Plaza with an engaged racer, a $1,000 stake and the finish at Wonder Wharf. I pressed E at the Civic stop, the panel opened, and I rode to Neon Strand ($19). At landing the race was still on ('Race to Wonder Wharf · You're ahead · 24 m'), and the out-of-car timer was at 3.95 s (the race fails at 10 s, encounters.js:1723). After walking 1.4 s: RACE WON, encounters stats race=1, stake paid. Two reasons it works: the win is checked on Jay's position, not his car (encounters.js:1712, dJay < 18), and the finish point is only 23.7 m from the Neon Strand landing. Of the eight landings, only Neon Strand has a race or lift finish within 40 m, but the stop's own label even says 'Wonder Wharf'. The brief says the shuttle must refuse during a timed race. Fix: refuse while g.encounters.cur is engaged.

### [medium] Jay can still move during the trip and can walk into the road while the screen is black
js/fasttravel.js:873

go() sets only g.frozenControls (fasttravel.js:873), which only vehicles read. close(true) switches input back on (fasttravel.js:632), and player.frozen is never set. Evidence (s5b.json walkTrip): I held W after pressing Enter. Jay walked 1.2 m at Civic during the 0.45 s fade-out. After the teleport he kept walking blind, left the Old Paloma pavement at t=0.95 s (y 0.15 → 0), and when the picture came back he was standing in Paloma Way at (976.9, 0, 491.9), 5 m from the landing spot (shots/walk_during_trip_1280.png). That breaks the brief's 'standing on the pavement beside the stop'. Holding the stick, or opening the phone or map, does the same. Fix: freeze Jay and switch input off for the whole trip.

### [medium] The eight stops don't cover the map evenly; the north-west has none
js/fasttravel.js:49

Distance from 20 m grid points on land to the nearest stop: median 477 m, 90th percentile 925 m, maximum 1,646 m (s1.json). Haverly Farms (corn maze, farm shop) is 1.4–1.65 km from any stop; Gateway Park (Long Stay, cargo terminal, Redline MX, the pound) 1.0–1.47 km; Fort Breakwater and the west outskirts about 1.0–1.08 km. Meanwhile the Airport and Halcyon stops are only 457 m apart, and the 'west' stop sits 11 m inside Sunreel's east edge on Westgate Parkway, 635 m from Civic Plaza. The brief allows 'the west: Sunreel / Cinder Creek'. Moving that stop into Cinder Creek (around -850, -430) halves the share of land more than 1 km from a stop, from 7.6% to 3.8% (cov.mjs). This works against the brief's 'any part of the map is a short drive from a stop'.

### [low] The panel's network map disappears at small window sizes
css/fasttravel.css:266

A media query, @media (max-width: 700px), (max-height: 520px), sets .ft-map to display:none. At 640x400 (s4.json, shots/panel_640x400_640.png) only the list is left: it scrolls and shows 5 rows. Keyboard and mouse still work, but the brief's 'little map of the network with every stop' is missing at that size. It shows at 1024x600 and above.

### [low] The big map's stop card says 'press E' even for gamepad players or rebound keys
js/fasttravel.js:431

MV.TYPES.shuttle.tip is fixed text: 'Walk up on foot and press E to ride…' (seen in the card in shots/bigmap_wp.png). Everywhere else the feature uses input.labelFor('interact'): the first-unlock note, the panel keys and the README's 'Y on a controller'. Players using a controller (Y) or a rebound Interact key see the wrong key.
