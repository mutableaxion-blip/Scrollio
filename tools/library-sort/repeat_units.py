#!/usr/bin/env python3
# Readfeed 126 · the same sentence in many places. "Farewell." stands in dozens of books, "HAM." above hundreds of speeches: in the Weaver's
# rows such a sentence is one piece with a count, and every place it stands can be opened. This finds those places ahead of time.
# A group: sentences with the same words (white space aside; capitals, spelling and marks all count), the same act, the same gem and the same
# form. The first place in the library's order stands for the group. Nothing is copied: a place is a book and a start in that book's text.
# Usage: python3 repeat_units.py <works dir (texts and units)> <dest dir> [keys to leave out: a file, one key per line]
# Readfeed 184: a book can be left out. Two editions of one textbook (Biology 2e and Biology for AP) share most of their
# sentences, so every shared sentence would stand as a repeat of itself and fill the groups with no new reading in them.     → <dest>/library-repeats.units.gzt
# The file (gzip): a JSON header line (the books in order; how many groups and places), then one line per group, base 36:
#   book.start,+,+;book.start,+ …      book: its number in the header's list; start: UTF-16 offset of the sentence, then steps to the next ones
import sys, os, gzip, json, hashlib, time
import numpy as np

def b36(x):
    if x == 0: return "0"
    s = ""
    while x: x, r = divmod(x, 36); s = "0123456789abcdefghijklmnopqrstuvwxyz"[r] + s
    return s

def main():
    works, dest = sys.argv[1], sys.argv[2]; t0 = time.time()
    keys = sorted(f[:-10] for f in os.listdir(works) if f.endswith(".units.gzt") and not f.startswith("library-"))
    skip = set()
    if len(sys.argv) > 3 and sys.argv[3]:
        skip = set(open(sys.argv[3], encoding="utf-8").read().split())
        keys = [k for k in keys if k not in skip]
        print("left out:", len(skip), sorted(skip), flush=True)
    H, B, S = [], [], []
    for bi, key in enumerate(keys):
        raw = gzip.open(os.path.join(works, key + ".units.gzt"), "rt", encoding="utf-8").read().split("\n")[1:]
        text = gzip.open(os.path.join(works, key + ".txt.gzt"), "rt", encoding="utf-8").read()
        astral = any(ord(c) > 0xFFFF for c in text); t16 = text.encode("utf-16-le") if astral else None
        seg = (lambda a, l: t16[a * 2:(a + l) * 2].decode("utf-16-le", "ignore")) if astral else (lambda a, l: text[a:a + l])
        pos = 0
        for ln in raw:
            f = ln[:ln.index("|")].split(","); pos += int(f[0], 36)
            words = " ".join(seg(pos, int(f[1], 36)).split())
            if not words: continue
            H.append(hashlib.blake2b((f[2] + "," + f[3] + "," + f[4] + "\n" + words).encode("utf-8"), digest_size=8).digest()); B.append(bi); S.append(pos)
        if bi % 100 == 0: print(bi, key, len(H), round(time.time() - t0), "s", flush=True)
    h = np.frombuffer(b"".join(H), dtype=np.uint64); b = np.array(B, dtype=np.int32); s = np.array(S, dtype=np.int64); del H, B, S
    order = np.lexsort((s, b, h)); h, b, s = h[order], b[order], s[order]                     # groups together; inside a group by book, then by place
    cut = np.flatnonzero(np.concatenate(([True], h[1:] != h[:-1], [True])))
    groups = [(int(cut[i]), int(cut[i + 1])) for i in range(len(cut) - 1) if cut[i + 1] - cut[i] > 1]
    groups.sort(key=lambda g: (int(b[g[0]]), int(s[g[0]])))                                    # in the order of their first places
    lines = []; places = 0; big = []
    for a, z in groups:
        out = []; last_b = -1; last_s = 0
        for k in range(a, z):
            bk, st = int(b[k]), int(s[k])
            if bk != last_b: out.append(b36(bk) + "." + b36(st)); last_b = bk
            else: out[-1] += "," + b36(st - last_s)
            last_s = st
        lines.append(";".join(out)); places += z - a; big.append((z - a, int(b[a]), int(s[a])))
    head = json.dumps({"v": 1, "kind": "s", "books": keys, "groups": len(lines), "members": places, "sentences": int(len(h)),
                       "fmt": "one line per group: book.start,+step,+step;book.start,… (base 36; book: its number in books; start: UTF-16 offset)"})
    os.makedirs(dest, exist_ok=True); path = os.path.join(dest, "library-repeats.units.gzt")
    with gzip.open(path, "wt", encoding="utf-8", compresslevel=9) as fo: fo.write(head + "\n" + "\n".join(lines))
    print("sentences", len(h), "· groups", len(lines), "· places in groups", places, "· file", os.path.getsize(path), "bytes ·", round(time.time() - t0), "s")
    big.sort(reverse=True); print("largest:", [(n, keys[bk], st) for n, bk, st in big[:12]])

if __name__ == "__main__": main()
