# MP-FIX-1 notes

Fixing the 9 MP-CHECK-1 findings (docs/dev/reports/MP-CHECK-1.md). Scratch: /tmp/claude-0/-home-user-gta6/9bcb68eb-1637-55e3-92e8-f3d2455ce777/scratchpad/MP-FIX-1/

## Next
#7 css, #8 checklist, then tests: test.mjs local + wrangler dev, mp-test, smoke, save-test, docs (server/README.md, docs/MULTIPLAYER.md, MP_DESIGN line 419).

## Plan
1 high blip kick: server token-bucket flood limit (burst after silence ok); client sends heartbeat-rate only while server is silent and skips while ws.bufferedAmount>0.
2 held place: room full check counts held places; matchmaker _taken counts hold (minus one for a hinted rejoin); client says when it lands in a different world.
3 filter: digits/affixes on whole words, spaced pieces, small caps/IPA/Armenian/regional-indicator look-alikes, emoji as joiners, sound-alikes, "kill yourself".
4 mute: server gives each player a per-device tag (hash of a random profile key); client mutes by tag.
5-9 lows: phone rule, one Slow down per tick, css at 800x450, no checklist online, Player N / Hitler names.

## Done
- #1 server: protocol.mjs LIMITS floodRate 20/floodBurst 80 replace rateHard; room.mjs message() token bucket (conn.flood). client: mp-net.js QUIET_MS 1600, _tick skips while ws.bufferedAmount>0, heartbeat only while server quiet. test.mjs §7: 50 at once after 3.5 s silence stays; 120 at once → 4001.
- #2 room.mjs _hello full check counts _holding (minus the returning player's own place); matchmaker _taken adds w.hold, hinted rejoin discounts one. mp-session _onWelcome says when the world changed.
- #4 room.mjs muteTag(salt,key) (salt per room, kept in attachments); hello.key from VH.MPProfile.key() (localStorage vicehaven.mp.key.v1); J gets tag at [6], welcome rows at [7]; second tab with same key gets a derived tag. client: puppets r.muteTag, session _muteKey/isMuted/toggleMute, mutes not dropped on L; mp-ui uses toggleMute; mp-test uses toggleMute.
- #6 room.mjs _say: one copy of a line per tick.
- #3/#5/#9 filter.mjs + filter-words.mjs: affixes (digits, x, boy…) on wholeWord with capture groups, pieces rule (2-3 space-separated tokens, cleanPieces exceptions), CONFUSABLE small caps/IPA/Armenian, regional/squared letters, emoji as joiners, contractions end a word (who're), sound-alikes, self-harm phrases, nameOnly (admin, moderator, hitler, nazi), Player N names → fallback, bare 7-9 digit numbers not starting 0 are not phones. starSpans counts a surrogate pair as one. Unit tests added (test.mjs). FP scan: scratch fp.mjs (275k words: 8 new hits, all rude), pairs.mjs (common-word pairs: none plausible left).
- #7 css/mp.css: feed max-height under the notify card + flex-end clip, short-window feed/chatbox left 18rem. #8 css/mp.css body.mp-online .hud-hints hidden.
- test.mjs: local 50/50 (before 9b reset fix: 48+new all pass), wrangler dev 50/50 (9b needed /admin/reset at its start: earlier checks' kept places split the eight).
- docs: server/README.md protection list, docs/MULTIPLAYER.md connection trouble, MP_DESIGN.md §4.4 limits row.
Next: browser blip test (scratch blip.mjs from MP-CHECK-1 b4), mp-test, smoke, save-test.
- Browser (scratch blip.mjs, blib from MP-CHECK-1): 3.5 s offline → A stays online, no close, B no line, 13 sent while offline (was ~35, kicked). 7 s → A rejoins same id/world, B "Alice lost connection"/"Alice is back". rate.mjs: 10 up msgs/s in normal play. feed.mjs: 800x450 feed 162-261 px under the tip card (39-155), right of radar (230). Reviewer t2.mjs: newcomer → w-2, rejoiner w-1 same id.
- mp-test 58/58 (new check 11: A's mute of B holds through B's drop).
- smoke 73/73, save-test pass, test.mjs local 51/51 (after 9b reset), wrangler 50/50. Report written: docs/dev/reports/MP-FIX-1.md. DONE.
