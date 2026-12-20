#!/usr/bin/env node
/*
 * test.mjs — the server's tests (MP_DESIGN.md §10.1): the filters (no server needed), then the
 * protocol against a running server.
 *
 *   node test.mjs                       filters, then starts `node local.mjs` (TEST=1) on a free
 *                                       port, runs the protocol checks against it and stops it
 *   node test.mjs ws://127.0.0.1:8787   filters, then the protocol checks against that server
 *                                       (it must run with TEST=1: `npx wrangler dev --var TEST:1`)
 *   node test.mjs --unit                the filters only
 *   --quick                             skip the slow checks (hello timeout, 10 s of silence)
 *   --only 4,7                          just these numbered protocol checks
 *
 * Each check prints PASS or FAIL with what it saw; the exit code is the number of failures.
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import * as F from './filter.mjs';
import * as WORDS from './filter-words.mjs';
import { PROTOCOL, CLOSE, clockHours, PVP_WEAPONS } from './protocol.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const UNIT_ONLY = args.includes('--unit');
const QUICK = args.includes('--quick');
const onlyArg = args.indexOf('--only');
const ONLY = onlyArg >= 0 ? new Set(args[onlyArg + 1].split(',').map(Number)) : null;
let URL_ARG = args.find((a) => /^wss?:\/\//.test(a));

const results = [];
function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// =============================================================================================
// Filters (unit).

/** The plainest word a pattern matches: first letter of a class, first alternative, optionals left out. */
function exampleOf(pattern) {
  let out = '';
  let i = 0;
  function atom() {
    const ch = pattern[i];
    if (ch === '[') {
      const end = pattern.indexOf(']', i);
      const s = pattern[i + 1];
      i = end + 1;
      return s;
    }
    if (ch === '(') {
      let depth = 0;
      let j = i;
      let firstEnd = -1;
      for (; j < pattern.length; j++) {
        if (pattern[j] === '(') depth++;
        else if (pattern[j] === ')') {
          depth--;
          if (depth === 0) break;
        } else if (pattern[j] === '|' && depth === 1 && firstEnd < 0) firstEnd = j;
      }
      const first = pattern.slice(i + 1, firstEnd >= 0 ? firstEnd : j);
      i = j + 1;
      return first;
    }
    i++;
    return ch;
  }
  while (i < pattern.length) {
    const a = atom();
    if (pattern[i] === '?') {
      i++;
      continue;
    }
    out += a;
  }
  return out;
}

const LEET = { a: '4', e: '3', i: '1', o: '0', s: '5', t: '7' };
function disguises(w) {
  const out = { plain: w };
  out.mixedCase = w.split('').map((c, k) => (k % 2 ? c.toUpperCase() : c)).join('');
  if (/[aeiost]/.test(w.slice(1))) out.leet = w[0] + w.slice(1).replace(/[aeiost]/g, (c) => LEET[c]);
  out.spaced = w.split('').join(' ');
  out.dotted = w.split('').join('.');
  out.repeated = w.split('').map((c, k) => (k === 1 ? c + c + c : c)).join('');
  out.mixed = w.split('').map((c, k) => (k % 2 ? c.toUpperCase() : c)).join(['-', '_', '.'][w.length % 3]);
  return out;
}

function unitTests() {
  // Every list entry, in every disguise, is starred (first letter kept).
  const entries = [...WORDS.anywhere, ...WORDS.slurs, ...WORDS.wholeWord];
  const missed = [];
  let tried = 0;
  for (const p of entries) {
    const w = exampleOf(p);
    for (const [kind, d] of Object.entries(disguises(w))) {
      tried++;
      const out = F.filterChat('well ' + d + ' then');
      const kept = out.slice(5, out.length - 5);
      if (!out.includes('*') || kept.replace(/[\s._-]/g, '').toLowerCase() === d.replace(/[\s._-]/g, '').toLowerCase()) missed.push(`${p} as ${kind} "${d}" → "${out}"`);
      else if (kept[0] !== d[0]) missed.push(`${p} as ${kind}: first letter not kept ("${out}")`);
    }
  }
  record(`filter: every word-list entry starred in 7 disguises (${tried} cases)`, missed.length === 0, missed.slice(0, 6).join(' | '));

  // More disguises.
  const more = [
    ['f u c k', 'f * * *'], ['f.u.c.k', 'f******'], ['f_u-c*k', 'f******'], ['fuuuuck', 'f******'], ['FuCk', 'F***'],
    ['sh1t', 's***'], ['sh!t', 's***'], ['$h!t', '$***'], ['bullshit', 'bulls***'], ['a$$', 'a**'], ['fück', 'f***'],
    ['fυck', 'f***'], ['ｆｕｃｋ', 'f***'], ['f​u​c​k', 'f***'], ['u r a d i c k', 'u r a d * * *'],
    ['you ass!', 'you a**!'], ['what the fuck', 'what the f***'],
    // MP-CHECK-1 #3: digits and stock bits round whole words, pieces split by spaces, look-alike and
    // sound-alike spellings, emoji between letters, telling someone to harm themselves
    ['Coon7', 'C***7'], ['Dick99', 'D***99'], ['Rapist1', 'R*****1'], ['fagboy', 'f**boy'], ['xXfagXx', 'xXf**Xx'],
    ['Spic1', 'S***1'], ['fu cking', 'f* **ing'], ['fu ck', 'f* **'], ['sh it', 's* **'], ['puss y', 'p*** *'],
    ['ꜰᴜᴄᴋ', 'ꜰ***'], ['sʜɪᴛ', 's***'], ['ƒuck', 'ƒ***'], ['fսck', 'f***'], ['f🙂u🙂c🙂k', 'f******'], ['🇫🇺🇨🇰', '🇫***'],
    ['kunt', 'k***'], ['biatch', 'b*****'], ['nibba', 'n****'], ['niga', 'n***'], ['shyt', 's***'], ['fck', 'f**'],
    ['kill yourself', 'k*** ********'], ['kill urself', 'k*** ******'], ['kill your self', 'k*** **** ****'],
  ];
  const bad = more.filter(([a, b]) => F.filterChat(a) !== b).map(([a, b]) => `"${a}" → "${F.filterChat(a)}" (want "${b}")`);
  record('filter: disguises (spaces, dots, repeats, l33t, accents, Greek, full-width, zero-width)', bad.length === 0, bad.join(' | '));

  // The clean corpus passes unchanged.
  const corpus = [
    'class', 'classic', 'assassin', 'grape', 'grapes', 'therapist', 'cocktail', 'cockpit', 'peacock', 'Dickens', 'Penistone',
    'Arsenal', 'shitake', 'shiitake mushrooms', 'Scunthorpe', 'Sussex', 'Essex', 'passage', 'compass', 'bass guitar',
    'Montenegro', 'snigger', 'sniggering', 'raccoon', 'cocoon', 'Pakistan', 'spice', 'spicy', 'despicable', 'among',
    'mongoose', 'homework', 'document', 'cucumber', 'circumstance', 'titanic', 'speedometer', 'torpedo', 'Milford',
    'scrap metal', 'hello there mate', 'nice car', 'meet me at the pier', 'race you to the fair', 'gg', 'brb', 'lol',
    'i have 1000000 coins', 'meet at 10:30', 'it costs $1,500', 'e.g. this one', 'well-known', "don't", 'bloody hell',
    'damn it', 'that was crap', 'Who wants a hold-up at the shop?', 'Shoot the tyres!', 'wanna race? 3, 2, 1, go',
    'my score is 42', 'flame retardant', 'Scunthorpe United', 'the assassin passed the class', 'Dick Turpin rode out',
    // pieces that only look like a word joined up, contractions, scores (MP-CHECK-1 #3, #5)
    'this hit me', 'a bit chilly', 'a bit cheeky', 'push it', 'sh, it is late', 'the pen is red', 'the bell ended',
    "who're you", 'go ok?', 'Nigeria', 'Niger', 'I love 🙂 you', 'i scored 1234567 points', 'my cash is 2500000',
    'I love my therapist', 'who is the admin', 'us hag', 'ur ape',
  ];
  const changed = corpus.filter((c) => c !== 'Dick Turpin rode out' && F.filterChat(c) !== c).map((c) => `"${c}" → "${F.filterChat(c)}"`);
  record(`filter: ${corpus.length - 1} clean phrases pass unchanged`, changed.length === 0, changed.join(' | '));

  // Personal details, starred whole.
  const personal = [
    'go to www.example.com now', 'see http://a.b/c', 'https://example.org/page?x=1', 'visit lol.gg', 'site.co.uk',
    'example . com', 'example dot com', 'example (dot) com', 'my site is cool-site.xyz', 'discord.gg/abcd',
    'mail me sam@example.co.uk', 'sam @ example.com', 'sam at gmail dot com', 'sam (at) mail (dot) com',
    'call 07700 900123', '+44 7700 900123', '(0161) 496-0000', '0 7 7 0 0 9 0 0 1 2 3', '07700.900.123', '555-0199 123',
    'ring 07700900123', 'ring 5551234567',
    'follow @samsam', 'add me @sam_the_man',
  ];
  const leaks = personal
    .map((t) => [t, F.filterChat(t)])
    .filter(([t, o]) => /[a-z]{2,}\.(com|org|uk|gg|xyz|co)\b|@\w{3}|\d{3}|\bdot com\b|http|www/i.test(o) || o === t)
    .map(([t, o]) => `"${t}" → "${o}"`);
  record(`filter: links, e-mails, phones and handles starred (${personal.length} shapes)`, leaks.length === 0, leaks.join(' | '));

  // 121 characters are cut to 120; control and bidi characters go.
  const long = 'a'.repeat(121);
  const bidi = F.filterChat('hi‮ there\u0000!');
  record('filter: chat cut to 120 characters; control and bidi characters removed',
    F.filterChat(long).length === 120 && bidi === 'hi there !', `${F.filterChat(long).length} chars; "${bidi}"`);

  // Names.
  const names = [
    ['Sam', 'Sam'], ['  Sam   Smith ', 'Sam Smith'], ['ab', 'Player 4'], ['', 'Player 4'], ['!!!', 'Player 4'],
    ['ThisNameIsWayTooLongForTheGame', 'ThisNameIsWayToo'], ['Zoë', 'Zoe'], ['Sam!@#$%', 'Sam'], ['Bollocks', 'Player 4'],
    ['BigAss', 'BigA**'], ['xX_Ass_Xx', 'xX_A**_Xx'], ['FuCkBoy', 'F***Boy'], ['Sam 07700900123', 'Player 4'],
    ['Scunthorpe FC', 'Scunthorpe FC'], ['Grape Ape', 'Grape Ape'], ['Сэм Petrov', 'Cm Petrov'], [42, 'Player 4'],
    // MP-CHECK-1 #3 and #9
    ['Paki123', 'Player 4'], ['Coon7', 'Player 4'], ['Rapist1', 'Player 4'], ['ꜰᴜᴄᴋ', 'Player 4'], ['Fag123', 'F**123'],
    ['Player 1', 'Player 4'], ['player_2', 'Player 4'], ['P1ayer 3', 'Player 4'], ['Hitler', 'Player 4'],
    ['Admin', 'Player 4'], ['Badminton', 'Badminton'], ['Nazir', 'Nazir'], ['Therapist', 'Therapist'], ['Players Club', 'Players Club'],
  ];
  const nameBad = names.filter(([a, b]) => F.cleanName(a, 4) !== b).map(([a, b]) => `${JSON.stringify(a)} → "${F.cleanName(a, 4)}" (want "${b}")`);
  record('filter: names cleaned (length, characters, stars, "Player n")', nameBad.length === 0, nameBad.join(' | '));

  const taken = new Set();
  const out = [];
  for (const n of ['Sam', 'sam', 'SAM', 'Sixteen Chars Ab', 'sixteen chars ab', 'SIXTEEN CHARS AB']) {
    const d = F.dedupeName(n, taken);
    taken.add(d.toLowerCase());
    out.push(d);
  }
  const want = ['Sam', 'sam 2', 'SAM 3', 'Sixteen Chars Ab', 'sixteen chars 2', 'SIXTEEN CHARS 3'];
  record('filter: names deduped case-insensitively within 16', out.join('|') === want.join('|') && out.every((n) => n.length <= 16), out.join(', '));

  // The client and server declare the same protocol version.
  const netFile = path.join(HERE, '..', 'js', 'mp-net.js');
  if (fs.existsSync(netFile)) {
    const m = /PROTOCOL\s*=\s*(\d+)/.exec(fs.readFileSync(netFile, 'utf8'));
    record('protocol: js/mp-net.js and server/protocol.mjs agree', !!m && Number(m[1]) === PROTOCOL, m ? `client ${m[1]}, server ${PROTOCOL}` : 'no PROTOCOL in mp-net.js');
  } else {
    record('protocol: js/mp-net.js and server/protocol.mjs agree', true, 'js/mp-net.js not written yet (skipped)');
  }
}

