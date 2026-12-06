// v0.514: the keyboard's tool bar (#lk-moves): the 📖 Reader tool, hold to arrange, drag to reorder, ✕ to take a tool off, ＋ to bring it back. Needs Playwright.
//   node tools/leeriana/toolbar-test.js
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
  await pg.evaluate(() => { try { localStorage.removeItem('leeriana.toolbar.v1'); } catch (e) {} });
  const T = () => lf.evaluate(() => window.LeerianaToolbar.state());
  const box = act => lf.evaluate(a => { const c = [...document.querySelectorAll('#lk-moves .lk-chip')].find(x => x.dataset.act === a && !x.classList.contains('lkt-off')); if (!c) return null; c.scrollIntoView({ inline: 'center' }); const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, l: r.left, t: r.top, w: r.width }; }, act);
  // the iframe's offset on the page
  const off = async () => pg.evaluate(() => { const r = document.querySelector('#write iframe').getBoundingClientRect(); return { x: r.left, y: r.top }; });
  await lf.evaluate(() => { try { window.__lk && window.__lk.setMode && window.__lk.setMode('keys', true); } catch (e) {} }); await pg.waitForTimeout(800);
  let st = await T(); ok('1 the tool bar carries the Reader and not the Weaver', st.shown.includes('x:reader') && !st.shown.includes('x:weaver') && st.all.includes('x:weaver'), st);
  // a tap on Reader opens the mini reader
  let b = await box('x:reader'), o = await off(); await pg.mouse.click(o.x + b.x, o.y + b.y); await pg.waitForTimeout(6000);
  const rs = await pg.evaluate(() => ({ open: window.ReadfeedWeaver.isOpen(), reading: window.ReadfeedWeaver.reading(), h: window.ReadfeedWeaver.docked() }));
  ok('2 a tap on 📖 opens the mini reader docked', rs.open && rs.reading && rs.h > 200, rs);
  await pg.evaluate(() => window.ReadfeedWeaver.close()); await pg.waitForTimeout(800);
  // hold → arranging; drag the mic after the reader
  b = await box('x:mic'); o = await off(); const before = (await T()).shown;
  await pg.mouse.move(o.x + b.x, o.y + b.y); await pg.mouse.down(); await pg.waitForTimeout(800);
  await pg.screenshot({ path: path.join(OUT, 'toolbar-edit.png'), clip: { x: 0, y: 700, width: 412, height: 200 } });
  st = await T(); ok('3 a hold arranges (the row wiggles)', st.edit === true, { edit: st.edit });
  const rb = await box('x:reader'); await pg.mouse.move(o.x + rb.x + rb.w * 0.8, o.y + rb.y, { steps: 6 }); await pg.waitForTimeout(150); await pg.mouse.up(); await pg.waitForTimeout(300);
  st = await T(); const iM = st.shown.indexOf('x:mic'), iR = st.shown.indexOf('x:reader');
  ok('4 the held tool moves along the row and stays', iM > iR && JSON.stringify(st.shown) !== JSON.stringify(before), { before, after: st.shown });
  ok('5 the order is kept', JSON.stringify(await lf.evaluate(() => JSON.parse(localStorage.getItem('leeriana.toolbar.v1')).order.slice(0, 8))).includes('x:mic'), st.order.slice(0, 8));
  // ✕ takes the Direct tool off
  const d = await box('dir'); await pg.mouse.click(o.x + d.l + 6, o.y + d.t + 6); await pg.waitForTimeout(300);
  st = await T(); ok('6 ✕ takes a tool off the bar', !st.shown.includes('dir') && st.hidden.includes('dir'), st.hidden);
  // ＋ brings it back
  const a = await box('x:radd'); await pg.mouse.click(o.x + a.x, o.y + a.y); await pg.waitForTimeout(300);
  const pill = await lf.evaluate(() => !!document.querySelector('#lkt-tray .lkt-pill')); ok('7 ＋ lists what is off the bar', pill);
  await pg.evaluate(() => { const t = document.querySelector('#lk-moves'); }); 
  const pr = await lf.evaluate(() => { const p = [...document.querySelectorAll('#lkt-tray .lkt-pill')].find(x => x.dataset.act === 'dir'); if (!p) return null; const r = p.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  if (pr) { await pg.mouse.click(o.x + pr.x, o.y + pr.y); await pg.waitForTimeout(300); }
  st = await T(); ok('8 a tool put back is on the bar again', st.shown.includes('dir') && !st.hidden.includes('dir'), st.hidden);
  const dn = await box('x:rdone'); await pg.mouse.click(o.x + dn.x, o.y + dn.y); await pg.waitForTimeout(300);
  st = await T(); ok('9 ✓ ends arranging, and a tap works again', st.edit === false); 
  await pg.screenshot({ path: path.join(OUT, 'toolbar.png') });
  ok('10 no errors', errs.length === 0, errs);
  await b0.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
