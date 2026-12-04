// Each quote of the feed keeps its place in its book (SCROLIO.qpos in index.html: book, start, end, in characters). The reader marks
// the quote there, and anything that asks what stands around a quote starts there. When a book's text changes (round 213 took the
// notices off the texts), every place in that book is off by one fixed amount. This finds each quote by its own first words,
// nearest to the kept place, and moves the place there.
//   node tools/library-sort/quote-places.js          report only
//   node tools/library-sort/quote-places.js write    rewrite the places in index.html (nothing else in that line moves)
// Run it after any change to the texts in android/app/src/main/assets/works.
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..'), WORKS = path.join(ROOT, 'android/app/src/main/assets/works'), FILE = path.join(ROOT, 'index.html');
const html = fs.readFileSync(FILE, 'utf8'), L = html.split('\n');
const at = L.findIndex(x => x.startsWith('  var ENTRIES = [')); let end = at; while (!/^\s*\];\s*$/.test(L[end])) end++;
const ENTRIES = JSON.parse('[' + L.slice(at + 1, end).join('\n') + ']'), byUid = new Map(ENTRIES.filter(e => e.uid).map(e => [e.uid, e]));
const si = L.findIndex(x => x.startsWith('  const SCROLIO = ')), PRE = '  const SCROLIO = ', body = L[si].slice(PRE.length).replace(/;\s*$/, ''), tailOf = L[si].slice(PRE.length + body.length);
const SCROLIO = JSON.parse(body);   // read only: the line is edited as text, entry by entry, so nothing else in it moves
const T = new Map(), text = k => { if (!T.has(k)) { const f = path.join(WORKS, k + '.txt.gzt'); T.set(k, fs.existsSync(f) ? zlib.gunzipSync(fs.readFileSync(f)).toString('utf8') : null); } return T.get(k); };
const norm = s => String(s || '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase();
const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), SEP = '[^\\p{L}\\p{N}]+';
const words = s => s.replace(/[“”"‘’'`]/g, ' ').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const holds = (t, a, e) => { const w = words(e.text).slice(0, 5).join(' ').toLowerCase(); return !!w && norm(t.slice(a - 2, a + 400)).startsWith(w); };   // the place opens with the quote's own first words
const rows = [];
for (const [uid, q] of Object.entries(SCROLIO.qpos)) { const e = byUid.get(uid); if (!e || e.kind !== 'sentence') continue; const k = String(q[0]), t = text(k); if (t === null || !e.text) continue;
  const r = { uid, k, a: q[1], b: q[2], ok: false, shift: null, all: [] }; rows.push(r);
  const W = words(e.text).slice(0, 7); if (W.length < 3) continue; const re = new RegExp(W.map(esc).join(SEP), 'giu'); let m, best = -1; while ((m = re.exec(t))) { r.all.push(m.index); if (best < 0 || Math.abs(m.index - r.a) < Math.abs(best - r.a)) best = m.index; }
  if (best >= 0) { r.shift = best - r.a; r.ok = Math.abs(r.shift) <= 3; } }   // within three characters (a quotation mark, a space): the place is right as kept
// a book's own shift: the one most of its moved quotes share
const byBook = new Map(); rows.filter(r => r.shift !== null && !r.ok).forEach(r => { if (!byBook.has(r.k)) byBook.set(r.k, new Map()); const M = byBook.get(r.k); M.set(r.shift, (M.get(r.shift) || 0) + 1); });
let moved = 0, odd = 0, lost = 0; const oddRows = [];
for (const r of rows) { if (r.ok) continue; if (r.shift === null) { lost++; continue; }
  const M = byBook.get(r.k), mode = [...M.entries()].sort((x, y) => y[1] - x[1])[0][0];
  let sh = r.shift; if (sh !== mode && r.all.some(x => Math.abs(x - (r.a + mode)) <= 3)) sh = mode; if (sh !== mode) { odd++; oddRows.push(r.uid + ' ' + r.k + ' own ' + r.shift + ' book ' + mode); }
  r.to = [r.a + sh, r.b + sh]; moved++; }
console.log('quotes with a place', rows.length, '| already right', rows.filter(r => r.ok).length, '| moved', moved, '| in books', new Set(rows.filter(r => r.to).map(r => r.k)).size, '| not by the book\'s own shift', odd, '| not found', lost);
console.log(oddRows.slice(0, 8).join('\n'));
if (process.argv[2] === 'write') {
  let line = L[si], n = 0;
  for (const r of rows.filter(r => r.to)) { const head = '"' + r.uid + '":[', i = line.indexOf(head); if (i < 0 || line.indexOf(head, i + 1) >= 0) throw new Error('the entry of ' + r.uid + ' is not there once');
    const j = line.indexOf(']', i), parts = line.slice(i + head.length, j).split(','); if (parts.length !== 3 || +parts[1] !== r.a || +parts[2] !== r.b) throw new Error('the entry of ' + r.uid + ' is not as read: ' + line.slice(i, j + 1));
    line = line.slice(0, i + head.length) + parts[0] + ',' + r.to[0] + ',' + r.to[1] + line.slice(j); n++; }
  const back = JSON.parse(line.slice(PRE.length).replace(/;\s*$/, '')); for (const r of rows) { const q = back.qpos[r.uid], want = r.to || [r.a, r.b]; if (q[1] !== want[0] || q[2] !== want[1]) throw new Error('not as meant: ' + r.uid); }
  if (Object.keys(back.qpos).length !== Object.keys(SCROLIO.qpos).length || JSON.stringify(back.works) !== JSON.stringify(SCROLIO.works) || JSON.stringify(back.deep) !== JSON.stringify(SCROLIO.deep)) throw new Error('something else moved');
  L[si] = line; fs.writeFileSync(FILE, L.join('\n')); console.log('written:', n, 'places');
}
