// Readfeed 228, Part 1: the sorts as the full-screen opening menu (SPEC 2.8). Jordan, 2026-12-08: "make it so I may toggle the mini reader
// blob menu sorts and only the sorts with their units become the sorts on the main menu but make it full screen when on the main menu.
// That way the whole corpus is accessible and navigable as soon as you open the app."
//
// What this suite holds the home to, each where it can be seen from outside (the page is served as the other suites in this folder serve it):
//   T1.1  the switch works both ways: ◉ Sorts on the Pool's top bar, ≋ Pool in the sorts' head, Sorts in the Menu's "Squares layout",
//         and ⌂ Home in the mini reader's pool (with its toast and Undo, the pool left open). sq.lay is stored, LAYOUT_V is as it was,
//         the Pool is still the first look of a new profile, and Sorts is greyed and inert under the Portal gateway
//   T1.2  full screen: the home's root is #squares .sq-board's own box (±1 px) at 412x900, 900x412 and 800x1280; no veil, no ✕; the
//         board's own top bar and hint are away, ENTER stays; no head button is clipped, covered or wrapped
//   T1.4  the Weaver mini reader's ◉ opens its pool over the home, which is parked, not closed; both paint (no drop pixel is white, the
//         liquid behind is not white), no id stands twice in the page and every url(#…) of a pool is answered inside that pool; when the
//         door's pool closes the home is back on the same screen with the same numbers
//   T1.6  list honesty: the list's length is its drop's number; in a book that holds repeated lines and lines the feed's SKIP drops (its
//         "etext" and Project Gutenberg notices), found by a walk of the book made here, outside the page, the list holds every one of
//         them, each place its own row; "each place counted" is said
//   T1.7  jump: 50 seeded places in two books (one of them the book with repeats), typed into the list, land on the row that walk gives
//   T1.8  round trip: a row's tap shows the piece in #reader at its own paragraph; Back reopens the same list at the same row; ⌂ Shelf,
//         then Back, returns to the same screen
//   T1.9  Back and Escape close a card, the head's menu, a row's card, the list, the find, then one level, and leave only at the root;
//         typing in ⌕ is the find's own (Backspace takes a letter, not a level)
//   T1.10 with the kinds layer blocked the Pool is drawn with its one quiet line within BOOT_MS, sq.lay is kept, and the next launch
//         with the layer back opens the sorts again
//   W1    the worker's walker is tools/library-sort/kindswalk.js, byte for byte, and its sha is the one in library-chief's head
//   T1.13 (--perf) at 4x CPU (CDP), with a long-task observer in the page: the root drawn after #squares shows, the long tasks while it
//         opens, a level change to its first frame, a cold list page for a book of median size, and (Readfeed 228 fix) the launch's first
//         list until its repeated lines are marked: no long task over 200 ms. Every figure goes to perf.json.
//
//   node tools/home/sorts-test.js                 T1.1 – T1.10 and W1
//   node tools/home/sorts-test.js --perf          T1.13 alone; writes perf.json into OUT (default: the system's temp folder)
//   node tools/home/sorts-test.js --shots <dir>   the screens, at deviceScaleFactor 2, and nothing judged
// Needs Playwright (NODE_PATH to where it is installed).
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..', '..'), ASSETS = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets'), WORKS = path.join(ASSETS, 'works'), ORIGIN = 'https://scrollio.test';
const OUT = process.env.OUT || require('os').tmpdir();
const ARG = process.argv.slice(2), PERF = ARG.includes('--perf'), SHOTS = ARG.includes('--shots') ? ARG[ARG.indexOf('--shots') + 1] : '';
const KW = require(path.join(ROOT, 'tools', 'library-sort', 'kindswalk.js'));

/* ---------- the only figures written down in this file, and where each came from ---------- */
/* The library's own numbers are never written here: a drop's number is read off the drop, a book's places are walked here from the kinds
   layer's head (its programs and orders of first claim) with tools/library-sort/kindswalk.js, and the home's knobs (BOOT_MS, the head's
   height, the list's page) are read from the page's own SORTS and ReadfeedBlobs.cfg. */
const FIXED = {
  VIEWS: [{ width: 412, height: 900 }, { width: 900, height: 412 }, { width: 800, height: 1280 }],   /* SPEC T1.2: a phone's glass, the same glass turned, a tablet's */
  RECT_TOL: 1,                        /* SPEC T1.2: ±1 px */
  LAYOUT: 'pool', LAYOUT_V: 2,        /* main's index.html (git show main:index.html, 2026-12-08): SQUARES.LAYOUT "pool", LAYOUT_V 2. Part 1 must leave both alone */
  KEY: 'lexicon-feed-squares',        /* SPEC 2.1: where sq.lay is stored */
  WHOLE: { path: ['s', 'SF.d'], node: 'SF.d.1' },   /* a kind with kinds within it, listed whole by ☰ List (Statements › Plain) */
  HONEST: { path: ['s', 'SF.f'], node: 'SF.f.10', book: '16686' },   /* a kind and a book found by a search made beforehand over the 91 books whose text holds a line the feed's
                                         SKIP drops ("Verses for Children" under Fragments › Another loose line: its publisher's closing notice, and two verses' refrains).
                                         The test does not trust the choice: it walks the book again and fails if the book holds no such line or no repeated line there */
  JUMP: { books: ['2701', '1342'], N: 50, SEED: 228 },   /* SPEC T1.7: 50 places in two books of WHOLE's list, the first of them with repeated lines (asserted); the seed is the round's number */
  WHITE: [255, 255, 255],             /* SPEC T1.4: what a pool whose paint is not found shows */
  SLOW_MS: 1500,                         /* K1: how late a slow kinds layer answers (the test's; under SORTS.BOOT_MS) */
  LATE_MS: 4000,                      /* BUG-c: a kinds layer that answers later than the old BOOT_MS (2500), as on a tablet's slow launch; the test's, under SORTS.BOOT_MS (asserted) */
  OLD_BOOT_MS: 2500,                  /* BUG-c: SPEC 2.6's BOOT_MS, which gave up on a slow tablet launch */
  HOLD_MS: 900,                       /* a finger held longer than the pool's own hold (cfg.hold.MS is asserted to be shorter) */
  FRAME_MS: 50,                       /* the test's own slack where a deadline is a timer: the frame that draws what the timer decided */
  WEAVER_MS: 6000, FEED_MS: 7000,     /* the Weaver's dock and its mini reader are another page in a frame; these waits are the ones tools/leeriana/pool-test.js uses */
  PERF: { RATE: 4, ROOT_MS: 600, LONG_MS: 200, LEVEL_MS: 150, LIST_MS: 1500, RUNS: 3, SETTLE_MS: 7000 }   /* SPEC T1.13 and I8; RUNS and SETTLE_MS are the test's */
};

const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.gz': 'application/gzip', '.gzt': 'application/gzip', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp' };
function serve(url) { const p = decodeURIComponent(new URL(url).pathname), file = p === '/index.html' ? path.join(ROOT, 'index.html') : path.join(ASSETS, p); let body = null, type = TYPES[path.extname(p)] || 'application/octet-stream';
  if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file); else if (p.endsWith('.gz') && fs.existsSync(file + 't')) body = fs.readFileSync(file + 't');
  else if (p.endsWith('.meta.json') && fs.existsSync(file.replace(/\.meta\.json$/, '.meta.gzt'))) { body = zlib.gunzipSync(fs.readFileSync(file.replace(/\.meta\.json$/, '.meta.gzt'))); type = 'application/json'; }
  return body === null ? { status: 404, body: 'not here' } : { status: 200, contentType: type, body, headers: { 'access-control-allow-origin': '*' } }; }
let fails = 0, passes = 0; const ok = (n, c, m) => { if (c) passes++; else fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (m !== undefined ? '  ' + (typeof m === 'string' ? m : JSON.stringify(m)).slice(0, 700) : '')); };
const note = t => console.log('      NOTE ' + t);
const sleep = ms => new Promise(z => setTimeout(z, ms));
const N = n => (+n || 0).toLocaleString('en-US');
const norm = s => String(s).replace(/_/g, '').replace(/\s+/g, ' ').trim();
const gz = f => zlib.gunzipSync(fs.readFileSync(path.join(WORKS, f))).toString('utf8');
function rnd(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/* ---------- a walk of one book made here, outside the page: every node's places, in the book's own order ---------- */
/* As tools/library-sort/chief-test.js S5 walks: from the kinds layer's head alone (its programs, its chiefly orders, its tree), with
   kindswalk.js. A place is [a, l, i]: where the piece starts in the book's text, how long it is, and the sentence it stands in. */
function outsideWalk() {
  const raw = gz('library-kinds.units.gzt'), KH = JSON.parse(raw.slice(0, raw.indexOf('\n')));
  const fams = {}; KH.systems.forEach(S => S.families.forEach(f => { fams[f.code] = Object.assign({ unit: S.unit }, f); }));
  const pieceFams = Object.keys(fams).filter(c => fams[c].unit !== 'w'), kidsOf = {};
  Object.keys(KH.kinds).forEach(c => { const u = KH.kinds[c].up; if (u) (kidsOf[u] = kidsOf[u] || []).push(c); });
  const K = Object.keys(KH.kinds).filter(c => KH.kinds[c].unit !== 'w' && KH.progs[c]).map((c, ix) => ({ code: c, ix, k: KH.kinds[c], test: KW.tester(KH.progs[c]) }));
  const ixOf = {}; K.forEach(x => { ixOf[x.code] = x.ix; });
  const famOf = { s: {}, c: {}, p: {} }; pieceFams.forEach(f => { famOf[fams[f].unit][fams[f].what] = f; });
  const order = {}; pieceFams.forEach(f => { const own = fams[f].kinds.filter(c => KH.kinds[c].level === 2), said = (fams[f].chiefly || []).map(c => String(c).indexOf('.') < 0 ? f + '.' + c : String(c));
    const list = said.filter(c => own.indexOf(c) >= 0); own.forEach(c => { if (list.indexOf(c) < 0) list.push(c); });
    order[f] = list.filter(c => ixOf[c] !== undefined).map(c => [ixOf[c], (kidsOf[c] || []).map(x => ixOf[x]).filter(x => x !== undefined), !!(kidsOf[c] || []).length]); });
  const lists = { s: {}, c: {}, p: {} }, listFor = (u, w) => lists[u][w] || (lists[u][w] = K.filter(x => x.k.unit === u && (x.k.wide || x.k.what === w)));
  return function walk(key) {
    const U = KW.parseUnits(gz(key + '.units.gzt')), T = gz(key + '.txt.gzt'), by = {}, mark = new Uint8Array(K.length), out = new Int32Array(2);
    const put = (c, a, l, i) => { (by[c] = by[c] || []).push([a, l, i]); };
    const piece = (u, what, a, l, i) => { const fam = famOf[u][what], L = listFor(u, what), hit = [];
      if (L.length) { const t = KW.clean(T.slice(a, a + l)); L.forEach(x => { if (x.test(t)) { mark[x.ix] = 1; hit.push(x.ix); } }); }
      if (fam) put(fam, a, l, i);
      if (KW.chiefOf(order[fam], mark, out)) { put(K[out[0]].code, a, l, i); if (out[1] >= 0) put(K[out[1]].code, a, l, i); else if (out[1] === KW.REST) put(K[out[0]].code + '~rest', a, l, i); }
      else if (fam) put(fam + '~rest', a, l, i);
      hit.forEach(x => { mark[x] = 0; }); };
    for (let i = 0; i < U.n; i++) piece('s', String.fromCharCode(U.SF[i]), U.S0[i], U.SL[i], i);
    for (let j = 0; j < U.C.length; j += 6) piece('c', String.fromCharCode(U.C[j + 3]), U.C[j + 1], U.C[j + 2], U.C[j]);
    for (let j = 0; j < U.P.length; j += 4) piece('p', String.fromCharCode(U.P[j + 3]), U.P[j + 1], U.P[j + 2], U.P[j]);
    return { by, T };
  };
}

/* ---------- BUG-a: names declared twice in one scope, read off the page's source with the TypeScript parser (NODE_PATH) ---------- */
function dupDecls() {
  const ts = require('typescript'), html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), out = { scopes: 0, dups: [] };
  for (const id of ['rf-blobs', 'rf-sortwork']) {
    const at = html.search(new RegExp('<script id="' + id + '"[^>]*>')), from = html.indexOf('>', at) + 1, src = html.slice(from, html.indexOf('</script>', from));
    if (at < 0) { out.dups.push(id + ': not found'); continue; }
    const sf = ts.createSourceFile(id + '.js', src, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS), line = n => sf.getLineAndCharacterOfPosition(n.getStart()).line + 1;
    const isScope = n => ts.isSourceFile(n) || ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n) || ts.isMethodDeclaration(n);
    const scan = scope => { out.scopes++; const fns = {}, vars = {};
      const walk = n => { if (n !== scope && isScope(n)) { if (ts.isFunctionDeclaration(n) && n.name) (fns[n.name.text] = fns[n.name.text] || []).push(line(n)); scan(n); return; }
        if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.parent && ts.isVariableDeclarationList(n.parent) && !(n.parent.flags & (ts.NodeFlags.Let | ts.NodeFlags.Const))) (vars[n.name.text] = vars[n.name.text] || []).push(line(n));
        ts.forEachChild(n, walk); };
      ts.forEachChild(scope, walk);
      Object.keys(fns).forEach(k => { if (fns[k].length > 1) out.dups.push(id + ': function ' + k + ' twice (lines ' + fns[k].join(', ') + ' of the block)'); if (vars[k]) out.dups.push(id + ': function and var ' + k + ' (lines ' + fns[k].concat(vars[k]).join(', ') + ')'); }); };
    scan(sf);
  }
  return out;
}

