#!/usr/bin/env node
/* tools/library-sort/kinds.js — the kinds layer. First built for Readfeed 190 (Jordan, 2026-12-02: "a round of work for word, phrase, sentence,
   clause of all kinds and subkinds for their families … capture multiple interpretations and meanings of every semantic unit, use the corpus");
   round 225 (Readfeed 225) added the chief count, so that the blob pool's drops add up: chief, rest, distinct and own on every kind, chiefUses and
   restUses on a word kind, each family's own total, and units.wRows and units.wUses in the head.

   Every kind of the Weaver's four systems (WeaverSortsTrees: 28 families, 374 kinds and subkinds) is read over the whole library with the
   Weaver's own rules (WeaverSortsRules, the same programs the Weaver's rows send to Readfeed), so the books say of each kind:
     n          how many pieces of the kind the library holds (sentences, clauses or phrases of the kind's family; of every family for a wide
                kind, one whose rule begins "all: "); for a word kind, how many rows (a row is one spelling under one tag; a wide word kind
                counts each spelling once, over every tag) and, in uses, how many times the library uses them;
     chief      how many of them this kind is the chief kind of. A piece passes as many kinds as its rules allow, so the n of a family's kinds
                add up to far more than the family holds, and a drop sized by n claims more inside a parent than the parent holds. The family's
                order of first claim is the guide's own written list (kinds.json, "chiefly": its level-2 codes, most specific first); the piece
                goes to the first kind of that list it passed, and then to the first of that kind's children it passed, in the Weaver's own
                order of the children. Only a piece of the family's own counts: a wide kind's chief is its own family's share, never its n. The
                chief of a family's level-2 kinds add up to the family's n, exactly. The layer records the list it was counted by, on the family;
     rest       for a kind with children, how many of its chief pieces no child takes: they stand under the kind and nowhere below it.
                Absent, not nought, when the children take them all;
     distinct   how many different texts stand there, not how many places — a count of copies is not a count of lines. A floor: two texts
                whose 32-bit hashes fall together count once;
     own        how many of its pieces come from the feed's own works (rf-wordnet the dictionary, rf-lines), which are data, not books;
     books      how many books hold one. For a word kind it is not a count of books: the word list counts books word by word, so it is the
                most books any one of its words stands in (Math.max over its rows) — not always the book count of its most used word;
     acts       the speech acts its pieces do, counted: the kind's interpretations, as the sorter read them (the unsorted stand under "-");
     forms      which family's pieces pass a wide kind (statements, questions …; main, subordinate …);
     gems       how sure the sorter was of the act of those pieces, 0 to 4. The gem is confidence in the speech act and in nothing else, never
                in the cut or the kind: sort_units.py's classify() returns the act with its confidence, and a heading returns no act and 0 by
                construction, not by doubt;
     samples    forty places, chosen at random across the books (three at most from any one book, the sorter's gem 2 or more of the act, 4–30
                words, the feed's own works and the distributors' notices left out), spread over the acts, each with its words, so a kind's card
                can show the kind in the books at once; the place (book, sentence, piece) opens the book there;
     words      for a word kind, its most used words, by their tag;
     chiefUses  for a word kind, chief is in rows and chiefUses in uses: the rows and the uses it is the chief kind of; rest and restUses the
                same for the rows its children leave it. A row stands under one family, by its tag, and under one kind of it, so the rows and the
                uses divide exactly — a word drop is sized by uses, so a rest in rows alone would lie.
   Each family carries its own total in the head (head.systems[i].families[j]): n for a family of pieces, rows and uses for a family of words,
   counted in the same walk and, for the sentences and the phrases, read back against library-catalog's own tallies over the same books;
   and chiefly, the order its kinds were counted by. head.units: s, c and p the pieces; w the different spellings over every row of the word
   list; wRows and wUses the rows the word families hold and their uses (a row never offered on its own, marked x, is in neither).
   head.round is the Readfeed round, head.weaver the Weaver whose rules were read (Readfeed's weaver-src carries its version), head.rules
   the rules' own version.
   The head of the file carries the tree (systems, families, kinds), each kind's rule, its program (so Readfeed can read any piece's kinds
   without the Weaver), the reason a kind has no rule, and the guide (tools/library-sort/kinds.json): what each family and kind is in a
   sentence, the ways a piece of it may be taken, and the taught order of a word kind's members.

   Readfeed 228 (the sorts as the main menu): the walk itself (parseUnits, tester, the claim) lives in kindswalk.js, which the later stages
   and the page's sorts worker load too, and the layer's head carries that file's sha as `walker`. Nothing else in the layer changes.
   The same walk now also writes the CHIEF stage, library-chief.units.gzt beside the kinds layer: for every book, how many pieces stand chiefly
   under every piece node (the 17 piece families, every kind with a rule, every rest that holds any), so the sorts home can count any set of
   books at once, list exactly a drop's number, and jump to its g-th place. Its head carries the book facets (kind of work, era, author,
   series, tradition), resolved once from bookmeta.json (written by bookmeta.js from the page itself), each book's facet values, and the
   library's node × act table. Summed over the books, every column is the kinds layer's own chief (or rest, or family n), exactly.

   Usage:  node kinds.js <index.html | decoded Weaver page> <works dir> <kinds.json> <out: library-kinds.units.gzt> [workers]
   The Weaver is read from Readfeed's #weaver-src blob (or from a decoded page); the works are the library (library-catalog, library-words,
   <key>.txt.gzt, <key>.units.gzt). [workers] threads walk the books, four unless told: over the 1,309 books, about a minute and a half on four
   (KINDS_LIMIT=12 in the environment walks only the first twelve, for a trial). The sample places depend on the share of books each worker
   walks, so the layer is the same file only at the same number of workers.
   CHIEF stage: written to <the out's folder>/library-chief.units.gzt, or to KINDS_CHIEF=<file>; KINDS_CHIEF=off leaves it out. The book
   facets come from KINDS_META=<file>, else tools/library-sort/bookmeta.json; without it the stage is left out, and says so. */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const KW = require('./kindswalk.js');                      // Readfeed 228: the one walker (parseUnits, tester, the claim), shared with the later stages and the page's sorts worker
const WALKER = require('crypto').createHash('sha256').update(fs.readFileSync(path.join(__dirname, 'kindswalk.js'))).digest('hex').slice(0, 8);   // Readfeed 228: its sha, in every head it builds

