#!/usr/bin/env python3
"""The glossaries of the OpenStax textbooks, read from OpenStax's own CNXML and tied to the books' texts (round 219, Readfeed 189).

Jordan: "Explore the glossaries of all the textbooks and sort into lexical feeds for definitions pertaining to ever more so
increasingly specific content with links to the parts of the book the keyword or words show up in." This makes the data those
feeds read:

  glossary.py <openstax clones dir> <works dir> <index.html> <out file> [key ...]

For every textbook in works/ (the keys that start with os-), every module of its collection in reading order, and every entry
of the module's <glossary> (a <term> and its <meaning>). A book whose modules have no glossary at all (Microbiology, Organic
Chemistry, the writing guide, …) marks its key terms inline instead, <term> in the paragraph that introduces them: for those
books each such term is an entry (kind "i"), its meaning the sentence that holds it; a term marked no-emphasis (a name) or one
with no proper sentence around it is left out, and a term stands once per book.

Each entry is tied to the book's text in works/<key>.txt.gzt (paragraphs = the blocks split on a blank line, the indexes the
meta's heads and Readfeed's reader count): head = the paragraph of the module's section heading (the head whose title is the
module's, at level 2 then 3 inside its chapter; a preface's or appendix's anywhere ahead); occ = the paragraphs where the term
appears (whole words, any case, a trailing s/es/ies allowed, a term's parenthesised abbreviation left out), in reading order,
at most 60, figure lines and table marks left out; gen = how many of the textbooks define the same term (lowercased, lightly
singularised): the more, the more general the term.

Output: one gzip text file. Its first line is a JSON header {"v", "n", "books", "fmt"}; then one tab-separated row per entry,
books in key order and entries in reading order: term, key, chapter (number or empty), section (the heading's title), head
(paragraph index or empty), meaning (one line), occ (comma-separated paragraph indexes), gen, kind (g or i). The file is the
same on every run (gzip without a timestamp).
"""
import bisect
import glob
import gzip
import html
import io
import json
import os
import re
import sys
import xml.etree.ElementTree as ET

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import figures  # noqa: E402  (tb_works, collections, outline, chapter_numbers, itertext_skipping, norm, tag)

CNX = figures.CNX
MATH = figures.MATH
norm = figures.norm
tag = figures.tag

SKIP_IN_MEANING = ("figure", "table", "media", "footnote")
INLINE_HOME = ("para", "item", "entry", "quote")            # where an inline term's sentence is read from
INLINE_NOT = ("title", "caption", "figure", "exercise", "problem", "solution", "footnote", "glossary", "table", "metadata", "label")
SENT_SPLIT = re.compile(r"(?<=[.!?])[\"”’)]?\s+(?=[\"“(]?[A-Z0-9])")
PAREN = re.compile(r"\s*\([^()]*\)\s*$")


def read_xml(path):
    x = open(path, encoding="utf-8", errors="replace").read()
    try:
        return ET.fromstring(x)
    except ET.ParseError:
        x2 = re.sub(r"&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)", "&amp;", x)
        return ET.fromstring(x2)


def text_of(el):
    return figures.itertext_skipping(el, SKIP_IN_MEANING)


def one_line(s):
    return re.sub(r"\s+", " ", html.unescape(s or "")).strip()


def term_key(term):
    """The term as the books share it: lowercased, its abbreviation dropped, lightly singularised."""
    t = one_line(term).lower()
    t = PAREN.sub("", t).strip(" :;,.")
    t = re.sub(r"[’']", "'", t)
    if len(t) > 4 and t.endswith("ies") and not t.endswith("eies"):
        t = t[:-3] + "y"
    elif len(t) > 4 and t.endswith("es") and t[-3] in "sxzh":
        t = t[:-2]
    elif len(t) > 3 and t.endswith("s") and not t.endswith("ss") and not t.endswith("us") and not t.endswith("is"):
        t = t[:-1]
    return t


def module_title(root):
    for c in root:
        if tag(c) == "title":
            return one_line(figures.itertext_skipping(c, ()))
    return ""


def glossary_entries(root):
    """The module's <glossary> entries: [(term, meaning)]."""
    out = []
    for g in root.iter(CNX + "glossary"):
        for d in g.iter(CNX + "definition"):
            term = ""
            meanings = []
            for c in d:
                if tag(c) == "term":
                    term = one_line(text_of(c))
                elif tag(c) == "meaning":
                    m = one_line(text_of(c))
                    if m:
                        meanings.append(m)
            if term and meanings:
                out.append((term, " · ".join(meanings)))
    return out


