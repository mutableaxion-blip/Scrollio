#!/usr/bin/env python3
"""Each OpenStax textbook's pictures put into its text, where the book puts them (round 217, Readfeed 187).

  place.py <figs json dir> <works dir> <assets figs dir> [--dry] [key ...]

For every figure that figures.py listed (<key>.figures.json), a paragraph of its own, "⟦fig 3.12⟧" (or
"⟦fig opening 3⟧", "⟦fig picture 7⟧"), goes into the book's text (<key>.txt.gzt) at the figure's own place:
after the paragraph the CNXML shows just before it, or before the one just after it. The place is found by the
words: a long block by the opening of its words and most of its words (links and math may differ between the
CNXML and the text), a short heading by the whole of it. The search is kept inside the figure's chapter and
section (from the meta's heads) and never goes backwards. A chapter's opening picture goes straight after its
"Chapter N:" heading. What no anchor finds is counted and left out.

The text's offsets move, so everything that holds them moves too: each sentence's start in <key>.units.gzt
(UTF-16 units; the first sentence after each inserted paragraph gains the paragraph's length, and every
sentence's paragraph number counts the paragraphs inserted before it), the paragraph numbers of the meta's
heads, and the starts in works/library-repeats.units.gzt for these books. Every sentence is checked to read
the same words after the move as before.

The meta's marks gain the figures, in reading order with the tables already there: the fields Readfeed's
figure layer (round 125) reads: k (photo / diagram / chart), l (its label), t, c, cr, ch, g (one gem: a symbol
guessed from the words of the picture and its caption, with four alternatives) and img (the webp files
encode.py wrote, with their size and the alt text).
"""
import bisect
import gzip
import json
import os
import re
import sys
import unicodedata

