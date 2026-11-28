# Readfeed 147: who speaks each sentence (Jordan, 2026-11-27 19:38: "Make it so you may filter between speakers within a book or a series of books").
# Each book is read once, in one of three ways:
#   · a play: a paragraph that opens with a name and a stop ("HAMLET. …", "Nora. …", "King.⏎…") is that name's speech, and so are the paragraphs after it
#     until the next name (a stage direction in [ ] or ( ) is nobody's);
#   · scripture (verses "11:4 …"): "Jesus answered and said unto them, …" gives the rest of the verse to Jesus, and the following verses while the speech
#     goes on (a verse that turns to telling, "And when …", "Then …", ends it); "he said" goes to the one last named as acting;
#   · prose: the words inside quotation marks are the speech; the paragraph's own "said Marilla" / "Marilla said" (outside the quotes) names the
#     speaker; a speech left open at a paragraph's end goes on into the next. A quote with no name to it is left unnamed (no guessing by turns).
# A sentence is given to a speaker when its span meets the speech. Names are merged when one is part of another and only one fits ("Holmes" into
# "Sherlock Holmes"); a speaker needs MIN sentences; at most TOP speakers a book. Written as works/library-speakers.units.gzt:
#   head: {"v":2, "min":MIN, "top":TOP, "books":n}  ·  then one line per speaker: book key \t name \t sentence numbers, each the gap from the last, in base 36, joined by ","
#   \t the sure ones among them (the same coding): the sentences whose speaker the text names there
# Readfeed 148 (Jordan, 20:32: "Research and learn how to make the speaker lists more accurate and precise"): prose is read in sieves after Muzny et al. 2017
#   and scored against the Project Dialogism Novel Corpus (Vishnubhotla, Hammond & Hirst 2022, CC BY 4.0; tools/library-sort/eval_pdnc.py).
import gzip, json, re, sys, os, collections
WORKS, BOOKS, OUT = sys.argv[1], sys.argv[2], sys.argv[3]; MIN, TOP = 3, 60
ONLY = set(sys.argv[4].split(",")) if len(sys.argv) > 4 and sys.argv[4] else None
keys = [b["id"] for b in json.load(open(BOOKS))]
TITLE = r"(?:Mr|Mrs|Miss|Ms|Dr|Lady|Sir|Captain|Capt|Colonel|Col|General|Major|Aunt|Uncle|Lord|Madame|Mme|Monsieur|M|Mademoiselle|Mlle|Father|Mother|Sister|Brother|Professor|Prof|Inspector|Count|Countess|Baron|Prince|Princess|King|Queen|Saint|St)"
NAME = r"(?:(" + TITLE + r")\.?\s+)?([A-Z][a-z]+(?:[-'][A-Z]?[a-z]+)?(?:\s(?:de |van |von |le |la )?[A-Z][a-z]+(?:[-'][A-Z]?[a-z]+)?)?)"
VERB = r"(?:said|says|cried|replied|asked|answered|exclaimed|returned|whispered|continued|added|observed|remarked|muttered|shouted|repeated|retorted|responded|murmured|declared|insisted|interrupted|protested|sighed|laughed|called|groaned|sobbed|snapped|growled|urged|pleaded|demanded|inquired|enquired|suggested|explained|answered|went on|began|said softly|said slowly|said quietly)"
A_AFTER = re.compile(r"(?<![A-Za-z])" + VERB + r"\s+" + NAME + r"(?![a-z])")
A_BEFORE = re.compile(NAME + r"\s+(?:\w+ly\s+)?" + VERB + r"(?![a-z])")
STOP = set("""He She I It They We You The This That These Those His Her Their Our My Your And But Then Yes No Oh Ah Well Now So Here There What Who Why How When Where
Nay Aye Ay Sir Madam Mother Father Brother Sister Uncle Aunt Lord Lady God Heaven Hell One Some Each Every All Any None Nobody Somebody Everybody Mrs Mr Miss Dr
If Or Not Do Did Does Is Was Are Were Be Been Let Come Go Look See Say Said Tell Thank Thanks Please Good Dear Poor Old Young Little Great Very Too Indeed Perhaps
Then Again Still Just Only Even Also Yet For With Without After Before Upon Into Unto Behold Verily Lo O Thus Therefore Wherefore Hence Ha Hm Hum Pooh Hush Alas
Presently Suddenly Instantly Immediately Afterwards Meanwhile Moreover Furthermore Likewise Wherefore Whereas Except Unless Though Although Because Since While Whilst Lest Till Until Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June July August September October November December Chapter Book Part""".split())
ABBR = {"Mr", "Mrs", "Ms", "Dr", "St", "Capt", "Col", "Prof", "M", "Mme", "Mlle"}
QUOTES = re.compile(r"[“”\"]")
LBL = re.compile(r"[ \t]{0,6}((?:[A-Z][A-Za-z'’]+|[A-Z]{2,}[A-Z'’]*)(?:[ ][A-Z][A-Za-z'’]+){0,3})\.(?:[ \t]+(?=\S)|[ \t]*\n)")
VREF = re.compile(r"(?<![\d:])(\d{1,3}):(\d{1,3})\s")
S_ATT = re.compile(r"(?:^|[,;:.?!]\s+|\b[Aa]nd\s+|\b[Tt]hen\s+)(the LORD God|the LORD|the Lord God|the Lord|God|Jesus|[A-Z][a-z]+|he|she|they)(?:\s+(?:the\s+)?[a-z]+){0,3}?\s+(?:answered and said|answered|said|saith|spake|cried|began to say|called|lifted up (?:his|her|their) voice,? and said)(?:\s+(?:unto|to)\s+[^,.:;]{1,50})?,\s*")
S_SAYING = re.compile(r"\bsaying,\s*")
S_ACT = re.compile(r"\b(the LORD God|the LORD|God|Jesus|[A-Z][a-z]+)\s+(?:went|came|answered|said|saith|spake|began|taught|opened|departed|turned|looked|cried|called|sent|took|stood|sat|lifted|saw|beheld|was|arose|entered|passed|healed|rebuked|charged|commanded)\b")
S_TELL = re.compile(r"^(?:And |Then |Now |But |So |After |When |For )?(?:it came to pass|when |as |after |while |behold, there|in those days|the next day|on the morrow|(?:the|a|certain|his|her|all|many|some) [a-z]+ (?:of [a-z ]+ )?(?:came|went|said|answered|were|was|brought|took|saw|heard|began|departed|followed|sought)|[A-Z][a-z]+ (?:went|came|departed|saw|heard|took|was|answered|arose|entered|passed|healed))")
def b36(n):
    s = "0123456789abcdefghijklmnopqrstuvwxyz"; o = ""
    while True:
        n, r = divmod(n, 36); o = s[r] + o
        if not n: return o
