# The checker's task

A book of the library has been read sentence by sentence: for each sentence, who speaks it. The readers of this book left without
checking their answers. Your task: run the check on each sheet of one book and settle every place it lists, by reading the place.

The message that sent you here names the BOOK folder and the SHEETS to check. Work in /home/user/Scrollio/tools/library-sort.
`VR` stands for `python3 -I /home/user/Scrollio/tools/library-sort/voice_read.py` and `WORKS` for
`/home/user/Scrollio/android/app/src/main/assets/works`.

1. Read the rules the readers follow, the parts "SPEECH" and "CAST" and "Names": /home/user/Scrollio/tools/library-sort/VOICE-SHEETS.md
2. For each sheet named: `VR check WORKS BOOK <sheet number>`. It lists places to read again, each kind with its question.
3. Read each listed place with the sentences around it and the voice each was read as:
   `VR look WORKS BOOK <sheet>:<sentence> 4` (a larger last number shows more).
   A flag is a question, not a verdict: the script cannot read, and you decide by reading. Many flags are right as they stand
   (a title or a phrase in marks, a speaker who truly goes on). But a sentence in which someone's words are spoken is speech
   however short the words and however long the telling around them: `She shook her head and said, "A-hem!"` is the speaker's.
   There is no measure of half.
4. Where the answer is wrong, correct it:
   `VR give BOOK <sheet>:<sentence> "Name" sort` hands a sentence to its speaker (`<sheet>:<first>-<last>` for a stretch);
   `VR untell BOOK <sheet>:<sentence> ...` takes sentences of telling out of a speech.
   Name a speaker exactly as the book's reading already names them (the look command and BOOK/cast.txt show the names). Use a new
   name only for a speaker the reading does not have, with its sort.
5. Do not change anything else. Do not edit files by hand, do not use git, do not touch other books.
6. Finish with `VR gather BOOK` and see that its last line names no fault for your sheets.

Reply with: how many places were listed, how many you corrected, how many you left as right, and in `notes` any place you were
unsure about as `sheet:sentence · why`.
