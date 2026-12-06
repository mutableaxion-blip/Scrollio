#!/usr/bin/env python3
# Readfeed 201 · more books from Project Gutenberg, whole (Jordan, 2026-12-06: "make it an even thousand books").
# Two steps, both rules only:
#   python3 gutenberg.py pick  <pg_catalog.csv> <works dir> <picks.json> [want=380]
#       English texts of authors who died by 1950, not on the shelf already (by key or by title), ranked by the catalog's own shelves
#       (Best Books Ever, Classics of Literature, Harvard Classics, children's, myth, philosophy, mystery, science fiction, poetry, plays,
#       travel, lives, essays) and by Gutenberg's top list; at most six to an author, one to a title; Shakespeare's single plays left out.
#   python3 gutenberg.py fetch <picks.json> <works dir> <meta.json> [total=301]
#       downloads pg<N>.txt, cuts Gutenberg's header and licence, drops what is too short (under 20 000 words) or not English by its
#       own words, writes works/<N>.txt.gzt and meta.json (title, author, year, subjects, shelves: the taggings) for the shelf.
import sys, os, re, csv, json, gzip, time, urllib.request
def death(a):
    m = re.findall(r"(\d{4})\??-(\d{4})", a); return int(m[0][1]) if m else None
def norm(t): return re.sub(r"[^a-z0-9]", "", re.split(r"[;:,]|\bor\b", t.split("\n")[0].lower())[0])[:30]
def same(t, have): n = norm(t); return any(n == h or (len(n) >= 8 and len(h) >= 8 and (n.startswith(h) or h.startswith(n))) for h in have)
SH = {"Best Books Ever Listings": 4, "Category: Classics of Literature": 3, "Harvard Classics": 3, "Children's Literature": 2,
      "Category: Children & Young Adult Reading": 1, "Category: Mythology, Legends & Folklore": 1, "Category: Philosophy & Ethics": 1,
      "Category: Crime, Thrillers and Mystery": 1, "Category: Science-Fiction & Fantasy": 1, "Category: Poetry": 1, "Category: Plays/Films/Dramas": 1,
      "Category: Travel Writing": 1, "Category: Biographies": 1, "Category: Essays, Letters & Speeches": 1}
def pick(csvp, works, out, want=380):
    have = {f.split(".")[0] for f in os.listdir(works) if f.endswith(".txt.gzt")}
    rows = {r["Text#"]: r for r in csv.DictReader(open(csvp, encoding="utf-8"))}
    haveT = {norm(rows[k]["Title"]) for k in have if k in rows}
    cands = []
    for k, r in rows.items():
        if r["Type"] != "Text" or r["Language"] != "en" or k in have: continue
        a, t = r["Authors"], r["Title"]; d = death(a)
        if d is None or d > 1950 or a.startswith("Shakespeare") or same(t, haveT): continue
        if re.search(r"\b(vol\.|volume|part|v\.)\s*[0-9IVX]+", t, re.I): continue
        sc = sum(SH.get(b, 0) for b in r["Bookshelves"].split("; "))
        if sc >= 3: cands.append((sc, int(k), k, t))
    cands.sort(key=lambda x: (-x[0], x[1]))
    n = {}; seen = set(); res = []
    for sc, _, k, t in cands:
        a = rows[k]["Authors"].split(";")[0]
        if n.get(a, 0) >= 6 or norm(t) in seen: continue
        n[a] = n.get(a, 0) + 1; seen.add(norm(t)); res.append(k)
        if len(res) >= want: break
    json.dump([{"key": k, **{f: rows[k][f] for f in ("Title", "Authors", "Issued", "Subjects", "Bookshelves")}} for k in res], open(out, "w"), indent=0)
    print("picked", len(res))
START = re.compile(r"\*\*\* ?START OF (THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\n"); END = re.compile(r"\*\*\* ?END OF (THE|THIS) PROJECT GUTENBERG EBOOK")
def clean(t):
    t = t.replace("\r\n", "\n").lstrip("﻿")
    m = START.search(t)
    if m: t = t[m.end():]
    m = END.search(t)
    if m: t = t[:m.start()]
    t = re.sub(r"\n[ \t]*\[(Illustration|Transcriber)[^\]]*\]", "", t)
    return t.strip("\n") + "\n"
def english(t):
    w = re.findall(r"[a-z']+", t[:60000].lower()) or ["x"]
    return sum(1 for x in w if x in ("the", "and", "of", "to", "a", "in", "that", "was", "he", "it")) / len(w) > 0.18
def fetch(picks, works, meta, total=301):
    P = json.load(open(picks)); M = json.load(open(meta)) if os.path.exists(meta) else {}; got = 0
    for p in P:
        if len(M) >= total: break
        k = p["key"]
        if k in M: continue
        try: raw = urllib.request.urlopen(urllib.request.Request("https://www.gutenberg.org/cache/epub/%s/pg%s.txt" % (k, k), headers={"User-Agent": "Readfeed-library/1"}), timeout=60).read().decode("utf-8", "replace")
        except Exception as e: print("skip", k, str(e)[:60]); continue
        t = clean(raw); words = len(t.split())
        if words < 20000 or not english(t): print("short/other", k, words); continue
        with gzip.open(os.path.join(works, k + ".txt.gzt"), "wt", encoding="utf-8", compresslevel=9) as f: f.write(t)
        a = p["Authors"].split(";")[0]; yr = (p["Issued"] or "")[:4]
        M[k] = {"title": p["Title"].split("\n")[0].strip(), "author": a.strip(), "subjects": p["Subjects"], "shelves": p["Bookshelves"], "words": words}
        json.dump(M, open(meta, "w"), indent=0); got += 1; print(k, M[k]["title"][:50], words); time.sleep(1.0)
    print("fetched", got, "new books", len(M))
if __name__ == "__main__":
    c = sys.argv[1]
    if c == "pick": pick(*sys.argv[2:5], *(int(x) for x in sys.argv[5:6]))
    else: fetch(*sys.argv[2:5], *(int(x) for x in sys.argv[5:6]))
