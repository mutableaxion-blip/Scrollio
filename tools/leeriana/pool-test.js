// round 225: the blob pool as a menu of the library's own sorts (ReadfeedBlobs, one pool for every place that asks for it),
// the Weaver mini reader's ◉, which opens it at the size the rows stand in and walks the sort picked through the book in hand (Weaver 0.53),
// and the keys' unit switch, which opens the same pool a keyboard high and holds the suggestion line to the sort picked (v0.519).
//
// What the A checks pin, and why they are here: a drop's size is its share of what is open above it, and the pool normalises its drops
// to fill the box, so a radius can only be honest if the drops on a screen add up to the number in the header. So the suite walks every
// screen the pool can reach — the four sizes, every family, every kind that has kinds within it — and adds the drops up on each one
// against the header, against the drop that was tapped to reach it, and against the library's own layer on disk. A drop that claimed
// 7.0M inside a parent of 6.2M would make the whole picture a lie, and nothing short of the whole walk would catch it.
//   node tools/leeriana/pool-test.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..', '..'), ASSETS = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets'), ORIGIN = 'https://scrollio.test', OUT = process.env.OUT || require('os').tmpdir();

/* ---------- the only numbers written down in this file, and where each came from ---------- */
/* Every count the suite tests against is read: the library's own figures come out of the kinds layer's head and rows
   (android/app/src/main/assets/works/library-kinds.units.gzt, the same bytes the page is served), and the pool's own knobs
   out of window.ReadfeedBlobs.cfg. These are the test's own, and none of them is a measurement of the library. */
const FIXED = {
  VIEW: { width: 412, height: 900 },  /* a phone's glass, as the other suites in this folder use */
  BIG_REST: 1e6,                      /* a threshold the suite sets, not a figure it measured: at least one kind screen must leave over a
                                         million pieces to its rest drop, so the rest is proved on a real remainder and not on a rounding */
  OPEN_MS: 2500, STEP_MS: 700         /* how long to wait after an open and after a pick; the pool paints synchronously, so this is slack */
};

const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.gz': 'application/gzip', '.gzt': 'application/gzip', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp' };
function serve(url) { const p = decodeURIComponent(new URL(url).pathname), file = p === '/index.html' ? path.join(ROOT, 'index.html') : path.join(ASSETS, p); let body = null, type = TYPES[path.extname(p)] || 'application/octet-stream';
  if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file); else if (p.endsWith('.gz') && fs.existsSync(file + 't')) body = fs.readFileSync(file + 't');
  else if (p.endsWith('.meta.json') && fs.existsSync(file.replace(/\.meta\.json$/, '.meta.gzt'))) { body = zlib.gunzipSync(fs.readFileSync(file.replace(/\.meta\.json$/, '.meta.gzt'))); type = 'application/json'; }
  return body === null ? { status: 404, body: 'not here' } : { status: 200, contentType: type, body }; }
let fails = 0; const ok = (n, c, m) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (m !== undefined ? '  ' + JSON.stringify(m).slice(0, 400) : '')); };
const sleep = ms => new Promise(z => setTimeout(z, ms));
const N = n => (+n || 0).toLocaleString('en-US');

/* ---------- the library's own counts, read from the asset the page is served ---------- */
/* the layer is one gzip: line 0 the head (units, books, systems, kinds), then "code \t JSON" per kind. A kind's measure is the pieces it
   holds chiefly — chiefUses for a word kind, since a word is counted in uses and not in spellings — and that is what a drop is drawn by. */