def units(k):
    raw = gzip.open(os.path.join(WORKS, k + ".units.gzt"), "rt", encoding="utf-8", errors="ignore").read().split("\n")[1:]; S = []; pos = 0
    for ln in raw:
        f = ln.split("|")[0].split(",")
        if len(f) < 2: continue
        pos += int(f[0], 36); S.append((pos, int(f[1], 36)))
    return S
def paras(t):
    out = []; at = 0
    for m in re.finditer(r"\n[ \t]*\n", t):
        if m.start() > at: out.append((at, m.start()))
        at = m.end()
    if at < len(t): out.append((at, len(t)))
    return out
def okname(title, nm):
    nm = re.sub(r"\s+", " ", nm).strip(); ws = nm.split()
    if len(ws) > 1 and (ws[0] in STOP or ws[0].endswith("ly")): nm = " ".join(ws[1:])
    first = nm.split()[0]
    if first in STOP or (not title and nm in STOP): return None
    if len(nm) < 2: return None
    if not title: return nm
    return title + (". " if title in ABBR else " ") + nm
def quote_spans(t, a, b, open_in):
    """the spans of speech in t[a:b]; open_in: a speech left open by the paragraph before; returns spans, open_out"""
    spans = []; s = open_in and a or None; i = a
    for m in QUOTES.finditer(t, a, b):
        c = m.group(0)
        if c == "“": 
            if s is None: s = m.start()
        elif c == "”":
            if s is not None: spans.append((s, m.end())); s = None
        else:
            if s is None: s = m.start()
            else: spans.append((s, m.end())); s = None
    if s is not None: spans.append((s, b)); return spans, True
    return spans, False
