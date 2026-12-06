# Readfeed 194: who speaks each sentence of each book, set by reading the book in order (not by rules about quotation marks).
#   python3 -I voice_read.py sheets <works> <books.json> <key> <dir> [size]    reading sheets for one book of the library
#   python3 -I voice_read.py pdnc-sheets <pdnc clone> <novel> <dir> [size]     reading sheets for one novel of the gold corpus
#   python3 -I voice_read.py gather <dir>                                      check the answers of a book's sheets, write <dir>/book.json
#   python3 -I voice_read.py pdnc-score <pdnc clone> <novel> <dir> [sheets]    score a novel's answers against the hand-marked speakers
#   python3 -I voice_read.py quotes <works> <reads dir> <places.json>          the feed's quotes, each read on its own page (voices.js), against the book's reading
#   python3 -I voice_read.py names <dir>                                       the names a book's readers used, and which the rules join
#   python3 -I voice_read.py stops <works> <dir>                               long speeches that stop before a long unspoken stretch: read each one
#   python3 -I voice_read.py seams <works> <dir>                               sheet seams where the telling voice changes: read each one
#   python3 -I voice_read.py turns <works> <dir>                               a run of one speaker that opens another speaker's turn: read each one
#   python3 -I voice_read.py tells <works> <dir>                               telling swallowed by a run of speech: read each one
#   python3 -I voice_read.py untell <dir> <sheet:sentence> ...                 take those sentences out of the speech runs
#   python3 -I voice_read.py shifts <works> <dir>                              a reply with no tag inside one speaker's run: read each one
#   python3 -I voice_read.py give <dir> <sheet:a[-b]> <who> [sort]             hand those sentences to the speaker who says them
#   python3 -I voice_read.py look <works> <dir> <sheet:sentence | @place> [n]  the sentences around a place with the voice each was read as
#   python3 -I voice_read.py check <works> <dir> <sheet>                       a reader's own check of one sheet's answer: its form, every fault the checks know, the cast file
#   python3 -I voice_read.py cast <dir>                                        write <dir>/cast.txt: the speakers the sheets read so far have named, for the next reader
#   python3 -I voice_read.py named-prep <rule layer> <dir>                     write <dir>/named.json: the sentences whose speaker the page itself names ("said X"), by the old rules
#   python3 -I voice_read.py named <works> <dir>                               where the reading and the page's own "said X" disagree: read each one
#   python3 -I voice_read.py faults <dir> [<dir> ...]                          the faults of the text the readers met (faults-NNN.txt), gathered
#   python3 -I voice_read.py control <pdnc clone> <novel> <dir> <tag> [size]   sheets of a gold novel under a plain tag, for a test sheet hidden in a tranche
#   python3 -I voice_read.py keep <reads dir> <out dir>                        every finished reading as <out dir>/<key>.json.gz
#   python3 -I voice_read.py layer <reads dir> <old layer> <new layer>         write works/library-speakers.units.gzt: read books from <reads dir>/<key>/, the rest as they were
# A sheet is a stretch of the book with a mark ⟨n⟩ before every sentence, the last pages before it for context, the headings it stands
# under and the names the book uses most. A reader answers in three parts (see VOICE-SHEETS.md): BASE, the voice that tells each stretch;
# SPEECH, every sentence that holds someone's spoken or quoted words, with the speaker; CAST, each speaker's sort.
# The marks follow the library's own sentence units, so an answer is a sentence number and nothing has to be found again in the text.
import gzip, json, re, sys, os, collections
SIZE = 150000; BEFORE = 6000; WRAP = 900; TOPNAMES = 45
SORTS = {"author", "narrator", "character", "person", "poem", "personified", "body", "book", "saying", "editor", "other"}
HOWS = {"", "told", "quoted"}
HEAD = re.compile(r"^[ \t]*((?:CHAPTER|Chapter|BOOK|Book|ACT|Act|SCENE|Scene|LETTER|Letter|PART|Part|CANTO|Canto|SECTION|Section|PSALM|Psalm|STAVE|ESSAY|LECTURE|Lecture|VOLUME|Volume|The (?:First|Second|Third|Fourth|Fifth)? ?(?:Book|Epistle|Gospel|Acts|Revelation|Song|Lamentations|Proverbs)|Ecclesiastes|THE [A-Z][A-Z ,'’:-]{3,70})\b[^\n]{0,90})$", re.M)
ABBR = {"Mr", "Mrs", "Ms", "Dr", "St", "Capt", "Col", "Prof", "M", "Mme", "Mlle", "Messrs", "Rev", "Hon", "Esq", "vs", "etc", "viz", "i.e", "e.g", "No", "Vol"}
STOPNAME = set("The And But He She It They We You His Her Their Our My Your This That These Those There Then When What Who Why How Where If Or Not No Yes Oh Ah Well Now So In On At To Of For With From By As Is Was Are Were Be Do Did Have Had Has Will Would Could Should May Might Must Shall Let Come Go One All Some Any Every Each Such Thus Here Upon After Before Chapter Book Part Mr Mrs Miss Dr Sir Lady Lord I A An".split())
def works_units(works, k):
    """the library's own sentence units of a book as (place, length) in the text as Python counts it, and which of them are headings.
    The units count as the app does, in UTF-16; a text with characters beyond the basic plane (the textbooks' mathematical letters)
    is counted back, or every sentence after the first such character would be cut a little late."""
    raw = gzip.open(os.path.join(works, k + ".units.gzt"), "rt", encoding="utf-8", errors="ignore").read().split("\n")[1:]; S = []; H = []; pos = 0
    t = works_text(works, k); wide = [i + j for j, i in enumerate(i for i, c in enumerate(t) if ord(c) > 0xFFFF)]
    import bisect
    cp = (lambda p: p - bisect.bisect_left(wide, p)) if wide else (lambda p: p)
    for ln in raw:
        f = ln.split("|")[0].split(",")
        if len(f) < 2: continue
        pos += int(f[0], 36); n = int(f[1], 36); S.append((cp(pos), cp(pos + n) - cp(pos)))
        if len(f) > 4 and f[4] == "h": H.append(len(S) - 1)      # the library's own headings
    return S, H
def works_text(works, k): return gzip.open(os.path.join(works, k + ".txt.gzt"), "rt", encoding="utf-8", errors="ignore").read()
def book_src(works, d):
    """the sentence units, the headings and the text of the book whose sheets lie in d: the library's own, or, for a book that is
    not in the library (a novel of the gold corpus), the text file its index names, cut as its sheets were cut"""
    ix = json.load(open(os.path.join(d, "index.json")))
    if ix.get("text"): t = open(ix["text"], encoding="utf-8").read(); return split_units(t), [], t
    S, H = works_units(works, ix["tag"]); return S, H, works_text(works, ix["tag"])
def unpack(s):
    """the sentence numbers of a packed list (see pack)"""
    out = []; prev = 0; D = "0123456789abcdefghijklmnopqrstuvwxyz"; n36 = lambda x: sum(D.index(c) * 36 ** i for i, c in enumerate(reversed(x)))
    for g in s.split(","):
        if not g: continue
        a, _, r = g.partition("~"); prev += n36(a); out.append(prev)
        for _ in range(n36(r) if r else 0): prev += 1; out.append(prev)
    return out
def split_units(t):
    """sentence units for a text that has none of its own (the gold corpus): paragraphs, cut after a stop that a capital follows"""
    S = []; at = 0; paras = []
    for m in re.finditer(r"\n[ \t]*\n", t):
        if m.start() > at: paras.append((at, m.start()))
        at = m.end()
    if at < len(t): paras.append((at, len(t)))
    for a, b in paras:
        s = a
        while s < b and t[s].isspace(): s += 1
        for m in re.finditer(r"[.!?]+[\"”’')\]_]*(\s+)(?=[\"“‘'(\[_]?[A-Z])", t[a:b]):
            cut = a + m.start(1); w = re.search(r"([A-Za-z.]+)\.[\"”’')\]_]*$", t[max(a, cut - 12):cut])
            if w and w.group(1) in ABBR: continue
            if cut > s: S.append((s, cut - s))
            s = a + m.end(1)
        e = b
        while e > s and t[e - 1].isspace(): e -= 1
        if e > s: S.append((s, e - s))
    return S
def tidy(s):
    s = s.replace("\r", ""); P = [re.sub(r"[ \t]*\n[ \t]*", " ", p).strip() for p in re.split(r"\n[ \t]*\n", s)]; out = []
    for p in P:
        if not p: continue
        p = re.sub(r"[ \t]+", " ", p)
        while len(p) > WRAP:
            i = p.rfind(" ", 0, WRAP)
            if i < WRAP // 2: i = WRAP
            out.append(p[:i]); p = p[i + 1:]
        out.append(p); out.append("")
    return "\n".join(out).rstrip()
def names_of(t):
    c = collections.Counter(m.group(1) for m in re.finditer(r"[a-z,;] ((?:(?:Mr|Mrs|Miss|Dr|Sir|Lady|Lord|Captain|Colonel|Aunt|Uncle|Father|Madame|Monsieur|Prince|Princess|Count|King|Queen)\.? )?[A-Z][a-z]{2,}(?: [A-Z][a-z]{2,})?)", t))
    return [(n, v) for n, v in c.most_common(TOPNAMES * 3) if n.split()[0] not in STOPNAME and v >= 4][:TOPNAMES]
