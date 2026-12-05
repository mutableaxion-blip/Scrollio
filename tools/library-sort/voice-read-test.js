// round 223: the voice layer made by reading (v3) in the app: speakers with their sort, whose voice a sentence is, a speaker's sentences, a rule-read book still working
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = '/home/user/Scrollio', ASSETS = path.join(ROOT, 'android/app/src/main/assets'), ORIGIN = 'https://scrollio.test';
const INDEX = fs.readFileSync(path.join(ROOT, 'index.html')), SPOTS = {"1524": [{"i": 426, "needle": "This above all"}, {"i": 1325, "needle": "To be, or not to be"}, {"i": 2749, "needle": "Alas, poor Yorick"}], "bible-kjv": [{"i": 24769, "needle": "Jesus wept"}, {"i": 21653, "needle": "Sufficient unto the day"}, {"i": 3, "needle": "In the beginning God created"}, {"i": 13072, "needle": "The LORD is my shepherd"}], "1342": [{"i": 3, "needle": "It is a truth universally"}, {"i": 2769, "needle": "You must allow me to tell you how ardently"}, {"i": 2870, "needle": "Be not alarmed, madam"}]};
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.gz': 'application/gzip', '.gzt': 'application/gzip', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp' };
function serve(url) { const p = decodeURIComponent(new URL(url).pathname), file = path.join(ASSETS, p); let body = null, type = TYPES[path.extname(p)] || 'application/octet-stream';
  if (p === '/index.html') body = INDEX; else if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file); else if (p.endsWith('.gz') && fs.existsSync(file + 't')) body = fs.readFileSync(file + 't');
  else if (p.endsWith('.meta.json') && fs.existsSync(file.replace(/\.meta\.json$/, '.meta.gzt'))) { body = zlib.gunzipSync(fs.readFileSync(file.replace(/\.meta\.json$/, '.meta.gzt'))); type = 'application/json'; }
  return body === null ? { status: 404, body: 'not here' } : { status: 200, contentType: type, body }; }
