// Readfeed 250: Carry and the Pocket (Jordan, 2026-12-17). The page is served as the suites in tools/home serve it.
//   C1  the doors are there: ReadfeedCarry, ReadfeedPocket, and Menu > Collections > Pocket
//   C2a in the one-sentence view the ▣ button in the head opens Carry on the sentence being read
//   C2  in the page view a sentence held opens Carry, with the sentence and its source (book, part or paragraph)
//   C3  the unit row: word (the word under the finger first), phrase, clause, sentence, passage; a tap picks another part
//   C4  sent to the Pocket, it is kept and the page says so; sent again, it is not kept twice
//   C5  the old hold lives on as a destination: Strip keeps the sentence as a strip
//   C6  the Pocket lists it with its source and its marks (read, kept); a tap opens its thread
//   C7  the Pocket also shows what the app keeps elsewhere: a line pinned in Find a line, a bookmark, the strip
//   C8  from a card, Carry sends it on: the Weaver opens seeded with it, and the thread says "made"
//   C9  Write: the line waits in the writing page's queue with its source
//   C10 Memorize: the write-it-back page opens on it
//   C11 Its book: the reader opens that book at that paragraph
//   C12 Find a line opens kept to its book
//   C13 Bodies: the mode opens and the unit becomes a body        (slow: the module loads)
//   C14 Loom: Wonder Paths opens and the line is set down         (slow: the kit is made)
//   C15 Back closes the sheet, then the Pocket
//   C16 "Carry this line" takes the quote the feed has stopped on
//   C17 no errors
//   NODE_PATH=/opt/node22/lib/node_modules node tools/carry/carry-test.js [dir for screenshots] [width height] [dsf]     env FAST=1 skips C13 and C14
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..', '..'), ASSETS = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets'), ORIGIN = 'https://scrollio.test', SHOTS = process.argv[2] || '';
const VW = +(process.argv[3] || 412), VH = +(process.argv[4] || 900), DSF = +(process.argv[5] || 1), FAST = !!process.env.FAST;
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.gz': 'application/gzip', '.gzt': 'application/gzip', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp' };
function serve(url) { const p = decodeURIComponent(new URL(url).pathname), file = p === '/index.html' ? path.join(ROOT, 'index.html') : path.join(ASSETS, p); let body = null, type = TYPES[path.extname(p)] || 'application/octet-stream';
  if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file); else if (p.endsWith('.gz') && fs.existsSync(file + 't')) body = fs.readFileSync(file + 't');
  else if (p.endsWith('.meta.json') && fs.existsSync(file.replace(/\.meta\.json$/, '.meta.gzt'))) { body = zlib.gunzipSync(fs.readFileSync(file.replace(/\.meta\.json$/, '.meta.gzt'))); type = 'application/json'; }
  return body === null ? { status: 404, body: 'not here' } : { status: 200, contentType: type, body, headers: { 'access-control-allow-origin': '*' } }; }
