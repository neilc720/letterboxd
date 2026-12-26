"""Fetch the latest public catalog inputs into a temporary directory and rebuild."""

import json
from datetime import date
from pathlib import Path
from shutil import copyfileobj
from tempfile import TemporaryDirectory
from urllib.request import urlopen

from build_catalog import build


def download(dataset, filename, directory):
    with urlopen("https://www.kaggle.com/api/v1/datasets/view/" + dataset, timeout=30) as response:
        version = int(json.load(response)["currentVersionNumber"])
    url = f"https://api.kaggle.com/v1/datasets/download/{dataset}/{filename}?datasetVersionNumber={version}"
    target = directory / filename
    print(f"Fetching {dataset} version {version}", flush=True)
    with urlopen(url, timeout=120) as response, target.open("wb") as out:
        if "text/html" in response.headers.get("Content-Type", ""):
            raise ValueError("Kaggle returned a web page instead of a dataset.")
        copyfileobj(response, out, length=1024 * 1024)
    return target


if __name__ == "__main__":
    with TemporaryDirectory(prefix="reelspin-") as temp:
        movies = download("alanvourch/tmdb-movies-daily-updates", "TMDB_all_movies.csv", Path(temp))
        shows = download("asaniczka/full-tmdb-tv-shows-dataset-2023-150k-shows", "TMDB_tv_dataset_v3.csv", Path(temp))
        build(movies, shows, date.today())
