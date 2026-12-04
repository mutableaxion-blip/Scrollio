#!/usr/bin/env node
// Leeriana's blocks: the writing page is one page of several hundred <script> and <style> blocks. It lives inside
// Readfeed's index.html, whole, as the text of one holder near the end of that file (see "The holder" below), and
// Readfeed opens it from there. Give this tool index.html and it works on the page inside; give it a page that
// stands alone and it works on that. Most of them are packed: brotli, then base85, inside a one-line script that
// unpacks itself in place when the page loads (__lrpk), or on first use (__lrpl). This tool reads and writes them.
//
//   node blocks.js list   <page>                 every block: number, line, kind, tag, id, sizes
//   node blocks.js get    <page> <id>            the source of one block, to stdout
//   node blocks.js put    <page> <id> <file>     the block's source replaced by the file (the page is rewritten)
//   node blocks.js all    <page> <dir>           every block as a file in <dir>, with index.tsv
//   node blocks.js map    <page> [BLOCKS.md]     the block map as a Markdown table
//   node blocks.js rename <page> <names.json>    ids given to unnamed blocks: [{ "starts": "<first characters>", "id": "<new id>" }, …]
//   node blocks.js unwrap <index.html> <out.html>   the page inside index.html written out as a file that stands alone
//   node blocks.js wrap   <index.html> <page.html>  a page that stands alone put inside index.html (the holder is made if it is missing)
//
// A block is addressed by its id. Blocks without one are listed as anon<n> (packed) or line<n> (plain) and
// cannot be written until they are given an id.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');

const ALPHABET = '!#$%()*+,-./0123456789:;=?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_`abcdefghijklmnopqrstuvwxyz{';
const VALUE = {}; for (let i = 0; i < 85; i++) VALUE[ALPHABET[i]] = i;

function base85Decode(s) {
  const full = Math.floor(s.length / 5), rest = s.length - full * 5, out = new Uint8Array(full * 4 + (rest ? rest - 1 : 0));
  let o = 0, i = 0;
  for (; i < full * 5; i += 5) {
    const v = ((((VALUE[s[i]] * 85 + VALUE[s[i + 1]]) * 85 + VALUE[s[i + 2]]) * 85 + VALUE[s[i + 3]]) * 85 + VALUE[s[i + 4]]) >>> 0;
    out[o++] = v >>> 24; out[o++] = (v >>> 16) & 255; out[o++] = (v >>> 8) & 255; out[o++] = v & 255;
  }
  if (rest) {
    let v = 0; for (let k = 0; k < 5; k++) v = v * 85 + (k < rest ? VALUE[s[i + k]] : 84);
    v = v >>> 0; const b = [v >>> 24, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
    for (let k = 0; k < rest - 1; k++) out[o++] = b[k];
  }
  return out;
}

function base85Encode(buf) {
  const five = v => { let s = ''; for (let k = 0; k < 5; k++) { s = ALPHABET[v % 85] + s; v = Math.floor(v / 85); } return s; };
  let out = '', i = 0;
  for (; i + 4 <= buf.length; i += 4) out += five(((buf[i] << 24) >>> 0) + (buf[i + 1] << 16) + (buf[i + 2] << 8) + buf[i + 3]);
  const rest = buf.length - i;
  if (rest) { const b = [0, 0, 0, 0]; for (let k = 0; k < rest; k++) b[k] = buf[i + k]; out += five(((b[0] << 24) >>> 0) + (b[1] << 16) + (b[2] << 8) + b[3]).slice(0, rest + 1); }
  return out;
}

const pack = text => base85Encode(zlib.brotliCompressSync(Buffer.from(text, 'utf8'), { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_LGWIN]: 24 } }));
const unpack = payload => zlib.brotliDecompressSync(Buffer.from(base85Decode(payload))).toString('utf8');

