#!/usr/bin/env python3
# Readfeed 117 · the library sorter. Every sentence, clause and phrase of every book, with its place in the book and its sort:
#   sentences and clauses → Searle's five acts (the Weaver's own A-codes, CONFIG.ACTS), with a 0-4 confidence, a form, a clause kind;
#   phrases → noun, verb, prepositional, adjective and adverb phrases; words → a library vocabulary with counts and where each word lives.
# Rules only (no AI). Each unit points into the book's own text (UTF-16 offsets, as the app counts them), so nothing is copied.
# Usage: python3 sort_units.py <works dir> <out dir> <acts.json> [keys...]
import sys, os, re, gzip, json, time
from collections import Counter, defaultdict

ACT_LIST = []                                   # every code the Weaver knows, in order: A1, A1.1, A1.1.1, ...
def load_acts(path):
    A = json.load(open(path, encoding="utf-8"))
    for a in A:
        ACT_LIST.append(a["code"])
        for s in a["subtypes"]:
            ACT_LIST.append(s["code"])
            for k in s.get("kids", []): ACT_LIST.append(k["code"])
    return {c: i for i, c in enumerate(ACT_LIST)}

# ---------------- text into paragraphs, sentences, tokens ----------------
PARA = re.compile(r"\n[ \t]*\n")
ABBR = set("mr mrs ms dr st sr jr prof rev gen col capt lt sgt hon messrs mme mlle no vol ch chap fig vs etc viz cf ibid op esq co inc ltd bros ft mt ave pp ed eds approx dept univ i.e e.g a.m p.m".split())
SENT_END = re.compile(r"[.!?…]+[\"”’')\]]*\s+(?=[\"“‘'(\[]?[A-Z0-9])")
TOKEN = re.compile(r"[A-Za-zÀ-ÖØ-öø-ÿĀ-ſ]+(?:['’][A-Za-zÀ-ÖØ-öø-ÿĀ-ſ]+)*|\d+(?:[.,:]\d+)*|[“”\"‘’'(),;:!?.…—–-]")
HEADING = re.compile(r"^(?:THE [A-Z]+ )?(?:CHAPTER|BOOK|PART|ACT|SCENE|PSALM|CANTO|LETTER|SECTION|STAVE|VOLUME|ESSAY|LECTURE|EPISTLE|PREFACE|INTRODUCTION|CONTENTS|APPENDIX|EPILOGUE|PROLOGUE)\b|^[IVXLCDM]+\.?$|^\d+\.?$", re.I)
# Readfeed 223: the titles of the books of a scripture, which HEADING misses because its words stand only at the start ("The Book of
# Joshua", "The Gospel According to Saint Mark", "The Acts of the Apostles"): 41 of the Bible's 66 titles were sorted as sentences.
# Case matters and no stop may end the line, or "The book of Job is old." would become a heading. Used at the next sort.
BOOKTITLE = re.compile(r"^The (?:(?:First|Second|Third|Fourth|Fifth) )?(?:General )?(?:Book|Gospel|Epistle|Acts|Revelation|Song|Lamentations|Old Testament|New Testament)(?: General)? (?:of|According to)\b[^.!?;]*$")
VERSE = re.compile(r"\d{1,3}:\d{1,3}\s+")
MARK = re.compile(r"^⟦(fig|table|code) [^⟧]+⟧$")

def paragraphs(t):
    a = 0
    for m in PARA.finditer(t):
        yield from _trim(t, a, m.start()); a = m.end()
    yield from _trim(t, a, len(t))
def _trim(t, x, y):
    while x < y and t[x].isspace(): x += 1
    while y > x and t[y - 1].isspace(): y -= 1
    if y > x: yield (x, y)

def sentences(t, a, b):                          # [(start, end)] inside the paragraph [a, b)
    out, s = [], a
    for m in SENT_END.finditer(t, a, b):
        e = m.end(); core = t[s:m.start() + 1].rstrip()
        w = re.search(r"(\b[\w.]+)\.$", core)
        if w and w.group(1).lower().rstrip(".") in ABBR: continue      # Mr. Bennet, e.g. this
        if w and len(w.group(1)) == 1 and w.group(1).isupper(): continue  # initials: J. Austen
        end = e
        while end > s and t[end - 1].isspace(): end -= 1
        out.append((s, end)); s = e
    if s < b: out.append((s, b))
    fixed = []
    for x, y in out:
        v = VERSE.match(t, x, y)
        if v and v.end() < y: x = v.end()
        fixed.append((x, y))
    return fixed

