# TEX-AUDIT report

**Summary:** the before-baseline is recorded. Ground textures are cheap to upgrade: the 8 shared ground and building textures together use only 8 MB. The real problem is sign canvases. Even at Low they already push texture memory near the High budget.

## What I built (all new files, read-only on game code)
- **`tools/texshots.mjs`** (node --check OK) boots a target at a preset with Auto quality off and shoots the views in `docs/dev/perf/tex-poses.json`. Usage: `node vicehaven/tools/texshots.mjs --preset low|medium|high --label after [--census on] [--poses a,b]`. `--census on` adds a WebGL upload hook that counts every GPU texture, render target and renderbuffer in MB. It also lists every three.js texture the scene points at, with owner meshes, size and filters, and records boot and first-frame times.
- **`docs/dev/perf/tex-poses.json`** is now frozen. It has 19 poses: the 16 the brief asks for, plus pavement_down, grass_verge_car and aerial_overview. Each pose is a camera, a time of day and the weather. parked_car spawns a fixed red halcyon. rain_night is soaked (`wet` 0.84).
- **Before sets:** `docs/dev/perf/tex-shots/before/{low,medium,high}/` with 19 PNGs and census.json each. They take 67 MB, so the lead may want to commit only Medium.
- **Perf baseline:** `docs/dev/perf/tex-baseline.{md,json}`, covering all 34 spots at Low, Medium and High.
- **Catalogue:** `docs/dev/perf/tex-catalogue.md`. It has the baseline table, what looks low quality in each view, and 20 ranked items with file:line, current size and filter, an upgrade for each tier, the technique and the cost in MB and draw calls. **G1-G10 are for TEX-GROUND; O1-O10 are for TEX-OBJECTS.**

## Baseline (v3.1.0)
- **Draw calls (max over all spots):** Low 421, Medium 686, High 890. On the drive: 404 / 653 / 643.
- **Boot to title:** 7.3-7.5 s. First playable frame: 15-20 s.
- **`Textures.generate`:** 0.30 s.
- **GPU textures after the 19-view tour:**

  | | sampled textures | render targets | renderbuffers |
  |---|---|---|---|
  | Low | 172 MB | 12 MB | 18 MB |
  | Medium | 179 MB | 26 MB | 21 MB |
  | High | 184 MB | 53 MB | 64 MB |

  Texture memory does not scale with the preset today.
- **Where the memory is:** the scene references 707 textures, 376 MB if all are uploaded. Uploads are never freed, so a long session ends near this on any preset.
  - Signs drawn by `Signs.paint`: 565 textures, 219 MB (120 px/m on every tier, one material and one mesh each).
  - Southgate boards: 56 MB.
  - Airport terminal: 32 MB.
  - The shared ground set is only 8 MB.
- **Anisotropy:** 8 on every preset (renderer.js:56); the device maximum here is 16. three.js only applies anisotropy when a texture uploads (I checked this in three.min.js), so changing it at runtime means re-uploading.
- **No `initTexture` call anywhere.** At load, renderer.js:138 compiles only the shader programs, so textures upload on first view.
- **Cost of bigger textures on this machine:** one 1024² fbm layer takes 146 ms, and uploading a 2048² texture with mips takes 59 ms. Moving every ground texture to 1024 in the current per-pixel style would add about 2.5 s to loading, over the +2 s budget. It needs shared noise, 512 detail layers, or a worker with OffscreenCanvas.

## What looks low quality (from the shots I looked at)
I looked at all 19 Medium shots, plus High road_grazing, plaza, parked_car and rain_night, and Low downtown_foot.
- **Roads:** asphalt turns navy blue after the Medium/High colour grade (it is grey at Low). The same 6 m crack set repeats, and the road is a flat colour beyond about 10 m at grazing angles.
- **Grass:** the dry patches repeat every 6 m.
- **Sand, dirt and gravel yards:** flat colour, because they use the untextured `decal` material.
- **Plaza, airport concrete and roofs:** bland and repetitive. Some roofs show moiré from the helicopter.
- **Building walls:** flat colour. "Brick" is only a red tint. Grime reads as wood grain close up. Storefront glass looks like grey shutters by day and blows out to white at night.
- **Palms and trees:** flat fronds and blob canopies.
- **Cars:** soft plates, all showing the same "VH 4821"; flat tyres.
- **Rain:** a soaked road at night only gets darker. Nothing reflects in it.
- **Water:** moiré bands in the mid-distance.

Two problems in the shots are not textures:
- Stair-stepped bunting shadows on Plaza Paloma at Medium and High.
- Striped shadow acne under cars at High.

## Priorities
- **TEX-GROUND (by size of the win):**
  - G1 asphalt: two-scale texture plus world-space macro variation, warmer grey, a normal/roughness map on High.
  - G2 grass: macro variation to break the repeat.
  - G3 wet puddles.
  - G4 a textured sand/dirt surface.
  - G5-G7 pavement, plaza and concrete.
  - G8 anisotropy by tier: 4 / 8 / device maximum.

  Most of this can go in `onBeforeCompile` on the existing materials, so it adds no draw calls.
- **TEX-OBJECTS:**
  - O1 wall detail atlas (1024², 5.3 MB) chosen per facade.
  - O2 storefronts.
  - **O3 sign resolution by tier, plus per-chunk atlases.** Without this the High texture budget (about 200 MB) cannot be met once the ground textures grow. It also cuts draw calls.

## Left or rough
- Swiftshader ms are relative only; trust the counts.
- Shots include live traffic and people, so small differences between before and after are expected.

## Edits outside my files
None. I touched no game code. The files listed above are all new.

## For the lead
The user's relayed question, "also can i delete the api token now", is outside this key. I have not looked into it and have not touched any token. Please answer it directly.