def outside(t, a, b, spans):
    o = []; at = a
    for x, y in spans:
        if x > at: o.append(t[at:x])
        at = max(at, y)
    if at < b: o.append(t[at:b])
    return " ¶ ".join(o)
def attrib(text):
    best = None
    for R, gi in ((A_AFTER, 1), (A_BEFORE, 1)):
        for m in R.finditer(text):
            nm = okname(m.group(gi) or "", m.group(gi + 1))
            if nm and (best is None or m.start() < best[0]): best = (m.start(), nm); break
    return best[1] if best else None
VERBS2 = r"(?:said|says|cried|replied|asked|answered|exclaimed|returned|rejoined|whispered|continued|added|observed|remarked|muttered|shouted|repeated|retorted|responded|murmured|declared|insisted|interrupted|interposed|protested|objected|sighed|laughed|called|groaned|sobbed|snapped|growled|urged|pleaded|demanded|inquired|enquired|suggested|explained|faltered|stammered|gasped|admitted|assented|agreed|persisted|ventured|resumed|began|went on|broke in|put in|struck in|thought|wrote|resumed|concluded|answered|asked|cried|said)"
PRON_M = {"he"}; PRON_F = {"she"}
F_TITLES = {"Mrs", "Miss", "Ms", "Lady", "Madame", "Mme", "Mademoiselle", "Mlle", "Aunt", "Mother", "Sister", "Queen", "Princess", "Countess"}
M_TITLES = {"Mr", "Sir", "Lord", "Captain", "Capt", "Colonel", "Col", "General", "Major", "Uncle", "Father", "Brother", "King", "Prince", "Count", "Baron", "Monsieur", "M", "Professor", "Prof", "Inspector", "Dr"}
def gender_of(name, votes):
    t = (re.match(r"^(" + TITLE + r")\.?\s", name) or [None, None])[1]
    if t in F_TITLES: return "f"
    if t in M_TITLES: return "m"
    v = votes.get(name)
    if v and v["m"] + v["f"] >= 2: return "m" if v["m"] > v["f"] * 1.5 else "f" if v["f"] > v["m"] * 1.5 else None
    return None
def split_title(n):
    m = re.match(r"^(" + TITLE + r")\.?\s+(.*)$", n); return (m.group(1), m.group(2)) if m else (None, n)
def cast(cnt):
    """the characters of a book from its names: "Mr. Darcy" and "Darcy" are one (a man is called by his surname), "Elizabeth" and "Elizabeth Bennet"
    are one (a first name, when only one full name begins with it), "Miss Elizabeth Bennet" and "Elizabeth Bennet" are one; "Miss Bennet" and
    "Elizabeth Bennet" are not (a title and a surname name the eldest daughter, or the mother). Each is shown by the form used most in "said X"."""
    names = sorted(cnt, key=lambda n: -cnt[n]); par = {n: n for n in names}
    def find(n):
        while par[n] != n: par[n] = par[par[n]]; n = par[n]
        return n
    def join(a, b): ra, rb = find(a), find(b); 
    def union(a, b):
        ra, rb = find(a), find(b)
        if ra != rb: par[rb] = ra
    parts = {n: split_title(n) for n in names}
    for n in names:
        t, b = parts[n]; w = b.split()
        if t and len(w) == 1 and t in M_TITLES and b in cnt: union(b, n)                            # Mr. Darcy · Darcy
        if t and len(w) >= 2 and b in cnt: union(b, n)                                               # Miss Elizabeth Bennet · Elizabeth Bennet
        if not t and len(w) == 1:                                                                    # Elizabeth · Elizabeth Bennet
            full = [m for m in names if m != n and not parts[m][0] and len(parts[m][1].split()) >= 2 and parts[m][1].split()[0] == b]
            if len(full) == 1: union(full[0], n)
    groups = collections.defaultdict(list)
    for n in names: groups[find(n)].append(n)
    alias = {}; disp = {}
    for r, ms in groups.items():
        d = max(ms, key=lambda n: (cnt[n], -len(n))); disp[d] = ms
        for m in ms: alias[m] = d
    return alias, disp
