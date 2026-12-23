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

## Dec 23 ~09:40 UTC — resumed after the 5-hour limit (machine rebooted, no browser running)
- q1 done (carcheck + car shots day/night/user). q2: other-model shots crashed at icecream (browser closed, day set only up to bus);
  colours never ran. q3 (perf, mp-test, smoke, save) never ran. git tree clean at 14dcb8b; car code unchanged.
- Rerunning now (bg): other models day+night (log shots-other2.log), then colours (shots-colours.log); run.json copies in scratch
  run-cars.json / run-other.json / run-colours.json. Then q3.
- ~10:00 other-model day set done (check/<id>/sheet-day.jpg). Looked at bus, monster, firetruck, icecream, followme, kestrel (+night).
  F9 LOW fleet kit headlights are flat pale boxes (fleet.js lamps() :307, headOff :128): bus/firetruck/icecream nose shots, no lens/bezel
  (unchanged since before). F10 LOW-MED kestrel headlight now buried in the new fairing (bikes.js head z .93 vs fairing nose z .98):
  day-nose white bump, night-nose a thin crescent; screen still a dark slab standing ~3-4 cm off the fairing (day-wheel).
  Bus windscreen reads as no glass (day-nose: clear, no tint/reflection) - low.
- q4.sh (bg) chained: spray.mjs (SHOTS_DIR scratch/spray) then q3 (perf, mp-test, smoke, save).
- ~10:20 other models day+night and car colours done (check/<id>/sheet-{day,night,colours}.jpg; no errors). Colours: peregrine fine in
  every colour; beater primer door blue-grey on every palette (F7 stands). F11 LOW fleet/bike tail lamps at night orange (running) and
  near-white (brake), not red: fleet.js tailOn/tailRun :129-130 (bus night-tail*, kestrel night tail), same as before (pre-existing).
- spray.mjs: respray, damage, far levels, livery rebuild, police refuse all behave (state json in spray.log, 0 page errors); photo mode
  opens (spray/cc-photo). (Its F-to-enter step did not seat Jay: script, not reported.)
- perf running (q3): v3.2.0 high drive 11.6 ms, 652 calls, 679k tris.
- perf high (v32 -> src): drive 11.6->11.7 ms (calls 652->639), downtown 13.6->15.6, downtown_night 14.3->15.8, palmcrescent
  13.6->16.1 (render 11.3->13.45; tris +2-3 %, calls same). Needs a reversed-order rerun to rule out noise (queued after q3).
- F12 LOW aircraft glass opaque (aircraft.js:715 glass MeshStandard 0x4d6a82, no cockpit): check/sparrow/day-glass-side.jpg. Never in a
  builder's half (audit called aircraft clean).
- perf high src halcyon 11.6->14.6 ms, southgate 12.6->16.7 (sim also 2.0->2.7). Machine idle apart from my run (ps). Queued:
  q5 (perf2: src first then v32, high, 5 spots) and q6 (perf3: scratch ng/ = src with car glass opaque vs src) to see if the
  see-through glass is the cost.
- perf done: docs/dev/perf/car-check-perf.{md,json}. Medium: src faster at palmcrescent/southgate, slower at downtown (11.2->15.9) -
  noisy (software rendering). Car calls per spot down (high drive 51->36), car tris up (downtown 43k->62k, southgate 43k->61k).
- mp-test --only 3,5,16,18,29: 33/33 passed, no page errors. Puppet car (mpshots/mp-5-car-B-800.png) looks like the local car.
- smoke running, then save-test, then perf2 (reversed order), perf3 (opaque glass).
- ~10:50 smoke 73/73 (808 calls), save-test 26/26, validate-story 0 problems, node --check ok. perf2 (reversed) src slower again
  (render +1-3 ms) but perf3 src run equals v3.2.0 (downtown 10.45, palm 9.45, southgate 9.65) and opaque glass (ng) no better:
  run-to-run noise up to 30 %; no proven regression. Report written: docs/dev/reports/CAR-CHECK.md (F1-F12 renumbered). DONE.
