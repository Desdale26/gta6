PARA-BUILD report (Dec 22): skydiving, and a parachute you open and shut

BUILT
- js/skydive.js (new; script tag after crowd.js). Canopy: ram-air square canopy, 9 cells, original "sunset" pattern (other players: their colour), pilot chute, bag, bridle, 16 rigging lines to the shoulders, 2 brake lines to the hands. 2 draw calls, built once and reused, its shader compiled while loading. Unfurling and inflation are in the vertex shader (cells filling centre-out); shutting runs it backwards. SkyVisual: smoothed pose weights, door tumble, pendulum swing, deploy/stow timeline. Streaks: 56 wind lines, 1 draw call. packWire for multiplayer.
- player.js skydive (_startSky, _openChute, _closeChute, _skyStep, _splash, _landOn, _updateSky, _skyQuiet, _buildPack). Freefall 53 m/s belly-down; W dives head-down (80 m/s, up to 26 m/s forward); S flattens (42); A/D bank and turn. Space opens (still 50 m/s 0.5 s in, 29 at 1 s, 10 at 1.4 s: a jolt, not a stop) and shuts it (0.6 s collapse, back to freefall), any number of times. Canopy: 7.6 m/s down, 9.6 forward; A/D toggles, S brakes/flares, W dives. A flare floats him in and he runs it out. Freefall into the ground kills as long falls already did; the bay: a splash, soft under the canopy, a belly-flop costs up to 30 hp.
- Where: any plane or helicopter gives Jay a pack (on his back) until a hospital respawn; with it, a fall with 30 m+ clear below becomes a skydive (towers, helipads, cliffs). Bailing out under 40 m opens it at once. Story jobs open it 3 s after the bail-out or below 70 m (Hob: "count three, the chute does the rest").
- humanoid.js _skyPose: box arch, head-down dive, flat spread, banking, limb flutter, pilot-chute throw, hands on toggles, pulls, flare. camera.js: A/D turn the view, pulls back and widens with speed, buffet (honours Camera shake), backs off under the canopy (whole canopy in frame at 1280x720), a jolt when it bites. hud.js/css: altimeter bottom right (height over ground or sea, bar, fall speed, "Space Open/Close parachute", amber then red "Open your parachute!", "S Hold to flare" low down). audio.js: wind rising with speed, canopy flutter and cracks, altimeter beeps. settings.js: "Open / close parachute (in the air)" on Space, sharing with Jump (old settings get it too); input.js pad A; ui.js help; main.js one line.
- Multiplayer (server unchanged): mode 1 + extra = dive/bank, mode 10 + extra = steer/brake; older games send 0 (plain fall/canopy). mp-puppets.js uses SkyVisual and Canopy.

VERIFIED (headless, real key presses; shots looked at)
- tools/para-test.mjs (new): 28/28. Helicopter and plane bail-outs, every speed above, open/shut/open, flared and hard landings, low bail, the bay, long falls with and without a pack, the job opener, pad A, the key and old settings.
- mp-test --only 3,35: 22/22 (new check 35: B sees A's freefall, dive, canopy in A's colour, steering, stowing).
- smoke 73/73 (789 calls); save-test passed; validate-story 0 problems; dry-run --dlc 51/51 runs (45 jobs); node --check on every touched file.
- Pictures: pose sheet from 4 sides, 10 deploy stages, canopy from 8 sides, steer, brake, close, landing, the game view at 1280x720 High.

EDITS OUTSIDE MY FILES: achievements.js:397 ("On Top of the World" fired while skydiving past 150 m: now needs him standing); tools/mp-test.mjs check 35.

LEFT / ROUGH
- No collision for the canopy (can clip a wall edge); photo mode "Hide Jay" leaves the canopy; a cutscene mid-skydive holds him in the air; remote players show no pack; on landing the canopy stows into the pack instead of collapsing on the ground; from low side angles the arched canopy looks a bit like a lampshade.
- The cinematics (points 7-11) are PARA-CINE's.
- Note for TEX-CHECK: my first two play-tests (08:55-09:00, about 3 min) ran alongside the start of its tex-check-h perf run (a pgrep race); its first spots may carry that contention.
