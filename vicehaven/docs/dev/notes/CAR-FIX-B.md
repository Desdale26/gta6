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

## Zephyr (DEFS.zephyr ~:2150)
- Profile: flat-topped wings over the front wheels ([1.8,.76,.12] -> [1.0,.9,.2]) dropping to the cowl [0.74,.79]; metal -2.6 -> +11 cm,
  0 crossings; bevel .045; plan >= .95 over both arches (track 1.648 unchanged); tumble [.68,1.05]; dip [0.85,2.1,0.3].
- Details: square-cut lamps (0.64,0.5), wide mouth 16x3 with 2 bars, outlineBlade splitter, two slatted bonnet vents (were a black
  blob), slatted scoop over the door tail (8x4, off 6 mm), skirt clear of arches, seams at the scissor door cut (.461/-.72; the
  horizontal seam across the door removed), diffuser 12x4, strakes thick .016 (were .07 black teeth), wing in body colour.
- Facets: the side cap still has ~8 mm bumps (S18, A) that poke through 6 mm patches (one speck in the scoop): recheck after S18.

## Vireo (DEFS.vireo ~:1880)
- Profile [1.9,.65,.3] [1.3,.885,.38]: metal 2.9 -> 10.1 cm; bevel .05; plan >= .945 over the arches; tumble [.68,1.05]; dip .14.
- Front intakes moved onto the flat band (0.52, 0.3) 8x3 with bars (they wrapped and were dropped), centre intake 8x3, lip ->
  outlineBlade; door scoops slatted 8x4; skirt clear of arches; seams at the door cut (.41/-.89, were .72/-.44); diffuser 12x4 at
  y .33 (bottom row wrapped), strakes .014 (were .05 teeth); dark tail panel 12x2.

## Drifter (DEFS.drifter ~:2420)
- Tow hook: placed on the bumper by a ray (was 8 cm ahead of it); skirt 1.74 long (crossed both arches); grille 16x3 + 3 bars at 9 mm
  (the body poked through the 6x1 grille in white zig-zags); diffuser 12x3. Seams left at .72/-.72 (door cut .567/-.59: TODO align).

## Torrent (DEFS.torrent ~:2560)
- Front: the chrome surround was a FILLED rect 5.2 mm proud over the black panel (2 mm) and grille (3 mm) = the grille buried (S6 in
  my numbers): now a ringMap chrome frame (3+6 mm), black panel 4 mm 18x3, centre grille 5.5 mm, bars 7.5 mm, lamps without the
  buried bezel and a chrome ring each (4+4 mm). Bumpers 1.86 wide (were 1.9, past the corners).
- Seams at the door cut (.223/-.79, were .95/-.75; the bonnet seam along the wing dropped: it broke up on the shoulder curve).
- Flank stripe: two quads following the shoulder line (falls toward the nose): the straight y .87 stripe ran onto the bevel at the
  front and over the arch lip (cells dropped = torn). Blower scoop sunk 1 cm into its case (was touching on its rounded edge).

## Ironclad (DEFS.ironclad ~:2925)
- Grille 1.74 -> 1.6 wide (the nose turns 82 deg past x .85: ends wrapped), own frame + 18x3 cells (A's grille() 6x2 let the bent
  nose poke through in white diamonds), lamps at .7/.5 with chrome rings (the bezel lay under the grille), bumpers -> wraparound bars
  (outlineBlade t .1 reach .05: the straight 1.84 boxes stood past the pulled-in corners), front plate off .05 (sits on the bar),
  tail panel 1.66 (12x2), sill strip 1.88 clear of the arches, seams at the door cut (.311/-.66, were .92/-.62).

## Lowrider / Duchess (DEFS.lowrider ~:3010)
- Bumpers -> wraparound bars (t .14 reach .06; the 2.0 boxes overhung the rounded ends), grille 1.44 -> 1.02 between the lamps (its
  9 mm frame stood over the inner lamps) via fineGrille, lamps .62/.80, tail lamps .52 w .7 (wrapped the corner), plate off .06,
  seams at the open-car door cut (.85/-.45, were the cockpit ends .48/-1.15).
- New helper fineGrille(ctx, y, w, h, o) next to outlineBlade/spineFin: A's grille() geometry but ~7 cm cells x 3 rows.

## For the other builder (CAR-FIX-A)
- Ctx.grille() draws its grille 6x2 cells at 3-4 mm: on bent noses the body pokes through between cells (white diamonds / red waves:
  ironclad, lowrider in my renderer). I use fineGrille (same layers, ~7 cm x 3 rows) for my models; your halcyon/sovereign may want it.
