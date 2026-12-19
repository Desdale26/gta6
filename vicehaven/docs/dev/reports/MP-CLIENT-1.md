# MP-CLIENT-1 report: stage 1 in the game (resumed run, 2026-12-19)

**Hooks against the speed pass: they fit, no edits needed.** Remote players are rig-only Humanoids outside the scene. They are drawn by their own instanced `Crowd.Renderer` on `game.scene`, and `_pose` updates their matrices itself. Guns and canopies use hand-set matrices. Nothing of ours is under the frozen `world.root`, and `_cullView` only hides chunk groups. Puppet vehicles are ordinary `Vehicle`s. `VehPuppet.fixed` (mp-puppets.js:251) copies `prevPos` and sets `sleeping=false` every step, so `_atRest()` never skips them. The far LOD and the haze hide run on them like any car. `_collidePairs` and `findEnterable` keep both the speed pass's rejects and the puppet skips.

**What I built or fixed this run**
- `tools/bundle.mjs --server ws(s)://…`: checks the address, then writes it over `VH.MP_SERVER_URL = '';`. It fails loudly if that line is missing.
- `tools/mp-test.mjs` (new) covers checks 1–14 of MP_DESIGN §10.3. It starts `server/local.mjs` with TEST=1 and opens one browser with two contexts (A 1280x720, B 800x450, Low). It presses real keys, types the chat, uses protocol bots for the overflow check and `tools/mp-bots.mjs` for the cost check. Options: `--only`, `--server URL [--admin]` (for wrangler dev), `--file`, and `MP_DEBUG=1`.
- `docs/MULTIPLAYER.md` (new): files, the inert rule, a session start to finish, a summary of the wire format, puppets and the speed pass, clock, weather and the pause rule, death, cars and the profile, connection codes, the hooks, testing, and the places stages 2 and 3 plug in.
- Bugs found by the test and fixed:
  - `mp-session.js` `_spawnSpot`: two joiners stood inside each other. Players are now spread along the kerb by id.
  - `mp-session.js` `_ownedTick`: it removed more than 2 of our cars a second, so the server dropped the extra `vg` events (its limit is 2 a second, burst 3). It now removes at most 2 a second.
  - `mp-session.js` `_rewelcome`: after a server restart (a new world or a new id), the old world's puppet cars are removed, the spot generations and claim are cleared, and our cars get new nids under the new id. Before this, the server refused "nid X, which is not theirs" forever.
  - `mp-net.js` `_tick`: after a tick more than 1 s late (the page was busy), silence gets 2 s grace. Before this, a busy page declared the link lost while the server's messages were still queued.
  - `mp-net.js` `_closed`: a 4004 while reconnecting is now retried like a dropped link. It is our own hello arriving late from a busy page, and the same hello got us in before. Before this, it threw the player back to the title. **This departs from MP_DESIGN §5.13**, which still applies before the first welcome.
  - `css/mp.css`: on short screens the chat feed and box now sit above the action prompt, which used to overlap them at 800x450.

**What I verified**
- mp-test passed 57/57 against `server/local.mjs` (488 s) and 57/57 against `npx wrangler dev --var TEST:1` (496 s).
  - Joining and look: each page saw the other within 1 s. A standing still showed within 0 m on B. The outfit matched.
  - Moves: sprint, crouch and jump showed on the other page.
  - Vehicles:
    - The parked car became B's puppet: one car, same type and colour. While driving, the puppet stayed within 0.2 m of A's own car.
    - Lights and horn showed on B.
    - Bike, bus, limo, helicopter, plane and tank were each the right type and colour, with A shown inside.
    - When both pressed F on one car, one got in and the other saw "Someone beat you to it".
  - Collisions: a puppet can't be passed through, and it follows its owner's position and health.
  - Clock and weather: the hours agree. They keep running behind the pause menu. Admin rain and the photo-mode storm reached both pages.
  - Chat: swears, links and phone numbers were starred. The rate limit worked with a "slow down" line. Mute, Chat off, and Esc closing the box all worked.
  - The L list worked.
  - Pause and map: the other player kept moving on A. A's hands stayed held and A showed as away.
  - Drop and reconnect kept the same id. After a server restart both pages ended up in one new world.
  - Overflow: with A, B and 6 bots, the 9th player got "Vicehaven 2".
  - The story save, achievements and records were byte-identical. Continue afterwards loaded the story save with $4,321.
- Cost (Medium, 8 in the world, 6 bot cars and B): 949–951 draw calls against a 904–931 base. The frame body was 0–1.3 ms slower. mp-bots measured 9.8 msg/s and 8.4 KB/s down, 10 msg/s and 1.7 KB/s up per bot.
- Screenshots in /tmp/vicehaven-shots/mp-*.png, all looked at: name tags, the "joined" line, cars, the list and the chat.
- Single player:
  - `node --check` passed on every touched file.
  - Smoke passed 73/73 (822 calls). It overlapped a dry-run run by mistake, so two browsers were open at once; both passed.
  - save-test passed; validate-story 0 problems; `dry-run --dlc` 51/51.

**Left or rough**
- On this machine, software rendering at 1280x720 makes A's page take 2–7 s per frame. The server rightly times a page out after 10 s of silence, so the test steps menus with one `_update(0.1)` at a time.
- The bot cars sat outside A's view in the cost picture, though the draw calls count them.
- `_applyOne` still makes a small array per received row (`row.slice`), about 70 a second with 8 players. Fine for stage 1; worth pooling later.
- The Getting Started checklist and odd-job title cards still show online. That is harmless, but MP-CHECK may want to look at it.

**Edits outside my own files:** none this run. The 29 hooked game files are unchanged since the lead's revert. I restored `dist/vicehaven.html` after a test build.
