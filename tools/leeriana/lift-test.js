// v0.515: the keys' suggestion line: it never ends (the pieces stand in copies and the slide is put back by whole turns), and a hold on a phrase, clause or sentence lifts it whole
// into the Wayfinder's own column (v0.518: text and nothing else over the page itself, the lit piece in the middle, scrolled under the held finger and snapping;
// ‹ › walk the kinds of that size as the library sorts them (library-kinds.units.gzt), the ↑ ↓ switch moves one size broader or narrower, ＋ Insert sets the lit one down).
//   node tools/leeriana/lift-test.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..', '..'), ASSETS = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets'), ORIGIN = 'https://scrollio.test', OUT = process.env.OUT || require('os').tmpdir();
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.gz': 'application/gzip', '.gzt': 'application/gzip', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp' };
function serve(url) { const p = decodeURIComponent(new URL(url).pathname), file = p === '/index.html' ? path.join(ROOT, 'index.html') : path.join(ASSETS, p); let body = null, type = TYPES[path.extname(p)] || 'application/octet-stream';
  if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file); else if (p.endsWith('.gz') && fs.existsSync(file + 't')) body = fs.readFileSync(file + 't');
  else if (p.endsWith('.meta.json') && fs.existsSync(file.replace(/\.meta\.json$/, '.meta.gzt'))) { body = zlib.gunzipSync(fs.readFileSync(file.replace(/\.meta\.json$/, '.meta.gzt'))); type = 'application/json'; }
  return body === null ? { status: 404, body: 'not here' } : { status: 200, contentType: type, body }; }
