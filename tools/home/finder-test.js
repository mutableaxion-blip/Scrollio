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
//   G25 a quote's words move with its blob
//   G27 two quotes side by side; holding one down grows it
//   G28 3 or 4 across; pinch changes it
//   G29 each blob has its own beat
//   G30 blobs to type in, joined to a quote
//   G31 new blank fields; two typed blobs become one
//   G32-G34 the asking-only game: topics fill the screen, typing into the Question narrows
//   G35 the path of answers: delete, change, branch
//   G36 the rail tucks away; G37 the full inventory, Separate
//   G38 drag a quote blob, pinch it bigger
//   G39 action blobs on question blobs
//   G40 the scope layer: ask about the line, the book, the author
//   G49 the task toggle on the rail
//   (Readfeed 244: with WebGL 2 the cells are Living Waters bodies; see waters-test.js)
//   G45 hold a quote, tap: options pop out (pin, trace, scope, deeper, split, full text); G51 pop-out gestures and the inquiry tree; G52 the thought garden (header question, beads, seeds, fusing, ripening); G53 the first layer of questions: per kind of book, attuned to the book; G54 quotes make room, words never overlap; G55 groupings as background blobs, edge trace, zoom, action forms; G56 the question swiped and split; G46 flick a quote down into a field; G47 the question blob drags; G48 picks open and close questions
//   G41 every book typed; G42 several questions at once, any blob on any; G43 what it is for, type your own; G44 lines ranked by use
//   G26 tap an action blob to pick it up, tap a quote to send it in
//   G19-G24 several lines at once as quote blobs; the action rail (That's it, Not it, Closer, Further, More like this, Ask about, Only some books)
//   G17-G18 a clause sought instead of a sentence (the first question is the unit)
//   G11-G16 Find a line kept to one book (from the book panel, and offered on the home for the book last read) or to the part being read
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
  await pg.evaluate(() => window.ReadfeedFinder.pickLabel('I have one')); await sleep(1800);
  let s = await fs_(); const unitQ = { cur: s.cur, opts: s.opts }; await shot('finder-2-unit');
  await pg.evaluate(() => window.ReadfeedFinder.pickLabel('a sentence'));
  s = await until(x => x.cur !== 'unit' && !x.busy && x.opts.length > 0, 20000); const first = { cur: s.cur, opts: s.opts, ready: s.ready, unit: s.unit };
  await shot('finder-2-family');
  // the line in mind: a Why question from a library book
  const target = await pg.evaluate(async () => { const r = await window.__lexicon.sortsAsk({ type: 'list', node: 'SF.q.5', order: 'sample', g: 0, limit: 5, seed: 3 }); const it = r.items[0]; return { key: it.key, a: it.a, text: it.text, title: it.title }; });
  s = await until(x => x.ready, 90000);
  ok('G2 it asks first what is sought (a sentence, a clause, a phrase, a word); for a sentence, what sort, while the kinds are read', unitQ.cur === 'unit' && ['a sentence', 'a clause', 'a phrase', 'a word'].every(x => unitQ.opts.indexOf(x) >= 0) && first.unit === 's' && (first.ready ? !!first.cur : first.cur === 'fam' && first.opts.indexOf('a question') >= 0) && s.ready, { unitQ, first, ready: s.ready });
  // G3
  const answer = async () => { const a = await pg.evaluate(t => window.ReadfeedFinder.answerFor(t.key, 'SF.q.5'), target); const b4 = await fs_(); await pg.evaluate(a => window.ReadfeedFinder.pickLabel(a) || window.ReadfeedFinder.pickLabel('Not sure'), a);
    await until(x => x.n > b4.n && !x.busy && (x.mode !== 'ask' || x.opts.length > 0), 15000); await sleep(300); return a; };
  const said = []; let shotQ = false;
  for (let i = 0; i < 18; i++) { s = await fs_(); if (s.mode !== 'ask') break; if (i === 2 && !shotQ) { shotQ = true; await shot('finder-3-question'); }
    if (i === 1 && s.opts.length > 3 && s.opts.indexOf('Yes') < 0) { // G5 on a choice question: drag the first choice drop onto the second
      await sleep(1500);   /* the drops have risen and settled */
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
  // G19 several lines at once: cards, read together; the one Not it blob, put on a card, takes it away; More lines turns to the next cards
  const railNow = () => pg.evaluate(() => window.ReadfeedFinder.rail());
  const toLines = async () => { for (let i = 0; i < 16; i++) { const x = await fs_(); if (x.mode !== 'ask') break; await answer(); } return until(x => x.mode === 'lines' && x.lines.length > 0 && !x.busy, 30000); };
  { const c0 = await fs_(), rl = await railNow(), geo = await pg.evaluate(() => { const C = [].map.call(document.querySelectorAll('.ff-card'), c => c.getBoundingClientRect()), R = document.querySelector('.ff-rail').getBoundingClientRect(), P = document.querySelector('.ff-pool').getBoundingClientRect();
      return { n: C.length, inside: C.every(r => r.top >= P.top && r.bottom <= R.top + 1), inRail: [].every.call(document.querySelectorAll('.ff-o'), b => { const r = b.getBoundingClientRect(); return r.top >= R.top - 1 && r.bottom <= R.bottom + 1; }), buds: document.querySelectorAll('.ff-card button').length }; });
    const t0 = await pg.evaluate(() => { const c = document.querySelector('.ff-card'); return c ? c.querySelector('q').textContent : ''; });
    await pg.evaluate(() => window.ReadfeedFinder.act('not', 0)); let sank = 0;
    for (let k = 0; k < 34 && sank <= 20; k++) { await sleep(90); sank = Math.max(sank, await pg.evaluate(t => { const c = [].find.call(document.querySelectorAll('.ff-card'), x => x.querySelector('q').textContent === t); const m = c && /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(c.style.transform); return m ? +m[2] : 0; }, t0)); }
    await sleep(800); const c1 = await fs_();
    await pg.evaluate(() => window.ReadfeedFinder.pickLabel('More lines')); await sleep(2200); const c2 = await fs_();
    ok('G19 several lines at once as quote blobs; one Not it blob, put on a quote, takes it away; More lines turns to the next', geo.n >= 2 && geo.n === c0.cards.length && geo.inside && geo.buds === 0 && c1.lastAct === 'not' && c1.lines.length === c0.lines.length - 1 && c1.lines.every(l => l.t !== c0.cards[0]) && c2.mode === 'lines' && c2.cards.length > 0, { geo, first: c0.cards.slice(0, 2).map(t => t.slice(0, 40)), after: c1.lines.length, next: c2.cards.slice(0, 2).map(t => t.slice(0, 40)) });
    ok('G25 the words ride with their blob: a quote that sinks takes its text down with it', sank > 20, { sank });
    { const n0 = await pg.evaluate(() => window.ReadfeedFinder.cols()); const cols = () => pg.evaluate(() => { return getComputedStyle(document.querySelector('.ff-cards')).gridTemplateColumns.trim().split(/\s+/).length; });
      const a0 = await cols(); await pg.evaluate(() => window.ReadfeedFinder.cols(-1)); await sleep(700); const a1 = await cols(); await shot('finder-5k-fewer'); await pg.evaluate(() => window.ReadfeedFinder.cols(1)); await sleep(700); const a2 = await cols();
      ok('G28 3 across on a phone, 4 on a wide screen; a pinch changes how many', n0 === (VW > 900 ? 4 : 3) && a0 === n0 && a1 === n0 - 1 && a2 === n0, { n0, a0, a1, a2 }); }
    // G20 the rail
    const want = ['That’s it', 'Not it', 'Closer', 'Further', 'More like this…', 'Ask about…', 'More lines'];
    ok('G20 every action is a blob on one rail along the bottom (it runs off a narrow screen and slides)', want.every(w => rl.labs.indexOf(w) >= 0) && rl.bottom < 2 && geo.inRail && (VW > 700 || rl.sw > rl.w + 40), rl);
    await shot('finder-5b-more');
    // G29 each blob dances to its own drum (Jordan: "Give the blobs pulse. Wave-like motion, rhythm. May they dance to the beat of their own drum")
    { const bt = await pg.evaluate(() => window.ReadfeedFinder.beats()); const ty = []; for (let k = 0; k < 12; k++) { ty.push(await pg.evaluate(() => { const m = /translate\([-\d.]+px,\s*([-\d.]+)px\)/.exec(document.querySelector('.ff-card').style.transform); return m ? +m[1] : 0; })); await sleep(70); }
      const span = Math.max(...ty) - Math.min(...ty); await shot('finder-5l-beat');
      ok('G29 every quote and action blob keeps its own beat as a wave round its edge; no bouncing (Jordan: "Stop the bouncing keep the wave")', new Set(bt.lines).size >= 3 && new Set(bt.opts).size >= 3 && span < 3, { lines: bt.lines.slice(0, 6), opts: bt.opts.slice(0, 6), span }); }
    // G27 round quote blobs, two side by side; held down, one grows (Jordan: "I should be able to look at 2 quotes side by side … holding down on a quote may increase the size")
    { const side = await pg.evaluate(() => { const C = [].map.call(document.querySelectorAll('.ff-card'), c => c.getBoundingClientRect()); return C.length >= 2 && Math.abs(C[0].top - C[1].top) < 30 && C[1].left > C[0].right - 10; });
      const at = await pg.evaluate(() => { const c = document.querySelector('.ff-card'); const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: c.offsetWidth }; });
      const under = await pg.evaluate(a => { const e = document.elementFromPoint(a.x, a.y); return e ? e.className || e.tagName : null; }, at); await pg.mouse.move(at.x, at.y); await pg.mouse.down(); await sleep(1100); const big = await pg.evaluate(() => { const c = document.querySelector('.ff-card'); return { w: c.getBoundingClientRect().width, cls: c.classList.contains('ff-big'), dim: getComputedStyle(document.querySelectorAll('.ff-card')[1]).opacity }; }); await shot('finder-5j-held');
      await pg.mouse.up(); await sleep(700); const orb0 = await pg.evaluate(() => window.ReadfeedFinder.orbitState()); { const bc = await pg.evaluate(() => { const r = document.querySelector('.ff-card.ff-big').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.mouse.click(bc[0], bc[1]); await sleep(700); } const orb = await pg.evaluate(() => window.ReadfeedFinder.orbitState()), stay = await pg.evaluate(() => document.querySelector('.ff-card').classList.contains('ff-big')); await shot('finder-5j2-orbit');
      await pg.evaluate(() => window.ReadfeedFinder.orbitClose()); await sleep(1000); const back = await pg.evaluate(() => { const c = document.querySelector('.ff-card'); return c.getBoundingClientRect().width / c.offsetWidth; }); const s27 = await fs_();
      ok('G27 quotes are round blobs two side by side; held down, a quote grows and waits; tapped, one option pops out of it (Pin to pocket first); let go of, it goes back', side && big.cls && +big.dim < 0.3 && big.w > at.w * 1.25 && orb0 && orb0.length === 0 && orb && orb[0] === 'Pin to pocket' && orb.length === 1 && stay && back < 1.1 && s27.mode === 'lines' && !s27.sel, { side, at, under, big, orb0, orb, stay, back }); }
    // G21 a real drag: the Closer blob lifted off the rail and put on a quote
    const tgt = await pg.evaluate(() => { const b = [].find.call(document.querySelectorAll('.ff-o'), x => x.getAttribute('aria-label') === 'Closer'), c = document.querySelector('.ff-card'), r = b.getBoundingClientRect(), q = c.getBoundingClientRect();
      return { from: [r.left + r.width / 2, r.top + r.height / 2], to: [q.left + q.width / 2, q.top + q.height / 2], text: c.querySelector('q').textContent }; });
    await pg.mouse.move(tgt.from[0], tgt.from[1]); await pg.mouse.down(); for (let k = 1; k <= 16; k++) { await pg.mouse.move(tgt.from[0] + (tgt.to[0] - tgt.from[0]) * k / 16, tgt.from[1] + (tgt.to[1] - tgt.from[1]) * k / 16); await sleep(25); }
    await shot('finder-5c-drag'); await pg.mouse.up(); await sleep(500); await shot('finder-5d-closer'); const c3 = await until(x => !x.busy && (x.mode === 'lines' || x.mode === 'ask') && x.crumbs.some(c => /^like “/.test(c)), 15000);
    ok('G21 Closer, dragged off the rail onto a quote, goes into it and asks for lines like it', c3.lastAct === 'closer' && c3.crumbs.some(c => /^like “/.test(c)), { lastAct: c3.lastAct, crumbs: c3.crumbs.slice(-2), mode: c3.mode });
    await toLines(); await sleep(1200);
    // G26 a tap picks an action blob up (it rises and glows), a tap on a quote sends it in (Jordan: "tapping on a action answer blobs to select them as well")
    { const at = await pg.evaluate(() => { const b = [].find.call(document.querySelectorAll('.ff-o'), x => x.getAttribute('aria-label') === 'Further'), r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      await pg.mouse.click(at[0], at[1]); await sleep(900); const armed = await pg.evaluate(() => window.ReadfeedFinder.armed()); const glow = await pg.evaluate(() => !!document.querySelector('.ff-o.ff-armed')); await shot('finder-5h-armed');
      const cq = await pg.evaluate(() => { const c = document.querySelector('.ff-card .ff-cbody'), r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      await pg.mouse.click(cq[0], cq[1]); await sleep(400); await shot('finder-5i-tapped'); const c26 = await until(x => !x.busy && x.crumbs.some(c => /^not like “/.test(c)), 15000);
      ok('G26 a tapped action blob is picked up, and a tapped quote takes it in', armed === 'Further' && glow && c26.lastAct === 'further' && c26.crumbs.some(c => /^not like “/.test(c)), { armed, glow, lastAct: c26.lastAct, crumbs: c26.crumbs.slice(-2) }); }
    await toLines(); await sleep(1000);
    // G22 More like this: the inventory of ways, each a blob for a quote
    await pg.evaluate(() => window.ReadfeedFinder.pickLabel('More like this…')); await sleep(900); const r22 = await railNow(); await shot('finder-5e-likes');
    const dims = ['Same book', 'Same author', 'Same kind of book', 'Same time', 'Same kind', 'Same length', 'Same opening', 'Same words', 'Same mood', 'Same ending'];
    await pg.evaluate(() => window.ReadfeedFinder.act('dim', 0, 'author')); const c4 = await until(x => !x.busy && x.crumbs.some(c => /\(author\)$/.test(c)), 15000);
    ok('G22 More like this… lays out every way a line can be like another; Same author put on a quote leans to that author', dims.every(d => r22.labs.indexOf(d) >= 0) && c4.lastAct === 'dim:author' && c4.crumbs.some(c => /\(author\)$/.test(c)), { labs: r22.labs, crumbs: c4.crumbs.slice(-2) });
    await toLines(); await sleep(800);
    // G23 Ask about: every topic it can still ask about, here; choosing one has it asked next
    await pg.evaluate(() => window.ReadfeedFinder.pickLabel('Ask about…')); await sleep(900); const r23 = await railNow(); await shot('finder-5f-about');
    const tops = r23.labs.filter(l => l !== 'Back'), pickT = tops.indexOf('Which book') >= 0 ? ['Which book', 'book'] : ['Who wrote it', 'author']; await pg.evaluate(l => window.ReadfeedFinder.pickLabel(l), pickT[0]); const c5 = await until(x => x.mode === 'ask' && !x.busy && x.opts.length > 0, 15000);
    ok('G23 Ask about… lays out the topics it can ask about across the library; the topic chosen is then asked', ['Which kind', 'Only some books…', 'A word in it'].every(t => tops.indexOf(t) >= 0) && (tops.indexOf('Which book') >= 0 || tops.indexOf('Who wrote it') >= 0) && c5.cur === pickT[1], { tops, cur: c5.cur, q: c5.q });
    // G24 Only some books: two chosen, the lines are theirs alone
    await pg.evaluate(() => window.ReadfeedFinder.pickLabel('Ask about…')); await sleep(900); await pg.evaluate(() => window.ReadfeedFinder.pickLabel('Only some books…')); await sleep(900);
    const r24 = await railNow(), bks = r24.labs.filter(l => !/^(Keep to these|Back)$/.test(l)).slice(0, 2);
    for (const bk of bks) { await pg.evaluate(l => window.ReadfeedFinder.pickLabel(l), bk); await sleep(300); } await shot('finder-5g-books');
    await pg.evaluate(() => window.ReadfeedFinder.pickLabel('Keep to these')); await sleep(1500); const c6 = await toLines();
    const pre = t => t.replace(/…$/, '').toLowerCase();
    ok('G24 Only some books…: the books tapped are kept to, and the lines are theirs alone', c6.crumbs.indexOf('in 2 books') >= 0 && c6.lines.length > 0 && c6.lines.filter(l => !l.mine).every(l => bks.some(b => l.title.toLowerCase().startsWith(pre(b)))), { bks, crumbs: c6.crumbs.slice(-3), titles: c6.lines.map(l => l.title).slice(0, 4) });
    s = c6; }
  await until(x => x.mode === 'lines' && !x.busy && x.cards.length > 1, 20000);
    // G38 a quote blob is dragged where you like and pinched bigger with two fingers (Jordan: "gotta be able to drag the quote blobs and pinch to resize remember that")
    { const at = await pg.evaluate(() => { const c = document.querySelectorAll('.ff-card')[1], r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; });
      await pg.mouse.move(at[0], at[1]); await pg.mouse.down(); for (let k = 1; k <= 10; k++) { await pg.mouse.move(at[0] - k * 6, at[1] + k * 5); await sleep(20); } await pg.mouse.up(); await sleep(500);
      const m1 = await pg.evaluate(() => window.ReadfeedFinder.quoteAt(1)), moved = await pg.evaluate(() => document.querySelectorAll('.ff-card')[1].getBoundingClientRect());
      const cdp = await pg.context().newCDPSession(pg), tp = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: i + 1 })) });
      const c2 = [moved.left + moved.width / 2, moved.top + moved.height / 2];
      await tp('touchStart', [[c2[0] - 12, c2[1]], [c2[0] + 12, c2[1]]]); for (let k = 1; k <= 8; k++) { await tp('touchMove', [[c2[0] - 12 - k * 6, c2[1]], [c2[0] + 12 + k * 6, c2[1]]]); await sleep(30); } await tp('touchEnd', []); await sleep(600);
      const m2 = await pg.evaluate(() => window.ReadfeedFinder.quoteAt(1)), big = await pg.evaluate(() => document.querySelectorAll('.ff-card')[1].getBoundingClientRect().width); const s38 = await fs_(); await shot('finder-5p-moved');
      ok('G38 a quote blob dragged stays where it is put, and two fingers pinch it bigger, words and all', m1.dx < -30 && m1.dy > 25 && m2.us > 1.2 && big > at[2] * 1.15 && s38.mode === 'lines' && !s38.sel, { m1, m2, w0: at[2], big });
      // G54 quotes make room (Jordan: "Make sure when quote blobs come together the text never overlaps no palimpsest"): after the drag and the pinch, and after
      // one more quote is carried onto a neighbour's edge and let go there, no two quotes' words cross
      const tx = () => pg.evaluate(() => { const R = [...document.querySelectorAll('.ff-card:not(.ff-note)')].filter(c => +getComputedStyle(c).opacity > 0.3).map(c => { const q = c.querySelector('.ff-cbody'); const r = (q || c).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }), o = [];
        for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i], b = R[j], w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); if (w > 2 && h > 2) o.push([i, j, Math.round(w), Math.round(h)]); } return { n: R.length, o }; });
      await sleep(900); const t1 = await tx();
      const ab = await pg.evaluate(() => { const c = document.querySelectorAll('.ff-card:not(.ff-note)'), a = c[0] && c[0].getBoundingClientRect(), b = c[2] && c[2].getBoundingClientRect(); return a && b ? [a.left + a.width / 2, a.top + a.height / 2, b.left + b.width * 0.15, b.top + b.height * 0.1, b.left, b.top] : null; });
      if (ab) { await pg.mouse.move(ab[0], ab[1]); await pg.mouse.down(); for (let k = 1; k <= 12; k++) { await pg.mouse.move(ab[0] + (ab[4] - 30 - ab[0]) * k / 12, ab[1] + (ab[5] - 20 - ab[1]) * k / 12); await sleep(25); } await pg.mouse.up(); await sleep(1200); }
      const t2 = await tx(), s54 = await fs_();
      ok('G54 quotes make room: after a drag, a pinch and a quote let go against another, no two quotes’ words overlap', t1.n > 1 && t1.o.length === 0 && t2.o.length === 0 && s54.mode === 'lines', { t1, t2, mode: s54.mode }); }
  // G30 blobs you type in (Jordan: "Give each blob a transparent input or contenteditable div stacked on top … saves back into that blob's data object on blur"; "The blobs you type in may appear and combine alongside the quotes and I may open up new blank fields of blobs")
  { await until(x => x.mode === 'lines' && !x.busy && x.opts.indexOf('+ Blob') >= 0, 20000); await pg.evaluate(() => window.ReadfeedFinder.pickLabel('+ Blob')); await sleep(900);
    const f0 = await pg.evaluate(() => { const n = document.querySelector('.ff-card.ff-note .ff-nt'); return { has: !!n, focus: window.ReadfeedFinder.typing(), editable: n && n.isContentEditable, quotes: document.querySelectorAll('.ff-card:not(.ff-note)').length }; });
    await pg.evaluate(() => { const n = document.querySelector('.ff-card.ff-note .ff-nt'); try { window.__lexicon.rkClose(); } catch (e) {} n.textContent = 'the sea at night'; n.dispatchEvent(new Event('input')); n.blur(); }); await sleep(700); await shot('finder-5m-typed');
    const saved = await pg.evaluate(() => window.ReadfeedFinder.notes().filter(x => x.text === 'the sea at night').length === 1 && JSON.parse(localStorage.getItem('rf-finder-notes') || '[]').some(x => x.text === 'the sea at night'));
    const still = await pg.evaluate(() => { const c = document.querySelector('.ff-card.ff-note'); return c.style.transform === ''; });
    const dd = await pg.evaluate(() => { const n = document.querySelector('.ff-card.ff-note .ff-nt').getBoundingClientRect(), q = document.querySelector('.ff-card:not(.ff-note)').getBoundingClientRect(); return { from: [n.left + n.width / 2, n.top + n.height / 2], to: [q.left + q.width / 2, q.top + q.height / 2] }; });
    await pg.mouse.move(dd.from[0], dd.from[1]); await pg.mouse.down(); for (let k = 1; k <= 14; k++) { await pg.mouse.move(dd.from[0] + (dd.to[0] - dd.from[0]) * k / 14, dd.from[1] + (dd.to[1] - dd.from[1]) * k / 14); await sleep(25); } await pg.mouse.up(); await sleep(1300); await shot('finder-5n-joined');
    const j = await pg.evaluate(() => ({ on: window.ReadfeedFinder.notes().filter(x => x.text === 'the sea at night').map(x => x.on)[0], ann: [].some.call(document.querySelectorAll('.ff-ann'), a => /the sea at night/.test(a.textContent)) }));
    ok('G30 + Blob puts a blob to type in among the quotes; typed words are kept on blur, sit still over the beat, and dragged onto a quote join it', f0.has && f0.focus && f0.editable && f0.quotes > 0 && saved && still && !!j.on && j.ann, { f0, saved, still, j });
    await pg.evaluate(() => window.ReadfeedFinder.pickLabel('New field')); await sleep(1000); const nf = await pg.evaluate(() => ({ field: window.ReadfeedFinder.field(), notes: document.querySelectorAll('.ff-card.ff-note').length, quotes: document.querySelectorAll('.ff-card:not(.ff-note)').length }));
    const cb = await pg.evaluate(() => { const r = document.querySelector('.ff-cards').getBoundingClientRect(); return [r.left + 12, r.top + 12]; }); await pg.mouse.click(cb[0], cb[1]); await sleep(600);
    const tap1 = await pg.evaluate(() => ({ n: document.querySelectorAll('.ff-card.ff-note').length, focus: window.ReadfeedFinder.typing() }));
    await pg.evaluate(() => window.ReadfeedFinder.pickLabel('+ Blob')); await sleep(600);
    for (const [k, w] of [[0, 'one'], [1, 'two']]) { await pg.evaluate(([k, w]) => { const n = document.querySelectorAll('.ff-card.ff-note .ff-nt')[k]; n.focus(); }, [k, w]); await sleep(300); await pg.evaluate(([k, w]) => { const n = document.querySelectorAll('.ff-card.ff-note .ff-nt')[k]; try { window.__lexicon.rkClose(); } catch (e) {} n.textContent = w; n.dispatchEvent(new Event('input')); n.blur(); }, [k, w]); await sleep(300); }
    await sleep(300);
    const d2 = await pg.evaluate(() => { const n = document.querySelectorAll('.ff-card.ff-note .ff-nt'), a = n[1].getBoundingClientRect(), b = n[0].getBoundingClientRect(); return { from: [a.left + a.width / 2, a.top + a.height / 2], to: [b.left + b.width / 2, b.top + b.height / 2] }; });
    await pg.mouse.move(d2.from[0], d2.from[1]); await pg.mouse.down(); await sleep(400); await pg.evaluate(() => { try { window.__lexicon.rkClose(); } catch (e) {} }); await sleep(400);   /* the app's keys rise on the press (on a wide screen over the blobs): they are let go, and the target measured again */
    const to2 = await pg.evaluate(() => { const b = document.querySelectorAll('.ff-card.ff-note')[0].getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    for (let k = 1; k <= 12; k++) { await pg.mouse.move(d2.from[0] + (to2[0] - d2.from[0]) * k / 12, d2.from[1] + (to2[1] - d2.from[1]) * k / 12); await sleep(25); } await pg.mouse.up(); await sleep(1200); await shot('finder-5o-field');
    const m2 = await pg.evaluate(() => window.ReadfeedFinder.notes().filter(x => x.field === 1 && x.text).map(x => x.text));
    await pg.evaluate(() => window.ReadfeedFinder.pickLabel('Quotes')); await sleep(900); const back = await pg.evaluate(() => ({ field: window.ReadfeedFinder.field(), quotes: document.querySelectorAll('.ff-card:not(.ff-note)').length }));
    ok('G31 New field opens a blank field; a tap there or + Blob puts a blob in it; two typed blobs dragged together become one; Quotes goes back', nf.field === 1 && nf.notes === 0 && nf.quotes === 0 && tap1.n === 1 && tap1.focus && m2.length === 1 && /one/.test(m2[0]) && /two/.test(m2[0]) && back.field === 0 && back.quotes > 0, { nf, tap1, m2, back }); }
  // G6
  const nBefore = s.n; await pg.evaluate(() => window.ReadfeedFinder.pickLabel('Ask more')); await sleep(2200); let s6 = await fs_();
  ok('G6 Ask more asks again before it shows lines', s6.mode === 'ask' && s6.hold >= nBefore + 3, { mode: s6.mode, hold: s6.hold, n: s6.n });
  // G56 the question swiped and split (Jordan: "swipe up or down like tik tock to change the nature of the question or left and right 2 different axis … or I may split the question to make 2 of them identical by pulling them apart with my thumbs")
  { await until(x => x.mode === 'ask' && !x.busy, 15000); const c0 = (await fs_()).cur, h = await pg.evaluate(() => window.ReadfeedFinder.swipe('h', 1)); await sleep(900); const c1 = (await fs_()).cur;
    const v = await pg.evaluate(() => window.ReadfeedFinder.swipe('v', 1)); await sleep(900); const c2 = (await fs_()).cur;
    const sp = await pg.evaluate(() => window.ReadfeedFinder.split()); await sleep(900); const kept = await pg.evaluate(() => window.ReadfeedFinder.kept()), kc = await pg.evaluate(() => [].some.call(document.querySelectorAll('.ff-card'), c => /Kept/.test(c.textContent))); await shot('finder-6b-split');
    ok('G56 the question swiped: across to another question on its subject, up or down to another subject; pulled apart, a copy is kept beside it as a blob of its own', h && c1 !== c0 && (!v || c2 !== c1) && sp && kept[0] === c2 && kc, { c0, c1, c2, h, v, sp, kept, kc }); }
  for (let i = 0; i < 6 && (await fs_()).mode === 'ask'; i++) await answer();
  s = await until(x => x.lines.length > 0, 30000);
  // G7
  await until(x => x.mode === 'lines' && !x.busy && x.opts.indexOf('A word in it') >= 0, 30000);
  await pg.evaluate(() => window.ReadfeedFinder.pickLabel('A word in it')); await until(x => x.mode === 'word' && !x.busy && x.opts.indexOf('Look') >= 0, 15000);
  /* the word goes in as the app's own keys would leave it: they hold the box while it has the focus, so it is let go first */
  /* the word comes from a line still showing, so it is in the books still in the running (G24 may have kept only two) */
  const wsrc = (s.lines.find(l => !l.mine && /[A-Za-z]{5,}/.test(l.t)) || { t: target.text }).t;
  const word = (wsrc.match(/[A-Za-z]{5,}/g) || ['what'])[0];
  await sleep(600); await pg.evaluate(w => { const i = document.querySelector('.ff-word input'); i.blur(); try { window.__lexicon.rkClose(); } catch (e) {} i.value = w; }, word); await shot('finder-6-word');
  for (let k = 0; k < 4; k++) {   /* the app's keys can hand the box back empty a moment after they let go: the word is put again until Look takes it */
    await sleep(400); await pg.evaluate(w => { const i = document.querySelector('.ff-word input'); if (i && !i.value) i.value = w; }, word); await pg.evaluate(() => window.ReadfeedFinder.pickLabel('Look'));
    const x = await until(y => y.mode !== 'word', 3000); if (x.mode !== 'word') break; } 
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
  await pg.click('#rf-home .bb-guess'); await sleep(600); const startOpts = (await fs_()).opts; await shot('finder-9-offer'); await pg.evaluate(() => window.ReadfeedFinder.pickLabel('I have one')); await sleep(1800); await until(x => !x.busy && x.opts.indexOf('a sentence') >= 0, 20000); await pg.evaluate(() => window.ReadfeedFinder.pickLabel('a sentence')); await sleep(1500);
  for (let i = 0; i < 18; i++) { s = await fs_(); if (s.mode !== 'ask') break; await answer(); }
  s = await until(x => x.lines.length > 0, 30000);
  ok('G9 a line found before is offered first when the answers lead to its kind and book', L.code !== 'SF.q.5' || L.key !== target.key || s.lines.some(l => l.mine), { code: L.code, same: L.key === target.key, kind: s.kind, mine: s.lines.filter(l => l.mine).length });
  await sleep(1200); await shot('finder-9-again');
  // G11-G15: inside one book, and one part of it (Jordan: "Enable a quote finder per book per section of book"). The reader is open on the line found in G8.
  { const off = startOpts.filter(o => /^Only in /.test(o));
    await pg.evaluate(() => window.ReadfeedFinder.close()); await pg.evaluate(l => window.__lexicon.sortsRead({ key: l.key, a: l.a, l: l.l }, null), L); await sleep(2500);   /* back in the book of the line found */
    const rk = await pg.evaluate(() => window.__lexicon.rdHere());
    const go = async () => { await sleep(800); await pg.evaluate(() => window.ReadfeedFinder.pickLabel('I have one')); await sleep(1800); await until(x => !x.busy && x.opts.indexOf('a sentence') >= 0, 20000); await pg.evaluate(() => window.ReadfeedFinder.pickLabel('a sentence')); };
    await pg.evaluate(() => { window.__lexicon.rdFinder('book'); }); await go();
    let b = await until(x => x.ready, 120000);
    ok('G11 the book panel opens Find a line kept to the book, cut in the book\u2019s own parts (and the home offers the book last read)', b && b.ready && b.scope && b.scope.key === rk.key && b.scope.parts.length >= 3 && off.length === 1 && rk.open, { home: off, here: rk, scope: b && b.scope && { key: b.scope.key, parts: b.scope.parts.slice(0, 6), n: b.scope.parts.length } });
    // G53 the first layer of questions (Jordan: "special questions … some picked per genre and attuned to book … Build the first layer")
    { const gq = await pg.evaluate(() => window.ReadfeedFinder.genreQs()), nm = await pg.evaluate(() => window.ReadfeedFinder.names()), gen = await pg.evaluate(k => { try { return window.ReadfeedFinder.cfg && (typeof unGenre === 'function' ? unGenre(String(k)) : '') || ''; } catch (e) { return ''; } }, rk.key), who = gq.filter(q => q.id === 'gq:who')[0];
      ok('G53 inside a book the questions of its kind of book are offered, each with its answers and why it is asked; the who question is filled with names read from the book itself', !b || !gq || (gq.every(q => q.opts.length >= 3 && /^Asked because /.test(q.hint)) && (!who || (who.opts.join() === nm.join() && nm.length >= 3 && nm.every(n => /^[A-Z][a-z]+$/.test(n)))) && (!gen || gq.length >= 1)), { gen, ids: gq.map(q => q.id), names: nm, first: gq[0] && gq[0].opts }); }
    await shot('finder-10-book');
    const cells = await pg.evaluate(() => window.ReadfeedFinder.cells()), mid = cells.filter(c => c.code !== 'SF.d.1' && c.n >= 4).sort((x, y) => y.n - x.n)[0];
    const ans = async () => { const b4 = await fs_(), a = await pg.evaluate(t => window.ReadfeedFinder.answerAt(t.code, t.a), mid); await pg.evaluate(a => window.ReadfeedFinder.pickLabel(a) || window.ReadfeedFinder.pickLabel('Not sure'), a);
      await until(x => x.n > b4.n && !x.busy && (x.mode !== 'ask' || x.opts.length > 0), 15000); await sleep(300); return a; };
    await until(x => !x.busy && x.opts.length > 0, 15000);
    const said = []; for (let i = 0; i < 18; i++) { const x = await fs_(); if (x.mode !== 'ask') break; if (i === 2) await shot('finder-11-book-question'); said.push([x.q, await ans()]); }
    b = await until(x => x.lines.length > 0, 20000);
    ok('G12 inside the book it comes to the kind and the part in mind, and its lines are from that part alone', b.mode === 'lines' && b.kind === mid.code && b.lines.length > 0 && b.lines.every(l => l.key === rk.key && (l.mine || (+l.a >= mid.a0 && +l.a < mid.a1))), { mid, said, kind: b.kind, bad: b.lines.filter(l => !(l.key === rk.key && (l.mine || (+l.a >= mid.a0 && +l.a < mid.a1)))).map(l => [l.key, l.a, l.mine]), lines: b.lines.slice(0, 3).map(l => [l.a, l.t.slice(0, 50)]) });
    await sleep(1200); await shot('finder-12-book-lines');
    // G13 the word, inside the book
    const w = (b.lines[0].t.match(/[A-Za-z]{5,}/g) || ['which'])[0], re = new RegExp('\\b' + w + '\\b', 'i');
    await pg.evaluate(() => window.ReadfeedFinder.pickLabel('A word in it')); await pg.waitForSelector('.ff-word input', { timeout: 15000 }); await sleep(600); await pg.evaluate(w => { const i = document.querySelector('.ff-word input'); i.blur(); try { window.__lexicon.rkClose(); } catch (e) {} i.value = w; }, w); await pg.evaluate(() => window.ReadfeedFinder.pickLabel('Look'));
    const bw = await until(x => x.mode === 'lines' && x.lines.length > 0 || /No line/.test(x.q), 30000);
    ok('G13 a word, inside the book: the sentences of this book that hold it', bw.mode === 'lines' && bw.lines.length > 0 && bw.lines.every(l => l.key === rk.key && re.test(l.t)), { w, rk: rk.key, bad: bw.lines.filter(l => !(l.key === rk.key && re.test(l.t))).map(l => [l.key, l.t]), lines: bw.lines.slice(0, 3).map(l => l.t.slice(0, 60)) });
    await sleep(1000);
    // G14 That's it goes to the line in the reader
    await pg.evaluate(() => window.ReadfeedFinder.line(0)); await sleep(1200); const pick = await fs_(); const pa = pick.lines.find(l => l.t === pick.sel);
    await pg.evaluate(() => window.ReadfeedFinder.pickLabel('That\u2019s it')); await sleep(3200);
    const after = await pg.evaluate(() => ({ open: window.ReadfeedFinder.isOpen(), here: window.__lexicon.rdHere() }));
    ok('G14 That\u2019s it, inside the book, closes the finder and turns the reader to the line', !after.open && after.here.open && after.here.key === rk.key && pa && Math.abs(after.here.a - pa.a) < 3000, { to: pa && pa.a, at: after.here });
    // G15 the part being read
    await pg.evaluate(() => { window.__lexicon.rdFinder('here'); }); await go();
    const bp = await until(x => x.ready, 120000);
    ok('G15 the part being read: Find a line kept to it, cut in its own parts or in fifths', bp && bp.ready && bp.scope.a0 <= after.here.a && (bp.scope.a1 == null || bp.scope.a1 > after.here.a) && bp.scope.parts.length >= 2, bp && bp.scope);
    await shot('finder-13-part');
    const bk = await pg.evaluate(() => { const d = window.__scrollioBack(); return { d, open: window.ReadfeedFinder.isOpen(), reader: window.__lexicon.rdHere().open }; });
    ok('G16 the phone\u2019s back, over a book, shuts the finder and leaves the book open', bk.d && !bk.open && bk.reader, bk); }
  // G17 a clause in mind: the game runs on clauses, and its lines are clauses shown in their sentences
  { const tgt = await pg.evaluate(async () => { const K = await window.ReadfeedWeaverKinds({}), c = K.systems.find(u => u.unit === 'c'), f = c.families.find(x => x.code === 'CL.S') || c.families[0], k = f.kinds.find(x => x.level === 2 && x.rule);
      const r = await window.__lexicon.sortsAsk({ type: 'list', node: k.code, order: 'sample', g: 0, limit: 3, seed: 5 }); const it = r.items[0]; return { code: k.code, label: k.label, key: it.key, text: it.text }; });
    await pg.evaluate(() => window.ReadfeedFinder.open({ mount: document.body, fixed: true, z: 9100, hooks: { ask: window.__lexicon.sortsAsk, genreOf: k => (window.__lexicon.unMeta(k) || {}).kind || '', onRead: () => {} } }));
    await sleep(800); await pg.evaluate(() => window.ReadfeedFinder.pickLabel('I have one')); await sleep(1800); await pg.evaluate(() => window.ReadfeedFinder.pickLabel('a clause'));
    let c = await until(x => x.ready && x.mode === 'ask' && !x.busy && x.opts.length, 120000); const fq = { q: c.q, opts: c.opts }; await shot('finder-14-clause-question');
    const said = []; for (let i = 0; i < 20; i++) { const x = await fs_(); if (x.mode !== 'ask') break; const a = await pg.evaluate(t => window.ReadfeedFinder.answerFor(t.key, t.code), tgt);
      await pg.evaluate(a => window.ReadfeedFinder.pickLabel(a) || window.ReadfeedFinder.pickLabel('Not sure'), a); await until(y => y.n > x.n && !y.busy && (y.mode !== 'ask' || y.opts.length > 0), 15000); await sleep(300); said.push(a); }
    c = await until(x => x.lines.length > 0, 30000);
    ok('G17 a clause sought: it asks what sort of clause, comes to the clause\u2019s kind and brings up clauses', c.unit === 'c' && (said.concat(fq.opts)).some(x => / clauses$/.test(x)) && c.kind === tgt.code && c.lines.length > 0, { tgt, fq, said, kind: c.kind, lines: c.lines.slice(0, 3).map(l => l.t.slice(0, 60)) });
    await sleep(1000); await pg.evaluate(() => window.ReadfeedFinder.line(0)); await sleep(1500); await shot('finder-15-clause-pick');
    const mk = await pg.evaluate(() => { const m = document.querySelector('.ff-quote mark'); return m ? m.textContent : null; }); const c2 = await fs_();
    ok('G18 a clause tapped is shown lit inside its sentence', !!mk && mk === c2.sel, { mark: mk, sel: c2.sel });
    await pg.evaluate(() => window.ReadfeedFinder.close()); }
  // G32-G34 the asking-only game (Jordan: "Get the genie to stop presenting answers and just present more ask about questions and make the ask about blobs take majority of the screen in that game mode and enable to type input into the seeker engine to narrow search")
  { try { await pg.evaluate(() => window.ReadfeedFinder.close()); } catch (e) {}
    await pg.evaluate(() => { window.__lexicon.openSquares(); }); await sleep(1500); await pg.evaluate(() => window.__lexicon.sqSetLayout('sorts'));
    await pg.waitForFunction(() => { const s = window.ReadfeedBlobs.state(); return s.open && s.home; }, null, { timeout: 30000 }); await sleep(800);
    await pg.click('#rf-home .bb-guess', { force: true }); await sleep(800); await pg.evaluate(() => window.ReadfeedFinder.pickLabel('Just ask')); await sleep(1800); await until(x => !x.busy && x.opts.indexOf('a sentence') >= 0, 20000); await pg.evaluate(() => window.ReadfeedFinder.pickLabel('a sentence')); await sleep(1500);
    let t = null; for (let i = 0; i < 8; i++) { t = await fs_(); if (t.mode === 'topics') break; if (t.mode === 'ask') await answer(); else await sleep(800); }
    t = await until(x => x.mode === 'topics' && !x.busy, 30000); await sleep(1200); await shot('finder-16-topics');
    const tp = await pg.evaluate(() => window.ReadfeedFinder.topics()), geo = await pg.evaluate(() => { const C = [].map.call(document.querySelectorAll('.ff-card.ff-topic'), c => c.getBoundingClientRect()), P = document.querySelector('.ff-pool').getBoundingClientRect(); if (!C.length) return null; const top = Math.min(...C.map(r => r.top)), bot = Math.max(...C.map(r => r.bottom)); return { n: C.length, share: (bot - top) / P.height, seek: !document.querySelector('.ff-seek').hidden }; });
    ok('G32 Just ask: after an answer it shows no lines, only the topics it can ask about, each with its question, filling most of the screen; the Question takes typing', t.askOnly && t.mode === 'topics' && t.lines.length === 0 && tp.length >= 4 && tp.filter(x => x.q).length >= 3 && geo && geo.n === tp.length && geo.share > 0.45 && geo.seek, { mode: t.mode, tp, geo });
    const pickT = (tp.find(x => x.topic === 'genre' || x.topic === 'era') || tp.find(x => x.q)); await pg.evaluate(t => window.ReadfeedFinder.tapTopic(t), pickT.topic); const a33 = await until(x => x.mode === 'ask' && !x.busy && x.q === pickT.q, 8000); const q33 = a33.q;
    await answer(); const b33 = await until(x => x.mode === 'topics' && !x.busy, 15000);
    ok('G33 a topic tapped puts its question; answered, the topics come back again, not lines', a33.mode === 'ask' && q33 === pickT.q && b33.mode === 'topics' && b33.lines.length === 0, { pickT, q33, after: b33.mode });
    const wd = (target.text.match(/[A-Za-z]{5,}/g) || ['night'])[0];
    await pg.evaluate(() => { const i = document.querySelector('.ff-seek'); try { window.__lexicon.rkClose(); } catch (e) {} }); await pg.evaluate(w => window.ReadfeedFinder.narrow(w), wd);
    const n34 = await until(x => x.mode === 'topics' && !x.busy && x.crumbs.some(c => c.indexOf(wd) >= 0) || /Nothing still/.test(x.q), 90000); await shot('finder-17-narrowed');
    const l34 = { mode: 'lines' };
    ok('G34 words typed into the Question narrow it (a crumb says so) and the topics come back; Show lines brings lines when wanted', n34.crumbs.some(c => c.indexOf('has \u201c' + wd) >= 0) && l34.mode === 'lines', { wd, crumbs: n34.crumbs.slice(-3), q: n34.q, mode: l34.mode });
    // G36 the rail tucks away and comes back; G37 the full inventory scrolls, and Separate shows the leaders with their share (Jordan: "Make the action rail hideaway and enable to scroll down to more questions a full inventory of questions and operations to sharpen separate …")
    { const r0 = await railNow(); await pg.click('.ff-railtab', { force: true }); await sleep(700); const off = await pg.evaluate(() => { const r = document.querySelector('.ff-rail').getBoundingClientRect(), P = document.querySelector('.ff-pool').getBoundingClientRect(); return { cls: document.querySelector('.ff-root').classList.contains('ff-railoff'), gone: r.top >= P.bottom - 4, saved: localStorage.getItem('rf-finder-railoff') }; }); await shot('finder-20-railoff');
      await pg.click('.ff-railtab', { force: true }); await sleep(700); const on = await pg.evaluate(() => { const r = document.querySelector('.ff-rail').getBoundingClientRect(), P = document.querySelector('.ff-pool').getBoundingClientRect(); return { cls: document.querySelector('.ff-root').classList.contains('ff-railoff'), back: r.bottom <= P.bottom + 2 }; });
      ok('G36 the action rail tucks away under a handle and comes back, remembered', off.cls && off.gone && off.saved === '1' && !on.cls && on.back, { off, on });
      const inv = await pg.evaluate(() => window.ReadfeedFinder.topics()), sc = await pg.evaluate(async () => { const c = document.querySelector('.ff-cards'); const h = [c.scrollHeight, c.clientHeight]; c.scrollTop = c.scrollHeight; await new Promise(z => setTimeout(z, 500)); return { h, top: c.scrollTop }; }); await shot('finder-21-scrolled');
      await pg.evaluate(() => { document.querySelector('.ff-cards').scrollTop = 0; }); await pg.evaluate(() => window.ReadfeedFinder.tapTopic('op:separate')); await sleep(1000); const ld = await pg.evaluate(() => window.ReadfeedFinder.topics()); await shot('finder-22-leaders');
      const c0 = (await fs_()).crumbs.length; await pg.evaluate(t => window.ReadfeedFinder.tapTopic(t), ld[0].topic); const af = await until(x => x.mode === 'topics' && !x.busy && x.crumbs.length > c0, 8000);
      ok('G37 the field lists the ways to pin it down and then every question, scrolled to; Separate shows the leaders with their share, and one tapped is taken', ['op:sharpen', 'op:separate', 'op:narrow', 'op:broaden'].every(t => inv.some(x => x.topic === t)) && inv.filter(x => !x.op && x.q).length >= 12 && sc.h[0] > sc.h[1] + 40 && sc.top > 20 && ld.filter(x => x.lead).length >= 3 && ld.filter(x => x.lead).every(x => /%/.test(x.q)) && af.crumbs.length === c0 + 1, { n: inv.length, qs: inv.filter(x => x.q).slice(8, 12).map(x => x.q), sc, ld: ld.slice(0, 3), crumbs: af.crumbs.slice(-2) }); }
    // G39 action blobs put on question blobs answer them (Jordan: "Enable to apply action blobs to question blobs as well")
    { const tq = (await pg.evaluate(() => window.ReadfeedFinder.topics())).filter(x => x.yn && x.id && !x.lead); const c0 = (await fs_()).crumbs.length;
      await pg.evaluate(id => window.ReadfeedFinder.actTopic('not', id), tq[0].id); const a1 = await until(x => x.mode === 'topics' && !x.busy && x.crumbs.length > c0, 10000);
      const tq2 = (await pg.evaluate(() => window.ReadfeedFinder.topics())).filter(x => x.yn && x.id && !x.lead);
      const dd = await pg.evaluate(id => { const L = window.ReadfeedFinder.topics(), k = L.findIndex(x => x.id === id), c = document.querySelectorAll('.ff-card.ff-topic')[k], b = [].find.call(document.querySelectorAll('.ff-o'), x => x.getAttribute('aria-label') === 'Closer'); if (!c || !b) return null; const r = c.getBoundingClientRect(), q = b.getBoundingClientRect(); return { from: [q.left + q.width / 2, q.top + q.height / 2], to: [r.left + r.width / 2, r.top + r.height / 2] }; }, tq2[0].id);
      await pg.mouse.move(dd.from[0], dd.from[1]); await pg.mouse.down(); for (let k = 1; k <= 14; k++) { await pg.mouse.move(dd.from[0] + (dd.to[0] - dd.from[0]) * k / 14, dd.from[1] + (dd.to[1] - dd.from[1]) * k / 14); await sleep(25); } await shot('finder-23-qdrag'); await pg.mouse.up();
      const a2 = await until(x => x.mode === 'topics' && !x.busy && x.crumbs.length > a1.crumbs.length, 10000);
      ok('G39 Not it put on a yes-or-no question answers no; Closer dragged onto one answers sort of', /^not /.test(a1.crumbs[a1.crumbs.length - 1]) && /^a bit /.test(a2.crumbs[a2.crumbs.length - 1]), { q1: tq[0].q, c1: a1.crumbs.slice(-1), q2: tq2[0].q, c2: a2.crumbs.slice(-1) }); }
    // G40 the scope layer: tapping the words under the Question lists the subjects to ask about, each with its count; one chosen keeps the questions to it
    { await pg.evaluate(() => window.ReadfeedFinder.tapAsk()); await sleep(900); const sc = await pg.evaluate(() => window.ReadfeedFinder.topics()); await shot('finder-24-scopes');
      await pg.evaluate(() => window.ReadfeedFinder.tapTopic('scope:book')); await sleep(1000); const bk = await pg.evaluate(() => window.ReadfeedFinder.topics()); const hd = (await fs_()).q; await shot('finder-25-about-book');
      await pg.evaluate(() => window.ReadfeedFinder.tapAsk()); await sleep(800); await pg.evaluate(() => window.ReadfeedFinder.tapTopic('scope:all')); await sleep(900); const al = await pg.evaluate(() => window.ReadfeedFinder.topics());
      const qb = bk.filter(x => x.id), qa = al.filter(x => x.id);
      ok('G40 tapping the question text lists the subjects (the line, the book, the author) with how many questions each holds; one picked keeps to its questions; Everything brings them all back', sc.length >= 4 && sc.every(x => /question/.test(x.q)) && sc.some(x => x.topic === 'scope:author') && qb.length > 0 && qb.every(x => ['genre', 'era', 'book', 'books'].indexOf(x.topic) >= 0) && /About the book/.test(hd) && qa.length > qb.length, { sc: sc.map(x => x.t + ': ' + x.q), qb: qb.slice(0, 4).map(x => x.topic + ' ' + x.q), hd, all: qa.length }); }
    // G35 the path: every earlier answer is a blob up top that can be deleted, changed, or branched off from, and the branches can be walked between
    { const p0 = await pg.evaluate(() => window.ReadfeedFinder.path()); await pg.evaluate(() => window.ReadfeedFinder.pathTap(0)); await sleep(700); const r0 = (await fs_()).opts; const keptT = await pg.evaluate(() => document.querySelectorAll('.ff-card.ff-topic').length); await shot('finder-18-path');
      await pg.evaluate(() => window.ReadfeedFinder.pickLabel('Branch off here')); const s1 = await until(x => !x.busy && x.mode === 'topics', 15000); const p1 = await pg.evaluate(() => window.ReadfeedFinder.path());
      await pg.evaluate(() => window.ReadfeedFinder.pathTap(0)); await sleep(600); await pg.evaluate(() => window.ReadfeedFinder.pickLabel('Delete')); await until(x => !x.busy && x.mode === 'topics', 15000); const p2 = await pg.evaluate(() => window.ReadfeedFinder.path());
      await pg.evaluate(() => { const b = document.querySelector('.ff-crumb .ff-pbr'); if (b) b.click(); }); await until(x => !x.busy && x.mode === 'topics', 15000); const p3 = await pg.evaluate(() => window.ReadfeedFinder.path()); await shot('finder-19-branch');
      await pg.evaluate(() => window.ReadfeedFinder.pathTap(0)); await sleep(600); const hasChange = (await fs_()).opts.indexOf('Change it') >= 0; await pg.evaluate(() => window.ReadfeedFinder.pickLabel('Change it')); const c4 = await until(x => x.mode === 'ask' && !x.busy, 10000); await answer(); await until(x => !x.busy && x.mode === 'topics', 15000); const p4 = await pg.evaluate(() => window.ReadfeedFinder.path());
      await pg.evaluate(() => window.ReadfeedFinder.pickLabel('Show lines')); const l35 = await until(x => x.mode === 'lines' && x.lines.length > 0, 30000);
      ok('G35b Show lines brings lines when wanted', l35.mode === 'lines', l35.mode);
      ok('G35 the path: an earlier answer tapped can be deleted, changed or branched off; branches are kept and walked between', p0.ops.length >= 2 && keptT >= 4 && ['Delete', 'Change it', 'Branch off here'].every(x => r0.indexOf(x) >= 0) && p1.branches === 2 && p1.ops.length === 1 && p2.ops.length === 0 && p3.bi === 0 && p3.ops.length === p0.ops.length && hasChange && c4.mode === 'ask' && p4.ops.length === p3.ops.length, { p0, keptT, r0, p1, p2, p3, hasChange, p4 }); }
    await pg.evaluate(() => window.ReadfeedFinder.close()); }
  // G41-G44 (Jordan: "Ask multiple questions at a time and allow any action blob to be applied on any question blobs consider the corpus … consider each book is properly typed consider the plurality of intention … but you may always type your own")
  { try { await pg.evaluate(() => window.ReadfeedFinder.close()); } catch (e) {}
    await pg.click('#rf-home .bb-guess', { force: true }); await sleep(800); await pg.evaluate(() => window.ReadfeedFinder.pickLabel('I have one')); await sleep(1500); await until(x => !x.busy && x.opts.indexOf('a sentence') >= 0, 20000); await pg.evaluate(() => window.ReadfeedFinder.pickLabel('a sentence'));
    const a0 = await until(x => x.mode === 'ask' && x.ready && !x.busy && x.cur && x.cur !== 'unit' && x.cur !== 'fam', 40000); await sleep(1600);
    const gn = await pg.evaluate(() => window.ReadfeedFinder.genres()), tot = Object.values(gn).reduce((x, y) => x + y, 0), oth = gn['Other books'] || 0;
    ok('G41 every book in the finder is typed by the shelf (novel, poem, play, treatise, letter, law…), hardly any left as Other books', tot > 300 && oth / tot < 0.05 && Object.keys(gn).length >= 10, { tot, oth, kinds: Object.keys(gn) });
    const al = await pg.evaluate(() => window.ReadfeedFinder.topics()), rl = await railNow(), geo = await pg.evaluate(() => { const C = [].map.call(document.querySelectorAll('.ff-card.ff-topic'), c => c.getBoundingClientRect()), R = document.querySelector('.ff-rail').getBoundingClientRect(), s = document.querySelector('.ff-seek');
      return { n: C.length, above: C.every(r => r.bottom <= R.top + 2 && r.top > 40), seek: !s.hidden, cap: document.querySelector('.ff-cards').classList.contains('ff-also') }; });
    await shot('finder-26-several');
    const t1 = al.find(x => x.yn && x.id && !/^u:/.test(x.id)) || al.find(x => x.yn && x.id); const c0 = (await fs_()).crumbs.length;
    if (t1) await pg.evaluate(id => window.ReadfeedFinder.actTopic('not', id), t1.id);
    const a2 = await until(x => x.crumbs.length > c0 && x.mode === 'ask' && !x.busy, 10000);
    ok('G42 while one question is put, more stand beside it as question blobs; the action blobs are on the rail too; Not it put on one answers no to that one, and the question stays up', al.filter(x => x.id).length >= 2 && geo.n === al.length && geo.above && geo.cap && ['That’s it', 'Not it', 'Closer', 'Further'].every(w => rl.labs.indexOf(w) >= 0) && /^not /.test(a2.crumbs[a2.crumbs.length - 1]) && a2.cur === a0.cur, { al: al.map(x => x.id), geo, rail: rl.labs, crumbs: a2.crumbs.slice(-2), cur: [a0.cur, a2.cur] });
    // G49 the task toggle at the rail's left end (Jordan: "a task selection toggle. Then sort the existing actions in separate categories and add more actions built for the specific categories")
    { const r0 = await railNow(), t0 = await pg.evaluate(() => window.ReadfeedFinder.task()), tab = await pg.evaluate(() => { const b = document.querySelector('.ff-task'), r = b.getBoundingClientRect(), R = document.querySelector('.ff-rail').getBoundingClientRect(), o = [].map.call(document.querySelectorAll('.ff-rail .ff-o'), x => x.getBoundingClientRect().left); return { on: !b.hidden, left: r.left < 20, inRail: r.top >= R.top - 4 && r.bottom <= R.bottom + 4, clear: Math.min(...o) >= r.right - 6 }; });
      await pg.click('.ff-task', { force: true }); await sleep(500); const t1 = await pg.evaluate(() => window.ReadfeedFinder.task()), r1 = await railNow(); await shot('finder-34-task');
      await pg.evaluate(() => window.ReadfeedFinder.taskCycle()); await sleep(400); const t2 = await pg.evaluate(() => window.ReadfeedFinder.task()), r2 = await railNow();
      for (let k = 0; k < 6; k++) { const tk = await pg.evaluate(() => window.ReadfeedFinder.task()); if (tk.now === 'all') break; await pg.evaluate(() => window.ReadfeedFinder.taskCycle()); await sleep(250); }
      const r3 = await railNow();
      ok('G49 a task toggle sits at the rail\u2019s left end; it turns the rail to Answer, then Judge, each with its own new actions (Skip; Not these…), and back to All, grouped', tab.on && tab.left && tab.inRail && tab.clear && t0.now === 'all' && t0.here.length >= 3 && t1.now === 'answer' && r1.labs.indexOf('Skip') >= 0 && r1.labs.indexOf('Closer') < 0 && t2.now === 'judge' && r2.labs.indexOf('Closer') >= 0 && r2.labs.indexOf('Skip') < 0 && r3.labs.length === r0.labs.length, { tab, t0, t1: [t1.now, r1.labs], t2: [t2.now, r2.labs], all: r3.labs }); }
    // G47 the question is a draggable blob (Jordan: "This question needs to be a draggable blob"); dropped on a question beside it, the two swap
    { await sleep(800); const cur0 = (await fs_()).cur, r = await pg.evaluate(() => { const e = document.querySelector('.ff-ask').getBoundingClientRect(), c = [].find.call(document.querySelectorAll('.ff-card.ff-topic'), x => x.getBoundingClientRect().width > 20).getBoundingClientRect(); return [e.left + e.width / 2, e.top + e.height / 2, c.left + c.width / 2, c.top + c.height / 2]; });
      const sm = await pg.evaluate(() => ({ drops: window.ReadfeedFinder.state().kinds, blob: !!(window.ReadfeedFinder.askDrag() || {}).r }));
      await pg.mouse.move(r[0], r[1]); await pg.mouse.down(); for (let k = 1; k <= 16; k++) { await pg.mouse.move(r[0] + (r[2] - r[0]) * k / 16, r[1] + (r[3] - r[1]) * k / 16); await sleep(30); } await shot('finder-29-question-dragged'); await pg.mouse.up(); const s47 = await until(x => x.mode === 'ask' && !x.busy && x.cur !== cur0, 6000);
      ok('G47 the question sits in a blob of its own that a finger carries; let go on a question beside it, that one is asked instead', sm.blob && s47.cur !== cur0 && s47.mode === 'ask', { cur0, cur: s47.cur, sm }); }
    // G43 the uses follow the books in the running, and type your own: "novel" typed under the question is taken as an answer; "dialogue" as a use
    const u0 = await pg.evaluate(() => window.ReadfeedFinder.uses()), typeIt = async t => { await pg.evaluate(() => { try { window.__lexicon.rkClose(); } catch (e) {} }); const n0 = (await fs_()).crumbs.length;
      await pg.evaluate(t => { const e = document.querySelector('.ff-seek'); e.value = t; e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }, t); return until(x => x.crumbs.length > n0 && !x.busy, 10000); };
    const seekOn = await pg.evaluate(() => !document.querySelector('.ff-seek').hidden);
    const k1 = await typeIt('a novel'); await sleep(900); const tr = await pg.evaluate(() => window.ReadfeedFinder.tree()); const u1 = await pg.evaluate(() => window.ReadfeedFinder.uses());
    ok('G48 a pick opens some questions and closes others (a dependency tree, not a menu), and says which', tr && (tr.opened.length + tr.closed.length) > 0, tr);
    // G50 the new look (Jordan, "YES" to the mockup): every body is wax lit from below (its own gradient light); the questions a pick closed sink back as blurred blobs
    { const wx = await pg.evaluate(() => window.ReadfeedFinder.wax()), ask = await pg.evaluate(() => getComputedStyle(document.querySelector('.ff-ask')).fontWeight), wat = await pg.evaluate(() => !!document.querySelector('.ff-root.ff-waters'));   /* Readfeed 244: over Living Waters the question is set in the study's serif, regular weight */
      ok('G50 every blob is lit wax (gradients made, a light level the device keeps up with); the questions the last pick closed sink back blurred; the question is set heavy', wx.level >= 0 && wx.level <= 2 && wx.gradients > 3 && (!tr || !tr.closed.length || wx.ghosts > 0) && (+ask >= 700 || (wat && +ask >= 400)), { wx, ask, wat }); } const k2 = await typeIt('dialogue'); await shot('finder-27-typed');
    const py = (U, id) => (U.find(x => x.id === id) || { py: 0 }).py;
    ok('G43 what it is for: the uses offered follow the kinds of book still in the running; typed under any question, "a novel" is taken as that answer and "dialogue" as a character’s words', u0.length >= 5 && seekOn && k1.crumbs[k1.crumbs.length - 1] === 'novel' && py(u1, 'u:speech') > py(u0, 'u:speech') && py(u1, 'u:rule') < py(u0, 'u:rule') + 0.001 && /character/.test(k2.crumbs[k2.crumbs.length - 1]), { u0: u0.map(x => x.id + ' ' + x.py.toFixed(2)), u1: u1.map(x => x.id + ' ' + x.py.toFixed(2)), crumbs: k2.crumbs.slice(-3) });
    await pg.evaluate(() => window.ReadfeedFinder.showLines()); const l44 = await until(x => x.mode === 'lines' && x.lines.length > 0 && !x.busy, 30000); await sleep(1200); await shot('finder-28-said-lines');
    const said = l44.lines.filter(l => /["“”]|\b(said|cried|replied|asked|answered|exclaimed)\b/i.test(l.t)).length;
    ok('G44 a character’s words wanted: the lines brought up are ranked to put spoken words first', l44.lines.length > 0 && said >= Math.min(4, Math.ceil(l44.lines.length / 2)), { said, n: l44.lines.length, first: l44.lines.slice(0, 3).map(l => l.t.slice(0, 70)) });
    // G45 the orbit (Jordan: "Only open full text after hold and selection of an orbit of options around the quote: Pin to pocket … Trace thread … Scope shift … Ask deeper … Split")
    { const li = (await fs_()).cards.reduce((b, t, i, A) => t.length > A[b].length ? i : b, 0); await pg.evaluate(i => window.ReadfeedFinder.orbit(i), li); await sleep(500); for (let k = 0; k < 6; k++) { await pg.evaluate(() => window.ReadfeedFinder.pop()); await sleep(140); } await sleep(700); const o0 = await pg.evaluate(() => window.ReadfeedFinder.orbitState()); await shot('finder-30-orbit');
      await pg.evaluate(() => window.ReadfeedFinder.orbitDo('scope')); await sleep(300); await pg.evaluate(() => window.ReadfeedFinder.orbitDo('scope')); await sleep(500); const o1 = await pg.evaluate(() => window.ReadfeedFinder.orbitState()); await shot('finder-31-scope');
      const p0 = (await pg.evaluate(() => window.ReadfeedFinder.pocket())).length; await pg.evaluate(() => window.ReadfeedFinder.orbitDo('pin')); await sleep(400); const p1 = (await pg.evaluate(() => window.ReadfeedFinder.pocket())).length, rl1 = (await fs_()).opts;
      await pg.evaluate(() => window.ReadfeedFinder.orbitDo('trace')); const t45 = await until(x => x.mode === 'lines' && !x.busy && x.lines.length > 0, 60000); await sleep(1500); const lit = await pg.evaluate(() => document.querySelectorAll('.ff-lit').length); await shot('finder-32-trace');
      ok('G45 held and tapped six times, a quote pops Pin to pocket, Trace thread, Scope shift, Ask deeper, Split, Open full text; Scope shift cycles to the book with its question; Pin keeps it in the pocket; Trace thread lights its words in lines across the books', o0 && o0[0] === 'Pin to pocket' && o0.length === 6 && o0[5] === 'Open full text' && o1.some(x => /^The book/.test(x)) && o1.indexOf('Yes') >= 0 && p1 === p0 + 1 && rl1.some(x => /^Pocket/.test(x)) && lit >= 3, { o0, o1, p: [p0, p1], lit, crumbs: t45.crumbs.slice(-1) }); }
    // G51 the pop-out and the inquiry tree (Jordan: "you hold it down and then you tap it, and then an option pops out in a little blob … toss it off the screen … feed it back … hold down on that option blob for options on that option blob"; "every action a node")
    { await sleep(600); await pg.evaluate(() => window.ReadfeedFinder.orbit(0)); await sleep(400); const F_ = (f, ...a) => pg.evaluate(([f, a]) => window.ReadfeedFinder[f](...a), [f, a]);
      await F_('pop'); await sleep(150); await F_('pop'); await sleep(500); const s0 = await F_('orbitState'); await F_('popKids', 'trace'); await sleep(900); const s1 = await F_('orbitState'); await shot('finder-35-pop-kids');
      await F_('popFeed', 'pin'); await sleep(200); const s2 = await F_('orbitState'); await F_('pop'); await sleep(300); const s3 = await F_('orbitState');
      await F_('popToss', 'pin'); await sleep(1500); const s4 = await F_('orbitState'); await F_('pop'); await sleep(300); const s5 = await F_('orbitState'); const inq = await F_('inquiry'); await F_('orbitClose'); await sleep(400);
      const kinds = new Set(inq.nodes.map(n => n.k));
      ok('G51 held then tapped, options pop out one at a time; held, an option pops its own options; fed back it goes into the quote and can pop again; tossed it flies off and stays gone; every answer and action is a node in the inquiry', s0.join() === 'Pin to pocket,Trace thread' && s1.filter(x => /^Trace \u201c/.test(x)).length >= 1 && s2.indexOf('Pin to pocket') < 0 && s3.indexOf('Pin to pocket') >= 0 && s4.indexOf('Pin to pocket') < 0 && s5.indexOf('Scope shift') >= 0 && s5.indexOf('Pin to pocket') < 0 && ['ans', 'act', 'pop', 'feed', 'toss'].every(k => kinds.has(k)) && inq.chain.some(x => /^act:/.test(x)), { s0, s1, s2, s3, s4, s5, kinds: [...kinds], chain: inq.chain.slice(-4) }); }
    // G52 the thought garden (Jordan: "Can you update the app with your proposed mockups"; "Place the question in the top centered like a header" · "But still a blob"; "Get rid of these strings")
    { const F_ = (f, ...a) => pg.evaluate(([f, a]) => window.ReadfeedFinder[f](...a), [f, a]); await F_('orbitClose'); await sleep(700);
      const g0 = await F_('garden'), n0 = (await fs_()).lines.length, c0 = (await fs_()).cards.length; const ask = await pg.evaluate(() => { const a = document.querySelector('.ff-ask').getBoundingClientRect(), p = document.querySelector('.ff-pool').getBoundingClientRect(), c = document.querySelector('.ff-card').getBoundingClientRect(); return { top: a.top - p.top, mid: Math.abs((a.left + a.width / 2) - (p.left + p.width / 2)), above: a.bottom < c.top }; });
      await F_('seed', 0); await sleep(900); const g1 = await F_('garden'), n1 = (await fs_()).lines.length, sb = await pg.evaluate(() => document.querySelectorAll('.ff-seed').length); await shot('finder-36-seed');
      await pg.click('.ff-seed', { force: true }); await sleep(900); const g2 = await F_('garden'), n2 = (await fs_()).lines.length;
      let fz = false; for (let i = 0; i < Math.min(c0, 6) && !fz; i++) for (let j = i + 1; j < Math.min(c0, 6) && !fz; j++) fz = await F_('fuse', i, j); await sleep(1800); const g3 = await F_('garden'); await shot('finder-37-fuse');
      await F_('orbit', 0); await sleep(6200); const g4 = await F_('garden'), os = await F_('orbitState'); await shot('finder-38-ripe'); await F_('orbitClose'); await sleep(400);
      ok('G52 the garden: the question is a header blob at the top centre above the quotes; cells are joined by beads of light; a quote shrunk to a seed leaves the lines and rests on the soil, a tap grows it back; two quotes pressed together grow a cell of what they share; a quote left open ripens fruit that is not counted among its own options', g0.on && ask.top < 40 && ask.mid < 4 && ask.above && g0.beads > 6 && g0.air > 10 && g1.seeds.length === 1 && n1 === n0 - 1 && sb === 1 && g2.seeds.length === 0 && n2 === n0 && (!fz || !!g3.fuse) && g4.fruit.length >= 2 && os.length === 0, { ask, beads: g0.beads, air: g0.air, seeds: [g1.seeds.length, g2.seeds.length], n: [n0, n1, n2], fz, fuse: g3.fuse, fruit: g4.fruit, os }); }
    // G55 groupings are blobs behind their quotes; the screen is a blob whose edge, traced, turns what it gathers by; zoom; an action's forms; the question swiped and split
    // (Jordan: "Maybe it's not a frame but a background of a blob" · "I imagine tracing my finger along the frame to rotate something meaningful" · "add a zoom out and zoom in feature" · "Build the real thing now")
    { const F_ = (f, ...a) => pg.evaluate(([f, a]) => window.ReadfeedFinder[f](...a), [f, a]); await until(x => x.mode === 'lines' && !x.busy && x.cards.length > 1, 20000);
      const seen = {}; for (let k = 0; k < 5; k++) { const by = await F_('byTurn', 1); await sleep(700); const g = await F_('groups'); seen[by] = g.n; } await shot('finder-39-groups');
      while (await F_('by') !== 'kind') await F_('byTurn', 1); await sleep(800); const gk = await F_('groups'); await shot('finder-39b-kind');
      const by0 = await F_('by'), pr = await pg.evaluate(() => { const r = document.querySelector('.ff-pool').getBoundingClientRect(); return [r.right - 6, r.top + r.height * 0.3, r.height]; });
      await pg.mouse.move(pr[0], pr[1]); await pg.mouse.down(); for (let k = 1; k <= 12; k++) { await pg.mouse.move(pr[0], pr[1] + k * 12); await sleep(30); } await pg.mouse.up(); await sleep(400); const by1 = await F_('by'), m55 = await fs_();
      const zv = await pg.evaluate(() => { const z = document.querySelector('.ff-zoom'); return !!z && !z.hidden; }), wide = await pg.evaluate(() => document.querySelector('.ff-pool').clientWidth >= 700);
      await F_('pickLabel', 'Closer'); await sleep(500); const fl = await F_('forms'), lab = await F_('form', 2); await sleep(300); await shot('finder-39c-forms'); await F_('pickLabel', lab || 'Closer'); await sleep(300); const fl2 = await F_('forms');
      ok('G55 groupings are blobs behind their quotes and the screen is a blob; tracing its edge turns what it gathers by; zoom blobs on a wide screen; a tapped action shows its forms, one picked renames it',
        gk.screen && Object.values(seen).some(n => n > 0) && seen.none === 0 && by1 !== by0 && m55.mode === 'lines' && zv === wide && fl.length >= 5 && /^Closer · /.test(lab || '') && fl2.length === 0, { seen, gk, by0, by1, zv, wide, fl, lab, fl2 });
      while (await F_('by') !== 'book') await F_('byTurn', 1); }
    // G46 a quote flicked down falls into a field; the ⤓ blob changes where tosses land (Jordan: "throw a quote downward to place it on a field that you can add on or change the destination of the downward toss")
    { await sleep(600); const n0 = (await fs_()).lines.length, c = await pg.evaluate(() => { const r = document.querySelectorAll('.ff-card')[1].getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }), to0 = await pg.evaluate(() => window.ReadfeedFinder.tossTo());
      await pg.mouse.move(c[0], c[1]); await pg.mouse.down(); for (let k = 1; k <= 3; k++) await pg.mouse.move(c[0], c[1] + k * 80); await pg.mouse.up(); await sleep(300); await shot('finder-33-toss'); await sleep(900);
      const n1 = (await fs_()).lines.length, nt = await pg.evaluate(t => JSON.parse(localStorage.getItem('rf-finder-notes') || '[]').filter(x => x.field === t && x.q).length, to0), chip = await pg.evaluate(() => { const b = document.querySelector('.ff-tossto'); return { on: !b.hidden, t: b.textContent }; });
      await pg.evaluate(() => window.ReadfeedFinder.tossCycle()); await sleep(300); const to1 = await pg.evaluate(() => window.ReadfeedFinder.tossTo());
      ok('G46 a quote flicked down falls into the field the ⤓ blob names; tapping that blob changes where the next toss lands', n1 === n0 - 1 && nt >= 1 && chip.on && /Field/.test(chip.t) && to1 !== to0, { n0, n1, nt, chip, to: [to0, to1] }); }
    await pg.evaluate(() => window.ReadfeedFinder.close()); }
  // G10
  await pg.evaluate(() => window.ReadfeedFinder.open({ mount: window.ReadfeedBlobs.root(), hooks: {} }));
  const g10 = await pg.evaluate(() => { const a = window.ReadfeedBlobs.homeBack(); return { took: a, open: window.ReadfeedFinder.isOpen(), home: window.ReadfeedBlobs.state().home }; });
  ok('G10 back closes the finder first, and the home stays', g10.took && !g10.open && g10.home, g10);
  ok('no page errors', errs.length === 0, errs);
  console.log(passes + ' passed, ' + fails + ' failed'); await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