# the symbols Readfeed's gems can wear (FIGS.IDS), and the words of a picture that point to each
SYMBOLS = [
    ("line", ["line graph", "graph of", "graphs", "graph", "plotted", "plot", "trend", "slope", "versus", "vs."]),
    ("bars", ["bar graph", "bar chart", "histogram", "bars", "bar "]),
    ("pie", ["pie chart", "pie graph", "pie"]),
    ("scatter", ["scatter", "scatterplot", "data points", "correlation"]),
    ("curve", ["distribution", "bell curve", "normal curve", "curve"]),
    ("table", ["table ", "spreadsheet", "columns", "rows"]),
    ("cycle", ["cycle", "flowchart", "flow chart", "process", "steps", "loop", "feedback", "stages", "pathway", "diagram"]),
    ("map", ["map", "region", "continent", "country", "territory", "border", "geograph"]),
    ("cell", ["cell", "membrane", "tissue", "organelle", "mitochond", "chloroplast", "nucleus of the cell"]),
    ("dna", ["dna", "gene", "chromosome", "genome", "rna", "nucleotide", "helix", "allele"]),
    ("bacterium", ["bacteri", "microbe", "microorganism", "prokaryot", "e. coli"]),
    ("virus", ["virus", "viral", "viruses", "phage"]),
    ("plant", ["plant", "leaf", "leaves", "flower", "seed", "roots", "stem", "photosynth", "crop", "grass"]),
    ("tree", ["tree", "forest", "phylogen", "evolution", "ecosystem", "evolutionary", "lineage", "branch"]),
    ("sprout", ["growth", "development", "growing", "seedling", "embryo", "germinat", "larva", "sprout"]),
    ("fungus", ["fung", "mushroom", "yeast", "mold", "lichen"]),
    ("fish", ["fish", "shark", "whale", "dolphin", "coral", "ocean", "sea ", "reef", "aquatic", "marine"]),
    ("bird", ["bird", "feather", "wings", "eagle", "owl", "penguin", "finch", "duck", "chicken"]),
    ("insect", ["insect", "bee", "butterfly", "ants", "mosquito", "beetle", "moth", "spider", "wasp"]),
    ("mouse", ["mouse", "mice", "rat ", "rats", "rodent", "hamster"]),
    ("animal", ["animal", "dog", "cat ", "cats", "horse", "cow", "lion", "deer", "frog", "snake", "lizard", "mammal", "elephant", "monkey", "sheep", "pig", "wolf", "bear", "turtle", "rabbit", "zebra"]),
    ("microscope", ["micrograph", "microscop", "magnif", "stained", "scanning electron"]),
    ("person", ["person", "man ", "woman", "student", "worker", "child", "boy", "girl", "patient", "nurse", "doctor", "teacher", "scientist", "player", "athlete", "soldier", "president", "portrait of"]),
    ("brain", ["brain", "cortex", "cerebr", "hippocamp", "amygdala"]),
    ("neuron", ["neuron", "nerve", "axon", "dendrite", "neural", "spinal"]),
    ("synapse", ["synap", "neurotransmitter"]),
    ("channel", ["channel", "receptor", "pump", "transporter", "ligand", "ion channel"]),
    ("eye", ["eye", "vision", "retina", "optic", "pupil", "sight", "visual"]),
    ("ear", ["ear ", "ears", "hearing", "cochlea", "auditory", "sound"]),
    ("nose", ["nose", "smell", "olfact", "odor", "nasal"]),
    ("hand", ["hand", "finger", "arm ", "arms", "wrist", "grip", "holding", "touch"]),
    ("heart", ["heart", "cardiac", "blood", "artery", "arteries", "vein", "vessel", "pulse"]),
    ("lungs", ["lung", "breath", "respirat", "oxygen", "alveol"]),
    ("bone", ["bone", "skeleton", "skull", "joint", "spine", "vertebra", "fracture", "x-ray", "fossil"]),
    ("muscle", ["muscle", "muscular", "tendon", "contraction", "fiber"]),
    ("stomach", ["stomach", "digest", "intestin", "liver", "kidney", "organ ", "gut"]),
    ("sleep", ["sleep", "bed", "dream", "rest", "night"]),
    ("head", ["head", "skull", "helmet", "hair"]),
    ("face", ["face", "facial", "smile", "facial expression", "portrait", "mouth", "lips"]),
    ("people", ["people", "crowd", "group", "team", "family", "meeting", "audience", "students", "workers", "protest", "soldiers", "community", "couple", "friends", "children", "women", "men "]),
    ("speech", ["speech", "speaking", "talk", "conversation", "microphone", "speaker", "speak", "voice", "interview", "debate"]),
    ("atom", ["atom", "electron", "proton", "neutron", "orbital", "ion ", "ions", "isotope", "nuclear", "particle", "quantum"]),
    ("molecule", ["molecul", "compound", "bond", "chemical structure", "formula", "protein", "enzyme", "amino", "lipid", "carbon", "hydrogen", "polymer", "reaction"]),
    ("ring", ["ring", "benzene", "aromatic", "cyclic", "hexagon"]),
    ("flask", ["flask", "beaker", "laborator", "lab ", "test tube", "experiment", "solution", "chemist", "titrat", "burner", "pipette"]),
    ("crystal", ["crystal", "lattice", "mineral", "salt", "gem", "diamond", "quartz", "ice", "snow"]),
    ("flame", ["fire", "flame", "burn", "combust", "candle", "explosion", "smoke", "torch"]),
    ("drop", ["drop", "water", "liquid", "rain", "river", "lake", "fluid", "pour", "splash", "glass of"]),
    ("gas", ["gas", "vapor", "balloon", "air ", "bubble", "steam", "pressure"]),
    ("thermometer", ["thermometer", "temperature", "heat", "thermal", "warm", "cold", "cooling", "boiling", "degrees"]),
    ("wave", ["wave", "oscillat", "frequency", "wavelength", "vibrat", "pendulum", "spring", "amplitude"]),
    ("lightning", ["lightning", "electric", "voltage", "current", "circuit", "spark", "battery", "wire", "charge", "resistor", "capacitor", "power line"]),
    ("magnet", ["magnet", "compass", "coil", "solenoid"]),
    ("prism", ["prism", "light", "spectrum", "rainbow", "refract", "lens", "laser", "mirror", "optical", "reflect"]),
    ("motion", ["motion", "velocity", "accelerat", "moving", "ball", "projectile", "car ", "cars", "rocket", "trajectory", "force", "speed", "runner", "jump", "falling", "collision", "momentum", "bicycle", "train ", "airplane", "vehicle", "truck"]),
    ("gear", ["gear", "machine", "engine ", "mechanism", "tool", "pulley", "lever ", "wheel", "robot", "device", "equipment", "factory", "motor", "printer", "computer", "keyboard", "screen", "phone", "software", "app ", "window", "menu", "button"]),
    ("clock", ["clock", "time", "watch", "hour", "calendar", "schedule", "timeline", "century", "year"]),
    ("sun", ["sun", "solar", "sunlight", "sunset", "sunrise", "daylight"]),
    ("planet", ["planet", "earth", "mars", "orbit", "jupiter", "saturn", "venus", "mercury", "asteroid", "comet"]),
    ("moon", ["moon", "lunar", "eclipse", "crater"]),
    ("galaxy", ["galax", "stars", "star ", "nebula", "universe", "cosmic", "supernova", "constellation", "milky way"]),
    ("telescope", ["telescope", "observator", "satellite", "spacecraft", "space station", "astronaut", "probe"]),
    ("globe", ["globe", "world", "global", "international", "nation", "flag", "united states", "europe", "africa", "asia", "america", "trade", "market", "economy", "money", "dollar", "price", "cost", "bank", "business", "company", "office", "stock"]),
    ("mountain", ["mountain", "volcano", "landscape", "rock", "hill", "valley", "canyon", "cliff", "desert", "earthquake", "glacier", "farm", "soil", "island", "coast", "beach"]),
    ("cloud", ["cloud", "sky", "weather", "storm", "atmospher", "climate", "wind", "hurricane", "tornado", "fog"]),
]
CHART_WORDS = ["graph", "chart", "plot", "histogram", "scatter", "curve of", "distribution", "axis", "axes", "x-axis", "y-axis"]
DRAWING_WORDS = ["illustration", "diagram", "drawing", "schematic", "flowchart", "flow chart", "map ", "sketch", "cartoon", "painting", "engraving", "screenshot", "screen shot"]
PHOTO_WORDS = ["photo", "photograph", "picture of"]


