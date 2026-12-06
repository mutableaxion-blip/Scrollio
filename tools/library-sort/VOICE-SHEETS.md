# Reading a sheet: who speaks each sentence

You read one stretch of a book, in order. A mark `⟨n⟩` stands before every sentence. You say whose voice each sentence is.
The sorts of voice and the rules for names are those of VOICES.md. This page is all a sheet reader needs.

This is a reading task. Read the sheet from its first line to `=== END OF THE SHEET ===`. Do not use a script, a search or a
pattern to decide who speaks. The marks around speech differ from book to book: double marks, single marks, a dash, or none at all
(the Bible, Malory, Joyce). Only reading tells who speaks.

## How to work

You are given the sheet to read, the answer file to write, the book's folder and the number of your sheet. `VR` below stands for
`python3 -I /home/user/Scrollio/tools/library-sort/voice_read.py` and `WORKS` for `/home/user/Scrollio/android/app/src/main/assets/works`.

1. If the book's folder holds a file `cast.txt`, read it first: it is the cast the sheets before yours have named (see "Names").
2. Read the sheet to its end line. The Read tool returns only part of a long file in one call, so keep reading with the offset until
   you have seen `=== END OF THE SHEET ===`. Read every line yourself. Do not hand the reading to anyone else.
3. Work in passes so that nothing is skipped: read a few hundred lines, add the SPEECH lines for the sentences you have just read,
   then read on. Start the answer file with the heading line `SPEECH` (Write tool) and add later lines with Bash
   (`cat >> "answer file" <<'EOF2'` … `EOF2`). When the sheet is finished, add the BASE part and the CAST part at the end of the same
   file. The parts may stand in the order SPEECH, BASE, CAST. Each heading appears once.
4. Check your own answer before you leave: `VR check WORKS <book's folder> <sheet number>`. It says whether the file is in form and
   lists the places where readers before you have gone wrong, each kind with its question: speech left out, telling swallowed by a
   speech, a reply given to the one who spoke before, a long speech stopped early, a tag on the page that names someone else. Go back
   to the sheet and read each listed place again. A flag is a question, not a verdict: the script cannot read, and you decide. Where
   your answer was wrong, correct it:
   `VR give <book's folder> <sheet>:<sentence> "Name" sort` hands a sentence to its speaker (`<sheet>:<first>-<last>` for a stretch);
   `VR untell <book's folder> <sheet>:<sentence> ...` takes sentences of telling out of a speech. You may also edit the file.
   Then run the check once more. Places you have read again and found right may stay listed. Two runs are enough.
5. Write the faults of the text you met, if any, as told under "What you send back".
6. Reply as told there.

## The answer

A plain text file with three parts, each under its own heading line.

    BASE
    1-412 | the narrator | narrator
    SPEECH
    3 | Mrs. Bennet
    5-6 | Mr. Bennet
    9 | Mrs. Bennet
    14 | Mr. Darcy | ?
    CAST
    Mrs. Bennet | character | | the mother of the five Bennet girls
    Mr. Bennet | character | | her husband
    Mr. Darcy | character | | Bingley's rich friend

### BASE: the voice that tells

The voice a sentence has when nobody else is speaking in it. One line for each stretch: `first-last | who | sort`. The lines
together cover every sentence of the sheet, from 1 to the last, with no gap.

- A story: `the narrator | narrator`. A teller who is a person of the story: their name, `narrator` (`Ishmael | narrator`).
- An essay, a treatise, a memoir, a letter, a sermon, a speech: the writer, as the sheet names them after "by:", `author`.
- A textbook or a reference work: the book's title, `book`. A law, a charter, a constitution: the body that speaks, `body`.
- A book of lyric poems: the poet, `poem`. A poem that tells a story: `the narrator | narrator`.
- A play: the stage directions and headings belong to the playwright, `author`.
- Scripture: by the book of scripture the sentences stand in (the headings show it). The telling of a gospel: the evangelist, `narrator`.
  A letter: its writer, `author`. Psalms: `the Psalmist | poem`. Proverbs: `the Proverbs | saying`. Ecclesiastes: `the Preacher | author`.
  A prophet in his own voice: the prophet, `author`. Books of history and law: `the narrator | narrator`.
  Acts: `Luke | narrator`. Hebrews: `the writer to the Hebrews | author`. Each letter by the writer its heading names (`Jude`).
- A dialogue told by one of its speakers (The Republic: "I went down yesterday to the Piraeus"): that speaker, `narrator`
  (`Socrates | narrator`), not the author. A dialogue set out like a play, with speaker names before the lines: the author, `author`.
- A translator's or editor's introduction, analysis, argument or summary is `the translator | editor` or `the editor | editor`, even
  where it retells the book in the book's own words. It is not the author's voice.
- A scripture or a classic printed with a commentary between its verses: the verses are the voice of the scripture, the commentary is
  the commentator's (`Swami Paramananda | editor`, or `the translator | editor`). Give each its own stretch, however short, so the BASE
  part may run to hundreds of lines. Never give a whole chapter to one of the two when both are on the page.
