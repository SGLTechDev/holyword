import urllib.request
import json
import time

VERSES = [
    ("Isaiah", 41, 10), ("John", 14, 6), ("Lamentations", 3, 22),
    ("Hebrews", 11, 1), ("Philippians", 4, 6), ("1 Corinthians", 13, 4),
    ("Romans", 5, 8), ("Psalms", 27, 1), ("Proverbs", 3, 6),
    ("Matthew", 6, 33), ("John", 10, 10), ("2 Corinthians", 12, 9),
    ("Psalms", 34, 18), ("Romans", 12, 2), ("Deuteronomy", 31, 6),
    ("Psalms", 37, 4), ("John", 15, 5), ("Philippians", 4, 7),
    ("1 John", 4, 8), ("Ephesians", 3, 20), ("Psalms", 91, 1),
    ("Micah", 6, 8), ("James", 1, 2), ("Romans", 15, 13),
    ("Isaiah", 26, 3), ("Colossians", 3, 23), ("Psalms", 139, 14),
    ("Matthew", 5, 9), ("1 Peter", 5, 7), ("Zephaniah", 3, 17),
    ("Hebrews", 12, 1), ("Psalms", 55, 22), ("John", 16, 33),
    ("1 Corinthians", 16, 13), ("Nahum", 1, 7), ("Isaiah", 43, 2),
    ("Psalms", 16, 11), ("Proverbs", 16, 3), ("2 Chronicles", 7, 14),
    ("Habakkuk", 3, 19), ("Matthew", 19, 26), ("Psalms", 28, 7),
    ("Ephesians", 6, 10), ("Lamentations", 3, 23), ("John", 8, 32),
]

with open("verses.json") as f:
    results = json.load(f)

existing = {(v["book"], v["chapter"], v["verse"]) for v in results}

for book, chapter, verse in VERSES:
    key = (book, chapter, verse)
    if key in existing:
        print(f"  SKIP {book} {chapter}:{verse}")
        continue
    ref = f"{book}+{chapter}:{verse}".replace(" ", "+")
    url = f"https://bible-api.com/{ref}?translation=web"
    try:
        with urllib.request.urlopen(url, timeout=10) as r:
            data = json.loads(r.read())
        text = data["text"].strip().replace("\n", " ")
        results.append({"book": book, "chapter": chapter, "verse": verse, "text": text, "translation": "WEB"})
        existing.add(key)
        print(f"  OK  {book} {chapter}:{verse} — {text[:60]}...")
    except Exception as e:
        print(f"  FAIL {book} {chapter}:{verse} — {e}")
    time.sleep(2)

with open("verses.json", "w") as f:
    json.dump(results, f, indent=2, ensure_ascii=False)

print(f"\nTotal: {len(results)} verses in verses.json")
