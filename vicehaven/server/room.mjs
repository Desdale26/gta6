/*
 * room.mjs — one world of VICEHAVEN Online (MP_DESIGN.md §4.3): its players, the world clock and
 * weather, names and chat, the relay of records and events by interest, the limits, the snapshot for
 * late joiners, and the claims of parked-spot vehicles. Stage 2 (shared streets) and stage 3
 * (trouble together) fill the seams marked "stage 2" and "stage 3" (§4.7).
 *
 * No platform code. The adapter (worker.js on Cloudflare, local.mjs on Node) gives it:
 *   sockets  { send(text), close(code, why), terminate?(), attach?(info) }
 *   now()    server time in ms;   random()   0..1;   token()   a 128-bit hex string
 * and calls room.open(sock) → conn, room.message(conn, text), room.closed(conn, code), and
 * room.tick() every TICK_MS (100 ms) while anyone is connected.
 *
 * Privacy: nothing here stores chat (a line lives in one tick's send buffer) or reads anything
 * about a connection beyond what its messages say.
 */

import {
  PROTOCOL, CLOSE, LIMITS, MAX_SPEED, RANGE, P, P_MIN, P_LEN, MODE, FLAG, V_MIN, V_LEN, D_MIN, D_LEN,
  LOOK_LEN, WEATHER, CLOCK, EVENTS, argShape, LINES, cellOf, CELL, PVP_WEAPONS, ARMED,
} from './protocol.mjs';
import { cleanName, dedupeName, filterChat } from './filter.mjs';

const SHAPES = {};
for (const code of Object.keys(EVENTS)) SHAPES[code] = argShape(EVENTS[code].args);

const ID_RE = /^[\w-]{1,24}$/;
const WEAPON_RE = /^[\w-]{0,24}$/;
const TYPE_RE = /^[\w-]{1,32}$/;

function defaultToken() {
  const b = new Uint8Array(16);
  globalThis.crypto.getRandomValues(b);
  let s = '';
  for (const x of b) s += (x < 16 ? '0' : '') + x.toString(16);
  return s;
}

/** Bytes of a string as UTF-8 (without allocating). */
function utf8Length(s) {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xd800 && c <= 0xdbff) {
      n += 4;
      i++;
    } else n += 3;
  }
  return n;
}

/**
 * A player's mute tag: a short hash of the key their game sends (a random number kept with their
 * Multiplayer profile) and this world's salt. It stays the same when they drop and come back, or
 * close the tab and rejoin, so a mute holds (MP-CHECK-1 #4); it means nothing outside this world.
 */
function muteTag(salt, key) {
  let a = 0x811c9dc5;
  let b = 0x01000193;
  const s = salt + ':' + key;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c ^ (a >>> 7), 0x5bd1e995) >>> 0;
  }
  return (a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0')).slice(0, 12);
}

function isInt(x, lo, hi) {
  return typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
}

/** An angle in mrad, wrapped into −3142..3142 (angles are cyclic: wrapping is not a range error). */
function wrapAngle(x) {
  if (typeof x !== 'number' || !Number.isFinite(x) || Math.abs(x) > 1e7) return null;
  let a = Math.round(x);
  const full = 6283;
  while (a > 3142) a -= full;
  while (a < -3142) a += full;
  return a;
}

/** A spot id: a whole number (a string of digits counts as one) or a short id string. 0: none. */
function spotKey(x) {
  if (typeof x === 'number') return Number.isInteger(x) && x >= 0 && x <= 2 ** 53 ? x : null;
  if (typeof x === 'string') {
    if (/^\d{1,15}$/.test(x)) return Number(x);
    return ID_RE.test(x) ? x : null;
  }
  return null;
}

/** Check and normalise one event's arguments against its shape; null if they don't fit. */
function eventArgs(shape, ev) {
  const n = ev.length - 1;
  let need = 0;
  for (const a of shape) if (!a.optional) need++;
  if (n < need || n > shape.length) return null;
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const x = ev[i + 1];
    let y;
    switch (shape[i].type) {
      case 'i':
        y = isInt(x, -1e7, 1e7) ? Math.round(x) : null;
        break;
      case 'f':
        y = isInt(x, -1e7, 1e7) ? Math.round(x * 1000) / 1000 : null;
        break;
      case 's':
        y = typeof x === 'string' && ID_RE.test(x) ? x : null;
        break;
      case 'v':
        y = typeof x === 'string' ? (ID_RE.test(x) ? x : null) : isInt(x, -1e7, 1e7) ? Math.round(x * 1000) / 1000 : null;
        break;
      case 'n':
        y = isInt(x, 0, RANGE.nid) && Number.isInteger(x) ? x : null;
        break;
      case 'k':
        y = spotKey(x);
        break;
      case 'p':
        y = isInt(x, 1, 255) && Number.isInteger(x) ? x : null;
        break;
      case 't':
        y = typeof x === 'string' && x.length <= 2000 ? x : null;
        break;
      default:
        y = null;
    }
    if (y === null) return null;
    out[i] = y;
  }
  return out;
}

// ------------------------------------------------------------------------------------------
// Stage-2 helpers (cells and entity records, §3.8, §7.1).

/** Chebyshev distance between two cells, in cells. */
function cellDistance(a, b) {
  return Math.max(Math.abs(Math.floor(a / 32) - Math.floor(b / 32)), Math.abs((a % 32) - (b % 32)));
}

/** Does a player in cell pc cover cell c (the 5 × 5 round theirs)? */
function coversCell(pc, c) {
  return c >= 0 && cellDistance(pc, c) <= CELL.cover;
}

/** Is (x, z) metres more than LIMITS.crossM outside cell c? */
function pastBorder(c, x, z) {
  const x0 = CELL.x0 + Math.floor(c / 32) * CELL.size;
  const z0 = CELL.z0 + (c % 32) * CELL.size;
  const m = LIMITS.crossM;
  return x < x0 - m || x > x0 + CELL.size + m || z < z0 - m || z > z0 + CELL.size + m;
}

/** An entity descriptor (protocol.mjs, Stage 2): rounded copy, or null if broken. */
function checkEntityD(D) {
  if (!Array.isArray(D) || D.length < 3 || D.length > 10) return null;
  const po = D[1] === 1 ? 1 : D[1] === 0 ? 0 : null;
  if (po === null) return null;
  const role = typeof D[D[0] === 'c' ? 6 : 3] === 'string' ? D[D[0] === 'c' ? 6 : 3] : '';
  if (role.length > 24 || (role && !ID_RE.test(role))) return null;
  if (D[0] === 'c') {
    const [, , type, color, seed, bits, , spot] = D;
    const sp = spot === undefined ? 0 : spotKey(spot);
    if (typeof type !== 'string' || !TYPE_RE.test(type) || !isInt(color, 0, 0xffffff) || !isInt(seed, -(2 ** 31), 2 ** 32)
      || !isInt(bits || 0, 0, 65535) || sp === null) return null;
    return ['c', po, type, Math.round(color), Math.round(seed), Math.round(bits || 0), role, sp];
  }
  if (D[0] === 'a') {
    const look = D[2];
    if (!Array.isArray(look) || look.length > 12 || !look.every((x) => isInt(x, 0, 0xffffff))) return null;
    const faction = typeof D[4] === 'string' && D[4].length <= 24 && ID_RE.test(D[4]) ? D[4] : '';
    const weapon = typeof D[5] === 'string' && WEAPON_RE.test(D[5]) ? D[5] : '';
    return ['a', po, look.map(Math.round), role, faction, weapon];
  }
  return null;
}

/** An agent's record [nid, x, y, z, heading, speed, state, anim, health, vx, vy, vz]: rounded copy, or null. */
function checkAgentE(E) {
  if (E.length < 6 || E.length > 12) return null;
  const out = new Array(E.length);
  out[0] = E[0];
  for (let i = 1; i < E.length; i++) {
    const x = E[i];
    let y;
    if (i === 1 || i === 3) y = isInt(x, -RANGE.xz, RANGE.xz) ? Math.round(x) : null;
    else if (i === 2) y = isInt(x, RANGE.yMin, RANGE.yMax) ? Math.round(x) : null;
    else if (i === 4) y = wrapAngle(x);
    else if (i === 5 || i >= 9) y = isInt(x, -RANGE.vel, RANGE.vel) ? Math.round(x) : null;
    else if (i === 6 || i === 7) y = isInt(x, 0, 65535) ? Math.round(x) : null;
    else y = isInt(x, 0, 1000) ? Math.round(x) : null; // health
    if (y === null) return null;
    out[i] = y;
  }
  return out;
}

/** A hello's look: six colours 0..0xFFFFFF and the style bits. null if broken. */
function validLook(look) {
  if (!Array.isArray(look) || look.length !== LOOK_LEN) return null;
  const out = [];
  for (let i = 0; i < LOOK_LEN; i++) {
    const x = look[i];
    if (!isInt(x, 0, 0xffffff) || !Number.isInteger(x)) return null;
    out.push(i === LOOK_LEN - 1 ? x & 7 : x);
  }
  return out;
}

function speedLimit(mode) {
  if (mode === MODE.driving || mode === MODE.passenger) return MAX_SPEED.vehicle;
  if (mode === MODE.ground || mode === MODE.climb || mode === MODE.entering) return MAX_SPEED.foot;
  return MAX_SPEED.free;
}

export class WorldRoom {
  /**
   * opts: { id, label, now, random, token, test, debug(line), onReport({ count, hold }),
   *         onEnd(), onEpoch({ t0, h0, label }), onAdmin(op, conn) → true if handled, epoch }
   */
  constructor(opts = {}) {
    this.id = opts.id || 'w-1';
    this.label = opts.label || 'Vicehaven 1';
    this.now = opts.now || Date.now;
    this.random = opts.random || Math.random;
    this.token = opts.token || defaultToken;
    this.test = !!opts.test;
    this.debug = opts.debug || null;
    this.onReport = opts.onReport || (() => {});
    this.onEnd = opts.onEnd || (() => {});
    this.onEpoch = opts.onEpoch || null;
    this.onAdmin = opts.onAdmin || null;
    this._reset(opts.epoch);
  }

