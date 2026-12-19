/*
 * filter.mjs — the name and chat filters (MP_DESIGN.md §4.5). Pure functions, no platform code.
 *
 * Chat:  normalise (NFKC; control, zero-width and bidi characters out; stacked accents cut back),
 *        trim, cut to 120 characters, then
 *        1. personal details starred whole: links, e-mail addresses (also "at … dot com"),
 *           phone numbers (7+ digits with spaces, dots, dashes or brackets), @handles;
 *        2. swears and slurs starred, first letter kept ("f***"). Matching runs on a folded copy
 *           of the text that maps back to the original characters: lower case, look-alike letters
 *           from other alphabets folded, accents dropped, l33t digits and symbols matched as the
 *           letters they stand for, repeated letters matched ("fuuuck"), separators and emoji
 *           inside a word dropped ("f.u.c.k", "f_u-c*k"), runs of single letters joined ("f u c k"),
 *           and two or three pieces split by spaces joined when they make up the word exactly
 *           ("fu cking", "sh it", "kill your self"). Small capitals, IPA, Armenian and flag letters
 *           are folded too ("ꜰᴜᴄᴋ", "fսck", "🇫🇺🇨🇰").
 *           Short words that hide inside clean ones ("class", "Scunthorpe") match only as whole
 *           words (filter-words.mjs `wholeWord`), with digits or a few stock bits round them
 *           ("Coon7", "xXfagXx", "fagboy"); `clean` lists clean words that contain a longer one.
 * Names: letters, digits, space, _ and - only (accents dropped), 3–16 characters, the swear
 *        filter (also across CamelCase and underscores) and `nameOnly`, phone numbers starred; more
 *        than half stars, too short, or "Player <n>" (the server's own name for a player without
 *        one), and the name becomes "Player <id>". dedupeName adds " 2", " 3" ….
 */

import * as WORDS from './filter-words.mjs';

// ---------------------------------------------------------------------------------------------
// The pattern language of filter-words.mjs → regular expressions over the folded text.

/** What each letter may look like in the folded (lower-case) text. */
const LOOKS = {
  a: 'a4@', b: 'b8', e: 'e3', g: 'g9', i: 'i1!|', l: 'l1|', o: 'o0', s: 's5$z', t: 't7+', u: 'uv',
};
/** Characters that can be part of a word in the folded text (letters and their look-alikes). */
const WORD_CHARS = new Set('abcdefghijklmnopqrstuvwxyz0123456789@$!|+');

function classOf(letters) {
  let set = '';
  for (const ch of letters) set += LOOKS[ch] || ch;
  let out = '';
  for (const ch of new Set(set)) out += /[\]\\^-]/.test(ch) ? '\\' + ch : ch;
  return '[' + out + ']';
}

/** Expand one pattern ('n[i]gg(a|er)') into a regular-expression source. */
export function patternSource(pattern) {
  let i = 0;
  function seq(stopAt) {
    let out = '';
    while (i < pattern.length && !stopAt.includes(pattern[i])) {
      const ch = pattern[i];
      let atom;
      if (ch === '[') {
        const end = pattern.indexOf(']', i);
        if (end < 0) throw new Error('filter-words: unclosed [ in ' + pattern);
        atom = '(?:' + classOf(pattern.slice(i + 1, end)) + ')+';
        i = end + 1;
      } else if (ch === '(') {
        i++;
        const alts = [seq('|)')];
        while (pattern[i] === '|') {
          i++;
          alts.push(seq('|)'));
        }
        if (pattern[i] !== ')') throw new Error('filter-words: unclosed ( in ' + pattern);
        i++;
        atom = '(?:' + alts.join('|') + ')';
      } else if (/[a-z]/.test(ch)) {
        atom = '(?:' + classOf(ch) + ')+';
        i++;
      } else {
        throw new Error('filter-words: unexpected "' + ch + '" in ' + pattern);
      }
      if (pattern[i] === '?') {
        atom = '(?:' + atom + ')?';
        i++;
      }
      out += atom;
    }
    return out;
  }
  const src = seq('');
  if (i !== pattern.length) throw new Error('filter-words: stray ) in ' + pattern);
  return src;
}

