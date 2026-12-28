"""Coteja contenido/hsk3-level{1..6}.json con el PDF oficial del temario HSK. Solo lee.

Uso:  pdftotext -layout -enc UTF-8 oficial.pdf oficial.txt
      python scripts/cotejar-vocabulario-oficial.py oficial.txt
Cruza por palabra, no por número: la edición de octubre de 2026 reordenó las filas y cambió su numeración.
HSK 7–9 queda fuera: el texto de esas páginas sale desalineado y daría diferencias falsas.
"""
import json
import pathlib
import re
import sys
import unicodedata

sys.stdout.reconfigure(encoding="utf8")
ROOT = pathlib.Path(__file__).resolve().parent.parent / "contenido"
LEVELS = ["1", "2", "3", "4", "5", "6"]
TOTAL = 5400
# El nivel puede faltar: en alguna página pdftotext lo saca suelto al final.
ROW = re.compile(r"^\s*(\d{1,5})\s+(?:([1-7](?:-9)?)(?:[（(][^）)]*[）)])*\s+)?(\S+(?: \S+)*?)\s{2,}(\S+(?: \S+)*)")


def norm(s):
    return re.sub(r"[\s’'·]", "", unicodedata.normalize("NFC", s or "")).replace("ɡ", "g").lower()


official = {}
for page in pathlib.Path(sys.argv[1]).read_text(encoding="utf8", errors="replace").split("\f"):
    if "拼音" not in page[:400] or "词性" not in page[:400]:
        continue
    for line in page.split("\n"):
        m = ROW.match(line)
        if m and int(m[1]) <= TOTAL:
            official[int(m[1])] = (norm(m[3]), norm(m[4]), m[2])
if sorted(official) != list(range(1, TOTAL + 1)):
    sys.exit(f"Se esperaban {TOTAL} filas seguidas y se leyeron {len(official)}: revisa el formato del PDF.")

ours, moved = {}, 0
for level in LEVELS:
    for w in json.loads((ROOT / f"hsk3-level{level}.json").read_text(encoding="utf8"))["words"]:
        ours.setdefault((norm(w["sourceLabel"]), norm(w["pinyin"])), []).append(level)
        moved += official[w["sourceOrder"]][0] != norm(w["sourceLabel"])

theirs, unknown = {}, []
for zh, py, level in official.values():
    theirs.setdefault((zh, py), []).append(level)
    if level is None:
        unknown.append(zh)

for level in LEVELS:
    a = {k for k, v in ours.items() if level in v}
    b = {k for k, v in theirs.items() if level in v or None in v}
    c = {k for k, v in theirs.items() if level in v}
    print(f"HSK {level}: {len(a)} entradas nuestras; faltan {sorted(c - a)[:10]}; sobran {sorted(a - b)[:10]}")
print(f"Sin nivel legible en el texto (mirar el PDF): {unknown}")
print(f"Palabras que cambiaron de número: {moved}")
