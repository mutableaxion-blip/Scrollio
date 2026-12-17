/* Readfeed 246 · Noetic Bodies, a writing mode of its own (Jordan, 2026-12-13: "Add this module as its own writing mode hook it up with weaver
   and leeriana keys and the corpus and everything add the button to the starting screen").
   The module (Readfeed_Noetic_Bodies_38_Keys.html: living bodies of thought in a WebGL field, rings, nests, semantic nodes, with Leeriana's
   keys carried in) is kept whole in the holder <script type="text/plain" id="noetic-src"> (tools/noetic/build.js; the same escaping as
   Leeriana's holder) and runs in a frame of its own over everything, so its many names never meet Readfeed's. It is made on the first
   ◍ Bodies and kept, so the field stays as it was left.
   ◍ Bodies stands on the starting screen: in the board's top line beside ? Find a line, and in the sorts home's head.
   The hooks, all through messages (the frame is the source checked):
     · Leeriana's keys in the page ask Readfeed's library as the writing page's keys do: { cs: 1, type: 'units' | 'kinds' | 'gloss' |
       'meanings' | 'readings' | 'feed' } (CSFEED, which now hears this frame too) and { cs: 1, type: 'blobs' } (the sorts' blob pool);
     · { nb: 1, type: 'weaver', mode | reader, h, seed } docks Readfeed's Weaver (or its mini reader) over the foot of the field, seeded with
       the thought at hand; what it sets down (weaver:insert, through waAsk) goes to the page as { rf: 1, type: 'take', text, src };
     · { nb: 1, type: 'close' } and Readfeed's Back (a dialog in the page shuts first) leave the mode;
     · while the mode is up the feed's frame loops rest (wrStill).
   Off: NOETIC.ON false. */
