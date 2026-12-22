# RADIO-BUILD report

Built: hosts on all three stations, 586 distinct bits (brief: 400+), talking between songs and reacting to the game.

**Hosts** (new voices in story.js:64-66): Sunset Drive has Rex Valentine by day (06-20, smug, oblivious) and Del Starr by night. Pulse has Benji Blue with Shaz, the producer who roasts him. Harbor Heat has Vern Dredger, gravel-voiced, on The Dredge: invented local conspiracies (seagulls, council, Halberd, the Wonder Wheel "antenna"), none real-world. Sable stays as the deadpan straight man, because the lore makes him the late host. Callers and advert voices are rv_* (radio-core.js).

**Lines** (js/data/radio-sunset/pulse/harbor/ads.js; format in radio-core.js): rex 131, del 117, benji 131, vern 126, sable 10, ads 71.
- Every main host has idents, plus intros and outros that name the generated song. Each also has links, weather by state and the time ("twenty past nine").
- Traffic lines cover wanted 1-4, crashes, evading, busted, wasted, rampages, run-overs, explosions, stunts, hold-ups and resprays. Vehicle lines cover class, make, type, bikes, aircraft and police cars.
- There are lines for 25 districts, Wonder Wharf, call-ins, news, competitions, horoscopes, advice, dedications and arguments.
- Story lines play only after the job is done, and never online. Online roasts use server-filtered names only.
- The 37 old story DJ lines are folded in, and main.js:342 now skips _djLink.
- 33 bits are tagged adult, and the lines hold about 62 swear words.

**Engine.**
- audio-drive.js: _askHost (:2242) runs at each song end. A segment holds the next song; release (:1916) has a 60 s watchdog. Links talk over the next intro with setTalkDuck (:1897). bleep (:1935) makes the 1 kHz bleep.
- js/radio-hosts.js is a world system: songEnd :312, _fits :412, picking :498-552.
- Big moments can make a host cut in mid-song, at most every 150 s.
- Speech uses dialogue.js's voice code and never cancels other speech. Dialogue ends a host's bit; after police dispatch the host repeats the line once. Volume is master × Music & radio.
- The caption card sits beside the speedometer (hud.js radioTalk :545, css/hud.css:2327). N skips.
- Settings → Audio: Radio hosts On/Less/Off, Radio language Uncut/Clean. Clean bleeps swears, masks them as d******* and drops adult bits.
- The heard list lasts the session, plus the last 300 in localStorage. No repeats until a context's pool is used up (Del at night: 56 links).

**Verified.**
- tools/radio-test.mjs passes and fails when I add bad lines. It checks counts, a slur list, that every swear can be bleeped, duplicates, that placeholders are known and filled, references, and length (5.6-21.9 s).
- Headless tests (fake speech, real song ends):
  - Hosts talked on all three stations.
  - Rain gave 20% weather picks; 3 stars gave 72% traffic picks and a mid-song cut-in (radio-flash_1280.png).
  - A phone call stopped the host; the dialogue kept its voice.
  - Tuning away, getting out and N all stopped the talk.
  - Off: 0 talks. On: links after 83% of songs, a segment every 3-5. Less: 32%, every 6-9.
  - Clean bleeped and masked (radio-clean_1280.png).
  - Story lines: none before m08, present after it.
- Smoke 73/73 (803 calls), save-test passed, validate-story 0 problems, dry-run --dlc 51/51. Old settings load.

**Rough or left.** I haven't heard real Edge voices: timing, bleep gaps and loudness need an ear. Pausing ends a bit. RADIO-CHECK should judge taste (I cut a Pelican=Voss spoiler from m28). Swearing could go harder.

**Outside my files:** main.js (2 lines), settings.js (3), ui.js (2 items), hud.js (radioTalk), css/hud.css (appended block), index.html (6 script tags), story.js (3 characters). No multiplayer files touched.
