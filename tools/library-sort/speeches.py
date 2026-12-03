#!/usr/bin/env python3
# Readfeed 190 · speeches and transcripts for the library (Jordan, 2026-12-02: "you may add speeches as well transcripts in Readfeed texts").
# The texts are the NLTK corpora `inaugural` (every US presidential inaugural address, 1789–2025) and `state_union` (the State of the Union
# addresses and messages 1945–2006, compiled from C-SPAN by Kathleen Ahrens): works of the United States Government, in the public domain.
# Each speech becomes a work beside the books: works/<key>.txt.gzt (the heading and date lines, where the corpus has them, then the speech,
# one paragraph a line in the corpus → a blank line between paragraphs here), and speeches.json: the shelf's metadata for index.html
# (title, author, year, date, kind "speech", source). Keys: sp-<year>-<president> (inaugural), su-<year>-<president>[-n] (State of the Union),
# sp-1863-lincoln-gettysburg (the Gettysburg Address, Bliss copy, typed in: the one text here that has no corpus file behind it).
# Usage: python3 speeches.py <inaugural dir> <state_union dir> <works dir> <speeches.json>
import os, re, sys, gzip, json

INAUG, SOTU, WORKS, OUT = sys.argv[1:5]
NAMES = {  # (surname in the file name, a year range) → the president's name as the shelf gives it
 "Washington": "George Washington", "Jefferson": "Thomas Jefferson", "Madison": "James Madison", "Monroe": "James Monroe", "Jackson": "Andrew Jackson",
 "VanBuren": "Martin Van Buren", "Polk": "James K. Polk", "Taylor": "Zachary Taylor", "Pierce": "Franklin Pierce", "Buchanan": "James Buchanan",
 "Lincoln": "Abraham Lincoln", "Grant": "Ulysses S. Grant", "Hayes": "Rutherford B. Hayes", "Garfield": "James A. Garfield", "Cleveland": "Grover Cleveland",
 "McKinley": "William McKinley", "Taft": "William Howard Taft", "Wilson": "Woodrow Wilson", "Harding": "Warren G. Harding", "Coolidge": "Calvin Coolidge",
 "Hoover": "Herbert Hoover", "Truman": "Harry S. Truman", "Eisenhower": "Dwight D. Eisenhower", "Kennedy": "John F. Kennedy", "Nixon": "Richard Nixon",
 "Ford": "Gerald R. Ford", "Carter": "Jimmy Carter", "Reagan": "Ronald Reagan", "Clinton": "Bill Clinton", "Obama": "Barack Obama",
 "Trump": "Donald J. Trump", "Biden": "Joseph R. Biden", "GWBush": "George W. Bush"}
def president(surname, year):
    if surname == "Adams": return "John Adams" if year < 1820 else "John Quincy Adams"
    if surname == "Harrison": return "William Henry Harrison" if year < 1880 else "Benjamin Harrison"
    if surname == "Roosevelt": return "Theodore Roosevelt" if year < 1920 else "Franklin D. Roosevelt"
    if surname == "Johnson": return "Andrew Johnson" if year < 1900 else "Lyndon B. Johnson"
    if surname == "Bush": return "George H. W. Bush" if year < 2000 else "George W. Bush"
    return NAMES[surname]
ORD = ["First", "Second", "Third", "Fourth"]
TITLES = {  # State of the Union files whose text is another address than the annual one, or whose heading misnames it
 "1945-Truman": "Address to a Joint Session of Congress", "1946-Truman": "Message on the State of the Union and the Budget",
 "1961-Kennedy": "Special Message to the Congress on Urgent National Needs", "1963-Johnson": "Address to a Joint Session of Congress",
 "1965-Johnson-2": "The American Promise", "1973-Nixon": "State of the Union Message: Overview and Goals",
 "1981-Reagan": "Address on the Program for Economic Recovery", "1989-Bush": "Address on Administration Goals",
 "1991-Bush-2": "Address on the Cessation of the Persian Gulf Conflict", "2001-GWBush-1": "Address on Administration Goals",
 "2001-GWBush-2": "Address to a Joint Session of Congress and the American People"}
DATE = re.compile(r"\b((?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, \d{4})\b")
FIX = {"¡¦": "’", "¡§": "“", "¡¨": "”"}   # five Nixon files carry their quotes in another code page

