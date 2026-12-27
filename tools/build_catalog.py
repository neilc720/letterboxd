"""Build Reelspin's poster index and ranked lists from public movie and TV data."""

import argparse
import csv
import hashlib
import io
import json
import re
import unicodedata
import zipfile
from contextlib import ExitStack
from datetime import date
from pathlib import Path


# TMDB movie IDs in chart order, July 22, 2026. Selection adapted from
# German Wikipedia contributors, CC BY-SA 4.0. See catalog/NOTICE.md.
# Refreshing artwork must not silently change the 100 films or their ranks.
TOP_100 = (
    278, 238, 155, 240, 389, 122, 424, 120, 680, 429,
    121, 13, 550, 27205, 1891, 603, 157336, 769, 510, 807,
    1585, 274, 857, 346, 497, 598, 637, 280, 105, 11,
    414419, 129, 98, 423, 496243, 12477, 539, 14537, 8587, 1422,
    244786, 1124, 73, 101, 569094, 11216, 289, 77338, 629, 68718,
    348, 567, 3082, 335, 901, 10681, 28, 77, 299536, 693134,
    85, 1368337, 324857, 582, 599, 37257, 975, 694, 914, 16869,
    679, 1163258, 12493, 299534, 489, 354912, 49026, 862, 279, 372058,
    387, 197, 128, 670, 20453, 935, 14, 517814, 872, 311,
    475557, 10193, 1892, 25237, 641, 3782, 103663, 46738, 38, 284,
)

# The chart and Letterboxd use the premiere years for Casablanca and
# Kill Bill: The Whole Bloody Affair. The dataset uses later release dates.
CHART_YEARS = {289: "1942", 414419: "2004"}

GENRES = (
    "Action", "Adventure", "Animation", "Arab Movies", "Comedy", "Crime",
    "Documentary", "Drama", "East Asian Movies", "Family", "Fantasy", "History",
    "Horror", "Indian Movies", "Music", "Mystery", "Romance", "Science Fiction",
    "Thriller", "TV Movie", "War", "Western",
)

# Country labels include the spellings in different releases of the dataset.
# Require a matching original language too, since a co-production credit alone
# would include English-language films such as The Departed.
EAST_ASIAN_COUNTRIES = {
    "China", "Hong Kong", "Hong Kong SAR China", "Japan", "Macao", "Macau",
    "Macao SAR China", "Macau SAR China", "Mongolia", "North Korea", "South Korea", "Taiwan",
}
EAST_ASIAN_LANGUAGES = {"bo", "cn", "ja", "ko", "mn", "zh"}
ASIAN_LANGUAGES = set(
    "ar as az bn bo cn dv dz fa gu he hi hy id ja jv ka kk km kn ko ks ku ky lo "
    "ml mn mr ms my ne or pa ps sa sd si ta te tg th tk tl tr ug ur uz vi zh".split()
)
ARAB_COUNTRIES = {
    "Algeria", "Bahrain", "Comoros", "Djibouti", "Egypt", "Iraq", "Jordan", "Kuwait",
    "Lebanon", "Libya", "Libyan Arab Jamahiriya", "Mauritania", "Morocco", "Oman",
    "Palestine", "Palestinian Territories", "Palestinian Territory", "State of Palestine",
    "Qatar", "Saudi Arabia", "Somalia", "Sudan", "Syria", "Syrian Arab Republic",
    "Tunisia", "United Arab Emirates", "Yemen",
}


def regional_list(row):
    language = row["original_language"]
    countries = {country.strip() for country in row["production_countries"].split(",")}
    if "India" in countries and language in ASIAN_LANGUAGES:
        return "Indian Movies"
    if language == "ar" and countries & ARAB_COUNTRIES:
        return "Arab Movies"
    if (language in EAST_ASIAN_LANGUAGES and countries & EAST_ASIAN_COUNTRIES
            and not countries & {"Turkey", "Türkiye"}):
        return "East Asian Movies"
    return None


