# VICEHAVEN Online — the multiplayer server

This folder is the server for VICEHAVEN's Multiplayer: one shared world (free roam, up to 8
players) for whoever presses **Multiplayer** on the title screen. It runs in two places from the
same code:

- **Cloudflare** (Workers + Durable Objects, free plan): for playing over the internet. You deploy
  it once from this folder; it costs nothing at the sizes below.
- **Plain Node** (`node local.mjs`): for the tests, and for playing on your home network.

The game itself has no dependencies and needs none of this unless you play online.

---------------------------------------------------------------------------------------------------
## 1. What you need

- **Node.js 20 or newer** (`node --version`). From nodejs.org, or your package manager.
- For Cloudflare: a **Cloudflare account** (free; dash.cloudflare.com/sign-up). No card is needed for
  the free plan.
- Then, once, in this folder:

```sh
cd vicehaven/server
npm install          # ws (for local.mjs and the tests) and wrangler 4 (Cloudflare's tool)
```

`node_modules/` and wrangler's `.wrangler/` folder are git-ignored.

---------------------------------------------------------------------------------------------------
## 2. Deploy to Cloudflare (from nothing)

```sh
cd vicehaven/server
npx wrangler login       # opens a browser: log in to Cloudflare and allow wrangler
npx wrangler deploy      # uploads worker.js and creates the two Durable Object classes
```

The first `deploy` may ask you to pick a **workers.dev subdomain** for your account (any free name,
e.g. `sams-dad`); that is a one-off. It ends by printing the address, for example:

```
https://vicehaven-online.sams-dad.workers.dev
```

**Check it is running:** open that address in a browser. It answers with one line:

```
VICEHAVEN Online is running · 0 worlds · 0 players
```

**Put the address in the game.** The game talks to the same address with `wss://` instead of
`https://`:

```
wss://vicehaven-online.sams-dad.workers.dev
```

Either build it into the game (everyone who gets the HTML file is set up):

```sh
cd vicehaven
node tools/bundle.mjs --server wss://vicehaven-online.sams-dad.workers.dev
# → dist/vicehaven.html, with the address written into js/mp-config.js's one line
```

or type it in the game: **Multiplayer → Advanced → Server** (remembered on that computer). With no
address at all, the Multiplayer screen says plainly that no server is set up yet.

The free plan needs SQLite-backed Durable Objects: `wrangler.toml` already declares both classes
under `new_sqlite_classes` in its `v1` migration, so nothing has to be set in the dashboard.

**Updating** after a change to the server code: `npx wrangler deploy` again. Players online at the
time are disconnected by Cloudflare, and their games reconnect by themselves within a few seconds.

---------------------------------------------------------------------------------------------------
## 3. Play on your home network instead (no Cloudflare)

```sh
cd vicehaven/server
node local.mjs                 # port 8787 on every network interface
PORT=9000 node local.mjs       # another port
HOST=127.0.0.1 node local.mjs  # this computer only
```

It prints `ws://<this machine>:8787/play`. In the game, on each computer: Multiplayer → Advanced →
Server: `ws://192.168.1.20:8787` (that computer's address on your network; `ipconfig` on Windows,
`ip addr` or `ifconfig` elsewhere). Your firewall may ask to let Node accept connections on that
port. Stop it with Ctrl+C (players are told the server is restarting).

A game page opened from a file (`file://`) can use `ws://` and `wss://`. A game page served over
`https://` can only use `wss://` (browsers block plain `ws://` from secure pages).

---------------------------------------------------------------------------------------------------
## 4. Switching it off

- **For a while:** Cloudflare dashboard → Workers & Pages → `vicehaven-online` → Settings → Domains &
  Routes → turn off the `workers.dev` route. The address stops answering; turn it back on later.
- **For good:** `npx wrangler delete` in this folder (or Settings → Delete in the dashboard). That
  removes the Worker, both Durable Object classes and everything they stored (the small world
  table; see Privacy).
- **The home-network server:** Ctrl+C.

---------------------------------------------------------------------------------------------------
## 5. What 8 players for 3 hours cost on the free plan

**The Cloudflare pricing pages could not be reached from the machine this was built on**, so these
are the free-plan figures assumed (as published in 2025–2026). Please check them against
developers.cloudflare.com → Workers → Platform → Pricing / Limits, and Durable Objects → Platform →
Pricing / Limits, before relying on them:

