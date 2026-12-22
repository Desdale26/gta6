PARA-CINE report (Dec 22): the jump and the parachute opening as film moments
(Notes: docs/dev/notes/PARA-CINE.md. Nothing is committed.)

WHAT I BUILT
- **js/skycine.js** (new; `game.skyCine`; script tag after skydive.js) runs both cinematics:
  - **The jump** (from 45 m up): time eases to 0.3 and back. Three shots:
    - from the door, just outside the aircraft (under the wing, below the rotor);
    - wide, along the aircraft's line, with Jay clear of it;
    - a close sweep round him that glides in from the wide shot.
    Then a glide back to the normal camera. About 3.4 s; 3 sets of angles in turn.
  - **The opening**: up past his boots, then side-on as the lines snap tight. It cuts, the moment the canopy bites, to a shot from above the canopy. Speed 0.5, about 3.3 s; opening again in the same jump gives one shot.
- **Settings → Gameplay → Skydive cinematics: Full / Short / Off.**
  - Short is one shot at 0.6 speed.
  - With Slow-motion moments off, and always online, the shots play at normal speed. Online the controls are never held.
- **Skipping:** any key, click or pad button glides out, and the press does nothing else. A hit also skips it; when wanted or recently hit, the short one plays.
- **Camera safety:** shots are swept against the world and kept out of the ground, the sea and any aircraft (easing away from an abandoned one falling past).
- **On screen and sound:** thin bars, dark edges and "Press any key to skip", with the HUD faded (css/hud.css). Sound (audio.js): everything muffled, the wind swells, a whoosh.
- **Dive move** (skydive.js, humanoid.js, player.js): he crouches on the door sill, pushes off with his arms forward, does a tucked barrel roll, turns flat and spreads into the arch. He is drawn from the sill outwards.
- **Fluidity:**
  - the cells billow as they fill;
  - the lines hang slack, then snap tight;
  - the canopy lags his turns.
  - The canopy, lines and wind-streak shaders are now prepared on getting into an aircraft. Before, they were prepared only for the title screen and rebuilt on the opening's first frame, a hitch.

VERIFIED (headless; real key presses through the real frame loop)
- **para-test 38/38.** The 10 new checks cover:
  - the jump and the opening start, cut on the right beats and end;
  - no camera jumps except cuts (worst 0.43 m a frame);
  - never inside a wall, an aircraft or the ground;
  - skipping with Space (the parachute stays shut) and with a pad button;
  - a hit, wanted, opening again, Short, Off, and Slow-motion moments off.
- **mp-test --only 3,35: 23/23.** New check: online the opening plays at normal speed with the controls free.
- **smoke 73/73** (787 draw calls); **save-test** passed; **validate-story** 0 problems.
- **Frame sequences** (18 stills each, looked at in order): Sparrow at 600 and 250 m (all sets), Skylark, Warden at night in a storm over the bay, Albatross over the airport.
- **Fixed from the pictures:** framing of three shots, and a shot inside a falling helicopter.
- **Cost:** 113–600 draw calls in the shots, against 510–560 in normal freefall. Under 1 ms of script a frame. No shader is built at the jump or the opening.

EDITS OUTSIDE MY FILES
main.js (2 lines), camera.js (hook), settings.js and ui.js (setting, help), audio.js, css/hud.css, index.html, PARA-BUILD's skydive.js/humanoid.js/player.js, tools/mp-test.mjs (check 35).

LEFT / ROUGH
- Frame time could not be measured here (software rendering); judge it on the laptop at High.
- No radial blur, only a CSS vignette (postfx.js is TEX-FIX's).
- Jay is sometimes small in the wide shot.
- The normal camera can still clip a falling abandoned aircraft.
