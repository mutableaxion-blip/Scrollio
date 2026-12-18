# Main session record: what it holds about speaker attribution (and what it does not)

Source: `/root/.claude/projects/-home-user-Scrollio/a6b4a068-0ac5-5b78-b818-8ba5044f95f3.jsonl` (75.8 MB, 14,777 events).
Tags: **[RECORD]** = quoted or counted from a surviving record, with timestamp/uuid. **[RECON]** = recomputed by me from surviving artifacts (read-only; scoring printed to stdout only). **[INFERRED]** = my hypothesis.
Secrets: none were copied. The user's e-mail appears in compaction summaries and is left out here.

---

## 0. The headline finding: the main thread's speaker work is not in this file

- [RECORD] The first event is at **2026-12-07T23:39:29Z** (uuid of the first compaction summary `4998a5c1-85d0-4276-8430-b453dbcbf9b6`, 23:42:52Z). The last is at 2026-12-18T20:58Z. Event types: assistant 1,969, user 1,220, system 110, plus 12 compaction summaries. A `derived-from` event records `via: resume` and `via: compact`.
- [RECORD] Git dates for the speaker work: Readfeed 147/148 on **2026-11-27**. Readfeed 193 on **12-04 22:06**. Readfeed 194 / round 223 on **12-05 00:53**. Rounds 224–232 between **12-05 05:21 and 12-06 04:38**. Readfeed 195 (search by character) at **12-06 09:28**, and the Scroll Strips library tools at 09:53.
- **[LOST]** So all of it falls before this file's first event: the user's own words about voices, the main agent's reasoning, its decisions, and the scores it printed. The text before 2026-12-07T23:39 was replaced by compaction. The first summary covers only the kinds/blob-pool work. **None of the 12 compaction summaries** (12-07 23:42 → 12-17 04:53) holds a list of pending voice work. The only speaker items in them are incidental (§5).
- [RECORD] These surviving records do cover the era, and other recoverers should use them:
  - `subagents/*.jsonl`: 430 Agent-tool subagents. The voice readers are listed in §2.
  - `subagents/workflows/wf_*/`: the per-agent transcripts of the workflows.
  - `workflows/wf_*.json`: 53 voice workflows, each with args, tokens and status. Their scripts are in `workflows/scripts/`.
  - `tool-results/`: about 222 persisted tool outputs dated 12-05 and 12-06 (sheet excerpts, cast files, check output).
  - Scratchpad `…/scratchpad/vt/` (200 MB: books/, gold*/, pilot/, controls.json, layer-*.gzt snapshots, reader-task*.md, prompt.tpl, quiet*.txt, *.out from checks).
  - Scratchpad `…/scratchpad/pdnc/repo` (40 MB, the PDNC clone).
  - **[INFERRED] Risk:** the scratchpad sits in /tmp, and the README treats some of it as authoritative. The hidden-control key (`controls.json`) is "kept by the one who runs the round" (voice_read.py l.440) and exists only there.

---

## 1. User messages about speakers, voices or tagging in this file

- [RECORD] **No user message in this file asks for speaker work.** All 98 real user messages are about blobs and sorts, haptics, policies, readers-in-style, Leeriana, metrics, Carry/Pocket and Scroll Strips.
- Tangential messages:
  - [RECORD] 2026-12-08T03:11:01Z, uuid `8ac39d1b-8fab-41b3-8038-dbb185e842d5`. The user pasted a side-question answer ("Speculation, grounded in what's already in the repo") into a message about truth ("Above all we must value truth it's transparency it's transmission it's timing…"). It contains: *"**The cast files.** 272 books have known speakers from the voice reads. Drops that are *who speaks*, crossed with the 54 acts — commands, promises, reports — is a map of a novel's social world. That isn't grammar at all, and the pool is the only surface in the app that could draw it."* The assistant banked it as task #54, "Later: the pool as a portrait, not a menu (POOL-FUTURE.md)" (03:18:32Z, uuid `2ce3ec47-…`). It was still **pending** at 06:31Z and never done.
  - [RECORD] 2026-12-08T16:11:11Z (`75a1b58c-…`): "Enable to filter by book by chapter in any given book and anything else you can think of like genre…". The design workflow listed speaker as one possible filter: "Filters: genre or shelf kind, author, era, series, book, chapter within a book, and more (act, speaker…)" (compaction 12-08 17:08). [RECORD] The data map (12-08 17:52Z, `6f673bb0-…`) found that **"The speakers layer covers 847 books with 23,396 voices."** No speaker filter appears in Part 1 of SPEC.
  - [RECORD] 2026-12-08T18:19:24Z (`8b67591b-…`) asked for "one of a kind" narrowing. The assistant's brief (18:20:57Z, `6a888f8a-…`) defines a unit as possibly unique "by who speaks it". This was design only.
  - [RECORD] On 2026-12-17 (04:29, 04:36) "voice" means a **Claude voice in Scroll Strips** (Readfeed 251), not a speaker. Its library tools `find_character`, `book_speakers` and `character_speeches` read the voice layer.
