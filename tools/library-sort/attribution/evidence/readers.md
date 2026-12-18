# What the reader transcripts show: speaker attribution by AI readers (Scrollio / Readfeed)

Scope: 430 subagent transcripts in `/root/.claude/projects/-home-user-Scrollio/a6b4a068-…/subagents/`. 417 are readers (described "Read …" or "Second reading …") and 13 are other jobs (build tasks, miners, and a "Foreman").
Cross-checked against: the 92 workflow run records in `…/workflows/wf_*.json` (results and logs only, no transcripts); `tools/library-sort/README.md`, `VOICE-SHEETS.md` and `text-faults.tsv`; git log 2026-12-04…06; the answer files under `scratchpad/vt/`.
Tags: **[RECORD]** means seen directly, with the source cited. **[INFERRED]** is my inference. Agent ids are shortened to their first 9 characters. The scanner script is `sa/parse.py` and its output is `sa/all.json`. Nothing was modified. No secrets were found. The only credentials-like strings were thinking-block signatures, which were not copied.

## 0. What the transcripts cover, and the main caveat

- [RECORD] The readers fall into four timeline groups (from each transcript's first timestamp):
  - **12-04 21h**: 21 `Read voices sheet NN` (fable-5-2) and 2 `Second reading, sheet N` (opus). This is the separate *quote-feed* task: about 100 feed quotes per sheet, written as JSONL with who/sort/via/how/to/cond.
  - **12-05 00h**: round 223, the whole-book sheet readers. KJV 27, Copperfield 12, Ulysses 9, Seneca 7, Republic 7, Iliad 7, Morte 5, P&P 5, Hamlet 1, plus the gold model trials. Also 51 readers that died at once with "You've hit your 5-hour limit" (Koran, Little Women, Apocrypha, Hebraic Literature, Gospel of Buddha, Frankenstein …).
  - **12-05 05h**: 100 `Read <gutenberg-id> sheet N`, 46 `Read sheet tN-NN` and 2 se-jesus.
  - **12-05 10h**: 93 `Read sheet tN-NN` (tranches t4–t6, prompt "Read …/vt/tN/NN.md and do exactly what it says").
- [RECORD] **Not one transcript calls `voice_read.py check`, `give` or `untell`.** Across all readers, a scan of Bash commands for `voice_read` finds 0 hits.
  - The self-check loop and cast file arrived in commit `ad4a338` (12-05 23:33): "readers get the cast, check their own answers, note text faults".
  - The first round to use them is `e05dda9`, round 230 (23:55). After that, all reading ran inside Workflow runs (`read-books-v2`, 38 runs, 339 agents). **Those agents' transcripts are not on disk.** Only their 160-character replies, structured results and logs survive in `wf_*.json`.
  - So everything below about the check loop is reconstructed from workflow results and the README, not from reader transcripts.
- [RECORD] **The readers' reasoning is not recoverable.** Assistant `thinking` blocks are stored empty, with only a signature. Free text between tool calls is almost nil: 71 short text blocks in 417 agents, 51 of them the usage-limit message.
  - The only stretches of reasoning are the 78 long SubagentHandback reports (KJV, gold trials, fable quote readers) and the checkers' `notes` fields in the workflow results (`sa/notes.txt`, 170 KB).

## 1. The self-check loop and the checkers (reconstructed from workflow results)

**[RECORD] Totals, summed over the `wf_*.json` results:**

| run | items | places listed | corrected | rate |
|---|---|---|---|---|
| check-read-sheets (7 runs; a checker rereads the places `check` lists for already-read sheets) | 51 | 1,003 | 204 | **20%** |
| read-quiet-places (6 runs; places from the widened `quiet` over 210 older books) | 80 | 7,607 | 2,057 | **27%** |
| mend-quiet-speech (8 runs; first `quiet`, books read under the old "half" rule) | 91 | ~2,177 (1,456 given + 721 left) | 1,456 | **67%** |
| settle-doubted-places (gold-corpus disagreements, reread blind) | 5 | 179 | 23 | **13%** |
| read-and-mend-books (mender after reading) | 43 | — | 86 given, 180 left | — |

- [RECORD] The README for round 231 says: "6,859 places were listed and 1,931 given"; "The quiet list of these books: 672 places, 111 given, a sixth of the rate of the older readings."
  - [INFERRED] Once the rule changed and readers had the check, `quiet` turned mostly into a false-alarm list (about 1 in 6 real). On readings made under the old rule it was mostly real.
- [RECORD] Which kinds the checker notes mention: QUIET dominates (214 mentions in `notes.txt`), then NAMED (51). TURNS, SHIFTS, STOPS and TELLS barely appear (1, 0, 0, 3).
  - So no per-kind counts for those last four can be recovered.
  - The README gives one figure from an earlier session: "the true count of the shifts check (10 faults, 17 sentences)" (commit `3e4bc31`).
- **NAMED** (a tag on the page names someone else) is mostly a false alarm. [RECORD] Examples:
  - `wf_590d1e11` 2397:3:1244: "NAMED flag says Captain Keller, but Anne Sullivan asks 'Where is Helen?', so the answer was kept."
  - 4517:1:925: "Jotham Powell is the speaker, so the page-tag flag naming Ethan was wrong."
  - Another checker: "The NAMED flags on 1:1659-1661 … 912-916 were all right as the readers had them. In each, the tag the rule found was on a neighbouring sentence or named someone else."
- **Why QUIET places were left alone** [RECORD, from the notes, in rough order of frequency]:
  - titles, single words or names in marks;
  - a short borrowed phrase inside the telling;
  - citations in essays and commentary ("essays and commentary few, their marks hold citations", README);
  - hypothetical, imperative or prescribed speech ("say, …"; Sirach's "Say not thou…");
  - imagined or unspoken words (209:1:1384, "imagined words one child says to the other");
  - reported speech;
  - inscriptions and labels ("pigeon-hole labels", "the poem's title 'The Haunted Palace'");
  - a tag sentence whose speech is in the next sentence (2413:4:1286 "telling that introduces a speech").
- **Why QUIET places were real** [RECORD]: a sentence that opens with telling and ends in words ("`…said Poole, and taking up his candle…`"). Old readings had left these with the narrator under the "half" rule. Example: Alice, "`…to hear it say, as it turned a corner, 'Oh my ears and whiskers!'`" (README round 231).
- **Faults of the check itself** [RECORD, git `21ce7f0`]: "The Time Machine's Time Traveller tells nearly the whole book inside marks; the bare-mark rule listed 176 of his sentences."
- **The rule that caused the most faults** [RECORD, `f5ad8fe`]: an older rule gave a mixed sentence to the speaker only "when the speech was half of it or more".
  - The reader transcripts show four mutually inconsistent private thresholds:
    - "whichever has more words" (KJV 1–4 `a9f89fe70`, KJV 3 `a95eb4992`, KJV 4 `a040453ed`);
    - "roughly a third or more" (KJV 24 `a202e3be7`);
    - "about half or more" (KJV 7 `a601f42e3`);
    - "mostly narration with a short quotation … left with the narrator" (P&P 2 `ada5a87cc`, gold P&P 4 `aef906337`).
  - The new rule is that there is "no measure of half". Rereading 33 books under it, 107 of 342 listed places were given (README).

## 2. Unsure lines (`| ?`)

- [RECORD] **Rates.**
  - The one-line replies in the transcripts: 287 sheets, 60,298 speech lines, 457 unsure (**0.76%**).
  - Workflow replies (`done:` lines): 372 sheets, 107,594 lines, 525 unsure (**0.49%**).
  - All answer files now in `vt/books/*/ans-*.txt` [reconstructed]: 737 files, 187,703 speech lines, 1,138 `?` (**0.61%**).
  - Highest rates: KJV 17, the Song of Solomon (27 of 122: "the sheet gives no speaker labels (bride, bridegroom and chorus turns)", `a21f0d53a`); KJV 29, the epistles and Revelation (12 of 57); Republic 2 (23 of 133); 12219 (22 of 79).
- **Categories, with examples** [RECORD unless marked]:
  1. **A short untagged reply among three or more people.** "`What did he say?`", "Bill or Brett; page gives no tag" (67138:1:2527); "`Let's go down.` could be Bill, Brett or Jake"; "`“Yeah.”`" (64317:2:32 Tom Buchanan); "`“Exactly.”`" (3289:1:933); "`“What?”`" (863:1:1907). Turn counting breaks once there are more than two people in the room.
  2. **"he said" with several men present.** Republic 1:509 "`'What do you mean?' he said.`" (Adeimantus ?). Republic 3: "In Book IX I named the unnamed interlocutor Adeimantus, from the address in sentence 122. In Book X … Glaucon, from sentence 431" (`a27013a18`).
  3. **Prophet or the LORD.** "places where the LORD's words and the prophet's blur in Isaiah" (`a21f0d53a`); "A few sentences in Hosea, Amos, Micah and Habakkuk could be read either way" (`a01b5808a`); "the altar measures in Ezekiel 43 … the LORD or the guiding man" (`aa167fe0f`); "he moved David … to say, Go, number Israel" could be the LORD or Satan (`a39d309ed`).
  4. **Imagined, hypothetical or "as who should say" speech.** Hard Times: "Mrs. Sparsit 'as who should say'", "a capitalist's words given without marks", "Stephen's direct thought" (`ab36ae526`); "the dream voice at 1137, taken as Harthouse" (`a2d702925`).
  5. **A group or an individual.** "crowd cries without marks" (`ab36ae526` 1167-1169, 1262); "a run of passengers' quoted remarks … several voices with '?'" (HoD haiku `a704a6e69` 2146).
  6. **Which of a pair.** "Mr. or Mrs. Gardiner", "Elizabeth or Jane" (P&P 4 `a981fd535`); "797-799, Lydia or Mrs. Bennet" (haiku and sonnet P&P 3).
  7. **A quote inside an essay, whose words.** 31246:4:378 Kepler, "for, as he says, '…'" (?); 3922:1:16-19 Anatole France; Seneca's "a procrastinator", "a proverb" (`a0b40d969`).
  8. **The source of an epigraph or footnote verse.** 468:3:344 "Prior"; "`Sic oculos…` I gave it to Virgil from memory" (`a27013a18`).
  9. **Reported speech sliding into direct speech** (Malory). "Several sentences slide from reported into direct speech without a break (357, 639, 780, 796, 1051, 612); 357, 639, 780 were given to the speaker, the others left" (`a59945be9`).
  10. **A paragraph break inside one speech.** "Paragraph breaks at ⟨405⟩, ⟨428⟩ … split what read as one speaker's continued speech; 405 and 428 are given to Ben Hacket with ?" (`a104c05a5`).
  11. **A borderline sort or base, not a speaker.** "Sentences 1452-1473, the virtuous-woman verses, go to Lemuel's mother. This is a real doubt: they may just be the base voice continuing" (`afbdce4d3`).
- [INFERRED] Use of `?` is uneven. Many readers with hard material report 0 `?`: Hamlet 1,188 lines with 0 (`ae6fbcf3c`), KJV 10 with 0, KJV 12 with 0 despite "Judgment calls on 'Thus saith the LORD'".
  - Calibration varies by reader, so `?` cannot serve as the only signal for routing.

## 3. Hard constructions the readers met (from reports and notes)

Each item below is [RECORD]; the source is in parentheses.

- **Letters read aloud, and who gets them.** Readers split.
  - P&P library sheet 5 (`afb906430`): "Mr. Collins's letter is read aloud inside Mr. Bennet's speech (378-411). I gave all of those sentences to Mr. Bennet, following the rule that a speaker quoting someone else … keeps the sentence."
  - Gold P&P 5 (`a8288ee82`): "I gave the letter's sentences to Mr. Collins, and 478 onward to Mr. Bennet."
  - The rule ("A letter … read out belongs to the one who wrote it") conflicts with the rule on quotes inside a speech. This is a live ambiguity.
  - The signature line `FITZWILLIAM DARCY.` (`ac6f81890`: "Tell me if you want it left with the base"), and letter dates or headings cut into their own sentences (`aef906337` 613-615, 635-636).
- **A tale told inside a frame.**
  - Puck of Pook's Hill was first read with every sentence of the told tales given to the teller. The rule was rewritten (git `021f4dd`, `017927a`).
  - "Art pots," suggested Kemp: Kemp's interjection inside Griffin's tale (`wf_517d2bc3` 5230:2:581).
  - Jonathan Small's tale: the gold corpus gives the inside speakers to Small, the readers do not (README; The Sign of the Four stays at 95.7%).
  - Glaucus's tale of Bellerophon given to Glaucus (`ae1a7b484`).
- **Dialogue turns in Plato.** Long strict alternations, which readers automated. Republic 7 (`a165eb3fc`) wrote a helper `fmt.sh "178:A 179:S …"`. Republic 8 (`a33a47f9b`) wrote `items=[(1,X),((2,4),S)…]` with `X="INTERLOC"`, then `sed s/INTERLOC/Adeimantus/`. Republic 4 (`a9e814c28`) wrote "alternating 670..733" in a loop.
  - [INFERRED] These readers judged the alternation by reading, then wrote it out by script. That is a turn-alternation prior any script could apply, but it hides a single break in the pattern.
- **Scripture conventions.**
  - "Every speech of God … `the LORD`, also where the page says 'God'" (`ad700c998`).
  - "Thus saith the LORD" goes to the LORD, not the messenger: corrections `s/^26-27 | Gad$/26 | the LORD\n27 | Gad/`, `436 | Shemaiah → the LORD` (`a5100a8e2`).
  - A prophet's own first person stays with the base (`a001e686e`).
  - "Characters inside a parable of Jesus stay with Jesus" (`a22fedc9c`).
  - Head-counts inside the LORD's speech frame: "I gave the LORD only the future-tense instructions … left the past-tense head-counts with the narrator" (`a040453ed`).
  - Ezra and Nehemiah's first-person memoir as BASE (`abd116063`).
  - Who tells Hebrews (Paul or "the writer to the Hebrews"; `af1ac37a8` used Paul).
- **Psalms and Proverbs.** "Almost all the psalms are the Psalmist's own voice, so SPEECH holds only the places where someone else clearly speaks" (`a3ac6c48a`); "Who is this King of glory?" left unlisted, "the text names no speaker" (`a6ba37478`).
- **Commentary between verses and the translator's voice.**
  - Republic 3 is entirely Jowett's "Introduction and Analysis", although the header says "by: Plato"; base `the translator | editor` (`a27013a18`). This led to the rule in `72486ae`.
  - An editor's footnote inside Malory: "Misnumbered xx. by Caxton" (`a59945be9`).
- **Free indirect speech and inner monologue (Ulysses).** "Bloom's and Stephen's unmarked inner monologue is left with the base; only dash-marked speech and a few clearly attributed quotes inside thought … are listed" (`a35af1e12`). Also: "Stephen's spoken story without a dash" (3160-3162).
- **Plays.** Group speakers made into names: "Marcellus and Bernardo", "Rosencrantz and Guildenstern", "Osric and the lords"; letters read aloud go to Hamlet (`ae6fbcf3c`).
  - The old rule layer had given "46 of the first clown's lines to Hamlet; 'France' stood for Francisco" (README). The `label` fault kind (53 in `text-faults.tsv`) records broken speaker labels.
- **Disguise and unmasking: rename once the page reveals the speaker.**
  - `s/^1002 | Vincent Spaulding/1002 | John Clay/` (`a5759cbbf`)
  - `s/^609 | the voice in the cabinet$/609 | Mr. Hyde/` (`a098212de`)
  - `s/the coachman/Williams/` (`a4be7b28f`)
  - `s/^198 | the voice$/198 | Cynthia/` (`a7b0138d6`)
  - `s/| the old woman$/| Mrs. Pegler/` (Hard Times; all three model trials did this because "the book names her at 1504")
- **Name variants and same-name people.**
  - Azariah son of Oded vs Azariah the priest, Joash king of Judah vs Joash king of Israel (`a5100a8e2`); "the men of the city" vs "the men of the city of Timnath" (`a601f42e3`); the evangelist `John` vs the apostle `John` (`a1582dfce`, flagged as a merge risk); `Ajax → Ajax Telamon` (`a9a2e3a58`).
  - Cross-sheet joins went wrong when automated: "'Jesus' into 'Mary the mother of Jesus'"; "Watson was becoming Mrs. Watson"; "Jim is not Jim Turner"; "all three [rule joins] were wrong: Mary … into Mary Austin; Brown the maid into Nancy Brown"; "King Roquat" and "Nome King" are one person under two names (README; `wf_434f9467` 517).
- **Dialect and archaic text.** Malory has no marks: "`O mercy Jesu! said the king, sith the times…`" (1251:6:435 ?) and "⟨352⟩ holds two turns in one mark" (`a59945be9`).
- **Personae and personified speakers.** Augustine's "the heavens", "the world", "Truth", "the eyes" as `personified` (`a1877d317`). The Madman and Almustafa named "from knowledge of the book" because the page says only "he" (`a096f1c58`, `aa5aeee16`).
- **Speech a book quotes from a book.** The Necronomicon "read inside the story" is `other` (`a0cd7ce77`); "Pudd'nhead Wilson epigraphs: character quoted via Mark Twain" (`a14565232`).

## 4. Process facts: cost, failures and repetition

- [RECORD] **Usage over the 417 readers:**
  - Output 4.46M tokens, cache read 240M, cache creation 41.6M, raw input 5.5K.
  - Per sheet (median): 7 assistant turns, 5–6 Read calls (3 on the sheet itself, up to 10), 2–3 Bash calls, 6–12K output tokens, about 0.6M cache-read tokens.
  - Recorded wall time per sheet: about 1–3 minutes (from timestamps; treat as approximate).
- [RECORD] **Workflow costs** (`totalTokens`/`agentCount`):
  - read-books-v2, with cast and self-check: **136K per sheet-agent**, against 79K for read-and-mend-books (no check).
  - Checkers and menders: 73–92K per agent.
  - [INFERRED] The cast and self-check raised the cost per sheet by about 70%. The sheets differ, so this is not a controlled comparison.
  - [RECORD] README: "Reading the whole sheet first and writing the answer once saved nothing (476 vs 490 thousand tokens), so the passes stay."
- [RECORD] **Coverage.** For the 364 sheets whose files still exist, the union of Read offset/limit windows covers every line of the sheet in 363 cases. The haiku P&P reader missed 1 line.
  - There were 41 Read errors, "File content exceeds maximum allowed tokens"; every reader recovered by paging (limits of 120–400 lines).
  - Order of work: 290 readers interleaved reading and writing as told; 53 read everything first; 6 reread the sheet after their last write.
- [RECORD] **Failures.**
  - 51 readers were killed instantly by the 5-hour usage limit (12-05 00h).
  - In the workflows, 110 + 57 sheet failures were logged for the same reason, with `reply: null` (e.g. `wf_*` logs "[read:9182:4] failed: You've hit your 5-hour limit").
  - The Foreman agent (`a11959e37`) had no Agent tool at depth 2 and replied "no agent tool". Nested fan-out is impossible.
  - Heredoc sentinels leaked into answers and were later deleted with `sed '/^EOF_MARK$/d'` and similar (`a098212de`, `a270e68e6`, `a517f5ab`, `a722d09fe`, `a8e334c3`, `a7c9b7df`).
  - Ordering bugs: "1434 placed after 1435-1436" (`a64f9822d`).
  - A broken self-made check: "My one scripted check was wrong (lexical sort), so it proved nothing" (`af1ac37a8`).
  - Miscounts: "217 (my count, not an exact one: `grep -c ' | '` … gave 313)" (`a22fedc9c`). Twice a reader was found without the rules file ("I need the rules file.").
- [RECORD] **Rule compliance.** No reader used grep or a script to *find* speech. All scripts touched only the answer file (format checks, CAST generation, renames, sorting).
  - The near-mechanical turn alternations in Republic 4, 7 and 8 come closest to the line.
  - [RECORD] 107 readers made in-place corrections with `sed -i` (118 edits). By type:
    - extending a run that stopped early: `297-301 | Zophar → 297-312`, `354-357 | Nestor → 354-362`, `577-610 | Job → 577-614`, `723-786 → 723-787`;
    - splitting a run: `358-388 | Satan → 358-375 Satan / 376-388 Jesus`, `42-47 → 42-45, 47`;
    - renaming or unmasking (see §3);
    - CAST `how` fixes (`| $ → | told`).
  - [INFERRED] "Stopped early" was the most common fault readers found in their own work. It matches the README's history of the Sermon on the Mount ending a chapter early.
- [RECORD] **Repetition that could be automated:**
  - every reader hand-wrote a CAST block, often with a python or awk loop over its own SPEECH names (`a202e3be7`, `a3b524aed`, `a87cf2f3e`, `a1877d317`);
  - every reader wrote its own checks: numbers rise, BASE covers 1..N, names in CAST;
  - every reader reread the full rulebook (16 KB) every time;
  - CAST sort and how are near-constant per genre: scripture is always `person | told`, KJV readers set it by `sed`;
  - garbled accent faults were re-reported independently by every reader of HoD and P&P ("Th?r?se", "t?te-?-t?te").

## 5. Model trials (3 gold-corpus sheets; scores reconstructed from the main session's `pdnc-score` output)

| sheet (quotations) | haiku | sonnet | fable-5-2 |
|---|---|---|---|
| A Handful of Dust 2 (878) | 92.4% | 96.7% | **97.8%** |
| Hard Times 2 (411) | 88.3% | **96.1%** | 89.3% |
| Pride & Prejudice 3 (218) | 98.2% | (whole book 98.7%) | **99.5%** |
| output tokens, HoD / HT / P&P | **130K / 72K / 45K** | 29K / 16K / 10K | 30K / 18K / 10K |
| turns, HoD | 24 | 11 | 7 |
| `?` on HoD / HT | 16 / 4 | 12 / 3 | 9 / 6 |

- [RECORD] Agent ids: haiku `a704a6e69`, `a11855101`, `ac6f81890`; sonnet `ac292d56a`, `a2d702925`, `ad9c57a79`; fable `a104c05a5`, `ab36ae526`, `adabead3c`.
- [INFERRED, strongly] Fable's low Hard Times score is a **naming** artifact, not a reading fault.
  - Haiku and fable wrote `Tom Gradgrind` (37–38 lines, about 9% of 411); sonnet wrote `Tom`.
  - `gold-aliases.json` later added exactly `"Tom Gradgrind": "Tom"`. README: "the son is 'Tom Gradgrind' in the book and an alias of the father in the corpus".
  - **The scorer's alias table changes model rankings.**
- [RECORD] Haiku used 2.5–4.5× the output tokens of sonnet or fable and 2–3.5× the cache reads, with the lowest accuracy. For haiku on this task, lower price per token did not mean lower cost.
- [RECORD] Haiku also produced a "speech overlaps at 1307" form fault (HT). Fable wrote the richest fault reports (cut marks, garbled accents, dropped dashes, picture captions).
- [RECORD] Quote-feed task: 21 fable first readers and 2 opus "second readers". Git `2be12de`: "A second blind reader agreed on who speaks in 97.4% of a sample of 232." Both models mark names taken "from knowledge of the book" (fable: 10–14 per sheet).

## 6. Genre differences

[RECORD from reports and README; INFERRED where noted]

- **Novels with double quotes.** Easiest, 96–99.7% on gold (Styles 99.7%, Sun Also Rises 99.1%, P&P 98.7–99.5%). What remains is untagged turns among 3+ people and mixed telling/speech sentences.
- **Single-quote novels.** The old rule layer "got almost nothing (David Copperfield 91 sentences, Oliver Twist 17)". The early `quiet` check missed them until it learned single marks; Alice went from 91.2% to 98.4% after the quiet pass.
- **No marks** (KJV, Malory). The Bible is decided by the frame: "said … saying," and Thus saith. Malory slides between reported and direct speech. KJV unsure is concentrated in the prophets, the Song of Solomon and the epistles.
- **Dash** (Ulysses). The rule layer got 0. Readers list dash speech and leave interior monologue in the base; 15 `?` on one sheet.
- **Plays** (Hamlet). Labels make attribution almost deterministic: 1,188 lines, 0 `?`. The faults are in labels (`label` 53).
- **Dialogues** (Republic). Strict alternation plus "he said" ambiguity, and translator's analysis pages inside the book. Some of the highest `?` rates (17%).
- **Essays, letters, maxims** (Seneca, Ball's History of Mathematics). Very few speech lines; marks are citations. `quiet` mostly false alarms.
- **Poetry and persona books** (Gibran, Blake, Keats). The difficulty is sort and BASE (poem/narrator/author/character/personified), not who speaks.
- **Translated Asian classics** (Analects, Talmud, Chuang Tzu). Very many speakers (93 in one sheet of Bryant stories, 119 in 7439) and name spellings (`Yen Yüan → Yen Hui`, "Laozi" vs "Lao Tzu").
- [INFERRED] For a third sheet read without the two before it (A Passage to India), accuracy fell to 94.6% (README). Cast continuity across sheets is worth about 3 points.

## Candidate deterministic rules (things a script could do instead of an LLM)

1. **Mark-free speech frames in KJV-style text.** `said|saith|spake … , saying,` and `Thus saith the LORD` mean speech follows, and God's words go to `the LORD`. Use a lexicon of verbs of saying. The LLM checks only the prophetic books.
2. **Play labels.** A speaker label at line start owns the speech up to the next label or stage direction. Joint labels ("Both", "All") become group names.
3. **Tags cut off as their own sentence.** `⟨n⟩'…?' ⟨n+1⟩I asked.` leaves n+1 with the base (already in the rules; a regex can apply it).
4. **Any words in marks plus a verb of saying in the same sentence** go to that sentence's speaker candidate. No measure of half. This is a `quiet` detector at higher precision. Suppress hits on single words, title case, and quotes under about 4 words with no saying verb.
5. **Strict two-party alternation.** Inside a stretch with exactly two named participants and untagged consecutive quoted paragraphs, alternate turns and anchor them to the tags. Emit a `?` when three or more people are in the scene. The Republic readers did this by hand.
6. **Continuation of an open quotation.** A paragraph that opens with a mark and has no closing mark carries the same speaker on (the "stops" fault). Extend the run until a closing mark or a new tag.
7. **The CAST block** is generated from SPEECH names, with sort and how defaults per genre (scripture `person | told`; novels `character`). The form checks (numbers rise, BASE covers 1..N, one heading each) belong in a validator, not in the LLM.
8. **Unmask renames.** When the page later names an unnamed or disguised voice ("the old woman" becomes Mrs. Pegler), propagate the rename across the sheet and later sheets from a who-they-are table.
9. **Name joins.** Never join a descriptive name ("Mary the mother of Jesus"), never join a bare surname into Mrs./Miss/Lady, never join two names that each have a who-they-are line. Apply a gold-alias table before scoring.
10. **Text faults.** Accent loss (`?` inside a word), picture captions, `[Picture:`, cut abbreviations (`Mr. ⟨n⟩Darcy`, `T. W. ⟨5⟩`) and headings run into text can be detected before reading. These are re-reported today by every reader.
11. **Routing signal.** Send to a stronger reader the sentences with 3+ participants, an untagged reply, prophetic books, a letter read aloud, a told tale, or a reported-to-direct slide. Do not rely on readers' `?`, which is poorly calibrated.
12. **Heredoc hygiene.** Validate that no answer line is a sentinel such as `EOF*` and that SPEECH is sorted.

## Gaps: what the transcripts do not show

- The transcripts of every reader, checker and mender inside Workflow runs. Rounds 228–232 used about 850 agents, including all uses of `check`, `give` and `untell`. Only result JSON and 160-character replies survive.
- The readers' thinking (stored empty) and therefore the step-by-step reasoning on hard cases.
- Counts per check kind (quiet, tells, shifts, turns, stops, named), before and after, per sheet.
- Which version of `VOICE-SHEETS.md` each reader saw. The rulebook changed several times that day; my parse kept only 300 characters of Read results.
- Reader transcripts from before 12-04 21h, including the quote-feed readers of Readfeed 193 apart from these 23.
- Ground truth outside the gold corpus. Accuracy for scripture, plays, essays and translated classics is unmeasured; only feed-quote agreement exists (1,294 of 1,317).
- Controlled cost comparisons. The model trials are one sheet per book and one run per model, with no repeats and no variance.
