# VICEHAVEN — the whole-world review and fix

Read docs/dev/COMMON.md first.

The map has grown to the original city plus twelve 3.0 districts (js/districts/: sandpiper, vistaverde, ironside, thebowl, cindercreek, sunreel, halcyon, coralmarina, neonstrand, palomafield, oldpaloma, palomaheights), the six 4.0 districts (haverly, gateway, lantern, southgate, redwater, palomacove, with js/fill4.js and the landmark files), Isla Paloma with two bridges, fast-travel shuttle stops (js/fasttravel.js) and the Wonder Wharf funfair. docs/WORLD.md describes it all.

**A user bug report you must learn from:** the user could not get into the Halcyon clock-tower scaffold in DLC mission d02, because the stair frame's guard cage (westnorth-kit.js `stairFrame`) was solid all round with no way in. The lead fixed it (a doorway at the foot of the first flight) and walked Jay from the grass to the clock-face ledge and up the Cinder Creek water tower. Every climbable thing in the game deserves that check.

## WORLD-REVIEW — the reviewer
Play and measure, through real key presses where a player would; report only real problems with evidence (coordinates, numbers, file:line, screenshots you looked at). Severity high = broken, a place the story needs that can't be reached, falling through the world, a crash, a big empty area; medium = clearly unfinished or wrong; low = polish.
1. **Walk-up check:** from the nearest road or path, with the walk key only, get into and to the top of every stair, ladder, tower, deck, stand, lighthouse, belfry, scaffold and roof in the new districts, and every rooftop/ledge/top place the stories use (grep js/data/story*.js and js/data/dlc-*.js for `rooftop`, `ledge`, `_top`, `roof`, and the places they name). Anything you can't get into or up is HIGH.
2. **Solidity:** `tools/solidity.mjs` over every district in small rectangles (a district id only scans its first rectangle; use the rectangles in docs/WORLD.md). Walk Jay into at least forty objects of different kinds.
3. **Looks usable = is usable:** doors that look open let Jay in; ramps launch cars; counters, benches and stairs behave; nothing floats, sinks, flickers (z-fighting) or shows the sky through its underside.
4. **Emptiness:** `tools/emptiness.mjs` over the whole map; every empty area that isn't declared open ground is a finding.
5. **Driving:** drive through every district: roads connect, junctions work, nothing invisible or solid stands on a road, traffic flows, bridges and causeways are driveable.
6. **Performance:** draw calls at twenty busy spots (each district's centre, the busiest views, high views) on the High and Medium presets; anything over 1,000 is a finding, over 1,400 is HIGH.
7. **Stories:** `node tools/validate-story.mjs` and `node tools/dry-run.mjs --dlc`; every place a job uses resolves in the right district and is reachable.

## WORLD-FIX — the fixer
Verify each finding (they can be wrong), fix every real one including the lows, minimal and local, in the file that builds the thing; re-run what proves each (the walk-up, `tools/solidity.mjs` until clean, the emptiness scan, the drive); then the full checks in COMMON.md plus validate-story and the dry-run.
