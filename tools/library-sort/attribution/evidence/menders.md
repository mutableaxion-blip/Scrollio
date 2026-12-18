# Menders: what the result notes of 76 speaker-repair runs show

Sources: `scratchpad/sa/wf-digest.txt` (76 runs, 5–6 Dec 2026), the workflow scripts in `~/.claude/projects/-home-user-Scrollio/<session>/workflows/scripts/*.js`, the task texts `tools/library-sort/{QUIET,CHECK,DOUBT,READER}-TASK.md`, `VOICE-SHEETS.md`, the scratch task files `scratchpad/vt/{mend-quiet,reader-task,reader-task-a,reader-task-b}.md`, `voice_read.py` (the `quiet` and `check` commands), and the git log of the rule files.
Citations: run ids are written `wf_xxxx` (the first 8 hex digits of the id), and places are `book:sheet:sentence`.
Tags: **[RECORD]** means stated in a run, a file or a commit. **[INFERRED]** means my own reading or arithmetic. I found no credentials in these sources. The only secret-shaped strings are session URLs in commit trailers, and I have left them out.

## 0. Context you need first: the rules changed while the runs were going [RECORD, git log]
| time (UTC) | commit | change |
|---|---|---|
| 12-05 10:38 | (scratch `vt/mend-quiet.md`) | The mender's task text said to leave "a phrase of a few words quoted inside the writer's own sentence". At that time VOICE-SHEETS gave a sentence to the speaker only "when the speech is half of it or more". |
| 12-05 10:39 | 0c51aa6 | Added the `quiet` detector and the rule "the telling around the speech is only the tag". |
| 12-05 11:02 | 34c97b5 | A poet's or memoirist's own "I said, …" now counts as speech and goes to the teller. The commit gave 27 such sentences in 9 books. |
| 12-05 23:40 | f5ad8fe | "**No measure of half**". The commit says: "Checkers followed the older line and left speech with the telling." |
| 12-05 23:50 | 21ce7f0 | A main teller's tale set in quotation marks no longer counts as missed speech. The Time Machine had 176 false flags. |
| 12-06 00:03 | 9d4c7e8 | `quiet` widened to single marks and inset quotes. Before the change it caught only 1 in 3 of the gold quotations left with the telling. QUIET-TASK.md and `asks` added. |
| 12-06 00:05 | efa8f2a | `give` refuses a chained call. This was a response to the 45:2:749 cast corruption described in §6. |
| 12-06 04:29/04:38 | 021f4dd / 017927a | Rule that people inside a told tale speak for themselves (after Puck of Pook's Hill). DOUBT-TASK added. |

As a result, many "under half, left" decisions in the runs from 10:38 to 23:40 on 12-05 followed the rule in force at the time. They are not agent errors. The same constructions made after 23:40 are deviations from the rule.

## 1. Cost and yield by workflow type
All agents ran on Sonnet [RECORD, `model: 'sonnet'` in every script]. "Listed" means places the deterministic check flagged. "Given" means places the agent changed (given, corrected or changed). Yield = given ÷ listed.

| type | runs | books | agents | tokens | agent-sec (sum of run durations) | listed | given | yield | tokens/book | tokens/listed |
|---|---|---|---|---|---|---|---|---|---|---|
| mend-quiet-speech (12-05 10:38–10:42) | 8 | 91 | 91 | 7.29M | 1,299 | 2,177 | 1,456 | **0.67** | 80k | 3.3k |
| read-and-mend-books (read + quiet mend) | 16 (8 empty) | 43 | 279 | 22.1M (6.68M wasted) | 4,589 | 266 | 86 | 0.32 | 359k* | — |
| read-books-v2 (reader per sheet) | 38 | 124 | 339 | 46.1M | 16,829 | — | — | — | 372k | 164k/sheet; ~500 per speech line |
| check-read-sheets | 7 | 35 | 51 | 4.20M | 718 | 1,003 | 204 | 0.20 | 120k | 4.2k |
| read-quiet-places | 6 | 204 | 87 | 6.36M | 1,766 | 7,607 reported, **≈6,632 corrected** | ≈2,050 | **0.31** | 31k | 0.96k |
| settle-doubted-places | 1 | 10 | 5 | 0.46M | 118 | 179 | 23 | **0.13** | 46k | 2.6k |

*Successful runs only (15.4M ÷ 43). [INFERRED arithmetic from RECORD fields.]

- **Waste [RECORD].** Eight read-and-mend runs at 11:06 on 12-05 returned `[]` with "You've hit your 5-hour limit". They spent 6.68M tokens and produced nothing. In read-books-v2, 57 of 339 sheet replies are `null`. They come from the same limit, in two bursts: 12-06 00:08 (28 nulls) and 04:39 (29 nulls). That leaves 282 sheets read. Readers ran in sequence within a book (`for (const n of b.sheets)`), so one failed sheet leaves the rest of that book's later sheets without the cast from it.
- **Reader output [RECORD].** 92,358 speech lines, 402 `?` unsure, and 2,173 text faults over 282 sheets.
- **Repeated work [INFERRED from run args].** 35 book×type pairs ran more than once. Four check runs each covered 31246, 2413 and 2397 again. 31 books went through three or more pass types. Before the half rule changed, a pass decided "left"; after the change, a later pass redid the same place (examples in §6).
- **Reader pilot A/B [RECORD].** `wf_ab2218da` (task A: read in passes) and `wf_8dd2a356` (task B: read the whole sheet, then one Write) ran on hidden sheets 80011, 80012 and 80013. Speech lines were 901/899, 414/416 and 224/213. Unsure counts were 10/2, 3/1 and 0/1. Tokens were 476k against 490k. The current READER-TASK.md is byte-identical to A. **Lost:** the accuracy scores that decided A over B are not in the digest, and I found no score file in `vt/pilot/{A,B,As,T}`.

## 2. Why places were LEFT (false alarms) and GIVEN (true faults)
I counted these over the roughly 270 notes. Counts are of notes that name the class, not of places. Many notes lump places together ("the other 89 are titles…") [INFERRED].

### 2a. LEFT: what the detector flagged that is not speech
| # | class | weight | verbatim examples |
|---|---|---|---|
| L1 | **Title, name, term, "called X", nickname** | the largest class, in almost every note | 9105: "called "Receuil de pieces…", called "Reflexions Morales"… so none holds speech" (`wf_7ddcac67`). 70652:1:841 "only a term ("Shoggoths") and a book title" (`wf_008d79ed`). |
| L2 | **Short borrowed phrase inside the writer's or narrator's sentence** | very common in essays and letters | 1400:7:146 "Only "let it slip through my fingers" is quoted" (`wf_7f4d75b0`). 1342:1:858 "only the two-word fragment "very glad"" (`wf_7ddcac67`). |
| L3 | **Scripture or text citation formula** ("it is said (Ps. x)", "as it is said", "The Bible says") | 14368 Talmud left about 95%, 8547 Pirke Avot 67/67 | 14368: "Most are Talmud citations of scripture ("it is said (Ps. x.), "…""), which I left" (`wf_8feba015`). 8547: "the Pirke Avot's own "as it is said" scripture quotes" (same run). |
| L4 | **Hypothetical, imagined, negated, future or habitual words** | about 60 notes | 5200:1:218 "what his parents should have cried… hypothetical" (`wf_b69f8853`, `wf_8feba015`). 46:1:48 "Nobody ever stopped him… to say, 'My dear Scrooge…' negated and imagined" (`wf_e0fd61bd`). |
| L5 | **Figurative speech** (looks, eyes, objects, nature that "say") | about 20 | 514:7:310 "Beth's portrait face "seeming to say"" (`wf_0fb3c787`). 219:1:271 "the coast "whispering 'Come and find out'" is a figure of speech" (`wf_8feba015`). |
| L6 | **Written words on things**: sign, label, placard, note, handbill, inscription | about 15 | 219:1:1065 "'Hurry up.' is a written note" (`wf_8feba015`). 1254:1:23 "placard words" (`wf_e4a991f2`). |
| L7 | **Reported or indirect speech with a quoted fragment** | about 25 | 2413:4:726 "mother "declared it was 'all put on'" is indirect speech" (`wf_77f6bd0e`). 32:1:1693 "said she was 'a good old soul…'" (`wf_83989a2f`). |
| L8 | **The base voice's own words** (a self-quote, so giving it "would change nothing") | about 20 | 48438:1:661 "the speaker is already José Rizal (the base voice), so handing it over would change nothing" (`wf_3e9ea03c`). 6519: ""Kabir says…" Kabir is already the base voice" (`wf_9164fcc7`). 871:1:555 "Epictetus's own words, already his" (`wf_3fef83ce`). |
| L9 | **Contractions read as quotation marks** ('Tis, 'Twas, 'T is) | 3 poetry books | 16328: "all 40 are verse lines starting with "'Twas", marginal glosses, or translator footnotes" (`wf_e4a991f2`). 12242: "mostly 'T is / 'T was contractions" (same run). 18338: "'Tis/'Twas contractions" (same run). |
| L10 | **Sounds and animal noises** | about 10 | 12116:1:22 ""Bow-wow!" is a dog's bark" (`wf_6553a920`). 2413:1:807 "horses said "Tchk! tchk!"… a sound" (`wf_83989a2f`). |
| L11 | **Translator, editor gloss, footnote, glossary** | heavy in translations | 12219: "the other 74 are editorial notes and glossary definitions with translated terms in quotes" (`wf_e4a991f2`). 59709:3:1023 "a gloss in the translator's note" (`wf_513d0bcc`). |
| L12 | **A told tale or manuscript set in marks** (the teller is the base) | 10002, 2701, 19, 244 | 10002: "all 7… are the Recluse's own manuscript narration, set in quotation marks only because the frame narrator reads the manuscript aloud" (`wf_77f6bd0e`). 2701:4:523-790 "Ishmael telling a story aloud in quotation marks" (`wf_513d0bcc`). |
| L13 | **A tag sentence whose words fall in the next sentence** | about 8 | 1185:3:689 "Tag only (Duke of Argyll's words begin in the next sentence)" (`wf_3e9ea03c`). 14368:5:629 "only the tag, and the speech is the next sentence" (`wf_e4a991f2`). |
| L14 | **Furniture and text faults**: stray quote mark, caption, index of first lines, stage direction, cue list | about 10 | 2186:1:1653 "opens with a stray quotation mark but is narration" (`wf_83989a2f` and `wf_e4a991f2`). 59112:1:3573 "a lighting-cue list (editor's back matter)" (`wf_9164fcc7`). 18338:1:103 "index lines of first lines". |

### 2b. GIVEN: true faults the readers made
| # | class | examples |
|---|---|---|
| G1 | **Telling plus tag plus speech left whole with the base.** This is the target fault and is about 70% of the gives in novels. | 391: "Every place had speech joined to its telling and was given to the speaker" (19/19, `wf_e0fd61bd`). 1400: 115/126 (`wf_7f4d75b0`). 219: 92/99 (`wf_8feba015`). 12 Alice: 47/55 (`wf_e4a991f2`). |
| G2 | **Speech that opens at the end of a telling sentence and runs into the next**, where the next sentence is already the speaker's | 102:1:1013 "the next sentence is already his, so given" (`wf_3e9ea03c`). 31246:5:710 "opens his quoted memoir passage, which 5:711 continues" (`wf_98cda2ef`). 10056:4:12 (`wf_3e9ea03c`). |
| G3 | **A quoted writer or real person in an essay** (person, quoted) | 31246: 24 given to "Ahmes, Eudemus, Pappus, Euclid, Archimedes" (`wf_e4a991f2`). 2010: "Darwin's father, Robert Brown, Sydney Smith, Thomas Carlyle" (`wf_3e9ea03c`). |
| G4 | **Teller or poet's own speech** (after rule 34c97b5) | 6519: "Gave 96 places to Kabir" (`wf_e4a991f2`). 8774: 17/22 given (`wf_513d0bcc`). 5084: "myself said "No"" given to Huxley. |
| G5 | **Wrong speaker in a reply or turn** (the doubt and NAMED lists) | 2641:2:1960 "from Eleanor Lavish to Cecil Vyse (Cecil reads the novel aloud)". 67138:2:3201 "from Bill Gorton to Mike Campbell" (`wf_517d2bc3`). 2397:3:1244 NAMED flag rejected: "Anne Sullivan asks "Where is Helen?"" (`wf_590d1e11`). |
| G6 | **A listener's interjection inside a told tale** | 5230:2:581 "from Griffin to Dr. Kemp ("Art pots," suggested Kemp…)" (`wf_517d2bc3`). |
| G7 | **Collective or new minor voices** (crowd, the travellers, several voices) | 2701: unattributed cries "went to `the crew`" (`wf_513d0bcc`). 76: "the Grangerfords", "Tom and Bob Grangerford" (`wf_3fef83ce`). |

**Detector precision by book kind [INFERRED from per-book listed/given in the notes].** Dialogue novels run 0.6–0.95: 1400 0.91, 219 0.93, 12 0.85, 2554 0.74, 766 0.69–0.73. Children's books run 0.6–0.9. Essays, memoirs and letters run 0.02–0.15: 2397 2/113, 35698 3/123 and 4/106, 5084 4/105 and 4/101, 1185 7/96, 38097 3/53. Talmud and Pirke Avot run 0–0.06. Poetry with contractions runs 0–0.1: 16328 0/40, 12242 4/40. The `quiet` check is good for novels and mostly noise for non-fiction.

## 3. Recurring hard constructions
- **Told tales and frames [RECORD].** 2097, the Sign of Four [INFERRED title]: "26 were the same person under another name, or people inside Jonathan Small's tale" (`wf_517d2bc3`). Other told tales: Griffin in 5230, Imlac and Pekuah in 652, Gregson in 244 (§6), Marlow in 219, Town-Ho in 2701, the General in 10007, and the Hiawatha frame in 19.
- **Quoted letters [RECORD].** A letter read aloud: 766:11:502 "Given to Traddles: he says aloud the words of Micawber's letter… Could also be read as Mr. Micawber", which contradicts the rule that a letter belongs to its writer (`wf_0fb3c787`). Speech inside a letter: 514:5:374 "Amy speaks inside her own letter (base is Amy); left". The addressee's letter quoted: 35698:2:438 "You say, "I fear…" quotes the addressee's letter… left".
- **Epigraphs [RECORD].** 201:1:83 and 1:575 "epigraphs… whose speaker the page does not name, so I left them". 8492:2:535 "French verse epigraphs at chapter heads with no named author". 2895:2:299 "epigraph… attributed to Pudd'nhead Wilson's calendar… left". 58585:1:7 "given to Claude Bragdon, person, quoted (the epigraph)". Named epigraphs were given and unnamed ones were left.
- **Persona poems and the poet's "I" [RECORD].** 18338 (Dunbar), 14 "I said" places left (`wf_7f4d75b0`, before rule 34c97b5). 442 Teasdale left. 12242 Dickinson given in the same hour (`wf_9164fcc7`). 8774 Wordsworth: "the reading already files the poet's own quoted words as the base voice" (`wf_7ddcac67`), then 17/22 given after the rule (`wf_513d0bcc`). A speaker inside a lyric: 236:2:847 Parbati given, while 848, Shiv's reply, was "not listed… now inconsistent" (`wf_e0fd61bd`).
- **Scripture formulas [RECORD].** In the Koran (2800), "it shall be said to them" is passive. The agent made 14 guesses: "given to God", "to Saleh", "to the LORD", "to Pharaoh's summoners" (`wf_0229967e`). The rulebook says "God is a speaker only where the text reports God speaking", but the passive has no named speaker. "Thus saith the LORD" was left as mixed or hypothetical in 38097:1:377. A precept was left in 11030:1:172, while 20203:1:669 went to "the LORD" as person/quoted (`wf_e4a991f2`).
- **Commentary between verses [RECORD].** 398:1:1555 "the quoted words… are what Cain should have said… fewer than the commentary" (`wf_77f6bd0e`). 8547:1:1353 "scripture quote under half of sentence, left", against 1:1513-1514 "verse quote about half; gave to the Proverbs" (`wf_0fb3c787`).
- **Discourse with an imagined objector [RECORD].** Seneca: "hypothetical syllogism, given to an objector" and "hypothetical self-encouragement, given to Lucilius" (`wf_7ddcac67`), then "school syllogisms and imagined… speeches… stay with Seneca" (`wf_8feba015`). Epictetus 871, Pascal 18269 and Augustine 3296 were handled the same way. In 3296:4, Augustine's turns went to a new speaker "Saint Augustine" (character) beside the base "· Saint Augustine".
- **Crowds and groups [RECORD].** Names used for collective speakers include "the crowd", "several voices", "the people" and "Pooh and Piglet". Auld Lang Syne sung by everyone: "left them as telling" (766:4:1176).
- **Name collisions and aliases [RECORD].** "King Roquat" (22) against "Nome King" (128), kept the larger, in 517. "Charles" against "Charlemagne" in 391. "Monsieur Rouault, Old Rouault and Theodore Rouault" in 2413. "Eliza" and "Eliza Reed" in 1260. "Jo / Jo March" in 514. "Isabella" and "Sojourner Truth" across sheets of 1674. "the Sphere" and "Sphere" in 201. "the stranger", who is Mr. Jaggers, in 1400.
- **Disguise and text faults [RECORD].** A speaker in disguise keeps their own name, and agents followed this (1661:2:1009 Holmes, 58:1:55 Satan). A caption was read as text and given anyway (1260:5:1392 "{Will you give me that?"). Garbled transcriber text: 8547:1:1706. A sentence was cut off in the sheet: se-seneca-letters:1:891.

## 4. Differences by kind of book [RECORD notes, INFERRED synthesis]
The `quiet` check's precision for each kind is given in §2. What follows is what is hard in each kind.
- **Novels.** Turn-taking with no tags (67138 "Bill or Brett"), interjections, unnamed bit-voices, and names drifting across sheets.
- **Plays.** Shouts inside stage directions (7986:2:2861 went to "several voices"), and editor footnotes that quote play lines (779: "If the rules mean these to stay with the editor, undo them").
- **Scripture.** Citation formulas, and passive or unnamed speakers that push agents to guess. "the LORD" and "God" were mixed in one book and one run (2800:1:1604 against 2:2327).
- **Essays, science and history.** When a quoted writer counts as a voice is applied inconsistently, and agents filled in sources from memory (1325:1:480 Matthew Arnold).
- **Poetry.** Contractions, the rule churn over the poet's "I", and personification.
- **Letters and diaries.** Quoted letters of addressees, diary quotes ("Twain's own diary… stays with the teller", 2895:6:461-499), and quoted notes.
- **Children's books.** Animal sounds, chorused speech, "seemed to say", imagined voices (67098:1:870, left twice), and the author's introduction (67098 1:79 went to A. A. Milne).
- **Translations.** Glosses, transliterated greetings (2800 "Peace", "Three"), and glossaries (12219: 74 of 75 left).

## 5. Places the agents could not settle, grouped by why [RECORD]
1. **No tag in a run of dialogue, so the speaker cannot be told:** 67138:1:2527, 2:1028 · 2097:2:122 · 72:1:289 "Kaor!" · 61262:2:340 "Come in!" · 5230:1:1254 · 158:2:367, 4:146 · 766:1:107, 1:958 · 829:1:594 · 2554:3:1535, 6:362, 6:514 · 14368:4:153 · 1358:1:289, 1:299 · 9182:2:847 · 10007:1:76 · 2825:1:1174 · 73:2:700.
2. **Two speakers with equal words:** 5616:1:39, 1:172 "each have about four words" · 766:1:802 · 766:4:1208 · 6688:4:670 · 1400:1:639 "Murder!"/"Convicts!" · 158:2:186 (given to the sentence's subject) · 158:5:897 · 2800:7:130, 6:1210 · 35895:2:306 · 972:2:296. **No tie-break rule exists**, and agents used the subject, the longer speaker, or left the place.
3. **Unnamed quoted source:** 1185:1:1056, 1:1105, 1:1106, 2:79, 2:231, 2:729, 2:810 · 205:1:119, 4:705 · 38097:1:46, 1:387 · 1325:1:523, 1:376, 2:693, 4:708 · 201:1:83, 1:575 · 8492:2:535-536 · 6130:7:967 · 2526:1:1108 · 8824:1:680 · 52190:2:1008 · 3296:1:610.
4. **Unclear speech status** (hypothetical, figurative, mouthed, echoed): 2413:1:366 "If you should marry!" echo (left 3 times) · 4276:3:1014 "formed a 'No!'" · 9182:7:1151 echo · 2397:1:1232 exam question · 6688:8:373 · 33:3:916, 3:92, 2:82 · 3296:3:915, 1:748 · 4276:7:683.
5. **Unnamed speaker type in scripture:** 2800:2:181, 2:2306, 4:138, 6:712, 7:955 ("probably the keepers of hell", "probably the angels") · 14368:3:774, 3:789 · 14368:2:963-969 "types of Pharisee".
6. **The tool view was not enough:** 1400:2:421, 2:576 "The text I could see ends before any quoted words" (`wf_7f4d75b0`). 76:2:627-629 "the full text was cut off in the list, so these were not read in full" (`wf_3fef83ce`). 12219:2:1714 "not individually reviewed… truncated" (`wf_e4a991f2`). 1185 "Every place was read from the listing alone" (`wf_e4a991f2`). 11030:2:1462, 2:1753 "given from the list truncated view". **Cause:** `quiet` prints `sent(u)[:220]` (voice_read.py, quiet branch), so long sentences lose their speech.
7. **Out of scope (not listed, so not touched)**, which leaves speeches split: 158:3:141 · 7164:1:521 · 236:2:848 · 766:9:304 · 67979:2:532 · 159:1:1273 "Hold him!… probably belongs to the Beast People like 1272" · 767:2:310 "looks wrong; left untouched".
8. **Cast and tool faults:** 17 "speech overlaps at 561", where the agent stopped (`wf_806d8c7f`). 3825 "sheets read 1 of 2… I didn't investigate" (`wf_590d1e11`). 45:2:749 left a corrupted cast line needing a hand edit (`wf_74923e73`).

## 6. Agent error and inconsistency
**Same place, different verdicts across runs [RECORD]:**
- 31246:1:1170 (Eudemus) and 1:748 (Ahmes): left in `wf_434f9467`, left again in `wf_e0fd61bd` ("borderline"), then **given** in `wf_e4a991f2`.
- 244:1:1144 and 1:1235: `wf_77f6bd0e` "Gregson's own tale is his base voice… left". `wf_513d0bcc` "Gave… Tobias Gregson". The two runs contradict each other on the told-tale rule.
- 209:1:1384 (imagined child): left in `wf_434f9467`, left in `wf_77f6bd0e`, then given to "the children" in `wf_e4a991f2`.
- 4093:1:74 (Grant Allen): left in `wf_83989a2f`, given in `wf_513d0bcc`. 34413:1:163 (Godwin): kept with the base in `wf_98cda2ef`, given "although the editor's own words outnumber the quoted ones" in `wf_8feba015`.
- 15877:1:938/940, 2465:1:462/470, 1185:3:761/3:464 and 5084:2:815 were left before 23:40 and given afterwards. The change is legitimate because the rule changed.
- 2397:4:370, 4:850, 4:1068, 5:145 were left in `wf_590d1e11`, which started 23:40:35, 13 seconds before the rule commit. They were corrected in `wf_98cda2ef`.
- 64317:1:78 "he seemed to say": left in `wf_7a4997a3`, given to Tom Buchanan in `wf_8feba015`.

**The same kind of case decided differently [RECORD]:**
- **Name-only cries:** 391:1:969 "Rollant!" given to Oliver (`wf_e0fd61bd`), but 391:1:635, 2:66, 2:209 "Monjoie!" left "as the ensign's name" (`wf_513d0bcc`). Other name-only cries were left: 159:1:1030 "Prendick!", 2825:1:216 "Undine!" and 2776:1:626 "Clara!".
- **"Seemed to say" and "as much as to say":** given in 2701:1:600 (Queequeg), 2:704 (Bildad), 158:5:401, 500:1:760/1382 and 2500:2:344. Left in 514:4:531, 7:310, 46:1:1449, 16:1:1697 and 33:3:92.
- **Hypothetical self-address:** given in Seneca 4:614 and 4:699 ("given to Lucilius") and in 2527:1:570. Left in 2527:1:97 and in 871, 18269 and 23.
- **Quoted writer about 10–15 words in an essay:** given in 38097:1:53 (Goethe, "about 11 words, borderline") and 14591:1:121. Left in 31246:4:663 (a nine-word Pascal phrase) and 7524:2:122.
- **Letter read aloud:** 766:11:502 went to the reader, Traddles, against the rule that a letter is the writer's.
- **Measure of half after 23:40, against the rule:** 2186:1:1123 "narrator has more of the words" (`wf_83989a2f`). 535:1:287 "the narrator has more of the words" (`wf_e4a991f2`). 52190:2:576 and 1934:1:270 "shorter than the telling around it" (`wf_e4a991f2`). 851:1:79 "the telling has more words" and 23684:1:759 (`wf_513d0bcc`/`wf_8feba015`). 2465:1:462 is the counter-example: "I applied the rule that any spoken words go to their speaker." **[INFERRED]** "Two speakers: the one with more words" is being read as covering the base teller against a quoted voice, and the rulebook does not rule that out.

**Process errors [RECORD]:**
- **Miscounted lists.** Agents counted the `asks` output lines as places, and the reported "listed" field was wrong in 9 of the about 80 loads. Examples: "157 came from my first wc line counts… true figure is 63" (`wf_e4a991f2`), "249… true totals are listed 95" (`wf_513d0bcc`), "267… true total 95" (`wf_8feba015`).
- **Memory used against the rule:** 11:1:343 "`Pat`… from my memory", 1325:1:480/521 Matthew Arnold "from memory", and 6087:1:163 "from the story and not from the nearby sentences".
- **Skipped rules or checks:** 2130 "I did not read the "Who speaks" rules… my sed on that file printed nothing". [INFERRED] `vt/mend-quiet.md` sends agents to a part called "Who speaks", but VOICE-SHEETS' heading is "SPEECH", so the reference was stale. 2097:1:1119 "assumed Athelney Jones from the tag, not checked with look".
- **Sort errors:** in 1497, Homer, Plato and Jesus were filed as "character". 1041:1:337 Shakespeare was filed `character` and then redone as `person`. 12242 Dickinson was filed `poem` against `person`. `give` printed "new in the cast" for existing names (Madame Tuvache, Dr. Kemp, Mrs. Reed, Aunt Katy), because the cast is kept per sheet.

## 7. Candidate deterministic rules
Each rule cites its evidence above. Precision targets are to be measured, not assumed [INFERRED].
1. **R-TITLE.** Treat a quoted span as a term when it has no inner `[.!?,;]` and either of these holds: (a) the 0–4 tokens before it include `called|named|known as|entitled|titled|the word|term|so-called|nicknamed|styled|epithet`, or (b) every word is Title-Case and there are 1–6 words. Never route it. Evidence: §2 L1, the largest class (9105, 70652, 2388, 2680:3:907 "the pruner of my periods"). [RECORD, voice_read.py `quiet`] `inset()` already requires a stop inside the marks. The false alarms come from the `Q` branch, whose SAY list itself contains `called` and `the words`, so `called "the Cruel"` is flagged by design. That is the quickest fix.
2. **R-CONTRACTION.** In single-mark detection, treat `['’](?:Tis|Twas|T is|T was|Twere|Twill|em|tis|twas)\b` as an apostrophe. Evidence: 16328 (0/40), 12242, 18338.
3. **R-CITATION.** `(it is (said|written)|as it is said|the (Bible|Scripture|Holy Word|Midrash|Targum) says|saith the scripture)` together with a parenthesised reference like `\((Ps|Gen|Ex|Deut|Is|Prov)\.? ?[ivxlc\d]` means a citation. Label it `citation`, which by policy is telling, or `book` when it is quoted at length. Evidence: 14368 (about 95% left), 8547 (67/67).
4. **R-MODAL.** Mark a sentence `hypothetical` when a modal or negation window of 8 tokens before the SAY verb or opening mark matches `would|might|could|should( have)?|as if|as though|seemed to|as much as to|suppose|let (him|her|no man|any one) say|nobody|no one|never .{0,20}said|wanted to say|did not say`. Do not auto-attribute. Apply one written policy, which is currently missing (§6), and record the class. Evidence: L4 and L5, about 80 notes, and 7+ contradictions.
5. **R-SOUND.** A quoted span whose tokens are all in a lexicon of interjections and onomatopoeia (bow-wow, peewit, tchk, boom, ding/dong, hrumph, kertyschoo, yo-ho, tick tack, hurrah) and whose subject is an animal or object is a sound, so telling. If a person cries it, it is speech. Evidence: L10. 2446:1:4141 "Hurrah!" was given to Morten.
6. **R-WRITTEN.** `(sign|label|placard|inscription|notice|handbill|headline|telegram|wire|note|epitaph|tombstone|engraved|written|wrote|printed)` within 6 tokens of the mark gives class `written`. Signs stay telling, and letters or notes go to their writer, by rule. Evidence: L6. It also covers 972 "a tombstone" and 76 "the handbill" (given as `book`).
7. **R-CONTINUE.** When a sentence ends with an opening mark that has no closing mark, and sentence n+1 is already in X's run, give it to X. Evidence: G2 (102:1:1013, 31246:5:710, 10056:4:12); 15877:1:940 and 500:1:22/909/1325 are the same construction, left under the half rule in `wf_7a4997a3` and `wf_590d1e11` and later given or corrected; §5.7. Near-certain precision [INFERRED].
8. **R-PROPAGATE.** After any give to X at sentence n, propose n±1 when that sentence is outside every run and contains a mark that is unbalanced in a way continuous with n. Evidence: §5.7 (seven split speeches).
9. **R-SELF.** A first-person verb of saying (`\bI (said|cried|asked|answered|replied|whispered)\b`, `said I`, `quoth I`) in a stretch whose base is a person or poet goes to the teller's name, as a person or character. Evidence: rule 34c97b5. 8774 and 6519 flipped once the rule was known.
10. **R-ALIAS.** Before the doubt or NAMED lists are shown, collapse a deterministic alias table: the honorific plus surname of the full name, the given name alone, `Miss/Mr. X` matched to `First X`, and the per-book `names.json`. Evidence: in the settle run, 26 of 32 kept places in 2097/863 and 13 of 25 in 174/158 were "the same person under another name". The yield was 0.13, so most of the list is noise.
11. **R-COUNT and R-FULLTEXT (tooling).** `asks` should print `N places` as its final line and agents should copy that number. Listings should never truncate the sentence: replace `[:220]` with the full sentence, or mark `…[cut]`. Evidence: §6 miscounts and §5.6.
12. **R-STRAY.** A paragraph with an odd number of double marks, where the odd mark is the sentence's first or last character, is a `garbled` text fault and not speech. Evidence: 2186:1:1653, 2800:4:587, 2:2208.
13. **R-TALE.** Within a non-main teller's stretch, count paragraphs that open with a mark and do not close in the same paragraph. If there are at least 3 in a row, mark it as a tale set in marks, so the teller is the base and the bare-mark flags are suppressed. This extends `marked_tale`, which only covers the *main* teller. Evidence: 10002, 2701:4:523-790, 19:1:44-53, 244.
14. **R-WORDCOUNT.** Compute word shares for multi-speaker sentences deterministically. Add a fixed tie-break, for example the speaker named in the tag nearest the longer quote and then the grammatical subject. Emit `tie` with both candidates and do not hide the doubt. Evidence: §5.2.
15. **R-PROVERB.** `(as the (saying|proverb) (is|goes)|the old (saying|maxim|observation)|proverb|it (has been|is) said)` without a named person gives `a proverb | saying`, as one canonical name. The notes used "an old saying", "an old maxim", "an English proverb" and "a proverb". Evidence: 59709 (7 given), 829, 20203:2:190/536, 2701:6:239.
16. **R-NAMECRY.** A span that is a single capitalised token plus `!` and matches a cast name or place is a name cry. Decide the policy once: speech by the crier. Evidence: the Rollant/Monjoie split.
17. **R-NONFICTION ROUTING.** For the essay, memoir, letters, scripture and translation genres, `quiet` precision is 0–0.15. Run R1–R6 and R15 first, and send only the remainder to an LLM. For novels and children's books, precision is 0.6–0.95, so a cheap model with R7 is enough. Evidence: §2 precision by kind.

**Lost or unrecoverable from this record [RECORD/INFERRED].**
- The scores of the A/B reader pilot.
- The per-place decisions behind "the other N left" in about 40 notes. Only counts survive, and the answer files hold the outcome but not the reason.
- `vt/mend-quiet.md` and `vt/reader-task*.md` exist only in the scratchpad (not in git), so they are at risk.
- Most half-era books were listed again by read-quiet-places after the rule change: 2800, 3296, 18338, 442 and 43 all were. Whether every place left as "under half" was listed again depends on the widened detector. No run says so, and it is unverified.
