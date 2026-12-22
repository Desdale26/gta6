PARA-FIX2 report (Dec 22-23)
Notes: docs/dev/notes/PARA-FIX2.md. Scratch tests, logs and pictures: scratchpad PARA-FIX2/ (f1-f5).

All 11 findings were real, and all are fixed.

PARA-RECHECK
1. d20 Sparrow wrecked by the dome: fixed.
   - New step option `flyOff`, on d20's jump step (missions.js:3343, _flyOff 3121; dlc-act3a.js:865; mission-format.md).
   - Hob flies it: it climbs away and is gone about 9 s later, 150 m off and out of sight.
   - The real job (f1), from 0 m and 20 m off: never wrecked. He lands on the dome or terrace; the step passes.
2. Bailed helicopter keeps its speed, and its wreck flies through towers: fixed (aircraft.js).
   - The drift brakes as a hover would, to 4.5 m/s away from him (1706).
   - Wrecks stop at walls and slide down them (1158). A crash puts it back where it was before the hit (1196).
   - At 28 m/s over the plaza it goes 64 m and misses the towers. Flown into a tower, it stops at the face: 0 frames inside.
3. Online knocks unseen: fixed.
   - A one-record P flag 8192, plus 16384 for a knock to the left (mp-session.js:913). Puppets tumble or swing (mp-puppets.js:633).
   - Older games ignore the bits; the docs list them.
4. The seawall's invisible wall: fixed.
   - The bay's invisible walls are now 12 m high (landmarks.js:61). Nothing walkable within 5 m is taller, except a lighthouse gallery behind its railing.
   - Testing then showed a freefall landing on the wall's top. A new flag, NOFLOOR (physics.js:29/135), makes it a wall only.
   - Canopies from 20 m and 34 m glide into the bay. On foot he is still kept out.
5. Getting out of a hover 8 m or more up wrecks the Sparrow: fixed (aircraft.js:1686/1735).
   - With nobody flying it, it settles at up to 5 m/s, and the rotor runs down a third as fast (autorotation).
   - Airport pad from 5-20 m and the clinic roof from 8-15 m: it lands whole and he gets back in. From 30 m it lands damaged; from 160 m it still falls.

PARA-REVIEW
1. Online freefall behind a menu or the chat: fixed (player.js:664).
   - With nobody at the keys, the canopy opens itself low down: 167 m at 53 m/s.
   - Online behind the pause menu: it opened at 152 m and he landed at 100 hp.
2. Title muffled: fixed. skycine.js stop() (436) runs from main.js toTitle and _resetWorld (_skyStop 540), and the time scale goes back to 1.
3. Bail-out tumble unseen: fixed (mp-puppets.js:650).
4. HUD shows "—": fixed (hud.js:650/699). It shows the Jump key when the parachute is unbound, and updates on rebinding.
5. Dome step met in mid-air: fixed. A step with `above` needs him on the ground (missions.js:2063).
6. Run-out outliving the landing: fixed. It ends when he is off his feet, held or teleported (player.js:222/175).

Checks, all on the final code:
- para-test: 52/52, 6 new.
- mp-test --only 3,35: 29/29, 5 new.
- smoke: 73/73, 806 draw calls.
- save-test: all passed.
- dry-run --dlc: 51/51.
- validate-story: 0 problems, 1 warning, as before.
- node --check: passes.

Pictures looked at: d20's jump and landing, the tower wreck, the seawall glide.

Left:
- Headless audio never starts, so the title's muffle was checked through the cinematic's level (1 → 0), not by ear.
- A jump from the lighthouse gallery can reach the bay. He is rescued, as anyone in the water is.

Edits outside the skydive files:
- aircraft.js, missions.js, dlc-act3a.js, landmarks.js, physics.js, hud.js, main.js.
- para-test.mjs, mp-test.mjs.
- mission-format.md, WORLD.md, MULTIPLAYER.md, MP_DESIGN.md.