/* ---------- the page ---------- */
async function newPage(b, view, opt) {
  opt = opt || {};
  const ctx = await b.newContext({ viewport: view || FIXED.VIEWS[0], deviceScaleFactor: opt.dsf || 1, hasTouch: true }), pg = await ctx.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(String(e.message).slice(0, 300)));
  if (opt.init) await ctx.addInitScript(opt.init);
  await ctx.route(ORIGIN + '/**', r => { const u = r.request().url(), how = opt.kinds ? opt.kinds() : 'ok';
    if (/\/works\/library-kinds\./.test(u) && how === '404') return r.fulfill({ status: 404, body: 'not here' });
    if (/\/works\/library-kinds\./.test(u) && how === 'hang') return;                 /* never answered */
    if (/\/works\/library-kinds\./.test(u) && how === 'slow') return void setTimeout(() => r.fulfill(serve(u)).catch(() => {}), FIXED.SLOW_MS);
    if (/\/works\/library-kinds\./.test(u) && how === 'late') return void setTimeout(() => r.fulfill(serve(u)).catch(() => {}), FIXED.LATE_MS);   /* BUG-c */   /* answered late */
    return r.fulfill(serve(u)); });
  await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 180000 });
  await pg.waitForFunction(() => window.ReadfeedBlobs && window.ReadfeedWeaverKinds && window.__lexicon && window.__lexicon.sortsSwitch && window.__lexicon.squaresOpen, null, { timeout: 60000 });
  return { ctx, pg, errs };
}
const homeUp = pg => pg.waitForFunction(() => { const s = window.ReadfeedBlobs.state(); return window.__lexicon.squaresOpen() && s.open && s.box === 'home' && !s.parked && s.drops && s.drops.length > 0; }, null, { timeout: 30000 });
const sqState = pg => pg.evaluate(k => { const L = window.__lexicon, s = L.squares; let st = null; try { st = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { st = null; }
  return { lay: s.lay, open: L.squaresOpen(), pool: !!(s.pool && s.pool.running), stored: st && { lay: st.lay, lv: st.lv }, sorts: L.sortsState() }; }, FIXED.KEY);
const pool = pg => pg.evaluate(() => window.ReadfeedBlobs.state());
const list = pg => pg.evaluate(() => window.ReadfeedBlobs.list());
const listIdle = pg => pg.waitForFunction(() => { const l = window.ReadfeedBlobs.list(); return l.open && l.n != null && !l.busy; }, null, { timeout: 180000 });
/* Readfeed 229: a tap on a drop with nothing under it opens its lines as drops; its list is one tap further, on ☰ List */
const leafList = async (pg, x, y) => { await pg.mouse.click(x, y); await pg.waitForFunction(() => { const s = window.ReadfeedBlobs.state(); return s.lines && !s.lines.busy; }, null, { timeout: 30000 }); await pg.click('#rf-home .bb-use'); await listIdle(pg); };
const linesOut = pg => pg.evaluate(() => { const B = window.ReadfeedBlobs; if (B.state().lines) B.back(); });
const toRoot = pg => pg.evaluate(() => { const B = window.ReadfeedBlobs; while (B.list().open) B.listBack(); B.shut(); while (B.state().path.length) B.back(); });
const walkTo = (pg, p) => pg.evaluate(p => { const B = window.ReadfeedBlobs; while (B.list().open) B.listBack(); B.shut(); while (B.state().path.length) B.back(); p.forEach(k => B.pick(k)); }, p);
const snap = pg => pg.evaluate(() => { const s = window.ReadfeedBlobs.state(); return { sq: window.__lexicon.squaresOpen(), box: s.box || '', path: (s.path || []).join('/'), card: !!(s.card && s.card.open), menu: !!s.menu, list: !!(s.list && s.list.open), rowCard: !!(s.list && s.list.open && s.list.card), find: !!(s.seek && s.seek.open) }; });
/* where a drop stands on the glass: the drops are placed in the svg's own coordinates */
const dropAt = (pg, key, fx, fy) => pg.evaluate(({ k, fx, fy }) => { const B = window.ReadfeedBlobs, s = B.state(), d = s.drops.filter(x => x.key === k)[0], svg = B.root().querySelector('.bb-svg'), r = svg.getBoundingClientRect(), vb = svg.getAttribute('viewBox').split(/\s+/).map(Number);
  return d ? { x: r.left + (d.cx + d.rr * fx) / vb[2] * r.width, y: r.top + (d.cy + d.rr * fy) / vb[3] * r.height, label: d.label } : null; }, { k: key, fx: fx || 0, fy: fy || 0 });
/* the colours of the screen at some points, read off a screenshot */
async function pixels(pg, pts) { const png = await pg.screenshot();
  return pg.evaluate(async ({ b64, pts }) => { const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob()), cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
    const g = cv.getContext('2d'); g.drawImage(im, 0, 0); return pts.map(p => Array.from(g.getImageData(Math.max(0, Math.min(im.width - 1, Math.round(p[0]))), Math.max(0, Math.min(im.height - 1, Math.round(p[1]))), 1, 1).data).slice(0, 3)); },
    { b64: png.toString('base64'), pts }); }
/* what the top pool paints: six points inside every drop, off its name and inside its rim (0.6 of the radius from the centre: up and down,
   and the four diagonals), and the liquid at two corners of the glass. A drop whose paint is not found is white all over; a painted dark
   drop carries a white rim and a white name, so one point alone can be white on a painted drop (the first form of this check read one
   point at 0.88 of the radius, on the rim of the dark Adverbs drop, and failed a pool that painted). A drop is judged unpainted when half
   or more of its points are white */
const PAINT_AT = [[0.42, -0.42], [-0.42, -0.42], [0.42, 0.42], [-0.42, 0.42], [0, -0.6], [0, 0.6]];
async function paint(pg) {
  const G = await pg.evaluate(AT => { const B = window.ReadfeedBlobs, s = B.state(), R = B.root(), svg = R.querySelector('.bb-svg'), r = svg.getBoundingClientRect(), vb = svg.getAttribute('viewBox').split(/\s+/).map(Number);
    const X = x => r.left + x / vb[2] * r.width, Y = y => r.top + y / vb[3] * r.height;
    return { root: R.id, drops: s.drops.map(d => ({ key: d.key, p: AT.map(a => [X(d.cx + d.rr * a[0]), Y(d.cy + d.rr * a[1])]) })), corners: [[r.left + 4, r.top + 4], [r.right - 4, r.bottom - 4]] }; }, PAINT_AT);
  const k = PAINT_AT.length, px = await pixels(pg, [].concat(...G.drops.map(d => d.p)).concat(G.corners)), nd = G.drops.length * k;
  return { root: G.root, drops: G.drops.map((d, i) => { const c = px.slice(i * k, i * k + k); return { key: d.key, rgb: c[0], white: c.filter(isWhite).length, of: k }; }), liquid: px.slice(nd) };
}
const isWhite = c => c[0] === FIXED.WHITE[0] && c[1] === FIXED.WHITE[1] && c[2] === FIXED.WHITE[2];
/* every id of a pool (its root's and every one inside it) that stands more than once in the page, and every url(#…) of a pool that is not
   answered inside that pool. other: ids that stand twice elsewhere in the page, which are not the pools' and are reported, not judged */
