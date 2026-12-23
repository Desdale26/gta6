# VOICE-FIX notes (fixer, docs/dev/VOICES.md)

## Step 0 (started)
- Read COMMON.md, VOICES.md, VOICE-CHECK report + notes. No earlier VOICE-FIX notes.
- Scratch: scratchpad/VOICE-FIX/. VOICE-CHECK harness in scratchpad/VOICE-CHECK/ (env.mjs, cast.mjs, t*.mjs) reusable.
- Next: read voice-cast.js, verify the 7 findings, fix.

## Step 1 done: all 7 findings verified (Node harness scratch VOICE-FIX/usage.mjs, old.mjs, copies of VOICE-CHECK's env/cast/lists)
- F1 real (dj_rex=augie Guy etc.); F2 real (15/30 60+ non-mature; iggy/duke/dot/lourdes/hattie/prof_quill have NO free mature voice in their jobs); F3 real (police.js:824 → dialogue.radio → _speak('DISPATCH') when !active; d26 heat:2 then June joins); F4 real (story-extras.js:203; only fare with a wrong gender, all 30 fares read); F5 real; F6 real (CI; also Heron LR, weapon codes); F7 real.
- EXTRA found: SAME radio_dj → 'dj_rex' but radio_dj's only line (story-act1.js:811) is Benji Blue on Pulse → should be dj_benji.
- Plan: AIR speakers (radio hosts+voices, DISPATCH, oj_dispatch) cast after HAND story, gate: no story speaker with 25+ lines on the voice; cross cost (lines×lines/200) both ways; age weight 6→16; prominence; HAND moves; robotic Mac voices dropped when ≥4 others; Albert novelty; fare First flight male; SPELL CI+model codes; radio _utter chunks.

## Step 2 done: code (all node --check ok; Node harness: 0 clashes on edge/edgeReversed/edgeUnknown)
- voice-cast.js: Albert → NOVELTY; ROBOTIC (Fred, Junior, Kathy, Ralph, Princess, Eloquence Eddy/Flo/Grandma/Grandpa/Reed/Rocko/Sandy/Shelley) dropped in usable() when ≥4 others incl. a man and a woman; AIR = {DISPATCH:120, oj_dispatch:40} + radio hosts/voices (groups() returns air; all air one group); jobs with heat/loseHeat add DISPATCH to the job group; cast order Jay → air (HAND order) → story HAND → pool; pick(): ctx {air, lines, heard}: hand choice refused if a real part (MINOR=25 lines) would share with air; cross cost lines×lines/200 (+60 if a real part); fame (story lines/80, cap 10); age weight 6→20; HAND: radio/dispatch block at end with low-story voices; story moves (garza, rourke, gs_staff, kit, duke, clem, lorna, ines, otis, gus, plum, sami, lourdes, dot, pruitt, blackwood, iggy); SAME radio_dj → dj_benji; FARES First flight male.
- dialogue.js: _recast passes groups.air; _voiceFor's pick passes plan as ctx; SPELL + CI, MBT, RR, LR, PDW, LMG, DMR, RPG, GL, SMG; "Warden AH" → "Warden A.H.".
- radio-hosts.js _utter: pieces via d._chunks, next piece on onend, end after last.
- Next: voice-test.mjs new checks; VOICE-CAST.md prose; run voice-test --sheet; smoke, save-test, validate-story, dry-run --dlc, mp-test --only 3.

## Step 3: voice-test.mjs extended (on-air sharing, dispatch vs heat jobs, radio_dj, 60+ mature, mac robotic, CI/MBT/RR/Warden AH, First flight, long radio line in pieces); VOICE-CAST.md prose updated (on air, old, fallbacks, fares).
- Run 1: 91/93; fixed the test's caps whitelist and the radio wait (game.advance took the bit off air). Run 2 pending (browser busy with another agent).
- Edge result: 22/30 aged 60+ mature (was 15); without: vern (air), ilunga (accent), duke, dot, hattie, oyelaran, prof_quill, voss (none free). Air shares only with parts ≤23 lines.

## Step 4 done: voice-test 93/93 (--sheet wrote VOICE-CAST.md), smoke 73/73, save-test ok, validate-story 0 problems, dry-run --dlc 51/51, mp-test --only 3 16/16, radio-test ok. Report: docs/dev/reports/VOICE-FIX.md. DONE.
