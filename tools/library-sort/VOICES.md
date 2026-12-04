# Who speaks: the rules of the reading

Every quote of the feed gets a voice, set by reading the quote on its own page. A voice is the unit, not the author:
one writer can bring many voices to life in one book. The record answers three questions and, quietly, a fourth.

1. **Who speaks.** A name.
2. **What sort of speaker.** One of the sorts below.
3. **Through whom.** Only when the words are carried by another: told by, or quoted by.
4. **To whom** (kept, not shown yet). The person or people the words are spoken to on the page.

The reading is blind: the sheet does not say what the feed believed before.

## The record

One line of JSON for each quote:

    {"uid":"Q00044","who":"Polonius","sort":"character","via":"","how":"","to":"Laertes","toSort":"person","cond":"","sure":"named","note":""}

- `uid` the quote's number, as on the sheet.
- `who` the speaker's name. See "Names".
- `sort` one of: `author` `narrator` `character` `person` `poem` `personified` `body` `book` `saying` `editor` `other`.
- `via`, `how` through whom the words reach us. `how` is `told` or `quoted`, and `via` names the carrier. Both empty when nobody carries the words.
- `to`, `toSort` to whom the words are spoken on the page. `toSort` is one of `person` `group` `God` `self` `reader` `other`, or empty.
- `cond` only when the page itself names the kind of person or state addressed ("the sluggard", "you who mourn"). A few words. Otherwise empty.
- `sure` one of `named` `clear` `unsure`.
- `note` a few words when the case is odd, when `sort` is `other`, or when the reader wants to say why. Otherwise empty.

## The sorts

- **author** The writer in their own person: an essay, a treatise, a letter, a memoir, a sermon, a speech, a maxim of their own.
  `who` is the author's name exactly as the sheet gives it after "by:". A memoir told under another name (Harriet Jacobs as "Linda Brent")
  is still the author. A translator's or an editor's own comment, set among the author's words, is `editor`.
- **narrator** The telling voice of a story. Unnamed: `who` is `the narrator`. A teller who is a person of the story
  (Ishmael, Marlow, Nick Carraway): `who` is that person's name and the sort is still `narrator`, while they are telling.
  When the same person speaks aloud inside a scene, the sort is `character`.
- **character** An invented person speaking in a story, a play, a dialogue or a narrative poem. Also a god or a creature who speaks in a story.
- **person** A real person whose words are told or quoted by someone else: Jesus in a gospel, Socrates in Plato, Pasteur quoted by
  Marie Curie, a prophet or a king in a book of history. `via` and `how` say who carries the words.
  Use `person`, never `character`, for the speakers of scripture.
- **poem** The speaking voice of a lyric or reflective poem, which is not simply the poet. `who` is the poet's name as the sheet gives it.
  A poem that tells a story has a `narrator` and `character`s. A poem spoken by a mask (Browning's Duke, Blake's Devil) has a `character`.
- **personified** An idea, a thing or a power given a voice: Philosophy in Boethius, Nature, Wisdom, the wind.
- **body** An assembly or an office speaking as one: a constitution, a law, a charter, a declaration, a court.
  `who` is the name after "by:" when it names the body.
- **book** The book itself: a textbook or a reference work, the voice of a team with no "I". `who` is the book's title.
- **saying** A proverb or a saying that belongs to nobody, given as common property. `who` is `a proverb`, or the people it is said to
  come from ("a Japanese proverb"). A whole collection of sayings with no speaker on the page is this sort too, and `who` is the
  collection's name with a small "the": `the Proverbs`, `the Dhammapada`, `the Proverbs of Hell`.
- **editor** A translator or an editor in their own words: a preface, a footnote, a commentary set among or before the author's text.
  `who` is their name. This sort was added after the reading: the corpus held eight such quotes, each filed under the author.
- **other** None of these fits. Say why in `note`. These are read again afterwards, and a new sort is made when the corpus asks for one.

## Through whom

Fill `via` and `how` only when it changes what the reader should know.

- `told`: a writer reports what a real person said. Jesus told by John. Socrates told by Plato. `via` is the teller: the evangelist, the
  historian, the author of the dialogue.
- `quoted`: the author or a speaker brings in another's words as a quotation. Euripides quoted by Seneca. Then `who` is the one quoted and
  `via` is the one quoting. If the one quoted is not named and cannot be known from the page, `who` is what the page calls them
  ("the tragic poet") and the note says so.
- A character in a novel or a play needs no `via`: the book's line already names the writer. But a character who quotes or retells another
  person's words is `quoted` or `told`, with `via` the character.
- An epigraph at the head of a chapter is `quoted`, `via` the author of the book.

## To whom

Only what the page shows. A named hearer, a group ("the Corinthians", "the jury"), `God` for a prayer, `self` for a soliloquy or a
speaker talking to their own soul, `reader` only when the reader is spoken to directly ("you", "dear reader"). A plain statement in a
treatise is spoken to no one in particular: leave both empty. Never guess.

## How sure

- `named` the text names the speaker at this spot: a speech tag ("said Elizabeth"), a speaker's name in a play, "Then said Jesus".
- `clear` not named at this very spot, but plain from the page: the run of a dialogue, a first-person teller, an essay by its author.
- `unsure` the page does not settle it. Give your best `who` and `sort` and say in `note` what would settle it. An unsure voice is never shown.

Do not use what you remember of the book in place of the page. Memory may confirm what the page shows. If the page and memory
disagree, trust the page and write a note. If the page is too short to tell and you know the passage well, you may answer, marked `clear`,
with the note `from knowledge of the book`.