def word_rx(keys):
    """One pattern for a list of keywords: each starts a word; a short one (or one ending in a space) is the whole word, plural allowed.
    "graph" must not find "photograph", "moth" not "mother", "organ " not "organization"."""
    pats = []
    for k in keys:
        whole = k.endswith(" ") or len(k.strip()) <= 4
        pats.append(r"\b" + re.escape(k.strip()) + (r"(?:s|es)?\b" if whole else ""))
    return re.compile("|".join(pats))


SYMBOL_RX = [(sym, word_rx(keys)) for sym, keys in SYMBOLS]
CHART_RX, DRAWING_RX, PHOTO_RX = word_rx(CHART_WORDS), word_rx(DRAWING_WORDS), word_rx(PHOTO_WORDS)
CHART_SYMBOLS = ["line", "bars", "pie", "scatter", "curve", "table", "cycle", "map"]
DEFAULTS = {"photo": ["photo", "people", "person", "globe", "mountain"], "drawing": ["drawing", "cycle", "map", "gear", "molecule"], "chart": ["line", "bars", "pie", "scatter", "curve"]}
D_LEN = 90                       # a gem's description: the first words of the alt text, as the first three books have it

MIN_LONG = 24                    # a block whose normalised words are shorter is a heading or a list item: matched whole
PREFIX = 16                      # the opening of a long block that the text must share
CONTAIN = 0.7                    # and the share of its words the paragraph must hold
SCAN_MAX = 600                   # a window this big or smaller is scanned whole when the opening does not match
NEAR = 6                         # a "before" anchor and an "after" anchor this close agree on the place


MARKER = re.compile(r"^\s*(?:\d+\.|[A-Za-z]\.|\d+\)|[a-z]\)|[•·\-–*])\s+")       # a list item's number or bullet, which the CNXML item lacks
LABEL_HEAD = re.compile(r"^\s*(?:Figure|Table)\s+\d+(?:\.\d+)?\s*[.:]?\s*")      # "Figure 3.7 compares…": the link's words, dropped from the CNXML block
MENTION = re.compile(r"\b(Figure|Table) (\d+\.\d+)(?!\d)")


def norm(s):
    return re.sub(r"[^a-z0-9]+", "", unicodedata.normalize("NFKC", s or "").lower())      # NFKC: "Q₃" reads q3, as the CNXML has it


