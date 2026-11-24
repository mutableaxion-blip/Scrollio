#!/usr/bin/env python3
# Readfeed 120 · the feed's own text, sorted like the books (Jordan: "Place all text in all size from Readfeed in its proper sort in
# weaver word through sentence including phrase and clause"). The books hold nearly every quote of the feed; what sits in no book is
#   rf-wordnet : the dictionary the word cards read from (Princeton WordNet 3.0 glosses: headword, part of speech, definition), and
#   rf-lines   : the feed's lines with no place in a book (quotes whose work is not on the shelf, the English glosses of quotes kept in
#                another language, and the curated word cards' own definitions).
# Each becomes a work of its own beside the books: <key>.txt.gzt (a head line, then the text, a blank line between entries) and
# <key>.units.gzt in the same form as a book's. A unit covers the text line only; the head line says where the text comes from
# (rf-wordnet: "amaze · verb"; rf-lines: the feed entry's id). A definition's sort is set by rule, not by the sentence rules: a
# definition classifies or identifies its word (DEF_ACT), which the rules would misread (a verb's gloss looks like a command).
# The dictionary rows the Weaver never offers (held.py: sexual, vulgar and slur words, and definitions that speak of such things)
# are left out of rf-wordnet: a dictionary's entries stand alone, with no book around them.
# Usage: python3 sort_feed.py <index.html> <works dir> <units out dir> <acts.json>
import sys, os, re, gzip, json, base64
os.environ.setdefault("NLTK_DATA", "/home/claude/nltk_data")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sort_units as SU
from held import held, held_gloss
from collections import Counter

DEF_ACT, DEF_CONF, DEF_CLAUSE_CONF = "A1.6", 3, 2      # Classifications / Identifications; three gems (a rule, not a reading)
POS = {"n": ("noun", "NN"), "v": ("verb", "VB"), "a": ("adjective", "JJ"), "s": ("adjective", "JJ"), "r": ("adverb", "RB")}
SEP = " · "

html, works, out, actsp = sys.argv[1:5]
IX = SU.load_acts(actsp)
from nltk.tag.perceptron import PerceptronTagger
tagger = PerceptronTagger(lang="eng")
page = open(html, encoding="utf-8").read()

def block(marker):
    i = page.index(marker) + len(marker); return page[i:page.index("</script>", i)]
dict_rows = [l.split("|") for l in gzip.decompress(base64.b64decode(block('id="lexicon-dict">'))).decode("utf-8").split("\n") if l.strip()]
m = None
for mm in re.finditer(r"(?:const|var|let)\s+ENTRIES\s*=\s*\[", page): m = mm
ENTRIES, _ = json.JSONDecoder().raw_decode(page, page.index("[", m.start()))
qpos = json.JSONDecoder().raw_decode(page, page.index('"qpos":') + 7)[0]

def unit(text, sa, sb, last, p_i, cnt, vocab, fixed):
    """One unit [sa, sb) of text → its line in the units file (the same line a book's sentence gets)."""
    raw = text[sa:sb]
    toks = [(mt.group(0), mt.start() + sa, mt.end() + sa) for mt in SU.TOKEN.finditer(raw)]
    if not toks: return None
    words = [w for w, a, b in toks]; tags = tagger.tag(words) if len(words) < 400 else [(w, "NN") for w in words]
    T = [(w, t, a, b) for (w, t), (_, a, b) in zip(tags, toks)]
    for w, t in tags:
        if re.match(r"[A-Za-zÀ-ÿ]", w): vocab[(w.lower(), t[:2])] += 1
    if fixed: code, conf, form = fixed
    else: code, conf, form = SU.classify(raw, tags)
    cnt["s"][code or "-"] += 1; cnt["f"][form] += 1
    cparts = []
    for i0, i1, kind in SU.clauses(T):
        ca, cb = T[i0][2], T[i1 - 1][3]
        if fixed: ccode, cconf = fixed[0], DEF_CLAUSE_CONF
        else: ccode, cconf, _ = SU.classify(text[ca:cb], [(x[0], x[1]) for x in T[i0:i1]])
        cnt["c"][ccode or "-"] += 1
        cparts.append(".".join([SU.b36(ca - sa), SU.b36(cb - ca), kind, SU.b36(IX.get(ccode, -1) + 1), str(cconf)]))
    pparts = []
    for i0, i1, ty in SU.phrases(T):
        a_, b_ = T[i0][2], T[i1 - 1][3]; pparts.append(".".join([SU.b36(a_ - sa), SU.b36(b_ - a_), ty])); cnt["p"][ty] += 1
    return ",".join([SU.b36(sa - last), SU.b36(sb - sa), SU.b36(IX.get(code, -1) + 1), str(conf), form, SU.b36(p_i)]) + "|" + ";".join(cparts) + "|" + ";".join(pparts)