- A book of parables and poems: a parable or tale that is told is `the narrator | narrator`; a lyric in the poet's own first person is
  the poet, `poem`. A book whose opening sets up a teller for all of it ("You ask me how I became a madman"): that teller, `narrator`.
- A tale told aloud by a person of the story over many pages (Marlow in Heart of Darkness, Victor Frankenstein to Walton): from where
  the tale begins that teller is the BASE (`Marlow | narrator`), not SPEECH. The frame's own teller keeps only the sentences where the
  frame breaks in ("He paused."). The people inside the tale speak for themselves, as in any telling: when Sir Richard tells the
  children of the fight, `"A plague on my sword," said he. "It has lost me my first fight."` is Hugh's, not Sir Richard's, and a book
  of several such tales (Puck of Pook's Hill, a ship's company each telling a yarn) changes its BASE with each teller. A listener who
  puts in a question (`"What did you do?" said Dan`) is SPEECH inside that stretch.
- Scripture outside the Bible: the text's own voice bears the scripture's name, `book` (`the Koran | book`, `the Upanishads | book`,
  `the Bhagavad Gita | book`); a collection of sayings is `saying` (`the Dhammapada | saying`, `the Talmud | saying`). In the Koran the
  "We" passages and the "SAY:" passages are the Koran's own voice; `God` is a speaker only where the text reports God speaking in a scene.
- The base changes when the teller changes: a new book of the Bible, a new story with another teller, a diary or a letter that makes up a
  chapter (`Jonathan Harker | narrator`), an essay by another hand, a translator's preface or footnotes (`editor`).
- Title pages, contents and headings stay with the base around them.

### SPEECH: every sentence that holds someone's words

One line for each sentence, or run of sentences, in which someone other than the base voice speaks: `n | who` or `first-last | who`.
A run is sentences next to each other, all by the same speaker.

- Words spoken aloud, words thought and given as speech, a song sung, a prayer said.
- A letter or a note given in the text or read out belongs to the one who wrote it, whoever reads it aloud.
- A sentence that holds a speech and its tag (`"I will," said Anne.`) is the speaker's. So is a sentence that tells and then gives a
  speech (`And Moses went up, and said unto the people, Fear not.`), however short the speech and however long the telling: there is
  no measure of half. Only a word, a name, a title or a phrase quoted in passing leaves the sentence with the telling.
- A sentence of pure telling between two speeches is not listed. It stays with the base.
- A long speech runs on until the page shows that it has ended: another speaker, a tag, or the telling taking up again. A sermon, a
  letter or a tale told by a character often goes on for pages and across a chapter heading. Before you close a long run, read the
  sentences after it and make sure the speaker has stopped. (The one fault found in the first whole book: a sermon closed a chapter early.)
- Count the turns in a dialogue. A new paragraph that opens a speech with no tag is most often the other person answering, not the
  same speaker going on: `"What has Nikolay got to do with it!"` ¶ `"Razumihin told me just now ..."` is two people. Keep track of
  who holds the floor, above all when one of them has a long speech or tells a long tale and the listener puts in a line.