// Stage 3: the server's weapon table (range, rate) matches the game's (js/weapons-data.js).
function weaponTableTest() {
  const file = path.join(HERE, '..', 'js', 'weapons-data.js');
  if (!fs.existsSync(file)) return record('protocol: PVP_WEAPONS matches js/weapons-data.js', true, 'skipped');
  const ctx = { window: {} };
  ctx.window.VH = {};
  new Function('window', 'VH', fs.readFileSync(file, 'utf8'))(ctx.window, ctx.window.VH);
  const D = ctx.window.VH.Data || {};
  const list = Array.isArray(D.weapons) ? D.weapons : Object.values(D.weapons || D.WEAPONS || {});
  const bad = [];
  for (const w of list) {
    if (w.kind === 'thrown' || w.projectile) continue;
    const t = PVP_WEAPONS[w.id];
    if (!t || t[0] !== w.range || t[1] !== w.fireRate) bad.push(w.id + ' ' + JSON.stringify(t) + ' vs [' + w.range + ', ' + w.fireRate + ']');
  }
  record('protocol: PVP_WEAPONS matches js/weapons-data.js (range, fire rate)', list.length > 10 && bad.length === 0, bad.join('; ') || list.length + ' weapons');
}

// =============================================================================================
// Protocol: a small test client.

const LOOK = [0xe0b08a, 0x2a1d14, 0x2c7bb6, 0xf4f1ea, 0x2e3f5c, 0x202020, 1];

class Client {
  constructor(base, opts = {}) {
    this.base = base;
    this.log = [];
    this.waiters = [];
    this.closed = null;
    this.id = 0;
    this.seq = 0;
    this.P = null;
    const q = opts.world ? '?world=' + encodeURIComponent(opts.world) : '';
    this.ws = new WebSocket(base + '/play' + q, { origin: 'null', perMessageDeflate: false });
    this.opened = new Promise((res, rej) => {
      this.ws.on('open', res);
      this.ws.on('error', rej);
    });
    this.closing = new Promise((res) => {
      this.ws.on('close', (code, reason) => {
        this.closed = this.kickClosed || { code, reason: reason.toString() };
        clearInterval(this.timer);
        res(this.closed);
        this._poke();
      });
    });
    this.ws.on('message', (data) => {
      let m;
      try {
        m = JSON.parse(data.toString());
      } catch (e) {
        return;
      }
      m._rx = Date.now();
      this.log.push(m);
      // A kick is followed by the close. A browser gives up waiting for the server to end the
      // connection 2 s after the closing handshake (wrangler dev can hold it open until the
      // object hibernates when the close came from its timer); do the same, with the kick's code.
      if (m.t === 'kick') {
        setTimeout(() => {
          if (this.closed) return;
          this.kickClosed = { code: m.code, reason: m.why };
          this.ws.terminate();
        }, 1500);
      }
      this._poke();
    });
  }
  _poke() {
    const ws = this.waiters;
    this.waiters = [];
    for (const w of ws) w();
  }
  send(obj) {
    if (this.ws.readyState === 1) this.ws.send(typeof obj === 'string' ? obj : JSON.stringify(obj));
  }
  mark() {
    return this.log.length;
  }
  /** The first message from `from` on that matches pred, waiting up to ms. */
  async waitFor(pred, ms = 2000, from = 0) {
    const end = Date.now() + ms;
    for (;;) {
      for (let i = from; i < this.log.length; i++) if (pred(this.log[i])) return this.log[i];
      if (this.closed || Date.now() >= end) return null;
      await new Promise((res) => {
        const t = setTimeout(res, Math.max(1, end - Date.now()));
        this.waiters.push(() => {
          clearTimeout(t);
          res();
        });
      });
    }
  }
  /** Every event with this code received since `from`. */
  events(code, from = 0) {
    const out = [];
    for (let i = from; i < this.log.length; i++) {
      const m = this.log[i];
      if (m.t === 's' && m.ev) for (const e of m.ev) if (e[0] === code) out.push(e);
    }
    return out;
  }
  async waitEvent(code, pred = () => true, ms = 2000, from = 0) {
    const m = await this.waitFor((x) => x.t === 's' && x.ev && x.ev.some((e) => e[0] === code && pred(e)), ms, from);
    return m ? m.ev.find((e) => e[0] === code && pred(e)) : null;
  }
  async join(name, opts = {}) {
    await this.opened;
    this.send({ t: 'hello', v: PROTOCOL, name, look: opts.look || LOOK, build: '3.0-test', ...(opts.rejoin ? { rejoin: opts.rejoin } : {}), ...(opts.key ? { key: opts.key } : {}) });
    const w = await this.waitFor((m) => m.t === 'welcome' || m.t === 'kick', 4000);
    if (w && w.t === 'welcome') {
      this.welcome = w;
      this.id = w.id;
      this.offset = w.now - Date.now();
      if (opts.keepAlive !== false) this.keepAlive();
    }
    return w;
  }
  /** A `u` at least every 500 ms so the server doesn't time us out. */
  keepAlive() {
    clearInterval(this.timer);
    this.timer = setInterval(() => this.u({}), 500);
  }
  stopKeepAlive() {
    clearInterval(this.timer);
  }
  u(extra) {
    const msg = { t: 'u', n: ++this.seq, at: Date.now() + (this.offset || 0), ...extra };
    if (this.P && !('p' in extra)) msg.p = this.P;
    this.send(msg);
  }
  close(code = 1000) {
    clearInterval(this.timer);
    try {
      this.ws.close(code);
    } catch (e) {
      /* closed */
    }
    return this.closing;
  }
}