let fails = 0; const ok = (n, c, m) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (m !== undefined ? '  ' + JSON.stringify(m).slice(0, 400) : '')); };
(async () => {
  const b0 = await chromium.launch(), ctx = await b0.newContext({ viewport: { width: 412, height: 900 }, deviceScaleFactor: 2, hasTouch: true }), pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e.message).slice(0, 300)));
  await pg.route(ORIGIN + '/**', r => r.fulfill(serve(r.request().url()))); await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 120000 });
  await pg.waitForFunction(() => window.__lexicon && window.__lexicon.wrOpen && window.ReadfeedWeaverGloss, null, { timeout: 60000 });
  if (await pg.$('#squares .sq-enter')) { await pg.click('#squares .sq-enter'); await pg.waitForTimeout(800); } await pg.waitForTimeout(2000);
  await pg.evaluate(() => window.__lexicon.wrOpen([])); let lf = null;
  for (let i = 0; i < 100; i++) { const fe = await pg.$('#write iframe'); lf = fe ? await fe.contentFrame() : null; if (lf && await lf.evaluate(() => !!(window.LeerianaReadfeed && document.getElementById('note-content') && window.LeerianaWeaveLayer)).catch(() => false)) break; await pg.waitForTimeout(200); }
  await pg.waitForTimeout(2500);
  await lf.evaluate(() => { const K = window.LeerianaKeys; K.setMode('keys', true); K.sug.set('clause'); const n = document.getElementById('note-content'); n.focus(); document.execCommand('insertText', false, 'The creature was '); }); await pg.waitForTimeout(6000);
  const S = await lf.evaluate(() => { const K = window.LeerianaKeys; return { n: K.sug.state().n, loop: K.sug.loop(), dups: document.querySelectorAll('#lk-sugg .lk-dup').length }; });
  ok('1 the line holds pieces and copies of them either side', S.n >= 2 && S.dups >= S.n * 2 && S.loop.P > 0, S);
  const fo = await pg.evaluate(() => { const r = document.querySelector('#write iframe').getBoundingClientRect(); return { x: r.left, y: r.top }; });
  const cb = await lf.evaluate(() => { const c = document.querySelector('#lk-sugg .lk-uchip:not(.lk-dup)'); const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await pg.mouse.move(fo.x + cb.x, fo.y + cb.y); await pg.mouse.down(); await pg.waitForTimeout(800);
  await pg.waitForTimeout(2500);
  const wf = () => lf.evaluate(() => window.LeerianaKeys.sug.wf());
  const L = await lf.evaluate(() => ({ lift: window.LeerianaKeys.sug.lift(), strip: !!document.getElementById('lk-lift'), lifted: !!document.querySelector('#lk-sugg .lk-lifted'), rows: document.querySelectorAll('#lk-lift .wp').length, labels: [...document.querySelectorAll('#lk-lift .ax')].map(e => e.textContent.trim()) }));
  const W0 = await wf();
  ok('2 a hold lifts the piece into a column of pieces, the held one lit in the middle', L.lift && L.strip && L.lifted && L.rows === W0.n && W0.n >= 4 && W0.idx === 0 && W0.lit.length > 20, { n: W0.n, lit: W0.lit.slice(0, 50) });
  ok('2b every row shows its text and nothing else', await lf.evaluate(() => [...document.querySelectorAll('#lk-lift .wp')].every(e => !e.children.length && e.textContent.trim().length > 3)), L.labels);
  const mid = await lf.evaluate(() => { const l = document.querySelector('#lk-lift .wl').getBoundingClientRect(), e = document.querySelector('#lk-lift .wp.lit').getBoundingClientRect(); return Math.abs((l.top + l.height / 2) - (e.top + e.height / 2)); });
  ok('2c the lit row sits in the middle of the column', mid < 24, { off: Math.round(mid) });
  await pg.mouse.move(fo.x + cb.x, fo.y + cb.y - 150, { steps: 10 }); await pg.mouse.up(); await pg.waitForTimeout(1200);
  const W1 = await wf();
  ok('3 the held finger dragged up scrolls the column: a piece further down is lit', W1.idx > W0.idx && W1.lit !== W0.lit, { idx: W1.idx, lit: W1.lit.slice(0, 40) });
  ok('3b the column holds the pieces of this size, the seed first and contrast last', W1.unit === 'clause' && W1.rows[0] === W0.lit, W1.rows.length);
  ok('3c the sides name the kinds of this size, as the library sorts them', W1.kinds > 4 && W1.ki === 0 && W1.kindName === 'Alike', { kinds: W1.kinds, name: W1.kindName });
  await lf.evaluate(() => document.querySelector('#lk-lift .ax.r').click()); await pg.waitForTimeout(5000);
  const W2 = await wf();
  ok('4 the kind after › fills the column with that kind alone', W2.ki === 1 && /^(CL|SF|PH|W)\./.test(W2.kind) && W2.n > 1 && W2.lit !== W1.lit, { kind: W2.kind, name: W2.kindName, n: W2.n, lit: W2.lit.slice(0, 40) });
  await lf.evaluate(() => document.querySelector('#lk-lift .ax.l').click()); await pg.waitForTimeout(5000);
  const W2b = await wf();
  ok('4b ‹ the kind before goes back to the pieces alike', W2b.ki === 0 && !W2b.kind, { ki: W2b.ki, name: W2b.kindName });
  await lf.evaluate(() => document.querySelector('#lk-lift .sw .up').click()); await pg.waitForTimeout(5000);
  const W3 = await wf();
  const avg = r => r.reduce((t, x) => t + x.length, 0) / Math.max(1, r.length);
  ok('4c the ↑ switch takes the whole column one size broader, back at Alike', W3.unit === 'sentence' && W3.idx === 0 && W3.ki === 0 && W3.n > 1 && avg(W3.rows) > avg(W1.rows), { was: W1.unit, now: W3.unit, n: W3.n, avg: [Math.round(avg(W1.rows)), Math.round(avg(W3.rows))] });
  await lf.evaluate(() => document.querySelector('#lk-lift .org').click()); await pg.waitForTimeout(4000);
  const W4 = await wf();
  ok('4d ⌂ origin goes back to the piece held, at its own size', W4.unit === 'clause' && W4.lit === W0.lit, W4.lit.slice(0, 40));
  const ins = await lf.evaluate(() => { const r = document.querySelector('#lk-lift .go2').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await pg.mouse.click(fo.x + ins.x, fo.y + ins.y); await pg.waitForTimeout(500);
  const I = await lf.evaluate(() => ({ gone: !document.getElementById('lk-lift'), text: document.getElementById('note-content').textContent }));
  ok('5 ＋ Insert sets the lit piece down at the cursor', I.gone && I.text.length > 40 && I.text.indexOf(W0.lit.slice(0, 20)) >= 0, I.text.slice(0, 80));
  const W = await lf.evaluate(async () => { const r = document.getElementById('lk-sugg'), L = window.LeerianaKeys.sug.loop(); r.scrollLeft = r.scrollWidth; await new Promise(z => setTimeout(z, 450)); const a = r.scrollLeft; r.scrollLeft = 0; await new Promise(z => setTimeout(z, 450)); const b = r.scrollLeft; return { home: L.home, P: L.P, a, b, max: r.scrollWidth - r.clientWidth }; });
  ok('6 slid to either end, it is put back inside (no end to reach)', W.a > 30 && W.a < W.max - 30 && W.b > 30 && W.b < W.max - 30, W);
  ok('7 no errors', errs.length === 0, errs);
  await b0.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
