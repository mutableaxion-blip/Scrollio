#!/usr/bin/env python3
# Readfeed 227 · the policies shelf: terms of service, user agreements and privacy policies as works of the library (Jordan, 2026-12-08:
# "user end agreements and privacy policies ... from the most popular companies if that's legal"). Asked which way, Jordan chose "Open ones
# bundled": only documents whose owners publish them under an open licence that allows copying, adapting and sharing go in, and each one
# carries its licence. The terms of most big companies (Google, Apple, Meta, Microsoft, Amazon and the like) are copyrighted and not openly
# licensed, so they are not here and are never fetched, not even in part. Bundled, each from its owner's public repository at one commit:
#   GitHub            github/site-policy        CC0 1.0 (README: "We are proud to offer the policies in this repository under CC0-1.0")
#   37signals         basecamp/policies         CC BY 4.0 (README: "Steal These Policies"; the repository is no longer maintained, the live
#                                               policies are at 37signals.com/policies, and every credit says so)
#   Automattic        Automattic/legalmattic    CC BY-SA 4.0 (WordPress.com and others; LICENSE.txt: "All contents of this repository ...")
#   Mozilla           mozilla/legal-docs, en/   CC BY-SA 3.0 Unported by its LICENSE.md; its package.json names MPL-2.0, and the credit says both
#   Matrix.org        matrix-org/matrix.org     CC BY-SA 4.0 for content/ (LICENSE.md), where the Foundation's legal pages are
# Left out though the scouts found them (CHOICE.md): Zulip, Supabase, Let's Encrypt and Read the Docs. Their legal pages sit in repositories
# under a code licence (Apache-2.0, MPL-2.0, MIT) applied to the whole repository, and none of them has said the policies may be reused.
# Add a repository to CO below to take it in.
# The documents are chosen in CHOICE.json (a record each: key, title, company, repo, commit, path, licence, date). Each becomes
# works/<key>.txt.gzt: the title, then the text with the Markdown taken off — a paragraph a block and a blank line between; a heading or a
# list item a paragraph of its own (an ordered item keeps its number, a bullet is dropped); a table row one paragraph, its cells joined by
# " — "; a link keeps its words; emphasis, code marks, HTML tags and comments, front matter, kramdown attribute lists and anchors go; HTML
# entities are decoded; GitHub's Liquid placeholders become the plain names they stand for — and last a credit paragraph: the source, the
# commit, the path, the licence, what was changed, and that it is not Readfeed's own policy. policies.json is the shelf's metadata (title,
# author, year, date, kind "policy", series = the company's code, chars, words, source, licence, licence_url, commit, url of the source at
# that commit, page = the published page where known, open = the opening words).
# Keys: tp-<company>-<name>, at most 40 characters of [a-z0-9-] (what MainActivity.java's work() and units() accept).
# Usage: python3 policies.py <CHOICE.json> <clones dir> <works dir> <policies.json>       # the texts and the metadata
#        python3 policies.py shelf <index.html> <policies.json>                           # the POLICIES block in index.html (rewritten if there)
import os, re, sys, gzip, json, html, subprocess, urllib.parse
from bs4 import BeautifulSoup, NavigableString, Comment

CO = {  # repository → code, clone folder, author on the shelf, licence, its link, the owner's index of current policies
 "https://github.com/github/site-policy": ("gh", "github_site-policy", "GitHub", "CC0 1.0 Universal", "https://creativecommons.org/publicdomain/zero/1.0/", "https://docs.github.com/en/site-policy"),
 "https://github.com/basecamp/policies": ("37s", "basecamp_policies", "37signals", "CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/", "https://37signals.com/policies/"),
 "https://github.com/Automattic/legalmattic": ("am", "Automattic_legalmattic", "Automattic", "CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/", ""),
 "https://github.com/mozilla/legal-docs": ("mz", "mozilla_legal-docs", "Mozilla", "CC BY-SA 3.0 Unported", "https://creativecommons.org/licenses/by-sa/3.0/", "https://www.mozilla.org/about/legal/"),
 "https://github.com/matrix-org/matrix.org": ("mtx", "matrix-org_matrix.org", "The Matrix.org Foundation", "CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/", "https://matrix.org/legal/")}
