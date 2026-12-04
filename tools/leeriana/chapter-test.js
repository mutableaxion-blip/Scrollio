// Chapter mode in the Chop Shop: the checks of tools/leeriana/CHAPTER-MODE.md, in a real browser with touch input. Needs Playwright.
// The dead zone's hit-test comes first: the scrub bar must never take a press that began in the zone.
//   node tools/leeriana/chapter-test.js              every group, on a 412 x 900 screen
//   VW=320 VH=568 node tools/leeriana/chapter-test.js   another screen
//   ONLY=zone,feed node tools/leeriana/chapter-test.js  some groups: zone, feed, hop, scrub, look, modes, book
//   OUT=<folder>   where the screenshots go (default: the system's temp folder, chapter-test)
//   SRV=<folder>   serve index.html (with the writing page inside it), works/ and figs/ from one folder instead of the repo
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..', '..'), ASSETS = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets'), SRV = process.env.SRV || '', OUT = process.env.OUT || path.join(require('os').tmpdir(), 'chapter-test'), ORIGIN = 'https://scrollio.test';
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
const CHS = [
  ['Chapter 1', 'The house stood at the end of the lane. Nobody had lived in it for years. Who would want to? The windows were dark, and the garden had gone wild. Look at the gate! It hung by one hinge. A cat slept on the wall. The rain began before noon.'],
  ['Chapter 2', 'She came on a Tuesday. The driver set down her trunk, took his money, and left without a word. She stood in the road for a long time, because the key that the lawyer had sent her, which was old and heavy, would not turn, although she tried it with both hands, and the door stayed shut. Was this the place? It was. Open it, she said to herself. The lock gave at last.'],
  ['Chapter 3', 'Inside it was cold. Dust lay on the table. She lit the stove and sat down. What a silence! Tomorrow she would begin. The cat watched her from the sill.']
];
let fails = 0; const ok = (name, cond, more) => { if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (more !== undefined ? '  ' + (typeof more === 'string' ? more : JSON.stringify(more)) : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 2, hasTouch: true }); const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push('top: ' + String(e.message).slice(0, 300)));
  await pg.route(ORIGIN + '/**', route => route.fulfill(serve(route.request().url())));
  await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 120000 });
  await pg.waitForFunction(() => window.__lexicon && window.__lexicon.wrOpen && window.ReadfeedWeaverGloss, null, { timeout: 60000 });
  if (await pg.$('#squares .sq-enter')) { await pg.click('#squares .sq-enter'); await pg.waitForTimeout(800); }
  await pg.waitForTimeout(2000);
  await pg.evaluate(() => window.__lexicon.wrOpen([]));
  let lf = null;
  for (let i = 0; i < 100; i++) {
    const fe = await pg.$('#write iframe'); lf = fe ? await fe.contentFrame() : null;   // the writing page: the frame Readfeed fills from its own file
    if (lf) { const good = await lf.evaluate(() => !!(window.LeerianaReadfeed && document.getElementById('note-content') && window.LeerianaWeaveLayer)).catch(() => false); if (good) break; }
    await pg.waitForTimeout(200);
  }
  pg.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text().slice(0, 300)); });
  await pg.waitForTimeout(2500);
  await lf.evaluate(chs => { const n = document.getElementById('note-content'); n.innerHTML = chs.map(c => '<h2>' + c[0] + '</h2><p>' + c[1] + '</p>').join(''); n.dispatchEvent(new Event('input', { bubbles: true })); }, CHS);
  await pg.waitForTimeout(600);
  await lf.evaluate(() => { try { const k = 'leeriana.chopshop.v1', o = JSON.parse(localStorage.getItem(k) || '{}'); o.chapter = false; o.live = false; localStorage.setItem(k, JSON.stringify(o)); } catch (e) {} });
  await lf.evaluate(() => window.LeerianaWeaveLayer.open()); await pg.waitForTimeout(1800);
  const fr = await (await pg.$('#write iframe')).boundingBox();
  const cdp = await ctx.newCDPSession(pg);
  const st = () => lf.evaluate(() => window.LeerianaWeaveLayer.chapter.state());
  const zone = (x, y) => lf.evaluate(p => window.LeerianaWeaveLayer.chapter.zone(p[0], p[1]), [x, y]);
  const under = (x, y) => lf.evaluate(p => { const e = document.elementFromPoint(p[0], p[1]); return e ? (e.closest('.mpm') ? 'mpm' : e.closest('.chb.cur') ? 'box' : e.closest('.bd') ? 'bd' : e.className || e.tagName) : ''; }, [x, y]);
  const wait = ms => pg.waitForTimeout(ms);
  // one finger: down at the first point, through the others (each after its own wait), up after `hold`
  const touch = async (pts, hold) => { const P = pts.map(p => ({ x: fr.x + p[0], y: fr.y + p[1], w: p[2] || 0 }));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: P[0].x, y: P[0].y, id: 1 }] });
    for (let i = 1; i < P.length; i++) { if (P[i].w) await wait(P[i].w); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: P[i].x, y: P[i].y, id: 1 }] }); }
    if (hold) await wait(hold); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const tap = (x, y) => touch([[x, y]], 30);
  const line = (x0, y0, x1, y1, steps, ms) => { const o = [[x0, y0]]; for (let i = 1; i <= steps; i++) o.push([x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps, ms / steps]); return o; };
  const shot = n => pg.screenshot({ path: OUT + '/chapter-' + n + (TAG ? '-' + TAG : '') + '.png' });
  const go = (i, k) => lf.evaluate(a => window.LeerianaWeaveLayer.chapter.go(a[0], a[1]), [i, k || 0]).then(() => wait(250));
  const want = n => !ONLY.length || ONLY.includes(n);

  // into Chapter mode by the bar's own button
  const mdBtn = await lf.$('#lrwv .md [data-do="md:chapter"]'); const mb = await mdBtn.boundingBox(); await tap(mb.x - fr.x + mb.width / 2, mb.y - fr.y + mb.height / 2); await wait(900);
  let s = await st();
  ok('0 Chapter mode on by the mode bar', s.on && s.n === 3, { n: s.n, titles: s.titles, counts: s.counts, geo: s.geo, over: s.over });
  const name = await lf.evaluate(() => ({ title: document.querySelector('#lrwv .hd .ttl u').textContent, aria: document.querySelector('#lrwv').getAttribute('aria-label'), bar: document.querySelector('#lrwv .md').textContent, fam: document.querySelectorAll('#lrwv .fm [data-do]').length, lv: document.querySelectorAll('#lrwv .lv [data-do]').length, lg: document.querySelector('#lrwv .lg').textContent.slice(0, 40) }));
  ok('0b the name on the page is Chop Shop; bars and legend stand', name.title === 'Chop Shop' && name.aria === 'Chop Shop' && name.fam > 3 && name.lv === 5 && !!name.lg, name);
  await shot('1-open');

  if (want('zone')) {
    // ── 1 · the dead zone's hit-test priority ──
    s = await st(); const B = s.box, M = s.bar, R = s.stageRect;
    console.log('rects', JSON.stringify({ box: B, bar: M, stage: R }));
    const pts = { 'bar middle': [M.x + M.w / 2, M.y + M.h / 2, 'scrub', 'mpm'], 'one px left of the bar': [M.x - 1, M.y + M.h / 2, 'dead', 'bd'], 'strip between box and bar': [(B.x + B.w + M.x) / 2, B.y + B.h / 2, 'dead', 'bd'],
      'over the bar, in the top band': [M.x + M.w / 2, M.y - 12, 'dead', 'bd'], 'under the bar, in the bottom band': [M.x + M.w / 2, M.y + M.h + 12, 'dead', 'bd'], 'right of the bar, the last px': [R.x + R.w - 1, B.y + 40, 'dead', 'bd'],
      'top band': [R.x + R.w / 2, (R.y + B.y) / 2, 'dead', 'bd'], 'bottom band': [R.x + R.w / 2, (B.y + B.h + R.y + R.h) / 2, 'dead', 'bd'], 'left strip': [B.x / 2, B.y + B.h / 2, 'dead', 'bd'], 'box middle': [B.x + B.w / 2, B.y + B.h / 2, 'box', 'box'], 'box, a px inside its right edge': [B.x + B.w - 1, B.y + B.h / 2, 'box', 'box'] };
    for (const k of Object.keys(pts)) { const p = pts[k], z = await zone(p[0], p[1]), u = await under(p[0], p[1]); ok('1a zone at ' + k, z === p[2] && u === p[3], { zone: z, under: u, want: p[2] }); }
    ok('1b bar and box do not overlap; the bar stands beside the box', M.x >= B.x + B.w && M.y >= B.y && M.y + M.h <= B.y + B.h + 1, { gapPx: M.x - (B.x + B.w) });
    // real presses
    await go(0, 0); let a = await st();
    await tap(M.x + M.w / 2, M.y + M.h * 0.8); await wait(500); let z = await st();
    ok('1c a tap on the bar scrubs and does not hop', z.cur === a.cur && z.st > a.st + 20, { cur: [a.cur, z.cur], st: [a.st, z.st] });
    await go(0, 0); a = await st(); await tap((B.x + B.w + M.x) / 2, B.y + B.h / 2); await wait(700); z = await st();
    ok('1d a tap in the strip between box and bar hops and does not scrub', z.cur === a.cur + 1 && z.ats[a.cur] === a.ats[a.cur], { cur: [a.cur, z.cur], at: [a.ats[a.cur], z.ats[a.cur]] });
    await go(0, 0); a = await st(); await tap(M.x + M.w / 2, M.y - 12); await wait(700); z = await st();
    ok('1e a tap right over the bar (top band) hops', z.cur === a.cur + 1, { cur: [a.cur, z.cur] });
    await go(0, 0); a = await st(); await tap(M.x + M.w / 2, M.y + M.h + 12); await wait(700); z = await st();
    ok('1f a tap right under the bar (bottom band) hops', z.cur === a.cur + 1, { cur: [a.cur, z.cur] });
    // a drag that begins in the zone and runs over the bar stays the zone's
    await go(0, 2); a = await st(); const sx = (B.x + B.w + M.x) / 2;
    await touch(line(sx, B.y + B.h * 0.7, M.x + M.w / 2, B.y + B.h * 0.25, 12, 360), 120); await wait(800); z = await st();
    ok('1g a drag from the zone across the bar hops; the feed was not scrubbed', z.cur === a.cur + 1 && z.ats[a.cur] === a.ats[a.cur], { cur: [a.cur, z.cur], at: [a.ats[a.cur], z.ats[a.cur]] });
    // a drag that begins on the bar and leaves it stays the bar's
    await go(0, 0); a = await st();
    await touch(line(M.x + M.w / 2, M.y + 6, R.x + R.w / 2, R.y + R.h - 6, 12, 360), 120); await wait(800); z = await st();
    ok('1h a drag from the bar into the zone scrubs and does not hop', z.cur === a.cur && z.st > a.st + 20 && Math.abs(z.stage - z.stageTo) < 1, { cur: [a.cur, z.cur], st: [a.st, z.st], stage: [z.stage, z.stageTo] });
    // a drag that begins in the box and ends in the zone stays the feed's
    await go(0, 0); a = await st();
    await touch(line(B.x + B.w / 2, B.y + B.h * 0.6, B.x + B.w / 2, R.y + 4, 10, 700), 200); await wait(700); z = await st();
    ok('1i a drag from the box into the zone moves the feed and does not hop', z.cur === a.cur && z.st > a.st + 20, { cur: [a.cur, z.cur], st: [a.st, z.st] });
    // a drag that begins in the zone and ends in the box stays the zone's
    await go(0, 3); a = await st();
    await touch(line(B.x / 2, B.y + B.h * 0.8, B.x + B.w / 2, B.y + B.h * 0.3, 10, 300), 100); await wait(800); z = await st();
    ok('1j a drag from the zone into the box hops; the feed keeps its place', z.cur === a.cur + 1 && z.ats[a.cur] === a.ats[a.cur], { cur: [a.cur, z.cur], at: [a.ats[a.cur], z.ats[a.cur]] });
  }

  if (want('feed')) {
    // ── 2 · the sentence feed: a flick snaps, a slow drag scrolls, nothing moves by itself ──
    await go(0, 0); s = await st(); const B = s.box, cx = B.x + B.w / 2, cy = B.y + B.h * 0.62, vh = s.vh;
    await touch(line(cx, cy, cx, cy - 130, 5, 60), 0); await wait(700); let z = await st();
    ok('2a a flick up snaps to the next frame', z.at.k === 1 && z.at.off === 0 && !z.anim, { at: z.at, st: z.st, vh });
    await touch(line(cx, cy, cx, cy - 90, 4, 50), 0); await wait(700); z = await st();
    ok('2b a second flick: one frame more, no further', z.at.k === 2 && z.at.off === 0, { at: z.at });
    await touch(line(cx, cy - 100, cx, cy + 30, 5, 60), 0); await wait(700); z = await st();
    ok('2c a flick down snaps back one frame', z.at.k === 1 && z.at.off === 0, { at: z.at });
    let a = await st(); await touch(line(cx, cy, cx, cy - 170, 30, 1500), 220); await wait(600); z = await st();
    ok('2d a slow drag scrolls by the finger and rests between frames', Math.abs((z.st - a.st) - 170) <= 3 && z.at.off > 0, { moved: z.st - a.st, at: z.at });
    await wait(2500); const z2 = await st();
    ok('2e nothing moves by itself (2.5 s later)', z2.st === z.st && z2.cur === z.cur && Math.abs(z2.stage - z2.stageTo) < 1, { st: [z.st, z2.st] });
    a = z2; await touch(line(cx, cy - 120, cx, cy - 60, 20, 900), 0); await wait(700); z = await st();
    ok('2f a slow drag let go while moving coasts a little and stops, unsnapped', a.st - z.st >= 60 && a.st - z.st < 60 + 70, { moved: a.st - z.st, at: z.at });
    // a flick from between two frames goes to the next frame's top
    a = await st(); await touch(line(cx, cy, cx, cy - 80, 4, 45), 0); await wait(700); z = await st();
    ok('2g a flick from between frames lands on the next frame', z.at.off === 0 && z.st > a.st, { from: a.at, to: z.at });
    // the last sentence: a flick onward stays in the chapter
    await go(0, s.sents - 1); a = await st(); await touch(line(cx, cy, cx, cy - 130, 5, 60), 0); await wait(700); z = await st();
    ok('2h a flick past the last sentence stays in the chapter (FLOW off)', z.cur === a.cur && z.at.k === s.sents - 1, { cur: z.cur, at: z.at, st: [a.st, z.st, z.max] });
    // a tall sentence (chapter 2, third): a flick turns a page of it
    await go(1, 2); a = await st(); const tall = await lf.evaluate(() => { const v = document.querySelector('#lrwv .chb.cur .chv'), sl = v.querySelector('.chl').children[2]; return { h: sl.offsetHeight, vh: v.clientHeight }; });
    await touch(line(cx, cy, cx, cy - 130, 5, 60), 0); await wait(700); z = await st();
    ok('2i a sentence taller than the box turns a page, not the frame' + (tall.h > tall.vh + 8 ? '' : ' (not tall here)'), tall.h > tall.vh + 8 ? z.at.k === 2 && z.at.off > 0 : z.at.k === 3, { tall, at: z.at });
    await shot('2-tall');
    // a mouse wheel scrolls the feed evenly
    await go(0, 0); a = await st(); await lf.evaluate(() => { window.__wd = 0; document.querySelector('#lrwv .bd').addEventListener('wheel', e => { window.__wd += e.deltaY; }, { capture: true, passive: true }); });
    await pg.mouse.move(fr.x + cx, fr.y + cy); await pg.mouse.wheel(0, 140); await wait(400); z = await st(); const wd = await lf.evaluate(() => window.__wd);
    ok('2j a wheel in the box scrolls the feed by the wheel\'s own amount', wd > 0 && Math.abs(z.st - a.st - wd) <= 2 && z.cur === a.cur, { moved: z.st - a.st, wheel: wd });
    // a drag that begins on the letters themselves: up and down is the feed's, sideways is the line's
    await go(0, 0); const w0 = await lf.$('#lrwv .chb.cur .chsl .wvw'); const q0 = await w0.boundingBox(); const wx = q0.x - fr.x + q0.width / 2, wy = q0.y - fr.y + q0.height / 2;
    a = await st(); await touch(line(wx, wy, wx, wy - 120, 5, 60), 0); await wait(700); z = await st();
    ok('2m a flick that begins on a word snaps the feed (and opens no sheet)', z.at.k === 1 && z.at.off === 0 && await lf.evaluate(() => document.querySelector('#lrwv .cd').hidden), { at: z.at });
    await go(0, 0); const sc0 = await lf.evaluate(() => { const c = [...document.querySelectorAll('#lrwv .chb.cur .chsl .wvc')].find(x => x.scrollWidth > x.clientWidth + 20); if (!c) return null; const r = c.getBoundingClientRect(); return { x: r.left + r.width * 0.7, y: r.top + r.height / 2, sl: c.scrollLeft }; });
    if (sc0) { a = await st(); await touch(line(sc0.x, sc0.y, sc0.x - 110, sc0.y + 6, 10, 400), 150); await wait(500); z = await st(); const sl1 = await lf.evaluate(() => { const c = [...document.querySelectorAll('#lrwv .chb.cur .chsl .wvc')].find(x => x.scrollWidth > x.clientWidth + 20); return c ? c.scrollLeft : -1; });
      ok('2n a sideways drag on a long line slides the line; the feed stays', sl1 > sc0.sl + 40 && z.st === a.st && z.cur === a.cur, { line: [sc0.sl, sl1], st: [a.st, z.st] }); await lf.evaluate(() => document.querySelectorAll('#lrwv .chb.cur .chsl .wvc').forEach(c => { c.scrollLeft = 0; })); } else console.log('2n skipped: no long line here');
    // the glass: a hold, then a slide, magnifies and the feed stays
    // the glass is out: no button, no rows in the settings, and a hold then a slide is an ordinary slow drag
    await go(0, 0); await lf.evaluate(() => { const L = window.LeerianaWeaveLayer; L.act('mg'); }); await wait(300); a = await st();
    await touch([[wx, wy], [wx + 1, wy, 520], [wx + 2, wy - 30, 200], [wx + 2, wy - 60, 200], [wx + 2, wy - 60, 200]], 120); await wait(500); z = await st(); const mgs = await lf.evaluate(() => { const s = window.LeerianaWeaveLayer.state(), el = document.querySelector('#lrwv'); return { mg: s.mg, showing: s.mgShowing, btn: !!el.querySelector('.mgb'), strip: !!el.querySelector('.mgs.on'), rows: !!el.querySelector('input[name="mgzoom"], [data-do="mgkeep"]'), on: window.LeerianaWeaveLayer.cfg.MG.ON }; });
    ok('2o the magnifying glass is out: no button, no strip; a hold then a slide scrolls the feed', !mgs.on && !mgs.mg && !mgs.showing && !mgs.btn && !mgs.strip && !mgs.rows && z.cur === a.cur && z.st > a.st + 30, { st: [a.st, z.st], mgs });
    // a mouse drag works as a finger does
    await go(0, 0); await pg.mouse.move(fr.x + cx, fr.y + cy); await pg.mouse.down(); for (let i = 1; i <= 5; i++) { await pg.mouse.move(fr.x + cx, fr.y + cy - i * 26); await wait(12); } await pg.mouse.up(); await wait(700); z = await st();
    ok('2p a quick mouse drag snaps a frame on', z.at.k === 1 && z.at.off === 0, { at: z.at });
    // a tap on a word in the box is still the word's
    await go(0, 0); if (process.env.DBG) console.log('before 2k', JSON.stringify(await st()), JSON.stringify(await lf.evaluate(() => { const s = window.LeerianaWeaveLayer.state(); return { mg: s.mg, mgShowing: s.mgShowing, move: s.moveUnit, card: !document.querySelector('#lrwv .cd').hidden }; })));
    const w = await lf.$('#lrwv .chb.cur .chsl .wvw'); const wb = await w.boundingBox(); if (process.env.DBG) console.log('word box', JSON.stringify(wb), JSON.stringify(fr)); await tap(wb.x - fr.x + wb.width / 2, wb.y - fr.y + wb.height / 2); await wait(1500);
    const card = await lf.evaluate(() => { const c = document.querySelector('#lrwv .cd'), s = window.LeerianaWeaveLayer.state(), w = document.querySelector('#lrwv .chb.cur .chsl .wvw'), r = w.getBoundingClientRect(), cr = c.getBoundingClientRect(); return { open: !c.hidden, sel: s.sel && s.sel.text, wordBottom: Math.round(r.bottom), cardTop: Math.round(cr.top) }; });
    ok('2k a tap on a word opens its sheet; the word stays in sight over it', card.open && !!card.sel && card.wordBottom <= card.cardTop, card); await shot('2-card');
    await lf.evaluate(() => window.LeerianaWeaveLayer.act('cx')); await wait(600); z = await st();
    ok('2l the sheet shut: the box is back in the middle', Math.abs(z.stage - z.stageTo) < 1, { stage: [z.stage, z.stageTo] });
  }

  if (want('hop')) {
    // ── 3 · the dead zone: tap and drag ──
    await go(1, 0); await go(0, 3); s = await st(); const B = s.box, R = s.stageRect, bx = B.x + B.w / 2, yb = (B.y + B.h + R.y + R.h) / 2, yt = (R.y + B.y) / 2;
    let a = await st(); await tap(bx, yb); await wait(700); let z = await st();
    ok('3a a tap in the bottom band: the next chapter, at its first sentence', z.cur === 1 && z.at.k === 0 && Math.abs(z.stage - z.stageTo) < 1, { cur: z.cur, at: z.at });
    await tap(bx, yt); await wait(700); z = await st();
    ok('3b a tap in the top band: the next chapter too (TAP next)', z.cur === 2, { cur: z.cur });
    await tap(bx, yb); await wait(700); z = await st();
    ok('3c the last chapter: a tap goes nowhere and the box stays in the middle', z.cur === 2 && Math.abs(z.stage - z.stageTo) < 1, { cur: z.cur, toast: await lf.evaluate(() => document.querySelector('#lrwv .toast').textContent) });
    await touch(line(B.x / 2, B.y + 40, B.x / 2, B.y + 40 + B.h * 0.3, 10, 500), 150); await wait(800); z = await st();
    ok('3d a drag down in the zone: the chapter before', z.cur === 1 && Math.abs(z.stage - z.stageTo) < 1, { cur: z.cur });
    await touch(line(B.x / 2, B.y + 200, B.x / 2, B.y + 200 - B.h * 0.06, 6, 400), 200); await wait(700); z = await st();
    ok('3e a short drag goes back', z.cur === 1 && Math.abs(z.stage - z.stageTo) < 1, { cur: z.cur });
    await touch(line(B.x / 2, B.y + 300, B.x / 2, B.y + 300 - 60, 4, 50), 0); await wait(800); z = await st();
    ok('3f a quick flick up in the zone: the next chapter', z.cur === 2, { cur: z.cur });
    await go(0, 3); await wait(200); await tap(bx, yb); await wait(700); await touch(line(B.x / 2, B.y + 40, B.x / 2, B.y + 40 + B.h * 0.3, 10, 500), 150); await wait(800); z = await st();
    ok('3g back in a chapter left earlier: its place is kept', z.cur === 0 && z.at.k === 3, { cur: z.cur, at: z.at });
    // the bar's ‹ ›
    await lf.evaluate(() => window.LeerianaWeaveLayer.act('ch:next')); await wait(700); z = await st(); const bar = await lf.evaluate(() => document.querySelector('#lrwv .md .cn b').textContent);
    ok('3h › on the mode bar: the next chapter; the bar says which', z.cur === 1 && /chapter 2 of 3/.test(bar), { cur: z.cur, bar });
    await pg.mouse.move(fr.x + bx, fr.y + yb); await pg.mouse.wheel(0, 120); await wait(800); z = await st();
    ok('3i a wheel in the zone hops', z.cur === 2, { cur: z.cur });
  }

  if (want('scrub')) {
    // ── 4 · the scrub bar: one even indicator through the chapter ──
    await go(0, 0); s = await st(); const M = s.bar, B = s.box, cx = B.x + B.w / 2, cy = B.y + B.h * 0.6;
    const rows = await lf.evaluate(() => { const m = document.querySelector('#lrwv .mpm'); return { rows: m.querySelectorAll('.mr').length, h: m.querySelector('.mr') ? m.querySelector('.mr').offsetHeight : 0 }; });
    ok('4a the bar shows the chapter in hand, a row a sentence', rows.rows === s.sents, { rows, sents: s.sents });
    let a = await st(); await touch(line(cx, cy, cx, cy - Math.round(s.vh / 2), 20, 1200), 220); await wait(500); let z = await st();
    ok('4b half a frame scrolled: the thumb stands half a row down', Math.abs(z.p - 0.5) < 0.03 && Math.abs((z.thumb.top - a.thumb.top) - rows.h / 2) < 1.2, { p: z.p, thumb: [a.thumb, z.thumb], row: rows.h });
    // a drag along the bar: the feed follows evenly
    const seen = []; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: fr.x + M.x + M.w / 2, y: fr.y + M.y + 2, id: 1 }] });
    for (let i = 1; i <= 16; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: fr.x + M.x + M.w / 2, y: fr.y + M.y + 2 + i * (rows.h * s.sents) / 16, id: 1 }] }); await wait(40); const q = await st(); seen.push(+q.p.toFixed(2)); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(300); z = await st();
    const mono = seen.every((v, i) => !i || v >= seen[i - 1]), frac = seen.filter(v => Math.abs(v - Math.round(v)) > 0.05).length;
    ok('4c a drag down the bar runs the feed evenly to the end', mono && frac >= 6 && z.at.k === s.sents - 1 && z.cur === 0, { seen, at: z.at });
    await shot('4-scrub');
  }

  if (want('look')) {
    // ── 5 · the box, the gap, the marks ──
    await go(1, 0); await lf.evaluate(() => window.LeerianaWeaveLayer.act('all')); await wait(700); s = await st();
    const g = await lf.evaluate(() => { const C = window.LeerianaWeaveLayer.cfg.CHAPTER, bs = [...document.querySelectorAll('#lrwv .chb')].map(b => b.getBoundingClientRect()), bd = document.querySelector('#lrwv .bd').getBoundingClientRect(), cur = document.querySelector('#lrwv .chb.cur');
      const f = cur.querySelector('svg.chf'), sl = [...cur.querySelectorAll('.chsl')].find(x => x.querySelector('.wvp')), wp = sl.querySelector('.wvp'), ov = wp.querySelector('svg.ov'), fb = f.querySelector('.chbd'), sp = ov.querySelector('path');
      return { gaps: bs.slice(1).map((r, i) => Math.round(r.top - bs[i].bottom)), min: C.GAP_MIN, share: bs[1].height / bd.height, centred: Math.abs((bs[1].left - bd.left) - (bd.right - bs[1].right)), mid: Math.abs((bs[1].top - bd.top) - (bd.bottom - bs[1].bottom)),
        border: { stroke: fb.getAttribute('stroke'), w: fb.getAttribute('stroke-width'), seals: f.querySelectorAll('.chsym').length, kind: window.LeerianaWeaveLayer.cfg.CHAPTER.LOGO.KIND, bw: +f.getAttribute('width'),
          logo: [...f.querySelectorAll('.chlogo')].map(x => { const c = x.querySelector('.chlr'), l = x.querySelector('.chlc'), cr = c.getBoundingClientRect(), lr = l.getBoundingClientRect(); return { cx: +c.getAttribute('cx'), cy: +c.getAttribute('cy'), r: +c.getAttribute('r'), t: l.getAttribute('transform'), d: l.getAttribute('d'), ink: l.getAttribute('fill'), inside: lr.left > cr.left && lr.right < cr.right && lr.top > cr.top && lr.bottom < cr.bottom, lh: Math.round(lr.height * 10) / 10,
            bm: (() => { const m = x.querySelector('.chbm'); if (!m) return null; const mr = m.getBoundingClientRect(), M = window.LeerianaWeaveLayer.cfg.CHAPTER.LOGO.MARK, kids = [...x.children]; return { d: m.getAttribute('d'), ink: m.getAttribute('fill'), want: M.INK, t: m.getAttribute('transform'), under: kids.indexOf(m) < kids.indexOf(l), inLetter: mr.left > lr.left && mr.right < lr.right && mr.top >= lr.top && mr.bottom < lr.bottom - 1, w: Math.round(mr.width * 10) / 10, h: Math.round(mr.height * 10) / 10 }; })() }; }) }, sentFrame: { stroke: sp.getAttribute('stroke'), w: sp.getAttribute('stroke-width'), seals: ov.querySelectorAll('.sym').length },
        marks: { frames: wp.querySelectorAll('svg.ov path').length, lines: wp.querySelectorAll('svg.ovl').length, under: wp.querySelectorAll('svg.ovl line').length, paths: wp.querySelectorAll('svg.ovl path').length }, oneSentence: wp.querySelectorAll('.wvs').length, title: cur.querySelector('.chh b').textContent, count: cur.querySelector('.chh i').textContent }; });
    ok('5a the box: ' + (g.share * 100).toFixed(1) + '% of the reading area, centred, in the middle', Math.abs(g.share - 0.8) < 0.02 && g.centred <= 1 && g.mid <= 1, { share: g.share, centred: g.centred, mid: g.mid });
    ok('5b the gap between stacked boxes is the token at least, and clears the flourish', g.gaps.every(x => x >= g.min && x >= Math.ceil(s.over)), { gaps: g.gaps, min: g.min, flourishRise: s.over });
    { const lg = g.border.logo, same = lg.length === 2 && lg[0].d === lg[1].d && lg[0].r === lg[1].r && lg[0].t.replace(/translate\([^)]*\)/, '') === lg[1].t.replace(/translate\([^)]*\)/, '');
      ok('5c the border is a sentence frame\'s (ink, width) with the logo on both top corners', g.border.w === g.sentFrame.w && g.border.seals === 2 && g.sentFrame.seals >= 2, { border: { stroke: g.border.stroke, w: g.border.w, seals: g.border.seals }, sentence: g.sentFrame });
      ok('5f the logo: a C in Old English letters in a circle, on each top corner, the letter never mirrored', g.border.kind === 'c' && same && lg[0].cx === 0 && lg[1].cx === g.border.bw && lg[0].cy === 0 && lg[1].cy === 0 && lg.every(x => x.inside && x.ink === g.border.stroke && x.d.length > 500 && !/scale\(\s*-/.test(x.t) && x.lh > x.r), lg.map(x => ({ cx: x.cx, cy: x.cy, r: x.r, t: x.t, inside: x.inside, letterHigh: x.lh, path: x.d.length })));
      ok('5g the stroke down the middle of the C is a bookmark: a ribbon with a notched foot, under the flag, clear of the letter\'s foot', lg.every(x => x.bm && /^M[^L]+(L[^L]+){4}Z$/.test(x.bm.d) && x.bm.ink === x.bm.want && x.bm.ink !== x.ink && x.bm.t === x.t && x.bm.under && x.bm.inLetter && x.bm.h > x.bm.w * 3), lg.map(x => x.bm)); }
    ok('5d one sentence a slide, framed, with its clause brackets, phrase ties and word underlines', g.oneSentence === 1 && g.marks.frames >= 1 && g.marks.lines >= 1 && g.marks.under >= 3 && g.marks.paths >= 2, g.marks);
    ok('5e the box names its chapter and counts its sentences', g.title === 'Chapter 2' && /^1 \/ \d+$/.test(g.count), { title: g.title, count: g.count });
    await shot('5-all-levels');
    await lf.evaluate(() => window.LeerianaWeaveLayer.level('clause')); await wait(300);
  }

  if (want('modes')) {
    // ── 6 · Page and back; Live; the search ──
    await go(1, 3); await lf.evaluate(() => window.LeerianaWeaveLayer.act('md:page')); await wait(900);
    let p = await lf.evaluate(() => { const bd = document.querySelector('#lrwv .bd'), e = bd.querySelector('.wvs[data-s]'), all = [...bd.querySelectorAll('.wvs')], top = bd.getBoundingClientRect().top, first = all.find(x => x.getBoundingClientRect().bottom > top + 24); return { chap: document.querySelector('#lrwv').classList.contains('chap'), paras: bd.querySelectorAll(':scope > .wvp').length, first: first && first.dataset.s, ovf: getComputedStyle(bd).overflowY, cn: document.querySelector('#lrwv .md .cn').hidden }; });
    ok('6a Page: the page view as before, at the same sentence', !p.chap && p.paras === 6 && p.ovf === 'auto' && p.cn, p); await shot('6-page');
    await lf.evaluate(() => window.LeerianaWeaveLayer.act('md:chapter')); await wait(900); let z = await st();
    ok('6b Chapter again: the same chapter and sentence', z.on && z.cur === 1 && z.k === 3, { cur: z.cur, k: z.k });
    const found = await lf.evaluate(() => { const L = window.LeerianaWeaveLayer, r = L.find('S19'); return r; }); await wait(300);
    await lf.evaluate(() => window.LeerianaWeaveLayer.findGo(0)); await wait(900); z = await st();
    const vis = await lf.evaluate(() => { const v = document.querySelector('#lrwv .chb.cur .chv'), w = v.querySelector('.wvw.fdhit'); if (!w) return null; const r = w.getBoundingClientRect(), q = v.getBoundingClientRect(); return { on: r.top >= q.top && r.bottom <= q.bottom, word: w.textContent }; });
    ok('6c the search goes to the piece: its chapter in the middle, its sentence on the screen', z.cur === 2 && vis && vis.on === true, { found, cur: z.cur, k: z.k, vis }); await lf.evaluate(() => window.LeerianaWeaveLayer.act('findx'));
    await lf.evaluate(() => window.LeerianaWeaveLayer.act('live')); await wait(900); const lv = await lf.evaluate(() => ({ live: document.querySelector('#lrwv').classList.contains('live'), chap: document.querySelector('#lrwv').classList.contains('chap') }));
    ok('6d Live on: Chapter mode waits', lv.live && !lv.chap, lv);
    await lf.evaluate(() => window.LeerianaWeaveLayer.act('live')); await wait(900); z = await st(); ok('6e Live off: Chapter mode is back', z.on, { on: z.on, cur: z.cur });
  }

  if (want('book')) {
    // ── 7 · a book: its title and part stay in the strip; past a part's last chapter comes the next part ──
    await lf.evaluate(() => window.LeerianaWeaveLayer.act('shelf')); await wait(2500);
    const idx = await lf.evaluate(() => { const rows = [...document.querySelectorAll('#lrwv .shf .si[data-do^="bk:o:"]')]; const r = rows.find(x => /Alice|Pride|Christmas Carol|Wonderland/i.test(x.textContent)) || rows[0]; return r ? { k: r.dataset.do, t: r.textContent.slice(0, 60), n: rows.length } : null; });
    console.log('book', JSON.stringify(idx));
    if (idx) { await lf.evaluate(k => window.LeerianaWeaveLayer.act(k), idx.k); await wait(6000); let z = await st();
      const strip = await lf.evaluate(() => { const s = document.querySelector('#lrwv .bkn'); return s && !s.hidden ? s.textContent : ''; });
      ok('7a a book in Chapter mode: the strip names the book and its part', z.on && /part 1 of \d+/.test(strip), { strip, n: z.n, titles: z.titles.slice(0, 6), counts: z.counts.slice(0, 6) }); await shot('7-book');
      const bs = await lf.evaluate(() => window.LeerianaWeaveLayer.state().book); await lf.evaluate(n => window.LeerianaWeaveLayer.chapter.go(n - 1, 0), z.n); await wait(500);
      await lf.evaluate(() => window.LeerianaWeaveLayer.chapter.hop(1)); await wait(5000); z = await st(); const bs2 = await lf.evaluate(() => window.LeerianaWeaveLayer.state().book);
      ok('7b past the part\'s last chapter: the next part, at its first chapter', bs2 && bs && bs2.part === bs.part + 1 && z.cur === 0, { part: [bs && bs.part, bs2 && bs2.part], cur: z.cur, titles: z.titles.slice(0, 4) });
      await lf.evaluate(() => window.LeerianaWeaveLayer.chapter.hop(-1)); await wait(5000); z = await st(); const bs3 = await lf.evaluate(() => window.LeerianaWeaveLayer.state().book);
      ok('7c before the part\'s first chapter: the part before, at its last chapter', bs3 && bs3.part === bs.part && z.cur === z.n - 1, { part: bs3 && bs3.part, cur: z.cur, n: z.n });
      const t0 = Date.now(); await lf.evaluate(() => window.LeerianaWeaveLayer.chapter.go(4, 70)); const ms = Date.now() - t0; await wait(400); z = await st();
      const M = z.bar, B = z.box; for (let i = 0; i < 5; i++) { await tap(M.x + M.w / 2, M.y + M.h * (0.1 + 0.2 * i)); await wait(250); } const y = await st();
      ok('7d a long chapter: only the slides near the screen hold their sentence', z.sents > 100 && z.at.k === 70 && y.filled <= 2 * 14 + 2 * 3 + 3 && y.drawn >= 1 && y.at.k > 100, { sents: z.sents, at: z.at, filled: [z.filled, y.filled], drawn: y.drawn, after: y.at, goMs: ms });
      await shot('7-long'); const cv = await lf.evaluate(() => { const m = document.querySelector('#lrwv .mpm'); return { rows: m.querySelectorAll('.mr').length, canvas: !!m.querySelector('canvas') }; }); console.log('bar of a long chapter', JSON.stringify(cv));
      await lf.evaluate(() => window.LeerianaWeaveLayer.act('bk:page')); await wait(1500); }
  }
  console.log('errors', JSON.stringify(errs)); console.log(fails ? 'FAILED ' + fails : 'ALL PASSED'); await b.close();
})();
