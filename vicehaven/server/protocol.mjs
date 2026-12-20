/*
 * protocol.mjs — the wire protocol of VICEHAVEN Online, shared by the room logic and the tests.
 *
 * docs/dev/MP_DESIGN.md §3 is the full description. In short: one WebSocket per player, text
 * frames, each one JSON object with a type `t`. The client sends `hello` once, then at most one
 * `u` (its tick) per 100 ms; the server answers `welcome`, then at most one `s` per 100 ms.
 * Records are arrays with fixed positions; positions in centimetres, angles in milliradians,
 * speeds in decimetres a second, all integers.
 *
 * What the server adds on the way through (the design leaves these open; the client builds on them):
 *   - a relayed player record is `[id, at, …P]` and a relayed vehicle record `[ownerId, at, …V]`,
 *     `at` being the sender's capture time in server ms (clamped), so puppets can interpolate;
 *   - a relayed client event is `[code, senderId, …args]` (chat: `['c', id, text]`);
 *   - `J` is `[id, name, look, build, back, tag]` (back = 1 when a dropped player rejoined; tag is the
 *     player's mute tag, the same when they come back or rejoin from the same game, see room.mjs
 *     muteTag; a welcome's player rows end with it too: `[id, name, look, P, V, D, build, tag]`);
 *   - `hello` may carry `key`: 16–64 hex characters the game keeps with its profile (only hashed into the tag);
 *   - `far` is `[id, x, z, heading, mode]` in centimetres and milliradians;
 *   - a reconnect asks for its old world with `/play?world=<id>` (routing happens before `hello`).
 *
 * Plain data and small pure helpers only: js/mp-net.js declares the same PROTOCOL, and
 * server/test.mjs checks that the two agree.
 */

export const PROTOCOL = 1;

/** The network tick: at most one message each way per TICK_MS. */
export const TICK_HZ = 10;
export const TICK_MS = 1000 / TICK_HZ;

export const CLOSE = {
  NORMAL: 1000,
  TIMEOUT: 4000, //   10 s without a message
  FLOOD: 4001, //     too many messages, or too many bad ones
  VERSION: 4002, //   PROTOCOL differs
  FULL: 4003, //      the world has 8 players
  BAD_HELLO: 4004, // no hello in 5 s, or a broken one
  GOING_AWAY: 4005, // the server is restarting
};

export const LIMITS = {
  maxPlayers: 8,
  maxMessage: 16384, //    bytes; larger ones are dropped (1 strike)
  rateAvg: 12, //          messages a second, averaged over rateWindow
  rateWindow: 3000,
  floodRate: 20, //        a token bucket of messages: refills this many a second …
  floodBurst: 80, //       … holds this many (a 5 s Wi-Fi blip's backlog fits); empty closes 4001
  strikes: 20, //          bad messages before 4001
  strikeForgiveMs: 10000, // one strike forgiven per this long
  recordStrikeMs: 2000, // a dropped P/V record counts at most one strike per this long
  helloMs: 5000,
  silenceMs: 10000,
  heartbeatMs: 1000, //    an empty `s` at least this often
  fullRecordMs: 1000, //   a player's P is resent at least this often
  farMs: 1000, //          `far` (map blips beyond the interest radius) this often
  interestM: 400, //       P and V at full rate within this distance
  interestOutM: 450, //    forget what a receiver was sent once it is this far (resent on return)
  nearM: 300, //           "near" events reach players this close to them
  rejoinMs: 60000, //      a dropped player's id, name and token wait this long
  claimKeepMs: 30000, //   a departed player's vehicles stay theirs this long (the driven one: rejoinMs)
  renameMs: 30000,
  chatMax: 120,
  chatRepeatMs: 10000, //  the same line again within this is dropped
  nameMin: 3,
  nameMax: 16,
  eventsPerMessage: 64, // more events than this in one `u`: the rest are dropped
  teleportMs: 3000, //     at most one teleport (P[15] change) this often
  weaponChanges: 5, //     more P[11] changes than this in a second drops the record
  ownershipMs: 500, //     the stage-2 ownership pass
  ownerQuietMs: 3000, //   a game this long without a message owns no cells (its heartbeat is 1 s)
  crimeOwedMs: 10000, //   a `cr` must follow the receiver's hi/kn to the sender within this long
  entitiesPerPlayer: 200, // stage 2: street life one player may own at once (more are refused: ['r', nid])
  entitiesMax: 1200, //    … and in the whole world
  crossM: 6, //            an entity moves to the next cell's owner this far past the border (no flapping)
  reportMs: 60000, //      a world reports its count to the matchmaker at least this often
  // Stage 3 (trouble together, §8).
  pvpHitMs: 10000, //      a knock-out credits a player who hit the victim (pv) this recently …
  pvpNearM: 150, //        … or one this near (a car or a blast: the victim's own physics decides those)
  weaponHoldMs: 300, //    a weapon must be in hand this long before its hits count …
  weaponGoneMs: 500, //    … or put away no longer ago than this
  farmMs: 180000, //       the third knock-out of the same player by the same player within this …
  farmKos: 3, //           … gives the victim long spawn protection (§8.4)
  holdupMs: 180000, //     a hold-up lock lasts at most this long
  bagMs: 180000, //        a cash bag nobody picks up is gone after this
  bagReachM: 4, //         a bag is claimed from this close (plus 0.3 s of the claimant's speed)
  crewM: 20, //            a player covering the clerk this near the robber joins the crew
  shareM: 60, //           a crew's bag is shared between the crew this near the shop
  bagMax: 3000, //         the most a bag (or a safe) can hold
  refillS: 480, //         a robbed shop's till is empty this long, for everyone (js/stores.js REFILL)
};