SERIES = {"gh": "GitHub’s site policies", "37s": "37signals’ policies", "am": "Automattic’s legal documents", "mz": "Mozilla’s legal documents",
          "mtx": "The Matrix.org Foundation’s legal documents"}
LIQUID = {  # GitHub Docs fills these from its own data files, which are not in site-policy; the words are the names they stand for there
 "{% data variables.product.prodname_dotcom %}": "GitHub", "{% data variables.contact.contact_support %}": "GitHub Support",
 "{% data variables.contact.contact_support_portal %}": "GitHub Support portal", "{% data variables.contact.contact_privacy %}": "Privacy contact form",
 "{% data variables.contact.contact_dmca %}": "Copyright claims form", "{% data reusables.user-settings.personal_dashboard %}": "personal dashboard"}
DROP_LINES = {"* {% data reusables.sponsors.github-contact-applicants %}"}   # a list item that is nothing but a reusable kept outside the repository

def page_of(code, path):
    if code == "gh":  return "https://docs.github.com/en/site-policy/" + re.sub(r"^Policies/|\.md$", "", path)
    if code == "mtx": return "https://matrix.org/legal/" + re.sub(r"^content/legal/|(/index)?\.md$", "", path) + "/"
    if code == "am" and path == "Terms of Service/WordPress.com/EN-Terms-of-Service.md": return "https://wordpress.com/tos/"
    return ""

# ---------- Markdown (and the HTML inside it) to the library's plain paragraphs ----------
def front(t):
    m = re.match(r"\A(---|\+\+\+)\n(.*?)\n\1[ \t]*\n", t, re.S)
    if not m: return t, ""
    tm = re.search(r"""^title\s*[:=]\s*["']?(.*?)["']?\s*$""", m.group(2), re.M)
    return t[m.end():], (tm.group(1) if tm else "")
def finish(s):                                         # a line break inside a paragraph: a comma where the line had no stop of its own
    s = re.sub(r"[ \t]*\n[ \t]*", lambda m: "\n", s.strip())
    s = re.sub(r"(?<=[.,;:!?])\n", " ", s); s = s.replace("\n", ", ")
    return re.sub(r"\s+", " ", s).strip()
def inline(s):
    code = []
    def keep(m): code.append(m.group(2)); return "\x00%d\x00" % (len(code) - 1)
    s = re.sub(r"(`+)(.+?)\1", keep, s)
    s = re.sub(r"<br\s*/?>", "\n", s, flags=re.I)
    s = re.sub(r"<((?:https?|mailto):[^<>\s]+)>", r"\1", s)
    s = re.sub(r"<([^<>@\s]+@[^<>@\s]+)>", r"\1", s)
    s = re.sub(r"!\[([^\]]*)\]\([^)]*\)", "", s)
    while True:
        s2 = re.sub(r"\[([^\[\]]*)\]\((?:\{\{[^{}]*\}\}|[^()\s]|\([^()]*\))*(?:\s+\"[^\"]*\")?\)", r"\1", s)
        s2 = re.sub(r"\[([^\[\]]+)\]\[[^\[\]]*\]", r"\1", s2)
        if s2 == s: break
        s = s2
    s = re.sub(r"\[([^\[\]]*)\]\((?:https?|mailto):[^\s)\"]*\)?", r"\1", s)       # a link whose bracket the source never closed
    s = re.sub(r"</?[A-Za-z][^<>]*>", "", s)
    s = re.sub(r"\*\*(.+?)\*\*", r"\1", s); s = re.sub(r"\*{2,}", "", s)              # strong, closed or not (some sources put a space inside)
    s = re.sub(r"(?<![\w\\])__(?=\S)(.+?)(?<=\S)__(?!\w)", r"\1", s)
    s = re.sub(r"(?<![\w*\\])\*(?=[^\s*])(.+?)(?<=[^\s*\\])\*(?![\w*])", r"\1", s)
    s = re.sub(r"(?<![\w\\])_(?=[^\s_])(.+?)(?<=[^\s_\\])_(?!\w)", r"\1", s)
    s = re.sub(r"\\([\\`*_{}\[\]()#+\-.!|<>~'\"$])", r"\1", s)
    s = re.sub(r"\x00(\d+)\x00", lambda m: code[int(m.group(1))], s)
    return finish(html.unescape(s))