(function () {
  'use strict';
  var NOETIC = { ON: true, ID: 'noetic-src', Z: 2147482900, DOCK: 0.55, BACK_MS: 400, LABEL: '◍ Bodies', TITLE: 'Noetic Bodies: write with living bodies of thought',
    T: { loading: 'Noetic Bodies is waking…', failed: 'Noetic Bodies did not open. Tap ◍ Bodies again.' } };
  if (!NOETIC.ON) return;
  var nb = { el: null, frame: null, load: null, open: false, ready: false, weave: '', backT: 0, backId: 0, backWait: null };
  function packed() { var h = document.getElementById(NOETIC.ID); return h ? h.textContent.replace(/^\n/, '').replace(/<\\/g, '<') : ''; }
  function post(m) { if (!nb.frame) return false; m.rf = 1; try { nb.frame.contentWindow.postMessage(m, '*'); return true; } catch (e) { return false; } }
  function buzz(n) { try { navigator.vibrate && navigator.vibrate(n); } catch (e) { /* no haptics */ } }
  function style() {
    if (document.getElementById('rf-noetic-css')) return; var s = document.createElement('style'); s.id = 'rf-noetic-css';
    s.textContent = '#noetic{position:fixed;inset:0;z-index:' + NOETIC.Z + ';background:#080a13}#noetic[hidden]{display:none}' +
      '#noetic iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#080a13}' +
      '#noetic .nb-load{position:absolute;left:24px;right:24px;top:44%;text-align:center;font:500 13px/1.5 system-ui,sans-serif;letter-spacing:.06em;color:#c5b7c9}#noetic .nb-load[hidden]{display:none}' +
      'body.noetic-open{overflow:hidden}' +
      /* the starting screen's button: a body of the module's own violet water */
      '#squares .sq-top .sq-noetic{flex:none;font-size:10px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;padding:6px 8px;margin-right:4px;white-space:nowrap;color:#fff1df;letter-spacing:.06em;' +
      'background:radial-gradient(ellipse at 38% 28%,#7a5a98,#2a2140 74%);border:1px solid #d5b4f68c !important;box-shadow:0 0 12px #a57fd855;border-radius:52% 48% 55% 45% / 58% 50% 50% 42% !important;animation:nbBreath 3.2s ease-in-out infinite}' +
      '#squares .sq-top .sq-noetic[hidden]{display:none}' +
      '#rf-home .bb-head .bb-noetic{flex:none;white-space:nowrap;background:radial-gradient(ellipse at 38% 28%,#7a5a98,#2a2140 74%) !important;color:#fff1df !important;border-color:#d5b4f68c !important;' +
      'border-radius:52% 48% 55% 45% / 58% 50% 50% 42% !important;padding:0 11px !important;margin-right:6px;box-shadow:0 0 10px #a57fd855;animation:nbBreath 3.2s ease-in-out infinite}' +
      '@keyframes nbBreath{0%,100%{transform:scale(1)}45%{transform:scale(1.05,.97)}70%{transform:scale(.98,1.03)}}' +
      '@media (prefers-reduced-motion:reduce){#squares .sq-top .sq-noetic,#rf-home .bb-head .bb-noetic{animation:none}}';
    document.head.appendChild(s);
  }
  function make() {
    if (nb.el) return true; var text = packed(); if (!text) return false; style();
    var el = nb.el = document.createElement('div'); el.id = 'noetic'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Noetic Bodies');
    var load = nb.load = document.createElement('div'); load.className = 'nb-load'; load.textContent = NOETIC.T.loading;
    var f = nb.frame = document.createElement('iframe'); f.title = 'Noetic Bodies'; f.setAttribute('allow', 'clipboard-read; clipboard-write; fullscreen');
    el.append(load, f); document.body.appendChild(el); f.srcdoc = text; return true;
  }
  function open() {
    if (!make()) return false;
    try { if (window.ReadfeedFinder && window.ReadfeedFinder.isOpen()) window.ReadfeedFinder.close(); } catch (e) { /* no finder */ }
    nb.open = true; window.__rfNoeticOpen = true; nb.el.hidden = false; document.body.classList.add('noetic-open'); buzz(12);
    try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) { /* nothing held */ }
    setTimeout(function () { try { nb.frame.focus(); } catch (e) { /* not yet */ } }, 60);
    if (nb.ready) post({ type: 'state' }); return true;
  }
  function close() {
    if (!nb.open) return false; weaveClose(); nb.open = false; window.__rfNoeticOpen = false; nb.el.hidden = true; document.body.classList.remove('noetic-open');
    try { nb.frame.blur(); } catch (e) { /* gone */ } return true;
  }
  /* the Weaver docked over the foot of the field */
  function weave(m) {
    var W = window.ReadfeedWeaver; if (!W || !nb.open) return;
    if (m.close) { weaveClose(); return; }
    var H = innerHeight, h = Math.round(m.h > 0 && m.h < H ? m.h : H * NOETIC.DOCK);
    if (W.isOpen()) W.close();
    var mini = typeof MINIREAD !== 'undefined' ? MINIREAD.HEIGHT : 0.62;
    W.open({ history: false, mode: m.mode || 'words', dock: m.reader ? Math.round(H * mini) : h, seed: m.seed ? { text: String(m.seed), ref: null } : null, reader: m.reader ? true : undefined });
    nb.weave = m.reader ? 'reader' : 'weave'; post({ type: 'weaver-open', reader: !!m.reader, h: W.docked() || H });
  }
  function weaveClose() { var W = window.ReadfeedWeaver, was = nb.weave; nb.weave = ''; if (was && W && W.isOpen()) { try { W.close(); } catch (e) { /* shut */ } } if (was) post({ type: 'weaver-closed' }); }
  addEventListener('weaver:close', function () { if (nb.weave) { nb.weave = ''; post({ type: 'weaver-closed' }); } });
  function srcOf(d) {
    var P = d && Array.isArray(d.parts) ? d.parts.filter(function (p) { return p && p.title; }) : [], r = (d && d.ref) || {};
    if (P.length) return P.map(function (p) { return [p.author, p.title].filter(Boolean).join(', '); }).filter(function (x, i, a) { return a.indexOf(x) === i; }).slice(0, 2).join(' · ');
    return [r.author, r.work].filter(Boolean).join(' · ');
  }
  /* waAsk hands over what the Weaver sets down while it is docked for this mode: true when taken */
  function take(d) {
    if (!nb.open || !nb.weave || !nb.ready) return false; var W = window.ReadfeedWeaver; if (!W || !W.isOpen()) return false;
    var text = typeof d === 'string' ? d : (d && (d.t || d.text || d.sentence || d.line)) || ''; text = String(text).replace(/\s+/g, ' ').trim(); if (!text) return false;
    post({ type: 'take', text: text, src: srcOf(d) }); buzz(10); return true;
  }
  /* Readfeed 250: Carry hands a unit to the mode from anywhere: the mode opens if it is shut, and the unit becomes a body with its source on a node */
  var gifts = [];
  function giveFlush() { if (!nb.open || !nb.ready) return; gifts.splice(0).forEach(function (g) { post({ type: 'take', text: g.text, src: g.src }); }); }
  function give(text, src) { text = String(text || '').replace(/\s+/g, ' ').trim(); if (!text) return false; gifts.push({ text: text, src: String(src || '') }); if (!nb.open && !open()) { gifts.pop(); return false; } giveFlush(); return true; }
  addEventListener('message', function (e) {
    if (!nb.frame || e.source !== nb.frame.contentWindow) return; var m = e.data; if (!m || m.nb !== 1) return;
    if (m.type === 'ready') { nb.ready = true; nb.load.hidden = true; giveFlush(); }
    else if (m.type === 'close') close();
    else if (m.type === 'weaver') weave(m);
    else if (m.type === 'page') { if (m.token) { var f0 = pageQ.get(m.token); if (f0) { pageQ.delete(m.token); f0(m.res || {}); } } else if (nb.weave && window.ReadfeedWeaver && window.ReadfeedWeaver.isOpen()) window.ReadfeedWeaver.send('page', { res: m.res || {}, push: 1 }); }
    else if (m.type === 'back') { if (m.id === nb.backId && nb.backWait) { var f = nb.backWait; nb.backWait = null; clearTimeout(nb.backT); f(!!m.done); } }
  });
  /* the Weaver's wells ask for the page around the cursor (ReadfeedWeaverPage): while it is docked here, this page answers */
  var pageQ = new Map(), pageN = 0;
  function hookPage() { var prev = window.ReadfeedWeaverPage; if (!prev || prev.__nb) return; var f = function (q) { if (!(nb.open && nb.weave && nb.ready)) return prev.apply(this, arguments);
      return new Promise(function (res) { var token = 'nbpg' + (++pageN); pageQ.set(token, res); setTimeout(function () { if (pageQ.has(token)) { pageQ.delete(token); res({ error: 'Noetic Bodies did not answer.' }); } }, 1500);
        if (!post({ type: 'page', q: q || {}, token: token })) { pageQ.delete(token); res({ error: 'Noetic Bodies is not up.' }); } }); }; f.__nb = true; window.ReadfeedWeaverPage = f; }
  /* Back: the docked Weaver, then a dialog in the page, then the mode */
  function back() {
    if (!nb.open) return false;
    if (nb.weave) { weaveClose(); return true; }
    if (!nb.ready) { close(); return true; }
    var id = ++nb.backId; nb.backWait = function (done) { if (!done) close(); };
    nb.backT = setTimeout(function () { if (nb.backWait) { nb.backWait = null; close(); } }, NOETIC.BACK_MS);
    if (!post({ type: 'back', id: id })) { nb.backWait = null; clearTimeout(nb.backT); close(); }
    return true;
  }
  function hookBack() { var prev = window.__scrollioBack; if (prev && prev.__nb) return; var f = function () { if (back()) return true; return prev ? prev.apply(this, arguments) : false; }; f.__nb = true; window.__scrollioBack = f; }
  addEventListener('keydown', function (e) { if (nb.open && e.key === 'Escape') { e.stopPropagation(); back(); } }, true);
  /* the starting screen's buttons */
  function tap(e) { e.preventDefault(); e.stopPropagation(); open(); }
  function buttons() {
    var top = document.querySelector('#squares .sq-top');
    if (top && !top.querySelector('.sq-noetic')) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'sq-noetic'; b.textContent = NOETIC.LABEL; b.setAttribute('aria-label', NOETIC.TITLE); b.title = NOETIC.TITLE;
      b.addEventListener('click', tap); var at = top.querySelector('.sq-find') || top.querySelector('.sq-sorts'); top.insertBefore(b, at || null);
    }
    var head = document.querySelector('#rf-home .bb-head');
    if (head && !head.querySelector('.bb-noetic')) {
      var h = document.createElement('button'); h.type = 'button'; h.className = 'bb-b bb-noetic'; h.textContent = NOETIC.LABEL; h.setAttribute('aria-label', NOETIC.TITLE); h.title = NOETIC.TITLE;
      h.addEventListener('click', tap); var g = head.querySelector('.bb-guess') || head.querySelector('.bb-find'); head.insertBefore(h, g || null);
    }
  }
  function boot() { style(); buttons(); hookBack(); hookPage(); setInterval(function () { buttons(); hookBack(); hookPage(); }, 800); }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', boot); else boot();
  window.ReadfeedNoetic = { open: open, close: close, isOpen: function () { return nb.open; }, isWin: function (w) { return !!(nb.frame && w && w === nb.frame.contentWindow); },
    take: take, give: give, ready: function () { return nb.ready; }, weaving: function () { return nb.weave; }, frame: function () { return nb.frame; }, NOETIC: NOETIC };
})();
