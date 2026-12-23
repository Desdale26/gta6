CAR-CHECK report (Dec 23). Reviewer, read-only. Running log: docs/dev/notes/CAR-CHECK.md. Car code unchanged since the WIP snapshot 14dcb8b.

**What I checked**
- I reshot all 55 models into docs/dev/perf/car-shots/check/<model>/:
  - day and night for every model
  - colours for the 23 road bodies
  - `--user` views of the Peregrine
- I compared the sheets with the before set and looked at them.
- carcheck: docs/dev/perf/car-check-check.md, compared with car-check-before.
- perf: car-check-perf (v3.2.0 against src, High and Medium, drive plus 5 parking-heavy spots), plus two reruns: perf2 in reversed order, and perf3 with the glass made opaque.

**Findings (worst first; carmodels.js unless named)**
1. **HIGH: door mirrors float on 11 cars.** Mirror arms sit 7.5-11.8 cm above the shoulder and 6.7-40 cm out from the skin. On sovereign and limo there is no skin at all at arm height. Affected: halcyon, cab, interceptor, unmarked, pipit, beater, tern, sovereign, limo, mesa, scout. The cause is the y passed to `ctx.mirrors`:
   - :2580 uses 0.965 where the shoulder top is 0.896.
   - :2690 uses .955 where it is .89.
   - :3079 uses 1.14 where it is 1.062.
   - :3126 uses 1.03 where it is .952.
   - :2916 uses 1.38 where it is 1.27.

   Measured with scratch mir2.mjs. Shots: check/{halcyon,tern,cab,pipit,sovereign,limo,scout}/day-glass.jpg, where the housing hangs off the A-pillar, and halcyon/day-glass-side.jpg. B's cars sit 2-6 cm into the skin, and that is the pattern to copy.
2. **HIGH: open doors tear on tumblehome cars.** On vireo, zephyr and peregrine, black tears run across the skin under the belt. The zephyr's scissor door is torn too. Shot: check/vireo/day-door-open.jpg, and the same view for zephyr and peregrine. The cause is the door cut, `_buildDoors` :4076 with `cutMesh`/`tidyCut` :2059/:2117. B reported it and A left it unfixed. Players see it every time Jay gets in or out.
3. **MED: the Peregrine's far LOD 2 now pops.** The silhouette difference is 4.7% before and 8.1% now, the only model that got worse. In check/peregrine/day-lod2.jpg the nose mouth becomes a big dark slab and the windscreen turns pale with a white band. The cause is the lod-1 build of the fineGrille mouth (:3489, DEFS.peregrine :3503). Drifter also got worse: 3.6% to 5.3%.
4. **MED: chrome bumpers look flat.** `outlineBlade` :3452 builds a flat vertical band with flat normals, so the bumpers read as flat white or grey strips. Shots: check/ironclad/day-tail.jpg and day-nose.jpg, check/lowrider/day-nose.jpg, against before.
5. **LOW-MED: A-pillar sliver in the windscreen.** A white sliver runs inside the windscreen along the left A-pillar, and the top edge of the screen shows a dashed white line. Shots: day-glass.jpg for halcyon, tern, cab, pipit and sovereign. This comes from the window-cut edge (`addGlass` :2177). Also, in peregrine/user-top.jpg the rear window is a pale grey slab.
6. **LOW-MED: Kestrel headlight buried.** In bikes.js the lamp sits at z .93, inside the new fairing nose that runs to .98.
   - By day it is a white bump: check/kestrel/day-nose.jpg.
   - At night it is a thin crescent: sheet-night.jpg.
   - The screen is still a dark slab standing off the fairing: day-wheel.jpg.
7. **LOW: triangles are over the ~+30% budget.** Ironclad +54%, tern +52, bus +51, porter +47, medic +46, peregrine +42, halcyon +41. Car triangles per scene are up 12-54%.
8. **LOW: the Beater's primer door is still slate blue,** not grey primer, on every palette colour. Shot: check/beater/sheet-colours.jpg. A reported this as fixed.
9. **LOW: fleet headlights are flat pale boxes** with no lens or bezel. In fleet.js, `lamps()` :307 and `headOff` :128. Shots: day-nose.jpg for bus, firetruck and icecream. The bus windscreen also reads as no glass, with no tint (bus/day-nose.jpg). This was there before.
10. **LOW: fleet and bike tail lamps are not red at night.** The running lights read orange and the brake lights near-white, because in fleet.js `tailRun`/`tailOn` :129-130 saturate under tone mapping. Shots: bus/night-tail*.jpg and the Kestrel's night sheet. This was there before. A fixed the same problem for cars.
11. **LOW: aircraft glass is opaque blue with no cockpit inside** (aircraft.js:715). Shot: check/sparrow/day-glass-side.jpg. The aircraft were never in either builder's half.
12. **LOW, smaller points:**
    - The drifter's mirror arm runs about 20 cm across the shoulder (B knows).
    - The lowrider's lod-1 windscreen is an opaque slab, while the near one is see-through.
    - The carshots `--user` side and front views are not the user's framings (tool only).

**What passed**
- Since before, on every car:
  - 0 open edges.
  - 0 degenerate triangles.
  - 5/3/3 draw calls (was 7/3/3).
  - Fewer z-fight candidates.
- The non-car models are at the same or fewer draw calls.
- Smoke 73/73, with 808 draw calls.
- save-test: all 26 checks passed.
- `mp-test --only 3,5,16,18,29`: 33/33 passed with no page errors. In mpshots/mp-5-car-B the puppet car looks like the local one.
- validate-story: 0 problems.
- `node --check` passes on every car file and both tools.
- My scratch spray.mjs found 0 page errors:
  - Resprays work, including a respray while damaged, with a door open and at far levels.
  - The Torrent's livery rebuild works.
  - The police car refuses a respray.
  - Photo mode opens.
- Perf, High, render ms:
  - v3.2.0 against src: downtown 10.45-11.7 against 10.45-13.65, palm 9.6-11.3 against 9.45-13.45, southgate 9.7-10.4 against 9.65-13.65.
  - Identical runs vary by up to 30% under software rendering. src's best runs match v3.2.0, and the draw calls are equal or lower.
  - Opaque glass made no difference.
  - So I cannot show that src is slower, but a real Intel GPU should confirm it.

**Not done**
- I did not do the spray shop's UI walk-through.
- My script's attempt to get into the car with F did not seat Jay. The smoke and mp-test car entries pass.
- No edits outside my notes, this report, docs/dev/perf/ and scratch.
