#!/usr/bin/env python3
# Readfeed 190 · new works join a library that is already merged (Jordan, 2026-12-02: the speeches). merge_units.py needs every book's sort
# (_cat_ and _vocab_ files) to build the catalog and the word list from nothing; this adds a few sorted works to the files as they stand:
#   · <key>.units.gzt is copied beside its text;
#   · library-catalog: the new works' counts join the books (the act list and the base stay);
#   · library-words: a word form the library knows gains the new uses and books (its busiest three books re-chosen from the old three and
#     the new); a new word form gets a row of its own, with no leaning (a leaning is weighed over the whole library and is left as it was),
#     the act it names, and the held mark; the closed classes keep their lists (closed.py); the rows are sorted again by use;
#   · library-where: the new works go on the end of the index's book list, and each word they hold gains them.
# Run repeat_units.py and senses.py afterwards, as the README says. Usage: python3 add_units.py <units out dir> <works dir> <acts.json>
import sys, os, re, gzip, json, glob, ast, shutil
from collections import defaultdict
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from closed import closed_ok
from held import held
out, works, actsp = sys.argv[1:4]
W = lambda name: os.path.join(works, name + ".units.gzt")
def rd(name): return gzip.open(W(name), "rt", encoding="utf-8").read()
def wr(name, text):
    with gzip.open(W(name), "wt", encoding="utf-8", compresslevel=9) as f: f.write(text)

cat = {}
for f in glob.glob(os.path.join(out, "_cat_*.json")): cat.update(json.load(open(f)))
vocab = {}
for f in glob.glob(os.path.join(out, "_vocab_*.json")):
    for k, v in json.load(open(f)).items():
        if k in vocab: o = vocab[k]; o[0] += v[0]; o[1] += v[1]; o[2] = sorted(o[2] + v[2], key=lambda x: -x[1])[:3]
        else: vocab[k] = v
keys = sorted(cat); print("new works", len(keys), "word forms", len(vocab))
for k in keys: shutil.copyfile(os.path.join(out, k + ".units.gzt"), W(k))

# the catalog
C = json.loads(rd("library-catalog"))
for k in keys: C["books"][k] = cat[k]
wr("library-catalog", json.dumps(C, separators=(",", ":")))
print("catalog books", len(C["books"]))

# the word list
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "merge_units.py"), encoding="utf-8").read()
NAMES = ast.literal_eval(src[src.index("NAMES = {") + 8: src.index("}\nNAMED = {}") + 1])
NAMED = {}
for code, ws in NAMES.items():
    for w in ws.split(): NAMED.setdefault(w, code)
lines = rd("library-words").split("\n"); head = lines[0]; rows = {}
for ln in lines[1:]:
    if not ln: continue
    r = ln.split("\t"); rows[r[0] + "\t" + r[1]] = r
added = changed = 0
for k, (n, nb, top) in vocab.items():
    r = rows.get(k)
    if r:
        old = [(x[: x.rfind(":")], int(x[x.rfind(":") + 1:])) for x in r[4].split(",") if x]
        merged = sorted(old + [(b, m) for b, m in top], key=lambda x: -x[1])[:3]
        r[2] = str(int(r[2]) + n); r[3] = str(int(r[3]) + nb); r[4] = ",".join(b + ":" + str(m) for b, m in merged); changed += 1
    else:
        if n < 2 and nb < 2: continue
        w, t = k.split("\t")
        rows[k] = [w, t, str(n), str(nb), ",".join(b + ":" + str(m) for b, m in top), "", "0", NAMED.get(w, ""), "x" if held(w) else ""]; added += 1
R = sorted(rows.values(), key=lambda r: (-int(r[2]), r[0]))
TOT, TOP = {}, {}
for r in R: TOT[r[0]] = TOT.get(r[0], 0) + int(r[2]); TOP.setdefault(r[0], r[1])
before = len(R); R = [r for r in R if closed_ok(r[0], r[1], int(r[2]), TOT[r[0]], TOP[r[0]])]
H = json.loads(head); H["n"] = len(R)
wr("library-words", json.dumps(H) + "\n" + "\n".join("\t".join(r) for r in R))
print("words: changed", changed, "added", added, "closed classes left out", before - len(R), "rows", len(R))

# the where-index
lines = rd("library-where").split("\n"); H = json.loads(lines[0]); books = H["books"]; cap = H["cap"]; common = set(H["common"])
post = {}
for ln in lines[1:]:
    if ln: w, g = ln.split("\t"); post[w] = g
WORD = re.compile(r"[a-z]+(?:'[a-z]+)*")
def b36(n):
    s = "0123456789abcdefghijklmnopqrstuvwxyz"; o = ""
    while True:
        n, r = divmod(n, 36); o = s[r] + o
        if not n: return o
def last_index(g):
    p = 0
    for x in g.split(","): p += int(x, 36)
    return p
counts = {w: g.count(",") + 1 for w, g in post.items()}
new_in = defaultdict(list)
for k in keys:
    if k in books: continue
    bi = len(books); books.append(k)
    t = gzip.open(os.path.join(works, k + ".txt.gzt"), "rt", encoding="utf-8", errors="ignore").read().lower().replace("’", "'")
    for w in set(WORD.findall(t)):
        if len(w) > 1 and w not in common: new_in[w].append(bi)
dropped = 0
for w, L in new_in.items():
    g = post.get(w, ""); prev = last_index(g) if g else 0; parts = [g] if g else []
    for bi in L: parts.append(b36(bi - prev)); prev = bi
    if counts.get(w, 0) + len(L) > cap: common.add(w); post.pop(w, None); dropped += 1; continue
    post[w] = ",".join(parts); counts[w] = counts.get(w, 0) + len(L)
H["books"] = books; H["read"] = H.get("read", 0) + len(keys); H["common"] = sorted(common)
wr("library-where", json.dumps(H) + "\n" + "\n".join(w + "\t" + post[w] for w in sorted(post)) + "\n")
print("where: books", len(books), "words", len(post), "moved to common", dropped)
