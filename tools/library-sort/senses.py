# Readfeed 141: the meaning layer (Jordan, 2026-11-27 11:59: "How can we order by deep meaning meaningfully aswell so we can name that meaning").
# Each word of the library's word list → its commonest sense in WordNet 3.0 (by the senses' usage counts, in the part of speech the books use the word most),
# then that sense's domain (WordNet's lexicographer file, given a plain name: feeling, thought, the body, places…) and its chain of broader senses
# (grief → sorrow → sadness → feeling). Written as works/library-senses.units.gzt; Readfeed reads it beside the word list.
# WordNet 3.0 © 2006 Princeton University, under the WordNet 3.0 license (kept in the file's head).
import gzip, json, sys, re, collections
import nltk; nltk.data.path.insert(0, sys.argv[1])
from nltk.corpus import wordnet as wn
WORDS, OUT = sys.argv[2], sys.argv[3]
DOMAIN = {  # WordNet lexicographer file → the plain name of a meaning; None: too general to name a meaning
 "noun.Tops": None, "noun.act": "deeds", "noun.animal": "animals", "noun.artifact": "made things", "noun.attribute": "qualities", "noun.body": "the body",
 "noun.cognition": "thought", "noun.communication": "speech and writing", "noun.event": "events", "noun.feeling": "feeling", "noun.food": "food and drink",
 "noun.group": "groups", "noun.location": "places", "noun.motive": "motives", "noun.object": "land and water", "noun.person": "people", "noun.phenomenon": "forces of nature",
 "noun.plant": "plants", "noun.possession": "wealth and having", "noun.process": "processes", "noun.quantity": "measures", "noun.relation": "relations",
 "noun.shape": "shapes", "noun.state": "states of being", "noun.substance": "substances", "noun.time": "time",
 "verb.body": "the body", "verb.change": "change", "verb.cognition": "thought", "verb.communication": "speech and writing", "verb.competition": "struggle",
 "verb.consumption": "food and drink", "verb.contact": "touch and handling", "verb.creation": "making", "verb.emotion": "feeling", "verb.motion": "movement",
 "verb.perception": "the senses", "verb.possession": "wealth and having", "verb.social": "life together", "verb.stative": None, "verb.weather": "forces of nature",
 "adj.all": None, "adj.pert": None, "adj.ppl": None, "adv.all": None}
STOP = set("the and but for nor yet not with from into onto upon about than then that this these those there here have has had having been being were was are is am be do does did doing done make made say said says go goes went gone come came get got take took give gave let see saw seen know knew known think thought one two thing things way man men time" .split())
POS = {"NN": "n", "VB": "v", "JJ": "a", "RB": "r"}
def pick(b, pos):
    ss = wn.synsets(b, pos)
    if not ss: return None
    cnt = lambda s: sum(l.count() for l in s.lemmas() if l.name().lower() == b)
    return max(ss, key=lambda s: (cnt(s), -ss.index(s)))
def nounOf(s, depth=0):                              # an adjective or adverb → the noun it speaks of (brave → courage)
    if depth > 2: return None
    for f in (lambda: s.attributes(), lambda: [d.synset() for l in s.lemmas() for d in l.derivationally_related_forms() if d.synset().pos() == "n"],
              lambda: [p.synset() for l in s.lemmas() for p in l.pertainyms()]):
        r = f()
        if r: return r[0] if r[0].pos() == "n" else (nounOf(r[0], depth + 1) if r[0].pos() in "as" else None)
    for x in s.similar_tos():
        r = nounOf(x, depth + 1) if x != s else None
        if r: return r
    return None
def chain(s, n=4):
    out = [s]
    while len(out) < n:
        h = out[-1].hypernyms() or out[-1].instance_hypernyms()
        if not h: break
        out.append(h[0])
    return out
rows = gzip.open(WORDS, "rt", encoding="utf-8").read().split("\n")[1:]
seen, C, Cix, D, Dix, out = set(), [], {}, [], {}, []
def cid(s):
    k = s.name()
    if k not in Cix: Cix[k] = len(C); C.append(s.lemmas()[0].name().replace("_", " "))
    return Cix[k]
def did(name):
    if name not in Dix: Dix[name] = len(D); D.append(name)
    return Dix[name]
for line in rows:
    if not line: continue
    r = line.split("\t"); w, tag = r[0], r[1][:2]
    if w in seen: continue
    seen.add(w)                                          # a word is read once, under the tag the books give it most ("can" is a modal, not a tin)
    if tag not in POS or len(w) < 3 or w in STOP or not re.fullmatch(r"[a-z][a-z'-]*", w): continue
    pos = POS[tag]; b = wn.morphy(w, pos)
    if not b: continue
    s = pick(b, pos)
    if not s: continue
    if pos in "ar": s = nounOf(s)
    if not s: continue
    dom = DOMAIN.get(s.lexname())
    if dom is None: continue
    ch = chain(s)
    out.append(w + "\t" + str(did(dom)) + "\t" + ",".join(str(cid(x)) for x in ch))
head = {"v": 1, "n": len(out), "fmt": "word\tdomain\tsense,broader,broader…", "domains": D, "senses": C,
        "license": "WordNet 3.0 Copyright 2006 by Princeton University. All rights reserved. Permission to use, copy, modify and distribute this software and database and its documentation for any purpose and without fee or royalty is hereby granted, provided that you agree to comply with the following copyright notice and statements, including the disclaimer, and that the same appear on ALL copies of the software, database and documentation, including modifications that you make for internal use or for distribution. THIS SOFTWARE AND DATABASE IS PROVIDED \"AS IS\" AND PRINCETON UNIVERSITY MAKES NO REPRESENTATIONS OR WARRANTIES, EXPRESS OR IMPLIED. The name of Princeton University or Princeton may not be used in advertising or publicity pertaining to distribution of the software and/or database. Title to copyright in this software, database and any associated documentation shall at all times remain with Princeton University and LICENSEE agrees to preserve same."}
with gzip.open(OUT, "wt", encoding="utf-8", compresslevel=9) as f:
    f.write(json.dumps(head, ensure_ascii=False) + "\n" + "\n".join(out) + "\n")
print(len(out), "words ·", len(C), "senses ·", len(D), "domains")
