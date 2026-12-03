#!/usr/bin/env python3
# Readfeed 190 · the meanings layer (Jordan, 2026-12-02: "we must also capture multiple interpretations and meanings of every semantic unit").
# rf-wordnet gives a word one gloss; this gives every sense. From WordNet 3.0 (NLTK's copy; run with NLTK_DATA pointing at a private copy):
#   every synset: its part of speech, its domain (the lexicographer file, under the plain names of senses.py), its gloss, its examples and its
#   words (synonyms, as WordNet writes them); then every single word: its synsets in WordNet's sense order (the commonest first) under each
#   part of speech, with the sense's usage count. Words the Weaver never offers (held.py) are left out, and so are they from the synonym lists.
# works/library-meanings.units.gzt (gzip): a JSON header line {"v":1,"synsets":N,"words":M,"domains":[…],"pos":{…},"fmt":…}, then N synset lines
#   pos \t domain index \t gloss \t example | example \t word, word
# then M word lines
#   word \t pos:synset index:count,synset index:count;pos:…
# WordNet 3.0 © 2006 Princeton University, under the WordNet 3.0 license (kept in the header).
import gzip, json, sys, re, os
import nltk; nltk.data.path.insert(0, sys.argv[1]); os.environ["NLTK_DATA"] = sys.argv[1]
from nltk.corpus import wordnet as wn
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from held import held, held_gloss
OUT = sys.argv[2]
DOMAIN = {"noun.Tops": "", "noun.act": "deeds", "noun.animal": "animals", "noun.artifact": "made things", "noun.attribute": "qualities", "noun.body": "the body",
 "noun.cognition": "thought", "noun.communication": "speech and writing", "noun.event": "events", "noun.feeling": "feeling", "noun.food": "food and drink",
 "noun.group": "groups", "noun.location": "places", "noun.motive": "motives", "noun.object": "land and water", "noun.person": "people", "noun.phenomenon": "forces of nature",
 "noun.plant": "plants", "noun.possession": "wealth and having", "noun.process": "processes", "noun.quantity": "measures", "noun.relation": "relations",
 "noun.shape": "shapes", "noun.state": "states of being", "noun.substance": "substances", "noun.time": "time",
 "verb.body": "the body", "verb.change": "change", "verb.cognition": "thought", "verb.communication": "speech and writing", "verb.competition": "struggle",
 "verb.consumption": "food and drink", "verb.contact": "touch and handling", "verb.creation": "making", "verb.emotion": "feeling", "verb.motion": "movement",
 "verb.perception": "the senses", "verb.possession": "wealth and having", "verb.social": "life together", "verb.stative": "", "verb.weather": "forces of nature",
 "adj.all": "", "adj.pert": "", "adj.ppl": "", "adv.all": ""}
LICENCE = ("WordNet 3.0 Copyright 2006 by Princeton University. All rights reserved. THIS SOFTWARE AND DATABASE IS PROVIDED \"AS IS\" AND PRINCETON UNIVERSITY MAKES NO "
           "REPRESENTATIONS OR WARRANTIES, EXPRESS OR IMPLIED. The name of Princeton University or Princeton may not be used in advertising or publicity pertaining to "
           "distribution of the software and/or database.")
WORD = re.compile(r"^[a-z][a-z'-]*$")
clean = lambda s: re.sub(r"\s+", " ", str(s or "")).replace("\t", " ").replace("|", "/").strip()
domains, dix = [], {}
def did(name):
    if name not in dix: dix[name] = len(domains); domains.append(name)
    return dix[name]
S, six, words = [], {}, {}
skipped = 0
for s in wn.all_synsets():
    pos = s.pos(); pos = "a" if pos == "s" else pos
    lemmas = [l for l in s.lemmas()]
    names = []
    for l in lemmas:
        n = l.name().replace("_", " ")
        if not held(n.lower()) and n not in names: names.append(n)
    gloss = clean(s.definition())
    if not names or held_gloss(gloss): skipped += 1; continue
    i = len(S); six[s.name()] = i
    S.append("\t".join([pos, str(did(DOMAIN.get(s.lexname(), ""))), gloss, " | ".join(clean(x) for x in s.examples()[:3]), ", ".join(names)]))
# the words, each with its senses in WordNet's own order (the commonest first), under each part of speech
for pos in "nvar":
    for name in wn.all_lemma_names(pos):
        w = name.lower().replace("_", " ")
        if not WORD.match(w) or held(w): continue
        L = []
        for s in wn.synsets(name, pos):                       # for an adjective, the satellites come with the heads
            if s.name() not in six: continue
            c = next((l.count() for l in s.lemmas() if l.name().lower() == name.lower()), 0)
            L.append((six[s.name()], c))
        if L: words.setdefault(w, {}).setdefault(pos, []).extend(x for x in L if x not in words.get(w, {}).get(pos, []))
lines = []
for w in sorted(words):
    parts = []
    for pos in "nvar":
        if pos in words[w]: parts.append(pos + ":" + ",".join("%d:%d" % (i, c) if c else "%d" % i for i, c in words[w][pos]))
    lines.append(w + "\t" + ";".join(parts))
head = {"v": 1, "synsets": len(S), "words": len(lines), "domains": domains, "pos": {"n": "noun", "v": "verb", "a": "adjective", "r": "adverb"},
        "fmt": "synset lines: pos\\tdomain\\tgloss\\texample | example\\tword, word · then word lines: word\\tpos:synset:count,synset;pos:…", "source": "WordNet 3.0, Princeton University, 2006", "licence": LICENCE}
with gzip.open(OUT, "wt", encoding="utf-8", compresslevel=9) as f:
    f.write(json.dumps(head, ensure_ascii=False) + "\n" + "\n".join(S) + "\n" + "\n".join(lines) + "\n")
print("synsets", len(S), "skipped (held)", skipped, "words", len(lines), "bytes", os.path.getsize(OUT))