def make_sheets(t, S, meta, out, size, tag, H=None):
    os.makedirs(out, exist_ok=True); cuts = [0]; start = S[0][0]
    for i, (a, l) in enumerate(S):                          # a sheet ends at a paragraph's end once it is long enough
        if a - start >= size and i > cuts[-1] and "\n\n" in t[S[i - 1][0] + S[i - 1][1]:a].replace("\r", "").replace(" ", ""): cuts.append(i); start = a
    if len(cuts) > 1 and S[-1][0] - S[cuts[-1]][0] < size // 4: cuts.pop()      # a short tail joins the sheet before it
    cuts.append(len(S)); names = names_of(t); index = []
    heads = {m.start(1): m.group(1) for m in HEAD.finditer(t)}                       # headings: by their words, by standing alone after a wide gap, and the library's own
    heads.update({m.start(1): m.group(1) for m in re.finditer(r"\n[ \t]*\n[ \t]*\n[ \t]*([^\n]{3,80})\n[ \t]*\n", t) if not re.search(r"[a-z,;]\s*$", m.group(1)) or len(m.group(1)) < 50})
    if H: heads.update({S[i][0]: t[S[i][0]:S[i][0] + S[i][1]] for i in H})
    heads = sorted((p, re.sub(r"[_\s]+", " ", h).strip()[:80]) for p, h in heads.items()); heads = [h for h in heads if len(h[1]) > 2 and not re.match(r"^[\d:. *]+", h[1])]
    for n in range(len(cuts) - 1):
        i0, i1 = cuts[n], cuts[n + 1]; a0 = S[i0][0]; body = []; at = a0
        for j in range(i0, i1): a, l = S[j]; body.append(t[at:a]); body.append("⟨%d⟩" % (j - i0 + 1)); body.append(t[a:a + l]); at = a + l
        hs = [h for p, h in heads if p < a0][-3:]; before = t[max(0, a0 - BEFORE):a0]
        if a0 > BEFORE: before = before[before.find(" ") + 1:]
        L = ["BOOK: " + meta["title"] + " · by: " + (meta.get("author") or "unknown") + " · kind: " + (meta.get("genre") or "unknown"),
             "SHEET %d of %d · sentences 1 to %d" % (n + 1, len(cuts) - 1, i1 - i0),
             "HEADINGS ABOVE THIS SHEET: " + (" › ".join(hs) if hs else "(none: the sheet opens the book)"),
             "NAMES THE BOOK USES MOST (counted by rule, for spelling only): " + ", ".join("%s %d" % x for x in names), "",
             "=== BEFORE THIS SHEET (context only, do not answer for it) ===", tidy(before) if before.strip() else "(nothing: the book begins here)", "",
             "=== THE SHEET ===", tidy("".join(body)), "", "=== END OF THE SHEET ==="]
        f = os.path.join(out, "sheet-%03d.txt" % (n + 1)); open(f, "w", encoding="utf-8").write("\n".join(L) + "\n"); index.append({"sheet": n + 1, "first": i0, "n": i1 - i0, "chars": S[i1 - 1][0] + S[i1 - 1][1] - a0})
    json.dump({"tag": tag, "meta": meta, "units": len(S), "sheets": index}, open(os.path.join(out, "index.json"), "w"))
    return index
def parse_answer(path, n):
    """one sheet's answer: ({base: [(a, b, name, sort)], runs: [(a, b, name)], cast: {name: (sort, how)}}, faults)"""
    part = None; base = []; runs = []; cast = {}; faults = []; notes = {}
    for ln in open(path, encoding="utf-8").read().split("\n"):
        s = ln.strip()
        if not s or s.startswith("#"): continue
        if s.upper() in ("BASE", "SPEECH", "CAST"): part = s.upper(); continue
        f = [x.strip() for x in s.split("|")]
        if part == "CAST":
            if len(f) < 2 or f[1] not in SORTS or (len(f) > 2 and f[2] not in HOWS): faults.append("cast line: " + s[:80]); continue
            cast[f[0]] = (f[1], f[2] if len(f) > 2 else "")
            if len(f) > 3 and f[3]: notes[f[0]] = f[3][:90]
            continue
        m = re.match(r"^(\d+)(?:\s*-\s*(\d+))?$", f[0])
        if not m or len(f) < 2 or not f[1]: faults.append((part or "?") + " line: " + s[:80]); continue
        a = int(m.group(1)); b = int(m.group(2) or a)
        if not (1 <= a <= b <= n): faults.append("out of range: " + s[:80]); continue
        if part == "BASE":
            if len(f) < 3 or f[2] not in SORTS: faults.append("base line: " + s[:80]); continue
            base.append((a, b, f[1], f[2]))
        elif part == "SPEECH": runs.append((a, b, f[1], len(f) > 2 and f[2] == "?"))
        else: faults.append("line before any part: " + s[:80])
    base.sort(); runs.sort(); covered = 0
    for a, b, _, _ in base:
        if a != covered + 1: faults.append("base does not run on at %d" % a)
        covered = b
    if covered != n: faults.append("base ends at %d of %d" % (covered, n))
    last = 0
    for a, b, nm, _ in runs:
        if a <= last: faults.append("speech overlaps at %d" % a)
        last = b
        if nm not in cast: faults.append("no cast line for: " + nm)
    return {"base": base, "runs": runs, "cast": cast, "notes": notes}, sorted(set(faults))
def gather(d, only=None):
    ix = json.load(open(os.path.join(d, "index.json"))); base = []; runs = []; cast = collections.defaultdict(collections.Counter); done = []; bad = {}; notes = {}
    for sh in ix["sheets"]:
        if only and sh["sheet"] not in only: continue
        p = os.path.join(d, "ans-%03d.txt" % sh["sheet"])
        if not os.path.exists(p): continue
        r, faults = parse_answer(p, sh["n"])
        if faults: bad[sh["sheet"]] = faults
        o = sh["first"] - 1; done.append(sh["sheet"])
        base += [(a + o, b + o, nm, so) for a, b, nm, so in r["base"]]; runs += [(a + o, b + o, nm, q) for a, b, nm, q in r["runs"]]
        for a, b, nm, _ in r["runs"]:
            if nm in r["cast"]: cast[nm][r["cast"][nm]] += b - a + 1
        for nm, x in r["notes"].items(): notes.setdefault(nm, x)
    return {"key": ix["tag"], "meta": ix["meta"], "units": ix["units"], "sheets": done, "of": len(ix["sheets"]), "base": base, "runs": runs,
            "cast": {nm: list(c.most_common(1)[0][0]) for nm, c in cast.items()}, "notes": notes}, bad
def norm(n): return re.sub(r"\s+", " ", re.sub(r"[.’']", "", str(n))).strip().lower()
def pdnc_score(pd, nov, d, only=None, quiet=False, works=None):
    import csv, ast, bisect
    csv.field_size_limit(10 ** 9); dd = os.path.join(pd, "data", nov); t = open(os.path.join(dd, "novel_text.txt"), encoding="utf-8").read(); S = split_units(t)
    remap = None; lost = 0
    if works:
        # the library's own copy of a novel of the gold corpus: another edition, so each quotation is found again in the library's
        # text by its letters with the letters around it (the marks and the spacing differ between editions, the words seldom)
        S, _, lt = book_src(works, d)
        def squeeze(x):
            pos = [i for i, c in enumerate(x) if c.isalnum()]; return "".join(x[i].lower() for i in pos), pos
        gs, gp = squeeze(t); ls, lp = squeeze(lt); gstart = {q: i for i, q in enumerate(gp)}
        def remap(a, b):
            i = bisect.bisect_left(gp, a); j = bisect.bisect_left(gp, b)
            if j <= i: return None
            for c in (40, 20, 8):
                x = gs[max(0, i - c):j + c]; k = ls.find(x)
                if k >= 0 and ls.find(x, k + 1) < 0:
                    k += i - max(0, i - c); return lp[k], lp[min(len(lp) - 1, k + j - i - 1)] + 1
            if j - i >= 30:
                k = ls.find(gs[i:j])
                if k >= 0 and ls.find(gs[i:j], k + 1) < 0: return lp[k], lp[k + j - i - 1] + 1
            return None
    book, bad = gather(d, only); ix = json.load(open(os.path.join(d, "index.json"))); read = set()
    for sh in ix["sheets"]:
        if sh["sheet"] in book["sheets"]: read.update(range(sh["first"], sh["first"] + sh["n"]))
    who = {}
    # a character who tells a tale of their own for pages (Griffin to Kemp, Jonathan Small to Holmes) is read as a telling voice
    # there: the corpus marks the same pages as that character's quotation, so the telling voice answers where no speech is read
    tl = collections.Counter()
    for a, b, nm, _ in book["base"]: tl[nm] += b - a + 1
    main = tl.most_common(1)[0][0] if tl else None
    for a, b, nm, _ in book["base"]:
        if nm != main:
            for i in range(a, b + 1): who[i] = nm
    for a, b, nm, _ in book["runs"]:
        for i in range(a, b + 1): who[i] = nm
    cid = collections.defaultdict(set); full = []
    for r in csv.DictReader(open(os.path.join(dd, "character_info.csv"), encoding="utf-8")):
        al = r["Aliases"]
        try: al = ast.literal_eval(al)
        except Exception: al = [al]
        names = {norm(r["Main Name"])} | {norm(a) for a in al}
        for a in names: cid[a].add(r["Character ID"])
        full.append((r["Character ID"], names))
    extra = collections.defaultdict(set)
    for c, names in full:
        for a in names:
            w = [x for x in a.split() if x not in ("mr", "mrs", "miss", "ms", "dr", "lady", "sir", "lord", "colonel", "captain", "the", "m", "madame", "monsieur", "mademoiselle", "mlle")]
            if len(w) >= 2: extra[w[0]].add(c); extra[w[-1]].add(c)
    for a, cs in extra.items():
        if len(cs) == 1 and a not in cid: cid[a] = set(cs)
    TITLES = ("mr", "mrs", "miss", "ms", "dr", "lady", "sir", "lord", "colonel", "captain", "the", "m", "madame", "monsieur", "mademoiselle", "mlle")
    def resolve(name):                                      # a fuller name than the corpus lists ("Elizabeth Bennet" for its "Elizabeth"): by its first name, else its surname
        k = norm(name)
        if k in cid: return cid[k]
        w = [x for x in k.split() if x not in TITLES]
        if len(w) >= 2 and k.split()[0] not in TITLES: return cid.get(w[0]) or cid.get(w[-1]) or set()
        return cid.get(w[-1], set()) if w else set()
    starts = [a for a, l in S]; n = hit = right = 0; wrong = collections.Counter(); missed = []
    # a right name the corpus files otherwise ("Tom Gradgrind" is the son in the book, an alias of the father in the corpus; the genial
    # passenger is named Mr Brink): PDNC_ALIASES names a file {novel: {name as read: name of the corpus}}, settled by hand
    alias = json.load(open(os.environ["PDNC_ALIASES"])).get(nov, {}) if os.environ.get("PDNC_ALIASES") else {}
    for r in csv.DictReader(open(os.path.join(dd, "quotation_info.csv"), encoding="utf-8")):
        spans = ast.literal_eval(r["quoteByteSpans"]); got = collections.Counter(); inside = False
        if remap:
            spans = [x for x in (remap(a, b) for a, b in spans) if x]
            if not spans: lost += 1; continue
        for a, b in spans:
            i = max(0, bisect.bisect_right(starts, a) - 1)
            while i < len(S) and S[i][0] < b:
                ov = min(b, S[i][0] + S[i][1]) - max(a, S[i][0])
                if ov > 0 and i in read: inside = True
                if ov > 0 and i in who: got[who[i]] += ov
                i += 1
        if not inside or norm(r["speaker"]).strip("_") == "unknowable": continue      # the corpus itself could not say who speaks
        n += 1
        if not got:
            missed.append(r["quoteText"][:60].replace("\n", " "))
            if os.environ.get("EV") == "2":
                u = max(0, bisect.bisect_right(starts, spans[0][0]) - 1); sh = next(z for z in ix["sheets"] if z["first"] <= u < z["first"] + z["n"])
                print("%d:%d · left with the telling · the corpus says %s · %s" % (sh["sheet"], u - sh["first"] + 1, r["speaker"], r["quoteText"][:110].replace("\n", " ")))
            continue
        pred = alias.get(got.most_common(1)[0][0], got.most_common(1)[0][0]); hit += 1; gold = cid.get(norm(r["speaker"]), {"?" + r["speaker"]})
        ok = any(resolve(x) & gold for x in (pred if isinstance(pred, list) else [pred])); pred = pred if isinstance(pred, str) else got.most_common(1)[0][0]   # one name as read may be two of the corpus ("the waiter": its "A Waiter" and its "The Waiter")
        if ok: right += 1
        else:
            wrong[(pred, r["speaker"])] += 1
            if os.environ.get("EV") == "2":
                u = max(0, bisect.bisect_right(starts, spans[0][0]) - 1); sh = next(z for z in ix["sheets"] if z["first"] <= u < z["first"] + z["n"])
                print("%d:%d · read as %s · the corpus says %s · %s" % (sh["sheet"], u - sh["first"] + 1, pred, r["speaker"], r["quoteText"][:110].replace("\n", " ")))
    if not quiet:
        print(f"{nov:28s} sheets {book['sheets']}  quotations {n:5d}  given a speaker {hit / max(1, n):6.1%}  of those right {right / max(1, hit):6.1%}  right of all {right / max(1, n):6.1%}")
        if bad: print("  faults:", bad)
        if lost: print("  quotations not found again in this edition:", lost)
        if os.environ.get("EV"): print("  wrong:", wrong.most_common(14)); print("  missed:", missed[:8])
    return n, hit, right, wrong
