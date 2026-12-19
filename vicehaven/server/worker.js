/*
 * worker.js — VICEHAVEN Online on Cloudflare (MP_DESIGN.md §4.1): the Worker's fetch, the
 * Matchmaker Durable Object and one World Durable Object per world. The rules live in room.mjs and
 * matchmaker.mjs (shared with local.mjs); this file only carries sockets and storage.
 *
 * Routes (the same as local.mjs):
 *   GET /            "VICEHAVEN Online is running · 2 worlds · 9 players"
 *   GET /play        (a WebSocket) the matchmaker picks a world, the socket is handed to it;
 *                    /play?world=w-3 asks for that world first (a reconnect)
 *   anything else    404
 * With the variable TEST = "1" (`npx wrangler dev --var TEST:1`, never on a real deployment) the
 * test-only routes /admin/reset and /admin/stale?world= and the rooms' admin messages are on.
 *
 * Storage: the Matchmaker keeps its world table ("state"); each World keeps its epoch (when its
 * clock started, its id and label), deleted when the world ends. Nothing else is written: no chat,
 * no names, no addresses. Sockets use the WebSocket Hibernation API; while anyone is in a world a
 * 100 ms timer runs its tick, and it stops with the last player so an empty world costs nothing.
 */

import { DurableObject } from 'cloudflare:workers';
import { WorldRoom } from './room.mjs';
import { Matchmaker, statusLine } from './matchmaker.mjs';
import { TICK_MS } from './protocol.mjs';

const TEXT = { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' };
const WORLD_RE = /^w-\d{1,9}$/;

function text(body, status = 200) {
  return new Response(body, { status, headers: TEXT });
}

function matchmaker(env) {
  return env.MATCHMAKER.get(env.MATCHMAKER.idFromName('main'));
}

function closeNow(ws, code, why) {
  try {
    ws.close(code, why);
  } catch (e) {
    /* closed */
  }
}

function world(env, id) {
  return env.WORLD.get(env.WORLD.idFromName(id));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const test = env.TEST === '1';
    if (request.method === 'GET' && url.pathname === '/') {
      const r = await matchmaker(env).fetch('https://mm/status');
      return text(statusLine(await r.json()));
    }
    if (url.pathname === '/play') {
      if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') {
        return text('This address takes a WebSocket (the game connects here).\n', 426);
      }
      const hint = url.searchParams.get('world') || '';
      const r = await matchmaker(env).fetch('https://mm/assign?world=' + encodeURIComponent(WORLD_RE.test(hint) ? hint : ''));
      const { world: id, label } = await r.json();
      // Hand the upgrade request to the world: the same headers, plus which world it is.
      const headers = new Headers(request.headers);
      headers.set('x-vh-world', id);
      headers.set('x-vh-label', label);
      return world(env, id).fetch('https://world/play', { method: 'GET', headers });
    }
    if (test && url.pathname === '/admin/reset') {
      // Every world restarted (its sockets closed 4005), then the table forgotten.
      const r = await matchmaker(env).fetch('https://mm/status');
      const st = await r.json();
      for (const w of st.list) await world(env, w.world).fetch('https://world/admin/restart', { headers: { 'x-vh-world': w.world } });
      await matchmaker(env).fetch('https://mm/reset');
      return text('reset\n');
    }
    if (test && url.pathname === '/admin/stale') {
      const r = await matchmaker(env).fetch('https://mm/stale?world=' + encodeURIComponent(url.searchParams.get('world') || ''));
      return text(r.ok ? 'stale\n' : 'no such world\n', r.status);
    }
    return text('Not found\n', 404);
  },
};

/** The world table: which world a new player goes into (matchmaker.mjs). One instance, "main". */
export class MatchmakerDO extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.test = env.TEST === '1';
    ctx.blockConcurrencyWhile(async () => {
      const state = await ctx.storage.get('state');
      this.mm = new Matchmaker({ state, save: (s) => ctx.storage.put('state', s) });
    });
  }

  async fetch(request) {
    const url = new URL(request.url);
    const mm = this.mm;
    switch (url.pathname) {
      case '/assign':
        return Response.json(mm.assign(url.searchParams.get('world') || null));
      case '/report': {
        const b = await request.json();
        if (typeof b.world === 'string' && Number.isInteger(b.count)) mm.report(b.world, b.count, b.hold | 0, b.label, b.release);
        return new Response(null, { status: 204 });
      }
      case '/status':
        return Response.json(mm.status());
      case '/reset':
        if (!this.test) break;
        mm.clear();
        return text('reset\n');
      case '/stale': {
        if (!this.test) break;
        const id = url.searchParams.get('world');
        const w = mm.state.worlds[id];
        if (!w) return text('no such world\n', 404);
        w.count = 0;
        mm.reserved.delete(id);
        return text('stale\n');
      }
    }
    return text('Not found\n', 404);
  }
}

