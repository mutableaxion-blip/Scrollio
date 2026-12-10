#!/usr/bin/env node
/* tools/library-sort/chief-test.js — Readfeed 228, T1.11: library-chief.units.gzt holds what the kinds layer counted, book by book.
   Jordan, 2026-12-08: "the whole corpus is accessible and navigable as soon as you open the app". The sorts home counts any set of books
   from this one table, lists exactly a drop's number and jumps to its g-th place, so the table has to be the kinds layer, cut by book:
     S1  every column summed over the books is the kinds layer's own figure: a kind's chief, a ~rest its kind's rest, a family its n
     S2  the sums hold inside every book: a family is its level-2 kinds plus its own rest; a kind with children is its children plus its rest
     S3  the head's facets partition the books: one kind of work, one era, one author each (every value's books add up to all of them);
         a book's series and tradition are one that holds it, and every book a series or a tradition holds says so
     S4  the table's books are library-catalog's, in its order; its nodes are every piece family, every piece kind with a rule, and every
         rest the kinds layer holds; the walker's sha is kindswalk.js's, in this head and in the kinds layer's
     S5  the walk can be done again from the kinds layer's head alone (its programs, its chiefly orders, its tree), with kindswalk.js and no
         Weaver, as the page's sorts worker will: over three fixed books (1342, 2701, os-biology) every cell is the same
   Usage:  node tools/library-sort/chief-test.js [works dir]   (default android/app/src/main/assets/works) */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const KW = require('./kindswalk.js');
const ROOT = path.resolve(__dirname, '..', '..'), WORKS = process.argv[2] || path.join(ROOT, 'android', 'app', 'src', 'main', 'assets', 'works');
const FIXED = { BOOKS: ['1342', '2701', 'os-biology'] };  /* the spec's three fixed books (T1.5): a novel, a long novel, a textbook */
let fails = 0; const ok = (n, c, m) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (m !== undefined ? '  ' + JSON.stringify(m).slice(0, 600) : '')); };
const gz = f => zlib.gunzipSync(fs.readFileSync(path.join(WORKS, f))).toString('utf8');

/* ---------- the two layers and the catalog ---------- */
const kraw = gz('library-kinds.units.gzt'), knl = kraw.indexOf('\n'), KH = JSON.parse(kraw.slice(0, knl)), KR = {};
kraw.slice(knl + 1).split('\n').forEach(l => { const t = l.indexOf('\t'); if (t > 0) KR[l.slice(0, t)] = JSON.parse(l.slice(t + 1)); });
const craw = gz('library-chief.units.gzt'), cnl = craw.indexOf('\n'), CH = JSON.parse(craw.slice(0, cnl));
const cat = JSON.parse(gz('library-catalog.units.gzt'));
const nodes = CH.nodes, NC = nodes.length, col = {}; nodes.forEach((c, i) => { col[c] = i; });
const rows = new Map();                                    // key → Int32Array of the columns
craw.slice(cnl + 1).split('\n').forEach(l => { if (!l) return; const t = l.indexOf('\t'), key = l.slice(0, t), sp = l.slice(t + 1), v = new Int32Array(NC);
  let at = -1; if (sp) sp.split(',').forEach(x => { const c = x.indexOf(':'); at += parseInt(x.slice(0, c), 36); v[at] = parseInt(x.slice(c + 1), 36); }); rows.set(key, v); });
const fams = {}; KH.systems.forEach(S => S.families.forEach(f => { fams[f.code] = Object.assign({ unit: S.unit }, f); }));
const pieceFams = Object.keys(fams).filter(c => fams[c].unit !== 'w');
const kidsOf = {}; Object.keys(KH.kinds).forEach(c => { const u = KH.kinds[c].up; if (u) (kidsOf[u] = kidsOf[u] || []).push(c); });
console.log('library-chief: ' + fs.statSync(path.join(WORKS, 'library-chief.units.gzt')).size + ' bytes gz · ' + craw.length + ' plain · ' + rows.size + ' books · ' + NC + ' columns · walker ' + CH.walker);

/* ---------- S1 ---------- */
const sum = new Float64Array(NC); rows.forEach(v => { for (let c = 0; c < NC; c++) sum[c] += v[c]; });
const s1 = [];
nodes.forEach((c, i) => { let want;
  if (/~rest$/.test(c)) { const b = c.replace(/~rest$/, ''); want = KR[b] ? (KR[b].rest || 0) : 0; }
  else if (fams[c]) want = fams[c].n; else want = KR[c] ? KR[c].chief : null;
  if (want !== sum[i]) s1.push(c + ': ' + sum[i] + ' against the layer\'s ' + want); });
