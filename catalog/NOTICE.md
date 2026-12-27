# Poster index and chart credits

## IMDb Top 100

The IMDb Top 100 selection and order in `charts.js` and `tools/build_catalog.py` are adapted from the first 100 entries in the July 22, 2026 chart in [IMDb Top 250 Movies](https://de.wikipedia.org/w/index.php?title=IMDb_Top_250_Movies&oldid=273064319) by German Wikipedia contributors. The adapted selection and ranking are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Reelspin matched the entries to TMDB movie IDs, English titles and poster paths using Alan Vourch’s dataset below. Release years follow the chart, including the earlier premieres of *Casablanca* and *Kill Bill: The Whole Bloody Affair*.

## Top 50 lists

Reelspin computes these rankings from Alan Vourch’s [TMDB and IMDb movie dataset](https://www.kaggle.com/datasets/alanvourch/tmdb-movies-daily-updates) when the catalog is built. The 19 genre lists follow TMDB genre tags. Films tagged **Animation** qualify only for the Animation list, even if they fall outside its top 50. This filter applies to all other Top 50 lists, including the two regional lists.

The two regional lists require both an Asian production country and an Asian original language. **Indian Movies** includes eligible films that list India as a production country, including co-productions. **Asian Movies** covers the remaining eligible films. The [country and language filters](../tools/build_catalog.py) apply only to these two lists.

Eligible entries in the movie poster catalog must be released, run at least 60 minutes and have at least 10,000 IMDb votes and 250 TMDB votes. Each list takes the 50 highest IMDb ratings, breaking ties by higher IMDb vote count and then lower TMDB ID. A film may appear once per qualifying list. The date beside a genre is the catalog build date.

## Poster data

Reelspin adapted two public datasets into a split lookup table of normalized titles, release years and TMDB poster path stems. It omits ambiguous matches, most other fields, and entries with very few votes. It includes English and original titles where available.

- [The Ultimate 1Million Movies Dataset (TMDB + IMDb)](https://www.kaggle.com/datasets/alanvourch/tmdb-movies-daily-updates) by Alan Vourch, distributed under the [Apache License 2.0](../assets/catalog-LICENSE.txt).
- [Full TMDb TV Shows Dataset](https://www.kaggle.com/datasets/asaniczka/full-tmdb-tv-shows-dataset-2023-150k-shows) by asaniczka, made available under the [Open Data Commons Attribution License 1.0](https://opendatacommons.org/licenses/by/1-0/).

These licenses cover the respective datasets. Poster images are served by [TMDB](https://www.themoviedb.org/) and belong to their respective owners. The image files are not in the catalog. This website uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.

The TMDB logo comes from [TMDB’s official attribution assets](https://www.themoviedb.org/about/logos-attribution). The notice and logo appear in the site's How it works dialog.
