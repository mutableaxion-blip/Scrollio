# Chapter mode in the Chop Shop: the buildable spec

Leeriana v0.511. This one file says everything needed to build Chapter mode again from nothing: the tokens, the parts on the page, the rule that tells the three surfaces apart, the gestures, the hooks into the Chop Shop, the way in from outside, and the checks that prove it.

The code is live in the writing page, `android/app/src/main/assets/leeriana.html`, block `lr-v467` (the Chop Shop, root `#lrwv`, API `window.LeerianaWeaveLayer`). Read it with:

    node tools/leeriana/blocks.js get android/app/src/main/assets/leeriana.html lr-v467 > /tmp/lr-v467.js

Chapter mode is the part between `v0.509 · Chapter mode` and `function closeCard()`, plus the hooks listed in section 11.

## 1. What it is

The Chop Shop has two reading modes, chosen on a bar under the header: **Page** (the view of before) and **Chapter**.

Chapter mode changes the container and nothing else. It inherits every Chop Shop convention unchanged:

- the header with the name, Live, the search, the move tool, the settings and the close button;
- the level buttons Word, Phrase, Clause, Sentence;
- the kind chips (the filter bar);
- the book strip with the book's title and its part number;
- the legend;
- the marks: word underlines, phrase ties, clause brackets, sentence frames;
- the sheet of a tapped piece;
- the map at the right edge, which is the thumb scrub bar.

The name on the page is **Chop Shop** (`CFG.T.title`). The words "the Factory" are gone from everything the page shows. A name stored from before ("Thee, Factory", "The Factory", "Chopshop") is read as the default and shows the new name.

## 2. The screen

    ┌──────────────────────────────────────────────┐
    │ Chop Shop ▾   ◉ Live   find …    ✥   ⚙   ✕  │  header (.hd)
    │ [ Page | Chapter ]        ‹ chapter 2 of 12 › │  mode bar (.md)
    │ Word  Phrase  Clause  Sentence                │  levels (.lv)
    │ kind chips …                                  │  filter bar (.fm)
    │ Book title · part 3 of 9                      │  book strip (.bkn)
    ├──────────────────────────────────────────────┤
    │ · · · · · · · · dead zone · · · · · · · · · · │  ┐
    │ ·Ⓒ────────── CHAPTER II  4 / 31 ─────────Ⓒ ┃ │  │
    │ · │                                        │┃ │  │
    │ · │   ┌── one sentence, in its frame ──┐   │┃ │  │  stage (.bd)
    │ · │   │  words, ties, brackets         │   │█ │  │  box = 0.8 of it
    │ · │   └────────────────────────────────┘   │┃ │  │  ┃ = scrub bar
    │ · │                                        │┃ │  │
    │ · └────────────────────────────────────────┘┃ │  │
    │ · · · · · · · · dead zone · · · · · · · · · · │  ┘
    ├──────────────────────────────────────────────┤
    │ legend                                        │  (.lg)
    └──────────────────────────────────────────────┘

Three surfaces take touch on the stage:

| surface | where | what a gesture does |
| --- | --- | --- |
| the box | the chapter box in hand | moves the sentence feed |
| the dead zone | the stage outside the box and off the scrub bar | takes the whole stack to another chapter |
| the scrub bar | the map's own rectangle at the right edge | sets the place in the chapter |

## 3. The tokens: `CFG.CHAPTER`

