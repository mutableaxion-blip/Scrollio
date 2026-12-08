#!/usr/bin/env node
/* tools/library-sort/kinds_cover.js — round 221 (Jordan, 2026-12-07: "ensure that every word phrase clause and sentence in the corpus is
   sorted either within the existing categorys or create new ones so nothing is misplaced or misleading").

   Walks the library with the Weaver's own rules, as kinds.js does, but asks one question of every piece: did ANY kind of its system take it?
   What no kind took is gathered by its family (the sort's own form, ck or pt), by shape, and by example, so the gaps can be named and filled.

   Round 224, before: sentences 33.57 % · clauses 0.57 % · phrases 2.23 % · words 6.36 % under no kind, and two forms the sorter cuts (s/h
   headings, c/T the tail after a closing quote) with no family at all. After Weaver 0.52 and rules 0.28, over all 1,198 books: 0.00 % of
   each — every sentence, clause, phrase and word of the library stands under a kind. Run it again whenever a rule or a family changes.

   Usage:  node kinds_cover.js <index.html> <works dir> [books] [out.json]      (books: how many to walk, 0 for all; default 120) */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');

function gunzip(f) { return zlib.gunzipSync(fs.readFileSync(f)).toString('utf8'); }
function weaverSource(file) {
  const s = fs.readFileSync(file, 'utf8');
  const m = /<script type="application\/octet-stream" id="weaver-src" data-weaver="([0-9.]+)">([\s\S]*?)<\/script>/.exec(s);
  if (m) return { version: m[1], html: Buffer.from(m[2].replace(/\s+/g, ''), 'base64').toString('utf8') };
  return { version: '', html: s };
}
function iife(html, marker) { const i = html.indexOf(marker); if (i < 0) throw new Error('no ' + marker);
  const a = html.lastIndexOf('(function () {', i), b = html.indexOf('\n})();', i); return html.slice(a, b + 6); }
function loadWeaver(file) { const src = weaverSource(file), win = {};
  new Function('window', iife(src.html, 'var T = window.WeaverSortsTrees = {};'))(win);
  new Function('window', iife(src.html, 'window.WeaverSortsRules = {'))(win);
  return { version: src.version, T: win.WeaverSortsTrees, RU: win.WeaverSortsRules }; }
function tree(T, RU) { const kinds = [], fams = [];
  T.SYSTEMS.forEach(sys => { if (!sys.unit) return;
    sys.families.forEach(f => { const what = sys.unit === 'w' ? (f.pos || f.code) : sys.unit === 'p' ? ((sys.rows && sys.rows[f.code]) || f.code) : f.code;
      const fam = { code: sys.code + '.' + f.code, sys: sys.code, unit: sys.unit, label: f.label, what }; fams.push(fam);
      f.e.forEach(e => { const code = fam.code + '.' + e[0], o = RU.of(code);
        kinds.push({ code, label: e[1], fam: fam.code, unit: sys.unit, what, wide: !!(o && o.wide), prog: o ? o.prog : null }); }); }); });
  return { kinds, fams }; }
function tester(prog) { const G = prog.map(g => g.map(t => t[0] === '@' ? [tester(t[1]), !!t[2], 1] : [new RegExp(t[0], t[1]), !!t[2], 0]));
  return s => { for (let i = 0; i < G.length; i++) { let ok = true; for (let j = 0; j < G[i].length && ok; j++) { const t = G[i][j]; if ((t[2] ? t[0](s) : t[0].test(s)) === t[1]) ok = false; } if (ok) return true; } return false; }; }
function parseUnits(raw) { const nl = raw.indexOf('\n'); if (nl < 0) return null;
  const lines = raw.slice(nl + 1).split('\n'), n = lines.length;
  const S0 = new Int32Array(n), SL = new Int32Array(n), SF = new Uint8Array(n), C = [], P = []; let pos = 0;
  for (let i = 0; i < n; i++) { const ln = lines[i], b1 = ln.indexOf('|'), b2 = ln.indexOf('|', b1 + 1), f = ln.slice(0, b1).split(',');
    pos += parseInt(f[0], 36); S0[i] = pos; SL[i] = parseInt(f[1], 36); SF[i] = f[4].charCodeAt(0);
    const cs = ln.slice(b1 + 1, b2); if (cs) cs.split(';').forEach(x => { const g = x.split('.'); C.push(i, pos + parseInt(g[0], 36), parseInt(g[1], 36), g[2].charCodeAt(0)); });
    const ps = ln.slice(b2 + 1); if (ps) ps.split(';').forEach(x => { const g = x.split('.'); P.push(i, pos + parseInt(g[0], 36), parseInt(g[1], 36), g[2].charCodeAt(0)); }); }
  return { n, S0, SL, SF, C: Int32Array.from(C), P: Int32Array.from(P) }; }

const [page, works, nBooksArg, outArg] = process.argv.slice(2);
const nBooks = nBooksArg === undefined ? 120 : +nBooksArg, out = outArg || '/tmp/kinds-cover.json';
const W = loadWeaver(page), TR = tree(W.T, W.RU);
const K = TR.kinds.filter(k => k.unit !== 'w' && k.prog); K.forEach(k => { k.test = tester(k.prog); });
const wide = { s: [], c: [], p: [] }, own = { s: {}, c: {}, p: {} }, lists = { s: {}, c: {}, p: {} };
K.forEach(k => { if (k.wide) wide[k.unit].push(k); else (own[k.unit][k.what] = own[k.unit][k.what] || []).push(k); });
const listFor = (u, w) => lists[u][w] || (lists[u][w] = (own[u][w] || []).concat(wide[u]));

