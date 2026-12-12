# The opening board: the Pool

Readfeed opens on a board that sets the mix of the feed (the Squares, round 55 on). Since round 234 its first look is the **Pool**: one open
lava pool in which every family of lines is a drop of wax, its size its share of the feed. The Menu still offers Squares, Rows and Mixed.

- Truth is a heavier warm wax that sits low; Meaning a lighter cool wax that floats. The two never merge and trade heat where they touch.
- Each family moves the way its kind does and acts on the drops near it (the round 234 banner over `POOL` in `index.html` lists them all).
- Tap grows, hold shrinks to off (a dashed ring a tap brings back), double-tap opens the smaller drops inside, drag a drop into the others,
  throw it out of the glass to hide it. A touched drop's name and share show for a moment, with threads to the drops it acts on.
- The sizes are the Squares' own (`sq.f`, hidden, clocks), so the feed is drawn the same way whichever look is on.

`pool-test.js` opens the app in Chromium and checks the pool and its gestures (30 checks). Pass a path to save a screenshot.

`burst-test.js` (Readfeed 201): a drop thrown out of the pool bursts (a flash, three rings, 44 droplets and a jolt of the glass) and the phone gives the epic buzz: a swell that quickens, one 340 ms hit, a crackle that dies away (7 checks). The page keeps every other haptic off (`HAPTICS.ON false`); `HAPTICS.BURST` lets this one through, and `POOL.BURST` holds the look and the pattern.

`sorts-test.js` (Readfeed 228): the sorts as the opening menu, the Menu's Squares layout "Sorts". It opens the app in Chromium at 412×900,
900×412 and 800×1280 and checks the switch in its three places (◉ Sorts on the Pool, ≋ Pool in the sorts' head, the Menu sheet, and
⌂ Home in the mini reader's pool with its Undo), the full-screen box, the door pool over the parked home (no white, no pool id twice),
the pieces list against a walk made outside the page with `tools/library-sort/kindswalk.js` (the whole list, the honest list of one
book, fifty typed places), the round trip into the reader and back, the back chain, and the fallback to the Pool when the kinds layer
does not answer. K1 checks the root's kept numbers (`lexicon-feed-sorts.root`): the next launch draws the root from them before the
layer is read. The BUG checks hold the fixes from a device-like bug hunt: no scope of rf-blobs or the sorts worker declares a name
twice (a second `function fill` once emptied every pool) and every box's pool draws its named drops (BUG-a); Back from ⌂ Shelf throws
nothing and a throwing Back handler is caught by the outermost guard (BUG-b); a kinds layer that answers 4 s late is not a failure,
since `SORTS.BOOT_MS` (8,000 ms) counts from the later of the ask and DOMContentLoaded and a real error falls back at once (BUG-c).
T1.2 also checks that the phone's crumb is not cut (its first steps give way to "…"), and T1.6i the list's book order (books A→Z,
letters before figures, the policies shelf after the books). Run it as `NODE_PATH=/opt/node22/lib/node_modules node tools/home/sorts-test.js`; `--perf` measures the speed budget
at 4× CPU and writes `perf.json` into `OUT`; `--shots <dir>` saves the screens at device scale 2.

Round 235: while a drop is touched (tap, hold or drag), its name and share show in the header between Feed and the buttons, and fade a few seconds after the touch ends.

`toss-test.js` (Readfeed 229): the sort drops' living look and tossing. The sort pool (`ReadfeedBlobs`) paints its liquid and its drops on a
canvas under the SVG, the way the lava lamps are drawn (lit from below, a warm heart, a sheen at the rim, a gloss, an outline that slowly
reshapes); the SVG keeps the names, the rings, the titles and the touch. Each family moves by one verb (`B.LIVE.VERB`: a noun, a noun
phrase, a main clause and a statement all stand; a verb, a verb phrase and a command all go; a conjunction parts in two and joins again),
and its kinds move by their family's verb. A drop can be dragged: it shoves the drops it is put into, comes back when let go, and leaves
the screen when let go at the glass's edge or thrown (10 checks: the canvas paints, the drops move with their names, a drag out, what is
tossed is kept by screen, the chip brings it back, a small drag opens nothing, a throw, the last drop stays). Pass a folder to save screens.

Readfeed 229, the lines: a tap on a drop with nothing under it (not a word) opens its lines as drops (`B.LIVE.LINES`), each named by how its line begins; "More lines" brings another handful, a tap reads the line in its book, Back returns to the same lines, and ☰ List still opens the whole list. `toss-test.js` checks this (N1–N5); `sorts-test.js` reaches a leaf's list through ☰ List.