- Ctx.exhaust(): the inner black disc (cylX(r*0.8, 0.02, 12, 1).at(..., -PI/2)) faces into the pipe: back face from behind = culled,
  you see through the pipe end. Wheels: the inner sidewall of the tyre is see-through from below/inside (back faces).
- doorShape cuts the door at the window line (A-pillar - 3 cm): torrent .223 (a realistic coupe seam was .95), ironclad .311,
  drifter .567. I moved my seams to your cut so the seam and the opening match; if you move the cut, tell me (or use d.doorZ).
- Side cap facets (S18): ~8 mm bumps on zephyr/torrent shoulders poke through 4-6 mm patches; I raised offsets to 6 mm where I could.
- (later) carcheck degenerate triangles on mesa/scout/followme 16, torrent 8, drifter 6, porter/medic/bulwark 2: none in my bodies'
  paint/trim/lights/glass/interior (node check, area < 1e-7 or edge < 0.05 mm): looks like the merged wheel sets (truck/slot/mesh
  styles). Yours to look at.
- (later) The lowrider's windshield (DEFS.lowrider details: a box in trim, COL.glass) is the one black slab left on my cars. It would
  read as glass in your ctx.glass with see-through on, but see = holes cut, and the lowrider has no d.glass. If you add a flag (say
  d.openGlass: see = true with no holes), I will move the windshield box into ctx.glass.
- Kit vehicles (fleet.js bus, monster, bintruck, icecream; airsidecars.js firetruck): hollow cabs, interiors and see-through glass of
  my own (seeGlass(): transparent .42, fresnel alpha like your glassMaterial, program key 'vh-fleet-glass-v1').

## Porter/Medic, Mesa/Scout/Follow-me, Bulwark, Hauler (carmodels.js)
- vanDetails: rub strip only between the arches (z .02 w 2.46: it was a blade across the front wheel); medic decal 2.7 wide (wrapped the
  rear corner); the windscreen cross sticker moved to the bonnet (rect top 0, 2.17).
- Mesa: bumpers 1.84 (were 1.96, past the nose corners); tail lamps on the tailgate ends (.83, w .09: the bed walls' ends are 2 cm
  flat, A's S8 dropped them); seams at the door cut (.823/-.09). Scout: the floating light bar -> a roof lamp bar on two feet with four
  spot lamps (cylX housings + lens G.HEAD) at roofY(0.05).
- Bulwark: front bumper 2.14 (2.3 stood past the pulled-in nose). Hauler: fuel tank against the chassis rail on two straps (was 12 cm
  off it), mudguards up to the box, a deep rear bumper carrying the lamps (they stood 8 cm above the old one, beside nothing).

## Other files
- airsidecars.js: KitCarModel.lamps(list, w, h, mat, d) depth param; firetruck light bar built at depth .28 (scale.z = 5 had moved it
  18.5 m ahead); tail lamps onto the body's back (1.65 y; they were inside the chassis); roller shutters above the yellow band (z-fight).
  Follow-me sign foot on the roof (h + .005) and the flashers on the flat of the roof (h + .085, z .05; were over the windscreen slope).
  airside.js (scenery follow-me, 2 lines ~:3766): same sign height and flasher spots.
- fleet.js bus: rounded wheel openings (8 slab pieces per arch + edge columns, top 1.12 to avoid a degenerate seam), skirt foot below the
  body's (coplanar underside z-fight 63 per mille), mirror heads on their stalks; HOLLOW saloon with see-through glass: lower panel,
  chamfered roof, short walls, windscreen pillars, back wall round the rear window, dash well; dark floor, pale ceiling, dash, wheel on a
  column, driver's seat, 22 double seats (none at the kerb doors); side glass two panels; mats().glassSee (seeGlass(): tinted,
  transparent .42, fresnel to opaque at grazing, depthWrite off), used when a shape returns seeThrough: true.
- fleet.js monster: flames each colour 6 mm proud of the one under it (coplanar = 47.5 per mille z-fight), stacks down into the tub
  against the cab, back glass on the cab's sloping back, rocker foot clear of the tub's (underside z-fight).
- fleet.js bintruck: sign canvas 1024x256 (4:1 like the panel: the ring is round), both lines fitted right of the ring (CITY ran into
  it), crew steps hung off the tailgate foot (they floated 13 cm under it), mirror heads on their stalks.