# ---------------- the act rules ----------------
def R(p): return re.compile(p, re.I)
LEADQ = re.compile(r"^(?:[\s\"“‘'(\[—–-]|\d{1,3}:\d{1,3}\s)+")
TAILQ = re.compile(r"[\s\"”’')\]]+$")
AUX = r"(is|are|was|were|am|do|does|did|have|has|had|can|could|will|would|shall|should|may|might|must|need|dare|ought|isn't|aren't|wasn't|weren't|don't|doesn't|didn't|haven't|hasn't|hadn't|can't|couldn't|won't|wouldn't|shan't|shouldn't|mayn't|mustn't|art|wilt|shalt|canst|dost|hast|hath|doth|didst|wouldst|couldst|shouldst)"
WH = r"(what|who|whom|whose|which|where|when|why|how|wherefore|whither|whence)"
DECL = [(R(r"\b(i|we)\s+(do\s+)?(hereby\s+)?(name|christen|baptize|baptise|dub)\b"), "A5.2"),
        (R(r"\b(i|we)\s+(do\s+)?(hereby\s+)?(sentence|condemn|convict|acquit|absolve|pardon thee|pardon you)\b"), "A5.3"),
        (R(r"\b(i|we)\s+(do\s+)?(hereby\s+)?(declare|proclaim|announce|pronounce)\b"), "A5.4"),
        (R(r"\b(i|we)\s+(do\s+)?(hereby\s+)?(establish|ordain|institute|consecrate|found (this|a|an|the) (church|order|society|school|city|house|college|kingdom))\b"), "A5.5"),
        (R(r"\b(i|we)\s+(do\s+)?(hereby\s+)?(annul|revoke|cancel|repeal|rescind|renounce|abdicate|resign|dismiss|disown|disinherit)\b"), "A5.6"),
        (R(r"\b(i|we)\s+(do\s+)?(hereby\s+)?(appoint|crown|knight|excommunicate|bequeath|grant|enact|ordain)\b"), "A5.1"),
        (R(r"^(be it (enacted|resolved|known|ordained)|know all men by these presents|it is (hereby )?(ordered|decreed|enacted))"), "A5.1")]
COMM = [(R(r"\b(i|we)\s+(do\s+)?(solemnly\s+)?(swear|vow)\b|\bso help me\b|\bby (heaven|god|my soul|my honou?r),? (i|we)\b"), "A3.4", 4),
        (R(r"\b(i|we)\s+(do\s+)?promise\b|\b(you have|i give you) my word\b|\bon my word\b"), "A3.1", 4),
        (R(r"\b(i|we)\s+(hereby\s+)?(pledge|undertake|commit (myself|ourselves))\b"), "A3.5", 3),
        (R(r"\b(i|we)\s+(assure|guarantee|warrant)\s+(you|thee|ye)\b|\bdepend upon it\b|\byou may (depend|rely) (on|upon) (it|me)\b"), "A3.6", 3),
        (R(r"\b(or|else|otherwise),? (i|we)('ll| will| shall)\b|\b(i|we)('ll| will| shall) (kill|destroy|ruin|punish|have you|make you (pay|suffer|sorry))\b|\byou (will|shall) (pay|suffer|rue|regret) (for )?(this|it)\b"), "A3.3", 3),
        (R(r"^(shall i|may i (offer|get|fetch|bring|help)|let me (help|get|fetch|bring|carry|show|take)|i('ll| will) (get|fetch|bring|help|show|carry|take) (you|it|them|thee)|can i (help|get|do))\b|\b(i|we) (offer|am ready to|am willing to)\b"), "A3.2", 3),
        (R(r"^(i accept|agreed|done|it'?s a (bargain|bet|deal)|i('ll| will) take (it|you up)|i('ll| will) wager|i take your offer)\b"), "A3.7", 3),
        (R(r"\b(i|we)\s+(will|shall|'ll)\s+(not|never)\b|\bi refuse\b|\b(i|we) (won't|shan't)\b"), "A3.8", 2),
        (R(r"^(and |but |then )?(i|we)\s*(will|shall|'ll)\s+(?!be (glad|happy|sorry|pleased|obliged|surprised|able|there)\b)\w+"), "A3.5", 2)]
EXPR = [(R(r"\b(thank (you|thee|ye|god|heaven|heavens|goodness)|thanks\b|many thanks|i (am|was) (much |very |deeply |most |truly )?(obliged|grateful|indebted|thankful))"), "A4.1", 4),
        (R(r"^(i am (so |very |truly )?sorry if|sorry if)\b"), "A4.2.2", 3),
        (R(r"\b(i (humbly |do )?(beg your pardon|apologi[sz]e)|forgive me|pardon me|i am (so |very |truly )?sorry\b(?! for your))"), "A4.2", 3),
        (R(r"\b(i|we) (heartily |sincerely |warmly )?congratulat\w*|^congratulations\b|\bi (wish|give) you joy\b|^(well done|bravo|hurrah|huzza)\b"), "A4.3", 3),
        (R(r"^(good (morning|evening|day|night|afternoon|bye|by)|hello|hallo|how do you do|welcome|hail\b|greetings|farewell|adieu|good-?bye|god be with you|peace be (with|unto) you)"), "A4.4", 4),
        (R(r"\b(my|our) (deepest |sincere |heartfelt )?(sympathy|sympathies|condolences?)\b|\bi am (so |very )?sorry for your (loss|trouble|grief)\b"), "A4.5", 3),
        (R(r"^(how dare|what a (shame|pity|nuisance|bore)|confound|curse|plague (on|take)|damn)\b|\bi (hate|detest|cannot bear|can't bear|cannot abide|can't abide)\b"), "A4.6", 2),
        (R(r"^(how (beautiful|lovely|charming|clever|good|kind|wonderful|noble|delightful|fine|sweet)|what an? (beautiful|lovely|fine|charming|wonderful|noble|clever|sweet|delightful|excellent))\b|\byou are (so |very |most )?(kind|good|clever|beautiful|charming|noble|wise)\b"), "A4.7", 3),
        (R(r"^(alas|ah me|woe( is me)?|oh,? (dear|no|god|heavens|my god)|o (god|heavens|misery))\b|\bi (deeply )?regret\b|\bwould (to god|that) i had\b|\bi wish i had\b"), "A4.8", 3),
        (R(r"\b(i am the (best|greatest|finest|strongest|cleverest)|none (can|could|shall) (match|equal|beat) me|there is no one like me)\b"), "A4.9", 2),
        (R(r"^(if only|would that|oh that|may (god|heaven|the lord|you|thou|it|he|she|they|we)\b|god (grant|bless|save|keep|speed)|heaven (grant|bless|help))|\bi (hope|wish|trust) (that |you |it |he |she |they |we )|\bi pray (god|heaven)\b"), "A4.10", 3)]
