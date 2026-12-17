// Readfeed 252: two pieces of music, Leeriana's Loop ➰ and Call of the Guardian 🙏 (Jordan, 2026-12-17).
//   M1  the doors: ReadfeedMusic with both pieces, named; the Guardian's pack is in the page
//   M2  where to choose: the chip after "music" in the volume popover, and the two chips under the music row of Each sound (a hold on the volume button)
//   M3  the Guardian with the music on: it plays through Web Audio, the whole loop (2,561,952 samples at 48 kHz), and the old music is silent
//   M4  the music's slider in Each sound moves the Guardian's level
//   M5  the music switch stops it and starts it again
//   M6  back to Leeriana's Loop: the music element is itself again and plays; the Guardian is stopped
//   M7  the choice is kept across a reload
//   M8  the seam: the last sample flows into the first (the jump is no bigger than an ordinary step in the music)
//   M9  no errors
//   NODE_PATH=/opt/node22/lib/node_modules node tools/music/music-test.js [dir for screenshots] [width height] [dsf]
//   Chromium runs with autoplay allowed, so the music can start without a tap. Whether it sounds right is for ears: send the preview.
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
(async () => { const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] }), ctx = await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: DSF }), pg = await ctx.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(String(e.message).slice(0, 300)));
  await ctx.route(ORIGIN + '/**', r => r.fulfill(serve(r.request().url()))); await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 240000 });  await pg.waitForFunction(() => window.__lexicon && window.ReadfeedMusic, null, { timeout: 90000 }); await sleep(1500);
  if (await pg.$('#squares .sq-enter')) { await pg.evaluate(s => document.querySelector(s).click(), '#squares .sq-enter'); await sleep(800); }
  const shot = async n => { if (SHOTS) await pg.screenshot({ path: path.join(SHOTS, n + '.png') }); };
  const ST = () => pg.evaluate(() => Object.assign(window.ReadfeedMusic.state(), (() => { const m = document.getElementById('leeriana-bg-music'), P = HTMLMediaElement.prototype, d = k => Object.getOwnPropertyDescriptor(P, k).get.call(m);
    return { elPaused: d('paused'), elMuted: d('muted'), own: Object.getOwnPropertyNames(m).filter(k => /^(play|pause|volume|muted)$/.test(k)).length, chip: (document.getElementById('music-track-btn') || {}).textContent }; })()));
  const musicOn = on => pg.evaluate(on => { const b = document.getElementById('music-btn'); if ((b.getAttribute('aria-pressed') === 'true') !== on) b.click(); }, on);
  // M1
  const m1 = await pg.evaluate(() => ({ tracks: window.ReadfeedMusic.tracks(), pack: (document.getElementById('guardian-pack') || {}).textContent.length || 0, st: window.ReadfeedMusic.state() }));
  ok('M1 the doors: both pieces, named; the pack', m1.tracks.length === 2 && m1.tracks[0].name === 'Leeriana\u2019s Loop \u27b0' && m1.tracks[1].name === 'Call of the Guardian \ud83d\ude4f' && m1.pack > 1e6 && m1.st.track === 'loop', m1);
  // M2
  await pg.evaluate(s => document.querySelector(s).click(), '#vol-btn'); await sleep(400); const m2a = await pg.evaluate(() => { const m = document.getElementById('music-btn'), c = document.getElementById('music-track-btn'); return { next: m && m.nextElementSibling === c, chip: c && c.textContent, label: c && c.getAttribute('aria-label') }; });
  await shot('music-0-popover'); await pg.evaluate(s => document.querySelector(s).click(), '#vol-btn'); await sleep(300);
  await pg.evaluate(() => window.__lexicon.audOpen()); await sleep(500);
  const m2b = await pg.evaluate(() => { const r = document.querySelector('#vol-pieces .vpx-row[data-k="music"]'), t = r && r.nextElementSibling; return { after: !!(t && t.classList.contains('vpx-tracks')), chips: t ? [...t.querySelectorAll('[data-music-track]')].map(b => b.textContent + ':' + b.getAttribute('aria-pressed')) : [] }; });
  await shot('music-1-each-sound');
  ok('M2 the chip after music, and two chips under the music row', m2a.next && m2a.chip === '\u27b0' && m2b.after && m2b.chips.join('|') === 'Leeriana\u2019s Loop \u27b0:true|Call of the Guardian \ud83d\ude4f:false', { m2a, m2b });
  // M3
  await musicOn(true); await sleep(800); const m3a = await ST();
  await pg.evaluate(s => document.querySelector(s).click(), '#vol-pieces [data-music-track="guardian"]'); await pg.waitForFunction(() => window.ReadfeedMusic.state().playing, null, { timeout: 20000 }).catch(() => {}); await sleep(600);
  const m3 = await ST(); await shot('music-2-guardian');
  ok('M3 the Guardian plays, the whole loop, the old music silent', m3.track === 'guardian' && m3.playing && m3.length === 2561952 && m3.rate === 48000 && m3.ctx === 'running' && m3.elPaused && m3.own === 4 && m3.chip === '\ud83d\ude4f' && m3.level > 0, { m3a, m3 });
  // M4
  const m4 = await pg.evaluate(async () => { const i = document.querySelector('#vol-pieces .vpx-row[data-k="music"] input'), a = window.ReadfeedMusic.state().level; i.value = '20'; i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(z => setTimeout(z, 200)); const b = window.ReadfeedMusic.state().level; i.value = '100'; i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(z => setTimeout(z, 200)); return { a, b, c: window.ReadfeedMusic.state().level }; });
  ok('M4 the music slider moves the Guardian', m4.b < m4.a && m4.c > m4.b, m4);
  // M5
  await musicOn(false); await sleep(500); const m5a = await ST(); await musicOn(true); await sleep(1200); const m5b = await ST();
  ok('M5 the music switch stops and starts it', !m5a.playing && m5a.level === 0 && m5b.playing && m5b.level > 0, { m5a, m5b });
  // M6
  await pg.evaluate(s => document.querySelector(s).click(), '#vol-pieces [data-music-track="loop"]'); await sleep(1200); const m6 = await ST();
  ok('M6 back to Leeriana\u2019s Loop: the element is itself and plays', m6.track === 'loop' && !m6.playing && m6.own === 0 && !m6.elPaused && !m6.elMuted && m6.chip === '\u27b0', m6);
  // M7
  await pg.evaluate(() => window.ReadfeedMusic.set('guardian')); await sleep(300); await pg.reload({ waitUntil: 'load', timeout: 240000 }); await pg.waitForFunction(() => window.ReadfeedMusic, null, { timeout: 90000 }); await sleep(1500);
  const m7 = await ST(); await pg.mouse.click(5, 5); await pg.waitForFunction(() => window.ReadfeedMusic.state().playing, null, { timeout: 20000 }).catch(() => {}); const m7b = await ST();
  ok('M7 the choice is kept across a reload, and a first touch starts it', m7.track === 'guardian' && m7.own === 4 && m7.chip === '\ud83d\ude4f' && m7b.playing, { m7, m7b });
  // M8
  const m8 = await pg.evaluate(async () => { const el = document.getElementById('guardian-pack'), bin = atob(el.textContent.trim()), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const c = new OfflineAudioContext(2, 48000, 48000), b = await c.decodeAudioData(u.buffer), n = b.length, out = [];
    for (let ch = 0; ch < 2; ch++) { const x = b.getChannelData(ch), steps = []; for (let i = 1; i < n; i += 97) steps.push(Math.abs(x[i] - x[i - 1])); steps.sort((p, q) => p - q); out.push({ seam: Math.abs(x[0] - x[n - 1]), median: steps[steps.length >> 1], p90: steps[Math.floor(steps.length * 0.9)] }); }
    return { n, out }; });
  ok('M8 the seam is no bigger than an ordinary step', m8.n === 2561952 && m8.out.every(c => c.seam <= c.p90), m8);
  ok('M9 no errors', !errs.length, errs);
  console.log(passes + ' passed, ' + fails + ' failed'); await b.close(); process.exit(fails ? 1 : 0); })();
