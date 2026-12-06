// round 232: search by character name: the layer's answer, the search box in the menu, the book opened at a character's speeches
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = '/home/user/Scrollio', ASSETS = path.join(ROOT, 'android/app/src/main/assets'), ORIGIN = 'https://scrollio.test';
const INDEX = fs.readFileSync(path.join(ROOT, 'index.html'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.gz': 'application/gzip', '.gzt': 'application/gzip', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp' };
function serve(url) { const p = decodeURIComponent(new URL(url).pathname), file = path.join(ASSETS, p); let body = null, type = TYPES[path.extname(p)] || 'application/octet-stream';
  if (p === '/index.html') body = INDEX; else if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file); else if (p.endsWith('.gz') && fs.existsSync(file + 't')) body = fs.readFileSync(file + 't');
  else if (p.endsWith('.meta.json') && fs.existsSync(file.replace(/\.meta\.json$/, '.meta.gzt'))) { body = zlib.gunzipSync(fs.readFileSync(file.replace(/\.meta\.json$/, '.meta.gzt'))); type = 'application/json'; }
  return body === null ? { status: 404, body: 'not here' } : { status: 200, contentType: type, body }; }
let pass = 0, fail = 0; const ok = (name, cond, extra) => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (extra !== undefined ? ' | ' + JSON.stringify(extra).slice(0, 600) : '')); } };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, hasTouch: true }); const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e.message).slice(0, 200)));
  await pg.route(ORIGIN + '/**', r => r.fulfill(serve(r.request().url()))); await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 120000 });
  await pg.waitForFunction(() => window.ReadfeedCharacters && window.ReadfeedOpenVoice && window.ReadfeedVoiceAt, null, { timeout: 60000 }); await pg.waitForTimeout(1000);
  const who = (q, limit) => pg.evaluate(d => window.ReadfeedCharacters(d), { q, limit });
  // 1. the layer answers a name
  let r = await who('elizabeth bennet'); ok('1a "elizabeth bennet" finds Elizabeth Bennet of Pride and Prejudice first', r[0] && r[0].name === 'Elizabeth Bennet' && r[0].key === '1342' && r[0].n > 800 && r[0].read && /Pride/.test(r[0].title), r.slice(0, 2));
  r = await who('holmes', 12); ok('1b "holmes" finds Sherlock Holmes in several books', r.filter(x => /Holmes/.test(x.name)).length >= 3 && new Set(r.map(x => x.key)).size >= 3, r.map(x => [x.name, x.title, x.n]));
  r = await who('holmes hound'); ok('1c "holmes hound" narrows to The Hound of the Baskervilles', r.length >= 1 && r.every(x => x.key === '2852') && /Holmes/.test(r[0].name), r.map(x => [x.name, x.title]));
  r = await who('hound'); ok('1d a book\'s title alone names no character', r.every(x => /hound/i.test(x.name)), r.map(x => [x.name, x.title]));
  r = await who('watson'); ok('1e Watson, who tells the book, is found and marked as its teller', r.some(x => /Watson/.test(x.name) && x.base), r.map(x => [x.name, x.title, x.base]));
  r = await who('zzqqx'); ok('1f a name nobody carries finds nobody', r.length === 0, r);
  r = await who('alice'); ok('1g "alice": the whole name comes before longer names', r[0] && r[0].name === 'Alice', r.map(x => [x.name, x.title, x.n]));
  // 2. the search box in the menu
  await pg.evaluate(() => document.getElementById('search-btn').click()); await pg.waitForTimeout(600);
  await pg.fill('#sheet [data-search]', 'darcy'); await pg.waitForFunction(() => document.querySelector('#sheet .search-hits button[data-who-key]'), null, { timeout: 15000 });
  let ui = await pg.evaluate(() => ({ secs: [...document.querySelectorAll('#sheet .search-hits .search-sec')].map(x => x.textContent), who: [...document.querySelectorAll('#sheet .search-hits button[data-who-key]')].map(x => x.textContent), note: document.querySelector('#sheet [data-search-note]').textContent, lines: document.querySelectorAll('#sheet .search-hits button[data-go]').length, holder: document.querySelector('#sheet [data-search]').placeholder }));
  console.log('   ', JSON.stringify(ui).slice(0, 700));
  ok('2a typing "darcy" lists characters under their own heading', ui.secs[0] === 'Characters' && ui.who.length >= 1 && /^Mr\. Darcy/.test(ui.who[0]) && /Pride and Prejudice/.test(ui.who[0]) && /sentences/.test(ui.who[0]), ui);
  ok('2b the note counts the characters, and the box says a character can be asked for', /character/.test(ui.note) && /character/.test(ui.holder), ui);
  // 3. a tap opens the book at the character's first speech
  await pg.evaluate(() => document.querySelector('#sheet .search-hits button[data-who-key]').click());
  await pg.waitForFunction(() => { const r = document.getElementById('reader'); return r && !r.hidden && r.querySelector('mark.rd-v.here'); }, null, { timeout: 30000 }); await pg.waitForTimeout(400);
  const look = () => pg.evaluate(() => { const r = document.getElementById('reader'), m = r.querySelector('mark.rd-v.here'), bar = r.querySelector('.rd-voice'), mb = m.getBoundingClientRect(), bb = r.querySelector('.rd-body').getBoundingClientRect(); return { one: r.classList.contains('rd-one-on') ? ((r.querySelector('#rd-one .o-sent') || {}).textContent || '') : null, oneTop: r.classList.contains('rd-one-on') ? Math.round(r.querySelector('#rd-one').getBoundingClientRect().top - bar.getBoundingClientRect().bottom) : 0, title: r.querySelector('.rd-t b').textContent, bar: bar.hidden ? null : bar.querySelector('span').textContent, here: m.textContent, marks: r.querySelectorAll('mark.rd-v').length, seen: mb.top >= bb.top - 2 && mb.top < bb.bottom }; });
  let v = await look(); console.log('   ', JSON.stringify(v).slice(0, 500));
  ok('3a the reader opens Pride and Prejudice with Mr. Darcy named under the title', /Pride and Prejudice/.test(v.title) && /^Mr\. Darcy · speech 1 of \d/.test(v.bar), v);
  ok('3b his first speech is marked and in sight: "I certainly shall not."', /^.I certainly shall not/.test(v.here) && v.seen && v.marks >= 1, v);
  const sq = t => String(t || '').replace(/[^A-Za-z]+/g, '');
  ok('3b2 the one-sentence view shows the first sentence of that speech, under the bar', v.one === null || (sq(v.here).indexOf(sq(v.one)) === 0 && sq(v.one).length > 5 && v.oneTop >= 0), v);
  const first = v.here; await pg.evaluate(() => document.querySelector('#reader .rd-voice button[data-v="1"]').click()); await pg.waitForTimeout(500); v = await look();
  ok('3c › steps to his second speech, and the sentence view goes with it', /speech 2 of/.test(v.bar) && v.here !== first && v.seen && (v.one === null || sq(v.here).indexOf(sq(v.one)) === 0), v);
  await pg.evaluate(() => document.querySelector('#reader .rd-voice button[data-v="-1"]').click()); await pg.waitForTimeout(400); v = await look(); ok('3d ‹ steps back to the first', /speech 1 of/.test(v.bar) && v.here === first, v);
  await pg.evaluate(() => document.querySelector('#reader .rd-voice button[data-v="-1"]').click()); await pg.waitForTimeout(300); v = await look(); ok('3e before the first there is nothing: the place holds', /speech 1 of/.test(v.bar), v);
  // 4. every marked speech is his: each mark's first words stand in a sentence the layer gives to Mr. Darcy
  r = await pg.evaluate(async () => { const U = await window.ReadfeedWeaverUnits({ kind: 's', book: '1342', books: ['1342'], speaker: 'Mr. Darcy', order: 'book', limit: 400 }); const sq = t => String(t || '').replace(/[^A-Za-z]+/g, ''), T = (U.items || []).map(x => sq(x.text)).join('|'); const ms = [...document.querySelectorAll('#reader mark.rd-v')].map(m => m.textContent); return { n: ms.length, got: (U.items || []).length, off: ms.filter(m => !T.includes(sq(m).slice(0, 15))).slice(0, 3), item: (U.items || [])[0] }; });
  ok('4a the marks on the page are sentences the layer gives to Mr. Darcy', r.n >= 2 && r.off.length === 0, r);
  // 5. a book opened another way carries no character
  await pg.evaluate(() => document.querySelector('#reader .rd-back').click()); await pg.waitForTimeout(500);
  r = await pg.evaluate(async () => { await window.ReadfeedOpenVoice('2852', 'Dr. Mortimer'); await new Promise(z => setTimeout(z, 600)); const R = document.getElementById('reader'); return { bar: R.querySelector('.rd-voice span').textContent, here: (R.querySelector('mark.rd-v.here') || {}).textContent }; });
  ok('5a Dr. Mortimer of The Hound opens at his first speech', /^Dr\. Mortimer · speech 1 of/.test(r.bar) && r.here && r.here.length > 5, r);
  ok('no page errors', errs.length === 0, errs);
  console.log('characters: ' + pass + ' passed, ' + fail + ' failed'); await b.close();
})();
