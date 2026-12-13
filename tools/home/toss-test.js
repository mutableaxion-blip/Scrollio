// Readfeed 229: the sort drops' living look, and tossing a drop off the screen (Jordan, 2026-12-10: "enable to toss blobs off the
// screen like in the pool"). The page is served as the other suites in this folder serve it.
//   L1  the pool is painted on its canvas: the canvas fills the glass, and a drop's centre is neither white nor the liquid's colour
//   L2  the drops move: a drop's ellipse is somewhere else a second later, and its name has gone with it
//   X1  a drop dragged to the glass's edge leaves the screen: one drop fewer, the others the size they were, the chip says one is out
//   X2  what is tossed is kept: the same screen opened again is still one drop short
//   X3  the chip brings it back
//   X4  a drop dragged a little and let go stays where it is put (Readfeed 230; it came back before), and is not opened
//   X5  a drop thrown fast toward an edge flies out by itself
//   X6  the last drop of a screen cannot be tossed
//   N1-N5  a last kind opens its lines as drops, each with its number; arrows on and back (Readfeed 231; one drop for more before); a tap reads the line in its book; back returns to the lines, then the kinds
//   B1-B6  the books and the kinds of book that hold the lines, as drops: any number chosen, the lines drawn from those alone
//   node tools/home/toss-test.js [dir for screenshots]      Needs Playwright (NODE_PATH to where it is installed).
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..', '..'), ASSETS = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets'), ORIGIN = 'https://scrollio.test', SHOTS = process.argv[2] || '';
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.gz': 'application/gzip', '.gzt': 'application/gzip', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp' };
function serve(url) { const p = decodeURIComponent(new URL(url).pathname), file = p === '/index.html' ? path.join(ROOT, 'index.html') : path.join(ASSETS, p); let body = null, type = TYPES[path.extname(p)] || 'application/octet-stream';
  if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file); else if (p.endsWith('.gz') && fs.existsSync(file + 't')) body = fs.readFileSync(file + 't');
  else if (p.endsWith('.meta.json') && fs.existsSync(file.replace(/\.meta\.json$/, '.meta.gzt'))) { body = zlib.gunzipSync(fs.readFileSync(file.replace(/\.meta\.json$/, '.meta.gzt'))); type = 'application/json'; }
  return body === null ? { status: 404, body: 'not here' } : { status: 200, contentType: type, body, headers: { 'access-control-allow-origin': '*' } }; }
