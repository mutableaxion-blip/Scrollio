#!/usr/bin/env node
// Noetic Bodies as a writing mode (Readfeed 246). Puts the module page into index.html as the holder
// <script type="text/plain" id="noetic-src"> (the same escaping as Leeriana's holder: a backslash after each "<" that stood before a backslash,
// "/script" or "!--"), with the door to Readfeed (nb-readfeed.js) set in just before the page's </body>, and Readfeed's side of the mode
// (rf-noetic.js) as <script id="rf-noetic"> after it. Both go just before index.html's own last </body>; run again and they are replaced.
//
//   node tools/noetic/build.js <Readfeed_Noetic_Bodies_*.html> [index.html] [--out page.html]
//   node tools/noetic/build.js --keep [index.html]       (the page already in index.html, with this folder's newest door and side)
'use strict';
const fs = require('fs'), path = require('path');
const args = process.argv.slice(2), take = f => { const i = args.indexOf(f); return i >= 0 ? args.splice(i, f === '--keep' ? 1 : 2)[f === '--keep' ? 0 : 1] : null; };
const out = take('--out'), keep = !!take('--keep');
const SRC = keep ? null : args.shift(), INDEX = path.resolve(args[0] || path.join(__dirname, '..', '..', 'index.html'));
if (!keep && !SRC) { console.error('usage: build.js <module.html> [index.html] [--out page.html] | --keep [index.html]'); process.exit(1); }

const OPEN = '<script type="text/plain" id="noetic-src">', CLOSE = '</script>';
const NOTE = '<!-- ===== Noetic Bodies (Readfeed 246): the text of this holder is the module page, run in its own frame by ◍ Bodies (rf-noetic). tools/noetic/build.js makes it. ===== -->';
const SIDE_OPEN = '<script id="rf-noetic">', DOOR_ID = 'nb-readfeed';
const esc = page => page.replace(/<(?=\\|\/script|!--)/gi, '<\\'), unesc = t => t.replace(/^\n/, '').replace(/<\\/g, '<');

let file = fs.readFileSync(INDEX, 'utf8');
// the old holder and side, if any, come out first
let page = null;
{ const a = file.indexOf(NOTE); const h = file.indexOf(OPEN);
  if (h >= 0) { const e = file.indexOf(CLOSE, h + OPEN.length); page = unesc(file.slice(h + OPEN.length, e)); const from = a >= 0 && a < h ? a : h; file = file.slice(0, from) + file.slice(e + CLOSE.length).replace(/^\n/, ''); }
  const s = file.indexOf(SIDE_OPEN); if (s >= 0) { const e = file.indexOf(CLOSE, s); file = file.slice(0, s) + file.slice(e + CLOSE.length).replace(/^\n/, ''); } }
if (!keep) page = fs.readFileSync(path.resolve(SRC), 'utf8');
if (!page) throw new Error('no Noetic Bodies page (give the module file, or --keep with one already in ' + INDEX + ')');
// the door: the newest one replaces any already in the page
const door = fs.readFileSync(path.join(__dirname, 'nb-readfeed.js'), 'utf8');
page = page.replace(new RegExp('<script id="' + DOOR_ID + '">[\\s\\S]*?</script>\\n?'), '');
const endBody = page.lastIndexOf('</body>'); if (endBody < 0) throw new Error('the module page has no </body>');
if (/<\/script/i.test(door)) throw new Error('nb-readfeed.js closes its own tag');
page = page.slice(0, endBody) + '<script id="' + DOOR_ID + '">' + door + '</script>\n' + page.slice(endBody);
if (/\0/.test(page)) throw new Error('the page has a NUL');
if (out) fs.writeFileSync(out, page);
const side = fs.readFileSync(path.join(__dirname, 'rf-noetic.js'), 'utf8'); if (/<\/script|<!--/i.test(side)) throw new Error('rf-noetic.js closes its own tag');
const text = esc(page); if (/<\/script|<!--/i.test(text)) throw new Error('the page does not survive the holder');
const at = file.lastIndexOf('</body>'); if (at < 0) throw new Error('index.html has no </body>');
file = file.slice(0, at) + NOTE + '\n' + OPEN + '\n' + text + CLOSE + '\n' + SIDE_OPEN + side + CLOSE + '\n' + file.slice(at);
fs.writeFileSync(INDEX, file);
console.log('Noetic Bodies: ' + page.length + ' characters → ' + INDEX + (out ? ' and ' + out : ''));
