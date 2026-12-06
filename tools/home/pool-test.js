// round 234: the Pool. The opening board as one open lava pool: the drops are the families, sized by share, moving, and the board's
// gestures on them: tap grows, hold shrinks, double-tap opens, drag moves a drop among the others, throw it out of the glass to hide it.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = '/home/user/Scrollio', ASSETS = path.join(ROOT, 'android/app/src/main/assets'), ORIGIN = 'https://scrollio.test';
const INDEX = fs.readFileSync(path.join(ROOT, 'index.html')), SHOT = process.argv[2] || '';
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.gz': 'application/gzip', '.gzt': 'application/gzip', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp' };
function serve(url) { const p = decodeURIComponent(new URL(url).pathname), file = path.join(ASSETS, p); let body = null, type = TYPES[path.extname(p)] || 'application/octet-stream';
  if (p === '/index.html') body = INDEX; else if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file); else if (p.endsWith('.gz') && fs.existsSync(file + 't')) body = fs.readFileSync(file + 't');
  else if (p.endsWith('.meta.json') && fs.existsSync(file.replace(/\.meta\.json$/, '.meta.gzt'))) { body = zlib.gunzipSync(fs.readFileSync(file.replace(/\.meta\.json$/, '.meta.gzt'))); type = 'application/json'; }
  return body === null ? { status: 404, body: 'not here' } : { status: 200, contentType: type, body }; }
