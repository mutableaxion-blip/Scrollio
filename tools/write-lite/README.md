# tools/write-lite

The light writing page (Readfeed 232). Readfeed's quill opens this page, not the whole Leeriana notebook.

The notebook is one 18 MB page of about 680 layers. Inside Readfeed's own file it was too much for a phone to start: at a phone's speed it needs about 20 s before one letter can be typed, and on Jordan's phone it did not open at all. The light page is under 1 MB and comes up in under a second. It keeps only what writing needs:

- one document: a title and the page, kept in the notebook's own store (`notebook_docs_v1`), so the same documents open here and in the whole notebook;
- ☰ the documents: open one, start a new one, delete one, or open the whole notebook (slow to start);
- Leeriana's keys, taken whole from the notebook's blocks: the suggestion line, the tool bar, the letters, 🧶 Wonder Weaver Keys with the Weaver's four modes (⚒ ⛓ ❝ dock Readfeed's Weaver);
- the door to Readfeed (`lr-readfeed-bridge`): quotes from the feed, the docked Weaver typing at the cursor, 📖 the mini reader, the tool bar you arrange.

| file | what it is |
| --- | --- |
| `core.html` | The page itself: the document, the ☰ list, the look. The notebook's blocks go where it says `<!--WL-BLOCKS-->`. |
| `build.js` | Puts `core.html` and the notebook's blocks (listed in `BLOCKS`) into `index.html` as the holder `#write-lite-src`. Run it after changing `core.html`, or after changing any of those blocks in the notebook. `--out page.html` also writes the page out on its own. |
| `lite-test.js` | 12 checks inside Readfeed at a phone's size: opens fast, a quote is set down, typing is saved, ⌨ keys, 🧶 Weaver keys and their modes, ⚒ docks the Weaver, 📖 mini reader, ☰ list, the whole notebook on asking, no errors. `--shots <dir>` saves pictures. |

    node tools/write-lite/build.js
    NODE_PATH=/opt/node22/lib/node_modules node tools/write-lite/lite-test.js --shots /tmp/lite

In `index.html`: `WRITE.LITE` (true) picks the light page; false brings back the whole notebook behind the quill. The light page can ask for the notebook with `{ rf: 1, type: 'notebook' }` (`wrFull`).

☰ also shows a **typing check** (where the focus and the cursor are, and what the keyboard has sent: keys, before-input, input, IME), so a screenshot of it says why typing fails on a device. ☰ can switch to the **plain page**: the same page with Leeriana's keys and their layers left unrun (the notebook's scripts are held as `text/plain` and run by `wlRun()` in `core.html`; the door to Readfeed always runs). A document from the whole notebook has its `contenteditable="false"` parts made editable when it opens here.

## Readfeed 233: no frame

On Jordan's tablet nothing reached the light page while it sat in an iframe, so Readfeed now sets the page into its own document (`WRITE.INLINE`, `wiMake` / `wiBuild` in index.html):

- the page's styles go into Readfeed's head, `#wl-root` into `#write`, and `#wl-docs` plus whatever the keys add to `<body>` are marked `.wl-owned` (hidden unless `body.writing`, skipped by RFKEYS);
- its scripts run in Readfeed's window, with three text swaps so the door works unchanged: `window.parent.postMessage(` → `window.__wlUp(`, `e.source !== window.parent` → `e.source !== window.__wlDown`, and the "am I framed" test → `window.__readfeedFramed`;
- `wr.frame` is a stand-in whose `contentWindow` (`wi.W`) delivers Readfeed's messages to the page, so every listener on both sides is as it was;
- Readfeed's own feed keys (space, j/k, arrows, r/p/e/m) step aside while the page is open;
- ☰ → the full notebook still opens in a real frame (`wiFull`).

`lite-test.js` check 2a confirms there is no frame, and 5a types with a finger on the keys.

## Readfeed 253: ⌒ the Chop Shop on the tool bar

The keys' tool bar has ⌒ Chop Shop beside 📖 Reader (`lr-readfeed-bridge`, `CFG.EXTRA` act `x:chop`; it can be moved or taken off like the others). The light page has no Chop Shop of its own, so a tap sends the document in hand to Readfeed (`{ type: 'chop', chop }`), and Readfeed opens it in the Chop Shop's own small page, a Read-in-style page built from the notebook's blocks `lr-weaver443-src`, `lr-v464` and `lr-v467` (`CHOPSTYLE` in index.html). What the Chop Shop writes there comes back when it is shut: a changed page as `{ op: 'put', id, html }`, a woven copy as `{ op: 'new', title, html }`. In the whole notebook the same tool opens the notebook's own Chop Shop.
