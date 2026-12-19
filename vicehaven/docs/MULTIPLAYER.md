# VICEHAVEN Online — how Multiplayer works (for the next builder)

Stage 1 ("together in the world") is built. This page is the map of it: what each file owns, how a
session starts and stops, how state moves, the hooks in the old code, and how to test. The full
design, with every message and every stage-2 and stage-3 rule, is `docs/dev/MP_DESIGN.md`; the server
and how to deploy it are in `server/README.md`.

## The one-paragraph version

Press **Multiplayer** on the title screen, pick a name and an outfit (remembered), press **Play**.
The game opens one WebSocket to the server (Cloudflare Workers + Durable Objects, or
`node server/local.mjs` at home), which puts you in the fullest world with room (8 players a world;
a new world opens when every world is full). Every game simulates only what it owns (its player and
the vehicle it drives) and sends that 10 times a second at most; everyone else draws it as an
interpolated **puppet** about 120 ms behind. The server owns the clock, the weather and which
parked car is whose, filters names and chat, and relays the rest. Free roam only: the story, its
save and its achievements are switched off and never touched.

## Files

| file | owns |
|---|---|
| `js/mp-config.js` | `VH.MP_SERVER_URL = '';` — the built-in server address. `node tools/bundle.mjs --server wss://…` writes it into the built HTML. |
| `js/mp-profile.js` | `VH.MPProfile`: the online profile (`vicehaven.mp.profile.v1`: name, look, cash, weapons, garage, Rep, challenge records), prefs (`…prefs.v1`: Chat on/off), the server address typed under Advanced (`…server.v1`), the outfit presets and look checks. |
| `js/mp-net.js` | `VH.MPNet`: the socket, hello/welcome, the 100 ms flush and 1 s heartbeat (a `setInterval` on real time), the clock offset, the silence check (5 s), reconnecting (1, 2, 4, 8, 15 s), counters (`net.stats`: messages and bytes a second each way). |
| `js/mp-puppets.js` | `VH.MPPuppets`: remote players (a rig each, drawn by one more instanced `Crowd.Renderer`, name tags, guns, riders, ragdolls, the parachute) and remote vehicles (ordinary `Vehicle`s with `v.puppet` set), the interpolation rings. |
| `js/mp-session.js` | `VH.MPSession` = `game.mp`: start/quit, the story off, our character and profile, capturing our state and events, applying what the server sends, the clock and weather, the pause rule, respawning, our cars' lifetime, the parked-spot claims. |
| `js/mp-ui.js` | `VH.MPUI`: the Multiplayer screen, the chat box and feed, the player list (hold **L**), the pause menu's Players pane (Mute, Chat on/off), connection banners and the "Lost the server" dialog. |
| `css/mp.css` | the screen, chat, list, tags, banners. `body.mp-online` hides the story's pause buttons (`.sp-only`). |
| `tools/mp-test.mjs` | the multi-page play-test (below). |

