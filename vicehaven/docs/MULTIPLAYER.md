# VICEHAVEN Online — how Multiplayer works (for the next builder)

Stages 1 ("together in the world"), 2 ("shared streets") and 3 ("trouble together") are built. This page is the map of it: what each file owns, how a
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
| `js/mp-world.js` | `VH.MPWorld` = `game.mp.world` (stage 2): the cells we own, every networked street thing (`ents`: ours and puppets), spawning only where we own, streaming ours, drawing others' (`AgentPuppet` for people; cars use `VehPuppet`), hand-overs, removal requests, hits/shoves/car-jacks/lifts to owners, parked cars someone touched, the orphan watchdog, reconciling after a drop. |
| `js/mp-combat.js` | `VH.MPCombat` = `game.mp.combat` (stage 3): PvP from both sides (other players in `combat.trace`, hits sent as `pv`, the victim's checks and damage), blasts and run-overs credited, knocked out (`ko`, the kill feed `K`), spawn protection, the hospital away from your attacker, NPCs fighting the player who provoked them, car-jacking a player. |
| `js/mp-holdup.js` | `VH.MPHoldups` = `game.mp.holdups` (stage 3): shop hold-ups together (the lock, the crew, posing your own copy of the clerk, bags and the safe claimed through the server, heat for the crew). |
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
    dancing, 2048 hands up, 4096 hidden tab, 8192 knocked about in a skydive this tick, 16384 that knock
    was to the left), camera pitch/yaw, weapon id, health, armour, vehicle nid,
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

## Shared streets (stage 2)

The traffic, the walkers, the people at bus stops and the parked cars somebody has touched are the same
ones on every screen. `docs/dev/MP_DESIGN.md` §7 is the design; what was built:

- **Cells and owners.** 128 m cells (`cellOf`, the same in `server/protocol.mjs` and `js/mp-world.js`).
  Every 500 ms the server gives each cell that a player covers (the 5 × 5 round them) one owner: the
  nearest awake player, ties to whoever joined first, kept until another is two cells nearer. A hidden
  tab (P flag 4096) owns nothing; the menu, map, phone and photo mode (flag 64) keep their cells.
- **Who spawns.** Only an owner spawns street life, only in its cells: `traffic.spawnAt` and
  `crowd._spawnWalker` are wrapped (on the instances) to refuse other cells; the bus-stop queues
  (`fleet._waiting`) fill only in owned cells. `focusFn` points traffic.js and crowd.js at the player
  (us or another in our cells) most short of street life, `distFn` is the distance to the nearest player
  and `seenFn` anyone's view; online the densities are the Medium preset's on every machine.
