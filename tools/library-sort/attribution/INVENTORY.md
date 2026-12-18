# Speaker attribution in the Readfeed corpus: a knowledge inventory and a factory proposal

Written 2026-12-18 for any reader, human or AI (Claude, ChatGPT, Grok, later systems), who wants to examine, challenge or extend
the speaker-attribution work done on the Readfeed library between 2026-11-27 and 2026-12-08.
Nothing in the corpus, the app or the historical records was changed to write it. Credentials and personal details are left out.

## How to read this document

Every claim carries one of three marks.

- **[R] Recovered.** It is stated in a historical record: a commit, the repository's README or rulebooks, a workflow result, or a
  subagent transcript. The source is cited.
- **[A] Reconstructed.** It is computed from surviving artifacts, mostly by me on 2026-12-18: kept readings, answer files, gold
  scores re-run, and transcripts parsed by script. The command or file is cited.
- **[H] Hypothesis.** It is an inference or a proposal, not yet tested. Challenge these first.

Paths: `REPO` = the Scrollio repository, and `LS` = `REPO/tools/library-sort`. `SESSION` is the Claude Code session folder
`~/.claude/projects/-home-user-Scrollio/a6b4a068-…/`. `SCRATCH` is that session's scratchpad. `SESSION` and `SCRATCH` sit in a
temporary cloud container: see §9 on what is at risk. The three detailed evidence reports are in `evidence/` next to this file.

---

## 1. What was built, in one page