def inline_entries(root):
    """The module's inline key terms: [(term, the sentence that holds it)], each term once, in document order."""
    parents = {c: p for p in root.iter() for c in p}
    out = []
    seen = set()
    for t in root.iter(CNX + "term"):
        if "no-emphasis" in (t.get("class") or "") and looks_like_name(one_line(text_of(t))):
            continue                      # a name marked no-emphasis (Linnaeus); the college-success books mark every key term so
        term = one_line(text_of(t))
        if not term or len(term) > 80 or term_key(term) in seen:
            continue
        home = None
        bad = False
        p = parents.get(t)
        while p is not None:
            k = tag(p)
            if k in INLINE_NOT:
                bad = True
                break
            if k in INLINE_HOME and home is None:
                home = p
            p = parents.get(p)
        if bad or home is None:
            continue
        para = text_marked(home, t)
        sent = sentence_with(para, term)
        if not sent or len(sent) < 25 or len(sent.split()) < 5:
            continue
        seen.add(term_key(term))
        out.append((term, sent))
    return out


MARK = "\u0001"


def text_marked(home, t):
    """The paragraph's text with a mark where the term element stands, so its own sentence can be told from the others."""
    out = []

    def rec(e):
        if e is t:
            out.append(MARK)
        if e.text:
            out.append(e.text)
        for c in e:
            if tag(c) not in figures.SKIP_WORDS and not c.tag.startswith(MATH):
                rec(c)
            if c.tail:
                out.append(c.tail)

    rec(home)
    return re.sub(r"[ \t\r\n]+", " ", html.unescape("".join(out))).strip()


SMALL = set("of the and a an de von van la le du da di y for in on to".split())


def looks_like_name(term):
    """Every word of weight capitalised: Carolus Linnaeus, Systema Naturae; not hidden curriculum."""
    words = [w for w in re.findall(r"[^\s]+", term) if w.lower() not in SMALL]
    return bool(words) and all(w[:1].isupper() for w in words)


def sentence_with(para, term):
    """The sentence of the paragraph that holds the marked term (else the first that names it)."""
    sents = SENT_SPLIT.split(para)
    for s in sents:
        if MARK in s:
            return s.replace(MARK, "").strip()
    para = para.replace(MARK, "")
    sents = SENT_SPLIT.split(para)
    low = term.lower()
    for s in sents:
        if term in s:
            return s.strip()
    for s in sents:
        if low in s.lower():
            return s.strip()
    return ""


class BookText:
    """A book's text as Readfeed reads it: paragraphs split on a blank line; the lowered text for the term search."""

    def __init__(self, text):
        self.paras = text.split("\n\n")
        self.low = text.lower()
        self.starts = []
        pos = 0
        for p in self.paras:
            self.starts.append(pos)
            pos += len(p) + 2
        self.skip = set(i for i, p in enumerate(self.paras) if p.startswith("⟦"))

    def para_at(self, off):
        return bisect.bisect_right(self.starts, off) - 1

    def occurrences(self, term, cap=60):
        """The paragraphs holding the term as whole words, a trailing s/es/ies allowed, in reading order."""
        t = PAREN.sub("", one_line(term)).lower().strip(" :;,.")
        t = re.sub(r"[’']", "'", t)
        if len(t) < 2:
            return []
        stem = t
        if len(t) > 4 and t.endswith("y") and not t.endswith(("ay", "ey", "oy", "uy")):
            stem = t[:-1]                      # theory → theories
        low = self.low
        n = len(low)
        found = []
        seen = set()
        i = low.find(stem)
        while i >= 0 and len(found) < cap:
            j = i + len(stem)
            ok = i == 0 or not (low[i - 1].isalnum() or low[i - 1] == "'")
            if ok:
                rest = low[j:j + 4]
                if stem != t:                   # the y was taken off: y, ies
                    if rest.startswith("ies"):
                        j += 3
                    elif rest.startswith("y"):
                        j += 1
                    else:
                        ok = False
                if ok:
                    if low[j:j + 2] == "es" and not (low[j + 2:j + 3].isalnum()):
                        j += 2
                    elif low[j:j + 1] == "s" and not (low[j + 1:j + 2].isalnum()):
                        j += 1
                    elif low[j:j + 2] == "'s":
                        pass
                    ok = j >= n or not (low[j].isalnum())
            if ok:
                p = self.para_at(i)
                if p not in seen and p not in self.skip:
                    seen.add(p)
                    found.append(p)
            i = low.find(stem, i + 1)
        return found


def chapter_windows(heads, n_par):
    chap = {}
    lvl1 = [h for h in heads if h[1] == 1]
    for k, h in enumerate(lvl1):
        m = re.match(r"Chapter (\d+)\b", h[2])
        if m and int(m.group(1)) not in chap:
            end = lvl1[k + 1][0] if k + 1 < len(lvl1) else n_par
            chap[int(m.group(1))] = (h[0], end)
    return chap


def find_head(heads_sorted, chap, n_par, chn, mtitle, cursor):
    """The paragraph of the module's heading in the book's text, and the heading's own title; (None, "") when not found."""
    mt = norm(mtitle)
    if not mt or len(mt) < 3:
        return None, ""
    if chn and chn in chap:
        lo, hi = chap[chn]
        if mt != "introduction":
            for level in (2, 3):
                for h in heads_sorted:
                    if lo <= h[0] < hi and h[1] == level:
                        nh = norm(h[2])
                        if nh == mt or (nh.endswith(mt) and nh[:-len(mt)].isdigit()):
                            return h[0], h[2]
        return None, ""
    for h in heads_sorted:                                   # a preface's or appendix's heading: the title itself, ahead
        if h[0] >= cursor and norm(h[2]) == mt:
            return h[0], h[2]
    return None, ""