// Digits or stock bits round a whole word ("Coon7", "xXfagXx", "fagboy"): filter-words.mjs `affixes`.
const BEFORE = '(?:[0-9]|' + WORDS.affixes.before.join('|') + ')*';
const AFTER = '(?:[0-9]|' + WORDS.affixes.after.join('|') + ')*';
// Captures: 1 what is before the word, 2 the word (only the word is starred: "C***7", "f**boy").
const affixed = (p) => ({ p, re: new RegExp('^(' + BEFORE + ')(' + patternSource(p) + ')' + AFTER + '$') });

const LIST = {
  anywhere: [...WORDS.anywhere, ...WORDS.slurs].map((p) => ({ p, re: new RegExp(patternSource(p), 'g') })),
  whole: WORDS.wholeWord.map(affixed),
  names: WORDS.nameOnly.map(affixed),
  // Also tried inside joined single-letter runs ("u r a d i c k"), where nobody writes clean words.
  wholeIn: WORDS.wholeWord.map((p) => ({ p, re: new RegExp(patternSource(p), 'g') })),
  clean: WORDS.clean.map((w) => w.toLowerCase()),
  cleanPieces: new Set(WORDS.cleanPieces),
};

// ---------------------------------------------------------------------------------------------
// Normalising.

/** Look-alike letters from other alphabets (Cyrillic, Greek) → Latin, after lower-casing. */
const CONFUSABLE = {
  'а': 'a', 'в': 'b', 'е': 'e', 'ё': 'e', 'з': '3', 'і': 'i', 'ї': 'i', 'ј': 'j', 'к': 'k', 'м': 'm',
  'н': 'h', 'о': 'o', 'п': 'n', 'р': 'p', 'с': 'c', 'т': 't', 'у': 'y', 'х': 'x', 'ѕ': 's', 'ԁ': 'd',
  'ɡ': 'g', 'ӏ': 'l', 'ь': 'b', 'α': 'a', 'β': 'b', 'ε': 'e', 'η': 'n', 'ι': 'i', 'κ': 'k', 'ν': 'v',
  'ο': 'o', 'ρ': 'p', 'τ': 't', 'υ': 'u', 'χ': 'x', 'γ': 'y', 'ς': 's', 'σ': 'o', 'ω': 'w',
  'һ': 'h', 'ԛ': 'q', 'ԝ': 'w', 'ү': 'y', 'г': 'r', 'ꙇ': 'i',
  // small capitals (NFKC leaves them alone): "ꜰᴜᴄᴋ", "sʜɪᴛ"
  'ᴀ': 'a', 'ʙ': 'b', 'ᴄ': 'c', 'ᴅ': 'd', 'ᴇ': 'e', 'ꜰ': 'f', 'ɢ': 'g', 'ʜ': 'h', 'ɪ': 'i', 'ᴊ': 'j',
  'ᴋ': 'k', 'ʟ': 'l', 'ᴍ': 'm', 'ɴ': 'n', 'ᴏ': 'o', 'ᴘ': 'p', 'ꞯ': 'q', 'ʀ': 'r', 'ꜱ': 's', 'ᴛ': 't',
  'ᴜ': 'u', 'ᴠ': 'v', 'ᴡ': 'w', 'ʏ': 'y', 'ᴢ': 'z',
  // Latin and IPA letters that keep their own shape: "ƒuck"
  'ƒ': 'f', 'ɑ': 'a', 'ɐ': 'a', 'ɓ': 'b', 'ƈ': 'c', 'ɔ': 'c', 'ɗ': 'd', 'ɖ': 'd', 'ə': 'e', 'ɛ': 'e',
  'ɠ': 'g', 'ɦ': 'h', 'ɨ': 'i', 'ɩ': 'i', 'ı': 'i', 'ɟ': 'j', 'ƙ': 'k', 'ɫ': 'l', 'ɭ': 'l', 'ł': 'l',
  'ɱ': 'm', 'ɲ': 'n', 'ɳ': 'n', 'ŋ': 'n', 'ɵ': 'o', 'ø': 'o', 'ƥ': 'p', 'ʠ': 'q', 'ɽ': 'r', 'ʂ': 's',
  'ʈ': 't', 'ƭ': 't', 'ʉ': 'u', 'ʋ': 'v', 'ƴ': 'y', 'ʐ': 'z', 'ʑ': 'z', 'ȥ': 'z', 'đ': 'd', 'ħ': 'h',
  // Armenian and Cherokee look-alikes: "fսck"
  'ս': 'u', 'օ': 'o', 'ց': 'g', 'հ': 'h', 'ո': 'n', 'ռ': 'n', 'զ': 'q', 'ա': 'w', 'ꮪ': 's', 'ꭺ': 'a',
};
// Emoji: between letters they are dropped like dots ("f🙂u🙂c🙂k"); folded to a joiner.
const EMOJI = /\p{Extended_Pictographic}/u;

