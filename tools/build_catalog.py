"""Create the public poster lookup from two public datasets, never a user's CSV."""

import argparse
import csv
import io
import json
import re
import unicodedata
import zipfile
from contextlib import ExitStack
from datetime import date
from pathlib import Path


def normalize(title):
    text = unicodedata.normalize("NFKD", title.lower().replace("&", "and"))
    return "".join(c for c in text if c.isalnum())


def bucket(key):
    # Keep in sync with posters.js. Collisions are resolved by the full key.
    index = 0
    for char in key:
        index = (index * 31 + ord(char)) % 128
    return index


def records(source, show=False):
    with ExitStack() as stack:
        if zipfile.is_zipfile(source):
            archive = stack.enter_context(zipfile.ZipFile(source))
            filename = "TMDB_tv_dataset_v3.csv" if show else "TMDB_all_movies.csv"
            data = stack.enter_context(archive.open(filename))
        else:
            data = stack.enter_context(source.open("rb"))
        reader = csv.reader(io.TextIOWrapper(data, encoding="utf-8-sig", newline=""))
        header = next(reader)
        indexes = [header.index(col) for col in (
            "id", "name" if show else "title", "original_name" if show else "original_title",
            "first_air_date" if show else "release_date", "vote_count", "poster_path")]
        adult = header.index("adult") if "adult" in header else None
        rating = header.index("certification_us") if "certification_us" in header else None
        for row in reader:
            if len(row) != len(header) or (adult is not None and row[adult].lower() == "true"):
                continue
            if rating is not None and row[rating] in ("X", "NC-17"):
                continue
            ident, name, original, release, votes, path = (row[i] for i in indexes)
            if not re.fullmatch(r"/[a-zA-Z0-9]{12,64}\.jpg", path) or not re.match(r"^\d{4}-", release):
                continue
            votes = int(float(votes or 0))
            if votes < (10 if show else 5):
                continue
            for title in {normalize(name), normalize(original)} - {""}:
                yield release[:4] + ":" + title, (("s" if show else "m") + ident, path[1:-4])


def build(movies, shows, version):
    csv.field_size_limit(2**23)
    entries = {}
    for source, show in [(movies, False), (shows, True)]:
        for key, record in records(source, show):
            entries.setdefault(key, []).append(record)

    groups = [{} for _ in range(128)]
    distinct = set()
    for key, candidates in sorted(entries.items()):
        # Do not guess between unrelated releases sharing a title and year.
        if len({c[0] for c in candidates}) != 1:
            continue
        ident, path = candidates[0]
        groups[bucket(key)][key] = path
        distinct.add(ident)
    if len(distinct) < 50000:
        raise ValueError("Unexpectedly small catalog. Check both dataset schemas.")
    output = Path(__file__).resolve().parents[1] / "catalog"
    output.mkdir(exist_ok=True)
    for index, data in enumerate(groups):
        # Only numeric years, alphanumeric keys and validated path stems enter JS.
        payload = json.dumps(data, ensure_ascii=False, separators=(",\n", ":"))
        contents = ("// Reelspin modified data from Alan Vourch and asaniczka. See catalog/NOTICE.md\n"
                    f'PosterCatalog.register({index}, "{version}", {payload});\n')
        (output / f"{index}.js").write_text(contents, encoding="utf-8", newline="\n")
    print(f"Indexed {len(distinct):,} titles with {sum(map(len, groups)):,} title/year keys.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("movies", type=Path)
    parser.add_argument("shows", type=Path)
    parser.add_argument("--date", default=date.today().isoformat(), type=date.fromisoformat)
    args = parser.parse_args()
    build(args.movies, args.shows, args.date)