  _reset(epoch) {
    const now = this.now();
    // The world clock: one game hour per real minute from h0 at t0 (a new world starts at 9:00).
    if (epoch && typeof epoch.t0 === 'number') this.clock = { h0: epoch.h0 ?? CLOCK.h0, t0: epoch.t0, rate: CLOCK.rate };
    else {
      this.clock = { h0: CLOCK.h0, t0: now, rate: CLOCK.rate };
      if (this.onEpoch) this.onEpoch({ t0: now, h0: CLOCK.h0, label: this.label });
    }
    // The weather: clear for the first few minutes, then weather.js's own cycle.
    this.weather = { s: 'clear', from: 'clear', at: now, next: now + WEATHER.first * 1000 };
    this.salt = this.token().slice(0, 16); // mute tags (muteTag)
    this.conns = new Set(); //       every open socket (waiting for hello, or in the world)
    this.players = new Map(); //     id → conn, in the world
    this.gone = new Map(); //        id → { id, name, look, build, token, tag, joinOrder, leftAt, dropped }
    this.vehicles = new Map(); //    nid → { owner, V, at, seq, D, dseq, x, z, leftAt }
    this.claims = new Map(); //      nid → owner id: who owns which networked vehicle (stage 2: any nid)
    this.spots = new Map(); //       spotId → { gen, list: Map<gen, { owner, nid }> }
    this.positions = new Map(); //   id → { x, y, z, at } last good position, metres (stage-3 range checks)
    this.entities = new Map(); //    stage 2: nid → { owner, cell, kind, d, e, at }
    this.cells = new Map(); //       stage 2: cell → { owner, since }
    this.locks = new Map(); //       stage 3: storeId → hold-up lock { owner, at, crew: Set }
    this.bags = new Map(); //        stage 3: 'storeId|bagId' → { storeId, bagId, amount, x, y, z, at, owner, crew }
    this.shut = new Map(); //        stage 3: storeId → when its till is full again (ms): robbed, or its clerk killed
    this.kos = new Map(); //         stage 3: killer * 256 + victim → knock-out times (anti-farming)
    this.events = { route: (code) => (EVENTS[code] ? EVENTS[code].route : null) };
    this.tickNo = 0;
    this.joins = 0;
    this.lastOwnership = now;
    this.lastReport = 0;
    this.ended = false;
  }

  // ------------------------------------------------------------------------------------------
  // Sockets.

  /** A socket has opened (routed here by the matchmaker). Returns its connection handle. */
  open(sock) {
    const now = this.now();
    this.ended = false;
    const conn = {
      sock,
      id: 0,
      state: 'hello',
      opened: now,
      heard: now,
      strikes: 0,
      strikeAt: now,
      recordStrikeAt: 0,
      flood: { n: LIMITS.floodBurst, at: now },
      ok: { buf: new Array(LIMITS.rateAvg * (LIMITS.rateWindow / 1000)).fill(-Infinity), i: 0 },
    };
    this.conns.add(conn);
    return conn;
  }

  /**
   * Rebuild a player after the Durable Object was evicted and woken (Cloudflare only): the socket
   * survived, its attachment says who it was. No welcome is sent; the next `s` brings it up to date.
   */
  adopt(sock, info) {
    const conn = this.open(sock);
    if (!info || !isInt(info.id, 1, 255) || this.players.has(info.id)) return conn;
    if (typeof info.salt === 'string' && info.salt) this.salt = info.salt;
    this._enter(conn, info.id, info.name, info.look, info.build || '', info.token, info.joinOrder || ++this.joins, null, info.tag || muteTag(this.salt, info.token));
    return conn;
  }

  /** A frame from a socket. */
  message(conn, data) {
    if (conn.state === 'closed') return;
    const now = this.now();
    conn.heard = now;
    // Flooding: a bucket of floodBurst messages refilled at floodRate a second. A client sends 10 a
    // second at most, so the bucket stays full, and the backlog a Wi-Fi blip releases all at once
    // (a few seconds of ticks, MP-CHECK-1 #1) fits in it; only a sustained flood empties it.
    const f = conn.flood;
    f.n = Math.min(LIMITS.floodBurst, f.n + ((now - f.at) / 1000) * LIMITS.floodRate);
    f.at = now;
    if (f.n < 1) return this._kick(conn, CLOSE.FLOOD, LINES.flood, 'kicked');
    f.n -= 1;
    if (conn.state === 'hello') return this._hello(conn, data, now);
    if (typeof data !== 'string') return this._strike(conn, 'a binary frame');
    if (data.length > LIMITS.maxMessage || (data.length * 3 > LIMITS.maxMessage && utf8Length(data) > LIMITS.maxMessage)) {
      return this._strike(conn, 'a message over ' + LIMITS.maxMessage + ' bytes');
    }
    // More than 12 a second over 3 s: the extra ones are dropped.
    const ok = conn.ok;
    if (now - ok.buf[ok.i] < LIMITS.rateWindow) return this._say(conn, null, 'over the message rate');
    ok.buf[ok.i] = now;
    ok.i = (ok.i + 1) % ok.buf.length;
    let msg;
    try {
      msg = JSON.parse(data);
    } catch (e) {
      return this._strike(conn, 'not JSON');
    }
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return this._strike(conn, 'not an object');
    switch (msg.t) {
      case 'u':
        return this._update(conn, msg, now);
      case 'nm':
        return this._rename(conn, msg, now);
      case 'admin':
        if (this.test) return this._admin(conn, msg, now);
        return this._strike(conn, 'admin (TEST is off)');
      case 'hello':
        return this._strike(conn, 'a second hello');
      default:
        return this._strike(conn, 'unknown type ' + String(msg.t).slice(0, 12));
    }
  }

  /** The socket closed (the client, the network, or us). */
  closed(conn, code) {
    if (conn.state === 'closed') return;
    if (conn.state === 'hello') {
      conn.state = 'closed';
      this.conns.delete(conn);
      this._release(conn, this.now());
      this._maybeEnd(this.now());
      return;
    }
    this._leave(conn, code === 1000 || code === 1001 ? 'quit' : 'timeout');
  }

  /** Every TICK_MS while anyone is connected. */
  tick() {
    const now = this.now();
    this.tickNo++;
    for (const conn of this.conns) {
      if (conn.state === 'hello' && now - conn.opened > LIMITS.helloMs) this._close(conn, CLOSE.BAD_HELLO, LINES.badHello);
      else if (conn.state === 'in' && now - conn.heard > LIMITS.silenceMs) {
        this._leave(conn, 'timeout');
        this._close(conn, CLOSE.TIMEOUT, LINES.timeout);
      }
    }
    if (now >= this.weather.next) this._setWeather(this._nextWeather(this.weather.s), now, WEATHER.blend);
    if (now - this.lastOwnership >= LIMITS.ownershipMs) {
      this.lastOwnership = now;
      this.ownershipPass(now);
    }
    this._expire(now);
    for (const conn of this.players.values()) this._send(conn, now);
    if (this.players.size && now - this.lastReport >= LIMITS.reportMs) this._report(now);
  }

  /** Is anyone here, or are we waiting for a dropped player to come back? */
  get alive() {
    return this.conns.size > 0 || this._holding(this.now()) > 0;
  }

  // ------------------------------------------------------------------------------------------
  // Joining and leaving.

  _hello(conn, data, now) {
    let msg = null;
    if (typeof data === 'string' && data.length <= 4096) {
      try {
        msg = JSON.parse(data);
      } catch (e) {
        msg = null;
      }
    }
    if (!msg || typeof msg !== 'object' || msg.t !== 'hello') return this._close(conn, CLOSE.BAD_HELLO, LINES.badHello);
    if (msg.v !== PROTOCOL) return this._close(conn, CLOSE.VERSION, LINES.version);
    const look = validLook(msg.look);
    if (!look || typeof msg.name !== 'string' || msg.name.length > 200) return this._close(conn, CLOSE.BAD_HELLO, LINES.badHello);
    const build = typeof msg.build === 'string' ? msg.build.slice(0, 24).replace(/[^\w.\- ]/g, '') : '';

    // A rejoin: a dropped player within 60 s, or a socket that replaces one we haven't noticed is dead.
    let back = null;
    let takeover = null;
    if (typeof msg.rejoin === 'string' && /^[0-9a-f]{16,64}$/.test(msg.rejoin)) {
      for (const g of this.gone.values()) if (g.token === msg.rejoin) back = g;
      if (!back) for (const p of this.players.values()) if (p.token === msg.rejoin) takeover = p;
    }
    // Full: the players here and the places kept for dropped players coming back (a returning one
    // uses its own kept place), so a newcomer cannot take a dropped player's place (MP-CHECK-1 #2).
    const keptForBack = back && back.dropped && now - back.leftAt < LIMITS.rejoinMs ? 1 : 0;
    if (!takeover && this.players.size + this._holding(now) - keptForBack >= LIMITS.maxPlayers) {
      // _close reports (count 8, a reservation released), so the matchmaker stops sending players here.
      return this._close(conn, CLOSE.FULL, LINES.full);
    }

    let id;
    let name;
    let joinOrder;
    let tag;
    const token = this.token();
    if (takeover) {
      id = takeover.id;
      name = takeover.name;
      joinOrder = takeover.joinOrder;
      tag = takeover.tag;
      // The old socket is dead or dying: retire it quietly (no "left" line), keep everything it owned.
      takeover.state = 'closed';
      this.conns.delete(takeover);
      this.players.delete(id);
      try {
        takeover.sock.close(CLOSE.TIMEOUT, 'Replaced by a new connection.');
      } catch (e) {
        /* already gone */
      }
    } else if (back) {
      id = back.id;
      name = back.name;
      joinOrder = back.joinOrder;
      tag = back.tag;
      this.gone.delete(id);
    } else {
      id = 0;
      for (let i = 1; i <= 255; i++) {
        if (!this.players.has(i) && !this.gone.has(i)) {
          id = i;
          break;
        }
      }
      if (!id) return this._close(conn, CLOSE.FULL, LINES.full);
      const taken = this._takenNames(0);
      name = dedupeName(cleanName(msg.name, id, LIMITS.nameMin, LIMITS.nameMax), taken, LIMITS.nameMax);
      joinOrder = ++this.joins;
    }
    // The mute tag: from the game's key (the same after closing the tab and rejoining), or, from a game
    // without one, this connection's token. A rejoin by token keeps the tag it had.
    if (!tag) {
      tag = muteTag(this.salt, typeof msg.key === 'string' && /^[0-9a-f]{16,64}$/.test(msg.key) ? msg.key : token);
      // Two tabs of one browser share the key: the second gets its own tag, so muting one isn't muting both.
      for (const o of this.players.values()) if (o.tag === tag) tag = muteTag(this.salt, tag + ':' + id);
    }
    const prior = takeover || null;
    this._enter(conn, id, name, look, build, token, joinOrder, prior, tag);
    if (back || takeover) {
      // Its vehicles are its own again.
      for (const v of this.vehicles.values()) if (v.owner === id) v.leftAt = 0;
    }
    this._welcome(conn, now);
    this._toAll(['J', id, name, look, build, back || takeover ? 1 : 0, tag], conn);
    this._release(conn, now);
  }

