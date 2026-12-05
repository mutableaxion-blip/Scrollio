// Who speaks each quote of the feed. The voices are set by reading every quote on its own page (see VOICES.md), not by rule.
//   node tools/library-sort/voices.js batches <dir> [size]   write the reading sheets: every quote with the page around it, book by book
//   node tools/library-sort/voices.js sample <dir> <n> <out>  a sheet of n quotes drawn evenly from the sheets in <dir>, for a second reading
//   node tools/library-sort/voices.js gather <dir>            read the readers' answers (out-*.jsonl in <dir>), check them, write voices.json
//   node tools/library-sort/voices.js report                  what voices.json holds
//   node tools/library-sort/voices.js agree <dir>             compare voices.json with a second reading (out-*.jsonl in <dir>)
//   node tools/library-sort/voices.js kept                    compare voices.json with the speakers the feed kept before the reading
//   node tools/library-sort/voices.js apply                   write the sure voices into index.html (the VOICE_DATA line)
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const HAND = path.join(__dirname, 'voices-by-hand.json');   // quotes settled by hand after the reading: uid -> the fields to change
const ROOT = path.join(__dirname, '..', '..'), WORKS = path.join(ROOT, 'android/app/src/main/assets/works'), FILE = path.join(ROOT, 'index.html'), KEPT = path.join(__dirname, 'voices.json');
const SORTS = ['author', 'narrator', 'character', 'person', 'poem', 'personified', 'body', 'book', 'saying', 'editor', 'other'];
const HOWS = ['', 'told', 'quoted'], SURE = ['named', 'clear', 'unsure'], TO = ['', 'person', 'group', 'God', 'self', 'reader', 'other'];
const VOICED = /novel|short story|play|poem|scripture|memoir|history|fable|epic|dialogue|drama|tale|^$/i;