def book_collection(cols, title):
    return cols.get(norm(title)) or cols.get(norm(title + " 2e")) or cols.get(norm(re.sub(r"\s+\d?e$", "", title)))


def build(osdir, works, index_html, only):
    cols = figures.collections(osdir)
    titles = figures.tb_works(index_html)
    keys = sorted(os.path.basename(f)[:-len(".txt.gzt")] for f in glob.glob(os.path.join(works, "os-*.txt.gzt")))
    rows = []                          # [term, key, chapter, section, head, meaning, occ list, kind]
    stats = {}
    for key in keys:
        if only and key not in only:
            continue
        meta = json.loads(gzip.open(os.path.join(works, key + ".meta.gzt"), "rt", encoding="utf-8").read())
        title = meta.get("title") or titles.get(key, "")
        c = book_collection(cols, title)
        if not c:
            print(key, "NO COLLECTION for", title, file=sys.stderr)
            stats[key] = {"title": title, "entries": 0, "kind": "-", "heads": 0, "with_occ": 0, "occs": [], "modules": 0, "note": "no collection in the clones"}
            continue
        colfile, slug, ctitle = c
        repo = os.path.dirname(os.path.dirname(colfile))
        text = gzip.open(os.path.join(works, key + ".txt.gzt"), "rt", encoding="utf-8").read()
        T = BookText(text)
        heads = meta["heads"]
        heads_sorted = sorted(heads, key=lambda h: h[0])
        chap = chapter_windows(heads, len(T.paras))
        parts = figures.outline(colfile)
        nums = figures.chapter_numbers(parts, heads)
        mods = []
        for part, chn in zip(parts, nums):
            for mod in part["modules"]:
                p = os.path.join(repo, "modules", mod, "index.cnxml")
                if os.path.exists(p):
                    mods.append((mod, chn, read_xml(p)))
        has_gloss = any(True for _, _, root in mods for _ in root.iter(CNX + "definition"))
        kind = "g" if has_gloss else "i"
        st = {"title": title, "entries": 0, "kind": kind, "heads": 0, "with_occ": 0, "occs": [], "modules": len(mods), "note": ""}
        cursor = 0
        seen_inline = set()
        for mod, chn, root in mods:
            mtitle = module_title(root)
            head, section = find_head(heads_sorted, chap, len(T.paras), chn, mtitle, cursor)
            if head is not None:
                cursor = head
            entries = glossary_entries(root) if has_gloss else inline_entries(root)
            for term, meaning in entries:
                if not has_gloss:
                    k = term_key(term)
                    if k in seen_inline:
                        continue
                    seen_inline.add(k)
                occ = T.occurrences(term)
                rows.append([term, key, str(chn) if chn else "", section or mtitle, "" if head is None else str(head), meaning, occ, kind])
                st["entries"] += 1
                if head is not None:
                    st["heads"] += 1
                if occ:
                    st["with_occ"] += 1
                st["occs"].append(len(occ))
        stats[key] = st
    # gen: how many textbooks define the same term
    books_of = {}
    for r in rows:
        books_of.setdefault(term_key(r[0]), set()).add(r[1])
    for r in rows:
        r.append(len(books_of[term_key(r[0])]))
    return rows, stats


def write_out(path, rows, nbooks):
    fmt = "term\tkey\tchapter\tsection\thead\tmeaning\tocc\tgen\tkind"
    buf = io.StringIO()
    buf.write(json.dumps({"v": 1, "n": len(rows), "books": nbooks, "fmt": fmt}, ensure_ascii=False) + "\n")
    for term, key, chn, section, head, meaning, occ, kind, gen in rows:
        cells = [term, key, chn, section, head, meaning, ",".join(str(x) for x in occ), str(gen), kind]
        buf.write("\t".join(one_line(c) if i != 6 else c for i, c in enumerate(cells)) + "\n")
    data = buf.getvalue().encode("utf-8")
    with open(path, "wb") as f:
        with gzip.GzipFile(filename="", mode="wb", fileobj=f, mtime=0, compresslevel=9) as g:
            g.write(data)
    return len(data)


def main():
    osdir, works, index_html, out = sys.argv[1:5]
    only = set(sys.argv[5:])
    rows, stats = build(osdir, works, index_html, only)
    nbooks = sum(1 for k in stats if stats[k]["entries"])
    raw = write_out(out, rows, nbooks)
    print("books", nbooks, "entries", len(rows), "raw bytes", raw, "file bytes", os.path.getsize(out))
    for k in sorted(stats):
        s = stats[k]
        med = sorted(s["occs"])[len(s["occs"]) // 2] if s["occs"] else 0
        print("%-36s %-4s entries %5d  heads %5d  with occ %5d  median occ %3d  modules %4d %s" % (k, s["kind"], s["entries"], s["heads"], s["with_occ"], med, s["modules"], s["note"]))
    json.dump(stats, open(out + ".stats.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