/**
 * Stage 3: what the server knows of each weapon, to drop hits that can't be (§8.2): [range m, shots a
 * second], from js/weapons-data.js (fists … minigun) and the vehicle guns ('tankmg' tank.js, 'airgun'
 * aircraft.js: the Talon's and Warden's guns). Kind 'n' (an NPC's round) uses the NPC's weapon.
 * server/test.mjs checks the hand-held ones against weapons-data.js.
 */
export const PVP_WEAPONS = {
  fists: [1.3, 2.4], bat: [1.9, 1.3], knife: [1.5, 2], golfclub: [2, 1.4], crowbar: [1.6, 1.6],
  pistol: [60, 4.5], revolver: [70, 1.5], taser: [11, 1.2], smg: [45, 14], pdw: [60, 12],
  shotgun: [32, 1.1], sawnoff: [22, 3], autoshotgun: [30, 3.6], rifle: [150, 9], lmg: [140, 10],
  sniper: [450, 0.8], dmr: [300, 3], minigun: [110, 30],
  tankmg: [220, 11], airgun: [320, 18],
};
/** Vehicle types whose guns may fire 'tankmg' and 'airgun'. */
export const ARMED = { tankmg: ['tank'], airgun: ['talon', 'warden'] };
/** Hold-up shop phases on the wire ('st'), by number (js/holdup.js). */
export const HOLDUP_PHASES = ['hands', 'till', 'throw', 'thrown', 'safeWalk', 'safeDial', 'safeOpen', 'safeTaken'];

/** Speeds a record may show (m/s), by P[7] mode, before it is treated as a jump. */
export const MAX_SPEED = {
  foot: 15, //    modes 0 ground, 2 climb, 7 entering or leaving
  free: 140, //   1 air, 3 knocked, 4 dead, 8 held by a script, 9 on a fair ride, 10 parachute
  vehicle: 260, // 5 driving, 6 passenger (the fort's jet does 205 m/s on its afterburner, aircraft.js:77)
};

/** The ranges the server accepts (records outside them are dropped). Centimetres unless noted. */
export const RANGE = {
  xz: 1000000, //  ±10 km: aircraft may fly beyond the map (x −1600..1560 m, z ±1800 m)
  yMin: -20000,
  yMax: 600000,
  vel: 3000, //    ±300 m/s in dm/s
  angle: 3142, //  mrad; angles outside are wrapped, not dropped
  nid: 0xffffff, // player * 65536 + n, players 1..255
};

/** Player record P (§3.5): field indexes. */
export const P = {
  x: 0, y: 1, z: 2, heading: 3, vx: 4, vz: 5, vy: 6, mode: 7, flags: 8, pitch: 9, aimYaw: 10,
  weapon: 11, health: 12, armour: 13, vnid: 14, tp: 15, extra: 16, heat: 17,
};
export const P_MIN = 8; //  x … mode are required; the rest may be left off the end
export const P_LEN = 18;

/** P[7] modes. */
export const MODE = {
  ground: 0, air: 1, climb: 2, knocked: 3, dead: 4, driving: 5, passenger: 6, entering: 7,
  held: 8, ride: 9, parachute: 10,
};

/** P[8] flag bits. */
export const FLAG = {
  crouch: 1, sprint: 2, aiming: 4, fired: 8, melee: 16, reloading: 32, away: 64, typing: 128,
  protected: 256, thrown: 512, dancing: 1024, handsUp: 2048, hidden: 4096,
};