SIEVES = {"order": ["pron", "voc", "turn", "subject", "single"], "pron_conv": True, "single": True, "subject": True}
SUBJ_AFTER = re.compile(r"^\s+(?:(?:had|was|were|is|did|could|would|should|might|must|has|have|then|now|still|only|just|again|also|at once|instantly|quietly|slowly|suddenly)\s+)?[a-z]+(?:ed|s)?\b")
A_THE = re.compile(r"(?<![A-Za-z])" + VERB + r"\s+the\s+()([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)(?![a-z])")
NARRATOR = "The narrator (I)"
def prose(t, P):
    """the speakers of quoted speech, in sieves (after Muzny, Fang, Chang & Jurafsky 2017, "A Two-stage Sieve Approach for Quote Attribution"):
    1 the paragraph's own "said X" / "X said" (a name, or he/she found by gender among those speaking and named nearby);
    2 a vocative in the speech before or after ("Anne, …" answered by Anne); 3 the one character named in the paragraph's telling;
    4 the turns of a conversation (a speaker two paragraphs back, with someone else between)"""
    # the paragraphs: their speech and their telling
    PA = []; open_ = False
    for a, b in P:
        spans, op = quote_spans(t, a, b, False); narr = outside(t, a, b, spans) if spans else t[a:b]
        PA.append({"a": a, "b": b, "q": spans, "narr": narr, "opens": t[a:b].lstrip()[:1] in "“\"", "open": op, "who": None, "how": "", "pron": None, "voc": []})
    # the characters: every name said to speak, and every titled name said twice
    cnt = collections.Counter()
    for p in PA:
        if not p["q"]: continue
        for R in (A_AFTER, A_BEFORE):
            for m in R.finditer(p["narr"]):
                nm = okname(m.group(1) or "", m.group(2))
                if nm: cnt[nm] += 3
    for m in re.finditer(r"\b(" + TITLE + r")\.?\s+([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)", t):
        nm = okname(m.group(1), m.group(2))
        if nm: cnt[nm] += 1
    cnt = collections.Counter({n: c for n, c in cnt.items() if c >= 2})
    alias, disp = cast(cnt)
    if not alias: return []
    names = sorted(alias, key=len, reverse=True)
    MEN = re.compile(r"(?<![A-Za-z])(" + "|".join(re.escape(n).replace(r"\ ", r"\s+") for n in names) + r")(?![a-z])")
    # each character's gender: a title, or the pronouns that follow the name in the telling
    votes = collections.defaultdict(lambda: {"m": 0, "f": 0})
    for p in PA:
        for m in MEN.finditer(p["narr"]):
            nxt = re.search(r"\b(he|his|him|she|her|hers)\b", p["narr"][m.end(): m.end() + 70])
            if nxt: votes[alias[re.sub(r"\s+", " ", m.group(1))]]["m" if nxt.group(1) in ("he", "his", "him") else "f"] += 1
    sex = {}
    for n in set(alias.values()):                         # a title anywhere among the names ("Miss Elizabeth Bennet" makes Elizabeth a woman), else the pronouns after the names
        ts = [split_title(m)[0] for m in disp.get(n, [n])]
        if any(x in F_TITLES for x in ts) and not any(x in M_TITLES for x in ts): sex[n] = "f"
        elif any(x in M_TITLES for x in ts) and not any(x in F_TITLES for x in ts): sex[n] = "m"
        else: sex[n] = gender_of(n, votes)
    def look(s): return alias.get(re.sub(r"\s+", " ", s))
    ATT1 = re.compile(r"(?<![A-Za-z])" + VERBS2 + r"\s+(?:(" + TITLE + r")\.?\s+)?([A-Z][a-z]+(?:\s[A-Z][a-z]+)?|he|she|I)(?![a-z])")
    ATT2 = re.compile(r"(?:(" + TITLE + r")\.?\s+)?([A-Z][a-z]+(?:\s[A-Z][a-z]+)?|[Hh]e|[Ss]he|I)\s+(?:\w+ly\s+)?" + VERBS2 + r"(?![a-z])")
    VOC_A = re.compile(r"^[“\"]?\s*(?:(?:Oh|O|Ah|Well|Yes|No|Now|Come|Dear|My dear|My dearest),?\s+)?(?:my\s+(?:dear|dearest|good)\s+)?((?:(?:" + TITLE + r")\.?\s+)?[A-Z][a-z]+(?:\s[A-Z][a-z]+)?)[,!]")
    VOC_B = re.compile(r",\s+(?:my\s+(?:dear|dearest|good)\s+)?((?:(?:" + TITLE + r")\.?\s+)?[A-Z][a-z]+(?:\s[A-Z][a-z]+)?)[.!?,;]")
    # sieve 1: the paragraph's own words of saying
    for k, p in enumerate(PA):
        if not p["q"]: continue
        best = None
        for R in (ATT1, ATT2):
            for m in R.finditer(p["narr"]):
                w = m.group(2); pos = m.start()
                if w == "I": cand = ("name", NARRATOR)            # "said I": the one telling the story
                elif w.lower() in ("he", "she"): cand = ("pron", w.lower())
                else:
                    nm = okname(m.group(1) or "", w); c = look(nm) if nm else None
                    if not c and nm: c = look(w)
                    if not c: continue
                    cand = ("name", c)
                if best is None or pos < best[0]: best = (pos, cand)
                break
        if best:
            if best[1][0] == "name": p["who"] = best[1][1]; p["how"] = "said"
            else: p["pron"] = best[1][1]
        for q0, q1 in p["q"]:                                # vocatives in the speech
            qt = t[q0:q1]
            for R in (VOC_A, VOC_B):
                for m in R.finditer(qt):
                    c = look(m.group(1))
                    if c: p["voc"].append(c)
    # a speech left open goes on into the next paragraph that opens with a quotation mark
    for k in range(1, len(PA)):
        p, o = PA[k], PA[k - 1]
        if p["q"] and p["opens"] and o["open"] and o["who"] and not p["who"] and not p["pron"]: p["who"] = o["who"]; p["how"] = "cont"
    def conv(k): return PA[k]["q"] if 0 <= k < len(PA) else None
    def recent(k, g, avoid):                                 # the last character of gender g named or speaking before paragraph k
        for j in range(k, max(-1, k - 12), -1):
            p = PA[j]; ms = [look(m.group(1)) for m in MEN.finditer(p["narr"])] if j < k or True else []
            if j == k: ms = [look(m.group(1)) for m in MEN.finditer(p["narr"][: max(0, p["narr"].find(p["pron"] or "\x00"))])] if p["pron"] else ms
            for c in reversed(ms + ([p["who"]] if p["who"] and j < k else [])):
                if c and c != avoid and sex.get(c) == g: return c
        return None
    def parts(k):                                            # who takes part in the conversation around paragraph k: speakers and those named, latest first
        seen = []; 
        for j in range(k - 1, max(-1, k - 14), -1):
            p = PA[j]
            if not p["q"] and j < k - 1 and len(p["narr"]) > 400: break
            for c in ([p["who"]] if p["who"] else []) + list(reversed([look(m.group(1)) for m in MEN.finditer(p["narr"])])) + p["voc"]:
                if c and c not in seen: seen.append(c)
        return seen
    def subject(p):                                          # a character named as the subject of a clause in the telling (not one looked at or spoken to)
        out = []
        for m in MEN.finditer(p["narr"]):
            pre = p["narr"][max(0, m.start() - 3): m.start()]
            if (m.start() == 0 or re.search(r"(?:^|[.!?;:¶—]\s*|\band\s|,\s)$", p["narr"][max(0, m.start() - 6): m.start()])) and SUBJ_AFTER.match(p["narr"][m.end(): m.end() + 40]):
                out.append(look(m.group(1)))
        return [c for c in out if c]
    def sieve(name, k, p, prev):
        if name == "pron" and p["pron"]:
            g = "m" if p["pron"] == "he" else "f"
            pi = p["narr"].find(p["pron"]) if p["pron"] in p["narr"] else len(p["narr"])
            sj = [c for c in subject({"narr": p["narr"][:pi]}) if sex.get(c) == g]   # the subject of the telling just before ("Anne came close to Marilla. … she said")
            if sj: return sj[-1]
            if not (k and PA[k - 1]["q"]):                       # after telling: its last subject of that gender
                for j in range(k - 1, max(-1, k - 6), -1):
                    if PA[j]["q"] and PA[j]["who"]:
                        if sex.get(PA[j]["who"]) == g: return PA[j]["who"]
                        break
                    sj = [c for c in subject(PA[j]) if sex.get(c) == g]
                    if sj: return sj[0]
            for j in (k - 2, k - 4):
                if j >= 0 and PA[j]["q"] and PA[j]["who"] and sex.get(PA[j]["who"]) == g and PA[j]["who"] != prev: return PA[j]["who"]
            if SIEVES["pron_conv"]:
                for c in parts(k):
                    if c != prev and sex.get(c) == g: return c
            return recent(k, g, prev)
        if p["pron"]: return None
        if name == "voc":
            if k and PA[k - 1]["q"] and PA[k - 1]["voc"] and PA[k - 1]["voc"][0] != prev: return PA[k - 1]["voc"][0]
            if k + 1 < len(PA) and PA[k + 1]["q"] and PA[k + 1]["voc"] and (not PA[k + 1]["who"] or PA[k + 1]["who"] != PA[k + 1]["voc"][-1]): return PA[k + 1]["voc"][-1]
        if name == "turn":
            if k >= 2 and PA[k - 2]["q"] and PA[k - 1]["q"] and PA[k - 2]["who"] and PA[k - 2]["who"] != prev and len(PA[k - 1]["narr"].strip()) < 4 and (prev or not SIEVES.get("turn_strict")) and len(p["narr"].strip()) < SIEVES.get("turn_narr", 9999): return PA[k - 2]["who"]
            if k + 2 < len(PA) and PA[k + 2]["q"] and PA[k + 1]["q"] and PA[k + 2]["who"] and PA[k + 2]["who"] != PA[k + 1]["who"] and len(p["narr"].strip()) < 4: return PA[k + 2]["who"]
        if name == "subject" and SIEVES["subject"]:
            sj = subject(p)
            if sj and sj[-1] != prev: return sj[-1]
        if name == "single" and SIEVES["single"]:
            ms = {look(m.group(1)) for m in MEN.finditer(p["narr"])} - {None}
            if len(ms) == 1 and len(p["narr"].strip()) > 3: c = ms.pop(); return c if c != prev else None
        return None
    for rnd in range(4):
        changed = False
        for name in SIEVES["order"]:
            for k, p in enumerate(PA):
                if not p["q"] or p["who"]: continue
                prev = PA[k - 1]["who"] if k and PA[k - 1]["q"] else None
                c = sieve(name, k, p, prev)
                if c: p["who"] = c; p["how"] = name; changed = True
        if not changed: break
    sp = []
    for p in PA:
        if p["q"] and p["who"]: sp.extend((x, y, p["who"], p["how"]) for x, y in p["q"])
    return sp
