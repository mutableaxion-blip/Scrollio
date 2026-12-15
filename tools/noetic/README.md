# tools/noetic

Noetic Bodies as a writing mode of its own (Readfeed 246; Jordan, 2026-12-13: "Add this module as its own writing mode hook it up with weaver and leeriana keys and the corpus and everything add the button to the starting screen").

The module (`Readfeed_Noetic_Bodies_38_Keys.html`: living bodies of thought in a WebGL field, rings, nests, semantic nodes, with Leeriana's keys carried in) is kept whole inside `index.html` and runs in a frame of its own, so its many names never meet Readfeed's.

- **◍ Bodies** on the starting screen opens it: in the board's top line beside ? Find a line, and in the sorts home's head.
- **‹ Readfeed** (first on the water rail) or the phone's Back leaves it (Back closes the docked Weaver, then a dialog, then the mode). The field is kept.
- **Leeriana's keys** (⌨ Keys and the Word › Phrase › Clause › Sentence changer on the rail) ask Readfeed's library through the same door as the writing page's keys (`{ cs: 1, type: 'units' | 'kinds' | 'blobs' | 'feed' … }`), so phrases, clauses and sentences come from the books and the pool button opens the sorts.
- **🧶 Weaver** docks Readfeed's Weaver over the foot of the field, seeded with the thought at hand; its wells read the thought being written (`ReadfeedWeaverPage` answered by the page). **📖 Lines** docks the mini reader. What either sets down is typed at the cursor while a thought, inscription or node is being written; otherwise it becomes a new body with its book on a node.
- While the mode is up the feed's frame loops rest.

| file | what it is |
| --- | --- |
| `build.js` | Puts the module into `index.html` as the holder `#noetic-src` (Leeriana's escaping), with `nb-readfeed.js` set into the page, and `rf-noetic.js` after it. `--keep` rebuilds from the page already inside. |
| `nb-readfeed.js` | The page's door to Readfeed: rail buttons, taking what the Weaver sets down, answering Back and the Weaver's page asks. |
| `rf-noetic.js` | Readfeed's side: the frame, the starting-screen buttons, the docked Weaver, Back. `window.ReadfeedNoetic`. |
| `noetic-test.js` | 12 checks (N1–N11). `[shots dir] [w h] [dsf]`. |

    node tools/noetic/build.js path/to/Readfeed_Noetic_Bodies_38_Keys.html
    node tools/noetic/build.js --keep
    NODE_PATH=/opt/node22/lib/node_modules node tools/noetic/noetic-test.js /tmp/nb 412 900

Three lines changed inside Readfeed's own code: CSFEED also hears the Noetic frame, `waAsk` hands the Weaver's line to the mode while it is docked there, and `wrStill` rests the feed while the mode is up.

Known: in headless Chromium the field draws blank above the docked Weaver in screenshots, though its canvas keeps drawing (pixels read back fine); not seen yet on a device.