- **What is networked.** While a wrapper runs, `world.ctx` says whose a new thing is: `'ambient'`
  (traffic, walkers, bus queues → owned by the cell's owner) or `'player'` (spawned by our police,
  ambient chases, encounters, odd jobs, taxi fares, a pulled-out driver: ours wherever they go). Anything
  else (place casts, ambient.js's strollers on their loops, untouched parked cars) stays each game's own.
- **The wire** (`server/protocol.mjs` "Stage 2 on the wire"): the owner adds `ed` (descriptors, resent
  until `da`), `e` (states grouped by cell: a car's record is laid out as V, a person's is
  `[nid, x, y, z, heading, speed, state, anim, health, vx, vy, vz]`, trailing defaults left off) and `gx`
  (removed nids) to its tick; the server adds `e` rows `[owner, dt, …E]` (dt: the record's time minus the
  message's `at`), `ed` and `o` (ownership:
  `+`/`-` cells, `e+`/`e-` single things, `x` gone, `r` refused). Rates by the nearest other player:
  cars 10/5/2 Hz within 60/150/256 m, people 5/2 Hz, 0.5 Hz standing still, nothing when no other player
  covers the cell.
- **Puppets.** Cars are ordinary vehicles with `v.puppet` (the stage-1 `VehPuppet`; `driver 'ai'` for
  traffic so police and near misses treat them as traffic); people are ordinary crowd agents with
  `a.puppet` (`AgentPuppet`): `crowd.update` calls `a.puppet.step` instead of their brain and skips
  `_move` (and `_carCheck` against every car but the one we drive, below); down and dead ones fall with the crowd's own `_downStep` (ragdolls included) from
  the streamed impulse and settle where the owner's lies.
- **Hand-over in place.** `e-`: our thing becomes a puppet seeded with its current state (one the server
  never acknowledged is removed instead). `e+`/`+`: a puppet becomes ours (a car gets a `LaneDriver`,
  a person `_rejoinWalk`). Nothing is despawned, so nothing pops. A server that keeps only the owner's
  states and always hands over the latest cached one means never two authorities and never none.
- **Removal is a request.** `vehicles.remove`/`crowd.remove` are wrapped: a puppet goes only by its
  owner's `x`; ours that another player can see (within 150 m or in their view), and not within 60 m of
  us (a deliberate removal: boarding a bus), is let go to the street instead (`_toStreet`); the rest go,
  with `gx`.
- **Doing things to someone else's.** A bullet or a punch on a puppet (`source 'player'`) → `hi` to its
  owner, who applies it with `source 'remote'` (its police never blame their own player) and sends `cr`
  back if it killed someone, so *your* police decide. A shove or stun → `kn`. Running someone over: your
  game's `_carCheck` (only the car you drive, `_carCheck(a, true)`) knocks the puppet down at once where
  it stands, thrown the way your car threw it (`AgentPuppet.onCarHit`, held down for up to 1.5 s until
  the owner's records agree), and sends `kn` with the damage; the owner applies it if your player is
  within 25 m of the person, and sends `cr` back for a death. Your own police hear the hit at once
  (`ped:hitByCar`, driver `'player'`). The server passes a `cr` on only after the receiver's `hi` or `kn`
  to that sender in the last 10 s, once each, near the sender (`crimesOwed`), and the receiver ignores
  one more than 150 m away, so a console line can't hand a friend stars. Ramming cars is the owner's
  own physics (it sees your car's puppet). Blasts from another player (`fx` x)
  run `vehicleFeedback.explosion(…, 'remote')` locally: our people and cars take it, puppets ignore it.
  Remote shots scare our own people; our own people's shots (`combat.npcFire`, wrapped) go out as `sh`.
- **Parked cars.** Untouched spot cars are each game's own copy; in a cell we don't own the copy is
  `netStatic` (kinematic in `_resolvePair` to everything but the car we drive). A game claims one that
  has been moved or hit (`tk` with the spot's generation) and streams it as street life; other games
  turn their copy into its puppet. Any game may claim, not only the cell's owner: each game keeps only
  its nearest 18 spot cars within 105 m, so the owner may have no copy of the one you hit; when both
  claim, the server's generation decides and the loser's copy becomes the winner's puppet.
- **Car-jacks and lifts.** `findEnterable`/`beginEnter` are wrapped: F by someone else's street car →
  `jk` to its owner, who hands it over (`tk [0, 0, nid, you]`) unless it is wrecked, fast or busy; the
  normal jack sequence then runs on your game, and the car becomes your vehicle under the same nid.
  F by a car another player is driving → `rd`; they answer `ry` (a seat free?) and you ride as a
  passenger (P mode 6, `player.passengerOf`): no driving, horn, nitro, chop shop, respray, duty or stunt
  jumps in their car (guards in vehicles.js, chopshops.js, sprayshops.js, oddjobs.js, activities.js); a
  pillion on a bike (`v.mpPillion`, read by bikes.js); F puts you out by a door (`exitPassenger`) without
  touching their car.
- **Drops.** Offline, nothing is spawned or registered. The rejoin `welcome.snap.ents` lists every
  entity round us with its owner; `world.rewelcome` reconciles by nid before anything is sent (ours that
  are someone else's now become puppets, including our own parked car the server handed to the street;
  puppets not listed go; listed ones we lack are built). Until a rejoin's first record the server takes
  it to be where it was last (`positions`), so it doesn't send `x` for what the snapshot just listed. A
  player who leaves: their cells go to the next player at once, their own things (police, chases, parked
  cars) become the cell owner's street life. A game that has sent nothing for 3 s (a Wi-Fi drop; the
  heartbeat is 1 s) owns no cells (`isAwake`, `LIMITS.ownerQuietMs`), so the others' street stands still
  for at most about 3 s instead of the 10 s timeout.
- **Server restarts.** A fresh welcome (a new world) keeps other games' things where they stand, held
  (`_keepStale`); the same thing described again under its new nid (the same model, colour and seed, or
  the same look, nearby: `_fromStale`) carries on as that object. Street life held in a cell the new
  world gives us is ours at once; ours that the server refuses (`r`: the player who got back first has
  the cells) is held the same way (`_holdRefused`) and becomes their copy. Nothing in view pops.
- **Orphans.** A puppet in our range that hears nothing for 5 s is removed out of view and counted in
  `net.stats.orphans` (mp-test asserts 0); every removal of a puppet (`x`, the orphan watch, a rewelcome)
  forgets its entry at once, and a record or `e+` for a removed one builds it afresh, so a late `+` never
  adopts a removed object (which would stream it as gone for everyone). The server counts an old owner as holding the thing after a
  hand-over (`_heldBy`), so it hears the `x` when the new owner removes it; a backlog of messages (a page
  busy for seconds) is applied, never dropped (`MPNet` drains its inbox at 60), because a lost `e+` would
  leave a thing nobody streams.
- **Puppet cars' speed** is interpolated between records as well as their place (`VehPuppet.fixed`), so a
  car that stopped dead against something still knocks down the people on its way there.

**Where it differs from MP_DESIGN.md §3.8/§7** (the builder's choices, for the next one): car records
are V-shaped in centimetres (so `VehPuppet` serves both) rather than decimetres from the cell corner;
`-` only ends spawning rights and the per-entity `e-`/`e+` carry every hand-over; `rd` takes `[vnid, 0]`
to say "I got out" and the driver answers with a new event `ry`; the owner answers `jk` with
`tk [0, 0, nid, toId]`; brainless player-owned people are not handed to their cell's owner after 20 s
(they stay the player's until let go or the player leaves); ambient.js's strollers stay local.

**Hooks (stage 2)**, all null or skipped in single player: crowd.js (`knock`/`damage` → `puppet`,
`spawn` → `onSpawn`, `update`: `distFn`/`seenFn`/`focusFn`, `puppet.step`, no `_move`/`_carCheck` for
puppets); traffic.js (`distFn`/`seenFn`/`focusFn`); vehicles.js (`spawn` → `onSpawn`, a puppet
`playerVehicle` skips `_playerControls`/`_playerExtras`, `exitVehicle` → `exitPassenger`, `netStatic`
kinematic in `_collidePairs`/`_resolvePair`); police.js (a patrol car in traffic is a witness);
fleet.js (`owns()` for bus queues); bikes.js (`mpPillion`); chopshops.js, sprayshops.js, oddjobs.js,
activities.js (no car-acting features for a passenger). The wrapped instance methods (no file change):
`traffic.spawnAt`, `crowd._spawnWalker`, `fleet._waiting`, `police/ambient/encounters/oddJobs/activities
.update`, `vehicles.update/remove/findEnterable/beginEnter`, `crowd.remove`, and the instances'
`targetCount`.

**Tests:** `server/test.mjs` check 13 (ownership: arriving together, hand-over with cached state,
non-owner states dropped, `r`, away vs hidden, a dropped owner and its rejoin snapshot, `x`);
`tools/mp-test.mjs` checks 16–26 (the same nids and places on both pages, nothing doubled; hits and
knock-downs; a wreck; a parked car shoved; hand-over with nothing gained or lost in view; arriving
together; a lift on a bike; map vs hidden tab; orphans, bytes and a reconnect; a run-over and a
car-jack; the owner's systems clearing its street life round the other player). `--only 16,…,26` runs
them alone (about 4 minutes).

## Trouble together (stage 3)

`docs/dev/MP_DESIGN.md` §8 is the design; what was built (`js/mp-combat.js`, `js/mp-holdup.js`, the
server's `_pv`, `_ko`, `_holdup` and `_bagClaim` in `room.mjs`):

- **PvP: the victim decides.** `combat.trace()` also tests other players (a 0.32 m capsule, 1.75 m
  tall, lower when crouched or down; the top 0.28 m is the head; held players, mode 8/9, are let
  through). A bullet, a stun dart, a punch (`_melee` also looks at other players) or a tank/jet gun
  round that hits one sends `pv [victim, kind, weapon, head, pellets, dist(, npcNid)]` and shows the
  impact and hit marker at once; the attacker never sends an amount. The server drops impossible hits
  (README §6). The victim's game (`MPCombat.onPv`) checks again: not protected, not down, not held,
  not in the same car; the range from where it really is; a lenient line of sight (dropped only if
  both rays are blocked by over 1 m of solid); the rate. Then `PVP_SCALE` × the single-player damage
  (headshots ×2 at most), through `player.damage`, so armour soaks it as usual. Heavy melee knocks you
  down; the stun gun knocks you over.
- **Blasts, cars, the police's rounds.** A remote `fx x` (a rocket, a grenade, a car blowing up) hurts
  our own body (`combat.blastDamage`) and is credited to its sender; a car another player drives that
  hits us above 6 m/s is their doing (player.js emits `player:hitByCar {v, speed, damage}` *before* the
  knock, so the credit is in place if it kills; protected, `damage` is set to 0). In a car we drive, as
  in single player, the car takes bullets and blasts, not our body: a player's `hi` on it
  (`MPCombat.carHit`, and the server counts it as a hit on us for `_ko`), a blast near it, or a ram by
  a car they drive (`_rammed`: our car's `lastHitBy` is their puppet) makes them the one who knocked us
  out if it wrecks with us inside. Our NPCs' rounds that reach another player (stray, or aimed at
  them) go to that player as `pv` kind `'n'` and do what `npcFire` would have done.
- **NPCs and other players.** Our police keep to us. Any other fighter of ours that another player
  hurt last (stage 2's `hi` sets `a._mpBy`, `a._mpByT`) goes after that player for 40 s
  (`CombatBrain._target(a)` → `MPCombat.npcTarget`; its line of sight from `MPCombat.los`).
- **Knocked out.** `ko [by, weapon, how]` → the server's `K` → the kill feed (top right, `MPUI.kill`):
  "Sam took out Alex (Kestrel 9)". The killer's own police take it as `killPed`; hurting a player is
  `hitPed`. After 5 s, the nearest hospital not within 120 m of the player who did it, $50, then 5 s
  of spawn protection (P flag 256: a shield on the tag; firing, aiming, throwing or launching anything
  (`MPSession._watchThrown`), a blast of ours (`_onExplosion`) or getting into a vehicle ends it). The third knock-out by the same player in 3 minutes: 20 s of protection and the hospital
  furthest from them. Nothing is paid to the killer. Joining starts with 5 s of protection too.
- **Car-jacking a player.** F at a car another player drives, **with a gun in hand**: `jk` to them; their
  game gives it up if it's slow (< 5 m/s), on the ground, not a tank or boat and they're not protected:
  they're pulled out (`knock`), passengers are put out, and `tk [0, 0, nid, you]` moves it to you
  (`C [0, 0, you, nid]`): the old owner's car becomes your puppet, your puppet becomes your car and the
  normal entry runs (`MPCombat.onHandOver`). Without a gun, F still asks for a lift (stage 2).
- **Hold-ups.** One robber a shop (`hu lock` → `H start`, or `busy`: "Sam's already robbing this
  place"). **Where it differs from §8.6:** there is no networked clerk. Every game has the same clerk
  at the same counter; while someone else robs the shop, your game poses its own copy from the robber's
  `hu st` (phase, till, safe, alarm, camera), hides its "Buy snacks", and makes it unkillable on your
  screen: your hits on it go to the robber's clerk (`hu hit`; 0 = a warning shot in the shop), and if
  the robber's clerk dies, yours goes down too (`end` with why 1). Covering that clerk (the same
  `stores._covering` test) keeps him working for the robber and puts you in the crew. Bags and the
  opened safe are announced (`hu bag`, drawn on every screen at the same place); whoever walks over one
  first claims it (`bc`), and the server pays (`$`): split equally by the crew within 60 m if a crew
  member got it, all theirs otherwise. Bag ids are the robber's own (player id × 4096 + a count, + 2048
  for a safe), and the server never reuses a key. A hold-up that announced a bag (or whose clerk was
  killed or fought back: `end` why 1 or 2) leaves the shop `shut` for everyone for 480 s (`H … shut s`,
  `E` in `welcome.hu`; a `lock` meanwhile gets `shut`): every game sets its own `stores.until`, so the
  till is empty and the blip goes for all, not just the robber. The robber's alarm and witnesses give the crew the same heat
  (`hu heat`). Hooks in holdup.js: `busy`, `_start` (`mayStart`), `_run` (`crewCovering`, `runTick`),
  `_phase('safeOpen')`, `_addDrop` (a place, `dropped`), `_updateDrops` (`d.at`), `_takeDrop`/`_takeSafe`
  (claims), `_report` (heat), `_end` (the lock), `_animateProps` (another player's till and safe), and
  `mpAddDrop`.
- **Wanted levels.** Each game's police are its player's, as in single player; stage 2 already streams
  them, so everyone near sees the same cars chasing the same player. Officers stepping out of a chase
  car are sent from inside the vehicles' fixed step (police.js `PursuitDriver`), outside every wrapped
  `update`, so `police.deployOfficers` is wrapped too (player-owned). Tags show the stars (P[17]) and
  "busy" for a held player; an arrested player shows hands up (P flag 2048). `police.crime` is let
  through online while the menu is open (the world doesn't stop).
- **Left as each game's own:** Fort Breakwater's soldiers (each player fights their own copy; their
  rounds carry no nid, so they never hurt another player), gun-shop clerks, fire (`fx f` is drawn but
  does no damage to other players).
- **Story text online:** `VH.heroName(full)` (mp-profile.js) is your name online and Jay offline; the
  lines that can show in free roam use it (Gus's text, the mechanics, Tuli, the funfair, the map's
  "you", the unstuck toast, encounters' fail reasons, the business sign), and lines spoken "as Jay"
  carry your name (`_castName`).

**Tests:** `server/test.mjs` check 14 (hits passed and dropped, the rate, the kill-feed credit,
anti-farming, the lock, the crew, the late joiner's `welcome.hu`, a bag claimed and shared, heat, the
end) and a unit check that `PVP_WEAPONS` matches `js/weapons-data.js`; `tools/mp-test.mjs` checks 27–32
(a pistol fight to a knock-out with real keys, the kill feed on both pages, the hospital, protection; a
punch; a car-jack; a hold-up with a crew and the posed clerk; the bag shared and a second robber
refused; a rocket's blast credited). `--only 27,28,29,30,31,32` runs them alone (about 3 minutes).
