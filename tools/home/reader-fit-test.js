// Readfeed 201: the mini reader's dock cuts away the blank under the line when no book shows (it shrinks to the line and the foot's keys) and grows back when the book opens. Needs Playwright.
//   node tools/home/reader-fit-test.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..', '..'), ASSETS = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets'), ORIGIN = 'https://scrollio.test';
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.gz': 'application/gzip', '.gzt': 'application/gzip', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp' };
function serve(url) { const p = decodeURIComponent(new URL(url).pathname), file = p === '/index.html' ? path.join(ROOT, 'index.html') : path.join(ASSETS, p); let body = null, type = TYPES[path.extname(p)] || 'application/octet-stream';
  if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file); else if (p.endsWith('.gz') && fs.existsSync(file + 't')) body = fs.readFileSync(file + 't');
  else if (p.endsWith('.meta.json') && fs.existsSync(file.replace(/\.meta\.json$/, '.meta.gzt'))) { body = zlib.gunzipSync(fs.readFileSync(file.replace(/\.meta\.json$/, '.meta.gzt'))); type = 'application/json'; }
  return body === null ? { status: 404, body: 'not here' } : { status: 200, contentType: type, body }; }
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 412, height: 900 }, deviceScaleFactor: 2, hasTouch: true }), pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e.message).slice(0, 200)));
  await pg.route(ORIGIN + '/**', r => r.fulfill(serve(r.request().url()))); await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 120000 });
  await pg.waitForFunction(() => window.__lexicon && window.__lexicon.wrOpen && window.ReadfeedWeaverGloss, null, { timeout: 60000 });
  if (await pg.$('#squares .sq-enter')) { await pg.click('#squares .sq-enter'); await pg.waitForTimeout(800); } await pg.waitForTimeout(2000);
  pg.on('console', m => { if (m.type() === 'error' && !/vibrate|404/.test(m.text())) errs.push('console: ' + m.text().slice(0, 160)); });
  pg.on('response', r => { if (r.status() >= 400) errs.push('HTTP ' + r.status() + ' ' + r.url().slice(0, 140)); });
  await pg.evaluate(() => window.__lexicon.wrOpen([])); await pg.waitForTimeout(3500);
  const H = () => pg.evaluate(() => Math.round([...document.querySelectorAll('iframe')].pop().getBoundingClientRect().height));
  await pg.evaluate(() => window.__lexicon.miniReadOpen()); await pg.waitForTimeout(7500);
  const full = await H(); ok(full > 400, 'with a book showing the dock is tall: ' + full);
  await pg.evaluate(() => [...document.querySelectorAll('iframe')].pop().contentWindow.WeaverDock.feedClose()); await pg.waitForTimeout(1500);
  const cut = await H(); ok(cut < 160 && cut > 40, 'with no book the blank is cut away: ' + cut);
  await pg.evaluate(() => window.ReadfeedWeaver.open({ dock: 560, reader: true, history: false })); await pg.waitForTimeout(6000);
  const back = await H(); ok(back > 400, 'the book comes back and the dock grows again: ' + back);
  await pg.evaluate(() => window.ReadfeedWeaver.close()); await pg.waitForTimeout(500);
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log('reader fit: ' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
