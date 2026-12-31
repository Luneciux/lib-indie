"""Confere se cada palavra de src/lib/bible-words.ts está mesmo no versículo original.

Baixe e abra, cada um na sua pasta:
  https://ebible.org/Scriptures/hbo_usfm.zip e https://ebible.org/Scriptures/grctr_usfm.zip
e rode: python3 -I scripts/palavras.py <pasta hbo> <pasta grctr>
"""
import re, sys, unicodedata
from pathlib import Path

IDS = "gn ex lv nm dt js jz rt 1sm 2sm 1rs 2rs 1cr 2cr ed ne et jo sl pv ec ct is jr lm ez dn os jl am ob jn mq na hc sf ag zc ml mt mc lc joao at rm 1co 2co gl ef fp cl 1ts 2ts 1tm 2tm tt fm hb tg 1pe 2pe 1jo 2jo 3jo jd ap".split()
# A numeração hebraica é outra em alguns lugares.
MOVED = {"sl 22.1": (22, 2), "sl 51.10": (51, 12), "is 9.6": (9, 5), "os 2.16": (2, 18), "jl 2.28": (3, 1), "jn 1.17": (2, 1), "mq 5.2": (5, 1)}

def bare(s):
    s = "".join(c for c in unicodedata.normalize("NFD", s) if not unicodedata.combining(c) and c != "\u034f")
    return s.replace("־", " ").lower().replace("ς", "σ")

def verses(path):
    out = {}
    text = re.sub(r"\\(f|x) .*?\\\1\*", "", path.read_text(encoding="utf-8"), flags=re.S)
    for part in re.split(r"\\c ", text)[1:]:
        chapter = int(re.match(r"\d+", part)[0])
        for m in re.finditer(r"\\v (\d+)\s(.*?)(?=\\v |\Z)", part, re.S):
            plain = re.sub(r"\|[^\\]*", "", m[2])
            out[chapter, int(m[1])] = " ".join(re.sub(r"\\\+?[a-z]+\d*\*?", " ", plain).split())
    return out

hebrew = sorted(p for p in Path(sys.argv[1]).glob("*.usfm") if re.match(r"(0[2-9]|[1-4]\d)-", p.name))
greek = sorted(p for p in Path(sys.argv[2]).glob("*.usfm") if "INT" not in p.name)
assert (len(hebrew), len(greek)) == (39, 27)
source = dict(zip(IDS, hebrew + greek))
rows = re.findall(r'^  \["(\S+) (\d+)\.(\d+)", "[^"]*", "(\w)", "[^"]*", "[^"]*", "([^"]*)"', Path("src/lib/bible-words.ts").read_text(encoding="utf-8"), re.M)
wrong = 0
for book, c, v, lang, form in rows:
    text = verses(source[book]).get(MOVED.get(f"{book} {c}.{v}", (int(c), int(v))), "")
    # O hebraico pode escrever a mesma palavra com ou sem as letras de vogal: só vale a grafia do texto.
    if not re.search(rf"(?<!\w){re.escape(bare(form))}(?!\w)", bare(text)):
        wrong += 1
        print(book, f"{c}.{v}", form, "|", bare(text))
print(len(rows), "palavras,", wrong, "sem achar")
