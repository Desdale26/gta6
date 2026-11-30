# FT-FIX notes (fixing the FT-REVIEW findings)

Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/FT-FIX/
(cov2/cov3.mjs coverage maths, site/site2.mjs probes of the new west spot, shots in /tmp/vicehaven-shots/)

## Findings: verdicts (from reading code; play-tests below)
1. HIGH street race not refused: REAL. _why (fasttravel.js ~549) has no g.encounters check. encounters.js:
   this.cur (one at a time), e.engaged set when Jay joins (race: horn, lift: ride, mugging: <45 m, wallet: picked
   up, tourist: asked, van: hit). Fix: `g.encounters.cur && cur.engaged` -> BUSY (update() then also closes an
   open panel when one engages). Other timed things checked: challenges.run (already), Redline MX lap
   (gateway.js _lapUpdate stops it the moment Jay is off the bike, so never on foot), police reports follow
   Jay anyway (police.js:491 resolve wherever he is).
2. MED not frozen in trip: REAL. go() set only g.frozenControls (vehicles read it); close(true) set
   input.enabled = true (fasttravel.js:632); player.frozen never set (player.js:216 is what stops walking;
   combat.js:1137 and phone.js:322 also honour p.frozen). NB tools/headless T.hold() forces input.enabled=true,
   so test walking with real keyboard events (p.keyboard.down) and also T.hold (p.frozen must hold him).
   Pause mid-trip (pad Menu / Esc) -> resume() sets input.enabled = true: re-assert off each trip frame.
