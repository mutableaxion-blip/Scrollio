# Readfeed 120 · words the Weaver never offers on their own (Jordan's standing rule: sexual, vulgar and slur content stays out of
# offered words). It grows from the test the Weaver's word alternatives were built with (weave/gen_words.py): a short list of words
# never offered even in a plain sense, and WordNet's own marks. A word is held when
#   · it is on the NEVER list, or begins with one of its unmistakable stems (STEMS), or is one of the slurs WordNet lists under a
#     plainer first sense (ALSO); or
#   · every sense of it is a marked sense: a usage mark of ethnic slur, vulgarism, obscenity, disparagement, derogation or profanity,
#     or a definition that speaks of the act or the anatomy outright (DEF); or
#   · its first, commonest sense carries one of those usage marks.
# So "boy", "tool", "bull", "chastity", "adultery", "lust" and the biology of a textbook stay; the slurs and the vulgar words go.
# This holds a word back from the WORD rows and list only, and a dictionary entry back from the Weaver (an entry stands alone, with
# no book around it). The books' own sentences, clauses and phrases are the books' words and stay exactly as written.
import os, re
os.environ.setdefault("NLTK_DATA", "/home/claude/nltk_data")
from nltk.corpus import wordnet as wn
NEVER = set('arse ass bum butt fanny tit tits prick screw shag hump bitch bastard whore slut crap piss shit damn bloody bugger booty boob boobs knockers jugs cock dick pussy twat wank'.split())
STEMS = ('whore', 'shit', 'slut', 'piss', 'fuck', 'bitch', 'nigg', 'cunt', 'wank', 'twat', 'bugger')
ALSO = set('coon coons kaffir kaffirs kafir kafirs squaw squaws'.split())
MARKS = {'ethnic_slur', 'vulgarism', 'obscenity', 'disparagement', 'derogation', 'profanity'}
DEF = re.compile(r"\b(intercourse|copulat\w*|coit\w+|genital\w*|pornograph\w*|prostitut\w*|masturbat\w*|erotic\w*|lewd\w*|obscen\w*|vulgar\w*|ejaculat\w*|orgasm\w*|"
                 r"sexual (activity|act|acts|arousal|desire|urge|pleasure|gratification|excitement|organ|organs|practice|practices|partner|partners)|sexually (arous|excit|attract|promiscu)\w*|"
                 r"ethnic slur|offensive (term|name|word)s?|term of (abuse|contempt)|(derogatory|disparaging) (term|name|word)s?)\b", re.I)
def doms(s):
    try: return {d.name().split('.')[0] for d in s.usage_domains()}
    except Exception: return set()
def marked(s): return bool(doms(s) & MARKS)
def bad(s): return marked(s) or bool(DEF.search(s.definition()))
_memo = {}
def held(w):
    w = w.lower().replace("’", "'")
    if w in _memo: return _memo[w]
    r = w in NEVER or w in ALSO or w.startswith(STEMS) or (w.endswith("s") and w[:-1] in NEVER) or (w.endswith("es") and w[:-2] in NEVER)
    if not r and re.fullmatch(r"[a-z][a-z'-]*", w):
        ss = wn.synsets(w)
        if ss: r = all(bad(s) for s in ss) or marked(ss[0])
    _memo[w] = r; return r
def held_gloss(gloss): return bool(DEF.search(gloss))
if __name__ == "__main__":
    import sys
    for w in sys.argv[1:]: print(w, held(w))