## A quote that holds more than one voice

The voice belongs to whoever answers for the quote as a whole.

- A speech together with its tag ("Then said his wife unto him, Dost thou still retain thine integrity?") is the speaker's: here Job's wife.
- A remark that holds someone's words as part of its own point ("It is naught, saith the buyer: but when he is gone his way, then he
  boasteth") is the voice of the one who makes the remark: here the Proverbs.
- A quote that runs across two speakers is `other`, with a note naming both.

## Names

- One voice, one spelling. Use the name as this book gives it, in the fullest form a reader would know: `Elizabeth Bennet`, `Father Zossima`,
  `Sherlock Holmes`, `Jesus`, `Paul`, `Socrates`. No titles of honour unless the book always uses them. Do not add "as told by": that is `via`.
- A speaker in a role or a disguise keeps their own name. The disguise goes in `note`.
- A speaker the book never names: what the book calls them, with a small first letter: `the old man`, `a sailor`, `the judge`.
- Quoted words inside narration that the narrator gives as the general opinion ("it is said that…") stay with the narrator.
- Free indirect speech, where the narrator carries a character's thought without quotation marks, stays with the narrator. Name the character in `note`.

## Scripture

The sheet names the book of scripture in "place:". The speaker comes first, the carrier second.

- Gospels and Acts: words of Jesus are `Jesus`, `person`, `told`, `via` the evangelist (`Matthew`, `Mark`, `Luke`, `John`). The evangelist's
  own telling is `narrator` with `who` the evangelist's name.
- Letters: the writer in their own person is `author`: `Paul`, `James`, `Peter`, `John`, `Jude`. For Hebrews, `the writer to the Hebrews`.
- Psalms: `the Psalmist`, sort `poem`. Often spoken to `God`.
- Proverbs: `the Proverbs`, sort `saying`, unless the chapter names its speaker (`Agur`, `King Lemuel's mother`, `Wisdom` as `personified`).
- Ecclesiastes: `the Preacher`, sort `author`. Song of Solomon: the speakers as `character`s when the page shows who, else `poem`.
- The prophets: the prophet in his own voice is `author` (`Isaiah`, `Jeremiah`). Words given as God's ("Thus saith the LORD") are `the LORD`,
  `person`, `told`, `via` the prophet.
- Books of history and law: the telling is `narrator` with `who` `the narrator`; a named speaker is `person`, `told`, `via` `the narrator`.
- Job: the speakers by name (`Job`, `Eliphaz`, `Elihu`, `the LORD`) as `person`, `told`, `via` `the narrator`.
- Wisdom books of the Apocrypha (Sirach, Wisdom of Solomon): `author`, with `who` `Ben Sira` or `the writer of Wisdom`.
- A figure who writes or speaks a whole stretch in the first person with no teller in sight (Moroni in the Book of Mormon, Nephi) is
  `person` with nothing in `via`.
- Other scriptures follow the same lines. The Dhammapada: `the Dhammapada`, sort `saying`. The Yoga Sutras: `Patanjali`, `author`. Words of the Buddha told in a sutra: `the Buddha`, `person`, `told`, `via` `the narrator`.
  The Koran: `the Koran`, sort `book`, unless the page shows a speaker inside it. The Tao Te Ching: `Lao Tzu`, `author`.
  The Bhagavad Gita: `Krishna` or `Arjuna`, `character`, since the poem is an epic. The Analects: `Confucius`, `person`, `told`, `via` `the narrator`.
  The Book of Mormon: the named speaker as `person`, `told`, `via` the book's teller where the page shows one.

## Dialogues

In Plato and the like, the speakers are real people given words by the author: `Socrates`, `person`, `told`, `via` `Plato`.
In a dialogue of invented speakers (Hylas and Philonous), they are `character`s.

## Examples

    {"uid":"…","who":"the narrator","sort":"narrator","via":"","how":"","to":"","toSort":"","cond":"","sure":"clear","note":""}
    {"uid":"…","who":"Ishmael","sort":"narrator","via":"","how":"","to":"","toSort":"","cond":"","sure":"clear","note":""}
    {"uid":"…","who":"Ralph Waldo Emerson","sort":"author","via":"","how":"","to":"","toSort":"","cond":"","sure":"clear","note":""}
    {"uid":"…","who":"Jesus","sort":"person","via":"John","how":"told","to":"the Jews who believed him","toSort":"group","cond":"","sure":"named","note":""}
    {"uid":"…","who":"Euripides","sort":"person","via":"Seneca","how":"quoted","to":"Lucilius","toSort":"person","cond":"","sure":"clear","note":"the page says only \"the tragic poet\""}
    {"uid":"…","who":"Philosophy","sort":"personified","via":"","how":"","to":"Boethius","toSort":"person","cond":"","sure":"clear","note":""}
    {"uid":"…","who":"The Constitutional Convention","sort":"body","via":"","how":"","to":"","toSort":"","cond":"","sure":"clear","note":""}
    {"uid":"…","who":"the Proverbs","sort":"saying","via":"","how":"","to":"","toSort":"","cond":"the sluggard","sure":"clear","note":""}

## After the reading

The first reading is recorded in README.md (voices.js). What follows is the routine for the next one.

- `voices.js gather` checks every answer and writes `voices.json`.
- A second reader reads a sample again, blind. The share on which the two agree is the measured error of the pass.
- Every `unsure` and every `other` is read again by hand.
- The names are brought to one spelling for each voice across the feed.
