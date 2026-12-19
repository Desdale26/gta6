# MP-SERVER notes (the server: vicehaven/server/ and tools/mp-bots.mjs)

Started 2026-12-10 (fresh start; the first run wrote nothing). Read COMMON.md, MP.md, MP_DESIGN.md
(§0-4, §5.1-5.2, §5.6, §5.8-5.13, §7.1-7.7, §10.1-10.2, §11, §12).

## Plan (each step leaves the server runnable)
1. [x] package.json + npm install (ws, wrangler 4) in server/
2. [x] protocol.mjs, filter-words.mjs, filter.mjs (+ unit tests)
3. [x] room.mjs (WorldRoom), matchmaker.mjs
4. [x] local.mjs (Node adapter) + test.mjs protocol tests → write "local server ready"
5. [x] worker.js + wrangler.toml; test.mjs against `npx wrangler dev`
6. [x] tools/mp-bots.mjs
7. [x] server/README.md (deploy from nothing, budget, privacy, switching off)

## Next
Stage 1 server done (all 7 steps). Later: stage 2/3 seams in room.mjs (`ownershipPass`, events
'owner'/'victim'/'server' routes), filled by MP-STREETS / MP-TROUBLE.

## Progress log
- Step 1 done: package.json; `npm install` gave ws 8.23.2, wrangler 4.172.1 (workerd-linux-64 present).
  node_modules is git-ignored by the repo root .gitignore.
- Step 2 done: protocol.mjs (constants, ranges, event table), filter-words.mjs (patterns with masked
  middles), filter.mjs (normalise, personal details, folded swear matching, cleanName, dedupeName).
- Step 3 done: room.mjs (WorldRoom), matchmaker.mjs. local.mjs written; a first join works (two
  clients, P relay, chat filtered). Next: test.mjs, then "local server ready".
- 2026-12-19 resumed (new machine; server/node_modules was still present: ws, wrangler 4.172.1).
  Step 4 done: test.mjs existed from the first run. Fixed: local.mjs had no TEST route
  `/admin/stale?world=` (the racing-9th check hung); three test expectations were wrong (dedupe case,
  "Big B******s Bob", a rename to your own name in other case → "SAM", not "SAM 4").
  `node test.mjs` (local): filters 8/8 + protocol all PASS.

**local server ready** — `cd vicehaven/server && npm install && TEST=1 node local.mjs` (PORT, default
8787; HOST; QUIET=1; DEBUG=1). `node test.mjs` starts its own on a free port. Admin (TEST=1 only):
GET /admin/reset, GET /admin/stale?world=w-1, and messages {t:'admin', op:'weather', s} / 'drop' /
'age' / 'restart'.

## Decisions
- MP-CLIENT-1's per-record capture times: agreed and already what room.mjs sends:
  `s.p: [[id, at, ...P]]`, `s.v: [[ownerId, at, ...V]]` (at = the sender's u.at clamped to
  [receive-1000, receive+100]); test 5 checks the shape.
- A rename to your own name in another case is allowed (your old name is not "taken").
- Full local run (with the slow checks): 47/47. Fixed on the way: a socket that never says hello (or
  is turned away 4003/4002/4004) now releases its matchmaker reservation at once (room.mjs `_release`,
  matchmaker `report(…, release)`), and a world whose only socket never joined ends (`_maybeEnd`).
  test.mjs: the 5 s hello-timeout check starts after matchmaking and isn't closed by closeAll().
- Step 5 in progress: worker.js (fetch, MatchmakerDO, WorldDO with the Hibernation API, epoch in
  storage, reports chained in order), wrangler.toml (sqlite classes), server/.gitignore (.wrangler/).
- Step 5 done: `npx wrangler dev --var TEST:1 --port 8799 --ip 127.0.0.1` then
  `node test.mjs ws://127.0.0.1:8799` → 46/46 (local: 47/47, the extra one is "wrote no files").
  compatibility_date 2026-11-01 (workerd 1.20261207.1 in wrangler 4.172.1). Storage after a run:
  the matchmaker's `state` only; each world's `epoch` is deleted when the world ends.
  Quirk found: in wrangler dev a close made from the DO's timer (hello timeout, silence) sends the
  close frame at once but the TCP isn't ended until the object hibernates (~10 s, never while others
  are in the world); a close made from a message handler ends at once. A browser ends it itself 2 s
  after the closing handshake (Chromium), and the `kick` message always comes first, so the test
  client does the same (terminate 1.5 s after a kick, with the kick's code). Tried and dropped: a
  newer compat date, closing again in webSocketClose, closing from an alarm.
  test.mjs check 12 on wrangler: storage inspected by hand (.wrangler/state/v3/do/*.sqlite).
- Step 6 done: tools/mp-bots.mjs (ws loaded from server/node_modules). Verified: 9 bots of every kind
  on local → 8 in w-1, the 9th in w-2; ~9 msg/s and ~9.4 KB/s down per bot with 8 together
  (busiest 11.2 KB/s), 10 msg/s 1.6 KB/s up; chat disguises starred ("s*****, missed the turn").
  8 bots on wrangler dev: same figures.
- Next: step 7 server/README.md.
- Step 7 done: server/README.md (deploy from nothing, home network, switching off, the free-plan
  budget with assumed figures (docs unreachable: developers.cloudflare.com refused by the proxy) and
  the bots' measured rates, how it works, privacy, tests, files, troubleshooting).
- Final: node --check all; `node test.mjs` 47/47 local; wrangler dev 46/46; save-test passes.
  No js/ edits. Report: docs/dev/reports/MP-SERVER.md.