BLOCK = {"p", "div", "section", "blockquote", "h1", "h2", "h3", "h4", "h5", "h6", "dt", "dd", "caption", "table", "thead", "tbody", "tfoot", "dl", "pre"}
def segs(node):                                        # an HTML node's text, cut where its blocks are: a list of paragraphs
    out, buf = [], []
    def flush():
        s = inline_html("".join(buf)); buf.clear()
        if s: out.append(s)
    def go(n):
        for ch in n.children:
            if isinstance(ch, Comment): continue
            if isinstance(ch, NavigableString): buf.append(str(ch)); continue
            nm = ch.name.lower()
            if nm == "br": buf.append("\n"); continue
            if nm in ("img", "script", "style"): continue
            if nm == "tr":
                flush(); row = " — ".join(c for c in ("; ".join(segs(td)) for td in ch.find_all(["td", "th"], recursive=False)) if c)
                if row: out.append(row)
                continue
            if nm in ("ul", "ol"):
                flush(); start = int(ch.get("start", 1) or 1)
                for k, li in enumerate(ch.find_all("li", recursive=False)):
                    sub = segs(li)
                    if nm == "ol" and sub: sub[0] = "%d. %s" % (start + k, sub[0])
                    out.extend(sub)
                continue
            if nm in BLOCK: flush(); go(ch); flush(); continue
            go(ch)
    go(node); flush(); return out
def inline_html(s):                                    # text already out of its tags: only the Markdown marks inside it go
    s = s.replace("<", "\x01").replace(">", "\x02")
    s = inline(s.replace("&", "&amp;"))
    return s.replace("\x01", "<").replace("\x02", ">")

HTML_START = re.compile(r"^\s*<(table|ul|ol|dl|div|section|blockquote|p|h[1-6])\b", re.I)
LIST = re.compile(r"^(\s*)([-*+]|\d+[.)])\s+(.*)$")
PIPE_RULE = re.compile(r"^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$")
def blocks(t):                                         # → [(kind, text)], kind "h" heading, "p" anything else
    out, para, lines, i = [], [], t.split("\n"), 0
    nums = {}                                          # an ordered list's running number by indent, so "1. 1. 1." reads 1. 2. 3.
    def flush(kind="p"):
        if para:
            s = inline("\n".join(para)) if kind == "pre" else inline(" ".join(x if not x.endswith("\n") else x for x in para))
            if s: out.append(("h" if kind == "h" else "p", s))
            para.clear()
    while i < len(lines):
        ln = lines[i]
        while re.match(r"^\s{0,3}>", ln): ln = re.sub(r"^\s{0,3}>\s?", "", ln, count=1)
        s = ln.strip()
        if not s: flush(); i += 1; continue
        m = re.match(r"^\s*(```|~~~)", ln)
        if m:                                          # a fenced block (an address): its lines, a comma between
            flush(); i += 1
            while i < len(lines) and not lines[i].strip().startswith(m.group(1)): para.append(lines[i].strip() + "\n") if lines[i].strip() else None; i += 1
            if para: out.append(("p", finish(html.unescape("\n".join(x.strip() for x in para))))); para.clear()
            i += 1; continue
        m = HTML_START.match(ln)
        if m:
            flush(); tag = m.group(1).lower(); j = i; depth = 0; chunk = []
            while j < len(lines):
                chunk.append(lines[j]); depth += len(re.findall(r"<%s\b" % tag, lines[j], re.I)) - len(re.findall(r"</%s\s*>" % tag, lines[j], re.I)); j += 1
                if depth <= 0: break
            for p in segs(BeautifulSoup("\n".join(chunk), "html.parser")): out.append(("p", p))
            i = j; continue
        mh = re.match(r"^\s{0,3}(#{1,6})\s+(.*?)(\s+#+)?\s*$", ln)
        if mh: flush(); para.append(mh.group(2)); flush("h"); i += 1; continue
        if para and re.match(r"^\s*(=+|-+)\s*$", ln) and not LIST.match(para[-1]): flush("h"); i += 1; continue   # a setext heading
        if re.match(r"^\s{0,3}([-*_])(\s*\1){2,}\s*$", ln): flush(); i += 1; continue                              # a rule
        if re.match(r"^\s{0,3}\[[^\]^]+\]:\s*\S+", ln): i += 1; continue                                         # a link's target, kept elsewhere
        if "|" in ln and i + 1 < len(lines) and PIPE_RULE.match(lines[i + 1]) and "-" in lines[i + 1]:
            flush(); rows = [ln]; i += 2
            while i < len(lines) and "|" in lines[i] and lines[i].strip(): rows.append(lines[i]); i += 1
            for r in rows:
                cells = [inline(c) for c in re.split(r"(?<!\\)\|", r.strip().strip("|"))]
                row = " — ".join(c for c in cells if c)
                if row: out.append(("p", row))
            continue
        ml = LIST.match(ln)
        if ml:
            flush(); ind = len(ml.group(1).expandtabs(4)); mark = ml.group(2)
            for k in [k for k in nums if k > ind]: del nums[k]
            if mark[0].isdigit():
                n = int(mark[:-1]); n = nums[ind] + 1 if (ind in nums and n <= nums[ind]) else n; nums[ind] = n
                para.append("%d. %s" % (n, ml.group(3)))
            else:
                nums.pop(ind, None); para.append(ml.group(3))
            i += 1; continue
        if not para and not re.match(r"^\s", ln): nums.clear()   # a paragraph at the margin ends the lists above it
        hard = ln.endswith("  ") or ln.rstrip().endswith("\\")
        para.append(re.sub(r"\\$", "", s) + ("<br>" if hard else ""))
        i += 1
    flush()
    return out