function layer() {
  const t = zlib.gunzipSync(fs.readFileSync(path.join(ASSETS, 'works', 'library-kinds.units.gzt'))).toString('utf8');
  const lines = t.split('\n'), head = JSON.parse(lines[0]), rows = {};
  for (let i = 1; i < lines.length; i++) { const ln = lines[i]; if (!ln) continue; const j = ln.indexOf('\t'); if (j < 0) continue; rows[ln.slice(0, j)] = JSON.parse(ln.slice(j + 1)); }
  const K = head.kinds, mz = {}, fam = {}, unit = {}, kids = {};
  Object.keys(K).forEach(c => { const k = K[c], r = rows[c] || {};
    mz[c] = k.unit === 'w' ? (r.chiefUses != null ? r.chiefUses : (r.uses || 0)) : (r.chief != null ? r.chief : (r.n || 0));
    if (k.up) (kids[k.up] = kids[k.up] || []).push(c); });
  head.systems.forEach(sy => { unit[sy.unit] = sy.unit === 'w' ? head.units.wUses : head.units[sy.unit];
    (sy.families || []).forEach(f => { fam[f.code] = sy.unit === 'w' ? f.uses : f.n; }); });
  const own = k => mz[k] != null ? mz[k] : (fam[k] != null ? fam[k] : (unit[k] != null ? unit[k] : null));
  const drawn = p => (kids[p] || []).filter(c => K[c].rule && own(c) > 0);     /* only a child with a rule can be gone into, and only one the library holds is drawn */
  /* the pool's own idea of what is reachable: a kind is a screen if it is drawn itself and has at least one child with a rule */
  const parents = Object.keys(K).filter(c => K[c].level === 2 && own(c) > 0 && (kids[c] || []).some(x => K[x].rule));
  const expect = key => {                                                      /* what the layer says a drop of this key must measure */
    const r = /^(.+)~rest$/.exec(key);
    if (r) { const p = r[1]; return own(p) - drawn(p).reduce((t, c) => t + own(c), 0); }
    return own(key);
  };
  return { head, rows, K, mz, fam, unit, kids, own, drawn, parents, expect };
}
/* the catalog's own tallies, for the one cross-check this suite only reports: f is the sentence form tally, p the phrase type tally */
function catalog() {
  const t = zlib.gunzipSync(fs.readFileSync(path.join(ASSETS, 'works', 'library-catalog.units.gzt'))).toString('utf8');
  const nl = t.indexOf('\n'), head = JSON.parse(nl < 0 ? t : t.slice(0, nl)), f = {}, p = {};   /* the catalog is one head and no rows, so there may be no newline at all */
  Object.keys(head.books || {}).forEach(k => { const b = head.books[k];
    Object.keys(b.f || {}).forEach(a => { f[a] = (f[a] || 0) + b.f[a]; });
    Object.keys(b.p || {}).forEach(a => { p[a] = (p[a] || 0) + b.p[a]; }); });
  return { books: Object.keys(head.books || {}).length, f: f, p: p };
}

