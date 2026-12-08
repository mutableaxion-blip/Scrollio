#!/usr/bin/env node
/* tools/library-sort/kinds.js — round 220 (Readfeed 190; Jordan, 2026-12-02: "a round of work for word, phrase, sentence, clause of all kinds
   and subkinds for their families … capture multiple interpretations and meanings of every semantic unit, use the corpus"): the kinds layer.

   Every kind of the Weaver's four systems (WeaverSortsTrees: 28 families, 374 kinds and subkinds, round 224) is read over the whole library with the
   Weaver's own rules (WeaverSortsRules, the same programs the Weaver's rows send to Readfeed), so the books say of each kind:
     n          how many pieces of the kind the library holds (sentences, clauses or phrases of the kind's family; of every family for a wide
                kind, one whose rule begins "all: "), and for a word kind how many words and how many uses;
     books      how many books hold one;
     acts       the speech acts its pieces do, counted: the kind's interpretations, as the sorter read them (the unsorted stand under "-");
     forms      which family's pieces pass a wide kind (statements, questions …; main, subordinate …);
     gems       how sure the sorter was of those pieces, 0 to 4;
     samples    forty places, chosen at random across the books (three at most from any one book, the sorter's gem 2 or more, 4–30 words,
                the feed's own works and the distributors' notices left out), spread over the acts, each with its words, so a kind's card can
                show the kind in the books at once; the place (book, sentence, piece) opens the book there;
     words      for a word kind, its most used words, by their tag.
   The head of the file carries the tree (systems, families, kinds), each kind's rule, its program (so Readfeed can read any piece's kinds
   without the Weaver), the reason a kind has no rule, and the guide (tools/library-sort/kinds.json): what each family and kind is in a
   sentence, the ways a piece of it may be taken, and the taught order of a word kind's members.

   Usage:  node kinds.js <index.html | decoded Weaver page> <works dir> <kinds.json> <out: library-kinds.units.gzt> [workers]
   The Weaver is read from Readfeed's #weaver-src blob (or from a decoded page); the works are the library (library-catalog, library-words,
   <key>.txt.gzt, <key>.units.gzt). Four worker threads walk the books. Run time: a few minutes for 900 books. */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');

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
function tester(prog) {                                    // WeaverSortsRules.tester, without its own trimming (the piece comes trimmed)
  const G = prog.map(g => g.map(t => t[0] === '@' ? [tester(t[1]), !!t[2], 1] : [new RegExp(t[0], t[1]), !!t[2], 0]));
  return s => { for (let i = 0; i < G.length; i++) { let ok = true; for (let j = 0; j < G[i].length && ok; j++) { const t = G[i][j]; if ((t[2] ? t[0](s) : t[0].test(s)) === t[1]) ok = false; } if (ok) return true; } return false; };
}
function rand(seed) { let s = (seed >>> 0) || 7; return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; }; }
function hash(t) { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h; }
function parseUnits(raw) {                                 // Readfeed's unParse: one book's sort, into flat arrays
  const nl = raw.indexOf('\n'); if (nl < 0) return null;
  const lines = raw.slice(nl + 1).split('\n'), n = lines.length;
  const S0 = new Int32Array(n), SL = new Int32Array(n), SA = new Int16Array(n), SC = new Int8Array(n), SF = new Uint8Array(n), C = [], P = [];
  let pos = 0;
  for (let i = 0; i < n; i++) {
    const ln = lines[i], b1 = ln.indexOf('|'), b2 = ln.indexOf('|', b1 + 1), f = ln.slice(0, b1).split(',');
    pos += parseInt(f[0], 36); S0[i] = pos; SL[i] = parseInt(f[1], 36); SA[i] = parseInt(f[2], 36) - 1; SC[i] = +f[3]; SF[i] = f[4].charCodeAt(0);
    const cs = ln.slice(b1 + 1, b2); if (cs) cs.split(';').forEach(x => { const g = x.split('.'); C.push(i, pos + parseInt(g[0], 36), parseInt(g[1], 36), g[2].charCodeAt(0), parseInt(g[3], 36) - 1, +g[4]); });
    const ps = ln.slice(b2 + 1); if (ps) ps.split(';').forEach(x => { const g = x.split('.'); P.push(i, pos + parseInt(g[0], 36), parseInt(g[1], 36), g[2].charCodeAt(0)); });
  }
  return { n, S0, SL, SA, SC, SF, C: Int32Array.from(C), P: Int32Array.from(P) };
}
function countWords(t) { let n = 0, inw = false; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); const w = c > 32 && c !== 160; if (w && !inw) n++; inw = w; } return n; }