def play(t, P):
    labs = collections.Counter(); hits = []
    for i, (a, b) in enumerate(P):
        m = LBL.match(t, a)
        if m and m.end() <= b: nm = m.group(1).strip(); labs[nm] += 1; hits.append((i, nm, m.end()))
    good = {n for n, c in labs.items() if c >= 3 and n.split()[0] not in STOP and not re.match(r"^(ACT|SCENE|Act|Scene|Enter|Exit|Exeunt|Chapter|CHAPTER|BOOK|Book|PART|Part|THE|The)$", n.split()[0])}
    if sum(labs[n] for n in good) < 40: return None
    full = {}                                                # a short name ("Ham", "Pol") is the longest name in the book it begins
    caps = collections.Counter(re.findall(r"\b[A-Z][A-Za-z]{3,}\b", t))
    for n in good:
        if " " in n or len(n) > 5: continue
        c = [(v, w) for w, v in caps.items() if len(w) > len(n) and w.lower().startswith(n.lower()) and v >= 3]
        if c: full[n] = max(c)[1].title() if max(c)[1].isupper() else max(c)[1]
    by = {i: (full.get(nm, nm), e) for i, nm, e in hits if nm in good}; sp = []; cur = None; run = 0
    for i, (a, b) in enumerate(P):
        if i in by: cur, e = by[i]; run = 0; sp.append((e, b, cur, "said")); continue
        s = t[a:b].lstrip()
        if not cur or s[:1] in "[(" or re.match(r"(?:ACT|Act|SCENE|Scene|Enter|Exit|Exeunt)\b", s) or run >= 6: cur = None if (not s[:1] or s[:1] in "[(" or re.match(r"(?:ACT|Act|SCENE|Scene)\b", s)) else cur; 
        if cur and run < 6 and s[:1] not in "[(": sp.append((a, b, cur, "said")); run += 1
    return sp
