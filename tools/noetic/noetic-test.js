// Readfeed 246: Noetic Bodies as a writing mode (Jordan, 2026-12-13). The page is served as the suites in tools/home serve it.
//   N1  ◍ Bodies stands in the starting board's top line (the Pool), whole, and the line does not overflow
//   N2  ◍ Bodies stands in the sorts home's head too
//   N3  a tap opens the mode: the module in its own frame over everything, its field drawn, its door says ready
//   N4  the water rail carries ‹ Readfeed, ⌨ Keys and the unit changer, 🧶 Weaver and 📖 Lines
//   N5  Leeriana's keys in the page ask Readfeed's library: phrases, clauses, sentences come back from the books
//   N6  the keys' pool button opens the sorts' blob pool over the mode
//   N7  🧶 Weaver docks Readfeed's Weaver over the foot of the field, seeded with the thought at hand
//   N8  what the Weaver sets down becomes a new body, its book named on a node
//   N9  while a thought is being written, what the Weaver sets down is typed at the cursor
//   N9b the Weaver's wells read the thought being written, the cursor in it
//   N10 Back: the Weaver first, then the dialog, then the mode; the field is kept for next time
//   N11 no errors
//   node tools/noetic/noetic-test.js [dir for screenshots] [width height] [dsf]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..', '..'), ASSETS = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets'), ORIGIN = 'https://scrollio.test', SHOTS = process.argv[2] || '';
const VW = +(process.argv[3] || 412), VH = +(process.argv[4] || 900), DSF = +(process.argv[5] || 1);
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.gz': 'application/gzip', '.gzt': 'application/gzip', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp' };
function serve(url) { const p = decodeURIComponent(new URL(url).pathname), file = p === '/index.html' ? path.join(ROOT, 'index.html') : path.join(ASSETS, p); let body = null, type = TYPES[path.extname(p)] || 'application/octet-stream';
  if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file); else if (p.endsWith('.gz') && fs.existsSync(file + 't')) body = fs.readFileSync(file + 't');
  else if (p.endsWith('.meta.json') && fs.existsSync(file.replace(/\.meta\.json$/, '.meta.gzt'))) { body = zlib.gunzipSync(fs.readFileSync(file.replace(/\.meta\.json$/, '.meta.gzt'))); type = 'application/json'; }
  return body === null ? { status: 404, body: 'not here' } : { status: 200, contentType: type, body, headers: { 'access-control-allow-origin': '*' } }; }