  _enter(conn, id, name, look, build, token, joinOrder, prior, tag) {
    Object.assign(conn, {
      state: 'in',
      id,
      name,
      look,
      build,
      token,
      tag,
      joinOrder,
      P: prior ? prior.P : null,
      pAt: prior ? prior.pAt : 0,
      pSeq: prior ? prior.pSeq : 0,
      x: prior ? prior.x : null,
      z: prior ? prior.z : null,
      good: prior ? prior.good : null,
      pending: null,
      weapon: prior ? prior.weapon : null,
      weaponSince: prior ? prior.weaponSince : 0,
      weaponChanges: [],
      sentP: new Map(), //   player id → pSeq last sent to this client
      fullAt: new Map(), //  player id → when their P was last sent
      sentV: new Map(), //   nid → seq
      vFullAt: new Map(), // nid → when
      sentD: new Map(), //   nid → dseq
      sentE: new Map(), //   stage 2: entity nid → seq last sent
      sentED: new Map(), //  stage 2: entity nid → dseq last sent
      o: [], //              stage 2: ownership messages for the next `s`
      farAt: 0,
      lastSent: 0,
      evOut: [],
      da: [],
      k: null,
      buckets: {},
      lastChat: '',
      lastChatAt: 0,
      renamedAt: 0,
    });
    this.players.set(id, conn);
    if (conn.sock.attach) conn.sock.attach({ id, name, look, build, token, tag, salt: this.salt, joinOrder });
  }

  _welcome(conn, now) {
    const players = [];
    for (const o of this.players.values()) {
      if (o === conn) continue;
      const vnid = o.P && o.P[P.vnid];
      const veh = vnid && (o.P[P.mode] === MODE.driving || o.P[P.mode] === MODE.passenger) ? this.vehicles.get(vnid) : null;
      players.push([o.id, o.name, o.look, o.P || 0, veh && veh.V ? veh.V : 0, veh && veh.D ? veh.D : 0, o.build, o.tag]);
      if (veh && veh.D) conn.sentD.set(vnid, veh.dseq);
    }
    const spots = [];
    for (const [spotId, spot] of this.spots) {
      let latest = false;
      for (const [gen, e] of spot.list) {
        const exists = e.nid && (this.vehicles.has(e.nid) || this.entities.has(e.nid));
        if (gen === spot.gen - 1) latest = true;
        if (exists) spots.push([spotId, gen, e.nid]);
        else if (gen === spot.gen - 1) spots.push([spotId, gen, 0]);
      }
      if (!latest && spot.gen > 0) spots.push([spotId, spot.gen - 1, 0]);
    }
    const w = this.weather;
    this._sendRaw(conn, {
      t: 'welcome',
      v: PROTOCOL,
      id: conn.id,
      name: conn.name,
      world: this.id,
      label: this.label,
      rejoin: conn.token,
      now,
      clock: { h0: this.clock.h0, t0: this.clock.t0, rate: this.clock.rate },
      weather: { s: w.s, from: w.from, at: w.at },
      players,
      spots,
      snap: this.snapshot(conn, now),
      hu: this._holdupSnapshot(now),
    });
  }

  /**
   * Stage 2: the entities round the player (a rejoin knows where it was), so a reconnecting game can
   * reconcile by nid before it sends anything (§7.7): [[nid, ownerId, cell, D, E], …]. Stage 3 adds
   * hold-ups and the kill feed.
   */
  snapshot(conn, now) {
    const ents = [];
    const at = conn.x !== null ? conn : this.positions.get(conn.id); // a rejoin: where it was last
    if (at && at.x !== null) {
      const pc = cellOf(at.x, at.z);
      for (const [nid, ent] of this.entities) {
        if (!ent.E || !ent.D || !coversCell(pc, ent.cell)) continue;
        ents.push([nid, ent.owner, ent.cell, ent.D, ent.E]);
        if (ent.owner !== conn.id) {
          conn.sentE.set(nid, ent.seq);
          conn.sentED.set(nid, ent.dseq);
        }
      }
    }
    return { ents };
  }

  _leave(conn, why) {
    if (conn.state === 'closed') return;
    const now = this.now();
    conn.state = 'closed';
    this.conns.delete(conn);
    if (this.players.get(conn.id) !== conn) return;
    this.players.delete(conn.id);
    const dropped = why !== 'quit';
    this.gone.set(conn.id, {
      id: conn.id, name: conn.name, look: conn.look, build: conn.build, token: conn.token, tag: conn.tag,
      joinOrder: conn.joinOrder, leftAt: now, dropped,
    });
    // Its vehicles stay its own for a while (the one it was driving for the whole rejoin window).
    const driving = conn.P && conn.P[P.mode] === MODE.driving ? conn.P[P.vnid] : 0;
    for (const [nid, v] of this.vehicles) {
      if (v.owner !== conn.id) continue;
      v.leftAt = now;
      v.keepMs = nid === driving && dropped ? LIMITS.rejoinMs : LIMITS.claimKeepMs;
    }
    this._toAll(['L', conn.id, why], null);
    this.leftOwnership(conn.id, now);
    // A hold-up they were running ends with them (its bags stay for anyone to pick up).
    for (const [storeId, L] of this.locks) if (L.owner === conn.id) this._endHoldup(storeId, L, now);
    if (this.debug) this.debug(`world ${this.id}: player ${conn.id} left (${why})`);
    this._report(now);
    this._maybeEnd(now);
  }

  /** How many dropped players we are still keeping a place for. */
  _holding(now) {
    let n = 0;
    for (const g of this.gone.values()) if (g.dropped && now - g.leftAt < LIMITS.rejoinMs) n++;
    return n;
  }

  _expire(now) {
    let changed = false;
    for (const [id, g] of this.gone) {
      if (now - g.leftAt >= LIMITS.rejoinMs) {
        this.gone.delete(id);
        this.positions.delete(id);
        if (g.dropped) changed = true;
      }
    }
    for (const [nid, v] of this.vehicles) {
      if (v.leftAt && now - v.leftAt >= (v.keepMs || LIMITS.claimKeepMs)) this._vehicleGone(nid);
    }
    for (const [storeId, L] of this.locks) if (now - L.at >= LIMITS.holdupMs) this._endHoldup(storeId, L, now);
    for (const [storeId, until] of this.shut) if (now >= until) this.shut.delete(storeId);
    for (const [key, b] of this.bags) {
      if (now - b.at < LIMITS.bagMs) continue;
      this.bags.delete(key);
      this._toAll(['H', b.storeId, b.owner, 'took', b.bagId, 0], null);
    }
    if (changed) {
      this._report(now);
      this._maybeEnd(now);
    }
  }

  _maybeEnd(now) {
    if (this.ended || this.conns.size > 0 || this._holding(now) > 0) return;
    this.ended = true;
    this.onEnd();
  }

  _report(now, release = 0) {
    this.lastReport = now;
    this.onReport({ count: this.players.size, hold: this._holding(now), label: this.label, release });
  }

  /**
   * A socket has finished saying hello (in the world, or turned away): the matchmaker's reservation
   * for it is released, once, so a socket that never joins doesn't keep a place for 10 seconds.
   */
  _release(conn, now) {
    if (conn.released) return;
    conn.released = true;
    this._report(now, 1);
  }

  _takenNames(exceptId) {
    const taken = new Set();
    for (const p of this.players.values()) if (p.id !== exceptId) taken.add(p.name.toLowerCase());
    for (const g of this.gone.values()) if (g.id !== exceptId) taken.add(g.name.toLowerCase());
    return taken;
  }

  _rename(conn, msg, now) {
    if (typeof msg.name !== 'string' || msg.name.length > 200) return this._strike(conn, 'a broken rename');
    if (now - conn.renamedAt < LIMITS.renameMs) return this._say(conn, LINES.renameRate, 'rename too soon');
    conn.renamedAt = now;
    const name = dedupeName(cleanName(msg.name, conn.id, LIMITS.nameMin, LIMITS.nameMax), this._takenNames(conn.id), LIMITS.nameMax);
    if (name === conn.name) return;
    conn.name = name;
    if (conn.sock.attach) conn.sock.attach({ id: conn.id, name, look: conn.look, build: conn.build, token: conn.token, tag: conn.tag, salt: this.salt, joinOrder: conn.joinOrder });
    this._toAll(['R', conn.id, name], null);
  }

  // ------------------------------------------------------------------------------------------
  // The tick a client sends: { t:'u', n, at, p, v, d, e, ev, k }.

  _update(conn, msg, now) {
    const at = typeof msg.at === 'number' && Number.isFinite(msg.at)
      ? Math.min(now + 100, Math.max(now - 1000, Math.round(msg.at)))
      : now;
    if (msg.p !== undefined && msg.p !== 0) this._takeP(conn, msg.p, at, now);
    if (msg.d !== undefined) {
      if (msg.d && typeof msg.d === 'object' && !Array.isArray(msg.d)) this._takeD(conn, msg.d);
      else if (msg.d !== 0) this._strike(conn, 'a broken d');
    }
    if (msg.v !== undefined && msg.v !== 0) this._takeV(conn, msg.v, at);
    if (msg.ed !== undefined) this.takeEntityDescriptors(conn, msg.ed, now);
    if (msg.e !== undefined) this.takeEntities(conn, msg.e, at, now);
    if (msg.gx !== undefined) this.removeEntities(conn, msg.gx, now);
    if (msg.ev !== undefined) {
      if (!Array.isArray(msg.ev)) this._strike(conn, 'a broken ev');
      else {
        const n = Math.min(msg.ev.length, LIMITS.eventsPerMessage);
        for (let i = 0; i < n; i++) {
          if (conn.state !== 'in') break;
          this._event(conn, msg.ev[i], now);
        }
      }
    }
    if (typeof msg.k === 'number' && Number.isFinite(msg.k)) conn.k = [msg.k, now];
  }

  /** A record failed its checks: drop it, and count a strike now and then. */
  _recordFail(conn, why, now) {
    if (this.debug) this.debug(`world ${this.id}: dropped a record from player ${conn.id}: ${why}`);
    if (now - conn.recordStrikeAt >= LIMITS.recordStrikeMs) {
      conn.recordStrikeAt = now;
      this._strike(conn, why, true);
    }
  }