S_CONJ = re.compile(r"(?:And|Then|Now|So|When|After|While|Afterward|Again|Therefore when)\b")
S_YOU = re.compile(r"\b(?:ye|you|thee|thou|thy|thine|your|I|me|my|mine|we|us|our)\b")
LORDS = {"the LORD": "The LORD", "the Lord": "The Lord", "the LORD God": "The LORD God", "the Lord God": "The Lord God"}
def scripture(t, P):
    sp = []; speaker = None; actor = None; chap = None; run = 0
    for a, b in P:
        ms = list(VREF.finditer(t, a, b))
        if not ms: speaker = None; continue
        for k, m in enumerate(ms):
            va, vb = m.end(), (ms[k + 1].start() if k + 1 < len(ms) else b); v = t[va:vb]
            if chap is None or int(m.group(1)) < int(chap) or (m.group(1) != chap and m.group(2) == "1" and int(m.group(1)) == 1): speaker = None   # a new book (its chapters begin again): the speech ends; a new chapter of the same book may go on (the sermon on the mount)
            chap = m.group(1)
            att = S_ATT.search(v); say = S_SAYING.search(v)
            for x in S_ACT.finditer(v): actor = x.group(1)
            if att:                                             # "X said unto them, …"; "It hath been said, …" inside a speech names nobody new
                who = att.group(1); who = actor if who in ("he", "she") else (None if who == "they" else who)
                who = LORDS.get(who, who) if who else None
                if who and (who.split()[0] not in STOP or who == "God"): speaker = who; run = 0; sp.append((va + att.end(), vb, who, "said")); continue
            if say:                                             # "…, saying, …": the one named in the clause before, or "he" (the last named as acting), else nobody known
                pre = re.split(r"[.;:]", v[:say.start()])[-1]; nm = [x for x in re.findall(r"\b(?:the LORD God|the LORD|God|Jesus|[A-Z][a-z]+)\b", pre) if x not in STOP]
                who = nm[0] if nm else (actor if re.search(r"\bhe\b", pre) and actor and actor not in STOP else None)
                if who: speaker = LORDS.get(who, who); run = 0; sp.append((va + say.end(), vb, speaker, "said")); continue
                speaker = None; continue
            vs = v.lstrip(); run += 1
            if speaker and run <= 60 and not S_TELL.match(vs) and not vs.startswith("(") and (not S_CONJ.match(vs) or S_YOU.search(vs)): sp.append((va, vb, speaker, "turn"))   # a verse that turns to telling ends the speech
            else: speaker = None
    return sp