const idFaults = pg => pg.evaluate(() => { const seen = {}, twice = [], other = []; document.querySelectorAll('[id]').forEach(e => { seen[e.id] = (seen[e.id] || 0) + 1; });
  document.querySelectorAll('.rf-pool, .rf-pool [id]').forEach(e => { if (e.id && seen[e.id] > 1 && twice.indexOf(e.id) < 0) twice.push(e.id); });
  Object.keys(seen).forEach(k => { if (seen[k] > 1 && twice.indexOf(k) < 0) other.push(k + ' ×' + seen[k]); });
  const stray = []; document.querySelectorAll('.rf-pool').forEach(R => { R.querySelectorAll('*').forEach(e => { for (const a of e.attributes) { const m = /url\(#([^)]+)\)/.exec(a.value); if (m && !R.querySelector('#' + CSS.escape(m[1]))) stray.push(R.id + ': ' + m[1]); } }); });
  return { twice, stray, other, pools: [].map.call(document.querySelectorAll('.rf-pool'), R => R.id + ' (' + [].map.call(R.querySelectorAll('defs [id]'), x => x.id).join(' ') + ')') }; });
/* the home's root against the board, and its head, as a reader would see them */
const fullScreen = pg => pg.evaluate(tol => {
  const q = s => document.querySelector(s), box = e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom }; };
  const shown = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const home = q('#rf-home'), board = q('#squares .sq-board'), H = box(home), Bd = box(board), faults = [];
  ['l', 't', 'w', 'h'].forEach(k => { if (Math.abs(H[k] - Bd[k]) > tol) faults.push('root ' + k + ' ' + H[k] + ', board ' + Bd[k]); });
  if (H.w < innerWidth - tol) faults.push('the root is ' + H.w + ' wide on a glass of ' + innerWidth);
  if (home.querySelector('.bb-veil')) faults.push('a veil'); if (home.querySelector('.bb-x')) faults.push('an ✕');
  if (shown(q('#squares .sq-top'))) faults.push('.sq-top shows'); if (shown(q('#squares .sq-hint'))) faults.push('.sq-hint shows');
  const en = q('#squares .sq-enter'), E = en && box(en);
  if (!shown(en) || E.h < 20 || E.b > innerHeight + tol || E.t < H.b - tol) faults.push('.sq-enter: ' + JSON.stringify(E));
  const head = home.querySelector('.bb-head'), Hd = box(head), btns = [].filter.call(head.querySelectorAll('button'), shown), said = [];
  btns.forEach(b => { const r = box(b), name = b.className.replace('bb-b ', '') + ' "' + b.textContent + '"'; said.push(b.textContent);
    if (r.l < Hd.l - tol || r.r > Hd.r + tol || r.t < Hd.t - tol || r.b > Hd.b + tol) faults.push(name + ' leaves the head');
    if (r.l < -tol || r.r > innerWidth + tol) faults.push(name + ' leaves the glass');
    if (b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1) faults.push(name + ' is cut (' + b.scrollWidth + ' in ' + b.clientWidth + ')');
    if (r.h > 40) faults.push(name + ' is ' + r.h + ' high: wrapped');
    const top = document.elementFromPoint(r.l + r.w / 2, r.t + r.h / 2); if (top !== b && !b.contains(top)) faults.push(name + ' is covered by ' + (top && top.className));
    btns.forEach(o => { if (o !== b) { const s = box(o); if (Math.min(r.r, s.r) - Math.max(r.l, s.l) > 1 && Math.min(r.b, s.b) - Math.max(r.t, s.t) > 1) faults.push(name + ' overlaps ' + o.textContent); } }); });
  const crumb = home.querySelector('.bb-crumb'), C = box(crumb), trail = window.ReadfeedBlobs.state().crumb || [];
  /* the crumb fits (a fix after the phone's crumb was cut): it is not cut, and the level you stand on is read whole at its end */
  if (crumb.scrollWidth > crumb.clientWidth + 1) faults.push('the crumb is cut: "' + crumb.textContent + '" (' + crumb.scrollWidth + ' in ' + crumb.clientWidth + ')');
  if (trail.length && crumb.textContent.slice(-String(trail[trail.length - 1]).length) !== String(trail[trail.length - 1])) faults.push('the crumb does not end with the level: "' + crumb.textContent + '"');
  return { faults, root: [H.l, H.t, H.w, H.h].map(Math.round), board: [Bd.l, Bd.t, Bd.w, Bd.h].map(Math.round), head: Math.round(Hd.h), buttons: said, crumb: crumb.textContent, crumbW: Math.round(C.w), folded: window.ReadfeedBlobs.state().folded };
}, FIXED.RECT_TOL);
async function weaverFrame(pg) { for (const f of pg.frames()) if (f !== pg.mainFrame() && await f.evaluate(() => !!window.WeaverDock).catch(() => false)) return f; return null; }
/* a place typed into the list, as the app's own keys send it (rkEnter: the value, then Enter) */
const typePlace = (pg, g) => pg.evaluate(v => { const go = document.querySelector('#rf-home .bb-lgo'); go.value = v; go.dispatchEvent(new Event('input', { bubbles: true }));
  go.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true })); }, String(g + 1));
const atPlace = (pg, g) => pg.waitForFunction(g0 => { const l = window.ReadfeedBlobs.list(); return l.open && l.g0 === g0 && !l.busy && l.items.length > 0; }, g, { timeout: 120000 });
const readerUp = pg => pg.waitForFunction(() => { const r = document.getElementById('reader'); return r && !r.hidden && !r.querySelector('.rd-wait'); }, null, { timeout: 30000 });
const back = pg => pg.evaluate(() => window.__scrollioBack());

/* =================================================== T1.1 – T1.10 =================================================== */
async function main() {
  const b = await chromium.launch();
  const { ctx, pg, errs } = await newPage(b, FIXED.VIEWS[0]);
  const cfg = await pg.evaluate(() => { const L = window.__lexicon, B = window.ReadfeedBlobs.cfg; return { LAYOUT: L.SQUARES.LAYOUT, LAYOUT_V: L.SQUARES.LAYOUT_V, SORTS: JSON.parse(JSON.stringify(L.SORTS)), HOME: JSON.parse(JSON.stringify(B.HOME)), hold: B.hold || B.HOLD || null, skip: L.UNITS.SKIP.source, skipFlags: L.UNITS.SKIP.flags }; });
  await pg.waitForFunction(() => window.__lexicon.squaresOpen(), null, { timeout: 30000 }).catch(() => {});
  if (!await pg.evaluate(() => window.__lexicon.squaresOpen())) await pg.evaluate(() => window.__lexicon.openSquares());
  await sleep(1500);

  /* ===== BUG-a (device hunt, a blocker): two "function fill" in the rf-blobs IIFE; the second (a template filler) replaced the line
     wrapper by hoisting, inside() was handed a string and threw "lines.map is not a function", and every blob pool was empty: the home,
     the mini reader's door, the keys' unit switch. Read here two ways: no scope of rf-blobs (or of the sorts worker) declares one name
     twice, and every box's pool draws its drops with their names ===== */
  const D = dupDecls();
  ok('BUG-a1 no function or var scope in <script id="rf-blobs"> or <script id="rf-sortwork"> declares a function twice, or a function and a var of one name (' + D.scopes + ' scopes read)', D.dups.length === 0, D.dups.slice(0, 6));
  for (const bx of ['keys', 'reader', 'full']) {
    await pg.evaluate(x => { window.ReadfeedBlobs.open({ box: x }); }, bx);   /* open() answers a promise that settles when the pool closes: not awaited here */
    await pg.waitForFunction(() => { const s = window.ReadfeedBlobs.state(); return s.open && s.drops && s.drops.length > 0; }, null, { timeout: 15000 }).catch(() => {}); await sleep(600);
    const A = await pg.evaluate(() => { const B = window.ReadfeedBlobs, s = B.state(), R = B.root(); return { open: s.open, box: s.box, drops: (s.drops || []).length, names: R ? [].filter.call(R.querySelectorAll('text[data-role="name"]'), t => t.textContent.trim()).length : 0 }; });
    ok('BUG-a2 the ' + bx + ' box\'s pool is not empty: ' + A.drops + ' drops, ' + A.names + ' names drawn', A.open && A.box === bx && A.drops >= 4 && A.names >= A.drops, A);
    await pg.evaluate(() => window.ReadfeedBlobs.close()); await sleep(400);
  }
  ok('BUG-a3 no error thrown while they drew (no "lines.map is not a function")', !errs.some(e => /lines\.map/.test(e)) && errs.length === 0, errs.slice(0, 3));

  /* ===== T1.1 · the switch ===== */
  let s = await sqState(pg);
  ok('T1.1a a new profile opens on the Pool: LAYOUT "' + cfg.LAYOUT + '", LAYOUT_V ' + cfg.LAYOUT_V + ' as on main, nothing stored yet', cfg.LAYOUT === FIXED.LAYOUT && cfg.LAYOUT_V === FIXED.LAYOUT_V && s.lay === 'pool' && s.open && s.pool && !s.stored && !s.sorts.mode,
    { lay: s.lay, pool: s.pool, stored: s.stored });
  const sortsBtn = await pg.evaluate(() => { const e = document.querySelector('#squares .sq-sorts'), r = e.getBoundingClientRect(); return { text: e.textContent, shown: !e.hidden && r.width > 0, inGlass: r.left >= 0 && r.right <= innerWidth }; });
  await pg.click('#squares .sq-sorts'); await homeUp(pg); s = await sqState(pg);
  ok('T1.1b "' + sortsBtn.text + '" on the Pool\'s top bar: one tap and the board is the sorts, the look stored with LAYOUT_V as it was', sortsBtn.text === cfg.SORTS.T.toSorts && sortsBtn.shown && sortsBtn.inGlass && s.lay === 'sorts' && !s.pool && s.stored && s.stored.lay === 'sorts' && s.stored.lv === FIXED.LAYOUT_V && s.sorts.on,
    { lay: s.lay, pool: s.pool, stored: s.stored });
  /* ≋ Pool: at 412 px it stands under ⋯ */
  let P = await pool(pg); const viaDots = P.folded;
  if (viaDots) { await pg.click('#rf-home .bb-dots'); await sleep(250); }
  const poolBtn = await pg.evaluate(f => { const e = document.querySelector(f ? '#rf-home .bb-mpool' : '#rf-home .bb-topool'); return e ? e.textContent : ''; }, viaDots);
  await pg.click(viaDots ? '#rf-home .bb-mpool' : '#rf-home .bb-topool'); await sleep(900); s = await sqState(pg);
  const homeGone = await pg.evaluate(() => { const h = document.querySelector('#rf-home'); return !h || h.getClientRects().length === 0; });
  ok('T1.1c "' + poolBtn + '" in the sorts\' head' + (viaDots ? ' (under ⋯ at ' + FIXED.VIEWS[0].width + ' px)' : '') + ': one tap and the board is the Pool again, stored', poolBtn === cfg.HOME.T.toPool && s.lay === 'pool' && s.pool && s.stored.lay === 'pool' && s.stored.lv === FIXED.LAYOUT_V && homeGone && !(await pool(pg)).open,
    { lay: s.lay, pool: s.pool, stored: s.stored, homeGone });
  /* the Menu's sheet: the board lies over it, so into the feed first, as a reader goes */
  await pg.evaluate(() => window.__lexicon.sqEnter()); await sleep(900);
  await pg.evaluate(() => window.__lexicon.openSheet()); await sleep(500);
  const inSheet = () => pg.evaluate(() => { const g = document.querySelector('#sheet [role="radiogroup"][aria-label="Squares layout"]'), bs = g ? [].map.call(g.querySelectorAll('[data-sqlay]'), x => x.dataset.sqlay) : [], e = g && g.querySelector('[data-sqlay="sorts"]');
    if (!e) return { looks: bs }; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { looks: bs, text: e.textContent, title: e.title, pressed: e.getAttribute('aria-pressed'), disabled: e.getAttribute('aria-disabled'), opacity: getComputedStyle(e).opacity, hit: top === e }; });
  let SH = await inSheet();
  ok('T1.1d the Menu\'s "Squares layout" offers Sorts after Mixed, with its hint, and the Pool first', SH.looks.join() === 'pool,squares,rows,mixed,sorts' && SH.text === cfg.SORTS.T.lay && SH.title === cfg.SORTS.T.lay + ': ' + cfg.SORTS.T.layHint && SH.hit && SH.disabled !== 'true' && SH.pressed === 'false', SH);
  await pg.click('#sheet [data-sqlay="sorts"]'); await sleep(400); s = await sqState(pg); SH = await inSheet();
  ok('T1.1e a tap on it in the sheet makes Sorts the look, stored', s.lay === 'sorts' && s.stored.lay === 'sorts' && s.stored.lv === FIXED.LAYOUT_V && SH.pressed === 'true', { lay: s.lay, stored: s.stored, pressed: SH.pressed });
  /* under the Portal gateway it is greyed, and a tap does nothing */
  await pg.click('#sheet [data-sqlay="pool"]'); await sleep(200); await pg.click('#sheet [data-gate="portal"]'); await sleep(300); SH = await inSheet();
  await pg.click('#sheet [data-sqlay="sorts"]', { force: true }); await sleep(300); s = await sqState(pg);
  ok('T1.1f under the Portal gateway Sorts is greyed, says why, and a tap leaves the look alone', SH.disabled === 'true' && +SH.opacity < 0.6 && SH.title === cfg.SORTS.T.portal && s.lay === 'pool' && s.stored.lay === 'pool' && !s.sorts.can,
    { disabled: SH.disabled, opacity: SH.opacity, title: SH.title, lay: s.lay, can: s.sorts.can });
  await pg.click('#sheet [data-gate="squares"]'); await sleep(300); SH = await inSheet();
  ok('T1.1g back under the Squares gateway it can be taken again', SH.disabled === 'false' && +SH.opacity === 1 && (await sqState(pg)).sorts.can, { disabled: SH.disabled, opacity: SH.opacity });
  await pg.evaluate(() => window.__lexicon.closeSheet()); await sleep(300);

  /* ⌂ Home, from the mini reader's pool: the Weaver's mini reader, its ◉, and the pool it opens (the look is the Pool here) */
  const u = await pg.evaluate(async () => { const r = await window.ReadfeedWeaverUnits({ kind: 's', limit: 1, order: 'book' }); const it = (r.items || [])[0]; return it && { key: it.key, title: it.title, author: it.author, a: it.a }; });
  await pg.evaluate(() => window.ReadfeedWeaver.open({ dock: 620, mode: 'words', history: false })); await sleep(FIXED.WEAVER_MS);
  const F = await weaverFrame(pg);
  const kk = F && await F.evaluate(() => { const k = document.querySelector('.wd-row .wd-key[data-code]'); return k && { row: k.closest('.wd-row').dataset.row, code: k.dataset.code }; });
  if (F) { await F.evaluate(k => window.WeaverDock.feedOpen(k.row, k.code), kk); await sleep(FIXED.FEED_MS); await F.evaluate(x => window.WeaverDock.readOpen(x), u); await sleep(FIXED.FEED_MS); }
  const hasDoor = !!F && await F.evaluate(() => !!document.querySelector('.wf-rk'));
  if (hasDoor) { await F.evaluate(() => document.querySelector('.wf-rk').click()); await sleep(2500); }
  P = await pool(pg);
  const TH = await pg.evaluate(() => { const e = document.querySelector('#rf-pool .bb-tohome'); if (!e) return null; const r = e.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { text: e.textContent, label: e.getAttribute('aria-label') || e.title, shown: !e.hidden && r.width > 0, hit: top === e }; });
  ok('T1.1h the mini reader\'s ◉ opens its pool, and its head carries ⌂ Home', hasDoor && P.open && P.box === 'reader' && P.root === 'rf-pool' && !!TH && TH.shown && TH.hit && /Home/.test(TH.label + TH.text), { open: P.open, box: P.box, tohome: TH });
  await pg.click('#rf-pool .bb-tohome'); await sleep(500); s = await sqState(pg); P = await pool(pg);
  const toastOf = () => pg.evaluate(() => { const t = document.querySelector('#rf-pool .bb-toast'); return t ? { shown: !t.hidden && t.getClientRects().length > 0, text: t.querySelector('span').textContent, undo: (u => !!u && !u.hidden ? u.textContent : '')(t.querySelector('.bb-undo')) } : null; });
  let TS = await toastOf();
  ok('T1.1i ⌂ Home makes the sorts the opening menu, says so with an Undo, and leaves the pool and the reader open', s.lay === 'sorts' && s.stored.lay === 'sorts' && s.stored.lv === FIXED.LAYOUT_V && P.open && P.box === 'reader' && !!TS && TS.shown && TS.text === cfg.HOME.T.homeToast && TS.undo === cfg.HOME.T.undo &&
    await F.evaluate(() => !!document.querySelector('.wf-rh')), { lay: s.lay, stored: s.stored, poolOpen: P.open, toast: TS });
  await pg.click('#rf-pool .bb-undo'); await sleep(400); s = await sqState(pg); TS = await toastOf();
  ok('T1.1j Undo puts the Pool back as the look', s.lay === 'pool' && s.stored.lay === 'pool' && TS && !TS.shown && (await pool(pg)).open, { lay: s.lay, stored: s.stored });
  await pg.click('#rf-pool .bb-tohome'); await sleep(400); s = await sqState(pg);
  ok('T1.1k and ⌂ Home once more: Sorts, stored', s.lay === 'sorts' && s.stored.lay === 'sorts', { lay: s.lay });
  await pg.evaluate(() => window.ReadfeedBlobs.close()); await sleep(600);

  /* ===== T1.4 · the Weaver's ◉ over the parked home ===== */
  /* the board is opened under the Weaver, which stays up over it, as the critic's probe had it (the Home orb would put the Weaver away first) */
  await pg.evaluate(() => window.__lexicon.openSquares()); await homeUp(pg);
  await walkTo(pg, ['c', 'CL.M']); await sleep(900);
  const numbers = S => S.drops.map(d => d.key + ' ' + d.num).join(' · ');
  const H0 = await pool(pg), paint0 = await paint(pg);
  const weaverUp = await pg.evaluate(() => { const w = document.getElementById('rf-weaver'), r = w ? w.getBoundingClientRect() : null; return !!(window.ReadfeedWeaver.isOpen() && r && r.width > 0 && r.height > 0); });
  if (hasDoor) { await F.evaluate(() => document.querySelector('.wf-rk').click()); await sleep(2500); }
  const D1 = await pool(pg), ids = await idFaults(pg), paint1 = await paint(pg);
  const homeHidden = await pg.evaluate(() => { const h = document.querySelector('#rf-home'); return !!h && h.getClientRects().length === 0; });
  ok('T1.4a the Weaver\'s ◉ opens its pool over the home, and the home is parked, not closed', hasDoor && weaverUp && D1.open && D1.root === 'rf-pool' && D1.box === 'reader' && D1.parked === true && homeHidden && (await sqState(pg)).open,
    { weaverUp, top: D1.root, box: D1.box, parked: D1.parked, homeHidden });
  ok('T1.4b no id of either pool stands twice in the page, and every url(#…) of a pool is answered inside that pool', ids.twice.length === 0 && ids.stray.length === 0 && ids.pools.length === 2, { twice: ids.twice, stray: ids.stray, pools: ids.pools });
  if (ids.other.length) note('ids that stand twice elsewhere in the page, none of them a pool\'s: ' + ids.other.join(', '));
  const blank = p => p.drops.filter(d => d.white * 2 >= d.of).map(d => d.key + ' (' + d.white + ' of ' + d.of + ' points white)').concat(p.liquid.filter(isWhite).map(() => 'the liquid'));
  ok('T1.4c the door\'s pool paints: no drop is white (half or more of six points inside its rim), nor the liquid behind (' + paint1.drops.length + ' drops)', paint1.root === 'rf-pool' && paint1.drops.length > 0 && blank(paint1).length === 0, { white: blank(paint1), drops: paint1.drops.slice(0, 4), liquid: paint1.liquid });
  await pg.evaluate(() => window.ReadfeedBlobs.close()); await sleep(900);
  const H1 = await pool(pg), paint2 = await paint(pg);
  ok('T1.4d the pool closed, the home is back on the same screen with the same numbers', H1.open && H1.root === 'rf-home' && H1.box === 'home' && H1.parked === false && H1.path.join('/') === H0.path.join('/') && H1.head === H0.head && numbers(H1) === numbers(H0) && H0.drops.length > 0,
    { parked: H1.parked, path: H1.path, head: H1.head, numbers: numbers(H1), before: numbers(H0) });
  ok('T1.4e the home paints, before it was parked and after', paint0.root === 'rf-home' && paint2.root === 'rf-home' && blank(paint0).length === 0 && blank(paint2).length === 0 && paint2.drops.length === paint0.drops.length,
    { before: blank(paint0), after: blank(paint2), drops: paint2.drops.slice(0, 4), liquid: paint2.liquid });
  await pg.evaluate(() => window.ReadfeedWeaver.close()); await sleep(1500);

  /* ===== T1.2 · full screen, at three glasses ===== */
  for (const v of FIXED.VIEWS) {
    await pg.setViewportSize(v); await sleep(900); await toRoot(pg); await sleep(500);
    const A = await fullScreen(pg);
    ok('T1.2 ' + v.width + 'x' + v.height + ': the home is the board\'s own box, no veil, no ✕, ENTER stays, and no head button is clipped', A.faults.length === 0 && A.head === cfg.HOME.HEAD, A);
    await walkTo(pg, ['s', 'SF.d', 'SF.d.1']); await sleep(600);
    const Bx = await fullScreen(pg);
    ok('T1.2 ' + v.width + 'x' + v.height + ': the same three levels down, where the crumb is longest', Bx.faults.length === 0 && Bx.head === cfg.HOME.HEAD && Bx.crumbW > 0, Bx);
    if (!A.folded) {                                           /* a wide head carries ⌂ Shelf and ≋ Pool themselves: ≋, then ◉ back */
      await pg.click('#rf-home .bb-topool'); await sleep(900); const s1 = await sqState(pg);
      await pg.click('#squares .sq-sorts'); await homeUp(pg); const s2 = await sqState(pg);
      ok('T1.2 ' + v.width + 'x' + v.height + ': the head carries ⌂ Shelf and ≋ Pool unfolded, and ≋ then ◉ go there and back', A.buttons.indexOf(cfg.HOME.T.shelf) >= 0 && A.buttons.indexOf(cfg.HOME.T.toPool) >= 0 && s1.lay === 'pool' && s1.pool && s2.lay === 'sorts', { buttons: A.buttons, there: s1.lay, back: s2.lay });
    }
  }
  await pg.setViewportSize(FIXED.VIEWS[0]); await sleep(900);

  /* ===== W1 · one walker ===== */
  await pg.evaluate(async () => { await window.__lexicon.sortsLive(); });
  const fileText = fs.readFileSync(path.join(ROOT, 'tools', 'library-sort', 'kindswalk.js'), 'utf8'), sha = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'tools', 'library-sort', 'kindswalk.js'))).digest('hex').slice(0, 8);
  const W = await pg.evaluate(len => { const t = document.getElementById('rf-sortwork').textContent, i = t.indexOf('/* ===== Readfeed 228: the sorts worker (rf-sortwork).'); return { head: t.slice(0, len), mark: i, live: window.__lexicon.sortsLiveInfo() }; }, fileText.length);
  const chiefHead = JSON.parse(gz('library-chief.units.gzt').split('\n', 1)[0]);
  ok('W1 the worker\'s walker is tools/library-sort/kindswalk.js byte for byte (sha ' + sha + '), the sha the worker says of itself and the one in library-chief\'s head', W.head === fileText && W.mark === fileText.length && W.live.walker === sha && chiefHead.walker === sha && W.live.chief && W.live.chief.walker === sha && W.live.ready,
    { same: W.head === fileText, mark: W.mark, file: fileText.length, live: W.live.walker, chief: chiefHead.walker, feed: W.live.feed });

  /* ===== T1.6 · list honesty ===== */
  const walk = outsideWalk(), WH = FIXED.WHOLE, HN = FIXED.HONEST, SKIP = new RegExp(cfg.skip, cfg.skipFlags);
  /* a kind with kinds within it, listed whole: the list's length is the drop's number and the header's */
  const openWhole = async () => { await walkTo(pg, WH.path.concat(WH.node)); await sleep(500); await pg.click('#rf-home .bb-use'); await listIdle(pg); };
  await walkTo(pg, WH.path); await sleep(400);
  const drop = (await pool(pg)).drops.filter(d => d.key === WH.node)[0];
  await pg.evaluate(k => window.ReadfeedBlobs.pick(k), WH.node); await sleep(400);
  const scr = await pg.evaluate(() => { const s = window.ReadfeedBlobs.state(); return { total: s.total, head: s.head, use: document.querySelector('#rf-home .bb-use').textContent }; });
  await pg.click('#rf-home .bb-use'); await listIdle(pg); let L = await list(pg);
  const railSum = L.perBook.reduce((t, x) => t + x[1], 0);
  ok('T1.6a "' + scr.use + '" lists the whole node, and the list\'s length is the drop\'s number: ' + WH.node + ' ' + drop.num, scr.use === cfg.HOME.T.list && L.code === WH.node && L.n === drop.m && L.n === scr.total && railSum === L.n && L.rail === L.books && L.head.indexOf(N(L.n) + ' place') === 0,
    { list: L.n, drop: drop.m, header: scr.total, rail: railSum, head: L.head });
  const sayOf = () => pg.evaluate(() => { const e = document.querySelector('#rf-home .bb-lsay'), r = e.getBoundingClientRect(); return { text: e.textContent, seen: r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && document.elementFromPoint(r.left + 4, r.top + r.height / 2) === e }; });
  let say = await sayOf();
  ok('T1.6b it says what it counts: "' + cfg.SORTS.LIST.T.places + '"', say.seen && say.text.indexOf(cfg.SORTS.LIST.T.places) === 0, say);
  /* the order by book (a fix: the policies shelf's fragments and a title that starts with a figure led the list): the books by title, an
     article not counted, those that start with a letter first; then the policies shelf (its keys are tp-…), by title too */
  { const P0 = L.perBook, tp = x => /^tp-/.test(x[0]), sk = x => { const t = String(x[2]).toLowerCase().replace(/^[^a-z0-9]+/, '').replace(/^(the|a|an)\s+/, '').replace(/^[^a-z0-9]+/, ''); return (tp(x) ? '1' : '0') + (/^[a-z]/.test(t) ? 'a' : 'b') + t; };
    const firstTp = P0.findIndex(tp), lastBook = P0.map(tp).lastIndexOf(false), bad = []; for (let i = 1; i < P0.length; i++) if (sk(P0[i - 1]) > sk(P0[i])) bad.push(P0[i - 1][2] + ' before ' + P0[i][2]);
    ok('T1.6i the list by book: ' + P0.length + ' books A→Z, the first "' + P0[0][2] + '"; the policies shelf\'s ' + P0.filter(tp).length + ' fragments follow the books', P0.every(x => typeof x[2] === 'string' && x[2].length > 0) && firstTp > 0 && firstTp > lastBook && !tp(P0[0]) &&   /* every book carries its title, or the order is not judged */ /^[^a-z0-9]*(the |a |an )?[^a-z0-9]*[a-z]/i.test(P0[0][2]) && bad.length === 0,
      { first: P0.slice(0, 5).map(x => x[0] + ' ' + x[2]), firstPolicyAt: firstTp, lastBookAt: lastBook, outOfOrder: bad.slice(0, 5) }); }
  /* a book that holds repeated lines and lines the feed's SKIP drops, under one kind: its rows, one by one, through the screen */
  await walkTo(pg, HN.path); await sleep(400);
  const hdrop = (await pool(pg)).drops.filter(d => d.key === HN.node)[0], atH = await dropAt(pg, HN.node);
  await leafList(pg, atH.x, atH.y); L = await list(pg); say = await sayOf();
  ok('T1.6c a tap on ' + HN.node + ' (' + hdrop.label + ') opens its lines, and ☰ List its list: as long as the drop\'s number ' + hdrop.num + ', the books on the rail adding up to it, and saying what it counts', L.code === HN.node && L.n === hdrop.m && L.perBook.reduce((t, x) => t + x[1], 0) === L.n && say.seen && say.text.indexOf(cfg.SORTS.LIST.T.places) === 0,
    { list: L.n, drop: hdrop.m, head: L.head, say: say.text });
  const Wb = walk(HN.book), want = Wb.by[HN.node] || [];
  const bi = L.perBook.findIndex(x => x[0] === HN.book), pre = L.perBook.slice(0, bi).reduce((t, x) => t + x[1], 0), cell = bi >= 0 ? L.perBook[bi][1] : -1;
  await pg.evaluate(i => { const r = document.querySelector('#rf-home .bb-lrail').children[i]; r.scrollIntoView(); r.click(); }, bi); await atPlace(pg, pre);
  const rows = []; let pages = 0;
  for (;;) { L = await list(pg); pages++;
    const dom = await pg.evaluate(() => [].map.call(document.querySelectorAll('#rf-home .bb-li'), e => ({ g: +e.getAttribute('data-g'), t: e.textContent })));
    L.items.forEach((it, x) => { if (it.key === HN.book) rows.push(Object.assign({ dom: dom[x] || {} }, it)); });
    if (L.items[L.items.length - 1].key !== HN.book || L.g0 + L.items.length >= L.n) break;
    await pg.click('#rf-home .bb-lnext'); await pg.waitForFunction(g => { const l = window.ReadfeedBlobs.list(); return l.g0 !== g && !l.busy; }, L.g0, { timeout: 60000 }); }
  const title = await pg.evaluate(k => window.__lexicon.unMeta(k).title, HN.book);
  const sameRows = rows.length === want.length && rows.every((r, i) => r.a === want[i][0] && r.l === want[i][1] && r.g === pre + i && r.dom.g === r.g);
  ok('T1.6d ' + HN.book + ' ("' + title + '") under ' + HN.node + ': the rows on the screen are the places a walk of the book made here gives, one for one and in order: ' + N(rows.length) + ' rows on ' + pages + ' page' + (pages === 1 ? '' : 's'), sameRows && rows.length === cell && rows.length > 0,
    { rows: rows.length, walked: want.length, railCount: cell, firstPlace: pre + 1 });
  const texts = want.map(p => Wb.T.slice(p[0], p[0] + p[1])), textLines = want.filter((p, i) => SKIP.test(texts[i])), byLine = {};
  want.forEach((p, i) => { const k = KW.clean(texts[i]); (byLine[k] = byLine[k] || []).push(p[0]); });
  const repLines = Object.keys(byLine).filter(k => byLine[k].length > 1), repPlaces = repLines.reduce((t, k) => t + byLine[k].length, 0), rowAt = {}; rows.forEach(r => { rowAt[r.a] = r; });
  ok('T1.6e the book is a real case: under this kind it holds ' + textLines.length + ' line' + (textLines.length === 1 ? '' : 's') + ' the feed\'s SKIP drops (/' + cfg.skip + '/) and ' + repLines.length + ' lines that stand at ' + repPlaces + ' places', textLines.length >= 1 && repLines.length >= 1 && repPlaces >= 2,
    { skipped: textLines.map(p => norm(Wb.T.slice(p[0], p[0] + p[1])).slice(0, 80)), repeated: repLines.map(k => k.slice(0, 30) + ' ×' + byLine[k].length) });
  ok('T1.6f every line the feed\'s SKIP drops is a row of the list', textLines.length > 0 && textLines.every(p => rowAt[p[0]] && norm(rowAt[p[0]].text) === norm(Wb.T.slice(p[0], p[0] + p[1])) && norm(rowAt[p[0]].dom.t).indexOf(norm(rowAt[p[0]].text).slice(0, 20)) >= 0),
    textLines.map(p => rowAt[p[0]] ? 'place ' + N(rowAt[p[0]].g + 1) + ': ' + norm(rowAt[p[0]].text).slice(0, 60) : 'no row at ' + p[0]));
  const sameRe = /same line as [\d,]+ other place/, repBad = [];
  repLines.forEach(k => byLine[k].forEach(a => { const r = rowAt[a]; if (!r) repBad.push('no row for ' + k.slice(0, 30) + ' at ' + a); else if (!(r.rep > 1) || !sameRe.test(r.dom.t)) repBad.push('the row at place ' + (r.g + 1) + ' does not say its line stands elsewhere: ' + r.dom.t.slice(-60)); }));
  ok('T1.6g every place of a repeated line is its own row, and each says its line stands elsewhere too', repBad.length === 0 && repPlaces >= 2, repBad.length ? repBad.slice(0, 4) : repLines.map(k => k.slice(0, 24) + ': places ' + byLine[k].map(a => N(rowAt[a].g + 1)).join(', ')));
  /* the feed's own ask, for the same rule in the same book: what a list must not be made of (SPEC 0.2.4), with the list beside it */
  const feed = await pg.evaluate(async ({ code, key }) => { const A = await window.ReadfeedWeaverKinds({ code }), out = { rule: A.chiefRule, rows: 0, places: 0, as: [] };
    for (const act of ['', '-']) { const q = { kind: A.unit, act, conf: 0, book: key, order: 'book', limit: 80, rule: A.chiefProg, form: A.what }; let cur = null;
      do { const r = await window.ReadfeedWeaverUnits(cur ? Object.assign({ cursor: cur }, q) : q); (r.items || []).forEach(it => { out.rows++; out.places += it.n > 1 ? it.n : 1; out.as.push(it.a); }); cur = r.cursor; } while (cur); }
    return out; }, { code: HN.node, key: HN.book });
  const fed = new Set(feed.as), left = rows.filter(r => !fed.has(r.a));
  ok('T1.6h the list is longer than the feed\'s own ask for the same rule in this book (' + N(rows.length) + ' rows against ' + N(feed.rows) + '): what the feed leaves out is the SKIP line' + (textLines.length === 1 ? '' : 's') + ' and the further places of repeated lines, and nothing else',
    feed.rows < rows.length && left.length === rows.length - feed.rows && left.every(r => r.rep > 1 || SKIP.test(r.text)) && textLines.every(p => !fed.has(p[0])) && rows.length - feed.places === textLines.length,
    { list: rows.length, feedRows: feed.rows, feedPlacesCountingCopies: feed.places, leftOut: left.map(r => norm(r.text).slice(0, 28)) });

  /* ===== T1.7 · jump ===== */
  await openWhole(); L = await list(pg); const r50 = rnd(FIXED.JUMP.SEED), miss = []; let hit = 0; const perJump = [], walked = {};
  for (const key of FIXED.JUMP.books) {
    const wk = walked[key] = walk(key).by[WH.node] || [], i0 = L.perBook.findIndex(x => x[0] === key), p0 = L.perBook.slice(0, i0).reduce((t, x) => t + x[1], 0);
    if (i0 < 0 || L.perBook[i0][1] !== wk.length) { miss.push(key + ': the rail counts ' + (i0 < 0 ? 'nothing' : L.perBook[i0][1]) + ', the walk ' + wk.length); continue; }
    let n = 0;
    for (let t = 0; t < FIXED.JUMP.N / FIXED.JUMP.books.length; t++) { const uu = Math.floor(r50() * wk.length), g = p0 + uu;
      await typePlace(pg, g); await atPlace(pg, g);
      const it = (await list(pg)).items[0], dg = await pg.evaluate(() => +document.querySelector('#rf-home .bb-li').getAttribute('data-g'));
      if (it.g === g && dg === g && it.key === key && it.a === wk[uu][0] && it.l === wk[uu][1] && it.i === wk[uu][2]) { hit++; n++; } else miss.push(key + ' place ' + (g + 1) + ': ' + JSON.stringify([it.key, it.a, it.l]) + ' for ' + JSON.stringify(wk[uu])); }
    perJump.push(key + ' ' + n + ' of ' + FIXED.JUMP.N / FIXED.JUMP.books.length + ' (its ' + N(wk.length) + ' places from place ' + N(p0 + 1) + ')');
  }
  const jb = FIXED.JUMP.books[0], jw = walk(jb), jseen = {}; (jw.by[WH.node] || []).forEach(p => { const k = KW.clean(jw.T.slice(p[0], p[0] + p[1])); jseen[k] = (jseen[k] || 0) + 1; });
  const jrep = Object.keys(jseen).filter(k => jseen[k] > 1).reduce((t, k) => t + jseen[k], 0);
  ok('T1.7 ' + FIXED.JUMP.N + ' typed places in ' + FIXED.JUMP.books.join(' and ') + ' land on the row the outside walk gives (' + jb + ' holds ' + jrep + ' places of repeated lines there)', hit === FIXED.JUMP.N && miss.length === 0 && jrep >= 2, miss.length ? miss.slice(0, 4) : perJump.join(' · '));

  /* ===== T1.8 · the reader and back; the shelf and back ===== */
  const j0 = L.perBook.findIndex(x => x[0] === jb), jpre = L.perBook.slice(0, j0).reduce((t, x) => t + x[1], 0) + 20;
  await typePlace(pg, jpre); await atPlace(pg, jpre); L = await list(pg);
  const X = 3, it = L.items[X], pathBefore = (await pool(pg)).path.join('/');
  await pg.click('#rf-home .bb-li[data-x="' + X + '"]'); await readerUp(pg); await sleep(900);
  const R = await pg.evaluate(() => { const r = document.getElementById('reader'); return { vis: r.innerText, title: (r.querySelector('.rd-t b') || {}).textContent || '', para: (r.innerText.match(/PARAGRAPH ([\d,]+) OF/i) || [])[1] || '', sq: window.__lexicon.squaresOpen(), locked: document.body.classList.contains('locked') }; });
  ok('T1.8a a row\'s tap shows the piece in #reader, at the paragraph that holds its place (offset ' + N(it.a) + ', ¶ ' + N(it.para + 1) + ')', norm(R.vis).indexOf(norm(it.text)) >= 0 && +R.para.replace(/,/g, '') === it.para + 1 && !R.sq && !R.locked,
    { piece: it.text.slice(0, 70), book: R.title, paragraph: R.para, boardOpen: R.sq, locked: R.locked });
  const did = await back(pg); await pg.waitForFunction(() => { const l = window.ReadfeedBlobs.list(); return l.open && !l.busy && l.items && l.items.length; }, null, { timeout: 30000 }); L = await list(pg);
  const lit = await pg.evaluate(() => { const e = document.querySelector('#rf-home .bb-lit'), box = document.querySelector('#rf-home .bb-lrows').getBoundingClientRect(); if (!e) return null; const q = e.getBoundingClientRect(); return { g: +e.getAttribute('data-g'), seen: q.top >= box.top - 1 && q.bottom <= box.bottom + 1 }; });
  ok('T1.8b Back: the same list, the same page, the same row lit and in view; the reader shut', did === true && L.code === WH.node && L.g0 === jpre && L.row === it.g && !!lit && lit.g === it.g && lit.seen && (await pool(pg)).path.join('/') === pathBefore && await pg.evaluate(() => document.getElementById('reader').hidden),
    { list: L.code, g0: L.g0, row: L.row, lit, path: (await pool(pg)).path });
  await walkTo(pg, ['c', 'CL.S']); await sleep(500);
  P = await pool(pg); if (P.folded) { await pg.click('#rf-home .bb-dots'); await sleep(250); await pg.click('#rf-home .bb-mshelf'); } else await pg.click('#rf-home .bb-shelf');
  await sleep(1200);
  const shelfUp = () => pg.evaluate(() => { const e = document.getElementById('bookshelf'); return !!e && !e.hidden && e.getClientRects().length > 0; });
  const onShelf = { shelf: await shelfUp(), board: (await sqState(pg)).open };
  const did2 = await back(pg); await sleep(1200); P = await pool(pg);
  ok('T1.8c ⌂ Shelf opens the bookshelf with the board shut; Back returns to the same screen', onShelf.shelf && !onShelf.board && did2 === true && !(await shelfUp()) && (await sqState(pg)).open && P.open && P.box === 'home' && P.path.join('/') === 'c/CL.S',
    { onShelf, back: did2, path: P.path });

  /* BUG-b (device hunt): Back from ⌂ Shelf threw inside __scrollioBack (through BUG-a), and Android closed the app. T1.8c is that Back,
     and it answered true; here, no error was thrown on the page up to it, and the outermost guard (fix 227a) answers true for a Back
     whose handler throws, as Android needs to stay open */
  const G = await pg.evaluate(() => { const B = window.ReadfeedBlobs, hb = B.homeBack; let r = null, threw = null;
    B.homeBack = () => { throw new Error('sorts-test: a Back handler that throws'); };
    try { r = window.__scrollioBack(); } catch (e) { threw = String(e.message); } finally { B.homeBack = hb; }
    return { r, threw, home: B.state().home && B.state().open, path: B.state().path.join('/') }; });
  ok('BUG-b Back from ⌂ Shelf threw nothing (' + errs.length + ' errors on the page so far), and a Back whose handler throws is caught by the outermost guard and answers true (the app stays open)', errs.length === 0 && G.threw === null && G.r === true && G.home && G.path === 'c/CL.S',
    { errors: errs.slice(0, 3), guard: G });

  /* ===== T1.9 · Back, Escape, and typing in ⌕ ===== */
  ok('T1.9 the test\'s hold is longer than the pool\'s own', !cfg.hold || FIXED.HOLD_MS > (cfg.hold.MS || 0), cfg.hold);
  await walkTo(pg, ['s', 'SF.q']); await sleep(600);
  const seq = []; const step = async (what, by) => { const r = by === 'Back' ? await back(pg) : (await pg.keyboard.press(by), null); await sleep(350); const z = await snap(pg); seq.push(what + ' · ' + by + (r === null ? '' : ' → ' + r) + ' · ' + JSON.stringify(z)); return z; };
  const focusPage = async () => { const r = await pg.evaluate(() => { const e = document.querySelector('#rf-home .bb-n').getBoundingClientRect(); return [e.left + e.width / 2, e.top + e.height / 2]; }); await pg.mouse.click(r[0], r[1]); await sleep(150); };
  /* a card, by a finger held on a drop */
  const d0 = (await pool(pg)).drops[0].key, at0 = await dropAt(pg, d0);
  await pg.mouse.move(at0.x, at0.y); await pg.mouse.down(); await sleep(FIXED.HOLD_MS); await pg.mouse.up(); await sleep(500);
  const c0 = await snap(pg), c1 = await step('a card', 'Back');
  ok('T1.9a a hold opens a drop\'s card; Back closes the card and nothing else', c0.card && c0.path === 's/SF.q' && !c1.card && c1.path === 's/SF.q' && c1.sq, { held: c0, after: c1 });
  await pg.mouse.move(at0.x, at0.y); await pg.mouse.down(); await sleep(FIXED.HOLD_MS); await pg.mouse.up(); await sleep(500); await focusPage();
  const c2 = await snap(pg), c3 = c2.card ? await step('a card', 'Escape') : c2;
  ok('T1.9b Escape closes a card too', c2.card && !c3.card && c3.path === 's/SF.q' && c3.sq, { held: c2, after: c3 });
  /* the head's menu (the sheet a narrow head folds ⌂ Shelf and ≋ Pool into) */
  await pg.click('#rf-home .bb-dots'); await sleep(250); const m0 = await snap(pg), m1 = await step('the menu', 'Back');
  await pg.click('#rf-home .bb-dots'); await sleep(250); const m2 = await snap(pg), m3 = await step('the menu', 'Escape');
  ok('T1.9c Back, and Escape, close the head\'s menu and nothing else', m0.menu && !m1.menu && m1.path === 's/SF.q' && m2.menu && !m3.menu && m3.path === 's/SF.q', { open: m0, back: m1, escape: m3 });
  /* a list, and a row's card over it */
  const leaf = (await pool(pg)).drops.filter(d => !d.kids && !d.rest).sort((x, y) => x.m - y.m)[0];
  const atL = await dropAt(pg, leaf.key); await leafList(pg, atL.x, atL.y); L = await list(pg);
  ok('T1.9d a tap on a drop with nothing under it opens its lines, and ☰ List its list, as long as its number: ' + leaf.label + ' ' + leaf.num, L.open && L.code === leaf.key && L.n === leaf.m, { code: L.code, n: L.n, drop: leaf.m });
  const rb = await pg.locator('#rf-home .bb-li[data-x="1"]').boundingBox();
  await pg.mouse.move(rb.x + 30, rb.y + 20); await pg.mouse.down(); await sleep(FIXED.HOLD_MS); await pg.mouse.up(); await sleep(1200);
  const l0 = await snap(pg), l1 = await step('a row\'s card', 'Back'), l2 = await step('the list', 'Back'); await linesOut(pg); await sleep(400);
  ok('T1.9e a hold on a row opens its card, and not the reader; Back closes the card, then the list, and the level stays', l0.rowCard && l0.list && !l1.rowCard && l1.list && !l2.list && l2.path === 's/SF.q' && l2.sq && await pg.evaluate(() => document.getElementById('reader').hidden), { held: l0, back1: l1, back2: l2 });
  await leafList(pg, atL.x, atL.y); await focusPage(); const l3 = await snap(pg), l4 = await step('the list', 'Escape'); await linesOut(pg); await sleep(400);
  ok('T1.9f Escape closes the list', l3.list && !l4.list && l4.path === 's/SF.q', { open: l3, after: l4 });
  /* the find: typing is its own */
  await pg.click('#rf-home .bb-find'); await sleep(500); const f0 = await snap(pg);
  await pg.keyboard.type('whatt', { delay: 30 }); await sleep(300); const typed = (await pool(pg)).seek;
  await pg.keyboard.press('Backspace'); await sleep(500); const f1 = await snap(pg), sk = (await pool(pg)).seek;
  ok('T1.9g typing works in ⌕: the letters reach the find, Backspace takes a letter and not a level, and the find answers', f0.find && typed.q === 'whatt' && sk.q === 'what' && sk.rows.length > 0 && f1.find && f1.path === 's/SF.q' && f1.sq,
    { typed: typed.q, afterBackspace: sk.q, rows: sk.rows.length, first: sk.rows[0], path: f1.path });
  const f2 = await step('the find', 'Back');
  ok('T1.9h Back closes the find, and the level stays', !f2.find && f2.path === 's/SF.q' && f2.sq, f2);
  /* a level at a time, and out only at the root */
  await focusPage(); const v1 = await step('a level', 'Backspace'), v2 = await step('a level', 'Back'), v3 = await step('the root', 'Back');
  const out = await back(pg); await sleep(300); const v4 = await snap(pg);
  ok('T1.9i then a level at a time (Backspace, Back); at the root Back answers false, which is the app leaving, and the board still stands', v1.path === 's' && v2.path === '' && v3.path === '' && v3.sq && out === false && v4.sq, { backspace: v1.path, back: v2.path, atRoot: out });
  await walkTo(pg, ['p']); await sleep(400); await focusPage(); const e1 = await step('a level', 'Escape'); await step('the root', 'Escape'); await sleep(900); const e2 = await snap(pg);   /* the board closes with a short fade */
  ok('T1.9j Escape steps back a level, and at the root goes into the feed', e1.path === '' && e1.sq && !e2.sq, { first: e1, second: e2 });
  note('the steps: ' + seq.join(' | ').slice(0, 1500));

  ok('no error was thrown on the page across T1.1 – T1.9', errs.length === 0, errs.slice(0, 6));
  await ctx.close();

  /* ===== T1.10 · the fallback ===== */
  let how = 'ok';
  const F2 = await newPage(b, FIXED.VIEWS[0], { kinds: () => how, init: SAMPLER });
  await F2.pg.evaluate(() => window.__lexicon.sortsSwitch(true));
  const launch = async h => { how = h; await F2.pg.reload({ waitUntil: 'load', timeout: 180000 }); await F2.pg.waitForFunction(() => window.__lexicon && window.__lexicon.sortsState, null, { timeout: 60000 }); await sleep(cfg.SORTS.BOOT_MS + 3500);
    return F2.pg.evaluate(({ k, boot, frame }) => { const T = window.__T, L = window.__lexicon, h = document.querySelector('#squares .sq-hint'), ms = x => x == null ? null : Math.round(x - T.sq);
      /* busy: the long tasks the page ran between the moment the layer was due to be given up and the frame that saw it given up; a timer cannot fire while one runs */
      const due = T.ask == null ? null : Math.max(T.ask, T.dcl == null ? T.ask : T.dcl) + boot,   /* BUG-c: the budget runs from the later of the ask and DOMContentLoaded */
        busy = due == null || T.fell == null ? 0 : Math.round(T.long.filter(x => x[0] + x[1] > due && x[0] < T.fell).reduce((t, x) => t + x[1], 0));
      return { busy, pool: ms(T.pool), line: ms(T.line), fell: ms(T.fell), home: ms(T.home), kinds: ms(T.kinds), asked: ms(T.ask), dcl: ms(T.dcl), waiting: ms(T.boot), st: L.sortsState(), hint: h.textContent, hintSeen: h.getClientRects().length > 0, running: !!(L.squares.pool && L.squares.pool.running),
        stored: JSON.parse(localStorage.getItem(k)).lay, homeShown: !!(document.querySelector('#rf-home') && document.querySelector('#rf-home').getClientRects().length) }; }, { k: FIXED.KEY, boot: cfg.SORTS.BOOT_MS, frame: FIXED.FRAME_MS }); };
  const A0 = await launch('ok');
  ok('T1.10a launched in Sorts with the layer there, the board opens on the sorts', A0.st.on && !A0.st.fell && A0.homeShown && A0.home != null && !A0.running, { home_ms: A0.home, fell: A0.st.fell });
  const A1 = await launch('404');
  ok('T1.10b the kinds layer blocked (404): the Pool is drawn with the quiet line within BOOT_MS ' + cfg.SORTS.BOOT_MS + ' of the board showing: pool ' + A1.pool + ' ms, line ' + A1.line + ' ms', A1.st.fell && A1.running && !A1.homeShown && A1.hint === cfg.SORTS.T.failed && A1.hintSeen && A1.pool != null && A1.line != null && A1.pool <= cfg.SORTS.BOOT_MS && A1.line <= cfg.SORTS.BOOT_MS,
    { pool_ms: A1.pool, line_ms: A1.line, hint: A1.hint, why: A1.st.why });
  ok('T1.10b2 (BUG-c) a blocked layer is a real failure: it is given up at once, not when the budget runs out (' + (A1.fell - A1.asked) + ' ms after the ask)', A1.fell != null && A1.asked != null && A1.fell - A1.asked < FIXED.OLD_BOOT_MS, { asked_ms: A1.asked, givenUp_ms: A1.fell, why: A1.st.why });
  ok('T1.10c the look is kept: sq.lay is still "sorts", in the page and in storage', A1.st.lay === 'sorts' && A1.stored === 'sorts' && A1.st.mode && !A1.st.on, { lay: A1.st.lay, stored: A1.stored });
  const A2 = await launch('hang');
  /* a layer that never answers is given up BOOT_MS after it was asked for (SPEC 2.2), so the Pool cannot be drawn sooner than that. The
     giving up is a timer set in the task that asks, or at DOMContentLoaded where the ask came while the page was still being read (the
     BUG-c fix): it is held to BOOT_MS from the later of the two (each read where it happens), seen at the next frame,
     and later only by as long as the page was busy when it fell due (the long tasks the browser reports there); the Pool and its line
     to two frames after it */
  const from2 = A2.asked == null ? null : Math.max(A2.asked, A2.dcl == null ? A2.asked : A2.dcl), waited = from2 == null || A2.fell == null ? null : A2.fell - from2;
  ok('T1.10d the kinds layer never answering: given up BOOT_MS ' + cfg.SORTS.BOOT_MS + ' after it was asked for, or after DOMContentLoaded where that came later (' + waited + ' ms, read at the next frame; the page busy for ' + A2.busy + ' ms of long tasks when it fell due), and the Pool with its line is on the glass within two frames of that (pool ' + (A2.pool - A2.fell) + ' ms, line ' + (A2.line - A2.fell) + ' ms after)',
    A2.st.fell && A2.running && !A2.homeShown && A2.hint === cfg.SORTS.T.failed && A2.hintSeen && waited != null && waited >= cfg.SORTS.BOOT_MS - 2 && waited <= cfg.SORTS.BOOT_MS + FIXED.FRAME_MS + A2.busy && A2.pool - A2.fell <= 2 * FIXED.FRAME_MS && A2.line - A2.fell <= 2 * FIXED.FRAME_MS && A2.stored === 'sorts',
    { asked_ms: A2.asked, dcl_ms: A2.dcl, waiting_ms: A2.waiting, givenUp_ms: A2.fell, pool_ms: A2.pool, line_ms: A2.line, busy_ms: A2.busy, why: A2.st.why });
  const A3 = await launch('ok');
  /* BUG-c (device hunt, 4x CPU): a returning Sorts user's slow launch got "could not be read" because the wait ran out while the page was
     still being read. A layer that answers later than the old 2,500 ms, but well within the tablet's budget, is not a failure */
  const A5 = await launch('late');
  ok('T1.10f (BUG-c) a kinds layer answering ' + FIXED.LATE_MS + ' ms late (later than the old ' + FIXED.OLD_BOOT_MS + ' ms, within BOOT_MS ' + cfg.SORTS.BOOT_MS + '): no fallback, the board opens on the sorts, the layer read ' + (A5.kinds - A5.asked) + ' ms after the ask',
    FIXED.LATE_MS > FIXED.OLD_BOOT_MS && FIXED.LATE_MS < cfg.SORTS.BOOT_MS && A5.st.on && !A5.st.fell && A5.homeShown && !A5.running && A5.kinds != null && A5.asked != null && A5.kinds - A5.asked > FIXED.OLD_BOOT_MS,
    { fell: A5.st.fell, why: A5.st.why, home_ms: A5.home, kinds_ms: A5.kinds, asked_ms: A5.asked, dcl_ms: A5.dcl });
  ok('T1.10e it was for that launch only: with the layer back, the next launch opens the sorts', A3.st.on && !A3.st.fell && A3.homeShown && !A3.running, { fell: A3.st.fell, home_ms: A3.home });

  /* ===== K1 · the root's kept numbers (SPEC 6.2: "the root's numbers are cached in lexicon-feed-sorts.root; the layer loads after the first frame") ===== */
  const kept = () => F2.pg.evaluate(async k => { const o = JSON.parse(localStorage.getItem(k) || 'null'), r = await window.ReadfeedWeaverKinds({}), B = window.ReadfeedBlobs, s = B.state();
    return { root: o && o.root || null, path: o && o.path, layer: { units: r.units, books: r.books, systems: r.systems.map(x => [x.unit, x.code, x.label]) }, head: B.root().querySelector('.bb-n').textContent, drops: s.drops.map(d => [d.key, d.m]), statePath: s.path.join('/') }; }, cfg.SORTS.KEY);
  const sameRoot = (R, Lr) => !!R && JSON.stringify(R.systems.map(x => [x.unit, x.code, x.label])) === JSON.stringify(Lr.systems) && R.books === Lr.books && R.systems.every(x => R.units[x.unit] === Lr.units[x.unit]) && R.units.wUses === Lr.units.wUses && R.units.wRows === Lr.units.wRows;
  const total = (Lr, u) => u === 'w' ? Lr.units.wUses : Lr.units[u];
  const K0 = await kept();
  ok('K1a after a launch with the layer there, the root\'s numbers are kept in ' + cfg.SORTS.KEY + '.root, and they are the layer\'s own: ' + (K0.root ? K0.root.systems.map(x => x.label + ' ' + N(total(K0.root, x.unit))).join(', ') + '; ' + N(K0.root.books) + ' books (' + JSON.stringify(K0.root).length + ' characters)' : 'nothing kept'),
    sameRoot(K0.root, K0.layer) && JSON.stringify(K0.root).length <= cfg.SORTS.ROOT_MAX, K0.root);
  how = 'slow'; const A4 = await launch('slow'), K4 = await kept();
  ok('K1b the next launch draws the root from them before the layer is read: the root ' + A4.home + ' ms after the board shows, the layer read at ' + A4.kinds + ' ms (answered ' + FIXED.SLOW_MS + ' ms late by the test); no fallback, and the numbers on the glass are the layer\'s',
    A4.st.on && !A4.st.fell && A4.homeShown && A4.home != null && A4.kinds != null && A4.home < A4.kinds && A4.kinds >= FIXED.SLOW_MS - FIXED.FRAME_MS && K4.drops.length === 4 && K4.drops.every(d => d[1] === total(K4.layer, d[0])) && K4.head === N(K4.layer.books) + ' books',
    { home_ms: A4.home, kinds_ms: A4.kinds, head: K4.head, drops: K4.drops });
  /* a pick made while only the keep is on the glass is taken when the layer lands */
  how = 'slow'; await F2.pg.reload({ waitUntil: 'commit', timeout: 180000 });   /* not the load event: the layer would have landed by then */
  await F2.pg.waitForFunction(() => window.__T && window.__T.home != null, null, { timeout: 60000, polling: 20 });
  const P0 = await F2.pg.evaluate(() => { const B = window.ReadfeedBlobs, L = window.__lexicon, had = !!(L.kinds && L.kinds.head); B.pick('s'); return { layerRead: had, path: B.state().path.join('/') }; });
  await F2.pg.waitForFunction(() => window.__T.kinds != null, null, { timeout: 60000 }); await sleep(600);
  await F2.pg.waitForLoadState('load'); const P1 = await pool(F2.pg);
  ok('K1c a drop tapped while only the kept root is on the glass (the layer not yet read) is taken when the layer lands: Sentences opens, ' + P1.drops.length + ' drops',
    !P0.layerRead && P0.path === '' && P1.path.join('/') === 's' && P1.drops.length > 1 && P1.home && P1.open, { before: P0, after: P1.path });
  await toRoot(F2.pg); await sleep(300);
  /* a keep that no longer says what the layer says is drawn over from the layer, and put right in storage */
  await F2.pg.evaluate(k => { const o = JSON.parse(localStorage.getItem(k)); o.path = []; o.root.books = 7; o.root.units.s = 123; localStorage.setItem(k, JSON.stringify(o)); }, cfg.SORTS.KEY);
  how = 'slow'; await F2.pg.reload({ waitUntil: 'commit', timeout: 180000 });   /* not the load event: the layer would have landed by then */
  await F2.pg.waitForFunction(() => window.__T && window.__T.home != null, null, { timeout: 60000, polling: 20 });
  const S0 = await F2.pg.evaluate(() => { const B = window.ReadfeedBlobs, s = B.state(); return { head: B.root().querySelector('.bb-n').textContent, s: (s.drops.filter(d => d.key === 's')[0] || {}).m, layerRead: !!(window.__lexicon.kinds && window.__lexicon.kinds.head) }; });
  await F2.pg.waitForFunction(() => window.__T.kinds != null, null, { timeout: 60000 }); await sleep(600);
  await F2.pg.waitForLoadState('load'); const K5 = await kept();
  ok('K1d a stale keep (7 books, 123 sentences, written by the test) is shown only until the layer is read, then drawn again from the layer and put right in storage: ' + S0.head + ' → ' + K5.head,
    !S0.layerRead && S0.head === '7 books' && S0.s === 123 && K5.head === N(K5.layer.books) + ' books' && K5.drops.every(d => d[1] === total(K5.layer, d[0])) && sameRoot(K5.root, K5.layer), { shown: S0, then: { head: K5.head, drops: K5.drops } });
  how = 'ok';
  ok('no error was thrown on the page across T1.10 and K1', F2.errs.length === 0, F2.errs.slice(0, 6));
  await F2.ctx.close();

  await b.close(); console.log(fails ? fails + ' FAILED, ' + passes + ' passed' : 'all passed (' + passes + ')'); process.exit(fails ? 1 : 0);
}

