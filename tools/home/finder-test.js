// Readfeed 235: Find a line (Jordan, 2026-12-11). The page is served as the other suites in this folder serve it.
//   G1  ? stands in the sorts home's head, and opens Find a line over the home
//   G2  the first question (what sort of sentence) is put before the kinds are read; the kinds are then read from the library
//   G3  answered as a person who has a line of one kind in mind would answer, it comes to that kind and shows real lines of it
//   G4  ↶ takes the last answer back
//   G5  two choice drops dragged together become one answer that holds both
//   G6  Ask more at the lines asks again before it shows lines
//   G7  A word in it: the books still in the running are read for the word, and the sentences that hold it come up as lines
//   G8  a line tapped shows its words; That's it opens it in its book, closes the finder and keeps the line
//   G9  the next game offers a line found before first, once the answers lead to its kind
//   G10 the phone's back closes the finder first
//   node tools/home/finder-test.js [dir for screenshots] [width height]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..', '..'), ASSETS = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets'), ORIGIN = 'https://scrollio.test', SHOTS = process.argv[2] || '';
const VW = +(process.argv[3] || 1280), VH = +(process.argv[4] || 800);
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.gz': 'application/gzip', '.gzt': 'application/gzip', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp' };
function serve(url) { const p = decodeURIComponent(new URL(url).pathname), file = p === '/index.html' ? path.join(ROOT, 'index.html') : path.join(ASSETS, p); let body = null, type = TYPES[path.extname(p)] || 'application/octet-stream';
  if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file); else if (p.endsWith('.gz') && fs.existsSync(file + 't')) body = fs.readFileSync(file + 't');
  else if (p.endsWith('.meta.json') && fs.existsSync(file.replace(/\.meta\.json$/, '.meta.gzt'))) { body = zlib.gunzipSync(fs.readFileSync(file.replace(/\.meta\.json$/, '.meta.gzt'))); type = 'application/json'; }
  return body === null ? { status: 404, body: 'not here' } : { status: 200, contentType: type, body, headers: { 'access-control-allow-origin': '*' } }; }
