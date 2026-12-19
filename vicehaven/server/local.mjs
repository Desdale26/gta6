#!/usr/bin/env node
/*
 * local.mjs — VICEHAVEN Online on plain Node: for the tests, and for playing on a home network.
 *
 *   cd vicehaven/server && npm install && node local.mjs
 *   PORT=9000 node local.mjs        another port (default 8787)
 *   HOST=127.0.0.1 node local.mjs   this machine only (default: every network interface)
 *   TEST=1 node local.mjs           allow the test-only admin messages (never on a real server)
 *   DEBUG=1 node local.mjs          say why records and events are dropped (no personal data)
 *
 * The same routes as the Cloudflare Worker: GET / says it is running and how many are online;
 * GET /play (a WebSocket) joins a world, /play?world=w-3 asks for that world (a reconnect).
 * One Matchmaker and the WorldRooms live in memory; one 100 ms timer ticks every room. It logs
 * counts only ("world w-2: 3 players"), never addresses, and writes no files.
 */

import http from 'node:http';
import { WebSocketServer } from 'ws';
import { WorldRoom } from './room.mjs';
import { Matchmaker, statusLine } from './matchmaker.mjs';
import { TICK_MS, CLOSE, LINES } from './protocol.mjs';

const PORT = Number(process.env.PORT) || 8787;
const HOST = process.env.HOST || '0.0.0.0';
const TEST = process.env.TEST === '1';
const DEBUG = process.env.DEBUG === '1';
const QUIET = process.env.QUIET === '1';

const log = (line) => {
  if (!QUIET) console.log(line);
};

let mm = new Matchmaker();
const rooms = new Map(); // world id → WorldRoom
const sockets = new Set();

function roomFor(world, label) {
  let room = rooms.get(world);
  if (room) return room;
  room = new WorldRoom({
    id: world,
    label,
    test: TEST,
    debug: DEBUG ? log : null,
    onReport: ({ count, hold, release }) => {
      if (rooms.get(world) !== room) return;
      const was = mm.state.worlds[world];
      const same = was && was.count === count && was.hold === hold;
      mm.report(world, count, hold, label, release);
      if (!same) log(`world ${world}: ${count} player${count === 1 ? '' : 's'}` + (hold ? ` (waiting for ${hold} to come back)` : ''));
    },
    onEnd: () => {
      if (rooms.get(world) === room) rooms.delete(world);
      log(`world ${world}: ended`);
    },
    onAdmin: (op) => {
      if (op !== 'restart') return false;
      restartAll();
      return true;
    },
  });
  rooms.set(world, room);
  return room;
}

/** A server restart, as the tests see it: every socket closed with 4005, every world forgotten. */
function restartAll() {
  const all = [...rooms.values()];
  rooms.clear();
  for (const room of all) room.restart();
  mm = new Matchmaker({ state: { next: mm.state.next, worlds: {} } });
  log('restarted: every world closed');
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'GET' && url.pathname === '/') {
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
    res.end(statusLine(mm.status()));
    return;
  }
  if (TEST && url.pathname === '/admin/reset') {
    restartAll();
    res.writeHead(200, { 'content-type': 'text/plain' });
    res.end('reset\n');
    return;
  }
  if (TEST && url.pathname === '/admin/stale') {
    // The matchmaker believes this world is empty (as if its reports were late), so the next
    // player is sent there and the world itself must turn them away (4003).
    const w = mm.state.worlds[url.searchParams.get('world')];
    if (w) {
      w.count = 0;
      mm.reserved.delete(url.searchParams.get('world'));
    }
    res.writeHead(w ? 200 : 404, { 'content-type': 'text/plain' });
    res.end(w ? 'stale\n' : 'no such world\n');
    return;
  }
  if (url.pathname === '/play') {
    res.writeHead(426, { 'content-type': 'text/plain' });
    res.end('This address takes a WebSocket (the game connects here).\n');
    return;
  }
  res.writeHead(404, { 'content-type': 'text/plain' });
  res.end('Not found\n');
});

// Pages opened as a file send Origin "null": every origin is accepted (nothing here is secret).
const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024, perMessageDeflate: false });

server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname !== '/play') {
    socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
    return;
  }
  const hint = url.searchParams.get('world');
  wss.handleUpgrade(req, socket, head, (ws) => {
    const { world, label } = mm.assign(hint);
    const room = roomFor(world, label);
    sockets.add(ws);
    const sock = {
      send: (text) => {
        if (ws.readyState === 1) ws.send(text);
      },
      close: (code, why) => ws.close(code, why),
      terminate: () => ws.terminate(),
    };
    const conn = room.open(sock);
    ws.on('message', (data, isBinary) => room.message(conn, isBinary ? null : data.toString('utf8')));
    ws.on('close', (code) => {
      sockets.delete(ws);
      room.closed(conn, code);
    });
    ws.on('error', () => {});
  });
});

const timer = setInterval(() => {
  for (const room of rooms.values()) room.tick();
}, TICK_MS);

function shutdown() {
  clearInterval(timer);
  for (const ws of sockets) {
    try {
      ws.send(JSON.stringify({ t: 'kick', code: CLOSE.GOING_AWAY, why: LINES.restart }));
      ws.close(CLOSE.GOING_AWAY, LINES.restart);
    } catch (e) {
      /* gone */
    }
  }
  server.close();
  setTimeout(() => process.exit(0), 300).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(PORT, HOST, () => {
  const where = HOST === '0.0.0.0' ? 'every network interface' : HOST;
  log(`VICEHAVEN Online (local) on port ${PORT}, ${where}: ws://<this machine>:${PORT}/play` + (TEST ? ' [TEST admin on]' : ''));
});