/* ---------- the page's own clock, for T1.10 and T1.13: set before any of the page's scripts ---------- */
/* Each mark is the first animation frame at which the thing was true, in the page's own milliseconds: sq (#squares shows), home (the
   sorts' root is drawn: the home pool is on top with its four sizes and has drawn), pool (the lava pool's drops are on the board), line
   (the hint reads that the sorts could not be read), boot (the home says it is waiting for the kinds layer, or has it), fell (the page
   says it fell back), kinds (the library's kinds layer has been read). long: every long task the browser reports. */
function SAMPLER() {
  const T = window.__T = { t0: performance.now(), long: [] };
  document.addEventListener('DOMContentLoaded', () => { T.dcl = performance.now(); });   /* BUG-c: the give-up is counted from the later of the ask and this */
  try { new PerformanceObserver(l => l.getEntries().forEach(e => T.long.push([e.startTime, e.duration]))).observe({ entryTypes: ['longtask'] }); } catch (e) { T.noLong = String(e); }
  /* ask: the moment the page first asks for the library's kinds picture (ReadfeedWeaverKinds({})), read at the call itself and not at a frame */
  try { let real; Object.defineProperty(window, 'ReadfeedWeaverKinds', { configurable: true, get: () => real && real.__w, set: f => { real = f; f.__w = function (q) { if (T.ask == null && q && typeof q === 'object' && !Object.keys(q).length) T.ask = performance.now(); return f.apply(this, arguments); }; } }); } catch (e) { T.noAsk = String(e); }
  const look = () => { const now = performance.now(), sq = document.getElementById('squares'), L = window.__lexicon, B = window.ReadfeedBlobs;
    if (T.sq == null && sq && !sq.hidden) T.sq = now;
    if (T.sq != null) {
      if (T.home == null && B && document.querySelector('#rf-home .bb-svg')) { const s = B.state(); if (s.open && s.home && !s.parked && s.drops && s.drops.length === 4 && s.draws > 0) T.home = now; }
      if (T.pool == null) { const p = document.querySelector('#squares .sq-pool'); if (p && !p.hidden && p.querySelectorAll('ellipse').length > 20) T.pool = now; }
      if (T.line == null) { const h = document.querySelector('#squares .sq-hint'); if (h && h.getClientRects().length && /could not be read/.test(h.textContent)) T.line = now; }
      if (T.kinds == null && L && L.kinds && L.kinds.head) T.kinds = now;
      if (L && L.sortsState) { const st = L.sortsState(); if (T.boot == null && (st.booting || st.ok || st.fell)) T.boot = now; if (T.fell == null && st.fell) T.fell = now; }
    }
    if (now - T.t0 < 30000) requestAnimationFrame(look); };
  requestAnimationFrame(look);
}

