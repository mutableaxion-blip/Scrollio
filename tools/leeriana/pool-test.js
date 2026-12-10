// round 225: the blob pool as a menu of the library's own sorts (ReadfeedBlobs, one pool for every place that asks for it),
// the Weaver mini reader's ◉, which opens it at the size the rows stand in and walks the sort picked through the book in hand (Weaver 0.53),
// and the keys' unit switch, which opens the same pool a keyboard high and holds the suggestion line to the sort picked (v0.519).
//
// Jordan, 2026-12-08: "the numbers have to add up (a drop that claims 7.0M inside a parent of 6.2M makes the whole picture a lie)" and
// "a drop has to be readable before it's taken". The suite holds the pool to the round's settled decisions, each where it can be seen from
// outside, and over all of it — every screen the pool can reach (the root, 4 sizes, 28 families, 58 kinds with kinds within them) at each
// of the four boxes (the home, the board in Sorts, since Readfeed 228), portrait, landscape and at a tablet's 800x1280:
//   D1  the root is four cuts of the same books: its header sums nothing, its foot says what the four are; its areas follow the counts
//   D2  a drop's area is its share: within AREA_TOL for every drop drawn at its share; a drop drawn larger wears a dashed ring, and the foot
//       says so only where one stands
//   D3  the printed parts add up, as a reader adds the strings, to the printed header; no drop that holds anything prints 0; the exact
//       figure is on the drop's title and on its card
//   D4  turned either way, a circle is a circle: the viewBox has the glass's own aspect; no two drops are fused by the blur
//   D5  a rest drop's rule is the one the kinds ask builds, and for the smallest rest of each size the pieces that rule fetches through the
//       library's own ask, over every book, are the printed count; a wide word kind's remainder has no drop and is named in the quiet line
//   D6  a Words screen is in uses: the header, the drops, the quiet line, and every word kind's card against its drop
//   D7  a pick carries m (the number on the drop) and n (the kind's own), and a caller prints both
//   D8  every name, count and ring reaches its WCAG floor against what it is written on
//   D10 no name clipped by the glass or the foot, cut without a mark, left with an open bracket, written over another name or over a drop
//       not its own, or past its own rim
//   D12 the layer carries chief on every kind and its own total on every family: the fields are asserted, the pool's stand-ins never used
//   D14 the foot is at most two lines, with a capital after a full stop
//   D16 every drop below a family has a chief rule, the rule that passes exactly the pieces the drop counts (Readfeed 228): run here over
//       three fixed books it gives library-chief's cells, the sorts worker's own walk and list of those books give the same cells, and
//       for the smallest kind of each size the worker's list over every book is as long as the printed number
// and then the pool's own life: a hold reads, a tap takes, and the two callers honour what they are handed.
//   node tools/leeriana/pool-test.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..', '..'), ASSETS = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets'), ORIGIN = 'https://scrollio.test', OUT = process.env.OUT || require('os').tmpdir();

/* ---------- the only numbers written down in this file, and where each came from ---------- */
/* Every count the suite tests against is read: the library's own figures come out of the kinds layer's head and rows
   (android/app/src/main/assets/works/library-kinds.units.gzt, the same bytes the page is served), and the pool's own knobs
   (FILL, GOO, WOB, MIN_R, BOX, HOLD, the foot's sentences) out of window.ReadfeedBlobs.cfg. These are the test's own, and none of them
   is a measurement of the library. */
const FIXED = {
  VIEW: { p: { width: 412, height: 900 }, l: { width: 900, height: 412 }, t: { width: 800, height: 1280 } },  /* a phone's glass, as the other suites in this folder use, the same glass turned,
                                                                                 and a tablet's (Readfeed 228, T1.3) */
  BOXES: ['keys', 'reader', 'full', 'home'],  /* the heights the pool is asked at (rf-blobs, q.box); 'home' is the board in Sorts, filling #squares .sq-board (Readfeed 228) */
  AREA_TOL: 0.01,                     /* the test's: a drop drawn at its share may differ from it by 1% of its area (0.5% of its radius) */
  ASPECT_TOL: 0.005,                  /* the test's: the viewBox's aspect against the glass's, 0.5% */
  WCAG: { TEXT: 4.5, LARGE: 3, LARGE_PX: 24, LARGE_BOLD_PX: 18.66, BOLD: 700, UI: 3 },   /* WCAG 2.x 1.4.3 (text) and 1.4.11 (a ring is a part of the interface) */
  BOB: 2.2, SWAY: 0.035,              /* frame() in rf-blobs: a drop's centre bobs ±2.2 px and its radius sways ±3.5%; a name must stand clear at every frame */
  WHITE: [255, 255, 255],             /* the brightest anything can be: a halo is judged as if the liquid under it were white */
  BIG_REST: 1e6,                      /* a threshold the suite sets, not a figure it measured: at least one kind screen must leave over a
                                         million pieces to its rest drop, so the rest is proved on a real remainder and not on a rounding */
  OPEN_MS: 2500, STEP_MS: 700,        /* how long to wait after an open and after a pick; the pool paints synchronously, so this is slack */
  CHIEF_BOOKS: ['1342', '2701', 'os-biology'],   /* Readfeed 228, SPEC T1.5: the three fixed books D16 walks (a novel, a long novel, a textbook) */
  LIST_PAGE: 400                      /* the most rows the sorts worker hands over in one list answer (rf-sortwork: limit ≤ 400) */
};

const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.gz': 'application/gzip', '.gzt': 'application/gzip', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp' };
function serve(url) { const p = decodeURIComponent(new URL(url).pathname), file = p === '/index.html' ? path.join(ROOT, 'index.html') : path.join(ASSETS, p); let body = null, type = TYPES[path.extname(p)] || 'application/octet-stream';
  if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file); else if (p.endsWith('.gz') && fs.existsSync(file + 't')) body = fs.readFileSync(file + 't');
  else if (p.endsWith('.meta.json') && fs.existsSync(file.replace(/\.meta\.json$/, '.meta.gzt'))) { body = zlib.gunzipSync(fs.readFileSync(file.replace(/\.meta\.json$/, '.meta.gzt'))); type = 'application/json'; }
  return body === null ? { status: 404, body: 'not here' } : { status: 200, contentType: type, body }; }
let fails = 0; const ok = (n, c, m) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (m !== undefined ? '  ' + JSON.stringify(m).slice(0, 600) : '')); };
const sleep = ms => new Promise(z => setTimeout(z, ms));
const N = n => (+n || 0).toLocaleString('en-US');

/* ---------- WCAG's relative luminance and contrast ratio, and paint laid over paint ---------- */
const rgb = h => { const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(h || '')); return m ? [1, 2, 3].map(i => parseInt(m[i], 16)) : null; };
const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const lum = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const over = (top, a, under) => [0, 1, 2].map(i => top[i] * a + under[i] * (1 - a));
const floorFor = t => (t.size >= FIXED.WCAG.LARGE_PX || (t.size >= FIXED.WCAG.LARGE_BOLD_PX && t.weight >= FIXED.WCAG.BOLD)) ? FIXED.WCAG.LARGE : FIXED.WCAG.TEXT;

/* ---------- the library's own counts, read from the asset the page is served ---------- */
/* the layer is one gzip: line 0 the head (units, books, systems, kinds), then "code \t JSON" per kind. A kind's measure is the pieces it
   holds chiefly — chiefUses for a word kind, since a word is counted in uses and not in spellings — and that is what a drop is drawn by. */
function layer() {
  const t = zlib.gunzipSync(fs.readFileSync(path.join(ASSETS, 'works', 'library-kinds.units.gzt'))).toString('utf8');
  const lines = t.split('\n'), head = JSON.parse(lines[0]), rows = {};
  for (let i = 1; i < lines.length; i++) { const ln = lines[i]; if (!ln) continue; const j = ln.indexOf('\t'); if (j < 0) continue; rows[ln.slice(0, j)] = JSON.parse(ln.slice(j + 1)); }
  const K = head.kinds, mz = {}, fam = {}, famOf = {}, unit = {}, kids = {};
  /* no stand-in: a kind without chief, a family without its total, Words without wUses is a fault D12 reports, and is measured as nothing */
  Object.keys(K).forEach(c => { const k = K[c], r = rows[c] || {};
    mz[c] = k.unit === 'w' ? r.chiefUses : r.chief;
    if (k.up) (kids[k.up] = kids[k.up] || []).push(c); });
  head.systems.forEach(sy => { unit[sy.unit] = sy.unit === 'w' ? head.units.wUses : head.units[sy.unit];
    (sy.families || []).forEach(f => { fam[f.code] = sy.unit === 'w' ? f.uses : f.n; famOf[f.code] = f; }); });
  const own = k => mz[k] != null ? mz[k] : (fam[k] != null ? fam[k] : (unit[k] != null ? unit[k] : null));
  const restOf = p => K[p] && (K[p].unit === 'w' ? rows[p].restUses : rows[p].rest) || 0;
  const drawn = p => (kids[p] || []).filter(c => K[c].rule && own(c) > 0);     /* only a child with a rule can be gone into, and only one the library holds is drawn */
  /* the pool's own idea of what is reachable: a kind is a screen if it is drawn itself and has at least one child with a rule */
  const parents = Object.keys(K).filter(c => K[c].level === 2 && own(c) > 0 && (kids[c] || []).some(x => K[x].rule));
  const expect = key => { const r = /^(.+)~rest$/.exec(key); return r ? restOf(r[1]) : own(key); };   /* what the layer says a drop of this key must measure */
  /* the rule a rest drop must carry (D5), read from the layer: the parent, then not every kind standing before it in its family's
     chiefly order, then not every child with a rule — the order is the one the layer was counted by, never one written down here */
  const restRule = p => { const k = K[p], F = famOf[k.fam] || {}, order = (F.chiefly || []).map(c => String(c).indexOf('.') < 0 ? k.fam + '.' + c : String(c));
    const at = order.indexOf(p), before = (at > 0 ? order.slice(0, at) : []).filter(c => K[c] && K[c].rule && head.progs[c]);
    const ruled = (kids[p] || []).filter(c => K[c].rule && head.progs[c]);
    return ['@' + p].concat(before.concat(ruled).map(c => '!@' + c)).join(' && '); };
  return { head, rows, K, mz, fam, famOf, unit, kids, own, restOf, drawn, parents, expect, restRule };
}
/* Readfeed 228 (D16): library-chief, the kinds layer cut by book — cell(key, node) is how many pieces of that book stand chiefly under the node */
function chiefTable() {
  const t = zlib.gunzipSync(fs.readFileSync(path.join(ASSETS, 'works', 'library-chief.units.gzt'))).toString('utf8'), nl = t.indexOf('\n'), head = JSON.parse(t.slice(0, nl)), col = {}, rows = {};
  head.nodes.forEach((c, i) => { col[c] = i; });
  t.slice(nl + 1).split('\n').forEach(l => { if (!l) return; const tab = l.indexOf('\t'), v = new Int32Array(head.nodes.length); let at = -1;
    if (l.slice(tab + 1)) l.slice(tab + 1).split(',').forEach(x => { const c = x.indexOf(':'); at += parseInt(x.slice(0, c), 36); v[at] = parseInt(x.slice(c + 1), 36); }); rows[l.slice(0, tab)] = v; });
  return { head, col, cell: (key, node) => col[node] === undefined || !rows[key] ? null : rows[key][col[node]] };
}
/* the catalog's own tallies, for the one cross-check this suite only reports: f is the sentence form tally, p the phrase type tally */
function catalog() {
  const t = zlib.gunzipSync(fs.readFileSync(path.join(ASSETS, 'works', 'library-catalog.units.gzt'))).toString('utf8');
  const nl = t.indexOf('\n'), head = JSON.parse(nl < 0 ? t : t.slice(0, nl)), f = {}, p = {};   /* the catalog is one head and no rows, so there may be no newline at all */
  Object.keys(head.books || {}).forEach(k => { const b = head.books[k];
    Object.keys(b.f || {}).forEach(a => { f[a] = (f[a] || 0) + b.f[a]; });
    Object.keys(b.p || {}).forEach(a => { p[a] = (p[a] || 0) + b.p[a]; }); });
  return { books: Object.keys(head.books || {}).length, keys: Object.keys(head.books || {}), f: f, p: p };
}
/* a printed number as a reader reads it, in the screen's own unit: '4,408,007' → 4408007; '32,890k' → 32890 (thousands); '1.2M' under
   tenths of M → 12; '6M' → 6. Parts and header of one screen share one unit, so what a reader adds is what this adds. */