def merge(cnt):
    """names that are one person join: the same words with and without a title, then a part of a name into the one name it is part of"""
    names = sorted(cnt, key=lambda n: -cnt[n]); into = {}
    toks = {n: frozenset(re.sub(r"^\w+\.?\s+(?=[A-Z])", "", n).split()) if re.match(r"^(?:" + TITLE + r")\.?\s", n) else frozenset(n.split()) for n in names}
    ttl = {n: (re.match(r"^(" + TITLE + r")\.?\s", n) or [None, None])[1] for n in names}
    def root(n):
        seen = set()
        while n in into and n not in seen: seen.add(n); n = into[n]
        return n
    for n in names:                                       # the same words: a titled and an untitled form, one of each
        same = [m for m in names if m != n and toks[m] == toks[n] and root(m) != root(n)]
        if ttl[n] and len(same) == 1 and not ttl[same[0]] and cnt[same[0]] >= cnt[n]: into[n] = same[0]
        elif not ttl[n] and len(same) == 1 and ttl[same[0]] and cnt[same[0]] > cnt[n]: into[n] = same[0]
    for n in names:                                       # a part of one longer name
        if root(n) != n or len(toks[n]) >= 3 or n in ("God", "The LORD", "The Lord"): continue
        c = {root(m) for m in names if m != n and toks[n] < toks[m] and (not ttl[n] or not ttl[m] or ttl[n] == ttl[m])}
        c.discard(n)
        if len(c) == 1: into[n] = c.pop()
    return root
