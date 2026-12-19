# MP-CHECK-1 report: play-test of stage 1

My scripts are in `scratchpad/MP-CHECK-1/`: protocol bots (`lib`, `t1`–`t3`) against `server/local.mjs` with TEST=1, two browser pages driven with real keys (`blib`, `b1`–`b5`), and direct tests of `filter.mjs` (`filt`, `f2`, `f3`).

## High
**1. A Wi-Fi blip of 3–4 s throws the player out to the title (b4).**
- What I did: A held W and went offline for 3.5 s.
- Why: Chromium buffers the ticks and sends about 35 at once. room.mjs:230 counts more than 40 a second and kicks with 4001. mp-net.js:162 treats 4001 as final.
- A saw: the title with "Disconnected: too many messages." (`b4-after-blip-A.png`).
- B saw: "Alice was disconnected".
- A 7 s drop (b3) also told B "was disconnected" rather than "lost connection".
- Possible fix: skip sends while `ws.bufferedAmount > 0`, and/or let the server accept a burst after silence.

## Medium
**2. A dropped player loses their place in a full world (t2).**
- Why: room.mjs:327 counts only connected players, and matchmaker.mjs:46 `_taken` ignores `hold`.
- With 8 in the world and one dropped, a newcomer took the held place.
- The rejoiner (with its token and `?world=`) got 4003 and was put into a new world, w-4, as id 1, alone.
- The client only says "Back online".
- With no newcomer, rejoining works (t2b).

**3. The filter misses common disguises, in names and chat.**
- Whole-word entries with digits or joined words pass: Paki123, Fag123, Coon7, Spic1, Dick99, Rapist1, fagboy, xXfagXx.
- Spaces inside a word pass: "fu cking", "sh it", "puss y". In play, "fu cking" and "sh it" showed unstarred on B (`b2-chat-B.png`).
- Look-alike and sound-alike spellings pass: "ꜰᴜᴄᴋ", "sʜɪᴛ", "ƒuck", kunt, biatch, nibba, niga, shyt.
- "kill yourself" passes, though "kys" is starred.

**4. Mute is keyed by session id (found by reading the code).**
- mp-session.js:1002 clears a mute on every `L`. A troll who rejoins, or a player whose Wi-Fi drops, comes back unmuted.
- mp-session.js:131 keeps the mute list across a welcome into a new world. After a server restart, ids are reassigned, so the mute lands on another player.

## Low
5. Any run of 7 or more digits is starred ("scored 1234567 points").
6. One `u` holding 64 chat events relays 3 lines and queues about 61 "Slow down" lines to the sender. Only a modified client can do this.
7. At 800x450 the welcome tip box overlaps the chat feed, and feed lines are drawn over the radar (`b2-chat-B`, `b1-after-close`).
8. The "Getting started" tutorial checklist shows online (`b5-seven-A-1280`).
9. "Player 1" (the server's fallback name pattern) and "Hitler" are accepted as names.

## Checked and fine
- 9 players joining at once: 8 went into w-1 and the 9th into w-2.
- Duplicate names were numbered, including look-alike letters ("Аlice" became "Alice 2").
- Chat rate (20 lines gave 3), repeats blocked, links, email addresses and phone numbers starred, RLO stripped, rename once every 30 s.
- Broken and oversized messages got strikes. A flood got 4001, and silence a 10.0 s timeout.
- A late joiner saw the driver in the right car, with no duplicate.
- Closing a tab gave "left".
- Behind the pause menu, the world kept moving.
- After a 7 s drop the player rejoined with the same id.
- After a server restart both pages were in one new world within 3.5 s.
- Cost: on Medium at 1280x720 with 7 others in view, 857 draw calls (819 base). Each client received about 10 messages and 8 KB a second.
- Single player: smoke 73/73, save-test passed.

I edited only my notes and this report.
