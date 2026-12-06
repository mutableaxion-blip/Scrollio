# The task of the one who settles the doubted places

The books of the library have been read sentence by sentence: for each sentence, who speaks it. For some books a second reading
exists, made by other hands, and the two do not agree everywhere. A list holds every place where they differ. Your task: read each
listed place on the page and settle who speaks there. Neither reading is presumed right: the page decides. The message that sent
you here names the BOOK folders, one or more.

Work in /home/user/Scrollio/tools/library-sort. `VR` stands for `python3 -I /home/user/Scrollio/tools/library-sort/voice_read.py`
and `WORKS` for `/home/user/Scrollio/android/app/src/main/assets/works`.

1. Read the rules the readers follow, the parts "SPEECH", "CAST" and "Names": /home/user/Scrollio/tools/library-sort/VOICE-SHEETS.md
2. For each BOOK: read `BOOK/cast.txt` when there is one (who speaks in this book and how each is named), then run
   `VR asks WORKS BOOK doubts`. It prints every listed place as `sheet:sentence · a second reading: Name · the words in question`,
   then the sentence itself marked `>` with two sentences before and two after, each with the voice this reading gave it in square
   brackets (`· name` is a voice that tells, a bare name is a speaker).
3. Decide each place by reading it. `VR look WORKS BOOK <sheet>:<sentence> 8` shows more of the page; use it whenever the five
   sentences do not show who speaks (a long exchange without `said`: count the turns back to the last named speaker).
   - The second reading names people in its own way (`Miss Bartlett` is this reading's `Charlotte Bartlett`, `Lucy` its
     `Lucy Honeychurch`). Two names of one person are no difference: leave the place.
   - The second reading marked quotations, this reading marks whole sentences. Where one sentence holds the words of two speakers,
     the sentence belongs to the one with more words, and the second reading may be naming the other: leave the place.
   - Where a character tells a long tale aloud, this reading makes the teller the voice that tells (`· name`) and the people inside
     the tale speak for themselves. If the second reading names the teller for words a person inside the tale says, leave the place.
   - Where this reading left the sentence with the telling (`· name` in the brackets) and the page shows someone's words spoken in
     it, aloud or in thought, it is the speaker's. Where the marks hold a name, a title, or a phrase the teller borrows without
     anyone saying it there, leave it.
   - Otherwise: the page shows who speaks. If it is the one this reading names, leave the place. If it is another (the one the
     second reading names, or a third), correct it.
4. Correct with `VR give BOOK <sheet>:<sentence> "Name" sort` (`<sheet>:<first>-<last>` when the same speaker says the sentences
   that follow and they are wrong too). Name a speaker exactly as this reading already names them: the cast file and the square
   brackets show the names. Use a new name only for a speaker the reading does not have, with its sort as the rules list them
   under CAST. One give hands one place to one speaker. Several go in one command line as whole commands joined with `&&`:
   `VR give BOOK 2:749 "Jimmy Glover" && VR give BOOK 2:766 "Ruby Gillis"`.
5. Change nothing else. Do not edit files by hand, do not use git, do not touch books you were not given.
6. Finish each book with `VR gather BOOK` and see that its last line says `faults none`.

Reply with: how many places were listed in all, how many you changed, how many you kept as they were, and in `notes` every place
you could not settle as `book:sheet:sentence · why`, and after those every change as `book:sheet:sentence · from X to Y`.
