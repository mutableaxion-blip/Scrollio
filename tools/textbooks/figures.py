#!/usr/bin/env python3
"""The figures of each OpenStax textbook, read from OpenStax's own CNXML (round 217, Readfeed 187).

Readfeed 184 brought 67 textbooks in without their pictures; this reads each book's collection and modules
in order and writes, per book, the list of figures with everything the reader needs:

  figures.py <openstax clones dir> <works dir> <index.html> <out dir> [key ...]

For every figure: its chapter and number ("Figure 3.12", as the book's own text names it), or its place as a
chapter's opening picture or an unnumbered picture; its title, caption, credit; its images (the media files,
with alt text); and its anchors: the words of the paragraph just before it and just after it in the CNXML,
so place.py can find the spot in the book's text. Numbering follows the book: within a chapter every figure
counts in document order except a chapter's opening (class "splash") and those marked "unnumbered"; the
chapter numbers come from the book's own "Chapter N:" headings (the meta's heads), so they agree with the
text's mentions. The numbering is then checked against the text: a paragraph that names a figure by a link
must hold the label this gives that figure.

Output: <out>/<key>.figures.json = {"key", "collection", "modules": n, "figures": [...], "check": {...}}.
"""
import glob
import html
import json
import os
import re
import sys
import xml.etree.ElementTree as ET

CNX = "{http://cnx.rice.edu/cnxml}"
MD = "{http://cnx.rice.edu/mdml}"
MATH = "{http://www.w3.org/1998/Math/MathML}"
COL = "{http://cnx.rice.edu/collxml}"


def tag(el):
    return el.tag.split("}", 1)[1] if "}" in el.tag else el.tag


def norm(s):
    return re.sub(r"[^a-z0-9]+", "", (s or "").lower())


def tb_works(index_html):
    """The textbooks round 214 registered: key -> title."""
    s = open(index_html, encoding="utf-8").read()
    a = s.index("var TB_WORKS = {")
    z = s.index("};", a)
    out = {}
    for m in re.finditer(r'"(os-[a-z0-9-]+)": \["os-[a-z0-9-]+", "([^"]+)", "OpenStax"\]', s[a:z]):
        out[m.group(1)] = m.group(2)
    return out


def collections(osdir):
    """Every collection in the clones: normalised title -> (file, slug, title)."""
    out = {}
    for f in sorted(glob.glob(os.path.join(osdir, "*", "collections", "*.collection.xml"))):
        s = open(f, encoding="utf-8").read()
        t = re.search(r"<md:title>(.*?)</md:title>", s)
        sl = re.search(r"<md:slug>(.*?)</md:slug>", s)
        if not t:
            continue
        title = html.unescape(t.group(1))
        out.setdefault(norm(title), (f, sl.group(1) if sl else "", title))
    return out


def outline(colfile):
    """The collection's shape: a list of parts, each {"title", "modules": [ids], "chapter": bool} in order.
    A subcollection holding modules is a chapter candidate; one holding subcollections is a unit (its chapters are listed
    in turn); modules at the top level are parts of their own (preface, appendices)."""
    root = ET.parse(colfile).getroot()
    parts = []

    def content_of(el):
        for c in el:
            if tag(c) == "content":
                return c
        return None

    def walk(content, unit):
        for c in content:
            t = tag(c)
            if t == "module":
                parts.append({"title": "", "modules": [c.get("document")], "chapter": False, "unit": unit})
            elif t == "subcollection":
                title = ""
                for x in c:
                    if x.tag == MD + "title":
                        title = html.unescape(x.text or "")
                inner = content_of(c)
                if inner is None:
                    continue
                kids = [tag(x) for x in inner]
                if "subcollection" in kids and "module" not in kids:
                    walk(inner, title)          # a unit: its chapters follow
                elif "subcollection" in kids:   # mixed: modules first as their own part, then the chapters inside
                    mods = [x.get("document") for x in inner if tag(x) == "module"]
                    if mods:
                        parts.append({"title": title, "modules": mods, "chapter": True, "unit": unit})
                    walk(ET.Element("x"), title) if False else None
                    for x in inner:
                        if tag(x) == "subcollection":
                            fake = ET.Element("content")
                            fake.append(x)
                            walk(fake, title)
                else:
                    parts.append({"title": title, "modules": [x.get("document") for x in inner if tag(x) == "module"], "chapter": True, "unit": unit})

    walk(content_of(root), "")
    return parts