/** NFKC; control characters to spaces; zero-width, bidi and other format characters out; stacked marks cut to one. */
export function normalise(text) {
  return String(text)
    .normalize('NFKC')
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ')
    .replace(/[\p{Cf}͏ᅟᅠㅤﾠ]/gu, '')
    .replace(/(\p{M})\p{M}+/gu, '$1');
}

/** Cut to n characters (code points, so a pair is never split). */
function cut(text, n) {
  const cps = Array.from(text);
  return cps.length > n ? cps.slice(0, n).join('') : text;
}

/** One character, folded: lower case, accents dropped, look-alikes folded. '' for a mark. */
function foldChar(ch) {
  const cp = ch.codePointAt(0);
  if (cp > 0xffff) {
    // Flag letters (🇫🇺🇨🇰) and squared or circled capitals (🄵, 🅕, 🅵) are letters; emoji join.
    if (cp >= 0x1f1e6 && cp <= 0x1f1ff) return String.fromCharCode(97 + cp - 0x1f1e6);
    for (const base of [0x1f130, 0x1f150, 0x1f170]) if (cp >= base && cp < base + 26) return String.fromCharCode(97 + cp - base);
    if (EMOJI.test(ch)) return '~';
  }
  let c = ch.toLowerCase();
  if (c.length !== 1) c = c[0];
  if (CONFUSABLE[c]) return CONFUSABLE[c];
  if (c > '\u007f') {
    const base = c.normalize('NFKD').replace(/\p{M}/gu, '');
    if (base.length === 1) c = base;
    else if (base.length === 0) return '';
  }
  return c;
}

// Separators: dropped between word characters ("f.u.c.k"), and between the letters of a run of
// single letters ("f u c k"). Names add '_' and '-' as word breaks (see fold()).
const JOINERS = new Set(['.', '_', '-', '*', '~', "'", '`', '’', '‘', '^', '"']);
const CONTRACTION = /^(?:re|ll|ve|s|t|d|m)(?![a-z0-9])/i;
const SPACERS = new Set([' ', '.', '_', '-', '*', '~', ',', '/', '\\', '’', "'", '`', '+', '=', ':', ';']);

/**
 * Fold text into tokens of word characters. Each token: { s: folded string, map: [original index of
 * each folded character], run: true when it was joined from single letters }.
 * opts.camel: break words at lower→Upper ("BigWord" → big word) and at _ and - (names).
 */