const readNum = (s, u) => { const m = /^([0-9][0-9,]*(?:\.[0-9])?)([kM]?)$/.exec(String(s).trim()); if (!m) return NaN; const v = parseFloat(m[1].replace(/,/g, ''));
  return u === 1e5 ? Math.round(v * 10) : Math.round(v); };
const suffix = s => (/[kM]$/.exec(String(s).trim()) || [''])[0];

(async () => {
  const L = layer(), C = catalog();
  console.log('the kinds layer on disk: round ' + L.head.round + ', weaver ' + L.head.weaver + ', ' + N(L.head.books) + ' books, ' +
    N(L.head.units.wUses) + ' word uses · ' + N(L.head.units.p) + ' phrases · ' + N(L.head.units.c) + ' clauses · ' + N(L.head.units.s) + ' sentences');

  /* ===== D12 · the layer carries what the pool draws by: the fields themselves, asserted, and no fallback recomputed ===== */
  const kinds = Object.keys(L.K), noChief = kinds.filter(c => !L.rows[c] || L.rows[c].chief == null), noUses = kinds.filter(c => L.K[c].unit === 'w' && (!L.rows[c] || L.rows[c].chiefUses == null));
  const famsAll = [].concat(...L.head.systems.map(sy => sy.families.map(f => ({ sy, f }))));
  const famBad = famsAll.filter(x => (x.sy.unit === 'w' ? (x.f.rows == null || x.f.uses == null) : x.f.n == null) || !Array.isArray(x.f.chiefly) || !x.f.chiefly.length).map(x => x.f.code);
  ok('D12 the layer carries chief on every one of its ' + kinds.length + ' kinds, chiefUses on every word kind, its own total and chiefly order on all ' + famsAll.length + ' families, and the uses of Words',
    noChief.length === 0 && noUses.length === 0 && famBad.length === 0 && L.head.units.wUses > 0, { noChief: noChief.slice(0, 6), noChiefUses: noUses.slice(0, 6), families: famBad, wUses: L.head.units.wUses });
  const wv = (/id="weaver-src" data-weaver="([0-9.]+)"/.exec(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').slice(0, 60e6)) || [])[1];
  ok('D12b the layer was read with the Weaver this page carries', L.head.weaver === wv && L.head.round > 0, { layer: L.head.weaver, page: wv, round: L.head.round });
  /* the sums the drops stand on, proved in the layer before any drop is drawn: a family's kinds' chief add up to the family's own total,
     a kind's children's chief and its rest add up to its own chief, and the families of a size to the size */
  const idBad = [];
  L.head.systems.forEach(sy => { let t = 0; sy.families.forEach(f => { const ks = kinds.filter(c => L.K[c].fam === f.code && L.K[c].level === 2), s = ks.reduce((a, c) => a + (L.mz[c] || 0), 0);
      t += L.fam[f.code]; if (s !== L.fam[f.code]) idBad.push(f.code + ': its kinds ' + N(s) + ', the family ' + N(L.fam[f.code])); });
    if (t !== L.unit[sy.unit]) idBad.push(sy.unit + ': its families ' + N(t) + ', the size ' + N(L.unit[sy.unit])); });
  const withKids = kinds.filter(c => (L.kids[c] || []).length);
  withKids.forEach(p => { const s = L.kids[p].reduce((a, c) => a + (L.mz[c] || 0), 0) + L.restOf(p); if (s !== L.mz[p]) idBad.push(p + ': its children and rest ' + N(s) + ', its own ' + N(L.mz[p])); });
  ok('D3 in the layer: the sums hold, ' + (L.head.systems.length + famsAll.length + withKids.length) + ' of them (sizes, families, kinds with children)', idBad.length === 0, idBad.slice(0, 6));

  const b0 = await chromium.launch(), ctx = await b0.newContext({ viewport: FIXED.VIEW.p, deviceScaleFactor: 1, hasTouch: true }), pg = await ctx.newPage();
  /* nothing may be thrown and nothing may be logged as an error across the whole walk; the one exception is the browser's own refusal to
     buzz a frame nobody has tapped, which is Chromium speaking about itself and not the pool */
  const errs = [], keep = e => !/vibrate/i.test(e);
  pg.on('pageerror', e => errs.push('thrown: ' + String(e.message).slice(0, 300)));
  pg.on('console', m => { if (m.type() === 'error') errs.push('console: ' + String(m.text()).slice(0, 300)); });
  await pg.route(ORIGIN + '/**', r => r.fulfill(serve(r.request().url()))); await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 120000 });
  await pg.waitForFunction(() => window.ReadfeedBlobs && window.ReadfeedWeaverKinds && window.ReadfeedWeaver && window.__lexicon && window.__lexicon.wrOpen, null, { timeout: 60000 });
  if (await pg.$('#squares .sq-enter')) { await pg.click('#squares .sq-enter'); await pg.waitForTimeout(800); } await pg.waitForTimeout(1500);
  const pool = () => pg.evaluate(() => window.ReadfeedBlobs.state());
  const pick = k => pg.evaluate(x => window.ReadfeedBlobs.pick(x), k);
  const cfg = await pg.evaluate(() => { const B = window.ReadfeedBlobs.cfg;
    return { hold: B.HOLD, box: B.BOX, fps: B.FPS, FILL: B.FILL, GOO: B.GOO, WOB: B.WOB, MIN_R: B.MIN_R, DRIFT: B.LIVE && B.LIVE.ON ? B.LIVE.DRIFT : 0,   /* Readfeed 229: how far a living drop wanders from its place */
             T: { cardWait: B.T.cardWait, rootFoot: B.T.rootFoot, floor: B.T.floor, fellChief: B.T.fellChief, fellSpell: B.T.fellSpell } }; });

  /* ===== A · every screen the pool can reach, at every box, turned both ways ===== */
  /* one snapshot a screen, taken in the page: the pool's own state() and what is on the glass — every text with its box in the drawing's
     units and on the glass, every ellipse, every title, the foot — so the checks below read the drawing and not the pool's account of it. */
  await pg.evaluate(() => {
    /* Readfeed 228: the pool's root by box — #rf-home for the board in Sorts, #rf-pool for a door's pool */
    window.__poolRoot = function () { const B = window.ReadfeedBlobs; return (B.root && B.root()) || document.querySelector('#rf-pool'); };
    window.__poolSnap = function () {
      const R = window.__poolRoot(); if (!R) return null;
      const S = window.ReadfeedBlobs.state(), svg = R.querySelector('.bb-svg'), vb = svg.getAttribute('viewBox').split(/\s+/).map(Number), rc = svg.getBoundingClientRect();
      const foot = R.querySelector('.bb-foot'), fs = getComputedStyle(foot), fr = foot.getBoundingClientRect();
      const T = [].map.call(svg.querySelectorAll('text'), t => { const bb = t.getBBox(), cl = t.getBoundingClientRect();
        return { s: t.textContent, key: t.getAttribute('data-key') || '', role: t.getAttribute('data-role') || '', out: t.hasAttribute('data-out'),
          fill: t.getAttribute('fill') || '', fo: t.getAttribute('fill-opacity'), stroke: t.getAttribute('stroke') || '', so: t.getAttribute('stroke-opacity'),
          size: +t.getAttribute('font-size'), weight: +t.getAttribute('font-weight') || 400, x: bb.x, y: bb.y, w: bb.width, h: bb.height,
          cl: { l: cl.left, t: cl.top, r: cl.right, b: cl.bottom } }; });
      const E = [].map.call(svg.querySelectorAll('ellipse'), e => ({ cx: +e.getAttribute('cx'), cy: +e.getAttribute('cy'), rx: +e.getAttribute('rx'), ry: +e.getAttribute('ry'),
        fill: e.getAttribute('fill') || '', stroke: e.getAttribute('stroke') || '', so: e.getAttribute('stroke-opacity'), sw: e.getAttribute('stroke-width') || '',
        dash: e.getAttribute('stroke-dasharray') || '', title: (e.querySelector('title') || {}).textContent || '' }));
      return { S, vb, glass: { l: rc.left, t: rc.top, w: rc.width, h: rc.height }, T, E,
        foot: { text: foot.textContent, sh: foot.scrollHeight, pad: parseFloat(fs.paddingTop) + parseFloat(fs.paddingBottom), lh: parseFloat(fs.lineHeight), shown: fs.display !== 'none',
          t: fr.top, b: fr.bottom, l: fr.left, r: fr.right } };
    };
    /* the walk itself: in one go, so a pick is a pick and the pool is never reopened mid-way */
    window.__poolWalk = function () {
      const B = window.ReadfeedBlobs, out = [], st = () => B.state(), snap = (pm, pk) => { const s = window.__poolSnap(); if (s) { s.parentM = pm; s.parentKey = pk; } return s; };
      const root = snap(null, ''); if (!root || !root.S.open) return { rec: out, lost: 'the pool was not open' }; out.push(root);
      for (const u of st().drops.slice()) { B.pick(u.key); const a = snap(u.m, u.key); if (!a || !a.S.open) return { rec: out, lost: u.key }; out.push(a);
        for (const f of st().drops.slice()) { if (!f.kids) continue;                              /* a family with no kind that has a rule is the choice itself */
          B.pick(f.key); const b = snap(f.m, f.key); if (!b || !b.S.open) return { rec: out, lost: f.key }; out.push(b);
          for (const k of st().drops.slice()) { if (!k.kids || k.rest) continue;               /* a drop with nothing under it is the choice, and taking it closes the pool */
            B.pick(k.key); const c = snap(k.m, k.key); if (!c || !c.S.open) return { rec: out, lost: k.key }; out.push(c); B.back(); }
          B.back(); }
        B.back(); }
      return { rec: out, lost: null };
    };
  });

  /* the faults, by check; each keeps how many it found and its first few, named by box, way up and screen */
  const FT = {}, fault = (k, s) => { const x = FT[k] = FT[k] || { n: 0, eg: [] }; x.n++; if (x.eg.length < 4) x.eg.push(s); };
  const count = {}, tally = (k, n) => { count[k] = (count[k] || 0) + (n == null ? 1 : n); };
  const restSeen = {}, wideSeen = {}, inkWorst = { name: [99, ''], count: [99, ''], ring: [99, ''], out: [99, ''], rest: [99, ''] };
  const worst = (k, c, s) => { if (c < inkWorst[k][0]) inkWorst[k] = [c, s]; };
  let portraitFull = null;
  const WAYS = Object.keys(FIXED.VIEW), WAY = { p: 'portrait', l: 'landscape', t: 'tablet' };
  for (const o of WAYS) {
    await pg.setViewportSize(FIXED.VIEW[o]); await sleep(500);
    for (const box of FIXED.BOXES) {
      /* Readfeed 228: the home is the board in Sorts, opened the way a reader opens it — the switch, then the board */
      if (box === 'home') { await pg.evaluate(() => { window.__lexicon.sortsSwitch(true); window.__lexicon.openSquares(); });
        await pg.waitForFunction(() => { const s = window.ReadfeedBlobs.state(); return s.open && s.box === 'home' && s.drops && s.drops.length > 0; }, null, { timeout: 30000 }); await sleep(FIXED.OPEN_MS); }
      else { await pg.evaluate(bx => { window.ReadfeedBlobs.open({ box: bx }); }, box); await sleep(FIXED.OPEN_MS); }
      const W0 = await pg.evaluate(() => window.__poolWalk());
      const tag = box + '/' + WAY[o], rec = W0.rec;
      if (W0.lost) fault('A2 the walk went down and came back up without the pool letting go', tag + ': the pool closed under ' + W0.lost);
      tally('screens', rec.length);
      if (o === 'p' && box === 'full') portraitFull = rec;
      const pixelsWanted = [];
      rec.forEach(r => {
        const S = r.S, at = tag + ' :: ' + (S.crumb.join(' › ') || '(the four sizes)'), W = r.vb[2], H = r.vb[3], sc = r.glass.w / W;
        tally('drops read', S.drops.length);
        /* ---- D1 · the root ---- */
        if (S.level === 0) {
          if (S.headNum !== '' || !/^[0-9,]+ books$/.test(S.head) || +S.head.replace(/[^0-9]/g, '') !== L.head.books) fault('D1 the root\'s header counts the books and sums nothing', at + ': ' + S.head + ' / ' + S.headNum);
          if (r.foot.text.indexOf(cfg.T.rootFoot) < 0) fault('D1b the root\'s foot says what the four are', at + ': ' + r.foot.text);
          if (S.drops.map(d => d.key).join(',') !== 'w,p,c,s' || S.drops.some((d, i) => d.m !== L.unit['wpcs'[i]])) fault('D1c the root stands on the four sizes, each the layer\'s own total', at + ': ' + S.drops.map(d => d.key + ' ' + d.m).join(' · '));
        } else if (r.foot.text.indexOf(cfg.T.rootFoot) >= 0) fault('D1b the root\'s foot says what the four are', at + ': a screen below the root carries the root\'s foot');
        /* ---- D2 · area is share ---- */
        const plain = S.drops.filter(d => !d.floor), ratio = plain.map(d => d.rr * d.rr / d.m), mid = ratio.slice().sort((a, b) => a - b)[ratio.length >> 1];
        plain.forEach((d, i) => { if (Math.abs(ratio[i] / mid - 1) > FIXED.AREA_TOL) fault('D2 every drop drawn at its share has the area of its share', at + ' › ' + d.label + ': area/count ' + (ratio[i] / mid).toFixed(4) + ' of the screen\'s'); });
        S.drops.forEach(d => { const wr = d.want * d.want / d.m; if (mid && Math.abs(wr / mid - 1) > FIXED.AREA_TOL) fault('D2b every drop\'s wanted radius follows its share', at + ' › ' + d.label);
          if (d.floor) { tally('floor-marked drops');
            if (!(d.want < d.rr) || d.rr < cfg.MIN_R - 1e-6) fault('D2c a floor-marked drop is drawn larger than its share, at the floor', at + ' › ' + d.label + ' want ' + d.want.toFixed(1) + ' drawn ' + d.rr.toFixed(1));
            if (!r.E.some(e => e.dash && Math.abs(e.cx - d.cx) < 0.6 + cfg.DRIFT && e.rx > d.rr)) fault('D2d a floor-marked drop wears its dashed ring', at + ' › ' + d.label); }
          else if (Math.abs(d.rr - d.want) > d.want * FIXED.AREA_TOL / 2) fault('D2 every drop drawn at its share has the area of its share', at + ' › ' + d.label + ': drawn ' + d.rr.toFixed(2) + ', its share ' + d.want.toFixed(2) + ', and no mark'); });
        const area = S.drops.reduce((t, d) => t + Math.PI * d.want * d.want, 0);
        if (area > cfg.FILL * W * H * (1 + 1e-6)) fault('D2e the drops at their shares take no more than FILL of the drawing', at + ': ' + (area / (W * H)).toFixed(3) + ' of it');
        const hasFloor = S.drops.some(d => d.floor), says = r.foot.text.indexOf(cfg.T.floor) >= 0;
        if (hasFloor) tally('screens with a floor-marked drop');
        if (hasFloor !== says) fault('D2f the foot names the dashed ring only where one stands', at + ': a floor drop ' + hasFloor + ', the foot says so ' + says);
        /* ---- D3 · the printed numbers ---- */
        const u = S.unitSize || 1, parts = S.drops.map(d => d.num).concat(S.left ? [S.left.num] : []);
        S.drops.forEach(d => { const v = readNum(d.num, u);
          if (!String(d.num || '')) fault('D3b every drop prints its count', at + ' › ' + d.label);
          else if (d.m > 0 && !(v > 0)) fault('D3c no drop that holds anything prints 0', at + ' › ' + d.label + ' holds ' + N(d.m) + ', prints ' + d.num);
          if (!(d.m > 0)) fault('D3c no drop is drawn with nothing in it', at + ' › ' + d.label);
          const tt = r.E.filter(e => e.title && e.title.indexOf(d.label) === 0).map(e => e.title);
          if (!tt.some(t => t.indexOf(N(d.m)) >= 0)) fault('D3d the exact figure is on the drop, a hold or a hover away', at + ' › ' + d.label + ': ' + JSON.stringify(tt));
          const e = L.expect(d.key); if (e == null || e !== d.m) fault('D3e every drop is the library\'s own count, as the layer on disk has it', at + ' › ' + d.key + ': drawn ' + N(d.m) + ', the layer ' + (e == null ? 'has no such kind' : N(e))); });
        if (S.level > 0) {
          const pv = parts.map(s => readNum(s, u)), sum = pv.reduce((t, x) => t + x, 0), hv = readNum(S.headNum, u);
          if (String(S.head).trim() !== S.headNum) fault('D3f the header prints the scheme\'s number', at + ': ' + S.head + ' against ' + S.headNum);
          if (sum !== hv || parts.some(s => suffix(s) !== suffix(S.headNum))) fault('D3 the printed parts add up to the printed header, as a reader adds them', at + ': ' + parts.join(' + ') + ' = ' + sum + ', the header ' + S.headNum);
          if (S.sum + (S.left ? S.left.n : 0) !== S.total) fault('D3g the drops and the remainder add up to the header\'s measure', at + ': ' + N(S.sum) + (S.left ? ' + ' + N(S.left.n) : '') + ' of ' + N(S.total));
          if (r.parentM != null && S.total !== r.parentM) fault('D3h the header is the measure of the drop tapped to reach it', at + ': ' + N(S.total) + ', the drop held ' + N(r.parentM));
          if (S.drops.some(d => d.m > S.total)) fault('D3i nothing claims more than its parent holds', at);
          tally('scheme ' + S.scheme);
        }
        /* ---- D5 · rest drops and the wide word kinds' remainders ---- */
        S.drops.filter(d => d.rest).forEach(d => { const p = d.key.replace(/~rest$/, ''); restSeen[d.key] = { rule: d.rule, m: d.m, num: d.num, unit: S.unit, p };
          if (d.rule !== L.restRule(p)) fault('D5 a rest drop\'s rule is its parent, not every kind before it in the chiefly order, not every ruled child', at + ' › ' + d.key + ': ' + d.rule + ' — the layer gives ' + L.restRule(p)); });
        if (S.level === 3) { const p = r.parentKey, k = L.K[p], rest = L.restOf(p);
          if (k && k.unit === 'w' && k.wide && rest > 0) { wideSeen[p] = rest;
            if (S.drops.some(d => d.rest)) fault('D5b a wide word kind draws no rest drop', at);
            if (!S.left || S.left.n !== rest || S.noneLine.indexOf(S.left.num) < 0) fault('D5b a wide word kind\'s remainder is named in the quiet line', at + ': ' + JSON.stringify(S.left) + ' / ' + S.noneLine); }
          else if (rest > 0 && !S.drops.some(d => d.key === p + '~rest')) fault('D5c a kind that leaves a rest draws it', at); }
        /* ---- D6 · a Words screen is in uses ---- */
        if (S.unit === 'w' && S.level > 0) { if (S.measure !== 'uses') fault('D6 a Words screen is measured in uses', at + ': ' + S.measure);
          (S.noneLine.match(/\d[\d,]*/g) || []).map(x => +x.replace(/,/g, '')).forEach(v => {
            const fine = S.none.some(x => L.rows[x.key] && L.rows[x.key].uses === v) || (S.left && S.left.n === v);
            if (!fine) fault('D6b every number in a Words quiet line is uses', at + ': ' + v + ' in "' + S.noneLine.slice(0, 160) + '"'); }); }
        /* ---- D11 and D12 on the screen · the quiet line ---- */
        if (S.fallback.chief || S.fallback.spell || r.foot.text.indexOf(cfg.T.fellChief) >= 0 || S.noneLine.indexOf(cfg.T.fellChief) >= 0 || S.noneLine.indexOf(cfg.T.fellSpell) >= 0)
          fault('D12b the pool draws by the layer\'s own fields, and no stand-in', at + ': ' + JSON.stringify(S.fallback));
        /* a kind with no rule: named in the line with its own why, or — where the line could only give the first in full — kept for the
           list a hold on the line opens, where each stands with its own (noneMore) */
        S.none.filter(x => !x.rule).forEach(x => { const inLine = S.noneLine.indexOf(x.label) >= 0 && (!x.why || S.noneLine.indexOf(x.why) >= 0), held = (S.noneMore || []).indexOf(x.key) >= 0;
          if (!inLine && !held) fault('D11 a kind with no rule is named in the quiet line with its own reason', at + ' › ' + x.label + (x.why ? ' (' + x.why + ')' : '') + ' — the line: ' + S.noneLine.slice(0, 160)); });
        if (S.none.length) tally('screens with kinds left out, named');
        /* ---- D4 · a circle is a circle, and no two drops are one ---- */
        if (Math.abs(r.glass.w / W / (r.glass.h / H) - 1) > FIXED.ASPECT_TOL) fault('D4 the viewBox has the glass\'s own aspect', at + ': ' + (r.glass.w / W / (r.glass.h / H)).toFixed(3));
        for (let i = 0; i < S.drops.length; i++) { const a = S.drops[i];
          if (a.cx - a.rr < 0 || a.cx + a.rr > W || a.cy - a.rr * 0.94 < 0 || a.cy + a.rr * 0.94 > H) fault('D4b every drop stands inside the glass', at + ' › ' + a.label);
          for (let j = i + 1; j < S.drops.length; j++) { const c = S.drops[j], g = (Math.hypot(a.cx - c.cx, a.cy - c.cy) - (a.rr + c.rr) * cfg.WOB) * sc;
            if (g < 2 * cfg.GOO) fault('D4c no two drops are fused by the blur, at their widest', at + ' › ' + a.label + ' + ' + c.label + ': ' + g.toFixed(1) + ' px apart, the blur reaches ' + 2 * cfg.GOO); } }
        /* ---- D10 · names ---- */
        const byKey = {}; S.drops.forEach(d => { byKey[d.key] = d; });
        r.T.forEach((t, i) => { tally('texts read');
          const own = byKey[t.key];
          if (!own) { fault('D10 every text on the glass belongs to a drop', at + ': ' + JSON.stringify(t.s)); return; }
          if (t.x < -0.5 || t.y < -0.5 || t.x + t.w > W + 0.5 || t.y + t.h > H + 0.5) fault('D10a no name is clipped by the glass', at + ' › ' + JSON.stringify(t.s));
          if (r.foot.shown && t.cl.b > r.foot.t + 0.5 && t.cl.t < r.foot.b && t.cl.r > r.foot.l && t.cl.l < r.foot.r) fault('D10b no name is clipped by the foot', at + ' › ' + JSON.stringify(t.s));
          for (let j = i + 1; j < r.T.length; j++) { const v = r.T[j], ox = Math.min(t.x + t.w, v.x + v.w) - Math.max(t.x, v.x), oy = Math.min(t.y + t.h, v.y + v.h) - Math.max(t.y, v.y);
            if (ox > 1 && oy > 1) fault('D10c no name is written over another', at + ' › ' + JSON.stringify(t.s) + ' over ' + JSON.stringify(v.s)); }
          S.drops.forEach(d => { if (d === own) return;                                   /* any other drop, at its widest and wherever its bob takes it */
            const rx = d.rr * cfg.WOB, ry = d.rr * cfg.WOB * 0.94 + FIXED.BOB, nx = Math.max(t.x, Math.min(t.x + t.w, d.cx)), ny = Math.max(t.y, Math.min(t.y + t.h, d.cy)), qx = (nx - d.cx) / rx, qy = (ny - d.cy) / ry;
            if (qx * qx + qy * qy < 1) fault('D10d no name is written over a drop not its own', at + ' › ' + JSON.stringify(t.s) + ' (' + own.label + ') over ' + d.label); });
          if (!t.out) { const rx = own.rr * (1 - FIXED.SWAY), ry = own.rr * (1 - FIXED.SWAY) * 0.94 - FIXED.BOB; let q = 0;   /* its own drop, at its narrowest and bobbed away */
            [[t.x, t.y], [t.x + t.w, t.y], [t.x, t.y + t.h], [t.x + t.w, t.y + t.h]].forEach(p => { q = Math.max(q, Math.hypot((p[0] - own.cx) / rx, (p[1] - own.cy) / ry)); });
            if (q > 1) fault('D10e a name inside its drop, with its number, stays inside the rim', at + ' › ' + JSON.stringify(t.s) + ' reaches ' + q.toFixed(2) + ' of the rim'); }
          /* ---- D8 · each text against what it is written on ---- */
          const need = floorFor(t), fill = rgb(t.fill);
          if (t.fo != null && +t.fo < 1) fault('D8 every name and count is written at full strength', at + ' › ' + t.s + ' at fill-opacity ' + t.fo);
          if (t.out) { const c = cr(fill, over(rgb(t.stroke) || FIXED.WHITE, t.so == null ? 1 : +t.so, FIXED.WHITE)); worst('out', c, at + ' · ' + t.s);
            if (c < need) fault('D8a a name beside its drop reaches its floor against its halo', at + ' › ' + t.s + ' ' + c.toFixed(2)); }
          else if (own.rest) { if (pixelsWanted.indexOf(S.path.join('/')) < 0) pixelsWanted.push(S.path.join('/')); }
          else { const c = cr(fill, rgb(own.col)); worst(t.role === 'count' ? 'count' : 'name', c, at + ' · ' + t.s + ' on ' + own.col);
            if (c < need) fault('D8b a name or count inside a drop reaches its floor against its hue', at + ' › ' + t.s + ' on ' + own.col + ': ' + c.toFixed(2) + ' < ' + need); }
        });
        S.drops.forEach(d => {
          const want = d.label.replace(/\s+/g, ' '), got = String(d.shown).replace(/\s+/g, ' ');
          if (got !== want) { tally('names cut, with a mark'); if (!/…$/.test(got)) fault('D10f a name is never cut without a mark', at + ' › ' + want + ' → ' + got); }
          const o = (got.match(/[(\[“]/g) || []).length, c = (got.match(/[)\]”]/g) || []).length;
          if (o !== c || (got.match(/"/g) || []).length % 2) fault('D10g a name is never left with an open bracket', at + ' › ' + got);
          if (d.opens) { const e = r.E.filter(x => x.sw === '1.4').sort((p, q) => Math.hypot(p.cx - d.cx, p.cy - d.cy) - Math.hypot(q.cx - d.cx, q.cy - d.cy))[0];
            const c = e && rgb(e.stroke) && rgb(d.col) ? cr(rgb(e.stroke), rgb(d.col)) * (e.so == null || +e.so >= 1 ? 1 : 0) : 0; worst('ring', c, at + ' · ' + d.label + ' on ' + d.col);
            if (c < FIXED.WCAG.UI) fault('D8c the ring that says a drop opens reaches 3:1 against its drop', at + ' › ' + d.label + ': ' + c.toFixed(2)); }
        });
        if (S.faults.length) fault('D10h the pool laid every screen clear by its own account (state().faults)', at + ': ' + S.faults.join('; '));
        /* ---- D14 · the foot ---- */
        if (r.foot.shown) { const lines = Math.round((r.foot.sh - r.foot.pad) / r.foot.lh);
          if (lines > 2) fault('D14 the foot is at most two lines', at + ': ' + lines + ' lines — ' + r.foot.text);
          if (/[.!?]\s+[a-z]/.test(r.foot.text)) fault('D14b the foot puts a capital after a full stop', at + ': ' + r.foot.text); }
      });
      /* ---- D8 · a rest's name lies on the liquid itself: what it is written on is read off the glass, with the names put away ---- */
      for (const pth of pixelsWanted) {
        const G = await pg.evaluate(p => { const B = window.ReadfeedBlobs; while (B.state().level > 0) B.back(); p.forEach(x => B.pick(x));
          const S = B.state(), rest = {}; S.drops.forEach(d => { if (d.rest) rest[d.key] = 1; });
          const svg = window.__poolRoot().querySelector('.bb-svg'), vb = svg.getAttribute('viewBox').split(/\s+/).map(Number), r = svg.getBoundingClientRect();
          const T = [].filter.call(svg.querySelectorAll('text'), t => rest[t.getAttribute('data-key')] && !t.hasAttribute('data-out')).map(t => { const bb = t.getBBox();
            return { s: t.textContent, fill: t.getAttribute('fill'), size: +t.getAttribute('font-size'), weight: +t.getAttribute('font-weight') || 400, x: bb.x, y: bb.y, w: bb.width, h: bb.height }; });
          svg.querySelectorAll('text').forEach(t => { t.style.visibility = 'hidden'; });
          return { crumb: S.crumb.join(' › '), T, clip: { x: r.left, y: r.top, width: r.width, height: r.height }, sc: r.width / vb[2] }; }, pth.split('/'));
        await sleep(60); const png = await pg.screenshot({ clip: G.clip });
        await pg.evaluate(() => window.__poolRoot().querySelectorAll('.bb-svg text').forEach(t => { t.style.visibility = ''; }));
        const pts = G.T.map(t => [[0.1, 0.25], [0.5, 0.5], [0.9, 0.25], [0.1, 0.75], [0.9, 0.75]].map(f => [t.x + f[0] * t.w, t.y + f[1] * t.h]));
        const px = await pg.evaluate(async ({ b64, pts, sc }) => { const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob()), cv = document.createElement('canvas');
          cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d'); g.drawImage(im, 0, 0);
          return pts.map(ps => ps.map(p => Array.from(g.getImageData(Math.min(im.width - 1, Math.round(p[0] * sc)), Math.min(im.height - 1, Math.round(p[1] * sc)), 1, 1).data).slice(0, 3))); }, { b64: png.toString('base64'), pts, sc: G.sc });
        G.T.forEach((t, i) => { const c = Math.min(...px[i].map(p => cr(rgb(t.fill), p))), need = floorFor(t), at = tag + ' :: ' + G.crumb; worst('rest', c, at + ' · ' + t.s); tally('rest names read off the glass');
          if (c < need) fault('D8d a rest\'s name reaches its floor against the liquid it lies on, read off the glass', at + ' › ' + t.s + ': ' + c.toFixed(2) + ' < ' + need); });
      }
      if (box === 'home') await pg.evaluate(() => { window.__lexicon.sortsSwitch(false); window.__lexicon.closeSquares(); });
      else await pg.evaluate(() => window.ReadfeedBlobs.close());
      await sleep(300);
    }
  }
  await pg.setViewportSize(FIXED.VIEW.p); await sleep(400);
  const lv = n => portraitFull.filter(r => r.S.level === n);
  console.log('      screens walked: ' + count.screens + ' — ' + FIXED.BOXES.length + ' boxes, ' + WAYS.map(o => WAY[o]).join(', ') + ', ' + (count.screens / (FIXED.BOXES.length * WAYS.length)) + ' screens each: the root, ' + lv(1).length + ' sizes, ' +
    lv(2).length + ' families, ' + lv(3).length + ' kinds with kinds within them; ' + N(count['drops read']) + ' drops and ' + N(count['texts read']) + ' texts read, ' +
    N(count['floor-marked drops'] || 0) + ' drops floor-marked on ' + (count['screens with a floor-marked drop'] || 0) + ' screens, ' + (count['names cut, with a mark'] || 0) + ' names cut with a mark, ' +
    (count['rest names read off the glass'] || 0) + ' rest names read off the glass; printed exact on ' + (count['scheme exact'] || 0) + ' screens below the root, in one shared unit on ' +
    ((count['scheme k'] || 0) + (count['scheme M.1'] || 0) + (count['scheme M'] || 0)));
  console.log('      the worst contrast drawn: ' + Object.keys(inkWorst).map(k => k + ' ' + (inkWorst[k][0] === 99 ? 'none' : inkWorst[k][0].toFixed(2) + ':1 (' + inkWorst[k][1] + ')')).join(' · '));
  const D = (k, what) => ok(k + (what ? ' — ' + what : ''), !FT[k], FT[k] ? FT[k].n + ' faults: ' + JSON.stringify(FT[k].eg) : undefined);
  ok('A2 the walk is whole, at every box and both ways up: it went down and came back up without the pool letting go', !FT['A2 the walk went down and came back up without the pool letting go'] && count.screens === FIXED.BOXES.length * WAYS.length * portraitFull.length,
    FT['A2 the walk went down and came back up without the pool letting go'] || ('visited ' + count.screens + ' screens'));
  const fams = Object.keys(L.fam).sort(), gotFams = lv(2).map(r => r.parentKey).sort(), pars = L.parents.slice().sort(), gotPars = lv(3).map(r => r.parentKey).sort();
  ok('A4 all four sizes opened, and every one of the ' + fams.length + ' families', lv(1).length === 4 && gotFams.join(',') === fams.join(','), { families: gotFams.length, missing: fams.filter(c => gotFams.indexOf(c) < 0) });
  ok('A5 every kind that has kinds within it was opened: ' + gotPars.length + ' of them', gotPars.join(',') === pars.join(','),
    { walked: gotPars.length, layerSays: pars.length, missing: pars.filter(c => gotPars.indexOf(c) < 0), extra: gotPars.filter(c => pars.indexOf(c) < 0) });
  const rests = lv(3).map(r => ({ at: r.S.crumb.join(' › '), rest: (r.S.drops.filter(d => d.rest)[0] || {}).m || 0, total: r.S.total })).sort((a, b) => b.rest - a.rest), big = rests[0] || { rest: 0, at: 'nowhere', total: 0 };
  ok('A5c one of them leaves a real remainder, and the rest drop carries it', big.rest >= FIXED.BIG_REST,
    'the largest: ' + big.at + ' leaves ' + N(big.rest) + ' of ' + N(big.total) + ' to the rest; ' + Object.keys(restSeen).length + ' rest drops in all, and ' + Object.keys(wideSeen).length + ' wide word remainders in the quiet line');
  ['D1 the root\'s header counts the books and sums nothing', 'D1b the root\'s foot says what the four are', 'D1c the root stands on the four sizes, each the layer\'s own total',
   'D2 every drop drawn at its share has the area of its share', 'D2b every drop\'s wanted radius follows its share', 'D2c a floor-marked drop is drawn larger than its share, at the floor',
   'D2d a floor-marked drop wears its dashed ring', 'D2e the drops at their shares take no more than FILL of the drawing', 'D2f the foot names the dashed ring only where one stands',
   'D3 the printed parts add up to the printed header, as a reader adds them', 'D3b every drop prints its count', 'D3c no drop that holds anything prints 0', 'D3c no drop is drawn with nothing in it',
   'D3d the exact figure is on the drop, a hold or a hover away', 'D3e every drop is the library\'s own count, as the layer on disk has it', 'D3f the header prints the scheme\'s number',
   'D3g the drops and the remainder add up to the header\'s measure', 'D3h the header is the measure of the drop tapped to reach it', 'D3i nothing claims more than its parent holds',
   'D4 the viewBox has the glass\'s own aspect', 'D4b every drop stands inside the glass', 'D4c no two drops are fused by the blur, at their widest',
   'D5 a rest drop\'s rule is its parent, not every kind before it in the chiefly order, not every ruled child', 'D5b a wide word kind draws no rest drop', 'D5b a wide word kind\'s remainder is named in the quiet line', 'D5c a kind that leaves a rest draws it',
   'D6 a Words screen is measured in uses', 'D6b every number in a Words quiet line is uses',
   'D8 every name and count is written at full strength', 'D8a a name beside its drop reaches its floor against its halo', 'D8b a name or count inside a drop reaches its floor against its hue',
   'D8c the ring that says a drop opens reaches 3:1 against its drop', 'D8d a rest\'s name reaches its floor against the liquid it lies on, read off the glass',
   'D10 every text on the glass belongs to a drop', 'D10a no name is clipped by the glass', 'D10b no name is clipped by the foot', 'D10c no name is written over another', 'D10d no name is written over a drop not its own',
   'D10e a name inside its drop, with its number, stays inside the rim', 'D10f a name is never cut without a mark', 'D10g a name is never left with an open bracket', 'D10h the pool laid every screen clear by its own account (state().faults)',
   'D11 a kind with no rule is named in the quiet line with its own reason', 'D12b the pool draws by the layer\'s own fields, and no stand-in',
   'D14 the foot is at most two lines', 'D14b the foot puts a capital after a full stop'].forEach(k => D(k, 'over ' + count.screens + ' screens'));
  Object.keys(FT).filter(k => !/^(A2|D)/.test(k)).forEach(k => D(k));
  /* one cross-check this suite reports and does not judge: the family totals against the catalog's own tallies. The sentence forms and
     the layer's sentence families add up to the same library, and three of the six differ by a handful. Whoever owns the family totals
     should look at those; this file only prints what it measured. */
  const formFams = [['SF.d', 'd'], ['SF.q', 'q'], ['SF.i', 'i'], ['SF.e', 'e'], ['SF.f', 'f'], ['SF.h', 'h']];
  console.log('      NOTE the catalog, over ' + C.books + ' books: its sentence forms add up to ' + N(Object.keys(C.f).reduce((t, k) => t + C.f[k], 0)) +
    ' and the layer\'s sentence families to ' + N(formFams.reduce((t, x) => t + L.fam[x[0]], 0)) + '; family by family they differ by ' +
    formFams.map(x => x[0] + ' ' + (L.fam[x[0]] - (C.f[x[1]] || 0))).join(', ') + '.');
  console.log('      NOTE the phrase types: the catalog ' + N(Object.keys(C.p).reduce((t, k) => t + C.p[k], 0)) + ', the layer ' + N(L.unit.p) +
    ', a difference of ' + (L.unit.p - Object.keys(C.p).reduce((t, k) => t + C.p[k], 0)) + '.');

  /* ===== D5 · what a rest's rule fetches, through the library's own asks ===== */
  /* every rest drop's rule and count, against the kinds ask's answer for the same code; and for the smallest rest of each size, the pieces
     that answer's program fetches, counted book by book through ReadfeedWeaverUnits — the ask a caller runs when it honours a rest pick.
     Both chips are asked, the sorted ('') and the unsorted ('-'), since the feed keeps the unsorted under a chip of their own; and a
     sentence the library repeats in one book comes back once with its count (n), so it is counted n times, as the layer counts it. */
  const askBad = [];
  for (const k of Object.keys(restSeen)) { const a = await pg.evaluate(c => window.ReadfeedWeaverKinds({ code: c }), k);
    const am = a && (a.unit === 'w' ? a.chiefUses : a.chief);       /* a word rest is drawn by its uses: the ask's n is its rows, chiefUses its uses */
    if (!a || a.error || a.rule !== restSeen[k].rule || am !== restSeen[k].m || !a.prog) askBad.push(k + ': the drop ' + restSeen[k].rule + ' ' + N(restSeen[k].m) + ', the ask ' + (a && (a.error || a.rule + ' ' + N(am)))); }
  ok('D5d every rest drop\'s rule and count are the kinds ask\'s own for that code: ' + Object.keys(restSeen).length + ' of them', askBad.length === 0 && Object.keys(restSeen).length > 0, askBad.slice(0, 4));
  const wideAsk = await pg.evaluate(async ks => { const o = {}; for (const c of ks) o[c] = (await window.ReadfeedWeaverKinds({ code: c + '~rest' })).error || 'answered'; return o; }, Object.keys(wideSeen));
  ok('D5e a wide word kind\'s remainder is no pick: the kinds ask refuses it, ' + Object.keys(wideSeen).map(c => c + ' ' + N(wideSeen[c])).join(', '),
    Object.keys(wideSeen).length > 0 && Object.keys(wideAsk).every(c => wideAsk[c] !== 'answered'), wideAsk);
  const sample = ['s', 'c', 'p'].map(u => Object.keys(restSeen).filter(k => restSeen[k].unit === u).sort((a, b) => restSeen[a].m - restSeen[b].m)[0]).filter(Boolean);
  const t5 = Date.now();
  const fetched = await pg.evaluate(async ({ codes, keys }) => {
    const asks = {}, got = {}, unsorted = {}, copies = {}; for (const c of codes) { asks[c] = await window.ReadfeedWeaverKinds({ code: c }); got[c] = 0; unsorted[c] = 0; copies[c] = 0; }
    for (const key of keys) for (const c of codes) for (const act of ['', '-']) { const A = asks[c], q = { kind: A.unit, act, conf: 0, book: key, order: 'book', limit: 80, rule: A.prog };
      if (!A.wide) { if (A.unit === 's') q.form = A.what; else if (A.unit === 'c') q.ck = A.what; else q.pt = A.what; }
      let cur = null; do { const r = await window.ReadfeedWeaverUnits(cur ? Object.assign({ cursor: cur }, q) : q);
        (r.items || []).forEach(it => { const n = it.n > 1 ? it.n : 1; got[c] += n; if (act === '-') unsorted[c] += n; if (n > 1) copies[c] += n - 1; }); cur = r.cursor; } while (cur); }
    return { got, unsorted, copies, n: codes.map(c => asks[c].n) };
  }, { codes: sample, keys: C.keys });
  ok('D5f the rule fetches exactly what the drop counts, over all ' + C.keys.length + ' books, for the smallest rest of each size: ' + sample.map((c, i) => c + ' prints ' + restSeen[c].num + ', fetches ' + N(fetched.got[c])).join(' · '),
    sample.length === 3 && sample.every(c => fetched.got[c] === restSeen[c].m), { fetched: fetched.got, layer: sample.map(c => restSeen[c].m), seconds: Math.round((Date.now() - t5) / 1000) });
  console.log('      NOTE of those pieces, the feed keeps ' + sample.map(c => N(fetched.unsorted[c]) + ' of ' + c + ' under the unsorted chip and ' + N(fetched.copies[c]) + ' as repeats behind one place').join('; ') + '.');

  /* ===== D16 · every drop below a family has a chief rule, and the sorts' lists hold what the drops count (Readfeed 228, SPEC T1.5) ===== */
  /* a drop counts the pieces that stand chiefly under it, so a pick must fetch by the chief rule, not by the kind's own (SPEC 1.3). Three
     things are held, on every drop of every family screen and kind screen the walk above read:
       a  the kinds ask answers its code with a chief rule and the rule's program;
       b  that program, run here with tools/library-sort/kindswalk.js over the pieces of the drop's own family in three fixed books, passes
          exactly library-chief's cell for that book and drop — the rule is the count;
       c  the sorts worker, asked to walk those books (a count with a split, which no table answers) and to list them, finds the same
          number, hands over a full first page, has a row at the last place and none after it;
     and, for the smallest kind of each size, d: the worker's list over every book, read to its end, is as long as the number printed on
     the drop; a word kind's rows are the library's words, and their uses add up to its drop. */
  const KW = require(path.join(ROOT, 'tools', 'library-sort', 'kindswalk.js')), CT = chiefTable(), t16 = Date.now();
  const deep16 = portraitFull.filter(r => r.S.level >= 2), d16 = {};
  deep16.forEach(r => r.S.drops.forEach(d => { d16[d.key] = { key: d.key, unit: r.S.unit, m: d.m, num: d.num, rest: d.rest, kids: d.kids, label: d.label, at: r.S.crumb.join(' › '), exact: r.S.scheme === 'exact' }; }));
  const all16 = Object.keys(d16).map(k => d16[k]), pieces16 = all16.filter(d => d.unit !== 'w');
  const asks16 = await pg.evaluate(async ks => { const o = {}; for (const c of ks) { const a = await window.ReadfeedWeaverKinds({ code: c }); o[c] = a && !a.error ? { rule: a.chiefRule || '', prog: a.chiefProg || null, unit: a.unit, what: a.what, wide: !!a.wide } : { error: (a && a.error) || 'no answer' }; } return o; }, all16.map(d => d.key));
  const noRule = all16.filter(d => { const a = asks16[d.key]; return !a || a.error || !a.rule || !Array.isArray(a.prog) || !a.prog.length; });
  ok('D16a every drop at levels 2 and 3 has a chief rule, and its program: ' + all16.length + ' drops on ' + deep16.length + ' screens (' + pieces16.length + ' of pieces, ' + (all16.length - pieces16.length) + ' of words)', all16.length > 0 && noRule.length === 0,
    noRule.slice(0, 6).map(d => d.at + ' › ' + d.label + ' (' + d.key + '): ' + JSON.stringify(asks16[d.key]).slice(0, 80)));
  const ruleBad = [], books16 = {}; let cells16 = 0;
  FIXED.CHIEF_BOOKS.forEach(key => { const gzt = f => zlib.gunzipSync(fs.readFileSync(path.join(ASSETS, 'works', f))).toString('utf8'), U = KW.parseUnits(gzt(key + '.units.gzt')), T = gzt(key + '.txt.gzt');
    const P = { s: [], c: [], p: [] };                       /* every piece of the book: its family's letter and its text as the rules read it */
    for (let i = 0; i < U.n; i++) P.s.push([String.fromCharCode(U.SF[i]), KW.clean(T.slice(U.S0[i], U.S0[i] + U.SL[i]))]);
    for (let j = 0; j < U.C.length; j += 6) P.c.push([String.fromCharCode(U.C[j + 3]), KW.clean(T.slice(U.C[j + 1], U.C[j + 1] + U.C[j + 2]))]);
    for (let j = 0; j < U.P.length; j += 4) P.p.push([String.fromCharCode(U.P[j + 3]), KW.clean(T.slice(U.P[j + 1], U.P[j + 1] + U.P[j + 2]))]);
    books16[key] = { s: P.s.length, c: P.c.length, p: P.p.length };
    pieces16.forEach(d => { const a = asks16[d.key], want = CT.cell(key, d.key); if (!a || a.error || !a.prog) return;
      if (want === null) { ruleBad.push(d.key + ' has no column in library-chief'); return; }
      const test = KW.tester(a.prog); let n = 0; P[a.unit].forEach(x => { if (x[0] === a.what && test(x[1])) n++; });
      if (want) cells16++; if (n !== want) ruleBad.push(key + ' ' + d.key + ': the rule passes ' + n + ', library-chief holds ' + want); }); });
  ok('D16b each chief rule, run over the pieces of its own family in ' + FIXED.CHIEF_BOOKS.join(', ') + ', passes exactly library-chief\'s cell: ' + pieces16.length + ' drops × ' + FIXED.CHIEF_BOOKS.length + ' books, ' + N(cells16) + ' of the cells not empty',
    ruleBad.length === 0 && cells16 > 0, ruleBad.length ? ruleBad.slice(0, 6) : books16);
  const live16 = await pg.evaluate(async () => { await window.__lexicon.sortsLive(); return window.__lexicon.sortsLiveInfo(); });
  const worked = await pg.evaluate(async ({ books, nodes, page }) => { const L = window.__lexicon, out = [];
    for (const key of books) for (const node of nodes) { const o = { key, node };
      const c = await L.sortsAsk({ type: 'count', node, books: [key], split: { facet: 'len', values: [] } }); o.walked = c.n; o.skipped = (c.skipped || []).length;
      const a = await L.sortsAsk({ type: 'list', node, books: [key], order: 'book', g: 0, limit: page }); o.n = a.n; o.first = a.items.length; o.gs = a.items.every((it, i) => it.g === i && it.key === key);
      if (a.n > 0) { const z = await L.sortsAsk({ type: 'list', node, books: [key], order: 'book', g: a.n - 1, limit: page }); o.last = z.items.length === 1 && z.items[0].g === a.n - 1;
        const e = await L.sortsAsk({ type: 'list', node, books: [key], order: 'book', g: a.n, limit: page }); o.after = e.items.length; } else { o.last = true; o.after = 0; }
      out.push(o); }
    return out; }, { books: FIXED.CHIEF_BOOKS, nodes: pieces16.map(d => d.key), page: FIXED.LIST_PAGE });
  const workBad = worked.filter(o => { const want = CT.cell(o.key, o.node); return o.walked !== want || o.n !== want || o.first !== Math.min(want, FIXED.LIST_PAGE) || !o.gs || !o.last || o.after !== 0 || o.skipped; });
  ok('D16c the sorts worker (feed "' + live16.feed + '", walker ' + live16.walker + ') walks and lists those three books to library-chief\'s cells: ' + worked.length + ' asks of each kind, the first page full, a row at the last place and none after',
    worked.length === pieces16.length * FIXED.CHIEF_BOOKS.length && workBad.length === 0 && live16.walker === CT.head.walker, workBad.slice(0, 6).map(o => Object.assign({ cell: CT.cell(o.key, o.node) }, o)));
  /* the smallest kind of each size: a drop with nothing under it and a name of its own, read off the screens walked */
  const small16 = ['s', 'c', 'p', 'w'].map(u => all16.filter(d => d.unit === u && !d.kids && !d.rest && d.m > 0).sort((a, b) => a.m - b.m)[0]).filter(Boolean);
  const whole16 = await pg.evaluate(async ({ ds, page }) => { const L = window.__lexicon, out = {};
    for (const d of ds) { if (d.unit === 'w') { const r = await L.sortsWordRows(d.key); out[d.key] = { rows: (r.rows || []).length, uses: r.uses, error: r.error || '' }; continue; }
      let g = 0, n = null, got = 0, inOrder = true, books = 0, skipped = 0; const seen = new Set();
      for (;;) { const x = await L.sortsAsk({ type: 'list', node: d.key, order: 'book', g, limit: page }); n = x.n; books = (x.perBook || []).length; skipped = (x.skipped || []).length;
        x.items.forEach((it, i) => { if (it.g !== g + i) inOrder = false; seen.add(it.key + ':' + it.a + ':' + it.l + ':' + it.j); }); got += x.items.length; if (!x.items.length || (g += x.items.length) >= n) break; }
      out[d.key] = { n, got, distinct: seen.size, inOrder, books, skipped }; }
    return out; }, { ds: small16, page: FIXED.LIST_PAGE });
  const wholeBad = small16.filter(d => { const w = whole16[d.key]; return d.unit === 'w' ? (w.uses !== d.m || !(w.rows > 0) || w.error) : (w.n !== d.m || w.got !== d.m || w.distinct !== d.m || !w.inOrder || w.skipped || (d.exact && readNum(d.num, 1) !== d.m)); });
  ok('D16d for the smallest kind of each size the worker\'s list over every book, read to its end, is as long as the printed number: ' +
    small16.map(d => d.at + ' › ' + d.label + ' prints ' + d.num + (d.unit === 'w' ? ', its ' + N(whole16[d.key].rows) + ' words hold ' + N(whole16[d.key].uses) + ' uses' : ', lists ' + N(whole16[d.key].got) + ' places in ' + N(whole16[d.key].books) + ' books')).join(' · '),
    small16.length === 4 && wholeBad.length === 0, { whole: whole16, seconds: Math.round((Date.now() - t16) / 1000) });

  /* ===== D6 · every word kind's card against its drop, in uses ===== */
  await pg.evaluate(() => { window.ReadfeedBlobs.open({ box: 'full' }); }); await sleep(FIXED.OPEN_MS);
  const cardBad = []; let cardsRead = 0;
  const wordScreens = portraitFull.filter(r => r.S.unit === 'w' && r.S.level >= 2);
  for (const r of wordScreens) {
    await pg.evaluate(p => { const B = window.ReadfeedBlobs; while (B.state().level > 0) B.back(); p.forEach(x => B.pick(x)); }, r.S.path); await sleep(150);
    for (const d of r.S.drops) {
      await pg.evaluate(k => window.ReadfeedBlobs.read(k), d.key); let c = null;
      for (let i = 0; i < 40; i++) { await sleep(80); c = (await pool()).card; if (c.open && (c.count + ' ' + (c.why || []).join(' ')).indexOf(cfg.T.cardWait) < 0) break; }
      cardsRead++; const at = r.S.crumb.join(' › ') + ' › ' + d.label, txt = c.count + ' ' + (c.why || []).join(' ');
      if (d.rest) { if (txt.indexOf(N(d.m) + ' uses') < 0) cardBad.push(at + ': the rest\'s card does not say its ' + N(d.m) + ' uses — ' + txt.slice(0, 160)); }
      else { const row = L.rows[d.key] || {}, uses = row.uses || 0, m = d.m;
        if (c.count.indexOf(N(uses) + ' uses in the library') < 0) cardBad.push(at + ': the card\'s quantity is not its ' + N(uses) + ' uses — ' + c.count);
        /* Readfeed 228: the card states both numbers and the difference: "m uses stand here · its rule alone passes n uses; n−m stand first under …" */
        if (m < uses && txt.indexOf(N(m) + ' uses stand here \u00b7 its rule alone passes ' + N(uses) + ' uses; ' + N(uses - m) + ' stand first under ') < 0) cardBad.push(at + ': the drop\'s ' + N(m) + ' uses are not said beside the kind\'s ' + N(uses) + ' — ' + txt.slice(0, 200));
        if (m === uses && /stand here/.test(txt)) cardBad.push(at + ': a hedge where the two numbers agree');
        const bm = await pg.evaluate(n => window.ReadfeedBlobs.cfg.T.bookMost(n), N(row.books));
        if (row.books && txt.indexOf(bm) < 0) cardBad.push(at + ': its books are not said as the most any one word stands in — ' + txt.slice(0, 200));
        (txt.match(/\d[\d,]*/g) || []).map(x => +x.replace(/,/g, '')).forEach(v => { if ([uses, m, uses - m /* Readfeed 228: the difference, stated */, row.n, row.books, row.distinct].indexOf(v) < 0) cardBad.push(at + ': ' + N(v) + ' on the card is none of its own figures'); }); }
      await pg.evaluate(() => window.ReadfeedBlobs.shut()); await sleep(40);
    }
  }
  ok('D6c every Words drop\'s card says the drop\'s own number, in uses, beside the kind\'s: ' + cardsRead + ' cards on ' + wordScreens.length + ' screens', cardBad.length === 0 && cardsRead > 0, cardBad.slice(0, 4));
  await pg.evaluate(() => window.ReadfeedBlobs.close()); await sleep(400);

  /* D9 · at the keys box a card takes the whole box, with a plain way back, and says when it goes on below what shows */
  await pg.evaluate(() => { window.ReadfeedBlobs.open({ box: 'keys', unit: 's' }); }); await sleep(FIXED.OPEN_MS);
  const kpar = lv(2).filter(r => r.S.unit === 's')[0], kkey = kpar && kpar.S.drops.filter(d => !d.rest)[0].key;
  await pick(kpar.parentKey); await sleep(FIXED.STEP_MS); await pg.evaluate(k => window.ReadfeedBlobs.read(k), kkey); await sleep(1500);
  const KC = await pool(), back = await pg.evaluate(() => { const b = document.querySelector('#rf-pool .bb-cback'); return !!(b && b.offsetParent); });
  ok('D9 at the keys box a card takes the whole box with a way back, and marks what lies below the fold', KC.card.open && KC.cardWhole && back && (KC.card.scrollH <= KC.card.clientH + 1 || KC.card.more),
    { card: KC.card.head, whole: KC.cardWhole, back, scrollH: KC.card.scrollH, clientH: KC.card.clientH, more: KC.card.more });
  await pg.evaluate(() => window.ReadfeedBlobs.close()); await sleep(400);

  /* ===== B · a hold reads a drop, a tap takes it ===== */
  /* one opening carries B. open() answers with the sort taken, and only when the pool closes, so the promise is held and not awaited. */
  const abPick = pg.evaluate(() => window.ReadfeedBlobs.open({ box: 'full' })); await sleep(FIXED.OPEN_MS);
  /* the drops are placed in the svg's own coordinates and the svg is stretched to the box, so a drop's place on the glass has to be
     worked back through the viewBox; preserveAspectRatio is none, so x and y scale apart. */
  const at = async key => pg.evaluate(k => {
    const s = window.ReadfeedBlobs.state(), d = s.drops.filter(x => x.key === k)[0];
    const svg = document.querySelector('#rf-pool .bb-svg'), r = svg.getBoundingClientRect(), vb = svg.getAttribute('viewBox').split(/\s+/).map(Number);
    return d ? { x: r.left + d.x / vb[2] * r.width, y: r.top + d.y / vb[3] * r.height, label: d.label, r: d.r } : null;
  }, key);
  await pick('c'); await sleep(FIXED.STEP_MS);
  const B0 = await pool(), fam0 = B0.drops[0].key, spot = await at(fam0);
  await pg.mouse.move(spot.x, spot.y); await pg.mouse.down(); await sleep(cfg.hold.MS + 320);
  const HD = await pool();
  ok('B1 a hold of ' + cfg.hold.MS + ' ms reads the drop before it is taken', HD.card.open && HD.card.head === spot.label && !!HD.card.say && HD.crumb.length === 1,
    { head: HD.card.head, say: (HD.card.say || '').slice(0, 90), crumb: HD.crumb });
  await pg.mouse.up(); await sleep(400);
  const HU = await pool();
  ok('B2 the lift after a hold does nothing: the card stays and the pool has not gone in',
    HU.card.open && HU.crumb.length === 1 && String(HU.card.key).indexOf(fam0) >= 0, { crumb: HU.crumb, card: HU.card.key });
  await pg.evaluate(() => window.ReadfeedBlobs.shut()); await sleep(500);
  const spot2 = await at(fam0);
  await pg.mouse.move(spot2.x, spot2.y); await pg.mouse.down(); await sleep(80); await pg.mouse.up(); await sleep(700);
  const TP = await pool();
  ok('B3 a tap still goes in', TP.open && TP.crumb.length === 2 && TP.crumb[1] === spot.label && !TP.card.open, TP.crumb);
  /* and a tap on a drop with nothing under it still chooses: the pool closes and hands that kind back */
  const leafD = TP.drops.filter(d => !d.kids && !d.rest)[0] || {}, leaf = leafD.key, leafSpot = leaf ? await at(leaf) : null;
  if (leafSpot) { await pg.mouse.move(leafSpot.x, leafSpot.y); await pg.mouse.down(); await sleep(80); await pg.mouse.up(); }
  const abGot = await abPick;
  ok('B4 a tap on a drop with nothing under it still chooses', !!leaf && abGot && abGot.pick === 'kind' && abGot.code === leaf && !(await pool()).open,
    abGot && { code: abGot.code, label: abGot.label, unit: abGot.unit, n: abGot.n });
  /* D7 · the pick carries the number the reader saw (m, the drop's measure) beside the kind's own (n), and the one sentence that says both */
  const kindRow = L.rows[leaf] || {};
  ok('D7 a kind pick carries m, the number on its drop, and n, its own count, and a sentence that says both', abGot && abGot.m === leafD.m && abGot.n === kindRow.n &&
    typeof abGot.count === 'string' && abGot.count.indexOf(N(abGot.n) + ' in the library') === 0 && (abGot.m === abGot.n || abGot.count.indexOf(N(abGot.m) + ' of them') > 0),
    abGot && { m: abGot.m, drop: leafD.m, n: abGot.n, layer: kindRow.n, count: abGot.count });

  /* ===== C · a size pick and a family pick, in the shape the callers read ===== */
  /* what a caller does with a pick is its own file's ground; what this suite can see is the shape the pool hands over. The keys read
     r.pick, r.unit, r.code, r.label, r.what and r.wide; the mini reader reads the same and runs r.rule. A field missing here is a pick
     nobody can honour. That a size pick is really honoured is checked at C4, through the keys' own switch. */
  const shapeOf = r => r && { pick: r.pick, code: r.code, unit: r.unit, label: r.label, fam: r.fam, n: r.n, m: r.m, count: r.count, what: r.what, wide: r.wide, say: !!r.say, rule: !!r.rule };
  const sizePick = pg.evaluate(() => window.ReadfeedBlobs.open({ box: 'full' })); await sleep(FIXED.OPEN_MS);
  await pick('s'); await sleep(FIXED.STEP_MS);
  await pg.click('#rf-pool .bb-use'); const SP = await sizePick;
  ok('C1 a size may be taken, and comes back as a size', SP && SP.pick === 'unit' && SP.unit === 's' && SP.code === 'SF' && !!SP.label && SP.n === L.unit.s && SP.m === L.unit.s && !SP.fam, shapeOf(SP));
  const famPick = pg.evaluate(() => window.ReadfeedBlobs.open({ box: 'full' })); await sleep(FIXED.OPEN_MS);
  await pick('s'); await sleep(FIXED.STEP_MS); await pick('SF.d'); await sleep(FIXED.STEP_MS);
  await pg.click('#rf-pool .bb-use'); const FP = await famPick;
  ok('C2 a family may be taken, and comes back in the shape the callers read', FP && FP.pick === 'fam' && FP.code === 'SF.d' && FP.fam === 'SF.d' &&
    FP.unit === 's' && !!FP.label && FP.n === L.fam['SF.d'] && FP.m === L.fam['SF.d'] && typeof FP.what === 'string' && !!FP.say, shapeOf(FP));
  /* the pool's own r-list, in the block comment above it, names level, wide and rule as well. A family pick carries none of them.
     Neither caller breaks on that — the keys read wide as false and ask the kinds layer by code, and the mini reader narrows the books
     by the family's own form — so it is a gap in what the pool says about itself, not a wrong number. It is printed, not failed. */
  console.log('      NOTE a family pick leaves out ' + ['level', 'wide', 'rule'].filter(k => FP && FP[k] === undefined).join(', ') +
    ', which the pool\'s own r-list names. Both callers go on without them.');
  const restPick = pg.evaluate(() => window.ReadfeedBlobs.open({ box: 'full' })); await sleep(FIXED.OPEN_MS);
  await pick('c'); await sleep(FIXED.STEP_MS); await pick('CL.M'); await sleep(FIXED.STEP_MS); await pick('CL.M.1'); await sleep(FIXED.STEP_MS);
  const RS = await pool(), restKey = (RS.drops.filter(d => d.rest)[0] || {}).key;
  await pg.evaluate(k => window.ReadfeedBlobs.pick(k), restKey); const RP = await restPick;
  /* D7 again, on a kind whose own count is larger than its drop: the clause kind with no kinds within it that holds the most pieces
     chiefly while a piece of it can be chiefly another kind. The two callers below are walked to the same kind. */
  const BOTH = (() => { let best = null; portraitFull.filter(r => r.S.unit === 'c').forEach(r => r.S.drops.forEach(d => {
    const n = (L.rows[d.key] || {}).n; if (!d.kids && !d.rest && n > d.m && (!best || d.m > best.m)) best = { key: d.key, m: d.m, n, path: r.S.path.concat(d.key) }; })); return best; })();
  const bothPick = pg.evaluate(() => window.ReadfeedBlobs.open({ box: 'full' })); await sleep(FIXED.OPEN_MS);
  for (const k of BOTH.path) { await pick(k); await sleep(300); }
  const BP = await bothPick;
  ok('D7 where a kind holds more than its drop, the pick carries both, and the sentence says both: ' + BOTH.key + ' ' + N(BOTH.m) + ' of ' + N(BOTH.n),
    BP && BP.code === BOTH.key && BP.m === BOTH.m && BP.n === BOTH.n && BP.count.indexOf(N(BOTH.n) + ' in the library') === 0 && BP.count.indexOf(N(BOTH.m) + ' of them') > 0,
    BP && { code: BP.code, m: BP.m, n: BP.n, count: BP.count });
  ok('C3 the rest of a kind may be taken, and carries a rule a feed can run', RP && RP.pick === 'kind' && RP.rest === true && RP.code === 'CL.M.1~rest' &&
    RP.rule === L.restRule('CL.M.1') && RP.m === L.expect('CL.M.1~rest') && RP.n === RP.m, Object.assign(shapeOf(RP), { rule: RP && RP.rule, want: L.restRule('CL.M.1') }));

  /* ===== the original walk: size › family › kind › subkind, and the deepest is the choice ===== */
  const got = pg.evaluate(() => window.ReadfeedBlobs.open({ box: 'full' }));
  await sleep(FIXED.OPEN_MS); const P0 = await pool();
  ok('1 the pool opens on the four sizes of the library', P0.open && P0.drops.length === 4 && P0.drops.map(d => d.key).sort().join('') === 'cpsw', P0.drops.map(d => [d.label, d.m]));
  ok('1b every drop has a share of the screen to stand in', P0.drops.every(d => d.m > 0 && d.r > 8), P0.drops.map(d => [d.key, d.r]));
  await pick('c'); await sleep(FIXED.STEP_MS); const P1 = await pool();
  ok('2 a tap on a size opens its families', P1.open && P1.crumb.join(' › ') === 'Clauses' && P1.drops.length > 2 && /^CL\./.test(P1.drops[0].key), P1.drops.slice(0, 4).map(d => d.label));
  await pick(P1.drops[0].key); await sleep(FIXED.STEP_MS); const P2 = await pool();
  ok('2b a tap on a family opens its kinds', P2.open && P2.crumb.length === 2 && /^CL\.[A-Z]\.\d+$/.test(P2.drops[0].key), P2.drops.slice(0, 4).map(d => d.label));
  await pg.evaluate(() => window.ReadfeedBlobs.back()); await sleep(500);
  ok('2c ‹ goes back up', (await pool()).crumb.length === 1);
  await pick(P1.drops[0].key); await sleep(FIXED.STEP_MS);
  let now = await pool(), deep = 0;
  while (now.open && deep < 4) { await pick(now.drops[0].key); await sleep(FIXED.STEP_MS); now = await pool(); deep++; }
  const got1 = await got;
  ok('3 a drop with nothing under it is the choice, and carries m and n', !now.open && got1 && /^CL\./.test(got1.code) && got1.unit === 'c' && got1.label &&
    got1.m === L.expect(got1.code) && got1.n === (L.rows[got1.code] || {}).n, got1 && { code: got1.code, label: got1.label, unit: got1.unit, n: got1.n, m: got1.m });

  /* 4 · the mini reader: ◉ opens the same pool, and the sort picked is walked through the book */
  const u = await pg.evaluate(async () => { const r = await window.ReadfeedWeaverUnits({ kind: 's', limit: 1, order: 'book' }); const it = (r.items || [])[0]; return it && { key: it.key, title: it.title, author: it.author, a: it.a }; });
  await pg.evaluate(() => window.ReadfeedWeaver.open({ dock: 620, mode: 'words', history: false })); await sleep(6000);
  let F = null; for (const f of pg.frames()) if (f !== pg.mainFrame() && await f.evaluate(() => !!window.WeaverDock).catch(() => false)) F = f;
  const kk = await F.evaluate(() => { const k = document.querySelector('.wd-row .wd-key[data-code]'); return k && { row: k.closest('.wd-row').dataset.row, code: k.dataset.code }; });
  await F.evaluate(k => window.WeaverDock.feedOpen(k.row, k.code), kk); await sleep(7000);
  await F.evaluate(x => window.WeaverDock.readOpen(x), u); await sleep(7000);
  ok('4 the mini reader carries the ◉ that opens the pool', await F.evaluate(() => !!document.querySelector('.wf-rk')));
  /* the Weaver says what was picked in a toast; it is listened to from here on, so the both-numbers sentence can be read (D7) */
  await F.evaluate(() => { const G = window.__weaverGlyphs; window.__toasts = []; if (G && G.toast && !G.__heard) { const o = G.toast; G.toast = function (t) { window.__toasts.push(String(t)); return o.apply(G, arguments); }; G.__heard = 1; } });
  await F.evaluate(() => document.querySelector('.wf-rk').click()); await sleep(2500);
  const P4 = await pool();
  ok('4b the ◉ opens the one pool, over Readfeed itself', P4.open);
  /* the ◉ hands the pool what the reader already knows, so it opens at the size the rows are standing in — here words, since the reader
     was opened in words mode. To reach a clause kind the walk has to come back up to the sizes first. */
  ok('4c it opens at the size the reader is standing in, not at the sizes', P4.crumb.length === 1 && ['Words', 'Phrases', 'Clauses', 'Sentences'].indexOf(P4.crumb[0]) >= 0, P4.crumb);
  while ((await pool()).level > 0) { await pg.evaluate(() => window.ReadfeedBlobs.back()); await sleep(400); }
  for (const k of BOTH.path) { await pick(k); await sleep(900); } now = await pool();
  while (now.open) { await pick(now.drops[0].key); await sleep(900); now = await pool(); }
  await sleep(9000);
  const K1 = await F.evaluate(() => window.WeaverDock.kindsState());
  ok('5 the sort picked is found in the book in hand', !!K1 && !K1.busy && K1.unit === 'c' && K1.n > 0 && K1.k === 0 && K1.marks > 0, K1);
  const saidBoth = (said, code) => { const r = L.rows[code] || {}, m = L.expect(code), n = r.n;
    return said.some(t => t.indexOf(N(n) + ' in the library') >= 0 && (m === n || t.indexOf(N(m) + ' of them') >= 0)); };
  const toasts = await F.evaluate(() => (window.__toasts || []).slice());
  ok('D7b the mini reader prints the kind picked with both its numbers', saidBoth(toasts, K1.code), { code: K1.code, chief: L.expect(K1.code), n: (L.rows[K1.code] || {}).n, toasts });
  const H1 = await F.evaluate(() => Array.prototype.map.call(document.querySelectorAll('.wf-rh .wf-chip'), b => b.textContent).join(' | '));
  ok('5b the head carries ‹ the kind k/n › and ✕', / ‹ /.test(' ' + H1 + ' ') && H1.indexOf(K1.label + ' 1 / ' + K1.n) >= 0, H1);
  const lit1 = await F.evaluate(() => { const r = document.querySelector('.wf-rl'); return r ? r.textContent.replace(/\s+/g, ' ').trim().slice(0, 60) : ''; });
  await F.evaluate(() => window.WeaverDock.kindsGo(1)); await sleep(7000);
  const K2 = await F.evaluate(() => window.WeaverDock.kindsState());
  const lit2 = await F.evaluate(() => { const r = document.querySelector('.wf-rl'); return r ? r.textContent.replace(/\s+/g, ' ').trim().slice(0, 60) : ''; });
  ok('6 › steps to the next piece of that kind, the book following', K2 && K2.k === 1 && lit2 && lit2 !== lit1, { a: lit1, b: lit2 });
  await F.evaluate(() => window.WeaverDock.kindsClear()); await sleep(900);
  ok('7 ✕ lets the kind go and the ◉ comes back', (await F.evaluate(() => window.WeaverDock.kindsState())) === null && (await F.evaluate(() => !!document.querySelector('.wf-rk'))));
  await pg.screenshot({ path: path.join(OUT, 'pool-reader.png') });
  /* C5 · a family pick, honoured by the other caller: the ◉ again, back up to the sizes, Statements taken whole, and the book answers
     with its statements. The pool offers a family as a choice at every level, so a caller that could not honour one would be a lie. */
  await F.evaluate(() => document.querySelector('.wf-rk').click()); await sleep(2500);
  while ((await pool()).level > 0) { await pg.evaluate(() => window.ReadfeedBlobs.back()); await sleep(400); }
  await pick('s'); await sleep(FIXED.STEP_MS); await pick('SF.d'); await sleep(FIXED.STEP_MS);
  const PF = await pool();
  await pg.click('#rf-pool .bb-use'); await sleep(11000);
  const K3 = await F.evaluate(() => window.WeaverDock.kindsState());
  ok('C5 a family taken whole is honoured by the mini reader', PF.crumb.join(' › ') === 'Sentences › Statements' && !!K3 && !K3.busy && K3.unit === 's' && K3.n > 0, K3);
  await F.evaluate(() => window.WeaverDock.kindsClear()); await sleep(900);
  await pg.evaluate(() => window.ReadfeedWeaver.close()); await sleep(1500);

  /* 9 · the keys' unit switch: the same pool, a keyboard high, and the line held to the sort picked */
  await pg.evaluate(() => window.__lexicon.wrOpen([])); let lf = null;
  for (let i = 0; i < 120; i++) { const fe = await pg.$('#write iframe'); lf = fe ? await fe.contentFrame() : null; if (lf && await lf.evaluate(() => !!(window.LeerianaKeys && document.getElementById('note-content'))).catch(() => false)) break; await sleep(200); }
  await sleep(2500);
  await lf.evaluate(() => { const K = window.LeerianaKeys; K.setMode('keys', true); K.sug.set('clause'); const n = document.getElementById('note-content'); n.focus(); document.execCommand('insertText', false, 'The creature was '); });
  await sleep(7000);
  const A0 = await lf.evaluate(() => { const x = window.LeerianaKeys.sug.state(); return { unit: x.unit, kind: x.kind, n: x.n, first: (x.items[0] || {}).text || '' }; });
  ok('9 the line stands at a size, held to no sort', A0.unit === 'clause' && !A0.kind && A0.n > 0, A0);
  const fo = await pg.evaluate(() => { const r = document.querySelector('#write iframe').getBoundingClientRect(); return { x: r.left, y: r.top }; });
  const cb = await lf.evaluate(() => { const c = document.getElementById('lk-sunit'), r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, label: c.textContent }; });
  const tapSwitch = async () => { await pg.mouse.click(fo.x + cb.x, fo.y + cb.y); await sleep(2500); };
  await tapSwitch();
  const PK = await pool();
  ok('9b a tap on the switch opens the same pool, at the line’s own size', PK.open && PK.crumb.join('') === 'Clauses', PK.crumb);
  const kh = await pg.evaluate(() => { const e = document.querySelector('#rf-pool .bb-box'); return e ? Math.round(e.getBoundingClientRect().height) : 0; });
  ok('9c it stands about a keyboard high, not the whole screen', kh > 200 && kh < Math.round(FIXED.VIEW.p.height * 0.5), { h: kh, share: cfg.box.keys });
  await pg.screenshot({ path: path.join(OUT, 'pool-keys.png') });
  /* what the keys say after a pick is a toast that comes and goes: it is read every 100 ms from here until the line is held (D7) */
  await lf.evaluate(() => { window.__said = []; let was = ''; clearInterval(window.__sayT); window.__sayT = setInterval(() => { const t = document.getElementById('lk-toast'), x = t ? t.textContent : ''; if (x && x !== was) window.__said.push(x); was = x; }, 100); });
  for (const k of BOTH.path.slice(1)) { await pick(k); await sleep(900); }   /* the pool opened at Clauses; down to a kind whose own count is larger than its drop */
  now = await pool(); while (now.open) { await pick(now.drops[0].key); await sleep(900); now = await pool(); }
  await sleep(11000);
  const A1 = await lf.evaluate(() => { const x = window.LeerianaKeys.sug.state(); return { unit: x.unit, kind: x.kind, name: x.kindName, note: x.note, n: x.n, first: (x.items[0] || {}).text || '' }; });
  ok('10 the line is held to the sort picked, and the books answer with it', A1.unit === 'clause' && /^CL\./.test(A1.kind) && A1.n > 0 && A1.first !== A0.first, A1);
  const said = await lf.evaluate(() => (window.__said || []).slice());
  ok('D7c the keys print the kind picked with both its numbers', !!A1.kind && saidBoth(said, A1.kind), { code: A1.kind, chief: L.expect(A1.kind), n: (L.rows[A1.kind] || {}).n, said: said.slice(-3) });
  ok('10b the switch names the sort it is held to', (await lf.evaluate(() => document.getElementById('lk-sunit').textContent)).indexOf(A1.name) === 0, await lf.evaluate(() => document.getElementById('lk-sunit').textContent));
  await lf.evaluate(() => window.LeerianaKeys.sug.set(null)); await sleep(6000);
  const A2 = await lf.evaluate(() => { const x = window.LeerianaKeys.sug.state(); return { unit: x.unit, kind: x.kind }; });
  ok('10c walked on by hand, the sort is let go', A2.unit === 'sentence' && !A2.kind, A2);

  /* C4 · a size pick, honoured by a real caller: the switch, the pool back to the sizes, Phrases taken whole, and the line moves to it */
  await tapSwitch();
  await pg.evaluate(() => window.ReadfeedBlobs.back()); await sleep(600);
  await pick('p'); await sleep(FIXED.STEP_MS);
  const PU = await pool();
  await pg.click('#rf-pool .bb-use'); await sleep(9000);
  const A3 = await lf.evaluate(() => { const x = window.LeerianaKeys.sug.state(); return { unit: x.unit, kind: x.kind, n: x.n }; });
  ok('C4 a size taken whole is honoured: the line moves to that size, held to no sort', PU.crumb.join('') === 'Phrases' && A3.unit === 'phrase' && !A3.kind && A3.n > 0, A3);

  ok('11 no errors across the whole walk', errs.filter(keep).length === 0, errs.filter(keep).slice(0, 6));
  await b0.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
