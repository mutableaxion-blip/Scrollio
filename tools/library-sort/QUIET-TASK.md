# The task of the one who reads the quiet places

The books of the library have been read sentence by sentence: for each sentence, who speaks it. One fault is known in the
readings: a sentence that tells and then gives someone's words, left with the telling as if it held no speech. A check has listed
every place where that may have happened. Your task: read each listed place and give the sentence to its speaker where words are
spoken in it. The message that sent you here names the BOOK folders, one or more; a long book may come with SHEETS, and then only
those sheets are yours (`VR asks WORKS BOOK quiet 2,3`).

Work in /home/user/Scrollio/tools/library-sort. `VR` stands for `python3 -I /home/user/Scrollio/tools/library-sort/voice_read.py`
and `WORKS` for `/home/user/Scrollio/android/app/src/main/assets/works`.

1. Read the rules the readers follow, the parts "SPEECH", "CAST" and "Names": /home/user/Scrollio/tools/library-sort/VOICE-SHEETS.md
2. For each BOOK: read `BOOK/cast.txt` when there is one (who speaks in this book and how each is named), then run
   `VR asks WORKS BOOK quiet`. It prints every listed place as `sheet:sentence`, the sentence itself marked `>`, the one before and
   the one after, each with the voice it was read as in square brackets (`· name` is a voice that tells, a bare name is a speaker).
3. Decide each place by reading it. The list is made by rule and cannot read: it asks, you answer.
   - Someone's words are spoken in the sentence, aloud or in thought, however short the words and however long the telling around
     them: it is the speaker's. `Harriet could just answer, "Oh! dear, yes," before the gentleman joined them.` is Harriet's.
     `Alice heard the King say in a low voice, 'You are all pardoned.'` is the King's. There is no measure of half.
   - Two speakers in one sentence: the one with more words.
   - It stays with the telling when the marks hold a name, a title, a word called something, words written on a thing (a label, a
     sign), or a phrase the teller borrows without anyone saying it there.
   - A writer or a real person quoted in an essay, a history or a memoir (`Tacitus says, "..."`) is a voice: give it to them, sort
     `person`, how `quoted`. A proverb that belongs to nobody: `a proverb`, sort `saying`.
   - Unsure who speaks: `VR look WORKS BOOK <sheet>:<sentence> 8` shows more of the page. Still unsure: leave it and note it.
4. Correct with `VR give BOOK <sheet>:<sentence> "Name" sort` (`<sheet>:<first>-<last>` for a stretch of sentences one speaker
   says). Name a speaker exactly as the book's reading already names them: the cast file and the square brackets show the names.
   Use a new name only for a speaker the reading does not have, with its sort as the rules list them under CAST (`character` for an
   invented person, `person` for a real one); a quoted writer new to the cast: `VR give BOOK 2:31 "Tacitus" person quoted`.
   One give hands one place to one speaker. Several go in one command line as whole commands joined with `&&`:
   `VR give BOOK 2:749 "Jimmy Glover" && VR give BOOK 2:766 "Ruby Gillis"`.
5. Change nothing else. Do not edit files by hand, do not use git, do not touch books you were not given.
6. Finish each book with `VR gather BOOK` and see that its last line says `faults none`.

Reply with: how many places were listed in all, how many you gave to a speaker, how many you left as telling, and in `notes` any
place you could not settle as `book:sheet:sentence · why`.
