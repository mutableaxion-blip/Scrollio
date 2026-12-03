/* ═══ Leeriana Governor · v0.505 · one place that keeps the page's many layers from working when there is nothing to do ═══
   The writing page is built of several hundred layers, each with its own timers, observers and animation loops. Measured before this script: with nothing
   touched the page made about 4,000 DOM writes and 87,000 forced layouts every ten seconds (layers re-writing labels that were already right, and
   waking one another's observers), and it went on doing all of it while shut under Readfeed. The governor does two things, for every layer at once:
   · QUIET — a write that would change nothing is not made: setAttribute / toggleAttribute / classList / textContent / title / hidden / disabled / className /
     document.title with the value already there return at once, so no mutation is recorded and no observer is woken. Nothing visible changes: the DOM
     is exactly what the write asked for. Only writes that are safe to drop are dropped (QUIET_ATTR; never src, href, value and the like, whose re-setting reloads).
   · AWAY — while the page is not shown (shut inside Readfeed: its frame is not laid out, or Readfeed said 'leave'; or the tab hidden) and is silent, its intervals skip their turns
     and its timeouts and animation frames wait; everything held runs, in order, the moment the page is shown again. The page gets AWAY_AFTER_MS to
     finish what leaving started (saving), stays awake BOOT_MS after it loads, wakes for WAKE_ON_MESSAGE_MS whenever Readfeed speaks to it, and never
     waits while it is sounding (music, read aloud, a key's ring: see keep()).
   Every amount is in CFG. window.LeerianaGovernor: stats() · config · keep(fn) (a layer says “I am busy”: the page stays awake while fn() is true) ·
   wake(ms) · away(). Off: CFG.ON = false (or QUIET / AWAY one by one). It must be the first script of the page. ═══ */
