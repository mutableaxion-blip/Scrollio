#!/usr/bin/env node
/* Naming index: every name the code gives out, found by reading, not by hand.
   node tools/names.js index.html tools/NAMING-INDEX.md     (writes the index)
   node tools/names.js index.html --find lift               (look a name up)
   Reads: Leeriana's blocks (through blocks.js all) and Readfeed's own scripts.
   Lists: public globals (window.X =), top-level functions and constants of each
   block or script (two spaces of indent or less), CSS ids and the id of every
   block. Warns of one name given out in two places. */
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const page = process.argv[2] || 'index.html', arg = process.argv[3] || '';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'names-'));
cp.execFileSync('node', [path.join(__dirname, 'leeriana/blocks.js'), 'all', page, tmp], { stdio: 'ignore', maxBuffer: 1 << 28 });
const src = [];
for (const f of fs.readdirSync(tmp).sort()) {
  if (!/\.js$/.test(f)) continue;
  src.push({ where: f.replace(/^\d+-/, '').replace(/\.js$/, ''), part: 'leeriana', text: fs.readFileSync(path.join(tmp, f), 'utf8') });
}
// Readfeed's own plain scripts: no packed payloads, no data packs
const html = fs.readFileSync(page, 'utf8'), head = html.slice(0, html.indexOf('<script type="text/plain" id="leeriana-src">'));
let n = 0; const re = /<script(?: id="([^"]*)")?>([\s\S]*?)<\/script>/g; let m;
while ((m = re.exec(head))) { n++; if (m[2].length < 400 || m[2].startsWith('__lrpk(')) continue; src.push({ where: m[1] || 'readfeed-script-' + n, part: 'readfeed', text: m[2] }); }
const rows = [], seen = new Map();
const add = (name, kind, s, line) => { rows.push({ name, kind, where: s.where, part: s.part, line }); };
for (const s of src) {
  const lines = s.text.split('\n');
  lines.forEach((ln, i) => {
    let g;
    if ((g = /^\s{0,2}(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/.exec(ln))) add(g[1], 'function', s, i + 1);
    else if ((g = /^\s{0,2}(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/.exec(ln))) add(g[1], /=\s*(?:async\s*)?(?:\(|[\w$]+\s*=>|function)/.test(ln) ? 'function' : 'value', s, i + 1);
    const w = /\bwindow\.([A-Za-z_$][\w$]*)\s*=[^=]/g; let k;
    while ((k = w.exec(ln))) add(k[1], 'global', s, i + 1);
  });
}
const uniq = []; const key = new Set();
for (const r of rows) { const k = r.name + '|' + r.kind + '|' + r.where; if (!key.has(k)) { key.add(k); uniq.push(r); } }
if (arg === '--find') {
  const q = (process.argv[4] || '').toLowerCase();
  for (const r of uniq.filter(r => r.name.toLowerCase().includes(q) || r.where.toLowerCase().includes(q))) console.log(r.name.padEnd(32), r.kind.padEnd(9), r.where + ':' + r.line);
  process.exit(0);
}
const words = nm => nm.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[\s_$]+/).filter(Boolean);
const fam = new Map();
for (const r of uniq.filter(r => r.kind !== 'value' || r.name.length > 3)) { const w = (words(r.name)[0] || r.name).toLowerCase(); if (!fam.has(w)) fam.set(w, []); fam.get(w).push(r); }
const byName = new Map(); for (const r of uniq) { if (!byName.has(r.name)) byName.set(r.name, new Set()); byName.get(r.name).add(r.where); }
const dup = [...byName].filter(([nm, s]) => s.size > 1 && nm.length > 3).sort();
let o = '# Naming index\n\nMade by `node tools/names.js index.html tools/NAMING-INDEX.md`. Do not edit by hand. Look one up: `node tools/names.js index.html --find lift`.\n\n';
o += `${uniq.length} names in ${src.length} scripts. Found by reading: public globals, and functions and constants kept at the top of a block or script.\n\n`;
o += '## How to name (see tools/NAMING.md)\n\nThe rules are in `tools/NAMING.md`. This file is only the lookup.\n\n';
o += '## Families (the first word of the name)\n\nA family of four or more names. If you want a new one, look here first: it may already exist.\n\n| family | names | some of them |\n| --- | ---: | --- |\n';
for (const [w, rs] of [...fam].filter(([, r]) => new Set(r.map(x => x.name)).size >= 4).sort((a, b) => b[1].length - a[1].length)) { const ns = [...new Set(rs.map(x => x.name))]; o += `| \`${w}\` | ${ns.length} | ${ns.slice(0, 6).map(x => '`' + x + '`').join(' ')} |\n`; }
o += '\n## One name, more than one place\n\nThese are the ones to watch: a later block may be hiding or replacing an earlier one (often on purpose: the page is laid down layer by layer).\n\n| name | places |\n| --- | --- |\n';
for (const [nm, s] of dup.slice(0, 200)) o += `| \`${nm}\` | ${[...s].slice(0, 5).map(x => '`' + x + '`').join(' ')}${s.size > 5 ? ' …' + (s.size - 5) : ''} |\n`;
o += '\n## Public globals\n\n| name | block | line |\n| --- | --- | ---: |\n';
for (const r of uniq.filter(r => r.kind === 'global').sort((a, b) => a.name.localeCompare(b.name))) o += `| \`${r.name}\` | \`${r.where}\` | ${r.line} |\n`;
o += '\n## By block\n\n';
for (const s of src) { const rs = uniq.filter(r => r.where === s.where && r.kind !== 'global'); if (!rs.length) continue; o += `- \`${s.where}\` (${s.part}): ${rs.slice(0, 30).map(r => '`' + r.name + '`').join(' ')}${rs.length > 30 ? ' …' + (rs.length - 30) : ''}\n`; }
if (arg && arg !== '--find') fs.writeFileSync(arg, o); else if (!arg) process.stdout.write(o);
console.error(uniq.length + ' names, ' + dup.length + ' shared, ' + src.length + ' scripts');
