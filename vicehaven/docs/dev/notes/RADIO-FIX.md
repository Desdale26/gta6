# RADIO-FIX notes (fixer)

## Status
- Step 0 DONE (Dec 22): read COMMON.md, RADIO.md, RADIO-BUILD + RADIO-CHECK notes/report, all radio data,
  radio-hosts.js, story-extras.js A.radio (825-868), Radio hooks in audio-drive.js. Verified findings (below).
- Step 1 DONE: radio-core.js SPOKEN (district names said mid-sentence) + OLD (conditions/news for old
  story-extras lines); radio-hosts.js: allBits() (fold, exported), TALK_IN 3.3, NEWS_LIFE 2400, news record on
  mission:pass + serialize/load/reset (saveKey 'radio'), cutscene in _stillOk, spokenTime "twenty past
  twelve", _pickTraffic prefers most stars, update(): hold->over when radio stopped holding, flash only if
  r.timeLeft > est*1.25+2. audio-drive.js Radio: get timeLeft (after get holding). node --check OK.
- Step 2 DONE: data rewrites (sunset 39 edits, pulse 14, harbor 11, ads 10). See report for the list.
- Step 3 DONE: ui.js audio.radioLanguage `forced` (Clean shown + disabled while strongLanguage off; generic
  hook in _refreshSettingsValues select branch), help texts (skip key rebindable, Strong language -> Clean).
- Step 4 DONE: radio-test.mjs: loads story-extras A.radio (regex + vm), Hosts.allBits; checks OLD entries
  match one line, old lines banned/swears, 7-word echo across all bits, same 5-word opening per station
  (idents exempt), self-introduction as another host, hours sanity. Mutation-tested (Shaz line as string,
  old Halberd ad, bad OLD key: all caught). Added district lines: Rex oldpaloma, Del palomacove + sandpiper,
  Vern palomafield + meridianwest, Benji harborpoint/southgate/lantern. Tagged sunset "making noises" adult.
  596 bits (35 adult), +37 old = 633; radio-test passes. Scratch check.mjs (Node sim): ALL OK.
- Step 5 (headless) DONE: scratch f1.mjs: A link caption 3.3 s after card, 0 overlap samples; B watchdog
  -> mode over, talkDuck 1, duck 0.26; C1 4.1 s left: no flash, C2 87 s left: flash = Vern 3-star helicopter
  line; D cutscene: host stops, speech cancelled, no start during; E Settings forced Clean (disabled) + help;
  F news saved/loaded, old save {}. f2.mjs shots rf-link-caption_1280.png, rf-card_1280.png (looked: no overlap).
  serialize() returns undefined online (mp-session saveProfile: no new key in the online profile).
- Step 6 DONE: smoke 73/73 (790 calls), save-test all passed, validate-story 0 problems (1 old warning),
  dry-run --dlc 51/51, mp-test --only 5,8,13 34/34 (scratch RADIO-FIX/mp-test.log), online sim 11% roasts,
  0 story, serialize undefined online. Report: docs/dev/reports/RADIO-FIX.md. FIX FINISHED.

## Verification (all 16 real; extras found)
- #1 pulse:201 plain string under benji: real.
- #2 time/weather: real. Scan (scratch RADIO-FIX/scan.cjs) also found: sunset:64 "this afternoon" (Rex 06-20),
  :88 "late for work", :123 "Afternoon, Harbor Point", :196 "in daylight" (Rex till 20, sunset 18:00),
  :231 "home by midnight. Honey, no" (Del from 20:00), :283 "midnight respray"; harbor:28/:38/:119 "Evening",
  :114 "Not tonight"; pulse:52 "this morning", Sandpiper beach line at night/rain; old 828 moon in rain.
  Day = environment.js:309 sunrise 06 / sunset 18; clock 1 game hour per real minute (environment.js:461).
- #3 districts: real, plus sunset:132 (oldpaloma -> "Hello, Paloma Heights"). Fix: {district} where the line
  fits every listed district, else narrow the list + new lines (Rex/Del/Benji/Vern) for districts that lose cover.
- #4 old-line echoes: real; 7-gram scan (scratch ngram.cjs 7) also: pulse:19/:22 Benji idents, sunset:288 vs
  harbor:119 police car, pulse:129 vs harbor:143 fair, sunset:136 Rex fair vs ads:56, old Kleen Karma vs ad.
- #5 ads:56: real. #6-#8: real (code read). #9: real (+ sunset:178 shower horoscope). #10: real (Duchess =
  open car carmodels.js:2173; Velvet Tide places.js:135 harborpoint; Wonder Wharf IS on the Neon Strand).
- #11-#16 real. Endings: missions.flags ending_a/b/c (story-act4m31.js:1117); B = Voss arrested, Phase Two never
  held -> only B is "lighter". missions.completed[id] = true only (missions.js:3015): news age needs own record.

## Design decisions
- Old story-extras lines: never edited (story file); radio-core.js R.old = [[text start, {when, news}]] applied
  by RadioHosts.fold() (used by _build and radio-test). New ads/bits rewritten instead where they echo.
- Story news ages: radio-hosts.js records playTime at mission:pass (world-system saveKey 'radio', serialize
  {news}); a news bit plays for NEWS_LIFE (40 min play ~ 1.7 game days) after its job; jobs passed before
  this version = old news. New story bits are news by default; old ones only where R.old says news.
- Caption vs title card: 'over' links start 3.1 s into the next song (card animation 3.2 s, hud.css:1262);
  mid-song flash only if the song has time left for the whole bit (Radio.timeLeft, new getter).
- Cutscene: _stillOk checks body.cutscene. Watchdog: update() turns a released 'hold' bit into 'over' + duck.
