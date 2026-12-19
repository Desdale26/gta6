# MP-FIX-1 report: fixes for the MP-CHECK-1 findings

All 9 findings were real, and all 9 are fixed. Scratch scripts and screenshots are in `scratchpad/MP-FIX-1/`.

## Findings
1. **High: a Wi-Fi blip sent the player to the title. Fixed.**
   - The server's flood limit is now a bucket of 80 messages that refills at 20 a second (protocol.mjs:46, room.mjs:244).
   - The client sends nothing while the socket still holds unsent data, and only the heartbeat after 1.6 s without hearing from the server (mp-net.js:316).
   - Browser, 3.5 s offline (blip.mjs): A stayed online and B showed no line. A sent 13 messages while offline (about 35 before).
   - 7 s offline: A rejoined with the same id. B showed "lost connection" then "is back".
   - In normal play A still sends 10 a second.
2. **Medium: a dropped player lost their place in a full world. Fixed.**
   - The room's full check counts places kept for dropped players (room.mjs:351), and so does the matchmaker (matchmaker.mjs:47, :67).
   - If a player does end up somewhere else, the game says so (mp-session.js:108).
   - The reviewer's t2.mjs: the newcomer went to w-2, the returning player back to w-1 with its id.
3. **Medium: the filter missed disguises. Fixed** (filter.mjs, filter-words.mjs).
   - Words with digits or stock bits round them: Coon7 → "C\*\*\*7", fagboy, xXfagXx.
   - Words split by spaces when the pieces make up the word exactly: "fu cking", "sh it", "kill your self". "this hit", "a bit chilly" and "the pen is" stay clean.
   - Look-alike letters: small capitals, IPA, Armenian, flag letters; emoji between letters.
   - Sound-alike spellings, and "kill/neck/hang yourself".
   - An apostrophe before a contraction ending now ends the word, so "who're" is no longer starred.
   - False-positive scans: 275k English words gave 8 new hits, all rude. Common word pairs gave none a player would type.
4. **Medium: mute was keyed by session id. Fixed.**
   - The server now sends a mute tag (`J[6]`, welcome rows `[7]`). It is a hash of a random key kept with the profile and the world's salt (room.mjs:58).
   - The tag stays the same after a drop or a closed tab, and means nothing in another world. A second tab in the same browser gets its own.
   - The client mutes by tag (mp-session.js:1424) and no longer forgets a mute on `L`.
5. **Low: 7+ digit numbers were starred as phone numbers. Fixed.** One run of 7 to 9 digits not starting with 0 is left alone. Phone numbers are still starred.
6. **Low: one message queued dozens of "Slow down" lines. Fixed.** The same line goes out at most once a tick (room.mjs:990).
7. **Low: the chat feed overlapped at 800x450. Fixed** (css/mp.css).
   - The feed now has a maximum height, so it stops below the notification card, and it starts at 18rem, clear of the radar.
   - Measured: feed 162–261 px, card 39–155, radar edge 230. Screenshot `feed-tip-B-800.png`, looked at.
8. **Low: the Getting Started checklist showed online. Fixed.** It is hidden online (css/mp.css:230).
9. **Low: "Player 1" and "Hitler" were accepted as names. Fixed.**
   - "Player n" look-alikes become the player's own "Player id".
   - New `nameOnly` list: Admin, Moderator, Hitler, Nazi. Badminton and Nazir pass.

## Tests
- server/test.mjs: 51/51 on the local server, 50/50 on `wrangler dev`.
- New checks in test.mjs:
  - the blip burst;
  - a flood of 120;
  - one "Slow down" for 64 lines;
  - mute tags;
  - the kept place;
  - the filter cases.
- Check 9b now resets the worlds at its start, because places kept from earlier checks split its eight players across worlds.
- mp-test: 58/58, including a new check that a mute holds through a drop. 963 draw calls with them in view against 919 without, on Medium.
- Screenshots looked at: chat-B-800, seven-cars-A-1280.
- Smoke 73/73, save-test passed, `node --check` on every file I touched.

## Edits
- server: room, matchmaker, protocol, filter, filter-words, test, README.
- js: mp-net, mp-session, mp-puppets, mp-ui, mp-profile.
- css/mp.css and tools/mp-test.mjs.
- Docs: docs/MULTIPLAYER.md, and the limits row of MP_DESIGN.md §4.4.

## Rough edges
- A mute does not survive a server restart (the world gets a new salt) or the muted player clearing their site data. In both cases it never lands on the wrong player.
- "Paki123" shows as "P\*\*\*\*23" in chat, because the 1 is read as an i.
