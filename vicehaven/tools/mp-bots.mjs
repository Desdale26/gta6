#!/usr/bin/env node
/*
 * mp-bots.mjs — protocol bots for VICEHAVEN Online (MP_DESIGN.md §10.2): plain Node WebSocket
 * clients that join a world like a game would and move along a scripted route, so a test (or a
 * person) can fill a world to 8 without opening 8 browsers. No browser, no game code.
 *
 *   node tools/mp-bots.mjs --server ws://127.0.0.1:8787 --n 6
 *     --route circle|road|park   circle: laps of a 40 m circle (aircraft: 300 m, 120 m up)
 *                                road:   back and forth along a 300 m straight line (east-west)
 *                                park:   a slow wander on foot (vehicles: as circle)
 *     --at x,z                   the route's centre or start in metres (default Civic Plaza, -18,42)
 *     --y metres                 ground height there (default 0.1; aircraft fly 120 m above it)
 *     --kinds car,bike,bus,plane,heli,tank   each bot drives the next kind in this list; 'foot'
 *                                walks; default: foot (bots 1, 3, 5 …) and car (bots 2, 4, 6 …)
 *     --chat                     a line of chat every ~20 s each (some with disguised swears, to
 *                                see them starred)
 *     --fire                     on foot, a pistol shot (`sh`) every 2 s at the ground ahead
 *     --seconds 120              how long to run (0: until Ctrl+C)
 *     --name Bot                 names are "Bot 1", "Bot 2" … (the server dedupes them)
 *     --quiet                    only the summary at the end
 *
 * Every second it prints what the bots received and sent (messages and bytes a second, the
 * average per bot and the busiest bot), so the message budget (decision 8) can be read off; at the
 * end, a summary with the same figures and anything the server said (S lines, kicks).
 *
 * Needs the server's packages: `cd vicehaven/server && npm install` (ws is loaded from there).
 */

import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SERVER = path.join(HERE, '..', 'server');
let WebSocket;
try {
  WebSocket = createRequire(path.join(SERVER, 'package.json'))('ws');
} catch (e) {
  console.error('mp-bots needs the server packages: cd vicehaven/server && npm install');
  process.exit(2);
}
const { PROTOCOL, TICK_MS, clockHours } = await import(new URL('../server/protocol.mjs', import.meta.url));

// ---------------------------------------------------------------------------------------------
// Options.

