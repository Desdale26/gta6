# VICEHAVEN Online — the multiplayer design

The design every multiplayer stage builds from (brief: docs/dev/MP.md; rules: docs/dev/COMMON.md). It
says what goes over the wire, what the server does, which new files the game gets, every line of
existing code that changes, who owns what in stages 2 and 3, what it costs, and how each stage is
proved. Line numbers are those of the 3.0 build (commit `8f57715`); re-find a line by its quoted
code if a file has moved on. Revised after the design review (docs/dev/reports/MP-DESIGN-REVIEW.md):
§12 lists each finding and what changed.

Contents: 0 The short version · 1 Where the brief bends · 2 The shape · 3 The protocol · 4 The server ·
5 The game client · 6 Every hook into existing code · 7 Stage 2 (shared streets) · 8 Stage 3 (trouble
together) · 9 What it costs · 10 The test plan · 11 Risks, and how each stage is proved · 12 Review
changes.

---------------------------------------------------------------------------------------------------

## 0. The short version

- **One button.** Title → *Multiplayer* → pick a name and an outfit (first time; remembered) → *Play*.
  A Cloudflare Worker asks a **Matchmaker** Durable Object for the fullest world with room (8 max) and
  hands the WebSocket to that **World** Durable Object. Nobody left: the world ends.
- **Ownership.** Every moving thing has exactly one owner, whose game simulates it; everyone else draws
  a puppet 120 ms behind. A player owns their character, the vehicle they drive, and (stage 2) the
  things their game spawned for them: their police, their street encounter. Street life (traffic,
  parked cars, walkers) belongs to the owner of its 128 m **cell**: the nearest player, chosen by the
  server. Ownership changes hands in place (a puppet becomes the real thing), never by despawning.
- **Two rules decide every interaction.** *Direct actions are forwarded to the owner* (a bullet, a
  punch, a stun, a car-jack, a "let me in"). *Physics is applied by the owner* (car contacts, blasts,
  fire, being run over): each game applies the shared event to what it owns. For people that makes the
  victim the authority in PvP, after sanity checks.
- **The server owns what must agree:** the clock, the weather, the player list, names and chat,
  which parked car is whose, cell and entity owners (stage 2), hold-up locks, cash bags and the kill
  feed (stage 3). It keeps no chat, no IPs, and writes nothing but the matchmaker's world table.
- **Single player is untouched.** All new code lives in new files; every hook in old code is
  `if (g.mp && g.mp.active)` (or a field that is null in single player). No socket is opened, no timer
  runs and no listener is added until *Play* is pressed. The story save is never read or written
  online: `MissionEngine.save()` and `autoSave()` themselves hand over to the online profile, so no
  caller can reach the story key. The online profile has its own key.
- **Online, menus hold only your hands.** Your game keeps simulating everything it owns (your body,
  your car, your grenades, fires and, from stage 2, your street life and police) behind the pause
  menu, the map, the phone and photo mode; only your controls are held (`input.held`, §5.5).
- **Stages.** 1: together in the world (players, every vehicle, clock, weather, chat, list, profile,
  server). 2: the street life is shared. 3: PvP, police per player, shared hold-ups.

---------------------------------------------------------------------------------------------------

## 1. Where the brief bends (and the nearest workable alternative)

| Brief | What the code says | Design |
|---|---|---|
| "T to talk" | T is **Daytime on/off** (settings.js:67 `daytime: ['KeyT', null]`); a shared clock makes a private daytime switch wrong online. | Online, the keys bound to *Daytime* open the chat (T by default, so T talks; rebinding follows), and so does **Enter**. The daytime switch is hidden online (pause menu button and the key). No settings or bindings change. |
| "Player list: hold Tab" | Tab is the weapon wheel (settings.js:64), and PvP needs it. | **Hold L** shows the list (no binding uses KeyL anywhere). The pause menu gets a **Players** pane with Mute buttons, because muting needs the mouse and the pause menu doesn't stop the world online. Pad: hold D-pad right (the daytime button). |
| "see each other … swim" | There is no swimming: on foot in the bay, Jay is put back on the shore (main.js:1590 `_waterRescue`). | Nothing to sync; a puppet that is returned to shore snaps there (teleport counter, §5.7). |
| "… boats" | No drivable boat exists: bay.js's boats are scripted scenery, the kayak hire is a notice (palomacove.js:806). | Scenery boats run on every game from the world clock as they do now. |
| Free-roam activities stay | The airport's living part (airside.js flights, airportlife.js travellers, cabin.js, havoc.js/havoc-air.js, planesteal.js) is ~18,000 lines of local, `Math.random` simulation built round one Jay. It can't be shared at a sane cost, and running it per player would show different airliners on each screen. | **Off online, cleanly**: those five systems are stopped (`stop()` clears their airliners and people, airside.js:1988) and skipped. The airport stays: the terminal to walk through (terminal.js has a no-airside path, :3145, which must treat a stopped Airside as absent; its boards read "Closed"), the general-aviation planes and helicopters (airfield.js:950 fixed spots), the fort's jets and tanks. A notice at the terminal doors says the airport is closed to passengers online. |
| Free-roam activities stay | Street races, Dex's list, bounties and turf wars are mission-engine jobs (activities.js `jobs`, started through missions.js). | Off with the missions ("no missions"). Taxi fares, odd jobs, stunt jumps, lanterns, stashes, challenges, the fair, the club, shops, businesses, Street Rep and the Daily Hustles stay. |
| Achievements | achievements.js: trophies belong to the player across saves, and several are story trophies counted from `missions.completed`. Online some story gates are opened (§5.4), which would hand out story trophies; its event listeners also bump counters (achievements.js:166 `_bump`, saved later at :356). | Achievements are off online (no checks, no banners, **no counters bumped**: `_bump` and `unlock` return while online). The online game is free roam; trophies stay the story game's. Challenge records (challenges.js:21, a machine-wide key) are kept in the online profile instead (§5.3). |
| Photo mode | Runs as state 'photo', in which nothing simulates (main.js:1015); closing it puts back the weather it found (photomode.js:330–343). | Stays. Online the world carries on underneath (§5.5); the time and weather sliders change only your own picture while the panel is open; a server weather change that arrives meanwhile is held and applied when the panel closes (§5.9). |
| Street Rep and odd-job perks | Rep levels add up to +75 maximum health and +75 armour (rep.js:57–82, `_applyVitals` :200); mastering the paramedic and vigilante odd jobs adds more (oddjobs.js:1192). PvP balance needs equal bodies. | Rep, its levels, cash and the other perks work online (earned online, kept in the profile); the **health and armour perks don't apply online** (everyone has 100 and 100), and the Rep pane says "story game only" by them. |
| "the nearest hospital" | One hospital in single player (`places.alias('hospital', 'mercy_general')`, places.js:155); a second front exists, The Paloma Clinic (palomaheights.js:1094, kind `hospital_front`). | Respawn at the nearest `hospital_front` place (two today; any added later count). §8.4 avoids respawning next to the player who did it. |
| "a few seconds' spawn protection" | — | 5 s, ended early by firing or aiming at a player (§8.4). |
| Player's own data | The profile lives in localStorage on the player's machine, and each game is the authority for its own body (§2). | Money, weapons, health and the profile are client-side: anyone who opens the browser's developer tools (F12) can give themselves cash, any gun, or a body that ignores hits. **This is accepted, and said plainly in docs/MULTIPLAYER.md and server/README.md**: it is a game among friends (no trading, no leaderboard, nothing to win), and a server-authoritative game is a different, much larger project. What is done: the in-game debug console is limited online and `godMode` is cleared at start (§5.2); the server drops what is cheap to check (§8.2: rates, ranges, weapons not held, bag claims from afar); the victim's game re-checks every hit. |
| 10 s disconnect detection | Browsers throttle hidden tabs (timers to 1 Hz, later 1 per minute). | A 1 Hz heartbeat on a `setInterval` keeps a hidden tab connected while the browser allows; if it is dropped anyway, coming back reconnects silently (§5.13). |
| Club dancers, the fair's people, shop clerks | They are "place casts": spawned at fixed spots by their own systems when Jay is near (club.js, carnival rides' idle riders, stores.js, gunshops.js, chopshops.js). | They stay each game's own scenery, at the same spots and (stage 2) on the world clock, so every screen shows the same scene. Hurting one shows only on your screen, except shop clerks, which become shared during a hold-up (stage 3, §8.6), and the fort's soldiers (stage 3, §8.7). |
| Story gates | Free-roam features unlock as the story goes (guns at Bayline Arms, taxi duty, the club's VIP deck, some pickups), but the same `missions.completed` also hides the fair's Golden Grabber once d19 is done (carnival-games.js:571–577), blows open the d27 powder store (oldpaloma.js:1690–1694) and picks story-flavoured taxi fares (activities.js:557–559). | Online `missions.completed` holds **only the ids that gate free-roam features** (§5.4), never d19, d27 or any other story beat, so the Grabber stays and nothing is spoiled. |

---------------------------------------------------------------------------------------------------

## 2. The shape

```
 game page (classic scripts, file:// or bundled)            Cloudflare (or node server/local.mjs)
 ┌──────────────────────────────────────────┐              ┌───────────────────────────────────┐
 │ main.js loop ── hooks ──► VH.MPSession   │   wss /play  │ Worker (worker.js)                │
 │   (game.mp)       │      ├ MPNet ────────┼──────────────┼─► Matchmaker DO ("main")          │
 │                   │      ├ MPPuppets     │  JSON frames │     assign → world id, reserve    │
 │ player, vehicles, │      ├ MPUI          │  ≤10 up/s    │   ► World DO (one per world)      │
 │ crowd, combat …   │      ├ MPProfile     │  ≤10 down/s  │     room.mjs: players, clock,     │
 │                   │      ├ MPWorld  (2)  │              │     weather, filters, relay,      │
 │                   │      └ MPCombat (3)  │              │     cells/entities (2), locks (3) │
 └──────────────────────────────────────────┘              └───────────────────────────────────┘
```

The room logic is one platform-free module (server/room.mjs plus matchmaker.mjs and filter.mjs);
worker.js adapts it to Durable Objects and local.mjs to the `ws` package.

---------------------------------------------------------------------------------------------------

## 3. The protocol

### 3.1 Transport

- One WebSocket per player: `wss://<host>/play` (`ws://` for a home-network server). Text frames,
  each one JSON object with a type `t`. The page may be opened as a file (Origin `null`): accept any
  Origin; there is nothing secret to protect.
- `PROTOCOL = 1`. The client sends it in `hello`; the server closes with 4002 if it differs. Client
  (js/mp-net.js) and server (server/protocol.mjs) each declare it; a test compares the two files.
- **One message per tick each way.** The client sends at most one `u` per 100 ms of *real* time
  (a `setInterval(100)` flush in mp-net.js; game time can run faster in tests, see §5.6); the server
  sends at most one `s` per 100 ms per client. Everything (states, owned things, events, chat) rides
  in those.
- Close codes: 1000 normal, 4000 timeout, 4001 flooding, 4002 version, 4003 world full, 4004 bad
  hello, 4005 server going away. The client maps each to a plain line (§5.13).

### 3.2 Conventions

- Positions in **centimetres**, integers (`Math.round(x * 100)`); the world is x −1600..1560,
  z −1800..1800 m (layout.config.bounds), so 6 digits. Heights in cm.
- Angles in **milliradians**, integers in −3142..3142 (wrapped).
- Velocities in **dm/s**, integers.
- Fractions (health, throttle, lean …) as integers 0..100 or −100..100.
- Records are **arrays with fixed positions**; trailing optional fields may be left off. Keys are
  one or two letters. A sender rounds; a receiver clamps every number to its range and drops records
  with the wrong shape.
- Times: the server's clock in ms (`Date.now()` on the server). Clients keep an offset (§3.9).
- Ids: players 1..255 (lowest id free for 60 s). Networked things (`nid`): `player * 65536 + n`
  for things a player's game made (n counts up from 1 and wraps). Parked spots and fixed spots have
  content ids (`spotId`, §7.5) and a **generation** `gen` (how many vehicles from that spot have been
  claimed so far, kept by the server); a spot vehicle is not networked until it is claimed, and then
  gets an ordinary nid from its claimant (`tk`, §4.3), so a refilled spot's next vehicle can never
  share a nid with the last one. A `nid` never changes when its owner does.

### 3.3 Client → server

`hello` (once, first, within 5 s of opening):
```
{ t:'hello', v:1, name:'Sam', look:[skin,hair,top,shirt,bottom,shoes,style], build:'3.0',
  rejoin:'<token or omitted>', world:'<last world id or omitted>' }
```
`look`: six sRGB colours as integers 0..0xFFFFFF and `style` bits (1 cap, 2 long hair, 4 bag), the
crowd's look slots (crowd.js:31 SLOTS), so the same look draws a puppet (crowd renderer) and the local
full model (§5.7). ~140 bytes.

`u` (the tick; at most 10 a second, at least 1 a second):
```
{ t:'u', n:<seq>, at:<server-ms estimate at capture>, p:[…P], v:[…V]|0, d:{nid:[…D]},
  e:[[…E], …] (stage 2), ev:[[code, …], …], k:<local ms, every 2 s> }
```
- `p` the player record (§3.5), `v` the driven vehicle (§3.6) or 0, `d` descriptors of owned things
  the server hasn't acknowledged yet (resent each tick until a server `s` lists their nids in `da`),
  `e` stage-2 entity records,
  `ev` events (§3.7), `k` for the clock (§3.9).
- `nm` (rename, at most once per 30 s): `{ t:'nm', name:'Sam' }` → the server re-filters and
  re-dedupes and announces it.

### 3.4 Server → client

`welcome` (answer to `hello`):
```
{ t:'welcome', v:1, id:3, name:'Sam 2', world:'w-17', label:'Vicehaven 2', rejoin:'<128-bit hex>',
  now:<ms>, clock:{ h0:9.0, t0:<ms>, rate:1 }, weather:{ s:'rain', from:'overcast', at:<ms> },
  players:[[id, name, look, P, V|0, D|0], …], spots:[[spotId, gen, nid|0], …],
  snap:{ (stage 2) cells:[], ents:[[nid, ownerId, cell], …] with their D/E, (stage 3) hu:[…], kills:[] } }
```
`s` (the tick):
```
{ t:'s', n:<server tick>, at:<ms>, p:[[id, …P], …], v:[[id, …V], …], d:{nid:[…D]},
  far:[[id, x, z, heading, mode], …] (1 Hz), e:[…] (stage 2), o:[…] (stage 2), ev:[[…], …],
  da:[nid, …] (descriptors received from you), k:[k, recvMs, sendMs] (echo, when the client sent k) }
```
Only what changed since that client's last `s` is included (a player's record is resent at least
once a second). An `s` with nothing in it is still sent once a second as the heartbeat.

`full` / `kick`: `{ t:'kick', code:4003, why:'This world just filled up.' }`, then close.

### 3.5 The player record P (owner → server → others)

