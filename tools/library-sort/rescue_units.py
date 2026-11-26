#!/usr/bin/env python3
# Readfeed 126 · the second reading for first-word commands, taken to a library that is already sorted (sort_units.py has the rule itself,
# so a fresh sort gives the same). Only the lines that can change are read again: sentences and clauses whose first word is one of the
# rule's verbs with a capital letter. A book is written again only if one of its lines changed; every book's counts are made fresh.
# The feed's own works (keys "rf-…") are left as they are: a definition is sorted by rule, not by its own words.
# Usage: python3 rescue_units.py <units dir> <works dir (texts)> <acts.json> [--dry report.json]
import sys, os, gzip, json, re
os.environ.setdefault("NLTK_DATA", "/home/claude/nltk_data")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sort_units as SU
from collections import Counter

def main():
    out, works, actsp = sys.argv[1], sys.argv[2], sys.argv[3]
    dry = sys.argv[5] if len(sys.argv) > 5 and sys.argv[4] == "--dry" else None
    IX = SU.load_acts(actsp); A = SU.ACT_LIST
    from nltk.tag.perceptron import PerceptronTagger
    tagger = PerceptronTagger(lang="eng"); SU.RETAG = tagger.tag
    VERBS = SU.RESCUE | SU.ONE_BANG | SU.ONE_STOP
    ALPHA = re.compile(r"[A-Za-z]")
    def maybe(raw):                                              # can the rule touch this line? one of its first two words (the rule looks past one called name or cry) is one of the verbs, with a capital
        u, _ = SU.utterance(raw, []); n = 0
        for m in SU.TOKEN.finditer(u):
            w = m.group(0)
            if not ALPHA.match(w): continue
            n += 1
            if w[:1].isupper() and w.lower() in VERBS: return True
            if n >= 2: break
        return False
    cat = {}; moved = Counter(); changed_books = 0; changed_s = changed_c = 0; report = []
    for f in sorted(os.listdir(out)):
        if not f.endswith(".units.gzt") or f.startswith("library-"): continue
        key = f[:-10]; raw = gzip.open(os.path.join(out, f), "rt", encoding="utf-8").read(); head, *lines = raw.split("\n")
        text = gzip.open(os.path.join(works, key + ".txt.gzt"), "rt", encoding="utf-8").read()
        astral = any(ord(c) > 0xFFFF for c in text); t16 = text.encode("utf-16-le") if astral else None
        seg = (lambda a, l: t16[a * 2:(a + l) * 2].decode("utf-16-le", "ignore")) if astral else (lambda a, l: text[a:a + l])
        cnt = {"s": Counter(), "c": Counter(), "p": Counter(), "f": Counter()}; pos = 0; new = []; touched = False; own = key.startswith("rf-")
        for ln in lines:
            s, c, p = ln.split("|"); F = s.split(","); pos += int(F[0], 36); l = int(F[1], 36); a = int(F[2], 36) - 1
            code = A[a] if a >= 0 else ""; T = None; raw_s = None
            def tagged():                                        # the sentence's words and tags, with where each word sits (as the sorter has them)
                nonlocal T, raw_s
                if T is None:
                    raw_s = seg(pos, l); toks = [(m.group(0), m.start(), m.end()) for m in SU.TOKEN.finditer(raw_s)]; words = [w for w, x, y in toks]
                    tg = tagger.tag(words) if words and len(words) < 400 else [(w, "NN") for w in words]
                    T = [(w, t, x, y) for (w, t), (_, x, y) in zip(tg, toks)]
                return T
            if not own and F[4] != "h":
                rs = seg(pos, l)
                if maybe(rs):
                    code2, conf2, form2 = SU.classify(rs, [(w, t) for w, t, x, y in tagged()])
                    if (code2, str(conf2), form2) != (code, F[3], F[4]):
                        moved[(code or "-") + " → " + (code2 or "-")] += 1; changed_s += 1; touched = True
                        if dry is not None and len(report) < 60000: report.append([key, "s", code, int(F[3]), F[4], code2, conf2, form2, " ".join(rs.split())[:140]])
                        F[2] = SU.b36(IX.get(code2, -1) + 1); F[3] = str(conf2); F[4] = form2; code = code2
            cnt["s"][code or "-"] += 1; cnt["f"][F[4]] += 1
            C2 = []
            for x in (c.split(";") if c else []):
                g = x.split("."); ca = int(g[3], 36) - 1; cc = A[ca] if ca >= 0 else ""
                if not own:
                    rel, ln16 = int(g[0], 36), int(g[1], 36); rc = seg(pos + rel, ln16)
                    if maybe(rc):
                        TT = tagged()
                        if astral: a0 = len(seg(pos, rel)); a1 = a0 + len(rc)      # the clause's place among the sentence's own characters
                        else: a0, a1 = rel, rel + ln16
                        c2, k2, _ = SU.classify(rc, [(w, t) for w, t, x0, y0 in TT if x0 >= a0 and y0 <= a1])
                        if (c2, str(k2)) != (cc, g[4]):
                            changed_c += 1; touched = True
                            if dry is not None and len(report) < 60000: report.append([key, "c", cc, int(g[4]), g[2], c2, k2, "", " ".join(rc.split())[:140]])
                            g[3] = SU.b36(IX.get(c2, -1) + 1); g[4] = str(k2); cc = c2
                cnt["c"][cc or "-"] += 1; C2.append(".".join(g))
            for x in (p.split(";") if p else []): cnt["p"][x.split(".")[2]] += 1
            new.append(",".join(F) + "|" + ";".join(C2) + "|" + p)
        if touched:
            changed_books += 1
            if dry is None:
                with gzip.open(os.path.join(out, f), "wt", encoding="utf-8", compresslevel=9) as fo: fo.write(head + "\n" + "\n".join(new))
        cat[key] = {"s": dict(cnt["s"]), "c": dict(cnt["c"]), "p": dict(cnt["p"]), "f": dict(cnt["f"]), "n": len(new)}
    if dry is None:
        for g in os.listdir(out):
            if g.startswith("_cat_"): os.remove(os.path.join(out, g))
        json.dump(cat, open(os.path.join(out, "_cat_all.json"), "w"))
    else: json.dump({"moved": moved.most_common(), "lines": report}, open(dry, "w"))
    print("books", len(cat), "· books changed", changed_books, "· sentences changed", changed_s, "· clauses changed", changed_c)
    print("moves:", moved.most_common(24))

if __name__ == "__main__": main()