def toks(s):
    return re.findall(r"[a-z0-9]+", unicodedata.normalize("NFKC", s or "").lower())


PAREN = re.compile(r"\([^()]*\)")


def variants(p):
    """The normalised paragraph, and the same without its list marker, without a leading figure label, without its parentheses."""
    out = []
    for q in (p, MARKER.sub("", p, 1)):
        for q2 in (q, LABEL_HEAD.sub("", q, 1), PAREN.sub("", q)):
            n = norm(q2)
            if n and n not in out:
                out.append(n)
    return out


def b36(n):
    if n < 0:
        raise ValueError("negative")
    s = ""
    while True:
        n, r = divmod(n, 36)
        s = "0123456789abcdefghijklmnopqrstuvwxyz"[r] + s
        if not n:
            return s


def gz_read(path):
    return gzip.open(path, "rt", encoding="utf-8").read()


def gz_write(path, s):
    tmp = path + ".part"
    with gzip.open(tmp, "wt", encoding="utf-8", compresslevel=9) as f:
        f.write(s)
    os.replace(tmp, path)


class Text:
    """A book's text by paragraphs, with its UTF-16 offsets and the word sets the anchor search needs."""

    def __init__(self, text):
        self.text = text
        self.paras = text.split("\n\n")
        self.starts = []
        o = 0
        for p in self.paras:
            self.starts.append(o)
            o += len(p) + 2
        self.astral = [i for i, c in enumerate(text) if ord(c) > 0xFFFF]     # each counts twice in UTF-16
        self.pn = [norm(p) for p in self.paras]
        self.pw = [set(toks(p)) for p in self.paras]
        self.by_prefix = {}
        self.by_norm = {}
        self.mention = {}                                  # "Figure 3.7" -> the paragraphs that name it
        for i, p in enumerate(self.paras):
            for v in variants(p):
                self._add(self.by_prefix, v[:PREFIX], i)
                self._add(self.by_norm, v, i)
            for m in MENTION.finditer(p):
                self.mention.setdefault(m.group(1) + " " + m.group(2), set()).add(i)

    @staticmethod
    def _add(d, k, i):
        l = d.setdefault(k, [])
        if not l or l[-1] != i:
            l.append(i)

    def u16(self, i):
        """The UTF-16 offset of character i."""
        return i + bisect.bisect_left(self.astral, i)


def seg16(text, t16, a, n):
    """The text between UTF-16 offsets a and a+n."""
    if t16 is None:
        return text[a:a + n]
    return t16[a * 2:(a + n) * 2].decode("utf-16-le", "ignore")


def in_window(cands, lo, hi, ok=None):
    """Those of the ascending candidates that lie in [lo, hi) and pass ok."""
    out = []
    for i in cands:
        if i < lo:
            continue
        if i >= hi:
            break
        if ok is None or ok(i):
            out.append(i)
    return out


def find_block(T, b, lo, hi, heads_at, label=None):
    """The paragraph in [lo, hi) that holds block b: of several, the one naming the figure's label, else the first; -1 if none."""
    if b["t"] in ("figure", "table"):
        return -1
    nb = norm(b["full"])
    if not nb:
        return -1
    B = set(toks(b["full"]))
    if len(nb) < MIN_LONG or len(B) < 4:
        cands = in_window(T.by_norm.get(nb, []), lo, hi)
        if not cands and b["t"] == "title" and len(nb) >= 6:              # "1.1 Physics" for the module title "Physics"
            cands = in_window([k for k in heads_at if T.pn[k].endswith(nb)], lo, hi)
    else:
        nh = norm(b["head"])
        key = (nh if len(nh) >= PREFIX else nb)[:PREFIX]
        share = lambda i: len(B & T.pw[i]) / len(B) >= CONTAIN
        cands = in_window(T.by_prefix.get(key, []), lo, hi, share)
        if not cands and hi - lo <= SCAN_MAX:                              # the opening differs (a link, a dropped word): the words decide
            cands = [k for k in range(lo, hi) if len(B & T.pw[k]) / len(B) >= 0.8 and (T.pn[k][:8] in nb or nb[:8] in T.pn[k])]
    if not cands:
        return -1
    if label and len(cands) > 1:                                           # "…shown in Figure 1.40" against "…shown in Figure 1.41"
        named = T.mention.get(label, ())
        for i in cands:
            if i in named:
                return i
    return cands[0]


