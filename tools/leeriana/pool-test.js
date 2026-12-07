// round 224: the blob pool as a menu of the library's own sorts (ReadfeedBlobs, one pool for every place that asks for it),
// the Weaver mini reader's ◉, which opens it and walks the sort picked through the book in hand (Weaver 0.51),
// and the keys' unit switch, which opens the same pool a keyboard high and holds the suggestion line to the sort picked (v0.519).
//   node tools/leeriana/pool-test.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..', '..'), ASSETS = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets'), ORIGIN = 'https://scrollio.test', OUT = process.env.OUT || require('os').tmpdir();
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.gz': 'application/gzip', '.gzt': 'application/gzip', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp' };
function serve(url) { const p = decodeURIComponent(new URL(url).pathname), file = p === '/index.html' ? path.join(ROOT, 'index.html') : path.join(ASSETS, p); let body = null, type = TYPES[path.extname(p)] || 'application/octet-stream';
  if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file); else if (p.endsWith('.gz') && fs.existsSync(file + 't')) body = fs.readFileSync(file + 't');
  else if (p.endsWith('.meta.json') && fs.existsSync(file.replace(/\.meta\.json$/, '.meta.gzt'))) { body = zlib.gunzipSync(fs.readFileSync(file.replace(/\.meta\.json$/, '.meta.gzt'))); type = 'application/json'; }
  return body === null ? { status: 404, body: 'not here' } : { status: 200, contentType: type, body }; }
