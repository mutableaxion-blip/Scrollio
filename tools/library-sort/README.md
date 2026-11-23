# The library sort (Readfeed 117)

How every sentence, clause, phrase and word of the books in `android/app/src/main/assets/works/` was sorted for the Weaver's four modes
(Word Weaver, Phrase Foundry, Clause Claimer, Sentence Seeker). Rules only, no AI: punctuation, word order, part-of-speech tags
(NLTK's averaged perceptron tagger) and an act lexicon. The act codes are the Weaver's own (`acts.json`, CONFIG.ACTS: Searle's five
acts A1–A5, their kinds and sub-kinds). Each unit carries a confidence gem 0–4.

    NLTK_DATA=… python3 sort_units.py <works> <out> acts.json [keys…]    # per book: <key>.units.gzt (+ counts, words)
    python3 patch_units.py <out> <works> acts.json                       # the A3/A5 second look; fresh counts
    python3 merge_units.py <out> <works> acts.json <dest>                # library-catalog.units.gzt, library-words.units.gzt

`<key>.units.gzt` (gzip): a JSON header line, then one line per sentence, base 36:
`start-delta,length,act+1,gem,form,paragraph | clauses rel,len,kind,act+1,gem;… | phrases rel,len,type;…`
Offsets count UTF-16 units into the book's own text, so a unit is a place in the book: nothing is copied.
Forms: d statement, q question, i command, e exclamation, f fragment, h heading. Clause kinds: M main, C joined, S subordinate,
R relative, Q quoted, T after the quote. Phrase types: N noun, V verb, P prepositional, J adjective, R adverb.
A phrase takes the act of its sentence. A word names an act (promise → A3.1) or leans to one (its sentences fall there more than
chance; the gem says how much).