TITLE = r"(?:Mr|Mrs|Miss|Ms|Dr|Lady|Sir|Lord|Captain|Capt|Colonel|Col|General|Major|Aunt|Uncle|Madame|Mme|Monsieur|M|Mademoiselle|Mlle|Father|Mother|Sister|Brother|Professor|Prof|Inspector|Count|Countess|Baron|Prince|Princess|King|Queen|Saint|St|Rev|Don|Donna|Old|Young|Little)"
MALE = {"Mr", "Sir", "Lord", "Captain", "Capt", "Colonel", "Col", "General", "Major", "Uncle", "Monsieur", "M", "Father", "Brother", "Count", "Baron", "Prince", "King", "Don"}
FEMALE = {"Mrs", "Miss", "Ms", "Lady", "Aunt", "Madame", "Mme", "Mademoiselle", "Mlle", "Mother", "Sister", "Countess", "Princess", "Queen", "Donna"}
PARTICLE = {"de", "du", "la", "le", "von", "van", "der", "da", "di"}
HERS = {"Mrs", "Miss", "Ms", "Lady", "Madame", "Mme", "Mademoiselle", "Mlle", "Aunt", "Mother", "Sister", "Countess", "Princess", "Queen"}
def join_names(cnt, by_hand=None, spelling_only=False, apart=()):
    """one person, one name across the sheets of a book: {name as read: name kept}. The rules join little, since families share names
    ("Mr. Peggotty", "Ham Peggotty" and "Peggotty" are three people): the same name written two ways, a lone first name into the one fuller
    name that begins with it ("Agnes" into "Agnes Wickfield"), and a lone surname into the one fuller name that ends with it when nobody
    else bears it. The rest is settled by a reader who knows the book, in <dir>/names.json {name as read: name kept}; by_hand wins.
    `apart` holds the names the readers wrote a "who they are" for. A reader who has the cast before them uses a name as it stands
    there, so two such names are two people ("Mary", Tom's cousin, and "Mary Austin", a schoolgirl): the rule joins neither into the other."""
    names = sorted(cnt, key=lambda n: (-cnt[n], n)); par = {n: n for n in names}
    def find(n):
        while par[n] != n: par[n] = par[par[n]]; n = par[n]
        return n
    def parts(n):
        m = re.match(r"^(" + TITLE + r")\.?\s+(.*)$", n); t, b = (m.group(1), m.group(2)) if m else (None, n); return t, tuple(norm(b).split())
    P = {n: parts(n) for n in names}; proper = [n for n in names if n[:1].isupper() and " and " not in n]
    for n in proper:
        for m in proper:
            if m != n and norm(m) == norm(n): par[find(m)] = find(n)
    # a name with a small word in it is a description ("Mary the mother of Jesus", "Jonathan the son of Abiathar"), not a first name and
    # a family name: nothing is joined into it, or "Jesus" would become his mother. A book of many books (scripture) joins spellings only.
    proper = [] if spelling_only else [n for n in proper if all(w[:1].isupper() or w in PARTICLE for w in n.split())]
    for n in proper:
        t, w = P[n]
        if t or len(w) != 1: continue
        first = {find(m) for m in proper if find(m) != find(n) and not P[m][0] and len(P[m][1]) >= 2 and P[m][1][0] == w[0]}
        # a surname alone is not the woman of that name ("Watson" is not "Mrs. Watson", "Toller" the groom is not "Mrs. Toller")
        last = {find(m) for m in proper if find(m) != find(n) and len(P[m][1]) >= 1 and P[m][1][-1] == w[0] and (P[m][0] or len(P[m][1]) >= 2) and P[m][0] not in HERS}
        # a short name used fifty times as often as the one fuller name is somebody else ("Jim", 388 times, is not "Jim Turner", 4 times,
        # of the wreck); a smaller gap is one person ("Kurtz" 39 and "Mr. Kurtz" 2, "Eliza" 26 and "Eliza Reed" 1)
        tot = collections.Counter()
        for m in names: tot[find(m)] += cnt[m]
        rare = lambda g: tot[g] * 50 < tot[find(n)]
        told = lambda g: n in apart and any(m in apart for m in names if find(m) == g)
        if len(first) == 1 and not last and not rare(min(first)) and not told(min(first)): par[find(n)] = find(first.pop())
        elif len(last) == 1 and not first and not rare(min(last)) and not told(min(last)): par[find(n)] = find(last.pop())
    for n in proper:                                        # "Lady Catherine" into the one longer name that begins with it
        longer = {find(m) for m in proper if find(m) != find(n) and norm(m).startswith(norm(n) + " ")}
        if len(norm(n).split()) >= 2 and len(longer) == 1: par[find(n)] = find(longer.pop())
    groups = collections.defaultdict(list)
    for n in names: groups[find(n)].append(n)
    out = {}
    for g, ms in groups.items():
        keep = max(ms, key=lambda n: (len(P[n][1]) + (1 if P[n][0] else 0) >= 2, cnt[n], len(n)))
        for m in ms: out[m] = keep
    for a, b in (by_hand or {}).items():
        for m in list(out):
            if out[m] == a or m == a: out[m] = b
    return out
def b36(n):
    d = "0123456789abcdefghijklmnopqrstuvwxyz"; o = ""
    while True:
        n, r = divmod(n, 36); o = d[r] + o
        if not n: return o
def pack(ix):
    """rising sentence numbers as gaps in base 36; a run of sentences one after another is its first gap, "~", and how many follow"""
    out = []; prev = 0; i = 0; ix = sorted(set(ix))
    while i < len(ix):
        j = i
        while j + 1 < len(ix) and ix[j + 1] == ix[j] + 1: j += 1
        out.append(b36(ix[i] - prev) + ("~" + b36(j - i) if j > i else "")); prev = ix[j]; i = j + 1
    return ",".join(out)
def load_read(p):
    """a finished reading: a sheets folder (index.json, answers, names.json) or a kept file <key>.json.gz -> (book, faults)"""
    if p.endswith(".json.gz"): return json.load(gzip.open(p, "rt", encoding="utf-8")), None
    if not os.path.exists(os.path.join(p, "index.json")): return None, None
    book, bad = gather(p)
    if bad or len(book["sheets"]) < book["of"]: return None, bad or "sheets read %d of %d" % (len(book["sheets"]), book["of"])
    book["names"] = json.load(open(os.path.join(p, "names.json"))) if os.path.exists(os.path.join(p, "names.json")) else {}
    return book, None