3. MED coverage: REAL (cov3.mjs, 20 m land grid): now p90 912 m, max 1646, >1 km 7.4%.
   West stop to Cinder Creek NW, north pavement of Cinder Road at x -1000 (back z -670.85, yaw 0, kerb 3.85):
   p90 ~790, max ~1300, >1 km ~2.1%. (Reviewer's (-850,-430) is a junction and gives 3.8%.)
   Site facts (site2.json): road cinder_rd z -660 w14 -> kerb z -667; lots start z -671 (4 m pavement);
   no building colliders z -682..-666 at x -1045..-855; lamps x -1020/-990 (z -667.7), trees x -1010/-974
   (z -668.4); north-kerb parking spots only from x -982 east; Dustbowl junction edge x -1043 (40 m);
   drive-in gate opposite at x -966..-934; nearest place drivein_rows (-1000,-626) 44 m.
   Moving Halcyon west only 2.1 -> 1.6%: not worth it (brief names the university).
   Old saves: id 'sunreel' -> new id 'cinder' (alias in load()).
4. LOW map hidden small windows: REAL (css/fasttravel.css:266). Fix: map shrinks (vw/vh) instead of hiding.
5. LOW tip 'press E': REAL (fasttravel.js:431). Fix: tip as a getter using input.labelFor('interact').

## Steps
- [x] read code, verdicts above
- [x] 1 encounters refusal: _why after the challenges line
- [x] 2 freeze: close(how) 'trip'|'quiet' (input stays off for 'trip'); go() sets p.frozen + frozenControls; fare
      now taken in _arrive; _runTrip re-asserts p.frozen / input.enabled=false each frame and stop()s on death or
      arrest; _endTrip unfreezes, clears presses/mouse/wheel, input back on; stop() no refund any more
- [x] 3 MV.TYPES.shuttle.tip is a getter (VH.game.input.labelFor('interact'))
- [x] 4 css media query: map min(18rem,30vw) x max(7rem, min(20.5rem, 100vh-12.5rem, 40vw)); _drawMap label
      font 10px under 240 px and labels clamped by measured width; resize listener while open (_onResizeBound)
- [x] 5 STOPS 'cinder' (-1000, -670.85, yaw 0, kerb 3.85), LOOP updated, MOVED {sunreel:'cinder'} in load();
      README.md:437 stop list (one line, shared file)
- [ ] tests: headless (race refusal, walk/held keys in trip, panel 640x400, tip with pad, new stop solidity,
      day/night shots, trips to/from cinder, unlock), node --check, smoke, save-test, validate-story/dry-run
      (session 2, after the usage-limit cut: the lead committed the fixes untested in fc8874a. f1.json (run
      before the cut, on the fixed code): A1 race engaged -> E gives "Not now — you're busy", panel stays shut;
      A2 an offered (not joined) race lets the panel open, joining closes it; B real W held + F/P/M/T/R/Space/
      C/Tab/mouse while black: Jay never moves, lands exactly on the landing spot, no map/phone/car, $24 paid at
      the stop; C T.hold + pause/resume mid-trip: input stays off, lands on the spot. D (death) inconclusive:
      takeDamage isn't the player's method (it's damage()). Next: f2.mjs for the rest.)
- [x] f2.json: cinder unlock by walking (toast, prompt both ways); 8 trips to/from cinder all land on the
      landing spot, y 0.15, off road, camera 3.0-3.5 m behind in no collider, nothing within 5 m, fare = row,
      clock = minutes + ~2; controls back after (W walks, M opens map); death mid-trip (damage()): trip off,
      no fare, Jay stays, respawns fine; arrest after landing: trip off, arrest runs, released; tip E / Y / Q;
      old save with 'sunreel' -> cinder (and re-saves as cinder); 837 calls at the cinder landing (medium).
      Trip 6's +$600 was a Street Rep level-up bonus (screenshot), not the shuttle.
- [x] f3.json: panel map shown at 640x400 .. 2560x1440, every dot inside, resize while open redraws.
      FOUND: at Cinder Creek with Halcyon picked (the default pick there) the two map labels overlapped.
      FIXED in _drawMap (fasttravel.js ~809): labels drawn after the dots; when they'd collide the lower
      dot's name goes under it. f4.json: all 56 (here, pick) pairs at 1280x720 and 640x400: no overlap, none
      off the map. Shots f4_cinder_halcyon_*.png look right. Cinder stop day/night/along/road shots fine;
      old Sunreel spot clear.
- [x] solidity -1010,-678,-990,-662: 0 ghost, 0 invisible.
- [x] coverage (cov4.mjs, stop mid points, 20 m land grid): old p50 480 / p90 912 / max 1646 / >1 km 7.4%;
      new 472 / 789 / 1280 / 2.0%. Worst point: Haverly 1646 -> 1280, Gateway 1478 -> 788; the fort's far
      west edge 1029 -> 1120 (Sunreel was a bit nearer it).
- [x] crowd at landing (f5.json). FOUND: _fillStreets topped walkers up to C.targetCount, which still held
      the OLD district's density (crowd.js:764 _areaK is set in crowd.update from the focus), so Cinder ->
      Civic landed with 15 of 28 walkers, Civic -> Cinder with 20-25 in a 10-walker district. FIXED
      (fasttravel.js _fillStreets): _areaK set for the destination first (same rule as crowd.js), up to 80
      tries. Now at fade-in: downtown 28/28, Neon Strand 34/34, Cinder 10/10, Redwater 8/8.
- [x] node --check js/fasttravel.js OK; validate-story: 0 problems, 1 warning (m29 book_van, not mine).
- [x] dry-run --dlc: 47/51 on a machine at load 8-11 (2120 s); the 4 misses were wall-clock HANGs (d22 scene,
      d25 say, d27 survive, d30 camera), none near the shuttle; rerun of those 4 alone: 7/7 All clear.
- [x] save-test: all save checks passed.
- [x] smoke: 73/73 passed (975 draw calls). DONE; report sent. My files this session: js/fasttravel.js
      (_drawMap labels, _fillStreets crowd density), this note.
      dist/vicehaven.html is stale (built Nov 29 20:37, before fc8874a): left for the lead (would bundle
      TOWN-A's half-done gateway.js).
- [x] session 3 (07:05 Nov 30, after a machine reset; the workflow re-ran this step with the old "tests left"
      resume note, but everything above was done and the lead committed it in 70feaa9). Tree clean, fasttravel.js
      unchanged since f5/smoke; node --check OK again. Since my smoke, TOWN-A's gateway.js/lantern.js/town-kit.js
      and CARS' fleet.js went in (none of their plots is within 200 m of a stop). Last check: f6.mjs (race refusal,
      W held through a trip, 6 trips) on the committed tree, then the report again.
      f6.json (07:17): race engaged -> "Not now — you're busy", panel shut; real W held through Civic -> Old
      Paloma: lands 0.03 m from the landing spot; 6 trips (oldpaloma>cinder, cinder>strand, strand>redwater,
      redwater>airport, airport>sandpiper, sandpiper>civic): fare = row, clock = minutes + 2, 2.05 s, y 0.15, off
      road, camera 3.0-3.5 m behind in no collider, nothing within 5 m, 0 page errors (trip 3's +$600 is the Street
      Rep level-3 bonus, shot f6_trip3). dist (09f2695) has the fixes. Report sent again.