function load() {
  const L = fs.readFileSync(FILE, 'utf8').split('\n');
  const at = L.findIndex(x => x.startsWith('  var ENTRIES = [')); let end = at; while (!/^\s*\];\s*$/.test(L[end])) end++;
  const ENTRIES = JSON.parse('[' + L.slice(at + 1, end).join('\n') + ']').filter(e => e.origin === 'quote' && e.kind === 'sentence');
  const sl = L.find(x => x.startsWith('  const SCROLIO = ')), SCROLIO = JSON.parse(sl.slice('  const SCROLIO = '.length).replace(/;\s*$/, ''));
  return { ENTRIES, SCROLIO };
}
const texts = new Map(), text = k => { if (!texts.has(k)) { const f = path.join(WORKS, k + '.txt.gzt'); texts.set(k, fs.existsSync(f) ? zlib.gunzipSync(fs.readFileSync(f)).toString('utf8') : null); } return texts.get(k); };
const flat = s => s.replace(/\r/g, '').replace(/\n{2,}/g, ' ¶ ').replace(/\n/g, ' / ').replace(/[ \t]+/g, ' ').trim();
const wrap = (s, n) => { const out = []; while (s.length > n) { let i = s.lastIndexOf(' ', n); if (i < n / 2) i = n; out.push(s.slice(0, i)); s = s.slice(i + 1); } out.push(s); return out.join('\n'); };
const HEAD = /^[ \t]*((?:CHAPTER|Chapter|BOOK|Book|ACT|Act|SCENE|Scene|LETTER|Letter|PART|Part|CANTO|Canto|SECTION|Section|PSALM|Psalm|STAVE|ESSAY|LECTURE|Lecture|VOLUME|Volume)\b[^\n]{0,80})$/gm;
const TAG = /^[ \t]*([A-Z][A-Za-z]{1,14}\.|[A-Z][A-Z .']{2,28}[.:]?)[ \t]*$/gm;
const last = (re, s) => { re.lastIndex = 0; let m, got = ''; while ((m = re.exec(s))) got = m[1]; return got.trim(); };

function block(e, q) {           // one quote as the reader sees it: no kept speaker, so that the reading is blind
  const voiced = VOICED.test(e.genre || ''), lines = ['### ' + e.uid];
  lines.push('book: ' + (e.work || '?') + ' | by: ' + (e.author || '?') + ' | kind of book: ' + (e.genre || '?') + (e.loc ? ' | place: ' + e.loc : '') + (e.year ? ' | year: ' + e.year : '') + (e.translator ? ' | tr. ' + e.translator : ''));
  const t = q ? text(String(q[0])) : null;
  if (!t) { lines.push('(the page is not in the library: only the quote can be read)', 'QUOTE: «' + flat(e.text) + '»'); return lines.join('\n'); }
  const a = q[1], b = q[2], pre = voiced ? 1300 : 750, post = voiced ? 320 : 250;
  const head = last(HEAD, t.slice(Math.max(0, a - 60000), a)); if (head) lines.push('heading: ' + head.slice(0, 90));
  if (/play/i.test(e.genre || '') || /Shakespeare/.test(e.author || '')) { const tag = last(TAG, t.slice(Math.max(0, a - 6000), a)); if (tag) lines.push('last line that looks like a speaker\'s name: ' + tag); }
  lines.push('before: ' + wrap('…' + flat(t.slice(Math.max(0, a - pre), a)), 1500));
  lines.push('QUOTE: «' + flat(t.slice(a, b)) + '»');
  lines.push('after: ' + wrap(flat(t.slice(b, b + post)) + '…', 1500));
  return lines.join('\n');
}
function ordered() {              // every quote, book by book in the book's own order, so one reader meets all of a book's voices
  const { ENTRIES, SCROLIO } = load();
  return ENTRIES.map(e => ({ e, q: SCROLIO.qpos[e.uid] || null })).sort((x, y) => { const kx = x.q ? String(x.q[0]) : '~', ky = y.q ? String(y.q[0]) : '~'; return kx < ky ? -1 : kx > ky ? 1 : (x.q ? x.q[1] - y.q[1] : 0) || (x.e.uid < y.e.uid ? -1 : 1); });
}
const cmd = process.argv[2];
if (cmd === 'batches') {
  const dir = process.argv[3], CAP = +(process.argv[4] || 215000); fs.mkdirSync(dir, { recursive: true });
  const all = ordered(); let n = 0, cur = [], size = 0, lastKey = null; const sheets = [];
  const flush = () => { if (!cur.length) return; n++; const f = path.join(dir, 'sheet-' + String(n).padStart(2, '0') + '.txt'); fs.writeFileSync(f, cur.map(x => x.s).join('\n\n') + '\n'); sheets.push([f, cur.length, size]); cur = []; size = 0; };
  for (const x of all) { const s = block(x.e, x.q), key = x.q ? String(x.q[0]) : '~';
    if (size + s.length > CAP || (size > CAP * 0.8 && key !== lastKey)) flush();
    cur.push({ s }); size += s.length + 2; lastKey = key; }
  flush(); sheets.forEach(x => console.log(path.basename(x[0]), x[1], 'quotes', x[2], 'chars')); console.log('quotes', all.length, 'sheets', sheets.length);
} else if (cmd === 'places') {      // each quote's book and place, with the voice read for it: for voice_read.py quotes
  const V = new Map(JSON.parse(fs.readFileSync(path.join(__dirname, 'voices.json'), 'utf8')).map(v => [v.uid, v]));
  fs.writeFileSync(process.argv[3], JSON.stringify(ordered().filter(x => x.q && V.has(x.e.uid)).map(x => ({ uid: x.e.uid, key: String(x.q[0]), a: x.q[1], b: x.q[2], who: V.get(x.e.uid).who, sort: V.get(x.e.uid).sort, sure: V.get(x.e.uid).sure }))));
} else if (cmd === 'sample') {
  const dir = process.argv[3], want = +process.argv[4], out = process.argv[5];
  const blocks = fs.readdirSync(dir).filter(f => /^sheet-\d+\.txt$/.test(f)).sort().flatMap(f => fs.readFileSync(path.join(dir, f), 'utf8').split(/\n\n(?=### )/));
  const step = blocks.length / want, pick = []; for (let i = 0; i < want; i++) pick.push(blocks[Math.floor(i * step + step / 2)]);
  fs.writeFileSync(out, pick.join('\n\n').trim() + '\n'); console.log('sample of', pick.length, 'from', blocks.length, 'written', out);
} else if (cmd === 'gather') {
  const dir = process.argv[3], { ENTRIES } = load(), want = new Map(ENTRIES.map(e => [e.uid, e])), got = new Map(), bad = [];
  for (const f of fs.readdirSync(dir).filter(f => /^out-\d+\.jsonl$/.test(f)).sort()) fs.readFileSync(path.join(dir, f), 'utf8').split('\n').filter(x => x.trim()).forEach((ln, i) => {
    let r; try { r = JSON.parse(ln); } catch (err) { bad.push(f + ':' + (i + 1) + ' not JSON'); return; }
    const why = !want.has(r.uid) ? 'no such quote' : got.has(r.uid) ? 'read twice' : !r.who && r.sure !== 'unsure' ? 'no who' : !SORTS.includes(r.sort) ? 'sort ' + r.sort : !HOWS.includes(r.how || '') ? 'how ' + r.how : !SURE.includes(r.sure) ? 'sure ' + r.sure : !TO.includes(r.toSort || '') ? 'toSort ' + r.toSort : (r.how ? !r.via : !!r.via) ? 'via and how do not go together' : '';
    if (why) { bad.push(f + ':' + (i + 1) + ' ' + r.uid + ' ' + why); if (why !== 'no such quote' && why !== 'read twice' && !got.has(r.uid)) got.set(r.uid, r); return; } got.set(r.uid, r); });
  const missing = [...want.keys()].filter(u => !got.has(u));
  console.log('quotes', want.size, '| read', got.size, '| not read', missing.length, missing.slice(0, 12).join(' '), '| faults', bad.length); bad.slice(0, 30).forEach(x => console.log('  ', x));
  const hand = fs.existsSync(HAND) ? JSON.parse(fs.readFileSync(HAND, 'utf8')) : {}; let byHand = 0;
  const rows = [...got.values()].sort((x, y) => x.uid < y.uid ? -1 : 1).map(r => { const h = hand[r.uid]; if (h) { r = Object.assign({}, r, h); byHand++; } return { uid: r.uid, who: r.who || '', sort: r.sort, via: r.via || '', how: r.how || '', to: r.to || '', toSort: r.toSort || '', cond: r.cond || '', sure: r.sure, note: r.note || '' }; });
  console.log('settled by hand', byHand, 'of', Object.keys(hand).length);
  fs.writeFileSync(KEPT, '[\n' + rows.map(r => JSON.stringify(r)).join(',\n') + '\n]\n'); console.log('written', KEPT, rows.length);
} else if (cmd === 'report') {
  const rows = JSON.parse(fs.readFileSync(KEPT, 'utf8')), tally = k => { const t = {}; rows.forEach(r => { t[r[k] || '-'] = (t[r[k] || '-'] || 0) + 1; }); return Object.entries(t).sort((a, b) => b[1] - a[1]).map(x => x.join(' ')).join(' · '); };
  console.log('voices', rows.length); for (const k of ['sort', 'sure', 'how', 'toSort']) console.log(k + ':', tally(k));
  const w = {}; rows.forEach(r => { w[r.who] = (w[r.who] || 0) + 1; }); console.log('different voices', Object.keys(w).length, '|', Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 30).map(x => x.join(' ')).join(' · '));
} else if (cmd === 'agree' || cmd === 'kept') {
  const rows = new Map(JSON.parse(fs.readFileSync(KEPT, 'utf8')).map(r => [r.uid, r])), { ENTRIES } = load(), E = new Map(ENTRIES.map(e => [e.uid, e]));
  const key = s => String(s || '').toLowerCase().replace(/^(the|a|an|father|saint|st\.?|king|mr\.?|mrs\.?|miss|dr\.?|sir|lord|lady|captain|professor) /, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const same = (a, b) => { a = key(a); b = key(b); return !!a && !!b && (a === b || a.includes(b) || b.includes(a) || a.split(' ').pop() === b.split(' ').pop()); };
  if (cmd === 'agree') {
    const dir = process.argv[3], second = []; fs.readdirSync(dir).filter(f => /^out-\d+\.jsonl$/.test(f)).sort().forEach(f => fs.readFileSync(path.join(dir, f), 'utf8').split('\n').filter(x => x.trim()).forEach(ln => second.push(JSON.parse(ln))));
    let n = 0, who = 0, sort = 0, both = 0, via = 0; const off = [];
    for (const b of second) { const a = rows.get(b.uid); if (!a) continue; n++; const w = same(a.who, b.who), s2 = a.sort === b.sort, v = (a.how || '') === (b.how || '') && (!a.via || same(a.via, b.via));
      if (w) who++; if (s2) sort++; if (v) via++; if (w && s2) both++; else off.push(b.uid + ' | ' + (E.get(b.uid) || {}).work + ' | first: ' + a.who + ' [' + a.sort + (a.via ? ' ' + a.how + ' ' + a.via : '') + '] ' + a.sure + ' | second: ' + b.who + ' [' + b.sort + (b.via ? ' ' + b.how + ' ' + b.via : '') + '] ' + b.sure); }
    console.log('read twice', n, '| same who', who, (100 * who / n).toFixed(1) + '%', '| same sort', sort, (100 * sort / n).toFixed(1) + '%', '| same who and sort', both, (100 * both / n).toFixed(1) + '%', '| same carrier', via, (100 * via / n).toFixed(1) + '%'); off.forEach(x => console.log('  ', x));
  } else {
    let n = 0, ok = 0; const off = [];
    for (const e of ENTRIES) { if (!e.speaker || e.speaker === e.author) continue; const a = rows.get(e.uid); if (!a) continue; n++; const k = e.speaker.split(/,| as told| quoted| disguised| to | of /)[0];
      if (same(a.who, k) || same(a.who, e.speaker) || same(a.via, k)) ok++; else off.push(e.uid + ' | ' + e.work + ' | kept: ' + e.speaker + ' | read: ' + a.who + ' [' + a.sort + (a.via ? ' ' + a.how + ' ' + a.via : '') + '] ' + a.sure + (a.note ? ' (' + a.note.slice(0, 70) + ')' : '')); }
    console.log('kept speakers', n, '| the reading agrees', ok, (100 * ok / n).toFixed(1) + '%'); off.forEach(x => console.log('  ', x));
  }
} else if (cmd === 'apply') {
  const rows = JSON.parse(fs.readFileSync(KEPT, 'utf8')), CODE = { author: 'a', narrator: 'n', character: 'c', person: 'p', poem: 'm', personified: 'f', body: 'b', book: 'k', saying: 's', editor: 'e' }, data = {}; let left = 0;
  for (const r of rows) { if (r.sure === 'unsure' || !CODE[r.sort] || !r.who) { left++; continue; } if (/[|"\\]/.test(r.who + r.via)) throw new Error('a name the line cannot hold: ' + r.uid + ' ' + r.who + ' ' + r.via);
    data[r.uid] = [r.who, CODE[r.sort], r.via, r.how === 'told' ? 't' : r.how === 'quoted' ? 'q' : ''].join('|').replace(/\|+$/, ''); }
  const L = fs.readFileSync(FILE, 'utf8').split('\n'), i = L.findIndex(x => x.startsWith('  const VOICE_DATA = ')); if (i < 0 || L.findIndex((x, j) => j > i && x.startsWith('  const VOICE_DATA = ')) >= 0) throw new Error('the VOICE_DATA line is not there once');
  L[i] = '  const VOICE_DATA = ' + JSON.stringify(data) + ';'; fs.writeFileSync(FILE, L.join('\n')); console.log('voices written', Object.keys(data).length, '| left without a voice', left, '| line', (L[i].length / 1024).toFixed(0) + ' KB');
} else console.log('usage: voices.js batches <dir> [size] | sample <dir> <n> <out> | gather <dir> | report | agree <dir> | kept | apply');