let fails = 0, passes = 0; const ok = (n, c, m) => { if (c) passes++; else fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (m !== undefined ? '  ' + JSON.stringify(m).slice(0, 600) : '')); };
const sleep = ms => new Promise(z => setTimeout(z, ms));
(async () => { const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 412, height: 900 }, deviceScaleFactor: 2, hasTouch: true }), pg = await ctx.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(String(e.message).slice(0, 300)));
  await ctx.route(ORIGIN + '/**', r => r.fulfill(serve(r.request().url()))); await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 180000 });
  await pg.waitForFunction(() => window.ReadfeedBlobs && window.__lexicon && window.__lexicon.sortsSwitch && window.__lexicon.squaresOpen, null, { timeout: 60000 });
  await sleep(1500); if (!await pg.evaluate(() => window.__lexicon.squaresOpen())) await pg.evaluate(() => window.__lexicon.openSquares());
  await pg.evaluate(() => window.__lexicon.sqSetLayout('sorts'));
  const up = () => pg.waitForFunction(() => { const s = window.ReadfeedBlobs.state(); return s.open && s.home && s.drops && s.drops.length > 0; }, null, { timeout: 30000 });
  await up();
  const st = () => pg.evaluate(() => { const B = window.ReadfeedBlobs, s = B.state(), R = B.root(), r = R.querySelector('.bb-svg').getBoundingClientRect(), chip = R.querySelector('.bb-untoss');
    return { path: s.path, live: s.live, tossed: s.tossed, W: s.W, H: s.H, box: [r.left, r.top, r.width, r.height], chip: chip && !chip.hidden ? chip.textContent : '',
      drops: s.drops.map(d => ({ key: d.key, x: d.cx, y: d.cy, r: d.rr, gx: d.gx, gy: d.gy, fused: d.fused, mark: d.mark, parts: d.parts, pz: d.pz })) }; });
  const at = (s, d, dx, dy) => [s.box[0] + (d.x + (d.gx || 0) + (dx || 0)) * s.box[2] / s.W, s.box[1] + (d.y + (d.gy || 0) + (dy || 0)) * s.box[3] / s.H];   /* Readfeed 230: a drop is where it was put */
  const tap = async key => { const s = await st(), d = s.drops.find(x => x.key === key), p = at(s, d); await pg.mouse.click(p[0], p[1]); await sleep(900); };
  const drag = async (key, to, steps, wait) => { const s = await st(), d = s.drops.find(x => x.key === key), p = at(s, d); await pg.mouse.move(p[0], p[1]); await pg.mouse.down();
    for (let i = 1; i <= steps; i++) { await pg.mouse.move(p[0] + (to[0] - p[0]) * i / steps, p[1] + (to[1] - p[1]) * i / steps); if (wait) await sleep(wait); } await pg.mouse.up(); };
  await tap('s'); await tap('SF.q'); let s0 = await st();
  ok('the walk stands on Sentences › Questions', s0.path.join('/') === 's/SF.q' && s0.drops.length > 3, s0.path);
  // L1
  await sleep(1500);
  const cvs = await pg.evaluate(() => { const R = window.ReadfeedBlobs.root(), c = R.querySelector('.bb-cv'), p = R.querySelector('.bb-pool').getBoundingClientRect(), r = c.getBoundingClientRect(); return { w: c.width, h: c.height, fits: Math.abs(r.width - p.width) < 1 && Math.abs(r.height - p.height) < 1 }; });
  const shot = require('zlib'), png = await pg.screenshot(), big = s0.drops.slice().sort((a, b) => b.r - a.r)[0];
  const pix = await pg.evaluate(async ([b64, pts]) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
    return pts.map(p => [].slice.call(g.getImageData(Math.round(p[0] * 2), Math.round(p[1] * 2), 1, 1).data, 0, 3)); }, [png.toString('base64'), [at(s0, big), at(s0, big, big.r * 0.55, big.r * 0.5), [s0.box[0] + 4, s0.box[1] + 4]]]);
  const far = (a, c) => Math.abs(a[0] - c[0]) + Math.abs(a[1] - c[1]) + Math.abs(a[2] - c[2]);
  ok('L1 the pool is painted on its canvas, and a drop is neither white nor the liquid', s0.live && cvs.fits && cvs.w > 400 && far(pix[1], [255, 255, 255]) > 60 && far(pix[1], pix[2]) > 60, { cvs, pix });
  // L2
  const where = () => pg.evaluate(() => { const R = window.ReadfeedBlobs.root(); return { e: [].map.call(R.querySelectorAll('.bb-svg ellipse'), e => e.getAttribute('cx') + ',' + e.getAttribute('cy')).slice(0, 6).join(' '), t: (R.querySelector('.bb-svg text') || { parentNode: { getAttribute() { return ''; } } }).parentNode.getAttribute('transform') }; });
  const w0 = await where(); await sleep(1200); const w1 = await where();
  ok('L2 the drops move, and a name goes with its drop', w0.e !== w1.e && w0.t !== w1.t && /translate/.test(w1.t || ''), [w0, w1]);
  if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, 'living-questions.png') });
  // Readfeed 230, the spirits. P1: the drops are the SVG's own flat wax under the goo. P2: a question pulls itself into its mark at a touch
  // (a hold's start, let go by a small move, so nothing is opened) and melts back. P3: a drop put into another has joined it. P4: a kind carries a pattern.
  const sp0 = await pg.evaluate(() => { const R = window.ReadfeedBlobs.root(), g = R.querySelector('.bb-svg g[filter]'); return { goo: !!g, shown: g ? g.getAttribute('fill-opacity') !== '0' : false, n: g ? g.querySelectorAll('ellipse').length : 0 }; });
  const wa0 = await pg.evaluate(() => window.ReadfeedBlobs.waters ? window.ReadfeedBlobs.waters() : { on: false });   /* Readfeed 244: with WebGL 2 the drops and their parts are Living Waters bodies instead */
  if (wa0.on) ok('P1 the drops are Living Waters bodies, with their parts', wa0.n >= s0.drops.length && wa0.parts > 0, wa0);
  else ok('P1 the drops are flat wax under the goo, with their parts', sp0.goo && sp0.shown && sp0.n > s0.drops.length, sp0);
  const bigq = s0.drops.slice().sort((a, b) => b.r - a.r)[0], pq = at(s0, bigq);
  await pg.mouse.move(pq[0], pq[1]); await pg.mouse.down(); await sleep(60); await pg.mouse.move(pq[0] + 14, pq[1]); await pg.mouse.move(pq[0], pq[1]); await pg.mouse.up(); await sleep(1500);
  let sq = await st(); const m1 = (sq.drops.find(d => d.key === bigq.key) || {}).mark; if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, 'spirit-question-mark.png') });
  let m2 = 1; for (let i = 0; i < 24 && m2 > 0.05; i++) { await sleep(500); sq = await st(); m2 = (sq.drops.find(d => d.key === bigq.key) || {}).mark; }   /* it also makes its mark by itself now and then, so it is watched until it has melted */
  ok('P2 a question touched makes its mark of itself, and melts back, unopened', m1 > 0.9 && m2 <= 0.05 && sq.path.join('/') === 's/SF.q', { formed: m1, later: m2 });
  ok('P4 a kind carries a pattern of light in its own colour', sq.drops.filter(d => d.parts > 0).length > 0, sq.drops.map(d => d.parts));
  const two = sq.drops.slice().sort((a, b) => a.r - b.r).slice(2, 4), pa = at(sq, two[1]);
  await drag(two[0].key, [pa[0] + 4, pa[1] + 4], 30, 40); await sleep(600); sq = await st(); const fz = sq.drops.find(d => d.key === two[0].key) || {};
  ok('P3 a drop put into another has joined it, and stays there', fz.fused >= 1 && sq.drops.length === s0.drops.length && sq.path.join('/') === 's/SF.q', { fused: fz.fused, gx: fz.gx, gy: fz.gy });
  if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, 'spirit-fused.png') });
  // P5: two fingers on a drop, parting, draw it larger with its name; closing, smaller; it is not opened (real touch points, through the browser's own input)
  { const cdp = await ctx.newCDPSession(pg), s1 = await st(), bq = s1.drops.slice().sort((a, b) => b.r - a.r)[1], c = at(s1, bq);
    const touch = (type, half) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: c[0] - half, y: c[1], id: 1 }, { x: c[0] + half, y: c[1], id: 2 }] });
    const pinch = async (from, to) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c[0] - from, y: c[1], id: 1 }] }); await sleep(40); await touch('touchStart', from); for (let i = 1; i <= 8; i++) { await touch('touchMove', from + (to - from) * i / 8); await sleep(30); } await touch('touchEnd'); await sleep(400); };
    await pinch(20, 36); let s2 = await st(); const zUp = (s2.drops.find(d => d.key === bq.key) || {}).pz; if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, 'spirit-pinched-larger.png') });
    await pinch(40, 16); s2 = await st(); const zDn = (s2.drops.find(d => d.key === bq.key) || {}).pz;
    ok('P5 a reverse pinch draws a drop larger and a pinch smaller, and neither opens it', zUp > 1.5 && zDn < zUp * 0.6 && s2.path.join('/') === 's/SF.q' && s2.drops.length === s1.drops.length, { larger: zUp, thenSmaller: zDn, path: s2.path }); }
  // the other screens, for the pictures: back to the top one step at a time, then down again by taps
  const top = async () => { for (let i = 0; i < 6 && (await st()).path.length; i++) { await pg.click('#rf-home .bb-back'); await sleep(700); } };
  if (SHOTS) { await pg.click('#rf-home .bb-back'); await sleep(900); await pg.screenshot({ path: path.join(SHOTS, 'spirit-sentences.png') });
    await top(); await pg.screenshot({ path: path.join(SHOTS, 'spirit-sizes.png') });
    await tap('w'); await sleep(500); await pg.screenshot({ path: path.join(SHOTS, 'spirit-words.png') });
    await top(); await tap('c'); await sleep(500); await pg.screenshot({ path: path.join(SHOTS, 'spirit-clauses.png') });
    await top(); await tap('s'); await tap('SF.q'); }
  // X4: a small drag, let go
  const small = s0.drops.slice().sort((a, b) => a.r - b.r)[1], p0 = at(s0, small);
  await drag(small.key, [p0[0] + 40, p0[1] + 30], 6, 20); await sleep(1500); let s = await st();
  const put = s.drops.find(d => d.key === small.key) || {};
  ok('X4 a drop dragged a little stays where it is put (Readfeed 230), and is not opened', s.path.join('/') === 's/SF.q' && s.drops.length === s0.drops.length && s.tossed === 0 && Math.hypot(put.gx, put.gy) > 20, { path: s.path, n: s.drops.length, gx: put.gx, gy: put.gy });
  // X1: dragged out over the right edge
  await drag(small.key, [s0.box[0] + s0.box[2] - 4, p0[1] + 30], 10, 25); if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, 'toss-burst.png') });
  await sleep(1200); s = await st();
  const same = s.drops.every(d => { const o = s0.drops.find(x => x.key === d.key); return o && Math.abs(o.r - d.r) < 0.01; });
  ok('X1 a drop dragged past the edge leaves: one fewer, the rest the size they were, the chip says so', s.drops.length === s0.drops.length - 1 && !s.drops.find(d => d.key === small.key) && same && s.tossed === 1 && /1 tossed out/.test(s.chip), { n: s.drops.length, chip: s.chip, same });
  if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, 'toss-after.png') });
  // X2: kept
  await pg.click('#rf-home .bb-back'); await sleep(700); const up1 = await st(); await tap('SF.q'); s = await st();
  ok('X2 what is tossed is kept by screen: the family above is whole, this screen is still one short', up1.tossed === 0 && up1.chip === '' && s.drops.length === s0.drops.length - 1 && s.tossed === 1, { above: up1.tossed, here: s.tossed });
  // X5: thrown fast toward the left edge, let go inside the glass
  const mid = s.drops.slice().sort((a, b) => b.x - a.x)[0], pm = at(s, mid);   /* the drop furthest right, flicked left and let go well inside the glass */
  await drag(mid.key, [Math.max(s.box[0] + 40, pm[0] - 300), pm[1]], 2, 0); await sleep(2200); let s5 = await st();
  ok('X5 a drop thrown fast flies out by itself', s5.tossed === 2 && !s5.drops.find(d => d.key === mid.key), { tossed: s5.tossed, chip: s5.chip });
  // X3: the chip
  await pg.click('#rf-home .bb-untoss'); await sleep(900); s = await st();
  ok('X3 the chip brings them back', s.drops.length === s0.drops.length && s.tossed === 0 && s.chip === '' && await pg.evaluate(k => !JSON.parse(localStorage.getItem(k) || '{}')['s/SF.q'], await pg.evaluate(() => window.ReadfeedBlobs.cfg.LIVE.TOSS_KEY)), { n: s.drops.length, chip: s.chip });
  // X6: the last drop stays
  for (const d of s.drops.slice(1)) { const q = await st(), e = q.drops.find(x => x.key === d.key); if (!e) continue; const pe = at(q, e); await drag(d.key, [q.box[0] + 3, pe[1]], 8, 15); await sleep(700); }
  let s6 = await st(); const last = s6.drops[0], pl = at(s6, last); await drag(last.key, [s6.box[0] + 3, pl[1]], 8, 15); await sleep(1500); s6 = await st();
  ok('X6 the last drop of a screen cannot be tossed', s6.drops.length === 1 && s6.tossed === s0.drops.length - 1, { n: s6.drops.length, tossed: s6.tossed });
  await pg.click('#rf-home .bb-untoss'); await sleep(600);
  // N: drops down to the single line (a leaf kind opens its lines)
  const ln = () => pg.evaluate(() => { const s = window.ReadfeedBlobs.state(), r = document.querySelector('#reader'); return { path: s.path, head: s.head, lines: s.lines, reader: !!(r && r.getClientRects().length), drops: s.drops.map(d => ({ key: d.key, label: d.label })) }; });
  const leaf = (await st()).drops.map(d => d.key).find(k => k === 'SF.q.3') || (await st()).drops[0].key;
  await tap(leaf); await sleep(2500); const n1 = await ln(), L1 = n1.drops.filter(d => /^~line:/.test(d.key));
  const lbl = n => n.drops.filter(d => /^~line:/.test(d.key)).map(d => d.label).join('|'), has = (n, k) => n.drops.some(d => d.key === k);
  ok('N1 a tap on a last kind opens its lines as drops, each named by how its line begins and numbered in its section (Readfeed 231), with an arrow on and none back yet',
    !!n1.lines && L1.length >= 2 && L1.length <= 10 && L1.every(d => d.label && !/[<>]/.test(d.label)) && has(n1, '~nav:next') && !has(n1, '~nav:prev') && !has(n1, '~more') && /of/.test(n1.head || '') &&
    n1.lines.nums.length === L1.length && n1.lines.nums.every(g => Number.isInteger(g) && g >= 0 && g < n1.lines.n) && new Set(n1.lines.nums).size === L1.length, { head: n1.head, lines: n1.lines, drops: n1.drops.slice(0, 4) });
  const shown = await pg.evaluate(() => [].map.call(window.ReadfeedBlobs.root().querySelectorAll('.bb-svg text[data-role="count"]'), t => t.textContent).filter(t => /^No\. /.test(t)));
  ok('N1b the numbers are written on the drops', shown.length >= Math.min(3, L1.length), shown.slice(0, 4));
  if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, 'lines.png') });
  await tap('~nav:next'); await sleep(2000); const n2 = await ln();
  ok('N2 the arrow on brings other lines, and now there is an arrow back', !!n2.lines && lbl(n2) !== lbl(n1) && has(n2, '~nav:prev') && has(n2, '~nav:next'), n2.drops.slice(0, 3));
  await tap('~nav:prev'); await sleep(2000); const n2b = await ln();
  ok('N2b the arrow back brings the lines before, with their numbers', lbl(n2b) === lbl(n1) && n2b.lines.nums.join() === n1.lines.nums.join() && !has(n2b, '~nav:prev'), n2b.lines.nums);
  // B: the books and the kinds of book as drops, any number chosen
  await tap('~nav:books'); await sleep(900); const b1 = await ln(), bk = b1.drops.filter(d => /^~book:/.test(d.key));
  ok('B1 the books that hold these lines stand as drops', b1.lines.view === 'books' && bk.length >= 2 && bk.every(d => d.label) && has(b1, '~nav:lines'), { head: b1.head, drops: bk.slice(0, 4) });
  await tap(bk[0].key); await tap(bk[1].key); await sleep(400); const b2 = await ln(); if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, 'lines-books.png') });
  ok('B2 a tap takes a book, and a second book with it', b2.lines.books.length === 2 && b2.lines.view === 'books' && has(b2, '~nav:clear'), { books: b2.lines.books, head: b2.head });
  await tap('~nav:lines'); await sleep(2500); const b3 = await ln(), from = await pg.evaluate(() => { const B = window.ReadfeedBlobs; return (B.linesNow ? B.linesNow() : []).map(it => String(it.key)); });
  ok('B3 the lines are then drawn from those books alone, and keep their numbers in the whole section', b3.lines.view === 'lines' && from.length >= 1 && from.every(k => b2.lines.books.indexOf(k) >= 0) && b3.lines.n < n1.lines.n && b3.lines.nums.every(g => Number.isInteger(g)), { n: b3.lines.n, of: n1.lines.n, from, nums: b3.lines.nums });
  if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, 'lines-two-books.png') });
  await tap('~nav:genres'); await sleep(900); const g1 = await ln(), gs = g1.drops.filter(d => /^~genre:/.test(d.key)); if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, 'lines-genres.png') });
  ok('B4 the kinds of book stand as drops too', g1.lines.view === 'genres' && gs.length >= 2, gs.slice(0, 8));
  await tap(gs[gs.length - 1].key); await sleep(300); await tap('~nav:clear'); await sleep(400); const g2 = await ln();
  ok('B5 one drop lets every choice go', g2.lines.books.length === 0 && g2.lines.genres.length === 0 && !has(g2, '~nav:clear'), { books: g2.lines.books, genres: g2.lines.genres });
  await tap('~nav:lines'); await sleep(2500); await tap('~nav:next'); await sleep(2000); const n2c = await ln();
  ok('B6 with nothing chosen the lines are the whole section again', n2c.lines.n === n1.lines.n && lbl(n2c) === lbl(n2), { n: n2c.lines.n });
  await tap('~line:0'); await sleep(3000); const n3 = await ln();
  ok('N3 a tap on a line reads it in its book', n3.reader, { reader: n3.reader });
  await pg.evaluate(() => window.__scrollioBack()); await sleep(2500); const n4 = await ln();
  ok('N4 back from the book returns to the same lines', !n4.reader && !!n4.lines && lbl(n4) === lbl(n2), { lines: n4.lines, drops: n4.drops.slice(0, 3) });
  await pg.evaluate(() => window.__scrollioBack()); await sleep(1500); const n5 = await ln();
  ok('N5 back again returns to the kinds', !n5.lines && n5.path.join('/') === 's/SF.q' && n5.drops.length === s0.drops.length, { path: n5.path, n: n5.drops.length });
  ok('no error was thrown on the page', errs.length === 0, errs);
  console.log(fails ? fails + ' FAILED, ' + passes + ' passed' : 'all passed (' + passes + ')'); await b.close(); process.exit(fails ? 1 : 0); })();