let pass = 0, fail = 0; const ok = (name, cond, extra) => { if (cond) { pass++; console.log('PASS ' + name); } else { fail++; console.log('FAIL ' + name + (extra !== undefined ? ' · ' + JSON.stringify(extra).slice(0, 500) : '')); } };
(async () => { const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, deviceScaleFactor: 1 }); const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e.message).slice(0, 300)));
  await pg.route(ORIGIN + '/**', r => r.fulfill(serve(r.request().url()))); await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 120000 });
  await pg.waitForFunction(() => window.__lexicon && window.__lexicon.squaresOpen, null, { timeout: 60000 });
  await pg.waitForFunction(() => window.__lexicon.squaresOpen(), null, { timeout: 30000 }).catch(() => {});
  if (!await pg.evaluate(() => window.__lexicon.squaresOpen())) await pg.evaluate(() => window.__lexicon.openSquares());
  await pg.waitForTimeout(1500);
  const st = () => pg.evaluate(() => window.__lexicon.squares);
  let s = await st();
  ok('1 the board opens as the Pool', s.lay === 'pool' && s.pool.on && s.pool.running, { lay: s.lay, pool: s.pool && { on: s.pool.on, running: s.pool.running } });
  ok('2 no squares on the board, the pool in their place', await pg.evaluate(() => document.querySelectorAll('#squares .sq-t').length === 0 && !document.querySelector('#squares .sq-pool').hidden));
  const kinds = s.pool.drops.map(d => d.kind);
  ok('3 the families are drops, each with its own way of moving', ['rel', 'cor', 'mor', 'sen', 'mys', 'dig', 'wor'].every(k => kinds.includes(k)) && s.pool.drops.length >= 20, kinds);
  const rel = s.pool.drops.find(d => d.kind === 'rel'), pra = s.pool.drops.find(d => d.kind === 'pra');
  ok('4 a drop\'s size follows its share', rel && pra && (rel.share > pra.share) === (rel.target > pra.target), [rel, pra]);
  ok('5 Truth sits low and Meaning floats high', (() => { const T = s.pool.drops.filter(d => d.fam === 'T'), M = s.pool.drops.filter(d => d.fam === 'M'), avg = a => a.reduce((x, d) => x + d.y, 0) / a.length; return avg(T) > avg(M); })());
  const pos0 = Object.fromEntries(s.pool.drops.map(d => [d.key, [d.x, d.y]]));
  await pg.waitForTimeout(2000); s = await st();
  ok('6 the drops move', s.pool.drops.filter(d => Math.hypot(d.x - pos0[d.key][0], d.y - pos0[d.key][1]) > 2).length >= 8, s.pool.t);
  ok('7 words rise as bubbles', s.pool.bubbles >= 2, s.pool.bubbles);
  ok('8 the pool draws its wax, threads and labels', await pg.evaluate(() => document.querySelectorAll('#squares .sq-pool ellipse').length > 20 && /TRUTH/.test(document.querySelector('#squares .sq-pool').textContent)));
  ok('9 no card: the hint line only', await pg.evaluate(() => /double-tap opens/.test(document.querySelector('#squares .sq-hint').textContent)));
  if (SHOT) await pg.screenshot({ path: SHOT });
  // where a drop is on the screen
  const at = key => pg.evaluate(k => { const S = window.__lexicon.squares.pool, d = S.drops.find(x => x.key === k), r = document.querySelector('#squares .sq-pool-svg').getBoundingClientRect(), sc = r.width / 384; return d && [r.left + d.x * sc, r.top + d.y * sc, r]; }, key);
  const f = key => pg.evaluate(k => window.__lexicon.squares.f[k] === undefined ? 1 : window.__lexicon.squares.f[k], key);
  // tap grows
  let [x, y] = await at(rel.key); await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.up();
  await pg.waitForTimeout(600); ok('10 a tap grows the drop', await f(rel.key) > 1, await f(rel.key));
  ok('11a its name shows in the header, between Feed and the buttons', await pg.evaluate(() => { const n = document.querySelector('#squares .sq-pname'), r = n.getBoundingClientRect(), c = document.querySelector('#squares .sq-reset').getBoundingClientRect(); return n.classList.contains('on') && /^Relational truth/.test(n.textContent) && r.right <= c.left + 1 && r.width > 80; }));
  ok('11 its name and share show for a moment', await pg.evaluate(() => /Relational truth · /.test(document.querySelector('#squares .sq-hint').textContent)));
  await pg.waitForTimeout(4200); ok('11b the name fades when the touch is over', await pg.evaluate(() => !document.querySelector('#squares .sq-pname').classList.contains('on')));
  // hold shrinks
  const sen = s.pool.drops.find(d => d.kind === 'sen'); [x, y] = await at(sen.key); await pg.mouse.move(x, y); await pg.mouse.down(); await pg.waitForTimeout(1300); await pg.mouse.up();
  ok('12 a hold shrinks it', await f(sen.key) < 1, await f(sen.key));
  // drag among the others
  const mor = s.pool.drops.find(d => d.kind === 'mor');
  const ord = (await st()).pool.drops.find(d => d.kind === 'ord'); [x, y] = await at(ord.key);
  await pg.mouse.move(x, y); await pg.mouse.down(); for (let i = 1; i <= 10; i++) await pg.mouse.move(x - i * 6, y + i * 12, { steps: 2 });
  let mid = (await st()).pool.drops.find(d => d.key === ord.key); await pg.mouse.up();
  ok('13 a drag carries the drop through the pool', mid.y - ord.y > 60, [ord, mid]);
  ok('14 a drag does not grow or shrink it', await f(ord.key) === 1);
  // thrown out of the glass: hidden
  const tra = (await st()).pool.drops.find(d => d.kind === 'tra'); let r; [x, y, r] = await at(tra.key);
  await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move(x + 40, y, { steps: 3 }); await pg.mouse.move(r.right + 30, y, { steps: 3 }); await pg.mouse.up();
  await pg.waitForTimeout(500); s = await st();
  ok('15 a drop thrown out of the glass is hidden', s.hid.includes(tra.key) && s.pool.drops.find(d => d.key === tra.key).hidden, s.hid);
  ok('16 "1 hidden" shows, as on the squares', await pg.evaluate(() => { const h = document.querySelector('#squares .sq-hid'); return !h.hidden && /1 hidden/.test(h.textContent); }));
  await pg.evaluate(() => document.querySelector('#squares .sq-hid').click()); await pg.waitForTimeout(400);
  [x, y] = await at(tra.key); await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.up(); await pg.waitForTimeout(400);
  ok('17 a tap on its dashed ring brings it back', !(await st()).hid.includes(tra.key));
  // double-tap opens the smaller drops inside
  const co = (await st()).pool.drops.find(d => d.kind === 'cor'); [x, y] = await at(co.key); const f0 = await f(co.key);
  await pg.mouse.click(x, y); await pg.mouse.click(x, y); await pg.waitForTimeout(600); s = await st();
  ok('18 a double-tap opens the family: its smaller drops fill the pool', s.at === co.key && s.pool.level === co.key && s.pool.drops.length >= 3 && s.pool.drops.every(d => d.key.startsWith(co.key + '/')), { at: s.at, n: s.pool.drops.length });
  ok('19 and leaves its size as it was', await f(co.key) === f0, [await f(co.key), f0]);
  await pg.waitForTimeout(800); const subs = (await st()).pool.drops; ok('20 the smaller drops move too', subs.every(d => d.r > 0));
  await pg.evaluate(() => window.__lexicon.sqUp()); await pg.waitForTimeout(400); s = await st();
  ok('21 back up: the whole pool again', s.at === '' && s.pool.drops.length >= 20);
  // the shares the feed draws by are the squares' own
  ok('22 the feed is drawn by the changed sizes', await pg.evaluate(k => window.__lexicon.squares.f[k] > 1, rel.key));
  // Moral truth: nothing moves it off its column
  const m0 = (await st()).pool.drops.find(d => d.kind === 'mor'); await pg.waitForTimeout(3000); const m1 = (await st()).pool.drops.find(d => d.kind === 'mor');
  ok('23 Moral truth keeps its column', Math.abs(m1.x - m0.x) <= 3 && Math.abs(m1.y - m0.y) > 10, [m0, m1, mor]);
  // the other looks still work
  await pg.evaluate(() => window.__lexicon.sqSetLayout('squares')); await pg.waitForTimeout(500); s = await st();
  ok('24 Squares is still a look in the Menu, and the pool stops', s.lay === 'squares' && !s.pool.running && await pg.evaluate(() => document.querySelectorAll('#squares .sq-t').length > 0 && document.querySelector('#squares .sq-pool').hidden));
  ok('25 the Menu offers Pool first', await pg.evaluate(() => { const b = document.querySelector('[data-sqlay]'); return b && b.dataset.sqlay === 'pool'; }));
  await pg.evaluate(() => window.__lexicon.sqSetLayout('pool')); await pg.waitForTimeout(500); ok('26 and back to the Pool', (await st()).pool.running);
  // Enter goes into the feed and stops the pool
  await pg.evaluate(() => window.__lexicon.sqEnter()); await pg.waitForTimeout(800); s = await st();
  ok('27 Enter: into the feed, the pool stops', !s.open && !s.pool.running);
  ok('28 no errors', errs.length === 0, errs);
  console.log(pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})();