let pass = 0, fail = 0; const ok = (name, cond, extra) => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (extra !== undefined ? ' | ' + JSON.stringify(extra).slice(0, 500) : '')); } };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, hasTouch: true }); const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e.message).slice(0, 200)));
  await pg.route(ORIGIN + '/**', r => r.fulfill(serve(r.request().url()))); await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 120000 });
  await pg.waitForFunction(() => window.ReadfeedVoiceAt && window.ReadfeedWeaverSpeakers && window.ReadfeedWeaverUnits, null, { timeout: 60000 }); await pg.waitForTimeout(1000);
  const at = (key, i) => pg.evaluate(d => window.ReadfeedVoiceAt(d), { key, i }), spot = (k, n) => SPOTS[k].find(x => x.needle.startsWith(n)).i;
  // 1. the speakers of a read book
  let r = await pg.evaluate(() => window.ReadfeedWeaverSpeakers({ key: '1524' })); const H = Object.fromEntries(r.speakers.map(s => [s.name, s]));
  ok('1a Hamlet is marked as read', r.read.includes('1524'), r.read);
  ok('1b Hamlet speaks most, a character', r.speakers[0].name === 'Hamlet' && r.speakers[0].sort === 'character' && r.speakers[0].n > 900, r.speakers[0]);
  ok('1c the first clown has his own lines, and "France" is gone', H['the first clown'] && H['the first clown'].n > 60 && !H['France'], Object.keys(H));
  ok('1d the playwright is the voice that tells, marked base', r.speakers.some(s => s.base && s.sort === 'author'), r.speakers.filter(s => s.base));
  // 2. whose voice a sentence is
  let v = await at('1524', spot('1524', 'This above all')); ok('2a "This above all" is Polonius, a character, sure', v && v.who === 'Polonius' && v.sort === 'character' && v.sure && v.read && !v.base, v);
  v = await at('1524', spot('1524', 'To be')); ok('2b "To be, or not to be" is Hamlet', v && v.who === 'Hamlet', v);
  v = await at('1524', spot('1524', 'Alas')); ok('2c "Alas, poor Yorick" is Hamlet, not the clown', v && v.who === 'Hamlet', v);
  v = await at('bible-kjv', spot('bible-kjv', 'Jesus wept')); ok('2d "Jesus wept." is John telling', v && v.who === 'John' && v.sort === 'narrator' && v.base, v);
  v = await at('bible-kjv', spot('bible-kjv', 'Sufficient')); ok('2e "Sufficient unto the day" is Jesus, told', v && v.who === 'Jesus' && v.sort === 'person' && v.how === 'told', v);
  v = await at('bible-kjv', spot('bible-kjv', 'In the beginning')); ok('2f Genesis 1:1 is the narrator', v && v.who === 'the narrator' && v.base, v);
  v = await at('bible-kjv', spot('bible-kjv', 'The LORD is my')); ok('2g Psalm 23 is the Psalmist, a poem', v && v.who === 'the Psalmist' && v.sort === 'poem', v);
  v = await at('1342', spot('1342', 'It is a truth')); ok('2h the first line of Pride and Prejudice is the narrator', v && v.who === 'the narrator' && v.sort === 'narrator' && v.base, v);
  v = await at('1342', spot('1342', 'You must allow')); ok('2i "how ardently I admire and love you" is Mr. Darcy', v && v.who === 'Mr. Darcy' && v.sort === 'character', v);
  v = await at('1342', spot('1342', 'Be not alarmed')); ok('2j the letter is Mr. Darcy, though Elizabeth reads it', v && v.who === 'Mr. Darcy', v);
  // 3. one speaker's sentences from the library's query
  const q = (book, speaker, extra) => pg.evaluate(async a => { const r = await window.ReadfeedWeaverUnits(Object.assign({ kind: 's', book: a.book, books: [a.book], speaker: a.speaker, order: 'book', limit: 40 }, a.extra || {})); return { total: r.total, n: (r.items || []).length, first: (r.items || []).slice(0, 3).map(x => (x.text || x.t || JSON.stringify(x)).slice(0, 90)), err: r.error || '' }; }, { book, speaker, extra });
  r = await q('1524', 'the first clown'); console.log('   ', JSON.stringify(r).slice(0, 400)); ok('3a the first clown\'s sentences come back', r.n > 20, r);
  r = await q('bible-kjv', 'Jesus'); console.log('   ', JSON.stringify(r).slice(0, 400)); ok('3b the sentences of Jesus come back', r.n === 40, r);
  r = await q('1342', 'Mr. Darcy', { speakerSure: true }); ok('3c Mr. Darcy\'s sure sentences come back', r.n === 40, r);
  // 4. the family names of Pride and Prejudice stay apart; the Bible's Jesus is not his mother
  r = await pg.evaluate(() => window.ReadfeedWeaverSpeakers({ key: '1342' })); let P = Object.fromEntries(r.speakers.map(s => [s.name, s.n]));
  ok('4a Elizabeth, Jane, Mr. and Mrs. Bennet are four voices', P['Elizabeth Bennet'] > 800 && P['Jane Bennet'] > 300 && P['Mr. Bennet'] > 200 && P['Mrs. Bennet'] > 400, P);
  r = await pg.evaluate(() => window.ReadfeedWeaverSpeakers({ key: 'bible-kjv' })); P = Object.fromEntries(r.speakers.map(s => [s.name, s]));
  ok('4b the LORD and Jesus lead the Bible, both persons told', P['the LORD'] && P['Jesus'] && P['Jesus'].n > 1800 && P['Jesus'].sort === 'person' && P['Jesus'].how === 'told' && !(P['Mary the mother of Jesus'] && P['Mary the mother of Jesus'].n > 50), [P['the LORD'], P['Jesus']]);
  // 4c-g. books whose speech the rules could not see
  const top = async key => { const r = await pg.evaluate(k => window.ReadfeedWeaverSpeakers({ key: k }), key); return { r, by: Object.fromEntries(r.speakers.map(s => [s.name, s])), said: r.speakers.filter(s => !s.base).reduce((n, s) => n + s.n, 0) }; };
  let t = await top('766'); ok('4c David Copperfield (single marks): thousands of spoken sentences beside the teller, Mr. Peggotty, Ham and Peggotty apart', t.said > 7000 && t.by['Mr. Peggotty'] && t.by['Ham Peggotty'] && t.by['Peggotty'] && t.by['Betsey Trotwood'].n > 700, [t.said, Object.keys(t.by).slice(0, 12)]);
  ok('4d David tells his own story: the base voice is David Copperfield, a narrator', t.r.speakers.some(s => s.base && s.name === 'David Copperfield' && s.sort === 'narrator'), t.r.speakers.filter(s => s.base));
  t = await top('4300'); ok('4e Ulysses (a dash): Leopold Bloom, Stephen Dedalus and Buck Mulligan speak', t.said > 5000 && t.by['Leopold Bloom'].n > 1000 && t.by['Stephen Dedalus'].n > 500 && t.by['Buck Mulligan'].n > 300, [t.said, Object.keys(t.by).slice(0, 8)]);
  t = await top('1251'); ok('4f Le Morte d\'Arthur (no marks): King Arthur, Sir Tristram and Sir Launcelot speak', t.said > 1500 && t.by['King Arthur'].n > 200 && t.by['Sir Tristram'].n > 200 && t.by['Sir Launcelot'].n > 100, [t.said, Object.keys(t.by).slice(0, 8)]);
  t = await top('6130'); ok('4g The Iliad: Achilles, Hector and Agamemnon lead; no "Thunderer" or "Trojans" as a person', t.by['Achilles'].n > 300 && t.by['Hector'].n > 200 && t.by['Agamemnon'].n > 150 && !t.by['Thunderer'] && !t.by['Atrides'], Object.keys(t.by).slice(0, 10));
  t = await top('1497'); ok('4h The Republic: Socrates speaks most and also tells; the introduction is the translator\'s', t.by['Socrates'].n > 3000 && t.by['Socrates'].sort && t.by['the translator'] && t.by['the translator'].base && t.by['the translator'].sort === 'editor' && t.by['Glaucon'].n > 1000, [t.by['Socrates'], t.by['the translator']]);
  t = await top('se-seneca-letters'); ok('4i Seneca\'s letters: Seneca is the voice that tells, an author; those he quotes are marked quoted', t.r.speakers.some(s => s.base && s.name === 'Seneca' && s.sort === 'author') && t.by['Virgil'] && t.by['Virgil'].how === 'quoted' && t.by['Attalus'], [t.by['Virgil'], t.by['Attalus']]);
  // 5. a book the readers have not reached keeps its rule-made lines
  r = await pg.evaluate(() => window.ReadfeedWeaverSpeakers({ key: '2701' })); ok('5a Moby-Dick still has its rule-made speakers, not marked read', r.speakers.length > 3 && !r.read.length && r.speakers.every(s => !s.read), r.speakers.slice(0, 3));
  v = await at('2701', 5); ok('5b a sentence nobody is known to speak answers null or a voice, without error', v === null || typeof v.who === 'string', v);
  ok('6 no page errors', errs.length === 0, errs);
  console.log('voice layer v3: ' + pass + ' passed, ' + fail + ' failed'); await b.close();
})();
