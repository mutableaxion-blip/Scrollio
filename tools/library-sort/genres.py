# Readfeed 139: a genre for every book of the library (Jordan, 2026-11-27 10:18: "filter through genre and book on the mini Readfeed").
# The feed's quotes name a genre for the books they come from; the other books get one here, from the title and the text's own shape.
# Readfeed's genre words: scripture treatise novel poem essay "short story" memoir maxim law notebook history play lecture letter travel (+ textbook).
import gzip, json, re, sys, collections
W = "../../android/app/src/main/assets/works/"
works = {b["id"]: [b["id"], b["title"], b["author"]] for b in json.load(open(sys.argv[1] if len(sys.argv) > 1 else "books.json"))}
ent = json.load(open(sys.argv[3])) if len(sys.argv) > 3 else {}
T = [  # title (and author) words, first match wins
 ("textbook", r"\b(openstax|anatomy and physiology|chemistry 2e|behavioral neuroscience)\b"),
 ("scripture", r"\b(bible|koran|qur'?an|upanishad|bhagavad|gita|dhammapada|tao te|tao teh|analects|sutra|sutta|avesta|mahabharata|ramayana|book of mormon|talmud|psalms|gospel|vedas?|zend|granth|kalevala|edda|popol vuh|book of the dead|apocrypha|enoch|imitation of christ)\b"),
 ("play", r"\b(tragedy|comedy of|plays?\b|hamlet|macbeth|othello|king lear|romeo and juliet|midsummer|tempest|faust|doll'?s house|importance of being|pygmalion|oedipus|antigone|medea|agamemnon|prometheus bound|cyrano|tartuffe|misanthrope|the cherry orchard|the seagull|uncle vanya|hedda|peer gynt|everyman|doctor faustus)\b"),
 ("poem", r"\b(poems?|poetry|poetical|verses?|sonnets?|odes?|ballads?|lyrics|leaves of grass|iliad|odyssey|aeneid|paradise (lost|regained)|divine comedy|inferno|purgatorio|paradiso|idylls|songs? of|rubaiyat|beowulf|canterbury|faerie queene|metamorphoses|georgics|eclogues|don juan|childe harold|the prelude|in memoriam|gitanjali|the waste land|evangeline|hiawatha|the raven|kubla|rime of|prophet\b)\b"),
 ("novel", r"\b(a novel|romance|adventures? of|the mysteries of|wuthering|jane eyre|middlemarch|moby|ivanhoe|frankenstein|dracula|karamazov|karenina|war and peace|crime and punishment|idiot|emma\b|persuasion|sense and sensibility|mansfield|northanger|oliver twist|david copperfield|bleak house|little dorrit|tale of two cities|great expectations|hard times|pickwick|vanity fair|tom sawyer|huckleberry|pudd.nhead|scarlet letter|house of the seven|uncle tom|little women|anne of|secret garden|treasure island|kidnapped|jekyll|time machine|war of the worlds|invisible man|island of|looking.glass|wonderland|peter pan|wizard of|jungle book|white fang|call of the wild|sea.wolf|heart of darkness|lord jim|nostromo|madame bovary|les mis|notre.dame|three musketeers|monte cristo|don quixote|candide|gulliver|robinson crusoe|tom jones|tristram|vicar of|silas marner|mill on the floss|adam bede|daniel deronda|north and south|cranford|the moonstone|woman in white|the awakening|ethan frome|age of innocence|house of mirth|the jungle|main street|babbitt|dorian gray|siddhartha|metamorphosis|the trial|the castle|fathers and sons|dead souls|the brothers|the possessed|notes from underground|swann|herland|the yellow wallpaper|flatland|erewhon|utopia|news from nowhere|looking backward|rasselas|the red badge|my antonia|o pioneers|the virginian|a room with a view|howards end|the secret agent|the man who was thursday|kim\b|she\b|king solomon|the hound|the sign of|a study in scarlet|the lost world|the prisoner of zenda|the scarlet pimpernel|black beauty|heidi|pinocchio|bambi|the wind in the willows|the princess|beauty)\b"),
 ("letter", r"\b(letters?|epistles?|correspondence)\b"),
 ("lecture", r"\b(lectures?|sermons?|addresses|orations?|speeches)\b"),
 ("memoir", r"\b(autobiography|memoirs?|confessions|diary|journal of|recollections|reminiscences|life of|my life|narrative of the life|up from slavery|walden)\b"),
 ("travel", r"\b(travels?|voyages?|journey|expedition|tour (of|through)|across the|around the world|in the alps)\b"),
 ("history", r"\b(history|histories|chronicles?|annals|decline and fall|the war of|campaigns?|conquest|rise of|lives of the|parallel lives|commentaries on the gallic)\b"),
 ("maxim", r"\b(maxims|aphorisms|proverbs|meditations|sayings|enchiridion|thoughts\b|pens[ée]es|reflections|art of war|golden sayings)\b"),
 ("law", r"\b(constitution|declaration of|laws?\b|code of|federalist|bill of rights|magna carta|treaty|statutes?|institutes of)\b"),
 ("notebook", r"\b(notebooks?|note-?books?)\b"),
 ("short story", r"\b(stories|tales|fairy|fables?|short|sketches|dubliners|arabian nights|thousand and one)\b"),
 ("essay", r"\b(essays?|essais)\b"),
 ("treatise", r"\b(treatise|principles?|inquiry|enquiry|critique|discourse|theory|system of|origin of|elements of|wealth of|on the|of the|concerning|leviathan|republic|ethics|politics|metaphysics|logic|utilitarianism|liberty|prince\b|social contract|meno|phaedo|symposium|apology|dialogues?|organon|novum|introduction to|outline of|lessons? in|science of|philosophy|psychology|economy|relativity|evolution|beyond good|genealogy|zarathustra|will to power|varieties of)\b"),
]
def shape(t):
    t = t[:900000]; lines = [l for l in t.split("\n") if l.strip()][:8000]
    if not lines: return "treatise"
    n = len(lines); short = sum(1 for l in lines if len(l.strip()) < 55) / n
    caps = sum(1 for l in lines if re.match(r"\s*[A-Z][A-Z .']{2,}\.\s", l)) / n
    acts = len(re.findall(r"\b(ACT|SCENE) [IVX0-9]+", t)); verses = len(re.findall(r"\b\d+:\d+\b", t[:200000]))
    dia = sum(1 for l in lines if re.match(r"\s*[\"“‘]", l)) / n; opens = (t.count("“") + t.count("‘") + t.count('"') / 2) / max(1, len(t)) * 1000
    chap = len(re.findall(r"(?im)^\s*chapter\b", t))
    if verses > 400: return "scripture"
    if acts >= 6 or caps > 0.08: return "play"
    if short > 0.6 and dia < 0.05: return "poem"
    if dia > 0.06 or opens > 2.2: return "novel" if len(t) > 300000 or chap >= 8 else "short story"
    return "treatise"
