// rounds 223-232: the voice layer made by reading (v3) in the app: speakers with their sort, whose voice a sentence is, a speaker's sentences, a rule-read book still working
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
  r = await pg.evaluate(() => window.ReadfeedWeaverSpeakers({ key: '2600' })); ok('5a War and Peace, not read yet, still has its rule-made speakers', r.speakers.length > 3 && !r.read.length && r.speakers.every(s => !s.read), r.speakers.slice(0, 3));
  v = await at('2701', 5); ok('5b a sentence nobody is known to speak answers null or a voice, without error', v === null || typeof v.who === 'string', v);
  // 7. the second tranche of read books (18): scriptures, parables, novels inside a frame
  const S2 = {"219": {"horror": 2108, "also": 44}, "84": {"adam": 1368, "walton": 8}, "514": {"christmas": 12}, "45": {"tomorrow": 4014, "lynde": 6}, "58585": {"children": 156}, "2388": {"grief": 98}, "3330": {"learn": 11}, "2800": {"say": 5068}, "124": {"famous": 5279}};
  v = await at('219', S2['219'].horror); ok('7a "The horror!" is Kurtz', v && /Kurtz/.test(v.who) && !v.base, v);
  t = await top('219'); ok('7b Heart of Darkness: Marlow tells his tale (base, narrator) inside the frame narrator', t.r.speakers.some(s => s.base && s.name === 'Marlow' && s.sort === 'narrator' && s.n > 1500) && t.r.speakers.some(s => s.base && s.name === 'the narrator'), t.r.speakers.filter(s => s.base));
  v = await at('84', S2['84'].adam); ok('7c "I ought to be thy Adam" is the creature', v && v.who === 'the creature' && v.sort === 'character', v);
  v = await at('84', S2['84'].walton); ok('7d the first letter of Frankenstein is Robert Walton telling', v && v.who === 'Robert Walton' && v.base, v);
  t = await top('84'); ok('7e Frankenstein: three tellers in their frames, the creature speaks most', t.by['the creature'].n > 700 && ['Victor Frankenstein', 'Robert Walton'].every(n => t.r.speakers.some(s => s.base && s.name === n)), t.r.speakers.slice(0, 6));
  v = await at('514', S2['514'].christmas); ok('7f the first line of Little Women is Jo March', v && v.who === 'Jo March', v);
  t = await top('514'); ok('7g Little Women: Jo, Laurie, Meg and Amy lead; Mr. Brooke is one voice', t.by['Jo March'].n > 1500 && t.by['Laurie'].n > 800 && t.by['Meg March'].n > 600 && t.by['Amy March'].n > 600 && t.by['Mr. Brooke'].n > 120 && !t.by['John Brooke'], t.r.speakers.slice(0, 6).map(s => [s.name, s.n]));
  v = await at('45', S2['45'].tomorrow); ok('7h "tomorrow is a new day with no mistakes in it yet" is Anne Shirley', v && v.who === 'Anne Shirley', v);
  v = await at('45', S2['45'].lynde); ok('7i the first sentence of Anne of Green Gables is the narrator', v && v.who === 'the narrator' && v.base, v);
  v = await at('58585', S2['58585'].children); ok('7j "Your children are not your children" is Almustafa', v && v.who === 'Almustafa', v);
  v = await at('2388', S2['2388'].grief); ok('7k "Thou grievest where no grief should be" is Krishna', v && v.who === 'Krishna', v);
  v = await at('3330', S2['3330'].learn); ok('7l the first saying of the Analects is Confucius', v && v.who === 'Confucius', v);
  v = await at('2800', S2['2800'].say); ok('7m "SAY: Truth is come" is the Koran itself, a book, not a speaker', v && v.who === 'the Koran' && v.sort === 'book' && v.base, v);
  t = await top('2800'); ok('7n the Koran: one telling voice for the text, the translator apart; God, Abraham and Moses speak', t.r.speakers.filter(s => s.base && s.sort === 'book').length === 1 && t.by['the translator'] && t.by['God'].n > 200 && t.by['Abraham'].n > 100 && t.by['Moses'].n > 100 && !t.by['Muhammad'], t.r.speakers.slice(0, 8).map(s => [s.name, s.n, s.sort, !!s.base]));
  v = await at('124', S2['124'].famous); ok('7o "Let us now praise famous men" is Ben Sira, an author', v && v.who === 'Ben Sira' && v.sort === 'author' && v.base, v);
  t = await top('3283'); ok('7p the Upanishads: the verses and the commentary are two telling voices', t.r.speakers.some(s => s.base && s.name === 'the Upanishads' && s.n > 100) && t.r.speakers.some(s => s.base && s.name === 'Swami Paramananda' && s.sort === 'editor' && s.n > 400), t.r.speakers.filter(s => s.base));
  t = await top('2017'); ok('7q the Dhammapada tells itself, a saying', t.r.speakers.some(s => s.base && s.name === 'the Dhammapada' && s.sort === 'saying'), t.r.speakers);
  r = await pg.evaluate(() => window.ReadfeedWeaverSpeakers({ key: '2600' })); ok('7r 27 books are read', (await pg.evaluate(() => window.ReadfeedWeaverSpeakers({ key: '84' }))).read.includes('84') && !r.read.length, r.read);
  ok('6 no page errors', errs.length === 0, errs);
  // 8. the third tranche (14 books): novels, a play, sayings; and the faults the new checks found (turns, tells)
  const S3 = {"1400": {"name": 1}, "1260": {"bird": 4766, "reader": 9384}, "158": {"first": 4}, "174": {"temptation": 487, "preface": 4}, "1661": {"observe": 68, "woman": 15}, "2097": {"impossible": 956},
    "844": {"parent": 776}, "12": {"queen": 803, "boat": 1885}, "19942": {"garden": 1776}, "829": {"race": 1213}, "201": {"flatland": 85}, "10056": {"ask": 1371, "reciprocity": 1372}, "59709": {"butterfly": 1038}, "124": {"tobias": 3105}};
  const who8 = async (k, n) => at(k, S3[k][n]);
  v = await who8('1400', 'name'); ok('8a Great Expectations is told by Pip', v && v.who === 'Pip' && v.base, v);
  v = await who8('1260', 'bird'); ok('8b "I am no bird; and no net ensnares me" is Jane Eyre speaking', v && v.who === 'Jane Eyre' && !v.base, v);
  v = await who8('1260', 'reader'); ok('8c "Reader, I married him" is Jane Eyre telling', v && v.who === 'Jane Eyre' && v.base, v);
  v = await who8('158', 'first'); ok('8d the first sentence of Emma is the narrator', v && v.who === 'the narrator' && v.base, v);
  v = await who8('174', 'temptation'); ok('8e "The only way to get rid of a temptation is to yield to it" is Lord Henry Wotton', v && v.who === 'Lord Henry Wotton', v);
  v = await who8('174', 'preface'); ok('8f the preface of Dorian Gray is Oscar Wilde, an author', v && v.who === 'Oscar Wilde' && v.sort === 'author' && v.base, v);
  v = await who8('1661', 'observe'); ok('8g "You see, but you do not observe" is Sherlock Holmes', v && v.who === 'Sherlock Holmes', v);
  v = await who8('1661', 'woman'); ok('8h "To Sherlock Holmes she is always the woman" is Dr. Watson telling, not Mrs. Watson', v && v.who === 'Dr. Watson' && v.base, v);
  v = await who8('2097', 'impossible'); ok('8i "when you have eliminated the impossible" is Sherlock Holmes', v && v.who === 'Sherlock Holmes', v);
  v = await who8('844', 'parent'); ok('8j "To lose one parent ..." is Lady Bracknell', v && v.who === 'Lady Bracknell', v);
  v = await who8('12', 'queen'); ok('8k "six impossible things before breakfast" is the White Queen', v && v.who === 'the White Queen', v);
  v = await who8('12', 'boat'); ok('8l the closing poem of Through the Looking-Glass is Lewis Carroll, a poem', v && v.who === 'Lewis Carroll' && v.sort === 'poem' && v.base, v);
  v = await who8('19942', 'garden'); ok('8m "we must cultivate our garden" is Candide', v && v.who === 'Candide', v);
  v = await who8('829', 'race'); ok('8n "the most pernicious race of little odious vermin" is the King of Brobdingnag', v && v.who === 'the King of Brobdingnag', v);
  v = await who8('201', 'flatland'); ok('8o Flatland is told by A Square', v && v.who === 'A Square' && v.base, v);
  v = await who8('10056', 'ask'); ok('8p the question inside the Master\'s sayings is Tsz-kung (found by the turns check)', v && v.who === 'Tsz-kung', v);
  v = await who8('10056', 'reciprocity'); ok('8q "Is not Reciprocity such a word?" is Confucius', v && v.who === 'Confucius', v);
  v = await who8('59709', 'butterfly'); ok('8r the butterfly dream is Zhuangzi', v && v.who === 'Zhuangzi', v);
  v = await who8('124', 'tobias'); ok('8s "Then the young man answered the angel" is Tobias, not Raphael (found by the turns check)', v && v.who === 'Tobias', v);
  r = await pg.evaluate(() => window.ReadfeedWeaverSpeakers({ key: '1400' })); ok('8t 41 books are read', r.read.includes('1400') && r.speakers.some(s => s.name === 'Magwitch') && !r.speakers.some(s => s.name === 'Provis'), r.speakers.slice(0, 6).map(s => s.name));
  // 9. the fourth tranche (18 books): a whaling novel, a river novel, two tragedies, an epic, scripture and sayings, lyric poems;
  //    and the replies the shifts check found in books already read (a reply with no tag given to the one who spoke before)
  const S4 = {"2701": {"call": 198, "cannibal": 594, "stab": 9000}, "76": {"know": 14, "hell": 4539}, "1531": {"am": 47, "jealousy": 1263}, "2554": {"evening": 47, "sir": 180, "nikolay": 12007},
    "790": {"temptation": 260, "gutter": 1936, "echo": 1938}, "45315": {"excess": 58, "contraries": 18}, "1727": {"muse": 91, "noman": 1467}, "23": {"born": 165}, "2130": {"rich": 753}, "8547": {"myself": 488, "number": 487},
    "246": {"verses": 351}, "921": {"sorrow": 38}, "7164": {"fear": 274}, "6519": {"servant": 196}, "1342": {"afraid": 5583, "surprise": 5585}, "1661": {"pray": 813}, "174": {"conscience": 172}, "1260": {"pity": 5970}, "102": {"fired": 2166}};
  const who9 = async (k, n) => at(k, S4[k][n]);
  v = await who9('2701', 'call'); ok('9a "Call me Ishmael" is Ishmael telling', v && v.who === 'Ishmael' && v.sort === 'narrator' && v.base, v);
  v = await who9('2701', 'cannibal'); ok('9b "Better sleep with a sober cannibal than a drunken Christian" is Ishmael', v && v.who === 'Ishmael', v);
  v = await who9('2701', 'stab'); ok('9c "from hell\'s heart I stab at thee" is Ahab', v && v.who === 'Ahab' && !v.base, v);
  v = await who9('76', 'know'); ok('9d Huckleberry Finn tells his own book', v && v.who === 'Huckleberry Finn' && v.sort === 'narrator' && v.base, v);
  v = await who9('76', 'hell'); ok('9e "All right, then, I\'ll GO to hell" is Huckleberry Finn, in every sheet under one name', v && v.who === 'Huckleberry Finn', v);
  v = await who9('1531', 'am'); ok('9f "I am not what I am" is Iago', v && v.who === 'Iago', v);
  v = await who9('1531', 'jealousy'); ok('9g "O, beware, my lord, of jealousy" is Iago', v && v.who === 'Iago', v);
  v = await who9('2554', 'evening'); ok('9h Crime and Punishment opens with the narrator', v && v.who === 'the narrator' && v.base, v);
  v = await who9('2554', 'sir'); ok('9i "Well, we will talk about it then, sir." is Alyona Ivanovna, not Raskolnikov (shifts)', v && v.who === 'Alyona Ivanovna', v);
  v = await who9('2554', 'nikolay'); ok('9j "Razumihin told me just now ..." is Raskolnikov inside Porfiry\'s long speech (shifts)', v && /Raskolnikov/.test(v.who), v);
  v = await who9('790', 'temptation'); ok('9k "I can resist everything except temptation" is Lord Darlington', v && v.who === 'Lord Darlington', v);
  v = await who9('790', 'gutter'); ok('9l "we are all in the gutter ..." is Lord Darlington', v && v.who === 'Lord Darlington', v);
  v = await who9('790', 'echo'); ok('9m the same words asked back are Mr. Dumby', v && v.who === 'Mr. Dumby', v);
  v = await who9('45315', 'excess'); ok('9n "The road of excess ..." is the Proverbs of Hell, a saying', v && v.who === 'the Proverbs of Hell' && v.sort === 'saying' && v.base, v);
  v = await who9('45315', 'contraries'); ok('9o "Without contraries is no progression" is William Blake', v && v.who === 'William Blake' && v.base, v);
  v = await who9('1727', 'muse'); ok('9p the Odyssey opens with the narrator', v && v.who === 'the narrator' && v.base, v);
  v = await who9('1727', 'noman'); ok('9q the tale of the Cyclops is Ulysses telling', v && v.who === 'Ulysses' && v.sort === 'narrator' && v.base, v);
  v = await who9('23', 'born'); ok('9r "I was born in Tuckahoe" is Frederick Douglass, an author', v && v.who === 'Frederick Douglass' && v.sort === 'author' && v.base, v);
  v = await who9('2130', 'rich'); ok('9s "a conspiracy of the rich" is Raphael Hythloday', v && v.who === 'Raphael Hythloday', v);
  v = await who9('8547', 'myself'); ok('9t "If I am not for myself, who will be for me?" is Hillel', v && v.who === 'Hillel', v);
  v = await who9('8547', 'number'); ok('9u the number of a saying is not Hillel\'s (tells)', v && v.who !== 'Hillel' && v.base, v);
  v = await who9('246', 'verses'); ok('9v "A Book of Verses underneath the Bough" is Omar Khayyam, a poem', v && v.who === 'Omar Khayyam' && v.sort === 'poem', v);
  v = await who9('921', 'sorrow'); ok('9w "Where there is sorrow there is holy ground" is Oscar Wilde, an author', v && v.who === 'Oscar Wilde' && v.sort === 'author', v);
  v = await who9('7164', 'fear'); ok('9x "Where the mind is without fear" is Rabindranath Tagore, a poem', v && v.who === 'Rabindranath Tagore' && v.sort === 'poem', v);
  v = await who9('1342', 'afraid'); ok('9y "I am almost afraid of asking what you thought of me" is Elizabeth Bennet (shifts)', v && v.who === 'Elizabeth Bennet', v);
  v = await who9('1342', 'surprise'); ok('9z "No indeed; I felt nothing but surprise." is Mr. Darcy (shifts)', v && v.who === 'Mr. Darcy', v);
  v = await who9('1661', 'pray'); ok('9A "Pray continue your very interesting statement." is Sherlock Holmes inside the client\'s tale (shifts)', v && v.who === 'Sherlock Holmes', v);
  v = await who9('174', 'conscience'); ok('9B "Conscience and cowardice are really the same things, Basil." is Lord Henry Wotton (shifts)', v && v.who === 'Lord Henry Wotton', v);
  v = await who9('1260', 'pity'); ok('9C "No, sir, finish it now; I pity you" is Jane Eyre inside Mr. Rochester\'s tale (shifts)', v && v.who === 'Jane Eyre' && !v.base, v);
  v = await who9('102', 'fired'); ok('9D telling inside Roxy\'s tale is the narrator (tells): He added a deep and bitter curse against her.', v && v.who === 'the narrator' && v.base, v);
  r = await pg.evaluate(() => window.ReadfeedWeaverSpeakers({ key: '76' })); ok('9E Huckleberry Finn is read (59 books); Jim is not joined to Jim Turner of the wreck', r.read.includes('76') && r.speakers.some(s => s.name === 'Jim') && r.speakers.find(s => s.name === 'Jim').n > 300 && (await at('76', 1519)).who === 'Jim Turner', r.speakers.slice(0, 6).map(s => s.name + ' ' + s.n));
  // 10. the fifth tranche (23 books): maxims, lyric poems, memoirs, a long poem of the Buddha; and the faults its checks found
  const S5 = {"18269": {"heart": 1767, "reed": 2163, "kill": 1856}, "3296": {"vanities": 1610}, "23684": {"urn": 758}, "12242": {"death": 614}, "8824": {"cloud": 214}, "8920": {"open": 4},
    "1674": {"williams": 662}, "2428": {"study": 212}, "1041": {"summer": 64}, "9105": {"virtues": 368}, "2010": {"born": 16}, "6524": {"birds": 6}, "33670": {"ignorance": 896}};
  const who10 = async (k, n) => at(k, S5[k][n]);
  v = await who10('18269', 'heart'); ok('10a "The heart has its reasons" is Blaise Pascal, an author', v && v.who === 'Blaise Pascal' && v.sort === 'author' && v.base, v);
  v = await who10('18269', 'reed'); ok('10b "Man is but a reed" is Blaise Pascal', v && v.who === 'Blaise Pascal', v);
  v = await who10('18269', 'kill'); ok('10c "Why do you kill me?" is the man who is killed, not the lawgiver (shifts)', v && v.who === 'the man who is killed', v);
  v = await who10('3296', 'vanities'); ok('10d "Dost thou cast us off?" is the old vanities speaking to Augustine', v && v.who === 'the old vanities' && !v.base, v);
  v = await who10('23684', 'urn'); ok('10e the closing lines of the Grecian urn are John Keats, a poem', v && v.who === 'John Keats' && v.sort === 'poem' && v.base, v);
  v = await who10('12242', 'death'); ok('10f "Because I could not stop for Death" is Emily Dickinson, a poem', v && v.who === 'Emily Dickinson' && v.sort === 'poem', v);
  v = await who10('8824', 'cloud'); ok('10g "I wandered lonely as a Cloud" is William Wordsworth, a poem', v && v.who === 'William Wordsworth' && v.sort === 'poem', v);
  v = await who10('8920', 'open'); ok('10h The Light of Asia is told by the narrator', v && v.who === 'the narrator' && v.base, v);
  v = await who10('1674', 'williams'); ok('10i Mr. Williams the minister is not Peter her son (a short name joined wrongly)', v && v.who === 'Peter Williams', v);
  v = await who10('2428', 'study'); ok('10j "The proper study of mankind is man" is Alexander Pope, a poem', v && v.who === 'Alexander Pope' && v.sort === 'poem', v);
  v = await who10('1041', 'summer'); ok('10k "Shall I compare thee to a summer\'s day?" is William Shakespeare, a poem', v && v.who === 'William Shakespeare' && v.sort === 'poem', v);
  v = await who10('9105', 'virtues'); ok('10l "Our virtues are most frequently but vices disguised" is La Rochefoucauld', v && /La Rochefoucauld/.test(v.who) && v.base, v);
  v = await who10('2010', 'born'); ok('10m "I was born at Shrewsbury" is Charles Darwin, an author', v && v.who === 'Charles Darwin' && v.sort === 'author', v);
  v = await who10('6524', 'birds'); ok('10n "Stray birds of summer" is Rabindranath Tagore, a poem', v && v.who === 'Rabindranath Tagore' && v.sort === 'poem', v);
  v = await who10('33670', 'ignorance'); ok('10o "Nothing is more terrible than ignorance in action" is Goethe', v && v.who === 'Goethe', v);
  r = await pg.evaluate(() => window.ReadfeedWeaverSpeakers({ key: '1674' })); ok('10p Isabella and Sojourner Truth are one speaker; her son Peter is not the minister', r.read.includes('1674') && !r.speakers.some(s => s.name === 'Isabella') && r.speakers.some(s => s.name === 'Peter') && r.speakers.some(s => s.name === 'Peter Williams'), r.speakers.slice(0, 8).map(s => s.name + ' ' + s.n));
  r = await pg.evaluate(() => window.ReadfeedWeaverSpeakers({ key: '8920' })); ok('10q Siddartha and the Buddha are one speaker', !r.speakers.some(s => s.name === 'Siddartha') && r.speakers.some(s => s.name === 'Buddha'), r.speakers.slice(0, 6).map(s => s.name + ' ' + s.n));
  // 11. the sixth tranche (37 books) and the quiet fault: a sentence that opens with telling and ends in someone's words, mended in all 119 books
  const S6 = {"43": 609, "5200": 68, "1400": 512, "2002": 11, "1185": 689, "389": 436, "1342": 1400};
  v = await at('43', S6['43']); ok('11a "Thank you, sir," said Poole, and taking up his candle... is Poole (quiet)', v && v.who === 'Poole' && !v.base, v);
  v = await at('5200', S6['5200']); ok('11b "...his sister whispered: Gregor, open the door" is Grete (quiet)', v && v.who === 'Grete', v);
  v = await at('1400', S6['1400']); ok('11c "...when my sister said to Joe, Clean plates,--cold." is Mrs. Joe (quiet, a book read before)', v && /^Mrs\. Joe/.test(v.who), v);
  v = await at('1342', S6['1342']); ok('11d "...he turned to his partner, and said, Sir William\'s interruption..." is Mr. Darcy (quiet)', v && v.who === 'Mr. Darcy', v);
  v = await at('2002', S6['2002']); ok('11e "Not Death, but Love." in the first of the Sonnets from the Portuguese is Love, personified', v && v.who === 'Love' && v.sort === 'personified', v);
  v = await at('1185', S6['1185']); ok('11f Draper\'s long telling of Tertullian\'s Apology in his voice is Tertullian (the feed agrees)', v && v.who === 'Tertullian', v);
  v = await at('389', S6['389']); ok('11g "Mr. Villiers paused for a moment." is telling, not Villiers (tells)', v && v.base && v.who !== 'Villiers', v);
  r = await pg.evaluate(() => window.ReadfeedWeaverSpeakers({ key: '11030' })); ok('11h Linda\'s grandmother is one speaker, Aunt Marthy (three names joined)', r.read.includes('11030') && r.speakers.some(s => s.name === 'Aunt Marthy') && !r.speakers.some(s => s.name === 'Aunt Martha' || s.name === 'Martha'), r.speakers.slice(0, 12).map(s => s.name + ' ' + s.n));
  r = await pg.evaluate(() => window.ReadfeedWeaverSpeakers({ key: '2542' })); ok('11i A Doll\'s House is read: Nora speaks most, a character', r.speakers[0].name === 'Nora' && r.speakers[0].sort === 'character', r.speakers.slice(0, 3));
  r = await pg.evaluate(() => window.ReadfeedWeaverSpeakers({ key: '67098' })); ok('11j Winnie-the-Pooh is read: Pooh speaks most of the characters', r.speakers.find(s => s.sort === 'character').name === 'Pooh', r.speakers.slice(0, 3).map(s => s.name + ' ' + s.n));
  // 12. the seventh tranche (43 books), read and mended in workflows: wrong joins of a short name, an overlap, epigraphs, poems in a persona's voice
  v = await at('1523', 697); ok('12a Jaques in As You Like It is not joined to Jaques de Bois', v && v.who === 'Jaques', v);
  v = await at('1533', 1749); ok('12b Siward in Macbeth is not joined to Young Siward', v && v.who === 'Siward', v);
  v = await at('17', 1397); ok('12c "Let us go up against Judah" in 2 Nephi is the enemies of Judah (an overlap of two lines mended)', v && v.who === 'the enemies of Judah', v);
  v = await at('2895', 925); ok('12d a calendar epigraph in Following the Equator is Pudd\'nhead Wilson, a book (the feed agrees)', v && v.who === "Pudd'nhead Wilson" && v.sort === 'book', v);
  v = await at('1934', 352); ok('12e The Voice of the Ancient Bard is the Ancient Bard (the feed agrees)', v && v.who === 'the Ancient Bard', v);
  v = await at('12116', 9); ok('12f the opening verse of Struwwelpeter is Heinrich Hoffmann, a poem (the feed agrees)', v && v.who === 'Heinrich Hoffmann' && v.sort === 'poem', v);
  v = await at('442', 281); ok('12g "I said, My youth is gone" in Teasdale is the poet\'s own words, speech (the teller rule)', v && v.who === 'Sara Teasdale' && !v.base, v);
  v = await at('8774', 411); ok('12h "God," said I, "be my help and stay secure" is Wordsworth\'s own words, speech (the teller rule)', v && v.who === 'William Wordsworth' && !v.base, v);
  // 13. the eighth tranche (48 books), the first read by the reader of round 230: the cast first, the reader's own check, no measure of half
  v = await at('2446', 567); ok('13a the boy Morten in An Enemy of the People is not joined to his grandfather Morten Kiil', v && v.who === 'Morten', v);
  v = await at('391', 1595); ok('13b Charles in the second half of the Song of Roland is Charlemagne (one king, two names on two sheets)', v && v.who === 'Charlemagne', v);
  v = await at('2413', 1213); ok('13c Homais in Madame Bovary is Monsieur Homais', v && v.who === 'Monsieur Homais', v);
  v = await at('2413', 6425); ok('13d Old Rouault is Monsieur Rouault', v && v.who === 'Monsieur Rouault', v);
  v = await at('1597', 1184); ok('13e "...the old woman shook her head and said, A-hem! a-hem!..." is the old woman, however long the telling (no measure of half)', v && v.who === 'the old woman' && !v.base, v);
  v = await at('159', 1075); ok('13f "Oh!" he said, and his bright, restless eyes travelled over me... is the ape-man (a cry, then telling)', v && v.who === 'the ape-man' && !v.base, v);
  v = await at('35', 399); ok('13g the Time Traveller\'s own tale is his telling, not speech', v && v.who === 'the Time Traveller' && v.base, v);
  r = await pg.evaluate(() => window.ReadfeedWeaverSpeakers({ key: '46' })); ok('13h A Christmas Carol is read: Scrooge speaks most, and Marley is there', r.read.includes('46') && /Scrooge/.test(r.speakers.find(s => s.sort === 'character').name) && r.speakers.some(s => /Marley/.test(s.name)), r.speakers.slice(0, 5).map(s => s.name + ' ' + s.n));
  // 14. round 231: the quiet places of the books read before (speech set inside a sentence of telling), and the ninth tranche (25 books)
  v = await at('11', 45); ok('14a "...was just in time to hear it say, as it turned a corner, \'Oh my ears and whiskers...\'" is the White Rabbit (single marks, long telling)', v && v.who === 'White Rabbit' && !v.base, v);
  v = await at('158', 1408); ok('14b Harriet could just answer, "Oh! dear, yes," before the gentleman joined them. is Harriet Smith', v && v.who === 'Harriet Smith' && !v.base, v);
  v = await at('74', 486); ok('14c Mary, Tom Sawyer\'s cousin, is not joined to the schoolgirl Mary Austin (each has its own line in the cast)', v && v.who === 'Mary', v);
  v = await at('863', 2325); ok('14d the Coroner of Styles is Mr. Wells ("He is also Coroner")', v && v.who === 'Mr. Wells', v);
  v = await at('8492', 1282); ok('14e Sylvia of The Yellow Sign is not Sylvia Trent of another tale in The King in Yellow', v && v.who === 'Sylvia', v);
  v = await at('767', 667); ok('14f Brown the maid in Agnes Grey is not the cottager Nancy Brown', v && v.who === 'Brown', v);
  r = await pg.evaluate(() => window.ReadfeedWeaverSpeakers({ key: '6688' })); ok('14g The Mill on the Floss is read: Maggie Tulliver speaks most', r.read.includes('6688') && /Maggie/.test(r.speakers.find(s => !s.base).name), r.speakers.slice(0, 3));
  v = await at('557', 529); ok('14h inside the tale Sir Richard tells in Puck of Pook\'s Hill, "A plague on my sword," said he. is Hugh, not the teller', v && v.who === 'Hugh' && !v.base, v);
  v = await at('557', 2139); ok('14i inside the tale Parnesius tells, "You have seen it," said Maximus. is Maximus', v && v.who === 'Maximus' && !v.base, v);
  v = await at('2852', 326); ok('14j "Mr. Holmes, they were the footprints of a gigantic hound!" is Dr. Mortimer', v && v.who === 'Dr. Mortimer' && !v.base, v);
  console.log('voice layer v3: ' + pass + ' passed, ' + fail + ' failed'); await b.close();
})();
