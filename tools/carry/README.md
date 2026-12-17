# tools/carry

Carry and the Pocket (Readfeed 250; Jordan, 2026-12-17: "Build Carry and the Pocket"). The first two pieces of the app as one working whole: one way to send a piece of text anywhere, and one place where what you kept lives.

The code is in `index.html`, between the banners `Readfeed 250` and `end of Readfeed 250's Carry and Pocket`. Settings are `CARRY` and `POCKET`; the doors are `window.ReadfeedCarry` and `window.ReadfeedPocket`.

## Carry

One sheet, the same everywhere, for a unit of text and its source.

- **Where it opens.** In a whole work, the **▣** button in the head carries the sentence being read (both views). In the page view a **hold on a sentence** opens it too (`CARRY.BOOK_HOLD`; the hold used to keep the sentence as a strip at once, and that is now the destination *Strip*). In the one-sentence view a hold is still auto roll. **Menu › Collections › Pocket › Carry this line** carries the sentence at hand in a work, or the quote the feed has stopped on. Every card in the Pocket has **Carry**.
- **The unit row.** word · phrase · clause · sentence · passage. The sheet opens on the sentence; a smaller unit starts at the word under the finger, and a tap on the text picks another part. The cuts are rule-based (`CARRY.CUT`, `JOIN`, `LEAD`): punctuation and joining words for clauses, leading words for phrases. The passage is the paragraph, up to `PASSAGE_MAX` letters.
- **The destinations** (`CARRY.DESTS`), each shown only when it can be honoured:

| destination | what happens | mark on the thread |
| --- | --- | --- |
| Pocket | the unit is kept | kept |
| Strip | a whole sentence of an open book is kept as a strip in the feed | kept |
| Its book | the reader opens the book at that paragraph | read |
| Find a line | the Finder opens kept to that book | asked |
| Weaver | the Weaver opens seeded with it | made |
| Loom | the Loom (Wonder Paths) opens and the line is set down on its field | made |
| Bodies | Noetic Bodies opens and the unit becomes a body (`ReadfeedNoetic.give`) | made |
| Write | it waits in the writing page's queue with its source | made |
| Memorize | the write-it-back page opens on it (three words or more) | recalled |
| Copy | the text and its source go to the clipboard | none |

The source travels with the unit: author, title, the part of the book (the pages before the first part too) or the paragraph.

## The Pocket

**Menu › Collections › Pocket › Open the Pocket**, or "open the Pocket" on the sheet. One list of what you kept, newest first, with filters: All · Lines · Words · Places · Mine · Kits · Carried.

- An item is `{ id, u, text, key, title, author, para, part, uid, from, t, kept, thread: [{ k, to, t, note }] }`, stored under `readfeed-pocket`. At most `POCKET.MAX` kept.
- Everything carried is noted on a thread; only what was sent to the Pocket is kept. The rest stands under **Carried** (the newest `POCKET.CARRIED`).
- The list also shows, without copying them, what the app already keeps elsewhere: lines pinned in Find a line, strips kept from books, sealed scrolls, bookmarks, your own lines and the Loom's kits. A line kept in two places is one card.
- Every card has five marks: read · asked · kept · made · recalled. A tap opens its thread (each step with its day) and its actions: Carry, Open in its book, Take it out.
- A recall score comes from Memorize's own log.

Back closes the sheet first, then the Pocket.

## Scroll Strips in Readfeed (Readfeed 251)

Scroll Strips (Leeriana's talk with the voices) opens on its own, over Readfeed, without the writing page.

- **Where:** the Make rail has two new orbs after the pencil: the speech bubble (Scroll Strips) and the Pocket. **Menu › Collections › Pocket › Scroll Strips** opens it too.
- It is built from Leeriana's own blocks (`lr-log319-src`, `lr-log319`) the way Read in style builds its pages (`rsPage`), in a frame of its own (`#rf-strips`). Its ‹ and the phone's Back put it away; the frame stays alive, so a talk and a voice still answering go on.
- The voices are the ones set up in Scroll Strips (⚙ › 🗣 Voices); a Claude voice needs its key there.

### Ask a voice

- **Carry › Ask a voice** (or **Ask a voice** on a Pocket card) opens Scroll Strips on a talk about the book (`About <title>`, the passage as what the voices can see) with the line as the quote. Write the question under it and send.
- The line's thread gets an **asked** step. Each voice's answer is read back from Scroll Strips' store (`leeriana-log.v1`) onto the thread as `Name: answer`, cut at `STRIPS.REPLY_MAX`. An answer still being written, notes, echoes and errors are skipped. A line that gets an answer is kept in the Pocket, so the answer is found under **All**.
- Answers are read when Scroll Strips is put away, when the Pocket opens, when the store changes, and every `WATCH_MS` while an ask is young (`WATCH_FOR`). Asks are kept `ASK_DAYS` under `readfeed-asks`.

### The voices read the Pocket

Five tools join the library tools that a Claude voice in Scroll Strips can use (`ReadfeedLibrary`):

| tool | what it does |
| --- | --- |
| `read_pocket` | the Pocket's items, newest first, with source, marks and thread; filter `all · line · word · place · mine · kit · carried · to_recall`, `query`, `limit` |
| `pocket_item` | one item in full, with its passage and its sentence number in the book |
| `reading_now` | where you are: the book open and the sentence at hand (or the feed's line), with paragraph and sentence numbers |
| `keep_in_pocket` | keeps a line, with its book and sentence if given, and a note |
| `send_to` | sends an item or a line to the Weaver, the Loom, Bodies, the writing page (its queue), Memorize, its book or Find a line. For every one but the writing page, Scroll Strips is put away so you see it |

`window.ReadfeedStrips = { settings, open, close, ask, harvest, app, tools, call, state }`.

## What it does not do yet

- The thread says where a unit was sent. It does not read back what was made from it there (the voices' answers are the exception).
- A real voice answer needs a key and the network; the test writes an answer into Scroll Strips' store the way Scroll Strips does.
- Carry is not yet inside the Read in style pages, the writing pages or Find a line (the Finder's pins do show in the Pocket).
- The items of other stores are shown read-only; "Take it out" is for the Pocket's own items.

## Test

| file | what it is |
| --- | --- |
| `carry-test.js` | 19 checks (C1–C17, with C2a and C6b): the doors and the menu row, the head's button, the hold, the unit row, keeping once, Strip, the Pocket's list, marks and thread, the Finder's pin shown, each destination, Back, Carry this line, no errors. `[shots dir] [w h] [dsf]`; env `FAST=1` skips the two slow ones (Bodies, Loom). |

| `strips-test.js` | 12 checks (S1–S12): the doors, the five tools and the note, the menu row and the Make rail's orbs, Scroll Strips opened by its orb without the writing page, its way of finding the library, ‹ and Back keep it alive, each Pocket tool, Ask a voice from Carry (talk and quote), an answer harvested onto the thread and kept, the card's Ask a voice, no errors. Same arguments. |

    NODE_PATH=/opt/node22/lib/node_modules node tools/carry/carry-test.js /tmp/carry 412 900 2
    NODE_PATH=/opt/node22/lib/node_modules node tools/carry/strips-test.js /tmp/carry 412 900 2

Outside the banners, four things changed in Readfeed: the page-view hold asks Carry first, the menu row and its place in `MENU.CATS`, the Loom's `llAttach` sets down a carried line, and `tools/noetic/rf-noetic.js` has `give(text, src)`.