/** Vehicle record V (§3.6): x y z at 1–3; extras from 14 on. */
export const V_MIN = 14;
export const V_LEN = 20;

/** Descriptor D: [nid, type, color, seed, kindBits, spot, gen]. */
export const D_MIN = 4;
export const D_LEN = 7;

/** look: six sRGB colours and the style bits (1 cap, 2 long hair, 4 bag). */
export const LOOK_LEN = 7;

/** Weather (the same states and weights as js/weather.js:23-33). */
export const WEATHER = {
  order: ['clear', 'cloudy', 'overcast', 'rain', 'storm'],
  weight: { clear: 40, cloudy: 24, overcast: 12, rain: 15, storm: 9 },
  hold: [150, 330], // seconds each lasts
  first: 240, //      a new world stays clear this long
  blend: 35, //       seconds to ease into the next
};

/** The world clock: one game hour per real minute (environment.js:421), mornings first. */
export const CLOCK = { h0: 9.0, rate: 1 };

/** Hours on the world clock at server time `now`. */
export function clockHours(clock, now) {
  const h = clock.h0 + ((now - clock.t0) / 60000) * (clock.rate || 1);
  return ((h % 24) + 24) % 24;
}

/*
 * Events (§3.7). `args` is the shape of what the client sends after the code:
 *   i  a number, rounded to an integer (|n| ≤ 1e7)      f  any finite number (|n| ≤ 1e7)
 *   s  a short id string: 1–24 of A–Z a–z 0–9 _ -       v  a number or a short id string
 *   n  a nid (0 … 0xFFFFFF)                             k  a spot id (a whole number ≥ 0, or a short string)
 *   p  a player id (1 … 255)                            t  chat text (a string; filtered by the server)
 * A trailing `?` marks optional arguments (only at the end).
 * `route`: 'all', 'near' (players within LIMITS.nearM of the event), 'owner' (the owner of the nid
 * in the first argument), 'victim' (the player in the first argument) or 'server' (handled, not
 * relayed). `pos` is the index (in args) of the event's x, followed by y and z; -1: the sender's
 * position. `rate` events a second with bursts of `burst`. `stage` says when each starts working;
 * events from a later stage are accepted by shape but not relayed until that stage fills its seam.
 */
export const EVENTS = {
  c: { stage: 1, route: 'all', args: 't', rate: 1, burst: 3, pos: -1 },
  en: { stage: 1, route: 'near', args: 'nvv?', rate: 2, burst: 3, pos: -1 },
  ex: { stage: 1, route: 'near', args: 'nv', rate: 2, burst: 3, pos: -1 },
  sh: { stage: 1, route: 'near', args: 'siiiiiiv?', rate: 25, burst: 25, pos: 1 },
  pj: { stage: 1, route: 'near', args: 'siiiiii', rate: 5, burst: 5, pos: 1 },
  fx: { stage: 1, route: 'near', args: 'siiifv s?', rate: 10, burst: 10, pos: 1 },
  vg: { stage: 1, route: 'near', args: 'ns', rate: 2, burst: 3, pos: -1 },
  tk: { stage: 1, route: 'server', args: 'kin p?', rate: 2, burst: 3, pos: -1 },
  pv: { stage: 3, route: 'victim', args: 'pssiii n?', rate: 25, burst: 25, pos: -1 },
  ko: { stage: 3, route: 'server', args: 'iss', rate: 1, burst: 2, pos: -1 },
  hi: { stage: 2, route: 'owner', args: 'nsiiiiiiiis', rate: 25, burst: 25, pos: 3 },
  kn: { stage: 2, route: 'owner', args: 'niiiii?', rate: 10, burst: 10, pos: -1 }, // [nid, vx, vy, vz, stun, damage?] (damage: run over)
  jk: { stage: 2, route: 'owner', args: 'nv', rate: 1, burst: 2, pos: -1 },
  rd: { stage: 2, route: 'owner', args: 'ni?', rate: 1, burst: 3, pos: -1 }, // [vnid] ask for a lift; [vnid, 0] I got out
  cr: { stage: 2, route: 'victim', args: 'psii', rate: 5, burst: 5, pos: -1 },
  ry: { stage: 2, route: 'victim', args: 'pni', rate: 2, burst: 3, pos: -1 },
  hu: { stage: 3, route: 'server', args: 'ks f?f?f?f?f?', rate: 10, burst: 10, pos: -1 }, // [storeId, op, …] (room.mjs _holdup)
  bc: { stage: 3, route: 'server', args: 'kv', rate: 2, burst: 3, pos: -1 },
};

