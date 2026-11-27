# Readfeed 143: where each word is (Jordan, 2026-11-27 14:12: "Why is there a time limit? Could we extend it or is there a better way to summon the pools?").
# A search or an anchor used to open the books one by one until its time ran out, so a rare word came from the first few books opened.
# This index names, for each word found in at most CAP books, the books that hold it; Readfeed opens only those books. A word in more than
# CAP books is in almost every book, so any book opened gives it. Written as works/library-where.units.gzt:
#   head: {"v":1, "cap":CAP, "books":[keys…], "common":[the words left out because they are nearly everywhere]}  ·  then one line per word: word \t book numbers, each the gap from the last, in base 36, joined by ","
import gzip, json, re, sys, collections, os
WORKS, BOOKS, OUT = sys.argv[1], sys.argv[2], sys.argv[3]; CAP = int(sys.argv[4]) if len(sys.argv) > 4 else 400
keys = [b["id"] for b in json.load(open(BOOKS))]
WORD = re.compile(r"[a-z]+(?:'[a-z]+)*")
post = collections.defaultdict(list); done = []
for bi, k in enumerate(keys):
    p = os.path.join(WORKS, k + ".txt.gzt")
    if not os.path.exists(p): continue
    t = gzip.open(p, "rt", encoding="utf-8", errors="ignore").read().lower().replace("’", "'")
    for w in set(WORD.findall(t)):
        if len(w) > 1: post[w].append(bi)
    done.append(k)
def b36(n):
    s = "0123456789abcdefghijklmnopqrstuvwxyz"; o = ""
    while True:
        n, r = divmod(n, 36); o = s[r] + o
        if not n: return o
lines = []
for w in sorted(post):
    L = post[w]
    if len(L) > CAP: continue
    prev = 0; out = []
    for x in L: out.append(b36(x - prev)); prev = x
    lines.append(w + "\t" + ",".join(out))
with gzip.open(OUT, "wt", encoding="utf-8", compresslevel=9) as f:
    f.write(json.dumps({"v": 1, "cap": CAP, "books": keys, "read": len(done), "common": sorted(w for w in post if len(post[w]) > CAP)}) + "\n" + "\n".join(lines) + "\n")
print(len(done), "books ·", len(lines), "words indexed ·", sum(1 for w in post if len(post[w]) > CAP), "common words left out")
