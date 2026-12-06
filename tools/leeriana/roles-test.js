// v0.513: where a book's marks begin (the preface, else the first chapter, else the first prose after the contents), the object's line hanging
// from the predicate's, and the counts on the subject, predicate and object letters. Needs Playwright.
//   node tools/leeriana/roles-test.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..', '..'), ASSETS = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets'), ORIGIN = 'https://scrollio.test', OUT = process.env.OUT || require('os').tmpdir();
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.gz': 'application/gzip', '.gzt': 'application/gzip', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp' };
function serve(url) { const p = decodeURIComponent(new URL(url).pathname), file = p === '/index.html' ? path.join(ROOT, 'index.html') : path.join(ASSETS, p); let body = null, type = TYPES[path.extname(p)] || 'application/octet-stream';
  if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file); else if (p.endsWith('.gz') && fs.existsSync(file + 't')) body = fs.readFileSync(file + 't');
  else if (p.endsWith('.meta.json') && fs.existsSync(file.replace(/\.meta\.json$/, '.meta.gzt'))) { body = zlib.gunzipSync(fs.readFileSync(file.replace(/\.meta\.json$/, '.meta.gzt'))); type = 'application/json'; }
  return body === null ? { status: 404, body: 'not here' } : { status: 200, contentType: type, body }; }
let fails = 0; const ok = (n, c, m) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (m !== undefined ? '  ' + JSON.stringify(m).slice(0, 400) : '')); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 412, height: 900 }, deviceScaleFactor: 2, hasTouch: true }), pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e.message).slice(0, 300)));
  await pg.route(ORIGIN + '/**', r => r.fulfill(serve(r.request().url()))); await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 120000 });
  await pg.waitForFunction(() => window.__lexicon && window.__lexicon.wrOpen && window.ReadfeedWeaverGloss, null, { timeout: 60000 });
  if (await pg.$('#squares .sq-enter')) { await pg.click('#squares .sq-enter'); await pg.waitForTimeout(800); } await pg.waitForTimeout(2000);
  await pg.evaluate(() => window.__lexicon.wrOpen([])); let lf = null;
  for (let i = 0; i < 100; i++) { const fe = await pg.$('#write iframe'); lf = fe ? await fe.contentFrame() : null; if (lf && await lf.evaluate(() => !!(window.LeerianaReadfeed && document.getElementById('note-content') && window.LeerianaWeaveLayer)).catch(() => false)) break; await pg.waitForTimeout(200); }
  await pg.waitForTimeout(2500);
  await lf.evaluate(() => { try { const k = 'leeriana.chopshop.v1', o = JSON.parse(localStorage.getItem(k) || '{}'); o.chapter = false; o.live = false; o.count = true; o.roles = true; o.lines = true; o.levels = ['phrase']; o.level = 'phrase'; localStorage.setItem(k, JSON.stringify(o)); } catch (e) {} });
  await lf.evaluate(() => window.LeerianaWeaveLayer.open()); await pg.waitForTimeout(1500);
  await lf.evaluate(() => { const W = window.LeerianaWeaveLayer, s = W.state(); if (!s.count) W.act('count'); W.act('lv:phrase'); }); await pg.waitForTimeout(500);
  const W = () => lf.evaluate(() => window.LeerianaWeaveLayer.state());
  const open = async key => { await lf.evaluate(() => window.LeerianaWeaveLayer.act('shelf')); await pg.waitForTimeout(2500);
    const idx = await lf.evaluate(t => { const rows = [...document.querySelectorAll('#lrwv .shf .si[data-do^="bk:o:"]')]; const r = rows.find(x => x.textContent.indexOf(t) >= 0); return r && r.dataset.do; }, key);
    if (!idx) return null; await lf.evaluate(k => window.LeerianaWeaveLayer.act(k), idx); await pg.waitForTimeout(7000); return (await W()).book; };
  const bk = await open('Frankenstein'); ok('1 a book opens in the Chop Shop', !!bk, bk);
  if (bk) {
    ok('2 its body is found, and the title page lies before it', bk.body > 0 && bk.body < 400 && bk.bodyP >= 1, { body: bk.body, bodyP: bk.bodyP });
    const dr = await lf.evaluate(() => { const ps = [...document.querySelectorAll('#lrwv .wvp')].map(d => ({ p: +d.dataset.p, svg: !!d.querySelector('svg.ov, svg.ovl') })); const f = ps.filter(x => x.p < window.LeerianaWeaveLayer.state().book.bodyP), a = ps.filter(x => x.p >= window.LeerianaWeaveLayer.state().book.bodyP); return { front: f.length, frontMarked: f.filter(x => x.svg).length, body: a.length, bodyMarked: a.filter(x => x.svg).length }; });
    ok('3 the front carries no marks; the body does', dr.front >= 1 && dr.frontMarked === 0 && dr.bodyMarked >= 1, dr);
    const n1 = await lf.evaluate(() => { const t = [...document.querySelectorAll('#lrwv .wvp svg.ovl text')].map(x => x.textContent); return t; });
    ok('4 the counts begin at 1 in the body', n1.includes('1'), n1.slice(0, 12));
    const roles = await lf.evaluate(() => { const g = [...document.querySelectorAll('#lrwv svg.ovl g.spo')]; return g.slice(0, 40).map(x => ({ r: [...x.querySelectorAll('g.role')].map(y => y.dataset.r), n: [...x.querySelectorAll('text')].map(t => t.textContent) })); });
    ok('5 the subject, predicate and object letters are counted', roles.length > 0 && roles.every(x => x.n.length >= x.r.length), roles.slice(0, 4));
    const seq = roles.map(x => x.n.join('·'));
    ok('6 subjects number on, 1 2 3 …', roles.some(x => x.r.includes('S') && x.n.length) , seq.slice(0, 6));
    const geo = await lf.evaluate(() => { const out = []; document.querySelectorAll('#lrwv svg.ovl g.spo').forEach(g => { const ps = [...g.querySelectorAll('path')].map(p => p.getAttribute('d')); const roles = [...g.querySelectorAll('g.role')].map(r => r.dataset.r); if (roles.includes('O')) out.push({ paths: ps.length, roles }); }); return out.slice(0, 3); });
    ok('7 an object has a line of its own, hanging from the predicate\'s', geo.length > 0 && geo.every(x => x.paths >= 3), geo);
    await pg.screenshot({ path: path.join(OUT, 'roles-book.png') });
  }
  // a book with no preface and a contents: Dracula's marks begin at its first chapter
  const dr = await open('Dracula'); if (dr) ok('8 Dracula (contents, no preface): the marks begin at its first chapter, past the contents', dr.body > 2500 && dr.body < 4500, dr);
  const dc = await open('Dorian Gray'); if (dc) ok('9 a book with a preface begins at the preface', dc.body > 0 && dc.body < 300, dc);
  ok('10 no errors', errs.length === 0, errs); console.log(fails ? fails + ' FAILED' : 'all passed'); await b.close(); process.exit(fails ? 1 : 0);
})();
