# MP-CLIENT-1 notes (stage 1 in the game)

Started 2026-12-10. Read COMMON.md, MP.md, MP_DESIGN.md (§0–6, §9–12; §7.5 spot ids), MP-DESIGN2 report.
No server/ yet (MP-SERVER builds it in parallel). Test against a scratch stub until docs/dev/notes/MP-SERVER.md says "local server ready".

## Plan (small steps, each leaves the game booting)
1. [ ] Read the hook sites (main.js, input.js, ui.js, vehicles.js, combat.js, crowd.js, humanoid.js, player.js, weather.js, environment.js, headless.mjs, bundle.mjs)
2. [ ] New files: js/mp-config.js, mp-net.js, mp-profile.js, mp-session.js, mp-puppets.js, mp-ui.js, css/mp.css; index.html tags
3. [ ] Hooks in existing files (MP_DESIGN §6 stage 1)
4. [ ] Stub server in scratch; first join between 2 pages
5. [ ] tools/mp-test.mjs; bundle.mjs --server
6. [ ] docs/MULTIPLAYER.md
7. [ ] Against real server/local.mjs, once against wrangler dev, bots to 8
8. [ ] Checks: node --check, smoke, save-test, validate-story, dry-run --dlc

## Done
- Run 2 (fresh start after the usage limit): re-read COMMON, MP, MP_DESIGN (§0-6, 7.5, 9-12). Reading hook sites now.

## File:line map

## Decisions

## Next
