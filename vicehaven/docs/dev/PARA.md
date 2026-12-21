# PARA — skydiving and a parachute you control (brief)

## What the user said (Dec 21)
"also make it so when you're in a parachute a cool animation happens and you fall quicker and you have the ability to open and shut your parachute as you wish"

## How it works now (check it)
- Bailing out of an aircraft (vehicles.js:787-806, also mp-world.js:1460) calls `player.openParachute()` (player.js:434): `{ t: 0, open: false }`. The canopy opens **by itself** 0.7 s later (player.js:337), then the player drifts down at a capped **5 m/s** (player.js:339-340), steered at 7 m/s with the move keys. There is **no freefall** to speak of and **no control** over opening.
- The pose is only `handsUp: 0.85` (player.js:863, humanoid.js:397). The canopy (player.js:871-905) is a squashed orange/white/teal dome with six black lines, scaled in and out.
- Landing: `_landOn` (player.js:438) caps the impact at 5 m/s with the canopy open. Multiplayer sends mode 10 for an open canopy (mp-session.js:923) and puppets draw a canopy (mp-puppets.js:759). The help text (ui.js:1271) says "Jump out high up and the parachute opens."

## What to build (binding)
1. **Freefall, fast and fun.** After bailing out (and in any long fall while the player has a parachute: see 5), the player is in freefall: falls quickly (terminal speed about 50–55 m/s belly-down, faster head-down), with real control:
   - move keys steer: forward tilts into a head-down **dive** (faster, picks up forward speed), back flattens out to **slow** the fall, left/right bank and turn; the mouse/camera turns as usual.
   - A **skydiving animation** on the rig (humanoid.js poses): arched belly-to-earth spread with arms and legs out and flexing in the wind, a streamlined head-down dive pose with arms back, banking leans, small wind flutter on the limbs and clothes, blending smoothly between them; a short tumble on bail-out that settles into the arch.
   - **Feel**: the camera pulls back and widens a little with speed, gentle shake and wind streaks/speed lines at high speed (cheap: screen-space or a few particles), a rising wind sound with speed (audio.js style, original, no samples needed), and a HUD **altimeter** (height above ground, metres) with a low-height warning tone.
2. **Open and shut the parachute whenever you like.** One key (pick a sensible one that does not clash: Space is jump and is free in the air; show it on screen in plain words, e.g. "Space: open parachute" / "Space: close parachute"; gamepad too; rebindable in Settings → Controls with a plain label):
   - **Opening**: a short deploy animation: the pilot chute, the canopy unfurling from the bag, inflating with a jolt that slows the player sharply (not instantly), the player swinging under it, then the "under canopy" pose (hands on the toggles, legs hanging, swaying with turns).
   - **Under canopy**: the player falls **quicker than now** (about 7–8 m/s), glides forward about 9–10 m/s, steers with the move keys (bank and swing with turns), back to brake/flare (slower descent and forward speed for a moment), forward to dive the canopy (faster).
   - **Shutting**: the canopy is released and stows away (a quick collapse animation, not just vanishing), and the player is back in freefall. It can be opened again, as often as they like.
   - **A new, better canopy**: a rectangular ram-air "square" canopy with cells, an original colourful pattern, rigging lines to the shoulders, cheap (one or two draw calls, no per-frame allocation, reused not rebuilt).
3. **Landing**: under canopy a soft landing (a flare before the ground gives a run-out); landing in freefall from high is a hard landing (ragdoll or a heavy knock as the game already does for long falls, mild, no gore); a gentle "Open your parachute!" warning when low and fast. Landing in water works.
4. **Everything else still works**: aircraft bail-out, the jobs and story moments that use a parachute (grep `parachute` in js/data and the district files), photo mode, the carnival bits that mention chutes, death/respawn, cutscenes, the wanted level (police helicopters), and **multiplayer**: other players see your freefall pose and your canopy open, shut and steer (extend mp-session's mode and mp-puppets.js canopy; keep the wire small), and old clients do not break.
5. **Where you can skydive**: every bail-out from a plane or helicopter above about 40 m; also add a parachute to the player when they jump or fall from very high places where it makes sense (the helipad roofs, Paloma Heights' cliffs, the tallest towers) only if they bailed from an aircraft earlier or picked one up: keep it simple and say what you chose. Update the help text (ui.js:1271) and the controls list.
6. **Rules**: original look; mild; no slower (TEX.md's 60 fps targets on the user's laptop bind: the animation and effects must be cheap); smoke 73/73, save-test, validate-story, dry-run --dlc, and `tools/mp-test.mjs --only 3` plus a new parachute check against server/local.mjs pass; old saves and settings (key bindings) load.

## Keys
- **PARA-BUILD** (builder; owns player.js's air/parachute code, the poses in humanoid.js, camera.js, the HUD altimeter and prompt in hud.js, the wind sound, the new key binding in settings.js and its label, the canopy, and the parachute bits of mp-session.js / mp-puppets.js): build it, play it through real key presses with tools/headless.mjs (bail out of the plane and the helicopter, freefall, dive, flatten, open, steer, shut, freefall again, open, flare, land; land in freefall; land in water), LOOK at screenshots of every pose and the canopy from the side, front and above, and add a smoke-style check script `tools/para-test.mjs` that asserts the speeds, the open/shut cycle and the landings.
- **PARA-CHECK** (reviewer; read-only apart from notes, report and scratch): play it like a 12-year-old would (spam the key, open at 2 m, shut over water, bail from the helicopter while shot at, open inside a building's roof edge, open in a cutscene, multiplayer with two pages) and judge the animation from screenshots/frame sequences: anything ugly, jerky, clipping, too slow, too floaty, or broken. Report every problem with evidence.
- **PARA-FIX** (fixer): verify and resolve every PARA-CHECK finding, including the lows; finish with the full checks.

## Running alongside
The radio pass (docs/dev/RADIO.md, one agent) runs at the same time. Shared files: hud.js, settings.js, ui.js, index.html: re-read right before each edit and keep edits small and local.

## Notes discipline
As COMMON.md: notes in docs/dev/notes/<KEY>.md after every step; reports also to docs/dev/reports/<KEY>.md. Do not commit; the lead does. The lead edits VH.VERSION, What's new and README at the end.
