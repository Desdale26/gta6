# VICEHAVEN — fast travel ("but not too many")

The user (a dad who plays with his Year 8 son), after the map grew to more than twenty districts and two islands: "also can you add fast travel points but not too many".

VICEHAVEN (/home/user/gta6/vicehaven) is an original GTA-like browser game: three.js, classic-script IIFEs on `window.VH`, no build step, runs from a local file in Edge. README.md lists every feature; docs/WORLD.md describes the map, the districts, places, the collision audit (tools/solidity.mjs) and the emptiness scan. World systems are classes registered in js/main.js `WORLD_SYSTEMS` and constructed as `new VH.X(game)` → `game.lowerCamel`, with optional hooks `update`, `reset`, `stop`, `blips`, `stats`, `saveKey`/`serialize`/`load`, `registerPlaces` (see an existing small system such as js/stashes.js, js/sprayshops.js or js/planesteal.js for the shape). Interactions use `game.interaction.register(def)` (see how the carnival or chop shops do their prompts). Look at how the big map (js/mapview.js) and minimap (js/minimap.js) draw blip types, and how missions fade the screen and move Jay (`player.teleport(x, z, yaw, y)`), before writing your own.

Rules: original names only (no real brands or look-alikes); suits a parent and a 12-year-old; British-leaning plain English in all text; match the surrounding code's style and comment density; old saves must load; keep performance (no per-frame allocation in hot paths; a shelter is a couple of draw calls, merged into the chunk builders or one shared mesh set; the smoke test's draw-call budget is 1,400). Other agents are working at the same time on other files (js/districts/*, js/carnival-*.js, js/missions.js, js/data/dlc-*.js, js/fill4.js, index.html script tags): re-read right before every Edit, keep edits in shared files small and local, never reformat a file. Put everything you can in your own new file js/fasttravel.js (and css/fasttravel.css if you need styles).

## FT-BUILD — what to build
**A small network of shuttle stops: 8, no more** (the user said "not too many"), one per big region, so any part of the map is a short drive from a stop:
1. the old city centre (near Civic Plaza / downtown),
2. the airport (landside, by the terminal forecourt),
3. Isla Paloma north: the Neon Strand / Wonder Wharf,
4. Isla Paloma south: Old Paloma (the old town / fort side),
5. the west: Sunreel / Cinder Creek,
6. the north: Halcyon (the university),
7. the south coast: Sandpiper Beach / the Southbay Speedway,
8. the countryside: Haverly Farms / Redwater.
Pick exact spots from docs/WORLD.md and the district files: on a pavement or a lay-by beside a main road, clear of junctions, driveways, story places (`places`), other builders' plots and landmarks, and reachable on foot and by car. Give the network an original name and a simple logo/colour (for example a coastal shuttle line; your choice, not a real company's look).

**The stop:** a proper little bus-shelter style stop: roof, back panel, bench, a lit map board with the network's logo and the stop's name, a pole sign you can read from the road, lit at night. Solid (colliders that match; `tools/solidity.mjs` clean on each stop's rectangle), not blocking the pavement.

**Unlocking:** the old city centre stop is open from the start. Every other stop unlocks the first time Jay walks up to it (a toast "Shuttle stop unlocked: <name>" with a soft chime). Locked stops still show on the big map as grey outlines so players know where to go; unlocked ones are bright.

**Travelling:** at an unlocked stop, on foot, the prompt "E · Take the shuttle" opens a clean panel styled like the game's other menus: a little map of the network with every stop, locked ones greyed out, the current stop marked, and each unlocked destination with its distance and fare (a small fare that grows with distance, about $10–$60; show "Not enough cash" when short). Keyboard, mouse and gamepad all work; Esc closes. Choosing a stop: a short fade to black with a shuttle sound and a "Travelling to <name>…" card (about 2 seconds, never longer than 3), the clock moves on a little (proportional to distance, up to about 40 in-game minutes), traffic and pedestrians around the destination are ready when the screen fades back in, and Jay is standing on the pavement beside the destination stop facing the road. The camera must start behind him, never inside the shelter or a wall.

**Refusals (so it can't be used to cheat or break things):** not while the police are after Jay (any wanted heat: "The driver won't stop while the police are after you."), not during a mission or a timed activity/race/challenge ("Not now — you're busy."), not from inside a vehicle (the prompt only shows on foot), not while riding a fair ride or playing a stall/cabinet. If a mission starts while the panel is open, close it.

**Map:** a distinct shuttle icon on the big map and the minimap for unlocked stops (grey outline for locked), in the map legend, and the big map's waypoint can be set on a stop as on anything else.

**Saves and stats:** unlocked stops saved under their own save key; old saves load with only the city-centre stop open. A stats line (stops unlocked n/8, trips taken). One achievement for unlocking all eight (an original name).

**Help:** a line in the How to play / controls help and in README.md (a short paragraph in the right section), and one news/tip line if the game has a tips list.

## FT-REVIEW — the play-tester
Play it like the user would, with real key presses through the prompt and panel (not by calling functions), and report every real problem with evidence: every stop's place on the map makes sense and the eight cover the map evenly; each stop looks right by day and night (look at screenshots), is solid and doesn't block a road or pavement; unlocking each; trips between at least 12 pairs including both island stops and the countryside, checking where Jay lands (on the pavement, facing the road, camera fine, nothing spawned on top of him, no falling through the ground) and the fare and clock; every refusal (heat, mission, race/challenge, in a car, on a ride, at a cabinet, not enough cash); the panel with keyboard, mouse and gamepad, Esc, and at small and large window sizes; save and load with some stops unlocked, and an old save (a save with the fasttravel key removed, as from a build before fast travel); draw calls at two stops; `tools/solidity.mjs` on each stop rectangle. Severity high = broken, crashes, can cheat a mission or escape the police; medium = clearly wrong or a brief item missing; low = polish.

## Status (Nov 2026)
FT-BUILD is done: the Sunloop Shuttle, eight stops in js/fasttravel.js (STOPS near the top) with css/fasttravel.css; the builder verified every landing, the refusals, saves and the panel at two window sizes. A build with it has been sent to the user. What is left is FT-REVIEW, then FT-FIX.

## Testing, notes and report
Follow docs/dev/COMMON.md (testing, the smoke-test memory rule, notes in docs/dev/notes/<YOUR KEY>.md, the report).