function fold(text, opts) {
  const camel = opts && opts.camel;
  // 1. Plain tokens: word characters, joined across JOINERS that sit between two word characters.
  const raw = [];
  let cur = null;
  const chars = Array.from(text); // code points
  const idx = []; //                  code point → UTF-16 index of its first unit
  {
    let u = 0;
    for (const c of chars) {
      idx.push(u);
      u += c.length;
    }
  }
  let prevLower = false;
  for (let k = 0; k < chars.length; k++) {
    const orig = chars[k];
    const f = foldChar(orig);
    if (f === '') continue; // a combining mark: invisible to matching
    const isWord = f.length === 1 && WORD_CHARS.has(f);
    if (isWord) {
      const isUpper = orig !== orig.toLowerCase();
      if (camel && cur && prevLower && isUpper) {
        raw.push(cur);
        cur = null;
      }
      if (!cur) cur = { s: '', map: [] };
      cur.s += f;
      cur.map.push(idx[k]);
      prevLower = !isUpper && /[a-z]/.test(f);
      continue;
    }
    prevLower = false;
    const joins = JOINERS.has(f) && !(camel && (f === '_' || f === '-'));
    if (cur && joins) {
      // Keep the token open only if a word character follows the run of joiners.
      let j = k + 1;
      while (j < chars.length && JOINERS.has(foldChar(chars[j]))) j++;
      const next = j < chars.length ? foldChar(chars[j]) : '';
      // An apostrophe before a contraction's ending ("who're", "it's") ends the word: "who're" is not a swear.
      const contraction = j === k + 1 && (f === "'" || f === '’') && CONTRACTION.test(text.slice(idx[j], idx[j] + 4));
      if (next.length === 1 && WORD_CHARS.has(next) && !contraction) {
        k = j - 1;
        continue;
      }
    }
    if (cur) raw.push(cur);
    cur = null;
    raw[raw.length] = { gap: f }; // a separator marker (for the single-letter rule)
  }
  if (cur) raw.push(cur);

  // 2. Runs of three or more single-letter tokens, separated only by SPACERS, become one token.
  //    `near`: the token before is only a few spaces away ("fu cking"), for the pieces rule.
  const tokens = [];
  let i = 0;
  let gaps = 0;
  let gapsOk = false;
  while (i < raw.length) {
    const t = raw[i];
    if (t.gap !== undefined) {
      gaps++;
      if (t.gap !== ' ') gapsOk = false;
      i++;
      continue;
    }
    const near = tokens.length > 0 && gapsOk && gaps >= 1 && gaps <= 3;
    gaps = 0;
    gapsOk = true;
    if (t.s.length === 1) {
      const run = [t];
      let j = i + 1;
      while (j < raw.length) {
        let k = j;
        let sawGap = false;
        while (k < raw.length && raw[k].gap !== undefined && SPACERS.has(raw[k].gap)) {
          k++;
          sawGap = true;
        }
        if (k < raw.length && raw[k].gap === undefined && raw[k].s.length === 1 && sawGap) {
          run.push(raw[k]);
          j = k + 1;
        } else break;
      }
      if (run.length >= 3) {
        tokens.push({ s: run.map((r) => r.s).join(''), map: run.flatMap((r) => r.map), run: true, near });
        i = j;
        continue;
      }
    }
    t.near = near;
    tokens.push(t);
    i++;
  }
  return tokens;
}

/** Endings an `anywhere` word may carry when it is split into pieces ("fu cking"). */
const PIECE_ENDINGS = new Set(['', 's', 'es', 'ed', 'er', 'ers', 'ing', 'in', 'y', 'ie', 'ies', 'z', 'a', 'head', 'face']);

/** Spans [startIndex, endIndex] (UTF-16, inclusive) of the original text to star, first letter kept. */
function wordSpans(text, opts) {
  const spans = [];
  const whole = opts && opts.names ? [...LIST.whole, ...LIST.names] : LIST.whole;
  const toks = fold(text, opts);
  // Two or three pieces split by spaces that make up a word exactly ("fu cking", "sh it", "puss y",
  // "kill your self"). An `anywhere` word must start at the first piece's start, reach into the last
  // piece and leave at most a plain ending, so "this hit" and "a bit chilly" stay clean.
  for (let k = 0; k + 1 < toks.length; k++) {
    let s = toks[k].s;
    let map = toks[k].map;
    let said = s;
    for (let n = 1; n <= 2 && k + n < toks.length && toks[k + n].near; n++) {
      const last = s.length;
      s += toks[k + n].s;
      said += ' ' + toks[k + n].s;
      map = map.concat(toks[k + n].map);
      if (LIST.cleanPieces.has(said)) continue;
      for (const { re } of whole) {
        const m = re.exec(s);
        if (m && m[1] === '' && m[2].length > last) spans.push([map[0], map[m[2].length - 1]]);
      }
      for (const { re } of LIST.anywhere) {
        re.lastIndex = 0;
        const m = re.exec(s);
        if (!m || m.index !== 0) continue;
        const end = m[0].length;
        if (end > last && PIECE_ENDINGS.has(s.slice(end)) && !insideClean(s, 0, end)) spans.push([map[0], map[end - 1]]);
      }
    }
  }
  for (const tok of toks) {
    const s = tok.s;
    const hits = [];
    // Anywhere (swears and slurs), unless inside a clean word.
    for (const { re } of LIST.anywhere) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(s))) {
        if (m[0].length === 0) {
          re.lastIndex++;
          continue;
        }
        if (!insideClean(s, m.index, m.index + m[0].length)) hits.push([m.index, m.index + m[0].length]);
      }
    }
    // Whole words: the token itself, or the token with stray !|+ at its ends.
    let a = 0;
    let b = s.length;
    while (a < b && '!|+'.includes(s[a])) a++;
    while (b > a && '!|+'.includes(s[b - 1])) b--;
    const core = s.slice(a, b);
    for (const { re } of whole) {
      let m = re.exec(s);
      if (m) hits.push([m[1].length, m[1].length + m[2].length]);
      else if (core !== s && core && (m = re.exec(core))) hits.push([a + m[1].length, a + m[1].length + m[2].length]);
    }
    if (tok.run) {
      for (const { re } of LIST.wholeIn) {
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(s))) {
          if (m[0].length === 0) {
            re.lastIndex++;
            continue;
          }
          hits.push([m.index, m.index + m[0].length]);
        }
      }
    }
    for (const [from, to] of hits) spans.push([tok.map[from], tok.map[to - 1]]);
  }
  return spans;
}

