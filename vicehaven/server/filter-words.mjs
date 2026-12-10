/*
 * filter-words.mjs — the word list behind the name and chat filters (filter.mjs reads it).
 *
 * Data only, and kept readable in a code review: each entry is a small pattern with its middle
 * masked, so nothing is spelled out in full. The pattern language (filter.mjs expands it):
 *   a letter      that letter in any disguise the filter knows: upper or lower case, repeated
 *                 ("aaa"), or a look-alike digit or symbol (a 4 @, i 1 ! |, o 0, s 5 $ z …)
 *   [ab]          one of these letters (the mask: 'f[u]ck' reads as what it stops)
 *   (ab|cd)       one of these groups of letters
 *   ?             the letter, [class] or (group) before it may be missing
 * A doubled letter needs at least two of it ('c[o]on' does not match "con").
 *
 * Three lists, by how they are matched:
 *   anywhere   starred wherever they appear, even inside a longer word ("bullsh*t")
 *   slurs      the same (slurs are never fine inside another word), kept apart so they can be read
 *              (and extended) as one group
 *   wholeWord  short ones that hide inside clean words ("class", "Scunthorpe", "grape"): starred
 *              only when they are the whole word, with the endings each entry lists
 * and `clean`: ordinary words that contain an `anywhere` or `slurs` entry; a match that lies inside
 * one of them is left alone.
 *
 * Mild words stay allowed, as in the rest of VICEHAVEN ("bloody", "damn", "crap", "hell", "bum").
 */

export const anywhere = [
  'f[u]ck', 'ph[u]ck', 'sh[i]t', 'b[i]tch', 'c[u]nt', 'b[a]stard', 'b[o]llock', 'tw[a]t',
  'a[s]shole', 'a[r]sehole', 'd[i]ckhead', 'kn[o]bhead', 'b[e]llend', 'sl[u]t', 'wh[o]re',
  'p[o]rn', 'd[i]ldo', 'j[i]z', 'c[o]cksuck', 'd[i]ckwad',
];

export const slurs = [
  'n[i]gg(a|ah|as|az|er|uh)', 'f[a]ggot', 'f[a]gg(ie|y)', 'r[e]tard', 'sp[a]stic', 'g[o]llywog',
  'sh[e]male', 'w[e]tback', 'r[a]ghead', 't[o]welhead', 'k[a]ffir', 'm[o]ngoloid',
];

export const wholeWord = [
  // swears and rude words
  'a[s]s(es)?', 'a[r]se(s)?', 'p[i]ss(ed|es|ing|er)?', 'pr[i]ck(s)?', 'd[i]ck(s)?', 'c[o]ck(s)?',
  'w[a]nk(s|er|ers|ing|ed|y)?', 't[o]sser(s)?', 'f[u]k(s|ing|in|ed|er|ers)?', 'f[u]q', 'b[o]ob(s|ies)?',
  't[i]ts', 't[i]tt(y|ies)', 's[e]x(y|ier|iest)?', 'p[e]nis(es)?', 'v[a]gina(s)?', 'c[u]m(s|ming)?',
  'h[o]rny', 'n[u]de(s)?', 'n[u]dez', 'r[a]pe(s|d|ist|ists)?', 'p[u]ss(y|ies)', 's[h]ag(s|ged|ging)?',
  'm[i]lf(s)?', 'k[y]s', 'p[e]do(s|phile|philes)?', 'p[a]edo(s|phile|philes)?',
  // slurs that hide inside clean words ("spice", "Pakistan", "raccoon", "among", "homework" …)
  'f[a]g(s)?', 'sp[a]z(z|zy|zes)?', 'sp[i]c(s)?', 'ch[i]nk(s)?', 'k[i]ke(s)?', 'g[o]ok(s)?', 'w[o]g(s)?',
  'p[a]ki(s)?', 'c[o]on(s)?', 'tr[a]nn(y|ies)', 'd[y]ke(s)?', 'h[o]mo(s)?', 'm[o]ng(s)?',
  'n[e]gro(s|es)?', 'g[y]ppo(s)?', 'p[i]key(s)?', 'b[e]aner(s)?',
];

export const clean = ['scunthorpe', 'shiitake', 'shitake', 'snigger', 'niggard', 'retardant'];