Readfeed 230, the sorts as spirits (`B.SPIRIT` in `ReadfeedBlobs`): the sort drops are the Pool's own flat wax again, under the SVG's goo, and the canvas keeps the liquid and the burst. Each family holds its own silhouette (soft parts set by the drop's rim, joined to it by the goo); a kind carries a pattern of light in its own colour, one finer pattern for each step deeper; a question and an exclamation pull themselves into their marks now and then and at a touch, and melt back (a pool going still melts them all, so no name stays hidden). A drop that is dragged stays where it is put; put into others it has joined them; two fingers draw it smaller or larger, its name with it; a touch chimes. `toss-test.js` checks this (P1–P5; X4 now holds that a drop stays where it is put).

Readfeed 231, the lines: the drop for more is two arrow drops (on to other lines, back to the ones before); every line carries its number, its place among all the lines of its kind with the books by title, so a line keeps its number whatever is shown with it; and two drops open the books and the genres that hold the kind's lines, each a drop as large as its share: a tap takes one or lets it go, any number, and the lines are then drawn from those alone (`B.LIVE.LINES`; the worker's `sample` gives each line its place `g`, and a sample kept to `books` still names every book). A line's drop and a book's never turn into a mark: they are there to be read. `toss-test.js` checks this (N1–N2b, B1–B6).

Readfeed 235, Find a line (`ReadfeedFinder`, script `rf-finder` before `rf-blobs`): ? in the sorts home's head opens a guessing game over the home. You keep a line in mind; the Question spirit asks one question at a time (what sort of sentence, which kind, what kind of book, before a year, which author, which book), picked to split what is left most evenly, from the sorts' own counts per book (the worker's `perBook` for every level-2 kind of SF.d/q/i/e). Answers are drops fed to the Question; kinds that no longer fit sink to the floor. When one kind holds most of the weight it brings up real lines of it from the books still in the running. Ask more, More lines, A word in it (reads those books for the word), fusing choice drops (one "X or Y" answer) and lines (More like these), ↶ undo, and lines found are kept (`rf-finder-learned`) and offered first next time. `node tools/home/finder-test.js [shots] [w h]` (11 checks).

Readfeed 235, Find a line inside one book or one part of it (Jordan: "Enable a quote finder per book per section of book"): the book panel's Contents tab (☰ under the title in the reader) has "Find a line in: This book · This part: …" (`__lexicon.rdFinder('book'|'here')`), and the home's start screen offers "Only in <the book last read>". Inside a book the kinds' sentences are read from the worker in book order (`list`, order `book`, page by page; a part stops where it ends) and the book's own contents (`ReadfeedWeaverToc`) cut it into parts, which take the place the books have across the library: "Which part is it in?", "Does it come before …?". A part with too few marked parts inside it is cut in fifths. That's it turns the reader to the line. Back shuts the finder first wherever it was opened.

Readfeed 235, the unit first (Jordan: "Geenie should ask what semantic unit is being seeked or if that's relevant"): the first question is "What are you looking for?" (a sentence, a clause, a phrase, a word; Not sure keeps to sentences). Everything after it is that unit's: its families (all with a ruled kind; for sentences Statements, Questions, Commands, Exclamations), its kinds and their counts per book. A clause, phrase or word is shown lit inside its sentence. Inside a book, a kind with more than 3000 pieces is sampled (400) and each sample stands for its share. finder-test: 19 checks.

Readfeed 235, several lines at once (Jordan: "Geenie should offer multiple quotes instead of just one at a time"): at a guess the lines are cards read together, as many as fit (two columns on a wide glass), each with That's it and Not it; each line's drop sits at its card's edge and speaks it at a tap. More lines turns to the next cards before drawing new lines. finder-test: 20 checks. The cards are blobs (Jordan: "The quotes gotta be in blobs"): each is drawn as a row of swelling lobes in the same goo as the drops, with the line's drop fused at its left and That's it / Not it as two buds on its right; it grows out of the drop as it appears.

Readfeed 235, the action rail (Jordan: "Add a ask about button… Put all these action blobs on a slidable rail… on the bottom of the screen"): every action is a blob on one rail along the bottom that slides sideways and runs off a narrow screen. At the lines: one That's it, one Not it, Closer, Further, More like this… (Same book, author, kind of book, time, kind, part, length, opening, words, mood, ending), More lines, Ask about… (the topics still open for the scope: library, some books, one book or part; Only some books… keeps to the books tapped), Ask more, A word in it. An action blob is dragged off the rail onto a quote blob (a finger lifts it up, a mouse any way) or tapped to pick it up (it rises, swells and glows, the quotes breathe) and then a quote is tapped; it flies into the quote, which answers: gold swell (That's it), shrink and sink (Not it), pulse (Closer), shiver and drift (Further), colour flash (More like this). A fresh copy grows back in its place on the rail. The words of a blob (rail or quote) move and scale with it. finder-test: 27 checks.