def chapter_numbers(parts, heads):
    """Each chapter part gets the number the book's text gives it ("Chapter N: Title" among the level-1 heads)."""
    byname = {}
    for h in heads:
        if h[1] == 1:
            m = re.match(r"Chapter (\d+):?\s*(.*)$", h[2])
            if m:
                byname.setdefault(norm(m.group(2)), []).append(int(m.group(1)))
    used = set()
    nums = []
    for p in parts:
        n = 0
        if p["chapter"]:
            cands = [x for x in byname.get(norm(p["title"]), []) if x not in used]
            if cands:
                n = cands[0]
                used.add(n)
        nums.append(n)
    return nums


def itertext_skipping(el, skip):
    """The text of an element, leaving out the subtrees whose tag is in skip (math, figures' own words, tables)."""
    out = []

    def rec(e):
        if e.text:
            out.append(e.text)
        for c in e:
            if tag(c) not in skip and not c.tag.startswith(MATH):
                rec(c)
            if c.tail:
                out.append(c.tail)

    if el.text:
        out.append(el.text)
    for c in el:
        if tag(c) not in skip and not c.tag.startswith(MATH):
            rec(c)
        if c.tail:
            out.append(c.tail)
    return re.sub(r"\s+", " ", "".join(out)).strip()


def head_text(el):
    """The words before the first math or link in a block: what the book's text certainly shares with the CNXML."""
    out = [el.text or ""]
    for c in el:
        if c.tag.startswith(MATH) or tag(c) in ("link", "figure", "table", "media", "newline", "footnote"):
            break
        out.append(itertext_skipping(c, ("figure", "table", "media", "footnote")))
        out.append(c.tail or "")
    return re.sub(r"\s+", " ", "".join(out)).strip()


SKIP_WORDS = ("figure", "table", "media", "footnote", "caption", "title")


def block_record(el, kind):
    """A text block the book's text should hold as one paragraph (or a heading): its words, for the anchor search."""
    full = itertext_skipping(el, SKIP_WORDS if kind != "title" else ("figure", "table", "media", "footnote"))
    head = head_text(el)
    has_math = any(True for _ in el.iter(MATH + "math"))
    return {"t": kind, "full": full, "head": head, "math": has_math}


def media_of(fig, moddir):
    """The images of a figure (and of its subfigures): [[path, alt], ...]."""
    out = []
    for med in fig.iter(CNX + "media"):
        alt = (med.get("alt") or "").strip()
        imgs = [x for x in med if tag(x) == "image"]
        if not imgs:
            continue
        pick = None
        for im in imgs:
            if (im.get("for") or "") not in ("pdf", "print"):
                pick = im
                break
        if pick is None:
            pick = imgs[0]
        src = pick.get("src") or ""
        if not src:
            continue
        path = os.path.normpath(os.path.join(moddir, src))
        out.append([path, alt])
    return out


def credit_split(caption):
    """A caption's closing "(credit: …)" becomes the credit line."""
    m = re.search(r"\s*\((credit[^()]*)\)\s*$", caption, re.I)
    if not m:
        return caption, ""
    cr = re.sub(r"^credit:?\s*", "", m.group(1), flags=re.I).strip()
    return caption[: m.start()].rstrip(), cr