function insideClean(s, from, to) {
  for (const w of LIST.clean) {
    let at = s.indexOf(w);
    while (at >= 0) {
      if (at <= from && to <= at + w.length) return true;
      at = s.indexOf(w, at + 1);
    }
  }
  return false;
}

/** Star the given spans: every non-space character after the first of each span (one star a character). */
function starSpans(text, spans, keepFirst) {
  if (!spans.length) return text;
  const chars = text.split('');
  const high = (k) => /[\ud800-\udbff]/.test(chars[k] || '');
  for (const [a, b] of spans) {
    for (let k = keepFirst ? a + (high(a) ? 2 : 1) : a; k <= b && k < chars.length; k++) {
      if (chars[k] === '' || /\s/.test(chars[k])) continue;
      if (high(k)) chars[k + 1] = ''; // a surrogate pair is one character: one star
      chars[k] = '*';
    }
  }
  return chars.join('');
}

/**
 * Star swears and slurs in text (already normalised). opts.camel (names): also look at the words of
 * "BigWord" and "big_word" one by one, as well as the whole ("FuCk", "f_u_c_k").
 */
export function starWords(text, opts) {
  const names = opts && opts.names;
  const spans = wordSpans(text, names ? { names } : null);
  if (opts && opts.camel) spans.push(...wordSpans(text, opts));
  return starSpans(text, spans, true);
}

// ---------------------------------------------------------------------------------------------
// Personal details.

const TLD = '(?:com|net|org|co|uk|io|gg|tv|me|ly|xyz|app|info|biz|us|ca|au|de|fr|nl|eu|link|site|online|shop|live|store|club|fun|ru|cn|tk|ml|ga|cf|gq|top|ai|so|to|be|im|cc)';
const TLD_SPACED = '(?:com|net|org|co\\s*\\.\\s*uk|uk|io|xyz)';
const OPEN = '(?:\\(|\\[|\\{)?';
const CLOSE = '(?:\\)|\\]|\\})?';
const DOT = `\\s*${OPEN}\\s*dot\\s*${CLOSE}\\s*`;

const PERSONAL = [
  // e-mail addresses (before handles: they share the @); spaces round the @ only with a known ending
  /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi,
  new RegExp(`[a-z0-9._%+-]+\\s*@\\s*[a-z0-9-]+(?:\\.[a-z0-9-]+)*\\s*\\.\\s*${TLD}\\b`, 'gi'),
  // links
  /\b(?:https?|ftp):\/\/\S+/gi,
  /\bwww\s*\.\s*\S+/gi,
  new RegExp(`\\b[a-z0-9][a-z0-9-]*(?:\\.[a-z0-9-]+)*\\.${TLD}\\b(?:[/:?#]\\S*)?`, 'gi'),
  new RegExp(`\\b[a-z0-9][a-z0-9-]*(?:\\s+\\.\\s*|\\s*\\.\\s+)${TLD_SPACED}\\b(?:\\/\\S*)?`, 'gi'),
  // spelled out: "sam at mail dot com", "site dot com", "site (dot) co (dot) uk"
  new RegExp(`\\b[a-z0-9._-]+\\s*${OPEN}\\s*at\\s*${CLOSE}\\s*[a-z0-9-]+${DOT}(?:com|net|org|co|uk|io|me|xyz)\\b(?:${DOT}uk\\b)?`, 'gi'),
  new RegExp(`\\b[a-z0-9-]+${DOT}(?:com|net|org|co|uk|io|gg|tv|xyz|app)\\b(?:${DOT}uk\\b)?`, 'gi'),
];
// Phone numbers: 7 or more digits, with spaces, dots, dashes or brackets between, maybe a leading +.
const PHONE = /\+?\(?\d(?:[\s.\-()]{0,3}\d){6,}\)?/g;
// @handles of three or more characters.
const HANDLE = /(^|[^a-z0-9_])(@[a-z0-9_.]{3,})/gi;

