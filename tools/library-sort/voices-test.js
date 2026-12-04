// The voice line in Readfeed (round 222): what it says, what a tap on the name does, what a tap on the rest does, and what is left alone.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.join(__dirname, '..', '..'), ASSETS = path.join(ROOT, 'android/app/src/main/assets'), ORIGIN = 'https://scrollio.test';
const INDEX = fs.readFileSync(path.join(ROOT, 'index.html'));
const VOICES = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/library-sort/voices.json'), 'utf8'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.gz': 'application/gzip', '.gzt': 'application/gzip', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp' };
function serve(url) { const p = decodeURIComponent(new URL(url).pathname), file = path.join(ASSETS, p); let body = null, type = TYPES[path.extname(p)] || 'application/octet-stream';
  if (p === '/index.html') body = INDEX; else if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file); else if (p.endsWith('.gz') && fs.existsSync(file + 't')) body = fs.readFileSync(file + 't');
  else if (p.endsWith('.meta.json') && fs.existsSync(file.replace(/\.meta\.json$/, '.meta.gzt'))) { body = zlib.gunzipSync(fs.readFileSync(file.replace(/\.meta\.json$/, '.meta.gzt'))); type = 'application/json'; }
  return body === null ? { status: 404, body: 'not here' } : { status: 200, contentType: type, body }; }