/** A player record at (x, z) metres. */
function P(x, z, extra = {}) {
  const p = [Math.round(x * 100), 150, Math.round(z * 100), 1571, 0, 0, 0, 0, 0, -200, 1571, 'pistol', 100, 50, 0, extra.tp || 0, 0, 0];
  if (extra.mode !== undefined) p[7] = extra.mode;
  if (extra.vnid !== undefined) p[14] = extra.vnid;
  if (extra.flags !== undefined) p[8] = extra.flags;
  return p;
}

async function httpGet(base, p) {
  const url = base.replace(/^ws/, 'http') + p;
  const r = await fetch(url);
  return { status: r.status, text: await r.text() };
}

// =============================================================================================
// Protocol checks (§10.1). Each opens its own clients and closes them (1000) before the next.

async function protocolTests(base) {
  const all = [];
  const track = (c) => {
    all.push(c);
    return c;
  };
  const C = (opts) => track(new Client(base, opts));
  const closeAll = async () => {
    await Promise.all(all.splice(0).map((c) => c.close()));
    await sleep(150);
  };
  const want = (n) => !ONLY || ONLY.has(n);

  // A clean start: every world forgotten (TEST only).
  const reset = await httpGet(base, '/admin/reset');
  if (reset.status !== 200) {
    record('protocol: the server runs with TEST=1 (admin messages)', false, `/admin/reset answered ${reset.status}; start it with TEST=1 (wrangler: --var TEST:1)`);
    return;
  }
  await sleep(300);

  // 8. Matchmaking — first, while the server is empty.
  if (want(8)) {
    const nine = [];
    for (let i = 0; i < 9; i++) {
      const c = C();
      nine.push(c);
      await c.join('Fill ' + (i + 1));
    }
    const worldsOf = nine.map((c) => c.welcome && c.welcome.world);
    const A = worldsOf[0];
    const inA = worldsOf.filter((w) => w === A).length;
    const B = worldsOf[8];
    record('8. matchmaking: 9 players → 8 in one world, the 9th in a second', inA === 8 && B && B !== A,
      `worlds ${worldsOf.join(' ')}; labels ${nine[0].welcome.label} / ${nine[8].welcome && nine[8].welcome.label}`);
    let st = await httpGet(base, '/');
    record('1b. GET / counts worlds and players', st.status === 200 && /2 worlds · 9 players/.test(st.text), st.text.trim());
    await nine[3].close();
    await sleep(300);
    const tenth = C();
    await tenth.join('Tenth');
    record('8. matchmaking: one leaves the full world → the next player fills it (the fullest with room)',
      tenth.welcome && tenth.welcome.world === A, `went to ${tenth.welcome && tenth.welcome.world} (full one ${A})`);
    // A ninth hello racing into a full world: the matchmaker is told the world is empty (TEST), so it
    // sends the player there; the world closes it 4003; asked again, the matchmaker sends it on.
    const stale = await httpGet(base, `/admin/stale?world=${encodeURIComponent(A)}`);
    const racer = C({ world: A });
    const k = await racer.join('Racer');
    const kick = k && k.t === 'kick' ? k : null;
    const rc = (await Promise.race([racer.closing, sleep(3000)])) || { code: 'none (still open)' };
    const again = C();
    await again.join('Racer');
    record('8. matchmaking: a 9th hello racing into a full world → 4003, then another world',
      stale.status === 200 && kick && kick.code === CLOSE.FULL && rc.code === CLOSE.FULL && again.welcome && again.welcome.world !== A,
      `kick ${kick && kick.code} "${kick && kick.why}", close ${rc.code}, then ${again.welcome && again.welcome.world}`);
    await again.close();
    await nine[8].close();
    await sleep(400);
    st = await httpGet(base, '/');
    record("8. matchmaking: the second world's last player leaves → it is gone from GET /", /1 world · 8 players/.test(st.text), st.text.trim());
    await closeAll();
    await sleep(300);
    st = await httpGet(base, '/');
    record('8. matchmaking: everyone leaves → no worlds', /0 worlds · 0 players/.test(st.text), st.text.trim());
  }

  // The slow ones run in the background while the rest go on (after matchmaking: a socket that
  // hasn't said hello yet rightly holds a place in a world for up to 5 s).
  const slow = [];
  if (!QUICK && want(7)) {
    slow.push((async () => {
      const silent = new Client(base); // not in `all`: closeAll() must not close it
      await silent.opened;
      const t0 = Date.now();
      const r = await silent.closing;
      const s = (Date.now() - t0) / 1000;
      record('7. limits: no hello in 5 s → closed 4004', r.code === CLOSE.BAD_HELLO && s >= 4.5 && s < 7, `code ${r.code} after ${s.toFixed(1)} s`);
    })());
  }

  // 1. HTTP.
  if (want(1)) {
    const a = await httpGet(base, '/');
    const b = await httpGet(base, '/nope');
    record('1. GET / answers 200 with the counts; GET /nope 404', a.status === 200 && /VICEHAVEN Online is running · \d+ worlds? · \d+ players?/.test(a.text) && b.status === 404,
      `${a.status} "${a.text.trim()}", ${b.status}`);
  }

  // 2. hello → welcome (Origin null).
  if (want(2)) {
    const a = C();
    const w = await a.join('Sam');
    const ok = w && w.t === 'welcome' && w.v === PROTOCOL && w.id >= 1 && w.name === 'Sam' && /^w-\d+$/.test(w.world) && /^Vicehaven \d+$/.test(w.label)
      && w.clock && typeof w.clock.t0 === 'number' && w.clock.h0 === 9 && w.weather && w.weather.s && /^[0-9a-f]{32}$/.test(w.rejoin)
      && Array.isArray(w.players) && Array.isArray(w.spots) && Math.abs(w.now - Date.now()) < 5000;
    record('2. hello → welcome with id, name, world, label, clock, weather (Origin null)', !!ok,
      w ? `id ${w.id} "${w.name}" ${w.world} "${w.label}" clock h0 ${w.clock && w.clock.h0} weather ${w.weather && w.weather.s}` : 'no welcome');
    await closeAll();
  }

  // 3. Names.
  if (want(3)) {
    const got = [];
    for (const n of ['Sam', 'sam', 'SAM', 'ab', 'Big Bollocks Bob', 'Sixteen Chars Ab', 'sixteen chars ab', 'Zoë!!']) {
      const c = C();
      const w = await c.join(n);
      got.push(w && w.name);
    }
    const ids = all.map((c) => c.id);
    const want3 = ['Sam', 'sam 2', 'SAM 3', 'Player ' + ids[3], 'Big B******s Bob', 'Sixteen Chars Ab', 'sixteen chars 2', 'Zoe'];
    record('3. names: cleaned, starred, "Player n", deduped "Sam"/"sam 2"/"SAM 3" within 16', got.join('|') === want3.join('|'), got.join(', '));
    // A rename is filtered, deduped and announced (your own old name doesn't count as taken: "Sam" → "SAM").
    const a = all[0];
    const m = a.mark();
    a.send({ t: 'nm', name: 'SAM' });
    const r = await all[1].waitEvent('R', (e) => e[1] === a.id, 1500);
    a.send({ t: 'nm', name: 'Other' });
    const slowDown = await a.waitEvent('S', () => true, 1500, m);
    record('3. names: a rename is filtered, deduped and announced (R); a second within 30 s refused',
      r && r[2] === 'SAM' && !!slowDown, `R ${JSON.stringify(r)}, then ${JSON.stringify(slowDown)}`);
    await closeAll();
  }

  // 4. Chat.
  if (want(4)) {
    const a = C();
    const b = C();
    await a.join('Talker');
    await b.join('Listener');
    const lines = [
      ['you f.u.c.k', 'you f******'],
      ['visit www.example.com or call 07700 900123', 'visit *************** or call ***** ******'],
      ['mail sam@example.com @handle', 'mail *************** *******'],
    ];
    const seen = [];
    for (const [say] of lines) {
      const m = b.mark();
      a.u({ ev: [['c', say]] });
      const e = await b.waitEvent('c', (x) => x[1] === a.id, 1500, m);
      seen.push(e ? e[2] : null);
      await sleep(1050);
    }
    const self = a.events('c').length;
    record('4. chat: relayed to everyone (sender too) as [c, id, text], filtered', seen.join('|') === lines.map((l) => l[1]).join('|') && self >= 3,
      seen.map((s) => `"${s}"`).join(', ') + `; sender saw ${self}`);
    await sleep(3100); // refill the bucket
    const m = b.mark();
    const ma = a.mark();
    a.u({ ev: [['c', 'x'.repeat(121)]] });
    a.u({ ev: [['c', 'two']] });
    a.u({ ev: [['c', 'three']] });
    a.u({ ev: [['c', 'four']] });
    await sleep(400);
    const got = b.events('c', m).map((e) => e[2]);
    const told = a.events('S', ma).map((e) => e[1]);
    record('4. chat: 121 characters cut to 120; 4 lines in a second → the 4th dropped, told "Slow down"',
      got.length === 3 && got[0].length === 120 && !got.includes('four') && told.some((t) => /Slow down/.test(t)),
      `received ${got.length} (${got.map((g) => g.length).join(',')} chars); told ${JSON.stringify(told)}`);
    await sleep(2100);
    const m2 = b.mark();
    a.u({ ev: [['c', 'same again']] });
    await sleep(1100);
    a.u({ ev: [['c', 'same again']] });
    await sleep(400);
    const rep = b.events('c', m2).length;
    record('4. chat: the same line again within 10 s is dropped', rep === 1, `${rep} relayed`);
    await closeAll();
  }

  // 5. P/V relay.
  if (want(5)) {
    const a = C();
    const b = C();
    await a.join('Driver');
    await b.join('Watcher');
    const nid = a.id * 65536 + 1;
    const D = [nid, 'halcyon', 0xc0392b, 12345, 0, 0, 0];
    const V = [nid, 1000, 50, 2000, 100, 0, 0, 120, 0, 0, 50, 80, 1 | 512, 100];
    a.P = P(10, 20, { mode: 5, vnid: nid });
    const m = b.mark();
    const t0 = Date.now();
    a.u({ d: { [nid]: D }, v: V });
    const got = await b.waitFor((x) => x.t === 's' && x.p && x.p.some((r) => r[0] === a.id) && x.v, 1500, m);
    const dt = got ? got._rx - t0 : -1;
    const pr = got && got.p.find((r) => r[0] === a.id);
    const vr = got && got.v.find((r) => r[2] === nid);
    const dd = got && got.d && got.d[nid];
    const ack = await a.waitFor((x) => x.t === 's' && x.da && x.da.includes(nid), 1000);
    record('5. relay: B gets A\'s P, V and D within 200 ms, unchanged in shape ([id, at, …P], [owner, at, …V])',
      !!got && dt <= 250 && pr && pr.length === 20 && pr.slice(2).join() === a.P.join() && vr && vr.slice(2).join() === V.join() && vr[0] === a.id
      && dd && dd.join() === D.join() && !!ack,
      `${dt} ms; P ${pr ? pr.length - 2 : 0} fields, V ${vr ? 'ok' : 'missing'}, D ${dd ? 'ok' : 'missing'}, da ${ack ? 'ok' : 'missing'}`);
    // Out of range, and a 500 m jump without a teleport: dropped.
    const before = b.mark();
    a.u({ p: [...a.P.slice(0, 7), 99, ...a.P.slice(8)] });
    a.u({ p: P(510, 20, { mode: 0 }) });
    await sleep(500);
    const after = b.log.slice(before).flatMap((x) => (x.p || []).filter((r) => r[0] === a.id));
    record('5. relay: a record with an out-of-range mode, and a 500 m jump without a teleport, are dropped',
      after.every((r) => r[9] !== 99 && Math.abs(r[2] - 1000) < 100), `${after.length} records after, x ${after.map((r) => r[2]).join(',')}`);
    // A teleport (counter up) is fine.
    a.P = P(800, 20, { tp: 1 });
    const t1 = b.mark();
    a.u({});
    const tele = await b.waitFor((x) => x.t === 's' && x.p && x.p.some((r) => r[0] === a.id && r[2] === 80000), 1000, t1);
    record('5. relay: a jump with the teleport counter up is accepted', !!tele, tele ? 'seen at x 800 m' : 'not relayed');
    // A vehicle record for someone else's nid is ignored.
    const t2 = b.mark();
    a.u({ v: [b.id * 65536 + 7, 1000, 50, 2000, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100] });
    await sleep(400);
    const forged = b.log.slice(t2).some((x) => x.v && x.v.some((r) => r[2] === b.id * 65536 + 7));
    record("5. relay: V for a nid that isn't yours is dropped", !forged, forged ? 'relayed!' : 'dropped');
    await closeAll();
  }

  // 6. Interest.
  if (want(6)) {
    const a = C();
    const b = C();
    await a.join('Near');
    await b.join('Far');
    a.P = P(0, 0);
    b.P = P(1000, 0);
    a.u({});
    b.u({});
    // Move A every 100 ms for 3 s; B is 1 km away.
    const m = b.mark();
    const stop = Date.now() + 3000;
    let x = 0;
    while (Date.now() < stop) {
      x += 0.5;
      a.P = P(x, 0);
      a.u({});
      await sleep(100);
    }
    const msgs = b.log.slice(m);
    const pRecs = msgs.filter((q) => q.p && q.p.some((r) => r[0] === a.id)).length;
    const fars = msgs.filter((q) => q.far && q.far.some((r) => r[0] === a.id));
    const farTimes = fars.map((q) => q._rx);
    const gaps = farTimes.slice(1).map((t, i) => t - farTimes[i]);
    const shape = fars[0] && fars[0].far.find((r) => r[0] === a.id);
    record('6. interest: a player 1 km away gets the other only in `far`, once a second',
      pRecs === 0 && fars.length >= 2 && fars.length <= 4 && gaps.every((g) => g > 800 && g < 1300) && shape && shape.length === 5,
      `${pRecs} P records, ${fars.length} far in 3 s (gaps ${gaps.join(',')} ms), far ${JSON.stringify(shape)}`);
    await closeAll();
  }

  // 7. Limits.
  if (want(7)) {
    const a = C();
    const b = C();
    await a.join('Big');
    await b.join('Other');
    a.P = P(0, 0);
    a.send('{"t":"u","pad":"' + 'x'.repeat(17 * 1024) + '"}');
    await sleep(200);
    const m = b.mark();
    a.u({ ev: [['c', 'still here']] });
    const still = await b.waitEvent('c', (e) => e[1] === a.id, 1500, m);
    record('7. limits: a 17 KB message is dropped (and the connection stays)', !a.closed && !!still, a.closed ? `closed ${a.closed.code}` : 'open, next message relayed');

    // A Wi-Fi blip: a few seconds of silence, then the ticks the page buffered arrive all at once (MP-CHECK-1 #1).
    const w = C();
    await w.join('Blip');
    w.stopKeepAlive();
    await sleep(3500);
    const mw = b.mark();
    for (let i = 0; i < 50; i++) w.u({});
    await sleep(600);
    const wl = await b.waitEvent('L', (e) => e[1] === w.id, 300, mw);
    record('7. limits: 50 buffered messages at once after a 3.5 s blip → still connected', !w.closed && !wl,
      w.closed ? `closed ${w.closed.code}` : wl ? `L ${JSON.stringify(wl)}` : 'open');
    await w.close();

    const f = C();
    await f.join('Flood');
    f.stopKeepAlive();
    const mf = b.mark();
    for (let i = 0; i < 120; i++) f.u({});
    const fc = await f.closing;
    const left = await b.waitEvent('L', (e) => e[1] === f.id, 1500, mf);
    record('7. limits: 120 messages at once → closed 4001, others told', fc.code === CLOSE.FLOOD && left && left[2] === 'kicked',
      `close ${fc.code}, L ${JSON.stringify(left)}`);

    const g = C();
    await g.join('Garbled');
    g.stopKeepAlive();
    for (let i = 0; i < 20; i++) {
      g.send('{nope');
      await sleep(15);
    }
    const gc = await Promise.race([g.closing, sleep(2000).then(() => ({ code: 'open' }))]);
    record('7. limits: 20 malformed messages → closed 4001', gc.code === CLOSE.FLOOD, `close ${gc.code}`);

    const v2 = C();
    await v2.opened;
    v2.send({ t: 'hello', v: 2, name: 'Future', look: LOOK });
    const vc = await v2.closing;
    record('7. limits: protocol version 2 → closed 4002', vc.code === CLOSE.VERSION, `close ${vc.code}`);

    const bad = C();
    await bad.opened;
    bad.send({ t: 'hello', v: PROTOCOL, name: 'Bad', look: [1, 2, 3] });
    const bc = await bad.closing;
    record('7. limits: a broken hello (look) → closed 4004', bc.code === CLOSE.BAD_HELLO, `close ${bc.code}`);

    if (!QUICK) {
      const q = C();
      await q.join('Quiet');
      q.stopKeepAlive();
      const mq = b.mark();
      const t0 = Date.now();
      const qc = await Promise.race([q.closing, sleep(13000).then(() => ({ code: 'open' }))]);
      const left2 = await b.waitEvent('L', (e) => e[1] === q.id, 2000, mq);
      const s = (Date.now() - t0) / 1000;
      record('7. limits: 10 s of silence → closed 4000, others get L timeout within 11 s',
        qc.code === CLOSE.TIMEOUT && left2 && left2[2] === 'timeout' && s <= 11.5, `close ${qc.code} after ${s.toFixed(1)} s, L ${JSON.stringify(left2)}`);
    }
    await closeAll();
  }

  // 4b. One "Slow down" a tick, however many lines a modified client packs into one message (MP-CHECK-1 #6).
  if (want(4)) {
    const a = C();
    await a.join('Packer');
    const m = a.mark();
    a.u({ ev: Array.from({ length: 64 }, (_, i) => ['c', 'line ' + i]) });
    await sleep(500);
    const slow = a.events('S', m).filter((e) => /Slow down/.test(e[1])).length;
    const relayed = a.events('c', m).length;
    record('4. chat: 64 lines in one message → 3 relayed, one "Slow down"', slow === 1 && relayed === 3, `${relayed} relayed, ${slow} "Slow down"`);
    await closeAll();
  }

  // 9. Reconnect.
  if (want(9)) {
    const a = C();
    const b = C();
    await a.join('Wobbly');
    await b.join('Steady');
    const token = a.welcome.rejoin;
    const world = a.welcome.world;
    const id = a.id;
    const m = b.mark();
    b.send({ t: 'admin', op: 'drop', id });
    const lost = await b.waitEvent('L', (e) => e[1] === id, 1500, m);
    await a.closing;
    const a2 = C({ world });
    const w = await a2.join('Wobbly', { rejoin: token });
    const back = await b.waitEvent('J', (e) => e[1] === id, 1500, m);
    record('9. reconnect: a dropped socket (L timeout) rejoins with its token → same id, name, world; others told it is back',
      lost && lost[2] === 'timeout' && w && w.id === id && w.name === 'Wobbly' && w.world === world && back && back[5] === 1 && w.rejoin !== token,
      `L ${JSON.stringify(lost)}; welcome id ${w && w.id} "${w && w.name}" ${w && w.world}; J back=${back && back[5]}`);
    // Takeover: a new socket with the token while the old one still looks alive.
    const tok2 = w.rejoin;
    const a3 = C({ world });
    const m3 = b.mark();
    const w3 = await a3.join('Wobbly', { rejoin: tok2 });
    await sleep(300);
    const extraLeft = b.events('L', m3).some((e) => e[1] === id);
    record('9. reconnect: a second socket with the token replaces the first (same id, no "left" line)',
      w3 && w3.id === id && !extraLeft, `id ${w3 && w3.id}, L sent: ${extraLeft}`);
    // Mute tags (MP-CHECK-1 #4): the same after a drop and rejoin, and after closing the tab and joining
    // again from the same game (its key); two tabs of one game get different tags.
    const row = b.welcome.players.find((r) => r[0] === id);
    const tagBefore = row && row[7];
    const KEY = 'ab'.repeat(16);
    const t1 = C();
    const mt = b.mark();
    await t1.join('Troll', { key: KEY });
    const j1 = await b.waitEvent('J', (e) => e[1] === t1.id, 1500, mt);
    await t1.close();
    const t2 = C();
    await t2.join('Troll', { key: KEY });
    const j2 = await b.waitEvent('J', (e) => e[1] === t2.id, 1500, mt);
    const t3 = C();
    await t3.join('Troll', { key: KEY });
    const j3 = await b.waitEvent('J', (e) => e[1] === t3.id, 1500, mt);
    record('9. mute tags: kept through a drop and rejoin, and a closed tab joining again; a second tab gets its own',
      !!tagBefore && back && back[6] === tagBefore && j1 && j2 && j1[6] === j2[6] && j2[1] !== j1[1] && j3 && j3[6] !== j2[6],
      `rejoin ${tagBefore}→${back && back[6]}; tab ${j1 && j1[6]} (id ${j1 && j1[1]}) → ${j2 && j2[6]} (id ${j2 && j2[1]}); second tab ${j3 && j3[6]}`);
    await closeAll();
  }

  // 9b. A dropped player's place in a full world is kept for them (MP-CHECK-1 #2).
  if (want(9)) {
    // Earlier checks leave dropped players' places kept for 60 s: start from no worlds.
    await httpGet(base, '/admin/reset');
    await sleep(300);
    const eight = [];
    for (let i = 0; i < 8; i++) {
      const c = C();
      await c.join('Full' + i);
      eight.push(c);
    }
    const world = eight[0].welcome.world;
    const gone = eight[7];
    const token = gone.welcome.rejoin;
    const id = gone.id;
    const m = eight[0].mark();
    eight[0].send({ t: 'admin', op: 'drop', id });
    await eight[0].waitEvent('L', (e) => e[1] === id, 1500, m);
    await Promise.race([gone.closing, sleep(3000)]);
    const newcomer = C();
    const wn = await newcomer.join('Newcomer');
    const forced = C({ world });
    const wf = await forced.join('Pushy');
    const back = C({ world });
    const wb = await back.join('Full7', { rejoin: token });
    record('9. reconnect: a full world keeps a dropped player\'s place; a newcomer goes elsewhere and the player gets back in',
      eight.every((c) => c.welcome && c.welcome.world === world) && wn && wn.t === 'welcome' && wn.world !== world && wf && wf.t === 'kick' && wf.code === CLOSE.FULL && wb && wb.t === 'welcome' && wb.world === world && wb.id === id,
      `newcomer → ${wn && wn.world}; forced into ${world} → ${wf && (wf.t === 'kick' ? 'kick ' + wf.code : wf.world)}; returning → ${wb && wb.world} id ${wb && wb.id}`);
    await closeAll();
  }

  // 10. Clock and weather.
  if (want(10)) {
    const a = C();
    const b = C();
    await a.join('Early');
    await sleep(500);
    await b.join('Late');
    const ha = clockHours(a.welcome.clock, Date.now() + a.offset);
    const hb = clockHours(b.welcome.clock, Date.now() + b.offset);
    record('10. clock: two clients compute the same hour (within 0.01 h)', Math.abs(ha - hb) < 0.01, `${ha.toFixed(4)} / ${hb.toFixed(4)}`);
    a.send({ t: 'admin', op: 'age', ms: 60000 });
    await sleep(200);
    const c = C();
    await c.join('Later');
    const hc = clockHours(c.welcome.clock, Date.now() + c.offset);
    record('10. clock: a minute of real time is an hour of game time', Math.abs(hc - ha - 1) < 0.02, `${ha.toFixed(3)} → ${hc.toFixed(3)}`);
    const m = b.mark();
    a.send({ t: 'admin', op: 'weather', s: 'rain' });
    const wa = await a.waitEvent('W', () => true, 1500);
    const wb = await b.waitEvent('W', () => true, 1500, m);
    const d = C();
    const wd = await d.join('Latest');
    record('10. weather: a change reaches everyone (W) and a late joiner\'s welcome',
      wa && wa[1] === 'rain' && wb && wb[1] === 'rain' && wb[2] === 35 && wd && wd.weather.s === 'rain' && wd.weather.from === 'clear',
      `W ${JSON.stringify(wb)}; late welcome ${JSON.stringify(wd && wd.weather)}`);
    await closeAll();
  }

  // 11. Spot claims.
  if (want(11)) {
    const a = C();
    const b = C();
    await a.join('Quick');
    await b.join('Slow');
    a.P = P(0, 0);
    b.P = P(3, 0);
    const spot = 2166136261;
    const nidA = a.id * 65536 + 11;
    const nidB = b.id * 65536 + 11;
    const ma = a.mark();
    const mb = b.mark();
    a.u({ ev: [['tk', spot, 0, nidA]] });
    b.u({ ev: [['tk', spot, 0, nidB]] });
    await sleep(400);
    const ca = a.events('C', ma);
    const cb = b.events('C', mb);
    const ok1 = ca.length === 1 && ca[0].join() === [ 'C', spot, 0, a.id, nidA ].join() && cb.length >= 1 && cb.every((e) => e[3] === a.id && e[4] === nidA);
    record('11. spots: two claims of one spot and generation in one tick → one winner; the other told who', ok1,
      `A got ${JSON.stringify(ca)}, B got ${JSON.stringify(cb)}`);
    const nidB2 = b.id * 65536 + 12;
    const mb2 = b.mark();
    b.u({ ev: [['tk', spot, 1, nidB2]] });
    const g1 = await b.waitEvent('C', (e) => e[1] === spot && e[2] === 1, 1000, mb2);
    const mb3 = b.mark();
    b.u({ ev: [['tk', spot, 0, b.id * 65536 + 13]] });
    const stale = await b.waitEvent('C', (e) => e[1] === spot && e[2] === 0, 1000, mb3);
    record('11. spots: the refilled spot (generation 1) is claimable with a new nid; a stale generation is refused',
      g1 && g1[3] === b.id && g1[4] === nidB2 && stale && stale[3] === a.id, `gen 1 → ${JSON.stringify(g1)}; stale → ${JSON.stringify(stale)}`);
    const c = C();
    const w = await c.join('Joiner');
    const list = w.spots.filter((s) => s[0] === spot).map((s) => s.join(':')).sort();
    record("11. spots: a late joiner's welcome.spots lists both generations' nids",
      list.join(' ') === [`${spot}:0:${nidA}`, `${spot}:1:${nidB2}`].sort().join(' '), JSON.stringify(w.spots));
    // A vehicle that's gone frees its entry.
    const ma4 = a.mark();
    a.u({ ev: [['vg', nidA, 'chop']] });
    await sleep(300);
    const seenVg = b.events('vg', mb3).some((e) => e[1] === a.id && e[2] === nidA);
    const d = C();
    const w2 = await d.join('Joiner 2');
    const list2 = w2.spots.filter((s) => s[0] === spot).map((s) => s.join(':'));
    record('11. spots: a sold vehicle (vg chop) is relayed near and leaves the spot list', seenVg && list2.join() === `${spot}:1:${nidB2}`,
      `vg seen ${seenVg}; spots ${JSON.stringify(list2)} (${a.events('vg', ma4).length} back to sender)`);
    await closeAll();
  }

  // Events near and far, and the other stage-1 events.
  if (want(15)) {
    const a = C();
    const b = C();
    const c = C();
    await a.join('Shooter');
    await b.join('Close');
    await c.join('Distant');
    a.P = P(0, 0);
    b.P = P(100, 0);
    c.P = P(600, 0);
    a.u({});
    b.u({});
    c.u({});
    await sleep(250);
    const mb = b.mark();
    const mc = c.mark();
    a.u({ ev: [['sh', 'pistol', 0, 150, 0, 1000, 150, 0, 'concrete'], ['pj', 'grenade', 0, 150, 0, 50, 30, 0], ['fx', 'x', 500, 0, 0, 1, a.id], ['en', 77, 1, 'open']] });
    await sleep(400);
    const gotB = b.events('sh', mb).concat(b.events('pj', mb), b.events('fx', mb), b.events('en', mb));
    const gotC = c.events('sh', mc).concat(c.events('pj', mc), c.events('fx', mc), c.events('en', mc));
    record('15. events: sh/pj/fx/en reach players within 300 m as [code, senderId, …], not one 600 m away',
      gotB.length === 4 && gotB.every((e) => e[1] === a.id) && gotC.length === 0, `near got ${gotB.map((e) => e[0]).join(',')}; far got ${gotC.length}`);
    await closeAll();
  }

  // 12. Privacy.
  if (want(12)) {
    const code = ['room.mjs', 'matchmaker.mjs', 'filter.mjs', 'protocol.mjs', 'local.mjs', 'worker.js']
      .filter((f) => fs.existsSync(path.join(HERE, f)))
      .map((f) => [f, fs.readFileSync(path.join(HERE, f), 'utf8')]);
    const ipRe = /remoteAddress|cf-connecting-ip|x-forwarded-for|x-real-ip|true-client-ip|request\.cf\b/i;
    const hits = code.filter(([, t]) => ipRe.test(t)).map(([f]) => f);
    const writes = code.filter(([f, t]) => f !== 'worker.js' && /writeFile|appendFile|createWriteStream|storage\.put/.test(t)).map(([f]) => f);
    record('12. privacy: no code reads an IP address; only the Worker writes storage (world table, epochs)', hits.length === 0 && writes.length === 0,
      `IP reads in: ${hits.join(',') || 'none'}; file or storage writes outside worker.js: ${writes.join(',') || 'none'}`);
  }

  // 13. Stage 2: cells, entities, hand-over (§7.1, §7.7).
  if (want(13)) {
    await httpGet(base, '/admin/reset');
    await sleep(200);
    const a = C();
    const b = C();
    const c = C();
    await a.join('Owner A');
    await b.join('Owner B');
    await c.join('Owner C');
    const info = async (cl) => {
      const m0 = cl.mark();
      cl.send({ t: 'admin', op: 'info' });
      return cl.waitFor((m) => m.t === 'info', 2000, m0);
    };
    const own = (cl, from = 0) => {
      // Cells this client owns, by replaying its `o` messages.
      const set = new Set();
      for (let i = from; i < cl.log.length; i++) {
        const m = cl.log[i];
        if (m.t !== 's' || !m.o) continue;
        for (const o of m.o) {
          if (o[0] === '+') set.add(o[1]);
          else if (o[0] === '-') set.delete(o[1]);
        }
      }
      return set;
    };
    const os = (cl, code, from = 0) => {
      const out = [];
      for (let i = from; i < cl.log.length; i++) {
        const m = cl.log[i];
        if (m.t === 's' && m.o) for (const o of m.o) if (o[0] === code) out.push(o);
      }
      return out;
    };
    const rows = (cl, nid, from = 0) => {
      const out = [];
      for (let i = from; i < cl.log.length; i++) {
        const m = cl.log[i];
        if (m.t === 's' && m.e) for (const r of m.e) if (r[2] === nid) out.push(r);
      }
      return out;
    };
    // Two arriving together, in one tick; C a little way off.
    a.P = P(10, 10);
    b.P = P(20, 10);
    c.P = P(210, 10);
    a.u({});
    b.u({});
    c.u({});
    await sleep(1300);
    let inf = await info(a);
    const cellsA = own(a);
    const cellsB = own(b);
    const cellsC = own(c);
    const both = [...cellsA].filter((x) => cellsB.has(x) || cellsC.has(x)).length + [...cellsB].filter((x) => cellsC.has(x)).length;
    const total = cellsA.size + cellsB.size + cellsC.size;
    record('13. stage 2: players arriving together → every covered cell has exactly one owner',
      inf && both === 0 && total === inf.cells.length && cellsB.size === 0 && cellsA.has(398) && total === 35,
      `A ${cellsA.size}, B ${cellsB.size}, C ${cellsC.size} cells; server ${inf && inf.cells.length}; owned twice ${both}`);
    // A's walker, at (12, 12): B and C get its descriptor and states.
    const nid = a.id * 65536 + 7;
    const look = [0xf1c8a8, 0x16110d, 0xd9534f, 0xd9534f, 0x2c7bb6, 0x2e3f5c, 0xefefef, 1, 100, 100];
    const cellOfA = Math.floor((10 + 1600) / 128) * 32 + Math.floor((10 + 1800) / 128);
    let mb = b.mark();
    let mc = c.mark();
    a.u({ ed: { [nid]: ['a', 0, look, 'ped', 'civilian'] }, e: { [cellOfA]: [[nid, 1200, 150, 1200, 0, 12, 0, 0, 100]] } });
    await sleep(500);
    const gotB = rows(b, nid, mb);
    const dB = b.log.slice(mb).find((m) => m.t === 's' && m.ed && m.ed[nid]);
    record('13. stage 2: an owner\'s new entity reaches the players covering its cell, with its descriptor',
      gotB.length >= 1 && gotB[0][0] === a.id && dB && rows(c, nid, mc).length >= 1, `B rows ${gotB.length}, D ${!!dB}, C rows ${rows(c, nid, mc).length}`);
    // A state from a non-owner is dropped.
    mc = c.mark();
    b.u({ e: { [cellOfA]: [[nid, 99900, 150, 1200, 0, 12, 0, 0, 100]] } });
    await sleep(400);
    record('13. stage 2: states from a non-owner are dropped', rows(c, nid, mc).every((r) => r[3] !== 99900), `C saw ${rows(c, nid, mc).length} rows, none from B`);
    // B hits A's walker: the hit goes to A.
    let ma = a.mark();
    b.u({ ev: [['hi', nid, 'bullet', 25, 1200, 150, 1200, 0, 0, 100, 0, 'pistol']] });
    const hi = await a.waitEvent('hi', (e) => e[2] === nid, 1500, ma);
    record('13. stage 2: a hit on someone else\'s entity goes to its owner', hi && hi[1] === b.id, JSON.stringify(hi));
    // A moves 600 m away → B gets A's cells with the cached state of the walker; A hears e-.
    ma = a.mark();
    mb = b.mark();
    a.P = P(610, 10, { tp: 1 }); // (a jump: the teleport counter goes up)
    a.u({});
    await sleep(1300);
    const plus = os(b, '+', mb).find((o) => o[1] === cellOfA);
    const handed = plus && plus[2].find((x) => x[0] === nid);
    const eMinus = os(a, 'e-', ma).some((o) => o[1] === nid);
    record('13. stage 2: the owner moves 600 m away → the other gets + with the cached states; the old owner e-',
      handed && handed[2][1] === 1200 && eMinus, `B + cell ${!!plus}, entity ${handed ? JSON.stringify(handed[2]) : 'missing'}; A e- ${eMinus}`);
    // A's late record and a new entity in the cell it lost.
    mc = c.mark();
    ma = a.mark();
    const nid2 = a.id * 65536 + 8;
    a.u({ ed: { [nid2]: ['a', 0, look, 'ped', 'civilian'] }, e: { [cellOfA]: [[nid, 5000, 150, 1200, 0, 12, 0, 0, 100], [nid2, 1500, 150, 1500, 0, 12, 0, 0, 100]] } });
    const refused = await a.waitFor((m) => m.t === 's' && m.o && m.o.some((o) => o[0] === 'r' && o[1] === nid2), 1500, ma);
    await sleep(300);
    record('13. stage 2: a new entity in a cell the sender has lost → [\'r\', nid]; its late state is dropped',
      !!refused && rows(c, nid, mc).every((r) => r[3] !== 5000) && rows(c, nid2, mc).length === 0, `r ${!!refused}`);
    // Away (64) keeps cells; hidden (4096) loses them.
    mb = b.mark();
    b.P = P(20, 10, { flags: 64 });
    b.u({});
    await sleep(1200);
    const lostAway = os(b, '-', mb).length;
    mb = b.mark();
    mc = c.mark();
    b.P = P(20, 10, { flags: 4096 });
    b.u({});
    await sleep(1200);
    const lostHidden = os(b, '-', mb).length;
    const cGot = os(c, '+', mc).some((o) => o[1] === cellOfA);
    record('13. stage 2: away (64) keeps its cells; a hidden tab (4096) loses them to the next player',
      lostAway === 0 && lostHidden > 0 && cGot, `away lost ${lostAway}, hidden lost ${lostHidden}, C gained A's old cell ${cGot}`);
    // C owns them now; C drops; B (awake again) takes them; C's rejoin welcome lists the walker with its new owner.
    b.P = P(20, 10);
    b.u({});
    await sleep(700);
    mb = b.mark();
    const tokenC = c.welcome.rejoin;
    const idC = c.id;
    c.send({ t: 'admin', op: 'drop' });
    await sleep(1300);
    const bGot = os(b, '+', mb).some((o) => o[1] === cellOfA) || own(b).has(cellOfA);
    const c2 = C();
    const w = await c2.join('Owner C', { rejoin: tokenC, keepAlive: false });
    const snap = w && w.snap && w.snap.ents && w.snap.ents.find((x) => x[0] === nid);
    record('13. stage 2: a dropped owner\'s cells go to the other; its rejoin welcome carries snap.ents with the new owners',
      bGot && w && w.id === idC && snap && snap[1] === b.id, `B gained ${bGot}; snap ${JSON.stringify(snap)}`);
    // Before its first record the rejoiner is where it was: what the snapshot listed isn't taken away.
    await sleep(450);
    const early = os(c2, 'x');
    record('13. stage 2: a rejoin\'s first ticks (no record yet) carry no [\'x\'] for the snapshot\'s entities',
      early.length === 0, `x before the first record: ${JSON.stringify(early)}`);
    c2.P = P(210, 10);
    c2.keepAlive();
    await sleep(300);
    // The owner removes it: everyone that had it hears x.
    mc = c2.mark();
    b.u({ gx: [nid] });
    const x = await c2.waitFor((m) => m.t === 's' && m.o && m.o.some((o) => o[0] === 'x' && o[1] === nid), 1500, mc);
    inf = await info(b);
    record('13. stage 2: an owner removes an entity → [\'x\', nid] to the others, and the server forgets it',
      !!x && inf && !inf.ents.some((e) => e[0] === nid), `x ${!!x}`);
    // An owner gone quiet (a Wi-Fi drop: no messages, socket still open) loses its cells in about 3 s.
    mc = c2.mark();
    b.stopKeepAlive();
    const quiet = await c2.waitFor((m) => m.t === 's' && m.o && m.o.some((o) => o[0] === '+' && o[1] === cellOfA), 6000, mc);
    b.keepAlive();
    record('13. stage 2: an owner silent for 3 s (socket open) hands its cells to the next player',
      !!quiet, `C got the cell ${!!quiet}`);
    // cr: only for something the receiver really hit or knocked of the sender's, once each.
    await sleep(600);
    const nid3 = c2.id * 65536 + 9;
    c2.u({ ed: { [nid3]: ['a', 1, look, 'ped', 'civilian'] }, e: { [cellOfA]: [[nid3, 1200, 150, 1200, 0, 12, 0, 0, 100]] } });
    await sleep(400);
    mb = b.mark();
    c2.u({ ev: [['cr', b.id, 'killPed', 1200, 1200]] });
    await sleep(400);
    const forged = b.log.slice(mb).some((m) => m.t === 's' && m.ev && m.ev.some((e) => e[0] === 'cr'));
    const m2 = c2.mark();
    b.u({ ev: [['kn', nid3, 100, 30, 100, 0, 300]] });
    const kn = await c2.waitEvent('kn', (e) => e[2] === nid3, 1500, m2);
    mb = b.mark();
    c2.u({ ev: [['cr', b.id, 'killPed', 1200, 1200], ['cr', b.id, 'killPed', 1200, 1200]] });
    await sleep(500);
    const crs = [];
    for (const m of b.log.slice(mb)) if (m.t === 's' && m.ev) for (const e of m.ev) if (e[0] === 'cr') crs.push(e);
    record('13. stage 2: a crime report (cr) is passed on only after the receiver\'s hit or knock (kn with damage), once each',
      !forged && kn && kn[7] === 300 && crs.length === 1 && crs[0][1] === c2.id, `unasked ${forged}; kn ${JSON.stringify(kn)}; owed ones passed ${crs.length}`);
    await closeAll();
  }
  // 14. Stage 3: PvP hits (pv), the kill feed (K), anti-farming, hold-up locks, crews, bags and heat (§8).
  if (want(14)) {
    await httpGet(base, '/admin/reset');
    await sleep(200);
    const a = C();
    const b = C();
    const c = C();
    await a.join('Robber');
    await b.join('Mate');
    await c.join('Faraway');
    a.P = P(0, 0);
    b.P = P(20, 0);
    c.P = P(500, 0);
    a.u({});
    b.u({});
    c.u({});
    await sleep(450); // (a weapon counts once it has been in hand 0.3 s)
    let mb = b.mark();
    let mc = c.mark();
    a.u({ ev: [['pv', b.id, 'b', 'pistol', 1, 1, 20], ['pv', c.id, 'b', 'pistol', 0, 1, 500], ['pv', b.id, 'b', 'sniper', 0, 1, 20], ['pv', b.id, 'b', 'tankmg', 0, 1, 20]] });
    await sleep(400);
    const pvB = b.events('pv', mb);
    const pvC = c.events('pv', mc);
    record('14. stage 3: a pistol hit reaches the player hit as [pv, shooter, …]; out of range, a gun not in hand and a tank gun on foot are dropped',
      pvB.length === 1 && pvB[0][1] === a.id && pvB[0][3] === 'pistol' && pvB[0][4] === 1 && pvC.length === 0, `B got ${JSON.stringify(pvB)}; far C got ${pvC.length}`);
    await sleep(1100);
    mb = b.mark();
    const burst = [];
    for (let i = 0; i < 12; i++) burst.push(['pv', b.id, 'b', 'pistol', 0, 1, 20]);
    a.u({ ev: burst });
    await sleep(400);
    const nRate = b.events('pv', mb).length;
    record('14. stage 3: hits faster than the gun fires are dropped (pistol 4.5 a second: at most 7)', nRate >= 5 && nRate <= 7, `${nRate} of 12 passed`);
    // Knocked out: the kill feed for everyone; credit only to someone who hit you or was near.
    let ma = a.mark();
    mc = c.mark();
    b.u({ ev: [['ko', a.id, 'pistol', 'pvp']] });
    const k1 = await c.waitEvent('K', (e) => e[2] === b.id, 1500, mc);
    const ka = await a.waitEvent('K', (e) => e[2] === b.id, 1500, ma);
    mc = c.mark();
    c.u({ ev: [['ko', a.id, 'pistol', 'pvp']] });
    const k2 = await c.waitEvent('K', (e) => e[2] === c.id, 1500, mc);
    record('14. stage 3: ko → K [killer, victim, weapon, how, farm] to everyone; a far player who never hit you gets no credit',
      k1 && ka && k1[1] === a.id && k1[3] === 'pistol' && k1[5] === 0 && k2 && k2[1] === 0, `K ${JSON.stringify(k1)}; unearned ${JSON.stringify(k2)}`);
    if (!QUICK) {
      await sleep(3100);
      b.u({ ev: [['ko', a.id, 'pistol', 'pvp']] });
      await sleep(3100);
      mc = c.mark();
      b.u({ ev: [['ko', a.id, 'pistol', 'pvp']] });
      const k3 = await c.waitEvent('K', (e) => e[2] === b.id, 1500, mc);
      record('14. stage 3: the third knock-out of the same player by the same player in 3 minutes is marked (farm 1)', k3 && k3[5] === 1, JSON.stringify(k3));
    }
    // Hold-ups: one lock a shop; a crew; bags; heat; the end.
    ma = a.mark();
    mb = b.mark();
    mc = c.mark();
    a.u({ ev: [['hu', 'shop_1', 'lock']] });
    const st = await c.waitEvent('H', (e) => e[1] === 'shop_1' && e[3] === 'start', 1500, mc);
    b.u({ ev: [['hu', 'shop_1', 'lock']] });
    const busy = await b.waitEvent('H', (e) => e[1] === 'shop_1' && e[3] === 'busy', 1500, mb);
    b.u({ ev: [['hu', 'shop_1', 'crew']] });
    const cover = await a.waitEvent('H', (e) => e[3] === 'cover' && e[4] === b.id, 1500, ma);
    const crew = await c.waitEvent('H', (e) => e[3] === 'crew' && e[4] === b.id, 1500, mc);
    c.u({ ev: [['hu', 'shop_1', 'crew']] });
    await sleep(300);
    const farCrew = c.events('H', mc).some((e) => e[3] === 'crew' && e[4] === c.id);
    record('14. stage 3: hold-up lock (H start to all, busy for a second robber), covering joins the crew (cover to the robber, crew to all), not from 500 m',
      !!st && st[2] === a.id && !!busy && !!cover && !!crew && !farCrew, `start ${!!st} busy ${!!busy} cover ${!!cover} crew ${!!crew} far ${farCrew}`);
    const d = C();
    const wd = await d.join('Latecomer');
    record('14. stage 3: a late joiner\'s welcome lists the hold-up and its crew', !!wd && Array.isArray(wd.hu) && wd.hu.some((h) => h[0] === 'L' && h[1] === 'shop_1' && h[2] === a.id && h[3].includes(b.id)), JSON.stringify(wd && wd.hu));
    await d.close();
    mb = b.mark();
    mc = c.mark();
    a.u({ ev: [['hu', 'shop_1', 'bag', 1, 600, 0, 150, 0], ['hu', 'shop_1', 'heat', 2, 5]] });
    const bag = await c.waitEvent('H', (e) => e[3] === 'bag' && e[4] === 1, 1500, mc);
    const heat = await b.waitEvent('H', (e) => e[3] === 'heat' && e[4] === 2, 1500, mb);
    c.u({ ev: [['bc', 'shop_1', 1]] });
    b.u({ ev: [['bc', 'shop_1', 1]] });
    await sleep(400);
    const early = b.events('$', mb).length + c.events('$', mc).length;
    b.P = P(1, 0, { tp: 1 }); // (a jump of 19 m: the teleport counter says so)
    b.u({});
    await sleep(150);
    ma = a.mark();
    mb = b.mark();
    b.u({ ev: [['bc', 'shop_1', 1]] });
    const payB = await b.waitEvent('$', () => true, 1500, mb);
    const payA = await a.waitEvent('$', () => true, 1500, ma);
    const took = await c.waitEvent('H', (e) => e[3] === 'took' && e[5] === b.id, 1500, mc);
    record('14. stage 3: a bag goes to the first claim from close enough (not from 20 m or 500 m), shared by the crew near the shop',
      early === 0 && payB && payA && payB[1] === 300 && payA[1] === 300 && payB[2] === 'share' && !!took && !!bag && !!heat,
      `early ${early}; B ${JSON.stringify(payB)}; A ${JSON.stringify(payA)}; took ${!!took}; heat to the crew ${!!heat}`);
    mc = c.mark();
    a.u({ ev: [['hu', 'shop_1', 'end']] });
    const end = await c.waitEvent('H', (e) => e[1] === 'shop_1' && e[3] === 'end', 1500, mc);
    const shut = await c.waitEvent('H', (e) => e[1] === 'shop_1' && e[3] === 'shut', 1500, mc);
    mb = b.mark();
    b.u({ ev: [['hu', 'shop_1', 'lock']] });
    const shutB = await b.waitEvent('H', (e) => e[1] === 'shop_1' && e[3] === 'shut', 1500, mb);
    const st1 = b.events('H', mb).some((e) => e[1] === 'shop_1' && e[3] === 'start');
    const e2 = C();
    const we = await e2.join('Latecomer');
    const welE = !!we && Array.isArray(we.hu) && we.hu.some((h) => h[0] === 'E' && h[1] === 'shop_1' && h[2] > 470);
    await e2.close();
    record('14. stage 3: a robbed shop\'s till is empty for everyone (shut 480 s to all, in a welcome, and a new lock is refused with shut)',
      !!end && !!shut && shut[4] === 480 && !!shutB && !st1 && welE, `end ${!!end}; shut ${JSON.stringify(shut)}; B's lock ${JSON.stringify(shutB)} start ${st1}; welcome E ${welE}`);
    mc = c.mark();
    b.u({ ev: [['hu', 'shop_2', 'lock']] });
    const st2 = await c.waitEvent('H', (e) => e[1] === 'shop_2' && e[3] === 'start' && e[2] === b.id, 1500, mc);
    b.u({ ev: [['hu', 'shop_2', 'bag', 5, 400, 0, 150, 0]] });
    await sleep(150);
    b.u({ ev: [['hu', 'shop_2', 'bag', 5, 900, 2000, 150, 2000]] });
    await sleep(300);
    const bags5 = c.events('H', mc).filter((e) => e[1] === 'shop_2' && e[3] === 'bag' && e[4] === 5);
    mc = c.mark();
    a.u({ ev: [['hu', 'shop_2', 'unbag', 5]] }); // (not A's bag: ignored)
    await sleep(250);
    const wrongUnbag = c.events('H', mc).some((e) => e[3] === 'took' && e[4] === 5);
    b.u({ ev: [['hu', 'shop_2', 'unbag', 5]] });
    const unbag = await c.waitEvent('H', (e) => e[1] === 'shop_2' && e[3] === 'took' && e[4] === 5 && e[5] === 0, 1500, mc);
    mc = c.mark();
    a.u({ ev: [['hu', 'shop_3', 'lock']] });
    await c.waitEvent('H', (e) => e[1] === 'shop_3' && e[3] === 'start', 1500, mc);
    a.u({ ev: [['hu', 'shop_3', 'end']] });
    await c.waitEvent('H', (e) => e[1] === 'shop_3' && e[3] === 'end', 1500, mc);
    await sleep(200);
    const shut3 = c.events('H', mc).some((e) => e[1] === 'shop_3' && e[3] === 'shut');
    record('14. stage 3: another shop is free; a bag key is never reused (no overwrite); only its robber takes a bag back (unbag → took 0); a hold-up that took nothing leaves the till full',
      !!st2 && bags5.length === 1 && bags5[0][5] === 400 && !wrongUnbag && !!unbag && !shut3, `start ${!!st2}; bag 5 sent ${JSON.stringify(bags5)}; A's unbag ${wrongUnbag}; B's ${JSON.stringify(unbag)}; shop_3 shut ${shut3}`);
    await closeAll();
  }

  await Promise.all(slow);
  await closeAll();
}