def parse_module(path):
    """A module's content as a flat list of blocks in document order: text blocks, figures, tables; what sits inside an
    exercise is marked (the book's text leaves exercises out)."""
    x = open(path, encoding="utf-8", errors="replace").read()
    try:
        root = ET.fromstring(x)
    except ET.ParseError:
        x2 = re.sub(r"&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)", "&amp;", x)
        root = ET.fromstring(x2)
    title = ""
    for c in root:
        if tag(c) == "title":
            title = itertext_skipping(c, ())
    content = None
    for c in root:
        if tag(c) == "content":
            content = c
    blocks = []
    moddir = os.path.dirname(path)

    def walk(el, in_ex, in_fig):
        for c in el:
            t = tag(c)
            if t == "figure":
                if in_fig:
                    continue          # a subfigure: its media were taken with its parent
                ftitle = ""
                caption = ""
                for k in c:
                    if tag(k) == "title":
                        ftitle = itertext_skipping(k, ())
                    elif tag(k) == "caption":
                        caption = itertext_skipping(k, ("figure",))
                cap, cr = credit_split(caption)
                cls = (c.get("class") or "").split()
                blocks.append({"t": "figure", "id": c.get("id") or "", "cls": cls, "title": ftitle, "caption": cap, "credit": cr,
                               "media": media_of(c, moddir), "ex": in_ex,
                               "splash": "splash" in cls, "unnum": "unnumbered" in cls})
                continue
            if t == "table":
                blocks.append({"t": "table", "ex": in_ex, "id": c.get("id") or ""})
                continue
            if t in ("para", "title", "item", "caption", "entry", "term", "meaning", "quote", "preformat", "code", "equation") and t != "caption":
                has_block_kids = any(tag(k) in ("para", "list", "figure", "table", "note", "example", "exercise", "section", "quote") for k in c)
                if t == "para" and has_block_kids:
                    pass   # a para holding blocks: its own words first, then its blocks
                r = block_record(c, "title" if t == "title" else t)
                r["ex"] = in_ex
                r["links"] = [k.get("target-id") for k in c.iter(CNX + "link") if k.get("target-id")]
                if r["full"] or r["head"]:
                    blocks.append(r)
                if has_block_kids or t in ("item", "entry", "quote"):
                    walk(c, in_ex, in_fig)
                continue
            if t in ("exercise", "problem", "solution", "commentary"):
                walk(c, True, in_fig)
                continue
            if t in ("footnote", "media", "image", "metadata", "glossary", "definition", "label", "newline", "emphasis", "sub", "sup", "foreign", "term", "link", "span", "space"):
                if t in ("emphasis", "foreign", "span", "link", "term"):
                    walk(c, in_ex, in_fig)
                continue
            walk(c, in_ex, in_fig)      # section, note, example, list, div, …: what they hold, in order

    if content is not None:
        walk(content, False, False)
    return title, blocks


