# usage: python3 -I eval_pdnc.py speakers.py <PDNC clone> [novel folders,…] [books.json]
# Scores the speaker rules against the Project Dialogism Novel Corpus (PDNC, CC BY 4.0, Vishnubhotla, Hammond & Hirst 2022): every quotation
# hand-marked with its speaker. Each novel's own text is read by the rules; each marked quotation is looked up in what the rules found.
#   coverage: the share of quotations given a speaker · precision: the share of those given the right one (a name among the character's aliases)
import sys, os, csv, ast, re, collections, json
SPK, PD = sys.argv[1], sys.argv[2]; ONLY = set(sys.argv[3].split(",")) if len(sys.argv) > 3 and sys.argv[3] else None
src = open(SPK, encoding="utf-8").read().split("out = []; stat")[0]
sys.argv = ["x", "", sys.argv[4] if len(sys.argv) > 4 else "books.json", "", "none"]; g = {"__name__": "speakers"}; exec(src, g)
csv.field_size_limit(10 ** 9)
def norm(n): return re.sub(r"\s+", " ", re.sub(r"[.’']", "", str(n))).strip().lower()
tot = collections.Counter(); rows = []; NAR = collections.Counter(); NARG = collections.defaultdict(collections.Counter); HOW = collections.defaultdict(lambda: [0, 0])
for nov in sorted(os.listdir(os.path.join(PD, "data"))):
    if ONLY and nov not in ONLY: continue
    d = os.path.join(PD, "data", nov); 
    if not os.path.exists(os.path.join(d, "quotation_info.csv")): continue
    t = open(os.path.join(d, "novel_text.txt"), encoding="utf-8").read()
    cid = collections.defaultdict(set); full = []
    for r in csv.DictReader(open(os.path.join(d, "character_info.csv"), encoding="utf-8")):
        al = r["Aliases"]
        try: al = ast.literal_eval(al)
        except Exception: al = [al]
        names = {norm(r["Main Name"])} | {norm(a) for a in al}
        for a in names: cid[a].add(r["Character ID"])
        full.append((r["Character ID"], names))
    extra = collections.defaultdict(set)                    # the corpus lists some characters by one form only ("Bill Gorton"): a first name or a surname alone, when no one else has it
    for c, names in full:
        for a in names:
            w = [x for x in a.split() if x not in ("mr", "mrs", "miss", "ms", "dr", "lady", "sir", "lord", "colonel", "captain", "the", "m", "madame", "monsieur", "mademoiselle", "mlle")]
            if len(w) >= 2: extra[w[0]].add(c); extra[w[-1]].add(c)
    for a, cs in extra.items():
        if len(cs) == 1 and a not in cid: cid[a] = set(cs)
    P = g["paras"](t); sp = g["prose"](t, P) if not hasattr(g, "x") else None
    sp.sort(); starts = [x[0] for x in sp]
    import bisect
    n = hit = right = 0; wrong = collections.Counter()
    for r in csv.DictReader(open(os.path.join(d, "quotation_info.csv"), encoding="utf-8")):
        spans = ast.literal_eval(r["quoteByteSpans"]); a, b = spans[0][0], spans[0][1]; n += 1
        k = bisect.bisect_right(starts, a) - 1; pred = None
        for j in (k, k + 1):
            if 0 <= j < len(sp) and sp[j][0] <= b and sp[j][1] >= a: pred = sp[j][2]; how = sp[j][3] if len(sp[j]) > 3 else "-"; break
        if pred is None: continue
        if pred.startswith("The narrator"): NAR[nov] += 1; NARG[nov][r["speaker"]] += 1; continue   # the narrator: counted apart (the corpus names the narrator; the rules say "I")
        hit += 1; gold = cid.get(norm(r["speaker"]), {"?" + r["speaker"]})
        pn = norm(pred)
        ok = bool(cid.get(pn, set()) & gold); HOW[how][0] += 1; HOW[how][1] += ok
        if ok: right += 1
        else: wrong[(pred, r["speaker"], how)] += 1
    tot["n"] += n; tot["hit"] += hit; tot["right"] += right
    rows.append((nov, n, hit / max(1, n), right / max(1, hit), wrong.most_common(4)))
for nov, n, cov, prec, w in rows: print(f"{nov:32s} {n:5d}  coverage {cov:5.1%}  precision {prec:5.1%}  ", w if "-v" in os.environ.get("EV", "") else "")
print(f"{'ALL':32s} {tot['n']:5d}  coverage {tot['hit']/tot['n']:5.1%}  precision {tot['right']/max(1,tot['hit']):5.1%}  · right of all quotations {tot['right']/tot['n']:5.1%}")
print("by sieve:", {h: f"{v[1]}/{v[0]} = {v[1]/max(1,v[0]):.1%}" for h, v in sorted(HOW.items(), key=lambda x: -x[1][0])})
print("narrator:", {n: (c, NARG[n].most_common(2)) for n, c in NAR.items()})