| Generation | When | Method | Unit | Measured result | Source |
|---|---|---|---|---|---|
| G1 rules | Readfeed 147 (11-27) | `speakers.py`: play labels, scripture "X said unto", prose words in marks with "said X" | sentence | On the gold corpus: 24.1% of quotations given, 93.0% of those right, so **22.4% right of all** | [R] LS/README.md §speakers.py |
| G1b sieves | Readfeed 148 | Six sieves after Muzny et al. 2017 (tag, pronoun, vocative, turn-taking, subject, the one name present) | sentence | 71.2% given, 77.8% right, **55.4% right of all**. Sieve 1 alone ("said X"): 25.0% given at **94.4% precision** | [R] same |
| G2 quote readers | Readfeed 193 (12-04) | 21 LLM readers (Fable) read each feed quote on its page, blind | quote (2,314) | A second blind reader agreed on *who* 97.4% (232 quotes). All 9 disagreements were about the sort, none about which person spoke | [R] README §voices.js; VOICES.md |
| G3 sheet readers | Readfeed 194, rounds 223–232 (12-05 to 12-06) | Each book cut into ~150k-character sheets with `⟨n⟩` before every sentence. An LLM reads in order and writes BASE (the telling voice), SPEECH (sentences holding someone's words) and CAST. Then deterministic checks list places for re-reading | sentence | Gold novels **96–99.7% right of all quotations**. Rules on the same sheets: 49–72% | [R] README §voice_read.py |
| G3 + repairs | rounds 228–232 | Menders, checkers, the readers' own self-check, a cast handed from sheet to sheet, hidden control sheets, blind settling of gold disagreements | sentence | Five hidden controls: 94.6–99.0% | [R]+[A] §3 |

The result in the app: 272 books read, 933,814 sentences, **426,645 with speech**, 14,752 cast entries, kept as
`LS/voice-reads/<key>.json.gz` and compiled into `works/library-speakers.units.gzt` (layer v3). The other ~625 books of the
897-book census carry G1 rule-made speakers only. [A] `voice-reads`, `SCRATCH/vt/census.json`

The central lesson of the record [R+A]: **rules alone were roughly twice as wrong as reading, and reading alone made
systematic, repeatable errors that rules could find.** Every later improvement paired the two: a reader decides, and a script
asks questions about the decision.

---

## 2. The rulebook: codified knowledge (all [R])

The rulebooks are the most valuable surviving asset. They are short, and every future system should read them in full:
`LS/VOICES.md` (sorts, via/how, to whom, certainty, scripture conventions), `LS/VOICE-SHEETS.md` (sheet reading, BASE,
SPEECH, CAST, names, text faults), and `LS/{READER,CHECK,QUIET,DOUBT}-TASK.md`. What follows is the knowledge in them, grouped
for engineering.

### 2.1 The ontology
- **A voice is the unit, not the author.** Eleven sorts: `author narrator character person poem personified body book saying
  editor other`. `editor` was added after the first reading found 8 translator's or editor's quotes filed under the author.
- **Through whom:** `how` = `told` (a writer reports a real person's words: Jesus by John, Socrates by Plato) or `quoted`
  (Euripides quoted by Seneca), and `via` = the carrier. A character in fiction needs no `via`.
- **Certainty:** `named` (a tag at this spot) / `clear` (plain from the page) / `unsure` (never shown).
- **The page beats memory.** Memory may confirm, never replace. A short page known well may be answered, marked "from
  knowledge of the book".

### 2.2 The rules of SPEECH (each one bought by a failure)
| Rule | The failure that produced it | Commit |
|---|---|---|
| Read on past the end of a long run before closing it | The Sermon on the Mount closed a chapter early | 324c0b0 |
| Count the turns: an untagged new paragraph opening a speech is most often the *other* person | Crime and Punishment: Raskolnikov's reply inside Porfiry's run | 7cf1678 |
| Telling inside a speaker's run is the base ("He was shaking with rage.") | Telling swallowed by runs | 7cf1678 |
| A sentence holding someone's spoken words is theirs; "the telling is only the tag" | Jekyll: "“Thank you, sir,” said Poole, and taking up his candle…" read as the narrator | 0c51aa6 |
| The teller's own `I said, "…"` is speech and goes to the teller (poet, memoirist, narrator) | 27 sentences in 9 books handled both ways | 34c97b5 |
| **No measure of half**: any spoken words make the sentence speech | Readers and checkers kept applying an older "half or more" line | f5ad8fe |
| A tale told aloud over pages: the teller becomes the BASE, and the people inside the tale speak for themselves | Heart of Darkness read two ways; Puck of Pook's Hill's knights given every line | 572dc6c, 021f4dd |
| A commentary between verses gets its own stretches | The Upanishads: 505 sentences of the commentator given to the scripture | 572dc6c |
| Name a scripture's own voice one way (`the Koran \| book`, "We" and "SAY:" are its voice) | Eight readers named the Koran four ways | 572dc6c |

### 2.3 Names
- One person, one spelling. Families are told apart: `Mr. Peggotty`, `Ham Peggotty` and `Peggotty` are three people. In
  scripture: `John the Baptist` vs `John the apostle`.
- The join rules (`join_names` in `LS/voice_read.py`) encode hard-won exceptions [R, code comments]:
  - A name with a small word is a description, and nothing joins into it ("Jesus" must not become "Mary the mother of Jesus").
  - A lone surname never joins a Mrs., Miss or Lady ("Watson" is not "Mrs. Watson").
  - A short name used fifty times as often as the one fuller name is someone else ("Jim" 388 is not "Jim Turner" 4).
  - Two names that each carry a reader's "who they are" note are kept apart (Mary, Tom's cousin, is not Mary Austin).
  - Scripture joins spellings only.
- **The cast hand-off (round 230):** each sheet's reader receives `cast.txt` with the earlier sheets' names and one-line
  identities. The README credits this with ending cross-sheet name splits; the evidence is §3.4.

### 2.4 Genre conventions (encodable as tables)
- **Scripture:** Gospels, `Jesus | person | told | via evangelist`. Every speech of God is `the LORD`. Proverbs, `the Proverbs |
  saying`. Ecclesiastes, `the Preacher | author`. Acts, `Luke | narrator`. Analects, `Confucius | person | told`. The
  Dhammapada, `saying`. The Gita, `character`.
- **Dialogues:** Plato's speakers are `person | told | via Plato`. When one speaker narrates the dialogue (Republic), the BASE
  is that speaker.
- **Plays:** stage directions belong to the playwright (`author`), and every labelled line to its speaker.
- **Frames:** diaries and letters that make up chapters change the BASE (`Jonathan Harker | narrator`).

---

## 3. What was measured (and what the measurements are worth)

### 3.1 Gold-corpus scores [R unless marked]
The gold corpus is the Project Dialogism Novel Corpus (PDNC; Vishnubhotla, Hammond & Hirst 2022, CC BY 4.0): 28 novels and
37,131 hand-marked quotations. Scored with `voice_read.py pdnc-score`; `WORKS=… pdnc-score` aligns the corpus to the
library's own editions.

| Book (scope) | Rules (G1b) | Reading | Source |
|---|---|---|---|
| Pride and Prejudice, whole, 1,270 speeches | 50.9% | 98.7%, later 99.5% | README |
| A Handful of Dust, sheet 2 | 48.9% | 96.7% → 97.3% (round-230 reader) | README |
| Hard Times, sheet 2 | 72.3% | 96.1% → 96.6% | README |
| Alice (whole) | | 91.2% → **98.4%** after the quiet repair | README |
| Emma / Anne of Green Gables / Dorian Gray | | 97.7→99.3 / 98.8→99.3 / 98.4→98.8 | README |
| Styles / The Sun Also Rises / A Room with a View | | 99.7 / 99.1 / 96.7 | README |
| The Sign of the Four | | 95.5 → 95.7 (the rest is Small's told tale, where corpus and rulebook disagree by design) | README |
| Winnie-the-Pooh | | 77.0 → 77.7 (the corpus splits Christopher Robin in two) | README |
| Hidden controls: Age of Innocence 2 / Howards End 2 / Man Who Was Thursday 2 / Passage to India 3 / **Night and Day 2** | | 97.4 / 97.8 / 98.3 / 94.6 / **99.0** | [R] README; [A] re-scored. Night and Day is not in the README |

### 3.2 The model trial, re-scored [A]
Re-run on 2026-12-18 from the surviving answer files in `SCRATCH/vt/gold-{haiku,sonnet,fable}` (copied first; the originals
untouched).

| Sheet (quotations) | Haiku | Sonnet | Fable | Note |
|---|---|---|---|---|
| A Handful of Dust 2 (878) | 92.4% | 96.7% | 97.8% | Haiku: 25 errors are an encoding fault ("Th?r?se de Vitr?"); the rest are turn flips (Brenda/Tony, Polly/Brenda) |
| Hard Times 2 (411) | 88.3% raw | 96.1% | 89.3% raw | **36 of Fable's 44 errors are one alias** the scorer does not join ("Tom Gradgrind" vs the corpus's "Young Thomas"). Alias-corrected: Fable ≈ 98.1%, Haiku ≈ 97.1% |
| Pride and Prejudice 3 (218) | 98.2% | (sheets 1–5: 98.7%) | 99.5% | |

- [R] Every production workflow reader ran on **Sonnet**, though Fable led the trial. The reason is not recorded (§9).
  (`evidence/main-session.md`, `evidence/menders.md` §1)
- [R] Haiku used 2.5–4.5× the output tokens of the others and was still least accurate (`evidence/readers.md` §5).

### 3.3 Is the readers' own "unsure" worth anything? [A]
Over 12 gold sheets (7,600 quotations, 309 scored errors, three models), readers marked 110 sentences `| ?`. **Only 19 of the
309 errors fall on them (6%).** A flagged sentence is about four times likelier to be wrong (17% vs about 4%), but 94% of
errors were made with confidence. Hamlet: 1,188 lines, 0 `?`. (Script: the `?`-calibration run of 12-18, against `pdnc-score
EV=2`.)
**Consequence:** self-reported doubt cannot be the abstention mechanism. Disagreement between independent channels has to be (§7).

### 3.4 The repair loops: precision of the deterministic questions
| Check (what it asks) | Listed | Real faults | Yield | Source |
|---|---|---|---|---|
| `quiet`: speech left with the telling, under the old "half" rule | 2,177 (119 books) | 1,456 | 0.67 | [R] README, wf digest |
| `quiet`, widened (round 231) | ≈6,632 (204 books) | ≈2,050 | ≈0.31 | [R] `evidence/menders.md` §1 (agents miscounted the listed figure as 7,607) |
| `quiet` on the newest readings (round 232) | 672 | 111 | 0.17 | [R] README |
| `tells`: telling swallowed by a speech run | 66 (41 books) | 58 | **0.88** | [R] README |
| `shifts`: an untagged reply given to the previous speaker | ~52 (59 books) | 10 | 0.19 | [R] README |
| `turns`: a run carried over another's turn | 41 books | 2 | low | [R] README |
| checkers on unchecked sheets | 1,003 | 204 | 0.20 | [R] menders §1 |
| doubts (gold disagreements, settled blind) | 179 | 23 | **0.13** | [R] README; most of the rest were aliases, two speakers in one sentence, or the gold itself wrong |

- **By kind of book [R, menders §2]:** `quiet` precision is 0.6–0.95 in dialogue novels, **0–0.15 in essays, memoirs, letters,
  the Talmud, Pirke Avot and contraction-heavy poetry** (`'Twas` read as a quotation mark). One cause is by design: the
  check's list of saying-words includes `called` and `the words`, so titles are flagged.
- **The readers' self-check [A, recovered on 12-18 from 1,122 workflow-agent transcripts in `SESSION/subagents/workflows/`].**
  The reader miner believed these transcripts lost; they are not. 335 readers ran `check`, listing 5,099 places at the first
  run (QUIET 2,495, NAMED 1,968, TELLING 224, STOP 201, SHIFT 140, TURN 71). 147 ran it twice. Between their first and last
  runs: QUIET 1,117 → 352, TELLING 186 → 29, SHIFT 62 → 11, TURN 34 → 8, STOP 81 → 33, **NAMED 863 → 73**. They corrected
  mostly with `sed -i` (123) and Python rewrites (51), rarely with the provided `give` (32) or `untell` (42), so their edits
  bypassed the tool's checks (see §5). (`evidence/selfcheck.txt`)
- **[H] Anchoring.** A NAMED flag disappears only when the answer changes. The rule behind it is wrong about one time in
  twenty, yet readers changed their answer in about 9 of 10 flagged places. Some of these are surely corrections, and some are
  probably capitulation to the script. A reviewing agent warned on 12-08 that "a model shown a label tends to agree with it"
  (`evidence/main-session.md`). **This is untested and is the single most important open question about the repair loop.**

### 3.5 What the numbers do *not* say (the most important section for a sceptic)
1. **The gold is novels only.** 102 of the 272 read books are novels. Self-reported doubt is highest exactly where no gold
   exists [A, `evidence/reads-stats.txt`]: unsure share of speech is letters 3.4%, memoir 2.3%, history 2.2%, maxims 1.7%,
   scripture 1.5% (the Dhammapada 100%, the Sonnets 40%, Lucretius 29%), against novels 0.37% and plays 0.06%. **No accuracy is
   known for scripture, poetry, essays, memoirs, letters or plays.**
2. **PDNC scores explicit quotations.** It does not score the BASE voice, the sort, `via`/`how`, speech without marks
   (Bible, Malory, Joyce), or false positives (telling given to a speaker). The reading's most consequential product, a voice
   for every sentence, is largely unmeasured.
3. **Development and test overlap.** Rules and checks were designed on Pride and Prejudice, A Handful of Dust, Hard Times and
   the ten library gold novels, then measured on them. Only the six hidden controls were out-of-sample, and they were cut from
   the same corpus that tuned G1b (`eval_pdnc.py` scored all 28 novels).
4. **Memory contamination is uncontrolled.** These are canonical texts. The rule "the page beats memory" was violated in
   recorded cases ("from my memory", 11:1:343; Matthew Arnold supplied from memory, 1325:1:480). [R, menders §6] How much of
   98% is reading and how much is recall is unknown.
5. **The scorer is fragile.** Alias mismatches move a sheet by 9 points (§3.2). `gold-aliases.json` is hand-grown and covers
   five novels.
6. **The readings mix rule versions.** The rulebook changed 9 times in about 28 hours while books were read [R, git log of
   VOICE-SHEETS.md]. The kept readings do not record which version a book was read under.

---

## 4. Patterns of attribution: what the readers learned

### 4.1 Clues that resolved speakers [R; examples from the rulebook, `evidence/readers.md` §3 and `evidence/menders.md` §3]
- **The explicit tag** ("said Marilla", "Marilla said", "said he"): the strongest clue, at 94% precision alone.
- **Turn parity in two-party dialogue:** count back to the last named turn. It breaks with three or more people in the room
  (the leading unsure class: "Bill or Brett; page gives no tag", 67138:1:2527).
- **Vocatives** ("Anne, …") answered in the next paragraph.
- **The play label**, made deterministic (Hamlet: 1,188 lines, 0 unsure). Label faults are a text-fault kind (`label`).
- **The scripture frame:** "said … saying", "Thus saith the LORD", verse headings.
- **The cast file:** knowing who is in the scene and how they are named. One measured hint: A Passage to India sheet 3,
  read without the two before it, scored 94.6%, the lowest control. [R] The inference that the cast "is worth about 3 points"
  is a one-sheet anecdote. [H]
- **Address forms in dialogues:** Republic, "I named the unnamed interlocutor Adeimantus, from the address in sentence 122".

### 4.2 Recurring difficult constructions (each one is a test case to keep)
| Construction | Example | Status |
|---|---|---|
| Speech inside a sentence of telling | "…was just in time to hear it say, as it turned a corner, 'Oh my ears and whiskers!'" (Alice) | Rule settled; was the largest error class (51 of 695 Alice quotations) |
| Untagged multi-party exchange | Brenda/Tony/Polly swaps; Helen/Margaret Schlegel swaps (Howards End control) | **Unsolved; the dominant residual error** [A §3.2, controls] |
| Tale told aloud | Marlow; the knights of Puck of Pook's Hill; Jonathan Small | Rule settled, but the corpus disagrees by design (Sign of the Four) |
| A tale set in marks by the *main* teller | The Time Machine (176 false flags) | Guarded (`marked_tale`) |
| A letter read aloud | Collins's letter given to Mr. Bennet on one sheet and Collins on another; Micawber's letter given to Traddles | **Rule exists, applied inconsistently** |
| Hypothetical, imagined, negated speech | "Nobody ever stopped him… to say, 'My dear Scrooge…'"; "as who should say" | **No policy; decided both ways** (menders §6) |
| "Seemed to say", "as much as to say" | Queequeg given; Beth's portrait left | **No policy** |
| A name cried | "Rollant!" given, "Monjoie!" left | **No policy** |
| Two speakers, equal words | 5616:1:39 "each have about four words" | **No tie-break rule** |
| Scripture passives | "it shall be said to them" (Koran): 14 different guesses | **No policy** |
| Prophet vs the LORD | Isaiah, Hosea, Ezekiel 43 | Genuinely ambiguous; keep it unsure |
| Commentary between verses | the Upanishads; the Talmud's "as it is said (Ps. x)" | Rule settled; detector noisy |
| The disguised speaker | Vincent Spaulding is John Clay | Rule: the own name, the disguise in a note |
| One name, two people across a book | Saul the king and Saul of Tarsus | **Not solved**: the layer keeps one name per book key |
| Dash and unmarked speech | Ulysses, Malory ("reported speech sliding into direct") | Readable; rules get 0 |
| Interior monologue, free indirect thought | Ulysses | Base by rule |
| Groups | "the crowd", "several voices", "the Grangerfords" | Named ad hoc; filed as `other` (281 cast entries) |

### 4.3 Differences between kinds of book [R+A]
- **Plays:** near-deterministic. Faults are in the text (labels).
- **Double-quote novels:** 96–99.7%. Residual errors are turn-taking and naming.
- **Single-quote novels:** G1 rules got almost nothing (David Copperfield 91 sentences, Oliver Twist 17). Readers are
  unaffected; the detectors needed a single-mark mode (round 231).
- **Unmarked speech (Bible, Malory, Joyce):** only reading works. Iliad: the rules gave 42 sentences, all wrong.
- **Essays, letters, memoirs, maxims:** sparse speech (8–11%). Marks are mostly citations, titles and terms. The question is
  which quotation counts as a voice; the "quoted writer about 10–15 words" call went both ways.
- **Poetry:** the difficulty is the sort and BASE (poem, persona, narrator), not who speaks. Contractions trip the detectors.
- **Translated Asian classics:** many speakers (119 in one book) and transliteration variants (Yen Yüan → Yen Hui).
- **Children's books:** animal sounds, chorused speech, imagined voices.

---

## 5. Bottlenecks, waste and process faults [R unless marked]
- **Cost:** the 53 voice workflows used about **86.6M tokens with 852 agents**, plus roughly 330 earlier Agent-tool readers not
  counted. A sheet cost **136–164k tokens**, about 500 per speech line. A ~150k-character sheet is roughly 40k tokens of text,
  so most of the cost is overhead: reading in passes, appending, the rulebook, the check. [A: arithmetic] A reader pilot that
  read the whole sheet first and wrote once saved nothing (476k vs 490k tokens), and its accuracy scores are lost.
- **The rate limit** voided 8 runs (6.68M tokens) and left 57 of 339 sheets unanswered. Books read in order with a cast lose
  the cast for later sheets when one sheet fails.
- **Rework:** 35 book-and-pass pairs ran more than once. Four check runs each re-covered the same three books. Rule changes
  mid-stream forced re-listing.
- **Tooling faults:**
  - The `quiet` listing cut sentences at 220 characters, so places were decided without seeing the speech.
  - Agents miscounted listed places (counting output lines), in 9 of about 80 loads.
  - The mender's task pointed to a section heading that did not exist.
  - Chained `give` calls corrupted a cast line (45:2:749); `give` was then made to refuse chains.
  - Readers edited answers with `sed` and Python instead of `give`/`untell`, bypassing the tools' validation [A].
  - Places outside a list were out of scope, leaving seven speeches split across sentences.
- **Consistency:** the same place was decided opposite ways in different runs: 31246:1:1170 left twice then given; 244:1:1144
  left then given on the same told-tale question; 209:1:1384, 4093:1:74. (menders §6)
- **Unmended text faults:** 1,890 logged (garbled 501, cut 371, furniture 356, joined 194, heading 184, …). None mended,
  because mending moves sentence numbers that every layer counts by. Nothing reads the faults file. [R+A]

---

## 6. From rediscovery to rules: what a script can do instead of an LLM

Every candidate below is [H] until measured; the evidence is cited. Ordered by expected value.

**A. Routing (before any reading).** The census (`SCRATCH/vt/census.json`) already holds per-book counts of double marks,
single opens and closes, dashes, verse references, play labels and "said". It can choose among these routes:

| Route | Signals | Recommended treatment |
|---|---|---|
| `play` | many line-initial labels | Deterministic label parser plus an LLM only for label faults and stage-direction shouts |
| `scripture` | verse references | A convention table (§2.4) plus the frame parser ("said … saying", "Thus saith") plus an LLM for prophet/LORD seams |
| `marked-dialogue` | marks ≥ 1/40 sentences and many "said" | Full pipeline (§7) |
| `unmarked-narrative` | few marks, narrative genre | LLM reading (rules fail: Malory, Ulysses, Iliad) |
| `expository` | essay, treatise, textbook, lecture, law; marks mostly citations | BASE by rule; the citation, title and term filters (C below); an LLM only for windows with a saying verb next to a mark, and for proverbs |

The unread 625 books hold ~468M characters (textbooks 102M, treatises 92M, lectures 9M, essays 22M) [A]. Reading them all
the G3 way would cost on the order of **400M tokens**. Most are `expository`, where an LLM is needed for a small fraction of
windows. [H]

**B. Deterministic pre-annotation (evidence for the LLM, never a verdict).**
1. Play labels with short-name expansion (`speakers.py`; "Ham." → Hamlet, but "France" stood for Francisco, so keep labels
   under a cast check).
2. Explicit tag sieve ("said X", "X said", "said he/she/I"): 94% precision.
3. **Continuation (R-CONTINUE):** a sentence ending with an unclosed mark whose next sentence is already in X's run goes to X.
   [menders §7.7, near-certain]
4. Propagation of a give to the next or previous sentence with an unbalanced mark (R-PROPAGATE).
5. Two-party parity propagation inside a conversation block (paragraph turns, with no third name in the window), emitted
   as a *constraint*, not an answer.
6. First-person saying ("I said", "said I", "quoth I") under a personal BASE goes to the teller (R-SELF).

**C. Deterministic negative filters (things that are not speech).**
- Title or term: no inner stop and (`called|named|known as|entitled|so-called|the word` before it, or all Title-Case 1–6
  words). **Remove `called` and `the words` from the saying-word list** (R-TITLE).
- Contractions `'Tis 'Twas 'T is 'em` are apostrophes (R-CONTRACTION).
- Scripture citation formulas: "as it is said", "it is written", "(Ps. x)" (R-CITATION).
- Written objects: sign, label, placard, inscription, telegram, epitaph (R-WRITTEN).
- Sounds: an interjection lexicon with a non-human subject (R-SOUND).
- A stray odd quotation mark at a sentence edge is a text fault (R-STRAY).
- Tales set in marks by a *non-main* teller (R-TALE).

**D. Policies to write down once (the LLM was deciding these differently each time):** hypothetical or negated speech
(R-MODAL, to be classed, not attributed), "seemed to say", name cries, equal-word ties (R-WORDCOUNT with a fixed tie-break and
a `tie` output), unnamed passive speakers in scripture, a letter read aloud, a quoted writer in an essay (the length
threshold), and canonical proverb naming (R-PROVERB). [menders §6–7]

**E. The ontology gaps the data asks for:** add `group` (crowd, chorus, "several voices"), `document` (newspapers, reports,
signs, letters as artifacts) and `thing` (an object or animal speaking: Ulysses' Gasjet and Waterfall) to cover the 281 `other`
entries [A]. Add a speech-status class: `spoken | thought | written | hypothetical | figurative | sound | citation`.

**F. Name resolution:** promote `join_names` plus the "apart" rule plus a per-book alias table to a component of its own,
and **apply it before scoring and before any disagreement list** (doubts were 87% aliases and the like).

What should *not* be ruled [H, sagacity]: deterministic rules should never overwrite a reading. The best rule (94%) is less
precise than the readers (97–99%) on the sentences it covers. Rules earn their keep as **cheap pre-annotation, filters and
detectors of disagreement**.

---

## 7. A proposed factory

### 7.1 Principles
1. **Two independent channels, then adjudication.** A blind LLM reading and a deterministic analysis are produced
   separately; neither sees the other. Agreement is the main evidence of correctness; disagreement is what gets escalated.
   (This keeps the record's blind-reading doctrine, which protected independence, while answering its cost.)
2. **Abstain rather than force.** Every sentence ends in one of: `attributed(confidence band)`, `unsure(candidates)`,
   `tie(candidates)`, `not-speech(class)`. Unsure is a first-class output, shown as such or not at all.
3. **Every decision has provenance:** the stage, the rule or model and its version, the evidence type (tag, label, parity,
   convention, inference, memory) and the time, kept in an append-only ledger. A correction is a new event, never an
   overwrite.
4. **Rulebook versions are data:** each reading records the rulebook hash. A rule change triggers a targeted re-check of only
   the places its constructions touch, found by the detector for that rule.
5. **Measure before and after every change**, on data never used to design it (§8).

### 7.2 Stages
| # | Stage | Kind | Input → output | Inspectable artefact |
|---|---|---|---|---|
| 0 | Text and units | det. | text → sentence units, known text faults masked as flags | units file, faults table |
| 1 | Profile and route | det. | census features → route per book *and per window* | route table with features |
| 2 | Structure | det. | headings, frames (letters, diaries, told tales), commentary stretches, play labels, verse refs → BASE proposal | BASE proposal with reasons |
| 3 | Speech candidates | det. | marks by book style, saying verbs, inset quotes, negative filters (§6C) → `candidate / not-speech(class)` per sentence | candidate list with the filter that fired |
| 4 | Rule attribution | det. | tags, labels, continuation, first-person, parity constraints → proposals with evidence type | proposals |
| 5 | Names | det.+hand | name variants → alias groups (join rules, apart, per-book table) | alias table |
| 6 | Blind reading | LLM (Sonnet-class, or Fable) | sheet with cast → BASE, SPEECH, CAST (the current format) | answer files |
| 7 | Compare | det. | channels 4+5 vs 6, after alias collapse → agree / disagree / one-sided | disagreement list by type |
| 8 | Questions | det. | the current checks (quiet, tells, shifts, turns, stops, seams) plus new parity and policy checks → flags | flag list |
| 9 | Adjudicate | LLM, stronger tier, wider window | each disagreement or flag, framed neutrally ("neither reading is presumed right", as in DOUBT-TASK) → decision or `unsure` | decisions with a one-line reason |
| 10 | Policy classes | det.+LLM | hypothetical, figurative, sound, citation, written → class labels per policy (§6D) | class table |
| 11 | Escalate | human | adjudication `unsure` on high-traffic places (feed quotes, the cast's first lines) | queue |
| 12 | Compile | det. | ledger → layer, with each sentence's band | layer + report |

- **Escalation economics [H]:** with agreement as the gate, the expensive model sees only disagreements. On gold novels the
  two channels should agree on the large tagged majority, so the adjudicator's load should be a few percent of speech
  sentences. Verify this number before committing to it (E4 below).
- **Cost levers [H]:**
  - Route `expository` books to window-only reading.
  - Give readers windows around candidate speech rather than whole sheets, for low-density books.
  - Cut per-sheet overhead: one read, a structured answer, the check run by the harness instead of by the reader.
  - Never run a book while the quota is near its limit (the null sheets).

### 7.3 Interfaces (portable across AI vendors)
- Keep the current answer format (BASE/SPEECH/CAST plain text). It is model-agnostic and has eaten 700+ sheets.
- Add a per-sentence decision record:
  `{key, sentence, status, who, sort, how, via, band, evidence:[{type, source, version}], ledger_id}`.
- Task texts are plain markdown with no tool-specific syntax beyond shell commands, so any agent can run them.

---

## 8. Testing on unfamiliar books, and knowing whether a change helped

### 8.1 Test sets
1. **The locked novel set [A].** Nine PDNC novels have never been read by the LLM pipeline: Mansfield Park, Northanger Abbey,
   Oliver Twist, Persuasion, Sense and Sensibility, The Awakening (all in the library, unread), Daisy Miller, The Gambler, and
   Where Angels Fear to Tread (prepared as a control, never read). Lock them. Score a change on them only once it has passed
   development, and record every look.
   - Caveats: G1b was tuned on all 28 novels, and four of the nine are Austen (one author's style dominates the set).
2. **Unfamiliar books [H].** Canonical texts invite recall. Two remedies, both cheap:
   - **The name-swap test:** consistently rename every character in a gold sheet (a fresh, plausible name map) and re-read it.
     The accuracy drop measures reliance on memory.
   - **New gold from obscure texts:** sample 200–400 speech-bearing sentences from rarely-read library books (low-download
     Gutenberg novels, translated plays, memoirs). Two independent annotators (two vendors' models, or a model and a human)
     label them blind; disagreements are adjudicated by a third. Report inter-annotator agreement: it is the ceiling.
3. **Genre gold [H].** A stratified, adjudicated sample per genre (scripture, plays, poetry, essays and letters, memoir,
   translated classics), scoring BASE, sort and `via` as well as who. This is the largest hole in the record (§3.5).
4. **The hard-case bank [A+H].** Turn every place in `evidence/menders.md` §5–6 (unsettled and contradicted) and the
   constructions in §4.2 into a fixed regression suite with adjudicated answers and a policy reference. Each future policy
   decision adds its cases.

### 8.2 Metrics
- **Right of all quotations** (PDNC style), reported both **raw and alias-resolved** with the alias map published. Score name
  resolution separately from attribution.
- **Risk–coverage:** accuracy of attributed sentences against the share attributed, since the factory abstains. Compare
  systems at equal coverage.
- **Calibration** of the confidence bands (expected calibration error, and the reliability table by band).
- **Per-genre and per-construction accuracy**, never a single pooled number.
- **Detector recall by seeded faults [H]:** inject known faults into a correct reading (drop a tag sentence from a run, swap
  two turns, cut a long speech short) and measure which checks list them. The record measured only detector precision (the
  yields), never recall: `quiet` caught "one in three" before round 231.
- **Anchoring audit [H]:** on gold, compare readers shown a rule's flag with readers not shown it. Measure answers changed
  toward the rule, split into right and wrong.
- **Cost per correct attribution** and tokens per sheet, by route.

### 8.3 Protocol for accepting an improvement
1. State the hypothesis and the metric in advance, in the ledger.
2. Run old and new on the development set. Use a **paired** comparison at the sentence level, with a bootstrap over sheets
   for confidence intervals, because errors cluster by sheet and scene.
3. Accept only if the interval excludes zero *and* the hard-case bank does not regress.
4. Every few accepted changes, score once on the locked set and record the number. If locked and development diverge, stop
   and look for overfitting.
5. Re-run the model trial whenever the model tier changes. The 12-18 re-score shows that model choice moves accuracy by 4–8
   points on the hardest sheets, and an alias can fake a 9-point gap.

### 8.4 First experiments, in order of information per token [H]
| # | Experiment | Cost | Question it answers |
|---|---|---|---|
| E1 | Read the six unread library gold novels with the current G3 pipeline unchanged | ~40 sheets | The honest out-of-sample baseline |
| E2 | The name-swap test on 3 gold sheets | 3–6 sheets | How much of 98% is memory |
| E3 | Two independent readers (Sonnet + Fable, or two vendors) on 6 gold sheets; disagreement vs `?` as the abstention signal | 12 sheets | Whether agreement can gate escalation |
| E4 | Deterministic channel (B1–B6) on the same sheets: coverage and precision, and its agreement rate with the reading | 0 LLM tokens | The adjudicator's load |
| E5 | Anchoring audit on NAMED flags | 6 sheets | Whether the self-check hurts as well as helps |
| E6 | 300-sentence adjudicated gold for scripture and for memoir and letters | annotation | The first numbers outside novels |

---

## 9. What appears to have been lost, or is at risk

**Lost [R/A]:**
1. **The main conversation of the work.** The session file begins 12-07 23:39; everything from 11-27 to 12-06 was compacted.
   None of the 12 compaction summaries mentions voices. The user's requests about speakers, the main agent's reasons, and the
   scores it printed survive only where the README or subagent records repeat them (`evidence/main-session.md`).
2. **The readers' reasoning.** Thinking blocks are stored empty. Reasoning survives in 78 long hand-back reports and the
   menders' notes.
3. **The scores of the reader A/B pilot** (`vt/pilot`), which decided "read in passes".
4. **Why production ran on Sonnet** when Fable led the trial.
5. **Per-sentence provenance.** The kept readings fold reader answers, checker gives, hand settlements and `names.json`
   together. Lost with it: who decided, under which rule version, with which model, and why.
6. The reasons behind about 40 "the other N were left" notes (only the counts survive).
7. "To whom" and `cond` exist only for the 2,314 feed quotes, not the sentence layer.
8. Promised and not done:
   - The re-reading of every `other`, with new sorts made from them.
   - The Saul/Saul split.
   - Mending the 1,890 text faults.
   - Mapping "who speaks" against the 54 speech acts (task #54).
   - A speaker filter in the sorts menu.

**At risk (exists now, in temporary storage, not in git) [A]:**
- `SCRATCH/vt` (200 MB): every sheet, answer file, faults file, cast, `doubts.txt`, `census.json`, `controls.json` (the only
  map of hidden controls to novels), the per-model gold answers, the mender and reader task variants, and layer snapshots from
  every round.
- `SCRATCH/pdnc` (40 MB): the gold corpus clone, re-downloadable.
- `SESSION/subagents` (895 MB) and `SESSION/workflows`: the only transcripts of 1,500+ readers.

The container is temporary. **Archiving the irreplaceable subset is the cheapest single act of preservation available.** That
subset: the answer files, `controls.json`, `census.json`, `doubts`, the gold model answers, and the workflow result JSONs
(~3 MB). It is not done here, because the brief forbade touching historical records and an archive is a decision for the owner.

---

## 10. Disagreements with the record (sagacity over agreement)
- The README's per-round "same voice for N of M feed quotes" figures measure **agreement between two LLM readings** (the
  quote readers and the sheet readers), not accuracy. The two share a model family and a rulebook, so their errors may be
  correlated. [H]
- "The reader's own check takes the mender's place" (README, round 230) is asserted, not measured. §3.4's anchoring signal
  argues for measuring it.
- "No other book of the 272 had the fault" (the told-tale fault, round 232) rests on the NAMED check, which is noisy outside
  novels. Treat it as unverified.
- The yields of the checks were treated as their quality. Yield is precision on what they list; without recall
  (seeded faults) a quiet list can look clean while missing most faults, as `quiet` did before round 231.
- **The half rule's legacy.** Readings made before 12-05 23:40 were repaired only where a detector listed them, and the
  detectors are blind in non-fiction (precision 0–0.15, recall unknown). Expect residual "under half" errors in the first ~120
  books, concentrated in essays, memoirs and poetry. [H]

## Evidence files
- `evidence/readers.md`: the reader transcripts (unsure categories, hard constructions, cost per sheet, model behaviour,
  12 candidate rules).
- `evidence/menders.md`: 76 repair runs (costs, yields, 14 false-alarm classes, 7 true-fault classes, contradictions,
  17 candidate rules).
- `evidence/main-session.md`: the main session (what survived compaction, and the model trial).
- `evidence/selfcheck.txt`: the readers' self-check loop, recovered from 1,122 workflow-agent transcripts.
- `evidence/reads-stats.txt`: per-genre statistics of the 272 kept readings.

Where the evidence reports say a record does not exist, check this document first: the self-check transcripts, which
`readers.md` §0–1 calls lost, were found afterwards in `SESSION/subagents/workflows/`.
