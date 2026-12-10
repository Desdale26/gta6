# MP-SERVER notes (the server: vicehaven/server/ and tools/mp-bots.mjs)

Started 2026-12-10 (fresh start; the first run wrote nothing). Read COMMON.md, MP.md, MP_DESIGN.md
(§0-4, §5.1-5.2, §5.6, §5.8-5.13, §7.1-7.7, §10.1-10.2, §11, §12).

## Plan (each step leaves the server runnable)
1. [ ] package.json + npm install (ws, wrangler 4) in server/
2. [ ] protocol.mjs, filter-words.mjs, filter.mjs (+ unit tests)
3. [ ] room.mjs (WorldRoom), matchmaker.mjs
4. [ ] local.mjs (Node adapter) + test.mjs protocol tests → write "local server ready"
5. [ ] worker.js + wrangler.toml; test.mjs against `npx wrangler dev`
6. [ ] tools/mp-bots.mjs
7. [ ] server/README.md (deploy from nothing, budget, privacy, switching off)

## Done

## Decisions

## Next
Step 1.

## Progress log
- Step 1 done: package.json; `npm install` gave ws 8.23.2, wrangler 4.172.1 (workerd-linux-64 present).
  node_modules is git-ignored by the repo root .gitignore.
- Step 2 done: protocol.mjs (constants, ranges, event table), filter-words.mjs (patterns with masked
  middles), filter.mjs (normalise, personal details, folded swear matching, cleanName, dedupeName).
- Step 3 done: room.mjs (WorldRoom), matchmaker.mjs. local.mjs written; a first join works (two
  clients, P relay, chat filtered). Next: test.mjs, then "local server ready".