/* =================================================== T1.13 · --perf =================================================== */
async function perf() {
  const PF = FIXED.PERF, b = await chromium.launch();
  const { ctx, pg, errs } = await newPage(b, FIXED.VIEWS[0], { init: SAMPLER });
  const cdp = await ctx.newCDPSession(pg); await cdp.send('Emulation.setCPUThrottlingRate', { rate: PF.RATE });
  const out = { made: new Date().toISOString(), test: 'tools/home/sorts-test.js --perf (Readfeed 228, T1.13)', view: FIXED.VIEWS[0], cpuThrottle: PF.RATE,
    how: 'Chromium (Playwright), the page served from the repo over a routed origin; CDP Emulation.setCPUThrottlingRate on the page. Times are the page\'s own performance.now(), read at animation frames; long tasks are the browser\'s longtask entries (50 ms and over).',
    limits: { root_ms: PF.ROOT_MS, long_ms: PF.LONG_MS, level_ms: PF.LEVEL_MS, list_ms: PF.LIST_MS }, machine: { cores: require('os').cpus().length, loadAtStart: require('os').loadavg().map(x => +x.toFixed(2)) }, launchPool: [], launchSorts: [], firstOpen: null, reopen: [], levels: [], list: null, verdicts: {} };
  const reload = async () => { await pg.reload({ waitUntil: 'load', timeout: 240000 }); await pg.waitForFunction(() => window.__lexicon && window.__lexicon.sortsState && window.ReadfeedBlobs, null, { timeout: 120000 }); await sleep(PF.SETTLE_MS); };
  const marks = () => pg.evaluate(() => { const T = window.__T, r = x => x == null ? null : Math.round(x - T.sq), end = T.home != null ? T.home : T.pool;
    return { squares_at: Math.round(T.sq), root_ms: r(T.home), pool_ms: r(T.pool), fell: !!(window.__lexicon.sortsState().fell),
      longWhileOpening: T.long.filter(x => x[0] + x[1] > T.sq && x[0] < end).map(x => [Math.round(x[0] - T.sq), Math.round(x[1])]),
      longAfter: T.long.filter(x => x[0] >= end).map(x => [Math.round(x[0] - T.sq), Math.round(x[1])]), longBefore: T.long.filter(x => x[0] + x[1] <= T.sq).map(x => Math.round(x[1])) }; });
  const worst = a => a.reduce((m, x) => Math.max(m, x[1]), 0);

  /* the Pool's own launch on the same page, at the same throttle: what the page costs before the sorts are asked for anything */
  for (let i = 0; i < PF.RUNS; i++) { await reload(); out.launchPool.push(await marks()); }
  note('the Pool\'s launch at ' + PF.RATE + 'x: drawn ' + out.launchPool.map(r => r.pool_ms).join(', ') + ' ms after #squares shows; its longest task while opening ' + out.launchPool.map(r => worst(r.longWhileOpening)).join(', ') + ' ms, and after it ' + out.launchPool.map(r => worst(r.longAfter)).join(', ') + ' ms (the page still being read)');

  /* the first opening of the sorts on a page that is loaded and at rest: ◉ Sorts, tapped on the Pool */
  const timed = (fn, arg) => pg.evaluate(({ src, arg }) => new Promise(res => { const T = window.__T, B = window.ReadfeedBlobs, d0 = B.state().open && B.state().home ? B.state().draws : -1, t0 = performance.now(); (new Function('a', 'return (' + src + ')(a)'))(arg);
    const look = () => { const s = B.state(), sq = document.getElementById('squares'), h = document.querySelector('#rf-home');
      if (sq && !sq.hidden && h && h.getClientRects().length && s.open && s.home && !s.asleep && s.drops && s.drops.length > 0 && s.draws > d0 && s.draws > 0) { const t1 = performance.now(), ch = new MessageChannel();
        ch.port1.onmessage = () => setTimeout(() => res({ ms: Math.round(t1 - t0), painted_ms: Math.round(performance.now() - t0 - 300), long: T.long.filter(x => x[0] + x[1] > t0 && x[0] < t1).map(x => [Math.round(x[0] - t0), Math.round(x[1])]) }), 300); ch.port2.postMessage(0); }
      else if (performance.now() - t0 > 20000) res({ ms: null, long: [] }); else requestAnimationFrame(look); };
    requestAnimationFrame(look); }), { src: fn.toString(), arg });
  out.firstOpen = await timed(() => document.querySelector('#squares .sq-sorts').click());
  /* and again, from the feed: the home board opened on the sorts it already holds */
  for (let i = 0; i < PF.RUNS; i++) { await pg.evaluate(() => window.__lexicon.sqEnter()); await sleep(1500); out.reopen.push(await timed(() => window.__lexicon.goHome())); await sleep(800); }

  /* a level change, to its first frame: three levels down and back up */
  const level = k => pg.evaluate(k => new Promise(res => { const B = window.ReadfeedBlobs, T = window.__T, t0 = performance.now(); if (k === '<') B.back(); else B.pick(k);
    requestAnimationFrame(() => { const t1 = performance.now(), ch = new MessageChannel(); ch.port1.onmessage = () => { const t2 = performance.now(); setTimeout(() => res({ step: k, path: B.state().path.join('/'), drops: B.state().drops.length, frame_ms: Math.round(t1 - t0), painted_ms: Math.round(t2 - t0), long: T.long.filter(x => x[0] + x[1] > t0 && x[0] < t2).map(x => Math.round(x[1])) }), 250); }; ch.port2.postMessage(0); }); }), k);
  await toRoot(pg); await sleep(600);
  for (const k of ['s', 'SF.d', 'SF.d.1', '<', '<', '<', 'p', 'PH.N', '<', '<']) { out.levels.push(await level(k)); await sleep(700); }

  /* a cold list page for a book of median size: the list of Statements › …, and the rail's row of the book whose text is the median of
     the books that hold any; the worker has not read that book (its mem says so) */
  /* Readfeed 228 fix (I8): this is the launch's first list, so its long tasks are kept too, until its repeated lines have been marked
     (that marking once parsed library-repeats on the page: one task of 1.1 s at 4x, which the cold page below never saw) */
  await walkTo(pg, ['s', 'SF.d', 'SF.d.1']); await sleep(500);
  const fl0 = await pg.evaluate(() => performance.now()); await pg.click('#rf-home .bb-use'); await listIdle(pg);
  await pg.waitForFunction(() => { const E = document.querySelector('#rf-home .bb-list'); return !!(E && E.querySelector('.bb-li')); }, null, { timeout: 60000 }).catch(() => null); await sleep(4000);
  out.firstList = await pg.evaluate(t0 => { const T = window.__T; return { long: T.long.filter(x => x[0] + x[1] > t0).map(x => Math.round(x[1])), rows: document.querySelectorAll('#rf-home .bb-li').length,
    rail: document.querySelector('#rf-home .bb-lrail').children.length }; }, fl0);
  const L = await list(pg), sized = L.perBook.map(x => [x[0], fs.statSync(path.join(WORKS, x[0] + '.txt.gzt')).size, x[1]]).sort((x, y) => x[1] - y[1]), med = sized[Math.floor(sized.length / 2)];
  const bi = L.perBook.findIndex(x => x[0] === med[0]), pre = L.perBook.slice(0, bi).reduce((t, x) => t + x[1], 0);
  const mem0 = await pg.evaluate(() => window.__lexicon.sortsAsk({ type: 'mem' }));
  out.list = await pg.evaluate(({ i, pre, key }) => new Promise(res => { const B = window.ReadfeedBlobs, T = window.__T, r = document.querySelector('#rf-home .bb-lrail').children[i]; r.scrollIntoView(); const t0 = performance.now(); r.click();
    const look = () => { const l = B.list(), e = document.querySelector('#rf-home .bb-li');
      if (l.open && l.g0 === pre && !l.busy && l.items.length && l.items[0].key === key && e && +e.getAttribute('data-g') === pre) { const t1 = performance.now(); setTimeout(() => res({ book: key, rows: l.items.length, ms: Math.round(t1 - t0), long: T.long.filter(x => x[0] + x[1] > t0 && x[0] < t1).map(x => Math.round(x[1])) }), 300); }
      else if (performance.now() - t0 > 30000) res({ book: key, ms: null, long: [] }); else requestAnimationFrame(look); };
    requestAnimationFrame(look); }), { i: bi, pre, key: med[0] });
  Object.assign(out.list, { title: (L.perBook[bi] || [])[0], text_gz_bytes: med[1], places: med[2], booksInList: sized.length, cold: mem0.books.indexOf(med[0]) < 0, feed: (await pg.evaluate(() => window.__lexicon.sortsLiveInfo())).feed });
  await toRoot(pg);

  /* the launch in Sorts. The home has been open on this page, so the root's numbers are kept (SPEC 6.2), as they are for anyone who has
     flipped the switch: that is the launch the budget is for. One more launch with the keep taken away is measured and printed beside
     it (a launch that waits for the layer: storage cleared by hand), and is not held to the budget. */
  await pg.evaluate(() => window.__lexicon.sortsSwitch(true));
  const keyS = await pg.evaluate(() => window.__lexicon.SORTS.KEY);
  out.rootKept = await pg.evaluate(k => { try { return JSON.parse(localStorage.getItem(k)).root || null; } catch (e) { return null; } }, keyS);
  for (let i = 0; i < PF.RUNS; i++) { await reload(); out.launchSorts.push(await marks()); }
  await pg.evaluate(k => { const o = JSON.parse(localStorage.getItem(k)); delete o.root; o.path = []; localStorage.setItem(k, JSON.stringify(o)); }, keyS);
  await reload(); out.launchSortsNoKeep = await marks();
  note('a launch in Sorts with nothing kept (the root waits for the layer): the root ' + out.launchSortsNoKeep.root_ms + ' ms after #squares shows, fell back: ' + out.launchSortsNoKeep.fell + ', its longest task while opening ' + worst(out.launchSortsNoKeep.longWhileOpening) + ' ms');

  out.machine.loadAtEnd = require('os').loadavg().map(x => +x.toFixed(2));
  /* the times are only as good as the machine was quiet: other work on it is said, not hidden */
  note('the machine: ' + out.machine.cores + ' cores; load average at the start ' + out.machine.loadAtStart.join(' ') + ', at the end ' + out.machine.loadAtEnd.join(' ') + (Math.max(out.machine.loadAtStart[0], out.machine.loadAtEnd[0]) > out.machine.cores ? ' — MORE WORK THAN CORES: other processes were running, and every time below is longer for it' : ''));
  const V = out.verdicts, all = (a, f) => a.length > 0 && a.every(f);
  V.launch_root = all(out.launchSorts, r => !r.fell && r.root_ms != null && r.root_ms <= PF.ROOT_MS);
  V.launch_long = all(out.launchSorts, r => worst(r.longWhileOpening) <= PF.LONG_MS);
  V.firstOpen_root = out.firstOpen.ms != null && out.firstOpen.ms <= PF.ROOT_MS; V.firstOpen_long = worst(out.firstOpen.long) <= PF.LONG_MS;
  V.reopen_root = all(out.reopen, r => r.ms != null && r.ms <= PF.ROOT_MS); V.reopen_long = all(out.reopen, r => worst(r.long) <= PF.LONG_MS);
  V.level = all(out.levels, r => r.painted_ms <= PF.LEVEL_MS); V.level_long = all(out.levels, r => Math.max(0, ...r.long) <= PF.LONG_MS);
  V.list = out.list.ms != null && out.list.cold && out.list.ms <= PF.LIST_MS; V.list_long = Math.max(0, ...out.list.long) <= PF.LONG_MS;
  V.firstList_long = !!out.firstList && out.firstList.rows > 0 && Math.max(0, ...out.firstList.long) <= PF.LONG_MS;   /* Readfeed 228 fix */
  ok('T1.13a launched in Sorts at ' + PF.RATE + 'x CPU with the root\'s numbers kept, the board opens on the sorts (no fallback) in every one of ' + PF.RUNS + ' launches, and in the one with nothing kept', !!out.rootKept && all(out.launchSorts.concat([out.launchSortsNoKeep]), r => !r.fell && r.root_ms != null), out.launchSorts.map(r => ({ fell: r.fell, root_ms: r.root_ms })));
  ok('T1.13b launch: the root is drawn within ' + PF.ROOT_MS + ' ms of #squares showing: ' + out.launchSorts.map(r => r.root_ms).join(', ') + ' ms', V.launch_root, out.launchSorts.map(r => r.root_ms));
  ok('T1.13c launch: no long task over ' + PF.LONG_MS + ' ms while it opens: the longest ' + out.launchSorts.map(r => worst(r.longWhileOpening)).join(', ') + ' ms', V.launch_long, out.launchSorts.map(r => r.longWhileOpening));
  ok('T1.13d the first opening on a loaded page (◉ Sorts): the root within ' + PF.ROOT_MS + ' ms (' + out.firstOpen.ms + ' ms), no long task over ' + PF.LONG_MS + ' ms (longest ' + worst(out.firstOpen.long) + ' ms)', V.firstOpen_root && V.firstOpen_long, out.firstOpen);
  ok('T1.13e the home opened again from the feed: the root within ' + PF.ROOT_MS + ' ms (' + out.reopen.map(r => r.ms).join(', ') + ' ms), no long task over ' + PF.LONG_MS + ' ms (longest ' + out.reopen.map(r => worst(r.long)).join(', ') + ' ms)', V.reopen_root && V.reopen_long, out.reopen);
  ok('T1.13f a level change is painted within ' + PF.LEVEL_MS + ' ms: ' + out.levels.map(r => r.painted_ms).join(', ') + ' ms', V.level && V.level_long, out.levels.map(r => [r.step, r.painted_ms, r.long]));
  ok('T1.13g a cold list page for a book of median size (' + out.list.book + ', ' + N(out.list.text_gz_bytes) + ' bytes of text gz, ' + N(out.list.places) + ' places) within ' + PF.LIST_MS + ' ms: ' + out.list.ms + ' ms', V.list && V.list_long, out.list);
  ok('T1.13h the launch\'s first list (Statements › Plain, ' + (out.firstList ? out.firstList.rail : 0) + ' books on its rail), with its repeated lines marked: no long task over ' + PF.LONG_MS + ' ms (longest ' + Math.max(0, ...((out.firstList || {}).long || [])) + ' ms)', V.firstList_long, out.firstList);
  ok('no error was thrown on the page', errs.length === 0, errs.slice(0, 6));
  out.passed = passes; out.failed = fails;
  const file = path.join(OUT, 'perf.json'); fs.writeFileSync(file, JSON.stringify(out, null, 1)); console.log('      perf.json: ' + file);
  await b.close(); console.log(fails ? fails + ' FAILED, ' + passes + ' passed' : 'all passed (' + passes + ')'); process.exit(fails ? 1 : 0);
}