out, why = {}, collections.Counter()
for k, w in works.items():
    title = (str(w[1]) + " " + str(w[2] if len(w) > 2 else "")).lower()
    if k in ent: out[k] = ent[k]; why["quotes"] += 1; continue
    g = next((g for g, rx in T if re.search(rx, title)), None)
    if not g:
        try: t = gzip.open(W + k + ".txt.gzt", "rt", encoding="utf-8", errors="ignore").read(800000)
        except Exception: t = ""
        g = shape(t); why["shape"] += 1
    else: why["title"] += 1
    out[k] = g
print(why, collections.Counter(out.values()).most_common())
json.dump(out, open(sys.argv[2] if len(sys.argv) > 2 else "genres.json", "w"), ensure_ascii=False, separators=(",", ":"))
for g in ["novel", "poem", "play", "treatise", "short story", "memoir", "essay"]:
    print(g, "|", "; ".join(works[k][1][:40] for k in list(k for k in out if out[k] == g)[:14]))
# Read by hand (Claude, from the titles): where the guess above is wrong, the book's genre.
FIX = {"novel": "62 68 78 110 122 175 209 225 242 558 601 831 840 883 940 1251 1685 1837 2034 2145 2360 2527 3836 4217 4300 4761 10002 18459 32338 58866 71865 1900 131 600 1250 64317 1941 103 18857 57426 2160",
  "short story": "23700 50133 68283 70652 1212 6087 3435 41 375 932 1064 7256 60976 14838 2148 4928 22381 45634 160 204 223 108 1661 69700 269 512 557 1429 2147 5160 16464 236 8492 1952 834 2306 18947",
  "memoir": "202 1325 1674 851 654 45631 48438 69617 52190 245",
  "travel": "2055 3176 3177 8419 9364",
  "history": "674 754 1170 2848 2850 46976 7524 22400 24518",
  "poem": "348 785 3011 45315 1151 1358 5186 2428 7409 4800 se-jesus",
  "essay": "130 147 373 386 470 608 887 1080 1293 2274 2808 3020 4507 12030 29433 35899 39827 43453 64908 27683 2162 586 8813 1887 4511 43855 14975",
  "lecture": "368 16287 16739 26716 75664 8581 16729 14474 1091",
  "letter": "921 1408",
  "scripture": "398 2526 3283 59709",
  "maxim": "972",
  "play": "2446 2542 383 7700",
  "treatise": "1177 14209 57121 27827 22542 15000 51356 19322 1497 21016 1216 15114 1750",
  "textbook": "33283", "law": "mx-cpeum"}
for g, ks in FIX.items():
    for k in ks.split():
        assert k in out, k; out[k] = g
print("after the hand read:", collections.Counter(out.values()).most_common())
json.dump(out, open(sys.argv[2] if len(sys.argv) > 2 else "genres.json", "w"), ensure_ascii=False, separators=(",", ":"))
