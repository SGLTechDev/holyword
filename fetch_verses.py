import urllib.request
import json
import time

BOOKS = [
    ("genesis", "Genesis"), ("exodus", "Exodus"), ("leviticus", "Leviticus"),
    ("numbers", "Numbers"), ("deuteronomy", "Deuteronomy"), ("joshua", "Joshua"),
    ("judges", "Judges"), ("ruth", "Ruth"), ("1samuel", "1 Samuel"),
    ("2samuel", "2 Samuel"), ("1kings", "1 Kings"), ("2kings", "2 Kings"),
    ("1chronicles", "1 Chronicles"), ("2chronicles", "2 Chronicles"),
    ("ezra", "Ezra"), ("nehemiah", "Nehemiah"), ("esther", "Esther"),
    ("job", "Job"), ("psalms", "Psalms"), ("proverbs", "Proverbs"),
    ("ecclesiastes", "Ecclesiastes"), ("songofsolomon", "Song of Solomon"),
    ("isaiah", "Isaiah"), ("jeremiah", "Jeremiah"), ("lamentations", "Lamentations"),
    ("ezekiel", "Ezekiel"), ("daniel", "Daniel"), ("hosea", "Hosea"),
    ("joel", "Joel"), ("amos", "Amos"), ("obadiah", "Obadiah"),
    ("jonah", "Jonah"), ("micah", "Micah"), ("nahum", "Nahum"),
    ("habakkuk", "Habakkuk"), ("zephaniah", "Zephaniah"), ("haggai", "Haggai"),
    ("zechariah", "Zechariah"), ("malachi", "Malachi"), ("matthew", "Matthew"),
    ("mark", "Mark"), ("luke", "Luke"), ("john", "John"), ("acts", "Acts"),
    ("romans", "Romans"), ("1corinthians", "1 Corinthians"),
    ("2corinthians", "2 Corinthians"), ("galatians", "Galatians"),
    ("ephesians", "Ephesians"), ("philippians", "Philippians"),
    ("colossians", "Colossians"), ("1thessalonians", "1 Thessalonians"),
    ("2thessalonians", "2 Thessalonians"), ("1timothy", "1 Timothy"),
    ("2timothy", "2 Timothy"), ("titus", "Titus"), ("philemon", "Philemon"),
    ("hebrews", "Hebrews"), ("james", "James"), ("1peter", "1 Peter"),
    ("2peter", "2 Peter"), ("1john", "1 John"), ("2john", "2 John"),
    ("3john", "3 John"), ("jude", "Jude"), ("revelation", "Revelation"),
]

BASE = "https://raw.githubusercontent.com/TehShrike/world-english-bible/master/json/{}.json"

def fetch_book(slug, display_name):
    url = BASE.format(slug)
    with urllib.request.urlopen(url, timeout=15) as r:
        raw = json.loads(r.read())

    verses = {}
    for item in raw:
        if item.get("type") not in ("paragraph text", "line text", "block text"):
            continue
        ch = item["chapterNumber"]
        v = item["verseNumber"]
        key = (ch, v)
        text = item.get("value", "").strip()
        if not text:
            continue
        if key in verses:
            verses[key] += " " + text
        else:
            verses[key] = text

    results = []
    for (ch, v), text in sorted(verses.items()):
        results.append({
            "book": display_name,
            "chapter": ch,
            "verse": v,
            "text": text.strip(),
            "translation": "WEB"
        })
    return results

all_verses = []
failed = []

for slug, name in BOOKS:
    try:
        verses = fetch_book(slug, name)
        all_verses.extend(verses)
        print(f"  OK  {name:25s} {len(verses):4d} verses  (total: {len(all_verses)})")
    except Exception as e:
        failed.append((name, str(e)))
        print(f"  FAIL {name}: {e}")
    time.sleep(0.1)

print(f"\nTotal verses: {len(all_verses)}")
if failed:
    print("Failed books:", [f[0] for f in failed])

with open("verses.json", "w") as f:
    json.dump(all_verses, f, indent=2, ensure_ascii=False)

print("verses.json written.")
