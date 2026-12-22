# RADIO-CHECK notes (reviewer, read-only)

## Status
- Step 0 DONE: read COMMON.md, RADIO.md, RADIO-BUILD report+notes.
- Step 1 DONE: read every line of radio-sunset/pulse/harbor/ads.js; radio-hosts.js in full; audio-drive.js diff;
  main/settings/ui/hud/story diffs. radio-test passes (586 bits, 29 adult - report says 33).
- Step 2 DONE: lore checks (districts list, car list, story recaps m06..m31): story bits all match recaps.
- Next: headless long drives per station (timing, ducking, overlap with phone/missions, captions, Off/Less, Clean), mp check.

## Candidate findings (file:line)
- pulse:201 "Shaz here. Benji's gone to the toilet" is a string under host benji -> spoken in Benji's voice, caption Benji.
- sunset:251 Del "it's past midnight, honey" has no hours gate (Del on 20-06).
- pulse:73 / :74 Benji "SUNSHINE ... It's hot" / "Thirty degrees" weather clear with no day gate; Benji is on 24h.
- sunset:81 "open-top Vireo": Vireo GT is a coupe (carmodels.js:1616); the convertible is the Duchess (2173).
- district lines naming another district: sunset:122 (palmcrescent->"Crestline"), :299 (palomaheights->Crestline),
  :302 (downtown->"Northgate Heights"), :303 (sandpiper->"Harbor Point"), :305 (meridianwest->"Ironside");
  pulse:118 (harborpoint->"Sandpiper Beach"), :122 (southgate/lantern->"Vista Verde"), :123 (meridianwest->"Ironside"),
  :124 (palomaheights/palmcrescent->"Crestline"); harbor:131, :132, :133 (meridianwest->"Fort Breakwater").
- {district} fills "Neon Strand"/"The Bowl" -> "near Neon Strand", "in The Bowl"; fallback district = "Vicehaven Bay"
  (citygen.js districtAt returns last list entry).
- sunset:266 hours [0,5] "It's {time} in the morning" -> "quarter past midnight in the morning".
- report says 33 adult bits; radio-test says 29.
- ads:56 "uncle nobody invited" at a family funfair (taste, minors-adjacent insinuation) - low.
- ads:108 "Oasis" lubricant: Oasis is a real UK drinks brand / fashion chain - low.
- sunset:178 Rex horoscope "couldn't be bothered, it's sunny" no weather gate.
- harbor:59 "Voss Meridian's building a tower called the Crown" - Crown already built (story-act1 parade, m18).

## Map
- radio-hosts.js: songEnd 312, _context 348, _fits 412, _candidates 443, _pickKind 456, _pickTraffic 480, _pickLink 498,
  _pickSegment 516, _air 554, _utter 645, _caption 707, _end 734, update 770 (flash).
- audio-drive.js Radio: setTalkDuck/_duckLevel (0.26 gain), release, bleep, _askHost, HOLD_MAX 60.
- districts: citygen.js:63 districtAt (fallback last = bay "Vicehaven Bay"); main.js:384 district/road every 4 frames.

## Step 3 DONE (browser runs, scratch RADIO-CHECK/b1-b3.mjs, fake speech from RADIO-BUILD common.mjs)
- b1: 30 song ends over 3 stations day/night: links 'over' start ~3.2 s after _testEnd(2.2), duck 0.26 then 1;
  holds release; captions name = speaker for all lines seen. Vern said "Northgate Heights." while player in Downtown
  (Laurel Street) -> district mismatch confirmed in play.
- b2: phone during hold: host stops, hold released, call voice not cancelled; song end during call: silent; scene:
  host cancelled; dispatch: host repeats once; N, station change, exit car stop; Off: 0; Clean caption b******* + bleep.
- b3: caption vs now-playing card: 5-line caption top 541 vs card bottom 552 (default size), 486 at subtitle 1.3:
  covers the song title (shot rc-overlap-big_1280.png). Watchdog: forced hold.max -> song released while host still
  talking, cur.mode 'hold', talkDuck 0, duck gain 1 (music full under host). Wanted 3: dispatch first, host waits.
- Node sim (sim.mjs/drive.mjs): first repeat after ~85-100 bits; Del 21:00 got "past midnight" + old "It's three a.m.";
  Benji 02:00 got SUNSHINE/Thirty degrees/old "thirty-four degrees"; Sable 13:00 "tonight" lines (old + harbor:82).
- Old story-extras lines (37) folded in: duplicates with new ads (Halberd ad = old Benji line verbatim, Glo-Gum,
  Captain Crabby's napkins mandatory, Starlite "since before you were born"), same story beats twice on one station
  (Harbor m13 evidence box: old Sable + Vern; Del m06 race twice).
- Next: mp-test --only 5,8,13; then write report.

## Step 4 DONE
- mp-test --only 5,8,13: 34/34 PASS (log scratch RADIO-CHECK/mp-test.log). Online sim: mp ~11% of links, story 0.
- b4: establishing shot (body.cutscene, no dialogue): host keeps speaking, caption hidden. Pause ends the bit.
- seglen.mjs: modelled real segment length max ~46 s (<60 s hold) -> watchdog overrun rare (low).
- Extra facts: Velvet Tide is Harbor Point boardwalk (places.js:135); no casinos in js/; Neon Strand builder name
  'the Neon Strand' (neonstrand.js:1438); post-m31 endings recap-act4.js:43.
- Report written: docs/dev/reports/RADIO-CHECK.md (16 findings: 5 medium, 11 low). CHECK FINISHED.