def sym_scores(words):
    w = words.lower()
    sc = []
    for s, rx in SYMBOL_RX:
        n = len(rx.findall(w))
        if n:
            sc.append((n, s))
    sc.sort(key=lambda x: -x[0])
    return [s for _n, s in sc]


def kind_of(fig, exts):
    """k (what Readfeed calls the figure) and f (its stone) from the words and the file kinds."""
    words = " ".join([fig["title"], fig["caption"]] + [alt for _p, alt in fig["media"]]).lower()
    if CHART_RX.search(words):
        return "chart", "chart"
    if PHOTO_RX.search(words):
        return "photo", "photo"
    if DRAWING_RX.search(words) or all(e == ".png" for e in exts):
        return "diagram", "drawing"
    return "photo", "photo"


def gem(fig, f):
    words = " ".join([fig["title"], fig["caption"]] + [alt for _p, alt in fig["media"]])
    ranked = sym_scores(words)
    if f == "chart":
        ranked = [s for s in ranked if s in CHART_SYMBOLS] + [s for s in ranked if s not in CHART_SYMBOLS]
    pick = ranked[0] if ranked else DEFAULTS[f][0]
    alts = [pick]
    for s in ranked + DEFAULTS[f]:
        if s not in alts:
            alts.append(s)
        if len(alts) == 5:
            break
    alt0 = fig["media"][0][1] if fig["media"] else ""
    return {"s": pick, "f": f, "p": [0.5, 0.5], "d": (alt0 or fig["caption"] or fig["title"])[:D_LEN], "a": alts}


def webp_name(used, src):
    stem, ext = os.path.splitext(os.path.basename(src))
    if src in used:
        return used[src]
    name = stem
    if name in used.values():
        name = stem + "-" + ext.lstrip(".").lower()
    used[src] = name
    return name


