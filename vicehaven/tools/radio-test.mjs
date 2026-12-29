/*
 * tools/radio-test.mjs — checks every line the radio hosts can say
 * (js/data/radio-*.js, put on air by js/radio-hosts.js). No browser.
 *
 *   node tools/radio-test.mjs            the checks and a table of counts
 *   node tools/radio-test.mjs --list     also print every bit, as it reads with its placeholders filled
 *
 * Fails (exit 1) on:
 *   - fewer than 400 distinct bits, or a host with no bits of a kind every host should have
 *   - a slur or hate term (BANNED, below: whole words, stored in ROT13 so the list isn't plain text)
 *   - a swear word Clean can't bleep: every word the SWEAR_STEMS detector finds must be inside a match
 *     of radio-core.js SWEARS (the regex Clean bleeps and masks)
 *   - a duplicate: two bits that are the same, or the same line said in two bits
 *   - an echo, counting the story's own radio lines (story-extras.js A.radio, which share the hosts' pools):
 *     two bits with seven words in a row in common, or two lines on one station that open with the same
 *     five words; an entry of radio-core.js OLD that matches no story line (or more than one)
 *   - a host who introduces himself as another host (a line written for Shaz under Benji)
 *   - an unknown placeholder, a placeholder left over after filling, a speaker who doesn't exist, a host
 *     on the wrong station, an unknown `when` key, event, district, story job, vehicle type, make or class,
 *     hours that aren't [from, to] in 0–24
 *   - a bit too long to ever be played (a link over 25 s, a segment over 55 s, as radio-hosts.js estimates)
 *   - broken text: unbalanced brackets, double spaces, a line not ending in punctuation, an empty line
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIST = process.argv.includes('--list');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

// ------------------------------------------------------------- load the data
const window = { VH: {} };
const ctx = vm.createContext({ window, console, document: { body: { classList: { contains: () => false } } } });
const FILES = ['js/data/radio-core.js', 'js/data/radio-sunset.js', 'js/data/radio-pulse.js', 'js/data/radio-harbor.js', 'js/data/radio-sky.js', 'js/data/radio-ads.js', 'js/radio-hosts.js'];
const fileOf = {}; // bit index → the file it came from
for (const f of FILES) {
  const R0 = window.VH.Data && window.VH.Data.radio;
  const before = R0 ? R0.bits.length : 0;
  vm.runInContext(read(f), ctx, { filename: f });
  const R1 = window.VH.Data.radio;
  for (let i = before; i < R1.bits.length; i++) fileOf[i] = f;
}
const R = window.VH.Data.radio;
const Hosts = window.VH.RadioHosts;
// The story's own radio lines (story-extras.js A.radio: plain data, read without the rest of the story).
const OLD_SRC = read('js/data/story-extras.js').match(/A\.radio = (\[[\s\S]*?\n  \]);/);
const OLD = OLD_SRC ? vm.runInContext('(' + OLD_SRC[1] + ')', ctx) : [];
const ALL = Hosts.allBits(R, OLD); // what radio-hosts.js puts in the pools, in this order: R.bits, then the old lines

// ------------------------------------------------------------- reference lists
const districtIds = new Set();
for (const f of ['js/data/districts.js', ...fs.readdirSync(path.join(root, 'js/districts')).map((x) => 'js/districts/' + x)]) {
  for (const m of read(f).matchAll(/\bid: '([a-z0-9_]+)'/g)) districtIds.add(m[1]);
}
const jobIds = new Set();
for (const f of fs.readdirSync(path.join(root, 'js/data')).filter((x) => /^(story|dlc)/.test(x))) {
  for (const m of read('js/data/' + f).matchAll(/\bid: '([a-z0-9_]+)'/g)) jobIds.add(m[1]);
}
const carTypes = new Set();
const makes = new Set();
const classes = new Set();
{
  const cm = read('js/vehicles/carmodels.js');
  for (const m of cm.matchAll(/^\s+(\w+): \['[^']+', '([^']+)', '(\w+)'/gm)) {
    carTypes.add(m[1]);
    makes.add(m[2]);
    classes.add(m[3]);
  }
  for (const f of ['js/vehicles/bikes.js', 'js/vehicles/aircraft.js']) for (const m of read(f).matchAll(/make: '([^']+)'/g)) makes.add(m[1]);
}
const KINDS = ['ident', 'intro', 'outro', 'link', 'weather', 'time', 'traffic', 'vehicle', 'district', 'fair', 'story', 'mp', 'ad', 'callin', 'news', 'competition', 'horoscope', 'advice', 'dedication', 'argue'];
const EVERY_HOST = ['ident', 'outro', 'intro', 'weather', 'time', 'traffic', 'vehicle', 'district', 'fair', 'mp', 'callin', 'news', 'competition', 'horoscope', 'advice', 'dedication', 'argue'];
const SEG = new Set(['ad', 'callin', 'news', 'competition', 'horoscope', 'advice', 'dedication', 'argue']);
const WHEN = new Set(['night', 'hours', 'weather', 'wanted', 'wantedMax', 'event', 'cls', 'kind', 'make', 'type', 'police', 'speed', 'district', 'after', 'flag', 'mp', 'offline']);
const WEATHER = new Set(['clear', 'cloudy', 'overcast', 'rain', 'storm']);
const VKINDS = new Set(['car', 'bike', 'plane', 'heli', 'tank']);

// Slurs and hate terms, never allowed (ROT13: decode with tr 'a-zA-Z' 'n-za-mN-ZA-M').
const rot = (s) => s.replace(/[a-z]/gi, (c) => String.fromCharCode(((c.toLowerCase().charCodeAt(0) - 97 + 13) % 26) + (c === c.toLowerCase() ? 97 : 65)));
const BANNED = rot('avttre avttn avttref avttnf puvax puvaxf tbbx tbbxf fcvp fcvpf jrgonpx jrgonpxf xvxr xvxrf cnxv cnxvf enturnq enturnqf gbjryurnq gbjryurnqf pbba pbbaf qnexvr qnexvrf wnc wncf jbc jbcf qntb qntbf tlccb tlccbf cvxrl cvxrlf tbyyvjbt fnzob ornare ornaref ergneq ergneqf ergneqrq fcnm fcnmml fcnfgvp fcnfgvpf zbat zbatf zbatbybvq pevccyr pevccyrf pevccyrq pevccyvat zvqtrg zvqtrgf snttbg snttbgf snt sntf qlxr qlxrf cbbs cbbsf cbbsgre cbbsgref dhrre dhrref genaal genaavrf furznyr furznyrf ubzb ubzbf yrfob yrfobf abapr abaprf cnrqb cnrqbf crqb crqbf fyhg fyhgf juber juberf fynt fyntf ovgpu ovgpurf cflpub cflpubf ahggre ahggref yhangvp yhangvpf ybbal ybbavrf puni punif').split(' ');
const BANNED_RE = new RegExp('\\b(?:' + BANNED.join('|') + ')\\b', 'gi');
// Anything that looks like a swear word (wider than SWEARS on purpose): each must be bleepable.
const SWEAR_STEMS = /\b\w*(?:fuck|shit|shat\b|piss|wank|bollock|arse|dick|cock|prick|twat|tosser|knob|bellend|bastard|bugger|tits|titties|shag|jizz|ballbag|nutsack|goddamn|cunt|bitch|crap)\w*\b/gi;
// Words that contain a stem but aren't swearing (nothing in the radio uses them, so this stays short).
const NOT_SWEARS = new Set(['cocktail', 'cocktails', 'cockpit', 'peacock', 'shitake', 'scrap', 'scrapped', 'arsenal', 'pickled', 'dickens', 'crapper']);
const MILD = new Set(['crap', 'crappy']); // not bleeped (mild), allowed

// ------------------------------------------------------------- checks
const errors = [];
const warn = [];
const fail = (i, msg) => errors.push('bit ' + i + ' (' + (fileOf[i] || '?') + ': "' + R.bits[i].lines[0][1].slice(0, 48) + '…"): ' + msg);
const PH = new Set(Hosts.PLACEHOLDERS);
const SAMPLE = {
  title: "Velvet Ghosts (Night Drive)", artist: 'The Kerbsiders', next: 'Concrete Harbor Pt. 2', nextArtist: 'MC Foghorn',
  time: Hosts.spokenTime(21.6), daypart: 'evening', district: 'Old Market', road: 'Cypress Parkway', car: 'Aurel Peregrine', a_car: 'an Aurel Peregrine',
  make: 'Aurel', model: 'Peregrine', speed: Hosts.words(140), stars: Hosts.words(3), player: 'xXBazzaXx', me: 'Jay_99',
};
const voices = R.voices;
const hosts = R.hosts;
const est = (text, n) => text.replace(/\([^)]*\)/g, '').length * 0.066 + n * 0.45 + 0.4;
const seenBit = new Map();
const seenLine = new Map();
const counts = {}; // host → kind → n
let total = 0;
let adult = 0;
const filledAll = [];

R.bits.forEach((b, i) => {
  total++;
  if (b.adult) adult++;
  const host = b.host || 'ads';
  counts[host] = counts[host] || {};
  counts[host][b.kind] = (counts[host][b.kind] || 0) + 1;
  if (KINDS.indexOf(b.kind) < 0) fail(i, 'unknown kind ' + b.kind);
  if (b.host && !hosts[b.host]) fail(i, 'unknown host ' + b.host);
  if (!b.host && b.kind !== 'ad') fail(i, 'only adverts may have no host');
  const station = b.host ? hosts[b.host].station : -1;
  const whole = b.lines.map((l) => l[0] + ':' + l[1]).join('|');
  if (seenBit.has(whole)) fail(i, 'duplicate of bit ' + seenBit.get(whole));
  seenBit.set(whole, i);
  const filled = [];
  for (const [who, text] of b.lines) {
    if (hosts[who]) {
      if (station >= 0 && hosts[who].station !== station) fail(i, who + ' is not on this station');
    } else if (!voices[who]) fail(i, 'unknown speaker ' + who);
    if (typeof text !== 'string' || !text.trim()) {
      fail(i, 'empty line');
      continue;
    }
    if (seenLine.has(text) && seenLine.get(text) !== i) fail(i, 'line also in bit ' + seenLine.get(text) + ': ' + text);
    seenLine.set(text, i);
    if ((text.match(/\(/g) || []).length !== (text.match(/\)/g) || []).length) fail(i, 'unbalanced brackets');
    if (/ {2}/.test(text)) fail(i, 'double space');
    if (!/[.!?…)'’"]$/.test(text.trim())) fail(i, 'no full stop at the end: ' + text.slice(-20));
    for (const m of text.matchAll(/\{(\w*)\}/g)) if (!PH.has(m[1])) fail(i, 'unknown placeholder {' + m[1] + '}');
    const t = Hosts.fillIn(text, SAMPLE).replace(/\ue000/g, '(').replace(/\ue001/g, ')');
    if (/[{}]/.test(t)) fail(i, 'placeholder left after filling: ' + t);
    const banned = t.match(BANNED_RE);
    if (banned) fail(i, 'banned word: ' + banned.join(', '));
    // Every swear word must sit inside a SWEARS match.
    const spans = [];
    R.SWEARS.lastIndex = 0;
    for (const m of t.matchAll(R.SWEARS)) spans.push([m.index, m.index + m[0].length]);
    R.SWEARS.lastIndex = 0;
    for (const m of t.matchAll(SWEAR_STEMS)) {
      const w = m[0].toLowerCase();
      if (NOT_SWEARS.has(w) || MILD.has(w)) continue;
      if (!spans.some(([a, z]) => m.index >= a && m.index + m[0].length <= z)) fail(i, 'swear word Clean cannot bleep: ' + m[0]);
    }
    filled.push([who, t]);
  }
  // Conditions.
  const w = b.when || {};
  for (const k of Object.keys(w)) {
    if (w[k] === undefined) continue;
    if (!WHEN.has(k)) fail(i, 'unknown when.' + k);
  }
  if (w.event && Hosts.EVENTS.indexOf(w.event) < 0) fail(i, 'unknown event ' + w.event);
  if (w.weather) for (const x of w.weather) if (!WEATHER.has(x)) fail(i, 'unknown weather ' + x);
  if (w.district) for (const x of w.district) if (!districtIds.has(x)) fail(i, 'unknown district ' + x);
  if (w.after && !jobIds.has(w.after)) fail(i, 'unknown story job ' + w.after);
  if (w.hours && !(w.hours.length === 2 && w.hours.every((h) => h >= 0 && h <= 24) && w.hours[0] !== w.hours[1])) fail(i, 'hours should be [from, to] in 0–24');
  if (w.type) for (const x of w.type) if (!carTypes.has(x)) fail(i, 'unknown vehicle type ' + x);
  if (w.make) for (const x of w.make) if (!makes.has(x)) fail(i, 'unknown make ' + x);
  if (w.cls) for (const x of w.cls) if (!classes.has(x)) fail(i, 'unknown class ' + x);
  if (w.kind) for (const x of w.kind) if (!VKINDS.has(x)) fail(i, 'unknown vehicle kind ' + x);
  if (b.kind === 'traffic' && !w.event && w.wanted === undefined) fail(i, 'a traffic bit needs when.event or when.wanted');
  if (b.kind === 'story' && !w.after && !w.flag) fail(i, 'a story bit needs when.after');
  if (b.kind === 'mp' && !/\{(player|me)\}/.test(whole)) fail(i, 'an online bit should name a player');
  if (b.kind === 'outro' && !/\{(title|artist)\}/.test(whole)) fail(i, 'an outro should name the last song');
  if (b.kind === 'intro' && !/\{(next|nextArtist)\}/.test(whole)) fail(i, 'an intro should name the next song');
  const secs = est(filled.map((l) => l[1]).join(' '), filled.length);
  const max = SEG.has(b.kind) ? 55 : 25;
  if (secs > max) fail(i, 'too long to play (' + secs.toFixed(1) + ' s > ' + max + ')');
  if (secs < 4.5) fail(i, 'too short for a link (' + secs.toFixed(1) + ' s: the brief says 5 to 25)');
  filledAll.push({ i, host, kind: b.kind, secs, adult: b.adult, lines: filled });
});

// Every host has every kind that every host should have (ads aside).
for (const h of Object.keys(hosts)) {
  if (h === 'shaz' || h === 'sable') continue; // the sidekicks speak inside the main host's bits
  for (const k of EVERY_HOST) if (!(counts[h] && counts[h][k])) errors.push('host ' + h + ' has no ' + k + ' bits');
}
if (total < 400) errors.push('only ' + total + ' bits (the brief asks for at least 400)');

// ------------------------------------------------------------- the old lines, echoes, self-introductions
if (!OLD.length) errors.push('story-extras.js A.radio not found (the story\'s radio lines)');
const where = (k) => (k < R.bits.length ? 'bit ' + k + ' (' + fileOf[k] + ')' : 'story-extras.js') + ' "' + ALL[k].lines[0][1].slice(0, 40) + '…"';
for (const [start, o] of R.OLD || []) {
  const n = ALL.filter((b) => b.file === 'story' && b.lines[0][1].indexOf(start) === 0).length;
  if (n !== 1) errors.push('radio-core.js OLD "' + start + '" matches ' + n + ' story lines (should be one)');
  for (const k of Object.keys(o.when || {})) if (!WHEN.has(k)) errors.push('radio-core.js OLD "' + start + '": unknown when.' + k);
}
ALL.forEach((b, k) => {
  if (b.file !== 'story') return;
  for (const [, text] of b.lines) {
    const banned = text.match(BANNED_RE);
    if (banned) errors.push(where(k) + ': banned word: ' + banned.join(', '));
    R.SWEARS.lastIndex = 0;
    const spans = Array.from(text.matchAll(R.SWEARS), (m) => [m.index, m.index + m[0].length]);
    R.SWEARS.lastIndex = 0;
    for (const m of text.matchAll(SWEAR_STEMS)) {
      const w = m[0].toLowerCase();
      if (!NOT_SWEARS.has(w) && !MILD.has(w) && !spans.some(([a, z]) => m.index >= a && m.index + m[0].length <= z)) errors.push(where(k) + ': swear word Clean cannot bleep: ' + m[0]);
    }
  }
});
// Echoes: the words of a bit (placeholders, stage directions and punctuation out).
const wordsOf = (t) => t.toLowerCase().replace(/\{\w+\}/g, ' ').replace(/\([^)]*\)/g, ' ').replace(/[’']/g, '').replace(/[^a-z]+/g, ' ').trim().split(' ').filter(Boolean);
const stationsOf = (b) => (b.host ? [hosts[b.host].station] : [0, 1, 2]);
const ECHO = 7;
const grams = new Map();
const openings = new Map();
const echoed = new Set();
ALL.forEach((b, k) => {
  const words = wordsOf(b.lines.map((l) => l[1]).join(' '));
  const mine = new Set();
  for (let i = 0; i + ECHO <= words.length; i++) {
    const g = words.slice(i, i + ECHO).join(' ');
    if (mine.has(g)) continue;
    mine.add(g);
    const j = grams.get(g);
    if (j !== undefined && !echoed.has(j + '-' + k)) {
      echoed.add(j + '-' + k);
      errors.push('echo: ' + where(j) + ' and ' + where(k) + ' both say "' + g + '"');
    }
    if (j === undefined) grams.set(g, k);
  }
  for (const [, text] of b.lines) {
    const w = wordsOf(text);
    if (w.length < 5) continue;
    for (const st of stationsOf(b)) {
      const key = st + ':' + w.slice(0, 5).join(' ');
      const j = openings.get(key);
      // (Idents may all open with the station's name: that's what they're for.)
      if (j !== undefined && j !== k && !echoed.has(j + '-' + k) && !(b.kind === 'ident' && ALL[j].kind === 'ident')) {
        echoed.add(j + '-' + k);
        errors.push('echo: ' + where(j) + ' and ' + where(k) + ' open the same way on one station: "' + w.slice(0, 5).join(' ') + '…"');
      }
      if (j === undefined) openings.set(key, k);
    }
  }
});
// A host saying "Shaz here" or "This is Del" must be that host.
const NAMES = { rex: 'Rex', del: 'Del', benji: 'Benji', shaz: 'Shaz', vern: 'Vern', sable: 'Sable' };
ALL.forEach((b, k) => {
  for (const [who, text] of b.lines) {
    if (!NAMES[who]) continue;
    for (const m of text.matchAll(/(?:^|[.!?] )(?:(?:It's|This is|I'm|Hi, I'm) )?([A-Z][a-z]+)(?: [A-Z][a-z]+)?(?: here\b|,? (?:on|with) (?:Sunset|Pulse|Harbor|The Dredge|VHR))/g)) {
      const name = m[1];
      if (Object.values(NAMES).includes(name) && name !== NAMES[who]) errors.push(where(k) + ': ' + who + ' introduces himself as ' + name);
    }
    for (const m of text.matchAll(/(?:^|[.!?] )(?:It's|This is|I'm) ([A-Z][a-z]+)\b(?!'s)/g)) {
      const name = m[1];
      if (Object.values(NAMES).includes(name) && name !== NAMES[who]) errors.push(where(k) + ': ' + who + ' says "' + m[0].trim() + '"');
    }
  }
});

// Who speaks how many lines (the sidekicks inside the main hosts' bits too).
const lines = {};
for (const b of R.bits) for (const [who] of b.lines) lines[who] = (lines[who] || 0) + 1;

// ------------------------------------------------------------- report
const kindsUsed = KINDS.filter((k) => Object.values(counts).some((c) => c[k]));
const pad = (s, n) => String(s).padEnd(n);
const oldN = ALL.length - R.bits.length;
const news = ALL.filter((b) => b.news).length;
console.log('Radio hosts: ' + total + ' bits (' + adult + ' tagged adult: Clean plays ' + (total - adult) + '), and the story\'s own ' + oldN + ' radio lines (' + ALL.length + ' in all; ' + news + ' story bits are news, on air for ' + Hosts.NEWS_LIFE / 60 + ' min of play after their job)\n');
console.log(pad('', 8) + kindsUsed.map((k) => pad(k.slice(0, 6), 7)).join('') + 'total');
for (const h of Object.keys(counts)) {
  const c = counts[h];
  console.log(pad(h, 8) + kindsUsed.map((k) => pad(c[k] || '·', 7)).join('') + Object.values(c).reduce((a, b) => a + b, 0));
}
console.log('\nLines spoken by each voice: ' + Object.entries(lines).map(([k, v]) => k + ' ' + v).join(', '));
const secs = filledAll.map((x) => x.secs).sort((a, b) => a - b);
console.log('Estimated length: shortest ' + secs[0].toFixed(1) + ' s, median ' + secs[secs.length >> 1].toFixed(1) + ' s, longest ' + secs[secs.length - 1].toFixed(1) + ' s');
if (LIST) {
  for (const x of filledAll) {
    console.log('\n[' + x.i + '] ' + x.host + ' ' + x.kind + (x.adult ? ' (adult)' : '') + ' ~' + x.secs.toFixed(0) + 's  ' + fileOf[x.i]);
    for (const [who, t] of x.lines) console.log('   ' + who + ': ' + t);
  }
}
for (const w of warn) console.log('warning: ' + w);
if (errors.length) {
  console.log('\n' + errors.length + ' problem(s):');
  for (const e of errors) console.log('  ✗ ' + e);
  process.exit(1);
}
console.log('\nAll checks passed: no slurs or hate terms, every swear word bleepable, no duplicates or echoes, every placeholder known and filled.');
