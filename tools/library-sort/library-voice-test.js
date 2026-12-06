// round 233: the library for a Claude voice of Scroll Strips: Readfeed's answers, the lookups a voice asks for, the ceiling, the switch, a book opened over the page.
// The service is a stand-in on this machine: no key and no text leaves it.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = '/home/user/Scrollio', ASSETS = path.join(ROOT, 'android/app/src/main/assets'), ORIGIN = 'https://scrollio.test';
const INDEX = fs.readFileSync(path.join(ROOT, 'index.html'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.gz': 'application/gzip', '.gzt': 'application/gzip', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp' };
function serve(url) { const p = decodeURIComponent(new URL(url).pathname), file = path.join(ASSETS, p); let body = null, type = TYPES[path.extname(p)] || 'application/octet-stream';
  if (p === '/index.html') body = INDEX; else if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file); else if (p.endsWith('.gz') && fs.existsSync(file + 't')) body = fs.readFileSync(file + 't');
  else if (p.endsWith('.meta.json') && fs.existsSync(file.replace(/\.meta\.json$/, '.meta.gzt'))) { body = zlib.gunzipSync(fs.readFileSync(file.replace(/\.meta\.json$/, '.meta.gzt'))); type = 'application/json'; }
  return body === null ? { status: 404, body: 'not here' } : { status: 200, contentType: type, body }; }