def convert(t):
    notes = []
    t = t.replace("\r\n", "\n").replace("\r", "\n").replace("\ufeff", "")
    t, ftitle = front(t)
    t = re.sub(r"<!--.*?-->", "", t, flags=re.S)
    for ln in DROP_LINES:
        if ln in t: t = t.replace(ln, ""); notes.append("dropped")
    n = 0
    for k, v in LIQUID.items(): n += t.count(k); t = t.replace(k, v)
    if n: notes.append("liquid")
    t = re.sub(r"^[ \t]*\{:[^}\n]*\}[ \t]*$", "", t, flags=re.M)            # kramdown attribute lines
    t = re.sub(r"[ \t]*\{(:[^}\n]*|#[\w-]+)\}", "", t)                       # attribute lists and anchors at a line's end
    bl = blocks(t)                                                          # 37signals' {{ site.email_support }} stand only in link targets, which go
    for _, b in bl:
        if re.search(r"\{%|\{\{|\}\}|%\}", b): raise SystemExit("a template placeholder is left in the text: " + b[:160])
    return bl, ftitle, notes

def norm(s): return re.sub(r"[^a-z0-9]+", " ", s.lower()).strip()
def first_words(paras):
    for p in paras:
        if len(p) >= 90 and re.search(r"[a-z]{3}", p) and not re.match(r"^(Effective|Last (updated|modified))\b", p): return p[:140]
    return ""