ok('S1 every one of the ' + NC + ' columns, summed over the ' + rows.size + ' books, is the kinds layer\'s chief, rest or family n', s1.length === 0, s1.slice(0, 6));
const s1b = []; nodes.forEach((c, i) => { const a = CH.acts[c] || {}, t = Object.keys(a).reduce((s, x) => s + a[x], 0); if (t !== sum[i]) s1b.push(c + ': its acts hold ' + t + ', the column ' + sum[i]); });
ok('S1b the node × act table holds, node by node, the column\'s own pieces, the unsorted under "-"', s1b.length === 0, s1b.slice(0, 6));

/* ---------- S2 ---------- */
const s2 = [];
rows.forEach((v, key) => {
  pieceFams.forEach(f => { const l2 = fams[f].kinds.filter(c => KH.kinds[c].level === 2 && col[c] !== undefined);
    const s = l2.reduce((a, c) => a + v[col[c]], 0) + (col[f + '~rest'] !== undefined ? v[col[f + '~rest']] : 0);
    if (s !== v[col[f]]) s2.push(key + ' ' + f + ': kinds and rest ' + s + ', family ' + v[col[f]]); });
  nodes.forEach(c => { if (!kidsOf[c] || fams[c]) return; const s = kidsOf[c].filter(k => col[k] !== undefined).reduce((a, k) => a + v[col[k]], 0) + (col[c + '~rest'] !== undefined ? v[col[c + '~rest']] : 0);
    if (s !== v[col[c]]) s2.push(key + ' ' + c + ': children and rest ' + s + ', kind ' + v[col[c]]); }); });
ok('S2 inside every book, each family is its kinds plus its rest, and each kind with children is its children plus its rest', s2.length === 0, s2.slice(0, 6));

/* ---------- S3 ---------- */
const F = CH.facets, M = CH.meta, keys = CH.keys, s3 = [];
if (M.length !== keys.length) s3.push('meta has ' + M.length + ' rows for ' + keys.length + ' books');
[['work', 0, F.work.length], ['era', 1, F.era.length], ['author', 2, F.authors.length]].forEach(([name, at, n]) => {
  const by = new Array(n).fill(0); M.forEach((m, i) => { if (!(m[at] >= 0 && m[at] < n)) s3.push(keys[i] + ' has no ' + name); else by[m[at]]++; });
  if (by.reduce((a, b) => a + b, 0) !== keys.length) s3.push(name + ': the values hold ' + by.reduce((a, b) => a + b, 0) + ' of ' + keys.length + ' books'); });
M.forEach((m, i) => { const y = m[5], e = F.era[m[1]];
  if (y === null ? e[0] !== 'none' : !(e.length >= 4 && y >= e[2] && y <= e[3])) s3.push(keys[i] + ' year ' + y + ' under era ' + e[0]);
  if (m[3] >= 0 && F.series[m[3]][2].indexOf(keys[i]) < 0) s3.push(keys[i] + ' under a series that does not hold it');
  if (m[4] >= 0 && F.trads[m[4]][2].indexOf(keys[i]) < 0) s3.push(keys[i] + ' under a tradition that does not hold it'); });
const kIx = {}; keys.forEach((k, i) => { kIx[k] = i; });
F.series.forEach((s, si) => s[2].forEach(k => { if (kIx[k] === undefined) s3.push('series ' + s[0] + ' names ' + k + ', not in the table'); else if (M[kIx[k]][3] < 0) s3.push(k + ' is in ' + s[0] + ' but in no series'); }));
F.trads.forEach(s => s[2].forEach(k => { if (kIx[k] === undefined) s3.push('tradition ' + s[0] + ' names ' + k + ', not in the table'); else if (M[kIx[k]][4] < 0) s3.push(k + ' is in ' + s[0] + ' but in no tradition'); }));
keys.forEach((k, i) => { if (/^rf-/.test(k) !== (F.work[M[i][0]] === 'feed')) s3.push(k + ' is ' + F.work[M[i][0]]); });
const workN = {}; M.forEach(m => { workN[F.work[m[0]]] = (workN[F.work[m[0]]] || 0) + 1; });
ok('S3 the facets partition the ' + keys.length + ' books: ' + Object.keys(workN).length + ' kinds of work, ' + F.era.length + ' eras, ' + F.authors.length + ' authors (with no author); ' + F.series.length + ' series and ' + F.trads.length + ' traditions agree with each book', s3.length === 0, s3.slice(0, 6));
console.log('      kinds of work: ' + F.work.map(w => w + ' ' + (workN[w] || 0)).join(' · '));