const RESERVOIR = 120, PER_BOOK = 3, SAMPLES = 40, GEM_MIN = 2, TEXT_MAX = 300;
const WORDS = { s: [4, 30], c: [4, 30], p: [2, 12] };
const SKIP = /project gutenberg|gutenberg-tm|\betexts?\b|\bsmall print\b/i;   // Readfeed's UNITS.SKIP: a distributor's notice inside the text
const POS = { N: /^(NN|PO)/, V: /^(VB|MD)/, J: /^JJ/, R: /^(RB|RP|WR)/, P: /^(PR|WP|EX)/, D: /^(DT|PD|WD)/, I: /^(IN|TO)/, C: /^CC/, U: /^UH/, M: /^CD/, X: /^(FW|SY|LS|\$|''|``|#)/ };   // Readfeed's UNITS.POS

function gunzip(file) { return zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'); }
function weaverSource(file) {                              // index.html (the #weaver-src blob) or a decoded Weaver page
  const s = fs.readFileSync(file, 'utf8');
  const m = /<script type="application\/octet-stream" id="weaver-src" data-weaver="([0-9.]+)">([\s\S]*?)<\/script>/.exec(s);
  if (m) return { version: m[1], html: Buffer.from(m[2].replace(/\s+/g, ''), 'base64').toString('utf8') };
  const v = /Weaver Volume II (\d+\.\d+) · the docked Weaver/.exec(s);
  return { version: v ? v[1] : '', html: s };
}
function iife(html, marker) {                              // the self-running function that holds the marker
  const i = html.indexOf(marker); if (i < 0) throw new Error('the Weaver has no ' + marker);
  const a = html.lastIndexOf('(function () {', i), b = html.indexOf('\n})();', i);
  return html.slice(a, b + 6);
}
function loadWeaver(file) {
  const src = weaverSource(file), win = {};
  new Function('window', iife(src.html, 'var T = window.WeaverSortsTrees = {};'))(win);
  new Function('window', iife(src.html, 'window.WeaverSortsRules = {'))(win);
  if (!win.WeaverSortsTrees || !win.WeaverSortsRules) throw new Error('the Weaver’s trees or rules did not load');
  const acts = {}, m = /\bACTS: (\[\["A1","Assertive"[^\n]*?\]\])/.exec(src.html);   // the acts' names, from the Weaver's own table
  if (m) try { JSON.parse(m[1]).forEach(a => { acts[a[0]] = a[1]; }); } catch (err) { /* the names stay codes */ }
  return { version: src.version, T: win.WeaverSortsTrees, RU: win.WeaverSortsRules, actNames: acts };
}
function tree(T, RU) {                                     // the kinds of the four systems, each with its family, unit and what the family is in the books
  const kinds = [], fams = [], systems = [];
  T.SYSTEMS.forEach(sys => { if (!sys.unit) return;
    const S = { code: sys.code, id: sys.id, unit: sys.unit, label: sys.label, short: sys.short, tip: sys.tip, families: [] }; systems.push(S);
    sys.families.forEach(f => {
      const what = sys.unit === 'w' ? (f.pos || f.code) : sys.unit === 'p' ? ((sys.rows && sys.rows[f.code]) || f.code) : f.code;
      const fam = { code: sys.code + '.' + f.code, short: f.code, sys: sys.code, unit: sys.unit, label: f.label, hint: f.hint || '', what, kinds: [] }; fams.push(fam); S.families.push(fam);
      f.e.forEach(e => { const sub = e[0].indexOf('.') >= 0, code = fam.code + '.' + e[0], o = RU.of(code);
        fam.kinds.push(code);
        kinds.push({ code, label: e[1], level: sub ? 3 : 2, up: sub ? fam.code + '.' + e[0].split('.')[0] : '', fam: fam.code, sys: sys.code, unit: sys.unit, what,
          rule: RU.RULES[code] || '', wide: !!(o && o.wide), prog: o ? o.prog : null, why: RU.WHY[code] || '' }); }); }); });
  return { kinds, fams, systems };
}
const tester = KW.tester;                                  // Readfeed 228: WeaverSortsRules.tester, without its own trimming, from kindswalk.js
function rand(seed) { let s = (seed >>> 0) || 7; return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; }; }
function hash(t) { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h; }
function hash32(t) {                                       // FNV-1a and a final mix: thirty-two bits that scatter like chance, so two texts fall together as seldom as chance allows
  let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); return (h ^ (h >>> 16)) >>> 0;
}
/* how many different texts a kind holds: the text's hash goes into an open table of its own, one to a kind. The piece's text is hashed once and
   offered to every kind it passed. A kind of m different texts falls short by about m²/2^33 — a hundred in a million, 2,900 in five million. */
function u32() { return { k: new Uint32Array(16), n: 0 }; }
function u32add(S, h) {
  if (h === 0) h = 0x9e3779b9;                             // nought marks an empty place in the table, so the one text that hashes to it stands elsewhere
  const m = S.k.length - 1; let i = h & m;
  for (;;) { const v = S.k[i]; if (v === h) return; if (v === 0) break; i = (i + 1) & m; }
  S.k[i] = h; S.n++;
  if (S.n * 5 > S.k.length * 3) { const old = S.k; S.k = new Uint32Array(old.length * 2); S.n = 0;   // the table doubles at three places in five
    for (let j = 0; j < old.length; j++) if (old[j]) u32add(S, old[j]); }
}
function u32out(S) { const a = new Uint32Array(S.n); let j = 0; for (let i = 0; i < S.k.length; i++) if (S.k[i]) a[j++] = S.k[i]; return a.sort(); }
function unite(parts) {                                    // the workers' sorted hashes, walked together: how many different texts in all
  const p = (parts || []).filter(a => a && a.length), at = new Array(p.length).fill(0);
  let n = 0, last = -1;
  for (;;) { let m = -1, v = 0;
    for (let i = 0; i < p.length; i++) if (at[i] < p[i].length && (m < 0 || p[i][at[i]] < v)) { m = i; v = p[i][at[i]]; }
    if (m < 0) return n; at[m]++; if (v !== last) { n++; last = v; } }
}
function chiefOrder(TR, guide) {                           // a family's order of first claim: the piece goes to the first kind of the list it passed, and then to that kind's first child it passed
  const byCode = {}; TR.kinds.forEach(k => { byCode[k.code] = k; });
  const order = {}, fell = [], odd = [];
  TR.fams.forEach(f => {
    const own = f.kinds.map(c => byCode[c]).filter(k => k.level === 2).map(k => k.code), said = (guide.families[f.code] || {}).chiefly;
    let list = [];
    if (!Array.isArray(said) || !said.length) { list = own.slice(); fell.push(f.code); }
    else {
      said.forEach(c => { const code = String(c).indexOf('.') < 0 ? f.code + '.' + c : String(c);
        if (own.indexOf(code) < 0) odd.push('of ' + f.code + ' names ' + code + ', which is not a kind of it'); else if (list.indexOf(code) < 0) list.push(code); });
      own.forEach(c => { if (list.indexOf(c) < 0) { list.push(c); odd.push('of ' + f.code + ' leaves out ' + c + ', so it claims last'); } });
    }
    order[f.code] = list.map(c => ({ code: c, kids: f.kinds.filter(x => byCode[x].up === c) }));   // the children in the Weaver's own order
  });
  return { order, fell, odd };
}
const parseUnits = KW.parseUnits;                          // Readfeed 228: Readfeed's unParse (with SP, the paragraph), from kindswalk.js
function countWords(t) { let n = 0, inw = false; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); const w = c > 32 && c !== 160; if (w && !inw) n++; inw = w; } return n; }

