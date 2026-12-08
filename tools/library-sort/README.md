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

## The feed's own text (Readfeed 120)

The books hold all but two of the feed's quotes. What sits in no book is sorted too, as two works of their own beside the books:

    NLTK_DATA=… python3 sort_feed.py <index.html> <works> <out> acts.json   # rf-wordnet and rf-lines: <key>.txt.gzt and <key>.units.gzt
    python3 merge_units.py <out> <works> acts.json <dest>                   # again, so the catalog and the word list take them in

- `rf-wordnet`: the dictionary the word cards read from (Princeton WordNet 3.0 glosses). Every definition is one unit, its phrases and
  clauses inside it; its head word joins the word list even when no book uses it. A definition is sorted by rule as A1.6
  (Classifications / Identifications) with three gems: the sentence rules would misread it (a verb's gloss looks like a command).
- `rf-lines`: the feed's lines with no place in a book: quotes whose work is not on the shelf, the English glosses of quotes kept in
  another language, and the curated word cards' own definitions.

In such a work a head line stands above each entry (`amaze · verb`, or the feed entry's id) and a blank line between entries; a unit
covers the text line only, and Readfeed reads the head line to say where a unit comes from (UNITS.OWN). These works are counted in the
catalog and the word list but left out of the words' act leanings.

`held.py` names the words the Weaver never offers on their own (sexual, vulgar and slur words: a short list, and WordNet's own usage
marks). `library-words` carries them with an `x` in a ninth column and Readfeed keeps them out of the word rows and list (UNITS.HOLD);
the dictionary entries for them are left out of `rf-wordnet`. The books' own sentences, clauses and phrases are never changed.


## Commands that begin a sentence, and the same sentence in many places (Readfeed 126)

`rescue()` in `sort_units.py` is one more rule for sentences and clauses that open with a command the first reading missed, because the
tagger read the capitalised first word as a name or a noun ("Close the door.", "Wait here.", "Stop!"). The rule reads the line a second
time with its first word in lower case, then asks for a command's shape: a verb of the rule's own list followed by an object's first word,
or a particle in a line of three words at most, or the one word alone with "!" or ".". Guards keep labels ("NOTE 4."), addresses
("Believe me, …"), nouns that only look like verbs, subjunctives ("Be that as it may") and helping "have" out. A rescued line is sorted
A2.4 with two gems (three with "!" and a common verb): a rule's guess, never a full reading.

- `rescue_units.py <units dir> <works dir> acts.json [--dry report.json]` applies the same rule to a library that is already sorted,
  re-reading only the lines the rule can touch; `rf-…` works are left alone. Running it twice changes nothing the second time.
  Rebuild the catalog and the word list afterwards with `merge_units.py`.
- `repeat_units.py <works dir> <dest dir>` writes `library-repeats.units.gzt`: every sentence whose words (white space aside), act,
  gems and form stand in more than one place, as one group per line (`book.start,+step;book.start…`, base 36). Readfeed shows one
  piece for a group, with its count, and opens every place from that piece (UNITS.GROUPS). Sentences only: clauses and phrases are
  not grouped. Build it again whenever the units change.


## The closed word classes (Readfeed 138)

NLTK's perceptron tagger guesses a word it barely knows from the word's last letters, so a word can take the tag of a short word it ends like:
"forgive" (like "five") was tagged a number in 93 books, "honour" (like "four") and "alone" (like "one") too; "smooth" and "mother" (like "both",
"neither") a conjunction; "nightfall" (like "all") a determiner. Rare in one book, the guesses add up across the library into rows of their own in
`library-words`. `closed.py` keeps the closed classes (numbers, conjunctions, interjections, determiners, pronouns, prepositions) to their own
members: a number must be a number word or a figure; another closed class keeps its list, plus a word whose own most used tag is that class
(at least SHARE of its uses, MIN times). `merge_units.py` now leaves the other rows out of `library-words`; Readfeed applies the same lists when it
reads an older word list (UNITS.CLOSED), so the app is right without a new sort.

Still carried by the units: a phrase's type comes from the same tags, so a phrase can stand under a type because of one such guess. The next full sort
can apply `closed_ok` to each tagged token in `sort_units.py` (a number or closed-class tag outside the lists goes back to the tagger's open-class reading)
before the phrases are cut.


## The meaning layer (Readfeed 141)

`senses.py` reads `library-words` and WordNet 3.0 (NLTK's copy; run it with `NLTK_DATA` pointing at a private copy) and writes
`works/library-senses.units.gzt`: for each word, under the tag the books give it most, its commonest sense (by WordNet's usage counts), that sense's
domain under a plain name (feeling, thought, the body, places, time, movement, speech and writing …) and its chain of broader senses
(grief › sorrow › sadness › feeling). An adjective or adverb speaks through its noun (brave → courage). Readfeed's `unArrange` reads the layer to order
a pool of units by meaning and to name each unit's meaning. A near guess: a word's commonest sense is not always the sense a sentence uses.
WordNet 3.0 Copyright 2006 by Princeton University; its license is kept in the file's head.

    NLTK_DATA=/path/to/private/nltk_data python3 -I senses.py /path/to/private/nltk_data ../../android/app/src/main/assets/works/library-words.units.gzt ../../android/app/src/main/assets/works/library-senses.units.gzt

**A rebuild keeps what shipped (Readfeed 227, fix round 2).** Until then the layer was a different draw on every run: NLTK keeps a synset's
pointers in a set, so `hypernyms()`, `attributes()`, `derivationally_related_forms()`, `pertainyms()` and `similar_tos()` came back in an order
that followed Python's string-hash seed, and the script took the first of them. Two runs of the old script on today's word list, with
PYTHONHASHSEED 1 and 2, differ on 2,865 chains, 395 first senses and 218 domains, and give 96,189 and 96,183 words; the policies' first rebuild changed 7,388 chains of words that were already there
(woman › female instead of woman › adult, house › dwelling instead of house › building). Now each of those lists is sorted by name, and the
file is written with no name or time in its gzip header, so the same word list gives the same bytes under any `PYTHONHASHSEED`. And a
rebuild after new books is run with the previous layer and the previous word list (back them up before `add_units.py`):

    NLTK_DATA=… python3 -I senses.py <nltk> $W/library-words.units.gzt $W/library-senses.units.gzt --keep old-senses.gzt --keep-words old-words.gzt

`--keep`: every word the old layer has keeps its row byte for byte (domain and sense ids), the domain and sense lists are extended, not
renumbered, and a new word's senses take the old ids where the old layer has them (each old id's synset is found again from the chains it is
in: 47,870 of 48,512; the rest are left alone and a new word reaching one of them would get a new id). `--keep-words`: a word that had no row
and is read under the same tag as before still gets none. So only words that are new, or that the new books now use as another part of
speech, are worked out. Without `--keep` the script draws the whole layer afresh, now the same each time, but not the layer that ships:
over the current word list that would change 8,255 of the 96,183 chains, 1,457 first senses and 1,158 domains, and renumber every sense.
That is a change of its own, for its own commit, and has not been made.

## speakers.py (Readfeed 147)
Who speaks each sentence, for the Weaver's speaker filter (a book, or a series across books):
`python3 -I speakers.py <works dir> <books.json> <works dir>/library-speakers.units.gzt`
- plays: a paragraph opening with a name and a stop is that name's speech (short names, "Ham.", are given the book's longest name they begin);
- scripture (verses "11:4 …"): "X said unto them, …" gives the rest of the verse to X and the speech runs on until a verse turns to telling;
- prose: the words in quotation marks, named by the paragraph's own "said X" / "X said" outside them; unnamed speech stays unnamed.
A sentence goes to a speaker when the speech is most of it (or ends it); name forms merge ("Holmes" into "Sherlock Holmes"). 703 books: 641 prose, 59 plays, 3 scripture; 5,200 speakers.

### Readfeed 148: the prose speakers in sieves, scored
Prose is now read in sieves, after Muzny, Fang, Chang & Jurafsky (2017), "A Two-stage Sieve Approach for Quote Attribution":
1. the paragraph's own words of saying ("said Marilla", "Marilla said", "said he", "said I" for the narrator);
2. he/she: the subject of the telling just before, else the one of that gender speaking two turns back, else in the conversation;
3. a vocative ("Anne, …") answered in the next paragraph; 4. the turns of a conversation (two back, someone else between);
5. the subject of the paragraph's telling; 6. the one character named there.
Characters are gathered from the names said to speak and from titled names; "Mr. Darcy"/"Darcy", "Elizabeth"/"Elizabeth Bennet" join, "Miss Bennet"/"Elizabeth Bennet" do not;
gender comes from any title among a character's names, else from the pronouns after the names.
Scored with `eval_pdnc.py` against the Project Dialogism Novel Corpus (Vishnubhotla, Hammond & Hirst 2022, CC BY 4.0; 28 novels, 37,131 hand-marked quotations; not shipped):
| | quotations given a speaker | of those, right | right of all |
|---|---|---|---|
| Readfeed 147 (one rule) | 24.1% | 93.0% | 22.4% |
| Readfeed 148 (sieves, narrator counted) | 71.2% | 77.8% | 55.4% |
| · the book's own "said X" alone (✓ Named lines) | 25.0% | 94.4% | 23.6% |
The fourth column of library-speakers holds the sentences named by sieve 1 (and every play line, and scripture's own attributions): the Weaver's ✓ Named lines.

## quote-places.js (Readfeed 192)
Each quote of the feed keeps its place in its book (`SCROLIO.qpos` in `index.html`). The reader marks the quote there. When the texts changed in round 213, the places in 233 books were left off by a fixed amount, so 1,388 quotes were marked on the wrong words.
`node tools/library-sort/quote-places.js` reports; with `write` it moves each place to the quote's own words. Run it after any change to the texts.

## voices.js (Readfeed 193): who speaks each quote
A voice is the unit, not the author. Every quote of the feed has a voice set by reading the quote on its own page. `VOICES.md` holds the rules.
`voices.json` holds the answers: who, the sort of speaker, through whom, to whom, how sure, and a note. `voices-by-hand.json` holds the few settled by hand afterwards.
- `node tools/library-sort/voices.js batches <dir>` writes the reading sheets: each quote with the page around it, book by book. The sheets do not say what the feed believed before.
- `gather <dir>` checks the readers' answers and writes `voices.json`. `agree <dir>` compares a second reading. `kept` compares the speakers the feed kept before.
- `apply` writes every sure voice into `index.html` (the `VOICE_DATA` line). `report` counts.
- `node tools/library-sort/voices-test.js` checks the voice line in the browser (17 checks).

The first reading (Readfeed 193): 2,314 quotes, 21 readers, each blind.
| | |
|---|---|
| sure voices in the app | 2,305 |
| left with the old line (unsure, or two speakers in one quote) | 9 |
| a second blind reader, 232 quotes: same who | 97.4% |
| a second blind reader: same who and same sort | 96.1% |
| the 407 speakers the feed kept: same person | 401 |
| of the other 6, the page shows the kept speaker was wrong | 6 |

The nine disagreements of the second reading were all about the sort (a teller or a character; a narrator or the author), never about which person spoke in a dialogue.
The reading also found eight quotes that are a translator's or an editor's own words filed under the author: the sort `editor` was added for them.
"To whom" and the condition a page names are kept in `voices.json` and are not shown in the app yet.

## voice_read.py (Readfeed 194): who speaks each sentence, by reading the book
`speakers.py` finds speech by its quotation marks. That fails wherever a book marks speech another way, and it cannot tell who tells.
`voice_read.py` cuts a book into sheets and a reader reads each sheet in order. `VOICE-SHEETS.md` is the reader's rulebook.
- A sheet is about 150,000 characters, cut at a paragraph end. A mark `⟨n⟩` stands before every sentence, so an answer is a sentence number
  and nothing has to be found again in the text. The marks are the library's own sentence units.
- Each sheet carries the last pages before it, the headings it stands under and the names the book uses most.
- The answer has three parts. `BASE`: the voice that tells each stretch. `SPEECH`: every sentence that holds someone's words, with the
  speaker. `CAST`: each speaker's sort, and whether the words are told or quoted.
- The method does not look at quotation marks at all: double marks, single marks, a dash or none read the same.

    python3 -I voice_read.py sheets <works> <books.json> <key> <dir>      # the sheets of one book
    python3 -I voice_read.py gather <dir>                                 # check the answers, write <dir>/book.json
    python3 -I voice_read.py names <dir>                                  # the names used, and which the rules join
    python3 -I voice_read.py stops <works> <dir>                          # long speeches that stop before a long unspoken stretch
    python3 -I voice_read.py seams <works> <dir>                          # sheet seams where the telling voice changes
    python3 -I voice_read.py turns <works> <dir>                          # a run of one speaker that opens another speaker's turn
    python3 -I voice_read.py tells <works> <dir>                          # telling swallowed by a run of speech
    python3 -I voice_read.py untell <dir> <sheet:sentence> ...            # take those sentences out of the speech runs
    python3 -I voice_read.py shifts <works> <dir>                         # a reply with no tag inside one speaker's run
    python3 -I voice_read.py quiet <works> <dir>                          # tagged speech left with the telling voice
    python3 -I voice_read.py give <dir> <sheet:a[-b]> <who> [sort]        # hand those sentences to the one who says them
    python3 -I voice_read.py look <works> <dir> <sheet:sentence | @place> # the sentences around a place, each with its voice as read
    python3 -I voice_read.py quotes <works> <reads dir> <places.json>     # against the feed's quote voices (voices.js places)
    python3 -I voice_read.py keep <reads dir> voice-reads                 # every finished reading as voice-reads/<key>.json.gz
    python3 -I voice_read.py layer voice-reads <old layer> <new layer>    # write library-speakers.units.gzt from the kept readings
    python3 -I voice_read.py pdnc-sheets | pdnc-score …                   # the same for a novel of the gold corpus

Measured against hand-marked speakers (Project Dialogism Novel Corpus, CC BY 4.0), speeches whose speaker the corpus could name:
| | the rules (speakers.py) | read |
|---|---|---|
| Pride and Prejudice, whole, 1,270 speeches | 50.9% | 98.7% |
| A Handful of Dust, one sheet | 48.9% | 96.7% |
| Hard Times, one sheet | 72.3% | 96.1% |

Faults of the rule-made layer that the reading showed:
- 50 books mark speech with single quotation marks and got almost nothing (David Copperfield 91 sentences, Oliver Twist 17).
- Ulysses (a dash) and Le Morte d'Arthur (no marks) got 0. The Iliad got 42, all wrong.
- Hamlet got 1,689 of 3,219 sentences; 46 of the first clown's lines went to Hamlet; "France" stood for Francisco.
- The gospels gave words of Jesus to "Pharisees" and missed 709 sentences of speech.

Faults found in the reading itself, and what guards against them:
- A long speech cut short (the Sermon on the Mount closed a chapter early). `stops` lists every such place for a person to read.
  The rulebook now tells the reader to read on past the end of a long run.
- Names joined wrongly across sheets ("Jesus" into "Mary the mother of Jesus"). A name with a small word in it is a description and
  nothing is joined into it. A scripture joins spellings only. `<dir>/names.json` settles the rest by hand.
- Two readers of one book naming the telling voice differently (The Gospel of Buddha: "the narrator" on one sheet, the compiler on
  the next). `seams` lists every sheet seam where the telling voice changes, and the book's telling voices with their counts.
- A commentary printed between the verses given to the scripture (the Upanishads: 505 sentences of Swami Paramananda's). The rulebook
  now asks for a stretch for each; `quotes` showed it, because the feed's own reading of one quote named the commentator.
- A tale inside a frame read two ways (Heart of Darkness: Marlow as a speaker on one sheet, as the teller on the next). `seams` showed
  it; the rulebook now says the teller of a long tale is the telling voice.
- A scripture's own voice named four ways by eight readers (the Koran: "the Koran", "The Koran", "God", and "SAY:" as Muhammad's).
  The rulebook now names it. In `names.json` a name kept as `=X` is X, and where X tells that very sentence it is no speech at all.
- A run of one speaker carried over another's turn (the Analects: "Tsz-kung put to him the question, ..." inside sixty sentences of
  the Master; Tobit: the young man's answer given to the angel). `turns` lists every sentence inside a run that opens by naming
  another speaker with a word of speaking. Most of what it lists is right as read (a speaker telling what another said), so it is a
  list to read with `look`, not a mend: 2 true faults in 41 books.
- Telling swallowed by a run of speech (`"Good," ⟨n⟩I said. ⟨n+1⟩"Now go."` all given to the speaker; "Other sayings of the
  Master:--" as the Master's). `tells` lists, in a book that sets speech in marks, every sentence with no mark between a speech that
  closed and a speech that opens; `untell` takes the true ones out. 66 listed in 41 books, 58 true: about one spoken sentence in two
  thousand. A speech that quotes inside itself gives a false one now and then, so nothing is taken out unread.
- A surname alone joined to the woman of that name ("Watson", 396 sentences, into "Mrs. Watson", 8; "Toller" the groom into "Mrs.
  Toller"). The rules no longer join a lone surname into a Mrs., Miss or Lady.
- A reply with no tag given to the one who spoke before (Crime and Punishment: Raskolnikov's "Razumihin told me just now ..." inside
  Porfiry's long speech; Pride and Prejudice: three lines of Elizabeth and Darcy swapped; Holmes's "Pray continue your very interesting
  statement" given to his client). `shifts` lists, inside one run, a speech that closed, then a new paragraph opening a speech with
  no tag of its own; runs of a crowd, and runs inside a poem (a speaker opens each stanza with fresh marks), are left out. `give` hands the sentences to their speaker. About 52 listed in 59 books, 10 true (17 sentences handed back); 37 are left listed,
  right as read (a speaker going on in a new paragraph).
- A short name joined to a rare fuller one (Huckleberry Finn: "Jim", 388 sentences, into "Jim Turner", 4, a robber on the wreck).
  The rules no longer join a short name into a fuller one that it outnumbers fifty to one ("Kurtz" 39 and "Mr. Kurtz" 2 still join).
- Speech left with the telling voice because telling opens the sentence (The Strange Case of Dr Jekyll: "“Thank you, sir,” said
  Poole, and taking up his candle, he led Mr. Utterson back across the yard" read as the narrator; Pride and Prejudice: "he turned to
  his partner, and said, “Sir William's interruption ...”"). Readers took the rule "two speakers in one sentence: the one with
  more of the words" to count the telling too. The rule now says a sentence that holds someone's words is theirs, the telling only the
  tag. `quiet` lists sentences no run holds where a word of saying stands next to a quotation mark: 2,177 in 119 books. A mender for
  each book (a workflow, two at a time in six runs) read each one and gave it or left it: 1,456 given, 721 left as names, titles,
  terms, a few words quoted in the writer's own sentence, or a poet's own "I said" (left with the poem's voice in most books).
- One name for two people across a whole Bible (Saul the king, Saul of Tarsus). Not solved: the layer keeps one name for each book key.

Read so far (82 books): the nine of round 223 (King James Bible, Pride and Prejudice, Hamlet, David Copperfield, Ulysses, Le Morte
d'Arthur, The Iliad, The Republic, Seneca's letters) and the eighteen of round 224 (The Prophet, The Koran, The Dhammapada, The Gospel
of Buddha, the Apocrypha, The Analects, The Upanishads, Jesus the Son of Man, the Bhagavad Gita, The Madman, The Forerunner, Heart of
Darkness, Frankenstein, Tao Te Ching, the Yoga Sutras, Hebraic Literature, Little Women, Anne of Green Gables). In the eighteen the
sentences with speech went from 11,251 to 26,966. Of the feed's 413 quotes that lie in them, the two readings named the same voice
for 377 before the names and telling voices were settled by hand and for 410 after.
The fourteen of round 225: Gulliver's Travels, Flatland, Chinese Literature (Analects, Mencius, Shi King, Fa-hien, The Sorrows of
Han), The Imitation of Christ, Chuang Tzu, Great Expectations, The Importance of Being Earnest, Through the Looking-Glass, Emma, The
Picture of Dorian Gray, Candide, The Adventures of Sherlock Holmes, Jane Eyre, The Sign of the Four. Sentences with speech went from
19,847 to 39,979 (Gulliver, Flatland, Chinese Literature and the Imitation had none). Of the feed's 71 quotes in them the two
readings named the same voice for 67 before the names were settled and for 70 after; the one left is a sentence of Gulliver's with
two voices in it.
The eighteen of round 226: Moby-Dick, Huckleberry Finn, The Scarlet Letter, Frederick Douglass's Narrative, Pirke Avot, Meditations,
the Rubaiyat, Othello, Cymbeline, Lady Windermere's Fan, Utopia, The Odyssey, Pudd'nhead Wilson, Crime and Punishment, The Marriage
of Heaven and Hell, Songs of Kabir, Gitanjali, De Profundis. Sentences with speech went from 11,816 to 30,053 (Othello and Lady
Windermere's Fan had none, the Meditations none). Of the feed's 67 quotes in them the two readings named the same voice for 63 before
the names were settled and for 66 after; the one left is Mr. Dumby asking back Lord Darlington's words, which the feed files at the
echo. The text of Cymbeline lacks Acts III and IV (noted by its reader). 59 books are read, 149,227 sentences with speech.
The twenty-three of round 227, the speaking books with the most feed quotes for each sheet: Huxley's Aphorisms, Goethe's Maxims,
Pascal's Pensées, La Rochefoucauld's Maxims, Franklin's and Darwin's Autobiographies, Pierre Curie, Saint Augustine's Confessions,
the Narrative of Sojourner Truth, The Light of Asia, Lucretius, Pope's Essay on Man and Essay on Criticism, Shakespeare's Sonnets,
Wordsworth's Poems in Two Volumes, Keats, Dickinson, Dunbar, Traherne, Teasdale, Stray Birds, Ancient Nahuatl Poetry. These are
books mostly in one voice: sentences with speech went from 725 to 4,150. Of the feed's 201 quotes in them the two readings name the
same voice for 198; the three left differ only in scale (the feed files the urn's five words, the reading the poet's whole sentence).
82 books are read, 153,377 sentences with speech.
The thirty-seven of round 228, read twice as many sheets at once: The Conflict between Religion and Science, Up from Slavery,
Incidents in the Life of a Slave Girl, Stories to Tell to Children, Rasselas, Endymion, Lyrical Ballads, The Fall of the House of
Usher, The Happy Prince, Epictetus, Mary Rowlandson's captivity, Doctor Faustus, Lysistrata, The Gift of the Magi, The Call of
Cthulhu, Winnie-the-Pooh, Rip Van Winkle, The Vampyre, R.U.R., Paradise Regained, The Metamorphosis, The Dunwich Horror, Rizal's
letters, Jekyll and Hyde, The Legend of Sleepy Hollow, The Great God Pan, She Stoops to Conquer, An Occurrence at Owl Creek Bridge,
Anne Boleyn's letter, Oedipus the King, A Doll's House, Carmen, His Last Bow, The Tempest, The Stainless Steel Rat, Evangeline,
Sonnets from the Portuguese (read with no speech at all: five spoken lines given by hand). Draper's long telling of Tertullian's
Apology in Tertullian's own "we" is given to Tertullian, as the feed has it. With the quiet speech mended in all 119 books, the 82
of before have 155,282 sentences with speech and the 37 new ones 24,733. Of the feed's 1,128 quotes in the 119 books the reading
names the same voice for 1,112. 119 books are read, 180,015 sentences with speech.
The forty-three of round 229, each read and mended in one run of a workflow (a reader for each sheet at once, then a mender for the
quiet speech): The Book of Mormon, Walden, Following the Equator, Meditations, Twenty Years at Hull-House, Huxley's life and letters,
Keats's letters, Macbeth, As You Like It, A Midsummer Night's Dream, Romeo and Juliet, The Sea-Gull, Alice's Adventures in
Wonderland, The Wonderful Wizard of Oz, The Great Gatsby, The Red Badge of Courage, Notes from the Underground, The Thirty-Nine
Steps, The Prisoner of Zenda, Poirot Investigates, At the Mountains of Madness, The Castle of Otranto, The Invisible Man, Thuvia,
Maid of Mars, The Princess and the Goblin, Ghost Stories of an Antiquary, The Germany and the Agricola, Travels with a Donkey,
Ecce Homo, Anthem, Bartleby, The Yellow Wallpaper, The Canterville Ghost, The Monkey's Paw, The Velveteen Rabbit, Peter Rabbit,
The Masque of the Red Death, The Cask of Amontillado, The Rime of the Ancient Mariner, Enoch Arden, The Ballad of the White Horse,
Songs of Innocence and of Experience, Struwwelpeter. Read under the new rule, they left few quiet sentences. The checks found: Jaques
joined into Jaques de Bois and Siward into Young Siward by the short-name rule (kept apart in names.json); one sentence of 2 Nephi
listed twice on a sheet; and Pudd'nhead Wilson's calendar heading each chapter of Following the Equator left with Twain (74
stretches given to `Pudd'nhead Wilson | book`). Two poems in a persona's voice now go to the persona or the poet, as the feed has
them: The Voice of the Ancient Bard, and the verse that opens Struwwelpeter. The 43 have 37,288 sentences with speech. Of the
feed's 1,192 quotes in the 162 books the reading names the same voice for 1,176. 162 books are read, 217,338 sentences with speech.
One rule was written for the teller's own words: an `I said, "..."` in a poem, a letter or a memoir is speech, and goes to the
teller, as a narrator's own speech in a novel already did (`Jane Eyre`, `Linda`). Some books had given these and some had not; 27
left in nine books are given now (Teasdale, Wordsworth, Dunbar, Keats's letters, Nietzsche, Mary Rowlandson and others).

The reader of round 230. Four things were added to a reader's task, and tried first on three sheets of the gold corpus that the reader
of before had already answered (A Handful of Dust 2, Hard Times 2, Pride and Prejudice 5; 1,494 hand-marked quotations):
1. The cast first. A book's sheets are read one after another, and `cast.txt` (`voice_read.py cast`, rewritten by every check) hands each
   reader the speakers and telling voices the sheets before have named, each with a few words on who they are (CAST's fourth field).
2. The reader's own check. `voice_read.py check <works> <dir> <sheet>` lists every place in the reader's own answer that the fault
   checks would list (quiet, tells, shifts, turns, stops, named), each kind with its question. The reader reads each place again and
   corrects the answer. This takes the mender's place. `CHECK-TASK.md` is the same check for sheets read before it existed.
3. The page's own "said X". `named-prep` keeps the old rule layer's named sentences for a book of prose, `named` lists where the reading
   differs. In 66 novels and stories read before, 287 places: in most the reading is right and the rule wrong (Provis is Magwitch, the
   Walrus speaks inside Tweedledee's recital). The 38 where the page names a speaker and the reading has no speech showed that `quiet`
   knew too few words of saying ("returned for answer", "retorted") and no speech without a tag: both were added. For plays, verse
   and scripture the rules were wrong too often to ask by, and no named places are kept.
4. Faults of the text. A reader notes what is wrong with the text where they meet it, in `faults-NNN.txt`, one line each with one of
   ten kinds (cut, joined, heading, garbled, missing, twice, furniture, foreign, label, other). `voice_read.py faults <dirs>` gathers them.

| three gold sheets | the reader before | the reader of round 230 | the same, the whole sheet read first and the answer written once |
|---|---|---|---|
| A Handful of Dust 2 (878) | 96.7% | 97.3% | 96.2% |
| Hard Times 2 (411) | 96.1% | 96.6% | 97.6% |
| Pride and Prejudice 5 (205), the cast of sheets 1 to 4 given | 97.1% | 99.5% | 99.5% |
| tokens for the three | | 476 thousand | 490 thousand |

Right of all quotations; 96.6% before and 97.4% now over the three. Two right names the corpus files otherwise are settled in
`gold-aliases.json` (`PDNC_ALIASES`): the son is "Tom Gradgrind" in the book and an alias of the father in the corpus, and the genial
passenger has a name, Mr Brink. Reading the whole sheet first and writing the answer once saved nothing, so the passes stay.
A test sheet is hidden in every tranche from now on (`voice_read.py control`): a sheet of a gold novel under a plain tag, read as one
more book and scored afterwards.

The forty-eight of round 230: The Emerald City of Oz, Childe Harold's Pilgrimage, Pinocchio, A Christmas Carol, Ethan Frome, Hedda
Gabler, The First Book of Adam and Eve, The Song of Roland, Pygmalion, The Time Machine, Mary Wollstonecraft's love letters, Herland,
Sophocles' three Theban plays, Undine, Just So Stories, The Four Million, The Sorrows of Young Werther, Siddhartha, An Enemy of the
People, A Study in Scarlet, O Pioneers!, The Jungle Book, Uncle Remus, Hopkins's poems, The Duchess of Malfi, Captains Courageous, The
Call of the Wild, The Turn of the Screw, Confessions of an English Opium-Eater, The School for Scandal, Hiawatha, Beowulf, Peter Pan,
Andersen's Fairy Tales, The Island of Doctor Moreau, Faust part 1, Spoon River Anthology, Cyrano de Bergerac, Love and Freindship,
Kwaidan, Aesop's Fables, Carmilla, The House on the Borderland, North and South, Ball's History of Mathematics, Madame Bovary, The
Story of My Life, The Devil's Dictionary. 41 of the 98 sheets had been read by the reader of before when the hours ran out; the other
57 were read by the reader of round 230, sheet after sheet with the cast. The test sheet hidden among them (The Age of Innocence 2,
389 quotations): every quotation given a speaker, 97.4% right. The names show the cast at work: 11 joins by rule in the 48 books, five
of them in Madame Bovary, read before the cast (Homais and Monsieur Homais on different sheets). Three were settled by hand: the boy
Morten is not his grandfather Morten Kiil, Charles and Charlemagne are one king, King Roquat is the Nome King.
One fault was the rules' own. An older line gave a sentence that tells and then speaks to the speaker "when the speech is half of
it or more"; the rule of round 228 says any spoken words make it speech. Readers and checkers followed the older line. It is struck
out ("there is no measure of half"), and a checker went over the 33 books once more: of 342 places listed, 107 were given.
`quiet` learned two more things here: a main teller whose own tale stands in marks is telling inside them (The Time Machine, 176
sentences listed in error), and a cry or a question followed by telling with no word of saying (`"Oh!" he said` is caught already;
`"Hold him!" and the grey-faced creature appeared` was not). The readers met 546 faults of the text, kept in `text-faults.tsv`
(furniture 100, garbled 96, heading 80, cut 73, other 48, joined 45, label 42, missing 31, foreign 30, twice 1); none is mended yet.
The 48 have 70,434 sentences with speech. Of the feed's 1,246 quotes in the 210 books the reading names the same voice for 1,229.
210 books are read, 287,795 sentences with speech. In the 162 books of before, the wider `quiet` lists some 720 sentences more than
were read: checked in round 231.

**Round 231: the library's own copies against the gold corpus, and the quiet places.** Ten books of the library are also novels of
the gold corpus. `WORKS=<works> pdnc-score` finds each gold quotation again in the library's edition by its letters and the letters
around it, so a whole book the readers read is scored at no cost of reading (`EV=2` lists each place). It showed what a hidden
sheet could not: where the readers named a speaker they were right (97 to 100%), but the older readings had left quotations with
the telling, 51 of 695 in Alice, 29 of 1,593 in Emma. All were speech set inside a sentence of telling (`...was just in time to hear
it say, as it turned a corner, 'Oh my ears and whiskers!'`), the fruit of the older rule of half. `quiet` listed one in three of
them. It now knows a book that sets its speech in single marks, and words in marks that keep their stop inside (`inset`): 51 of 51
in Alice, 28 of 29 in Emma. `asks <works> <dir> quiet` prints a book's list with the sentence before and after and the voice each
was read as, and `QUIET-TASK.md` is the task of the one who reads the list. Over the 210 books 6,859 places were listed and 1,931
given to a speaker (Great Expectations 81, Jane Eyre 61, Heart of Darkness 92; essays and commentary few, their marks hold
citations). Right of all quotations, before and after: Alice 91.2 to 98.4%, Emma 97.7 to 99.3%, Anne of Green Gables 98.8 to 99.3%,
Pride and Prejudice 99.3 to 99.5%, Dorian Gray 98.4 to 98.8%, The Sign of the Four 95.5 to 95.7% (its rest is Jonathan Small's
tale, where the corpus gives the words of the people in the tale to Small), The Invisible Man 97.7%, Winnie-the-Pooh 77.0 to 77.7%
(the corpus splits Christopher Robin in two; the readings do not).

The ninth tranche, 25 books read by the reader of round 230: Leaves of Grass, The Voyage of the Beagle, Villette, The Mill on the
Floss, Adam Bede, My Bondage and My Freedom, White Fang, The Mysterious Affair at Styles, The King in Yellow, The Black Arrow,
Chekhov's plays (second series), Agnes Grey, English Fairy Tales, Tom Sawyer, Mrs. Dalloway, The Secret of Father Brown, The Big
Four, The Murder of Roger Ackroyd, The Warlord of Mars, The Blue Castle, The Sun Also Rises, Grace Abounding, The Secret of
Chimneys, A Princess of Mars, The Warden. 64,250 sentences with speech. Two of them are gold novels, scored whole: Styles 99.7% of
1,846 quotations, The Sun Also Rises 99.1% of 2,576. The hidden sheet (Howards End 2, 679 quotations): 97.8%; the hidden sheet of
round 230 is 98.5% with one name form settled (`gold-aliases.json`; one name as read may stand for two of the corpus). The quiet
list of these books: 672 places, 111 given, a sixth of the rate of the older readings.
The rule that joins names made three joins in the 25 books and all three were wrong: Mary, Tom Sawyer's cousin, into the
schoolgirl Mary Austin; Brown the maid into Nancy Brown; one Sylvia of The King in Yellow into another. The readers had written
who each was. Two names that each carry a "who they are" are now kept apart (`apart` in `join_names`): a reader with the cast
before them uses a name as it stands there. One join by hand: the Coroner of Styles is Mr. Wells.
The readers' faults of the text, both tranches: 1,133 in `text-faults.tsv` (garbled 289, cut 234, furniture 195, heading 104,
joined 101, other 81, label 48, foreign 41, missing 39, twice 1). None is mended: a mended text moves the sentences every layer
counts by.
235 books are read, 353,966 sentences with speech. Of the feed's 1,281 quotes in them the reading names the same voice for 1,262.

**Round 232: 272 books, the told tale, the doubted places, search by character.** Three more tranches (37 books) are folded in:
272 books, 426,645 sentences with speech, 1,890 faults of the text in `text-faults.tsv`. Of the feed's 1,317 quotes in them the
reading names the same voice for 1,294. The hidden sheets: The Man Who Was Thursday 98.3%, A Passage to India 94.6% (a third sheet,
read without the two before it).
Puck of Pook's Hill showed a fault of the rule: the knight and the centurion who tell their tales aloud were read as speaking every
sentence, and the people inside the tales had no lines. `VOICE-SHEETS.md` now says the people inside a told tale speak for
themselves, and the reader's own NAMED check asks about it. The book was read again: De Aquila, Hugh, Maximus, Pertinax and Allo
have their lines. No other book of the 272 had the fault.
The doubted places (`doubts`, `DOUBT-TASK.md`): for the ten read books that are also novels of the gold corpus, every place where
the corpus names another speaker was read again from the page by a checker who was told only that a second reading differs, not
which is right. 179 places: 23 were faults of our reading and are mended, 156 stood. Most of those were one person under two names,
one sentence holding two speakers, or the corpus itself mistaken. A Room with a View, scored whole on its first reading: 96.7%
right of all 1,634 quotations; 42 of its 54 differences stood on the page. `VR asks WORKS BOOK doubts` lists a book's `doubts.txt`.
Search by character (Readfeed 195, `index.html`): the menu's Search answers a name with the characters who carry it, above the
lines. `ReadfeedCharacters({ q, limit })` gives `[{ key, name, n, sort, how, base, read, title, author }]`: every word of the ask
must stand in the name, the title or the author, and one at least in the name; books read in order come first. A tap opens the
book at the character's first speech (`ReadfeedOpenVoice(key, name)`), every speech of theirs is underlined, and a bar under the
title steps from speech to speech. `node tools/library-sort/characters-test.js` checks it in the browser.

**Round 233: the library for a Claude voice of Scroll Strips.** Readfeed hands its library to the voices as tools
(`window.ReadfeedLibrary = { tools, note, call }`, Anthropic tool format): `search_passages` (the Echo's index, part of the
library), `books_with_words` (the where index: which books hold all the given words), `find_in_book`, `read_book` (each spoken
sentence with its voice from the layer), `list_books`, `book_contents`, `find_character`, `book_speakers`,
`character_speeches`, `define_word`, `open_book` (the reader over the writing page, at a sentence or at a character's first
speech). Every answer is JSON, cut at 7,000 characters with a note saying so; errors come back as `{"error": ...}` for the
voice to read. Scroll Strips (v6.15, block `lr-log319-src`) finds the library through its parent frames and, for a voice of
kind `anthropic`, sends the tools with each ask, answers the lookups the voice makes, and asks again until the voice replies
in words; after `libRounds` turns of lookups (6) the next ask carries `tool_choice: none`. What the voice wrote before a
lookup is not kept in the reply. The strip shows "📚 looking in the library…" meanwhile, and the reply's page lists what was
looked up. The setting is ⚙ → Voices → 📖 What they can see → "Readfeed's library". `library-voice-test.js` runs all of it
against a stand-in service on the test machine (27 checks); no key and no text leaves the machine in the test.

Layer v3 (`works/library-speakers.units.gzt`): the head lists the read books in `read`. One line for each voice:
`book, name, sentences, the sure ones, sort, how`. `how` is `told`, `quoted`, empty, or `base` for the voice that tells.
A gap in a sentence list may carry `~n`: that sentence and the n after it. Books not yet read keep their rule-made lines.
In the app: `ReadfeedWeaverSpeakers` gives each speaker's sort, how, and whether the book was read; `ReadfeedVoiceAt({key, i})` gives
the voice of one sentence. `node tools/library-sort/voice-read-test.js` checks both in the browser.

`voice-reads/<key>.json.gz` keeps each finished reading as the readers gave it, with the hand corrections and `names.json` folded in:
`{key, meta, units, sheets, base, runs, cast, names}`. The layer can be made again from these without reading a book twice.

Text faults mended on the way (Readfeed 223):
- King James Bible: the heading of 2 Kings read "The First Book of the Kings"; "Saint John the Devine"; "counsellors.leth." at Psalm 119:24.
  Each was mended without moving any other character, so every place kept in other layers still holds.
- `sort_units.py` knew a heading only by its first word. 41 of the Bible's 66 book titles were sorted as sentences. The rule `BOOKTITLE`
  mends it at the next sort; the units file in the app still carries the old forms.
- `voice_read.py` counted places as Python does; the units count as the app does, in UTF-16. Six textbooks with mathematical letters
  would have had their sentences cut late.
Text faults seen and not mended yet: sentences cut after "H.M.S.", "Mr.", "B.C." and "VOL."; picture captions and title pages numbered
as sentences; a speech tag cut off from its speech; the translator's introduction to The Republic filed as Plato's (the reading gives
it to `the translator`).


## An even thousand books (Readfeed 201)

The shelf held 699 books (the texts besides 70 textbooks, 126 speeches and the feed's own works); 301 English books of Project Gutenberg join it, so the
shelf counts 1,000 books and 1,196 works. Rules only, no reading by hand except the checks below.

    python3 gutenberg.py pick  pg_catalog.csv <works> picks.json 400   # the catalog (gutenberg.org/cache/epub/feeds/pg_catalog.csv)
    python3 gutenberg.py fetch picks.json <works> meta.json 301        # pg<N>.txt → works/<N>.txt.gzt, header and licence cut; meta.json holds the taggings
    NLTK_DATA=… python3 sort_units.py <works> <out> acts.json <keys…> ; python3 add_units.py <out> <works> acts.json
    python3 repeat_units.py <works> <works> ; python3 senses.py <nltk> <works>/library-words.units.gzt <works>/library-senses.units.gzt
    node kinds.js index.html <works> kinds.json <works>/library-kinds.units.gzt
    python3 speakers.py <works> books.json spk.gzt <keys,…>            # the rule layer for the new books, merged into library-speakers by hand
    python3 shelf_add.py index.html <works> meta.json                  # MOREBOOKS.WORKS and OPEN: title, author, kind, year, glow, opening

- Chosen: English texts of authors who died by 1950, ranked by the catalog's own shelves (Best Books Ever, Classics of Literature, Harvard Classics,
  children's, myth, philosophy, mystery, science fiction, poetry, plays, travel, lives, essays), not on the shelf already by key or by title, at most
  six to an author, none under 20,000 words. 19 picks were another edition of a book already held and were put back by hand.
- Taggings: `meta.json` keeps the catalog's subjects and shelves for each new book; the shelf's kind comes from those shelves (a title that says
  letters, scripture, maxims, a lecture or a play wins). The year is a near guess (the author's middle years), unlike the old books' first appearing.
- Not done: the new books have no carved door picture (the door renderer is not in the repository) and so take the shelf's drawn door; their
  speakers are the rule layer's (not the reading of `voice_read.py`); no quotes of their own in the feed yet.


## The kinds layer, and every piece under a kind (Readfeed 224)

`kinds.js` reads every kind of the Weaver's four systems over the whole library with the Weaver's own rules (`WeaverSortsTrees` and
`WeaverSortsRules`, read straight out of Readfeed's `#weaver-src` blob), and writes `library-kinds.units.gzt`: for each kind how many
pieces the books hold, in how many books, the speech acts its pieces do, the confidence gems, and forty places chosen at random across
the books. `kinds.json` is the guide beside it — what each family and kind is in a sentence, the ways a piece of it may be taken, and the
taught order of a word kind's members. Nothing in the builder names a family or a kind, so a new one needs no change here.

    node kinds.js index.html <works> kinds.json <works>/library-kinds.units.gzt 4      # a minute or two for 1,198 books; KINDS_LIMIT=12 for a trial
    node kinds_cover.js index.html <works> 0 /tmp/cover.json                           # the audit: which pieces stand under no kind (0 = every book)

`kinds_cover.js` is the check that the blobs do not lie. It walks the books, and for every sentence, clause, phrase and word asks whether
any kind of its family passes it. Before this round it found 33.57 % of sentences, 0.57 % of clauses, 2.23 % of phrases and 6.36 % of
words standing under no kind at all; two forms the sorter cuts had no family to stand in (`s`/`h` headings, `c`/`T` the tail after a
closing quote), and eight word tags belonged to no family (FW, SY, RP, `$`, WR, `''`, LS, PO). Weaver 0.52 and rules 0.28 answer that:

- **Three families of their own**: `SF.h` Headings (numbered part, front and back matter, in capitals, a figure alone, a title),
  `CL.T` Tails (said he · carried on), `W.X` Words apart (foreign words, parts of words, letters and marks, short forms).
- **The patterns the books really hold** become kinds, not leftovers: short forms (Mr, o'clock, it's), judgement adverbs (certainly,
  perhaps), verb on verb (began moving), compound prepositions (in spite of — the sorter cuts it at its head), than and except,
  clauses broken off by a dash, whereupon and whereby, statements begun with a joint, speech inside a statement, asides in brackets,
  you ought and you must, numbered heads.
- **One plain "Another …" to a family**, whose rule is nothing but the pieces its named kinds do not describe, so a piece that fits none
  of them is still told what it is, and never passed off as something it is not. Two families need none: every coordinate clause the
  sorter cuts begins with and, but, or, nor, so, for or yet, and every verb is either short-formed or one of the five kinds above.
- `UNITS.POS` in `index.html` is the map from a word's tag to its family; `kinds.js` and `kinds_cover.js` keep the same copy. It now
  reads RP and WR as adverbs, PO as a noun, and gathers FW, SY, LS, `$`, `''`, `` `` `` and `#` under `X`, Words apart.

The audit over all 1,198 books after the change: **6,154,927 sentences · 6,559,331 clauses · 28,011,130 phrases · 307,502 words, and not
one of them outside a kind (0.00 %)**. 374 kinds in 28 families, 357 of them with a rule; the 17 without one are kinds the letters cannot
tell apart, and the Weaver says so on their row (`WeaverSortsRules.WHY`) — their pieces stand under their family's "Another …".


## The chief count: every piece counted once (Readfeed 225)

A piece passes as many kinds as its rules allow. "As soon as he came" is a clause of Time and, by its first word, of Comparison too, so
the `n` of a family's kinds add up to far more than the family holds. The blob pool drew its drops by `n`, and a drop could claim more
inside a parent than the parent held. Jordan, 2026-12-08: "the numbers have to add up (a drop that claims 7.0M inside a parent of 6.2M
makes the whole picture a lie)". This round counts each piece once, under one kind, and the pool is drawn by that count.

**`chiefly`, in `kinds.json`.** Each family names its level-2 kinds in an order of first claim, most specific first. A piece goes to the
first kind of that list it passes, and then to the first of that kind's children it passes, in the Weaver's own order of the children.
The order is written down and never worked out from the counts, so a round's numbers cannot reshuffle the picture. Two readings settle
a pair (the file's own `chiefly` note says so too). Where a kind was written for a word that another kind's rule also reaches, the kind
written for it stands first: Time before Comparison, so "as soon as" stands under Time; Condition before Comparison, for "as long as";
Frequency before Not & only, so the kind named for "never" holds it; a degree word before Compared, so "so bright" is graded, not
compared. Where a kind's rule was written to keep a piece out but cannot see it everywhere, the kind the piece is stands first:
Negative before Simple. A family the guide gives no order to is counted in the Weaver's order and named on the builder's log.

**The new fields.** On every kind's row:

| field | what it is |
| --- | --- |
| `chief` | how many of its pieces this kind is the chief kind of. A family's level-2 kinds' `chief` add up to the family's own total, exactly. |
| `rest` | for a kind with children, how many of its chief pieces no child takes: they stand under the kind and nowhere below it. Absent, not nought, when the children take them all. |
| `distinct` | how many different texts stand there, not how many places. A floor: two texts whose 32-bit hashes fall together count once. |
| `own` | how many of its pieces come from the feed's own works (`rf-wordnet`, `rf-lines`), which are data, not books. They are in `n` and `chief`. |
| `chiefUses`, `restUses` | a word kind only. `chief` and `rest` are in rows (one spelling under one tag); these are the same in uses. A Words drop is drawn by uses. |

On every family in the head (`head.systems[i].families[j]`): `n`, its own total of pieces, or for a word family `rows` and `uses`, counted
in the same walk; and `chiefly`, the order it was counted by. In `head.units`: `wRows` and `wUses`, the rows the word families hold and
their uses (`w` is still the different spellings). `head.weaver` is the Weaver whose rules were read and must match `index.html`'s
`weaver-src` (`data-weaver`); `head.rules` is the rules' own version.

**What a gem means.** `gems` counts how sure the sorter was of the speech act of the kind's pieces, 0 to 4. It is confidence in the
act and in nothing else, never in the cut or the kind: `sort_units.py`'s `classify()` returns the act with its confidence. A heading
does no act, so it has 0 by construction, not by doubt. The samples keep only pieces at gem 2 or more, so 15 piece kinds (1,020,140
pieces) have no example: the sorter was never sure of their act.

**A word kind's `books`** is not a count of books. The word list counts books word by word, so it is the most books any one of its
words stands in (`Math.max` over its rows). In 36 of the 168 word kinds that hold a word it is not the book count of the most used word:
Ideas's top word, government, stands in 836 books; the field says 975. The card says "its most widespread word stands in 975 books".

**How to prove the sums.** Three ways, each read from what is shipped and none recomputing a fallback:

    node tools/leeriana/pool-test.js --trace off      # the layer's sums, then every screen of the pool, then the rest rules through the asks

- In the layer: each size's families add up to the size (`head.units`), each family's kinds' `chief` (or `chiefUses`) to the family's
  `n` (or `uses`), each kind's children's `chief` and its `rest` to its own `chief`, and the word families' `rows` to `units.wRows`.
  94 sums, all exact on the layer of this round.
- On the glass: the numbers printed on a screen's drops, read as a reader adds them, add up to the number printed in its header, at the
  three boxes, portrait and landscape (546 screens). Where exact figures will not fit, the screen takes one shared unit (k, tenths of
  M, M) and rounds by largest remainder, so the parts still sum to the printed whole; the exact figure is on each drop's title and card.
- Through the asks: a rest drop's rule is `@parent && !@<every kind before the parent in its family's chiefly order> && !@<every child
  with a rule>`. For the smallest rest of each size the suite runs that rule through `ReadfeedWeaverUnits` over all 1,198 books, both
  chips (the sorted and the unsorted), each repeated sentence counted as many times as it stands, and it fetches exactly the printed
  number. A walker in Node, run this round outside the repository, did the same for all 14 piece rests and was off by none.

**The honest limits.**
- Copies. `n` and `chief` count places, not texts: a line repeated across the library is counted where it stands each time. `distinct`
  says how many different texts there are, and is a floor. The feed shows a sentence the library repeats once, with its count.
- The feed's own works. `rf-wordnet` and `rf-lines` are counted in every number (`own` says how many) but are never a sample.
- The catalog. The sentence families add up to the catalog's sentences, but family by family they differ from the catalog's form
  tallies by a handful (Statements 11 fewer, Commands 13 more, Exclamations 2 fewer), and the phrases by 2 over the whole library. The suite prints the
  differences and does not judge them.
- Rests a rule cannot fetch. Under a wide word kind — Direction (W.I.2), Bond (W.I.4), Subordinators (W.I.5) — the rows span every tag
  while the count is the prepositions' alone. A rule names a spelling and never a part of speech, so no rule can fetch that rest: the
  pool draws no drop for it and names it in the quiet line (22,487, 3,235 and 283,222 uses). The kinds ask refuses `W.I.2~rest`.
- The unsorted chip. A rest pick's pieces with no act stand under the feed's unsorted chip, not under the sorted ones.


## The policies shelf (Readfeed 227)

Jordan, 2026-12-08: "Instead let's add user end agreements and privacy policies. Not one for Readfeed itself but from the most popular
companies if that's legal". Asked which way, Jordan chose "Open ones bundled": only documents whose owners publish them under an open
licence that allows copying, adapting and sharing go in, each with its licence credited. The terms of Google, Apple, Meta, Microsoft,
Amazon and the like are copyrighted and not openly licensed, so they are not on the shelf and were never fetched.

111 documents from five publishers, 192,284 words (11,690 sentences as the sorter cuts them, the credits included), each taken from the owner's own public
repository at one commit:

| publisher | docs | words | repository @ commit | licence |
| --- | ---: | ---: | --- | --- |
| GitHub | 48 | 80,619 | github/site-policy @ b9578b546d25 | CC0 1.0 |
| 37signals | 15 | 13,075 | basecamp/policies @ 05fb1f9ddaaf | CC BY 4.0 (the repository is no longer maintained; current policies at 37signals.com/policies) |
| Automattic | 10 | 33,956 | Automattic/legalmattic @ 79db26dbedd0 | CC BY-SA 4.0 |
| Mozilla | 31 | 47,639 | mozilla/legal-docs @ fd7ecc7ee0fc (en/) | CC BY-SA 3.0 Unported by its LICENSE.md; its package.json names MPL-2.0, and the credit says both |
| The Matrix.org Foundation | 7 | 16,995 | matrix-org/matrix.org @ afd6fde70ee2 (content/legal) | CC BY-SA 4.0 (content/, by LICENSE.md) |

The choice of documents, and the licence lines quoted from each repository, are in the scouts' CHOICE.md and CHOICE.json (kept outside the
repository, in the build's scratch folder). Commands, from this folder (W = android/app/src/main/assets/works, O = a fresh, empty folder):

    python3 policies.py CHOICE.json <clones> $W policies.json        # works/tp-*.txt.gzt, policies.json, works/POLICIES-LICENCES.md (seconds)
    NLTK_DATA=… python3 sort_units.py $W $O acts.json <the 111 keys>  # 10 s
    NLTK_DATA=… python3 add_units.py $O $W acts.json                  # 14 s; back up catalog, words, where and senses first: it is not safe twice
    python3 repeat_units.py $W $W                                     # 63 s
    NLTK_DATA=… python3 senses.py <nltk> $W/library-words.units.gzt $W/library-senses.units.gzt --keep <old senses> --keep-words <old words>   # 16 s
    node kinds.js ../../index.html $W kinds.json $W/library-kinds.units.gzt 4                       # 93 s
    python3 policies.py shelf ../../index.html policies.json          # the POLICIES block in index.html, written or rewritten
    NODE_PATH=/opt/node22/lib/node_modules node policies-test.js      # the shelf, the reader, the credit, the asks; screenshots

- **The texts.** `policies.py` takes the Markdown off: a paragraph a block, headings and list items paragraphs of their own (an ordered
  item keeps its number, a bullet goes), a table row one paragraph with its cells joined by " — " (Markdown pipe tables and the HTML
  tables in five Mozilla notices alike), links reduced to their words (an email address that stood only in a link's target is kept in brackets after them), emphasis, code
  marks, HTML, front matter (its delimiter may carry trailing spaces), kramdown attribute lists and anchors removed, entities decoded.
  A heading or any block at the margin ends the lists above it, so each list counts from its own first number; a heading inside a list
  item ("1. #### Introduction") loses its marks; tables with no outer pipes, and pipe rows with no separator line, are one paragraph a
  row like the others; GitHub's "> [!NOTE]" alerts read "Note:"; a paragraph that is only markup (a lone "|") is dropped; a hard-break
  backslash goes. (Fix round 1, from the verifiers' findings.) GitHub's six Liquid placeholders become the names they stand for ("GitHub", "GitHub Support",
  "Privacy contact form" …); one list item in the Sponsors terms that is nothing but a GitHub Docs "reusable" kept outside the repository
  is left out, and its credit says so. A check that every word of each source (link targets aside) reaches the text found none missing.
- **The credit.** The first paragraph is the document's title, the last its credit: the source (repository, commit, path), the licence
  with its link, "Formatting removed for reading; text otherwise unchanged" (fix round 2: where the cleaner also added something, the
  credit says what instead: "Formatting removed for reading. To read as plain paragraphs, this copy also …. Text otherwise unchanged.",
  naming only what applies to that text: list items the source numbered alike counted on (11 texts), table cells joined by dashes (10),
  the items within a table cell joined by semicolons (4), lines kept apart within a paragraph, as in an address, joined by commas (20),
  an email address from a link's target added in brackets (5); `notes` in policies.json lists them per work), for a BY-SA licence "This adapted copy is shared under the
  same licence", for 37signals the attribution their README asks for and the note that the repository is no longer maintained, and for
  every one "not Readfeed's own policy; the current version may differ". `works/POLICIES-LICENCES.md` ships beside the texts and lists
  every document with its licence and source link, and the MPL-2.0 Exhibit A notice for the Mozilla texts in case package.json's licence
  is the one that applies.
- **On the shelf.** The POLICIES block (after SPEECHES in index.html) registers the works with the company as author, the kind "policy"
  under its own chip name "Terms & privacy" (two other small changes: the chip takes its name from `BOOKSHELF.KIND_NAMES`, and `POLICIES` is on `window.__lexicon` for the test), a pediment door, the
  genre "policy" for the units catalog, one series per company, and the source at its commit for the reader's ↗. Year: the document's
  own effective date, else the year of the commit. Keys are `tp-<company>-<name>`, cut to 40 characters (MainActivity.java's limit).
- **The counts after.** catalog 1,309 books; words 403,612 rows (+317: 334 new forms, 17 closed-class forms left out); where 1,309
  books; repeats 6,166,617 sentences (6,154,927 + the policies' 11,690), 284,426 groups; senses 96,198 words · 48,514 senses ·
  32 domains (96,183 words and 48,512 senses before; fix round 2: every one of the 96,183 rows is as it was, byte for byte, and 15 rows
  are added: 11 new words (disclaimers, gists, takedowns, donetsk, reinstatements, deletes, advisories, authorisations, headhunters,
  redacting, sexualized) and 4 old words the policies now make another part of speech (download, circumvents, classy, reassign); 2 senses
  are new, Donetsk and class › elegance, the rest reuse old ids. The nine old words whose tag the policies changed and that would now get
  no sense (takedown, legalese, parse, embeds, formulaic, glorifies, ecc, braze, investigatory) keep theirs. The first build had shipped a
  fresh random draw instead: 96,189 words, 48,501 senses, 7,388 old words' chains changed and 9 rows lost); kinds 1,309 books, 6,166,617 sentences · 6,565,829 clauses · 28,059,313 phrases · 307,727 words, the
  drops still add up in all 28 families, and the walk and the catalog differ on the same four forms as before (d −11, e −2, i +13, N +2).
  The texts add 704 KB and their units 528 KB to the works folder.
- **The tests.** `kinds_cover.js` over the policies alone (a scratch works folder whose catalog holds only the `tp-` keys): 11,690
  sentences · 6,498 clauses · 48,183 phrases, none outside a kind (0.00 %); over all 1,309 books: 6,166,617 sentences · 6,565,829
  clauses · 28,059,313 phrases · 403,612 word rows, none outside a kind (0.00 %). `tools/leeriana/pool-test.js --trace off`, the
  chief-count proofs: 91 PASS, 0 FAIL, "all passed" (D3's 94 sums exact; D5f's rests fetched over all 1,309 books) — the same as this
  branch before the policies; the three failures known on origin/main (A3, A5b, C3) are not checks of this suite at this commit.
  `policies-test.js`: 18 PASS — the block ran without a fault, the chip "Terms & privacy" holds exactly the 111 doors, GitHub's Terms of
  Service opens at its beginning, the reader goes to its last paragraph and the credit stands on the glass, ↗ opens the source at its
  commit, the units catalog and the units ask know the works under the genre "policy", and the reader shows a policy's
  underscores as written (a Mozilla credit's file path, Automattic's cookie names): the reader's `_italics_` rule, meant for Gutenberg's
  texts, is off for `tp-` keys in `rdPara`; and the meaning layer keeps old words' meanings (woman, house, ten, faith, takedown as shipped before)
  and gives the new words theirs (disclaimers), and Readfeed's arrange ask reads it over three policy sentences.
- **Not done.** No carved door pictures (the shelf draws its own). No speakers layer for the policies (they hold no speech, and the
  speeches are not in it either), no quotes of their own in the feed, no glossary or Echo. The reader's ↗ still says "Open this place on
  Gutenberg" for its label while it opens GitHub for a policy. Zulip, Supabase, Let's Encrypt and Read the Docs were found by the scouts
  but left out: their legal pages sit under a code licence applied to the whole repository, and none of them has said the policies may
  be reused (`CO` in policies.py takes a repository in). Not looked at on a device: `ScrollioBridge.work("tp-…")` there.
  The credit paragraphs are worded alike within a publisher, so the repeats layer gains groups of them ("Formatting removed for
  reading; text otherwise unchanged." stands in 75 of them); that is true to the texts and harmless.


## The sorts as the main menu (Readfeed 228)

Jordan, 2026-12-08: "Can you make it so I may toggle the mini reader blob menu sorts and only the sorts with their units become the sorts
on the main menu but make it full screen when on the main menu. That way the whole corpus is accessible and navigable as soon as you open
the app." The buildable spec is `/tmp/truth/sorts/SPEC.md` (outside the repository). Part 1, stage A, is the data and the chief rules
that the full-screen sorts home stands on: every drop gets a rule that fetches exactly its number, and a table that says, book by book,
how many pieces stand under every drop.

**One walker: `kindswalk.js`.** The walk of a book's pieces is written once and loaded by every reader of it: `kinds.js`, the later build
stages, and (Part 1, stage B) the page's sorts worker as an inline copy that must hash the same. It holds `parseUnits` (the page's
`unParse`, with `SP`, each sentence's paragraph), `tester` (a compiled rule), `clean` (a piece's text as the rules read it), `chiefOf`
(the claim: the first kind of the family's `chiefly` order the piece passes, then that kind's first child it passes, else its rest),
`facetOf` (a piece's act, gem, paragraph place, length grade or length) and `posOf` (the first and last body sentence of each part and
of the book, for the task positions; the parts come from the chapter index of Part 2, and a book cut in tenths passes none). It has no
`require`, so a worker can run it as it is. Every layer built with it carries its sha (first 8 hex of the sha-256) as `walker`.

**The kinds layer is unchanged** apart from that one field. `kinds.js` now takes `parseUnits`, `tester` and the claim from
`kindswalk.js`. Rebuilt with four workers, `library-kinds.units.gzt`, decoded, is the shipped file with `"walker":"9f975ec0"` added to
its head: the same 374 rows, byte for byte, and every other head field the same (checked against a copy taken before the rebuild; the
old `kinds.js` rebuilt the old file byte for byte, so the rebuild itself adds nothing). The sample places depend on how the books are
shared among the workers, so the file is the same file only at the same number of workers (four, the default).

**The chief rule of every drop (`knChief` in `index.html`, beside `knRest`).** The kinds ask used a kind's own rule, which fetches `n`
(every piece that passes), while the drop counts `chief`. Now:

| node | chief rule |
| --- | --- |
| a level-2 kind K of family F | `@K && !@k` for every k before K in F's `chiefly` order (with a rule) |
| a child C of K | K's chief rule `&& @C && !@c` for every earlier sibling c with a rule |
| the rest of K | `knRest(K).rule`, unchanged |
| a family F | its own letter alone (form, clause kind, phrase type), no rule |

The rule is always read within the kind's own family, a wide kind's too (its chief is its own family's share). `ReadfeedWeaverKinds({code})`
gains `chiefRule` and `chiefProg`; for a rest they are its rule. `knHere` (the Weaver mini reader's ◉ door) lists by the chief rule, so
the book in hand's list holds what the drop counted, and it says so: its answer carries `scope: "book"`, `say: "in this book"`, `chief`
and `rule`, and the pick's toast in the mini reader ends "· listed in this book". The list still goes through `unQuery`, so in one book
it is still each line once and the sorted pieces only; the exact lists come with the worker (stage B). The card states both numbers:
"1,204 stand here · its rule alone passes 1,530; 326 stand first under an earlier kind" (a subkind's: "under another kind"; a wide
kind's: "… or in another family", "… or under another part of speech"); pool-test D6c reads the new sentence.

**The CHIEF stage: `library-chief.units.gzt`.** Written by `kinds.js` in the same walk as the kinds layer (no extra pass), beside it:

    cd tools/library-sort; W=../../android/app/src/main/assets/works
    NODE_PATH=/opt/node22/lib/node_modules node bookmeta.js                                     # the books' particulars, from the page: bookmeta.json, 4 s
    node kinds.js ../../index.html $W kinds.json $W/library-kinds.units.gzt 4                    # both layers, 95 s on four cores
    node chief-test.js                                                                           # T1.11, 2 s
    # KINDS_CHIEF=<file> writes it elsewhere, KINDS_CHIEF=off leaves it out; KINDS_META=<file> reads other particulars

- **Line 1, the head:** `v` 1, `round` 228, `weaver`, `rules`, `walker`, `made`, `books`, `units` {s, c, p}, `fmt`, `keys` (the
  catalog's books in its order: the book index), `nodes` (the columns), `facets`, `meta`, `acts`, `metaMade`.
- **The columns** (220): for sentences, then clauses, then phrases, each family, then each of its level-2 kinds with a rule followed by
  its children with a rule and its `~rest`; a rest that holds nothing anywhere is left out. 17 families, 189 kinds, 14 rests (every rest
  the kinds layer holds: SF.q.6, SF.i.3, SF.e.3, CL.M.1, CL.S.2, CL.S.3, CL.S.6, CL.Q.1, PH.N.2, PH.V.2, PH.V.3, PH.I.3, PH.J.4, PH.R.3).
  A column counts the pieces that stand chiefly under its node: a family every piece of it, a kind the pieces it is the chief kind of,
  a rest its kind's chief pieces no child takes. PH.J.4's children have no rule, so all of its chief is its rest, as in the layer.
- **The lines:** `key \t d:n,d:n,…`, one a book in the order of `keys`; `d` is the base-36 distance of the column from the last column
  written (the first from -1, so `d` is never 0), `n` the count in base 36; a book that holds nothing has an empty list.
- **The facets**, resolved once: `work` (the shelf kind, else the genre, else "other"; the feed's own `rf-` works are "feed"), `era`
  ([id, label, from, to]; the last is "no year"), `authors` (sorted; the last is "no author"), `series` and `trads` ([id, label, keys]).
  `meta` is one row a book: `[work, era, author, series or -1, tradition or -1, year or null]`, indices into the facets; a book's
  tradition is the smallest that holds it (the traditions nest: Christian inside Abrahamic inside the world's scriptures).
- **`acts`:** node → act → pieces over the library, the unsorted under "-" (a phrase takes its sentence's act).
- **`bookmeta.js`** asks the page itself (headless, the pool-test server) for every book's `unMeta` (title, author, year, shelf kind)
  and `unGenre`, and for `unShelves` (the series and traditions on the device), and writes `bookmeta.json` (168 KB). It is a build input,
  kept in the repository so `kinds.js` runs without a browser; run it again when the shelf, the genres or the series change.

**Measured on this build** (1,309 books): 395,178 B gz, 1,166,431 plain, 218,253 nonzero cells. Kinds of work: novel 325 · short story
102 · poem 131 · play 67 · scripture 19 · treatise 158 · essay 75 · history 29 · memoir 38 · letter 15 · lecture 5 · maxim 12 · travel
12 · law 10 · notebook 1 · textbook 71 · policy 111 · speech 126 · feed 2 · other 0 (the value is kept for a book the page cannot place).
567 authors and "no author" (124, 33670, bible-kjv, rf-lines). 33 series, 12 traditions. Where the spec's estimates differ: it counted
214 columns (8 rests; the layer holds 14), 550 KB (a probe table with other fields), 568 authors and "18 values plus other (1)".

**`chief-test.js` (T1.11).** S1: every column summed over the books is the kinds layer's `chief`, `rest` or family `n`; S1b: the
node × act table holds, node by node, the column's own pieces. S2: inside every
book, each family is its kinds plus its rest, and each kind with children is its children plus its rest. S3: the facets partition the
books (one kind of work, era and author each; a book's series and tradition hold it, and every book a series or tradition holds says
so; the `rf-` works and only they are "feed"). S4: the books are the catalog's in its order; the columns are every piece family, every
piece kind with a rule and every rest the layer holds; the walker sha is `kindswalk.js`'s in both heads. S5: the walk done again from
the kinds layer's head alone (its programs, `chiefly` orders and tree, no Weaver), as the page's worker will, gives every cell of three
fixed books (1342, 2701, os-biology).

**The books for the worker.** `MainActivity.java` (`shouldInterceptRequest`, line 110) and `desktop/main.js` (line 63) now also serve
`https://appassets.androidplatform.net/works/<key>.(units|txt).gzt` from the assets, as bytes (`application/octet-stream`, ACAO `*`), so a
worker can fetch a book (a worker cannot fetch `file://`). The app needs a new APK build for it.

**The pieces list (Part 1, stage C; SPEC 2.5).** In Sorts, a leaf's tap, or `☰ List` in the head of any node, opens every place the
drop counts, full screen over the glass (`.bb-list` in rf-blobs; `ReadfeedBlobs.homeList`, `.list()`, `.listGo(g)`, `.listTap(x)`,
`.listHold(x)`, `.listOrder(o)`, `.listStep(±1)`, `.listBack()`).

- **Where the rows come from.** The sorts worker's `list` message (`<script id="rf-sortwork">`), never `unQuery`: a repeated line is
  every one of its places, the "text" lines are in, and so are the unsorted pieces. The list's length is the column of `library-chief`
  summed over the books, which is the drop's number; a page is the places g … g + `SORTS.LIST.PAGE`, and place g is in the book whose
  running sum first passes g, at its (g − prefix)-th match in the book's own order.
- **The orders** (`SORTS.LIST.ORDERS`): by book (title A→Z, the default), by year and most first are exact and jumpable, by the book
  rail (every book with its count), by a typed place, and by ‹ ›. A sample is seeded, one place a book in turn, and is headed "a sample
  of 40 of N", never as the whole. By chapter waits for one chosen book (Part 2).
- **A row** is the piece (a clause or a phrase marked inside its sentence), then title · author · year · paragraph, and "same line as
  N other places" where `library-repeats` holds the line. The chapter's own label comes with `library-chapters` (Part 2).
- **A tap** keeps the way back (`sorts.ret`: the screen, the list at its order and place, the row), shuts the board and drops the lock
  as ENTER does, and opens the reader at the piece (`echoGo(key, a)`, then `sortsSeat` stands it on the sentence that holds the piece).
  Back from that reader, by the phone's Back or the reader's own ‹, reopens the same list at the same row. **A hold** opens the row's
  card: the two sentences each side (the worker's `near` message), Open here, Read this book from the start.
- **A word kind** lists the rows of `library-words` that stand chiefly under it (one spelling under one tag), with their uses and
  books; the rows' uses add up to the drop, which counts uses, and the head prints both ("6 words · 1,165 uses"). A word's row opens
  the sentences that use the spelling, under any tag: walked in the word's busiest books first (`library-where` names its books when
  they are few), counted live beside the first page, each sentence once. Only letters, apostrophes and hyphens reach the pattern.
- **On the old app's bridge** the large books (`SORTS.LIVE.BIG`) are not read: their places keep their numbers, and the line under the
  head names them ("1 large book needs the app update to be listed: The Spectator, volumes 1–3").