/* =================================================== --shots =================================================== */
async function shots(dir) {
  fs.mkdirSync(dir, { recursive: true }); const b = await chromium.launch(), made = [];
  const shot = async (pg, name) => { const f = path.join(dir, name); await pg.screenshot({ path: f }); made.push(f); };
  for (const v of [FIXED.VIEWS[0], FIXED.VIEWS[2]]) {
    const { ctx, pg } = await newPage(b, v, { dsf: 2 }), tag = v.width + 'x' + v.height;
    await pg.evaluate(() => { window.__lexicon.sortsSwitch(true); window.__lexicon.openSquares(); }); await homeUp(pg); await sleep(1500);
    await shot(pg, 'sorts-root-' + tag + '.png');
    if (v === FIXED.VIEWS[0]) {
      await walkTo(pg, ['s', 'SF.q']); await sleep(1200); await shot(pg, 'sorts-family-questions-' + tag + '.png');
      await pg.evaluate(() => window.ReadfeedBlobs.read('SF.q.1')); await sleep(2500); await shot(pg, 'sorts-card-questions-who-' + tag + '.png');   /* Readfeed 228 fix: the card's acts are its own pieces' (I6) */
      await pg.evaluate(() => window.ReadfeedBlobs.shut()); await sleep(400);
      await pg.evaluate(() => window.ReadfeedBlobs.pick('SF.q.1')); await sleep(600);
      const st = await pool(pg); if (!st.list.open) { await pg.click('#rf-home .bb-use'); }
      await listIdle(pg); await sleep(900); await shot(pg, 'sorts-list-' + tag + '.png');
      await pg.click('#rf-home .bb-li[data-x="2"]'); await readerUp(pg); await sleep(1500); await shot(pg, 'sorts-reader-from-row-' + tag + '.png');
      await back(pg); await pg.waitForFunction(() => { const l = window.ReadfeedBlobs.list(); return l.open && !l.busy && l.items && l.items.length; }, null, { timeout: 30000 }); await sleep(700); await shot(pg, 'sorts-list-back-at-row-' + tag + '.png');
      await toRoot(pg); await pg.evaluate(() => window.__lexicon.sqEnter()); await sleep(900);
      await pg.evaluate(() => window.__lexicon.openSheet()); await sleep(600);
      await pg.evaluate(() => document.querySelector('#sheet [data-sqlay="sorts"]').scrollIntoView({ block: 'center' })); await sleep(400); await shot(pg, 'sorts-switch-in-menu-' + tag + '.png');
    }
    await ctx.close();
  }
  await b.close(); made.forEach(f => console.log(f));
}

(SHOTS ? shots(SHOTS) : PERF ? perf() : main()).catch(e => { console.error(e); process.exit(1); });
