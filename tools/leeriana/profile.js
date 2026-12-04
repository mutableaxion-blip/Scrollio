// Profile the writing page inside Readfeed: what it costs to load (unpacking, scripts), what runs while nothing is touched,
// and what still runs after Readfeed has shut it. Needs Playwright with its Chromium.
//
//   node tools/leeriana/profile.js [tag] [out dir]     → <out dir>/prof-<tag>.json, and the report on stdout
//
//   THROTTLE=4   the CPU slowed this many times (a phone is slower than this machine)
//   PAGE=<file>  another copy of the writing page to measure (to compare before and after): a page that stands alone, or an index.html with a page inside it
//   TOUCH=1      one key is pressed first: the page's background loop starts on the first key or touch, and a page that sounds is not put to rest
//   HOLD_TOP=1   Readfeed's own feed is stilled, to see the writing page alone
//
// The page is inside Readfeed's index.html (tools/leeriana/blocks.js) and Readfeed opens it in a frame filled from there, so the page's own address
// is about:srcdoc. Each packed block is given a name the profiler can see (//# sourceURL=blk/<id>.js), so the cost is told block by block.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '../..'), ASSETS = path.join(ROOT, 'android/app/src/main/assets');
const ORIGIN = 'https://scrollio.test', TAG = process.argv[2] || 'now', OUT = path.resolve(process.argv[3] || '.'), THROTTLE = +(process.env.THROTTLE || 4);
const blocks = require('./blocks.js');
const place = p => p === '/index.html' ? path.join(ROOT, 'index.html') : path.join(ASSETS, p);
const other = () => { const t = fs.readFileSync(path.resolve(process.env.PAGE), 'utf8'), inside = blocks.unwrap(t); return Buffer.from(blocks.wrap(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), inside === null ? t : inside)); };   // Readfeed as it stands, with the other page inside
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.gz': 'application/gzip', '.gzt': 'application/gzip', '.txt': 'text/plain; charset=utf-8' };
function serve(url) { const u = new URL(url); let p = decodeURIComponent(u.pathname); let file = place(p), body = null, type = TYPES[path.extname(p)] || 'application/octet-stream';
  if (p === '/index.html' && process.env.PAGE) body = other();
  else if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file);
  else if (p.endsWith('.gz') && fs.existsSync(file + 't')) body = fs.readFileSync(file + 't');
  else if (p.endsWith('.meta.json') && fs.existsSync(file.replace(/\.meta\.json$/, '.meta.gzt'))) { body = zlib.gunzipSync(fs.readFileSync(file.replace(/\.meta\.json$/, '.meta.gzt'))); type = 'application/json'; }
  return body === null ? { status: 404, body: 'not here: ' + p } : { status: 200, contentType: type, body }; }
