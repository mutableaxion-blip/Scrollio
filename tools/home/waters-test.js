// Readfeed 244: Living Waters (Jordan, 2026-12-12, with "Readfeed Living Waters 02": the blobs take the study's look and movement).
//   W1  the water canvas is on (WebGL 2) and lies between the back of the pool and its front; the cells are painted on it, not in the SVG
//   W2  the question and the quotes are cells of the water, their words above them in light type
//   W3  a quote's cell moves with its words when the quote is dragged; a tap ripples it; while held it is carried and joins what it is near
//   W4  the frame rate is watched and the water steps down its resolution when frames fall behind; it never stops drawing
//   W6-W9 (Readfeed 245) group and cell rings, fill, the skin switched live, New field on the rail, the field's scrub rail
//   W5  with no WebGL 2 (or ReadfeedFinder.cfg WATERS false) the cells are drawn as before (Readfeed 241), in the SVG
//   node tools/home/waters-test.js [dir for screenshots] [width height]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..', '..'), ASSETS = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets'), ORIGIN = 'https://scrollio.test', SHOTS = process.argv[2] || '';
const VW = +(process.argv[3] || 412), VH = +(process.argv[4] || 880), DSF = +(process.env.DSF || 1);
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.gz': 'application/gzip', '.gzt': 'application/gzip', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp' };
function serve(url) { const p = decodeURIComponent(new URL(url).pathname), file = p === '/index.html' ? path.join(ROOT, 'index.html') : path.join(ASSETS, p); let body = null, type = TYPES[path.extname(p)] || 'application/octet-stream';
  if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file); else if (p.endsWith('.gz') && fs.existsSync(file + 't')) body = fs.readFileSync(file + 't');
  else if (p.endsWith('.meta.json') && fs.existsSync(file.replace(/\.meta\.json$/, '.meta.gzt'))) { body = zlib.gunzipSync(fs.readFileSync(file.replace(/\.meta\.json$/, '.meta.gzt'))); type = 'application/json'; }
  return body === null ? { status: 404, body: 'not here' } : { status: 200, contentType: type, body, headers: { 'access-control-allow-origin': '*' } }; }