const cat = JSON.parse(gunzip(path.join(works, 'library-catalog.units.gzt')));
let keys = Object.keys(cat.books); if (nBooks > 0) { const step = Math.max(1, Math.floor(keys.length / nBooks)); keys = keys.filter((_, i) => i % step === 0).slice(0, nBooks); }
console.log('Weaver ' + W.version + ' · ' + K.length + ' piece kinds · ' + keys.length + ' books');

const seen = { s: 0, c: 0, p: 0 }, miss = { s: 0, c: 0, p: 0 }, byWhat = { s: {}, c: {}, p: {} }, ex = { s: {}, c: {}, p: {} };
const noList = { s: {}, c: {}, p: {} };                        // a form the system has no kind for at all
function note(u, what, text) { miss[u]++; const b = byWhat[u]; b[what] = (b[what] || 0) + 1;
  const e = ex[u][what] = ex[u][what] || []; if (e.length < 400) e.push(text.slice(0, 160)); }
let did = 0;
for (const key of keys) {
  let U = null, T = '';
  try { U = parseUnits(gunzip(path.join(works, key + '.units.gzt'))); T = gunzip(path.join(works, key + '.txt.gzt')); } catch (e) { U = null; }
  if (!U || !T) continue;
  for (let i = 0; i < U.n; i++) { const what = String.fromCharCode(U.SF[i]), L = listFor('s', what); seen.s++;
    const text = T.slice(U.S0[i], U.S0[i] + U.SL[i]).replace(/\s+/g, ' ').trim();
    if (!L.length) { noList.s[what] = (noList.s[what] || 0) + 1; note('s', what, text); continue; }
    let hit = false; for (let k = 0; k < L.length && !hit; k++) if (L[k].test(text)) hit = true; if (!hit) note('s', what, text); }
  const C = U.C; for (let j = 0; j < C.length; j += 4) { const what = String.fromCharCode(C[j + 3]), L = listFor('c', what); seen.c++;
    const text = T.slice(C[j + 1], C[j + 1] + C[j + 2]).replace(/\s+/g, ' ').trim();
    if (!L.length) { noList.c[what] = (noList.c[what] || 0) + 1; note('c', what, text); continue; }
    let hit = false; for (let k = 0; k < L.length && !hit; k++) if (L[k].test(text)) hit = true; if (!hit) note('c', what, text); }
  const P = U.P; for (let j = 0; j < P.length; j += 4) { const what = String.fromCharCode(P[j + 3]), L = listFor('p', what); seen.p++;
    const text = T.slice(P[j + 1], P[j + 1] + P[j + 2]).replace(/\s+/g, ' ').trim();
    if (!L.length) { noList.p[what] = (noList.p[what] || 0) + 1; note('p', what, text); continue; }
    let hit = false; for (let k = 0; k < L.length && !hit; k++) if (L[k].test(text)) hit = true; if (!hit) note('p', what, text); }
  if (++did % 20 === 0) process.stdout.write('  ' + did + ' books · s ' + seen.s + ' c ' + seen.c + ' p ' + seen.p + '\n');
}
/* the words: a word is covered when some word kind takes it under its tag */
const KW = TR.kinds.filter(k => k.unit === 'w' && k.prog); KW.forEach(k => { k.test = tester(k.prog); });
const POS = { N: /^(NN|PO)/, V: /^(VB|MD)/, J: /^JJ/, R: /^(RB|RP|WR)/, P: /^(PR|WP|EX)/, D: /^(DT|PD|WD)/, I: /^(IN|TO)/, C: /^CC/, U: /^UH/, M: /^CD/, X: /^(FW|SY|LS|\$|''|``|#)/ };   // Readfeed's UNITS.POS (index.html), the same in kinds.js
const wraw = gunzip(path.join(works, 'library-words.units.gzt')), rows = wraw.slice(wraw.indexOf('\n') + 1).split('\n').filter(Boolean).map(l => l.split('\t'));
let wSeen = 0, wMiss = 0; const wEx = {}, wByTag = {};
rows.forEach(r => { const word = r[0], tag = r[1] || ''; if (!tag) return; wSeen++;
  const famShort = Object.keys(POS).find(p => POS[p].test(tag)) || '';
  const L = KW.filter(k => k.wide || k.what === famShort);
  let hit = false; for (let i = 0; i < L.length && !hit; i++) if (L[i].test(word)) hit = true;
  if (!hit) { wMiss++; wByTag[tag] = (wByTag[tag] || 0) + 1; (wEx[tag] = wEx[tag] || []).length < 60 && wEx[tag].push(word); } });

const R = { books: did, seen, miss, byWhat, noList, words: { seen: wSeen, miss: wMiss, byTag: wByTag }, ex, wEx };
fs.writeFileSync(out, JSON.stringify(R, null, 1));
const pc = (a, b) => b ? (100 * a / b).toFixed(2) + '%' : '—';
console.log('\nsentences ' + seen.s + ' · no kind ' + miss.s + ' (' + pc(miss.s, seen.s) + ')');
console.log('clauses   ' + seen.c + ' · no kind ' + miss.c + ' (' + pc(miss.c, seen.c) + ')');
console.log('phrases   ' + seen.p + ' · no kind ' + miss.p + ' (' + pc(miss.p, seen.p) + ')');
console.log('words     ' + wSeen + ' · no kind ' + wMiss + ' (' + pc(wMiss, wSeen) + ')');
console.log('by form:', JSON.stringify(byWhat));
console.log('forms with no kinds at all:', JSON.stringify(noList));
console.log('→ ' + out);
