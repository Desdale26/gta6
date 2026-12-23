# CARS — fix every vehicle model (brief for the car-model pass)

## What the user said (Dec 21)
"this is an unnacceptable car model, fix all buggy car models", with two screenshots of the **white Peregrine** (the fast car parked by Mercy General, vehicles.js `_specialSpots`) parked on a street in daylight:
- **Front view:** the windscreen reads as a flat black slab with dark smears; the headlights and the front intakes are four black holes (black shapes with no lens, no light, no depth); thin dark rods and fins stick out of the sides and the bonnet like stray parts; the front splitter is a separate black plate hanging under the nose; the body surfaces are faceted and blotchy.
- **Side view:** the nose collapses: the front of the body folds down and inwards in a jagged point in front of the front wheel, with black slivers where panels cross; a black hole in the rear quarter (an intake with no inside); dark lines across the door; the rear wing is a black slab; the front wheel sits low and the arches do not wrap the tyres; the glasshouse is a black wedge.

His two screenshots are in docs/dev/perf/car-user/ (peregrine-front.png, peregrine-side.png): look at them first. He and his friends judge it at close range in daylight (since Dec 21 the game is for him and his adult friends), so every model must look clean from every angle, close up. "DONT CUT CORNERS".

## His third screenshot (Dec 23, 1:45pm Sydney, while CAR-FIX-A/B work): "also fix this"
docs/dev/perf/car-user/peregrine-top.png: the same white Peregrine (v3.2.0) from **above and behind**, as the chase camera or a high view sees it. Look at it before your next shots. It shows, from the top:
- four black ovals on the bonnet (the two flat vents and the two front tyres showing through it, as CAR-AUDIT found);
- the windscreen and roof glass a black hole with jagged white shards through it (the cabin poking through the glass);
- thin rods sticking straight out to both sides at the A-pillars with white blobs on the ends (the mirror stalks), and a thin rod standing up off the rear deck in the middle;
- the rear wing a flat black slab wider than the car; the splitter a dark plate sticking out past the nose all round; the headlights thin slits;
- the paint blotchy and faceted, with bluish patches down the flanks.
So the **top-down view** counts as much as the side and front: every model must look clean from above and behind at the chase camera's height (carshots' high view, and add a straight-down one if it helps). CAR-CHECK: compare this exact view before and after (carshots `--user` can add it).

## Starting point (lead, Dec 23)
- The texture pass and the parachute pass are finished and released as **v3.2.0** (commit 9c56917 for the textures, then the release commit). Build on that; nothing else is in flight. carmodels.js already carries the texture pass's changes (number plates, tyre tread in `TYRE_FRAGMENT`, the atlas through `VH.Signs.tierTexture(paintAtlas)`, anisotropy by tier): keep them working.
- Perf baseline for "no slower": v3.2.0 itself (docs/dev/perf/tex-fix-high.md and tex-fix-medium.md are its numbers against v3.1). He plays on **High** at 1080p on Intel built-in graphics (Core Ultra), so High is the preset that matters most; Medium second.
- One browser at a time on this machine (pgrep -f chrom). Two builders run side by side: share the browser in turns, never two at once.