  _takeP(conn, p, at, now) {
    if (!Array.isArray(p) || p.length < P_MIN || p.length > P_LEN + 4) return this._recordFail(conn, 'P has the wrong shape', now);
    const n = Math.min(p.length, P_LEN);
    const rec = new Array(n);
    for (let i = 0; i < n; i++) {
      const x = p[i];
      let y;
      switch (i) {
        case P.x:
        case P.z:
          y = isInt(x, -RANGE.xz, RANGE.xz) ? Math.round(x) : null;
          break;
        case P.y:
          y = isInt(x, RANGE.yMin, RANGE.yMax) ? Math.round(x) : null;
          break;
        case P.heading:
        case P.pitch:
        case P.aimYaw:
          y = wrapAngle(x);
          break;
        case P.vx:
        case P.vz:
        case P.vy:
          y = isInt(x, -RANGE.vel, RANGE.vel) ? Math.round(x) : null;
          break;
        case P.mode:
          y = isInt(x, 0, 10) && Number.isInteger(x) ? x : null;
          break;
        case P.flags:
          y = isInt(x, 0, 65535) && Number.isInteger(x) ? x : null;
          break;
        case P.weapon:
          y = x === 0 || x === '' ? '' : typeof x === 'string' && WEAPON_RE.test(x) ? x : null;
          break;
        case P.health:
        case P.armour:
          y = isInt(x, 0, 100) ? Math.round(x) : null;
          break;
        case P.vnid:
          y = isInt(x, 0, RANGE.nid) && Number.isInteger(x) ? x : null;
          break;
        case P.tp:
          y = isInt(x, 0, 255) && Number.isInteger(x) ? x : null;
          break;
        case P.extra:
          y = isInt(x, -1e6, 1e6) ? Math.round(x) : null;
          break;
        case P.heat:
          y = isInt(x, 0, 5) && Number.isInteger(x) ? x : null;
          break;
        default:
          y = null;
      }
      if (y === null) return this._recordFail(conn, `P[${i}] out of range (${JSON.stringify(x)})`, now);
      rec[i] = y;
    }
    const mode = rec[P.mode];
    const tp = n > P.tp ? rec[P.tp] : conn.good ? conn.good.tp : 0;

    // Speed sanity: no jumps faster than the mode allows unless the teleport counter went up (at
    // most once every 3 s). A game that really is somewhere else gets through after a second of
    // records that agree with each other, so a missed teleport can't strand a player.
    const good = conn.good;
    if (good) {
      const dt = Math.max(0.1, (at - good.at) / 1000);
      const dist = Math.hypot(rec[P.x] - good.x, rec[P.z] - good.z) / 100;
      const max = Math.max(speedLimit(mode), speedLimit(good.mode));
      let fail = null;
      if (tp !== good.tp) {
        if (now - good.tpAt < LIMITS.teleportMs && dist > max * dt * 1.5 + 5) fail = 'teleports more than once in 3 s';
      } else if (dist > max * dt * 1.5 + 5) fail = `moved ${Math.round(dist)} m in ${dt.toFixed(1)} s (mode ${mode})`;
      if (fail) {
        const pend = conn.pending;
        const near = pend && Math.hypot(rec[P.x] - pend.x, rec[P.z] - pend.z) / 100 <= MAX_SPEED.free * Math.max(0.1, (at - pend.at) / 1000) * 1.5 + 5;
        if (near && now - pend.since >= 1000) {
          conn.pending = null; // a second of agreeing records: take the new place
        } else {
          conn.pending = { x: rec[P.x], z: rec[P.z], at, since: near ? pend.since : now };
          return this._recordFail(conn, fail, now);
        }
      }
    }
    // The weapon in hand (stage 3 checks hits against it): at most 5 changes a second.
    const weapon = n > P.weapon ? rec[P.weapon] : conn.weapon || '';
    if (weapon !== conn.weapon) {
      const w = conn.weaponChanges;
      while (w.length && now - w[0] >= 1000) w.shift();
      if (w.length >= LIMITS.weaponChanges) return this._recordFail(conn, 'weapon changed more than 5 times in a second', now);
      w.push(now);
      conn.prevWeapon = conn.weapon;
      conn.weapon = weapon;
      conn.weaponSince = now;
    }
    conn.P = rec;
    conn.pAt = at;
    conn.pSeq++;
    conn.pending = null;
    conn.x = rec[P.x] / 100;
    conn.z = rec[P.z] / 100;
    conn.good = {
      x: rec[P.x], z: rec[P.z], at, mode, tp,
      tpAt: good && tp === good.tp ? good.tpAt : good ? now : 0,
    };
    this.positions.set(conn.id, { x: conn.x, y: rec[P.y] / 100, z: conn.z, at });
  }

  /** May player `id` speak for vehicle `nid`? Its claim says so, or it is unclaimed and in its own range. */
  _mayOwn(id, nid) {
    const ent = this.entities.get(nid);
    if (ent) return ent.owner === id; // stage 2: its owner may turn it into the vehicle it drives
    const owner = this.claims.get(nid);
    if (owner !== undefined) return owner === id;
    return Math.floor(nid / 65536) === id;
  }

  _takeD(conn, d) {
    const keys = Object.keys(d);
    if (keys.length > 16) return this._strike(conn, 'too many descriptors');
    for (const key of keys) {
      const D = d[key];
      if (!Array.isArray(D) || D.length < D_MIN || D.length > D_LEN + 2) {
        this._strike(conn, 'a broken descriptor');
        continue;
      }
      const nid = D[0];
      if (!isInt(nid, 1, RANGE.nid) || !Number.isInteger(nid) || String(nid) !== key) {
        this._strike(conn, 'a descriptor with a bad nid');
        continue;
      }
      const type = D[1];
      const color = D[2];
      const seed = D[3];
      const kind = D.length > 4 ? D[4] : 0;
      const spot = D.length > 5 ? spotKey(D[5]) : 0;
      const gen = D.length > 6 ? D[6] : 0;
      if (typeof type !== 'string' || !TYPE_RE.test(type) || !isInt(color, 0, 0xffffff) || !isInt(seed, -(2 ** 31), 2 ** 32)
        || !isInt(kind, 0, 65535) || spot === null || !isInt(gen, 0, 1e6)) {
        this._strike(conn, 'a descriptor out of range');
        continue;
      }
      if (!this._mayOwn(conn.id, nid)) {
        if (this.debug) this.debug(`world ${this.id}: player ${conn.id} described nid ${nid}, which is not theirs`);
        continue;
      }
      const rec = [nid, type, Math.round(color), Math.round(seed), Math.round(kind), spot, Math.round(gen)];
      this._entityToVehicle(nid, conn);
      let v = this.vehicles.get(nid);
      if (!v) {
        v = { owner: conn.id, V: null, at: 0, seq: 0, D: null, dseq: 0, x: conn.x, z: conn.z, leftAt: 0, keepMs: 0 };
        this.vehicles.set(nid, v);
      }
      if (!v.D || v.D.join() !== rec.join()) {
        v.D = rec;
        v.dseq++;
      }
      v.owner = conn.id;
      this.claims.set(nid, conn.id);
      if (!conn.da.includes(nid)) conn.da.push(nid);
    }
  }

  _takeV(conn, V, at) {
    const now = this.now();
    if (!Array.isArray(V) || V.length < V_MIN || V.length > V_LEN + 4) return this._recordFail(conn, 'V has the wrong shape', now);
    const nid = V[0];
    if (!isInt(nid, 1, RANGE.nid) || !Number.isInteger(nid)) return this._recordFail(conn, 'V has a bad nid', now);
    if (!this._mayOwn(conn.id, nid)) return this._recordFail(conn, `V for nid ${nid}, which is not theirs`, now);
    const rec = this._checkV(conn, V, now);
    if (!rec) return undefined;
    this._entityToVehicle(nid, conn);
    let v = this.vehicles.get(nid);
    if (!v) {
      v = { owner: conn.id, V: null, at: 0, seq: 0, D: null, dseq: 0, x: 0, z: 0, leftAt: 0, keepMs: 0 };
      this.vehicles.set(nid, v);
    }
    v.owner = conn.id;
    v.V = rec;
    v.at = at;
    v.seq++;
    v.x = rec[1] / 100;
    v.z = rec[3] / 100;
    this.claims.set(nid, conn.id);
  }

  /** A V-shaped record, checked and rounded (cars' E records have the same layout); null if broken. */
  _checkV(conn, V, now) {
    const nid = V[0];
    const n = Math.min(V.length, V_LEN);
    const rec = new Array(n);
    rec[0] = nid;
    for (let i = 1; i < n; i++) {
      const x = V[i];
      let y;
      if (i === 1 || i === 3) y = isInt(x, -RANGE.xz, RANGE.xz) ? Math.round(x) : null;
      else if (i === 2) y = isInt(x, RANGE.yMin, RANGE.yMax) ? Math.round(x) : null;
      else if (i >= 4 && i <= 6) y = wrapAngle(x);
      else if (i >= 7 && i <= 9) y = isInt(x, -RANGE.vel, RANGE.vel) ? Math.round(x) : null;
      else if (i === 10) y = wrapAngle(x);
      else if (i === 11) y = isInt(x, -100, 100) ? Math.round(x) : null;
      else if (i === 12) y = isInt(x, 0, 65535) && Number.isInteger(x) ? x : null;
      else if (i === 13) y = isInt(x, 0, 100) ? Math.round(x) : null;
      else y = isInt(x, -1e5, 1e5) ? Math.round(x) : null; // kind extras: mrad and 0..100
      if (y === null) {
        this._recordFail(conn, `V[${i}] out of range (${JSON.stringify(x)})`, now);
        return null;
      }
      rec[i] = y;
    }
    return rec;
  }

  /** A networked vehicle has gone for good (sold, despawned, or its owner long gone). */
  _vehicleGone(nid) {
    this.vehicles.delete(nid);
    this.claims.delete(nid);
    this._spotForget(nid);
  }

  /** A spot's claimed vehicle has gone: the spot's table forgets its nid. */
  _spotForget(nid) {
    for (const spot of this.spots.values()) {
      for (const [gen, e] of spot.list) {
        if (e.nid === nid) {
          if (gen === spot.gen - 1) e.nid = 0;
          else spot.list.delete(gen);
        }
      }
    }
  }

  // ------------------------------------------------------------------------------------------
  // Events.

  _event(conn, ev, now) {
    if (!Array.isArray(ev) || typeof ev[0] !== 'string') return this._strike(conn, 'a broken event');
    const code = ev[0];
    const spec = EVENTS[code];
    if (!spec) return this._strike(conn, 'an unknown event ' + code.slice(0, 8));
    const args = eventArgs(SHAPES[code], ev);
    if (!args) return this._strike(conn, `event ${code} has the wrong shape`);

    if (code === 'c') return this._chat(conn, args[0], now);
    if (!this._bucket(conn, code, spec, now)) return this._say(conn, null, `event ${code} over its rate`);
    switch (spec.route) {
      case 'near':
        if (code === 'vg' && (args[1] === 'chop' || args[1] === 'gone') && this.claims.get(args[0]) === conn.id) this._vehicleGone(args[0]);
        return this._near(conn, [code, conn.id, ...args], spec.pos >= 0 ? args[spec.pos] / 100 : conn.x, spec.pos >= 0 ? args[spec.pos + 2] / 100 : conn.z);
      case 'server':
        if (code === 'tk') return this._claim(conn, args, now);
        return this.serverEvent(conn, code, args, now);
      case 'owner':
        return this.ownerEvent(conn, code, args, now);
      case 'victim':
        return this.victimEvent(conn, code, args, now);
      default:
        return undefined;
    }
  }