def work(key, entries):
    """entries: [(head line, text, fixed sort or None, vocabulary words to count for the head)] → the work's text and its units."""
    parts = []; spans = []; pos = 0
    for head, body, fixed, hv in entries:
        body = re.sub(r"\s+", " ", body).strip(); head = re.sub(r"\s+", " ", head).strip()
        if not body: continue
        para = head + "\n" + body; spans.append((pos + len(head) + 1, pos + len(para), fixed, hv)); parts.append(para); pos += len(para) + 2
    text = "\n\n".join(parts) + "\n"
    assert not any(ord(c) > 0xFFFF for c in text), "the app counts in UTF-16: no characters outside the first plane here"
    cnt = {"s": Counter(), "c": Counter(), "p": Counter(), "f": Counter()}; vocab = Counter(); lines = []; last = 0
    for p_i, (sa, sb, fixed, hv) in enumerate(spans):
        segs = [(sa, sb)] if fixed else (SU.sentences(text, sa, sb) or [(sa, sb)])     # a quote may hold several sentences; a definition is one unit
        for a, b in segs:
            if len(text[a:b].strip()) < 2: continue
            ln = unit(text, a, b, last, p_i, cnt, vocab, fixed)
            if ln: lines.append(ln); last = a
        for w, t in hv: vocab[(w, t)] += 1
    head = json.dumps({"v": 1, "key": key, "n": len(lines), "acts": "weaver-0.13", "own": True, "chars": len(text),
                       "fmt": "s:dstart,len,act+1,conf,form,para|clauses rel,len,kind,act+1,conf;...|phrases rel,len,type;... (base36)"})
    with gzip.open(os.path.join(works, key + ".txt.gzt"), "wt", encoding="utf-8", compresslevel=9, newline="") as f: f.write(text)
    with gzip.open(os.path.join(out, key + ".units.gzt"), "wt", encoding="utf-8", compresslevel=9, newline="") as f: f.write(head + "\n" + "\n".join(lines))
    return {"s": dict(cnt["s"]), "c": dict(cnt["c"]), "p": dict(cnt["p"]), "f": dict(cnt["f"]), "n": len(lines)}, vocab, len(text)

DEF = (DEF_ACT, DEF_CONF, "f")
# rf-wordnet: every dictionary row, in the dictionary's own order
wn = []; heads = set(); kept_out = 0
for w, p, gloss, *_ in dict_rows:
    if held(w) or held_gloss(gloss): kept_out += 1; continue
    name, tag = POS.get(p, ("word", "NN")); wn.append((w + SEP + name, gloss, DEF, [(w.lower(), tag)])); heads.add(w.lower() + "\t" + tag)
# rf-lines: the curated cards' definitions; the quotes with no place in a book; the English glosses
lines = []
for e in ENTRIES:
    if e.get("gone"): continue
    uid = e.get("uid") or e.get("id")
    if e.get("kind") == "word" and e.get("def") and not e.get("defPlaceholder"):
        tag = POS.get(e.get("pos") or "n", ("word", "NN"))[1]; lines.append((uid + SEP + "def", e["def"], DEF, [(e["text"].lower(), tag)])); heads.add(e["text"].lower() + "\t" + tag)
    elif e.get("kind") == "sentence":
        if e.get("uid") not in qpos and e.get("text"): lines.append((uid + SEP + "text", e["text"], None, []))
        if e.get("gloss"): lines.append((uid + SEP + "gloss", e["gloss"], None, []))
cat = {}; vb = {}
for key, entries in (("rf-wordnet", wn), ("rf-lines", lines)):
    c, vocab, n = work(key, entries); cat[key] = c
    for (w, t), k in vocab.items():
        o = vb.setdefault(w + "\t" + t, [0, 0, []]); o[0] += k; o[1] += 1; o[2].append([key, k])
    print(key, "entries", len(entries), "units", c["n"], "chars", n, "phrases", sum(c["p"].values()), "clauses", sum(c["c"].values()), flush=True)
json.dump(cat, open(os.path.join(out, "_cat_feed.json"), "w"))
json.dump(vb, open(os.path.join(out, "_vocab_feed.json"), "w"))
json.dump(sorted(heads), open(os.path.join(out, "_heads.json"), "w"))
print("done: head words", len(heads), "word forms", len(vb), "· dictionary rows held back", kept_out)