Readfeed 235, round quotes (Jordan: "I liked the quotes better roundish moving amorphous… look at 2 quotes side by side… holding down on a quote may increase the size", then "try 3 or 4… adjust the size with pinch"): each quote is a round, shapeless blob (a heart and seven lobes breathing on their own beats) that drifts on its own, with its words smaller and centred. 3 across on a phone, 4 on a wide screen; a pinch on the quotes (ctrl + wheel with a mouse) changes how many across (1–4 phone, 1–6 wide), remembered in `rf-finder-cols`. Held down, a quote swells toward the middle and the others' words fade; let go, it settles back. finder-test: 29 checks.

Readfeed 235, more (Jordan, 2026-12-11 evening):
- Every blob keeps its own beat ("dance to the beat of their own drum"): a quote's tempo comes from its length and its accents from its clauses; an action blob's from its name. The beat swells it, a wave runs round its edge, it sways on the bar (`drum()`).
- "? Find a line" in the home screen's top bar goes to the sorts and opens the finder (`.sq-find`).
- Blobs you type in: + Blob puts a blob among the quotes with a still text layer (contenteditable) over its pulsing body, kept in `rf-finder-notes` as it changes (the app's own keys type through their own frame, so blur alone is not enough). Dragged onto a quote it joins it (✎ under the quote, its colour fused into the quote's foot); onto another typed blob the two become one. New field opens a blank field; a tap there or + Blob adds a blob.
- Just ask (start screen): after each answer no lines are offered; the topics still open fill the screen as blobs, each holding the question it would put. Words typed into the Question narrow (Narrow to it, Enter) or lean (Lean to it); Broaden drops the newest step; Show lines when wanted.
- The path: every step that weighs the lines is kept (`st.ops`) and shown as blob chips up top; a chip tapped can be deleted, changed (asked again in place) or branched off from; ⎇ walks the branches. The weights are worked out again from the start (`recompute`).
- The Menu's top row has Chop Shop: it opens the whole notebook's Chop Shop (`chopGo` now asks for the whole notebook, since the light writing page has no Chop Shop; this also mends the Make rail's Chop Shop orb).
finder-test: 37 checks.

Readfeed 236, the finder's fuller asking (Jordan, 2026-12-12):
- The action rail tucks away behind a handle (▾/▴, remembered in `rf-finder-railoff`).
- Just ask: the field scrolls through every question it could put, best first, after the ways to pin it down (Sharpen, Separate = the leaders with their share, Only some books, A word, Narrow, Lean, Broaden, Show lines). Tapping the words under the Question opens the scope layer (Everything, What you want it for, The line itself, The book, The author; in a book: Where in the book), each with its count.
- Quote blobs are always draggable (one finger) and pinch-resizable (two fingers); a still finger held grows one for a look.
- Any action or answer blob put on any question blob answers it (That's it / Yes = yes, Not it / No = no, Closer / Sort of = sort of, Further = rather not, ×0.4). Pick-one questions also come as one yes-or-no question per option (books, authors, kinds of book, eras, sorts of sentence, parts).
- Several questions at once: in the usual game the next best few (from other subjects) stand under the question as question blobs, with That's it, Not it, Closer and Further on the rail; a tap asks one instead.
- Every book is typed: the finder's `genreOf` hook now reads the shelf's full typing (`unGenre`, UNITS.GENRE: novel, poem, play, treatise, lecture, textbook, law, policy, letter…), so "Other books" is all but empty.
- What you want it for (`USES`): 15 uses (a character's words, a speech from a play, a line of verse, a saying, what something is, an argument, a place or person painted, something that happened, a feeling, advice, a rule or right, a fact, a journey, a prayer, an opening line). Each belongs to its kinds of book, so the uses offered follow the books still in the running and change as answers come; answered, a use leans to its books (soft: ×0.35) and ranks the lines by their own words (`useScore`).
- Type your own: the box under the Question is there at every question. What is typed is read first as an answer (a kind of book, an author, a book, a year, a use or its words such as "dialogue", a sort of sentence; "not …" = no, "a bit …" = sort of); anything else narrows to the books that hold it.
finder-test: 46 checks.