DIR_LEX = [(R(r"\b(i|we)\s+(command|order|charge|bid|enjoin)\s+(you|thee|ye)\b"), "A2.4", 4),
           (R(r"\b(i|we)\s+(warn|caution|forbid)\s+(you|thee|ye)\b|^(beware|take care|take heed|look out|mind you don't)\b|\bthou shalt not\b|\bye shall not\b|^let no\b"), "A2.10", 3),
           (R(r"\b(i|we)\s+(beg|pray|entreat|implore|beseech|ask)\s+(you|thee|ye|of you)\b|^(please|pray|kindly|i beg)\b|\b, (please|pray)\b"), "A2.5.1", 3),
           (R(r"\b(i|we)\s+(advise|counsel|recommend)\b|\byou (should|ought to|had better|'d better)\b|\bif i were you\b|\btake my advice\b"), "A2.7", 3),
           (R(r"^(let us|let's|let me suggest)\b|\b(i|we) (suggest|propose)\b|^(how about|what about|why not)\b"), "A2.6", 3),
           (R(r"^(come (and|with|in|to|along|here|away)|join (us|me))\b|\b(i|we) (invite|beg the pleasure)\b|\bwill you (come|join|dine|stay)\b"), "A2.8", 3),
           (R(r"^(you may|you can|feel free|by all means|thou mayest)\b"), "A2.9", 2),
           (R(r"\b(i dare you|prove it|i challenge you)\b|^(try (and|to)|go on then)\b"), "A2.11", 2),
           (R(r"^(thou shalt|ye shall|you shall|you must|thou must)\b"), "A2.4", 3)]
ASR = [(R(r"^(i (think|believe|suppose|fancy|imagine|guess|daresay|dare say|reckon|should think|expect)|it seems|it appears|methinks|perhaps|probably|i am afraid)\b"), "A1.1.2", 3),
       (R(r"^(i (saw|heard|have heard|have seen|noticed|observed|am told|was told)|apparently|evidently|it is said|they say|i hear)\b"), "A1.1.3", 3),
       (R(r"\b(i (maintain|claim|insist|contend|hold|affirm|assert) that|it is (certain|clear|evident|plain|undeniable|beyond doubt) that|there (is|can be) no doubt)\b"), "A1.2", 3),
       (R(r"^((yes|yea|aye|indeed|certainly|exactly|true|precisely)[,.!;—]|quite so|of course|just so|to be sure)"), "A1.7", 3),
       (R(r"^((no|nay)[,.!;—]|not at all|by no means|it is not (true|so)|that is not (true|so)|i deny|it is false)"), "A1.8", 3),
       (R(r"^(remember that|you (will )?remember|as you know|as i (told|said)|i remind you|do not forget that|don't forget that|recollect that)\b"), "A1.10", 3),
       (R(r"^(if |suppose|supposing|it may be|it might be|maybe|possibly|it is possible)\b"), "A1.9", 2),
       (R(r"\b(will|shall|is going to|are going to) (be|come|happen|rain|fall|rise|end|die|win|lose)\b|\b(tomorrow|one day|some day|hereafter|soon) (it|he|she|they|we|you|there) (will|shall)\b"), "A1.5", 2)]
QTAG = R(r",\s*(isn't|aren't|wasn't|weren't|don't|doesn't|didn't|won't|wouldn't|can't|couldn't|shan't|shouldn't|hasn't|haven't|hadn't|is|are|was|were|do|does|did|will|would|can|could|shall|should|has|have|had|eh|right|surely)( (it|he|she|they|you|we|i|there|that|not))?\s*[?]$")
QRHET = R(r"^(who knows|who (would|could|can) (have )?(thought|believed|tell|say)|what (does|did|can) it matter|is it not (true|so|plain|clear)|how (could|can|should) (i|one|anyone|we)|what is (man|life|truth)|who am i|why (should|would) (i|we|anyone))\b")
QREQ = R(r"^(will|would|could|can|won't|wouldn't) (you|thou|ye)\b.*\b(please|kindly|be so good|be kind enough|mind|help|tell|give|let|lend|come|bring|show|do me)\b|^(would|will) you (be so good|kindly|please|mind)\b")
QSUG = R(r"^(shall we|why don't (you|we)|why not|how about|what (do you|would you) say to)\b")
QOFFER = R(r"^(shall i|may i (offer|get|fetch|bring|help))\b")
IMP_SUBJ = R(r"^(i|we|you|he|she|it|they|this|that|these|those|there|the|a|an|my|our|his|her|its|their|your|thy|one|some|all|every|each|no|not|nothing|nobody|everyone|everything)\b")
VOC = R(r"^((o|oh|ah|now|well|then|so|nay|yes|no|come|pray|sir|madam|ma'am|my (dear|lord|lady|friend|love|boy|girl|son|child))\b[,!]?\s*)+")

