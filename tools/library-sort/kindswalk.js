/* tools/library-sort/kindswalk.js — Readfeed 228: the one walker of a book's pieces.
   Jordan, 2026-12-08: "only the sorts with their units become the sorts on the main menu ... the whole corpus is accessible and navigable".
   Every count the sorts home shows, and every list it opens, is the same walk over the same pieces with the same rules, so the walk is
   written once, here, and loaded by every reader of it:
     · tools/library-sort/kinds.js (the kinds layer, and its CHIEF stage: library-chief.units.gzt);
     · the later build stages (library-chapters, library-deep, library-tasks);
     · the page's sorts worker (an inline copy in <script id="rf-sortwork" type="text/plain">, which must hash the same as this file).
   Each layer built with it carries this file's sha (the first 8 hex of its sha-256) in its head as `walker`.

   What it holds:
     parseUnits(raw)          one book's <key>.units.gzt text (gunzipped) into flat arrays, as the page's unParse does, with SP, the
                              paragraph of each sentence (fmt "s:dstart,len,act+1,conf,form,para|clauses …|phrases …", base 36)
     tester(prog)             a kind's compiled rule (WeaverSortsRules' program) as a test of one piece's text, already trimmed
     clean(t)                 a piece's text as the rules read it: white space collapsed to one space, trimmed
     chiefOf(ord, mark, out)  the claim: the piece goes to the first kind of its family's chiefly order that it passed, then to the first
                              child of that kind that it passed, in the Weaver's own order of the children. out[0] = the kind, out[1] =
                              the child, or REST (-1) when the kind has children and none took it, or NONE (-2) when the kind has none
     facetOf(U, unit, j, f, T) one piece facet of one piece: act, gem, para, grade, len (Part 2's piece facets)
     posOf(U, T, parts)       the places of a book's sentences: its part, and the first and last body sentence of each part and the book
                              (Part 4's task positions; the parts come from library-chapters, and a book cut in tenths passes none)
   Plain JavaScript with no require, so a worker can run it as it is: module.exports under Node, self.KindsWalk in a worker or a page. */