/* ---------- S4 ---------- */
const s4 = [], ckeys = Object.keys(cat.books), sha = crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname, 'kindswalk.js'))).digest('hex').slice(0, 8);
if (keys.join('|') !== ckeys.join('|')) s4.push('the books are not library-catalog\'s, in its order');
if ([...rows.keys()].join('|') !== keys.join('|')) s4.push('the lines are not in the order of keys');
const ruledPiece = Object.keys(KH.kinds).filter(c => KH.kinds[c].unit !== 'w' && KH.progs[c]);
const restsHeld = Object.keys(KR).filter(c => KH.kinds[c] && KH.kinds[c].unit !== 'w' && KR[c].rest > 0).map(c => c + '~rest');
pieceFams.concat(ruledPiece, restsHeld).forEach(c => { if (col[c] === undefined) s4.push('no column for ' + c); });
nodes.forEach(c => { if (!fams[c] && !KH.kinds[c] && !/~rest$/.test(c)) s4.push('a column of no node: ' + c); });
if (CH.walker !== sha) s4.push('library-chief\'s walker ' + CH.walker + ', kindswalk.js ' + sha);
if (KH.walker !== sha) s4.push('library-kinds\'s walker ' + KH.walker + ', kindswalk.js ' + sha);
if (CH.weaver !== KH.weaver || CH.rules !== KH.rules) s4.push('the two layers read different rules');
ok('S4 the books are the catalog\'s in its order; the columns are the ' + pieceFams.length + ' piece families, the ' + ruledPiece.length + ' piece kinds with a rule and the ' + restsHeld.length + ' rests the layer holds; one walker sha',
  s4.length === 0, s4.slice(0, 6));

/* ---------- S5: the walk again, from the kinds head alone ---------- */
const K = Object.keys(KH.kinds).filter(c => KH.kinds[c].unit !== 'w' && KH.progs[c]).map((c, ix) => ({ code: c, ix, k: KH.kinds[c], test: KW.tester(KH.progs[c]) }));
const ixOf = {}; K.forEach(x => { ixOf[x.code] = x.ix; });
const famOf = { s: {}, c: {}, p: {} }; pieceFams.forEach(f => { famOf[fams[f].unit][fams[f].what] = f; });
const order = {}; pieceFams.forEach(f => { const own = fams[f].kinds.filter(c => KH.kinds[c].level === 2), said = (fams[f].chiefly || []).map(c => String(c).indexOf('.') < 0 ? f + '.' + c : String(c));
  const list = said.filter(c => own.indexOf(c) >= 0); own.forEach(c => { if (list.indexOf(c) < 0) list.push(c); });   // kinds.js chiefOrder: the guide's list, then any it left out
  order[f] = list.filter(c => ixOf[c] !== undefined).map(c => [ixOf[c], (kidsOf[c] || []).map(x => ixOf[x]).filter(x => x !== undefined), !!(kidsOf[c] || []).length]); });
const lists = { s: {}, c: {}, p: {} }, listFor = (u, w) => lists[u][w] || (lists[u][w] = K.filter(x => x.k.unit === u && (x.k.wide || x.k.what === w)));
const s5 = []; let cells = 0;
FIXED.BOOKS.forEach(key => {
  const U = KW.parseUnits(gz(key + '.units.gzt')), T = gz(key + '.txt.gzt'), v = new Int32Array(NC), mark = new Uint8Array(K.length), out = new Int32Array(2);
  const piece = (u, what, a, l) => { const fam = famOf[u][what], L = listFor(u, what); const hit = [];
    if (L.length) { const t = KW.clean(T.slice(a, a + l)); L.forEach(x => { if (x.test(t)) { mark[x.ix] = 1; hit.push(x.ix); } }); }
    if (fam && col[fam] !== undefined) v[col[fam]]++;
    if (KW.chiefOf(order[fam], mark, out)) { v[col[K[out[0]].code]]++; if (out[1] >= 0) v[col[K[out[1]].code]]++; else if (out[1] === KW.REST && col[K[out[0]].code + '~rest'] !== undefined) v[col[K[out[0]].code + '~rest']]++; }
    else if (fam && col[fam + '~rest'] !== undefined) v[col[fam + '~rest']]++;
    hit.forEach(i => { mark[i] = 0; }); };
  for (let i = 0; i < U.n; i++) piece('s', String.fromCharCode(U.SF[i]), U.S0[i], U.SL[i]);
  for (let j = 0; j < U.C.length; j += 6) piece('c', String.fromCharCode(U.C[j + 3]), U.C[j + 1], U.C[j + 2]);
  for (let j = 0; j < U.P.length; j += 4) piece('p', String.fromCharCode(U.P[j + 3]), U.P[j + 1], U.P[j + 2]);
  const got = rows.get(key) || new Int32Array(NC);
  for (let c = 0; c < NC; c++) { if (v[c]) cells++; if (v[c] !== got[c]) s5.push(key + ' ' + nodes[c] + ': walked ' + v[c] + ', the table ' + got[c]); }
});
ok('S5 walked again from the kinds head alone (no Weaver), ' + FIXED.BOOKS.join(', ') + ' give the table\'s every cell (' + cells + ' nonzero)', s5.length === 0, s5.slice(0, 6));

console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