- Running alongside (Dec 23, 11:30am Sydney): DOOR-BUILD (docs/dev/PARA.md point 12: Jay opens the aircraft's door in flight and leaps out while the camera circles him) works in skycine.js, player.js, humanoid.js and makes small edits in aircraft.js and entry.js (the in-flight door). If you change an aircraft's shape or door, keep entry.js's door data in step and note it under "For the door builder" in your notes; re-read shared files right before each edit. One browser at a time (pgrep -f chrom), and keep your browser runs short so the other agent can work too.

## Where the models are
- js/vehicles/carmodels.js (3,111 lines): `DEFS.<id>` shape definitions (plan/side profiles, glass, lights, trim; from :1571), `INFO` (:2340-2375, 22 road types: names, palettes), the body builder (from about :1424), real opening doors (:2380+), the far LOD bodies (`setFar`, `prebuildLow`, :2645-3070), the shared atlas and materials (:699-861, paint MeshPhysical clearcoat :861, interior :2636).
- Other vehicles built elsewhere: js/vehicles/bikes.js (motorbikes), fleet.js (buses, ice-cream van, monster truck, limo/Peregrine/Torrent behaviour), aircraft.js (planes, helicopters), tank.js, airsidecars.js (airport vehicles), police.js (police liveries), boats (grep `boat`), stashes.js. Find every vehicle model the game can show.
- Seen through: parked cars (vehicles.js `_streamParked`), traffic, the player's car, multiplayer puppets (mp-puppets.js uses the same models), photo mode, the garage/showroom/spray shop.

## The goal (binding)
1. **Every vehicle model looks clean and well made from every angle at close range, by day and at night, in every palette colour**: a well-built stylised low-poly game car, not a glitchy one.
   - No holes, no black or unlit patches that are not meant to be (a dark intake must have depth and a grille; tyres and trim may be dark but shaded), no inside-out (flipped) faces, no z-fighting or flicker, no parts floating, poking through or crossing the body, no stray rods/fins/slivers, no jagged collapsed noses or tails, symmetric left/right.
   - Glass reads as glass: tinted and reflective, with the interior (seats, dash, wheel) visible through it where you can see in; never a flat black slab.
   - Lights read as lights: shaped lenses with a reflector or chrome by day, bright emissive at night (headlights, tail lights, indicators); number plates with original text.
   - Wheels sit in the arches on the ground, the arches wrap the tyres, the rims are visible.
   - Proportions believable for each class (sports, muscle, sedan, suv, van, compact, police, bus, truck, bikes, aircraft, boats, tank); each model distinct and appealing; original designs and makes only, no real brands or look-alikes.
   - Paint: smooth shading (no blotchy facets), catches the light; every palette colour looks right (white and black especially).
2. **Everything that uses a model still works**: the far LOD bodies match the new shapes (no popping between near and far), opening doors still cut cleanly, liveries (police, taxi, medic, checker) still sit on the panels, damage/wrecks still work, collision boxes and wheel positions match what you see (driving feel unchanged unless the old wheel position was the bug), multiplayer puppets look the same as local cars, the spray shop and photo mode still work.
3. **No slower**: the TEX pass's 60 fps targets (docs/dev/TEX.md, the user's laptop: Intel integrated graphics) bind here too. Per car no more draw calls than now (a car is a couple of draw calls: merged body + glass + wheels), triangles per car within a sensible budget (measure today's and keep each model within about +30% unless a defect needs more, the far LOD stays cheap), no per-frame allocation. `tools/perf.mjs` drive route and parking-heavy spots not worse.
4. Smoke 73/73, save-test, validate-story, dry-run --dlc, and `tools/mp-test.mjs --only 3,16,29` against server/local.mjs pass; old saves (owned cars, garage, colours) load.

## Tools (CAR-AUDIT builds them)
- `tools/carshots.mjs` (documented header): boots the game, clears an open lot, spawns each model in turn (every type the game can show; each palette colour for road cars) and shoots it from 8 angles at 4–6 m plus close-ups of the nose, the tail, the wheels and the glass, by day and at night, into docs/dev/perf/car-shots/<label>/<model>/, and a contact sheet per model. Options `--only <ids>`, `--label`, `--night`, `--colours`.
- `tools/carcheck.mjs`: geometry checks per model, printed as a table and JSON: triangles and draw calls (near and far), degenerate triangles, inward-facing normals (ray-cast from outside), coplanar overlapping faces (z-fight candidates), open edges on parts that should be closed, parts outside the body's bounds, left/right asymmetry, wheel contact and arch clearance, far-LOD silhouette difference.

## Keys
- **CAR-AUDIT** (read-only on game code; writes the two tools, docs/dev/perf/car-*, scratch): build the tools, shoot and check every model, LOOK at every contact sheet, and write a catalogue: per model, every defect with the shot that shows it, the root cause (a shared builder bug that hits many models, or this model's DEFS numbers) with file:line, and the fix. Rank by how bad it looks. End with **a split of the work into two halves** for CAR-FIX-A and CAR-FIX-B: A owns every shared builder function, the atlas and materials, the LOD and door code, and its half of the models; B owns only its half's DEFS blocks and the vehicles built in other files that A does not take. Give each half a similar amount of work.
- **CAR-FIX-A** and **CAR-FIX-B** (builders, side by side, the split from CAR-AUDIT): fix every defect in your half. Shared bugs first (A), so B builds on them: B starts with models whose defects are their own numbers and re-reads A's notes before touching anything A's fixes change. carmodels.js is shared: re-read right before every edit, keep edits within your own blocks, note cross-cutting changes under "For the other builder". After each model: carshots `--only <id>` and carcheck, LOOK at the shots (before vs after), note it.
- **CAR-CHECK** (reviewer; read-only apart from notes, report, docs/dev/perf/ and scratch): reshoot and recheck every model, compare with the audit's before set, and look for anything still wrong or newly wrong (including the far LOD, doors, liveries, wrecks, night lights, every colour, puppets in a 2-page mp-test, the spray shop). Run perf.mjs drive and parking spots against the latest baseline. Report every problem with evidence.
- **CAR-FIX** (fixer): verify and resolve every CAR-CHECK finding, including the lows. Finish with the full checks and a list of the before/after contact sheets you looked at.

## Notes discipline
As COMMON.md: notes in docs/dev/notes/<KEY>.md after every step; reports also to docs/dev/reports/<KEY>.md. Do not commit; the lead does. The lead edits VH.VERSION, What's new and README at the end.