- [RECORD] 2026-12-18T20:56:11Z (`557e95d6-…`): the current request to recover the speaker-attribution knowledge.

---

## 2. Decisions and their reasons (what survives, and what had to be rebuilt)

### 2a. Model choice for readers — the trial survives only as answer files [RECON]
- [RECORD] Agent subagents at 2026-12-05T00:29Z, one per model per gold sheet:
  - "Read P&P sheet (haiku|sonnet|fable)"
  - "Read Handful of Dust sheet (…)"
  - "Read Hard Times sheet (…)"
  - Models served: claude-haiku-5-5, claude-sonnet-5-5 and claude-fable-5-2.
  - Their answers are in `scratchpad/vt/gold-{haiku,sonnet,fable}/<Novel>/ans-00N.txt`. **The main thread's scores and its reasoning are lost.**
- [RECON] I rescored the answers with `python3 -I voice_read.py pdnc-score <pdnc> <Novel> <dir> <sheet>`. Right of all quotations:

| sheet (quotations) | haiku | sonnet | fable |
|---|---|---|---|
| A Handful of Dust s2 (878) | 92.4% | 96.7% | **97.8%** |
| Hard Times s2 (411), no aliases | 88.3% | 96.1% | 89.3% |
| Hard Times s2, `PDNC_ALIASES=gold-aliases.json` | (≈88) | 96.1% | **98.1%** |
| Pride & Prejudice s3 (218) | 98.2% | 99.1% | **99.5%** |

  - The sonnet column matches the README's "the reader before" (96.7 / 96.1). **The README never says that column is Sonnet, and never reports the haiku or fable trial.**
  - Fable's low Hard Times score without aliases comes from the "Tom Gradgrind" naming. With the alias settled later, Fable is best on all three sheets.
  - [RECON] **Haiku failure mode:** 25 errors on A Handful of Dust are `('Th?r?se de Vitr?', 'Therese De Vitre')`. Haiku wrote `?` for accented letters in a name. Haiku also confuses the Brenda/Tony/Jock turns (6 + 4 + 4 + 3).
- [RECORD] **Production readers were pinned to Sonnet anyway.** Every voice workflow script calls `agent(..., { model: 'sonnet', ... })`:
  - `read-and-mend-books` l.17/19, `read-books-v2` l.20, `check-read-sheets` l.16, `mend-quiet-speech` l.22, `settle-doubted-places` l.18.
  - I checked the served model in three workflow agent transcripts: `claude-sonnet-5-5`.
  - The workflows' `defaultModel` (opus-5-5 on 12-05, fable-5-2 from 12-05 23:36) is the **orchestrator's** model, not the readers'.
  - **[LOST]** Why Fable was not used for readers despite the better trial scores. [INFERRED] Cost, rate limits or "hours" (the README says "when the hours ran out" in round 230). It might also have been a trial too small to trust: three sheets, about 1,500 quotations.