COND = re.compile(r"\b(if|when|whether|unless|lest|though|although|until|till)\b[^,;:.!?]{0,30}$")
QSPAN = re.compile(r"[\"“]([^\"“”]{3,})[\"”]?")
def utterance(raw, tags):
    q = [m for m in QSPAN.finditer(raw)]
    if not q: return raw, tags
    qlen = sum(len(m.group(1)) for m in q)
    if qlen >= 0.4 * len(raw.strip()):
        u = q[0].group(1).strip(); uw = set(re.findall(r"[A-Za-z']+", u)); return u, [(w, t) for w, t in tags if w in uw or not re.match(r"[A-Za-z]", w)]
    n = QSPAN.sub(" ", raw); nw = set(re.findall(r"[A-Za-z']+", n))
    return n, [(w, t) for w, t in tags if w in nw]
IMP_COMMON = set("come go let take look tell give stop wait listen hear see say do get keep leave bring make put send show try remember forgive think consider behold hark mark fear hold stay sit stand rise speak answer call fetch follow help hush hasten run read write believe trust pray beware observe imagine suppose judge turn open shut".split())

# Readfeed 126 · a second reading for first-word commands. The tagger reads a capital first word as a name ("Shut the door." → Shut/NNP,
# "Sit down." → Sit/NNP), so the bare-verb rule never sees such a command and the line is filed as a description or a fragment. When the
# first word is one of the verbs below and the tagger did not read it as a base verb, the line is tagged once more with that word in small
# letters (RETAG: the caller's tagger). A base verb there, with nothing after it that makes the word a name or a subject, is a command after
# all, one gem lower than the tagger's own finds because the two readings disagreed. Where even the second reading sees no verb ("Close the
# door.", "Wait here."), the shape of the line decides: one of the verbs, then what a command's verb is followed by (OBJ_START: the, my, me…;
# or, in a line of three words at most, a PARTICLE: down, here, away…). Verbs whose past looks like their base (PAST_SAME: "Read till
# dinner." in a diary) are left to the tagger. One-word commands need no tagger: ONE_BANG with "!" ("Stop!"), ONE_STOP with a full stop too
# ("Listen."). The verbs were chosen by reading what the second reading finds across the whole library (17,322 lines, 1,874 first words):
# the verbs that are commands there, without the names, numerals and connectives it also finds.
RETAG = None                                     # set by the caller: tagger.tag (a list of words → [(word, tag)])
IMP_MORE = set("""be have know ask add find save kill kiss spare lay compare fill drink set break describe allow cheer buy draw cut shake forget mind hide sell bid
 remove feel carry study choose pull throw hang lie explain seize regard receive bear beat lend blow fix stick fly shew understand inform build burn
 use accept seek destroy bend knock pluck lock cast learn replace restore move bow eat multiply rouse touch teach win finish assume suffer introduce
 summon examine kneel begin convert swear employ warn grasp grow serve wash wipe illustrate calculate play shove avoid strengthen catch pay rest apply
 cease declare obtain settle stir deliver discuss enjoy prove dry raise start lead honour honor forbid drive reflect satisfy cover resolve imitate
 strip release weigh dip insert hit kindle rid reserve strike rub ride deny bind condemn cancel commend loose lift heave calm watch renew withdraw pass
 empty dismiss advise search prepare produce quicken invite treat breathe divide mix resume select guide indulge seal wear chide witness hearken
 express gather hire improve repeat roll interrupt defend permit preserve sink identify surrender indicate mount saddle recite fasten distrust
 interpret acquire worship haul compose stab bestow close light love hurry awake arise depart march advance attend forbear desist repent rejoice sing
 sleep push jump dance obey confess continue proceed halt note notice pick drop wake step walk climb lower shoot pour clean dress pack hand""".split())
RESCUE = (IMP_COMMON | IMP_MORE) - {"suppose"}
ONE_BANG = set("""come go look listen stop wait hush hark run speak stay stand rise sit leave halt begone hurry behold proceed continue hold fly awake
 arise advance depart march attend forbear desist surrender repent rejoice think try remember forgive read write answer sing play drink eat sleep
 rest breathe push pull jump dance kneel obey confess repeat begin cease move turn follow watch see hear fetch""".split())