| free plan (assumed) | per day |
|---|---|
| Worker requests | 100,000 |
| Durable Object requests (SQLite-backed classes only) | 100,000 |
| Durable Object duration (billed at 128 MB per awake object) | 13,000 GB-s |
| WebSocket messages *received* by a Durable Object | billed as requests at **20 messages : 1 request** (messages sent are free) |
| SQLite storage | 5 GB stored, 5 million rows read, 100,000 rows written |

When a daily limit runs out, new requests fail until 00:00 UTC; nothing is charged.

**Measured** with `tools/mp-bots.mjs` (8 bots together in one world, every one driving or walking at
the full 10 updates a second, the worst case): each player sends 10 messages a second (1.6 KB/s)
and receives 9–10 (about 9.4 KB/s, 11 KB/s for the busiest); the world receives **80 messages a
second**. The game sends fewer when nobody is near or a player stands still (2 a second, 1 from a
hidden tab), about 6 a second on a typical mix.

| 8 players, 3 hours | worst case (10 msgs/s each) | typical (~6 msgs/s each) |
|---|---|---|
| messages received: 8 × rate × 10,800 s | 864,000 → **43,200 requests** | 518,400 → **25,920 requests** |
| connections (Worker request + matchmaker + world, ~10 per player with reconnects) | ~240 | ~240 |
| world → matchmaker reports (each join and leave, and 1 a minute) | ~200 | ~200 |
| **Durable Object requests, total** | **~43,600 of 100,000** | **~26,400** |
| Worker requests | ~100 of 100,000 | same |
| duration: one world awake 3 h × 0.125 GB | 1,350 GB-s of 13,000 | same |
| storage rows written (the world table on each join/leave; a world's epoch) | < 500 of 100,000 | same |
| a second full world at the same time | doubles messages and duration: ~87,000 requests | ~52,000 |

**Shared streets (stage 2) add bytes, not messages.** The street life one player's game looks after
for the others (traffic, walkers, parked cars someone touched) rides in the same once-per-tick
message, so the request figures above do not change. It costs bandwidth on the players' connections
(Durable Objects bill no bandwidth). Measured with three game pages a cell apart in downtown and 5
bots (8 players, a quiet street with about 95 cars and people round them, no firefight):

| per player | messages a second | KB/s |
|---|---|---|
| the game that owns the street: up (its player, its car and the street life) | 5–7 | 12–13 |
| the same game: down (the 7 other players) | 10 | 6.5 |
| a player next to it: down (the 7 others and the street life) | 10 | 15–19 |
| a player next to it: up | 2 | 0.2 |

With two players alone the street life is about 6–7 KB/s up and 6–9 KB/s down (`tools/mp-test.mjs`
check 24). The design's worst case is ~21 KB/s up and ~22 KB/s down: a busy downtown with a full
world can come close to it (a home connection carries that easily; a phone's data allowance would
notice over an evening: 3 hours at 19 KB/s is about 200 MB).

**Trouble together (stage 3) adds no messages either.** Hits, knock-outs and hold-ups are events
inside the same tick message: a firefight adds a few hundred bytes a second (a hit is about 30 bytes,
at most the gun's fire rate; a shop's state 4 a second at most, to players near the shop).

So one full world for an evening fits with plenty to spare; two full worlds for 3 hours at the worst
case come close to the daily request limit. A world with nobody in it stops its timer and costs
nothing. If the limits change, the rates are constants: `TICK_HZ` in `protocol.mjs` and the idle
rates in `js/mp-net.js` (keep the two `PROTOCOL` numbers equal; a test compares them).

To read the figures yourself: `node ../tools/mp-bots.mjs --server wss://… --n 8 --seconds 60` prints
messages and bytes a second per bot and in all, and the requests an hour they come to.

---------------------------------------------------------------------------------------------------
## 6. How it works (the short version)

- `GET /` answers the one-line status. `GET /play` is the WebSocket the game opens. Anything else
  is 404. Any page origin is accepted (a page opened as a file sends Origin `null`; nothing here is
  secret).
- **Matchmaking** (`matchmaker.mjs`, one Durable Object called `main`): a new player goes into the
  fullest world that has room (8 players at most); when every world is full the next player starts
  a new one ("Vicehaven 2" …); a world with nobody in it ends. A player who drops comes back to the
  same world, with the same id and name, if they return within 60 s.
- **A world** (`room.mjs`, one Durable Object each): the players and their latest records, the world
  clock (one game hour per real minute, every world starts at 9:00) and the weather (the game's own
  five states and timings, clear for the first 4 minutes), the relay (full rate to players within
  400 m, a once-a-second map blip beyond), events to players within 300 m, chat to everyone, and
  which parked car is whose. It sends each player at most one message per 100 ms tick.
- **Protection** (`protocol.mjs` has every number):
  - names 3–16 characters (letters, digits, space, `_`, `-`), unique in the world (" 2" added), rude
    words starred, mostly-starred names, "Player n" look-alikes and a few names nobody may play under
    (Admin, Moderator, Hitler, Nazi) become "Player n";
  - chat up to 120 characters, swears and slurs starred even in disguise (l33t digits, repeated
    letters, spaces, dots or emoji between letters, a word split by spaces, digits or "boy" and the
    like round a word, look-alike letters from other alphabets and small capitals, common sound-alike
    spellings), "kill yourself" and the like, links, e-mail addresses, phone numbers and @handles
    starred whole, about one line a second (bursts of 3), the same line twice in 10 s dropped;
    the word list is `filter-words.mjs` (patterns with masked middles), the rules `filter.mjs`;
  - messages over 16 KB dropped; more than 12 a second (over 3 s) dropped; a flood (a bucket of 80
    messages refilled at 20 a second runs dry), or 20 broken messages, closes the connection (the
    backlog a few seconds of Wi-Fi trouble releases at once fits in the bucket); no `hello` in 5 s or
    10 s of silence closes it; a full world keeps a dropped player's place for 60 s;
    impossible positions and speeds are dropped.
  - Mute and Chat on/off are in the game (the server always relays). A mute is kept by the player's
    mute tag, a hash of a random key their game keeps and this world's salt: it holds when they drop
    and come back or close the tab and rejoin, and means nothing in another world.
- **Shared streets (stage 2)**: the map is cut into 128 m cells; every half second the world gives
  each cell some player covers (the 5 × 5 round them) one owner, the nearest awake player (a hidden
  tab owns nothing; a player in a menu keeps theirs; an owner keeps a cell until someone is two cells
  nearer). The owner's game streams that street life; the world keeps the latest state of every
  thing, accepts states only from its owner, hands things over in place (`'+'`, `'e+'`, `'e-'`) when
  a cell or a thing changes owner or a player leaves, refuses new things in a cell the sender no
  longer owns (`'r'`), sends each player only the 5 × 5 cells round them, and passes hits, shoves,
  car-jacks and requests for a lift to the thing's owner.
- **Trouble together (stage 3)**: PvP, the kill feed and shared shop hold-ups.
  - A hit on another player (`pv`) goes to that player's game, which decides the damage (it alone
    knows where it really is). The world first drops what is cheap to prove impossible: a gun that
    hasn't been in the shooter's hand for 0.3 s, a shooter who is down or away, a target further than
    the gun's range × 1.25 + 6 m, hits faster than the gun fires (`PVP_WEAPONS` in `protocol.mjs`,
    checked against the game's own table by `test.mjs`), a tank or jet gun without that vehicle, an
    NPC's round from an NPC the sender doesn't own. Every tenth dropped hit is a strike.
  - Knocked out (`ko`): the world tells everyone (`K`, the kill feed). The credit goes only to a
    player who hit the victim (or the car they were driving) in the last 10 s or was within 150 m (a car, a blast); the third
    knock-out of the same player by the same player within 3 minutes is marked, and that player gets
    20 s of protection when they're back up.
  - Hold-ups: one robber a shop (`hu` lock → `H` start, or busy); players covering the clerk join the
    crew; the robber's bags (and the opened safe) are announced to everyone; the first player to reach
    a bag from within 4 m gets it (`bc`): a crew member's bag is shared equally by the crew within
    60 m of it, anyone else's is all theirs (`$` to each). Locks end with the robber, after 3 minutes,
    or when they leave; bags nobody picks up go after 3 minutes, and a bag the robber's clerk takes
    back (they walked out leaving it) goes at once (`unbag`). Once cash has left a shop (a bag picked
    up) or its clerk was killed or fought back, its till is empty for everyone for 8 minutes (`shut`,
    also in the welcome); a lock meanwhile is answered with `shut`. The world keeps no money: `$` is
    paid into each player's own profile by their game.
  - **Accepted risk, in plain words:** this stops honest lag from doing harm and stops a forged
    message typed into a browser console from doing much. It does **not** stop someone who edits their
    own copy of the game (a body that ignores hits, more money): health, weapons and cash live in each
    player's browser. It is a game among friends: no trading, no leaderboard.