def book_lines(book):
    """the layer's lines for one read book: every speaker, then every base voice. names.json may keep a name as "=X": it is X, and where
    X is the voice that tells that very sentence the sentence is no speech at all ("SAY:" in the Koran, read as Muhammad's by some)."""
    hand = dict(book.get("names") or {}); fold = {n for n, k in hand.items() if k.startswith("=")}; hand = {n: k.lstrip("=") for n, k in hand.items()}
    cnt = collections.Counter(); tells = {}
    for a, b, nm, so in book["base"]:
        for i in range(a, b + 1): tells[i] = hand.get(nm, nm)
    for a, b, nm, q in book["runs"]: cnt[nm] += b - a + 1
    keep = join_names(cnt, hand, book["meta"].get("genre") == "scripture", set(book.get("notes") or ())); who = collections.defaultdict(list); sure = collections.defaultdict(list); sort = collections.defaultdict(collections.Counter); said = set()
    for a, b, nm, q in book["runs"]:
        k = keep[nm]; ix = [i for i in range(a, b + 1) if not (nm in fold and tells.get(i) == k)]; who[k] += ix; said.update(ix)
        if not q: sure[k] += ix
        if nm in book["cast"]: sort[k][tuple(book["cast"][nm])] += len(ix)
    L = []
    for k in sorted(who, key=lambda k: -len(who[k])):
        if not who[k]: continue
        so, how = sort[k].most_common(1)[0][0] if sort[k] else ("character", ""); L.append("\t".join([book["key"], k, pack(who[k]), pack(sure[k]), so, how]))
    base = collections.defaultdict(list)
    for a, b, nm, so in book["base"]: base[(hand.get(nm, nm), so)] += [i for i in range(a, b + 1) if i not in said]
    for (nm, so), ix in sorted(base.items(), key=lambda x: -len(x[1])):
        if ix: L.append("\t".join([book["key"], nm, pack(ix), pack(ix), so, "base"]))
    return L
FAULT_KINDS = {"cut": "a mark ⟨n⟩ cuts one sentence in two", "joined": "two or more sentences under one mark", "heading": "a heading broken, split, or run into the text",
               "garbled": "a misprint or a scanning error", "missing": "text is missing: a jump, a passage cut off", "twice": "the same passage stands twice",
               "furniture": "not the book's text: a page number, a running head, a picture's caption, a transcriber's note",
               "foreign": "a translator's or editor's pages or notes inside the author's text", "label": "a play's speaker label that is wrong or missing", "other": "anything else"}
def parse_faults(path, n):
    """a reader's faults of the text for one sheet: ([(a, b, kind, note)], lines that are not in form)"""
    out = []; bad = []
    for ln in open(path, encoding="utf-8").read().split("\n"):
        x = ln.strip()
        if not x or x.startswith("#"): continue
        f = [y.strip() for y in x.split("|")]; m = re.match(r"^(\d+)(?:\s*-\s*(\d+))?$", f[0])
        if not m or len(f) < 3 or f[1] not in FAULT_KINDS or not f[2]: bad.append(x[:90]); continue
        a = int(m.group(1)); b = int(m.group(2) or a)
        if not (1 <= a <= b <= n): bad.append("out of range: " + x[:80]); continue
        out.append((a, b, f[1], " | ".join(f[2:])[:300]))
    return out, bad
def write_cast(d):
    """<d>/cast.txt: every speaker and every telling voice the sheets read so far have named, most heard first, with the few words
    a reader wrote on who they are. The next reader of the book uses these names, so one person keeps one name through the book."""
    ix = json.load(open(os.path.join(d, "index.json"))); cnt = collections.Counter(); sort = {}; note = {}; base = collections.Counter(); done = []
    for sh in ix["sheets"]:
        p = os.path.join(d, "ans-%03d.txt" % sh["sheet"])
        if not os.path.exists(p): continue
        r, faults = parse_answer(p, sh["n"])
        if faults: continue
        done.append(sh["sheet"])
        for a, b, nm, q in r["runs"]: cnt[nm] += b - a + 1; sort.setdefault(nm, r["cast"].get(nm, ("character", "")))
        for nm, x in r["notes"].items(): note.setdefault(nm, x)
        for a, b, nm, so in r["base"]: base[nm + " | " + so] += b - a + 1
    if not done: return 0
    L = ["CAST SO FAR: " + ix["meta"]["title"] + " · from sheet" + ("s " if len(done) > 1 else " ") + ", ".join(str(x) for x in done) + " of " + str(len(ix["sheets"])),
         "THE VOICES THAT TELL (name | sort · sentences): " + " ; ".join("%s · %d" % kv for kv in base.most_common(12)),
         "THE SPEAKERS (name | sort | who they are · sentences so far):"]
    for nm, v in cnt.most_common(160): L.append("%s | %s | %s · %d" % (nm, sort[nm][0], note.get(nm, ""), v))
    open(os.path.join(d, "cast.txt"), "w", encoding="utf-8").write("\n".join(L) + "\n"); return len(cnt)
NOTNAME = {"mr", "mrs", "miss", "ms", "dr", "the", "sir", "lady", "lord", "a", "an", "old", "young", "little", "king", "queen", "st", "saint", "captain", "father", "mother", "aunt", "uncle",
           "of", "and", "madame", "monsieur", "mademoiselle", "m", "mme", "mlle", "colonel", "major", "general", "prince", "princess", "count", "countess", "don", "master", "brother", "sister", "professor", "inspector"}
def name_words(n): return {w for w in norm(n).replace("-", " ").split() if w not in NOTNAME}
def named_diffs(d, book, S, t):
    """where the reading and the page's own tag disagree: [(sentence, read as or None, the page names)]. The page's tags come from
    named.json, written by named-prep from the old rule layer (the sentences where "said X" or a play's label names the speaker; the
    rules were right there 94 times in 100). Names are one when they share a word that is not a title ("Emma", "Emma Bovary")."""
    p = os.path.join(d, "named.json")
    if not os.path.exists(p): return []
    named = {int(k): v for k, v in json.load(open(p)).items()}; who = {}; read = set(); out = []
    hand = {n: x.lstrip("=") for n, x in json.load(open(os.path.join(d, "names.json"))).items()} if os.path.exists(os.path.join(d, "names.json")) else {}
    ix = json.load(open(os.path.join(d, "index.json")))["sheets"]
    for sh in ix:
        if sh["sheet"] in book["sheets"]: read.update(range(sh["first"], sh["first"] + sh["n"]))
    for a, b, nm, q in book["runs"]:
        for i in range(a, b + 1): who[i] = nm
    tells = {}
    for a, b, nm, so in book["base"]:
        for i in range(a, b + 1): tells[i] = nm
    for i, y in sorted(named.items()):
        if i not in read or not y[:1].isupper(): continue
        x = who.get(i); yw = name_words(y)
        if x is None:
            if yw & name_words(tells.get(i, "")): continue                       # the teller's own "said I"
            out.append((i, None, y)); continue
        xs = name_words(x) | name_words(hand.get(x, x))
        if not (xs & yw) and yw: out.append((i, x, y))
    return out
