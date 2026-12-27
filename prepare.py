"""Build an offline research catalogue using MTG-Jamendo metadata only."""
from pathlib import Path
import csv
import json
import urllib.request

ROOT = Path(__file__).resolve().parent
BASE = "https://raw.githubusercontent.com/MTG/mtg-jamendo-dataset/master/data/"
GROUPS = ("genre", "instrument", "mood/theme")


def read_rows(name):
    path = ROOT / "raw" / name
    if not path.exists():
        path.parent.mkdir(exist_ok=True)
        with urllib.request.urlopen(BASE + name, timeout=60) as response:
            path.write_bytes(response.read())
    with path.open(encoding="utf-8", newline="") as stream:
        rows = csv.reader(stream, delimiter="\t", quoting=csv.QUOTE_NONE)
        assert next(rows)[0] == "TRACK_ID"
        yield from rows


def build():
    names = {row[0]: row[3:5] for row in read_rows("raw.meta.tsv") if len(row) >= 5}
    tracks = []
    total = 0
    for key, artist, album, path, duration, *tags in read_rows("raw_30s_cleantags_50artists.tsv"):
        total += 1
        features = {name: [] for name in GROUPS}
        for tag in tags:
            group, value = tag.split("---", 1)
            features[group].append(value)
        if not all(features.values()) or key not in names:
            continue
        title, name = names[key]
        tracks.append(dict(id=int(key[6:]), artist=int(artist[7:]), title=title, name=name,
                           tags=list(features.values())))
    print(f"{len(tracks)}/{total} tracks, {len({r['artist'] for r in tracks})} artists")
    data = json.dumps(tracks, ensure_ascii=False, separators=(",", ":"))
    (ROOT / "catalog.js").write_text(
        "// Adapted MTG-Jamendo metadata, CC BY-NC-SA 4.0. See README.md.\n"
        "const catalog = " + data + ";\n"
        "if (typeof module !== 'undefined') module.exports = catalog;\n",
        encoding="utf-8", newline="\n")


if __name__ == "__main__":
    build()
