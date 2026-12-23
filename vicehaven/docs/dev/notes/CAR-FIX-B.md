# CAR-FIX-B notes (running log)

Started Dec 23 on v3.2.0 + CAR-AUDIT tools. My half (catalogue Part 3): DEFS of peregrine, zephyr, vireo, drifter, torrent, ironclad,
lowrider, porter, medic, mesa, scout, bulwark, hauler; airsidecars.js (firetruck bar, follow-me extras, caterer, bagtug); fleet.js kit
(bus, monster, bintruck, kart, tractor, icecream); bikes.js (5); aircraft/tank/boats/GSE check only.
CAR-FIX-A works side by side on the shared builder (carmodels.js shared: re-read before every edit, keep to my DEFS blocks).
Browser: one at a time (pgrep -f chrom before every run).

## Steps
- [x] Read COMMON.md, CARS.md, catalogue, audit notes/report.
- [x] Scratch tools (no browser; scratchpad/CAR-FIX-B/): nodecar.mjs loads three+core+geometry+carmodels.js in a vm (internals exposed
  in memory only), look.mjs <id> [views] = software-rendered contact sheet (back faces magenta = see-through in game), probe.mjs
  <id> <face> a0:a1:da b0:b1:db = surface hit grid (depth@normal angle), prof.mjs <ids> = arch metal / profile crossings,
  br.sh = waits for no browser, then runs (one browser at a time with CAR-FIX-A).
- A's changes I build on (their notes): S4/S5 extrude, S7-S9 projectPatch (drops cells that wrap > 50 deg or go through arches),
  S6 grille frame, S3 guard (archTops flattens an arch within 4 cm of the line, console.warn), S13 wheelX (wheels at physics track).

## Peregrine (DEFS.peregrine, carmodels.js ~:2632; helpers outlineBlade/spineFin just above it ~:2560)
- Profile: front wings stand up over the wheels (peak [1.42, 0.885]), cowl at the windscreen base [0.95, 0.75], nose [2.48..2.2];
  ducktail lip in the profile ([-2.43, 0.89] -> [-2.47, 0.83]); bevel 0.06 -> 0.045. Front arch metal -14.7 -> +10.7 cm, rear 15,
  0 profile crossings. plan keeps 0.953 at zF (physics track 1.634 unchanged) and stays >= 0.94 over both arches (tyres inside);
  tumble [0.4,0.9] -> [0.7,1.05] so the wing lips wrap the tyre tops; dip [1.0, 2.25, 0.3] (bonnet centre low, nose untwisted).
- Details: lamps on the wing fronts (0.62, 0.45), mouth with a bar (14x3 cells, off 6 mm: no body poking through), corner intakes
  with slats, bonnet duct with slats, 5 louvres per wing, splitter = outlineBlade (follows the nose, 4.5 cm proud), side scoops
  behind the doors (dark inlet + 3 slats + body lip), skirt kept clear of the arches, seams at the real door cut (z .736 / -.46),
  shorter mirror reach, spineFin from behind the rear window to the ducktail (foot sunk 2 cm), tail blade 1.62 wide, diffuser
  12x4 cells with two strakes, plate at .47 between two pairs of pipes (no more pipes over the plate).
- In-game shots: docs/dev/perf/car-shots/b-wip/peregrine/ (day + user views): shape fixed, no tyres through the bonnet, no
  floating parts. Left for A: glass (S1), wipers/mirrors (S11/S12), door cut, LOD (lod2 nose differs), exhaust end discs
  (Ctx.exhaust's inner disc faces inward: magenta in my renderer = culled in game).