  /** A token bucket per event code: `rate` a second, bursts of `burst`. */
  _bucket(conn, code, spec, now) {
    let b = conn.buckets[code];
    if (!b) b = conn.buckets[code] = { n: spec.burst, at: now };
    b.n = Math.min(spec.burst, b.n + ((now - b.at) / 1000) * spec.rate);
    b.at = now;
    if (b.n < 1) return false;
    b.n -= 1;
    return true;
  }

  _chat(conn, raw, now) {
    const text = filterChat(raw.length > 1000 ? raw.slice(0, 1000) : raw, LIMITS.chatMax);
    if (!text) return;
    const same = text.toLowerCase();
    if (same === conn.lastChat && now - conn.lastChatAt < LIMITS.chatRepeatMs) return this._say(conn, LINES.chatRepeat, 'a repeated line');
    if (!this._bucket(conn, 'c', EVENTS.c, now)) return this._say(conn, LINES.chatRate, 'chat over its rate');
    conn.lastChat = same;
    conn.lastChatAt = now;
    this._toAll(['c', conn.id, text], null);
  }

  /** Relay to every other player within LIMITS.nearM of (x, z) metres. */
  _near(conn, ev, x, z) {
    const r2 = LIMITS.nearM * LIMITS.nearM;
    for (const o of this.players.values()) {
      if (o === conn) continue;
      if (x === null || o.x === null || (o.x - x) ** 2 + (o.z - z) ** 2 <= r2) o.evOut.push(ev);
    }
  }

  /**
   * tk [spotId, gen, nid, toId?]: claim the vehicle at a parked or fixed spot (the first claim of a
   * generation wins; a refilled spot is the next generation), or — spotId 0 — hand one of yours to
   * another player (stage 3 car-jacks), or take an unowned networked one (stage 2).
   */
  _claim(conn, args, now) {
    const [spotId, gen, nid, toId] = args;
    const id = conn.id;
    if (spotId !== 0) {
      if (!Number.isInteger(gen) || gen < 0) return undefined;
      if (Math.floor(nid / 65536) !== id || (this.claims.has(nid) && this.claims.get(nid) !== id)) {
        if (this.debug) this.debug(`world ${this.id}: player ${id} claimed with nid ${nid}, not one of theirs`);
        return undefined;
      }
      let spot = this.spots.get(spotId);
      if (!spot) {
        spot = { gen: 0, list: new Map() };
        this.spots.set(spotId, spot);
      }
      if (gen === spot.gen) {
        spot.list.set(gen, { owner: id, nid });
        spot.gen = gen + 1;
        this.claims.set(nid, id);
        if (!this.vehicles.has(nid)) this.vehicles.set(nid, { owner: id, V: null, at: 0, seq: 0, D: null, dseq: 0, x: conn.x, z: conn.z, leftAt: 0, keepMs: 0 });
        this._toAll(['C', spotId, gen, id, nid], null);
      } else if (gen < spot.gen) {
        const won = spot.list.get(gen);
        conn.evOut.push(['C', spotId, gen, won ? won.owner : 0, won ? won.nid : 0]);
      } else if (this.debug) {
        this.debug(`world ${this.id}: player ${id} claimed spot ${spotId} generation ${gen}, but it is at ${spot.gen}`);
      }
      return undefined;
    }
    const ent = this.entities.get(nid);
    if (ent) {
      // Stage 2: street life. Its owner hands it to a player (a car-jack: §7.8), or a player takes one
      // whose owner has gone.
      if (toId !== undefined) {
        const to = this.players.get(toId);
        if (ent.owner === id && to && to !== conn) this._giveEntity(nid, ent, to, 1);
      } else if (!this.players.has(ent.owner)) this._giveEntity(nid, ent, conn, 1);
      return undefined;
    }
    const owner = this.claims.get(nid);
    if (toId !== undefined) {
      // Give one of your own to another player (a car-jack, stage 3).
      if (owner === id && this.players.has(toId)) {
        this.claims.set(nid, toId);
        const v = this.vehicles.get(nid);
        if (v) v.owner = toId;
        this._toAll(['C', 0, 0, toId, nid], null);
      }
      return undefined;
    }
    // Take a networked vehicle nobody here owns (stage 2: an abandoned car).
    if (owner === undefined || !this.players.has(owner)) {
      this.claims.set(nid, id);
      const v = this.vehicles.get(nid);
      if (v) {
        v.owner = id;
        v.leftAt = 0;
      }
      this._toAll(['C', 0, 0, id, nid], null);
    } else if (owner !== id) {
      conn.evOut.push(['C', 0, 0, owner, nid]);
    }
    return undefined;
  }

  // ------------------------------------------------------------------------------------------
  // Stage 2: shared streets (§7). Cells have owners; street life belongs to the owner of its cell;
  // player-owned things (a player's police, a chase …) to that player. The server keeps the latest D
  // and E of every entity, accepts states only from the owner, and hands entities over in place.

  /** Decide the owner of every covered cell from the players' last positions (§7.1), in one pass. */
  ownershipPass(now) {
    const best = this._cellBest || (this._cellBest = new Map());
    best.clear();
    for (const p of this.players.values()) {
      if (p.x === null || !this.isAwake(p, now)) continue;
      const pc = cellOf(p.x, p.z);
      const cx0 = Math.floor(pc / 32);
      const cz0 = pc % 32;
      for (let dx = -CELL.cover; dx <= CELL.cover; dx++) {
        const cx = cx0 + dx;
        if (cx < 0 || cx >= CELL.nx) continue;
        for (let dz = -CELL.cover; dz <= CELL.cover; dz++) {
          const cz = cz0 + dz;
          if (cz < 0 || cz >= CELL.nz) continue;
          const cell = cx * 32 + cz;
          const d = Math.max(Math.abs(dx), Math.abs(dz));
          const b = best.get(cell);
          if (!b || d < b.d || (d === b.d && p.joinOrder < b.p.joinOrder)) best.set(cell, { p, d });
        }
      }
    }
    for (const [cell, b] of best) {
      const c = this.cells.get(cell);
      let owner = b.p;
      if (c && c.owner !== owner.id) {
        // The current owner keeps it until another covering player is two cells nearer.
        const cur = this.players.get(c.owner);
        if (cur && cur.x !== null && this.isAwake(cur, now)) {
          const dc = cellDistance(cellOf(cur.x, cur.z), cell);
          if (dc <= CELL.cover && dc - b.d < 2) owner = cur;
        }
      }
      if (c && c.owner === owner.id) continue;
      if (c) {
        const old = this.players.get(c.owner);
        if (old) old.o.push(['-', cell]);
      }
      this.cells.set(cell, { owner: owner.id, since: now });
      this._giveCell(owner, cell);
    }
    for (const [cell, c] of this.cells) {
      if (best.has(cell)) continue;
      // Nobody covers it any more: nobody can see it. Its owner keeps simulating what it has there
      // (and removes it by its own rules); things whose owner has gone are dropped.
      this.cells.delete(cell);
      const old = this.players.get(c.owner);
      if (old) old.o.push(['-', cell]);
      for (const [nid, ent] of this.entities) if (ent.cell === cell && !this.players.has(ent.owner)) this._dropEntity(nid, ent);
    }
  }

  /** A cell's new owner: every street-life entity in it becomes theirs, in place ('+' with D and E). */
  _giveCell(owner, cell) {
    const list = [];
    for (const [nid, ent] of this.entities) {
      if (ent.cell !== cell || ent.po || !ent.E) continue;
      if (ent.owner !== owner.id) {
        const prev = this.players.get(ent.owner);
        if (prev) this._heldBy(prev, nid, ent);
        ent.owner = owner.id;
      }
      owner.sentE.delete(nid);
      owner.sentED.delete(nid);
      list.push([nid, ent.D, ent.E]);
    }
    owner.o.push(['+', cell, list]);
    if (this.debug) this.debug(`world ${this.id}: cell ${cell} → player ${owner.id} with ${list.length} entities`);
  }

  /** One entity to a new owner ('e-' to the old, 'e+' with its latest state to the new). */
  _giveEntity(nid, ent, to, po) {
    if (ent.owner === to.id) return;
    const prev = this.players.get(ent.owner);
    if (prev) this._heldBy(prev, nid, ent);
    ent.owner = to.id;
    if (po !== undefined) ent.po = po;
    to.sentE.delete(nid);
    to.sentED.delete(nid);
    to.o.push(['e+', nid, ent.D, ent.E]);
  }

  /**
   * The old owner hears 'e-' and keeps the thing as a puppet: it holds the latest state already, so it
   * counts as sent it (it then gets the new owner's changes, and an 'x' when the thing goes).
   */
  _heldBy(prev, nid, ent) {
    prev.o.push(['e-', nid]);
    prev.sentE.set(nid, ent.seq);
    prev.sentED.set(nid, ent.dseq);
  }

  /** An entity has gone: everyone who was sent it hears ['x', nid]. */
  _dropEntity(nid, ent) {
    if (this.debug) this.debug(`world ${this.id}: entity ${nid} (owner ${ent.owner}, cell ${ent.cell}) gone`);
    this.entities.delete(nid);
    this._spotForget(nid);
    for (const o of this.players.values()) {
      if (o.sentE.has(nid) || o.sentED.has(nid)) {
        o.sentE.delete(nid);
        o.sentED.delete(nid);
        o.o.push(['x', nid]);
      }
    }
  }

  /** A street-life car its owner now drives (or a claimed one it described as a vehicle): a vehicle from now on, same nid. */
  _entityToVehicle(nid, conn) {
    const ent = this.entities.get(nid);
    if (!ent || ent.owner !== conn.id) return;
    this.entities.delete(nid);
    for (const o of this.players.values()) {
      o.sentE.delete(nid);
      o.sentED.delete(nid);
    }
  }