(function (root) {
  'use strict';
  var REST = -1, NONE = -2;

  function parseUnits(raw) {                                 // Readfeed's unParse: one book's sort, into flat arrays (SP: Readfeed 228)
    var nl = raw.indexOf('\n'); if (nl < 0) return null;
    var lines = raw.slice(nl + 1).split('\n'), n = lines.length;
    var S0 = new Int32Array(n), SL = new Int32Array(n), SA = new Int16Array(n), SC = new Int8Array(n), SF = new Uint8Array(n), SP = new Int32Array(n), C = [], P = [];
    var pos = 0;
    for (var i = 0; i < n; i++) {
      var ln = lines[i], b1 = ln.indexOf('|'), b2 = ln.indexOf('|', b1 + 1), f = ln.slice(0, b1).split(',');
      pos += parseInt(f[0], 36); S0[i] = pos; SL[i] = parseInt(f[1], 36); SA[i] = parseInt(f[2], 36) - 1; SC[i] = +f[3]; SF[i] = f[4].charCodeAt(0); SP[i] = parseInt(f[5], 36);
      var cs = ln.slice(b1 + 1, b2); if (cs) { var cl = cs.split(';'); for (var a = 0; a < cl.length; a++) { var g = cl[a].split('.'); C.push(i, pos + parseInt(g[0], 36), parseInt(g[1], 36), g[2].charCodeAt(0), parseInt(g[3], 36) - 1, +g[4]); } }
      var ps = ln.slice(b2 + 1); if (ps) { var pl = ps.split(';'); for (var b = 0; b < pl.length; b++) { var h = pl[b].split('.'); P.push(i, pos + parseInt(h[0], 36), parseInt(h[1], 36), h[2].charCodeAt(0)); } }
    }
    return { n: n, S0: S0, SL: SL, SA: SA, SC: SC, SF: SF, SP: SP, C: Int32Array.from(C), P: Int32Array.from(P) };
  }

  function tester(prog) {                                    // WeaverSortsRules.tester, without its own trimming (the piece comes trimmed)
    var G = prog.map(function (g) { return g.map(function (t) { return t[0] === '@' ? [tester(t[1]), !!t[2], 1] : [new RegExp(t[0], t[1]), !!t[2], 0]; }); });
    return function (s) {
      for (var i = 0; i < G.length; i++) { var ok = true;
        for (var j = 0; j < G[i].length && ok; j++) { var t = G[i][j]; if ((t[2] ? t[0](s) : t[0].test(s)) === t[1]) ok = false; }
        if (ok) return true; }
      return false;
    };
  }

  function clean(t) { return t.replace(/\s+/g, ' ').trim(); }

  /* ord: the family's chiefly order as [[kind, [its ruled children in the Weaver's order], has it any children at all], …]; mark[x] is 1 for
     every kind the piece passed. A kind whose children have no rule (PH.J.4) keeps all of its chief as its rest: the layer's convention. */
  function chiefOf(ord, mark, out) {
    if (!ord) return false;
    for (var i = 0; i < ord.length; i++) { var e = ord[i], ix = e[0]; if (!mark[ix]) continue;
      out[0] = ix; out[1] = e[2] ? REST : NONE; var kids = e[1];
      for (var j = 0; j < kids.length; j++) if (mark[kids[j]]) { out[1] = kids[j]; break; }
      return true; }
    return false;
  }

  var GRADE = [4, 9, 15, 23, 36];                            // §3.1 Length: under 4 · 4–8 · 9–14 · 15–22 · 23–35 · 36+ words → 0 … 5
  function words(t) { var n = 0, inw = false; for (var i = 0; i < t.length; i++) { var c = t.charCodeAt(i), w = c > 32 && c !== 160; if (w && !inw) n++; inw = w; } return n; }
  function gradeOf(nw) { var g = 0; while (g < GRADE.length && nw >= GRADE[g]) g++; return g; }
  /* one piece facet of one piece. unit 's': j is the sentence; 'c': j is the clause's place in U.C (a multiple of 6); 'p': its place in U.P
     (a multiple of 4). A phrase has no act or gem of its own and takes its sentence's; para is the sentence's place in its paragraph. */
  function facetOf(U, unit, j, f, T) {
    var si = unit === 's' ? j : unit === 'c' ? U.C[j] : U.P[j];
    if (f === 'act') return unit === 'c' ? U.C[j + 4] : U.SA[si];
    if (f === 'gem') return unit === 'c' ? U.C[j + 5] : U.SC[si];
    if (f === 'para') { var p = U.SP[si], first = si === 0 || U.SP[si - 1] !== p, last = si === U.n - 1 || U.SP[si + 1] !== p;
      return first && last ? 'alone' : first ? 'first' : last ? 'last' : 'middle'; }
    var a = unit === 's' ? U.S0[j] : unit === 'c' ? U.C[j + 1] : U.P[j + 1], l = unit === 's' ? U.SL[j] : unit === 'c' ? U.C[j + 2] : U.P[j + 2];
    if (f === 'len') return l;
    if (f === 'grade') return T ? gradeOf(words(T.slice(a, a + l))) : -1;
    return null;
  }

  /* the places of a book's sentences. parts: the sentence where each part begins (library-chapters), or null for a book cut in tenths, which
     has no parts here. A body sentence is a statement, question, command or exclamation (form d q i e) of four words or more, not all in
     capitals. flag bits: 1 the first body sentence of its part, 2 the last, 4 the book's first, 8 among its first three, 16 among its last three
     (the book's from the first part's start: the front matter before it is skipped). */
  var POS = { CHAP_FIRST: 1, CHAP_LAST: 2, BOOK_FIRST1: 4, BOOK_FIRST3: 8, BOOK_LAST3: 16 };
  function bodyOf(U, T, i) {
    var f = U.SF[i]; if (f !== 100 && f !== 113 && f !== 105 && f !== 101) return false;   // d q i e
    var t = T.slice(U.S0[i], U.S0[i] + U.SL[i]); if (words(t) < 4) return false;
    return !(/[A-Za-z]/.test(t) && t === t.toUpperCase());
  }
  function posOf(U, T, parts) {
    var n = U.n, part = new Int32Array(n), flag = new Uint8Array(n), body = new Uint8Array(n), i, k;
    for (i = 0; i < n; i++) body[i] = bodyOf(U, T, i) ? 1 : 0;
    var P = parts && parts.length ? parts : null;
    if (P) { k = 0; for (i = 0; i < n; i++) { while (k + 1 < P.length && P[k + 1] <= i) k++; part[i] = i < P[0] ? -1 : k; }
      for (k = 0; k < P.length; k++) { var a = P[k], b = k + 1 < P.length ? P[k + 1] : n;
        for (i = a; i < b; i++) if (body[i]) { flag[i] |= POS.CHAP_FIRST; break; }
        for (i = b - 1; i >= a; i--) if (body[i]) { flag[i] |= POS.CHAP_LAST; break; } } }
    else for (i = 0; i < n; i++) part[i] = -1;
    var from = P ? P[0] : 0, got = 0;
    for (i = from; i < n && got < 3; i++) if (body[i]) { flag[i] |= (got === 0 ? POS.BOOK_FIRST1 : 0) | POS.BOOK_FIRST3; got++; }
    got = 0; for (i = n - 1; i >= from && got < 3; i--) if (body[i]) { flag[i] |= POS.BOOK_LAST3; got++; }
    return { part: part, flag: flag };
  }

  var KindsWalk = { REST: REST, NONE: NONE, POS: POS, GRADE: GRADE, parseUnits: parseUnits, tester: tester, clean: clean, chiefOf: chiefOf,
    words: words, gradeOf: gradeOf, facetOf: facetOf, posOf: posOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = KindsWalk; else root.KindsWalk = KindsWalk;
})(typeof self !== 'undefined' ? self : this);
