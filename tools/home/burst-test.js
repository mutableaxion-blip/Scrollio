// Readfeed 201: a drop thrown out of the home pool bursts (flash, rings, droplets, a jolt) and gives the epic haptic (HAPTICS.BURST). Needs Playwright.
//   node tools/home/burst-test.js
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
  pg.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push('console: ' + m.text().slice(0, 160)); });
  await pg.addInitScript(() => { window.__vib = []; const o = Navigator.prototype.vibrate; Object.defineProperty(Navigator.prototype, 'vibrate', { value: function (p) { window.__vib.push(p); return true; }, configurable: true, writable: true }); });
  await pg.route(ORIGIN + '/**', r => r.fulfill(serve(r.request().url()))); await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 120000 });
  await pg.waitForFunction(() => window.__lexicon && window.__lexicon.wrOpen, null, { timeout: 60000 }); await pg.waitForTimeout(1500);
  await pg.mouse.click(200, 400); await pg.waitForTimeout(500);
  const info = await pg.evaluate(() => { const r = document.querySelector('#squares .sq-pool-svg').getBoundingClientRect(); const es = [...document.querySelectorAll('#squares .sq-pool-svg g[filter] ellipse')].filter(e => e.style.display !== 'none').map(e => ({ x: +e.getAttribute('cx'), y: +e.getAttribute('cy'), r: +e.getAttribute('rx') })).sort((a, b) => b.r - a.r); return { r: { x: r.x, y: r.y, w: r.width, h: r.height }, drops: es.slice(0, 5) }; });
  console.log(JSON.stringify(info).slice(0, 400));
  const d = info.drops[0], sc = info.r.w / 384, sx = info.r.x + d.x * sc, sy = info.r.y + d.y * sc;
  ok(info.drops.length > 3, 'the pool shows drops');
  await pg.mouse.move(sx, sy); await pg.mouse.down(); await pg.mouse.move(sx, sy + 20, { steps: 3 });
  const tx = d.x < 192 ? info.r.x - 40 : info.r.x + info.r.w + 40;
  await pg.mouse.move(tx, sy, { steps: 6 }); await pg.mouse.up(); await pg.waitForTimeout(120);
  const mid = await pg.evaluate(() => ({ vib: window.__vib.slice(), layer: document.querySelectorAll('#squares .sq-burst').length, bits: document.querySelectorAll('#squares .sq-burst > div').length }));
  ok(mid.vib.length === 1 && Array.isArray(mid.vib[0]) && mid.vib[0].length > 12, 'one epic buzz pattern: ' + JSON.stringify(mid.vib[0]).slice(0, 40));
  ok(mid.vib[0] && Math.max(...mid.vib[0]) >= 300, 'with one long hard hit (>= 300 ms)');
  ok(mid.layer === 1 && mid.bits > 30, 'the burst is on screen: ' + mid.bits + ' pieces');
  ok(await pg.evaluate(() => /hidden/.test(document.querySelector('#squares').innerText)), 'the drop is hidden after it');
  await pg.waitForTimeout(1600);
  ok(await pg.evaluate(() => document.querySelectorAll('#squares .sq-burst').length) === 0, 'the burst clears itself away');
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close(); console.log('burst: ' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