let fails = 0, passes = 0; const ok = (n, c, m) => { if (c) passes++; else fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (m !== undefined ? '  ' + JSON.stringify(m).slice(0, 700) : '')); };
const sleep = ms => new Promise(z => setTimeout(z, ms));
(async () => { const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: DSF, hasTouch: true }), pg = await ctx.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(String(e.message).slice(0, 300)));
  await ctx.route(ORIGIN + '/**', r => r.fulfill(serve(r.request().url()))); await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 240000 });
  await pg.waitForFunction(() => window.ReadfeedBlobs && window.__lexicon && window.__lexicon.squaresOpen && window.ReadfeedNoetic, null, { timeout: 90000 });
  await sleep(1500); if (!await pg.evaluate(() => window.__lexicon.squaresOpen())) await pg.evaluate(() => window.__lexicon.openSquares());
  await pg.evaluate(() => window.__lexicon.sqSetLayout('pool')); await sleep(1500);
  const shot = async n => { if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, n + '.png') }); };
  // N1
  const n1 = await pg.evaluate(() => { const t = document.querySelector('#squares .sq-top'), q = t && t.querySelector('.sq-noetic'); if (!q) return { btn: false }; const r = q.getBoundingClientRect();
    return { btn: true, text: q.textContent, seen: r.width > 30 && r.height > 18 && r.left >= 0 && r.right <= innerWidth + 1, fits: t.scrollWidth <= t.clientWidth + 1, find: !!t.querySelector('.sq-find:not([hidden])') }; });
  ok('N1 ◍ Bodies on the starting board', n1.btn && n1.seen && n1.fits, n1); await shot('noetic-1-start');
  // N2
  await pg.evaluate(() => window.__lexicon.sqSetLayout('sorts'));
  await pg.waitForFunction(() => { const s = window.ReadfeedBlobs.state(); return s.open && s.home && s.drops && s.drops.length > 0; }, null, { timeout: 30000 }); await sleep(1200);
  const n2 = await pg.evaluate(() => { const h = document.querySelector('#rf-home .bb-head'), q = h && h.querySelector('.bb-noetic'); if (!q) return { btn: false }; const r = q.getBoundingClientRect(); return { btn: true, seen: r.width > 30 && r.right <= innerWidth + 1, fits: h.scrollWidth <= h.clientWidth + 1 }; });
  ok('N2 ◍ Bodies in the sorts home head', n2.btn && n2.seen, n2); await shot('noetic-2-sorts-home');
  // N3
  const t0 = Date.now(); await pg.click('#rf-home .bb-noetic', { force: true });
  await pg.waitForFunction(() => window.ReadfeedNoetic.ready(), null, { timeout: 120000 }); const took = Date.now() - t0; await sleep(2500);
  const fr = pg.frames().find(f => f !== pg.mainFrame() && f.parentFrame() === pg.mainFrame() && /srcdoc/.test(f.url()) && f.name() === '' && false) || pg.frame({ url: /about:srcdoc/ }) ;
  const F = await (await pg.$('#noetic iframe')).contentFrame();
  const n3 = await pg.evaluate(() => { const e = document.getElementById('noetic'), r = e.getBoundingClientRect(), top = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return { open: window.ReadfeedNoetic.isOpen(), covers: r.width >= innerWidth - 1 && r.height >= innerHeight - 1, onTop: !!(top && top.closest('#noetic')) }; });
  const n3b = await F.evaluate(() => { const s = window.livingWaters && window.livingWaters.state; return s ? { renderer: s.renderer, bodies: s.blobs.length, framed: window.NoeticReadfeed && window.NoeticReadfeed.framed } : null; });
  ok('N3 the mode opens over everything, field drawn, door ready', n3.open && n3.covers && n3.onTop && n3b && n3b.bodies > 0 && n3b.framed, { took, n3, n3b }); await shot('noetic-3-field');
  // N4
  const n4 = await F.evaluate(() => { const r = document.getElementById('railScroll'); return r ? [...r.querySelectorAll('button')].map(b => b.id + ':' + b.textContent.trim()) : []; });
  ok('N4 the rail: ‹ Readfeed, ⌨ Keys, unit, 🧶 Weaver, 📖 Lines', ['nbBack', 'lkhKeys', 'lkhUnit', 'nbWeave', 'nbLines'].every(id => n4.some(x => x.indexOf(id + ':') === 0)) && /^nbBack/.test(n4[0]), n4);
  // N5: the keys' own question, asked from the page as the keys ask it
  const n5 = await F.evaluate(() => new Promise(res => { const id = 'nt' + Date.now(), t = setTimeout(() => res({ timeout: true }), 20000);
    addEventListener('message', function h(e) { const m = e.data; if (m && m.cs === 1 && m.re && m.id === id) { clearTimeout(t); removeEventListener('message', h); const it = (m.r && m.r.items) || []; res({ n: it.length, first: it[0] ? JSON.stringify(it[0]).slice(0, 200) : null, err: m.r && m.r.error }); } });
    window.parent.postMessage({ cs: 1, type: 'units', id, q: { kind: 's', any: ['light', 'sea'] } }, '*'); }));
  ok('N5 the keys ask the library and get the books\' pieces', n5 && n5.n > 0, n5);
  // N6
  await F.evaluate(() => { window.parent.postMessage({ cs: 1, type: 'blobs', id: 'np1', q: { box: 'keys', unit: 's' } }, '*'); }); await sleep(2500);
  const n6 = await pg.evaluate(() => { const p = document.getElementById('rf-pool'); if (!p || p.hidden) return { pool: false }; const r = p.querySelector('.bb-box') || p, b = r.getBoundingClientRect(), top = document.elementFromPoint(b.left + b.width / 2, b.top + Math.min(40, b.height / 2)); return { pool: true, onTop: !!(top && top.closest('#rf-pool')), h: Math.round(b.height) }; });
  ok('N6 the keys\' pool opens the sorts over the mode', n6.pool && n6.onTop, n6); await shot('noetic-4-keys-pool');
  await pg.evaluate(() => { const x = document.querySelector('#rf-pool .bb-x'); if (x) x.click(); }); await sleep(800);
  // N7
  const seed = await F.evaluate(() => window.NoeticReadfeed.atHand());
  await F.click('#nbWeave', { force: true }); await sleep(3000);
  const n7 = await pg.evaluate(() => ({ open: window.ReadfeedWeaver.isOpen(), docked: window.ReadfeedWeaver.docked(), h: innerHeight, weaving: window.ReadfeedNoetic.weaving() }));
  const pressed = await F.evaluate(() => document.getElementById('nbWeave').getAttribute('aria-pressed'));
  ok('N7 🧶 Weaver docks over the foot of the field, seeded', n7.open && n7.docked > 100 && n7.docked < n7.h && n7.weaving === 'weave' && pressed === 'true' && seed.length > 0, { n7, pressed, seed: seed.slice(0, 60) }); await shot('noetic-5-weaver');
  // N8
  const before = await F.evaluate(() => window.livingWaters.state.blobs.length);
  await pg.evaluate(() => dispatchEvent(new CustomEvent('weaver:insert', { detail: { t: 'The sea was calm, and the light lay on it like a thought.', parts: [{ text: 'The sea was calm', author: 'Joseph Conrad', title: 'Typhoon' }] } }))); await sleep(1500);
  const n8 = await F.evaluate(n => { const s = window.livingWaters.state, b = s.blobs[s.blobs.length - 1]; return { n: s.blobs.length, text: b && b.text, node: s.semanticNodes.filter(x => x.owner === (b && b.id) || x.o === (b && b.id)).map(x => x.text || x.label), anyNode: s.semanticNodes.slice(-1).map(x => x.text) }; }, before);
  const card = await pg.evaluate(() => { const c = document.querySelector('.wa-card, #wa-card'); return !!(c && !c.hidden && c.offsetParent); });
  ok('N8 the Weaver\'s line becomes a new body, its book on a node', n8.n === before + 1 && /sea was calm/.test(n8.text || '') && /Typhoon/.test(JSON.stringify(n8)) && !card, { before, n8, card });
  await pg.evaluate(() => window.__scrollioBack()); await sleep(900); await shot('noetic-6-taken');
  // N9
  await F.click('#edit', { force: true }); await sleep(900);
  const n9a = await F.evaluate(() => { const d = document.getElementById('editor'), tw = d.querySelector('.lkh-ed'); return { open: d.open, twin: !!tw, active: document.activeElement === tw || (document.activeElement && document.activeElement.id === 'note-content') }; });
  await pg.evaluate(() => window.ReadfeedNoetic && null); await F.evaluate(() => { const tw = document.querySelector('#editor .lkh-ed'); tw.focus(); const r = document.createRange(); r.selectNodeContents(tw); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); });
  await F.evaluate(() => window.parent.postMessage({ nb: 1, type: 'weaver', mode: 'words', h: Math.round(innerHeight * .55), seed: '' }, '*')); await sleep(2500);
  await F.evaluate(() => { const tw = document.querySelector('#editor .lkh-ed'); tw.focus(); });
  await pg.evaluate(() => dispatchEvent(new CustomEvent('weaver:insert', { detail: { t: 'woven words' } }))); await sleep(1200);
  const n9 = await F.evaluate(() => { const tw = document.querySelector('#editor .lkh-ed'), ta = document.querySelector('#editRows textarea'); return { twin: tw && tw.textContent.slice(-40), box: ta && ta.value.slice(-40) }; });
  const n9w = await pg.evaluate(() => window.ReadfeedWeaverPage({}));
  ok('N9b the Weaver reads the thought at the cursor', n9w && /woven words/.test(n9w.text || '') && n9w.a === (n9w.text || '').length, n9w);
  ok('N9 while writing, the Weaver types at the cursor', n9a.open && n9a.twin && /woven words$/.test(n9.twin || '') && /woven words$/.test(n9.box || ''), { n9a, n9 }); await shot('noetic-7-writing');
  // N10
  const b1 = await pg.evaluate(() => { window.__scrollioBack(); return window.ReadfeedWeaver.isOpen(); }); await sleep(700);
  const b2 = await pg.evaluate(() => { window.__scrollioBack(); return true; }); await sleep(900);
  const dlg = await F.evaluate(() => document.querySelectorAll('dialog[open]').length);
  await pg.evaluate(() => window.__scrollioBack()); await sleep(900);
  const shut = await pg.evaluate(() => ({ open: window.ReadfeedNoetic.isOpen(), hidden: document.getElementById('noetic').hidden }));
  const keptN = await F.evaluate(() => window.livingWaters.state.blobs.length);
  await pg.evaluate(() => window.ReadfeedNoetic.open()); await sleep(800); const again = await F.evaluate(() => window.livingWaters.state.blobs.length);
  ok('N10 Back: Weaver, dialog, then the mode; the field is kept', !b1 && dlg === 0 && !shut.open && shut.hidden && again === keptN && keptN === before + 1, { b1, dlg, shut, keptN, again });
  await pg.evaluate(() => window.ReadfeedNoetic.close()); await sleep(500);
  ok('N11 no errors', errs.length === 0, errs.slice(0, 6));
  console.log(passes + ' passed, ' + fails + ' failed'); await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
