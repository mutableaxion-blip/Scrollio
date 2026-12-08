// Readfeed 227: the policies shelf (Jordan, 2026-12-08: "user end agreements and privacy policies ... from the most popular companies if that's
// legal"). The page is served the way tools/leeriana/pool-test.js serves it (index.html and the assets behind one origin), and the check is
// what a reader meets: the POLICIES block ran without a fault; the shelf has a "Terms & privacy" chip that holds exactly the policies; a door
// opens GitHub's Terms of Service at its beginning; the text and its closing credit (source, commit, licence, not Readfeed's own) show in the
// reader; the reader's ↗ opens the source at that commit; and the library's own asks know the works (genre "policy", their sentences).
// Screenshots at deviceScaleFactor 1: $SHOTS/shelf.png, reader.png, credit.png (SHOTS defaults to /tmp/truth/pol/shots).
//   NODE_PATH=/opt/node22/lib/node_modules node tools/library-sort/policies-test.js
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..', '..'), ASSETS = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets'), ORIGIN = 'https://scrollio.test';
const SHOTS = process.env.SHOTS || '/tmp/truth/pol/shots', META = JSON.parse(fs.readFileSync(path.join(__dirname, 'policies.json'), 'utf8')), KEYS = Object.keys(META);
const KEY = 'tp-gh-terms-of-service', M = META[KEY];
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.gz': 'application/gzip', '.gzt': 'application/gzip', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp' };
function serve(url) { const p = decodeURIComponent(new URL(url).pathname), file = p === '/index.html' ? path.join(ROOT, 'index.html') : path.join(ASSETS, p); let body = null, type = TYPES[path.extname(p)] || 'application/octet-stream';
  if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file); else if (p.endsWith('.gz') && fs.existsSync(file + 't')) body = fs.readFileSync(file + 't');
  else if (p.endsWith('.meta.json') && fs.existsSync(file.replace(/\.meta\.json$/, '.meta.gzt'))) { body = zlib.gunzipSync(fs.readFileSync(file.replace(/\.meta\.json$/, '.meta.gzt'))); type = 'application/json'; }
  return body === null ? { status: 404, body: 'not here' } : { status: 200, contentType: type, body }; }