let pass = 0, fail = 0; const ok = (name, cond, extra) => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (extra !== undefined ? ' · ' + JSON.stringify(extra).slice(0, 400) : '')); } };
const find = async (pg, test, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { for (const f of pg.frames()) { try { if (await f.evaluate(test)) return f; } catch (e) {} } await pg.waitForTimeout(300); } return null; };
(async () => { const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, hasTouch: true, deviceScaleFactor: 1 }); const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e.message).slice(0, 200))); const cons = []; pg.on('console', m => { if (m.type() === 'error') cons.push(m.text().slice(0, 200)); });
  const calls = [];
  await ctx.route('https://api.anthropic.com/**', r => { const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' } });
    let body = {}; try { body = JSON.parse(q.postData() || '{}'); } catch (e) {} calls.push({ url: q.url(), headers: q.headers(), model: body.model, stream: body.stream, sys: (body.system || '').length, msgs: body.messages, tools: body.tools || [] });
    const ev = (t, d) => 'event: ' + t + '\ndata: ' + JSON.stringify(Object.assign({ type: t }, d)) + '\n\n';
    const last = (body.messages || []).slice(-1)[0] || {}, results = Array.isArray(last.content) ? last.content.filter(x => x.type === 'tool_result') : [], asked = (body.messages || []).filter(x => x.role === 'assistant' && Array.isArray(x.content) && x.content.some(y => y.type === 'tool_use')).length;
    calls[calls.length - 1].results = results.map(x => ({ id: x.tool_use_id, err: x.is_error, text: String(x.content).slice(0, 260) })); calls[calls.length - 1].choice = body.tool_choice; calls[calls.length - 1].note = /never invent a passage\.$/.test(String(body.system || ''));
    const PLAN = global.PLAN || []; const step = body.tools && !body.tool_choice ? PLAN[asked] : null; let out = ev('message_start', { message: { usage: { input_tokens: 12 } } });
    if (step) { out += ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }) + ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'Let me look that up.' } }) + ev('content_block_stop', { index: 0 });
      step.forEach((t, n) => { const js = JSON.stringify(t[1]), h = Math.ceil(js.length / 2); out += ev('content_block_start', { index: n + 1, content_block: { type: 'tool_use', id: 'toolu_' + asked + '_' + n, name: t[0], input: {} } }) + ev('content_block_delta', { index: n + 1, delta: { type: 'input_json_delta', partial_json: js.slice(0, h) } }) + ev('content_block_delta', { index: n + 1, delta: { type: 'input_json_delta', partial_json: js.slice(h) } }) + ev('content_block_stop', { index: n + 1 }); });
      out += ev('message_delta', { delta: { stop_reason: 'tool_use' }, usage: { output_tokens: 20 } }) + ev('message_stop', {}); }
    else out += ev('content_block_delta', { delta: { type: 'text_delta', text: 'Darcy speaks first at the ball. That is the answer.' } }) + ev('message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 6 } }) + ev('message_stop', {});
    setTimeout(() => r.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream', 'access-control-allow-origin': '*' }, body: out }), 700); });
  await pg.route(ORIGIN + '/**', r => r.fulfill(serve(r.request().url()))); await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 120000 });
  await pg.waitForFunction(() => window.__lexicon && window.__lexicon.wrOpen, null, { timeout: 60000 }); await pg.waitForTimeout(1500);
  await pg.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^\s*E\s*N\s*T\s*E\s*R\s*$/i.test(x.textContent)); if (b) b.click(); }); await pg.waitForTimeout(1200);
  // the library as Readfeed answers it
  const call = async (n, d) => JSON.parse(await pg.evaluate(([n, d]) => window.ReadfeedLibrary.call(n, d), [n, d]));
  const T = await pg.evaluate(() => window.ReadfeedLibrary.tools.map(t => [t.name, !!t.description, t.input_schema && t.input_schema.type]));
  ok('1 eleven tools, each described and with an object schema', T.length === 11 && T.every(t => t[1] && t[2] === 'object'), T);
  let r = await call('find_character', { name: 'darcy' }); ok('2 find_character: Mr. Darcy of Pride and Prejudice', r.characters && r.characters[0].book === '1342' && r.characters[0].name === 'Mr. Darcy' && r.characters[0].read_in_order === true, r);
  r = await call('character_speeches', { book: '1342', name: 'Mr. Darcy', count: 2 }); ok('3 character_speeches: his first speech, with its sentence', r.shown && r.shown.length === 2 && /^"I certainly shall not\./.test(r.shown[0].text) && r.shown[0].sentence > 0 && r.speeches > 100, r);
  r = await call('books_with_words', { words: 'entail Pemberley' }); ok('4 books_with_words: one book holds both', r.found === 1 && r.books[0].book === '1342', r);
  r = await call('books_with_words', { words: 'the zzqq' }); ok('5 books_with_words: a word everywhere and a word nowhere are named', r.books.length === 0 && r.in_nearly_every_book[0] === 'the' && r.in_no_book[0] === 'zzqq', r);
  r = await call('find_in_book', { book: '1342', query: 'universally acknowledged' }); ok('6 find_in_book: the first sentence of the book', r.sentences_found >= 1 && /truth universally acknowledged/.test(r.shown[0].text), r);
  r = await call('find_in_book', { book: '1342', query: 'darcy dislike wickham' }); ok('7 find_in_book: no sentence holds all, each word counted alone', r.sentences_found === 0 && r.each_word_alone && r.each_word_alone.length === 3, r);
  r = await call('read_book', { book: '1342', sentence: 146, count: 3 }); ok('8 read_book: sentences from a place on, the speaker named', JSON.stringify(r).includes('I certainly shall not') && JSON.stringify(r).includes('Mr. Darcy'), r);
  r = await call('search_passages', { query: 'what is courage', limit: 3 }); ok('9 search_passages: passages with book, sentence and text', r.passages && r.passages.length >= 1 && r.passages.every(p => p.book && p.text), r);
  r = await call('search_passages', { query: 'pride', book: '1342' }); ok('10 search_passages: a book outside the index gives a note, not an error', Array.isArray(r.passages) && (r.passages.length || /books_with_words/.test(r.note || '')), r);
  r = await call('define_word', { word: 'entail' }); ok('11 define_word: senses', r.senses && r.senses.length >= 2, r);
  r = await call('no_such', {}); ok('12 an unknown tool is an error the voice can read', r.error === 'no such tool', r);
  r = await call('read_book', { book: 'not-a-book' }); ok('13 an unknown book is an error the voice can read', !!r.error, r);
  ok('14 the Write page opens', await pg.evaluate(() => window.__lexicon.wrOpen()));
  const L = await find(pg, () => !!(window.LeerianaLog && window.LeerianaLog.open), 90000); ok('15 Leeriana is framed', !!L); if (!L) { console.log(errs, cons); await b.close(); process.exit(1); }
  await L.evaluate(() => window.LeerianaLog.open({}));
  const A = await find(pg, () => !!window.LeerianaLogApp, 60000); ok('16 Scroll Strips is framed inside it', !!A); if (!A) { console.log(errs, cons.slice(0, 5)); await b.close(); process.exit(1); }
  await pg.waitForTimeout(1500);
  const say = async (t, ms) => { await A.evaluate(t => { document.getElementById('note-content').innerText = t; window.LeerianaLogApp.send(); }, t); const notes = new Set(); const t0 = Date.now(); while (Date.now() - t0 < ms) { (await A.evaluate(() => [...document.querySelectorAll('.note')].map(x => x.textContent))).forEach(x => notes.add(x)); if (await A.evaluate(() => { const m = window.LeerianaLogApp.room().msgs.filter(m => m.who === 'claude').slice(-1)[0]; return m && m.st !== 'stream' && m.st !== 'wait'; }) && Date.now() - t0 > 2500) break; await pg.waitForTimeout(120); } return [...notes]; };
  const lastMsg = () => A.evaluate(() => window.LeerianaLogApp.room().msgs.filter(m => m.who === 'claude').slice(-1).map(m => ({ st: m.st, err: m.err, text: m.text, lib: m.lib, look: m.__look }))[0]);
  const mine = from => calls.slice(from).filter(c => (c.tools || []).length || c.choice || (c.results || []).length || c.asked);
  await A.evaluate(() => { const S = window.LeerianaLogApp.settings(); S.members.forEach(m => { if (m.id !== 'claude') m.on = false; }); window.LeerianaLogApp.set('to', ['claude']); window.LeerianaLogApp.secret('claude', 'sk-ant-test-key'); });
  // two turns of lookups, then the answer
  global.PLAN = [[['find_character', { name: 'darcy' }]], [['character_speeches', { book: '1342', name: 'Mr. Darcy', count: 2 }], ['no_such_tool', {}]]];
  let c0 = calls.length, notes = await say('Who is Mr. Darcy and what does he say first?', 9000), m = await lastMsg(), C = mine(c0);
  ok('17 the strip says it is looking in the library', notes.includes('📚 looking in the library…'), notes);
  ok('18 three asks of the service: the question, and one after each turn of lookups', C.length === 3 && C.every(c => c.tools.length === 11 && c.note), C.map(c => [c.tools.length, c.note, c.n]));
  ok('19 the second ask carries the library’s answer to the first lookup', C[1] && C[1].results.length === 1 && C[1].results[0].id === 'toolu_0_0' && /"name":"Mr. Darcy"/.test(C[1].results[0].text), C[1] && C[1].results);
  ok('20 the third carries both answers, the unknown tool as a readable error', C[2] && C[2].results.length === 2 && /I certainly shall not/.test(C[2].results[0].text) && /no such tool/.test(C[2].results[1].text), C[2] && C[2].results);
  ok('21 the reply is the answer alone: what was said before looking is not in it', m.st === 'done' && m.text === 'Darcy speaks first at the ball. That is the answer.' && !m.look, m);
  ok('22 the reply remembers what was looked up, books by title', m.lib && m.lib.length === 3 && m.lib[1] === 'character speeches “Mr. Darcy” · Pride and Prejudice', m.lib);
  const page = await A.evaluate(() => { const A = window.LeerianaLogApp, r = A.room(); A.openPage(r.msgs.map(m => m.who).lastIndexOf('claude')); const q = [...document.querySelectorAll('#pbody .q')].map(x => x.textContent); A.closePage(); return q; });
  ok('23 its page says what it looked up', page.some(x => /^📚 looked in the library: find character “darcy”/.test(x)), page);
  // the ceiling
  await A.evaluate(() => window.LeerianaLogApp.set('libRounds', 1)); global.PLAN = [[['define_word', { word: 'entail' }]], [['define_word', { word: 'pride' }]]];
  c0 = calls.length; await say('What does entail mean?', 8000); m = await lastMsg(); C = mine(c0);
  ok('24 at the ceiling the next ask forbids more lookups, and the voice answers', C.length === 2 && C[1].choice && C[1].choice.type === 'none' && m.st === 'done' && m.lib.length === 1, [C.map(c => c.choice), m]);
  // the switch
  await A.evaluate(() => { window.LeerianaLogApp.set('libRounds', 6); window.LeerianaLogApp.set('library', 'off'); }); c0 = calls.length; await say('And now?', 6000); m = await lastMsg();
  ok('25 switched off: no tools are sent, and the voice answers as before', mine(c0).length === 0 && calls.length > c0 && m.st === 'done' && !m.lib, [calls.length - c0, m]);
  // a book opened over the page
  await A.evaluate(() => window.LeerianaLogApp.set('library', 'on')); global.PLAN = [[['open_book', { book: '1342', character: 'Mr. Darcy' }]]]; await say('Open Pride and Prejudice at Darcy.', 9000); m = await lastMsg();
  const rd = await pg.evaluate(() => { const r = document.getElementById('reader'); return r ? { cls: r.className, shown: getComputedStyle(r).display !== 'none', bar: (r.querySelector('.rd-voice') || {}).textContent, here: (r.querySelector('mark.rd-v.here') || {}).textContent } : null; });
  ok('26 open_book: the reader stands over the writing page at his first speech', m.st === 'done' && rd && rd.shown && /gl-over/.test(rd.cls) && /Mr\. Darcy · speech 1 of 130/.test(rd.bar || '') && /I certainly shall not/.test(rd.here || ''), [m, rd]);
  ok('27 no errors on the page', errs.length === 0, errs);
  console.log('\nlibrary voice: ' + pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0); })();