def main():
    osdir, works, index_html, out = sys.argv[1:5]
    only = set(sys.argv[5:])
    os.makedirs(out, exist_ok=True)
    books = tb_works(index_html)
    cols = collections(osdir)
    summary = []
    import gzip
    for key in sorted(books):
        if only and key not in only:
            continue
        title = books[key]
        c = cols.get(norm(title)) or cols.get(norm(title + " 2e"))   # Biology for AP® Courses: the collection says 2e
        if not c:
            print(key, "NO COLLECTION for", title)
            continue
        colfile, slug, ctitle = c
        repo = os.path.dirname(os.path.dirname(colfile))
        meta = json.loads(gzip.open(os.path.join(works, key + ".meta.gzt"), "rt", encoding="utf-8").read())
        text = gzip.open(os.path.join(works, key + ".txt.gzt"), "rt", encoding="utf-8").read()
        parts = outline(colfile)
        nums = chapter_numbers(parts, meta["heads"])
        figs = []
        pic = 0
        idlab = {}
        modcount = 0
        for part, chn in zip(parts, nums):
            n = 0
            for mod in part["modules"]:
                p = os.path.join(repo, "modules", mod, "index.cnxml")
                if not os.path.exists(p):
                    print(key, "missing module", mod)
                    continue
                modcount += 1
                mtitle, blocks = parse_module(p)
                for i, b in enumerate(blocks):
                    if b["t"] != "figure":
                        continue
                    if b["ex"] and os.environ.get("EX_FIGS", "skip") == "skip":
                        continue            # a figure inside an exercise: the book's text left exercises out, and numbered on without them
                    if chn and b["splash"]:
                        kind, lab, mk = "opening", "Opening picture", "⟦fig opening %d⟧" % chn
                    elif chn and (not b["unnum"] or os.environ.get("UNNUM", "count") == "count"):   # the book's text numbers "unnumbered" figures too
                        n += 1
                        kind, lab, mk = "num", "Figure %d.%d" % (chn, n), "⟦fig %d.%d⟧" % (chn, n)
                    else:
                        pic += 1
                        kind, lab, mk = "picture", "", "⟦fig picture %d⟧" % pic
                    if b["id"]:
                        idlab[b["id"]] = lab
                        idlab[mod + "#" + b["id"]] = lab
                    # anchors: the text blocks around it (outside exercises), nearest first
                    prev, nxt = [], []
                    j = i - 1
                    while j >= 0 and len(prev) < 3:
                        if blocks[j]["t"] in ("para", "title", "item", "quote", "equation", "preformat", "code", "entry", "term", "meaning") and not blocks[j]["ex"]:
                            prev.append({"t": blocks[j]["t"], "full": blocks[j]["full"], "head": blocks[j]["head"], "math": blocks[j]["math"], "gap": i - 1 - j})
                        elif blocks[j]["t"] == "figure":
                            prev.append({"t": "figure", "id": blocks[j]["id"], "gap": i - 1 - j})
                        elif blocks[j]["t"] == "table" and not blocks[j]["ex"]:
                            prev.append({"t": "table", "gap": i - 1 - j})
                        j -= 1
                    j = i + 1
                    while j < len(blocks) and len(nxt) < 3:
                        if blocks[j]["t"] in ("para", "title", "item", "quote", "equation", "preformat", "code", "entry", "term", "meaning") and not blocks[j]["ex"]:
                            nxt.append({"t": blocks[j]["t"], "full": blocks[j]["full"], "head": blocks[j]["head"], "math": blocks[j]["math"], "gap": j - i - 1})
                        elif blocks[j]["t"] == "figure":
                            nxt.append({"t": "figure", "id": blocks[j]["id"], "gap": j - i - 1})
                        elif blocks[j]["t"] == "table" and not blocks[j]["ex"]:
                            nxt.append({"t": "table", "gap": j - i - 1})
                        j += 1
                    figs.append({"mk": mk, "kind": kind, "label": lab, "ch": chn, "n": n if kind == "num" else 0, "id": b["id"], "cls": b["cls"],
                                 "title": b["title"], "caption": b["caption"], "credit": b["credit"], "media": b["media"], "ex": b["ex"],
                                 "module": mod, "mtitle": mtitle, "first": i == 0 or all(x["t"] in ("title",) for x in blocks[:i]),
                                 "prev": prev, "next": nxt})
                # the paragraphs that name figures by link: a check of the numbering against the text
                for b in blocks:
                    if b["t"] in ("para", "item") and b.get("links") and not b["ex"]:
                        b["_check"] = True
        # the check: every link to a figure, found in the text by its paragraph's opening words
        checked = agree = 0
        bad = []
        tnorm = None
        for part, chn in zip(parts, nums):
            for mod in part["modules"]:
                p = os.path.join(repo, "modules", mod, "index.cnxml")
                if not os.path.exists(p):
                    continue
                mtitle, blocks = parse_module(p)
                for b in blocks:
                    if b["t"] not in ("para", "item") or b["ex"]:
                        continue
                    labs = [idlab.get(mod + "#" + t) or idlab[t] for t in b.get("links", []) if (mod + "#" + t in idlab or t in idlab) and (idlab.get(mod + "#" + t) or idlab.get(t))]
                    if not labs:
                        continue
                    key_head = norm(b["head"])
                    if len(key_head) < 30:
                        continue
                    if tnorm is None:
                        paras = text.split("\n\n")
                        tnorm = [norm(x) for x in paras]
                    hits = [k for k, x in enumerate(tnorm) if x.startswith(key_head[:60])]
                    if len(hits) != 1:
                        continue
                    checked += 1
                    para = paras[hits[0]]
                    if all(l.lower() in para.lower() for l in labs):
                        agree += 1
                    elif len(bad) < 5:
                        bad.append({"labels": labs, "para": para[:160]})
        rec = {"key": key, "title": title, "collection": os.path.relpath(colfile, osdir), "modules": modcount,
               "chapters": [(p["title"], n) for p, n in zip(parts, nums) if p["chapter"]],
               "figures": figs, "check": {"checked": checked, "agree": agree, "bad": bad}}
        json.dump(rec, open(os.path.join(out, key + ".figures.json"), "w", encoding="utf-8"), ensure_ascii=False)
        kinds = {}
        for f in figs:
            kinds[f["kind"]] = kinds.get(f["kind"], 0) + 1
        nimg = sum(len(f["media"]) for f in figs)
        missing_img = sum(1 for f in figs for m in f["media"] if not os.path.exists(m[0]))
        unch = [p["title"] for p, n in zip(parts, nums) if p["chapter"] and not n]
        line = "%-34s mods=%3d figs=%4d %s imgs=%d missing=%d check=%d/%d unnumbered-chapters=%s" % (
            key, modcount, len(figs), kinds, nimg, missing_img, agree, checked, unch[:4])
        print(line, flush=True)
        summary.append(line)
    open(os.path.join(out, "summary.txt"), "w", encoding="utf-8").write("\n".join(summary) + "\n")


if __name__ == "__main__":
    main()
