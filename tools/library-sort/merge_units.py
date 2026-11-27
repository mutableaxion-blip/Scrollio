#!/usr/bin/env python3
# Readfeed 117 · after sort_units.py: one catalog for the whole library, and the library's words with their act leanings.
#   library-catalog: the act codes in order, and per book how many sentences, clauses and phrases fall in each sort.
#   library-words:   every word (with its part of speech) the books use: how often, in how many books, its three busiest books,
#                    the act its sentences lean to (with a 0-4 confidence), and the act the word itself names (promise → A3.1).
# Readfeed 120: the feed's own works (keys "rf-…", from sort_feed.py) join the catalog and the word counts. Their sentences stay out of
# the leanings (a definition's sort is set by rule, so it says nothing about the words in it), and every head word of the dictionary is
# kept in the word list, even one no book uses (_heads.json).
# Usage: python3 merge_units.py <units out dir> <works dir> <acts.json> <dest dir>
import sys, os, re, gzip, json, glob, math
from collections import Counter, defaultdict
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from closed import closed_ok                                    # Readfeed 138: the closed word classes
from held import held                                            # Readfeed 120: words never offered on their own (a ninth column, "x")

out, works, actsp, dest = sys.argv[1:5]
A = json.load(open(actsp, encoding="utf-8")); ACT_LIST = []
for a in A:
    ACT_LIST.append(a["code"])
    for s in a["subtypes"]:
        ACT_LIST.append(s["code"])
        for k in s.get("kids", []): ACT_LIST.append(k["code"])

cat = {}
for f in glob.glob(os.path.join(out, "_cat_*.json")): cat.update(json.load(open(f)))
vocab = {}
for f in glob.glob(os.path.join(out, "_vocab_*.json")):
    for k, v in json.load(open(f)).items():
        if k in vocab:
            o = vocab[k]; o[0] += v[0]; o[1] += v[1]; o[2] = sorted(o[2] + v[2], key=lambda x: -x[1])[:3]
        else: vocab[k] = v
print("books", len(cat), "word forms", len(vocab))

# the leaning: which act family the sentences holding a word belong to, against the library's own mix
WORD = re.compile(r"[A-Za-zÀ-ÖØ-öø-ÿĀ-ſ]+(?:['’][A-Za-zÀ-ÖØ-öø-ÿĀ-ſ]+)*")
fam_of = [c.split(".")[0] for c in ACT_LIST]
per = defaultdict(lambda: [0, 0, 0, 0, 0]); base = [0, 0, 0, 0, 0]
HEADS = set(json.load(open(os.path.join(out, "_heads.json")))) if os.path.exists(os.path.join(out, "_heads.json")) else set()
for key in sorted(cat):
    if key.startswith("rf-"): continue                         # the feed's own works: counted, not weighed
    try:
        lines = gzip.open(os.path.join(out, key + ".units.gzt"), "rt", encoding="utf-8").read().split("\n")[1:]
        text = gzip.open(os.path.join(works, key + ".txt.gzt"), "rt", encoding="utf-8").read()
    except FileNotFoundError: continue
    astral = any(ord(c) > 0xFFFF for c in text)
    if astral: text16 = text.encode("utf-16-le")
    pos = 0
    for ln in lines:
        s = ln.split("|", 1)[0].split(","); pos += int(s[0], 36); l = int(s[1], 36); a = int(s[2], 36) - 1; conf = int(s[3])
        if a < 0 or conf < 2: continue
        f = int(fam_of[a][1]) - 1
        seg = text16[pos * 2:(pos + l) * 2].decode("utf-16-le", "ignore") if astral else text[pos:pos + l]
        ws = set(m.group(0).lower().replace("’", "'") for m in WORD.finditer(seg))
        base[f] += len(ws)                                     # the family's share of word places, so long sentences do not tilt every word
        for w in ws: per[w][f] += 1
tot = sum(base) or 1; P = [b / tot for b in base]
print("sentences with a sure act", tot, [round(p, 3) for p in P])

