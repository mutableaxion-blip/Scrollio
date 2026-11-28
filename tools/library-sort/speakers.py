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
#   head: {"v":1, "min":MIN, "top":TOP, "books":n}  ·  then one line per speaker: book key \t name \t sentence numbers, each the gap from the last, in base 36, joined by ","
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
Moreover Furthermore Likewise Wherefore Whereas Except Unless Though Although Because Since While Whilst Lest Till Until Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June July August September October November December Chapter Book Part""".split())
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
    nm = re.sub(r"\s+", " ", nm).strip(); first = nm.split()[0]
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
def prose(t, P):
    sp = []; open_ = False; last = None; run = 0
    for a, b in P:
        starts = t[a:b].lstrip()[:1] in "“\""
        spans, op2 = quote_spans(t, a, b, False)
        if not spans: open_ = False; last = None; continue
        nm = attrib(outside(t, a, b, spans))
        if not nm and open_ and starts and last and run < 5: nm = last; run += 1   # a speech left open goes on into a paragraph that opens with a quotation mark
        elif nm: run = 0
        if nm: sp.extend((x, y, nm) for x, y in spans)
        open_ = op2 and bool(nm); last = nm if open_ else None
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
        if i in by: cur, e = by[i]; run = 0; sp.append((e, b, cur)); continue
        s = t[a:b].lstrip()
        if not cur or s[:1] in "[(" or re.match(r"(?:ACT|Act|SCENE|Scene|Enter|Exit|Exeunt)\b", s) or run >= 6: cur = None if (not s[:1] or s[:1] in "[(" or re.match(r"(?:ACT|Act|SCENE|Scene)\b", s)) else cur; 
        if cur and run < 6 and s[:1] not in "[(": sp.append((a, b, cur)); run += 1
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
                if who and (who.split()[0] not in STOP or who == "God"): speaker = who; run = 0; sp.append((va + att.end(), vb, who)); continue
            if say:                                             # "…, saying, …": the one named in the clause before, or "he" (the last named as acting), else nobody known
                pre = re.split(r"[.;:]", v[:say.start()])[-1]; nm = [x for x in re.findall(r"\b(?:the LORD God|the LORD|God|Jesus|[A-Z][a-z]+)\b", pre) if x not in STOP]
                who = nm[0] if nm else (actor if re.search(r"\bhe\b", pre) and actor and actor not in STOP else None)
                if who: speaker = LORDS.get(who, who); run = 0; sp.append((va + say.end(), vb, speaker)); continue
                speaker = None; continue
            vs = v.lstrip(); run += 1
            if speaker and run <= 60 and not S_TELL.match(vs) and not vs.startswith("(") and (not S_CONJ.match(vs) or S_YOU.search(vs)): sp.append((va, vb, speaker))   # a verse that turns to telling ends the speech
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
    sp.sort(); who = {}; j = 0
    for i, (a, l) in enumerate(S):               # a sentence meets a speech
        e = a + l
        while j < len(sp) and sp[j][1] <= a: j += 1
        k2 = j; got = collections.Counter(); ends = set()
        while k2 < len(sp) and sp[k2][0] < e:
            x, y, nm = sp[k2]; ov = min(e, y) - max(a, x)
            if ov > 0: got[nm] += ov
            if ov > 0 and y >= e - 3: ends.add(nm)
            k2 += 1
        if got:
            nm, ov = got.most_common(1)[0]
            if ov >= l * 0.5 or (nm in ends and ov >= l * 0.25): who[i] = nm   # the speech is most of the sentence, or ends it
    mid = collections.Counter(m.group(1) for m in re.finditer(r"[a-z] ([A-Z][a-z]+)", t))   # a name is said mid-sentence too (not "Speak", "Hear" at a verse's start)
    who = {i: nm for i, nm in who.items() if mid[nm.split()[-1]] >= 2 or nm.split()[-1] in ("LORD",)}
    cnt = collections.Counter(who.values()); root = merge(cnt); groups = collections.defaultdict(list); shown = collections.defaultdict(collections.Counter)
    for i, nm in sorted(who.items()): r = root(nm); groups[r].append(i); shown[r][nm] += 1
    keep = sorted([g for g in groups if len(groups[g]) >= MIN], key=lambda g: -len(groups[g]))[:TOP]
    for g in keep:
        disp = max(shown[g], key=lambda n: (shown[g][n], len(n))); L = groups[g]; prev = 0; enc = []
        for x in L: enc.append(b36(x - prev)); prev = x
        out.append(k + "\t" + disp + "\t" + ",".join(enc))
    stat[mode] += 1; per[k] = (mode, len(who), len(S), [(max(shown[g], key=lambda n: shown[g][n]), len(groups[g])) for g in keep[:8]])
with gzip.open(OUT, "wt", encoding="utf-8", compresslevel=9) as f:
    f.write(json.dumps({"v": 1, "min": MIN, "top": TOP, "books": len(per), "modes": dict(stat)}) + "\n" + "\n".join(out) + "\n")
for k, v in list(per.items())[: (999 if ONLY else 0)]: print(k, v[0], v[1], "/", v[2], v[3])
print(len(per), "books", dict(stat), len(out), "speaker lines")