// The holder: <script type="text/plain" id="leeriana-src"> … </script>, before </body> of index.html. Its text is the page,
// byte for byte, after one newline, with a backslash set after every "<" that stands before a backslash, "/script" or "!--":
// those are the only things that could end the holder early or change how the browser reads it. To read the page back,
// drop the first newline and turn every "<\" into "<". Readfeed does the same when the Write button opens the page.
const HOLD_OPEN = '<script type="text/plain" id="leeriana-src">', HOLD_CLOSE = '</script>';
const HOLD_NOTE = '<!-- ===== Leeriana, the writing page, whole: the text of this holder is the page. Readfeed opens it from here (WRITE.PACKED);'
  + ' tools/leeriana/blocks.js reads and writes it. ===== -->';
const holdEscape = page => page.replace(/<(?=\\|\/script|!--)/gi, '<\\');
const holdUnescape = text => text.replace(/<\\/g, '<');
function holder(file) {
  const at = file.indexOf(HOLD_OPEN); if (at < 0) return null;
  if (file.indexOf(HOLD_OPEN, at + 1) >= 0) throw new Error('the holder opens more than once');
  const from = at + HOLD_OPEN.length, to = file.indexOf(HOLD_CLOSE, from); if (to < 0) throw new Error('the holder is not closed');
  return { from, to };
}
function unwrap(file) { const h = holder(file); return h ? holdUnescape(file.slice(h.from, h.to).replace(/^\n/, '')) : null; }
function wrap(file, page) {
  if (/[\r\0]/.test(page)) throw new Error('the page has a carriage return or a NUL: the browser would not hand it back as written');
  if (page.includes(HOLD_OPEN)) throw new Error('the page names the holder itself');
  const text = holdEscape(page);
  if (/<\/script|<!--/i.test(text) || holdUnescape(text) !== page) throw new Error('the page does not survive the holder');
  const h = holder(file); if (h) return file.slice(0, h.from) + '\n' + text + file.slice(h.to);
  const end = file.lastIndexOf('</body>'); if (end < 0) throw new Error('no </body> to set the holder before');
  return file.slice(0, end) + HOLD_NOTE + '\n' + HOLD_OPEN + '\n' + text + HOLD_CLOSE + '\n' + file.slice(end);
}