  /** Hand on the cells and player-owned things of a player who left (§7.7). */
  leftOwnership(id, now) {
    // Its cells go to the next nearest covering player now, not at the next pass.
    this.ownershipPass(now);
    for (const [nid, ent] of this.entities) {
      if (ent.owner !== id) continue;
      const c = this.cells.get(ent.cell);
      const to = c && this.players.get(c.owner);
      if (to) this._giveEntity(nid, ent, to, 0); // their police and chases become street life
      else this._dropEntity(nid, ent);
    }
    // Its parked cars (not the one it was driving, kept for the rejoin window) become abandoned street cars.
    for (const [nid, v] of this.vehicles) {
      if (v.owner !== id || !v.V || !v.D || v.keepMs === LIMITS.rejoinMs) continue;
      const cell = cellOf(v.x, v.z);
      const c = this.cells.get(cell);
      const to = c && this.players.get(c.owner);
      if (!to) continue;
      const D = v.D;
      this.vehicles.delete(nid);
      this.claims.delete(nid);
      const ent = { owner: 0, cell, po: 0, D: ['c', 0, D[1], D[2], D[3], D[4], 'a', D[5] || 0], E: v.V, at: v.at, seq: 1, dseq: 1, x: v.x, z: v.z };
      this.entities.set(nid, ent);
      this._giveEntity(nid, ent, to, 0);
    }
  }

  /** `ed: { nid: D }`: descriptors of a client's entities (§3.8). New ones wait for their first E. */
  takeEntityDescriptors(conn, ed, now) {
    if (!ed || typeof ed !== 'object' || Array.isArray(ed)) return this._strike(conn, 'a broken ed');
    const keys = Object.keys(ed);
    if (keys.length > 64) return this._strike(conn, 'too many entity descriptors');
    for (const key of keys) {
      const nid = +key;
      const D = checkEntityD(ed[key]);
      if (!isInt(nid, 1, RANGE.nid) || !Number.isInteger(nid) || !D) {
        this._recordFail(conn, 'a broken entity descriptor', now);
        continue;
      }
      let ent = this.entities.get(nid);
      if (ent) {
        if (ent.owner !== conn.id) continue; // an owner that has just lost it
        if (ent.D.join() !== D.join()) {
          ent.D = D;
          ent.dseq++;
        }
        if (ent.po && !D[1]) {
          // Let go to the street (its owner's police lost interest, say): now the cell's owner's.
          ent.po = 0;
          const c = ent.cell >= 0 ? this.cells.get(ent.cell) : null;
          const to = c && this.players.get(c.owner);
          if (to && to !== conn) {
            if (!conn.da.includes(nid)) conn.da.push(nid);
            this._giveEntity(nid, ent, to);
            continue;
          }
        }
      } else {
        // A new one: its nid is the sender's own, or a spot vehicle it has just claimed (§7.5).
        const claimed = this.claims.get(nid) === conn.id && this.vehicles.has(nid) && !this.vehicles.get(nid).D;
        if (!claimed && (Math.floor(nid / 65536) !== conn.id || this.claims.has(nid) || this.vehicles.has(nid))) continue;
        if (claimed) {
          this.vehicles.delete(nid);
          this.claims.delete(nid);
        }
        let mine = 0;
        for (const e of this.entities.values()) if (e.owner === conn.id) mine++;
        if (mine >= LIMITS.entitiesPerPlayer || this.entities.size >= LIMITS.entitiesMax) {
          conn.o.push(['r', nid]);
          continue;
        }
        ent = { owner: conn.id, cell: -1, po: D[1], D, E: null, at: 0, seq: 0, dseq: 1, x: 0, z: 0, claimed };
        this.entities.set(nid, ent);
      }
      if (!conn.da.includes(nid)) conn.da.push(nid);
    }
    return undefined;
  }

  /** Entity records `e: { <cell>: [E, …] }` from their owners (§3.8). Only the owner's are kept. */
  takeEntities(conn, e, at, now) {
    if (!e || typeof e !== 'object' || Array.isArray(e)) return this._strike(conn, 'a broken e');
    let n = 0;
    for (const key of Object.keys(e)) {
      const rows = e[key];
      if (!Array.isArray(rows)) return this._strike(conn, 'a broken e');
      for (const E of rows) {
        if (++n > LIMITS.entitiesPerPlayer) return undefined;
        if (!Array.isArray(E)) {
          this._recordFail(conn, 'a broken entity record', now);
          continue;
        }
        const nid = E[0];
        const ent = Number.isInteger(nid) ? this.entities.get(nid) : null;
        if (!ent || ent.owner !== conn.id) continue; // not (or no longer) theirs: a late record from an old owner
        const rec = ent.D[0] === 'c' ? (E.length >= V_MIN && E.length <= V_LEN + 4 ? this._checkV(conn, E, now) : null) : checkAgentE(E);
        if (!rec) {
          this._recordFail(conn, `entity ${nid} has a broken record`, now);
          continue;
        }
        const x = rec[1] / 100;
        const z = rec[3] / 100;
        if (ent.cell < 0) {
          // Its first record: street life only in a cell the sender owns (§7.7, the hand-over window).
          const cell = cellOf(x, z);
          const c = this.cells.get(cell);
          if (!ent.po && !ent.claimed && (!c || c.owner !== conn.id)) {
            this.entities.delete(nid);
            conn.o.push(['r', nid]);
            continue;
          }
          ent.cell = cell;
        } else if (cellOf(x, z) !== ent.cell && pastBorder(ent.cell, x, z)) {
          // Into another cell: street life goes to that cell's owner (§7.7).
          ent.cell = cellOf(x, z);
          const c = this.cells.get(ent.cell);
          const to = c && this.players.get(c.owner);
          ent.E = rec;
          ent.at = at;
          ent.seq++;
          ent.x = x;
          ent.z = z;
          if (!ent.po && to && to !== conn) this._giveEntity(nid, ent, to);
          continue;
        }
        ent.E = rec;
        ent.at = at;
        ent.seq++;
        ent.x = x;
        ent.z = z;
      }
    }
    return undefined;
  }

  /** `gx: [nid, …]`: entities their owner removed (out of everyone's view, §7.4). */
  removeEntities(conn, gx, now) {
    if (!Array.isArray(gx) || gx.length > 256) return this._strike(conn, 'a broken gx');
    for (const nid of gx) {
      const ent = Number.isInteger(nid) ? this.entities.get(nid) : null;
      if (ent && ent.owner === conn.id) this._dropEntity(nid, ent);
    }
    return undefined;
  }

  /** An event for the owner of the nid in args[0] (hi, kn, jk, rd): relayed as [code, senderId, …args]. */
  ownerEvent(conn, code, args, now) {
    const nid = args[0];
    const ent = this.entities.get(nid);
    const ownerId = ent ? ent.owner : this.claims.get(nid);
    const to = ownerId !== undefined ? this.players.get(ownerId) : null;
    if (!to || to === conn) return undefined;
    to.evOut.push([code, conn.id, ...args]);
    // A hit on the car a player is driving counts as a hit on them, for the kill feed (§8.4: _ko).
    if (code === 'hi' && to.P && to.P[P.mode] === MODE.driving && to.P[P.vnid] === nid) (to.hitBy || (to.hitBy = new Map())).set(conn.id, now);
    // A hit or a knock may make a crime the owner reports back with `cr` (§7.6): one report each.
    if (code === 'hi' || code === 'kn') {
      const owed = to.crimesOwed || (to.crimesOwed = new Map());
      const c = owed.get(conn.id);
      owed.set(conn.id, { n: Math.min((c && now - c.at < LIMITS.crimeOwedMs ? c.n : 0) + 1, 25), at: now });
    }
    return undefined;
  }

  /** An event for the player in args[0]: stage 2 relays cr and ry; stage 3 adds pv after its checks (§8.2). */
  victimEvent(conn, code, args, now) {
    if (code === 'pv') return this._pv(conn, args, now);
    if (code !== 'cr' && code !== 'ry') return undefined;
    const to = this.players.get(args[0]);
    if (!to || to === conn) return undefined;
    if (code === 'cr') {
      // Only a crime the receiver really did to one of the sender's things: they hit or knocked it
      // (hi/kn to this sender) in the last few seconds, near the sender, and once for each of those.
      const owed = conn.crimesOwed && conn.crimesOwed.get(to.id);
      if (!owed || owed.n <= 0 || now - owed.at > LIMITS.crimeOwedMs) return this._say(conn, null, 'a crime report nobody owed');
      if (conn.x !== null && Math.hypot(args[2] / 100 - conn.x, args[3] / 100 - conn.z) > LIMITS.nearM) return this._say(conn, null, 'a crime report far away');
      owed.n--;
    }
    to.evOut.push([code, conn.id, ...args.slice(1)]);
    return undefined;
  }

  /**
   * pv [victimId, kind, weapon, head, n, dist, npcNid?]: a hit on another player (§8.2). The server
   * drops what is cheap to prove impossible (a gun not in hand, out of range, faster than the gun
   * fires, a shooter who is down or away); the victim's game checks again with its true position and
   * decides the damage. Dropped hits are counted: every 10th is a strike.
   */
  _pv(conn, args, now) {
    const [victimId, kind, weapon] = args;
    const to = this.players.get(victimId);
    if (!to || to === conn || !conn.P) return undefined;
    const bad = (why) => {
      conn.pvBad = (conn.pvBad || 0) + 1;
      if (conn.pvBad % 10 === 0) this._strike(conn, 'hits that could not be', true);
      return this._say(conn, null, 'a hit dropped: ' + why);
    };
    const spec = PVP_WEAPONS[weapon];
    if (!spec) return bad('an unknown weapon ' + weapon);
    const mode = conn.P[P.mode];
    const flags = conn.P[P.flags];
    let x = conn.x;
    let z = conn.z;
    if (kind === 'n') {
      // One of the sender's own NPCs (police, a guard …): checked from where that NPC is.
      const ent = this.entities.get(args[6]);
      if (!ent || ent.owner !== conn.id || typeof ent.x !== 'number') return bad('an NPC that is not theirs');
      if (flags & FLAG.hidden) return bad('a hidden tab');
      x = ent.x;
      z = ent.z;
    } else if (kind === 'b' || kind === 'm' || kind === 's') {
      if (mode === MODE.knocked || mode === MODE.dead) return bad('a shooter who is down');
      if (flags & (FLAG.away | FLAG.hidden)) return bad('a shooter who is away');
      if (ARMED[weapon]) {
        const v = kind === 'b' && mode === MODE.driving ? this.vehicles.get(conn.P[P.vnid]) : null;
        if (!v || !v.D || !ARMED[weapon].includes(v.D[1])) return bad(weapon + ' without its vehicle');
      } else {
        const inHand = conn.weapon === weapon && now - conn.weaponSince >= LIMITS.weaponHoldMs;
        const justAway = conn.prevWeapon === weapon && now - conn.weaponSince < LIMITS.weaponGoneMs;
        if (!inHand && !justAway) return bad(weapon + ' not in hand');
      }
    } else return bad('a hit of kind ' + kind);
    const vp = this.positions.get(victimId);
    if (x === null || !vp) return bad('no position yet');
    if (Math.hypot(vp.x - x, vp.z - z) > spec[0] * 1.25 + 6) return bad('out of range');
    // At most fireRate × 1.25 + 1 a second, per weapon (an NPC: per NPC).
    const rk = kind === 'n' ? 'n' + args[6] : weapon;
    const rates = conn.pvRate || (conn.pvRate = new Map());
    let list = rates.get(rk);
    if (!list) rates.set(rk, (list = []));
    while (list.length && now - list[0] >= 1000) list.shift();
    if (list.length >= spec[1] * 1.25 + 1) return bad('faster than ' + weapon + ' fires');
    list.push(now);
    if (rates.size > 32) for (const [k, l] of rates) if (!l.length || now - l[l.length - 1] > 1000) rates.delete(k);
    if (kind !== 'n') (to.hitBy || (to.hitBy = new Map())).set(conn.id, now);
    to.evOut.push(['pv', conn.id, ...args.slice(1)]);
    return undefined;
  }