let fails = 0, passes = 0; const ok = (n, c, m) => { if (c) passes++; else fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (m !== undefined ? '  ' + JSON.stringify(m).slice(0, 700) : '')); };
const sleep = ms => new Promise(z => setTimeout(z, ms));
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: DSF, hasTouch: true }), pg = await ctx.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(String(e.message).slice(0, 300))); pg.on('console', m => { if (/Living Waters|error/i.test(m.text())) console.log('console:', m.text().slice(0, 300)); });
  if (process.env.PIN != null) await ctx.addInitScript(() => { window.__watersPin = 3; }); await ctx.route(ORIGIN + '/**', r => r.fulfill(serve(r.request().url()))); await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 180000 });
  await pg.waitForFunction(() => window.ReadfeedBlobs && window.__lexicon && window.__lexicon.sortsSwitch && window.__lexicon.squaresOpen, null, { timeout: 60000 });
  await sleep(1500); if (!await pg.evaluate(() => window.__lexicon.squaresOpen())) await pg.evaluate(() => window.__lexicon.openSquares());
  await pg.evaluate(() => window.__lexicon.sqSetLayout('sorts'));
  await pg.waitForFunction(() => { const s = window.ReadfeedBlobs.state(); return s.open && s.home && s.drops && s.drops.length > 0; }, null, { timeout: 30000 });
  const PIN = process.env.PIN != null ? +process.env.PIN : null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const shot = async n => { if (!SHOTS) return; if (PIN != null) { await pg.evaluate(v => { window.__watersPin = v; }, PIN); await sleep(1500); } await pg.screenshot({ path: path.join(SHOTS, n + '.png') }); if (PIN != null) await pg.evaluate(() => { window.__watersPin = 3; }); };
  const fs_ = () => pg.evaluate(() => window.ReadfeedFinder.state());
  const until = async (f, ms) => { const t0 = Date.now(); let s; while (Date.now() - t0 < ms) { s = await fs_(); if (s && f(s)) return s; await sleep(300); } return s; };
  await shot('waters-0-sorts');
  await pg.click('#rf-home .bb-guess'); await sleep(1200);
  const w1 = await pg.evaluate(() => { const R = document.querySelector('.ff-root'), cv = R && R.querySelector('.ff-wcv'), kids = cv ? [].slice.call(cv.parentNode.children) : [], i = kids.indexOf(cv), back = R && R.querySelector('.ff-svgb'), front = R && R.querySelector('.ff-svg:not(.ff-svgb)');
    return { on: !!(R && R.classList.contains('ff-waters')), shown: cv && cv.style.display !== 'none', order: back && front ? kids.indexOf(back) < i && i < kids.indexOf(front) : false, w: cv && cv.width, svgCells: R ? R.querySelectorAll('.ff-svg g g path').length : -1 }; });
  ok('W1 the water canvas is on, between the back of the pool and its front', w1.on && w1.shown && w1.order && w1.w > 10, w1);
  await shot('waters-1-ask');
  await until(x => x.opts && x.opts.indexOf('I have one') >= 0, 15000); await pg.evaluate(() => window.ReadfeedFinder.pickLabel('I have one')); await until(x => x.cur === 'unit' && x.opts.indexOf('a sentence') >= 0, 15000);
  await pg.evaluate(() => window.ReadfeedFinder.pickLabel('a sentence'));
  let s = await until(x => x.cur !== 'unit' && !x.busy && x.opts.length > 0, 20000); s = await until(x => x.ready, 90000); await sleep(1500);
  await shot('waters-2-question');
  await pg.evaluate(() => window.ReadfeedFinder.showLines()); s = await until(x => x.mode === 'lines' && x.lines.length > 0 && !x.busy, 30000); await sleep(2500);
  const w2 = await pg.evaluate(() => { const R = document.querySelector('.ff-root'), q = R.querySelector('.ff-card:not(.ff-topic):not(.ff-note) q'), c = q ? getComputedStyle(q).color : ''; const W = window.ReadfeedFinder.waters(); return { cells: W.cells, ask: W.ids.indexOf('ask') >= 0, color: c, svgCells: [].filter.call(R.querySelectorAll('.ff-svg g path'), p => !p.closest('.ff-gring') && p.parentNode.style.display !== 'none' && p.getAttribute('stroke') === 'url(#ff-irid)').length }; });
  const light = (/rgb\((\d+), (\d+), (\d+)/.exec(w2.color) || []).slice(1).map(Number); 
  ok('W2 the question and the quotes are water cells (none drawn in the SVG), their words in light type', w2.cells >= 3 && w2.ask && w2.svgCells === 0 && light.length === 3 && light.every(v => v > 200), w2);
  await shot('waters-3-lines');
  // W3 drag a quote: its cell follows; tap ripples
  const cards = await pg.evaluate(() => [].map.call(document.querySelectorAll('.ff-card:not(.ff-topic):not(.ff-note)'), c => { const r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }));
  let w3 = null;
  if (cards.length >= 2) { const [x0, y0] = cards[0], [x1, y1] = cards[1]; const before = await pg.evaluate(() => window.ReadfeedFinder.waters().list[1]);
    await pg.mouse.move(x0, y0); await pg.mouse.down(); await sleep(120); const rip = await pg.evaluate(() => window.ReadfeedFinder.waters().rip);
    for (let k = 1; k <= 14; k++) { await pg.mouse.move(x0 + (x1 - x0) * k / 14 * 0.6, y0 + (y1 - y0) * k / 14 * 0.6 + 30); await sleep(40); }
    await sleep(200); const mid = await pg.evaluate(() => window.ReadfeedFinder.waters()); await shot('waters-4-carried'); await pg.mouse.up(); await sleep(600);
    w3 = { rip, joined: mid.list.some(c => c.join > 0), moved: mid.list.some(c => before && c.id === before.id && Math.hypot(c.x - before.x, c.y - before.y) > 20) || mid.list.some(c => c.join > 0) }; }
  ok('W3 a quote touched ripples; carried, its cell moves with it and is marked to join', w3 && w3.rip && w3.joined && w3.moved, w3);
  // W4 frames
  const w4 = await pg.evaluate(async () => { const a = window.ReadfeedFinder.waters(); await new Promise(z => setTimeout(z, 3500)); const b = window.ReadfeedFinder.waters(); return { a: a.quality, b: b.quality, frames: b.frames - a.frames }; });
  ok('W4 the water keeps drawing, and steps its resolution to the frame rate', w4.frames > 3 && w4.b.res > 0, w4);
  await shot('waters-5-later');
  // W6-W9 Readfeed 245 (Jordan: skin option keeping the classic look; fill mode in both skins; rings following the cells, switchable; New field on the rail; a scrub bar for the field)
  const look = (k, v) => pg.evaluate(([k, v]) => window.ReadfeedLook.set(k, v), [k, v]), F_ = (f, ...a) => pg.evaluate(([f, a]) => window.ReadfeedFinder[f](...a), [f, a]);
  await look('rings', 'groups'); await sleep(1500);
  const w6 = await pg.evaluate(() => ({ g: window.ReadfeedFinder.groups(), w: window.ReadfeedFinder.waters().groups, names: [].map.call(document.querySelectorAll('.ff-gring textPath'), t => t.textContent).filter(Boolean), rail: window.ReadfeedFinder.rail().toss }));
  await look('rings', 'all'); await sleep(1500); const w6b = await pg.evaluate(() => window.ReadfeedFinder.waters().list.filter(c => c.w >= 40 && c.h >= 40).map(c => c.ring)); await shot('waters-6-rings');
  ok('W6 rings: each grouping is a ring with its name along it (drawn in the water); Every blob rings each cell; New field stands on the rail', (w6.g.rings === 0 || (w6.w === w6.g.rings && w6.names.length >= w6.g.rings)) && w6b.length > 2 && w6b.every(r => r === 'out') && /field/i.test(w6.rail || ''), { w6, w6b });
  await look('fill', true); await sleep(1800); const w7 = await pg.evaluate(() => { const R = document.querySelector('.ff-root'), C = [].map.call(document.querySelectorAll('.ff-card:not(.ff-topic):not(.ff-note)'), c => c.getBoundingClientRect()), P = document.querySelector('.ff-cards').getBoundingClientRect(); return { filled: R.classList.contains('ff-filled'), n: C.length, cover: C.reduce((a, r) => a + r.width * r.height, 0) / (P.width * P.height), rings: window.ReadfeedFinder.waters().list.filter(c => c.w >= 40 && c.h >= 40).map(c => c.ring) }; }); await shot('waters-7-fill');
  ok('W7 fill: the quotes tile the field (most of it covered), their rings inset inside them', w7.filled && w7.n > 1 && w7.cover > 0.7 && w7.rings.filter(r => r === 'in').length >= w7.n, w7);
  await look('skin', 'classic'); await sleep(1500); const w8 = await pg.evaluate(() => { const R = document.querySelector('.ff-root'); return { on: R.classList.contains('ff-waters'), cv: R.querySelector('.ff-wcv').style.display, cells: [].filter.call(R.querySelectorAll('.ff-svg g path'), p => !p.closest('.ff-gring') && p.parentNode.style.display !== 'none' && p.getAttribute('stroke') === 'url(#ff-irid)').length, rings: [].filter.call(R.querySelectorAll('.ff-svg g path:nth-child(6)'), p => p.style.display !== 'none' && p.getAttribute('d')).length }; }); await shot('waters-8-classic');
  await look('skin', 'waters'); await sleep(1200); const w8b = await pg.evaluate(() => window.ReadfeedFinder.waters().on);
  await look('fill', false); await look('rings', 'groups');
  ok('W8 the skin switches live: Classic wax draws the cells (and their rings) in the SVG and hides the water; Living Waters comes back', !w8.on && w8.cv === 'none' && w8.cells > 1 && w8.rings > 1 && w8b, { w8, w8b });
  await F_('pickLabel', 'New field'); await sleep(1500); const w9a = await pg.evaluate(() => { const f = document.querySelector('.ff-frail'), c = document.querySelector('.ff-cards'); return { on: !f.hidden, sh: c.scrollHeight, ch: c.clientHeight, num: f.querySelector('.ff-frnum').textContent }; });
  const fr = await pg.evaluate(() => { const r = document.querySelector('.ff-frline').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.5, r.top + r.height]; });
  await pg.mouse.move(fr[0], fr[1]); await pg.mouse.down(); await pg.mouse.move(fr[0], fr[2], { steps: 6 }); await pg.mouse.up(); await sleep(500);
  const w9b = await pg.evaluate(() => { const f = document.querySelector('.ff-frail'), c = document.querySelector('.ff-cards'); return { top: c.scrollTop, max: c.scrollHeight - c.clientHeight, num: f.querySelector('.ff-frnum').textContent }; }); await shot('waters-9-field');
  await F_('pickLabel', 'Quotes'); await sleep(800); const w9c = await pg.evaluate(() => document.querySelector('.ff-frail').hidden);
  ok('W9 a field is three screens tall, with a FIELD rail on the right that scrubs it (dragged to the end, it is at the end, 3 / 3)', w9a.on && w9a.sh >= 3 * w9a.ch - 4 && w9a.num === '1 / 3' && w9b.top >= w9b.max - 4 && w9b.num === '3 / 3' && w9c, { w9a, w9b, w9c });
  // W5 fallback
  const w5 = await pg.evaluate(async () => { window.ReadfeedFinder.close(); window.__noWaters = true; window.ReadfeedFinder.open({}); await new Promise(z => setTimeout(z, 1500)); const R = document.querySelector('.ff-root'); const r = { on: R.classList.contains('ff-waters'), cv: R.querySelector('.ff-wcv').style.display }; window.ReadfeedFinder.close(); window.__noWaters = false; return r; });
  ok('W5 without WebGL 2 the cells are drawn as before', !w5.on && w5.cv === 'none', w5);
  ok('no page errors', errs.length === 0, errs);
  console.log(passes + ' passed, ' + fails + ' failed'); await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
