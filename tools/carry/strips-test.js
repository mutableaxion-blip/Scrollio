// Readfeed 251: Scroll Strips in Readfeed, Ask a voice, and the voices reading the Pocket (Jordan, 2026-12-17).
//   S1  the doors: ReadfeedStrips; the voices' tools hold the Pocket's (read_pocket, pocket_item, reading_now, keep_in_pocket, send_to) and the note says so;
//       Menu > Collections > Pocket has Scroll Strips; the Make rail holds the Scroll Strips and Pocket orbs
//   S2  the Make rail's orb opens Scroll Strips on its own, without the writing page
//   S3  from inside Scroll Strips, its own way of finding Readfeed's library finds the Pocket's tools
//   S4  its ‹ puts it away and keeps it alive; the phone's Back does too; it opens again at once
//   S5  read_pocket and pocket_item: a kept line with its source, marks and thread
//   S6  reading_now: the book open, the sentence at hand and its sentence number
//   S7  keep_in_pocket: a line a voice keeps is in the Pocket, marked kept, with the note
//   S8  send_to write: the line waits in the writing page's queue; send_to weaver: Scroll Strips is put away and the Weaver opens
//   S9  Ask a voice from Carry: Scroll Strips opens on a talk about the book with the line as the quote; the thread says asked
//   S10 a voice's answer (written as Scroll Strips writes it) lands on the line's thread, with the voice's name, and keeps the line in the Pocket
//   S11 the Pocket card has Ask a voice, and the answer shows in the thread
//   S12 no errors
//   NODE_PATH=/opt/node22/lib/node_modules node tools/carry/strips-test.js [dir for screenshots] [width height] [dsf]
//   A real answer from a voice needs a key and the network; S10 writes the answer into Scroll Strips' store the way Scroll Strips does.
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
  await ctx.route(ORIGIN + '/**', r => r.fulfill(serve(r.request().url()))); await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 240000 });  await pg.waitForFunction(() => window.__lexicon && window.ReadfeedWeaverBooks && window.ReadfeedOpenBook && window.ReadfeedStrips, null, { timeout: 90000 }); await sleep(2000);
  if (await pg.$('#squares .sq-enter')) { await pg.click('#squares .sq-enter'); await sleep(800); } await sleep(1500);
  const shot = async n => { if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, n + '.png') }); };
  const ST = () => pg.evaluate(() => window.ReadfeedStrips.state()), call = (n, d) => pg.evaluate(([n, d]) => window.ReadfeedStrips.call(n, d).then(t => { try { return JSON.parse(t); } catch (e) { return { raw: t }; } }), [n, d || {}]);
  const inner = fn => pg.evaluate(fn);   // runs in Readfeed; reaches Scroll Strips through its frames
  // S1
  const s1 = await pg.evaluate(() => { const L = window.ReadfeedLibrary, R = window.__lexicon.RAILS.LIST.find(r => r.id === 'rail-make');
    return { strips: !!window.ReadfeedStrips, tools: L.tools.map(t => t.name).filter(n => /pocket|reading_now|send_to/.test(n)), note: /Pocket/.test(L.note), row: [...document.querySelectorAll('.pocket-box button')].map(b => b.textContent), rail: R && R.tools.slice() }; });
  ok('S1 the doors, the tools, the menu row, the rail', s1.strips && s1.tools.length === 5 && s1.note && s1.row.includes('Scroll Strips') && s1.rail && s1.rail.includes('rr-strips') && s1.rail.includes('rr-pocket'), s1);
  // S2: the Make rail, its orb
  await pg.evaluate(() => window.__lexicon.railShow('rail-make')); await sleep(400); await shot('strips-0-rail');
  const orb = await pg.$('.rail.on .b-it[data-for="rr-strips"]'); if (orb) await orb.click(); else await pg.evaluate(() => document.getElementById('rr-strips').click());
  await pg.waitForFunction(() => { const s = window.ReadfeedStrips.state(); return s.open && s.alive && window.ReadfeedStrips.app(); }, null, { timeout: 60000 }).catch(() => {}); await sleep(1500);
  const s2 = await pg.evaluate(() => ({ st: window.ReadfeedStrips.state(), app: !!window.ReadfeedStrips.app(), writing: document.body.classList.contains('writing'), title: (() => { try { const d = document.querySelector('#rf-strips iframe').contentWindow.document.getElementById('log319-frame').contentWindow.document; return d.title; } catch (e) { return String(e).slice(0, 80); } })() }));
  await shot('strips-1-open');
  ok('S2 the rail opens Scroll Strips on its own, without the writing page', !!orb && s2.st.open && s2.app && !s2.writing && /Scroll Strips/.test(s2.title), s2);
  // S3
  const s3 = await pg.evaluate(() => { try { const w = document.querySelector('#rf-strips iframe').contentWindow.document.getElementById('log319-frame').contentWindow; let x = w, L = null; for (let i = 0; i < 4; i++) { if (x.ReadfeedLibrary && x.ReadfeedLibrary.tools) { L = x.ReadfeedLibrary; break; } if (x === x.parent) break; x = x.parent; } return L ? L.tools.map(t => t.name) : null; } catch (e) { return String(e); } });
  ok('S3 Scroll Strips finds the library and the Pocket\u2019s tools', Array.isArray(s3) && s3.includes('read_pocket') && s3.includes('search_passages'), s3);
  // S4
  await pg.evaluate(() => { const d = document.querySelector('#rf-strips iframe').contentWindow.document.getElementById('log319-frame').contentWindow.document; d.getElementById('bBack').click(); }); await sleep(500); const s4a = await ST();
  await pg.evaluate(() => window.ReadfeedStrips.open(null)); await sleep(600); const s4b = await ST(); await pg.evaluate(() => window.__scrollioBack()); await sleep(400); const s4c = await ST();
  ok('S4 its \u2039 and Back put it away, kept alive; it opens again', !s4a.open && s4a.alive && s4b.open && !s4c.open && s4c.alive, { s4a, s4b, s4c });
  // a book, a kept line
  const book = await pg.evaluate(() => { const L = window.ReadfeedWeaverBooks.list(); return L.find(x => /Moby/i.test(x.title)) || L[0]; });
  await pg.evaluate(k => window.ReadfeedOpenBook(k.id, 40), book); await pg.waitForFunction(() => { const r = document.getElementById('reader'); return r && !r.hidden && r.querySelectorAll('p[data-i] .rw, .ow').length > 10; }, null, { timeout: 60000 }); await sleep(2500);
  await pg.evaluate(() => { window.ReadfeedCarry.here(); window.ReadfeedCarry.send('pocket'); }); await sleep(300);
  // S5
  const r5 = await call('read_pocket', {}); const id5 = r5.items && r5.items[0] && r5.items[0].id; const p5 = id5 ? await call('pocket_item', { id: id5 }) : null;
  ok('S5 read_pocket and pocket_item', r5.kept >= 1 && r5.items[0].source && /Melville|Moby/.test(r5.items[0].source) && r5.items[0].marks.includes('kept') && p5 && p5.thread && p5.thread.length >= 2 && p5.sentence != null, { r5: r5.items && r5.items[0], p5 });
  // S6
  const r6 = await call('reading_now', {});
  ok('S6 reading_now: the book, the sentence at hand, its number', r6.where === 'a book' && r6.book === String(book.id) && r6.text && r6.sentence != null && r6.paragraph != null, r6);
  // S7
  const r7 = await call('keep_in_pocket', { text: 'Call me Ishmael.', book: String(book.id), sentence: 0, note: 'the first line' });
  const k7 = await pg.evaluate(() => window.ReadfeedPocket.items().find(x => x.text === 'Call me Ishmael.'));
  ok('S7 keep_in_pocket: kept, with its source and the note', r7.kept && k7 && k7.kept && k7.key && k7.thread.some(x => x.note === 'the first line'), { r7, k7: k7 && { key: k7.key, para: k7.para, thread: k7.thread.map(x => x.k + '>' + x.to + ':' + x.note) } });
  // S8
  const r8a = await call('send_to', { to: 'write', id: r7.id }); const q8 = await pg.evaluate(() => JSON.parse(localStorage.getItem('lexicon-feed-write-queue') || '[]').filter(o => o.op === 'add').map(o => o.item.text));
  await pg.evaluate(() => window.ReadfeedStrips.open(null)); await sleep(500); const r8b = await call('send_to', { to: 'weaver', text: 'the ungraspable phantom of life', book: String(book.id) }); await sleep(1500);
  const w8 = await pg.evaluate(() => ({ weaver: window.ReadfeedWeaver.isOpen(), strips: window.ReadfeedStrips.state().open })); await shot('strips-2-weaver'); await pg.evaluate(() => window.ReadfeedWeaver.close()); await sleep(400);
  ok('S8 send_to: write waits in the queue; weaver opens, Scroll Strips put away', r8a.done && q8.includes('Call me Ishmael.') && r8b.done && w8.weaver && !w8.strips, { r8a, r8b, w8 });
  // S9: Ask a voice
  await pg.evaluate(() => window.ReadfeedCarry.here()); await sleep(300); const c9 = await pg.evaluate(() => window.ReadfeedCarry.state());
  await pg.evaluate(() => window.ReadfeedCarry.send('ask')); await pg.waitForFunction(() => window.ReadfeedStrips.state().open && window.ReadfeedStrips.app(), null, { timeout: 30000 }).catch(() => {}); await sleep(1200);
  const q9 = await pg.evaluate(() => { try { const d = document.querySelector('#rf-strips iframe').contentWindow.document.getElementById('log319-frame').contentWindow.document, A = window.ReadfeedStrips.app(), r = A.room(); return { bar: d.getElementById('quoteBar').classList.contains('on'), quote: d.getElementById('quoteText').textContent, room: r.title, book: r.book && r.book.title }; } catch (e) { return { err: String(e) }; } });
  const t9 = await pg.evaluate(() => { const it = window.ReadfeedPocket.items().slice(-1)[0]; return it && it.thread.map(x => x.k + '>' + x.to); }); await shot('strips-3-ask');
  ok('S9 Ask a voice: Scroll Strips on a talk about the book, the line as the quote', c9.dests.includes('ask') && q9.bar && q9.quote.includes(c9.unit.text.slice(0, 30)) && /^About /.test(q9.room) && q9.quote.includes(q9.room.slice(6)) && (t9 || []).includes('asked>ask'), { dests: c9.dests, q9, t9 });
  // S10: an answer, written as Scroll Strips writes it
  const n10 = await pg.evaluate(() => { const A = window.ReadfeedStrips.app(), D = A.data(), r = A.room(), q = document.querySelector('#rf-strips iframe').contentWindow.document.getElementById('log319-frame').contentWindow.document.getElementById('quoteText').textContent.replace(/^\u21b3\s*/, '').replace(/^\u201c|\u201d$/g, '');
    const t = Date.now(); r.msgs.push({ id: 'm-me', who: 'me', t, text: 'What is he seeing here?', q }); r.msgs.push({ id: 'm-c', who: 'claude', t: t + 5, text: 'He is watching whales at play: the sentence turns a natural sight into wonder, the spouts as pipes and vents set by nature on their shoulders.' }); r.msgs.push({ id: 'm-s', who: 'hermes', t: t + 6, text: '\u2026', st: 'stream' });
    localStorage.setItem('leeriana-log.v1', JSON.stringify(D)); return window.ReadfeedStrips.harvest(); });
  const t10 = await pg.evaluate(() => { const it = window.ReadfeedPocket.items().find(x => x.thread.some(s => /^Claude: /.test(s.note || ''))); return it && it.kept && it.thread.map(x => x.k + ':' + (x.note || x.to).slice(0, 50)); }); const s10 = await ST();
  ok('S10 the voice\u2019s answer lands on the thread, named, and keeps the line; an answer still being written does not', n10 === 1 && t10 && s10.asks.some(a => a.asked && a.answers === 1), { n10, t10, asks: s10.asks });
  // S11
  await pg.evaluate(() => window.ReadfeedStrips.close()); await pg.evaluate(() => window.ReadfeedPocket.open('all')); await sleep(300);
  await pg.evaluate(() => { const it = window.ReadfeedPocket.items().find(x => x.thread.some(s => /^Claude: /.test(s.note || ''))), c = it && document.querySelector('#pocket .pk-card[data-row="i:' + it.id + '"]'); if (c) c.click(); }); await sleep(300);
  const s11 = await pg.evaluate(() => { const c = document.querySelector('#pocket .pk-card.open'); return c ? { acts: [...c.querySelectorAll('[data-act]')].map(b => b.textContent), tl: [...c.querySelectorAll('.pk-tl > div')].map(d => d.textContent.slice(0, 70)) } : null; }); await shot('strips-4-thread');
  ok('S11 the card has Ask a voice, and the answer is in its thread', s11 && s11.acts.includes('Ask a voice') && s11.tl.some(t => /Claude: He is watching whales/.test(t)), s11);
  ok('S12 no errors', !errs.length, errs);
  console.log(passes + ' passed, ' + fails + ' failed'); await b.close(); process.exit(fails ? 1 : 0); })();