  /** Stage 3: ko → the kill feed `K`; hu and bc → hold-up locks and bags (§8.4, §8.6). */
  serverEvent(conn, code, args, now) {
    if (code === 'ko') return this._ko(conn, args, now);
    if (code === 'hu') return this._holdup(conn, args, now);
    if (code === 'bc') return this._bagClaim(conn, args, now);
    return undefined;
  }

  /**
   * ko [byId, weapon, how]: the sender was knocked out. The credit goes to `byId` only if they hit the
   * sender lately (pv) or were near (a car, a blast). The third knock-out of the same player by the
   * same player within 3 minutes is marked (farm 1): the victim gets long spawn protection (§8.4).
   */
  _ko(conn, args, now) {
    const [by, weapon, how] = args;
    if (conn.koAt && now - conn.koAt < 3000) return undefined; // (once a knock-out)
    conn.koAt = now;
    let killer = 0;
    const k = by && by !== conn.id ? this.players.get(by) : null;
    if (k) {
      const t = conn.hitBy && conn.hitBy.get(by);
      const near = k.x !== null && conn.x !== null && Math.hypot(k.x - conn.x, k.z - conn.z) <= LIMITS.pvpNearM;
      if ((t && now - t <= LIMITS.pvpHitMs) || near) killer = by;
    }
    let farm = 0;
    if (killer) {
      const key = killer * 256 + conn.id;
      const list = (this.kos.get(key) || []).filter((t) => now - t < LIMITS.farmMs);
      list.push(now);
      if (list.length >= LIMITS.farmKos) {
        farm = 1;
        list.length = 0;
      }
      this.kos.set(key, list);
      if (this.kos.size > 512) for (const [key2, l] of this.kos) if (!l.length || now - l[l.length - 1] >= LIMITS.farmMs) this.kos.delete(key2);
    }
    this._toAll(['K', killer, conn.id, weapon, how, farm], null);
    return undefined;
  }

  /**
   * hu [storeId, op, …] (§8.6). The robber: 'lock' (may I?), 'st' phase till bag safe bits (the shop's
   * state, to players near), 'bag' bagId amount x y z (a bag of cash landed: cm), 'heat' level delay
   * (to the crew), 'end' why (1: the clerk was killed, 2: he fought back), 'unbag' bagId (his clerk took a bag back). Anyone else: 'crew' (covering the clerk of someone's hold-up: to the robber
   * as 'cover', and into the crew once), 'hit' damage (they hurt the clerk on their screen, 0: a
   * warning shot: to the robber, whose clerk it is).
   */
  _holdup(conn, args, now) {
    const storeId = args[0];
    const op = args[1];
    const id = conn.id;
    const L = this.locks.get(storeId);
    if (op === 'lock') {
      if (L && L.owner !== id) return conn.evOut.push(['H', storeId, L.owner, 'busy']);
      const shut = this.shut.get(storeId);
      if (!L && shut > now) return conn.evOut.push(['H', storeId, 0, 'shut', Math.ceil((shut - now) / 1000)]);
      if (!L && this.locks.size >= 32) return undefined;
      this.locks.set(storeId, { owner: id, at: now, crew: new Set([id]) });
      this._toAll(['H', storeId, id, 'start'], null);
      return undefined;
    }
    if (op === 'unbag') {
      // The robber's clerk took a bag back (their hold-up ended with it on the counter): gone for all.
      const key = storeId + '|' + (typeof args[2] === 'number' ? Math.round(args[2]) : args[2]);
      const b = this.bags.get(key);
      if (b && b.owner === id) {
        this.bags.delete(key);
        this._toAll(['H', b.storeId, b.owner, 'took', b.bagId, 0], null);
      }
      return undefined;
    }
    if (op === 'crew' || op === 'hit') {
      if (!L || L.owner === id) return undefined;
      const o = this.players.get(L.owner);
      if (!o) return undefined;
      if (op === 'hit') return o.evOut.push(['H', storeId, L.owner, 'hit', id, Math.max(0, Math.min(500, Math.round(+args[2] || 0)))]);
      if (conn.x === null || o.x === null || Math.hypot(conn.x - o.x, conn.z - o.z) > LIMITS.crewM) return undefined;
      o.evOut.push(['H', storeId, L.owner, 'cover', id]);
      if (!L.crew.has(id) && L.crew.size < LIMITS.maxPlayers) {
        L.crew.add(id);
        this._toAll(['H', storeId, L.owner, 'crew', id], null);
      }
      return undefined;
    }
    if (!L || L.owner !== id) return undefined;
    const n = (i) => (typeof args[i] === 'number' ? Math.round(args[i]) : 0);
    switch (op) {
      case 'st':
        this._near(conn, ['H', storeId, id, 'st', n(2), n(3), n(4), n(5), n(6)], conn.x, conn.z);
        break;
      case 'bag': {
        const bagId = n(2);
        const amount = Math.max(0, Math.min(LIMITS.bagMax, n(3)));
        const key = storeId + '|' + bagId;
        if (!amount || this.bags.size >= 64 || this.bags.has(key)) break; // (never another's bag under the same key)
        this.bags.set(storeId + '|' + bagId, { storeId, bagId, amount, x: n(4) / 100, y: n(5) / 100, z: n(6) / 100, at: now, owner: id, crew: L.crew });
        this._toAll(['H', storeId, id, 'bag', bagId, amount, n(4), n(5), n(6)], null);
        break;
      }
      case 'heat':
        for (const cid of L.crew) {
          const c = cid !== id && this.players.get(cid);
          if (c) c.evOut.push(['H', storeId, id, 'heat', Math.max(0, Math.min(5, n(2))), Math.max(0, Math.min(60, n(3)))]);
        }
        break;
      case 'end':
        L.why = n(2); // 1: the clerk was killed (every game's clerk goes down), 2: he fought back (shut too)
        this._endHoldup(storeId, L, now);
        break;
      default:
        return this._strike(conn, 'a hold-up op ' + String(op).slice(0, 8), true);
    }
    return undefined;
  }

  _endHoldup(storeId, L, now) {
    this.locks.delete(storeId);
    this._toAll(['H', storeId, L.owner, 'end', L.why || 0], null);
    // Robbed (someone has a bag of its cash), its clerk killed or he fought back: the till is empty for everyone.
    if (L.robbed || L.why === 1 || L.why === 2) this._shutShop(storeId, L.owner, now);
  }

  /** A shop's till is empty for everyone until it refills (each game sets its own stores.until from `shut`). */
  _shutShop(storeId, owner, now) {
    if (this.shut.get(storeId) > now || this.shut.size >= 256) return;
    this.shut.set(storeId, now + LIMITS.refillS * 1000);
    this._toAll(['H', storeId, owner, 'shut', LIMITS.refillS], null);
  }

  /**
   * bc [storeId, bagId]: the first player to walk over a bag gets it, from close enough and not down.
   * A crew member's bag is shared equally by the crew still near the shop; anyone else's is all theirs.
   */
  _bagClaim(conn, args, now) {
    const key = args[0] + '|' + (typeof args[1] === 'number' ? Math.round(args[1]) : args[1]);
    const b = this.bags.get(key);
    const pos = this.positions.get(conn.id);
    if (!b || !pos || !conn.P) return undefined;
    const mode = conn.P[P.mode];
    if (mode === MODE.knocked || mode === MODE.dead) return undefined;
    const speed = Math.hypot(conn.P[P.vx], conn.P[P.vz]) / 10;
    const d = Math.hypot(pos.x - b.x, pos.z - b.z);
    if (d > LIMITS.bagReachM + speed * 0.3 || Math.abs(pos.y - b.y) > 3) {
      // (Their game asks again while they stand on it: only a claim from well away is a strike, not lag.)
      return d > LIMITS.bagReachM * 6 ? this._strike(conn, 'a bag claimed from too far away', true) : undefined;
    }
    this.bags.delete(key);
    let paid = [conn.id];
    if (b.crew.has(conn.id)) {
      paid = [...b.crew].filter((cid) => {
        const p = this.positions.get(cid);
        return cid === conn.id || (this.players.has(cid) && p && Math.hypot(p.x - b.x, p.z - b.z) <= LIMITS.shareM);
      });
    }
    const each = Math.floor(b.amount / paid.length);
    for (const cid of paid) {
      const c = this.players.get(cid);
      if (c) c.evOut.push(['$', cid === conn.id ? b.amount - each * (paid.length - 1) : each, paid.length > 1 ? 'share' : 'bag', conn.id, b.storeId]);
    }
    this._toAll(['H', b.storeId, b.owner, 'took', b.bagId, conn.id], null);
    // Money out of the shop: robbed (now, or when the hold-up ends if it's still going).
    const L = this.locks.get(b.storeId);
    if (L && L.owner === b.owner) L.robbed = true;
    else this._shutShop(b.storeId, b.owner, now);
    return undefined;
  }

  /** For a welcome: the hold-ups under way and the bags lying about. */
  _holdupSnapshot(now) {
    const out = [];
    for (const [storeId, L] of this.locks) out.push(['L', storeId, L.owner, [...L.crew]]);
    for (const [storeId, until] of this.shut) if (until > now) out.push(['E', storeId, Math.ceil((until - now) / 1000)]);
    for (const b of this.bags.values()) out.push(['B', b.storeId, b.owner, b.bagId, b.amount, Math.round(b.x * 100), Math.round(b.y * 100), Math.round(b.z * 100)]);
    return out;
  }

  /** The stage-2 cell of a player (or -1 before their first record). */
  cellOfPlayer(conn) {
    return conn.x === null ? -1 : cellOf(conn.x, conn.z);
  }

