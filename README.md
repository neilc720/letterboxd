# Reelspin

Pick a random film from a Letterboxd watchlist in your browser. Open `index.html` directly or serve the site with any static web host. There is no build step.

## Pick a film

1. Export your watchlist on Letterboxd. If you use the [account data export](https://letterboxd.com/user/exportdata/), unzip it and find `watchlist.csv` in the main folder.
2. Select **Import watchlist** or drop the CSV onto the page. Dated filenames also work. Reelspin picks the first movie immediately.
3. Select **Spin again** for another movie, or **View on Letterboxd** to open the selected film. Select the watchlist count to search the list or reset your picks.

Each distinct film gets an equal chance on the first spin. Later spins pick from the remaining films. Duplicate Letterboxd links count once. For films with no usable link, the picker uses the title and year to identify duplicates and offers a Letterboxd search.

The file stays in the current tab. Reloading or closing the tab clears the list and picks. Import a fresh CSV to include changes from Letterboxd. The site uses bundled [illustrations](ARTWORK.md) because the CSV contains no posters.

## Host on GitHub Pages

Keep personal data out of the repository. The included `.gitignore` excludes CSV and ZIP files. Check the files you are about to publish before pushing.

1. Push the site files, including the `assets` directory, to the repository's `main` branch.
2. In **Settings → Pages**, choose **Deploy from a branch**, select **main** and **/(root)**, then save.
3. Open the site URL shown in Pages once deployment finishes.

The site uses relative paths and works under a repository subdirectory. The bundled Anton and DM Sans fonts are licensed under the SIL Open Font License. License files are in `assets`.