ONE_STOP = set("come go look listen stop wait hush run speak stay stand rise sit leave proceed continue begin hold think remember forgive".split())
FINITE = set("""is are was were am has had hath doth does did will would shall should can could may might must cannot can't won't wouldn't isn't wasn't
 aren't weren't hasn't hadn't doesn't didn't couldn't shouldn't shan't art wilt shalt canst dost hast""".split())
SUBJ_PRON = set("i you we they he she it thou ye".split())
OBJ_START = set("the a an this that these those my your his her our their thy thine its me him us them it thee not no all some another each every both yourself yourselves thyself".split())
PARTICLE = set("down up away back here there still quiet off out".split())
PAST_SAME = set("read set put cut let shut hit cast beat bid rid lay".split())
# a verb that is as often a noun or a name at the head of a line ("Love indeed first united provinces", "Mount Jerome", "Witness: …") is a command
# only with a command's shape after it, whatever the tagger says
NOUNISH = set("""love light close hand note notice step walk dress pack pick drop wake rest play sleep dance jump push pour clean lower use study cover strip
 pass empty calm dry loose bow bear blow burn cast catch cheer drink drive fill fix fly grasp guide hang haul heave hide hire honour honor kiss knock lead
 lie lift lock march mix mount move pay pluck pull raise reserve ride roll rouse rub saddle seal search shake shove sink stab start stick stir strike
 touch treat watch wash wear weigh win wipe witness worship set break cut spare regard swear seize sell buy serve settle feel bid""".split())
ATTEND = set("behold remember believe mark look see hark mind note know observe understand".split())   # alone before a comma they call for attention; the line's act is what follows
KNOW_NEXT = set("that thou ye then this therefore now first also thyself too further o".split())
SAVE_NEXT = set("me us him her them thy thine my your our his their the yourself yourselves thyself it this these those a an all".split())
SUBJUNCT = re.compile(r"^(be (it|that|they|he|she|we|this) |come what |suffice it )", re.I)
def rescue(tags, first, end, low, nwords):               # → (code, conf, form) for a first-word command the first reading missed, else None
    w0 = first[0]; lw0 = w0.lower()
    if RETAG is None or lw0 not in RESCUE or not w0[:1].isupper() or (len(w0) > 1 and w0.isupper()): return None   # "NOTE 4.", "LOVE STEPS IN": a label, a heading
    words = [w for w, t in tags]
    try: i0 = next(i for i, (w, t) in enumerate(tags) if w is w0 or (w == w0 and re.match(r"[A-Za-z]", w)))
    except StopIteration: return None
    t2 = RETAG(words[:i0] + [lw0] + words[i0 + 1:])
    rest = [(w, t) for w, t in t2[i0 + 1:] if re.match(r"[A-Za-z]", w)]
    after = t2[i0 + 1][0] if i0 + 1 < len(t2) else ""                                        # the very next token, a mark or a word
    if after in (":", ".") or after.startswith("."): return None                             # "Note.--This…", "Witness: …": a label
    if after == "," and lw0 in ATTEND: return None                                           # "Behold, the day cometh": the act is in what follows
    shaped = bool(rest) and after == rest[0][0] and (rest[0][0].lower() in OBJ_START or rest[0][0].lower() in PARTICLE)
    if t2[i0][1] != "VB":                                                                    # no verb seen either time: the line's shape decides
        if lw0 in PAST_SAME or not rest or after != rest[0][0]: return None
        n1 = rest[0][0].lower()
        if not (n1 in OBJ_START or (n1 in PARTICLE and nwords <= 3)): return None
    elif lw0 in NOUNISH and not shaped: return None
    if rest:
        nx, nt = rest[0]; nl = nx.lower()
        if nt in ("VBD", "VBZ", "MD") or nl in FINITE: return None                          # "Love is…", "Help came…": the word is a subject
        if len(rest) > 1 and nt in ("NN", "NNS", "NNP", "NNPS") and (rest[1][1] in ("VBD", "VBZ", "MD") or rest[1][0].lower() in FINITE): return None   # "Mark Antony came…", "Light winds blew…"
        if lw0 in ("do", "have") and nl in SUBJ_PRON: return None                            # "Do you hear…!", "Have you seen…!": asked, not told
        if lw0 == "have" and (nt in ("VBN", "VBD") or nl == "with"): return None             # "Have excused much…": a helping verb; "Have with you": I'll go with you
        if lw0 == "know" and nl not in KNOW_NEXT: return None                                # "Know them all, sir": I know them
        if lw0 == "save" and nl not in SAVE_NEXT: return None                                # "Save where some column mourns": except
        if nl == "myself": return None                                                       # "Find myself pretty well": I find myself
        if lw0 == "march" and re.search(r"\d", low): return None                             # "March the 22nd."
        if lw0 == "believe" and nl == "me": return None                                      # "Believe me, you will look back…": the act is in what follows
        if lw0 == "serve" and len(rest) > 1 and rest[1][0].lower() == "right": return None   # "Serve him right!"
        if lw0 in ("mark", "bear") and nx[:1].isupper() and nl != "i": return None           # a name: Mark Antony, Bear Creek
        if lw0 in ("see", "compare") and (nx[:1].isupper() or re.search(r"\d", low)): return None   # a reference: "See Jowett, vol. ii."
        if lw0 == "ask" and "pardon" in low[:40]: return None                                # "Ask your pardon, sir": I ask
    common = lw0 in IMP_COMMON
    return ("A2.4", 3 if end == "!" and common else 2, "i")
