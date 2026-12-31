# LIFT-BUILD: the roof lifts you can actually find

Danny: "i didnt get the prompt tho" (the roof lifts, for BASE jumps).

## What was wrong
Each lift was an invisible 2.2 m circle on the paving: Vicehaven Tower's against the podium's west wall, Northgate One's and
Ardent Tower's out on the pavements of Grand Avenue, about 30 m from each tower. Nothing was drawn there, so walking up to
a tower showed nothing. Online the lift items were switched off and their blips hidden, so the prompt never came and nothing
said why.

## What changed
- **js/skysports.js:54-64 LIFTS**: each lift now has a `door` (a point on the tower's ground-floor wall and the way it faces).
  `at`, the ring centre, is 2.5 m out from it (LIFT_RING), and the interaction item, the blips, the GPS and the phone row all
  use `at`. The roof drop points and facings are unchanged.
  - Vicehaven Tower: the south forecourt, west of the name stone and the palms, door (31, -114) facing south (the podium
    is x 21..81, z -174..-114).
  - Northgate One (skyline.js Coral Spire): the east face of the lobby on Grand Avenue, door (-32.06, -450) facing east.
  - Ardent Tower (skyline.js The Wedge): the west face of the lobby on Grand Avenue, door (36.5, -448) facing west, across
    the avenue from Northgate One.
- **js/skysports.js:156 liftAtlas()**: one 1024x1024 sign canvas shared by all three, plus a matching emissive canvas so the
  lit parts glow at night. It holds the header "ROOF LIFT / BASE JUMP · $40 · CLOUDBREAK", the brushed-steel lift doors with
  a lit cyan surround and an up arrow and R display over them, the canopy's light strip, and the blade sign (ROOF / LIFT, the
  map's tower-and-arrow icon, BASE JUMP, $40, CLOUDBREAK). It uses the Cloudbreak sunset palette and original branding only.
- **js/skysports.js:581 _buildLifts()**: one shape built once in the door's own frame and placed three times. Per lift that
  is three meshes and three draw calls:
  - the steel: portal, pillars with a teal band, header, a cream canopy with a teal edge, a threshold plate, and the blade
    sign's frame and bracket;
  - the boards (textured, emissive);
  - an additive ring on the paving (a cyan band, a faint disc, two orange chevrons pointing at the door), polygon-offset
    so it does not z-fight.

  Colliders: the portal, pillars, header and canopy, and the blade sign (above head height) all get axis-aligned boxes,
  since every face is a quarter turn. Shadows are received, not cast.
- **js/skysports.js:1190 _liftDoors(p)**: the doors are drawn only within 260 m (LIFT_SEE). Within 90 m the ring pulses
  gently (one matrix update, no allocation).
- **js/skysports.js:398**: the item radius is now 3.2 m (was 2.2) and the item sits in the ring. The facing check is
  interaction.js's own: any direction except walking away. Lift items stay enabled when Jay is wanted, on a job or short of
  money, so the prompt still shows; pressing E gives the existing toasts (the concierge, "Not now...", "You need $40.").
- **Online (js/skysports.js:784 _liftLabel, :1158, :1001)**: the doors stay drawn and the items stay enabled. The label
  becomes "Roof lift: Northgate One (in the story game)", the prompt refreshes if it is already showing, and E shows the
  toast "Roof lifts are in the story game: come back to Northgate One there for a BASE jump." No server messages were added.
  Blips stay hidden online because the online map only shows things you can use online; the door you walk past explains
  itself.
- **Wording**:
  - the Cloudbreak noticeboard's ROOF LIFTS note (:138): "Lit doors at the foot of Vicehaven Tower, Northgate One and
    Ardent Tower. $40." (the note is widened so nothing overhangs);
  - the wingsuit purchase notify (:929): it named "Northgate and Downtown"; it now names the three lit ROOF LIFT doors,
    the price and the map;
  - the phone Jobs row (:1323): stand in the ring at the lit door and press E;
  - the map tip (:1602);
  - What's new (js/ui.js:1236): the doors, and "It works online too" corrected, since only the wingsuit works online;
  - README.md:999-1002 and the checklist line (:1237).
- **tools/sky-test.mjs:991-1000**: the online check now expects enabled lift items with the story-game label (it used to
  expect inert ones).
- **tools/lift-test.mjs (new)**: the checks are listed under Tests below.

## Tests (on src)
- **tools/lift-test.mjs: 22/22**. For each lift, from a new game with the opening skipped (headless boot, noAutoStory),
  Jay starts 25 m out on the street side three times: straight out from the door and 40° to either side. He walks on the
  real W key, steering by turning the camera at the ring, and the "Roof lift: BASE jump off <name> ($40)" prompt appears
  after about 4.5 s, 2.4-2.6 m from the ring and 4.5-5.1 m from the door. Then E: he is on the roof (242.9 m, 234.5 m,
  232.8 m) with a rig on his back and exactly one -$40 'roof lift' charge.
  - Also checked: three meshes per door, hidden from Paloma Field and drawn near; the frames are solid and the rings clear;
    no other prompt reaches a ring; the blips sit at the rings.
  - Refusals keep the prompt: wanted (concierge toast, not taken, not charged), short of money ("You need $40."), on a job
    ("Not now: finish what you are doing first.").
  - Online: the door is drawn and the label and toast say story game, with no charge, no ride and no blips. Back offline
    the label returns.
  - No page errors.
- **tools/sky-test.mjs: 60/60.**
- **tools/smoke.mjs: 73/73.** Draw calls are under budget at 787 (budget 1,400).
- **tools/save-test.mjs: all passed.** Nothing new is saved, so old saves are untouched.

## Perf (tools/perf.mjs, medium, dist = v3.3.0 vs src)
docs/dev/perf/lift-build.md / .json. Draw calls (all passes, mean of 4 directions) and frame ms:

| spot | dist calls | src calls | dist frame ms | src frame ms |
|---|---|---|---|---|
| downtown (Vicehaven Tower's door in view) | 611 | 620 | 9.2 | 8.6 |
| downtown_night | 629 | 639 | 8.8 | 8.7 |
| northgate (both Northgate doors) | 629 | 613 | 8.7 | 8.2 |

The rel-3.3.0 runs (docs/dev/perf/rel-3.3.0*.md) have downtown at 615-627 calls. A direct toggle at (2, -449), looking at
a door, measured 653 vs 649 calls with the doors shown vs hidden: 3-4 calls per door in view. The rest of the difference is
traffic and crowd variance (northgate went down).

## Pictures (looked at)
- Contact sheet, committed: docs/dev/perf/lift-build/lift-sheet.jpg. Row 1: the prompt at each door. Row 2: each door from
  about 15 m by day. Row 3: the same at night. Row 4: the map with Vicehaven Tower's and Northgate One's lift picked (card,
  route) and the noticeboard.
- Scratch originals: /tmp/claude-0/s/691957024189/scratchpad/lifts/LIFT-BUILD/shots/
  - lift-prompt-*.png, lift-day-*.png, lift-night-*.png, lift-map-*.png, board_1280.png;
  - o-*.png (close oblique views: no clipping or z-fighting, and the portal sits proud of the glass);
  - f1-*.png (in a thunderstorm the sign reads at 15 and 27 m);
  - v1-*.png (from the street corner: the door and blade sign are visible from about 40 m).
- Rerun the pictures with: `SHOTS=1 node vicehaven/tools/lift-test.mjs`.

## Left / notes
- The map card for a lift is titled with the type name ("ROOF LIFT"), not the tower. Northgate One's and Ardent Tower's
  blips cluster at city zoom, as all clustered types do.
- At night the game's bright night lighting makes the storefront glass on either side of a door glow white too. The door
  still reads, mainly from its lit header and blade sign.