- [RECORD] Earliest readers (Readfeed 193, quote-level, 2026-12-04T21:50Z): **21 × "Read voices sheet NN" on claude-fable-5-2**, plus 2 × "Second reading, sheet 1" on claude-opus-5-5. This was the blind second reading that gave 97.4% agreement. So the quote reading of 193 used Fable, and the sentence reading of 194+ used Sonnet. [RECORD from the meta files]
- [RECORD] First sentence-level reads (12-05 00:29–00:48Z) all ran on Sonnet:
  - one-sheet probes of David Copperfield, KJV gospels, Morte d'Arthur and Ulysses (fable); Hamlet, Seneca, Republic, "Biology textbook" and Iliad (sonnet);
  - then "Read KJV sheet 2" ×27, "Read library P&P sheet 1" ×5, "Read gold P&P sheet 1" ×4, Copperfield ×12, Ulysses ×9, Iliad/Seneca/Republic ×7 each, Morte ×5.
  - [INFERRED] The repeated labels are one label reused for many sheets, not repeated attempts. The 27 for KJV sheet 2 fits a Bible cut into many 150k sheets.
- [RECORD] 05:22–05:50Z: "Read 58585 sheet 1" ×100, then **"Foreman for 51 reading sheets"** (1 sonnet agent), then "Read sheet t4-01" ×139. A foreman agent dispatched readers before the Workflow tool took over (from 12-05 10:38).

### 2b. Parallelism, volume and tokens [RECORD, workflows/*.json]
- **53 voice workflows, 852 agents, 86.57 M tokens in all:**
  - read-books-v2: 46.13 M, 339 agents;
  - read-and-mend-books: 22.12 M, 279 agents;
  - mend-quiet-speech: 7.29 M, 91 agents;
  - read-quiet-places: 6.36 M, 87 agents;
  - check-read-sheets: 4.20 M, 51 agents;
  - settle-doubted-places: 0.46 M, 5 agents.
  - The Agent-tool readers before 10:38 on 12-05 (≈330 agents) are **not** in this total.
- Concurrency in practice:
  - 7 mend-quiet-speech workflows launched within 2 minutes (12-05 10:40–10:42), about 14–15 agents each;
  - 8 read-and-mend-books within 4 minutes (10:50–10:54), then 8 more at 11:06;
  - 6 read-books-v2 at 12-06 00:07–00:08;
  - about 20 between 04:08 and 04:41.
  - [INFERRED] So roughly 100+ Sonnet agents ran at once at peak.
  - Within a workflow, `read-and-mend-books` reads **every sheet of a book in parallel** (`parallel(Array.from({length: b.sheets}…))`), then one mender. That is why the cast file only became possible once sheets were read in order (round 230).
- Unit cost [RECON]:
  - The round-230 A/B pilot spent ~476 k (A: passes) and ~490 k (B: read whole first) tokens for 3 sheets ≈ **160 k tokens per 150k-char sheet**.
  - read-books-v2 as a whole: 46.1 M / 339 agents ≈ 136 k per agent.
  - mend-quiet ≈ 80 k per book.
- The orchestrator sessions also switched models: `/model` claude-opus-5-5 ↔ claude-fable-5-2 several times between 12-08 and 12-17 [RECORD]. Earlier switches are lost.

### 2c. Other decisions
- [RECORD] 150k-character sheets, the cast file, self-check, hidden controls and "no measure of half": **the reasons are not in this file**. Only the README and commit messages state them. **[LOST]** Any discussion of other sheet sizes.
- [RECORD] `prompt.tpl` (scratchpad/vt, 12-05 00:27) opens: "You are a careful reader for a library app. Your task: say who speaks each sentence of one stretch of a book. 1. Read the rules in full: …/VOICE-SHEETS.md". `reader-task-a.md` / `reader-task-b.md` (23:32) are the A/B task variants. `mend-quiet.md` (10:38) is the mender brief.
- [RECORD] Hidden controls, `scratchpad/vt/controls.json`:
  - `8: 6321 TheAgeOfInnocence s2`
  - `9: 7243 HowardsEnd s2`
  - `10: 3318 TheManWhoWasThursday s2`
  - `12: 8807 APassageToIndia s3`
  - `13: 4417 NightAndDay s2`
  - `14: 5516 WhereAngelsFearToTread s2`
  - There is no slot 11. [RECON] Scores:
    - Age of Innocence 98.5%;
    - Howards End 97.8%;
    - Thursday 98.3%;
    - Passage 94.6%;
    - **Night and Day 99.0% of 308, which is not in the README;**
    - **Where Angels Fear to Tread was never read** (no ans file; its sheets are cut).

---

## 3. Approaches judged or rejected after the fact, and bugs (found in this file)

