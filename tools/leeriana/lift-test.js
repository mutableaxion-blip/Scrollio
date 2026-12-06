// v0.515: the keys' suggestion line: it never ends (the pieces stand in copies and the slide is put back by whole turns), and a hold on a phrase, clause or sentence lifts it whole
// into the Wayfinder's cross (v0.516: the piece in the middle; broader above, narrower below, more alike right, contrast left; a tap or a flick goes there); ＋ Insert sets it down. Needs Playwright.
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
  const cells = () => lf.evaluate(() => { const o = {}; document.querySelectorAll('#lk-lift .wc').forEach(e => { const k = e.className.split(' ')[1]; o[k] = (e.querySelector('span') || e).textContent.trim(); }); return o; });
  const L = await lf.evaluate(() => ({ lift: window.LeerianaKeys.sug.lift(), strip: !!document.getElementById('lk-lift'), lifted: !!document.querySelector('#lk-sugg .lk-lifted'), n: document.querySelectorAll('#lk-lift .wc').length }));
  const C0 = await cells();
  ok('2 a hold lifts the piece into the Wayfinder\'s cross: the piece in the middle, four sides round it', L.lift && L.strip && L.lifted && L.n === 5 && C0.mid.length > 20, { mid: C0.mid.slice(0, 50) });
  ok('3 the sides are found: broader above, narrower below, more alike and contrast across', C0.up !== '—' && C0.down !== '—' && C0.right !== '—' && C0.left !== '—' && C0.right !== C0.mid && C0.left !== C0.right, C0);
  await pg.mouse.move(fo.x + cb.x + 70, fo.y + cb.y, { steps: 6 }); await pg.mouse.up(); await pg.waitForTimeout(3500);
  const C1 = await cells();
  ok('4 the held finger flicked right goes to the more alike piece, which is now in the middle', C1.mid === C0.right && C1.mid !== C0.mid, { was: C0.mid.slice(0, 40), now: C1.mid.slice(0, 40) });
  ok('4b the cross stays after the finger lifts and the sides are found again', await lf.evaluate(() => !!document.getElementById('lk-lift')) && !!C1.right, C1.right);
  const tap = await lf.evaluate(() => { const r = document.querySelector('#lk-lift .wc.up').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await pg.mouse.click(fo.x + tap.x, fo.y + tap.y); await pg.waitForTimeout(3500);
  const C2 = await cells();
  ok('4c a tap on the broader side goes up a size', C2.mid === C1.up && C2.mid.length > C1.mid.length, { was: C1.mid.length, now: C2.mid.length });
  await lf.evaluate(() => document.querySelector('#lk-lift .org').click()); await pg.waitForTimeout(3500);
  const C3 = await cells(); ok('4d ⌂ origin goes back to the piece held', C3.mid === C0.mid, C3.mid.slice(0, 40));
  const ins = await lf.evaluate(() => { const r = document.querySelector('#lk-lift .go2').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await pg.mouse.click(fo.x + ins.x, fo.y + ins.y); await pg.waitForTimeout(500);
  const I = await lf.evaluate(() => ({ gone: !document.getElementById('lk-lift'), text: document.getElementById('note-content').textContent }));
  ok('5 ＋ Insert sets the middle piece down at the cursor', I.gone && I.text.length > 40 && I.text.indexOf(C0.mid.slice(0, 20)) >= 0, I.text.slice(0, 80));
  const W = await lf.evaluate(async () => { const r = document.getElementById('lk-sugg'), L = window.LeerianaKeys.sug.loop(); r.scrollLeft = r.scrollWidth; await new Promise(z => setTimeout(z, 450)); const a = r.scrollLeft; r.scrollLeft = 0; await new Promise(z => setTimeout(z, 450)); const b = r.scrollLeft; return { home: L.home, P: L.P, a, b, max: r.scrollWidth - r.clientWidth }; });
  ok('6 slid to either end, it is put back inside (no end to reach)', W.a > 30 && W.a < W.max - 30 && W.b > 30 && W.b < W.max - 30, W);
  ok('7 no errors', errs.length === 0, errs);
  await b0.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