const argv = process.argv.slice(2);
function opt(name, def) {
  const i = argv.indexOf('--' + name);
  if (i < 0) return def;
  const v = argv[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
}
const SERVER_URL = String(opt('server', 'ws://127.0.0.1:8787')).replace(/\/+$/, '').replace(/\/play$/, '');
const N = Math.max(1, Math.min(64, Number(opt('n', 6)) | 0));
const ROUTE = String(opt('route', 'circle'));
const AT = String(opt('at', '-18.4,41.6')).split(',').map(Number);
const Y0 = Number(opt('y', 0.1));
const KINDS = opt('kinds', null) ? String(opt('kinds')).split(',') : null;
const CHAT = !!opt('chat', false);
const FIRE = !!opt('fire', false);
const SECONDS = Number(opt('seconds', 120));
const NAME = String(opt('name', 'Bot'));
const QUIET = !!opt('quiet', false);
if (!['circle', 'road', 'park'].includes(ROUTE) || AT.length !== 2 || AT.some((n) => !Number.isFinite(n))) {
  console.error('usage: node tools/mp-bots.mjs --server ws://host:port --n 6 [--route circle|road|park] [--at x,z] [--kinds car,bike,…] [--chat] [--fire] [--seconds 120]');
  process.exit(2);
}

// What each kind of vehicle is (CarModels / aircraft / bikes / fleet / tank ids), and how it moves.
const KIND = {
  foot: { type: null, speed: 4.2 },
  car: { type: 'halcyon', speed: 16, colors: [0xc0392b, 0x2c7bb6, 0xf2f2ee, 0x1f1f1f] },
  bike: { type: 'kestrel', speed: 18, colors: [0x2a6a3a, 0xf2c500, 0xd8262e] },
  bus: { type: 'bus', speed: 10, colors: [0xf2c500] },
  plane: { type: 'skylark', speed: 45, air: true, colors: [0xd8262e, 0x1d4fb8] },
  heli: { type: 'sparrow', speed: 30, air: true, colors: [0xf2f2ee, 0xd8262e] },
  tank: { type: 'bastion', speed: 9, colors: [0x5a6040] },
};
for (const k of KINDS || []) {
  if (!KIND[k]) {
    console.error(`unknown kind "${k}" (foot, ${Object.keys(KIND).filter((x) => x !== 'foot').join(', ')})`);
    process.exit(2);
  }
}

const LOOKS = [
  [0xe0b08a, 0x2a1d14, 0x2c7bb6, 0xf4f1ea, 0x2e3f5c, 0x202020, 1],
  [0x8d5a3b, 0x111111, 0xd8262e, 0xffffff, 0x333333, 0xf2f2ee, 0],
  [0xf1c9a5, 0xc8a050, 0x2a6a3a, 0xe8e0c8, 0x4a3a2a, 0x6b3b1b, 2],
  [0x5c3a24, 0x1a1a1a, 0xf2c500, 0x202020, 0x1d4fb8, 0xffffff, 5],
];
const CHAT_LINES = [
  'anyone want to race to the pier?',
  'nice car',
  'sh.1.t, missed the turn',
  'meet at the funfair',
  'that was b0ll0ckssss',
  'brb',
  'who is in the tank',
];

const cm = (m) => Math.round(m * 100);
const dm = (m) => Math.round(m * 10);
const mrad = (a) => {
  let x = a % (2 * Math.PI);
  if (x > Math.PI) x -= 2 * Math.PI;
  if (x < -Math.PI) x += 2 * Math.PI;
  return Math.round(x * 1000);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------------------------
// One bot.

class Bot {
  constructor(i) {
    this.i = i;
    this.kind = KINDS ? KINDS[i % KINDS.length] : i % 2 ? 'car' : 'foot';
    this.spec = KIND[this.kind];
    this.look = LOOKS[i % LOOKS.length];
    this.name = `${NAME} ${i + 1}`;
    this.phase = (i / N) * Math.PI * 2; // spread round the route
    this.rx = { msgs: 0, bytes: 0 };
    this.tx = { msgs: 0, bytes: 0 };
    this.said = [];
    this.kicks = [];
    this.others = new Set();
    this.seq = 0;
    this.tries = 0;
    this.offset = 0;
    this.nid = 0;
    this.dAcked = false;
    this.nextChat = Date.now() + 3000 + Math.random() * 15000;
    this.nextFire = Date.now() + 1000 + i * 150;
    this.nextKeep = 0;
    this.t = 0;
    this.horn = 0;
    this.closedForGood = false;
  }

  connect(world) {
    return new Promise((resolve) => {
      const q = world ? '?world=' + encodeURIComponent(world) : '';
      const ws = new WebSocket(SERVER_URL + '/play' + q, { origin: 'null', perMessageDeflate: false });
      this.ws = ws;
      ws.on('open', () => {
        this.send({ t: 'hello', v: PROTOCOL, name: this.name, look: this.look, build: 'bots', ...(this.rejoin ? { rejoin: this.rejoin } : {}) });
      });
      ws.on('message', (data) => {
        this.rx.msgs++;
        this.rx.bytes += data.length;
        let m;
        try {
          m = JSON.parse(data.toString());
        } catch (e) {
          return;
        }
        this.onMessage(m, resolve);
      });
      ws.on('close', (code) => {
        if (this.timer) clearInterval(this.timer);
        this.timer = null;
        if (stopping || this.closedForGood) return resolve(false);
        // The world filled up while we were on our way: ask again (the client does this 3 times).
        if (code === 4003 && this.tries++ < 3) return setTimeout(() => this.connect().then(resolve), 500);
        if (!QUIET) console.log(`${this.name}: closed ${code}`);
        this.closedForGood = true;
        resolve(false);
      });
      ws.on('error', () => {});
    });
  }

  send(obj) {
    if (!this.ws || this.ws.readyState !== 1) return;
    const text = JSON.stringify(obj);
    this.tx.msgs++;
    this.tx.bytes += Buffer.byteLength(text);
    this.ws.send(text);
  }

  onMessage(m, resolve) {
    if (m.t === 'welcome') {
      this.id = m.id;
      this.shown = m.name;
      this.world = m.world;
      this.label = m.label;
      this.rejoin = m.rejoin;
      this.offset = m.now - Date.now();
      this.clock = m.clock;
      for (const p of m.players || []) this.others.add(p[0]);
      if (this.spec.type) this.nid = this.id * 65536 + 1;
      this.start = Date.now();
      this.timer = setInterval(() => this.tick(), TICK_MS);
      resolve(true);
      return;
    }
    if (m.t === 'kick') {
      this.kicks.push(`${m.code} ${m.why}`);
      return;
    }
    if (m.t !== 's') return;
    if (Array.isArray(m.da) && m.da.includes(this.nid)) this.dAcked = true;
    for (const e of m.ev || []) {
      if (e[0] === 'J') this.others.add(e[1]);
      else if (e[0] === 'L') this.others.delete(e[1]);
      else if (e[0] === 'S') this.said.push(e[1]);
      else if (e[0] === 'c' && e[1] === this.id && CHAT && !QUIET) console.log(`${this.name} said (as the server relayed it): ${e[2]}`);
    }
  }

  /** Where the route puts us at time t (seconds): { x, y, z, yaw, speed }. */
  where(t) {
    const s = this.spec;
    const air = !!s.air;
    const y = Y0 + (air ? 120 : 0);
    if (this.kind === 'foot' && ROUTE === 'park') {
      // A slow wander: two slow circles added together, about 25 m across.
      const a = t * 0.11 + this.phase;
      const b = t * 0.23 + this.phase * 2;
      const x = AT[0] + Math.cos(a) * 9 + Math.cos(b) * 4;
      const z = AT[1] + Math.sin(a) * 9 + Math.sin(b) * 4;
      const dx = -Math.sin(a) * 9 * 0.11 - Math.sin(b) * 4 * 0.23;
      const dz = Math.cos(a) * 9 * 0.11 + Math.cos(b) * 4 * 0.23;
      return { x, y, z, yaw: Math.atan2(dx, dz), vx: dx, vz: dz };
    }
    if (ROUTE === 'road' && !air) {
      // Back and forth along x over 300 m; each bot in its own lane 3.5 m apart.
      const len = 300;
      const d = (t * s.speed + (this.phase / (2 * Math.PI)) * len * 2) % (len * 2);
      const fwd = d < len;
      const x = AT[0] + (fwd ? d : len * 2 - d) - len / 2;
      const z = AT[1] + ((this.i % 4) - 1.5) * 3.5;
      const v = fwd ? s.speed : -s.speed;
      return { x, y, z, yaw: fwd ? Math.PI / 2 : -Math.PI / 2, vx: v, vz: 0 };
    }
    const r = air ? 300 : this.kind === 'foot' ? 12 : 40;
    const w = s.speed / r;
    const a = t * w + this.phase;
    const x = AT[0] + Math.cos(a) * r;
    const z = AT[1] + Math.sin(a) * r;
    const vx = -Math.sin(a) * s.speed;
    const vz = Math.cos(a) * s.speed;
    return { x, y, z, yaw: Math.atan2(vx, vz), vx, vz };
  }

  tick() {
    const now = Date.now();
    const t = (now - this.start) / 1000;
    const w = this.where(t);
    const at = now + this.offset;
    const driving = !!this.spec.type;
    const msg = { t: 'u', n: ++this.seq, at };
    // P: x y z heading vx vz vy mode flags pitch aimYaw weapon health armour vnid tp extra heat
    msg.p = [cm(w.x), cm(w.y), cm(w.z), mrad(w.yaw), dm(w.vx), dm(w.vz), 0, driving ? 5 : 0, 0, -150, mrad(w.yaw),
      driving ? 'fists' : 'pistol', 100, 0, driving ? this.nid : 0, 0, 0, 0];
    if (driving) {
      const k = this.kind;
      const turn = ROUTE === 'road' ? 0 : 0.25;
      let fl = 512; // grounded
      if (this.spec.air) fl = 1024 | 2048; // flying, gear down (a low pass)
      const hours = this.clock ? clockHours(this.clock, at) : 12;
      if (hours > 19 || hours < 6.5 || k === 'bus') fl |= 1; // headlights
      if (now < this.horn) fl |= 4;
      else if (Math.random() < 0.004) this.horn = now + 600;
      const V = [this.nid, cm(w.x), cm(w.y), cm(w.z), mrad(w.yaw), 0, this.spec.air ? -120 : 0,
        dm(w.vx), dm(w.vz), 0, mrad(turn), 70, fl, 100];
      if (k === 'bike') V.push(-180, 0, 0, 0);
      else if (k === 'tank') V.push(mrad(t * 0.3), 50);
      else if (k === 'plane') V.push(80, 20);
      else if (k === 'heli') V.push(100);
      msg.v = V;
      if (!this.dAcked) {
        const colors = this.spec.colors;
        msg.d = { [this.nid]: [this.nid, this.spec.type, colors[this.i % colors.length], 1000 + this.i * 7919, 0, 0, 0] };
      }
    } else {
      msg.v = 0;
    }
    const ev = [];
    if (CHAT && now >= this.nextChat) {
      this.nextChat = now + 15000 + Math.random() * 10000;
      ev.push(['c', CHAT_LINES[(this.i + this.seq) % CHAT_LINES.length]]);
    }
    if (FIRE && !driving && now >= this.nextFire) {
      this.nextFire = now + 2000;
      msg.p[8] |= 4 | 8; // aiming, fired this tick
      const hx = w.x + Math.sin(w.yaw) * 12;
      const hz = w.z + Math.cos(w.yaw) * 12;
      ev.push(['sh', 'pistol', cm(w.x), cm(w.y + 1.4), cm(w.z), cm(hx), cm(w.y), cm(hz), 'ground']);
    }
    if (ev.length) msg.ev = ev;
    if (now >= this.nextKeep) {
      this.nextKeep = now + 2000;
      msg.k = now;
    }
    this.send(msg);
  }

  close() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    try {
      this.ws.close(1000);
    } catch (e) {
      /* closed */
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Run them.

let stopping = false;
const bots = [];
for (let i = 0; i < N; i++) bots.push(new Bot(i));

console.log(`mp-bots: ${N} bot${N === 1 ? '' : 's'} → ${SERVER_URL}/play, route ${ROUTE} at ${AT.join(',')}, ` +
  `kinds ${bots.map((b) => b.kind).join(',')}${CHAT ? ', chat' : ''}${FIRE ? ', fire' : ''}, ${SECONDS ? SECONDS + ' s' : 'until Ctrl+C'}`);

for (const b of bots) {
  const ok = await b.connect();
  if (ok && !QUIET) console.log(`${b.name}: in ${b.world} ("${b.label}") as id ${b.id} "${b.shown}", ${b.kind}${b.nid ? ' nid ' + b.nid : ''}`);
  if (!ok && !QUIET) console.log(`${b.name}: could not join${b.kicks.length ? ' (' + b.kicks.join('; ') + ')' : ''}`);
  await sleep(150); // a person's worth of gap, so names and ids come out in order
}

const t0 = Date.now();
let last = { at: t0, rx: [], tx: [] };
const snap = () => ({ at: Date.now(), rx: bots.map((b) => ({ ...b.rx })), tx: bots.map((b) => ({ ...b.tx })) });
last = snap();
const totals0 = last;

function rates(a, b) {
  const s = Math.max(0.001, (b.at - a.at) / 1000);
  const per = (key) => bots.map((_, i) => ({ msgs: (b[key][i].msgs - a[key][i].msgs) / s, bytes: (b[key][i].bytes - a[key][i].bytes) / s }));
  const sum = (list) => list.reduce((acc, x) => ({ msgs: acc.msgs + x.msgs, bytes: acc.bytes + x.bytes }), { msgs: 0, bytes: 0 });
  const live = bots.filter((x) => x.timer).length || 1;
  const rx = per('rx');
  const tx = per('tx');
  const maxBy = (list) => list.reduce((m, x) => (x.bytes > m.bytes ? x : m), { msgs: 0, bytes: 0 });
  return { live, rx, tx, rxSum: sum(rx), txSum: sum(tx), rxMax: maxBy(rx), txMax: maxBy(tx) };
}
const kb = (n) => (n / 1024).toFixed(2) + ' KB';

const reporter = setInterval(() => {
  const now = snap();
  const r = rates(last, now);
  last = now;
  if (QUIET) return;
  const sec = Math.round((now.at - t0) / 1000);
  console.log(`[${String(sec).padStart(4)} s] ${r.live} in · per bot down ${(r.rxSum.msgs / r.live).toFixed(1)} msg/s ${kb(r.rxSum.bytes / r.live)}/s` +
    ` (busiest ${r.rxMax.msgs.toFixed(1)} msg/s ${kb(r.rxMax.bytes)}/s) · up ${(r.txSum.msgs / r.live).toFixed(1)} msg/s ${kb(r.txSum.bytes / r.live)}/s` +
    ` · server in ${r.txSum.msgs.toFixed(0)} msg/s`);
}, 1000);

async function finish() {
  if (stopping) return;
  stopping = true;
  clearInterval(reporter);
  const end = snap();
  const r = rates(totals0, end);
  for (const b of bots) b.close();
  await sleep(300);
  const secs = ((end.at - t0) / 1000).toFixed(0);
  console.log(`\nmp-bots summary over ${secs} s, ${r.live} bot${r.live === 1 ? '' : 's'} in at the end:`);
  console.log(`  down per bot: ${(r.rxSum.msgs / N).toFixed(1)} msg/s, ${kb(r.rxSum.bytes / N)}/s (busiest ${r.rxMax.msgs.toFixed(1)} msg/s, ${kb(r.rxMax.bytes)}/s)`);
  console.log(`  up per bot:   ${(r.txSum.msgs / N).toFixed(1)} msg/s, ${kb(r.txSum.bytes / N)}/s`);
  console.log(`  the server received ${r.txSum.msgs.toFixed(1)} msg/s in all (Cloudflare bills received messages at 20 to 1 request: ` +
    `${((r.txSum.msgs * 3600) / 20).toFixed(0)} requests an hour)`);
  const worlds = [...new Set(bots.filter((b) => b.world).map((b) => b.world))];
  console.log(`  worlds: ${worlds.join(', ') || 'none'}; ids ${bots.map((b) => b.id || '-').join(',')}`);
  const said = [...new Set(bots.flatMap((b) => b.said))];
  if (said.length) console.log(`  the server said: ${said.join(' | ')}`);
  const kicks = bots.flatMap((b) => b.kicks.map((k) => `${b.name}: ${k}`));
  if (kicks.length) console.log(`  kicks: ${kicks.join(' | ')}`);
  process.exit(0);
}
process.on('SIGINT', finish);
process.on('SIGTERM', finish);
if (SECONDS > 0) setTimeout(finish, SECONDS * 1000);
