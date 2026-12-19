# MP-CHECK-1 notes (play-test of stage 1; read-only reviewer)
## Run 1 (2026-12-19)
- Read COMMON.md, MP.md, reports MP-SERVER, MP-CLIENT-1. Scratch: scratchpad/MP-CHECK-1/.
- Step 1 done: filter fuzz (scratch filt.mjs, f2.mjs, importing server/filter.mjs). Findings:
  * whole-word slurs/swears + digits or compounds pass in names AND chat: Paki123, Fag123, Coon7, Spic1, Dick99, Rapist1, fagboy, xXfagXx.
  * split inside a word passes: "fu ck you", "fu cking", "sh it", "f u ck", "puss y" (all-spaced works).
  * phonetic disguises pass: kunt, biatch, fck, shyt, nibba, niga, dik; "kill yourself"/"kill urself" pass though "kys" is starred.
  * false positive: "i scored 1234567 points" -> starred (phone rule on any 7+ digit run).
  * names: "Player 1" can be taken (spoofs fallback names); "Hitler" allowed (low).
- Step 2: protocol harness scratch/lib.mjs (Bot), server: TEST=1 QUIET=1 PORT=8899 HOST=127.0.0.1 node server/local.mjs (bg).
  * t1: 9 at once -> 8 in w-1 + 1 in w-2 OK; names Sam/Sam 2/sam 3/SAM 4/Ｓａｍ->Sam 5 OK; chat flood 20 lines -> 3 relayed OK;
    one u with 64 'c' -> 3 relayed, but A gets ~61 "Slow down" S lines in one tick (check client shows them all?).
  * t2 FINDING: 8 in world, one drops (terminate), newcomer joins -> takes the held place (room full check counts players only,
    room.mjs:~333; matchmaker _taken ignores hold, matchmaker.mjs:46); rejoiner with token+?world -> 4003 -> new world, new id.
    t2b: without newcomer, rejoin keeps id 4 in same world (OK).
- t3: garbage/oversize -> strikes, no kick at 7; flood 50 u -> 4001 + L kicked; silence -> 4000 at 10.0 s. All OK.
- Step 3 browser b1.mjs (blib.mjs helpers; boot 2 pages ~37 s): A gets in nearest parked torrent (needs ~1.5 s step before F),
  drives; B joins late: sees Alice mode 5 in nid 65537 puppet, no duplicate at spot. OK. A tab closed mid-drive: B feed "Alice left",
  car stays (claimKeep 30 s). shots/b1-*.png looked at: tag OK; at 800x450 feed line "Alice left" sits over the radar (low).
- b2.mjs (A,B + 6 mp-bots --chat): in real play "fu cking", "sh it" reached B unstarred (shot b2-chat-B). Pause on B: Alice keeps moving OK.
  Standing still: 2 up msg/s; down 10 msg/s 7.8 KB/s with 7 others. CAUTION test artifact: keys typed while frozen go to game bindings
  (T press needs a frame before typing). At 800x450 the intro tip box overlaps the chat feed (low).
- next: b3 drop/reconnect (ctx.setOffline) mid-drive + server restart; cost at Medium with 7 in view; smoke/save-test.
- b3: setOffline 7 s mid-drive -> A 'lost' at ~6.5 s, reconnects same id; B saw car frozen then ~37 m jump; B feed "Alice was disconnected"
  (=kicked: buffered burst). Server kill+restart: both pages reconnect into one new world w-1 in ~3.5 s, car renetworked 65538. OK.
- b4 HIGH FINDING: setOffline 3.5 s (under client 5 s silence) -> buffered ~35-40 u flushed at once -> server room.mjs:230 (>40 in 1 s)
  kicks 4001 -> mp-net _closed (flood not retried) -> quit to title "Disconnected: too many messages." (shot b4-after-blip-A.png). B: "Alice was disconnected".
- b5 cost: A 1280x720 Medium, 6 bot cars + B ahead: 857 calls (base 819), 5 cars + 5 players in frustum; frame 11.0 vs 10.6 ms. OK.
  shot b5-seven-A-1280: Getting Started checklist shows online (low).
- f3: RLO stripped OK; small caps "ꜰᴜᴄᴋ"/"sʜɪᴛ", "ƒuck", Armenian "fսck", emoji between letters pass (add to filter finding).
- next: smoke (bg), save-test; then report.
- Mute by id (code): mp-session.js:1002 deletes mute on every L; :131 keeps the set across a rewelcome into a new world (ids reassigned).
- Regression: smoke 73/73 (806 calls), save-test all passed. Server on 8899 stopped; no browser left. Lead committed 7d30575 meanwhile.
- FINISHED: report written to docs/dev/reports/MP-CHECK-1.md.
