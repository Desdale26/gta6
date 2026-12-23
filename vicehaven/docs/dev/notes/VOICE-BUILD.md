# VOICE-BUILD notes

## Status
- Step 0 (Dec 23): read COMMON.md, VOICES.md, js/dialogue.js. Started.

## Map
- js/dialogue.js: FEMALE_HINTS/MALE_HINTS :22-23, _loadVoices, _voiceFor, _prosody, _speak, _clean.
- js/radio-hosts.js: _cast :166, _voiced :669, _utter :680 (uses d._prosody, d._voiceFor).
- js/main.js:1241 speaks DJ line via dialogue._speak (old radio).
- addCast callers: terminal.js:2762, carnival.js:680, airportlife.js:4085, cabin.js:1774, holdup.js:1890, encounters.js:469, missions.js:717/720, radio-hosts.js:174/182; direct cast writes: activities.js:569-570, oddjobs.js:342.

## Next
- dump cast + scene co-occurrence; write js/data/voice-cast.js; rewrite voice code.

## Findings (step 1, verified in code/data)
- Gender regexes run on the whole name: "English (Canada)" contains "ana" → Liam (male) counted female; MALE_HINTS "male" matches "Female". Confirmed.
- Pitch: data pitches 0.6-1.4 + prosody up to +0.3; rate up to 1.5 (rv_fast). Natural pool needs >=2 matches else desktop voices.
- Taxi fares: activities.js:568 gives a RANDOM gender, but fare lines describe "his knees", "a grown man", "an old woman", "(twelve...)" → wrong voices. Fix: per-fare gender table.
- Chop-shop mechanics (chopshops.js:63 'Gus','Nadia','Pete') speak but are not in the cast → never voiced.
- Story data: 132 characters (99 main + 33 DLC). Brief says "Pip is twelve": script says Pip is 19 (age: 19, banned driver); MILO is twelve. Kids <=12: birdie 8 f, kid_ola 9 f, kid_jojo 7 m, milo 12 m, dougie 11 m. Teens: pinch 14 f, wick 15 m, rosa 16 f, rafi 17 m, popcorn_kid 17 m.
- Text: no "$" in spoken lines; caps words common (ME, US, IT, AM read as letters); "Mr"(207) "Mrs" "St. Brigid" "1-ADAM-9" "x2" "♪" "·" "&" "—"(220, mostly trailing); 34 lines >220 chars.

## Step 2 done (code written, not yet run in a browser)
- NEW js/data/voice-cast.js (VOICES table, HAND cast, SAME, PEOPLE, GROUPS, FARES, TEST_LINES; info/usable/cast/pick/groups/fare). index.html: script tag before dialogue.js.
- js/dialogue.js: hint regexes gone; _loadVoices→_recast (once per changed list), _people, _voiceFor (plan + runtime pick for taxi fares, seed), voiceStatus, testVoices, _prosody(text, spec, voice) natural=pitch 1, _sayable (text for speech), _chunks (>200 chars), _speak chains chunks (token), Dialogue.voiceLine/settingsRow.
- js/radio-hosts.js _utter: _voiceFor before _prosody(spoken, spec, voice); u.lang.
- js/activities.js taxi: fare gender/age/seed from VoiceCast.FARES.
- js/ui.js: schema row {type:'custom'} after Voiced dialogue; _settingRow returns item.build().
- scratch: /tmp/.../scratchpad/VOICE-BUILD/{lists.mjs,try.mjs,hand.mjs}: Edge list casts with 0 clashes, no gender mismatches.
## Next
- tools/voice-test.mjs (browser, mocked speechSynthesis), docs/dev/VOICE-CAST.md, then full checks.

## Step 3 done: tools/voice-test.mjs 85/85 (Edge, reversed, +unknown, short, Chrome, desktop, mac, none + in-play); VOICE-CAST.md written (--sheet).
- Text cleaner capitalises shouted words (I'M DRIVING → I'm Driving), AM/PM before caps.
## Next: review cast sheet by eye (ages/accents), then smoke, save-test, validate-story, dry-run --dlc, mp-test --only 3.
- Step 4: ages (AGES) + DLC old men/hosts recast; voice-test 85/85 again, VOICE-CAST.md regenerated. Next: full checks.
- smoke all passed; validate-story 0 problems; dry-run 51/51; save-test ok. Next: mp-test --only 3.
- mp-test --only 3: 16/16 passed (57 s), no page errors. Next: report.
- voice-test rerun 85/85 on final tree; report written to docs/dev/reports/VOICE-BUILD.md. DONE.
