# Reelspin

Pick a random film from the IMDb Top 100, a genre’s Top 50 or a Letterboxd watchlist in your browser. Open `index.html` directly or serve the site with any static web host. There is no build step.

## Pick a film

Select **Spin IMDb Top 100** to pick a film immediately without a CSV. Use the arrow on the right of the button to choose a genre or regional collection, then spin from its Top 50. Open the list above the reel to browse the rankings, search or reset your picks. **Change list** returns to the start screen with your last selection.

The IMDb Top 100 uses a [July 22, 2026 chart snapshot](catalog/NOTICE.md#imdb-top-100). Reelspin builds the [22 Top 50 lists](catalog/NOTICE.md#top-50-lists) from film ratings and genre data. Each list gives all its films an equal chance, regardless of rank.

Choosing a Top 50 previews posters from that list before you spin. The three regional lists, **Arab Movies**, **East Asian Movies** and **Indian Movies**, have no films in common. Animated films appear only in **Animation** among the Top 50 lists. The IMDb Top 100 and imported watchlists keep their original selections.

To spin your own watchlist, follow these steps.

1. Export your watchlist on Letterboxd. If you use the [account data export](https://letterboxd.com/user/exportdata/), unzip it and find `watchlist.csv` in the main folder.
2. Select **Import watchlist** or drop the CSV onto the page. Dated filenames also work. Reelspin picks the first movie immediately.
3. Select **Spin again** for another movie, or **View on Letterboxd** to open the selected film. Select the watchlist count to search the list or reset your picks.

### Browse after a spin

Use the arrow buttons or the left and right arrow keys, swipe across the reel, or select a neighboring poster. The reel follows list order and wraps at both ends. Open the list above the reel and select a title to jump directly to it. The current film is highlighted and check marks show random picks.

The title and Letterboxd link follow the centered poster. Browsing leaves the random draw history unchanged. **Back to pick** returns to the last random result.

Each distinct film gets an equal chance on the first spin. Later spins pick from the remaining films. Duplicate Letterboxd links count once. For films with no usable link, the picker uses the title and year to identify duplicates and offers a Letterboxd search.

The file stays in the current tab. Reloading or closing the tab clears the list and picks. Import a fresh CSV to include changes from Letterboxd.

## Posters

The static site matches names and years against a [shared catalog](catalog/NOTICE.md). The browser loads small sections of the catalog for the reel, then requests matching poster images from TMDB. The image provider receives those image requests. The CSV, Letterboxd profile and pick history stay in the tab. Different cuts, releases and localized posters may differ from Letterboxd's artwork.

The same title and year can describe more than one film. Ambiguous and missing entries, offline use and failed image loads fall back to the bundled [illustrations](ARTWORK.md). A poster is never required for a film to win.

### Refresh the catalog

Run `python tools/refresh_catalog.py` with Python 3.10 or newer. This fetches two public Kaggle datasets into a temporary folder, rebuilds the 128 poster files and `catalog/charts.js`, then discards the raw downloads. Allow roughly 1 GB of temporary space. No personal export is used. Commit the refreshed catalog and `index.html` together. The builder updates the chart URL in the HTML whenever the lists change so browsers fetch the new version.

The refresh recomputes the Top 50 lists and updates poster references and film metadata. The IMDb Top 100 order stays fixed. To change it, update the ranked TMDB IDs in `TOP_100` in `tools/build_catalog.py`, the snapshot dates and source credits, then rebuild.

The bundled snapshot was generated on December 26, 2026 from the movie dataset version 1102 and TV dataset version 22. Refresh before June 9, 2027. The browser ignores snapshots at 165 days. For a rebuild from files already downloaded, run `python tools/build_catalog.py PATH_TO_MOVIES PATH_TO_SHOWS` with the original CSVs or ZIP archives.

### Optional shared lookup service

The catalog works on GitHub Pages without a backend. The Worker in `worker/` handles missing entries when configured. It sends individual titles and years for matching, limits requests, caches successful poster references in D1 for 90 days and caches misses for one day. It deletes expired rows daily. It never receives the CSV. Keep all tokens out of Git and the browser.

From the `worker` directory with Node.js and npm installed, run the following commands. Wrangler provisions the D1 binding on the first deploy. Supply a [TMDB API Read Access Token](https://developer.themoviedb.org/docs/authentication-application) at the secret prompt. Before using another domain, change `ALLOWED_ORIGIN` in `wrangler.jsonc`.

~~~sh
npx wrangler@4 login
npx wrangler@4 deploy
npx wrangler@4 d1 migrations apply DB --remote
npx wrangler@4 secret put TMDB_READ_TOKEN
~~~

Set `posterEndpoint` in `posters.js` to the deployed HTTPS URL ending with `/poster` and publish the site again. The help dialog automatically discloses external lookups. Leave the setting empty for local matching only.

Run `node --test tests/posters.test.mjs` from the project root with Node 24+ to check the static catalog and Worker using a temporary in-memory database and simulated TMDB responses.

## Host on GitHub Pages

Keep personal data out of the repository. The included `.gitignore` excludes CSV and ZIP files. Check the files you are about to publish before pushing.

1. Push the site files, including the `assets` and `catalog` directories, to the repository's `main` branch.
2. In **Settings → Pages**, choose **Deploy from a branch**, select **main** and **/(root)**, then save.
3. Open the site URL shown in Pages once deployment finishes.

The site uses relative paths and works under a repository subdirectory. The bundled Anton and DM Sans fonts are licensed under the SIL Open Font License. License files are in `assets`.
