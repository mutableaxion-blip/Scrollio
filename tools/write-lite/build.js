#!/usr/bin/env node
// The light writing page (Readfeed 232): tools/write-lite/core.html with Leeriana's keys and its door to Readfeed, taken whole from the
// notebook's own blocks, put into index.html as the holder <script type="text/plain" id="write-lite-src"> (the same escaping as Leeriana's holder).
//
//   node tools/write-lite/build.js [index.html] [--out page.html]
//
// Run it again after a change to core.html or to any block in BLOCKS below, so the light page carries the notebook's newest keys.
'use strict';
const fs = require('fs'), path = require('path');
const B = require('../leeriana/blocks.js');

// The notebook's blocks the light page carries, in the notebook's own order.
const BLOCKS = [
  'lk-style',            // the keys' look
  'lk-lexicon',          // the suggestion line's English words (JSON)
  'lk-keys',             // Leeriana's keys: the suggestion line, the tool bar, the letters
  'lr-lkx288-css',       // the keys as the notebook wears them now
  'lr-lkx288',
  'lr-weave404',         // 🧶 Wonder Weaver Keys, with the Weaver's four modes on its bar
  'lr-weaver443',        // the Weaver's own switch on the 🧶 bar (⚒ ⛓ ❝): inside Readfeed it asks for Readfeed's Weaver (its 1.5 MB copy, lr-weaver443-src, is left out)
  'lr-v472',             // the one split chip for Quick tools and the Wayfinder
  'lr-readfeed-bridge',  // the door to Readfeed: quotes, the docked Weaver, 📖 the mini reader, the tool bar you arrange
];
const OPEN = '<script type="text/plain" id="write-lite-src">', CLOSE = '</script>';
const NOTE = '<!-- ===== The light writing page (Readfeed 232): the text of this holder is the page. Readfeed opens it from here (WRITE.LITE);'
  + ' tools/write-lite/build.js makes it. ===== -->';
const esc = page => page.replace(/<(?=\\|\/script|!--)/gi, '<\\');

const args = process.argv.slice(2), outAt = args.indexOf('--out'), out = outAt >= 0 ? args.splice(outAt, 2)[1] : null;
const INDEX = path.resolve(args[0] || path.join(__dirname, '..', '..', 'index.html'));
let file = fs.readFileSync(INDEX, 'utf8');
const page = B.unwrap(file); if (!page) throw new Error('no Leeriana holder in ' + INDEX);
const blocks = B.read(page);
const parts = BLOCKS.map(id => {
  const hits = blocks.filter(b => b.id === id); if (hits.length !== 1) throw new Error(id + ': ' + hits.length + ' blocks');
  const b = hits[0], tag = b.tag; let text = B.source(b);
  if (new RegExp('</' + tag, 'i').test(text)) throw new Error(id + ' closes its own tag');
  const type = b.attrs && b.attrs.type ? ' type="' + b.attrs.type + '"' : '';
  // a script is held as text and run by core.html's loader (wlRun), so the plain page (no keys) can leave it unrun
  // Readfeed 234: the light page keeps its keys' settings apart from the whole notebook's (a setting left by the notebook, such as the phone's keyboard
  // sent away or the keys folded, must not leave the light page with no keyboard at all): its own names in localStorage.
  text = text.split("'leeriana_keys_v1'").join("'write_lite_keys_v1'").split("'leeriana.keys-x.v1'").join("'write-lite.keys-x.v1'").split("'leeriana.toolbar.v1'").join("'write-lite.toolbar.v1'").split("'leeriana_weave_v1'").join("'write_lite_weave_v1'");
  if (tag === 'script' && !type) return '<script type="text/plain" data-wl-run id="' + id + '">' + text + '</script>';
  return '<' + tag + ' id="' + id + '"' + type + '>' + text + '</' + tag + '>';
});
const core = fs.readFileSync(path.join(__dirname, 'core.html'), 'utf8');
if (!core.includes('<!--WL-BLOCKS-->')) throw new Error('core.html has no <!--WL-BLOCKS-->');
const lite = core.replace('<!--WL-BLOCKS-->', () => '<!-- ═══ from the notebook: ' + BLOCKS.join(', ') + ' ═══ -->\n' + parts.join('\n') + '\n<script id="wl-run">wlRun();</script>');
if (/[\r\0]/.test(lite)) throw new Error('the page has a carriage return or a NUL');
if (out) fs.writeFileSync(out, lite);

const text = esc(lite);
if (/<\/script|<!--/i.test(text)) throw new Error('the page does not survive the holder');
const at = file.indexOf(OPEN);
if (at >= 0) { const from = at + OPEN.length, to = file.indexOf(CLOSE, from); file = file.slice(0, from) + '\n' + text + file.slice(to); }
else { const lr = file.indexOf('<!-- ===== Leeriana, the writing page, whole'); if (lr < 0) throw new Error('no Leeriana holder note to set the light page before');
  file = file.slice(0, lr) + NOTE + '\n' + OPEN + '\n' + text + CLOSE + '\n' + file.slice(lr); }
fs.writeFileSync(INDEX, file);
console.log('light writing page: ' + lite.length + ' characters (' + BLOCKS.length + ' blocks from the notebook) → ' + INDEX + (out ? ' and ' + out : ''));