def collect_movie(row, movies, rankings):
    ident = int(row["id"])
    votes = int(float(row["imdb_votes"] or 0))
    rating = float(row["imdb_rating"] or 0)
    tmdb_votes = float(row["vote_count"] or 0)
    genres = set()
    if (row["status"] == "Released" and float(row["runtime"] or 0) >= 60
            and votes >= 3000 and tmdb_votes >= 25 and 0 < rating <= 10):
        tags = {tag.strip() for tag in row["genres"].split(",")}
        standard = votes >= 10000 and tmdb_votes >= 250
        if "Animation" in tags:
            if standard:
                genres.add("Animation")
        else:
            if standard:
                genres.update(tags)
            # Only Arab Movies uses the lower vote minimums.
            region = regional_list(row)
            if region and (standard or region == "Arab Movies"):
                genres.add(region)
    if genres or ident in TOP_100:
        year = CHART_YEARS.get(ident, row["release_date"][:4])
        movies[ident] = row["title"], year, row["poster_path"][1:-4]
    for genre in genres.intersection(rankings):
        # Highest rating first, then the most votes and finally a stable ID.
        rankings[genre].append((-rating, -votes, ident))


def write_charts(output, version, movies, rankings):
    if len(set(TOP_100)) != 100 or len(TOP_100) != 100 or set(TOP_100) - movies.keys():
        raise ValueError("Expected 100 distinct chart films in the movie dataset.")
    genres = {}
    selected = set(TOP_100)
    for genre in GENRES:
        ids = list(dict.fromkeys(ident for _, _, ident in sorted(rankings[genre])))[:50]
        if len(ids) != 50:
            raise ValueError(f"Expected 50 distinct films for {genre}, found {len(ids)}.")
        genres[genre] = ids
        selected.update(ids)
    # Store each title and poster just once. A film can rank differently in each list.
    names = {i: movies[i][:2] for i in sorted(selected)}
    posters = {i: movies[i][2] for i in sorted(selected)}

    def lines(records):
        return ",\n".join(f'  "{key}": {json.dumps(value, ensure_ascii=False)}' for key, value in records.items())

    contents = ("// Generated by tools/build_catalog.py. Chart and film credits in catalog/NOTICE.md\n"
                f"const imdbTop100 = {json.dumps(TOP_100)};\n"
                f'const genreDate = "{version}";\n'
                f"const genreLists = {{\n{lines(genres)}\n}};\n"
                f"const chartMovies = {{\n{lines(names)}\n}};\n"
                f'PosterCatalog.register("charts", genreDate, {{\n{lines(posters)}\n}});\n')
    (output / "charts.js").write_text(contents, encoding="utf-8", newline="\n")
    # Give changed lists a fresh URL even while a browser caches charts.js.
    page = output.parent / "index.html"
    if page.is_file():
        version_id = hashlib.sha256(contents.encode("utf-8")).hexdigest()[:12]
        html = page.read_text(encoding="utf-8")
        updated = re.sub(r'src="catalog/charts\.js(?:\?v=[^"]*)?"',
                         f'src="catalog/charts.js?v={version_id}"', html)
        if html != updated:
            page.write_text(updated, encoding="utf-8", newline="\n")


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
        release = header.index("first_air_date" if show else "release_date")
        votes = header.index("vote_count")
        poster = header.index("poster_path")
        adult = header.index("adult") if "adult" in header else None
        rating = header.index("certification_us") if "certification_us" in header else None
        for row in reader:
            if len(row) != len(header) or (adult is not None and row[adult].lower() == "true"):
                continue
            if rating is not None and row[rating] in ("X", "NC-17"):
                continue
            if not re.fullmatch(r"/[a-zA-Z0-9]{12,64}\.jpg", row[poster]) or not re.match(r"^\d{4}-", row[release]):
                continue
            if float(row[votes] or 0) < (10 if show else 5):
                continue
            yield dict(zip(header, row))


def build(movies, shows, version):
    csv.field_size_limit(2**23)
    entries = {}
    chart = {}
    rankings = {genre: [] for genre in GENRES}
    for source, show in [(movies, False), (shows, True)]:
        for row in records(source, show):
            if not show:
                collect_movie(row, chart, rankings)
            year = row["first_air_date" if show else "release_date"][:4]
            name, original = ("name", "original_name") if show else ("title", "original_title")
            record = ("s" if show else "m") + row["id"], row["poster_path"][1:-4]
            for title in {normalize(row[name]), normalize(row[original])} - {""}:
                entries.setdefault(year + ":" + title, []).append(record)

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
    write_charts(output, version, chart, rankings)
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
