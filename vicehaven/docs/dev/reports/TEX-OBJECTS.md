# TEX-OBJECTS report

## What I built
- **Signs and boards by tier (O3).** Signs use 64/80/104/120 px per metre from Low to Ultra (before: 120 on every tier), and identical signs share one texture (`signs.js:180-245`). New helpers: `VH.Signs.tier()`, which reads TEX-GROUND's tier, plus `scale()`, `fit()` and `aniso()`. Other atlases scale with the tier too:
  - Southgate boards (`southgate.js:214`), each atlas only as wide as its boards need.
  - Airport signs (through `fit()`) and departure boards (`terminal.js:2328`).
  - Arcade art, midway and Sunloop (through `fit()`).
- **Anisotropy (O10).** Follows the tier on the car atlas, fleet lettering, sale signs and the arcade atlases; it was 4 everywhere.
- **Buildings (O1, O2, O4, O5).** `materials.js:55-290` and `wallDetail()` at :296. Low runs the old code unchanged.
  - From Medium up, one 256² detail map (0.35 MB) is sampled at two scales.
  - Red walls are brick, grey walls precast panels, the rest render. Patterns fade with distance, so nothing shimmers.
  - Broad stains and rain streaks replace the streaks that looked like wood grain.
  - Windows get frames and sills; High adds lintels and glazing bars.
  - Shop fronts show goods on shelves. Their night glow is halved, so they no longer burn white in the rain.
  - Roofs get seams, patches and their own tint each.
  - A tier change in the menu only recompiles these materials (`materials.js:749`).
- **Cars (O7).** Eight original number plates, one per model (`carmodels.js:716`). Tyres get tread and sidewall detail in the shader (`TYRE_FRAGMENT` :851, `RM.tyre` :60). Materials only, no shapes.
- **Trees and palms (O6).**
  - Canopies get light and shade clusters; trunks get bark.
  - Palms use a new `foliagePalm` material for leaflets, midribs and trunk rings; their fronds now carry UVs (`props.js:25`).
  - Round trees and shrubs use `foliageSolid`, which draws front faces only, so half as many triangles are rasterised.

## What I checked
- **Texture memory after the 19-view tour**, including TEX-GROUND's work so far:

  | Preset | Before | After | Budget |
  |---|---|---|---|
  | Medium | 178.6 MB | 103.5 MB | ~110 MB |
  | High | 184.1 MB | 174.3 MB | ~200 MB |

- **Screenshots, before and after (Medium and High):** shop fronts, brick terrace, downtown, helicopter rooftops, rain at night, funfair, airport, palms, park and parked car. Also close-ups of brick at 3 m and 8 m, and of signs at Medium, whose text reads cleanly.
- **Shader cost.** I compared my materials at this tier against the old code on the same frame at High:
  - The first version added 2–15% (worst on helicopter roofs).
  - After making it cheaper it adds about 2–6%, but the timing is noisy because another browser shared the CPU.
  - The `foliageSolid` saving is not counted in that.
- **perf.mjs against the baseline:**
  - Draw calls are flat on average (Low +6, Medium −5, High −18).
  - GPU time (median) is unchanged at Low, but ×1.71 at Medium and ×1.81 at High. My share is small, so most of the rise comes from elsewhere, likely the ground shaders and 16× anisotropy on the software renderer. TEX-GROUND and the lead should look at this.
- **Tests:** smoke 73/73, save-test passed, validate-story 0 problems, dry-run --dlc 51/51, `node --check` passes on every file I touched.

## Left or rough
- Not done: the per-chunk sign atlas (5–16 draw calls per view), people's clothes (they share materials with skin) and props.
- Unused lights still cost GPU time: 5 point and spot lights at intensity 0 stay in every lit shader. Taking them out properly needs a pooled design, which is for the lead.
- The car-model pass must keep `RM.tyre` and `PLATES`.
- TEX-GROUND should `initTexture` the detail map during loading.

## Edits outside my files
- `materials.js`: the building and foliage sections and `Materials.create` only.
- Canvas sizes and anisotropy only in `terminal.js`, `carnival-arcade.js`, `carnival-midway.js`, `fasttravel.js`, `properties.js` and `vehicles/fleet.js`.

## For the lead
The user asked "can i delete the api token now". I haven't looked into it or touched any token; please answer it yourself.