Every amount, rule and word of the mode. Nothing in the code is a bare number.

    CHAPTER: { ON: true,
      /* the chapter box */
      BOX: 0.8, BOX_OF: 'stage',
      BOX_MIN: 160, BOX_W_MIN: 200, ZONE_MIN: 24,
      SIDE: 22, SCRUB_ROOM: 30, CENTRE: true,
      GAP: 0.03, GAP_MIN: 16, GAP_CLEAR: 6,
      BORDER: 1.5, FILL: 0.05, INK: '',
      FLOURISH: true, FLOURISH_Z: 1.15,
      LOGO: { KIND: 'c', R: 1.1, RING: 0.11, INNER: 0.82, INNER_W: 0.045, LETTER: 1.2, HALO: 2,
              MARK: { ON: true, INK: '#9c2b22', X: 0.069, W: 0.15, TOP: -0.4, END: 0.27, NOTCH: 0.095 } },
      FRAME: 'always', FRAME_OFF: 0.55,
      PAD: { T: 34, B: 14, X: 2 }, DIM: 0.5,
      /* the chapters */
      HEAD_RE: /^(chapter|book|part|volume|canto|act|scene|stave|letter|section)\b[\s.:]*([0-9]+|[ivxlcdm]+\b|the\s+\w+|[a-z]+(-[a-z]+)?)\b/i,
      HEAD_MAX: 80, HEAD_TAGS: /^H[1-6]$/, HEAD_IN_FEED: false,
      SECTION: 40, SECTION_OVER: 1.5,
      CARRY: 4000, PARTS: true, WRAP: false, REMEMBER: true,
      /* the sentence feed */
      SLOP: 8,
      FLICK: 0.45, FLICK_MIN: 24, V_MS: 90, V_STALE: 70,
      SNAP_MIN: 170, SNAP_MAX: 460,
      GLIDE: 110,
      PAGE: 0.85, TALL: 8,
      FLOW: false,
      WHEEL: 1, KEYS: true, AUTO: false,
      FILL_K: 3, KEEP: 14, DRAW_M: 0.6,
      /* the dead zone */
      TAP: 'next',
      HOP: 0.16, HOP_FLICK: 0.4,
      HOP_MS: 360, BACK_MS: 200, WHEEL_MS: 420,
      /* the scrub bar */
      SCRUB: { ROW_MAX: 0, THUMB_MIN: 16, CLEAR: 4 },
      T: { bar: 'Reading mode', page: 'Page', chapter: 'Chapter', of: 'chapter %1 of %2',
           prev: 'The chapter before', next: 'The next chapter', count: '%1 / %2',
           sect: 'Section %1', whole: 'The whole page', opening: 'Opening', cont: '%1 · continued',
           first: 'The first chapter: none before it', last: 'The last chapter: none after it',
           only: 'One chapter here: nothing to hop to',
           end: 'The chapter ends here · outside the box: the next chapter', start: 'The chapter begins here',
           on: 'Chapter mode · flick: the next sentence · outside the box: the next chapter', off: 'Page mode' } }

