# VICEHAVEN — rules every builder and reviewer follows

Read this first, then your own brief in this folder.

## The game and the people
VICEHAVEN (/home/user/gta6/vicehaven) is an original GTA-like browser game: three.js, classic-script IIFEs on `window.VH`, no build step, played from one bundled HTML file in Edge. README.md lists every feature; docs/WORLD.md describes the map, districts, places, the collision audit and the emptiness scan; docs/mission-format.md and docs/DLC_BIBLE.md the stories. World systems are classes registered in js/main.js `WORLD_SYSTEMS` (`new VH.X(game)` → `game.lowerCamel`, hooks `update`, `reset`, `stop`, `blips`, `stats`, `saveKey`/`serialize`/`load`, `registerPlaces`); district builders use `VH.Districts.register` in js/districts/*.js.

The player is a software developer who plays with his adult friends (until Dec 21 it was with his Year 8 son). His standards, in his words: "DONT CUT CORNERS"; "is that game of the year material"; "you can just walk through some things" (a complaint: everything visible above knee height must be solid); "i want every carnival game to work and be fun and playable"; "fill up the whole map bro i want no empty spaces". Things that look usable must be usable (doors, stairs, ladders, counters, rides).

## Rules
- Original names, makes and logos only (no real brands or look-alikes). Audience (since Dec 21): the dad and his adult friends, not his son any more. Strong language and crude humour are fine where a brief asks for them (the radio); everywhere else keep each feature's existing tone unless its brief says otherwise. Never: slurs, jokes aimed at people for their race, religion, disability, sexuality or gender identity, real people or brands, or sexual content involving minors. British-leaning plain English in all in-game text.
- Match the surrounding code's style and comment density. Never reformat a file. Old saves must load.
- Performance: the smoke test's draw-call budget is 1,400; aim under 1,000 in ordinary views. A prop or vehicle model is a couple of draw calls (merged into chunk surfaces or shared meshes). No per-frame allocation in hot paths.
- One other agent works at the same time on other files. Re-read a shared file right before every Edit and keep edits there small and local (index.html script tags, main.js, minimap.js, mapview.js, achievements.js, README.md are shared).
- Do not commit or push; the lead does that.

## Testing
- Headless play: `tools/headless.mjs` (read its header: `boot`, `shot`, `still`, `T.hold/T.release/T.press`, `VH.game.advance(seconds)`, `player.teleport(x, z, yaw, y)` with y from `world.physics.groundHeight(x, z, 1.2)`). Play through real key presses wherever a player would. Look at your own screenshots.
- Tools: `tools/smoke.mjs` (73 checks), `tools/save-test.mjs`, `tools/validate-story.mjs`, `tools/dry-run.mjs --dlc`, `tools/solidity.mjs <districts | x0,z0,x1,z1>` (no leading `--` before a rectangle; a district id only scans its first rectangle), `tools/emptiness.mjs`. docs/WORLD.md explains the last two.
- The machine has 4 CPUs and 16 GB shared with the other agent's browser: ONE browser at a time, short runs, close it when done, solidity in small rectangles.
- Smoke test: `cd /home/user/gta6 && timeout 1200 nice -n -10 node vicehaven/tools/smoke.mjs`. If only the footsteps, car-accelerates, F-exit and heat-2 police timing checks fail, the machine was busy: rerun once. If everything passes up to "a save keeps finished jobs" and only the final High-preset render crashes ("Target crashed", smoke.mjs:705), that is memory pressure from the other browser (proved: the same build passes 73/73 on an idle machine): record "passed except the final render (memory)" and move on.
- Before finishing: `node --check` on every file you touched, the smoke test once, `cd /home/user/gta6/vicehaven && node tools/save-test.mjs`, and validate-story / dry-run if you touched places, districts or missions.

## Notes (usage limits and machine resets)
Usage limits stop agents without warning, and the machine's temporary folders can be wiped. Keep your running log at `/home/user/gta6/vicehaven/docs/dev/notes/<YOUR KEY>.md` (the lead commits it, so it survives): check first whether it exists and continue from it and from what is on disk; update it after every finished step with what is done, the file:line map you rely on, coordinates and decisions, and what is next. Work in small complete steps, each leaving the game booting. Scratch scripts and screenshots can live under `/tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/<YOUR KEY>/` (temporary).

## Your report
Your final message is your report (you cannot save report files): plain text, under 600 words — what you built or found and where (file:line), what you verified (numbers, screenshots you looked at), what is left or rough, and edits outside your own files.
