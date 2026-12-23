CAR-FIX report (Dec 23). Fixer for CAR-CHECK's 12 findings. Running log: docs/dev/notes/CAR-FIX.md. Code = WIP snapshot 9cc2616 plus one dead-code removal (below). Scratch probes: scratchpad/CAR-FIX/ (mir2, doorcheck, sil, tris2, floorout, degen, doorray, bodynorm).

**Findings**
1. HIGH mirrors float: real (mir2: arms 7.5-11.8 cm over the shoulder). FIXED, carmodels.js mirror y: halcyon family :2638 (0.965→0.86), pipit/beater :2748 (.955→.86), mesa/scout :2974 (1.38→1.3), tern :3137 (1.14→1.03), sovereign :3184 / limo :3434 (1.03→0.91), drifter :3307 reach .035→-.05. Every arm now 2.9-5.7 cm into the shoulder. fix6/halcyon/day-glass vs check: seated.
2. HIGH door tears: real. FIXED in splitGeometry :3731-3810: the door takes all skin in its outline (the old |ny|>0.72 rule tore tucked sides); arch liners stay on the body (B.arches :2555); each mirror goes whole with the door holding its middle, else the body (Ctx.whole :1722, :1988-2001); hinge capped at W/2 :3855; tidyCut welds across cell edges :2126-2145. doorcheck: off-plane door edges vireo 16.8→1.8 m, zephyr 11.1→1.2, peregrine 13.4→1.7 (what is left is the window opening, legitimately open). fix6 door-open of vireo, zephyr, peregrine, halcyon and porter: no tears; porter's mirror rides its door.
3. MED Peregrine LOD 2 pops: real. The cause was not fineGrille. The lod-1 deck had no middle ring, so nose and dip only bent the sides. FIXED :2504 (lod 1 steps 2 when nose/dip); far glass stands 1.2 cm proud :1742; paint polygonOffset :1323. carcheck lod2 %: peregrine 8.1→5.3, drifter 5.3→2.2. Fixed-box sil.cjs: peregrine 4.4→1.3, same or better on every car except the lowrider's rear (no far windshield, point 12).
4. MED flat chrome bumpers: real. FIXED outlineBlade :3521-3546 (rounded outer face, normals up→down, bulge ≤3.5 cm). fix6/ironclad nose and tail now show a highlight band.
5. LOW-MED windscreen sliver and dashed line: real. FIXED: openings are cut 1 cm under the frit lip (GLASS_CUT :2196, :2256, :2291-2296); the foot is flush with a 7 cm frit :2250; the floor reaches the lining by rays (:2357-2387; floorout exposure as before). fix6 day-glass of halcyon, tern, sovereign, cab, pipit, scout and drifter: the sliver and the dashes are gone. user-top: the rear glass reads dark, not a pale slab.
6. LOW-MED Kestrel lamp: real. FIXED bikes.js :195 (screen seated), :208-210 (lamp at the nose tip with a bezel), :122 (glassy lens).
7. LOW triangles: real, now justified. Against v3.2.0 cars are +26..+61 % (ironclad +61, tern +54, peregrine +45). The see-through cabin that point 1 of the goal requires accounts for 1.4-1.7k per car. Without it, cars are +12..+34 % (ironclad's rounded bumpers make the 34). My own adds were trimmed to +1-4 %. Draw calls are lower and perf is even (table).
8. LOW Beater primer: real. FIXED :2755 (0x92816f). fix/beater/sheet-colours: neutral grey on all 4 colours.
9. LOW fleet headlights and bus glass: real. FIXED fleet.js :107, :128, :308-316, :413 and airsidecars.js :55, :72, :143, :182-190 (lens with reflector and bezel; see-through glass 0x0f161c, opacity .62). fix6 bus/firetruck/icecream nose: framed lamps, tinted screen.
10. LOW tail reds: real. FIXED fleet.js, bikes.js and airsidecars.js tailRun/tailOn (0.45 / 0.9, as the cars). fix6/bus night-tail-brake-rev: red, not white.
11. LOW aircraft glass: real. PARTLY: aircraft.js :715 glass is now tinted and glossy (fix6/sparrow glass-side). LEFT: cockpits you can see into. That needs cut openings and interiors in the 5 lofted airframes, in aircraft.js/models, which DOOR-CHECK/DOOR-FIX are editing now (the Talon's canopy).
12. LOW: drifter mirror (point 1) FIXED; lowrider lod-1 slab FIXED :3944-3950 (an open car's far windshield is left out); carshots --user framings FIXED tools/carshots.mjs :475-477.

Removed this run: dead ctx.wsFoot/rwFoot (:2270, :2282), left from the dropped floor widening. It changes no geometry.

**New, left:** the open vireo door shows a faint dashed line at y≈0.8. It is not shadow acne: it is still there with shadows off (fix6-low). bodynorm finds downward-facing paint triangles under the tucked shoulder (vireo 84, the same count in 14dcb8b). The skin itself is closed (doorcheck at 1 µm). This was already in v3.2.0 (before/vireo door-open) and is the body's own shape (tumble/bevel), not the cut.

**Tests (current code)**
- node --check on all 6 files: pass.
- smoke 73/73 (797 calls).
- mp-test: 3,16,29 20/20; 5,18 29/29; 3,5,16,18,29 33/33 earlier.
- save-test 26/26. validate-story 0 problems.
- carcheck fix-final: 0 degenerate (degen.cjs, 8 cars), 0 open, 5/3/3 calls on every car.

**Perf, High, frame ms median (v3.2.0 / src)**

| spot | perf3 (v3.2.0 first) | perf4 (src first) | calls v3.2.0→src |
|---|---|---|---|
| drive | 13.0 / 14.1 | 12.0 / 12.9 | 716→631, 649→634 |
| downtown | 15.8 / 15.8 | 12.9 / 13.6 | 850→808, 825→813 |
| palmcrescent | 14.1 / 14.3 | 13.0 / 12.9 | 819→798, 815→790 |
| halcyon | 14.8 / 12.8 | 13.1 / 11.7 | 718→686, 718→683 |
| southgate | 17.9 / 14.3 | 15.3 / 14.9 | 801→782, 790→782 |

- This machine was reset at 14:40 and runs slower than earlier. Before the reset, car-fix-perf/perf2 gave High 10.4-12.4 vs 10.2-12.2. Medium was mixed: palm and southgate faster, downtown +0.4.
- drive is about +1 ms in both orders here, against 0.0-0.2 before the reset. Software rendering, where triangles cost CPU, is the likely cause. A real GPU should confirm.

**Sheets looked at (before → after)**
- check→fix6: peregrine sheet-day, user-front/side/top (also against car-user/*.png); halcyon day-glass; vireo, zephyr, porter and halcyon door-open; ironclad nose/tail; kestrel nose; bus nose and night-tail; sparrow glass-side.
- fix6 day-glass: tern, sovereign, cab, scout, drifter, pipit.
- fix/beater sheet-colours; fix6-low vireo door-open.
- Earlier rounds: fix1-fix5 (notes).

**Files:** js/vehicles/carmodels.js, fleet.js, airsidecars.js, bikes.js, aircraft.js (glass line only), tools/carshots.mjs. The vehicles.js hunk in 9cc2616 is DOOR-BUILD's.