def classify(raw, tags):                 # → (code, conf, form)
    raw, tags = utterance(raw, tags)
    s = LEADQ.sub("", raw); s = TAILQ.sub("", s) if not s.rstrip().endswith(("?", "!", ".")) else s
    core = re.sub(r"[\"”’')\]\s]+$", "", s).strip(); low = core.lower()
    if not core: return ("", 0, "f")
    if (HEADING.match(core) or BOOKTITLE.match(core)) and len(core) < 60: return ("", 0, "h")
    nwords = len(re.findall(r"[A-Za-z]+", core))
    end = core[-1] if core else ""
    for rx, c in DECL:
        m = rx.search(low)
        if m and not COND.search(low[:m.start()]): return (c, 4 if "hereby" in low else 3, "d")
    if end == "?":
        if QTAG.search(low): return ("A2.2", 4, "q")
        if QOFFER.match(low): return ("A3.2", 2, "q")
        if QSUG.match(low): return ("A2.6", 3, "q")
        if QREQ.match(low): return ("A2.5.2", 3, "q")
        if QRHET.match(low): return ("A2.3", 2, "q")
        lw = VOC.sub("", low)
        if re.match(WH + r"\b", lw): return ("A2.1.1", 4, "q")
        if re.match(AUX + r"\b", lw): return ("A2.1.3" if re.search(r"\bor\b", lw) else "A2.1.2", 4 if not re.search(r"\bor\b", lw) else 3, "q")
        return ("A2.1", 2, "q")
    for rx, c, k in COMM:
        m = rx.search(low)
        if m and not COND.search(low[:m.start()]): return (c, k, "e" if end == "!" else "d")
    for rx, c, k in EXPR:
        if rx.search(low): return (c, k, "e" if end == "!" else "d")
    if re.match(r"^(remember that|as you know|as i (told|said) you|i remind you|recollect that)\b", low): return ("A1.10", 3, "d")
    tg0 = [t for w, t in tags if re.match(r"[A-Za-z]", w)]
    if re.match(r"^(do not|don't|never|do n't)\b", low) and len(tg0) > 2 and (tg0[1] == "VB" or tg0[2] == "VB"): return ("A2.10", 3, "i")
    for rx, c, k in DIR_LEX:
        if rx.search(low): return (c, k, "i")
    # the imperative: a bare verb first, with no subject before it (after any vocative or interjection)
    lw = VOC.sub("", low); toks = [w for w, t in tags]
    first = None
    for w, t in tags:
        if re.match(r"[A-Za-z]", w):
            if w.lower() in ("o", "oh", "ah", "now", "well", "then", "so", "nay", "yes", "no", "come", "pray", "sir", "madam") and w is toks[0]: continue
            first = (w, t); break
    if first and first[1] == "VB" and not IMP_SUBJ.match(lw) and nwords >= 2 and not SUBJUNCT.match(lw):   # Readfeed 126: "Be that as it may", "Come what may" tell no one to do anything
        common = first[0].lower() in IMP_COMMON
        return ("A2.4", 4 if end == "!" and common else 3 if (end == "!" or common) else 2, "i")
    if first and first[1] != "VB" and not IMP_SUBJ.match(lw) and nwords >= 2 and not SUBJUNCT.match(lw):   # Readfeed 126: the second reading
        r = rescue(tags, first, end, low, nwords)
        if r: return r
    if first and nwords == 1 and first[0][:1].isupper() and not first[0].isupper():          # Readfeed 126: a one-word command ("Stop!", "Listen.")
        w1 = first[0].lower()
        if end == "!" and w1 in ONE_BANG: return ("A2.4", 3, "i")
        if end == "." and w1 in ONE_STOP: return ("A2.4", 2, "i")
    for rx, c, k in ASR:
        if rx.search(low): return (c, k, "e" if end == "!" else "d")
    if end == "!": return ("A4", 1, "e")
    if nwords < 3: return ("A1", 0, "f")
    tg = [t for w, t in tags]
    has_verb = any(t.startswith("VB") or t == "MD" for t in tg)
    if not has_verb: return ("A1.3", 1, "f")
    if re.match(r"^(there (was|were|stood|lay|hung|came)|(it|he|she|they|the \w+) (was|were|seemed|looked|appeared) (a|an|very|so|quite|rather|all|too|not)?\s*\w+)", lw): return ("A1.3", 2, "d")
    if re.match(r"^(this|that|these|those|it|he|she|they|\w+) (is|are|was|were) (a|an|the) \w+", lw) and nwords <= 12: return ("A1.6", 2, "d")
    if "VBD" in tg and not re.match(r"^(i|we)\b", lw): return ("A1.4", 2, "d")
    return ("A1.1.1", 1, "d")