const INIT = () => {
  let home = null; try { home = window.frameElement && window.frameElement.parentElement; } catch (e) {} if (!home || home.id !== 'write') return;   // only the writing page: the frame in Readfeed's #write
  const P = window.__prof = { t0: performance.now(), pk: { n: 0, ms: 0, top: [] }, iv: {}, to: 0, raf: 0, mo: 0, moCalls: 0, ls: {}, ivCalls: {}, long: [], rafLive: 0, toCalls: 0 };
  let k0 = null, l0 = null, bn = 0; P.dec = 0; P.cur = null;
  const tc = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
  Object.defineProperty(HTMLScriptElement.prototype, 'textContent', { configurable: true, get() { return tc.get.call(this); }, set(v) { tc.set.call(this, P.cur && !this.type ? v + '\n//# sourceURL=blk/' + P.cur + '.js' : v); } });
  let br = null; Object.defineProperty(window, 'LeerianaBrotli', { configurable: true, get() { return br; }, set(f) { br = typeof f === 'function' ? function () { const t = performance.now(); try { return f.apply(this, arguments); } finally { P.dec += performance.now() - t; } } : f; } });
  const wrap = f => function (raw, a) { bn++; P.cur = ((a && a.a && a.a.id) || 'anon' + bn).replace(/[^\w-]/g, '_'); const t = performance.now(); const r = f.apply(this, arguments); const d = performance.now() - t; P.pk.n++; P.pk.ms += d; P.pk.top.push([Math.round(d * 10) / 10, P.cur + (a.t === 'style' ? ' (css)' : '')]); P.cur = null; return r; };
  Object.defineProperty(window, '__lrpk', { configurable: true, get() { return k0; }, set(f) { k0 = wrap(f); } });
  Object.defineProperty(window, '__lrpl', { configurable: true, get() { return l0; }, set(f) { l0 = wrap(f); } });
  const tag = () => { const st = (new Error().stack || '').split('\n').slice(3, 6).map(x => x.trim().replace(/^at /, '').replace(/about:srcdoc/, 'L').replace(/\(?blk\/([\w-]+)\.js(:\d+):\d+\)?/, '[$1$2]')).join(' < '); return st.slice(0, 200); };
  P.rafBy = {}; P.ivLive = 0; const ci = window.clearInterval; window.clearInterval = function (id) { return ci.call(window, id); };
  const si = window.setInterval; window.setInterval = function (f, ms) { const key = (ms | 0) + 'ms @ ' + tag(); P.iv[key] = (P.iv[key] || 0) + 1; const g = typeof f === 'function' ? function () { const t = performance.now(); try { return f.apply(this, arguments); } finally { const c = P.ivCalls[key] || (P.ivCalls[key] = { n: 0, ms: 0 }); c.n++; c.ms += performance.now() - t; } } : f; return si.call(window, g, ms); };
  const sto = window.setTimeout; window.setTimeout = function (f, ms) { P.to++; return sto.apply(window, arguments); };
  const raf = window.requestAnimationFrame; window.requestAnimationFrame = function (f) { P.raf++; if (P.idle0) { const k = tag(); P.rafBy[k] = (P.rafBy[k] || 0) + 1; } return raf.call(window, f); };
  const MO = window.MutationObserver; window.MutationObserver = function (cb) { P.mo++; const key = tag(); return new MO(function () { const t = performance.now(); P.moCalls++; try { return cb.apply(this, arguments); } finally { const c = P.ivCalls['MO @ ' + key] || (P.ivCalls['MO @ ' + key] = { n: 0, ms: 0 }); c.n++; c.ms += performance.now() - t; } }); }; window.MutationObserver.prototype = MO.prototype;
  const ael = EventTarget.prototype.addEventListener; EventTarget.prototype.addEventListener = function (t) { const who = this === window ? 'window' : this === document ? 'document' : (this && this.nodeType === 1 && (this === document.body || this === document.documentElement)) ? 'body' : 'el'; const k = who + ':' + t; P.ls[k] = (P.ls[k] || 0) + 1; return ael.apply(this, arguments); };
  try { new PerformanceObserver(l => l.getEntries().forEach(e => P.long.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ entryTypes: ['longtask'] }); } catch (e) {}
};
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, deviceScaleFactor: 2 }); const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(String(e.message).slice(0, 200)));
  await pg.addInitScript(INIT);
  await pg.route(ORIGIN + '/**', route => route.fulfill(serve(route.request().url())));
  const cdp = await ctx.newCDPSession(pg); if (THROTTLE > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
  await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 180000 });
  await pg.waitForFunction(() => window.__lexicon && window.__lexicon.wrOpen, null, { timeout: 120000 });
  if (await pg.$('#squares .sq-enter')) { await pg.click('#squares .sq-enter').catch(() => {}); }
  const tOpen = Date.now(); await pg.evaluate(() => window.__lexicon.wrOpen([]));
  let lf = null; for (let i = 0; i < 600; i++) { const fe = await pg.$('#write iframe'); lf = fe ? await fe.contentFrame() : null; if (lf) { const ok = await lf.evaluate(() => document.readyState === 'complete' && !!window.LeerianaKeys).catch(() => false); if (ok) break; lf = null; } await pg.waitForTimeout(100); }
  const tReady = Date.now() - tOpen;
  if (process.env.HOLD_TOP) await pg.evaluate(() => { window.requestAnimationFrame = function () { return 0; }; const si = window.setInterval; for (let i = 1; i < 100000; i++) clearInterval(i); });   // test only: Readfeed's own feed stilled, to see the writing page alone
  if (process.env.TOUCH) { await lf.evaluate(() => { const n = document.getElementById('note-content'); if (n) n.focus(); }); await pg.keyboard.press('Shift'); }
  await pg.waitForTimeout(6000);
  const load = await lf.evaluate(() => { const P = window.__prof, n = performance.getEntriesByType('navigation')[0] || {}; P.pk.top.sort((a, b) => b[0] - a[0]);
    return { nav: { domInteractive: Math.round(n.domInteractive), dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd) }, pk: { n: P.pk.n, ms: Math.round(P.pk.ms), decodeMs: Math.round(P.dec), top: P.pk.top.slice(0, 30) }, intervals: Object.keys(P.iv).length, timeouts: P.to, raf: P.raf, mo: P.mo, moCalls: P.moCalls, long: { n: P.long.length, total: P.long.reduce((a, x) => a + x[1], 0), worst: P.long.slice().sort((a, b) => b[1] - a[1]).slice(0, 8) },
      listeners: Object.entries(P.ls).sort((a, b) => b[1] - a[1]).slice(0, 28), dom: document.getElementsByTagName('*').length, styles: document.styleSheets.length, rules: Array.from(document.styleSheets).reduce((a, s) => { try { return a + s.cssRules.length; } catch (e) { return a; } }, 0), scripts: document.scripts.length, heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null }; });
  console.log('open → ready (ms, wall, throttled x' + THROTTLE + '):', tReady); console.log('LOAD', JSON.stringify(load));
  // idle: 10 s, nothing touched
  await lf.evaluate(() => { const P = window.__prof; P.idle0 = { to: P.to, raf: P.raf, moCalls: P.moCalls, t: performance.now(), iv: JSON.parse(JSON.stringify(P.ivCalls)), long: P.long.length }; });
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.start'); await pg.waitForTimeout(10000); const { profile } = await cdp.send('Profiler.stop');
  const idle = await lf.evaluate(() => { const P = window.__prof, z = P.idle0; const rows = Object.keys(P.ivCalls).map(k => { const a = P.ivCalls[k], b = z.iv[k] || { n: 0, ms: 0 }; return [k, a.n - b.n, Math.round((a.ms - b.ms) * 10) / 10]; }).filter(r => r[1] > 0).sort((a, b) => b[2] - a[2]);
    return { secs: Math.round((performance.now() - z.t) / 100) / 10, timeouts: P.to - z.to, raf: P.raf - z.raf, moCalls: P.moCalls - z.moCalls, longTasks: P.long.length - z.long, rows: rows.slice(0, 40), nRows: rows.length, totalMs: Math.round(rows.reduce((a, r) => a + r[2], 0)), rafBy: Object.entries(P.rafBy).sort((a, b) => b[1] - a[1]).slice(0, 25) }; });
  // CPU profile: self time by function (top)
  const self = new Map(), dt = profile.timeDeltas, ids = profile.samples, byId = new Map(profile.nodes.map(n => [n.id, n])); let total = 0, idleT = 0;
  for (let i = 0; i < ids.length; i++) { const n = byId.get(ids[i]), d = dt[i] / 1000; total += d; const f = n.callFrame; if (f.functionName === '(idle)') { idleT += d; continue; } const k = (f.functionName || '(anon)') + ' ' + (f.url || '').replace(ORIGIN, '').slice(0, 30) + ':' + f.lineNumber + ':' + f.columnNumber; self.set(k, (self.get(k) || 0) + d); }
  const parent = new Map(); profile.nodes.forEach(n => (n.children || []).forEach(c => parent.set(c, n.id)));
  const owner = id => { let n = byId.get(id); while (n) { const u = n.callFrame.url; if (u) return u.replace(ORIGIN, '').replace(/^blk\//, '').replace(/\.js$/, '') + (/about:srcdoc/.test(u) ? ':' + n.callFrame.lineNumber : ''); n = byId.get(parent.get(n.id)); } return '(none)'; };
  const byUrl = new Map(); for (let i = 0; i < ids.length; i++) { const n = byId.get(ids[i]); if (n.callFrame.functionName === '(idle)') continue; const k = owner(ids[i]); byUrl.set(k, (byUrl.get(k) || 0) + dt[i] / 1000); }
  const urlRows = Array.from(byUrl.entries()).sort((a, b) => b[1] - a[1]).map(e => [Math.round(e[1]), e[0]]); const idx = urlRows.filter(r => /^\/index\.html/.test(r[1])).reduce((a, r) => a + r[0], 0);
  console.log('CPU by script (ms in 10 s): index.html', idx, '| the rest:', JSON.stringify(urlRows.filter(r => !/^\/index\.html/.test(r[1])).slice(0, 45)));
  console.log('IDLE 10s', JSON.stringify(idle)); console.log('CPU busy ms in 10 s (all frames, throttled):', Math.round(total - idleT), 'of', Math.round(total));
  console.log('top self:', JSON.stringify(Array.from(self.entries()).sort((a, b) => b[1] - a[1]).slice(0, 30).map(e => [Math.round(e[1]), e[0]]), null, 0));
  await pg.evaluate(() => window.__lexicon.wrClose && window.__lexicon.wrClose()); await pg.waitForTimeout(1500);
  const shut = await pg.evaluate(() => { const f = document.querySelector('#write iframe'); return f ? { hidden: f.closest('[hidden]') !== null, disp: getComputedStyle(f.parentElement).display } : null; });
  await lf.evaluate(() => { const P = window.__prof; P.away0 = { iv: JSON.parse(JSON.stringify(P.ivCalls)), raf: P.raf, mo: P.moCalls }; });
  await cdp.send('Profiler.start'); await pg.waitForTimeout(10000); const p2 = (await cdp.send('Profiler.stop')).profile;
  { const byId2 = new Map(p2.nodes.map(n => [n.id, n])), par2 = new Map(); p2.nodes.forEach(n => (n.children || []).forEach(c => par2.set(c, n.id))); let tot = 0, idl = 0, lee = 0, ix = 0;
    for (let i = 0; i < p2.samples.length; i++) { let n = byId2.get(p2.samples[i]); const d = p2.timeDeltas[i] / 1000; tot += d; if (n.callFrame.functionName === '(idle)') { idl += d; continue; } let u = ''; while (n) { if (n.callFrame.url) { u = n.callFrame.url; break; } n = byId2.get(par2.get(n.id)); } if (/index\.html/.test(u)) ix += d; else if (u) lee += d; }
    const aw = await lf.evaluate(() => { const P = window.__prof, z = P.away0; let n = 0, ms = 0; Object.keys(P.ivCalls).forEach(k => { const a = P.ivCalls[k], b = z.iv[k] || { n: 0, ms: 0 }; n += a.n - b.n; ms += a.ms - b.ms; }); return { calls: n, ms: Math.round(ms), raf: P.raf - z.raf, mo: P.moCalls - z.mo }; });
    console.log('AWAY (writing page shut) 10 s:', JSON.stringify(shut), 'busy', Math.round(tot - idl), 'of', Math.round(tot), '| index.html', Math.round(ix), '| the writing page scripts', Math.round(lee), '| its timers/observers:', JSON.stringify(aw)); var away = { busy: Math.round(tot - idl), lee: Math.round(lee), aw }; }
  fs.writeFileSync(path.join(OUT, 'prof-' + TAG + '.json'), JSON.stringify({ tReady, load, idle, busy: Math.round(total - idleT), urlRows, away }));
  console.log('errors', errs.slice(0, 5)); await b.close();
})();