(async () => {
  const L = layer(), C = catalog();
  console.log('the kinds layer on disk: round ' + L.head.round + ', weaver ' + L.head.weaver + ', ' + N(L.head.books) + ' books, ' +
    N(L.head.units.wUses) + ' word uses · ' + N(L.head.units.p) + ' phrases · ' + N(L.head.units.c) + ' clauses · ' + N(L.head.units.s) + ' sentences');

  const b0 = await chromium.launch(), ctx = await b0.newContext({ viewport: FIXED.VIEW, deviceScaleFactor: 1, hasTouch: true }), pg = await ctx.newPage();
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
  const shut = () => pg.evaluate(() => window.ReadfeedBlobs.close());
  const cfg = await pg.evaluate(() => { const B = window.ReadfeedBlobs.cfg; return { hold: B.HOLD, box: B.BOX, fps: B.FPS }; });

  /* ===== A · the sums, over every screen the pool can reach ===== */
  /* one opening carries A and B. open() answers with the sort taken, and only when the pool closes, so the promise is held and not awaited. */
  const abPick = pg.evaluate(() => window.ReadfeedBlobs.open({ box: 'full' })); await sleep(FIXED.OPEN_MS);
  const R0 = await pool();

  /* A1 · the root is one unit: four drops, each printing a number, strictly decreasing, and each one the layer's own total.
     (the check this replaces asserted that Phrases stood bigger than Words. It was true only while a word kind was counted in
     spellings and the other three in pieces — the pool sized Words by vocabulary and everything else by pieces, so the two drops
     were not comparable at all. Words are now counted in uses, and uses are the most numerous thing in the library.) */
  const want = ['w', 'p', 'c', 's'].map(u => ({ u: u, m: L.unit[u] }));
  const rootM = R0.drops.map(d => d.m), rootKeys = R0.drops.map(d => d.key);
  ok('A1 the root stands on the four sizes, in one unit, each the layer\'s own total',
    R0.open && R0.drops.length === 4 && rootKeys.join(',') === 'w,p,c,s' && want.every((x, i) => rootM[i] === x.m) && R0.measure === 'pieces',
    'the pool says ' + R0.drops.map(d => d.key + ' ' + N(d.m)).join(' · ') + ', the layer says ' + want.map(x => x.u + ' ' + N(x.m)).join(' · '));
  ok('A1b each root drop prints its number, and the numbers fall away', R0.drops.every(d => d.num) && rootM.every((m, i) => i === 0 || m < rootM[i - 1]),
    R0.drops.map(d => d.label + ' ' + d.num));
  /* the radii fall the same way. Clauses and Sentences are within 7% of each other, so the curve and the clamps may draw them within a
     pixel of each other; what the check forbids is a drop below standing bigger than one above. */
  const rootR = R0.drops.map(d => d.r);
  ok('A1c the drops are drawn in the same order as their numbers', rootR.every((r, i) => i === 0 || r <= rootR[i - 1]) && rootR[0] > rootR[3],
    R0.drops.map(d => d.key + ' r' + d.r));
  ok('A1d the root header counts books, not pieces',
    /books/.test(R0.head) && +String(R0.head).replace(/[^0-9]/g, '') === L.head.books && R0.total === 0, { head: R0.head, layer: L.head.books });

  /* the walk itself: in one go, so a pick is a pick and the pool is never reopened mid-way */
  const W = await pg.evaluate(() => {
    const B = window.ReadfeedBlobs, rec = [];
    function snap(parentM, parentKey) {
      const s = B.state(); if (!s.open) return null;
      const n = document.querySelector('#rf-pool .bb-n');
      return { crumb: s.crumb.join(' › ') || '(the four sizes)', level: s.level, unit: s.unit, measure: s.measure,
        total: s.total, sum: s.sum, head: s.head, headWhole: (n && n.title) || '', noneLine: s.noneLine, parentM: parentM, parentKey: parentKey,
        none: s.none.map(d => ({ key: d.key, label: d.label, n: d.n, rule: d.rule, why: d.why })),
        drops: s.drops.map(d => ({ key: d.key, label: d.label, m: d.m, n: d.n, r: d.r, kids: d.kids, rest: d.rest, num: d.num })) };
    }
    const root = snap(null, ''); if (!root) return { rec: rec, lost: 'the pool was not open' };
    rec.push(root);
    for (const u of root.drops.slice()) {
      B.pick(u.key); const sz = snap(u.m, u.key); if (!sz) return { rec: rec, lost: u.key }; rec.push(sz);
      for (const f of sz.drops.slice()) {
        if (!f.kids) continue;                                       /* a family with no kind that has a rule is the choice itself */
        B.pick(f.key); const fa = snap(f.m, f.key); if (!fa) return { rec: rec, lost: f.key }; rec.push(fa);
        for (const k of fa.drops.slice()) {
          if (!k.kids || k.rest) continue;                           /* a drop with nothing under it is the choice, and taking it closes the pool */
          B.pick(k.key); const ki = snap(k.m, k.key); if (!ki) return { rec: rec, lost: k.key }; rec.push(ki);
          B.back();
        }
        B.back();
      }
      B.back();
    }
    return { rec: rec, lost: null };
  });
  const rec = W.rec, lv = n => rec.filter(s => s.level === n);
  ok('A2 the walk is whole: it went down and came back up without the pool letting go', !W.lost, W.lost ? 'the pool closed under ' + W.lost : 'visited ' + rec.length + ' screens');

  /* A3 · the drops add up, on every screen: to the header, to the drop that was tapped to reach it, and to the layer on disk */
  const sumBad = [], parBad = [], headBad = [], overBad = [], zeroBad = [], numBad = [], quietBad = [], layerBad = [];
  rec.forEach(s => {
    if (s.level > 0) {
      if (s.sum !== s.total) sumBad.push(s.crumb + ': its drops add up to ' + N(s.sum) + ', its header says ' + N(s.total) + ' (short by ' + N(s.total - s.sum) + ')');
      if (s.parentM != null && s.total !== s.parentM) parBad.push(s.crumb + ': its header says ' + N(s.total) + ', the drop tapped to reach it held ' + N(s.parentM));
      const whole = +String(s.headWhole).replace(/[^0-9]/g, '');
      if (whole !== s.total) headBad.push(s.crumb + ': the header is written ' + s.head + ' and reads ' + N(whole) + ' in full, over a total of ' + N(s.total));
    }
    s.drops.forEach(d => {
      if (!(d.m > 0)) zeroBad.push(s.crumb + ' › ' + d.label + ': drawn with a measure of ' + d.m);
      if (!String(d.num || '')) numBad.push(s.crumb + ' › ' + d.label + ': drawn with no number on it');
      if (s.level > 0 && d.m > s.total) overBad.push(s.crumb + ' › ' + d.label + ': claims ' + N(d.m) + ' inside a parent of ' + N(s.total));
      const e = L.expect(d.key);
      if (e == null || e !== d.m) layerBad.push(s.crumb + ' › ' + d.key + ': the pool draws ' + N(d.m) + ', the layer holds ' + (e == null ? 'no such kind' : N(e)));
    });
    if (s.none.length) {
      if (!s.noneLine) quietBad.push(s.crumb + ': ' + s.none.length + ' kinds left the pool and no line names them');
      else if (!s.none.some(x => s.noneLine.indexOf(x.label) >= 0)) quietBad.push(s.crumb + ': the quiet line names none of the ' + s.none.length + ' kinds it left out — ' + s.noneLine.slice(0, 120));
    }
  });
  ok('A3 the drops add up to the header, on every screen walked', sumBad.length === 0, sumBad.slice(0, 4));
  ok('A3b the header is the measure of the drop that was tapped to reach it', parBad.length === 0, parBad.slice(0, 4));
  ok('A3c the header prints the number it claims', headBad.length === 0, headBad.slice(0, 4));
  ok('A3d nothing claims more than its parent holds', overBad.length === 0, overBad.slice(0, 4));
  ok('A3e every drop is the library\'s own count, as the layer on disk has it', layerBad.length === 0, layerBad.slice(0, 4));

  /* A4 · the four sizes and all the families, and nothing missing from either */
  const fams = Object.keys(L.fam).sort(), gotFams = lv(2).map(s => s.parentKey).sort();
  ok('A4 all four sizes opened, and every one of the ' + fams.length + ' families', lv(1).length === 4 && gotFams.join(',') === fams.join(','),
    { sizes: lv(1).map(s => s.crumb), families: gotFams.length, missing: fams.filter(c => gotFams.indexOf(c) < 0) });

  /* A5 · a child screen covers its parent: every kind that has kinds within it, with the rest drop standing for what no child takes */
  const pars = L.parents.slice().sort(), gotPars = lv(3).map(s => s.parentKey).sort();
  const rests = lv(3).map(s => ({ at: s.crumb, key: s.parentKey, rest: (s.drops.filter(d => d.rest)[0] || {}).m || 0, total: s.total })).sort((a, b) => b.rest - a.rest);
  const big = rests[0] || { rest: 0, at: 'nowhere', total: 0 };
  ok('A5 every kind that has kinds within it was opened: ' + gotPars.length + ' of them', gotPars.join(',') === pars.join(','),
    { walked: gotPars.length, layerSays: pars.length, missing: pars.filter(c => gotPars.indexOf(c) < 0), extra: gotPars.filter(c => pars.indexOf(c) < 0) });
  ok('A5b the children and the rest add up to the parent on all ' + lv(3).length + ' of them', lv(3).every(s => s.sum === s.total),
    lv(3).filter(s => s.sum !== s.total).slice(0, 4).map(s => s.crumb + ' ' + N(s.sum) + ' of ' + N(s.total)));
  ok('A5c one of them leaves a real remainder, and the rest drop carries it', big.rest >= FIXED.BIG_REST,
    'the largest remainder walked: ' + big.at + ' leaves ' + N(big.rest) + ' of ' + N(big.total) + ' to the rest; ' + rests.filter(r => r.rest > 0).length + ' screens have a rest at all');

  /* A6 · no empty drop, and what left the pool is named under it */
  ok('A6 no drop is drawn with nothing in it', zeroBad.length === 0, zeroBad.slice(0, 4));
  ok('A6b every drop prints its count', numBad.length === 0, numBad.slice(0, 4));
  const quiet = rec.filter(s => s.none.length);
  ok('A6c where kinds left the pool, the quiet line names them: ' + quiet.length + ' screens', quietBad.length === 0, quietBad.slice(0, 4));

  console.log('      screens walked: ' + rec.length + ' — the root of four sizes, ' + lv(1).length + ' size screens, ' + lv(2).length +
    ' family screens, ' + lv(3).length + ' kind screens; ' + rec.reduce((t, s) => t + s.drops.length, 0) + ' drops read, ' +
    rec.reduce((t, s) => t + s.none.length, 0) + ' kinds left out and named');
  /* one cross-check this suite reports and does not judge: the family totals against the catalog's own tallies. The sentence forms and
     the layer's sentence families add up to the same library, and three of the six differ by a handful. Whoever owns the family totals
     should look at those; this file only prints what it measured. */
  const formFams = [['SF.d', 'd'], ['SF.q', 'q'], ['SF.i', 'i'], ['SF.e', 'e'], ['SF.f', 'f'], ['SF.h', 'h']];
  console.log('      NOTE the catalog, over ' + C.books + ' books: its sentence forms add up to ' + N(Object.keys(C.f).reduce((t, k) => t + C.f[k], 0)) +
    ' and the layer\'s sentence families to ' + N(formFams.reduce((t, x) => t + L.fam[x[0]], 0)) + '; family by family they differ by ' +
    formFams.map(x => x[0] + ' ' + (L.fam[x[0]] - (C.f[x[1]] || 0))).join(', ') + '.');
  console.log('      NOTE the phrase types: the catalog ' + N(Object.keys(C.p).reduce((t, k) => t + C.p[k], 0)) + ', the layer ' + N(L.unit.p) +
    ', a difference of ' + (L.unit.p - Object.keys(C.p).reduce((t, k) => t + C.p[k], 0)) + '.');

  /* ===== B · a hold reads a drop, a tap takes it ===== */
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
  const leaf = (TP.drops.filter(d => !d.kids && !d.rest)[0] || {}).key, leafSpot = leaf ? await at(leaf) : null;
  if (leafSpot) { await pg.mouse.move(leafSpot.x, leafSpot.y); await pg.mouse.down(); await sleep(80); await pg.mouse.up(); }
  const abGot = await abPick;
  ok('B4 a tap on a drop with nothing under it still chooses', !!leaf && abGot && abGot.pick === 'kind' && abGot.code === leaf && !(await pool()).open,
    abGot && { code: abGot.code, label: abGot.label, unit: abGot.unit, n: abGot.n });

  /* ===== C · a size pick and a family pick, in the shape the callers read ===== */
  /* what a caller does with a pick is its own file's ground; what this suite can see is the shape the pool hands over. The keys read
     r.pick, r.unit, r.code, r.label, r.what and r.wide; the mini reader reads the same and runs r.rule. A field missing here is a pick
     nobody can honour. That a size pick is really honoured is checked at C4, through the keys' own switch. */
  const shapeOf = r => r && { pick: r.pick, code: r.code, unit: r.unit, label: r.label, fam: r.fam, n: r.n, what: r.what, wide: r.wide, say: !!r.say, rule: !!r.rule };
  const sizePick = pg.evaluate(() => window.ReadfeedBlobs.open({ box: 'full' })); await sleep(FIXED.OPEN_MS);
  await pick('s'); await sleep(FIXED.STEP_MS);
  await pg.click('#rf-pool .bb-use'); const SP = await sizePick;
  ok('C1 a size may be taken, and comes back as a size', SP && SP.pick === 'unit' && SP.unit === 's' && SP.code === 'SF' && !!SP.label && SP.n === L.unit.s && !SP.fam, shapeOf(SP));
  const famPick = pg.evaluate(() => window.ReadfeedBlobs.open({ box: 'full' })); await sleep(FIXED.OPEN_MS);
  await pick('s'); await sleep(FIXED.STEP_MS); await pick('SF.d'); await sleep(FIXED.STEP_MS);
  await pg.click('#rf-pool .bb-use'); const FP = await famPick;
  ok('C2 a family may be taken, and comes back in the shape the callers read', FP && FP.pick === 'fam' && FP.code === 'SF.d' && FP.fam === 'SF.d' &&
    FP.unit === 's' && !!FP.label && FP.n === L.fam['SF.d'] && typeof FP.what === 'string' && !!FP.say, shapeOf(FP));
  /* the pool's own r-list, in the block comment above it, names level, wide and rule as well. A family pick carries none of them.
     Neither caller breaks on that — the keys read wide as false and ask the kinds layer by code, and the mini reader narrows the books
     by the family's own form — so it is a gap in what the pool says about itself, not a wrong number. It is printed, not failed. */
  console.log('      NOTE a family pick leaves out ' + ['level', 'wide', 'rule'].filter(k => FP && FP[k] === undefined).join(', ') +
    ', which the pool\'s own r-list names. Both callers go on without them.');
  const restPick = pg.evaluate(() => window.ReadfeedBlobs.open({ box: 'full' })); await sleep(FIXED.OPEN_MS);
  await pick('c'); await sleep(FIXED.STEP_MS); await pick('CL.M'); await sleep(FIXED.STEP_MS); await pick('CL.M.1'); await sleep(FIXED.STEP_MS);
  const RS = await pool(), restKey = (RS.drops.filter(d => d.rest)[0] || {}).key;
  await pg.evaluate(k => window.ReadfeedBlobs.pick(k), restKey); const RP = await restPick;
  ok('C3 the rest of a kind may be taken, and carries a rule a feed can run', RP && RP.pick === 'kind' && RP.rest === true && RP.code === 'CL.M.1~rest' &&
    /^@CL\.M\.1( && !@CL\.M\.1\.\d+)+$/.test(RP.rule || '') && RP.n === L.expect('CL.M.1~rest'), shapeOf(RP));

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
  ok('3 a drop with nothing under it is the choice', !now.open && got1 && /^CL\./.test(got1.code) && got1.unit === 'c' && got1.label, got1 && { code: got1.code, label: got1.label, unit: got1.unit, n: got1.n });

  /* 4 · the mini reader: ◉ opens the same pool, and the sort picked is walked through the book */
  const u = await pg.evaluate(async () => { const r = await window.ReadfeedWeaverUnits({ kind: 's', limit: 1, order: 'book' }); const it = (r.items || [])[0]; return it && { key: it.key, title: it.title, author: it.author, a: it.a }; });
  await pg.evaluate(() => window.ReadfeedWeaver.open({ dock: 620, mode: 'words', history: false })); await sleep(6000);
  let F = null; for (const f of pg.frames()) if (f !== pg.mainFrame() && await f.evaluate(() => !!window.WeaverDock).catch(() => false)) F = f;
  const kk = await F.evaluate(() => { const k = document.querySelector('.wd-row .wd-key[data-code]'); return k && { row: k.closest('.wd-row').dataset.row, code: k.dataset.code }; });
  await F.evaluate(k => window.WeaverDock.feedOpen(k.row, k.code), kk); await sleep(7000);
  await F.evaluate(x => window.WeaverDock.readOpen(x), u); await sleep(7000);
  ok('4 the mini reader carries the ◉ that opens the pool', await F.evaluate(() => !!document.querySelector('.wf-rk')));
  await F.evaluate(() => document.querySelector('.wf-rk').click()); await sleep(2500);
  const P4 = await pool();
  ok('4b the ◉ opens the one pool, over Readfeed itself', P4.open);
  /* the ◉ hands the pool what the reader already knows, so it opens at the size the rows are standing in — here words, since the reader
     was opened in words mode. To reach a clause kind the walk has to come back up to the sizes first. */
  ok('4c it opens at the size the reader is standing in, not at the sizes', P4.crumb.length === 1 && ['Words', 'Phrases', 'Clauses', 'Sentences'].indexOf(P4.crumb[0]) >= 0, P4.crumb);
  while ((await pool()).level > 0) { await pg.evaluate(() => window.ReadfeedBlobs.back()); await sleep(400); }
  await pick('c'); await sleep(FIXED.STEP_MS); now = await pool();
  while (now.open) { await pick(now.drops[0].key); await sleep(900); now = await pool(); }
  await sleep(9000);
  const K1 = await F.evaluate(() => window.WeaverDock.kindsState());
  ok('5 the sort picked is found in the book in hand', !!K1 && !K1.busy && K1.unit === 'c' && K1.n > 0 && K1.k === 0 && K1.marks > 0, K1);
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
  ok('9c it stands about a keyboard high, not the whole screen', kh > 200 && kh < Math.round(FIXED.VIEW.height * 0.5), { h: kh, share: cfg.box.keys });
  await pg.screenshot({ path: path.join(OUT, 'pool-keys.png') });
  now = await pool(); while (now.open) { await pick(now.drops[0].key); await sleep(900); now = await pool(); }
  await sleep(11000);
  const A1 = await lf.evaluate(() => { const x = window.LeerianaKeys.sug.state(); return { unit: x.unit, kind: x.kind, name: x.kindName, note: x.note, n: x.n, first: (x.items[0] || {}).text || '' }; });
  ok('10 the line is held to the sort picked, and the books answer with it', A1.unit === 'clause' && /^CL\./.test(A1.kind) && A1.n > 0 && A1.first !== A0.first, A1);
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