def place_book(key, figs_dir, works, assets, dry):
    r = json.load(open(os.path.join(figs_dir, key + ".figures.json"), encoding="utf-8"))
    text = gz_read(os.path.join(works, key + ".txt.gzt"))
    if re.search(r"^⟦fig [^⟧]+⟧$", text, re.M):
        print(key, "already has its figures: left alone")
        return None
    meta = json.loads(gz_read(os.path.join(works, key + ".meta.gzt")))
    T = Text(text)
    n_par = len(T.paras)
    heads = meta["heads"]
    heads_at = sorted(h[0] for h in heads)
    # the chapters' windows, from the "Chapter N:" heads; each later level-1 head ends the one before
    chap = {}
    lvl1 = [h for h in heads if h[1] == 1]
    for k, h in enumerate(lvl1):
        m = re.match(r"Chapter (\d+)\b", h[2])
        if m and int(m.group(1)) not in chap:
            end = lvl1[k + 1][0] if k + 1 < len(lvl1) else n_par
            chap[int(m.group(1))] = (h[0], end)
    heads_sorted = sorted(heads, key=lambda h: h[0])

    def module_window(fig, cursor):
        """Where the figure's section lies in the text: its heading (level 2, then 3) inside its chapter, else the chapter."""
        ch = fig["ch"]
        lo, hi = chap.get(ch, (cursor, n_par)) if ch else (cursor, n_par)
        mt = norm(fig["mtitle"])
        if not ch and mt and len(mt) >= 3:                                   # an appendix: a head that is the module's title, ahead
            for h in heads_sorted:
                if h[0] >= cursor and norm(h[2]) == mt:
                    end = n_par
                    for h2 in heads_sorted:
                        if h2[0] > h[0] and h2[1] <= h[1]:
                            end = h2[0]
                            break
                    return h[0], end, True
        if ch and mt and mt != "introduction" and len(mt) >= 3:
            for level in (2, 3):
                for h in heads_sorted:
                    nh = norm(h[2])
                    if lo <= h[0] < hi and h[1] == level and (nh == mt or (nh.endswith(mt) and nh[:-len(mt)].isdigit())):
                        end = hi
                        for h2 in heads_sorted:
                            if h2[0] > h[0] and h2[1] <= level:
                                end = min(hi, h2[0])
                                break
                        return h[0], end, True
        return lo, hi, False

    ins = []                      # (position: before this paragraph, mk)
    cursor = 0
    prev_pos = {}                 # figure id -> the position its mark got
    how = {"prev": 0, "next": 0, "both": 0, "split": 0, "fig": 0, "table": 0, "splash": 0, "module": 0, "label": 0, "skipped": 0}
    table_lines = [i for i, p in enumerate(T.paras) if p.startswith("⟦table")]
    skipped = []
    trace = []
    # a book whose own "Figure N.M" mentions agree with the OpenStax numbering may have its figures put where they are named
    chk = r.get("check", {})
    agree = chk.get("checked", 0) >= 5 and chk.get("agree", 0) >= 0.9 * chk["checked"]

    def mentions(label, lo, hi):
        return sorted(i for i in T.mention.get(label, ()) if lo <= i < hi) if (agree and label) else []

    def nearer(a, b, label, lo, hi):
        """Of two places the anchors disagree on: the one nearer a mention of the figure's label; else the earlier (a wrong match is usually a later repeat)."""
        ms = mentions(label, lo, hi)
        if ms:
            dist = lambda p: min(min(abs(p - 1 - m), abs(p - m)) for m in ms)
            if dist(a) != dist(b):
                return a if dist(a) < dist(b) else b
        return min(a, b)

    for fig in r["figures"]:
        lo, hi, found_mod = module_window(fig, cursor)
        lo = max(lo, cursor)
        if lo > hi:
            hi = lo
        label = fig["label"] if fig["kind"] == "num" else None
        pos = -1
        pi = gi = nj = gj = -1
        if fig["kind"] == "opening" and fig["ch"] in chap:
            pos = chap[fig["ch"]][0] + 1                                     # straight after "Chapter N: …"
            # unless the first paragraph of the chapter's text is known and sits later (a teacher's note between)
            nx = [b for b in fig["next"] if b["t"] not in ("figure", "table")]
            if nx:
                j = find_block(T, nx[0], pos, hi, heads_at)
                if 0 <= j - pos <= NEAR:
                    pos = j
            how["splash"] += 1
        else:
            for b in fig["prev"]:
                if b["t"] in ("figure", "table"):
                    continue
                i = find_block(T, b, max(lo - 1, 0), hi, heads_at, label)
                if i >= 0:
                    pi, gi = i, b["gap"]
                    break
            for b in fig["next"]:
                if b["t"] in ("figure", "table"):
                    continue
                j = find_block(T, b, lo, hi, heads_at, label)
                if j >= 0:
                    nj, gj = j, b["gap"]
                    break
            if pi >= 0 and nj >= 0 and nj > pi and nj - pi <= NEAR + gi + gj:
                pos = nj if gj == 0 else min(nj, pi + 1 + gi)
                how["both"] += 1
            elif pi >= 0 and nj >= 0:                                        # the anchors disagree: one matched a repeat
                pos = nearer(pi + 1, nj, label, lo, hi)
                how["split"] += 1
            elif pi >= 0:
                pos = pi + 1
                how["prev"] += 1
            elif nj >= 0:
                pos = nj
                how["next"] += 1
            else:
                fp = fig["prev"][0] if fig["prev"] else None
                ms = mentions(label, lo, hi)
                tb = bisect.bisect_left(table_lines, lo)
                if fp and fp["t"] == "figure" and fp["id"] in prev_pos:
                    pos = prev_pos[fp["id"]]                                   # straight after the figure before it
                    how["fig"] += 1
                elif fp and fp["t"] == "table" and fp["gap"] == 0 and tb < len(table_lines) and table_lines[tb] < hi:
                    pos = table_lines[tb] + 1                                   # straight after the table before it
                    how["table"] += 1
                elif ms:
                    pos = ms[0] + 1                                             # after the first paragraph that names it
                    how["label"] += 1
                elif fig["first"] and found_mod:
                    pos = lo + 1                                                # the first thing of its section: under the heading
                    how["module"] += 1
        trace.append([fig["mk"], cursor, lo, hi, found_mod, pi, gi, nj, gj, pos])
        if pos < 0:
            how["skipped"] += 1
            skipped.append(fig["mk"])
            continue
        pos = max(cursor, min(pos, n_par))
        ins.append((pos, fig["mk"]))
        prev_pos[fig["id"]] = pos
        fig["_pos"] = pos
        cursor = pos
    # the new text and the shifts: insertions in order, each before paragraph pos (at the end: after the last)
    ins.sort(key=lambda x: x[0])                                             # stable: the figures' own order stays within a place
    out = []
    k = 0
    for i, p in enumerate(T.paras):
        while k < len(ins) and ins[k][0] == i:
            out.append(ins[k][1])
            k += 1
        out.append(p)
    tail = ""
    if k < len(ins):                                                        # after the last paragraph, before the text's final newline
        last = out.pop()
        nl = last.endswith("\n")
        out.append(last.rstrip("\n"))
        out.extend(x[1] for x in ins[k:])
        tail = "\n" if nl else ""
    new_text = "\n\n".join(out) + tail
    # offsets: an insertion before paragraph pos adds len(mk) + 2 at T.starts[pos] (UTF-16: the marks are plain)
    ins_off = []                                                            # (utf-16 offset, added length), ascending
    for pos, mk in ins:
        off = T.u16(T.starts[pos]) if pos < n_par else T.u16(len(text) - (1 if text.endswith("\n") else 0))
        ins_off.append((off, len(mk) + 2))
    offs = [o for o, _n in ins_off]
    cum = [0]
    for _o, n in ins_off:
        cum.append(cum[-1] + n)
    ins_pos = sorted(p for p, _mk in ins)

    def shift16(a):
        return a + cum[bisect.bisect_right(offs, a)]

    def shift_para(p):
        return p + bisect.bisect_right(ins_pos, p)

    # the units: each sentence's start moves, its length and its insides (relative) stay
    upath = os.path.join(works, key + ".units.gzt")
    uraw = gz_read(upath)
    uhead, ubody = uraw.split("\n", 1)
    ulines = ubody.split("\n")
    old16 = text.encode("utf-16-le") if T.astral else None
    new16 = new_text.encode("utf-16-le") if T.astral else None
    pos16 = 0
    last_new = 0
    new_lines = []
    checked = 0
    for ln in ulines:
        if not ln:
            new_lines.append(ln)
            continue
        f, rest = ln.split("|", 1)
        fld = f.split(",")
        pos16 += int(fld[0], 36)
        L = int(fld[1], 36)
        ns = shift16(pos16)
        assert seg16(text, old16, pos16, L) == seg16(new_text, new16, ns, L), (key, "a sentence changed its words", pos16, ns)
        checked += 1
        fld[0] = b36(ns - last_new)
        fld[5] = b36(shift_para(int(fld[5], 36)))
        last_new = ns
        new_lines.append(",".join(fld) + "|" + rest)
    new_units = uhead + "\n" + "\n".join(new_lines)
    # the heads move with their paragraphs
    new_heads = [[shift_para(h[0]), h[1], h[2]] for h in heads]
    new_paras = new_text.split("\n\n")
    for h, h2 in zip(heads, new_heads):
        assert new_paras[h2[0]].rstrip("\n") == T.paras[h[0]].rstrip("\n"), (key, "a heading lost its place", h)   # the last line's newline moves behind a mark put after it
    # the marks, in reading order: the tables already there (by the line each has in the text) and the figures
    line_at = {}
    for i, p in enumerate(T.paras):
        if p.startswith("⟦") and p.strip() not in line_at:
            line_at[p.strip()] = i
    order = []
    for mk, m in meta["marks"].items():
        i = line_at.get(mk)
        order.append((shift_para(i) if i is not None else 10 ** 9, 1, mk, m))
    used = {}
    n_img = 0
    for fig in r["figures"]:
        if "_pos" not in fig:
            continue
        exts = [os.path.splitext(p)[1].lower() for p, _a in fig["media"]]
        k_, f_ = kind_of(fig, exts)
        img = []
        for src, alt in fig["media"]:
            name = webp_name(used, src)
            rel = "figs/" + key + "/" + name + ".webp"
            w = h = 0
            fp = os.path.join(assets, key, name + ".webp")
            if os.path.exists(fp):
                try:
                    from PIL import Image
                    with Image.open(fp) as im:
                        w, h = im.size
                except Exception:
                    w = h = 0
            if w:
                img.append([rel, w, h, alt])
                n_img += 1
        m = {"k": k_, "l": fig["label"], "t": fig["title"], "c": fig["caption"], "cr": fig["credit"], "ch": fig["ch"], "g": [gem(fig, f_)], "img": img}
        order.append((fig["_pos"] + bisect.bisect_left(ins_pos, fig["_pos"]), 0, fig["mk"], m))
    # a figure inserted before paragraph p stands at new index p + (insertions before p); the n-th at the same p after the first
    seen_pos = {}
    keyed = []
    for idx, kind, mk, m in order:
        if kind == 0:
            n = seen_pos.get(idx, 0)
            seen_pos[idx] = n + 1
            idx += n
        keyed.append((idx, kind, mk, m))
    keyed.sort(key=lambda x: (x[0], x[1]))
    new_marks = {}
    for _idx, _k, mk, m in keyed:
        new_marks[mk] = m
    for idx, kind, mk, m in keyed:
        if kind == 0:
            assert new_paras[idx].strip() == mk, (key, "a figure's line is not where its mark says", mk, idx)   # the last line keeps the text's final newline
    meta["heads"] = new_heads
    meta["marks"] = new_marks
    stats = {"key": key, "figures": len(r["figures"]), "placed": len(ins), "skipped": skipped, "how": how, "images": n_img, "sentences": checked,
             "pos": {fig["mk"]: fig["_pos"] for fig in r["figures"] if "_pos" in fig}, "trace": trace}
    if not dry:
        gz_write(os.path.join(works, key + ".txt.gzt"), new_text)
        gz_write(upath, new_units)
        gz_write(os.path.join(works, key + ".meta.gzt"), json.dumps(meta, ensure_ascii=False, separators=(",", ":")))
    return stats, (offs, cum)