The server is `server/` (MP-SERVER's): `room.mjs` (one world), `matchmaker.mjs`, `protocol.mjs`
(shared constants), `filter.mjs` + `filter-words.mjs`, `local.mjs` (Node), `worker.js` +
`wrangler.toml` (Cloudflare), `test.mjs` (protocol tests); `tools/mp-bots.mjs` fills a world with bots.

## Inert until Play

`game.mp` is built at boot and only stores `game`. No socket, timer, listener or DOM exists before the
Multiplayer button; every hook in the old code is `if (this.mp && this.mp.active)` (or `g.mp && g.mp.active`).
`quit()` takes down everything `start()` added. mp-test check 1 counts WebSockets before the click (0).

## A session

1. **Screen** (`mp-ui.js`): name 3–16 characters (letters, digits, space, `_`, `-`), checked live as the
   server will; six presets, then swatches; Play is disabled with no server address.
2. **Connect** (`mp-net.js`): `hello {v, name, look, build}` → `welcome {id, name, world, label, rejoin,
   clock, weather, players, vehicles, spots…}`. The server may change the name (a filter, or "Sam 2").
3. **start(w)** (`mp-session.js`): the opening of `newGame()` without the story: `_resetWorld()`,
   `missions.completed` = only the free-roam gates (`freeRoamGates()`: the gun-shop and pickup gates,
   taxi duty, the club's VIP deck), the off systems stopped (`airside`, `airportLife`, `cabin`,
   `airportHavoc`, `planeSteal`, `achievements`, `storyLog`: `mpOff = true`), the interaction filter,
   `godMode` off, our outfit on a new Humanoid, the profile loaded, puppets built from the welcome, and a
   spawn at the shuttle stop nearest the others (spread along the kerb by id).
4. **Every frame** (`mp.frame`, called from main.js's fixed loop and from `advance()`): hold state,
   capture (teleport counter, tick rate: 10 Hz near others or moving, 5 Hz otherwise, 2 Hz when alone or
   away), apply the inbox, the clock, puppets and tags, once a second our cars' lifetime.
5. **quit()**: profile saved, socket closed, wrappers and listeners off, puppets disposed, Jay back
   (his model, his name, the gun in his hand), the story's own `completed`, records and weather back,
   the title.

## What moves on the wire (summary of MP_DESIGN.md §3)

- Client → server, at most one `u` per 100 ms: `{t:'u', n, at, p:P, v:V|0, d:{nid:D}|null, ev:[…]}`.
  - **P** (18 numbers): position (cm), heading (mrad), velocity (dm/s), mode (0 walk, 1 air, 2 climb,
    3 knocked, 4 out, 5 in a vehicle, 7 getting in, 8 frozen, 9 on a fair ride, 10 parachute), flags
    (1 crouch, 2 sprint, 4 aim, 8 shot, 16 swing, 32 reload, 64 away, 128 typing, 512 thrown, 1024
    dancing, 2048 hands up, 4096 hidden tab), camera pitch/yaw, weapon id, health, armour, vehicle nid,
    teleport counter, extra, wanted level.
  - **V**: nid, position, yaw/pitch/roll, velocity, steer, throttle, flags (lights, siren, horn,
    brake, reverse, handbrake, boost, burning, wrecked, grounded, flying, gear), health; plus per kind
    (bike lean/wheelie/stoppie/fallen, tank turret/gun, plane throttle/flaps, heli rotor).
  - **D** (once per vehicle, until acknowledged in `da`): `[nid, type, colour, seed, bits, spot, gen]`.
  - **Events**: `c` chat, `en`/`ex` getting in and out, `tk` taking a parked car, `vg` a car gone
    (at most 2 a second: `_ownedTick` spreads them), shots, thrown/launched things, blasts, smashed props.
- Server → client, at most one `s` per 100 ms: `{t:'s', at, p:[[id, at, …P]], v:[[id, at, …V]], d, ev,
  far, da, k}`; `far` gives map blips beyond the 400 m interest range; `k` is the clock echo.
- A **nid** is `ownerId * 65536 + n`: unique without asking the server.

## Puppets

- **Players**: a ring of samples per player; drawn at `renderTime()` (server time − 120 ms), Hermite
  between samples, up to 0.25 s of extrapolation on a late packet, a snap on a teleport (dust puff).
  The rig is a rig-only Humanoid (no meshes) outside the scene: `_pose` animates it and calls
  `root.updateMatrixWorld(true)` itself, and an instanced `Crowd.Renderer` (8 slots, ~14 draw calls for
  all of them) draws it. Guns and the canopy are scene children with hand-set matrices.
- **Vehicles**: ordinary `Vehicle`s in `vehicles.list` with `v.puppet` set. `vehicles.fixedUpdate`
  calls `v.puppet.fixed(v, dt)` instead of the physics; it keeps `prevPos` and `sleeping = false`, so the
  speed pass's at-rest skip never freezes one, and the far LOD (`setFar`) and the haze hide treat it like
  any car. Puppets are kinematic in `_collidePairs` (a ram moves and damages only your own car; the owner
  applies what happens to theirs), never enterable (`findEnterable` skips them in stage 1), never
  streamed out by the single-player rules (`persistent`).
- **Parked cars**: every kerb and fixed spot has a content id (`_spotIds`), so two games agree on
  "the red Torrent on Laurel Street". Taking one sends `tk`; the server keeps one claim per spot and
  generation, and every other game turns its own copy at that spot into the puppet (nothing pops, no
  duplicate). Two players pressing F on one car: one gets in, the other is told "Someone beat you to it".
- **Matrices and the speed pass**: nothing of ours lives under `world.root` (frozen since 3.0.1, woken
  for two frames only on `childadded`): players' instanced meshes, guns, the canopy and vehicle models are
  children of `game.scene` and place themselves.

## Shared clock and weather; the pause rule

- One game hour per real minute from the world's epoch (`welcome.clock`): `_clock()` sets
  `environment` every frame; the daytime key (T) opens the chat instead; *Always daytime*, *Time of day*,
  *Weather* settings, slow motion, sleeping and the shuttle's clock skip do nothing online.
- The server's weather is applied with its blend; photo mode can change the weather for a picture and
  `onPhotoClosed()` puts the server's back.
- The pause menu, the map, the phone, photo mode, dialogs and the chat **hold only your hands**
  (`game.mpHold`, `input.held`): the world, the puppets and the clock keep going (`mp.background`), a
  car you were driving brakes to a stop, and others see you as *away* (flag 64).

## Death, cars, profile

- Knocked out online: after 5 s, the nearest hospital, $50, no `resetCars()` (`mp.respawnTick`).
  Arrest: the single-player rule, but `resetCars()` only removes your own unseen cars.
- Your cars: `persistent` while online; removed (with `vg`) once nobody is near and nobody can see them.
- The profile is saved by `game._autoSave()` (routed to `mp.saveProfile()`), at pause and at quit. The
  story save `vicehaven.save.v1`, achievements and the story's challenge records are never read or written
  online (mp-test check 13 compares them byte for byte).
- **Accepted risk**: money, weapons and health live in each player's browser. Someone with the developer
  tools can give themselves cash. It is a game among friends (no trading, no leaderboard); the server drops
  what is cheap to check (rates, sizes, ranges, impossible moves) and stage 3's hits are re-checked by the
  victim's game. Pickups and stashes are per player (each profile's own), like personal loot.

## Connection trouble

Close codes: 4000 timeout, 4001 flood (back to the title), 4002 version, 4003 full (asked again 3 times),
4004 bad or late hello, 4005 server restarting. While the server has been quiet for 1.6 s the game sends only
the once-a-second heartbeat, and nothing while the socket still holds unsent data, so a Wi-Fi blip doesn't
release a burst of stored ticks (the server's flood bucket would take one anyway). A full world keeps a dropped
player's place for the 60 s rejoin window; if the world is gone or full regardless, the game says it is a
different world. Mutes are kept by the server's mute tag (`J[6]`, welcome rows `[7]`; mp-session.js
`isMuted`/`toggleMute`), so they hold through a drop and a closed tab and never land on someone else after a restart. In play a closed socket or 5 s of silence shows "Connection
lost: reconnecting (n)…", keeps your game running, freezes puppets after 1 s and fades them after 3 s, and
reconnects with `rejoin` and `world` (the same id and name within 60 s). A page that was busy for over a
second gets 2 s grace before silence counts, and a 4004 while reconnecting (our hello arriving late from a
busy page) is retried like a drop. After 5 failed tries: the "Lost the server" dialog (*Keep trying* /
*Leave Multiplayer*).

## Hooks in the old code (stage 1)

All guarded; `docs/dev/MP_DESIGN.md` §6 lists them with line numbers. In short:
index.html (tags, `css/mp.css`); input.js (`held`); main.js (the resolver, `actions.multiplayer`, `new
MPSession`, keep the pointer lock for the chat, `onDied`, the clock settings, `_autoSave`,
`_startPlaying`, pause/resume/quit, `_storyStats`, `advance`, the map/phone/dialog/photo/paused branches,
T → chat, `toggleDaytime`, the radio DJ, slow motion, blips, `closePhoto`, the night tip, `resetCars`,
`respawnTick`); ui.js (the button, `sp-only`, Leave Multiplayer); player.js (difficulty); rep.js (health and
armour perks off); oddjobs.js (vitals); ambient.js; activities.js (fares); club.js (`VIP_JOB`); challenges.js
(records); crowd.js (`Crowd.Renderer` exported); vehicles.js (`onRemove`, the puppet step, the brake behind a
menu, puppet pairs, the kinematic `_resolvePair`, `findEnterable`, `_streamFixed`'s `spotWatched`); vehicle.js
(`seed`); bikes.js/fleet.js (`poseRider` aim yaw); tank.js/aircraft.js (`vehicleShot`); weather.js
(`netState`, `_followSetting`); fasttravel.js (clock); terminal.js ("Closed"); missions.js (inert);
achievements.js; interaction.js (filter); phone.js (`hiddenApps`); debug.js (limited); police.js
(`_copWitness`); minimap.js/mapview.js (the `online` blip, "Player").

## Testing

- `cd /home/user/gta6 && timeout 1500 nice -n -10 node vicehaven/tools/mp-test.mjs` — starts
  `server/local.mjs` (TEST=1, a free port), one browser, two pages (A 1280x720, B 800x450, Low), each in its
  own browser context; real key bindings; checks 1–14 of MP_DESIGN.md §10.3 (inert, no server, join, moves,
  every vehicle kind, collisions, clock and weather, chat and filters, the list, the pause rule, drops and a
  server restart, overflow into a second world, the story untouched and Continue afterwards, cost with 7 bot
  cars). `--only 5,8`, `--server ws://…` (an already running server, e.g. `npx wrangler dev`: checks 1–10),
  `--file dist/vicehaven.html`, `MP_DEBUG=1` (the server says why it drops things). Pictures:
  `/tmp/vicehaven-shots/mp-*.png`.
- Stepping: the pages are frozen; `VH.game.advance(0.1)` with ~0.1 s of real time between slices (the
  socket and interpolation run on real time). Menus, the map and photo mode need `VH.game._update(1/60)`
  (the real frame body). A page busy for many seconds at a time (software rendering on a loaded machine)
  makes the server time it out; that is the machine, not the game (the client now reconnects from it).
- `node server/test.mjs` (protocol), `node tools/mp-bots.mjs --server ws://… --n 6` (bots).
- Single player: smoke 73/73, save-test, validate-story, `dry-run.mjs --dlc` (COMMON.md).

## For stage 2 and 3

The seams are in place: `mp-world.js` (cells, entities, hand-over) and `mp-combat.js` (PvP, police, hold-ups)
are new files in MP_DESIGN.md §5.1; the server's room has the ownership pass and event routes (`route:
'owner'`); events already carry nids; `findEnterable`'s puppet skip and `_resolvePair`'s kinematic puppets
are where car-jacking and ramming other players' cars will plug in; `mp.blockedKinds` takes the store counter
during a hold-up.