/** Parse an args string ('siiiiiiv?' or 'kin p?') into [{ type, optional }]. Spaces are ignored. */
export function argShape(spec) {
  const out = [];
  const s = spec.replace(/\s+/g, '');
  for (let i = 0; i < s.length; i++) {
    const type = s[i];
    const optional = s[i + 1] === '?';
    if (optional) i++;
    out.push({ type, optional });
  }
  return out;
}

/** Server-made events (the first element of each array in `s.ev`). */
export const SERVER_EVENTS = {
  J: 'joined [id, name, look, build, back, tag]',
  L: "left [id, why] ('quit', 'timeout', 'kicked')",
  R: 'renamed [id, name]',
  W: 'weather [state, blendSeconds]',
  K: 'kill feed [killerId|0, victimId, weapon, how, farm] (stage 3; farm 1: the third knock-out of that player by that player in 3 minutes)',
  S: 'a line for this client only [text]',
  C: 'claimed [spotId, gen, ownerId, nid]; [0, 0, ownerId, nid] a networked vehicle changed hands',
  O: 'ownership (stage 2): rides in `s.o`, not in `ev` (see the Stage-2 records note below)',
  H: "hold-up [storeId, ownerId, op, …]: 'start', 'busy', 'crew' id, 'cover' id, 'st' phase till bag safe bits, 'bag' bagId amount x y z, 'took' bagId id, 'heat' level delay, 'hit' id damage, 'end' why, 'shut' seconds (its till is empty for everyone this long) (stage 3)",
  $: 'cash grant [amount, reason] (stage 3)',
};

/** Lines the server says to a client (`S` events and `kick.why`). */
export const LINES = {
  chatRate: 'Slow down a bit: one line a second.',
  chatRepeat: 'You just said that.',
  renameRate: 'You can change your name once every 30 seconds.',
  full: 'This world just filled up.',
  flood: 'Disconnected: too many messages.',
  version: 'Your game is older (or newer) than the server. Get the latest copy.',
  badHello: "The server didn't accept your name or outfit.",
  timeout: 'Lost the connection.',
  restart: 'The server is restarting.',
};

/*
 * Stage 2 (shared streets, docs/dev/MP_DESIGN.md §7) on the wire:
 *   client → server, in `u`:
 *     ed: { nid: D }        descriptors of the client's new entities (resent until the server lists the nid in `da`)
 *                           car   ['c', po, type, color, seed, bits, role, spotId]
 *                           agent ['a', po, look[10], role, faction]
 *                           po = 1: player-owned (their police, a chase …), 0: street life owned by its cell's owner
 *     e:  { cell: [E, …] }  states of entities it owns; car E is laid out as V (§3.6), agent E is
 *                           [nid, x, y, z, heading, speed, state, anim, health, vx, vy, vz] (cm, mrad, dm/s)
 *     gx: [nid, …]          entities it removed (out of everyone's view)
 *   server → client, in `s`:
 *     e:  [[ownerId, dt, …E], …]   entities in its 5 × 5 cells that others own (changed ones only);
 *                                  dt = the record's time minus this `s`'s `at` (ms, ≤ 0)
 *     ed: { nid: D }               their descriptors (once each)
 *     o:  ownership, in order: ['+', cell, [[nid, D, E], …]] you own this cell now (spawn there; adopt
 *         these), ['-', cell] you no longer do (spawn there no more), ['e+', nid, D, E] this entity is
 *         yours now, ['e-', nid] it isn't (draw it as a puppet), ['x', nid] gone (or out of your range),
 *         ['r', nid] your new entity was refused (its cell isn't yours: remove it)
 *   events: hi, kn, jk, rd go to the owner of their nid; cr and ry to the player in their first argument.
 */
export const ENTITY_STATES = ['walk', 'flee', 'down', 'dead', 'idle', 'brain'];

/** Stage-2 cells (§7.1): 128 m squares over the map, cell = cx * 32 + cz. */
export const CELL = { size: 128, x0: -1600, z0: -1800, nx: 25, nz: 29, cover: 2 };
export function cellOf(xM, zM) {
  let cx = Math.floor((xM - CELL.x0) / CELL.size);
  let cz = Math.floor((zM - CELL.z0) / CELL.size);
  cx = cx < 0 ? 0 : cx >= CELL.nx ? CELL.nx - 1 : cx;
  cz = cz < 0 ? 0 : cz >= CELL.nz ? CELL.nz - 1 : cz;
  return cx * 32 + cz;
}