- [RECORD] 2026-12-08T02:25:55Z, workflow `sharpen-the-sort` result (`e65ced7a-…`). A vet agent found that the proposed precision design for the *kinds* sort cited VOICE-SHEETS.md and then **inverted it**: it made "the verdict a person's", a model "a second reader… never the headline", "about fifty hours of reading". Quote: *"VOICE-SHEETS.md is not a page for a person. It is a page for an agent — it names the Read tool, the Write tool, Bash heredocs, a per-sheet check command, and says 'Read every line yourself. Do not hand the reading to anyone else.'"* The design's own rule, *"a flag is a question, not a verdict: the script cannot read, and you decide"*, is VOICE-SHEETS wording. The parallel proposal (4508b062, 02:26:01Z) argued: *"a model shown a label tends to agree with it"* → keep the rule **off** the sheet ("a reader shown the rule judges the rule"), and log a `by` column (hand/probe/model-name-date).
  - [INFERRED] This is directly transferable to speakers. VOICE-SHEETS already hides the old rule layer from readers ("The sheets do not say what the feed believed before", README). Only the `named` check shows the rule's answer, and only afterwards.
- [RECORD] Same vet, evidence measured over `tools/library-sort/voice-reads`:
  - **272 books, 185,142 rows** (speech runs) and **933,814 sentences read** (summed `units`);
  - first file's keys `['key','meta','units','sheets','base','runs','cast','notes']`. The README says `…cast, names}`. [INFERRED] Some files carry `notes` and some `names`; check.
- [RECORD] Same vet: **`text-faults.tsv`, 1,890 rows over 98 books:**
  - by kind: garbled 501, cut 371, furniture 356, joined 194, heading 184, other 128, label 53, missing 52, foreign 43, twice 8;
  - **2.02 faults per 1,000 sentences read**; cut + joined + heading = 0.80 per 1,000 → "about 4,900 wrong cuts across the library if the rate holds";
  - *"nothing consumes the file: grep finds it referenced only in a README."*
  - The README gives the per-kind split only at 1,133 faults (235 books), and its 1,890 total has no split.
- [RECORD] Readfeed 201 (git 12-06 21:58, README quoted at 12-07 23:54:45Z, `2a0ec792-…`): the 301 added books: *"their speakers are the rule layer's (not the reading of `voice_read.py`)"*. The library then had 1,198 books, of which 272 were read. [INFERRED] About 926 books carry only `speakers.py` sieve output: ~55% right of all quotations on PDNC prose, 0 for single-mark, dash or unmarked books.
- [RECORD] The policies shelf (12-08 15:52Z): "No carved door pictures, speakers layer, feed quotes…".
- [RECORD] CL.T.2 kind (compaction 12-07 23:42): "Carried on: the telling going on after the quote closes… every tail that does not name the speaker stands here". The clause sort has its own notion of speech tails, independent of the voice layer. [INFERRED] It is a cheap cross-check for `tells`/`quiet`.
- Tool bugs: the voice bugs (UTF-16 offsets, BOOKTITLE, name joins, rule of half) are in the README. **No new voice-tool bug is recorded in this file.**

---

## 4. Literary hard cases visible in surviving artifacts [RECON unless noted]

These are from rescoring the gold sheets (EV=1 "wrong" lists, all three models), so they are cases where readers disagree with PDNC:
- **A Handful of Dust s2:**
  - `James` vs PDNC `The Detective Colleague` (7, every model): a minor figure named in the text but generic in the gold.
  - `the Rector`/`Mr Tendril` vs `The Vicar` (3): a role word vs a name, where the text and the gold choose differently.
  - Brenda ↔ Tony ↔ Jock telephone and short-line exchanges (haiku 6/4/4, sonnet 3/2).
  - Milly/Babs/Winnie (the twins'/girls' turns).
  - `Baby` vs `Milly`; `Blenkinsop` vs `Tony Last`.
  - Missed: "Hullo Bit choppy Here we are again", "trade goods" (a few words in marks).
- **Hard Times s2:**
  - `a strong voice` / `a voice in the crowd` vs `The Chairman` (2), and `the chairman` vs `Slackbridge` (1): crowd and meeting speech by role.
  - Bounderby ↔ Harthouse ↔ Mrs Sparsit one-offs.
  - Missed short interjections: "Stephen?", "charming!", "Yes.", "Mrs. Pegler.", "Now, how am I to take this?". This is the class later caught by `quiet` (cries and questions with no word of saying).