| token | unit | meaning |
| --- | --- | --- |
| `ON` | flag | false removes the mode bar and the mode |
| `BOX` | share | the box's height as a share of `BOX_OF` |
| `BOX_OF` | `'stage'` or `'screen'` | the reading area between the bars and the legend, or the whole window (then kept inside the reading area) |
| `BOX_MIN`, `BOX_W_MIN` | px | the box is never lower or narrower |
| `ZONE_MIN` | px | the dead zone kept over and under the box at least |
| `SIDE` | px | the dead zone's width beside the box |
| `SCRUB_ROOM` | px | the room at the right when the scrub bar shows: the bar and a strip of dead zone beside it |
| `CENTRE` | flag | the left margin equals the right, so the box stands in the middle |
| `GAP`, `GAP_MIN`, `GAP_CLEAR` | share, px, px | the gap token, see section 5 |
| `BORDER`, `FILL`, `INK` | px, opacity, colour | the border as a sentence frame's; `''` is the statement ink of the look in use |
| `FLOURISH` | flag | a mark on both top corners of the border; false: none |
| `LOGO.KIND` | `'c'` or `'seal'` | the mark: a C in Old English letters in a circle, or the sentence seal (`FLOURISH_Z` times the sentence's own, shown when the settings show the seals) |
| `LOGO.R` | factor | the circle's radius, in sentence seal sizes |
| `LOGO.RING`, `LOGO.INNER`, `LOGO.INNER_W` | shares of the radius | the ring's width; the fine inner ring's radius and width |
| `LOGO.LETTER`, `LOGO.HALO` | share, px | the letter's height as a share of the radius; the paper kept clear round the circle |
| `LOGO.MARK.ON` | flag | the stroke down the middle of the C is a bookmark; false: the plain letter |
| `LOGO.MARK.INK` | colour | the bookmark's ink; `''` is the letter's own |
| `LOGO.MARK.X`, `W`, `TOP`, `END`, `NOTCH` | letter heights, from the letter's middle | the ribbon's left edge, its width, its top (under the flag), its foot, and how deep the foot is notched |
| `FRAME`, `FRAME_OFF` | `'always'` or `'level'`, opacity | every sentence stands in its frame; with the Sentence level off the frame shows at `FRAME_OFF` |
| `PAD` | px | room inside the box: over the feed (the chapter's name stands there), under it, at its sides |
| `DIM` | opacity | a box not in hand |
| `HEAD_RE`, `HEAD_MAX` | rule, chars | a line this short that reads so opens a chapter |
| `HEAD_TAGS` | rule | so does a heading element of the page |
| `HEAD_IN_FEED` | flag | false: the head line names the box and is not a sentence of the feed |
| `SECTION`, `SECTION_OVER` | sentences, factor | a text with no heads and more than `SECTION × SECTION_OVER` sentences is cut into sections |
| `CARRY` | lines | how far back a book's part looks for the name of the chapter it begins inside |
| `PARTS` | flag | past a part's last chapter comes the next part of the book |
| `WRAP` | flag | no wrap from the last chapter to the first |
| `REMEMBER` | flag | a chapter keeps its place while the text is open |
| `SLOP` | px | a press is a drag once it has moved this far |
| `FLICK`, `FLICK_MIN` | px/ms, px | let go this fast after this much travel: a snap |
| `V_MS`, `V_STALE` | ms | the speed is taken over the last `V_MS`; a finger that rested `V_STALE` has none |
| `SNAP_MIN`, `SNAP_MAX` | ms | the snap's time is kept between these |
| `GLIDE` | ms | a slow release coasts `speed × GLIDE` and stays; 0 stops dead |
| `PAGE`, `TALL` | share, px | a sentence taller than the view by `TALL` turns `PAGE` of the view a flick |
| `FLOW` | flag | false: a flick past the chapter's last sentence stays in the chapter |
| `WHEEL`, `KEYS`, `AUTO` | factor, flag, flag | the wheel's amount; the arrow keys; long lines never slide by themselves here |
| `FILL_K`, `KEEP`, `DRAW_M` | slides, slides, share | lazy slides, see section 9 |
| `TAP` | `'next'` or `'side'` | a tap in the dead zone: always the next chapter, or over the box the one before |
| `HOP`, `HOP_FLICK` | share, px/ms | a dead zone drag let go after `HOP` of the box's height, or this fast: a hop |
| `HOP_MS`, `BACK_MS`, `WHEEL_MS` | ms | the hop's time, the way back's, the least time between two hops by wheel |
| `SCRUB.ROW_MAX` | px | 0: the rows fill the bar; a number caps a row's height |
| `SCRUB.THUMB_MIN`, `SCRUB.CLEAR` | px | the thumb's least height; the bar begins this far under the corner logo |
| `T` | words | every word the mode shows |

The stored setting is `ST.chapter` (false at first), kept with the Chop Shop's other settings under `leeriana.chopshop.v1`.

## 4. The parts on the page

    #lrwv.chap
      .hd                      header (unchanged)
      .md                      mode bar
        .sg  [data-do="md:page"]  [data-do="md:chapter"]
        .cn  [data-do="ch:prev"]  <b>chapter 2 of 12</b>  [data-do="ch:next"]
      .lv .fm .bkn             levels, kind chips, book strip (unchanged)
      .bd                      the stage: no scroll of its own, moved by the code alone
        .chs                   the stack
          section.chb[data-ch] a chapter box; .cur is the one in hand
            svg.chf            the border and the logo on both top corners (g.chlogo: circles, path.chbm, path.chlc)
            .chh               <b>chapter's name</b> <i>4 / 31</i>
            .chv               the feed's view (clips, scrolled by the code)
              .chl
                .chsl          a slide: one sentence, centred when shorter than the view
                  .wvp[data-p][data-si]   the page view's own paragraph element
                    .wvs       the page view's own sentence, built by sentHtml()
      .mpm                     the map = the scrub bar (a sibling of .bd; .mr rows, .mf thumb)
      .lg                      legend (unchanged)

A slide holds a `.wvp` with one `.wvs`. Those are the page view's own elements, so the page view's own drawing code draws every mark inside the active sentence frame with no change.

Style rules, all under `#lrwv`:

    .md{display:flex;align-items:center;gap:8px;padding:3px 10px 1px;font:600 12px system-ui}
    .live .md{display:none}
    .md .sg{display:flex;border:1px solid rgba(176,138,58,.6);border-radius:9px;overflow:hidden;background:#fffaf0}
    .md .sg [data-do]{padding:4px 13px}  .md .sg [data-do].on{background:#3b2a0e;color:#fdf6e4}
    .md .cn{flex:1 1 auto;display:flex;align-items:center;justify-content:flex-end;gap:6px}
    .chap .bd{overflow:hidden;padding:0;position:relative;touch-action:none;overscroll-behavior:none}
    .chs{position:relative;box-sizing:border-box;padding:var(--chband) 0}
    .chb{position:relative;width:var(--chw);height:var(--chbh);margin:0 0 var(--chgap) var(--chleft);opacity:var(--chdim);transition:opacity .2s}
    .chb:last-child{margin-bottom:0}  .chb.cur{opacity:1}
    .chb svg.chf{position:absolute;left:0;top:0;overflow:visible;pointer-events:none}
    .chb .chh{position:absolute;left:0;right:0;top:0;height:var(--chpt);display:flex;align-items:center;justify-content:center;gap:8px;padding:3px 40px 0;pointer-events:none;white-space:nowrap}
    .chb .chv{position:absolute;left:var(--chpx);right:var(--chpx);top:var(--chpt);bottom:var(--chpb);overflow:hidden;touch-action:pan-x;
              mask-image:linear-gradient(180deg,transparent 0,#000 10px,#000 calc(100% - 10px),transparent 100%)}
    .chap.lines .chv .wvc{touch-action:pan-x}
    .chb .chsl{box-sizing:border-box;min-height:var(--chvh);display:flex;flex-direction:column;justify-content:center}
    .chb .chsl > .wvp{margin:0;flex:none}
    @media (max-width:400px){ the header tightens and the name stands on two lines rather than be cut }

Touch-action: the stage is `none`, the feed's view and the clause lines inside it are `pan-x`. So a vertical swipe always reaches the pointer handlers, and a sideways pan on a long line still slides the line natively, as in the page view.

## 5. The layout

`chGeo()` reads the stage's width `W` and height `H` and the tokens:

    base  = BOX_OF == 'screen' ? window height : H
    bh    = round(max(BOX_MIN, min(BOX × base, H − 2 × ZONE_MIN)))      the box's height
    right = map shown ? max(SIDE, SCRUB_ROOM) : SIDE
    left  = CENTRE ? right : SIDE
    bw    = max(BOX_W_MIN, W − left − right)                            the box's width
    gap   = max(GAP_MIN, round(GAP × H), logo's rise + GAP_CLEAR)       the gap token
    band  = (H − bh) / 2                                                the dead zone over and under the box (to the half pixel)
    vh    = max(40, bh − PAD.T − PAD.B)                                 the feed's view

`chLayout()` writes them to the stack as `--chband --chw --chbh --chgap --chleft --chvh --chpt --chpb --chpx --chdim`.

Box `i` is in the middle when the stage's `scrollTop` is `i × (bh + gap)` (`chTop`).

**The gap token.** Two stacked boxes are never closer than `GAP_MIN`. The gap is also never less than the corner logo's rise above the border plus `GAP_CLEAR`. The rise is measured from the drawn logo (`getBBox`), so a larger logo widens the gap by itself. Adjacent borders never meet, on any screen width.

**The border.** `chFrame()` draws the box's border with the sentence frame's own outline function (`contour`), in the statement ink, `BORDER` wide over a wash of `FILL`. The stone skin's chisel filter applies as it does to a sentence frame.

**The logo.** Both top corners of the border carry the chapter's logo: a C in Old English letters in a circle (`chLogo()`, `LOGO.KIND: 'c'`). The circle is centred on the corner. From the outside in: a halo of paper, the ring in the border's ink over a paper fill, a fine inner ring, the letter in the border's ink. The letter is the same on both corners and is never mirrored.

The letter is drawn from its own outline (`CH_C`, a path in a box 1 high centred on 0 0, placed with `translate(x,y) scale(r × LETTER)`), so the page needs no font file. The outline is the C of the typeface Manufacturing Consent, Copyright 2019 The Manufacturing Consent Project Authors, under the SIL Open Font License 1.1. The licence's text is beside the page: `android/app/src/main/assets/licenses/OFL-Manufacturing-Consent.txt`.

**The bookmark.** The thin stroke that comes down the middle of the C is drawn as a bookmark (`LOGO.MARK`): a ribbon that hangs from under the letter's flag and ends in a foot cut to two points, clear of the letter's own foot. Two paths share one transform: first the ribbon (`path.chbm`, built by `chRibbon()` from the tokens, five points), then the letter without that stroke (`CH_CB`, `path.chlc`) over it, so the ribbon's top is hidden by the flag. `MARK.ON: false` draws the whole letter (`CH_C`) and no ribbon.

`LOGO.KIND: 'seal'` puts the sentence seal there instead (`chSeal()`, the right one mirrored), as the first build of v0.509 did.

**80 percent.** `BOX: 0.8` is of the reading area, not of the window: the header, the bars and the legend leave less than 80 percent of the window. `BOX_OF: 'screen'` asks for 80 percent of the window and is then kept inside the reading area.

## 6. The chapters

`chFind()` makes the list `CH.list = [{ t, p0, p1, s: [[paragraph, sentence], …] }]`.

1. A line of at most `HEAD_MAX` characters that matches `HEAD_RE` opens a chapter. This is Readfeed's own rule.
2. So does a line that sits in a heading element of the note (`HEAD_TAGS`).
3. The head line names the box. It is not a sentence of the feed (`HEAD_IN_FEED: false`).
4. A head with nothing under it ("Book One" over "Chapter I") joins the name of the chapter after it: "Book One · Chapter I".
5. The text before the first head is a chapter of its own, named "Opening" in a book and "The whole page" in a note. In a book's part that begins inside a chapter it is named "<that chapter> · continued"; the name is read from the book's text before the part (`chCarry`, at most `CARRY` lines back).
6. A text with no head is one chapter. If it has more than `SECTION × SECTION_OVER` sentences it is cut into sections of `SECTION` sentences, at a paragraph's end when one comes before `SECTION × SECTION_OVER`.

A book is shown a part at a time, as in the page view. Hopping past a part's last chapter opens the next part at its first chapter. Hopping back past the first opens the part before at its last chapter (`CH.land`). The book strip keeps showing the book's title and the part number.

## 7. The three surfaces and the hit-test

This is the rule that keeps the chapter hop alive. A point of the stage belongs to exactly one surface:

    function chZone(x, y) {
      if (!chIs()) return '';
      var r = stage.getBoundingClientRect();
      if (x < r.left || x >= r.right || y < r.top || y >= r.bottom) return '';
      var m = MP.el;                                   // the scrub bar
      if (m && !m.hidden) { var mr = m.getBoundingClientRect();
        if (x >= mr.left && x < mr.right && y >= mr.top && y < mr.bottom) return 'scrub'; }
      var b = chBox();                                 // the box in hand
      if (b) { var br = b.getBoundingClientRect();
        if (x >= br.left && x < br.right && y >= br.top && y < br.bottom) return 'box'; }
      return 'dead';
    }

Rules:

1. **The scrub bar is its own rectangle and no more.** It has no enlarged touch slop. A press one pixel beside it, above it or below it is the dead zone's.
2. **The scrub bar never listens on the stage.** Its listeners are on the bar's element only, which is a sibling of the stage. The stage's handler ignores a press whose zone is `'scrub'`. Neither can take the other's press.
3. **A gesture belongs to the surface it began on.** The pointer is captured on that surface. A dead zone drag that crosses the scrub bar or the box is still a chapter drag. A feed drag that leaves the box is still a feed drag. A scrub that leaves the bar is still a scrub.
4. **The dead zone is everything else on the stage.** That is the bands over and under the box, the strip at its left, the strip between the box and the scrub bar, and the gap over and under the bar.

`SCRUB_ROOM` leaves a strip of dead zone beside the bar, so the right edge is not all bar.

## 8. The gestures

All of it is pointer events on the stage (`chDown`, `chMove`, `chUp`, `chCancel`). No native scrolling takes part, so the two ways of the feed cannot fight.

### The sentence feed (a press that begins in the box)

    down    remember the place, stop any animation
    move    under SLOP: nothing yet
            more sideways than upright: the line's own sideways slide; the feed stays
            else: capture the pointer; the feed follows the finger one to one
    up      v = the finger's speed over the last V_MS (0 if it rested V_STALE)
            |v| ≥ FLICK and travel ≥ FLICK_MIN   → snap to the next frame (finger up), or the one before (finger down)
            else                                 → stay; coast v × GLIDE first
    tap     no move past SLOP: the word's own tap (its sheet opens)

- **Flick = snap.** The feed goes to the nearest snap point in the flick's direction, one frame a flick, however hard the flick. The time is `3 × distance / speed`, kept between `SNAP_MIN` and `SNAP_MAX`, eased out (cubic), so it leaves at the finger's speed.
- **Slow drag = scroll.** The feed stays exactly where the finger left it, between two frames if need be.
- **The gesture decides.** There is no toggle.
- **Nothing moves by itself.** No timer, no auto-advance, no auto-centre after a slow drag. Long lines do not slide by themselves either (`AUTO: false`).
- **Snap points.** Each slide's top. A sentence taller than the view by `TALL` also has points every `PAGE` of the view, and its end, so a flick turns a page of it.
- **The chapter's end.** A flick past the last sentence stays, with one hint (`T.end`). The next chapter is the dead zone's job (`FLOW: false`).
- **Wheel:** scrolls the feed continuously. **Keys:** ↓ ↑ PageDown PageUp Space step a frame.
- **Reduced motion:** every animation becomes a jump.

### The dead zone (a press that begins there)

    tap                       → the next chapter (TAP 'side': over the box, the one before)
    drag                      the whole stack follows the finger
    let go far or fast        → drag up: the next chapter; drag down: the one before
       far  = |dy| ≥ HOP × box height
       fast = |v| ≥ HOP_FLICK and |dy| ≥ FLICK_MIN
    let go short and slow     → the stack goes back (BACK_MS)

A hop takes `HOP_MS`. It bypasses the sentence feed: the chapter in hand keeps its place (`REMEMBER`), the new one opens at its own remembered place or its first sentence. Past the last chapter comes the book's next part, or a hint (`T.last`). The mode bar's ‹ › do the same, and so do → ← and a wheel over the dead zone.

### The scrub bar

The map at the right edge, as in the page view, with new contents:

- its rows are the sentences of the chapter in hand, top to bottom, filling the bar (`mapDraw`);
- the bar begins under the corner logo (`chBarIn`) and ends at the box's foot;
- the thumb is one continuous indicator: `p = i + part of sentence i above the view's top`, laid evenly over the rows (`chThumb`). It tracks the whole chapter, not the sentence;
- a press or a drag on it sets the feed to that place, between two sentences as readily as on one (`chScrubTo`).

## 9. Slides and drawing

- `chFeed(ci, k, off)` makes one empty slide a sentence and scrolls to slide `k`.
- `chFill(ci, k)` gives the slides within `FILL_K` of `k` their sentence. A slide filled above the screen changes heights above; the scroll is paid back by the same amount (`chShift`), also inside a running gesture or animation, so nothing on the screen moves.
- Slides further than `KEEP` are emptied and keep their height.
- `chNear()` pre-builds the feeds of the chapters next to the one in hand, since they show at the stage's edges and ride in on a drag. Others let theirs go.
- `chLive()` returns the `.wvp` elements on the stage and `DRAW_M` of the view round them. The Chop Shop's `live()` returns this list in Chapter mode, so the page view's packing, measuring and drawing code (`drawLines`, `draw0`) works on them as on paragraphs.
- `chTick()` runs after every feed move: fills, records the place `CH.at = { ci, k, off }`, writes "k / n" in the box's head, moves the thumb, asks for a draw.

A chapter of 147 sentences holds 7 filled slides at a time.

## 10. State

    CH = { list, cur, key, at, g, a, geo, over, under, fk, land, wt, sr, fed, told, mem, gen, ro, k, p }

`list` the chapters. `cur` the one in hand. `key` the text in hand (`'p'`, or `'b:<book>:<part>'`). `at` the place. `g` the gesture in hand `{ id, z, el, x, y, st0, mode, pts }`. `a` the animation in hand. `geo` the layout. `over` and `under` the logo's rise and drop. `fed` which chapters have a feed. `mem` the place of each text. `land` where to land after a part turn.

## 11. The hooks into the Chop Shop

Everything else is the Chop Shop's own code. The hooks:

| where | what |
| --- | --- |
| `CFG` | `CFG.CHAPTER`; `CFG.T.title: 'Chop Shop'`, `CFG.T.was` the old names; `CFG.MG.ON` |
| `ST` | `chapter: false` |
| `build()` | the `.md` markup after the header; `chWire(.bd)`; the capture scroll listener calls `chScrolled` for a `.chv` |
| `act()` | `md:page`, `md:chapter` call `chMode`; `ch:prev`, `ch:next` call `chHop`; `map` calls `chRelayout` |
| `paraHtml()` | the sentence's markup split out as `sentHtml(S, pi, si)` |
| `render()` | in Chapter mode: class `chap` on the root, then `chRender(bd)` in place of the paragraphs |
| `live()` | returns `chLive()` in Chapter mode |
| `draw0()` | calls `chFrames(true)` |
| sentence frame opacity | wrapped in `chSOp()`: the frame always shows (`FRAME: 'always'`) |
| `autoGo()`, `autoTick()` | do nothing in Chapter mode |
| `mapDraw()` | rows from `CH.list[CH.cur].s`; the bar's top from `chBarIn()`; row height from `SCRUB.ROW_MAX` |
| `mapFrame()`, `mapGo()` | call `chThumb()`, `chScrubTo(y)` |
| `closeCard()` | re-centres the stack (`chCentre`) |
| `findGo()` | `chReveal()`: the found piece's chapter into the middle, its sentence onto the screen |
| `mvEdge()` | the move tool's edge scroll works on the feed's view |
| `bkShow()` | the stage goes to `chTop(CH.cur)` |
| resize | `chRelayout()`; a `ResizeObserver` on the stage does the same |
| Live | Chapter mode waits while Live holds the page; choosing Chapter turns Live off |
| `close()` | stops the animation and the gesture |

The magnifying glass is out of the Chop Shop: `CFG.MG.ON` is false, so the header has no glass button, the settings have no glass rows, and a hold on a line magnifies nothing. `MG.ON: true` brings it back as it was.

## 12. The way in from outside

    window.LeerianaWeaveLayer.chapter = {
      on(v)       // v given: turn the mode on or off. Returns whether it is on.
      hop(d)      // d < 0 the chapter before, else the next. Returns whether it moved.
      go(i, k)    // chapter i at sentence k, at once
      zone(x, y)  // 'scrub' | 'box' | 'dead' | ''
      state()     // { on, asked, cur, n, titles, counts, sents, k, at, p, st, max, vh, stage, stageTo,
                  //   geo, over, anim, press, filled, drawn, fed, box, bar, stageRect, thumb }
    }

`LeerianaWeaveLayer.state().chapter` is the same `state()`.

## 13. Building it

    PAGE=android/app/src/main/assets/leeriana.html
    node tools/leeriana/blocks.js get $PAGE lr-v467 > /tmp/lr-v467.js
    # edit /tmp/lr-v467.js
    node --check /tmp/lr-v467.js
    node tools/leeriana/blocks.js put $PAGE lr-v467 /tmp/lr-v467.js
    node tools/leeriana/blocks.js map $PAGE tools/leeriana/BLOCKS.md

Order of work when building from nothing:

1. Add `CFG.CHAPTER` and `ST.chapter`. Add the mode bar and its two actions. Nothing else changes yet.
2. Split `sentHtml` out of `paraHtml`. Check the page view is the same.
3. Write `chFind`. Check the list on a note with headings, a note without, a long note, and a book.
4. Write `chGeo`, `chLayout`, `chRender`, `chFeed`, `chFill`. Hook `render()` and `live()`. The boxes now show, with marks.
5. Write `chFrame`, `chLogo`, `chFrames`, and the gap rule.
6. Write `chZone` first, then `chDown`, `chMove`, `chUp`, `chCancel`. Run the hit-test checks (group 1 below) before any other gesture check.
7. Write `chFlick`, `chGlide`, `chAnim`, then `chHop`, `chShow`, `chCentre`.
8. Hook the map: `mapDraw`, `chThumb`, `chScrubTo`.
9. Hook the rest of section 11. Run every check.

## 14. The checks

`node tools/leeriana/chapter-test.js` runs 66 checks in a real browser with touch input (Playwright; `VW`, `VH` set the screen, `ONLY=zone,feed,hop,scrub,look,modes,book` picks groups). All pass at 412×900, 360×740 and 320×568.

| group | checks |
| --- | --- |
| 0 | the mode bar turns the mode on; the name reads "Chop Shop"; levels, chips and legend are there |
| 1 `zone` | first, the hit-test. The zone at eleven points: the bar's middle, one pixel left of it, the strip between box and bar, right over and right under the bar, the bar's last pixel, the bands, the left strip, the box's middle and its last pixel. The bar and the box do not overlap. A tap on the bar scrubs and does not hop. A tap in the strip beside the bar, right over it and right under it hops and does not scrub. A drag from the zone across the bar hops and the feed is not scrubbed. A drag from the bar into the zone scrubs and does not hop. A drag from the box into the zone moves the feed and does not hop. A drag from the zone into the box hops and the feed keeps its place. |
| 2 `feed` | a flick up snaps to the next frame; a second flick is one frame more, no further; a flick down snaps back; a slow drag scrolls by the finger and rests between frames; nothing moves by itself 2.5 s later; a slow drag let go while moving coasts a little and stops unsnapped; a flick from between frames lands on the next frame; a flick past the last sentence stays in the chapter; a tall sentence turns a page; the wheel scrolls the feed by its own amount; a flick that begins on a word snaps and opens no sheet; a sideways drag slides a long line and the feed stays; the magnifying glass is out; a quick mouse drag snaps as a finger does; a tap on a word opens its sheet with the word in sight; the sheet shut, the box is back in the middle |
| 3 `hop` | a tap in the bottom band is the next chapter at its first sentence; a tap in the top band too; at the last chapter a tap goes nowhere and the box stays in the middle; a drag down is the chapter before; a short drag goes back; a quick flick up is the next chapter; a chapter left earlier keeps its place; › on the mode bar hops and the bar says which chapter; a wheel in the zone hops |
| 4 `scrub` | the bar shows the chapter in hand, a row a sentence; half a frame scrolled puts the thumb half a row down; a drag down the bar runs the feed evenly to the end |
| 5 `look` | the box is 0.8 of the reading area, centred; the gap between stacked boxes is the token at least and clears the logo; the border is a sentence frame's with the logo on both top corners; the logo is a C in Old English letters in a circle on each top corner, the letter never mirrored; the stroke down the middle of the C is a bookmark, a ribbon with a notched foot, under the flag and clear of the letter's foot; one sentence a slide, framed, with its clause brackets, phrase ties and word underlines; the box names its chapter and counts its sentences |
| 6 `modes` | Page shows the page view at the same sentence; Chapter again is the same chapter and sentence; the search brings a piece's chapter into the middle and its sentence onto the screen; with Live on Chapter mode waits, with Live off it is back |
| 7 `book` | the strip names the book and its part; past the part's last chapter comes the next part at its first chapter; before the first comes the part before at its last chapter; a long chapter keeps only the slides near the screen filled |

Not checked by the suite: a real phone. Touch is sent to a desktop browser engine.

## 15. Choices made, and the token that changes each

| choice | token |
| --- | --- |
| The Chop Shop opens in Page mode; Chapter is one tap on the bar and is remembered. | `ST.chapter` |
| The box is 0.8 of the reading area. | `BOX`, `BOX_OF` |
| A tap anywhere in the dead zone is the next chapter. | `TAP: 'side'` makes a tap over the box go back |
| A flick past the chapter's last sentence stays in the chapter. | `FLOW: true` lets the feed run on |
| A sentence's frame always shows in Chapter mode. | `FRAME: 'level'` |
| The head line is the box's name, not a sentence. | `HEAD_IN_FEED: true` |
| A long text with no chapter lines is cut into sections of 40 sentences. | `SECTION: 0` keeps one chapter |
| The name is written "Chop Shop". | `CFG.T.title` |