out = []; stat = collections.Counter(); per = {}
for k in keys:
    if ONLY and k not in ONLY: continue
    p = os.path.join(WORKS, k + ".txt.gzt"); u = os.path.join(WORKS, k + ".units.gzt")
    if not (os.path.exists(p) and os.path.exists(u)): continue
    t = gzip.open(p, "rt", encoding="utf-8", errors="ignore").read(); S = units(k); P = paras(t)
    vrefs = len(VREF.findall(t)); mode = "scripture" if vrefs > 1500 else None
    sp = scripture(t, P) if mode else None
    if sp is None: sp = play(t, P); mode = "play" if sp is not None else "prose"
    if sp is None: sp = prose(t, P)
    if mode == "scripture": sp += prose(t, P)          # quoted speech in scripture too (the Apocrypha, the Book of Mormon)
    sp.sort(); who = {}; j = 0; sure = set()
    for i, (a, l) in enumerate(S):               # a sentence meets a speech
        e = a + l
        while j < len(sp) and sp[j][1] <= a: j += 1
        k2 = j; got = collections.Counter(); ends = set(); named = set()
        while k2 < len(sp) and sp[k2][0] < e:
            x, y, nm = sp[k2][:3]; ov = min(e, y) - max(a, x)
            if ov > 0: got[nm] += ov
            if ov > 0 and len(sp[k2]) > 3 and sp[k2][3] == "said": named.add(nm)
            if ov > 0 and y >= e - 3: ends.add(nm)
            k2 += 1
        if got:
            nm, ov = got.most_common(1)[0]
            if ov >= l * 0.5 or (nm in ends and ov >= l * 0.25): who[i] = nm; sure.add(i) if nm in named else None   # the speech is most of the sentence, or ends it
    mid = collections.Counter(m.group(1) for m in re.finditer(r"[a-z] ([A-Z][a-z]+)", t))   # a name is said mid-sentence too (not "Speak", "Hear" at a verse's start)
    who = {i: nm for i, nm in who.items() if mid[nm.split()[-1]] >= 2 or nm.split()[-1] in ("LORD",)}
    cnt = collections.Counter(who.values()); root = merge(cnt); groups = collections.defaultdict(list); shown = collections.defaultdict(collections.Counter)
    for i, nm in sorted(who.items()): r = root(nm); groups[r].append(i); shown[r][nm] += 1
    keep = sorted([g for g in groups if len(groups[g]) >= MIN], key=lambda g: -len(groups[g]))[:TOP]
    for g in keep:
        disp = max(shown[g], key=lambda n: (shown[g][n], len(n))); L = groups[g]; prev = 0; enc = []; ens = []
        for x in L: enc.append(b36(x - prev)); prev = x
        prev = 0
        for x in L:
            if x in sure: ens.append(b36(x - prev)); prev = x
        out.append(k + "\t" + disp + "\t" + ",".join(enc) + "\t" + ",".join(ens))
    stat[mode] += 1; per[k] = (mode, len(who), len(S), [(max(shown[g], key=lambda n: shown[g][n]), len(groups[g])) for g in keep[:8]])
with gzip.open(OUT, "wt", encoding="utf-8", compresslevel=9) as f:
    f.write(json.dumps({"v": 2, "sure": "the fourth column: the sentences whose speaker the text names there (said X, a play's name, an attribution in scripture)", "min": MIN, "top": TOP, "books": len(per), "modes": dict(stat)}) + "\n" + "\n".join(out) + "\n")
for k, v in list(per.items())[: (999 if ONLY else 0)]: print(k, v[0], v[1], "/", v[2], v[3])
print(len(per), "books", dict(stat), len(out), "speaker lines")
