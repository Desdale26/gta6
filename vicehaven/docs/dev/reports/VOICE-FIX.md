# VOICE-FIX report (fixer, docs/dev/VOICES.md)

I checked all 7 VOICE-CHECK findings, and all 7 are real. All 7 are fixed. I also found and fixed an eighth problem. Files changed: js/data/voice-cast.js, js/dialogue.js (voice code only), js/radio-hosts.js (`_utter` only), tools/voice-test.mjs and docs/dev/VOICE-CAST.md (the cast sheet is rewritten by `--sheet`). My notes are in docs/dev/notes/VOICE-FIX.md.

## Findings
1. **Radio voices were the main cast's (medium): fixed.** Radio voices and dispatch are now an "on air" group (voice-cast.js `AIR` :236 and `groups()`, which adds them together at :546).
   - They are cast first after Jay. All on-air voices differ from each other.
   - Nobody in the story with a real part (25 lines or more, `MINOR`) takes an on-air voice by hand (`minor`, :446).
   - Everyone else pays a cost for an on-air voice, based on how much both sides say (`cross`, :439).
   - The new radio voices: Rex is Liam, Del is Leah, Benji is Steffan, Shaz is Molly, Vern is Luke and Sable is Abeo. The adverts are Wayne and Rosa, the small print is Sam, and the callers are Prabhat, Elimu, Asilia and Imani.
   - I moved some story characters off those voices: Garza, Rourke, Guest Services staff, Kit and Duke.
   - On-air voices are now shared only with small parts. The biggest are Marcus (23 lines, on Sable's voice) and Deb (17, on Del's).
   - Edge has only 7 American voices and the main cast uses them, so the radio is a mix of accents. VOICE-CAST.md says so.
2. **Old characters had young voices (medium): fixed as far as Edge allows.**
   - The age weight in the pool score went from 6 to 20 (:457). A small "fame" cost now keeps minor parts off the main cast's voices.
   - Hand-casting now offers a mature voice first: Lourdes, Ines/Celeste, Clem, Lorna, Otis, Gus, Plum, Sami, Iggy, Dot and Duke.
   - Result: 22 of 30 speakers aged 60+ now have mature voices (was 15). Iggy is now Thomas. Nobody is on a "young" voice any more.
   - 6 are left on adult voices because every mature voice is already used in their jobs: Duke, Dot, Grace Oyelaran, Prof Quill, Voss and Hattie.
   - 2 are left on purpose: Vern, because the radio stays off the main cast, and Father Ilunga, who keeps his Kenyan accent. Lourdes is 57, not 60+; she is now Jenny (adult).
3. **Dispatch shared Jenny (finding 3): fixed.** Any job step with `heat`/`loseHeat` now counts dispatch as a speaker in that job (:506). Dispatch is Clara, and nobody in a chase job shares it. June and Dot are checked by name.
4. **Taxi fare "First flight" (low): fixed.** `FARES` now makes him male (:258). I read the other 29 fares and found no other gender mismatch.
5. **Mac voices (low): fixed.**
   - Albert is now listed as a novelty voice (:67) and is never used.
   - Fred, Junior, Kathy, Ralph and Princess, and the Eloquence voices (Eddy, Flo, Grandma, Grandpa, Reed, Rocko, Sandy, Shelley), are now marked `ROBOTIC` (:71). They are left out when at least 4 other English voices remain, including a man and a woman (:354).
   - The Mac list now uses Alex, Daniel, Karen, Moira, Rishi, Samantha, Tessa and Victoria.
   - Children on a Mac now get adult voices with the fallback pitch, not Junior.
6. **Words read wrongly (low): fixed.**
   - `SPELL` (dialogue.js:24) now has CI and the vehicle and weapon model codes: MBT, RR, LR, PDW, LMG, DMR, RPG, GL, SMG.
   - "Warden AH" is read as "Warden A.H." (:303), while a shouted "AH!" still reads as "Ah!".
   - I checked the script: the new codes appear in it only inside stage directions, which are never spoken.
7. **Long radio lines (low): fixed.** `_utter` (radio-hosts.js:709) now splits a long line into pieces with dialogue's `_chunks`. It plays the pieces one after another and calls `next()` once at the end. A dispatch interruption or the end of a radio segment still stops it as before.
8. **Extra problem: fixed.** `SAME` mapped `radio_dj` to Rex (:185), but its only line (story-act1.js:811) is Benji. It now points to Benji.

## Tests (all on the final tree)
- **voice-test.mjs: 93/93** (was 85). The new checks cover:
  - no on-air voice is shared with a real part
  - dispatch versus jobs that raise the police heat
  - radio_dj gets Benji's voice
  - speakers aged 60+ get a mature voice where one is free
  - no robotic or novelty voices on the Mac list
  - the CI/MBT/RR/Warden AH text cases
  - the First flight fare is male
  - a 319-character radio line plays as 2 pieces in one voice, with `next()` called once
- Edge, reversed and unknown-voice lists: no clashes. Shuffled lists give the same cast.
- **smoke:** 73/73.
- **save-test:** passed.
- **validate-story:** 0 problems, 1 warning that was already there.
- **dry-run --dlc:** 51/51.
- **mp-test --only 3:** 16/16.
- **radio-test:** passed.
- `node --check` passes on every file I touched.

## Cast sheet (Edge)
The full sheet is docs/dev/VOICE-CAST.md (165 speakers, with the Chrome and desktop fallbacks).
- **Main cast:** Jay Andrew, Augie Guy, Mae Ava, Noor Emma, Dex Eric, Teo Brian, Rhea Michelle, Ansel Christopher, Calder Aria, Lefty Sonia, Solace Natasha, Iggy Thomas, Horne Roger, Birdie Ana, Voss Ryan, Rourke William.
- **Firecrest:** Pip Emily, Milo Ana, Dougie Maisie, Quill Ryan, June Jenny, Toby Roger, Dess Michelle, Hob Thomas, Chet Christopher, Dash William, Fenella Libby.
- **On air:** dispatch Clara, odd-job dispatch Luna, Rex Liam, Del Leah, Benji Steffan, Shaz Molly, Vern Luke, Sable Abeo; adverts Wayne and Rosa; small print Sam; callers Prabhat, Elimu, Asilia and Imani.
- 9 hand-cast characters took an alternative voice: Blackwood, Dot, Duke, Guest Services staff, Hollis, Lourdes, Pruitt, Rourke and Voss.

## Untested by ear
How any voice sounds, and the accent picks for the radio. The voice-age labels are still the builder's reading of Microsoft's descriptions.