/* ---------- the workers: each walks its share of the books ---------- */
if (!isMainThread) {
  const { weaver, works, keys, nActs, own } = workerData;
  const W = loadWeaver(weaver), K = tree(W.T, W.RU).kinds.filter(k => k.unit !== 'w' && k.prog);
  K.forEach((k, i) => { k.ix = i; k.test = tester(k.prog); });
  const wide = { s: [], c: [], p: [] }, ownOf = { s: {}, c: {}, p: {} }, lists = { s: {}, c: {}, p: {} };   // unit → what (form, ck, pt) → the kinds to try: the family's own, and every wide kind of the system
  K.forEach(k => { if (k.wide) wide[k.unit].push(k); else (ownOf[k.unit][k.what] = ownOf[k.unit][k.what] || []).push(k); });
  const listFor = (unit, what) => lists[unit][what] || (lists[unit][what] = (ownOf[unit][what] || []).concat(wide[unit]));
  const tally = K.map(() => ({ n: 0, books: 0, acts: new Int32Array(nActs + 1), gems: new Int32Array(5), forms: {}, res: [], cand: 0 }));
  const bookRes = K.map(() => ({ n: 0, keep: [] }));   // this book's own candidates, three at most, chosen at random
  let rnd = rand(1), ownSet = new Set(own), totals = { s: 0, c: 0, p: 0 }, inBook = new Uint8Array(K.length);
  function take(ix, key, i, j, act, conf, what, text) {
    const t = tally[ix]; t.n++; t.acts[act < 0 ? nActs : act]++; t.gems[conf < 0 ? 0 : conf > 4 ? 4 : conf]++; t.forms[what] = (t.forms[what] || 0) + 1; inBook[ix] = 1;
    if (ownSet.has(key) || conf < GEM_MIN) return; const lim = WORDS[K[ix].unit], nw = countWords(text); if (nw < lim[0] || nw > lim[1] || SKIP.test(text)) return;
    const b = bookRes[ix]; b.n++; const item = [key, i, j, act, text.length > TEXT_MAX ? text.slice(0, TEXT_MAX - 1) + '…' : text];
    if (b.keep.length < PER_BOOK) b.keep.push(item); else { const r = Math.floor(rnd() * b.n); if (r < PER_BOOK) b.keep[r] = item; }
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
    rnd = rand(hash(key));
    totals.s += U.n;
    for (let i = 0; i < U.n; i++) { const what = String.fromCharCode(U.SF[i]), L = listFor('s', what); if (!L.length) continue;
      const text = T.slice(U.S0[i], U.S0[i] + U.SL[i]).replace(/\s+/g, ' ').trim();
      for (let k = 0; k < L.length; k++) if (L[k].test(text)) take(L[k].ix, key, i, -1, U.SA[i], U.SC[i], what, text); }
    const C = U.C; let ci = -1, cs = -1;
    totals.c += C.length / 6;
    for (let j = 0; j < C.length; j += 6) { const i = C[j], what = String.fromCharCode(C[j + 3]), L = listFor('c', what); if (i !== cs) { cs = i; ci = 0; } else ci++; if (!L.length) continue;
      const text = T.slice(C[j + 1], C[j + 1] + C[j + 2]).replace(/\s+/g, ' ').trim();
      for (let k = 0; k < L.length; k++) if (L[k].test(text)) take(L[k].ix, key, i, ci, C[j + 4], C[j + 5], what, text); }
    const P = U.P; let pi = -1, ps = -1;
    totals.p += P.length / 4;
    for (let j = 0; j < P.length; j += 4) { const i = P[j], what = String.fromCharCode(P[j + 3]), L = listFor('p', what); if (i !== ps) { ps = i; pi = 0; } else pi++; if (!L.length) continue;
      const text = T.slice(P[j + 1], P[j + 1] + P[j + 2]).replace(/\s+/g, ' ').trim();
      for (let k = 0; k < L.length; k++) if (L[k].test(text)) take(L[k].ix, key, i, pi, U.SA[i], U.SC[i], what, text); }
    flush(); done++; if (done % 25 === 0) parentPort.postMessage({ progress: done });
  }
  parentPort.postMessage({ done: true, totals, tally: tally.map((t, ix) => ({ code: K[ix].code, n: t.n, books: t.books, acts: Array.from(t.acts), gems: Array.from(t.gems), forms: t.forms, res: t.res, cand: t.cand })) });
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

  /* the word kinds: the word list, read with the kind's rule (a wide kind reads every tag, a word standing once under its most used tag) */
  const wraw = gunzip(path.join(works, 'library-words.units.gzt')), wl = wraw.indexOf('\n'), rows = wraw.slice(wl + 1).split('\n').filter(Boolean).map(l => l.split('\t'));
  const wordKinds = {}, seenWord = new Set(); let nWords = 0;
  rows.forEach(r => { if (!seenWord.has(r[0])) { seenWord.add(r[0]); nWords++; } });
  TR.kinds.filter(k => k.unit === 'w').forEach(k => {
    const o = { code: k.code, n: 0, uses: 0, books: 0, acts: {}, words: [] }; wordKinds[k.code] = o; if (!k.prog) return;
    const test = tester(k.prog), rx = POS[k.what], once = new Set(), top = [];
    rows.forEach(r => { if (r[8] === 'x') return; const w = r[0]; if (k.wide) { if (once.has(w)) return; } else if (!rx || !rx.test(r[1])) return;
      if (!test(w)) return; if (k.wide) once.add(w);
      o.n++; o.uses += +r[2] || 0; o.books = Math.max(o.books, +r[3] || 0);
      const a = r[7] || ((+r[6] || 0) >= 2 ? r[5] : ''); if (a) o.acts[a] = (o.acts[a] || 0) + 1;
      top.push([w, r[1], +r[2] || 0]); });
    top.sort((a, b) => b[2] - a[2]); o.words = top.slice(0, 60); });
  console.log('words read: ' + rows.length + ' rows · ' + nWords + ' words · ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');

  /* the pieces: the workers walk the books */
  const shares = Array.from({ length: workers }, () => []); keys.forEach((k, i) => shares[i % workers].push(k));
  const results = await Promise.all(shares.map((share, w) => new Promise((ok, bad) => {
    const wk = new Worker(__filename, { workerData: { weaver, works, keys: share, nActs: cat.acts.length, own } }); let last = 0;
    wk.on('message', m => { if (m.progress) { if (w === 0 && m.progress - last >= 50) { last = m.progress; console.log('  worker 0 at book ' + m.progress + ' of ' + share.length + ' · ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s'); } } else if (m.done) ok(m); });
    wk.on('error', bad); wk.on('exit', c => { if (c) bad(new Error('worker ' + w + ' stopped with ' + c)); });
  })));
  const totals = { s: 0, c: 0, p: 0, w: nWords }, merged = {};
  results.forEach(r => { totals.s += r.totals.s; totals.c += r.totals.c; totals.p += r.totals.p;
    r.tally.forEach(t => { let m = merged[t.code]; if (!m) { m = merged[t.code] = { n: 0, books: 0, acts: new Array(t.acts.length).fill(0), gems: [0, 0, 0, 0, 0], forms: {}, res: [], cand: 0 }; }
      m.n += t.n; m.books += t.books; m.cand += t.cand; t.acts.forEach((v, i) => { m.acts[i] += v; }); t.gems.forEach((v, i) => { m.gems[i] += v; }); Object.keys(t.forms).forEach(f => { m.forms[f] = (m.forms[f] || 0) + t.forms[f]; });
      m.res = m.res.concat(t.res); }); });
  console.log('pieces read: ' + totals.s + ' sentences · ' + totals.c + ' clauses · ' + totals.p + ' phrases · ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');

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
  const lines = [];
  TR.kinds.forEach(k => {
    if (k.unit === 'w') { lines.push(k.code + '\t' + JSON.stringify(wordKinds[k.code])); return; }
    const m = merged[k.code]; if (!m) { lines.push(k.code + '\t' + JSON.stringify({ code: k.code, n: 0, books: 0, acts: {}, forms: {}, gems: [0, 0, 0, 0, 0], samples: [] })); return; }
    const acts = {}; m.acts.forEach((v, i) => { if (v) acts[actName(i)] = v; });
    lines.push(k.code + '\t' + JSON.stringify({ code: k.code, n: m.n, books: m.books, acts, forms: m.forms, gems: m.gems, samples: samples(m) }));
  });
  const head = { v: 1, round: 220, weaver: W.version, rules: W.RU.VERSION, made: new Date().toISOString().slice(0, 10), units: totals, books: keys.length, acts: cat.acts, actNames: W.actNames,
    fmt: 'one line per kind: code \\t JSON {n, books, acts {act: n}, forms {form|ck|pt: n}, gems [n0..n4], samples [[key, sentence, piece (-1 a sentence), act, text], …]}; a word kind: {n words, uses, books, acts, words [[word, tag, count], …]}',
    sample: { reservoir: RESERVOIR, perBook: PER_BOOK, n: SAMPLES, gem: GEM_MIN, words: WORDS },
    note: guide.note || '',
    systems: TR.systems.map(S => ({ code: S.code, id: S.id, unit: S.unit, label: S.label, short: S.short, tip: S.tip, families: S.families.map(f => Object.assign({ code: f.code, short: f.short, label: f.label, hint: f.hint, what: f.what, kinds: f.kinds }, guide.families[f.code] || {})) })),
    kinds: {}, progs: {} };
  TR.kinds.forEach(k => { const g = guide.kinds[k.code] || {}; head.kinds[k.code] = { label: k.label, level: k.level, up: k.up, fam: k.fam, sys: k.sys, unit: k.unit, what: k.what, rule: k.rule, wide: k.wide, why: k.why, say: g.say || '', read: g.read || [], order: g.order || null }; if (k.prog) head.progs[k.code] = k.prog; });
  const text = JSON.stringify(head) + '\n' + lines.join('\n') + '\n', gz = zlib.gzipSync(Buffer.from(text, 'utf8'), { level: 9 });
  fs.writeFileSync(out, gz);
  const ruled = TR.kinds.filter(k => k.prog).length, empty = TR.kinds.filter(k => k.prog && k.unit !== 'w' && (!merged[k.code] || !merged[k.code].n)).map(k => k.code);
  console.log('written ' + out + ': ' + gz.length + ' bytes (' + text.length + ' plain) · ' + TR.kinds.length + ' kinds, ' + ruled + ' with a rule' + (empty.length ? ' · no piece passes: ' + empty.join(' ') : '') + ' · ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
})().catch(err => { console.error(err); process.exit(1); });
