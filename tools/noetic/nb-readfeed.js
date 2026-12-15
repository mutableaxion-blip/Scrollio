/* Noetic Bodies × Readfeed · the door (Readfeed 246). This page runs inside Readfeed as its own writing mode (Readfeed's ◍ Bodies on the
   starting screen). It speaks to Readfeed with { nb: 1, type } and hears { rf: 1, type } back; Leeriana's keys keep their own door
   ({ cs: 1, type: 'units' | 'kinds' | 'blobs' | 'feed' … }), which Readfeed answers from the library just as it does for the writing page.
     ‹ Readfeed   (the rail's first button) closes the mode; Readfeed's Back does the same, after a dialog here
     🧶 Weaver    Readfeed's Weaver docked over the lower part of the field, seeded with the thought at hand, to tag and weave it
     📖 Lines     Readfeed's mini reader docked the same way: lines from the books
   What the Weaver or the mini reader sets down comes here: typed at the cursor while a thought, an inscription or a node is being written,
   otherwise it becomes a new body, its book named in a node on it. Every amount is in NB. */
(function () {
  'use strict';
  var NB = { DOCK: 0.55, SEED_MAX: 600, NODE_MAX: 60,
    T: { back: '‹ Readfeed', backLab: 'Back to Readfeed', weave: '🧶 Weaver', weaveLab: 'Readfeed’s Weaver: tag and weave the thought at hand', lines: '📖 Lines',
         linesLab: 'Lines from Readfeed’s books', alone: 'Open from Readfeed to reach the Weaver and the books', newBody: 'A new body from ', typed: 'Set down at the cursor', full: 'The field is full: make room first' } };
  var framed = window.parent && window.parent !== window, $ = function (id) { return document.getElementById(id); }, weaving = '';
  function up(m) { if (!framed) return false; m.nb = 1; try { window.parent.postMessage(m, '*'); return true; } catch (e) { return false; } }
  function LW() { return window.livingWaters || null; }
  function toast(msg) { var t = $('lk-toast'); if (!t) { t = document.createElement('div'); t.id = 'lk-toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    var r = $('waterRail'), b = r ? r.getBoundingClientRect() : null, dock = r && r.dataset.dock === 'bottom';
    t.textContent = msg; t.style.bottom = ''; t.style.top = (b ? (dock ? b.top - 46 : b.bottom + 10) : 90) + 'px'; t.classList.add('on');
    clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('on'); }, 1800); }
  function writing() { var a = document.activeElement; if (a && a.classList && a.classList.contains('lkh-ed')) return a; var n = $('note-content'); return n && n.closest('dialog[open]') ? n : null; }
  function atHand() {                                        /* the text the Weaver is seeded with: the thought being written, else the selected body's */
    var w = writing(); if (w && window.LeerianaKeysBridge) { var t = window.LeerianaKeysBridge.textOf(w); if (t.trim()) return t; }
    var L = LW(), s = L && L.state; if (!s) return ''; var b = s.blobs[s.selectedIndex] || null; return b ? String(b.text || '') : '';
  }
  var caret = { el: null, r: null };                         /* the cursor in the thought being written, kept while the Weaver has the focus */
  document.addEventListener('selectionchange', function () { var sel = getSelection(); if (!sel || !sel.rangeCount) return; var n = sel.anchorNode, el = n && (n.nodeType === 1 ? n : n.parentElement), ed = el && el.closest ? el.closest('.lkh-ed') : null;
    if (ed) { caret.el = ed; caret.r = sel.getRangeAt(0).cloneRange(); } });
  function dockH() { return Math.round(innerHeight * NB.DOCK); }
  /* what Readfeed sets down: at the cursor while writing, else a new body */
  function take(text, src) {
    text = String(text || '').trim(); if (!text) return;
    var w = writing();
    if (w) { try { w.focus({ preventScroll: true }); } catch (e) { w.focus(); }
      try { var sel = getSelection(), r = caret.el === w && caret.r && w.contains(caret.r.startContainer) ? caret.r : null;   /* back where the cursor was before the Weaver took the focus, else at the end */
        if (!r) { r = document.createRange(); r.selectNodeContents(w); r.collapse(false); } sel.removeAllRanges(); sel.addRange(r); } catch (e) { /* no selection */ }
      var before = (window.LeerianaKeysBridge ? window.LeerianaKeysBridge.textOf(w) : w.textContent || ''), sp = before && !/\s$/.test(before) ? ' ' : '';
      document.execCommand('insertText', false, sp + text); toast(NB.T.typed); return; }
    var L = LW(); if (!L) return; var n0 = L.state.blobs.length; L.addBlob(); var s = L.state;
    if (s.blobs.length === n0) { toast(NB.T.full); return; }
    var i = s.blobs.length - 1, id = s.blobs[i].id; L.setText(i, text);
    if (src) { try { L.addNode(id, String(src).slice(0, NB.NODE_MAX)); } catch (e) { /* no room for a node */ } }
    toast(NB.T.newBody + (src || 'Readfeed'));
  }
  /* the Weaver's wells read the piece of writing the cursor is in (as the writing page answers them): { text, a: the cursor in it, at: 0, len } */
  function page(q) {
    var w = writing(), B = window.LeerianaKeysBridge;
    if (w && B) { var t = B.textOf(w), a = t.length;
      if (q && q.caret != null) { a = Math.max(0, Math.min(t.length, +q.caret)); try { var r = document.createRange(), n = w.firstChild; if (n && n.nodeType === 3) r.setStart(n, Math.min(a, n.length)); else r.selectNodeContents(w); r.collapse(!(n && n.nodeType === 3) ? false : true); var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); caret.el = w; caret.r = r.cloneRange(); } catch (e) { /* plain end */ } }
      else if (caret.el === w && caret.r) { try { var pr = document.createRange(); pr.selectNodeContents(w); pr.setEnd(caret.r.startContainer, caret.r.startOffset); a = pr.toString().length; } catch (e) { /* at the end */ } }
      return { text: t, a: a, at: 0, len: t.length }; }
    var t2 = atHand(); return { text: t2, a: t2.length, at: 0, len: t2.length };
  }
  var pushT = 0, pushKey = '';
  function pushSoon() { if (!weaving) return; clearTimeout(pushT); pushT = setTimeout(function () { var p = page({}), k = p.a + ':' + p.text; if (k === pushKey) return; pushKey = k; up({ type: 'page', res: p }); }, 150); }
  document.addEventListener('selectionchange', pushSoon); document.addEventListener('input', pushSoon, true);
  function rail() {
    var bar = $('railScroll'); if (!bar || $('nbBack')) return;
    function btn(id, label, title, cls, fn) { var b = document.createElement('button'); b.id = id; b.type = 'button'; b.className = 'demo nb-rf' + (cls ? ' ' + cls : ''); b.textContent = label; b.title = title; b.setAttribute('aria-label', title); b.addEventListener('click', fn); return b; }
    var back = btn('nbBack', NB.T.back, NB.T.backLab, 'nb-back', function () { if (!up({ type: 'close' })) history.back(); });
    var weave = btn('nbWeave', NB.T.weave, NB.T.weaveLab, '', function () { if (!framed) { toast(NB.T.alone); return; } var on = weaving === 'weave'; up(on ? { type: 'weaver', close: 1 } : { type: 'weaver', mode: 'words', h: dockH(), seed: atHand().slice(0, NB.SEED_MAX) }); });
    var lines = btn('nbLines', NB.T.lines, NB.T.linesLab, '', function () { if (!framed) { toast(NB.T.alone); return; } var on = weaving === 'reader'; up(on ? { type: 'weaver', close: 1 } : { type: 'weaver', reader: 1, h: dockH() }); });
    bar.insertBefore(back, bar.firstChild);
    var after = $('lkhUnit') || $('edit'); if (after && after.parentNode === bar) { after.after(weave); weave.after(lines); } else bar.append(weave, lines);
    var st = document.createElement('style'); st.textContent = '#waterRail button.nb-back{background:linear-gradient(145deg,#3b2a4c,#1f1829);border-color:#e0c08a8c;color:#ffe7b8;font-weight:650}' +
      '#waterRail button.nb-rf[aria-pressed="true"]{background:linear-gradient(145deg,#8a5a2e,#3e2a16);border-color:#f3d27ac2;color:#fff1dc}';
    document.head.appendChild(st);
  }
  function sync() { var w = $('nbWeave'), l = $('nbLines'); if (w) w.setAttribute('aria-pressed', String(weaving === 'weave')); if (l) l.setAttribute('aria-pressed', String(weaving === 'reader')); }
  addEventListener('message', function (e) {
    var m = e.data; if (!m || m.rf !== 1 || (framed && e.source !== window.parent)) return;
    if (m.type === 'take') take(m.text, m.src);
    else if (m.type === 'weaver-open') { weaving = m.reader ? 'reader' : 'weave'; pushKey = ''; sync(); pushSoon(); }
    else if (m.type === 'weaver-closed') { weaving = ''; sync(); }
    else if (m.type === 'back') {                            /* Readfeed's Back: a dialog here shuts first */
      var d = document.querySelectorAll('dialog[open]'); if (d.length) { d[d.length - 1].close(); up({ type: 'back', done: 1, id: m.id }); return; }
      up({ type: 'back', done: 0, id: m.id }); }
    else if (m.type === 'state') up({ type: 'state', bodies: (LW() && LW().state.blobs.length) || 0 });
    else if (m.type === 'page') up({ type: 'page', token: m.token, res: page(m.q || {}) });
  });
  function boot() { rail(); up({ type: 'ready' }); }
  if (document.readyState === 'complete') setTimeout(boot, 0); else addEventListener('load', function () { setTimeout(boot, 0); });
  window.NoeticReadfeed = { take: take, atHand: atHand, framed: framed };
})();
