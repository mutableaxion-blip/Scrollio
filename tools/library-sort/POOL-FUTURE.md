# The pool, later

Jordan, 2026-12-08. Written down because it was thought through once and should not have to be thought through again.
Nothing here is built. Each piece says what of it is already on disk, so none of it has to start from nothing.

## What it is

The pool is built as a menu: descend a tree, emit a pick, filter the feed. Its nature is a portrait.

The same component, with the data source swapped, is a picture of the composition of a text. Point it at one chapter
and the drops resize to that chapter. Point it at the paragraph being written and it is a mirror. Nobody has to read
anything to see that their last five sentences were all Joined (and, but).

Under perfect conditions it is not a navigation widget at all. It is proprioception for language — the sense that
tells you where your limbs are without looking, which nobody has for their own prose. The full form is one frame
holding three portraits in the same visual grammar: the shape of everything the library holds, the shape of the book
in front of you, and the shape of the sentence you are writing. All drawn from the same 374 measured kinds, all
touchable, any drop opening either into reading it or into writing in it.

You would learn, by touch and without instruction, that English is mostly a handful of shapes; that your own writing
leans on two of them; that the author you admire leans on different ones; and that the difference is a thing you can
feel the weight of rather than a rule you were told.

No grammar book can do that, because no grammar book counted. This one did: 6,154,927 sentences, 6,559,331 clauses,
28,011,130 phrases, 307,502 words, every piece under a kind.

## The two gates

Both are the work of round 225, not of later.

1. **The numbers add up.** A drop that claims 7.0M inside a parent of 6.2M makes the whole picture a lie, and the
   magnificence is entirely a claim about truthfulness.
2. **A drop is readable before it is taken.** Otherwise it is a beautiful object nobody can learn from.

## The pieces, and what each already has

### One text's portrait, at any size
Point the pool at a chapter, a page, a paragraph, the sentence in hand.
On disk: the catalog's per-book form and act tallies; the Factory's live grammar counts while you type; every book's
own `.units.gzt` with each piece's rows.
Missing: **the kinds layer records how many books hold a kind, not which.** That one field is the gate on every
per-book, per-genre and per-chapter portrait, and on dimming a drop before it dead-ends. It is one column in the
walk kinds.js already does.

### Two pools side by side
Dickens' Statements beside Austen's. 1850 beside 1920. A textbook beside a novel. Stylometry a child can read by
looking at which disc is fattest.
On disk: 1,198 works, years in every meta, genre on 702 of them.
Missing: the per-book kind counts above, and a frame that holds two pools. The pool was never asked to hold two.

### The overlap as a drawing, not a defect
The chief count fixes the sizes by throwing co-membership away. Which kinds *share* pieces is a graph over 28 million
phrases, measured rather than asserted — and the pool is already a force layout, which is the natural drawing of a
graph. Today `relax()` only keeps discs from touching. It could place kinds that co-occur near each other, so position
carries meaning instead of packing.
On disk: nothing yet; the co-membership matrix is one extra tally in the same walk that computes `chief`.

### Subjects, not grammar
The subjects system has 222 answers to "what is it about?" and no layer behind it. A pool whose drops are subject
matter is the version a general reader would actually want: a map of what 1,198 books are about, touchable.
On disk: `library-meanings.units.gzt` — every WordNet sense of every word. Reported to cover most noun phrases.

### Who speaks
Drops that are speakers, crossed with the 54 speech acts — commands, promises, reports — is a map of a novel's social
world. That is not grammar at all, and the pool is the only surface in the app that could draw it.
On disk: the cast files from the voice reads, 272 books, 185,142 judged rows. And the acts partition the library
exactly: one act per sentence, 54 labels, summing to 6,154,927 with nothing left over — the only axis in the app whose
drops add up without being made to.

### The writer's door
A pick is a filter on what you read. The same pick could be a constraint on what you write next — give me this shape —
and the Weaver's keys and the suggestion line already do the fetching. That door was never cut.

### An entrance that does not begin with a word
Size, hue, position. It is the one part of the app that does not require reading to operate. For a pre-literate or
dyslexic reader that is an entrance to 123 million words.

## On truth

The pool's claim on a reader is that the picture is measured. So every number it draws owes an answer to: how it was
earned, over what, under what conditions, for whom it is true, how long it stays true, and how far it can be carried.
Four things on disk make a count mean less than it appears to, and the picture should say so where it shows them:

- **16.19% of the library's sentences are copies of another.** Headings are 86.59% copies. A count of places is not a
  count of lines.
- **Two of the 1,198 books are the app's own data files.** The dictionary is 14.97% of the second-largest catch-all.
- **The gem is confidence in the speech act, not in the cut** — so the absence of an example on a card is usually not
  doubt about the piece. A heading has no act to be sure about.
- **A kind's count is a claim about the kinds, not about the text.** Four surfaces read the layer independently and
  can disagree. One shared module, or the number means four things.