/** One world: a WorldRoom with its sockets. */
export class WorldDO extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.env = env;
    this.test = env.TEST === '1';
    this.room = null;
    this.timer = null;
    this.conns = new Map(); // WebSocket → room connection
    this.reports = Promise.resolve();
    ctx.blockConcurrencyWhile(async () => {
      this.epoch = (await ctx.storage.get('epoch')) || null;
      // Woken after an eviction with sockets still open: rebuild the players from their attachments.
      const socks = ctx.getWebSockets();
      if (socks.length && this.epoch) {
        this._room(this.epoch.world, this.epoch.label);
        for (const ws of socks) this.conns.set(ws, this.room.adopt(this._sock(ws), ws.deserializeAttachment()));
        this._start();
      }
    });
  }

  _room(id, label) {
    if (this.room) return this.room;
    const ctx = this.ctx;
    const epoch = this.epoch && this.epoch.world === id ? this.epoch : null;
    const room = new WorldRoom({
      id,
      label: (epoch && epoch.label) || label,
      epoch,
      test: this.test,
      onEpoch: (e) => {
        this.epoch = { t0: e.t0, h0: e.h0, label: e.label, world: id };
        ctx.storage.put('epoch', this.epoch);
      },
      onReport: ({ count, hold, label: l, release }) => {
        if (this.room !== room && this.room !== null) return;
        const body = JSON.stringify({ world: id, count, hold, label: l, release });
        // In order, one at a time, so a join and a leave are never seen the wrong way round.
        this.reports = this.reports
          .then(() => matchmaker(this.env).fetch('https://mm/report', { method: 'POST', body }))
          .catch(() => {});
        ctx.waitUntil(this.reports);
      },
      onEnd: () => {
        if (this.room !== room) return;
        // The timer stops at its next tick, not here: in the Workers runtime a close frame sent in
        // the same turn as the object's last timer is cleared isn't flushed until it hibernates.
        this.room = null;
        this.epoch = null;
        this.conns.clear();
        ctx.storage.deleteAll();
      },
    });
    this.room = room;
    return room;
  }

  _sock(ws) {
    return {
      send: (t) => {
        try {
          ws.send(t);
        } catch (e) {
          /* closing */
        }
      },
      close: (code, why) => closeNow(ws, code, why),
      attach: (info) => ws.serializeAttachment(info),
    };
  }

  _start() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      const room = this.room;
      if (!room) return this._stop();
      room.tick();
      if (this.room === room && !room.alive) this._stop();
    }, TICK_MS);
  }

  _stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const id = request.headers.get('x-vh-world') || '';
    if (url.pathname === '/admin/restart') {
      if (this.test && this.room) this.room.restart();
      return text('restarted\n');
    }
    if (url.pathname !== '/play' || !WORLD_RE.test(id)) return text('Not found\n', 404);
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    const room = this._room(id, request.headers.get('x-vh-label') || 'Vicehaven');
    this.conns.set(server, room.open(this._sock(server)));
    this._start();
    return new Response(null, { status: 101, webSocket: client });
  }

  _conn(ws) {
    let conn = this.conns.get(ws);
    if (!conn && this.room) {
      conn = this.room.adopt(this._sock(ws), ws.deserializeAttachment());
      this.conns.set(ws, conn);
      this._start();
    }
    return conn;
  }

  async webSocketMessage(ws, message) {
    const conn = this._conn(ws);
    if (!conn) return closeNow(ws, 4005, 'The server restarted.');
    this.room.message(conn, typeof message === 'string' ? message : null);
  }

  async webSocketClose(ws, code) {
    const conn = this.conns.get(ws);
    this.conns.delete(ws);
    if (conn && this.room) this.room.closed(conn, code);
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code);
    } catch (e) {
      /* already closed */
    }
  }

  async webSocketError(ws) {
    const conn = this.conns.get(ws);
    this.conns.delete(ws);
    if (conn && this.room) this.room.closed(conn, 1006);
  }
}
