#!/usr/bin/env node
/* tools/library-sort/bookmeta.js — Readfeed 228: the books' own particulars, as the page itself resolves them, for kinds.js's CHIEF stage.
   The sorts home's book facets (kind of work, era, author, series, tradition) are resolved once, at build time, into library-chief's head
   (SPEC §2.7). What a book is lives in the page, spread over the shelf (BOOKSHELF.EXTRA, MOREBOOKS, the textbooks, the speeches, the
   policies), the genres (UNITS.GENRE) and the shelves (UNITS.SHELVES), and is put together when the page runs. So the page is asked, not
   copied: index.html is loaded headless (the pool-test server: the page and the assets folder under one origin), and its own unMeta,
   UNITS.GENRE.OF / unGenre and unShelves answer for every book of library-catalog. The answer is written as JSON, and kinds.js reads it.

   Usage:  NODE_PATH=/opt/node22/lib/node_modules node tools/library-sort/bookmeta.js [out: tools/library-sort/bookmeta.json]
   Its JSON: { made, books: { key: {title, author, year, kind, genre} }, genres: [the page's genre order], series: [[id, label, [keys]]],
   trads: [[id, label, [keys]]] }, the keys in library-catalog's order. */
'use strict';
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..', '..'), ASSETS = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets'), ORIGIN = 'https://scrollio.test';
const OUT = process.argv[2] || path.join(__dirname, 'bookmeta.json');
const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.gz': 'application/gzip', '.gzt': 'application/gzip', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp' };
function serve(url) { const p = decodeURIComponent(new URL(url).pathname), file = p === '/index.html' ? path.join(ROOT, 'index.html') : path.join(ASSETS, p); let body = null, type = TYPES[path.extname(p)] || 'application/octet-stream';
  if (fs.existsSync(file) && fs.statSync(file).isFile()) body = fs.readFileSync(file); else if (p.endsWith('.gz') && fs.existsSync(file + 't')) body = fs.readFileSync(file + 't');
  else if (p.endsWith('.meta.json') && fs.existsSync(file.replace(/\.meta\.json$/, '.meta.gzt'))) { body = zlib.gunzipSync(fs.readFileSync(file.replace(/\.meta\.json$/, '.meta.gzt'))); type = 'application/json'; }
  return body === null ? { status: 404, body: 'not here' } : { status: 200, contentType: type, body }; }
(async () => {
  const t0 = Date.now(), b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 900, height: 1200 } }), pg = await ctx.newPage();
  await pg.route(ORIGIN + '/**', r => r.fulfill(serve(r.request().url())));
  await pg.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 180000 });
  await pg.waitForFunction(() => window.__lexicon && window.__lexicon.unCatOut && window.__lexicon.unMeta && window.__lexicon.UNITS, null, { timeout: 90000 });
  const meta = await pg.evaluate(async () => { const L = window.__lexicon, U = L.UNITS, co = await L.unCatOut(); if (co.error) return { error: co.error };
    const cat = L.un.cat, books = {}, genreOf = k => { const o = U.OWN && U.OWN[k]; return (U.GENRE.ON && U.GENRE.OF[k]) || (o && o.kind) || ''; };   // unGenre, as the page writes it
    Object.keys(cat.books).forEach(k => { const m = L.unMeta(k); books[k] = { title: m.title, author: m.author, year: m.year, kind: m.kind, genre: genreOf(k) }; });
    return { books, genres: (U.GENRE.ORDER || []).slice(), series: co.series.map(s => [s.id, s.name, s.keys]), trads: co.traditions.map(s => [s.id, s.name, s.keys]) }; });
  await b.close();
  if (meta.error) { console.error('the page could not read the catalog: ' + meta.error); process.exit(1); }
  meta.made = new Date().toISOString().slice(0, 10);
  const out = { made: meta.made, books: meta.books, genres: meta.genres, series: meta.series, trads: meta.trads };
  fs.writeFileSync(OUT, JSON.stringify(out, null, 0) + '\n');
  const keys = Object.keys(out.books);
  console.log('written ' + OUT + ': ' + keys.length + ' books · ' + keys.filter(k => out.books[k].kind).length + ' with a shelf kind · ' + keys.filter(k => out.books[k].genre).length + ' with a genre · ' +
    keys.filter(k => out.books[k].year).length + ' with a year · ' + out.series.length + ' series · ' + out.trads.length + ' traditions · ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
})().catch(e => { console.error(e); process.exit(1); });