function starWhole(text, re) {
  re.lastIndex = 0;
  return text.replace(re, (m) => m.replace(/\S/g, '*'));
}

function starPhones(text) {
  PHONE.lastIndex = 0;
  return text.replace(PHONE, (m) => {
    const digits = m.replace(/\D/g, '');
    if (/^[1-9]0+$/.test(digits)) return m; // a round number ("1000000 coins") is not a phone
    // One plain run of digits not starting with 0 and under 10 long is a score or an amount
    // ("scored 1234567"); a phone number has a leading 0 or +, separators, or 10 digits or more.
    if (/^\d+$/.test(m) && m[0] !== '0' && m.length < 10) return m;
    return m.replace(/\S/g, '*');
  });
}

/** Star links, e-mail addresses, phone numbers and @handles. */
export function starPersonal(text) {
  let out = text;
  for (const re of PERSONAL) out = starWhole(out, re);
  out = starPhones(out);
  HANDLE.lastIndex = 0;
  out = out.replace(HANDLE, (m, pre, h) => pre + h.replace(/\S/g, '*'));
  return out;
}

// ---------------------------------------------------------------------------------------------
// The two filters.

/** A chat line as everyone will see it ('' when nothing is left). */
export function filterChat(raw, max = 120) {
  if (typeof raw !== 'string') return '';
  let text = normalise(raw).replace(/\s+/g, ' ').trim();
  text = cut(text, max).trim();
  if (!text) return '';
  text = starPersonal(text);
  text = starWords(text);
  return text;
}

/**
 * A player's name as the world will show it: allowed characters only, 3–16 long, rude words starred,
 * or "Player <id>" (too short, nothing left, or more than half stars).
 */
export function cleanName(raw, id, min = 3, max = 16) {
  const fallback = 'Player ' + id;
  if (typeof raw !== 'string') return fallback;
  let name = normalise(raw)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '');
  // Look-alike letters to Latin (a Cyrillic "а" is an "a"), then only A-Z a-z 0-9 space _ -.
  name = Array.from(name)
    .map((c) => {
      const low = c.toLowerCase();
      const f = CONFUSABLE[low];
      if (!f) return c;
      return c !== low ? f.toUpperCase() : f;
    })
    .join('')
    .replace(/[^A-Za-z0-9 _-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (name.length > max) name = name.slice(0, max).trim();
  if (name.length < min) return fallback;
  // "Player 3" is how the server names a player without a name: nobody may pass for one.
  const plain = name.toLowerCase().replace(/[\s_-]/g, '');
  if (/^p[l1i|]+[a4]+y+[e3]+r+[0-9oils]*$/.test(plain)) return fallback;
  name = starPhones(name);
  name = starWords(name, { camel: true, names: true });
  const visible = name.replace(/\s/g, '');
  const stars = (visible.match(/\*/g) || []).length;
  if (stars * 2 > visible.length) return fallback;
  return name;
}

/**
 * Make a name unique in the world, case-insensitively: "Sam" taken → "Sam 2", "Sam 3" …, the base
 * cut so the whole stays within max. `taken` is a Set of lower-case names already in use.
 */
export function dedupeName(name, taken, max = 16) {
  if (!taken.has(name.toLowerCase())) return name;
  for (let n = 2; n < 1000; n++) {
    const tail = ' ' + n;
    const base = name.slice(0, max - tail.length).trim();
    const out = base + tail;
    if (!taken.has(out.toLowerCase())) return out;
  }
  return name;
}