| # | field | units | notes |
|---|---|---|---|
| 0 | x | cm | feet (player.pos) |
| 1 | y | cm | |
| 2 | z | cm | |
| 3 | heading | mrad | body heading (player.heading) |
| 4 | vx | dm/s | |
| 5 | vz | dm/s | |
| 6 | vy | dm/s | |
| 7 | mode | code | 0 ground, 1 air, 2 climb, 3 knocked, 4 dead, 5 driving, 6 passenger (stage 2), 7 entering/leaving a vehicle, 8 held by a script (a stall game, the shuttle trip, a challenge countdown, a dance, the gun-shop card, a spray-shop or chop-shop job: `player.frozen` or `game.frozenControls`), 9 on a fair ride (puppet hidden, §5.7), 10 parachute. Modes 8 and 9 can't be hurt by players (§8.2) |
| 8 | flags | bits | 1 crouch, 2 sprint, 4 aiming, 8 fired this tick, 16 melee swing, 32 reloading, 64 away (a menu, the map, the phone, photo mode: the game still runs), 128 typing, 256 spawn-protected (3), 512 thrown off a bike (ragdoll), 1024 dancing, 2048 hands up (arrested, a hold-up victim), 4096 **hidden tab** (`document.hidden`: the game has stopped running; set by MPNet itself, §5.13), 8192 knocked about in a skydive this tick (a blast, a blow, a stun in modes 1 and 10: the puppet tumbles or swings; PARA-FIX2), 16384 that knock threw them to the left |
| 9 | look pitch | mrad | camera pitch (head and arm aim) |
| 10 | aim yaw | mrad | the camera's yaw: drive-by arm, tank turret, view cone for spawning (§7.4) |
| 11 | weapon | string | weapon id ('pistol', 'fists') in hand; the guns of a tank or an armed aircraft are not in P (the server checks them against the driven vehicle's D type, §8.2) |
| 12 | health | 0..100 | |
| 13 | armour | 0..100 | |
| 14 | vnid | nid or 0 | the vehicle driven or ridden in |
| 15 | tp | 0..255 | teleport counter: +1 at every jump of more than 15 m in one fixed step |
| 16 | extra | int | climb progress 0..100 in mode 2; the attraction's index in mode 8/9; dance style |
| 17 | heat | 0..5 | wanted level (stage 3) |

Typical size: `[123456,1534,-98765,3141,45,-12,0,0,4,-200,3141,"pistol",100,0,0,3,0,0]` ≈ 62 bytes.

### 3.6 The vehicle record V and descriptor D

D (once per vehicle per receiver, cached by the server for late joiners and for receivers coming
into range): `[nid, type, color, seed, kindBits, spot, gen]` — `type` the CarModels id ('halcyon',
'kestrel', 'skylark', 'tank' …), `color` sRGB int (the respray colour too: a respray resends D),
`seed` the model seed (vehicle.js:174 `seed`), `spot` the parked/fixed spot id it came from or 0
and `gen` that spot's generation when it was claimed (§5.8). ~50 bytes.

V (owner → server → others, at the owner's tick rate):

| # | field | units | notes |
|---|---|---|---|
| 0 | nid | | |
| 1–3 | x y z | cm | v.pos |
| 4 | yaw | mrad | |
| 5 | pitch | mrad | body pitch (terrain, air) |
| 6 | roll | mrad | |
| 7–9 | vx vz vy | dm/s | |
| 10 | steer | mrad | front wheel angle (v.steer) |
| 11 | throttle | −100..100 | v.input.accel (engine sound, brake lights) |
| 12 | flags | bits | 1 headlights, 2 siren, 4 horn, 8 braking, 16 reversing, 32 handbrake, 64 boost, 128 burning, 256 wrecked, 512 grounded, 1024 flying, 2048 gear down, 4096 door L open, 8192 door R open |
| 13 | health | 0..100 | v.health / 10 (damage look: model.setDamage) |
| 14.. | kind extras | | bike: lean, wheelie, stoppie, fallen (mrad, mrad, mrad, 0..100); tank: turretYaw, gunPitch (mrad); plane: throttle 0..100, flaps 0..100; heli: rotor 0..100 |

Typical size: car ≈ 75 bytes, bike ≈ 90.

### 3.7 Events

An event is an array `[code, …args]`. The sender puts it in `ev`; the server validates the shape,
range and rate of each, then relays it (or acts on it). "Near" = to every player within 300 m of the
event's position; "owner" = to the current owner of the target; "all" = everyone in the world.

| code | stage | from → to | args | rate limit | meaning |
|---|---|---|---|---|---|
| `c` | 1 | client → server → all | text | 1/s, burst 3 | chat line; relayed as `['c', id, filteredText]` |
| `en` | 1 | → near | vnid, side, style | 2/s | started getting in (observer opens the door: entry.door) |
| `ex` | 1 | → near | vnid, side | 2/s | got out (observer: entry.exitDoor) |
| `sh` | 1 | → near | weapon, ox, oy, oz, hx, hy, hz, surf | 25/s | a shot: muzzle flash, tracer, sound, impact mark. On foot, and from the tank's machine gun ('tankmg') and the aircraft guns ('airgun', §5.6). Also sent for the sender's own NPCs (stage 2) |
| `pj` | 1 | → near | kind, ox, oy, oz, vx, vy, vz | 5/s | a thrown or launched projectile, drawn by observers (visual only): grenades, molotovs, limpets, rockets, the tank's shell ('shell'), aircraft rockets ('airrocket') — every new entry in `combat.thrown` (§5.6) |
| `fx` | 1 | → near | kind, x, y, z, scale, by[, propType] | 10/s | explosion ('x'), fire ('f'), a street prop knocked over by your vehicle ('s', with the prop's type: receivers knock over the same prop, §5.7), horn burst; owner-side physics (§7.6) |
| `vg` | 1 | → near | vnid, how | 2/s | an owned vehicle is gone: 'chop' (sold), 'gone' (despawned), 'respawn' |
| `tk` | 1 | client → server | spotId, gen, nid[, toId] | 2/s | claim the vehicle standing at a parked/fixed spot (stage 1; `gen` = the generation the claimant's copy belongs to, `nid` = the nid it will have); with spotId 0, claim an unowned networked one by nid (stage 2), or, with `toId`, give one of your own to that player (a car-jack, §8.5) |
| `pv` | 3 | → victim | victimId, kind, weapon, head, n, dist[, npcNid] | per weapon (§8.2) | a hit on a player: 'b' bullet, 'm' melee, 's' stun, 'n' a shot by one of the sender's NPCs (police, soldiers, a clerk: §8.7) |
| `ko` | 3 | → server → all | byId, weapon, how | 1/s | I was knocked out; the server makes the kill-feed line |
| `hi` | 2 | → owner | nid, kind, amount, hx, hy, hz, dx, dy, dz, head, weapon | 25/s | a direct hit on someone else's NPC or vehicle |
| `kn` | 2 | → owner | nid, vx, vy, vz, stun | 5/s | a shove or stun on someone else's NPC |
| `jk` | 2/3 | → owner | vnid, side | 1/s | car-jack request (§7.8, §8.5) |
| `rd` | 2 | → owner | vnid | 1/s | ride-along request (§7.9) |
| `cr` | 2 | owner → culprit | kind, x, z | 5/s | "your bullet killed my NPC": the culprit's police decide (§8.7) |
| `hu` | 3 | client → server | storeId, op, … | 5/s | hold-up lock, state, crew, bag (§8.6) |
| `bc` | 3 | client → server | storeId, bagId | 2/s | bag claim |

Server-made events: `J` [id, name, look] joined · `L` [id, why] left ('quit', 'timeout', 'kicked') ·
`R` [id, name] renamed · `W` [state, blendSeconds] weather · `K` [killerId|0, victimId, weapon, how]
kill feed · `S` [text] a line for this client only ("Slow down a bit: one line a second.") ·
`C` [spotId, gen, ownerId, nid] a spot's vehicle of that generation was claimed (the spot's next
vehicle is generation gen + 1), or `C` [0, 0, ownerId|0, nid] a networked vehicle changed hands ·
`O` ownership (stage 2) · `H` hold-up (stage 3) · `$` [amount, reason] cash grant (stage 3).

### 3.8 Stage-2 records (summary; §7 has the rules)

- Entity record E (owner → server → receivers whose interest covers it), **compact**: grouped by
  cell (`e: { <cell>: [[…E], …] }`), positions in decimetres from the cell's corner (0..1280, 4
  digits; y in dm), angles as 0..255, speeds in dm/s, trailing fields left off when they hold their
  usual value (full health, no flags); the kind comes from the entity's D. Agent `[nid, x, y, z,
  heading, speed, state, animBits, health]` (~40 B with an 8-digit nid); car `[nid, x, y, z, yaw,
  pitch, roll, vx, vz, vy, steer, throttle, flags, health]` (~65 B), with `role` in D (`'t'`
  traffic, `'p'` parked, `'o'` police, `'b'` bus …). The server caches the latest E and D of every
  entity.
- Ownership `o`: `['+', cell, [nid…]]` you now own this cell (with the server's latest E and D of
  its entities in the same message), `['-', cell]` you no longer do, `['e+', nid]`, `['e-', nid]`
  for single entities crossing cells, `['x', nid]` gone, and `['r', nid]` refused: the server did
  not accept a new entity of yours (its cell is no longer yours, §7.7).

### 3.9 The clock and the interpolation time

- Each client keeps `offset` so that `serverNow ≈ Date.now() + offset`. From `welcome.now` first,
  then from echoes: every 2 s the client puts `k: Date.now()` in its `u`; the server answers
  `k: [k, recvMs, sendMs]`; `rtt = (now − k) − (sendMs − recvMs)`, `offset = recvMs + rtt/2 − now`
  … using the sample with the lowest rtt of the last 10.
- Every P, V and E carries the sender's `at` (server time at capture). The server clamps it to
  [receive − 1000, receive + 100] ms.
- A receiver draws remote things at `renderTime = serverNow − delay`, delay 120 ms by default,
  adapted to 2 × the measured jitter + 80 ms, between 100 and 250 ms (§5.7).

### 3.10 The budget, worked out

Rates: a client sends 10 ticks a second while driving, flying, riding, running faster than 3 m/s,
with events pending or with another player within 60 m; 5 while slower near others; 2 while
standing still, in a menu or alone (nobody within 400 m); 1 from a hidden tab. The server sends each
client up to 10 a second while something it cares about changes, else 1.

| stage 1, worst case (8 players together, all driving) | per tick | per second |
|---|---|---|
| client up: envelope 25 + P 62 + V 75 | 162 B | 1.6 KB, 10 messages |
| client down: envelope 30 + 7 × (P 62 + V 75 + 6) | ~1.03 KB | ~10.3 KB, 10 messages |
| a firefight on top: 7 shooters × 5 `sh` × 55 B | | +1.9 KB |
| server in / out | | ~13 KB, 80 msgs / ~95 KB, 80 msgs |

Typical (mixed walking and driving, some alone): ~6 messages a second each way, ~0.8 KB up and
~5 KB down per client.

Stage 2 adds owned street life only where another player covers it (§7.1), at a rate set by how
close the nearest *other* player is, and nothing at all for a thing that hasn't moved (a 2 s
keep-alive while it stands):

| entity (compact E, §3.8) | within 60 m of another player | 60–150 m | 150–256 m | standing still |
|---|---|---|---|---|
| walker ~40 B | 5 Hz | 2 Hz | 2 Hz | 0.5 Hz |
| car ~65 B | 10 Hz | 5 Hz | 2 Hz | 0.5 Hz |

One player's neighbourhood at the Medium targets (28 walkers, 15 cars, §7.4), everything moving,
the other player in the middle of it: walkers 10 × 5 × 40 + 18 × 2 × 40 = 3.4 KB/s; cars
6 × 10 × 65 + 5 × 5 × 65 + 4 × 2 × 65 = 6.0 KB/s: **~9.5 KB/s for a whole neighbourhood**. An
owner normally owns its own neighbourhood (§7.1); the worst case is an owner whose cells are covered
by two other players' neighbourhoods at once (three players about 250 m apart in a line):

| stage 2, per client | typical (one other player near, half the street standing) | worst case |
|---|---|---|
| up: stage-1 own records + owned street life | 1.6 + ~4.5 ≈ **6 KB/s** | 1.6 + 2 × 9.5 ≈ **21 KB/s** |
| down: 7 players' P/V (the stage-1 table above) + street life in its 5 × 5 cells from other owners + events | ~5 + ~4.5 ≈ **10 KB/s** | 10.3 + 9.5 + 1.9 (firefight) ≈ **22 KB/s** |
| per message (10 a second) | < 1 KB | ~2.2 KB (the 16 KB limit holds) |

**The number of messages does not change** (it all rides in the same tick), and that is what the
free plan counts. The bytes matter only to the players' connections: 22 KB/s is 176 kbit/s, small
for home broadband or a phone hotspot.

The Cloudflare arithmetic (8 players, 3 hours) is in §4.8.

---------------------------------------------------------------------------------------------------
## 4. The server

### 4.1 Files and objects (vicehaven/server/, owned by MP-SERVER)

| file | what |
|---|---|
| `protocol.mjs` | `PROTOCOL`, close codes, limits, event table (codes, arg shapes, ranges, rate limits, relay scope) |
| `room.mjs` | `WorldRoom`: players, clock, weather, relay, interest, limits; stage-2 `cells`/`entities` and stage-3 `locks` seams (§4.7). No platform code: it gets sockets `{ send(text), close(code, why) }`, `now()` and `random()` from the adapter |
| `matchmaker.mjs` | `Matchmaker`: the world table, `assign()`, `report()` |
| `filter.mjs`, `filter-words.mjs` | the name and chat filters; the word list in its own file (§4.5) |
| `worker.js` | Cloudflare adapter: the Worker's `fetch`, `class MatchmakerDO`, `class WorldDO` |
| `local.mjs` | Node adapter: `http` + `ws`, `PORT` (default 8787), same routes |
| `wrangler.toml` | `name = "vicehaven-online"`, `main = "worker.js"`, a `compatibility_date`, bindings `MATCHMAKER` and `WORLD`, and `[[migrations]] tag = "v1"`, `new_sqlite_classes = ["MatchmakerDO", "WorldDO"]` (the free plan needs SQLite-backed classes) |
| `package.json` | `"type": "module"`; dependencies `ws`; devDependencies `wrangler@4`; scripts `start` (local), `dev` (wrangler dev), `deploy`, `test` |
| `test.mjs` | protocol and filter tests; `node test.mjs [ws://127.0.0.1:8787]` (§10.1) |
| `README.md` | install, run locally, deploy, the URL for the game, checking it runs, the budget, switching it off |

Routes (both adapters): `GET /` → `200 text/plain` "VICEHAVEN Online is running · 2 worlds · 9
players" (how a developer checks it is up); `GET /play` with `Upgrade: websocket` → matchmaking and
the world; anything else → 404.

**On Cloudflare.** The Worker's `fetch`: (1) `/play` → `MATCHMAKER.get(idFromName('main'))`
`.fetch('/assign?world=<hint>')` → `{ world, label }`; (2) forward the original request to
`WORLD.get(idFromName(world))` with the label in a header. `WorldDO` accepts the socket with the
WebSocket Hibernation API (`ctx.acceptWebSocket`, `webSocketMessage`, `webSocketClose`,
`webSocketError`), stores each socket's player id and rejoin token with `serializeAttachment` (so a
rare eviction can rebuild the player table), runs the room's `tick()` on a `setInterval(100)` that is
started with the first socket and cleared with the last (so an empty world costs nothing and is
evicted), and calls the matchmaker's `/report` on every join and leave and once a minute while
occupied. Nothing but the world's epoch (`t0`, `h0`) is written to its storage.

**On Node.** `local.mjs` keeps one `Matchmaker` and a `Map` of `WorldRoom`s in memory, one
`setInterval(100)` ticking every room, and logs only counts ("world w-2: 3 players"), never addresses.
A `TEST=1` environment variable enables a test-only admin message (`{ t:'admin', op:'weather', s }`,
`op:'drop'` to cut a socket, `op:'restart'`), refused otherwise.

### 4.2 Matchmaking and overflow

The matchmaker keeps `worlds: { id → { label, count, reserved: [expiresAt…], seen } }` in its
storage (a few rows; written on change only).

`assign(hint)`: drop reservations older than 10 s and worlds not reported for 3 minutes. If `hint`
names a world that has room (a reconnect), use it. Otherwise take the world with the most
`count + reserved` that is under 8 (ties: the oldest); if none, create `w-<n>` with the lowest free
label number ("Vicehaven 1", "Vicehaven 2" …). Add a reservation; return `{ world, label }`.

`report(world, count)`: set the count, drop one reservation, delete the world at 0.

The World room is the final word: an 8th `hello` is accepted, a 9th is closed with 4003, and the
client goes back to the Worker for another world (up to 3 tries, 0.5 s apart). So: players fill the
fullest world with room; when every world is full the next player starts a new one; a world with
nobody in it ends.

### 4.3 The world room

- **Players**: `id, name, look, sock, lastHeard, rejoin token, latest P and V, descriptors sent per
  receiver, per-code rate buckets, strike count, joinOrder`.
- **Join**: validate `hello` (shape, version 4002, name and look; 4004 if broken); a valid `rejoin`
  token for a player who left less than 60 s ago gives the same id ("Sam is back"); otherwise the
  lowest id unused for 60 s. Filter and dedupe the name (§4.5). Send `welcome` with the snapshot
  (§3.4); broadcast `J`.
- **Leave**: close or 10 s without a message → `L` [id, 'quit'|'timeout'] to all; the nids they
  owned stay in `room.claims` for 30 s (the vehicle itself is the clients' business in stage 1,
  §5.8: kept 30 s, then removed out of sight) and their owned things are handed on in stage 2 (§7.7).
  For ownership a dropped socket counts as gone at once (stage 2 hands its cells and player-owned
  things on at the next pass), except the vehicle it was driving (P[14] in mode 5), which stays its
  own for the 60 s rejoin window (others see it stop where the last record left it); the id, name
  and rejoin token wait the 60 s too.
- **Build**: `hello.build` (the game's `VH.VERSION`) is shown in the player list and not enforced;
  the protocol version is what must match.
- **Clock**: `t0` (creation time) and `h0 = 9.0` (morning; a new world always starts in daylight);
  `hours(now) = (h0 + (now − t0) / 60000) mod 24`: one game hour per real minute, the speed of the
  single-player clock (environment.js:421 `dt / 60`). Clients compute it themselves from `clock` and
  their offset; the server sends nothing more.
- **Weather**: the server runs weather.js's own state machine (the same five states, weights, a
  hold of 150–330 s and "never straight from clear to a storm", weather.js:23–33, :152), starting
  clear for the first 4 minutes. On a change it broadcasts `W` [state, 35] and keeps `{ s, from, at }`
  for `welcome`.
- **Interest**: a player's P and V go at full rate to players within 400 m; everyone else gets them
  in `far` once a second (map blips). Events go to "near" (300 m), "owner" or "all" as §3.7 says.
- **Validation of P/V**: numbers in range; speed sanity per mode (on foot ≤ 15 m/s, a vehicle
  ≤ 140 m/s) unless the teleport counter went up (a teleport at most every 3 s); a failing record is
  dropped and counts a strike. The server keeps each player's last good position for the stage-3
  range checks (§8.2), and a short history of P[11] (the weapon in hand and since when) for the
  stage-3 weapon check; more than 5 weapon changes in a second drops the record and counts a strike.
- **Spot claims (`tk` [spotId, gen, nid])**: the server keeps `spots: Map<spotId, gen>` (absent =
  generation 0). A claim whose `gen` equals the spot's current generation wins: the generation goes
  up by one, the claimant becomes the owner of `nid`, and `C` [spotId, gen, id, nid] goes to all. A
  claim with an older `gen` (someone else got there first) gets `C` back with the winner's id and the
  claimant's entry is aborted (§5.8). The spot itself is never "held": the next vehicle that appears
  there is simply the next generation, claimable by anyone. `welcome.spots` lists `[spotId, gen,
  nid|0]` for every spot with a generation above 0 (nid while that vehicle exists).

### 4.4 Limits

| limit | value | on breach |
|---|---|---|
| message size | 16 KB (stage 1 messages stay under 2 KB) | dropped, 1 strike |
| messages | ≤ 12/s averaged over 3 s; a flood bucket of 80 refilled at 20/s (MP-FIX-1: was > 40 in any second, which a Wi-Fi blip's backlog tripped) | over-rate ones dropped; bucket empty → close 4001 |
| malformed JSON / unknown type / bad shape | | dropped, 1 strike; 20 strikes → close 4001 |
| per-event rate | §3.7 | over-rate events dropped (chat: `S` "Slow down a bit: one line a second.") |
| hello | within 5 s, once | close 4004 |
| silence | 10 s with no message | close 4000, `L` timeout |
| players per world | 8 | close 4003 |
| chat line | 120 characters after trimming | cut to 120 |
| name | 3–16 characters | §4.5 |

### 4.5 Names and chat: the filters

**Names**: NFKC-normalise; strip control, zero-width and bidi characters; collapse runs of spaces;
trim; allow only `A–Z a–z 0–9 space _ -`; length 3–16 (pad nothing; too short or nothing left →
"Player <id>"). Run the swear filter; starred letters stay starred ("Bo****ce" style). If more than
half the visible characters are stars the name becomes "Player <id>". Unique in the world,
case-insensitive: if taken, append " 2", " 3" … (cutting the base so the whole stays ≤ 16). The
`welcome` and `R` events carry the final name; the client says so if it differs ("Your name is
shown as Player 4. Change it in the Multiplayer screen.").

**Chat**: NFKC, strip control/zero-width/bidi characters, trim, ≤ 120 characters, then in order:
1. **Personal details**, starred whole: links (`http(s)://…`, `www.…`, anything shaped like
   `word.tld` for common TLDs including .com .net .org .co .uk .io .gg .tv .me .ly .xyz .app, and
   spelled-out "dot com"); e-mail addresses (`x@y.z`, "at … dot …"); phone numbers (7 or more digits
   with optional spaces, dots, dashes, brackets or a leading +, e.g. "07700 900123", "+44 7700
   900123", "0 7 7 0 0 …"); `@handles` of 3+ characters.
2. **Swears and slurs**: matching runs on a folded copy that keeps a map back to the original
   characters — lower case; l33t folded (0→o, 1→i/l, 3→e, 4→a, 5→s, 7→t, 8→b, @→a, $→s, !→i, |→l,
   +→t); separators between single letters removed ("f u c k", "f.u.c.k", "f_u-c*k"); repeated
   letters collapsed ("fuuuck"). A match stars the matched letters of the original (first letter
   kept: "f***").
3. Short words that hide inside clean ones match only as whole words or listed compounds (no
   "Scunthorpe" problem: "class", "assassin", "grape", "therapist", "cocktail", "Dickens",
   "Penistone", "Arsenal", "shitake" … pass).

**The word list** (filter-words.mjs) is data only: entries written as patterns with masked middles
(for example `'f(u)ck'` style groups or character classes), grouped into `swears` (starred), `slurs`
(starred, matched anywhere including inside longer words) and `wholeWord` (short ones). Readable in
a code review without spelling slurs out; filter.mjs expands the patterns.

**Tests** (server/test.mjs, unit part): every list entry in plain, l33t, spaced, dotted, repeated and
mixed-case disguises is starred; the clean corpus above passes unchanged; links, e-mails, phone
numbers and handles in a dozen shapes are starred; names: length, characters, stars, "Player n",
dedupe with " 2" within 16 characters, case-insensitive.

**Mute and Chat off** are the client's (§5.10): the server always relays.

### 4.6 Privacy

No chat is stored or logged; chat lines exist only in the relay buffer of one tick. No IP address is
read or logged by our code (the adapters never touch `CF-Connecting-IP`, `x-forwarded-for` or
`req.socket.remoteAddress`). The only storage writes are the matchmaker's world table and each
world's epoch. The rejoin token is random, kept in memory, and forgotten 60 s after the player goes.
server/README.md says this plainly (and that Cloudflare itself keeps its own platform logs).

### 4.7 Seams for stages 2 and 3 (build the shape in stage 1, fill it later)

- `room.entities: Map<nid, { owner, cell, kind, d, e, at }>` and `room.cells: Map<cell,
  { owner, since }>`, with `ownershipPass(now)` every 500 ms (an empty function in stage 1). Relay
  of `e` records follows the same interest code as P/V.
- `room.claims: Map<nid, ownerId>` (stage 1: claimed spot vehicles and players' own vehicles) is
  the same table later used for "who owns nid"; `room.spots: Map<spotId, gen>` the spot generations.
- `room.events.route(code)` returns 'near' | 'owner' | 'all' | 'server'; stage 3 adds handlers
  (`pv` range and weapon checks, `ko` → `K`, `hu`/`bc` → locks, bags and the bag-claim range).
- `room.positions` (last good position per player) — the stage-3 range checks use it.

### 4.8 What 8 players for 3 hours cost on the free plan

The Cloudflare documentation could not be reached from the design machine. **These are the figures
assumed; server/README.md must check them against the current pricing and limits pages:**
Workers Free: 100,000 Worker requests a day. Durable Objects on the free plan (SQLite-backed classes
only): 100,000 requests a day, 13,000 GB-s of duration a day (billed at 128 MB per active object),
5 million rows read and 100,000 rows written a day, 5 GB stored. WebSocket messages *received* by a
Durable Object count as requests at 20 messages to 1 request (with the Hibernation API); messages
sent are not billed. When a daily limit runs out, further requests fail until 00:00 UTC.

| item | worst case (10 msgs/s each) | typical (~6 msgs/s) |
|---|---|---|
| messages received by the world: 8 × rate × 10,800 s | 864,000 → **43,200 requests** | 518,400 → **25,920 requests** |
| connections: Worker request + matchmaker assign + world fetch, ~10 per player with reconnects | ~240 | ~240 |
| matchmaker reports: per join/leave + 1/min | ~200 | ~200 |
| **requests, total** | **~43,600 of 100,000** | **~26,400** |
| duration: the world awake 3 h × 0.125 GB | 1,350 GB-s of 13,000 | same |
| matchmaker duration (hibernates between calls) | < 50 GB-s | |
| storage writes | < 500 rows of 100,000 | |
| overflow: a second world of 8 doubles the messages and duration | ~87,000 requests | ~52,000 |

So one full world for an evening fits with room to spare; two full worlds for 3 hours is close to
the daily request limit at the worst-case rate. The adaptive rate (§3.10) is what keeps it at the
typical figure; `TICK_HZ` and the idle rates are constants in protocol.mjs (and mp-net.js) so they
can be lowered if the limits change.

---------------------------------------------------------------------------------------------------
## 5. The game client

### 5.1 New files and what each owns

All classic-script IIFEs on `window.VH`, matching the game's style. index.html gets their tags
after `js/debug.js` and before `js/main.js` (index.html:333–334), in this order, and
`css/mp.css` after the other stylesheets. tools/bundle.mjs inlines them like any other file.

| file | owns | stage |
|---|---|---|
| `js/mp-config.js` | `VH.MP_SERVER_URL = '';` (one line, written by `bundle.mjs --server`) | 1 |
| `js/mp-net.js` | `VH.MPNet`: the socket, `hello`/`welcome`, the 100 ms flush and 1 Hz heartbeat (`setInterval`, real time), reconnect and back-off, clock offset, quantise/unquantise helpers, per-second counters of messages and bytes each way (`net.stats`) | 1 |
| `js/mp-profile.js` | `VH.MPProfile`: the online profile under `vicehaven.mp.profile.v1`; outfit presets | 1 |
| `js/mp-puppets.js` | `VH.MPPuppets`: remote players (rig, instanced bodies, weapons, riders, ragdolls, name tags), remote vehicles (every kind), interpolation buffers | 1 |
| `js/mp-ui.js` | `VH.MPUI`: the Multiplayer screen (name, outfit, Advanced → Server), connection banners, chat box and feed, the player list (hold L), the pause menu's Players pane (Mute, Chat on/off), kill feed, join/leave lines | 1 |
| `js/mp-session.js` | `VH.MPSession` = `game.mp`: start/stop, the hooks' targets, story systems off and the free-roam gate set, the clock and weather (with the photo-mode deferral), capturing our own state and events (the `combat.thrown` watch, vehicle shots, prop smashes), the held input and the background step, spot generations and turning spot copies into puppets, respawn and releasing holds, saving the profile and records, routing events | 1 |
| `js/mp-world.js` | `VH.MPWorld`: cells, entity registry, spawning gates, the removal rule (the `vehicles.remove`/`crowd.remove` wrappers), hand-over, refusals and the orphan watchdog, reconciling after a reconnect, events to owners, parked/fixed spots, ride-along and getting out as a passenger | 2 |
| `js/mp-combat.js` | `VH.MPCombat`: PvP hits and checks (on foot, vehicle guns, NPC hits), protection and held players, death and kill feed, NPC targets across players, police per player, hold-ups, player car-jacks | 3 |
| `css/mp.css` | the screen, chat, list, tags, feed | 1 |
| `tools/mp-test.mjs` | multi-page play test (§10.2) | 1 (extended in 2, 3) |
| `docs/MULTIPLAYER.md` | how it works, for the next builder | 1 |

`game.mp` is created at boot (`new VH.MPSession(game)`, §6) and does nothing in its constructor
but store `game`: no DOM, no listeners, no timers. Everything else is built on the first
*Multiplayer* click.

### 5.2 The flow

1. **Title → Multiplayer** (a button after *New Game*; ui.js:227). `mp.openScreen()`.
2. **The Multiplayer screen** (mp-ui): the server address is `localStorage['vicehaven.mp.server.v1']`
   if set, else `VH.MP_SERVER_URL`. With neither: "No server is set up yet. Whoever runs your
   server can put its address under Advanced (see server/README.md)." and the Play button stays
   disabled. *Advanced* (folded): a Server field (`wss://…` or `ws://…`; validated; remembered;
   *Reset* goes back to the built-in one).
3. **Name and outfit** (first time; remembered; *Change* later): a name field checked as the server
   will (3–16, allowed characters; shown live), six outfit presets as cards with colour swatches and
   then the swatches themselves (skin, hair, top, shirt, bottoms, shoes) and Cap / Long hair / Bag
   toggles. Presets use the crowd's palettes (crowd.js:34–38); no preset is Jay's look.
4. **Play** → "Finding a world…" → `MPNet.connect()`; `hello`; on `welcome` → `mp.start(welcome)`;
   on a close before `welcome` → the reason (§5.13) and *Try again*.
5. **`mp.start(w)`** — in this order:
   1. `this.active = true` (from here every hook routes online).
   2. The same opening as `newGame()` (main.js:621–630): waypoint cleared, `input.requestLock()`,
      audio unlocked, shadows, `ui.hideAll()`, `in-menu` off, then `game._resetWorld()`.
   3. Story off (§5.4): missions inert, `missions.completed` set to the **free-roam gate set**
      only (never every id), off-systems stopped and flagged, interaction filter on, phone apps
      filtered; `player.godMode = false`; `input.held = false`.
   4. Our character, **before anything attaches to the model**: `player.name` = the online name;
      `player.model` swapped for a Humanoid in the outfit (crowd look → Humanoid look: jacket = top,
      jacketTrim = top × 0.55, shirt, pants = bottom, shoes; cap / long hair / bag parts added to the
      head and spine with the crowd's own style geometry); Jay's model kept aside to put back on
      leaving. (combat.js:869 `_attachModel` puts the gun on `p.model.joints.elbowR`, so the swap
      must come first.)
   5. The profile (§5.3): money, armour, health 100, stats, `combat.load(weapons)` (which attaches
      the gun to the new model), `activities.load()`, `game.loadSystems(systems)` — `systems.rep`
      is always present (a new profile carries an explicit level-1 record), so Street Rep never
      back-dates from story progress (rep.js:559–562 `_backdate` runs only on `load(undefined)`);
      the challenge records from `profile.records` (§5.3).
   6. Spawn: the Sunloop Shuttle stop (fasttravel.js:49 `STOPS`) nearest to the average position of
      the players already in the world (Civic Plaza if alone), at `game.safeSpotNear(stop)`.
   7. Clock and weather from `welcome` (§5.9); puppets for `welcome.players`; claimed spots.
   8. State `intro` with `ui.showIntro(place + ' · ' + clock, 'Vicehaven Online · <label> · <n> players')`.
   9. `_startPlaying()` → `mp.onStartPlaying()` (no story job starts; a one-time tip:
      "T to talk · hold L for players · Esc opens the menu, but the world doesn't stop").
6. **Leaving**: pause menu → *Leave Multiplayer* (the pause menu's *Quit to Menu*, relabelled) →
   `mp.quit()`: save the profile, `MPNet.close(1000)`, dispose puppets and remote vehicles, put Jay's
   model and name back and `combat._attachModel()` (the gun back in Jay's hand), restore the story
   state (`missions.completed = {}`, `flags = {}`), `challenges.records = challenges._loadRecords()`,
   `input.held = false`, clear the off flags, give weather and clock back to the settings,
   `active = false`, `game.toTitle()`, `ui.setContinue(game._saveInfo())`. Continue then loads the
   story save as before (its `loadSystems` puts the story's Rep and odd-job perks back on Jay).

### 5.3 The profile (decision 3)

`localStorage['vicehaven.mp.profile.v1']`:
```
{ v:1, savedAt, name, look:[…7], money, armor, playerStats:{…}, playTime,
  weapons:<combat.serialize()>, activities:<activities.serialize()>, systems:{ saveKey: … },
  records:{ <challenge id>: <best> } }
```
- New profile: **$1,500**, the pistol with 45 rounds (enough for armour and a box of ammo at Bayline
  Arms), fists; `systems.rep = { level: 1, xp: 0, total: 0, seen: [], tut: [], car: false }` (so
  Street Rep starts at level 1 and never back-dates from the story, §5.2); `records = {}`; everything
  else empty.
- `records` holds the challenge records online (challenges.js keeps them under its own machine-wide
  key, `vicehaven.records.v1`, in single player): `mp.start` swaps `challenges.records` for these and
  `_saveRecords` (challenges.js:246) writes them into the profile while online (§6).
- `systems` holds every world system's `serialize()` (main.js:1223 `saveSystems`) **except** the
  off ones and those that belong to the shared world or the story: `weather`, `airside`, `progress`
  (achievements), the story log, phone texts. That keeps the Sunloop stops found, businesses owned
  and their payday, Street Rep, the Daily Hustles, stashes and stunt jumps found, the fair's tickets,
  prizes and best scores, spray-shop and chop-shop state, odd-job levels.
- Saved by every path that saves the story in single player, because the redirect is in the story
  save itself: `MissionEngine.save()` (missions.js:3430) and `autoSave()` (:3450) return
  `game.mp.saveProfile()` while online, before they read or write anything. That covers
  `game._autoSave()` (the 20 s timer, after money changes, pausing, the pause menu's *Save game*,
  `beforeunload`, `pagehide`, `visibilitychange`) **and the direct callers**: the Gateway Pound
  auction (gateway.js:1908) and a Redline MX lap (gateway.js:1989) call `g.missions.save()`
  themselves, and a mission pass does (missions.js:3023, never online). `_autoSave` keeps its own
  redirect too (main.js:571, before the `noAutoSave` test, so profile saves also run under the
  headless harness). No position or vehicle is saved: you always come back at a shuttle stop.
- Two tabs on one machine share the profile (last save wins) and appear as "Sam" and "Sam 2".
- The story save (`vicehaven.save.v1`) is never read or written while `mp.active`: `save()` and
  `autoSave()` are redirected in missions.js itself (the only file that writes that key),
  `missions.reset()`'s read of the save is skipped online (§6), and nothing online calls
  `MissionEngine.loadSave()` (`autoSave` used to, for its other-tab check: the redirect comes first).
  Leaving restores nothing into it.

### 5.4 Story systems off, free roam on

| system / feature | online | how |
|---|---|---|
| MissionEngine (missions.js) | **off**: no markers, no jobs, no story texts or calls, no cut-scenes, no credits; never saves the story | `missions.update` (:3270), `blips` (:936), `refreshMarkers` (:916, clears markers), `start` (:959) and `_dlcUnlockCheck` (:839) return at once while `mp.active`; `available()` (:787) returns `[]` (so no Daily Hustle asks for a story job or a race, dailies.js:87); `save()`/`autoSave()` go to the profile (§5.3); the `mission` interaction kind is filtered |
| story gates (`missions.completed`) | **only the free-roam ones open**: every gun at Bayline Arms, the pickups, taxi duty, the club's VIP deck. Not opened: anything else, so the fair keeps its Golden Grabber (d19, carnival-games.js:571), the d27 powder store stays bricked up (oldpaloma.js:1690) and nothing else in the world changes for story reasons | `missions.completed` = `mp.freeRoamGates()`, built at start from data: every `shopAfter` in the weapon table (weapons-data.js, arrays flattened: m02, m03, m07, m10, m13, m17, m20, m23, m25, m30, da3), `activities.data.taxiRequires` (m03), the club's VIP job (`vt3_last_call`, club.js:22; exported as `VH.Club.VIP_JOB`, §6), and the `after` of each world-pickup spot (`game.worldPickups.spots`, from the table at worldpickups.js:20–59: the same m-ids plus `turf_1`); `flags = {}`; restored on leaving. Readers that want these: gunshops.js:501/:595/:866, combat.js:752/:922, worldpickups.js:123, activities.js:388, dailies.js:77, club.js:221, phone.js:1257. Readers that must not see story progress are kept away from it: taxi fare lines (activities.js:557 reads `{}` online, so only the fares with no `after` are told: they don't give away the story), Street Rep's back-dating (never runs online, §5.2), achievements (off) |
| radio DJ topical lines | off (they follow story beats: spoilers) | main.js:1185 keeps only lines with no `after`/`flag` online |
| Achievements | **off** (§1) | `mpOff`: no `update`, no `unlock` (achievements.js:152 returns while `mp.active`), no counters (`_bump`, achievements.js:166, returns while `mp.active`, so online near misses, shops and chops never count towards story trophies) |
| Challenges | **on**, records **in the profile** | the records object is swapped for `profile.records` at start and back at quit; `_saveRecords` (challenges.js:246) writes into the profile while online |
| Street Rep | **on**, from the profile; health and armour perks **off online** (§1) | `rep.perk(id)` (rep.js:181) returns 0 for `health`/`armor` while online, and odd jobs' mastery vitals (oddjobs.js:1192 `_applyVitals`) count 0 online, so every player has 100 health and 100 armour at most; the Rep pane marks those two perks "story game only" |
| Story log, pause *Story so far*, *Job log*, *Progress* | **off** | pause menu buttons hidden online; storylog `mpOff` |
| phone | Hustles, Rep, Jobs, Bank, Map, Wharf **on**; Messages and Story **off** | phone.js:941 grid skips `game.mp.hiddenApps`; the Jobs app lists no story or mission jobs (its job rows come from `missions.markers`, phone.js:1282, which are cleared online) |
| the "Too dark?" tip (main.js:1342–1351) | not shown online (it says "Press T to switch to daytime", and online T talks and the daytime switch is off) | the tip's condition gets `&& !(this.mp && this.mp.active)`; the one-time online tip (§5.2 step 9) mentions Settings → Graphics → Night brightness instead |
| street races, Dex's list, bounties, turf wars | **off** (mission jobs) | their markers come from the mission engine (off); `activities.blips` (:632) shows only the taxi fare |
| taxi fares, stunt jumps, lost lanterns | on | activities.js unchanged |
| Airside, AirportLife, Cabin, AirportHavoc, PlaneSteal | **off** (§1) | `stop()` after `_resetWorld`, `mpOff = true`; `cabinControls` interaction filtered |
| Airfield, Terminal, Fort, Ambient, Encounters, OddJobs, Stashes, WorldPickups, Properties, Rep, Dailies, Stores, SprayShops, GunShops, ChopShops, Carnival, FastTravel, Club, Challenges, district systems | **on** | unchanged, except: FastTravel's clock skip (fasttravel.js:942) is skipped online; Carnival rides hide the rider's puppet (§5.7); stage 2/3 adapt the NPC-spawning ones (§7, §8) |
| WorldPickups, Stashes | on, **per player** | each player's own pickups and stashes (their profile's), like personal loot: two players can each take the first-aid kit in the same alley. Said in docs/MULTIPLAYER.md |
| Weather | **server-driven** | §5.9 |
| Debug console (F8) | overlay on; commands limited to `help pos fov quality colliders clear` (so no `god`, `give`, `money`, `tp`, `time`) | debug.js:154 refuses the rest online ("Not in Multiplayer"); `mp.start` clears `player.godMode` |
| Settings | all work; online: **Difficulty** counts as Normal for everyone (player.js:31), **Slow motion** off, **Always daytime / Time of day / Weather** ignored (shared world: the settings screen shows "Online: the world's own" under them) | hooks §6 |
| `game.slowmo` (shots, the weapon wheel at combat.js:1229) | off | main.js:1216 returns while `mp.active` |

The interaction filter (interaction.js:56) skips items whose `kind` is in
`mp.blockedKinds = { mission, cabinControls }` (the set is data in mp-session.js; stage 3 adds the
store counter while a hold-up is on, §8.6).

### 5.5 The pause rule (decision 9) and every screen that used to stop the world

Online, nothing local stops the shared world, and our own character keeps existing in it: our
game goes on simulating **everything it owns** (our body, our car, our grenades, rockets and fires,
and from stage 2 our street life, our police and our chase) behind every menu. Only our hands are
held. `game.mpHold` (a field MPSession keeps up to date each frame; undefined in single player) is
true whenever our own controls are not ours: the pause menu, the map, the phone, photo mode, the
chat box, a ui dialog.

**Holding the controls: `input.held`.** `input.enabled` can't do it: the map keeps it true
(main.js:1270–1284, because the map pans with WASD through its own listener, mapview.js:936) and
the keyboard only queues presses while it is true (input.js:166), so turning it off would also stop
M from closing the map. So input.js gets one new field, `held` (false, and never set, in single
player): while it is true `down()` (input.js:312) and `moveVector()` (:334) and `lookVector()`
(:359) report nothing, `consume()` (:321) returns false and leaves the queue alone, and
`takeMouseDelta()` (:364) returns zero. MPSession sets `input.held = true` only around the
simulation it runs for a held screen (`mp.background`, below) and false straight after, so the map,
the phone and the menus read their own keys as today, and a press made on the map (Space, E, Q) is
still cleared by `closeMap` (main.js:1291). The chat box does what the phone does (phone.js:339):
`input.enabled = false` while it is open (its keys go to its own text field, which input.js ignores
anyway, input.js:150), back to `state === 'playing' || state === 'dialog'` when it closes. A
vehicle we drive brakes to a stop instead of coasting (vehicles.js:167 with `game.mpHold`: accel −1
while rolling forward faster than 0.5 m/s, then 0, handbrake below 2 m/s, steer 0); an aircraft reads
no input (vehicles.js:155 `playerControls` sees nothing held) and flies on with its attitude and
throttle — you were warned.

| state | single player | online |
|---|---|---|
| playing | simulates, draws | the same, plus `mp.frame(dt)` |
| dialog (a ui dialog) | simulates, draws, but `combat.update` and challenges only run in 'playing' (main.js:1003–1010) | the same, plus `combat.update(dt)` under `input.held` (our grenade doesn't hang in the air while a dialog is up) and `mp.frame(dt)` |
| paused (pause menu) | nothing moves, redraws on change (main.js:1018) | `mp.background(dt, 'paused')` every frame: the world moves behind the menu (and is drawn); the flag `away` is set |
| full map (main.js:989) | the game holds still | `mp.background(dt, 'map')` before the map frame: everything but the camera, the HUD and the 3D render |
| phone (main.js:994) | holds still | `mp.background(dt, 'phone')` |
| photo (main.js:1015) | nothing simulates | `mp.background(dt, 'photo')` then `photo.frame(dt)`: the world moves; the clock driver pauses while the panel is open, so the photo's own time and weather stand until it closes; a server weather change that arrives meanwhile is applied on close (§5.9) |
| chat box | — | the game keeps running (the playing branch) with `input.enabled = false`; `mpHold` while typing |
| intro (2.2 s fade-in) | simulates | the same |

`mp.background(dt, how)` is, in order:
1. `input.held = true`;
2. `game._simulate(dt, true)` — vehicles (ours and the AI's controllers), our body, the scheduler,
   the knock-out timer;
3. `combat.update(dt)` — our thrown grenades, molotovs and rockets (also the tank's shells and the
   aircraft rockets, which live in `combat.thrown`), fires, pickups, reloading
   (combat.js:1053–1100); its own firing and the weapon wheel read nothing while held, and its
   firing gates on `state === 'playing'` (combat.js:1110, :1137) anyway;
4. `game._waterRescue(dt)` (a car rolling into the bay with nobody at the wheel still puts us on
   the shore); the rest of `_tickExtras` (tips, the waypoint) waits for play;
5. `input.held = false`;
6. for 'paused': `game._drawGameplay(dt, false)` (camera, world, environment, traffic, crowd,
   police, every non-off system, HUD, render: main.js:1674 with the systems gate at :1708 opened
   online); for the others (they draw their own screen): `vehicles.update(dt, alpha, p.pos)`,
   `player.updateVisual(dt, alpha, pitch)`, `world.update`, `environment.update`,
   `traffic.update`/`crowd.update`, `police.update` and each non-off system's `update`, no camera,
   HUD or 3D render;
7. `mp.frame(dt)` for the map, the phone and photo mode (without name tags); under the pause
   menu it already ran inside `_drawGameplay` (the main.js:1707 hook), so it isn't run twice.

**Systems that gate themselves on 'playing'.** Two of the free-roam systems stop their own
simulation outside 'playing'/'dialog', which would freeze things other players watch: Ambient
(ambient.js:240 returns unless playing or dialog: its chase car stops dead) and OddJobs
(oddjobs.js:523 runs `_step` only in 'playing': the patient, the fire, the gang). Each gate gets
`|| (g.mp && g.mp.active)`. The other `state === 'playing'` tests in free-roam code (39 sites) are
input or start gates (a card that opens on a key, a hold-up that can start, a text that can arrive,
the music of the club and the fair) and should stay shut behind a menu; the ones that only hold our
own timers (the encounter countdown, encounters.js:812; the fort's alarm check, fort.js:1795; the
bus-stop queue filler, fleet.js:1601) may pause too, because what they make is made later, not
frozen in front of anyone. Challenges (main.js:1009) stay held: a challenge is ours alone, and its
car brakes as above.

Slow motion is off (above). Nothing online fast-forwards time: the shuttle's clock jump is skipped,
the debug `time` command is refused, and the clock driver overrides every local `setTime` within a
frame (photo mode excepted, above). There is no sleeping or skipping in free roam.

### 5.6 Our own state, and ticks

`mp.frame(dt)` (every frame; also from `game.advance()` so tests run it):
1. **Capture** (every fixed step it reads, no allocation): P from `player.pos/vel/heading/state`,
   `crouched`, `sprinting`, `aiming`, `combat.weapon.id`, `reloading`, `_recoil > 0.6` (fired),
   `_meleeSwing > 0.9` (swing), `climb.t`, `parachute`, `dancing`, `health`, `armor`, camera
   pitch/yaw; mode 8 while `player.frozen` or `game.frozenControls`; mode 9 on a fair ride
   (`carnival.session.def.kind === 'ride'`); the teleport counter goes up when the position jumps
   more than 15 m in one fixed step. V from `player.vehicle` when driving.
2. **Decide the rate** (§3.10) and, when due, hand the latest P, V, owned things and queued events
   to MPNet (one object reused; MPNet's flush serialises it every 100 ms of real time, so several
   game-time ticks between flushes collapse into one message and the server's rate limit can never
   trip in a sped-up test).
3. **Apply received** batches (queued by MPNet's `onmessage`; applied here, once per frame).
4. **Update puppets** (§5.7) and **name tags**.
5. The **clock** (§5.9).

Events are queued from the game's own events wherever they exist, so little in combat or vehicles
needs to know about the network for stage 1:
- `vehicles.beginEnter` (vehicles.js:602, wrapped) → `en` (and `tk` when the vehicle stands on a
  spot, §5.8); `vehicle:enter` → mode 5 and the vehicle's D; `vehicle:exit` → `ex`;
- on foot: a `gunshot`/`combat:ray` pair → `sh` (`combat:ray` is emitted only by `_fireHitscan`,
  combat.js:1597);
- **the vehicle guns**, which trace by themselves and emit no `combat:ray`: the tank's coaxial
  machine gun (tank.js:544–563) and the aircraft guns (aircraft.js:1287 `_fireGun`) each get one
  line at the end, `if (g.mp && g.mp.active) g.mp.vehicleShot(this, 'tankmg' | 'airgun', muzzle,
  end, hit)` → `sh` (and in stage 3 a `pv` when `hit.type === 'remote'`, §8.2). (Emitting
  `combat:ray` there instead would change single player: holdup.js reads it for the shop camera.)
- **projectiles**: every frame `mp.frame` looks through `combat.thrown` for entries it hasn't seen
  (a `WeakSet`; nothing allocated per frame) and queues a `pj` for each new one made by us (`owner`
  is 'player', or the vehicle we drive; position and velocity from `pos`/`vel` of a `Thrown`,
  combat.js:99, or `p` and `d × speed` of a `VH.Rocket`, aircraft.js:1743). That one rule covers
  the thrown weapons (`_throw`, combat.js:1798), the launchers (`_fireProjectile`, :1669), the
  tank's shell (tank.js:535) and the aircraft rockets (aircraft.js:1319), which push `VH.Rocket`s
  straight into `combat.thrown`, and anything added later; no combat method is wrapped for it;
- `explosion` → `fx` 'x' when its source is us, our projectile or the vehicle we drive
  (feedback.js:122 emits it with that `source`); a burst of fire → `fx` 'f';
- `vehicle:smash` (vehicles.js:372) for the vehicle we drive → `fx` 's' [x, y, z of the prop, its
  `propType`] (receivers knock over the same prop, §5.7);
- chop-shop sale and removal of our vehicle (`vehicles.onRemove` for our `vnid`) → `vg`.

Wrappers are installed at `start` and removed at `quit`.

### 5.7 Puppets

**Remote players** (mp-puppets.js):
- Body: a rig-only `VH.Humanoid({}, { rigOnly: true })` per player (no meshes), animated with the same
  state object Jay's `updateVisual` builds (player.js:837–862: speed, grounded, vy, crouch, aim,
  reload, climb, sprint, backwards, land, lookPitch, weaponPose, recoil, swing, dance, handsUp),
  filled from the interpolated P. All remote bodies are drawn by **one more `CrowdRenderer`** with
  `max = 8` (exported from crowd.js, §6) and its own palette: about 14 draw calls plus the shadow pass
  for every remote player together. The rig root is added to the scene (it has no meshes) so that
  attachments render: the weapon (`VH.WeaponModels.build(id)` on the right forearm with the crowd's
  grip, crowd.js:27 `GRIP`), the parachute canopy (the same geometry player.js:869 builds).
- Visible to 300 m (the crowd stops at 115 m); hidden in a car (as Jay is: player.js:771), posed
  on a bike or an open fleet vehicle (kart, tractor …) through the vehicle's own `poseRider` with an
  object `{ model: rig, aiming, weaponPose, _recoil, aimYaw }` (bikes.js:893, fleet.js:1316; both
  read `game.cameraRig.yaw` for the drive-by arm today, bikes.js:915 and fleet.js:1333, and both
  take `aimYaw` instead when the object has one, §6), and hidden on a fair ride (the tag reads
  "Sam · on the Wonder Wheel", pinned over the ride's entrance).
- Knocked or dead: the puppet starts its own `VH.Ragdoll` with the streamed velocity (and the hit
  direction from `ko`), and its pelvis is pulled towards the streamed position, so it ends where the
  owner's body ends. Thrown off a bike (flag 512): the same.
- Getting in: on `en` the observer opens the door (`vehicles.entry.door(v, side)`, entry.js:220:
  `target = 1, closeIn = 0.8`) if it has that vehicle, and the puppet walks there by the stream; in
  mode 5 it is hidden (car) or seated (bike). On `ex`: `entry.exitDoor(v, side)` (entry.js:287).
- **Name tag**: one absolutely positioned HTML element per player in a container over the canvas
  (no draw calls): name, a "…" while typing, "(away)" in a menu, a shield while protected, wanted
  stars (stage 3), a muted icon. Projected each frame from the head joint (over the roof when in a
  car); opacity 1 to 60 m, fading to 0 at 150 m; hidden when a 4 Hz camera→head ray through the
  world colliders (`physics.raycast(…, { flags: VH.COLLIDE.CAMERA })`) is blocked, or when off
  screen. Styles only change when a value changes.

**Remote vehicles**: a real vehicle of the right type through `vehicles.spawn(type, x, z, yaw,
{ color, seed, persistent: true, role: 'remote' })`, so it has its own model, lights, siren, horn,
damage, doors, engine voice and LOD like any other; then `v.driver = 'remote'`, `v.puppet = <its
buffer>`. `vehicles.fixedUpdate` (vehicles.js:146) calls `v.puppet.fixed(v, dt)` instead of
`v.fixedUpdate(dt)` for a puppet: it copies `pos → prevPos`, `yaw → prevYaw` (and `q → prevQ` for
aircraft), sets pos/yaw/pitch/roll/vel/steer from the buffer, derives `vF`, `vL`, `ax`, `aL`, spins
the wheels, and runs `v._engine(dt)` and the visual-suspension part of `_afterStep` (vehicle.js:538)
for the right sounds and body roll. It never runs `explode()` by itself: when V says wrecked, the
puppet calls a visual-only path (model damage 1, lights off, `vehicleFeedback.explosion` for the
blast effects and the owner-side physics of §7.6). Per kind: aircraft set `q` from yaw/pitch/roll,
`flying`, `throttle`, `gearDown`; helicopters the rotor; the tank `turretYaw` and `gunPitch`
(tank.js:511); bikes `lean`, `wheelie`, `stoppie`, `fallen`; police models `siren`; buses and the
other fleet vehicles are plain V. Lights: V's headlight bit, else the usual night rule (vehicle.js:613
already lights any vehicle with a driver at night).

**Street props a remote vehicle knocks over**: puppets skip the static collisions in which a
driven car smashes lamp posts, bins and hydrants (vehicles.js:240–265, `_smash` :364), so the
driver's game sends `fx` 's' (§5.6). A receiver looks up the prop collider at that point
(`physics.query` within 0.6 m, same `propType`, not yet `disabled`) and does what `_smash` does to
it, without the car's part: `col.disabled = true; col.flags = 0; world.props.smash(col, puppet)`
(props.js:387), so the post falls the same way on every screen and nobody drives into an invisible
standing one. A prop already down on the receiver (it hit it itself) is left alone.

**Interpolation** (one ring buffer of 8 samples per puppet, preallocated):
- At `renderTime` (§3.9) find the two samples around it; Hermite on position using the sampled
  velocities, shortest-arc lerp on angles, lerp on the rest; flags and mode from the newer sample.
- Beyond the newest sample, extrapolate with its velocity for up to 250 ms, then hold.
- **Snap** (no smoothing) when the teleport counter changes (with a dust puff at both ends), when
  the error is over 5 m on foot or 10 m in a vehicle, or after a gap of 1 s.
- Ground: a puppet in mode 0 has its feet put on `physics.groundHeight(x, z, y + 0.5)` when within
  0.3 m of the streamed y (no floating on stairs).

### 5.8 Collisions with puppets, and whose car is whose

- **Your body vs theirs**: `player.dynamicResolver` (main.js:211) also pushes Jay out of remote
  players' circles (radius 0.3 m, the same as crowd agents): one call to `mp.resolvePlayer` in that
  lambda. Their game does the same against your puppet.
- **Your car vs their car**: puppets are in `vehicles.list`, so `_collidePairs` finds the contact;
  `_resolvePair` (vehicles.js:401) treats a puppet as **kinematic**: the position correction and the
  impulse (computed with both real masses, so a bus still shoves a scooter) are applied to the
  non-puppet only, and a puppet is never damaged (vehicles.js:484). Each driver's game does the same
  against the other's puppet, so both see the contact, ~one tick apart. Pairs of puppets are skipped.
- **Your car vs a remote player on foot**: your car passes through their puppet on your screen;
  their game sees your car's puppet hit them (`vehicles.resolvePlayer`, vehicles.js:493, already
  iterates `vehicles.list`) and knocks them down. Stage 3 adds the damage and credit (§8.3).
- **Your shots**: stage 1 bullets hit nothing remote (their tracers are drawn on every screen).
  Stage 3 adds remote players to `combat.trace` (§8.2).
- **Taking someone's car**: stage 1 — a vehicle with `v.puppet` is never offered by `findEnterable`
  (vehicles.js:566). Stage 2/3 add ride-along and car-jacks.
- **Parked and fixed-spot vehicles** (stage 1): spots are laid out identically on every machine
  (vehicles.js:769 `_buildParkingSpots`, from the street plan; `addFixedSpot` at boot by
  airfield.js, fort.js, fleet.js, district builders). Each gets a content id (§7.5) and each game
  keeps the spot's **generation** as the server last said (`welcome.spots`, every `C`; 0 if never
  claimed). A copy a game streams at a spot belongs to that spot's current generation.
  - Getting into one sends `tk` [spotId, gen, nid] (a fresh nid of ours); the server answers `C`
    [spotId, gen, ownerId, nid] to everyone (§4.3), and every game moves the spot to gen + 1.
  - Every other game turns its own copy at that spot (the kerb spot's `s.vehicle`, or the fixed
    spot's `s.v` while it stands within `r` of the spot) **into the puppet** of that nid: same
    object, same place, nothing pops. The conversion sets `v.puppet`, `v.driver = 'remote'`,
    `v.role = 'remote'` and `v.persistent = true`, so neither `_streamParked` (vehicles.js:805–811
    removes non-persistent `role 'parked'` cars more than 150 m from *us*) nor traffic.js's
    far-and-unseen rule can take it away while its owner drives it round the town; a fixed-spot copy
    is also **detached from its spot** (`s.v = null; v.fixedSpot = null`), so `_streamFixed`
    (vehicles.js:845–866) never resets its `persistent` (:856–859) and simply refills the spot by its
    own rule once nothing stands within `r` of it and nobody here is looking. A kerb-spot copy keeps
    its `s.vehicle` link, so its spot stays filled while it exists (`vehicles.remove` frees it,
    vehicles.js:102–103). A game that has no copy there builds the puppet from D and links it to the
    spot the same way.
  - The claimant's own vehicle gets the same treatment on its game (persistent, detached from a
    fixed spot), see "Leaving your car" below.
  - Two players at the same car send the same `gen`; the second gets `C` with the first's id: their
    entry is aborted (`entry.abort`) with "Someone beat you to it", and their copy becomes the
    winner's puppet.
  - **Refilled spots**: once the vehicle has gone from its spot, each game refills the spot with a
    fresh copy as in single player, but only while *no* player is close or looking (the fixed-spot
    refill test, vehicles.js:851, also asks `mp.spotWatched(s)` online: any player within 25 m, or
    seeing the spot from within 160 m, by P[10]'s view cone). That copy is the next generation:
    anyone can claim it, and it gets a nid of its own (no "Someone beat you to it" from the old
    claim, and never two vehicles with one nid). Games refill at slightly different moments; that
    is invisible, because an untouched copy isn't networked, and a claim of it reaches a game that
    hasn't refilled yet as a puppet built from D on a clear spot.
  A traffic car (stage 1, unshared) has no spot: others simply see a new car appear under the
  player, which stage 2 fixes.
- **Leaving your car**: it stays yours. A vehicle becomes networked (gets a nid) when you first
  drive it, and from then on MPSession keeps it `persistent` so traffic.js never removes it by its
  single-player rule (traffic.js:707–719): it sets the flag when the vehicle becomes networked and
  again on every `vehicle:exit` (getting out recomputes it from `missionOwned || keep`,
  vehicles.js:723, :752, bikes.js:999; `keep` itself is not used, because the chop shop refuses a
  `keep` car, chopshops.js:844), and it detaches a fixed-spot vehicle from its spot as above. A
  standing car sends nothing until it moves. MPSession removes it itself (`vg` [nid, 'gone']) once
  it is more than 300 m from you, more than 150 m from every other player and out of everyone's
  view (`seenByAnyone`, §7.4), or when you get into another car and the old one is more than 150 m
  from everybody. Every puppet goes with it, out of sight.
- A player who leaves the game: their car's puppet stays put for 30 s (someone may be looking at
  it), then is removed when nobody within 150 m can see it. Stage 2 hands it to the cell owner
  instead (§7.7).

### 5.9 The clock and the weather

- Each frame: `hours = (h0 + (serverNow − t0) / 60000) mod 24`; `env.freeTime = true;
  env.setTime(hours); env.freeTime = false` (environment.js:300: `freeTime` bypasses *Always
  daytime*), then `world.setNightFactor(...)` (main.js:1705 only does it while the clock runs). With
  `env.clockRunning = false` online (main.js:658 and :472 guarded), nothing else moves the clock.
  `setTime` recomputes lighting (cheap, the game already calls it every frame while the clock runs);
  the env map regenerates at most every 2 s as now (environment.js:424).
- Weather: `weather.netState(name, blendSeconds)` — a new method in weather.js (§6): sets
  `netControlled = true`, `fixed = true` and calls `setState`; `_followSetting` (weather.js:132)
  does nothing while `netControlled`. MPSession keeps the server's latest weather `{ s, from, at }`
  (from `welcome`, then every `W`) and applies it with `applyWeather()`: `netState(s, blend)` with
  the blend already done if the change was more than 35 s ago, else the remaining part of the 35 s.
  On `welcome` and on `W` it applies at once, **except while photo mode is open**: photo mode keeps
  the sky still and puts back the weather it found when it closes (photomode.js:330–343), which
  would undo a change that came in meanwhile. So a `W` during photo mode only updates the record,
  and `closePhoto()` (main.js:1308) calls `mp.onPhotoClosed()` after `photo.close()`, which runs
  `applyWeather()` (and the clock driver takes the time back on the next frame). `quit()` clears
  `netControlled` and calls `_followSetting(true)`.
- The club's beat (club.js, 124 BPM) and the fair's idle cycles may be driven from `serverNow`
  instead of local time so dancers and rides look the same on every screen (stage 2 polish, §7.10).

### 5.10 Chat, the player list, mute, the kill feed

- **Opening the chat**: the keys bound to *Daytime* (T by default) via the `daytime` action
  (main.js:1058 hands it to `mp.openChat()` online) or **Enter** (mp-ui listens to `input:key`; it
  ignores an Enter if the game wasn't already `playing` on the previous frame, so the Enter that
  resumes from the pause menu doesn't also open the chat). A text box appears over the feed with
  focus; pointer lock is kept; `mpHold` is on; `input.enabled = false` while it is open, as the
  phone does (§5.5), and input.js ignores keys typed into it anyway (input.js:150).
  **Enter** sends (empty: just closes), **Esc** cancels. Esc also ends pointer lock (browsers keep
  Esc), so the `input:lockchange` handler (main.js:405) skips the pause menu if the chat closed in
  the last 500 ms and shows "Click the game to capture the mouse" instead.
- Client checks before sending: trim, 1–120 characters, not the same text as the last line within
  10 s. The server filters; what comes back is shown. Your own line is shown when it comes back
  (so you see it as others do).
- **The feed**: the last 8 lines, bottom left above the radar, each fading 12 s after it arrived
  (all lines show again for as long as the box is open). Player lines "Name: text" in the player's
  outfit colour; system lines (joins, leaves, renames, "World full", weather news) in grey italics.
- **Chat on/off**: in the Multiplayer screen and the Players pane; stored in
  `vicehaven.mp.prefs.v1`. Off hides every player-written line (and the box); system lines stay.
- **Player list**: hold **L** (fixed key, mp-ui reads `input:key` for KeyL; pad: hold D-pad right).
  Name, outfit colour chip, world label, "away"/"typing", heat (stage 3), ping. Shown while held.
- **Players pane** in the pause menu (online only): the same list with a **Mute** toggle per player
  (session only: muted ids' chat lines are dropped on receipt) and the Chat on/off switch.
- **Join/leave**: "Sam joined" / "Sam left" / "Sam lost connection" / "Sam is back" in the feed.
- **Kill feed** (stage 3, top right under the notification stack): "Sam took out Alex" with the
  weapon's icon, 6 s each, 4 at most.

### 5.11 Minimap and map

`game.blips()` (main.js:1245) gets `mp.blips(out)`: one `{ x, z, type: 'player', heading,
label: name, letter: initial, color }` per remote player (from `far` beyond 400 m), flashing when
wanted (stage 3). minimap.js gets a `player` glyph (an arrow in a white ring) in `GLYPHS`
(buildSprites, minimap.js:754) and draws `bl.letter` on it (already supported, :2044) and `bl.color`
as the ring's tint. The full map uses the same blip list and draws it with the minimap's own
`_drawBlip` (mapview.js:2154), but names and files each blip by its own `TYPES` table
(mapview.js:73), where an unknown type falls back to `TYPES.mission` (:1144, :1315) and would list
players as "Story job". So mapview.js gets a `player` entry, `{ name: 'Player', cat: 'always',
edge: true, labelAt: 0, tip: 'Another player in your world.' }` (data only; no player blip exists in
single player), and its list puts `player` blips under "Now" with the other live things (:1144).

### 5.12 Death and arrest online (stage 1 rules; stage 3 adds PvP)

- Knocked out (any cause): after the same 5 s, `mp.respawn()` instead of main.js:1651–1666: the
  nearest `hospital_front` place (§1), **$50** (or what you have), health 100, ammo kept, no
  `resetCars()` (the world is shared), `combat._clearCharges` effect via `onHospital` with ammo
  restored, a notification "Patched up at <place>", the teleport counter up. Spawn protection starts
  (stage 3 uses it).
- `mp.respawn()` also **lets go of anything that was holding us**: `gunShops._closeCard()`
  (gunshops.js:579; the card closes itself only on a state change, police heat or a key, :662, and
  `player.spawn`/`respawn` don't touch `frozen`, player.js:130, :746), then `player.frozen = false`,
  `player.keepPresses = false`, `game.frozenControls = false`, `interaction.enabled = true`. Nothing
  else survives a knock-out that should keep them: the spray-shop and chop-shop jobs end when the
  player is no longer in the car (sprayshops.js:628, chopshops.js:900), the stall games and the club
  dance end on damage or death, and the shuttle trip is a few seconds of fade.
- Arrested (main.js:1469): unchanged except `resetCars()` → `mp.resetCars()` (below). The fine
  stays the single-player rule (8 %, $100–$2,500): the police are local to you.
- `game.resetCars()` (main.js:1506) → `mp.resetCars()` online: remove only what your game owns and
  nobody else can see, never puppets; your police are reset as before.

### 5.13 Connection trouble

| what | the player sees | the game does |
|---|---|---|
| no address | "No server is set up yet …" | Play disabled |
| can't connect / DNS / refused | "Can't reach the server at <host>." *Try again* / *Back* | nothing started |
| 4002 | "Your game is older (or newer) than the server. Get the latest copy." | |
| 4003 after 3 tries | "Every world is busy right now. Try again in a minute." | |
| 4004 | "The server didn't accept your name or outfit." | back to the screen |
| in play: socket closed, or no `s` for 5 s | banner "Connection lost: reconnecting (2)…" | keep playing locally (your body, your car); puppets freeze after 1 s and fade out after 3 s; reconnect after 1, 2, 4, 8, 15 s (+ up to 0.5 s random), sending `rejoin` and `world` |
| reconnected | banner gone, "Back online" | rebuild puppets from `welcome`; resend your vehicle's D |
| 5 failed tries (~30 s) | dialog "Lost the server." *Keep trying* / *Leave Multiplayer* | `quit()` on Leave |
| 4001 | "Disconnected: too many messages." | `quit()` |
| 4005 | "The server is restarting. Reconnecting…" | as a lost connection |
| a hidden tab | (when back) "Reconnected" if it had been dropped | 1 Hz heartbeat while hidden; MPNet sets P flag 4096 (hidden) in every record it sends while `document.hidden` (its own `visibilitychange` listener, added at start), so the server can tell a stopped game from an open menu (flag 64), §7.7 |
| stage 2: back after a drop | as "reconnected" | the street life is reconciled by nid before anything is sent (§7.7): nothing it owned is kept twice, nothing is lost |

### 5.14 Inert until Play (decision 10)

- No socket, timer, listener, DOM or allocation exists before `openScreen()`; the hooks are
  property checks (`this.mp && this.mp.active`), plus two pieces of plain data that single player
  never reads differently: `input.held` (always false) and the `Club.VIP_JOB` and mapview `player`
  table entries.
- `quit()` removes everything `start()` added: the interval(s), `input:key` and event listeners,
  the wrappers on combat methods, DOM, puppets and their renderer (removed from the scene), remote
  vehicles. A test (§10.3) checks that a session followed by single player leaves no extra scene
  objects or listeners and that smoke still passes.

---------------------------------------------------------------------------------------------------
## 6. Every hook into existing code

Each hook is small and local, guarded so that single player takes the old path. "Online" below means
`g.mp && g.mp.active` (in main.js `this.mp && this.mp.active`). Shared files (index.html, main.js,
minimap.js, mapview.js, achievements.js) are edited by one agent at a time with a re-read first
(COMMON.md). A **wrapper** is installed on an instance by `mp.start()` and removed by `mp.quit()`:
it changes no file.

### Stage 1

| file:line | today | change |
|---|---|---|
| index.html:333–334 | `debug.js`, `main.js` tags | insert the `mp-*.js` tags (§5.1) between them; a `<link>` for css/mp.css with the other stylesheets |
| tools/bundle.mjs (after inlining) | — | `--server <ws(s)://…>`: validate it, then replace the exact text `VH.MP_SERVER_URL = '';` inside the inlined js/mp-config.js with the quoted address (JSON.stringify); fail loudly if the marker is missing |
| main.js:211–214 | `dynamicResolver` pushes Jay out of the crowd and cars | also `if (this.mp && this.mp.active) this.mp.resolvePlayer(pos, r, y0);` |
| main.js:227 (ui actions) | `newGame`, `resume` … | add `multiplayer: () => this.mp && this.mp.openScreen()` |
| main.js:317 | `if (VH.PhotoMode) this.photo = …` | next line: `if (VH.MPSession) this.mp = new VH.MPSession(this);` |
| main.js:405 | lock lost while playing → `pause()` | add `&& !(this.mp && this.mp.keepLock())` (chat just closed with Esc) |
| main.js:413 | `player:died` → "Knocked out" notification | first line: `if (this.mp && this.mp.active && this.mp.onDied(e)) return;` (stage 3 words the PvP case) |
| main.js:472 | `settings:changed` sets `clockRunning` | add `&& !(this.mp && this.mp.active)` to the condition |
| main.js:571 `_autoSave()` | saves the story | first line (before the `noAutoSave` test at :572): `if (this.mp && this.mp.active) return this.mp.saveProfile();` |
| main.js:658 `_startPlaying` | `clockRunning` from settings | online: `false` |
| main.js:673 | `if (this._continuing) {` … story auto-start | before it: `if (this.mp && this.mp.active) return this.mp.onStartPlaying();` |
| main.js:749 `pause()` | pause meta | after it: `if (this.mp && this.mp.active) this.mp.onPause();` (away flag, Players pane, labels) |
| main.js:757 `resume()` | | `if (this.mp && this.mp.active) this.mp.onResume();` |
| main.js:770 `quitToTitle()` | | first line: `if (this.mp && this.mp.active) return this.mp.quit();` |
| main.js:881–887 `advance()` | test stepping | after `crowd.update`: `if (this.mp && this.mp.active) this.mp.frame(FIXED_DT);`; :882 and :887 as :1708/:1713 below |
| main.js:989–1001 | map and phone frames hold the game | before each frame call: `if (this.mp && this.mp.active) this.mp.background(dt, 'map')` (or `'phone'`) |
| main.js:1003–1010 | `_tickExtras`; `combat.update` and challenges only in 'playing' | the `else input.takeMouseDelta();` branch (state 'dialog') also runs `if (this.mp && this.mp.active) this.mp.heldCombat(dt);` (`combat.update` under `input.held`, §5.5) |
| main.js:1015 | `case 'photo': this.photo.frame(dt)` | `if (this.mp && this.mp.active) this.mp.background(dt, 'photo');` first |
| main.js:1018 | `case 'paused'`: redraw on change | `if (this.mp && this.mp.active) { input.takeMouseDelta(); this.mp.background(dt, 'paused'); break; }` first |
| main.js:1058 | `daytime` → `toggleDaytime()` | online: `if (inp.consume('daytime')) this.mp.openChat();` instead |
| main.js:1062 `toggleDaytime()` | | first line: `if (this.mp && this.mp.active) return;` |
| main.js:798 `_storyStats()` | story rows for Statistics | first line: `if (this.mp && this.mp.active) return [];` (the free-roam gates are set online, §5.4, and the story rows mean nothing there) |
| main.js:1584 and the free-roam notices that name Jay | "Jay swam back to shore." … (43 strings in 20 files: fasttravel, carnival*, holdup, phone, properties, oddjobs, encounters, activities, photomode …) | a helper `VH.util.heroName()` → 'Jay' in single player, the online first name online; stage 1 does the ones a player meets often (the shore and unstick toasts, the shuttle, the fair, hold-ups, the phone), the rest as they are touched |
| main.js:1185 `_djLink` | topical lines first | online: `open` keeps only lines with no `after`/`flag` |
| main.js:1216 `slowmo()` | | first line: `if (this.mp && this.mp.active) return;` |
| main.js:1308 `closePhoto()` | puts the pause menu back | after `this.photo.close();`: `if (this.mp && this.mp.active) this.mp.onPhotoClosed();` (the server's weather back, §5.9) |
| main.js:1342 (`_tickExtras`, the "Too dark?" tip) | "Press T to switch to daytime" | add `&& !(this.mp && this.mp.active)` to the condition |
| main.js:1245 `blips()` | systems' blips | `for (const s …) if (s.blips && !s.mpOff) …`; then `if (this.mp && this.mp.active) this.mp.blips(out);` |
| main.js:1506 `resetCars()` | removes every car but Jay's | first line: `if (this.mp && this.mp.active) return this.mp.resetCars();` |
| main.js:1651–1666 | knocked out → hospital, fee, resetCars | `if (this.mp && this.mp.active) this.mp.respawnTick(); else { …as now… }` |
| main.js:1707 | `crowd.update(sdt, …)` | after it: `if (this.mp && this.mp.active) this.mp.frame(dt);` |
| main.js:1708 | systems update while `playing`/`dialog` | `|| (this.mp && this.mp.active)` (the world doesn't stop) |
| main.js:1713 and :887 | `for (const s of this.systems) s.update(…)` | `if (!s.mpOff)` |
| ui.js:227–233 title menu | Continue, New Game, What's new … | after *New Game*: `this._button('Multiplayer', () => this.actions.multiplayer && this.actions.multiplayer())` (shown only if `VH.MPSession`) |
| ui.js:261–274 pause menu | buttons | give *Story so far*, *Daytime*, *Job log* and *Progress* the class `sp-only` (css/mp.css hides `body.mp-online .sp-only`); keep a reference `this.quitBtn` so mp-ui can relabel it *Leave Multiplayer* |
| player.js:31 `toughness()` | by Difficulty | online: `TOUGHNESS.normal` (one rule for every player's damage and regen) |
| input.js:59 (constructor), :312 `down`, :321 `consume`, :334 `moveVector`, :359 `lookVector`, :364 `takeMouseDelta` | | `this.held = false;` in the constructor; each of the five returns nothing (false, `{x:0,y:0}`, a zero delta) while `this.held` (§5.5). Never set in single player |
| rep.js:181 `perk(id)`, :190 `perkList()` | a perk's value at this level; the list the Rep pane shows | `perk`: after the sum, `if (FLAT[id] && this.game.mp && this.game.mp.active) return 0;` (no health/armour perks online, §1); `perkList`: online, those two labels get " (story game only)" |
| oddjobs.js:1192 `_applyVitals` | the paramedic/vigilante mastery vitals | `hp`/`ar` are 0 while online (the same rule) |
| oddjobs.js:523 | `_step` only while 'playing' | `g.state === 'playing' \|\| (g.mp && g.mp.active)` (§5.5) |
| ambient.js:240 | `update` returns unless playing/dialog | `&& !(g.mp && g.mp.active)` added to the return's condition (§5.5) |
| activities.js:557 | `const done = g.missions.completed;` (which taxi fare lines can be told) | online: `{}` (only the fares with no story `after`, §5.4) |
| club.js:668 | `VH.Club = Club;` | next line: `Club.VIP_JOB = VIP_JOB;` (MPSession's free-roam gate set reads it) |
| challenges.js:246 `_saveRecords()` | writes `vicehaven.records.v1` | first line: `if (this.game.mp && this.game.mp.active) return this.game.mp.saveRecords(this.records);` (§5.3) |
| crowd.js:1137 | exports | add `Crowd.Renderer = CrowdRenderer;` |
| vehicles.js:97 `remove(v)` | | at the end: `if (this.onRemove) this.onRemove(v);` (null in single player) |
| vehicles.js:146 | `for (const v of this.list) v.fixedUpdate(dt);` | `if (v.puppet) v.puppet.fixed(v, dt); else v.fixedUpdate(dt);` |
| vehicles.js:167 | `frozenControls` zeroes accel/steer | `|| this.game.mpHold` with the brake-to-stop rule (§5.5) |
| vehicles.js:384 `_collidePairs` | | `if (a.puppet && b.puppet) continue;` |
| vehicles.js:401–490 `_resolvePair` | both cars move | a puppet is kinematic: its share of correction and impulse goes unapplied (factor 0 on its side), `onBump` and `damage` (:484) skip it |
| vehicles.js:566 `findEnterable` | nearest enterable | skip `v.puppet` (stage 2/3 route those through MPWorld/MPCombat) |
| vehicle.js:562 `damage()` | | first line: `if (this.puppet) return this.puppet.onDamage(this, amount, source, kind);` (stage 1: ignore; stage 2: forward direct hits) |
| bikes.js:915 | drive-by aim from `game.cameraRig.yaw` | `const camYaw = p.aimYaw !== undefined ? p.aimYaw : rig && rig.yaw;` and use it |
| fleet.js:1333–1334 (`poseRider` of the open fleet vehicles) | the same, from `game.cameraRig.yaw` | the same change |
| vehicles.js:851 (`_streamFixed`, "nobody close, nobody looking") | the local player only | `\|\| (this.game.mp && this.game.mp.active && this.game.mp.spotWatched(s))` added to the `continue` test (§5.8) |
| tank.js:563 (end of the machine-gun block) | trace, tracer, damage | `if (g.mp && g.mp.active) g.mp.vehicleShot(this, 'tankmg', b.m, x, y, z, hit);` (§5.6; stage 3 sends `pv` for a remote hit) |
| aircraft.js:1311 (end of `_fireGun`, :1287) | the same | `if (g.mp && g.mp.active) g.mp.vehicleShot(this, 'airgun', m, aim.x, aim.y, aim.z, hit);` |
| weather.js:132 `_followSetting` | follows the setting | first line: `if (this.netControlled) return;`; add `netState(name, secs)` (§5.9) |
| fasttravel.js:942 | the trip moves the clock | skip online |
| terminal.js:3145 | `if (!(g.airside && g.airside.flights))` (a method, so always truthy) | `g.airside && !g.airside.mpOff && …`, and the departure boards show "Closed" while `mpOff`; a notice at the doors online |
| missions.js:839, :916, :936, :959, :3270 | `_dlcUnlockCheck`, `refreshMarkers`, `blips`, `start`, `update` | first line of each: return while online (`refreshMarkers` clears the markers first) |
| missions.js:787 `available()` | the jobs that can start | first line: `if (this.game.mp && this.game.mp.active) return [];` |
| missions.js:3430 `save()`, :3450 `autoSave()` | write (and read) `vicehaven.save.v1` | first line of each: `if (this.game.mp && this.game.mp.active) return this.game.mp.saveProfile();` — the story key can't be written online by any caller (gateway.js:1908, :1989 call `save()` directly) |
| missions.js:3547 `reset()` | reads the save's timestamp | skip the read online |
| achievements.js:152 `unlock()`, :166 `_bump()` | | return while online (no trophies, no counters) |
| interaction.js:56 | `if (!it.enabled) continue;` | `if (!it.enabled \|\| (this.filter && !this.filter(it))) continue;` (`filter` null in single player) |
| phone.js:941 | home grid | skip `id`s in `game.mp && game.mp.active ? game.mp.hiddenApps : none` |
| minimap.js:322 `GLYPHS` | blip glyphs | add `player`; `_drawBlip` (:1999) tints the ring with `bl.color` when given |
| mapview.js:73 `TYPES`, :1144 | blip names and list sections; unknown types fall back to 'Story job' | add `player: { name: 'Player', cat: 'always', edge: true, labelAt: 0, tip: 'Another player in your world.' }`; :1144 lists `player` under 'now' (§5.11) |
| debug.js:154 `run()` | every command | online: only `help pos fov quality colliders clear` |
| police.js:401 `_copWitness` | parked or passing patrol cars witness | skip `v.driver === 'remote'` (another player in a stolen patrol car is no witness) |
| **wrappers** (no file change) | `vehicles.beginEnter` (vehicles.js:602) | queue `en` and the spot claim `tk`. (`pj` needs no wrapper: `mp.frame` watches `combat.thrown`, §5.6) |

### Stage 2 (adds)

| file:line | change |
|---|---|
| vehicles.js:95 (end of `spawn`) | `if (this.onSpawn) this.onSpawn(v, opts);` — MPWorld registers what our game made |
| vehicles.js:139, :147 | `if (pv && !pv.puppet) this._playerControls(pv, dt);` and `if (pv && !pv.puppet) this._playerExtras(pv, dt); else this._nitroRegen(dt, 0.06);` (a passenger doesn't drive, sound the horn, use the nitro or score near misses in someone else's car) |
| vehicles.js:692 `exitVehicle()` | first line: `if (this.player.passengerOf) return this.game.mp.world.exitPassenger();` — getting out of someone else's car never touches it (today's path sets `driver = null`, `role 'abandoned'`, its inputs and `persistent` on the car, :711–723, and `_jumpOut` the same, :742–752); `exitPassenger` puts us by a door, or bails out with the parachute from an aircraft in the air |
| chopshops.js:768, sprayshops.js:410, oddjobs.js:516, activities.js:276 and :385 | `const v = …player.vehicle` for the features that act on the car you're in (the chop-shop and body-shop offers, odd-job duty in a work vehicle, stunt jumps, taxi duty in a cab): `null` when `v.puppet` (a passenger can't sell, respray or work someone else's car, or score their jumps). MP-STREETS greps the other `player.vehicle` readers (36 files) for any further feature of that kind |
| vehicles.js:801 `_streamParked` | untouched spots are local copies; online a spot copy is spawned `netStatic` (kinematic, never woken) unless we own its cell; a spot whose latest generation's vehicle still exists (a nid in the server's spot table, §4.3) is skipped |
| vehicles.js:845 `_streamFixed` | untouched refills stay local copies (generation rule, §5.8), `netStatic` unless we own the spot's cell |
| **wrappers** (no file change) | `vehicles.remove` and `crowd.remove` on the instances: online every removal goes through MPWorld's removal rule (§7.4): a puppet is never removed by local code, and an owned networked thing that another player can see is released to the street instead of vanishing |
| crowd.js:302 `knock`, :317 `damage` | first line: `if (this.puppet) return this.puppet.onKnock/onDamage(this, …)` (forward the local player's direct ones, ignore the rest, §7.6) |
| crowd.js:439 `spawn`, :449 `remove` | `if (this.onSpawn) this.onSpawn(a, opts)` / `if (this.onRemove) this.onRemove(a)` |
| crowd.js:794–809 (`update`, think and move) | `if (a.puppet) a.puppet.step(a, dt); else if (a.held) …` and `if (a.state !== 'down' && !a.held && !a.puppet)` for `_move`/`_carCheck` |
| crowd.js:768–776 (`update`, stream out) | the distance and "seen" tests use `this.distFn`/`this.seenFn` when set (nearest player, any player's view, §7.4) |
| crowd.js:779–782 (`update`, stream in) | `_spawnWalker(this.focusFn ? this.focusFn() : focus)` and the count per focus when `focusFn` is set |
| traffic.js:707–720 | the remove test uses `this.distFn`/`this.seenFn` when set |
| traffic.js:723–736 | spawn around `this.focusFn ? this.focusFn() : focus`; `spawnAt` is wrapped by MPWorld to refuse lane points in cells we don't own |
| fleet.js (bus-stop queue spawns, 2 sites) | only the owner of the stop's cell fills its queue: `if (g.mp && g.mp.active && !g.mp.world.owns(st.x, st.z)) continue;` |
| combat.js:1891 `npcFire` | wrapper: our own NPCs' shots are queued as `sh` |
| camera.js | none: a passenger's camera follows `player.vehicle`, which is the puppet |

### Stage 3 (adds)

| file:line | change |
|---|---|
| combat.js:1414 `trace()` | after the vehicles loop: `if (g.mp && g.mp.active) best = g.mp.combat.traceRemote(ox, oy, oz, dx, dy, dz, best);` → `{ type: 'remote', pl, head, t }` |
| combat.js:1597–1606 (`_fireHitscan` per pellet) | `hit.type === 'remote'` accumulates per player like `struck`; after the pellets: `g.mp.combat.shoot(pl, s, w)` (sends `pv`) and the usual impact effects |
| combat.js:1655 `_stun` | a remote target → `pv` kind 's' |
| combat.js:1753–1767 `_melee` | also consider `g.mp.combat.meleeCandidates()` (remote players in reach) with the same score |
| combat.js:1775 `_meleeLand` | a remote target → `pv` kind 'm' |
| police.js:371 `crime()` | the state gate also lets crimes through online while paused |
| police.js:856 (the helicopter) | a `puppet` option: build the model and light, skip the flying brain (observers draw another player's police helicopter) |
| holdup.js:434 `busy` | online: also busy while another player holds the lock |
| holdup.js:560 `_start` | online: ask the server for the lock first; start when granted |
| holdup.js:613 `_run` | online: queue the hold-up state record (§8.6) |
| holdup.js:915 `_takeDrop` | online: claim (`bc`) and wait for `$` instead of paying out |
| holdup.js:1195 `_report` | online: heat goes to every crew member |
| stores.js (the clerk spawn site) | online: the clerk is keyed `store:<id>:clerk`; while another player's hold-up runs, the local clerk is hidden and their clerk's puppet stands in |
| fort.js:1595 area (soldier spawns) | online: only the owner of the fort's cell spawns soldiers (keyed by post); others see puppets; if this can't be done cleanly, the fort's soldiers are off online (§8.7) |
| fort.js:1795 (`inside`: the alarm) | only the local player inside the walls trips it | online, on the fort cell owner's game: any player inside (`g.mp.combat.anyPlayerIn((x, z) => this._inside(x, z))`, puppets' interpolated positions), so an intruder who doesn't own the cell sets the base off too |
| combat.js:508 `CombatBrain._target()` (callers :517, :618) | always `game.player` | `_target(a)`, its two callers pass the agent; first line: `const mp = this.combat.game.mp; if (mp && mp.active) { const t = mp.combat.npcTarget(this, a); if (t) return t; }` — the NPC's target across players (§8.7): a proxy `{ pos, vel, inVehicle, vehicle, remoteId }` for a remote player |
| combat.js:1932 (`npcFire`, the hit on the target) and the `tr.type` chain after it | damages `p` or an agent | a target with `remoteId`, or a trace that hits a remote player (`tr.type === 'remote'`, a stray round): `g.mp.combat.npcHit(a, id, w, len)` → `pv` kind 'n' to that player (§8.2) |
| tank.js:563, aircraft.js:1311 (the stage-1 `vehicleShot` lines) | | a hit of type 'remote' sends `pv` [victim, 'b', 'tankmg' or 'airgun', head, 1, dist] |
| vehicles.js:566 `findEnterable` | puppets with a remote driver become car-jack targets (§8.5) |

---------------------------------------------------------------------------------------------------
## 7. Stage 2 — shared streets

Goal: the traffic, parked cars, walkers and the people at bus stops near players are the same ones,
in the same places, on every screen; what anyone does to them, everyone near sees happen to the same
one; no duplicates and no pops at the edges. (The farm animals are static scenery already identical
everywhere, fill4.js:308; the place casts are §1's.)

### 7.1 Cells

- 128 m squares over the bounds: `cx = floor((x + 1600) / 128)` (0..24), `cz = floor((z + 1800) /
  128)` (0..28), `cell = cx * 32 + cz`. Aircraft beyond the bounds count in the nearest edge cell.
- A player **covers** the 5 × 5 cells round their own cell (≥ 256 m in every direction: more than the
  crowd's 140 m and traffic's 200 m spawn rings).
- **Owner of a cell** = among the players covering it, the one whose own cell is nearest (Chebyshev
  distance); ties go to the player who joined the world first. The current owner keeps it until
  another covering player is **two** cells nearer (no flapping on a border) or it stops covering it.
- The server decides in `ownershipPass()` every 500 ms, for every covered cell at once, from the
  players' last positions — one thread, one pass — so two players arriving together get one owner
  per cell, never two and never none.

### 7.2 Entities

| kind | made by | owner | id |
|---|---|---|---|
| traffic car (incl. bikes, buses and patrol cars in traffic) | traffic.js `spawnAt` on the owner's game | owner of its cell | `player*65536+n` |
| walker (incl. fleeing, knocked down, dead) | crowd.js `_spawnWalker` | owner of its cell | same |
| a person at a bus stop | fleet.js stop queues | owner of the stop's cell | same |
| an untouched parked or fixed-spot vehicle | every game, deterministically | nobody (static) | none: known by its spot id and generation (§7.5) until claimed |
| a touched parked/fixed-spot vehicle | — | owner of its cell, or the player driving it | the nid its claimant gave it (`tk`, one per spot generation, §4.3) |
| a player's own vehicle | — | that player | `player*65536+n` or its spot id |
| things a player's game spawned for that player: their police units and officers (police.js), an ambient chase (ambient.js), a street encounter's cars and people (encounters.js), an odd job's patient or fire (oddjobs.js), a taxi fare (activities.js), a driver pulled out of a car, an AI rider thrown off a bike | that player's game | **that player** ("player-owned") | `player*65536+n` |

How a spawn is classified: MPWorld wraps `traffic.spawnAt`, `crowd._spawnWalker` and fleet's queue
filling so that, while they run, `world.ambient = true`; the `onSpawn` hooks (§6) register each new
vehicle or agent as **cell-owned** when `ambient` is set, otherwise as **player-owned** by us. A
vehicle or agent made as a puppet (MPWorld itself spawning a copy of someone else's) carries
`opts.net` and is not registered.

An ambient-like player-owned agent (no brain: a pulled-out driver, a thrown rider, a fleeing fare)
is handed to its cell's owner 20 s after it was made (`o` `['e+', nid]`), so a player driving off
doesn't drag a crowd of strangers' simulation along.

### 7.3 Puppet entities

On a non-owner's game an entity is drawn by the **same kind of object** the owner simulates:
- a car: a vehicle with `v.puppet` (as §5.7), `driver = 'ai'` (so traffic AI, police witnesses and
  near misses treat it as traffic), `persistent = true` and no controller (no local rule removes it:
  only its owner's `x`, §7.4);
- a person: a crowd agent (`crowd.spawn(x, z, { look, net })`) with `a.puppet` (an interpolation
  buffer) and `a.persistent = true`; crowd.update's think step (crowd.js:794–809) runs
  `a.puppet.step(a, dt)` **first and instead of** the held/down/brain/flee/walk chain, and skips
  `_move` and `_carCheck` for it: the step sets `pos`, `heading`, `speed`, `anim`, `state` from the
  buffer; a knocked-down or dead one starts its own ragdoll (`crowd._startRagdoll`) from the streamed
  impulse and is pulled to the streamed rest position (§5.7 rule);
- because puppet people are crowd agents, everything that looks for people already sees them:
  bullets (crowd.raycast), melee targets, police witnesses (police.js:410 counts civilians), threats
  (they don't flee locally: the brain overrides), cars avoiding them.

### 7.4 Spawning and removing without pops

- Only cell owners spawn street life, and only in cells they own: the `spawnAt` wrapper refuses a
  lane point in a cell we don't own; a walker spawned into one is removed again at once (rare: the
  spawn ring crosses a border).
- Density is per **player** neighbourhood, not per owner: traffic.js and crowd.js call `focusFn()`
  for each spawn attempt, which returns, among the players in cells we own, the one with the biggest
  shortfall (target minus what is within 140 m / 200 m of them). Targets online are the **Medium**
  preset's numbers (crowd 28, traffic 15, times each district's own factor and the night factor),
  whatever each machine's quality, so a Low laptop owning a cell doesn't empty the street for a
  High one.
- "Out of view" means out of **every** player's view: `seenByAnyone(x, y, z, r)` = our frustum
  (`game.isVisible`) or, for each other player within 150 m, inside a 110° cone round their camera
  yaw (P[10]). Used by spawning (not in view of anyone within 150 m) and removal (traffic.js's "far
  and unseen", crowd.js's 140 m rule) through `seenFn`; distances through `distFn` = distance to the
  nearest player.
- An owner removes an entity only when it is out of everyone's view and far from everyone, then
  sends `['x', nid]`; receivers remove their puppet (out of their view by the same rule).
- **Removal is a request, whoever asks.** traffic.js and crowd.js are not the only things that
  remove vehicles and people by *our* distance or *our* view: the shuttle's arrival clears the old
  streets (fasttravel.js:946–975: traffic more than 220 m from the stop, walkers more than 140 m),
  the police clear their units (police.js:697–707 `_cleanup`, :724–730 `_clear`), an ambient chase
  ends (ambient.js:325 `_endChase`), a street encounter tidies up (encounters.js:1103), an odd job
  lets its car go (oddjobs.js:1257–1262 `_releaseCar`), the club clears strays inside (club.js:466),
  Ironside's crusher bales a car (ironside.js:1386), and later code will add more. So MPWorld wraps
  `vehicles.remove` and `crowd.remove` on the instances (no file change; vehicles.js's own
  `this.remove(v)` calls go through the wrapper too) and decides every removal of a networked thing
  online:
  - a **puppet** (someone else's) is never removed by local code: the call is ignored, and the
    puppet goes only by its owner's `x` (or our interest dropping it, out of view). A system that
    kept a list of it simply stops tracking it, as it would after a removal;
  - something **we own that another player can see** (`seenByAnyone` for any other player, or
    within 150 m of one) is **released** instead: taken out of the system that asked (it no longer
    tracks it), turned into ordinary street life in place (a car gets a `LaneDriver` as traffic, or
    stands as an abandoned car if it is off the road or wrecked; a person becomes a walker,
    `crowd._rejoinWalk`, crowd.js:660), handed to its cell's owner with `e+` if that isn't us, and
    removed later by the normal ambient rules once nobody sees it;
  - something we own that **nobody else can see** goes at once, and the server hears `['x', nid]`;
  - in single player, and for things that were never networked, the call is the original.

### 7.5 Parked and fixed-spot vehicles

- Spot ids are **content ids**: FNV-1a of `type|round(x*10)|round(z*10)` (fixed spots) or
  `p|round(x*10)|round(z*10)` (parking), made at boot; a collision gets the list index appended.
  (Indexes would break as soon as a district adds spots in a different order.)
- Untouched spot vehicles are not networked at all: every game streams its own copy, identical
  (same type, same seed, vehicles.js:790–793). On a game that doesn't own the spot's cell the copy is
  `netStatic`: kinematic in collisions (your car bounces off it as off a heavy car) and never woken.
- **Touched** (woken by a hit, a bullet, a push, a door opened, entered): the cell owner's game, or
  the player getting in, sends `tk` [spotId, gen, nid]; the server gives it to the first claimant of
  that generation and broadcasts `C` [spotId, gen, owner, nid]; every other game turns its copy into
  the claimant's puppet (same object, the stage-1 conversion of §5.8). From then on it is an
  ordinary entity with its own nid (owned by the cell owner, or by its driver).
- A non-owner's car hitting a parked car: on its screen the parked car doesn't move (kinematic); on
  the owner's screen the puppet car arrives and shoves it; the owner claims it and streams it; the
  non-owner sees it move ~150 ms later. Small, and nobody sees two cars.
- A spot's next vehicle is simply the next generation (§4.3, §5.8): a kerb spot stays filled while
  its claimed vehicle exists (the copy keeps its `s.vehicle` link, on every game) and is refilled
  locally once it has gone; a fixed spot is refilled locally once nothing stands on it. The refill's
  "nobody close, nobody looking" test (vehicles.js:851) uses `seenByAnyone` online (any player within
  25 m, or seeing the spot from within 160 m, holds it), so every game refills while nobody at all
  is watching and the copies agree; an untouched refill is never networked until someone claims it.
- (MP-FIX) Every `C` moves its spot's generation on in `MPSession` before anything else handles it,
  the claimant's own street-life claim included (mp-world.js answers that one alone; before, the
  claimant kept the spent generation, and its later `tk` for the refill was refused naming its own
  earlier claim, which it took for a win: two players in one car). A refusal that names another nid
  of ours is claimed again at the generation now known. A kerb spot claimed by someone else where
  this game has no copy is held empty (`MPSession.heldSpots`, up to 8 s) until the claimant's
  puppet stands in it, so no copy of the next generation streams in under their car.

### 7.6 Interactions with things you don't own

| what you do | who decides | how |
|---|---|---|
| shoot an NPC or a car | its owner | your combat code hits the puppet; `a.damage`/`v.damage` forward `hi` [nid, 'bullet', amount, hit point, direction, head, weapon] when `source === 'player'` (you); you see the impact effects at once, the owner applies damage and the flinch/ragdoll/death comes back in its stream (~150 ms) |
| punch, kick, bat, stun an NPC | its owner | `hi` 'melee' / `kn` |
| run someone over, crash into a car | the owner of what was hit | **physics is owner-side**: the owner's game sees your car's puppet touch its agent or car (crowd.js `_carCheck`, vehicles' pairs) and applies it as single player does; your proxy ignores the local contact |
| an explosion, a fire | each owner, for what it owns | the exploding thing's owner sends `fx` x; every game runs `vehicleFeedback.explosion(…, source = the puppet or remote player, damage)` locally; agents/cars that are puppets ignore it (their owners apply it from the same event); your own body and car take it |
| scare people (gunfire, a crash, a car on the pavement) | each owner | the owner's crowd sees the `sh`/`fx` events and the puppet car on the pavement and runs `crowd.threat` for its own people |
| a crime your hit caused (killed a pedestrian) | your police | the owner sends `cr` [kind, x, z] to you; your `police.crime(kind, x, z)` does its usual witness check against the cops it can see (its own units and the puppet patrol cars) |

Attribution: forwarded hits are applied with `source = 'remote'` and `lastAttackerId`, so the owner's
own police never blame its own player (police.js:337 only reacts to `source === 'player'`).

### 7.7 Hand-over

- **A cell changes owner** (`o` `['-', cell]` to the old, `['+', cell, …latest E/D…]` to the new,
  in the same server tick): the old owner turns every entity in that cell into a puppet in place
  (drops its brain/controller, seeds the buffer with its current state); the new owner turns its
  puppets into the real thing in place — a traffic car gets a `LaneDriver` and
  `controller.reacquire(v, 30)` (traffic.js:84), a walker `crowd._rejoinWalk(a)` (crowd.js:660), a
  fleeing one keeps fleeing, a down one stays down. Nothing is despawned or respawned, so nothing pops.
- **An entity crosses into another owner's cell** (more than 6 m past the border): the server moves
  just that entity (`e-`/`e+`), the same way.
- **The server accepts states only from the current owner**, so a late update from the old owner is
  dropped (never two authorities); and it always hands the latest cached state to the new owner, who
  extrapolates the gap (never none).
- **The new owner had not got the entity yet** (it just came into range): it builds it from the
  cached D/E in the `+` message, then adopts it.
- **A player leaves**: their cells go to the next nearest covering player at the next pass. Their
  player-owned things are adopted by the owners of the cells they're in: their abandoned car becomes
  an abandoned car, their police cars become patrol traffic (`LaneDriver`), their officers and other
  people become walkers. Their avatar fades out with a puff and "Sam left". If no player covers a
  cell any more, nobody can see it: everyone drops its puppets.
- **The owner's tab is hidden** (rAF stopped, timers at 1 Hz): its owned things would freeze, so a
  player whose P carries flag 4096 (**hidden**, set by MPNet from `document.hidden`, §3.5) is treated
  as not covering any cell: its cells move to others at the next pass, and when it comes back it
  takes cells again by the normal rule. Flag 64 (`away`: the pause menu, the map, the phone, photo
  mode) does **not** move cells: a game in a menu goes on simulating everything it owns (§5.5), so
  opening the map causes no hand-over and no churn.
- **A new entity the server didn't accept.** An owner may spawn into a cell in the moment between
  the server's `-` for that cell and its arrival (the hand-over window). The server drops the new
  entity's D/E (its sender doesn't own the cell) and answers `['r', nid]` (§3.8); the owner removes
  it at once — it was spawned out of everyone's view a moment ago (§7.4), so nobody sees it go. And
  on `-` an owner never turns an entity the server hasn't acknowledged (`da`, §3.3) into a puppet: it
  removes it the same way. So no puppet is ever left that no owner streams.
- **A puppet that hears nothing.** As a last guard, a puppet that gets no E for 5 s while it is
  inside our interest (the owner's records reach us at ≥ 0.5 Hz even standing still, §3.10) is
  removed once it is out of our view, and MPWorld logs it in `net.stats.orphans` (mp-test asserts 0).
- **Reconnecting** (stage 2 adds this to §5.13). While the socket is down the game keeps our body
  and our car going, but MPWorld **stops spawning, removing and adopting** (it owns no cells until the
  server says so) and freezes its puppets as §5.13 says. The server, meanwhile, has handed our cells
  and our player-owned things on at its next pass (a dropped socket counts as gone for ownership,
  §4.3). On the new `welcome` the snapshot carries `snap.ents: [[nid, ownerId, cell], …]` for every
  entity in our 5 × 5 cells, with their latest D/E, and the client **reconciles by nid before it
  sends anything**: an entity we were simulating that is now someone else's becomes their puppet in
  place (as at a hand-over); one we were simulating that the server no longer lists (removed
  meanwhile) is removed out of view; a listed one we don't have is built as a puppet from its D/E;
  the car we are driving is still ours (§4.3 keeps it for the rejoin window) and is re-announced
  (its D), and the others' puppets of it snap to where we drove it. Only then does it send its first `u`, and the cells it is
  given come in the ordinary `o` messages. Nothing exists twice and nothing is lost.

### 7.8 Car-jacking NPC drivers you don't own

F next to someone else's NPC-driven car → `jk` [vnid, side] to its owner → the owner hands the car
to you (`e+` to you, the driver as a player-owned agent of yours: you're the one pulling them out),
and your game runs the normal jack sequence (entry.js `_jack`) on it. If the owner refuses (already
being jacked, wrecked, moving faster than 8 m/s) you get "Can't get in" after the usual approach.

### 7.9 Riding along (passenger)

- F next to another player's car while they are in it and you are on foot → `rd` [vnid] → their game
  says yes if a seat is free (the type's `seats`, carmodels.js:2385 `seats: i[7]`), else "It's full".
- You: `player.state = 'vehicle'`, `player.vehicle = the puppet`, `player.passengerOf = id`, P mode 6;
  the camera follows `player.vehicle` as usual; `vehicles._playerControls` and `_playerExtras` are
  skipped for a puppet (§6: no horn, lights, nitro or near misses in someone else's car); you can aim
  and fire out of the window (drive-by), look around, and press F to get out:
  `vehicles.exitVehicle()` hands over to `mp.world.exitPassenger()` (§6), which puts you by a free
  door (the same tries as exitVehicle, vehicles.js:700) or, from an aircraft in the air, out with the
  parachute, **without touching the car** (no `driver = null`, no `role`, `persistent` or inputs);
  `rd` [vnid, 0] tells the driver.
- A passenger is not the car's driver for anything that acts on the car: the chop-shop and body-shop
  offers, odd-job and taxi duty and stunt jumps see no vehicle when it is a puppet (§6), so a
  passenger can't sell, respray or work someone else's car.
- The driver's game shows the passenger on a bike as a pillion (`model.setPillion(look)`,
  bikes.js:517); in a car passengers are inside and hidden.
- The driver leaves the game or the car blows up: passengers are put out by the door (or knocked
  down by the blast) on their own game.

### 7.10 What stays each game's own in stage 2 (with reasons)

- Place casts (§1): club staff and dancers, the fair's attendants and idle riders, the district
  odd-job and shop people, shop clerks (until a hold-up, stage 3), fort soldiers (stage 3). They stand
  at fixed spots; to keep them looking identical the club's beat and the fair's idle cycles are
  driven from the world clock (`serverNow`) instead of local time.
- Personal pickups and stashes (§5.4).
- Bullet holes, skid marks, blood: each game draws its own from the shared events.

### 7.11 Stage-2 budget and cost

Per §3.10: an owner sends compact E records (§3.8) only for entities another player covers, at a
rate set by the nearest other player's distance (walkers 5/2/2 Hz, cars 10/5/2 Hz within 60 / 150 /
256 m), 0.5 Hz for anything standing still, and nothing for entities nobody else covers; the server
relays each receiver only its 5 × 5 cells. Worked out in §3.10: one neighbourhood's street life is
~9.5 KB/s; **about 21 KB/s up and 22 KB/s down per client in the worst case** (a firefight
included), about 6 and 10 KB/s typically, with no more messages than stage 1. mp-test asserts
≤ 24 KB/s up and ≤ 25 KB/s down (the worst case with a little room) and records the typical
figures. Puppet people
are crowd agents (the crowd's 14 draw calls already); puppet cars are cars (as today). An owner of
several players' surroundings simulates what a single player would see in all those places: at most
~3× the AI of single player in the worst case of 8 players spread one cell apart.

---------------------------------------------------------------------------------------------------
## 8. Stage 3 — trouble together

### 8.1 What stage 3 adds

PvP with every weapon, melee and vehicle; death, respawn, spawn protection and the kill feed;
wanted levels and police per player, seen the same by everyone near; shared shop hold-ups; car-jacking
other players. Stage 2's player-owned entities already make each player's police, chases and
encounters visible to others; stage 3 makes them matter between players.

### 8.2 PvP hits: who decides, and the checks

The **victim's game decides** (it alone knows where the victim really is), after checks; the
**server** drops what is cheap to prove impossible first. This stops honest lag from doing harm and
stops a forged message typed into the console from doing much; it does **not** stop a player who
edits their own game (§1: their profile, their weapons, a body that ignores hits are all on their
own machine). That is the accepted risk for a game among friends, and docs/MULTIPLAYER.md and
server/README.md say so in those words.

Attacker side (combat.js hooks, §6):
- `trace()` includes remote players (a ray against a 0.32 m capsule from the puppet's interpolated
  position, 1.75 m tall, × 0.62 crouched, head = the top 0.28 m) — the same shape crowd.raycast uses.
- A shot that hits sends `pv` [victimId, 'b', weapon, head, pellets, dist] and shows the impact and
  hit marker at once. Melee: 'm' (no pellets); stun gun: 's'.
- **Vehicle guns**: the tank's machine gun and the aircraft guns trace by themselves (tank.js:544,
  aircraft.js:1287) and send `pv` [victim, 'b', 'tankmg' | 'airgun', head, 1, dist] from their
  `vehicleShot` line (§6) when the trace hits a remote player. The tank's shell and aircraft rockets
  are blasts (§8.3).
- **NPCs**: a shot by one of our NPCs (police, a soldier, a clerk, a gang member) that reaches a
  remote player, aimed or stray, sends `pv` [victim, 'n', weapon, head, 1, dist, npcNid] (§8.7).
- The attacker never sends an amount: damage is computed by the victim from the weapon table.

Server side (room.mjs `pv` handler):
- the attacker is alive (P mode not 3/4), not `away` and not hidden;
- **the weapon**: for kind 'b', 'm', 's' it must be the attacker's weapon in hand (P[11]) and must
  have been in hand for at least 0.3 s (the server's P[11] history, §4.3), or have been put away
  less than 0.5 s ago; 'tankmg' only while the attacker drives a vehicle whose D type is a tank,
  'airgun' only in an armed aircraft type; kind 'n' needs `npcNid` to be an entity the attacker owns
  (stage 2's table) and is checked against that NPC's last E position, not the attacker's;
- the distance between the two last good positions is at most the weapon's range × 1.25 + 6 m;
- at most `fireRate × 1.25 + 1` events per second per attacker per weapon (pellet weapons: one event
  per shot); P[11] itself may change at most 5 times a second (§4.3), so a script can't flick to a
  sniper rifle for each shot.

Failing → dropped (and counted; 20 → close 4001). What the server can't check — that the attacker
*owns* that weapon, or that the victim's game applies the damage — rests on the honesty of each
player's own copy of the game, as above. The in-game routes are shut: the debug console allows only
harmless commands online and `player.godMode` (player.js:629, set only by the debug `god` command)
is cleared at start (§5.4).

Victim side (mp-combat.js `onPv`):
1. Not protected (§8.4), not already down, not in the same vehicle as the attacker, and **not held**:
   a player in P mode 8 or 9 (§3.5: the gun-shop card, a stall game, the shuttle trip, a spray-shop
   or chop-shop job, a dance, a fair ride — anything that has taken their controls) can't be hurt by
   another player or another player's NPCs; their tag shows the busy icon, and the shooter's game,
   which sees the same mode in their P, shows no hit marker on them (`traceRemote` lets the round
   through as if they weren't there). The same goes for car hits and blasts credited to a player
   (§8.3). (Being held is no fortress: most holds end in seconds; a shop card stays up only while
   its player browses, can't move or fire, and closes when the police are after them,
   gunshops.js:662.)
2. Range again with the victim's **true** position: ≤ range × 1.25 + 4 m + attacker speed × 0.3 s
   (from the NPC's interpolated position for kind 'n').
3. A lenient line of sight: drop only if *both* rays (attacker eye → victim chest and → head)
   through the world's shot colliders (`VH.COLLIDE.SHOTS`) are blocked by more than 1 m of solid.
   (Lag means the shooter saw an older picture; this favours the shooter within reason.)
4. Rate again per attacker (the same formula; a sliding 1 s window).
5. Damage: `VH.Data.weaponDamage(w, dist, head)` (weapons-data.js:435) × `PVP_SCALE[w.slot]`, with
   the headshot multiplier capped at 2 for PvP; shotguns: × min(pellets, w.pellets) / w.pellets;
   melee: `w.damage` (heavy melee knocks down); stun: `player.knock(0, 'stun')` for `w.stun` seconds;
   the vehicle guns: their own damage (18 for the tank's machine gun, tank.js:553; `W.gunDamage` of
   the aircraft type) × `PVP_SCALE.vehicle`; kind 'n': exactly what `npcFire` would have done to us
   (combat.js:1930–1931: `weaponDamage × 0.55 × …`), so an NPC hurts a remote player as much as its
   own.
6. Apply with `player.damage(amount, 'pvp')` (online toughness is Normal for everyone, §6, and
   nobody has Rep or odd-job health perks online, §1) — armour soaks as in single player — after
   setting `player.lastAttacker = { id, weapon, t }` (`id` 0 and the NPC's kind for 'n'); the flash
   and the damage-direction arrow come from the existing `player:shot` path (main.js:438) with the
   attacker's position.

`PVP_SCALE` starts so that, from full health and no armour, body shots take about: pistol 2 s,
SMG 1.5 s, rifle 1.2 s, shotgun 2 close blasts, sniper 2 shots (1 to the head), a rocket or grenade
at the feet 1. Tune by playing (§10.4); keep the table in mp-combat.js.

### 8.3 Cars, blasts, fire, falls: the victim's own physics

- **Run over or rammed on foot**: the victim's `vehicles.resolvePlayer` sees the attacker's car
  puppet (§5.8) → `player:hitByCar` → the usual knock-down and damage; the credit goes to
  `v.puppet.ownerId` if the car was moving faster than 6 m/s. Not while protected or held (§8.2).
- **Car against car**: each driver's own car takes crash damage from the kinematic contact
  (vehicles.js:484 with `source` = the puppet car); a car that blows up with `lastHitBy` a puppet
  credits that puppet's owner; the people inside are knocked out by their own game's explosion.
- **Blasts**: the `fx` x event carries `by`; every game applies it to its own body with
  `combat.blastDamage(x, y, z, radius, damage, by)` (combat.js:1034) and credits `by`. That
  includes the tank's shell and the aircraft rockets: they are `VH.Rocket`s whose explosion goes
  through `vehicleFeedback.explosion` with the vehicle as `source` (feedback.js:122), which the
  sender maps to its own id (§5.6). A held or protected player takes no credited blast.
- **Fire** (molotov, burning car): the same, from `fx` f with a radius and a time.
- **Falls, drowning-rescue, your own grenade**: nobody's credit ("Sam was knocked out").

### 8.4 Knocked out, respawn, protection, the kill feed

- Down: P mode 4; the puppet ragdolls on every screen (§5.7). The victim sends `ko` [byId|0, weapon,
  how]; the server broadcasts `K` → the kill feed "Sam took out Alex" (or "Alex was knocked out")
  in every game, and the killer's game gets a hit marker 'kill'.
- After 5 s (the single-player timing): **respawn** at the nearest `hospital_front` place — but not
  one within 120 m of the player who knocked you out if the other is further than that from them —
  with health 100, armour 0, your weapons and ammo, minus **$50** (or what you have). Nothing is
  paid to the killer (no farming for cash).
- **Spawn protection**: 5 s, ended early when you fire, aim at a player, or get into a vehicle. Hits
  on you are ignored; your tag shows a shield; P flag 256.
- Respawning also releases anything that held you when you went down (the gun-shop card, a frozen
  body: §5.12), so nobody wakes up at the hospital stuck behind a shop counter's card.
- **Anti-farming**: the server counts knock-outs per (killer, victim) pair; the third within 3
  minutes gives the victim 20 s of protection at respawn and a respawn at the hospital furthest from
  the killer, and tells both ("Give Alex a break: they're protected for 20 s.").
- **Police**: knocking out a player is the `killPed` crime for the killer's own police (their game
  calls `police.crime('killPed', x, z)` when its `K` comes back), witnessed by the cops it can see;
  hurting one is `hitPed`. Griefers get chased.

### 8.5 Car-jacking another player

F next to a car another player is driving → `jk` [vnid, side] to them. Their game accepts if the
car is moving slower than 5 m/s, on the ground, not a tank or aircraft in the air, and they are not
protected; then it runs being jacked: `vehicles.exitVehicle()` with a knock to the side
(`player.knock(5, 'jacked')`), and hands the car over: `tk` [0, 0, nid, jackerId] (an owner giving
its own nid away), so the server moves `room.claims` to the jacker and broadcasts `C` [0, 0,
jackerId, nid]. The jacker's game plays its normal entry with the car empty. A
refusal: "Can't get in". Passengers (§7.9) are put out too.

### 8.6 Shop hold-ups together

The server keeps `holdups: { storeId → { owner, phase, crew: [ids], bags: { bagId → { amount, x, y,
z, taken } } } }` and includes it in `welcome`.

1. **The lock.** When a player's `HoldUp._start` (holdup.js:560) is about to begin, their game sends
   `hu` [storeId, 'lock'] and waits (≤ 0.5 s); the server grants it if nobody holds that store, and
   broadcasts `H` [storeId, ownerId, 'start']. Refused: the clerk doesn't react ("Someone's already
   robbing this place"). `HoldUp.busy(s)` (holdup.js:434) is true for a store locked by someone else.
2. **The clerk.** Every game has its own clerk at the counter (identical: same spot, seeded look).
   On `H start`, the owner's clerk becomes a player-owned networked agent keyed `store:<id>:clerk`;
   other games hide their own clerk for that store and show the owner's puppet in its place.
3. **The shop's state** (owner → near, 5 Hz, in `ev`): `['hs', storeId, phase, till 0..100, bag
   fill 0..100, safe 0..100, alarm 0/1, camera 0/1 (broken), bagX, bagY, bagZ]`. Other games pose
   their own till drawer, bag, safe door, alarm light and camera from it (holdup-models.js props are
   already built near the shop on every game) and play the matching sounds.
4. **Joining in.** Another player inside the shop aiming a gun at the clerk keeps him covered: the
   owner's game checks every remote player's aim (P[8] aiming, P[9]/P[10] pitch and yaw) against the
   clerk with the same test it uses for its own aim. Covering for 1 s adds them to the crew
   (`hu` [storeId, 'crew', id]).
5. **Interfering.** Shooting or punching the clerk is a hit to his owner (§7.6); a warning shot
   inside the shop (an `sh` from a remote player within the shop's bounds) hurries him as the
   owner's own warning shot does (`_gunshot`, holdup.js:1141); killing him ends it (`clerkDied`).
   Any player can also just shoot the robbers (PvP).
6. **The cash.** When the bag lands (`_addDrop`), the owner sends `hu` [storeId, 'bag', bagId,
   amount, x, y, z]; every game draws it. The first player to walk over it sends `bc` [storeId,
   bagId]; the server checks the claimant's last good position (`room.positions`) is within 4 m of
   the bag (plus 0.3 s of their speed) and that they are not down, drops a claim from further away
   (a strike), and gives the bag to the first good claim, paying out with `$` events: **a crew member's
   claim is split equally between the crew still within 60 m of the shop; anyone else's claim is
   all theirs** (snatching the bag is part of the fun). The owner's `_takeDrop` (holdup.js:915)
   never pays by itself online. The safe works the same way.
7. **The heat.** The alarm, a shopper getting out or the camera footage (holdup.js:1195 `_report`)
   give heat to every crew member: the owner sends `hu` [storeId, 'heat', level, delay] and the
   server passes it to each crew member, whose game raises its own wanted level.
8. **The end.** `hu` [storeId, 'end'] (or the owner leaving, or 3 minutes) releases the lock; other
   games show their own clerk again once the shop is out of everyone's view or 30 s later.

### 8.7 Wanted levels and the police, per player

- Each game's `Police` is that player's: their heat, their units, their roadblocks, their
  helicopter, as in single player. The units and officers are player-owned entities (§7.2), so
  everyone near sees the same cars chasing the same player, with sirens, PIT attempts and officers
  on foot. Observers see the helicopter as a puppet (police.js:856 with the `puppet` option).
- Heat is in P[17]: tags show stars, the radar blip flashes.
- A wanted player's cops chase and shoot only that player (`npcTarget`, below, keeps a police unit
  on its own player); their tracers are `sh` events for everyone, and a round that strays into
  another player hurts them (`pv` 'n'). Another player who shoots one of them commits `hitCop` or
  `killCop` against their **own** police (§7.6 `cr`), so two players can end up wanted together.
- **Hostile NPCs and other players.** Every armed NPC's brain is a `CombatBrain` (combat.js:480),
  whose target is always `game.player` (combat.js:508) and whose shots damage only `game.player`
  (`npcFire`, combat.js:1891). Online the owner's game picks the target across players with
  `mp.combat.npcTarget(brain, a)` (§6): police units and officers keep to their own player; the
  fort's soldiers, a hold-up clerk or guard (holdup.js:1132, :1634), a street encounter's security
  (encounters.js:1266) and an odd job's gang (oddjobs.js:900) take whoever provoked them (hit them,
  shot near them, robbed their shop, entered the base) and otherwise the nearest player they can
  see, local or remote (a remote one through a proxy with the puppet's position, velocity and
  vehicle). Their shots at a remote player are traced against its capsule and sent to that player
  as `pv` 'n' (§8.2), who applies the same damage `npcFire` would have done. The shop clerk at a gun
  shop stays each game's own scenery (§1), fighting only its own game's player.
- Arrest (main.js:1469) is still the wanted player's own business; others see the hands-up pose
  (P flag 2048) and the teleport.
- Patrol cars in traffic (stage 2, cell-owned) are witnesses for everyone (they're in every nearby
  game's `vehicles.list` as puppets with `isPolice`).
- **Fort Breakwater's soldiers** become cell-owned like the walkers (only the owner of the fort's
  cell spawns them, keyed by their post, fort.js:1595 area), so a firefight at the base looks the same
  to everyone, and by the rule above they fight **every** player at the base, not only their owner:
  the alarm on the owner's game goes off for any player inside the walls (fort.js:1795 hook, §6), an
  intruder who doesn't own the cell is shot at (`pv` 'n') and can shoot back (`hi` to the owner,
  §7.6). If fort.js's soldier code can't be split that way without rewriting it, the soldiers are
  switched off online and the base is open ground (decision 2's "off cleanly").

### 8.8 Balance, for a 12-year-old and his friends

- Starting cash $1,500 and a pistol; the gun shops' prices unchanged, so the big guns take saving.
- Equal bodies: 100 health and 100 armour at most for everyone online (no Rep or odd-job vitals
  perks, §1), Normal toughness for everyone (§6).
- No reward for knocking a player out; $50 to the one knocked out; protection; anti-farming.
- The minigun and the launchers keep their single-player prices ($9,500–$35,000).
- Friendly fire can't be switched off (decision 4: PvP is on); a "no PvP" world is a possible later
  option for the matchmaker (worlds by mode), not built now.

---------------------------------------------------------------------------------------------------
## 9. What it costs, per frame

Single player: one property check per hook (§5.14). Online, on top of the game:

| item | stage | draw calls | CPU per frame (aim) | allocation |
|---|---|---|---|---|
| 7 remote bodies (one instanced renderer) | 1 | ~14 + ~14 shadow, together | 0.3 ms (7 rig animations, like 7 crowd agents) | none per frame |
| their weapons in hand | 1 | 1–3 each when shown (≤ 70 m) | — | built once per weapon change |
| 7 remote cars | 1 | as any car: 7 near, 3 past 70 m, shadows by distance (vehicles.js:885–895) | 0.2 ms (puppet steps, voices) | none |
| name tags (HTML) | 1 | 0 | 0.1 ms (8 projections, 4 Hz rays) | none |
| receive and apply one `s` (≤ 2 KB) | 1 | — | ~0.1 ms at 10 Hz (JSON.parse) | the parsed message |
| build and send one `u` | 1 | — | < 0.05 ms at 10 Hz | one string |
| stage-2 entities (`s` up to ~2.2 KB, ≤ 22 KB/s, §3.10) | 2 | puppets are ordinary crowd agents and cars | +0.3 ms parse, owner extra AI as in §7.11 | parsed message |
| the background step under the pause menu (stage 1) | 1 | the ordinary view (the world is drawn behind the menu) | the game's own frame | — |
| the background step under the map/phone/photo | 1 | 0 (no render) | the game's own simulation | — |

Targets (checked by mp-test, §10): with 7 other players and their cars in view on **Medium**,
draw calls stay **under 1,000** (the stage-1 addition is ~100–150 over the ordinary view);
the CPU time of one frame rises by **≤ 1.5 ms** in stage 1 and **≤ 2.5 ms** in stage 2; network ≤
the §3.10 figures. (`game.cpuMs` is only measured in `_frame`, main.js:927–936, which the headless
harness freezes, so mp-test times the frame body itself, `VH.game._update(1 / 60)`, §10.3 check 14.) No per-frame allocation in the puppet, tag and capture paths (ring buffers and
reused arrays; JSON parse/stringify happen per message, ≤ 10 a second).

---------------------------------------------------------------------------------------------------

## 10. The test plan

### 10.1 server/test.mjs (MP-SERVER; run against `node local.mjs` and against `npx wrangler dev`)

Protocol, each as its own named check:
1. `GET /` answers 200 with the counts; `GET /nope` 404.
2. `hello` → `welcome` with id, name, world, label, clock, weather; a page-like Origin `null` works.
3. Names: too short/long, bad characters → cleaned or "Player n"; swears starred; "Sam", "sam",
   "SAM" → "Sam", "sam 2", "SAM 3"; a 16-character name dedupes within 16.
4. Chat: relayed to everyone filtered; disguises starred; links/e-mails/phones/handles starred;
   121 characters cut; 4 lines in 1 s → the 4th dropped with `S`; a repeated line within 10 s dropped.
5. P/V relay: B receives A's records within 200 ms, unchanged in shape; out-of-range values dropped;
   a 500 m jump without a teleport counter change dropped.
6. Interest: a player 1 km away gets the other only in `far`, once a second.
7. Limits: a 17 KB message dropped; 45 messages in a second → closed 4001; 20 malformed → 4001;
   no `hello` in 5 s → 4004; version 2 → 4002; 10 s of silence → closed 4000 and `L` timeout to
   the others within 11 s.
8. Matchmaking: 9 clients → 8 in world A, the 9th in world B; one leaves A; the next joins A (the
   fullest with room); B's last player leaves → B disappears from `GET /`; a 9th `hello` racing
   into A → 4003 then B.
9. Reconnect: drop A's socket (TEST admin `drop`), reconnect with `rejoin` → same id, "is back".
10. Clock: two clients' computed hours agree within 0.01 h; advance 60 s of wall time (or fake
    `now`) → +1 h. Weather: admin sets rain → `W` to all; a late joiner's `welcome` has it.
11. Spot claims: two `tk` for the same spot and generation in the same tick → one `C` to the
    first, the second told it's taken; then a `tk` for that spot with the next generation and a new
    nid → granted (a refilled spot is claimable), `C` carries gen + 1; a stale generation → refused;
    a late joiner's `welcome.spots` lists both generations' nids.
12. Privacy: after a run, the storage holds only matchmaker rows and world epochs (wrangler dev:
    list the storage; local: no files written); the code has no reads of IP headers (a grep in the
    test).
13. (stage 2) ownership: two clients teleported into the same empty area in one tick → every
    covered cell has exactly one owner; the owner moves 600 m away → the other gets `+` with the
    cached states; states from a non-owner are dropped; a new entity sent for a cell the sender
    lost a tick earlier → `['r', nid]`; an owner sending flag 64 (away) keeps its cells, flag 4096
    (hidden) loses them at the next pass; a dropped owner's cells go to the other at the next pass
    and its rejoin `welcome` carries `snap.ents` with the new owners.
14. (stage 3) `pv` beyond range, too fast, with a weapon not in hand (P[11] 'pistol', `pv`
    'sniper'), with a weapon in hand for less than 0.3 s, 'tankmg' from a player on foot, or kind
    'n' naming an NPC the sender doesn't own → dropped; P[11] changed 10 times in a second → records
    dropped; `ko` → `K` to all; hold-up lock: second lock refused; two bag claims → one winner; a bag
    claim from 30 m → dropped; crew split amounts add up.

Filter unit tests (no server needed) as §4.5.

### 10.2 tools/mp-bots.mjs (MP-SERVER)

`node tools/mp-bots.mjs --server ws://127.0.0.1:8787 --n 6 [--route circle|road|park] [--at x,z]
[--kinds car,bike,bus,plane,heli,tank] [--chat] [--fire] [--seconds 120]`: plain Node WebSocket
clients that join with names "Bot 1"…, valid looks and protocol, and send P/V at 10 Hz along their
route (on foot, or "driving" a vehicle of the next kind with a fake nid and descriptor, lights and
horn now and then), optional chat lines (some with disguised swears to see starred), optional `sh`
events (stage 3: `pv` against a named page player at a legal rate). They print what they receive
per second (messages and bytes) so the budget can be read off.

### 10.3 tools/mp-test.mjs (MP-CLIENT-1, extended by MP-STREETS and MP-TROUBLE)

Starts `node server/local.mjs` on a free port with `TEST=1`, opens **one** browser with 2–3 pages
(`quality: 'low'`, 800×450, one page at 1280×720), **each page in its own browser context**
(`browser.newContext()`: one browser process, but each page has its own localStorage, so each has
its own online profile, name and look, and headless.mjs's per-page `localStorage.clear()`,
headless.mjs:38, can't wipe another page's profile), boots each like tools/headless.mjs does (its
own multi-page boot; `headless.mjs` may gain an exported `bootPage(context, …)` without changing
`boot()`), drives them **with real key presses** (`T.hold/T.press`, typing into the chat box with
`page.keyboard`), lets real time pass between steps so ticks flow, and asserts what each page sees.
Screenshots of each page of the others at 1280×720 and 800×450 (looked at).

Two ways of stepping a page, used for different things: `VH.game.advance(s)` (main.js:853) runs the
simulation whatever the state (it never takes the map, phone, pause or photo branches), so it is
for moving about; **anything about menus, the map, the phone or photo mode, and the CPU check, steps
with `VH.game._update(1 / 60)`** in a loop, the real frame body with its state branches (the harness
keeps the rAF loop frozen either way).

Stage 1 assertions:
1. **Inert**: before Multiplayer is clicked, no `WebSocket` was constructed (a counter installed by
   `addInitScript`), `game.mp.active === false`, no `mp-` DOM.
2. **No server**: with `VH.MP_SERVER_URL = ''` and no saved address, the screen says so and Play
   is disabled; no socket opened.
3. **Join**: name and outfit typed in; Play; `welcome` name shown; page B joins the same world; each
   page has a puppet of the other within 1 s; standing still 1 s, A's position on B matches A's own
   within 0.3 m; outfits' colours match the chosen look.
4. **Moves**: A walks, runs (Shift), crouches (C), jumps (Space), climbs a known ledge, gets knocked
   (teleport onto a fall) → B's puppet shows the matching mode and flags; screenshots.
5. **Every vehicle kind**: A gets into a parked car (F) → B's copy at that spot becomes the puppet
   (still one car within 6 m), drives 10 s → B's puppet within 2 m of A's car (time-aligned), headlights
   (G) and horn (H) flags; then a motorbike (lean visible), a bus (fleet fixed spot), a plane and a
   helicopter at the airfield, the tank at the fort (turret turning) — each puppet the right type and
   colour. Two pages pressing F on the same car → one gets in, the other "Someone beat you to it".
   **Puppets stay**: A drives the parked-spot car 300 m from B (inside the 400 m interest, beyond
   `_streamParked`'s 150 m) and parks it → B's puppet still exists and is where A left it, sampled
   for 10 s; A gets out and walks 200 m away → A's own car still exists on A (its `persistent`
   survived `_streamFixed` and getting out). **Refilled spots**: A drives the fort tank (and an
   airfield plane) out of everyone's view → the spot refills on both pages while nobody looks; B
   takes the fresh one with F → B gets in (no "Someone beat you to it"), its nid differs from A's,
   and each page has exactly one copy of each tank. **Vehicle weapons**: A fires the tank's cannon
   and machine gun, then a jet's rockets and guns → B receives `pj` for each shell and rocket and
   draws it in flight, `sh` tracers for the guns, and `fx` for the blasts. **Props**: A's car
   flattens a lamp post → B's collider for that post is disabled within 0.5 s and B drives through
   the spot.
6. **Collisions**: A's car drives into B's parked car puppet and B's car into A's → each bounces on
   its own screen; neither passes through; no damage to puppets.
7. **Clock and weather**: hours agree within 0.02 h across pages; while A is paused the hours keep
   rising on A; admin rain → both pages' `weather.state` within 1 s; *Always daytime* set on A
   changes nothing online; A opens photo mode, admin sets a storm, A closes photo mode → A's
   `weather.state` is the storm within 1 s (not the weather from before the panel).
8. **Chat**: A presses T, types, Enter → B's feed has "A: text"; a disguised swear starred; a link
   and a phone number starred; 4 lines in a second → the slow-down line; B mutes A in the Players
   pane → A's next line absent on B; B turns Chat off → no player lines; Esc in the chat box doesn't
   open the pause menu.
9. **List**: holding L on B shows A and B with labels; join/leave lines appear.
10. **Pause rule** (stepped with `_update`, above): A opens the pause menu → B still sees A
    standing (away tag); A's puppets of B keep moving behind A's menu; A opens the map and the phone
    → the same; A's car, paused while moving, comes to a stop. **Held hands**: with the map open A
    holds W for 1 s → A's position is unchanged on A and on B; in a plane, the map open and W/S/A/D
    held → its attitude doesn't change. **Own simulation**: A throws a grenade and opens the pause
    menu at once → the grenade lands and explodes on A within its fuse time, and B gets its `fx` at
    the same time it would have without the menu; the same with the map, and in a ui dialog.
11. **Disconnect/reconnect**: close page A → B shows "A left/lost connection" and removes A's
    puppet within 11 s; admin `drop` on B → B's banner, then reconnected within 5 s with the same id;
    restart the server → both reconnect into one new world.
12. **Overflow**: 7 bots + A + B → B (the 9th) gets "Vicehaven 2"; bots leave; a new page joins A's
    world.
13. **Story off and the profile**: before the run the test writes a known story save (one with
    the story finished up to d19 and some Rep), the achievements profile and the challenge records;
    the online pages run with `noAutoSave` **off**. During the session: money spent and earned; A
    **buys a car at the Gateway Pound auction with real keys** (E at the counter, gateway.js:1908's
    direct save); the test also calls `VH.game.missions.save()` and `.autoSave()` from the page;
    A pauses (a save) and uses *Save game*. After it: `vicehaven.save.v1`, `vicehaven.achievements.v1`
    and `vicehaven.records.v1` are **byte-identical**, the online profile holds the money, a new
    profile's Street Rep is level 1 and `player.maxHealth`/`maxArmor` are 100 online whatever the
    profile's Rep, `missions.run` was null throughout, `missions.available()` empty, no mission blip
    was ever listed, the phone shows no Messages/Story, the fair's Golden Grabber case is visible and
    its prompt enabled, the gun is in the online character's hand (`combat._model` parented under the
    new model's elbow), the night tip never shown; on the full map a remote player is listed as
    "Player", never "Story job"; after *Leave Multiplayer*, Continue loads the story save with its
    money, Rep and Jay's model with the gun in his hand.
14. **Cost**: 7 bots driving round A's camera on Medium → `renderer.info.render.calls` < 1,000;
    CPU: the mean time of `VH.game._update(1 / 60)` over 120 calls after 60 warm-up calls (the real
    frame body, render included; `game.cpuMs` isn't updated under the harness), with the bots in view
    against the same view without them: the difference ≤ 1.5 ms (looked at as numbers, a busy machine
    noted); `net.stats` per second within §3.10.
15. **Cloudflare**: once per stage, the same join/move/chat checks against `npx wrangler dev`.

Stage 2 adds: entity sets within 100 m equal on both pages (nids), positions within 1 m
time-aligned; A runs over a walker → B sees that nid go down within 0.5 s; a car shot to a wreck
on A is a wreck on B; a parked car shoved by B's car moves on both; **hand-over**: A owns the cells,
drives 600 m away → B's `o` shows cells gained, and B's view of the 60 m round it never gains or
loses a nid during the hand-over (sampled every 100 ms); **arriving together**: A and B teleported
into an empty area on the same frame → one owner per cell, no duplicate nids, after 5 s the
walker count near them is the target (not double); ride-along on a bike (pillion shown); budget
(≤ 24 KB/s up, ≤ 25 KB/s down, averaged over 10 s, in the worst-case line-up of §3.10: three
players about 250 m apart; the typical figures recorded); draw calls. And, for the review's stage-2 findings:
- **hidden tab**: A (owning the cells round B) is hidden (the page's `document.hidden` overridden
  and `visibilitychange` dispatched, or CDP `Page.setWebLifecycleState` frozen) → B gains those
  cells within 1 s; A opens the map instead → no cell changes owner (sampled for 5 s);
- **reconnect**: A owns cells round itself and B; admin `drop` on A; B takes the cells; A
  reconnects → no nid exists twice on either page within 300 m and each page's entity set within
  100 m matches the other's (sampled every 100 ms for 5 s), and the walker count near A is the
  target, not double;
- **local removals**: B stands next to traffic and walkers A owns; A rides the shuttle to the
  other end of the map; then A's police lose interest and A finishes an odd job → B's set of nids
  within 60 m never loses one in view (sampled every 100 ms); a car A owns released this way is
  driven on as traffic;
- **orphans**: A and B cross a cell border back and forth for 30 s while traffic spawns round
  them → `net.stats.orphans` is 0 on both, and no puppet goes 5 s without an E record in view;
- **passenger**: B rides in A's car; B presses H and G → A's horn and lights unchanged on both
  pages; B presses F → B is out by a door and A's car still has A as its driver on A and is still
  a puppet on B; with B as a passenger A drives into a chop shop → only A gets the offer.

Stage 3 adds: A aims and fires at B (real keys) → B's health drops by the PvP table; B knocked out
→ "A took out B" on every page; B respawns at the nearest hospital, $50 less, protected (A's next
shots do nothing for 5 s); a forged `pv` from A's console at 10× the rate, from 500 m, or with a
weapon A isn't holding (P[11] 'pistol', `pv` 'sniper') does nothing (server and B); a `bc` from 30 m
does nothing; melee, stun, a grenade at B's feet, running B over; **held**: B opens the gun-shop
card (E at the counter) → A's shots do nothing to B and A gets no hit marker; B, at the card, is
knocked out by something with no owner (the test calls `player.knock(1000, 'explosion')`) → B
respawns with the card closed and can move;
**vehicle weapons**: A in the tank fires the machine gun at B → B's health drops; the cannon at
B's feet → "A took out B"; the same with a jet's guns and rockets; **NPCs**: A owns the fort's
cell; B walks into the base → the alarm goes off on A, the soldiers shoot at B and B's health drops
(`pv` 'n'), B shoots a soldier → it goes down on both pages; **equal bodies**: a profile at Rep
level 40 has 100 maximum health online; A kills a pedestrian → A wanted,
B sees A's police cars chasing A; B shoots A's cop → B wanted too; hold-up: A holds up a shop, B sees
the clerk's hands up, the till and the bag; B covers → crew; B grabs the bag → both paid half; B
can't start a second hold-up there; anti-farming after 3 knock-outs; car-jack of A by B at low speed.

### 10.4 Single-player regression (every stage, every fixer)

`node --check` on every touched file; `cd /home/user/gta6 && timeout 1200 nice -n -10 node
vicehaven/tools/smoke.mjs` (73/73, COMMON.md's rules for the timing and memory flukes);
`node tools/save-test.mjs`; `node tools/validate-story.mjs`; `node tools/dry-run.mjs --dlc`; and
mp-test's check 1 (inert) plus an "after a session" check: Leave Multiplayer → New Game behaves as
before (Jay's model with the gun in his hand, his name, the story starts, daytime key works,
weather follows the setting, `input.held` false, the challenge records are the machine's own again),
and Continue brings back the story's Rep with its health and armour perks.

---------------------------------------------------------------------------------------------------

## 11. Risks, and how each stage is proved

| risk | likelihood / harm | answer |
|---|---|---|
| the free-plan figures differ from §4.8 | medium / the server stops for the day | README checks them at deploy time; adaptive rates; `TICK_HZ` in one place; `GET /` shows counts |
| a hook changes single player | low / high | every hook guarded; mp-test check 1 and the "after a session" check; smoke, save-test, validate-story and dry-run each stage |
| the story save gets touched | low / high | the redirect is inside `MissionEngine.save()`/`autoSave()`, the only writers of the key, so a direct caller (gateway.js:1908, :1989, or one added later) can't reach it; `_autoSave` redirected too; the guarded read in `reset()`; check 13 compares bytes after a Pound purchase and direct `save()`/`autoSave()` calls with `noAutoSave` off |
| story progress leaks into free roam | medium / a spoiled story, a missing fair game | only the free-roam gate ids are set online (§5.4); fares, Rep back-dating, achievements and their counters kept away from it; check 13 (the Golden Grabber, Rep level, byte-identical achievements and records) |
| a menu freezes what others see | medium / grenades hanging, chases stopping | menus hold only our input (`input.held`); `mp.background` runs our simulation including `combat.update`; ambient and odd jobs' gates opened online; check 10 |
| draw calls with 7 players | medium / frame rate | instanced bodies, cars' own LOD, HTML tags; check 14 |
| car contacts look wrong with lag | medium / feel | kinematic puppets, each driver resolves their own car; tuned in check 6 |
| hand-over pops or duplicates | medium / "nothing missing" | adopt in place, server accepts only the owner, cached state to the new owner, refused new entities removed (`r`), orphan watchdog, reconcile by nid after a reconnect, removal by any system is a request (§7.4); stage-2 hand-over, arriving-together, reconnect, local-removal and orphan checks |
| spot vehicles vanish or double | medium / "nothing missing" | puppets made from spot copies become `role 'remote'`, persistent and detached from their spot; spot generations give every claimed vehicle its own nid; check 5 |
| a slow laptop owns busy cells | medium / its frame rate | Medium-preset targets everywhere; the owner rule spreads cells; option later: clients report fps and the server prefers faster owners for contested cells |
| hidden tabs dropped | high / a reconnect | heartbeat, rejoin within 60 s, hidden tabs (flag 4096, not the menu flag) don't own cells |
| filters too weak or too strict | medium / rude text or "Scunthorpe" | tests with disguises and a clean corpus; the list in its own file |
| PvP cheating | medium / annoyance | **accepted and said plainly**: each game is the authority for its own body, money and weapons, so anyone using the browser's developer tools can cheat (§1, §8.2); what is cheap is checked (server: rates, ranges, the weapon in hand for 0.3 s, at most 5 weapon changes a second, vehicle guns only from that vehicle, NPC hits only from owned NPCs, bag claims within 4 m; victim: range, sight, rate, protection, held); the in-game console is limited and `godMode` cleared; stage-3 forged-message checks |
| players frozen by a shop card or script get hurt or stay frozen | medium / unfair, stuck | held players (P mode 8/9) can't be hurt by players or their NPCs; respawn releases every hold (§5.12); stage-3 held check |
| place casts differ between screens | certain / small | documented; the club and fair on the world clock; hold-up clerks and fort soldiers shared in stage 3 |
| the airport closed online disappoints | medium / small | the planes and helicopters at the airfield still fly; a notice explains; flights could later run from the world seed |

**How each stage is proved**: its list in MP.md, each item mapped to a numbered mp-test assertion
(stage 1: 1–15; stage 2 and 3 as §10.3), passing against the local server and once against
`npx wrangler dev`, with the bots filling the world to 8, screenshots from each page looked at, the
cost numbers recorded, and the single-player regression of §10.4. The MP-CHECK reviewers then play it
adversarially with their own scripts.

---------------------------------------------------------------------------------------------------

## 12. Review changes

What MP-DESIGN2 did with each finding of the design review (docs/dev/reports/MP-DESIGN-REVIEW.md),
each first checked against the code. All 25 were checked: 24 are real as reported and changed;
finding 9 is real except its m23 part, and its real part is changed.

| # | finding (severity) | verdict | what changed |
|---|---|---|---|
| 1 | The story save is written online by gateway.js:1908 and :1989 (high) | real | `MissionEngine.save()` and `autoSave()` hand over to `mp.saveProfile()` themselves (§5.3, §6), so no caller can write `vicehaven.save.v1` online; `_autoSave`'s redirect moved before `noAutoSave`; check 13 buys at the Pound and calls both directly with `noAutoSave` off |
| 2 | Remote cars vanish: spot copies keep `role 'parked'`, `_streamFixed` resets `persistent` (high) | real | the conversion sets `role 'remote'` and `persistent`, detaches a fixed-spot copy from its spot and keeps a kerb spot linked; our own networked car keeps `persistent` across `vehicle:exit` (not `keep`, which the chop shop refuses) (§5.8); check 5 "puppets stay" |
| 3 | A new profile back-dates Street Rep from the opened gates; Rep perks unbalance PvP (medium) | real | only free-roam gate ids are set (finding 9); a new profile carries an explicit level-1 Rep record; Rep's and the odd jobs' health and armour perks don't apply online (§1, §5.2–5.4, §8.8, hooks rep.js:181, oddjobs.js:1192); checks 13 and stage 3 |
| 4 | The map leaves `input.enabled` true, so the background step moves the player (medium) | real | new `input.held` (input.js) set only around the background simulation; the chat box disables input as the phone does (§5.5, §6); check 10 "held hands" |
| 5 | Menus still freeze our grenades, fires, ambient chase and odd jobs (medium) | real | `mp.background` runs `combat.update` and `_waterRescue` under `input.held`; a ui dialog runs `combat.update` online; ambient.js:240 and oddjobs.js:523 open online; the remaining state gates classified (§5.5, §6); check 10 "own simulation" |
| 6 | Photo mode puts back the old weather on close (medium) | real | a `W` during photo mode only updates the record; `closePhoto` → `mp.onPhotoClosed()` re-applies the server's weather (§5.9, §6); check 7 |
| 7 | A refilled fixed spot shares the old nid and claim (medium) | real | spot generations on the server; a claim carries `gen` and a fresh nid; `C` [spotId, gen, owner, nid]; refills wait until no player is close or looking (§3.2, §3.7, §4.3, §5.8, §7.5); server test 11, check 5 "refilled spots" |
| 8 | PvP hits players held by the gun-shop card or a script; they respawn frozen (medium) | real | held players (P mode 8/9) can't be hurt by players, their NPCs, credited car hits or blasts; respawn closes the gun-shop card and clears every hold (§3.5, §5.12, §8.2–8.4); stage-3 "held" check |
| 9 | Opening every story gate removes the Golden Grabber, opens the d27 store, removes the m23 garage (medium) | real, except the m23 part | the m23 swap (activities.js:156) is only where a Dex's-list *mission job* starts, and those jobs are off online: not a world change. The rest is real: online `missions.completed` = the free-roam gate set (guns, taxi, VIP deck, pickups), never d19/d27; `missions.available()` empty online (no Hustle asks for a job); taxi fares ignore story `after` online (§1, §5.4, §6); check 13 |
| 10 | The server can't tell a hidden tab from an open menu (medium) | real | new P flag 4096 *hidden*, set by MPNet from `document.hidden`; only it gives up cells; `away` (64) never moves cells (§3.5, §5.13, §7.7); server test 13, stage-2 "hidden tab" check |
| 11 | Reconnecting duplicates street life (medium) | real | while offline MPWorld spawns, removes and adopts nothing; the rejoin `welcome` carries `snap.ents`; the client reconciles by nid before sending (§3.4, §5.13, §7.7); stage-2 "reconnect" check |
| 12 | Fast travel, the police, ambient, encounters, odd jobs and the club remove things by our own view (medium) | real | "removal is a request": MPWorld wraps `vehicles.remove`/`crowd.remove`; puppets are never removed locally, owned things another player sees are released to the street, the rest go with `x` (§7.4, §6); also covers Ironside's crusher and later code; stage-2 "local removals" check |
| 13 | Hostile NPCs can only target and hurt their own owner (medium) | real | `CombatBrain._target(a)` asks `mp.combat.npcTarget` (police keep to their player; soldiers, clerks, guards, security and gangs take whoever provoked them or the nearest player); hits on remote players go as `pv` kind 'n'; the fort's alarm counts every player (§3.7, §6, §8.2, §8.7); stage-3 "NPCs" check |
| 14 | Vehicle weapons bypass the `pj`/`sh`/`pv` hooks (medium) | real | `pj` comes from watching `combat.thrown` (covers the tank's shell and aircraft rockets; the two combat wrappers dropped); one `vehicleShot` line each in tank.js and aircraft.js sends `sh` and, in stage 3, `pv` 'tankmg'/'airgun', checked by the server against the driven vehicle; rocket blasts credited (§5.6, §6, §8.2, §8.3); checks 5 and stage 3 |
| 15 | PvP and hold-up checks are easier to cheat than claimed (medium) | real | the false claim removed; the accepted risk stated plainly (§1, §8.2, §11, MULTIPLAYER.md and server/README.md); added: weapon in hand ≥ 0.3 s from the server's P[11] history, ≤ 5 weapon changes a second, vehicle guns only from that vehicle, NPC hits only from owned NPCs, bag claims within 4 m; `godMode` cleared and the console limited (§4.3, §5.4, §8.2, §8.6); server test 14 and a forged-weapon check |
| 16 | The test plan can't prove decision 3 or the CPU cost (medium) | real | pages in separate browser contexts; menus and cost stepped with `_update(1/60)` (advance() skips the state branches); CPU from timing `_update`; check 13 with `noAutoSave` off, the Pound purchase, direct save calls, the achievements and records bytes; new checks for findings 2, 4–8, 10–14, 19, 22, 23 (§9, §10) |
| 17 | The stage-2 bandwidth figures don't add up (medium) | real (6.75 + 11.25 = 18 KB/s > 12) | compact E records grouped by cell (~40 B and ~65 B), rates by the nearest other player's distance, standing things nearly silent; worked again honestly: ~9.5 KB/s per neighbourhood, about 21 KB/s up and 22 KB/s down in the worst case, ~6 and ~10 typical (the free plan counts messages, not bytes, §4.8, and the messages don't rise); the test asserts ≤ 24 up and ≤ 25 down (§3.8, §3.10, §7.11, §9, §10.3) |
| 18 | Fleet riders aim drive-bys with the local camera (low) | real | fleet.js:1333 takes `aimYaw` like bikes.js:915 (§5.7, §6) |
| 19 | The full map lists remote players as Story jobs (low) | real | mapview.js `TYPES.player` and the list's "Now" section (§5.11, §6); check 13 |
| 20 | Passengers corrupt the driver's car (low) | real | `_playerExtras` skipped for a puppet; `exitVehicle` hands a passenger to `exitPassenger`, which never touches the car; car-acting features (chop shop, body shop, duty, stunt jumps) see no vehicle when it is a puppet (§6, §7.9); stage-2 "passenger" check |
| 21 | The gun is attached to Jay's model before the swap (low) | real | the model swap now comes before `combat.load`; quit puts Jay's model back and calls `combat._attachModel()` (§5.2); checks 13 and §10.4 |
| 22 | Smashed street props are not shared (low) | real | `vehicle:smash` of our car → `fx` 's' with the prop type; receivers knock over the same collider (§3.7, §5.6, §5.7); check 5 "props" |
| 23 | Online play counts towards story trophies and challenge records (low) | real | `_bump` returns online; challenge records live in the profile while online (§1, §5.3, §5.4, §6); check 13 compares both keys' bytes |
| 24 | The night tip says "Press T for daytime" online (low) | real | the tip is not shown online; the online tip mentions Night brightness (§5.4, §6) |
| 25 | A hand-over window can leave an orphan frozen puppet (low) | real | the server answers a refused new entity with `['r', nid]` and the owner removes it; unacknowledged entities are removed, not turned into puppets, on `-`; a puppet silent for 5 s in interest is removed out of view and counted (§3.8, §7.7); server test 13, stage-2 "orphans" check |