if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "sheets":
        works, books, k, out = sys.argv[2:6]; size = int(sys.argv[6]) if len(sys.argv) > 6 else SIZE
        meta = next(b for b in json.load(open(books)) if b["id"] == k); S, H = works_units(works, k); ix = make_sheets(works_text(works, k), S, meta, out, size, k, H)
        print(k, meta["title"], len(ix), "sheets", [s["n"] for s in ix][:12])
    elif cmd == "pdnc-sheets":
        pd, nov, out = sys.argv[2:5]; size = int(sys.argv[5]) if len(sys.argv) > 5 else SIZE; import csv
        t = open(os.path.join(pd, "data", nov, "novel_text.txt"), encoding="utf-8").read()
        row = next((r for r in csv.DictReader(open(os.path.join(pd, "PDNC-Novel-Index.csv"), encoding="utf-8")) if nov in r.values()), {})
        au = next((r for r in csv.DictReader(open(os.path.join(pd, "PDNC-Author-Index.csv"), encoding="utf-8")) if r.get("Author Code") == row.get("Author Code")), {})
        meta = {"title": row.get("Novel Title") or re.sub(r"(?<=[a-z])(?=[A-Z])", " ", nov), "author": ((au.get("Given Name(s)") or "").strip() + " " + (au.get("Surname(s)") or "").strip()).strip(), "genre": "novel"}
        ix = make_sheets(t, split_units(t), meta, out, size, nov); print(nov, meta, len(ix), "sheets", [s["n"] for s in ix][:12])
        j = json.load(open(os.path.join(out, "index.json"))); j["text"] = os.path.abspath(os.path.join(pd, "data", nov, "novel_text.txt")); json.dump(j, open(os.path.join(out, "index.json"), "w"))
    elif cmd == "control":
        # a test sheet hidden in a tranche: a novel of the gold corpus cut into sheets under a plain tag, its text kept apart, so that
        # a reader meets it as one more book. Scored afterwards with pdnc-score; the tag-to-novel list is kept by the one who runs the round.
        pd, nov, out, tag = sys.argv[2:6]; size = int(sys.argv[6]) if len(sys.argv) > 6 else SIZE; import csv
        t = open(os.path.join(pd, "data", nov, "novel_text.txt"), encoding="utf-8").read()
        row = next((r for r in csv.DictReader(open(os.path.join(pd, "PDNC-Novel-Index.csv"), encoding="utf-8")) if nov in r.values()), {})
        au = next((r for r in csv.DictReader(open(os.path.join(pd, "PDNC-Author-Index.csv"), encoding="utf-8")) if r.get("Author Code") == row.get("Author Code")), {})
        meta = {"title": row.get("Novel Title") or re.sub(r"(?<=[a-z])(?=[A-Z])", " ", nov), "author": ((au.get("Given Name(s)") or "").strip() + " " + (au.get("Surname(s)") or "").strip()).strip(), "genre": "novel"}
        ix = make_sheets(t, split_units(t), meta, out, size, tag); keep = os.path.join(os.path.dirname(os.path.abspath(out)), ".texts"); os.makedirs(keep, exist_ok=True)
        open(os.path.join(keep, tag + ".txt"), "w", encoding="utf-8").write(t)
        j = json.load(open(os.path.join(out, "index.json"))); j["text"] = os.path.join(keep, tag + ".txt"); json.dump(j, open(os.path.join(out, "index.json"), "w")); print(tag, meta["title"], len(ix), "sheets")
    elif cmd == "gather":
        book, bad = gather(sys.argv[2]); json.dump(book, open(os.path.join(sys.argv[2], "book.json"), "w"), ensure_ascii=False)
        said = sum(r[1] - r[0] + 1 for r in book["runs"]); print(book["key"], "sheets read", len(book["sheets"]), "of", book["of"], "· sentences with speech", said, "· speakers", len(book["cast"]), "· faults", bad or "none")
    elif cmd == "pdnc-score":
        only = set(int(x) for x in sys.argv[5].split(",")) if len(sys.argv) > 5 else None; pdnc_score(sys.argv[2], sys.argv[3], sys.argv[4], only, works=os.environ.get("WORKS"))
    elif cmd == "names":
        book, bad = gather(sys.argv[2]); cnt = collections.Counter()
        for a, b, nm, q in book["runs"]: cnt[nm] += b - a + 1
        keep = join_names(cnt, None, book["meta"].get("genre") == "scripture", set(book.get("notes") or ())); groups = collections.defaultdict(list)
        for n, k in keep.items(): groups[k].append(n)
        for k in sorted(groups, key=lambda k: -sum(cnt[n] for n in groups[k])): print("%5d  %s%s" % (sum(cnt[n] for n in groups[k]), k, ("   <- " + ", ".join("%s %d" % (n, cnt[n]) for n in groups[k] if n != k)) if len(groups[k]) > 1 else ""))
    elif cmd == "layer":
        reads, old, new = sys.argv[2:5]; O = gzip.open(old, "rt", encoding="utf-8").read().split("\n"); read = {}; faults = {}
        for k in sorted(os.listdir(reads)):
            book, bad = load_read(os.path.join(reads, k))
            if bad: faults[k] = bad
            if book: read[book["key"]] = book_lines(book)
        rest = [ln for ln in O[1:] if ln and ln.split("\t")[0] not in read]; head = json.loads(O[0])
        kept = {ln.split("\t")[0] for ln in rest}
        head.update({"v": 3, "read": sorted(set(read) | (set(head.get("read", [])) & kept)), "runs": "a gap may carry ~n: that sentence and the n after it",
                     "cols": "book, name, sentences, the sure ones, sort of voice, how (told, quoted, or base: the voice that tells)",
                     "sure": "read books: the reader had no doubt; other books: the text names the speaker there"})
        with gzip.open(new, "wt", encoding="utf-8", compresslevel=9) as f: f.write(json.dumps(head) + "\n" + "\n".join(l for k in sorted(read) for l in read[k]) + "\n" + "\n".join(rest) + "\n")
        print(len(head["read"]), "read books in the layer ·", len(read), "books read ·", sum(len(v) for v in read.values()), "voice lines ·", len(rest), "lines kept from the rules · not ready:", faults or "none")
    elif cmd == "keep":
        # every finished reading of <reads dir> as one file <out dir>/<key>.json.gz, the hand-settled names with it; `layer` reads these too
        reads, out = sys.argv[2:4]; n = 0
        for k in sorted(os.listdir(reads)):
            book, bad = load_read(os.path.join(reads, k))
            if bad: print("not ready:", k, str(bad)[:200])
            if book:
                book.pop("of", None); n += 1
                # a reading is rewritten only when it changed, and with no time stamp, so an unchanged book leaves git clean
                fn = os.path.join(out, book["key"] + ".json.gz"); data = json.dumps(book, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
                old = gzip.open(fn).read() if os.path.exists(fn) else None
                if old != data: open(fn, "wb").write(gzip.compress(data, 9, mtime=0))
        print(n, "readings kept in", out)
    elif cmd == "stops":
        # the one fault the readers were caught in: a long speech cut short (the Sermon on the Mount stopped a chapter early). Every long
        # speech that is followed by a long stretch with no speech is listed with the two sentences after it, for a person to read.
        works, d = sys.argv[2:4]; book, bad = gather(d); S, H, t = book_src(works, d); who = {}
        ix = json.load(open(os.path.join(d, "index.json")))["sheets"]; show = lambda u: re.sub(r"\s+", " ", t[S[u][0]:S[u][0] + S[u][1]])[:110] if u < len(S) else ""
        for a, b, nm, q in book["runs"]:
            for i in range(a, b + 1): who[i] = nm
        i = 0; n = len(S); found = 0
        while i < n:
            if i not in who: i += 1; continue
            j = i
            while j + 1 < n and who.get(j + 1) == who[i]: j += 1
            g = j + 1
            while g < n and g not in who: g += 1
            if j - i + 1 >= 12 and g - j - 1 >= 5:
                sh = next(s for s in ix if s["first"] <= j < s["first"] + s["n"]); found += 1
                print("sheet %d sentence %d · %s · %d sentences, then %d unspoken · %s || %s" % (sh["sheet"], j - sh["first"] + 2, who[i], j - i + 1, g - j - 1, show(j + 1), show(j + 2)))
            i = j + 1
        print(book["key"], found, "places to read")
    elif cmd == "seams":
        # the second fault of the reading: two readers of one book name the telling voice differently (The Gospel of Buddha: "the narrator"
        # on one sheet, the compiler on the next). Every sheet seam where the base voice changes is listed with the sentence after the seam,
        # and the book's base voices with their sentence counts, for a person to settle in the answers or in names.json.
        works, d = sys.argv[2:4]; book, bad = gather(d); S, H, t = book_src(works, d)
        ix = json.load(open(os.path.join(d, "index.json")))["sheets"]; show = lambda u: re.sub(r"\s+", " ", t[S[u][0]:S[u][0] + S[u][1]])[:90] if u < len(S) else ""
        at = {}; tot = collections.Counter()
        for a, b, nm, so in book["base"]:
            tot[nm + " | " + so] += b - a + 1
            for i in (a, b): at[i] = nm + " | " + so
        found = 0
        for sh in ix[1:]:
            f = sh["first"]; x, y = at.get(f - 1), at.get(f)
            if x and y and x != y: found += 1; print("sheet %d begins with %s · the sheet before ended with %s · %s" % (sh["sheet"], y, x, show(f - 1)))
        print(book["key"], found, "seams to read · base voices:", " · ".join("%s %d" % kv for kv in tot.most_common()))
    elif cmd == "turns":
        # the third fault of the reading: a run of one speaker carried over another speaker's turn (the Analects: twenty sayings of the
        # Master in one run, and "Tsz-kung put to him the question, ..." in the middle of it). Every sentence inside a run that opens by
        # naming another speaker of the book with a word of speaking is listed, for a person to read with `look`.
        works, d = sys.argv[2:4]; book, bad = gather(d); S, H, t = book_src(works, d)
        ix = json.load(open(os.path.join(d, "index.json")))["sheets"]; found = 0
        TITLE = {"mr", "mrs", "miss", "the", "sir", "lady", "dr", "a", "an", "old", "young", "king", "queen", "lord", "st", "saint", "rabbi", "captain", "father", "mother", "master", "of", "and", "one", "who", "his", "her"}
        VERB = r"\b(said|says|saith|asked|asks|replied|answered|cried|inquired|enquired|rejoined|exclaimed|returned|observed|remarked|added|whispered|murmured|shouted|interrupted|demanded|spake|spoke|put to him|put the question|questioned)\b"
        toks = lambda nm: {w for w in re.findall(r"[A-Za-z][A-Za-z'’-]+", nm) if w.lower() not in TITLE and len(w) > 2}
        cast = {nm: toks(nm) for nm in book["cast"]}; marks = len(re.findall(r"[\"“]", t)) > len(S) / 40      # a book that marks its speech
        GOD = {"God", "Lord", "LORD"}; own = collections.defaultdict(list)
        for o, w in cast.items():
            for x in w: own[x].append(o)
        for a, b, nm, q in book["runs"]:
            if b == a: continue
            mine = cast.get(nm, set()) | toks(nm)
            if mine & GOD or nm in ("Jesus", "Christ"): mine = mine | GOD
            for i in range(a + 1, b + 1):
                s = t[S[i][0]:S[i][0] + S[i][1]]; m = re.search(r"[\"“‘](?=\w)", s)                # a mark that opens a speech
                if marks and not m: continue                                                   # no speech opens in it: the speaker is telling
                head = s[:min(90, m.start() if m else 90)]
                if len(head) < 8 or not re.search(VERB, head): continue
                hit = None
                for x in set(re.findall(r"[A-Za-z][A-Za-z'’-]+", head)) & set(own) - mine:
                    e = re.escape(x)
                    if re.search(r"\b" + e + r"\b(?:\s+[\w'’-]+){0,2}\s+" + VERB[2:], head) or re.search(VERB[:-2] + r"\s+(?:the\s+)?" + e + r"\b", head):
                        if not re.search(r"\b(to|unto|of|by|with|addressing|for|from|about|concerning)\s+(?:[\w'’-]+\s+){0,2}" + e + r"\b", head): hit = next((o for o in own[x] if o != nm), None)
                    if hit: break
                if hit:
                    sh = next(s2 for s2 in ix if s2["first"] <= i < s2["first"] + s2["n"]); found += 1
                    print("%d:%d · read as %s (%d-%d) · names %s · %s" % (sh["sheet"], i - sh["first"] + 1, nm, a - sh["first"] + 1, b - sh["first"] + 1, hit, re.sub(r"\s+", " ", s)[:130]))
        print(book["key"], found, "turns to read")
    elif cmd == "tells":
        # the fourth fault of the reading: telling swallowed by a run of speech ("Good," ⟨n⟩I said. ⟨n+1⟩"Now go." all given to the
        # speaker; in the Analects "Tsz-kung asked how to become philanthropic." inside a run of the Master). In a book that sets its speech
        # in marks, a sentence with no mark at all, after a sentence that closed a speech and before one that opens a speech, is telling.
        # Each is listed for a person to read; `untell` takes the true ones out. (About one sentence in two thousand; a speech that quotes
        # inside itself gives a false one now and then, so nothing is taken out unread.)
        works, d = sys.argv[2:4]; book, bad = gather(d); S, H, t = book_src(works, d); ix = json.load(open(os.path.join(d, "index.json")))["sheets"]
        sent = lambda i: t[S[i][0]:S[i][0] + S[i][1]].strip()
        dq = len(re.findall(r'["“”]', t)); sq = len(re.findall(r"[‘’]", t)) + len(re.findall(r"(?<!\w)'|'(?!\w)", t)); found = []
        if dq >= len(S) / 40 or sq >= len(S) / 40:
            dbl = dq >= len(re.findall(r"‘|(?<!\w)'(?=\w)", t))                                 # which mark is the outer one
            CLOSE = r'["”][\s_)\]]*$' if dbl else r"[’'][\s_)\]]*$"; ANY = r'["“”]' if dbl else r"[‘’]|(?<!\w)'|'(?!\w)"
            def opens(x):
                m = re.search(ANY, x)
                return bool(m) and re.match(r"\w", x[m.end():]) is not None and (m.start() == 0 or not x[m.start() - 1].isalnum())
            for a, b, nm, q in book["runs"]:
                if not opens(sent(a)): continue                                                  # this speech is not set in marks: nothing to go by
                i = a + 1
                while i <= b:
                    if re.search(ANY, sent(i)) or not re.search(CLOSE, sent(i - 1)): i += 1; continue
                    j = i
                    while j + 1 <= b and not re.search(ANY, sent(j + 1)): j += 1
                    if j + 1 <= b and opens(sent(j + 1)): found += [(u, a, b, nm) for u in range(i, j + 1)]
                    i = j + 1
        for u, a, b, nm in found:
            sh = next(x for x in ix if x["first"] <= u < x["first"] + x["n"]); o = sh["first"] - 1
            print("%d:%d · read as %s (%d-%d) · %s" % (sh["sheet"], u - o, nm, a - o, b - o, re.sub(r"\s+", " ", sent(u))[:130]))
        print(book["key"], len(found), "tellings to read")
    elif cmd == "shifts":
        # the fifth fault of the reading: a reply with no tag given to the one who spoke before ("What has Nikolay got to do with it!"
        # ¶ "Razumihin told me just now that you think Nikolay guilty...." both read as Porfiry). Print sets a speaker's own next
        # paragraph without closing the one before, so inside one run a sentence that closes its speech, then a new paragraph that
        # opens a speech with no tag of its own, is most often the other person answering. Each is listed for a person to read.
        works, d = sys.argv[2:4]; book, bad = gather(d); S, H, t = book_src(works, d); ix = json.load(open(os.path.join(d, "index.json")))["sheets"]
        sent = lambda i: t[S[i][0]:S[i][0] + S[i][1]].strip()
        dq = len(re.findall(r'["“”]', t)); sq = len(re.findall(r"[‘’]", t)) + len(re.findall(r"(?<!\w)'|'(?!\w)", t)); found = []
        if dq >= len(S) / 40 or sq >= len(S) / 40:
            dbl = dq >= len(re.findall(r"‘|(?<!\w)'(?=\w)", t))
            CLOSE = r'["”][\s_)\]]*$' if dbl else r"[’'][\s_)\]]*$"; OPEN = r'^[\s_(\[]*["“](?=[\w_¿¡.—-])' if dbl else r"^[\s_(\[]*[‘'](?=[\w_¿¡.—-])"; ANY = r'["“”]' if dbl else r"[‘’]|(?<!\w)'|'(?!\w)"
            for a, b, nm, q in book["runs"]:
                if re.search(r"\b(crowd|voices|several|chorus|people|men|women|all|both|others|boys|girls|sailors|soldiers|guests)\b", nm): continue   # many speaking in turn under one name
                if any(x <= a <= y and so == "poem" for x, y, _, so in book["base"]): continue   # verse: a speaker opens each stanza with fresh marks
                for i in range(a, b):
                    x, y = sent(i), sent(i + 1)
                    if not (re.search(CLOSE, x) and re.search(OPEN, y)) or "\n\n" not in t[S[i][0] + S[i][1]:S[i + 1][0]]: continue
                    if len(re.findall(ANY, x)) % 2 == 0 and not re.search(OPEN, x): continue    # the sentence before holds a whole quoted phrase and its speech runs on
                    j = i + 1; tag = False                                                       # the paragraph that opens: a tag in it names its speaker, so the reader had something to go by
                    while j <= min(b, i + 6):
                        z = sent(j); m = re.search(CLOSE, z); inner = re.search(r'["”][^"“”]*$' if dbl else r"[’'][^‘’']*$", z)
                        if re.search((r'[,!?.—-]["”]\s+\(?[a-z]' if dbl else r"[,!?.—-][’']\s+\(?[a-z]"), z): tag = True
                        if m or j == b or "\n\n" in t[S[j][0] + S[j][1]:S[j + 1][0]]: break
                        j += 1
                    if not tag: found.append((i + 1, a, b, nm))
        for u, a, b, nm in found:
            sh = next(x for x in ix if x["first"] <= u < x["first"] + x["n"]); o = sh["first"] - 1
            print("%d:%d · read as %s (%d-%d) · %s ¶ %s" % (sh["sheet"], u - o, nm, a - o, b - o, re.sub(r"\s+", " ", sent(u - 1))[-70:], re.sub(r"\s+", " ", sent(u))[:110]))
        print(book["key"], len(found), "shifts to read")
    elif cmd == "quiet":
        # the sixth fault of the reading: a sentence that opens with telling and ends in someone's words ("Poole answered, “Thank you,
        # sir.”") left out of the speech, as if the telling at its head made the whole sentence the teller's. Listed are sentences no
        # run holds where a word of saying stands next to a quotation mark. A name, a title or a word called something ("called “the
        # Cruel”") is listed too and stays as it is; the rest are given to the one who speaks.
        works, d = sys.argv[2:4]; book, bad = gather(d); S, H, t = book_src(works, d); ix = json.load(open(os.path.join(d, "index.json")))["sheets"]
        sent = lambda i: re.sub(r"\s+", " ", t[S[i][0]:S[i][0] + S[i][1]].strip())
        held = set(); found = []
        for a, b, nm, q in book["runs"]: held.update(range(a, b + 1))
        SAY = r"(?:said|says|say|saying|cried|cries|asked|asks|answered|answers|replied|replies|exclaimed|shouted|whispered|called|muttered|added|spake|quoth|began|continued|repeated|remarked|declared" \
              r"|retorted|returned|inquired|enquired|murmured|murmuring|observed|rejoined|interrupted|demanded|shrieked|screamed|sighed|groaned|sobbed|yelled|roared|responded|urged|pleaded|begged|protested|insisted|announced" \
              r"|resumed|pursued|stammered|faltered|gasped|growled|snapped|whispering|crying|asking|adding|exclaiming|shouting|answering|replying|the words|for answer)"
        Q = re.compile(r"(?:\b" + SAY + r"\b[^\"“”‘’]{0,25}[\"“‘][^\"“”]{6,}|[\"“‘][^\"“”]{4,}[,!?—-][\"”’]\s*(?:\w+\s){0,3}" + SAY + r"\b)")
        # in a book that sets its speech in double marks, a sentence that stands wholly inside them, or that closes a speech begun
        # before it, is speech with no tag at all ("Not a word here or I'll... brain you!"); a title or a phrase has no stop before the mark
        dq = len(re.findall(r'["“”]', t)); dbl = dq >= len(S) / 40 and dq >= len(re.findall(r"‘|(?<!\w)'(?=\w)", t))
        OPEN = re.compile(r'^[\s_(\[]*["“](?=[\w¿¡])'); SHUT = re.compile(r'[.!?…—-]["”][\s_)\]]*$'); MARK = re.compile(r'["“”]')
        CRY = re.compile(r'^[\s_(\[]*["“][^"“”]*\w[^"“”]*[!?]["”]\s+[a-z(]')
        # a book that sets its speech in single marks (the library's Alice): the same questions with those marks. An apostrophe
        # looks like one of them, so the mark that opens must stand before a word and after none, and the one that closes after a stop
        sq = len(re.findall(r"(?<![\w’'])['‘](?=[A-Z_])", t)); sgl = not dbl and sq >= len(S) / 40
        Q1 = re.compile(r"(?:\b" + SAY + r"\b[^\"“”‘’']{0,25}(?<![\w’'])['‘](?=[\w_])[^\"“”]{4,}|(?<![\w’'])['‘](?=[\w_])[^\"“”‘]{2,}?[,!?—-]['’]\s*(?:\w+\s){0,3}" + SAY + r"\b)")
        OPEN1 = re.compile(r"^[\s_(\[]*['‘](?=[\w¿¡])"); SHUT1 = re.compile(r"[.!?…—-]['’][\s_)\]]*$"); INNER1 = re.compile(r"[,.!?…—-]['’](?:\s|$)"); CRY1 = re.compile(r"^[\s_(\[]*['‘][^‘]*?\w[!?]['’]\s+[a-z(]")
        def bare1(x):
            o, c = OPEN1.search(x), SHUT1.search(x)
            if o and c and len(x.split()) >= 3: return True                                               # a whole speech, or one that opens and closes with telling between
            if o and not INNER1.search(x) and len(x.split()) >= 4: return True                            # a speech opens and runs on
            if c and not o and not re.search(r"(?<![\w’'])['‘](?=\w)", x) and len(x.split()) >= 3: return True   # a speech closes
            return bool(CRY1.search(x))
        # words in marks set inside a sentence of telling with no word of saying near ("the quiet transition which Mr. Knightley
        # made to “What does Weston think of the weather; shall we have rain?” convinced her"): a speech keeps its stop inside the
        # marks, a title or a word called something seldom does. Found by scoring the library's own copies of eight novels against
        # the gold corpus (round 231): of the quotations left with the telling, the checks before listed one in three.
        SP = re.compile(r'["“]([^"“”]{2,}?[.!?,;—-])["”]'); SP1 = re.compile(r"(?<![\w’'])['‘]([^‘“”\"]{2,}?[.!?,;—-])['’](?![\w])")
        def inset(x):
            for m in (SP1 if sgl else SP).finditer(x) if (sgl or dbl) else ():
                w = m.group(1).split()
                if re.match(r"[_(\[]*[A-Z¿¡]", m.group(1)) or len(w) >= 4: return True
            return False
        def bare(x):
            if sgl: return bare1(x) or inset(x)
            if not dbl: return False
            if inset(x): return True
            k = len(MARK.findall(x))
            if OPEN.search(x) and SHUT.search(x) and k == 2 and len(x.split()) >= 3: return True          # a whole speech
            if OPEN.search(x) and k == 1 and len(x.split()) >= 4: return True                             # a speech opens and runs on
            if SHUT.search(x) and k == 1 and len(x.split()) >= 3: return True                             # a speech closes
            return bool(CRY.search(x))                                                                    # a cry or a question, then telling with no word of saying
        # a tale a character tells at length is filed under the teller as the voice that tells, each paragraph opening with a mark:
        # the bare marks count only where the book's own main teller is telling
        tot = collections.Counter(); tells = {}
        for a, b, nm, so in book["base"]:
            tot[nm] += b - a + 1
            for i in range(a, b + 1): tells[i] = nm
        main = tot.most_common(1)[0][0] if tot else None
        # ... and not where the main teller's own tale is itself set in marks (The Time Machine: the Time Traveller tells nearly all of
        # it, every paragraph opening with a mark): a voice whose bare marks are many is telling inside them
        def opens(x):                                           # a paragraph of a told tale: a mark opens it and none closes it
            if sgl: return bool(OPEN1.search(x)) and not INNER1.search(x) and len(x.split()) >= 4
            return dbl and bool(OPEN.search(x)) and len(MARK.findall(x)) == 1 and len(x.split()) >= 4
        loose = [i for i in range(len(S)) if i not in held and i not in H and tells.get(i) == main]; nb = sum(1 for i in loose if opens(sent(i)))
        marked_tale = nb > 40 and nb > len(loose) / 25
        for i in range(len(S)):
            if i in held or i in H or i not in tells: continue
            x = sent(i)
            if Q.search(x) or (sgl and Q1.search(x)) or (tells[i] == main and not marked_tale and bare(x)): found.append(i)
        for u in found:
            sh = next(x for x in ix if x["first"] <= u < x["first"] + x["n"]); o = sh["first"] - 1
            print("%d:%d · %s" % (sh["sheet"], u - o, sent(u)[:220]))
        print(book["key"], len(found), "quiet speech to read")
    elif cmd == "cast":
        print(sys.argv[2], write_cast(sys.argv[2]), "speakers in cast.txt")
    elif cmd == "named-prep":
        # the old rule layer's fourth column for this book: the sentences whose speaker the page names there
        layer, d = sys.argv[2:4]; j = json.load(open(os.path.join(d, "index.json"))); k = j["tag"]; named = {}
        # the rules name speakers well only in prose that tags its speech: in plays, verse and scripture they were too often wrong to ask by
        if j["meta"].get("genre") in ("play", "poem", "scripture", "maxim"): print(k, "no named places kept for a", j["meta"].get("genre")); sys.exit(0)
        for ln in gzip.open(layer, "rt", encoding="utf-8").read().split("\n")[1:]:
            f = ln.split("\t")
            if len(f) > 3 and f[0] == k and (len(f) < 6 or f[5] != "base"):
                for i in unpack(f[3]): named[i] = f[1]
        json.dump(named, open(os.path.join(d, "named.json"), "w"), ensure_ascii=False); print(k, len(named), "sentences the page names")
    elif cmd == "named":
        # the seventh check: the reading against the page's own "said X". Each disagreement is listed for a person to read.
        works, d = sys.argv[2:4]; book, bad = gather(d); S, H, t = book_src(works, d); ix = json.load(open(os.path.join(d, "index.json")))["sheets"]; D = named_diffs(d, book, S, t)
        for u, x, y in D:
            sh = next(z for z in ix if z["first"] <= u < z["first"] + z["n"])
            print("%d:%d · %s · the page names %s · %s" % (sh["sheet"], u - sh["first"] + 1, ("read as " + x) if x else "left with the telling", y, re.sub(r"\s+", " ", t[S[u][0]:S[u][0] + S[u][1]])[:170]))
        print(book["key"], len(D), "named places to read")
    elif cmd == "faults":
        # the faults of the text the readers met, gathered: book, sheet, sentences of the book (counted from 0), kind, note
        tot = collections.Counter()
        for d in sys.argv[2:]:
            if not os.path.exists(os.path.join(d, "index.json")): continue
            ix = json.load(open(os.path.join(d, "index.json")))
            for sh in ix["sheets"]:
                p = os.path.join(d, "faults-%03d.txt" % sh["sheet"])
                if not os.path.exists(p): continue
                F, bad = parse_faults(p, sh["n"])
                for a, b, kind, note in F: tot[kind] += 1; print("\t".join([ix["tag"], str(sh["sheet"]), "%d-%d" % (a, b), "%d-%d" % (sh["first"] + a - 1, sh["first"] + b - 1), kind, note]))
                for x in bad: tot["not in form"] += 1; print("\t".join([ix["tag"], str(sh["sheet"]), "", "", "not in form", x]))
        print("faults of the text:", sum(tot.values()), "·", " · ".join("%s %d" % kv for kv in tot.most_common()))
    elif cmd == "check":
        # a reader's own check of the sheet just answered, before leaving it: the form of the answer, then every place the fault checks
        # of this file would list in it, each with its question. The reader reads each place again and corrects the answer where it is
        # wrong. A flag is a question, not a verdict. When the form is sound the book's cast file is written for the next reader.
        import subprocess
        works, d, n = sys.argv[2], sys.argv[3], int(sys.argv[4]); ix = json.load(open(os.path.join(d, "index.json"))); sh = next(x for x in ix["sheets"] if x["sheet"] == n)
        p = os.path.join(d, "ans-%03d.txt" % n)
        if not os.path.exists(p): print("NO ANSWER FILE:", p); sys.exit(1)
        r, form = parse_answer(p, sh["n"]); fp = os.path.join(d, "faults-%03d.txt" % n)
        if os.path.exists(fp): form += ["faults file, line not in form (sentence | kind | note; kinds: " + ", ".join(sorted(FAULT_KINDS)) + "): " + x for x in parse_faults(fp, sh["n"])[1]]
        if form:
            print("THE ANSWER IS NOT IN FORM. Put these right first, then run the check again:")
            for x in form: print("  " + x)
            sys.exit(0)
        ASK = {"quiet": "QUIET: no speech is listed here, yet words stand in quotation marks: beside a word of saying, or a whole sentence in marks, or words in marks with their stop inside. If someone's words are spoken in it, give it to the speaker, however long the telling around them; a name, a title or a quoted phrase stays as it is.",
               "tells": "TELLING: listed as speech, yet it has no marks and stands between two speeches. If it is the telling (a tag cut off, `I said.`), take it out.",
               "shifts": "SHIFT: a new paragraph opens a speech with no tag inside one speaker's run. If it is the other person answering, give it to them.",
               "turns": "TURN: inside one speaker's run the page names another speaker with a word of saying. If the other one speaks here, give it to them.",
               "stops": "STOP: a long speech ends here and a long unspoken stretch follows. Read the next sentences: if the speaker goes on, lengthen the run."}
        flags = []
        for c in ("quiet", "tells", "shifts", "turns", "stops"):
            out = subprocess.run([sys.executable, "-I", os.path.abspath(__file__), c, works, d], capture_output=True, text=True).stdout.split("\n")
            mine = [x for x in out if x.startswith("%d:" % n) or x.startswith("sheet %d sentence " % n)]
            if mine: flags.append((ASK[c], [re.sub(r"^(?:%d:|sheet %d sentence )" % (n, n), "", x) for x in mine]))
        book, bad = gather(d, {n}); S, H, t = book_src(works, d); D = [(u, x, y) for u, x, y in named_diffs(d, book, S, t)]
        if D: flags.append(("NAMED: the page's own tag (said X, a play's label) seems to name another speaker than your answer. The tag is found by rule and is wrong about one time in twenty: read the place and keep your answer if it is right. One name may be another name of the same person (a title, a disguise): that is no fault. But inside a tale that a character tells aloud, the people of the tale speak for themselves: if your answer gives their words to the teller of the tale, give them to the one the page names.",
                            ["%d · %s · the page names %s · %s" % (u - sh["first"] + 1, ("you: " + x) if x else "you: no speech", y, re.sub(r"\s+", " ", t[S[u][0]:S[u][0] + S[u][1]])[:150]) for u, x, y in D]))
        tot = sum(len(x[1]) for x in flags); said = sum(b - a + 1 for a, b, nm, q in r["runs"])
        print("SHEET %d: the answer is in form · %d sentences with speech · %d speakers · %d places to read again" % (n, said, len(r["cast"]), tot))
        for ask, L in flags:
            print("\n" + ask)
            for x in L: print("  " + x)
        if tot: print("\nEach line begins with the sentence number. Read each place on the sheet. Correct the answer where it is wrong, leave it where it is right. A flag is a question, not a verdict.")
        write_cast(d)
    elif cmd == "untell":
        # voice_read.py untell <sheets folder> 2:509 5:174 ...   takes those sentences (sheet:sentence) out of the speech runs of the answers
        d = sys.argv[2]; by = collections.defaultdict(set)
        for w in sys.argv[3:]: sh, n = w.split(":"); by[int(sh)].add(int(n))
        for sh, drop in sorted(by.items()):
            p = os.path.join(d, "ans-%03d.txt" % sh); out = []; part = None; done = 0
            for ln in open(p, encoding="utf-8").read().split("\n"):
                x = ln.strip(); m = re.match(r"^(\d+)(?:\s*-\s*(\d+))?\s*\|(.*)$", x)
                if x.upper() in ("BASE", "SPEECH", "CAST"): part = x.upper(); out.append(ln); continue
                if part != "SPEECH" or not m: out.append(ln); continue
                a = int(m.group(1)); b = int(m.group(2) or a); i = a
                if not any(a <= u <= b for u in drop): out.append(ln); continue
                while i <= b:
                    if i in drop: i += 1; done += 1; continue
                    j = i
                    while j + 1 <= b and j + 1 not in drop: j += 1
                    out.append(("%d |%s" % (i, m.group(3))) if i == j else ("%d-%d |%s" % (i, j, m.group(3)))); i = j + 1
            open(p, "w", encoding="utf-8").write("\n".join(out)); print("sheet", sh, "· taken out", done, "of", len(drop))
    elif cmd == "give":
        # voice_read.py give <sheets folder> 5:854 "Jane Eyre" [sort [how]]   or   5:519-520 "Elizabeth Bennet"
        # hands a sentence or a stretch of one sheet to the speaker who truly says it: taken out of the runs it stood in, set down as
        # a run of its own, and the speaker added to the sheet's CAST when the sheet did not have them (sort `character` unless given)
        d, where, who = sys.argv[2:5]; sort = sys.argv[5] if len(sys.argv) > 5 else "character"; how = sys.argv[6] if len(sys.argv) > 6 else ""
        if len(sys.argv) > 7 or how not in ("", "told", "quoted") or re.match(r"\d+:\d", sort):
            print("NOT DONE: one give hands one place to one speaker: give <folder> <sheet>:<sentence> \"Name\" [sort [told|quoted]]. For several, run it once for each, joined with `&&`."); sys.exit(1)
        sh, r = where.split(":"); lo, hi = (int(x) for x in (r.split("-") if "-" in r else (r, r))); drop = set(range(lo, hi + 1))
        p = os.path.join(d, "ans-%03d.txt" % int(sh)); out = []; part = None; put = False; cast = set()
        mine = ("%d | %s" % (lo, who)) if lo == hi else ("%d-%d | %s" % (lo, hi, who))
        for ln in open(p, encoding="utf-8").read().split("\n"):
            x = ln.strip(); m = re.match(r"^(\d+)(?:\s*-\s*(\d+))?\s*\|(.*)$", x)
            if x.upper() in ("BASE", "SPEECH", "CAST"):
                if part == "SPEECH" and not put: out.append(mine); put = True
                part = x.upper(); out.append(ln); continue
            if part == "CAST" and "|" in x: cast.add(x.split("|")[0].strip())
            if part != "SPEECH" or not m: out.append(ln); continue
            a = int(m.group(1)); b = int(m.group(2) or a); i = a
            if not put and a > hi: out.append(mine); put = True
            while i <= b:
                if i in drop:
                    if not put: out.append(mine); put = True
                    i += 1; continue
                j = i
                while j + 1 <= b and j + 1 not in drop: j += 1
                out.append(("%d |%s" % (i, m.group(3))) if i == j else ("%d-%d |%s" % (i, j, m.group(3)))); i = j + 1
        if not put: out.insert(max(i for i, ln in enumerate(out) if ln.strip().upper() == "SPEECH") + 1, mine)
        while out and not out[-1].strip(): out.pop()
        if who not in cast: out.append(("%s | %s | %s" % (who, sort, how)) if how else ("%s | %s" % (who, sort)))
        open(p, "w", encoding="utf-8").write("\n".join(out) + "\n"); print("sheet", sh, "·", mine, "" if who in cast else "· new in the cast as " + sort)
    elif cmd == "asks":
        # voice_read.py asks <works> <sheets folder> quiet [sheets]   every place one check lists in a book (or in the sheets named,
        # `2,3`), each with the sentence before and after it and the voice each was read as: for a checker who settles a whole
        # book's list of one kind in one sitting
        import subprocess
        works, d, c = sys.argv[2:5]; only = set(sys.argv[5].split(",")) if len(sys.argv) > 5 else None; book, bad = gather(d); S, H, t = book_src(works, d); ix = json.load(open(os.path.join(d, "index.json")))["sheets"]
        who = {}
        for a, b, nm, so in book["base"]:
            for i in range(a, b + 1): who[i] = "· " + nm
        for a, b, nm, q in book["runs"]:
            for i in range(a, b + 1): who[i] = nm + (" ?" if q else "")
        out = subprocess.run([sys.executable, "-I", os.path.abspath(__file__), c, works, d], capture_output=True, text=True).stdout.split("\n"); k = 0
        for ln in out:
            m = re.match(r"^(\d+):(\d+) · ", ln)
            if not m or (only and m.group(1) not in only): continue
            u = next(z for z in ix if z["sheet"] == int(m.group(1)))["first"] + int(m.group(2)) - 1; k += 1
            print("%s:%s%s" % (m.group(1), m.group(2), ln[m.end() - 3:] if c == "doubts" else ""))
            for i in ((u - 2, u - 1, u, u + 1, u + 2) if c == "doubts" else (u - 1, u, u + 1)):
                if 0 <= i < len(S): print("  %s [%s]  %s" % (">" if i == u else " ", who.get(i, "not read"), re.sub(r"\s+", " ", t[S[i][0]:S[i][0] + S[i][1]])[:700 if i == u else 240]))
        print(book["key"], k, "places")
    elif cmd == "doubts":
        # voice_read.py doubts <works> <sheets folder>   the places of a book where a second reading names another speaker than this
        # one (the file `doubts.txt` in the folder: `sheet:sentence · a second reading: Name · the words`), for `asks` to show
        f = os.path.join(sys.argv[3], "doubts.txt"); L = [x for x in open(f, encoding="utf-8").read().split("\n") if re.match(r"^\d+:\d+ · ", x)] if os.path.exists(f) else []
        print("\n".join(L)); print("doubts", len(L))
    elif cmd == "look":
        # the sentences around one place with the voice each was read as, for settling a fault by hand: `3:515` is sheet 3 sentence 515,
        # `@173392` is a place in the text (as the feed's quotes are filed)
        import bisect
        works, d, where = sys.argv[2:5]; span = int(sys.argv[5]) if len(sys.argv) > 5 else 4
        book, bad = gather(d); S, H, t = book_src(works, d); ix = json.load(open(os.path.join(d, "index.json")))["sheets"]
        if where.startswith("@"): u = max(0, bisect.bisect_right([a for a, l in S], int(where[1:])) - 1)
        else: sh, n = where.split(":"); u = next(s for s in ix if s["sheet"] == int(sh))["first"] + int(n) - 1
        who = {}
        for a, b, nm, so in book["base"]:
            for i in range(a, b + 1): who[i] = "· " + nm
        for a, b, nm, q in book["runs"]:
            for i in range(a, b + 1): who[i] = nm + (" ?" if q else "")
        for i in range(max(0, u - span), min(len(S), u + span + 1)):
            sh = next(s for s in ix if s["first"] <= i < s["first"] + s["n"])
            print("%s%d:%d  [%s]  %s" % (">" if i == u else " ", sh["sheet"], i - sh["first"] + 1, who.get(i, "not read"), re.sub(r"\s+", " ", t[S[i][0]:S[i][0] + S[i][1]])[:260]))
    elif cmd == "quotes":
        import bisect
        works, reads, places = sys.argv[2:5]; Q = collections.defaultdict(list); n = same = 0; diff = []
        for q in json.load(open(places)): Q[q["key"]].append(q)
        for k in sorted(os.listdir(reads)):
            d = os.path.join(reads, k)
            if k not in Q or not os.path.exists(os.path.join(d, "index.json")): continue
            book, bad = gather(d); S, H = works_units(works, k); starts = [a for a, l in S]; who = {}; read = set()
            hand = {n: x.lstrip("=") for n, x in json.load(open(os.path.join(d, "names.json"))).items()} if os.path.exists(os.path.join(d, "names.json")) else {}
            for a, b, nm, so in book["base"]:
                for i in range(a, b + 1): who[i] = hand.get(nm, nm); read.add(i)
            for a, b, nm, q in book["runs"]:
                for i in range(a, b + 1): who[i] = hand.get(nm, nm)
            for q in Q[k]:
                i = max(0, bisect.bisect_right(starts, q["a"]) - 1); got = collections.Counter()
                while i < len(S) and S[i][0] < q["b"]:
                    ov = min(q["b"], S[i][0] + S[i][1]) - max(q["a"], S[i][0])
                    if ov > 0 and i in read: got[who[i]] += ov
                    i += 1
                if not got or q["sure"] == "unsure": continue
                n += 1; pred = got.most_common(1)[0][0]; x, y = norm(pred), norm(q["who"]); ok = x == y or x.split()[-1] == y.split()[-1] or x.split()[0] == y.split()[0]
                same += ok
                if not ok: diff.append((k, q["uid"], "sheet: " + pred, "quote: " + q["who"]))
        print("quotes of the feed inside the sheets read:", n, "· same voice:", same); [print("  ", x) for x in diff]
