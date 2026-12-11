// Readfeed 232: the light writing page behind the quill, inside Readfeed, at a phone's size with touch. Needs Playwright.
//   NODE_PATH=/opt/node22/lib/node_modules node tools/write-lite/lite-test.js [--shots <dir>]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..', '..'), ASSETS = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets'), ORIGIN = 'https://scrollio.test';
const SHOTS = (i => i >= 0 ? process.argv[i + 1] : null)(process.argv.indexOf('--shots')); if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.gz': 'application/gzip', '.gzt': 'application/gzip', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp' };
function serve(url) { const p = decodeURIComponent(new URL(url).pathname), file = p === '/index.html' ? path.join(ROOT, 'index.html') : path.join(ASSETS, p); let body = null, type = TYPES[path.extname(p)] || 'application/octet-stream';
  if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file); else if (p.endsWith('.gz') && fs.existsSync(file + 't')) body = fs.readFileSync(file + 't');
  else if (p.endsWith('.meta.json') && fs.existsSync(file.replace(/\.meta\.json$/, '.meta.gzt'))) { body = zlib.gunzipSync(fs.readFileSync(file.replace(/\.meta\.json$/, '.meta.gzt'))); type = 'application/json'; }
  return body === null ? { status: 404, body: 'not here' } : { status: 200, contentType: type, body }; }