/* ---------- Readfeed 228: the CHIEF stage, library-chief.units.gzt ---------- */
/* line 1: the head (JSON); then one line a book, in the catalog's order: key \t sparse, where sparse is "d:n,d:n,…", d the base-36 distance of
   the column from the last column written (the first from -1, so d is never 0) and n the count in base 36; a book that holds nothing has an
   empty sparse. The head carries the columns (nodes), the books (keys), the book facets and each book's values of them (meta), and the
   library's node × act table (acts). Every column summed over the books is the kinds layer's chief of that kind (its rest for a ~rest, the
   family's n for a family), and the stage checks it before it writes. */
const CHIEF = {
  ERAS: [['bce', 'before 1 CE', -99999, 0], ['early', '1–1499', 1, 1499], ['1500', '1500–1799', 1500, 1799], ['1800', '1800–49', 1800, 1849],
    ['1850', '1850–99', 1850, 1899], ['1900', '1900–49', 1900, 1949], ['1950', '1950–99', 1950, 1999], ['2000', '2000 on', 2000, 99999], ['none', 'no year']],
  FEED: 'feed', OTHER: 'other', NO_AUTHOR: 'no author',
  FMT: 'line 1 this head; then one line a book, in the order of keys: key \t sparse, "d:n,d:n,…" with d the base-36 distance of the column (in nodes) from the last column written (the first from -1) and n the count in base 36, an empty sparse for a book that holds nothing. A column counts the pieces that stand chiefly under its node: a family every piece of it, a kind the pieces it is the chief kind of (its family\u2019s chiefly order, then the first child), a ~rest the chief pieces of its kind no child takes. Summed over the books a column is the kinds layer\u2019s chief (rest; a family\u2019s n). facets: work (the shelf kind, else the genre, else other; the feed\u2019s own works are feed), era [id, label, from, to], authors (the last is no author), series and trads [id, label, keys]; meta: one row a book, [work, era, author, series or -1, tradition (the smallest that holds it) or -1, year or null], indices into facets. acts: node \u2192 act \u2192 pieces, over the library (- the unsorted)'
};
function chiefMeta(keys, file) {                           // the book facets, resolved once from the page's own particulars (bookmeta.js)
  const M = JSON.parse(fs.readFileSync(file, 'utf8')), B = M.books || {};
  const workOf = k => /^rf-/.test(k) ? CHIEF.FEED : ((B[k] || {}).kind || (B[k] || {}).genre || CHIEF.OTHER);
  const nWork = {}; keys.forEach(k => { const w = workOf(k); nWork[w] = (nWork[w] || 0) + 1; });
  const work = (M.genres || []).filter(g => nWork[g]);    // the page's genre order first, then the other shelf kinds by size, then feed and other
  Object.keys(nWork).filter(w => work.indexOf(w) < 0 && w !== CHIEF.FEED && w !== CHIEF.OTHER).sort((a, b) => nWork[b] - nWork[a] || a.localeCompare(b)).forEach(w => work.push(w));
  work.push(CHIEF.FEED, CHIEF.OTHER);
  const yearOf = k => { const y = String((B[k] || {}).year || '').trim(); return /^-?\d+$/.test(y) ? +y : null; };
  const eraOf = y => { if (y === null) return CHIEF.ERAS.length - 1; for (let i = 0; i < CHIEF.ERAS.length - 1; i++) if (y >= CHIEF.ERAS[i][2] && y <= CHIEF.ERAS[i][3]) return i; return CHIEF.ERAS.length - 1; };
  const authors = Array.from(new Set(keys.map(k => String((B[k] || {}).author || '').trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'en')).concat([CHIEF.NO_AUTHOR]);
  const aIx = {}; authors.forEach((a, i) => { aIx[a] = i; });
  const has = new Set(keys), series = (M.series || []).map(s => [s[0], s[1], s[2].filter(k => has.has(k))]), trads = (M.trads || []).map(s => [s[0], s[1], s[2].filter(k => has.has(k))]);
  const meta = keys.map(k => { const y = yearOf(k), a = String((B[k] || {}).author || '').trim();
    let si = -1, ti = -1; series.forEach((s, i) => { if (si < 0 && s[2].indexOf(k) >= 0) si = i; });
    trads.forEach((s, i) => { if (s[2].indexOf(k) >= 0 && (ti < 0 || s[2].length < trads[ti][2].length)) ti = i; });
    return [work.indexOf(workOf(k)), eraOf(y), a ? aIx[a] : authors.length - 1, si, ti, y]; });
  const missing = keys.filter(k => !B[k]);
  return { facets: { work, era: CHIEF.ERAS, authors, series, trads }, meta, missing, made: M.made || '' };
}
function chiefStage(o) {
  const dest = process.env.KINDS_CHIEF === 'off' ? '' : (process.env.KINDS_CHIEF || path.join(path.dirname(o.out), 'library-chief.units.gzt'));
  if (!dest) { console.log('CHIEF: left out (KINDS_CHIEF=off)'); return; }
  const metaFile = process.env.KINDS_META || path.join(__dirname, 'bookmeta.json');
  if (!fs.existsSync(metaFile)) { console.error('CHIEF: left out: no book particulars at ' + metaFile + ' (node tools/library-sort/bookmeta.js writes them from the page)'); return; }
  const nA = o.cat.acts.length, A1 = nA + 1, nC = o.colsAll.length, sum = new Float64Array(nC), acts = new Float64Array(nC * A1), byKey = new Map();
  o.results.forEach(r => { r.rows.forEach(e => { const v = new Int32Array(e[1]); byKey.set(e[0], v); for (let c = 0; c < nC; c++) sum[c] += v[c]; });
    const a = new Int32Array(r.acts.buffer || r.acts); for (let i = 0; i < a.length; i++) acts[i] += a[i]; });
  const keep = []; o.colsAll.forEach((c, i) => { if (!/~rest$/.test(c) || sum[i] > 0) keep.push(i); });   // a rest that holds nothing anywhere is no column
  const nodes = keep.map(i => o.colsAll[i]);
  /* the check: every column against the kinds layer's own figures, before anything is written */
  const bad = [];
  keep.forEach(i => { const c = o.colsAll[i]; let want;
    if (/~rest$/.test(c)) { const base = c.replace(/~rest$/, ''); want = o.merged[base] ? (o.merged[base].chief - ((o.TR.kinds.filter(k => k.up === base)).reduce((s, k) => s + ((o.merged[k.code] && o.merged[k.code].chief) || 0), 0))) : null; }
    else if (o.famCount[c]) want = o.famCount[c].n; else want = o.merged[c] ? o.merged[c].chief : 0;
    if (want !== null && want !== sum[i]) bad.push(c + ' ' + sum[i] + ' against ' + want); });
  console.log(bad.length ? 'CHIEF: the columns do not add up to the layer: ' + bad.slice(0, 8).join(' · ') : 'CHIEF: every one of the ' + nodes.length + ' columns, summed over the books, is the layer\u2019s own chief, rest or family total, exactly');
  const F = chiefMeta(o.keys, metaFile);
  if (F.missing.length) console.log('CHIEF: ' + F.missing.length + ' books have no particulars in ' + metaFile + ' (' + F.missing.slice(0, 6).join(' ') + '): they stand under other, no year, no author');
  const actsOut = {};
  keep.forEach((i, j) => { const m = {}; let any = false; for (let a = 0; a < A1; a++) { const v = acts[i * A1 + a]; if (v) { m[a === nA ? '-' : o.cat.acts[a]] = v; any = true; } } if (any) actsOut[nodes[j]] = m; });
  const lines = []; let cells = 0;
  o.keys.forEach(k => { const v = byKey.get(k), parts = []; let last = -1;
    if (v) keep.forEach((i, j) => { if (v[i]) { parts.push((j - last).toString(36) + ':' + v[i].toString(36)); last = j; cells++; } });
    lines.push(k + '\t' + parts.join(',')); });
  const head = { v: 1, round: 228, weaver: o.W.version, rules: o.W.RU.VERSION, walker: WALKER, made: new Date().toISOString().slice(0, 10), books: o.keys.length, units: o.units,
    fmt: CHIEF.FMT, keys: o.keys, nodes, facets: F.facets, meta: F.meta, acts: actsOut, metaMade: F.made };
  const text = JSON.stringify(head) + '\n' + lines.join('\n') + '\n', gz = zlib.gzipSync(Buffer.from(text, 'utf8'), { level: 9 });
  fs.writeFileSync(dest, gz);
  const fam = nodes.filter(c => o.TR.fams.some(f => f.code === c)).length, rest = nodes.filter(c => /~rest$/.test(c)).length;
  console.log('CHIEF: written ' + dest + ': ' + gz.length + ' bytes (' + text.length + ' plain) · ' + nodes.length + ' columns (' + fam + ' families, ' + (nodes.length - fam - rest) + ' kinds, ' + rest + ' rests) · ' +
    cells + ' cells · ' + F.facets.work.length + ' kinds of work, ' + (F.facets.authors.length - 1) + ' authors, ' + F.facets.series.length + ' series, ' + F.facets.trads.length + ' traditions · ' + ((Date.now() - o.t0) / 1000).toFixed(0) + ' s');
}

/* ---------- the workers: each walks its share of the books ---------- */
if (!isMainThread) {
  const { weaver, works, keys, nActs, own, chief, cols } = workerData;
  const W = loadWeaver(weaver), TRW = tree(W.T, W.RU), K = TRW.kinds.filter(k => k.unit !== 'w' && k.prog);
  K.forEach((k, i) => { k.ix = i; k.test = tester(k.prog); });
  const wide = { s: [], c: [], p: [] }, ownOf = { s: {}, c: {}, p: {} }, lists = { s: {}, c: {}, p: {} };   // unit → what (form, ck, pt) → the kinds to try: the family's own, and every wide kind of the system
  K.forEach(k => { if (k.wide) wide[k.unit].push(k); else (ownOf[k.unit][k.what] = ownOf[k.unit][k.what] || []).push(k); });
  const listFor = (unit, what) => lists[unit][what] || (lists[unit][what] = (ownOf[unit][what] || []).concat(wide[unit]));
  const ixOf = {}; K.forEach(k => { ixOf[k.code] = k.ix; });
  const famOf = { s: {}, c: {}, p: {} };                 // the sorter's letter → the family that holds it, through the Weaver's own rows (its phrase P is PH.I, not PH.P)
  TRW.fams.forEach(f => { if (f.unit !== 'w') famOf[f.unit][f.what] = f.code; });
  const order = {};                                      // family → its order of first claim, as the places of the kinds this worker can test
  Object.keys(chief).forEach(fam => { order[fam] = chief[fam].filter(e => ixOf[e.code] !== undefined)
    .map(e => [ixOf[e.code], e.kids.map(c => ixOf[c]).filter(x => x !== undefined), e.kids.length > 0]); });   // Readfeed 228: + whether the kind has children at all (its rest)
  /* Readfeed 228, the CHIEF stage: each piece counted once under its family, once under its chief kind, and once under that kind's child or
     its rest, book by book (row) and, over the library, by the piece's act (acts: column × act, the unsorted at nActs) */
  const colOf = {}; cols.forEach((c, i) => { colOf[c] = i; });
  const colKind = K.map(k => colOf[k.code] !== undefined ? colOf[k.code] : -1), colRest = K.map(k => colOf[k.code + '~rest'] !== undefined ? colOf[k.code + '~rest'] : -1);
  const colFam = {}, colFamRest = {}; TRW.fams.forEach(f => { if (colOf[f.code] !== undefined) colFam[f.code] = colOf[f.code]; if (colOf[f.code + '~rest'] !== undefined) colFamRest[f.code] = colOf[f.code + '~rest']; });
  const A1 = nActs + 1, row = new Int32Array(cols.length), actsT = new Int32Array(cols.length * A1), rows = [], out2 = new Int32Array(2);
  const rec = (c, act) => { if (c < 0) return; row[c]++; actsT[c * A1 + (act < 0 || act >= nActs ? nActs : act)]++; };
  const tally = K.map(() => ({ n: 0, books: 0, chief: 0, own: 0, acts: new Int32Array(nActs + 1), gems: new Int32Array(5), forms: {}, res: [], cand: 0, dis: u32() }));
  const bookRes = K.map(() => ({ n: 0, keep: [] }));   // this book's own candidates, three at most, chosen at random
  let rnd = rand(1), ownSet = new Set(own), totals = { s: 0, c: 0, p: 0, fam: { s: {}, c: {}, p: {} } }, inBook = new Uint8Array(K.length);
  const mark = new Uint8Array(K.length), hits = new Int32Array(K.length), loose = {}, read = [];
  function take(ix, key, i, j, act, conf, what, text, h) {
    const t = tally[ix]; t.n++; t.acts[act < 0 ? nActs : act]++; t.gems[conf < 0 ? 0 : conf > 4 ? 4 : conf]++; t.forms[what] = (t.forms[what] || 0) + 1; inBook[ix] = 1; u32add(t.dis, h);
    if (ownSet.has(key)) { t.own++; return; }
    if (conf < GEM_MIN) return; const lim = WORDS[K[ix].unit], nw = countWords(text); if (nw < lim[0] || nw > lim[1] || SKIP.test(text)) return;
    const b = bookRes[ix]; b.n++; const item = [key, i, j, act, text.length > TEXT_MAX ? text.slice(0, TEXT_MAX - 1) + '…' : text];
    if (b.keep.length < PER_BOOK) b.keep.push(item); else { const r = Math.floor(rnd() * b.n); if (r < PER_BOOK) b.keep[r] = item; }
  }
  function claim(fam, got, act) {                         // the piece is given to one kind of its own family, and to one child of that kind (kindswalk.js chiefOf)
    if (fam && colFam[fam] !== undefined) rec(colFam[fam], act);   // Readfeed 228: the family's own column holds every piece of it
    if (KW.chiefOf(order[fam], mark, out2)) { const ix = out2[0], kid = out2[1];
      tally[ix].chief++; rec(colKind[ix], act);
      if (kid >= 0) { tally[kid].chief++; rec(colKind[kid], act); } else if (kid === KW.REST) rec(colRest[ix], act);
      for (let k = 0; k < got; k++) mark[hits[k]] = 0; return; }
    loose[fam || '-'] = (loose[fam || '-'] || 0) + 1;     // no kind of its own family took it: that family's drops would not add up to it
    if (fam && colFamRest[fam] !== undefined) rec(colFamRest[fam], act);
    for (let k = 0; k < got; k++) mark[hits[k]] = 0;
  }
  function flush() {                                      // the book's candidates go into the kind's reservoir with a random priority; the reservoir keeps the highest
    for (let ix = 0; ix < K.length; ix++) { const b = bookRes[ix], t = tally[ix]; if (inBook[ix]) { t.books++; inBook[ix] = 0; }
      if (!b.n) continue; t.cand += b.n;
      b.keep.forEach(it => { const p = rnd(); if (t.res.length < RESERVOIR) t.res.push([p, it]); else { let m = 0; for (let k = 1; k < t.res.length; k++) if (t.res[k][0] < t.res[m][0]) m = k; if (t.res[m][0] < p) t.res[m] = [p, it]; } });
      b.n = 0; b.keep = []; }
  }
  let done = 0;
  for (const key of keys) {
    let U = null, T = '';
    try { U = parseUnits(gunzip(path.join(works, key + '.units.gzt'))); T = gunzip(path.join(works, key + '.txt.gzt')); } catch (err) { U = null; }
    if (!U || !T) { done++; continue; }
    rnd = rand(hash(key)); read.push(key); row.fill(0);
    const famS = totals.fam.s, famC = totals.fam.c, famP = totals.fam.p;   // the family's own total, counted on the sorter's own letter, piece by piece
    totals.s += U.n;
    for (let i = 0; i < U.n; i++) { const what = String.fromCharCode(U.SF[i]), fam = famOf.s[what]; famS[what] = (famS[what] || 0) + 1;
      const L = listFor('s', what); if (!L.length) { claim(fam, 0, U.SA[i]); continue; }
      const text = T.slice(U.S0[i], U.S0[i] + U.SL[i]).replace(/\s+/g, ' ').trim(), h = hash32(text); let got = 0;
      for (let k = 0; k < L.length; k++) if (L[k].test(text)) { const ix = L[k].ix; mark[ix] = 1; hits[got++] = ix; take(ix, key, i, -1, U.SA[i], U.SC[i], what, text, h); }
      claim(fam, got, U.SA[i]); }
    const C = U.C; let ci = -1, cs = -1;
    totals.c += C.length / 6;
    for (let j = 0; j < C.length; j += 6) { const i = C[j], what = String.fromCharCode(C[j + 3]), fam = famOf.c[what], L = listFor('c', what); if (i !== cs) { cs = i; ci = 0; } else ci++;
      famC[what] = (famC[what] || 0) + 1; if (!L.length) { claim(fam, 0, C[j + 4]); continue; }
      const text = T.slice(C[j + 1], C[j + 1] + C[j + 2]).replace(/\s+/g, ' ').trim(), h = hash32(text); let got = 0;
      for (let k = 0; k < L.length; k++) if (L[k].test(text)) { const ix = L[k].ix; mark[ix] = 1; hits[got++] = ix; take(ix, key, i, ci, C[j + 4], C[j + 5], what, text, h); }
      claim(fam, got, C[j + 4]); }
    const P = U.P; let pi = -1, ps = -1;
    totals.p += P.length / 4;
    for (let j = 0; j < P.length; j += 4) { const i = P[j], what = String.fromCharCode(P[j + 3]), fam = famOf.p[what], L = listFor('p', what); if (i !== ps) { ps = i; pi = 0; } else pi++;
      famP[what] = (famP[what] || 0) + 1; if (!L.length) { claim(fam, 0, U.SA[i]); continue; }
      const text = T.slice(P[j + 1], P[j + 1] + P[j + 2]).replace(/\s+/g, ' ').trim(), h = hash32(text); let got = 0;
      for (let k = 0; k < L.length; k++) if (L[k].test(text)) { const ix = L[k].ix; mark[ix] = 1; hits[got++] = ix; take(ix, key, i, pi, U.SA[i], U.SC[i], what, text, h); }
      claim(fam, got, U.SA[i]); }   // a phrase has no act of its own and takes its sentence's
    rows.push([key, row.slice()]);                         // Readfeed 228: this book's chief, column by column
    flush(); done++; if (done % 25 === 0) parentPort.postMessage({ progress: done });
  }
  const out = [], hand = [];                              // the hashes travel as their own buffers, so the main thread takes them without a copy
  for (let ix = 0; ix < K.length; ix++) { const t = tally[ix], dis = u32out(t.dis); t.dis = null;
    out.push({ code: K[ix].code, n: t.n, books: t.books, chief: t.chief, own: t.own, acts: Array.from(t.acts), gems: Array.from(t.gems), forms: t.forms, res: t.res, cand: t.cand, dis });
    hand.push(dis.buffer); }
  rows.forEach(r => hand.push(r[1].buffer)); hand.push(actsT.buffer);
  parentPort.postMessage({ done: true, totals, loose, read, tally: out, rows, acts: actsT }, hand);
} else

/* ---------- the main thread: the words, the workers, the file ---------- */
(async function main() {
  const [weaver, works, guideFile, out] = process.argv.slice(2), workers = Math.max(1, +process.argv[6] || 4);
  if (!weaver || !works || !guideFile || !out) { console.error('usage: node kinds.js <index.html|weaver page> <works dir> <kinds.json> <out .units.gzt> [workers]'); process.exit(2); }
  const t0 = Date.now(), W = loadWeaver(weaver), TR = tree(W.T, W.RU), guide = JSON.parse(fs.readFileSync(guideFile, 'utf8'));
  const cat = JSON.parse(gunzip(path.join(works, 'library-catalog.units.gzt'))), own = Object.keys(cat.books).filter(k => /^rf-/.test(k));
  const keys = process.env.KINDS_LIMIT ? Object.keys(cat.books).slice(0, +process.env.KINDS_LIMIT) : Object.keys(cat.books);   // KINDS_LIMIT=20: a trial on the first books
  console.log('Weaver ' + W.version + ' · rules ' + W.RU.VERSION + ' · ' + TR.fams.length + ' families · ' + TR.kinds.length + ' kinds · ' + keys.length + ' books · ' + workers + ' workers');
  TR.kinds.forEach(k => { const g = guide.kinds[k.code]; if (!g) console.log('  the guide says nothing of ' + k.code + ' (' + k.label + ')'); });
  Object.keys(guide.kinds).forEach(c => { if (!TR.kinds.some(k => k.code === c)) console.log('  the guide names a kind the Weaver has not: ' + c); });
  Object.keys(guide.families).forEach(c => { if (!TR.fams.some(f => f.code === c)) console.log('  the guide names a family the Weaver has not: ' + c); });
  const CH = chiefOrder(TR, guide);
  if (CH.fell.length) console.error('  the guide sets no chiefly order for ' + CH.fell.length + ' of ' + TR.fams.length + ' families (' + CH.fell.join(' ') + '): the Weaver’s own order of the kinds stands in');
  CH.odd.forEach(s => console.error('  the chiefly order ' + s));

  /* the word kinds: the word list, read with the kind's rule (a wide kind reads every tag, a word standing once under its most used tag) */
  const wraw = gunzip(path.join(works, 'library-words.units.gzt')), wl = wraw.indexOf('\n'), rows = wraw.slice(wl + 1).split('\n').filter(Boolean).map(l => l.split('\t'));
  const wordKinds = {}, wTest = {}, seenWord = new Set(); let nWords = 0;
  rows.forEach(r => { if (!seenWord.has(r[0])) { seenWord.add(r[0]); nWords++; } });
  TR.kinds.filter(k => k.unit === 'w').forEach(k => {
    const o = { code: k.code, n: 0, uses: 0, books: 0, acts: {}, words: [], chief: 0, chiefUses: 0 }; wordKinds[k.code] = o; if (!k.prog) return;
    const test = tester(k.prog), rx = POS[k.what], once = new Set(), top = []; wTest[k.code] = test;
    rows.forEach(r => { if (r[8] === 'x') return; const w = r[0]; if (k.wide) { if (once.has(w)) return; } else if (!rx || !rx.test(r[1])) return;
      if (!test(w)) return; if (k.wide) once.add(w);
      o.n++; o.uses += +r[2] || 0; o.books = Math.max(o.books, +r[3] || 0);
      const a = r[7] || ((+r[6] || 0) >= 2 ? r[5] : ''); if (a) o.acts[a] = (o.acts[a] || 0) + 1;
      top.push([w, r[1], +r[2] || 0]); });
    top.sort((a, b) => b[2] - a[2]); o.words = top.slice(0, 60); });

  /* the word side's chief: a row is one spelling under one tag, so it stands under one family — and there it goes to the first kind of the
     family's chiefly order it passes, and to that kind's first child it passes. The rows and the uses divide exactly, with nothing left over. */
  const famRows = {}, wfamOf = {}, wLoose = {};
  TR.fams.filter(f => f.unit === 'w').forEach(f => { wfamOf[f.what] = f.code; famRows[f.code] = { rows: 0, uses: 0 }; });
  const tagKeys = Object.keys(POS); let wUses = 0, wNoFam = 0;
  rows.forEach(r => { if (r[8] === 'x') return; const w = r[0], u = +r[2] || 0; wUses += u;
    let fam = ''; for (let i = 0; i < tagKeys.length; i++) if (POS[tagKeys[i]].test(r[1])) { fam = wfamOf[tagKeys[i]] || ''; break; }
    if (!fam) { wNoFam++; return; }
    const F = famRows[fam]; F.rows++; F.uses += u;
    const ord = CH.order[fam]; let took = false;
    for (let i = 0; i < ord.length && !took; i++) { const t = wTest[ord[i].code]; if (!t || !t(w)) continue; took = true;
      const o = wordKinds[ord[i].code]; o.chief++; o.chiefUses += u;
      const kids = ord[i].kids;
      for (let j = 0; j < kids.length; j++) { const kt = wTest[kids[j]]; if (kt && kt(w)) { const c = wordKinds[kids[j]]; c.chief++; c.chiefUses += u; break; } } }
    if (!took) wLoose[fam] = (wLoose[fam] || 0) + 1; });
  if (wNoFam) console.log('  ' + wNoFam + ' word rows carry a tag no family claims');
  Object.keys(wLoose).forEach(f => console.log('  ' + wLoose[f] + ' rows of ' + f + ' stand under no kind of their own family'));
  const wRows = Object.keys(famRows).reduce((a, f) => a + famRows[f].rows, 0);   // the rows the word families hold: one spelling under one tag, the held rows left out
  console.log('words read: ' + rows.length + ' rows · ' + nWords + ' words · ' + wUses + ' uses · ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');

  /* Readfeed 228, the CHIEF stage's columns, in the order the sorts home walks them: for each piece family (sentences, clauses, phrases),
     the family, then each of its level-2 kinds with a rule, followed by its children with a rule and its rest, then the family's own rest
     (the pieces no kind takes: none, while every family adds up). A rest that holds nothing in the whole library is dropped after the walk. */
  const kidsAll = {}; TR.kinds.forEach(k => { if (k.up) (kidsAll[k.up] = kidsAll[k.up] || []).push(k); });
  const colsAll = [];
  ['s', 'c', 'p'].forEach(u => TR.fams.filter(f => f.unit === u).forEach(f => { colsAll.push(f.code);
    TR.kinds.filter(k => k.fam === f.code && k.level === 2 && k.prog).forEach(k => { colsAll.push(k.code);
      const kids = kidsAll[k.code] || []; kids.filter(c => c.prog).forEach(c => colsAll.push(c.code)); if (kids.length) colsAll.push(k.code + '~rest'); });
    colsAll.push(f.code + '~rest'); }));

  /* the pieces: the workers walk the books */
  const shares = Array.from({ length: workers }, () => []); keys.forEach((k, i) => shares[i % workers].push(k));
  const results = await Promise.all(shares.map((share, w) => new Promise((ok, bad) => {
    const wk = new Worker(__filename, { workerData: { weaver, works, keys: share, nActs: cat.acts.length, own, chief: CH.order, cols: colsAll } }); let last = 0;
    wk.on('message', m => { if (m.progress) { if (w === 0 && m.progress - last >= 50) { last = m.progress; console.log('  worker 0 at book ' + m.progress + ' of ' + share.length + ' · ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s'); } } else if (m.done) ok(m); });
    wk.on('error', bad); wk.on('exit', c => { if (c) bad(new Error('worker ' + w + ' stopped with ' + c)); });
  })));
  const totals = { s: 0, c: 0, p: 0, w: nWords, wRows, wUses }, merged = {}, famN = { s: {}, c: {}, p: {} }, loose = {}, read = [], parts = {};
  results.forEach(r => { totals.s += r.totals.s; totals.c += r.totals.c; totals.p += r.totals.p;
    ['s', 'c', 'p'].forEach(u => Object.keys(r.totals.fam[u]).forEach(a => { famN[u][a] = (famN[u][a] || 0) + r.totals.fam[u][a]; }));
    Object.keys(r.loose).forEach(f => { loose[f] = (loose[f] || 0) + r.loose[f]; });
    r.read.forEach(k => read.push(k));
    r.tally.forEach(t => { let m = merged[t.code]; if (!m) { m = merged[t.code] = { n: 0, books: 0, chief: 0, own: 0, acts: new Array(t.acts.length).fill(0), gems: [0, 0, 0, 0, 0], forms: {}, res: [], cand: 0 }; }
      m.n += t.n; m.books += t.books; m.cand += t.cand; m.chief += t.chief; m.own += t.own; t.acts.forEach((v, i) => { m.acts[i] += v; }); t.gems.forEach((v, i) => { m.gems[i] += v; }); Object.keys(t.forms).forEach(f => { m.forms[f] = (m.forms[f] || 0) + t.forms[f]; });
      m.res = m.res.concat(t.res); (parts[t.code] = parts[t.code] || []).push(t.dis); }); });
  if (read.length < keys.length) console.log('  ' + (keys.length - read.length) + ' of the ' + keys.length + ' books did not open; the totals are of the ' + read.length + ' that did');
  console.log('pieces read: ' + totals.s + ' sentences · ' + totals.c + ' clauses · ' + totals.p + ' phrases · ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
  const distinct = {}; Object.keys(parts).forEach(c => { distinct[c] = unite(parts[c]); parts[c] = null; });   // the hashes are done with; the main thread lets them go kind by kind
  results.forEach(r => { r.tally.forEach(t => { t.dis = null; }); });
  console.log('different texts counted: ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');

  /* the samples: the reservoir's highest priorities, spread over the acts */
  const actName = i => i >= cat.acts.length || i < 0 ? '-' : cat.acts[i];
  function samples(m) {
    const pool = m.res.sort((a, b) => b[0] - a[0]).slice(0, RESERVOIR).map(x => x[1]), byAct = {}, order = [];
    pool.forEach(it => { const a = actName(it[3]); if (!byAct[a]) { byAct[a] = []; order.push(a); } byAct[a].push(it); });
    order.sort((a, b) => (m.acts[cat.acts.indexOf(b) < 0 ? cat.acts.length : cat.acts.indexOf(b)] || 0) - (m.acts[cat.acts.indexOf(a) < 0 ? cat.acts.length : cat.acts.indexOf(a)] || 0));
    const out = []; let any = true;
    while (out.length < SAMPLES && any) { any = false; for (const a of order) { const it = byAct[a].shift(); if (it) { any = true; out.push([it[0], it[1], it[2], actName(it[3]), it[4]]); if (out.length >= SAMPLES) break; } } }
    return out;
  }
  const lines = [], kidsOf = {};
  TR.kinds.forEach(k => { if (k.up) (kidsOf[k.up] = kidsOf[k.up] || []).push(k.code); });
  TR.kinds.forEach(k => {
    const kids = kidsOf[k.code] || [];
    if (k.unit === 'w') { const o = wordKinds[k.code];
      if (kids.length) { const cr = kids.reduce((s, c) => s + wordKinds[c].chief, 0), cu = kids.reduce((s, c) => s + wordKinds[c].chiefUses, 0);
        if (o.chief > cr) o.rest = o.chief - cr; if (o.chiefUses > cu) o.restUses = o.chiefUses - cu; }   // the rows and the uses the children leave to the kind itself
      lines.push(k.code + '\t' + JSON.stringify(o)); return; }
    const m = merged[k.code]; if (!m) { lines.push(k.code + '\t' + JSON.stringify({ code: k.code, n: 0, books: 0, acts: {}, forms: {}, gems: [0, 0, 0, 0, 0], samples: [], chief: 0, distinct: 0, own: 0 })); return; }
    const acts = {}; m.acts.forEach((v, i) => { if (v) acts[actName(i)] = v; });
    const o = { code: k.code, n: m.n, books: m.books, acts, forms: m.forms, gems: m.gems, samples: samples(m), chief: m.chief, distinct: distinct[k.code] || 0, own: m.own };
    if (kids.length) { const cs = kids.reduce((s, c) => s + ((merged[c] && merged[c].chief) || 0), 0); if (m.chief > cs) o.rest = m.chief - cs; }
    lines.push(k.code + '\t' + JSON.stringify(o));
  });

  /* the family's own total, and the two readings of it: the kinds' chief must add up to it, and the catalog's tallies must agree with it */
  const famCount = {};
  TR.fams.forEach(f => { famCount[f.code] = f.unit === 'w' ? { rows: famRows[f.code].rows, uses: famRows[f.code].uses } : { n: famN[f.unit][f.what] || 0 }; });
  ['s', 'c', 'p'].forEach(u => Object.keys(famN[u]).forEach(a => { if (!TR.fams.some(f => f.unit === u && f.what === a))
    console.log('  the sorter’s ' + u + ' letter ' + a + ' stands under no family of the Weaver: ' + famN[u][a] + ' pieces'); }));
  const short = [];
  TR.fams.forEach(f => { const l2 = TR.kinds.filter(k => k.fam === f.code && k.level === 2), C = famCount[f.code];
    if (f.unit === 'w') { const cr = l2.reduce((s, k) => s + wordKinds[k.code].chief, 0), cu = l2.reduce((s, k) => s + wordKinds[k.code].chiefUses, 0);
      if (cr !== C.rows || cu !== C.uses) short.push(f.code + ' ' + cr + ' of ' + C.rows + ' rows, ' + cu + ' of ' + C.uses + ' uses');
    } else { const cs = l2.reduce((s, k) => s + ((merged[k.code] && merged[k.code].chief) || 0), 0);
      if (cs !== C.n) short.push(f.code + ' ' + cs + ' of ' + C.n); } });
  console.log(short.length ? 'the drops do not add up: ' + short.join(' · ') : 'the drops add up: in every one of the ' + TR.fams.length + ' families the kinds’ chief is the family’s own total, exactly');
  Object.keys(loose).forEach(f => console.log('  ' + loose[f] + ' pieces of ' + f + ' stand under no kind of their own family'));
  const cf = {}, cp = {};                                 // library-catalog's own tallies, over the same books: the sentence forms and the phrase types (it holds no clause letters)
  read.forEach(key => { const b = cat.books[key] || {};
    Object.keys(b.f || {}).forEach(a => { cf[a] = (cf[a] || 0) + b.f[a]; }); Object.keys(b.p || {}).forEach(a => { cp[a] = (cp[a] || 0) + b.p[a]; }); });
  let apart = 0;
  [['s', cf, 'sentence form'], ['p', cp, 'phrase type']].forEach(e => { const mine = famN[e[0]];
    Object.keys(Object.assign({}, e[1], mine)).sort().forEach(a => { const d = (mine[a] || 0) - (e[1][a] || 0);
      if (d) { apart++; console.log('  the walk and the catalog differ on ' + e[2] + ' ' + a + ': ' + (d > 0 ? '+' : '') + d); } }); });
  if (!apart) console.log('the catalog agrees: every sentence form and every phrase type, over the ' + read.length + ' books read');
  const head = { v: 1, round: 225, weaver: W.version, rules: W.RU.VERSION, walker: WALKER /* Readfeed 228: the walk's own sha (kindswalk.js) */, made: new Date().toISOString().slice(0, 10), units: totals, books: keys.length, acts: cat.acts, actNames: W.actNames,
    fmt: 'one line per kind: code \\t JSON {n, books, acts {act: n}, forms {form|ck|pt: n}, gems [n0..n4: how sure the sorter was of the act, never of the cut or the kind], samples [[key, sentence, piece (-1 a sentence), act, text], …], chief, rest, distinct, own}; a word kind: {n rows (one spelling under one tag; a wide kind counts a spelling once), uses, books (the most books any one of its words stands in, not a count of books), acts, words [[word, tag, count], …], chief, chiefUses, rest, restUses}. chief: the pieces this kind is the chief kind of, by its family’s chiefly order (the first kind of the list a piece passes takes it, then that kind’s first child it passes), so a family’s level-2 kinds’ chief add up to the family’s n, exactly; for a word kind chief is in rows and chiefUses in uses. rest (restUses): the chief pieces (uses) no child takes, absent when nought. distinct: different texts, not places, a floor. own: pieces from the feed’s own works. Each family in systems carries its own total, n for pieces, rows and uses for words, and chiefly, the order it was counted by. units: s, c and p are pieces, w is the different spellings over every row of the words layer, wRows the rows the word families hold and wUses their uses — a spelling under two tags is two rows, and a row never offered on its own is in neither wRows nor wUses, so w and wRows are not the same count. round: the Readfeed round; weaver: the Weaver whose rules were read; rules: their own version',
    sample: { reservoir: RESERVOIR, perBook: PER_BOOK, n: SAMPLES, gem: GEM_MIN, words: WORDS },
    note: guide.note || '',
    systems: TR.systems.map(S => ({ code: S.code, id: S.id, unit: S.unit, label: S.label, short: S.short, tip: S.tip, families: S.families.map(f => Object.assign({ code: f.code, short: f.short, label: f.label, hint: f.hint, what: f.what, kinds: f.kinds }, guide.families[f.code] || {}, famCount[f.code])) })),
    kinds: {}, progs: {} };
  TR.kinds.forEach(k => { const g = guide.kinds[k.code] || {}; head.kinds[k.code] = { label: k.label, level: k.level, up: k.up, fam: k.fam, sys: k.sys, unit: k.unit, what: k.what, rule: k.rule, wide: k.wide, why: k.why, say: g.say || '', read: g.read || [], order: g.order || null }; if (k.prog) head.progs[k.code] = k.prog; });
  const text = JSON.stringify(head) + '\n' + lines.join('\n') + '\n', gz = zlib.gzipSync(Buffer.from(text, 'utf8'), { level: 9 });
  fs.writeFileSync(out, gz);
  const ruled = TR.kinds.filter(k => k.prog).length, empty = TR.kinds.filter(k => k.prog && k.unit !== 'w' && (!merged[k.code] || !merged[k.code].n)).map(k => k.code);
  console.log('written ' + out + ': ' + gz.length + ' bytes (' + text.length + ' plain) · ' + TR.kinds.length + ' kinds, ' + ruled + ' with a rule' + (empty.length ? ' · no piece passes: ' + empty.join(' ') : '') + ' · ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
  chiefStage({ W, TR, cat, keys, results, colsAll, merged, famCount, units: { s: totals.s, c: totals.c, p: totals.p }, out, t0 });
})().catch(err => { console.error(err); process.exit(1); });