NAMES = {  # words that name an act: the act they name (all their forms)
 "A1.2": "assert asserts asserted asserting assertion claim claims claimed claiming maintain maintains maintained contend contends contended affirm affirms affirmed",
 "A1.3": "describe describes described describing description",
 "A1.4": "report reports reported reporting relate relates related recount recounts recounted narrate narrated",
 "A1.5": "predict predicts predicted prediction forecast forecasts foretell foretold prophesy prophesied prophecy",
 "A1.6": "classify classified identify identifies identified",
 "A1.7": "confirm confirms confirmed affirmation agree agrees agreed",
 "A1.8": "deny denies denied denial reject rejects rejected contradict contradicted",
 "A1.9": "suppose supposes supposed speculate speculated hypothesis conjecture guess guessed",
 "A1.10": "remind reminds reminded reminder",
 "A2.1": "ask asks asked asking inquire inquired enquire enquired question questioned query",
 "A2.4": "command commands commanded order ordered orders bid bade charge charged enjoin enjoined",
 "A2.5": "beg begs begged entreat entreated implore implored beseech besought request requested plead pleaded",
 "A2.6": "suggest suggests suggested suggestion propose proposes proposed proposal",
 "A2.7": "advise advises advised advice counsel counselled recommend recommended",
 "A2.8": "invite invites invited invitation",
 "A2.9": "permit permits permitted permission allow allows allowed",
 "A2.10": "warn warns warned warning forbid forbids forbade forbidden caution cautioned",
 "A2.11": "dare dared challenge challenged defy defied",
 "A3.1": "promise promises promised promising",
 "A3.2": "offer offers offered offering",
 "A3.3": "threaten threatens threatened threat threats",
 "A3.4": "swear swears swore sworn vow vows vowed oath",
 "A3.5": "pledge pledges pledged undertake undertook",
 "A3.6": "assure assures assured guarantee guaranteed warrant warranted",
 "A3.7": "accept accepts accepted",
 "A3.8": "refuse refuses refused refusal decline declined",
 "A4.1": "thank thanks thanked thanking thankful grateful gratitude",
 "A4.2": "apologize apologise apologized apologised apology pardon forgive forgave",
 "A4.3": "congratulate congratulated congratulations",
 "A4.4": "greet greets greeted greeting welcome welcomed hail farewell adieu",
 "A4.5": "condole condolence condolences sympathize sympathise",
 "A4.6": "complain complains complained complaint blame blamed curse cursed",
 "A4.7": "praise praises praised compliment compliments complimented commend commended",
 "A4.8": "regret regrets regretted lament lamented mourn mourned alas",
 "A4.9": "boast boasts boasted brag bragged",
 "A4.10": "wish wishes wished hope hopes hoped pray prayed prayer",
 "A5.1": "appoint appointed crown crowned knight knighted ordain ordained enact enacted bequeath bequeathed",
 "A5.2": "name named christen christened baptize baptized baptise dub dubbed",
 "A5.3": "sentence sentenced condemn condemned convict convicted acquit acquitted",
 "A5.4": "declare declares declared proclaim proclaimed announce announced pronounce pronounced",
 "A5.5": "found founded establish established institute instituted consecrate consecrated",
 "A5.6": "resign resigned abdicate abdicated annul annulled revoke revoked repeal repealed dismiss dismissed",
}
NAMED = {}
for code, ws in NAMES.items():
    for w in ws.split(): NAMED.setdefault(w, code)

rows = []
for k, (n, nb, top) in vocab.items():
    w, t = k.split("\t")
    if n < 2 and nb < 2 and k not in HEADS: continue
    c = per.get(w); lean = ""; lc = 0
    if c and sum(c) >= 12:
        s = sum(c); lifts = [(c[i] / s) / P[i] if P[i] else 0 for i in range(5)]; i = max(range(5), key=lambda j: lifts[j])
        L = lifts[i]
        e = s * P[i]; z = (c[i] - e) / math.sqrt(max(1e-9, e * (1 - P[i])))   # how far past chance, in standard deviations
        if L >= 1.5 and z >= 3 and c[i] >= 6:
            lean = "A" + str(i + 1); lc = 1 if L < 2 else 2 if L < 3 else 3 if L < 5 else 4
            if s < 40 and lc > 2: lc = 2
    rows.append((w, t, n, nb, ",".join(b + ":" + str(m) for b, m in top), lean, lc, NAMED.get(w, ""), "x" if held(w) else ""))
rows.sort(key=lambda r: (-r[2], r[0]))
# Readfeed 138: the closed classes keep only their own members (closed.py): the tagger's guesses from a word's last letters
# ("forgive" as a number, "smooth" as a conjunction) leave the word list here, as Readfeed leaves them out when it reads an older list.
TOT, TOP = {}, {}
for r in rows: TOT[r[0]] = TOT.get(r[0], 0) + r[2]; TOP.setdefault(r[0], r[1])
_before = len(rows); rows = [r for r in rows if closed_ok(r[0], r[1], r[2], TOT[r[0]], TOP[r[0]])]
print("closed classes: rows left out", _before - len(rows))
os.makedirs(dest, exist_ok=True)
with gzip.open(os.path.join(dest, "library-words.units.gzt"), "wt", encoding="utf-8", compresslevel=9) as f:
    f.write(json.dumps({"v": 1, "n": len(rows), "fmt": "word\tpos\tcount\tbooks\ttop key:n,...\tlean act\tlean 0-4\tnames act\theld (x: never offered on its own)"}) + "\n")
    f.write("\n".join("\t".join(str(x) for x in r) for r in rows))
C = {"v": 1, "acts": ACT_LIST, "books": cat, "base": base}
with gzip.open(os.path.join(dest, "library-catalog.units.gzt"), "wt", encoding="utf-8", compresslevel=9) as f: f.write(json.dumps(C, separators=(",", ":")))
print("words kept", len(rows), "named", sum(1 for r in rows if r[7]), "leaning", sum(1 for r in rows if r[5]), "held", sum(1 for r in rows if r[8]))