// Every <script> and <style> of the page, in order. HTML comments are stepped over: some of them name tags.
function read(html) {
  const blocks = [], tags = /<!--[\s\S]*?-->|<(script|style)([^>]*)>([\s\S]*?)<\/\1>/g;
  let m, n = 0, packedCount = 0, line = 1, seen = 0;
  while ((m = tags.exec(html))) {
    for (let i = seen; i < m.index; i++) if (html.charCodeAt(i) === 10) line++;
    seen = m.index;
    if (!m[1]) continue;
    n++;
    const packed = /^__lrp([kl])\('([^']*)',(\{[^\n]*?\})\)$/.exec(m[3]);
    const b = { n, line, at: m.index, length: m[0].length, stored: m[3].length };
    if (packed) {
      const meta = JSON.parse(packed[3]), attrs = meta.a || {};
      Object.assign(b, { packed: true, lazy: packed[1] === 'l', tag: meta.t, attrs, meta, payload: packed[2], id: attrs.id || '', name: attrs.id || 'anon' + (++packedCount) });
      if (!attrs.id) b.unnamed = true;
    } else {
      const attrs = {}; m[2].replace(/([\w-]+)(?:="([^"]*)")?/g, (all, k, v) => { attrs[k] = v === undefined ? '' : v; return all; });
      Object.assign(b, { packed: false, lazy: false, tag: m[1], attrs, open: m[2], text: m[3], id: attrs.id || '', name: attrs.id || 'line' + line });
      if (!attrs.id) b.unnamed = true;
    }
    blocks.push(b);
  }
  return blocks;
}
const source = b => b.packed ? unpack(b.payload) : b.text;
const kind = b => (b.packed ? (b.lazy ? 'packed, lazy' : 'packed') : 'plain') + (b.attrs.type ? ' (' + b.attrs.type + ')' : '');
const extension = b => b.tag === 'style' ? '.css' : /json|plain|octet/.test(b.attrs.type || '') ? '.txt' : '.js';
// What a block says of itself: its first comment, for the map. The map keeps the matter and leaves out the rules of ═ and ─,
// who asked, who wrote, and when: segments between " · " that are a signature or a date go, and a name before a quote goes.
const firstComment = text => {
  const head = text.slice(0, 4000), m = /\/\*+([\s\S]*?)(\*\/|$)/.exec(head) || /^\s*\/\/(.*)/.exec(head);
  if (!m) return '';
  return m[1].replace(/[═─━]+/g, ' ').replace(/\s+/g, ' ').trim()
    .split(' · ').filter(part => !/^Claude$|claude-|\b(Opus|Sonnet|Haiku|Fable)\b|\d{4}-\d\d-\d\d|UTC|^\d{1,2} [A-Z][a-z]{2} \d{4}/.test(part)).join(' · ')
    .replace(/\(\s*[A-Z][\w']*(?: [\w']+){1,3}\s*\)/g, '')
    .replace(/(\(?)[A-Z][\w']*(?: [\w']+){1,3}: (?=[“"])/g, '$1')
    .replace(/\([A-Z][\w']*(?: [\w']+){0,3}(?:,|:|'s )[^()]*(\)|$)/g, '')
    .replace(/\bClaude,? for [A-Z][\w']*(?: [\w']+){0,2}/g, '')
    .replace(/\b[A-Z][a-z]+ [a-z]{2,3} [A-Z][a-z]+'s\b/g, 'the writer\'s').replace(/ of [A-Z][a-z]+'s\b/g, '')
    .replace(/\s*(?:Two asks from )?[A-Z][a-z]+ ole? [A-Z][a-z]+\b.*$/, '')
    .replace(/\s+([:,.])/g, '$1').replace(/\s+/g, ' ').trim();
};

function write(b, text) {                       // the block as it stands in the page
  if (b.packed) {
    const payload = pack(text); if (/['\\\n]/.test(payload)) throw new Error('the payload has a quote');
    return '<script>__lrp' + (b.lazy ? 'l' : 'k') + "('" + payload + "'," + JSON.stringify(b.meta) + ')</script>';
  }
  if (new RegExp('</' + b.tag, 'i').test(text)) throw new Error('the source closes its own tag');
  return '<' + b.tag + b.open + '>' + text + '</' + b.tag + '>';
}
function find(blocks, id) {
  const hits = blocks.filter(b => b.id === id);
  if (hits.length !== 1) throw new Error(hits.length ? 'the id ' + id + ' stands ' + hits.length + ' times' : 'no block has the id ' + id);
  return hits[0];
}
function put(html, id, text) { const b = find(read(html), id); return html.slice(0, b.at) + write(b, text) + html.slice(b.at + b.length); }

function rename(html, names) {                  // ids for unnamed blocks, each found by the first characters of its source
  const blocks = read(html), ids = new Set(blocks.map(b => b.id).filter(Boolean)), edits = [];
  for (const want of names) {
    const hits = blocks.filter(b => b.unnamed && source(b).trimStart().startsWith(want.starts));
    if (hits.length !== 1) throw new Error((hits.length || 'no') + ' unnamed block(s) start with: ' + want.starts.slice(0, 60));
    if (ids.has(want.id) || html.includes('id="' + want.id + '"')) throw new Error('the id is taken: ' + want.id);
    const b = hits[0]; ids.add(want.id); b.unnamed = false;
    if (b.packed) { b.meta.a = Object.assign({ id: want.id }, b.meta.a || {}); edits.push([b, '<script>__lrp' + (b.lazy ? 'l' : 'k') + "('" + b.payload + "'," + JSON.stringify(b.meta) + ')</script>']); }
    else edits.push([b, '<' + b.tag + ' id="' + want.id + '"' + b.open + '>' + b.text + '</' + b.tag + '>']);
  }
  edits.sort((x, y) => y[0].at - x[0].at).forEach(([b, text]) => { html = html.slice(0, b.at) + text + html.slice(b.at + b.length); });
  return html;
}

function map(html) {
  const blocks = read(html), cell = s => String(s).replace(/\|/g, '\\|');
  const total = blocks.reduce((sum, b) => sum + b.stored, 0), packed = blocks.filter(b => b.packed).length;
  const out = ['# Leeriana: the block map', '',
    'Made by `node tools/leeriana/blocks.js map`. Do not edit by hand.', '',
    blocks.length + ' blocks, ' + packed + ' of them packed, ' + Math.round(total / 1024) + ' KB as stored. The order is the order of the page: later blocks build on earlier ones. Lines are counted from the page\'s own first line; the page is inside `index.html`.', '',
    '| # | line | id | tag | kind | stored | source | opens with |', '| ---: | ---: | --- | --- | --- | ---: | ---: | --- |'];
  for (const b of blocks) { const text = source(b); out.push('| ' + [b.n, b.line, '`' + b.name + '`', b.tag, kind(b), b.stored, text.length, cell(firstComment(text).slice(0, 110))].join(' | ') + ' |'); }
  return out.join('\n') + '\n';
}

module.exports = { read, source, put, rename, map, pack, unpack, kind, holder, unwrap, wrap };

if (require.main === module) {
  const [cmd, file, a, b] = process.argv.slice(2);
  if (!cmd || !file) { console.error(fs.readFileSync(__filename, 'utf8').split('\n').filter(l => /^\/\/ {3}node/.test(l)).map(l => l.slice(3)).join('\n')); process.exit(2); }
  const whole = fs.readFileSync(file, 'utf8'), inside = unwrap(whole), html = inside === null ? whole : inside;
  const save = page => fs.writeFileSync(file, inside === null ? page : wrap(whole, page));
  if (cmd === 'list') for (const x of read(html)) console.log([x.n, x.line, kind(x), x.tag, x.name, x.stored].join('\t'));
  else if (cmd === 'get') process.stdout.write(source(find(read(html), a)));
  else if (cmd === 'put') { save(put(html, a, fs.readFileSync(b, 'utf8'))); console.log('written:', a); }
  else if (cmd === 'rename') { save(rename(html, JSON.parse(fs.readFileSync(a, 'utf8')))); console.log('renamed'); }
  else if (cmd === 'unwrap') { if (inside === null) throw new Error('no page inside ' + file); fs.writeFileSync(a, inside); console.log('written:', a, Buffer.byteLength(inside), 'bytes'); }
  else if (cmd === 'wrap') { const page = fs.readFileSync(a, 'utf8'), out = wrap(whole, page); if (unwrap(out) !== page) throw new Error('the page did not come back as written'); fs.writeFileSync(file, out); console.log('wrapped:', Buffer.byteLength(page), 'bytes inside', file); }
  else if (cmd === 'map') { const md = map(html); if (a) fs.writeFileSync(a, md); else process.stdout.write(md); }
  else if (cmd === 'all') {
    fs.mkdirSync(a, { recursive: true }); const rows = ['n\tline\tkind\ttag\tid\tstored\tsource\topens with'];
    for (const x of read(html)) { const text = source(x); fs.writeFileSync(path.join(a, String(x.n).padStart(4, '0') + '-' + x.name.replace(/[^\w-]/g, '_') + extension(x)), text); rows.push([x.n, x.line, kind(x), x.tag, x.name, x.stored, text.length, firstComment(text).slice(0, 160)].join('\t')); }
    fs.writeFileSync(path.join(a, 'index.tsv'), rows.join('\n') + '\n'); console.log('blocks:', rows.length - 1);
  } else { console.error('unknown command: ' + cmd); process.exit(2); }
}