def build(choice, clones, works, out):
    recs, meta, seen = json.load(open(choice, encoding="utf-8")), {}, set()
    for r in recs:
        if r["repo"] not in CO: continue
        code, folder, author, lic, licurl, index = CO[r["repo"]]
        rest = re.sub(r"^lg-[a-z0-9]+-", "", r["key"]); key = "tp-%s-%s" % (code, rest)
        while len(key) > 40: key = key[:key.rfind("-")]
        if not re.fullmatch(r"[a-z0-9-]{1,40}", key) or key in seen: raise SystemExit("bad key " + key)
        seen.add(key)
        src = os.path.join(clones, folder, r["path"]); commit = r["commit"]
        head = subprocess.run(["git", "-C", os.path.join(clones, folder), "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip()
        if head != commit: raise SystemExit("%s: the clone is at %s, CHOICE.json says %s" % (folder, head, commit))
        cdate = subprocess.run(["git", "-C", os.path.join(clones, folder), "log", "-1", "--format=%cs"], capture_output=True, text=True).stdout.strip()
        bl, ftitle, notes = convert(open(src, encoding="utf-8").read())
        title = r["title"]
        if bl and bl[0][0] == "h" and norm(bl[0][1]) and norm(bl[0][1]) in norm(title): bl = bl[1:]   # the document's own heading, said by the title
        paras = [title] + [b[1] for b in bl]
        repo = r["repo"].replace("https://github.com/", "")
        changed = "Formatting removed for reading"
        if "liquid" in notes: changed += ", and the GitHub Docs placeholders replaced by the names they stand for"
        if "dropped" in notes: changed += "; one list item that only pulled in text kept outside the repository is left out"
        credit = "Source: %s, %s at commit %s, %s. Licence: %s (%s)." % (author, repo, commit[:7], r["path"], lic, licurl)
        if code == "mz": credit += " The licence is the one the repository’s LICENSE.md states; its package.json names the Mozilla Public License 2.0."
        credit += " %s; text otherwise unchanged." % changed
        if "BY-SA" in lic: credit += " This adapted copy is shared under the same licence."
        if code == "mz": credit += " Covered under the Mozilla Public License 2.0 as well, if that applies; the source form is available at %s." % r["repo"]
        if code == "37s": credit += " Adapted from the Basecamp open-source policies (github.com/basecamp/policies) / CC BY 4.0. That repository is no longer maintained; 37signals’ current policies are at 37signals.com/policies."
        if code == "am" and r["path"].startswith("DMCA/"): credit += " Automattic marks its DMCA folder as no longer actively maintained."
        credit += " This is %s’s document, as it stood at that commit, not Readfeed’s own policy; the current version may differ." % author
        paras.append(credit)
        with gzip.open(os.path.join(works, key + ".txt.gzt"), "wt", encoding="utf-8", compresslevel=9) as f: f.write("\n\n".join(paras) + "\n")
        year = r.get("year") or int(cdate[:4])
        meta[key] = {"title": title, "author": author, "year": year, "date": r.get("date") or "", "kind": "policy", "series": code, "company": author,
                     "chars": sum(len(p) for p in paras), "words": sum(len(p.split()) for p in paras[1:-1]), "source": repo + "/" + r["path"],
                     "licence": lic, "licence_url": licurl, "commit": commit, "commit_date": cdate,
                     "url": "https://github.com/%s/blob/%s/%s" % (repo, commit, urllib.parse.quote(r["path"])), "page": page_of(code, r["path"]),
                     "index": index, "open": first_words(paras[1:-1]), "choice_key": r["key"], "notes": notes}
    json.dump(meta, open(out, "w", encoding="utf-8"), indent=0, ensure_ascii=False)
    by = {}
    for v in meta.values(): b = by.setdefault(v["author"], [0, 0]); b[0] += 1; b[1] += v["words"]
    for a, (n, w) in by.items(): print("%-28s %3d documents %7d words" % (a, n, w))
    print(len(meta), "policies ·", sum(v["words"] for v in meta.values()), "words ·", sum(v["chars"] for v in meta.values()), "characters")

# ---------- the shelf: the POLICIES block in index.html (Readfeed 227) ----------
BEGIN = "  // ---------- Readfeed 227: the policies shelf"
END = "  } catch (err) { POLICIES.failed = String(err); } })();\n"
ANCHOR = "  } catch (err) { SPEECHES.failed = String(err); } })();\n"
def shelf(index, pj):
    meta = json.load(open(pj, encoding="utf-8")); keys = list(meta)
    J = lambda o: json.dumps(o, ensure_ascii=False, separators=(", ", ": "))
    works = {k: [m["title"], m["author"], m["year"], m["series"], m["url"], m["licence"]] for k, m in meta.items()}
    series = [["tp-" + c, SERIES[c], [k for k in keys if meta[k]["series"] == c]] for c in SERIES if any(meta[k]["series"] == c for k in keys)]
    opens = {k: m["open"] for k, m in meta.items() if m["open"]}
    block = (BEGIN + " (Jordan, 2026-12-08: \"user end agreements and privacy policies ... from the most popular companies if that's legal\") ----------\n"
      "  // Only policies whose owners publish them under an open licence (Jordan chose \"Open ones bundled\"): GitHub (CC0 1.0), 37signals (CC BY 4.0),\n"
      "  // Automattic (CC BY-SA 4.0), Mozilla (CC BY-SA 3.0 by its LICENSE.md) and the Matrix.org Foundation (CC BY-SA 4.0); none of Google's, Apple's, Meta's.\n"
      "  // Each text ends with its credit (source, commit, licence, \"not Readfeed's own policy\"), and the reader's ↗ opens the source at that commit.\n"
      "  // Built by tools/library-sort/policies.py (the shelf step writes this block). WORKS: key → [title, author, year, series, source url, licence].\n"
      "  var POLICIES = { ON: true, KIND: \"policy\", NAME: \"Terms & privacy\", GENRE: \"policy\", ARCH: \"pediment\",\n"
      "    GLOW: { gh: \"#3a7bff\", \"37s\": \"#9ccc3c\", am: \"#22c3a6\", mz: \"#ff7a45\", mtx: \"#8e7cc3\", \"\": \"#c9a227\" },\n"
      "    SERIES: " + J(series) + ",\n"
      "    WORKS: " + J(works) + ",\n"
      "    OPEN: " + J(opens) + " };\n"
      "  (function () { if (!POLICIES.ON) return; try {   // Readfeed 227: the policies shelf\n"
      "    const keys = Object.keys(POLICIES.WORKS); keys.forEach(k => { const w = POLICIES.WORKS[k]; if (!SCROLIO.works[k]) SCROLIO.works[k] = [k, w[0], w[1]];\n"
      "      if (!BOOKSHELF.EXTRA[k]) BOOKSHELF.EXTRA[k] = { title: w[0], author: w[1], kind: POLICIES.KIND, year: w[2], glow: POLICIES.GLOW[w[3]] || POLICIES.GLOW[\"\"] };\n"
      "      if (POLICIES.OPEN[k] && !BOOKSHELF.OPEN[k]) BOOKSHELF.OPEN[k] = POLICIES.OPEN[k];\n"
      "      if (w[4] && !SCROLIO.deep[\"W:\" + k]) SCROLIO.deep[\"W:\" + k] = w[4]; });   // the reader's ↗ (srcPlaceUrl reads SCROLIO.deep first)\n"
      "    BOOKSHELF.KIND_NAMES = Object.assign(BOOKSHELF.KIND_NAMES || {}, { [POLICIES.KIND]: POLICIES.NAME }); BOOKSHELF.ARCH[POLICIES.KIND] = POLICIES.ARCH;\n"
      "    if (UNITS.GENRE.ORDER.indexOf(POLICIES.GENRE) < 0) UNITS.GENRE.ORDER.push(POLICIES.GENRE);\n"
      "    UNITS.GENRE.BOOKS[POLICIES.GENRE] = ((UNITS.GENRE.BOOKS[POLICIES.GENRE] || \"\") + \" \" + keys.join(\" \")).trim();\n"
      "    UNITS.GENRE.OF = {}; Object.keys(UNITS.GENRE.BOOKS).forEach(g => UNITS.GENRE.BOOKS[g].split(\" \").forEach(k => { if (k) UNITS.GENRE.OF[k] = g; }));\n"
      "    POLICIES.SERIES.forEach(s => { if (!UNITS.SHELVES.SERIES.some(x => x[0] === s[0])) UNITS.SHELVES.SERIES.push(s); }); bks.books = null;\n" + END)
    s = open(index, encoding="utf-8").read()
    if s.count(BEGIN) == 1:
        a = s.index(BEGIN); b = s.index(END, a) + len(END); s = s[:a] + block + s[b:]; how = "rewritten"
    elif s.count(BEGIN) == 0 and s.count(ANCHOR) == 1:
        a = s.index(ANCHOR) + len(ANCHOR); s = s[:a] + block + s[a:]; how = "added"
    else: raise SystemExit("index.html: the anchor is not there exactly once")
    open(index, "w", encoding="utf-8").write(s)
    print("POLICIES", how, "·", len(works), "works ·", len(series), "series")

if __name__ == "__main__":
    if sys.argv[1] == "shelf": shelf(*sys.argv[2:4])
    else: build(*sys.argv[1:5])