# ---------------- clauses and phrases from the tags ----------------
COORD = {"and", "but", "or", "nor", "yet", "so", "for"}
SUBOR = {"because", "although", "though", "if", "unless", "when", "whenever", "while", "whilst", "whereas", "since", "after", "before", "until", "till", "lest", "once", "wherever", "whereupon", "as"}
REL_T = {"WDT", "WP", "WP$"}
def is_verb(t): return t.startswith("VB") or t == "MD"

def clauses(toks):                                   # toks: [(word, tag, start, end)] → [(i0, i1, kind)]  kind: M C S R Q T
    n = len(toks); cuts = [(0, "M")]
    inq = False; qstart = None
    for i, (w, t, a, b) in enumerate(toks):
        lw = w.lower()
        if w in ("“", "\"") and not inq and i > 0: cuts.append((i, "Q")); inq = True; continue
        if w in ("”",) and inq: inq = False; cuts.append((i + 1, "T")); continue
        if i == 0: continue
        prev = toks[i - 1][0]
        if w in (";", ":") and i + 1 < n: cuts.append((i + 1, "M")); continue
        if lw in COORD and prev in (",", "—", "–", ";") and any(is_verb(x[1]) for x in toks[i + 1:i + 9]): cuts.append((i, "C")); continue
        if lw in SUBOR and t in ("IN", "RB", "WRB") and any(is_verb(x[1]) for x in toks[i + 1:i + 9]) and lw != "as" or (lw == "as" and prev == ","): cuts.append((i, "S")); continue
        if t in REL_T and prev in (",", "—") : cuts.append((i, "R")); continue
        if t == "WRB" and prev == "," and any(is_verb(x[1]) for x in toks[i + 1:i + 8]): cuts.append((i, "S")); continue
    cuts = sorted(set(cuts)); out = []
    for k, (i0, kind) in enumerate(cuts):
        i1 = cuts[k + 1][0] if k + 1 < len(cuts) else n
        while i1 > i0 and toks[i1 - 1][1] in (",", ":", ";") or (i1 > i0 and toks[i1 - 1][0] in ("—", "–", ",", ";", ":")): i1 -= 1
        while i0 < i1 and toks[i0][0] in ("“", "\"", "”", ",", "—", "–", ";", ":", "(", ")"): i0 += 1
        seg = toks[i0:i1]
        if len([x for x in seg if re.match(r"[A-Za-z]", x[0])]) >= 2 and any(is_verb(x[1]) for x in seg): out.append((i0, i1, kind))
    if len(out) <= 1: return []                      # a one-clause sentence: its clause is the sentence itself
    return out

def phrases(toks):                                   # → [(i0, i1, type)]  N V P J R, two words or more
    tg = [t for w, t, a, b in toks]; n = len(tg); out = []; i = 0
    def np_end(j):
        k = j
        while k < n and tg[k] in ("DT", "PDT", "PRP$", "POS", "CD", "WP$"): k += 1
        while k < n and tg[k] in ("JJ", "JJR", "JJS", "VBN", "VBG", "RB") and k + 1 < n and tg[k + 1] in ("JJ", "JJR", "JJS", "NN", "NNS", "NNP", "NNPS", "VBN", "VBG"): k += 1
        while k < n and tg[k] in ("JJ", "JJR", "JJS"): k += 1
        m = k
        while m < n and tg[m] in ("NN", "NNS", "NNP", "NNPS"): m += 1
        if m > k: return m
        if k > j and k < n and tg[k - 1] in ("JJ",): return None
        return None
    while i < n:
        t = tg[i]
        if t == "IN" and toks[i][0].lower() not in SUBOR | {"that"}:
            e = np_end(i + 1)
            if e: out.append((i, e, "P")); e2 = e
            if e: i = e; continue
        if t in ("DT", "PDT", "PRP$", "JJ", "JJR", "JJS", "NN", "NNS", "NNP", "NNPS", "CD"):
            e = np_end(i)
            if e and e - i >= 2: out.append((i, e, "N")); i = e; continue
        if t == "MD" or t.startswith("VB"):
            k = i
            while k < n and (tg[k] in ("MD", "RB", "TO") and k + 1 < n and (tg[k + 1].startswith("VB") or tg[k + 1] in ("RB", "MD")) or tg[k].startswith("VB")): k += 1
            if k < n and tg[k] == "RP": k += 1
            if k - i >= 2: out.append((i, k, "V")); i = k; continue
        if t in ("RB", "RBR", "RBS") and i + 1 < n and tg[i + 1] in ("JJ", "JJR", "JJS"):
            k = i + 1
            while k + 2 < n and tg[k + 1] == "CC" and tg[k + 2] in ("JJ", "JJR", "JJS"): k += 2
            out.append((i, k + 1, "J")); i = k + 1; continue
        if t in ("RB", "RBR", "RBS") and i + 1 < n and tg[i + 1] in ("RB", "RBR", "RBS"):
            k = i
            while k < n and tg[k] in ("RB", "RBR", "RBS"): k += 1
            out.append((i, k, "R")); i = k; continue
        i += 1
    return out

# ---------------- one book ----------------
def b36(x):
    if x == 0: return "0"
    s = ""; neg = x < 0; x = abs(x)
    while x: x, r = divmod(x, 36); s = "0123456789abcdefghijklmnopqrstuvwxyz"[r] + s
    return ("-" if neg else "") + s