def shift_repeats(works, shifts, dry):
    """library-repeats: the sentence starts of the books that moved, moved with them."""
    path = os.path.join(works, "library-repeats.units.gzt")
    if not os.path.exists(path):
        return 0
    raw = gz_read(path)
    head, body = raw.split("\n", 1)
    H = json.loads(head)
    by_index = {}
    for k, sh in shifts.items():
        if k in H["books"]:
            by_index[H["books"].index(k)] = sh
    lines = body.split("\n")
    changed = 0
    out = []
    for ln in lines:
        if not ln:
            out.append(ln)
            continue
        parts = ln.split(";")
        new_parts = []
        touched = False
        for part in parts:
            bk, rest = part.split(".", 1)
            b = int(bk, 36)
            if b not in by_index:
                new_parts.append(part)
                continue
            offs, cum = by_index[b]
            steps = [int(x, 36) for x in rest.split(",")]
            starts = []
            at = 0
            for s in steps:
                at += s
                starts.append(at)
            new_starts = [a + cum[bisect.bisect_right(offs, a)] for a in starts]
            enc = [b36(new_starts[0])] + [b36(new_starts[i] - new_starts[i - 1]) for i in range(1, len(new_starts))]
            new_parts.append(bk + "." + ",".join(enc))
            touched = True
        out.append(";".join(new_parts))
        if touched:
            changed += 1
    if not dry:
        gz_write(path, head + "\n" + "\n".join(out))
    return changed


def main():
    args = [a for a in sys.argv[1:] if a != "--dry"]
    dry = "--dry" in sys.argv
    figs_dir, works, assets = args[:3]
    keys = args[3:] or sorted(os.path.basename(f)[: -len(".figures.json")] for f in os.listdir(figs_dir) if f.endswith(".figures.json"))
    shifts = {}
    report = []
    for key in keys:
        got = place_book(key, figs_dir, works, assets, dry)
        if not got:
            continue
        stats, sh = got
        shifts[key] = sh
        report.append(stats)
        print("%-34s figs=%4d placed=%4d skipped=%3d imgs=%4d %s" % (key, stats["figures"], stats["placed"], len(stats["skipped"]), stats["images"], stats["how"]), flush=True)
    n = shift_repeats(works, shifts, dry)
    print("library-repeats: lines moved", n)
    json.dump(report, open(os.path.join(figs_dir, "place-report.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