- bikes.js: BikeModel head lamp on the forks was offset by -zF a second time (roadhog/gravelrat/nippy lamps sat mid-bike inside the
  body: "Nippy's head lamp 16 cm off"); gravelrat bars on risers, number board against the fork legs, mudguard off the crown, shock on a
  swingarm brace into the seat; kestrel plate hanger from under the tail, shock brace, pegs on the swingarm; nippy exhaust out of the
  engine; mudpup racks down on the mudguards, footboards instead of a floating rail; knobbly lugs 0.86 w (ends floated off shoulders).

## Checkpoint Dec 23: in-game day shots docs/dev/perf/car-shots/b-wip/ (18 models) + carcheck docs/dev/perf/car-check-b-wip.{md,json}
- Looked at sheets: peregrine (user views too), zephyr, torrent, ironclad, lowrider, followme, firetruck, bus, monster: clean.
- carcheck: peregrine F arch top/panel/out 1.6/11.8/-1.3 (tyre 1.3 cm inside the body side), profile 0 flags on all 13 DEFS.
- Triangles (as drawn, with A's glass/interior): peregrine 8342 (before 6074), zephyr 8008, vireo 7996, torrent 8848, ironclad 9006,
  scout 10360. A's own models are +35% from the shared changes alone; mine add ~0.5-1k for parts.
- Degenerate triangles on mesa/scout/followme 16, torrent 8, drifter 6, porter 2: not in my bodies (node check): wheel styles (A).
- NEXT: hollow cabs + see-through glass for monster, bintruck, icecream, firetruck (black slabs); caterer/bagtug lamps; night + colours
  shots; re-check mirrors (A's new mirrors read sz as width); after-shots label 'fixb'; smoke, save-test, mp-test.

## Dec 23 (later) — kit glass, carcheck fixes
- carcheck fixes: bus arch pieces' top 1.12 (a degenerate seam at the arch top), steering column; monster rocker foot (underside
  z-fight 30.8); firetruck shutters above the band (19.8); peregrine scoop 8x4 off 5 mm / slats 7.5 mm (trim/paint z-fight); kestrel
  shock brace + pegs on the swingarm; nippy exhaust out of the engine; knobbly lugs .86 w. Ironclad/torrent rings nu 12, frames 20,
  grille 14 (triangles). Kestrel fairing: sharp nose, flatter flanks (n 3-3.4), lamp .13 x .05 at z .93. Caterer/bagtug lamps bigger.
- Hollow cabs + see-through glass (seeThrough: true -> mats().glassSee): monster (band, roof, side walls, A pillars, back wall round the
  back glass; floor, dash, wheel + column, bench), bintruck (band, roof, walls round the side windows, pillars, back wall; dash, wheel,
  driver's seat, crew bench; side glass two panels), icecream (band, roof, A pillars down the slope; dash, wheel, two seats; side glass a
  slab inside the A pillar line; the hatch and back windows on the solid box now dark trim), firetruck (airsidecars.js fireGeo: band,
  roof band, walls, pillars, back wall; dash, wheel, two seats; airsidecars mats().glassSee).
- In-game b-wip shots looked at: bus (seats through the windows), monster, bintruck (sign fixed), icecream, firetruck (lamps on the back,
  cab interior), gravelrat, kestrel, nippy, caterer.
- MP puppets: remote vehicles are vehicles.spawn (mp-puppets.js:489): same builders, nothing to change.
- Night/colour b-wip sets looked at: peregrine (lamps, tail blade, reverse; all 8 colours), scout night (roof spots light with the
  headlights), torrent colours (stripe black/white per colour, clean).
- Check-only extras fixed (one number each): bay.js fishing boat white band top 1.19 (level with the deck = 100 per mille z-fight);
  airside.js gse tug wheels x 1.15 (tyre faces flush with the slab's sides). Torrent grille bars kept at lod 1 (no pop).
- Final runs queued: carshots --label fixb (28 models, --user) then carcheck --label fixb (+ air, tank, scenery); then smoke,
  save-test, mp-test --only 3,16,29.

## Dec 23 (resumed 02:40 UTC after the 5-hour limit) — final runs, then the defects they showed
- The queued runs had finished: carshots fixb (28 models, day + user views) 01:56, carcheck fixb 01:57 (docs/dev/perf/
  car-check-fixb.md: degenerate 0 everywhere now; draw calls 5/3/3 on my road cars, lowrider 4/3/3). Smoke/save/mp had not run.
- Looked at every fixb sheet (13 road cars, kart, tractor, mudpup, roadhog; the rest were checked at b-wip) and the user
  views. Clean apart from: (1) MIRRORS FLOAT: every cabin car's mirror arm stood 4-8 cm above the shoulder (mesa 12),
  white blobs in the air beside the windscreen (drifter nose, peregrine/zephyr/vireo/torrent/ironclad glass views);
  (2) the lowrider's windshield, a black slab; (3) the porter/medic rear door windows, black slabs; (4) drifter seams
  not at the door cut. Peregrine user-front: the right headlamp reads flat grey (sun on the glossy lens at that angle;
  the pods are there on both sides in my renderer: geometry symmetric).
- Mirrors: Ctx.mirrors (A's, ~:1879) one change: the arm's inner end comes from the skin at the arm's own height when the
  side tucks in above the y-0.12 hit by up to 15 cm (else unchanged: A's models keep theirs, their arm-height skin is
  15-43 cm in). My calls lowered so the arm sits on the shoulder: vireo .86->.80, ironclad .95->.87, zephyr .8->.74,
  drifter .85->.81 (reach .1->.07), lowrider .92->.84, torrent .98->.90, peregrine .77->.71. scratch mir2.mjs: arm foot
  now 3-4 cm into the body at its inner end on all 7 (was 4.4-8 cm above); mirsolve*.mjs, look.mjs views mirA/B/C.
- Lowrider glass: buildBody `seeThrough: see || !!d.openGlass` (A's line, ~:2397) and DEFS.lowrider openGlass: true; the
  windshield box goes into ctx.glass (glassMaterial: tinted, see-through, fresnel), so the dash and wheel show through.
- Vans: vanDetails rear windows into ctx.glass; new vanBay(ctx, d) after vanDetails: openings cut (ctx.holes, 5 planes
  each, z within 15 cm of the rear face), a frit ring (ringMap, black, under the glass), the load bay = an inward-facing
  box (12 tris, back wall cut by the same holes) from 2 cm inside the doors to the cab box, a dark floor; porter: wall
  shelves at window height with parcels + parcels at the bulkhead; medic: cot, high cupboards, bench. Plain boxes only.
  Triangles (node, lod 0 bodies): porter 6496, medic 7566.
- Drifter seams at the door cut (.567 / -.59; doorShape from scratch ds.mjs), lean dropped.
- Running: carshots --label fixb2 (9 changed models, day + night, --user). Then carcheck, smoke, save-test, mp-test.
- For the other builder (CAR-FIX-A), two one-line changes in your code: (a) Ctx.mirrors: `ha`/`xs` before x0 (the arm
  reaches the skin at its own height when that is within 15 cm in; your halcyon/cab/interceptor/unmarked/pipit/beater
  arms are unchanged and still stand 6-12 cm above their shoulders at y .955-.965: lowering y ~.08 seats them, scratch
  mir2.mjs measures it); (b) buildBody `seeThrough: see || !!d.openGlass` (an open car's windshield in ctx.glass).

## FROM THE LEAD (Dec 23, 1:45pm Sydney): his third screenshot, from above
The user sent docs/dev/perf/car-user/peregrine-top.png ("also fix this"): the v3.2.0 Peregrine from above and behind. CARS.md has a new section on it (read it). In short: the top view must be clean too (bonnet ovals, the glass a black hole with shards, mirror stalks as long rods, a rod standing up off the rear deck, the wing a black slab wider than the car, the splitter plate past the nose, blotchy paint). Check your models from above before you call them done.

## Dec 23 03:10 UTC (resumed again after an interruption)
- fixb2 ran (9 models day+night+user, 02:59) and carcheck fixb2 (docs/dev/perf/car-check-fixb2.md: 0 degenerate, 5/3/3 calls).
- Uncommitted since then (mine, in carmodels.js): peregrine spineFin -> 6 louvre pairs on the engine cover (the rod off the rear
  deck in the user's top view); lowrider openDoor {top .95, floor .62} (door panel top + tub only under the cockpit floor, door
  code ~:3641/:3808/:4125). fixb3 (vireo, ironclad, porter, mesa day incl. the new 'top' view) was cut off at mesa: redo.
- NEXT: top view of every model of mine (look.mjs + carshots 'top'), fix, then final shots/check/smoke/save/mp.
- fixb3 (28 models day + 'top' + user-top, 03:15) finished: kit vehicles/bikes/airside clean from above (montage scratch
  top-kit1/2.jpg); road cars there are a mid-edit state (superseded below). The user-top Peregrine (before the fixes below) showed
  the side glass shards, the seat backs poking out at the B-pillar, the windscreen spilling grey triangles over the wings.
- TOP VIEW FIXES (look.mjs views cab/cabF/chase/utop; poke.mjs, sill.mjs, wsw.mjs, region.mjs in scratch):
  * Side windows' foot + belt moulding sat on the shoulder (the side ray at b hit the shoulder 25 cm out: frit/belt/glass
    stretched over the shoulder top = the white/black shards from above). b raised above the shoulder + belt (2.2 cm):
    peregrine .8->.845, zephyr .84->.915 (r -.68->-.62), vireo .9->.975, torrent rear 1.0->1.01, ironclad rear .99->1.005.
    The door cut follows b (doorShape frontB = zAt(ws, b) - .03): seams moved peregrine .736->.598, zephyr .461->.174 and
    rear -.72->-.66, vireo .41->.185.
  * Windscreen spilled over the wings/cowl (addGlass halfAt at the foot hit the wing side, 0.9+ wide): wsT[0] past the jump
    (peregrine .25, zephyr .33, vireo .33, drifter .13, torrent .15, ironclad .13).
  * Shared (A's addInterior, small): d.seatX (seats + wheel x; roof measured at the head rest's outer edge) set .3 on peregrine
    and zephyr (seat backs/head rests poked through the tucked canopy); a cabin car with g.wsT starts its floor and dash at the
    glass foot (the floor showed on the cowl in front of the raised glass). Default cars unchanged.
  * Mirrors read as rods from above: reach .07-.08 -> .035-.045, housings deeper (sx .085/.075) on my 7 cabin cars.
- fixb4 (13 road cars day + night + user, 03:35): LOOKED at user-top/front, peregrine glass-side, top/high/glass of zephyr,
  vireo, drifter, torrent, ironclad, lowrider, high of porter/medic/mesa/scout/bulwark/hauler, rear of porter/medic: clean.
  The user-top Peregrine: clean cabin, dash and wheel through the windscreen, no shards, no seat backs, short mirrors.
- After fixb4 (spill.mjs: glass verts > 3 cm under the ws/rw line, side glass excluded): zephyr rear window ran onto the deck
  at its foot (8 cm, rwT .4 -> .34); drifter's rear side window's bottom corner lay on the deck (cw .14 -> .22). Now <= 4.6 cm
  (the roof-curve corners) on all mine.
- Queued (final1.sh): carshots fixb5 (zephyr, drifter, peregrine: day, night, colours, user), carcheck fixb5 (13 road cars).
  Then smoke, save-test, mp-test --only 3,16,29.
- For the other builder (CAR-FIX-A), Dec 23 ~03:30 UTC, in your addInterior (carmodels.js ~:2336-2362), defaults unchanged:
  (a) `d.seatX` (seat x, also the steering wheel's x; with it the roof is measured at the head rest's outer edge, seat width
  .44); (b) a cabin car with `glass.wsT` starts its floor and dash at the glass foot (zb/yb = lerp along ws by wsT[0]). Only
  my cars set wsT/seatX, so yours build exactly as before. Your halcyon/pipit/tern measured clean with my scratch checks
  (sill.mjs, poke.mjs, spill.mjs).
- Peregrine side scoop moved back (inlet -0.67 -> -0.735, w .32, slats .28, lip -0.48 -> -0.565): its front tip and slat ends
  crossed the door's rear cut (-0.46), so the open door carried dark slivers of them (fixb2 and fixb4 door-open shots).
- For CAR-FIX-A: open-door shots of my tumblehome cars (peregrine, vireo, zephyr; same in fixb2, before my window changes) show
  thin dark gaps across the door's outer skin just under the belt where the door's top crosses the shoulder (cutMesh/tidyCut
  of the door outline through the shoulder fold?). Halcyon's door (fixa11) is clean. Shots: fixb4/{vireo,peregrine}/day-door-open.jpg.
- Removed my now-unused spineFin helper (the Peregrine's louvres replaced it).
- FINAL (Dec 23 ~03:45 UTC): carshots fixb5 (zephyr, drifter, peregrine: day, night, colours, user) + fixb6 (peregrine day +
  user, after the scoop move), carcheck fixb5 (13 road cars: 5/3/3 calls, 0 degenerate, 0 profile crossings, z-fight down on
  vireo 7.2->3.2, zephyr 6.3->2.4, drifter 5.6->3.3, ironclad 7->4.7, peregrine 6.4->5 per mille). Smoke 73/73, save-test all
  passed, mp-test --only 3,16,29 20/20 (a first run failed on a page error "Identifier 'AGES' has already been declared" from
  VOICE-BUILD's js/data/voice-cast.js mid-edit; rerun clean). DONE; report in docs/dev/reports/CAR-FIX-B.md.
