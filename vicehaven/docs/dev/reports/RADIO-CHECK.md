# RADIO-CHECK report

I read all 586 bits plus the 37 old story-extras.js radio lines, which now share the same pools. I tested in three ways:
- **Headless browser:** four runs with a fake speech engine.
- **Node simulation:** the real picking code over drives of 120–150 songs, and online.
- **Multiplayer:** `mp-test --only 5,8,13` passed 34/34.

**What works:**
- Links talk over the next song with the music turned down (0.26).
- Holds always release.
- Phone calls, scenes and police dispatch stop the host or make it wait, and never cut the other speaker off.
- Off, Clean (bleep and b*******), N, changing station, getting out of the car and pausing all work.
- About 85–100 bits play before the first repeat.
- Online, roasts are about 11% of links and no story lines play.
- The story lines match the recaps.
- No slurs, and no jokes aimed at protected groups.

**Not checked:** how the real Edge voices sound.

## Medium
1. **pulse:201:** "Shaz here. Benji's gone to the toilet…" is a string under host `benji`, so Benji's voice says it and the caption reads BENJI BLUE.
2. **Lines that contradict the clock or the weather** (all seen in simulated drives):
   - Del at 21:00: "it's past midnight" (sunset:251), "It's three a.m." (story-extras:837) and "midnight-ish" (sunset:361).
   - Benji at 02:00: "SUNSHINE… It's hot!" (pulse:73) and "Thirty degrees" (pulse:74). "Thirty-four degrees" (story-extras:845) can play in a storm.
   - Harbor Heat has no day/night hours, so "tonight" plays at 13:00 (story-extras:856 and :863, harbor:82).
   - sunset:266 says "quarter past midnight in the morning".
   - sunset:368 says "Six o'clock" from 05:00.
   - sunset:178 says "it's sunny" in any weather.
3. **District lines name a different district.** In play, on Laurel Street (Downtown), Vern said "Northgate Heights. All that glass…" (harbor:132). The same happens at:
   - sunset:122, 299, 302, 303, 304, 305
   - pulse:118, 122 (in Southgate or Lantern Heights: "Vista Verde!"), 123, 124
   - harbor:131, 133
4. **The old story-extras lines repeat new ones.** radio-test doesn't check them.
   - ads:76 opens with :846 word for word ("Halberd Home Protection. Because the police can't be everywhere." / "And we can."), and both play on Pulse.
   - Adverts also echo old lines: ads:95/843, 45/851, 44/832, 75/849.
   - Del repeats her own openings: sunset:203/827 and 238/833.
   - The same story event comes up twice on one station: harbor:147 + :861 (after m13), and sunset:314 + :831 (after m06).
   - Across stations: sunset:141/848 and 144/852.
   - Three seagull-theft news items: sunset:360, pulse:175, harbor:224.
5. **ads:56:** "Fun for all the family, and for the uncle nobody invited." At a family funfair this only works as a creepy-uncle-around-kids joke. It isn't tagged adult, so it also plays in Clean. Rewrite it.

## Low
6. **Captions cover the song-title card.** Links start 0.7 s after the song (radio-hosts:333), while the title card is showing. A 5-line caption's top edge is at 541 px and the card's bottom edge at 552. At subtitle size 1.3 the caption top is at 486 and covers the title (rc-overlap-big_1280.png).
7. **Hosts keep talking through dialogue-free cutscenes.** `_stillOk` (radio-hosts:300) doesn't check `body.cutscene`. Establishing shots (missions.js:2338) have no dialogue, so the voice goes on with its caption hidden.
8. **The 60 s safety cut-off doesn't tell the host.** audio-drive:2094 releases the song, but the host stays in `hold` mode with no duck, so the music plays at full volume under the host (forced in a test). This should be rare: segments run 46 s at most in my model.
9. **Untagged sex jokes play in Clean:** sunset:72, 158 ("It's your sister"), 373, 375. The build report says 33 bits are tagged adult; radio-test counts 29.
10. **Wrong facts:**
    - sunset:81 says "open-top Vireo", but the Vireo GT is a coupe (carmodels:1616).
    - ads:62 and pulse:117 put the Velvet Tide on the Neon Strand; it is on the Harbor Point boardwalk (places:135).
    - The lines mention casinos (sunset:124, 298; pulse:117), but the game has none.
11. **Grammar after placeholders fill:**
    - `{district}` gives "near Neon Strand" and "in The Bowl"; the game's own name is "the Neon Strand" (neonstrand.js:1438).
    - Times come out as "twenty past midday" (radio-hosts:74).
12. **Police lines ignore the wanted level.** `_pickTraffic` (radio-hosts:489) scores every wanted line the same, so the 3-star cut-in used the 1-star line (harbor:102).
13. **Real brand names:** "Oasis" (ads:108) and "Blue Lagoon" (ads:91).
14. **Story news never ages and ignores the ending:**
    - "last night" lines keep playing for the rest of the game (pulse:135, harbor:149).
    - sunset:316 ("Lighter") also plays in ending A, where Voss escapes (recap-act4:43).
15. **Settings:**
    - Turning Strong language off forces Clean while the menu still shows Uncut, and the help doesn't say so (radio-hosts:284, ui.js:97, :111).
    - The help text says "N" even if the key is rebound.
16. **sunset:171:** "(a long, wet noise)" is only a stage direction, so on air there is no sound for "What was that?" to refer to.

I edited no game files.
