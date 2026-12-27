# Poster index and chart credits

## IMDb Top 100

The IMDb Top 100 selection and order in `charts.js` and `tools/build_catalog.py` are adapted from the first 100 entries in the July 22, 2026 chart in [IMDb Top 250 Movies](https://de.wikipedia.org/w/index.php?title=IMDb_Top_250_Movies&oldid=273064319) by German Wikipedia contributors. The adapted selection and ranking are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Reelspin matched the entries to TMDB movie IDs, English titles and poster paths using Alan Vourch’s dataset below. Release years follow the chart, including the earlier premieres of *Casablanca* and *Kill Bill: The Whole Bloody Affair*.

## Top 50 lists

Reelspin computes these rankings from Alan Vourch’s [TMDB and IMDb movie dataset](https://www.kaggle.com/datasets/alanvourch/tmdb-movies-daily-updates) when the catalog is built. The 19 genre lists follow TMDB genre tags. Films tagged **Animation** qualify only for the Animation list, even if they fall outside its top 50.

Each film can enter at most one regional list. The [builder](../tools/build_catalog.py) checks the original language and production countries in the following order.

- **Indian Movies** includes qualifying Asian-language films with an Indian production credit, including co-productions.
- **Arab Movies** covers Arabic-language films with a production credit from the [Arab region](https://digitallibrary.un.org/record/4058601/files/1413333-EN.pdf#page=9), including North Africa.
- **East Asian Movies** requires an East Asian original language and a production credit from China, Hong Kong, Japan, Macao, Mongolia, North Korea, South Korea or Taiwan. Films with Turkish production credits are excluded.

Eligible films must be released and run at least 60 minutes. The minimum is 10,000 IMDb votes and 250 TMDB votes for most lists. **Arab Movies** uses 3,000 IMDb votes and 25 TMDB votes to provide enough films for 50 picks. Each list takes the 50 highest IMDb ratings, breaking ties by higher IMDb vote count and then lower TMDB ID. The date beside a genre is the catalog build date.

## Poster data

Reelspin adapted two public datasets into a split lookup table of normalized titles, release years and TMDB poster path stems. It omits ambiguous matches, most other fields, and entries with very few votes. It includes English and original titles where available.

- [The Ultimate 1Million Movies Dataset (TMDB + IMDb)](https://www.kaggle.com/datasets/alanvourch/tmdb-movies-daily-updates) by Alan Vourch, distributed under the [Apache License 2.0](../assets/catalog-LICENSE.txt).
- [Full TMDb TV Shows Dataset](https://www.kaggle.com/datasets/asaniczka/full-tmdb-tv-shows-dataset-2023-150k-shows) by asaniczka, made available under the [Open Data Commons Attribution License 1.0](https://opendatacommons.org/licenses/by/1-0/).

These licenses cover the respective datasets. Poster images are served by [TMDB](https://www.themoviedb.org/) and belong to their respective owners. The image files are not in the catalog. This website uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.

The TMDB logo comes from [TMDB’s official attribution assets](https://www.themoviedb.org/about/logos-attribution). The notice and logo appear in the site's How it works dialog.