`docs/dev/MP_DESIGN.md` has the full protocol; `docs/MULTIPLAYER.md` the game's side.

---------------------------------------------------------------------------------------------------
## 7. Privacy

- No chat is stored or logged: a line exists only in the send buffer of one 100 ms tick.
- No IP address is read or logged by this code (neither adapter touches `CF-Connecting-IP`,
  `x-forwarded-for` or the socket's address; a test greps for them).
- The only things written to storage: the matchmaker's table of worlds (id, label, player count,
  times) and each world's start time and label, deleted when the world ends. `local.mjs` writes no
  files and logs only counts ("world w-2: 3 players").
- The reconnect token is random, kept in memory, and forgotten 60 s after the player leaves.
- Cloudflare keeps its own platform logs for Workers (requests, errors) under its own policy.
  `npx wrangler tail` shows live logs; this server prints nothing personal there.

---------------------------------------------------------------------------------------------------
## 8. Tests

```sh
cd vicehaven/server
node test.mjs                 # the filters, then starts local.mjs (TEST=1) on a free port and runs
                              # the protocol checks against it (about 1 minute; --quick skips the
                              # slow timeout checks; --only 4,7 picks checks; --unit filters only)

npx wrangler dev --var TEST:1 --port 8799    # the real Cloudflare runtime, on this computer
node test.mjs ws://127.0.0.1:8799            # (in another terminal) the same checks against it
```