- **Pride and Prejudice s3:** 100% of attributed lines right for all three models. The few misses are unattributed lines only.
- [INFERRED] The residual errors are (a) **naming granularity** (role vs name vs alias), not who-spoke, and (b) **very short untagged lines**. Neither needs a smarter reader: (a) needs an alias/role resolution step against a canonical cast, and (b) needs a deterministic "short speech in marks with no run" detector, i.e. an earlier `quiet`.

---

## 5. Planned but not done, and lost

- [RECORD] Pending in this file:
  - task #54 "who speaks crossed with the 54 acts" (POOL-FUTURE.md), never built;
  - a speaker filter in the sorts home: proposed, not in SPEC Part 1;
  - speakers for the policies shelf;
  - voice reading of the 301 Readfeed-201 books (and of the 926 unread in all).
- [RECON] Control sheet 14 (Where Angels Fear to Tread s2) was prepared and never read, and control slot 11 is absent.
- [RECORD, README] Not done: "To whom" not shown in the app; Saul/Saul one-name-per-key; none of the 1,890 text faults mended.
- **[LOST]:**
  - (1) every main-thread message from 11-27 to 12-07 23:39, including the user's instructions on voices and the main agent's interpretations;
  - (2) the main agent's printed scores for the model trial (rebuilt in §2a), the A/B pilot (README has them) and each `gather`/`agree`;
  - (3) why Sonnet over Fable, why 150k, why the cast was not used before round 230;
  - (4) the "hours ran out" event (README only);
  - (5) any compaction summary from that era: the first summary in the file already begins with blob work;
  - (6) the earlier stopped workflow `w3u5304x3` (run `wf_c87a93fd-876`, 12-08 01:14Z) was resumed and completed; not a voice item.

---

## 6. Accuracy and other numbers not in the README

| what | number | tag |
|---|---|---|
| Model trial, haiku / sonnet / fable, A Handful of Dust s2 | 92.4 / 96.7 / 97.8% | [RECON] |
| Model trial, Hard Times s2 (aliases) | ≈88 / 96.1 / 98.1% (fable 89.3% without aliases) | [RECON] |
| Model trial, Pride & Prejudice s3 | 98.2 / 99.1 / 99.5% | [RECON] |
| Hidden control Night and Day s2 (308 quotations) | 99.0% | [RECON] |
| Control Where Angels Fear to Tread | never read | [RECON] |
| voice-reads: books / runs / sentences read | 272 / 185,142 / 933,814 | [RECORD 12-08 02:25] |
| text faults at 1,890, by kind | garbled 501, cut 371, furniture 356, joined 194, heading 184, other 128, label 53, missing 52, foreign 43, twice 8; 98 books; 2.02/1,000 | [RECORD 12-08 02:25] |
| speakers layer coverage | 847 books, 23,396 voices | [RECORD 12-08 17:52] |
| library size at the time | 1,198 books, 6,154,927 sentences, 123,239,430 word uses | [RECORD 12-08 00:28] |
| voice workflow spend | 86.57 M tokens, 852 agents, 53 runs (readers: Sonnet 5.5) | [RECORD workflows/*.json] |
| tokens per sheet (pilot) | ≈160 k per 150k-char sheet | [RECON] |

---

## Implications for the factory [INFERRED]

1. The reader model question is still open. Rerun the haiku/sonnet/fable (and opus) trial on **more** gold sheets, with aliases settled first. Fable led on 3/3, and Haiku has a character-encoding failure that a post-check could catch (`?` in names).
2. Spend goes almost entirely to full-sheet reading (≈ 54% of tokens). The deterministic checks (`quiet`, `tells`, `shifts`, `turns`, `stops`, `seams`, `named`) are cheap and already find most faults. A factory should run a rule pass first and send only runs and turns to an LLM.
3. Keep the old rule's answer off the reader's sheet, as VOICE-SHEETS already does. Show it only in the after-check ("a flag is a question, not a verdict").
4. Move durable state out of /tmp: controls.json, gold-*/, pilot/ and the layer-*.gzt snapshots.
