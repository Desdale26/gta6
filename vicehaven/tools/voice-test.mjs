/*
 * tools/voice-test.mjs — the cast and the voices (docs/dev/VOICES.md).
 *
 *   node vicehaven/tools/voice-test.mjs               run every check, print the Edge cast sheet
 *   node vicehaven/tools/voice-test.mjs --sheet       also write docs/dev/VOICE-CAST.md from the casting
 *   node vicehaven/tools/voice-test.mjs --lines N     show N sample lines before and after the text cleaner
 *
 * Nobody can hear Edge's voices here (headless Chromium has none), so this boots
 * the game once with a mocked speechSynthesis and swaps in real voice lists by
 * name: Edge on Windows 11 (its Online (Natural) voices, localService false, plus
 * David, Mark and Zira), the same list in reverse order, Edge with unknown and
 * non-English voices added, a short Edge list (4 natural voices), Chrome (Google
 * voices + desktop), desktop voices only, macOS (with joke voices) and none.
 * For each list it checks, through the game's own js/dialogue.js and
 * js/data/voice-cast.js:
 *   - every character with a gender got a voice of that gender (children of
 *     twelve and under a child voice where there is one: on Edge, always)
 *   - only natural voices when there are four or more; no unknown voice in a
 *     gendered part while a known one would do
 *   - nobody shares a voice with someone they talk with (a job, a taxi fare,
 *     a radio station, a hold-up, a street encounter...) on the Edge lists;
 *     the other lists print how many pairs had to share
 *   - the co-hosts on each station differ; Jay's voice is the same whatever
 *     order the browser lists the voices in
 *   - on air (the radio's hosts, adverts and callers, police and odd-job
 *     dispatch: heard over any job): no voice of theirs is shared with anyone
 *     in the story with a real part (25+ lines); dispatch never shares with
 *     anyone in a job that sets the police on Jay
 *   - speakers aged 60 and over have a mature voice wherever one is free in
 *     all their jobs; macOS's robotic and joke voices are never cast
 *   - prosody: on a natural voice every line of the script has pitch 0.97–1.03
 *   - the text cleaner on every line of the script and the radio (no stage
 *     directions, no shouted caps read as letters, no dashes or symbols) and
 *     on known cases (money, Mr, St., 1-ADAM-9, station numbers)
 *   - lines really play: subtitles, the utterances the mock receives (voice,
 *     pitch), long lines in pieces (the radio's too), Test voices, the Settings
 *     line, taxi fares by the script's description
 * ONE browser at a time on this machine (pgrep -f chrom).
 */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const pw = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const args = process.argv.slice(2);
const WRITE_SHEET = args.includes('--sheet');
const SAMPLE = args.includes('--lines') ? +args[args.indexOf('--lines') + 1] || 30 : 12;

