# RADIO-FIX report

All 16 RADIO-CHECK findings were real, and I fixed all of them. I didn't touch the old story-extras.js lines; I fixed the radio side instead.

## The findings
1. **Shaz's line in Benji's voice: fixed** (pulse:204 is now spoken by Shaz). radio-test now fails when a host introduces himself as another host.
2. **Clock and weather: fixed.** The flagged lines, and others found by the same scan ("this afternoon", "Afternoon, Harbor Point", "Evening, lads", the beach line), now have hours or weather conditions. The old lines get theirs from radio-core.js:86 `OLD`.
3. **Wrong district: fixed.** Lines now use `{district}` or a narrower list; this also caught Old Paloma, which the review missed. I added lines so no district lost its coverage: 30 of 31 have lines, all but open water.
4. **Echoes: fixed.** I rewrote six adverts and three Del lines, reopened Rex's m08 and m26 lines, and moved Del's m06 line to m07 and Vern's m13 line to m20. Del's seagull news is now a different story. radio-test's new echo check found five more (Benji idents, police-car, fair and Rex's fair lines, "A man once told me"); all are fixed.
5. **Funfair uncle: fixed** (ads:56). It's now a dad who's had four pints.
6. **Caption over the title card: fixed.** Links start 3.3 s into the next song (radio-hosts.js:43). A mid-song cut-in needs enough song left for the whole link (:830, new `Radio.timeLeft` at audio-drive.js:1916).
7. **Talking through silent cutscenes: fixed.** `_stillOk` checks `body.cutscene` (:334).
8. **Watchdog: fixed.** If the music comes back while the host is still talking, the host keeps talking over it with the music turned down (:813).
9. **Untagged sex jokes: fixed.** I tagged the four lines plus two more I found, so 35 bits are now adult. RADIO-BUILD's report said 33; the real count before was 29.
10. **Wrong facts: fixed.** The open-top car is now the Duchess, the Velvet Tide is on the Harbor Point boardwalk, and hotels replace the casinos.
11. **Grammar: fixed.** `{district}` now gives "the Neon Strand", and times come out as "twenty past twelve".
12. **Wanted level: fixed.** The line written for the most stars wins (:524).
13. **Brand names: fixed.** The lubricant is now "Wet Season" and the vape flavour "Blue Slush".
14. **Story news: fixed.**
    - Story bits play for 40 minutes of play after their job. When each job was done is kept in the story save (saveKey 'radio'); nothing is saved online.
    - Del's after-m31 line now depends on the ending.
15. **Settings: fixed.** Radio language shows Clean, greyed out, while Strong language is off (ui.js:98, :429). The help texts explain this and no longer say N is always the skip key.
16. **Sound gag: fixed.** Rex makes the noise out loud.

## Tests
- **radio-test passes.** It now checks the old lines, the `OLD` entries, echoes and self-introductions. When I put the old bugs back, the new checks caught each one.
- **Node simulation:** all checks passed. The first repeat came after 79–104 bits. Online, 11% of links were roasts and none were story lines.
- **Headless runs:**
  - The caption appeared 3,316 ms after the title card, with no overlap. I looked at the screenshots rf-link-caption_1280.png and rf-card_1280.png.
  - When the watchdog fired, the host kept talking and the music was turned down to 0.26.
  - With 4.1 s of song left there was no cut-in; with 87 s left the cut-in was the three-star line.
  - In a cutscene the host stopped.
  - With Strong language off, the setting showed Clean.
  - The record of when jobs were done survived save and load.
- **Full checks:**
  - `node --check` passes on every file I touched.
  - Smoke 73/73 (790 draw calls).
  - save-test, validate-story (0 problems) and dry-run --dlc (51/51) all pass.
  - Multiplayer test (checks 1–3, 5, 8, 13): 34/34.

## Final counts
596 bits: Rex 132, Del 121, Benji 134, Vern 128, Sable 10, adverts 71. 35 are tagged adult, so Clean plays 561. With the 37 old story lines there are 633 in all.

## Files changed
- Radio files: js/radio-hosts.js, js/data/radio-*.js, tools/radio-test.mjs.
- Outside them, two small edits: js/audio-drive.js (the `timeLeft` getter) and js/ui.js (the radio settings).

Nobody has heard the real Edge voices yet.
