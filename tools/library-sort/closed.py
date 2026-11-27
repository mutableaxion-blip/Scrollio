# Readfeed 138 · the closed word classes: a guard on the tagger.
# NLTK's averaged perceptron tagger guesses a word it barely knows from the word's last letters, so a word that ends like a number,
# a conjunction or a determiner can be tagged as one: "forgive" ends like "five" (CD), "honour" like "four", "alone" like "one",
# "smooth" and "mother" like "both" and "neither" (CC), "nightfall" like "all" (DT). In a single sentence the guess is rare;
# across 700 books the rare guesses add up to rows of their own in the word list ("forgive" under numbers, in 93 books).
# The fix: the classes that are closed (numbers, conjunctions, interjections, determiners, pronouns, prepositions) keep only their
# own members. A word outside a class's list stays only where the class is the word's own most used tag, at least SHARE of its uses
# and MIN times (a member the lists forgot); numbers keep number words and figures only. Readfeed reads the same lists (UNITS.CLOSED).
import re
SHARE, MIN = 0.5, 50
NUM = re.compile(r"^(?:\d[\d,.]*|(?:(?:twenty|thirty|forty|fourty|fifty|sixty|seventy|eighty|ninety)(?:[-‐](?:one|two|three|four|five|six|seven|eight|nine))?|zero|nought|naught|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|hundred|thousand|million|billion|trillion|twoscore|threescore|fourscore))$")
CLOSED = {
 "CC": "and but or nor yet so for both either neither plus minus et whereas whilst while though although because than nay yea".split(),
 "UH": ("oh o ah aha alas lo hark hush amen farewell adieu egad ay aye yea yes no nay hurrah hurray huzza huzzah pshaw bah fie hey hi hello hullo hallo halloa "
        "holloa ha haha hah hm hmm um uh oho oops ouch alack ahem behold hist whew phew pooh tut welladay zounds forsooth gracious indeed well yeah okay ok "
        "bravo encore eh ugh yo mercy heigh heyday goodbye thanks please hurra avast ahoy alackaday gadzooks marry prithee la lawks lor golly gosh wow").split(),
 "DT": ("the a an this that these those some any no every each another all both either neither half such what whatever which whichever whatsoever "
        "many much few several enough more most less least other own yon yonder thy thine my your our their his her its whose").split(),
 "PRP": ("i me my mine myself you your yours yourself yourselves he him his himself she her hers herself it its itself we us our ours ourselves "
         "they them their theirs themselves one oneself thou thee thy thine thyself ye yourn there who whom whose what which whoever whomever "
         "whatever whichever whoso whosoever whomsoever whatsoever self 'em em 'tis 'twas tis twas twere 'twere").split(),
 "IN": ("of to in on at by for with from into onto upon about above across after against along amid amidst among amongst around as before behind "
        "below beneath beside besides between betwixt beyond but despite down during except excepting following inside like near nearer nearest "
        "next notwithstanding off out outside over past per round save since than through throughout till toward towards under underneath unlike "
        "until unto up via within without worth if whether because although though while whilst unless lest whereas that so once ere anent athwart "
        "aboard abaft afore aloft astride atop barring concerning considering opposite pending regarding respecting touching versus vs de en "
        "thro thru o' o'er ’twixt twixt overagainst albeit howbeit forasmuch inasmuch insomuch whereupon wherefore wherein whereof whereby alongside o’er ’bout 'bout".split()),
}
for t in ("PDT", "WDT", "PD", "WD"): CLOSED[t] = CLOSED["DT"]                # the word list keeps a tag's first two letters (PR, PD, WD, WP …)
for t in ("PRP$", "PR", "WP", "WP$"): CLOSED[t] = CLOSED["PRP"]
CLOSED["EX"] = ["there"]; CLOSED["TO"] = ["to"]
SETS = {k: set(w.replace("’", "'") for w in v) for k, v in CLOSED.items()}
def closed_ok(word, tag, count, total, top_tag):
    """True when the row (word, tag) may stand: open classes always; a number only when it is a number word or a figure;
    another closed class when the word is one of its members, or the class is the word's own most used tag at SHARE and MIN."""
    word = word.replace("’", "'")
    if tag == "CD": return bool(NUM.match(word))
    s = SETS.get(tag)
    if s is None: return True
    if word in s: return True
    return top_tag == tag and count >= MIN and total and count / total >= SHARE
