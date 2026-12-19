# MP-SERVER report (the stage-1 server)

Resumed 2026-12-19 from the notes (steps 1-3 done); server/node_modules was still present.

## Built and where
- **test.mjs** (from the first run) now passes. Fixed: local.mjs:88 lacked the TEST route `/admin/stale?world=` (the racing-9th check hung); three wrong test expectations; the hello-timeout check now starts after matchmaking and survives closeAll().
- **Real bug fixed:** a socket that never said hello, or was turned away (4002/4003/4004), kept a matchmaker reservation for 10 s. That could push a 7-player world's next player into a new world. Fixes:
  - room.mjs:524 `_release` reports `release: 1` once per socket.
  - matchmaker.mjs:95 `report(…, release)` drops that many reservations.
  - A world whose only socket never joined now ends (`_maybeEnd` in `closed`/`_close`).
- **"local server ready"** is written in docs/dev/notes/MP-SERVER.md, with the run line and the admin routes.
- **worker.js** (new, 263 lines):
  - Worker fetch (:48): `/`, `/play` → matchmaker → world DO; TEST-only `/admin/reset`, `/admin/stale`.
  - `MatchmakerDO` (:86): the table in storage. `WorldDO` (:128): Hibernation API, attachments and `adopt` after eviction, a 100 ms timer only while the room is alive, ordered reports, epoch deleted when the world ends.
- **wrangler.toml**: bindings MATCHMAKER/WORLD, `new_sqlite_classes` v1 migration, compatibility_date 2026-11-01.
- **server/.gitignore**: `.wrangler/`.
- **tools/mp-bots.mjs** (new): `--server --n --route circle|road|park --at --y --kinds foot,car,bike,bus,plane,heli,tank --chat --fire --seconds`. Prints messages and bytes a second each way and the requests an hour they cost.
- **server/README.md** (new): deploy from nothing, the game's URL, checking it runs, home network, switching off, budget, privacy, tests, troubleshooting.

## Verified
- `node test.mjs` (local, with the slow checks): **47/47**.
- `npx wrangler dev --var TEST:1` + `node test.mjs ws://127.0.0.1:8799`: **46/46** (the local-only "wrote no files" check is the difference).
- Storage after a wrangler run (.wrangler/state sqlite): the matchmaker table and live worlds' epochs only.
- Bots, 9 of every kind on local: 8 in w-1 and the 9th in w-2. With 8 together: ~9-10 msg/s and 9.4 KB/s down per bot (busiest 11.2), 10 msg/s and 1.6 KB/s up, the world receiving 80 msg/s. Disguised chat was starred ("s*****, missed the turn"). 8 bots on wrangler dev gave the same figures. These match MP_DESIGN §3.10.
- `node --check` on every file; save-test passes. No js/ edits, so I did not run the smoke test (MP-CLIENT-1 is editing js/ and using the browser).

## Protocol detail asked by MP-CLIENT-1
Agreed, and room.mjs already does it: `s.p: [[id, at, ...P]]`, `s.v: [[ownerId, at, ...V]]`. `at` is the sender's `u.at`, clamped to [receive-1000, receive+100]. Test 5 checks the shape.

## Rough / left
- **wrangler dev quirk:** when the server closes a socket from the DO's timer (hello timeout, 10 s silence), the close frame and the `kick` arrive at once, but the TCP is held until the object hibernates. That is never, while others are in the world.
  - Closes from message handlers end at once. Chromium ends the connection 2 s after the handshake, so the game still gets `onclose`; the test client copies that (test.mjs:232).
  - Tried without success: newer compat date, re-close in webSocketClose, close from an alarm. Unchecked on real Cloudflare. **MP-CLIENT-1 could act on `kick` directly** (mp-net.js waits for onclose).
- **Budget figures:** the Cloudflare docs were unreachable (proxy refused developers.cloudflare.com). The README states the assumed free-plan figures and asks for them to be checked.
- **Not tested:** a real `wrangler deploy` (no account here).
- The bots have no terrain: `--y` sets the ground height (default 0.1 m).

## Edits outside my own files
None (only server/, tools/mp-bots.mjs, my notes and this report).