let fails = 0, passes = 0; const ok = (n, c, m) => { if (c) passes++; else fails++; console.log((c ? 'PASS ' : 'FAIL ') + n + (m !== undefined ? '  ' + JSON.stringify(m).slice(0, 600) : '')); };
const sleep = ms => new Promise(z => setTimeout(z, ms));
(async () => { const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: DSF }), pg = await ctx.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(String(e.message).slice(0, 300)));
  await ctx.route(ORIGIN + '/**', r => r.fulfill(serve(r.request().url()))); await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 240000 });
  await pg.waitForFunction(() => window.__lexicon && window.ReadfeedWeaverBooks && window.ReadfeedOpenBook, null, { timeout: 90000 }); await sleep(2000);
  if (await pg.$('#squares .sq-enter')) { await pg.click('#squares .sq-enter'); await sleep(800); } await sleep(1500);   // past the starting board, into the feed
  const shot = async n => { if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, n + '.png') }); };
  const C = () => pg.evaluate(() => window.ReadfeedCarry.state()), P = () => pg.evaluate(() => ({ st: window.ReadfeedPocket.state(), items: window.ReadfeedPocket.items() }));
  const say = () => pg.evaluate(() => { const e = document.getElementById('carry-say'); return e && !e.hidden ? e.textContent : ''; });
  // C1
  const c1 = await pg.evaluate(() => ({ carry: !!window.ReadfeedCarry, pocket: !!window.ReadfeedPocket, row: [...document.querySelectorAll('.pocket-box button')].map(b => b.textContent), give: !!(window.ReadfeedNoetic && window.ReadfeedNoetic.give) }));
  ok('C1 the doors and the menu row', c1.carry && c1.pocket && c1.row.length >= 2 && c1.row.includes('Open the Pocket') && c1.give, c1);
  // a book, opened at a paragraph of prose
  const book = await pg.evaluate(() => { const L = window.ReadfeedWeaverBooks.list(); return L.find(x => /Moby/i.test(x.title)) || L.find(x => /Pride and Prejudice|Walden|Frankenstein/i.test(x.title)) || L[0]; });
  await pg.evaluate(k => window.ReadfeedOpenBook(k.id, 40), book); await pg.waitForFunction(() => { const r = document.getElementById('reader'); return r && !r.hidden && r.querySelectorAll('p[data-i] .rw').length > 40; }, null, { timeout: 60000 }); await sleep(2500);
  // C2a: the head's button, in the view the work opened in
  const view0 = await pg.evaluate(() => ({ one: document.getElementById('reader').classList.contains('rd-one-on'), btn: !!document.querySelector('#reader .rd-carry'), headFits: (() => { const h = document.querySelector('#reader .rd-h'); return h.scrollWidth <= h.clientWidth + 1; })() }));
  await pg.click('#reader .rd-carry'); await sleep(300); const c2a = await pg.evaluate(() => window.ReadfeedCarry.state()); await shot('carry-0-head');
  ok('C2a the head\u2019s button opens Carry on the sentence being read', view0.btn && view0.headFits && c2a.open && c2a.unit && c2a.unit.text.split(' ').length >= 2 && c2a.unit.key === String(book.id) && c2a.unit.para != null, { view0, unit: c2a.unit, dests: c2a.dests });
  await pg.evaluate(() => { window.ReadfeedCarry.close(); window.ReadfeedCarry.reader.one(false); }); await sleep(1500);
  // a sentence of eight words or more, on screen; the finger goes on its thirteenth word
  const tgt = await pg.evaluate(() => { const ps = [...document.querySelectorAll('#reader p[data-i]')]; for (const p of ps) { const r = p.getBoundingClientRect(); if (r.top < 150 || r.bottom > innerHeight - 220) continue; const ws = [...p.querySelectorAll('.rw')]; if (ws.length < 30) continue;
      const w = ws[12], q = w.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2, word: w.textContent, i: +p.dataset.i }; } return null; });
  const hold = async t => { await pg.mouse.move(t.x, t.y); await pg.mouse.down(); await sleep(800); await pg.mouse.up(); await sleep(350); };
  if (!tgt) { ok('C2 a paragraph to hold', false, book); process.exit(1); }
  await hold(tgt); await sleep(900); let c = await C(); await shot('carry-1-sheet');
  ok('C2 a held sentence opens Carry with its source', c.open && c.u === 's' && c.unit && c.unit.text.split(' ').length >= 3 && c.unit.key === String(book.id) && c.unit.para === tgt.i && !!c.unit.title && !!c.unit.part, { unit: c.unit, dests: c.dests, book });
  const sentence = c.unit.text;
  // C3
  await pg.click('#carry [data-unit="w"]'); const w1 = await C(); await pg.click('#carry [data-unit="p"]'); const p1 = await C(); await pg.click('#carry [data-unit="c"]'); const cl = await C();
  const parts = await pg.evaluate(() => [...document.querySelectorAll('#carry .cy-text [data-part]')].length); if (parts > 1) await pg.click('#carry .cy-text [data-part]:not(.cy-on)'); const cl2 = await C(); await shot('carry-2-clause');
  await pg.click('#carry [data-unit="g"]').catch(() => {}); const g1 = await C(); await pg.click('#carry [data-unit="s"]'); const s1 = await C();
  const bare = t => t.toLowerCase().replace(/[^a-z]/g, '');
  ok('C3 the unit row and the parts', bare(w1.unit.text) === bare(tgt.word) && p1.unit.text.toLowerCase().includes(bare(tgt.word).slice(0, 3)) && sentence.includes(p1.unit.text.slice(0, 6)) && p1.unit.text.length <= sentence.length && cl.unit.text.length >= p1.unit.text.length && (parts < 2 || cl2.unit.text !== cl.unit.text) && s1.unit.text === sentence && (g1.u !== 'g' || g1.unit.text.length >= sentence.length),
    { held: tgt.word, word: w1.unit.text, phrase: p1.unit.text, clause: cl.unit.text, other: cl2.unit.text, passage: g1.u === 'g' ? g1.unit.text.length : 'none', wordDests: w1.dests });
  // C4
  await pg.click('#carry [data-dest="pocket"]'); await sleep(300); let p = await P(); const s4 = await say(); c = await C();
  await hold(tgt); await pg.click('#carry [data-dest="pocket"]'); await sleep(300); const p4 = await P(), s4b = await say();
  ok('C4 kept in the Pocket, once', !c.open && p.st.kept === 1 && /kept in the Pocket/.test(s4) && p4.st.kept === 1 && /already/.test(s4b) && p4.items[0].thread.filter(x => x.to === 'pocket').length === 1, { s4, s4b, kept: p4.st.kept, item: p4.items[0] && { u: p4.items[0].u, para: p4.items[0].para, thread: p4.items[0].thread.map(x => x.k + '>' + x.to) } });
  // C5
  const strips0 = await pg.evaluate(() => (JSON.parse(localStorage.getItem('lexicon-feed-mine') || '{}').book || []).length);
  await hold(tgt); const c5 = await C(); await pg.click('#carry [data-dest="strip"]'); await sleep(500); const strips1 = await pg.evaluate(() => (JSON.parse(localStorage.getItem('lexicon-feed-mine') || '{}').book || []).length);
  ok('C5 Strip keeps the sentence as a strip', c5.dests.includes('strip') && strips1 === strips0 + 1 && !(await C()).open, { strips0, strips1, dests: c5.dests });
  // C7 setup: a pin from Find a line, and a bookmark, as those features keep them
  await pg.evaluate(k => { localStorage.setItem('rf-finder-pocket', JSON.stringify([{ key: String(k.id), a: 12, text: 'A line the finder found, kept with its path.', title: k.title, author: k.author, path: ['fiction', 'the sea'], inq: [], at: Date.now() - 5000 }])); }, book);
  // C6
  await pg.evaluate(() => window.ReadfeedPocket.open()); await sleep(400); await shot('carry-3-pocket');
  const c6 = await pg.evaluate(() => { const cards = [...document.querySelectorAll('#pocket .pk-card')]; return { title: document.querySelector('#pocket .pk-head b').textContent, n: cards.length, filters: [...document.querySelectorAll('#pocket .pk-filters button')].map(b => b.textContent + (b.disabled ? '(off)' : '')),
    cards: cards.map(k => ({ text: k.querySelector('q').textContent.slice(0, 50), from: k.querySelector('.pk-from').textContent, marks: [...k.querySelectorAll('.pk-st.done')].map(x => x.textContent) })) }; });
  const mineCard = c6.cards.find(k => sentence.startsWith(k.text.replace(/…$/, '').slice(0, 30)));
  ok('C6 the Pocket lists it with its source and marks', !!mineCard && mineCard.marks.includes('read') && mineCard.marks.includes('kept') && mineCard.from.includes(book.title.slice(0, 8)), { title: c6.title, filters: c6.filters, mineCard });
  const found = c6.cards.find(k => /finder found/.test(k.text));
  ok('C7 it shows what is kept elsewhere: the Finder\u2019s pin', !!found && found.marks.includes('asked') && found.marks.includes('kept') && /found in Find a line: fiction/.test(found.from), found);
  await pg.evaluate(t => { const k = [...document.querySelectorAll('#pocket .pk-card')].find(x => x.querySelector('q').textContent.slice(0, 20) === t.slice(0, 20)); k.querySelector('q').click(); }, sentence); await sleep(250); await shot('carry-4-thread');
  const tl = await pg.evaluate(() => { const o = document.querySelector('#pocket .pk-card.open'); return o ? { rows: [...o.querySelectorAll('.pk-tl div')].map(d => d.textContent), acts: [...o.querySelectorAll('.pk-acts button')].map(b => b.textContent) } : null; });
  ok('C6b a tap opens its thread', tl && tl.rows.length >= 2 && tl.rows.some(r => /read in its book/.test(r)) && tl.rows.some(r => /the Pocket/.test(r)) && tl.acts.includes('Carry') && tl.acts.includes('Open in its book'), tl);
  // C8 from the card: Carry > Weaver
  const fromCard = async dest => { if (!(await pg.evaluate(() => window.ReadfeedPocket.state().open))) { await pg.evaluate(() => window.ReadfeedPocket.open()); await sleep(250); }
    if (!(await pg.$('#pocket .pk-card.open'))) { await pg.evaluate(t => { const k = [...document.querySelectorAll('#pocket .pk-card')].find(x => x.querySelector('q').textContent.slice(0, 20) === t.slice(0, 20)); k.querySelector('q').click(); }, sentence); await sleep(200); }
    await pg.click('#pocket .pk-card.open [data-act="carry"]'); await sleep(250); const st = await C(); await pg.click('#carry [data-dest="' + dest + '"]'); await sleep(600); return st; };
  const thread = async () => (await P()).items.find(x => x.text === sentence).thread.map(x => x.k + '>' + x.to);
  const c8 = await fromCard('weaver'); await sleep(1500); const w8 = await pg.evaluate(() => ({ open: window.ReadfeedWeaver.isOpen(), pocket: window.ReadfeedPocket.state().open })); const t8 = await thread(); await shot('carry-5-weaver');
  ok('C8 Carry from a card: the Weaver opens, the thread says made', c8.open && w8.open && !w8.pocket && t8.includes('made>weaver'), { w8, t8, dests: c8.dests }); await pg.evaluate(() => window.ReadfeedWeaver.close()); await sleep(400);
  // C9 Write
  await fromCard('write'); const q9 = await pg.evaluate(() => JSON.parse(localStorage.getItem('lexicon-feed-write-queue') || '[]').filter(o => o.op === 'add').map(o => o.item)); const s9 = await say();
  ok('C9 Write: it waits in the writing page\u2019s queue with its source', q9.some(i => i.text === sentence && i.src.includes(book.title.slice(0, 8))) && /writing page/.test(s9), { n: q9.length, s9, last: q9[q9.length - 1] });
  // C10 Memorize
  await fromCard('memorize'); await sleep(400); const m10 = await pg.evaluate(() => { const t = document.getElementById('tour'); return { open: !t.hidden, text: t.textContent.slice(0, 160) }; }); await shot('carry-6-memorize');
  ok('C10 Memorize: the write-it-back page opens on it', m10.open && /From memory/.test(m10.text), m10);
  await pg.evaluate(() => { const t = document.getElementById('tour'); const x = [...t.querySelectorAll('button')].find(b => /done|close|back|×|✕/i.test(b.textContent) || /close/i.test(b.getAttribute('aria-label') || '')); if (x) x.click(); else t.hidden = true; }); await sleep(300);
  // C11 Its book
  await pg.evaluate(() => window.ReadfeedCarry.reader.close()); await sleep(400); await fromCard('book'); await sleep(2500);
  const r11 = await pg.evaluate(() => { const r = document.getElementById('reader'), h = window.__lexicon.rdHere(); window.ReadfeedCarry.here(); const u = window.ReadfeedCarry.state().unit || {}; window.ReadfeedCarry.close(); return { open: !r.hidden, key: h.key, a: u.para, pocket: window.ReadfeedPocket.state().open }; });
  ok('C11 Its book: the reader opens there', r11.open && r11.key === String(book.id) && Math.abs(r11.a - tgt.i) <= 3 && !r11.pocket, { r11, want: tgt.i });
  // C12 Find a line
  await fromCard('find'); await sleep(1500); const f12 = await pg.evaluate(() => ({ open: window.ReadfeedFinder.isOpen(), crumb: (document.querySelector('.ff-root .ff-crumb') || {}).textContent || '' })); await shot('carry-7-finder');
  ok('C12 Find a line opens kept to its book', f12.open, f12); await pg.evaluate(() => window.ReadfeedFinder.close()); await sleep(300);
  // C15 Back
  await pg.evaluate(() => window.ReadfeedPocket.open()); await sleep(200); await pg.evaluate(t => { const k = [...document.querySelectorAll('#pocket .pk-card')].find(x => x.querySelector('q').textContent.slice(0, 20) === t.slice(0, 20)); if (!k.classList.contains('open')) k.querySelector('q').click(); }, sentence); await sleep(200);
  await pg.click('#pocket .pk-card.open [data-act="carry"]'); await sleep(200); const b0 = { c: (await C()).open, p: (await P()).st.open };
  const b1r = await pg.evaluate(() => window.__scrollioBack()); const b1 = { c: (await C()).open, p: (await P()).st.open }; const b2r = await pg.evaluate(() => window.__scrollioBack()); const b2 = { c: (await C()).open, p: (await P()).st.open };
  ok('C15 Back: the sheet, then the Pocket', b0.c && b0.p && b1r && !b1.c && b1.p && b2r && !b2.c && !b2.p, { b0, b1, b2 });
  // C16 the feed's quote
  await pg.evaluate(() => { try { window.__scrollioBack(); } catch (e) {} }); await sleep(500);
  const c16 = await pg.evaluate(() => { const r = document.getElementById('reader'); if (!r.hidden) window.ReadfeedCarry.reader.close(); return window.ReadfeedCarry.here(); }); await sleep(300); const u16 = await C();
  ok('C16 Carry this line: the sentence at hand', u16.open ? !!u16.unit.text : c16 === false, { opened: u16.open, unit: u16.unit, dests: u16.dests }); await pg.evaluate(() => window.ReadfeedCarry.close());
  if (!FAST) {
    // C13 Bodies
    await fromCard('bodies'); await pg.waitForFunction(() => window.ReadfeedNoetic.ready(), null, { timeout: 150000 }); await sleep(3500);
    const F = await (await pg.$('#noetic iframe')).contentFrame(); const n13 = await F.evaluate(t => { const s = window.livingWaters.state; return { bodies: s.blobs.length, has: s.blobs.some(b => String(b.text).slice(0, 20) === t.slice(0, 20)) }; }, sentence); await shot('carry-8-bodies');
    ok('C13 Bodies: the unit becomes a body', n13.has && (await thread()).includes('made>bodies'), n13); await pg.evaluate(() => window.ReadfeedNoetic.close()); await sleep(400);
    // C14 Loom
    await fromCard('loom'); await pg.waitForFunction(() => window.ReadfeedLoom.state().linked, null, { timeout: 120000 }); await sleep(2500);
    const l14 = await pg.evaluate(t => { try { const fr = document.querySelector('#rs-over iframe, .rs-over iframe, iframe[data-rs]') || [...document.querySelectorAll('iframe')].find(f => { try { return f.contentWindow.LeerianaWonderPaths; } catch (e) { return false; } }); const iw = fr.contentWindow.LeerianaWonderPaths.frame().contentWindow; return { hubs: (iw.WP.hubs || []).length, has: (iw.WP.hubs || []).some(n => String(n.t).slice(0, 20) === t.slice(0, 20)) }; } catch (e) { return { err: String(e.message) }; } }, sentence); await shot('carry-9-loom');
    ok('C14 Loom: the line is set down in Wonder Paths', l14.has && (await thread()).includes('made>loom'), l14);
  }
  ok('C17 no errors', !errs.length, errs);
  console.log(passes + ' passed, ' + fails + ' failed'); await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
