# CAR-FIX notes (running log)

Started Dec 23. Fixer for CAR-CHECK's 12 findings (docs/dev/reports/CAR-CHECK.md). Scratch: scratchpad/CAR-FIX/.
Tools reused: scratch CAR-CHECK/nodecar.mjs + mir2.mjs (node build of carmodels.js, no browser), CAR-FIX-A/sil.cjs (lod2 silhouette).

## Steps
- [x] Read COMMON.md, CARS.md, CAR-CHECK report+notes, CAR-FIX-A/B reports+notes.
- [x] F1 verified real (mir2.mjs): halcyon/cab/interceptor/unmarked/pipit/beater/tern/sovereign/limo/mesa/scout arm bottoms 7.5-11.8 cm above the shoulder.
- [x] F1 FIXED (carmodels.js DEFS): mirror y halcyonDetails 0.965->0.86 (halcyon/cab/interceptor/unmarked), pipitDetails .955->.86
  (pipit/beater), tern 1.14->1.03, sovereign + limo 1.03->0.91, mesa/scout 1.38->1.3. mir2.mjs: every car's arm now 2.9-5.7 cm into
  the shoulder at its inner end, gap to skin <= 0 (was 7.5-11.8 cm above / up to 'air'). Drifter (F12a): reach 0.035 -> -0.05
  (housing over the shoulder's edge: arm 21 -> 12.7 cm).
- [x] F2 FIXED (shared door split): splitGeometry no longer leaves |ny|>0.72 faces on the body (that tore every door whose
  shoulder folds); instead Ctx.whole (triangle ranges per part, recorded by Ctx.mirrors) stays on the body uncut, and
  triangles inside the arch circles (B.arches) stay on the body (liners/blocker discs: vans' doors run over the arch).
  Node doorcheck.mjs (door paint boundary edges not on the cut planes): vireo 16.8 -> 1.6 m, zephyr 11.1 -> 1.0, peregrine
  13.4 -> 1.7, ironclad 13.7 -> 1.8 (rest: patch borders). Hinge no longer pushed out by half a mirror (halcyon 1.109 -> 0.920).
- [x] F3 FIXED: cause was not fineGrille (Peregrine has none): the lod-1 body had steps 1 (no ring down the deck), so the
  nose rounding (d.nose) and the bonnet dip (d.dip) only bent the sides: Peregrine's far nose was 13 cm high and 22 cm short at
  the middle, the bonnet duct ('top' rect) projected onto that steep face = the big dark slab. buildBody: lod 1 steps 2 when
  d.nose, 3 when d.dip. Node sil.cjs (fixed camera box; carcheck's per-state box shifts a pixel): peregrine worst 4.4 -> 1.3 %,
  zephyr 3.1 -> 1.1, vireo 2.4 -> 1.0, drifter 3.3 -> 2.2, all others same or lower.
- [x] F4: outlineBlade's outer face rounded (4 rows near, 2 far, bulge <= 3.5 cm, normals up->down) for deep bars (t > 5 cm).
- [~] F5: windscreen white sliver: node ray trace (glasstrace.cjs, carshots 'glass' camera, backfaces culled): the white line
  = the body's top strip between the floor patch edge (cabin.width/2 - 6 cm) and the cabin skin, seen through the side/front
  glass. Floor now reaches the cabin skin at its foot (rays per z, 12 rows denser to the front, columns denser at the sides).
  Remaining: the glass foot corners over the cowl (glass wider than the cabin there) and z-fight at the pillar edge.
- Shots queued: fix1 (halcyon vireo zephyr peregrine ironclad lowrider drifter, day).
- [x] F6 bikes.js kestrel: head lamp at the nose tip (z .975, 7.5 x 4.5 cm, 2 cm proud; was z .93 inside the fairing), screen
  lowered 3 cm (foot 1.4 cm into the fairing top). headOff (bikes, fleet, airsidecars): glassy lens 0xc4ccd4 r .06 m .8.
- [x] F8 beater primer: 0x6c6d68 -> warm putty 0x92816f (shot mean was srgb 56,72,87 = sky light x(.26,.43,.69) linear; the warm
  base lands near neutral grey in that light).
- [x] F9 fleet.js geoFor: chrome bezel box behind every head lamp (into the trim kit: no new draw call); airsidecars fireGeo the
  same for the firetruck. Fleet/airside see-through glass tinted as cars' (0x0f161c, opacity .5).
- [x] F10 tail reds (fleet, bikes, airsidecars): tailRun (0.45, 0, 0.012), tailOn (1.1, 0, 0.02) as the cars' E.
- [~] F11 aircraft.js glass material 0x1b2631 r .05 m .65 (tinted, glossy). Seeing in (cut openings + cockpits in 5 lofted
  airframes, aircraft.js/models/* shared with DOOR-BUILD's in-flight door) left: reason in report.
- [x] F12 lowrider lod 1: farTrim leaves an open car's windshield out (d.openGlass). Drifter mirror: reach -0.05.
  carshots --user front/side framed like his screenshots (closer, higher; side from the car's left).
- [x] F7 budget: node tris2.cjs (vs v3.2.0 file): S1/S2's see-through cabin = glass + interior + lining + frit (acc.cjs:
  lining 260-430, frit 384-480) ~1.4-1.7k per car; without them every road car is +12..+34 % (ironclad 34 % with its new
  rounded bumpers). Trimmed my own adds: bumper rows 4/2 (not 6/3), lod-1 deck ring 1 (steps 2) for all.
- Running: carshots fix1 (started 10:53, with someone's smoke in parallel).
- [x] fix1 shots looked at: vireo/zephyr/peregrine door-open clean (no tears); peregrine day-lod2 nose slot matches lod0;
  halcyon day-glass: diagonal white line gone, mirrors seated; left: dashed white top edge, pale corner at the glass foot.
- [x] F5 more: GLASS_CUT = GLASS_RIM - 1 cm (openings cut under the frit's lip: the paint showed under the 3 mm-proud
  frit at grazing angles = the dashed white line); floor front keeps the windscreen foot's width (ctx.wsFoot - 5 mm).
  F3 more: far (lod 1) glass off >= 1.2 cm (it sat within 1 mm of the coarse cabin: white band in day-lod2); paint
  material polygonOffset (factor 1, units 2): patches a few mm proud no longer z-fight with paint far off.
- Queued: carshots --label fix (all, day+night+user) then colours (beater halcyon peregrine lowrider ironclad); then
  scratch qfinal.sh (carcheck fix, perf car-fix-perf + reversed perf2, smoke, mp-test 3,5,16,18,29, save-test, story).
- [x] Shots fix (all 55 day+night+user, colours for beater/halcyon/peregrine/lowrider/ironclad) and fix2 (fleet, bikes, air,
  airside after the lamp/glass changes) looked at. Fixed after them: fleet/airside headlamps = lens with a dark reflector
  (vertex colours in headOff) + dark bezel; brake red (0.9, -0.03, 0.02) (1.1 read orange); fleet see-through glass opacity
  .62 metal .25 (at .5 a bus windscreen over its bright cabin still read as no glass: probe busprobe2.mjs, glass at .95 dark,
  .5 barely); kestrel lamp bezel.
- [x] Mirrors and doors, round 2: a van's mirror sits inside its door outline (porter: it stayed floating in the doorway): each
  mirror (Ctx.whole range now [from, to, x, y, z] per side) goes whole with the door whose outline holds its middle, else
  with the body; hinge x capped at W/2 (a mirror on the door is not its edge). mirdoor.mjs: porter/medic/bulwark/hauler and
  halcyon mirrors ride the door; peregrine/vireo/zephyr/tern stay on the pillar, housing and glass together.
- [x] carcheck fix (docs/dev/perf/car-check-fix.md): calls 5/3/3, open 0 except mesa/scout/followme 7 (windscreen foot cut 1 cm
  deeper ran into the cabin's base at the A-pillar foot): the foot plane is flush again (GLASS_RIM), top and sides GLASS_CUT.
  carcheck's lod2 % moves a pixel with each state's own bounding box; the fixed-box node sil.cjs is same or better for every
  car except lowrider rear (no far windshield: clear near, so a silhouette, not a visible pop).
- Queued after qfinal: qafter.sh (carshots fix3 door/night views of vans etc, carcheck fix-b for cars).
- [x] perf car-fix-perf (v3.2.0 then src, High+Medium, 6 spots) and car-fix-perf2 (src then v3.2.0, High): High medians within
  0.0-0.6 ms (src 10.4-12.4 vs 10.2-12.2; reversed 10.4-11.8 vs 10.4-11.6), draw calls 1-4 % lower, tris +2-4 %. Medium mixed
  (palm/southgate faster, downtown +0.4). smoke 73/73 (777 calls), mp-test 3,5,16,18,29 33/33, save-test 26/26, story 0 problems
  (all on the build before the floor/frit/mirror-centre edits below; rerun queued in q3.sh).
- [x] fix3/fix4 looked at: porter door-open (mirror rides the door), halcyon door-open, bus night brake red, mesa glass (white
  back strip gone). Floor rework after a node exposure test (floorout.cjs: floor visible from straight above = pokes out of
  the cabin): the wsFoot/rwFoot widening and z0 = zr0+1cm poked it out behind the rear glass and at the screen's corners ->
  dropped; floor now: starts where the cabin stands 10 cm over the deck (scan from zr0), width at the deck's height + 1.5 cm
  minus 1.5 cm, pulled in while the cabin from above is not 1.2 cm over the deck, cosine rows (dense at both ends).
  Exposure now equal to the pre-fix build except sovereign 12 / limo 10 / drifter 19 (vs 2 / 2 / 15) at the C-pillar foot,
  seen through the rear side glass (fix4 sovereign sheet: nothing shows). Windscreen foot corners: frit 7 cm deep along the
  foot (r0/r1), the hole there still cut flush.
- [x] (resume, 14:40 UTC after the usage limit; code = WIP snapshot 9cc2616) Every queue finished: qfinal, qafter, q2-q4.
  q3/q4 (after the last carmodels edit at 12:40, the drifter's 2 degenerate triangles gone; degen.cjs 0 on 8 cars now):
  carcheck fix-final (all 55, then cars again on 12:40 code), smoke3 73/73 (773 calls), mp-test 3,16,29 20/20, save 26/26.
  Removed dead ctx.wsFoot/ctx.rwFoot (left from the dropped floor widening; no geometry change).
- Running q5.sh: carshots fix6 (cars + kestrel/bus/firetruck/icecream/sparrow, day+night+user), perf3 (v3.2.0,src High) and
  perf4 (src,v3.2.0), mp-test 5,18, smoke4, save4, story4. Then: look at fix6 vs before/check sheets, write the report.
- [x] q5/q6 done on current code: fix6 shots (cars + kestrel/bus/firetruck/icecream/sparrow, day/night/user) looked at;
  perf3/perf4 (machine reset 14:40, slower: drive ~+1 ms both orders, others mixed, calls lower); mp-test 5,18 29/29;
  smoke4 73/73 (797); save4 26/26; story4 0 problems. fix6-low: the open vireo door's faint dashed line stays with
  shadows off = the body's own downward faces under the tucked shoulder (bodynorm.mjs; same in 14dcb8b, v3.2.0) - left.
- [x] Report written: docs/dev/reports/CAR-FIX.md. DONE.