let fails = 0; const ok = (n, c, m) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (m !== undefined ? '  ' + JSON.stringify(m).slice(0, 400) : '')); };
const sleep = ms => new Promise(z => setTimeout(z, ms));
(async () => {
  const b0 = await chromium.launch(), ctx = await b0.newContext({ viewport: { width: 412, height: 900 }, deviceScaleFactor: 1, hasTouch: true }), pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e.message).slice(0, 300)));
  await pg.route(ORIGIN + '/**', r => r.fulfill(serve(r.request().url()))); await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 120000 });
  await pg.waitForFunction(() => window.ReadfeedBlobs && window.ReadfeedWeaverKinds && window.ReadfeedWeaver && window.__lexicon && window.__lexicon.wrOpen, null, { timeout: 60000 });
  if (await pg.$('#squares .sq-enter')) { await pg.click('#squares .sq-enter'); await pg.waitForTimeout(800); } await pg.waitForTimeout(1500);
  const pool = () => pg.evaluate(() => window.ReadfeedBlobs.state());
  const pick = k => pg.evaluate(x => window.ReadfeedBlobs.pick(x), k);

  /* 1 · the pool opens on the four sizes, each drop as big as its share of the corpus */
  const got = pg.evaluate(() => window.ReadfeedBlobs.open({ box: 'full' }));
  await sleep(2500); const P0 = await pool();
  ok('1 the pool opens on the four sizes of the library', P0.open && P0.drops.length === 4 && P0.drops.map(d => d.key).sort().join('') === 'cpsw', P0.drops.map(d => [d.label, d.n]));
  ok('1b a drop is as big as its share of the books', P0.drops.every(d => d.n > 0 && d.r > 8) && P0.drops.filter(d => d.key === 'p')[0].r > P0.drops.filter(d => d.key === 'w')[0].r, P0.drops.map(d => [d.key, d.r]));

  /* 2 · it goes in: size › family › kind › subkind, and the deepest is the choice */
  await pick('c'); await sleep(700); const P1 = await pool();
  ok('2 a tap on a size opens its families', P1.open && P1.crumb.join(' › ') === 'Clauses' && P1.drops.length > 2 && /^CL\./.test(P1.drops[0].key), P1.drops.slice(0, 4).map(d => d.label));
  await pick(P1.drops[0].key); await sleep(700); const P2 = await pool();
  ok('2b a tap on a family opens its kinds', P2.open && P2.crumb.length === 2 && /^CL\.[A-Z]\.\d+$/.test(P2.drops[0].key), P2.drops.slice(0, 4).map(d => d.label));
  await pg.evaluate(() => window.ReadfeedBlobs.back()); await sleep(500);
  ok('2c ‹ goes back up', (await pool()).crumb.length === 1);
  await pick(P1.drops[0].key); await sleep(700);
  let now = await pool(), deep = 0;
  while (now.open && deep < 4) { await pick(now.drops[0].key); await sleep(700); now = await pool(); deep++; }
  const got1 = await got;
  ok('3 a drop with nothing under it is the choice', !now.open && got1 && /^CL\./.test(got1.code) && got1.unit === 'c' && got1.label, got1 && { code: got1.code, label: got1.label, unit: got1.unit, n: got1.n });

  /* 4 · the mini reader: ◉ opens the same pool, and the sort picked is walked through the book */
  const u = await pg.evaluate(async () => { const r = await window.ReadfeedWeaverUnits({ kind: 's', limit: 1, order: 'book' }); const it = (r.items || [])[0]; return it && { key: it.key, title: it.title, author: it.author, a: it.a }; });
  await pg.evaluate(() => window.ReadfeedWeaver.open({ dock: 620, mode: 'words', history: false })); await sleep(6000);
  let F = null; for (const f of pg.frames()) if (f !== pg.mainFrame() && await f.evaluate(() => !!window.WeaverDock).catch(() => false)) F = f;
  const kk = await F.evaluate(() => { const k = document.querySelector('.wd-row .wd-key[data-code]'); return k && { row: k.closest('.wd-row').dataset.row, code: k.dataset.code }; });
  await F.evaluate(k => window.WeaverDock.feedOpen(k.row, k.code), kk); await sleep(7000);
  await F.evaluate(x => window.WeaverDock.readOpen(x), u); await sleep(7000);
  ok('4 the mini reader carries the ◉ that opens the pool', await F.evaluate(() => !!document.querySelector('.wf-rk')));
  await F.evaluate(() => document.querySelector('.wf-rk').click()); await sleep(2500);
  ok('4b the ◉ opens the one pool, over Readfeed itself', (await pool()).open);
  await pick('c'); await sleep(700); now = await pool();
  while (now.open) { await pick(now.drops[0].key); await sleep(900); now = await pool(); }
  await sleep(9000);
  const K1 = await F.evaluate(() => window.WeaverDock.kindsState());
  ok('5 the sort picked is found in the book in hand', !!K1 && !K1.busy && K1.unit === 'c' && K1.n > 0 && K1.k === 0 && K1.marks > 0, K1);
  const H1 = await F.evaluate(() => Array.prototype.map.call(document.querySelectorAll('.wf-rh .wf-chip'), b => b.textContent).join(' | '));
  ok('5b the head carries ‹ the kind k/n › and ✕', / ‹ /.test(' ' + H1 + ' ') && H1.indexOf(K1.label + ' 1 / ' + K1.n) >= 0, H1);
  const lit1 = await F.evaluate(() => { const r = document.querySelector('.wf-rl'); return r ? r.textContent.replace(/\s+/g, ' ').trim().slice(0, 60) : ''; });
  await F.evaluate(() => window.WeaverDock.kindsGo(1)); await sleep(7000);
  const K2 = await F.evaluate(() => window.WeaverDock.kindsState());
  const lit2 = await F.evaluate(() => { const r = document.querySelector('.wf-rl'); return r ? r.textContent.replace(/\s+/g, ' ').trim().slice(0, 60) : ''; });
  ok('6 › steps to the next piece of that kind, the book following', K2 && K2.k === 1 && lit2 && lit2 !== lit1, { a: lit1, b: lit2 });
  await F.evaluate(() => window.WeaverDock.kindsClear()); await sleep(900);
  ok('7 ✕ lets the kind go and the ◉ comes back', (await F.evaluate(() => window.WeaverDock.kindsState())) === null && (await F.evaluate(() => !!document.querySelector('.wf-rk'))));
  await pg.screenshot({ path: path.join(OUT, 'pool-reader.png') });
  await pg.evaluate(() => window.ReadfeedWeaver.close()); await sleep(1500);

  /* 9 · the keys' unit switch: the same pool, a keyboard high, and the line held to the sort picked */
  await pg.evaluate(() => window.__lexicon.wrOpen([])); let lf = null;
  for (let i = 0; i < 120; i++) { const fe = await pg.$('#write iframe'); lf = fe ? await fe.contentFrame() : null; if (lf && await lf.evaluate(() => !!(window.LeerianaKeys && document.getElementById('note-content'))).catch(() => false)) break; await sleep(200); }
  await sleep(2500);
  await lf.evaluate(() => { const K = window.LeerianaKeys; K.setMode('keys', true); K.sug.set('clause'); const n = document.getElementById('note-content'); n.focus(); document.execCommand('insertText', false, 'The creature was '); });
  await sleep(7000);
  const A0 = await lf.evaluate(() => { const x = window.LeerianaKeys.sug.state(); return { unit: x.unit, kind: x.kind, n: x.n, first: (x.items[0] || {}).text || '' }; });
  ok('9 the line stands at a size, held to no sort', A0.unit === 'clause' && !A0.kind && A0.n > 0, A0);
  const fo = await pg.evaluate(() => { const r = document.querySelector('#write iframe').getBoundingClientRect(); return { x: r.left, y: r.top }; });
  const cb = await lf.evaluate(() => { const c = document.getElementById('lk-sunit'), r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, label: c.textContent }; });
  await pg.mouse.click(fo.x + cb.x, fo.y + cb.y); await sleep(2500);
  const PK = await pool();
  ok('9b a tap on the switch opens the same pool, at the line’s own size', PK.open && PK.crumb.join('') === 'Clauses', PK.crumb);
  const kh = await pg.evaluate(() => { const e = document.querySelector('#rf-pool .bb-box'); return e ? Math.round(e.getBoundingClientRect().height) : 0; });
  ok('9c it stands about a keyboard high, not the whole screen', kh > 200 && kh < Math.round(900 * 0.5), { h: kh });
  await pg.screenshot({ path: path.join(OUT, 'pool-keys.png') });
  now = await pool(); while (now.open) { await pick(now.drops[0].key); await sleep(900); now = await pool(); }
  await sleep(11000);
  const A1 = await lf.evaluate(() => { const x = window.LeerianaKeys.sug.state(); return { unit: x.unit, kind: x.kind, name: x.kindName, note: x.note, n: x.n, first: (x.items[0] || {}).text || '' }; });
  ok('10 the line is held to the sort picked, and the books answer with it', A1.unit === 'clause' && /^CL\./.test(A1.kind) && A1.n > 0 && A1.first !== A0.first, A1);
  ok('10b the switch names the sort it is held to', (await lf.evaluate(() => document.getElementById('lk-sunit').textContent)).indexOf(A1.name) === 0, await lf.evaluate(() => document.getElementById('lk-sunit').textContent));
  await lf.evaluate(() => window.LeerianaKeys.sug.set(null)); await sleep(6000);
  const A2 = await lf.evaluate(() => { const x = window.LeerianaKeys.sug.state(); return { unit: x.unit, kind: x.kind }; });
  ok('10c walked on by hand, the sort is let go', A2.unit === 'sentence' && !A2.kind, A2);
  ok('11 no errors', errs.filter(e => !/vibrate/i.test(e)).length === 0, errs);
  await b0.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