  /**
   * Is the player's game running (not a hidden tab, and heard from lately)? Hidden tabs own no cells
   * (§7.7), and nor does a game gone quiet (a Wi-Fi drop): its cells go on to the next nearest player
   * long before the 10 s timeout, so the street round the others doesn't stand still meanwhile.
   */
  isAwake(conn, now) {
    if (!conn.P || conn.P[P.flags] & FLAG.hidden) return false;
    return now === undefined || now - conn.heard < LIMITS.ownerQuietMs;
  }

  // ------------------------------------------------------------------------------------------
  // Sending.

  _toAll(ev, except) {
    for (const o of this.players.values()) if (o !== except) o.evOut.push(ev);
  }

  /** A line for one client (S), or just a note in the debug log. */
  _say(conn, line, why) {
    // One copy of a line per tick: a `u` holding 64 chat lines gets one "Slow down", not 61.
    if (line && conn.evOut && !(conn.saidTick === this.tickNo && conn.saidLine === line)) {
      conn.evOut.push(['S', line]);
      conn.saidTick = this.tickNo;
      conn.saidLine = line;
    }
    if (this.debug && why) this.debug(`world ${this.id}: player ${conn.id || '?'}: ${why}`);
  }

  _sendRaw(conn, obj) {
    try {
      conn.sock.send(JSON.stringify(obj));
    } catch (e) {
      /* the socket is closing */
    }
  }

  /** One `s` for one client: what changed since its last, within its interest; or a heartbeat. */
  _send(conn, now) {
    const s = { t: 's', n: this.tickNo, at: now };
    let any = false;
    const R = LIMITS.interestM;
    const Rout = LIMITS.interestOutM;
    const here = conn.x !== null;
    const p = [];
    let far = null;
    const farDue = now - conn.farAt >= LIMITS.farMs;
    for (const o of this.players.values()) {
      if (o === conn || !o.P) continue;
      const d = here && o.x !== null ? Math.hypot(o.x - conn.x, o.z - conn.z) : 0;
      if (d <= R) {
        if (conn.sentP.get(o.id) !== o.pSeq || now - (conn.fullAt.get(o.id) || 0) >= LIMITS.fullRecordMs) {
          p.push([o.id, o.pAt, ...o.P]);
          conn.sentP.set(o.id, o.pSeq);
          conn.fullAt.set(o.id, now);
        }
      } else {
        if (d > Rout) {
          conn.sentP.delete(o.id);
          conn.fullAt.delete(o.id);
        }
        if (farDue) (far || (far = [])).push([o.id, o.P[P.x], o.P[P.z], o.P[P.heading], o.P[P.mode]]);
      }
    }
    if (p.length) {
      s.p = p;
      any = true;
    }
    if (farDue) {
      conn.farAt = now;
      if (far) {
        s.far = far;
        any = true;
      }
    }
    let v = null;
    let dmap = null;
    for (const [nid, veh] of this.vehicles) {
      if (veh.owner === conn.id || !veh.V || !veh.D) continue;
      const d = here ? Math.hypot(veh.x - conn.x, veh.z - conn.z) : 0;
      if (d <= R) {
        if (conn.sentD.get(nid) !== veh.dseq) {
          (dmap || (dmap = {}))[nid] = veh.D;
          conn.sentD.set(nid, veh.dseq);
        }
        const owner = this.players.get(veh.owner);
        const driven = owner && owner.P && owner.P[P.vnid] === nid;
        if (conn.sentV.get(nid) !== veh.seq || (driven && now - (conn.vFullAt.get(nid) || 0) >= LIMITS.fullRecordMs)) {
          (v || (v = [])).push([veh.owner, veh.at, ...veh.V]);
          conn.sentV.set(nid, veh.seq);
          conn.vFullAt.set(nid, now);
        }
      } else if (d > Rout) {
        conn.sentV.delete(nid);
        conn.sentD.delete(nid);
        conn.vFullAt.delete(nid);
      }
    }
    if (v) {
      s.v = v;
      any = true;
    }
    if (dmap) {
      s.d = dmap;
      any = true;
    }
    // Stage 2: street life in its 5 × 5 cells that others own (§3.8, §7.1).
    if (this.entities.size || conn.sentE.size) {
      // (A rejoin has no position until its first P: it is where it was last, as snapshot() said,
      // so what that snapshot listed isn't taken away again in the same breath.)
      const at = here ? conn : this.positions.get(conn.id);
      const pc = at && at.x !== null ? cellOf(at.x, at.z) : -1;
      let e = null;
      let ed = null;
      for (const [nid, ent] of this.entities) {
        if (ent.owner === conn.id || !ent.E) continue;
        if (pc >= 0 && coversCell(pc, ent.cell)) {
          if (conn.sentED.get(nid) !== ent.dseq) {
            (ed || (ed = {}))[nid] = ent.D;
            conn.sentED.set(nid, ent.dseq);
          }
          if (conn.sentE.get(nid) !== ent.seq) {
            // (Its time as an offset from this message's `at`: 13 digits fewer a row, a third of a walker's.)
            (e || (e = [])).push([ent.owner, ent.at - now, ...ent.E]);
            conn.sentE.set(nid, ent.seq);
          }
        } else if (pc >= 0 && conn.sentE.has(nid)) {
          // Out of its range: its puppet goes (it is at least two cells away).
          conn.sentE.delete(nid);
          conn.sentED.delete(nid);
          conn.o.push(['x', nid]);
        }
      }
      if (ed) {
        s.ed = ed;
        any = true;
      }
      if (e) {
        s.e = e;
        any = true;
      }
    }
    if (conn.o.length) {
      s.o = conn.o;
      conn.o = [];
      any = true;
    }
    if (conn.evOut.length) {
      s.ev = conn.evOut;
      conn.evOut = [];
      any = true;
    }
    if (conn.da.length) {
      s.da = conn.da;
      conn.da = [];
      any = true;
    }
    if (conn.k) {
      s.k = [conn.k[0], conn.k[1], now];
      conn.k = null;
      any = true;
    }
    if (!any && now - conn.lastSent < LIMITS.heartbeatMs) return;
    conn.lastSent = now;
    this._sendRaw(conn, s);
  }

  // ------------------------------------------------------------------------------------------
  // The world clock and weather.

  /** weather.js:152 `_next`: a step or two along the scale, never straight from clear to a storm. */
  _nextWeather(state) {
    const order = WEATHER.order;
    const i = order.indexOf(state);
    const pool = order.filter((n, j) => n !== state && Math.abs(j - i) <= 2);
    let total = 0;
    for (const n of pool) total += WEATHER.weight[n];
    let r = this.random() * total;
    for (const n of pool) {
      r -= WEATHER.weight[n];
      if (r <= 0) return n;
    }
    return pool[0];
  }

  _setWeather(s, now, blend) {
    const hold = WEATHER.hold[0] + this.random() * (WEATHER.hold[1] - WEATHER.hold[0]);
    this.weather = { s, from: this.weather.s, at: now, next: now + hold * 1000 };
    this._toAll(['W', s, blend], null);
  }

  // ------------------------------------------------------------------------------------------
  // Limits.

  _strike(conn, why, quiet) {
    const now = this.now();
    if (conn.strikes === 0) conn.strikeAt = now;
    else {
      const forgiven = Math.floor((now - conn.strikeAt) / LIMITS.strikeForgiveMs);
      if (forgiven > 0) {
        conn.strikes = Math.max(0, conn.strikes - forgiven);
        conn.strikeAt += forgiven * LIMITS.strikeForgiveMs;
      }
    }
    conn.strikes++;
    if (this.debug && !quiet) this.debug(`world ${this.id}: player ${conn.id || '?'}: strike ${conn.strikes} (${why})`);
    if (conn.strikes >= LIMITS.strikes) this._kick(conn, CLOSE.FLOOD, LINES.flood, 'kicked');
  }

  /** Close with a reason the client can show ({ t:'kick', code, why } first). */
  _close(conn, code, why) {
    if (conn.state === 'hello') {
      conn.state = 'closed';
      this.conns.delete(conn);
      this._release(conn, this.now());
      this._maybeEnd(this.now());
    }
    this._sendRaw(conn, { t: 'kick', code, why });
    try {
      conn.sock.close(code, why);
    } catch (e) {
      /* already closed */
    }
  }

  _kick(conn, code, why, leaveWhy) {
    if (conn.state === 'in') this._leave(conn, leaveWhy);
    this._close(conn, code, why);
  }

  // ------------------------------------------------------------------------------------------
  // Test-only admin messages (TEST=1): { t:'admin', op, … }.

  _admin(conn, msg, now) {
    if (this.onAdmin && this.onAdmin(msg.op, conn, msg)) return;
    switch (msg.op) {
      case 'weather':
        if (WEATHER.order.includes(msg.s)) this._setWeather(msg.s, now, isInt(msg.blend, 0, 600) ? msg.blend : WEATHER.blend);
        break;
      case 'drop': {
        // Cut a socket without a close frame, as a dropped Wi-Fi would.
        const target = isInt(msg.id, 1, 255) ? this.players.get(msg.id) : conn;
        if (!target) break;
        this._leave(target, 'timeout');
        try {
          if (target.sock.terminate) target.sock.terminate();
          else target.sock.close(CLOSE.TIMEOUT, LINES.timeout);
        } catch (e) {
          /* gone */
        }
        break;
      }
      case 'restart':
        this.restart();
        break;
      case 'age':
        // Make the world older by ms (the clock test).
        if (isInt(msg.ms, 0, 1e9)) this.clock.t0 -= msg.ms;
        break;
      case 'info':
        this._sendRaw(conn, {
          t: 'info',
          world: this.id,
          players: [...this.players.values()].map((p) => [p.id, p.name, p.strikes]),
          gone: [...this.gone.keys()],
          claims: [...this.claims.entries()],
          spots: [...this.spots.entries()].map(([k, s]) => [k, s.gen, [...s.list.entries()].map(([g, e]) => [g, e.owner, e.nid])]),
          clock: this.clock,
          weather: this.weather,
          cells: [...this.cells.entries()].map(([c, o]) => [c, o.owner]),
          ents: [...this.entities.entries()].map(([nid, e]) => [nid, e.owner, e.cell, e.D[0], e.po]),
        });
        break;
      default:
        this._strike(conn, 'unknown admin op');
    }
  }

  /** Close every socket with 4005 and start the world afresh (a server restart). */
  restart() {
    const conns = [...this.conns];
    for (const c of conns) {
      c.state = 'closed';
      this._sendRaw(c, { t: 'kick', code: CLOSE.GOING_AWAY, why: LINES.restart });
      try {
        c.sock.close(CLOSE.GOING_AWAY, LINES.restart);
      } catch (e) {
        /* gone */
      }
    }
    this._reset(null);
    this._report(this.now());
    this._maybeEnd(this.now());
  }
}