// ------------------------------------------------------------ voice lists
const E = (n, loc, lang) => ({ name: `Microsoft ${n} Online (Natural) - English (${loc})`, lang, localService: false });
const EDGE_NATURAL = [
  ...['Ana', 'Andrew', 'Aria', 'Ava', 'Brian', 'Christopher', 'Emma', 'Eric', 'Guy', 'Jenny', 'Michelle', 'Roger', 'Steffan', 'AndrewMultilingual', 'AvaMultilingual', 'BrianMultilingual', 'EmmaMultilingual'].map((n) => E(n, 'United States', 'en-US')),
  E('Natasha', 'Australia', 'en-AU'), E('William', 'Australia', 'en-AU'), E('Clara', 'Canada', 'en-CA'), E('Liam', 'Canada', 'en-CA'),
  ...['Libby', 'Maisie', 'Ryan', 'Sonia', 'Thomas'].map((n) => E(n, 'United Kingdom', 'en-GB')),
  E('Sam', 'Hongkong', 'en-HK'), E('Yan', 'Hongkong', 'en-HK'), E('Connor', 'Ireland', 'en-IE'), E('Emily', 'Ireland', 'en-IE'),
  E('Neerja', 'India', 'en-IN'), E('NeerjaExpressive', 'India', 'en-IN'), E('Prabhat', 'India', 'en-IN'),
  E('Asilia', 'Kenya', 'en-KE'), E('Chilemba', 'Kenya', 'en-KE'), E('Abeo', 'Nigeria', 'en-NG'), E('Ezinne', 'Nigeria', 'en-NG'),
  E('Mitchell', 'New Zealand', 'en-NZ'), E('Molly', 'New Zealand', 'en-NZ'), E('James', 'Philippines', 'en-PH'), E('Rosa', 'Philippines', 'en-PH'),
  E('Luna', 'Singapore', 'en-SG'), E('Wayne', 'Singapore', 'en-SG'), E('Elimu', 'Tanzania', 'en-TZ'), E('Imani', 'Tanzania', 'en-TZ'),
  E('Leah', 'South Africa', 'en-ZA'), E('Luke', 'South Africa', 'en-ZA'),
];
const D = (n, loc, lang) => ({ name: `Microsoft ${n} - English (${loc})`, lang, localService: true });
const DESKTOP = [D('David', 'United States', 'en-US'), D('Mark', 'United States', 'en-US'), D('Zira', 'United States', 'en-US')];
const FOREIGN = [
  { name: 'Microsoft Denise Online (Natural) - French (France)', lang: 'fr-FR', localService: false },
  { name: 'Microsoft Conrad Online (Natural) - German (Germany)', lang: 'de-DE', localService: false },
  { name: 'Microsoft Katja Online (Natural) - German (Germany)', lang: 'de-DE', localService: false },
  { name: 'Microsoft Pablo - Spanish (Spain)', lang: 'es-ES', localService: true },
];
const LISTS = {
  edge: [...DESKTOP, ...EDGE_NATURAL, ...FOREIGN],
  edgeReversed: [...DESKTOP, ...EDGE_NATURAL, ...FOREIGN].reverse(),
  edgeUnknown: [
    ...FOREIGN, ...EDGE_NATURAL, ...DESKTOP,
    { name: 'Microsoft Zed Online (Natural) - English (United States)', lang: 'en-US', localService: false },
    { name: 'English United States', lang: 'en_US', localService: true },
  ],
  edgeShort: [...DESKTOP, E('Andrew', 'United States', 'en-US'), E('Aria', 'United States', 'en-US'), E('Guy', 'United States', 'en-US'), E('Jenny', 'United States', 'en-US')],
  chrome: [...DESKTOP, { name: 'Google Deutsch', lang: 'de-DE', localService: false }, { name: 'Google US English', lang: 'en-US', localService: false }, { name: 'Google UK English Female', lang: 'en-GB', localService: false }, { name: 'Google UK English Male', lang: 'en-GB', localService: false }],
  desktop: [...DESKTOP, D('Hazel', 'United Kingdom', 'en-GB'), D('George', 'United Kingdom', 'en-GB')],
  mac: ['Samantha|en-US', 'Alex|en-US', 'Daniel|en-GB', 'Karen|en-AU', 'Moira|en-IE', 'Tessa|en-ZA', 'Fred|en-US', 'Victoria|en-US', 'Rishi|en-IN', 'Bad News|en-US', 'Zarvox|en-US', 'Whisper|en-US', 'Albert|en-US', 'Junior|en-US', 'Kathy|en-US', 'Ralph|en-US', 'Eddy (English (US))|en-US', 'Flo (English (UK))|en-GB', 'Grandpa (English (US))|en-US', 'Grandma (English (US))|en-US', 'Thomas|fr-FR']
    .map((s) => ({ name: s.split('|')[0], lang: s.split('|')[1], localService: true })),
  none: [],
};

