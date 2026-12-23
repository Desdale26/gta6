# CAR-CHECK notes (running log)

Started Dec 23 (UTC ~2026-12-23). Reviewer: read-only apart from these notes, docs/dev/reports/CAR-CHECK.md, docs/dev/perf/, scratch
(/tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/CAR-CHECK/).

## Steps
- [x] Read COMMON.md, CARS.md, CAR-AUDIT / CAR-FIX-A / CAR-FIX-B reports and notes.
- [ ] node --check + carcheck on current tree (label check) vs before
- [ ] carshots --label check (all models day+night, colours for road cars, --user)
- [ ] Look at sheets vs before; far LOD, doors, liveries, wrecks, night, colours
- [ ] Puppets 2-page mp-test; spray shop; photo mode
- [ ] perf.mjs drive + parking vs v3.2.0 baseline
- [ ] smoke, save-test
- [ ] report

## Dec 23 ~04:00 UTC — carcheck check (all 55 models): docs/dev/perf/car-check-check.{md,json}
- Compare script: scratch CAR-CHECK/cmp.cjs (before vs check). node --check OK on carmodels, vehicles, entry, fleet, bikes, airsidecars, both tools.
- Good: open edges 0 everywhere (56-194 before), buried/zfight down on all road cars, degen 0, calls 5/3/3 (7/3/3 before).
- Candidates to confirm in shots: triangles near +11..+54% (ironclad +54, tern +52, bus +51, porter +47, medic +46, peregrine +42,
  halcyon +41) vs brief "~+30%"; peregrine lod2 silhouette 4.7 -> 8.1 % (worse; pop?), drifter 3.6 -> 5.3; peregrine lights asym 26.8 %,
  zephyr 19.9, beater 17.8; peregrine paint part 36 % inside body at (+-0.93,0.47,-0.56) (side scoop lip).
  holes = wheels/liners from below (as before), cross = interior/chrome bumpers (by design).
- v3.2.0 tree extracted for perf: scratch CAR-CHECK/v32/index.html (git archive ecf18fe).
- Running (bg): carshots --label check --only cars --night --user (q1.sh, waits for the browser).

## Dec 23 ~04:20 UTC — road-car shots (check set) looked at; findings so far (evidence in scratch CAR-CHECK/*.jpg crops)
- carshots check: docs/dev/perf/car-shots/check/<model>/ (23 road cars day+night, peregrine user-*). Day sheets looked at: vireo, halcyon,
  zephyr, peregrine, interceptor, tern, ironclad, lowrider, torrent, medic, scout, drifter, beater, limo, cab; night: peregrine.
- F1 HIGH mirrors float on A's cars + mesa/scout: node mir2.mjs (scratch, B's tool): arm bottom 7.5-11.8 cm ABOVE the shoulder top, 6.7-40 cm
  short of the skin (sovereign/limo: no skin at all at arm height). halcyon/cab/interceptor/unmarked z.6 y.965; pipit/beater; tern; sovereign/limo;
  scout/mesa(/followme). Shots: check/{halcyon,tern,cab,pipit,sovereign,limo,scout}/day-glass.jpg (housing hangs in the air off the A-pillar),
  halcyon/day-glass-side.jpg (gap above shoulder). B's cars + vans/trucks seated (-2..-6 cm).
- F2 HIGH open doors on tumblehome cars torn: check/vireo/day-door-open.jpg (black tears across skin under belt), zephyr (scissor door torn),
  peregrine. Known to B, not fixed by A.
- F3 MED peregrine far LOD 2 pop: carcheck lod2 4.7 -> 8.1 % (worse than before); day-lod2: nose mouth becomes a big dark slab, windscreen pale
  with a white band. drifter 3.6 -> 5.3 %.
- F4 MED chrome bumpers (outlineBlade, :3452: flat vertical band, flat normals) read flat white/grey: ironclad tail/nose, lowrider nose vs before.
- F5 LOW-MED A-pillar: white sliver inside the windscreen parallel to the left A-pillar + dashed white top edge (halcyon/tern/cab/pipit/sovereign
  day-glass). Peregrine user-top rear window pale grey slab.
- F6 LOW triangles +11..+54 % (ironclad 54, tern 52, bus 51, porter 47, medic 46): over the ~+30 % budget (perf run decides).
- F7 LOW beater primer door still slate blue (mean srgb 56,72,87) in day-wheel; drifter mirror arm 20 cm (B known); lowrider lod1 windscreen
  slab vs see-through near.
- F8 LOW carshots --user side/front are not his framings (opposite flank, further, flatter) — tool only.
- Queued: q2 (other models day+night, colours), q3 (perf v3.2.0 vs src high+medium 6 spots, mp-test 3,5,16,18,29, smoke, save-test).
