#!/usr/bin/env python3
# Readfeed 201 · puts new books on the shelf: one line each in index.html's MOREBOOKS (WORKS: title, author, kind, year, glow; OPEN: the
# first words). Usage: python3 shelf_add.py <index.html> <works dir> <meta.json from gutenberg.py> [--dry]
#   kind  : the catalog's own shelves (plays, poetry, novels, short stories, essays, lives, travel, philosophy, history), but a title that says
#           letters, scripture, maxims, a lecture or law, or a play, wins; with no shelf, genres.py's rules (title words, then the text's shape).
#   year  : the author's middle years (birth + 35, never past the death), from the catalog; the old books' year is their first appearing,
#           so this is a near guess; with no birth given, 1800. Dates before our era are minus.
#   glow  : one of the shelf's eight lights, by the kind and the key (until the book has quotes of its own).
#   OPEN  : the first 140 characters of the first real paragraph (not the title page, not a contents list).
# A book with no door picture takes the shelf's drawn door; nothing here writes a BOX line.
import sys, os, re, gzip, json, collections
idx, works, metap = sys.argv[1:4]; dry = "--dry" in sys.argv
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "genres.py"), encoding="utf-8").read()
ns = {"__name__": "genres", "gzip": gzip, "json": json, "re": re, "sys": sys, "collections": collections}
sys.argv, keep = ["genres.py", os.devnull], sys.argv
cut = src.index("out, why = {}, collections.Counter()")
head = src[:cut].replace('works = {b["id"]: [b["id"], b["title"], b["author"]] for b in json.load(open(sys.argv[1] if len(sys.argv) > 1 else "books.json"))}', "works = {}")
exec(compile(head, "genres.py", "exec"), ns); sys.argv = keep
T, shape = ns["T"], ns["shape"]
GLOW = ["#4fd1ff", "#ff6fa5", "#c7f464", "#22c3a6", "#3a7bff", "#a259ff", "#ff7a45", "#ffb347"]
M = json.load(open(metap))
def year(a, k):
    m = re.search(r"(\d{3,4})\??\s*(BCE|BC)?\s*-\s*(\d{3,4})\??\s*(BCE|BC)?", a) or re.search(r"(\d{3,4})\??\s*(BCE|BC)?\s*-", a)
    if not m: return 1800
    b = int(m.group(1)) * (-1 if m.group(2) else 1)
    d = None
    if m.lastindex and m.lastindex >= 3: d = int(m.group(3)) * (-1 if m.lastindex >= 4 and m.group(4) else 1)
    y = b + 35
    return min(y, d) if d is not None else y
def first_words(t):
    for p in re.split(r"\n\s*\n", t):
        s = re.sub(r"\s+", " ", p).strip()
        if len(s) >= 90 and not s.isupper() and not re.search(r"\.{4,}|\bCHAPTER\b.*\bCHAPTER\b|\bProject Gutenberg\b|[Cc]ontents", s[:200]) and re.search(r"[a-z]{3}", s): return s[:140]
    return ""
SHELF = [("Category: Plays/Films/Dramas", "play"), ("Category: Poetry", "poem"), ("Category: Novels", "novel"), ("Category: Short Stories", "short story"),
         ("Category: Essays, Letters & Speeches", "essay"), ("Category: Biographies", "memoir"), ("Category: Travel Writing", "travel"),
         ("Category: Philosophy & Ethics", "treatise"), ("Category: Religion/Spirituality", "treatise")]
def from_shelves(sh):
    for b, g in SHELF:
        if b in sh: return g
    return "history" if "Category: History" in sh else None
def title(t): return re.sub(r"\s+", " ", t).strip()
W, O = {}, {}
for k, m in sorted(M.items(), key=lambda kv: int(kv[0])):
    t = gzip.open(os.path.join(works, k + ".txt.gzt"), "rt", encoding="utf-8", errors="ignore").read(900000)
    ttl = title(m["title"]); au = re.sub(r"\s*\(.*?\)", "", m["author"]); au = re.sub(r"\s*,\s*\d.*$", "", au).strip()
    au = " ".join(reversed([x.strip() for x in au.split(",", 1)])) if "," in au else au
    gt = next((g for g, rx in T if re.search(rx, (ttl + " " + au).lower())), None)
    g = gt if gt in ("letter", "scripture", "maxim", "lecture", "law", "play") else (from_shelves(m.get("shelves", "")) or gt or shape(t))
    if g == "textbook": g = "treatise"
    W[k] = [ttl, au, g, year(m["author"], k), GLOW[(int(k) * 7 + len(g)) % 8]]
    fw = first_words(t.split("\n", 400)[-1] if len(t) > 5000 else t)
    if fw: O[k] = fw
print(len(W), "books;", collections.Counter(v[2] for v in W.values()).most_common(), "with opening", len(O))
if dry: [print(k, v) for k, v in list(W.items())[:25]]; sys.exit()
s = open(idx, encoding="utf-8").read()
i = s.index("var MOREBOOKS = {"); line_end = s.index("\n", i)
def splice(s, name, add):
    m = re.compile(r"\n    " + name + r": (?=\{)").search(s, i)
    d, n = json.JSONDecoder().raw_decode(s, m.end()); n0 = len(d); d.update({k: v for k, v in add.items() if k not in d})
    print(name, n0, "->", len(d)); return s[:m.end()] + json.dumps(d, ensure_ascii=False, separators=(",", ":")) + s[n:]
s = splice(s, "WORKS", W); s = splice(s, "OPEN", O)
open(idx, "w", encoding="utf-8").write(s)