const VW = +(process.env.VW || 412), VH = +(process.env.VH || 900);
let pass = 0, fail = 0; const ok = (name, cond, extra) => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (extra !== undefined ? ' | ' + JSON.stringify(extra).slice(0, 300) : '')); } };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: VW, height: VH }, hasTouch: true }); const pg = await ctx.newPage();
  await ctx.addInitScript(() => { try { localStorage.setItem('lexicon-feed-fold', '{"open":true}'); } catch (e) {} });
  const errs = []; pg.on('pageerror', e => errs.push(String(e.message).slice(0, 200)));
  await pg.route(ORIGIN + '/**', r => r.fulfill(serve(r.request().url()))); await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 120000 });
  await pg.waitForFunction(() => window.__lexicon && window.__lexicon.VOICE, null, { timeout: 60000 }); await pg.waitForTimeout(1500);
  if (await pg.$('#squares:not([hidden]) .sq-enter')) { await pg.click('#squares .sq-enter'); await pg.waitForTimeout(800); }
  const show = uid => pg.evaluate(async uid => { const L = window.__lexicon, e = (L.ENTRIES || window.ENTRIES).find(x => x.uid === uid); if (!e) return null; L.showEntry(e.id); await new Promise(r => setTimeout(r, 700));
    const s = document.querySelector('.slide.active'), line = s && s.querySelector('.byline'), q = sel => { const n = line && line.querySelector(sel); return n ? n.textContent.replace(/\s+/g, ' ').trim() : null; };
    return { shown: !!line && getComputedStyle(line).display !== 'none', voice: !!line && line.classList.contains('voice'), who: q('.v-who b'), tap: !!(line && line.querySelector('.v-who b.who')), kind: q('.v-kind'), src: q('.v-src'), text: line ? line.textContent.replace(/\s+/g, ' ').trim() : null,
      speaker: e.speaker || '', prov: e.provenance || '', fits: line ? line.scrollWidth <= s.clientWidth + 1 : false, right: line ? line.getBoundingClientRect().right : 0 }; }, uid);
  // 1. what the line says
  let r = await show('Q00044'); ok('1a Polonius: the voice comes first with its kind', r && r.voice && r.who === 'Polonius' && r.kind === 'character', r);
  ok('1b the book, its writer and the place follow', r && /^Hamlet · William Shakespeare · Act 1, scene 3/.test(r.src || ''), r); ok('1c the line stays inside the screen', r && r.shown && r.right <= VW + 1, r);
  r = await show('Q00073'); ok('1d a nameless narrator has no kind word and no tap', r && r.who === 'the narrator' && r.kind === null && !r.tap && r.speaker === '', r);
  r = await show('Q00028'); ok('1e an author in their own person is not named twice', r && r.who === 'Ralph Waldo Emerson' && r.kind === 'author' && !/Emerson/.test(r.src || ''), r);
  r = await show('Q00045'); ok('1f Jesus in John: in scripture, book before translation', r && r.who === 'Jesus' && r.kind === 'in scripture' && /^Gospel of John · King James Version/.test(r.src || ''), r);
  r = await show('Q00066'); ok('1g a quoted voice names who quotes it', r && r.who === 'Euripides' && r.kind === 'quoted by Seneca' && / Seneca /.test(r.src || ''), r);
  // 2. every sure voice in the app; an unsure quote keeps the line it had
  const counts = await pg.evaluate(() => { const E = window.__lexicon.ENTRIES || window.ENTRIES; return { voiced: E.filter(e => e.voice).length, quotes: E.filter(e => e.origin === 'quote' && e.kind === 'sentence').length }; });
  const sure = VOICES.filter(v => v.sure !== 'unsure' && v.sort !== 'other' && v.who).length; ok('2a every sure voice of voices.json is in the app (' + sure + ' of ' + counts.quotes + ')', counts.voiced === sure, counts);
  const un = VOICES.find(v => v.sure === 'unsure' || v.sort === 'other'); if (un) { r = await show(un.uid); ok('2b an unsure quote (' + un.uid + ') keeps the line it had', r && r.shown && !r.voice, r); } else ok('2b no unsure quote to try', true);
  // 3. the speaker the feed sorts by follows the voice
  r = await show('Q00350'); ok('3a "Jesus, as told by Matthew" is filed under Jesus', r && r.speaker === 'Jesus' && /^Jesus, in /.test(r.prov), r);
  // 4. a tap on the name holds the feed to that voice; a second tap lets go
  await show('Q00044'); const whoNow = () => pg.evaluate(() => window.__lexicon.who);
  const name = await pg.$('.slide.active .byline.voice .v-who b.who'); ok('4a the name can be tapped', !!name);
  if (name) { const bx = await name.boundingBox(); await pg.touchscreen.tap(bx.x + bx.width / 2, bx.y + bx.height / 2); await pg.waitForTimeout(900);
    let w = await whoNow(); ok('4b a tap on the name holds the feed to Polonius', w.includes('Polonius'), w);
    const held = await pg.evaluate(() => { const s = document.querySelector('.slide.active .byline.voice .v-who b'); return { on: !!s && s.classList.contains('on'), who: s && s.textContent, reader: !!document.querySelector('#reader:not([hidden])') }; }); ok('4c the feed shows a line of his, and no book opened', held.who === 'Polonius' && !held.reader, held);
    const again = await pg.$('.slide.active .byline.voice .v-who b.who'); const b2 = await again.boundingBox(); await pg.touchscreen.tap(b2.x + b2.width / 2, b2.y + b2.height / 2); await pg.waitForTimeout(900);
    w = await whoNow(); ok('4d a second tap lets go', !w.includes('Polonius'), w); }
  // 5. a tap on the rest of the line still opens the text at the quote
  await show('Q00044'); const src = await pg.$('.slide.active .byline.voice .v-src');
  if (src) { const bx = await src.boundingBox(); await pg.touchscreen.tap(bx.x + bx.width / 2, bx.y + bx.height / 2); await pg.waitForTimeout(2500);
    const rd = await pg.evaluate(() => { const m = document.querySelector('mark.rd-q.here') || document.querySelector('mark.rd-q'); return m ? m.textContent.replace(/\s+/g, ' ').slice(0, 40) : null; }); ok('5a a tap on the book line opens the text at the quote', !!rd && /This above all/.test(rd), rd);
    await pg.evaluate(() => { try { (window.__lexicon.closeReader || window.closeReader)(); } catch (e) {} }); await pg.waitForTimeout(400); } else ok('5a the book line is there', false);
  // 6. the fold shut hides the line, as it hid the author line
  await pg.evaluate(() => { const f = document.querySelector('.slide.active > .fold'); if (f) f.click(); }); await pg.waitForTimeout(500);
  const shut = await pg.evaluate(() => { const l = document.querySelector('.slide.active .byline'); return { shut: document.body.classList.contains('fold-shut'), shown: !!l && getComputedStyle(l).display !== 'none' }; }); ok('6a with the fold shut the voice line is hidden', shut.shut ? !shut.shown : true, shut);
  ok('7 no page errors', errs.length === 0, errs);
  console.log('voice line at ' + VW + 'x' + VH + ': ' + pass + ' passed, ' + fail + ' failed'); await b.close();
})();
