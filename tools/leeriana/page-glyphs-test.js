// Leeriana v0.512: the Chop Shop's glyphs on the writing page as you write (✎ Glyphs as I write), inside Readfeed, in a real browser. Needs Playwright.
//   node tools/leeriana/page-glyphs-test.js
//   OUT=<folder>   where the screenshots go (default: the system's temp folder, chapter-test)
//   SRV=<folder>   serve index.html (with the writing page inside it), works/ and figs/ from one folder instead of the repo
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..', '..'), ASSETS = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets'), SRV = process.env.SRV || '', OUT = process.env.OUT || path.join(require('os').tmpdir(), 'page-glyphs-test'), ORIGIN = 'https://scrollio.test';
fs.mkdirSync(OUT, { recursive: true });
const VW = +(process.env.VW || 412), VH = +(process.env.VH || 900), ONLY = (process.env.ONLY || '').split(',').filter(Boolean), TAG = process.env.TAG || '';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.gz': 'application/gzip', '.gzt': 'application/gzip', '.txt': 'text/plain; charset=utf-8' };
function serve(url) {
  const u = new URL(url); const p = decodeURIComponent(u.pathname); const file = SRV ? path.join(SRV, p) : p === '/index.html' ? path.join(ROOT, 'index.html') : path.join(ASSETS, p);   /* Readfeed, with the writing page inside it, from the repo's root; the books from the app's assets */ let body = null, type = TYPES[path.extname(p)] || 'application/octet-stream';
  if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file);
  else if (p.endsWith('.gz') && fs.existsSync(file + 't')) body = fs.readFileSync(file + 't');
  else if (p.endsWith('.meta.json') && fs.existsSync(file.replace(/\.meta\.json$/, '.meta.gzt'))) { body = zlib.gunzipSync(fs.readFileSync(file.replace(/\.meta\.json$/, '.meta.gzt'))); type = 'application/json'; }
  return body === null ? { status: 404, body: 'not here: ' + p } : { status: 200, contentType: type, body };
}
let fails = 0; const ok = (name, cond, more) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (more !== undefined ? '  ' + (typeof more === 'string' ? more : JSON.stringify(more)) : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 2, hasTouch: true }); const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push('top: ' + String(e.message).slice(0, 300)));
  await pg.route(ORIGIN + '/**', route => route.fulfill(serve(route.request().url())));
  const frame = async () => { let lf = null; for (let i = 0; i < 150; i++) { const fe = await pg.$('#write iframe'); lf = fe ? await fe.contentFrame() : null;
      if (lf) { const good = await lf.evaluate(() => !!(window.LeerianaReadfeed && document.getElementById('note-content') && window.LeerianaWeaveLayer && window.LeerianaPagePos)).catch(() => false); if (good) return lf; } await pg.waitForTimeout(200); } return null; };
  const boot = async () => { await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 120000 });
    await pg.waitForFunction(() => window.__lexicon && window.__lexicon.wrOpen, null, { timeout: 60000 });
    if (await pg.$('#squares .sq-enter')) { await pg.click('#squares .sq-enter'); await pg.waitForTimeout(800); }
    await pg.waitForTimeout(1500); await pg.evaluate(() => window.__lexicon.wrOpen([])); const lf = await frame(); await pg.waitForTimeout(2500); return lf; };
  let lf = await boot(); ok('0 the writing page is open inside Readfeed', !!lf); if (!lf) { await b.close(); process.exit(1); }
  pg.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text().slice(0, 300)); });
  const st = () => lf.evaluate(() => window.LeerianaWeaveLayer.page.state());
  const lhOf = () => lf.evaluate(() => parseFloat(getComputedStyle(document.getElementById('note-content')).lineHeight));
  let s = await st(); const lh0 = await lhOf();
  ok('1 off until asked for: no layer, the page as it was', !s.on && !(await lf.$('svg.lrwv-pgsvg')), s);
  // the Chop Shop on an empty page: a level tapped there used to break (v0.512 mends it)
  const e0 = errs.length; await lf.evaluate(() => { document.getElementById('note-content').innerHTML = ''; const W = window.LeerianaWeaveLayer; W.open(); W.act('all'); W.act('lv:clause'); W.close(); });
  ok('2 the Chop Shop on an empty page: a level tapped, no error', errs.length === e0, errs.slice(e0));
  // the ⌘ power and the settings row
  const pw = await lf.evaluate(() => { const x = window.__lkx, P = x && x.powers && x.powers.weavePage, tb = x && x.toolbox && x.toolbox.get ? x.toolbox.get() : null; return { has: !!P, i: P && P.i, l: P && P.l, racked: !!(tb && tb.layers[0] && tb.layers[0].racks[1] && tb.layers[0].racks[1].indexOf('weavePage') >= 0) }; });
  ok('3 ⌘ has ✎ Glyphs as I write, on the rack beside the Chop Shop', pw.has && pw.i === '✎' && pw.l === 'Glyphs as I write' && pw.racked, pw);
  const row = await lf.evaluate(() => { const W = window.LeerianaWeaveLayer; W.open(); W.act('set'); const b = document.querySelector('#lrwv .st [data-do="pgon"]'), r1 = document.querySelector('#lrwv .st input[name="pglh"]'), r2 = document.querySelector('#lrwv .st input[name="pgws"]'); const o = { row: b ? b.parentNode.firstChild.textContent : '', v: b && b.textContent, lh: r1 && r1.value, ws: r2 && r2.value }; W.act('set'); W.close(); return o; });
  ok('4 ⚙ in the Chop Shop: “On your page as you write”, off, with the room between lines and words', row.row === 'On your page as you write' && row.lh === '2.75' && row.ws === '0.5', row);
  // on, from the ⌘ power; then write
  await lf.evaluate(() => window.__lkx.powers.weavePage.fn()); s = await st();
  ok('5 the power turns it on; the lines and words get their room', s.on && (await lhOf()) > lh0 * 1.2 && Math.abs((await lhOf()) - 16 * 2.75) < 1, [lh0, await lhOf()]);
  await lf.evaluate(() => { const W = window.LeerianaWeaveLayer; W.open(); W.act('all'); W.close(); });
  await lf.click('#note-content'); await pg.waitForTimeout(200);
  await pg.keyboard.type('The old sailor slowly mends the torn net by the harbour. Did the gulls see him?', { delay: 20 });
  s = await st(); ok('6 while the keys are going, the marks wait (faded) and the text is not touched', s.stale === true, s);
  await pg.waitForTimeout(700); s = await st();
  ok('7 a moment after the last key the glyphs have formed on the page', !s.stale && s.paras === 1 && s.marks > 30, s);
  const geo = await lf.evaluate(() => { const svg = document.querySelector('svg.lrwv-pgsvg'), n = document.getElementById('note-content'), paper = n.parentElement, pr = paper.getBoundingClientRect(), r = document.createRange(), tn = n.firstChild && (n.firstChild.nodeType === 3 ? n.firstChild : n.firstChild.firstChild);
    r.setStart(tn, 4); r.setEnd(tn, 7); const w = r.getBoundingClientRect(), ul = [...svg.querySelectorAll('line')].map(l => [+l.getAttribute('x1') + pr.left, +l.getAttribute('x2') + pr.left, +l.getAttribute('y1') + pr.top]);
    const under = ul.filter(u => Math.abs(u[0] - w.left) < 1.5 && Math.abs(u[1] - w.right) < 1.5)[0];
    return { inPaper: svg.parentNode === paper, pe: getComputedStyle(svg).pointerEvents, html: n.innerHTML.indexOf('<svg') < 0, word: [w.left, w.right, w.bottom], under, ce: n.isContentEditable }; });
  ok('8 the marks stand on their own layer over the page, taps pass through, the text holds no marks', geo.inPaper && geo.pe === 'none' && geo.html && geo.ce, geo);
  ok('9 “old” is underlined exactly under its letters, below them', !!geo.under && geo.under[2] > geo.word[2] && geo.under[2] - geo.word[2] < 8, geo);
  await pg.waitForTimeout(3000); s = await st();
  ok('10 the parts of speech came from the Weaver for the paragraph, kept by its text', s.tagged >= 1 && !s.busy, s);
  const tags = await lf.evaluate(() => window.LeerianaWeaveLayer.page.state().draws);
  await pg.keyboard.press('Enter'); await pg.keyboard.type('Bring the lanterns!', { delay: 20 }); await pg.waitForTimeout(3500); s = await st();
  ok('11 a new paragraph forms too, and is asked for its parts of speech on its own', s.paras === 2 && s.tagged >= 2 && s.draws > tags, s);
  const kinds = await lf.evaluate(() => { const svg = document.querySelector('svg.lrwv-pgsvg'); return { q: [...svg.querySelectorAll('text')].some(t => t.textContent === '?'), x: [...svg.querySelectorAll('text')].some(t => t.textContent === '!') }; });
  ok('12 the sentences wear their stops: a question, an exclamation', kinds.q && kinds.x, kinds);
  // only the levels the Chop Shop shows
  const lv = await lf.evaluate(() => { const W = window.LeerianaWeaveLayer; W.open(); ['word', 'phrase', 'sentence'].forEach(l => { W.act('lv:' + l); if (W.state().level === l) W.act('lv:' + l); }); W.close(); W.page.now(); const g = [...document.querySelectorAll('svg.lrwv-pgsvg > g')].map(x => +x.getAttribute('opacity')); return g; });
  ok('13 what forms follows the Chop Shop: Clause alone leaves only the brackets', lv.length === 4 && lv[1] === 1 && lv[0] === 0 && lv[2] === 0 && lv[3] === 0, lv);
  // far down a long page: only what is near the screen is drawn, and it comes as the page scrolls
  const t = await lf.evaluate(() => { const n = document.getElementById('note-content'), p = 'When the storm came, the boats that were left in the bay sank quickly, and nobody could save them.'; n.innerHTML = Array.from({ length: 200 }, (_, i) => '<div>' + (i + 1) + '. ' + p + '</div>').join(''); const t0 = performance.now(); window.LeerianaWeaveLayer.page.now(); return performance.now() - t0; });
  await lf.evaluate(() => { document.scrollingElement.scrollTop = 15000; }); await pg.waitForTimeout(700);
  const far = await lf.evaluate(() => { const svg = document.querySelector('svg.lrwv-pgsvg'), pr = svg.parentNode.getBoundingClientRect(), ys = [...svg.querySelectorAll('path')].map(p => { const m = /M[-\d.]+ ([-\d.]+)/.exec(p.getAttribute('d') || ''); return m ? +m[1] + pr.top : NaN; }).filter(y => y === y); return { on: ys.filter(y => y > 0 && y < innerHeight).length, all: ys.length }; });
  ok('14 a 200-paragraph page forms in good time, and the marks follow far down the page', t < 1500 && far.on > 20, [Math.round(t), far]);
  // on again after a reload
  // under an automated browser the writing page opens as a guest, whose saves last one visit; a real visit saves to the device, so the device's copy is set here as a visit leaves it
  const kept0 = await lf.evaluate(() => (JSON.parse(localStorage.getItem('leeriana.chopshop.v1') || '{}') || {}).page);
  await pg.evaluate(() => { const k = 'leeriana.chopshop.v1', o = JSON.parse(localStorage.getItem(k) || '{}') || {}; o.page = true; localStorage.setItem(k, JSON.stringify(o)); });
  lf = await boot(); await pg.waitForTimeout(1500); s = await st(); s.kept = kept0;
  ok('15 it stays on after the page is opened again', s.kept === true && s.on && (await lhOf()) > lh0 * 1.2, s);
  // off
  await lf.evaluate(() => window.LeerianaWeaveLayer.page.on(false)); s = await st();
  ok('16 off: the layer goes and the page is as it was', !s.on && !(await lf.$('svg.lrwv-pgsvg')) && Math.abs((await lhOf()) - lh0) < 0.5 && (await lf.evaluate(() => getComputedStyle(document.getElementById('note-content')).wordSpacing)) === '0px', s);
  await pg.screenshot({ path: path.join(OUT, 'page-off.png') });
  ok('17 no errors', errs.length === 0, errs);
  console.log('\npage glyphs: ' + (17 - fails + 1) + ' of 18 passed'); await b.close(); process.exit(fails ? 1 : 0); })();