- A sentence of telling inside a speaker's run is the base, even when it stands between two of their speeches: `He was shaking with
  rage.` and `(She pointed to a man in the crowd.)` are not speech. Neither is the number of a saying (`14.`) in a book of sayings.
- A tag that the marks have cut off as a sentence of its own (`⟨46⟩'Where to?' ⟨47⟩I asked.`) is telling: it stays with the base.
- Reported speech (`she said that she would go`) is not speech. Free indirect thought is not speech. Both stay with the base.
- A speaker who quotes someone inside their own speech: the sentence is still the speaker's.
- A sentence that holds someone's spoken words is speech, however much telling stands around them: `He turned to his partner, and
  said, "Sir William's interruption has made me forget."` and `"Thank you, sir," said Poole, and taking up his candle, he led Mr.
  Utterson back across the yard.` both go to the one who speaks. The telling is only the tag.
- Two speakers' words in one sentence: the one with more of the words.
- The teller's own words, spoken at the time, are speech too: `I said, "My youth is gone."` in a poem goes to the poet, `"God," said I,
  "be my help"` to Wordsworth, and a narrator who is a person of the story to their name in the story (`Jane Eyre`, `Linda`). A
  word or a phrase the teller once used, quoted in passing (`what I called her "testamentary disposition"`), stays with the base.
- A writer who quotes another's words at length (a verse, a cited passage, an epigraph, a saying): the one quoted. If only a phrase of
  a few words is quoted inside the writer's own sentence, it stays with the base.
- A single word or a title in quotation marks is not speech.
- A play: every speech goes to its speaker, the line with the speaker's name included. Stage directions on their own stay with the base.
- A dialogue (Plato): every turn goes to its speaker.
- Scripture: words said by a named speaker go to that speaker (`Jesus`, `the LORD`, `Moses`, `Job`). `Thus saith the LORD` and what
  follows as God's words: `the LORD`. Every speech of God in the Bible is `the LORD`, also where the page says "God said". A psalm is the base voice, not speech, unless it gives words to someone else.
- When you cannot settle who speaks, give your best answer and add `| ?` as a third field. Use it only for a real doubt.

Do not skip. Every sentence of speech in the sheet is listed, to the last page. Do not sum up, do not sample.

### CAST: every speaker once

One line for each name used under SPEECH: `who | sort | how | who they are`.

- `sort` is one of `character` `person` `narrator` `author` `poem` `personified` `body` `book` `saying` `editor` `other`.
  An invented person, a god or a creature speaking in a story or a play: `character`. A real person whose words are told or quoted
  (and every speaker of scripture, and Socrates in Plato): `person`. An idea given a voice: `personified`. A proverb or a saying that
  belongs to nobody: `saying`, with `who` like `a proverb`. A book quoted as a book (`the Bible`, `the Koran`): `book`.
  The teller of the story speaking aloud inside a scene (`"Call me Ishmael"` is telling, `"Aye," said I` is speech): their name, `character`.
- `how` is empty for a character. `told` when the base voice reports what a real person said (Jesus in a gospel, Socrates in Plato).
  `quoted` when the base voice brings in another's words as a quotation (Euripides in Seneca, a poet cited in an essay).
- `who they are` is a few words for the reader of the next sheet, so that they know the speaker when they meet them again: `Ellen |
  character | | Linda's daughter`, `Mr. Jaggers | character | | the lawyer, Pip's guardian`, `Tertullian | person | quoted | a Church
  father whose Apology Draper retells`. Leave `how` empty between the bars when it is empty. Write it for every speaker with more than
  a line or two; a passing voice (`a sailor`) needs none.

## Names

- THE CAST SO FAR. A book is read sheet after sheet, each by another reader. When the task names a cast file, it lists every speaker and
  every telling voice the sheets before yours have named, with a few words on who each is. When one of them speaks on your sheet, use
  that name exactly as it stands there, letter for letter, and the same telling voice under BASE when the same voice tells. Give a new
  name only to a speaker the cast does not have. If the cast itself is at fault (one person under two names, two people under one), keep
  to the name with more sentences and say so in one line of the faults file with the kind `other`.

- One person, one spelling, through the whole sheet. Use the name the book mostly uses, made full enough that it cannot be mistaken:
  `Elizabeth Bennet`, `Mr. Darcy`, `Mrs. Bennet`, `Sherlock Holmes`, `Father Zossima`. The line "NAMES THE BOOK USES MOST" shows spellings.
- Two people who share a name are told apart: `Mr. Bennet` and `Mrs. Bennet`, `Catherine Earnshaw` and `Cathy Linton`,
  `Tom Gradgrind` and `Mr. Gradgrind`. In scripture: `John the Baptist`, `John the apostle` (the evangelist who tells the gospel is the
  base, `John`), `Judas Iscariot`, `Mary Magdalene`, `Mary the mother of Jesus`, `Mary of Bethany`, `Simon Peter` as `Peter`.
- A family name alone is never enough when the book has two of the family: `Mr. Peggotty`, `Ham Peggotty` and `Peggotty` the nurse
  are three people.
- A translator or an editor whom the sheet does not name: `the translator`, `the editor`.
- A speaker in a disguise or under another name keeps their own name.
- A speaker the book never names: what the book calls them, with a small first letter: `the old man`, `a sailor`, `the landlady`.
- People who speak together: `the crowd`, `the sisters`, `several voices`.
- The pages under "BEFORE THIS SHEET" are there so that you know who is in the scene when the sheet opens. Do not answer for them.
- Do not use what you remember of the book in place of the page. Memory may confirm a name the page leaves short.

## What you send back

Write the answer file where the task says.

Faults of the text. You are the only one who reads every line of this book, so note what is wrong with the text itself where you meet
it. Do not hunt for faults and do not let them slow the reading: note the ones you see. Write them to a faults file beside the answer,
the answer's own name with `ans-` changed to `faults-`, one line for each: `sentence | kind | note` or `first-last | kind | note`.
The sentence is the number of the mark on your sheet. The note says in a few words what is wrong, with the wrong words quoted.
`kind` is one of:

- `cut`: a mark `⟨n⟩` cuts one sentence in two (`⟨46⟩"Where to?" ⟨47⟩I asked.` is not a fault, a name cut as `T. W. ⟨5⟩Higginson` is).
- `joined`: two or more sentences stand under one mark.
- `heading`: a heading is broken over two marks, run into the text, or names the wrong book or chapter.
- `garbled`: a misprint or a scanning error (`oone` for `one`, `WlND` for `WIND`).
- `missing`: text is missing: the page jumps, a passage breaks off.
- `twice`: the same passage stands twice.
- `furniture`: not the book's own text: a page number, a running head, a picture's caption or file name, a transcriber's note.
- `foreign`: a translator's or an editor's pages or notes stand inside the author's text.
- `label`: a play's speaker label is wrong or missing.
- `other`: anything else worth knowing, the cast file's faults among them.

Write no faults file when you met none.

Then reply with one line only: `done: <SPEECH lines> speech lines, <speakers> speakers, <how many ?> unsure, <faults> faults of the text`.