let fails = 0; const ok = (n, c, m) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (m !== undefined ? '  ' + JSON.stringify(m).slice(0, 300) : '')); };
(async () => {
  const b0 = await chromium.launch(), ctx = await b0.newContext({ viewport: { width: 412, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1, hasTouch: true, isMobile: true }), pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e.message).slice(0, 300)));
  const shot = async n => { if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, n + '.png') }); };
  await pg.route(ORIGIN + '/**', r => r.fulfill(serve(r.request().url()))); await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 180000 });
  await pg.waitForFunction(() => window.__lexicon && window.__lexicon.wrOpen && window.ReadfeedWeaverGloss, null, { timeout: 60000 });
  if (await pg.$('#squares .sq-enter')) { await pg.click('#squares .sq-enter'); await pg.waitForTimeout(800); } await pg.waitForTimeout(1500);
  ok('1 Readfeed carries the light page (under 2 MB) beside the notebook', await pg.evaluate(() => { const h = document.getElementById('write-lite-src'); return !!(h && h.textContent.length < 2e6 && document.getElementById('leeriana-src')); }));
  const t0 = Date.now(); await pg.evaluate(() => window.__lexicon.wrOpen([{ op: 'add', item: { text: 'The river ran under the old bridge.', uid: '', src: 'A test', at: '' } }]));
  await pg.waitForFunction(() => { const l = document.querySelector('#write .w-load'); return l && l.hidden; }, null, { timeout: 60000 }); const secs = (Date.now() - t0) / 1000;
  const fe = await pg.$('#write iframe'), lf = fe ? await fe.contentFrame() : pg.mainFrame();
  ok('2a the page is set in Readfeed\'s own page, no frame (Readfeed 233)', !fe && await pg.evaluate(() => !!document.querySelector('#write > #wl-root #note-content')));
  ok('2 the quill opens the light page, and it says ready', secs < 10 && await lf.evaluate(() => !!(window.__writeLite && window.LeerianaReadfeed && document.getElementById('note-content'))), { secs });
  await pg.waitForTimeout(3000); await shot('1-page');
  ok('3 a sentence from the feed is set down on the page, with its source', await lf.evaluate(() => { const q = document.querySelector('#note-content [data-rf-src]'); return !!q && /old bridge/.test(q.textContent); }));
  const at = act => lf.evaluate(a => { const c = [...document.querySelectorAll('#lk-moves .lk-chip')].find(x => x.dataset.act === a); if (!c) return null; c.scrollIntoView({ inline: 'center' }); const r = c.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; }, act);
  const tap = async p => { await pg.mouse.click(p.x, p.y); };
  await lf.evaluate(() => { const n = document.getElementById('note-content'); n.focus(); const r = document.createRange(); r.selectNodeContents(n); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); });
  await pg.keyboard.type(' The water was cold.', { delay: 15 }); await pg.waitForTimeout(900);
  ok('4 what is typed is kept in the notebook\'s own store', await lf.evaluate(() => { const d = JSON.parse(localStorage.getItem('notebook_docs_v1') || '{}')[localStorage.getItem('notebook_current_id')]; return !!d && /water was cold/.test(d.html); }));
  await lf.evaluate(() => { document.activeElement && document.activeElement.blur(); getSelection().removeAllRanges(); }); await pg.touchscreen.tap(200, 640); await pg.waitForTimeout(500);
  ok('4b a tap on the bare paper below the text puts the cursor on the page', await lf.evaluate(() => { const n = document.getElementById('note-content'), s = getSelection(); return document.activeElement === n && s.rangeCount > 0 && n.contains(s.anchorNode || n); }));
  let p = await at('keys'); if (p) await tap(p); await pg.waitForTimeout(1200); await shot('2-keys');
  const letters = await lf.evaluate(() => [...document.querySelectorAll('#lk-panel .lk-k')].filter(k => k.getBoundingClientRect().width > 0).length);
  ok('5 ⌨ brings up Leeriana\'s keys: the letters, the suggestion line, the tool bar', letters > 25 && !!(await at('x:reader')), { letters });
  { const before = await lf.evaluate(() => document.getElementById('note-content').textContent.length);
    for (const ch of 'tap') { const k = await lf.evaluate(c => { const x = [...document.querySelectorAll('#lk-panel .lk-k')].find(k => k.textContent.trim().toLowerCase() === c && k.getBoundingClientRect().width > 0); if (!x) return null; const r = x.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, ch); if (k) await pg.touchscreen.tap(k.x, k.y); await pg.waitForTimeout(120); }
    await pg.waitForTimeout(500); const after = await lf.evaluate(() => document.getElementById('note-content').textContent);
    ok('5a a finger on the keys types on the page', after.length >= before + 3 && /tap/i.test(after.slice(-12)), after.slice(-30)); }
  const yarn = await lf.evaluate(() => { const k = [...document.querySelectorAll('#lk-panel .lk-k')].find(x => /🧶/.test(x.textContent) && x.getBoundingClientRect().width > 0); if (!k) return null; const r = k.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  if (yarn) await tap(yarn); await pg.waitForTimeout(2000); await shot('3-weaver-keys');
  const modes = await lf.evaluate(() => [...document.querySelectorAll('.wv443-modes b')].map(b => b.dataset.wv));
  ok('6 🧶 opens the Wonder Weaver keys, the Weaver\'s four modes on its bar', !!yarn && !!(await lf.$('#lk-panel .ww')) && modes.join() === 'words,phrases,clauses,sentences', modes);
  const ph = await lf.evaluate(() => { const b = document.querySelector('.wv443-modes b[data-wv=phrases]'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  if (ph) await tap(ph); await pg.waitForTimeout(4500); await shot('4-phrase-foundry');
  const wv = await pg.evaluate(() => ({ open: window.ReadfeedWeaver.isOpen(), h: window.ReadfeedWeaver.docked() }));
  ok('7 ⚒ docks Readfeed\'s Weaver over the keys (Phrase Foundry)', wv.open && wv.h > 200, wv);
  await pg.evaluate(() => window.ReadfeedWeaver.close()); await pg.waitForTimeout(1000);
  p = await at('x:reader'); if (!p) { const abc = await lf.evaluate(() => { const x = [...document.querySelectorAll('#lk-panel *')].find(x => x.children.length === 0 && x.textContent.trim() === 'ABC' && x.getBoundingClientRect().width > 0); if (!x) return null; const r = x.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }); if (abc) { await tap(abc); await pg.waitForTimeout(800); } p = await at('x:reader'); }
  if (p) await tap(p); await pg.waitForTimeout(5000); await shot('5-mini-reader');
  const rd = await pg.evaluate(() => ({ open: window.ReadfeedWeaver.isOpen(), reading: window.ReadfeedWeaver.reading(), h: window.ReadfeedWeaver.docked() }));
  ok('8 📖 opens the mini reader docked', !!p && rd.open && rd.reading && rd.h > 200, rd);
  await pg.evaluate(() => window.ReadfeedWeaver.close()); await pg.waitForTimeout(800);
  { const r = await lf.evaluate(() => { const b = document.getElementById('wl-docs-btn').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }); await pg.touchscreen.tap(r.x, r.y); } await pg.waitForTimeout(600); await shot('6-documents');
  ok('9 ☰ lists the documents, with a way to the whole notebook', await lf.evaluate(() => !document.getElementById('wl-docs').hidden && document.querySelectorAll('#wl-list .wl-doc').length >= 2 && !!document.getElementById('wl-full')));
  await lf.evaluate(() => document.getElementById('wl-full').click()); await pg.waitForTimeout(400);
  await pg.waitForFunction(() => document.querySelector('#write .w-load').hidden, null, { timeout: 90000 }); await pg.waitForTimeout(2500);
  const full = await (await (await pg.$('#write iframe')).contentFrame()).evaluate(() => ({ lite: !!window.__writeLite, text: (document.getElementById('note-content') || {}).textContent || '' }));
  ok('10 the whole notebook still opens on asking, on the same document', !full.lite && /water was cold/.test(full.text), { lite: full.lite, text: full.text.slice(0, 80) });
  await shot('7-full-notebook');
  ok('11 no errors', errs.length === 0, errs);
  await b0.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