let fails = 0; const ok = (n, c, m) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (m !== undefined ? '  ' + JSON.stringify(m).slice(0, 400) : '')); };
const text = zlib.gunzipSync(fs.readFileSync(path.join(ASSETS, 'works', KEY + '.txt.gzt'))).toString('utf8').trim().split('\n\n');
const first = text[1].slice(0, 60), credit = text[text.length - 1];

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const b0 = await chromium.launch(), ctx = await b0.newContext({ viewport: { width: 412, height: 900 }, deviceScaleFactor: 1, hasTouch: true }), pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push('thrown: ' + String(e.message).slice(0, 300)));
  await pg.addInitScript(() => { window.__opened = []; const o = window.open; window.open = (u, ...r) => { window.__opened.push(String(u)); return null; }; });
  await pg.route(ORIGIN + '/**', r => r.fulfill(serve(r.request().url()))); await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 120000 });
  await pg.waitForFunction(() => window.__lexicon && window.__lexicon.bksOpen && window.__lexicon.POLICIES && window.ReadfeedWeaverUnitsCat, null, { timeout: 60000 });
  if (await pg.$('#squares .sq-enter')) { await pg.click('#squares .sq-enter'); await pg.waitForTimeout(800); } await pg.waitForTimeout(1000);

  const st = await pg.evaluate(() => { const L = window.__lexicon, P = L.POLICIES; return { failed: P.failed, sfailed: L.SPEECHES.failed, n: Object.keys(P.WORKS).length, series: P.SERIES.map(s => [s[0], s[2].length]) }; });
  ok('the POLICIES block ran without a fault, and SPEECHES still does', st.failed === undefined && st.sfailed === undefined, st);
  ok('POLICIES holds every work of policies.json (' + KEYS.length + ')', st.n === KEYS.length, st.n);
  ok('the series are the companies and hold every work once', st.series.reduce((a, s) => a + s[1], 0) === KEYS.length, st.series);

  await pg.evaluate(() => window.__lexicon.bksOpen()); await pg.waitForSelector('#bookshelf:not([hidden]) [data-chip="policy"]', { timeout: 10000 });
  const chip = await pg.textContent('#bookshelf [data-chip="policy"]');
  ok('the shelf has a chip named "Terms & privacy"', chip === 'Terms & privacy', chip);
  await pg.click('#bookshelf [data-chip="policy"]'); await pg.waitForTimeout(800);
  const doors = await pg.$$eval('#bookshelf .sf-door', d => d.map(x => x.dataset.k));
  ok('under that chip stand exactly the policies, ' + KEYS.length + ' doors', doors.length === KEYS.length && doors.every(k => k.startsWith('tp-')), { n: doors.length, other: doors.filter(k => !k.startsWith('tp-')).slice(0, 5) });
  const lab = await pg.getAttribute('#bookshelf .sf-door[data-k="' + KEY + '"]', 'aria-label');
  ok('the door is titled with the title and the company as author', lab === M.title + ', ' + M.author, lab);
  await pg.waitForTimeout(1200); await pg.screenshot({ path: path.join(SHOTS, 'shelf.png') });

  await pg.$eval('#bookshelf .sf-door[data-k="' + KEY + '"]', d => d.scrollIntoView({ block: 'center' })); await pg.waitForTimeout(400);
  await pg.click('#bookshelf .sf-door[data-k="' + KEY + '"]');
  await pg.waitForFunction(f => { const r = document.querySelector('#reader'); return r && !r.hidden && r.querySelector('.rd-col') && r.querySelector('.rd-col').textContent.includes(f); }, first, { timeout: 30000 }).catch(() => {});
  const rd = await pg.evaluate(() => { const r = document.querySelector('#reader'); return { open: !r.hidden, title: r.querySelector('.rd-t b').textContent, col: r.querySelector('.rd-col').textContent.slice(0, 400) }; });
  ok('a door opens the reader at the policy\'s beginning', rd.open && rd.col.includes(first), rd);
  ok('the reader\'s title is the policy\'s', rd.title.includes('GitHub Terms of Service') || rd.title.includes(M.author), rd.title);
  await pg.waitForTimeout(500);
  const nt = await pg.evaluate(() => { const b = document.querySelector('.nt-l'); return b ? b.textContent : null; });
  ok('the licence line under the title names the policy\'s licence and publisher (not "public domain")', !!nt && /CC0 1\.0/.test(nt) && /GitHub/.test(nt), nt);
  await pg.waitForTimeout(800); await pg.screenshot({ path: path.join(SHOTS, 'reader.png') });

  let seen = false;
  for (let i = 0; i < 200 && !seen; i++) {
    seen = await pg.evaluate(c => { const b = document.querySelector('#reader .rd-body'); b.scrollTop = b.scrollHeight; return document.querySelector('#reader .rd-col').textContent.replace(/\s+/g, ' ').includes(c); }, credit.slice(0, 80));
    if (!seen) await pg.waitForTimeout(150);
  }
  ok('the credit paragraph shows at the end: source, commit, licence, not Readfeed\'s own', seen && /commit b9578b5/.test(credit) && /CC0 1\.0/.test(credit) && /not Readfeed’s own policy/.test(credit), credit.slice(0, 200));
  const lastOk = await pg.evaluate(() => window.__lexicon.rdToPara(1e9));   // the work's last paragraph, as the reader's own scrub takes it there
  await pg.waitForTimeout(800);
  const vis = await pg.evaluate(c => { const b = document.querySelector('#reader .rd-body').getBoundingClientRect(); const w = document.createTreeWalker(document.querySelector('#reader .rd-col'), NodeFilter.SHOW_ELEMENT); let n, hit = null;
    while ((n = w.nextNode())) { if (n.children.length || !n.textContent.includes(c)) continue; const r = n.getBoundingClientRect(); if (r.height && r.bottom > b.top && r.top < b.bottom) { hit = n.textContent.slice(0, 120); break; } } return hit; }, 'Source');
  ok('the reader goes to the last paragraph and the credit stands on the glass', lastOk !== false && !!vis, vis);
  await pg.waitForTimeout(600); await pg.screenshot({ path: path.join(SHOTS, 'credit.png') });

  await pg.click('#reader .rd-out'); await pg.waitForTimeout(500);
  const opened = await pg.evaluate(() => window.__opened.slice());
  ok('the reader\'s ↗ opens the source at that commit', opened.includes(M.url), opened);

  const cat = await pg.evaluate(async () => { const c = await window.ReadfeedWeaverUnitsCat(); const g = (c.genres || []).find(x => x.genre === 'policy'); const tp = (c.bookList || []).filter(b => b.key.startsWith('tp-')); return { g, n: tp.length, bad: tp.filter(b => b.genre !== 'policy').map(b => b.key).slice(0, 5), books: c.books }; });
  ok('the units catalog lists the policies under the genre "policy"', cat.g && cat.g.n === KEYS.length && cat.n === KEYS.length && !cat.bad.length, cat);
  const u = await pg.evaluate(async k => { const r = await window.ReadfeedWeaverUnits({ kind: 's', book: k }); const it = (r && r.items) || []; return { n: it.length, total: r && r.total, first: it.slice(0, 3).map(x => x.text || x.t || JSON.stringify(x).slice(0, 120)) }; }, KEY);
  ok('the units ask returns the policy\'s own sentences', u.n > 0 && JSON.stringify(u.first).includes('GitHub'), u);
  // Fix round 2: the meaning layer. Words the library had before the policies keep the meanings they shipped with (senses.py --keep), the
  // policies' new words have one, and Readfeed's arrange ask reads the layer and names a policy sentence's meaning.
  { const t = zlib.gunzipSync(fs.readFileSync(path.join(ASSETS, 'works', 'library-senses.units.gzt'))).toString('utf8').split('\n'), h = JSON.parse(t[0]), R = new Map();
    t.slice(1).forEach(l => { if (!l) return; const a = l.split('\t'); R.set(a[0], h.domains[+a[1]] + ': ' + a[2].split(',').map(i => h.senses[+i]).join(' > ')); });
    const want = { woman: 'people: woman > adult > person > organism', house: 'made things: house > building > structure > artifact', ten: 'measures: seven > digit > integer > number',
      faith: 'thought: religion > theological virtue > cardinal virtue > virtue', takedown: 'events: takedown > fall > victory > success', disclaimers: 'speech and writing: disclaimer > repudiation > rejection > speech act' };
    const got = Object.fromEntries(Object.keys(want).map(w => [w, R.get(w)]));
    ok('the meaning layer keeps the old words\' meanings and gives the new words theirs', Object.keys(want).every(w => got[w] === want[w]) && h.n === R.size, got); }
  const ar = await pg.evaluate(async () => { const r = await window.ReadfeedWeaverArrange({ texts: ['We may remove content that violates these disclaimers.', 'You may send us a takedown notice by email.', 'Your account and your data belong to you.'] }); return r && { order: r.order, labels: r.labels, error: r.error }; });
  ok('the arrange ask reads the meaning layer and names policy sentences', ar && !ar.error && ar.order && ar.order.length === 3 && ar.labels && ar.labels.length === 3, ar);
  // Fix round 1: a policy's underscores are its own (file paths, cookie names), not Gutenberg's _italics_: the reader shows them as written
  for (const [k, needle] of [['tp-mz-firefox-privacy-notice', 'en/firefox_privacy_notice.md'], ['tp-am-cookie-policy', '__stripe_sid / __stripe_mid']]) {
    const ps = zlib.gunzipSync(fs.readFileSync(path.join(ASSETS, 'works', k + '.txt.gzt'))).toString('utf8').trim().split('\n\n'), at = ps.findIndex(p => p.includes(needle));
    if (await pg.$('#reader:not([hidden]) .rd-back')) { await pg.click('#reader .rd-back'); await pg.waitForTimeout(400); }
    await pg.evaluate(k => window.__lexicon.openWork(k), k); await pg.waitForTimeout(2500);
    await pg.evaluate(p => window.__lexicon.rdToPara(p), at); await pg.waitForTimeout(1200);
    const r = await pg.evaluate(([at, needle]) => { const p = document.querySelector('#reader .rd-col p[data-i="' + at + '"]'); return p ? { has: p.textContent.replace(/\s+/g, ' ').includes(needle), italic: p.querySelectorAll('i').length, text: p.textContent.slice(0, 160) } : null; }, [at, needle]);
    ok('the reader shows "' + needle + '" in ' + k + ' as written (no underscore italics)', at >= 0 && r && r.has && r.italic === 0, { at, r });
  }
  ok('nothing was thrown', errs.length === 0, errs.slice(0, 5));
  await b0.close();
  console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