(function () {
  'use strict';
  if (window.LeerianaGovernor) return;
  var CFG = {
    ON: true,
    QUIET: true,                 /* drop the writes that change nothing */
    QUIET_ATTR: /^(aria-|data-)|^(title|role|class|hidden|disabled|tabindex|id|style|dir|lang|inputmode|draggable|contenteditable|spellcheck|for|name|type|placeholder|alt|width|height|viewbox|d|fill|stroke|transform|x|y|cx|cy|r|rx|ry|x1|y1|x2|y2|points|opacity|max|min|step|rows|cols)$/i,
    AWAY: true,                  /* not shown and silent: timers and frames wait */
    AWAY_AFTER_MS: 2500,         /* after the page is shut, this long to finish (saving) before it waits */
    BOOT_MS: 8000,               /* never waits this soon after it loaded */
    WAKE_ON_MESSAGE_MS: 3000,    /* Readfeed spoke to the shut page: awake this long to answer */
    WATCH_MS: 1000,              /* how often the governor looks whether the page is shown (its only timer) */
    SOUND_PEAK: 0.0005           /* a sample louder than this, on any of the page's audio engines, is sound */
  };
  var S = { quiet: 0, skippedTicks: 0, heldTimeouts: 0, heldFrames: 0, aways: 0, wakes: 0 };
  var nat = { setInterval: window.setInterval, setTimeout: window.setTimeout, clearTimeout: window.clearTimeout, raf: window.requestAnimationFrame, caf: window.cancelAnimationFrame };
  var framed = false; try { framed = !!(window.parent && window.parent !== window); } catch (e) { framed = true; }
  var away = false, t0 = Date.now(), awakeUntil = t0 + CFG.BOOT_MS, loaded = false, keeps = [], held = new Map(), frames = new Map(), heldSeq = 0;

  /* ── QUIET ── */
  if (CFG.ON && CFG.QUIET) (function () {
    var EP = Element.prototype, sa = EP.setAttribute, ta = EP.toggleAttribute;
    EP.setAttribute = function (n, v) { if (arguments.length === 2 && typeof n === 'string' && CFG.QUIET_ATTR.test(n) && this.getAttribute(n) === String(v)) { S.quiet++; return; } return sa.apply(this, arguments); };
    if (ta) EP.toggleAttribute = function (n, force) { if (arguments.length === 2 && typeof n === 'string' && CFG.QUIET_ATTR.test(n) && this.hasAttribute(n) === !!force) { S.quiet++; return !!force; } return ta.apply(this, arguments); };
    var TP = DOMTokenList.prototype, add = TP.add, rem = TP.remove, tog = TP.toggle;
    TP.add = function () { for (var i = 0; i < arguments.length; i++) if (!this.contains(arguments[i])) return add.apply(this, arguments); if (arguments.length) S.quiet++; };
    TP.remove = function () { for (var i = 0; i < arguments.length; i++) if (this.contains(arguments[i])) return rem.apply(this, arguments); if (arguments.length) S.quiet++; };
    TP.toggle = function (t, force) { if (arguments.length > 1 && this.contains(t) === !!force) { S.quiet++; return !!force; } return tog.apply(this, arguments); };
    function prop(proto, name, same) { var d = proto && Object.getOwnPropertyDescriptor(proto, name); if (!d || !d.set || !d.configurable) return;
      Object.defineProperty(proto, name, { configurable: true, enumerable: d.enumerable, get: d.get, set: function (v) { var s = false; try { s = same(this, v, d.get); } catch (e) {} if (s) { S.quiet++; return; } d.set.call(this, v); } }); }
    var str = function (el, v, get) { return typeof v === 'string' && get.call(el) === v; }, bool = function (el, v, get) { return typeof v === 'boolean' && get.call(el) === v; };
    prop(HTMLElement.prototype, 'title', str); prop(HTMLElement.prototype, 'hidden', bool); prop(EP, 'className', str); prop(EP, 'id', str); prop(Document.prototype, 'title', str);
    [window.HTMLButtonElement, window.HTMLInputElement, window.HTMLSelectElement, window.HTMLTextAreaElement].forEach(function (C) { if (C) prop(C.prototype, 'disabled', bool); });
    prop(Node.prototype, 'textContent', function (n, v, get) { if (typeof v !== 'string') return false; if (n.nodeType === 3) return n.data === v; if (n.nodeType !== 1 || n.firstElementChild) return false; var f = n.firstChild; return (f ? f === n.lastChild && f.nodeType === 3 && f.data === v : v === ''); });
  })();

  /* ── AWAY ── */
  var left = false;   /* Readfeed's own word: 'leave' when it shuts the page, 'state' when it brings it up again (used where the frame itself cannot be looked at) */
  function shown() { if (document.hidden) return false; if (!framed) return true; try { var fe = window.frameElement; if (fe) return fe.getClientRects().length > 0; } catch (e) {} return !left; }
  /* sound: every engine's way out is also heard by a small analyser; plus what the page's own engines say of themselves */
  var ears = [], heard = null;
  if (CFG.ON && CFG.AWAY) (function () { var AN = window.AudioNode; if (!AN || !window.AudioDestinationNode) return; var conn = AN.prototype.connect;
    AN.prototype.connect = function (dest) { try { if (dest instanceof AudioDestinationNode && !this.__lrgEar) { var cx = dest.context, ear = cx.__lrgEar; if (!ear) { ear = cx.__lrgEar = cx.createAnalyser(); ear.fftSize = 256; ear.__lrgEar = true; ears.push(ear); } conn.call(this, ear); } } catch (e) {} return conn.apply(this, arguments); }; })();
  function sounding() {
    try { if (window.speechSynthesis && (speechSynthesis.speaking || speechSynthesis.pending)) return true; } catch (e) {}
    try { var m = document.querySelectorAll('audio,video'); for (var i = 0; i < m.length; i++) if (!m[i].paused && !m[i].ended) return true; } catch (e) {}
    for (var k = 0; k < keeps.length; k++) { try { if (keeps[k]()) return true; } catch (e) {} }
    for (var j = 0; j < ears.length; j++) { try { var ear = ears[j]; if (ear.context.state !== 'running') continue; if (!heard) heard = new Float32Array(256); ear.getFloatTimeDomainData(heard); for (var q = 0; q < heard.length; q += 4) if (heard[q] > CFG.SOUND_PEAK || heard[q] < -CFG.SOUND_PEAK) return true; } catch (e) {} }
    return false; }
  function release() {
    var hs = Array.from(held.values()).sort(function (a, b) { return a.due - b.due || a.seq - b.seq; }); held.clear();
    hs.forEach(function (h) { h.id2 = nat.setTimeout.call(window, function () { run(h.f, h.args); }, 0); });
    var fs = Array.from(frames.values()); frames.clear(); fs.forEach(function (f) { nat.raf.call(window, f); }); }
  function run(f, args) { if (typeof f === 'function') f.apply(window, args || []); else (0, eval)(String(f)); }
  function look() {
    if (!CFG.ON || !CFG.AWAY) return; var now = Date.now(), sh = shown();
    if (sh) { if (away) { away = false; S.wakes++; release(); } awakeUntil = Math.max(awakeUntil, now + CFG.AWAY_AFTER_MS); return; }
    var want = now >= awakeUntil && loaded && !sounding();
    if (want && !away) { away = true; S.aways++; } else if (!want && away) { away = false; S.wakes++; release(); } }
  function wake(ms) { awakeUntil = Math.max(awakeUntil, Date.now() + (ms || CFG.WAKE_ON_MESSAGE_MS)); if (away) { away = false; S.wakes++; release(); } }
  if (CFG.ON && CFG.AWAY) {
    window.setInterval = function (f, ms) { if (typeof f !== 'function') return nat.setInterval.apply(window, arguments); var args = arguments.length > 2 ? Array.prototype.slice.call(arguments, 2) : null;
      return nat.setInterval.call(window, function () { if (away) { S.skippedTicks++; return; } return args ? f.apply(this, args) : f.call(this); }, ms); };
    window.setTimeout = function (f, ms) { var args = arguments.length > 2 ? Array.prototype.slice.call(arguments, 2) : null, id;
      id = nat.setTimeout.call(window, function () { if (away) { S.heldTimeouts++; held.set(id, { f: f, args: args, due: Date.now(), seq: heldSeq++ }); return; } run(f, args); }, ms); return id; };
    window.clearTimeout = function (id) { if (held.size) held.delete(id); return nat.clearTimeout.call(window, id); };
    window.requestAnimationFrame = function (f) { var id; id = nat.raf.call(window, function (t) { if (away) { S.heldFrames++; frames.set(id, f); return; } f(t); }); return id; };
    window.cancelAnimationFrame = function (id) { if (frames.size) frames.delete(id); return nat.caf.call(window, id); };
    nat.setInterval.call(window, look, CFG.WATCH_MS);
    document.addEventListener('visibilitychange', look); window.addEventListener('resize', look); window.addEventListener('pageshow', look);
    window.addEventListener('load', function () { loaded = true; awakeUntil = Math.max(awakeUntil, Date.now() + CFG.BOOT_MS); });
    window.addEventListener('message', function (e) { var m = e.data, mine = !framed || e.source === window.parent;
      if (framed && mine && m && m.rf === 1) { if (m.type === 'leave') left = true; else if (m.type === 'state') left = false; }
      if (mine && !shown()) wake(CFG.WAKE_ON_MESSAGE_MS); look(); }, true);
    /* the page's own engines that are busy without a sound at this instant (a rest between plays of the background loop, the flute) */
    keeps.push(function () { var b = window.LeerianaBackground; return !!(b && b.state && b.state().playing); }, function () { var bus = window.LeerianaRollBus; return !!(bus && bus.flute); });
  }
  window.LeerianaGovernor = { by: 'v0.505', config: CFG, stats: function () { return { quiet: S.quiet, skippedTicks: S.skippedTicks, heldTimeouts: S.heldTimeouts, heldFrames: S.heldFrames, aways: S.aways, wakes: S.wakes, away: away, shown: shown(), sounding: sounding(), waiting: held.size + frames.size, ears: ears.length }; },
    keep: function (fn) { if (typeof fn === 'function') keeps.push(fn); }, wake: wake, away: function () { return away; }, native: nat };
})();
