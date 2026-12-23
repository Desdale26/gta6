# VOICE-CHECK report (reviewer, docs/dev/VOICES.md)

I changed no game or tool files. My notes are in docs/dev/notes/VOICE-CHECK.md. My scratch scripts are in /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/VOICE-CHECK/. They load the game's own data, voice-cast.js and dialogue.js in Node and call `_recast`, `_voiceFor`, `_prosody` and `_speak`.

## Findings
1. **Medium: the radio uses the main cast's voices, and the hosts talk during the same drives.** `groups()` (voice-cast.js:462-473) keeps each station apart from the jobs. A host can start whenever Jay is in a car with the radio on and no line is playing (radio-hosts.js `_free` :313-323), and missions never stop the radio. So in a car job, two people take turns in one voice. Pairs on Edge:
   - Rex and Augie: Guy (HAND :121, :77)
   - small print and Dex: Eric (:159, :80)
   - Vern, Ansel and Chet: Christopher
   - female adverts and Calder: Aria
   - male adverts, Prof Quill and Pruitt: Ryan
   - Benji and Rourke: Steffan
   - Shaz, Fenella and Tasha: Libby

   This is the user's "lots of people sound the same".
2. **Medium: old characters get young or adult voices.** VOICE-CAST.md says the old get the mature voices, but 15 of the 30 speakers aged 60 or over do not.
   - Lourdes (57) and Ines/Celeste (70) are hand-cast first to Rosa (:94, :150), which the builder's own table calls "young".
   - Some had a mature voice that nobody in their jobs uses:
     - Ines: Sonia
     - Clem (70): Christopher, Guy, Thomas
     - Otis (62): Christopher, Guy, Roger
     - Gus Ferreira (61): Guy, Thomas
     - Lorna (66), Mrs Whitcombe (68) and Marguerite (66): Michelle, Sonia
   - Iggy (76) and Duke (75) are hand-cast to adult voices.
   - In the pool score (:393), each step of age difference weighs 6 and each earlier use of a voice weighs 4, so a voice used twice more than the rest outweighs one step of age.
3. **Low-medium: Dispatch shares Jenny with people in jobs that raise the heat.** In d26_blue_lights, `heat: 2` (dlc-act4a.js:832) comes before June (Jenny) joins and talks through the chase (:843-866). d09_minor_fault (June) and m09_the_gate (Dot) are the same. DISPATCH is grouped only with jay, cop and oj_dispatch (GROUPS :214), and police.js:824 speaks it between lines.
4. **Low: taxi fare "First flight".** The fare says "I'm a grandad" (story-extras.js:203), but FARES has `gender: 'either'` (voice-cast.js:238), so half the time he gets a woman's voice.
5. **Low: Mac lists.** Albert (a macOS novelty voice) and the old MacinTalk voices Fred, Junior, Kathy and Ralph are in `VOICES` (:52-58) as ordinary voices, and Albert is not in `NOVELTY` (:67). On a Chrome-on-Mac list:
   - 35 speakers got these voices, including Iggy on Albert.
   - All the children got Junior.
   - Samantha went to only 4 speakers.
6. **Low: text read wrongly.**
   - "CI LUGNUT" (story-act3m22.js:155) is read as "Ci", because CI is not in `SPELL` (dialogue.js:24).
   - Through the radio's {car}, "Bastion MBT", "Kestrel RR" and "Warden AH" are read as "Mbt", "Rr" and "Ah".
7. **Low: long radio lines are not split.** 40 radio lines are over 200 characters (the longest is 292), and `_utter` (radio-hosts.js:706) speaks each as one utterance. `_chunks` exists because some voices, such as Chrome's Google fallback voices, stop after about 15 seconds.

## Checked and fine
- **The text cleaner.** I ran it on all 11,688 real lines (script, radio, old DJ lines, hold-ups) and 473 strings from the system files. No stage directions, dashes or symbols are left, and caps are read as words except item 6. "Mr", "St.", "Capt.", call signs, station numbers and ♪ all read right.
- **List order and extra voices.** 20 shuffled Edge orders, and Edge plus 10 extra voices (other-language multilingual voices, Windows 11 local natural voices, Hazel, Windows' Australian James), gave the same cast every time.
- **Short lists.** On US-only (13 voices) and GB-only (5 voices) Edge lists: everyone had a voice of their gender, the children had child voices, and the co-hosts differed.
- **Voices arriving late or changing.** In a headless browser I gave the game:
  - an empty list at boot
  - then the desktop voices
  - then Edge's list, sent twice
  - then took the natural voices away in the middle of a long line

  What happened:
  - The Settings line went from "No English voices…" to "Only basic voices found (3)…" to "Natural voices: 42 found".
  - Jay went from Mark to Andrew.
  - The second Edge list did not recast.
  - The long line finished, and the next line was on Mark.
  - There were no page errors.
- **The cast data.** Every HAND, AGES and FARES entry exists in the data, and every speaker in the script is cast.
- **tools/voice-test.mjs: 85/85** on the current tree, run alone.

## Untested
How the voices actually sound. The voice-age labels in `VOICES` are the builder's reading of Microsoft's descriptions, and finding 2 is based on those labels.
