#!/usr/bin/env python3
# Readfeed 117 · a second look at the commissive (A3) and declaration (A5) sorts with the mended rules ("I found myself" is not a
# founding; "if I declare" is not a declaration), then every book's counts made fresh from its file.
import sys, os, gzip, json, re
sys.argv = [sys.argv[0]] + sys.argv[1:]
os.environ.setdefault("NLTK_DATA", "/home/claude/nltk_data")
import sort_units as SU
from collections import Counter
out, works, actsp = sys.argv[1], sys.argv[2], sys.argv[3]
IX = SU.load_acts(actsp); A = SU.ACT_LIST
from nltk.tag.perceptron import PerceptronTagger
tagger = PerceptronTagger(lang="eng")
def b36(x): return SU.b36(x)
cat = {}; changed = 0
for f in sorted(os.listdir(out)):
    if not f.endswith(".units.gzt") or f.startswith("library-"): continue
    key = f[:-10]; raw = gzip.open(os.path.join(out, f), "rt", encoding="utf-8").read(); head, *lines = raw.split("\n")
    text = gzip.open(os.path.join(works, key + ".txt.gzt"), "rt", encoding="utf-8").read()
    astral = any(ord(c) > 0xFFFF for c in text); t16 = text.encode("utf-16-le") if astral else None
    seg = (lambda a, l: t16[a * 2:(a + l) * 2].decode("utf-16-le", "ignore")) if astral else (lambda a, l: text[a:a + l])
    cnt = {"s": Counter(), "c": Counter(), "p": Counter(), "f": Counter()}; pos = 0; new = []
    for ln in lines:
        s, c, p = ln.split("|"); F = s.split(","); pos += int(F[0], 36); l = int(F[1], 36); a = int(F[2], 36) - 1
        code = A[a] if a >= 0 else ""
        if code[:2] in ("A3", "A5"):
            raw_s = seg(pos, l); toks = [m.group(0) for m in SU.TOKEN.finditer(raw_s)]
            code2, conf2, form2 = SU.classify(raw_s, tagger.tag(toks) if toks and len(toks) < 400 else [])
            if code2 != code: changed += 1
            F[2] = b36(IX.get(code2, -1) + 1); F[3] = str(conf2); F[4] = form2; code = code2
        cnt["s"][code or "-"] += 1; cnt["f"][F[4]] += 1
        C2 = []
        for x in (c.split(";") if c else []):
            g = x.split("."); ca = int(g[3], 36) - 1; cc = A[ca] if ca >= 0 else ""
            if cc[:2] in ("A3", "A5"):
                raw_c = seg(pos + int(g[0], 36), int(g[1], 36)); toks = [m.group(0) for m in SU.TOKEN.finditer(raw_c)]
                c2, k2, _ = SU.classify(raw_c, tagger.tag(toks) if toks else []); g[3] = b36(IX.get(c2, -1) + 1); g[4] = str(k2); cc = c2
            cnt["c"][cc or "-"] += 1; C2.append(".".join(g))
        for x in (p.split(";") if p else []): cnt["p"][x.split(".")[2]] += 1
        new.append(",".join(F) + "|" + ";".join(C2) + "|" + p)
    with gzip.open(os.path.join(out, f), "wt", encoding="utf-8", compresslevel=9) as fo: fo.write(head + "\n" + "\n".join(new))
    cat[key] = {"s": dict(cnt["s"]), "c": dict(cnt["c"]), "p": dict(cnt["p"]), "f": dict(cnt["f"]), "n": len(new)}
for g in os.listdir(out):
    if g.startswith("_cat_"): os.remove(os.path.join(out, g))
json.dump(cat, open(os.path.join(out, "_cat_all.json"), "w"))
print("books", len(cat), "changed", changed)