`TEST=1` (Node) or `--var TEST:1` (wrangler dev) turns on test-only admin routes and messages
(a weather change, cutting a socket, ageing the clock, forgetting every world). **Never set TEST on a
real deployment.**

Bots, to fill a world without opening browsers:

```sh
node ../tools/mp-bots.mjs --server ws://127.0.0.1:8787 --n 7 --kinds car,bike,bus,plane,heli,tank --chat
```

(`--route circle|road|park`, `--at x,z` in metres, default Civic Plaza; `--fire` for gunshot
events; `--seconds 0` to run until Ctrl+C. The header of `tools/mp-bots.mjs` lists everything.)

---------------------------------------------------------------------------------------------------
## 9. Files

| file | what |
|---|---|
| `protocol.mjs` | the protocol version, close codes, limits, record layouts, the event table, the lines players are told |
| `room.mjs` | one world: players, clock, weather, relay by distance, limits, names and chat, parked-car claims, the snapshot for late joiners (no platform code) |
| `matchmaker.mjs` | which world a new player goes into (no platform code) |
| `filter.mjs`, `filter-words.mjs` | the name and chat filters, and the word list |
| `worker.js` | Cloudflare: the Worker, `MatchmakerDO`, `WorldDO` (WebSocket Hibernation API) |
| `local.mjs` | Node: the same routes with `http` and `ws` |
| `wrangler.toml` | the Worker's name, the Durable Object bindings and the SQLite migration |
| `test.mjs` | the filter tests and the protocol tests |

---------------------------------------------------------------------------------------------------
## 10. If something is wrong

| you see | check |
|---|---|
| the game says no server is set up | the address is empty: `bundle.mjs --server …`, or Multiplayer → Advanced → Server |
| the game can't reach the server | open the `https://` address in a browser: does it say "is running"? Is the game using `wss://` (Cloudflare) or `ws://` (home)? |
| "Your game is older (or newer) than the server" | the game and the server were built from different versions: deploy the server again, or use the matching game file |
| it worked, then stopped for the rest of the day | a free-plan daily limit ran out (Cloudflare dashboard → the Worker → Metrics); it resets at 00:00 UTC |
| `wrangler deploy` complains about Durable Objects | make sure `wrangler.toml` still has `new_sqlite_classes` (the free plan refuses the older kind) |