def sort_book(key, text, tagger, ACT_IX, vocab, vocab_books):
    astral = any(ord(c) > 0xFFFF for c in text)
    if astral:                                       # the app counts in UTF-16: a running correction where a character takes two units
        extra = []; run = 0
        for c in text: extra.append(run); run += 1 if ord(c) > 0xFFFF else 0
        u16 = lambda i: i + (extra[i] if i < len(extra) else run)
    else: u16 = lambda i: i
    lines = []; cnt = {"s": Counter(), "c": Counter(), "p": Counter(), "f": Counter()}
    last = 0; book_vocab = Counter()
    for p_i, (pa, pb) in enumerate(paragraphs(text)):
        para = text[pa:pb]
        if MARK.match(para.strip()): continue
        for sa, sb in sentences(text, pa, pb):
            raw = text[sa:sb]
            if len(raw.strip()) < 2: continue
            toks = [(m.group(0), m.start() + sa, m.end() + sa) for m in TOKEN.finditer(raw)]
            if not toks: continue
            words = [w for w, a, b in toks]
            tags = tagger.tag(words) if len(words) < 400 else [(w, "NN") for w in words]
            T = [(w, t, a, b) for (w, t), (_, a, b) in zip(tags, toks)]
            for w, t in tags:
                if re.match(r"[A-Za-zÀ-ÿ]", w): lw = w.lower(); book_vocab[(lw, t[:2])] += 1
            code, conf, form = classify(raw, tags)
            ai = ACT_IX.get(code, -1)
            cnt["s"][code or "-"] += 1; cnt["f"][form] += 1
            cl = clauses(T); cparts = []
            for i0, i1, kind in cl:
                ca, cb = T[i0][2], T[i1 - 1][3]
                ccode, cconf, cform = classify(text[ca:cb], [(x[0], x[1]) for x in T[i0:i1]])
                cnt["c"][(ccode or "-")] += 1
                cparts.append(".".join([b36(u16(ca) - u16(sa)), b36(u16(cb) - u16(ca)), kind, b36(ACT_IX.get(ccode, -1) + 1), str(cconf)]))
            pparts = []
            for i0, i1, ty in phrases(T):
                pa_, pb_ = T[i0][2], T[i1 - 1][3]
                pparts.append(".".join([b36(u16(pa_) - u16(sa)), b36(u16(pb_) - u16(pa_)), ty])); cnt["p"][ty] += 1
            s16 = u16(sa)
            lines.append(",".join([b36(s16 - last), b36(u16(sb) - s16), b36(ai + 1), str(conf), form, b36(p_i)]) + "|" + ";".join(cparts) + "|" + ";".join(pparts))
            last = s16
    for (w, t), n in book_vocab.items():
        vocab[(w, t)] += n; vocab_books[(w, t)].append((n, key))
    return lines, cnt

def main():
    works, out, actsp = sys.argv[1], sys.argv[2], sys.argv[3]; keys = sys.argv[4:]
    ACT_IX = load_acts(actsp)
    os.environ.setdefault("NLTK_DATA", "/home/claude/nltk_data")
    from nltk.tag.perceptron import PerceptronTagger
    tagger = PerceptronTagger(lang="eng")
    global RETAG; RETAG = tagger.tag                 # Readfeed 126: the second reading for first-word commands
    if not keys: keys = sorted(f[:-8] for f in os.listdir(works) if f.endswith(".txt.gzt"))
    os.makedirs(out, exist_ok=True); cat = {}; vocab = Counter(); vocab_books = defaultdict(list)
    t0 = time.time()
    for k, key in enumerate(keys):
        text = gzip.open(os.path.join(works, key + ".txt.gzt"), "rt", encoding="utf-8").read()
        lines, cnt = sort_book(key, text, tagger, ACT_IX, vocab, vocab_books)
        head = json.dumps({"v": 1, "key": key, "n": len(lines), "acts": "weaver-0.13", "fmt": "s:dstart,len,act+1,conf,form,para|clauses rel,len,kind,act+1,conf;...|phrases rel,len,type;... (base36)"})
        with gzip.open(os.path.join(out, key + ".units.gzt"), "wt", encoding="utf-8", compresslevel=9) as f: f.write(head + "\n" + "\n".join(lines))
        cat[key] = {"s": dict(cnt["s"]), "c": dict(cnt["c"]), "p": dict(cnt["p"]), "f": dict(cnt["f"]), "n": len(lines)}
        if k % 10 == 0: print(k, key, len(lines), round(time.time() - t0), "s", flush=True)
    json.dump(cat, open(os.path.join(out, "_cat_" + (keys[0] if len(keys) == 1 else str(os.getpid())) + ".json"), "w"))
    vb = {}
    for (w, t), L in vocab_books.items(): L.sort(reverse=True); vb[w + "\t" + t] = [vocab[(w, t)], len(L), [[b, n] for n, b in L[:3]]]
    json.dump(vb, open(os.path.join(out, "_vocab_" + str(os.getpid()) + ".json"), "w"))
    print("done", len(keys), round(time.time() - t0), "s")

if __name__ == "__main__": main()