// ------------------------------------------------------------ the mock
function mock() {
  const listeners = [];
  class Voice {
    constructor(o) {
      this.name = o.name;
      this.lang = o.lang;
      this.voiceURI = o.name;
      this.localService = o.localService !== false;
      this.default = false;
    }
  }
  let cur = null;
  const synth = {
    speaking: false,
    pending: false,
    paused: false,
    spoken: [],
    list: [],
    getVoices() {
      return this.list.slice();
    },
    addEventListener(t, fn) {
      if (t === 'voiceschanged') listeners.push(fn);
    },
    removeEventListener() {},
    speak(u) {
      this.spoken.push({ text: u.text, voice: u.voice ? u.voice.name : null, pitch: u.pitch, rate: u.rate, volume: u.volume, lang: u.lang });
      cur = u;
      this.speaking = true;
      const ms = 20 + u.text.length * 2;
      setTimeout(() => {
        if (cur !== u) return;
        if (u.onstart) u.onstart({});
        if (u.onboundary) u.onboundary({ name: 'word', charIndex: 0 });
        setTimeout(() => {
          if (cur !== u) return;
          cur = null;
          this.speaking = false;
          if (u.onend) u.onend({ type: 'end' });
        }, ms);
      }, 5);
    },
    cancel() {
      const u = cur;
      cur = null;
      this.speaking = false;
      if (u && u.onerror) u.onerror({ type: 'error', error: 'interrupted' });
    },
    pause() {},
    resume() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  window.SpeechSynthesisUtterance = class {
    constructor(t) {
      this.text = t;
      this.pitch = 1;
      this.rate = 1;
      this.volume = 1;
      this.voice = null;
      this.lang = '';
    }
  };
  window.__setVoices = (list) => {
    synth.list = list.map((o) => new Voice(o));
    for (const f of listeners) f({});
    if (synth.onvoiceschanged) synth.onvoiceschanged({});
  };
}

// ------------------------------------------------------------ boot
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
p.on('pageerror', (e) => errs.push('PAGE ' + e.message));
p.on('console', (m) => { if (m.type() === 'error') errs.push('error: ' + m.text()); });
await p.addInitScript(mock);
await p.addInitScript(() => { try { localStorage.clear(); localStorage.setItem('vicehaven.settings.v1', JSON.stringify({ version: 1, graphics: { quality: 'low' } })); } catch (e) {} });
await p.goto('file://' + path.join(root, 'index.html'));
await p.waitForFunction(() => (window.VH && VH.game && VH.game.state === 'title') || (window.VHBoot && VHBoot.fatalShown), null, { timeout: 400000 });
if (await p.evaluate(() => !!(window.VHBoot && VHBoot.fatalShown))) {
  console.log('✗ the game did not boot: ' + errs.join(' | '));
  await b.close();
  process.exit(1);
}
await p.evaluate(() => { const g = VH.game; g.freeze(true); g.noAutoStory = true; g.noAutoSave = true; g.input.requestLock = () => Promise.resolve(false); g.newGame(); g.advance(3); });

let fails = 0;
let passes = 0;
const ok = (cond, what, detail) => {
  if (cond) passes++;
  else fails++;
  console.log((cond ? '✓ ' : '✗ ') + what + (detail ? '  ' + detail : ''));
};

// Every cast decision for one list, read back from the game.
async function castWith(name) {
  return p.evaluate(([list, name]) => {
    window.__setVoices(list);
    const d = VH.game.dialogue;
    const VC = VH.VoiceCast;
    const people = d._people();
    const plan = d._plan;
    const S = VH.Data.story;
    const chars = Object.assign({}, S.characters, S.dlc && S.dlc.characters);
    const R = VH.Data.radio;
    const rows = [];
    for (const id of Object.keys(people).sort()) {
      const e = plan && plan.byId.get(id);
      const c = chars[id] || {};
      const rv = Object.values(R.voices).find((v) => v.id === id);
      rows.push({
        id,
        name: c.name || (rv && rv.name) || (VC.PEOPLE[id] && VC.PEOPLE[id].name) || (d.cast[id] && d.cast[id].fullName) || (d.cast[id] && d.cast[id].name) || id,
        role: c.role || (rv ? 'Radio: ' + rv.name.toLowerCase() : ''),
        gender: people[id].gender,
        age: people[id].age,
        lines: (d._groups.lines[id] || 0),
        voice: e ? e.i.name : null,
        first: e ? e.i.first : null,
        vgender: e ? e.i.gender : null,
        vage: e ? e.i.age : null,
        accent: e ? e.i.accent : null,
        natural: e ? e.i.natural : null,
        known: e ? e.i.known : null,
        child: e ? e.i.child : null,
        family: e ? e.i.family : null,
        hand: (VC.HAND[id] || [])[0] || null,
      });
    }
    const nb = {};
    for (const [k, v] of d._groups.neighbours) nb[k] = [...v];
    const st = d.voiceStatus();
    return { name, rows, nb, air: [...d._groups.air], status: st, line: VH.Dialogue.voiceLine(st), use: plan ? plan.use.map((e) => e.i) : [], natural: plan ? plan.natural : 0 };
  }, [LISTS[name], name]);
}

const results = {};
for (const name of Object.keys(LISTS)) {
  const r = (results[name] = await castWith(name));
  const by = Object.fromEntries(r.rows.map((x) => [x.id, x]));
  const genders = new Set(r.use.filter((i) => i.known && !i.child).map((i) => i.gender));
  console.log(`\n== ${name}: ${r.use.length} voices used, ${r.natural} natural. Settings says: "${r.line}"`);
  if (!r.use.length) {
    ok(r.rows.every((x) => !x.voice), name + ': no voices, nobody cast (subtitles only)');
    continue;
  }
  // Gender (and children).
  const wrong = r.rows.filter((x) => x.voice && (x.gender === 'male' || x.gender === 'female') && x.vgender !== x.gender && !(x.child && x.age != null && x.age <= 12) && genders.has(x.gender));
  ok(!wrong.length, name + ': everyone has a voice of their gender', wrong.map((x) => x.id + '→' + x.first).join(' '));
  const kids = r.rows.filter((x) => x.age != null && x.age <= 12 && x.voice);
  const childVoices = r.use.filter((i) => i.child).length;
  if (childVoices) ok(kids.every((x) => x.child), name + ': children (' + kids.map((x) => x.id).join(', ') + ') have child voices', kids.filter((x) => !x.child).map((x) => x.id + '→' + x.first).join(' '));
  const adultsOnChild = r.rows.filter((x) => x.child && !(x.age != null && x.age <= 12));
  ok(!adultsOnChild.length, name + ': no grown-up has a child voice', adultsOnChild.map((x) => x.id).join(' '));
  if (r.natural >= 4) ok(r.rows.every((x) => !x.voice || x.natural), name + ': natural voices only');
  const unknownTaken = r.rows.filter((x) => x.voice && !x.known && (x.gender === 'male' || x.gender === 'female') && r.use.some((i) => i.known && i.gender === x.gender));
  ok(!unknownTaken.length, name + ': no unknown voice in a gendered part', unknownTaken.map((x) => x.id).join(' '));
  // Nobody shares a voice with somebody they talk with.
  const clashes = [];
  for (const x of r.rows) for (const o of r.nb[x.id] || []) if (by[o] && x.id < o && x.family && by[o].family === x.family && !(by[o].id in { horne: 1, horne_golf: 1, horne_robe: 1 } && x.id in { horne: 1, horne_golf: 1, horne_robe: 1 })) clashes.push(x.id + '/' + o + ' (' + x.first + ')');
  if (name.startsWith('edge') && name !== 'edgeShort') ok(!clashes.length, name + ': nobody shares a voice with anyone they talk with', clashes.slice(0, 20).join(' '));
  else console.log('· ' + name + ': ' + clashes.length + ' pairs who talk together share a voice (too few voices; the pitch tells them apart): ' + clashes.slice(0, 8).join(' ') + (clashes.length > 8 ? ' …' : ''));
  // Co-hosts.
  const R = { 0: ['dj_rex', 'dj_del'], 1: ['dj_benji', 'dj_shaz'], 2: ['dj_vern', 'dj_sable'] };
  for (const k of Object.keys(R)) {
    const [a, c] = R[k].map((id) => by[id]);
    const enough = r.use.filter((i) => i.known && i.gender === a.gender).length >= (a.gender === c.gender ? 2 : 1);
    if (enough) ok(a.family !== c.family, name + ': station ' + k + ' co-hosts differ', a.first + ' / ' + c.first);
  }
  // The adverts and callers never sound like a host.
  if (name === 'mac') {
    const bad = r.use.filter((i) => /^(albert|fred|junior|kathy|ralph|princess|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|bad news|zarvox|whisper)$/.test(i.first));
    ok(!bad.length && r.use.length >= 6, 'mac: no robotic (MacinTalk, Eloquence) or joke voice is cast', r.use.map((i) => i.first).join(' '));
  }
  if (name === 'edge') {
    const hosts = Object.values(R).flat().map((id) => by[id].family);
    const rv = r.rows.filter((x) => x.id.startsWith('rv_'));
    ok(rv.every((x) => !hosts.includes(x.family)), 'edge: no advert or caller voice is a host\'s', rv.filter((x) => hosts.includes(x.family)).map((x) => x.id).join(' '));
    const jayFam = by.jay.family;
    const share = r.rows.filter((x) => x.id !== 'jay' && x.family === jayFam);
    ok(!share.length, 'edge: Jay\'s voice is his alone', share.map((x) => x.id).join(' '));
    // On air: heard over any job, so nobody with a real part in the story shares a voice with it.
    const air = new Set(r.air);
    const said = (x) => x.lines + (x.id === 'horne' ? (by.horne_golf || { lines: 0 }).lines + (by.horne_robe || { lines: 0 }).lines : 0);
    const onAir = r.rows.filter((x) => air.has(x.id) && x.family);
    const real = [];
    const minor = [];
    for (const a of onAir) for (const x of r.rows) if (!air.has(x.id) && x.id !== 'radio_dj' && x.family === a.family) (said(x) >= 25 ? real : minor).push(a.id + '/' + x.id + '(' + said(x) + ')');
    ok(!real.length, 'edge: no voice on air (radio, dispatch) is anybody\'s with a real part in the story', real.join(' '));
    console.log('· edge: on air ' + onAir.map((x) => x.id + '=' + x.first).join(' ') + '; shared only with small parts: ' + minor.join(' '));
    const disp = by.DISPATCH;
    const heatJobs = (r.nb.DISPATCH || []).filter((o) => by[o] && by[o].family === disp.family);
    ok(['june', 'dot'].every((x) => (r.nb.DISPATCH || []).includes(x)) && !heatJobs.length, 'edge: dispatch (' + disp.first + ') shares no voice with anyone in a job that sets the police on Jay (June, Dot...)', heatJobs.join(' '));
    ok(by.radio_dj.family === by.dj_benji.family, 'edge: Benji\'s story line (radio_dj) is in Benji\'s voice', by.radio_dj.first + ' / ' + by.dj_benji.first);
    // The old: a mature voice wherever one is free in all their jobs. dj_vern is on air (the
    // mature voices are the main cast's); Father Ilunga keeps his Kenyan voice (VOICE-CAST.md).
    const mature = r.use.filter((i) => i.age === 'mature');
    const old = r.rows.filter((x) => x.age != null && x.age >= 60 && x.family);
    const young = [];
    const none = [];
    for (const x of old) {
      if (x.vage === 'mature') continue;
      const free = mature.filter((m) => m.gender === x.vgender && !(r.nb[x.id] || []).concat(['jay']).some((o) => by[o] && by[o].family === m.family)).map((m) => m.first);
      (free.length && !['dj_vern', 'ilunga'].includes(x.id) ? young : none).push(x.id + ' ' + x.age + '→' + x.first + (free.length ? ' (free: ' + free.join('/') + ')' : ''));
    }
    ok(!young.length, 'edge: ' + (old.length - young.length - none.length) + ' of ' + old.length + ' speakers aged 60+ have a mature voice; the rest have none free in their jobs', young.join(' '));
    console.log('· edge: aged 60+ without a mature voice: ' + none.join(', '));
    const missed = r.rows.filter((x) => x.hand && x.first !== x.hand.toLowerCase());
    console.log('· edge: ' + (Object.keys(r.rows).length) + ' speakers; hand-cast first choices kept: ' + r.rows.filter((x) => x.hand).length + ' of which ' + missed.length + ' took an alternative: ' + missed.map((x) => x.id + '→' + x.first).join(' '));
  }
}
ok(results.edge.rows.find((x) => x.id === 'jay').voice === results.edgeReversed.rows.find((x) => x.id === 'jay').voice, 'Jay\'s voice does not depend on the order of the list', results.edge.rows.find((x) => x.id === 'jay').voice);
const sameAll = results.edge.rows.every((x) => results.edgeReversed.rows.find((y) => y.id === x.id).voice === x.voice);
ok(sameAll, 'the whole cast is the same whatever the order of the list');

// ------------------------------------------------------------ in play (Edge)
const play = await p.evaluate(async (list) => {
  window.__setVoices(list);
  const g = VH.game;
  const d = g.dialogue;
  const synth = window.speechSynthesis;
  const S = VH.Data.story;
  const out = {};
  const wait = async (fn, ms) => {
    const t0 = performance.now();
    while (!fn() && performance.now() - t0 < ms) {
      g.advance(0.05);
      await new Promise((r) => setTimeout(r, 20));
    }
    return fn();
  };
  // Every line in the script, through the prosody, in the speaker's own voice.
  const lines = [];
  const seen = new Set();
  const walk = (o, depth = 0) => {
    if (!o || typeof o !== 'object' || seen.has(o) || depth > 30) return;
    seen.add(o);
    if (Array.isArray(o)) {
      if (o.length >= 2 && o.length <= 3 && typeof o[0] === 'string' && typeof o[1] === 'string' && /^[A-Za-z][A-Za-z0-9_]*$/.test(o[0])) {
        lines.push([o[0], o[1]]);
        return;
      }
      for (const x of o) walk(x, depth + 1);
      return;
    }
    for (const k of Object.keys(o)) if (k !== 'characters' && k !== 'places' && k !== 'texts') walk(o[k], depth + 1);
  };
  walk(S);
  for (const bt of VH.Data.radio.bits) for (const l of bt.lines) lines.push([(VH.Data.radio.hosts[l[0]] || VH.Data.radio.voices[l[0]] || { id: l[0] }).id, l[1]]);
  d.addCast(Object.assign({}, S.characters, S.dlc && S.dlc.characters));
  let n = 0;
  const badPitch = [];
  const badText = [];
  const rates = [1, 1];
  for (const [who, text] of lines) {
    const c = d.cast[who];
    if (!c || !c.voice || who === 'caption') continue;
    const v = d._voiceFor(who);
    const pr = d._prosody(text, c.voice, v);
    n++;
    if (pr.natural && (pr.pitch < 0.97 || pr.pitch > 1.03)) badPitch.push(who + ': ' + pr.pitch);
    rates[0] = Math.min(rates[0], pr.rate);
    rates[1] = Math.max(rates[1], pr.rate);
    const w = pr.words;
    const caps = (w.match(/\b[A-Z][A-Z'’]*[A-Z]\b/g) || []).filter((x) => !/^(VPD|TV|SUVS?|DJS?|PA|GPS|PR|PE|PD|PO|PS|MOT|VHR|GT|ATM|CCTV|CEO|ID|ER|ICU|VIP|UK|USA|HQ|ETA|DIY|BMX|RV|CD|DVD|LED|DNA|IOU|BBQ|HR|FM|GTO|VHS|ABC|NYPD|AC|SOS|MRI|EMT|EMS|QR|TBC|XL|UFO|DUI|OJ|PB|CI|MBT|RR|LR|PDW|LMG|DMR|RPG|GL|SMG)('S)?$/.test(x));
    if (/[()—–♪·&{}_]/.test(w) || caps.length || /\s-\s/.test(w) || /,\s*[,.]/.test(w)) badText.push([text, w]);
  }
  out.lines = n;
  out.badPitch = badPitch.slice(0, 10);
  out.nBadPitch = badPitch.length;
  out.badText = badText.slice(0, 10);
  out.nBadText = badText.length;
  out.rates = rates;
  // Sample of real lines, before and after.
  const pickLines = lines.filter(([w, t]) => /[A-Z]{2,}|—|\(|Mr|St\.|\d/.test(t) && w !== 'caption');
  out.sample = [];
  for (let i = 0; i < pickLines.length && out.sample.length < 400; i += Math.max(1, Math.floor(pickLines.length / 400))) out.sample.push([pickLines[i][1], d._sayable(d._clean(pickLines[i][1].replace(/\((beat|pause)\)/gi, ' … '), true))]);
  // Known cases.
  const say = (t) => d._sayable(d._clean(t, true));
  out.cases = [
    ['I AM NOT SCREAMING FOR YOU, FENELLA.', say('I AM NOT SCREAMING FOR YOU, FENELLA.')],
    ['DASHCAM AUDIO · UNIT 1-ADAM-9 · 30 SEPTEMBER', say('DASHCAM AUDIO · UNIT 1-ADAM-9 · 30 SEPTEMBER')],
    ["Is Mr. Augie in the box with Mrs. Augie?", say("Is Mr. Augie in the box with Mrs. Augie?")],
    ["Mr Pell, sit down.", say('Mr Pell, sit down.')],
    ["He lights a candle at St. Brigid's.", say("He lights a candle at St. Brigid's.")],
    ['Lot 17 went for $310. Bail $15,000. A $2.5m house. $3.50 a coffee.', say('Lot 17 went for $310. Bail $15,000. A $2.5m house. $3.50 a coffee.')],
    ['Harbor Heat 103.7, Pulse 96.4, VHR 88.1.', say('Harbor Heat 103.7, Pulse 96.4, VHR 88.1.')],
    ['LAMPS x2. GEAR STICK.', say('LAMPS x2. GEAR STICK.')],
    ["That's the rent! That's Birdie's—JAY. Just get it!", say("That's the rent! That's Birdie's—JAY. Just get it!")],
    ["He's going to hit us. He's going to—", say("He's going to hit us. He's going to—")],
    ['(a long pause) It\'s lemon.', say("(a long pause) It's lemon.")],
    ['♪ Leave it burning, leave it on ♪', say('♪ Leave it burning, leave it on ♪')],
    ['Brask & Marlow, No. 9, at 1:48 AM. OK?', say('Brask & Marlow, No. 9, at 1:48 AM. OK?')],
    ['The VPD and the TV people are here. THE VPD.', say('The VPD and the TV people are here. THE VPD.')],
    ["CI LUGNUT's payments. A Bastion MBT, a Kestrel RR and a Warden AH. AH!", say("CI LUGNUT's payments. A Bastion MBT, a Kestrel RR and a Warden AH. AH!")],
  ];
  // Strong language off: the words are not said at all.
  g.settings.set('accessibility.strongLanguage', false);
  out.clean = d._prosody('Get the fuck out of my shitty car.', d.cast.jay.voice, d._voiceFor('jay')).words;
  g.settings.set('accessibility.strongLanguage', true);
  out.uncut = d._prosody('Get the fuck out of my shitty car.', d.cast.jay.voice, d._voiceFor('jay')).words;
  // A scene line plays: subtitle on screen, one utterance in Jay's voice at pitch 1.
  g.settings.set('gameplay.voicedDialogue', true);
  synth.spoken.length = 0;
  let done = false;
  d.play([['jay', '(quietly) Right. Let\'s go.'], ['mae', 'You came BACK. Of course you came back!']], { mode: 'scene' }).then(() => (done = true));
  await wait(() => synth.spoken.length >= 1, 3000);
  out.sub = d.subText.textContent;
  out.subName = d.subName.textContent;
  await wait(() => done, 20000);
  out.played = synth.spoken.slice();
  out.done = done;
  // A long line goes in pieces, one onEnd at the end.
  synth.spoken.length = 0;
  done = false;
  const long = 'Three years. Three years I kept your plant alive, Jay, and it is a cactus, it needs nothing, and it still nearly died twice. I watered it on Sundays. I talked to it. I told it about my day, and my day was mostly you not being here. And then you walk in, today, and you say nice plant.';
  d.play([['mae', long]], { mode: 'ambient' }).then(() => (done = true));
  await wait(() => done, 30000);
  out.long = synth.spoken.map((s) => s.text);
  out.longDone = done;
  // Dispatch on the police radio.
  synth.spoken.length = 0;
  d.radio('DISPATCH', 'All units, 1-ADAM-9 in pursuit on Grand. Suspect vehicle is a red SUV.', true);
  out.dispatch = synth.spoken.slice();
  // Test voices.
  synth.spoken.length = 0;
  d.stop();
  d.testVoices();
  await wait(() => synth.spoken.length >= VH.VoiceCast.TEST_LINES.length, 8000);
  out.test = synth.spoken.slice();
  // Taxi fares: by the script's description; the two passengers differ.
  const fareVoice = (gender, age, seed, id) => {
    d.cast[id || 'passenger'] = { name: 'Fare', voice: { gender, age, seed, pitch: 1, rate: 1 } };
    const v = d._voiceFor(id || 'passenger');
    return v ? v.name : null;
  };
  out.fares = {
    cake: fareVoice('male', 45, 'The cake'),
    runaway: fareVoice('female', 12, 'The runaway'),
    runawayBoy: fareVoice('male', 12, 'The runaway'),
    lastFare: fareVoice('female', 78, 'Last fare'),
    prom1: fareVoice('male', 17, 'Prom'),
    prom2: fareVoice('female', 17, 'Prom2', 'passenger2'),
  };
  out.fareInfo = VH.VoiceCast.fare('The cake');
  out.firstFlight = VH.VoiceCast.fare('First flight');
  // The radio: a long line goes in pieces (some voices stop after ~15 s), and the bit carries on once.
  const rh = g.radioHosts;
  out.radioLong = null;
  if (rh && rh._utter) {
    synth.spoken.length = 0;
    d.stop();
    let nexts = 0;
    rh.cur = { station: 0, timer: null };
    const longR = 'Now, the council says the seagulls are a natural part of the harbour. Natural. So is rust, Gary. So is the tide coming in through the floor of the Dredge every spring. I have written to them eleven times about the gulls and they have written back once, and it was a leaflet about recycling. I recycled it. Into the sea.';
    rh._utter('dj_vern', longR, () => nexts++);
    // (no game.advance here: off the road, the hosts' update would take the bit off air)
    for (let t0 = performance.now(); !nexts && performance.now() - t0 < 20000; ) await new Promise((r) => setTimeout(r, 20));
    out.radioLong = { pieces: synth.spoken.map((x) => x.text.length), voices: [...new Set(synth.spoken.map((x) => x.voice))], nexts, len: longR.length };
    rh.cur = null;
  }
  return out;
}, LISTS.edge);

console.log('\n== in play (Edge list)');
ok(play.nBadPitch === 0, 'every line of the script (' + play.lines + ') on a natural voice has pitch 0.97–1.03', play.badPitch.join(' '));
ok(play.rates[0] >= 0.85 && play.rates[1] <= 1.31, 'pace stays between 0.85 and 1.3', play.rates.map((x) => x.toFixed(2)).join('–'));
ok(play.nBadText === 0, 'the text cleaner leaves no brackets, dashes, symbols or shouted caps (' + play.lines + ' lines)', play.badText.map((x) => JSON.stringify(x)).join('\n    '));
const expect = [
  [0, 'I Am Not Screaming For You, Fenella.'],
  [1, 'Dashcam Audio, Unit 1 Adam 9, 30 September'],
  [2, 'Is Mister Augie in the box with Missus Augie?'],
  [3, 'Mister Pell, sit down.'],
  [4, "He lights a candle at Saint Brigid's."],
  [5, 'Lot 17 went for 310 dollars. Bail 15,000 dollars. A 2.5 million dollars house. 3 dollars 50 a coffee.'],
  [6, 'Harbor Heat one oh three point seven, Pulse ninety-six point four, VHR eighty-eight point one.'],
  [7, 'Lamps times 2. Gear Stick.'],
  [8, "That's the rent! That's Birdie's, Jay. Just get it!"],
  [9, "He's going to hit us. He's going to..."],
  [10, "It's lemon."],
  [11, 'Leave it burning, leave it on'],
  [12, 'Brask and Marlow, number 9, at 1:48 a.m. Okay?'],
  [13, 'The VPD and the TV people are here. The VPD.'],
  [14, "CI Lugnut's payments. A Bastion MBT, a Kestrel RR and a Warden A.H. Ah!"],
];
for (const [i, want] of expect) ok(play.cases[i][1] === want, 'reads "' + play.cases[i][0] + '"', '→ "' + play.cases[i][1] + '"' + (play.cases[i][1] === want ? '' : ' (wanted "' + want + '")'));
ok(!/fuck|shit/i.test(play.clean) && /fuck/.test(play.uncut), 'strong language off: the words are left out of the voice', JSON.stringify(play.clean));
ok(play.subName === 'Jay' && /Let's go/.test(play.sub), 'a scene line shows its subtitle', play.subName + ': ' + play.sub);
ok(play.done && play.played.length === 2, 'a two-line scene speaks two utterances and finishes', play.played.map((s) => s.voice + ' p' + s.pitch + ' r' + s.rate.toFixed(2)).join(' | '));
ok(play.played.length === 2 && play.played[0].voice !== play.played[1].voice && play.played.every((s) => s.pitch === 1), 'Jay and Mae: two different natural voices at pitch 1');
ok(play.played.length === 2 && play.played[0].volume < play.played[1].volume, '(quietly) is softer than a shout');
ok(play.longDone && play.long.length >= 2 && play.long.join(' ').length > 250, 'a long line goes in pieces (' + play.long.length + ') and finishes', play.long.map((t) => t.length).join('+'));
ok(play.dispatch.length === 1 && /1 Adam 9/.test(play.dispatch[0].text) && /SUV/.test(play.dispatch[0].text), 'dispatch is spoken once, call sign in words', play.dispatch.map((s) => s.voice + ': ' + s.text).join(''));
ok(play.test.length >= 3 && new Set(play.test.map((s) => s.voice)).size === play.test.length, 'Test voices plays ' + play.test.length + ' cast members in different voices', play.test.map((s) => s.voice.replace(/^Microsoft | Online.*/g, '') + ': ' + s.text).join(' | '));
const F = play.fares;
ok(/Ana|Maisie/.test(F.runaway) && /Ana|Maisie/.test(F.runawayBoy), 'the twelve-year-old runaway fare has a child voice', F.runaway + ' / ' + F.runawayBoy);
ok(play.firstFlight && play.firstFlight.gender === 'male', 'taxi fare "First flight" ("I\'m a grandad") is a man');
ok(play.radioLong && play.radioLong.pieces.length >= 2 && play.radioLong.voices.length === 1 && play.radioLong.nexts === 1, 'a long radio line (' + (play.radioLong && play.radioLong.len) + ' characters) goes in pieces in one voice and the bit carries on once', JSON.stringify(play.radioLong));
ok(F.prom1 !== F.prom2 && play.fareInfo && play.fareInfo.gender === 'male', 'taxi fares by the script (the cake: a man); Prom\'s two passengers differ', Object.entries(F).map(([k, v]) => k + '=' + (v || '').replace(/^Microsoft | Online.*/g, '')).join(' '));

console.log('\n== the text cleaner, ' + SAMPLE + ' real lines');
for (const [a, c] of play.sample.slice(0, SAMPLE)) console.log('  ' + JSON.stringify(a) + '\n    → ' + JSON.stringify(c));

ok(!errs.length, 'no page errors', errs.slice(0, 5).join(' | '));
await b.close();

// ------------------------------------------------------------ the cast sheet
const ed = results.edge.rows;
const by = (name) => Object.fromEntries(results[name].rows.map((x) => [x.id, x]));
const ch = by('chrome');
const dk = by('desktop');
const short = (x) => (x && x.voice ? x.voice.replace(/^Microsoft /, '').replace(/ Online \(Natural\)/, '').replace(/ - English \((.*)\)$/, ' ($1)') : '-');
console.log('\n== the cast on Edge (' + ed.filter((x) => x.voice).length + ' speakers)');
for (const x of ed) console.log('  ' + x.id.padEnd(16) + (x.gender || '?').padEnd(7) + String(x.age ?? '').padEnd(4) + short(x).padEnd(34) + (x.name || ''));
if (WRITE_SHEET) {
  const sheet = fs.readFileSync(path.join(root, 'docs/dev/VOICE-CAST.md'), 'utf8').split('<!-- cast -->')[0];
  const rows = ed.map((x) => `| ${x.id} | ${(x.name || '').replace(/\|/g, '/')} | ${(x.role || '').replace(/\|/g, '/')} | ${x.gender || '?'}${x.age != null ? ', ' + x.age : ''} | ${x.lines} | **${short(x)}**${x.hand && x.first === x.hand.toLowerCase() ? '' : x.hand ? ' (alt.)' : ' (pool)'} | ${short(ch[x.id])} | ${short(dk[x.id])} |`);
  const out = sheet + '<!-- cast -->\n\n| id | Name | Who | Gender, age | Lines | Edge (natural) | Chrome | Desktop only |\n|---|---|---|---|---|---|---|---|\n' + rows.join('\n') + '\n';
  fs.writeFileSync(path.join(root, 'docs/dev/VOICE-CAST.md'), out);
  console.log('\nwrote docs/dev/VOICE-CAST.md');
}
console.log(`\n${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