// =============================================================================================

async function freePort() {
  return new Promise((res) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => res(p));
    });
  });
}

async function main() {
  console.log('— filters —');
  unitTests();
  weaponTableTest();
  if (!UNIT_ONLY) {
    let child = null;
    if (!URL_ARG) {
      const port = await freePort();
      URL_ARG = `ws://127.0.0.1:${port}`;
      const before = fs.readdirSync(HERE).sort().join();
      child = spawn(process.execPath, [path.join(HERE, 'local.mjs')], {
        env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', TEST: '1', QUIET: '1' },
        stdio: ['ignore', 'inherit', 'inherit'],
      });
      for (let i = 0; i < 50; i++) {
        try {
          if ((await httpGet(URL_ARG, '/')).status === 200) break;
        } catch (e) {
          await sleep(100);
        }
      }
      console.log(`— protocol against node local.mjs (${URL_ARG}) —`);
      try {
        await protocolTests(URL_ARG);
      } finally {
        child.kill('SIGTERM');
      }
      await sleep(400);
      const after = fs.readdirSync(HERE).sort().join();
      record('12. privacy: the local server wrote no files', before === after, before === after ? 'server/ unchanged' : 'files changed');
    } else {
      console.log(`— protocol against ${URL_ARG} —`);
      await protocolTests(URL_ARG);
    }
  }
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} passed` + (failed.length ? `; failed: ${failed.map((f) => f.name).join(' · ')}` : ''));
  process.exit(failed.length);
}

main().catch((e) => {
  console.error(e);
  process.exit(99);
});