def read(path):
    b = open(path, "rb").read()
    try: t = b.decode("utf-8")
    except UnicodeDecodeError: t = b.decode("cp1252")
    for k, v in FIX.items(): t = t.replace(k, v)
    return t.replace("\r\n", "\n").replace("\r", "\n")
def paragraphs(t):                                   # the corpus files hold one paragraph a line (some with a blank line between): each line a paragraph
    return [re.sub(r"[ \t]+", " ", ln).strip() for ln in t.split("\n") if ln.strip()]
def write(key, paras):
    with gzip.open(os.path.join(WORKS, key + ".txt.gzt"), "wt", encoding="utf-8", compresslevel=9) as f: f.write("\n\n".join(paras) + "\n")
    return sum(len(p) for p in paras)

meta = {}
files = sorted(f for f in os.listdir(INAUG) if f.endswith(".txt"))
count = {}
for f in files:
    year, sur = f[:-4].split("-", 1); who = president(sur, int(year)); count[who] = count.get(who, 0) + 1
seen = {}
for f in files:
    year, sur = f[:-4].split("-", 1); y = int(year); who = president(sur, y); seen[who] = seen.get(who, 0) + 1
    key = "sp-%s-%s" % (year, sur.lower())
    paras = paragraphs(read(os.path.join(INAUG, f)))
    title = ("%s Inaugural Address" % ORD[seen[who] - 1] if count[who] > 1 else "Inaugural Address") + " (%s)" % year
    n = write(key, paras)
    meta[key] = {"title": title, "author": who, "year": y, "kind": "speech", "series": "inaugural", "chars": n, "source": "NLTK corpus inaugural · " + f}
for f in sorted(x for x in os.listdir(SOTU) if x.endswith(".txt")):
    stem = f[:-4]; parts = stem.split("-"); year, sur = parts[0], parts[1]; y = int(year); who = president(sur, y)
    key = "su-" + stem.lower()
    paras = paragraphs(read(os.path.join(SOTU, f)))
    m = DATE.search(" ".join(paras[:3])); date = m.group(1) if m else ""
    base = TITLES.get(stem) or "State of the Union Address"
    title = base + " (" + (date if (stem in TITLES and date) else year) + ")"
    n = write(key, paras)
    meta[key] = {"title": title, "author": who, "year": y, "date": date, "kind": "speech", "series": "sotu", "chars": n, "source": "NLTK corpus state_union · " + f}
GETTYSBURG = ("Four score and seven years ago our fathers brought forth on this continent, a new nation, conceived in Liberty, and dedicated to the proposition that all men are created equal.",
 "Now we are engaged in a great civil war, testing whether that nation, or any nation so conceived and so dedicated, can long endure. We are met on a great battle-field of that war. We have come to dedicate a portion of that field, as a final resting place for those who here gave their lives that that nation might live. It is altogether fitting and proper that we should do this.",
 "But, in a larger sense, we can not dedicate—we can not consecrate—we can not hallow—this ground. The brave men, living and dead, who struggled here, have consecrated it, far above our poor power to add or detract. The world will little note, nor long remember what we say here, but it can never forget what they did here. It is for us the living, rather, to be dedicated here to the unfinished work which they who fought here have thus far so nobly advanced. It is rather for us to be here dedicated to the great task remaining before us—that from these honored dead we take increased devotion to that cause for which they gave the last full measure of devotion—that we here highly resolve that these dead shall not have died in vain—that this nation, under God, shall have a new birth of freedom—and that government of the people, by the people, for the people, shall not perish from the earth.")
n = write("sp-1863-lincoln-gettysburg", ["Address delivered at the dedication of the Soldiers’ National Cemetery at Gettysburg, Pennsylvania, November 19, 1863 (the Bliss copy)."] + list(GETTYSBURG))
meta["sp-1863-lincoln-gettysburg"] = {"title": "The Gettysburg Address (1863)", "author": "Abraham Lincoln", "year": 1863, "date": "November 19, 1863", "kind": "speech", "series": "inaugural", "chars": n, "source": "typed in: the Bliss copy"}
json.dump(meta, open(OUT, "w", encoding="utf-8"), indent=0, ensure_ascii=False)
print(len(meta), "speeches ·", sum(m["chars"] for m in meta.values()), "characters")
