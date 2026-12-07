# tools/leeriana

Tools for the writing page, Leeriana. The page is inside Readfeed's own file, `index.html` at the top of the repo. There is no separate `leeriana.html` any more. Readfeed shows the page in a frame behind its Write button, and fills that frame from inside itself.

## Where the page is

Near the end of `index.html` there is one holder: `<script type="text/plain" id="leeriana-src">`. Its text is the whole page. The browser does not run it; Readfeed reads it and hands it to the frame (`WRITE.PACKED`, `wrPacked`, `wrSrcSet` in `index.html`).

The text is the page byte for byte, after one newline, with one change: a backslash is set after every `<` that stands before a backslash, `/script` or `!--`. Those are the only things that could close the holder early. To read the page back, drop the first newline and turn every `<\` into `<`.

Every command of `blocks.js` takes `index.html` and works on the page inside it. Two more commands move a whole page in or out:

    node tools/leeriana/blocks.js unwrap index.html /tmp/leeriana.html     # the page as a file that stands alone
    node tools/leeriana/blocks.js wrap   index.html /tmp/leeriana.html     # a page that stands alone, put inside

The page is one page of about 680 `<script>` and `<style>` blocks, laid down layer by layer. Most blocks are packed: brotli, then base85, inside a one-line script that unpacks itself in place as the page loads. Every block has an id. `BLOCKS.md` lists them all in page order.

## Files

| file | what it is |
| --- | --- |
| `blocks.js` | Reads and writes the page's blocks inside `index.html`: list, get, put, all, map, rename. Moves the whole page out or in: unwrap, wrap. |
| `governor.js` | The source of the page's first block, `lr-governor`. Edit it here, then put it into the page. |
| `profile.js` | Measures the page inside Readfeed: load, idle, and shut. Needs Playwright. |
| `../NAMING.md`, `../NAMING-INDEX.md` | The rules for naming, and a generated index of every name (`node tools/names.js index.html tools/NAMING-INDEX.md`; look one up with `--find word`). |
| `BLOCKS.md` | The block map. Generated: `node tools/leeriana/blocks.js map <page> tools/leeriana/BLOCKS.md`. |
| `CHAPTER-MODE.md` | The buildable spec of Chapter mode in the Chop Shop (block `lr-v467`): tokens, parts, the three touch surfaces, gestures, hooks, checks. |
| `chapter-test.js` | The checks of that spec, in a real browser with touch input. Needs Playwright. |
| `roles-test.js` | Where a book's marks begin (preface, else first chapter, else first prose after the contents), the object's own line under the predicate's, and the counts on the S, P and O letters. Needs Playwright. |
| `toolbar-test.js` | v0.514, the keyboard's tool bar: the 📖 Reader tool, hold to arrange, drag to reorder, ✕ to take a tool off, ＋ to bring it back (10 checks). Needs Playwright. |
| `lift-test.js` | v0.518 (was v0.517), the keys' suggestion line: it never ends (copies, put back by whole turns), a hold lifts a piece into a column of pieces — text and nothing else, over the page itself, the lit one in the middle, scrolled under the held finger and snapping; ‹ › walk the kinds of that size as the library sorts them (Alike first, then every kind, biggest first, the column holding that one kind alone), the ↑ ↓ switch takes the whole column one size broader or narrower, ＋ Insert sets the lit one down, ⌂ origin returns to the piece held (10 checks). Needs Playwright. |
| `pool-test.js` | round 224, the blob pool as a menu of the library's own sorts (`ReadfeedBlobs`, one pool wherever it is asked for): it opens on the four sizes, a drop as big as its share of the corpus, and goes in size › family › kind › subkind, the deepest being the choice; the Weaver mini reader's ◉ (Weaver 0.51), which opens that pool and walks the sort picked through the book in hand, ‹ › stepping piece by piece with each lit where it stands, ✕ letting it go; and the keys' unit switch (v0.519), which opens the same pool a keyboard high and holds the suggestion line to the sort picked, the switch naming it (14 checks). Needs Playwright. |
| `page-glyphs-test.js` | v0.512, ✎ Glyphs as I write: the Chop Shop's marks forming on the writing page as you type, inside Readfeed (18 checks). Needs Playwright. |

## Changing a block

    PAGE=index.html                                                         # the page is inside it
    node tools/leeriana/blocks.js get $PAGE lk-keys > /tmp/lk-keys.js      # read one block
    # edit /tmp/lk-keys.js
    node --check /tmp/lk-keys.js
    node tools/leeriana/blocks.js put $PAGE lk-keys /tmp/lk-keys.js        # write it back
    node tools/leeriana/blocks.js map $PAGE tools/leeriana/BLOCKS.md       # refresh the map

The governor is put the same way: `node tools/leeriana/blocks.js put $PAGE lr-governor tools/leeriana/governor.js`.

A new layer goes at the end of the page as its own block with its own id. Give it one prefix and keep it: `lr-` for the page's own layers, `lk-` for the keys, `ss-` for Star Seeker, `wf-` for Wayfinder, `lb-` for the book tools.

## The governor (`lr-governor`)

The page's layers each brought their own timers, observers and frame loops. Before the governor, an untouched page made about 4,000 DOM writes and 87,000 forced layouts every ten seconds, and a shut page went on working at full cost. The governor is the one place that holds this down. It runs first and does two things.

- **Quiet.** A write that changes nothing is dropped: `setAttribute` with the value already there, `classList.add` of a class already on, `title`, `hidden`, `className`, `textContent` set to what they hold. Layers that polled and rewrote the same labels no longer wake each other's observers.
- **Away.** While the page is not shown (Readfeed has shut it, or the app is in the background) and it is silent, its timers and frames are held. They run again the moment the page is shown. Sound is never cut: a page that is speaking, playing or sounding stays awake.

Every amount is in `CFG` at the top of `governor.js`. `CFG.ON = false` turns it all off. `window.LeerianaGovernor.stats()` says what it has done. A layer that must stay awake without making a sound registers itself: `LeerianaGovernor.keep(() => busy)`.

Rules for new layers, so the governor has little to do:

1. Do not poll to re-apply what you already applied. Listen for the change, or compare before you write.
2. A frame loop asks for the next frame only while it has something to draw.
3. Two layers that both place the same element agree on one order (check, then move), or they will move it back and forth forever.

## Measuring

    node tools/leeriana/profile.js after /tmp                      # the page as it stands
    PAGE=/tmp/old-leeriana.html node tools/leeriana/profile.js before /tmp   # another copy: a page that stands alone, or an index.html with a page inside

The CPU is slowed four times by default (`THROTTLE`). `TOUCH=1` presses one key first, which starts the page's background loop, so the shut page is measured the way it is after real use.
