# Naming: how to name a thing, and where to look

Two files, one habit: **look it up before you name it.**

- `tools/NAMING-INDEX.md` — every name the code gives out (generated). Families, repeated names, public globals, names by block.
- `node tools/names.js index.html --find <word>` — the same, for one word, in a second.
- `node tools/leeriana/blocks.js map …` — the block map (`tools/leeriana/BLOCKS.md`).

Refresh both after a change: `node tools/names.js index.html tools/NAMING-INDEX.md`.

## The rules

1. **One word for one idea, everywhere.** If the index already has `lift`, `loop`, `blinds`, `roll`, `reader`, use it; do not make `raise`, `cycle`, `shades`. Look the word up first.
2. **Name = family + part.** First word is the family (`sug…` suggestion line, `one…` one-sentence view, `rr…` roll reading, `lk…` keys, `wt…` Weaver). Then the part: `sugLoop`, `sugLiftOpen`, `oneFit`. A family of one is fine; a new family needs a line in the index's Families table (it appears by itself).
3. **Verbs for doing, nouns for things.** `open / close / place / paint / render / build / sync / save` for functions; plain nouns for values (`strip`, `roll`, `ONE`).
4. **SHOUTING for settings** (`SUG.LOOP`, `STRIP.MAX_LINES`, `MINIREAD.HEIGHT`): one object per family, named after it, keys in capitals. A setting is something you may change without reading the code.
5. **Public globals are `PascalCase`** and few: `window.LeerianaToolbar`, `window.ReadfeedWeaver`, `window.WeaverDock`. Everything else stays inside its block.
6. **No version in a name.** Not `openAxisMenuV291`, `WT_S97`, `lr-guest235`. Versions belong in the block's first comment line and in git. Rename when you next touch it, not all at once (see below).
7. **A block id says what it is for**, lowercase with hyphens: `lk-keys`, `lr-readfeed-bridge`. Prefer `lr-<what>`; leave the number out.
8. **Short names only for tiny scopes.** `i`, `n`, `el` inside a few lines; `rr`, `st`, `D` at the top of a block are too short to find: use the family (`roll`, `keysState`).
9. **Tests are `<family>-test.js`** and say in the README table what they check and how many.

## Cleaning up, a little at a time

Do these when you are already in the code; each one is safe by itself.

1. Read "One name, more than one place" in the index. A name made twice is either a later layer replacing an earlier one on purpose (leave it, add a comment) or an accident (rename one).
2. Take version numbers out of names you touch (46 names carry one now). Keep an alias line (`const openAxisMenu = openAxisMenuV291`) only if another block reads it.
3. Give top-level one-letter names (`D`, `st`, `$`) a real name when a block is next edited.
4. Put one comment at the head of each block: its id, what it is for, what it exposes. The index lists what it exposes.
5. Never rename across blocks without searching the whole page: the page is brotli-packed, so a plain grep of `index.html` does not see inside. Use `node tools/names.js index.html --find <name>` or `blocks.js all` and grep that.