let fails = 0, passes = 0; const ok = (n, c, m) => { if (c) passes++; else fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (m !== undefined ? '  ' + JSON.stringify(m).slice(0, 700) : '')); };
const sleep = ms => new Promise(z => setTimeout(z, ms));
(async () => { const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1, hasTouch: true }), pg = await ctx.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(String(e.message).slice(0, 300)));
  await ctx.route(ORIGIN + '/**', r => r.fulfill(serve(r.request().url()))); await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 180000 });
  await pg.waitForFunction(() => window.ReadfeedBlobs && window.__lexicon && window.__lexicon.sortsSwitch && window.__lexicon.squaresOpen, null, { timeout: 60000 });
  await sleep(1500); if (!await pg.evaluate(() => window.__lexicon.squaresOpen())) await pg.evaluate(() => window.__lexicon.openSquares());
  await pg.evaluate(() => window.__lexicon.sqSetLayout('sorts'));
  await pg.waitForFunction(() => { const s = window.ReadfeedBlobs.state(); return s.open && s.home && s.drops && s.drops.length > 0; }, null, { timeout: 30000 });
  const shot = async n => { if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, n + '.png') }); };
  const fs_ = () => pg.evaluate(() => window.ReadfeedFinder.state());
  const until = async (f, ms) => { const t0 = Date.now(); let s; while (Date.now() - t0 < ms) { s = await fs_(); if (s && f(s)) return s; await sleep(300); } return s; };
  // G1
  const g1 = await pg.evaluate(() => { const R = window.ReadfeedBlobs.root(), q = R.querySelector('.bb-head .bb-guess'); if (!q) return { btn: false }; const r = q.getBoundingClientRect(); return { btn: true, seen: r.width > 20 && r.height > 20 && r.right <= innerWidth + 1, head: R.querySelector('.bb-head').scrollWidth <= R.querySelector('.bb-head').clientWidth + 1 }; });
  await pg.click('#rf-home .bb-guess'); await sleep(800);
  const g1b = await pg.evaluate(() => { const F = document.querySelector('.ff-root'), h = document.querySelector('#rf-home'); if (!F) return null; const a = F.getBoundingClientRect(), c = h.getBoundingClientRect(); return { covers: Math.abs(a.width - c.width) < 2 && Math.abs(a.height - c.height) < 2, open: window.ReadfeedFinder.isOpen() }; });
  ok('G1 ? stands in the home head and opens Find a line over the home', g1.btn && g1.seen && g1.head && g1b && g1b.covers && g1b.open, [g1, g1b]);
  await shot('finder-1-start');
  // G2
  await pg.evaluate(() => window.ReadfeedFinder.pickLabel('I have one')); await sleep(1600);
  let s = await fs_(); const first = { cur: s.cur, opts: s.opts, ready: s.ready };
  await shot('finder-2-family');
  // the line in mind: a Why question from a library book
  const target = await pg.evaluate(async () => { const r = await window.__lexicon.sortsAsk({ type: 'list', node: 'SF.q.5', order: 'sample', g: 0, limit: 5, seed: 3 }); const it = r.items[0]; return { key: it.key, a: it.a, text: it.text, title: it.title }; });
  s = await until(x => x.ready, 90000);
  ok('G2 a first question is put at once (what sort of sentence, if the kinds are still being read), and the kinds are read', (first.ready ? !!first.cur : first.cur === 'fam' && first.opts.indexOf('a question') >= 0) && s.ready, { first, ready: s.ready });
  // G3
  const answer = async () => { const a = await pg.evaluate(t => window.ReadfeedFinder.answerFor(t.key, 'SF.q.5'), target); const b4 = await fs_(); await pg.evaluate(a => window.ReadfeedFinder.pickLabel(a) || window.ReadfeedFinder.pickLabel('Not sure'), a);
    await until(x => x.n > b4.n && !x.busy && (x.mode !== 'ask' || x.opts.length > 0), 15000); await sleep(300); return a; };
  const said = []; let shotQ = false;
  for (let i = 0; i < 18; i++) { s = await fs_(); if (s.mode !== 'ask') break; if (i === 2 && !shotQ) { shotQ = true; await shot('finder-3-question'); }
    if (i === 1 && s.opts.length > 3 && s.opts.indexOf('Yes') < 0) { // G5 on a choice question: drag the first choice drop onto the second
      const pos = await pg.evaluate(() => [].map.call(document.querySelectorAll('.ff-o'), b => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, b.textContent]; }));
      if (pos.length > 3) { await pg.mouse.move(pos[0][0], pos[0][1]); await pg.mouse.down(); for (let k = 1; k <= 12; k++) { await pg.mouse.move(pos[0][0] + (pos[1][0] - pos[0][0]) * k / 12, pos[0][1] + (pos[1][1] - pos[0][1]) * k / 12); await sleep(30); } await pg.mouse.up(); await sleep(700);
        const s5 = await fs_(); ok('G5 two choice drops dragged together are one answer holding both', s5.opts.some(o => / or /.test(o) && o.indexOf(pos[0][2]) >= 0) && s5.opts.length === s.opts.length - 1, { before: s.opts, after: s5.opts }); await shot('finder-4-fused');
        // G4: undo after one more answer
        const q0 = s.q, cur0 = s.cur; said.push(await answer()); await sleep(300); await pg.click('.ff-undo'); await sleep(900); const s4 = await fs_(); said.pop();
        ok('G4 ↶ takes the last answer back', s4.cur === cur0 && s4.n === s.n && s4.mode === 'ask', { cur0, now: s4.cur, n: [s.n, s4.n] }); }
      continue; }
    said.push(await answer()); }
  s = await until(x => x.lines.length > 0, 30000);
  ok('G3 answered for a Why question, it comes to that kind and brings up real lines of it', s.mode === 'lines' && s.kind === 'SF.q.5' && s.lines.length >= 3 && s.lines.every(l => /\?/.test(l.t)), { said, crumbs: s.crumbs, kind: s.kind, n: s.n, lines: s.lines.slice(0, 3).map(l => l.t.slice(0, 60)) });
  await sleep(1200); await shot('finder-5-lines');
  // G6
  const nBefore = s.n; await pg.evaluate(() => window.ReadfeedFinder.pickLabel('Ask more')); await sleep(2200); let s6 = await fs_();
  ok('G6 Ask more asks again before it shows lines', s6.mode === 'ask' && s6.hold >= nBefore + 3, { mode: s6.mode, hold: s6.hold, n: s6.n });
  for (let i = 0; i < 6 && (await fs_()).mode === 'ask'; i++) await answer();
  s = await until(x => x.lines.length > 0, 30000);
  // G7
  await pg.evaluate(() => window.ReadfeedFinder.pickLabel('A word in it')); await sleep(1500);
  const word = (target.text.match(/[A-Za-z]{5,}/g) || ['what'])[0];
  await pg.fill('.ff-word input', word); await shot('finder-6-word'); await pg.evaluate(() => window.ReadfeedFinder.pickLabel('Look')); 
  const s7 = await until(x => x.mode === 'lines' && x.lines.length > 0 || /No line/.test(x.q), 60000);
  const re = new RegExp('\\b' + word + '\\b', 'i');
  ok('G7 a word: the sentences that hold it come up as lines', s7.mode === 'lines' && s7.lines.length > 0 && s7.lines.every(l => re.test(l.t)), { word, q: s7.q, lines: s7.lines.slice(0, 3).map(l => l.t.slice(0, 80)) });
  await sleep(1200);
  // G8
  await pg.evaluate(() => window.ReadfeedFinder.line(0)); await sleep(1500); const s8a = await fs_(); await shot('finder-7-pick');
  await pg.evaluate(() => window.ReadfeedFinder.pickLabel('That’s it')); await sleep(1500); await shot('finder-8-found');
  await sleep(2500);
  const s8 = await pg.evaluate(() => ({ open: window.ReadfeedFinder.isOpen(), learned: JSON.parse(localStorage.getItem('rf-finder-learned') || '[]'), reader: !!document.querySelector('#reader.open, .reader.open, #reader:not([hidden])'), sq: window.__lexicon.squaresOpen() }));
  ok('G8 a line tapped shows its words; That’s it opens it in its book and keeps it', s8a.sel && s8a.opts.indexOf('That’s it') >= 0 && !s8.open && s8.learned.length === 1 && s8.learned[0].text === s8a.sel && !s8.sq, { sel: s8a.sel, open: s8.open, learned: s8.learned.length, squares: s8.sq });
  // G9: the found line comes first next time. Put the found line's own kind in mind
  const L = s8.learned[0];
  await pg.evaluate(() => { window.__lexicon.openSquares(); }); await sleep(1500); await pg.evaluate(() => window.__lexicon.sqSetLayout('sorts'));
  await pg.waitForFunction(() => { const s = window.ReadfeedBlobs.state(); return s.open && s.home; }, null, { timeout: 30000 }); await sleep(800);
  await pg.click('#rf-home .bb-guess'); await sleep(600); await pg.evaluate(() => window.ReadfeedFinder.pickLabel('I have one')); await sleep(1500);
  for (let i = 0; i < 18; i++) { s = await fs_(); if (s.mode !== 'ask') break; await answer(); }
  s = await until(x => x.lines.length > 0, 30000);
  ok('G9 a line found before is offered first when the answers lead to its kind and book', L.code !== 'SF.q.5' || s.lines.some(l => l.mine), { code: L.code, kind: s.kind, mine: s.lines.filter(l => l.mine).length });
  await sleep(1200); await shot('finder-9-again');
  // G10
  const g10 = await pg.evaluate(() => { const a = window.ReadfeedBlobs.homeBack(); return { took: a, open: window.ReadfeedFinder.isOpen(), home: window.ReadfeedBlobs.state().home }; });
  ok('G10 back closes the finder first, and the home stays', g10.took && !g10.open && g10.home, g10);
  ok('no page errors', errs.length === 0, errs);
  console.log(passes + ' passed, ' + fails + ' failed'); await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
